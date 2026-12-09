import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  VietnamHeritageScene,
  getVietnamHeritageHeight
} from '../../src/client/scene/environments/vietnam/VietnamHeritageScene';

function hoanKiemLakeR(x: number, z: number): number {
  const dx = Math.abs(x - 62.0) / 40.0;
  const dz = Math.abs(z - 22.0) / 40.0;
  return Math.pow(Math.pow(dx, 3.2) + Math.pow(dz, 3.2), 1.0 / 3.2);
}

describe('VietnamHeritageScene - Visual Overhaul & Anti-Spam QC Gates', () => {
  it('contains zero Wave 6-13 meshes, keeps open lake water free of grid spam, and passes budgets', async () => {
    const scene = new VietnamHeritageScene();
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 8500);
    camera.position.set(0, 2.2, 58);

    await scene.init({} as THREE.WebGLRenderer, camera);
    const threeScene = scene.getScene();
    threeScene.updateMatrixWorld(true);

    // 1. Zero Wave 6..13 remnants across entire hierarchy
    const wave6To13Matches: string[] = [];
    threeScene.traverse((obj) => {
      if (obj.name && /Wave(?:[6-9]|1[0-3])\b/i.test(obj.name)) {
        wave6To13Matches.push(obj.name);
      }
    });
    expect(wave6To13Matches).toEqual([]);

    // 2. Key creative overhaul groups & instanced foliage systems exist
    const requiredNames = [
      'VietnamWorldCraftUpgrades',
      'SpawnDriftingPetals',
      'HoanKiemGoldenFireflies',
      'HoanKiemHoaDang',
      'WorldCraftOldQuarterFacades',
      'VietnameseFlameAndBanyanTrees',
      'InstancedGrass',
      'InstancedShorelineReeds',
      'InstancedMeadowWildflowers',
      'GoldenHeritageMotes',
      'SoaringWhiteEgrets'
    ];
    for (const name of requiredNames) {
      expect(threeScene.getObjectByName(name), `Expected scene object "${name}"`).toBeDefined();
    }

    // 3. Zero non-islet/non-bridge architectural geometry encroaching into open Hồ Hoàn Kiếm water
    const allowedInLakeSubstrings = [
      'water',
      'hoadang',
      'glowpool',
      'lotus',
      'boat',
      'sampan',
      'willow',
      'leaf',
      'bark',
      'firefly',
      'petal',
      'egret',
      'mote',
      'sky',
      'cloud',
      'weather',
      'terrain'
    ];
    const tmpPos = new THREE.Vector3();
    const offenders: Array<{ name: string; x: number; y: number; z: number }> = [];

    for (const groupName of ['KhueVanCacComplex', 'VietnamWorldCraftUpgrades']) {
      const root = threeScene.getObjectByName(groupName);
      expect(root, `Expected group ${groupName}`).toBeDefined();
      root!.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh) return;
        const lower = (mesh.name || '').toLowerCase();
        if (allowedInLakeSubstrings.some((s) => lower.includes(s))) return;
        const posAttr = mesh.geometry?.getAttribute('position');
        if (!posAttr) return;

        // Sample vertices to check open water encroachment
        const step = Math.max(1, Math.floor(posAttr.count / 1200));
        for (let i = 0; i < posAttr.count; i += step) {
          tmpPos.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
          if (tmpPos.y < -0.15 || tmpPos.y > 4.5) continue;
          const dLake = hoanKiemLakeR(tmpPos.x, tmpPos.z);
          if (dLake >= 0.90) continue;
          // Exclude dry islets (Gò Rùa & Đảo Ngọc), Cầu Thê Húc corridor, and Văn Miếu dry apron
          if (Math.hypot(tmpPos.x - 52.0, tmpPos.z - 22.0) < 15.0) continue;
          if (Math.hypot(tmpPos.x - 78.0, tmpPos.z - 3.0) < 14.5) continue;
          if (Math.hypot(tmpPos.x, tmpPos.z) < 25.5) continue;
          if (tmpPos.x > 78.0 && tmpPos.x < 104.0 && Math.abs(tmpPos.z - 3.0) < 4.2) continue;

          offenders.push({
            name: mesh.name || groupName,
            x: Number(tmpPos.x.toFixed(2)),
            y: Number(tmpPos.y.toFixed(2)),
            z: Number(tmpPos.z.toFixed(2))
          });
          break;
        }
      });
    }
    expect(offenders).toEqual([]);

    // 4. Spawn lookAt points forward into Văn Miếu & height invariant holds
    const spawn = scene.getSpawnPoint();
    expect(spawn.position.x).toBe(0);
    expect(spawn.position.z).toBe(58);
    expect(spawn.position.y).toBeCloseTo(getVietnamHeritageHeight(0, 58) + 1.7, 2);
    expect(spawn.lookAt.z).toBeLessThan(0);

    // 5. Perf budgets stay strictly within ceiling after world-craft & foliage expansion
    const metrics = scene.getPerfMetrics();
    expect(metrics.totalTriangles).toBeLessThan(3_650_000);
    expect(metrics.uniqueMaterials).toBeLessThanOrEqual(250);
    expect(metrics.activeShadowCasterTriangles).toBeLessThanOrEqual(900_000);
    expect(metrics.managedPointLightsTotal).toBeGreaterThanOrEqual(20);

    scene.dispose();
  });
});
