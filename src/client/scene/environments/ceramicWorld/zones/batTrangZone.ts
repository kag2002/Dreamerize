import * as THREE from 'three';
import { mulberry32 } from '../../../framework/math';
import {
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
 * Realm 2: Bat Trang (Hanoi) - NE Quadrant (x >= 0, z < 0)
 * Antique crackle glaze (men ran), emerald celadon (men ngoc), crisp cobalt (men lam) & vaulted kiln.
 * Maps exact catalog artifacts IDs 26..50 into the Celadon Water Pavilion, Crackle Courtyard, Koi Pond, and 5-Chamber Kiln.
 */
export function buildBatTrangZone(ctx: ZoneBuildContext): ZoneBuildResult {
  const { scope, mats } = ctx;
  const group = new THREE.Group();
  group.name = 'ZoneBatTrang';
  const anchors: ZoneArtifactAnchor[] = [];
  const clickableMeshes: THREE.Object3D[] = [];
  const rng = mulberry32(160050);
  const koiFish: { obj: THREE.Object3D; angleOffset: number; radius: number; speed: number }[] = [];
  const emberMeshes: THREE.Mesh[] = [];

  // 1. Artifacts #29, #37, #44, #36: Emerald Celadon Water Pavilion (Thuy Dinh Men Ngoc) on Pond Islet (32, -34)
  const thuyDinh = new THREE.Group();
  const stoneBase = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(7.8, 0.56, 7.8)),
    mats.agedStone,
  );
  stoneBase.position.y = 0.28;
  stoneBase.receiveShadow = true;
  thuyDinh.add(stoneBase);

  const jadeDeck = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(7.2, 0.28, 7.2)),
    mats.batTrangCeladon,
  );
  jadeDeck.position.y = 0.68;
  jadeDeck.receiveShadow = true;
  thuyDinh.add(jadeDeck);

  // 8 Compound Ironwood & Emerald Celadon Columns on stone bases
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const cx = Math.cos(a) * 2.85;
    const cz = Math.sin(a) * 2.85;
    const colBase = new THREE.Mesh(
      scope.trackGeometry(new THREE.CylinderGeometry(0.32, 0.38, 0.42, 10)),
      mats.agedStone,
    );
    colBase.position.set(cx, 0.98, cz);
    thuyDinh.add(colBase);

    const col = new THREE.Mesh(
      scope.trackGeometry(new THREE.CylinderGeometry(0.22, 0.26, 3.65, 14)),
      i % 2 === 0 ? mats.warmTimber : mats.batTrangCeladon,
    );
    col.position.set(cx, 2.95, cz);
    col.castShadow = true;
    thuyDinh.add(col);
  }
  // Horizontal Ceramic Plaque (Artifact #44) under the front eaves
  const plaque = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(2.6, 0.72, 0.16)),
    mats.batTrangCrackle,
  );
  plaque.position.set(0, 4.35, 2.95);
  thuyDinh.add(plaque);

  // Two-tier emerald celadon upturned pagoda roof with ironwood rafters
  const lowerRoof = buildCurvedCeramicPavilionRoof(
    scope,
    8.8,
    8.8,
    2.25,
    mats.batTrangCeladon,
    mats.batTrangCrackle,
    mats.bronzeAccent,
    mats.warmTimber,
  );
  lowerRoof.position.y = 4.6;
  thuyDinh.add(lowerRoof);

  const upperRoof = buildCurvedCeramicPavilionRoof(
    scope,
    5.4,
    5.4,
    2.1,
    mats.batTrangCeladon,
    mats.batTrangCobalt,
    mats.bronzeAccent,
    mats.warmTimber,
  );
  upperRoof.position.y = 6.55;
  thuyDinh.add(upperRoof);

  anchorZoneStructure(ctx, group, thuyDinh, anchors, clickableMeshes, {
    id: 'bat_trang_celadon_pavilion',
    category: 'building',
    zoneId: 'zone-bat-trang',
    x: 32.0,
    z: -34.0,
    radius: 3.9,
    artifactIds: [29, 36, 37, 44],
    lookHeight: 4.8,
  });

  // 2. Artifacts #26 & #31: Twin Do Phu Crackle Lantern Towers & Celadon Loc Binh Gate Pillars
  const gateCoords: [number, number, number[], string][] = [
    [17.5, -22.8, [26, 31], 'bat_trang_do_phu_tower_left'],
    [23.5, -16.8, [27, 41], 'bat_trang_dang_huyen_thong_tower'],
  ];
  for (const [gx, gz, ids, id] of gateCoords) {
    const tower = buildCeramicLantern(
      scope,
      5.8,
      mats.batTrangCrackle,
      mats.kilnEmber,
      mats.batTrangCeladon,
      mats.agedStone,
    );
    anchorZoneStructure(ctx, group, tower, anchors, clickableMeshes, {
      id,
      category: 'building',
      zoneId: 'zone-bat-trang',
      x: gx,
      z: gz,
      radius: 1.75,
      artifactIds: ids,
      lookHeight: 4.0,
    });
  }

  // 3. Artifacts #49, #32, #39, #38: Antique Crackle Courtyard Plaza with Relief Altar Jars & Ceramic Screen
  const crackleCourt = new THREE.Group();
  const courtPad = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(4.4, 4.7, 0.36, 28)),
    mats.batTrangCrackle,
  );
  courtPad.position.y = 0.18;
  courtPad.receiveShadow = true;
  crackleCourt.add(courtPad);

  // Ceramic Four-Seasons Wall Screen (Artifact #39)
  const screenWall = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(4.2, 2.4, 0.42)),
    mats.chuDauCobaltPattern,
  );
  screenWall.position.set(0, 1.5, -3.2);
  screenWall.castShadow = true;
  crackleCourt.add(screenWall);
  const screenCap = buildCurvedCeramicPavilionRoof(
    scope,
    4.9,
    1.4,
    0.72,
    mats.batTrangCeladon,
    mats.bronzeAccent,
    mats.bronzeAccent,
    mats.warmTimber,
  );
  screenCap.position.set(0, 2.68, -3.2);
  crackleCourt.add(screenCap);

  // Corner Altar Choe Jars (Artifact #32) + Bamboo Teapot Table (Artifact #38)
  for (const sx of [-2.8, 2.8]) {
    const choe = buildCeramicVessel(scope, 'chum', 0.95, mats.batTrangCrackle, mats.batTrangCobalt);
    choe.position.set(sx, 0.34, 2.1);
    crackleCourt.add(choe);
  }
  const teaBench = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(0.95, 0.72, 0.78, 16)),
    mats.warmTimber,
  );
  teaBench.position.set(0, 0.72, 0.6);
  crackleCourt.add(teaBench);
  const teapot = buildCeramicVessel(scope, 'kendi', 0.38, mats.batTrangCobalt, mats.batTrangCrackle);
  teapot.position.set(0, 1.1, 0.6);
  crackleCourt.add(teapot);

  anchorZoneStructure(ctx, group, crackleCourt, anchors, clickableMeshes, {
    id: 'bat_trang_crackle_courtyard',
    category: 'building',
    zoneId: 'zone-bat-trang',
    x: 31.0,
    z: -18.5,
    radius: 4.5,
    artifactIds: [32, 38, 39, 49],
    lookHeight: 2.2,
  });

  // 4. Artifacts #28 & #33: Monumental Sung Hung Pagoda Incense Censer & Celadon Tripod
  const censerGroup = new THREE.Group();
  const censerBase = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(1.45, 1.65, 0.45, 12)),
    mats.agedStone,
  );
  censerBase.position.y = 0.22;
  censerGroup.add(censerBase);
  const censerVessel = buildCeramicVessel(
    scope,
    'incense',
    1.75,
    mats.batTrangCrackle,
    mats.batTrangCobalt,
  );
  censerVessel.position.y = 0.42;
  censerGroup.add(censerVessel);
  const smoke = new THREE.Mesh(
    scope.trackGeometry(new THREE.PlaneGeometry(1.4, 3.6, 4, 8)),
    mats.smokePlume,
  );
  smoke.position.set(0, 4.6, 0);
  censerGroup.add(smoke);
  anchorZoneStructure(ctx, group, censerGroup, anchors, clickableMeshes, {
    id: 'bat_trang_sung_hung_censer',
    category: 'prop',
    zoneId: 'zone-bat-trang',
    x: 20.5,
    z: -33.5,
    radius: 1.9,
    artifactIds: [28, 33],
    lookHeight: 2.6,
  });

  // 5. Artifacts #34, #40, #47: Swimming Cobalt Carp School & Floating Bowl Lamps in Koi Pond
  const koiAnchorGroup = new THREE.Group();
  const koiOrbitCenter = new THREE.Vector3(32, CERAMIC_WATER_LEVEL + 0.08, -34);
  for (let i = 0; i < 6; i++) {
    const fish = new THREE.Group();
    const body = new THREE.Mesh(
      scope.trackGeometry(new THREE.ConeGeometry(0.24, 1.15, 8)),
      i % 2 === 0 ? mats.batTrangCobalt : mats.batTrangCrackle,
    );
    body.rotation.x = Math.PI / 2;
    fish.add(body);
    const tail = new THREE.Mesh(
      scope.trackGeometry(new THREE.ConeGeometry(0.26, 0.48, 4)),
      mats.lotusPetal,
    );
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -0.68;
    fish.add(tail);
    group.add(fish);
    koiFish.push({
      obj: fish,
      angleOffset: (i / 6) * Math.PI * 2,
      radius: 6.2 + (i % 2) * 1.35,
      speed: 0.42 + (i % 3) * 0.12,
    });
  }
  const pondLamp = buildCeramicVessel(scope, 'incense', 0.65, mats.batTrangCobalt, mats.batTrangCrackle);
  const orb = new THREE.Mesh(scope.trackGeometry(new THREE.SphereGeometry(0.26, 10, 8)), mats.kilnEmber);
  orb.position.y = 1.1;
  pondLamp.add(orb);
  koiAnchorGroup.add(pondLamp);
  anchorZoneStructure(ctx, group, koiAnchorGroup, anchors, clickableMeshes, {
    id: 'bat_trang_cobalt_koi_pond_lamp',
    category: 'aquatic',
    zoneId: 'zone-bat-trang',
    x: 37.5,
    z: -28.5,
    radius: 1.5,
    artifactIds: [34, 40, 47],
    aquatic: true,
    embed: 0.05,
    lookHeight: 1.2,
  });

  // 6. Artifacts #45, #50, #43, #48: Historic 5-Chamber Bat Trang Vaulted Kiln (Lo Bau Co) with Warm Fire Glow
  const kilnComplex = new THREE.Group();
  for (let c = 0; c < 5; c++) {
    const chamber = new THREE.Mesh(
      scope.trackGeometry(new THREE.CylinderGeometry(2.1 - c * 0.14, 2.5 - c * 0.12, 3.1, 16, 1, false, 0, Math.PI)),
      mats.batTrangKilnBrick,
    );
    chamber.rotation.z = Math.PI / 2;
    chamber.position.set(c * 2.2 - 4.4, c * 0.28, 0);
    chamber.castShadow = true;
    chamber.receiveShadow = true;
    kilnComplex.add(chamber);

    const doorGlow = new THREE.Mesh(
      scope.trackGeometry(new THREE.CircleGeometry(0.58, 12)),
      mats.kilnEmber,
    );
    doorGlow.position.set(c * 2.2 - 4.4, 0.72 + c * 0.28, 1.58);
    kilnComplex.add(doorGlow);
    emberMeshes.push(doorGlow);
  }
  const chimney = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(0.55, 0.78, 5.6, 14)),
    mats.batTrangKilnBrick,
  );
  chimney.position.set(4.6, 3.6, 0);
  chimney.castShadow = true;
  kilnComplex.add(chimney);

  const kilnSmoke = new THREE.Mesh(
    scope.trackGeometry(new THREE.PlaneGeometry(2.4, 5.8, 4, 10)),
    mats.smokePlume,
  );
  kilnSmoke.position.set(4.6, 8.6, 0);
  kilnComplex.add(kilnSmoke);

  const coolingJar = buildCeramicVessel(scope, 'chum', 0.9, mats.batTrangCrackle, mats.batTrangCobalt);
  coolingJar.position.set(-5.8, 0, 2.2);
  kilnComplex.add(coolingJar);

  kilnComplex.rotation.y = -Math.PI * 0.25;
  anchorZoneStructure(ctx, group, kilnComplex, anchors, clickableMeshes, {
    id: 'bat_trang_vaulted_kiln',
    category: 'kiln',
    zoneId: 'zone-bat-trang',
    x: 47.5,
    z: -45.5,
    radius: 5.4,
    artifactIds: [43, 45, 48, 50],
    lookHeight: 3.4,
  });

  // 7. Artifact #35: 17th Century Ceramic House Workshop Pavilion near Kiln
  const house = new THREE.Group();
  const houseBase = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(6.0, 0.45, 4.6)),
    mats.agedStone,
  );
  houseBase.position.y = 0.22;
  house.add(houseBase);
  const walls = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(5.6, 2.75, 4.2)),
    mats.batTrangCrackle,
  );
  walls.position.y = 1.78;
  walls.castShadow = true;
  walls.receiveShadow = true;
  house.add(walls);
  const door = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(1.5, 2.1, 0.2)),
    mats.warmTimber,
  );
  door.position.set(0, 1.45, 2.08);
  house.add(door);
  const houseRoof = buildCurvedCeramicPavilionRoof(
    scope,
    7.0,
    5.6,
    2.1,
    mats.batTrangCeladon,
    mats.batTrangKilnBrick,
    mats.bronzeAccent,
    mats.warmTimber,
  );
  houseRoof.position.y = 3.12;
  house.add(houseRoof);
  anchorZoneStructure(ctx, group, house, anchors, clickableMeshes, {
    id: 'bat_trang_ceramic_house',
    category: 'building',
    zoneId: 'zone-bat-trang',
    x: 47.0,
    z: -24.5,
    radius: 3.9,
    artifactIds: [35],
    lookHeight: 2.8,
  });

  // 8. Artifacts #30 & #42: Guardian Crackle Nghe & Crane-on-Tortoise Sculptures
  const sculptureSpecs: [number, number, number[], string][] = [
    [22.0, -45.0, [30], 'bat_trang_crackle_nghe'],
    [35.5, -48.5, [42], 'bat_trang_crane_tortoise'],
  ];
  for (const [sx, sz, ids, id] of sculptureSpecs) {
    const g = new THREE.Group();
    const plinth = new THREE.Mesh(
      scope.trackGeometry(new THREE.CylinderGeometry(1.15, 1.32, 0.72, 12)),
      mats.agedStone,
    );
    plinth.position.y = 0.36;
    g.add(plinth);
    const fig = buildCeramicVessel(scope, 'candle-stand', 0.92, mats.batTrangCeladon, mats.batTrangCrackle);
    fig.position.y = 0.7;
    g.add(fig);
    anchorZoneStructure(ctx, group, g, anchors, clickableMeshes, {
      id,
      category: 'prop',
      zoneId: 'zone-bat-trang',
      x: sx,
      z: sz,
      radius: 1.55,
      artifactIds: ids,
      lookHeight: 2.1,
    });
  }

  // 9. Artifact #46: Celadon Bonsai Banyan Planter
  const banyan = buildStylizedTree(scope, 'banyan', 1.32, mats, mats.batTrangCeladon);
  anchorZoneStructure(ctx, group, banyan, anchors, clickableMeshes, {
    id: 'bat_trang_celadon_bonsai',
    category: 'tree',
    zoneId: 'zone-bat-trang',
    x: 41.5,
    z: -14.8,
    radius: 2.3,
    artifactIds: [46],
    lookHeight: 3.3,
  });

  // Scenic Bat Trang courtyard trees & bamboo (non-overlapping)
  const scenicTrees: [number, number, 'banyan' | 'bamboo'][] = [
    [14.5, -48.0, 'bamboo'],
    [54.5, -36.0, 'banyan'],
    [28.5, -53.5, 'bamboo'],
    [52.5, -14.5, 'banyan'],
    [13.0, -34.5, 'bamboo'],
  ];
  scenicTrees.forEach(([x, z, style], i) => {
    const sc = 1.0 + rng() * 0.35;
    const t = buildStylizedTree(scope, style, sc, mats);
    const groundY = getCeramicTerrainHeight(x, z);
    if (ctx.placements.canPlace(x, z, 2.0, 'tree')) {
      ctx.placements.tryRegister({
        id: `bat_trang_scenic_tree_${i}`,
        category: 'tree',
        zoneId: 'zone-bat-trang',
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
      for (const f of koiFish) {
        const ang = elapsed * f.speed + f.angleOffset;
        const fx = koiOrbitCenter.x + Math.cos(ang) * f.radius;
        const fz = koiOrbitCenter.z + Math.sin(ang) * f.radius;
        f.obj.position.set(fx, koiOrbitCenter.y + Math.sin(elapsed * 3.0 + f.angleOffset) * 0.04, fz);
        f.obj.rotation.y = -ang;
      }
      for (let i = 0; i < emberMeshes.length; i++) {
        const s = 0.94 + Math.sin(elapsed * 6.5 + i * 1.4) * 0.07;
        emberMeshes[i].scale.setScalar(s);
      }
    },
  };
}
