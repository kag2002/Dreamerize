import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

function resolveMusicFile(reqUrl: string, musicDir: string): string | null {
  if (reqUrl.length > 512) return null;
  const urlPath = reqUrl.split('?')[0] ?? '';
  if (!urlPath.startsWith('/music/')) return null;

  let decodedRel: string;
  try {
    decodedRel = decodeURIComponent(urlPath.slice('/music/'.length));
    // Guard against double-encoded traversal sequences (e.g. %252e%252e)
    if (decodedRel.includes('%')) {
      const secondPass = decodeURIComponent(decodedRel);
      if (secondPass.includes('..') || secondPass.includes('\\') || secondPass.includes('\0')) {
        return null;
      }
    }
  } catch {
    return null;
  }

  if (
    !decodedRel ||
    decodedRel.includes('\0') ||
    decodedRel.includes('..') ||
    decodedRel.includes('\\') ||
    decodedRel.split('/').some((seg) => seg.startsWith('.'))
  ) {
    return null;
  }

  const normalizedRoot = path.resolve(musicDir);
  const candidate = path.resolve(normalizedRoot, decodedRel);
  if (!candidate.startsWith(normalizedRoot + path.sep)) {
    return null;
  }

  return candidate;
}

const AUDIO_MIME_BY_EXT: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.flac': 'audio/flac',
};

function getAudioMimeType(filePath: string): string | null {
  const ext = path.extname(filePath).toLowerCase();
  return AUDIO_MIME_BY_EXT[ext] ?? null;
}

const MAX_CONDITIONAL_HEADER_LEN = 256;
const STAT_CACHE_TTL_MS = 10_000;
const MAX_STAT_CACHE_ENTRIES = 64;

interface CachedMusicMeta {
  realFile: string;
  size: number;
  mtimeMs: number;
  expiresAt: number;
}

function stripWeakPrefix(tag: string): string {
  const trimmed = tag.trim();
  return trimmed.startsWith('W/') || trimmed.startsWith('w/') ? trimmed.slice(2).trim() : trimmed;
}

/**
 * RFC 9110 §13.1.2 weak-comparison evaluator for `If-None-Match` (supports `*` and comma-separated ETag lists).
 */
export function matchesIfNoneMatch(headerValue: string | undefined, currentEtag: string): boolean {
  if (!headerValue || headerValue.length > MAX_CONDITIONAL_HEADER_LEN) return false;
  const trimmed = headerValue.trim();
  if (trimmed === '*') return true;
  const targetOpaque = stripWeakPrefix(currentEtag);
  const parts = trimmed.split(',');
  for (let i = 0; i < parts.length && i < 16; i++) {
    if (stripWeakPrefix(parts[i]) === targetOpaque) {
      return true;
    }
  }
  return false;
}

/**
 * RFC 9110 §13.1.5 `If-Range` validator: returns false when an ETag `If-Range` does not match,
 * signaling that the server should serve the full `200 OK` representation instead of `206`.
 */
export function matchesIfRange(headerValue: string | undefined, currentEtag: string): boolean {
  if (!headerValue) return true;
  if (headerValue.length > MAX_CONDITIONAL_HEADER_LEN) return false;
  const trimmed = headerValue.trim();
  // Only evaluate ETag-based If-Range tokens; ignore date-based or empty headers cleanly
  if (trimmed.startsWith('"') || trimmed.startsWith('W/"') || trimmed.startsWith('w/"')) {
    return stripWeakPrefix(trimmed) === stripWeakPrefix(currentEtag);
  }
  return true;
}

/**
 * Connect/Express compatible streaming middleware for `/music/*` assets.
 * Serves full RFC 9110 byte ranges (`Accept-Ranges: bytes`, `206 Partial Content`)
 * so HTMLAudioElement can buffer the complete track and loop seamlessly back to 0:00.
 */
export function createMusicStreamMiddleware(
  musicDir: string = path.resolve(process.cwd(), 'public', 'music')
) {
  const normalizedRoot = path.resolve(musicDir);
  let cachedRealRootPromise: Promise<string> | null = null;
  const metaCache = new Map<string, CachedMusicMeta>();

  const getRealRoot = (): Promise<string> => {
    if (!cachedRealRootPromise) {
      cachedRealRootPromise = fs.promises.realpath(normalizedRoot).catch((err) => {
        cachedRealRootPromise = null;
        throw err;
      });
    }
    return cachedRealRootPromise;
  };

  const resolveValidatedMeta = async (filePath: string): Promise<CachedMusicMeta | null> => {
    const now = Date.now();
    const cached = metaCache.get(filePath);
    if (cached && cached.expiresAt > now) {
      return cached;
    }
    if (cached) {
      metaCache.delete(filePath);
    }

    const [realRoot, realFile] = await Promise.all([getRealRoot(), fs.promises.realpath(filePath)]);
    if (!realFile.startsWith(realRoot + path.sep)) {
      return null;
    }
    const stat = await fs.promises.stat(realFile);
    if (!stat.isFile()) {
      return null;
    }

    if (metaCache.size >= MAX_STAT_CACHE_ENTRIES) {
      for (const [k, v] of metaCache) {
        if (v.expiresAt <= now) metaCache.delete(k);
      }
      if (metaCache.size >= MAX_STAT_CACHE_ENTRIES) {
        const oldestKey = metaCache.keys().next().value;
        if (oldestKey !== undefined) metaCache.delete(oldestKey);
      }
    }

    const entry: CachedMusicMeta = {
      realFile,
      size: stat.size,
      mtimeMs: stat.mtimeMs,
      expiresAt: now + STAT_CACHE_TTL_MS,
    };
    metaCache.set(filePath, entry);
    return entry;
  };

  return (req: IncomingMessage, res: ServerResponse, next: () => void): void => {
    const method = (req.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      next();
      return;
    }

    const filePath = resolveMusicFile(req.url || '', musicDir);
    if (!filePath) {
      next();
      return;
    }

    const contentType = getAudioMimeType(filePath);
    if (!contentType) {
      next();
      return;
    }

    resolveValidatedMeta(filePath)
      .then((meta) => {
        if (res.destroyed || req.destroyed) {
          return;
        }
        if (!meta) {
          next();
          return;
        }

        const { realFile, size: fileSize, mtimeMs } = meta;
        const etag = `W/"${fileSize.toString(16)}-${Math.trunc(mtimeMs).toString(16)}"`;
        const rawRangeHeader = typeof req.headers.range === 'string' ? req.headers.range : undefined;
        const ifRangeHeader = typeof req.headers['if-range'] === 'string' ? req.headers['if-range'] : undefined;
        const rangeHeader = rawRangeHeader && matchesIfRange(ifRangeHeader, etag) ? rawRangeHeader : undefined;

        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'public, max-age=3600');
        res.setHeader('ETag', etag);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');

        const ifNoneMatch = typeof req.headers['if-none-match'] === 'string' ? req.headers['if-none-match'] : undefined;
        if (!rangeHeader && matchesIfNoneMatch(ifNoneMatch, etag)) {
          res.statusCode = 304;
          res.end();
          return;
        }

        const pipeWithCleanup = (stream: fs.ReadStream) => {
          const destroyStream = () => {
            if (!stream.destroyed) stream.destroy();
          };
          stream.on('error', () => {
            metaCache.delete(filePath);
            if (!res.headersSent) {
              res.statusCode = 500;
            }
            if (!res.writableEnded) {
              res.end();
            }
          });
          res.once('close', destroyStream);
          req.once('aborted', destroyStream);
          stream.pipe(res);
        };

        if (rangeHeader) {
          if (fileSize === 0) {
            res.statusCode = 416;
            res.setHeader('Content-Range', 'bytes */0');
            res.end();
            return;
          }
          const trimmedRange = rangeHeader.trim();
          const match = trimmedRange.length <= 64 ? /^bytes=(\d*)-(\d*)$/i.exec(trimmedRange) : null;
          if (!match || (match[1] === '' && match[2] === '')) {
            res.statusCode = 416;
            res.setHeader('Content-Range', `bytes */${fileSize}`);
            res.end();
            return;
          }

          const rawStart = match[1];
          const rawEnd = match[2];

          let start: number;
          let end: number;

          if (rawStart === '' && rawEnd !== '') {
            const suffixLen = parseInt(rawEnd, 10);
            if (!Number.isFinite(suffixLen) || suffixLen <= 0) {
              res.statusCode = 416;
              res.setHeader('Content-Range', `bytes */${fileSize}`);
              res.end();
              return;
            }
            start = Math.max(0, fileSize - suffixLen);
            end = fileSize - 1;
          } else {
            start = rawStart ? parseInt(rawStart, 10) : 0;
            const parsedEnd = rawEnd ? parseInt(rawEnd, 10) : fileSize - 1;
            end = Math.min(parsedEnd, fileSize - 1);
          }

          if (
            fileSize === 0 ||
            !Number.isFinite(start) ||
            !Number.isFinite(end) ||
            start < 0 ||
            start >= fileSize ||
            start > end
          ) {
            res.statusCode = 416;
            res.setHeader('Content-Range', `bytes */${fileSize}`);
            res.end();
            return;
          }

          const chunkLength = end - start + 1;
          res.statusCode = 206;
          res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
          res.setHeader('Content-Length', String(chunkLength));

          if (method === 'HEAD') {
            res.end();
            return;
          }

          pipeWithCleanup(fs.createReadStream(realFile, { start, end }));
          return;
        }

        res.statusCode = 200;
        res.setHeader('Content-Length', String(fileSize));

        if (method === 'HEAD') {
          res.end();
          return;
        }

        pipeWithCleanup(fs.createReadStream(realFile));
      })
      .catch(() => {
        next();
      });
  };
}
