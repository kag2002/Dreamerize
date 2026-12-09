import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  WindChimeSanctuaryScene,
  WIND_CHIME_WATER_LEVEL,
  getWindChimeSanctuaryHeight,
} from '../../src/client/scene/environments/windChime/WindChimeSanctuaryScene';
import { WIND_CHIME_AUDIO_CONFIG } from '../../src/client/scene/environments/windChime/windChimeAudioConfig';
import { findBuiltInSpace } from '../../src/client/scene/framework/SpaceCatalog';

describe('WindChimeSanctuaryScene ("Vườn Chuông Gió Thanh Tịnh")', () => {
  it('is registered in SpaceCatalog under slug wind-chime-sanctuary', () => {
    const entry = findBuiltInSpace('wind-chime-sanctuary');
    expect(entry).toBeDefined();
    expect(entry?.id).toBe('space-wind-chime-sanctuary');
    expect(entry?.slug).toBe('wind-chime-sanctuary');
    expect(findBuiltInSpace('vuon-chuong-gio')?.slug).toBe('wind-chime-sanctuary');
  });

  it('builds a colossal 100K-capacity map with all 5 districts, interlocking full-map landscape, grounded hero sakura tree, overhead chime tunnels, and real audio', async () => {
    const scene = new WindChimeSanctuaryScene();
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1000);
    await scene.init({} as THREE.WebGLRenderer, camera);

    const threeScene = scene.getScene();
    expect(threeScene.getObjectByName('WindChimeSkyDome')).toBeDefined();
    expect(threeScene.getObjectByName('WindChimeHorizonMountainRim')).toBeDefined();
    expect(threeScene.getObjectByName('WindChimeSanctuaryTerrain')).toBeDefined();
    expect(threeScene.getObjectByName('WindChimeSanctuaryWater')).toBeDefined();
    expect(threeScene.getObjectByName('SpawnCeremonialForecourt')).toBeDefined();
    expect(threeScene.getObjectByName('MirrorPondPetalDrifts')).toBeDefined();
    expect(threeScene.getObjectByName('MirrorPondSteppingStones')).toBeDefined();
    expect(threeScene.getObjectByName('MirrorPondLanternReflections')).toBeDefined();
    expect(threeScene.getObjectByName('RidgeCeremonialToriiGates')).toBeDefined();
    expect(threeScene.getObjectByName('WindChimeShimmerGlints')).toBeDefined();
    expect(threeScene.getObjectByName('AmbientToroNagashi_1')).toBeDefined();

    // All 5 distinct thematic districts + integrated full-map, grounded hero landmarks, and canopy field
    expect(threeScene.getObjectByName('CentralWindChimePlaza')).toBeDefined();
    expect(threeScene.getObjectByName('ZenTemplePagodaDistrict')).toBeDefined();
    expect(threeScene.getObjectByName('CherryBlossomGardenDistrict')).toBeDefined();
    expect(threeScene.getObjectByName('BambooForestStreamDistrict')).toBeDefined();
    expect(threeScene.getObjectByName('GrandSerenityParkDistrict')).toBeDefined();
    expect(threeScene.getObjectByName('WindChimeFullMapLandscape')).toBeDefined();
    expect(threeScene.getObjectByName('WindChimeHeroLandmarks')).toBeDefined();
    expect(threeScene.getObjectByName('WindChimeCanopyField')).toBeDefined();

    // Grounded Ancient Hero Sakura Tree + Stone Pillars replaced the old floating branch
    expect(threeScene.getObjectByName('HeroFurinSakuraBranch')).toBeUndefined();
    expect(threeScene.getObjectByName('AncientHeroSakuraSanctuaryGrounds')).toBeDefined();

    // Dedicated folder 4-track shuffle playlist wired into SpaceConfig
    expect(scene.config?.audio.sourceUrl).toBe('/music/wind-chime-sanctuary/garden-at-dawn.mp3');
    expect(scene.config?.audio.playlist).toEqual([
      '/music/wind-chime-sanctuary/garden-at-dawn.mp3',
      '/music/wind-chime-sanctuary/sunlight-on-the-floor.mp3',
      '/music/wind-chime-sanctuary/water-over-stone.mp3',
      '/music/wind-chime-sanctuary/water-over-worn-stone.mp3',
    ]);
    expect(scene.config?.audio.shuffle).toBe(true);
    expect(scene.config?.audio.trackId).toBe(WIND_CHIME_AUDIO_CONFIG.trackId);

    // All 3 distinct wind chime styles matching the reference images
    const furinChimes = threeScene.getObjectByName('CentralFurinChimeBells') as THREE.InstancedMesh;
    const sakuraFurin = threeScene.getObjectByName('SakuraFurinChimes') as THREE.InstancedMesh;
    const bronzePagodaChimes = threeScene.getObjectByName('BronzePagodaWindChimes') as THREE.InstancedMesh;
    const bambooChimes = threeScene.getObjectByName('BambooTubularWindChimes') as THREE.InstancedMesh;

    expect(furinChimes?.count).toBeGreaterThan(50);
    expect(sakuraFurin?.count).toBeGreaterThan(20);
    expect(bronzePagodaChimes?.count).toBeGreaterThanOrEqual(20);
    expect(bambooChimes?.count).toBeGreaterThanOrEqual(24);

    // Massive wander radius for 100,000+ visitors (3000m × 3000m domain)
    const bounds = scene.getWanderBounds();
    expect(bounds.radius).toBeGreaterThanOrEqual(1000);
    expect(bounds.maxX).toBeGreaterThanOrEqual(1000);

    // Spawn & POIs covering all 5 regions + Furin Komichi tunnels & new landmarks
    const spawn = scene.getSpawnPoint();
    expect(Number.isFinite(spawn.position.y)).toBe(true);
    expect(spawn.position.z).toBeGreaterThanOrEqual(40);

    const pois = scene.getPointsOfInterest();
    expect(pois.length).toBeGreaterThanOrEqual(12);
    const regions = new Set(pois.map((p) => p.region));
    expect(regions.size).toBe(5);

    // Finite analytical ground heights across every district + carved canals below water level
    for (const [px, pz] of [
      [0, 56],
      [0, -420],
      [460, -40],
      [-460, -40],
      [0, 460],
      [950, 950],
    ]) {
      const h = getWindChimeSanctuaryHeight(px, pz);
      expect(Number.isFinite(h)).toBe(true);
    }
    expect(getWindChimeSanctuaryHeight(0, -247.5)).toBeLessThan(WIND_CHIME_WATER_LEVEL);

    // Atmosphere switching (Golden Hour default + day/sunset/night moods), intro fly-in, interactive wish & pond lantern
    expect(scene.getAtmosphereMood()).toBe('sunset');
    expect(threeScene.getObjectByName('SanctuaryGodRays')).toBeDefined();
    expect(threeScene.getObjectByName('SanctuaryFireflies')).toBeDefined();
    expect(threeScene.getObjectByName('TaikoBashiVermilionBridge')).toBeDefined();
    expect(threeScene.getObjectByName('FushimiInariToriiTunnel')).toBeDefined();
    expect(threeScene.getObjectByName('CentralPondKoiFish')).toBeDefined();

    // Total chimes across the entire map >= 4,000
    let totalChimeBells = 0;
    threeScene.traverse((obj) => {
      const inst = obj as THREE.InstancedMesh;
      if (inst.isInstancedMesh && /Chime|Furin/i.test(inst.name) && !/Ribbon/i.test(inst.name)) {
        totalChimeBells += inst.count;
      }
    });
    expect(totalChimeBells).toBeGreaterThanOrEqual(4000);

    scene.startIntroFlyIn();
    expect(scene.isIntroFlyInActive()).toBe(true);
    scene.update(0.016, 0.5);
    scene.skipIntroFlyIn();
    expect(scene.isIntroFlyInActive()).toBe(false);

    const wish = scene.hangWishTanzaku('Bình an & Hạnh phúc');
    expect(threeScene.getObjectByName(wish.id)).toBeDefined();
    const lantern = scene.releasePondLantern();
    expect(threeScene.getObjectByName(lantern.id)).toBeDefined();

    scene.setAtmosphereMood('day');
    expect(scene.getAtmosphereMood()).toBe('day');
    scene.setAtmosphereMood('night');
    expect(scene.getAtmosphereMood()).toBe('night');
    scene.setAtmosphereMood('sunset');

    scene.setAtmosphereState({ timeOfDay: 18.0, weather: 'mist' });
    scene.setAtmosphereState({ timeOfDay: 22.0, weather: 'fireflies' });
    scene.update(0.016, 1.5);
    scene.dispose();
  });
});
