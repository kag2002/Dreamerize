import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  MapIntroDirector,
  MAP_INTRO_MIN_GROUND_CLEARANCE,
  getAllBuiltInIntroSpecs,
  getMapIntroSpec
} from '../../src/client/scene/camera/MapIntroDirector';
import { CameraController } from '../../src/client/scene/camera/CameraController';
import { SpaceEngine } from '../../src/client/scene/SpaceEngine';
import { ISpace } from '../../src/client/scene/ISpace';
import { MapIntroBanner } from '../../src/client/components/viewer/MapIntroBanner';
import { StarryNightScene, getStarryNightHeight } from '../../src/client/scene/environments/starryNight/StarryNightScene';
import { CosmicBlackHoleScene, getCosmicBlackHoleHeight } from '../../src/client/scene/environments/cosmic-upgrade/CosmicBlackHoleScene';
import { MistyForestScene, getMistyForestHeight } from '../../src/client/scene/environments/mistyForest/MistyForestScene';
import { ParadiseScene, getParadiseHeight } from '../../src/client/scene/environments/paradise/ParadiseScene';
import { GhibliValleyScene, getGhibliValleyHeight } from '../../src/client/scene/environments/ghibliValley/GhibliValleyScene';
import { VietnamHeritageScene, getVietnamHeritageHeight } from '../../src/client/scene/environments/vietnam/VietnamHeritageScene';
import { LanternNightScene, getLanternNightHeight } from '../../src/client/scene/environments/lanternNight/LanternNightScene';
import {
  WindChimeSanctuaryScene,
  getWindChimeSanctuaryHeight
} from '../../src/client/scene/environments/windChime/WindChimeSanctuaryScene';
import {
  VanGoghSunflowerScene,
  getSunflowerHeight
} from '../../src/client/scene/environments/vanGoghSunflower/VanGoghSunflowerScene';

const BUILT_IN_SLUGS = [
  'starry-night',
  'cosmic-blackhole',
  'misty-forest',
  'paradise-sanctuary',
  'ghibli-valley',
  'vietnam-heritage',
  'lantern-night',
  'wind-chime-sanctuary',
  'infinity-castle',
  'van-gogh-sunflower',
  'ink-wash-sanctuary',
  'kaleidoscope-sanctuary',
  'celestial-piano-sanctuary',
  'infinity-sea',
  'ceramic-world',
  'mother-of-pearl-world',
  'dong-ho-world'
] as const;

function createMockRenderer() {
  return {
    domElement: {
      parentElement: null as unknown,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      style: {}
    },
    setSize: vi.fn(),
    setPixelRatio: vi.fn(),
    render: vi.fn(),
    dispose: vi.fn(),
    renderLists: { dispose: vi.fn() },
    forceContextLoss: vi.fn()
  } as unknown as THREE.WebGLRenderer;
}

function createMockContainer(): HTMLElement {
  return {
    clientWidth: 1280,
    clientHeight: 720,
    appendChild: vi.fn(),
    removeChild: vi.fn()
  } as unknown as HTMLElement;
}

function createMockSpace(
  slug: string,
  overrides?: Partial<ISpace>
): ISpace {
  return {
    id: `space-${slug}`,
    name: `Space ${slug}`,
    slug,
    init: vi.fn().mockResolvedValue(undefined),
    update: vi.fn(),
    render: vi.fn(),
    updateConfig: vi.fn(),
    dispose: vi.fn(),
    getGroundHeight: vi.fn((x: number, z: number) => Math.sin(x * 0.05) * 1.5 + Math.cos(z * 0.05)),
    getSpawnPoint: vi.fn(() => ({
      position: new THREE.Vector3(2, 3.8, 16),
      lookAt: new THREE.Vector3(0, 6.2, -24)
    })),
    getWanderBounds: vi.fn(() => ({
      radius: 120,
      center: new THREE.Vector3(0, 0, 0)
    })),
    getPointsOfInterest: vi.fn(() => []),
    ...overrides
  };
}

describe('MapIntroDirector & Curated 8-Map Specs', () => {
  it('provides curated 5.5-6.5s specs for all 8 built-in maps plus aliases and custom fallback', () => {
    const allSpecs = getAllBuiltInIntroSpecs();
    expect(allSpecs.map((s) => s.slug).sort()).toEqual([...BUILT_IN_SLUGS].sort());

    for (const slug of BUILT_IN_SLUGS) {
      const spec = getMapIntroSpec(slug);
      expect(spec.slug).toBe(slug);
      expect(spec.durationSec).toBeGreaterThanOrEqual(5.5);
      expect(spec.durationSec).toBeLessThanOrEqual(6.5);
      expect(spec.titleVi.trim().length).toBeGreaterThan(0);
      expect(spec.titleEn.trim().length).toBeGreaterThan(0);
      expect(spec.subtitleVi.trim().length).toBeGreaterThan(0);
      expect(spec.subtitleEn.trim().length).toBeGreaterThan(0);
      expect(spec.accentColor).toMatch(/^#[0-9a-fA-F]{6}$/);
    }

    // Legacy & Vietnamese aliases resolve to canonical specs
    expect(getMapIntroSpec('breezy-meadow').slug).toBe('ghibli-valley');
    expect(getMapIntroSpec('vuon-chuong-gio').slug).toBe('wind-chime-sanctuary');

    // Unknown/custom space gets generic sweep fallback
    const customSpec = getMapIntroSpec('custom-cathedral-glb', 'Cathedral Loft');
    expect(customSpec.slug).toBe('custom-cathedral-glb');
    expect(customSpec.titleEn).toBe('Cathedral Loft');
    expect(customSpec.durationSec).toBeGreaterThanOrEqual(5.5);
    expect(customSpec.durationSec).toBeLessThanOrEqual(6.5);
  });

  it('builds valid start/end curves with >= 1.8m ground clearance across all 8 built-in worlds', () => {
    const worldPairs: Array<{
      slug: string;
      space: ISpace;
      groundFn: (x: number, z: number) => number;
    }> = [
      { slug: 'starry-night', space: new StarryNightScene(), groundFn: getStarryNightHeight },
      { slug: 'cosmic-blackhole', space: new CosmicBlackHoleScene(), groundFn: getCosmicBlackHoleHeight },
      { slug: 'misty-forest', space: new MistyForestScene(), groundFn: getMistyForestHeight },
      { slug: 'paradise-sanctuary', space: new ParadiseScene(), groundFn: getParadiseHeight },
      { slug: 'ghibli-valley', space: new GhibliValleyScene(), groundFn: getGhibliValleyHeight },
      { slug: 'vietnam-heritage', space: new VietnamHeritageScene(), groundFn: getVietnamHeritageHeight },
      { slug: 'lantern-night', space: new LanternNightScene(), groundFn: getLanternNightHeight },
      {
        slug: 'wind-chime-sanctuary',
        space: new WindChimeSanctuaryScene(),
        groundFn: getWindChimeSanctuaryHeight
      },
      {
        slug: 'van-gogh-sunflower',
        space: new VanGoghSunflowerScene(),
        groundFn: getSunflowerHeight
      }
    ];

    for (const { slug, space, groundFn } of worldPairs) {
      const spec = getMapIntroSpec(slug);
      const spawn = space.getSpawnPoint();
      const { posCurve, lookCurve } = spec.buildCurve(spawn, groundFn);

      const startPos = posCurve.getPoint(0);
      const endPos = posCurve.getPoint(1);
      const endLook = lookCurve.getPoint(1);

      expect(startPos.distanceTo(spawn.position)).toBeGreaterThan(10);
      expect(endPos.distanceTo(spawn.position)).toBeLessThan(1e-4);
      expect(endLook.distanceTo(spawn.lookAt)).toBeLessThan(1e-4);

      // Verify all intermediate curve samples stay cleanly above terrain + 1.8m clearance
      for (let i = 0; i <= 20; i++) {
        const t = (i / 20) * 0.92;
        const p = posCurve.getPoint(t);
        const l = lookCurve.getPoint(t);
        expect(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)).toBe(true);
        expect(Number.isFinite(l.x) && Number.isFinite(l.y) && Number.isFinite(l.z)).toBe(true);
        const gy = groundFn(p.x, p.z);
        expect(p.y, `${slug} t=${t.toFixed(2)} below ground clearance`).toBeGreaterThanOrEqual(
          gy + MAP_INTRO_MIN_GROUND_CLEARANCE - 1e-4
        );
      }

      space.dispose();
    }
  });

  it('clamps curve points above steep terrain bumps even for custom spaces', () => {
    const steepGround = (x: number, z: number) => 25 * Math.exp(-(x * x + z * z) / 800);
    const spawn = {
      position: new THREE.Vector3(0, steepGround(0, 12) + 2.0, 12),
      lookAt: new THREE.Vector3(0, steepGround(0, -10) + 4.0, -10)
    };
    const customSpec = getMapIntroSpec('custom-mountain-peak', 'Mountain Peak');
    const { posCurve } = customSpec.buildCurve(spawn, steepGround);

    for (let i = 0; i <= 20; i++) {
      const t = (i / 20) * 0.9;
      const p = posCurve.getPoint(t);
      expect(p.y).toBeGreaterThanOrEqual(steepGround(p.x, p.z) + MAP_INTRO_MIN_GROUND_CLEARANCE - 1e-4);
    }
  });

  it('drives camera smoothly along spline and calls teleportTo(spawn) on finish and skip', () => {
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1000);
    const ctrl = new CameraController(camera);
    const teleportSpy = vi.spyOn(ctrl, 'teleportTo');
    const space = createMockSpace('starry-night');
    const spawn = space.getSpawnPoint();

    const director = new MapIntroDirector();
    expect(director.isActive()).toBe(false);
    expect(director.getActiveSpec()).toBeNull();

    const spec = director.start(space, camera, ctrl);
    expect(spec.slug).toBe('starry-night');
    expect(director.isActive()).toBe(true);
    expect(director.getActiveSpec()?.slug).toBe('starry-night');

    const startPos = camera.position.clone();
    expect(startPos.distanceTo(spawn.position)).toBeGreaterThan(10);

    // Advance partway
    const stillActive = director.update(0.05);
    expect(stillActive).toBe(true);
    expect(director.isActive()).toBe(true);

    // Advance to completion (dt is clamped at 0.05s per update call)
    const steps = Math.ceil((spec.durationSec + 0.5) / 0.05);
    for (let i = 0; i < steps; i++) {
      director.update(0.05);
    }

    expect(director.isActive()).toBe(false);
    expect(director.getActiveSpec()).toBeNull();
    expect(camera.position.distanceTo(spawn.position)).toBeLessThan(1e-4);
    expect(teleportSpy).toHaveBeenCalledWith(spawn.position, spawn.lookAt, { preservePerch: false });

    // Start again and test immediate skip()
    teleportSpy.mockClear();
    director.start(space, camera, ctrl);
    expect(director.isActive()).toBe(true);
    director.skip();
    expect(director.isActive()).toBe(false);
    expect(director.getActiveSpec()).toBeNull();
    expect(camera.position.distanceTo(spawn.position)).toBeLessThan(1e-4);
    expect(teleportSpy).toHaveBeenCalledWith(spawn.position, spawn.lookAt, { preservePerch: false });

    ctrl.dispose();
  });
});

describe('SpaceEngine Map Intro Integration & Auto-Skip', () => {
  let rafCallbacks: FrameRequestCallback[] = [];

  beforeEach(() => {
    rafCallbacks = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    vi.stubGlobal('window', {
      devicePixelRatio: 1,
      innerWidth: 1280,
      innerHeight: 720,
      location: { search: '', pathname: '/' },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function stepEngineFrame(engine: SpaceEngine, deltaSec: number) {
    // Drive one frame through the queued requestAnimationFrame callback
    const clock = (engine as unknown as { clock: THREE.Clock }).clock;
    vi.spyOn(clock, 'getDelta').mockReturnValue(deltaSec);
    vi.spyOn(clock, 'getElapsedTime').mockReturnValue(deltaSec);
    const cb = rafCallbacks.shift();
    if (cb) cb(performance.now());
  }

  it('pauses CameraController.update during active intro and teleports to spawn on finish/skip', async () => {
    const renderer = createMockRenderer();
    const container = createMockContainer();
    const engine = new SpaceEngine(container, { renderer });
    const ctrl = new CameraController(engine.getCamera());
    const ctrlUpdateSpy = vi.spyOn(ctrl, 'update');
    const teleportSpy = vi.spyOn(ctrl, 'teleportTo');
    engine.cameraController = ctrl;

    const space = createMockSpace('paradise-sanctuary');
    await engine.loadSpace(space);
    teleportSpy.mockClear();

    const spec = engine.startActiveSpaceIntro();
    expect(spec?.slug).toBe('paradise-sanctuary');
    expect(engine.isIntroActive()).toBe(true);
    expect(engine.getActiveIntroSpec()?.slug).toBe('paradise-sanctuary');

    engine.start();
    stepEngineFrame(engine, 0.04);
    expect(ctrlUpdateSpy).not.toHaveBeenCalled();

    engine.skipActiveSpaceIntro();
    expect(engine.isIntroActive()).toBe(false);
    expect(engine.getActiveIntroSpec()).toBeNull();
    expect(teleportSpy).toHaveBeenCalledWith(
      space.getSpawnPoint().position,
      space.getSpawnPoint().lookAt,
      { preservePerch: false }
    );

    // Next frame resumes normal CameraController.update
    stepEngineFrame(engine, 0.04);
    expect(ctrlUpdateSpy).toHaveBeenCalled();

    ctrl.dispose();
    engine.dispose();
  });

  it('delegates to WindChimeSanctuaryScene.startIntroFlyIn() when present and cleans up cleanly', async () => {
    const renderer = createMockRenderer();
    const container = createMockContainer();
    const engine = new SpaceEngine(container, { renderer });
    const ctrl = new CameraController(engine.getCamera());
    const ctrlUpdateSpy = vi.spyOn(ctrl, 'update');
    const teleportSpy = vi.spyOn(ctrl, 'teleportTo');
    engine.cameraController = ctrl;

    let wcActive = false;
    const startIntroFlyIn = vi.fn(() => {
      wcActive = true;
    });
    const skipIntroFlyIn = vi.fn(() => {
      wcActive = false;
    });
    const isIntroFlyInActive = vi.fn(() => wcActive);

    const wcSpace = createMockSpace('wind-chime-sanctuary', {
      startIntroFlyIn,
      skipIntroFlyIn,
      isIntroFlyInActive
    });

    await engine.loadSpace(wcSpace);
    teleportSpy.mockClear();

    const spec = engine.startActiveSpaceIntro();
    expect(spec?.slug).toBe('wind-chime-sanctuary');
    expect(startIntroFlyIn).toHaveBeenCalledTimes(1);
    expect(engine.isIntroActive()).toBe(true);

    engine.start();
    stepEngineFrame(engine, 0.04);
    expect(ctrlUpdateSpy).not.toHaveBeenCalled();

    // Simulate natural completion inside WindChimeSanctuaryScene.update
    wcActive = false;
    stepEngineFrame(engine, 0.04);
    expect(engine.isIntroActive()).toBe(false);
    expect(teleportSpy).toHaveBeenCalledWith(
      wcSpace.getSpawnPoint().position,
      wcSpace.getSpawnPoint().lookAt,
      { preservePerch: false }
    );

    ctrl.dispose();
    engine.dispose();
  });

  it('auto-skips on setMode, teleportTo, user movement/look input, and skip flags', async () => {
    const renderer = createMockRenderer();
    const container = createMockContainer();
    const engine = new SpaceEngine(container, { renderer });
    const ctrl = new CameraController(engine.getCamera());
    engine.cameraController = ctrl;

    const space = createMockSpace('lantern-night');
    await engine.loadSpace(space);

    // 1. Auto-skip on cameraController.setMode(...)
    engine.startActiveSpaceIntro();
    expect(engine.isIntroActive()).toBe(true);
    ctrl.setMode('auto_wander', 0);
    expect(engine.isIntroActive()).toBe(false);

    // 2. Auto-skip on cameraController.teleportTo(...) without overriding target destination
    engine.startActiveSpaceIntro();
    expect(engine.isIntroActive()).toBe(true);
    const customTarget = new THREE.Vector3(42, 9, -30);
    ctrl.teleportTo(customTarget, new THREE.Vector3(0, 5, -50));
    expect(engine.isIntroActive()).toBe(false);
    expect(engine.getCamera().position.distanceTo(customTarget)).toBeLessThan(1e-4);

    // 3. Auto-skip on user movement input
    engine.startActiveSpaceIntro();
    expect(engine.isIntroActive()).toBe(true);
    ctrl.getFPVController().setInputs({ forward: true });
    expect(engine.isIntroActive()).toBe(false);
    ctrl.getFPVController().setInputs({ forward: false });

    // 4. Auto-skip on user look input
    engine.startActiveSpaceIntro();
    expect(engine.isIntroActive()).toBe(true);
    ctrl.onMouseMove({ movementX: 15, movementY: -4 });
    expect(engine.isIntroActive()).toBe(false);

    // 5. Respects window.__skipMapIntro, window.__skipWindChimeIntro, and ?skipIntro=1
    (window as unknown as { __skipMapIntro?: boolean }).__skipMapIntro = true;
    expect(engine.startActiveSpaceIntro()).toBeNull();
    expect(engine.isIntroActive()).toBe(false);
    (window as unknown as { __skipMapIntro?: boolean }).__skipMapIntro = false;

    (window as unknown as { __skipWindChimeIntro?: boolean }).__skipWindChimeIntro = true;
    expect(engine.startActiveSpaceIntro()).toBeNull();
    expect(engine.isIntroActive()).toBe(false);
    (window as unknown as { __skipWindChimeIntro?: boolean }).__skipWindChimeIntro = false;

    (window as unknown as { location: { search: string } }).location.search = '?skipIntro=1';
    expect(engine.startActiveSpaceIntro()).toBeNull();
    expect(engine.isIntroActive()).toBe(false);

    ctrl.dispose();
    engine.dispose();
  });
});

describe('MapIntroBanner Component', () => {
  it('renders localized editorial title, subtitle, accent hairline, and skip pill when visible', () => {
    const spec = getMapIntroSpec('vietnam-heritage');

    const htmlVi = renderToStaticMarkup(
      React.createElement(MapIntroBanner, {
        spec,
        visible: true,
        locale: 'vi',
        onSkip: () => {}
      })
    );
    expect(htmlVi).toContain('data-testid="map-intro-banner"');
    expect(htmlVi).toContain(spec.titleVi);
    expect(htmlVi).toContain(spec.subtitleVi.replace(/&/g, '&amp;'));
    expect(htmlVi).toContain('data-testid="map-intro-skip-btn"');
    expect(htmlVi).toContain('Bỏ qua');

    const htmlEn = renderToStaticMarkup(
      React.createElement(MapIntroBanner, {
        spec,
        visible: true,
        locale: 'en'
      })
    );
    expect(htmlEn).toContain(spec.titleEn);
    expect(htmlEn).toContain(spec.subtitleEn.replace(/&/g, '&amp;'));
    expect(htmlEn).not.toContain('data-testid="map-intro-skip-btn"');

    const emptyHtml = renderToStaticMarkup(
      React.createElement(MapIntroBanner, {
        spec: null,
        visible: false
      })
    );
    expect(emptyHtml).toBe('');
  });
});
