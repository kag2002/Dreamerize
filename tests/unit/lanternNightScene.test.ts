import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  LanternNightScene,
  getLanternNightHeight
} from '../../src/client/scene/environments/LanternNightScene';
import { findBuiltInSpace } from '../../src/client/scene/framework/SpaceCatalog';

describe('LanternNightScene ("Đêm Hoa Đăng & Đèn Trời")', () => {
  it('is registered in SpaceCatalog under slug lantern-night', () => {
    const entry = findBuiltInSpace('lantern-night');
    expect(entry).toBeDefined();
    expect(entry?.id).toBe('space-lantern-night');
    expect(entry?.slug).toBe('lantern-night');
  });

  it('initializes pitch-black ink void, mirror water, rising sky lanterns, hoa dang & reflections', async () => {
    const scene = new LanternNightScene();
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1000);
    await scene.init({} as THREE.WebGLRenderer, camera);

    const threeScene = scene.getScene();
    expect(threeScene.background).toBeInstanceOf(THREE.Color);
    expect((threeScene.background as THREE.Color).getHexString()).toBe('010103');

    const skyLanterns = threeScene.getObjectByName('RisingSkyLanterns') as THREE.InstancedMesh;
    const skyRefl = threeScene.getObjectByName('SkyLanternReflections') as THREE.InstancedMesh;
    const brassLanterns = threeScene.getObjectByName('HeroBrassSkyLanterns') as THREE.InstancedMesh;
    const brassRefl = threeScene.getObjectByName('HeroBrassLanternReflections') as THREE.InstancedMesh;
    const festivalShore = threeScene.getObjectByName('FestivalHorizonShore');
    const hoaDang = threeScene.getObjectByName('FloatingHoaDangLanterns') as THREE.InstancedMesh;
    const hoaDangRefl = threeScene.getObjectByName('HoaDangWaterReflections') as THREE.InstancedMesh;
    const ripples = threeScene.getObjectByName('HoaDangConcentricRipples') as THREE.InstancedMesh;
    const water = threeScene.getObjectByName('LanternMirrorWater');
    const pier = threeScene.getObjectByName('LanternReleasePier');
    const moonBridge = threeScene.getObjectByName('MoonBridgeAndPavilion');
    const hangingLanterns = threeScene.getObjectByName('HangingSilkLanterns') as THREE.InstancedMesh;
    const hangingRefl = threeScene.getObjectByName('HangingLanternReflections') as THREE.InstancedMesh;
    const driftingPetals = threeScene.getObjectByName('DriftingLotusPetals') as THREE.InstancedMesh;
    const boatWake = threeScene.getObjectByName('BoatRippleWake');
    const waterGate = threeScene.getObjectByName('WaterArchwayGate');
    const waterFireflies = threeScene.getObjectByName('WaterFireflies');
    const lanternAuras = threeScene.getObjectByName('SkyLanternAuras') as THREE.InstancedMesh;
    const lanternAuraRefl = threeScene.getObjectByName('SkyLanternAuraReflections') as THREE.InstancedMesh;
    const steppingPath = threeScene.getObjectByName('SteppingStoneLanternPath');
    const dragonBarge = threeScene.getObjectByName('DragonLanternBarge');
    const koiSchool = threeScene.getObjectByName('GlowingKoiSchool') as THREE.InstancedMesh;
    const dropRipples = threeScene.getObjectByName('AmbientWaterDropRipples') as THREE.InstancedMesh;
    const garlands = threeScene.getObjectByName('WaterLanternGarlands');
    const deepSkyLanterns = threeScene.getObjectByName('DeepSkyLanternSpecs');
    const deepSkyRefl = threeScene.getObjectByName('DeepSkyLanternReflSpecs');
    const surfaceMist = threeScene.getObjectByName('SurfaceWaterMist') as THREE.InstancedMesh;
    const lotusAltar = threeScene.getObjectByName('FloatingLotusAltar');
    const lotusPads = threeScene.getObjectByName('FloatingLotusPads') as THREE.InstancedMesh;
    const pierWishShrine = threeScene.getObjectByName('PierWishShrine');
    const incenseSmoke = threeScene.getObjectByName('AltarIncenseSmoke') as THREE.InstancedMesh;
    const wishLanterns = threeScene.getObjectByName('WishRibbonSkyLanterns') as THREE.InstancedMesh;
    const wishRefl = threeScene.getObjectByName('WishRibbonLanternReflections') as THREE.InstancedMesh;
    const bellBuoys = threeScene.getObjectByName('FloatingBellBuoys');
    const waterGlowPools = threeScene.getObjectByName('LandmarkWaterGlowPools');
    const shimmerCols = threeScene.getObjectByName('WaterLanternShimmerColumns') as THREE.InstancedMesh;
    const paperBoats = threeScene.getObjectByName('PaperCandleBoats') as THREE.InstancedMesh;
    const paperBoatRefl = threeScene.getObjectByName('PaperCandleBoatReflections') as THREE.InstancedMesh;
    const willowIslets = threeScene.getObjectByName('WeepingWillowLanternIslets');
    const spiralLanterns = threeScene.getObjectByName('LanternReleaseSpirals') as THREE.InstancedMesh;
    const spiralRefl = threeScene.getObjectByName('LanternReleaseSpiralRefls') as THREE.InstancedMesh;
    const bronzeBraziers = threeScene.getObjectByName('BronzeWaterBraziers');
    const landmarkRipples = threeScene.getObjectByName('LandmarkConcentricRipples') as THREE.InstancedMesh;
    const pierLotusStream = threeScene.getObjectByName('PierLotusReleaseStream') as THREE.InstancedMesh;
    const pierLotusRefl = threeScene.getObjectByName('PierLotusReleaseStreamRefls') as THREE.InstancedMesh;
    const mooredRaft = threeScene.getObjectByName('PierSideLanternRaft');
    const distantPagodas = threeScene.getObjectByName('DistantPagodaSilhouettes');
    const altarStones = threeScene.getObjectByName('AltarSteppingStones');
    const umbrellaRafts = threeScene.getObjectByName('PaperUmbrellaRafts');
    const horizonGlints = threeScene.getObjectByName('HorizonMicroGlints');
    const zenithDust = threeScene.getObjectByName('ZenithLanternDust');
    const lotusClusters = threeScene.getObjectByName('LotusClusterFloats');
    const cranePoles = threeScene.getObjectByName('PierCraneNeckPoles');
    const wishingBoard = threeScene.getObjectByName('PierWishingBoard');
    const bambooArches = threeScene.getObjectByName('WaterBambooArches');
    const clusterRipples = threeScene.getObjectByName('ClusterRippleRings') as THREE.InstancedMesh;
    const candleStands = threeScene.getObjectByName('PierCandleStands');
    const altarHalo = threeScene.getObjectByName('AltarLotusHalo') as THREE.InstancedMesh;
    const altarHaloRefl = threeScene.getObjectByName('AltarLotusHaloRefls') as THREE.InstancedMesh;
    const reedClusters = threeScene.getObjectByName('NightReedClusters');
    const lotusBuds = threeScene.getObjectByName('FloatingLotusBuds') as THREE.InstancedMesh;
    const lotusBudRefl = threeScene.getObjectByName('FloatingLotusBudRefls') as THREE.InstancedMesh;
    const pavTable = threeScene.getObjectByName('PavilionOfferingTable');
    const farPylons = threeScene.getObjectByName('FarHorizonMarkerPylons');
    const miniBrass = threeScene.getObjectByName('MiniBrassSkyLanterns') as THREE.InstancedMesh;
    const miniBrassRefl = threeScene.getObjectByName('MiniBrassLanternRefls') as THREE.InstancedMesh;
    const mooringPosts = threeScene.getObjectByName('PierMooringPosts');
    const bellShrine = threeScene.getObjectByName('WaterBellShrine');
    const phoenixBoats = threeScene.getObjectByName('PhoenixEscortBoats');
    const crescentRefl = threeScene.getObjectByName('SubmergedCrescentReflection');

    expect(skyLanterns?.count).toBe(420);
    expect(skyRefl?.count).toBe(420);
    expect(brassLanterns?.count).toBe(80);
    expect(brassRefl?.count).toBe(80);
    expect(miniBrass?.count).toBe(30);
    expect(miniBrassRefl?.count).toBe(30);
    expect(wishLanterns?.count).toBe(40);
    expect(wishRefl?.count).toBe(40);
    expect(spiralLanterns?.count).toBe(60);
    expect(spiralRefl?.count).toBe(60);
    expect(lanternAuras?.count).toBe(80);
    expect(lanternAuraRefl?.count).toBe(80);
    expect(deepSkyLanterns).toBeDefined();
    expect(deepSkyRefl).toBeDefined();
    expect(zenithDust).toBeDefined();
    expect(festivalShore).toBeDefined();
    expect(hoaDang?.count).toBe(216);
    expect(hoaDangRefl?.count).toBe(216);
    expect(ripples?.count).toBe(216);
    expect(altarHalo?.count).toBe(12);
    expect(altarHaloRefl?.count).toBe(12);
    expect(lotusBuds?.count).toBe(24);
    expect(lotusBudRefl?.count).toBe(24);
    expect(lotusClusters).toBeDefined();
    expect(pierLotusStream?.count).toBe(18);
    expect(pierLotusRefl?.count).toBe(18);
    expect(paperBoats?.count).toBe(36);
    expect(paperBoatRefl?.count).toBe(36);
    expect(shimmerCols?.count).toBe(16);
    expect(lotusPads?.count).toBe(140);
    expect(koiSchool?.count).toBe(24);
    expect(dropRipples?.count).toBe(48);
    expect(landmarkRipples?.count).toBe(10);
    expect(clusterRipples?.count).toBe(8);
    expect(surfaceMist?.count).toBe(32);
    expect(lotusAltar).toBeDefined();
    expect(altarStones).toBeDefined();
    expect(umbrellaRafts).toBeDefined();
    expect(horizonGlints).toBeDefined();
    expect(pierWishShrine).toBeDefined();
    expect(wishingBoard).toBeDefined();
    expect(candleStands).toBeDefined();
    expect(mooringPosts).toBeDefined();
    expect(bambooArches).toBeDefined();
    expect(pavTable).toBeDefined();
    expect(bellShrine).toBeDefined();
    expect(phoenixBoats).toBeDefined();
    expect(crescentRefl).toBeDefined();
    expect(farPylons).toBeDefined();
    expect(reedClusters).toBeDefined();
    expect(cranePoles).toBeDefined();
    expect(mooredRaft).toBeDefined();
    expect(incenseSmoke?.count).toBe(36);
    expect(bellBuoys).toBeDefined();
    expect(bronzeBraziers).toBeDefined();
    expect(waterGlowPools).toBeDefined();
    expect(willowIslets).toBeDefined();
    expect(distantPagodas).toBeDefined();
    expect(garlands).toBeDefined();
    expect(water).toBeDefined();
    expect(pier).toBeDefined();
    expect(steppingPath).toBeDefined();
    expect(moonBridge).toBeDefined();
    expect(hangingLanterns?.count).toBe(19);
    expect(hangingRefl?.count).toBe(19);
    expect(driftingPetals?.count).toBe(260);
    expect(boatWake).toBeDefined();
    expect(waterGate).toBeDefined();
    expect(waterFireflies).toBeDefined();
    expect(dragonBarge).toBeDefined();
    expect(getLanternNightHeight(-24, -18)).toBeGreaterThan(2.5);
    expect(getLanternNightHeight(-36, -18)).toBeCloseTo(0.62, 2);

    // Verify finite geometry coordinates & clean update/audio reactivity
    scene.update(0.016, 4.5);
    scene.setAudioEnergy(0.8, 0.6, 0.4);
    scene.updateConfig({ wind: { speed: 1.2, direction: [1, 0, 0], gustiness: 0.3, swayIntensity: 0.9 } });

    const spawn = scene.getSpawnPoint();
    expect(spawn.position.y).toBeCloseTo(getLanternNightHeight(0, 22) + 1.65, 2);

    const pois = scene.getPointsOfInterest();
    expect(pois.length).toBeGreaterThanOrEqual(12);
    for (const poi of pois) {
      expect(Number.isFinite(poi.position.x)).toBe(true);
      expect(Number.isFinite(poi.position.y)).toBe(true);
      expect(Number.isFinite(poi.position.z)).toBe(true);
    }

    // Deterministic disposal and clean re-init
    scene.dispose();
    await scene.init({} as THREE.WebGLRenderer, camera);
    expect(scene.getScene().getObjectByName('RisingSkyLanterns')).toBeDefined();
    scene.dispose();
  });
});
