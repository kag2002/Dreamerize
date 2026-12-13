import { describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import {
  createCsrfOriginGuard,
  isSafeExternalHttpsUrl,
  stripDangerousKeys,
} from '../../src/server/middleware/securityHardening';

describe('OWASP Top-10 Security Hardening Middleware', () => {
  it('strips __proto__, constructor, and prototype keys recursively from JSON payloads', () => {
    const payload = JSON.parse('{"name":"ok","__proto__":{"isAdmin":true},"nested":{"constructor":{"x":1},"safe":42}}');
    stripDangerousKeys(payload);

    expect(Object.prototype.hasOwnProperty.call(payload, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(payload.nested, 'constructor')).toBe(false);
    expect(payload.name).toBe('ok');
    expect(payload.nested.safe).toBe(42);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  it('blocks cross-site cookie-authenticated POST requests (CSRF) while allowing same-origin', () => {
    const mw = createCsrfOriginGuard('https://dreamerize.app', 'production');
    const next = vi.fn();
    const res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as Response;

    // Cross-site request via Sec-Fetch-Site -> 403
    mw(
      {
        method: 'POST',
        headers: { cookie: 'token=abc', 'sec-fetch-site': 'cross-site' },
      } as unknown as Request,
      res,
      next,
    );
    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();

    // Same-origin request -> allowed
    mw(
      {
        method: 'POST',
        headers: {
          cookie: 'token=abc',
          'sec-fetch-site': 'same-origin',
          origin: 'https://dreamerize.app',
          host: 'dreamerize.app',
        },
      } as unknown as Request,
      res,
      next,
    );
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('blocks SSRF targets (localhost, cloud metadata 169.254.169.254, RFC1918, non-HTTPS)', () => {
    expect(isSafeExternalHttpsUrl('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
    expect(isSafeExternalHttpsUrl('http://fcm.googleapis.com/fcm/send/abc')).toBe(false);
    expect(isSafeExternalHttpsUrl('https://169.254.169.254/latest/meta-data/')).toBe(false);
    expect(isSafeExternalHttpsUrl('https://127.0.0.1:8080/admin')).toBe(false);
    expect(isSafeExternalHttpsUrl('https://localhost/secret')).toBe(false);
    expect(isSafeExternalHttpsUrl('https://10.0.0.1/internal')).toBe(false);
    expect(isSafeExternalHttpsUrl('https://192.168.1.1/router')).toBe(false);
  });
});
