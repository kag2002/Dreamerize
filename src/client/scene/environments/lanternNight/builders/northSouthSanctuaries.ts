import * as THREE from 'three';
import {
  createHoaDangMaterial,
  createHoaDangRippleMaterial
} from '../../../shaders/lanternNightShader';
import {
  createLotusFinialParts,
  createVietnameseCurvedRoofGeometry,
  mergeNormalized
} from '../../vietnam/vietnamGeometryHelpers';
import {
  LanternNightScene,
  createHoaDangGeometry,
  mulberry32
} from '../LanternNightScene';

export function buildGrandGoldenLotusSanctuaryPavilion(this: LanternNightScene): void {
    const pav = new THREE.Group();
    pav.name = 'GrandGoldenLotusSanctuaryPavilion';
    const mats = this.sharedMats!;

    // 1. Layered mossy granite island & 2-step carved stone masonry terrace
    this.addMossyRockFoundation(pav, 0, 0, 9.5, 12, 951);
    const islandStone = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 10.6, 1.35, 10), mats.stoneMasonry);
    islandStone.position.y = 0.05;
    pav.add(islandStone);

    const upperTerrace = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 7.1, 0.65, 8), mats.stoneMasonry);
    upperTerrace.position.y = 1.02;
    pav.add(upperTerrace);

    // Waterfront stone staircase facing the forward lagoon (+Z)
    for (let s = 0; s < 4; s++) {
      const stair = new THREE.Mesh(new THREE.BoxGeometry(3.4 - s * 0.25, 0.24, 0.65), mats.stoneMasonry);
      stair.position.set(0, 0.32 + s * 0.24, 7.6 - s * 0.55);
      pav.add(stair);
    }

    // 4 Corner stone guardian lanterns guarding the terrace
    for (const [sx, sz] of [[-5.6, 5.6], [5.6, 5.6], [-5.6, -5.6], [5.6, -5.6]]) {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.35, 6), mats.stoneMasonry);
      ped.position.set(sx, 1.38, sz);
      pav.add(ped);

      const fire = this.createSilkLanternUnit(0.22, 0.42, 'cylinder', mats.silkGold, true);
      fire.position.set(sx, 2.22, sz);
      pav.add(fire);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.38, 6), mats.pagodaRoof);
      cap.position.set(sx, 2.62, sz);
      pav.add(cap);
    }

    // 2. Three Ascending Pagoda Tiers with recessed golden lattice sanctums & curved upturned roofs
    const tiers = [
      { yBase: 1.35, radius: 5.1, height: 4.5, roofW: 13.4, roofTop: 6.2, roofH: 1.75, flare: 0.62, winW: 2.35, winH: 2.45 },
      { yBase: 6.25, radius: 3.7, height: 3.9, roofW: 9.8, roofTop: 4.2, roofH: 1.55, flare: 0.48, winW: 1.85, winH: 2.05 },
      { yBase: 10.65, radius: 2.45, height: 3.3, roofW: 6.8, roofTop: 0.85, roofH: 1.65, flare: 0.38, winW: 1.25, winH: 1.65 }
    ];

    for (let tIdx = 0; tIdx < tiers.length; tIdx++) {
      const t = tiers[tIdx];
      // Carved timber core enclosure
      const coreWall = new THREE.Mesh(new THREE.CylinderGeometry(t.radius * 0.72, t.radius * 0.76, t.height, 8), mats.carvedTimber);
      coreWall.position.y = t.yBase + t.height * 0.5;
      pav.add(coreWall);

      // Recessed glowing golden lattice sanctum screens on 4 cardinal faces (high-warmth luminous gold)
      for (let f = 0; f < 4; f++) {
        const ang = (f / 4) * Math.PI * 2;
        const win = this.createRecessedLatticeWindowGroup(
          t.winW * 1.12,
          t.winH * 1.08,
          4,
          3,
          mats.sanctuaryWindow
        );
        const wDist = t.radius * 0.76;
        win.position.set(Math.sin(ang) * wDist, t.yBase + t.height * 0.52, Math.cos(ang) * wDist);
        win.rotation.y = ang;
        pav.add(win);
      }

      // Warm golden inner sanctum ambient halo illuminating each tier gallery
      const tierHalo = new THREE.Mesh(new THREE.SphereGeometry(t.radius * 0.92, 12, 8), mats.halo);
      tierHalo.position.y = t.yBase + t.height * 0.55;
      tierHalo.renderOrder = 4;
      pav.add(tierHalo);

      // 8 perimeter carved timber columns + 8 glowing 3D golden eaves lanterns on EVERY tier
      const pillarGeo = new THREE.CylinderGeometry(0.14 - tIdx * 0.02, 0.18 - tIdx * 0.02, t.height, 8);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const px = Math.cos(ang) * t.radius;
        const pz = Math.sin(ang) * t.radius;

        const pillar = new THREE.Mesh(pillarGeo, mats.carvedTimber);
        pillar.position.set(px, t.yBase + t.height * 0.5, pz);
        pav.add(pillar);

        const lx = Math.cos(ang) * (t.roofW * 0.45);
        const lz = Math.sin(ang) * (t.roofW * 0.45);
        const orb = this.createSilkLanternUnit(
          0.26 - tIdx * 0.025,
          0.54 - tIdx * 0.05,
          'garlic',
          i % 2 === 0 ? mats.silkGold : mats.silkAmber,
          true
        );
        orb.position.set(lx, t.yBase + t.height - 0.12, lz);
        pav.add(orb);

        if (tIdx === 0) {
          const orbRefl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.14, 2.5, 6), mats.waterReflColumn);
          orbRefl.position.set(lx, -3.8, lz);
          orbRefl.renderOrder = 1;
          pav.add(orbRefl);
        }
      }

      // Warm amber soffit under-eaves + sweeping upturned curved Vietnamese pagoda roof
      const soffit = new THREE.Mesh(
        createVietnameseCurvedRoofGeometry(t.roofW * 0.96, t.roofW * 0.96, t.roofTop * 0.96, t.roofTop * 0.96, t.roofH * 0.94, t.flare * 0.94, 8, 6),
        mats.soffitTimber
      );
      soffit.position.y = t.yBase + t.height - 0.22;
      pav.add(soffit);

      const roof = new THREE.Mesh(
        createVietnameseCurvedRoofGeometry(t.roofW, t.roofW, t.roofTop, t.roofTop, t.roofH, t.flare, 8, 8),
        mats.pagodaRoofOuter
      );
      roof.position.y = t.yBase + t.height - 0.15;
      pav.add(roof);

      // Subtle gilded eaves collar rim catching golden amber light around each tier
      const eaveRim = new THREE.Mesh(new THREE.TorusGeometry(t.roofW * 0.47, 0.075, 6, 8), mats.burnishedBrass);
      eaveRim.rotation.x = Math.PI / 2;
      eaveRim.rotation.z = Math.PI / 8;
      eaveRim.position.y = t.yBase + t.height - 0.18;
      pav.add(eaveRim);
    }

    // 3. Monumental gilded bronze lotus finial spire crowning the 3rd tier (reaching ~28m when scaled 1.45x)
    const finialGeo = mergeNormalized(createLotusFinialParts(0, 0, 0, 3.4));
    const spire = new THREE.Mesh(finialGeo, mats.burnishedBrass);
    spire.position.y = 15.35;
    pav.add(spire);

    const spireHalo = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 8), mats.halo);
    spireHalo.position.y = 16.9;
    spireHalo.renderOrder = 4;
    pav.add(spireHalo);

    // Tall shimmering golden reflection column on the mirror lake
    const sanctRefl = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 14.5), mats.waterReflColumn);
    sanctRefl.position.set(0, -6.2, 5.2);
    sanctRefl.renderOrder = 1;
    pav.add(sanctRefl);

    pav.scale.setScalar(1.45);
    pav.position.set(0, 0, -76);
    this.scene.add(pav);
  }

export function buildSanctuaryPavilionConcentricRipples(this: LanternNightScene): void {
    const count = 14;
    const rng = mulberry32(51511102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [0.0, -78.0, 2.6],
      [-6.5, -78.0, 1.65],
      [6.5, -78.0, 1.65],
      [0.0, -84.5, 1.75],
      [0.0, -71.5, 1.65],
      [-4.8, -82.8, 1.45],
      [4.8, -82.8, 1.45],
      [-4.8, -73.2, 1.45],
      [4.8, -73.2, 1.45],
      [0.0, -66.5, 1.4],
      [-2.2, -62.5, 1.25],
      [2.2, -62.5, 1.25],
      [-2.2, -68.5, 1.25],
      [2.2, -68.5, 1.25]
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
    this.sanctuaryPavRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.sanctuaryPavRippleMat, count);
    inst.name = 'SanctuaryPavilionConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

export function buildSanctuaryCausewayLanternSteppingStones(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'SanctuaryCausewayLanternSteppingStones';

    const basaltMat = new THREE.MeshStandardMaterial({ color: '#141317', roughness: 0.92, metalness: 0.06 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.4, metalness: 0.76 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb544' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const stoneGeo = new THREE.CylinderGeometry(0.72, 0.82, 0.24, 7);
    const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.82, 6);
    const fireGeo = new THREE.CylinderGeometry(0.12, 0.11, 0.24, 6);
    const capGeo = new THREE.ConeGeometry(0.24, 0.18, 6);

    const stoneCount = 10;
    for (let i = 0; i < stoneCount; i++) {
      const t = i / (stoneCount - 1);
      const z = -59.0 - t * 13.0;
      const x = Math.sin(t * Math.PI) * 1.1;

      const stone = new THREE.Mesh(stoneGeo, basaltMat);
      stone.position.set(x, -0.02, z);
      stone.rotation.y = i * 0.7;
      group.add(stone);

      if (i === 1 || i === 4 || i === 7) {
        for (const side of [-1, 1]) {
          const lx = x + side * 1.65;
          const post = new THREE.Mesh(postGeo, basaltMat);
          post.position.set(lx, 0.24, z);
          group.add(post);

          const fire = new THREE.Mesh(fireGeo, glowMat);
          fire.position.set(lx, 0.76, z);
          group.add(fire);

          const cap = new THREE.Mesh(capGeo, brassMat);
          cap.position.set(lx, 0.98, z);
          group.add(cap);

          const refl = new THREE.Mesh(fireGeo, reflMat);
          refl.position.set(lx, -0.86, z);
          refl.scale.set(1.16, 2.0, 1.16);
          refl.renderOrder = 1;
          group.add(refl);
        }
      }
    }

    this.scene.add(group);
  }

export function buildSanctuaryFlankLanternBeacons(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'SanctuaryFlankLanternBeacons';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.36, metalness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb844' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const baseGeo = new THREE.CylinderGeometry(0.68, 0.84, 0.44, 6);
    const mastGeo = new THREE.CylinderGeometry(0.14, 0.19, 3.8, 6);
    const fireGeo = new THREE.CylinderGeometry(0.28, 0.24, 0.62, 7);
    const roofGeo = new THREE.ConeGeometry(0.68, 0.52, 6);
    const finialGeo = new THREE.SphereGeometry(0.11, 7, 5);

    const coords: Array<[number, number]> = [
      [-14, -70],
      [14, -70],
      [-14, -86],
      [14, -86]
    ];

    for (const [bx, bz] of coords) {
      const base = new THREE.Mesh(baseGeo, darkWoodMat);
      base.position.set(bx, 0.18, bz);
      group.add(base);

      const mast = new THREE.Mesh(mastGeo, darkWoodMat);
      mast.position.set(bx, 2.25, bz);
      group.add(mast);

      const fire = new THREE.Mesh(fireGeo, glowMat);
      fire.position.set(bx, 4.35, bz);
      group.add(fire);

      const roof = new THREE.Mesh(roofGeo, darkWoodMat);
      roof.position.set(bx, 4.92, bz);
      group.add(roof);

      const finial = new THREE.Mesh(finialGeo, brassMat);
      finial.position.set(bx, 5.26, bz);
      group.add(finial);

      const refl = new THREE.Mesh(fireGeo, reflMat);
      refl.position.set(bx, -4.25, bz);
      refl.scale.set(1.22, 2.4, 1.22);
      refl.renderOrder = 1;
      group.add(refl);
    }

    this.scene.add(group);
  }

export function buildGrandSanctuaryMoonLanternBridges(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'GrandSanctuaryMoonLanternBridges';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb644' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const plankGeo = new THREE.BoxGeometry(1.08, 0.14, 1.38);
    const postGeo = new THREE.CylinderGeometry(0.065, 0.08, 1.32, 6);
    const orbGeo = new THREE.CylinderGeometry(0.13, 0.10, 0.30, 7);
    const capGeo = new THREE.ConeGeometry(0.18, 0.13, 7);

    for (const side of [-1, 1]) {
      const steps = 8;
      for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1);
        const x = side * (5.4 + t * 7.8);
        const archY = 0.30 + Math.sin(t * Math.PI) * 0.92;

        const plank = new THREE.Mesh(plankGeo, darkWoodMat);
        plank.position.set(x, archY, -78.0);
        plank.rotation.z = side * Math.cos(t * Math.PI) * 0.19;
        group.add(plank);

        if (i === 2 || i === 5) {
          for (const rz of [-0.64, 0.64]) {
            const post = new THREE.Mesh(postGeo, darkWoodMat);
            post.position.set(x, archY + 0.66, -78.0 + rz);
            group.add(post);

            const orb = new THREE.Mesh(orbGeo, glowMat);
            orb.position.set(x, archY + 1.35, -78.0 + rz);
            group.add(orb);

            const cap = new THREE.Mesh(capGeo, brassMat);
            cap.position.set(x, archY + 1.56, -78.0 + rz);
            group.add(cap);

            const refl = new THREE.Mesh(orbGeo, reflMat);
            refl.position.set(x, -(archY + 1.35) * 0.95, -78.0 + rz);
            refl.scale.set(1.16, 2.0, 1.16);
            refl.renderOrder = 1;
            group.add(refl);
          }
        }
      }
    }

    this.scene.add(group);
  }

export function buildSanctuaryEastWestViewingPlatforms(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'SanctuaryEastWestViewingPlatforms';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.36, metalness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb644' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const deckGeo = new THREE.CylinderGeometry(2.6, 2.9, 0.36, 8);
    const postGeo = new THREE.CylinderGeometry(0.075, 0.095, 1.85, 6);
    const orbGeo = new THREE.CylinderGeometry(0.14, 0.11, 0.34, 7);
    const capGeo = new THREE.ConeGeometry(0.20, 0.14, 7);
    const brazierGeo = new THREE.CylinderGeometry(0.42, 0.30, 0.48, 8);
    const flameGeo = new THREE.SphereGeometry(0.22, 8, 6);

    for (const side of [-1, 1]) {
      const plat = new THREE.Group();

      const deck = new THREE.Mesh(deckGeo, darkWoodMat);
      deck.position.y = 0.16;
      plat.add(deck);

      const brazier = new THREE.Mesh(brazierGeo, brassMat);
      brazier.position.y = 0.56;
      plat.add(brazier);

      const flame = new THREE.Mesh(flameGeo, glowMat);
      flame.position.y = 0.96;
      plat.add(flame);

      const flameRefl = new THREE.Mesh(flameGeo, reflMat);
      flameRefl.position.y = -1.1;
      flameRefl.scale.set(1.2, 2.2, 1.2);
      flameRefl.renderOrder = 1;
      plat.add(flameRefl);

      const corners: Array<[number, number]> = [
        [-1.85, -1.85],
        [1.85, -1.85],
        [-1.85, 1.85],
        [1.85, 1.85]
      ];
      for (const [cx, cz] of corners) {
        const post = new THREE.Mesh(postGeo, darkWoodMat);
        post.position.set(cx, 1.15, cz);
        plat.add(post);

        const orb = new THREE.Mesh(orbGeo, glowMat);
        orb.position.set(cx, 2.08, cz);
        plat.add(orb);

        const cap = new THREE.Mesh(capGeo, brassMat);
        cap.position.set(cx, 2.32, cz);
        plat.add(cap);

        const refl = new THREE.Mesh(orbGeo, reflMat);
        refl.position.set(cx, -2.18, cz);
        refl.scale.set(1.16, 2.1, 1.16);
        refl.renderOrder = 1;
        plat.add(refl);
      }

      plat.position.set(side * 15.2, 0, -78.0);
      group.add(plat);
    }

    this.scene.add(group);
  }

export function buildSouthHorizonMirrorGate(this: LanternNightScene): void {
    const gate = new THREE.Group();
    gate.name = 'SouthHorizonMirrorGate';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.36, metalness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb544' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const pillarXs = [-5.8, -2.2, 2.2, 5.8];
    const outerPillarGeo = new THREE.CylinderGeometry(0.15, 0.19, 4.4, 8);
    const innerPillarGeo = new THREE.CylinderGeometry(0.18, 0.23, 5.6, 8);
    for (let i = 0; i < pillarXs.length; i++) {
      const isInner = i === 1 || i === 2;
      const h = isInner ? 5.6 : 4.4;
      const p = new THREE.Mesh(isInner ? innerPillarGeo : outerPillarGeo, darkWoodMat);
      p.position.set(pillarXs[i], h * 0.5, 0);
      gate.add(p);
    }

    const centerRoof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.24, 1.3), darkWoodMat);
    centerRoof.position.set(0, 5.72, 0);
    gate.add(centerRoof);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.20, 0.28), brassMat);
    ridge.position.set(0, 5.94, 0);
    gate.add(ridge);

    const sideRoofGeo = new THREE.BoxGeometry(4.2, 0.20, 1.05);
    for (const sx of [-4.0, 4.0]) {
      const sr = new THREE.Mesh(sideRoofGeo, darkWoodMat);
      sr.position.set(sx, 4.48, 0);
      gate.add(sr);
    }

    const lanternGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.44, 7);
    const capGeo = new THREE.ConeGeometry(0.24, 0.16, 7);
    const specs: Array<[number, number]> = [
      [-4.0, 3.88],
      [-1.25, 4.82],
      [1.25, 4.82],
      [4.0, 3.88]
    ];
    for (const [lx, ly] of specs) {
      const orb = new THREE.Mesh(lanternGeo, glowMat);
      orb.position.set(lx, ly, 0);
      gate.add(orb);

      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.set(lx, ly + 0.30, 0);
      gate.add(cap);

      const refl = new THREE.Mesh(lanternGeo, reflMat);
      refl.position.set(lx, -ly * 0.95, 0);
      refl.scale.set(1.2, 2.35, 1.2);
      refl.renderOrder = 1;
      gate.add(refl);
    }

    gate.position.set(0, 0, 72);
    this.scene.add(gate);
  }

export function buildSouthGateSideLanternTowers(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'SouthGateSideLanternTowers';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.36, metalness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb644' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const baseGeo = new THREE.CylinderGeometry(1.45, 1.75, 0.48, 8);
    const bodyGeo = new THREE.CylinderGeometry(0.92, 1.08, 3.2, 8);
    const fireGeo = new THREE.CylinderGeometry(0.68, 0.62, 1.05, 8);
    const lowerRoofGeo = new THREE.ConeGeometry(2.15, 0.85, 8);
    const upperRoofGeo = new THREE.ConeGeometry(1.45, 0.78, 8);
    const finialGeo = new THREE.SphereGeometry(0.14, 7, 5);

    for (const side of [-1, 1]) {
      const tx = side * 14.0;
      const tz = 74.0;

      const base = new THREE.Mesh(baseGeo, darkWoodMat);
      base.position.set(tx, 0.20, tz);
      group.add(base);

      const body = new THREE.Mesh(bodyGeo, darkWoodMat);
      body.position.set(tx, 2.0, tz);
      group.add(body);

      const fire = new THREE.Mesh(fireGeo, glowMat);
      fire.position.set(tx, 4.05, tz);
      group.add(fire);

      const lowerRoof = new THREE.Mesh(lowerRoofGeo, darkWoodMat);
      lowerRoof.position.set(tx, 4.82, tz);
      group.add(lowerRoof);

      const upperRoof = new THREE.Mesh(upperRoofGeo, darkWoodMat);
      upperRoof.position.set(tx, 5.62, tz);
      group.add(upperRoof);

      const finial = new THREE.Mesh(finialGeo, brassMat);
      finial.position.set(tx, 6.12, tz);
      group.add(finial);

      const refl = new THREE.Mesh(fireGeo, reflMat);
      refl.position.set(tx, -3.95, tz);
      refl.scale.set(1.22, 2.35, 1.22);
      refl.renderOrder = 1;
      group.add(refl);
    }

    this.scene.add(group);
  }

export function buildGrandSouthLotusSanctuaryPavilion(this: LanternNightScene): void {
    const pav = new THREE.Group();
    pav.name = 'GrandSouthLotusSanctuaryPavilion';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0d0705', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#b87a24', roughness: 0.34, metalness: 0.82 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffba46' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff801a',
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const lowerBase = new THREE.Mesh(new THREE.CylinderGeometry(5.0, 5.6, 0.54, 8), darkWoodMat);
    lowerBase.position.y = 0.22;
    pav.add(lowerBase);

    const upperBase = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.4, 0.40, 8), darkWoodMat);
    upperBase.position.y = 0.66;
    pav.add(upperBase);

    const core = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 2.7, 8), glowMat);
    core.position.y = 2.25;
    pav.add(core);

    const coreRefl = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 3.6, 8), reflMat);
    coreRefl.position.y = -2.55;
    coreRefl.renderOrder = 1;
    pav.add(coreRefl);

    const pillarGeo = new THREE.CylinderGeometry(0.14, 0.17, 4.7, 7);
    const orbGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.44, 7);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(ang) * 3.5;
      const pz = Math.sin(ang) * 3.5;

      const pillar = new THREE.Mesh(pillarGeo, darkWoodMat);
      pillar.position.set(px, 3.05, pz);
      pav.add(pillar);

      const lx = Math.cos(ang) * 4.35;
      const lz = Math.sin(ang) * 4.35;

      const orb = new THREE.Mesh(orbGeo, glowMat);
      orb.position.set(lx, 5.0, lz);
      pav.add(orb);

      const orbRefl = new THREE.Mesh(orbGeo, reflMat);
      orbRefl.position.set(lx, -4.8, lz);
      orbRefl.scale.set(1.2, 2.45, 1.2);
      orbRefl.renderOrder = 1;
      pav.add(orbRefl);
    }

    const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(5.9, 1.6, 8), darkWoodMat);
    lowerRoof.position.y = 6.05;
    pav.add(lowerRoof);

    const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(3.95, 1.5, 8), darkWoodMat);
    upperRoof.position.y = 7.5;
    pav.add(upperRoof);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.17, 1.6, 8), brassMat);
    spire.position.y = 8.95;
    pav.add(spire);

    pav.position.set(0, 0, 88);
    this.scene.add(pav);
  }

export function buildSouthSanctuaryConcentricRipples(this: LanternNightScene): void {
    const count = 14;
    const rng = mulberry32(61611102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [0.0, 88.0, 2.5],
      [-6.2, 88.0, 1.6],
      [6.2, 88.0, 1.6],
      [0.0, 94.2, 1.7],
      [0.0, 81.8, 1.6],
      [-4.6, 92.6, 1.4],
      [4.6, 92.6, 1.4],
      [-4.6, 83.4, 1.4],
      [4.6, 83.4, 1.4],
      [0.0, 77.5, 1.35],
      [-2.0, 75.5, 1.25],
      [2.0, 75.5, 1.25],
      [-2.0, 80.5, 1.25],
      [2.0, 80.5, 1.25]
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
    this.southSanctuaryRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southSanctuaryRippleMat, count);
    inst.name = 'SouthSanctuaryConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

export function buildSouthSanctuarySteppingStoneCauseway(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'SouthSanctuarySteppingStoneCauseway';

    const basaltMat = new THREE.MeshStandardMaterial({ color: '#141317', roughness: 0.92, metalness: 0.06 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.4, metalness: 0.76 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb544' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const stoneGeo = new THREE.CylinderGeometry(0.70, 0.80, 0.24, 7);
    const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.80, 6);
    const fireGeo = new THREE.CylinderGeometry(0.12, 0.11, 0.24, 6);
    const capGeo = new THREE.ConeGeometry(0.24, 0.18, 6);

    const stoneCount = 8;
    for (let i = 0; i < stoneCount; i++) {
      const t = i / (stoneCount - 1);
      const z = 74.5 + t * 8.0;
      const x = Math.sin(t * Math.PI) * -0.9;

      const stone = new THREE.Mesh(stoneGeo, basaltMat);
      stone.position.set(x, -0.02, z);
      stone.rotation.y = i * 0.75;
      group.add(stone);

      if (i === 2 || i === 5) {
        for (const side of [-1, 1]) {
          const lx = x + side * 1.65;
          const post = new THREE.Mesh(postGeo, basaltMat);
          post.position.set(lx, 0.24, z);
          group.add(post);

          const fire = new THREE.Mesh(fireGeo, glowMat);
          fire.position.set(lx, 0.75, z);
          group.add(fire);

          const cap = new THREE.Mesh(capGeo, brassMat);
          cap.position.set(lx, 0.96, z);
          group.add(cap);

          const refl = new THREE.Mesh(fireGeo, reflMat);
          refl.position.set(lx, -0.84, z);
          refl.scale.set(1.16, 2.0, 1.16);
          refl.renderOrder = 1;
          group.add(refl);
        }
      }
    }

    this.scene.add(group);
  }

export function buildSouthSanctuaryFlankBeacons(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'SouthSanctuaryFlankBeacons';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.36, metalness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb844' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const baseGeo = new THREE.CylinderGeometry(0.68, 0.84, 0.44, 6);
    const mastGeo = new THREE.CylinderGeometry(0.14, 0.19, 3.8, 6);
    const fireGeo = new THREE.CylinderGeometry(0.28, 0.24, 0.62, 7);
    const roofGeo = new THREE.ConeGeometry(0.68, 0.52, 6);
    const finialGeo = new THREE.SphereGeometry(0.11, 7, 5);

    const coords: Array<[number, number]> = [
      [-14, 80],
      [14, 80],
      [-14, 96],
      [14, 96]
    ];

    for (const [bx, bz] of coords) {
      const base = new THREE.Mesh(baseGeo, darkWoodMat);
      base.position.set(bx, 0.18, bz);
      group.add(base);

      const mast = new THREE.Mesh(mastGeo, darkWoodMat);
      mast.position.set(bx, 2.25, bz);
      group.add(mast);

      const fire = new THREE.Mesh(fireGeo, glowMat);
      fire.position.set(bx, 4.35, bz);
      group.add(fire);

      const roof = new THREE.Mesh(roofGeo, darkWoodMat);
      roof.position.set(bx, 4.92, bz);
      group.add(roof);

      const finial = new THREE.Mesh(finialGeo, brassMat);
      finial.position.set(bx, 5.26, bz);
      group.add(finial);

      const refl = new THREE.Mesh(fireGeo, reflMat);
      refl.position.set(bx, -4.25, bz);
      refl.scale.set(1.22, 2.4, 1.22);
      refl.renderOrder = 1;
      group.add(refl);
    }

    this.scene.add(group);
  }

export function buildSouthSanctuaryMoonLanternBridges(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'SouthSanctuaryMoonLanternBridges';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb644' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const plankGeo = new THREE.BoxGeometry(1.08, 0.14, 1.38);
    const postGeo = new THREE.CylinderGeometry(0.065, 0.08, 1.32, 6);
    const orbGeo = new THREE.CylinderGeometry(0.13, 0.10, 0.30, 7);
    const capGeo = new THREE.ConeGeometry(0.18, 0.13, 7);

    for (const side of [-1, 1]) {
      const steps = 8;
      for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1);
        const x = side * (5.4 + t * 7.8);
        const archY = 0.30 + Math.sin(t * Math.PI) * 0.92;

        const plank = new THREE.Mesh(plankGeo, darkWoodMat);
        plank.position.set(x, archY, 88.0);
        plank.rotation.z = side * Math.cos(t * Math.PI) * 0.19;
        group.add(plank);

        if (i === 2 || i === 5) {
          for (const rz of [-0.64, 0.64]) {
            const post = new THREE.Mesh(postGeo, darkWoodMat);
            post.position.set(x, archY + 0.66, 88.0 + rz);
            group.add(post);

            const orb = new THREE.Mesh(orbGeo, glowMat);
            orb.position.set(x, archY + 1.35, 88.0 + rz);
            group.add(orb);

            const cap = new THREE.Mesh(capGeo, brassMat);
            cap.position.set(x, archY + 1.56, 88.0 + rz);
            group.add(cap);

            const refl = new THREE.Mesh(orbGeo, reflMat);
            refl.position.set(x, -(archY + 1.35) * 0.95, 88.0 + rz);
            refl.scale.set(1.16, 2.0, 1.16);
            refl.renderOrder = 1;
            group.add(refl);
          }
        }
      }
    }

    this.scene.add(group);
  }

export function buildSouthSanctuaryViewingPlatforms(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'SouthSanctuaryViewingPlatforms';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.36, metalness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb644' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const deckGeo = new THREE.CylinderGeometry(2.6, 2.9, 0.36, 8);
    const postGeo = new THREE.CylinderGeometry(0.075, 0.095, 1.85, 6);
    const orbGeo = new THREE.CylinderGeometry(0.14, 0.11, 0.34, 7);
    const capGeo = new THREE.ConeGeometry(0.20, 0.14, 7);
    const brazierGeo = new THREE.CylinderGeometry(0.42, 0.30, 0.48, 8);
    const flameGeo = new THREE.SphereGeometry(0.22, 8, 6);

    for (const side of [-1, 1]) {
      const plat = new THREE.Group();

      const deck = new THREE.Mesh(deckGeo, darkWoodMat);
      deck.position.y = 0.16;
      plat.add(deck);

      const brazier = new THREE.Mesh(brazierGeo, brassMat);
      brazier.position.y = 0.56;
      plat.add(brazier);

      const flame = new THREE.Mesh(flameGeo, glowMat);
      flame.position.y = 0.96;
      plat.add(flame);

      const flameRefl = new THREE.Mesh(flameGeo, reflMat);
      flameRefl.position.y = -1.1;
      flameRefl.scale.set(1.2, 2.2, 1.2);
      flameRefl.renderOrder = 1;
      plat.add(flameRefl);

      const corners: Array<[number, number]> = [
        [-1.85, -1.85],
        [1.85, -1.85],
        [-1.85, 1.85],
        [1.85, 1.85]
      ];
      for (const [cx, cz] of corners) {
        const post = new THREE.Mesh(postGeo, darkWoodMat);
        post.position.set(cx, 1.15, cz);
        plat.add(post);

        const orb = new THREE.Mesh(orbGeo, glowMat);
        orb.position.set(cx, 2.08, cz);
        plat.add(orb);

        const cap = new THREE.Mesh(capGeo, brassMat);
        cap.position.set(cx, 2.32, cz);
        plat.add(cap);

        const refl = new THREE.Mesh(orbGeo, reflMat);
        refl.position.set(cx, -2.18, cz);
        refl.scale.set(1.16, 2.1, 1.16);
        refl.renderOrder = 1;
        plat.add(refl);
      }

      plat.position.set(side * 15.2, 0, 88.0);
      group.add(plat);
    }

    this.scene.add(group);
  }

export function buildSouthCeremonialBargePair(this: LanternNightScene): void {
    const parent = new THREE.Group();
    parent.name = 'SouthCeremonialBargePair';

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
      { baseX: -26, baseZ: 64, phase: 1.4 },
      { baseX: 26, baseZ: 64, phase: 4.5 }
    ];

    this.southCeremonialBargePair = [];
    for (const spec of specs) {
      const barge = new THREE.Group();

      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 5.4), darkWoodMat);
      hull.position.y = 0.14;
      barge.add(hull);

      const prow = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.35, 4), darkWoodMat);
      prow.rotation.x = Math.PI / 2;
      prow.position.set(0, 0.24, -3.15);
      barge.add(prow);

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
      this.southCeremonialBargePair.push({ group: barge, baseX: spec.baseX, baseZ: spec.baseZ, phase: spec.phase });
    }

    this.scene.add(parent);
  }

export function buildSouthCeremonialStoneLanterns(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'SouthCeremonialStoneLanterns';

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
      [-14, 44],
      [14, 44],
      [-14, 62],
      [14, 62]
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

export function buildSouthStoneLotusDrift(this: LanternNightScene): void {
    const count = 24;
    const rng = mulberry32(67679901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const centers: Array<[number, number]> = [
      [-14, 44],
      [14, 44],
      [-14, 62],
      [14, 62]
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
    const makeSouthStoneLotus = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.southStoneLotusReflMat = mat;
      } else {
        this.southStoneLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthStoneLotusDriftRefls' : 'SouthStoneLotusDrift';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeSouthStoneLotus(true));
    this.scene.add(makeSouthStoneLotus(false));
    lotusBaseGeo.dispose();
  }

export function buildSouthCeremonialBridge(this: LanternNightScene): void {
    const bridge = new THREE.Group();
    bridge.name = 'SouthCeremonialBridge';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#100906', roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb544' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const segments = 11;
    const span = 22.0;
    const plankGeo = new THREE.BoxGeometry(2.25, 0.18, 2.35);
    const postGeo = new THREE.CylinderGeometry(0.065, 0.08, 1.25, 6);
    const orbGeo = new THREE.CylinderGeometry(0.13, 0.10, 0.30, 7);
    const capGeo = new THREE.ConeGeometry(0.18, 0.13, 7);

    for (let i = 0; i < segments; i++) {
      const t = i / (segments - 1);
      const x = (t - 0.5) * span;
      const archY = 0.45 + Math.sin(t * Math.PI) * 1.45;
      const slope = Math.cos(t * Math.PI) * 0.20;

      const plank = new THREE.Mesh(plankGeo, darkWoodMat);
      plank.position.set(x, archY, 0);
      plank.rotation.z = slope;
      bridge.add(plank);

      if (i === 1 || i === 4 || i === 6 || i === 9) {
        for (const rz of [-1.05, 1.05]) {
          const post = new THREE.Mesh(postGeo, darkWoodMat);
          post.position.set(x, archY + 0.68, rz);
          bridge.add(post);

          const orb = new THREE.Mesh(orbGeo, glowMat);
          orb.position.set(x, archY + 1.38, rz);
          bridge.add(orb);

          const cap = new THREE.Mesh(capGeo, brassMat);
          cap.position.set(x, archY + 1.60, rz);
          bridge.add(cap);

          const refl = new THREE.Mesh(orbGeo, reflMat);
          refl.position.set(x, -(archY + 1.38) * 0.95, rz);
          refl.scale.set(1.18, 2.1, 1.18);
          refl.renderOrder = 1;
          bridge.add(refl);
        }
      }
    }

    // 4 submerged support piers rising from the black mirror water
    const pierGeo = new THREE.CylinderGeometry(0.16, 0.20, 2.2, 7);
    for (const px of [-8.0, -3.2, 3.2, 8.0]) {
      for (const pz of [-0.88, 0.88]) {
        const pier = new THREE.Mesh(pierGeo, darkWoodMat);
        pier.position.set(px, 0.25, pz);
        bridge.add(pier);
      }
    }

    bridge.position.set(0, 0, 40);
    this.scene.add(bridge);
  }
