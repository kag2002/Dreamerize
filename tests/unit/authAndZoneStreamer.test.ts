import { describe, it, expect } from 'vitest';
import jwt from 'jsonwebtoken';
import * as THREE from 'three';
import { generateToken, verifyToken } from '../../src/server/services/authService';
import { JWT_SECRET } from '../../src/server/config';
import { ZoneStreamer } from '../../src/client/scene/framework/ZoneStreamer';
import { ResourceScope } from '../../src/client/scene/framework/ResourceScope';

describe('authService JWT iss/aud pinning & ZoneStreamer idle scan skip', () => {
  it('accepts properly issued tokens and rejects tokens with wrong audience or issuer', () => {
    const token = generateToken({ id: 'u-1', username: 'alice', role: 'visitor' });
    const decoded = verifyToken(token);
    expect(decoded.sub).toBe('u-1');
    expect(decoded.role).toBe('visitor');

    const forgedOtherAud = jwt.sign(
      { sub: 'u-1', username: 'alice', role: 'creator' },
      JWT_SECRET,
      { algorithm: 'HS256', issuer: 'dreamerize-api', audience: 'other-service' },
    );
    expect(() => verifyToken(forgedOtherAud)).toThrow();
  });

  it('skips redundant spatial scans on stationary frames while still loading when camera moves', () => {
    let buildCalls = 0;
    const scene = new THREE.Scene();
    const streamer = new ZoneStreamer({
      mode: 'proximity',
      loadRadius: 50,
      unloadRadius: 80,
    });
    streamer.register({
      id: 'zone-far',
      region: 'north',
      center: new THREE.Vector3(200, 0, 0),
      radius: 10,
      build: () => {
        buildCalls++;
        return { group: new THREE.Group() };
      },
    });
    const makeCtx = () => ({ scene, scope: new ResourceScope(), shared: {} } as any);

    const pos = new THREE.Vector3(0, 0, 0);
    streamer.update(pos, makeCtx, 0.016);
    streamer.update(pos, makeCtx, 0.016);
    expect(buildCalls).toBe(0);

    pos.set(190, 0, 0);
    streamer.update(pos, makeCtx, 0.016);
    expect(buildCalls).toBe(1);
    streamer.disposeAll();
  });
});
