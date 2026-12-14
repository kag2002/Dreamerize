import * as THREE from 'three';
import { mulberry32 } from '../../../framework/math';
import {
  buildCeramicCargoBoat,
  buildCeramicLantern,
  buildCeramicVessel,
  buildCurvedCeramicPavilionRoof,
  buildStylizedTree,
} from '../ceramicGeometry';
import { CERAMIC_WATER_LEVEL, getCeramicTerrainHeight } from '../ceramicTerrain';
import {
  anchorZoneStructure,
  ZoneArtifactAnchor,
  ZoneBuildContext,
  ZoneBuildResult,
} from './zoneTypes';

/**
 * Realm 3: Phu Lang (Bac Ninh) - SW Quadrant (x < 0, z >= 0)
 * Rustic riverside amber-brown eel-skin stoneware glaze (men da luon) & hand-embossed relief.
 * Maps exact catalog artifacts IDs 51..75 into the Giant Chum Gazebo, 3-Tier Chum Waterfall,
 * Embossed Relief Gateway, Drying Racks, Dragon Kiln, and Cau River Sampan.
 */
export function buildPhuLangZone(ctx: ZoneBuildContext): ZoneBuildResult {
  const { scope, mats } = ctx;
  const group = new THREE.Group();
  group.name = 'ZonePhuLang';
  const anchors: ZoneArtifactAnchor[] = [];
  const clickableMeshes: THREE.Object3D[] = [];
  const rng = mulberry32(170075);
  const boats: { obj: THREE.Object3D; baseY: number }[] = [];

  // 1. Artifacts #65, #56, #60, #55: Embossed Relief Village Archway Wall & Guardian Stoneware Nghe
  const archWall = new THREE.Group();
  for (const side of [-1, 1]) {
    const wallWing = new THREE.Mesh(
      scope.trackGeometry(new THREE.BoxGeometry(3.2, 3.1, 0.75)),
      mats.phuLangEelSkin,
    );
    wallWing.position.set(side * 3.55, 1.55, 0);
    wallWing.castShadow = true;
    wallWing.receiveShadow = true;
    archWall.add(wallWing);

    const pillar = buildCeramicVessel(scope, 'chum', 1.45, mats.phuLangDarkBronze, mats.phuLangEelSkin);
    pillar.position.set(side * 2.1, 0, 0.2);
    archWall.add(pillar);
  }
  const lintel = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(5.6, 0.85, 0.95)),
    mats.phuLangEelSkin,
  );
  lintel.position.set(0, 3.55, 0);
  archWall.add(lintel);
  const gateRoof = buildCurvedCeramicPavilionRoof(
    scope,
    6.8,
    2.6,
    1.65,
    mats.phuLangDarkBronze,
    mats.phuLangEelSkin,
    mats.bronzeAccent,
    mats.warmTimber,
  );
  gateRoof.position.set(0, 3.9, 0);
  archWall.add(gateRoof);
  const dragonCenser = buildCeramicVessel(scope, 'incense', 0.95, mats.phuLangEelSkin, mats.phuLangDarkBronze);
  dragonCenser.position.set(0, 0, 2.2);
  archWall.add(dragonCenser);
  archWall.rotation.y = -Math.PI * 0.25;

  anchorZoneStructure(ctx, group, archWall, anchors, clickableMeshes, {
    id: 'phu_lang_relief_archway',
    category: 'building',
    zoneId: 'zone-phu-lang',
    x: -20.5,
    z: 20.5,
    radius: 3.6,
    artifactIds: [55, 56, 60, 65],
    lookHeight: 3.2,
  });

  // 2. Artifacts #51 & #75: Giant Embossed Four-Beasts Chum Gazebo with Ceramic Drum Stools
  const giantChumGazebo = new THREE.Group();
  const baseFloor = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(3.6, 3.95, 0.58, 20)),
    mats.agedStone,
  );
  baseFloor.position.y = 0.29;
  baseFloor.receiveShadow = true;
  giantChumGazebo.add(baseFloor);

  const shellGeo = scope.trackGeometry(
    new THREE.CylinderGeometry(3.15, 3.55, 4.1, 24, 1, true, Math.PI * 0.18, Math.PI * 1.64),
  );
  const shell = new THREE.Mesh(shellGeo, mats.phuLangEelSkin);
  shell.position.y = 2.48;
  shell.castShadow = true;
  shell.receiveShadow = true;
  giantChumGazebo.add(shell);

  const rim = new THREE.Mesh(
    scope.trackGeometry(new THREE.TorusGeometry(3.15, 0.28, 10, 28)),
    mats.phuLangDarkBronze,
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 4.54;
  giantChumGazebo.add(rim);

  const gazeboRoof = buildCurvedCeramicPavilionRoof(
    scope,
    8.0,
    8.0,
    2.45,
    mats.phuLangDarkBronze,
    mats.phuLangEelSkin,
    mats.bronzeAccent,
    mats.warmTimber,
  );
  gazeboRoof.position.y = 4.58;
  giantChumGazebo.add(gazeboRoof);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const stool = new THREE.Mesh(
      scope.trackGeometry(new THREE.CylinderGeometry(0.46, 0.42, 0.62, 14)),
      mats.phuLangEelSkin,
    );
    stool.position.set(Math.cos(a) * 1.55, 0.85, Math.sin(a) * 1.55);
    giantChumGazebo.add(stool);
  }

  anchorZoneStructure(ctx, group, giantChumGazebo, anchors, clickableMeshes, {
    id: 'phu_lang_giant_chum_gazebo',
    category: 'building',
    zoneId: 'zone-phu-lang',
    x: -33.5,
    z: 37.5,
    radius: 4.1,
    artifactIds: [51, 75],
    lookHeight: 3.4,
  });

  // 3. Artifacts #52, #53, #61, #66, #70: Three-Tier Eel-Skin Chum Waterfall & Lotus Catch Basin
  const waterfall = new THREE.Group();
  const tiers: [number, number, number, number][] = [
    [-1.6, 2.35, 1.35, 1.15],
    [0.0, 1.35, 1.2, 0.98],
    [1.6, 0.42, 1.05, 0.86],
  ];
  for (const [tx, ty, sc, streamH] of tiers) {
    const ped = new THREE.Mesh(
      scope.trackGeometry(new THREE.CylinderGeometry(1.15 * sc, 1.35 * sc, ty + 0.5, 14)),
      mats.agedStone,
    );
    ped.position.set(tx, (ty + 0.5) * 0.5 - 0.25, 0);
    waterfall.add(ped);

    const vat = buildCeramicVessel(scope, 'chum', sc, mats.phuLangEelSkin, mats.phuLangDarkBronze);
    vat.position.set(tx, ty, 0);
    vat.rotation.z = -0.22;
    waterfall.add(vat);

    const stream = new THREE.Mesh(
      scope.trackGeometry(new THREE.PlaneGeometry(0.72, streamH + 1.1)),
      mats.waterfallStream,
    );
    stream.position.set(tx + 0.88, ty + 0.55, 0.15);
    stream.rotation.z = 0.22;
    waterfall.add(stream);
  }
  const catchBasin = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(2.15, 1.85, 0.65, 18)),
    mats.phuLangDarkBronze,
  );
  catchBasin.position.set(2.5, 0.32, 0);
  waterfall.add(catchBasin);
  const waterPool = new THREE.Mesh(
    scope.trackGeometry(new THREE.CircleGeometry(1.9, 18)),
    mats.ceramicRiverWater,
  );
  waterPool.rotation.x = -Math.PI / 2;
  waterPool.position.set(2.5, 0.66, 0);
  waterfall.add(waterPool);

  anchorZoneStructure(ctx, group, waterfall, anchors, clickableMeshes, {
    id: 'phu_lang_chum_waterfall',
    category: 'building',
    zoneId: 'zone-phu-lang',
    x: -31.0,
    z: 25.0,
    radius: 3.9,
    artifactIds: [52, 53, 61, 66, 70],
    lookHeight: 2.5,
  });

  // 4. Artifacts #71, #57, #58: Multi-Tier Kinh Bac Stoneware Stupa on Terraced Clay Hilltop (-44, 45)
  const stupa = new THREE.Group();
  const baseTier = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(4.6, 1.25, 4.6)),
    mats.agedStone,
  );
  baseTier.position.y = 0.62;
  baseTier.castShadow = true;
  stupa.add(baseTier);

  for (let lv = 0; lv < 4; lv++) {
    const w = 3.6 - lv * 0.68;
    const y = 1.2 + lv * 1.95;
    const core = new THREE.Mesh(
      scope.trackGeometry(new THREE.BoxGeometry(w * 0.72, 1.75, w * 0.72)),
      lv % 2 === 0 ? mats.phuLangEelSkin : mats.phuLangDarkBronze,
    );
    core.position.y = y + 0.85;
    core.castShadow = true;
    stupa.add(core);
    const eaves = buildCurvedCeramicPavilionRoof(
      scope,
      w + 0.65,
      w + 0.65,
      0.85,
      mats.phuLangDarkBronze,
      mats.phuLangEelSkin,
      mats.bronzeAccent,
      mats.warmTimber,
    );
    eaves.position.y = y + 1.55;
    stupa.add(eaves);
  }

  anchorZoneStructure(ctx, group, stupa, anchors, clickableMeshes, {
    id: 'phu_lang_stoneware_stupa',
    category: 'building',
    zoneId: 'zone-phu-lang',
    x: -44.0,
    z: 45.0,
    radius: 3.5,
    artifactIds: [57, 58, 71],
    lookHeight: 5.5,
  });

  // 5. Artifact #72: Wood-Fired Clay Dragon Kiln hugging the hillside with gentle smoke
  const dragonKiln = new THREE.Group();
  for (let s = 0; s < 5; s++) {
    const arch = new THREE.Mesh(
      scope.trackGeometry(new THREE.CylinderGeometry(1.7, 1.95, 2.2, 14, 1, false, 0, Math.PI)),
      mats.batTrangKilnBrick,
    );
    arch.rotation.z = Math.PI / 2;
    arch.position.set(s * 1.85 - 3.7, s * 0.25, 0);
    arch.castShadow = true;
    dragonKiln.add(arch);
  }
  const mouth = new THREE.Mesh(
    scope.trackGeometry(new THREE.CircleGeometry(0.72, 12)),
    mats.kilnEmber,
  );
  mouth.position.set(-4.6, 0.85, 0);
  mouth.rotation.y = -Math.PI / 2;
  dragonKiln.add(mouth);

  const stack = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(0.48, 0.68, 4.8, 12)),
    mats.batTrangKilnBrick,
  );
  stack.position.set(4.1, 3.2, 0);
  dragonKiln.add(stack);

  const plume = new THREE.Mesh(
    scope.trackGeometry(new THREE.PlaneGeometry(2.0, 5.2, 4, 8)),
    mats.smokePlume,
  );
  plume.position.set(4.1, 7.8, 0);
  dragonKiln.add(plume);

  dragonKiln.rotation.y = 0.52;
  anchorZoneStructure(ctx, group, dragonKiln, anchors, clickableMeshes, {
    id: 'phu_lang_dragon_kiln',
    category: 'kiln',
    zoneId: 'zone-phu-lang',
    x: -47.5,
    z: 27.5,
    radius: 5.1,
    artifactIds: [72],
    lookHeight: 3.2,
  });

  // 6. Artifacts #62, #67, #68: Riverside Pottery Sun-Drying Racks & Stoneware Workshop Yard
  const dryingYard = new THREE.Group();
  for (let r = 0; r < 2; r++) {
    const zOff = r * 2.1 - 1.05;
    for (const sx of [-2.4, 2.4]) {
      const post = new THREE.Mesh(
        scope.trackGeometry(new THREE.CylinderGeometry(0.11, 0.13, 1.5, 8)),
        mats.warmTimber,
      );
      post.position.set(sx, 0.75, zOff);
      dryingYard.add(post);
    }
    const plank = new THREE.Mesh(
      scope.trackGeometry(new THREE.BoxGeometry(5.4, 0.14, 0.85)),
      mats.warmTimber,
    );
    plank.position.set(0, 1.15, zOff);
    dryingYard.add(plank);
    for (let k = -2; k <= 2; k++) {
      const pot = buildCeramicVessel(scope, 'chum', 0.42, mats.phuLangEelSkin, mats.phuLangRawClay);
      pot.position.set(k * 1.0, 1.2, zOff);
      dryingYard.add(pot);
    }
  }
  anchorZoneStructure(ctx, group, dryingYard, anchors, clickableMeshes, {
    id: 'phu_lang_drying_racks',
    category: 'prop',
    zoneId: 'zone-phu-lang',
    x: -16.5,
    z: 33.5,
    radius: 3.1,
    artifactIds: [62, 67, 68],
    lookHeight: 1.8,
  });

  // 7. Artifacts #54, #59, #63, #64, #69: Eel-Skin Stoneware Wharf Lanterns & River Mooring Pillars
  const wharfLanternSpecs: [number, number, number[], string][] = [
    [-13.5, 25.0, [54, 59], 'phu_lang_wharf_lantern_north'],
    [-23.5, 13.5, [63, 64, 69], 'phu_lang_wharf_lantern_west'],
  ];
  for (const [lx, lz, ids, id] of wharfLanternSpecs) {
    const lamp = buildCeramicLantern(
      scope,
      3.9,
      mats.phuLangEelSkin,
      mats.kilnEmber,
      mats.phuLangDarkBronze,
      mats.agedStone,
    );
    anchorZoneStructure(ctx, group, lamp, anchors, clickableMeshes, {
      id,
      category: 'prop',
      zoneId: 'zone-phu-lang',
      x: lx,
      z: lz,
      radius: 1.35,
      artifactIds: ids,
      lookHeight: 2.5,
    });
  }

  // 8. Artifact #74: Cau River Chum-Cargo Sampan moored along the Ceramic River
  const sampan = buildCeramicCargoBoat(
    scope,
    5.6,
    mats.warmTimber,
    mats.phuLangEelSkin,
    mats.phuLangRawClay,
    mats.phuLangDarkBronze,
  );
  sampan.rotation.y = Math.PI * 0.5;
  const sampanFp = anchorZoneStructure(ctx, group, sampan, anchors, clickableMeshes, {
    id: 'phu_lang_cau_river_sampan',
    category: 'aquatic',
    zoneId: 'zone-phu-lang',
    x: -1.8,
    z: 23.5,
    radius: 2.4,
    artifactIds: [74],
    aquatic: true,
    embed: 0.16,
    lookHeight: 2.1,
  });
  boats.push({ obj: sampan, baseY: sampanFp.baseY ?? CERAMIC_WATER_LEVEL });

  // 9. Artifact #73: Embossed Banyan-Root Stoneware Planter Tree
  const phuLangTree = buildStylizedTree(scope, 'banyan', 1.32, mats, mats.phuLangEelSkin);
  anchorZoneStructure(ctx, group, phuLangTree, anchors, clickableMeshes, {
    id: 'phu_lang_root_planter_tree',
    category: 'tree',
    zoneId: 'zone-phu-lang',
    x: -22.5,
    z: 45.0,
    radius: 2.2,
    artifactIds: [73],
    lookHeight: 3.1,
  });

  // Additional terraced hillside bamboo & rustic banyan trees
  const extraTrees: [number, number, 'banyan' | 'bamboo'][] = [
    [-39.0, 16.5, 'bamboo'],
    [-53.5, 38.5, 'banyan'],
    [-34.5, 51.5, 'bamboo'],
    [-14.0, 44.5, 'banyan'],
    [-12.5, 16.5, 'bamboo'],
  ];
  extraTrees.forEach(([x, z, style], i) => {
    const sc = 1.0 + rng() * 0.35;
    const t = buildStylizedTree(scope, style, sc, mats);
    const groundY = getCeramicTerrainHeight(x, z);
    if (ctx.placements.canPlace(x, z, 2.0, 'tree')) {
      ctx.placements.tryRegister({
        id: `phu_lang_scenic_tree_${i}`,
        category: 'tree',
        zoneId: 'zone-phu-lang',
        x,
        z,
        radius: 2.0,
        groundY,
        baseY: groundY - 0.05,
      });
      t.position.set(x, groundY - 0.05, z);
      group.add(t);
    }
  });

  return {
    group,
    anchors,
    clickableMeshes,
    update: (elapsed: number) => {
      for (const b of boats) {
        b.obj.position.y = b.baseY + Math.sin(elapsed * 1.55) * 0.06;
        b.obj.rotation.z = Math.cos(elapsed * 1.2) * 0.03;
      }
    },
  };
}
