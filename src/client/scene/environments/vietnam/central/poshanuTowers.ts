import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { buildHoiAnAncientTownComplex } from '../hoiAnAncientTownBuilder';
import {
  buildMySonSanctuaryComplex,
  buildBienHoTNungComplex
} from '../mySonTayNguyenBuilder';
import {
  VietnamBuilderContext,
  clamp01,
  mulberry32,
  mergeNormalized,
  applyWorldBoxUV,
  createSculptedRockGeometry,
  createArchedWallGeometry,
  createSteppedCorbelArchWallGeometry,
  createGableRoofGeometry,
  createBoatSaddleRoofGeometry,
  createVietnameseCurvedRoofGeometry,
  createHueImperialHipRoofGeometry,
  createChamTowerGeometry,
  createLotusFinialParts,
  createNotchedLotusPadGeometry,
  createBronzeIncenseTripodParts,
  createIncenseSmokeSystem,
  createRibbedLanternShellGeometry,
  createLanternCoreGeometry,
  createLanternCapGeometry,
  createWarmLightPoolMaterial,
  createWavingSilkFlagMaterial
} from '../vietnamGeometryHelpers';
import {
  createSignagePlaqueMesh,
  createPiercedBalustradeParts,
  createRoofFinialSetParts,
  createCarvedDragonBalustradeParts,
  createGuardianBeastParts,
  createSculptedDeityParts,
  createHoiAnDoorEyesParts,
  createImperialUrnParts,
  createBronzeBellParts,
  createBronzeCraneOnTortoiseParts,
  createChamReliefTympanumParts,
  createUAZ469JeepParts,
  createNhaMoFolkStatueParts,
  createUmbrellaPineParts,
  createSmoothTaperedTubeGeometry,
  createSmoothDragonParts,
  createMotifBandParts,
  createShouCharacterParts,
  createLotusPetalRingParts,
  createPhoenixFinialParts,
  createCuaVongParts,
  createDoorStudGridParts,
  createBasReliefPanelParts,
  createLouverShutterParts,
  createArtDecoReliefParts,
  tagMotifIds
} from '../vietnamMotifHelpers';
import {
  addStrut,
  colorizeGeometry,
  transformGeometryXZY
} from '../../../vietnam/geometry/PartsBuilder';
import {
  addBox,
  addCyl,
  addCone,
  addBatteredBox,
  createHeartGeometry,
  createHexCurvedRoofGeometry,
  createNhaRongGableWallsGeometry,
  colorizeForMerge,
  createVariableTubeGeometry,
  createShrubCardCluster,
  createNhaRongRoofSplitGeometries
} from './helpers';



export /**
 * 6. Thánh địa Mỹ Sơn (-320, -135): True 1:1 ancient Chăm Pa valley temple group:
 *    24m-tall Tower A1 Kalan + 15m & 11.5m flanking chamBrick towers, weathered sandstone
 *    lintels, central Mandapa pillar ruins & mossy jungle boulders.
 */
/**
 * 7. Tháp Chàm Poshanư (435, 95): Real Hoa Lai trio on coastal headland (y = 20m):
 *    16m Tower A, 12m Tower B, 5m Tower C (chamBrick) on stepped stone podiums.
 */
function buildPoshanuTowers(ctx: VietnamBuilderContext): THREE.Group {
  const group = new THREE.Group();
  group.name = 'PoshanuTowerComplex';

  const cx = 435;
  const cz = 95;
  const yBase = Math.max(
    ctx.getHeight(cx, cz),
    ctx.getHeight(cx - 12, cz - 12),
    ctx.getHeight(cx + 12, cz - 12),
    ctx.getHeight(cx - 12, cz + 12),
    ctx.getHeight(cx + 12, cz + 12)
  );
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 30.0 });

  const brickParts: THREE.BufferGeometry[] = [];
  const stoneParts: THREE.BufferGeometry[] = [];
  const boulderParts: THREE.BufferGeometry[] = [];
  const blackStoneParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const barkParts: THREE.BufferGeometry[] = [];
  const blossomParts: THREE.BufferGeometry[] = [];

  // 1. Natural 2-Level Bà Nài Hill Bluff with deep retaining foundation skirt (never sinks or floats on headland!)
  addBox(stoneParts, 28.0, 7.0, 30.0, cx, yBase - 3.15, cz);
  addBox(stoneParts, 17.5, 1.15, 16.0, cx - 0.5, yBase + 0.72, cz + 1.8);
  const podiumY = yBase + 1.28;
  const lowerPodiumY = yBase + 0.12;

  // Short red-brick connecting stairs between lower Tower B bluff and higher Tower A terrace (ref 25)
  for (let s = 0; s < 5; s++) {
    addBox(brickParts, 2.6, 0.24, 0.52, cx - 1.8, lowerPodiumY + 0.12 + s * 0.23, cz - 5.2 + s * 0.45);
  }
  // Approach stone stairway on the West (-X) face leading down to bluff ground
  for (let s = 0; s < 6; s++) {
    addBox(stoneParts, 1.0, 0.36, 5.4, cx - 13.8 - s * 0.85, yBase + 0.88 - s * 0.22, cz);
  }

  // 2. Authentic Hoa Lai Style Trio (16m Tower A on upper mound, 12m Tower B on lower step, 5m Tower C)
  const towers = [
    { ox: -1.2, oz: 0.0, w: 5.6, h: 16.0, tiers: 4, ty: podiumY },
    { ox: -2.4, oz: -8.6, w: 4.4, h: 12.0, tiers: 3, ty: lowerPodiumY },
    { ox: 2.8, oz: 8.2, w: 2.6, h: 5.0, tiers: 2, ty: podiumY }
  ];
  towers.forEach((tw, idx) => {
    const tGeo = createChamTowerGeometry(tw.w, tw.h, tw.tiers, {
      hoaLaiStyle: true,
      skipBuiltInVestibule: idx === 0
    });
    tGeo.rotateY(Math.PI * 0.5);
    tGeo.translate(cx + tw.ox, tw.ty, cz + tw.oz);
    brickParts.push(tGeo);
  });

  // FIX PS-01: Iconic Stepped Corbelled Triangular Arch East Vestibule on Tower A (9 crisp brick steps — ref 87_thap_poshanu_chi_tiet.jpg!)
  const vx = cx + 2.55;
  const vestArch = createSteppedCorbelArchWallGeometry(3.8, 4.35, 3.2, 1.95, 3.55, 9);
  vestArch.rotateY(Math.PI * 0.5);
  vestArch.translate(vx, podiumY, cz);
  brickParts.push(vestArch);
  // Weathered stepped brick gable cap crowning the East vestibule (replaces smooth 4-sided cone!)
  addBox(brickParts, 2.7, 0.48, 3.1, vx - 0.15, podiumY + 4.58, cz);
  addBox(brickParts, 2.1, 0.42, 2.4, vx - 0.25, podiumY + 5.02, cz);
  addBox(brickParts, 1.4, 0.36, 1.65, vx - 0.35, podiumY + 5.40, cz);
  // Black-stone Linga-Yoni + bronze censer + oil lamps + warm interior sanctum PointLight
  addBox(blackStoneParts, 1.35, 0.42, 1.35, vx - 0.2, podiumY + 0.22, cz);
  addCyl(blackStoneParts, 0.22, 0.25, 0.88, 8, vx - 0.2, podiumY + 0.84, cz);
  bronzeParts.push(...createBronzeIncenseTripodParts(vx + 0.72, podiumY, cz, 0.55).bronzeParts);
  // Items 185–188: Crisp 3-tier terracotta-brick East Vestibule approach stairs (ref 87_thap_poshanu_chi_tiet.jpg!),
  // sandstone Nandi offering plinth, heritage low brick perimeter wall & paved coastal approach
  for (let st = 0; st < 3; st++) {
    const stepW = 2.6 + st * 0.44;
    const stepD = 0.56;
    addBox(brickParts, stepD, 0.24, stepW, vx + 1.55 + st * 0.44, podiumY + 0.54 - st * 0.21, cz);
  }
  addBox(stoneParts, 1.35, 0.52, 0.95, vx + 3.45, podiumY + 0.26, cz + 2.35);
  addBox(brickParts, 16.0, 0.85, 0.52, cx - 0.5, yBase + 0.42, cz + 15.0);
  addBox(stoneParts, 10.5, 0.22, 3.2, cx + 8.5, yBase + 0.12, cz);
  const poLight = new THREE.PointLight('#ffb562', 2.4, 14, 1.4);
  poLight.position.set(vx + 0.4, podiumY + 2.1, cz);
  group.add(poLight);

  // Authentic Bà Nài Hill Phan Thiết coastal botanical grove (ref 25_thap_cham_poshanu.jpg & 87_thap_poshanu_chi_tiet.jpg):
  // Replaces smooth Play-Doh mushroom spheres & rock-ball tufts with gnarled quaternion-branched leafAtlas trees
  // (fiery crimson Hoa Phượng flame trees, whitewashed-trunk coastal Cây Sứ frangipani, & coastal banyan/acacia screen)
  const rand = mulberry32(72341);
  const leafParts: THREE.BufferGeometry[] = [];
  const limeTrunkParts: THREE.BufferGeometry[] = [];
  const cactusParts: THREE.BufferGeometry[] = [];
  const upVec = new THREE.Vector3(0, 1, 0);
  const tmpDir = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();

  const addLeafSpray = (
    sx: number,
    sy: number,
    sz: number,
    w: number,
    h: number,
    hexColor: string,
    seedYaw: number,
    pitchBias = 0.18
  ) => {
    for (let c = 0; c < 3; c++) {
      const card = new THREE.PlaneGeometry(w, h);
      card.rotateX((rand() - 0.5) * 0.34 + pitchBias);
      card.rotateY(seedYaw + (c * Math.PI) / 3 + (rand() - 0.5) * 0.28);
      card.rotateZ((rand() - 0.5) * 0.22);
      card.translate(sx, sy, sz);
      leafParts.push(colorizeForMerge(card, hexColor));
    }
  };

  const addCoastalTree = (
    tx: number,
    tz: number,
    scale: number,
    kind: 'flame' | 'frangipani' | 'canopy',
    whitewashedBase = false
  ) => {
    const ty = ctx.getHeight(tx, tz) - 0.45;
    const trunkH = (kind === 'frangipani' ? 3.2 : kind === 'flame' ? 5.2 : 7.4) * scale;
    // Round 95: Sink steep Bà Nài headland bluff trunks 4.8m deeper so ZERO coastal trunks float over the sea/slope!
    const rootSink = whitewashedBase ? 0.55 : 4.8;
    const totalTrunkH = trunkH + rootSink;
    const baseR = (kind === 'frangipani' ? 0.20 : 0.34) * scale;
    const topR = baseR * 0.56;
    const leanX = (rand() - 0.5) * 0.55 * scale;
    const leanZ = (rand() - 0.5) * 0.55 * scale;

    if (whitewashedBase) {
      const limeH = Math.min(1.55 * scale, trunkH * 0.42);
      addCyl(limeTrunkParts, baseR * 0.88, baseR * 1.06, limeH, 6, tx, ty + limeH * 0.5, tz);
    }
    const trunk = new THREE.CylinderGeometry(topR, baseR, totalTrunkH, 6);
    tmpDir.set(leanX, trunkH, leanZ).normalize();
    tmpQuat.setFromUnitVectors(upVec, tmpDir);
    trunk.applyQuaternion(tmpQuat);
    trunk.translate(tx + leanX * 0.5, ty + (trunkH - rootSink) * 0.5, tz + leanZ * 0.5);
    barkParts.push(trunk);

    // Round 95: Mid-trunk lush coastal hedgerow foliage screening distant city towers & bridge arches cleanly behind Poshanư!
    if (!whitewashedBase) {
      for (let m = 0; m < 3; m++) {
        const ma = (m / 3) * Math.PI * 2 + rand() * 0.8;
        const mh = ty + trunkH * (0.28 + m * 0.16);
        addLeafSpray(
          tx + Math.cos(ma) * 1.35 * scale,
          mh,
          tz + Math.sin(ma) * 1.35 * scale,
          3.4 * scale,
          2.6 * scale,
          m % 2 === 0 ? '#2b5c28' : '#3a6f30',
          ma,
          0.18
        );
      }
    }

    const crownX = tx + leanX;
    const crownY = ty + trunkH * 0.92;
    const crownZ = tz + leanZ;
    const boughCount = kind === 'canopy' ? 5 : 4;
    const palette =
      kind === 'flame'
        ? ['#d84324', '#e85d2a', '#2e5d29', '#3d7231']
        : kind === 'frangipani'
          ? ['#34632c', '#457636', '#e6dca8', '#2c5425']
          : ['#264f25', '#32632c', '#417534', '#4d7d38'];

    for (let b = 0; b < boughCount; b++) {
      const ba = (b / boughCount) * Math.PI * 2 + rand() * 0.55;
      const bLen = (kind === 'frangipani' ? 2.1 : kind === 'flame' ? 3.6 : 4.2) * scale * (0.82 + rand() * 0.35);
      const bRise = (kind === 'frangipani' ? 1.45 : kind === 'flame' ? 1.85 : 2.6) * scale * (0.85 + rand() * 0.3);
      const bx = Math.cos(ba) * bLen;
      const bz = Math.sin(ba) * bLen;
      const segLen = Math.hypot(bx, bRise, bz);
      const bough = new THREE.CylinderGeometry(topR * 0.34, topR * 0.68, segLen, 5);
      tmpDir.set(bx, bRise, bz).normalize();
      tmpQuat.setFromUnitVectors(upVec, tmpDir);
      bough.applyQuaternion(tmpQuat);
      bough.translate(crownX + bx * 0.5, crownY + bRise * 0.5, crownZ + bz * 0.5);
      barkParts.push(bough);

      // Layered botanical leafAtlas sprays along outer bough & tip
      const tipX = crownX + bx;
      const tipY = crownY + bRise;
      const tipZ = crownZ + bz;
      const sprayW = (kind === 'frangipani' ? 2.2 : kind === 'flame' ? 3.4 : 4.2) * scale;
      const sprayH = sprayW * 0.66;
      addLeafSpray(tipX, tipY + 0.25 * scale, tipZ, sprayW, sprayH, palette[b % palette.length], ba);
      addLeafSpray(
        crownX + bx * 0.62,
        crownY + bRise * 0.72 + 0.35 * scale,
        crownZ + bz * 0.62,
        sprayW * 0.85,
        sprayH * 0.85,
        palette[(b + 2) % palette.length],
        ba + 0.7
      );
    }
    // Sunlit crown crest
    const topW = (kind === 'frangipani' ? 2.6 : kind === 'flame' ? 4.1 : 5.2) * scale;
    addLeafSpray(
      crownX,
      crownY + (kind === 'canopy' ? 2.8 : 1.9) * scale,
      crownZ,
      topW,
      topW * 0.65,
      palette[0],
      rand() * Math.PI
    );
  };

  // Sculpted Phan Thiết coastal granite crags & dry golden grass / coastal fern sprays along Bà Nài Hill slopes
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + 0.35;
    const dist = 16.5 + rand() * 7.5;
    const bx = cx + Math.cos(ang) * dist;
    const bz = cz + Math.sin(ang) * dist;
    // Keep front SE camera approach cone clear of tall clutter
    if (bx > cx + 12 && bz > cz - 7 && bz < cz + 11) continue;
    const by = ctx.getHeight(bx, bz);
    if (i % 2 === 0) {
      const rock = createSculptedRockGeometry(5100 + i * 29, 1.15 + rand() * 0.75, 0.58 + rand() * 0.38, 1.05 + rand() * 0.65, 1);
      rock.translate(bx, by + 0.08, bz);
      boulderParts.push(rock);
    }
    addLeafSpray(
      bx + 0.65,
      by + 0.45,
      bz - 0.55,
      1.35 + rand() * 0.75,
      0.88 + rand() * 0.42,
      i % 3 === 0 ? '#8d8342' : '#4a6932',
      rand() * Math.PI,
      0.06
    );
  }

  // Branched coastal Phan Thiết Xương Rồng (columnar cactus clumps) nestled on sunny headland boulders
  for (const [cxOff, czOff] of [[11.5, 13.8], [-12.5, -12.0], [13.2, -10.5], [-14.2, 9.8]]) {
    const kx = cx + cxOff;
    const kz = cz + czOff;
    const ky = ctx.getHeight(kx, kz);
    for (let stem = 0; stem < 3; stem++) {
      const sa = stem * 2.1 + 0.4;
      const h = 1.05 + (stem === 0 ? 0.55 : stem * 0.18);
      const sx = kx + Math.cos(sa) * (stem === 0 ? 0 : 0.34);
      const sz = kz + Math.sin(sa) * (stem === 0 ? 0 : 0.34);
      const colGeo = new THREE.CylinderGeometry(0.11, 0.14, h, 6);
      colGeo.translate(sx, ky + h * 0.48, sz);
      cactusParts.push(colorizeForMerge(colGeo, stem === 0 ? '#3f6b2e' : '#4d7a36'));
    }
  }

  // 28 Bà Nài Hill coastal grove trees framing the Cham trio & naturally screening distant skyline clutter:
  // - SW/West ridge grove (screens distant Gothic spires on the left with crimson Hoa Phượng & lush coastal banyans)
  // - West/NW ridge grove (lush sunlit green backdrop right behind Tower A & Tower B like ref 87)
  // - North/NE flank grove (screens distant bridge arches on the right while keeping Tower B 100% open)
  const coastalGroveSpecs: Array<[number, number, number, 'flame' | 'frangipani' | 'canopy', boolean]> = [
    // Near courtyard coastal frangipani & flame trees (whitewashed lower trunks matching ref 25!)
    [cx - 6.5, cz + 17.5, 0.98, 'frangipani', true],
    [cx + 4.5, cz + 18.2, 0.94, 'flame', true],
    [cx - 14.5, cz + 15.8, 1.15, 'flame', true],
    [cx - 15.5, cz - 14.8, 1.08, 'frangipani', true],
    [cx + 1.5, cz - 17.8, 1.05, 'flame', true],
    // SW & Left-backdrop tall grove (screening distant white church spires)
    [cx - 21.0, cz + 12.5, 1.58, 'canopy', false],
    [cx - 26.5, cz + 19.5, 1.75, 'canopy', false],
    [cx - 18.5, cz + 25.0, 1.48, 'flame', false],
    [cx - 31.0, cz + 11.0, 1.92, 'canopy', false],
    [cx - 34.0, cz + 21.5, 2.05, 'canopy', false],
    [cx - 24.0, cz + 31.0, 1.65, 'canopy', false],
    [cx - 12.0, cz + 28.5, 1.42, 'canopy', false],
    // Direct West backdrop behind Tower A & Tower B (continuous sunlit Bà Nài hilltop forest line)
    [cx - 19.5, cz + 3.5, 1.46, 'canopy', false],
    [cx - 21.5, cz - 4.8, 1.52, 'canopy', false],
    [cx - 28.5, cz + 1.5, 1.88, 'canopy', false],
    [cx - 29.5, cz - 8.5, 1.84, 'canopy', false],
    [cx - 24.5, cz - 14.5, 1.66, 'flame', false],
    [cx - 34.5, cz - 3.0, 2.02, 'canopy', false],
    // NW & North-right tall grove (screening distant yellow bridge arches & Ngũ Hành Sơn behind Tower B)
    [cx - 18.0, cz - 21.5, 1.62, 'canopy', false],
    [cx - 10.5, cz - 24.5, 1.68, 'canopy', false],
    [cx - 2.5, cz - 25.5, 1.64, 'canopy', false],
    [cx + 6.5, cz - 23.5, 1.54, 'canopy', false],
    [cx - 26.0, cz - 23.0, 1.90, 'canopy', false],
    [cx - 15.0, cz - 30.5, 1.96, 'canopy', false],
    [cx - 4.5, cz - 32.0, 1.92, 'canopy', false],
    [cx + 5.5, cz - 30.5, 1.78, 'flame', false],
    [cx + 14.5, cz - 24.0, 1.52, 'canopy', false],
    // Far-left outer terrace accent (keeps SE camera cone 100% open)
    [cx + 12.0, cz + 21.5, 1.12, 'frangipani', true]
  ];
  for (const [tx, tz, sc, kind, lime] of coastalGroveSpecs) {
    addCoastalTree(tx, tz, sc, kind, lime);
  }

  // Lush low coastal ferns & sun-dappled scrub edging the terraced masonry walls & courtyard corners
  for (let s = 0; s < 26; s++) {
    const t = s / 26;
    const sa = t * Math.PI * 2 + 0.15;
    const sr = 12.8 + (s % 3) * 2.2;
    const sx = cx + Math.cos(sa) * sr;
    const sz = cz + Math.sin(sa) * sr;
    if (sx > cx + 10 && sz > cz - 7 && sz < cz + 11) continue;
    const sy = ctx.getHeight(sx, sz);
    addLeafSpray(
      sx,
      sy + 0.36,
      sz,
      1.15 + (s % 4) * 0.22,
      0.74 + (s % 3) * 0.16,
      s % 4 === 0 ? '#9c8a44' : s % 3 === 0 ? '#3a662e' : '#527836',
      sa,
      0.08
    );
  }

  // P1 Tháp Poshanư Hòa Lai Chăm Motif Upgrades (`MT-074`..`MT-078`): Chăm acanthus band (`HV-C10`) & Apsara bas-relief (`HV-F06`)
  const psMotifMesh = new THREE.Mesh(
    mergeNormalized([
      ...createMotifBandParts('day_la_cham', cx - 4.2, cz + 4.2, cx + 4.2, cz + 4.2, podiumY + 0.35, 0.20, 0.055),
      ...createBasReliefPanelParts(cx - 1.8, podiumY + 0.95, cz + 4.25, 0.85, 1.05, 0, 'apsara'),
      ...createBasReliefPanelParts(cx + 1.8, podiumY + 0.95, cz + 4.25, 0.85, 1.05, 0, 'apsara')
    ]),
    ctx.materials.ochreSand ?? ctx.materials.stone
  );
  psMotifMesh.castShadow = false;
  group.add(psMotifMesh);
  tagMotifIds(group, [
    'HV-C09', 'HV-C10', 'HV-F03', 'HV-F04', 'HV-F06', 'HV-F09', 'HV-F11', 'HV-NEW-MT-08'
  ]);
  const poshanuBrickMat = ctx.materials.chamBrick;
  const brickMesh = new THREE.Mesh(applyWorldBoxUV(mergeNormalized(brickParts), 1.9), poshanuBrickMat);
  brickMesh.castShadow = true;
  brickMesh.receiveShadow = true;

  const stoneMesh = new THREE.Mesh(
    applyWorldBoxUV(mergeNormalized(stoneParts), 2.4),
    ctx.materials.ochreSand ?? ctx.materials.stone
  );
  stoneMesh.castShadow = true;
  stoneMesh.receiveShadow = true;

  const boulderMesh = new THREE.Mesh(mergeNormalized(boulderParts), ctx.materials.granite);
  boulderMesh.castShadow = true;

  const blackStoneMat = ctx.materials.granite;
  const poLeafMat =
    ctx.materialLib?.getOrCreateStandard({
      map: ctx.pbr.leafAtlas,
      alphaTest: 0.42,
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.0,
      side: THREE.DoubleSide
    }) ?? ctx.materials.bark;
  const poCactusMat =
    ctx.materialLib?.getOrCreateStandard({ vertexColors: true, roughness: 0.86, metalness: 0.0 }) ??
    ctx.materials.bark;

  const poLeafMesh = new THREE.Mesh(mergeNormalized(leafParts), poLeafMat);
  poLeafMesh.name = 'PoshanuCoastalGroveFoliage';
  poLeafMesh.castShadow = false;
  poLeafMesh.receiveShadow = true;

  const poBarkMesh = new THREE.Mesh(mergeNormalized(barkParts), ctx.materials.bark);
  poBarkMesh.castShadow = false;

  group.add(
    brickMesh,
    stoneMesh,
    boulderMesh,
    new THREE.Mesh(mergeNormalized(blackStoneParts), blackStoneMat),
    new THREE.Mesh(mergeNormalized(bronzeParts), ctx.materials.bronze),
    poBarkMesh,
    poLeafMesh
  );
  if (limeTrunkParts.length > 0) {
    const limeM = new THREE.Mesh(mergeNormalized(limeTrunkParts), ctx.materials.whitePlaster);
    limeM.castShadow = false;
    group.add(limeM);
  }
  if (cactusParts.length > 0) {
    const cacM = new THREE.Mesh(mergeNormalized(cactusParts), poCactusMat);
    cacM.castShadow = false;
    group.add(cacM);
  }
  if (blossomParts.length > 0) {
    const blM = new THREE.Mesh(mergeNormalized(blossomParts), poCactusMat);
    blM.castShadow = false;
    group.add(blM);
  }

  // Wave 2 Upgrades (Items 381–386): Po Sah Inư Katê offering altar, Cham culture pavilion,
  // Lầu Ông Hoàng ruin plinth & sea-view benches, Tam Quan brick pillars, Bàu Trúc jars & cliff walls
  const w2PsBrick: THREE.BufferGeometry[] = [];
  const w2PsStone: THREE.BufferGeometry[] = [];
  const w2PsWood: THREE.BufferGeometry[] = [];
  const w2PsCrim: THREE.BufferGeometry[] = [];
  // 381: Tower A side Katê festival offering altar & crimson brocade drape (off-axis so stepped arch stays clear)
  addBox(w2PsStone, 1.25, 0.68, 1.05, vx + 3.6, podiumY + 0.34, cz - 2.65);
  addBox(w2PsCrim, 1.32, 0.14, 1.12, vx + 3.6, podiumY + 0.72, cz - 2.65);
  // 382: Thatched Nhà Trưng Bày Văn Hóa Chăm display pavilion (cx + 13.5, cz + 8.5) with retaining skirt
  const cpY = Math.max(
    ctx.getHeight(cx + 13.5, cz + 8.5),
    ctx.getHeight(cx + 11.2, cz + 6.8),
    ctx.getHeight(cx + 15.8, cz + 10.2)
  );
  addBox(w2PsStone, 5.0, 3.2, 3.8, cx + 13.5, cpY - 1.6, cz + 8.5);
  addBox(w2PsWood, 4.6, 2.35, 3.4, cx + 13.5, cpY + 1.18, cz + 8.5);
  addCone(w2PsWood, 3.6, 1.45, 4, cx + 13.5, cpY + 3.05, cz + 8.5, 0, Math.PI * 0.25);
  // 383: Lầu Ông Hoàng coastal sandstone ruin plinth & panoramic Mui Ne benches (cx - 13.5, cz + 12.5)
  const lhY = Math.max(
    ctx.getHeight(cx - 13.5, cz + 12.5),
    ctx.getHeight(cx - 16.0, cz + 10.3),
    ctx.getHeight(cx - 11.0, cz + 14.7)
  );
  addBox(w2PsStone, 5.2, 3.6, 4.4, cx - 13.5, lhY - 0.95, cz + 12.5);
  addBox(w2PsStone, 1.85, 0.45, 0.55, cx - 13.5, lhY + 1.05, cz + 14.0);
  // 384–386: Widened carved brick Cổng Tam Quan pillars framing the East ceremonial terrace cleanly
  for (const s of [-1, 1]) {
    const pilY = ctx.getHeight(cx + 14.2, cz + s * 5.6);
    addBox(w2PsBrick, 0.76, 3.2, 0.76, cx + 14.2, pilY + 1.15, cz + s * 5.6);
    addCone(w2PsBrick, 0.56, 0.62, 4, cx + 14.2, pilY + 3.05, cz + s * 5.6, 0, Math.PI * 0.25);
  }
  addCyl(w2PsBrick, 0.24, 0.18, 0.55, 6, cx + 4.5, yBase + 0.28, cz - 8.5);
  addBox(w2PsStone, 12.0, 0.72, 0.55, cx - 12.0, yBase + 0.36, cz - 14.5);

  // Round 1 Focal Polish: Hoa Lai sandstone corner flame acroteria (*tai lửa Chăm*) on Tower A & Tower B,
  // West approach ceremonial Makara balustrades, and Katê Sacred Fire-Altar Pavilion (*Nhà Lễ Katê*)
  for (const tw of [
    { ox: -1.2, oz: 0.0, halfW: 2.35, baseY: podiumY + 8.6, tiers: 3 },
    { ox: -2.4, oz: -8.6, halfW: 1.85, baseY: lowerPodiumY + 6.4, tiers: 2 }
  ]) {
    for (let t = 0; t < tw.tiers; t++) {
      const r = tw.halfW * (1.0 - t * 0.22);
      const ay = tw.baseY + t * 2.15;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          addCone(w2PsStone, 0.34, 0.92, 4, cx + tw.ox + sx * r, ay, cz + tw.oz + sz * r, 0, Math.PI * 0.25);
        }
      }
    }
  }
  // West approach sandstone colonnade & Makara stair balustrades framing Bà Nài Hill ascent
  for (const side of [-1, 1]) {
    const bz = cz + side * 3.05;
    addBox(w2PsStone, 6.2, 0.68, 0.42, cx - 16.4, yBase + 0.45, bz);
    for (let p = 0; p < 3; p++) {
      const px = cx - 14.2 - p * 2.15;
      const py = ctx.getHeight(px, bz);
      addBox(w2PsBrick, 0.52, 2.25, 0.52, px, py + 1.12, bz);
      addCone(w2PsStone, 0.38, 0.56, 4, px, py + 2.52, bz, 0, Math.PI * 0.25);
    }
  }
  // Sacred Katê Open-Air Fire-Altar Pavilion (*Nhà Lễ Katê*) offset to NE ceremonial terrace
  // so Tower B (12m) stands 100% unobstructed alongside Tower A & Tower C!
  const kateX = vx + 9.2;
  const kateZ = cz - 13.6;
  const kateY = Math.max(lowerPodiumY - 0.15, ctx.getHeight(kateX, kateZ));
  addBox(w2PsStone, 4.6, 2.4, 4.6, kateX, kateY - 0.65, kateZ);
  for (const sx of [-1.75, 1.75]) {
    for (const sz of [-1.75, 1.75]) {
      addBox(w2PsBrick, 0.42, 3.1, 0.42, kateX + sx, kateY + 2.05, kateZ + sz);
    }
  }
  addBox(w2PsBrick, 4.8, 0.38, 4.8, kateX, kateY + 3.72, kateZ);
  addCone(w2PsBrick, 3.35, 1.65, 4, kateX, kateY + 4.72, kateZ, 0, Math.PI * 0.25);
  addBox(w2PsStone, 1.55, 0.85, 0.95, kateX, kateY + 0.98, kateZ);
  addBox(w2PsCrim, 1.62, 0.14, 1.02, kateX, kateY + 1.46, kateZ);

  const w2PsBrickM = new THREE.Mesh(mergeNormalized(w2PsBrick), poshanuBrickMat);
  w2PsBrickM.castShadow = false;
  const w2PsStoneM = new THREE.Mesh(mergeNormalized(w2PsStone), ctx.materials.ochreSand ?? ctx.materials.stone);
  w2PsStoneM.castShadow = false;
  const w2PsWoodM = new THREE.Mesh(mergeNormalized(w2PsWood), ctx.materials.darkWood);
  w2PsWoodM.castShadow = false;
  const w2PsCrimM = new THREE.Mesh(mergeNormalized(w2PsCrim), ctx.materials.crimsonLacquer);
  w2PsCrimM.castShadow = false;
  group.add(w2PsBrickM, w2PsStoneM, w2PsWoodM, w2PsCrimM);

  // Wave 3 Upgrades (Items 761–768): Po Sah Inư Hòa Lai sandstone lintel, Tower B/C steps, Katê Cây Nêu poles,
  // Bàu Trúc pottery display, Lầu Ông Hoàng ruin wall, Bà Nài Hill trail stairs, Xương Rồng rockery & Tam Quan paving
  const w3PsBrick: THREE.BufferGeometry[] = [];
  const w3PsStone: THREE.BufferGeometry[] = [];
  const w3PsWood: THREE.BufferGeometry[] = [];
  const w3PsCrim: THREE.BufferGeometry[] = [];
  // 761–763: Tower B/C approach steps & Katê festival Cây Nêu banner poles framing outer flanks cleanly
  addBox(w3PsStone, 1.45, 0.42, 1.85, cx - 2.5, podiumY + 0.21, cz - 6.8);
  for (const s of [-1, 1]) {
    addCyl(w3PsWood, 0.05, 0.07, 4.6, 5, vx + 5.6, podiumY + 2.25, cz + s * 10.6);
    addBox(w3PsCrim, 0.14, 1.15, 0.42, vx + 5.6, podiumY + 3.85, cz + s * 10.6);
  }
  // 764–768: Bàu Trúc pottery stand, Lầu Ông Hoàng ruin corner wall, Bà Nài trail steps, Xương Rồng rockery & Tam Quan entry paving
  addBox(w3PsWood, 1.65, 0.78, 0.85, cx + 10.2, cpY + 0.40, cz + 8.5);
  addCyl(w3PsBrick, 0.22, 0.16, 0.48, 6, cx + 10.2, cpY + 1.02, cz + 8.5);
  addBox(w3PsStone, 2.8, 2.1, 0.55, cx - 13.5, lhY + 1.85, cz + 10.6);
  addBox(w3PsStone, 2.4, 0.32, 4.8, cx + 14.0, yBase + 0.16, cz);
  addBox(w3PsStone, 1.85, 0.65, 1.65, cx - 7.5, yBase + 0.32, cz + 10.5);
  addBox(w3PsStone, 0.72, 1.35, 0.32, cx + 15.8, yBase + 0.68, cz + 3.2);
  const w3PsBrickM = new THREE.Mesh(mergeNormalized(w3PsBrick), poshanuBrickMat);
  w3PsBrickM.castShadow = false;
  const w3PsStoneM = new THREE.Mesh(mergeNormalized(w3PsStone), ctx.materials.ochreSand ?? ctx.materials.stone);
  w3PsStoneM.castShadow = false;
  const w3PsWoodM = new THREE.Mesh(mergeNormalized(w3PsWood), ctx.materials.darkWood);
  w3PsWoodM.castShadow = false;
  const w3PsCrimM = new THREE.Mesh(mergeNormalized(w3PsCrim), ctx.materials.crimsonLacquer);
  w3PsCrimM.castShadow = false;
  group.add(w3PsBrickM, w3PsStoneM, w3PsWoodM, w3PsCrimM);

  // Wave 4 Upgrades (Items 1161–1166): Katê Festival Stage Terrace, Lầu Ông Hoàng brick archway,
  // Tower B/C offering tables, coastal lookout bench & Bàu Trúc pottery shelter
  const w4PsBrick: THREE.BufferGeometry[] = [];
  const w4PsStone: THREE.BufferGeometry[] = [];
  const w4PsWood: THREE.BufferGeometry[] = [];
  const w4PsCrim: THREE.BufferGeometry[] = [];
  const katX = cx + 16.5;
  const katZ = cz - 11.5;
  const katY = Math.max(ctx.getHeight(katX, katZ), ctx.getHeight(katX - 3.2, katZ - 2.6), ctx.getHeight(katX + 3.2, katZ + 2.6));
  addBox(w4PsStone, 6.8, 4.8, 5.6, katX, katY - 2.2, katZ);
  addBox(w4PsWood, 5.4, 0.20, 4.2, katX, katY + 3.05, katZ);
  for (const ox of [-2.4, 2.4]) {
    for (const oz of [-1.8, 1.8]) {
      addCyl(w4PsWood, 0.08, 0.10, 3.05, 5, katX + ox, katY + 1.55, katZ + oz);
    }
  }
  addBox(w4PsCrim, 2.2, 0.78, 0.65, katX, katY + 0.55, katZ);
  // 1163–1166: Lầu Ông Hoàng brick archway, Tower B/C tables & Bàu Trúc 4-post craft shelter
  addBox(w4PsBrick, 0.65, 2.8, 3.2, cx - 15.8, lhY + 2.2, cz + 12.5);
  addBox(w4PsStone, 1.25, 0.65, 0.95, cx + 0.8, lowerPodiumY + 0.35, cz - 8.6);
  addBox(w4PsWood, 3.6, 0.18, 3.0, cx + 13.5, cpY + 2.75, cz + 13.5);
  for (const ox of [-1.5, 1.5]) {
    for (const oz of [-1.2, 1.2]) {
      addCyl(w4PsWood, 0.07, 0.08, 2.75, 5, cx + 13.5 + ox, cpY + 1.38, cz + 13.5 + oz);
    }
  }
  const w4PsBrickM = new THREE.Mesh(mergeNormalized(w4PsBrick), poshanuBrickMat);
  w4PsBrickM.castShadow = false;
  const w4PsStoneM = new THREE.Mesh(mergeNormalized(w4PsStone), ctx.materials.ochreSand ?? ctx.materials.stone);
  w4PsStoneM.castShadow = false;
  const w4PsWoodM = new THREE.Mesh(mergeNormalized(w4PsWood), ctx.materials.darkWood);
  w4PsWoodM.castShadow = false;
  const w4PsCrimM = new THREE.Mesh(mergeNormalized(w4PsCrim), ctx.materials.crimsonLacquer);
  w4PsCrimM.castShadow = false;
  group.add(w4PsBrickM, w4PsStoneM, w4PsWoodM, w4PsCrimM);

  // Wave 5 Upgrades (Items 1566–1575): Poshanư Coastal Headland Overlook Terrace,
  // Cham brick parapet, 4-post sun-shelter, Tower A lotus altar & Katê drum rack
  const w5PsBrick: THREE.BufferGeometry[] = [];
  const w5PsStone: THREE.BufferGeometry[] = [];
  const w5PsWood: THREE.BufferGeometry[] = [];
  const w5PsCrim: THREE.BufferGeometry[] = [];
  const coX = cx - 12.0;
  const coZ = cz - 14.5;
  const coY = Math.max(ctx.getHeight(coX, coZ), ctx.getHeight(coX - 3.6, coZ - 3.0), ctx.getHeight(coX + 3.6, coZ + 3.0));
  addBox(w5PsStone, 7.6, 6.8, 6.4, coX, coY - 3.25, coZ);
  addBox(w5PsBrick, 7.4, 0.85, 0.42, coX, coY + 0.55, coZ - 2.95);
  addBox(w5PsWood, 3.8, 0.20, 3.2, coX + 1.4, coY + 2.95, coZ + 0.6);
  for (const ox of [-0.3, 3.1]) {
    for (const oz of [-0.8, 2.0]) {
      addCyl(w5PsWood, 0.08, 0.10, 2.95, 5, coX + ox, coY + 1.48, coZ + oz);
    }
  }
  addBox(w5PsWood, 2.2, 0.46, 0.55, coX + 1.4, coY + 0.42, coZ + 0.6);
  addCyl(w5PsStone, 0.45, 0.52, 0.95, 6, coX - 2.2, coY + 0.62, coZ - 1.2);
  // 1570–1575: Tower A lotus altar, Bàu Trúc amphora pedestals, Lầu Ông Hoàng steps, Katê drum rack & plaque
  addBox(w5PsStone, 1.45, 0.72, 1.15, cx + 6.2, lowerPodiumY + 0.38, cz);
  addCyl(w5PsBrick, 0.28, 0.22, 0.68, 6, cx + 11.2, cpY + 0.42, cz + 13.5);
  addCyl(w5PsBrick, 0.28, 0.22, 0.68, 6, cx + 15.8, cpY + 0.42, cz + 13.5);
  addBox(w5PsStone, 2.4, 0.45, 3.6, cx - 13.5, lhY + 0.25, cz + 12.5);
  addCyl(w5PsCrim, 0.34, 0.34, 0.52, 6, katX + 2.2, katY + 0.72, katZ + 1.6, 0, 0, Math.PI * 0.5);
  addBox(w5PsStone, 1.05, 1.55, 0.36, cx + 11.5, lowerPodiumY + 0.78, cz - 6.2);
  const w5PsBrickM = new THREE.Mesh(mergeNormalized(w5PsBrick), poshanuBrickMat);
  w5PsBrickM.castShadow = false;
  const w5PsStoneM = new THREE.Mesh(mergeNormalized(w5PsStone), ctx.materials.ochreSand ?? ctx.materials.stone);
  w5PsStoneM.castShadow = false;
  const w5PsWoodM = new THREE.Mesh(mergeNormalized(w5PsWood), ctx.materials.darkWood);
  w5PsWoodM.castShadow = false;
  const w5PsCrimM = new THREE.Mesh(mergeNormalized(w5PsCrim), ctx.materials.crimsonLacquer);
  w5PsCrimM.castShadow = false;
  group.add(w5PsBrickM, w5PsStoneM, w5PsWoodM, w5PsCrimM);

  ctx.scene.add(group);
  return group;
}
