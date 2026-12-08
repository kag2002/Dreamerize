import { describe, it, expect, vi, afterEach } from 'vitest';
import * as THREE from 'three';
import { GaussianSplatScene } from '../../src/client/scene/loaders/GaussianSplatScene';
import { GlbEnvironmentScene } from '../../src/client/scene/loaders/GlbEnvironmentScene';
import { ZoneStreamer } from '../../src/client/scene/framework/ZoneStreamer';

describe('Client 3D Loader & ZoneStreamer Safety (Round 50)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('GaussianSplatScene aborts in-flight fetch on dispose() and allocates zero GPU meshes', async () => {
    let capturedSignal: AbortSignal | undefined;
    let resolveFetch!: (val: Response) => void;
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((_url, init) => {
      capturedSignal = init?.signal ?? undefined;
      return new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      });
    });

    const scene = new GaussianSplatScene({ assetUrl: '/samples/test-cloud.splat' });
    const cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 500);
    const initPromise = scene.init({} as THREE.WebGLRenderer, cam);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(capturedSignal).toBeDefined();
    expect(capturedSignal!.aborted).toBe(false);

    // User switches away before download finishes
    scene.dispose();
    expect(capturedSignal!.aborted).toBe(true);

    // Even if fetch subsequently resolves with payload, init() exits cleanly without mutating scene
    resolveFetch({
      ok: true,
      status: 200,
      statusText: 'OK',
      headers: new Headers({ 'content-length': '32' }),
      arrayBuffer: async () => new ArrayBuffer(32)
    } as Response);

    await initPromise;
    expect(scene.getSplatCount()).toBe(0);
    expect(scene.getScene().children.length).toBe(0);
  });

  it('GlbEnvironmentScene rejects unsafe asset URLs and allows safe pre-init dispose()', async () => {
    const scene = new GlbEnvironmentScene({ assetUrl: 'javascript:alert(1)' });
    const cam = new THREE.PerspectiveCamera(60, 1.6, 0.1, 500);

    await expect(scene.init({} as THREE.WebGLRenderer, cam)).rejects.toThrow(/Rejected unsafe GLB\/GLTF asset URL/i);
    expect(() => scene.dispose()).not.toThrow();
  });

  it('ZoneStreamer prioritizes the zone containing the camera over lower-priority distant zones on teleport', () => {
    const builtOrder: string[] = [];
    const streamer = new ZoneStreamer({
      mode: 'proximity',
      loadRadius: 420,
      unloadRadius: 520,
      maxBuildMsPerFrame: 0 // force strictly 1 zone built per update tick
    });

    streamer.register({
      id: 'macro.distant-high-prio',
      region: 'macro',
      center: new THREE.Vector3(-420, 0, -520),
      radius: 100,
      priority: 1,
      build: () => {
        builtOrder.push('macro.distant-high-prio');
        return { group: new THREE.Group() };
      }
    });
    streamer.register({
      id: 'macro.bach-dang',
      region: 'macro',
      center: new THREE.Vector3(-240, 0, -780),
      radius: 190,
      priority: 23,
      build: () => {
        builtOrder.push('macro.bach-dang');
        return { group: new THREE.Group() };
      }
    });

    const parent = new THREE.Scene();
    const makeCtx = () => ({
      scene: parent,
      shared: {},
      scope: {
        trackObject: <T extends THREE.Object3D>(o: T) => o,
        trackGeometry: <T extends THREE.BufferGeometry>(g: T) => g,
        trackMaterial: <T extends THREE.Material>(m: T) => m,
        trackTexture: <T extends THREE.Texture>(t: T) => t,
        dispose: () => {}
      }
    });

    // Teleport right inside BachDang (-162, -662): edgeDist = 0 vs distant zone edgeDist > 180m
    streamer.update(new THREE.Vector3(-162, 9, -662), makeCtx as any, 0.016);
    expect(builtOrder[0]).toBe('macro.bach-dang');
  });
});
