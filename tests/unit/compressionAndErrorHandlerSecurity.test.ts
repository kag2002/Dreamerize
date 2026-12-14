import { describe, expect, it } from 'vitest';
import { acceptsGzipEncoding } from '../../src/server/middleware/compression';
import { sanitizeLogString } from '../../src/server/middleware/errorHandler';

describe('compression middleware Accept-Encoding RFC 9110 parser', () => {
  it('accepts gzip/x-gzip/wildcard with positive q and rejects explicit q=0', () => {
    expect(acceptsGzipEncoding('gzip, deflate, br')).toBe(true);
    expect(acceptsGzipEncoding('br, x-gzip;q=0.5')).toBe(true);
    expect(acceptsGzipEncoding('*;q=0.8')).toBe(true);

    expect(acceptsGzipEncoding('gzip;q=0')).toBe(false);
    expect(acceptsGzipEncoding('gzip;q=0.000, *;q=1')).toBe(false);
    expect(acceptsGzipEncoding('br, *;q=0')).toBe(false);
    expect(acceptsGzipEncoding('')).toBe(false);
    expect(acceptsGzipEncoding(undefined)).toBe(false);
  });
});

describe('errorHandler log sanitization', () => {
  it('redacts Bearer tokens, JWTs, and strips CRLF / ASCII control / Unicode Bidi overrides', () => {
    const raw =
      'Auth failed Bearer tok_secret_999 eyJhbGciOiJIUzI1NiJ9.payload12345.sig987654321\r\nFAKE_LOG\u202E\u2066\u0007';
    const clean = sanitizeLogString(raw);
    expect(clean).not.toContain('tok_secret_999');
    expect(clean).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(clean).toContain('Bearer [REDACTED]');
    expect(clean).toContain('[REDACTED_JWT]');
    expect(clean).not.toMatch(/[\r\n\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/);
  });
});
