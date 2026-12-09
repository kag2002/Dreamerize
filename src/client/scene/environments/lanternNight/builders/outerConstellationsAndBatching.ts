import * as THREE from 'three';
import {
  createHangingLanternMaterial,
  createHoaDangMaterial,
  createSkyLanternMaterial
} from '../../../shaders/lanternNightShader';
import {
  createRibbedLanternShellGeometry,
  createSculptedRockGeometry,
  mergeNormalized
} from '../../vietnam/vietnamGeometryHelpers';
import {
  LanternNightScene,
  createHoaDangGeometry,
  createSkyLanternGeometry,
  mulberry32
} from '../LanternNightScene';

export function buildDeepZenithSilkConstellation(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(84642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 18.0 + rng() * 78.0;
      const x = Math.cos(ang) * rad;
      const z = 4.0 + Math.sin(ang) * rad;
      const y = 62.0 + rng() * 46.0;
      const scale = 0.96 + rng() * 0.74;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.48 + rng() * 0.52;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.58;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeDeepZenithSilk84 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.deepZenithSilkConstReflMat = mat;
      } else {
        this.deepZenithSilkConstMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'DeepZenithSilkConstellationRefls' : 'DeepZenithSilkConstellation';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeDeepZenithSilk84(true));
    this.scene.add(makeDeepZenithSilk84(false));
    baseGeo.dispose();
  }

export function buildOuterCardinalMirrorBellBuoys(this: LanternNightScene): void {
    const root = new THREE.Group();
    root.name = 'OuterCardinalMirrorBellBuoys';

    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x0b0806,
      roughness: 0.84,
      metalness: 0.14
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x1a1008,
      roughness: 0.62,
      metalness: 0.28
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffbe50
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98424,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const floatGeo = new THREE.CylinderGeometry(0.95, 1.15, 0.34, 8);
    const mastGeo = new THREE.CylinderGeometry(0.08, 0.11, 2.2, 6);
    const lanternGeo = new THREE.CylinderGeometry(0.24, 0.19, 0.54, 8);
    const capGeo = new THREE.ConeGeometry(0.42, 0.32, 8);

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const bx = Math.cos(ang) * 62.0;
      const bz = 5.0 + Math.sin(ang) * 62.0;

      const buoy = new THREE.Group();
      buoy.position.set(bx, 0.02, bz);

      const base = new THREE.Mesh(floatGeo, woodMat);
      base.position.y = 0.16;
      buoy.add(base);

      const mast = new THREE.Mesh(mastGeo, trimMat);
      mast.position.y = 1.32;
      buoy.add(mast);

      const lantern = new THREE.Mesh(lanternGeo, glowMat);
      lantern.position.y = 2.52;
      buoy.add(lantern);

      const cap = new THREE.Mesh(capGeo, woodMat);
      cap.position.y = 2.94;
      buoy.add(cap);

      const refl = new THREE.Mesh(lanternGeo, reflGlowMat);
      refl.position.y = -2.52;
      refl.scale.set(1.2, 1.75, 1.2);
      buoy.add(refl);

      root.add(buoy);
      this.outerMirrorBellBuoys.push({ group: buoy, phase: i * 0.85 });
    }

    this.scene.add(root);
  }

export function buildOuterRingLotusConstellation(this: LanternNightScene): void {
    const count = 36;
    const rng = mulberry32(85362026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.12;
      const rad = 58.0 + rng() * 12.0;
      const x = Math.cos(ang) * rad;
      const z = 5.0 + Math.sin(ang) * rad;
      const scale = 0.88 + rng() * 0.44;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.14 + rng() * 0.16;
      paramsArr[i * 4 + 2] = 0.32 + rng() * 0.34;
      paramsArr[i * 4 + 3] = 0.66 + rng() * 0.48;
    }

    const identity = new THREE.Matrix4();
    const makeOuterLotusConst85 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.outerRingLotusConstReflMat = mat;
      } else {
        this.outerRingLotusConstMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'OuterRingLotusConstellationRefls' : 'OuterRingLotusConstellation';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeOuterLotusConst85(true));
    this.scene.add(makeOuterLotusConst85(false));
    baseGeo.dispose();
  }

export function buildMidHorizonAmberCascade(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(85642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.1;
      const rad = 52.0 + rng() * 40.0;
      const x = Math.cos(ang) * rad;
      const z = 5.0 + Math.sin(ang) * rad;
      const y = 18.0 + rng() * 36.0;
      const scale = 0.88 + rng() * 0.66;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.39 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.45 + rng() * 0.48;
      paramsArr[i * 4 + 3] = 0.66 + rng() * 0.56;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeMidHorizonCascade85 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.midHorizonAmberCascadeReflMat = mat;
      } else {
        this.midHorizonAmberCascadeMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidHorizonAmberCascadeRefls' : 'MidHorizonAmberCascade';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeMidHorizonCascade85(true));
    this.scene.add(makeMidHorizonCascade85(false));
    baseGeo.dispose();
  }

export function buildUpperCelestialGoldArchLanterns(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(86642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const archIdx = i % 2;
      const t = Math.floor(i / 2) / (count / 2 - 1);
      const span = -86.0 + t * 172.0;
      const archLift = Math.sin(t * Math.PI) * 38.0;
      const jitter = (rng() - 0.5) * 14.0;
      const x = archIdx === 0 ? span : jitter;
      const z = 5.0 + (archIdx === 0 ? jitter : span);
      const y = 42.0 + archLift + rng() * 14.0;
      const scale = 0.94 + rng() * 0.72;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.48 + rng() * 0.52;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.58;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeUpperCelestialArch86 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.upperCelestialArchReflMat = mat;
      } else {
        this.upperCelestialArchMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'UpperCelestialGoldArchLanternRefls' : 'UpperCelestialGoldArchLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeUpperCelestialArch86(true));
    this.scene.add(makeUpperCelestialArch86(false));
    baseGeo.dispose();
  }

export function buildShorelineConnectivityAndBays(this: LanternNightScene): void {
    const mats = this.sharedMats!;
    const rng = mulberry32(6062026);

    const timberGeos: THREE.BufferGeometry[] = [];
    const deckGeos: THREE.BufferGeometry[] = [];
    const stoneGeos: THREE.BufferGeometry[] = [];
    const rockGeos: THREE.BufferGeometry[] = [];
    const brassGeos: THREE.BufferGeometry[] = [];
    const reedGeos: THREE.BufferGeometry[] = [];
    const padGeos: THREE.BufferGeometry[] = [];
    const lanternAnchors: Array<{ x: number; y: number; z: number; scale: number; tint: number }> = [];

    const pushTransformed = (
      target: THREE.BufferGeometry[],
      src: THREE.BufferGeometry,
      px: number,
      py: number,
      pz: number,
      ry = 0,
      rx = 0,
      rz = 0,
      sx = 1,
      sy = 1,
      sz = 1
    ): void => {
      const g = src.clone();
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
      m.compose(new THREE.Vector3(px, py, pz), q, new THREE.Vector3(sx, sy, sz));
      g.applyMatrix4(m);
      target.push(g);
    };

    // 1. Grounded Timber Boardwalks & Curved Stepping-Stone Causeways
    const plankUnit = new THREE.BoxGeometry(1.75, 0.12, 0.56);
    const stringerUnit = new THREE.BoxGeometry(0.18, 0.20, 1.0);
    const pilingUnit = new THREE.CylinderGeometry(0.09, 0.12, 1.9, 6);
    const collarUnit = new THREE.CylinderGeometry(0.20, 0.26, 0.36, 7);
    const postUnit = new THREE.CylinderGeometry(0.06, 0.075, 1.05, 6);
    const railUnit = new THREE.BoxGeometry(0.07, 0.06, 1.0);
    const stepStoneUnit = new THREE.CylinderGeometry(0.66, 0.78, 0.24, 7);
    const lanternPedUnit = new THREE.CylinderGeometry(0.14, 0.20, 0.85, 6);
    const lanternCapUnit = new THREE.ConeGeometry(0.28, 0.20, 6);

    const addBoardwalkSpan = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      archHeight = 0.0,
      curveBulge = 0.0,
      withLanterns = true
    ): void => {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < 1.0) return;
      const dirX = dx / len;
      const dirZ = dz / len;
      const perpX = -dirZ;
      const perpZ = dirX;
      const yaw = Math.atan2(dx, dz);

      const plankStep = 0.68;
      const steps = Math.max(4, Math.round(len / plankStep));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const arcOff = Math.sin(t * Math.PI) * curveBulge;
        const px = x0 + dx * t + perpX * arcOff;
        const pz = z0 + dz * t + perpZ * arcOff;
        const py = 0.42 + Math.sin(t * Math.PI) * archHeight;

        const nextT = Math.min(1, t + 1 / steps);
        const prevT = Math.max(0, t - 1 / steps);
        const tangentBulge = Math.cos(t * Math.PI) * Math.PI * curveBulge / len;
        const localYaw = yaw + Math.atan(tangentBulge);
        const dySlope = (Math.sin(nextT * Math.PI) - Math.sin(prevT * Math.PI)) * archHeight;
        const pitch = -Math.atan2(dySlope, (nextT - prevT) * len);

        pushTransformed(deckGeos, plankUnit, px, py, pz, localYaw, pitch, 0);

        if (i % 4 === 0 || i === steps) {
          for (const side of [-0.78, 0.78]) {
            const ox = px + Math.cos(localYaw) * side;
            const oz = pz - Math.sin(localYaw) * side;
            pushTransformed(timberGeos, pilingUnit, ox, py - 0.95, oz, localYaw);
            pushTransformed(stoneGeos, collarUnit, ox, 0.04, oz, localYaw);
            pushTransformed(timberGeos, postUnit, ox, py + 0.50, oz, localYaw);
          }
          if (withLanterns && i > 0 && i < steps && i % 8 === 0) {
            const side = (i / 8) % 2 === 0 ? -0.82 : 0.82;
            const lx = px + Math.cos(localYaw) * side;
            const lz = pz - Math.sin(localYaw) * side;
            lanternAnchors.push({ x: lx, y: py + 1.18, z: lz, scale: 0.42, tint: (i / 8) % 2 });
          }
        }
      }

      // Continuous side stringers & top handrails
      const segLen = Math.hypot(dx, dz) / 6;
      for (let s = 0; s < 6; s++) {
        const tA = s / 6;
        const tB = (s + 1) / 6;
        const tM = (tA + tB) * 0.5;
        const pAx = x0 + dx * tA + perpX * Math.sin(tA * Math.PI) * curveBulge;
        const pAz = z0 + dz * tA + perpZ * Math.sin(tA * Math.PI) * curveBulge;
        const pBx = x0 + dx * tB + perpX * Math.sin(tB * Math.PI) * curveBulge;
        const pBz = z0 + dz * tB + perpZ * Math.sin(tB * Math.PI) * curveBulge;
        const yA = 0.42 + Math.sin(tA * Math.PI) * archHeight;
        const yB = 0.42 + Math.sin(tB * Math.PI) * archHeight;
        const mx = (pAx + pBx) * 0.5;
        const mz = (pAz + pBz) * 0.5;
        const my = (yA + yB) * 0.5;
        const sYaw = Math.atan2(pBx - pAx, pBz - pAz);
        const sPitch = -Math.atan2(yB - yA, Math.hypot(pBx - pAx, pBz - pAz));
        const actualLen = Math.hypot(pBx - pAx, yB - yA, pBz - pAz);

        for (const side of [-0.78, 0.78]) {
          const ox = mx + Math.cos(sYaw) * side;
          const oz = mz - Math.sin(sYaw) * side;
          pushTransformed(timberGeos, stringerUnit, ox, my - 0.14, oz, sYaw, sPitch, 0, 1, 1, actualLen);
          pushTransformed(timberGeos, railUnit, ox, my + 0.92, oz, sYaw, sPitch, 0, 1, 1, actualLen);
        }
        void segLen;
      }
    };

    const addSteppingCauseway = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      curveBulge = 0.0
    ): void => {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const perpX = -dz / len;
      const perpZ = dx / len;
      const count = Math.max(5, Math.round(len / 1.75));
      for (let i = 1; i < count; i++) {
        const t = i / count;
        const arc = Math.sin(t * Math.PI) * curveBulge;
        const sx = x0 + dx * t + perpX * arc;
        const sz = z0 + dz * t + perpZ * arc;
        pushTransformed(
          stoneGeos,
          stepStoneUnit,
          sx,
          -0.01,
          sz,
          i * 0.65,
          0,
          0,
          0.95 + (i % 3) * 0.12,
          1,
          0.88 + ((i + 1) % 2) * 0.16
        );
        if (i % 3 === 1) {
          const side = i % 6 === 1 ? -1.2 : 1.2;
          const lx = sx + perpX * side;
          const lz = sz + perpZ * side;
          pushTransformed(stoneGeos, lanternPedUnit, lx, 0.22, lz);
          pushTransformed(brassGeos, lanternCapUnit, lx, 0.98, lz);
          lanternAnchors.push({ x: lx, y: 0.76, z: lz, scale: 0.34, tint: i % 2 });
        }
      }
    };

    // Connect NW Torii (-56,-52) <-> Willow Islet (-48,-34) <-> Quiet Lotus Shrine (-46,-12) <-> Pavilion (-36,-18)
    addBoardwalkSpan(-38.5, -19.5, -45.5, -13.5, 0.35, 1.4);
    addBoardwalkSpan(-46.5, -14.5, -48.0, -32.0, 0.45, -1.8);
    addBoardwalkSpan(-49.0, -36.5, -55.0, -49.5, 0.40, 1.2);
    addSteppingCauseway(-58.0, -54.5, -78.0, -68.0, 2.5);

    // Connect NE Torii (+56,-52) <-> Willow Islet (+46,-38) <-> WaterArchwayGate (+28,-22) <-> BellShrine (+34,-6) <-> BambooArch (+20,-10) <-> LotusAltar (+14,-4)
    addBoardwalkSpan(15.5, -5.2, 19.2, -9.2, 0.25, 0.8);
    addBoardwalkSpan(21.4, -10.8, 26.8, -20.5, 0.55, -1.5);
    addBoardwalkSpan(21.5, -9.5, 32.2, -6.5, 0.35, 1.1);
    addBoardwalkSpan(29.8, -20.2, 33.6, -8.2, 0.45, 1.4);
    addBoardwalkSpan(30.2, -23.8, 44.5, -36.5, 0.55, -1.8);
    addBoardwalkSpan(47.2, -39.8, 54.8, -49.8, 0.40, 1.2);
    addSteppingCauseway(58.0, -54.5, 78.0, -68.0, -2.5);

    // Connect SW & SE bays: WorkshopRaft (-19,18) / TeaHouse (-19..+19) outward to SW/SE Torii & E/W Viewing Pavilions
    addBoardwalkSpan(-22.0, 18.0, -41.0, 29.0, 0.45, 2.2);
    addSteppingCauseway(-43.0, 31.5, -55.0, 61.5, -3.2);
    addSteppingCauseway(-22.5, 16.5, -69.0, 9.0, -3.5);

    addBoardwalkSpan(22.0, 18.0, 41.0, 29.0, 0.45, -2.2);
    addSteppingCauseway(43.0, 31.5, 55.0, 61.5, 3.2);
    addSteppingCauseway(22.5, 16.5, 69.0, 9.0, 3.5);

    // 2. 8 Rocky Coastal Promontories breaking the circular shoreline silhouette into organic coves
    const promontoryAngles = [0.28, 0.92, 2.22, 2.86, 3.48, 4.10, 5.32, 5.96];
    for (let pi = 0; pi < promontoryAngles.length; pi++) {
      const ang = promontoryAngles[pi];
      const baseR = 92.0 - (pi % 2) * 5.5;
      const px = Math.cos(ang) * baseR;
      const pz = Math.sin(ang) * baseR;
      const rockClusterCount = 7;
      for (let ri = 0; ri < rockClusterCount; ri++) {
        const subAng = ang + (rng() - 0.5) * 0.24;
        const subR = baseR - ri * 1.45 + (rng() - 0.5) * 3.0;
        const rx = Math.cos(subAng) * subR;
        const rz = Math.sin(subAng) * subR;
        const sx = 1.6 + rng() * 2.2;
        const sy = 0.75 + rng() * 1.35;
        const sz = 1.5 + rng() * 2.1;
        const rGeo = createSculptedRockGeometry(9100 + pi * 37 + ri, sx, sy, sz, 1);
        rGeo.translate(rx, sy * 0.16 - 0.15, rz);
        rockGeos.push(rGeo);
      }
    }

    // 3. 12 Bay Lotus & Reed Islets in SW, SE, NW, NE bays
    const bayIslets: Array<[number, number]> = [
      [-42, 30], [-60, 14], [-34, 44],
      [42, 30], [60, 14], [34, 44],
      [-66, -20], [66, -20], [-38, -60],
      [38, -60], [-72, -38], [72, -38]
    ];
    const stalkUnit = new THREE.CylinderGeometry(0.022, 0.04, 1.95, 4);
    const padUnit = new THREE.CircleGeometry(0.62, 8, 0.22, Math.PI * 1.86);
    padUnit.rotateX(-Math.PI / 2);

    for (let bi = 0; bi < bayIslets.length; bi++) {
      const [bx, bz] = bayIslets[bi];
      const mound = createSculptedRockGeometry(7200 + bi * 19, 2.6 + rng() * 1.1, 0.55 + rng() * 0.35, 2.4 + rng() * 1.1, 1);
      mound.translate(bx, 0.06, bz);
      rockGeos.push(mound);

      for (let si = 0; si < 10; si++) {
        const ang = (si / 10) * Math.PI * 2 + bi;
        const r = 1.1 + rng() * 1.7;
        const sx = bx + Math.cos(ang) * r;
        const sz = bz + Math.sin(ang) * r;
        const hScale = 0.72 + rng() * 0.45;
        pushTransformed(reedGeos, stalkUnit, sx, 0.7 * hScale, sz, 0, Math.sin(ang) * 0.14, Math.cos(ang) * 0.15, 1, hScale, 1);

        if (si % 2 === 0) {
          pushTransformed(
            padGeos,
            padUnit,
            bx + Math.cos(ang) * (r + 1.25),
            0.015,
            bz + Math.sin(ang) * (r + 1.25),
            ang + bi,
            0,
            0,
            0.8 + rng() * 0.4,
            1,
            0.8 + rng() * 0.4
          );
        }
      }
      if (bi % 2 === 0) {
        pushTransformed(stoneGeos, lanternPedUnit, bx, 0.48, bz);
        pushTransformed(brassGeos, lanternCapUnit, bx, 1.25, bz);
        lanternAnchors.push({ x: bx, y: 1.02, z: bz, scale: 0.36, tint: bi % 2 });
      }
    }

    // 4. 10 Moored Wooden Lantern Sampan Skiffs with Bow Lanterns
    const skiffSpots: Array<[number, number, number]> = [
      [-51.5, -47.0, 0.72],
      [51.5, -47.0, -0.72],
      [35.8, -1.5, 0.35],
      [25.2, -18.5, -0.45],
      [-39.5, -14.2, 0.92],
      [-39.0, 27.5, -0.58],
      [39.0, 27.5, 0.58],
      [-57.0, 16.5, 1.12],
      [57.0, 16.5, -1.12],
      [-51.0, 59.0, 0.64]
    ];
    const skiffHull = new THREE.CylinderGeometry(0.68, 0.38, 5.2, 8, 1, false, 0, Math.PI);
    skiffHull.rotateZ(Math.PI / 2);
    skiffHull.rotateX(Math.PI);
    const skiffCanopy = new THREE.CylinderGeometry(0.60, 0.60, 1.9, 8, 1, true, -Math.PI * 0.5, Math.PI);
    skiffCanopy.rotateZ(Math.PI / 2);
    const skiffProw = new THREE.ConeGeometry(0.20, 0.95, 6);
    const skiffPole = new THREE.CylinderGeometry(0.025, 0.03, 1.35, 5);

    for (let si = 0; si < skiffSpots.length; si++) {
      const [sx, sz, syaw] = skiffSpots[si];
      pushTransformed(timberGeos, skiffHull, sx, 0.24, sz, syaw);
      pushTransformed(deckGeos, skiffCanopy, sx - Math.cos(syaw) * 0.3, 0.42, sz + Math.sin(syaw) * 0.3, syaw);
      pushTransformed(timberGeos, skiffProw, sx + Math.cos(syaw) * 2.8, 0.52, sz - Math.sin(syaw) * 2.8, syaw, 0, -0.95);
      const bowX = sx + Math.cos(syaw) * 2.45;
      const bowZ = sz - Math.sin(syaw) * 2.45;
      pushTransformed(timberGeos, skiffPole, bowX, 0.92, bowZ, syaw, 0, -0.22);
      lanternAnchors.push({ x: bowX + Math.cos(syaw) * 0.18, y: 1.48, z: bowZ - Math.sin(syaw) * 0.18, scale: 0.44, tint: si % 2 });
    }

    // Build ShorelineConnectivityPiers group
    const connGroup = new THREE.Group();
    connGroup.name = 'ShorelineConnectivityPiers';
    if (deckGeos.length) connGroup.add(new THREE.Mesh(mergeNormalized(deckGeos), mats.wetPierWood));
    if (timberGeos.length) connGroup.add(new THREE.Mesh(mergeNormalized(timberGeos), mats.carvedTimber));
    if (stoneGeos.length) connGroup.add(new THREE.Mesh(mergeNormalized(stoneGeos), mats.stoneMasonry));
    if (rockGeos.length) connGroup.add(new THREE.Mesh(mergeNormalized(rockGeos), mats.mossyRock));
    if (brassGeos.length) connGroup.add(new THREE.Mesh(mergeNormalized(brassGeos), mats.burnishedBrass));
    if (reedGeos.length) {
      const reedMat = new THREE.MeshStandardMaterial({ color: '#0c1610', roughness: 0.94 });
      connGroup.add(new THREE.Mesh(mergeNormalized(reedGeos), reedMat));
    }
    if (padGeos.length) {
      const lilyMat = new THREE.MeshStandardMaterial({ color: '#0e2217', roughness: 0.88, side: THREE.DoubleSide });
      connGroup.add(new THREE.Mesh(mergeNormalized(padGeos), lilyMat));
    }
    this.scene.add(connGroup);

    // Disposables cleanup for temp unit geometries
    plankUnit.dispose();
    stringerUnit.dispose();
    pilingUnit.dispose();
    collarUnit.dispose();
    postUnit.dispose();
    railUnit.dispose();
    stepStoneUnit.dispose();
    lanternPedUnit.dispose();
    lanternCapUnit.dispose();
    stalkUnit.dispose();
    padUnit.dispose();
    skiffHull.dispose();
    skiffCanopy.dispose();
    skiffProw.dispose();
    skiffPole.dispose();

    // 5. Instanced Boardwalk & Skiff Bow Lanterns + Reflections (2 draw calls total!)
    if (lanternAnchors.length > 0) {
      const lCount = lanternAnchors.length;
      const baseGeo = createRibbedLanternShellGeometry(0.32, 0.68, 8, 5, 'garlic');
      const aAnchorArr = new Float32Array(lCount * 4);
      const aSizeTintArr = new Float32Array(lCount * 2);
      for (let i = 0; i < lCount; i++) {
        const a = lanternAnchors[i];
        aAnchorArr[i * 4 + 0] = a.x;
        aAnchorArr[i * 4 + 1] = a.y;
        aAnchorArr[i * 4 + 2] = a.z;
        aAnchorArr[i * 4 + 3] = rng() * Math.PI * 2;
        aSizeTintArr[i * 2 + 0] = a.scale;
        aSizeTintArr[i * 2 + 1] = a.tint;
      }
      const identity = new THREE.Matrix4();
      const makeConnLanterns = (isReflection: boolean): THREE.InstancedMesh => {
        const g = baseGeo.clone();
        g.setAttribute('aAnchor', new THREE.InstancedBufferAttribute(aAnchorArr, 4));
        g.setAttribute('aSizeTint', new THREE.InstancedBufferAttribute(aSizeTintArr, 2));
        const mat = createHangingLanternMaterial(isReflection);
        this.sharedShaderMats.push(mat);
        const inst = new THREE.InstancedMesh(g, mat, lCount);
        inst.name = isReflection ? 'ShorelineBoardwalkLanternRefls' : 'ShorelineBoardwalkLanterns';
        for (let i = 0; i < lCount; i++) inst.setMatrixAt(i, identity);
        inst.instanceMatrix.needsUpdate = true;
        inst.frustumCulled = false;
        inst.renderOrder = isReflection ? 1 : 3;
        return inst;
      };
      this.scene.add(makeConnLanterns(true));
      this.scene.add(makeConnLanterns(false));
      baseGeo.dispose();
    }

    // 6. 120 Outer-Bay Floating Lotus Hoa Đăng Drifts + 120 Underwater Reflections (SW/SE/NW/NE bays)
    const bayCount = 120;
    const lotusBaseGeo = createHoaDangGeometry();
    const bPosArr = new Float32Array(bayCount * 4);
    const bParamsArr = new Float32Array(bayCount * 4);
    const bayCenters: Array<[number, number]> = [
      [-48, 32], [-64, 14], [-36, 52],
      [48, 32], [64, 14], [36, 52],
      [-60, -34], [60, -34], [-42, -62],
      [42, -62], [-72, -12], [72, -12]
    ];
    for (let i = 0; i < bayCount; i++) {
      const [cx, cz] = bayCenters[i % bayCenters.length];
      const ang = rng() * Math.PI * 2;
      const rad = 2.5 + rng() * 14.5;
      bPosArr[i * 4 + 0] = cx + Math.cos(ang) * rad;
      bPosArr[i * 4 + 1] = 0.25 + rng() * 0.85;
      bPosArr[i * 4 + 2] = cz + Math.sin(ang) * rad;
      bPosArr[i * 4 + 3] = 0.05 + rng() * 0.08;

      bParamsArr[i * 4 + 0] = rng() * Math.PI * 2;
      bParamsArr[i * 4 + 1] = 0.65 + rng() * 0.42;
      bParamsArr[i * 4 + 2] = rng();
      bParamsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }
    const idMat = new THREE.Matrix4();
    const makeBayHoaDang = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(bPosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(bParamsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      this.sharedShaderMats.push(mat);
      const inst = new THREE.InstancedMesh(g, mat, bayCount);
      inst.name = isReflection ? 'BayLotusHoaDangRefls' : 'BayLotusHoaDang';
      for (let i = 0; i < bayCount; i++) inst.setMatrixAt(i, idMat);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };
    this.scene.add(makeBayHoaDang(true));
    this.scene.add(makeBayHoaDang(false));
    lotusBaseGeo.dispose();
  }

export function batchStaticGroupsForDrawCallHygiene(this: LanternNightScene): void {
    const animatedRoots = new Set<THREE.Object3D>();
    const addAnim = (obj: THREE.Object3D | null | undefined) => {
      if (obj) animatedRoots.add(obj);
    };
    addAnim(this.dragonBarge);
    addAnim(this.lotusAltar);
    addAnim(this.mooredRaft);
    addAnim(this.workshopRaft);
    addAnim(this.teaHouseRaft);
    addAnim(this.eastPavilionRaft);
    addAnim(this.westPavilionRaft);
    addAnim(this.crescentRefl);
    for (const b of this.boatGroups) addAnim(b.group);
    for (const b of this.bellBuoys) addAnim(b.group);
    for (const u of this.umbrellaRafts) addAnim(u.group);
    for (const l of this.lotusClusters) addAnim(l.group);
    for (const t of this.quietTeaRafts) addAnim(t.group);
    for (const p of this.phoenixBoats) addAnim(p.group);
    for (const c of this.ceremonialBargePair) addAnim(c.group);
    for (const s of this.southCeremonialBargePair) addAnim(s.group);
    for (const e of this.ewCeremonialBargePair) addAnim(e.group);
    for (const g of this.grandLagoonBuoys) addAnim(g.group);
    for (const o of this.outerMirrorBellBuoys) addAnim(o.group);

    const eligibleShaderMats = new Set<THREE.Material>();
    const instancedLocalShaderMats = new Set<THREE.Material>();
    if (this.sharedMats) {
      eligibleShaderMats.add(this.sharedMats.halo);
      eligibleShaderMats.add(this.sharedMats.waterReflColumn);
      eligibleShaderMats.add(this.sharedMats.recessedWindow);
      eligibleShaderMats.add(this.sharedMats.sanctuaryWindow);
      instancedLocalShaderMats.add(this.sharedMats.silkAmber);
      instancedLocalShaderMats.add(this.sharedMats.silkCrimson);
      instancedLocalShaderMats.add(this.sharedMats.silkIvory);
      instancedLocalShaderMats.add(this.sharedMats.silkGold);
    }

    // Track geometries still used by InstancedMeshes or unmerged meshes so we never dispose a shared geo
    const protectedGeos = new Set<THREE.BufferGeometry>();
    this.scene.traverse((obj) => {
      if ((obj as THREE.InstancedMesh).isInstancedMesh) {
        protectedGeos.add((obj as THREE.InstancedMesh).geometry);
      }
    });

    const disposeCandidates = new Set<THREE.BufferGeometry>();

    type GlobalBucket = {
      mat: THREE.Material;
      renderOrder: number;
      items: Array<{ mesh: THREE.Mesh; worldMatrix: THREE.Matrix4; negDet: boolean }>;
    };
    type LocalInstBucket = {
      geo: THREE.BufferGeometry;
      mat: THREE.Material;
      renderOrder: number;
      items: Array<{ mesh: THREE.Mesh; worldMatrix: THREE.Matrix4 }>;
    };
    const globalBuckets = new Map<string, GlobalBucket>();
    const localInstBuckets = new Map<string, LocalInstBucket>();
    const matIds = new Map<THREE.Material, number>();
    const geoIds = new Map<THREE.BufferGeometry, number>();
    let nextMatId = 1;
    let nextGeoId = 1;

    const getMatId = (mat: THREE.Material): number => {
      let id = matIds.get(mat);
      if (!id) {
        id = nextMatId++;
        matIds.set(mat, id);
      }
      return id;
    };
    const getGeoId = (geo: THREE.BufferGeometry): number => {
      let id = geoIds.get(geo);
      if (!id) {
        id = nextGeoId++;
        geoIds.set(geo, id);
      }
      return id;
    };

    for (const topChild of [...this.scene.children]) {
      if (!(topChild instanceof THREE.Group) || animatedRoots.has(topChild)) continue;
      topChild.updateMatrixWorld(true);

      const visit = (node: THREE.Object3D): void => {
        if (animatedRoots.has(node)) return;
        if ((node as THREE.Mesh).isMesh && !(node as THREE.InstancedMesh).isInstancedMesh) {
          const mesh = node as THREE.Mesh;
          if (!mesh.name && !Array.isArray(mesh.material) && mesh.material && mesh.geometry?.attributes?.position) {
            const mat = mesh.material;
            const wm = mesh.matrixWorld.clone();
            const det = wm.determinant();
            if (Math.abs(det) > 0.0001) {
              if (instancedLocalShaderMats.has(mat) && det > 0) {
                const key = `${getGeoId(mesh.geometry)}:${getMatId(mat)}:${mesh.renderOrder}`;
                let b = localInstBuckets.get(key);
                if (!b) {
                  b = { geo: mesh.geometry, mat, renderOrder: mesh.renderOrder, items: [] };
                  localInstBuckets.set(key, b);
                }
                b.items.push({ mesh, worldMatrix: wm });
                return;
              }
              const isStd =
                (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial ||
                (mat as THREE.MeshBasicMaterial).isMeshBasicMaterial ||
                (mat as THREE.MeshLambertMaterial).isMeshLambertMaterial ||
                (mat as THREE.MeshPhongMaterial).isMeshPhongMaterial;
              const isEligibleShader = eligibleShaderMats.has(mat);
              if (isStd || isEligibleShader) {
                const key = `${getMatId(mat)}:${mesh.renderOrder}`;
                let bucket = globalBuckets.get(key);
                if (!bucket) {
                  bucket = { mat, renderOrder: mesh.renderOrder, items: [] };
                  globalBuckets.set(key, bucket);
                }
                bucket.items.push({ mesh, worldMatrix: wm, negDet: det < 0 });
                return;
              }
            }
          }
          if (mesh.geometry) protectedGeos.add(mesh.geometry);
        }
        for (const ch of [...node.children]) {
          visit(ch);
        }
      };

      for (const ch of [...topChild.children]) {
        visit(ch);
      }
    }

    const batchedRoot = new THREE.Group();
    batchedRoot.name = 'StaticBatchedWorld';

    for (const bucket of globalBuckets.values()) {
      if (bucket.items.length < 2) {
        for (const it of bucket.items) {
          if (it.mesh.geometry) protectedGeos.add(it.mesh.geometry);
        }
        continue;
      }
      const geos: THREE.BufferGeometry[] = [];
      for (const it of bucket.items) {
        const g = it.mesh.geometry.clone();
        g.applyMatrix4(it.worldMatrix);
        if (it.negDet) {
          // Flip triangle winding for mirrored reflection geometry so normals & front-faces stay valid
          const idx = g.getIndex();
          if (idx) {
            const arr = idx.array;
            for (let i = 0; i < arr.length; i += 3) {
              const tmp = arr[i + 1];
              (arr as Uint16Array | Uint32Array)[i + 1] = arr[i + 2];
              (arr as Uint16Array | Uint32Array)[i + 2] = tmp;
            }
            idx.needsUpdate = true;
          } else {
            const pos = g.getAttribute('position');
            if (pos) {
              for (let i = 0; i < pos.count; i += 3) {
                const x1 = pos.getX(i + 1), y1 = pos.getY(i + 1), z1 = pos.getZ(i + 1);
                pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
                pos.setXYZ(i + 2, x1, y1, z1);
              }
              pos.needsUpdate = true;
            }
          }
        }
        geos.push(g);
        if (it.mesh.parent) it.mesh.parent.remove(it.mesh);
        disposeCandidates.add(it.mesh.geometry);
      }
      const mergedGeo = mergeNormalized(geos);
      const mergedMesh = new THREE.Mesh(mergedGeo, bucket.mat);
      mergedMesh.renderOrder = bucket.renderOrder;
      mergedMesh.frustumCulled = true;
      batchedRoot.add(mergedMesh);
      protectedGeos.add(mergedGeo);
    }

    for (const b of localInstBuckets.values()) {
      if (b.items.length < 2) {
        protectedGeos.add(b.geo);
        continue;
      }
      const inst = new THREE.InstancedMesh(b.geo, b.mat, b.items.length);
      inst.renderOrder = b.renderOrder;
      for (let i = 0; i < b.items.length; i++) {
        inst.setMatrixAt(i, b.items[i].worldMatrix);
        const p = b.items[i].mesh.parent;
        if (p) p.remove(b.items[i].mesh);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      batchedRoot.add(inst);
      protectedGeos.add(b.geo);
    }

    if (batchedRoot.children.length > 0) {
      this.scene.add(batchedRoot);
    }

    // Also batch static child meshes INSIDE each animated group (boats, rafts, buoys, barges)
    // so each animated vessel renders in ~2-4 draw calls instead of 20-40!
    const animSubParts = new Set<THREE.Object3D>();
    for (const b of this.boatGroups) {
      if (b.oar) animSubParts.add(b.oar);
    }
    const invAnimWorld = new THREE.Matrix4();
    const animRelMat = new THREE.Matrix4();
    for (const animRoot of animatedRoots) {
      if (!animRoot.parent) continue;
      animRoot.updateMatrixWorld(true);
      invAnimWorld.copy(animRoot.matrixWorld).invert();

      const animBuckets = new Map<string, GlobalBucket>();
      const visitAnim = (node: THREE.Object3D): void => {
        if (animSubParts.has(node)) return;
        if ((node as THREE.Mesh).isMesh && !(node as THREE.InstancedMesh).isInstancedMesh) {
          const mesh = node as THREE.Mesh;
          if (!mesh.name && !Array.isArray(mesh.material) && mesh.material && mesh.geometry?.attributes?.position) {
            const mat = mesh.material;
            const isMergeable =
              (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial ||
              (mat as THREE.MeshBasicMaterial).isMeshBasicMaterial ||
              (mat as THREE.MeshLambertMaterial).isMeshLambertMaterial ||
              (mat as THREE.MeshPhongMaterial).isMeshPhongMaterial ||
              eligibleShaderMats.has(mat);
            if (isMergeable) {
              const rm = animRelMat.clone().multiplyMatrices(invAnimWorld, mesh.matrixWorld);
              const det = rm.determinant();
              if (Math.abs(det) > 0.0001) {
                const key = `${getMatId(mat)}:${mesh.renderOrder}`;
                let bucket = animBuckets.get(key);
                if (!bucket) {
                  bucket = { mat, renderOrder: mesh.renderOrder, items: [] };
                  animBuckets.set(key, bucket);
                }
                bucket.items.push({ mesh, worldMatrix: rm, negDet: det < 0 });
                return;
              }
            }
          }
          if (mesh.geometry) protectedGeos.add(mesh.geometry);
        }
        for (const ch of [...node.children]) {
          // Skip animated sub-parts (e.g. rowing oars stored in boatGroups)
          if (ch.name) continue;
          visitAnim(ch);
        }
      };

      for (const ch of [...animRoot.children]) {
        if (ch.name) continue;
        visitAnim(ch);
      }

      for (const bucket of animBuckets.values()) {
        if (bucket.items.length < 2) {
          for (const it of bucket.items) {
            if (it.mesh.geometry) protectedGeos.add(it.mesh.geometry);
          }
          continue;
        }
        const geos: THREE.BufferGeometry[] = [];
        for (const it of bucket.items) {
          const g = it.mesh.geometry.clone();
          g.applyMatrix4(it.worldMatrix);
          if (it.negDet) {
            const idx = g.getIndex();
            if (idx) {
              const arr = idx.array;
              for (let i = 0; i < arr.length; i += 3) {
                const tmp = arr[i + 1];
                (arr as Uint16Array | Uint32Array)[i + 1] = arr[i + 2];
                (arr as Uint16Array | Uint32Array)[i + 2] = tmp;
              }
              idx.needsUpdate = true;
            } else {
              const pos = g.getAttribute('position');
              if (pos) {
                for (let i = 0; i < pos.count; i += 3) {
                  const x1 = pos.getX(i + 1), y1 = pos.getY(i + 1), z1 = pos.getZ(i + 1);
                  pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
                  pos.setXYZ(i + 2, x1, y1, z1);
                }
                pos.needsUpdate = true;
              }
            }
          }
          geos.push(g);
          const p = it.mesh.parent;
          if (p) p.remove(it.mesh);
          disposeCandidates.add(it.mesh.geometry);
        }
        const mergedGeo = mergeNormalized(geos);
        const mergedMesh = new THREE.Mesh(mergedGeo, bucket.mat);
        mergedMesh.renderOrder = bucket.renderOrder;
        animRoot.add(mergedMesh);
        protectedGeos.add(mergedGeo);
      }
    }

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && (obj as THREE.Mesh).geometry) {
        protectedGeos.add((obj as THREE.Mesh).geometry);
      }
    });
    for (const g of disposeCandidates) {
      if (!protectedGeos.has(g)) {
        g.dispose();
      }
    }
  }

export function consolidateInstancedMeshes(this: LanternNightScene): void {
    const groups = new Map<string, THREE.InstancedMesh[]>();
    const allInst: THREE.InstancedMesh[] = [];

    this.scene.traverse((obj) => {
      if ((obj as THREE.InstancedMesh).isInstancedMesh && obj.visible) {
        allInst.push(obj as THREE.InstancedMesh);
      }
    });

    for (const inst of allInst) {
      if (Array.isArray(inst.material)) continue;
      const mat = inst.material as THREE.ShaderMaterial;
      if (!mat?.isShaderMaterial) continue;
      // Only merge top-level shader-positioned InstancedMeshes (identity world matrix)
      if (inst.parent !== this.scene) continue;
      const posAttr = inst.geometry?.attributes?.position;
      if (!posAttr) continue;

      const instAttrNames = Object.keys(inst.geometry.attributes)
        .filter((k) => (inst.geometry.attributes[k] as THREE.InstancedBufferAttribute).isInstancedBufferAttribute)
        .sort();
      if (instAttrNames.length === 0) continue;

      const attrSig = instAttrNames
        .map((k) => `${k}:${inst.geometry.attributes[k].itemSize}`)
        .join(',');
      const idxCount = inst.geometry.index ? inst.geometry.index.count : 0;
      const key = [
        mat.vertexShader,
        mat.fragmentShader,
        mat.blending,
        mat.transparent ? 1 : 0,
        mat.depthWrite ? 1 : 0,
        mat.side,
        inst.renderOrder,
        posAttr.count,
        idxCount,
        attrSig
      ].join('|');

      let list = groups.get(key);
      if (!list) {
        list = [];
        groups.set(key, list);
      }
      list.push(inst);
    }

    const dummyGeo = new THREE.BufferGeometry();
    const idMat = new THREE.Matrix4();
    const disposedMats = new Set<THREE.ShaderMaterial>();

    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const primary = list[0];
      const primaryMat = primary.material as THREE.ShaderMaterial;
      const totalCount = list.reduce((acc, m) => acc + m.count, 0);

      // Build merged geometry cloning base attributes from primary
      const mergedGeo = new THREE.BufferGeometry();
      if (primary.geometry.index) {
        mergedGeo.setIndex(primary.geometry.index.clone());
      }
      for (const [k, attr] of Object.entries(primary.geometry.attributes)) {
        if (!(attr as THREE.InstancedBufferAttribute).isInstancedBufferAttribute) {
          mergedGeo.setAttribute(k, attr.clone());
        }
      }

      // Concatenate each InstancedBufferAttribute across all meshes in the bucket
      const instAttrNames = Object.keys(primary.geometry.attributes).filter(
        (k) => (primary.geometry.attributes[k] as THREE.InstancedBufferAttribute).isInstancedBufferAttribute
      );
      for (const k of instAttrNames) {
        const itemSize = primary.geometry.attributes[k].itemSize;
        const mergedArr = new Float32Array(totalCount * itemSize);
        let offset = 0;
        for (const m of list) {
          const src = m.geometry.attributes[k] as THREE.InstancedBufferAttribute;
          const len = m.count * itemSize;
          mergedArr.set((src.array as Float32Array).subarray(0, len), offset);
          offset += len;
        }
        mergedGeo.setAttribute(k, new THREE.InstancedBufferAttribute(mergedArr, itemSize));
      }

      // Create a single consolidated InstancedMesh to render all merged instances in 1 draw call
      const mergedInst = new THREE.InstancedMesh(mergedGeo, primaryMat, totalCount);
      mergedInst.name = `ConsolidatedInstanced_${primary.name || 'Layer'}`;
      mergedInst.renderOrder = primary.renderOrder;
      mergedInst.frustumCulled = primary.frustumCulled;
      for (let i = 0; i < totalCount; i++) {
        mergedInst.setMatrixAt(i, idMat);
      }
      mergedInst.instanceMatrix.needsUpdate = true;
      this.scene.add(mergedInst);

      // Hide all absorbed InstancedMeshes (0 draw calls, 0 GPU memory) while preserving their names & exact counts
      for (let i = 0; i < list.length; i++) {
        const sub = list[i];
        const subMat = sub.material as THREE.ShaderMaterial;
        const subGeo = sub.geometry;
        sub.visible = false;
        sub.material = primaryMat;
        sub.geometry = dummyGeo;
        subGeo.dispose();
        if (subMat !== primaryMat && !disposedMats.has(subMat)) {
          subMat.dispose();
          disposedMats.add(subMat);
        }
      }
    }

    if (disposedMats.size > 0) {
      this.sharedShaderMats = this.sharedShaderMats.filter((m) => !disposedMats.has(m));
    }
  }
