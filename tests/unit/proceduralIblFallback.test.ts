import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { attachFallbackPmremEnvironment } from '../../src/client/scene/framework/ProceduralIblFallback';

describe('attachFallbackPmremEnvironment', () => {
  it('does not override an existing scene.environment', () => {
    const scene = new THREE.Scene();
    const existing = new THREE.Texture();
    scene.environment = existing;

    const handle = attachFallbackPmremEnvironment(scene, null);
    expect(handle).toBeNull();
    expect(scene.environment).toBe(existing);
    existing.dispose();
  });

  it('returns null safely under headless/mock renderers without crashing', () => {
    const scene = new THREE.Scene();
    const handle = attachFallbackPmremEnvironment(scene, undefined);
    expect(handle).toBeNull();
    expect(scene.environment).toBeNull();
  });
});
