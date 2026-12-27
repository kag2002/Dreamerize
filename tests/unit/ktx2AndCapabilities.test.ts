import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  loadKtx2TextureAsync,
  loadTextureWithKtx2Fallback,
  registerKtx2Manifest,
  resolveKtx2Url,
} from '../../src/client/scene/textures/Ktx2TextureManager';
import { probeRendererCapabilities } from '../../src/client/scene/framework/RendererCapabilities';

describe('Ktx2TextureManager', () => {
  it('resolves registered .ktx2 urls and falls back to DataTexture in headless Node', async () => {
    registerKtx2Manifest(['/textures/vietnam/aged-brick.ktx2']);
    expect(resolveKtx2Url('/textures/vietnam/aged-brick.jpg')).toBe('/textures/vietnam/aged-brick.ktx2');
    expect(resolveKtx2Url('/textures/vietnam/uncompressed.jpg')).toBeNull();

    const tex = loadTextureWithKtx2Fallback('/textures/vietnam/aged-brick.jpg', {
      repeatX: 2,
      repeatY: 3,
    });
    expect(tex).toBeInstanceOf(THREE.DataTexture);
    expect(tex.repeat.x).toBe(2);
    expect(tex.repeat.y).toBe(3);
    tex.dispose();

    const asyncTex = await loadKtx2TextureAsync('/textures/vietnam/aged-brick.jpg', {
      repeatX: 4,
      repeatY: 5,
    });
    expect(asyncTex).toBeInstanceOf(THREE.DataTexture);
    expect(asyncTex.repeat.x).toBe(4);
    expect(asyncTex.repeat.y).toBe(5);
    asyncTex.dispose();
  });
});

describe('probeRendererCapabilities', () => {
  it('returns capability flags safely without WebGL context', () => {
    const report = probeRendererCapabilities(null);
    expect(report.batchedMeshSupported).toBe(true);
    expect(report.float16Supported).toBe(true);
    expect(typeof report.webgpuAvailable).toBe('boolean');
    expect(typeof report.compressedFormats.astc).toBe('boolean');
  });
});
