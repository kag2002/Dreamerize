import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { getDatabase } from '../../src/server/db/connection';
import { seedDatabase } from '../../src/server/db/seed';
import { createApp } from '../../src/server/app';
import { generateToken } from '../../src/server/services/authService';

describe('moatRoutes security hardening', () => {
  const app = createApp();
  beforeAll(() => {
    const db = getDatabase();
    seedDatabase(db);
  });

  it('rejects invalid /remixes/:slug and /remixes?spaceSlug= inputs with 400', async () => {
    const res1 = await request(app).get('/api/moat/remixes/bad$slug!chars');
    expect(res1.status).toBe(400);

    const res2 = await request(app).get('/api/moat/remixes?spaceSlug=bad%20slug!');
    expect(res2.status).toBe(400);
  });

  it('sets Cache-Control: private, no-store and Vary on authenticated /api/moat/profile & /friends', async () => {
    const token = generateToken({ id: 'user-creator-admin', username: 'creator', role: 'creator' });

    const profileRes = await request(app)
      .get('/api/moat/profile')
      .set('Authorization', `Bearer ${token}`);
    expect(profileRes.status).toBe(200);
    expect(profileRes.headers['cache-control']).toBe('private, no-store');
    expect(String(profileRes.headers['vary'] || '')).toContain('Authorization');

    const friendsRes = await request(app)
      .get('/api/moat/friends')
      .set('Authorization', `Bearer ${token}`);
    expect(friendsRes.status).toBe(200);
    expect(friendsRes.headers['cache-control']).toBe('private, no-store');
  });
});
