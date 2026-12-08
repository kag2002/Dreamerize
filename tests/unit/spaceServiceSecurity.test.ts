import { describe, it, expect } from 'vitest';
import { validateSpaceConfigPayload } from '../../src/server/services/spaceService';

describe('SpaceService Config Size & Key Hardening (Round 69)', () => {
  it('enforces the 64 KiB JSON byte-size cap on both create and update config payloads', () => {
    expect(() => validateSpaceConfigPayload({ sky: { mode: 'sunset' } })).not.toThrow();
    const oversized = { description: 'x'.repeat(70 * 1024) };
    expect(() => validateSpaceConfigPayload(oversized)).toThrow(/64 KiB/i);
  });

  it('rejects prototype-polluting top-level keys in space config objects', () => {
    const poisoned = JSON.parse('{"__proto__":{"polluted":true}}');
    expect(() => validateSpaceConfigPayload(poisoned)).toThrow(/forbidden/i);
    expect(() => validateSpaceConfigPayload({ constructor: {} })).toThrow(/forbidden/i);
  });
});
