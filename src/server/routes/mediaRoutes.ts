import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Transform } from 'node:stream';
import { Router, Request, Response } from 'express';
import { createRateLimitMiddleware, resolveHttpClientIp } from '../middleware/rateLimit';
import {
  JWT_SECRET,
  MEDIA_CDN_URL,
  MEDIA_ORIGIN_SECRET,
  MEDIA_SIGNING_SECRET,
  MEDIA_WORKER_URL,
} from '../config';
import {
  applyAudioMaskInPlace,
  normalizeProtectedMusicPath,
  PROTECTED_AUDIO_HEADER,
  PROTECTED_AUDIO_HEADER_VALUE,
} from '../../shared/media/protectedAudio';

export interface MediaRoutesOptions {
  musicDir?: string;
  signingSecret?: string;
  mediaWorkerUrl?: string;
  mediaCdnUrl?: string;
  mediaOriginSecret?: string;
  ticketTtlMs?: number;
}

interface MediaTicketPayload {
  p: string;
  e: number;
  n: string;
}

interface VerifiedMediaTicket {
  relPath: string;
  mimeType: string;
  nonce: string;
  maskKey: Buffer;
}

const DEFAULT_TICKET_TTL_MS = 180_000;
const MAX_TOKEN_LENGTH = 1024;
const MAX_REMOTE_AUDIO_BYTES = 32 * 1024 * 1024;
const BLOCKED_MEDIA_DESTS = new Set(['document', 'audio', 'embed', 'object']);

function deriveDefaultSigningSecret(): string {
  if (MEDIA_SIGNING_SECRET) return MEDIA_SIGNING_SECRET;
  return crypto.createHmac('sha256', JWT_SECRET).update('dreamerize-media-v1').digest('hex');
}

function deriveMaskKey(secret: string, nonce: string, relPath: string): Buffer {
  return crypto.createHmac('sha256', secret).update(`mask:${nonce}:${relPath}`).digest();
}

export function signMediaTicket(
  relPath: string,
  secret: string,
  ttlMs: number = DEFAULT_TICKET_TTL_MS
): { token: string; maskKeyB64: string; expiresAt: number } {
  const nonce = crypto.randomBytes(16).toString('hex');
  const expiresAt = Date.now() + ttlMs;
  const payload: MediaTicketPayload = { p: relPath, e: expiresAt, n: nonce };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  const token = `${payloadB64}.${sigB64}`;
  const maskKeyB64 = deriveMaskKey(secret, nonce, relPath).toString('base64');
  return { token, maskKeyB64, expiresAt };
}

export function verifyMediaTicket(
  token: string,
  secret: string,
  now: number = Date.now()
): VerifiedMediaTicket | null {
  if (typeof token !== 'string' || !token || token.length > MAX_TOKEN_LENGTH) {
    return null;
  }
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || token.indexOf('.', dotIdx + 1) !== -1) {
    return null;
  }
  const payloadB64 = token.slice(0, dotIdx);
  const sigB64 = token.slice(dotIdx + 1);
  if (!payloadB64 || !sigB64) return null;

  let actualSig: Buffer;
  try {
    actualSig = Buffer.from(sigB64, 'base64url');
  } catch {
    return null;
  }
  const expectedSig = crypto.createHmac('sha256', secret).update(payloadB64).digest();
  if (actualSig.length !== expectedSig.length || !crypto.timingSafeEqual(actualSig, expectedSig)) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }

  const candidate = parsed as Partial<MediaTicketPayload>;
  if (
    typeof candidate.p !== 'string' ||
    typeof candidate.n !== 'string' ||
    !candidate.n ||
    typeof candidate.e !== 'number' ||
    !Number.isFinite(candidate.e) ||
    now > candidate.e
  ) {
    return null;
  }

  const normalized = normalizeProtectedMusicPath(`/music/${candidate.p}`);
  if (!normalized) return null;

  return {
    relPath: normalized.relPath,
    mimeType: normalized.mimeType,
    nonce: candidate.n,
    maskKey: deriveMaskKey(secret, candidate.n, normalized.relPath),
  };
}

function getHeaderValue(req: Request, name: string): string {
  const val = req.headers[name.toLowerCase()];
  if (typeof val === 'string') return val.trim();
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0].trim();
  return '';
}

function hasProtectedAudioRequestHeaders(
  req: Request,
  options: { rejectDirectMediaDest: boolean }
): boolean {
  if (getHeaderValue(req, PROTECTED_AUDIO_HEADER) !== PROTECTED_AUDIO_HEADER_VALUE) {
    return false;
  }
  const secFetchSite = getHeaderValue(req, 'sec-fetch-site').toLowerCase();
  if (secFetchSite === 'cross-site') {
    return false;
  }
  if (options.rejectDirectMediaDest) {
    const secFetchDest = getHeaderValue(req, 'sec-fetch-dest').toLowerCase();
    if (BLOCKED_MEDIA_DESTS.has(secFetchDest)) {
      return false;
    }
  }
  return true;
}

function encodeRelPathForUrl(relPath: string): string {
  return relPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

export function createMediaRoutes(options: MediaRoutesOptions = {}): Router {
  const router = Router();
  const musicDir = path.resolve(options.musicDir || path.resolve(process.cwd(), 'public', 'music'));
  const signingSecret = options.signingSecret || deriveDefaultSigningSecret();
  const mediaWorkerUrl = (options.mediaWorkerUrl ?? MEDIA_WORKER_URL).trim().replace(/\/+$/, '');
  const mediaCdnUrl = (options.mediaCdnUrl ?? MEDIA_CDN_URL).trim().replace(/\/+$/, '');
  const mediaOriginSecret = (options.mediaOriginSecret ?? MEDIA_ORIGIN_SECRET).trim();
  const ticketTtlMs = options.ticketTtlMs ?? DEFAULT_TICKET_TTL_MS;

  let cachedRealRootPromise: Promise<string> | null = null;
  const getRealRoot = (): Promise<string> => {
    if (!cachedRealRootPromise) {
      cachedRealRootPromise = fs.promises.realpath(musicDir).catch((err) => {
        cachedRealRootPromise = null;
        throw err;
      });
    }
    return cachedRealRootPromise;
  };

  const resolveLocalMusicFile = async (relPath: string): Promise<string | null> => {
    try {
      const candidate = path.resolve(musicDir, relPath);
      if (!candidate.startsWith(musicDir + path.sep)) return null;
      const [realRoot, realFile] = await Promise.all([
        getRealRoot(),
        fs.promises.realpath(candidate),
      ]);
      if (!realFile.startsWith(realRoot + path.sep)) return null;
      const stat = await fs.promises.stat(realFile);
      return stat.isFile() ? realFile : null;
    } catch {
      return null;
    }
  };

  const mediaRateLimit = createRateLimitMiddleware({
    windowMs: 10 * 60 * 1000,
    maxRequests: 180,
    maxBuckets: 2000,
    keyGenerator: (req) => req.user?.id || resolveHttpClientIp(req),
    message: 'Too many audio stream requests. Please slow down.',
  });

  // POST /api/media/ticket - issues short-lived signed URL + per-request XOR mask key
  router.post('/ticket', mediaRateLimit, async (req: Request, res: Response): Promise<void> => {
    if (!hasProtectedAudioRequestHeaders(req, { rejectDirectMediaDest: false })) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Protected audio client header required.',
      });
      return;
    }

    const rawPath = req.body && typeof req.body === 'object' ? (req.body as { path?: unknown }).path : undefined;
    const normalized = typeof rawPath === 'string' ? normalizeProtectedMusicPath(rawPath) : null;
    if (!normalized) {
      res.status(400).json({
        error: 'BadRequest',
        message: 'Invalid music track path.',
      });
      return;
    }

    const localFile = await resolveLocalMusicFile(normalized.relPath);
    if (!localFile && !mediaWorkerUrl && !mediaCdnUrl) {
      res.status(404).json({
        error: 'NotFound',
        message: 'Audio track not found.',
      });
      return;
    }

    const { token, maskKeyB64, expiresAt } = signMediaTicket(
      normalized.relPath,
      signingSecret,
      ticketTtlMs
    );
    const streamUrl = mediaWorkerUrl
      ? `${mediaWorkerUrl}/s/${token}`
      : `/api/media/stream/${token}`;

    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).json({
      streamUrl,
      maskKey: maskKeyB64,
      mimeType: normalized.mimeType,
      expiresAt,
    });
  });

  // GET /api/media/stream/:token - serves XOR-masked octet-stream (non-sniffable by IDM)
  router.get('/stream/:token', mediaRateLimit, async (req: Request, res: Response): Promise<void> => {
    if (!hasProtectedAudioRequestHeaders(req, { rejectDirectMediaDest: true })) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Direct media access is blocked.',
      });
      return;
    }

    const verified = verifyMediaTicket(req.params.token, signingSecret);
    if (!verified) {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Invalid or expired audio ticket.',
      });
      return;
    }

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');

    const localFile = await resolveLocalMusicFile(verified.relPath);
    if (localFile) {
      let byteOffset = 0;
      const maskKeyBytes = new Uint8Array(
        verified.maskKey.buffer,
        verified.maskKey.byteOffset,
        verified.maskKey.byteLength
      );
      const readStream = fs.createReadStream(localFile);
      const maskStream = new Transform({
        transform(chunk: Buffer, _encoding, callback) {
          const copy = Buffer.from(chunk);
          applyAudioMaskInPlace(
            new Uint8Array(copy.buffer, copy.byteOffset, copy.byteLength),
            maskKeyBytes,
            byteOffset
          );
          byteOffset += copy.length;
          callback(null, copy);
        },
      });

      const cleanup = () => {
        if (!readStream.destroyed) readStream.destroy();
        if (!maskStream.destroyed) maskStream.destroy();
      };

      const onStreamError = () => {
        cleanup();
        if (!res.headersSent) {
          res.status(500).json({ error: 'StreamError', message: 'Failed to stream audio.' });
        } else if (!res.writableEnded) {
          res.end();
        }
      };

      readStream.on('error', onStreamError);
      maskStream.on('error', onStreamError);
      res.once('close', cleanup);
      req.once('aborted', cleanup);

      readStream.pipe(maskStream).pipe(res);
      return;
    }

    if (mediaCdnUrl) {
      const upstreamUrl = `${mediaCdnUrl}/music/${encodeRelPathForUrl(verified.relPath)}`;
      const controller = new AbortController();
      const onClose = () => controller.abort();
      req.once('aborted', onClose);
      res.once('close', onClose);

      try {
        const headers: Record<string, string> = {};
        if (mediaOriginSecret) {
          headers['X-Media-Origin-Secret'] = mediaOriginSecret;
        }
        const upstreamRes = await fetch(upstreamUrl, {
          headers,
          signal: controller.signal,
        });
        if (!upstreamRes.ok || !upstreamRes.body) {
          res.status(upstreamRes.status === 404 ? 404 : 502).json({
            error: 'UpstreamError',
            message: 'Audio source unavailable.',
          });
          return;
        }
        const declaredLen = Number(upstreamRes.headers.get('content-length') ?? 0);
        if (Number.isFinite(declaredLen) && declaredLen > MAX_REMOTE_AUDIO_BYTES) {
          res.status(413).json({
            error: 'PayloadTooLarge',
            message: 'Audio track exceeds stream limit.',
          });
          return;
        }

        const maskKeyBytes = new Uint8Array(
          verified.maskKey.buffer,
          verified.maskKey.byteOffset,
          verified.maskKey.byteLength
        );
        const reader = upstreamRes.body.getReader();
        let byteOffset = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value || value.byteLength === 0) continue;
          if (byteOffset + value.byteLength > MAX_REMOTE_AUDIO_BYTES) {
            await reader.cancel();
            break;
          }
          const copy = new Uint8Array(value.byteLength);
          copy.set(value);
          applyAudioMaskInPlace(copy, maskKeyBytes, byteOffset);
          byteOffset += copy.byteLength;
          if (res.destroyed) break;
          const canContinue = res.write(Buffer.from(copy.buffer, copy.byteOffset, copy.byteLength));
          if (!canContinue) {
            await new Promise<void>((resolve) => {
              const finish = () => resolve();
              res.once('drain', finish);
              res.once('close', finish);
            });
          }
        }
        if (!res.writableEnded) res.end();
      } catch {
        if (!res.headersSent) {
          res.status(502).json({ error: 'UpstreamError', message: 'Audio stream interrupted.' });
        } else if (!res.writableEnded) {
          res.end();
        }
      } finally {
        req.off('aborted', onClose);
        res.off('close', onClose);
      }
      return;
    }

    res.status(404).json({
      error: 'NotFound',
      message: 'Audio track not found.',
    });
  });

  return router;
}

export default createMediaRoutes();
