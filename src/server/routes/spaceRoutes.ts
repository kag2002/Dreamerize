import express, { Router, Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { authMiddleware, requireRole, optionalAuth } from '../middleware/auth';
import { createRateLimitMiddleware, resolveHttpClientIp } from '../middleware/rateLimit';
import { validateBody } from '../middleware/validate';
import { createSpaceSchema, updateSpaceSchema } from '../../shared/schemas/spaceSchema';
import {
  listSpaces,
  getSpaceByIdOrSlug,
  createSpace,
  updateSpace,
  deleteSpace,
  ForbiddenSpaceError
} from '../services/spaceService';
import { NODE_ENV } from '../config';

const router = Router();

const rateLimitByUserOrIp = (req: Request): string => req.user?.id || resolveHttpClientIp(req);

const assetUploadRateLimit = createRateLimitMiddleware({
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  maxBuckets: 1000,
  keyGenerator: rateLimitByUserOrIp,
  message: 'Too many 3D asset uploads. Please wait before uploading again.',
});
const spaceMutationRateLimit = createRateLimitMiddleware({
  windowMs: 15 * 60 * 1000,
  maxRequests: 60,
  maxBuckets: 1000,
  keyGenerator: rateLimitByUserOrIp,
  message: 'Too many space modification requests. Please slow down.',
});
const spaceReadRateLimit = createRateLimitMiddleware({
  windowMs: 15 * 60 * 1000,
  maxRequests: 300,
  maxBuckets: 2000,
  keyGenerator: rateLimitByUserOrIp,
  message: 'Too many space read requests. Please slow down.',
});
const assetDownloadRateLimit = createRateLimitMiddleware({
  windowMs: 15 * 60 * 1000,
  maxRequests: 240,
  maxBuckets: 2000,
  message: 'Too many asset download requests. Please wait before retrying.',
});

export const ASSETS_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads/3d-assets');
const DEFAULT_MAX_ASSETS_STORAGE_BYTES = 1024 * 1024 * 1024; // 1 GiB cap
const ALLOWED_ASSET_EXTENSIONS = new Set(['splat', 'ply', 'glb']);
const SAFE_ASSET_FILENAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}\.(splat|ply|glb)$/;
const MAX_ASSET_FILENAME_LENGTH = 128;
const SAFE_SPACE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

// Serialize storage-quota checks + atomic writes so concurrent uploads cannot race past the 1 GiB cap
let assetUploadMutex: Promise<void> = Promise.resolve();
function withAssetUploadLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = assetUploadMutex.then(fn, fn);
  assetUploadMutex = next.then(() => undefined, () => undefined);
  return next;
}

function isValidSpaceIdParam(raw: string | undefined): raw is string {
  return typeof raw === 'string' && SAFE_SPACE_ID_RE.test(raw);
}

function getMaxAssetsStorageBytes(): number {
  const raw = Number(process.env.MAX_ASSETS_STORAGE_BYTES);
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_MAX_ASSETS_STORAGE_BYTES;
}

async function getDirectoryBytes(dirPath: string): Promise<number> {
  let entries: fs.Dirent[];
  try {
    entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
  } catch {
    return 0;
  }
  const sizes = await Promise.all(
    entries.map(async (entry) => {
      if (!entry.isFile()) return 0;
      try {
        const st = await fs.promises.stat(path.join(dirPath, entry.name));
        return st.size;
      } catch {
        return 0;
      }
    }),
  );
  return sizes.reduce((sum, n) => sum + n, 0);
}

let cachedAssetsRealRootPromise: Promise<string> | null = null;
function getAssetsRealRoot(): Promise<string> {
  if (!cachedAssetsRealRootPromise) {
    cachedAssetsRealRootPromise = fs.promises.realpath(ASSETS_UPLOAD_DIR).catch((err) => {
      cachedAssetsRealRootPromise = null;
      throw err;
    });
  }
  return cachedAssetsRealRootPromise;
}

function isContainedPath(baseDir: string, targetPath: string): boolean {
  const normalizedBase = path.resolve(baseDir);
  const normalizedTarget = path.resolve(targetPath);
  return normalizedTarget.startsWith(normalizedBase + path.sep);
}

export function hasValidAssetSignature(ext: string, buf: Buffer): boolean {
  if (ext === 'glb') {
    // glTF 2.0 binary header: 'glTF' magic (4B) + version === 2 (4B LE) + total byte length === buf.length (4B LE)
    if (buf.length < 12) return false;
    if (buf[0] !== 0x67 || buf[1] !== 0x6c || buf[2] !== 0x54 || buf[3] !== 0x46) return false;
    const version = buf.readUInt32LE(4);
    const declaredLength = buf.readUInt32LE(8);
    return version === 2 && declaredLength === buf.length;
  }
  if (ext === 'ply') {
    if (buf.length < 16) return false;
    const head = buf.subarray(0, Math.min(buf.length, 4096)).toString('ascii');
    return /^ply\r?\n/.test(head) && /(?:^|\r?\n)end_header(?:\r?\n|$)/.test(head);
  }
  if (ext === 'splat') {
    return buf.length >= 32 && buf.length % 32 === 0;
  }
  return false;
}

// POST /api/spaces/assets (Creator only — upload .splat / .ply / .glb binary asset)
router.post(
  '/assets',
  authMiddleware,
  requireRole(['creator']),
  assetUploadRateLimit,
  express.raw({
    type: ['application/octet-stream', 'model/gltf-binary', 'application/x-ply'],
    limit: '50mb'
  }),
  async (req: Request, res: Response, next): Promise<void> => {
    try {
      const rawFilename =
        (typeof req.query.filename === 'string' ? req.query.filename : undefined) ||
        (typeof req.headers['x-filename'] === 'string' ? req.headers['x-filename'] : undefined) ||
        '';

      if (rawFilename.length > 255) {
        res.status(400).json({
          error: 'BadRequest',
          message: 'Asset filename is too long.'
        });
        return;
      }

      const baseName = path.basename(rawFilename.trim());
      const ext = path.extname(baseName).toLowerCase().replace(/^\./, '');
      if (!ALLOWED_ASSET_EXTENSIONS.has(ext)) {
        res.status(400).json({
          error: 'BadRequest',
          message: 'Unsupported file extension. Only .splat, .ply, and .glb are permitted.'
        });
        return;
      }

      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({
          error: 'BadRequest',
          message: 'Non-empty binary payload is required.'
        });
        return;
      }

      if (!hasValidAssetSignature(ext, req.body)) {
        res.status(400).json({
          error: 'BadRequest',
          message: `Uploaded payload does not match valid .${ext} binary signature.`
        });
        return;
      }

      const safeName = `${crypto.randomUUID()}.${ext}`;
      const targetPath = path.resolve(ASSETS_UPLOAD_DIR, safeName);
      if (!isContainedPath(ASSETS_UPLOAD_DIR, targetPath)) {
        res.status(400).json({ error: 'BadRequest', message: 'Invalid target asset path' });
        return;
      }

      const writeStatus = await withAssetUploadLock(async () => {
        await fs.promises.mkdir(ASSETS_UPLOAD_DIR, { recursive: true });
        const currentStorageBytes = await getDirectoryBytes(ASSETS_UPLOAD_DIR);
        const maxStorageBytes = getMaxAssetsStorageBytes();
        if (currentStorageBytes + req.body.length > maxStorageBytes) {
          return 'quota_exceeded' as const;
        }
        await fs.promises.writeFile(targetPath, req.body, { flag: 'wx' });
        return 'ok' as const;
      });

      if (writeStatus === 'quota_exceeded') {
        res.status(507).json({
          error: 'InsufficientStorage',
          message: '3D asset storage quota exceeded.'
        });
        return;
      }

      res.status(201).json({
        success: true,
        assetUrl: `/api/spaces/assets/${safeName}`,
        assetFormat: ext,
        bytes: req.body.length
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/spaces/assets/:filename (Public static binary serving with strict path validation & rate limiting)
router.get('/assets/:filename', assetDownloadRateLimit, async (req: Request, res: Response): Promise<void> => {
  const filename = req.params.filename;
  if (
    !filename ||
    filename.length > MAX_ASSET_FILENAME_LENGTH ||
    filename.includes('..') ||
    path.basename(filename) !== filename ||
    !SAFE_ASSET_FILENAME_RE.test(filename)
  ) {
    res.status(400).json({
      error: 'BadRequest',
      message: 'Invalid asset filename'
    });
    return;
  }

  const resolvedPath = path.resolve(ASSETS_UPLOAD_DIR, filename);
  if (!isContainedPath(ASSETS_UPLOAD_DIR, resolvedPath)) {
    res.status(400).json({
      error: 'BadRequest',
      message: 'Invalid asset path'
    });
    return;
  }

  let sendTarget = resolvedPath;
  try {
    const [realRoot, realAsset] = await Promise.all([
      getAssetsRealRoot(),
      fs.promises.realpath(resolvedPath),
    ]);
    if (!realAsset.startsWith(realRoot + path.sep)) {
      res.status(400).json({ error: 'BadRequest', message: 'Invalid asset path' });
      return;
    }
    const st = await fs.promises.stat(realAsset);
    if (!st.isFile()) {
      res.status(404).json({ error: 'NotFound', message: 'Asset not found' });
      return;
    }
    sendTarget = realAsset;
  } catch {
    res.status(404).json({
      error: 'NotFound',
      message: 'Asset not found'
    });
    return;
  }

  const ext = path.extname(filename).toLowerCase();
  res.setHeader('Content-Type', ext === '.glb' ? 'model/gltf-binary' : 'application/octet-stream');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(sendTarget, { dotfiles: 'deny' }, (err) => {
    if (err && !res.headersSent) {
      res.status(404).json({ error: 'NotFound', message: 'Asset not found' });
    }
  });
});

// GET /api/spaces (Public, optional auth before rate-limit so authenticated users get per-user buckets)
router.get('/', optionalAuth, spaceReadRateLimit, (req: Request, res: Response): void => {
  const isCreator = req.user?.role === 'creator';
  const creatorId = req.user?.id;
  if (req.user) {
    res.setHeader('Cache-Control', 'private, no-store');
  }
  res.setHeader('Vary', 'Authorization, Cookie');
  const spaces = listSpaces(isCreator, creatorId);

  res.status(200).json({
    success: true,
    spaces
  });
});

// GET /api/spaces/:id (Public, optional auth before rate-limit so authenticated users get per-user buckets)
router.get('/:id', optionalAuth, spaceReadRateLimit, (req: Request, res: Response): void => {
  if (!isValidSpaceIdParam(req.params.id)) {
    res.status(400).json({ error: 'BadRequest', message: 'Invalid space identifier' });
    return;
  }
  const isCreator = req.user?.role === 'creator';
  const creatorId = req.user?.id;
  if (req.user) {
    res.setHeader('Cache-Control', 'private, no-store');
  }
  res.setHeader('Vary', 'Authorization, Cookie');
  const space = getSpaceByIdOrSlug(req.params.id, isCreator, creatorId);

  if (!space) {
    res.status(404).json({
      error: 'NotFound',
      message: 'Space not found'
    });
    return;
  }

  res.status(200).json({
    success: true,
    space
  });
});

// POST /api/spaces (Creator only)
router.post(
  '/',
  authMiddleware,
  requireRole(['creator']),
  spaceMutationRateLimit,
  validateBody(createSpaceSchema),
  (req: Request, res: Response): void => {
    try {
      const space = createSpace(req.body, req.user!.id);
      res.status(201).json({
        success: true,
        space
      });
    } catch (err: any) {
      res.status(400).json({
        error: 'BadRequest',
        message: NODE_ENV === 'production' ? 'Failed to create space' : err.message || 'Failed to create space'
      });
    }
  }
);

// PUT /api/spaces/:id (Creator only)
router.put(
  '/:id',
  authMiddleware,
  requireRole(['creator']),
  spaceMutationRateLimit,
  validateBody(updateSpaceSchema),
  (req: Request, res: Response): void => {
    if (!isValidSpaceIdParam(req.params.id)) {
      res.status(400).json({ error: 'BadRequest', message: 'Invalid space identifier' });
      return;
    }
    try {
      const space = updateSpace(req.params.id, req.body, req.user!.id);
      if (!space) {
        res.status(404).json({
          error: 'NotFound',
          message: 'Space not found'
        });
        return;
      }

      res.status(200).json({
        success: true,
        space
      });
    } catch (err: any) {
      if (err instanceof ForbiddenSpaceError) {
        res.status(403).json({
          error: 'Forbidden',
          message: err.message
        });
        return;
      }
      res.status(400).json({
        error: 'BadRequest',
        message: NODE_ENV === 'production' ? 'Failed to update space' : err.message || 'Failed to update space'
      });
    }
  }
);

// DELETE /api/spaces/:id (Creator only)
router.delete(
  '/:id',
  authMiddleware,
  requireRole(['creator']),
  spaceMutationRateLimit,
  (req: Request, res: Response): void => {
    if (!isValidSpaceIdParam(req.params.id)) {
      res.status(400).json({ error: 'BadRequest', message: 'Invalid space identifier' });
      return;
    }
    try {
      const deleted = deleteSpace(req.params.id, req.user!.id);
      if (!deleted) {
        res.status(404).json({
          error: 'NotFound',
          message: 'Space not found'
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Space deleted successfully'
      });
    } catch (err: any) {
      if (err instanceof ForbiddenSpaceError) {
        res.status(403).json({
          error: 'Forbidden',
          message: err.message
        });
        return;
      }
      res.status(400).json({
        error: 'BadRequest',
        message: NODE_ENV === 'production' ? 'Failed to delete space' : err.message || 'Failed to delete space'
      });
    }
  }
);

export default router;
