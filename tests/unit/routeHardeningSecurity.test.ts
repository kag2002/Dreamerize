import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../../src/server/app';
import { setDatabase } from '../../src/server/db/connection';
import { seedDatabase } from '../../src/server/db/seed';
import { generateToken } from '../../src/server/services/authService';
import spaceRoutes from '../../src/server/routes/spaceRoutes';
import authRoutes from '../../src/server/routes/authRoutes';

describe('Route Hardening Security (Round 97)', () => {
  let db: DatabaseSync;
  const app = createApp();
  let rootAdminToken = '';
  let secondaryCreatorToken = '';

  beforeAll(() => {
    db = new DatabaseSync(':memory:');
    setDatabase(db);
    seedDatabase(db);

    rootAdminToken = generateToken({
      id: 'user-creator-admin',
      username: 'admin',
      email: 'admin@dreamerize.local',
      role: 'creator',
    });

    secondaryCreatorToken = generateToken({
      id: 'user-creator-secondary',
      username: 'other_creator',
      email: 'other@dreamerize.local',
      role: 'creator',
    });
  });

  afterAll(() => {
    setDatabase(null);
  });

  it('rejects malformed space identifiers containing spaces or punctuation with 400 BadRequest', async () => {
    const res1 = await request(app).get('/api/spaces/bad%20space%20id');
    expect(res1.status).toBe(400);
    expect(res1.body.error).toBe('BadRequest');

    const res2 = await request(app).get('/api/spaces/space;drop-table');
    expect(res2.status).toBe(400);
    expect(res2.body.error).toBe('BadRequest');

    // Valid slug still resolves cleanly
    const ok = await request(app).get('/api/spaces/starry-night');
    expect(ok.status).toBe(200);
    expect(ok.body.space.slug).toBe('starry-night');
  });

  it('orders optionalAuth/authMiddleware before rate-limit middleware on space & auth routes', () => {
    const getLayerNames = (router: any, routePath: string, method: string): string[] => {
      const layer = router.stack.find(
        (l: any) => l.route?.path === routePath && l.route?.methods?.[method],
      );
      return (layer?.route?.stack ?? []).map((s: any) => s.name);
    };

    const listSpacesLayers = getLayerNames(spaceRoutes, '/', 'get');
    expect(listSpacesLayers[0]).toBe('optionalAuth');
    expect(listSpacesLayers.length).toBeGreaterThanOrEqual(3);

    const getSpaceLayers = getLayerNames(spaceRoutes, '/:id', 'get');
    expect(getSpaceLayers[0]).toBe('optionalAuth');
    expect(getSpaceLayers.length).toBeGreaterThanOrEqual(3);

    const sessionLayers = getLayerNames(authRoutes, '/session', 'get');
    expect(sessionLayers[0]).toBe('optionalAuth');

    const meLayers = getLayerNames(authRoutes, '/me', 'get');
    expect(meLayers[0]).toBe('authMiddleware');

    const logoutLayers = getLayerNames(authRoutes, '/logout', 'post');
    expect(logoutLayers[0]).toBe('optionalAuth');
    expect(logoutLayers.length).toBeGreaterThanOrEqual(3);
  });

  it('restricts POST /api/admin/analytics/reset to root admin only (403 for non-root creators)', async () => {
    const forbidden = await request(app)
      .post('/api/admin/analytics/reset')
      .set('Authorization', `Bearer ${secondaryCreatorToken}`);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error).toBe('Forbidden');

    const allowed = await request(app)
      .post('/api/admin/analytics/reset')
      .set('Authorization', `Bearer ${rootAdminToken}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.success).toBe(true);
  });
});
