import { describe, it, expect } from 'vitest';
import type { Request } from 'express';
import { telemetryService } from '../../src/server/services/telemetryService';

function mockReq(path: string, matchedRoute?: string): Request {
  return {
    method: 'GET',
    baseUrl: '',
    path,
    route: matchedRoute ? { path: matchedRoute } : undefined,
    ip: '203.0.113.42',
    headers: {},
    socket: { remoteAddress: '203.0.113.42' },
  } as unknown as Request;
}

describe('telemetryService route bucket cardinality protection', () => {
  it('collapses unmatched /api/* 404 probes into a single bucket instead of exhausting MAX_ROUTE_BUCKETS', () => {
    const now = Date.now();
    for (let i = 0; i < 120; i++) {
      telemetryService.recordHttpRequest(mockReq(`/api/nonexistent-probe-${i}`), 404, 1.5, 64, now + i);
    }
    // A real matched route recorded afterward must still get its own metric bucket
    telemetryService.recordHttpRequest(mockReq('/api/spaces', '/api/spaces'), 200, 4.2, 512, now + 200);

    const routesMap = (telemetryService as unknown as { routes: Map<string, unknown> }).routes;
    expect(routesMap.has('GET /api/*unmatched')).toBe(true);
    expect(routesMap.has('GET /api/nonexistent-probe-0')).toBe(false);
    expect(routesMap.has('GET /api/spaces')).toBe(true);
  });
});
