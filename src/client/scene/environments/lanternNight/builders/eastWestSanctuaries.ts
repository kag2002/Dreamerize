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

export function buildGrandLagoonLanternBuoys(this: LanternNightScene): void {
    const parent = new THREE.Group();
    parent.name = 'GrandLagoonLanternBuoys';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#100906', roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb642' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7e1a',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const baseGeo = new THREE.CylinderGeometry(0.62, 0.76, 0.18, 8);
    const stemGeo = new THREE.CylinderGeometry(0.08, 0.11, 1.35, 6);
    const orbGeo = new THREE.CylinderGeometry(0.24, 0.18, 0.52, 8);
    const capGeo = new THREE.ConeGeometry(0.32, 0.22, 8);
    const finialGeo = new THREE.SphereGeometry(0.07, 6, 5);

    const coords: Array<[number, number]> = [
      [-26, -39],
      [-16, -45],
      [-5.5, -49.5],
      [5.5, -49.5],
      [16, -45],
      [26, -39]
    ];

    this.grandLagoonBuoys = [];
    for (let i = 0; i < coords.length; i++) {
      const [bx, bz] = coords[i];
      const buoy = new THREE.Group();

      const raft = new THREE.Mesh(baseGeo, darkWoodMat);
      raft.position.y = 0.08;
      buoy.add(raft);

      const stem = new THREE.Mesh(stemGeo, darkWoodMat);
      stem.position.y = 0.78;
      buoy.add(stem);

      const orb = new THREE.Mesh(orbGeo, glowMat);
      orb.position.y = 1.62;
      buoy.add(orb);

      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.y = 1.98;
      buoy.add(cap);

      const finial = new THREE.Mesh(finialGeo, brassMat);
      finial.position.y = 2.13;
      buoy.add(finial);

      const refl = new THREE.Mesh(orbGeo, reflMat);
      refl.position.y = -1.78;
      refl.scale.set(1.22, 2.3, 1.22);
      refl.renderOrder = 1;
      buoy.add(refl);

      buoy.position.set(bx, 0.02, bz);
      parent.add(buoy);
      this.grandLagoonBuoys.push({ group: buoy, phase: i * 1.15 });
    }

    this.scene.add(parent);
  }

export function buildNorthSouthAxisZenithLanterns(this: LanternNightScene): void {
    const count = 60;
    const rng = mulberry32(68992026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const z = -96.0 + t * 198.0 + (rng() - 0.5) * 6.0;
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (4.0 + rng() * 26.0);
      const y = 28.0 + rng() * 48.0;
      const scale = 0.92 + rng() * 0.68;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.48 + rng() * 0.52;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.58;

      tintArr[i] = 0.16 + rng() * 0.72;
    }

    const identity = new THREE.Matrix4();
    const makeNSAxisZenith = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.nsAxisZenithReflMat = mat;
      } else {
        this.nsAxisZenithMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'NorthSouthAxisZenithLanternRefls' : 'NorthSouthAxisZenithLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeNSAxisZenith(true));
    this.scene.add(makeNSAxisZenith(false));
    baseGeo.dispose();
  }

export function buildEastWestSanctuaryLanternPiers(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'EastWestSanctuaryLanternPiers';

    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x0b0806,
      roughness: 0.85,
      metalness: 0.1
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x1a1109,
      roughness: 0.65,
      metalness: 0.25
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffb84d
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98426,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const deckGeo = new THREE.BoxGeometry(6.8, 0.28, 3.6);
    const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 2.35, 8);
    const pilGeo = new THREE.CylinderGeometry(0.16, 0.18, 1.4, 8);
    const lanternGeo = new THREE.CylinderGeometry(0.24, 0.19, 0.56, 8);
    const capGeo = new THREE.ConeGeometry(0.38, 0.28, 8);
    const railGeo = new THREE.BoxGeometry(6.4, 0.09, 0.09);

    const sides = [-1, 1];
    for (const side of sides) {
      const pier = new THREE.Group();
      pier.position.set(side * 54, 0, 8);

      const deck = new THREE.Mesh(deckGeo, woodMat);
      deck.position.y = 0.42;
      pier.add(deck);

      for (const rz of [-1.55, 1.55]) {
        const rail = new THREE.Mesh(railGeo, trimMat);
        rail.position.set(0, 1.15, rz);
        pier.add(rail);
      }

      const corners: Array<[number, number]> = [
        [-3.0, -1.55],
        [3.0, -1.55],
        [-3.0, 1.55],
        [3.0, 1.55]
      ];
      for (const [cx, cz] of corners) {
        const piling = new THREE.Mesh(pilGeo, woodMat);
        piling.position.set(cx, -0.15, cz);
        pier.add(piling);

        const post = new THREE.Mesh(postGeo, trimMat);
        post.position.set(cx, 1.55, cz);
        pier.add(post);

        const lantern = new THREE.Mesh(lanternGeo, glowMat);
        lantern.position.set(cx, 2.52, cz);
        pier.add(lantern);

        const cap = new THREE.Mesh(capGeo, woodMat);
        cap.position.set(cx, 2.94, cz);
        pier.add(cap);

        const reflLantern = new THREE.Mesh(lanternGeo, reflGlowMat);
        reflLantern.position.set(cx, -2.52, cz);
        reflLantern.scale.set(1.15, 1.55, 1.15);
        pier.add(reflLantern);
      }

      group.add(pier);
    }

    this.scene.add(group);
  }

export function buildEastWestPierLotusStreams(this: LanternNightScene): void {
    const count = 32;
    const rng = mulberry32(69322026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const idxInSide = Math.floor(i / 2);
      const t = idxInSide / (count / 2 - 1);
      const x = side * (42.0 + rng() * 22.0);
      const z = -14.0 + t * 44.0 + (rng() - 0.5) * 4.5;
      const scale = 0.85 + rng() * 0.45;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.14 + rng() * 0.18;
      paramsArr[i * 4 + 2] = 0.32 + rng() * 0.36;
      paramsArr[i * 4 + 3] = 0.65 + rng() * 0.5;
    }

    const identity = new THREE.Matrix4();
    const makeEWPierLotus = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.ewPierLotusReflMat = mat;
      } else {
        this.ewPierLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'EastWestPierLotusStreamRefls' : 'EastWestPierLotusStreams';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeEWPierLotus(true));
    this.scene.add(makeEWPierLotus(false));
    baseGeo.dispose();
  }

export function buildEastWestApexGoldLanterns(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(69642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (34.0 + rng() * 42.0);
      const y = 22.0 + rng() * 46.0;
      const z = -42.0 + rng() * 96.0;
      const scale = 0.88 + rng() * 0.66;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.4 + rng() * 0.38;
      paramsArr[i * 4 + 2] = 0.45 + rng() * 0.5;
      paramsArr[i * 4 + 3] = 0.66 + rng() * 0.56;

      tintArr[i] = 0.14 + rng() * 0.74;
    }

    const identity = new THREE.Matrix4();
    const makeEWApexGold = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.ewApexGoldReflMat = mat;
      } else {
        this.ewApexGoldMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'EastWestApexGoldLanternRefls' : 'EastWestApexGoldLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeEWApexGold(true));
    this.scene.add(makeEWApexGold(false));
    baseGeo.dispose();
  }

export function buildGrandEastWestTwinLotusSanctuaries(this: LanternNightScene): void {
    const root = new THREE.Group();
    root.name = 'GrandEastWestTwinLotusSanctuaries';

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
      color: 0xffb444
    });
    const coreGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffd27a
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98020,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const plinthBaseGeo = new THREE.CylinderGeometry(6.8, 7.4, 0.55, 8);
    const plinthTopGeo = new THREE.CylinderGeometry(5.6, 6.2, 0.42, 8);
    const pillarGeo = new THREE.CylinderGeometry(0.18, 0.22, 4.4, 8);
    const lowerRoofGeo = new THREE.ConeGeometry(7.2, 2.2, 8);
    const lowerRimGeo = new THREE.TorusGeometry(6.8, 0.1, 6, 8);
    const upperRoofGeo = new THREE.ConeGeometry(4.8, 2.3, 8);
    const upperRimGeo = new THREE.TorusGeometry(4.5, 0.09, 6, 8);
    const spireGeo = new THREE.CylinderGeometry(0.06, 0.24, 2.1, 8);
    const coreGeo = new THREE.OctahedronGeometry(1.15, 1);
    const lanternGeo = new THREE.CylinderGeometry(0.26, 0.2, 0.62, 8);

    for (const side of [-1, 1]) {
      const pav = new THREE.Group();
      pav.position.set(side * 72, 0, 8);

      const pBase = new THREE.Mesh(plinthBaseGeo, obsidianMat);
      pBase.position.y = 0.26;
      pav.add(pBase);

      const pTop = new THREE.Mesh(plinthTopGeo, lacquerMat);
      pTop.position.y = 0.72;
      pav.add(pTop);

      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2 + Math.PI / 8;
        const px = Math.cos(ang) * 4.65;
        const pz = Math.sin(ang) * 4.65;
        const pillar = new THREE.Mesh(pillarGeo, lacquerMat);
        pillar.position.set(px, 3.1, pz);
        pav.add(pillar);

        const eaveLantern = new THREE.Mesh(lanternGeo, goldTrimMat);
        eaveLantern.position.set(Math.cos(ang) * 6.3, 4.7, Math.sin(ang) * 6.3);
        pav.add(eaveLantern);

        const eaveRefl = new THREE.Mesh(lanternGeo, reflGlowMat);
        eaveRefl.position.set(Math.cos(ang) * 6.3, -4.7, Math.sin(ang) * 6.3);
        eaveRefl.scale.set(1.2, 1.8, 1.2);
        pav.add(eaveRefl);
      }

      const lowerRoof = new THREE.Mesh(lowerRoofGeo, obsidianMat);
      lowerRoof.position.y = 6.2;
      pav.add(lowerRoof);

      const lowerRim = new THREE.Mesh(lowerRimGeo, goldTrimMat);
      lowerRim.rotation.x = Math.PI / 2;
      lowerRim.position.y = 5.15;
      pav.add(lowerRim);

      const upperRoof = new THREE.Mesh(upperRoofGeo, obsidianMat);
      upperRoof.position.y = 8.35;
      pav.add(upperRoof);

      const upperRim = new THREE.Mesh(upperRimGeo, goldTrimMat);
      upperRim.rotation.x = Math.PI / 2;
      upperRim.position.y = 7.25;
      pav.add(upperRim);

      const spire = new THREE.Mesh(spireGeo, goldTrimMat);
      spire.position.y = 10.4;
      pav.add(spire);

      const core = new THREE.Mesh(coreGeo, coreGlowMat);
      core.position.y = 2.8;
      pav.add(core);

      const coreRefl = new THREE.Mesh(coreGeo, reflGlowMat);
      coreRefl.position.y = -2.8;
      coreRefl.scale.set(1.4, 2.2, 1.4);
      pav.add(coreRefl);

      root.add(pav);
    }

    this.scene.add(root);
  }

export function buildEastWestSanctuaryLotusMandala(this: LanternNightScene): void {
    const count = 40;
    const rng = mulberry32(70402026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const side = i < 20 ? -1 : 1;
      const k = i % 20;
      const ang = (k / 20) * Math.PI * 2 + (rng() - 0.5) * 0.12;
      const rad = 10.5 + (k % 2) * 3.8 + rng() * 1.4;
      const x = side * 72.0 + Math.cos(ang) * rad;
      const z = 8.0 + Math.sin(ang) * rad;
      const scale = 0.92 + rng() * 0.42;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.14 + rng() * 0.16;
      paramsArr[i * 4 + 2] = 0.34 + rng() * 0.32;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.48;
    }

    const identity = new THREE.Matrix4();
    const makeEWMandala70 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.ewSanctuaryMandalaReflMat = mat;
      } else {
        this.ewSanctuaryMandalaMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'EastWestSanctuaryLotusMandalaRefls' : 'EastWestSanctuaryLotusMandala';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeEWMandala70(true));
    this.scene.add(makeEWMandala70(false));
    baseGeo.dispose();
  }

export function buildMilestoneCelestialEastWestRiver(this: LanternNightScene): void {
    const count = 80;
    const rng = mulberry32(70802026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const x = -92.0 + t * 184.0 + (rng() - 0.5) * 6.0;
      const arch = Math.sin(t * Math.PI);
      const y = 18.0 + arch * 36.0 + rng() * 20.0;
      const z = 8.0 + (rng() - 0.5) * 48.0;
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
    const makeEWCeRiver70 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.ewCelestialRiverReflMat = mat;
      } else {
        this.ewCelestialRiverMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MilestoneCelestialEastWestRiverRefls' : 'MilestoneCelestialEastWestRiver';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeEWCeRiver70(true));
    this.scene.add(makeEWCeRiver70(false));
    baseGeo.dispose();
  }

export function buildEastWestSanctuaryCausewaySteppingStones(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'EastWestSanctuaryCausewaySteppingStones';

    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x0c0a09,
      roughness: 0.88,
      metalness: 0.12
    });
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x191008,
      roughness: 0.65,
      metalness: 0.28
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffbc52
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98424,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const slabGeo = new THREE.BoxGeometry(1.55, 0.24, 1.95);
    const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 1.05, 6);
    const lanternGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.38, 6);

    for (const side of [-1, 1]) {
      for (let s = 0; s < 6; s++) {
        const x = side * (57.2 + s * 1.95);
        const slab = new THREE.Mesh(slabGeo, stoneMat);
        slab.position.set(x, 0.14, 8);
        group.add(slab);

        if (s % 2 === 0) {
          for (const dz of [-1.25, 1.25]) {
            const post = new THREE.Mesh(postGeo, postMat);
            post.position.set(x, 0.58, 8 + dz);
            group.add(post);

            const lantern = new THREE.Mesh(lanternGeo, glowMat);
            lantern.position.set(x, 1.24, 8 + dz);
            group.add(lantern);

            const refl = new THREE.Mesh(lanternGeo, reflGlowMat);
            refl.position.set(x, -1.24, 8 + dz);
            refl.scale.set(1.15, 1.55, 1.15);
            group.add(refl);
          }
        }
      }
    }

    this.scene.add(group);
  }

export function buildFarEastWestSilkCurtainLanterns(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(71642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (68.0 + rng() * 38.0);
      const y = 14.0 + rng() * 44.0;
      const z = -34.0 + rng() * 84.0;
      const scale = 0.86 + rng() * 0.64;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.38 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.44 + rng() * 0.48;
      paramsArr[i * 4 + 3] = 0.64 + rng() * 0.56;

      tintArr[i] = 0.16 + rng() * 0.72;
    }

    const identity = new THREE.Matrix4();
    const makeFarEWSilk71 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.farEWSilkCurtainReflMat = mat;
      } else {
        this.farEWSilkCurtainMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FarEastWestSilkCurtainLanternRefls' : 'FarEastWestSilkCurtainLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeFarEWSilk71(true));
    this.scene.add(makeFarEWSilk71(false));
    baseGeo.dispose();
  }

export function buildEastWestSanctuaryFlankBeacons(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'EastWestSanctuaryFlankBeacons';

    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x0a0807,
      roughness: 0.85,
      metalness: 0.14
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x180f08,
      roughness: 0.62,
      metalness: 0.28
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffc05c
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98624,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const baseGeo = new THREE.CylinderGeometry(1.1, 1.35, 0.55, 8);
    const mastGeo = new THREE.CylinderGeometry(0.18, 0.25, 4.8, 8);
    const housingGeo = new THREE.CylinderGeometry(0.46, 0.38, 0.96, 8);
    const roofGeo = new THREE.ConeGeometry(0.88, 0.62, 8);

    const coords: Array<[number, number]> = [
      [-72, -6],
      [-72, 22],
      [72, -6],
      [72, 22]
    ];

    for (const [bx, bz] of coords) {
      const beacon = new THREE.Group();
      beacon.position.set(bx, 0, bz);

      const base = new THREE.Mesh(baseGeo, stoneMat);
      base.position.y = 0.26;
      beacon.add(base);

      const mast = new THREE.Mesh(mastGeo, woodMat);
      mast.position.y = 2.75;
      beacon.add(mast);

      const housing = new THREE.Mesh(housingGeo, glowMat);
      housing.position.y = 5.42;
      beacon.add(housing);

      const roof = new THREE.Mesh(roofGeo, stoneMat);
      roof.position.y = 6.18;
      beacon.add(roof);

      const refl = new THREE.Mesh(housingGeo, reflGlowMat);
      refl.position.y = -5.42;
      refl.scale.set(1.25, 1.85, 1.25);
      beacon.add(refl);

      group.add(beacon);
    }

    this.scene.add(group);
  }

export function buildFarEastWestLotusGarland(this: LanternNightScene): void {
    const count = 32;
    const rng = mulberry32(72322026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const side = i < 16 ? -1 : 1;
      const k = i % 16;
      const t = k / 15;
      const arcAng = -Math.PI * 0.44 + t * Math.PI * 0.88;
      const rad = 16.5 + (k % 2) * 3.2 + rng() * 1.6;
      const x = side * (72.0 + Math.cos(arcAng) * rad);
      const z = 8.0 + Math.sin(arcAng) * rad;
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
    const makeFarEWGarland72 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.farEWLotusGarlandReflMat = mat;
      } else {
        this.farEWLotusGarlandMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FarEastWestLotusGarlandRefls' : 'FarEastWestLotusGarland';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeFarEWGarland72(true));
    this.scene.add(makeFarEWGarland72(false));
    baseGeo.dispose();
  }

export function buildCardinalZenithHaloLanterns(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(72642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.08;
      const rad = 58.0 + rng() * 28.0;
      const x = Math.cos(ang) * rad;
      const z = 5.0 + Math.sin(ang) * rad;
      const y = 34.0 + rng() * 44.0;
      const scale = 0.9 + rng() * 0.68;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.4 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.46 + rng() * 0.5;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.56;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeCardinalHalo72 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.cardinalZenithHaloReflMat = mat;
      } else {
        this.cardinalZenithHaloMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'CardinalZenithHaloLanternRefls' : 'CardinalZenithHaloLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeCardinalHalo72(true));
    this.scene.add(makeCardinalHalo72(false));
    baseGeo.dispose();
  }

export function buildMidHorizonEastWestBrassCrown(this: LanternNightScene): void {
    const count = 60;
    const rng = mulberry32(73602026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (46.0 + rng() * 52.0);
      const y = 18.0 + rng() * 38.0;
      const z = -48.0 + rng() * 108.0;
      const scale = 0.88 + rng() * 0.64;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.39 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.45 + rng() * 0.48;
      paramsArr[i * 4 + 3] = 0.66 + rng() * 0.56;

      tintArr[i] = 0.15 + rng() * 0.74;
    }

    const identity = new THREE.Matrix4();
    const makeMidHorizonEWBrass73 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.midHorizonEWBrassReflMat = mat;
      } else {
        this.midHorizonEWBrassMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidHorizonEastWestBrassCrownRefls' : 'MidHorizonEastWestBrassCrown';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeMidHorizonEWBrass73(true));
    this.scene.add(makeMidHorizonEWBrass73(false));
    baseGeo.dispose();
  }

export function buildEastWestSanctuaryMoonLanternBridges(this: LanternNightScene): void {
    const root = new THREE.Group();
    root.name = 'EastWestSanctuaryMoonLanternBridges';

    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x0b0705,
      roughness: 0.82,
      metalness: 0.14
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x1a1008,
      roughness: 0.62,
      metalness: 0.28
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffba4d
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98424,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const plankGeo = new THREE.BoxGeometry(2.2, 0.16, 0.96);
    const postGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.92, 6);
    const lanternGeo = new THREE.CylinderGeometry(0.16, 0.13, 0.34, 6);

    const placements: Array<[number, number]> = [
      [-72, -0.5],
      [-72, 16.5],
      [72, -0.5],
      [72, 16.5]
    ];

    for (const [bx, bz] of placements) {
      const bridge = new THREE.Group();
      bridge.position.set(bx, 0, bz);

      const segs = 9;
      for (let s = 0; s < segs; s++) {
        const u = s / (segs - 1);
        const dz = (u - 0.5) * 8.2;
        const archY = 0.45 + Math.sin(u * Math.PI) * 1.45;
        const slope = Math.cos(u * Math.PI) * 0.36;

        const plank = new THREE.Mesh(plankGeo, woodMat);
        plank.position.set(0, archY, dz);
        plank.rotation.x = -slope;
        bridge.add(plank);

        if (s === 1 || s === 4 || s === 7) {
          for (const dx of [-1.02, 1.02]) {
            const post = new THREE.Mesh(postGeo, railMat);
            post.position.set(dx, archY + 0.48, dz);
            bridge.add(post);

            const lantern = new THREE.Mesh(lanternGeo, glowMat);
            lantern.position.set(dx, archY + 1.06, dz);
            bridge.add(lantern);

            const refl = new THREE.Mesh(lanternGeo, reflGlowMat);
            refl.position.set(dx, -(archY + 1.06), dz);
            refl.scale.set(1.15, 1.65, 1.15);
            bridge.add(refl);
          }
        }
      }

      root.add(bridge);
    }

    this.scene.add(root);
  }

export function buildEastWestMoonBridgeLotusDrift(this: LanternNightScene): void {
    const count = 28;
    const rng = mulberry32(74282026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const side = i < 14 ? -1 : 1;
      const isNorth = i % 2 === 0;
      const cx = side * 72.0;
      const cz = isNorth ? -0.5 : 16.5;
      const x = cx + (rng() - 0.5) * 10.5;
      const z = cz + (rng() - 0.5) * 9.5;
      const scale = 0.84 + rng() * 0.42;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.14 + rng() * 0.16;
      paramsArr[i * 4 + 2] = 0.32 + rng() * 0.34;
      paramsArr[i * 4 + 3] = 0.65 + rng() * 0.48;
    }

    const identity = new THREE.Matrix4();
    const makeEWMoonLotus74 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.ewMoonBridgeLotusReflMat = mat;
      } else {
        this.ewMoonBridgeLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'EastWestMoonBridgeLotusDriftRefls' : 'EastWestMoonBridgeLotusDrift';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeEWMoonLotus74(true));
    this.scene.add(makeEWMoonLotus74(false));
    baseGeo.dispose();
  }

export function buildUpperZenithAmberSilkVeil(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(74642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.12;
      const rad = 26.0 + rng() * 68.0;
      const x = Math.cos(ang) * rad;
      const z = 4.0 + Math.sin(ang) * rad;
      const y = 46.0 + rng() * 42.0;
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
    const makeUpperZenithVeil74 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.upperZenithAmberVeilReflMat = mat;
      } else {
        this.upperZenithAmberVeilMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'UpperZenithAmberSilkVeilRefls' : 'UpperZenithAmberSilkVeil';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeUpperZenithVeil74(true));
    this.scene.add(makeUpperZenithVeil74(false));
    baseGeo.dispose();
  }

export function buildEastWestSanctuaryViewingPlatforms(this: LanternNightScene): void {
    const root = new THREE.Group();
    root.name = 'EastWestSanctuaryViewingPlatforms';

    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x0b0806,
      roughness: 0.84,
      metalness: 0.14
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x191008,
      roughness: 0.62,
      metalness: 0.26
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

    const deckGeo = new THREE.CylinderGeometry(3.6, 3.9, 0.32, 8);
    const postGeo = new THREE.CylinderGeometry(0.09, 0.11, 1.85, 6);
    const lanternGeo = new THREE.CylinderGeometry(0.2, 0.16, 0.46, 6);
    const capGeo = new THREE.ConeGeometry(0.32, 0.24, 6);

    for (const side of [-1, 1]) {
      const plat = new THREE.Group();
      plat.position.set(side * 84.5, 0, 8);

      const deck = new THREE.Mesh(deckGeo, woodMat);
      deck.position.y = 0.32;
      plat.add(deck);

      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
        const px = Math.cos(ang) * 2.95;
        const pz = Math.sin(ang) * 2.95;

        const post = new THREE.Mesh(postGeo, trimMat);
        post.position.set(px, 1.25, pz);
        plat.add(post);

        const lantern = new THREE.Mesh(lanternGeo, glowMat);
        lantern.position.set(px, 2.28, pz);
        plat.add(lantern);

        const cap = new THREE.Mesh(capGeo, woodMat);
        cap.position.set(px, 2.64, pz);
        plat.add(cap);

        const refl = new THREE.Mesh(lanternGeo, reflGlowMat);
        refl.position.set(px, -2.28, pz);
        refl.scale.set(1.15, 1.65, 1.15);
        plat.add(refl);
      }

      root.add(plat);
    }

    this.scene.add(root);
  }

export function buildDiagonalQuadrantGoldLanterns(this: LanternNightScene): void {
    const count = 64;
    const rng = mulberry32(75642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    const quadCenters = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];

    for (let i = 0; i < count; i++) {
      const q = i % 4;
      const ang = quadCenters[q] + (rng() - 0.5) * 0.52;
      const rad = 42.0 + rng() * 50.0;
      const x = Math.cos(ang) * rad;
      const z = 4.0 + Math.sin(ang) * rad;
      const y = 20.0 + rng() * 48.0;
      const scale = 0.9 + rng() * 0.68;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.4 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.46 + rng() * 0.5;
      paramsArr[i * 4 + 3] = 0.66 + rng() * 0.58;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeDiagQuadGold75 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.diagQuadGoldReflMat = mat;
      } else {
        this.diagQuadGoldMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'DiagonalQuadrantGoldLanternRefls' : 'DiagonalQuadrantGoldLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeDiagQuadGold75(true));
    this.scene.add(makeDiagQuadGold75(false));
    baseGeo.dispose();
  }
