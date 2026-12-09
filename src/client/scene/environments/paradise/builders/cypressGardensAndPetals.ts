import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createGrassSwayMaterial,createWildflowerMaterial } from '../../../shaders/grassSwayShader';
import {
  createLivingBoidsSystem
} from '../../../shaders/livingNatureSystem';
import {
  createBlossomPetalsMaterial,
  createGoldenLightMotesMaterial,
  createSakuraBarkMaterial,
  createSakuraFoliageCardMaterial
} from '../../../shaders/paradiseShader';
import {
  PbrTextureSet
} from '../../../textures/pbrTextures';
import {
  createTaperedBranchGeometry,
  getParadiseHeight,
  getParadiseNormal,
  isGardenTurfZone,
  mergeNormalizedParts,
  normalizeForMerge,
  ParadiseScene,
  pseudoRand
} from '../ParadiseScene';

export function buildOliveCypressTrees(this: ParadiseScene, sakuraBarkPbr: PbrTextureSet, medAtlas: THREE.Texture): void {
    const windSpeed = this.currentConfig!.wind.speed;
    const windStrength = this.currentConfig!.wind.swayIntensity;
    const sunDir = new THREE.Vector3(...this.currentConfig!.lighting.directional.position).normalize();

    if (!this.sakuraBarkMaterial) {
      const barkRes = createSakuraBarkMaterial(sakuraBarkPbr, windSpeed, windStrength);
      this.sakuraBarkMaterial = barkRes.material;
      this.sakuraBarkUniforms = barkRes.uniforms;
    }

    const oliveFoliageRes = createSakuraFoliageCardMaterial(medAtlas, sunDir, windSpeed, windStrength);
    this.oliveFoliageMaterial = oliveFoliageRes.material;
    this.oliveFoliageUniforms = oliveFoliageRes.uniforms;
    this.oliveFoliageDepthMaterial = oliveFoliageRes.depthMaterial;
    this.extraMaterials.push(oliveFoliageRes.depthMaterial);

    // 1. Sculpted Slender Mediterranean Cypress Trunk + Steep Ascending Lateral Limbs
    const cypressTrunkParts: THREE.BufferGeometry[] = [];
    const cypressSpine = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.18, 0),
      new THREE.Vector3(0.05, 1.85, 0.03),
      new THREE.Vector3(-0.04, 4.15, -0.02),
      new THREE.Vector3(0.02, 6.45, 0.01)
    ]);
    cypressTrunkParts.push(normalizeForMerge(createTaperedBranchGeometry(cypressSpine, 0.24, 0.032, 12, 9, 1.4, 2.8)));
    for (let r = 0; r < 4; r++) {
      const ang = (r / 4) * Math.PI * 2 + 0.35;
      const rootCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(ang) * 0.11, 0.55, Math.sin(ang) * 0.11),
        new THREE.Vector3(Math.cos(ang) * 0.30, 0.12, Math.sin(ang) * 0.30),
        new THREE.Vector3(Math.cos(ang) * 0.44, -0.10, Math.sin(ang) * 0.44)
      ]);
      cypressTrunkParts.push(normalizeForMerge(createTaperedBranchGeometry(rootCurve, 0.09, 0.03, 4, 5, 0.8, 1.0)));
    }
    const cypressAnchors: Array<{ x: number; y: number; z: number; radius: number }> = [
      { x: 0, y: 6.55, z: 0, radius: 0.44 }
    ];
    for (let i = 0; i < 12; i++) {
      const t = 0.24 + (i / 11) * 0.68;
      const basePt = cypressSpine.getPointAt(t);
      const ang = i * 2.39996 + 0.4;
      const reach = 0.54 * (1.0 - t * 0.55);
      const tipPt = new THREE.Vector3(
        basePt.x + Math.cos(ang) * reach,
        basePt.y + 0.58 - t * 0.22,
        basePt.z + Math.sin(ang) * reach
      );
      const midPt = basePt.clone().lerp(tipPt, 0.5);
      const bCurve = new THREE.CatmullRomCurve3([basePt, midPt, tipPt]);
      cypressTrunkParts.push(normalizeForMerge(createTaperedBranchGeometry(bCurve, 0.045, 0.014, 4, 4, 0.6, 0.8)));
      cypressAnchors.push({ x: tipPt.x * 0.65, y: tipPt.y, z: tipPt.z * 0.65, radius: 0.58 + (1.0 - t) * 0.38 });
    }
    const cypressTrunkGeo = mergeNormalizedParts(cypressTrunkParts);

    // 2. Sculpted Gnarled Ancient Mediterranean Olive Trunk + Spreading Canopy Forks
    const oliveTrunkParts: THREE.BufferGeometry[] = [];
    const oliveSpine = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.15, 0),
      new THREE.Vector3(-0.14, 0.72, 0.08),
      new THREE.Vector3(0.12, 1.48, -0.06),
      new THREE.Vector3(-0.04, 2.05, 0.04)
    ]);
    oliveTrunkParts.push(normalizeForMerge(createTaperedBranchGeometry(oliveSpine, 0.29, 0.13, 10, 9, 1.5, 1.8)));
    for (let r = 0; r < 4; r++) {
      const ang = (r / 4) * Math.PI * 2 + 0.65;
      const rootCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(ang) * 0.14, 0.52, Math.sin(ang) * 0.14),
        new THREE.Vector3(Math.cos(ang) * 0.36, 0.14, Math.sin(ang) * 0.36),
        new THREE.Vector3(Math.cos(ang) * 0.54, -0.10, Math.sin(ang) * 0.54)
      ]);
      oliveTrunkParts.push(normalizeForMerge(createTaperedBranchGeometry(rootCurve, 0.11, 0.036, 4, 5, 0.8, 1.0)));
    }
    const oliveAnchors: Array<{ x: number; y: number; z: number; radius: number }> = [];
    for (let b = 0; b < 5; b++) {
      const ang = (b / 5) * Math.PI * 2 + 0.25;
      const orig = oliveSpine.getPointAt(0.66 + (b % 2) * 0.18);
      const mid = new THREE.Vector3(
        orig.x + Math.cos(ang) * 0.82,
        orig.y + 0.68,
        orig.z + Math.sin(ang) * 0.82
      );
      const tip = new THREE.Vector3(
        orig.x + Math.cos(ang + 0.22) * 1.48,
        orig.y + 1.18 + (b % 3) * 0.18,
        orig.z + Math.sin(ang + 0.22) * 1.48
      );
      const bCurve = new THREE.CatmullRomCurve3([orig, mid, tip]);
      oliveTrunkParts.push(normalizeForMerge(createTaperedBranchGeometry(bCurve, 0.095, 0.028, 6, 6, 1.0, 1.2)));
      oliveAnchors.push({ x: tip.x, y: tip.y + 0.14, z: tip.z, radius: 1.08 });
      oliveAnchors.push({ x: mid.x, y: mid.y + 0.24, z: mid.z, radius: 0.92 });
    }
    const oliveTrunkGeo = mergeNormalizedParts(oliveTrunkParts);

    const cypressPlacements: Array<[number, number, number]> = [
      [-7.9, 12.2, 1.08],
      [8.8, 13.6, 0.94],
      [-8.4, 26.6, 1.10],
      [9.4, 25.2, 0.96],
      [-14.8, 21.6, 1.16],
      [15.8, 19.6, 1.02],
      [-29.5, 15.5, 1.15],
      [28.2, 16.8, 1.08],
      [-19.5, -18.5, 1.10],
      [20.8, -17.2, 1.04],
      [-31.5, -13.0, 1.16],
      [30.8, -14.2, 1.10],
      [-52.0, -14.5, 1.05],
      [52.0, -14.5, 1.05],
      [-8.5, -83.0, 1.12],
      [8.5, -83.0, 1.10]
    ];

    const olivePlacements: Array<[number, number, number]> = [
      [-12.4, 18.4, 0.95],
      [11.6, 17.0, 1.06],
      [-15.2, 26.5, 1.08],
      [16.8, 25.0, 0.92],
      [-25.5, 9.8, 1.06],
      [26.4, 8.6, 1.02],
      [-26.5, 26.0, 1.00],
      [25.2, 27.2, 1.04],
      [-14.5, -24.5, 1.04],
      [15.8, -23.2, 0.98],
      [-6.8, 69.5, 0.98],
      [6.8, 69.5, 1.00]
    ];
    for (const cp of cypressPlacements) {
      this.treePitLocations.push([cp[0], cp[1], cp[2] * 0.88]);
    }
    for (const op of olivePlacements) {
      this.treePitLocations.push([op[0], op[1], op[2] * 0.92]);
    }

    const cypressTrunks = new THREE.InstancedMesh(cypressTrunkGeo, this.sakuraBarkMaterial, cypressPlacements.length);
    cypressTrunks.name = 'MediterraneanCypressTrunks';
    cypressTrunks.castShadow = true;
    cypressTrunks.receiveShadow = true;

    const oliveTrunks = new THREE.InstancedMesh(oliveTrunkGeo, this.sakuraBarkMaterial, olivePlacements.length);
    oliveTrunks.name = 'MediterraneanOliveTrunks';
    oliveTrunks.castShadow = true;
    oliveTrunks.receiveShadow = true;

    const cypressCardsPerTree = 170;
    const oliveCardsPerTree = 160;
    const totalCards = cypressPlacements.length * cypressCardsPerTree + olivePlacements.length * oliveCardsPerTree;
    const leafCardGeo = this.createCrossedBlossomCardGeometry(0.76);
    const leafCardsMesh = new THREE.InstancedMesh(leafCardGeo, this.oliveFoliageMaterial, totalCards);
    leafCardsMesh.name = 'MediterraneanFoliageCards';
    leafCardsMesh.castShadow = true;
    leafCardsMesh.receiveShadow = true;
    leafCardsMesh.customDepthMaterial = oliveFoliageRes.depthMaterial;

    const cypressSunTints = [new THREE.Color('#4d8052'), new THREE.Color('#5a8e58'), new THREE.Color('#3f7048')];
    const cypressShadeTints = [new THREE.Color('#274c34'), new THREE.Color('#2e583b')];
    const oliveSunTints = [new THREE.Color('#8fae7e'), new THREE.Color('#a4bf8f'), new THREE.Color('#7ca070')];
    const oliveShadeTints = [new THREE.Color('#567452'), new THREE.Color('#4a6648')];

    const localVec = new THREE.Vector3();
    const treeQuat = new THREE.Quaternion();
    const cardQuat = new THREE.Quaternion();
    const cardCol = new THREE.Color();
    const shadeCol = new THREE.Color();
    let cIdx = 0;

    for (let i = 0; i < cypressPlacements.length; i++) {
      const [tx, tz, scale] = cypressPlacements[i];
      const ty = getParadiseHeight(tx, tz) - 0.10;
      const yaw = pseudoRand(i * 11.1 + 3.2) * Math.PI * 2;
      this.tmpPos.set(tx, ty, tz);
      this.tmpEuler.set(0, yaw, 0);
      treeQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.set(scale, scale, scale);
      this.tmpMatrix.compose(this.tmpPos, treeQuat, this.tmpScale);
      cypressTrunks.setMatrixAt(i, this.tmpMatrix);

      for (let c = 0; c < cypressCardsPerTree; c++) {
        const anchor = cypressAnchors[c % cypressAnchors.length];
        const r1 = pseudoRand(i * 263 + c * 4.1 + 1.3);
        const r2 = pseudoRand(i * 263 + c * 8.3 + 2.7);
        const r3 = pseudoRand(i * 263 + c * 12.9 + 0.9);
        const ang = r1 * Math.PI * 2;
        const rad = Math.pow(r3, 0.72) * anchor.radius;
        const lx = anchor.x + Math.cos(ang) * rad;
        const ly = anchor.y + (r2 - 0.5) * 0.92;
        const lz = anchor.z + Math.sin(ang) * rad;

        localVec.set(lx, ly, lz).multiplyScalar(scale).applyQuaternion(treeQuat).add(this.tmpPos);
        this.tmpEuler.set((r1 - 0.5) * 0.75, r2 * Math.PI * 2, (r3 - 0.5) * 0.75);
        cardQuat.setFromEuler(this.tmpEuler);
        const cs = (0.58 + r1 * 0.42) * scale;
        this.tmpScale.set(cs, cs * 1.15, cs);
        this.tmpMatrix.compose(localVec, cardQuat, this.tmpScale);
        leafCardsMesh.setMatrixAt(cIdx, this.tmpMatrix);

        const sunMix = Math.max(0, Math.min(1, (ly - 1.6) / 5.2 * 0.65 + r3 * 0.35));
        shadeCol.copy(cypressShadeTints[(i + c) % cypressShadeTints.length]);
        cardCol.copy(shadeCol).lerp(cypressSunTints[(i * 2 + c) % cypressSunTints.length], sunMix);
        cardCol.multiplyScalar(0.86 + r2 * 0.22);
        leafCardsMesh.setColorAt(cIdx, cardCol);
        cIdx++;
      }
    }

    for (let i = 0; i < olivePlacements.length; i++) {
      const [tx, tz, scale] = olivePlacements[i];
      const ty = getParadiseHeight(tx, tz) - 0.10;
      const yaw = pseudoRand(i * 15.7 + 1.8) * Math.PI * 2;
      this.tmpPos.set(tx, ty, tz);
      this.tmpEuler.set(0, yaw, 0);
      treeQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.set(scale, scale, scale);
      this.tmpMatrix.compose(this.tmpPos, treeQuat, this.tmpScale);
      oliveTrunks.setMatrixAt(i, this.tmpMatrix);

      for (let c = 0; c < oliveCardsPerTree; c++) {
        const anchor = oliveAnchors[c % oliveAnchors.length];
        const r1 = pseudoRand(i * 311 + c * 5.3 + 2.1);
        const r2 = pseudoRand(i * 311 + c * 9.7 + 0.6);
        const r3 = pseudoRand(i * 311 + c * 14.3 + 3.4);
        const phi = r1 * Math.PI * 2;
        const cosT = r2 * 2.0 - 1.0;
        const sinT = Math.sqrt(Math.max(0, 1.0 - cosT * cosT));
        const rad = Math.pow(r3, 0.66) * anchor.radius;
        const lx = anchor.x + Math.cos(phi) * sinT * rad * 1.15;
        const ly = anchor.y + cosT * rad * 0.34;
        const lz = anchor.z + Math.sin(phi) * sinT * rad * 1.15;

        localVec.set(lx, ly, lz).multiplyScalar(scale).applyQuaternion(treeQuat).add(this.tmpPos);
        this.tmpEuler.set((r1 - 0.5) * 0.62, r2 * Math.PI * 2, (r3 - 0.5) * 0.62);
        cardQuat.setFromEuler(this.tmpEuler);
        const cs = (0.56 + r1 * 0.44) * scale;
        this.tmpScale.set(cs, cs, cs);
        this.tmpMatrix.compose(localVec, cardQuat, this.tmpScale);
        leafCardsMesh.setMatrixAt(cIdx, this.tmpMatrix);

        const sunMix = Math.max(0, Math.min(1, (ly - 2.0) / 2.2 * 0.6 + r3 * 0.4));
        shadeCol.copy(oliveShadeTints[(i + c) % oliveShadeTints.length]);
        cardCol.copy(shadeCol).lerp(oliveSunTints[(i * 2 + c) % oliveSunTints.length], sunMix);
        cardCol.multiplyScalar(0.88 + r2 * 0.18);
        leafCardsMesh.setColorAt(cIdx, cardCol);
        cIdx++;
      }
    }

    cypressTrunks.instanceMatrix.needsUpdate = true;
    oliveTrunks.instanceMatrix.needsUpdate = true;
    leafCardsMesh.count = cIdx;
    leafCardsMesh.instanceMatrix.needsUpdate = true;
    if (leafCardsMesh.instanceColor) leafCardsMesh.instanceColor.needsUpdate = true;

    this.scene.add(cypressTrunks);
    this.scene.add(oliveTrunks);
    this.scene.add(leafCardsMesh);
  }

export function buildFloweringGardenShrubs(this: ParadiseScene, sakuraAtlas: THREE.Texture, medAtlas: THREE.Texture): void {
    const windSpeed = this.currentConfig!.wind.speed;
    const windStrength = this.currentConfig!.wind.swayIntensity;
    const sunDir = new THREE.Vector3(...this.currentConfig!.lighting.directional.position).normalize();

    if (!this.oliveFoliageMaterial) {
      const oliveRes = createSakuraFoliageCardMaterial(medAtlas, sunDir, windSpeed, windStrength);
      this.oliveFoliageMaterial = oliveRes.material;
      this.oliveFoliageUniforms = oliveRes.uniforms;
      this.oliveFoliageDepthMaterial = oliveRes.depthMaterial;
      this.extraMaterials.push(oliveRes.depthMaterial);
    }
    if (!this.sakuraFoliageMaterial) {
      const sakuraRes = createSakuraFoliageCardMaterial(sakuraAtlas, sunDir, windSpeed, windStrength);
      this.sakuraFoliageMaterial = sakuraRes.material;
      this.sakuraFoliageUniforms = sakuraRes.uniforms;
      this.extraMaterials.push(sakuraRes.depthMaterial);
    }

    // Lush sunken-garden shrub mounds along canal promenades, pergola piers, gazebos & outer garden borders
    const shrubClusters: Array<[number, number, number]> = [
      // Mirror-canal & pergola flanking promenade beds (well clear of x in [-4.0..4.0] canal/walkway)
      [-5.15, 11.4, 0.95],
      [5.15, 11.4, 0.95],
      [-5.25, 15.2, 1.04],
      [5.25, 15.2, 1.04],
      [-5.65, 19.2, 0.92],
      [5.65, 19.2, 0.92],
      [-5.65, 24.4, 0.92],
      [5.65, 24.4, 0.92],
      [-5.15, 28.4, 1.06],
      [5.15, 28.4, 1.06],
      [-5.15, 32.0, 0.94],
      [5.15, 32.0, 0.94],
      // SW & SE Sunken Garden mosaic beds + Gazebo corner plantings around (±20.5, 18.0)
      [-10.2, 11.8, 1.08],
      [10.2, 11.8, 1.08],
      [-15.8, 12.8, 1.02],
      [15.8, 12.8, 1.02],
      [-24.2, 14.0, 1.00],
      [24.2, 14.0, 1.00],
      [-16.4, 22.4, 1.04],
      [16.4, 22.4, 1.04],
      [-24.6, 22.2, 1.02],
      [24.6, 22.2, 1.02],
      [-11.2, 24.2, 1.08],
      [11.2, 24.2, 1.08],
      [-18.8, 28.6, 1.05],
      [18.8, 28.6, 1.05],
      [-29.2, 19.5, 1.10],
      [29.2, 19.5, 1.10],
      // NW & NE Sanctuary border & fountain terrace shrubs
      [-17.2, -9.8, 1.04],
      [17.2, -9.8, 1.04],
      [-22.5, -14.8, 1.08],
      [22.5, -14.8, 1.08],
      [-28.5, -4.5, 1.06],
      [28.5, -4.5, 1.06],
      [-13.8, -22.5, 1.02],
      [13.8, -22.5, 1.02],
      // Outer sanctuary islands
      [-45.5, -16.8, 0.96],
      [45.5, -16.8, 0.96],
      [-51.8, -3.5, 1.00],
      [51.8, -3.5, 1.00],
      [-8.5, 70.0, 1.05],
      [8.5, 70.0, 1.05],
      [-8.2, -71.5, 1.02],
      [8.2, -71.5, 1.02]
    ];

    const leavesPerShrub = 34;
    const bloomsPerShrub = 16;
    const hedgeRowSpecs: Array<{ x0: number; z0: number; x1: number; z1: number; steps: number }> = [
      // Low sculpted boxwood hedges framing SE, SW & North outer meadows
      { x0: -10.5, z0: 29.8, x1: -23.5, z1: 27.2, steps: 14 },
      { x0: 10.5, z0: 29.8, x1: 23.5, z1: 27.2, steps: 14 },
      { x0: -26.5, z0: 23.5, x1: -31.0, z1: 14.5, steps: 11 },
      { x0: 26.5, z0: 23.5, x1: 31.0, z1: 14.5, steps: 11 },
      { x0: -9.5, z0: -29.2, x1: -22.5, z1: -25.8, steps: 14 },
      { x0: 9.5, z0: -29.2, x1: 22.5, z1: -25.8, steps: 14 },
      { x0: -25.5, z0: -22.5, x1: -30.5, z1: -14.5, steps: 10 },
      { x0: 25.5, z0: -22.5, x1: 30.5, z1: -14.5, steps: 10 }
    ];
    const hedgePointsCount = hedgeRowSpecs.reduce((acc, h) => acc + h.steps, 0);
    const leavesPerHedgeNode = 10;
    const urnLeafCount = this.flowerUrnLocations.length * 6;
    const urnBloomCount = this.flowerUrnLocations.length * 10;

    const shrubLeafGeo = this.createCrossedBlossomCardGeometry(0.54);
    const shrubBloomGeo = this.createCrossedBlossomCardGeometry(0.42);

    const shrubLeafMesh = new THREE.InstancedMesh(
      shrubLeafGeo,
      this.oliveFoliageMaterial,
      shrubClusters.length * leavesPerShrub + hedgePointsCount * leavesPerHedgeNode + urnLeafCount
    );
    shrubLeafMesh.name = 'FloweringShrubFoliageCards';
    shrubLeafMesh.castShadow = true;
    shrubLeafMesh.receiveShadow = true;
    if (this.oliveFoliageDepthMaterial) {
      shrubLeafMesh.customDepthMaterial = this.oliveFoliageDepthMaterial;
    }

    const shrubBloomMesh = new THREE.InstancedMesh(
      shrubBloomGeo,
      this.sakuraFoliageMaterial,
      shrubClusters.length * bloomsPerShrub + urnBloomCount
    );
    shrubBloomMesh.name = 'FloweringShrubBlossomCards';
    shrubBloomMesh.castShadow = false;
    shrubBloomMesh.receiveShadow = true;

    const leafTints = [
      new THREE.Color('#4a7f4e'),
      new THREE.Color('#5a925a'),
      new THREE.Color('#396942'),
      new THREE.Color('#6ca368')
    ];
    const bloomTints = [
      new THREE.Color('#fff1f5'),
      new THREE.Color('#ffb8d2'),
      new THREE.Color('#ffdce6'),
      new THREE.Color('#e2c4ff'),
      new THREE.Color('#ffe2b6')
    ];

    const cardQuat = new THREE.Quaternion();
    const col = new THREE.Color();
    let lIdx = 0;
    let bIdx = 0;

    for (let si = 0; si < shrubClusters.length; si++) {
      const [sx, sz, scale] = shrubClusters[si];
      const sy = getParadiseHeight(sx, sz);

      for (let k = 0; k < leavesPerShrub; k++) {
        const r1 = pseudoRand(si * 173 + k * 3.7 + 0.4);
        const r2 = pseudoRand(si * 173 + k * 7.9 + 1.2);
        const r3 = pseudoRand(si * 173 + k * 11.1 + 2.3);
        const ang = r1 * Math.PI * 2;
        const rad = Math.pow(r2, 0.55) * 1.15 * scale;
        const h = (0.14 + (1.0 - r2 * 0.65) * 0.78 * r3) * scale;

        this.tmpPos.set(sx + Math.cos(ang) * rad, sy + h, sz + Math.sin(ang) * rad);
        this.tmpEuler.set((r1 - 0.5) * 0.85, r2 * Math.PI * 2, (r3 - 0.5) * 0.85);
        cardQuat.setFromEuler(this.tmpEuler);
        const cs = (0.58 + r3 * 0.42) * scale;
        this.tmpScale.set(cs, cs, cs);
        this.tmpMatrix.compose(this.tmpPos, cardQuat, this.tmpScale);
        shrubLeafMesh.setMatrixAt(lIdx, this.tmpMatrix);

        col.copy(leafTints[(si + k) % leafTints.length]);
        col.multiplyScalar(0.80 + r3 * 0.28);
        shrubLeafMesh.setColorAt(lIdx, col);
        lIdx++;
      }

      for (let k = 0; k < bloomsPerShrub; k++) {
        const r1 = pseudoRand(si * 227 + k * 4.9 + 0.9);
        const r2 = pseudoRand(si * 227 + k * 8.7 + 1.8);
        const r3 = pseudoRand(si * 227 + k * 13.3 + 2.7);
        const ang = r1 * Math.PI * 2;
        const rad = (0.28 + Math.pow(r2, 0.6) * 0.88) * scale;
        const h = (0.34 + (1.0 - r2 * 0.45) * 0.68 * r3) * scale;

        this.tmpPos.set(sx + Math.cos(ang) * rad, sy + h, sz + Math.sin(ang) * rad);
        this.tmpEuler.set((r1 - 0.5) * 0.65, r2 * Math.PI * 2, (r3 - 0.5) * 0.65);
        cardQuat.setFromEuler(this.tmpEuler);
        const cs = (0.52 + r3 * 0.36) * scale;
        this.tmpScale.set(cs, cs, cs);
        this.tmpMatrix.compose(this.tmpPos, cardQuat, this.tmpScale);
        shrubBloomMesh.setMatrixAt(bIdx, this.tmpMatrix);

        col.copy(bloomTints[(si * 2 + k) % bloomTints.length]);
        col.multiplyScalar(0.88 + r3 * 0.16);
        shrubBloomMesh.setColorAt(bIdx, col);
        bIdx++;
      }
    }

    // Low sculpted botanical boxwood hedges framing SE, SW & North outer meadows
    for (let hi = 0; hi < hedgeRowSpecs.length; hi++) {
      const hr = hedgeRowSpecs[hi];
      for (let st = 0; st < hr.steps; st++) {
        const u = st / Math.max(1, hr.steps - 1);
        const hx = hr.x0 + (hr.x1 - hr.x0) * u;
        const hz = hr.z0 + (hr.z1 - hr.z0) * u;
        const hy = getParadiseHeight(hx, hz);
        for (let k = 0; k < leavesPerHedgeNode; k++) {
          const r1 = pseudoRand(hi * 419 + st * 17 + k * 3.3);
          const r2 = pseudoRand(hi * 419 + st * 29 + k * 7.1);
          const r3 = pseudoRand(hi * 419 + st * 43 + k * 11.7);
          this.tmpPos.set(hx + (r1 - 0.5) * 0.55, hy + 0.18 + r2 * 0.42, hz + (r3 - 0.5) * 0.55);
          this.tmpEuler.set((r1 - 0.5) * 0.7, r2 * Math.PI * 2, (r3 - 0.5) * 0.7);
          cardQuat.setFromEuler(this.tmpEuler);
          const cs = 0.58 + r3 * 0.30;
          this.tmpScale.set(cs, cs * 0.92, cs);
          this.tmpMatrix.compose(this.tmpPos, cardQuat, this.tmpScale);
          shrubLeafMesh.setMatrixAt(lIdx, this.tmpMatrix);
          col.copy(leafTints[(hi + st + k) % leafTints.length]);
          col.multiplyScalar(0.76 + r2 * 0.24);
          shrubLeafMesh.setColorAt(lIdx, col);
          lIdx++;
        }
      }
    }

    // Lush floral bouquets crowning the ornamental marble & bronze meadow urns
    for (let ui = 0; ui < this.flowerUrnLocations.length; ui++) {
      const [ux, uy, uz] = this.flowerUrnLocations[ui];
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2 + ui * 0.5;
        this.tmpPos.set(ux + Math.cos(ang) * 0.18, uy + 0.10, uz + Math.sin(ang) * 0.18);
        this.tmpEuler.set(0.35, ang, 0.25);
        cardQuat.setFromEuler(this.tmpEuler);
        this.tmpScale.setScalar(0.55);
        this.tmpMatrix.compose(this.tmpPos, cardQuat, this.tmpScale);
        shrubLeafMesh.setMatrixAt(lIdx, this.tmpMatrix);
        shrubLeafMesh.setColorAt(lIdx, leafTints[(ui + k) % leafTints.length]);
        lIdx++;
      }
      for (let k = 0; k < 10; k++) {
        const r1 = pseudoRand(ui * 97 + k * 4.1);
        const r2 = pseudoRand(ui * 97 + k * 8.3);
        const ang = (k / 10) * Math.PI * 2 + r1 * 0.4;
        const rad = 0.08 + r2 * 0.22;
        this.tmpPos.set(ux + Math.cos(ang) * rad, uy + 0.16 + r1 * 0.22, uz + Math.sin(ang) * rad);
        this.tmpEuler.set((r1 - 0.5) * 0.6, ang, (r2 - 0.5) * 0.6);
        cardQuat.setFromEuler(this.tmpEuler);
        this.tmpScale.setScalar(0.54 + r2 * 0.24);
        this.tmpMatrix.compose(this.tmpPos, cardQuat, this.tmpScale);
        shrubBloomMesh.setMatrixAt(bIdx, this.tmpMatrix);
        shrubBloomMesh.setColorAt(bIdx, bloomTints[(ui + k) % bloomTints.length]);
        bIdx++;
      }
    }

    shrubLeafMesh.count = lIdx;
    shrubLeafMesh.instanceMatrix.needsUpdate = true;
    if (shrubLeafMesh.instanceColor) shrubLeafMesh.instanceColor.needsUpdate = true;
    this.scene.add(shrubLeafMesh);

    shrubBloomMesh.count = bIdx;
    shrubBloomMesh.instanceMatrix.needsUpdate = true;
    if (shrubBloomMesh.instanceColor) shrubBloomMesh.instanceColor.needsUpdate = true;
    this.scene.add(shrubBloomMesh);
  }

export function buildGardenGrass(this: ParadiseScene): void {
    // Dense 4-blade radiating grass tufts across main island + outer sky sanctuaries + satellite islets
    const mainCount = 24000;
    const outerIslandGrassCount = 13500;
    const isletGrassCount = 2200;
    const totalCount = mainCount + outerIslandGrassCount + isletGrassCount;

    const tPos: number[] = [];
    const tNorm: number[] = [];
    const tUv: number[] = [];
    const tIdx: number[] = [];

    const bladesPerTuft = 4;
    for (let b = 0; b < bladesPerTuft; b++) {
      const ang = (b / bladesPerTuft) * Math.PI * 2 + (b % 2) * 0.32;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const radOff = 0.024 + (b % 2) * 0.014;
      const H = 0.34 + ((b * 0.37) % 1.0) * 0.28;
      const lean = 0.08 + ((b * 0.53) % 1.0) * 0.08;
      const W0 = 0.036;
      const W1 = 0.024;
      const W2 = 0.010;

      const baseV = b * 7;
      const pushV = (lx: number, ly: number, lz: number, u: number, v: number) => {
        const wx = lx * ca - (lz + radOff) * sa + ca * 0.01;
        const wz = lx * sa + (lz + radOff) * ca + sa * 0.01;
        tPos.push(wx, ly, wz);
        const ny = 0.32 + v * 0.48;
        const nLen = Math.hypot(sa, ny, ca) || 1;
        tNorm.push(-sa / nLen, ny / nLen, ca / nLen);
        tUv.push(u, v);
      };

      pushV(-W0 * 0.5, 0.0, 0.0, 0.0, 0.0);
      pushV(W0 * 0.5, 0.0, 0.0, 1.0, 0.0);
      pushV(-W1 * 0.5, 0.36 * H, lean * 0.24, 0.08, 0.36);
      pushV(W1 * 0.5, 0.36 * H, lean * 0.24, 0.92, 0.36);
      pushV(-W2 * 0.5, 0.72 * H, lean * 0.64, 0.20, 0.72);
      pushV(W2 * 0.5, 0.72 * H, lean * 0.64, 0.80, 0.72);
      pushV(0.0, H, lean, 0.50, 1.0);

      tIdx.push(
        baseV, baseV + 1, baseV + 3,
        baseV, baseV + 3, baseV + 2,
        baseV + 2, baseV + 3, baseV + 5,
        baseV + 2, baseV + 5, baseV + 4,
        baseV + 4, baseV + 5, baseV + 6
      );
    }

    const bladeGeo = new THREE.BufferGeometry();
    bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
    bladeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(tNorm, 3));
    bladeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tUv, 2));
    bladeGeo.setIndex(tIdx);

    this.grassMaterial = createGrassSwayMaterial({
      windSpeed: this.currentConfig!.wind.speed,
      windDirection: [this.currentConfig!.wind.direction[0], this.currentConfig!.wind.direction[2]],
      windStrength: this.currentConfig!.wind.swayIntensity,
      gustiness: this.currentConfig!.wind.gustiness,
      baseColor: '#2c4226',
      tipColor: '#869c5c',
      sunDirection: this.currentConfig!.lighting.directional.position
    });

    const grassMesh = new THREE.InstancedMesh(bladeGeo, this.grassMaterial, totalCount);
    grassMesh.name = 'ParadiseGardenGrass';

    const up = new THREE.Vector3(0, 1, 0);
    const normal = new THREE.Vector3();
    const alignQuat = new THREE.Quaternion();
    const yawQuat = new THREE.Quaternion();
    const col = new THREE.Color();
    const goldenAngle = 2.399963229728653;

    let placed = 0;
    for (let i = 0; placed < mainCount && i < mainCount * 3.5; i++) {
      const j1 = pseudoRand(i * 1.13 + 0.7);
      const j2 = pseudoRand(i * 2.71 + 1.9);
      const r = 10.6 + Math.pow(pseudoRand(i * 4.37 + 0.3), 0.68) * 32.6;
      const theta = i * goldenAngle + (j2 - 0.5) * 0.4;
      const x = r * Math.cos(theta) + (j1 - 0.5) * 0.7;
      const z = r * Math.sin(theta) + (j2 - 0.5) * 0.7;

      if (!isGardenTurfZone(x, z)) continue;

      const y = getParadiseHeight(x, z);
      this.tmpPos.set(x, y, z);
      getParadiseNormal(x, z, normal);
      alignQuat.setFromUnitVectors(up, normal);
      yawQuat.setFromAxisAngle(normal, j1 * Math.PI * 2);
      this.tmpQuat.multiplyQuaternions(yawQuat, alignQuat);

      const sy = 0.74 + j2 * 0.58;
      const sx = 0.85 + j1 * 0.28;
      this.tmpScale.set(sx, sy, sx);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      grassMesh.setMatrixAt(placed, this.tmpMatrix);

      if (placed % 5 === 0) {
        col.set('#b2b674');
      } else if (placed % 3 === 0) {
        col.set('#8ca164');
      } else if (placed % 2 === 0) {
        col.set('#758f58');
      } else {
        col.set('#64804c');
      }
      grassMesh.setColorAt(placed, col);
      placed++;
    }

    // Lush turf carpets across the 6 walkable outer sanctuary islands
    const outerTurfDiscs: Array<{ cx: number; cz: number; r: number; share: number }> = [
      { cx: 48, cz: -10, r: 10.4, share: 1300 },
      { cx: -48, cz: -10, r: 10.4, share: 1300 },
      { cx: 84, cz: -10, r: 15.4, share: 2700 },
      { cx: -84, cz: -10, r: 15.4, share: 2700 },
      { cx: 0, cz: 74, r: 16.4, share: 2900 },
      { cx: 0, cz: -76, r: 15.4, share: 2600 }
    ];
    for (let di = 0; di < outerTurfDiscs.length; di++) {
      const disc = outerTurfDiscs[di];
      let dPlaced = 0;
      for (let k = 0; dPlaced < disc.share && placed < totalCount && k < disc.share * 4; k++) {
        const j1 = pseudoRand((di * 4000 + k) * 1.41 + 0.3);
        const j2 = pseudoRand((di * 4000 + k) * 2.93 + 1.7);
        const rad = 4.8 + Math.sqrt(j1) * (disc.r - 4.8);
        const ang = k * goldenAngle + (j2 - 0.5) * 0.45;
        const x = disc.cx + Math.cos(ang) * rad;
        const z = disc.cz + Math.sin(ang) * rad;
        if (!isGardenTurfZone(x, z)) continue;
        const y = getParadiseHeight(x, z);
        this.tmpPos.set(x, y, z);
        getParadiseNormal(x, z, normal);
        alignQuat.setFromUnitVectors(up, normal);
        yawQuat.setFromAxisAngle(normal, j1 * Math.PI * 2);
        this.tmpQuat.multiplyQuaternions(yawQuat, alignQuat);
        const sy = 0.74 + j2 * 0.56;
        const sx = 0.85 + j1 * 0.28;
        this.tmpScale.set(sx, sy, sx);
        this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        grassMesh.setMatrixAt(placed, this.tmpMatrix);
        col.set(placed % 5 === 0 ? '#b2b674' : placed % 2 === 0 ? '#8ca164' : '#6c8652');
        grassMesh.setColorAt(placed, col);
        placed++;
        dPlaced++;
      }
    }

    // Lush grass tufts crowning the 5 floating satellite islets
    if (this.isletConfigs.length > 0) {
      const perIslet = Math.floor(isletGrassCount / this.isletConfigs.length);
      for (let ii = 0; ii < this.isletConfigs.length; ii++) {
        const cfg = this.isletConfigs[ii];
        const capRx = cfg.r * 0.92;
        const capH = cfg.r * 1.03 * 0.24;
        for (let k = 0; k < perIslet && placed < totalCount; k++) {
          const j1 = pseudoRand((ii * 500 + k) * 1.73 + 0.4);
          const j2 = pseudoRand((ii * 500 + k) * 3.19 + 1.1);
          const rad = Math.sqrt(j1) * capRx;
          const ang = k * goldenAngle + j2 * 0.5;
          const lx = Math.cos(ang) * rad;
          const lz = Math.sin(ang) * rad;
          const normR = Math.min(0.95, rad / (cfg.r * 1.03));
          const capY = cfg.y - 0.12 + capH * Math.sqrt(Math.max(0, 1.0 - normR * normR));

          this.tmpPos.set(cfg.x + lx, capY - 0.04, cfg.z + lz);
          this.tmpEuler.set(0, j1 * Math.PI * 2, 0);
          this.tmpQuat.setFromEuler(this.tmpEuler);
          const sy = 0.8 + j2 * 0.55;
          this.tmpScale.set(1.0, sy, 1.0);
          this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
          grassMesh.setMatrixAt(placed, this.tmpMatrix);
          col.set(k % 2 === 0 ? '#8ca164' : '#a4ab6c');
          grassMesh.setColorAt(placed, col);
          placed++;
        }
      }
    }

    grassMesh.count = placed;
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    this.scene.add(grassMesh);

    // Stratum 2: Dense low-hugging Clover Micro-Turf (3-leaf clover rosettes & short micro-blades)
    const cloverCount = 20000;
    const innerCloverTarget = 13000;
    const cPos: number[] = [];
    const cNorm: number[] = [];
    const cUv: number[] = [];
    const cIdx: number[] = [];
    for (let leaf = 0; leaf < 3; leaf++) {
      const ang = (leaf / 3) * Math.PI * 2 + 0.25;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const tilt = 0.085;
      const hLeaf = 0.14 + (leaf % 2) * 0.04;
      const wBase = 0.042;
      const wMid = 0.068;
      const baseV = leaf * 5;
      const pushC = (lx: number, ly: number, lz: number, u: number, v: number) => {
        cPos.push(lx * ca - (lz + 0.015) * sa, ly, lx * sa + (lz + 0.015) * ca);
        const ny = 0.65 + v * 0.35;
        const nl = Math.hypot(sa * 0.4, ny, ca * 0.4) || 1;
        cNorm.push((-sa * 0.4) / nl, ny / nl, (ca * 0.4) / nl);
        cUv.push(u, v);
      };
      pushC(-wBase * 0.5, 0.0, 0.0, 0.2, 0.0);
      pushC(wBase * 0.5, 0.0, 0.0, 0.8, 0.0);
      pushC(-wMid * 0.5, hLeaf * 0.65, tilt * 0.5, 0.0, 0.65);
      pushC(wMid * 0.5, hLeaf * 0.65, tilt * 0.5, 1.0, 0.65);
      pushC(0.0, hLeaf, tilt, 0.5, 1.0);
      cIdx.push(baseV, baseV + 1, baseV + 3, baseV, baseV + 3, baseV + 2, baseV + 2, baseV + 3, baseV + 4);
    }
    const cloverGeo = new THREE.BufferGeometry();
    cloverGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    cloverGeo.setAttribute('normal', new THREE.Float32BufferAttribute(cNorm, 3));
    cloverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cUv, 2));
    cloverGeo.setIndex(cIdx);

    this.cloverMaterial = createGrassSwayMaterial({
      windSpeed: this.currentConfig!.wind.speed,
      windDirection: [this.currentConfig!.wind.direction[0], this.currentConfig!.wind.direction[2]],
      windStrength: this.currentConfig!.wind.swayIntensity * 0.55,
      gustiness: this.currentConfig!.wind.gustiness,
      baseColor: '#263c22',
      tipColor: '#6f894f',
      sunDirection: this.currentConfig!.lighting.directional.position
    });

    const cloverMesh = new THREE.InstancedMesh(cloverGeo, this.cloverMaterial, cloverCount);
    cloverMesh.name = 'ParadiseCloverMicroTurf';

    let cloverPlaced = 0;
    for (let i = 0; cloverPlaced < innerCloverTarget && i < innerCloverTarget * 3.5; i++) {
      const j1 = pseudoRand(i * 1.97 + 11.3);
      const j2 = pseudoRand(i * 3.61 + 4.7);
      const r = 10.0 + Math.pow(pseudoRand(i * 5.19 + 1.1), 0.68) * 33.0;
      const theta = i * goldenAngle + (j2 - 0.5) * 0.55;
      const x = r * Math.cos(theta) + (j1 - 0.5) * 0.9;
      const z = r * Math.sin(theta) + (j2 - 0.5) * 0.9;

      if (!isGardenTurfZone(x, z)) continue;

      const y = getParadiseHeight(x, z);
      this.tmpPos.set(x, y, z);
      getParadiseNormal(x, z, normal);
      alignQuat.setFromUnitVectors(up, normal);
      yawQuat.setFromAxisAngle(normal, j1 * Math.PI * 2);
      this.tmpQuat.multiplyQuaternions(yawQuat, alignQuat);

      const s = 0.78 + j2 * 0.62;
      this.tmpScale.set(s * 1.15, s, s * 1.15);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      cloverMesh.setMatrixAt(cloverPlaced, this.tmpMatrix);

      if (cloverPlaced % 7 === 0) {
        col.set('#a8ae72');
      } else if (cloverPlaced % 3 === 0) {
        col.set('#7f985c');
      } else {
        col.set('#68824e');
      }
      cloverMesh.setColorAt(cloverPlaced, col);
      cloverPlaced++;
    }

    for (let di = 0; di < outerTurfDiscs.length; di++) {
      const disc = outerTurfDiscs[di];
      const target = Math.floor(disc.share * 0.5);
      let dPlaced = 0;
      for (let k = 0; dPlaced < target && cloverPlaced < cloverCount && k < target * 4; k++) {
        const j1 = pseudoRand((di * 7000 + k) * 2.13 + 3.1);
        const j2 = pseudoRand((di * 7000 + k) * 4.17 + 0.9);
        const rad = 4.6 + Math.sqrt(j1) * (disc.r - 4.6);
        const ang = k * goldenAngle + (j2 - 0.5) * 0.5;
        const x = disc.cx + Math.cos(ang) * rad;
        const z = disc.cz + Math.sin(ang) * rad;
        if (!isGardenTurfZone(x, z)) continue;
        const y = getParadiseHeight(x, z);
        this.tmpPos.set(x, y, z);
        getParadiseNormal(x, z, normal);
        alignQuat.setFromUnitVectors(up, normal);
        yawQuat.setFromAxisAngle(normal, j1 * Math.PI * 2);
        this.tmpQuat.multiplyQuaternions(yawQuat, alignQuat);
        const s = 0.78 + j2 * 0.62;
        this.tmpScale.set(s * 1.15, s, s * 1.15);
        this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        cloverMesh.setMatrixAt(cloverPlaced, this.tmpMatrix);
        col.set(cloverPlaced % 7 === 0 ? '#a8ae72' : cloverPlaced % 3 === 0 ? '#7f985c' : '#68824e');
        cloverMesh.setColorAt(cloverPlaced, col);
        cloverPlaced++;
        dPlaced++;
      }
    }
    cloverMesh.count = cloverPlaced;
    cloverMesh.instanceMatrix.needsUpdate = true;
    if (cloverMesh.instanceColor) cloverMesh.instanceColor.needsUpdate = true;
    this.scene.add(cloverMesh);
  }

export function buildGardenFlowers(this: ParadiseScene): void {
    // Botanical multi-petal curved 3D blossom clusters with basal leaf foliage (NO 2D star discs!)
    const parts: THREE.BufferGeometry[] = [];
    const paintAndPush = (geo: THREE.BufferGeometry, r: number, g: number, b: number, uvY: number) => {
      const ni = geo.index ? geo.toNonIndexed() : geo.clone();
      geo.dispose();
      const pos = ni.attributes.position;
      const cols = new Float32Array(pos.count * 3);
      if (!ni.attributes.uv) {
        ni.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
      }
      const uv = ni.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        cols[i * 3] = r;
        cols[i * 3 + 1] = g;
        cols[i * 3 + 2] = b;
        uv.setY(i, uvY);
      }
      ni.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      parts.push(ni);
    };

    // 1. Basal curved 3D lanceolate foliage leaves around cluster root
    for (let l = 0; l < 5; l++) {
      const la = (l / 5) * Math.PI * 2 + 0.35;
      const leaf = new THREE.PlaneGeometry(0.055, 0.22, 2, 4);
      const lPos = leaf.attributes.position;
      for (let i = 0; i < lPos.count; i++) {
        const lx = lPos.getX(i);
        const ly = lPos.getY(i);
        const t = Math.max(0, Math.min(1, (ly + 0.11) / 0.22));
        const taper = Math.sin(t * Math.PI);
        const archZ = t * t * 0.08;
        lPos.setXYZ(i, lx * taper, t * 0.19, archZ);
      }
      leaf.computeVertexNormals();
      leaf.rotateX(0.45);
      leaf.rotateY(la);
      paintAndPush(leaf, 0.24, 0.50, 0.26, 0.22);
    }

    // 2. Three clustered botanical stems & cupped multi-petal 3D flower heads
    const clusterHeads: Array<{ ox: number; oz: number; h: number; tiltX: number; tiltZ: number; scale: number }> = [
      { ox: 0.0, oz: 0.0, h: 0.34, tiltX: 0.08, tiltZ: -0.05, scale: 1.0 },
      { ox: 0.09, oz: 0.05, h: 0.27, tiltX: 0.24, tiltZ: 0.18, scale: 0.82 },
      { ox: -0.08, oz: -0.06, h: 0.24, tiltX: -0.20, tiltZ: 0.22, scale: 0.76 }
    ];

    for (let hi = 0; hi < clusterHeads.length; hi++) {
      const ch = clusterHeads[hi];
      const stemCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ch.ox * 0.2, 0.0, ch.oz * 0.2),
        new THREE.Vector3(ch.ox * 0.6, ch.h * 0.55, ch.oz * 0.6),
        new THREE.Vector3(ch.ox, ch.h, ch.oz)
      ]);
      const stem = new THREE.TubeGeometry(stemCurve, 5, 0.011, 5, false);
      paintAndPush(stem, 0.22, 0.52, 0.26, 0.45);

      const headEuler = new THREE.Euler(ch.tiltX, hi * 1.1, ch.tiltZ);
      // Golden stamen center dome
      const eye = new THREE.SphereGeometry(0.032 * ch.scale, 7, 5);
      eye.scale(1.0, 0.65, 1.0);
      eye.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(headEuler));
      eye.translate(ch.ox, ch.h + 0.012, ch.oz);
      paintAndPush(eye, 1.0, 0.80, 0.24, 0.96);

      // 6 Curved cupped 3D petals rising in a natural floral corolla cup (zero flat discs!)
      const petalCount = 6;
      for (let p = 0; p < petalCount; p++) {
        const pa = (p / petalCount) * Math.PI * 2 + hi * 0.4;
        const pGeo = new THREE.PlaneGeometry(0.058 * ch.scale, 0.105 * ch.scale, 2, 4);
        const pPos = pGeo.attributes.position;
        for (let vi = 0; vi < pPos.count; vi++) {
          const px = pPos.getX(vi);
          const py = pPos.getY(vi);
          const t = Math.max(0, Math.min(1, (py + 0.0525 * ch.scale) / (0.105 * ch.scale)));
          const widthEnv = Math.sin(Math.pow(t, 0.65) * Math.PI * 0.92);
          const cupZ = Math.sin(t * Math.PI) * 0.018 * ch.scale - (px * px) * 3.5;
          pPos.setXYZ(vi, px * widthEnv, t * 0.098 * ch.scale, cupZ);
        }
        pGeo.computeVertexNormals();
        pGeo.rotateX(0.92 + (p % 2) * 0.14); // natural 3D upward-cupped petal angle
        pGeo.rotateY(pa);
        pGeo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(headEuler));
        pGeo.translate(ch.ox, ch.h, ch.oz);
        paintAndPush(pGeo, 1.0, 1.0, 1.0, 0.999);
      }
    }

    const flowerGeo = mergeGeometries(parts, false) ?? new THREE.BufferGeometry();
    for (const part of parts) part.dispose();

    this.flowerMaterial = createWildflowerMaterial({
      windSpeed: this.currentConfig!.wind.speed,
      windDirection: [this.currentConfig!.wind.direction[0], this.currentConfig!.wind.direction[2]],
      windStrength: this.currentConfig!.wind.swayIntensity,
      gustiness: this.currentConfig!.wind.gustiness,
      sunDirection: this.currentConfig!.lighting.directional.position
    });
    this.flowerMaterial.side = THREE.DoubleSide;

    const maxFlowers = 2400;
    const innerFlowers = 1400;
    const flowerMesh = new THREE.InstancedMesh(flowerGeo, this.flowerMaterial, maxFlowers);
    flowerMesh.name = 'ParadiseGardenFlowers';

    const palette = [
      new THREE.Color('#ffbfd6'),
      new THREE.Color('#fff5f0'),
      new THREE.Color('#ffe08a'),
      new THREE.Color('#cde6ff'),
      new THREE.Color('#e2c8ff')
    ];
    const up = new THREE.Vector3(0, 1, 0);
    const normal = new THREE.Vector3();
    const alignQuat = new THREE.Quaternion();
    const yawQuat = new THREE.Quaternion();
    const goldenAngle = 2.399963229728653;

    let placed = 0;
    for (let i = 0; placed < innerFlowers && i < innerFlowers * 4; i++) {
      const j1 = pseudoRand(i * 3.37 + 5.1);
      const j2 = pseudoRand(i * 6.19 + 2.3);
      const r = 12.0 + Math.pow((i + j1) / (innerFlowers * 2.5), 0.72) * 24.2;
      const theta = i * goldenAngle + (j2 - 0.5) * 0.5;
      const x = r * Math.cos(theta) + (j1 - 0.5) * 1.1;
      const z = r * Math.sin(theta) + (j2 - 0.5) * 1.1;

      if (!isGardenTurfZone(x, z)) continue;

      const y = getParadiseHeight(x, z);
      this.tmpPos.set(x, y, z);
      getParadiseNormal(x, z, normal);
      alignQuat.setFromUnitVectors(up, normal);
      yawQuat.setFromAxisAngle(normal, j1 * Math.PI * 2);
      this.tmpQuat.multiplyQuaternions(yawQuat, alignQuat);

      const s = 0.85 + j2 * 0.55;
      this.tmpScale.set(s, s, s);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      flowerMesh.setMatrixAt(placed, this.tmpMatrix);
      flowerMesh.setColorAt(placed, palette[placed % palette.length]);
      placed++;
    }

    const outerFlowerDiscs: Array<{ cx: number; cz: number; r: number; count: number }> = [
      { cx: 48, cz: -10, r: 9.8, count: 120 },
      { cx: -48, cz: -10, r: 9.8, count: 120 },
      { cx: 84, cz: -10, r: 15.0, count: 190 },
      { cx: -84, cz: -10, r: 15.0, count: 190 },
      { cx: 0, cz: 74, r: 15.8, count: 190 },
      { cx: 0, cz: -76, r: 15.0, count: 190 }
    ];
    for (let di = 0; di < outerFlowerDiscs.length; di++) {
      const fd = outerFlowerDiscs[di];
      let dPlaced = 0;
      for (let k = 0; dPlaced < fd.count && placed < maxFlowers && k < fd.count * 5; k++) {
        const j1 = pseudoRand((di * 1000 + k) * 3.11 + 1.3);
        const j2 = pseudoRand((di * 1000 + k) * 5.77 + 2.9);
        const rad = 5.0 + Math.sqrt(j1) * (fd.r - 5.0);
        const ang = k * goldenAngle + (j2 - 0.5) * 0.5;
        const x = fd.cx + Math.cos(ang) * rad;
        const z = fd.cz + Math.sin(ang) * rad;
        if (!isGardenTurfZone(x, z)) continue;
        const y = getParadiseHeight(x, z);
        this.tmpPos.set(x, y, z);
        getParadiseNormal(x, z, normal);
        alignQuat.setFromUnitVectors(up, normal);
        yawQuat.setFromAxisAngle(normal, j1 * Math.PI * 2);
        this.tmpQuat.multiplyQuaternions(yawQuat, alignQuat);
        const s = 0.85 + j2 * 0.55;
        this.tmpScale.set(s, s, s);
        this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        flowerMesh.setMatrixAt(placed, this.tmpMatrix);
        flowerMesh.setColorAt(placed, palette[placed % palette.length]);
        placed++;
        dPlaced++;
      }
    }

    flowerMesh.count = placed;
    flowerMesh.instanceMatrix.needsUpdate = true;
    if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
    this.scene.add(flowerMesh);
  }

export function buildBlossomPetalsAndMotes(this: ParadiseScene): void {
    const petalCount = 1100;
    const pPos = new Float32Array(petalCount * 3);
    const pPhase = new Float32Array(petalCount);
    const pSize = new Float32Array(petalCount);
    const pCol = new Float32Array(petalCount * 3);

    const petalPalette = [
      new THREE.Color('#f9a8d4'),
      new THREE.Color('#fbcfe8'),
      new THREE.Color('#ffd6e5')
    ];

    for (let i = 0; i < petalCount; i++) {
      const r1 = pseudoRand(i * 4.13 + 1.0);
      const r2 = pseudoRand(i * 7.91 + 2.0);
      const r = 3.0 + Math.sqrt(r1) * 94.0;
      const theta = r2 * Math.PI * 2;
      pPos[i * 3] = Math.cos(theta) * r;
      pPos[i * 3 + 1] = 2.0;
      pPos[i * 3 + 2] = Math.sin(theta) * r;
      pPhase[i] = pseudoRand(i * 9.31) * 24.0;
      pSize[i] = 1.4 + pseudoRand(i * 3.77) * 1.4;

      const c = petalPalette[i % petalPalette.length];
      pCol[i * 3] = c.r;
      pCol[i * 3 + 1] = c.g;
      pCol[i * 3 + 2] = c.b;
    }

    const petalGeo = new THREE.BufferGeometry();
    petalGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    petalGeo.setAttribute('aPhase', new THREE.BufferAttribute(pPhase, 1));
    petalGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
    petalGeo.setAttribute('aColor', new THREE.BufferAttribute(pCol, 3));

    this.petalsMaterial = createBlossomPetalsMaterial();
    this.petalsMaterial.uniforms.uWindSpeed.value = this.currentConfig!.wind.speed;
    const petalPoints = new THREE.Points(petalGeo, this.petalsMaterial);
    petalPoints.name = 'BlossomPetals';
    this.scene.add(petalPoints);

    // 3D Cupped Swirling Sakura Cherry Blossom Petals (InstancedMesh, delicate 0.10-0.16m soft pink petals)
    this.swirlingPetalsSystem = createLivingBoidsSystem({
      count: 420,
      boundsRadius: 42,
      minY: 1.2,
      maxY: 11.5,
      kind: 'petal',
      colorA: 0xf48fb1,
      colorB: 0xffd1e1
    });
    this.swirlingPetalsSystem.mesh.geometry.computeBoundingBox();
    const petalBox = this.swirlingPetalsSystem.mesh.geometry.boundingBox;
    if (petalBox) {
      const petalSize = new THREE.Vector3();
      petalBox.getSize(petalSize);
      const maxDim = Math.max(petalSize.x, petalSize.y, petalSize.z);
      if (maxDim > 0.001) {
        const targetScale = 0.125 / maxDim;
        this.swirlingPetalsSystem.mesh.geometry.scale(targetScale, targetScale, targetScale);
      }
    }
    this.swirlingPetalsSystem.mesh.name = 'SwirlingSakuraPetals';
    this.scene.add(this.swirlingPetalsSystem.mesh);

    const moteCount = 720;
    const mPos = new Float32Array(moteCount * 3);
    const mPhase = new Float32Array(moteCount);
    const mSize = new Float32Array(moteCount);

    for (let i = 0; i < moteCount; i++) {
      const r1 = pseudoRand(i * 5.27 + 8.0);
      const r2 = pseudoRand(i * 8.43 + 4.0);
      const r3 = pseudoRand(i * 2.91 + 3.0);
      const r = 2.5 + Math.sqrt(r1) * 92.0;
      const theta = r2 * Math.PI * 2;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      mPos[i * 3] = x;
      mPos[i * 3 + 1] = getParadiseHeight(x, z) + 0.6 + r3 * 8.5;
      mPos[i * 3 + 2] = z;
      mPhase[i] = r3 * 16.0;
      mSize[i] = 1.1 + r1 * 1.5;
    }

    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(mPhase, 1));
    moteGeo.setAttribute('aSize', new THREE.BufferAttribute(mSize, 1));

    this.motesMaterial = createGoldenLightMotesMaterial();
    const motePoints = new THREE.Points(moteGeo, this.motesMaterial);
    motePoints.name = 'GoldenLightMotes';
    this.scene.add(motePoints);
  }
