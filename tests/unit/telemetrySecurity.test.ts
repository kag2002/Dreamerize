import { describe, it, expect, beforeEach } from 'vitest';
import type { Request } from 'express';
import { telemetryService } from '../../src/server/services/telemetryService';

function mockReq(overrides: Partial<Request>): Request {
  return {
    method: 'GET',
    baseUrl: '',
    path: '/',
    ip: '127.0.0.1',
    headers: {},
    socket: { remoteAddress: '127.0.0.1' } as any,
    ...overrides,
  } as Request;
}

describe('TelemetryStore Route-Bucket Exhaustion Defense (Round 64)', () => {
  beforeEach(() => {
    telemetryService.resetAll();
  });

  it('collapses unmatched 404 scanner paths so arbitrary URLs cannot exhaust MAX_ROUTE_BUCKETS', () => {
    // Simulate a 404 scanner hitting 120 distinct random paths without Express route matches
    for (let i = 0; i < 120; i++) {
      telemetryService.recordHttpRequest(
        mockReq({ method: 'GET', path: `/wp-admin/probe-${i}-${'a'.repeat(200)}` }),
        404,
        2.5,
        128,
      );
    }

    // Real matched API route afterwards must still get its own bucket cleanly
    telemetryService.recordHttpRequest(
      mockReq({ method: 'GET', baseUrl: '/api/spaces', route: { path: '/:id' }, path: '/vietnam-heritage' }),
      200,
      8.0,
      4096,
    );

    const overview = telemetryService.getAdminOverview(1);
    const routes = overview.traffic.topEndpoints.map((e) => e.route);
    expect(routes).toContain('GET /*unmatched');
    expect(routes).toContain('GET /api/spaces/:id');
    expect(routes.length).toBeLessThanOrEqual(4);
  });
});
