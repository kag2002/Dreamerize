import { describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { createHumanVerifyMiddleware } from '../../src/server/middleware/humanVerify';

function makeRes() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  } as unknown as Response;
}

describe('createHumanVerifyMiddleware (Cloudflare Turnstile + Honeypot)', () => {
  it('blocks bots that fill the hidden honeypot field', async () => {
    const mw = createHumanVerifyMiddleware({ secretKey: '' });
    const next = vi.fn();
    const res = makeRes();

    await mw({ body: { website: 'https://spam.example' }, headers: {}, socket: {} } as unknown as Request, res, next);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('blocks suspiciously instant form submissions (< 1.2s)', async () => {
    const mw = createHumanVerifyMiddleware({ secretKey: '', minFormFillMs: 1200 });
    const next = vi.fn();
    const res = makeRes();

    await mw(
      { body: { formStartedAt: Date.now() - 200 }, headers: {}, socket: {} } as unknown as Request,
      res,
      next,
    );
    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('passes cleanly in local dev when TURNSTILE_SECRET_KEY is not set', async () => {
    const mw = createHumanVerifyMiddleware({ secretKey: '' });
    const next = vi.fn();
    const res = makeRes();

    await mw({ body: {}, headers: {}, socket: {} } as unknown as Request, res, next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('verifies Cloudflare Turnstile token when secretKey is configured', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    }) as unknown as typeof fetch;

    const mw = createHumanVerifyMiddleware({
      secretKey: 'test-secret-key',
      fetchImpl: mockFetch,
    });
    const next = vi.fn();
    const res = makeRes();

    // Missing token -> 400
    await mw({ body: {}, headers: {}, socket: { remoteAddress: '1.2.3.4' } } as unknown as Request, res, next);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();

    // Valid token -> passes
    await mw(
      { body: { turnstileToken: 'valid-cf-token' }, headers: {}, socket: { remoteAddress: '1.2.3.4' } } as unknown as Request,
      res,
      next,
    );
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledTimes(1);
  });
});
