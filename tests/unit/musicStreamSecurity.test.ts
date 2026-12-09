import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createMusicStreamMiddleware,
  matchesIfNoneMatch,
  matchesIfRange,
} from '../../src/server/middleware/musicStream';

describe('musicStream middleware security & RFC 9110 caching (Round 98)', () => {
  let tmpDir: string;
  let app: express.Express;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dreamerize-music-'));
    fs.writeFileSync(path.join(tmpDir, 'calm.mp3'), Buffer.from('0123456789abcdef0123456789abcdef'));
    fs.writeFileSync(path.join(tmpDir, '.secret.mp3'), Buffer.from('hidden'));
    fs.writeFileSync(path.join(tmpDir, 'notes.txt'), Buffer.from('not-audio'));

    app = express();
    app.use(createMusicStreamMiddleware(tmpDir));
    app.use((_req, res) => {
      res.status(404).json({ error: 'NotFound' });
    });
  });

  afterAll(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('evaluates RFC 9110 If-None-Match multi-ETag, weak tags, and wildcards safely', () => {
    const etag = 'W/"20-19b2c"';
    expect(matchesIfNoneMatch('*', etag)).toBe(true);
    expect(matchesIfNoneMatch('"20-19b2c"', etag)).toBe(true);
    expect(matchesIfNoneMatch('W/"other", W/"20-19b2c"', etag)).toBe(true);
    expect(matchesIfNoneMatch('W/"mismatch"', etag)).toBe(false);
    expect(matchesIfNoneMatch('a'.repeat(300), etag)).toBe(false);

    expect(matchesIfRange(undefined, etag)).toBe(true);
    expect(matchesIfRange(etag, etag)).toBe(true);
    expect(matchesIfRange('W/"stale-tag"', etag)).toBe(false);
  });

  it('blocks path traversal, double-encoded traversal, dotfiles, and non-audio files', async () => {
    const res1 = await request(app).get('/music/../package.json');
    expect(res1.status).toBe(404);

    const res2 = await request(app).get('/music/%252e%252e/calm.mp3');
    expect(res2.status).toBe(404);

    const res3 = await request(app).get('/music/.secret.mp3');
    expect(res3.status).toBe(404);

    const res4 = await request(app).get('/music/notes.txt');
    expect(res4.status).toBe(404);
  });

  it('serves 200, 304 for multi-ETag If-None-Match, 206 for Range, and falls back to 200 on If-Range mismatch', async () => {
    const fullRes = await request(app).get('/music/calm.mp3');
    expect(fullRes.status).toBe(200);
    expect(fullRes.headers['content-type']).toBe('audio/mpeg');
    expect(fullRes.headers['x-content-type-options']).toBe('nosniff');
    expect(fullRes.headers['cross-origin-resource-policy']).toBe('same-origin');
    const etag = fullRes.headers.etag;
    expect(etag).toMatch(/^W\/"[0-9a-f]+-[0-9a-f]+"$/);

    const notModified = await request(app)
      .get('/music/calm.mp3')
      .set('If-None-Match', `"deadbeef", ${etag}`);
    expect(notModified.status).toBe(304);

    const partial = await request(app)
      .get('/music/calm.mp3')
      .set('Range', 'bytes=0-7')
      .set('If-Range', etag);
    expect(partial.status).toBe(206);
    expect(partial.headers['content-range']).toBe('bytes 0-7/32');
    expect(partial.body.length).toBe(8);

    // Mismatched If-Range must return full 200 OK instead of 206
    const staleRange = await request(app)
      .get('/music/calm.mp3')
      .set('Range', 'bytes=0-7')
      .set('If-Range', 'W/"stale-etag"');
    expect(staleRange.status).toBe(200);
    expect(staleRange.body.length).toBe(32);

    const badRange = await request(app)
      .get('/music/calm.mp3')
      .set('Range', 'bytes=999-1000');
    expect(badRange.status).toBe(416);
  });
});
