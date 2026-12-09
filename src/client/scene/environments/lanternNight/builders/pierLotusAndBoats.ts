import * as THREE from 'three';
import {
  createGoldenKoiMaterial,
  createHoaDangMaterial,
  createPaperBoatMaterial
} from '../../../shaders/lanternNightShader';
import {
  createBronzeIncenseTripodParts,
  mergeNormalized
} from '../../vietnam/vietnamGeometryHelpers';
import {
  LanternNightScene,
  createHoaDangGeometry,
  mulberry32
} from '../LanternNightScene';

export function buildLotusClusterFloats(this: LanternNightScene): void {
    this.lotusClusters = [];
    const root = new THREE.Group();
    root.name = 'LotusClusterFloats';

    const ringMat = new THREE.MeshStandardMaterial({ color: '#1a110b', roughness: 0.9 });
    const petalMat = new THREE.MeshBasicMaterial({ color: '#ff9e32' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const clusterSpots: Array<[number, number, number]> = [
      [-8, -2, 0.5],
      [7, -14, 1.8],
      [-14, -26, 3.4],
      [14, -28, 4.9]
    ];

    const ringGeo = new THREE.TorusGeometry(0.95, 0.06, 6, 12);
    ringGeo.rotateX(Math.PI / 2);
    const lotusGeo = createHoaDangGeometry();

    for (const [cx, cz, phase] of clusterSpots) {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.03;
      g.add(ring);

      // 1 central larger lotus + 4 surrounding lotus hoa đăng
      const offsets: Array<[number, number, number]> = [
        [0, 0, 0.95],
        [0.58, 0.15, 0.65],
        [-0.55, 0.22, 0.65],
        [0.12, -0.58, 0.65],
        [-0.22, 0.56, 0.65]
      ];
      for (const [ox, oz, sc] of offsets) {
        const l = new THREE.Mesh(lotusGeo, petalMat);
        l.position.set(ox, 0.04, oz);
        l.scale.setScalar(sc);
        g.add(l);

        const lr = new THREE.Mesh(lotusGeo, reflMat);
        lr.position.set(ox, -0.10, oz);
        lr.scale.set(sc * 1.05, -sc * 1.4, sc * 1.05);
        lr.renderOrder = 1;
        g.add(lr);
      }

      g.position.set(cx, 0.02, cz);
      root.add(g);
      this.lotusClusters.push({ group: g, phase });
    }

    this.scene.add(root);
  }

export function buildPaperCandleBoats(this: LanternNightScene): void {
    const count = 36;
    const rng = mulberry32(11223344);

    // Origami paper boat hull + central peaked candle sail (8 triangles)
    const bPos = new Float32Array([
      // Left hull side
      0.0, 0.0, -0.34,   -0.16, 0.12, 0.0,   0.0, 0.0, 0.34,
      // Right hull side
      0.0, 0.0, 0.34,     0.16, 0.12, 0.0,   0.0, 0.0, -0.34,
      // Center folded sail / candle peak (left & right faces)
      0.0, 0.04, -0.14,  -0.08, 0.06, 0.0,   0.0, 0.24, 0.0,
      0.0, 0.04, 0.14,    0.0, 0.24, 0.0,   -0.08, 0.06, 0.0,
      0.0, 0.04, -0.14,   0.0, 0.24, 0.0,    0.08, 0.06, 0.0,
      0.0, 0.04, 0.14,    0.08, 0.06, 0.0,   0.0, 0.24, 0.0
    ]);
    const boatBaseGeo = new THREE.BufferGeometry();
    boatBaseGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    boatBaseGeo.computeVertexNormals();

    const launchArr = new Float32Array(count * 4);
    const spdScaleArr = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      launchArr[i * 4 + 0] = (rng() - 0.5) * 16.0; // spread in front of pier
      launchArr[i * 4 + 1] = 24 + rng() * 22;      // outward drift distance
      launchArr[i * 4 + 2] = 13.2 - rng() * 4.0;   // starting near pier edge
      launchArr[i * 4 + 3] = rng();                // lifecycle phase

      spdScaleArr[i * 2 + 0] = 0.012 + rng() * 0.014;
      spdScaleArr[i * 2 + 1] = 0.72 + rng() * 0.55;
    }

    const identity = new THREE.Matrix4();
    const makeLayer = (isReflection: boolean): THREE.InstancedMesh => {
      const g = boatBaseGeo.clone();
      g.setAttribute('aLaunch', new THREE.InstancedBufferAttribute(launchArr, 4));
      g.setAttribute('aSpeedScale', new THREE.InstancedBufferAttribute(spdScaleArr, 2));
      const mat = createPaperBoatMaterial(isReflection);
      if (isReflection) {
        this.paperBoatReflMaterial = mat;
      } else {
        this.paperBoatMaterial = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'PaperCandleBoatReflections' : 'PaperCandleBoats';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeLayer(true));
    this.scene.add(makeLayer(false));
    boatBaseGeo.dispose();
  }

export function buildOuterPaperCandleBoats(this: LanternNightScene): void {
    const count = 24;
    const rng = mulberry32(320055);
    const bPos = new Float32Array([
      0.0, 0.0, -0.34, -0.16, 0.12, 0.0, 0.0, 0.0, 0.34,
      0.0, 0.0, 0.34, 0.16, 0.12, 0.0, 0.0, 0.0, -0.34,
      0.0, 0.04, -0.14, -0.08, 0.06, 0.0, 0.0, 0.24, 0.0,
      0.0, 0.04, 0.14, 0.0, 0.24, 0.0, -0.08, 0.06, 0.0,
      0.0, 0.04, -0.14, 0.0, 0.24, 0.0, 0.08, 0.06, 0.0,
      0.0, 0.04, 0.14, 0.08, 0.06, 0.0, 0.0, 0.24, 0.0
    ]);
    const boatGeo = new THREE.BufferGeometry();
    boatGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    boatGeo.computeVertexNormals();

    const launchArr = new Float32Array(count * 4);
    const spdScaleArr = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const fromBridge = i < 12;
      launchArr[i * 4 + 0] = (fromBridge ? -24 : 28) + (rng() - 0.5) * 8.0;
      launchArr[i * 4 + 1] = 18 + rng() * 18;
      launchArr[i * 4 + 2] = (fromBridge ? -18 : -22) + (rng() - 0.5) * 4.0;
      launchArr[i * 4 + 3] = rng();

      spdScaleArr[i * 2 + 0] = 0.012 + rng() * 0.012;
      spdScaleArr[i * 2 + 1] = 0.72 + rng() * 0.48;
    }

    const identity = new THREE.Matrix4();
    const makeOB = (isReflection: boolean): THREE.InstancedMesh => {
      const g = boatGeo.clone();
      g.setAttribute('aLaunch', new THREE.InstancedBufferAttribute(launchArr, 4));
      g.setAttribute('aSpeedScale', new THREE.InstancedBufferAttribute(spdScaleArr, 2));
      const mat = createPaperBoatMaterial(isReflection);
      if (isReflection) {
        this.outerPaperBoatReflMat = mat;
      } else {
        this.outerPaperBoatMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'OuterPaperCandleBoatRefls' : 'OuterPaperCandleBoats';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeOB(true));
    this.scene.add(makeOB(false));
    boatGeo.dispose();
  }

export function buildGlowingKoiSchool(this: LanternNightScene): void {
    const count = 24;
    const rng = mulberry32(77002026);

    // Sleek sculpted fish body + forked tail silhouette (head at +X = 0.42, tail at -X = -0.52)
    const kPos = new Float32Array([
      // Front torso (head to mid)
      0.42, 0.0, 0.0,     0.06, 0.03, 0.13,   0.06, 0.03, -0.13,
      // Rear torso (mid to tail base)
      0.06, 0.03, 0.13,  -0.30, 0.01, 0.0,    0.06, 0.03, -0.13,
      // Forked tail fin
     -0.28, 0.01, 0.0,   -0.52, 0.0, 0.14,   -0.44, 0.0, 0.0,
     -0.28, 0.01, 0.0,   -0.44, 0.0, 0.0,    -0.52, 0.0, -0.14,
      // Pectoral fins
      0.16, 0.01, 0.09,   0.02, 0.0, 0.24,    0.0, 0.01, 0.09,
      0.16, 0.01, -0.09,  0.0, 0.01, -0.09,   0.02, 0.0, -0.24
    ]);
    const koiGeo = new THREE.BufferGeometry();
    koiGeo.setAttribute('position', new THREE.BufferAttribute(kPos, 3));
    koiGeo.computeVertexNormals();

    const orbitArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const clusters: Array<[number, number]> = [
      [0, 10],
      [-10, 4],
      [-24, -14],
      [12, 6]
    ];

    for (let i = 0; i < count; i++) {
      const [cx, cz] = clusters[i % clusters.length];
      orbitArr[i * 4 + 0] = cx + (rng() - 0.5) * 6.0;
      orbitArr[i * 4 + 1] = 2.4 + rng() * 4.2;
      orbitArr[i * 4 + 2] = cz + (rng() - 0.5) * 6.0;
      orbitArr[i * 4 + 3] = (rng() > 0.5 ? 1 : -1) * (0.14 + rng() * 0.14);

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.85 + rng() * 0.55;
      paramsArr[i * 4 + 2] = -0.18 - rng() * 0.22;
      paramsArr[i * 4 + 3] = rng();
    }

    koiGeo.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(orbitArr, 4));
    koiGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.koiMaterial = createGoldenKoiMaterial();
    const inst = new THREE.InstancedMesh(koiGeo, this.koiMaterial, count);
    inst.name = 'GlowingKoiSchool';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 1;
    this.scene.add(inst);
  }

export function buildWoodenLanternPier(this: LanternNightScene): void {
    const pierGroup = new THREE.Group();
    pierGroup.name = 'LanternReleasePier';
    const mats = this.sharedMats!;

    // 1. Wet weathered teak planks (z = 14.5 .. 29.5, width = 8.4m) with subtle plank variation
    for (let idx = 0, z = 14.8; z <= 29.3; z += 0.46, idx++) {
      const w = 8.35 + ((idx % 3) - 1) * 0.05;
      const plankGeo = new THREE.BoxGeometry(w, 0.14, 0.40);
      const plank = new THREE.Mesh(plankGeo, mats.wetPierWood);
      plank.position.set(0, 0.44 + (idx % 2) * 0.004, z);
      pierGroup.add(plank);
    }

    // 2. Heavy timber stringer beams, cross joists & deep submerged pilings plunging to y = -1.8
    const beamGeo = new THREE.BoxGeometry(0.30, 0.28, 15.4);
    for (const bx of [-3.55, 0, 3.55]) {
      const beam = new THREE.Mesh(beamGeo, mats.carvedTimber);
      beam.position.set(bx, 0.25, 22.0);
      pierGroup.add(beam);
    }

    const submergedPilingGeo = new THREE.CylinderGeometry(0.16, 0.20, 2.4, 8);
    const stoneCollarGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.42, 8);
    for (const px of [-3.95, 3.95]) {
      for (const pz of [14.8, 18.4, 22.0, 25.6, 29.2]) {
        const piling = new THREE.Mesh(submergedPilingGeo, mats.carvedTimber);
        piling.position.set(px, -0.78, pz);
        pierGroup.add(piling);

        const collar = new THREE.Mesh(stoneCollarGeo, mats.stoneMasonry);
        collar.position.set(px, 0.08, pz);
        pierGroup.add(collar);
      }
    }

    // 3. Carved Pier Handrails & Turned Balusters along both sides (x = ±3.95, z = 14.8..29.2)
    const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.35, 8);
    const capGeo = new THREE.CylinderGeometry(0.15, 0.13, 0.08, 8);
    const railLen = 14.5;
    const topRailGeo = new THREE.BoxGeometry(0.14, 0.09, railLen);
    const midRailGeo = new THREE.BoxGeometry(0.10, 0.06, railLen);
    const balusterGeo = new THREE.CylinderGeometry(0.036, 0.045, 0.82, 6);

    for (const px of [-3.95, 3.95]) {
      const topRail = new THREE.Mesh(topRailGeo, mats.carvedTimber);
      topRail.position.set(px, 1.32, 22.0);
      pierGroup.add(topRail);

      const midRail = new THREE.Mesh(midRailGeo, mats.carvedTimber);
      midRail.position.set(px, 0.78, 22.0);
      pierGroup.add(midRail);

      for (let bz = 15.4; bz <= 28.8; bz += 0.96) {
        const bal = new THREE.Mesh(balusterGeo, mats.carvedTimber);
        bal.position.set(px, 0.92, bz);
        pierGroup.add(bal);
      }

      for (const pz of [14.8, 19.6, 24.4, 29.2]) {
        const post = new THREE.Mesh(postGeo, mats.carvedTimber);
        post.position.set(px, 0.82, pz);
        pierGroup.add(post);

        const cap = new THREE.Mesh(capGeo, mats.burnishedBrass);
        cap.position.set(px, 1.52, pz);
        pierGroup.add(cap);

        // 3D Hoi An ribbed post-lanterns atop railing posts
        if (pz === 14.8 || pz === 19.6 || pz === 24.4) {
          const lMat = pz === 19.6 ? mats.silkCrimson : mats.silkAmber;
          const postLantern = this.createSilkLanternUnit(0.15, 0.34, 'pumpkin', lMat, true);
          postLantern.position.set(px, 1.75, pz);
          pierGroup.add(postLantern);
        }
      }
    }

    // 4. Ornate Open Timber Harbor Gateway ("Cổng Bến Hoa Đăng") at z = 15.2 framing top-left/top-right of spawn view
    const gwZ = 15.2;
    const gwColGeo = new THREE.CylinderGeometry(0.17, 0.22, 4.75, 10);
    const gwPlinthGeo = new THREE.CylinderGeometry(0.34, 0.42, 0.46, 8);
    for (const sx of [-4.05, 4.05]) {
      const pl = new THREE.Mesh(gwPlinthGeo, mats.stoneMasonry);
      pl.position.set(sx, 0.62, gwZ);
      pierGroup.add(pl);

      const col = new THREE.Mesh(gwColGeo, mats.carvedTimber);
      col.position.set(sx, 2.82, gwZ);
      pierGroup.add(col);

      // Decorative diagonal carved timber knee-braces framing the top corners cleanly
      const brace = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 0.18), mats.carvedTimber);
      brace.position.set(sx + (sx < 0 ? 0.56 : -0.56), 4.05, gwZ);
      brace.rotation.z = sx < 0 ? 0.65 : -0.65;
      pierGroup.add(brace);
    }

    const lowerLintel = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.24, 0.34), mats.carvedTimber);
    lowerLintel.position.set(0, 4.45, gwZ);
    pierGroup.add(lowerLintel);

    const upperLintel = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.28, 0.42), mats.carvedTimber);
    upperLintel.position.set(0, 4.92, gwZ);
    pierGroup.add(upperLintel);

    // Sweeping upturned Vietnamese curved pagoda gateway roof with solid dark-timber soffit & rafters
    this.addGatewayRoofWithTimberSoffit(pierGroup, 10.6, 2.35, 7.9, 0.34, 1.32, 0.44, 5.00, gwZ, 13);

    // 6 Glowing 3D Hoi An Silk Lanterns framing top-left & top-right under the gateway eaves (center stays open!)
    const gwLanternSpecs: Array<{ x: number; y: number; r: number; h: number; profile: 'pumpkin' | 'garlic' | 'diamond'; mat: THREE.Material }> = [
      { x: -3.35, y: 3.72, r: 0.22, h: 0.48, profile: 'garlic', mat: mats.silkCrimson },
      { x: -2.65, y: 3.92, r: 0.20, h: 0.42, profile: 'pumpkin', mat: mats.silkAmber },
      { x: -1.95, y: 4.08, r: 0.17, h: 0.36, profile: 'diamond', mat: mats.silkGold },
      { x: 1.95, y: 4.08, r: 0.17, h: 0.36, profile: 'diamond', mat: mats.silkGold },
      { x: 2.65, y: 3.92, r: 0.20, h: 0.42, profile: 'pumpkin', mat: mats.silkAmber },
      { x: 3.35, y: 3.72, r: 0.22, h: 0.48, profile: 'garlic', mat: mats.silkCrimson }
    ];
    for (const gl of gwLanternSpecs) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 4.45 - gl.y, 5), mats.burnishedBrass);
      cord.position.set(gl.x, (4.45 + gl.y) * 0.5, gwZ);
      pierGroup.add(cord);

      const lantern = this.createSilkLanternUnit(gl.r, gl.h, gl.profile, gl.mat, true);
      lantern.position.set(gl.x, gl.y, gwZ);
      pierGroup.add(lantern);
    }

    // 5. Warm Deck Floor Lanterns illuminating wet wood plank grain along both pier edges
    const floorLanternCageGeo = new THREE.CylinderGeometry(0.15, 0.18, 0.32, 6);
    const floorLanternRoofGeo = new THREE.ConeGeometry(0.28, 0.16, 6);
    for (const fx of [-3.35, 3.35]) {
      for (const fz of [16.5, 19.6, 23.0]) {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.24, 0.12, 6), mats.stoneMasonry);
        base.position.set(fx, 0.56, fz);
        pierGroup.add(base);

        const chamber = new THREE.Mesh(floorLanternCageGeo, mats.silkGold);
        chamber.position.set(fx, 0.78, fz);
        pierGroup.add(chamber);

        const cap = new THREE.Mesh(floorLanternRoofGeo, mats.carvedTimber);
        cap.position.set(fx, 1.02, fz);
        pierGroup.add(cap);

        const halo = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), mats.halo);
        halo.position.set(fx, 0.78, fz);
        halo.renderOrder = 4;
        pierGroup.add(halo);
      }
    }

    // 6. Stepped stone & timber water-edge landing at z = 14.1 + mossy rock anchors
    const stoneLanding = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.24, 1.05), mats.stoneMasonry);
    stoneLanding.position.set(0, 0.14, 14.05);
    pierGroup.add(stoneLanding);

    const step = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.14, 0.85), mats.wetPierWood);
    step.position.set(0, 0.28, 14.15);
    pierGroup.add(step);

    this.addMossyRockFoundation(pierGroup, -4.4, 14.4, 0.8, 4, 101);
    this.addMossyRockFoundation(pierGroup, 4.4, 14.4, 0.8, 4, 202);

    // 7. Woven Bamboo Lotus-Release Baskets cleanly spaced on the pier deck (zero overlap!)
    const basketSpots: Array<[number, number, number]> = [
      [-2.25, 0.52, 16.2],
      [2.35, 0.52, 16.1],
      [1.10, 0.52, 17.65]
    ];
    const spareLotusGeo = createHoaDangGeometry();
    for (const [bx, by, bz] of basketSpots) {
      const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.52, 0.16, 12), mats.carvedTimber);
      tray.position.set(bx, by + 0.06, bz);
      pierGroup.add(tray);

      for (const [dx, dz, idx] of [[-0.22, -0.08, 0], [0.20, -0.10, 1], [0.02, 0.22, 2]]) {
        const spare = new THREE.Mesh(spareLotusGeo, idx === 1 ? mats.silkCrimson : mats.silkIvory);
        spare.position.set(bx + dx, by + 0.14, bz + dz);
        spare.scale.setScalar(0.58);
        pierGroup.add(spare);
      }
    }

    this.scene.add(pierGroup);
  }

export function buildPierSideLanternRaft(this: LanternNightScene): void {
    const raft = new THREE.Group();
    raft.name = 'PierSideLanternRaft';
    const mats = this.sharedMats!;

    const logGeo = new THREE.CylinderGeometry(0.11, 0.11, 3.6, 8);
    logGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const log = new THREE.Mesh(logGeo, mats.wetPierWood);
      log.position.set(-0.6 + i * 0.24, 0.06, 0);
      raft.add(log);
    }

    const tieGeo = new THREE.BoxGeometry(1.45, 0.06, 0.14);
    for (const tz of [-1.2, 1.2]) {
      const tie = new THREE.Mesh(tieGeo, mats.carvedTimber);
      tie.position.set(0, 0.16, tz);
      raft.add(tie);
    }

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 3.4, 6), mats.carvedTimber);
    pole.position.set(0.45, 0.24, 0.1);
    pole.rotation.x = Math.PI / 2 - 0.14;
    pole.rotation.z = 0.08;
    raft.add(pole);

    const spareGeo = createHoaDangGeometry();
    for (const [lx, lz] of [[-0.25, -0.55], [0.22, -0.45], [-0.12, 0.05], [0.28, 0.25], [-0.20, 0.65]]) {
      const l = new THREE.Mesh(spareGeo, mats.silkIvory);
      l.position.set(lx, 0.18, lz);
      l.scale.setScalar(0.54);
      raft.add(l);
    }

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.85, 5), mats.burnishedBrass);
    post.position.set(0, 0.56, -1.55);
    raft.add(post);

    const orb = this.createSilkLanternUnit(0.14, 0.30, 'pumpkin', mats.silkAmber, true);
    orb.position.set(0, 0.98, -1.55);
    raft.add(orb);

    const orbRefl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.65, 6), mats.waterReflColumn);
    orbRefl.position.set(0, -1.08, -1.55);
    orbRefl.renderOrder = 1;
    raft.add(orbRefl);

    raft.position.set(5.6, 0.02, 18.2);
    raft.rotation.y = -0.18;
    this.scene.add(raft);
    this.mooredRaft = raft;
  }

export function buildPierWishShrine(this: LanternNightScene): void {
    const shrine = new THREE.Group();
    shrine.name = 'PierWishShrine';
    const mats = this.sharedMats!;

    const colGeo = new THREE.CylinderGeometry(0.16, 0.20, 4.15, 10);
    const baseGeo = new THREE.CylinderGeometry(0.30, 0.36, 0.36, 8);
    for (const sx of [-3.65, 3.65]) {
      const base = new THREE.Mesh(baseGeo, mats.stoneMasonry);
      base.position.set(sx, 0.62, 27.6);
      shrine.add(base);

      const col = new THREE.Mesh(colGeo, mats.carvedTimber);
      col.position.set(sx, 2.52, 27.6);
      shrine.add(col);
    }

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.26, 0.36), mats.carvedTimber);
    lintel.position.set(0, 4.25, 27.6);
    shrine.add(lintel);

    this.addGatewayRoofWithTimberSoffit(shrine, 9.8, 2.05, 7.5, 0.32, 1.24, 0.38, 4.35, 27.6, 11);

    const bellCord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.48, 5), mats.burnishedBrass);
    bellCord.position.set(0, 3.92, 27.6);
    shrine.add(bellCord);

    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.26, 0.38, 10), mats.burnishedBrass);
    bell.position.set(0, 3.52, 27.6);
    shrine.add(bell);

    for (const sx of [-2.75, 2.75]) {
      const gl = this.createSilkLanternUnit(0.22, 0.48, 'garlic', mats.silkCrimson, true);
      gl.position.set(sx, 3.68, 27.6);
      shrine.add(gl);
    }

    // Wooden lantern-preparation table (x = -2.2, z = 25.8)
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 0.82), mats.wetPierWood);
    tableTop.position.set(-2.2, 1.18, 25.8);
    shrine.add(tableTop);

    const legGeo = new THREE.CylinderGeometry(0.04, 0.045, 0.68, 6);
    for (const dx of [-0.62, 0.62]) {
      for (const dz of [-0.28, 0.28]) {
        const leg = new THREE.Mesh(legGeo, mats.carvedTimber);
        leg.position.set(-2.2 + dx, 0.82, 25.8 + dz);
        shrine.add(leg);
      }
    }

    for (const [dx, mat] of [[-0.40, mats.silkAmber], [0.12, mats.silkIvory]] as const) {
      const sp = this.createSilkLanternUnit(0.18, 0.38, 'cylinder', mat, false);
      sp.position.set(-2.2 + dx, 1.44, 25.8);
      shrine.add(sp);
    }
    const lamp = this.createSilkLanternUnit(0.10, 0.20, 'pumpkin', mats.silkGold, true);
    lamp.position.set(-1.68, 1.32, 25.8);
    shrine.add(lamp);

    this.scene.add(shrine);
  }

export function buildSteppingStoneLanternPath(this: LanternNightScene): void {
    const pathGroup = new THREE.Group();
    pathGroup.name = 'SteppingStoneLanternPath';

    const basaltMat = new THREE.MeshStandardMaterial({
      color: '#151418',
      roughness: 0.9,
      metalness: 0.06
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#8f5a20',
      roughness: 0.45,
      metalness: 0.72
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffa434' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const stoneGeo = new THREE.CylinderGeometry(0.68, 0.78, 0.24, 7);
    const lanternPostGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.78, 6);
    const lanternFireGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.22, 6);
    const lanternCapGeo = new THREE.ConeGeometry(0.28, 0.22, 6);

    const stoneCount = 16;
    for (let i = 0; i < stoneCount; i++) {
      const t = i / (stoneCount - 1);
      // Graceful S-curve from (-4.6, 13.8) seamlessly onto the Moon Bridge East abutment (-17.0, -17.8)
      const x = -4.6 - t * 12.4 + Math.sin(t * Math.PI) * -2.2;
      const z = 13.8 - t * 31.6;

      const stone = new THREE.Mesh(stoneGeo, basaltMat);
      stone.position.set(x, -0.02, z);
      stone.scale.set(1.0 + (i % 3) * 0.1, 1, 0.85 + ((i + 1) % 2) * 0.18);
      stone.rotation.y = i * 0.85;
      pathGroup.add(stone);

      // Place miniature stone water-lanterns alternating along the stepping-stone edge
      if (i % 2 === 1 && i < 14) {
        const side = i % 4 === 1 ? -1.35 : 1.35;
        const lx = x + side;
        const lz = z;

        const post = new THREE.Mesh(lanternPostGeo, basaltMat);
        post.position.set(lx, 0.18, lz);
        pathGroup.add(post);

        const fire = new THREE.Mesh(lanternFireGeo, glowMat);
        fire.position.set(lx, 0.68, lz);
        pathGroup.add(fire);

        const cap = new THREE.Mesh(lanternCapGeo, brassMat);
        cap.position.set(lx, 0.90, lz);
        pathGroup.add(cap);

        const fireRefl = new THREE.Mesh(lanternFireGeo, reflMat);
        fireRefl.position.set(lx, -0.76, lz);
        fireRefl.scale.set(1.15, 1.8, 1.15);
        fireRefl.renderOrder = 1;
        pathGroup.add(fireRefl);
      }
    }

    // Curved basalt stepping-stone & timber footbridge spurs connecting Release Pier (±4.5, 18)
    // seamlessly to LanternWorkshopRaft (-19.0, 18) and TeaHouseBoatRaft (+19.0, 18)
    for (const side of [-1, 1]) {
      const spurCount = 11;
      for (let i = 0; i < spurCount; i++) {
        const t = i / (spurCount - 1);
        const sx = side * (4.6 + t * 14.4);
        const sz = 18.0 + Math.sin(t * Math.PI) * 1.15;
        const stone = new THREE.Mesh(stoneGeo, basaltMat);
        stone.position.set(sx, 0.0, sz);
        stone.scale.set(1.08, 1.0, 0.96);
        stone.rotation.y = i * 0.72;
        pathGroup.add(stone);

        if (i === 3 || i === 7) {
          const lx = sx;
          const lz = sz - 1.05;
          const post = new THREE.Mesh(lanternPostGeo, basaltMat);
          post.position.set(lx, 0.18, lz);
          pathGroup.add(post);

          const fire = new THREE.Mesh(lanternFireGeo, glowMat);
          fire.position.set(lx, 0.68, lz);
          pathGroup.add(fire);

          const cap = new THREE.Mesh(lanternCapGeo, brassMat);
          cap.position.set(lx, 0.90, lz);
          pathGroup.add(cap);

          const fireRefl = new THREE.Mesh(lanternFireGeo, reflMat);
          fireRefl.position.set(lx, -0.76, lz);
          fireRefl.scale.set(1.15, 1.8, 1.15);
          fireRefl.renderOrder = 1;
          pathGroup.add(fireRefl);
        }
      }
    }

    this.scene.add(pathGroup);
  }

export function buildAltarSteppingStones(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'AltarSteppingStones';

    const basaltMat = new THREE.MeshStandardMaterial({ color: '#151418', roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#8f5a20', roughness: 0.45, metalness: 0.72 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffa434' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const stoneGeo = new THREE.CylinderGeometry(0.62, 0.72, 0.22, 7);
    const postGeo = new THREE.CylinderGeometry(0.12, 0.16, 0.72, 6);
    const fireGeo = new THREE.CylinderGeometry(0.10, 0.10, 0.20, 6);
    const capGeo = new THREE.ConeGeometry(0.24, 0.20, 6);

    const stoneCount = 10;
    for (let i = 0; i < stoneCount; i++) {
      const t = i / (stoneCount - 1);
      const x = 4.6 + t * 8.1 + Math.sin(t * Math.PI) * 1.4;
      const z = 13.2 - t * 15.6;

      const stone = new THREE.Mesh(stoneGeo, basaltMat);
      stone.position.set(x, -0.02, z);
      stone.rotation.y = i * 0.9;
      group.add(stone);

      if (i % 2 === 1) {
        const side = i % 4 === 1 ? 1.25 : -1.25;
        const lx = x + side;

        const post = new THREE.Mesh(postGeo, basaltMat);
        post.position.set(lx, 0.16, z);
        group.add(post);

        const fire = new THREE.Mesh(fireGeo, glowMat);
        fire.position.set(lx, 0.62, z);
        group.add(fire);

        const cap = new THREE.Mesh(capGeo, brassMat);
        cap.position.set(lx, 0.82, z);
        group.add(cap);

        const refl = new THREE.Mesh(fireGeo, reflMat);
        refl.position.set(lx, -0.70, z);
        refl.scale.set(1.12, 1.75, 1.12);
        refl.renderOrder = 1;
        group.add(refl);
      }
    }

    this.scene.add(group);
  }

export function buildPaperUmbrellaRafts(this: LanternNightScene): void {
    this.umbrellaRafts = [];
    const root = new THREE.Group();
    root.name = 'PaperUmbrellaRafts';
    const mats = this.sharedMats!;

    const specs: Array<[number, number, number]> = [
      [-12, 12, 0.7],
      [18, -16, 3.2]
    ];

    const stoneShoalGeo = new THREE.CylinderGeometry(1.45, 1.82, 0.42, 9);
    const baseGeo = new THREE.CylinderGeometry(1.26, 1.38, 0.20, 10);
    const standGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.28, 8);
    const poleGeo = new THREE.CylinderGeometry(0.032, 0.04, 1.62, 6);
    const canopyGeo = new THREE.ConeGeometry(1.18, 0.38, 12, 1, true);
    const lotusGeo = createHoaDangGeometry();

    for (const [ux, uz, phase] of specs) {
      const g = new THREE.Group();

      // Grounded mossy stone & timber pontoon platform so parasol never floats above water
      const shoal = new THREE.Mesh(stoneShoalGeo, mats.mossyRock);
      shoal.position.y = -0.06;
      g.add(shoal);
      this.addMossyRockFoundation(g, 0, 0, 1.38, 5, Math.round((ux + 40) * 17 + phase * 10));

      const base = new THREE.Mesh(baseGeo, mats.wetPierWood);
      base.position.y = 0.14;
      g.add(base);

      const stand = new THREE.Mesh(standGeo, mats.stoneMasonry);
      stand.position.y = 0.34;
      g.add(stand);

      const pole = new THREE.Mesh(poleGeo, mats.carvedTimber);
      pole.position.set(-0.06, 1.06, 0);
      pole.rotation.z = 0.14;
      g.add(pole);

      const canopy = new THREE.Mesh(canopyGeo, mats.parasol);
      canopy.position.set(-0.17, 1.86, 0);
      canopy.rotation.z = 0.14;
      g.add(canopy);

      const core = this.createSilkLanternUnit(0.14, 0.28, 'pumpkin', mats.silkAmber, true);
      core.position.set(-0.12, 1.48, 0);
      g.add(core);

      for (let li = 0; li < 3; li++) {
        const ang = (li / 3) * Math.PI * 2 + 0.4;
        const l = new THREE.Mesh(lotusGeo, li === 1 ? mats.silkCrimson : mats.silkIvory);
        l.position.set(Math.cos(ang) * 0.78, 0.25, Math.sin(ang) * 0.78);
        l.scale.setScalar(0.55);
        g.add(l);
      }

      const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.18, 0.95, 8), mats.waterReflColumn);
      refl.position.set(-0.12, -1.35, 0);
      refl.renderOrder = 1;
      g.add(refl);

      g.position.set(ux, 0.02, uz);
      root.add(g);
      this.umbrellaRafts.push({ group: g, phase });
    }

    this.scene.add(root);
  }

export function buildFloatingLotusAltar(this: LanternNightScene): void {
    const altar = new THREE.Group();
    altar.name = 'FloatingLotusAltar';
    const mats = this.sharedMats!;

    // Octagonal stone masonry foundation + carved wet timber deck (grounded cleanly into water)
    const stonePlinth = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 3.05, 0.95, 8), mats.stoneMasonry);
    stonePlinth.position.y = -0.32;
    altar.add(stonePlinth);

    const raft = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.65, 0.22, 8), mats.wetPierWood);
    raft.position.y = 0.16;
    altar.add(raft);

    // Subtle sculpted glowing lotus flowers circling the platform rim (replaces spiky orange cones)
    const lotusGeo = createHoaDangGeometry();
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const l = new THREE.Mesh(lotusGeo, i % 2 === 0 ? mats.silkAmber : mats.silkCrimson);
      l.position.set(Math.cos(ang) * 1.85, 0.26, Math.sin(ang) * 1.85);
      l.scale.setScalar(0.85);
      altar.add(l);
    }

    // Central stone lotus pedestal & sculpted bronze incense tripod
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.05, 0.42, 8), mats.stoneMasonry);
    ped.position.y = 0.42;
    altar.add(ped);

    const tripodParts = createBronzeIncenseTripodParts(0, 0, 0, 0.85);
    if (tripodParts.limestoneParts.length > 0) {
      const stoneMesh = new THREE.Mesh(mergeNormalized(tripodParts.limestoneParts), mats.stoneMasonry);
      stoneMesh.position.y = 0.62;
      altar.add(stoneMesh);
    }
    const tripod = new THREE.Mesh(mergeNormalized(tripodParts.bronzeParts), mats.burnishedBrass);
    tripod.position.y = 0.62;
    altar.add(tripod);
    if (tripodParts.goldParts.length > 0) {
      const goldTrim = new THREE.Mesh(mergeNormalized(tripodParts.goldParts), mats.silkGold);
      goldTrim.position.y = 0.62;
      altar.add(goldTrim);
    }

    const coreLantern = this.createSilkLanternUnit(0.24, 0.46, 'garlic', mats.silkGold, true);
    coreLantern.position.y = 1.56;
    altar.add(coreLantern);

    // 6 perimeter brass candle lanterns
    const cupGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.22, 6);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const cx = Math.cos(ang) * 1.32;
      const cz = Math.sin(ang) * 1.32;

      const cup = new THREE.Mesh(cupGeo, mats.burnishedBrass);
      cup.position.set(cx, 0.34, cz);
      altar.add(cup);

      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.18, 6), mats.silkIvory);
      fl.position.set(cx, 0.52, cz);
      altar.add(fl);
    }

    const altarRefl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.72, 1.45, 8), mats.waterReflColumn);
    altarRefl.position.y = -0.95;
    altarRefl.renderOrder = 1;
    altar.add(altarRefl);

    const altarLight = new THREE.PointLight('#ff9d2e', 4.5, 22, 1.3);
    altarLight.position.set(0, 1.8, 0);
    altarLight.userData.baseIntensity = 4.5;
    altar.add(altarLight);
    this.warmLights.push(altarLight);

    altar.position.set(14, 0.02, -4);
    this.scene.add(altar);
    this.lotusAltar = altar;
  }

export function buildFloatingLotusBuds(this: LanternNightScene): void {
    const count = 24;
    const rng = mulberry32(18182026);
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.28, 0.01),
      new THREE.Vector2(0.22, 0.08),
      new THREE.Vector2(0.18, 0.22),
      new THREE.Vector2(0.11, 0.36),
      new THREE.Vector2(0.01, 0.44)
    ];
    const budGeo = new THREE.LatheGeometry(pts, 7);
    budGeo.computeVertexNormals();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const nearPav = i < 12;
      const cx = nearPav ? -36.0 : 28.0;
      const cz = nearPav ? -18.0 : -22.0;
      const ang = ((i % 12) / 12) * Math.PI * 2 + rng() * 0.25;
      const rad = 6.2 + rng() * 5.8;

      basePosArr[i * 4 + 0] = cx + Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 0.45 + rng() * 0.85;
      basePosArr[i * 4 + 2] = cz + Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 0.04 + rng() * 0.05;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.85 + rng() * 0.45;
      paramsArr[i * 4 + 2] = 0.45 + rng() * 0.35; // warm lotus-rose & amber
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeBuds = (isReflection: boolean): THREE.InstancedMesh => {
      const g = budGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.lotusBudReflMat = mat;
      } else {
        this.lotusBudMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FloatingLotusBudRefls' : 'FloatingLotusBuds';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeBuds(true));
    this.scene.add(makeBuds(false));
    budGeo.dispose();
  }

export function buildStarLotusHoaDang(this: LanternNightScene): void {
    const count = 24;
    const rng = mulberry32(21212026);
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 0.01),
      new THREE.Vector2(0.36, 0.02),
      new THREE.Vector2(0.28, 0.14),
      new THREE.Vector2(0.16, 0.24),
      new THREE.Vector2(0.04, 0.28)
    ];
    const starGeo = new THREE.LatheGeometry(pts, 5);
    starGeo.computeVertexNormals();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + rng() * 0.2;
      const rad = 18 + rng() * 38;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 0.65 + rng() * 1.4;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 8;
      basePosArr[i * 4 + 3] = 0.045 + rng() * 0.055;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.9 + rng() * 0.5;
      paramsArr[i * 4 + 2] = rng() * 0.4; // rich gold-amber star paper
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeStars = (isReflection: boolean): THREE.InstancedMesh => {
      const g = starGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.starHoaDangReflMat = mat;
      } else {
        this.starHoaDangMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'StarLotusHoaDangRefls' : 'StarLotusHoaDang';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeStars(true));
    this.scene.add(makeStars(false));
    starGeo.dispose();
  }

export function buildInnerSanctuaryHoaDang(this: LanternNightScene): void {
    const count = 80;
    const rng = mulberry32(25252026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      let x: number;
      let z: number;
      do {
        const ang = rng() * Math.PI * 2;
        const rad = 10 + rng() * 24;
        x = Math.cos(ang) * rad;
        z = Math.sin(ang) * rad - 4;
      } while (Math.abs(x) <= 5.5 && z >= 12.5 && z <= 31.5);

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.45 + rng() * 1.05;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = 0.04 + rng() * 0.05;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.56 + rng() * 0.34;
      paramsArr[i * 4 + 2] = 0.25 + rng() * 0.55;
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeInner = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.innerHoaDangReflMat = mat;
      } else {
        this.innerHoaDangMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'InnerSanctuaryHoaDangRefls' : 'InnerSanctuaryHoaDang';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeInner(true));
    this.scene.add(makeInner(false));
    baseGeo.dispose();
  }

export function buildRearSanctuaryHoaDang(this: LanternNightScene): void {
    const count = 48;
    const rng = mulberry32(27272026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      let x: number;
      let z: number;
      do {
        x = (rng() - 0.5) * 76.0;
        z = 16.0 + rng() * 40.0;
      } while (Math.abs(x) <= 6.2 && z <= 32.0);

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.5 + rng() * 1.1;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = 0.035 + rng() * 0.045;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.65 + rng() * 0.42;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeRear = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.rearHoaDangReflMat = mat;
      } else {
        this.rearHoaDangMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'RearSanctuaryHoaDangRefls' : 'RearSanctuaryHoaDang';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeRear(true));
    this.scene.add(makeRear(false));
    baseGeo.dispose();
  }

export function buildRearLotusBuds(this: LanternNightScene): void {
    const count = 24;
    const rng = mulberry32(310088);
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.26, 0.01),
      new THREE.Vector2(0.20, 0.08),
      new THREE.Vector2(0.16, 0.20),
      new THREE.Vector2(0.09, 0.34),
      new THREE.Vector2(0.01, 0.42)
    ];
    const budGeo = new THREE.LatheGeometry(pts, 7);
    budGeo.computeVertexNormals();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const cx = i < 12 ? -22.0 : 22.0;
      const ang = ((i % 12) / 12) * Math.PI * 2 + rng() * 0.25;
      const rad = 5.4 + rng() * 5.2;
      basePosArr[i * 4 + 0] = cx + Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 0.4 + rng() * 0.75;
      basePosArr[i * 4 + 2] = 18.0 + Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 0.035 + rng() * 0.04;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.78 + rng() * 0.42;
      paramsArr[i * 4 + 2] = 0.4 + rng() * 0.4;
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeRB = (isReflection: boolean): THREE.InstancedMesh => {
      const g = budGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.rearBudReflMat = mat;
      } else {
        this.rearBudMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'RearLotusBudRefls' : 'RearLotusBuds';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeRB(true));
    this.scene.add(makeRB(false));
    budGeo.dispose();
  }
