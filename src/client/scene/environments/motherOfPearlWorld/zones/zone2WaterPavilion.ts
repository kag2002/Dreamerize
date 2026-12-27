import * as THREE from 'three';
import {
  POND_CENTER_X,
  POND_CENTER_Z,
  POND_RADIUS,
  WATER_LEVEL_Y,
  getBridgeDeckHeight,
  getTerrainHeight,
} from '../inlayTerrain';
import {
  createCurvedRoofAssembly,
  createTraditionalColumn,
  type WorldBuildContext,
} from '../roofGeometry';
import type { ZoneUpdateHook } from './zone1Avenue';

interface KoiOrbitActor {
  mesh: THREE.Group;
  radius: number;
  speed: number;
  phase: number;
  baseY: number;
}

interface FloatingActor {
  mesh: THREE.Object3D;
  baseY: number;
  phase: number;
  amp: number;
}

interface WillowFrondActor {
  frond: THREE.Group;
  baseRotZ: number;
  phase: number;
}

function buildArchedBridge(
  ctx: WorldBuildContext,
  id: string,
  zStart: number,
  zEnd: number,
): THREE.Group {
  const group = new THREE.Group();
  group.name = id;

  const steps = 16;
  const bridgeWidth = 3.8;
  const dz = (zEnd - zStart) / steps;
  const plankGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(bridgeWidth, 0.24, Math.abs(dz) + 0.08));
  const inlayStripGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(0.42, 0.04, Math.abs(dz) + 0.04));

  const leftRailPts: THREE.Vector3[] = [];
  const rightRailPts: THREE.Vector3[] = [];

  for (let i = 0; i <= steps; i++) {
    const z = zStart + dz * i;
    const deckY = getBridgeDeckHeight(0, z) ?? 0.5;
    leftRailPts.push(new THREE.Vector3(-bridgeWidth * 0.46, deckY + 0.92, z));
    rightRailPts.push(new THREE.Vector3(bridgeWidth * 0.46, deckY + 0.92, z));

    if (i < steps) {
      const midZ = z + dz * 0.5;
      const nextY = getBridgeDeckHeight(0, z + dz) ?? deckY;
      const midY = (deckY + nextY) * 0.5;
      const slope = Math.atan2(nextY - deckY, dz);

      const plank = new THREE.Mesh(plankGeo, ctx.materials.mahoganyDark);
      plank.position.set(0, midY - 0.1, midZ);
      plank.rotation.x = -slope;
      plank.castShadow = true;
      plank.receiveShadow = true;
      group.add(plank);

      const centerInlay = new THREE.Mesh(inlayStripGeo, ctx.materials.nacreFlameRed);
      centerInlay.position.set(0, midY + 0.03, midZ);
      centerInlay.rotation.x = -slope;
      group.add(centerInlay);
    }

    // Bridge balusters & structural piers anchored down into the pond bed (never floating)
    if (i % 4 === 0) {
      const groundY = getTerrainHeight(0, z);
      const pierH = Math.max(0.5, deckY - groundY + 0.18);
      for (const sx of [-1, 1]) {
        const px = sx * bridgeWidth * 0.44;
        const pier = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.16, 0.2, pierH, 8)),
          ctx.materials.rosewoodPolished,
        );
        pier.position.set(px, groundY - 0.08 + pierH * 0.5, z);
        pier.castShadow = true;
        group.add(pier);

        const post = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.BoxGeometry(0.18, 1.06, 0.18)),
          ctx.materials.rosewoodPolished,
        );
        post.position.set(px, deckY + 0.48, z);
        group.add(post);

        const lotusCap = new THREE.Mesh(
          ctx.scope.trackGeometry(new THREE.SphereGeometry(0.12, 8, 6)),
          ctx.materials.goldLeaf24K,
        );
        lotusCap.position.set(px, deckY + 1.06, z);
        group.add(lotusCap);
      }
      ctx.recordAnchor(`${id}_pier_${i}`, 'BridgePier', groundY, groundY - 0.08, 'downward');
    }
  }

  // Continuous curved flame-abalone handrail tubes
  for (const pts of [leftRailPts, rightRailPts]) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const railMesh = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.TubeGeometry(curve, 24, 0.075, 8, false)),
      ctx.materials.nacreFlameRed,
    );
    railMesh.castShadow = true;
    group.add(railMesh);
  }

  return group;
}

function buildInlaidBoat(
  ctx: WorldBuildContext,
  id: string,
  x: number,
  z: number,
  rotY: number,
  inlayMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  group.name = id;
  group.position.set(x, WATER_LEVEL_Y + 0.06, z);
  group.rotation.y = rotY;

  // Hull built as layered curved mahogany & inlaid gunwales
  const hull = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.65, 0.42, 3.8, 10)),
    ctx.materials.rosewoodPolished,
  );
  hull.rotation.z = Math.PI / 2;
  hull.scale.set(0.55, 1, 1.05);
  hull.position.y = 0.04;
  hull.castShadow = true;
  group.add(hull);

  // Curved prow & stern finials
  for (const sx of [-1, 1]) {
    const prow = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.ConeGeometry(0.32, 1.1, 8)),
      inlayMat,
    );
    prow.position.set(sx * 2.15, 0.46, 0);
    prow.rotation.z = -sx * 0.88;
    group.add(prow);
  }

  // Iridescent canopy ribs over boat center
  const canopy = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.75, 0.75, 1.5, 10, 1, true, 0, Math.PI)),
    inlayMat,
  );
  canopy.rotation.z = Math.PI / 2;
  canopy.position.y = 0.45;
  group.add(canopy);

  // Warm bow lantern
  const lantern = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.SphereGeometry(0.14, 10, 8)),
    ctx.materials.lanternAmberGlow,
  );
  lantern.position.set(1.65, 0.72, 0);
  group.add(lantern);

  return group;
}

function buildLotusCluster(
  ctx: WorldBuildContext,
  id: string,
  x: number,
  z: number,
  petalMat: THREE.Material,
): THREE.Group {
  const group = new THREE.Group();
  group.name = id;
  group.position.set(x, WATER_LEVEL_Y + 0.03, z);

  // Jade-nacre lotus pads
  const padOffsets: Array<[number, number, number]> = [
    [0, 0, 0.85],
    [0.95, 0.45, 0.68],
    [-0.85, 0.55, 0.62],
    [0.35, -0.9, 0.72],
    [-0.7, -0.65, 0.58],
  ];
  for (const [ox, oz, rad] of padOffsets) {
    const pad = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(rad, rad * 0.96, 0.05, 14)),
      ctx.materials.nacreJadeEmerald,
    );
    pad.position.set(ox, 0.02, oz);
    group.add(pad);
  }

  // Sculpted multi-petal iridescent lotus flower
  const flowerOffsets: Array<[number, number, number]> = [
    [0, 0, 1.0],
    [0.82, 0.35, 0.72],
    [-0.65, -0.5, 0.65],
  ];
  const petalGeo = ctx.scope.trackGeometry(new THREE.ConeGeometry(0.18, 0.56, 5));
  for (const [fx, fz, sc] of flowerOffsets) {
    const bloom = new THREE.Group();
    bloom.position.set(fx, 0.08, fz);
    bloom.scale.setScalar(sc);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.position.set(Math.cos(a) * 0.24, 0.16, Math.sin(a) * 0.24);
      petal.rotation.z = -Math.cos(a) * 0.65;
      petal.rotation.x = Math.sin(a) * 0.65;
      bloom.add(petal);
    }

    const stamen = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.16, 10, 8)),
      ctx.materials.goldLeaf24K,
    );
    stamen.position.y = 0.22;
    bloom.add(stamen);
    group.add(bloom);
  }

  return group;
}

function buildMotherOfPearlKoi(
  ctx: WorldBuildContext,
  id: string,
  bodyMat: THREE.Material,
): THREE.Group {
  const koi = new THREE.Group();
  koi.name = id;

  const body = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.SphereGeometry(0.28, 12, 8)),
    bodyMat,
  );
  body.scale.set(0.7, 0.65, 2.3);
  koi.add(body);

  const tail = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.ConeGeometry(0.24, 0.55, 4)),
    ctx.materials.goldLeaf24K,
  );
  tail.rotation.x = -Math.PI / 2;
  tail.position.z = -0.78;
  koi.add(tail);

  for (const sx of [-1, 1]) {
    const fin = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.ConeGeometry(0.14, 0.42, 4)),
      ctx.materials.nacreIridescent,
    );
    fin.position.set(sx * 0.22, -0.04, 0.12);
    fin.rotation.z = -sx * 1.15;
    koi.add(fin);
  }

  return koi;
}

/**
 * Sculptural dark-rosewood weeping willow with gracefully arching branches and
 * drooping mother-of-pearl fronds (inspired by Chuon Ngo inlaid lake & maiden plaques).
 */
function buildInlaidWeepingWillow(
  ctx: WorldBuildContext,
  id: string,
  x: number,
  z: number,
  leanTargetX: number,
  leanTargetZ: number,
  frondActors: WillowFrondActor[],
  seedPhase: number,
): THREE.Group {
  const groundY = getTerrainHeight(x, z);
  const group = new THREE.Group();
  group.name = id;
  group.position.set(x, groundY, z);

  // Face leaning curve inward toward the Mirror Pond
  const leanAngle = Math.atan2(leanTargetX - x, leanTargetZ - z);
  group.rotation.y = leanAngle;

  // Embedded root plinth & curved rosewood trunk
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.18, 0),
    new THREE.Vector3(0.08, 1.4, 0.35),
    new THREE.Vector3(-0.06, 3.0, 1.05),
    new THREE.Vector3(0.04, 4.4, 2.05),
  ]);
  const trunkGeo = ctx.scope.trackGeometry(new THREE.TubeGeometry(trunkCurve, 18, 0.24, 8, false));
  const trunkMesh = new THREE.Mesh(trunkGeo, ctx.materials.rosewoodPolished);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  group.add(trunkMesh);

  ctx.recordAnchor(`${id}_trunk_root`, 'WeepingWillowTrunk', groundY, groundY - 0.18, 'downward');

  // Three overarching secondary boughs carrying drooping mother-of-pearl willow curtains
  const boughConfigs: Array<{ pts: Array<[number, number, number]>; frondCount: number }> = [
    {
      pts: [
        [0.04, 4.2, 1.85],
        [-0.9, 5.0, 2.85],
        [-1.95, 4.65, 3.8],
      ],
      frondCount: 6,
    },
    {
      pts: [
        [0.04, 4.35, 2.0],
        [0.15, 5.25, 3.25],
        [0.35, 4.85, 4.35],
      ],
      frondCount: 7,
    },
    {
      pts: [
        [0.04, 4.1, 1.8],
        [1.15, 4.85, 2.7],
        [2.05, 4.45, 3.45],
      ],
      frondCount: 6,
    },
  ];

  const leafRibbonGeo = ctx.scope.trackGeometry(new THREE.ConeGeometry(0.032, 0.24, 3));
  const stemGeo = ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.008, 0.005, 2.1, 4));

  boughConfigs.forEach((bCfg, bIdx) => {
    const bCurve = new THREE.CatmullRomCurve3(
      bCfg.pts.map(([bx, by, bz]) => new THREE.Vector3(bx, by, bz)),
    );
    const bMesh = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.TubeGeometry(bCurve, 10, 0.075, 6, false)),
      ctx.materials.mahoganyDark,
    );
    bMesh.castShadow = true;
    group.add(bMesh);

    for (let f = 0; f < bCfg.frondCount; f++) {
      const t = 0.28 + (f / Math.max(1, bCfg.frondCount - 1)) * 0.72;
      const anchorPt = bCurve.getPoint(t);
      const frond = new THREE.Group();
      frond.position.copy(anchorPt);

      const frondLenScale = 0.78 + ((f + bIdx) % 3) * 0.16;
      const stem = new THREE.Mesh(stemGeo, ctx.materials.nacreSilverMoon);
      stem.scale.y = frondLenScale;
      stem.position.y = -1.02 * frondLenScale;
      frond.add(stem);

      // Alternating delicate jade-emerald & silver-pearl willow leaf lancets along each hanging tendril
      const leafCount = 8;
      for (let l = 0; l < leafCount; l++) {
        const ly = -0.2 - l * 0.24 * frondLenScale;
        const side = l % 2 === 0 ? 1 : -1;
        const leaf = new THREE.Mesh(
          leafRibbonGeo,
          (l + bIdx) % 2 === 0 ? ctx.materials.nacreJadeEmerald : ctx.materials.nacreSilverMoon,
        );
        leaf.scale.set(0.62, 1.0, 0.35);
        leaf.position.set(side * 0.065, ly, (l % 3 - 1) * 0.02);
        leaf.rotation.z = side * 0.45;
        frond.add(leaf);
      }

      const baseRotZ = ((f % 3) - 1) * 0.05;
      frond.rotation.z = baseRotZ;
      group.add(frond);
      frondActors.push({
        frond,
        baseRotZ,
        phase: seedPhase + bIdx * 1.4 + f * 0.65,
      });
    }
  });

  return group;
}

/**
 * Zone 2: Thuy Dinh Xa Cu & Dam Vo Oc Anh Kim (Catalog IDs 21..40)
 */
export function buildZone2WaterPavilion(
  ctx: WorldBuildContext,
  parent: THREE.Group,
): ZoneUpdateHook {
  const zoneGroup = new THREE.Group();
  zoneGroup.name = 'Zone2_WaterPavilion';

  const koiActors: KoiOrbitActor[] = [];
  const floatingActors: FloatingActor[] = [];
  const willowFronds: WillowFrondActor[] = [];

  // Mirror pond water plane
  const waterGeo = ctx.scope.trackGeometry(new THREE.CircleGeometry(POND_RADIUS + 0.3, 48));
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, ctx.materials.mirrorWater);
  waterMesh.name = 'MirrorLotusPond';
  waterMesh.position.set(POND_CENTER_X, WATER_LEVEL_Y, POND_CENTER_Z);
  waterMesh.receiveShadow = true;
  zoneGroup.add(waterMesh);

  // ID 39: Carved dark stone pond embankment rimmed with inlaid pearl coping stones (InstancedMesh)
  const rimGroup = new THREE.Group();
  rimGroup.name = 'PondEmbankmentRim';
  const rimSegments = 36;
  const copingGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(3.25, 0.62, 0.92));
  const copingInlayGeo = ctx.scope.trackGeometry(new THREE.BoxGeometry(2.9, 0.08, 0.26));
  const activeRimAngles: number[] = [];
  for (let i = 0; i < rimSegments; i++) {
    const angle = (i / rimSegments) * Math.PI * 2;
    const rx = POND_CENTER_X + Math.sin(angle) * POND_RADIUS;
    if (Math.abs(rx) < 2.65) continue;
    activeRimAngles.push(angle);
  }
  const stoneRimInst = new THREE.InstancedMesh(
    copingGeo,
    ctx.materials.darkStonePlinth,
    activeRimAngles.length,
  );
  stoneRimInst.receiveShadow = true;
  const pearlRimInst = new THREE.InstancedMesh(
    copingInlayGeo,
    ctx.materials.nacreIridescent,
    activeRimAngles.length,
  );
  const rimDummy = new THREE.Object3D();
  for (let i = 0; i < activeRimAngles.length; i++) {
    const angle = activeRimAngles[i];
    const rx = POND_CENTER_X + Math.sin(angle) * POND_RADIUS;
    const rz = POND_CENTER_Z + Math.cos(angle) * POND_RADIUS;
    rimDummy.position.set(rx, WATER_LEVEL_Y + 0.16, rz);
    rimDummy.rotation.set(0, angle, 0);
    rimDummy.updateMatrix();
    stoneRimInst.setMatrixAt(i, rimDummy.matrix);

    rimDummy.position.set(rx, WATER_LEVEL_Y + 0.5, rz);
    rimDummy.updateMatrix();
    pearlRimInst.setMatrixAt(i, rimDummy.matrix);
  }
  stoneRimInst.instanceMatrix.needsUpdate = true;
  pearlRimInst.instanceMatrix.needsUpdate = true;
  stoneRimInst.computeBoundingSphere();
  pearlRimInst.computeBoundingSphere();
  rimGroup.add(stoneRimInst, pearlRimInst);
  zoneGroup.add(rimGroup);
  ctx.registerCatalogObject(39, rimGroup);

  // ID 21, 26, 40: Octagonal Water Pavilion (Thuy Dinh Xa Cu) at center (0, 6)
  const pavGroup = new THREE.Group();
  pavGroup.name = 'ThuyDinh_WaterPavilion';
  pavGroup.position.set(POND_CENTER_X, 0, POND_CENTER_Z);

  const deckY = 0.85;
  const pondBedY = getTerrainHeight(POND_CENTER_X, POND_CENTER_Z);

  // Foundation drum rooted deeply into pond bed
  const pierHeight = deckY - pondBedY + 0.25;
  const subPier = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(5.55, 5.9, pierHeight, 8)),
    ctx.materials.darkStonePlinth,
  );
  subPier.position.y = pondBedY - 0.12 + pierHeight * 0.5;
  subPier.receiveShadow = true;
  pavGroup.add(subPier);
  ctx.recordAnchor('thuy_dinh_subpier', 'WaterPavilionFoundation', pondBedY, pondBedY - 0.12, 'downward');

  // Polished rosewood octagonal deck
  const deck = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(5.8, 5.65, 0.24, 8)),
    ctx.materials.rosewoodPolished,
  );
  deck.position.y = deckY - 0.12;
  deck.receiveShadow = true;
  pavGroup.add(deck);

  // ID 26: Central Sculpted Mother-of-Pearl Lotus Mosaic inset on deck (+0.025m above deck)
  const lotusMosaic = new THREE.Group();
  lotusMosaic.name = 'ThuyDinh_LotusMosaic';
  const ringOuter = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(2.4, 2.45, 0.05, 16)),
    ctx.materials.goldLeaf24K,
  );
  ringOuter.position.y = deckY + 0.025;
  lotusMosaic.add(ringOuter);

  const nacreDisc = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(2.1, 2.1, 0.06, 16)),
    ctx.materials.nacreIridescent,
  );
  nacreDisc.position.y = deckY + 0.04;
  lotusMosaic.add(nacreDisc);
  pavGroup.add(lotusMosaic);
  ctx.registerCatalogObject(26, lotusMosaic);

  // 8 Rosewood Columns standing on the octagonal perimeter
  const colRadius = 4.65;
  const colHeight = 4.35;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const cx = Math.cos(a) * colRadius;
    const cz = Math.sin(a) * colRadius;
    const col = createTraditionalColumn(ctx, {
      id: `thuydinh_col_${i}`,
      x: cx,
      z: cz,
      supportY: deckY,
      height: colHeight,
      radius: 0.25,
      shaftMaterial: ctx.materials.rosewoodPolished,
      accentMaterial: ctx.materials.nacreFlameRed,
      stoneMaterial: ctx.materials.darkStonePlinth,
    });
    pavGroup.add(col);
  }

  // Octagonal upper ring beam connecting all 8 column capitals
  const beamY = deckY + colHeight - 0.14;
  const ringBeam = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.TorusGeometry(colRadius, 0.22, 8, 8)),
    ctx.materials.vermilionLacquer,
  );
  ringBeam.rotation.x = Math.PI / 2;
  ringBeam.rotation.z = Math.PI / 8;
  ringBeam.position.y = beamY;
  pavGroup.add(ringBeam);

  // Double-tier curved pavilion roof (SSOT curved assembly)
  const pavLowerRoof = createCurvedRoofAssembly(ctx, {
    id: 'thuydinh_lower_roof',
    width: 9.2,
    depth: 9.2,
    height: 2.35,
    eaveBaseY: beamY + 0.12,
    eaveCurveLift: 0.72,
    overhang: 1.15,
    roofMaterial: ctx.materials.rosewoodPolished,
    ridgeMaterial: ctx.materials.goldLeaf24K,
    trimMaterial: ctx.materials.nacreIridescent,
    includeFinials: false,
  });
  pavGroup.add(pavLowerRoof);

  const pavUpperDrum = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(3.2, 3.4, 1.15, 8)),
    ctx.materials.vermilionLacquer,
  );
  pavUpperDrum.position.y = beamY + 2.65;
  pavGroup.add(pavUpperDrum);

  const pavUpperRoof = createCurvedRoofAssembly(ctx, {
    id: 'thuydinh_upper_roof',
    width: 6.0,
    depth: 6.0,
    height: 2.25,
    eaveBaseY: beamY + 3.15,
    eaveCurveLift: 0.76,
    overhang: 0.95,
    roofMaterial: ctx.materials.vermilionLacquer,
    ridgeMaterial: ctx.materials.goldLeaf24K,
    trimMaterial: ctx.materials.goldLeaf24K,
    includeFinials: true,
  });
  pavGroup.add(pavUpperRoof);

  // ID 40: Gilded Royal Signboard (Hoanh Phi Thuy Dinh) anchored to south front beam
  const pavSign = new THREE.Group();
  pavSign.name = 'ThuyDinh_HoanhPhi';
  const signY = beamY - 0.56;
  const signFrame = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(2.9, 0.82, 0.18)),
    ctx.materials.goldLeaf24K,
  );
  signFrame.position.set(0, signY, colRadius - 0.15);
  pavSign.add(signFrame);

  const signFace = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.BoxGeometry(2.55, 0.62, 0.04)),
    ctx.materials.hoanhPhiPlaque,
  );
  signFace.position.set(0, signY, colRadius - 0.04);
  pavSign.add(signFace);

  pavGroup.add(pavSign);
  ctx.recordAnchor('thuydinh_hoanh_phi', 'PavilionSignboard', beamY - 0.18, signY + 0.41, 'upward');
  ctx.registerCatalogObject(40, pavSign);

  zoneGroup.add(pavGroup);
  ctx.registry.registerCircle(POND_CENTER_X, POND_CENTER_Z, 5.85, 'building', 'thuy_dinh_pavilion');
  ctx.registerCatalogObject(21, pavGroup);

  // ID 22: South Arched Bridge (z: 11.95 .. 23.4)
  const southBridge = buildArchedBridge(ctx, 'south_arched_bridge', 11.95, 23.4);
  zoneGroup.add(southBridge);
  ctx.registry.registerBox(-2.0, 2.0, 11.95, 23.4, 'path', 'south_arched_bridge');
  ctx.registerCatalogObject(22, southBridge);

  // ID 23: North Arched Bridge (z: -11.4 .. 0.05)
  const northBridge = buildArchedBridge(ctx, 'north_arched_bridge', -11.4, 0.05);
  zoneGroup.add(northBridge);
  ctx.registry.registerBox(-2.0, 2.0, -11.4, 0.05, 'path', 'north_arched_bridge');
  ctx.registerCatalogObject(23, northBridge);

  // IDs 24, 25: Ceremonial Inlaid Skiffs on west and east pond
  const dragonBoat = buildInlaidBoat(
    ctx,
    'dragon_inlaid_skiff',
    -10.8,
    4.6,
    0.45,
    ctx.materials.nacreFlameRed,
  );
  zoneGroup.add(dragonBoat);
  ctx.registry.registerCircle(-10.8, 4.6, 2.25, 'prop', 'dragon_inlaid_skiff');
  ctx.registerCatalogObject(24, dragonBoat);
  floatingActors.push({ mesh: dragonBoat, baseY: WATER_LEVEL_Y + 0.06, phase: 0.4, amp: 0.045 });

  const lotusBoat = buildInlaidBoat(
    ctx,
    'lotus_inlaid_skiff',
    10.8,
    8.2,
    -2.55,
    ctx.materials.nacreJadeEmerald,
  );
  zoneGroup.add(lotusBoat);
  ctx.registry.registerCircle(10.8, 8.2, 2.25, 'prop', 'lotus_inlaid_skiff');
  ctx.registerCatalogObject(25, lotusBoat);
  floatingActors.push({ mesh: lotusBoat, baseY: WATER_LEVEL_Y + 0.06, phase: 2.1, amp: 0.045 });

  // IDs 27..30: Four Multi-Petal Iridescent Mother-of-Pearl Lotus Clusters
  const lotusDefs: Array<{ id: number; x: number; z: number; mat: THREE.Material }> = [
    { id: 27, x: -9.5, z: 13.0, mat: ctx.materials.nacreFlameRed },
    { id: 28, x: 9.5, z: 13.0, mat: ctx.materials.nacreFlameRed },
    { id: 29, x: -9.8, z: -1.6, mat: ctx.materials.nacreIridescent },
    { id: 30, x: 9.8, z: -1.6, mat: ctx.materials.nacreIridescent },
  ];
  for (const ld of lotusDefs) {
    const cluster = buildLotusCluster(ctx, `lotus_cluster_${ld.id}`, ld.x, ld.z, ld.mat);
    zoneGroup.add(cluster);
    ctx.registry.registerCircle(ld.x, ld.z, 1.55, 'prop', `lotus_cluster_${ld.id}`);
    ctx.registerCatalogObject(ld.id, cluster);
  }

  // IDs 31..34: Four Animated Iridescent Mother-of-Pearl Koi Carp
  const koiDefs: Array<{
    id: number;
    radius: number;
    speed: number;
    phase: number;
    mat: THREE.Material;
  }> = [
    { id: 31, radius: 7.4, speed: 0.28, phase: 0.3, mat: ctx.materials.nacreFlameRed },
    { id: 32, radius: 8.6, speed: -0.24, phase: 2.0, mat: ctx.materials.nacreIridescent },
    { id: 33, radius: 13.4, speed: 0.19, phase: 3.7, mat: ctx.materials.goldLeaf24K },
    { id: 34, radius: 14.4, speed: -0.17, phase: 5.1, mat: ctx.materials.nacreJadeEmerald },
  ];
  for (const kd of koiDefs) {
    const koi = buildMotherOfPearlKoi(ctx, `nacre_koi_${kd.id}`, kd.mat);
    const startX = POND_CENTER_X + Math.cos(kd.phase) * kd.radius;
    const startZ = POND_CENTER_Z + Math.sin(kd.phase) * kd.radius;
    koi.position.set(startX, WATER_LEVEL_Y - 0.08, startZ);
    zoneGroup.add(koi);
    ctx.registerCatalogObject(kd.id, koi);
    koiActors.push({
      mesh: koi,
      radius: kd.radius,
      speed: kd.speed,
      phase: kd.phase,
      baseY: WATER_LEVEL_Y - 0.08,
    });
  }

  // IDs 35..38: Floating Gilded & Silver Lotus Water Lanterns
  const waterLanternDefs: Array<{ id: number; x: number; z: number; silver: boolean }> = [
    { id: 35, x: -5.5, z: 14.8, silver: false },
    { id: 36, x: 5.5, z: 14.8, silver: false },
    { id: 37, x: -5.6, z: -3.0, silver: true },
    { id: 38, x: 5.6, z: -3.0, silver: true },
  ];
  for (const wl of waterLanternDefs) {
    const lantern = new THREE.Group();
    lantern.name = `water_lantern_${wl.id}`;
    lantern.position.set(wl.x, WATER_LEVEL_Y + 0.04, wl.z);

    const saucer = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.45, 0.34, 0.12, 8)),
      wl.silver ? ctx.materials.silverHoangKim : ctx.materials.goldLeaf24K,
    );
    lantern.add(saucer);

    const glow = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.OctahedronGeometry(0.26, 1)),
      wl.silver ? ctx.materials.silverLanternGlow : ctx.materials.lanternAmberGlow,
    );
    glow.position.y = 0.28;
    lantern.add(glow);

    zoneGroup.add(lantern);
    ctx.registry.registerCircle(wl.x, wl.z, 0.65, 'prop', `water_lantern_${wl.id}`);
    ctx.registerCatalogObject(wl.id, lantern);
    floatingActors.push({
      mesh: lantern,
      baseY: WATER_LEVEL_Y + 0.04,
      phase: wl.id * 1.1,
      amp: 0.035,
    });
  }

  // Sculptural inlaid mother-of-pearl weeping willows framing the eastern & northeast pond banks
  const willowSpots: Array<{ id: string; x: number; z: number; phase: number }> = [
    { id: 'pond_weeping_willow_se', x: 17.6, z: 11.2, phase: 0.4 },
    { id: 'pond_weeping_willow_ne', x: 10.6, z: -9.8, phase: 2.3 },
  ];
  for (const ws of willowSpots) {
    const clear = ctx.registry.findNearestClearSpot(ws.x, ws.z, 1.35, { maxRadius: 6 });
    const wx = clear ? clear.x : ws.x;
    const wz = clear ? clear.z : ws.z;
    const willow = buildInlaidWeepingWillow(
      ctx,
      ws.id,
      wx,
      wz,
      POND_CENTER_X,
      POND_CENTER_Z,
      willowFronds,
      ws.phase,
    );
    zoneGroup.add(willow);
    ctx.registry.registerCircle(wx, wz, 1.35, 'tree', ws.id);
  }

  parent.add(zoneGroup);

  for (const actor of koiActors) actor.mesh.userData.animated = true;
  for (const f of floatingActors) f.mesh.userData.animated = true;
  for (const wf of willowFronds) wf.frond.userData.animated = true;

  return {
    update: (_delta: number, elapsed: number) => {
      for (const actor of koiActors) {
        const angle = actor.phase + elapsed * actor.speed;
        const nx = POND_CENTER_X + Math.cos(angle) * actor.radius;
        const nz = POND_CENTER_Z + Math.sin(angle) * actor.radius;
        actor.mesh.position.set(
          nx,
          actor.baseY + Math.sin(elapsed * 2.2 + actor.phase) * 0.03,
          nz,
        );
        const tangentAngle = angle + (actor.speed >= 0 ? Math.PI / 2 : -Math.PI / 2);
        actor.mesh.rotation.y = -tangentAngle + Math.PI / 2;
      }

      for (const f of floatingActors) {
        f.mesh.position.y = f.baseY + Math.sin(elapsed * 1.5 + f.phase) * f.amp;
      }

      for (const wf of willowFronds) {
        wf.frond.rotation.z = wf.baseRotZ + Math.sin(elapsed * 1.15 + wf.phase) * 0.075;
        wf.frond.rotation.x = Math.cos(elapsed * 0.85 + wf.phase) * 0.045;
      }
    },
  };
}
