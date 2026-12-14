import type { RequestHandler } from 'express';
import zlib from 'node:zlib';

const COMPRESSIBLE_CONTENT_TYPE_RE =
  /^(?:text\/|application\/(?:javascript|json|xml|wasm|manifest\+json)|image\/svg\+xml)/i;

const MIN_COMPRESS_BYTES = 1024;
const MAX_ACCEPT_ENCODING_LEN = 512;

/**
 * RFC 9110 Accept-Encoding parser for gzip: honors explicit `q=0` rejections
 * and caps header length to avoid regex/CPU amplification on malformed headers.
 */
export function acceptsGzipEncoding(rawHeader: string | string[] | undefined): boolean {
  const header = Array.isArray(rawHeader) ? rawHeader.join(',') : rawHeader;
  if (typeof header !== 'string' || header.length === 0) return false;
  const bounded = header.slice(0, MAX_ACCEPT_ENCODING_LEN);
  let wildcardQ: number | null = null;
  for (const part of bounded.split(',')) {
    const tokens = part.trim().toLowerCase().split(';');
    const coding = tokens[0]?.trim();
    if (!coding) continue;
    let q = 1;
    for (let i = 1; i < tokens.length; i++) {
      const param = tokens[i].trim();
      if (param.startsWith('q=')) {
        const parsed = Number(param.slice(2));
        q = Number.isFinite(parsed) && parsed >= 0 && parsed <= 1 ? parsed : 0;
      }
    }
    if (coding === 'gzip' || coding === 'x-gzip') {
      return q > 0;
    }
    if (coding === '*') {
      wildcardQ = q;
    }
  }
  return wildcardQ !== null && wildcardQ > 0;
}

/**
 * Lightweight zero-dependency gzip compression middleware for Express.
 * Compresses JS, CSS, HTML, JSON, SVG, and WASM payloads when the client accepts gzip,
 * while skipping range requests, audio/video streams, and tiny responses (< 1 KB).
 */
export function createGzipMiddleware(): RequestHandler {
  return (req, res, next) => {
    if (
      req.method === 'HEAD' ||
      req.headers.range ||
      req.path.startsWith('/music/') ||
      req.path.startsWith('/api/auth/')
    ) {
      return next();
    }

    if (!acceptsGzipEncoding(req.headers['accept-encoding'])) {
      return next();
    }

    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    let gzipStream: zlib.Gzip | null = null;
    let decided = false;

    const shouldCompress = (firstChunkLen: number): boolean => {
      if (res.headersSent || res.statusCode === 204 || res.statusCode === 206 || res.statusCode === 304) {
        return false;
      }
      if (res.getHeader('Content-Encoding') || res.getHeader('Set-Cookie')) {
        return false;
      }
      // Skip compression on sensitive/uncacheable responses (BREACH mitigation) or explicit no-transform
      const cacheControl = res.getHeader('Cache-Control');
      const ccStr = Array.isArray(cacheControl) ? cacheControl.join(',') : String(cacheControl ?? '');
      if (/\b(?:no-transform|no-store)\b/i.test(ccStr)) {
        return false;
      }
      const contentType = res.getHeader('Content-Type');
      const ctStr = Array.isArray(contentType) ? contentType.join(';') : String(contentType ?? '');
      if (!COMPRESSIBLE_CONTENT_TYPE_RE.test(ctStr)) {
        return false;
      }
      const contentLengthHeader = res.getHeader('Content-Length');
      const knownLength =
        contentLengthHeader !== undefined ? Number(contentLengthHeader) : NaN;
      if (Number.isFinite(knownLength) && knownLength < MIN_COMPRESS_BYTES) {
        return false;
      }
      if (!Number.isFinite(knownLength) && firstChunkLen > 0 && firstChunkLen < MIN_COMPRESS_BYTES) {
        return false;
      }
      return true;
    };

    const initCompressionIfEligible = (firstChunkLen: number): boolean => {
      if (decided) return gzipStream !== null;
      decided = true;
      if (!shouldCompress(firstChunkLen)) {
        return false;
      }

      res.setHeader('Content-Encoding', 'gzip');
      const existingVary = res.getHeader('Vary');
      if (!existingVary) {
        res.setHeader('Vary', 'Accept-Encoding');
      } else if (!String(existingVary).toLowerCase().includes('accept-encoding')) {
        res.setHeader('Vary', `${String(existingVary)}, Accept-Encoding`);
      }
      res.removeHeader('Content-Length');
      // RFC 9110: weaken strong ETags when applying content-coding transform
      const existingEtag = res.getHeader('ETag');
      if (typeof existingEtag === 'string' && existingEtag.startsWith('"')) {
        res.setHeader('ETag', `W/${existingEtag}`);
      }

      gzipStream = zlib.createGzip({ level: 6 });
      const activeGzip = gzipStream;
      activeGzip.on('data', (chunk: Buffer) => {
        if (res.destroyed || res.writableEnded) {
          activeGzip.destroy();
          return;
        }
        const ok = origWrite(chunk);
        if (!ok) {
          activeGzip.pause();
          res.once('drain', () => {
            if (!activeGzip.destroyed) {
              activeGzip.resume();
            }
          });
        }
      });
      activeGzip.on('end', () => {
        if (!res.writableEnded) {
          origEnd();
        }
      });
      activeGzip.on('error', () => {
        if (!res.writableEnded) {
          origEnd();
        }
      });
      res.once('close', () => {
        if (!res.writableEnded && !activeGzip.destroyed) {
          activeGzip.destroy();
        }
      });
      return true;
    };

    res.write = ((chunk: any, encoding?: any, cb?: any): boolean => {
      const len =
        chunk == null
          ? 0
          : Buffer.isBuffer(chunk)
            ? chunk.length
            : Buffer.byteLength(String(chunk), typeof encoding === 'string' ? (encoding as BufferEncoding) : 'utf8');
      if (initCompressionIfEligible(len) && gzipStream) {
        return gzipStream.write(chunk, encoding, cb);
      }
      return origWrite(chunk, encoding, cb);
    }) as typeof res.write;

    res.end = ((chunk?: any, encoding?: any, cb?: any) => {
      const hasChunk = chunk !== undefined && chunk !== null && typeof chunk !== 'function';
      const len = !hasChunk
        ? 0
        : Buffer.isBuffer(chunk)
          ? chunk.length
          : Buffer.byteLength(String(chunk), typeof encoding === 'string' ? (encoding as BufferEncoding) : 'utf8');
      if (initCompressionIfEligible(len) && gzipStream) {
        if (hasChunk) {
          gzipStream.end(chunk, encoding, cb);
        } else {
          gzipStream.end(typeof chunk === 'function' ? chunk : undefined);
        }
        return res;
      }
      return origEnd(chunk, encoding, cb);
    }) as typeof res.end;

    next();
  };
}
