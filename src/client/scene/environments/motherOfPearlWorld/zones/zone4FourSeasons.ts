import * as THREE from 'three';
import { mulberry32 } from '../../../framework/math';
import { GARDEN_CENTER_X, GARDEN_CENTER_Z, getTerrainHeight } from '../inlayTerrain';
import {
  createCurvedRoofAssembly,
  createTraditionalColumn,
  type WorldBuildContext,
} from '../roofGeometry';
import type { ZoneUpdateHook } from './zone1Avenue';

interface LeafParticle {
  x: number;
  y: number;
  z: number;
  speedY: number;
  phase: number;
  rotSpeed: number;
  scale: number;
}

const _dummy = new THREE.Object3D();

/**
 * Sculpted ancient pine tree (Co Tung) with dark mahogany twisted trunk &
 * tiered iridescent emerald-nacre needle pads.
 */
function buildInlaidPineTree(
  ctx: WorldBuildContext,
  id: string,
  x: number,
  z: number,
  seed: number,
  scale = 1.0,
): THREE.Group {
  const rng = mulberry32(seed);
  const gy = getTerrainHeight(x, z);
  const group = new THREE.Group();
  group.name = id;
  group.position.set(x, gy - 0.05, z);
  group.scale.setScalar(scale);

  // Sculpted curved mahogany trunk using TubeGeometry
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3((rng() - 0.5) * 0.65, 1.8, (rng() - 0.5) * 0.65),
    new THREE.Vector3((rng() - 0.5) * 0.9, 3.6, (rng() - 0.5) * 0.9),
    new THREE.Vector3((rng() - 0.5) * 0.5, 5.2, (rng() - 0.5) * 0.5),
  ]);
  const trunk = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.TubeGeometry(trunkCurve, 12, 0.24, 8, false)),
    ctx.materials.mahoganyDark,
  );
  trunk.castShadow = true;
  group.add(trunk);

  // Tiered mother-of-pearl pine needle pads
  const padHeights = [2.9, 3.9, 4.7, 5.35];
  for (let i = 0; i < padHeights.length; i++) {
    const angle = i * 1.9 + rng() * 0.8;
    const dist = i === padHeights.length - 1 ? 0.15 : 1.05 + rng() * 0.55;
    const px = Math.cos(angle) * dist;
    const pz = Math.sin(angle) * dist;
    const py = padHeights[i];

    // Branch connecting trunk to pad
    const branchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, py - 0.45, 0),
      new THREE.Vector3(px * 0.6, py - 0.15, pz * 0.6),
      new THREE.Vector3(px, py, pz),
    ]);
    const branch = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.TubeGeometry(branchCurve, 6, 0.09, 6, false)),
      ctx.materials.mahoganyDark,
    );
    group.add(branch);

    const rad = 1.25 - i * 0.14 + rng() * 0.22;
    const padMat =
      i === 0
        ? ctx.materials.vermilionLacquer
        : i === 2
          ? ctx.materials.goldLeaf24K
          : ctx.materials.nacreJadeEmerald;
    const pad = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(rad, 12, 8)),
      padMat,
    );
    pad.scale.set(1.15, 0.32, 1.15);
    pad.position.set(px, py + 0.12, pz);
    pad.castShadow = true;
    group.add(pad);
  }

  ctx.recordAnchor(`${id}_root`, 'InlaidPineTree', gy, gy - 0.05, 'downward');
  return group;
}

/**
 * Sculpted Golden Apricot tree (Mai Vang) with dark rosewood boughs and
 * shimmering gilded-gold & nacre blossom clusters.
 */
function buildInlaidApricotTree(
  ctx: WorldBuildContext,
  id: string,
  x: number,
  z: number,
  seed: number,
): THREE.Group {
  const rng = mulberry32(seed);
  const gy = getTerrainHeight(x, z);
  const group = new THREE.Group();
  group.name = id;
  group.position.set(x, gy - 0.05, z);

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.35, 1.5, -0.2),
    new THREE.Vector3(-0.25, 3.2, 0.25),
    new THREE.Vector3(0.1, 4.3, 0),
  ]);
  const trunk = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.TubeGeometry(trunkCurve, 10, 0.2, 8, false)),
    ctx.materials.rosewoodPolished,
  );
  trunk.castShadow = true;
  group.add(trunk);

  const blossomGeo = ctx.scope.trackGeometry(new THREE.DodecahedronGeometry(0.68, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng() * 0.5;
    const r = 0.85 + rng() * 0.9;
    const bx = Math.cos(a) * r;
    const bz = Math.sin(a) * r;
    const by = 2.6 + rng() * 1.9;

    const bough = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.05, 0.09, r + 0.4, 6)),
      ctx.materials.rosewoodPolished,
    );
    bough.position.set(bx * 0.45, by - 0.35, bz * 0.45);
    bough.lookAt(bx, by, bz);
    bough.rotateX(Math.PI / 2);
    group.add(bough);

    const cluster = new THREE.Mesh(
      blossomGeo,
      i % 2 === 0 ? ctx.materials.goldLeaf24K : ctx.materials.nacreFlameRed,
    );
    cluster.scale.set(1.1, 0.72, 1.1);
    cluster.position.set(bx, by, bz);
    cluster.castShadow = true;
    group.add(cluster);
  }

  ctx.recordAnchor(`${id}_root`, 'InlaidApricotTree', gy, gy - 0.05, 'downward');
  return group;
}

/**
 * Segmented dark-rosewood & emerald-nacre bamboo grove (Khom Truc Quan Tu).
 */
function buildInlaidBambooGrove(
  ctx: WorldBuildContext,
  id: string,
  x: number,
  z: number,
  seed: number,
  culmCount = 6,
): THREE.Group {
  const rng = mulberry32(seed);
  const gy = getTerrainHeight(x, z);
  const group = new THREE.Group();
  group.name = id;
  group.position.set(x, gy - 0.05, z);

  const leafGeo = ctx.scope.trackGeometry(new THREE.ConeGeometry(0.28, 0.95, 4));
  for (let i = 0; i < culmCount; i++) {
    const a = (i / culmCount) * Math.PI * 2 + rng() * 0.4;
    const d = 0.28 + rng() * 0.82;
    const cx = Math.cos(a) * d;
    const cz = Math.sin(a) * d;
    const height = 4.2 + rng() * 2.2;

    const culm = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.075, 0.1, height, 7)),
      i % 3 === 0 ? ctx.materials.mahoganyDark : ctx.materials.rosewoodPolished,
    );
    culm.position.set(cx, height * 0.5, cz);
    culm.rotation.z = (rng() - 0.5) * 0.12;
    culm.rotation.x = (rng() - 0.5) * 0.12;
    culm.castShadow = true;
    group.add(culm);

    // Antique gilded bamboo node rings
    for (let n = 1; n <= 3; n++) {
      const ring = new THREE.Mesh(
        ctx.scope.trackGeometry(new THREE.TorusGeometry(0.095, 0.025, 5, 8)),
        ctx.materials.goldLeaf24K,
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(cx, (height * n) / 4, cz);
      group.add(ring);
    }

    // Upper mother-of-pearl / gold-leaf foliage tuft
    const tuft = new THREE.Mesh(
      leafGeo,
      i % 2 === 0 ? ctx.materials.nacreJadeEmerald : ctx.materials.goldLeaf24K,
    );
    tuft.position.set(cx, height - 0.25, cz);
    tuft.rotation.z = (rng() - 0.5) * 0.55;
    group.add(tuft);
  }

  ctx.recordAnchor(`${id}_root`, 'InlaidBambooGrove', gy, gy - 0.05, 'downward');
  return group;
}

/**
 * Sculpted Gilded Chrysanthemum flower mound (Vuon Cuc Dai Doa).
 */
function buildChrysanthemumMound(
  ctx: WorldBuildContext,
  id: string,
  x: number,
  z: number,
  seed: number,
  petalMat: THREE.Material,
): THREE.Group {
  const rng = mulberry32(seed);
  const gy = getTerrainHeight(x, z);
  const group = new THREE.Group();
  group.name = id;
  group.position.set(x, gy - 0.05, z);

  // Dark mahogany bordered garden planter ring
  const ring = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(1.45, 1.58, 0.36, 12)),
    ctx.materials.mahoganyDark,
  );
  ring.position.y = 0.18;
  ring.receiveShadow = true;
  group.add(ring);

  const blossomGeo = ctx.scope.trackGeometry(new THREE.IcosahedronGeometry(0.28, 1));
  const stemGeo = ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.03, 0.04, 0.65, 6));

  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rng() * 0.3;
    const r = i === 0 ? 0 : 0.65 + rng() * 0.35;
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r;
    const fh = 0.58 + rng() * 0.36;

    const stem = new THREE.Mesh(stemGeo, ctx.materials.nacreJadeEmerald);
    stem.position.set(fx, 0.34 + fh * 0.35, fz);
    group.add(stem);

    const bloom = new THREE.Mesh(
      blossomGeo,
      i % 2 === 0 ? petalMat : ctx.materials.goldLeaf24K,
    );
    bloom.scale.set(1.2, 0.78, 1.2);
    bloom.position.set(fx, 0.36 + fh * 0.72, fz);
    group.add(bloom);
  }

  ctx.recordAnchor(`${id}_base`, 'ChrysanthemumMound', gy, gy - 0.05, 'downward');
  return group;
}

/**
 * Zone 4: Vuon Tu Quy Kham Noi: Tung - Cuc - Truc - Mai (Catalog IDs 61..80)
 */
export function buildZone4FourSeasons(
  ctx: WorldBuildContext,
  parent: THREE.Group,
): ZoneUpdateHook {
  const zoneGroup = new THREE.Group();
  zoneGroup.name = 'Zone4_FourSeasonsGarden';

  const gardenBounds = { minX: 21, maxX: 48, minZ: -14, maxZ: 22 };

  const placeInGarden = (
    targetX: number,
    targetZ: number,
    radius: number,
    groupType: 'building' | 'tree' | 'prop',
    id: string,
  ): { x: number; z: number } => {
    const spot = ctx.registry.findNearestClearSpot(targetX, targetZ, radius, {
      padding: 0.45,
      maxRadius: 16,
      bounds: gardenBounds,
    });
    const finalPos = spot ?? { x: targetX, z: targetZ };
    ctx.registry.registerCircle(finalPos.x, finalPos.z, radius, groupType, id);
    return finalPos;
  };

  // ID 77: Curved Rosewood Garden Moon-Gate framing entry from pond shore
  const gatePos = placeInGarden(22.4, 4.5, 2.2, 'building', 'garden_moon_gate');
  const gateY = getTerrainHeight(gatePos.x, gatePos.z);
  const moonGate = new THREE.Group();
  moonGate.name = 'Garden_MoonGate';
  moonGate.position.set(gatePos.x, gateY - 0.05, gatePos.z);
  moonGate.rotation.y = Math.PI / 2;

  const gateWall = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.TorusGeometry(2.05, 0.38, 10, 24, Math.PI)),
    ctx.materials.rosewoodPolished,
  );
  gateWall.position.y = 1.65;
  gateWall.castShadow = true;
  moonGate.add(gateWall);

  const gateInlay = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.TorusGeometry(2.05, 0.12, 8, 24, Math.PI)),
    ctx.materials.nacreIridescent,
  );
  gateInlay.position.set(0, 1.65, 0.35);
  moonGate.add(gateInlay);

  for (const sx of [-2.05, 2.05]) {
    const jamb = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.BoxGeometry(0.85, 1.75, 0.82)),
      ctx.materials.rosewoodPolished,
    );
    jamb.position.set(sx, 0.875, 0);
    jamb.castShadow = true;
    moonGate.add(jamb);
  }
  const gateRoof = createCurvedRoofAssembly(ctx, {
    id: 'garden_moongate_roof',
    width: 4.8,
    depth: 1.5,
    height: 1.15,
    eaveBaseY: 3.72,
    eaveCurveLift: 0.42,
    overhang: 0.55,
    roofMaterial: ctx.materials.rosewoodPolished,
    ridgeMaterial: ctx.materials.goldLeaf24K,
    trimMaterial: ctx.materials.nacreIridescent,
    includeFinials: true,
  });
  moonGate.add(gateRoof);
  zoneGroup.add(moonGate);
  ctx.recordAnchor('garden_moongate_base', 'GardenMoonGate', gateY, gateY - 0.05, 'downward');
  ctx.registerCatalogObject(77, moonGate);

  // ID 73: Vinh Quy Bai To Garden Pavilion
  const pavPos = placeInGarden(38.5, -4.5, 3.9, 'building', 'vinh_quy_pavilion');
  const pavY = getTerrainHeight(pavPos.x, pavPos.z);
  const vinhQuy = new THREE.Group();
  vinhQuy.name = 'VinhQuy_GardenPavilion';
  vinhQuy.position.set(pavPos.x, pavY - 0.05, pavPos.z);

  const pavPlinth = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(6.2, 0.46, 6.2)),
    ctx.materials.darkStonePlinth,
  );
  pavPlinth.position.y = 0.23;
  pavPlinth.receiveShadow = true;
  vinhQuy.add(pavPlinth);

  for (const [cx, cz] of [
    [-2.4, -2.4],
    [2.4, -2.4],
    [-2.4, 2.4],
    [2.4, 2.4],
  ]) {
    vinhQuy.add(
      createTraditionalColumn(ctx, {
        id: `vinhquy_col_${cx}_${cz}`,
        x: cx,
        z: cz,
        supportY: 0.46,
        height: 3.85,
        radius: 0.22,
        shaftMaterial: ctx.materials.mahoganyDark,
        accentMaterial: ctx.materials.nacreFlameRed,
        stoneMaterial: ctx.materials.darkStonePlinth,
      }),
    );
  }

  // Carved Vinh Quy Bai To inlaid frieze panel anchored under rear eave
  const reliefFrieze = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(4.4, 1.35, 0.18)),
    ctx.materials.nacreFlameRed,
  );
  reliefFrieze.position.set(0, 2.55, -2.38);
  vinhQuy.add(reliefFrieze);

  const pavRoof = createCurvedRoofAssembly(ctx, {
    id: 'vinhquy_roof',
    width: 5.4,
    depth: 5.4,
    height: 1.95,
    eaveBaseY: 4.24,
    eaveCurveLift: 0.56,
    overhang: 0.85,
    roofMaterial: ctx.materials.rosewoodPolished,
    ridgeMaterial: ctx.materials.goldLeaf24K,
    trimMaterial: ctx.materials.nacreIridescent,
    includeFinials: true,
  });
  vinhQuy.add(pavRoof);
  zoneGroup.add(vinhQuy);
  ctx.registerCatalogObject(73, vinhQuy);

  // ID 78: Central Four Seasons Inlaid Lantern Obelisk
  const centerPos = placeInGarden(32.5, 4.5, 1.4, 'prop', 'four_seasons_obelisk');
  const centerY = getTerrainHeight(centerPos.x, centerPos.z);
  const obelisk = new THREE.Group();
  obelisk.name = 'TuBinh_FourSeasonsObelisk';
  obelisk.position.set(centerPos.x, centerY - 0.05, centerPos.z);

  const obBase = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(1.6, 0.55, 1.6)),
    ctx.materials.darkStonePlinth,
  );
  obBase.position.y = 0.275;
  obelisk.add(obBase);

  const obBody = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(0.95, 2.8, 0.95)),
    ctx.materials.rosewoodPolished,
  );
  obBody.position.y = 1.92;
  obBody.castShadow = true;
  obelisk.add(obBody);

  const obGlow = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(0.74, 0.9, 0.74)),
    ctx.materials.lanternAmberGlow,
  );
  obGlow.position.y = 3.68;
  obelisk.add(obGlow);

  const obCap = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.ConeGeometry(0.88, 0.65, 4)),
    ctx.materials.goldLeaf24K,
  );
  obCap.rotation.y = Math.PI / 4;
  obCap.position.y = 4.44;
  obelisk.add(obCap);

  zoneGroup.add(obelisk);
  ctx.recordAnchor('tu_binh_obelisk', 'FourSeasonsObelisk', centerY, centerY - 0.05, 'downward');
  ctx.registerCatalogObject(78, obelisk);

  // IDs 61..63: Three Sculpted Ancient Pines (Tung)
  const pineCoords: Array<[number, number, number, number]> = [
    [61, 29.0, -5.5, 1.05],
    [62, 43.0, 2.5, 1.12],
    [63, 35.5, 14.5, 1.08],
  ];
  for (const [id, tx, tz, sc] of pineCoords) {
    const pos = placeInGarden(tx, tz, 2.35, 'tree', `pine_tree_${id}`);
    const pine = buildInlaidPineTree(ctx, `pine_tree_${id}`, pos.x, pos.z, id * 71, sc);
    zoneGroup.add(pine);
    ctx.registerCatalogObject(id, pine);
  }

  // IDs 64..66: Three Blossoming Golden Apricot Trees (Mai)
  const apricotCoords: Array<[number, number, number]> = [
    [64, 28.5, 12.2],
    [65, 40.5, 9.8],
    [66, 33.5, -1.2],
  ];
  for (const [id, tx, tz] of apricotCoords) {
    const pos = placeInGarden(tx, tz, 2.1, 'tree', `apricot_tree_${id}`);
    const apricot = buildInlaidApricotTree(ctx, `apricot_tree_${id}`, pos.x, pos.z, id * 83);
    zoneGroup.add(apricot);
    ctx.registerCatalogObject(id, apricot);
  }

  // IDs 67..69: Three Emerald-Nacre Bamboo Groves (Truc)
  const bambooCoords: Array<[number, number, number]> = [
    [67, 25.8, -1.8],
    [68, 44.5, -9.5],
    [69, 43.5, 15.5],
  ];
  for (const [id, tx, tz] of bambooCoords) {
    const pos = placeInGarden(tx, tz, 1.9, 'tree', `bamboo_grove_${id}`);
    const bamboo = buildInlaidBambooGrove(ctx, `bamboo_grove_${id}`, pos.x, pos.z, id * 97, 7);
    zoneGroup.add(bamboo);
    ctx.registerCatalogObject(id, bamboo);
  }

  // IDs 70..72: Three Gilded Chrysanthemum Mounds (Cuc)
  const mumCoords: Array<[number, number, number, THREE.Material]> = [
    [70, 27.0, 7.6, ctx.materials.goldLeaf24K],
    [71, 36.5, 6.8, ctx.materials.nacreFlameRed],
    [72, 31.8, 10.6, ctx.materials.nacreIridescent],
  ];
  for (const [id, tx, tz, mat] of mumCoords) {
    const pos = placeInGarden(tx, tz, 1.75, 'prop', `chrysanthemum_${id}`);
    const mum = buildChrysanthemumMound(ctx, `chrysanthemum_${id}`, pos.x, pos.z, id * 53, mat);
    zoneGroup.add(mum);
    ctx.registerCatalogObject(id, mum);
  }

  // ID 74: Ngu Tieu Canh Muc Pastoral Stele & Rosewood Bench
  const nguPos = placeInGarden(26.5, 16.5, 1.8, 'prop', 'ngu_tieu_stele');
  const nguY = getTerrainHeight(nguPos.x, nguPos.z);
  const nguTieu = new THREE.Group();
  nguTieu.name = 'NguTieu_Vignette';
  nguTieu.position.set(nguPos.x, nguY - 0.05, nguPos.z);
  const steleBase = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(2.1, 0.4, 0.9)),
    ctx.materials.darkStonePlinth,
  );
  steleBase.position.y = 0.2;
  nguTieu.add(steleBase);
  const steleSlab = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(1.7, 2.2, 0.24)),
    ctx.materials.mahoganyDark,
  );
  steleSlab.position.y = 1.48;
  nguTieu.add(steleSlab);
  const steleInlay = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(1.35, 1.75, 0.05)),
    ctx.materials.nacreIridescent,
  );
  steleInlay.position.set(0, 1.48, 0.14);
  nguTieu.add(steleInlay);
  zoneGroup.add(nguTieu);
  ctx.registerCatalogObject(74, nguTieu);

  // ID 75: Bat Tien Qua Hai Octagonal Monument
  const batTienPos = placeInGarden(32.5, -10.5, 1.8, 'prop', 'bat_tien_monument');
  const batTienY = getTerrainHeight(batTienPos.x, batTienPos.z);
  const batTien = new THREE.Group();
  batTien.name = 'BatTien_Monument';
  batTien.position.set(batTienPos.x, batTienY - 0.05, batTienPos.z);
  const btBase = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(1.15, 1.35, 0.55, 8)),
    ctx.materials.darkStonePlinth,
  );
  btBase.position.y = 0.275;
  batTien.add(btBase);
  const btPillar = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.76, 0.82, 2.1, 8)),
    ctx.materials.nacreIridescent,
  );
  btPillar.position.y = 1.56;
  batTien.add(btPillar);
  const btCap = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.ConeGeometry(1.1, 0.72, 8)),
    ctx.materials.goldLeaf24K,
  );
  btCap.position.y = 2.95;
  batTien.add(btCap);
  zoneGroup.add(batTien);
  ctx.registerCatalogObject(75, batTien);

  // ID 76: Bat Ma Truy Phong Gilded Steed Relief Screen
  const batMaPos = placeInGarden(45.0, -2.0, 2.1, 'prop', 'bat_ma_screen');
  const batMaY = getTerrainHeight(batMaPos.x, batMaPos.z);
  const batMa = new THREE.Group();
  batMa.name = 'BatMa_ReliefScreen';
  batMa.position.set(batMaPos.x, batMaY - 0.05, batMaPos.z);
  batMa.rotation.y = -Math.PI / 2;
  const bmFrame = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(3.2, 2.4, 0.28)),
    ctx.materials.rosewoodPolished,
  );
  bmFrame.position.y = 1.25;
  batMa.add(bmFrame);
  const bmPanel = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(2.75, 1.85, 0.06)),
    ctx.materials.silverHoangKim,
  );
  bmPanel.position.set(0, 1.28, 0.16);
  batMa.add(bmPanel);
  zoneGroup.add(batMa);
  ctx.registerCatalogObject(76, batMa);

  // ID 79: Inlaid Mahogany Tea Table & Drum Stools beneath the apricot trees
  const teaPos = placeInGarden(36.0, 2.2, 1.5, 'prop', 'garden_tea_table');
  const teaY = getTerrainHeight(teaPos.x, teaPos.z);
  const teaSet = new THREE.Group();
  teaSet.name = 'Garden_TeaTableSet';
  teaSet.position.set(teaPos.x, teaY - 0.05, teaPos.z);
  const tablePedestal = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.32, 0.45, 0.78, 8)),
    ctx.materials.mahoganyDark,
  );
  tablePedestal.position.y = 0.39;
  teaSet.add(tablePedestal);
  const tableTop = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.95, 0.95, 0.12, 12)),
    ctx.materials.nacreIridescent,
  );
  tableTop.position.y = 0.82;
  teaSet.add(tableTop);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const stool = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.24, 0.28, 0.48, 8)),
      ctx.materials.rosewoodPolished,
    );
    stool.position.set(Math.cos(a) * 1.15, 0.24, Math.sin(a) * 1.15);
    teaSet.add(stool);
  }
  zoneGroup.add(teaSet);
  ctx.registerCatalogObject(79, teaSet);

  // ID 80: Animated Falling 24K Gilded Leaves & Iridescent Nacre Petals (InstancedMesh)
  const leafCount = 96;
  const leafGeo = ctx.scope.trackGeometry(new THREE.CircleGeometry(0.14, 5));
  const leafMat = ctx.scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0xf4c44e,
      metalness: 0.85,
      roughness: 0.25,
      emissive: new THREE.Color(0x52340a),
      emissiveIntensity: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  const leafInstanced = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  leafInstanced.name = 'DriftingGildedLeaves';
  leafInstanced.frustumCulled = false;

  const rngLeaf = mulberry32(4080);
  const particles: LeafParticle[] = [];
  for (let i = 0; i < leafCount; i++) {
    particles.push({
      x: GARDEN_CENTER_X + (rngLeaf() - 0.5) * 24,
      y: 2.2 + rngLeaf() * 7.5,
      z: GARDEN_CENTER_Z + (rngLeaf() - 0.5) * 24,
      speedY: 0.35 + rngLeaf() * 0.45,
      phase: rngLeaf() * Math.PI * 2,
      rotSpeed: 0.8 + rngLeaf() * 1.4,
      scale: 0.75 + rngLeaf() * 0.65,
    });
    _dummy.position.set(particles[i].x, particles[i].y, particles[i].z);
    _dummy.scale.setScalar(particles[i].scale);
    _dummy.updateMatrix();
    leafInstanced.setMatrixAt(i, _dummy.matrix);
  }
  leafInstanced.instanceMatrix.needsUpdate = true;
  zoneGroup.add(leafInstanced);
  ctx.registerCatalogObject(80, leafInstanced);

  parent.add(zoneGroup);

  return {
    update: (delta: number, elapsed: number) => {
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.y -= p.speedY * delta;
        if (p.y < 1.2) {
          p.y = 8.8;
        }
        const swayX = Math.sin(elapsed * 0.9 + p.phase) * 0.65;
        const swayZ = Math.cos(elapsed * 0.75 + p.phase) * 0.55;
        _dummy.position.set(p.x + swayX, p.y, p.z + swayZ);
        _dummy.rotation.set(
          elapsed * p.rotSpeed + p.phase,
          elapsed * p.rotSpeed * 0.7,
          p.phase,
        );
        _dummy.scale.setScalar(p.scale);
        _dummy.updateMatrix();
        leafInstanced.setMatrixAt(i, _dummy.matrix);
      }
      leafInstanced.instanceMatrix.needsUpdate = true;
    },
  };
}
