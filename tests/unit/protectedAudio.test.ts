import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  applyAudioMask,
  applyAudioMaskInPlace,
  decodeBase64,
  normalizeProtectedMusicPath,
  PROTECTED_AUDIO_HEADER,
  PROTECTED_AUDIO_HEADER_VALUE,
} from '../../src/shared/media/protectedAudio';
import { createMediaRoutes, signMediaTicket } from '../../src/server/routes/mediaRoutes';

describe('Protected audio cipher & signed media routes', () => {
  const secret = 'test-signing-secret-at-least-32-bytes-long';
  const rawBytes = Buffer.from('00000020ftypM4A 00000000M4A mp42isom-sample-audio-payload-1234567890');
  let tmpDir: string;
  let app: express.Express;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dreamerize-protected-audio-'));
    fs.mkdirSync(path.join(tmpDir, 'dong-ho'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'dong-ho', 'lotus.m4a'), rawBytes);
    fs.writeFileSync(path.join(tmpDir, '.hidden.m4a'), rawBytes);
    fs.writeFileSync(path.join(tmpDir, 'notes.txt'), Buffer.from('not-audio'));

    app = express();
    app.use(express.json());
    app.use(
      '/api/media',
      createMediaRoutes({
        musicDir: tmpDir,
        signingSecret: secret,
        mediaWorkerUrl: '',
        mediaCdnUrl: '',
      })
    );
  });

  afterAll(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('masks and unmasks symmetrically across multi-chunk offsets and scrambles headers', () => {
    const key = crypto.randomBytes(32);
    const fullMasked = applyAudioMask(new Uint8Array(rawBytes), key, 0);
    expect(Buffer.from(fullMasked).equals(rawBytes)).toBe(false);
    expect(Buffer.from(fullMasked).includes(Buffer.from('ftypM4A'))).toBe(false);

    // Split into 2 chunks to verify offset symmetry
    const split = 13;
    const chunkA = applyAudioMask(new Uint8Array(rawBytes.subarray(0, split)), key, 0);
    const chunkB = applyAudioMask(new Uint8Array(rawBytes.subarray(split)), key, split);
    expect(Buffer.concat([Buffer.from(chunkA), Buffer.from(chunkB)]).equals(Buffer.from(fullMasked))).toBe(true);

    applyAudioMaskInPlace(fullMasked, key, 0);
    expect(Buffer.from(fullMasked).equals(rawBytes)).toBe(true);
  });

  it('normalizes valid /music/ paths and rejects traversal, dotfiles, and non-audio files', () => {
    expect(normalizeProtectedMusicPath('/music/dong-ho/lotus.m4a')).toEqual({
      relPath: 'dong-ho/lotus.m4a',
      mimeType: 'audio/mp4',
    });
    expect(normalizeProtectedMusicPath('/music/calm.mp3?v=1')).toEqual({
      relPath: 'calm.mp3',
      mimeType: 'audio/mpeg',
    });

    expect(normalizeProtectedMusicPath('/music/../package.json')).toBeNull();
    expect(normalizeProtectedMusicPath('/music/%252e%252e/calm.mp3')).toBeNull();
    expect(normalizeProtectedMusicPath('/music/.hidden.m4a')).toBeNull();
    expect(normalizeProtectedMusicPath('/music/notes.txt')).toBeNull();
    expect(normalizeProtectedMusicPath('/other/lotus.m4a')).toBeNull();
  });

  it('enforces headers on /ticket and rejects invalid paths or missing files', async () => {
    const noHeader = await request(app)
      .post('/api/media/ticket')
      .send({ path: '/music/dong-ho/lotus.m4a' });
    expect(noHeader.status).toBe(403);

    const crossSite = await request(app)
      .post('/api/media/ticket')
      .set(PROTECTED_AUDIO_HEADER, PROTECTED_AUDIO_HEADER_VALUE)
      .set('Sec-Fetch-Site', 'cross-site')
      .send({ path: '/music/dong-ho/lotus.m4a' });
    expect(crossSite.status).toBe(403);

    const traversal = await request(app)
      .post('/api/media/ticket')
      .set(PROTECTED_AUDIO_HEADER, PROTECTED_AUDIO_HEADER_VALUE)
      .send({ path: '/music/../secret.m4a' });
    expect(traversal.status).toBe(400);

    const missing = await request(app)
      .post('/api/media/ticket')
      .set(PROTECTED_AUDIO_HEADER, PROTECTED_AUDIO_HEADER_VALUE)
      .send({ path: '/music/dong-ho/missing.m4a' });
    expect(missing.status).toBe(404);
  });

  it('issues tickets, blocks direct media dests, rejects tampered/expired tokens, and streams recoverable masked bytes', async () => {
    const ticketRes = await request(app)
      .post('/api/media/ticket')
      .set(PROTECTED_AUDIO_HEADER, PROTECTED_AUDIO_HEADER_VALUE)
      .send({ path: '/music/dong-ho/lotus.m4a' });
    expect(ticketRes.status).toBe(200);
    expect(ticketRes.headers['cache-control']).toContain('no-store');
    const { streamUrl, maskKey, mimeType, expiresAt } = ticketRes.body as {
      streamUrl: string;
      maskKey: string;
      mimeType: string;
      expiresAt: number;
    };
    expect(streamUrl).toMatch(/^\/api\/media\/stream\/.+$/);
    expect(mimeType).toBe('audio/mp4');
    expect(expiresAt).toBeGreaterThan(Date.now());

    // Direct browser/media dest requests must be blocked
    const noHeaderStream = await request(app).get(streamUrl);
    expect(noHeaderStream.status).toBe(403);

    const docDest = await request(app)
      .get(streamUrl)
      .set(PROTECTED_AUDIO_HEADER, PROTECTED_AUDIO_HEADER_VALUE)
      .set('Sec-Fetch-Dest', 'document');
    expect(docDest.status).toBe(403);

    const audioDest = await request(app)
      .get(streamUrl)
      .set(PROTECTED_AUDIO_HEADER, PROTECTED_AUDIO_HEADER_VALUE)
      .set('Sec-Fetch-Dest', 'audio');
    expect(audioDest.status).toBe(403);

    // Tampered token rejected
    const tampered = await request(app)
      .get(`${streamUrl}x`)
      .set(PROTECTED_AUDIO_HEADER, PROTECTED_AUDIO_HEADER_VALUE);
    expect(tampered.status).toBe(403);

    // Expired token rejected
    const expired = signMediaTicket('dong-ho/lotus.m4a', secret, -1000);
    const expiredRes = await request(app)
      .get(`/api/media/stream/${expired.token}`)
      .set(PROTECTED_AUDIO_HEADER, PROTECTED_AUDIO_HEADER_VALUE);
    expect(expiredRes.status).toBe(403);

    // Valid masked stream matches original byte-for-byte after unmasking
    const streamRes = await request(app)
      .get(streamUrl)
      .set(PROTECTED_AUDIO_HEADER, PROTECTED_AUDIO_HEADER_VALUE)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });

    expect(streamRes.status).toBe(200);
    expect(streamRes.headers['content-type']).toContain('application/octet-stream');
    expect(streamRes.headers['cache-control']).toContain('no-store');
    expect(streamRes.headers['x-content-type-options']).toBe('nosniff');

    const maskedBuf = streamRes.body as Buffer;
    expect(maskedBuf.length).toBe(rawBytes.length);
    expect(maskedBuf.equals(rawBytes)).toBe(false);

    const unmasked = new Uint8Array(maskedBuf);
    applyAudioMaskInPlace(unmasked, decodeBase64(maskKey), 0);
    expect(Buffer.from(unmasked).equals(rawBytes)).toBe(true);
  });
});
