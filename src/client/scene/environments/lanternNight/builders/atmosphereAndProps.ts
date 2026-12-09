import * as THREE from 'three';
import {
  createGoldenKoiMaterial,
  createIncenseSmokeMaterial,
  createMoonWaterShimmerMaterial
} from '../../../shaders/lanternNightShader';
import {
  createBronzeIncenseTripodParts,
  createSculptedRockGeometry,
  createVietnameseCurvedRoofGeometry,
  mergeNormalized
} from '../../vietnam/vietnamGeometryHelpers';
import {
  LanternNightScene,
  createHoaDangGeometry,
  mulberry32
} from '../LanternNightScene';

export function addMossyRockFoundation(this: LanternNightScene, parent: THREE.Group, x: number, z: number, radius: number, count = 6, seed = 42): void {
    if (!this.sharedMats) return;
    const rng = mulberry32(seed);
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + rng() * 0.4;
      const dist = radius * (0.72 + rng() * 0.36);
      const rx = 0.55 + rng() * 0.75;
      const ry = 0.34 + rng() * 0.42;
      const rz = 0.55 + rng() * 0.75;
      const rockGeo = createSculptedRockGeometry(Math.floor(rng() * 9999), rx, ry, rz, 1);
      const rock = new THREE.Mesh(rockGeo, this.sharedMats.mossyRock);
      rock.position.set(x + Math.cos(ang) * dist, ry * 0.12 - 0.08, z + Math.sin(ang) * dist);
      rock.rotation.y = rng() * Math.PI * 2;
      parent.add(rock);
    }
}

export function buildRearKoiSchool(this: LanternNightScene): void {
    const count = 12;
    const rng = mulberry32(280099);
    const kPos = new Float32Array([
      0.42, 0.0, 0.0, 0.06, 0.03, 0.13, 0.06, 0.03, -0.13,
      0.06, 0.03, 0.13, -0.30, 0.01, 0.0, 0.06, 0.03, -0.13,
      -0.28, 0.01, 0.0, -0.52, 0.0, 0.14, -0.44, 0.0, 0.0,
      -0.28, 0.01, 0.0, -0.44, 0.0, 0.0, -0.52, 0.0, -0.14
    ]);
    const koiGeo = new THREE.BufferGeometry();
    koiGeo.setAttribute('position', new THREE.BufferAttribute(kPos, 3));
    koiGeo.computeVertexNormals();

    const orbitArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const cx = i < 6 ? -22 : 22;
      orbitArr[i * 4 + 0] = cx + (rng() - 0.5) * 4.5;
      orbitArr[i * 4 + 1] = 2.8 + rng() * 3.6;
      orbitArr[i * 4 + 2] = 18 + (rng() - 0.5) * 4.5;
      orbitArr[i * 4 + 3] = (rng() > 0.5 ? 1 : -1) * (0.14 + rng() * 0.12);

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.85 + rng() * 0.45;
      paramsArr[i * 4 + 2] = -0.18 - rng() * 0.2;
      paramsArr[i * 4 + 3] = rng();
    }

    koiGeo.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(orbitArr, 4));
    koiGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.rearKoiMat = createGoldenKoiMaterial();
    const koiInst = new THREE.InstancedMesh(koiGeo, this.rearKoiMat, count);
    koiInst.name = 'RearKoiSchool';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) koiInst.setMatrixAt(i, identity);
    koiInst.instanceMatrix.needsUpdate = true;
    koiInst.frustumCulled = false;
    koiInst.renderOrder = 1;
    this.scene.add(koiInst);
}

export function buildPierMooringPosts(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'PierMooringPosts';
    const mats = this.sharedMats!;

    const postGeo = new THREE.CylinderGeometry(0.11, 0.15, 1.85, 8);
    for (const px of [-6.4, 6.4]) {
      for (const pz of [15.0, 20.0, 25.0]) {
        const post = new THREE.Mesh(postGeo, mats.carvedTimber);
        post.position.set(px, 0.12, pz);
        group.add(post);

        const lUnit = this.createSilkLanternUnit(0.12, 0.24, 'pumpkin', mats.silkAmber, true);
        lUnit.position.set(px, 1.15, pz);
        group.add(lUnit);

        const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.10, 0.55, 6), mats.waterReflColumn);
        refl.position.set(px, -1.16, pz);
        refl.renderOrder = 1;
        group.add(refl);
      }
    }

    this.scene.add(group);
}

export function buildPierCandleStands(this: LanternNightScene): void {
    const stands = new THREE.Group();
    stands.name = 'PierCandleStands';
    const mats = this.sharedMats!;
    const waxMat = new THREE.MeshStandardMaterial({ color: '#e8c488', roughness: 0.7 });

    const pedGeo = new THREE.CylinderGeometry(0.06, 0.14, 0.72, 8);
    const trayGeo = new THREE.CylinderGeometry(0.28, 0.22, 0.06, 8);
    const candleGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.18, 6);
    const flameGeo = new THREE.ConeGeometry(0.035, 0.11, 5);

    for (const sx of [-3.2, 3.2]) {
      const g = new THREE.Group();
      const ped = new THREE.Mesh(pedGeo, mats.burnishedBrass);
      ped.position.y = 0.62;
      g.add(ped);

      const tray = new THREE.Mesh(trayGeo, mats.burnishedBrass);
      tray.position.y = 0.98;
      g.add(tray);

      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const cx = Math.cos(ang) * 0.12;
        const cz = Math.sin(ang) * 0.12;
        const h = 0.14 + (i % 2) * 0.06;

        const c = new THREE.Mesh(candleGeo, waxMat);
        c.position.set(cx, 1.01 + h * 0.5, cz);
        c.scale.y = h / 0.18;
        g.add(c);

        const fl = new THREE.Mesh(flameGeo, mats.silkIvory);
        fl.position.set(cx, 1.05 + h, cz);
        g.add(fl);
      }

      const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.65, 6), mats.waterReflColumn);
      refl.position.y = -1.12;
      refl.renderOrder = 1;
      g.add(refl);

      g.position.set(sx, 0, 14.3);
      stands.add(g);
    }

    this.scene.add(stands);
}

export function buildPierCraneNeckPoles(this: LanternNightScene): void {
    const poles = new THREE.Group();
    poles.name = 'PierCraneNeckPoles';
    const mats = this.sharedMats!;

    const poleSpecs: Array<{ x: number; z: number; dx: number; dz: number }> = [
      { x: -3.95, z: 14.6, dx: -1.15, dz: -0.95 },
      { x: 3.95, z: 14.6, dx: 1.15, dz: -0.95 },
      { x: -31.8, z: -14.8, dx: 0.9, dz: 1.0 },
      { x: -31.8, z: -21.2, dx: 0.9, dz: -1.0 }
    ];

    const bellGeo = new THREE.CylinderGeometry(0.06, 0.10, 0.18, 6);

    for (const s of poleSpecs) {
      const p0 = new THREE.Vector3(s.x, 0.45, s.z);
      const p1 = new THREE.Vector3(s.x + s.dx * 0.35, 3.15, s.z + s.dz * 0.35);
      const p2 = new THREE.Vector3(s.x + s.dx, 2.75, s.z + s.dz);
      const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
      poles.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.04, 6, false), mats.carvedTimber));

      const bell = new THREE.Mesh(bellGeo, mats.burnishedBrass);
      bell.position.set(p2.x, p2.y - 0.18, p2.z);
      poles.add(bell);

      const gl = this.createSilkLanternUnit(0.18, 0.38, 'garlic', mats.silkAmber, true);
      gl.position.set(p2.x, p2.y - 0.56, p2.z);
      poles.add(gl);

      const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.85, 6), mats.waterReflColumn);
      refl.position.set(p2.x, -(p2.y - 0.56) * 1.08, p2.z);
      refl.renderOrder = 1;
      poles.add(refl);
    }

    this.scene.add(poles);
}

export function buildPierWishingBoard(this: LanternNightScene): void {
    const board = new THREE.Group();
    board.name = 'PierWishingBoard';
    const mats = this.sharedMats!;

    const plaqueMat = new THREE.MeshStandardMaterial({
      color: '#d99846',
      emissive: '#592808',
      emissiveIntensity: 0.48,
      roughness: 0.6
    });

    const postGeo = new THREE.CylinderGeometry(0.055, 0.06, 2.05, 6);
    for (const dx of [-0.72, 0.72]) {
      const p = new THREE.Mesh(postGeo, mats.carvedTimber);
      p.position.set(dx, 1.48, 0);
      board.add(p);
    }

    const roof = new THREE.Mesh(createVietnameseCurvedRoofGeometry(2.1, 0.85, 1.5, 0.2, 0.45, 0.16, 4, 3), mats.pagodaRoof);
    roof.position.set(0, 2.50, 0);
    board.add(roof);

    const barGeo = new THREE.BoxGeometry(1.42, 0.04, 0.04);
    const cardGeo = new THREE.BoxGeometry(0.14, 0.24, 0.02);
    for (let row = 0; row < 2; row++) {
      const ry = 2.08 - row * 0.44;
      const bar = new THREE.Mesh(barGeo, mats.carvedTimber);
      bar.position.set(0, ry, 0);
      board.add(bar);

      for (let i = 0; i < 6; i++) {
        const card = new THREE.Mesh(cardGeo, plaqueMat);
        card.position.set(-0.52 + i * 0.21, ry - 0.18, 0);
        card.rotation.z = ((i + row) % 3 - 1) * 0.06;
        board.add(card);
      }
    }

    board.position.set(2.35, 0, 25.4);
    board.rotation.y = -0.35;
    this.scene.add(board);
}

export function buildPierTipIncenseBurner(this: LanternNightScene): void {
    const censer = new THREE.Group();
    censer.name = 'PierTipIncenseBurner';
    censer.position.set(0, 0.52, 28.4);
    const mats = this.sharedMats!;

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 0.24, 8), mats.stoneMasonry);
    ped.position.y = 0.12;
    censer.add(ped);

    const tripodParts = createBronzeIncenseTripodParts(0, 0, 0, 0.62);
    if (tripodParts.limestoneParts.length > 0) {
      const stoneMesh = new THREE.Mesh(mergeNormalized(tripodParts.limestoneParts), mats.stoneMasonry);
      stoneMesh.position.y = 0.24;
      censer.add(stoneMesh);
    }
    const tripod = new THREE.Mesh(mergeNormalized(tripodParts.bronzeParts), mats.burnishedBrass);
    tripod.position.y = 0.24;
    censer.add(tripod);
    if (tripodParts.goldParts.length > 0) {
      const goldTrim = new THREE.Mesh(mergeNormalized(tripodParts.goldParts), mats.silkGold);
      goldTrim.position.y = 0.24;
      censer.add(goldTrim);
    }

    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 10), mats.silkGold);
    glow.position.y = 0.68;
    censer.add(glow);

    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 12), mats.halo);
    halo.position.y = 0.72;
    halo.renderOrder = 4;
    censer.add(halo);

    this.scene.add(censer);
}

export function buildPierViewingBenches(this: LanternNightScene): void {
    const benches = new THREE.Group();
    benches.name = 'PierViewingBenches';
    const mats = this.sharedMats!;

    const seatGeo = new THREE.BoxGeometry(0.58, 0.08, 2.45);
    const backGeo = new THREE.BoxGeometry(0.08, 0.38, 2.45);
    const legGeo = new THREE.BoxGeometry(0.48, 0.42, 0.10);

    for (const bx of [-3.1, 3.1]) {
      const seat = new THREE.Mesh(seatGeo, mats.wetPierWood);
      seat.position.set(bx, 0.94, 22.0);
      benches.add(seat);

      const backrest = new THREE.Mesh(backGeo, mats.carvedTimber);
      backrest.position.set(bx + (bx < 0 ? -0.24 : 0.24), 1.15, 22.0);
      benches.add(backrest);

      for (const dz of [-0.95, 0.95]) {
        const leg = new THREE.Mesh(legGeo, mats.carvedTimber);
        leg.position.set(bx, 0.72, 22.0 + dz);
        benches.add(leg);
      }

      const cup = this.createSilkLanternUnit(0.08, 0.16, 'pumpkin', mats.silkGold, true);
      cup.position.set(bx, 1.08, 20.95);
      benches.add(cup);
    }

    this.scene.add(benches);
}

export function buildAltarIncenseSmoke(this: LanternNightScene): void {
    const count = 36;
    const rng = mulberry32(60602026);
    const originArr = new Float32Array(count * 4);
    const smokeArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const onAltar = i < 24;
      originArr[i * 4 + 0] = onAltar ? 14.0 + (rng() - 0.5) * 0.24 : -1.68 + (rng() - 0.5) * 0.12;
      originArr[i * 4 + 1] = onAltar ? 1.52 : 1.38;
      originArr[i * 4 + 2] = onAltar ? -4.0 + (rng() - 0.5) * 0.24 : 25.8 + (rng() - 0.5) * 0.12;
      originArr[i * 4 + 3] = rng(); // phase 0..1

      smokeArr[i * 2 + 0] = 0.08 + rng() * 0.06; // riseSpeed
      smokeArr[i * 2 + 1] = onAltar ? 0.55 + rng() * 0.45 : 0.32 + rng() * 0.28;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(originArr, 4));
    quad.setAttribute('aSmoke', new THREE.InstancedBufferAttribute(smokeArr, 2));

    this.incenseSmokeMaterial = createIncenseSmokeMaterial();
    const smokeInst = new THREE.InstancedMesh(quad, this.incenseSmokeMaterial, count);
    smokeInst.name = 'AltarIncenseSmoke';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) smokeInst.setMatrixAt(i, identity);
    smokeInst.instanceMatrix.needsUpdate = true;
    smokeInst.frustumCulled = false;
    smokeInst.renderOrder = 4;
    this.scene.add(smokeInst);
}

export function buildPavilionOfferingTable(this: LanternNightScene): void {
    const table = new THREE.Group();
    table.name = 'PavilionOfferingTable';
    table.position.set(-36.0, 0.62, -18.0);

    const lacquerMat = new THREE.MeshStandardMaterial({ color: '#1a0f0a', roughness: 0.72 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a66e26', roughness: 0.36, metalness: 0.82 });
    const cupMat = new THREE.MeshStandardMaterial({ color: '#d8c4a0', roughness: 0.55 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb84d' });

    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.08, 8), lacquerMat);
    top.position.y = 0.56;
    table.add(top);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.54, 8), lacquerMat);
    ped.position.y = 0.27;
    table.add(ped);

    // Antique bronze singing bowl + striker
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.16, 10), brassMat);
    bowl.position.set(-0.42, 0.68, 0.18);
    table.add(bowl);

    // Twin porcelain tea cups
    const cupGeo = new THREE.CylinderGeometry(0.06, 0.045, 0.08, 7);
    for (const [cx, cz] of [[0.42, 0.24], [0.46, -0.22]]) {
      const cup = new THREE.Mesh(cupGeo, cupMat);
      cup.position.set(cx, 0.64, cz);
      table.add(cup);
    }

    // Warm central lotus table-lantern
    const lantern = new THREE.Mesh(createHoaDangGeometry(), glowMat);
    lantern.position.set(0, 0.60, 0);
    lantern.scale.setScalar(0.68);
    table.add(lantern);

    this.scene.add(table);
}

export function buildDistantPagodaSilhouettes(this: LanternNightScene): void {
    const pagodas = new THREE.Group();
    pagodas.name = 'DistantPagodaSilhouettes';
    const mats = this.sharedMats!;

    for (const px of [-68, 68]) {
      const p = new THREE.Group();
      p.position.set(px, 0, -76);
      this.addMossyRockFoundation(p, 0, 0, 4.2, 7, px > 0 ? 901 : 902);

      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.2, 0.9, 8), mats.stoneMasonry);
      plinth.position.y = 0.25;
      p.add(plinth);

      for (let tier = 0; tier < 5; tier++) {
        const y = 1.6 + tier * 2.25;
        const r = 2.7 - tier * 0.34;

        const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.78, 1.65, 8), mats.carvedTimber);
        body.position.y = y;
        p.add(body);

        const roof = new THREE.Mesh(
          createVietnameseCurvedRoofGeometry(r * 2.45, r * 2.45, r * 1.05, r * 1.05, 0.95, 0.32, 6, 6),
          mats.pagodaRoof
        );
        roof.position.y = y + 0.75;
        p.add(roof);

        const win = this.createRecessedLatticeWindowGroup(0.62, 0.72, 2, 2);
        win.position.set(0, y, r * 0.77);
        p.add(win);

        const winRefl = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 1.45), mats.waterReflColumn);
        winRefl.position.set(0, -y * 1.08, r * 0.78);
        winRefl.renderOrder = 1;
        p.add(winRefl);
      }

      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.18, 2.4, 8), mats.burnishedBrass);
      spire.position.y = 13.0;
      p.add(spire);

      pagodas.add(p);
    }

    this.scene.add(pagodas);
}

export function buildSubmergedCrescentReflection(this: LanternNightScene): void {
    const shimmerGeo = new THREE.PlaneGeometry(14.0, 38.0);
    shimmerGeo.rotateX(-Math.PI / 2);
    const mat = createMoonWaterShimmerMaterial();
    this.sharedShaderMats.push(mat);
    const crescent = new THREE.Mesh(shimmerGeo, mat);
    crescent.name = 'SubmergedCrescentReflection';
    crescent.position.set(1.5, 0.014, -28.0);
    crescent.renderOrder = 2;
    this.scene.add(crescent);
    this.crescentRefl = crescent;
}

export function buildWorkshopDryingRacks(this: LanternNightScene): void {
    const racks = new THREE.Group();
    racks.name = 'WorkshopDryingRacks';
    const mats = this.sharedMats!;

    const postGeo = new THREE.CylinderGeometry(0.05, 0.06, 2.2, 6);
    const barGeo = new THREE.CylinderGeometry(0.04, 0.04, 2.8, 6);
    barGeo.rotateZ(Math.PI / 2);

    for (const [rx, rz] of [[-17.2, 18.4], [-26.8, 17.6]]) {
      const g = new THREE.Group();
      for (const dx of [-1.25, 1.25]) {
        const p = new THREE.Mesh(postGeo, mats.carvedTimber);
        p.position.set(dx, 0.85, 0);
        g.add(p);
      }
      const bar = new THREE.Mesh(barGeo, mats.carvedTimber);
      bar.position.y = 1.9;
      g.add(bar);

      for (const [idx, lx] of ([-0.75, 0.0, 0.75] as const).entries()) {
        const l = this.createSilkLanternUnit(0.15, 0.34, 'pumpkin', idx === 1 ? mats.silkCrimson : mats.silkAmber, true);
        l.position.set(lx, 1.52, 0);
        g.add(l);

        const lr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.85, 6), mats.waterReflColumn);
        lr.position.set(lx, -1.65, 0);
        lr.renderOrder = 1;
        g.add(lr);
      }

      g.position.set(rx, 0, rz);
      g.rotation.y = 0.55;
      racks.add(g);
    }

    this.scene.add(racks);
}

export function buildTeaHouseEntryArch(this: LanternNightScene): void {
    const group = new THREE.Group();
    group.name = 'TeaHouseEntryArch';
    group.position.set(17.2, 0, 18.4);
    group.rotation.y = -0.55;

    const bambooMat = new THREE.MeshStandardMaterial({ color: '#17100b', roughness: 0.88 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffa838' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-1.4, -0.2, 0),
      new THREE.Vector3(0, 3.2, 0),
      new THREE.Vector3(1.4, -0.2, 0)
    );
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.06, 5, false), bambooMat));

    const orbGeo = new THREE.CylinderGeometry(0.15, 0.12, 0.34, 7);
    for (const t of [0.28, 0.5, 0.72]) {
      const pt = curve.getPoint(t);
      const l = new THREE.Mesh(orbGeo, glowMat);
      l.position.set(pt.x, pt.y - 0.34, 0);
      group.add(l);

      const lr = new THREE.Mesh(orbGeo, reflMat);
      lr.position.set(pt.x, -(pt.y - 0.34) * 1.08, 0);
      lr.scale.set(1.15, 1.85, 1.15);
      lr.renderOrder = 1;
      group.add(lr);
    }

    // Miniature moored wooden tea-delivery skiff beside the arch
    const skiff = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 3.2), bambooMat);
    skiff.position.set(2.2, 0.08, 1.4);
    skiff.rotation.y = 0.22;
    group.add(skiff);

    this.scene.add(group);
}

export function buildWestPavilionMooringDock(this: LanternNightScene): void {
    const dock = new THREE.Group();
    dock.name = 'WestPavilionMooringDock';
    const mats = this.sharedMats!;

    const walkway = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.18, 1.65), mats.wetPierWood);
    walkway.position.set(0, 0.14, 0);
    dock.add(walkway);

    const pilingGeo = new THREE.CylinderGeometry(0.08, 0.11, 1.35, 6);
    for (const px of [-2.2, 0, 2.2]) {
      for (const pz of [-0.66, 0.66]) {
        const piling = new THREE.Mesh(pilingGeo, mats.carvedTimber);
        piling.position.set(px, -0.42, pz);
        dock.add(piling);
      }
    }

    const postGeo = new THREE.CylinderGeometry(0.075, 0.095, 1.9, 6);
    const orbGeo = new THREE.CylinderGeometry(0.14, 0.11, 0.34, 7);
    const capGeo = new THREE.ConeGeometry(0.20, 0.14, 7);

    for (const pz of [-0.66, 0.66]) {
      const post = new THREE.Mesh(postGeo, mats.carvedTimber);
      post.position.set(2.35, 1.05, pz);
      dock.add(post);

      const orb = new THREE.Mesh(orbGeo, mats.silkAmber);
      orb.position.set(2.35, 1.88, pz);
      dock.add(orb);

      const cap = new THREE.Mesh(capGeo, mats.burnishedBrass);
      cap.position.set(2.35, 2.12, pz);
      dock.add(cap);

      const refl = new THREE.Mesh(orbGeo, mats.waterReflColumn);
      refl.position.set(2.35, -2.02, pz);
      refl.scale.set(1.16, 2.05, 1.16);
      refl.renderOrder = 1;
      dock.add(refl);
    }

    dock.position.set(-29.8, 0.02, -22.5);
    dock.rotation.y = 0.32;
    this.scene.add(dock);
}

export function buildEastPavilionMooringDock(this: LanternNightScene): void {
    const dock = new THREE.Group();
    dock.name = 'EastPavilionMooringDock';
    const mats = this.sharedMats!;

    // Grounded timber plank gangway extending seamlessly from EastViewingPavilionRaft toward WaterArchwayGate
    const walkway = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.18, 1.65), mats.wetPierWood);
    walkway.position.set(0, 0.14, 0);
    dock.add(walkway);

    const pilingGeo = new THREE.CylinderGeometry(0.08, 0.11, 1.35, 6);
    for (const px of [-2.2, 0, 2.2]) {
      for (const pz of [-0.66, 0.66]) {
        const piling = new THREE.Mesh(pilingGeo, mats.carvedTimber);
        piling.position.set(px, -0.42, pz);
        dock.add(piling);
      }
    }

    // Twin bronze mooring lantern posts + mirror water reflections
    const postGeo = new THREE.CylinderGeometry(0.075, 0.095, 1.9, 6);
    const orbGeo = new THREE.CylinderGeometry(0.14, 0.11, 0.34, 7);
    const capGeo = new THREE.ConeGeometry(0.20, 0.14, 7);

    for (const pz of [-0.66, 0.66]) {
      const post = new THREE.Mesh(postGeo, mats.carvedTimber);
      post.position.set(-2.35, 0.98, pz);
      dock.add(post);

      const orb = new THREE.Mesh(orbGeo, mats.silkAmber);
      orb.position.set(-2.35, 1.88, pz);
      dock.add(orb);

      const cap = new THREE.Mesh(capGeo, mats.burnishedBrass);
      cap.position.set(-2.35, 2.12, pz);
      dock.add(cap);

      const refl = new THREE.Mesh(orbGeo, mats.waterReflColumn);
      refl.position.set(-2.35, -2.02, pz);
      refl.scale.set(1.15, 2.0, 1.15);
      refl.renderOrder = 1;
      dock.add(refl);
    }

    dock.position.set(29.8, 0.02, -22.5);
    dock.rotation.y = -0.32;
    this.scene.add(dock);
}
