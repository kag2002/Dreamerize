import * as THREE from 'three';
import {
  HARBOR_BASIN_RADIUS,
  HARBOR_BASIN_Z,
  HARBOR_CENTER_X,
  HARBOR_LIGHTHOUSE_X,
  HARBOR_LIGHTHOUSE_Y,
  HARBOR_LIGHTHOUSE_Z,
  HARBOR_WHARF_X,
  HARBOR_WHARF_Y,
  HARBOR_WHARF_Z,
  WATER_LEVEL_Y,
  getTerrainHeight,
} from '../inlayTerrain';
import {
  createCurvedRoofAssembly,
  createTraditionalColumn,
  type WorldBuildContext,
} from '../roofGeometry';
import type { ZoneUpdateHook } from './zone1Avenue';

function addGroundedHarborWalkway(
  ctx: WorldBuildContext,
  parent: THREE.Group,
  startX: number,
  startZ: number,
  endX: number,
  endZ: number,
  steps: number,
  stoneMat: THREE.Material,
): void {
  const slabHeight = 1.8;
  const slabGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(3.2, slabHeight, 2.3));
  const inst = new THREE.InstancedMesh(slabGeo, stoneMat, steps);
  inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const yaw = Math.atan2(endX - startX, endZ - startZ);
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const x = startX + (endX - startX) * t;
    const z = startZ + (endZ - startZ) * t;
    const y = getTerrainHeight(x, z);
    const topY = Math.max(y, WATER_LEVEL_Y + 0.12) + 0.08;
    dummy.position.set(x, topY - slabHeight * 0.5, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  parent.add(inst);
}

/**
 * Builds Zone 13 (South Grand Heritage Harbor & Imperial Sea Gate) containing
 * the final 3 unified whole monumental architectural landmarks (#198..#200):
 * - #198: ThuyMon_NamHai_KhamOc (Grand Southern Imperial Sea Gate & Twin Watchtowers)
 * - #199: LauVongNguyet_HaiDang (Octagonal Southern Moon-Watching Lighthouse Pavilion)
 * - #200: BenThuyen_HoangGia_LongChau (Imperial Covered Wharf & Twin-Deck Royal Dragon Ship)
 */
export function buildOuterRealm13Harbor(
  ctx: WorldBuildContext,
  parent: THREE.Group,
): ZoneUpdateHook {
  const z13 = new THREE.Group();
  z13.name = 'Zone13_SouthernHeritageHarbor';

  let beaconOrb: THREE.Mesh | null = null;
  let royalDragonShip: THREE.Group | null = null;
  const shipBaseY = WATER_LEVEL_Y + 0.12;

  // Deeply grounded coastal stone walkways linking Zone 1, Zone 7, and Zone 8 into Zone 13
  addGroundedHarborWalkway(ctx, z13, 0, 56, 0, 78, 9, ctx.materials.darkStonePlinth);
  addGroundedHarborWalkway(ctx, z13, -10, 82, -22, 92, 6, ctx.materials.darkStonePlinth);
  addGroundedHarborWalkway(ctx, z13, 10, 82, 22, 90, 6, ctx.materials.darkStonePlinth);
  addGroundedHarborWalkway(ctx, z13, 56, 68, 28, 90, 12, ctx.materials.darkStonePlinth);
  addGroundedHarborWalkway(ctx, z13, -52, 68, -28, 90, 11, ctx.materials.darkStonePlinth);

  // Mirror lacquer water surface for the Southern Harbor Basin
  const harborWater = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CircleGeometry(HARBOR_BASIN_RADIUS + 1.2, 42)),
    ctx.materials.mirrorWater,
  );
  harborWater.rotation.x = -Math.PI / 2;
  harborWater.position.set(HARBOR_CENTER_X, WATER_LEVEL_Y, HARBOR_BASIN_Z);
  z13.add(harborWater);

  // =========================================================================
  // LANDMARK #198: ThuyMon_NamHai_KhamOc (Southern Imperial Sea Gate)
  // =========================================================================
  {
    const gx = HARBOR_CENTER_X;
    const gz = 80;
    const gy = getTerrainHeight(gx, gz);
    ctx.registry.registerBox(gx - 10.6, gx + 10.6, gz - 4.4, gz + 4.4, 'building', 'thuy_mon_nam_hai');

    const seaGate = new THREE.Group();
    seaGate.name = 'ThuyMon_NamHai_KhamOc';
    seaGate.position.set(gx, gy - 0.08, gz);

    // Massive twin stone watchtower bastions framing the central royal harbor passage
    const pierConfigs: Array<[number, number]> = [
      [-7.4, 4.4],
      [7.4, 4.4],
    ];
    for (const [px, pw] of pierConfigs) {
      // Stepped lacquer base plinth (Đế) with 24K gold-leaf trim
      const pierBase = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(pw + 0.44, 0.56, 6.24)),
        ctx.materials.darkStonePlinth,
      );
      pierBase.position.set(px, 0.28, 0);
      pierBase.receiveShadow = true;
      seaGate.add(pierBase);

      const baseGoldTrim = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(pw + 0.5, 0.12, 6.3)),
        ctx.materials.goldLeaf24K,
      );
      baseGoldTrim.position.set(px, 0.58, 0);
      seaGate.add(baseGoldTrim);

      const pier = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(pw, 4.6, 5.8)),
        ctx.materials.darkStonePlinth,
      );
      pier.position.set(px, 2.3, 0);
      pier.castShadow = true;
      pier.receiveShadow = true;
      seaGate.add(pier);

      // Ornate vermilion lacquer & 24K gold-framed facade panels + nacre medallions (North & South)
      for (const zSign of [-1, 1]) {
        const goldFrame = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.BoxGeometry(pw - 0.85, 2.75, 0.12)),
          ctx.materials.goldLeaf24K,
        );
        goldFrame.position.set(px, 2.45, zSign * 2.92);
        seaGate.add(goldFrame);

        const vermilionPanel = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.BoxGeometry(pw - 1.15, 2.45, 0.15)),
          ctx.materials.vermilionLacquer,
        );
        vermilionPanel.position.set(px, 2.45, zSign * 2.93);
        seaGate.add(vermilionPanel);

        const nacreMedallion = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.68, 0.68, 0.08, 16)),
          ctx.materials.nacreIridescent,
        );
        nacreMedallion.rotation.x = Math.PI / 2;
        nacreMedallion.position.set(px, 2.45, zSign * 3.01);
        seaGate.add(nacreMedallion);
      }

      const abaloneBand = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(pw + 0.14, 0.38, 5.94)),
        ctx.materials.nacreIridescent,
      );
      abaloneBand.position.set(px, 4.35, 0);
      seaGate.add(abaloneBand);
    }

    // Archway lintel deck bridging the wide central sea gate + gilded upper/lower cornices
    const lintelDeck = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(19.6, 1.05, 6.2)),
      ctx.materials.darkStonePlinth,
    );
    lintelDeck.position.y = 5.1;
    lintelDeck.castShadow = true;
    seaGate.add(lintelDeck);

    for (const cy of [4.62, 5.62]) {
      const lintelGoldCornice = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(19.86, 0.12, 6.42)),
        ctx.materials.goldLeaf24K,
      );
      lintelGoldCornice.position.y = cy;
      seaGate.add(lintelGoldCornice);
    }

    // Gilded royal horizontal signboard plaques on both North & South facades
    for (const zSign of [-1, 1]) {
      const frame = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(5.2, 1.15, 0.24)),
        ctx.materials.vermilionLacquer,
      );
      frame.position.set(0, 5.12, zSign * 3.16);
      seaGate.add(frame);

      const goldFace = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(4.7, 0.78, 0.28)),
        ctx.materials.goldLeaf24K,
      );
      goldFace.position.set(0, 5.12, zSign * 3.19);
      seaGate.add(goldFace);
    }

    // Upper imperial harbor pavilion colonnade
    for (const cx of [-6.4, -3.2, 0, 3.2, 6.4]) {
      for (const cz of [-2.0, 2.0]) {
        seaGate.add(
          createTraditionalColumn(ctx, {
            id: `thuymon_col_${cx}_${cz}`,
            x: cx,
            z: cz,
            supportY: 5.62,
            height: 3.7,
            radius: 0.21,
            shaftMaterial: ctx.materials.vermilionLacquer,
            accentMaterial: ctx.materials.goldLeaf24K,
            stoneMaterial: ctx.materials.darkStonePlinth,
          }),
        );
      }
    }

    seaGate.add(
      createCurvedRoofAssembly(ctx, {
        id: 'thuymon_lower_roof',
        width: 16.4,
        depth: 5.8,
        height: 2.05,
        eaveBaseY: 9.28,
        eaveCurveLift: 0.76,
        overhang: 1.15,
        roofMaterial: ctx.materials.vermilionLacquer,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );
    seaGate.add(
      createCurvedRoofAssembly(ctx, {
        id: 'thuymon_upper_roof',
        width: 9.8,
        depth: 3.9,
        height: 1.75,
        eaveBaseY: 11.15,
        eaveCurveLift: 0.64,
        overhang: 0.85,
        roofMaterial: ctx.materials.nacreIridescent,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.goldLeaf24K,
        includeFinials: true,
      }),
    );

    z13.add(seaGate);
    ctx.recordAnchor('thuy_mon_base', 'ThuyMonNamHai', gy, gy - 0.08, 'downward');
  }

  // =========================================================================
  // LANDMARK #199: LauVongNguyet_HaiDang (Southern Moon-Watching Lighthouse)
  // =========================================================================
  {
    const lx = HARBOR_LIGHTHOUSE_X;
    const lz = HARBOR_LIGHTHOUSE_Z;
    const ly = HARBOR_LIGHTHOUSE_Y;
    ctx.registry.registerCircle(lx, lz, 6.2, 'building', 'lau_vong_nguyet_hai_dang');

    const lighthouse = new THREE.Group();
    lighthouse.name = 'LauVongNguyet_HaiDang';
    lighthouse.position.set(lx, ly - 0.1, lz);

    // Stepped octagonal coastal stone plinth
    const plinth1 = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(5.1, 5.7, 1.2, 8)),
      ctx.materials.darkStonePlinth,
    );
    plinth1.position.y = 0.6;
    plinth1.receiveShadow = true;
    plinth1.castShadow = true;
    lighthouse.add(plinth1);

    const plinth2 = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(4.1, 4.5, 0.75, 8)),
      ctx.materials.rosewoodPolished,
    );
    plinth2.position.y = 1.56;
    lighthouse.add(plinth2);

    // Lower octagonal vermilion timber tower + perimeter columns
    const towerCore = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(2.3, 2.75, 5.4, 8)),
      ctx.materials.vermilionLacquer,
    );
    towerCore.position.y = 4.6;
    towerCore.castShadow = true;
    lighthouse.add(towerCore);

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      lighthouse.add(
        createTraditionalColumn(ctx, {
          id: `lighthouse_col_${i}`,
          x: Math.cos(ang) * 3.45,
          z: Math.sin(ang) * 3.45,
          supportY: 1.9,
          height: 4.5,
          radius: 0.16,
          shaftMaterial: ctx.materials.rosewoodPolished,
          accentMaterial: ctx.materials.goldLeaf24K,
          stoneMaterial: ctx.materials.darkStonePlinth,
        }),
      );
    }

    // Sweeping lower pavilion eaves
    lighthouse.add(
      createCurvedRoofAssembly(ctx, {
        id: 'lighthouse_lower_eave',
        width: 7.4,
        depth: 7.4,
        height: 1.8,
        eaveBaseY: 6.35,
        eaveCurveLift: 0.65,
        overhang: 0.95,
        roofMaterial: ctx.materials.nacreIridescent,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.goldLeaf24K,
        includeFinials: true,
      }),
    );

    // Upper lighthouse watch gallery & glowing amber coastal beacon
    const upperShaft = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(1.7, 2.0, 3.6, 8)),
      ctx.materials.darkStonePlinth,
    );
    upperShaft.position.y = 9.4;
    lighthouse.add(upperShaft);

    const galleryRim = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(2.35, 2.15, 0.35, 8)),
      ctx.materials.goldLeaf24K,
    );
    galleryRim.position.y = 11.25;
    lighthouse.add(galleryRim);

    const orb = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(1.05, 16, 12)),
      ctx.materials.lanternAmberGlow,
    );
    orb.position.y = 12.45;
    lighthouse.add(orb);
    beaconOrb = orb;

    // Gilded octagonal lantern cupola crowning the lighthouse
    const cupola = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.ConeGeometry(2.35, 2.1, 8)),
      ctx.materials.goldLeaf24K,
    );
    cupola.position.y = 14.35;
    lighthouse.add(cupola);

    const spire = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.32, 12, 10)),
      ctx.materials.nacreIridescent,
    );
    spire.position.y = 15.55;
    lighthouse.add(spire);

    z13.add(lighthouse);
    ctx.recordAnchor('lau_vong_nguyet_base', 'LauVongNguyetHaiDang', ly, ly - 0.1, 'downward');
  }

  // =========================================================================
  // LANDMARK #200: BenThuyen_HoangGia_LongChau (Royal Wharf & Dragon Ship)
  // =========================================================================
  {
    const wx = HARBOR_WHARF_X;
    const wz = HARBOR_WHARF_Z;
    const wy = HARBOR_WHARF_Y;
    ctx.registry.registerBox(wx - 11.5, wx + 6.5, wz - 6.0, wz + 11.5, 'building', 'ben_thuyen_hoang_gia');

    const wharfComplex = new THREE.Group();
    wharfComplex.name = 'BenThuyen_HoangGia_LongChau';
    wharfComplex.position.set(wx, wy - 0.08, wz);

    // 1. Covered Imperial Timber Wharf Pavilion on solid stone foundation
    const wharfDeck = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(10.6, 1.35, 7.6)),
      ctx.materials.darkStonePlinth,
    );
    wharfDeck.position.set(0, 0.25, 0);
    wharfDeck.receiveShadow = true;
    wharfComplex.add(wharfDeck);

    // Pier jetty projecting west out over the mirror harbor waters
    const jetty = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(8.2, 0.45, 3.6)),
      ctx.materials.rosewoodPolished,
    );
    jetty.position.set(-8.6, 0.62, 1.5);
    wharfComplex.add(jetty);

    for (const px of [-6.0, -9.2, -12.2]) {
      for (const pz of [0.1, 2.9]) {
        const piling = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.2, 0.24, 3.6, 8)),
          ctx.materials.darkStonePlinth,
        );
        piling.position.set(px, -1.1, pz);
        wharfComplex.add(piling);
      }
    }

    for (const cx of [-4.1, 0, 4.1]) {
      for (const cz of [-2.8, 2.8]) {
        wharfComplex.add(
          createTraditionalColumn(ctx, {
            id: `wharf_col_${cx}_${cz}`,
            x: cx,
            z: cz,
            supportY: 0.92,
            height: 3.9,
            radius: 0.2,
            shaftMaterial: ctx.materials.vermilionLacquer,
            accentMaterial: ctx.materials.goldLeaf24K,
            stoneMaterial: ctx.materials.darkStonePlinth,
          }),
        );
      }
    }

    wharfComplex.add(
      createCurvedRoofAssembly(ctx, {
        id: 'wharf_pavilion_roof',
        width: 9.8,
        depth: 6.6,
        height: 1.95,
        eaveBaseY: 4.78,
        eaveCurveLift: 0.7,
        overhang: 1.05,
        roofMaterial: ctx.materials.goldLeaf24K,
        ridgeMaterial: ctx.materials.nacreFlameRed,
        trimMaterial: ctx.materials.nacreIridescent,
        includeFinials: true,
      }),
    );

    // 2. Moored Twin-Deck Royal Dragon Ship (Long Chau Dai Ham) integrated into the Wharf landmark
    const ship = new THREE.Group();
    ship.position.set(-14.2, shipBaseY - (wy - 0.08), 8.2);
    ship.rotation.y = -0.35;

    // Sweeping dark-rosewood & gilded dragon hull
    const hullMain = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(11.6, 1.35, 3.6)),
      ctx.materials.rosewoodPolished,
    );
    hullMain.position.y = 0.48;
    hullMain.castShadow = true;
    ship.add(hullMain);

    const hullTrim = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(12.2, 0.28, 3.78)),
      ctx.materials.goldLeaf24K,
    );
    hullTrim.position.y = 1.12;
    ship.add(hullTrim);

    // Sculpted gilded dragon prow & upturned tail stern
    const dragonNeck = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.45, 0.72, 3.0, 10)),
      ctx.materials.goldLeaf24K,
    );
    dragonNeck.position.set(-6.5, 1.85, 0);
    dragonNeck.rotation.z = 0.48;
    ship.add(dragonNeck);

    const dragonHead = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.68, 12, 10)),
      ctx.materials.goldLeaf24K,
    );
    dragonHead.scale.set(1.45, 0.85, 0.9);
    dragonHead.position.set(-7.6, 3.1, 0);
    ship.add(dragonHead);

    const pearlOrb = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.32, 12, 10)),
      ctx.materials.lanternAmberGlow,
    );
    pearlOrb.position.set(-8.65, 3.35, 0);
    ship.add(pearlOrb);

    const tailStern = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.ConeGeometry(0.95, 3.2, 6)),
      ctx.materials.nacreIridescent,
    );
    tailStern.position.set(6.4, 2.05, 0);
    tailStern.rotation.z = -0.45;
    ship.add(tailStern);

    // Royal twin-deck crimson lacquer cabin & curved pagoda deck roof
    const cabin = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(6.6, 2.1, 2.8)),
      ctx.materials.vermilionLacquer,
    );
    cabin.position.set(0.2, 2.15, 0);
    ship.add(cabin);

    ship.add(
      createCurvedRoofAssembly(ctx, {
        id: 'royal_ship_deck_roof',
        width: 7.4,
        depth: 3.4,
        height: 1.25,
        eaveBaseY: 3.18,
        eaveCurveLift: 0.45,
        overhang: 0.62,
        roofMaterial: ctx.materials.nacreIridescent,
        ridgeMaterial: ctx.materials.goldLeaf24K,
        trimMaterial: ctx.materials.goldLeaf24K,
        includeFinials: true,
      }),
    );

    // Twin gilded bat-wing sails rising above the royal deck
    for (const [mx, sh, sw] of [
      [-1.8, 5.6, 3.4],
      [2.6, 4.5, 2.7],
    ]) {
      const mast = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.08, 0.12, sh + 1.8, 8)),
        ctx.materials.goldLeaf24K,
      );
      mast.position.set(mx, 3.2 + (sh + 1.8) * 0.5, 0);
      ship.add(mast);

      const sail = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.BoxGeometry(sw, sh * 0.72, 0.08)),
        ctx.materials.goldLeaf24K,
      );
      sail.position.set(mx + 0.3, 4.6 + sh * 0.35, 0.12);
      sail.rotation.y = 0.22;
      ship.add(sail);
    }

    wharfComplex.add(ship);
    ship.userData.animated = true;
    royalDragonShip = ship;

    z13.add(wharfComplex);
    ctx.recordAnchor('ben_thuyen_base', 'BenThuyenHoangGia', wy, wy - 0.08, 'downward');
  }

  parent.add(z13);

  return {
    update: (_delta: number, elapsed: number) => {
      if (beaconOrb) {
        const pulse = 1.0 + Math.sin(elapsed * 2.2) * 0.06;
        beaconOrb.scale.setScalar(pulse);
      }
      if (royalDragonShip) {
        royalDragonShip.position.y =
          shipBaseY - (HARBOR_WHARF_Y - 0.08) + Math.sin(elapsed * 1.15) * 0.14;
        royalDragonShip.rotation.z = Math.sin(elapsed * 0.85) * 0.025;
      }
    },
  };
}
