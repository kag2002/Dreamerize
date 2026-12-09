import * as THREE from 'three';
import {
  createBrassLanternMaterial,
  createDeepSkyLanternMaterial,
  createLanternAuraMaterial,
  createLanternEmberMaterial,
  createLanternInkSkyMaterial,
  createSkyLanternMaterial,
  createWishRibbonLanternMaterial
} from '../../../shaders/lanternNightShader';
import {
  LanternNightScene,
  createBrassLanternGeometry,
  createSkyLanternGeometry,
  createWishRibbonLanternGeometry,
  mulberry32
} from '../LanternNightScene';

export function buildInkSkyDome(this: LanternNightScene): void {
    const skyGeo = new THREE.SphereGeometry(420, 48, 32);
    this.skyMaterial = createLanternInkSkyMaterial();
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    skyMesh.name = 'LanternInkSkyDome';
    skyMesh.frustumCulled = false;
    this.scene.add(skyMesh);
}

export function buildMiniBrassSkyLanterns(this: LanternNightScene): void {
    const count = 30;
    const rng = mulberry32(19192026);
    const baseGeo = createBrassLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (rng() - 0.5) * Math.PI * 1.5;
      const rad = 8 + rng() * 26;
      basePosArr[i * 4 + 0] = Math.sin(ang) * rad;
      basePosArr[i * 4 + 1] = rng() * 38;
      basePosArr[i * 4 + 2] = -Math.cos(ang) * rad + 12;
      basePosArr[i * 4 + 3] = 44 + rng() * 18;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.38 + rng() * 0.42;
      paramsArr[i * 4 + 2] = 0.55 + rng() * 1.1;
      paramsArr[i * 4 + 3] = 0.62 + rng() * 0.32;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeMini = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createBrassLanternMaterial(isReflection);
      if (isReflection) {
        this.miniBrassReflMat = mat;
      } else {
        this.miniBrassMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MiniBrassLanternRefls' : 'MiniBrassSkyLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeMini(true));
    this.scene.add(makeMini(false));
    baseGeo.dispose();
}

export function buildFestivalLaunchBrassLanterns(this: LanternNightScene): void {
    const count = 50;
    const rng = mulberry32(24242026);
    const baseGeo = createBrassLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      basePosArr[i * 4 + 0] = (rng() - 0.5) * 72.0;
      basePosArr[i * 4 + 1] = rng() * 44.0;
      basePosArr[i * 4 + 2] = -18.0 - rng() * 30.0;
      basePosArr[i * 4 + 3] = 48.0 + rng() * 20.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.65 + rng() * 1.25;
      paramsArr[i * 4 + 3] = 0.85 + rng() * 0.55;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeLaunch = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createBrassLanternMaterial(isReflection);
      if (isReflection) {
        this.launchBrassReflMat = mat;
      } else {
        this.launchBrassMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FestivalLaunchBrassRefls' : 'FestivalLaunchBrassLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeLaunch(true));
    this.scene.add(makeLaunch(false));
    baseGeo.dispose();
}

export function buildCopperSkyLanterns(this: LanternNightScene): void {
    const count = 60;
    const rng = mulberry32(26262026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (rng() - 0.5) * Math.PI * 1.6;
      const rad = 32 + rng() * 60;
      basePosArr[i * 4 + 0] = Math.sin(ang) * rad;
      basePosArr[i * 4 + 1] = rng() * 72;
      basePosArr[i * 4 + 2] = -Math.cos(ang) * rad + 4;
      basePosArr[i * 4 + 3] = 74 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.50 + rng() * 0.62;
      paramsArr[i * 4 + 2] = 0.8 + rng() * 1.6;
      paramsArr[i * 4 + 3] = 0.8 + rng() * 0.55;
      tintArr[i] = rng() * 0.35; // deep fiery copper-amber
    }

    const identity = new THREE.Matrix4();
    const makeCopper = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.copperLanternReflMat = mat;
      } else {
        this.copperLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'CopperSkyLanternRefls' : 'CopperSkyLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeCopper(true));
    this.scene.add(makeCopper(false));
    baseGeo.dispose();
}

export function buildRearSkyLanterns(this: LanternNightScene): void {
    const count = 48;
    const rng = mulberry32(28282026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      basePosArr[i * 4 + 0] = (rng() - 0.5) * 145.0;
      basePosArr[i * 4 + 1] = rng() * 68.0;
      basePosArr[i * 4 + 2] = 24.0 + rng() * 72.0;
      basePosArr[i * 4 + 3] = 70.0 + rng() * 24.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.48 + rng() * 0.56;
      paramsArr[i * 4 + 2] = 0.75 + rng() * 1.4;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.52;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeRearSky = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.rearSkyLanternReflMat = mat;
      } else {
        this.rearSkyLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'RearSkyLanternRefls' : 'RearSkyLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeRearSky(true));
    this.scene.add(makeRearSky(false));
    baseGeo.dispose();
}

export function buildMidSkyLanternAuras(this: LanternNightScene): void {
    const count = 24;
    const rng = mulberry32(29292026);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      basePosArr[i * 4 + 0] = (rng() - 0.5) * 68.0;
      basePosArr[i * 4 + 1] = rng() * 48.0;
      basePosArr[i * 4 + 2] = -18.0 - rng() * 34.0;
      basePosArr[i * 4 + 3] = 52.0 + rng() * 20.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.45 + rng() * 0.45;
      paramsArr[i * 4 + 2] = 0.65 + rng() * 1.1;
      paramsArr[i * 4 + 3] = 1.05 + rng() * 0.55;
    }

    const identity = new THREE.Matrix4();
    const makeMidAura = (isReflection: boolean): THREE.InstancedMesh => {
      const quad = new THREE.PlaneGeometry(1, 1);
      quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createLanternAuraMaterial(isReflection);
      if (isReflection) {
        this.midAuraReflMat = mat;
      } else {
        this.midAuraMat = mat;
      }
      const inst = new THREE.InstancedMesh(quad, mat, count);
      inst.name = isReflection ? 'MidSkyLanternAuraRefls' : 'MidSkyLanternAuras';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeMidAura(true));
    this.scene.add(makeMidAura(false));
}

export function buildHorizonCrownLanterns(this: LanternNightScene): void {
    const count = 80;
    const rng = mulberry32(30302026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (rng() - 0.5) * 2;
      basePosArr[i * 4 + 0] = t * 76.0;
      basePosArr[i * 4 + 1] = rng() * 24.0;
      basePosArr[i * 4 + 2] = -48.0 - rng() * 22.0 - Math.abs(t) * 10.0;
      basePosArr[i * 4 + 3] = 28.0 + rng() * 14.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.36 + rng() * 0.42;
      paramsArr[i * 4 + 2] = 0.55 + rng() * 1.1;
      paramsArr[i * 4 + 3] = 0.72 + rng() * 0.52;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeCrown = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.horizonCrownReflMat = mat;
      } else {
        this.horizonCrownMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'HorizonCrownRefls' : 'HorizonCrownLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeCrown(true));
    this.scene.add(makeCrown(false));
    baseGeo.dispose();
}

export function buildMidHighSilkLanterns(this: LanternNightScene): void {
    const count = 60;
    const rng = mulberry32(33332026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (rng() - 0.5) * Math.PI * 1.55;
      const rad = 24 + rng() * 88;
      basePosArr[i * 4 + 0] = Math.sin(ang) * rad;
      basePosArr[i * 4 + 1] = 20 + rng() * 76;
      basePosArr[i * 4 + 2] = -Math.cos(ang) * rad + 2;
      basePosArr[i * 4 + 3] = 82 + rng() * 22;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.52 + rng() * 0.62;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.5;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.52;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeMH = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.midHighSilkReflMat = mat;
      } else {
        this.midHighSilkMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidHighSilkLanternRefls' : 'MidHighSilkLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeMH(true));
    this.scene.add(makeMH(false));
    baseGeo.dispose();
}

export function buildWishRibbonLanterns(this: LanternNightScene): void {
    const count = 40;
    const rng = mulberry32(10102026);
    const baseGeo = createWishRibbonLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (rng() - 0.5) * Math.PI * 1.4;
      const rad = 12 + rng() * 58;
      basePosArr[i * 4 + 0] = Math.sin(ang) * rad;
      basePosArr[i * 4 + 1] = rng() * 54;
      basePosArr[i * 4 + 2] = -Math.cos(ang) * rad + 8;
      basePosArr[i * 4 + 3] = 58 + rng() * 26;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.45 + rng() * 0.55;
      paramsArr[i * 4 + 2] = 0.75 + rng() * 1.45;
      paramsArr[i * 4 + 3] = 0.9 + rng() * 0.55;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeLayer = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createWishRibbonLanternMaterial(isReflection);
      if (isReflection) {
        this.wishRibbonReflMaterial = mat;
      } else {
        this.wishRibbonMaterial = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'WishRibbonLanternReflections' : 'WishRibbonSkyLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeLayer(true));
    this.scene.add(makeLayer(false));
    baseGeo.dispose();
}

export function buildOuterWishLanterns(this: LanternNightScene): void {
    const count = 40;
    const rng = mulberry32(32322026);
    const baseGeo = createWishRibbonLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const side = i < 20 ? -1 : 1;
      basePosArr[i * 4 + 0] = side * (32 + rng() * 52);
      basePosArr[i * 4 + 1] = rng() * 60;
      basePosArr[i * 4 + 2] = -10 - rng() * 50;
      basePosArr[i * 4 + 3] = 62 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.52;
      paramsArr[i * 4 + 2] = 0.7 + rng() * 1.3;
      paramsArr[i * 4 + 3] = 0.88 + rng() * 0.52;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeOuterWish = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createWishRibbonLanternMaterial(isReflection);
      if (isReflection) {
        this.outerWishReflMat = mat;
      } else {
        this.outerWishMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'OuterWishLanternRefls' : 'OuterWishLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeOuterWish(true));
    this.scene.add(makeOuterWish(false));
    baseGeo.dispose();
}

export function buildDeepSkyLanternRiver(this: LanternNightScene): void {
    const count = 320;
    const rng = mulberry32(88002026);
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const speed = new Float32Array(count);
    const size = new Float32Array(count);
    const travelH = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = i < 200 ? (rng() - 0.5) * Math.PI * 1.25 : rng() * Math.PI * 2;
      const rad = 45 + rng() * 165;
      pos[i * 3 + 0] = Math.sin(ang) * rad;
      pos[i * 3 + 1] = rng() * 120;
      pos[i * 3 + 2] = -Math.cos(ang) * rad;
      phase[i] = rng() * Math.PI * 2;
      speed[i] = 0.55 + rng() * 0.85;
      size[i] = 2.0 + rng() * 2.8;
      travelH[i] = 95 + rng() * 35;
    }

    const makePoints = (isReflection: boolean): THREE.Points => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
      geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
      geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
      geo.setAttribute('aTravelH', new THREE.BufferAttribute(travelH, 1));

      const mat = createDeepSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.deepSkyLanternReflMaterial = mat;
      } else {
        this.deepSkyLanternMaterial = mat;
      }
      const pts = new THREE.Points(geo, mat);
      pts.name = isReflection ? 'DeepSkyLanternReflSpecs' : 'DeepSkyLanternSpecs';
      pts.frustumCulled = false;
      pts.renderOrder = isReflection ? 1 : 3;
      return pts;
    };

    this.scene.add(makePoints(true));
    this.scene.add(makePoints(false));
}

export function buildZenithLanternDust(this: LanternNightScene): void {
    const count = 180;
    const rng = mulberry32(15152026);
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const speed = new Float32Array(count);
    const size = new Float32Array(count);
    const travelH = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 35 + rng() * 190;
      pos[i * 3 + 0] = Math.cos(ang) * rad;
      pos[i * 3 + 1] = 60 + rng() * 110;
      pos[i * 3 + 2] = Math.sin(ang) * rad - 25;
      phase[i] = rng() * Math.PI * 2;
      speed[i] = 0.45 + rng() * 0.65;
      size[i] = 1.1 + rng() * 1.4;
      travelH[i] = 120 + rng() * 45;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aTravelH', new THREE.BufferAttribute(travelH, 1));

    this.zenithDustMaterial = createDeepSkyLanternMaterial(false);
    const dust = new THREE.Points(geo, this.zenithDustMaterial);
    dust.name = 'ZenithLanternDust';
    dust.frustumCulled = false;
    dust.renderOrder = 3;
    this.scene.add(dust);
}

export function buildRisingEmbers(this: LanternNightScene): void {
    const count = 360;
    const rng = mulberry32(441188);
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const speed = new Float32Array(count);
    const size = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 5 + rng() * 115;
      pos[i * 3 + 0] = Math.cos(ang) * rad;
      pos[i * 3 + 1] = rng() * 68;
      pos[i * 3 + 2] = Math.sin(ang) * rad;
      phase[i] = rng() * Math.PI * 2;
      speed[i] = 0.65 + rng() * 1.15;
      size[i] = 1.2 + rng() * 2.2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));

    this.emberMaterial = createLanternEmberMaterial();
    const pts = new THREE.Points(geo, this.emberMaterial);
    pts.name = 'RisingLanternEmbers';
    pts.frustumCulled = false;
    pts.renderOrder = 4;
    this.scene.add(pts);
}

export function buildHorizonMicroGlints(this: LanternNightScene): void {
    const count = 120;
    const rng = mulberry32(14142026);
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const speed = new Float32Array(count);
    const size = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (rng() - 0.5) * 2;
      pos[i * 3 + 0] = t * 82;
      pos[i * 3 + 1] = rng() * 34;
      pos[i * 3 + 2] = -71 - Math.abs(t) * 12 + (rng() - 0.5) * 6;
      phase[i] = rng() * Math.PI * 2;
      speed[i] = 0.5 + rng() * 0.9;
      size[i] = 1.4 + rng() * 1.8;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));

    this.horizonSparkMaterial = createLanternEmberMaterial();
    const sparks = new THREE.Points(geo, this.horizonSparkMaterial);
    sparks.name = 'HorizonMicroGlints';
    sparks.frustumCulled = false;
    sparks.renderOrder = 4;
    this.scene.add(sparks);
}

export function buildRearHorizonEmbers(this: LanternNightScene): void {
    const count = 100;
    const rng = mulberry32(290077);
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const speed = new Float32Array(count);
    const size = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      pos[i * 3 + 0] = (rng() - 0.5) * 90.0;
      pos[i * 3 + 1] = rng() * 44.0;
      pos[i * 3 + 2] = 18.0 + rng() * 50.0;
      phase[i] = rng() * Math.PI * 2;
      speed[i] = 0.55 + rng() * 0.85;
      size[i] = 1.2 + rng() * 1.8;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));

    this.rearEmberMat = createLanternEmberMaterial();
    const rearPts = new THREE.Points(geo, this.rearEmberMat);
    rearPts.name = 'RearHorizonEmbers';
    rearPts.frustumCulled = false;
    rearPts.renderOrder = 4;
    this.scene.add(rearPts);
}

export function buildPierEntranceLanternPosts(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'PierEntranceLanternPosts';
    const mats = this.sharedMats!;

    const colGeo = new THREE.CylinderGeometry(0.14, 0.18, 2.85, 6);
    const chamberGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.46, 6);
    const roofGeo = new THREE.ConeGeometry(0.48, 0.34, 6);

    for (const px of [-4.4, 4.4]) {
      const col = new THREE.Mesh(colGeo, mats.carvedTimber);
      col.position.set(px, 1.35, 28.8);
      group.add(col);

      const ch = new THREE.Mesh(chamberGeo, mats.silkAmber);
      ch.position.set(px, 2.95, 28.8);
      group.add(ch);

      const rf = new THREE.Mesh(roofGeo, mats.burnishedBrass);
      rf.position.set(px, 3.34, 28.8);
      group.add(rf);

      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 6), mats.halo);
      halo.position.set(px, 2.95, 28.8);
      halo.renderOrder = 4;
      group.add(halo);

      const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.14, 0.95, 6), mats.waterReflColumn);
      refl.position.set(px, -3.15, 28.8);
      refl.renderOrder = 1;
      group.add(refl);
    }

    this.scene.add(group);
}

export function buildMoonBridgeLanternTowers(this: LanternNightScene): void {
    const towers = new THREE.Group();
    towers.name = 'MoonBridgeLanternTowers';

    const stoneMat = new THREE.MeshStandardMaterial({ color: '#141318', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#9c6622', roughness: 0.4, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffae3c' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const baseGeo = new THREE.CylinderGeometry(0.32, 0.46, 1.85, 6);
    const chamberGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.44, 6);
    const roofGeo = new THREE.ConeGeometry(0.62, 0.42, 6);

    for (const tz of [-15.4, -20.6]) {
      const g = new THREE.Group();
      const base = new THREE.Mesh(baseGeo, stoneMat);
      base.position.y = 0.52;
      g.add(base);

      const chamber = new THREE.Mesh(chamberGeo, glowMat);
      chamber.position.y = 1.66;
      g.add(chamber);

      const roof = new THREE.Mesh(roofGeo, brassMat);
      roof.position.y = 2.08;
      g.add(roof);

      const refl = new THREE.Mesh(chamberGeo, reflMat);
      refl.position.y = -1.78;
      refl.scale.set(1.18, 1.9, 1.18);
      refl.renderOrder = 1;
      g.add(refl);

      g.position.set(-16.2, 0, tz);
      towers.add(g);
    }

    this.scene.add(towers);
}

export function buildLowMidBrassLanterns(this: LanternNightScene): void {
    const count = 50;
    const rng = mulberry32(34342026);
    const baseGeo = createBrassLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      basePosArr[i * 4 + 0] = (rng() - 0.5) * 92.0;
      basePosArr[i * 4 + 1] = 7.0 + rng() * 21.0;
      basePosArr[i * 4 + 2] = -10.0 - rng() * 56.0;
      basePosArr[i * 4 + 3] = 36.0 + rng() * 18.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.36 + rng() * 0.42;
      paramsArr[i * 4 + 2] = 0.55 + rng() * 1.1;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.52;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeBrass = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createBrassLanternMaterial(isReflection);
      if (isReflection) {
        this.lowMidBrassReflMat = mat;
      } else {
        this.lowMidBrassMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'LowMidBrassLanternRefls' : 'LowMidBrassLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeBrass(true));
    this.scene.add(makeBrass(false));
    baseGeo.dispose();
}

export function buildHighAltitudeGoldLanterns(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(35352026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (rng() - 0.5) * Math.PI * 1.65;
      const rad = 30 + rng() * 75;
      basePosArr[i * 4 + 0] = Math.sin(ang) * rad;
      basePosArr[i * 4 + 1] = 42 + rng() * 54;
      basePosArr[i * 4 + 2] = -Math.cos(ang) * rad - 4;
      basePosArr[i * 4 + 3] = 95 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.45 + rng() * 0.55;
      paramsArr[i * 4 + 2] = 0.9 + rng() * 1.4;
      paramsArr[i * 4 + 3] = 0.72 + rng() * 0.48;
      tintArr[i] = 0.15 + rng() * 0.85;
    }

    const identity = new THREE.Matrix4();
    const makeLayer = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.highAltGoldReflMat = mat;
      } else {
        this.highAltGoldMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'HighAltitudeGoldLanternRefls' : 'HighAltitudeGoldLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeLayer(true));
    this.scene.add(makeLayer(false));
    baseGeo.dispose();
}

export function buildFarCurtainSkyLanterns(this: LanternNightScene): void {
    const count = 48;
    const rng = mulberry32(35352026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      basePosArr[i * 4 + 0] = (rng() - 0.5) * 144.0;
      basePosArr[i * 4 + 1] = 4.0 + rng() * 44.0;
      basePosArr[i * 4 + 2] = -52.0 - rng() * 46.0;
      basePosArr[i * 4 + 3] = 52.0 + rng() * 24.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.34 + rng() * 0.42;
      paramsArr[i * 4 + 2] = 0.65 + rng() * 1.3;
      paramsArr[i * 4 + 3] = 0.85 + rng() * 0.62;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeCurtain = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.farCurtainLanternReflMat = mat;
      } else {
        this.farCurtainLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FarCurtainSkyLanternRefls' : 'FarCurtainSkyLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeCurtain(true));
    this.scene.add(makeCurtain(false));
    baseGeo.dispose();
}

export function buildNorthHorizonBrassLanterns(this: LanternNightScene): void {
    const count = 56;
    const rng = mulberry32(37372026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 58 + (rng() - 0.5) * 6.5;
      basePosArr[i * 4 + 1] = 6 + rng() * 40;
      basePosArr[i * 4 + 2] = -62 - rng() * 34;
      basePosArr[i * 4 + 3] = 52 + rng() * 20;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.50 + rng() * 0.55;
      paramsArr[i * 4 + 2] = 0.75 + rng() * 1.2;
      paramsArr[i * 4 + 3] = 0.85 + rng() * 0.45;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeNorth = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.northHorizonBrassReflMat = mat;
      } else {
        this.northHorizonBrassMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'NorthHorizonBrassLanternRefls' : 'NorthHorizonBrassLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeNorth(true));
    this.scene.add(makeNorth(false));
    baseGeo.dispose();
}

export function buildZenithCrownLanterns(this: LanternNightScene): void {
    const count = 72;
    const rng = mulberry32(38382026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 18 + rng() * 92;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 58 + rng() * 54;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 10;
      basePosArr[i * 4 + 3] = 110 + rng() * 26;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.52;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.45;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.46;
      tintArr[i] = 0.1 + rng() * 0.9;
    }

    const identity = new THREE.Matrix4();
    const makeZenith = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.zenithCrownLanternReflMat = mat;
      } else {
        this.zenithCrownLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'ZenithCrownLanternRefls' : 'ZenithCrownLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeZenith(true));
    this.scene.add(makeZenith(false));
    baseGeo.dispose();
}

export function buildSouthSanctuaryMirrorLanterns(this: LanternNightScene): void {
    const count = 44;
    const rng = mulberry32(39392026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 56 + (rng() - 0.5) * 7.0;
      basePosArr[i * 4 + 1] = 8 + rng() * 50;
      basePosArr[i * 4 + 2] = 26 + rng() * 42;
      basePosArr[i * 4 + 3] = 56 + rng() * 20;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.48 + rng() * 0.52;
      paramsArr[i * 4 + 2] = 0.8 + rng() * 1.3;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.45;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeSouth = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.southSanctuaryLanternReflMat = mat;
      } else {
        this.southSanctuaryLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthSanctuaryMirrorLanternRefls' : 'SouthSanctuaryMirrorLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeSouth(true));
    this.scene.add(makeSouth(false));
    baseGeo.dispose();
}

export function buildNorthSkyLanternCascade(this: LanternNightScene): void {
    const count = 60;
    const rng = mulberry32(40402026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 48 + (rng() - 0.5) * 6.5;
      basePosArr[i * 4 + 1] = 14 + rng() * 64;
      basePosArr[i * 4 + 2] = -72 - rng() * 38;
      basePosArr[i * 4 + 3] = 74 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.46 + rng() * 0.54;
      paramsArr[i * 4 + 2] = 0.8 + rng() * 1.35;
      paramsArr[i * 4 + 3] = 0.8 + rng() * 0.46;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeCascade = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.northCascadeLanternReflMat = mat;
      } else {
        this.northCascadeLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'NorthSkyLanternCascadeRefls' : 'NorthSkyLanternCascade';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeCascade(true));
    this.scene.add(makeCascade(false));
    baseGeo.dispose();
}

export function buildEastWestHorizonLanterns(this: LanternNightScene): void {
    const count = 56;
    const rng = mulberry32(41418801);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const isEast = i >= 28;
      const side = isEast ? 1 : -1;
      const t = ((i % 28) / 27) * 2 - 1;
      basePosArr[i * 4 + 0] = side * (58 + rng() * 34);
      basePosArr[i * 4 + 1] = 8 + rng() * 46;
      basePosArr[i * 4 + 2] = t * 56 - 14 + (rng() - 0.5) * 6.0;
      basePosArr[i * 4 + 3] = 56 + rng() * 20;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.48 + rng() * 0.52;
      paramsArr[i * 4 + 2] = 0.78 + rng() * 1.25;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.44;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeEW = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.eastWestHorizonLanternReflMat = mat;
      } else {
        this.eastWestHorizonLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'EastWestHorizonLanternRefls' : 'EastWestHorizonLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeEW(true));
    this.scene.add(makeEW(false));
    baseGeo.dispose();
}

export function buildDeepHorizonRisingLanterns(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(42422026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 76 + (rng() - 0.5) * 9.0;
      basePosArr[i * 4 + 1] = 10 + rng() * 76;
      basePosArr[i * 4 + 2] = -98 - rng() * 40;
      basePosArr[i * 4 + 3] = 86 + rng() * 28;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.52;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.4;
      paramsArr[i * 4 + 3] = 0.82 + rng() * 0.52;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeDeep = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.deepHorizonLanternReflMat = mat;
      } else {
        this.deepHorizonLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'DeepHorizonRisingLanternRefls' : 'DeepHorizonRisingLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeDeep(true));
    this.scene.add(makeDeep(false));
    baseGeo.dispose();
}

export function buildUpperZenithSilkLanterns(this: LanternNightScene): void {
    const count = 56;
    const rng = mulberry32(43432026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 16 + rng() * 98;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 72 + rng() * 54;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 16;
      basePosArr[i * 4 + 3] = 122 + rng() * 28;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.40 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.45;
      paramsArr[i * 4 + 3] = 0.66 + rng() * 0.44;
      tintArr[i] = 0.12 + rng() * 0.88;
    }

    const identity = new THREE.Matrix4();
    const makeUpper = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.upperZenithSilkReflMat = mat;
      } else {
        this.upperZenithSilkMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'UpperZenithSilkLanternRefls' : 'UpperZenithSilkLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeUpper(true));
    this.scene.add(makeUpper(false));
    baseGeo.dispose();
}

export function buildSouthPagodaLanternCorridor(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'SouthPagodaLanternCorridor';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0f0906', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb542' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const postGeo = new THREE.CylinderGeometry(0.08, 0.10, 2.25, 6);
    const orbGeo = new THREE.CylinderGeometry(0.15, 0.12, 0.36, 7);
    const capGeo = new THREE.ConeGeometry(0.22, 0.16, 7);

    const zPositions = [43.5, 47.0, 50.5, 53.5];
    for (const pz of zPositions) {
      for (const side of [-1, 1]) {
        const px = side * 4.4;

        const post = new THREE.Mesh(postGeo, darkWoodMat);
        post.position.set(px, 1.05, pz);
        group.add(post);

        const orb = new THREE.Mesh(orbGeo, glowMat);
        orb.position.set(px, 2.22, pz);
        group.add(orb);

        const cap = new THREE.Mesh(capGeo, brassMat);
        cap.position.set(px, 2.48, pz);
        group.add(cap);

        const refl = new THREE.Mesh(orbGeo, reflMat);
        refl.position.set(px, -2.32, pz);
        refl.scale.set(1.16, 2.1, 1.16);
        refl.renderOrder = 1;
        group.add(refl);
      }
    }

    this.scene.add(group);
}

export function buildInnerLagoonSilkLanterns(this: LanternNightScene): void {
    const count = 48;
    const rng = mulberry32(44442026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 24 + (rng() - 0.5) * 4.5;
      basePosArr[i * 4 + 1] = 4 + rng() * 30;
      basePosArr[i * 4 + 2] = -4 - rng() * 30;
      basePosArr[i * 4 + 3] = 36 + rng() * 18;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.52 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.72 + rng() * 1.15;
      paramsArr[i * 4 + 3] = 0.76 + rng() * 0.42;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeInner = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.innerLagoonSilkReflMat = mat;
      } else {
        this.innerLagoonSilkMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'InnerLagoonSilkLanternRefls' : 'InnerLagoonSilkLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeInner(true));
    this.scene.add(makeInner(false));
    baseGeo.dispose();
}

export function buildHorizonGoldenVeilLanterns(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(45452026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 96 + (rng() - 0.5) * 8.0;
      basePosArr[i * 4 + 1] = 20 + rng() * 72;
      basePosArr[i * 4 + 2] = -78 - rng() * 40;
      basePosArr[i * 4 + 3] = 88 + rng() * 26;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.50;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.4;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.48;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeVeil = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.horizonVeilLanternReflMat = mat;
      } else {
        this.horizonVeilLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'HorizonGoldenVeilLanternRefls' : 'HorizonGoldenVeilLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeVeil(true));
    this.scene.add(makeVeil(false));
    baseGeo.dispose();
}

export function buildMidZenithBrassLanterns(this: LanternNightScene): void {
    const count = 52;
    const rng = mulberry32(46462026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 26 + rng() * 62;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 46 + rng() * 56;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 12;
      basePosArr[i * 4 + 3] = 102 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.50;
      paramsArr[i * 4 + 2] = 0.82 + rng() * 1.38;
      paramsArr[i * 4 + 3] = 0.72 + rng() * 0.46;
      tintArr[i] = 0.14 + rng() * 0.86;
    }

    const identity = new THREE.Matrix4();
    const makeMidZenith = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.midZenithBrassReflMat = mat;
      } else {
        this.midZenithBrassMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidZenithBrassLanternRefls' : 'MidZenithBrassLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeMidZenith(true));
    this.scene.add(makeMidZenith(false));
    baseGeo.dispose();
}

export function buildNorthWestEastCrownLanterns(this: LanternNightScene): void {
    const count = 60;
    const rng = mulberry32(47472026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const side = i < 30 ? -1 : 1;
      basePosArr[i * 4 + 0] = side * (48 + rng() * 60);
      basePosArr[i * 4 + 1] = 16 + rng() * 68;
      basePosArr[i * 4 + 2] = -42 - rng() * 60;
      basePosArr[i * 4 + 3] = 84 + rng() * 26;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.50;
      paramsArr[i * 4 + 2] = 0.82 + rng() * 1.38;
      paramsArr[i * 4 + 3] = 0.76 + rng() * 0.46;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeNWNE = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.nwNeCrownLanternReflMat = mat;
      } else {
        this.nwNeCrownLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'NorthWestEastCrownLanternRefls' : 'NorthWestEastCrownLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeNWNE(true));
    this.scene.add(makeNWNE(false));
    baseGeo.dispose();
}

export function buildSouthWestEastCrownLanterns(this: LanternNightScene): void {
    const count = 56;
    const rng = mulberry32(48482026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const side = i < 28 ? -1 : 1;
      basePosArr[i * 4 + 0] = side * (46 + rng() * 58);
      basePosArr[i * 4 + 1] = 14 + rng() * 64;
      basePosArr[i * 4 + 2] = 34 + rng() * 58;
      basePosArr[i * 4 + 3] = 78 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.50;
      paramsArr[i * 4 + 2] = 0.80 + rng() * 1.32;
      paramsArr[i * 4 + 3] = 0.76 + rng() * 0.44;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeSWSE = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.swSeCrownLanternReflMat = mat;
      } else {
        this.swSeCrownLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthWestEastCrownLanternRefls' : 'SouthWestEastCrownLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeSWSE(true));
    this.scene.add(makeSWSE(false));
    baseGeo.dispose();
}

export function buildHorizonCrownAmberLanterns(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(49492026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 86 + rng() * 40;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 22 + rng() * 72;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 8;
      basePosArr[i * 4 + 3] = 92 + rng() * 26;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.4;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.46;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeOuterRing = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.outerRingAmberReflMat = mat;
      } else {
        this.outerRingAmberMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'HorizonCrownAmberLanternRefls' : 'HorizonCrownAmberLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeOuterRing(true));
    this.scene.add(makeOuterRing(false));
    baseGeo.dispose();
}

export function buildMilestoneZenithLanternRiver(this: LanternNightScene): void {
    const count = 80;
    const rng = mulberry32(50502026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 52 + Math.sin(t * Math.PI * 2) * 8 + (rng() - 0.5) * 7.0;
      basePosArr[i * 4 + 1] = 26 + rng() * 98;
      basePosArr[i * 4 + 2] = -58 - rng() * 64;
      basePosArr[i * 4 + 3] = 116 + rng() * 28;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.52;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.45;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.48;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeRiver = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.milestoneRiverReflMat = mat;
      } else {
        this.milestoneRiverMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MilestoneZenithLanternRiverRefls' : 'MilestoneZenithLanternRiver';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeRiver(true));
    this.scene.add(makeRiver(false));
    baseGeo.dispose();
}

export function buildFarNorthSilkCurtainLanterns(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(51512026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 88 + (rng() - 0.5) * 9.0;
      basePosArr[i * 4 + 1] = 18 + rng() * 90;
      basePosArr[i * 4 + 2] = -112 - rng() * 44;
      basePosArr[i * 4 + 3] = 104 + rng() * 28;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.50;
      paramsArr[i * 4 + 2] = 0.86 + rng() * 1.44;
      paramsArr[i * 4 + 3] = 0.80 + rng() * 0.50;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeCurtain = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.farNorthSilkCurtainReflMat = mat;
      } else {
        this.farNorthSilkCurtainMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FarNorthSilkCurtainLanternRefls' : 'FarNorthSilkCurtainLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeCurtain(true));
    this.scene.add(makeCurtain(false));
    baseGeo.dispose();
}

export function buildDeepZenithGoldDrift(this: LanternNightScene): void {
    const count = 56;
    const rng = mulberry32(52522026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 18 + rng() * 88;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 84 + rng() * 58;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 18;
      basePosArr[i * 4 + 3] = 136 + rng() * 30;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.38 + rng() * 0.46;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.45;
      paramsArr[i * 4 + 3] = 0.64 + rng() * 0.44;
      tintArr[i] = 0.1 + rng() * 0.9;
    }

    const identity = new THREE.Matrix4();
    const makeDeepZenith = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.deepZenithGoldDriftReflMat = mat;
      } else {
        this.deepZenithGoldDriftMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'DeepZenithGoldDriftRefls' : 'DeepZenithGoldDrift';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeDeepZenith(true));
    this.scene.add(makeDeepZenith(false));
    baseGeo.dispose();
}

export function buildEastWestMidSkySilkLanterns(this: LanternNightScene): void {
    const count = 56;
    const rng = mulberry32(53532026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const side = i < 28 ? -1 : 1;
      basePosArr[i * 4 + 0] = side * (38 + rng() * 46);
      basePosArr[i * 4 + 1] = 22 + rng() * 54;
      basePosArr[i * 4 + 2] = -36 + rng() * 60;
      basePosArr[i * 4 + 3] = 74 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.50;
      paramsArr[i * 4 + 2] = 0.80 + rng() * 1.32;
      paramsArr[i * 4 + 3] = 0.74 + rng() * 0.46;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeEWMid = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.ewMidSkySilkReflMat = mat;
      } else {
        this.ewMidSkySilkMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'EastWestMidSkySilkLanternRefls' : 'EastWestMidSkySilkLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeEWMid(true));
    this.scene.add(makeEWMid(false));
    baseGeo.dispose();
}

export function buildFarSouthHorizonLanternArc(this: LanternNightScene): void {
    const count = 52;
    const rng = mulberry32(54542026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 86 + (rng() - 0.5) * 8.0;
      basePosArr[i * 4 + 1] = 16 + rng() * 66;
      basePosArr[i * 4 + 2] = 68 + rng() * 44;
      basePosArr[i * 4 + 3] = 82 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.50;
      paramsArr[i * 4 + 2] = 0.80 + rng() * 1.35;
      paramsArr[i * 4 + 3] = 0.76 + rng() * 0.46;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeFarSouth = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.farSouthHorizonArcReflMat = mat;
      } else {
        this.farSouthHorizonArcMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FarSouthHorizonLanternArcRefls' : 'FarSouthHorizonLanternArc';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeFarSouth(true));
    this.scene.add(makeFarSouth(false));
    baseGeo.dispose();
}

export function buildGrandApexSkyLanterns(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(55552026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 14 + rng() * 98;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 96 + rng() * 62;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 20;
      basePosArr[i * 4 + 3] = 152 + rng() * 32;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.36 + rng() * 0.44;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.45;
      paramsArr[i * 4 + 3] = 0.62 + rng() * 0.44;
      tintArr[i] = 0.1 + rng() * 0.9;
    }

    const identity = new THREE.Matrix4();
    const makeApex = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.grandApexLanternReflMat = mat;
      } else {
        this.grandApexLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'GrandApexSkyLanternRefls' : 'GrandApexSkyLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeApex(true));
    this.scene.add(makeApex(false));
    baseGeo.dispose();
}

export function buildLowHorizonGoldenDrift(this: LanternNightScene): void {
    const count = 60;
    const rng = mulberry32(56562026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 66 + rng() * 42;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 3 + rng() * 23;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 8;
      basePosArr[i * 4 + 3] = 28 + rng() * 16;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.48 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.72 + rng() * 1.18;
      paramsArr[i * 4 + 3] = 0.80 + rng() * 0.44;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeLowDrift = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.lowHorizonDriftReflMat = mat;
      } else {
        this.lowHorizonDriftMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'LowHorizonGoldenDriftRefls' : 'LowHorizonGoldenDrift';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeLowDrift(true));
    this.scene.add(makeLowDrift(false));
    baseGeo.dispose();
}

export function buildNorthStarlightBrassLanterns(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(57572026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 68 + (rng() - 0.5) * 9.0;
      basePosArr[i * 4 + 1] = 24 + rng() * 112;
      basePosArr[i * 4 + 2] = -124 - rng() * 52;
      basePosArr[i * 4 + 3] = 132 + rng() * 32;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.40 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.86 + rng() * 1.46;
      paramsArr[i * 4 + 3] = 0.80 + rng() * 0.50;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeNorthStar = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.northStarlightBrassReflMat = mat;
      } else {
        this.northStarlightBrassMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'NorthStarlightBrassLanternRefls' : 'NorthStarlightBrassLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeNorthStar(true));
    this.scene.add(makeNorthStar(false));
    baseGeo.dispose();
}

export function buildMidHorizonAmberHaloLanterns(this: LanternNightScene): void {
    const count = 56;
    const rng = mulberry32(58582026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 52 + rng() * 42;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 32 + rng() * 50;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 6;
      basePosArr[i * 4 + 3] = 84 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.80 + rng() * 1.32;
      paramsArr[i * 4 + 3] = 0.74 + rng() * 0.46;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeHalo = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.midHorizonHaloReflMat = mat;
      } else {
        this.midHorizonHaloMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidHorizonAmberHaloLanternRefls' : 'MidHorizonAmberHaloLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeHalo(true));
    this.scene.add(makeHalo(false));
    baseGeo.dispose();
}

export function buildUpperHaloGoldenSilkLanterns(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(59592026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 44 + rng() * 64;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 66 + rng() * 62;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 10;
      basePosArr[i * 4 + 3] = 124 + rng() * 28;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.40 + rng() * 0.46;
      paramsArr[i * 4 + 2] = 0.84 + rng() * 1.42;
      paramsArr[i * 4 + 3] = 0.70 + rng() * 0.46;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeUpperHalo = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.upperHaloSilkReflMat = mat;
      } else {
        this.upperHaloSilkMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'UpperHaloGoldenSilkLanternRefls' : 'UpperHaloGoldenSilkLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeUpperHalo(true));
    this.scene.add(makeUpperHalo(false));
    baseGeo.dispose();
}

export function buildMilestoneCelestialSouthRiver(this: LanternNightScene): void {
    const count = 80;
    const rng = mulberry32(60602026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 52 + Math.sin(t * Math.PI * 2) * 8 + (rng() - 0.5) * 7.0;
      basePosArr[i * 4 + 1] = 26 + rng() * 98;
      basePosArr[i * 4 + 2] = 72 + rng() * 64;
      basePosArr[i * 4 + 3] = 116 + rng() * 28;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.50;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.45;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.48;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeSouthRiver = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.southCelestialRiverReflMat = mat;
      } else {
        this.southCelestialRiverMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MilestoneCelestialSouthRiverRefls' : 'MilestoneCelestialSouthRiver';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeSouthRiver(true));
    this.scene.add(makeSouthRiver(false));
    baseGeo.dispose();
}

export function buildSouthEastWestOuterBrassLanterns(this: LanternNightScene): void {
    const count = 56;
    const rng = mulberry32(61612026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const side = i < 28 ? -1 : 1;
      basePosArr[i * 4 + 0] = side * (64 + rng() * 64);
      basePosArr[i * 4 + 1] = 20 + rng() * 78;
      basePosArr[i * 4 + 2] = 54 + rng() * 68;
      basePosArr[i * 4 + 3] = 96 + rng() * 28;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.84 + rng() * 1.40;
      paramsArr[i * 4 + 3] = 0.76 + rng() * 0.48;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeSouthOuter = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.southOuterBrassReflMat = mat;
      } else {
        this.southOuterBrassMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthEastWestOuterBrassLanternRefls' : 'SouthEastWestOuterBrassLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeSouthOuter(true));
    this.scene.add(makeSouthOuter(false));
    baseGeo.dispose();
}

export function buildNorthEastWestOuterSilkLanterns(this: LanternNightScene): void {
    const count = 60;
    const rng = mulberry32(62622026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const side = i < 30 ? -1 : 1;
      basePosArr[i * 4 + 0] = side * (64 + rng() * 64);
      basePosArr[i * 4 + 1] = 20 + rng() * 78;
      basePosArr[i * 4 + 2] = -54 - rng() * 68;
      basePosArr[i * 4 + 3] = 96 + rng() * 28;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.84 + rng() * 1.40;
      paramsArr[i * 4 + 3] = 0.76 + rng() * 0.48;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeNorthOuter = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.northOuterSilkReflMat = mat;
      } else {
        this.northOuterSilkMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'NorthEastWestOuterSilkLanternRefls' : 'NorthEastWestOuterSilkLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeNorthOuter(true));
    this.scene.add(makeNorthOuter(false));
    baseGeo.dispose();
}

export function buildInnerHorizonGoldenRing(this: LanternNightScene): void {
    const count = 56;
    const rng = mulberry32(63632026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 32 + rng() * 32;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 14 + rng() * 38;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 4;
      basePosArr[i * 4 + 3] = 54 + rng() * 20;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.46 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.76 + rng() * 1.24;
      paramsArr[i * 4 + 3] = 0.74 + rng() * 0.44;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeInnerRing = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.innerHorizonRingReflMat = mat;
      } else {
        this.innerHorizonRingMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'InnerHorizonGoldenRingRefls' : 'InnerHorizonGoldenRing';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeInnerRing(true));
    this.scene.add(makeInnerRing(false));
    baseGeo.dispose();
}

export function buildMidSkyGoldenRibbonLanterns(this: LanternNightScene): void {
    const count = 60;
    const rng = mulberry32(64642026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 88 + (rng() - 0.5) * 9.0;
      basePosArr[i * 4 + 1] = 44 + rng() * 52;
      basePosArr[i * 4 + 2] = Math.sin(t * Math.PI * 1.5) * 52 + (rng() - 0.5) * 20;
      basePosArr[i * 4 + 3] = 96 + rng() * 26;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.82 + rng() * 1.38;
      paramsArr[i * 4 + 3] = 0.74 + rng() * 0.46;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeMidRibbon = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.midSkyRibbonLanternReflMat = mat;
      } else {
        this.midSkyRibbonLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidSkyGoldenRibbonLanternRefls' : 'MidSkyGoldenRibbonLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeMidRibbon(true));
    this.scene.add(makeMidRibbon(false));
    baseGeo.dispose();
}

export function buildZenithConstellationBrassLanterns(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(65652026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 12 + rng() * 106;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 108 + rng() * 60;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 8;
      basePosArr[i * 4 + 3] = 162 + rng() * 34;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.36 + rng() * 0.44;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.45;
      paramsArr[i * 4 + 3] = 0.62 + rng() * 0.44;
      tintArr[i] = 0.1 + rng() * 0.9;
    }

    const identity = new THREE.Matrix4();
    const makeZenithConst = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.zenithConstellationReflMat = mat;
      } else {
        this.zenithConstellationMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'ZenithConstellationBrassLanternRefls' : 'ZenithConstellationBrassLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeZenithConst(true));
    this.scene.add(makeZenithConst(false));
    baseGeo.dispose();
}

export function buildMidHorizonSilkCrown(this: LanternNightScene): void {
    const count = 56;
    const rng = mulberry32(66662026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 68 + rng() * 44;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 38 + rng() * 50;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 4;
      basePosArr[i * 4 + 3] = 88 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.80 + rng() * 1.34;
      paramsArr[i * 4 + 3] = 0.74 + rng() * 0.46;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeMidCrown = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.midHorizonSilkCrownReflMat = mat;
      } else {
        this.midHorizonSilkCrownMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidHorizonSilkCrownRefls' : 'MidHorizonSilkCrown';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeMidCrown(true));
    this.scene.add(makeMidCrown(false));
    baseGeo.dispose();
}

export function buildDeepHorizonSouthBrassCurtain(this: LanternNightScene): void {
    const count = 60;
    const rng = mulberry32(67672026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 72 + (rng() - 0.5) * 9.0;
      basePosArr[i * 4 + 1] = 20 + rng() * 104;
      basePosArr[i * 4 + 2] = 118 + rng() * 48;
      basePosArr[i * 4 + 3] = 120 + rng() * 30;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.40 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.84 + rng() * 1.44;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.48;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeDeepSouthCurtain = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.deepSouthBrassCurtainReflMat = mat;
      } else {
        this.deepSouthBrassCurtainMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'DeepHorizonSouthBrassCurtainRefls' : 'DeepHorizonSouthBrassCurtain';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeDeepSouthCurtain(true));
    this.scene.add(makeDeepSouthCurtain(false));
    baseGeo.dispose();
}

export function buildZenithAmberLanterns(this: LanternNightScene): void {
    const count = 48;
    const rng = mulberry32(38382026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (rng() - 0.5) * Math.PI * 1.45;
      const rad = 18 + rng() * 64;
      basePosArr[i * 4 + 0] = Math.sin(ang) * rad;
      basePosArr[i * 4 + 1] = 54 + rng() * 58;
      basePosArr[i * 4 + 2] = -Math.cos(ang) * rad - 8;
      basePosArr[i * 4 + 3] = 108 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.3;
      paramsArr[i * 4 + 3] = 0.72 + rng() * 0.46;
      tintArr[i] = 0.2 + rng() * 0.8;
    }

    const identity = new THREE.Matrix4();
    const makeZenith = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.zenithAmberReflMat = mat;
      } else {
        this.zenithAmberMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'ZenithAmberLanternRefls' : 'ZenithAmberLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeZenith(true));
    this.scene.add(makeZenith(false));
    baseGeo.dispose();
}
