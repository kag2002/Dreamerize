import { describe, it, expect, vi } from 'vitest';
import type { Request, Response } from 'express';
import { createRateLimitMiddleware, resolveHttpClientIp } from '../../src/server/middleware/rateLimit';

function makeMockReq(ip: string, headers: Record<string, string> = {}, trustProxy = false): Request {
  return {
    ip,
    headers,
    socket: { remoteAddress: ip },
    app: { get: (k: string) => (k === 'trust proxy' ? trustProxy : undefined) },
  } as unknown as Request;
}

function makeMockRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: unknown = null;
  const res = {
    setHeader(k: string, v: string) {
      headers[k] = v;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      body = payload;
      return res;
    },
  } as unknown as Response;
  return { res, getStatus: () => statusCode, getBody: () => body, headers };
}

describe('HTTP rateLimit middleware & trust proxy IP resolution', () => {
  it('honors cf-connecting-ip only when Express trust proxy is enabled', () => {
    const untrustedReq = makeMockReq('10.0.0.1', { 'cf-connecting-ip': '203.0.113.5' }, false);
    expect(resolveHttpClientIp(untrustedReq)).toBe('10.0.0.1');

    const trustedReq = makeMockReq('10.0.0.1', { 'cf-connecting-ip': '203.0.113.5' }, true);
    expect(resolveHttpClientIp(trustedReq)).toBe('203.0.113.5');
  });

  it('enforces maxRequests and emits 429 with Retry-After header', () => {
    const mw = createRateLimitMiddleware({
      windowMs: 60_000,
      maxRequests: 2,
      message: 'Rate limit hit',
      bypassInTest: false,
    });
    const next = vi.fn();

    mw(makeMockReq('192.0.2.10'), makeMockRes().res, next);
    mw(makeMockReq('192.0.2.10'), makeMockRes().res, next);
    expect(next).toHaveBeenCalledTimes(2);

    const blocked = makeMockRes();
    mw(makeMockReq('192.0.2.10'), blocked.res, next);
    expect(next).toHaveBeenCalledTimes(2);
    expect(blocked.getStatus()).toBe(429);
    expect(Number(blocked.headers['Retry-After'])).toBeGreaterThanOrEqual(1);
    expect(blocked.getBody()).toEqual({ error: 'TooManyRequests', message: 'Rate limit hit' });
  });

  it('evicts oldest keys when maxBuckets cap is reached', () => {
    const mw = createRateLimitMiddleware({
      windowMs: 60_000,
      maxRequests: 1,
      maxBuckets: 2,
      message: 'Blocked',
      bypassInTest: false,
    });
    const next = vi.fn();

    // Fill bucket limit with ip1 and ip2, then ip3 evicts ip1
    mw(makeMockReq('1.1.1.1'), makeMockRes().res, next);
    mw(makeMockReq('2.2.2.2'), makeMockRes().res, next);
    mw(makeMockReq('3.3.3.3'), makeMockRes().res, next);
    expect(next).toHaveBeenCalledTimes(3);

    // ip1 was evicted so a fresh request succeeds again
    mw(makeMockReq('1.1.1.1'), makeMockRes().res, next);
    expect(next).toHaveBeenCalledTimes(4);
  });
});
