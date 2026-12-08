import { describe, it, expect } from 'vitest';
import { normalizeCorsOrigin, buildCorsOriginOption } from '../../src/server/app';
import { hasValidAssetSignature } from '../../src/server/routes/spaceRoutes';

describe('Server CORS Normalization & 3D Asset Signature Validation (Round 61)', () => {
  it('normalizes mixed-case origins with trailing slashes and rejects non-http(s) schemes', () => {
    expect(normalizeCorsOrigin('HTTPS://Dreamerize.APP/')).toBe('https://dreamerize.app');
    expect(normalizeCorsOrigin('http://localhost:5173///')).toBe('http://localhost:5173');
    expect(normalizeCorsOrigin('javascript://evil.com')).toBeNull();
    expect(normalizeCorsOrigin('file:///etc/passwd')).toBeNull();
    expect(normalizeCorsOrigin('')).toBeNull();

    const originFn = buildCorsOriginOption('https://dreamerize.app/, https://staging.dreamerize.app', 'production');
    expect(typeof originFn).toBe('function');
    if (typeof originFn === 'function') {
      let allowed: boolean | undefined;
      originFn('HTTPS://Dreamerize.APP', (_err, ok) => {
        allowed = Boolean(ok);
      });
      expect(allowed).toBe(true);

      originFn('https://evil.example', (_err, ok) => {
        allowed = Boolean(ok);
      });
      expect(allowed).toBe(false);
    }
  });

  it('validates strict GLB v2 length/version, PLY end_header, and 32-byte-aligned splat payloads', () => {
    const validGlb = Buffer.alloc(24);
    validGlb.write('glTF', 0, 'ascii');
    validGlb.writeUInt32LE(2, 4);
    validGlb.writeUInt32LE(24, 8);
    expect(hasValidAssetSignature('glb', validGlb)).toBe(true);

    // Wrong version
    const badVerGlb = Buffer.from(validGlb);
    badVerGlb.writeUInt32LE(1, 4);
    expect(hasValidAssetSignature('glb', badVerGlb)).toBe(false);

    // Polyglot trailing garbage mismatching declared GLB total length
    const polyglotGlb = Buffer.concat([validGlb, Buffer.from('<script>alert(1)</script>')]);
    expect(hasValidAssetSignature('glb', polyglotGlb)).toBe(false);

    // PLY with proper header vs spoofed prefix
    expect(hasValidAssetSignature('ply', Buffer.from('ply\nformat binary_little_endian 1.0\nend_header\n'))).toBe(true);
    expect(hasValidAssetSignature('ply', Buffer.from('plywood<html></html>'))).toBe(false);

    // Splat alignment
    expect(hasValidAssetSignature('splat', Buffer.alloc(64))).toBe(true);
    expect(hasValidAssetSignature('splat', Buffer.alloc(33))).toBe(false);
  });
});
