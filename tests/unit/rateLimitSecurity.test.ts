import { describe, expect, it } from 'vitest';
import type { Request, Response } from 'express';
import { createRateLimitMiddleware, normalizeClientIp } from '../../src/server/middleware/rateLimit';

describe('rateLimit middleware security hardening', () => {
  it('normalizes IPv4-mapped IPv6 addresses case-insensitively', () => {
    expect(normalizeClientIp('::ffff:192.168.1.10')).toBe('192.168.1.10');
    expect(normalizeClientIp('::FFFF:192.168.1.10')).toBe('192.168.1.10');
    expect(normalizeClientIp('2001:db8::1')).toBe('2001:db8::1');
  });

  it('emits X-RateLimit-Reset and Cache-Control: no-store on 429 responses', () => {
    const limiter = createRateLimitMiddleware({
      windowMs: 10_000,
      maxRequests: 1,
      message: 'Too many requests',
      bypassInTest: false,
      keyGenerator: () => '10.0.0.5',
    });

    const headers = new Map<string, string>();
    let statusCode = 200;
    const req = { headers: {}, ip: '10.0.0.5', socket: { remoteAddress: '10.0.0.5' } } as unknown as Request;
    const res = {
      setHeader(name: string, val: string) {
        headers.set(name.toLowerCase(), val);
      },
      status(code: number) {
        statusCode = code;
        return this;
      },
      json() {
        return this;
      },
    } as unknown as Response;

    let nextCount = 0;
    limiter(req, res, () => {
      nextCount += 1;
    });
    expect(nextCount).toBe(1);
    expect(Number(headers.get('x-ratelimit-reset'))).toBeGreaterThan(0);

    limiter(req, res, () => {
      nextCount += 1;
    });
    expect(nextCount).toBe(1);
    expect(statusCode).toBe(429);
    expect(headers.get('cache-control')).toBe('no-store');
    expect(Number(headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
  });
});
