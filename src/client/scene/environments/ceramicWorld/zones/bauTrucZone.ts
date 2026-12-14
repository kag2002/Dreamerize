import * as THREE from 'three';
import { mulberry32 } from '../../../framework/math';
import { buildCeramicVessel, buildStylizedTree } from '../ceramicGeometry';
import { getCeramicTerrainHeight } from '../ceramicTerrain';
import {
  anchorZoneStructure,
  ZoneArtifactAnchor,
  ZoneBuildContext,
  ZoneBuildResult,
} from './zoneTypes';

/**
 * Helper to construct a stepped Cham Terracotta Kalan Tower (Po Klong Garai inspired)
 * with pointed flame-arch portals, Garuda corner finials, and open-fired smoke-clouded clay.
 */
function buildChamKalanTower(
  scope: ZoneBuildContext['scope'],
  mats: ZoneBuildContext['mats'],
  scale: number,
): THREE.Group {
  const tower = new THREE.Group();

  // Molded sandstone & terracotta stepped base
  const plinth = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(5.6 * scale, 1.3 * scale, 5.6 * scale)),
    mats.bauTrucSandstone,
  );
  plinth.position.y = 0.65 * scale;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  tower.add(plinth);

  // Main sanctuary brick shaft with vertical Cham pilasters & molded cornices
  const body = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(4.4 * scale, 4.8 * scale, 4.4 * scale)),
    mats.bauTrucTerracotta,
  );
  body.position.y = 3.65 * scale;
  body.castShadow = true;
  body.receiveShadow = true;
  tower.add(body);

  // Carved sandstone horizontal cornice belt
  const cornice = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(4.85 * scale, 0.36 * scale, 4.85 * scale)),
    mats.bauTrucSandstone,
  );
  cornice.position.y = 6.0 * scale;
  tower.add(cornice);

  // Corner & mid-wall vertical pilasters (authentic Po Klong Garai masonry articulation)
  for (const sx of [-1, 0, 1]) {
    for (const sz of [-1, 1]) {
      const pilaster = new THREE.Mesh(
        scope.trackGeometry(new THREE.BoxGeometry(0.45 * scale, 4.65 * scale, 0.25 * scale)),
        mats.bauTrucSmoked,
      );
      pilaster.position.set(sx * 1.65 * scale, 3.6 * scale, sz * 2.24 * scale);
      tower.add(pilaster);
    }
  }

  // Pointed flame-arch Cham portal projecting on front face + stone entry steps
  const steps = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(2.6 * scale, 0.72 * scale, 1.8 * scale)),
    mats.bauTrucSandstone,
  );
  steps.position.set(0, 0.36 * scale, 3.2 * scale);
  tower.add(steps);

  const porch = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(2.45 * scale, 3.35 * scale, 1.45 * scale)),
    mats.bauTrucSmoked,
  );
  porch.position.set(0, 2.9 * scale, 2.35 * scale);
  porch.castShadow = true;
  tower.add(porch);

  const archPeak = new THREE.Mesh(
    scope.trackGeometry(new THREE.ConeGeometry(1.62 * scale, 2.35 * scale, 4)),
    mats.bauTrucTerracotta,
  );
  archPeak.rotation.y = Math.PI * 0.25;
  archPeak.position.set(0, 5.25 * scale, 2.35 * scale);
  tower.add(archPeak);

  // Warm inner shrine doorway glow
  const innerDoor = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(1.15 * scale, 2.1 * scale, 0.22 * scale)),
    mats.kilnEmber,
  );
  innerDoor.position.set(0, 2.25 * scale, 3.05 * scale);
  tower.add(innerDoor);

  // 3 Stepped diminishing Cham roof tiers + molded cornices + Garuda corner spirelets
  for (let t = 0; t < 3; t++) {
    const s = (3.55 - t * 0.82) * scale;
    const y = (6.6 + t * 1.6) * scale;
    const tier = new THREE.Mesh(
      scope.trackGeometry(new THREE.BoxGeometry(s, 1.45 * scale, s)),
      t % 2 === 0 ? mats.bauTrucSmoked : mats.bauTrucTerracotta,
    );
    tier.position.y = y;
    tier.castShadow = true;
    tower.add(tier);

    const ledge = new THREE.Mesh(
      scope.trackGeometry(new THREE.BoxGeometry(s + 0.35 * scale, 0.2 * scale, s + 0.35 * scale)),
      mats.bauTrucSandstone,
    );
    ledge.position.y = y + 0.72 * scale;
    tower.add(ledge);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cornerFinial = new THREE.Mesh(
          scope.trackGeometry(new THREE.ConeGeometry(0.28 * scale, 0.9 * scale, 6)),
          mats.bauTrucSandstone,
        );
        cornerFinial.position.set(sx * s * 0.46, y + 1.05 * scale, sz * s * 0.46);
        tower.add(cornerFinial);
      }
    }
  }

  const crown = new THREE.Mesh(
    scope.trackGeometry(new THREE.ConeGeometry(0.75 * scale, 2.1 * scale, 10)),
    mats.bauTrucTerracotta,
  );
  crown.position.y = 11.9 * scale;
  tower.add(crown);

  return tower;
}

/**
 * Realm 4: Bau Truc (Ninh Thuan - Cham) - SE Quadrant (x >= 0, z >= 0)
 * Hand-coiled unglazed open-fired terracotta with straw-smoke carbon clouding, sunlit golden dunes,
 * Cham tower complex, warm open-air firing circle, Apsara lantern pillars, and ribbed cacti.
 */
export function buildBauTrucZone(ctx: ZoneBuildContext): ZoneBuildResult {
  const { scope, mats } = ctx;
  const group = new THREE.Group();
  group.name = 'ZoneBauTruc';
  const anchors: ZoneArtifactAnchor[] = [];
  const clickableMeshes: THREE.Object3D[] = [];
  const rng = mulberry32(180100);
  const fireFlames: THREE.Mesh[] = [];

  // 1. Artifacts #76, #89, #97, #99: Monumental Cham Pointed-Arch & Twin Buk Amphora Portal
  const portal = new THREE.Group();
  const portalPlinth = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(8.2, 0.55, 2.6)),
    mats.bauTrucSandstone,
  );
  portalPlinth.position.y = 0.27;
  portalPlinth.receiveShadow = true;
  portal.add(portalPlinth);

  for (const side of [-1, 1]) {
    const bukPillar = buildCeramicVessel(
      scope,
      'buk',
      2.1,
      mats.bauTrucTerracotta,
      mats.bauTrucSmoked,
    );
    bukPillar.position.set(side * 2.9, 0.52, 0);
    portal.add(bukPillar);
  }
  // Sculpted Cham sandstone cornice & tiered terracotta corbel lintel (open, monumental silhouette)
  const archSpan = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(6.8, 0.56, 1.15)),
    mats.bauTrucSmoked,
  );
  archSpan.position.set(0, 4.92, 0);
  archSpan.castShadow = true;
  portal.add(archSpan);

  const corniceBelt = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(7.2, 0.24, 1.38)),
    mats.bauTrucSandstone,
  );
  corniceBelt.position.set(0, 5.3, 0);
  portal.add(corniceBelt);

  // Two diminishing stepped Cham gable tiers + slender sandstone spire finial
  const tier1 = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(3.6, 0.72, 1.05)),
    mats.bauTrucTerracotta,
  );
  tier1.position.set(0, 5.76, 0);
  portal.add(tier1);

  const tier2 = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(2.1, 0.62, 0.88)),
    mats.bauTrucSmoked,
  );
  tier2.position.set(0, 6.4, 0);
  portal.add(tier2);

  const flameCrown = new THREE.Mesh(
    scope.trackGeometry(new THREE.ConeGeometry(0.68, 1.35, 8)),
    mats.bauTrucSandstone,
  );
  flameCrown.position.set(0, 7.35, 0);
  portal.add(flameCrown);

  for (const side of [-1, 1]) {
    const cornerSpire = new THREE.Mesh(
      scope.trackGeometry(new THREE.ConeGeometry(0.26, 0.85, 6)),
      mats.bauTrucSandstone,
    );
    cornerSpire.position.set(side * 2.85, 5.82, 0);
    portal.add(cornerSpire);
  }
  portal.rotation.y = Math.PI * 0.25;

  anchorZoneStructure(ctx, group, portal, anchors, clickableMeshes, {
    id: 'bau_truc_buk_pointed_portal',
    category: 'building',
    zoneId: 'zone-bau-truc',
    x: 20.5,
    z: 20.5,
    radius: 3.5,
    artifactIds: [76, 89, 97, 99],
    lookHeight: 3.8,
  });

  // 2. Artifacts #82, #81, #86, #91, #93, #94: Po Klong Garai Terracotta Tower Complex on Sunlit Dune Peak (42.5, 42.5)
  const kalanComplex = new THREE.Group();
  const mainTower = buildChamKalanTower(scope, mats, 1.15);
  kalanComplex.add(mainTower);

  const sideShrine = buildChamKalanTower(scope, mats, 0.58);
  sideShrine.position.set(-4.3, 0, -2.1);
  kalanComplex.add(sideShrine);

  const nandinPlinth = new THREE.Mesh(
    scope.trackGeometry(new THREE.BoxGeometry(2.1, 0.72, 1.45)),
    mats.bauTrucSandstone,
  );
  nandinPlinth.position.set(0, 0.36, 4.75);
  kalanComplex.add(nandinPlinth);
  const nandinBody = new THREE.Mesh(
    scope.trackGeometry(new THREE.DodecahedronGeometry(0.68, 1)),
    mats.bauTrucSmoked,
  );
  nandinBody.scale.set(1.3, 0.82, 0.85);
  nandinBody.position.set(0, 1.12, 4.75);
  kalanComplex.add(nandinBody);

  kalanComplex.rotation.y = -Math.PI * 0.75;
  anchorZoneStructure(ctx, group, kalanComplex, anchors, clickableMeshes, {
    id: 'bau_truc_cham_tower_complex',
    category: 'building',
    zoneId: 'zone-bau-truc',
    x: 42.5,
    z: 42.5,
    radius: 5.6,
    artifactIds: [81, 82, 86, 91, 93, 94],
    lookHeight: 5.8,
  });

  // 3. Artifacts #98, #77, #84, #95, #100: Warm Open-Air Straw & Firewood Firing Circle + Sun Disk Courtyard
  const firingCircle = new THREE.Group();
  const sunDisk = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(4.4, 4.6, 0.28, 28)),
    mats.bauTrucSandstone,
  );
  sunDisk.position.y = 0.14;
  sunDisk.receiveShadow = true;
  firingCircle.add(sunDisk);

  const emberBed = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(2.15, 2.4, 0.32, 20)),
    mats.kilnEmber,
  );
  emberBed.position.y = 0.32;
  firingCircle.add(emberBed);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const pot = buildCeramicVessel(
      scope,
      i % 2 === 0 ? 'buk' : 'chum',
      0.56,
      i % 2 === 0 ? mats.bauTrucSmoked : mats.bauTrucTerracotta,
      mats.bauTrucSandstone,
    );
    pot.position.set(Math.cos(a) * 2.85, 0.25, Math.sin(a) * 2.85);
    firingCircle.add(pot);

    if (i < 5) {
      const flame = new THREE.Mesh(
        scope.trackGeometry(new THREE.ConeGeometry(0.45, 1.55, 6)),
        mats.kilnEmber,
      );
      flame.position.set(Math.cos(a * 1.6) * 0.72, 1.05, Math.sin(a * 1.6) * 0.72);
      firingCircle.add(flame);
      fireFlames.push(flame);
    }
  }
  const openSmoke = new THREE.Mesh(
    scope.trackGeometry(new THREE.PlaneGeometry(2.8, 5.4, 4, 8)),
    mats.smokePlume,
  );
  openSmoke.position.set(0, 4.1, 0);
  firingCircle.add(openSmoke);

  anchorZoneStructure(ctx, group, firingCircle, anchors, clickableMeshes, {
    id: 'bau_truc_open_firing_circle',
    category: 'kiln',
    zoneId: 'zone-bau-truc',
    x: 29.5,
    z: 29.5,
    radius: 4.7,
    artifactIds: [77, 84, 95, 98, 100],
    lookHeight: 2.2,
  });

  // 4. Artifacts #80, #87, #90, #92: Apsara Terracotta Dancer Lamp Pillars lining the Dune Avenue
  const apsaraSpots: [number, number, number[], string][] = [
    [18.5, 34.5, [80, 90], 'bau_truc_apsara_pillar_south'],
    [35.5, 18.5, [87, 92], 'bau_truc_apsara_pillar_east'],
  ];
  for (const [ax, az, ids, id] of apsaraSpots) {
    const pillar = new THREE.Group();
    const plinth = new THREE.Mesh(
      scope.trackGeometry(new THREE.CylinderGeometry(0.95, 1.15, 0.75, 12)),
      mats.bauTrucSandstone,
    );
    plinth.position.y = 0.37;
    pillar.add(plinth);

    const torso = buildCeramicVessel(scope, 'buk', 1.35, mats.bauTrucTerracotta, mats.bauTrucSmoked);
    torso.position.y = 0.72;
    pillar.add(torso);

    const halo = new THREE.Mesh(
      scope.trackGeometry(new THREE.TorusGeometry(0.68, 0.11, 10, 20)),
      mats.bronzeAccent,
    );
    halo.position.y = 3.75;
    pillar.add(halo);
    const lanternCore = new THREE.Mesh(
      scope.trackGeometry(new THREE.SphereGeometry(0.32, 12, 10)),
      mats.kilnEmber,
    );
    lanternCore.position.y = 3.75;
    pillar.add(lanternCore);

    anchorZoneStructure(ctx, group, pillar, anchors, clickableMeshes, {
      id,
      category: 'prop',
      zoneId: 'zone-bau-truc',
      x: ax,
      z: az,
      radius: 1.55,
      artifactIds: ids,
      lookHeight: 2.8,
    });
  }

  // 5. Artifacts #78, #79, #83, #96: Cham Craft Courtyard (Ca Rang Stove, Glah Steamer, Double-Spout Jar, Paranung Drum)
  const craftCourt = new THREE.Group();
  const sandDeck = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(3.1, 3.3, 0.32, 20)),
    mats.bauTrucSandstone,
  );
  sandDeck.position.y = 0.16;
  craftCourt.add(sandDeck);

  const stove = buildCeramicVessel(scope, 'incense', 0.95, mats.bauTrucSmoked, mats.bauTrucTerracotta);
  stove.position.set(-1.3, 0.3, 0.4);
  craftCourt.add(stove);
  const stoveGlow = new THREE.Mesh(
    scope.trackGeometry(new THREE.SphereGeometry(0.32, 10, 8)),
    mats.kilnEmber,
  );
  stoveGlow.position.set(-1.3, 1.55, 0.4);
  craftCourt.add(stoveGlow);

  const doubleJar = buildCeramicVessel(scope, 'kendi', 1.15, mats.bauTrucTerracotta, mats.bauTrucSmoked);
  doubleJar.position.set(1.25, 0.3, -0.4);
  craftCourt.add(doubleJar);

  const drum = new THREE.Mesh(
    scope.trackGeometry(new THREE.CylinderGeometry(0.75, 0.65, 1.25, 16)),
    mats.bauTrucSmoked,
  );
  drum.rotation.z = Math.PI * 0.38;
  drum.position.set(0.2, 0.95, 1.55);
  craftCourt.add(drum);

  anchorZoneStructure(ctx, group, craftCourt, anchors, clickableMeshes, {
    id: 'bau_truc_craft_courtyard',
    category: 'building',
    zoneId: 'zone-bau-truc',
    x: 45.5,
    z: 22.0,
    radius: 3.4,
    artifactIds: [78, 79, 83, 96],
    lookHeight: 1.8,
  });

  // 6. Artifacts #85 & #88: Terracotta Grain Vat & Flared Wash Basin Desert Cactus Planters
  const cactusArtifactSpots: [number, number, number[], string][] = [
    [24.5, 45.5, [85], 'bau_truc_vat_cactus_planter'],
    [51.5, 33.5, [88], 'bau_truc_basin_cactus_planter'],
  ];
  for (const [cx, cz, ids, id] of cactusArtifactSpots) {
    const cactus = buildStylizedTree(scope, 'cactus', 1.28, mats, mats.bauTrucTerracotta);
    anchorZoneStructure(ctx, group, cactus, anchors, clickableMeshes, {
      id,
      category: 'tree',
      zoneId: 'zone-bau-truc',
      x: cx,
      z: cz,
      radius: 1.65,
      artifactIds: ids,
      lookHeight: 2.2,
    });
  }

  // Additional Ninh Thuan golden dune cacti clusters (strictly non-overlapping)
  const extraCacti: [number, number][] = [
    [14.5, 46.5],
    [35.5, 52.0],
    [53.0, 48.0],
    [48.5, 14.0],
    [27.5, 14.5],
  ];
  extraCacti.forEach(([x, z], i) => {
    const sc = 0.9 + rng() * 0.45;
    const c = buildStylizedTree(scope, 'cactus', sc, mats, mats.bauTrucSmoked);
    const groundY = getCeramicTerrainHeight(x, z);
    if (ctx.placements.canPlace(x, z, 1.45, 'tree')) {
      ctx.placements.tryRegister({
        id: `bau_truc_scenic_cactus_${i}`,
        category: 'tree',
        zoneId: 'zone-bau-truc',
        x,
        z,
        radius: 1.45,
        groundY,
        baseY: groundY - 0.05,
      });
      c.position.set(x, groundY - 0.05, z);
      group.add(c);
    }
  });

  // Gentle drifting sunlit sand motes floating softly over the Bau Truc dunes
  const moteCount = 110;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const mx = 14 + rng() * 42;
    const mz = 14 + rng() * 42;
    motePos[i * 3] = mx;
    motePos[i * 3 + 1] = getCeramicTerrainHeight(mx, mz) + 0.8 + rng() * 6.5;
    motePos[i * 3 + 2] = mz;
  }
  const moteGeo = scope.trackGeometry(new THREE.BufferGeometry());
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = scope.trackMaterial(
    new THREE.PointsMaterial({
      color: '#F3D29C',
      size: 0.11,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  const sandMotes = new THREE.Points(moteGeo, moteMat);
  group.add(sandMotes);

  return {
    group,
    anchors,
    clickableMeshes,
    update: (elapsed: number) => {
      for (let i = 0; i < fireFlames.length; i++) {
        const f = fireFlames[i];
        f.scale.y = 0.85 + Math.sin(elapsed * 8.2 + i * 1.7) * 0.28;
        f.scale.x = 0.92 + Math.cos(elapsed * 6.4 + i) * 0.12;
      }
      sandMotes.position.x = Math.sin(elapsed * 0.35) * 1.4;
      sandMotes.position.y = Math.cos(elapsed * 0.5) * 0.35;
    },
  };
}
