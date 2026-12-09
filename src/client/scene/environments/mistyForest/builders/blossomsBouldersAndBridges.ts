import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createWildflowerMaterial,
  getMistyTrailCenterX
} from '../../../shaders/mistyForestShader';
import {
  PbrTextureSet,
  applyWorldSpaceWeathering
} from '../../../textures/pbrTextures';
import {
  MistyForestScene,
  distToSegment2D,
  getMistyForestHeight,
  getRiverIslandCenter,
  getStreamCenterX,
  prepareForMerge,
  pseudoRand,
  scaleGeometryUvs
} from '../MistyForestScene';

export function buildForestBlossoms(this: MistyForestScene, sunDir: THREE.Vector3, treeRoots: Array<{ x: number; y: number; z: number }>, nurseLogs: Array<{ x: number; y: number; z: number }>): void {
    const count = 2600;
    const pos: number[] = [];
    const norm: number[] = [];
    const cols: number[] = [];
    const petalMask: number[] = [];
    const indices: number[] = [];

    // Curved slender green stem (3 segments)
    const stemCurve = [
      { x: 0.0, y: 0.0, z: 0.0, r: 0.011 },
      { x: 0.018, y: 0.14, z: 0.012, r: 0.008 },
      { x: 0.048, y: 0.29, z: 0.025, r: 0.006 },
      { x: 0.075, y: 0.39, z: 0.036, r: 0.005 }
    ];
    const stemSides = 4;
    for (let s = 0; s < stemCurve.length; s++) {
      const pt = stemCurve[s];
      for (let j = 0; j < stemSides; j++) {
        const ang = (j / stemSides) * Math.PI * 2;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        pos.push(pt.x + ca * pt.r, pt.y, pt.z + sa * pt.r);
        norm.push(ca, 0.25, sa);
        const shade = 0.65 + (s / 3) * 0.35;
        cols.push(0.18 * shade, 0.44 * shade, 0.14 * shade);
        petalMask.push(0.0);
      }
    }
    for (let s = 0; s < stemCurve.length - 1; s++) {
      const r0 = s * stemSides;
      const r1 = (s + 1) * stemSides;
      for (let j = 0; j < stemSides; j++) {
        const jn = (j + 1) % stemSides;
        indices.push(r0 + j, r0 + jn, r1 + jn, r0 + j, r1 + jn, r1 + j);
      }
    }

    // Blossom head at stem tip (0.075, 0.39, 0.036)
    const headX = 0.075;
    const headY = 0.39;
    const headZ = 0.036;
    const centerIdx = pos.length / 3;
    pos.push(headX, headY + 0.012, headZ);
    norm.push(0, 1, 0);
    cols.push(0.95, 0.78, 0.16);
    petalMask.push(0.2);

    const petals = 5;
    for (let p = 0; p < petals; p++) {
      const a0 = (p / petals) * Math.PI * 2;
      const aL = a0 - 0.32;
      const aR = a0 + 0.32;
      const pLen = 0.078;
      const pLift = 0.022;
      const baseV = pos.length / 3;

      pos.push(
        headX + Math.cos(aL) * pLen * 0.58, headY + pLift * 0.65, headZ + Math.sin(aL) * pLen * 0.58,
        headX + Math.cos(a0) * pLen, headY + pLift, headZ + Math.sin(a0) * pLen,
        headX + Math.cos(aR) * pLen * 0.58, headY + pLift * 0.65, headZ + Math.sin(aR) * pLen * 0.58
      );
      norm.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
      cols.push(1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0);
      petalMask.push(1.0, 1.0, 1.0);
      indices.push(centerIdx, baseV, baseV + 1, centerIdx, baseV + 1, baseV + 2);
    }

    const blossomGeo = new THREE.BufferGeometry();
    blossomGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    blossomGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    blossomGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    blossomGeo.setAttribute('aPetalMask', new THREE.Float32BufferAttribute(petalMask, 1));
    blossomGeo.setIndex(indices);
    blossomGeo.computeVertexNormals();

    this.wildflowerMaterial = createWildflowerMaterial({
      windSpeed: this.currentConfig?.wind?.speed ?? 1.8,
      windStrength: this.currentConfig?.wind?.swayIntensity ?? 0.55,
      sunDirection: sunDir
    });

    const mesh = new THREE.InstancedMesh(blossomGeo, this.wildflowerMaterial, count);
    mesh.name = 'InstancedForestBlossoms';

    const dummy = new THREE.Matrix4();
    const mPos = new THREE.Vector3();
    const mQuat = new THREE.Quaternion();
    const mEuler = new THREE.Euler();
    const mScale = new THREE.Vector3();
    const palette = [
      new THREE.Color('#f7f3e4'), // Woodland white anemone
      new THREE.Color('#f6ca45'), // Golden buttercup / marsh marigold
      new THREE.Color('#8fb2eb'), // Alpine harebell blue
      new THREE.Color('#f2c8d2')  // Pale wild rose blush
    ];
    const tmpCol = new THREE.Color();

    let placed = 0;
    for (let i = 0; placed < count && i < count * 3; i++) {
      let x = 0;
      let z = 0;
      if (i < 950) {
        // Along sunny stream banks & clearing near spawn/footbridge
        z = -90.0 + pseudoRand(i * 1.73) * 185.0;
        const side = i % 2 === 0 ? -1 : 1;
        x = getStreamCenterX(z) + side * (3.9 + pseudoRand(i * 3.19) * 5.8);
      } else if (i < 1450 && nurseLogs.length > 0) {
        const nl = nurseLogs[i % nurseLogs.length];
        const ang = pseudoRand(i * 4.31) * Math.PI * 2;
        const dist = 0.8 + pseudoRand(i * 6.07) * 3.2;
        x = nl.x + Math.cos(ang) * dist;
        z = nl.z + Math.sin(ang) * dist;
      } else if (i < 1950 && treeRoots.length > 0) {
        const rt = treeRoots[i % treeRoots.length];
        const ang = pseudoRand(i * 5.23) * Math.PI * 2;
        const dist = 1.4 + pseudoRand(i * 7.89) * 3.6;
        x = rt.x + Math.cos(ang) * dist;
        z = rt.z + Math.sin(ang) * dist;
      } else {
        const r = 4.0 + Math.sqrt(pseudoRand(i * 2.41)) * 74.0;
        const ang = i * 2.39996 + pseudoRand(i * 3.77) * 0.3;
        x = Math.cos(ang) * r;
        z = Math.sin(ang) * r;
      }

      const streamCenterX = getStreamCenterX(z);
      if (Math.abs(x - streamCenterX) < 3.7) continue;
      if (z > -8.8 && z < -3.2 && Math.abs(x - getStreamCenterX(-6)) < 9.2) continue;
      if (z > 49.5 && z < 58.5 && Math.abs(x - getStreamCenterX(54.0)) < 10.5) continue;
      if (z > -22.0 && z < 48.0 && Math.abs(x - getMistyTrailCenterX(z)) < 1.25) continue;
      if (Math.hypot(x + 1.75, z - 11.45) < 2.6) continue;
      if (Math.hypot(x - 15.5, z - 4.5) < 2.1) continue;
      if (this.isExcludedFromShrine(x, z)) continue;
      if (Math.hypot(x - 28.0, z + 18.0) < 5.2) continue;

      const y = getMistyForestHeight(x, z);
      mPos.set(x, y - 0.01, z);
      mEuler.set(
        (pseudoRand(i * 8.13) - 0.5) * 0.26,
        pseudoRand(i * 9.41) * Math.PI * 2,
        (pseudoRand(i * 10.7) - 0.5) * 0.26
      );
      mQuat.setFromEuler(mEuler);
      const hS = 0.62 + pseudoRand(i * 11.3) * 0.85;
      const wS = 0.78 + pseudoRand(i * 12.7) * 0.52;
      mScale.set(wS, hS, wS);
      dummy.compose(mPos, mQuat, mScale);
      mesh.setMatrixAt(placed, dummy);

      const baseC = palette[Math.floor(pseudoRand(i * 13.9) * palette.length) % palette.length];
      tmpCol.copy(baseC).multiplyScalar(0.84 + pseudoRand(i * 14.3) * 0.28);
      mesh.setColorAt(placed, tmpCol);
      placed++;
    }

    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.scene.add(mesh);
  }

export function createSculptedBoulderGeometry(this: MistyForestScene): THREE.BufferGeometry {
    // Angular fractured granite boulder mesh (planar cleavage cuts + stepped strata + dihedral ridges, zero smooth spheres)
    const raw = new THREE.IcosahedronGeometry(1.0, 2);
    const geo = raw.index ? raw.toNonIndexed() : raw;
    if (geo !== raw) raw.dispose();
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;

    const cleavagePlanes: Array<[number, number, number, number]> = [
      [0.72, 0.56, 0.41, 0.74],
      [-0.68, 0.48, 0.55, 0.72],
      [0.24, 0.88, -0.41, 0.68],
      [-0.44, 0.64, -0.63, 0.75],
      [0.82, -0.18, -0.54, 0.78],
      [-0.78, -0.12, -0.61, 0.78],
      [0.12, -0.35, 0.92, 0.76],
      [-0.18, 0.94, 0.28, 0.70]
    ];

    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      let vy = pos.getY(i);
      let vz = pos.getZ(i);

      // Planar granite cleavage cuts creating flat-faced chiseled rock facets
      for (let p = 0; p < cleavagePlanes.length; p++) {
        const [nx, ny, nz, limit] = cleavagePlanes[p];
        const d = vx * nx + vy * ny + vz * nz;
        if (d > limit) {
          const excess = (d - limit) * 0.78;
          vx -= nx * excess;
          vy -= ny * excess;
          vz -= nz * excess;
        }
      }

      // Stepped horizontal granite strata & sharp fracture ridges
      const ridge = 1.0 - Math.abs(Math.sin(vx * 3.1 + vz * 2.4));
      const strata = Math.round(vy * 3.2) / 3.2;
      const chip = Math.cos(vx * 6.4 - vy * 5.2 + vz * 4.8) * 0.045;
      const scaleOut = 0.88 + ridge * 0.20 + chip;

      vx *= scaleOut;
      vy = (vy * 0.64 + strata * 0.22) * (0.94 + chip);
      vz *= scaleOut;

      if (vy < -0.24) {
        vy = -0.24 + (vy + 0.24) * 0.28;
      }

      pos.setXYZ(i, vx, vy, vz);
      if (uv) {
        uv.setXY(i, vx * 0.5 + vz * 0.35, vy * 0.65 + vz * 0.25);
      }
    }

    geo.computeVertexNormals();
    return geo;
  }

export function buildRiverBoulders(this: MistyForestScene, riverGranite: PbrTextureSet): THREE.Vector4[] {
    const count = 480;
    const boulderGeo = this.createSculptedBoulderGeometry();
    const boulderMat = new THREE.MeshStandardMaterial({
      map: riverGranite.map,
      normalMap: riverGranite.normalMap,
      normalScale: new THREE.Vector2(1.85, 1.85),
      roughnessMap: riverGranite.roughnessMap,
      roughness: 0.94,
      aoMap: riverGranite.aoMap,
      aoMapIntensity: 0.96
    });
    this.applyWorldMossAndDampness(boulderMat, {
      mossAmount: 0.36,
      dampYScale: 1.35,
      wetStreamFactor: 0.95,
      cacheKey: 'misty-river-boulder-pbr-v6'
    });

    const boulderMesh = new THREE.InstancedMesh(boulderGeo, boulderMat, count);
    boulderMesh.name = 'InstancedRiverBoulders';
    boulderMesh.castShadow = true;
    boulderMesh.receiveShadow = true;

    const dummy = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();
    const col = new THREE.Color();
    const streamBoulders: THREE.Vector4[] = [];
    const isl = getRiverIslandCenter();

    let placed = 0;
    for (let i = 0; placed < count && i < count * 3; i++) {
      let x = 0;
      let z = 0;
      let baseScale = 0.65;
      let isInStream = false;

      if (i < 240) {
        z = -132.0 + pseudoRand(i * 1.73) * 286.0;
        const streamX = getStreamCenterX(z);
        isInStream = i % 9 === 0 && (z < -10.5 || z > -1.5) && (z < 49.0 || z > 59.0) && Math.abs(z - isl.z) > 6.5;
        if (isInStream) {
          x = streamX + (pseudoRand(i * 3.91) - 0.5) * 3.0;
          baseScale = 0.48 + pseudoRand(i * 5.17) * 0.55;
        } else {
          const side = i % 2 === 0 ? -1 : 1;
          const dzIsl = z - isl.z;
          const islWiden = Math.exp(-(dzIsl * dzIsl) / 96.0) * 2.1;
          const dist = 3.2 + islWiden + pseudoRand(i * 4.63) * 2.5;
          x = streamX + side * dist;
          baseScale = 0.55 + pseudoRand(i * 6.41) * 1.15;
        }
        if (z > -9.5 && z < -2.5 && Math.abs(x - getStreamCenterX(-6)) < 7.2) continue;
        if (z > 49.5 && z < 58.5 && Math.abs(x - getStreamCenterX(54.0)) < 8.5) continue;
        if (Math.hypot(x + 2.0, z - 11.5) < 6.2) continue;
        if (Math.hypot(x - (getStreamCenterX(3.4) - 2.6), z - 3.4) < 4.8) continue;
      } else if (i < 270) {
        // Large craggy cliff boulders framing the waterfall plunge pool (strictly outside cascade width)
        const wfX = getStreamCenterX(-137.5);
        const side = i % 2 === 0 ? -1 : 1;
        const tIdx = i - 240;
        x = wfX + side * (4.6 + (tIdx % 6) * 2.0 + pseudoRand(i * 2.3) * 1.4);
        z = -136.0 + (tIdx % 5) * 2.2 + pseudoRand(i * 3.7) * 1.4;
        baseScale = 1.55 + pseudoRand(i * 5.9) * 1.65;
      } else {
        // Mossy granite ridge boulders across the doubled pine forest & outer ridge territory
        const ang = i * 2.39996;
        const r = 16.0 + pseudoRand(i * 2.93) * 110.0;
        x = Math.cos(ang) * r;
        z = Math.sin(ang) * r;
        if (Math.abs(x - getStreamCenterX(z)) < 5.5) continue;
        if (Math.hypot(x + 4, z - 14) < 7.0) continue;
        if (z > -22.0 && z < 48.0 && Math.abs(x - getMistyTrailCenterX(z)) < 2.2) continue;
        if (distToSegment2D(x, z, -8.2, -5.6, -14.6, -12.4) < 2.2) continue;
        if (distToSegment2D(x, z, 3.0, -6.5, 24.6, -14.8) < 2.2) continue;
        if (this.isExcludedFromShrine(x, z)) continue;
        if (Math.hypot(x + 18.0, z + 15.0) < 8.4) continue;
        if (Math.hypot(x + 1.75, z - 11.45) < 3.0) continue;
        if (Math.hypot(x - 15.5, z - 4.5) < 3.2) continue;
        if (Math.hypot(x - 28.0, z + 18.0) < 8.8) continue;
        baseScale = 1.05 + pseudoRand(i * 7.11) * 1.75;
      }

      if (i >= 420) {
        // Fill SE Meadow, foreground right-45 lawn & NW floor with fractured mossy granite outcrops
        const zone = i % 3;
        if (zone === 0) {
          x = 10.5 + pseudoRand(i * 3.17) * 29.0;
          z = -2.0 + pseudoRand(i * 5.41) * 40.0;
        } else if (zone === 1) {
          x = -11.5 - pseudoRand(i * 3.17) * 14.0;
          z = 2.0 + pseudoRand(i * 5.41) * 18.0;
        } else {
          x = -26.0 - pseudoRand(i * 3.17) * 38.0;
          z = -46.0 + pseudoRand(i * 5.41) * 76.0;
        }
        if (Math.abs(x - getStreamCenterX(z)) < 5.2) continue;
        if (Math.hypot(x + 4, z - 14) < 5.5) continue;
        if (Math.hypot(x - 15.5, z - 4.5) < 3.5) continue;
        if (this.isExcludedFromShrine(x, z)) continue;
        baseScale = 0.72 + pseudoRand(i * 8.23) * 1.15;
      }

      const y = getMistyForestHeight(x, z);
      pos.set(x, y + baseScale * 0.14, z);
      euler.set(
        (pseudoRand(i * 8.1) - 0.5) * 0.25,
        pseudoRand(i * 9.3) * Math.PI * 2,
        (pseudoRand(i * 10.7) - 0.5) * 0.25
      );
      quat.setFromEuler(euler);
      const sx = baseScale * (0.85 + pseudoRand(i * 11.9) * 0.45);
      const sy = baseScale * (0.65 + pseudoRand(i * 12.7) * 0.45);
      const sz = baseScale * (0.85 + pseudoRand(i * 13.3) * 0.45);
      scale.set(sx, sy, sz);
      dummy.compose(pos, quat, scale);
      boulderMesh.setMatrixAt(placed, dummy);

      const v = 0.78 + pseudoRand(i * 14.1) * 0.34;
      col.setRGB(v, v * 0.99, v * 0.96);
      boulderMesh.setColorAt(placed, col);

      if (isInStream && streamBoulders.length < 16 && z > -120 && z < 130) {
        streamBoulders.push(new THREE.Vector4(x, z, Math.max(sx, sz) * 0.95, 1.0));
      }

      placed++;
    }

    boulderMesh.count = placed;
    boulderMesh.instanceMatrix.needsUpdate = true;
    if (boulderMesh.instanceColor) boulderMesh.instanceColor.needsUpdate = true;
    this.scene.add(boulderMesh);

    return streamBoulders;
  }

export function buildRiverbedStones(this: MistyForestScene, riverGranite: PbrTextureSet): void {
    const count = 1300;
    const stoneGeo = this.createSculptedBoulderGeometry();
    const wetStoneMat = new THREE.MeshStandardMaterial({
      map: riverGranite.map,
      normalMap: riverGranite.normalMap,
      normalScale: new THREE.Vector2(1.55, 1.55),
      roughnessMap: riverGranite.roughnessMap,
      roughness: 0.72,
      aoMap: riverGranite.aoMap,
      aoMapIntensity: 0.9
    });
    this.applyWorldMossAndDampness(wetStoneMat, {
      mossAmount: 0.30,
      dampYScale: 1.6,
      wetStreamFactor: 1.0,
      cacheKey: 'misty-riverbed-wet-stones-v3'
    });
    applyWorldSpaceWeathering(wetStoneMat, {
      macroScale: 0.36,
      mossHeight: 0.25,
      mossColor: '#2a5620',
      dampRoughness: 0.14,
      dirtTint: '#2b2722'
    });

    const mesh = new THREE.InstancedMesh(stoneGeo, wetStoneMat, count);
    mesh.name = 'InstancedRiverbedStones';
    mesh.receiveShadow = true;

    const dummy = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();
    const col = new THREE.Color();
    const isl = getRiverIslandCenter();

    let placed = 0;
    for (let i = 0; placed < count && i < count * 3; i++) {
      let x = 0;
      let z = 0;
      if (i < 90) {
        // Wet river pebbles hugging the Rocky Island shoreline
        const ang = (i / 90) * Math.PI * 2 + pseudoRand(i * 2.1) * 0.2;
        const radScale = 0.85 + pseudoRand(i * 4.9) * 0.45;
        x = isl.x + Math.cos(ang) * isl.rx * radScale;
        z = isl.z + Math.sin(ang) * isl.rz * radScale;
      } else {
        z = -130.0 + pseudoRand(i * 1.37 + 5.0) * 284.0;
        const streamX = getStreamCenterX(z);
        const dzIsl = z - isl.z;
        const islWiden = Math.exp(-(dzIsl * dzIsl) / 96.0) * 2.2;
        const isBankEdge = i % 3 !== 0;
        const lat = isBankEdge
          ? (i % 2 === 0 ? -1 : 1) * (2.2 + islWiden + pseudoRand(i * 3.11) * 2.1)
          : (pseudoRand(i * 2.71) - 0.5) * (3.6 + islWiden);
        x = streamX + lat;
        if (z > -8.5 && z < -3.5 && Math.abs(x - getStreamCenterX(-6)) < 5.5) continue;
        if (z > 50.5 && z < 57.5 && Math.abs(x - getStreamCenterX(54.0)) < 6.5) continue;
      }

      const y = getMistyForestHeight(x, z);
      const sx = 0.16 + pseudoRand(i * 4.7) * 0.30;
      const sy = 0.08 + pseudoRand(i * 5.9) * 0.14;
      const sz = 0.16 + pseudoRand(i * 7.1) * 0.30;

      pos.set(x, y + sy * 0.18, z);
      euler.set(
        (pseudoRand(i * 8.3) - 0.5) * 0.28,
        pseudoRand(i * 9.7) * Math.PI * 2,
        (pseudoRand(i * 10.9) - 0.5) * 0.28
      );
      quat.setFromEuler(euler);
      scale.set(sx, sy, sz);
      dummy.compose(pos, quat, scale);
      mesh.setMatrixAt(placed, dummy);

      const tone = 0.60 + pseudoRand(i * 11.7) * 0.42;
      col.setRGB(tone, tone * 0.99, tone * 0.96);
      mesh.setColorAt(placed, col);
      placed++;
    }

    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.scene.add(mesh);
  }

export function buildFootbridge(this: MistyForestScene, timberBeam: PbrTextureSet, stoneMasonry: PbrTextureSet): void {
    const bridgeGroup = new THREE.Group();
    bridgeGroup.name = 'RusticFootbridge';

    const bridgeZ = -6.0;
    const bridgeX = getStreamCenterX(bridgeZ);
    const dxDz = 8.0 * 0.055 * Math.cos(bridgeZ * 0.055);
    const bridgeYaw = Math.atan2(dxDz, 1.0);

    const cosY = Math.cos(bridgeYaw);
    const sinY = Math.sin(bridgeYaw);
    const spanHalf = 5.3;
    const deckWidth = 2.25;
    const archRise = 1.18;

    const leftWX = bridgeX - spanHalf * cosY;
    const leftWZ = bridgeZ + spanHalf * sinY;
    const rightWX = bridgeX + spanHalf * cosY;
    const rightWZ = bridgeZ - spanHalf * sinY;

    const yLeft = getMistyForestHeight(leftWX, leftWZ);
    const yRight = getMistyForestHeight(rightWX, rightWZ);

    const getArchY = (u: number): number => {
      const base = yLeft + (yRight - yLeft) * u;
      return base + Math.sin(u * Math.PI) * archRise + 0.22;
    };

    const timberParts: THREE.BufferGeometry[] = [];
    const stoneParts: THREE.BufferGeometry[] = [];
    const lanternParts: THREE.BufferGeometry[] = [];

    const cedarWarm = new THREE.Color('#e4c6a8');
    const cedarDark = new THREE.Color('#c2a284');
    const cedarAged = new THREE.Color('#d4b698');
    const postWood = new THREE.Color('#b09072');
    const stoneCol = new THREE.Color('#b8beb8');
    const stoneDark = new THREE.Color('#98a29c');

    // 1. Stone abutment piers & detailed multi-tier stone approach steps with flanking cheek curbs
    for (const endIdx of [0, 1]) {
      const endX = endIdx === 0 ? -spanHalf : spanHalf;
      const dirSign = endIdx === 0 ? -1 : 1;
      const bankY = endIdx === 0 ? yLeft : yRight;

      const pier = new THREE.BoxGeometry(1.22, 1.65, deckWidth + 0.62);
      scaleGeometryUvs(pier, 0.35, 0.35);
      pier.translate(endX, bankY - 0.50, 0);
      this.colorizeGeometry(pier, stoneCol);
      stoneParts.push(prepareForMerge(pier, undefined, true));
      pier.dispose();

      // Coping cap slab atop abutment
      const capSlab = new THREE.BoxGeometry(1.30, 0.14, deckWidth + 0.74);
      scaleGeometryUvs(capSlab, 0.35, 0.35);
      capSlab.translate(endX, bankY + 0.24, 0);
      this.colorizeGeometry(capSlab, stoneCol);
      stoneParts.push(prepareForMerge(capSlab, undefined, true));
      capSlab.dispose();

      // 4 low chiseled granite steps descending cleanly onto the embedded woodland stepping-stone trail
      for (let s = 1; s <= 4; s++) {
        const stepDepth = 0.56;
        const stepWidth = deckWidth * (0.94 - s * 0.04);
        const stepX = endX + dirSign * (0.55 + s * 0.54);
        const stepWX = bridgeX + stepX * cosY;
        const stepWZ = bridgeZ - stepX * sinY;
        const terrainY = getMistyForestHeight(stepWX, stepWZ);
        const deckApproachY = bankY + 0.20 - s * 0.11;
        const stepTopY = Math.max(terrainY + 0.04, deckApproachY);

        for (const zHalf of [-0.25, 0.25]) {
          const slabW = stepWidth * 0.49;
          const slab = new THREE.BoxGeometry(stepDepth, 0.22, slabW);
          scaleGeometryUvs(slab, 0.24, 0.24);
          slab.translate(stepX, stepTopY - 0.09, zHalf * stepWidth);
          this.colorizeGeometry(slab, (s + (zHalf > 0 ? 1 : 0)) % 2 === 0 ? stoneCol : stoneDark);
          stoneParts.push(prepareForMerge(slab, undefined, true));
          slab.dispose();
        }
      }
    }

    // 2. Two arched timber stringer beams spanning under the deck
    const beamSegs = 14;
    for (const zOff of [-deckWidth * 0.36, deckWidth * 0.36]) {
      for (let s = 0; s < beamSegs; s++) {
        const u0 = s / beamSegs;
        const u1 = (s + 1) / beamSegs;
        const x0 = -spanHalf + u0 * spanHalf * 2;
        const x1 = -spanHalf + u1 * spanHalf * 2;
        const y0 = getArchY(u0) - 0.14;
        const y1 = getArchY(u1) - 0.14;

        const segLen = Math.hypot(x1 - x0, y1 - y0) + 0.06;
        const segSlope = Math.atan2(y1 - y0, x1 - x0);
        const beam = new THREE.BoxGeometry(segLen, 0.22, 0.18);
        scaleGeometryUvs(beam, 0.6, 0.8);
        beam.rotateZ(segSlope);
        beam.translate((x0 + x1) * 0.5, (y0 + y1) * 0.5, zOff);
        this.colorizeGeometry(beam, postWood);
        timberParts.push(prepareForMerge(beam, undefined, true));
        beam.dispose();
      }
    }

    // 3. Individual weathered deck planks along the arch
    const plankCount = 24;
    for (let p = 0; p < plankCount; p++) {
      const u = (p + 0.5) / plankCount;
      const px = -spanHalf + u * spanHalf * 2;
      const py = getArchY(u);
      const uNext = Math.min(1, u + 0.02);
      const uPrev = Math.max(0, u - 0.02);
      const slope = Math.atan2(getArchY(uNext) - getArchY(uPrev), (uNext - uPrev) * spanHalf * 2);

      const plank = new THREE.BoxGeometry(0.36, 0.09, deckWidth);
      scaleGeometryUvs(plank, 0.4, 1.4);
      plank.rotateZ(slope);
      plank.translate(px, py, 0);
      const plankCol = p % 3 === 0 ? cedarDark : p % 2 === 0 ? cedarWarm : cedarAged;
      this.colorizeGeometry(plank, plankCol);
      timberParts.push(prepareForMerge(plank, undefined, true));
      plank.dispose();
    }

    // 4. Vertical handrail posts, arched handrails & mid-rails
    const postU = [0.05, 0.27, 0.5, 0.73, 0.95];
    const railZ = deckWidth * 0.48;
    const railHeight = 0.92;

    for (const zSide of [-railZ, railZ]) {
      for (let i = 0; i < postU.length; i++) {
        const u = postU[i];
        const px = -spanHalf + u * spanHalf * 2;
        const py = getArchY(u);
        const isEndPost = i === 0 || i === postU.length - 1;
        const h = isEndPost ? railHeight + 0.28 : railHeight;
        const post = new THREE.BoxGeometry(0.14, h, 0.14);
        scaleGeometryUvs(post, 0.35, 1.1);
        post.translate(px, py + h * 0.5 - 0.12, zSide);
        this.colorizeGeometry(post, postWood);
        timberParts.push(prepareForMerge(post, undefined, true));
        post.dispose();
      }

      for (let i = 0; i < postU.length - 1; i++) {
        const u0 = postU[i];
        const u1 = postU[i + 1];
        const x0 = -spanHalf + u0 * spanHalf * 2;
        const x1 = -spanHalf + u1 * spanHalf * 2;
        const y0 = getArchY(u0);
        const y1 = getArchY(u1);

        const segLen = Math.hypot(x1 - x0, y1 - y0) + 0.08;
        const segSlope = Math.atan2(y1 - y0, x1 - x0);

        const topRail = new THREE.BoxGeometry(segLen, 0.10, 0.12);
        scaleGeometryUvs(topRail, 1.4, 0.3);
        topRail.rotateZ(segSlope);
        topRail.translate((x0 + x1) * 0.5, (y0 + y1) * 0.5 + railHeight - 0.12, zSide);
        this.colorizeGeometry(topRail, cedarWarm);
        timberParts.push(prepareForMerge(topRail, undefined, true));
        topRail.dispose();

        const midRail = new THREE.BoxGeometry(segLen, 0.065, 0.08);
        scaleGeometryUvs(midRail, 1.4, 0.25);
        midRail.rotateZ(segSlope);
        midRail.translate((x0 + x1) * 0.5, (y0 + y1) * 0.5 + railHeight * 0.45, zSide);
        this.colorizeGeometry(midRail, cedarAged);
        timberParts.push(prepareForMerge(midRail, undefined, true));
        midRail.dispose();
      }
    }

    // 5. Twin warm amber lanterns illuminating both ends & sides of the wooden footbridge
    for (const u of [postU[0], postU[postU.length - 1]]) {
      const px = -spanHalf + u * spanHalf * 2;
      const py = getArchY(u) + railHeight + 0.28;
      for (const sideSign of [-1, 1]) {
        const lz = sideSign * railZ;
        const glass = new THREE.BoxGeometry(0.22, 0.28, 0.22);
        glass.translate(px, py, lz);
        lanternParts.push(prepareForMerge(glass));
        glass.dispose();

        const cap = new THREE.ConeGeometry(0.20, 0.14, 4);
        cap.rotateY(Math.PI / 4);
        cap.translate(px, py + 0.19, lz);
        this.colorizeGeometry(cap, postWood);
        timberParts.push(prepareForMerge(cap, undefined, true));
        cap.dispose();
      }

      const lanternLight = new THREE.PointLight('#ffbe6a', 2.4, 12.0, 1.7);
      lanternLight.position.set(px, py + 0.05, 0);
      bridgeGroup.add(lanternLight);
      this.lanternPointLights.push(lanternLight);
    }

    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneMasonry.map,
      normalMap: stoneMasonry.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: stoneMasonry.roughnessMap,
      roughness: 1.0,
      aoMap: stoneMasonry.aoMap,
      aoMapIntensity: 0.9,
      vertexColors: true
    });
    this.applyWorldMossAndDampness(stoneMat, {
      mossAmount: 0.82,
      dampYScale: 0.9,
      wetStreamFactor: 0.88,
      cacheKey: 'misty-bridge-stone-pbr-v3'
    });
    applyWorldSpaceWeathering(stoneMat, {
      macroScale: 0.30,
      mossHeight: 0.6,
      mossColor: '#2d5c22',
      dampRoughness: 0.22,
      dirtTint: '#3a3228'
    });

    const stoneGeo = mergeGeometries(stoneParts, false)!;
    stoneParts.forEach((g) => g.dispose());
    const stoneMesh = new THREE.Mesh(stoneGeo, stoneMat);
    stoneMesh.name = 'BridgeStoneAbutments';
    stoneMesh.castShadow = true;
    stoneMesh.receiveShadow = true;
    bridgeGroup.add(stoneMesh);

    const timberMat = new THREE.MeshStandardMaterial({
      map: timberBeam.map,
      normalMap: timberBeam.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: timberBeam.roughnessMap,
      roughness: 1.0,
      aoMap: timberBeam.aoMap,
      aoMapIntensity: 0.88,
      vertexColors: true
    });
    this.applyWorldMossAndDampness(timberMat, {
      mossAmount: 0.34,
      dampYScale: 0.08,
      wetStreamFactor: 0.22,
      cacheKey: 'misty-bridge-timber-pbr-v4'
    });
    applyWorldSpaceWeathering(timberMat, {
      macroScale: 0.32,
      mossHeight: 1.0,
      mossColor: '#316a24',
      dampRoughness: 0.42,
      dirtTint: '#382c20'
    });

    const timberGeo = mergeGeometries(timberParts, false)!;
    timberParts.forEach((g) => g.dispose());
    const timberMesh = new THREE.Mesh(timberGeo, timberMat);
    timberMesh.name = 'BridgeTimber';
    timberMesh.castShadow = true;
    timberMesh.receiveShadow = true;
    bridgeGroup.add(timberMesh);

    const lanternGeo = mergeGeometries(lanternParts, false)!;
    lanternParts.forEach((g) => g.dispose());
    const lanternMesh = new THREE.Mesh(
      lanternGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffe4a8,
        emissive: 0xffaa3c,
        emissiveIntensity: 2.45,
        roughness: 0.25
      })
    );
    lanternMesh.name = 'BridgeLanterns';
    bridgeGroup.add(lanternMesh);

    bridgeGroup.position.set(bridgeX, 0, bridgeZ);
    bridgeGroup.rotation.y = bridgeYaw;
    this.scene.add(bridgeGroup);
  }

export function buildDownstreamViewingBridge(this: MistyForestScene, stoneMasonry: PbrTextureSet, timberBeam: PbrTextureSet): void {
    const bridgeGroup = new THREE.Group();
    bridgeGroup.name = 'DownstreamMossyStoneBridge';

    const bridgeZ = 54.0;
    const bridgeX = getStreamCenterX(bridgeZ);
    const dxDz = 8.0 * 0.055 * Math.cos(bridgeZ * 0.055);
    const bridgeYaw = Math.atan2(dxDz, 1.0);

    const cosY = Math.cos(bridgeYaw);
    const sinY = Math.sin(bridgeYaw);
    const spanHalf = 6.1;
    const deckWidth = 2.65;
    const archRise = 1.28;

    const leftWX = bridgeX - spanHalf * cosY;
    const leftWZ = bridgeZ + spanHalf * sinY;
    const rightWX = bridgeX + spanHalf * cosY;
    const rightWZ = bridgeZ - spanHalf * sinY;
    const yLeft = getMistyForestHeight(leftWX, leftWZ);
    const yRight = getMistyForestHeight(rightWX, rightWZ);

    const getArchY = (u: number): number => {
      const base = yLeft + (yRight - yLeft) * u;
      return base + Math.sin(u * Math.PI) * archRise + 0.26;
    };

    const stoneParts: THREE.BufferGeometry[] = [];
    const cedarParts: THREE.BufferGeometry[] = [];
    const lanternParts: THREE.BufferGeometry[] = [];

    const stoneLight = new THREE.Color('#c0c6bf');
    const stoneDark = new THREE.Color('#97a19a');
    const cedarDark = new THREE.Color('#6a482f');

    // 1. Heavy stone abutment piers & 5-step chiseled granite approaches
    for (const endIdx of [0, 1]) {
      const endX = endIdx === 0 ? -spanHalf : spanHalf;
      const dirSign = endIdx === 0 ? -1 : 1;
      const bankY = endIdx === 0 ? yLeft : yRight;

      const pier = new THREE.BoxGeometry(1.45, 1.85, deckWidth + 0.72);
      scaleGeometryUvs(pier, 0.35, 0.35);
      pier.translate(endX, bankY - 0.55, 0);
      this.colorizeGeometry(pier, stoneLight);
      stoneParts.push(prepareForMerge(pier, undefined, true));
      pier.dispose();

      const capSlab = new THREE.BoxGeometry(1.56, 0.16, deckWidth + 0.86);
      scaleGeometryUvs(capSlab, 0.35, 0.35);
      capSlab.translate(endX, bankY + 0.28, 0);
      this.colorizeGeometry(capSlab, stoneLight);
      stoneParts.push(prepareForMerge(capSlab, undefined, true));
      capSlab.dispose();

      for (let s = 1; s <= 5; s++) {
        const stepX = endX + dirSign * (0.62 + s * 0.58);
        const stepWX = bridgeX + stepX * cosY;
        const stepWZ = bridgeZ - stepX * sinY;
        const terrainY = getMistyForestHeight(stepWX, stepWZ);
        const stepTopY = Math.max(terrainY + 0.08, bankY + 0.24 - s * 0.11);
        const stepW = deckWidth * (0.96 - s * 0.03);
        const stepGeo = new THREE.BoxGeometry(0.60, 0.26, stepW);
        scaleGeometryUvs(stepGeo, 0.26, 0.26);
        stepGeo.translate(stepX, stepTopY - 0.08, 0);
        this.colorizeGeometry(stepGeo, s % 2 === 0 ? stoneLight : stoneDark);
        stoneParts.push(prepareForMerge(stepGeo, undefined, true));
        stepGeo.dispose();
      }
    }

    // 2. Arched stone masonry barrel deck & chiseled stone parapet walls + coping
    const segs = 18;
    for (let s = 0; s < segs; s++) {
      const u0 = s / segs;
      const u1 = (s + 1) / segs;
      const um = (u0 + u1) * 0.5;
      const x0 = -spanHalf + u0 * spanHalf * 2;
      const x1 = -spanHalf + u1 * spanHalf * 2;
      const y0 = getArchY(u0);
      const y1 = getArchY(u1);
      const xm = (x0 + x1) * 0.5;
      const ym = (y0 + y1) * 0.5;
      const segLen = Math.hypot(x1 - x0, y1 - y0) + 0.08;
      const slope = Math.atan2(y1 - y0, x1 - x0);

      const archSlab = new THREE.BoxGeometry(segLen, 0.34, deckWidth);
      scaleGeometryUvs(archSlab, 0.36, 0.36);
      archSlab.rotateZ(slope);
      archSlab.translate(xm, ym - 0.14, 0);
      this.colorizeGeometry(archSlab, s % 2 === 0 ? stoneLight : stoneDark);
      stoneParts.push(prepareForMerge(archSlab, undefined, true));
      archSlab.dispose();

      // Low carved mossy stone parapet walls with coping stones on both flanks
      for (const zSide of [-deckWidth * 0.45, deckWidth * 0.45]) {
        const para = new THREE.BoxGeometry(segLen, 0.68, 0.26);
        scaleGeometryUvs(para, 0.30, 0.24);
        para.rotateZ(slope);
        para.translate(xm, ym + 0.34, zSide);
        this.colorizeGeometry(para, stoneDark);
        stoneParts.push(prepareForMerge(para, undefined, true));
        para.dispose();

        const cope = new THREE.BoxGeometry(segLen * 1.03, 0.11, 0.34);
        scaleGeometryUvs(cope, 0.32, 0.18);
        cope.rotateZ(slope);
        cope.translate(xm, ym + 0.72, zSide);
        this.colorizeGeometry(cope, stoneLight);
        stoneParts.push(prepareForMerge(cope, undefined, true));
        cope.dispose();
      }

      // Mid-span viewing bench alcove & stone baluster piers
      if (Math.abs(um - 0.5) < 0.04) {
        const bench = new THREE.BoxGeometry(1.35, 0.12, 0.46);
        scaleGeometryUvs(bench, 0.32, 0.20);
        bench.translate(xm, ym + 0.44, -deckWidth * 0.28);
        this.colorizeGeometry(bench, stoneLight);
        stoneParts.push(prepareForMerge(bench, undefined, true));
        bench.dispose();
      }
    }

    // 3. Twin Mossy Stone Tōrō Bridge-Head Lanterns at approaches
    for (const u of [0.06, 0.94]) {
      const px = -spanHalf + u * spanHalf * 2;
      const py = getArchY(u) + 0.76;
      const pz = deckWidth * 0.45;

      const ped = new THREE.CylinderGeometry(0.24, 0.30, 0.36, 6);
      scaleGeometryUvs(ped, 0.25, 0.25);
      ped.translate(px, py + 0.14, pz);
      this.colorizeGeometry(ped, stoneDark);
      stoneParts.push(prepareForMerge(ped, undefined, true));
      ped.dispose();

      const box = new THREE.BoxGeometry(0.20, 0.24, 0.20);
      box.translate(px, py + 0.42, pz);
      lanternParts.push(prepareForMerge(box));
      box.dispose();

      const kasa = new THREE.ConeGeometry(0.42, 0.24, 6);
      scaleGeometryUvs(kasa, 0.28, 0.28);
      kasa.translate(px, py + 0.64, pz);
      this.colorizeGeometry(kasa, cedarDark);
      cedarParts.push(prepareForMerge(kasa, undefined, true));
      kasa.dispose();

      const lanternLight = new THREE.PointLight('#ffb864', 1.15, 8.5, 2.0);
      lanternLight.position.set(px, py + 0.42, pz);
      bridgeGroup.add(lanternLight);
    }

    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneMasonry.map,
      normalMap: stoneMasonry.normalMap,
      normalScale: new THREE.Vector2(1.5, 1.5),
      roughnessMap: stoneMasonry.roughnessMap,
      roughness: 1.0,
      aoMap: stoneMasonry.aoMap,
      aoMapIntensity: 0.92,
      vertexColors: true
    });
    this.applyWorldMossAndDampness(stoneMat, {
      mossAmount: 0.76,
      dampYScale: 0.95,
      wetStreamFactor: 0.9,
      cacheKey: 'misty-stone-viewing-bridge-pbr-v1'
    });
    applyWorldSpaceWeathering(stoneMat, {
      macroScale: 0.30,
      mossHeight: 0.75,
      mossColor: '#2d5e22',
      dampRoughness: 0.24,
      dirtTint: '#3a3228'
    });

    const stoneMesh = new THREE.Mesh(mergeGeometries(stoneParts, false)!, stoneMat);
    stoneMesh.name = 'DownstreamBridgeStonework';
    stoneMesh.castShadow = true;
    stoneMesh.receiveShadow = true;
    stoneParts.forEach((g) => g.dispose());
    bridgeGroup.add(stoneMesh);

    const cedarMat = new THREE.MeshStandardMaterial({
      map: timberBeam.map,
      normalMap: timberBeam.normalMap,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughnessMap: timberBeam.roughnessMap,
      roughness: 0.9,
      aoMap: timberBeam.aoMap,
      vertexColors: true
    });
    const cedarMesh = new THREE.Mesh(mergeGeometries(cedarParts, false)!, cedarMat);
    cedarMesh.name = 'DownstreamBridgeLanternCaps';
    cedarMesh.castShadow = true;
    cedarParts.forEach((g) => g.dispose());
    bridgeGroup.add(cedarMesh);

    const lanternMesh = new THREE.Mesh(
      mergeGeometries(lanternParts, false)!,
      new THREE.MeshStandardMaterial({
        color: 0xffd28a,
        emissive: 0xffa73b,
        emissiveIntensity: 1.8,
        roughness: 0.35
      })
    );
    lanternMesh.name = 'DownstreamBridgeLanterns';
    lanternParts.forEach((g) => g.dispose());
    bridgeGroup.add(lanternMesh);

    bridgeGroup.position.set(bridgeX, 0, bridgeZ);
    bridgeGroup.rotation.y = bridgeYaw;
    this.scene.add(bridgeGroup);
  }
