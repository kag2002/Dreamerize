import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  VanGoghSunflowerScene,
  getSunflowerHeight,
  mapHourToSunflowerTimeOfDay,
} from '../../src/client/scene/environments/vanGoghSunflower/VanGoghSunflowerScene';
import {
  LANDMARKS,
  canPlantSunflower,
  getCanalDistance,
  getPathDistance,
} from '../../src/client/scene/environments/vanGoghSunflower/sunflowerTerrain';
import {
  createBuiltInSpaceBySlug,
  findBuiltInSpace,
} from '../../src/client/scene/framework/SpaceCatalog';
import { getMapIntroSpec } from '../../src/client/scene/camera/MapIntroDirector';

describe('VanGoghSunflowerScene (Arles 1888) integration', () => {
  it('is registered in SpaceCatalog with slug and aliases', async () => {
    const entry = findBuiltInSpace('van-gogh-sunflower');
    expect(entry).toBeDefined();
    expect(entry?.id).toBe('space-van-gogh-sunflower');
    expect(entry?.slug).toBe('van-gogh-sunflower');
    expect(findBuiltInSpace('sunflower-field')?.slug).toBe('van-gogh-sunflower');
    expect(findBuiltInSpace('arles-sunflower')?.slug).toBe('van-gogh-sunflower');

    const loaded = await createBuiltInSpaceBySlug('van-gogh-sunflower');
    expect(loaded).toBeInstanceOf(VanGoghSunflowerScene);
    expect(loaded.slug).toBe('van-gogh-sunflower');
  });

  it('has a curated MapIntroDirector spec and valid terrain/landmark exclusions', () => {
    const spec = getMapIntroSpec('van-gogh-sunflower');
    expect(spec.slug).toBe('van-gogh-sunflower');
    expect(getMapIntroSpec('sunflower-field').slug).toBe('van-gogh-sunflower');

    expect(Number.isFinite(getSunflowerHeight(0, 0))).toBe(true);
    expect(canPlantSunflower(LANDMARKS.church.x, LANDMARKS.church.z)).toBe(false);
    expect(canPlantSunflower(LANDMARKS.farmhouse.x, LANDMARKS.farmhouse.z)).toBe(false);
    expect(canPlantSunflower(LANDMARKS.windmill.x, LANDMARKS.windmill.z)).toBe(false);
    expect(canPlantSunflower(LANDMARKS.easel.x, LANDMARKS.easel.z)).toBe(false);
    expect(canPlantSunflower(LANDMARKS.bridge.x, LANDMARKS.bridge.z)).toBe(false);
    expect(getPathDistance(-6.0, 46.0)).toBeLessThan(0.01);
    expect(getCanalDistance(LANDMARKS.bridge.x, LANDMARKS.bridge.z)).toBeLessThan(0.01);
  });

  it('maps Dreamerize 24h atmosphere clock cleanly to Van Gogh sky timeline', () => {
    expect(mapHourToSunflowerTimeOfDay(6)).toBeCloseTo(0.12, 3);
    expect(mapHourToSunflowerTimeOfDay(13)).toBeCloseTo(0.38, 3);
    expect(mapHourToSunflowerTimeOfDay(17.5)).toBeCloseTo(0.68, 3);
    expect(mapHourToSunflowerTimeOfDay(22)).toBeCloseTo(0.96, 3);
  });

  it('initializes, updates, responds to atmosphere/quality/config, renders, and disposes cleanly in headless mode', async () => {
    const scene = new VanGoghSunflowerScene();
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1000);
    const mockRenderer = {
      render: vi.fn(),
      setSize: vi.fn(),
      setPixelRatio: vi.fn(),
      getPixelRatio: () => 1,
      shadowMap: { enabled: false },
    } as unknown as THREE.WebGLRenderer;

    await scene.init(mockRenderer, camera);

    const spawn = scene.getSpawnPoint();
    expect(spawn.position.y).toBeGreaterThan(scene.getGroundHeight(spawn.position.x, spawn.position.z));

    const pois = scene.getPointsOfInterest();
    expect(pois.length).toBe(7);

    const bounds = scene.getWanderBounds();
    expect(bounds.radius).toBeGreaterThan(50);

    scene.setQualityTier('medium');
    scene.setAtmosphereState({ timeOfDay: 17.5, weather: 'mist' });
    scene.updateConfig({ wind: { speed: 1.4, direction: [1, 0, 0], gustiness: 0.4, swayIntensity: 0.8 } });
    scene.update(0.016, 1.5);
    scene.render(mockRenderer, camera);

    expect(mockRenderer.render).toHaveBeenCalledTimes(1);

    scene.dispose();
    expect(scene.getScene().children.length).toBe(0);
  });
});

