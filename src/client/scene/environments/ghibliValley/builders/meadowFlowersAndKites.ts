import * as THREE from 'three';
import {
  getGhibliRoadCenterX,
  getGhibliValleyHeight,
  getGhibliValleyNormal
} from '../../../shaders/ghibliValleyShader';
import { createWildflowerMaterial } from '../../../shaders/grassSwayShader';
import {
  createGustWindGrassMaterial
} from '../../../shaders/livingNatureSystem';
import {
  GhibliValleyScene
} from '../GhibliValleyScene';

export function buildGrassAndWildflowers(this: GhibliValleyScene, sunDir: THREE.Vector3, windDir2D: THREE.Vector2): void {
    // 1. 135,000 Natural Olive-Sage Grass Tufts extending across the full coastal landmass (zero circular cutoff)
    const grassCount = 135000;
    const tPos: number[] = [];
    const tNorm: number[] = [];
    const tUv: number[] = [];
    const tIdx: number[] = [];
    let vOffset = 0;

    // Stratum A: 6 lush 0.10m..0.16m splayed meadow turf blades (2 segs each)
    const lowCount = 6;
    for (let b = 0; b < lowCount; b++) {
      const ang = (b / lowCount) * Math.PI * 2 + 0.18;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const radOff = 0.045 + (b % 2) * 0.022;
      const H = 0.10 + ((b * 0.31) % 1.0) * 0.06;
      const lean = 0.08 + ((b * 0.47) % 1.0) * 0.04;
      const W0 = 0.052;
      const W1 = 0.032;

      const pushV = (lx: number, ly: number, lz: number, u: number, v: number) => {
        const wx = lx * ca - (lz + radOff) * sa + ca * 0.014;
        const wz = lx * sa + (lz + radOff) * ca + sa * 0.014;
        tPos.push(wx, ly, wz);
        const ny = 0.45 + v * 0.45;
        const nLen = Math.hypot(sa, ny, ca) || 1;
        tNorm.push(-sa / nLen, ny / nLen, ca / nLen);
        tUv.push(u, v * 0.65);
      };

      const baseV = vOffset;
      pushV(-W0 * 0.5, 0.0, 0.0, 0.0, 0.0);
      pushV(W0 * 0.5, 0.0, 0.0, 1.0, 0.0);
      pushV(-W1 * 0.5, 0.52 * H, lean * 0.42, 0.12, 0.52);
      pushV(W1 * 0.5, 0.52 * H, lean * 0.42, 0.88, 0.52);
      pushV(0.0, H, lean, 0.5, 1.0);
      vOffset += 5;

      tIdx.push(
        baseV, baseV + 1, baseV + 3,
        baseV, baseV + 3, baseV + 2,
        baseV + 2, baseV + 3, baseV + 4
      );
    }

    // Stratum B: 6 graceful curving 0.18m..0.28m meadow blades (3 segs each)
    const tallCount = 6;
    for (let b = 0; b < tallCount; b++) {
      const ang = (b / tallCount) * Math.PI * 2 + 0.52;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const radOff = 0.028 + (b % 2) * 0.018;
      const H = 0.18 + ((b * 0.39) % 1.0) * 0.10;
      const lean = 0.09 + ((b * 0.53) % 1.0) * 0.05;
      const W0 = 0.042;
      const W1 = 0.028;
      const W2 = 0.011;

      const pushV = (lx: number, ly: number, lz: number, u: number, v: number) => {
        const wx = lx * ca - (lz + radOff) * sa + ca * 0.01;
        const wz = lx * sa + (lz + radOff) * ca + sa * 0.01;
        tPos.push(wx, ly, wz);
        const ny = 0.35 + v * 0.45;
        const nLen = Math.hypot(sa, ny, ca) || 1;
        tNorm.push(-sa / nLen, ny / nLen, ca / nLen);
        tUv.push(u, v);
      };

      const baseV = vOffset;
      pushV(-W0 * 0.5, 0.0, 0.0, 0.0, 0.0);
      pushV(W0 * 0.5, 0.0, 0.0, 1.0, 0.0);
      pushV(-W1 * 0.5, 0.36 * H, lean * 0.22, 0.08, 0.36);
      pushV(W1 * 0.5, 0.36 * H, lean * 0.22, 0.92, 0.36);
      pushV(-W2 * 0.5, 0.72 * H, lean * 0.62, 0.2, 0.72);
      pushV(W2 * 0.5, 0.72 * H, lean * 0.62, 0.8, 0.72);
      pushV(0.0, H, lean, 0.5, 1.0);
      vOffset += 7;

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

    const windSpeed = this.currentConfig?.wind?.speed ?? 1.0;
    this.grassMaterial = createGustWindGrassMaterial({
      bladeHeight: 0.28,
      swayStrength: this.currentConfig?.wind?.swayIntensity ?? 0.38,
      warmTip: '#a8d444',
      coolRoot: '#3c6b1c',
      sunDir
    });
    // Smooth sunlit emerald-lime contrast with gentle warm rim light (no harsh dark-blue band)
    this.grassMaterial.fragmentShader = this.grassMaterial.fragmentShader.replace(
      'float diffuse = mix(0.42, 1.08, NdotL) * cloudSun;',
      `float diffuse = mix(0.62, 1.24, NdotL) * cloudSun;`
    );
    this.grassMaterial.fragmentShader = this.grassMaterial.fragmentShader.replace(
      'vec3 color = baseAlbedo * diffuse * rootAO + sssGlow * rootAO;',
      `float goldenWaveRim = vGustWave * grazing * sssMask * cloudSun;
       vec3 goldenRimGlow = vec3(1.04, 0.82, 0.28) * goldenWaveRim * 0.28;
       vec3 meadowBounce = vec3(0.036, 0.075, 0.022) * (1.0 - NdotL) * rootAO;
       vec3 color = baseAlbedo * diffuse * rootAO + (sssGlow + goldenRimGlow) * rootAO + meadowBounce;`
    );
    this.grassMaterial.uniforms.uWindDir.value.copy(windDir2D).normalize();
    this.grassMaterial.uniforms.uGustSpeed.value = Math.max(0.25, windSpeed * 0.45);
    this.grassMaterial.uniforms.uCloudCoverage.value = this.currentConfig?.sky?.cloudCoverage ?? 0.42;
    this.grassMaterial.uniforms.uCloudShadowStrength.value = 0.18;

    const grassMesh = new THREE.InstancedMesh(bladeGeo, this.grassMaterial, grassCount);
    grassMesh.name = 'InstancedGhibliGrass';

    const dummy = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const norm = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const alignQ = new THREE.Quaternion();
    const yawQ = new THREE.Quaternion();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const col = new THREE.Color();
    const goldenAngle = 2.399963229728653;

    let placed = 0;
    // 5,000 lush low road-verge tufts hugging the outside of cobblestone curbs (>= 0.55m curb margin)
    const vergeTuftTarget = 5000;
    for (let v = 0; placed < vergeTuftTarget && v < vergeTuftTarget * 3; v++) {
      const j1 = Math.abs(Math.sin(v * 31.713 + 2.1) * 28411.31) % 1.0;
      const j2 = Math.abs(Math.sin(v * 57.193 + 0.7) * 17913.67) % 1.0;
      const z = -26.0 + ((v + j1) / vergeTuftTarget) * 122.0;
      const side = v % 2 === 0 ? 1 : -1;
      const roadX = getGhibliRoadCenterX(z);
      const roadEdge = 1.88 + 0.44 * Math.max(0, Math.min(1, (z + 8) / 28)) + 0.56;
      const x = roadX + side * (roadEdge + j2 * 1.45);

      if (this.isExcludedFromFlora(x, z)) continue;
      const y = getGhibliValleyHeight(x, z);
      if (y < 0.2) continue;

      getGhibliValleyNormal(x, z, norm);
      if (norm.y < 0.72) continue;
      pos.set(x, y - 0.02, z);
      alignQ.setFromUnitVectors(up, norm);
      yawQ.setFromAxisAngle(norm, j1 * Math.PI * 2);
      quat.multiplyQuaternions(yawQ, alignQ);
      scale.set(0.95 + j1 * 0.35, 0.56 + j2 * 0.42, 0.95 + j1 * 0.35);
      dummy.compose(pos, quat, scale);
      grassMesh.setMatrixAt(placed, dummy);
      col.set(v % 3 === 0 ? '#55782e' : v % 3 === 1 ? '#688c38' : '#456426');
      grassMesh.setColorAt(placed, col);
      placed++;
    }

    // Helper for subtle dappled shadow darkening under the Spirit Camphor Tree & Bakery along -sunDir
    const sunShX = -sunDir.x / Math.max(0.28, sunDir.y);
    const sunShZ = -sunDir.z / Math.max(0.28, sunDir.y);
    const camphorShX = -16.5 + sunShX * 8.5;
    const camphorShZ = -10.5 + sunShZ * 8.5;
    const bakeryShX = 10.5 + sunShX * 5.0;
    const bakeryShZ = -11.5 + sunShZ * 5.0;

    // 55,000 ultra-dense foreground & village tufts + 75,000 full-valley meadow tufts (covering W-SW & NE cleanly)
    const coreGrassTarget = 60000;
    for (let i = 0; placed < grassCount && i < grassCount * 4.0; i++) {
      const j1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1.0;
      const j2 = Math.abs(Math.sin(i * 78.233) * 19341.123) % 1.0;
      const j3 = Math.abs(Math.sin(i * 45.164 + 1.9) * 27183.41) % 1.0;
      const isCore = placed < coreGrassTarget;

      let x: number;
      let z: number;
      if (isCore) {
        const r = 0.6 + Math.pow((i % (coreGrassTarget * 1.35)) / (coreGrassTarget * 1.35), 0.58) * 62.0;
        const theta = i * goldenAngle + (j2 - 0.5) * 0.45;
        x = r * Math.cos(theta) + (j1 - 0.5) * 0.9;
        z = 6.0 + r * Math.sin(theta) + (j2 - 0.5) * 0.9;
      } else {
        // Dense full-valley stratified scatter closing W-SW & NE coastal headland turf blotches
        const spanX = 360.0;
        const spanZ = 188.0;
        x = (j1 - 0.5) * spanX + (j3 - 0.5) * 1.8;
        z = -28.0 + j2 * spanZ + (j3 - 0.5) * 1.8;
        const feather = 0.5 + 0.5 * Math.sin(x * 0.042 + z * 0.031) * Math.cos(x * 0.029 - z * 0.048);
        const edgeFade = Math.max(0, 1.0 - Math.max(Math.abs(x) - 156, 0) / 28) * Math.max(0, 1.0 - Math.max(z - 134, 0) / 26);
        if (j3 > (0.58 + feather * 0.42) * edgeFade) continue;
      }

      if (this.isExcludedFromFlora(x, z)) continue;

      const y = getGhibliValleyHeight(x, z);
      if (y < 0.2) continue;

      pos.set(x, y, z);
      getGhibliValleyNormal(x, z, norm);
      alignQ.setFromUnitVectors(up, norm);
      yawQ.setFromAxisAngle(norm, j1 * Math.PI * 2);
      quat.multiplyQuaternions(yawQ, alignQ);
      const wScale = isCore ? 1.05 + j1 * 0.40 : 1.25 + j1 * 0.48;
      const hScale = isCore ? 0.68 + j2 * 0.34 : 0.76 + j2 * 0.38;
      scale.set(wScale, hScale, wScale);
      dummy.compose(pos, quat, scale);
      grassMesh.setMatrixAt(placed, dummy);

      const mod = placed % 7;
      if (mod === 0 || mod === 3) {
        col.set('#638736');
      } else if (mod === 1) {
        col.set('#4f732c');
      } else if (mod === 2) {
        col.set('#3f5d24');
      } else if (mod === 4) {
        col.set('#7a943e');
      } else if (mod === 5) {
        col.set('#8f9442');
      } else {
        col.set('#5a7d31');
      }
      const dCamphor = Math.hypot(x - camphorShX, z - camphorShZ);
      const dBakery = Math.hypot(x - bakeryShX, z - bakeryShZ);
      if (dCamphor < 7.2) {
        col.multiplyScalar(0.62 + 0.38 * (dCamphor / 7.2));
      } else if (dBakery < 5.6) {
        col.multiplyScalar(0.66 + 0.34 * (dBakery / 5.6));
      }
      grassMesh.setColorAt(placed, col);
      placed++;
    }
    grassMesh.count = placed;
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    this.scene.add(grassMesh);

    // 1B. 22,000 Lush Trifoliate Coastal Clover Clusters blanketing foreground & rolling hills
    const cloverCount = 22000;
    const cPos: number[] = [];
    const cNorm: number[] = [];
    const cUv: number[] = [];
    const cIdx: number[] = [];
    let cVOff = 0;
    for (let leaf = 0; leaf < 6; leaf++) {
      const ang = (leaf / 6) * Math.PI * 2 + (leaf % 2) * 0.25;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const dist = 0.045 + (leaf % 2) * 0.035;
      const h = 0.09 + (leaf % 3) * 0.035;
      const r = 0.068;
      const bx = ca * dist;
      const bz = sa * dist;
      const baseV = cVOff;
      cPos.push(bx, 0.01, bz);
      cPos.push(bx + ca * r - sa * r * 0.72, h, bz + sa * r + ca * r * 0.72);
      cPos.push(bx + ca * r * 1.25, h * 1.06, bz + sa * r * 1.25);
      cPos.push(bx + ca * r + sa * r * 0.72, h, bz + sa * r - ca * r * 0.72);
      for (let k = 0; k < 4; k++) {
        cNorm.push(0, 1, 0);
        cUv.push(k === 0 ? 0.5 : 0.8, k === 0 ? 0.15 : 0.85);
      }
      cIdx.push(baseV, baseV + 1, baseV + 2, baseV, baseV + 2, baseV + 3);
      cVOff += 4;
    }
    const cloverGeo = new THREE.BufferGeometry();
    cloverGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    cloverGeo.setAttribute('normal', new THREE.Float32BufferAttribute(cNorm, 3));
    cloverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cUv, 2));
    cloverGeo.setIndex(cIdx);

    this.cloverMaterial = createGustWindGrassMaterial({
      bladeHeight: 0.22,
      swayStrength: (this.currentConfig?.wind?.swayIntensity ?? 0.92) * 0.45,
      warmTip: '#5b8a34',
      coolRoot: '#153418',
      sunDir
    });
    this.cloverMaterial.uniforms.uWindDir.value.copy(windDir2D).normalize();
    this.cloverMaterial.uniforms.uGustSpeed.value = Math.max(0.4, windSpeed * 0.7);
    this.cloverMaterial.uniforms.uCloudCoverage.value = this.currentConfig?.sky?.cloudCoverage ?? 0.68;
    this.cloverMaterial.uniforms.uCloudShadowStrength.value = 0.42;

    const cloverMesh = new THREE.InstancedMesh(cloverGeo, this.cloverMaterial, cloverCount);
    cloverMesh.name = 'InstancedGhibliClovers';
    let cPlaced = 0;
    for (let i = 0; cPlaced < cloverCount && i < cloverCount * 3.5; i++) {
      const j1 = Math.abs(Math.sin(i * 23.141 + 0.9) * 37191.23) % 1.0;
      const j2 = Math.abs(Math.sin(i * 53.719 + 1.7) * 21319.87) % 1.0;
      let x: number;
      let z: number;
      if (cPlaced < 12000) {
        const r = 1.0 + Math.pow((i % 14000) / 14000, 0.62) * 66.0;
        const theta = i * goldenAngle + (j2 - 0.5) * 0.55;
        x = r * Math.cos(theta);
        z = 8.0 + r * Math.sin(theta);
      } else {
        x = (j1 - 0.5) * 265.0;
        z = -24.0 + j2 * 130.0;
      }

      if (this.isExcludedFromFlora(x, z)) continue;
      const y = getGhibliValleyHeight(x, z);
      if (y < 0.2) continue;

      getGhibliValleyNormal(x, z, norm);
      if (norm.y < 0.72) continue;
      pos.set(x, y - 0.02, z);
      alignQ.setFromUnitVectors(up, norm);
      yawQ.setFromAxisAngle(norm, j1 * Math.PI * 2);
      quat.multiplyQuaternions(yawQ, alignQ);
      const cs = 1.05 + j2 * 0.65;
      scale.set(cs, 0.85 + j1 * 0.45, cs);
      dummy.compose(pos, quat, scale);
      cloverMesh.setMatrixAt(cPlaced, dummy);
      col.set(cPlaced % 3 === 0 ? '#4d7c2e' : cPlaced % 3 === 1 ? '#3d6624' : '#648f38');
      cloverMesh.setColorAt(cPlaced, col);
      cPlaced++;
    }
    cloverMesh.count = cPlaced;
    cloverMesh.instanceMatrix.needsUpdate = true;
    if (cloverMesh.instanceColor) cloverMesh.instanceColor.needsUpdate = true;
    this.scene.add(cloverMesh);

    // 2. Multi-Species 3D Flower Meadow (10,000 Layered Daisies + 8,000 3D Tulips + 6,000 3D Lavender Spires)
    this.flowerMaterial = createWildflowerMaterial({
      windSpeed: this.currentConfig?.wind?.speed ?? 1.0,
      windDirection: windDir2D,
      windStrength: this.currentConfig?.wind?.swayIntensity ?? 0.38,
      gustiness: this.currentConfig?.wind?.gustiness ?? 0.25,
      sunDirection: sunDir
    });

    const daisyCount = 10000;
    const tulipCount = 8000;
    const lavenderCount = 6000;

    const daisyGeo = this.createWildflowerGeometry();
    const tulipGeo = this.createTulipGeometry();
    const lavenderGeo = this.createLavenderSpikeGeometry();

    const flowerMesh = new THREE.InstancedMesh(daisyGeo, this.flowerMaterial, daisyCount);
    flowerMesh.name = 'InstancedGhibliWildflowers';
    const tulipMesh = new THREE.InstancedMesh(tulipGeo, this.flowerMaterial, tulipCount);
    tulipMesh.name = 'InstancedGhibliTulips';
    const lavenderMesh = new THREE.InstancedMesh(lavenderGeo, this.flowerMaterial, lavenderCount);
    lavenderMesh.name = 'InstancedGhibliLavender';

    const daisyPalette = ['#ffffff', '#ff7eb6', '#ffd43b', '#ff6b6b', '#ffa94d', '#fff3bf'];
    const tulipPalette = ['#e63946', '#ffb703', '#ff6b8b', '#fff8f0', '#fb8500', '#d62828'];
    const lavenderPalette = ['#845ef7', '#b197fc', '#4dabf7', '#9775fa', '#f06595'];

    // species: 0 = daisy, 1 = tulip, 2 = lavender
    const wildflowerDrifts: Array<{ cx: number; cz: number; r: number; pal: number; species: number }> = [
      { cx: -38, cz: 16, r: 12, pal: 1, species: 1 },
      { cx: -56, cz: 42, r: 16, pal: 0, species: 0 },
      { cx: -78, cz: 26, r: 15, pal: 0, species: 2 },
      { cx: -48, cz: 66, r: 14, pal: 2, species: 1 },
      { cx: 38, cz: 18, r: 12, pal: 1, species: 1 },
      { cx: 56, cz: 42, r: 14, pal: 1, species: 2 },
      { cx: 74, cz: 14, r: 14, pal: 0, species: 0 },
      { cx: 44, cz: 62, r: 13, pal: 0, species: 1 },
      { cx: -14, cz: 6, r: 9, pal: 2, species: 2 },
      { cx: 10, cz: 20, r: 10, pal: 1, species: 1 },
      { cx: -18, cz: 24, r: 11, pal: 0, species: 1 },
      { cx: 22, cz: 34, r: 12, pal: 4, species: 0 },
      { cx: -4, cz: 38, r: 13, pal: 2, species: 2 },
      // Curbside wildflower drifts outside the Spawn Overlook stone curb + W/SW & NE coastal headland
      { cx: -1.4, cz: 10.6, r: 2.5, pal: 0, species: 2 },
      { cx: -2.6, cz: 14.8, r: 3.0, pal: 2, species: 1 },
      { cx: 8.2, cz: 12.4, r: 3.0, pal: 1, species: 1 },
      { cx: -28, cz: 32, r: 13, pal: 0, species: 0 },
      { cx: -66, cz: 18, r: 14, pal: 3, species: 1 },
      { cx: 92, cz: -10, r: 16, pal: 1, species: 1 },
      { cx: 110, cz: 4, r: 16, pal: 0, species: 0 },
      { cx: 120, cz: -12, r: 14, pal: 0, species: 2 }
    ];

    let dPlaced = 0;
    let tPlaced = 0;
    let lPlaced = 0;
    const totalTarget = daisyCount + tulipCount + lavenderCount;
    for (let i = 0; dPlaced + tPlaced + lPlaced < totalTarget && i < totalTarget * 4.5; i++) {
      const j1 = Math.abs(Math.sin(i * 19.313 + 0.5) * 32411.17) % 1.0;
      const j2 = Math.abs(Math.sin(i * 61.717 + 1.2) * 21893.41) % 1.0;
      const totalPlaced = dPlaced + tPlaced + lPlaced;
      const isDrift = totalPlaced < 11000;
      const isCore = !isDrift && totalPlaced < 17500;
      let x: number;
      let z: number;
      let forcedPal = -1;
      let species = i % 3;
      if (isDrift) {
        const d = wildflowerDrifts[i % wildflowerDrifts.length];
        const ang = j1 * Math.PI * 2;
        const rad = Math.sqrt(j2) * d.r;
        x = d.cx + Math.cos(ang) * rad;
        z = d.cz + Math.sin(ang) * rad;
        forcedPal = d.pal;
        species = d.species;
      } else if (isCore) {
        const r = 1.2 + Math.pow((i % 5200) / 5200, 0.72) * 58.0;
        const theta = i * goldenAngle + (j2 - 0.5) * 0.6;
        x = r * Math.cos(theta);
        z = 6.0 + r * Math.sin(theta);
      } else {
        x = (j1 - 0.5) * 270.0;
        z = -24.0 + j2 * 132.0;
      }

      if (species === 0 && dPlaced >= daisyCount) species = tPlaced < tulipCount ? 1 : 2;
      if (species === 1 && tPlaced >= tulipCount) species = lPlaced < lavenderCount ? 2 : 0;
      if (species === 2 && lPlaced >= lavenderCount) species = dPlaced < daisyCount ? 0 : 1;

      if (this.isExcludedFromFlora(x, z)) continue;
      const y = getGhibliValleyHeight(x, z);
      if (y < 0.25) continue;

      pos.set(x, y, z);
      getGhibliValleyNormal(x, z, norm);
      alignQ.setFromUnitVectors(up, norm);
      yawQ.setFromAxisAngle(norm, j1 * Math.PI * 2);
      quat.multiplyQuaternions(yawQ, alignQ);
      const fs = isDrift ? 1.15 + j2 * 0.65 : 0.90 + j2 * 0.45;
      scale.set(fs, fs, fs);
      dummy.compose(pos, quat, scale);

      if (species === 0 && dPlaced < daisyCount) {
        const pal = forcedPal >= 0 && i % 4 !== 0 ? forcedPal % daisyPalette.length : dPlaced % daisyPalette.length;
        flowerMesh.setMatrixAt(dPlaced, dummy);
        col.set(daisyPalette[pal]);
        flowerMesh.setColorAt(dPlaced, col);
        dPlaced++;
      } else if (species === 1 && tPlaced < tulipCount) {
        const pal = forcedPal >= 0 && i % 4 !== 0 ? forcedPal % tulipPalette.length : tPlaced % tulipPalette.length;
        tulipMesh.setMatrixAt(tPlaced, dummy);
        col.set(tulipPalette[pal]);
        tulipMesh.setColorAt(tPlaced, col);
        tPlaced++;
      } else if (species === 2 && lPlaced < lavenderCount) {
        const pal = forcedPal >= 0 && i % 4 !== 0 ? forcedPal % lavenderPalette.length : lPlaced % lavenderPalette.length;
        lavenderMesh.setMatrixAt(lPlaced, dummy);
        col.set(lavenderPalette[pal]);
        lavenderMesh.setColorAt(lPlaced, col);
        lPlaced++;
      }
    }
    flowerMesh.count = dPlaced;
    flowerMesh.instanceMatrix.needsUpdate = true;
    if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
    this.scene.add(flowerMesh);

    tulipMesh.count = tPlaced;
    tulipMesh.instanceMatrix.needsUpdate = true;
    if (tulipMesh.instanceColor) tulipMesh.instanceColor.needsUpdate = true;
    this.scene.add(tulipMesh);

    lavenderMesh.count = lPlaced;
    lavenderMesh.instanceMatrix.needsUpdate = true;
    if (lavenderMesh.instanceColor) lavenderMesh.instanceColor.needsUpdate = true;
    this.scene.add(lavenderMesh);
  }

export function createWildflowerGeometry(this: GhibliValleyScene): THREE.BufferGeometry {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    const stemCol = new THREE.Color('#3d8b35');
    const centerCol = new THREE.Color('#ffca3a');
    const petalCol = new THREE.Color('#ffffff');
    const stemH = 0.42;
    const stemR = 0.008;
    let vOff = 0;

    // Crossed stems
    positions.push(-stemR, 0, 0, stemR, 0, 0, -stemR, stemH, 0, stemR, stemH, 0);
    normals.push(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1);
    uvs.push(0, 0, 1, 0, 0, 0.96, 1, 0.96);
    for (let i = 0; i < 4; i++) colors.push(stemCol.r, stemCol.g, stemCol.b);
    indices.push(vOff, vOff + 1, vOff + 2, vOff + 1, vOff + 3, vOff + 2);
    vOff += 4;

    positions.push(0, 0, -stemR, 0, 0, stemR, 0, stemH, -stemR, 0, stemH, stemR);
    normals.push(1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0);
    uvs.push(0, 0, 1, 0, 0, 0.96, 1, 0.96);
    for (let i = 0; i < 4; i++) colors.push(stemCol.r, stemCol.g, stemCol.b);
    indices.push(vOff, vOff + 1, vOff + 2, vOff + 1, vOff + 3, vOff + 2);
    vOff += 4;

    // 3D Domed golden pistil cushion
    const cIdx = vOff;
    positions.push(0, stemH + 0.022, 0);
    normals.push(0, 1, 0);
    uvs.push(0.5, 0.98);
    colors.push(centerCol.r, centerCol.g, centerCol.b);
    vOff += 1;

    const pSegs = 8;
    const pStart = vOff;
    for (let i = 0; i < pSegs; i++) {
      const a = (i / pSegs) * Math.PI * 2;
      positions.push(Math.cos(a) * 0.028, stemH + 0.006, Math.sin(a) * 0.028);
      normals.push(Math.cos(a) * 0.4, 0.91, Math.sin(a) * 0.4);
      uvs.push(0.5, 0.98);
      colors.push(centerCol.r, centerCol.g, centerCol.b);
      vOff += 1;
    }
    for (let i = 0; i < pSegs; i++) {
      indices.push(cIdx, pStart + i, pStart + ((i + 1) % pSegs));
    }

    // 2 broad basal leaves hugging the stem
    const leafCol = new THREE.Color('#347a2c');
    for (let l = 0; l < 2; l++) {
      const la = l * Math.PI + 0.6;
      const ca = Math.cos(la);
      const sa = Math.sin(la);
      const lb = vOff;
      positions.push(ca * 0.008, 0.04, sa * 0.008);
      positions.push(ca * 0.06 - sa * 0.024, 0.14, sa * 0.06 + ca * 0.024);
      positions.push(ca * 0.11, 0.17, sa * 0.11);
      positions.push(ca * 0.06 + sa * 0.024, 0.14, sa * 0.06 - ca * 0.024);
      for (let k = 0; k < 4; k++) {
        normals.push(-ca * 0.2, 0.95, -sa * 0.2);
        uvs.push(0.3, 0.35);
        colors.push(leafCol.r, leafCol.g, leafCol.b);
      }
      vOff += 4;
      indices.push(lb, lb + 1, lb + 2, lb, lb + 2, lb + 3);
    }

    // Green calyx sepals cradling the underside of the blossom
    const sepalCol = new THREE.Color('#2f6e28');
    for (let s = 0; s < 5; s++) {
      const sa0 = (s / 5) * Math.PI * 2 + 0.21;
      const ca = Math.cos(sa0);
      const sa = Math.sin(sa0);
      const sb = vOff;
      positions.push(ca * 0.008, stemH - 0.015, sa * 0.008);
      positions.push(ca * 0.036 - sa * 0.011, stemH - 0.004, sa * 0.036 + ca * 0.011);
      positions.push(ca * 0.036 + sa * 0.011, stemH - 0.004, sa * 0.036 - ca * 0.011);
      positions.push(ca * 0.048, stemH - 0.010, sa * 0.048);
      for (let k = 0; k < 4; k++) {
        normals.push(ca * 0.4, -0.85, sa * 0.4);
        uvs.push(0.5, 0.72);
        colors.push(sepalCol.r, sepalCol.g, sepalCol.b);
      }
      vOff += 4;
      indices.push(sb, sb + 1, sb + 2, sb + 1, sb + 3, sb + 2);
    }

    // 2 staggered asymmetric rings of curved 3D petals (12 petals total, varied lengths/tilts, vein UVs)
    for (let ring = 0; ring < 2; ring++) {
      const ringCount = 6;
      const baseLen = ring === 0 ? 0.115 : 0.095;
      const baseLift = ring === 0 ? 0.032 : 0.050;
      const wMidBase = ring === 0 ? 0.026 : 0.022;
      const angOffset = ring * (Math.PI / ringCount);
      for (let i = 0; i < ringCount; i++) {
        const j1 = Math.sin(i * 12.7 + ring * 7.3);
        const j2 = Math.cos(i * 23.1 + ring * 5.9);
        const a = (i / ringCount) * Math.PI * 2 + angOffset + j1 * 0.09;
        const petalLen = baseLen * (0.90 + (j2 * 0.5 + 0.5) * 0.22);
        const cupLift = baseLift * (0.85 + (j1 * 0.5 + 0.5) * 0.35);
        const wMid = wMidBase * (0.90 + (j2 * 0.5 + 0.5) * 0.18);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const pBase = vOff;
        // Base -> mid-left -> mid-right -> tip-left -> tip-right -> rounded apex (U across width for veins)
        positions.push(ca * 0.016, stemH, sa * 0.016);
        positions.push(ca * (0.016 + petalLen * 0.45) - sa * wMid, stemH + cupLift * 0.38, sa * (0.016 + petalLen * 0.45) + ca * wMid);
        positions.push(ca * (0.016 + petalLen * 0.45) + sa * wMid, stemH + cupLift * 0.38, sa * (0.016 + petalLen * 0.45) - ca * wMid);
        positions.push(ca * (0.016 + petalLen * 0.85) - sa * (wMid * 0.65), stemH + cupLift * 0.86, sa * (0.016 + petalLen * 0.85) + ca * (wMid * 0.65));
        positions.push(ca * (0.016 + petalLen * 0.85) + sa * (wMid * 0.65), stemH + cupLift * 0.86, sa * (0.016 + petalLen * 0.85) - ca * (wMid * 0.65));
        positions.push(ca * (0.016 + petalLen), stemH + cupLift, sa * (0.016 + petalLen));
        const pUvs: Array<[number, number]> = [[0.5, 1.0], [0.15, 1.0], [0.85, 1.0], [0.22, 1.0], [0.78, 1.0], [0.5, 1.0]];
        for (let k = 0; k < 6; k++) {
          normals.push(-ca * 0.3, 0.94, -sa * 0.3);
          uvs.push(pUvs[k][0], pUvs[k][1]);
          colors.push(petalCol.r, petalCol.g, petalCol.b);
        }
        vOff += 6;
        indices.push(
          pBase, pBase + 1, pBase + 2,
          pBase + 1, pBase + 3, pBase + 4,
          pBase + 1, pBase + 4, pBase + 2,
          pBase + 3, pBase + 5, pBase + 4
        );
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
  }

export function createTulipGeometry(this: GhibliValleyScene): THREE.BufferGeometry {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    const stemCol = new THREE.Color('#347f30');
    const leafCol = new THREE.Color('#2c6e29');
    const petalCol = new THREE.Color('#ffffff');
    const stemH = 0.34;
    const stemR = 0.011;
    let vOff = 0;

    // Crossed stems
    positions.push(-stemR, 0, 0, stemR, 0, 0, -stemR, stemH, 0, stemR, stemH, 0);
    normals.push(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1);
    uvs.push(0, 0, 1, 0, 0, 0.9, 1, 0.9);
    for (let i = 0; i < 4; i++) colors.push(stemCol.r, stemCol.g, stemCol.b);
    indices.push(vOff, vOff + 1, vOff + 2, vOff + 1, vOff + 3, vOff + 2);
    vOff += 4;

    positions.push(0, 0, -stemR, 0, 0, stemR, 0, stemH, -stemR, 0, stemH, stemR);
    normals.push(1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0);
    uvs.push(0, 0, 1, 0, 0, 0.9, 1, 0.9);
    for (let i = 0; i < 4; i++) colors.push(stemCol.r, stemCol.g, stemCol.b);
    indices.push(vOff, vOff + 1, vOff + 2, vOff + 1, vOff + 3, vOff + 2);
    vOff += 4;

    // 2 broad arching tulip leaves
    for (let l = 0; l < 2; l++) {
      const a = l * Math.PI + 0.35;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const lb = vOff;
      positions.push(ca * 0.012, 0.02, sa * 0.012);
      positions.push(ca * 0.055 - sa * 0.032, 0.16, sa * 0.055 + ca * 0.032);
      positions.push(ca * 0.055 + sa * 0.032, 0.16, sa * 0.055 - ca * 0.032);
      positions.push(ca * 0.095, 0.27, sa * 0.095);
      for (let k = 0; k < 4; k++) {
        normals.push(ca * 0.5, 0.85, sa * 0.5);
        uvs.push(0.4, 0.4);
        colors.push(leafCol.r, leafCol.g, leafCol.b);
      }
      vOff += 4;
      indices.push(lb, lb + 1, lb + 2, lb + 1, lb + 3, lb + 2);
    }

    // 6 asymmetric overlapping 3D cupped tulip petals (3 outer + 3 inner) + green calyx base & vein UVs
    for (let ring = 0; ring < 2; ring++) {
      const count = 3;
      const angOffset = ring * (Math.PI / 3);
      const rMidBase = ring === 0 ? 0.070 : 0.055;
      const rTopBase = ring === 0 ? 0.044 : 0.029;
      const cupHBase = ring === 0 ? 0.125 : 0.138;
      const halfWBase = ring === 0 ? 0.043 : 0.036;
      for (let i = 0; i < count; i++) {
        const j1 = Math.sin(i * 17.3 + ring * 9.1);
        const j2 = Math.cos(i * 29.7 + ring * 4.3);
        const a = (i / count) * Math.PI * 2 + angOffset + j1 * 0.11;
        const rMid = rMidBase * (0.92 + (j2 * 0.5 + 0.5) * 0.16);
        const rTop = rTopBase * (0.88 + (j1 * 0.5 + 0.5) * 0.24);
        const cupH = cupHBase * (0.92 + (j2 * 0.5 + 0.5) * 0.16);
        const halfW = halfWBase * (0.92 + (j1 * 0.5 + 0.5) * 0.15);
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const pb = vOff;
        // Base at stem top -> bulging mid-cup -> inward-curving upper rim -> rounded tip
        positions.push(ca * 0.010, stemH, sa * 0.010);
        positions.push(ca * rMid - sa * halfW, stemH + cupH * 0.45, sa * rMid + ca * halfW);
        positions.push(ca * rMid + sa * halfW, stemH + cupH * 0.45, sa * rMid - ca * halfW);
        positions.push(ca * rTop - sa * (halfW * 0.72), stemH + cupH * 0.88, sa * rTop + ca * (halfW * 0.72));
        positions.push(ca * rTop + sa * (halfW * 0.72), stemH + cupH * 0.88, sa * rTop - ca * (halfW * 0.72));
        positions.push(ca * (rTop * 0.78), stemH + cupH, sa * (rTop * 0.78));
        const tUvs: Array<[number, number]> = [[0.5, 1.0], [0.12, 1.0], [0.88, 1.0], [0.20, 1.0], [0.80, 1.0], [0.5, 1.0]];
        for (let k = 0; k < 6; k++) {
          normals.push(ca * 0.85, 0.52, sa * 0.85);
          uvs.push(tUvs[k][0], tUvs[k][1]);
          colors.push(petalCol.r, petalCol.g, petalCol.b);
        }
        vOff += 6;
        indices.push(
          pb, pb + 1, pb + 2,
          pb + 1, pb + 3, pb + 4,
          pb + 1, pb + 4, pb + 2,
          pb + 3, pb + 5, pb + 4
        );
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
  }

export function createLavenderSpikeGeometry(this: GhibliValleyScene): THREE.BufferGeometry {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    const stemCol = new THREE.Color('#3b7a38');
    const floretCol = new THREE.Color('#ffffff');
    const stemH = 0.46;
    const stemR = 0.008;
    let vOff = 0;

    // Crossed stems
    positions.push(-stemR, 0, 0, stemR, 0, 0, -stemR, stemH, 0, stemR, stemH, 0);
    normals.push(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1);
    uvs.push(0, 0, 1, 0, 0, 0.9, 1, 0.9);
    for (let i = 0; i < 4; i++) colors.push(stemCol.r, stemCol.g, stemCol.b);
    indices.push(vOff, vOff + 1, vOff + 2, vOff + 1, vOff + 3, vOff + 2);
    vOff += 4;

    positions.push(0, 0, -stemR, 0, 0, stemR, 0, stemH, -stemR, 0, stemH, stemR);
    normals.push(1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0);
    uvs.push(0, 0, 1, 0, 0, 0.9, 1, 0.9);
    for (let i = 0; i < 4; i++) colors.push(stemCol.r, stemCol.g, stemCol.b);
    indices.push(vOff, vOff + 1, vOff + 2, vOff + 1, vOff + 3, vOff + 2);
    vOff += 4;

    // 6 stacked whorls of 4 3D florets tapering into a lush floral spire
    const tiers = 6;
    for (let t = 0; t < tiers; t++) {
      const frac = t / (tiers - 1);
      const yBase = 0.24 + frac * 0.21;
      const rad = 0.042 * (1.0 - frac * 0.55);
      const fH = 0.045 * (1.0 - frac * 0.3);
      const florets = 4;
      for (let f = 0; f < florets; f++) {
        const a = (f / florets) * Math.PI * 2 + t * 0.78;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const fb = vOff;
        // 3D diamond-pod floret protruding outward & upward
        positions.push(ca * 0.008, yBase, sa * 0.008);
        positions.push(ca * rad - sa * 0.018, yBase + fH * 0.45, sa * rad + ca * 0.018);
        positions.push(ca * rad + sa * 0.018, yBase + fH * 0.45, sa * rad - ca * 0.018);
        positions.push(ca * (rad * 0.45), yBase + fH, sa * (rad * 0.45));
        for (let k = 0; k < 4; k++) {
          normals.push(ca * 0.85, 0.52, sa * 0.85);
          uvs.push(0.5, 1.0);
          colors.push(floretCol.r, floretCol.g, floretCol.b);
        }
        vOff += 4;
        indices.push(fb, fb + 1, fb + 2, fb + 1, fb + 3, fb + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
  }

export function buildKitesAndPaperPlanes(this: GhibliValleyScene, _windDir2D: THREE.Vector2): void {
    // 1. Three Colorful Ghibli Diamond Kites anchored to wooden spool posts away from central sightlines
    const kiteSpecs = [
      { ax: -26.5, az: -15.5, height: 11.8, radius: 2.8, color: '#eb5e4f', tailColor: '#ffe066', phase: 0.2 },
      { ax: 24.5, az: 16.5, height: 13.6, radius: 3.2, color: '#f2b838', tailColor: '#ffffff', phase: 2.1 },
      { ax: -44.0, az: -19.5, height: 12.8, radius: 3.0, color: '#45a8e6', tailColor: '#ff96a8', phase: 4.0 }
    ];

    const kiteRoot = new THREE.Group();
    kiteRoot.name = 'GhibliCoastalKites';

    const sparMat = new THREE.MeshStandardMaterial({ color: '#6e4726', roughness: 0.80 });
    const stringMat = new THREE.LineBasicMaterial({ color: '#5c4b37', transparent: true, opacity: 0.22 });
    this.extraMaterials.push(sparMat, stringMat);

    const sailGeo = new THREE.BufferGeometry();
    sailGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          0, 0.75, 0.0,
          0.52, 0.12, 0.06,
          0, -0.82, 0.0,
          -0.52, 0.12, 0.06
        ],
        3
      )
    );
    sailGeo.setIndex([0, 1, 2, 0, 2, 3]);
    sailGeo.computeVertexNormals();

    kiteSpecs.forEach((spec, idx) => {
      const anchorY = getGhibliValleyHeight(spec.ax, spec.az) + 0.85;
      // Grounded wooden kite-spool post so the tether never floats in mid-air
      const postMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.05, 6), sparMat);
      postMesh.position.set(spec.ax, anchorY - 0.35, spec.az);
      postMesh.castShadow = true;
      kiteRoot.add(postMesh);
      const kiteGroup = new THREE.Group();
      kiteGroup.name = `CoastalKite_${idx + 1}`;

      const sailMat = new THREE.MeshStandardMaterial({
        color: spec.color,
        roughness: 0.62,
        side: THREE.DoubleSide
      });
      this.extraMaterials.push(sailMat);
      const sailMesh = new THREE.Mesh(sailGeo.clone(), sailMat);
      kiteGroup.add(sailMesh);

      const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.56, 6), sparMat);
      kiteGroup.add(spine);
      const crossSpar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.04, 6), sparMat);
      crossSpar.rotation.z = Math.PI / 2;
      crossSpar.position.y = 0.12;
      kiteGroup.add(crossSpar);

      const tailMat = new THREE.MeshStandardMaterial({
        color: spec.tailColor,
        roughness: 0.7,
        side: THREE.DoubleSide
      });
      this.extraMaterials.push(tailMat);

      const tailSegments: THREE.Mesh[] = [];
      for (let s = 0; s < 6; s++) {
        const seg = new THREE.Mesh(new THREE.PlaneGeometry(0.14 - s * 0.014, 0.34), tailMat);
        seg.position.set(0, -0.96 - s * 0.32, 0);
        kiteGroup.add(seg);
        tailSegments.push(seg);
      }

      const lineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(spec.ax, anchorY, spec.az),
        new THREE.Vector3(spec.ax, anchorY + spec.height, spec.az)
      ]);
      const stringLine = new THREE.Line(lineGeo, stringMat);
      kiteRoot.add(stringLine);
      kiteRoot.add(kiteGroup);

      this.coastalKites.push({
        group: kiteGroup,
        tailSegments,
        stringLine,
        anchorX: spec.ax,
        anchorY,
        anchorZ: spec.az,
        flyRadius: spec.radius,
        flyHeight: spec.height,
        phase: spec.phase
      });
    });

    sailGeo.dispose();
    this.scene.add(kiteRoot);

    // 2. 10 Folded Paper Airplanes gliding gracefully on sea-breeze thermals
    const planeGeo = new THREE.BufferGeometry();
    planeGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          // Left wing
          0, 0.02, 0.36, -0.26, 0.04, -0.24, -0.02, 0.02, -0.22,
          // Right wing
          0, 0.02, 0.36, 0.02, 0.02, -0.22, 0.26, 0.04, -0.24,
          // Center fuselage keel
          0, 0.02, 0.36, 0, -0.10, -0.22, -0.02, 0.02, -0.22,
          0, 0.02, 0.36, 0.02, 0.02, -0.22, 0, -0.10, -0.22
        ],
        3
      )
    );
    planeGeo.computeVertexNormals();

    const planeColors = ['#f3ebd8', '#efe4cc', '#f6efe0', '#ebe0c8', '#f2e8d2'];
    const planeGroup = new THREE.Group();
    planeGroup.name = 'GhibliPaperAirplanes';

    const planeSpecs = [
      { cx: -4, cy: 10.5, cz: -6, rx: 14, rz: 10, spd: 0.38, ph: 0.0 },
      { cx: 6, cy: 12.2, cz: -12, rx: 18, rz: 12, spd: 0.32, ph: 1.1 },
      { cx: -14, cy: 11.4, cz: 4, rx: 12, rz: 14, spd: 0.42, ph: 2.3 },
      { cx: 12, cy: 9.8, cz: 6, rx: 15, rz: 11, spd: 0.36, ph: 3.4 },
      { cx: -2, cy: 13.8, cz: -22, rx: 22, rz: 13, spd: 0.28, ph: 4.5 },
      { cx: 18, cy: 11.6, cz: -18, rx: 16, rz: 12, spd: 0.35, ph: 5.2 },
      { cx: -22, cy: 12.8, cz: -16, rx: 18, rz: 14, spd: 0.31, ph: 0.8 },
      { cx: 2, cy: 8.6, cz: 14, rx: 11, rz: 9, spd: 0.44, ph: 1.9 },
      { cx: -8, cy: 14.5, cz: -28, rx: 20, rz: 14, spd: 0.29, ph: 3.1 },
      { cx: 24, cy: 10.8, cz: -6, rx: 14, rz: 11, spd: 0.39, ph: 4.8 }
    ];

    planeSpecs.forEach((ps, idx) => {
      const mat = new THREE.MeshStandardMaterial({
        color: planeColors[idx % planeColors.length],
        roughness: 0.78,
        side: THREE.DoubleSide
      });
      this.extraMaterials.push(mat);
      const mesh = new THREE.Mesh(idx === 0 ? planeGeo : planeGeo.clone(), mat);
      mesh.scale.setScalar(0.40);
      mesh.castShadow = true;
      planeGroup.add(mesh);
      this.paperPlanes.push({
        mesh,
        centerX: ps.cx,
        centerY: ps.cy,
        centerZ: ps.cz,
        radiusX: ps.rx,
        radiusZ: ps.rz,
        speed: ps.spd,
        phase: ps.ph,
        bobAmp: 0.75 + (idx % 3) * 0.35
      });
    });

    this.scene.add(planeGroup);
    this.updateKitesAndPaperPlanes(0, this.currentConfig?.wind?.speed ?? 2.2, 0.5);
  }

export function updateKitesAndPaperPlanes(this: GhibliValleyScene, elapsedTime: number, windSpeed: number, gustFactor: number): void {
    const windArr = this.currentConfig?.wind?.direction ?? [0.85, 0.0, 0.45];
    const wLen = Math.hypot(windArr[0], windArr[2] ?? windArr[1]) || 1;
    const wx = windArr[0] / wLen;
    const wz = (windArr[2] ?? windArr[1]) / wLen;

    for (let i = 0; i < this.coastalKites.length; i++) {
      const k = this.coastalKites[i];
      const t = elapsedTime * (0.42 + windSpeed * 0.12) + k.phase;
      const swayX = Math.sin(t) * k.flyRadius;
      const swayZ = Math.sin(t * 2.0) * (k.flyRadius * 0.42);
      const lift = gustFactor * 1.45 + Math.cos(t * 1.5) * 0.55;

      const kx = k.anchorX + wx * 4.8 + swayX;
      const ky = k.anchorY + k.flyHeight + lift;
      const kz = k.anchorZ + wz * 4.8 + swayZ;

      k.group.position.set(kx, ky, kz);
      const windYaw = Math.atan2(wx, wz);
      k.group.rotation.set(
        -0.46 + gustFactor * 0.14 + Math.sin(t * 2.2) * 0.06,
        windYaw + Math.sin(t) * 0.18,
        Math.cos(t) * 0.18
      );

      for (let s = 0; s < k.tailSegments.length; s++) {
        const seg = k.tailSegments[s];
        const wave = Math.sin(elapsedTime * (4.5 + windSpeed) - s * 0.7 + k.phase);
        seg.position.x = wave * (0.04 + s * 0.025);
        seg.rotation.z = wave * 0.22;
        seg.rotation.x = 0.25 + gustFactor * 0.25;
      }

      const linePos = k.stringLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      if (linePos) {
        linePos.setXYZ(0, k.anchorX, k.anchorY, k.anchorZ);
        linePos.setXYZ(1, kx, ky, kz);
        linePos.needsUpdate = true;
      }
    }

    for (let i = 0; i < this.paperPlanes.length; i++) {
      const p = this.paperPlanes[i];
      const t = elapsedTime * (p.speed + windSpeed * 0.04) + p.phase;
      const px = p.centerX + Math.cos(t) * p.radiusX;
      const pz = p.centerZ + Math.sin(t * 1.0) * p.radiusZ;
      const py = p.centerY + Math.sin(t * 2.0 + p.phase) * p.bobAmp;

      const vx = -Math.sin(t) * p.radiusX * p.speed;
      const vz = Math.cos(t) * p.radiusZ * p.speed;
      const vy = Math.cos(t * 2.0 + p.phase) * p.bobAmp * 2.0 * p.speed;
      const yaw = Math.atan2(vx, vz);
      const pitch = -Math.atan2(vy, Math.hypot(vx, vz) || 1) * 0.7;
      const bank = -0.32 + Math.sin(t * 2.0) * 0.08;

      p.mesh.position.set(px, py, pz);
      p.mesh.rotation.set(pitch, yaw, bank);
    }
  }
