import * as THREE from 'three';
import { mulberry32, smoothstep } from '../../framework/math';
import { ResourceScope } from '../../framework/ResourceScope';
import { SpatialPlacementRegistry } from './ceramicPlacementRegistry';
import { CeramicZoneId } from './ceramicCatalog100';
import { createSonThuyMountainMaterial } from './ceramicEnvironmentShaders';
import { CeramicMaterialLibrary } from './ceramicMaterials';

export const CERAMIC_WATER_LEVEL = -0.35;
export const WORLD_HALF_EXTENT = 520;

/**
 * Determine which of the four ceramic glaze realms a coordinate belongs to.
 */
export function getCeramicZoneAt(x: number, z: number): CeramicZoneId {
  if (x < 0 && z < 0) return 'zone-chu-dau';
  if (x >= 0 && z < 0) return 'zone-bat-trang';
  if (x < 0 && z >= 0) return 'zone-phu-lang';
  return 'zone-bau-truc';
}

/**
 * Single Source of Truth terrain height function for the entire Ceramic World.
 */
export function getCeramicTerrainHeight(x: number, z: number): number {
  const rCenter = Math.hypot(x, z);

  // Central Potter's Turntable Plaza: level island at y = 0.25
  const plazaMask = 1 - smoothstep(10.5, 13.5, rCenter);

  // Cross-shaped Ceramic River channels separating the 4 realms (spanning deep across the 1040m world)
  const riverArmX =
    (1 - smoothstep(3.4, 7.2, Math.abs(x))) *
    smoothstep(11.0, 14.5, Math.abs(z)) *
    (1 - smoothstep(380.0, 470.0, Math.abs(z)));
  const riverArmZ =
    (1 - smoothstep(3.4, 7.2, Math.abs(z))) *
    smoothstep(11.0, 14.5, Math.abs(x)) *
    (1 - smoothstep(380.0, 470.0, Math.abs(x)));
  const ringMoat = (1 - smoothstep(11.2, 13.4, Math.abs(rCenter - 12.2))) * 0.45;
  const riverMask = Math.max(riverArmX, riverArmZ, ringMoat) * (1 - plazaMask);

  // NW: Chu Dau Lotus Lake Basin centered at (-32, -32)
  const dChuDauLake = Math.hypot(x + 32, z + 32);
  const chuDauBasin = (1 - smoothstep(10.5, 16.5, dChuDauLake)) * -1.15;
  const chuDauIslet = (1 - smoothstep(3.2, 5.4, dChuDauLake)) * 1.45;

  // NE: Bat Trang Emerald Koi Pond centered at (32, -34) + kiln slope at (48, -46)
  const dBatTrangPond = Math.hypot(x - 32, z + 34);
  const batTrangPond = (1 - smoothstep(8.2, 12.8, dBatTrangPond)) * -1.05;
  const batTrangIslet = (1 - smoothstep(3.6, 5.6, dBatTrangPond)) * 1.25;
  const dBatTrangKiln = Math.hypot(x - 48, z + 46);
  const batTrangHill = (1 - smoothstep(6.0, 16.0, dBatTrangKiln)) * 2.1;

  // SW: Phu Lang Terraced Eel-Skin Clay Hills around (-42, 42)
  const dPhuLangHill = Math.hypot(x + 42, z - 42);
  const phuLangRaw = (1 - smoothstep(4.0, 22.0, dPhuLangHill)) * 4.2;
  const phuLangTerrace =
    phuLangRaw > 0.3
      ? (Math.floor(phuLangRaw * 1.1) / 1.1) * 0.45 + phuLangRaw * 0.55
      : phuLangRaw;

  // SE: Bau Truc Sunlit Ninh Thuan Rolling Sand Dunes around (42, 42)
  // Keep entrance around (20.5, 20.5) elevated cleanly above water so no puddle forms under the portal
  const dBauTrucDune = Math.hypot(x - 42, z - 42);
  const bauTrucPlateau =
    x > 12 && z > 12 ? smoothstep(14.0, 20.0, rCenter) * 0.62 : 0;
  const bauTrucDune =
    (1 - smoothstep(5.0, 24.0, dBauTrucDune)) * 3.4 +
    bauTrucPlateau +
    (x > 12 && z > 12
      ? (Math.sin(x * 0.14 + z * 0.08) * 0.36 + Math.cos(z * 0.16) * 0.28) *
        smoothstep(16.0, 28.0, rCenter)
      : 0);

  // Broad rolling valleys and distant foothills across the expanded 1040m × 1040m sanctuary
  const rollingMid =
    smoothstep(62, 210, rCenter) *
    (Math.sin(x * 0.016) * Math.cos(z * 0.015) * 3.4 +
      Math.cos((x - z) * 0.012) * 2.0);
  const rimStart = smoothstep(425, 512, rCenter);
  const outerRim =
    rollingMid +
    rimStart *
      (22.0 +
        Math.sin(Math.atan2(z, x) * 7.0) * 6.8 +
        Math.cos(x * 0.023 - z * 0.023) * 4.6);

  const micro =
    (Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.2 +
      Math.sin((x + z) * 0.05) * 0.14) *
    (1 - plazaMask);

  let h =
    0.28 +
    micro +
    chuDauBasin +
    chuDauIslet +
    batTrangPond +
    batTrangIslet +
    batTrangHill +
    phuLangTerrace +
    bauTrucDune +
    outerRim;

  if (riverMask > 0.01) {
    h = THREE.MathUtils.lerp(h, -1.25, riverMask);
  }
  if (plazaMask > 0.001) {
    h = THREE.MathUtils.lerp(h, 0.25, plazaMask);
  }
  return h;
}

/**
 * Shared Bridge Arch Elevation Function (Single Source of Truth)
 */
export function ceramicBridgeDeckY(
  t: number,
  startY: number,
  endY: number,
  archLift = 1.45,
): number {
  const base = THREE.MathUtils.lerp(startY, endY, t);
  const arc = Math.sin(t * Math.PI) * archLift;
  return base + arc;
}

/**
 * Build a multi-part carved stone & ceramic-inlaid arched bridge anchored deep into both banks.
 */
export function buildAnchoredCeramicBridge(
  scope: ResourceScope,
  start: THREE.Vector2,
  end: THREE.Vector2,
  width: number,
  archLift: number,
  deckMat: THREE.Material,
  railMat: THREE.Material,
  accentMat: THREE.Material,
  stoneMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  const dir = new THREE.Vector2().subVectors(end, start);
  const spanLen = dir.length();
  const angle = Math.atan2(dir.x, dir.y);
  const startY = getCeramicTerrainHeight(start.x, start.y) - 0.05;
  const endY = getCeramicTerrainHeight(end.x, end.y) - 0.05;

  const segments = 18;
  const segLen = spanLen / segments;

  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const tm = (t0 + t1) * 0.5;
    const y0 = ceramicBridgeDeckY(t0, startY, endY, archLift);
    const y1 = ceramicBridgeDeckY(t1, startY, endY, archLift);
    const ym = (y0 + y1) * 0.5;
    const slope = Math.atan2(y1 - y0, segLen);

    const px = THREE.MathUtils.lerp(start.x, end.x, tm);
    const pz = THREE.MathUtils.lerp(start.y, end.y, tm);

    // Structural carved stone under-arch rib supporting the ceramic deck
    const archRib = new THREE.Mesh(
      scope.trackGeometry(new THREE.BoxGeometry(width + 0.16, 0.36, segLen + 0.1)),
      stoneMat,
    );
    archRib.position.set(px, ym - 0.24, pz);
    archRib.rotation.order = 'YXZ';
    archRib.rotation.y = angle;
    archRib.rotation.x = -slope;
    archRib.castShadow = true;
    archRib.receiveShadow = true;
    group.add(archRib);

    // Inlaid ceramic bridge deck surface
    const plank = new THREE.Mesh(
      scope.trackGeometry(new THREE.BoxGeometry(width - 0.12, 0.14, segLen + 0.08)),
      deckMat,
    );
    plank.position.set(px, ym - 0.02, pz);
    plank.rotation.order = 'YXZ';
    plank.rotation.y = angle;
    plank.rotation.x = -slope;
    plank.receiveShadow = true;
    group.add(plank);

    // Side stone curb + carved ceramic balustrade rails
    for (const side of [-1, 1]) {
      const sideOffset = (width * 0.5 - 0.16) * side;
      const rx = px + Math.cos(angle) * sideOffset;
      const rz = pz - Math.sin(angle) * sideOffset;

      const curb = new THREE.Mesh(
        scope.trackGeometry(new THREE.BoxGeometry(0.24, 0.22, segLen + 0.08)),
        stoneMat,
      );
      curb.position.set(rx, ym + 0.08, rz);
      curb.rotation.order = 'YXZ';
      curb.rotation.y = angle;
      curb.rotation.x = -slope;
      group.add(curb);

      const rail = new THREE.Mesh(
        scope.trackGeometry(new THREE.BoxGeometry(0.18, 0.13, segLen + 0.08)),
        railMat,
      );
      rail.position.set(rx, ym + 0.78, rz);
      rail.rotation.order = 'YXZ';
      rail.rotation.y = angle;
      rail.rotation.x = -slope;
      rail.castShadow = true;
      group.add(rail);

      if (i % 3 === 0 || i === segments - 1) {
        const post = new THREE.Mesh(
          scope.trackGeometry(new THREE.CylinderGeometry(0.11, 0.15, 0.84, 10)),
          stoneMat,
        );
        post.position.set(rx, ym + 0.42, rz);
        post.castShadow = true;
        group.add(post);

        const lotusCap = new THREE.Mesh(
          scope.trackGeometry(new THREE.SphereGeometry(0.14, 10, 8)),
          accentMat,
        );
        lotusCap.scale.set(1, 1.25, 1);
        lotusCap.position.set(rx, ym + 0.92, rz);
        group.add(lotusCap);
      }
    }
  }

  // Heavy grounded masonry abutments embedded deep into banks
  for (const pt of [start, end]) {
    const by = getCeramicTerrainHeight(pt.x, pt.y);
    const abut = new THREE.Mesh(
      scope.trackGeometry(new THREE.BoxGeometry(width + 0.95, 1.8, 1.45)),
      stoneMat,
    );
    abut.position.set(pt.x, by - 0.72, pt.y);
    abut.rotation.y = angle;
    abut.receiveShadow = true;
    group.add(abut);
  }

  return group;
}

/**
 * Builds two continuous, high-resolution, organically sculpted 360-degree Vietnamese limestone
 * karst mountain & misty valley panoramas with vertical atmospheric aerial-perspective grading
 * (zero low-poly faceted cone pyramids!).
 */
function buildDistantMountainRing(scope: ResourceScope): THREE.Group {
  const mountains = new THREE.Group();
  mountains.name = 'DistantKarstMountains';

  const buildRange = (
    radius: number,
    baseHeight: number,
    maxPeak: number,
    seedPhase: number,
    layerFactor: number,
  ) => {
    const radialSegs = 180;
    const heightSegs = 12;
    const geo = scope.trackGeometry(
      new THREE.CylinderGeometry(radius, radius + 14, 1.0, radialSegs, heightSegs, true),
    );
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i) + 0.5; // 0 at bottom .. 1 at top ridge
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);

      // Multi-octave organic Vietnamese limestone karst dome & rolling ridge profile
      const w1 = Math.sin(ang * 5.0 + seedPhase) * 0.5 + 0.5;
      const w2 = Math.sin(ang * 11.0 - seedPhase * 1.4) * 0.5 + 0.5;
      const w3 = Math.sin(ang * 21.0 + seedPhase * 2.1) * 0.5 + 0.5;
      const w4 = Math.cos(ang * 37.0 - seedPhase * 0.8) * 0.5 + 0.5;
      const karstDome = Math.pow(w1 * 0.45 + w2 * 0.32 + w3 * 0.16 + w4 * 0.07, 1.25);

      const ridgeH = baseHeight + karstDome * maxPeak;
      const finalY = -5.5 + vy * ridgeH;

      // Organic radial slope depth relief so glazed Fresnel & ink-wash shading catch every ridge
      const slopeRelief =
        (1 - vy) * 16.0 + Math.sin(ang * 17.0 + vy * 3.0 + seedPhase) * 5.2 * (1 - vy * 0.5);
      const dirX = Math.cos(ang);
      const dirZ = Math.sin(ang);
      const rNow = Math.hypot(vx, vz) - slopeRelief;
      pos.setXYZ(i, dirX * rNow, finalY, dirZ * rNow);
    }

    geo.computeVertexNormals();

    // Traditional Vietnamese "Tranh Sơn Thủy trên gốm" glazed porcelain mountain shader
    const mat = createSonThuyMountainMaterial(scope, layerFactor);
    return new THREE.Mesh(geo, mat);
  };

  // Three layered Sơn Thủy glazed porcelain mountain ranges melting seamlessly into horizon mist
  mountains.add(buildRange(560, 38, 78, 0.7, 0.0));
  mountains.add(buildRange(665, 50, 110, 1.85, 0.45));
  mountains.add(buildRange(785, 66, 148, 3.1, 0.85));

  return mountains;
}

/**
 * Builds the continuous 4-realm photorealistic terrain, Fresnel river & lake waters,
 * riverbank natural boulders, 8 arched ceramic-and-stone bridges, inlaid shard paths,
 * and distant Vietnamese limestone mountain silhouettes.
 */
export function buildCeramicTerrainAndWater(
  scope: ResourceScope,
  mats: CeramicMaterialLibrary,
  placements: SpatialPlacementRegistry,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'CeramicTerrainAndWater';

  const segs = 224;
  const size = WORLD_HALF_EXTENT * 2;
  const terrainGeo = scope.trackGeometry(new THREE.PlaneGeometry(size, size, segs, segs));
  terrainGeo.rotateX(-Math.PI / 2);

  const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, getCeramicTerrainHeight(x, z));
  }
  terrainGeo.computeVertexNormals();

  const terrainMesh = new THREE.Mesh(terrainGeo, mats.terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Distant Vietnamese Karst Mountain Ring framing the horizon
  group.add(buildDistantMountainRing(scope));

  // Continuous Ceramic River Water Plane (Fresnel realistic shader)
  const riverGeo = scope.trackGeometry(new THREE.PlaneGeometry(size * 0.94, size * 0.94, 48, 48));
  riverGeo.rotateX(-Math.PI / 2);
  const riverMesh = new THREE.Mesh(riverGeo, mats.ceramicRiverWater);
  riverMesh.position.y = CERAMIC_WATER_LEVEL;
  group.add(riverMesh);

  // Chu Dau Lotus Lake Surface with delicate cobalt-tinted Fresnel sheen
  const chuDauWaterGeo = scope.trackGeometry(new THREE.CircleGeometry(16.2, 56));
  chuDauWaterGeo.rotateX(-Math.PI / 2);
  const chuDauWaterMesh = new THREE.Mesh(chuDauWaterGeo, mats.chuDauWater);
  chuDauWaterMesh.position.set(-32, CERAMIC_WATER_LEVEL + 0.025, -32);
  group.add(chuDauWaterMesh);

  // Smooth rounded natural mossy riverbank boulders (organic weathered shape, zero sharp facets)
  const rng = mulberry32(449911);
  const rockGeo = scope.trackGeometry(new THREE.IcosahedronGeometry(1.0, 2));
  const rockPos = rockGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rockPos.count; i++) {
    const rx = rockPos.getX(i);
    const ry = rockPos.getY(i);
    const rz = rockPos.getZ(i);
    const organic = 1.0 + Math.sin(rx * 2.8 + rz * 2.1) * 0.12 + Math.cos(ry * 3.1 - rx * 1.9) * 0.08;
    rockPos.setXYZ(i, rx * organic, ry * 0.62 * organic, rz * organic);
  }
  rockGeo.computeVertexNormals();

  const shoreSpots: [number, number][] = [
    [-6.6, -19], [-6.8, -27], [6.8, -21], [6.6, -37],
    [-6.7, 18], [-6.9, 36], [6.8, 22], [6.7, 38],
    [-19, -6.7], [-38, -6.6], [20, -6.8], [39, -6.6],
    [-22, 6.7], [-38, 6.6], [21, 6.7], [38, 6.8],
    [-21, -26], [-42, -32], [23, -29], [40, -39],
    // Extended distant riverbank boulders framing the expanded 960m Ceramic River channels
    [-7.6, -85], [7.6, -110], [-7.8, -175], [7.8, -230],
    [-7.6, 88], [7.6, 125], [-7.8, 190], [7.8, 255],
    [-88, -7.6], [-155, -7.8], [92, -7.6], [175, -7.8],
    [-95, 7.6], [-180, 7.8], [105, 7.6], [210, 7.8],
  ];
  for (const [rx, rz] of shoreSpots) {
    const ry = getCeramicTerrainHeight(rx, rz);
    const rock = new THREE.Mesh(rockGeo, mats.agedStone);
    const sc = 0.62 + rng() * 0.72;
    rock.scale.set(sc * 1.25, sc * 0.68, sc);
    rock.position.set(rx, ry - 0.16, rz);
    rock.rotation.y = rng() * Math.PI * 2;
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  // Lush floating Vietnamese lotus pads & pink lotus blossoms on Chu Dau Lotus Lake & Bat Trang Pond
  const padGeo = scope.trackGeometry(new THREE.CylinderGeometry(0.62, 0.62, 0.03, 14, 1, false, 0.18, Math.PI * 1.88));
  const petalGeo = scope.trackGeometry(new THREE.ConeGeometry(0.14, 0.34, 6));
  const pondCenters: [number, number, number][] = [
    [-32, -32, 9.2],
    [32, -34, 7.6],
  ];
  for (const [cx, cz, rad] of pondCenters) {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + rng() * 0.25;
      const rr = rad * (0.68 + rng() * 0.42);
      const lx = cx + Math.cos(a) * rr;
      const lz = cz + Math.sin(a) * rr;
      if (getCeramicTerrainHeight(lx, lz) > CERAMIC_WATER_LEVEL - 0.06) continue;
      const pad = new THREE.Mesh(padGeo, mats.foliageJade);
      const ps = 0.65 + rng() * 0.75;
      pad.scale.set(ps, 1, ps);
      pad.position.set(lx, CERAMIC_WATER_LEVEL + 0.04, lz);
      pad.rotation.y = rng() * Math.PI * 2;
      group.add(pad);

      if (i % 3 === 0) {
        const flower = new THREE.Group();
        for (let p = 0; p < 6; p++) {
          const pa = (p / 6) * Math.PI * 2;
          const petal = new THREE.Mesh(petalGeo, mats.lotusPetal);
          petal.position.set(Math.cos(pa) * 0.12, 0.12, Math.sin(pa) * 0.12);
          petal.rotation.z = -Math.cos(pa) * 0.45;
          petal.rotation.x = Math.sin(pa) * 0.45;
          flower.add(petal);
        }
        flower.position.set(lx, CERAMIC_WATER_LEVEL + 0.06, lz);
        group.add(flower);
      }
    }
  }

  // Natural riverbank reed tufts (co say) softening water-to-land edges
  const reedGeo = scope.trackGeometry(new THREE.ConeGeometry(0.055, 1.45, 5));
  const reedSpots: [number, number][] = [
    [-5.8, -15], [-5.9, -24], [5.8, -16], [5.9, -29],
    [-16, -5.8], [-25, -5.9], [16, -5.8], [26, -5.9],
    [-5.8, 16], [-5.9, 27], [5.8, 17], [5.9, 28],
    [-16, 5.8], [-26, 5.9], [16, 5.8], [26, 5.9],
  ];
  for (const [rx, rz] of reedSpots) {
    const ry = getCeramicTerrainHeight(rx, rz);
    for (let s = 0; s < 5; s++) {
      const stalk = new THREE.Mesh(reedGeo, mats.foliageJade);
      stalk.position.set(rx + (rng() - 0.5) * 0.75, ry + 0.55, rz + (rng() - 0.5) * 0.75);
      stalk.rotation.set((rng() - 0.5) * 0.28, rng() * Math.PI, (rng() - 0.5) * 0.28);
      group.add(stalk);
    }
  }

  // Reserve water moats around the two central islets so islet pavilions sit cleanly with zero overlap
  const chuDauMoatOffsets: [number, number][] = [
    [-8.5, 0],
    [8.5, 0],
    [0, -8.5],
    [0, 8.5],
  ];
  chuDauMoatOffsets.forEach(([ox, oz], idx) => {
    placements.tryRegister({
      id: `water_chu_dau_lotus_moat_${idx}`,
      category: 'water',
      x: -32 + ox,
      z: -32 + oz,
      radius: 3.4,
      zoneId: 'zone-chu-dau',
    });
  });

  const batTrangMoatOffsets: [number, number][] = [
    [-7.2, 0],
    [7.2, 0],
    [0, -7.2],
    [0, 7.2],
  ];
  batTrangMoatOffsets.forEach(([ox, oz], idx) => {
    placements.tryRegister({
      id: `water_bat_trang_koi_moat_${idx}`,
      category: 'water',
      x: 32 + ox,
      z: -34 + oz,
      radius: 2.8,
      zoneId: 'zone-bat-trang',
    });
  });

  // Four Interconnecting Ceramic & Stone Bridges radiating from Central Plaza
  const bridgeConfigs: {
    id: string;
    start: [number, number];
    end: [number, number];
    deckMat: THREE.Material;
    railMat: THREE.Material;
    accentMat: THREE.Material;
    zoneId: CeramicZoneId;
  }[] = [
    {
      id: 'bridge_to_chu_dau',
      start: [-7.2, -7.2],
      end: [-17.5, -17.5],
      deckMat: mats.chuDauIvory,
      railMat: mats.chuDauCobaltPattern,
      accentMat: mats.batTrangCobalt,
      zoneId: 'zone-chu-dau',
    },
    {
      id: 'bridge_to_bat_trang',
      start: [7.2, -7.2],
      end: [17.5, -17.5],
      deckMat: mats.batTrangCrackle,
      railMat: mats.batTrangCeladon,
      accentMat: mats.bronzeAccent,
      zoneId: 'zone-bat-trang',
    },
    {
      id: 'bridge_to_phu_lang',
      start: [-7.2, 7.2],
      end: [-17.5, 17.5],
      deckMat: mats.phuLangRawClay,
      railMat: mats.phuLangEelSkin,
      accentMat: mats.phuLangDarkBronze,
      zoneId: 'zone-phu-lang',
    },
    {
      id: 'bridge_to_bau_truc',
      start: [7.2, 7.2],
      end: [17.5, 17.5],
      deckMat: mats.bauTrucSandstone,
      railMat: mats.bauTrucTerracotta,
      accentMat: mats.bauTrucSmoked,
      zoneId: 'zone-bau-truc',
    },
  ];

  for (const cfg of bridgeConfigs) {
    const bridge = buildAnchoredCeramicBridge(
      scope,
      new THREE.Vector2(cfg.start[0], cfg.start[1]),
      new THREE.Vector2(cfg.end[0], cfg.end[1]),
      3.6,
      1.35,
      cfg.deckMat,
      cfg.railMat,
      cfg.accentMat,
      mats.agedStone,
    );
    group.add(bridge);
    placements.tryRegister({
      id: cfg.id,
      category: 'bridge',
      x: (cfg.start[0] + cfg.end[0]) * 0.5,
      z: (cfg.start[1] + cfg.end[1]) * 0.5,
      radius: 4.5,
      zoneId: cfg.zoneId,
    });
  }

  // Secondary cross-realm stone & ceramic bridges
  const perimeterBridges: [number, number, number, number, THREE.Material, THREE.Material][] = [
    [-7.5, -32, 7.5, -32, mats.chuDauIvory, mats.batTrangCeladon],
    [32, -7.5, 32, 7.5, mats.batTrangCrackle, mats.bauTrucTerracotta],
    [7.5, 32, -7.5, 32, mats.bauTrucSandstone, mats.phuLangEelSkin],
    [-32, 7.5, -32, -7.5, mats.phuLangEelSkin, mats.chuDauCobaltPattern],
  ];
  perimeterBridges.forEach(([x0, z0, x1, z1, dm, rm], idx) => {
    const b = buildAnchoredCeramicBridge(
      scope,
      new THREE.Vector2(x0, z0),
      new THREE.Vector2(x1, z1),
      3.2,
      1.55,
      dm,
      rm,
      mats.bronzeAccent,
      mats.agedStone,
    );
    group.add(b);
    placements.tryRegister({
      id: `outer_ceramic_bridge_${idx}`,
      category: 'bridge',
      x: (x0 + x1) * 0.5,
      z: (z0 + z1) * 0.5,
      radius: 4.2,
    });
  });

  // Inlaid Ceramic Shard Stepping Pathways leading from each bridge deep into its realm
  const pathRoutes: [number, number][][] = [
    [
      [-17.5, -17.5],
      [-21, -21],
      [-21, -30],
      [-19, -40],
    ],
    [
      [17.5, -17.5],
      [24, -22],
      [34, -22],
      [42, -32],
    ],
    [
      [-17.5, 17.5],
      [-24, 24],
      [-31, 31],
      [-36, 38],
    ],
    [
      [17.5, 17.5],
      [24, 24],
      [32, 32],
      [39, 39],
    ],
  ];

  const slabGeo = scope.trackGeometry(new THREE.CylinderGeometry(1.32, 1.44, 0.14, 12));
  for (const route of pathRoutes) {
    for (let s = 0; s < route.length - 1; s++) {
      const [ax, az] = route[s];
      const [bx, bz] = route[s + 1];
      const steps = 4;
      for (let k = 0; k < steps; k++) {
        const t = k / steps;
        const px = THREE.MathUtils.lerp(ax, bx, t);
        const pz = THREE.MathUtils.lerp(az, bz, t);
        const py = getCeramicTerrainHeight(px, pz);
        if (py < CERAMIC_WATER_LEVEL + 0.15) continue;
        const slab = new THREE.Mesh(slabGeo, mats.shardWalkway);
        slab.position.set(px, py - 0.03, pz);
        slab.receiveShadow = true;
        group.add(slab);
      }
    }
  }

  return group;
}
