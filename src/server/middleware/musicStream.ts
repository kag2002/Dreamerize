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
  const getRealRoot = (): Promise<string> => {
    if (!cachedRealRootPromise) {
      cachedRealRootPromise = fs.promises.realpath(normalizedRoot).catch((err) => {
        cachedRealRootPromise = null;
        throw err;
      });
    }
    return cachedRealRootPromise;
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

    Promise.all([getRealRoot(), fs.promises.realpath(filePath)])
      .then(async ([realRoot, realFile]) => {
        if (!realFile.startsWith(realRoot + path.sep)) {
          next();
          return;
        }
        const stat = await fs.promises.stat(realFile);
        if (!stat.isFile()) {
          next();
          return;
        }

        const fileSize = stat.size;
        const etag = `W/"${fileSize.toString(16)}-${Math.trunc(stat.mtimeMs).toString(16)}"`;
        const rangeHeader = req.headers.range;

        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'public, max-age=3600');
        res.setHeader('ETag', etag);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');

        if (!rangeHeader && req.headers['if-none-match'] === etag) {
          res.statusCode = 304;
          res.end();
          return;
        }

        const pipeWithCleanup = (stream: fs.ReadStream) => {
          stream.on('error', () => {
            if (!res.headersSent) {
              res.statusCode = 500;
            }
            if (!res.writableEnded) {
              res.end();
            }
          });
          res.on('close', () => {
            if (!stream.destroyed) stream.destroy();
          });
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
