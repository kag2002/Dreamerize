import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../../src/server/app';
import { setDatabase } from '../../src/server/db/connection';
import { seedDatabase } from '../../src/server/db/seed';
import { telemetryService } from '../../src/server/services/telemetryService';

describe('Admin Observability, Traffic & Map/Feature Effectiveness API', () => {
  let db: DatabaseSync;
  const app = createApp();
  let creatorToken = '';
  let visitorToken = '';

  beforeAll(async () => {
    db = new DatabaseSync(':memory:');
    setDatabase(db);
    seedDatabase(db);
    telemetryService.resetAll();

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'AdminPass123!' });
    creatorToken = adminLogin.body.token;

    const visitorLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'visitor', password: 'VisitorPass123!' });
    visitorToken = visitorLogin.body.token;
  });

  afterAll(() => {
    setDatabase(null);
  });

  it('enforces RBAC on /api/admin/* endpoints (401 unauth, 403 visitor, 200 creator)', async () => {
    const unauth = await request(app).get('/api/admin/overview');
    expect(unauth.status).toBe(401);

    const forbidden = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${visitorToken}`);
    expect(forbidden.status).toBe(403);

    const ok = await request(app)
      .get('/api/admin/overview?range=24h')
      .set('Authorization', `Bearer ${creatorToken}`);
    expect(ok.status).toBe(200);
    expect(ok.body.success).toBe(true);
    expect(ok.body.overview.system.cpuCores).toBeGreaterThanOrEqual(1);
    expect(ok.body.overview.traffic.totalRequests).toBeGreaterThan(0);
    expect(ok.body.overview.traffic.timeline).toHaveLength(60);
  });

  it('ingests telemetry batches (JSON and sendBeacon text/plain) and computes map & feature effectiveness', async () => {
    // Reject malformed payload
    const bad = await request(app)
      .post('/api/analytics/events')
      .send({ events: [{ eventType: 'invalid_type', sessionId: 's1' }] });
    expect(bad.status).toBe(400);

    // High-engagement session on ghibli-valley
    const batch1 = await request(app)
      .post('/api/analytics/events')
      .send({
        events: [
          { eventType: 'map_view', sessionId: 'ses_alpha1', spaceSlug: 'ghibli-valley' },
          { eventType: 'map_load', sessionId: 'ses_alpha1', spaceSlug: 'ghibli-valley', durationMs: 620 },
          { eventType: 'perf_sample', sessionId: 'ses_alpha1', spaceSlug: 'ghibli-valley', valueNum: 58.5 },
          { eventType: 'feature_use', sessionId: 'ses_alpha1', spaceSlug: 'ghibli-valley', featureName: 'pet_auto_wander' },
          { eventType: 'feature_use', sessionId: 'ses_alpha1', spaceSlug: 'ghibli-valley', featureName: 'pet_auto_wander' },
          { eventType: 'feature_use', sessionId: 'ses_alpha1', spaceSlug: 'ghibli-valley', featureName: 'weather_rain' },
          { eventType: 'map_exit', sessionId: 'ses_alpha1', spaceSlug: 'ghibli-valley', durationMs: 210_000 },
        ],
      });
    expect(batch1.status).toBe(202);
    expect(batch1.body.accepted).toBe(7);

    // sendBeacon text/plain batch: low-FPS quick-bounce session on cosmic-blackhole
    const beaconBody = JSON.stringify({
      events: [
        { eventType: 'map_view', sessionId: 'ses_beta2', spaceSlug: 'cosmic-blackhole' },
        { eventType: 'perf_sample', sessionId: 'ses_beta2', spaceSlug: 'cosmic-blackhole', valueNum: 24.0 },
        { eventType: 'map_exit', sessionId: 'ses_beta2', spaceSlug: 'cosmic-blackhole', durationMs: 8_000 },
      ],
    });
    const batch2 = await request(app)
      .post('/api/analytics/events')
      .set('Content-Type', 'text/plain')
      .send(beaconBody);
    expect(batch2.status).toBe(202);
    expect(batch2.body.accepted).toBe(3);

    const ovRes = await request(app)
      .get('/api/admin/overview?range=24h')
      .set('Authorization', `Bearer ${creatorToken}`);
    expect(ovRes.status).toBe(200);

    const { maps, features, summary } = ovRes.body.overview;
    expect(summary.totalEventsInRange).toBe(10);
    expect(summary.activeSessionsInRange).toBe(2);

    const ghibli = maps.find((m: any) => m.spaceSlug === 'ghibli-valley');
    const cosmic = maps.find((m: any) => m.spaceSlug === 'cosmic-blackhole');
    expect(ghibli).toBeDefined();
    expect(cosmic).toBeDefined();
    expect(ghibli.avgDwellSec).toBe(210);
    expect(ghibli.avgFps).toBe(58.5);
    expect(ghibli.effectivenessScore).toBeGreaterThan(cosmic.effectivenessScore);
    expect(cosmic.p10Fps).toBe(24);
    expect(cosmic.insight).toBe('Giật cục bộ (p10 FPS thấp)');

    const petFeature = features.find((f: any) => f.featureName === 'pet_auto_wander');
    expect(petFeature).toBeDefined();
    expect(petFeature.uses).toBe(2);
    expect(petFeature.adoptionRatePct).toBe(50);
    expect(petFeature.repeatRatio).toBe(2);
    expect(petFeature.topSpaceSlug).toBe('ghibli-valley');
  });

  it('computes funnel, device/GPU profile, rendering health, client errors, transitions & recommendations', async () => {
    telemetryService.resetAll();

    const batch = await request(app)
      .post('/api/analytics/events')
      .send({
        events: [
          // Session 1: Desktop user goes full funnel (Landing -> Map -> Feature -> >60s -> Multiplayer -> Switch)
          {
            eventType: 'feature_use',
            sessionId: 'ses_deep1',
            featureName: 'session:device_profile',
            meta: { deviceType: 'desktop', viewport: '1280-1919', gpu: 'Apple M2 Pro', webgpu: true },
          },
          { eventType: 'feature_use', sessionId: 'ses_deep1', featureName: 'funnel:landing_view' },
          { eventType: 'map_view', sessionId: 'ses_deep1', spaceSlug: 'ghibli-valley' },
          { eventType: 'map_load', sessionId: 'ses_deep1', spaceSlug: 'ghibli-valley', durationMs: 950 },
          {
            eventType: 'perf_sample',
            sessionId: 'ses_deep1',
            spaceSlug: 'ghibli-valley',
            valueNum: 59,
            meta: { deviceType: 'desktop', drawCalls: 110, triangles: 145000, heapMb: 180, qualityTier: 'high' },
          },
          { eventType: 'feature_use', sessionId: 'ses_deep1', spaceSlug: 'ghibli-valley', featureName: 'room_join' },
          {
            eventType: 'feature_use',
            sessionId: 'ses_deep1',
            spaceSlug: 'ghibli-valley',
            featureName: 'map_switch',
            meta: { from: 'ghibli-valley', to: 'starry-night' },
          },
          { eventType: 'map_exit', sessionId: 'ses_deep1', spaceSlug: 'ghibli-valley', durationMs: 120_000 },

          // Session 2: Mobile user hits heavy map with high draw calls, low p10 FPS, slow load, and JS error
          {
            eventType: 'feature_use',
            sessionId: 'ses_deep2',
            featureName: 'session:device_profile',
            meta: { deviceType: 'mobile', viewport: '<768', gpu: 'Adreno 650', webgpu: false },
          },
          { eventType: 'feature_use', sessionId: 'ses_deep2', featureName: 'funnel:landing_view' },
          { eventType: 'map_view', sessionId: 'ses_deep2', spaceSlug: 'cosmic-blackhole' },
          { eventType: 'map_load', sessionId: 'ses_deep2', spaceSlug: 'cosmic-blackhole', durationMs: 3600 },
          {
            eventType: 'perf_sample',
            sessionId: 'ses_deep2',
            spaceSlug: 'cosmic-blackhole',
            valueNum: 22,
            meta: { deviceType: 'mobile', drawCalls: 310, triangles: 420000, heapMb: 340, qualityTier: 'low' },
          },
          {
            eventType: 'client_error',
            sessionId: 'ses_deep2',
            spaceSlug: 'cosmic-blackhole',
            featureName: 'webgl_context_lost',
            meta: { message: 'WebGL context lost', deviceType: 'mobile' },
          },

          // Session 3: Landing-only bounce
          { eventType: 'feature_use', sessionId: 'ses_deep3', featureName: 'funnel:landing_view' },
        ],
      });
    expect(batch.status).toBe(202);

    const ovRes = await request(app)
      .get('/api/admin/overview?range=24h')
      .set('Authorization', `Bearer ${creatorToken}`);
    expect(ovRes.status).toBe(200);

    const ov = ovRes.body.overview;

    // Internal events should NOT pollute user-facing features list
    const featureNames = ov.features.map((f: any) => f.featureName);
    expect(featureNames).not.toContain('session:device_profile');
    expect(featureNames).not.toContain('funnel:landing_view');
    expect(featureNames).not.toContain('map_switch');
    expect(featureNames).toContain('room_join');

    // Funnel assertions: 3 entry -> 2 map -> 1 feature -> 1 >60s -> 1 multiplayer
    expect(ov.funnel).toHaveLength(5);
    expect(ov.funnel[0].sessions).toBe(3);
    expect(ov.funnel[1].sessions).toBe(2);
    expect(ov.funnel[4].sessions).toBe(1);

    // Device / GPU / WebGPU assertions
    expect(ov.devices.webgpuSupportPct).toBe(50);
    expect(ov.devices.breakdown.find((d: any) => d.deviceType === 'mobile')?.avgFps).toBe(22);
    expect(ov.devices.breakdown.find((d: any) => d.deviceType === 'desktop')?.avgFps).toBe(59);
    expect(ov.devices.topGpus.some((g: any) => g.gpu === 'Apple M2 Pro')).toBe(true);

    // Rendering health per map
    const cosmic = ov.maps.find((m: any) => m.spaceSlug === 'cosmic-blackhole');
    expect(cosmic.avgDrawCalls).toBe(310);
    expect(cosmic.avgTrianglesK).toBe(420);
    expect(cosmic.p95LoadMs).toBe(3600);
    expect(cosmic.p10Fps).toBe(22);

    // Client errors & crash-free rate (2 of 3 sessions crash-free = 66.7%)
    expect(ov.clientErrors.totalErrors).toBe(1);
    expect(ov.clientErrors.affectedSessions).toBe(1);
    expect(ov.clientErrors.crashFreeSessionRatePct).toBeCloseTo(66.7, 1);
    expect(ov.clientErrors.topErrors[0].kind).toBe('webgl_context_lost');

    // Map transitions
    expect(ov.transitions).toHaveLength(1);
    expect(ov.transitions[0]).toEqual({ fromSlug: 'ghibli-valley', toSlug: 'starry-night', count: 1 });

    // Automated recommendations should flag stutter, draw calls, slow load, mobile FPS, and client errors
    const recIds = ov.recommendations.map((r: any) => r.id);
    expect(recIds).toContain('stutter-cosmic-blackhole');
    expect(recIds).toContain('drawcalls-cosmic-blackhole');
    expect(recIds).toContain('load-cosmic-blackhole');
    expect(recIds).toContain('client-errors');
    expect(recIds).toContain('mobile-fps');
  });

  it('allows admin to list spaces, toggle publish state, and reset analytics', async () => {
    const listRes = await request(app)
      .get('/api/admin/spaces')
      .set('Authorization', `Bearer ${creatorToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.spaces.length).toBeGreaterThanOrEqual(11);

    const target = listRes.body.spaces.find((s: any) => s.slug === 'starry-night');
    const hideRes = await request(app)
      .patch(`/api/admin/spaces/${target.id}/publish`)
      .set('Authorization', `Bearer ${creatorToken}`)
      .send({ isPublished: false });
    expect(hideRes.status).toBe(200);
    expect(hideRes.body.space.isPublished).toBe(false);

    // Restore publish state
    const showRes = await request(app)
      .patch(`/api/admin/spaces/${target.id}/publish`)
      .set('Authorization', `Bearer ${creatorToken}`)
      .send({ isPublished: true });
    expect(showRes.status).toBe(200);
    expect(showRes.body.space.isPublished).toBe(true);

    // Reset analytics cleanly
    const resetRes = await request(app)
      .post('/api/admin/analytics/reset')
      .set('Authorization', `Bearer ${creatorToken}`);
    expect(resetRes.status).toBe(200);

    const afterReset = await request(app)
      .get('/api/admin/overview?range=24h')
      .set('Authorization', `Bearer ${creatorToken}`);
    expect(afterReset.body.overview.summary.totalEventsInRange).toBe(0);

    // Untrusted qualityTier / deviceType values must not pollute admin telemetry cardinality
    await request(app)
      .post('/api/analytics/events')
      .send({
        events: [
          {
            eventType: 'perf_sample',
            sessionId: 'ses_spoof',
            spaceSlug: 'vietnam-heritage',
            valueNum: 55,
            meta: { deviceType: 'spoofed-device-999', qualityTier: 'ultra-spoofed' },
          },
        ],
      });
    const spoofOv = await request(app)
      .get('/api/admin/overview?range=24h')
      .set('Authorization', `Bearer ${creatorToken}`);
    expect(spoofOv.status).toBe(200);
    expect(spoofOv.body.overview.devices.qualityTiers).toEqual([]);
  });
});
