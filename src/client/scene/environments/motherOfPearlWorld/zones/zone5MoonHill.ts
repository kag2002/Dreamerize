import * as THREE from 'three';
import { MOON_HILL_CENTER_X, MOON_HILL_CENTER_Z, getTerrainHeight } from '../inlayTerrain';
import type { WorldBuildContext } from '../roofGeometry';
import type { ZoneUpdateHook } from './zone1Avenue';

/**
 * Multi-panel folding mother-of-pearl screen (Binh Phong Gap) curving around Moon Hill.
 */
function buildFoldingScreen(
  ctx: WorldBuildContext,
  id: string,
  panelCount: number,
  panelWidth: number,
  panelHeight: number,
  x: number,
  z: number,
  rotY: number,
  panelMat: THREE.Material,
): THREE.Group {
  const gy = getTerrainHeight(x, z);
  const group = new THREE.Group();
  group.name = id;
  group.position.set(x, gy - 0.05, z);
  group.rotation.y = rotY;

  const frameGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(panelWidth, panelHeight, 0.22));
  const inlayGeo = ctx.scope.trackGeometry(
    new THREE.BoxGeometry(panelWidth - 0.34, panelHeight - 0.52, 0.05),
  );
  const capGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(panelWidth + 0.06, 0.16, 0.28));

  const half = (panelCount - 1) * 0.5;
  for (let i = 0; i < panelCount; i++) {
    const offsetIndex = i - half;
    const panelGroup = new THREE.Group();
    const px = offsetIndex * (panelWidth * 0.92);
    const pz = Math.abs(offsetIndex) * 0.22 * (i % 2 === 0 ? 1 : -0.6);
    panelGroup.position.set(px, 0, pz);
    panelGroup.rotation.y = -offsetIndex * 0.14;

    const frame = new THREE.Mesh(frameGeo, ctx.materials.rosewoodPolished);
    frame.position.y = panelHeight * 0.5;
    frame.castShadow = true;
    frame.receiveShadow = true;
    panelGroup.add(frame);

    const inlayFront = new THREE.Mesh(inlayGeo, panelMat);
    inlayFront.position.set(0, panelHeight * 0.5, 0.12);
    panelGroup.add(inlayFront);

    const inlayBack = new THREE.Mesh(inlayGeo, ctx.materials.nacreIridescent);
    inlayBack.position.set(0, panelHeight * 0.5, -0.12);
    panelGroup.add(inlayBack);

    const cap = new THREE.Mesh(capGeo, ctx.materials.goldLeaf24K);
    cap.position.y = panelHeight + 0.06;
    panelGroup.add(cap);

    group.add(panelGroup);
  }

  ctx.recordAnchor(`${id}_base`, 'FoldingScreen', gy, gy - 0.05, 'downward');
  return group;
}

/**
 * Architectural scaled Royal Inlaid Treasure Casket (Trap Kham / Hop Sac Phong)
 * transformed into an illuminated artisan lantern dais.
 */
function buildInlaidTreasureCasket(
  ctx: WorldBuildContext,
  id: string,
  x: number,
  z: number,
  rotY: number,
  inlayMat: THREE.Material,
  glowMat: THREE.Material,
): THREE.Group {
  const gy = getTerrainHeight(x, z);
  const group = new THREE.Group();
  group.name = id;
  group.position.set(x, gy - 0.05, z);
  group.rotation.y = rotY;

  const base = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(2.6, 0.38, 1.85)),
    ctx.materials.darkStonePlinth,
  );
  base.position.y = 0.19;
  group.add(base);

  const body = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(2.25, 1.05, 1.5)),
    ctx.materials.rosewoodPolished,
  );
  body.position.y = 0.9;
  body.castShadow = true;
  group.add(body);

  // Glowing inlay seam around the casket rim
  const glowSeam = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(2.3, 0.16, 1.56)),
    glowMat,
  );
  glowSeam.position.y = 1.46;
  group.add(glowSeam);

  // Beveled casket lid inlaid with mother-of-pearl medallion
  const lid = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(2.36, 0.28, 1.62)),
    ctx.materials.mahoganyDark,
  );
  lid.position.y = 1.66;
  group.add(lid);

  const medallion = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(1.75, 0.06, 1.05)),
    inlayMat,
  );
  medallion.position.y = 1.82;
  group.add(medallion);

  ctx.recordAnchor(`${id}_base`, 'InlaidTreasureCasket', gy, gy - 0.05, 'downward');
  return group;
}

/**
 * Carved rosewood Truong Ky lounge bench inlaid with mother-of-pearl backrest.
 */
function buildTruongKyBench(
  ctx: WorldBuildContext,
  id: string,
  x: number,
  z: number,
  rotY: number,
): THREE.Group {
  const gy = getTerrainHeight(x, z);
  const group = new THREE.Group();
  group.name = id;
  group.position.set(x, gy - 0.05, z);
  group.rotation.y = rotY;

  const seat = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(2.6, 0.22, 0.92)),
    ctx.materials.mahoganyDark,
  );
  seat.position.y = 0.56;
  seat.castShadow = true;
  group.add(seat);

  for (const [lx, lz] of [
    [-1.15, -0.35],
    [1.15, -0.35],
    [-1.15, 0.35],
    [1.15, 0.35],
  ]) {
    const leg = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(0.16, 0.56, 0.16)),
      ctx.materials.rosewoodPolished,
    );
    leg.position.set(lx, 0.28, lz);
    group.add(leg);
  }

  const backFrame = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(2.6, 0.72, 0.14)),
    ctx.materials.rosewoodPolished,
  );
  backFrame.position.set(0, 1.02, -0.39);
  group.add(backFrame);

  const backInlay = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(2.15, 0.48, 0.05)),
    ctx.materials.nacreIridescent,
  );
  backInlay.position.set(0, 1.02, -0.31);
  group.add(backInlay);

  ctx.recordAnchor(`${id}_base`, 'TruongKyBench', gy, gy - 0.05, 'downward');
  return group;
}

/**
 * Silver-gilded cloud-carved beacon pillar on Moon Hill.
 */
function buildSilverCloudBeacon(
  ctx: WorldBuildContext,
  id: string,
  x: number,
  z: number,
): THREE.Group {
  const gy = getTerrainHeight(x, z);
  const group = new THREE.Group();
  group.name = id;
  group.position.set(x, gy - 0.05, z);

  const base = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.48, 0.62, 0.55, 8)),
    ctx.materials.darkStonePlinth,
  );
  base.position.y = 0.275;
  group.add(base);

  const shaft = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.22, 0.26, 2.75, 8)),
    ctx.materials.silverHoangKim,
  );
  shaft.position.y = 1.9;
  shaft.castShadow = true;
  group.add(shaft);

  const orb = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.SphereGeometry(0.34, 14, 10)),
    ctx.materials.silverLanternGlow,
  );
  orb.position.y = 3.55;
  group.add(orb);

  const halo = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.TorusGeometry(0.52, 0.055, 8, 20)),
    ctx.materials.goldLeaf24K,
  );
  halo.position.y = 3.55;
  group.add(halo);

  ctx.recordAnchor(`${id}_base`, 'SilverCloudBeacon', gy, gy - 0.05, 'downward');
  return group;
}

/**
 * Zone 5: Xuong Anh Sang & Doi Trang Thep Bac (Catalog IDs 81..100)
 */
export function buildZone5MoonHill(
  ctx: WorldBuildContext,
  parent: THREE.Group,
): ZoneUpdateHook {
  const zoneGroup = new THREE.Group();
  zoneGroup.name = 'Zone5_MoonHill';

  const hillBounds = { minX: -50, maxX: -20, minZ: -20, maxZ: 14 };

  const placeOnHill = (
    targetX: number,
    targetZ: number,
    radius: number,
    groupType: 'building' | 'prop',
    id: string,
  ): { x: number; z: number } => {
    const spot = ctx.registry.findNearestClearSpot(targetX, targetZ, radius, {
      padding: 0.45,
      maxRadius: 14,
      bounds: hillBounds,
    });
    const finalPos = spot ?? { x: targetX, z: targetZ };
    ctx.registry.registerCircle(finalPos.x, finalPos.z, radius, groupType, id);
    return finalPos;
  };

  // Celestial Jade-Inlaid Moon ('Celestial_SilverMoon'), ink-wash clouds, and
  // 2,100-star multi-layer starfield are now built by environment/NightSkyAndMoon.ts.

  // =========================================================================
  // SUMMIT SAP GU VIEWING PLATFORM & FOLDING SCREENS (IDs 84..99)
  // =========================================================================
  // ID 84: Monumental Rosewood Sap Gu Summit Viewing Platform at (-34, -4)
  const summitPos = placeOnHill(MOON_HILL_CENTER_X, MOON_HILL_CENTER_Z, 4.6, 'building', 'sap_gu_summit_terrace');
  const summitY = getTerrainHeight(summitPos.x, summitPos.z);
  const sapGu = new THREE.Group();
  sapGu.name = 'SapGu_ViewingTerrace';
  sapGu.position.set(summitPos.x, summitY - 0.12, summitPos.z);

  // Carved curved Sap Gu foundation apron
  const sapBase = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(8.4, 0.75, 6.8)),
    ctx.materials.rosewoodPolished,
  );
  sapBase.position.y = 0.375;
  sapBase.receiveShadow = true;
  sapBase.castShadow = true;
  sapGu.add(sapBase);

  // Iridescent abalone border trim inset onto the Sap Gu deck (+0.03m)
  const sapInlay = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(7.6, 0.06, 6.0)),
    ctx.materials.nacreIridescent,
  );
  sapInlay.position.y = 0.77;
  sapGu.add(sapInlay);

  const sapInnerWood = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(6.7, 0.08, 5.1)),
    ctx.materials.mahoganyDark,
  );
  sapInnerWood.position.y = 0.79;
  sapInnerWood.receiveShadow = true;
  sapGu.add(sapInnerWood);

  // Four carved cabriole corner feet gilded in 24K leaf
  for (const [fx, fz] of [
    [-3.95, -3.15],
    [3.95, -3.15],
    [-3.95, 3.15],
    [3.95, 3.15],
  ]) {
    const foot = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.42, 10, 8)),
      ctx.materials.goldLeaf24K,
    );
    foot.position.set(fx, 0.25, fz);
    sapGu.add(foot);
  }
  zoneGroup.add(sapGu);
  ctx.recordAnchor('sap_gu_summit_base', 'SapGuTerrace', summitY, summitY - 0.12, 'downward');
  ctx.registerCatalogObject(84, sapGu);

  // ID 93: Carved Inlaid Tea-Tray Reflective Basin centered on the Sap Gu summit
  const teaTray = new THREE.Group();
  teaTray.name = 'KhayTra_SummitBasin';
  teaTray.position.set(summitPos.x, summitY + 0.7, summitPos.z);
  const trayFrame = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(1.15, 1.0, 0.22, 12)),
    ctx.materials.rosewoodPolished,
  );
  trayFrame.position.y = 0.11;
  teaTray.add(trayFrame);
  const traySurface = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.95, 0.95, 0.05, 12)),
    ctx.materials.nacreSilverMoon,
  );
  traySurface.position.y = 0.22;
  teaTray.add(traySurface);
  zoneGroup.add(teaTray);
  ctx.registerCatalogObject(93, teaTray);

  // ID 86: Giant Six-Panel Folding Mother-of-Pearl Screen behind the summit platform
  const bigScreenPos = placeOnHill(-43.2, -4.2, 3.4, 'building', 'binh_phong_6_canh');
  const bigScreen = buildFoldingScreen(
    ctx,
    'binh_phong_6_canh',
    6,
    1.55,
    4.6,
    bigScreenPos.x,
    bigScreenPos.z,
    Math.PI / 2,
    ctx.materials.nacreIridescent,
  );
  zoneGroup.add(bigScreen);
  ctx.registerCatalogObject(86, bigScreen);

  // ID 87: Four-Panel Western Folding Screen (Long Phung)
  const screenWestPos = placeOnHill(-40.5, -13.0, 2.6, 'building', 'binh_phong_4_canh_tay');
  const screenWest = buildFoldingScreen(
    ctx,
    'binh_phong_4_canh_tay',
    4,
    1.35,
    3.6,
    screenWestPos.x,
    screenWestPos.z,
    0.72,
    ctx.materials.nacreSilverMoon,
  );
  zoneGroup.add(screenWest);
  ctx.registerCatalogObject(87, screenWest);

  // ID 88: Four-Panel Southern Folding Screen (Hoa Dieu)
  const screenSouthPos = placeOnHill(-38.5, 6.2, 2.6, 'building', 'binh_phong_4_canh_nam');
  const screenSouth = buildFoldingScreen(
    ctx,
    'binh_phong_4_canh_nam',
    4,
    1.35,
    3.5,
    screenSouthPos.x,
    screenSouthPos.z,
    2.4,
    ctx.materials.nacreFlameRed,
  );
  zoneGroup.add(screenSouth);
  ctx.registerCatalogObject(88, screenSouth);

  // ID 85: Architectural Inlaid Tu Che Alcove Bench overlooking the north palace
  const tuChePos = placeOnHill(-31.5, -13.5, 2.2, 'prop', 'tu_che_alcove');
  const tuCheY = getTerrainHeight(tuChePos.x, tuChePos.z);
  const tuChe = new THREE.Group();
  tuChe.name = 'TuChe_NorthAlcove';
  tuChe.position.set(tuChePos.x, tuCheY - 0.05, tuChePos.z);
  tuChe.rotation.y = 0.25;
  const tcBody = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(3.4, 2.1, 1.15)),
    ctx.materials.mahoganyDark,
  );
  tcBody.position.y = 1.05;
  tcBody.castShadow = true;
  tuChe.add(tcBody);
  for (const sx of [-1.05, 1.05]) {
    const door = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(1.05, 1.5, 0.08)),
      ctx.materials.nacreFlameRed,
    );
    door.position.set(sx, 1.08, 0.59);
    tuChe.add(door);
  }
  const tcCrest = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(3.6, 0.24, 1.3)),
    ctx.materials.goldLeaf24K,
  );
  tcCrest.position.y = 2.18;
  tuChe.add(tcCrest);
  zoneGroup.add(tuChe);
  ctx.registerCatalogObject(85, tuChe);

  // IDs 89, 90: Scaled Royal Treasure Caskets (Trap Kham & Hop Sac Phong)
  const casket1Pos = placeOnHill(-25.5, 1.5, 1.8, 'prop', 'trap_kham_1');
  const casket1 = buildInlaidTreasureCasket(
    ctx,
    'trap_kham_1',
    casket1Pos.x,
    casket1Pos.z,
    -0.5,
    ctx.materials.nacreIridescent,
    ctx.materials.silverLanternGlow,
  );
  zoneGroup.add(casket1);
  ctx.registerCatalogObject(89, casket1);

  const casket2Pos = placeOnHill(-25.5, -8.5, 1.8, 'prop', 'hop_sac_phong_2');
  const casket2 = buildInlaidTreasureCasket(
    ctx,
    'hop_sac_phong_2',
    casket2Pos.x,
    casket2Pos.z,
    0.5,
    ctx.materials.nacreFlameRed,
    ctx.materials.lanternAmberGlow,
  );
  zoneGroup.add(casket2);
  ctx.registerCatalogObject(90, casket2);

  // ID 91: Coi Trau Hexagonal Betel-Box Lantern Pavilion
  const coiPos = placeOnHill(-23.5, 8.2, 1.7, 'prop', 'coi_trau_lantern_dais');
  const coiY = getTerrainHeight(coiPos.x, coiPos.z);
  const coiTrau = new THREE.Group();
  coiTrau.name = 'CoiTrau_LanternDais';
  coiTrau.position.set(coiPos.x, coiY - 0.05, coiPos.z);
  const coiBody = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(1.25, 1.15, 0.95, 6)),
    ctx.materials.rosewoodPolished,
  );
  coiBody.position.y = 0.475;
  coiTrau.add(coiBody);
  const coiCore = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.95, 0.95, 0.55, 6)),
    ctx.materials.lanternAmberGlow,
  );
  coiCore.position.y = 1.22;
  coiTrau.add(coiCore);
  const coiLid = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.ConeGeometry(1.38, 0.62, 6)),
    ctx.materials.nacreIridescent,
  );
  coiLid.position.y = 1.78;
  coiTrau.add(coiLid);
  zoneGroup.add(coiTrau);
  ctx.registerCatalogObject(91, coiTrau);

  // ID 92: Inkstone-Case Artisan Light Table (Hop Nghien Muc)
  const inkPos = placeOnHill(-31.0, 5.5, 1.5, 'prop', 'hop_nghien_muc_table');
  const inkY = getTerrainHeight(inkPos.x, inkPos.z);
  const inkTable = new THREE.Group();
  inkTable.name = 'HopNghienMuc_Table';
  inkTable.position.set(inkPos.x, inkY - 0.05, inkPos.z);
  const inkStand = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(1.85, 0.92, 1.25)),
    ctx.materials.rosewoodPolished,
  );
  inkStand.position.y = 0.46;
  inkTable.add(inkStand);
  const shellDisc = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.45, 0.42, 0.14, 14)),
    ctx.materials.nacreSilverMoon,
  );
  shellDisc.position.set(0, 0.98, 0);
  inkTable.add(shellDisc);
  zoneGroup.add(inkTable);
  ctx.registerCatalogObject(92, inkTable);

  // IDs 94, 95: Flanking Inlaid Planter Pedestals
  for (const [id, px, pz] of [
    [94, -27.5, -14.0],
    [95, -28.0, 9.8],
  ] as const) {
    const pos = placeOnHill(px, pz, 1.2, 'prop', `moon_planter_${id}`);
    const py = getTerrainHeight(pos.x, pos.z);
    const planter = new THREE.Group();
    planter.name = `MoonPlanter_${id}`;
    planter.position.set(pos.x, py - 0.05, pos.z);
    const ped = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.65, 0.82, 0.92, 8)),
      ctx.materials.rosewoodPolished,
    );
    ped.position.y = 0.46;
    planter.add(ped);
    const vessel = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.62, 12, 10)),
      ctx.materials.nacreIridescent,
    );
    vessel.position.y = 1.24;
    planter.add(vessel);
    zoneGroup.add(planter);
    ctx.registerCatalogObject(id, planter);
  }

  // IDs 96, 97: Carved Truong Ky Lounge Benches facing the moon & palace vistas
  const bench1Pos = placeOnHill(-35.0, -10.8, 1.7, 'prop', 'truong_ky_west');
  const bench1 = buildTruongKyBench(ctx, 'truong_ky_west', bench1Pos.x, bench1Pos.z, 0.2);
  zoneGroup.add(bench1);
  ctx.registerCatalogObject(96, bench1);

  const bench2Pos = placeOnHill(-27.2, -3.5, 1.7, 'prop', 'truong_ky_east');
  const bench2 = buildTruongKyBench(ctx, 'truong_ky_east', bench2Pos.x, bench2Pos.z, -Math.PI / 2);
  zoneGroup.add(bench2);
  ctx.registerCatalogObject(97, bench2);

  // IDs 98, 99: Silver-Gilded Cloud-Carved Beacons
  const beacon1Pos = placeOnHill(-22.8, -3.6, 1.1, 'prop', 'silver_beacon_1');
  const beacon1 = buildSilverCloudBeacon(ctx, 'silver_beacon_1', beacon1Pos.x, beacon1Pos.z);
  zoneGroup.add(beacon1);
  ctx.registerCatalogObject(98, beacon1);

  const beacon2Pos = placeOnHill(-38.8, 1.8, 1.1, 'prop', 'silver_beacon_2');
  const beacon2 = buildSilverCloudBeacon(ctx, 'silver_beacon_2', beacon2Pos.x, beacon2Pos.z);
  zoneGroup.add(beacon2);
  ctx.registerCatalogObject(99, beacon2);

  parent.add(zoneGroup);

  return {
    update: () => {
      // Celestial animation handled by NightSkyAndMoon.ts
    },
  };
}
