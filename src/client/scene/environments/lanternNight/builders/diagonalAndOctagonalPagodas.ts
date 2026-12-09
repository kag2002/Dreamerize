import * as THREE from 'three';
import {
  createHoaDangMaterial,
  createSkyLanternMaterial
} from '../../../shaders/lanternNightShader';
import {
  LanternNightScene,
  createHoaDangGeometry,
  createSkyLanternGeometry,
  mulberry32
} from '../LanternNightScene';

export function buildDiagonalQuadrantStoneLanterns(this: LanternNightScene): void {
    const root = new THREE.Group();
    root.name = 'DiagonalQuadrantStoneLanterns';

    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x0b0908,
      roughness: 0.88,
      metalness: 0.12
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x19110a,
      roughness: 0.66,
      metalness: 0.24
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffc25c
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98624,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const plinthGeo = new THREE.CylinderGeometry(1.15, 1.45, 0.55, 8);
    const shaftGeo = new THREE.CylinderGeometry(0.28, 0.36, 2.8, 8);
    const fireboxGeo = new THREE.CylinderGeometry(0.54, 0.48, 0.92, 6);
    const roofGeo = new THREE.ConeGeometry(1.12, 0.72, 6);
    const finialGeo = new THREE.SphereGeometry(0.18, 8, 6);

    const coords: Array<[number, number]> = [
      [-42, -40],
      [42, -40],
      [-42, 52],
      [42, 52]
    ];

    for (const [lx, lz] of coords) {
      const sl = new THREE.Group();
      sl.position.set(lx, 0, lz);

      const plinth = new THREE.Mesh(plinthGeo, stoneMat);
      plinth.position.y = 0.26;
      sl.add(plinth);

      const shaft = new THREE.Mesh(shaftGeo, trimMat);
      shaft.position.y = 1.9;
      sl.add(shaft);

      const firebox = new THREE.Mesh(fireboxGeo, glowMat);
      firebox.position.y = 3.72;
      sl.add(firebox);

      const roof = new THREE.Mesh(roofGeo, stoneMat);
      roof.position.y = 4.52;
      sl.add(roof);

      const finial = new THREE.Mesh(finialGeo, glowMat);
      finial.position.y = 4.98;
      sl.add(finial);

      const refl = new THREE.Mesh(fireboxGeo, reflGlowMat);
      refl.position.y = -3.72;
      refl.scale.set(1.3, 1.85, 1.3);
      sl.add(refl);

      root.add(sl);
    }

    this.scene.add(root);
  }

export function buildDiagonalQuadrantLotusRings(this: LanternNightScene): void {
    const count = 32;
    const rng = mulberry32(76322026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const centers: Array<[number, number]> = [
      [-42, -40],
      [42, -40],
      [-42, 52],
      [42, 52]
    ];

    for (let i = 0; i < count; i++) {
      const cIdx = Math.floor(i / 8);
      const k = i % 8;
      const [cx, cz] = centers[cIdx];
      const ang = (k / 8) * Math.PI * 2 + (rng() - 0.5) * 0.16;
      const rad = 4.6 + (k % 2) * 2.1 + rng() * 0.9;
      const x = cx + Math.cos(ang) * rad;
      const z = cz + Math.sin(ang) * rad;
      const scale = 0.86 + rng() * 0.42;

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
    const makeDiagQuadLotus76 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.diagQuadLotusReflMat = mat;
      } else {
        this.diagQuadLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'DiagonalQuadrantLotusRingRefls' : 'DiagonalQuadrantLotusRings';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeDiagQuadLotus76(true));
    this.scene.add(makeDiagQuadLotus76(false));
    baseGeo.dispose();
  }

export function buildOuterHorizonAmberSilkRing(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(76642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.08;
      const rad = 96.0 + rng() * 32.0;
      const x = Math.cos(ang) * rad;
      const z = 5.0 + Math.sin(ang) * rad;
      const y = 14.0 + rng() * 38.0;
      const scale = 0.9 + rng() * 0.68;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.38 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.44 + rng() * 0.48;
      paramsArr[i * 4 + 3] = 0.64 + rng() * 0.56;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeOuterHorizonRing76 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.outerHorizonSilkRingReflMat = mat;
      } else {
        this.outerHorizonSilkRingMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'OuterHorizonAmberSilkRingRefls' : 'OuterHorizonAmberSilkRing';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeOuterHorizonRing76(true));
    this.scene.add(makeOuterHorizonRing76(false));
    baseGeo.dispose();
  }

export function buildHighZenithBrassConstellation(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(77642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 14.0 + rng() * 64.0;
      const x = Math.cos(ang) * rad;
      const z = 4.0 + Math.sin(ang) * rad;
      const y = 52.0 + rng() * 44.0;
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
    const makeHighZenithBrass77 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.highZenithBrassConstReflMat = mat;
      } else {
        this.highZenithBrassConstMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'HighZenithBrassConstellationRefls' : 'HighZenithBrassConstellation';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeHighZenithBrass77(true));
    this.scene.add(makeHighZenithBrass77(false));
    baseGeo.dispose();
  }

export function buildDiagonalMirrorWaterToriiGates(this: LanternNightScene): void {
    const root = new THREE.Group();
    root.name = 'DiagonalMirrorWaterToriiGates';
    const mats = this.sharedMats!;

    const colGeo = new THREE.CylinderGeometry(0.24, 0.3, 6.4, 8);
    const collarGeo = new THREE.CylinderGeometry(0.54, 0.68, 0.72, 8);
    const topBeamGeo = new THREE.BoxGeometry(7.6, 0.38, 0.48);
    const subBeamGeo = new THREE.BoxGeometry(5.8, 0.26, 0.34);
    const isletPlinthGeo = new THREE.CylinderGeometry(4.6, 5.8, 0.95, 10);
    const deckGeo = new THREE.BoxGeometry(7.2, 0.22, 3.6);
    const pedGeo = new THREE.CylinderGeometry(0.24, 0.34, 1.15, 6);
    const capGeo = new THREE.ConeGeometry(0.48, 0.32, 6);

    const gates: Array<[number, number]> = [
      [-56, -52],
      [56, -52],
      [-56, 64],
      [56, 64]
    ];

    for (let gi = 0; gi < gates.length; gi++) {
      const [gx, gz] = gates[gi];
      const gate = new THREE.Group();
      gate.position.set(gx, 0, gz);
      gate.rotation.y = Math.atan2(-gx, -gz);

      // Grounded mossy rock islet + stone plinth + timber landing deck
      this.addMossyRockFoundation(gate, 0, 0, 4.3, 8, 7801 + gi * 43);
      const plinth = new THREE.Mesh(isletPlinthGeo, mats.stoneMasonry);
      plinth.position.y = -0.05;
      gate.add(plinth);

      const deck = new THREE.Mesh(deckGeo, mats.wetPierWood);
      deck.position.y = 0.46;
      gate.add(deck);

      for (const dx of [-2.4, 2.4]) {
        const collar = new THREE.Mesh(collarGeo, mats.stoneMasonry);
        collar.position.set(dx, 0.72, 0);
        gate.add(collar);

        const col = new THREE.Mesh(colGeo, mats.carvedTimber);
        col.position.set(dx, 3.4, 0);
        gate.add(col);
      }

      const topBeam = new THREE.Mesh(topBeamGeo, mats.carvedTimber);
      topBeam.position.y = 6.45;
      gate.add(topBeam);

      const subBeam = new THREE.Mesh(subBeamGeo, mats.carvedTimber);
      subBeam.position.y = 5.35;
      gate.add(subBeam);

      // Flanking stone guardian lanterns on the islet edge
      for (const fx of [-3.4, 3.4]) {
        const ped = new THREE.Mesh(pedGeo, mats.stoneMasonry);
        ped.position.set(fx, 0.96, 1.35);
        gate.add(ped);

        const fire = this.createSilkLanternUnit(0.16, 0.30, 'cylinder', mats.silkGold, true);
        fire.position.set(fx, 1.66, 1.35);
        gate.add(fire);

        const cap = new THREE.Mesh(capGeo, mats.pagodaRoof);
        cap.position.set(fx, 1.94, 1.35);
        gate.add(cap);
      }

      for (const [li, lx] of ([-1.45, 0, 1.45] as const).entries()) {
        const lantern = this.createSilkLanternUnit(0.26, 0.52, 'garlic', li === 1 ? mats.silkCrimson : mats.silkAmber, true);
        lantern.position.set(lx, 4.68, 0);
        gate.add(lantern);

        const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 1.45, 7), mats.waterReflColumn);
        refl.position.set(lx, -4.68, 0);
        gate.add(refl);
      }

      root.add(gate);
    }

    this.scene.add(root);
  }

export function buildDiagonalGateLotusProcessions(this: LanternNightScene): void {
    const count = 32;
    const rng = mulberry32(78322026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const gates: Array<[number, number]> = [
      [-56, -52],
      [56, -52],
      [-56, 64],
      [56, 64]
    ];

    for (let i = 0; i < count; i++) {
      const gIdx = Math.floor(i / 8);
      const step = i % 8;
      const [gx, gz] = gates[gIdx];
      const len = Math.hypot(gx, gz);
      const dirX = -gx / len;
      const dirZ = -gz / len;
      const perpX = -dirZ;
      const perpZ = dirX;

      const along = -6.0 + step * 2.4 + (rng() - 0.5) * 1.1;
      const across = ((step % 2 === 0 ? -1 : 1) * (1.2 + rng() * 1.8));
      const x = gx + dirX * along + perpX * across;
      const z = gz + dirZ * along + perpZ * across;
      const scale = 0.86 + rng() * 0.44;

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
    const makeDiagGateLotus78 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.diagGateLotusReflMat = mat;
      } else {
        this.diagGateLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'DiagonalGateLotusProcessionRefls' : 'DiagonalGateLotusProcessions';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeDiagGateLotus78(true));
    this.scene.add(makeDiagGateLotus78(false));
    baseGeo.dispose();
  }

export function buildMidSkySpiralAmberLanterns(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(78642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const arm = i % 2;
      const t = Math.floor(i / 2) / (count / 2 - 1);
      const ang = arm * Math.PI + t * Math.PI * 3.5 + (rng() - 0.5) * 0.16;
      const rad = 28.0 + t * 46.0 + (rng() - 0.5) * 5.0;
      const x = Math.cos(ang) * rad;
      const z = 4.0 + Math.sin(ang) * rad;
      const y = 24.0 + t * 44.0 + (rng() - 0.5) * 5.0;
      const scale = 0.9 + rng() * 0.68;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.4 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.46 + rng() * 0.5;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.58;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeMidSkySpiral78 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.midSkySpiralAmberReflMat = mat;
      } else {
        this.midSkySpiralAmberMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidSkySpiralAmberLanternRefls' : 'MidSkySpiralAmberLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeMidSkySpiral78(true));
    this.scene.add(makeMidSkySpiral78(false));
    baseGeo.dispose();
  }

export function buildLowerHorizonWarmGoldHalo(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(79642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.08;
      const rad = 82.0 + rng() * 36.0;
      const x = Math.cos(ang) * rad;
      const z = 5.0 + Math.sin(ang) * rad;
      const y = 8.0 + rng() * 22.0;
      const scale = 0.88 + rng() * 0.64;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.36 + rng() * 0.34;
      paramsArr[i * 4 + 2] = 0.42 + rng() * 0.46;
      paramsArr[i * 4 + 3] = 0.64 + rng() * 0.56;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeLowerHorizonHalo79 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.lowerHorizonGoldHaloReflMat = mat;
      } else {
        this.lowerHorizonGoldHaloMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'LowerHorizonWarmGoldHaloRefls' : 'LowerHorizonWarmGoldHalo';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeLowerHorizonHalo79(true));
    this.scene.add(makeLowerHorizonHalo79(false));
    baseGeo.dispose();
  }

export function buildGrandOctagonalMirrorSkyLanternPagodas(this: LanternNightScene): void {
    const root = new THREE.Group();
    root.name = 'GrandOctagonalMirrorSkyLanternPagodas';

    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x090706,
      roughness: 0.78,
      metalness: 0.18
    });
    const lacquerMat = new THREE.MeshStandardMaterial({
      color: 0x160d07,
      roughness: 0.58,
      metalness: 0.3
    });
    const goldTrimMat = new THREE.MeshBasicMaterial({
      color: 0xffb848
    });
    const coreGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffd480
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98020,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const plinthGeo = new THREE.CylinderGeometry(5.8, 6.4, 0.55, 8);
    const pillarGeo = new THREE.CylinderGeometry(0.16, 0.2, 4.2, 8);
    const tier1RoofGeo = new THREE.ConeGeometry(6.2, 2.0, 8);
    const tier1RimGeo = new THREE.TorusGeometry(5.85, 0.09, 6, 8);
    const tier2RoofGeo = new THREE.ConeGeometry(4.6, 1.9, 8);
    const tier2RimGeo = new THREE.TorusGeometry(4.3, 0.08, 6, 8);
    const tier3RoofGeo = new THREE.ConeGeometry(3.2, 1.9, 8);
    const tier3RimGeo = new THREE.TorusGeometry(2.95, 0.07, 6, 8);
    const spireGeo = new THREE.CylinderGeometry(0.05, 0.22, 2.2, 8);
    const coreGeo = new THREE.OctahedronGeometry(1.05, 1);

    const coords: Array<[number, number]> = [
      [-74, -68],
      [74, -68],
      [-74, 78],
      [74, 78]
    ];

    for (const [px, pz] of coords) {
      const pagoda = new THREE.Group();
      pagoda.position.set(px, 0, pz);

      const plinth = new THREE.Mesh(plinthGeo, obsidianMat);
      plinth.position.y = 0.26;
      pagoda.add(plinth);

      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2 + Math.PI / 8;
        const pillar = new THREE.Mesh(pillarGeo, lacquerMat);
        pillar.position.set(Math.cos(ang) * 4.1, 2.6, Math.sin(ang) * 4.1);
        pagoda.add(pillar);
      }

      const r1 = new THREE.Mesh(tier1RoofGeo, obsidianMat);
      r1.position.y = 5.5;
      pagoda.add(r1);
      const rim1 = new THREE.Mesh(tier1RimGeo, goldTrimMat);
      rim1.rotation.x = Math.PI / 2;
      rim1.position.y = 4.55;
      pagoda.add(rim1);

      const r2 = new THREE.Mesh(tier2RoofGeo, obsidianMat);
      r2.position.y = 7.6;
      pagoda.add(r2);
      const rim2 = new THREE.Mesh(tier2RimGeo, goldTrimMat);
      rim2.rotation.x = Math.PI / 2;
      rim2.position.y = 6.7;
      pagoda.add(rim2);

      const r3 = new THREE.Mesh(tier3RoofGeo, obsidianMat);
      r3.position.y = 9.65;
      pagoda.add(r3);
      const rim3 = new THREE.Mesh(tier3RimGeo, goldTrimMat);
      rim3.rotation.x = Math.PI / 2;
      rim3.position.y = 8.75;
      pagoda.add(rim3);

      const spire = new THREE.Mesh(spireGeo, goldTrimMat);
      spire.position.y = 11.65;
      pagoda.add(spire);

      const core = new THREE.Mesh(coreGeo, coreGlowMat);
      core.position.y = 2.65;
      pagoda.add(core);

      const coreRefl = new THREE.Mesh(coreGeo, reflGlowMat);
      coreRefl.position.y = -2.65;
      coreRefl.scale.set(1.4, 2.3, 1.4);
      pagoda.add(coreRefl);

      const rimRefl = new THREE.Mesh(tier1RimGeo, reflGlowMat);
      rimRefl.rotation.x = Math.PI / 2;
      rimRefl.position.y = -4.55;
      pagoda.add(rimRefl);

      root.add(pagoda);
    }

    this.scene.add(root);
  }

export function buildEightDirectionSacredLotusRing(this: LanternNightScene): void {
    const count = 48;
    const rng = mulberry32(80482026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const centers: Array<[number, number]> = [
      [-74, -68],
      [74, -68],
      [-74, 78],
      [74, 78]
    ];

    for (let i = 0; i < count; i++) {
      const cIdx = Math.floor(i / 12);
      const k = i % 12;
      const [cx, cz] = centers[cIdx];
      const ang = (k / 12) * Math.PI * 2 + (rng() - 0.5) * 0.12;
      const rad = 8.8 + (k % 2) * 3.2 + rng() * 1.2;
      const x = cx + Math.cos(ang) * rad;
      const z = cz + Math.sin(ang) * rad;
      const scale = 0.9 + rng() * 0.44;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.14 + rng() * 0.16;
      paramsArr[i * 4 + 2] = 0.34 + rng() * 0.34;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.48;
    }

    const identity = new THREE.Matrix4();
    const makeEightDirLotus80 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.eightDirLotusRingReflMat = mat;
      } else {
        this.eightDirLotusRingMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'EightDirectionSacredLotusRingRefls' : 'EightDirectionSacredLotusRing';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeEightDirLotus80(true));
    this.scene.add(makeEightDirLotus80(false));
    baseGeo.dispose();
  }

export function buildMilestoneCelestialOctagonCanopy(this: LanternNightScene): void {
    const count = 96;
    const rng = mulberry32(80962026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const sector = i % 8;
      const step = Math.floor(i / 8) / 11;
      const ang = (sector / 8) * Math.PI * 2 + (rng() - 0.5) * 0.28;
      const rad = 36.0 + step * 76.0 + (rng() - 0.5) * 6.0;
      const x = Math.cos(ang) * rad;
      const z = 5.0 + Math.sin(ang) * rad;
      const y = 28.0 + (1.0 - step * 0.45) * 44.0 + rng() * 20.0;
      const scale = 0.94 + rng() * 0.72;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.48 + rng() * 0.52;
      paramsArr[i * 4 + 3] = 0.7 + rng() * 0.58;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeOctagonCanopy80 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.milestoneOctagonCanopyReflMat = mat;
      } else {
        this.milestoneOctagonCanopyMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MilestoneCelestialOctagonCanopyRefls' : 'MilestoneCelestialOctagonCanopy';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeOctagonCanopy80(true));
    this.scene.add(makeOctagonCanopy80(false));
    baseGeo.dispose();
  }

export function buildOctagonalPagodaSteppingStoneCauseways(this: LanternNightScene): void {
    const root = new THREE.Group();
    root.name = 'OctagonalPagodaSteppingStoneCauseways';

    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x0c0a09,
      roughness: 0.88,
      metalness: 0.12
    });
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x191008,
      roughness: 0.64,
      metalness: 0.28
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffbc50
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98424,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const slabGeo = new THREE.BoxGeometry(1.75, 0.24, 1.55);
    const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 1.05, 6);
    const lanternGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.38, 6);

    const pairs: Array<[number, number, number, number]> = [
      [-56, -52, -74, -68],
      [56, -52, 74, -68],
      [-56, 64, -74, 78],
      [56, 64, 74, 78]
    ];

    for (const [x0, z0, x1, z1] of pairs) {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const nx = dx / len;
      const nz = dz / len;
      const px = -nz;
      const pz = nx;
      const yaw = Math.atan2(dx, dz);

      for (let s = 1; s <= 6; s++) {
        const t = s / 7;
        const sx = x0 + dx * t;
        const sz = z0 + dz * t;

        const slab = new THREE.Mesh(slabGeo, stoneMat);
        slab.position.set(sx, 0.14, sz);
        slab.rotation.y = yaw;
        root.add(slab);

        if (s % 2 === 0) {
          for (const side of [-1, 1]) {
            const lx = sx + px * side * 1.25;
            const lz = sz + pz * side * 1.25;

            const post = new THREE.Mesh(postGeo, postMat);
            post.position.set(lx, 0.58, lz);
            root.add(post);

            const lantern = new THREE.Mesh(lanternGeo, glowMat);
            lantern.position.set(lx, 1.24, lz);
            root.add(lantern);

            const refl = new THREE.Mesh(lanternGeo, reflGlowMat);
            refl.position.set(lx, -1.24, lz);
            refl.scale.set(1.15, 1.55, 1.15);
            root.add(refl);
          }
        }
      }
    }

    this.scene.add(root);
  }

export function buildFarOctagonalHorizonSilkCurtain(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(81642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    const quadCenters = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];

    for (let i = 0; i < count; i++) {
      const q = i % 4;
      const ang = quadCenters[q] + (rng() - 0.5) * 0.42;
      const rad = 106.0 + rng() * 32.0;
      const x = Math.cos(ang) * rad;
      const z = 5.0 + Math.sin(ang) * rad;
      const y = 16.0 + rng() * 46.0;
      const scale = 0.9 + rng() * 0.68;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.38 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.44 + rng() * 0.48;
      paramsArr[i * 4 + 3] = 0.66 + rng() * 0.56;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeFarOctSilk81 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.farOctSilkCurtainReflMat = mat;
      } else {
        this.farOctSilkCurtainMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FarOctagonalHorizonSilkCurtainRefls' : 'FarOctagonalHorizonSilkCurtain';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeFarOctSilk81(true));
    this.scene.add(makeFarOctSilk81(false));
    baseGeo.dispose();
  }

export function buildInnerMirrorLakeLotusArchways(this: LanternNightScene): void {
    const root = new THREE.Group();
    root.name = 'InnerMirrorLakeLotusArchways';

    const colMat = new THREE.MeshStandardMaterial({
      color: 0x0b0706,
      roughness: 0.82,
      metalness: 0.16
    });
    const beamMat = new THREE.MeshStandardMaterial({
      color: 0x191008,
      roughness: 0.62,
      metalness: 0.28
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffbe52
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98424,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const colGeo = new THREE.CylinderGeometry(0.18, 0.22, 4.8, 8);
    const beamGeo = new THREE.BoxGeometry(5.2, 0.28, 0.34);
    const lanternGeo = new THREE.CylinderGeometry(0.22, 0.18, 0.52, 8);

    const coords: Array<[number, number]> = [
      [-24, -24],
      [24, -24],
      [-24, 32],
      [24, 32]
    ];

    for (const [ax, az] of coords) {
      const arch = new THREE.Group();
      arch.position.set(ax, 0, az);
      arch.rotation.y = Math.atan2(-ax, 4 - az);

      for (const dx of [-1.85, 1.85]) {
        const col = new THREE.Mesh(colGeo, colMat);
        col.position.set(dx, 2.3, 0);
        arch.add(col);
      }

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 4.65;
      arch.add(beam);

      for (const lx of [-1.1, 0, 1.1]) {
        const lantern = new THREE.Mesh(lanternGeo, glowMat);
        lantern.position.set(lx, 4.12, 0);
        arch.add(lantern);

        const refl = new THREE.Mesh(lanternGeo, reflGlowMat);
        refl.position.set(lx, -4.12, 0);
        refl.scale.set(1.18, 1.75, 1.18);
        arch.add(refl);
      }

      root.add(arch);
    }

    this.scene.add(root);
  }

export function buildInnerArchwayLotusGarlands(this: LanternNightScene): void {
    const count = 32;
    const rng = mulberry32(82322026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const centers: Array<[number, number]> = [
      [-24, -24],
      [24, -24],
      [-24, 32],
      [24, 32]
    ];

    for (let i = 0; i < count; i++) {
      const cIdx = Math.floor(i / 8);
      const k = i % 8;
      const [cx, cz] = centers[cIdx];
      const ang = (k / 8) * Math.PI * 2 + (rng() - 0.5) * 0.16;
      const rad = 3.8 + (k % 2) * 1.9 + rng() * 0.8;
      const x = cx + Math.cos(ang) * rad;
      const z = cz + Math.sin(ang) * rad;
      const scale = 0.86 + rng() * 0.42;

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
    const makeInnerArchLotus82 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.innerArchLotusReflMat = mat;
      } else {
        this.innerArchLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'InnerArchwayLotusGarlandRefls' : 'InnerArchwayLotusGarlands';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeInnerArchLotus82(true));
    this.scene.add(makeInnerArchLotus82(false));
    baseGeo.dispose();
  }

export function buildCentralZenithGoldenCrown(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(82642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 6.0 + rng() * 32.0;
      const x = Math.cos(ang) * rad;
      const z = 4.0 + Math.sin(ang) * rad;
      const y = 38.0 + rng() * 48.0;
      const scale = 0.92 + rng() * 0.7;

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
    const makeCentralZenith82 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.centralZenithCrownReflMat = mat;
      } else {
        this.centralZenithCrownMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'CentralZenithGoldenCrownRefls' : 'CentralZenithGoldenCrown';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeCentralZenith82(true));
    this.scene.add(makeCentralZenith82(false));
    baseGeo.dispose();
  }

export function buildMidLowBrassLanternVeil(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(83642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.12;
      const rad = 24.0 + rng() * 44.0;
      const x = Math.cos(ang) * rad;
      const z = 4.0 + Math.sin(ang) * rad;
      const y = 12.0 + rng() * 22.0;
      const scale = 0.86 + rng() * 0.62;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.36 + rng() * 0.34;
      paramsArr[i * 4 + 2] = 0.44 + rng() * 0.48;
      paramsArr[i * 4 + 3] = 0.64 + rng() * 0.56;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeMidLowBrass83 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.midLowBrassVeilReflMat = mat;
      } else {
        this.midLowBrassVeilMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidLowBrassLanternVeilRefls' : 'MidLowBrassLanternVeil';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeMidLowBrass83(true));
    this.scene.add(makeMidLowBrass83(false));
    baseGeo.dispose();
  }

export function buildEastWestCeremonialBargePair(this: LanternNightScene): void {
    const root = new THREE.Group();
    root.name = 'EastWestCeremonialBargePair';

    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x0a0705,
      roughness: 0.82,
      metalness: 0.14
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x160e08,
      roughness: 0.65,
      metalness: 0.24
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffc054
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98424,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const hullGeo = new THREE.BoxGeometry(2.1, 0.42, 6.4);
    const roofGeo = new THREE.BoxGeometry(1.9, 0.2, 3.6);
    const postGeo = new THREE.CylinderGeometry(0.06, 0.07, 1.35, 6);
    const lanternGeo = new THREE.CylinderGeometry(0.2, 0.16, 0.44, 8);

    const configs: Array<{ baseX: number; baseZ: number; phase: number }> = [
      { baseX: -48, baseZ: 8, phase: 0.8 },
      { baseX: 48, baseZ: 8, phase: 3.94 }
    ];

    for (const cfg of configs) {
      const barge = new THREE.Group();
      barge.position.set(cfg.baseX, 0.02, cfg.baseZ);

      const hull = new THREE.Mesh(hullGeo, hullMat);
      hull.position.y = 0.22;
      barge.add(hull);

      const roof = new THREE.Mesh(roofGeo, canopyMat);
      roof.position.y = 1.65;
      barge.add(roof);

      for (const [px, pz] of [[-0.82, -1.55], [0.82, -1.55], [-0.82, 1.55], [0.82, 1.55]]) {
        const post = new THREE.Mesh(postGeo, canopyMat);
        post.position.set(px, 1.0, pz);
        barge.add(post);
      }

      for (const lz of [-2.6, 0, 2.6]) {
        const lantern = new THREE.Mesh(lanternGeo, glowMat);
        lantern.position.set(0, lz === 0 ? 2.02 : 1.12, lz);
        barge.add(lantern);

        const refl = new THREE.Mesh(lanternGeo, reflGlowMat);
        refl.position.set(0, -(lz === 0 ? 2.02 : 1.12), lz);
        refl.scale.set(1.2, 1.7, 1.2);
        barge.add(refl);
      }

      root.add(barge);
      this.ewCeremonialBargePair.push({
        group: barge,
        baseX: cfg.baseX,
        baseZ: cfg.baseZ,
        phase: cfg.phase
      });
    }

    this.scene.add(root);
  }
