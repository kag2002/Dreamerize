import { describe, expect, it } from 'vitest';
import { validateSpaceConfigPayload } from '../../src/server/services/spaceService';
import { scrubTelemetryErrorMessage, utf8ByteLength } from '../../src/client/services/telemetryClient';

describe('spaceService config payload security bounds', () => {
  it('accepts valid compact space configs', () => {
    const json = validateSpaceConfigPayload({
      ambientColor: '#ffffff',
      items: [1, 2, 3],
      nested: { ok: true },
    });
    expect(json).toContain('ambientColor');
  });

  it('rejects prototype pollution keys, oversized arrays, overly long keys, and excessive node graphs', () => {
    const poisoned = JSON.parse('{"__proto__":{"polluted":true}}');
    expect(() => validateSpaceConfigPayload(poisoned)).toThrow(/forbidden property key/i);

    const longArray = { list: new Array(300).fill(1) };
    expect(() => validateSpaceConfigPayload(longArray)).toThrow(/array exceeds maximum length/i);

    const longKeyObj: Record<string, number> = {};
    longKeyObj['k'.repeat(140)] = 1;
    expect(() => validateSpaceConfigPayload(longKeyObj)).toThrow(/key exceeds maximum length/i);

    const manyNodes: Record<string, number> = {};
    for (let i = 0; i < 1_600; i++) {
      manyNodes[`n${i}`] = i;
    }
    expect(() => validateSpaceConfigPayload(manyNodes)).toThrow(/maximum node count/i);
  });
});

describe('telemetryClient security & UTF-8 byte budget helpers', () => {
  it('redacts Bearer tokens, JWTs, query secrets, and strips control/bidi characters from error reports', () => {
    const raw =
      'Fetch failed Bearer eyJhbGciOiJIUzI1NiJ9.payload12345.sig987654321 at /api?token=supersecret123&ok=1\u0007\u202E';
    const scrubbed = scrubTelemetryErrorMessage(raw);
    expect(scrubbed).not.toContain('supersecret123');
    expect(scrubbed).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(scrubbed).toContain('Bearer [REDACTED]');
    expect(scrubbed).toContain('token=[REDACTED]');
    expect(scrubbed).not.toMatch(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/);
    expect(scrubbed.length).toBeLessThanOrEqual(118);
  });

  it('computes accurate UTF-8 byte length for multi-byte Vietnamese & emoji payloads', () => {
    expect(utf8ByteLength('abc')).toBe(3);
    expect(utf8ByteLength('Động Phong Nha')).toBeGreaterThan('Động Phong Nha'.length);
    expect(utf8ByteLength('🌊')).toBe(4);
  });
});
