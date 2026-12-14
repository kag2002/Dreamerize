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
 * Realm 1: Chu Dau (Hai Duong) - NW Quadrant (x < 0, z < 0)
 * Rice-husk ash ivory glaze & cobalt blue underglaze brushwork.
 * Maps exact catalog artifacts IDs 1..25 into living architecture, lake, ship, pavilion, and promenade.
 */
export function buildChuDauZone(ctx: ZoneBuildContext): ZoneBuildResult {
  const { scope, mats } = ctx;
  const group = new THREE.Group();
  group.name = 'ZoneChuDau';
  const anchors: ZoneArtifactAnchor[] = [];
  const clickableMeshes: THREE.Object3D[] = [];
  const rng = mulberry32(145025);
  const animatedBoats: { obj: THREE.Object3D; baseY: number; phase: number }[] = [];
  const animatedLanterns: { obj: THREE.Object3D; baseY: number; phase: number }[] = [];

  // 1. Artifact #1: Ty Ba Vase Silhouette Gateway Arch welcoming travelers from Central Bridge
  const gateway = new THREE.Group();
  const archLeft = buildCeramicVessel(scope, 'ty-ba', 1.9, mats.chuDauCobaltPattern, mats.chuDauIvory);
  archLeft.position.set(-2.9, 0, 0);
  const archRight = buildCeramicVessel(scope, 'ty-ba', 1.9, mats.chuDauCobaltPattern, mats.chuDauIvory);
  archRight.position.set(2.9, 0, 0);
  gateway.add(archLeft, archRight);

  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.9, 4.9, 0),
    new THREE.Vector3(-2.1, 6.7, 0),
    new THREE.Vector3(0, 7.6, 0),
    new THREE.Vector3(2.1, 6.7, 0),
    new THREE.Vector3(2.9, 4.9, 0),
  ]);
  const archBeam = new THREE.Mesh(
    scope.trackGeometry(new THREE.TubeGeometry(archCurve, 20, 0.36, 10, false)),
    mats.chuDauCobaltPattern,
  );
  archBeam.castShadow = true;
  gateway.add(archBeam);
  const gateRoof = buildCurvedCeramicPavilionRoof(
    scope,
    7.8,
    2.8,
    1.85,
    mats.chuDauRoofTile,
    mats.chuDauIvory,
    mats.bronzeAccent,
    mats.warmTimber,
  );
  gateRoof.position.y = 6.95;
  gateway.add(gateRoof);
  gateway.rotation.y = Math.PI * 0.25;
  anchorZoneStructure(ctx, group, gateway, anchors, clickableMeshes, {
    id: 'chu_dau_ty_ba_gateway',
    category: 'building',
    zoneId: 'zone-chu-dau',
    x: -20.0,
    z: -20.0,
    radius: 3.4,
    artifactIds: [1, 10],
    lookHeight: 4.5,
  });

  // 2. Artifact #2, #13, #20, #25: Four Swans Central Lake Pavilion & Tower on Lotus Lake Islet (-32, -32)
  const lakeTower = new THREE.Group();
  const basePlinth = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(3.4, 3.95, 0.85, 16)),
    mats.agedStone,
  );
  basePlinth.position.y = 0.42;
  basePlinth.receiveShadow = true;
  lakeTower.add(basePlinth);

  const upperDeck = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(3.2, 3.35, 0.16, 16)),
    mats.chuDauIvory,
  );
  upperDeck.position.y = 0.88;
  lakeTower.add(upperDeck);

  // Four dragon-painted porcelain pillars (Artifact #20)
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const col = buildCeramicVessel(scope, 'ty-ba', 1.45, mats.chuDauCobaltPattern, mats.batTrangCobalt);
    col.position.set(Math.cos(ang) * 2.35, 0.85, Math.sin(ang) * 2.35);
    lakeTower.add(col);
  }
  // Central Four Swans Spire Vase (Artifact #2)
  const swanVase = buildCeramicVessel(scope, 'ty-ba', 2.4, mats.chuDauCobaltPattern, mats.bronzeAccent);
  swanVase.position.y = 0.88;
  lakeTower.add(swanVase);

  // Curved Cobalt-Tile Pavilion Roof with Lotus Bud Finial (Artifacts #13 & #25)
  const pavilionRoof = buildCurvedCeramicPavilionRoof(
    scope,
    7.2,
    7.2,
    2.7,
    mats.chuDauRoofTile,
    mats.chuDauIvory,
    mats.bronzeAccent,
    mats.warmTimber,
  );
  pavilionRoof.position.y = 4.78;
  lakeTower.add(pavilionRoof);

  anchorZoneStructure(ctx, group, lakeTower, anchors, clickableMeshes, {
    id: 'chu_dau_four_swans_tower',
    category: 'building',
    zoneId: 'zone-chu-dau',
    x: -32.0,
    z: -32.0,
    radius: 3.7,
    artifactIds: [2, 13, 20, 25],
    lookHeight: 4.8,
  });

  // 3. Artifact #3 & #12: Large Chrysanthemum Scroll Charger Waterside Pier
  const pier = new THREE.Group();
  const stonePierBase = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(3.35, 3.55, 0.34, 24)),
    mats.agedStone,
  );
  stonePierBase.position.y = 0.16;
  pier.add(stonePierBase);
  const chargerDeck = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(3.15, 3.0, 0.24, 28)),
    mats.chuDauCobaltPattern,
  );
  chargerDeck.position.y = 0.42;
  chargerDeck.receiveShadow = true;
  pier.add(chargerDeck);
  const rimRing = new THREE.Mesh(
    scope.trackGeometry(new THREE.TorusGeometry(3.12, 0.12, 10, 32)),
    mats.agedStone,
  );
  rimRing.rotation.x = Math.PI / 2;
  rimRing.position.y = 0.52;
  pier.add(rimRing);
  // Tea table set on pier (Artifact #23)
  const teaTable = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(0.85, 0.55, 0.72, 16)),
    mats.warmTimber,
  );
  teaTable.position.y = 0.85;
  pier.add(teaTable);
  const teaCup = buildCeramicVessel(scope, 'kendi', 0.34, mats.chuDauCobaltPattern, mats.batTrangCobalt);
  teaCup.position.y = 1.18;
  pier.add(teaCup);
  anchorZoneStructure(ctx, group, pier, anchors, clickableMeshes, {
    id: 'chu_dau_charger_pier',
    category: 'building',
    zoneId: 'zone-chu-dau',
    x: -20.5,
    z: -32.5,
    radius: 3.1,
    artifactIds: [3, 12, 23],
    lookHeight: 1.6,
  });

  // 4. Artifact #4 & #15: Cu Lao Cham 15th Century Ceramic Cargo Junk floating on Lotus Lake
  const cargoBoat = buildCeramicCargoBoat(
    scope,
    6.4,
    mats.warmTimber,
    mats.chuDauCobaltPattern,
    mats.chuDauIvory,
    mats.bronzeAccent,
  );
  cargoBoat.rotation.y = 0.65;
  const boatFp = anchorZoneStructure(ctx, group, cargoBoat, anchors, clickableMeshes, {
    id: 'chu_dau_cu_lao_cham_junk',
    category: 'aquatic',
    zoneId: 'zone-chu-dau',
    x: -25.8,
    z: -39.5,
    radius: 2.6,
    artifactIds: [4, 15],
    aquatic: true,
    embed: 0.18,
    lookHeight: 2.4,
  });
  animatedBoats.push({ obj: cargoBoat, baseY: boatFp.baseY ?? CERAMIC_WATER_LEVEL, phase: 0.3 });

  // 5. Artifact #5 & #22: Cobalt Kendi Pouring Fountain feeding the Lotus Lake
  const kendiFountain = new THREE.Group();
  const basin = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(2.15, 1.85, 0.72, 20)),
    mats.agedStone,
  );
  basin.position.y = 0.36;
  kendiFountain.add(basin);
  const kendiVessel = buildCeramicVessel(scope, 'kendi', 1.75, mats.chuDauCobaltPattern, mats.batTrangCobalt);
  kendiVessel.position.set(-0.2, 0.6, 0);
  kendiFountain.add(kendiVessel);
  const jet = new THREE.Mesh(
    scope.trackGeometry(new THREE.PlaneGeometry(0.45, 2.2)),
    mats.waterfallStream,
  );
  jet.position.set(1.25, 1.4, 0);
  jet.rotation.z = -0.35;
  kendiFountain.add(jet);
  anchorZoneStructure(ctx, group, kendiFountain, anchors, clickableMeshes, {
    id: 'chu_dau_kendi_fountain',
    category: 'building',
    zoneId: 'zone-chu-dau',
    x: -44.8,
    z: -24.5,
    radius: 2.3,
    artifactIds: [5, 22],
    lookHeight: 2.4,
  });

  // 6. Artifact #6 & #18: Octagonal Cosmetic Box Seating & Polychrome Peony Pavilion Terrace
  const octagonDeck = new THREE.Group();
  const octBase = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(2.65, 2.9, 0.56, 8)),
    mats.agedStone,
  );
  octBase.position.y = 0.28;
  octagonDeck.add(octBase);
  const peonyMedallion = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(1.75, 1.75, 0.08, 20)),
    mats.chuDauCobaltPattern,
  );
  peonyMedallion.position.y = 0.58;
  octagonDeck.add(peonyMedallion);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const seat = new THREE.Mesh(
      scope.trackGeometry(new THREE.CylinderGeometry(0.46, 0.42, 0.55, 12)),
      mats.chuDauIvory,
    );
    seat.position.set(Math.cos(a) * 1.95, 0.8, Math.sin(a) * 1.95);
    octagonDeck.add(seat);
  }
  anchorZoneStructure(ctx, group, octagonDeck, anchors, clickableMeshes, {
    id: 'chu_dau_octagonal_terrace',
    category: 'prop',
    zoneId: 'zone-chu-dau',
    x: -35.5,
    z: -16.5,
    radius: 2.6,
    artifactIds: [6, 18],
    lookHeight: 1.5,
  });

  // 7. Artifact #7 & #17: Floating Mandarin Duck Ewer & Glowing Pale Celadon Jarlet Lotus Cluster
  const aquaticCluster = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const pad = new THREE.Mesh(
      scope.trackGeometry(new THREE.CylinderGeometry(0.92, 0.92, 0.06, 14)),
      mats.foliageJade,
    );
    pad.position.set(Math.cos(ang) * 1.75, 0.04, Math.sin(ang) * 1.75);
    aquaticCluster.add(pad);
    const blossom = new THREE.Mesh(
      scope.trackGeometry(new THREE.ConeGeometry(0.38, 0.42, 7)),
      mats.lotusPetal,
    );
    blossom.rotation.x = Math.PI;
    blossom.position.set(Math.cos(ang) * 1.75, 0.28, Math.sin(ang) * 1.75);
    aquaticCluster.add(blossom);
  }
  const duckBody = buildCeramicVessel(scope, 'kendi', 0.92, mats.chuDauCobaltPattern, mats.batTrangCeladon);
  duckBody.position.y = 0.02;
  aquaticCluster.add(duckBody);
  const lampOrb = new THREE.Mesh(
    scope.trackGeometry(new THREE.SphereGeometry(0.28, 12, 10)),
    mats.kilnEmber,
  );
  lampOrb.position.set(0, 1.95, 0);
  aquaticCluster.add(lampOrb);
  const aqFp = anchorZoneStructure(ctx, group, aquaticCluster, anchors, clickableMeshes, {
    id: 'chu_dau_mandarin_lotus',
    category: 'aquatic',
    zoneId: 'zone-chu-dau',
    x: -38.8,
    z: -38.8,
    radius: 2.2,
    artifactIds: [7, 17],
    aquatic: true,
    embed: 0.02,
    lookHeight: 1.4,
  });
  animatedLanterns.push({ obj: aquaticCluster, baseY: aqFp.baseY ?? CERAMIC_WATER_LEVEL, phase: 1.1 });

  // 8. Artifacts #8 & #14: Promenade Ceramic Lamps (Lady Carrying Vase & Two-Tier Cobalt Oil Lamp)
  const lampPositions: [number, number, number[]][] = [
    [-16.5, -24.5, [8]],
    [-25.5, -16.5, [14]],
  ];
  for (const [lx, lz, ids] of lampPositions) {
    const lantern = buildCeramicLantern(
      scope,
      3.9,
      mats.chuDauCobaltPattern,
      mats.kilnEmber,
      mats.batTrangCobalt,
      mats.agedStone,
    );
    anchorZoneStructure(ctx, group, lantern, anchors, clickableMeshes, {
      id: `chu_dau_lantern_${ids[0]}`,
      category: 'prop',
      zoneId: 'zone-chu-dau',
      x: lx,
      z: lz,
      radius: 1.15,
      artifactIds: ids,
      lookHeight: 2.6,
    });
  }

  // 9. Artifacts #9 & #21: Covered Thap Jar Gazebo & Pheasant Cobalt Promenade Gallery
  const thapGazebo = new THREE.Group();
  const thapBase = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(3.0, 3.3, 0.56, 12)),
    mats.agedStone,
  );
  thapBase.position.y = 0.28;
  thapGazebo.add(thapBase);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new THREE.Mesh(
      scope.trackGeometry(new THREE.CylinderGeometry(0.2, 0.24, 3.4, 12)),
      mats.warmTimber,
    );
    p.position.set(Math.cos(a) * 2.45, 2.1, Math.sin(a) * 2.45);
    p.castShadow = true;
    thapGazebo.add(p);
  }
  const thapRoof = buildCurvedCeramicPavilionRoof(
    scope,
    6.6,
    6.6,
    2.3,
    mats.chuDauRoofTile,
    mats.chuDauIvory,
    mats.bronzeAccent,
    mats.warmTimber,
  );
  thapRoof.position.y = 3.7;
  thapGazebo.add(thapRoof);
  anchorZoneStructure(ctx, group, thapGazebo, anchors, clickableMeshes, {
    id: 'chu_dau_thap_gazebo',
    category: 'building',
    zoneId: 'zone-chu-dau',
    x: -46.5,
    z: -39.0,
    radius: 3.4,
    artifactIds: [9, 21],
    lookHeight: 3.2,
  });

  // 10. Artifacts #16 & #24: Guardian Cobalt Lion & Elephant Kendi Sculpture Plinths
  const statueSpecs: [number, number, number[], string][] = [
    [-16.2, -37.2, [16], 'chu_dau_guardian_nghe'],
    [-31.2, -48.5, [24], 'chu_dau_elephant_kendi'],
  ];
  for (const [sx, sz, ids, id] of statueSpecs) {
    const st = new THREE.Group();
    const ped = new THREE.Mesh(
      scope.trackGeometry(new THREE.BoxGeometry(2.2, 0.9, 2.2)),
      mats.agedStone,
    );
    ped.position.y = 0.45;
    st.add(ped);
    const body = new THREE.Mesh(
      scope.trackGeometry(new THREE.DodecahedronGeometry(0.88, 1)),
      mats.chuDauCobaltPattern,
    );
    body.scale.set(1.25, 0.95, 0.9);
    body.position.y = 1.52;
    body.castShadow = true;
    st.add(body);
    const head = new THREE.Mesh(
      scope.trackGeometry(new THREE.SphereGeometry(0.46, 12, 10)),
      mats.chuDauIvory,
    );
    head.position.set(0.75, 2.02, 0);
    st.add(head);
    const crest = buildCeramicVessel(scope, 'kendi', 0.42, mats.batTrangCobalt, mats.chuDauIvory);
    crest.position.set(0, 2.18, 0);
    st.add(crest);
    anchorZoneStructure(ctx, group, st, anchors, clickableMeshes, {
      id,
      category: 'prop',
      zoneId: 'zone-chu-dau',
      x: sx,
      z: sz,
      radius: 1.65,
      artifactIds: ids,
      lookHeight: 1.9,
    });
  }

  // 11. Artifacts #11 & #19: Stem-Cup Lotus Planters & Chrysanthemum Willow Grove
  const willowSpots: [number, number, number[]][] = [
    [-46.0, -16.5, [11]],
    [-21.0, -47.5, [19]],
  ];
  for (const [tx, tz, ids] of willowSpots) {
    const tree = buildStylizedTree(scope, 'willow', 1.25, mats, mats.chuDauCobaltPattern);
    anchorZoneStructure(ctx, group, tree, anchors, clickableMeshes, {
      id: `chu_dau_planter_tree_${ids[0]}`,
      category: 'tree',
      zoneId: 'zone-chu-dau',
      x: tx,
      z: tz,
      radius: 2.1,
      artifactIds: ids,
      lookHeight: 3.1,
    });
  }

  // Additional scenic Chu Dau riverside bamboo & willows (non-overlapping)
  const extraTrees: [number, number, 'willow' | 'bamboo'][] = [
    [-52.0, -30.0, 'willow'],
    [-41.0, -51.0, 'bamboo'],
    [-14.5, -45.5, 'bamboo'],
    [-51.5, -48.0, 'willow'],
    [-12.5, -31.0, 'willow'],
    [-34.0, -11.5, 'bamboo'],
  ];
  extraTrees.forEach(([x, z, style], i) => {
    const sc = 1.0 + rng() * 0.35;
    const t = buildStylizedTree(scope, style, sc, mats);
    const groundY = getCeramicTerrainHeight(x, z);
    if (ctx.placements.canPlace(x, z, 1.8, 'tree')) {
      ctx.placements.tryRegister({
        id: `chu_dau_scenic_tree_${i}`,
        category: 'tree',
        zoneId: 'zone-chu-dau',
        x,
        z,
        radius: 1.8,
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
      for (const b of animatedBoats) {
        b.obj.position.y = b.baseY + Math.sin(elapsed * 1.4 + b.phase) * 0.07;
        b.obj.rotation.z = Math.sin(elapsed * 1.1 + b.phase) * 0.035;
      }
      for (const l of animatedLanterns) {
        l.obj.position.y = l.baseY + Math.sin(elapsed * 1.9 + l.phase) * 0.04;
        l.obj.rotation.y = elapsed * 0.16;
      }
    },
  };
}
