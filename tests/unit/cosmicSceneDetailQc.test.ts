import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';
import {
  CosmicBlackHoleScene,
  getCosmicBlackHoleHeight
} from '../../src/client/scene/environments/cosmic-upgrade/CosmicBlackHoleScene';

function makeMockRenderer(): THREE.WebGLRenderer {
  return {} as unknown as THREE.WebGLRenderer;
}

describe('CosmicBlackHoleScene — Pure Deep-Space Surreal Cosmos QC', () => {
  let cosmic: CosmicBlackHoleScene;

  beforeEach(async () => {
    cosmic = new CosmicBlackHoleScene();
    const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 2000);
    await cosmic.init(makeMockRenderer(), camera);
  });

  afterEach(() => {
    cosmic.dispose();
  });

  it('has zero ground/terrain height everywhere (pure zero-G deep space)', () => {
    expect(getCosmicBlackHoleHeight(0, 0)).toBe(0);
    expect(getCosmicBlackHoleHeight(22, -8)).toBe(0);
    expect(getCosmicBlackHoleHeight(-120, 85)).toBe(0);
  });

  it('contains all surreal celestial systems: Sun, Asteroids, Starfield, Comets, Nebulae, Spiral Galaxy', () => {
    const names = new Set<string>();
    cosmic.getScene().traverse((obj) => {
      if (obj.name) names.add(obj.name);
    });

    expect(names.has('SurrealSunSystem')).toBe(true);
    expect(names.has('CosmicAsteroidField')).toBe(true);
    expect(names.has('GlassCrystalAsteroids')).toBe(true);
    expect(names.has('DeepCosmicStarfield')).toBe(true);
    expect(names.has('CosmicCometSystem')).toBe(true);
    expect(names.has('SurrealNebulaSystem')).toBe(true);
    expect(names.has('DistantSpiralGalaxy')).toBe(true);
    expect(names.has('BlackHoleAndMoonSystem')).toBe(true);
    expect(names.has('StarSpritesSystem')).toBe(true);
    expect(names.has('ShootingMeteors')).toBe(true);
  });

  it('contains no ground terrain, buildings, tech city, or artificial structures', () => {
    const forbidden = [
      'ObsidianTerrain',
      'CosmicTechCity',
      'SpawnDeck',
      'LunarResearchOutpost',
      'LunarRover',
      'SpaceStation'
    ];
    const found: string[] = [];
    cosmic.getScene().traverse((obj) => {
      if (forbidden.some((f) => obj.name.includes(f))) {
        found.push(obj.name);
      }
    });
    expect(found).toEqual([]);
  });

  it('updates cleanly without throwing across multiple frames', () => {
    expect(() => {
      cosmic.update(0.016, 0.016);
      cosmic.update(0.016, 1.5);
      cosmic.update(0.016, 12.0);
    }).not.toThrow();
  });
});
