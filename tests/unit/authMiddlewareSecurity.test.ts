import { describe, expect, it } from 'vitest';
import type { Request, Response } from 'express';
import { authMiddleware, extractAuthToken, optionalAuth } from '../../src/server/middleware/auth';
import { generateToken } from '../../src/server/services/authService';

describe('auth middleware security hardening', () => {
  it('enforces strict 3-segment JWS compact format and bounded header lengths in extractAuthToken()', () => {
    const validJwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1MSJ9.c2lnbmF0dXJl';
    expect(extractAuthToken({ headers: { authorization: `Bearer ${validJwt}` }, cookies: {} })).toBe(validJwt);
    expect(extractAuthToken({ headers: {}, cookies: { token: validJwt } })).toBe(validJwt);

    // Rejects non-3-segment tokens, whitespace/control chars, and oversized headers
    expect(extractAuthToken({ headers: { authorization: 'Bearer not-a-jwt' }, cookies: {} })).toBeUndefined();
    expect(extractAuthToken({ headers: { authorization: 'Bearer a.b.c.d' }, cookies: {} })).toBeUndefined();
    expect(extractAuthToken({ headers: { authorization: `Bearer ${'a'.repeat(2100)}.b.c` }, cookies: {} })).toBeUndefined();
  });

  it('appends Vary without clobbering existing values and marks optionalAuth responses private/no-store when authenticated', () => {
    const token = generateToken({ id: 'u1', username: 'alice', role: 'visitor' });
    const headers = new Map<string, string>([['vary', 'Origin']]);
    const req = { headers: { authorization: `Bearer ${token}` }, cookies: {} } as unknown as Request;
    const res = {
      getHeader(name: string) {
        return headers.get(name.toLowerCase());
      },
      setHeader(name: string, val: string) {
        headers.set(name.toLowerCase(), val);
      },
      status() {
        return this;
      },
      json() {
        return this;
      },
    } as unknown as Response;

    let called = false;
    optionalAuth(req, res, () => {
      called = true;
    });
    expect(called).toBe(true);
    expect(req.user?.id).toBe('u1');
    expect(headers.get('vary')).toBe('Origin, Authorization, Cookie');
    expect(headers.get('cache-control')).toBe('private, no-store');

    // Also verify authMiddleware preserves existing Vary
    const headers2 = new Map<string, string>([['vary', 'Accept-Encoding']]);
    const res2 = {
      getHeader: (n: string) => headers2.get(n.toLowerCase()),
      setHeader: (n: string, v: string) => headers2.set(n.toLowerCase(), v),
      status: () => res2,
      json: () => res2,
    } as unknown as Response;
    authMiddleware(req, res2, () => {});
    expect(headers2.get('vary')).toBe('Accept-Encoding, Authorization, Cookie');
  });
});
