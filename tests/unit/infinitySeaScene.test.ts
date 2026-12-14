import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { InfinitySeaScene } from '../../src/client/scene/environments/infinitySea/InfinitySeaScene';

function createFakeGpuRenderer() {
  let activeRt: THREE.WebGLRenderTarget | null = null;
  const clearColor = new THREE.Color(0, 0, 0);
  let clearAlpha = 1;
  return {
    domElement: {
      clientWidth: 1280,
      clientHeight: 720,
      width: 1280,
      height: 720,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      style: {},
    },
    toneMapping: THREE.ACESFilmicToneMapping,
    toneMappingExposure: 1.0,
    clippingPlanes: [] as THREE.Plane[],
    capabilities: { getMaxAnisotropy: () => 4 },
    getContext: () => ({
      getExtension: () => null,
      getParameter: () => 'WebKit WebGL',
    }),
    getSize: (v: THREE.Vector2) => v.set(1280, 720),
    getPixelRatio: () => 1,
    getDrawingBufferSize: (v: THREE.Vector2) => v.set(1280, 720),
    getClearColor: (c: THREE.Color) => c.copy(clearColor),
    getClearAlpha: () => clearAlpha,
    setClearColor: vi.fn((c: THREE.ColorRepresentation, a = 1) => {
      clearColor.set(c);
      clearAlpha = a;
    }),
    getRenderTarget: () => activeRt,
    setRenderTarget: vi.fn((rt: THREE.WebGLRenderTarget | null) => {
      activeRt = rt;
    }),
    clear: vi.fn(),
    render: vi.fn(),
    dispose: vi.fn(),
  } as unknown as THREE.WebGLRenderer;
}

describe('InfinitySeaScene', () => {
  it('initializes, steps wave FBO without undefined uniform crash, switches themes, renders, and disposes cleanly', async () => {
    const scene = new InfinitySeaScene();
    const renderer = createFakeGpuRenderer();
    const camera = new THREE.PerspectiveCamera(54, 16 / 9, 0.15, 1800);
    camera.position.set(0, 1.85, 18);

    await scene.init(renderer, camera);

    expect(scene.getThemeOptions().map((t) => t.id)).toEqual([
      'golden-dawn',
      'lavender-dusk',
      'astral-twilight',
    ]);

    scene.setThemeId('lavender-dusk');
    expect(scene.getActiveThemeId()).toBe('lavender-dusk');

    // Step multiple frames with camera movement + ambient drops
    scene.update(0.016, 0.016);
    camera.position.set(1.5, 1.85, 16.0);
    scene.update(0.016, 0.032);
    scene.update(0.016, 3.0);

    expect(() => scene.render(renderer, camera)).not.toThrow();

    scene.setThemeId('astral-twilight');
    scene.update(0.016, 3.1);
    expect(() => scene.render(renderer, camera)).not.toThrow();

    scene.dispose();
  });
});
