import { describe, expect, it } from 'vitest';
import {
  CascadedShadowController,
  resolveCsmPreset,
} from '../../src/client/scene/framework/CascadedShadowController';
import { PbrTextureWorkerPool } from '../../src/client/scene/textures/PbrTextureWorkerPool';

describe('CascadedShadowController', () => {
  it('resolves mobile vs desktop cascade presets safely', () => {
    const mobile = resolveCsmPreset(true);
    const desktop = resolveCsmPreset(false);

    expect(mobile.cascades).toBe(2);
    expect(mobile.shadowMapSize).toBe(1024);
    expect(mobile.maxFar).toBeLessThan(desktop.maxFar);
    expect(desktop.cascades).toBe(3);
    expect(desktop.shadowMapSize).toBe(2048);

    const ctrl = new CascadedShadowController();
    expect(() => ctrl.dispose()).not.toThrow();
  });
});

describe('PbrTextureWorkerPool', () => {
  it('falls back to deterministic DataTexture in Node/Vitest and disposes cleanly', async () => {
    const pool = new PbrTextureWorkerPool(2);
    expect(pool.isWorkerActive()).toBe(false);

    const tex = await pool.generate({
      recipe: 'stoneNoise',
      width: 16,
      height: 16,
      seed: 1234,
      baseHex: 0x8b7e6a,
    });
    expect(tex).toBeDefined();
    expect(tex.image.width).toBe(16);
    expect(tex.image.height).toBe(16);

    tex.dispose();
    pool.dispose();
  });
});
