import * as THREE from 'three';
import {
  createHoaDangMaterial,
  createHoaDangRippleMaterial
} from '../../../shaders/lanternNightShader';
import {
  createVietnameseCurvedRoofGeometry
} from '../../vietnam/vietnamGeometryHelpers';
import {
  LanternNightScene,
  createHoaDangGeometry,
  mulberry32
} from '../LanternNightScene';

export function buildQuietTeaRafts(this: LanternNightScene): void {
    this.quietTeaRafts = [];
    const root = new THREE.Group();
    root.name = 'QuietTeaRafts';

    const woodMat = new THREE.MeshStandardMaterial({ color: '#150e0a', roughness: 0.9 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffab38' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const spots: Array<[number, number, number, number]> = [
      [-26, 4, 0.35, 0.9],
      [26, -16, -0.55, 3.8]
    ];

    const deckGeo = new THREE.BoxGeometry(2.2, 0.16, 4.4);
    const canopyGeo = new THREE.CylinderGeometry(0.85, 0.85, 2.0, 8, 1, true, -Math.PI * 0.5, Math.PI);
    canopyGeo.rotateZ(Math.PI / 2);
    canopyGeo.rotateY(Math.PI / 2);
    const orbGeo = new THREE.SphereGeometry(0.16, 8, 6);

    for (const [rx, rz, rotY, phase] of spots) {
      const g = new THREE.Group();
      const deck = new THREE.Mesh(deckGeo, woodMat);
      deck.position.y = 0.08;
      g.add(deck);

      const canopy = new THREE.Mesh(canopyGeo, woodMat);
      canopy.position.set(0, 0.45, 0.25);
      g.add(canopy);

      const orb = new THREE.Mesh(orbGeo, glowMat);
      orb.position.set(0, 0.95, -1.75);
      g.add(orb);

      const refl = new THREE.Mesh(orbGeo, reflMat);
      refl.position.set(0, -1.05, -1.75);
      refl.scale.set(1.15, 1.85, 1.15);
      refl.renderOrder = 1;
      g.add(refl);

      g.position.set(rx, 0.02, rz);
      g.rotation.y = rotY;
      root.add(g);
      this.quietTeaRafts.push({ group: g, phase });
    }

    this.scene.add(root);
  }

export function buildLanternWorkshopRaft(this: LanternNightScene): void {
    const hut = new THREE.Group();
    hut.name = 'LanternWorkshopRaft';
    const mats = this.sharedMats!;

    // Timber raft deck + stone mooring plinths & submerged pilings
    const raft = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.24, 4.6), mats.wetPierWood);
    raft.position.y = 0.14;
    hut.add(raft);

    const pilingGeo = new THREE.CylinderGeometry(0.11, 0.14, 1.8, 7);
    for (const px of [-2.75, 2.75]) {
      for (const pz of [-2.05, 2.05]) {
        const piling = new THREE.Mesh(pilingGeo, mats.carvedTimber);
        piling.position.set(px, -0.45, pz);
        hut.add(piling);
      }
    }

    const walls = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.25, 3.0), mats.carvedTimber);
    walls.position.set(0, 1.38, -0.15);
    hut.add(walls);

    // Corner timber columns & front veranda railing
    const postGeo = new THREE.CylinderGeometry(0.085, 0.10, 2.45, 7);
    for (const px of [-2.18, 2.18]) {
      for (const pz of [-1.68, 1.48]) {
        const post = new THREE.Mesh(postGeo, mats.carvedTimber);
        post.position.set(px, 1.48, pz);
        hut.add(post);
      }
    }

    // Sweeping upturned curved Vietnamese roof (replaces sharp black pyramid!)
    const roofGeo = createVietnameseCurvedRoofGeometry(6.6, 5.4, 2.4, 1.1, 1.55, 0.36, 8, 6);
    const roof = new THREE.Mesh(roofGeo, mats.pagodaRoof);
    roof.position.set(0, 2.52, -0.1);
    hut.add(roof);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.14, 0.22), mats.burnishedBrass);
    ridge.position.set(0, 4.08, -0.1);
    hut.add(ridge);

    // Recessed glowing shoji lattice windows with 3D wooden mullions on front AND side walls!
    const frontWin = this.createRecessedLatticeWindowGroup(2.15, 1.05, 5, 3);
    frontWin.position.set(0, 1.46, 1.38);
    hut.add(frontWin);

    for (const side of [-1, 1]) {
      const sideWin = this.createRecessedLatticeWindowGroup(1.35, 0.92, 3, 3);
      sideWin.position.set(side * 2.13, 1.46, -0.15);
      sideWin.rotation.y = side * Math.PI * 0.5;
      hut.add(sideWin);
    }

    // 3 glowing 3D Hoi An silk lanterns under the front eaves + soft rippled reflections
    for (const [idx, lx] of ([-1.45, 0.0, 1.45] as const).entries()) {
      const l = this.createSilkLanternUnit(0.16, 0.36, idx === 1 ? 'garlic' : 'pumpkin', idx === 1 ? mats.silkCrimson : mats.silkAmber, true);
      l.position.set(lx, 2.16, 1.75);
      hut.add(l);

      const lr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 1.25, 6), mats.waterReflColumn);
      lr.position.set(lx, -1.75, 1.75);
      lr.renderOrder = 1;
      hut.add(lr);
    }

    const winRefl = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.6), mats.waterReflColumn);
    winRefl.position.set(0, -1.35, 1.42);
    winRefl.renderOrder = 1;
    hut.add(winRefl);

    hut.position.set(-22, 0.02, 18);
    hut.rotation.y = 0.55;
    this.scene.add(hut);
    this.workshopRaft = hut;
  }

export function buildTeaHouseBoatRaft(this: LanternNightScene): void {
    const tea = new THREE.Group();
    tea.name = 'TeaHouseBoatRaft';
    const mats = this.sharedMats!;

    const raft = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.24, 4.6), mats.wetPierWood);
    raft.position.y = 0.14;
    tea.add(raft);

    const pilingGeo = new THREE.CylinderGeometry(0.11, 0.14, 1.8, 7);
    for (const px of [-2.75, 2.75]) {
      for (const pz of [-2.05, 2.05]) {
        const piling = new THREE.Mesh(pilingGeo, mats.carvedTimber);
        piling.position.set(px, -0.45, pz);
        tea.add(piling);
      }
    }

    const walls = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.25, 3.0), mats.carvedTimber);
    walls.position.set(0, 1.38, -0.15);
    tea.add(walls);

    const postGeo = new THREE.CylinderGeometry(0.085, 0.10, 2.45, 7);
    for (const px of [-2.18, 2.18]) {
      for (const pz of [-1.68, 1.48]) {
        const post = new THREE.Mesh(postGeo, mats.carvedTimber);
        post.position.set(px, 1.48, pz);
        tea.add(post);
      }
    }

    const roofGeo = createVietnameseCurvedRoofGeometry(6.6, 5.4, 2.4, 1.1, 1.55, 0.36, 8, 6);
    const roof = new THREE.Mesh(roofGeo, mats.pagodaRoof);
    roof.position.set(0, 2.52, -0.1);
    tea.add(roof);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.14, 0.22), mats.burnishedBrass);
    ridge.position.set(0, 4.08, -0.1);
    tea.add(ridge);

    const frontWin = this.createRecessedLatticeWindowGroup(2.15, 1.05, 5, 3);
    frontWin.position.set(0, 1.46, 1.38);
    tea.add(frontWin);

    for (const side of [-1, 1]) {
      const sideWin = this.createRecessedLatticeWindowGroup(1.35, 0.92, 3, 3);
      sideWin.position.set(side * 2.13, 1.46, -0.15);
      sideWin.rotation.y = side * Math.PI * 0.5;
      tea.add(sideWin);
    }

    for (const [idx, lx] of ([-1.45, 0.0, 1.45] as const).entries()) {
      const l = this.createSilkLanternUnit(0.16, 0.36, idx === 1 ? 'garlic' : 'pumpkin', idx === 1 ? mats.silkCrimson : mats.silkAmber, true);
      l.position.set(lx, 2.16, 1.75);
      tea.add(l);

      const lr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 1.25, 6), mats.waterReflColumn);
      lr.position.set(lx, -1.75, 1.75);
      lr.renderOrder = 1;
      tea.add(lr);
    }

    const winRefl = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.6), mats.waterReflColumn);
    winRefl.position.set(0, -1.35, 1.42);
    winRefl.renderOrder = 1;
    tea.add(winRefl);

    tea.position.set(22, 0.02, 18);
    tea.rotation.y = -0.55;
    this.scene.add(tea);
    this.teaHouseRaft = tea;
  }

export function buildOuterSanctuaryRipples(this: LanternNightScene): void {
    const count = 24;
    const rng = mulberry32(34352026);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      let sx: number;
      let sz: number;
      let sc: number;
      if (i < 10) {
        const ang = (i / 10) * Math.PI * 2;
        sx = 34 + Math.cos(ang) * 5.8;
        sz = -6 + Math.sin(ang) * 5.8;
        sc = 1.15 + rng() * 0.45;
      } else if (i < 20) {
        const ang = ((i - 10) / 10) * Math.PI * 2;
        sx = -46 + Math.cos(ang) * 6.2;
        sz = -12 + Math.sin(ang) * 6.2;
        sc = 1.15 + rng() * 0.45;
      } else {
        const ang = ((i - 20) / 4) * Math.PI * 2 + 0.4;
        sx = 34 + Math.cos(ang) * 4.5;
        sz = -24 + Math.sin(ang) * 4.5;
        sc = 1.65 + rng() * 0.45;
      }
      basePosArr[i * 4 + 0] = sx;
      basePosArr[i * 4 + 1] = 0.0;
      basePosArr[i * 4 + 2] = sz;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = 0.0;
      paramsArr[i * 4 + 3] = 0.0;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.outerSanctuaryRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.outerSanctuaryRippleMat, count);
    inst.name = 'OuterSanctuaryRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

export function buildEastViewingPavilionRaft(this: LanternNightScene): void {
    const raft = new THREE.Group();
    raft.name = 'EastViewingPavilionRaft';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#110a07', roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: '#ffb544' });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: '#ff801a',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    // Floating timber deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 5.6), darkWoodMat);
    deck.position.y = 0.14;
    raft.add(deck);

    // 4 corner posts + hanging brass lanterns + vertical mirror reflections
    const postGeo = new THREE.CylinderGeometry(0.09, 0.11, 2.75, 6);
    const lanternGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.42, 7);
    const capGeo = new THREE.ConeGeometry(0.24, 0.18, 7);
    const corners: Array<[number, number]> = [
      [-2.35, -2.35],
      [2.35, -2.35],
      [-2.35, 2.35],
      [2.35, 2.35]
    ];

    for (const [cx, cz] of corners) {
      const post = new THREE.Mesh(postGeo, darkWoodMat);
      post.position.set(cx, 1.52, cz);
      raft.add(post);

      const orb = new THREE.Mesh(lanternGeo, lanternGlowMat);
      orb.position.set(cx, 2.52, cz);
      raft.add(orb);

      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.set(cx, 2.82, cz);
      raft.add(cap);

      const refl = new THREE.Mesh(lanternGeo, reflGlowMat);
      refl.position.set(cx, -2.65, cz);
      refl.scale.set(1.18, 2.2, 1.18);
      refl.renderOrder = 1;
      raft.add(refl);
    }

    // Low dark-wood perimeter eaves beam & dark pitched canopy
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 1.15, 4), darkWoodMat);
    roof.position.y = 3.45;
    roof.rotation.y = Math.PI / 4;
    raft.add(roof);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 5), brassMat);
    finial.position.y = 4.08;
    raft.add(finial);

    // Central low lotus-candle offering table
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 0.42, 8), darkWoodMat);
    table.position.y = 0.45;
    raft.add(table);

    const centerFlame = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 5), lanternGlowMat);
    centerFlame.position.y = 0.76;
    raft.add(centerFlame);

    raft.position.set(34, 0.02, -24);
    raft.rotation.y = -0.32;
    this.eastPavilionRaft = raft;
    this.scene.add(raft);
  }

export function buildWestViewingPavilionRaft(this: LanternNightScene): void {
    const raft = new THREE.Group();
    raft.name = 'WestViewingPavilionRaft';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#110a07', roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: '#ffb544' });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: '#ff801a',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 5.6), darkWoodMat);
    deck.position.y = 0.14;
    raft.add(deck);

    const postGeo = new THREE.CylinderGeometry(0.09, 0.11, 2.75, 6);
    const lanternGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.42, 7);
    const capGeo = new THREE.ConeGeometry(0.24, 0.18, 7);
    const corners: Array<[number, number]> = [
      [-2.35, -2.35],
      [2.35, -2.35],
      [-2.35, 2.35],
      [2.35, 2.35]
    ];

    for (const [cx, cz] of corners) {
      const post = new THREE.Mesh(postGeo, darkWoodMat);
      post.position.set(cx, 1.52, cz);
      raft.add(post);

      const orb = new THREE.Mesh(lanternGeo, lanternGlowMat);
      orb.position.set(cx, 2.52, cz);
      raft.add(orb);

      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.set(cx, 2.82, cz);
      raft.add(cap);

      const refl = new THREE.Mesh(lanternGeo, reflGlowMat);
      refl.position.set(cx, -2.65, cz);
      refl.scale.set(1.18, 2.2, 1.18);
      refl.renderOrder = 1;
      raft.add(refl);
    }

    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 1.15, 4), darkWoodMat);
    roof.position.y = 3.45;
    roof.rotation.y = Math.PI / 4;
    raft.add(roof);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 5), brassMat);
    finial.position.y = 4.08;
    raft.add(finial);

    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 0.42, 8), darkWoodMat);
    table.position.y = 0.45;
    raft.add(table);

    const centerFlame = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 5), lanternGlowMat);
    centerFlame.position.y = 0.76;
    raft.add(centerFlame);

    raft.position.set(-34, 0.02, -24);
    raft.rotation.y = 0.32;
    this.westPavilionRaft = raft;
    this.scene.add(raft);
  }

export function buildGrandLagoonMirrorGate(this: LanternNightScene): void {
    const gate = new THREE.Group();
    gate.name = 'GrandLagoonMirrorGate';
    const mats = this.sharedMats!;

    const pillarPositions = [-7.2, -2.8, 2.8, 7.2];
    const outerPillarGeo = new THREE.CylinderGeometry(0.18, 0.24, 5.4, 8);
    const innerPillarGeo = new THREE.CylinderGeometry(0.24, 0.30, 6.8, 8);
    const plinthGeo = new THREE.CylinderGeometry(0.42, 0.56, 0.95, 8);

    for (let i = 0; i < pillarPositions.length; i++) {
      const px = pillarPositions[i];
      const isInner = i === 1 || i === 2;
      const h = isInner ? 6.8 : 5.4;

      const plinth = new THREE.Mesh(plinthGeo, mats.stoneMasonry);
      plinth.position.set(px, 0.05, 0);
      gate.add(plinth);

      const pillar = new THREE.Mesh(isInner ? innerPillarGeo : outerPillarGeo, mats.carvedTimber);
      pillar.position.set(px, h * 0.5, 0);
      gate.add(pillar);
    }

    const centerBeam = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 0.52), mats.carvedTimber);
    centerBeam.position.set(0, 6.2, 0);
    gate.add(centerBeam);

    const centerRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(9.2, 2.4, 6.8, 0.55, 1.25, 0.42, 8, 4),
      mats.pagodaRoof
    );
    centerRoof.position.set(0, 6.55, 0);
    gate.add(centerRoof);

    const centerRidge = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.20, 0.26), mats.darkRidgeTile);
    centerRidge.position.set(0, 7.82, 0);
    gate.add(centerRidge);

    for (const sx of [-5.0, 5.0]) {
      const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.28, 0.42), mats.carvedTimber);
      sideBeam.position.set(sx, 4.85, 0);
      gate.add(sideBeam);

      const sideRoof = new THREE.Mesh(
        createVietnameseCurvedRoofGeometry(5.6, 1.9, 4.2, 0.45, 0.95, 0.30, 6, 4),
        mats.pagodaRoof
      );
      sideRoof.position.set(sx, 5.05, 0);
      gate.add(sideRoof);
    }

    const lanternSpecs: Array<[number, number]> = [
      [-6.0, 4.15],
      [-4.0, 4.15],
      [-1.5, 5.35],
      [1.5, 5.35],
      [4.0, 4.15],
      [6.0, 4.15]
    ];

    for (const [idx, [lx, ly]] of lanternSpecs.entries()) {
      const orb = this.createSilkLanternUnit(0.22, 0.48, 'garlic', idx % 2 === 0 ? mats.silkAmber : mats.silkCrimson, true);
      orb.position.set(lx, ly, 0);
      gate.add(orb);

      const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 1.8, 6), mats.waterReflColumn);
      refl.position.set(lx, -ly * 0.95, 0);
      refl.renderOrder = 1;
      gate.add(refl);
    }

    gate.position.set(0, 0, -56);
    this.scene.add(gate);
  }

export function buildCeremonialLanternBellTower(this: LanternNightScene): void {
    const tower = new THREE.Group();
    tower.name = 'CeremonialLanternBellTower';
    const mats = this.sharedMats!;

    this.addMossyRockFoundation(tower, 0, 0, 2.8, 6, 801);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.65, 0.85, 8), mats.stoneMasonry);
    base.position.y = 0.08;
    tower.add(base);

    const pillarGeo = new THREE.CylinderGeometry(0.13, 0.16, 4.6, 8);
    const offsets: Array<[number, number]> = [
      [-1.35, -1.35],
      [1.35, -1.35],
      [-1.35, 1.35],
      [1.35, 1.35]
    ];
    for (const [ox, oz] of offsets) {
      const p = new THREE.Mesh(pillarGeo, mats.carvedTimber);
      p.position.set(ox, 2.65, oz);
      tower.add(p);
    }

    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 0.92, 10), mats.burnishedBrass);
    bell.position.y = 3.15;
    tower.add(bell);

    const lowerRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(5.6, 5.6, 1.6, 1.6, 1.15, 0.38, 6, 6),
      mats.pagodaRoof
    );
    lowerRoof.position.y = 4.85;
    tower.add(lowerRoof);

    const upperRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(3.6, 3.6, 0.35, 0.35, 1.05, 0.28, 5, 5),
      mats.pagodaRoof
    );
    upperRoof.position.y = 5.90;
    tower.add(upperRoof);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mats.burnishedBrass);
    finial.position.y = 7.05;
    tower.add(finial);

    for (const [ox, oz] of offsets) {
      const lx = ox * 1.24;
      const lz = oz * 1.24;

      const orb = this.createSilkLanternUnit(0.18, 0.40, 'pumpkin', mats.silkAmber, true);
      orb.position.set(lx, 4.45, lz);
      tower.add(orb);

      const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 1.55, 6), mats.waterReflColumn);
      refl.position.set(lx, -4.35, lz);
      refl.renderOrder = 1;
      tower.add(refl);
    }

    tower.position.set(18, 0, -58);
    this.scene.add(tower);
  }

export function buildCeremonialLanternDrumTower(this: LanternNightScene): void {
    const tower = new THREE.Group();
    tower.name = 'CeremonialLanternDrumTower';
    const mats = this.sharedMats!;
    const drumMat = new THREE.MeshStandardMaterial({ color: '#6b1c12', roughness: 0.52, metalness: 0.22 });

    this.addMossyRockFoundation(tower, 0, 0, 2.8, 6, 802);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.65, 0.85, 8), mats.stoneMasonry);
    base.position.y = 0.08;
    tower.add(base);

    const pillarGeo = new THREE.CylinderGeometry(0.13, 0.16, 4.6, 8);
    const offsets: Array<[number, number]> = [
      [-1.35, -1.35],
      [1.35, -1.35],
      [-1.35, 1.35],
      [1.35, 1.35]
    ];
    for (const [ox, oz] of offsets) {
      const p = new THREE.Mesh(pillarGeo, mats.carvedTimber);
      p.position.set(ox, 2.65, oz);
      tower.add(p);
    }

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.96, 12), drumMat);
    drum.rotation.z = Math.PI / 2;
    drum.position.y = 3.15;
    tower.add(drum);

    const lowerRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(5.6, 5.6, 1.6, 1.6, 1.15, 0.38, 6, 6),
      mats.pagodaRoof
    );
    lowerRoof.position.y = 4.85;
    tower.add(lowerRoof);

    const upperRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(3.6, 3.6, 0.35, 0.35, 1.05, 0.28, 5, 5),
      mats.pagodaRoof
    );
    upperRoof.position.y = 5.90;
    tower.add(upperRoof);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mats.burnishedBrass);
    finial.position.y = 7.05;
    tower.add(finial);

    for (const [ox, oz] of offsets) {
      const lx = ox * 1.24;
      const lz = oz * 1.24;

      const orb = this.createSilkLanternUnit(0.18, 0.40, 'pumpkin', mats.silkAmber, true);
      orb.position.set(lx, 4.45, lz);
      tower.add(orb);

      const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 1.55, 6), mats.waterReflColumn);
      refl.position.set(lx, -4.35, lz);
      refl.renderOrder = 1;
      tower.add(refl);
    }

    tower.position.set(-18, 0, -58);
    this.scene.add(tower);
  }

export function buildDrumBellTowerBridgeWalkways(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'DrumBellTowerBridgeWalkways';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0f0906', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb544' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const plankGeo = new THREE.BoxGeometry(1.18, 0.14, 1.35);
    const postGeo = new THREE.CylinderGeometry(0.065, 0.08, 1.35, 6);
    const orbGeo = new THREE.CylinderGeometry(0.13, 0.10, 0.30, 7);
    const capGeo = new THREE.ConeGeometry(0.18, 0.13, 7);

    for (const side of [-1, 1]) {
      const steps = 9;
      for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1);
        const x = side * (7.6 + t * 8.6);
        const z = -56.2 - t * 1.6;
        const archY = 0.28 + Math.sin(t * Math.PI) * 0.95;

        const plank = new THREE.Mesh(plankGeo, darkWoodMat);
        plank.position.set(x, archY, z);
        plank.rotation.z = side * Math.cos(t * Math.PI) * 0.18;
        group.add(plank);

        if (i === 2 || i === 6) {
          for (const rz of [-0.62, 0.62]) {
            const post = new THREE.Mesh(postGeo, darkWoodMat);
            post.position.set(x, archY + 0.68, z + rz);
            group.add(post);

            const orb = new THREE.Mesh(orbGeo, glowMat);
            orb.position.set(x, archY + 1.38, z + rz);
            group.add(orb);

            const cap = new THREE.Mesh(capGeo, brassMat);
            cap.position.set(x, archY + 1.58, z + rz);
            group.add(cap);

            const refl = new THREE.Mesh(orbGeo, reflMat);
            refl.position.set(x, -(archY + 1.38) * 0.95, z + rz);
            refl.scale.set(1.15, 2.0, 1.15);
            refl.renderOrder = 1;
            group.add(refl);
          }
        }
      }
    }

    this.scene.add(group);
  }

export function buildSouthSanctuaryLanternPagoda(this: LanternNightScene): void {
    const pagoda = new THREE.Group();
    pagoda.name = 'SouthSanctuaryLanternPagoda';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.36, metalness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb542' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    // Dark timber plinth resting on the black mirror water
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.52, 4.4), darkWoodMat);
    plinth.position.y = 0.22;
    pagoda.add(plinth);

    const tiers: Array<{ y: number; bodyW: number; bodyH: number; roofR: number; roofH: number }> = [
      { y: 1.45, bodyW: 2.5, bodyH: 1.9, roofR: 3.15, roofH: 0.92 },
      { y: 3.65, bodyW: 1.95, bodyH: 1.55, roofR: 2.48, roofH: 0.82 },
      { y: 5.55, bodyW: 1.42, bodyH: 1.25, roofR: 1.88, roofH: 0.78 }
    ];

    for (const tier of tiers) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(tier.bodyW, tier.bodyH, tier.bodyW), darkWoodMat);
      body.position.y = tier.y;
      pagoda.add(body);

      const glow = new THREE.Mesh(
        new THREE.BoxGeometry(tier.bodyW * 0.76, tier.bodyH * 0.62, tier.bodyW * 0.76),
        glowMat
      );
      glow.position.y = tier.y;
      pagoda.add(glow);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(tier.roofR, tier.roofH, 4), darkWoodMat);
      roof.position.y = tier.y + tier.bodyH * 0.5 + tier.roofH * 0.46;
      roof.rotation.y = Math.PI / 4;
      pagoda.add(roof);

      const refl = new THREE.Mesh(
        new THREE.BoxGeometry(tier.bodyW * 0.82, tier.bodyH * 0.95, tier.bodyW * 0.82),
        reflMat
      );
      refl.position.y = -tier.y * 0.96;
      refl.renderOrder = 1;
      pagoda.add(refl);
    }

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 1.25, 7), brassMat);
    spire.position.y = 7.42;
    pagoda.add(spire);

    pagoda.position.set(0, 0, 56);
    this.scene.add(pagoda);
  }

export function buildFloatingLotusLanternBargePair(this: LanternNightScene): void {
    const parent = new THREE.Group();
    parent.name = 'FloatingLotusLanternBargePair';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb642' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const specs: Array<{ baseX: number; baseZ: number; phase: number }> = [
      { baseX: -26, baseZ: -40, phase: 0.6 },
      { baseX: 26, baseZ: -40, phase: 3.7 }
    ];

    this.ceremonialBargePair = [];
    for (const spec of specs) {
      const barge = new THREE.Group();

      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 5.4), darkWoodMat);
      hull.position.y = 0.14;
      barge.add(hull);

      const prow = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.35, 4), darkWoodMat);
      prow.rotation.x = Math.PI / 2;
      prow.position.set(0, 0.24, -3.15);
      barge.add(prow);

      // Central glowing lotus lantern centerpiece + canopy posts
      const lotusCore = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), glowMat);
      lotusCore.position.set(0, 0.88, 0);
      barge.add(lotusCore);

      const lotusRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.10, 6, 12), brassMat);
      lotusRing.rotation.x = Math.PI / 2;
      lotusRing.position.set(0, 0.66, 0);
      barge.add(lotusRing);

      const coreRefl = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 6), reflMat);
      coreRefl.position.set(0, -1.15, 0);
      coreRefl.scale.set(1.15, 2.2, 1.15);
      coreRefl.renderOrder = 1;
      barge.add(coreRefl);

      // Fore & aft hanging bow lanterns + reflections
      const orbGeo = new THREE.CylinderGeometry(0.14, 0.11, 0.32, 7);
      for (const lz of [-2.25, 2.25]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.45, 6), darkWoodMat);
        pole.position.set(0, 0.85, lz);
        barge.add(pole);

        const orb = new THREE.Mesh(orbGeo, glowMat);
        orb.position.set(0, 1.55, lz);
        barge.add(orb);

        const orbRefl = new THREE.Mesh(orbGeo, reflMat);
        orbRefl.position.set(0, -1.62, lz);
        orbRefl.scale.set(1.15, 1.9, 1.15);
        orbRefl.renderOrder = 1;
        barge.add(orbRefl);
      }

      barge.position.set(spec.baseX, 0.02, spec.baseZ);
      parent.add(barge);
      this.ceremonialBargePair.push({ group: barge, baseX: spec.baseX, baseZ: spec.baseZ, phase: spec.phase });
    }

    this.scene.add(parent);
  }

export function buildBargeChannelConcentricRipples(this: LanternNightScene): void {
    const count = 14;
    const rng = mulberry32(44441102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-26.0, -45.0, 1.55],
      [-26.0, -40.0, 1.75],
      [-26.0, -35.0, 1.55],
      [-21.5, -40.0, 1.35],
      [-30.5, -40.0, 1.35],
      [26.0, -45.0, 1.55],
      [26.0, -40.0, 1.75],
      [26.0, -35.0, 1.55],
      [21.5, -40.0, 1.35],
      [30.5, -40.0, 1.35],
      [-4.4, 47.0, 1.25],
      [4.4, 47.0, 1.25],
      [-4.4, 52.0, 1.25],
      [4.4, 52.0, 1.25]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.bargeChannelRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.bargeChannelRippleMat, count);
    inst.name = 'BargeChannelConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

export function buildEastWestMirrorLanternArches(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'EastWestMirrorLanternArches';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb544' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const pillarGeo = new THREE.CylinderGeometry(0.16, 0.20, 4.9, 8);
    const beamGeo = new THREE.BoxGeometry(0.42, 0.32, 6.2);
    const roofGeo = new THREE.BoxGeometry(1.15, 0.24, 7.2);
    const lanternGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.42, 7);
    const capGeo = new THREE.ConeGeometry(0.24, 0.16, 7);

    for (const side of [-1, 1]) {
      const arch = new THREE.Group();

      for (const pz of [-2.6, 2.6]) {
        const pillar = new THREE.Mesh(pillarGeo, darkWoodMat);
        pillar.position.set(0, 2.45, pz);
        arch.add(pillar);
      }

      const beam = new THREE.Mesh(beamGeo, darkWoodMat);
      beam.position.set(0, 4.65, 0);
      arch.add(beam);

      const roof = new THREE.Mesh(roofGeo, darkWoodMat);
      roof.position.set(0, 5.15, 0);
      arch.add(roof);

      for (const lz of [-1.7, 0, 1.7]) {
        const ly = lz === 0 ? 4.05 : 3.92;
        const orb = new THREE.Mesh(lanternGeo, glowMat);
        orb.position.set(0, ly, lz);
        arch.add(orb);

        const cap = new THREE.Mesh(capGeo, brassMat);
        cap.position.set(0, ly + 0.28, lz);
        arch.add(cap);

        const refl = new THREE.Mesh(lanternGeo, reflMat);
        refl.position.set(0, -ly * 0.95, lz);
        refl.scale.set(1.2, 2.3, 1.2);
        refl.renderOrder = 1;
        arch.add(refl);
      }

      arch.position.set(side * 42, 0, -24);
      group.add(arch);
    }

    this.scene.add(group);
  }

export function buildSouthHorizonLanternPiers(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'SouthHorizonLanternPiers';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb544' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const deckGeo = new THREE.BoxGeometry(5.2, 0.20, 2.2);
    const postGeo = new THREE.CylinderGeometry(0.075, 0.095, 1.95, 6);
    const orbGeo = new THREE.CylinderGeometry(0.14, 0.11, 0.34, 7);
    const capGeo = new THREE.ConeGeometry(0.20, 0.14, 7);

    for (const side of [-1, 1]) {
      const pier = new THREE.Group();

      const deck = new THREE.Mesh(deckGeo, darkWoodMat);
      deck.position.y = 0.12;
      pier.add(deck);

      for (const lx of [-2.1, 0.0, 2.1]) {
        const post = new THREE.Mesh(postGeo, darkWoodMat);
        post.position.set(lx, 1.05, -0.82);
        pier.add(post);

        const orb = new THREE.Mesh(orbGeo, glowMat);
        orb.position.set(lx, 2.02, -0.82);
        pier.add(orb);

        const cap = new THREE.Mesh(capGeo, brassMat);
        cap.position.set(lx, 2.26, -0.82);
        pier.add(cap);

        const refl = new THREE.Mesh(orbGeo, reflMat);
        refl.position.set(lx, -2.14, -0.82);
        refl.scale.set(1.16, 2.1, 1.16);
        refl.renderOrder = 1;
        pier.add(refl);
      }

      pier.position.set(side * 20, 0, 52);
      pier.rotation.y = side * 0.24;
      group.add(pier);
    }

    this.scene.add(group);
  }

export function buildCentralLagoonMirrorStoneLanterns(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'CentralLagoonMirrorStoneLanterns';

    const basaltMat = new THREE.MeshStandardMaterial({ color: '#141317', roughness: 0.92, metalness: 0.08 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#9c6620', roughness: 0.42, metalness: 0.74 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb43f' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const baseGeo = new THREE.CylinderGeometry(0.46, 0.58, 0.42, 6);
    const stemGeo = new THREE.CylinderGeometry(0.18, 0.24, 1.35, 6);
    const fireGeo = new THREE.CylinderGeometry(0.24, 0.22, 0.46, 6);
    const capGeo = new THREE.ConeGeometry(0.56, 0.42, 6);
    const finialGeo = new THREE.SphereGeometry(0.10, 7, 5);

    const coords: Array<[number, number]> = [
      [-14, -28],
      [14, -28],
      [-14, -10],
      [14, -10]
    ];

    for (const [cx, cz] of coords) {
      const base = new THREE.Mesh(baseGeo, basaltMat);
      base.position.set(cx, 0.16, cz);
      group.add(base);

      const stem = new THREE.Mesh(stemGeo, basaltMat);
      stem.position.set(cx, 1.0, cz);
      group.add(stem);

      const fire = new THREE.Mesh(fireGeo, glowMat);
      fire.position.set(cx, 1.88, cz);
      group.add(fire);

      const cap = new THREE.Mesh(capGeo, basaltMat);
      cap.position.set(cx, 2.30, cz);
      group.add(cap);

      const finial = new THREE.Mesh(finialGeo, brassMat);
      finial.position.set(cx, 2.58, cz);
      group.add(finial);

      const refl = new THREE.Mesh(fireGeo, reflMat);
      refl.position.set(cx, -1.96, cz);
      refl.scale.set(1.2, 2.3, 1.2);
      refl.renderOrder = 1;
      group.add(refl);
    }

    this.scene.add(group);
  }

export function buildCentralStoneLotusDrift(this: LanternNightScene): void {
    const count = 24;
    const rng = mulberry32(49499901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const centers: Array<[number, number]> = [
      [-14, -28],
      [14, -28],
      [-14, -10],
      [14, -10]
    ];

    for (let i = 0; i < count; i++) {
      const [cx, cz] = centers[Math.floor(i / 6)];
      const ang = ((i % 6) / 6) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const rad = 2.4 + rng() * 2.8;
      basePosArr[i * 4 + 0] = cx + Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 0.40 + rng() * 0.80;
      basePosArr[i * 4 + 2] = cz + Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 0.036 + rng() * 0.044;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.92 + rng() * 0.46;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeStoneLotus = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.centralStoneLotusReflMat = mat;
      } else {
        this.centralStoneLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'CentralStoneLotusDriftRefls' : 'CentralStoneLotusDrift';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeStoneLotus(true));
    this.scene.add(makeStoneLotus(false));
    lotusBaseGeo.dispose();
  }
