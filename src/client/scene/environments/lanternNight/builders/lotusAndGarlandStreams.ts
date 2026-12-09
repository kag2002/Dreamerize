import * as THREE from 'three';
import {
  createDriftingPetalMaterial,
  createHoaDangMaterial,
  createNightLotusPadMaterial,
  createPaperBoatMaterial
} from '../../../shaders/lanternNightShader';
import {
  LanternNightScene,
  createHoaDangGeometry,
  mulberry32
} from '../LanternNightScene';

export function buildPierLotusReleaseStream(this: LanternNightScene): void {
    const count = 18;
    const rng = mulberry32(13132026);
    const baseGeo = createHoaDangGeometry();

    const launchArr = new Float32Array(count * 4);
    const spdScaleArr = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      launchArr[i * 4 + 0] = (rng() - 0.5) * 6.8; // right across pier release ledge
      launchArr[i * 4 + 1] = 18 + rng() * 14;     // outward glide distance
      launchArr[i * 4 + 2] = 13.6 - rng() * 1.2;
      launchArr[i * 4 + 3] = i / count;           // evenly staggered release cadence

      spdScaleArr[i * 2 + 0] = 0.015 + rng() * 0.008;
      spdScaleArr[i * 2 + 1] = 0.58 + rng() * 0.28;
    }

    const identity = new THREE.Matrix4();
    const makeStream = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aLaunch', new THREE.InstancedBufferAttribute(launchArr, 4));
      g.setAttribute('aSpeedScale', new THREE.InstancedBufferAttribute(spdScaleArr, 2));
      const mat = createPaperBoatMaterial(isReflection);
      if (isReflection) {
        this.pierLotusStreamReflMat = mat;
      } else {
        this.pierLotusStreamMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'PierLotusReleaseStreamRefls' : 'PierLotusReleaseStream';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeStream(true));
    this.scene.add(makeStream(false));
    baseGeo.dispose();
}

export function buildFloatingLotusPads(this: LanternNightScene): void {
    const count = 140;
    const rng = mulberry32(91912026);
    const padPosArr = new Float32Array(count * 4);
    const rotArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      let x: number;
      let z: number;
      do {
        const ang = rng() * Math.PI * 2;
        const rad = 5.0 + Math.pow(rng(), 0.78) * 62;
        x = Math.cos(ang) * rad;
        z = Math.sin(ang) * rad;
      } while (Math.abs(x) <= 5.2 && z >= 13.0 && z <= 31.0);

      padPosArr[i * 4 + 0] = x;
      padPosArr[i * 4 + 1] = 0.45 + rng() * 0.55; // leaf radius
      padPosArr[i * 4 + 2] = z;
      padPosArr[i * 4 + 3] = rng() * Math.PI * 2;
      rotArr[i] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aPadPos', new THREE.InstancedBufferAttribute(padPosArr, 4));
    quad.setAttribute('aRotY', new THREE.InstancedBufferAttribute(rotArr, 1));

    this.lotusPadMaterial = createNightLotusPadMaterial();
    const padInst = new THREE.InstancedMesh(quad, this.lotusPadMaterial, count);
    padInst.name = 'FloatingLotusPads';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) padInst.setMatrixAt(i, identity);
    padInst.instanceMatrix.needsUpdate = true;
    padInst.frustumCulled = false;
    padInst.renderOrder = 3;
    this.scene.add(padInst);
}

export function buildDriftingLotusPetals(this: LanternNightScene): void {
    const count = 260;
    const rng = mulberry32(884422);

    // Sculpted diamond-cup lotus petal geometry (2 triangles per petal)
    const pPos = new Float32Array([
      0, 0, -0.09,   0.055, 0.015, 0,   0, 0.01, 0.11,
      0, 0, -0.09,   0, 0.01, 0.11,    -0.055, 0.015, 0
    ]);
    const petalGeo = new THREE.BufferGeometry();
    petalGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    petalGeo.computeVertexNormals();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 4 + rng() * 68;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = rng() * 5.8;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 1.2 + rng() * 2.8;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.25 + rng() * 0.45;
      paramsArr[i * 4 + 2] = 0.75 + rng() * 0.85;
      paramsArr[i * 4 + 3] = rng();
    }

    petalGeo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    petalGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.petalMaterial = createDriftingPetalMaterial();
    const inst = new THREE.InstancedMesh(petalGeo, this.petalMaterial, count);
    inst.name = 'DriftingLotusPetals';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 4;
    this.scene.add(inst);
}

export function buildAltarLotusHalo(this: LanternNightScene): void {
    const count = 12;
    const baseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const r = 3.8 + (i % 2) * 1.4;
      basePosArr[i * 4 + 0] = 14.0;
      basePosArr[i * 4 + 1] = r;
      basePosArr[i * 4 + 2] = -4.0;
      basePosArr[i * 4 + 3] = 0.065;

      paramsArr[i * 4 + 0] = ang;
      paramsArr[i * 4 + 1] = 0.85 + (i % 3) * 0.15;
      paramsArr[i * 4 + 2] = (i % 3) * 0.45;
      paramsArr[i * 4 + 3] = ang;
    }

    const identity = new THREE.Matrix4();
    const makeHalo = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.altarHaloReflMat = mat;
      } else {
        this.altarHaloMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'AltarLotusHaloRefls' : 'AltarLotusHalo';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeHalo(true));
    this.scene.add(makeHalo(false));
    baseGeo.dispose();
}

export function buildHorizonFloatingHoaDang(this: LanternNightScene): void {
    const count = 60;
    const rng = mulberry32(23232026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const t = (rng() - 0.5) * 2;
      basePosArr[i * 4 + 0] = t * 66;
      basePosArr[i * 4 + 1] = 0.5 + rng() * 1.1;
      basePosArr[i * 4 + 2] = -56 - rng() * 12 - Math.abs(t) * 6;
      basePosArr[i * 4 + 3] = 0.03 + rng() * 0.04;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.72 + rng() * 0.45;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeBand = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.horizonHoaDangReflMat = mat;
      } else {
        this.horizonHoaDangMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'HorizonFloatingHoaDangRefls' : 'HorizonFloatingHoaDang';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeBand(true));
    this.scene.add(makeBand(false));
    baseGeo.dispose();
}

export function buildOuterLotusLanternRings(this: LanternNightScene): void {
    const count = 20;
    const baseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const atShrine = i < 10;
      const idx = i % 10;
      const ang = (idx / 10) * Math.PI * 2;
      basePosArr[i * 4 + 0] = atShrine ? -46.0 : 34.0;
      basePosArr[i * 4 + 1] = 6.2 + (idx % 2) * 2.4;
      basePosArr[i * 4 + 2] = atShrine ? -12.0 : -6.0;
      basePosArr[i * 4 + 3] = atShrine ? 0.045 : -0.045;

      paramsArr[i * 4 + 0] = ang;
      paramsArr[i * 4 + 1] = 0.8 + (idx % 3) * 0.14;
      paramsArr[i * 4 + 2] = (idx % 3) * 0.42;
      paramsArr[i * 4 + 3] = ang;
    }

    const identity = new THREE.Matrix4();
    const makeRing = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.outerLotusRingReflMat = mat;
      } else {
        this.outerLotusRingMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'OuterLotusLanternRingRefls' : 'OuterLotusLanternRings';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeRing(true));
    this.scene.add(makeRing(false));
    baseGeo.dispose();
}

export function buildQuietLotusShrineIslet(this: LanternNightScene): void {
    const islet = new THREE.Group();
    islet.name = 'QuietLotusShrineIslet';
    islet.position.set(-46, 0, -12);

    const mats = this.sharedMats!;
    this.addMossyRockFoundation(islet, 0, 0, 3.1, 7, 2201);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 0.72, 8), mats.stoneMasonry);
    base.position.y = 0.16;
    islet.add(base);

    const lotusBase = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 0.42, 8), mats.burnishedBrass);
    lotusBase.position.y = 0.68;
    islet.add(lotusBase);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 6, 16), mats.silkGold);
    halo.position.y = 1.65;
    islet.add(halo);

    const coreOrb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), mats.silkAmber);
    coreOrb.position.y = 1.48;
    islet.add(coreOrb);

    const pillarGeo = new THREE.CylinderGeometry(0.14, 0.18, 1.35, 6);
    for (const dx of [-1.65, 1.65]) {
      const p = new THREE.Mesh(pillarGeo, mats.stoneMasonry);
      p.position.set(dx, 0.85, 0.85);
      islet.add(p);
    }

    const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.55, 1.85, 8), mats.waterReflColumn);
    refl.position.y = -1.25;
    refl.renderOrder = 1;
    islet.add(refl);

    this.scene.add(islet);
}

export function buildWestEastChannelHoaDang(this: LanternNightScene): void {
    const count = 32;
    const rng = mulberry32(35359901);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const isEast = i >= 16;
      const side = isEast ? 1 : -1;
      const localIdx = i % 16;
      const t = localIdx / 15;
      basePosArr[i * 4 + 0] = side * (22 + rng() * 14);
      basePosArr[i * 4 + 1] = 0.45 + rng() * 0.95;
      basePosArr[i * 4 + 2] = -34 + t * 24 + (rng() - 0.5) * 3.2;
      basePosArr[i * 4 + 3] = 0.04 + rng() * 0.055;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.95 + rng() * 0.55;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const lotusBaseGeo = createHoaDangGeometry();
    const identity = new THREE.Matrix4();

    const makeChannel = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.channelHoaDangReflMat = mat;
      } else {
        this.channelHoaDangMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'WestEastChannelHoaDangRefls' : 'WestEastChannelHoaDang';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeChannel(true));
    this.scene.add(makeChannel(false));
    lotusBaseGeo.dispose();
}

export function buildWestCorridorHoaDang(this: LanternNightScene): void {
    const count = 32;
    const rng = mulberry32(37372026);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      basePosArr[i * 4 + 0] = -38 + rng() * 22;
      basePosArr[i * 4 + 1] = 0.45 + rng() * 0.95;
      basePosArr[i * 4 + 2] = -34 + t * 28 + (rng() - 0.5) * 3.0;
      basePosArr[i * 4 + 3] = 0.042 + rng() * 0.052;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.92 + rng() * 0.48;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const lotusBaseGeo = createHoaDangGeometry();
    const identity = new THREE.Matrix4();

    const makeWestLotus = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.westCorridorHoaDangReflMat = mat;
      } else {
        this.westCorridorHoaDangMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'WestCorridorHoaDangRefls' : 'WestCorridorHoaDang';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeWestLotus(true));
    this.scene.add(makeWestLotus(false));
    lotusBaseGeo.dispose();
}

export function buildEastCorridorHoaDang(this: LanternNightScene): void {
    const count = 32;
    const rng = mulberry32(35362026);
    const lotusBaseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const curveX = 7.5 + t * 24.5 + Math.sin(t * Math.PI * 2.0) * 3.8 + (rng() - 0.5) * 4.2;
      const curveZ = 11.0 - t * 34.0 + (rng() - 0.5) * 4.4;

      basePosArr[i * 4 + 0] = curveX;
      basePosArr[i * 4 + 1] = 0.35 + rng() * 0.9;
      basePosArr[i * 4 + 2] = curveZ;
      basePosArr[i * 4 + 3] = 0.04 + rng() * 0.055;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.92 + rng() * 0.48;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeEastLotus = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.eastCorridorHoaDangReflMat = mat;
      } else {
        this.eastCorridorHoaDangMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'EastCorridorHoaDangRefls' : 'EastCorridorHoaDang';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeEastLotus(true));
    this.scene.add(makeEastLotus(false));
    lotusBaseGeo.dispose();
}

export function buildLagoonGateLotusProcession(this: LanternNightScene): void {
    const count = 28;
    const rng = mulberry32(38389901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const ribbon = i % 2 === 0 ? -1 : 1;
      const t = Math.floor(i / 2) / 13;
      const z = -66 + t * 22 + (rng() - 0.5) * 1.4;
      const x = ribbon * (1.8 + Math.sin(t * Math.PI) * 3.6 + rng() * 1.6);
      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.45 + rng() * 0.85;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = 0.04 + rng() * 0.05;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 1.0 + rng() * 0.55;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeProc = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.gateLotusProcReflMat = mat;
      } else {
        this.gateLotusProcMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'LagoonGateLotusProcessionRefls' : 'LagoonGateLotusProcession';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeProc(true));
    this.scene.add(makeProc(false));
    lotusBaseGeo.dispose();
}

export function buildNorthSanctuaryLotusArc(this: LanternNightScene): void {
    const count = 36;
    const rng = mulberry32(40409901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1; // -1 .. +1
      const x = t * 30 + (rng() - 0.5) * 2.4;
      const z = -52 - Math.cos(t * Math.PI * 0.5) * 10 + (rng() - 0.5) * 2.8;
      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.85;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = 0.038 + rng() * 0.048;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.98 + rng() * 0.52;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeArc = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.northLotusArcReflMat = mat;
      } else {
        this.northLotusArcMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'NorthSanctuaryLotusArcRefls' : 'NorthSanctuaryLotusArc';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeArc(true));
    this.scene.add(makeArc(false));
    lotusBaseGeo.dispose();
}

export function buildSouthPagodaLotusRing(this: LanternNightScene): void {
    const count = 24;
    const rng = mulberry32(43439901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.18;
      const rad = 6.5 + rng() * 7.0;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 0.40 + rng() * 0.82;
      basePosArr[i * 4 + 2] = 56.0 + Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 0.038 + rng() * 0.048;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.94 + rng() * 0.52;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeRing = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.southPagodaLotusReflMat = mat;
      } else {
        this.southPagodaLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthPagodaLotusRingRefls' : 'SouthPagodaLotusRing';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeRing(true));
    this.scene.add(makeRing(false));
    lotusBaseGeo.dispose();
}

export function buildOuterFlankLotusStreams(this: LanternNightScene): void {
    const count = 32;
    const rng = mulberry32(45459901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const side = i < 16 ? -1 : 1;
      const t = (i % 16) / 15;
      basePosArr[i * 4 + 0] = side * (36 + rng() * 16);
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.88;
      basePosArr[i * 4 + 2] = -38 + t * 28 + (rng() - 0.5) * 2.8;
      basePosArr[i * 4 + 3] = 0.04 + rng() * 0.05;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.94 + rng() * 0.50;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeStream = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.outerFlankLotusReflMat = mat;
      } else {
        this.outerFlankLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'OuterFlankLotusStreamRefls' : 'OuterFlankLotusStreams';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeStream(true));
    this.scene.add(makeStream(false));
    lotusBaseGeo.dispose();
}

export function buildSouthFlankLotusDrifts(this: LanternNightScene): void {
    const count = 28;
    const rng = mulberry32(47479901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const side = i < 14 ? -1 : 1;
      const t = (i % 14) / 13;
      basePosArr[i * 4 + 0] = side * (12 + rng() * 16);
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.85;
      basePosArr[i * 4 + 2] = 44 + t * 16 + (rng() - 0.5) * 2.4;
      basePosArr[i * 4 + 3] = 0.038 + rng() * 0.048;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.94 + rng() * 0.48;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeSouthFlank = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.southFlankLotusReflMat = mat;
      } else {
        this.southFlankLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthFlankLotusDriftRefls' : 'SouthFlankLotusDrifts';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeSouthFlank(true));
    this.scene.add(makeSouthFlank(false));
    lotusBaseGeo.dispose();
}

export function buildSanctuaryLotusMandala(this: LanternNightScene): void {
    const count = 40;
    const rng = mulberry32(50509901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const isInner = i < 16;
      const idx = isInner ? i : i - 16;
      const ringTotal = isInner ? 16 : 24;
      const ang = (idx / ringTotal) * Math.PI * 2 + (isInner ? 0 : Math.PI / 24);
      const rad = isInner ? 8.2 + rng() * 1.4 : 13.4 + rng() * 2.2;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 0.44 + rng() * 0.88;
      basePosArr[i * 4 + 2] = -78.0 + Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 0.036 + rng() * 0.044;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = (isInner ? 1.05 : 0.92) + rng() * 0.45;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeMandala = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.sanctuaryMandalaReflMat = mat;
      } else {
        this.sanctuaryMandalaMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SanctuaryLotusMandalaRefls' : 'SanctuaryLotusMandala';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeMandala(true));
    this.scene.add(makeMandala(false));
    lotusBaseGeo.dispose();
}

export function buildFarNorthLotusGarland(this: LanternNightScene): void {
    const count = 32;
    const rng = mulberry32(52529901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 36 + (rng() - 0.5) * 2.6;
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.85;
      basePosArr[i * 4 + 2] = -86 - Math.cos(t * Math.PI * 0.5) * 12 + (rng() - 0.5) * 2.8;
      basePosArr[i * 4 + 3] = 0.036 + rng() * 0.046;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.94 + rng() * 0.50;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeGarland = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.farNorthLotusGarlandReflMat = mat;
      } else {
        this.farNorthLotusGarlandMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FarNorthLotusGarlandRefls' : 'FarNorthLotusGarland';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeGarland(true));
    this.scene.add(makeGarland(false));
    lotusBaseGeo.dispose();
}

export function buildMidLagoonLotusConstellation(this: LanternNightScene): void {
    const count = 36;
    const rng = mulberry32(54549901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.22;
      const rad = 6 + rng() * 20;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad * 1.15;
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.86;
      basePosArr[i * 4 + 2] = -32 + Math.sin(ang) * rad * 0.72;
      basePosArr[i * 4 + 3] = 0.038 + rng() * 0.048;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.92 + rng() * 0.48;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeConstellation = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.midLagoonConstellationReflMat = mat;
      } else {
        this.midLagoonConstellationMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidLagoonLotusConstellationRefls' : 'MidLagoonLotusConstellation';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeConstellation(true));
    this.scene.add(makeConstellation(false));
    lotusBaseGeo.dispose();
}

export function buildGrandBridgeChannelLotusDrift(this: LanternNightScene): void {
    const count = 28;
    const rng = mulberry32(56569901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const side = i < 14 ? -1 : 1;
      const t = (i % 14) / 13;
      basePosArr[i * 4 + 0] = side * (8 + rng() * 14);
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.85;
      basePosArr[i * 4 + 2] = -88 + t * 20 + (rng() - 0.5) * 2.6;
      basePosArr[i * 4 + 3] = 0.036 + rng() * 0.046;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.92 + rng() * 0.48;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeChannelLotus = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.bridgeChannelLotusReflMat = mat;
      } else {
        this.bridgeChannelLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'GrandBridgeChannelLotusDriftRefls' : 'GrandBridgeChannelLotusDrift';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeChannelLotus(true));
    this.scene.add(makeChannelLotus(false));
    lotusBaseGeo.dispose();
}

export function buildSouthGateLotusProcession(this: LanternNightScene): void {
    const count = 24;
    const rng = mulberry32(58589901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const t = Math.floor(i / 2) / 11;
      basePosArr[i * 4 + 0] = side * (1.6 + Math.sin(t * Math.PI) * 2.8 + rng() * 1.4);
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.84;
      basePosArr[i * 4 + 2] = 59.0 + t * 23.0 + (rng() - 0.5) * 1.4;
      basePosArr[i * 4 + 3] = 0.038 + rng() * 0.046;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.94 + rng() * 0.48;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeSouthProc = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.southGateLotusReflMat = mat;
      } else {
        this.southGateLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthGateLotusProcessionRefls' : 'SouthGateLotusProcession';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeSouthProc(true));
    this.scene.add(makeSouthProc(false));
    lotusBaseGeo.dispose();
}

export function buildSouthSanctuaryLotusMandala(this: LanternNightScene): void {
    const count = 40;
    const rng = mulberry32(60609901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const isInner = i < 16;
      const idx = isInner ? i : i - 16;
      const ringTotal = isInner ? 16 : 24;
      const ang = (idx / ringTotal) * Math.PI * 2 + (isInner ? 0 : Math.PI / 24);
      const rad = isInner ? 8.0 + rng() * 1.4 : 13.0 + rng() * 2.2;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 0.44 + rng() * 0.86;
      basePosArr[i * 4 + 2] = 88.0 + Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 0.036 + rng() * 0.044;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = (isInner ? 1.04 : 0.92) + rng() * 0.44;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeSouthMandala = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.southMandalaReflMat = mat;
      } else {
        this.southMandalaMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthSanctuaryLotusMandalaRefls' : 'SouthSanctuaryLotusMandala';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeSouthMandala(true));
    this.scene.add(makeSouthMandala(false));
    lotusBaseGeo.dispose();
}

export function buildFarSouthLotusGarland(this: LanternNightScene): void {
    const count = 32;
    const rng = mulberry32(62629901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 36 + (rng() - 0.5) * 2.6;
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.85;
      basePosArr[i * 4 + 2] = 96 + Math.cos(t * Math.PI * 0.5) * 12 + (rng() - 0.5) * 2.8;
      basePosArr[i * 4 + 3] = 0.036 + rng() * 0.046;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.94 + rng() * 0.50;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeFarSouthGarland = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.farSouthGarlandReflMat = mat;
      } else {
        this.farSouthGarlandMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FarSouthLotusGarlandRefls' : 'FarSouthLotusGarland';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeFarSouthGarland(true));
    this.scene.add(makeFarSouthGarland(false));
    lotusBaseGeo.dispose();
}

export function buildSouthMoonBridgeLotusDrift(this: LanternNightScene): void {
    const count = 28;
    const rng = mulberry32(64649901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const side = i < 14 ? -1 : 1;
      const t = (i % 14) / 13;
      basePosArr[i * 4 + 0] = side * (7 + rng() * 13);
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.85;
      basePosArr[i * 4 + 2] = 78 + t * 20 + (rng() - 0.5) * 2.6;
      basePosArr[i * 4 + 3] = 0.036 + rng() * 0.046;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.92 + rng() * 0.48;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeSouthBridgeLotus = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.southMoonBridgeLotusReflMat = mat;
      } else {
        this.southMoonBridgeLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthMoonBridgeLotusDriftRefls' : 'SouthMoonBridgeLotusDrift';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeSouthBridgeLotus(true));
    this.scene.add(makeSouthBridgeLotus(false));
    lotusBaseGeo.dispose();
}

export function buildSouthBridgeLotusDrift(this: LanternNightScene): void {
    const count = 24;
    const rng = mulberry32(41419901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 20 + (rng() - 0.5) * 2.8;
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.82;
      basePosArr[i * 4 + 2] = 34 + rng() * 12;
      basePosArr[i * 4 + 3] = 0.036 + rng() * 0.048;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.94 + rng() * 0.48;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeDrift = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.southBridgeLotusReflMat = mat;
      } else {
        this.southBridgeLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthBridgeLotusDriftRefls' : 'SouthBridgeLotusDrift';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeDrift(true));
    this.scene.add(makeDrift(false));
    lotusBaseGeo.dispose();
}

export function buildCrescentLagoonHoaDang(this: LanternNightScene): void {
    const count = 36;
    const rng = mulberry32(38389901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1; // -1 .. +1
      const ang = t * 1.05;
      const rad = 28 + rng() * 14;
      basePosArr[i * 4 + 0] = Math.sin(ang) * rad + (rng() - 0.5) * 3.5;
      basePosArr[i * 4 + 1] = 0.45 + rng() * 0.9;
      basePosArr[i * 4 + 2] = -Math.cos(ang) * rad - 8 + (rng() - 0.5) * 3.5;
      basePosArr[i * 4 + 3] = 0.04 + rng() * 0.05;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.95 + rng() * 0.52;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeCrescent = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.crescentHoaDangReflMat = mat;
      } else {
        this.crescentHoaDangMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'CrescentLagoonHoaDangRefls' : 'CrescentLagoonHoaDang';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeCrescent(true));
    this.scene.add(makeCrescent(false));
    lotusBaseGeo.dispose();
}
