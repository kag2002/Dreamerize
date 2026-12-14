import { describe, it, expect, beforeAll } from 'vitest';
import express from 'express';
import request from 'supertest';
import { getDatabase } from '../../src/server/db/connection';
import { seedDatabase } from '../../src/server/db/seed';
import moatRoutes from '../../src/server/routes/moatRoutes';
import { generateToken } from '../../src/server/services/authService';
import { isSafeTrackRatingKey, sanitizeTrackRatings } from '../../src/client/scene/audio/AudioManager';

describe('Moat Routes & AudioManager Security Hardening (Round 109)', () => {
  const userToken = generateToken({
    id: 'user-creator-admin',
    username: 'creator',
    role: 'creator',
  });

  const app = express();
  app.use(express.json());
  app.use((_req, res, next) => {
    res.setHeader('Vary', 'Origin');
    next();
  });
  app.use('/api/moat', moatRoutes);

  beforeAll(() => {
    const db = getDatabase();
    seedDatabase(db);
  });

  it('preserves existing Vary tokens (Origin) when setting Authorization, Cookie on private moat routes', async () => {
    const res = await request(app)
      .get('/api/moat/profile')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(200);
    const vary = String(res.headers['vary'] || '');
    expect(vary).toContain('Origin');
    expect(vary).toContain('Authorization');
    expect(vary).toContain('Cookie');
    expect(res.headers['cache-control']).toBe('private, no-store');
  });

  it('rejects malformed entity IDs on DELETE /schedules/:id and non-HTTPS endpoints on DELETE /push-subscribe', async () => {
    const badSchedule = await request(app)
      .delete('/api/moat/schedules/..%2Fetc%2Fpasswd')
      .set('Authorization', `Bearer ${userToken}`);
    expect(badSchedule.status).toBe(400);

    const badEndpoint = await request(app)
      .delete('/api/moat/push-subscribe')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ endpoint: 'javascript:alert(1)' });
    expect(badEndpoint.status).toBe(400);
  });

  it('sets attachment Content-Disposition and nosniff on GET /export-my-data', async () => {
    const res = await request(app)
      .get('/api/moat/export-my-data')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toContain('attachment;');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['cache-control']).toBe('private, no-store');
  });

  it('rejects prototype-pollution keys and caps oversized maps in isSafeTrackRatingKey & sanitizeTrackRatings', () => {
    expect(isSafeTrackRatingKey('__proto__')).toBe(false);
    expect(isSafeTrackRatingKey('constructor')).toBe(false);
    expect(isSafeTrackRatingKey('prototype')).toBe(false);
    expect(isSafeTrackRatingKey('')).toBe(false);
    expect(isSafeTrackRatingKey('a'.repeat(513))).toBe(false);
    expect(isSafeTrackRatingKey('/music/vietnam-heritage/dawn.mp3')).toBe(true);

    const payload: Record<string, string> = {
      '/music/ok.mp3': 'like',
      constructor: 'like',
      prototype: 'dislike',
    };
    for (let i = 0; i < 300; i++) {
      payload[`/music/track_${i}.mp3`] = 'like';
    }
    const sanitized = sanitizeTrackRatings(payload);
    expect(Object.getPrototypeOf(sanitized)).toBeNull();
    expect('constructor' in sanitized).toBe(false);
    expect('prototype' in sanitized).toBe(false);
    expect(sanitized['/music/ok.mp3']).toBe('like');
    expect(Object.keys(sanitized).length).toBeLessThanOrEqual(256);
  });
});
