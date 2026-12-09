import { describe, it, expect, vi } from 'vitest';
import { z } from 'zod';
import { hasForbiddenObjectKey, validateBody } from '../../src/server/middleware/validate';

describe('validateBody prototype-pollution guard', () => {
  it('detects forbidden keys in nested objects and arrays', () => {
    const protoPayload = JSON.parse('{"nested":{"__proto__":{"isAdmin":true}}}');
    expect(hasForbiddenObjectKey(protoPayload)).toBe(true);
    expect(hasForbiddenObjectKey({ items: [{ constructor: { prototype: {} } }] })).toBe(true);
    expect(hasForbiddenObjectKey({ name: 'ok', tags: ['a', 'b'] })).toBe(false);
  });

  it('rejects polluted JSON payloads with HTTP 400 before invoking next()', () => {
    const schema = z.object({ name: z.string() }).passthrough();
    const middleware = validateBody(schema);
    const req = { body: JSON.parse('{"name":"test","__proto__":{"polluted":true}}') } as any;
    const json = vi.fn();
    const status = vi.fn(() => ({ json }));
    const setHeader = vi.fn();
    const res = { status, setHeader } as any;
    const next = vi.fn();

    middleware(req, res, next);
    expect(status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });
});
