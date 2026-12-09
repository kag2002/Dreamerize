import { describe, it, expect } from 'vitest';
import { validateSpaceConfigPayload } from '../../src/server/services/spaceService';

describe('validateSpaceConfigPayload security hardening', () => {
  it('accepts valid nested space configuration payloads', () => {
    const json = validateSpaceConfigPayload({
      sky: { topColor: '#102030', stars: 250 },
      audio: { volume: 0.7, tracks: ['ambient.mp3'] },
    });
    expect(json).toContain('ambient.mp3');
  });

  it('rejects nested prototype-pollution keys inside objects and arrays', () => {
    const nestedProto = JSON.parse('{"sky":{"__proto__":{"polluted":true}}}');
    expect(() => validateSpaceConfigPayload(nestedProto)).toThrow(/forbidden property key/i);

    const nestedConstructor = {
      audio: { tracks: [{ constructor: { prototype: { hacked: true } } }] },
    };
    expect(() => validateSpaceConfigPayload(nestedConstructor)).toThrow(/forbidden property key/i);
  });

  it('rejects excessively deeply nested configuration objects', () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 12; i++) {
      deep = { child: deep };
    }
    expect(() => validateSpaceConfigPayload(deep)).toThrow(/maximum nesting depth/i);
  });
});
