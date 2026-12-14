import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  findBuiltInSpace,
  getBuiltInSpaces,
  normalizeBuiltInSlug
} from '../../src/client/scene/framework/SpaceCatalog';
import { StarryNightScene } from '../../src/client/scene/environments/starryNight/StarryNightScene';
import {
  CosmicBlackHoleScene,
  getCosmicBlackHoleHeight
} from '../../src/client/scene/environments/cosmic-upgrade/CosmicBlackHoleScene';
import {
  DEFAULT_COSMIC_BLACKHOLE_CONFIG,
  DEFAULT_STARRY_NIGHT_CONFIG
} from '../../src/server/db/seed';

describe('Map Updates — Meadow→Ghibli Merge, Starry Night Weather & Lunar Cosmic Scene', () => {
  it('merges Meadow Hill into Ghibli as primary catalog entry while preserving legacy aliases', () => {
    const spaces = getBuiltInSpaces();
    expect(spaces.some((s) => s.slug === 'breezy-meadow')).toBe(false);
    expect(spaces.some((s) => s.slug === 'ghibli-valley')).toBe(true);

    // Legacy slug & alias route seamlessly to Ghibli
    expect(normalizeBuiltInSlug('breezy-meadow')).toBe('ghibli-valley');
    expect(normalizeBuiltInSlug('space-breezy-meadow')).toBe('ghibli-valley');
    expect(findBuiltInSpace('breezy-meadow')?.slug).toBe('ghibli-valley');
    expect(findBuiltInSpace('meadow')?.slug).toBe('ghibli-valley');
  });

  it('activates camera-tracking weather particles and syncs sky/fog on StarryNightScene', async () => {
    const scene = new StarryNightScene();
    const mockRenderer = {} as THREE.WebGLRenderer;
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(35, 14, -40);

    await scene.init(mockRenderer, camera, DEFAULT_STARRY_NIGHT_CONFIG);

    const threeScene = scene.getScene();
    const weatherMesh = threeScene.getObjectByName('StarryNightWeatherParticles') as THREE.InstancedMesh;
    expect(weatherMesh).toBeDefined();
    expect(weatherMesh.visible).toBe(false);

    const fog = threeScene.fog as THREE.FogExp2;
    const baseDensity = fog.density;

    // Switch to nocturnal rain
    scene.setAtmosphereState({ timeOfDay: 22, weather: 'rain' });
    scene.update(0.25, 1.0);

    expect(weatherMesh.visible).toBe(true);
    expect(fog.density).toBeGreaterThan(baseDensity);
    const mat = weatherMesh.material as THREE.ShaderMaterial;
    expect(mat.uniforms.uMode.value).toBe(2); // rain
    // Focus tracks camera XZ across the entire map
    const focus = mat.uniforms.uFocusCenter.value as THREE.Vector3;
    expect(focus.x).toBeCloseTo(35, 3);
    expect(focus.z).toBeCloseTo(-40, 3);

    // Switch to mist and fireflies cleanly, then back to clear baseline
    scene.setAtmosphereState({ timeOfDay: 22, weather: 'mist' });
    scene.update(0.5, 2.0);
    expect(fog.density).toBeGreaterThan(baseDensity * 1.4);

    scene.setAtmosphereState({ timeOfDay: 22, weather: 'fireflies' });
    scene.update(0.5, 3.0);

    scene.setAtmosphereState({ timeOfDay: 22, weather: 'clear' });
    expect(fog.density).toBeCloseTo(baseDensity, 5);

    scene.dispose();
  });

  it('builds pure deep-space surreal cosmos without terrain or structures on CosmicBlackHoleScene', async () => {
    expect(getCosmicBlackHoleHeight(22, -8)).toBe(0);
    expect(getCosmicBlackHoleHeight(0, 0)).toBe(0);

    const scene = new CosmicBlackHoleScene();
    const mockRenderer = {} as THREE.WebGLRenderer;
    const camera = new THREE.PerspectiveCamera();

    await scene.init(mockRenderer, camera, DEFAULT_COSMIC_BLACKHOLE_CONFIG);

    const threeScene = scene.getScene();
    const expectedSystems = [
      'CosmicNebulaSkyDome',
      'SurrealSunSystem',
      'CosmicAsteroidField',
      'DeepCosmicStarfield',
      'CosmicCometSystem',
      'SurrealNebulaSystem',
      'DistantSpiralGalaxy',
      'ShootingMeteors'
    ];
    for (const name of expectedSystems) {
      expect(threeScene.getObjectByName(name), `missing cosmic system ${name}`).toBeDefined();
    }

    // Advance animation loop to verify zero runtime exceptions
    expect(() => scene.update(0.016, 4.2)).not.toThrow();

    scene.dispose();
    expect(threeScene.children.length).toBe(0);
  });
});
