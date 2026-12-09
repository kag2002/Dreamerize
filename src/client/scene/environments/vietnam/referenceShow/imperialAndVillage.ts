import * as THREE from 'three';
import {
  createDongSonBronzeTextures,
  createRedEmblemSailTexture,
  VIETNAM_WATER_LEVEL
} from '../../../shaders/vietnamHeritageShader';
import {
  VietnamBuilderContext,
  ExclusionCircle,
  JunkBoatMotion,
  clamp01,
  mulberry32,
  noise2D,
  mergeNormalized,
  applyWorldBoxUV,
  createSculptedRockGeometry,
  createArchedWallGeometry,
  createGableRoofGeometry,
  createHueImperialHipRoofGeometry,
  createNotchedLotusPadGeometry,
  createVietnameseCurvedRoofGeometry,
  createRibbedLanternShellGeometry,
  createLanternCoreGeometry,
  createWarmLightPoolMaterial,
  createWavingSilkFlagMaterial,
  createBronzeIncenseTripodParts,
  createForegroundLotusFlowerParts
} from '../vietnamGeometryHelpers';
import {
  createSignagePlaqueMesh,
  createPiercedBalustradeParts,
  createRoofFinialSetParts,
  createCarvedDragonBalustradeParts,
  createGuardianBeastParts,
  createHoiAnDoorEyesParts,
  createImperialUrnParts,
  createDongSonDrum3DParts,
  createAngularTankParts,
  createMonumentalLotusParts,
  createSmoothTaperedTubeGeometry,
  createSmoothDragonParts,
  createRealisticAncientBanyanParts,
  createMotifBandParts,
  createShouCharacterParts,
  createLotusPetalRingParts,
  createCuaVongParts,
  createBasReliefPanelParts,
  createAncientStoneLanternParts,
  tagMotifIds
} from '../vietnamMotifHelpers';
import {
  buildDienThaiHoaHeroHall,
  buildHoangCungHueMasterCompound,
  addRoyalGardenTree
} from '../hueImperialPalaceBuilder';
import {
  registerAnimatedUniform,
  transformGeometryXYZ
} from '../../../vietnam/geometry/PartsBuilder';
import { VIETNAM_LANDMARK_REGISTRY } from '../../../vietnam/core/LandmarkRegistry';
import type {
  ResourceScopeLike,
  ZoneBuildContext,
  ZoneBuildOutput,
  ZoneDescriptor
} from '../../../vietnam/core/types';
import {
  registerAnimUniform,
  radialAlphaCache,
  createSoftRadialAlphaTexture,
  VietnamReferenceShowAtmosphereState,
  MAX_ANISO,
  clampByte,
  addBoxPart,
  addCylPart,
  addConePart,
  addWave3Mesh,
  addW3GroundedCol,
  addW3GroundedPost,
  addW3Plinth,
  addW3HipRoof,
  addThaiHoaInteriorDetails,
  addHuePhamSonMandarinStones,
  addChuaCauInteriorAndGuardians,
  setInstanceMatrix,
  paintGeometryVertexColor,
  createBloomingHoaDangGeometry,
  createTaperedSampanHullParts,
  createBrocadeTexture,
  createFilmstripArchivalTexture,
  createNonLaLatticeGeometry,
  createTuongVanScrollGeometry,
  createWarJunkHullGeometry,
  HOI_AN_LANTERN_PALETTE
} from './helpers';



export // ---------------------------------------------------------------------------
// Spec 03: Huế Thái Hòa Throne Hall (-235, 42) & Plaza Sacred Lotus (0, 34)
// ---------------------------------------------------------------------------

function buildImperialCourtAndLotus(ctx: VietnamBuilderContext): {
  palaceLanternMat: THREE.MeshStandardMaterial;
  daiSenMat: THREE.MeshStandardMaterial;
} {
  // 1. Core Điện Thái Hòa Throne Hall (`HueThaiHoaThroneHall` behind Ngọ Môn at -238, 52)
  //    Full parity museum-grade exterior & interior matching Photos 1, 3, 4, 5, 6!
  const hcx = -238;
  const hcz = 52;
  const hy = ctx.getHeight(hcx, hcz);
  ctx.exclusionCircles.push({ x: hcx, z: hcz, r: 30 });

  const hallGroup = new THREE.Group();
  hallGroup.name = 'HueThaiHoaThroneHall';

  if (ctx.huePack) {
    buildDienThaiHoaHeroHall(ctx, hallGroup, {
      hallCenterX: hcx,
      baseY: hy,
      centerZ: hcz,
      widthZ: 34.0,
      depthX: 24.0,
      plinthH: 0.90,
      colH: 5.0,
      fullHeroInterior: false
    });
    // Clean dressed Thanh stone forecourt apron connecting Core Điện Thái Hòa to Ngọ Môn rear plaza
    const courtGeo = applyWorldBoxUV(new THREE.BoxGeometry(20.0, 0.44, 38.0), 2.8);
    courtGeo.translate(hcx + 21.5, hy + 0.22, hcz);
    const courtMesh = new THREE.Mesh(courtGeo, ctx.huePack.thanhStoneMat);
    courtMesh.receiveShadow = true;
    hallGroup.add(courtMesh);
    // 6 lush leafy palace trees framing Core Điện Thái Hòa flanks cleanly (masks hillside in Photo 6 parity shot!)
    const coreTrunks: THREE.BufferGeometry[] = [];
    const coreLeaves: THREE.BufferGeometry[] = [];
    for (const [tx, tz, sc, sd] of [
      [hcx + 2, hcz - 24, 1.45, 91],
      [hcx - 12, hcz - 25, 1.55, 92],
      [hcx - 2, hcz - 19, 1.60, 95],
      [hcx + 2, hcz + 24, 1.45, 93],
      [hcx - 12, hcz + 25, 1.55, 94],
      [hcx - 2, hcz + 19, 1.60, 96]
    ]) {
      addRoyalGardenTree(coreTrunks, coreLeaves, tx, hy, tz, sc, sd);
    }
    const coreLeafMat = ctx.materialLib?.getOrCreateStandard({
      map: ctx.pbr.leafAtlas,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.02
    }) ?? ctx.materials.darkWood;
    hallGroup.add(
      new THREE.Mesh(mergeNormalized(coreTrunks), ctx.materials.darkWood),
      new THREE.Mesh(mergeNormalized(coreLeaves), coreLeafMat)
    );
  }
  ctx.scene.add(hallGroup);

  // Palace Eave Lanterns (`HuePalaceLanterns` — mounted gracefully under outer veranda eaves, NEVER blocking nave!)
  const palGroup = new THREE.Group();
  palGroup.name = 'HuePalaceLanterns';
  const hexGeo = new THREE.CylinderGeometry(0.24, 0.20, 0.56, 6);
  const palaceLanternMat = ctx.materials.lanternCore ?? new THREE.MeshStandardMaterial({
    color: '#ffcf80',
    emissive: new THREE.Color('#ffaa44'),
    emissiveIntensity: 0.4,
    roughness: 0.45
  });
  const palInst = new THREE.InstancedMesh(hexGeo, palaceLanternMat, 10);
  const capParts: THREE.BufferGeometry[] = [
    new THREE.ConeGeometry(0.30, 0.16, 6).translate(0, 0.34, 0),
    new THREE.CylinderGeometry(0.24, 0.24, 0.07, 6).translate(0, -0.30, 0),
    new THREE.CylinderGeometry(0.03, 0.06, 0.30, 5).translate(0, -0.48, 0)
  ];
  const palCapInst = new THREE.InstancedMesh(
    mergeNormalized(capParts),
    ctx.huePack?.imperialCrimsonWoodMat ?? ctx.materials.crimsonLacquer,
    10
  );
  for (let i = 0; i < 10; i++) {
    const lz = hcz - 13.5 + i * 3.0;
    setInstanceMatrix(palInst, i, hcx + 12.6, hy + 5.15, lz, 0, 0, 0, 1, 1, 1);
    setInstanceMatrix(palCapInst, i, hcx + 12.6, hy + 5.15, lz, 0, 0, 0, 1, 1, 1);
  }
  palInst.instanceMatrix.needsUpdate = true;
  palCapInst.instanceMatrix.needsUpdate = true;
  palGroup.add(palInst, palCapInst);
  ctx.scene.add(palGroup);

  // 2. Plaza Sacred Lotus (`PlazaSacredLotus`) — Framed Octagonal Stone Basins + Heritage Lotus Column Galleries (`LotusColumnArcade`)
  const lotusGroup = new THREE.Group();
  lotusGroup.name = 'PlazaSacredLotus';
  const daiSenMat = new THREE.MeshStandardMaterial({
    color: '#d98a9e',
    emissive: new THREE.Color('#8f3b52'),
    emissiveIntensity: 0.08,
    roughness: 0.52,
    side: THREE.DoubleSide
  });
  daiSenMat.userData.noDedupe = true;
  const basinWaterMat = new THREE.MeshStandardMaterial({
    color: '#1b5a52',
    roughness: 0.14,
    metalness: 0.24
  });
  ctx.extraMaterials.push(daiSenMat, basinWaterMat);
  const stoneBasinParts: THREE.BufferGeometry[] = [];
  const waterDiskParts: THREE.BufferGeometry[] = [];
  const pedestalParts: THREE.BufferGeometry[] = [];
  const petalParts: THREE.BufferGeometry[] = [];
  const coreParts: THREE.BufferGeometry[] = [];
  for (const px of [-18.5, 18.5]) {
    const pz = 84.5;
    const py = Math.max(ctx.getHeight(px, pz), VIETNAM_WATER_LEVEL + 0.15);
    ctx.exclusionCircles.push({ x: px, z: pz, r: 4.5 });
    // Stepped octagonal granite plinth + carved basin rim wall + jade reflecting pool
    stoneBasinParts.push(new THREE.CylinderGeometry(3.15, 3.35, 0.34, 8).translate(px, py + 0.05, pz));
    const basinRim = new THREE.TorusGeometry(2.65, 0.24, 6, 8);
    basinRim.rotateX(Math.PI * 0.5);
    basinRim.rotateY(Math.PI / 8);
    basinRim.translate(px, py + 0.36, pz);
    stoneBasinParts.push(basinRim);
    const wDisk = new THREE.CircleGeometry(2.55, 8);
    wDisk.rotateX(-Math.PI * 0.5);
    wDisk.rotateY(Math.PI / 8);
    wDisk.translate(px, py + 0.42, pz);
    waterDiskParts.push(wDisk);

    addCylPart(pedestalParts, 0.95, 1.25, 0.58, 12, px, py + 0.52, pz);
    const flower = createForegroundLotusFlowerParts(px, py + 0.80, pz, 0.06, 5.4, 1.0, 0.0);
    for (const st of flower.stemParts) st.dispose();
    petalParts.push(...flower.petalParts);
    coreParts.push(...flower.coreParts);
  }
  lotusGroup.add(new THREE.Mesh(mergeNormalized(stoneBasinParts), ctx.materials.granite));
  lotusGroup.add(new THREE.Mesh(mergeNormalized(waterDiskParts), basinWaterMat));
  lotusGroup.add(new THREE.Mesh(mergeNormalized(pedestalParts), ctx.materials.whitePlaster));
  lotusGroup.add(new THREE.Mesh(mergeNormalized(petalParts), daiSenMat));
  lotusGroup.add(new THREE.Mesh(mergeNormalized(coreParts), ctx.materials.gold));
  ctx.scene.add(lotusGroup);

  const arcadeGroup = new THREE.Group();
  arcadeGroup.name = 'LotusColumnArcade';
  const arcadeCols = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.20, 3.6, 12), ctx.materials.crimsonLacquer, 8);
  const arcadeBases = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.36, 0.38, 12), ctx.materials.whitePlaster, 8);
  const arcStoneParts: THREE.BufferGeometry[] = [];
  const arcCrimsonParts: THREE.BufferGeometry[] = [];
  const arcGoldParts: THREE.BufferGeometry[] = [];
  const arcRoofParts: THREE.BufferGeometry[] = [];
  const arcLanternParts: THREE.BufferGeometry[] = [];

  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const side = sideIdx === 0 ? -1 : 1;
    const baseY = Math.max(
      ctx.getHeight(side * 14.8, 67.2),
      ctx.getHeight(side * 14.8, 72.8),
      ctx.getHeight(side * 13.4, 70.0),
      ctx.getHeight(side * 16.2, 70.0),
      VIETNAM_WATER_LEVEL + 0.15
    );
    ctx.exclusionCircles.push({ x: side * 14.8, z: 70.0, r: 5.5 });
    // Grounded granite gallery plinth + continuous timber beams + curved hipped terracotta roof + finials
    addBoxPart(arcStoneParts, 4.4, 0.64, 7.4, side * 14.8, baseY - 0.04, 70.0);
    for (const bx of [13.4, 16.2]) {
      addBoxPart(arcCrimsonParts, 0.22, 0.26, 6.0, side * bx, baseY + 3.92, 70.0);
      addBoxPart(arcGoldParts, 0.26, 0.07, 5.8, side * bx, baseY + 3.80, 70.0);
    }
    for (const bz of [67.2, 72.8]) {
      addBoxPart(arcCrimsonParts, 3.2, 0.26, 0.22, side * 14.8, baseY + 3.92, bz);
    }
    const galRoof = createHueImperialHipRoofGeometry(4.9, 8.2, 0.55, 4.4, 1.35, 0.28, 7, 5, false);
    galRoof.translate(side * 14.8, baseY + 4.02, 70.0);
    arcRoofParts.push(galRoof);
    const galFinials = createRoofFinialSetParts(side * 14.8, baseY + 5.37, 70.0, 4.2, Math.PI * 0.5, 0.52, false);
    arcRoofParts.push(...galFinials.mainParts);
    arcGoldParts.push(...galFinials.goldParts);
    // Scholar bench & 2 hanging silk lanterns under each roofed gallery
    addBoxPart(arcStoneParts, 0.58, 0.44, 2.6, side * 15.2, baseY + 0.50, 70.0);
    for (const lz of [68.4, 71.6]) {
      const lOrb = new THREE.SphereGeometry(0.22, 8, 6);
      lOrb.scale(1.0, 1.25, 1.0);
      lOrb.translate(side * 13.8, baseY + 3.45, lz);
      arcLanternParts.push(lOrb);
    }
    for (let k = 0; k < 4; k++) {
      const instIdx = sideIdx * 4 + k;
      const ax = side * (13.4 + (k % 2) * 2.8);
      const az = 67.2 + Math.floor(k / 2) * 5.6;
      setInstanceMatrix(arcadeBases, instIdx, ax, baseY + 0.44, az, 0, 0, 0, 1, 1, 1);
      setInstanceMatrix(arcadeCols, instIdx, ax, baseY + 2.22, az, 0, 0, 0, 1, 1, 1);
    }
  }
  arcadeCols.instanceMatrix.needsUpdate = true;
  arcadeBases.instanceMatrix.needsUpdate = true;
  arcadeCols.computeBoundingBox();
  arcadeBases.computeBoundingBox();
  arcadeGroup.add(
    arcadeCols,
    arcadeBases,
    new THREE.Mesh(mergeNormalized(arcStoneParts), ctx.materials.granite),
    new THREE.Mesh(mergeNormalized(arcCrimsonParts), ctx.materials.crimsonLacquer),
    new THREE.Mesh(mergeNormalized(arcGoldParts), ctx.materials.gold),
    new THREE.Mesh(mergeNormalized(arcRoofParts), ctx.materials.terracottaRoof),
    new THREE.Mesh(mergeNormalized(arcLanternParts), palaceLanternMat)
  );
  ctx.scene.add(arcadeGroup);

  return { palaceLanternMat, daiSenMat };
}


export // ---------------------------------------------------------------------------
// Spec 04: Northern Banyan Village Night (-85, 95)
// ---------------------------------------------------------------------------

function buildNorthernBanyanVillage(ctx: VietnamBuilderContext): THREE.MeshStandardMaterial {
  const cx = -85;
  const cz = 95;
  const by = ctx.getHeight(cx, cz);
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 24 });

  const villageGroup = new THREE.Group();
  villageGroup.name = 'LangCoBanyanVillage';

  // 1. Realistic Ancient Village Banyans (*Cây Đa Cổ Thụ Làng Cổ*) with gnarled fluted buttress trunks,
  //    sinuous surface roots, sweeping curved boughs, anchored pillar prop roots & dangling aerial root curtains,
  //    lush multi-tone 3D dome canopies, plus mossy brick Miếu Thổ Địa shrine & stone bench under the shade!
  const heroGroup = new THREE.Group();
  heroGroup.name = 'LangCoBanyanHero';
  const trunkParts: THREE.BufferGeometry[] = [];
  const banyanCanopyParts: THREE.BufferGeometry[] = [];
  const rand = mulberry32(40404);
  const treeAnchors: Array<[number, number, number]> = [
    [cx, cz - 14, 1.12],
    [cx - 18, cz + 14, 0.92],
    [cx + 18, cz + 14, 0.92]
  ];
  const canopyCenters: Array<[number, number, number, number]> = [];

  for (let ti = 0; ti < treeAnchors.length; ti++) {
    const [tx, tz, sc] = treeAnchors[ti];
    const ty = ctx.getHeight(tx, tz);
    const banyan = createRealisticAncientBanyanParts(tx, ty, tz, sc, 40404 + ti * 131, {
      boughCount: ti === 0 ? 6 : 5,
      propRootCount: ti === 0 ? 7 : 5,
      danglingRootCount: ti === 0 ? 18 : 12,
      canopyDensity: 0.85,
      getHeight: ctx.getHeight
    });
    trunkParts.push(...banyan.barkParts);
    banyanCanopyParts.push(...banyan.canopyParts);
    canopyCenters.push(...banyan.canopyCenters);
  }
  const barkMesh = new THREE.Mesh(mergeNormalized(trunkParts), ctx.materials.bark);
  barkMesh.castShadow = true;
  barkMesh.receiveShadow = true;
  heroGroup.add(barkMesh);

  const banyanDomeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    normalMap: ctx.pbr.bark?.normalMap ?? ctx.pbr.granite.normalMap,
    roughness: 0.8
  });
  ctx.extraMaterials.push(banyanDomeMat);
  const banyanDomeMesh = new THREE.Mesh(mergeNormalized(banyanCanopyParts), banyanDomeMat);
  banyanDomeMesh.name = 'LangCoBanyanLushCanopy';
  banyanDomeMesh.castShadow = true;
  banyanDomeMesh.receiveShadow = true;
  heroGroup.add(banyanDomeMesh);

  // Mossy ancient brick Miếu Thổ Địa shrine (with recessed altar niche, golden bát hương incense bowl & prayer sash)
  // & weathered stone village bench nestled at the central Banyan root base
  const shX = cx + 2.8;
  const shZ = cz - 11.4;
  const shY = ctx.getHeight(shX, shZ);
  const shrineParts: THREE.BufferGeometry[] = [];
  addBoxPart(shrineParts, 1.6, 0.55, 1.4, shX, shY + 0.27, shZ);
  addBoxPart(shrineParts, 1.15, 1.25, 1.0, shX, shY + 1.15, shZ);
  // Village stone resting bench under the ancient banyan canopy + stone stepping path leading to Miếu Thổ Địa
  const benchY = ctx.getHeight(cx - 3.4, cz - 11.2);
  addBoxPart(shrineParts, 2.6, 0.16, 0.65, cx - 3.4, benchY + 0.48, cz - 11.2, 0.22);
  addBoxPart(shrineParts, 0.26, 0.48, 0.55, cx - 4.3, ctx.getHeight(cx - 4.3, cz - 11.0) + 0.24, cz - 11.0, 0.22);
  addBoxPart(shrineParts, 0.26, 0.48, 0.55, cx - 2.5, ctx.getHeight(cx - 2.5, cz - 11.4) + 0.24, cz - 11.4, 0.22);
  for (let sp = 0; sp < 5; sp++) {
    const sx = shX - 0.15 * sp;
    const sz = shZ + 1.15 + sp * 0.72;
    addBoxPart(shrineParts, 0.62, 0.08, 0.44, sx, ctx.getHeight(sx, sz) + 0.04, sz, sp * 0.08);
  }
  // Micro-vignette on stone bench (*Quán Nước Chè Xanh Dưới Gốc Đa*): celadon teapot, 3 tea cups & roof ridge *kìm nóc* scrolls
  shrineParts.push(
    new THREE.CylinderGeometry(0.08, 0.10, 0.14, 7).translate(cx - 3.1, benchY + 0.63, cz - 11.2),
    new THREE.CylinderGeometry(0.035, 0.025, 0.06, 6).translate(cx - 3.35, benchY + 0.59, cz - 11.15),
    new THREE.CylinderGeometry(0.035, 0.025, 0.06, 6).translate(cx - 3.48, benchY + 0.59, cz - 11.24),
    new THREE.CylinderGeometry(0.035, 0.025, 0.06, 6).translate(cx - 3.32, benchY + 0.59, cz - 11.30),
    new THREE.TorusGeometry(0.11, 0.03, 4, 8, Math.PI * 1.3).translate(shX - 0.54, shY + 2.56, shZ),
    new THREE.TorusGeometry(0.11, 0.03, 4, 8, Math.PI * 1.3).translate(shX + 0.54, shY + 2.56, shZ)
  );
  heroGroup.add(new THREE.Mesh(mergeNormalized(shrineParts), ctx.materials.stone));
  const shrineRoof = createVietnameseCurvedRoofGeometry(2.05, 1.75, 1.15, 0.45, 0.78, 0.22);
  shrineRoof.translate(shX, shY + 1.78, shZ);
  heroGroup.add(new THREE.Mesh(shrineRoof, ctx.materials.terracottaRoof));
  heroGroup.add(
    new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.14).translate(shX, shY + 1.02, shZ + 0.48), ctx.materials.darkVoid),
    new THREE.Mesh(
      mergeNormalized([
        new THREE.CylinderGeometry(0.14, 0.11, 0.16, 8).translate(shX, shY + 0.72, shZ + 0.56),
        new THREE.CylinderGeometry(0.20, 0.20, 0.04, 8).translate(shX + 0.22, shY + 0.66, shZ + 0.56),
        // Miniature golden horizontal *hoành phi* plaque above shrine niche + 2 flanking golden lotus vases + conical nón lá & bamboo điếu cày on bench
        new THREE.BoxGeometry(0.58, 0.15, 0.06).translate(shX, shY + 1.52, shZ + 0.52),
        new THREE.CylinderGeometry(0.05, 0.065, 0.22, 6).translate(shX - 0.34, shY + 0.75, shZ + 0.56),
        new THREE.CylinderGeometry(0.05, 0.065, 0.22, 6).translate(shX + 0.34, shY + 0.75, shZ + 0.56),
        new THREE.ConeGeometry(0.24, 0.16, 8).translate(cx - 3.9, benchY + 0.64, cz - 11.15),
        new THREE.CylinderGeometry(0.025, 0.03, 0.62, 5).rotateZ(0.38).translate(cx - 2.65, benchY + 0.68, cz - 11.25)
      ]),
      ctx.materials.gold
    ),
    new THREE.Mesh(
      mergeNormalized([
        new THREE.CylinderGeometry(0.014, 0.014, 0.28, 4).translate(shX - 0.04, shY + 0.88, shZ + 0.56),
        new THREE.CylinderGeometry(0.014, 0.014, 0.28, 4).translate(shX, shY + 0.88, shZ + 0.56),
        new THREE.CylinderGeometry(0.014, 0.014, 0.28, 4).translate(shX + 0.04, shY + 0.88, shZ + 0.56),
        // Ceremonial red silk prayer ribbon tied around the ancient central Banyan trunk + 4 hanging red wooden prayer plaques (*thẻ gỗ cầu an*)
        new THREE.TorusGeometry(1.18, 0.075, 5, 14).rotateX(Math.PI * 0.5).translate(cx, by + 2.25, cz - 14),
        new THREE.BoxGeometry(0.14, 0.36, 0.03).translate(cx - 2.2, by + 3.45, cz - 11.8),
        new THREE.BoxGeometry(0.14, 0.36, 0.03).translate(cx + 2.4, by + 3.55, cz - 12.1),
        new THREE.BoxGeometry(0.14, 0.36, 0.03).translate(cx - 1.6, by + 3.65, cz - 15.8),
        new THREE.BoxGeometry(0.14, 0.36, 0.03).translate(cx + 1.9, by + 3.40, cz - 15.6)
      ]),
      ctx.materials.crimsonLacquer
    ),
    // Bamboo carrying pole with pair of woven market baskets (*đòn gánh đôi quang gánh tre*) beside the banyan stone bench
    new THREE.Mesh(
      mergeNormalized([
        new THREE.CylinderGeometry(0.025, 0.025, 1.85, 5).rotateZ(Math.PI * 0.48).translate(cx - 4.85, benchY + 0.54, cz - 11.2),
        new THREE.CylinderGeometry(0.32, 0.22, 0.24, 7).translate(cx - 5.55, benchY + 0.14, cz - 11.2),
        new THREE.CylinderGeometry(0.32, 0.22, 0.24, 7).translate(cx - 4.15, benchY + 0.14, cz - 11.2)
      ]),
      ctx.materials.darkWood
    )
  );

  const leafGeo = new THREE.PlaneGeometry(1.15, 1.15);
  const leafMat = new THREE.MeshStandardMaterial({
    color: '#2f5a2a',
    map: ctx.pbr.leafAtlas,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.68
  });
  ctx.extraMaterials.push(leafMat);
  const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, 900);
  for (let i = 0; i < 900; i++) {
    const cc = canopyCenters[i % canopyCenters.length];
    const u = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const rad = cc[3] * (0.55 + 0.50 * Math.pow(rand(), 0.4));
    setInstanceMatrix(
      leafInst,
      i,
      cc[0] + rad * Math.sin(phi) * Math.cos(u),
      cc[1] + rad * Math.cos(phi) * 0.46,
      cc[2] + rad * Math.sin(phi) * Math.sin(u),
      (rand() - 0.5) * 1.4,
      rand() * Math.PI * 2,
      (rand() - 0.5) * 1.4,
      1,
      1,
      1
    );
  }
  leafInst.instanceMatrix.needsUpdate = true;
  heroGroup.add(leafInst);
  ctx.scene.add(heroGroup);

  // 2. Laterite (đá ong tổ ong) Walls & Hollow Village Well (`LangCoLateriteWalls`)
  const wallGroup = new THREE.Group();
  wallGroup.name = 'LangCoLateriteWalls';
  const latParts: THREE.BufferGeometry[] = [];
  for (const sx of [-12.5, 12.5]) {
    addBoxPart(latParts, 0.45, 1.85, 18.0, cx + sx, ctx.getHeight(cx + sx, cz) + 0.9, cz);
  }
  // Hollow Giếng làng round laterite well wall with recessed dark water inside
  const wx = cx + 6.5;
  const wz = cz - 2.0;
  const wy = ctx.getHeight(wx, wz);
  const wellRingShape = new THREE.Shape();
  wellRingShape.absarc(0, 0, 1.24, 0, Math.PI * 2, false);
  const wellHole = new THREE.Path();
  wellHole.absarc(0, 0, 0.92, 0, Math.PI * 2, true);
  wellRingShape.holes.push(wellHole);
  const wellWallGeo = new THREE.ExtrudeGeometry(wellRingShape, { depth: 0.72, bevelEnabled: false, curveSegments: 16 });
  wellWallGeo.rotateX(-Math.PI * 0.5);
  wellWallGeo.translate(wx, wy, wz);
  latParts.push(wellWallGeo);
  const wellWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.92, 16).rotateX(-Math.PI * 0.5),
    ctx.materials.darkVoid
  );
  wellWater.position.set(wx, wy + 0.16, wz);
  wallGroup.add(wellWater);

  const lateriteMat = ctx.materials.lateriteHoneycomb ?? ctx.materials.stone;
  wallGroup.add(new THREE.Mesh(applyWorldBoxUV(mergeNormalized(latParts), 2.2), lateriteMat));
  ctx.scene.add(wallGroup);

  // 3. Folk Village Gate & 3 Traditional Laterite Houses (`LangCoVillageGate`)
  const gateGroup = new THREE.Group();
  gateGroup.name = 'LangCoVillageGate';
  const gateBodyParts: THREE.BufferGeometry[] = [];
  const houseRoofParts: THREE.BufferGeometry[] = [];
  const warmWinParts: THREE.BufferGeometry[] = [];

  // Authentic Đường Lâm Village Gate (*Cổng Làng Cổ Mông Phụ*): arched laterite piers, 2-tier curved tiled roof,
  // flanking stone trụ biểu bollards with lotus finials, twin hanging lanterns & inscribed village plaque
  for (const side of [-1.75, 1.75]) {
    addBoxPart(gateBodyParts, 1.05, 3.65, 1.05, cx + side, by + 1.82, cz + 8);
    addBoxPart(gateBodyParts, 1.25, 0.36, 1.25, cx + side, by + 0.18, cz + 8);
    // Flanking stone guard bollards (*trụ biểu*) with lotus finials
    addBoxPart(gateBodyParts, 0.56, 2.35, 0.56, cx + side * 2.05, by + 1.18, cz + 8.35);
    const finial = new THREE.ConeGeometry(0.28, 0.46, 4);
    finial.rotateY(Math.PI * 0.25);
    finial.translate(cx + side * 2.05, by + 2.58, cz + 8.35);
    gateBodyParts.push(finial);
    // Hanging glowing village gate lantern
    const lantern = new THREE.CylinderGeometry(0.18, 0.18, 0.42, 6);
    lantern.translate(cx + side * 0.88, by + 2.68, cz + 8.48);
    warmWinParts.push(lantern);
  }
  addBoxPart(gateBodyParts, 4.55, 0.78, 1.08, cx, by + 3.42, cz + 8);
  const gRoofLower = createVietnameseCurvedRoofGeometry(6.1, 2.9, 3.4, 0.7, 1.45, 0.36, 5, 4);
  gRoofLower.translate(cx, by + 3.72, cz + 8);
  houseRoofParts.push(gRoofLower);
  addBoxPart(gateBodyParts, 2.55, 0.75, 1.25, cx, by + 5.15, cz + 8);
  const gRoofUpper = createVietnameseCurvedRoofGeometry(3.8, 2.1, 1.9, 0.5, 1.05, 0.28, 4, 3);
  gRoofUpper.translate(cx, by + 5.45, cz + 8);
  houseRoofParts.push(gRoofUpper);

  const villageGatePlaque = createSignagePlaqueMesh(
    {
      text: 'MÔNG PHỤ CỔ THÔN',
      style: 'stone',
      bgColor: '#5c3c2a',
      textColor: '#f3d98b',
      borderColor: '#c48d46',
      width: 2.35,
      height: 0.52,
      depth: 0.10
    },
    ctx
  );
  villageGatePlaque.position.set(cx, by + 3.48, cz + 8.58);
  gateGroup.add(villageGatePlaque);

  // Ancient Village Well (*Giếng Làng Cổ*) beside the village gate at (cx + 5.2, cz + 6.4)
  const wellX = cx + 5.2;
  const wellZ = cz + 6.4;
  const wellY = ctx.getHeight(wellX, wellZ);
  const wellApron = new THREE.CylinderGeometry(2.35, 2.55, 0.24, 10);
  wellApron.translate(wellX, wellY + 0.12, wellZ);
  const wellCurb = new THREE.CylinderGeometry(1.22, 1.32, 0.86, 10, 1, true);
  wellCurb.translate(wellX, wellY + 0.65, wellZ);
  const wellRim = new THREE.TorusGeometry(1.22, 0.14, 5, 10);
  wellRim.rotateX(Math.PI * 0.5);
  wellRim.translate(wellX, wellY + 1.06, wellZ);
  gateBodyParts.push(wellApron, wellCurb, wellRim);

  // FIX HV03-4: Upgrade 3 Core LangCoVillageGate ancient laterite houses with recessed 3-bay timber verandas, 4 wooden porch columns & wooden cửa bức bàn panels!
  const porchWoodParts: THREE.BufferGeometry[] = [];
  // Village well timber winch frame & hanging bucket
  for (const wxOff of [-1.25, 1.25]) {
    const wPost = new THREE.CylinderGeometry(0.08, 0.10, 2.35, 5);
    wPost.translate(wellX + wxOff, wellY + 1.35, wellZ);
    porchWoodParts.push(wPost);
  }
  const wBar = new THREE.CylinderGeometry(0.065, 0.065, 2.7, 5);
  wBar.rotateZ(Math.PI * 0.5);
  wBar.translate(wellX, wellY + 2.38, wellZ);
  const wBucket = new THREE.CylinderGeometry(0.18, 0.14, 0.34, 6);
  wBucket.translate(wellX + 0.25, wellY + 1.55, wellZ);
  porchWoodParts.push(wBar, wBucket);
  for (const [hx, hz, ry] of [[cx - 9.5, cz - 7, 0.35], [cx + 9.5, cz - 8, -0.35], [cx - 11.5, cz + 4, 1.2]] as Array<[number, number, number]>) {
    const hgy = ctx.getHeight(hx, hz);
    const body = new THREE.BoxGeometry(6.4, 2.8, 3.2);
    body.translate(0, 1.4, -0.5);
    body.rotateY(ry);
    body.translate(hx, hgy, hz);
    gateBodyParts.push(body);
    for (const vx of [-2.8, -0.95, 0.95, 2.8]) {
      const pCol = new THREE.CylinderGeometry(0.09, 0.11, 2.75, 6);
      pCol.translate(vx, 1.38, 1.85);
      pCol.rotateY(ry);
      pCol.translate(hx, hgy, hz);
      porchWoodParts.push(pCol);
    }
    const hRoof = createGableRoofGeometry(7.2, 4.9, 1.85, 0.14, 'x');
    hRoof.rotateY(ry);
    hRoof.translate(hx, hgy + 2.8, hz);
    houseRoofParts.push(hRoof);
    for (const dx of [-1.85, 0, 1.85]) {
      const shutter = new THREE.BoxGeometry(1.42, 1.85, 0.10);
      shutter.translate(dx, 1.0, 1.12);
      shutter.rotateY(ry);
      shutter.translate(hx, hgy, hz);
      porchWoodParts.push(shutter);
    }
    const win = new THREE.BoxGeometry(0.85, 0.65, 0.10);
    win.translate(0, 1.45, 1.18);
    win.rotateY(ry);
    win.translate(hx, hgy, hz);
    warmWinParts.push(win);
  }
  gateGroup.add(new THREE.Mesh(mergeNormalized(porchWoodParts), ctx.materials.darkWood));

  gateGroup.add(new THREE.Mesh(applyWorldBoxUV(mergeNormalized(gateBodyParts), 2.2), lateriteMat));
  gateGroup.add(new THREE.Mesh(mergeNormalized(houseRoofParts), ctx.materials.terracottaRoof));
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: '#ff9a4a',
    emissive: new THREE.Color('#ff6a2b'),
    emissiveIntensity: 0.45
  });
  warmGlowMat.userData.noDedupe = true;
  ctx.extraMaterials.push(warmGlowMat);
  gateGroup.add(new THREE.Mesh(mergeNormalized(warmWinParts), warmGlowMat));
  ctx.scene.add(gateGroup);
  ctx.scene.add(villageGroup);
  return warmGlowMat;
}
