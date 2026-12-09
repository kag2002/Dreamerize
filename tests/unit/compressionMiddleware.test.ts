import { describe, it, expect } from 'vitest';
import { EventEmitter } from 'node:events';
import zlib from 'node:zlib';
import { createGzipMiddleware } from '../../src/server/middleware/compression';

function createMockRes() {
  const headers = new Map<string, string | number | string[]>();
  const chunks: Buffer[] = [];
  const res = new EventEmitter() as any;
  res.statusCode = 200;
  res.writableEnded = false;
  res.destroyed = false;
  res.setHeader = (k: string, v: any) => headers.set(k.toLowerCase(), v);
  res.getHeader = (k: string) => headers.get(k.toLowerCase());
  res.removeHeader = (k: string) => headers.delete(k.toLowerCase());
  res.write = (chunk: any) => {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
    return true;
  };
  res.end = (chunk?: any) => {
    if (chunk !== undefined && chunk !== null && typeof chunk !== 'function') {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
    }
    res.writableEnded = true;
    res.emit('finish');
    return res;
  };
  return { res, chunks, headers };
}

describe('createGzipMiddleware security & HTTP correctness', () => {
  it('skips gzip compression on Cache-Control: no-store responses (BREACH mitigation)', () => {
    const mw = createGzipMiddleware();
    const { res, chunks, headers } = createMockRes();
    const req = { method: 'GET', path: '/api/auth/session', headers: { 'accept-encoding': 'gzip' } } as any;
    const payload = JSON.stringify({ secret: 'x'.repeat(2048) });

    mw(req, res, () => {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'private, no-store');
      res.end(payload);
    });

    expect(headers.get('content-encoding')).toBeUndefined();
    expect(Buffer.concat(chunks).toString('utf8')).toBe(payload);
  });

  it('compresses public cacheable JSON and weakens strong ETags to W/"..."', async () => {
    const mw = createGzipMiddleware();
    const { res, chunks, headers } = createMockRes();
    const req = { method: 'GET', path: '/api/spaces', headers: { 'accept-encoding': 'gzip' } } as any;
    const payload = JSON.stringify({ items: 'hello world '.repeat(200) });

    await new Promise<void>((resolve) => {
      res.once('finish', () => resolve());
      mw(req, res, () => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('ETag', '"abc123"');
        res.end(payload);
      });
    });

    expect(headers.get('content-encoding')).toBe('gzip');
    expect(headers.get('etag')).toBe('W/"abc123"');
    expect(zlib.gunzipSync(Buffer.concat(chunks)).toString('utf8')).toBe(payload);
  });
});
