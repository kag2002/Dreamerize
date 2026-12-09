import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as THREE from 'three';
import {
  CosmicBlackHoleScene,
  getCosmicBlackHoleHeight
} from '../../src/client/scene/environments/cosmic-upgrade/CosmicBlackHoleScene';
import { DEFAULT_COSMIC_BLACKHOLE_CONFIG } from '../../src/server/db/seed';
import {
  COSMIC_LANDMARK_QC_REQUIREMENTS,
  MultiAngleQcAgent
} from '../../src/client/scene/framework/MultiAngleQcAgent';

describe('Cosmic Black Hole Scene Detail QC', () => {
  let cosmic: CosmicBlackHoleScene;
  let threeScene: THREE.Scene;

  beforeAll(async () => {
    cosmic = new CosmicBlackHoleScene();
    const mockRenderer = {} as THREE.WebGLRenderer;
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1000);
    await cosmic.init(mockRenderer, camera, DEFAULT_COSMIC_BLACKHOLE_CONFIG);
    threeScene = cosmic.getScene();
  });

  afterAll(() => {
    cosmic.dispose();
  });

  it('1. passes MultiAngleQcAgent with COSMIC_LANDMARK_QC_REQUIREMENTS on hero landmarks', () => {
    const results = MultiAngleQcAgent.auditSceneLandmarks(
      threeScene,
      ['QuantumStargatePortal', 'LunarResearchOutpost'],
      COSMIC_LANDMARK_QC_REQUIREMENTS
    );
    for (const res of results) {
      expect(res.failures, `${res.groupName} QC failures: ${res.failures.join('; ')}`).toEqual([]);
      expect(res.passed).toBe(true);
    }
  });

  it('2 & 3. enforces >= 4 geometry variants and zero duplicate transforms across instanced families', () => {
    const families = [
      'VolcanicBasaltOutcrops',
      'VolcanicObsidianMonoliths',
      'JaggedBasaltCanyonSpires',
      'ShatteredObsidianCrystals',
      'SpaceAsteroids',
      'CosmicGroundScatter'
    ];
    for (const name of families) {
      const obj = threeScene.getObjectByName(name);
      expect(obj, `missing instanced group ${name}`).toBeDefined();
      const metrics = MultiAngleQcAgent.auditInstancedDiversity(obj!);
      expect(metrics.geometryVariants, `${name} variant count`).toBeGreaterThanOrEqual(4);
      expect(metrics.duplicateTransforms, `${name} duplicate transforms`).toBe(0);
    }
  });

  it('4. achieves 100% grounding coverage around landmarks and canyon arch buttresses', () => {
    const scatterObj = threeScene.getObjectByName('CosmicGroundScatter');
    expect(scatterObj).toBeDefined();
    const scatter = MultiAngleQcAgent.auditInstancedDiversity(scatterObj!);
    expect(scatter.totalInstances).toBeGreaterThanOrEqual(400);

    const anchors: Array<{ name: string; x: number; z: number; footprint: number }> = [
      { name: 'QuantumStargatePortal', x: -4, z: -16, footprint: 10 },
      { name: 'LunarResearchOutpost', x: 24, z: 14, footprint: 9 },
      { name: 'LunarExplorationRover', x: 14, z: 10, footprint: 3.5 },
      { name: 'LunarExplorerFlag', x: -10, z: 11, footprint: 2.5 },
      { name: 'AstronomicalObservatory', x: -46, z: -24, footprint: 10 },
      { name: 'HeroArchButtressL', x: -48 - Math.cos(0.42) * 26.8, z: -68 + Math.sin(0.42) * 26.8, footprint: 9 },
      { name: 'HeroArchButtressR', x: -48 + Math.cos(0.42) * 26.8, z: -68 - Math.sin(0.42) * 26.8, footprint: 9 }
    ];

    for (const anchor of anchors) {
      const maxR = anchor.footprint * 1.5;
      const nearby = scatter.positionsXZ.filter(
        ([sx, sz]) => Math.hypot(sx - anchor.x, sz - anchor.z) <= maxR
      );
      expect(nearby.length, `grounding scatter near ${anchor.name}`).toBeGreaterThanOrEqual(6);
    }
  });

  it('5. uses clustered (non-uniform) spatial distribution (NNI < 0.85)', () => {
    const outcrops = MultiAngleQcAgent.auditInstancedDiversity(
      threeScene.getObjectByName('VolcanicBasaltOutcrops')!
    );
    const scatter = MultiAngleQcAgent.auditInstancedDiversity(
      threeScene.getObjectByName('CosmicGroundScatter')!
    );
    expect(outcrops.nearestNeighborIndex).toBeLessThan(0.85);
    expect(scatter.nearestNeighborIndex).toBeLessThan(0.85);
  });

  it('6. provides >= 8m overall macro relief and >= 0.5m delta in every 40x40m playable cell', () => {
    let globalMin = Infinity;
    let globalMax = -Infinity;
    for (let cx = -80; cx <= 80; cx += 40) {
      for (let cz = -80; cz <= 80; cz += 40) {
        if (Math.hypot(cx, cz) > 110) continue;
        let cellMin = Infinity;
        let cellMax = -Infinity;
        for (let dx = -20; dx <= 20; dx += 5) {
          for (let dz = -20; dz <= 20; dz += 5) {
            const h = getCosmicBlackHoleHeight(cx + dx, cz + dz);
            if (h < cellMin) cellMin = h;
            if (h > cellMax) cellMax = h;
            if (h < globalMin) globalMin = h;
            if (h > globalMax) globalMax = h;
          }
        }
        expect(cellMax - cellMin, `flat 40x40m cell at (${cx}, ${cz})`).toBeGreaterThanOrEqual(0.5);
      }
    }
    expect(globalMax - globalMin).toBeGreaterThanOrEqual(8.0);
  });

  it('7. uses circular horizon terrain with >= 380m reach across all 16 compass rays and no square corners', () => {
    const terrain = threeScene.getObjectByName('ObsidianStarTerrain') as THREE.Mesh;
    expect(terrain).toBeDefined();
    const pos = terrain.geometry.attributes.position as THREE.BufferAttribute;
    const maxRadiusPerRay = new Float32Array(16);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      if (r < 1) continue;
      const ang = (Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2);
      const sector = Math.floor((ang / (Math.PI * 2)) * 16) % 16;
      if (r > maxRadiusPerRay[sector]) maxRadiusPerRay[sector] = r;
    }

    for (let s = 0; s < 16; s++) {
      expect(maxRadiusPerRay[s], `ray ${s} reach`).toBeGreaterThanOrEqual(380);
      expect(maxRadiusPerRay[s], `ray ${s} circular bound`).toBeLessThanOrEqual(425);
    }
  });

  it('8. stays within performance budget (<= 350 meshes, <= 1.8M tris) and scales down on low tier', () => {
    const highMetrics = cosmic.getPerfMetrics();
    expect(highMetrics.totalMeshes).toBeLessThanOrEqual(350);
    expect(highMetrics.totalTriangles).toBeLessThanOrEqual(1_800_000);

    cosmic.setQualityTier('low');
    const lowMetrics = cosmic.getPerfMetrics();
    expect(lowMetrics.totalTriangles).toBeLessThan(highMetrics.totalTriangles);
    expect(lowMetrics.activeShadowCasterTriangles).toBeLessThanOrEqual(
      highMetrics.activeShadowCasterTriangles
    );
    cosmic.setQualityTier('high');
  });

  it('9. drives periodic star-devouring signature event & shockwave phase cleanly in update()', () => {
    const terrain = threeScene.getObjectByName('ObsidianStarTerrain') as THREE.Mesh;
    const terrainMat = terrain.material as THREE.ShaderMaterial;

    expect(() => cosmic.update(0.016, 1.0)).not.toThrow();
    expect(terrainMat.uniforms.uShockwavePhase.value).toBe(0);

    expect(() => cosmic.update(0.016, 30.0)).not.toThrow();
    expect(terrainMat.uniforms.uShockwavePhase.value).toBe(0);

    expect(() => cosmic.update(0.016, 59.5)).not.toThrow();
    expect(terrainMat.uniforms.uShockwavePhase.value).toBeGreaterThan(0.2);

    expect(() => cosmic.update(0.016, 60.5)).not.toThrow();
    expect(terrainMat.uniforms.uShockwavePhase.value).toBeGreaterThan(0.4);
  });
});
