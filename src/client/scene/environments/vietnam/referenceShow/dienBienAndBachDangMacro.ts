import * as THREE from 'three';
import { applyVietnamPhotoTexture } from '../../../textures/vietnamPhotoPbrTextures';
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



export function buildDienBienHighlandCitadelMacro(
  ctx: VietnamBuilderContext
): { group: THREE.Group; flareMat: THREE.MeshStandardMaterial } {
  // --- M14: DienBienHighlandCitadelMacro (-820, -520) ---
  const dbx = -820;
  const dbz = -520;
  ctx.exclusionCircles.push({ x: dbx, z: dbz + 35, r: 148 });
  const dbGroup = new THREE.Group();
  dbGroup.name = 'DienBienHighlandCitadelMacro';
  const rand = mulberry32(14014);

  const cragParts: THREE.BufferGeometry[] = [];
  const timberParts: THREE.BufferGeometry[] = [];
  const stoneParts: THREE.BufferGeometry[] = [];
  const metalParts: THREE.BufferGeometry[] = [];
  const tankParts: THREE.BufferGeometry[] = [];
  const craterParts: THREE.BufferGeometry[] = [];
  // FIX HV10-5 & HV10-1: Grounded, broad-based craggy Northwest highland ridge mountains (replacing perched dark blobby cones!)
  for (let i = 0; i < 14; i++) {
    const a = Math.PI + (i / 13) * Math.PI;
    const rad = 105 + (i % 3) * 28;
    const gx = dbx + Math.cos(a) * rad * 1.25;
    const gz = dbz - 20 + Math.sin(a) * rad * 0.82;
    const h = 44 + (i % 4) * 16;
    const baseRad = 32 + (i % 3) * 6;
    const rock = new THREE.CylinderGeometry(baseRad * 0.18, baseRad * 1.15, h, 9, 5);
    const rp = rock.attributes.position;
    for (let vi = 0; vi < rp.count; vi++) {
      const vx = rp.getX(vi);
      const ry = rp.getY(vi);
      const vz = rp.getZ(vi);
      const tH = clamp01((ry + h * 0.5) / h);
      const ang = Math.atan2(vz, vx);
      const ridgeCrest = 0.84 + 0.24 * Math.sin(ang * 3.0 + i * 1.7) + 0.12 * Math.cos(ang * 5.0 - i);
      const strata = 1.0 + 0.08 * Math.sin(tH * Math.PI * 5.0 + i);
      rp.setXYZ(vi, vx * ridgeCrest * strata, ry + h * 0.5, vz * ridgeCrest * strata);
    }
    rock.computeVertexNormals();
    // Deeply sink base (-10m) into sloping hillside so crags are 100% grounded
    rock.translate(gx, ctx.getHeight(gx, gz) - 10.0, gz);
    cragParts.push(rock);
  }
  // Curved fortified earthen hillside crest parapet wall with embrasures replacing ahistorical solid box (HV10-1!)
  for (let seg = 0; seg < 10; seg++) {
    const sa = -0.85 + (seg / 9) * 1.7;
    const rx = dbx + Math.sin(sa) * 38.0;
    const rz = dbz - 26.0 + Math.cos(sa) * 16.0;
    const ry = ctx.getHeight(rx, rz);
    addBoxPart(stoneParts, 7.6, 2.4, 1.35, rx, ry + 1.15, rz, -sa * 0.65);
    addBoxPart(stoneParts, 2.2, 0.85, 1.45, rx, ry + 2.65, rz, -sa * 0.65);
  }
  // FIX DBP-03 & HV10-4: Authentic A1/D1 timber command bunkers with recessed firing embrasures + flanking earth/sandbag revetment berms hugging Hầm De Castries!
  const hillY = ctx.getHeight(dbx, dbz + 20);
  const bunkerSlitParts: THREE.BufferGeometry[] = [];
  for (const [bx, bz] of [[-24, 6], [24, 6], [-12, 24], [12, 24]]) {
    const by = ctx.getHeight(dbx + bx, dbz + bz);
    addBoxPart(timberParts, 6.2, 3.5, 4.2, dbx + bx, by + 0.25, dbz + bz);
    addBoxPart(timberParts, 6.8, 0.55, 4.8, dbx + bx, by + 2.25, dbz + bz);
    // Dark recessed firing embrasure slit & doorway on each timber bunker
    addBoxPart(bunkerSlitParts, 2.6, 0.42, 0.22, dbx + bx, by + 1.48, dbz + bz + 2.08);
    addBoxPart(bunkerSlitParts, 1.15, 1.65, 0.22, dbx + bx, by + 0.82, dbz + bz - 2.08);
  }
  dbGroup.add(new THREE.Mesh(mergeNormalized(bunkerSlitParts), ctx.materials.darkVoid));

  // FIX DBP-02 & HV10-4: Authentic 20m-Long Low-Slung Sunken Corrugated Rusted-Steel Hầm De Castries with Flanking Protective Earth/Sandbag Berms
  const bunkerX = dbx - 6;
  const bunkerZ = dbz - 2;
  const bunkerY = ctx.getHeight(bunkerX, bunkerZ);
  for (const side of [-1, 1]) {
    addBoxPart(craterParts, 2.6, 2.1, 19.6, bunkerX + side * 4.55, bunkerY + 0.85, bunkerZ);
  }
  const archVault = new THREE.CylinderGeometry(3.85, 3.85, 20.0, 14, 1, false, 0, Math.PI);
  archVault.rotateZ(Math.PI * 0.5);
  archVault.rotateY(Math.PI * 0.5);
  archVault.translate(bunkerX, bunkerY - 1.15, bunkerZ);
  metalParts.push(archVault);
  // 22 external corrugated steel arch ribs along the 20m bunker vault
  for (let rb = 0; rb < 22; rb++) {
    const rz = bunkerZ - 9.6 + (rb / 21) * 19.2;
    const rib = new THREE.TorusGeometry(3.92, 0.085, 4, 12, Math.PI);
    rib.translate(bunkerX, bunkerY - 1.15, rz);
    metalParts.push(rib);
  }
  // Wave 18 Real-Photo Upgrade (Hầm Đờ Cát): 3 steel ventilation chimney pipes + 4 timber anti-shell roof-crib logs atop corrugated vault + duckboard trench planks
  for (const vz of [-6.0, 0.0, 6.0]) {
    addCylPart(metalParts, 0.16, 0.18, 1.35, 6, bunkerX + 1.35, bunkerY + 2.85, bunkerZ + vz);
    addConePart(metalParts, 0.28, 0.20, 6, bunkerX + 1.35, bunkerY + 3.58, bunkerZ + vz);
  }
  for (let lg = 0; lg < 4; lg++) {
    const lz = bunkerZ - 7.2 + lg * 4.8;
    addCylPart(timberParts, 0.14, 0.15, 3.4, 5, bunkerX - 1.65, bunkerY + 2.55, lz, Math.PI * 0.5, 0);
  }
  for (let dp = 0; dp < 6; dp++) {
    addBoxPart(timberParts, 2.2, 0.08, 0.36, bunkerX, bunkerY + 0.06, bunkerZ + 10.2 + dp * 0.58);
  }
  // Coiled barbed-wire entanglement loops flanking the bunker trench approach
  for (let bw = 0; bw < 10; bw++) {
    const wireLoop = new THREE.TorusGeometry(0.45, 0.03, 4, 8);
    wireLoop.rotateY(0.35);
    wireLoop.translate(bunkerX - 4.5 + bw * 0.95, bunkerY + 0.45, bunkerZ + 11.4);
    metalParts.push(wireLoop);
  }
  // Timber trench revetment doorway at +Z and -Z ends of the 20m bunker
  for (const side of [-1, 1]) {
    addBoxPart(timberParts, 1.45, 2.5, 0.45, bunkerX + side * 2.15, bunkerY + 1.15, bunkerZ + 10.05);
    addBoxPart(timberParts, 1.45, 2.5, 0.45, bunkerX + side * 2.15, bunkerY + 1.15, bunkerZ - 10.05);
  }
  addBoxPart(timberParts, 0.4, 2.4, 3.2, bunkerX - 1.5, bunkerY + 1.1, bunkerZ + 11.6);
  addBoxPart(timberParts, 0.4, 2.4, 3.2, bunkerX + 1.5, bunkerY + 1.1, bunkerZ + 11.6);
  // EXPANSION (ref 117_dien_bien_phu_ham_de_castries_ben_trong.jpg):
  // Walk-in Hầm Chỉ Huy De Castries interior floor deck, 4 compartment bulkheads with central passage, Mường Thanh campaign operations table, field radio sets & entrance relief stele wall
  addBoxPart(stoneParts, 6.8, 0.24, 19.2, bunkerX, bunkerY + 0.12, bunkerZ);
  for (const pzOff of [-4.8, 0.0, 4.8]) {
    addBoxPart(timberParts, 2.2, 2.15, 0.22, bunkerX - 2.1, bunkerY + 1.18, bunkerZ + pzOff);
    addBoxPart(timberParts, 2.2, 2.15, 0.22, bunkerX + 2.1, bunkerY + 1.18, bunkerZ + pzOff);
  }
  // Central Mường Thanh strategic campaign map table + 6 steel folding chairs + field radio & filing cabinets
  addBoxPart(timberParts, 1.85, 0.82, 3.4, bunkerX - 1.65, bunkerY + 0.52, bunkerZ - 2.4);
  for (const czOff of [-3.5, -2.4, -1.3]) {
    addBoxPart(metalParts, 0.48, 0.55, 0.48, bunkerX - 0.45, bunkerY + 0.38, bunkerZ + czOff);
    addBoxPart(metalParts, 0.48, 0.55, 0.48, bunkerX - 2.85, bunkerY + 0.38, bunkerZ + czOff);
  }
  addBoxPart(metalParts, 0.95, 1.35, 1.65, bunkerX + 2.25, bunkerY + 0.8, bunkerZ + 2.4); // radio & cipher transmitter rack
  addBoxPart(metalParts, 0.85, 1.45, 1.25, bunkerX + 2.25, bunkerY + 0.85, bunkerZ - 2.4); // steel operations filing cabinet
  // Monumental terracotta-stone Victory Relief Wall & Historical Stele beside the trench entrance (`HV-NEW-MB-10` - ref 117)
  addBoxPart(stoneParts, 5.4, 2.85, 0.65, bunkerX + 5.2, bunkerY + 1.42, bunkerZ + 11.2);
  timberParts.push(...createBasReliefPanelParts(bunkerX + 5.2, bunkerY + 1.55, bunkerZ + 11.58, 4.6, 1.95, 0, 'lich_su'));
  tagMotifIds(dbGroup, [
    'HV-I04', 'HV-NEW-MB-09', 'HV-NEW-MB-10', 'HV-NEW-MN-12'
  ]);

  // FIX DBP-01: Sculpted Tượng Đài Chiến Thắng Điện Biên Phủ seated on solid 6.8m granite/earth D1 hilltop retaining pedestal (ZERO 6.2m air gap!)
  const monX = dbx - 24;
  const monZ = dbz - 14;
  const monY = ctx.getHeight(monX, monZ) + 6.2;
  const bronzeStatueParts: THREE.BufferGeometry[] = [];
  addBoxPart(stoneParts, 12.0, 6.8, 12.0, monX, monY - 3.4, monZ);
  addBoxPart(stoneParts, 7.2, 1.4, 7.2, monX, monY + 0.7, monZ);
  addBoxPart(stoneParts, 5.4, 1.4, 5.4, monX, monY + 2.1, monZ);
  addBoxPart(stoneParts, 3.8, 1.6, 3.8, monX, monY + 3.6, monZ);
  // Wave 18 Real-Photo Upgrade (Tượng Đài Chiến Thắng Đồi D1): Ceremonial front granite steps, balustrades & 3 bronze pedestal bas-relief frieze plaques
  for (let st = 0; st < 6; st++) {
    addBoxPart(stoneParts, 4.6, 0.46, 0.85, monX, monY - 5.9 + st * 0.98, monZ + 9.2 - st * 0.62);
  }
  for (const bSide of [-1, 1]) {
    addBoxPart(stoneParts, 0.48, 3.8, 4.4, monX + bSide * 2.55, monY - 3.6, monZ + 7.6);
  }
  addBoxPart(bronzeStatueParts, 4.2, 0.95, 0.14, monX, monY + 2.1, monZ + 2.74);
  addBoxPart(bronzeStatueParts, 0.14, 0.95, 4.2, monX - 2.74, monY + 2.1, monZ);
  addBoxPart(bronzeStatueParts, 0.14, 0.95, 4.2, monX + 2.74, monY + 2.1, monZ);
  const soldierSpecs: Array<[number, number, number, number, boolean]> = [
    [0.0, 0.0, 4.4, 0.0, false],
    [-1.05, 0.42, 4.0, -0.35, false],
    [1.05, 0.42, 3.9, 0.35, true]
  ];
  for (const [sx, sz, sh, syaw, hasChild] of soldierSpecs) {
    const baseY0 = monY + 4.4;
    // Twin striding trouser legs
    for (const ls of [-0.22, 0.22]) {
      addCylPart(bronzeStatueParts, 0.14, 0.17, sh * 0.46, 6, monX + sx + ls, baseY0 + sh * 0.23, monZ + sz + ls * 0.35, ls * 0.22, 0);
    }
    // Belted quilted tunic torso & broad shoulders
    addCylPart(bronzeStatueParts, 0.38, 0.30, sh * 0.36, 7, monX + sx, baseY0 + sh * 0.62, monZ + sz);
    addBoxPart(bronzeStatueParts, 0.92, 0.28, 0.42, monX + sx, baseY0 + sh * 0.76, monZ + sz, syaw);
    // Head + iconic pith helmet (*mũ cối*)
    const head = new THREE.SphereGeometry(0.24, 7, 5);
    head.translate(monX + sx, baseY0 + sh * 0.89, monZ + sz);
    const pith = new THREE.SphereGeometry(0.30, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.55);
    pith.scale(1.1, 0.75, 1.15);
    pith.translate(monX + sx, baseY0 + sh * 0.93, monZ + sz);
    bronzeStatueParts.push(head, pith);
    // Raised victorious right arm + balancing left arm (and rifle / SMG on center & left soldiers!)
    addCylPart(bronzeStatueParts, 0.09, 0.11, sh * 0.34, 5, monX + sx + 0.42, baseY0 + sh * 0.92, monZ + sz + 0.15, 0.18, -0.35);
    addCylPart(bronzeStatueParts, 0.085, 0.105, sh * 0.30, 5, monX + sx - 0.38, baseY0 + sh * 0.82, monZ + sz + 0.12, -0.15, 0.42);
    if (!hasChild) {
      // Sculpted bronze rifle / submachine gun held aloft
      addBoxPart(bronzeStatueParts, 0.10, 1.35, 0.14, monX + sx + 0.56, baseY0 + sh * 1.12, monZ + sz + 0.20, syaw, 0.15, -0.28);
      addBoxPart(bronzeStatueParts, 0.08, 0.32, 0.22, monX + sx + 0.50, baseY0 + sh * 0.96, monZ + sz + 0.28, syaw, 0.15, -0.28);
    }
    if (hasChild) {
      // Thai child seated high on right soldier's shoulder holding Northwest Ban flowers (*bó hoa ban*)
      addCylPart(bronzeStatueParts, 0.16, 0.19, 1.15, 6, monX + sx + 0.32, baseY0 + sh * 1.02, monZ + sz - 0.08);
      const cHead = new THREE.SphereGeometry(0.18, 6, 5);
      cHead.translate(monX + sx + 0.32, baseY0 + sh * 1.02 + 0.72, monZ + sz - 0.08);
      bronzeStatueParts.push(cHead);
      addConePart(bronzeStatueParts, 0.22, 0.38, 5, monX + sx + 0.56, baseY0 + sh * 1.02 + 0.68, monZ + sz + 0.10, 0, 0.25, -0.35);
    }
  }
  // Tall flagpole + sculpted 3D wind-rippled bronze victory flag (replacing flat box!)
  addCylPart(bronzeStatueParts, 0.06, 0.08, 6.2, 6, monX + 0.25, monY + 8.8, monZ - 0.1, 0, -0.12);
  const bronzeFlagGeo = new THREE.PlaneGeometry(2.6, 1.48, 10, 4);
  const bfp = bronzeFlagGeo.attributes.position;
  for (let vi = 0; vi < bfp.count; vi++) {
    const fx = bfp.getX(vi) + 1.3;
    bfp.setZ(vi, Math.sin(fx * 2.4) * 0.26 * (fx / 2.6));
  }
  bronzeFlagGeo.computeVertexNormals();
  bronzeFlagGeo.translate(monX + 1.55, monY + 10.9, monZ - 0.1);
  bronzeStatueParts.push(bronzeFlagGeo);
  dbGroup.add(new THREE.Mesh(mergeNormalized(bronzeStatueParts), ctx.materials.bronze));

  // FIX DBP-05: Authentic shorter 3.4m Victory Flagpole atop De Castries bunker roof (NOT oversized 7.5m!) + Heritage Preservation Stele beside trench (ref 81!)
  addCylPart(metalParts, 0.06, 0.08, 3.4, 7, bunkerX, bunkerY + 4.2, bunkerZ);
  const victoryFlag = ctx.sharedShaders
    ? ctx.sharedShaders.getWavingFlag({ waveScale: 0.42, showStar: true })
    : createWavingSilkFlagMaterial({ waveScale: 0.42, showStar: true });
  if (!ctx.sharedShaders) {
    ctx.extraMaterials.push(victoryFlag.material);
  }
  ctx.foliageWindUniforms.push(victoryFlag.uniforms);
  const flagPlane = new THREE.PlaneGeometry(2.6, 1.65, 16, 8);
  flagPlane.translate(1.3, 0, 0);
  const vFlagMesh = new THREE.Mesh(flagPlane, victoryFlag.material);
  vFlagMesh.position.set(bunkerX, bunkerY + 5.1, bunkerZ);
  dbGroup.add(vFlagMesh);
  // Historic preservation stele plaque shifted cleanly to West side of De Castries trench entrance (ZERO overlap with East Relief Wall!)
  addBoxPart(stoneParts, 1.45, 1.85, 0.28, bunkerX - 4.4, bunkerY + 0.92, bunkerZ + 11.2);
  addBoxPart(stoneParts, 1.72, 0.32, 0.65, bunkerX - 4.4, bunkerY + 0.16, bunkerZ + 11.2);

  // M14.2 Expanded 32m-Diameter Hố Bộc Phá Nghìn Cân Đồi A1 (A1 Sapper Blast Crater) + Zigzag Trench & Cây Đa Cụt
  const craterX = dbx + 22;
  const craterZ = dbz + 16;
  const craterY = ctx.getHeight(craterX, craterZ);
  const craterGeo = new THREE.ConeGeometry(15.5, 5.2, 16, 1, true);
  craterGeo.rotateX(Math.PI);
  craterGeo.translate(craterX, craterY - 2.3, craterZ);
  craterParts.push(craterGeo);
  const rimTorus = new THREE.TorusGeometry(15.8, 1.35, 6, 16);
  rimTorus.rotateX(Math.PI * 0.5);
  rimTorus.translate(craterX, craterY + 0.52, craterZ);
  craterParts.push(rimTorus);
  for (let tb = 0; tb < 14; tb++) {
    const tang = (tb / 14) * Math.PI * 2;
    const trad = 14.5 + (tb % 3) * 1.8;
    addBoxPart(
      timberParts,
      0.24,
      0.28,
      2.8,
      craterX + Math.cos(tang) * trad,
      craterY + 0.35,
      craterZ + Math.sin(tang) * trad,
      0.2,
      tang,
      0.35
    );
  }
  // 6-segment sunken zigzag timber communication trench (*hào giao thông*) & shattered Cây Đa Cụt
  for (let tr = 0; tr < 6; tr++) {
    const tx = dbx - 36 + tr * 11.5;
    const tz = dbz + 18 + (tr % 2 === 0 ? -3.2 : 3.2);
    const ty = ctx.getHeight(tx, tz);
    addBoxPart(timberParts, 11.8, 1.15, 0.24, tx, ty + 0.35, tz - 1.1, tr % 2 === 0 ? 0.32 : -0.32);
    addBoxPart(timberParts, 11.8, 1.15, 0.24, tx, ty + 0.35, tz + 1.1, tr % 2 === 0 ? 0.32 : -0.32);
  }
  // Shattered *Cây Đa Cụt* historic stump
  addCylPart(timberParts, 0.45, 0.78, 5.6, 8, dbx + 6, hillY + 2.4, dbz + 4);
  addCylPart(timberParts, 0.16, 0.32, 2.8, 6, dbx + 5.2, hillY + 5.2, dbz + 4.4, 0, -0.65);

  // M14.3 Sculpted Xác Xe Tăng Bazeille Đồi A1 (French M24 Chaffee Tank with angular hull, bogie wheels & damaged barrel)
  const tankX = dbx - 18;
  const tankZ = dbz + 20;
  const tankY = ctx.getHeight(tankX, tankZ);
  const m24Tank = createAngularTankParts(tankX, tankY, tankZ, -0.4, 1.05, 0.12);
  tankParts.push(...m24Tank.armorParts);
  metalParts.push(...m24Tank.darkParts);

  // M14.4 Trận Địa Pháo Cao Xạ Phòng Không (Anti-Aircraft Artillery Emplacement)
  const flakX = dbx + 24;
  const flakZ = dbz - 8;
  const flakY = ctx.getHeight(flakX, flakZ);
  addBoxPart(stoneParts, 5.2, 0.8, 5.2, flakX, flakY + 0.4, flakZ);
  addCylPart(metalParts, 0.6, 0.8, 1.2, 8, flakX, flakY + 1.2, flakZ);
  for (const bs of [-0.22, 0.22]) {
    addCylPart(metalParts, 0.06, 0.08, 4.5, 6, flakX + bs, flakY + 2.6, flakZ - 0.8, -0.78, 0);
  }
  addBoxPart(metalParts, 1.8, 1.2, 0.12, flakX, flakY + 2.1, flakZ + 0.2, -0.35, 0, 0);

  // FIX DBP-02 & DBP-03: Authentic Northwest red-basalt highland earth (#6b533e) & rusted corrugated steel (#6c5b48)!
  const cragMat = applyVietnamPhotoTexture(
    new THREE.MeshStandardMaterial({
      color: '#9c7d60',
      normalMap: ctx.pbr.granite.normalMap,
      roughness: 0.90
    }),
    'highlandGranite',
    { repeatX: 3, repeatY: 3, bumpScale: 0.36 }
  );
  const bagMat = new THREE.MeshStandardMaterial({ color: '#9a8262', roughness: 0.94 });
  const flareMat = new THREE.MeshStandardMaterial({
    color: '#ff3b2f',
    emissive: new THREE.Color('#ff3b2f'),
    emissiveIntensity: 1.0
  });
  flareMat.userData.noDedupe = true;
  const metalMat = new THREE.MeshStandardMaterial({
    color: '#6c5b48',
    metalness: 0.35,
    roughness: 0.86
  });
  const tankMat = new THREE.MeshStandardMaterial({
    color: '#394634',
    roughness: 0.76,
    metalness: 0.25
  });
  // FIX DBP-04: Warm charred Northwest red-earth blast crater (#5c3d28 instead of pitch-black #221e1a)
  const craterMat = new THREE.MeshStandardMaterial({
    color: '#5c3d28',
    roughness: 0.95,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(cragMat, bagMat, flareMat, metalMat, tankMat, craterMat);

  // FIX HV10-2 & HV10-5 + Wave 18: Rounded pillow-shaped burlap sandbags (420 perimeter + 48 draped over Hầm Đờ Cát roof shoulders & entrance portals!)
  const bagGeo = new THREE.SphereGeometry(0.28, 5, 3);
  bagGeo.scale(1.15, 0.42, 0.72);
  const bagInst = new THREE.InstancedMesh(bagGeo, bagMat, 468);
  bagInst.castShadow = false;
  for (let i = 0; i < 420; i++) {
    const pit = Math.floor(i / 105);
    const slot = i % 105;
    const layer = Math.floor(slot / 35);
    const col = slot % 35;
    const pitCx = dbx - 36 + pit * 24;
    const pitCz = dbz + 34 + (pit % 2) * 14;
    const ang = -1.1 + (col / 34) * 2.2;
    const sx = pitCx + Math.sin(ang) * 9.5;
    const sz = pitCz + Math.cos(ang) * 9.5;
    setInstanceMatrix(bagInst, i, sx, ctx.getHeight(sx, sz) + 0.14 + layer * 0.19, sz, 0, -ang + (rand() - 0.5) * 0.1, 0, 1, 1, 1);
  }
  for (let b = 0; b < 48; b++) {
    const side = b < 24 ? -1 : 1;
    const k = b % 24;
    const row = Math.floor(k / 12);
    const col = k % 12;
    const bx = bunkerX + side * (3.45 - row * 0.45);
    const bz = bunkerZ - 8.8 + (col / 11) * 17.6;
    const by = bunkerY + 1.55 + row * 0.52;
    setInstanceMatrix(bagInst, 420 + b, bx, by, bz, 0, Math.PI * 0.5 + (rand() - 0.5) * 0.12, side * 0.35, 1.35, 1.15, 1.25);
  }
  bagInst.instanceMatrix.needsUpdate = true;

  // Whisper-soft low horizon mist hugging the far Northwest foothills (no upright grey billboard smears)
  const dbSmokeAlpha = createSoftRadialAlphaTexture(ctx, 64);
  const dbValleyMistMat = new THREE.MeshBasicMaterial({
    color: '#e8d8c4',
    alphaMap: dbSmokeAlpha,
    transparent: true,
    opacity: 0.03,
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(dbValleyMistMat);
  const dbSmokeInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(42, 12), dbValleyMistMat, 6);
  for (let i = 0; i < 6; i++) {
    const a = Math.PI + (i / 5) * Math.PI;
    const sx = dbx + Math.cos(a) * 86;
    const sz = dbz - 32 + Math.sin(a) * 62;
    const sy = ctx.getHeight(sx, sz) + 4.0;
    setInstanceMatrix(dbSmokeInst, i, sx, sy, sz, 0, 0, 0, 1, 1, 1);
  }
  dbSmokeInst.instanceMatrix.needsUpdate = true;

  const xBar1 = new THREE.CylinderGeometry(0.06, 0.08, 2.4, 5);
  xBar1.rotateZ(0.58);
  const xBar2 = new THREE.CylinderGeometry(0.06, 0.08, 2.4, 5);
  xBar2.rotateZ(-0.58);
  const xInst = new THREE.InstancedMesh(mergeNormalized([xBar1, xBar2]), ctx.materials.darkWood, 110);
  for (let i = 0; i < 110; i++) {
    const t = i / 109;
    const bx = dbx + 12 + t * 82;
    const bz = dbz + 44 - t * 38;
    setInstanceMatrix(xInst, i, bx, ctx.getHeight(bx, bz) + 0.9, bz, 0, 0.4, 0, 1, 1, 1);
  }
  xInst.instanceMatrix.needsUpdate = true;

  const flareParts: THREE.BufferGeometry[] = [];
  // Subtle warm memorial ground lantern embers along the A1 heritage path (no oversized floating neon orbs)
  for (let f = 0; f < 4; f++) {
    const fx = dbx - 24 + f * 14.0;
    const fz = dbz + 12 + (f % 2) * 8;
    const s = new THREE.SphereGeometry(0.16, 6, 5);
    s.translate(fx, ctx.getHeight(fx, fz) + 0.85, fz);
    flareParts.push(s);
  }
  // --- 200-Item Macro Visual QC & Expansion (173–186): Điện Biên Phủ ---
  // 173 & 174: Cầu Mường Thanh Bailey steel truss bridge spanning Nam Rốm river channel (deeply grounded stone abutments!)
  const brMx = dbx + 56.0;
  const brMz = dbz + 24.0;
  const brMy = Math.max(ctx.getHeight(brMx - 11, brMz), ctx.getHeight(brMx, brMz), ctx.getHeight(brMx + 11, brMz));
  addBoxPart(metalParts, 22.0, 0.35, 4.2, brMx, brMy + 1.65, brMz);
  for (const s of [-2.05, 2.05]) {
    addBoxPart(metalParts, 22.0, 0.18, 0.18, brMx, brMy + 3.45, brMz + s);
    for (let t = -9; t <= 9; t += 3) {
      addBoxPart(metalParts, 0.16, 1.85, 0.16, brMx + t, brMy + 2.55, brMz + s);
    }
  }
  addBoxPart(stoneParts, 2.2, 4.5, 4.8, brMx - 11.0, brMy - 0.40, brMz);
  addBoxPart(stoneParts, 2.2, 4.5, 4.8, brMx + 11.0, brMy - 0.40, brMz);
  // 175: Second Trận Địa Sơn Pháo / Cối 120mm mortar & artillery pit
  const morX = dbx - 38.0;
  const morZ = dbz + 4.0;
  const morY = ctx.getHeight(morX, morZ);
  addCylPart(craterParts, 4.2, 4.8, 0.85, 12, morX, morY + 0.42, morZ);
  addCylPart(metalParts, 0.12, 0.14, 2.2, 6, morX, morY + 1.35, morZ, 0.55, 0);
  addBoxPart(timberParts, 1.2, 0.55, 0.75, morX + 1.6, morY + 0.48, morZ);
  // 176 & 180 & 181 & 182 & 184: Assault fascines, trench duckboards, observation posts, shattered stumps & A1 altar
  for (let tr = 0; tr < 6; tr++) {
    const tx = dbx - 36 + tr * 11.5;
    const tz = dbz + 18 + (tr % 2 === 0 ? -3.2 : 3.2);
    const ty = ctx.getHeight(tx, tz);
    addBoxPart(timberParts, 11.4, 0.10, 1.4, tx, ty + 0.05, tz, tr % 2 === 0 ? 0.32 : -0.32);
    addCylPart(timberParts, 0.24, 0.24, 1.8, 5, tx, ty + 0.95, tz - 1.25, 0, Math.PI * 0.5);
  }
  addBoxPart(stoneParts, 2.4, 1.15, 2.4, monX, ctx.getHeight(monX, monZ + 5.8) + 0.58, monZ + 5.8);
  // 177: 4 Draped Cargo Parachute Canopies (Dù Tiếp Tế) snagged on hillocks & trench edges
  // 177: Weathered khaki canvas supply tarps draped low over cargo crates (replaces 4 giant white snow-igloo domes!)
  const chuteParts: THREE.BufferGeometry[] = [];
  for (const [px, pz] of [[dbx + 34, dbz + 32], [dbx - 42, dbz + 28], [dbx + 8, dbz + 38], [dbx - 16, dbz - 28]] as Array<[number, number]>) {
    const py = ctx.getHeight(px, pz);
    addBoxPart(timberParts, 1.8, 0.72, 1.4, px, py + 0.36, pz, 0.25);
    const tarp = new THREE.BoxGeometry(2.15, 0.28, 1.75);
    tarp.rotateY(0.25);
    tarp.translate(px, py + 0.78, pz);
    chuteParts.push(tarp);
  }
  dbGroup.add(new THREE.Mesh(mergeNormalized(chuteParts), bagMat));
  // 178: Ghi-sê Sân Bay Mường Thanh PSP runway strip & fuel drums
  addBoxPart(metalParts, 16.0, 0.14, 6.2, dbx + 14.0, ctx.getHeight(dbx + 14.0, dbz + 44.0) + 0.08, dbz + 44.0);
  // 179: Botanical leafAtlas Northwest Highland Jungle, Blooming Hoa Ban Trees & Cỏ Gianh Tufts (0 new materials!)
  const dbBarkParts: THREE.BufferGeometry[] = [];
  const dbLeafParts: THREE.BufferGeometry[] = [];
  const paintDbColor = (geo: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
    const count = geo.attributes.position.count;
    const col = new THREE.Color(hex);
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = col.r;
      arr[i * 3 + 1] = col.g;
      arr[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return geo;
  };
  const dbUp = new THREE.Vector3(0, 1, 0);
  const addDbBranch = (p0: THREE.Vector3, p1: THREE.Vector3, rTop: number, rBot: number, segs: number) => {
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    if (len < 0.05) return;
    const cyl = new THREE.CylinderGeometry(rTop, rBot, len, segs, 1);
    const quat = new THREE.Quaternion().setFromUnitVectors(dbUp, dir.normalize());
    const mat = new THREE.Matrix4().compose(
      new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5),
      quat,
      new THREE.Vector3(1, 1, 1)
    );
    cyl.applyMatrix4(mat);
    dbBarkParts.push(cyl);
  };
  const addDbBotanicalTree = (
    tx: number,
    tz: number,
    height: number,
    style: 'jungle' | 'hoaban' | 'pine',
    seed: number
  ) => {
    const r = mulberry32(seed);
    const groundY = ctx.getHeight(tx, tz);
    const rootY = groundY - 0.85; // Deeply anchored on Dien Bien hillside slopes
    const trunkH = height * (style === 'pine' ? 0.56 : 0.44);
    const rBase = Math.max(0.20, height * (style === 'hoaban' ? 0.030 : 0.032));
    const rFork = rBase * 0.60;
    const pBase = new THREE.Vector3(tx, rootY, tz);
    const pFork = new THREE.Vector3(tx + (r() - 0.5) * height * 0.04, groundY + trunkH, tz + (r() - 0.5) * height * 0.04);
    addDbBranch(pBase, pFork, rFork, rBase, 5);

    const palette =
      style === 'hoaban'
        ? [0x2d5e29, 0x3b7132, 0xf2eaf0, 0xe7d2e2, 0xf7f2f6]
        : style === 'pine'
          ? [0x1f4524, 0x29562a, 0x346730]
          : [0x224c23, 0x2f5f29, 0x3d7231, 0x4b8238];

    const addSpray = (cx: number, cy: number, cz: number, span: number, hex: number) => {
      const yaw0 = r() * Math.PI;
      for (let k = 0; k < 2; k++) {
        const pl = new THREE.PlaneGeometry(span, span * 0.84);
        pl.rotateX((r() - 0.5) * 0.28);
        pl.rotateY(yaw0 + k * (Math.PI * 0.5) + (r() - 0.5) * 0.2);
        pl.translate(cx, cy, cz);
        dbLeafParts.push(paintDbColor(pl, hex));
      }
      const cap = new THREE.PlaneGeometry(span * 0.92, span * 0.92);
      cap.rotateX(-Math.PI * 0.5 + (r() - 0.5) * 0.2);
      cap.rotateY(r() * Math.PI);
      cap.translate(cx, cy + span * 0.14, cz);
      dbLeafParts.push(paintDbColor(cap, hex));
    };

    const boughs = style === 'pine' ? 3 : 4;
    const spread = height * (style === 'hoaban' ? 0.34 : style === 'pine' ? 0.24 : 0.30);
    const baseYaw = r() * Math.PI * 2;
    for (let b = 0; b < boughs; b++) {
      const ang = baseYaw + (b / boughs) * Math.PI * 2 + (r() - 0.5) * 0.45;
      const reach = spread * (0.72 + r() * 0.30);
      const tipY = groundY + height * (0.68 + r() * 0.18);
      const pTip = new THREE.Vector3(pFork.x + Math.cos(ang) * reach, tipY, pFork.z + Math.sin(ang) * reach);
      addDbBranch(pFork, pTip, rFork * 0.32, rFork * 0.72, 4);
      const span = height * 0.36 * (0.88 + r() * 0.24);
      addSpray(pTip.x, pTip.y + span * 0.08, pTip.z, span, palette[Math.floor(r() * palette.length)]);
      addSpray(
        (pFork.x + pTip.x) * 0.5,
        (pFork.y + pTip.y) * 0.5 + span * 0.06,
        (pFork.z + pTip.z) * 0.5,
        span * 0.78,
        palette[0]
      );
    }
    const crownHex = style === 'hoaban' ? palette[2 + Math.floor(r() * 3)] : palette[palette.length - 1];
    addSpray(pFork.x, groundY + height * 0.86, pFork.z, height * 0.42, crownHex);
  };

  // 1) Mountain amphitheater & hillside jungle forest (clothing bare green slopes & grounding all 14 Northwest crags!)
  for (let i = 0; i < 34; i++) {
    const t = i / 33;
    const ang = Math.PI * 0.92 + t * Math.PI * 1.16;
    const rad = 64 + (i % 4) * 18;
    const tx = dbx + Math.cos(ang) * rad * 1.24;
    const tz = dbz - 16 + Math.sin(ang) * rad * 0.84;
    const style: 'jungle' | 'hoaban' | 'pine' = i % 5 === 0 ? 'hoaban' : i % 3 === 0 ? 'pine' : 'jungle';
    addDbBotanicalTree(tx, tz, 15.5 + (i % 5) * 2.4, style, 14100 + i * 19);
  }
  // 2) Iconic blooming *Hoa Ban Điện Biên* & heritage banyan trees framing Đồi D1 Monument, Hầm Đờ Cát & flanking slopes
  // Strictly clear of POI 14 camera-to-monument sightline (-836..-808, z in [-500..-455])!
  const heroDbTrees: Array<[number, number, number, 'jungle' | 'hoaban' | 'pine']> = [
    [dbx - 44, dbz - 22, 16.5, 'hoaban'],
    [dbx - 52, dbz - 6, 18.0, 'jungle'],
    [dbx - 56, dbz + 16, 17.2, 'hoaban'],
    [dbx - 50, dbz + 36, 15.8, 'jungle'],
    [dbx - 44, dbz + 52, 14.5, 'hoaban'],
    [dbx - 66, dbz + 28, 19.0, 'pine'],
    [dbx - 70, dbz + 4, 20.5, 'jungle'],
    [dbx - 68, dbz - 26, 21.0, 'jungle'],
    [dbx + 36, dbz - 28, 17.0, 'hoaban'],
    [dbx + 48, dbz - 18, 18.5, 'jungle'],
    [dbx + 58, dbz + 4, 17.5, 'hoaban'],
    [dbx + 68, dbz + 18, 19.5, 'jungle'],
    [dbx + 74, dbz - 12, 21.0, 'pine'],
    [dbx + 46, dbz + 48, 14.8, 'hoaban'],
    [dbx + 60, dbz + 44, 16.5, 'jungle'],
    [dbx - 10, dbz - 42, 16.0, 'hoaban'],
    [dbx + 12, dbz - 46, 17.5, 'jungle'],
    [dbx - 32, dbz - 38, 16.8, 'hoaban'],
    [dbx + 28, dbz - 44, 18.0, 'pine'],
    [dbx - 20, dbz - 44, 18.5, 'jungle'],
    [dbx - 4, dbz - 48, 19.0, 'pine'],
    [dbx + 6, dbz - 38, 16.5, 'hoaban'],
    [dbx + 20, dbz - 36, 17.2, 'jungle'],
    [dbx - 62, dbz + 52, 16.0, 'pine'],
    [dbx + 72, dbz + 40, 17.5, 'jungle'],
    [dbx - 34, dbz + 62, 13.8, 'hoaban'],
    [dbx + 32, dbz + 62, 14.2, 'hoaban'],
    [dbx + 84, dbz + 8, 20.0, 'jungle']
  ];
  for (let i = 0; i < heroDbTrees.length; i++) {
    const [tx, tz, th, st] = heroDbTrees[i];
    addDbBotanicalTree(tx, tz, th, st, 14400 + i * 23);
  }
  // 3) Clipped emerald memorial hedge shrubs lining Tượng Đài Chiến Thắng pedestal tiers (matching ref 14_dien_bien_phu_doi_a1.jpg!)
  const hedgeHexes = [0x2c6128, 0x3b7430, 0x4c8539];
  for (let side = 0; side < 4; side++) {
    for (let k = -3; k <= 3; k++) {
      const off = k * 1.1;
      const hx = side < 2 ? monX + off : monX + (side === 2 ? -3.7 : 3.7);
      const hz = side < 2 ? monZ + (side === 0 ? 3.7 : -3.7) : monZ + off;
      const hy = monY + 0.15;
      for (let p = 0; p < 2; p++) {
        const sh = new THREE.PlaneGeometry(1.15, 0.72);
        sh.rotateY(p * Math.PI * 0.5 + k * 0.3);
        sh.translate(hx, hy + 0.34, hz);
        dbLeafParts.push(paintDbColor(sh, hedgeHexes[Math.abs(k + side) % hedgeHexes.length]));
      }
    }
  }
  // 4) 64 botanical Cỏ Gianh Tây Bắc highland grass & fern clumps grounding the foreground meadow & trenches
  const grassHexes = [0x35642a, 0x457532, 0x56823a, 0x6b7c3a];
  for (let i = 0; i < 64; i++) {
    const gx = dbx + (rand() - 0.5) * 124;
    const gz = dbz - 22 + rand() * 102;
    const gy = ctx.getHeight(gx, gz);
    const gw = 1.15 + rand() * 0.95;
    const gh = 0.75 + rand() * 0.65;
    const hex = grassHexes[i % grassHexes.length];
    for (let k = 0; k < 2; k++) {
      const tuft = new THREE.PlaneGeometry(gw, gh);
      tuft.rotateY(rand() * Math.PI + k * Math.PI * 0.5);
      tuft.translate(gx, gy + gh * 0.42, gz);
      dbLeafParts.push(paintDbColor(tuft, hex));
    }
  }
  const dbFoliageMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        map: ctx.pbr.leafAtlas,
        alphaTest: 0.42,
        vertexColors: true,
        roughness: 0.84,
        metalness: 0.02,
        side: THREE.DoubleSide
      })
    : ctx.materials.bark;
  dbGroup.add(
    new THREE.Mesh(mergeNormalized(dbBarkParts), ctx.materials.bark),
    new THREE.Mesh(mergeNormalized(dbLeafParts), dbFoliageMat)
  );
  // 186: Warm amber field-lantern glow orbs inside Hầm De Castries operations room
  for (const lz of [-2.4, 2.4]) {
    flareParts.push(new THREE.SphereGeometry(0.18, 6, 5).translate(bunkerX, bunkerY + 1.85, bunkerZ + lz));
  }

  // --- Wave 2 Macro Visual QC & Expansion (373–386): Điện Biên Phủ Command Trenches, Bunkers & Victory Flag ---
  // 373: Giao Thông Hào Chỉ Huy Mường Thanh (timber-revetted command trenches linking Hầm De Castries to perimeter)
  for (let tr = 0; tr < 4; tr++) {
    const tx = bunkerX - 10.0 + tr * 6.5;
    const tz = bunkerZ + 9.5 + (tr % 2 === 0 ? -1.4 : 1.4);
    const ty = ctx.getHeight(tx, tz);
    addBoxPart(timberParts, 6.2, 0.95, 0.18, tx, ty + 0.48, tz - 0.85, tr % 2 === 0 ? 0.18 : -0.18);
    addBoxPart(timberParts, 6.2, 0.95, 0.18, tx, ty + 0.48, tz + 0.85, tr % 2 === 0 ? 0.18 : -0.18);
  }
  // 374 & 381 & 383: 2 Fortified 105mm Artillery Bunkers (Hầm Pháo 105mm), ammo crates & timber gun-trails
  for (const [ax, az] of [[dbx - 28, dbz - 22], [dbx + 26, dbz - 20]] as Array<[number, number]>) {
    const ay = ctx.getHeight(ax, az);
    addBoxPart(craterParts, 6.2, 2.2, 4.8, ax, ay + 1.1, az);
    addBoxPart(timberParts, 6.6, 0.42, 5.2, ax, ay + 2.35, az);
    addCylPart(metalParts, 0.14, 0.18, 3.4, 6, ax, ay + 1.35, az + 2.6, Math.PI * 0.45, 0);
    addBoxPart(timberParts, 1.4, 0.65, 0.9, ax + 3.8, ay + 0.32, az - 1.2);
  }
  // 375 & 386: Đài Cờ Chiến Thắng "Quyết Chiến Quyết Thắng" Victory Flag Monument & memorial wreath dais
  const vfX = bunkerX + 8.5;
  const vfZ = bunkerZ - 4.5;
  const vfY = ctx.getHeight(vfX, vfZ);
  addBoxPart(stoneParts, 4.6, 1.2, 4.6, vfX, vfY + 0.6, vfZ);
  addCylPart(metalParts, 0.10, 0.14, 11.5, 6, vfX, vfY + 6.9, vfZ);
  addBoxPart(stoneParts, 3.2, 0.45, 2.2, vfX, vfY + 0.22, vfZ + 4.2);
  // Authentic crimson-lacquer memorial flag + gold star (replaces blown-out neon pink flare box)
  const vfFlagMesh = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.85, 0.07).translate(vfX + 1.65, vfY + 11.4, vfZ),
    ctx.materials.crimsonLacquer
  );
  dbGroup.add(vfFlagMesh);
  // 376, 377, 378, 380: Field comms pit, A1 field surgery shelter, 2 machine-gun pillboxes & tactical sand-table
  addBoxPart(timberParts, 2.8, 0.85, 2.2, bunkerX - 8.5, bunkerY + 0.42, bunkerZ - 4.0);
  addCylPart(metalParts, 1.8, 1.8, 3.8, 6, monX - 9.5, ctx.getHeight(monX - 9.5, monZ + 3.2) + 0.9, monZ + 3.2, Math.PI * 0.5, 0);
  for (const [px, pz] of [[brMx - 14, brMz - 5.5], [brMx - 14, brMz + 5.5]] as Array<[number, number]>) {
    const py = ctx.getHeight(px, pz);
    addCylPart(craterParts, 1.9, 2.2, 1.4, 6, px, py + 0.7, pz);
    addBoxPart(timberParts, 4.2, 0.28, 4.2, px, py + 1.5, pz);
  }
  addBoxPart(timberParts, 2.6, 0.88, 1.8, bunkerX + 10.5, bunkerY + 0.44, bunkerZ + 6.2);
  // 379, 382, 384, 385: 8 Cheval-de-frise obstacles, 2 historical site plaques, 3 shell craters & 2 perimeter spotlight poles
  for (let i = 0; i < 8; i++) {
    const ox = dbx + 12 + i * 3.6;
    const oz = dbz + 10 + (i % 2) * 2.2;
    const oy = ctx.getHeight(ox, oz);
    addBoxPart(timberParts, 1.6, 0.10, 0.10, ox, oy + 0.55, oz, 0, 0, 0.75);
    addBoxPart(timberParts, 1.6, 0.10, 0.10, ox, oy + 0.55, oz, 0, 0, -0.75);
  }
  for (const [sx, sz] of [[monX + 6.2, monZ + 5.5], [bunkerX - 5.5, bunkerZ + 12.0]] as Array<[number, number]>) {
    addBoxPart(stoneParts, 1.35, 1.8, 0.28, sx, ctx.getHeight(sx, sz) + 0.9, sz);
  }
  for (const [cxOff, czOff] of [[-12, 14], [4, 20], [18, 12]] as Array<[number, number]>) {
    addCylPart(craterParts, 2.2, 2.6, 0.45, 6, dbx + cxOff, ctx.getHeight(dbx + cxOff, dbz + czOff) + 0.18, dbz + czOff);
  }
  for (const side of [-1, 1]) {
    addCylPart(metalParts, 0.08, 0.10, 5.2, 5, bunkerX + side * 7.5, bunkerY + 2.6, bunkerZ + 7.2);
    addConePart(flareParts, 0.26, 0.35, 5, bunkerX + side * 7.5, bunkerY + 5.35, bunkerZ + 7.2);
  }

  // --- Wave 3 Macro Visual QC & Expansion (744–772): Mường Thanh HQ, A1 Banyan/Crater Memorial & 105mm Artillery ---
  const w3DbStone: THREE.BufferGeometry[] = [];
  const w3DbTimber: THREE.BufferGeometry[] = [];
  const w3DbMetal: THREE.BufferGeometry[] = [];
  const w3DbCrater: THREE.BufferGeometry[] = [];
  const w3DbFlare: THREE.BufferGeometry[] = [];
  // 744–747: Mường Thanh Command HQ annex bunker, observation cupola, tactical wall-map board & twin radio-antenna array
  const hqX = bunkerX - 11.5;
  const hqZ = bunkerZ - 2.0;
  const hqY = Math.max(ctx.getHeight(hqX, hqZ), ctx.getHeight(hqX - 3.8, hqZ), ctx.getHeight(hqX + 3.8, hqZ));
  addW3Plinth(w3DbCrater, 7.6, 5.4, hqY + 2.25, hqY, hqX, hqZ);
  addCylPart(w3DbMetal, 2.3, 2.3, 6.4, 6, hqX, hqY + 2.25, hqZ, 0, Math.PI * 0.5);
  addBoxPart(w3DbTimber, 6.8, 1.35, 0.45, hqX, hqY + 0.68, hqZ + 3.4);
  addCylPart(w3DbMetal, 1.15, 1.35, 1.25, 6, hqX, hqY + 4.35, hqZ);
  addBoxPart(w3DbTimber, 2.6, 1.85, 0.24, hqX + 4.8, hqY + 1.25, hqZ + 2.2);
  for (const axOff of [-1.2, 1.2]) {
    addW3GroundedCol(w3DbMetal, 0.05, 0.08, hqY + 9.2, hqY, 5, hqX - 4.6 + axOff, hqZ - 2.4);
  }
  addBoxPart(w3DbMetal, 2.6, 0.14, 0.14, hqX - 4.6, hqY + 7.8, hqZ - 2.4);
  // 748–751: A1 Hill surviving banyan stump memorial, crater observation railing, underground blast-tunnel portal & inscription plinth
  const a1X = monX + 12.5;
  const a1Z = monZ - 4.5;
  const a1Y = Math.max(ctx.getHeight(a1X, a1Z), ctx.getHeight(a1X - 2.4, a1Z), ctx.getHeight(a1X + 2.4, a1Z));
  addW3Plinth(w3DbStone, 5.4, 5.4, a1Y + 0.22, a1Y, a1X, a1Z);
  addCylPart(w3DbStone, 2.6, 2.9, 0.52, 6, a1X, a1Y + 0.48, a1Z);
  addCylPart(w3DbTimber, 0.65, 1.15, 2.85, 6, a1X, a1Y + 2.05, a1Z);
  addCylPart(w3DbTimber, 0.28, 0.42, 1.8, 5, a1X + 0.65, a1Y + 3.15, a1Z, 0, -0.45);
  // 749: Curved crater observation railing hugging the 15.8m A1 blast crater rim at (craterX, craterZ)
  for (let r = 0; r < 6; r++) {
    const ra = 2.05 + r * 0.22;
    const rx = craterX + Math.cos(ra) * 16.4;
    const rz = craterZ + Math.sin(ra) * 16.4;
    const ry = ctx.getHeight(rx, rz);
    addW3GroundedPost(w3DbTimber, 0.12, 0.12, ry + 1.15, ry, rx, rz);
  }
  // 750 & 751: A1 Underground blast-tunnel portal & crater inscription plinth positioned cleanly outside the 15.5m crater rim!
  const tnX = craterX - 18.2;
  const tnZ = craterZ - 3.5;
  const tnY = Math.max(ctx.getHeight(tnX, tnZ), ctx.getHeight(tnX - 1.5, tnZ), ctx.getHeight(tnX + 1.5, tnZ));
  addW3Plinth(w3DbCrater, 3.6, 2.4, tnY + 0.18, tnY, tnX, tnZ);
  addW3GroundedPost(w3DbTimber, 0.28, 0.38, tnY + 2.35, tnY + 0.18, tnX - 1.15, tnZ);
  addW3GroundedPost(w3DbTimber, 0.28, 0.38, tnY + 2.35, tnY + 0.18, tnX + 1.15, tnZ);
  addBoxPart(w3DbTimber, 2.9, 0.38, 1.4, tnX, tnY + 2.45, tnZ);
  addBoxPart(w3DbCrater, 2.2, 2.1, 0.85, tnX, tnY + 1.05, tnZ - 0.55);
  addW3Plinth(w3DbStone, 1.8, 0.72, tnY + 1.1, tnY, tnX - 2.6, tnZ + 2.2);
  // 752–755: Northern & southern 105mm howitzer pits, camouflaged ammo alcoves & hauling capstan winch (with deep stone-earth retaining plinths!)
  for (const [ax, az] of [[dbx - 32, dbz - 6], [dbx - 32, dbz + 10]] as Array<[number, number]>) {
    const ay = Math.max(ctx.getHeight(ax, az), ctx.getHeight(ax - 3.8, az), ctx.getHeight(ax + 3.8, az));
    addW3Plinth(w3DbCrater, 8.2, 8.2, ay + 0.22, ay, ax, az);
    addCylPart(w3DbCrater, 3.8, 4.2, 0.95, 6, ax, ay + 0.65, az);
    addBoxPart(w3DbMetal, 1.5, 1.15, 0.16, ax + 0.6, ay + 1.42, az);
    addCylPart(w3DbMetal, 0.12, 0.16, 3.6, 6, ax + 1.8, ay + 1.62, az, 0, -Math.PI * 0.42);
    addBoxPart(w3DbMetal, 2.4, 0.18, 0.22, ax - 1.2, ay + 0.88, az - 0.65, 0.28);
    addBoxPart(w3DbMetal, 2.4, 0.18, 0.22, ax - 1.2, ay + 0.88, az + 0.65, -0.28);
    addBoxPart(w3DbTimber, 2.2, 1.35, 1.4, ax - 3.6, ay + 0.85, az - 2.6);
  }
  addW3GroundedCol(w3DbTimber, 0.34, 0.38, ctx.getHeight(dbx - 24, dbz + 2) + 1.35, ctx.getHeight(dbx - 24, dbz + 2), 6, dbx - 24, dbz + 2);
  addBoxPart(w3DbTimber, 2.2, 0.12, 0.12, dbx - 24, ctx.getHeight(dbx - 24, dbz + 2) + 1.15, dbz + 2);
  // 756–758, 770: Victory Plaza stepped granite podium, 6 flag-court bollards, crimson-gold victory star plinth & 4 pine planters
  addW3Plinth(w3DbStone, 10.6, 8.4, vfY + 0.62, vfY, vfX, vfZ + 1.5);
  for (let b = 0; b < 6; b++) {
    addW3GroundedPost(w3DbStone, 0.28, 0.28, vfY + 1.45, vfY + 0.5, vfX - 4.5 + b * 1.8, vfZ + 5.6);
  }
  addBoxPart(w3DbStone, 2.4, 1.25, 1.4, vfX, vfY + 1.25, vfZ + 3.2);
  addCylPart(w3DbFlare, 0.72, 0.72, 0.18, 5, vfX, vfY + 2.35, vfZ + 3.2, Math.PI * 0.5, 0);
  for (const [px, pz] of [[-6.5, -3.5], [6.5, -3.5], [-6.5, 6.5], [6.5, 6.5]] as Array<[number, number]>) {
    addBoxPart(w3DbStone, 1.8, 0.58, 1.8, vfX + px, vfY + 0.29, vfZ + pz);
  }
  // 759–769, 771–772: Mường Thanh bridge abutments, bridge guard-house, PSP cargo depot, windsock mast, 4 trench traverses, firing steps, Chaffee tank curb, kitchen cart, mortar aiming stakes, wire spools, stretcher rack, Nam Rốm ford steps & battlefield orientation table
  for (const side of [-1, 1]) {
    addW3Plinth(w3DbStone, 2.4, 6.2, ctx.getHeight(brMx + side * 11.5, brMz) + 1.4, ctx.getHeight(brMx + side * 11.5, brMz), brMx + side * 11.5, brMz);
  }
  const ghY = ctx.getHeight(brMx + 14.5, brMz - 3.8);
  addBoxPart(w3DbTimber, 2.0, 2.25, 2.0, brMx + 14.5, ghY + 1.12, brMz - 3.8);
  addBoxPart(w3DbMetal, 2.4, 0.16, 2.4, brMx + 14.5, ghY + 2.32, brMz - 3.8);
  const pspY = ctx.getHeight(dbx + 28, dbz + 24);
  addBoxPart(w3DbTimber, 3.2, 1.25, 2.2, dbx + 28, pspY + 0.62, dbz + 24);
  addW3GroundedCol(w3DbMetal, 0.05, 0.07, pspY + 6.4, pspY, 5, dbx + 33, dbz + 24);
  addConePart(w3DbFlare, 0.35, 1.35, 5, dbx + 33.7, pspY + 6.0, dbz + 24, 0, 0, -Math.PI * 0.42);
  for (let tr = 0; tr < 4; tr++) {
    const tx = bunkerX - 10.0 + tr * 6.5;
    const tz = bunkerZ + 9.5 + (tr % 2 === 0 ? -1.4 : 1.4);
    const ty = ctx.getHeight(tx, tz);
    addBoxPart(w3DbTimber, 2.2, 0.28, 2.1, tx, ty + 1.05, tz);
    addBoxPart(w3DbTimber, 2.4, 0.32, 0.55, tx, ty + 0.16, tz - 0.55);
  }
  addBoxPart(w3DbStone, 6.8, 0.35, 4.4, dbx + 12, ctx.getHeight(dbx + 12, dbz - 12) + 0.18, dbz - 12);
  addBoxPart(w3DbTimber, 2.2, 0.85, 1.3, bunkerX + 2.0, bunkerY + 0.65, bunkerZ - 9.5);
  for (let s = 0; s < 3; s++) {
    addW3GroundedCol(w3DbFlare, 0.04, 0.05, ctx.getHeight(dbx - 14 + s * 2.2, dbz - 14) + 1.45, ctx.getHeight(dbx - 14 + s * 2.2, dbz - 14), 4, dbx - 14 + s * 2.2, dbz - 14);
  }
  addCylPart(w3DbTimber, 0.45, 0.45, 0.72, 6, dbx + 10, ctx.getHeight(dbx + 10, dbz + 12) + 0.36, dbz + 12, Math.PI * 0.5, 0);
  addBoxPart(w3DbTimber, 2.2, 0.82, 0.95, monX - 12.5, ctx.getHeight(monX - 12.5, monZ + 3.2) + 0.41, monZ + 3.2);
  for (let st = 0; st < 3; st++) {
    addBoxPart(w3DbStone, 3.4, 0.22, 0.65, brMx + 6.5, ctx.getHeight(brMx + 6.5, brMz + 6.5) - 0.15 * st, brMz + 6.5 + st * 0.65);
  }
  addBoxPart(w3DbStone, 2.4, 0.95, 1.4, monX + 6.2, ctx.getHeight(monX + 6.2, monZ + 9.2) + 0.48, monZ + 9.2);
  addBoxPart(w3DbMetal, 2.2, 0.10, 1.25, monX + 6.2, ctx.getHeight(monX + 6.2, monZ + 9.2) + 1.0, monZ + 9.2, 0, 0.28, 0);

  addWave3Mesh(dbGroup, w3DbStone, ctx.materials.stone);
  addWave3Mesh(dbGroup, w3DbTimber, ctx.materials.darkWood);
  addWave3Mesh(dbGroup, w3DbMetal, metalMat);
  addWave3Mesh(dbGroup, w3DbCrater, craterMat);
  addWave3Mesh(dbGroup, w3DbFlare, ctx.materials.crimsonLacquer);

  // --- Wave 4 Macro Visual QC & Outer Expansion (1145–1172): Kéo Pháo Winch, Him Lam Bunker, Airstrip PSP & Campaign Obelisk ---
  const w4DbStone: THREE.BufferGeometry[] = [];
  const w4DbTimber: THREE.BufferGeometry[] = [];
  const w4DbMetal: THREE.BufferGeometry[] = [];
  const w4DbCrater: THREE.BufferGeometry[] = [];
  const w4DbFlare: THREE.BufferGeometry[] = [];
  // 1145–1148: Artillery-hauling winch & skid ramp (Kéo Pháo), Him Lam outer bunker (dbx + 62, dbz - 28), Mường Thanh PSP airstrip & parachute supply crates
  const kpX = dbx - 48;
  const kpZ = dbz + 24;
  const kpY = ctx.getHeight(kpX, kpZ);
  addBoxPart(w4DbTimber, 6.4, 0.24, 2.2, kpX, kpY + 0.35, kpZ, 0, 0.18, 0);
  addCylPart(w4DbTimber, 0.32, 0.34, 1.35, 6, kpX - 3.6, kpY + 0.68, kpZ);
  const hlDbX = dbx + 62;
  const hlDbZ = dbz - 28;
  const hlDbY = Math.max(ctx.getHeight(hlDbX, hlDbZ), ctx.getHeight(hlDbX + 3, hlDbZ));
  addW3Plinth(w4DbStone, 7.6, 5.8, hlDbY + 0.35, hlDbY, hlDbX, hlDbZ);
  addBoxPart(w4DbCrater, 6.6, 2.35, 4.8, hlDbX, hlDbY + 1.52, hlDbZ);
  addBoxPart(w4DbMetal, 7.0, 0.28, 5.2, hlDbX, hlDbY + 2.75, hlDbZ);
  addBoxPart(w4DbMetal, 18.0, 0.12, 4.2, dbx + 12, ctx.getHeight(dbx + 12, dbz - 42) + 0.08, dbz - 42);
  for (let c = 0; c < 3; c++) {
    const cxP = dbx + 28 + c * 2.2;
    const cyP = ctx.getHeight(cxP, dbz - 34);
    addBoxPart(w4DbTimber, 1.25, 0.95, 1.15, cxP, cyP + 0.48, dbz - 34);
    addConePart(w4DbStone, 0.95, 0.45, 5, cxP, cyP + 1.15, dbz - 34);
  }
  // 1149–1157: Switchboard dugout, 82mm mortar pit, strategy map shelter (dbx - 42, dbz + 46), victory trumpet plinth, trench revetment, brass casings, Bếp Hoàng Cầm, periscope post & 4 chevaux-de-frise
  addBoxPart(w4DbTimber, 3.2, 1.35, 2.2, dbx - 36, ctx.getHeight(dbx - 36, dbz + 12) + 0.68, dbz + 12);
  addCylPart(w4DbCrater, 2.2, 2.4, 0.72, 6, dbx + 42, ctx.getHeight(dbx + 42, dbz + 18) + 0.36, dbz + 18);
  addCylPart(w4DbMetal, 0.10, 0.12, 1.65, 5, dbx + 42, ctx.getHeight(dbx + 42, dbz + 18) + 0.95, dbz + 18, 0.45, 0);
  const msX = dbx - 42;
  const msZ = dbz + 46;
  const msY = Math.max(ctx.getHeight(msX, msZ), ctx.getHeight(msX - 2, msZ));
  addW3Plinth(w4DbStone, 5.2, 4.2, msY + 0.28, msY, msX, msZ);
  for (const [ox, oz] of [[-2.0, -1.5], [2.0, -1.5], [-2.0, 1.5], [2.0, 1.5]]) addW3GroundedCol(w4DbTimber, 0.10, 0.12, msY + 2.65, msY + 0.28, 5, msX + ox, msZ + oz);
  addBoxPart(w4DbMetal, 5.6, 0.22, 4.6, msX, msY + 2.72, msZ);
  addBoxPart(w4DbTimber, 2.2, 0.85, 1.45, msX, msY + 0.72, msZ);
  addBoxPart(w4DbStone, 1.45, 1.65, 1.45, monX - 14, ctx.getHeight(monX - 14, monZ + 12) + 0.82, monZ + 12);
  addConePart(w4DbFlare, 0.38, 0.85, 5, monX - 14, ctx.getHeight(monX - 14, monZ + 12) + 2.05, monZ + 12);
  addBoxPart(w4DbTimber, 12.0, 1.15, 0.42, dbx + 50, ctx.getHeight(dbx + 50, dbz - 8) + 0.58, dbz - 8);
  addConePart(w4DbFlare, 0.65, 0.75, 4, dbx + 46, ctx.getHeight(dbx + 46, dbz + 22) + 0.38, dbz + 22);
  addBoxPart(w4DbCrater, 2.4, 0.85, 1.6, msX + 6.5, msY + 0.42, msZ);
  addBoxPart(w4DbTimber, 1.6, 1.45, 1.4, hlDbX - 6.8, hlDbY + 0.72, hlDbZ + 4.5);
  for (let b = 0; b < 4; b++) {
    const bx = dbx + 54 + (b % 2) * 5.2;
    const bz = dbz - 16 + Math.floor(b / 2) * 5.2;
    addBoxPart(w4DbTimber, 2.2, 0.14, 0.14, bx, ctx.getHeight(bx, bz) + 0.65, bz, 0.45, 0, 0.55);
    addBoxPart(w4DbTimber, 2.2, 0.14, 0.14, bx, ctx.getHeight(bx, bz) + 0.65, bz, 0.45, 0, -0.55);
  }
  // 1158–1172: Triage crate, loudspeaker stand, rice-sack stack, duckboard walkway, 3 campaign lecterns, soldier plinth, AA ammo rack, pillbox vent, field-forge, 4 granite benches, 2 victory pylons, tank-track plinth, 2 wreath stands, signpost & 56-day obelisk
  addBoxPart(w4DbStone, 1.25, 0.75, 0.85, msX - 5.2, msY + 0.38, msZ);
  addW3GroundedCol(w4DbTimber, 0.06, 0.08, msY + 2.8, msY, 4, msX + 4.8, msZ - 4.2);
  addBoxPart(w4DbStone, 2.4, 0.95, 1.45, kpX + 6.5, kpY + 0.48, kpZ + 3.2);
  addBoxPart(w4DbTimber, 10.0, 0.12, 1.15, dbx + 48, ctx.getHeight(dbx + 48, dbz - 4) + 0.08, dbz - 4);
  for (let l = 0; l < 3; l++) addBoxPart(w4DbStone, 0.95, 1.05, 0.55, monX - 6 + l * 6, ctx.getHeight(monX - 6 + l * 6, monZ + 18) + 0.52, monZ + 18);
  addBoxPart(w4DbStone, 1.15, 1.25, 1.15, monX + 14, ctx.getHeight(monX + 14, monZ + 12) + 0.62, monZ + 12);
  addBoxPart(w4DbTimber, 2.2, 0.85, 0.65, dbx + 36, ctx.getHeight(dbx + 36, dbz + 24) + 0.42, dbz + 24);
  addCylPart(w4DbMetal, 0.48, 0.55, 0.55, 6, hlDbX, hlDbY + 3.12, hlDbZ);
  addBoxPart(w4DbStone, 1.45, 0.85, 0.95, kpX - 6.2, kpY + 0.42, kpZ - 2.5);
  for (let b = 0; b < 4; b++) addBoxPart(w4DbStone, 2.4, 0.52, 0.68, monX + (b < 2 ? -12 : 12), ctx.getHeight(monX, monZ + 24) + 0.26, monZ + 22 + (b % 2) * 5.0);
  for (const s of [-1, 1]) {
    addBoxPart(w4DbStone, 1.45, 4.6, 1.45, monX + s * 7.5, ctx.getHeight(monX + s * 7.5, monZ + 28) + 2.3, monZ + 28);
    addConePart(w4DbFlare, 0.55, 0.85, 5, monX + s * 7.5, ctx.getHeight(monX + s * 7.5, monZ + 28) + 5.0, monZ + 28);
  }
  addBoxPart(w4DbStone, 2.8, 0.55, 1.25, monX + 18, ctx.getHeight(monX + 18, monZ + 20) + 0.28, monZ + 20);
  addBoxPart(w4DbMetal, 2.2, 0.22, 0.72, monX + 18, ctx.getHeight(monX + 18, monZ + 20) + 0.65, monZ + 20);
  for (const s of [-1, 1]) addBoxPart(w4DbMetal, 0.72, 1.15, 0.42, monX + s * 4.5, ctx.getHeight(monX, monZ + 14) + 0.58, monZ + 14);
  addW3GroundedPost(w4DbStone, 0.45, 0.45, ctx.getHeight(monX - 12, monZ + 28) + 1.85, ctx.getHeight(monX - 12, monZ + 28), monX - 12, monZ + 28);
  addBoxPart(w4DbStone, 1.85, 5.8, 1.85, monX, ctx.getHeight(monX, monZ + 36) + 2.9, monZ + 36);
  addConePart(w4DbFlare, 1.15, 1.45, 4, monX, ctx.getHeight(monX, monZ + 36) + 6.5, monZ + 36);

  addWave3Mesh(dbGroup, w4DbStone, ctx.materials.stone);
  addWave3Mesh(dbGroup, w4DbTimber, ctx.materials.darkWood);
  addWave3Mesh(dbGroup, w4DbMetal, metalMat);
  addWave3Mesh(dbGroup, w4DbCrater, craterMat);
  addWave3Mesh(dbGroup, w4DbFlare, ctx.materials.crimsonLacquer);

  // --- Wave 5 Macro Visual QC & Heritage Details (1545–1572): Độc Lập Bunker, 105mm Pit, Field-Post Shelter & 1954 Triumphal Gate ---
  const w5DbStone: THREE.BufferGeometry[] = [];
  const w5DbTimber: THREE.BufferGeometry[] = [];
  const w5DbMetal: THREE.BufferGeometry[] = [];
  const w5DbCrater: THREE.BufferGeometry[] = [];
  const w5DbFlare: THREE.BufferGeometry[] = [];
  // 1545–1547: Độc Lập outer bunker (dbx + 56, dbz - 46), Mường Thanh signal mast & 105mm howitzer timber revetment bay
  const dlDbX = dbx + 56;
  const dlDbZ = dbz - 46;
  const dlDbY = Math.max(ctx.getHeight(dlDbX, dlDbZ), ctx.getHeight(dlDbX + 3, dlDbZ));
  addW3Plinth(w5DbStone, 6.8, 5.2, dlDbY + 0.35, dlDbY, dlDbX, dlDbZ);
  addBoxPart(w5DbCrater, 5.8, 2.25, 4.2, dlDbX, dlDbY + 1.48, dlDbZ);
  addBoxPart(w5DbMetal, 6.2, 0.26, 4.6, dlDbX, dlDbY + 2.65, dlDbZ);
  addW3GroundedCol(w5DbMetal, 0.06, 0.10, msY + 6.8, msY, 5, msX - 5.2, msZ - 4.8);
  const hwX = dbx - 56;
  const hwZ = dbz + 10;
  const hwY = ctx.getHeight(hwX, hwZ);
  addCylPart(w5DbCrater, 3.2, 3.5, 0.85, 6, hwX, hwY + 0.42, hwZ);
  addCylPart(w5DbMetal, 0.14, 0.18, 2.8, 6, hwX, hwY + 1.15, hwZ, 1.35, 0);
  // 1548–1555: Kéo Pháo chock blocks, airstrip windsock & markers, tunneling pit-props, Field-Post shelter (msX + 12, msZ + 6), artillery wheel plinth, MG nest, Dân Công pole rack & medical bunker portal
  for (const s of [-1, 1]) addBoxPart(w5DbTimber, 0.72, 0.48, 0.55, kpX + 3.2, kpY + 0.24, kpZ + s * 1.4);
  addW3GroundedCol(w5DbMetal, 0.05, 0.07, ctx.getHeight(dbx + 2, dbz - 42) + 4.2, ctx.getHeight(dbx + 2, dbz - 42), 4, dbx + 2, dbz - 42);
  for (let rm = 0; rm < 4; rm++) addW3GroundedPost(w5DbStone, 0.22, 0.22, ctx.getHeight(dbx + 4 + rm * 5.2, dbz - 39) + 0.75, ctx.getHeight(dbx + 4 + rm * 5.2, dbz - 39), dbx + 4 + rm * 5.2, dbz - 39);
  addBoxPart(w5DbTimber, 3.2, 0.85, 1.45, dbx + 58, ctx.getHeight(dbx + 58, dbz - 6) + 0.42, dbz - 6);
  const fpDbX = msX + 12;
  const fpDbZ = msZ + 6;
  const fpDbY = Math.max(ctx.getHeight(fpDbX, fpDbZ), ctx.getHeight(fpDbX + 2, fpDbZ));
  addW3Plinth(w5DbStone, 4.4, 3.6, fpDbY + 0.25, fpDbY, fpDbX, fpDbZ);
  for (const [ox, oz] of [[-1.7, -1.3], [1.7, -1.3], [-1.7, 1.3], [1.7, 1.3]]) addW3GroundedCol(w5DbTimber, 0.09, 0.11, fpDbY + 2.45, fpDbY + 0.25, 5, fpDbX + ox, fpDbZ + oz);
  addBoxPart(w5DbMetal, 4.8, 0.20, 4.0, fpDbX, fpDbY + 2.52, fpDbZ);
  addBoxPart(w5DbStone, 1.65, 0.55, 1.15, monX - 18, ctx.getHeight(monX - 18, monZ + 20) + 0.28, monZ + 20);
  addCylPart(w5DbMetal, 0.65, 0.65, 0.22, 6, monX - 18, ctx.getHeight(monX - 18, monZ + 20) + 1.05, monZ + 20, Math.PI * 0.5, 0);
  addBoxPart(w5DbCrater, 3.2, 1.25, 2.2, dlDbX - 6.8, dlDbY + 0.62, dlDbZ + 4.5);
  addBoxPart(w5DbTimber, 2.2, 1.35, 0.48, kpX + 10.5, kpY + 0.68, kpZ + 3.2);
  addBoxPart(w5DbTimber, 2.8, 1.65, 2.2, msX - 8.8, msY + 0.82, msZ + 2.5);
  // 1556–1564: 2 Victory Plaza relief walls, trench sump box, Him Lam lookout ladder, Bếp Hoàng Cầm flue, 6 star-lantern bollards, 3 hedgehog obstacles, field press crate, A1 mine marker & 2 stretcher benches
  for (const s of [-1, 1]) {
    const ry = ctx.getHeight(monX + s * 6.5, monZ + 36);
    addBoxPart(w5DbStone, 4.8, 1.85, 0.48, monX + s * 6.5, ry + 0.92, monZ + 36);
    addBoxPart(w5DbFlare, 3.8, 1.15, 0.52, monX + s * 6.5, ry + 1.02, monZ + 36);
  }
  addBoxPart(w5DbTimber, 1.25, 0.32, 1.25, dbx + 54, ctx.getHeight(dbx + 54, dbz - 4) + 0.16, dbz - 4);
  addBoxPart(w5DbTimber, 0.58, 2.85, 0.14, hlDbX + 4.2, hlDbY + 1.42, hlDbZ, 0, 0, -0.25);
  addBoxPart(w5DbCrater, 3.8, 0.45, 0.72, msX + 9.5, msY + 0.22, msZ);
  for (let sl = 0; sl < 6; sl++) {
    const sx = monX - 15 + sl * 6;
    const sy = ctx.getHeight(sx, monZ + 32);
    addW3GroundedPost(w5DbStone, 0.34, 0.34, sy + 1.25, sy, sx, monZ + 32);
    addConePart(w5DbFlare, 0.20, 0.32, 5, sx, sy + 1.42, monZ + 32);
  }
  for (let h = 0; h < 3; h++) {
    const hxP = dbx + 24 + h * 4.2;
    const hyP = ctx.getHeight(hxP, dbz - 44);
    addBoxPart(w5DbMetal, 1.85, 0.14, 0.14, hxP, hyP + 0.65, dbz - 44, 0.4, 0, 0.55);
    addBoxPart(w5DbMetal, 1.85, 0.14, 0.14, hxP, hyP + 0.65, dbz - 44, -0.4, 0, -0.55);
  }
  addBoxPart(w5DbTimber, 1.65, 0.88, 0.92, msX + 4.8, msY + 0.44, msZ + 4.2);
  addBoxPart(w5DbStone, 1.45, 1.35, 1.45, monX - 14, ctx.getHeight(monX - 14, monZ + 6) + 0.68, monZ + 6);
  addBoxPart(w5DbFlare, 0.95, 0.18, 0.95, monX - 14, ctx.getHeight(monX - 14, monZ + 6) + 1.42, monZ + 6);
  for (const s of [-1, 1]) addBoxPart(w5DbTimber, 2.2, 0.48, 0.58, msX - 5.2, msY + 0.24, msZ + 3.5 + s * 1.4);
  // 1565–1572: 4 boundary stones, Mường Thanh bridge relic plinth, camo-net frame, 4 flagpoles, water-canteen stand, valley map table, 2 stone planters & 1954 Triumphal Gate (monZ + 44)
  for (let bs = 0; bs < 4; bs++) addW3GroundedPost(w5DbStone, 0.42, 0.42, ctx.getHeight(monX - 18 + bs * 12, monZ + 40) + 1.15, ctx.getHeight(monX - 18 + bs * 12, monZ + 40), monX - 18 + bs * 12, monZ + 40);
  addBoxPart(w5DbStone, 2.6, 0.65, 1.25, monX + 22, ctx.getHeight(monX + 22, monZ + 26) + 0.32, monZ + 26);
  addBoxPart(w5DbMetal, 2.2, 0.65, 0.35, monX + 22, ctx.getHeight(monX + 22, monZ + 26) + 0.98, monZ + 26);
  for (const [ox, oz] of [[-2.0, -2.0], [2.0, -2.0], [-2.0, 2.0], [2.0, 2.0]]) addW3GroundedCol(w5DbTimber, 0.08, 0.10, hwY + 2.65, hwY, 4, hwX + ox, hwZ + oz);
  addBoxPart(w5DbMetal, 4.6, 0.12, 4.6, hwX, hwY + 2.68, hwZ);
  for (let fp = 0; fp < 4; fp++) addW3GroundedCol(w5DbMetal, 0.06, 0.08, ctx.getHeight(monX, monZ + 28) + 6.2, ctx.getHeight(monX, monZ + 28), 5, monX + (fp < 2 ? -11 - fp * 4 : 11 + (fp - 2) * 4), monZ + 28);
  addBoxPart(w5DbTimber, 2.0, 0.85, 0.85, kpX + 10.5, kpY + 0.42, kpZ - 2.2);
  addCylPart(w5DbStone, 1.25, 1.05, 0.85, 6, monX + 14, ctx.getHeight(monX + 14, monZ + 32) + 0.42, monZ + 32);
  for (const s of [-1, 1]) addBoxPart(w5DbStone, 1.45, 0.72, 1.45, monX + s * 3.8, ctx.getHeight(monX, monZ + 36) + 0.36, monZ + 36);
  const tgDbY = ctx.getHeight(monX, monZ + 44);
  for (const s of [-1, 1]) addW3GroundedPost(w5DbStone, 1.45, 1.45, tgDbY + 5.6, tgDbY, monX + s * 5.8, monZ + 44);
  addBoxPart(w5DbStone, 13.8, 1.15, 1.65, monX, tgDbY + 5.6, monZ + 44);
  addBoxPart(w5DbFlare, 9.2, 0.45, 1.72, monX, tgDbY + 5.6, monZ + 44);

  addWave3Mesh(dbGroup, w5DbStone, ctx.materials.stone);
  addWave3Mesh(dbGroup, w5DbTimber, ctx.materials.darkWood);
  addWave3Mesh(dbGroup, w5DbMetal, metalMat);
  addWave3Mesh(dbGroup, w5DbCrater, craterMat);
  addWave3Mesh(dbGroup, w5DbFlare, ctx.materials.crimsonLacquer);

  dbGroup.add(
    new THREE.Mesh(mergeNormalized(cragParts), cragMat),
    new THREE.Mesh(mergeNormalized(stoneParts), ctx.materials.stone),
    new THREE.Mesh(mergeNormalized(timberParts), ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(metalParts), metalMat),
    new THREE.Mesh(mergeNormalized(tankParts), tankMat),
    new THREE.Mesh(mergeNormalized(craterParts), craterMat),
    bagInst,
    xInst,
    dbSmokeInst,
    new THREE.Mesh(mergeNormalized(flareParts), flareMat)
  );
  ctx.scene.add(dbGroup);
  return { group: dbGroup, flareMat };
}


export function buildBachDangGrandArmadaMacro(
  ctx: VietnamBuilderContext,
  sharedFlareMat?: THREE.MeshStandardMaterial
): { group: THREE.Group; flareMat: THREE.MeshStandardMaterial } {
  // --- M15: BachDangGrandArmadaMacro (-240, -760) ---
  const bdx = -240;
  const bdz = -760;
  const bdGroup = new THREE.Group();
  bdGroup.name = 'BachDangGrandArmadaMacro';
  const rand = mulberry32(15015);
  const flareMat =
    sharedFlareMat ??
    (() => {
      const m = new THREE.MeshStandardMaterial({
        color: '#ff3b2f',
        emissive: new THREE.Color('#ff3b2f'),
        emissiveIntensity: 1.0
      });
      m.userData.noDedupe = true;
      ctx.extraMaterials.push(m);
      return m;
    })();

  const royalSailTex =
    ctx.cachedTextures?.redEmblemSail ??
    (() => {
      const t = createRedEmblemSailTexture(256, ctx.renderer);
      ctx.extraTextures.push(t);
      return t;
    })();
  const royalSailMat = new THREE.MeshStandardMaterial({
    map: royalSailTex,
    roughness: 0.78,
    side: THREE.DoubleSide
  });
  const mistAlphaTex = createSoftRadialAlphaTexture(ctx, 64);
  const mistMat = new THREE.MeshBasicMaterial({
    color: '#dce6ee',
    alphaMap: mistAlphaTex,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  ctx.extraMaterials.push(royalSailMat, mistMat);

  // 11-Ship Armada (1 Hero 32m Flagship + 2 Twin-Beacon Fire Junks + 8 Staggered Escorts) + Secondary Fore-Sails
  const fleetDefs: Array<[number, number, number, boolean]> = [
    [0, 5, 1.45, false],
    [-68, -22, 1.05, true], [68, -20, 1.05, true],
    [-118, -46, 0.90, false], [118, -42, 0.90, false],
    [-48, -68, 0.85, false], [52, -70, 0.85, false],
    [-148, -76, 0.78, false], [146, -74, 0.78, false],
    [-92, -96, 0.72, false], [94, -95, 0.72, false]
  ];
  const makeBillowingSailGeo = (w: number, h: number, sScale: number): THREE.BufferGeometry => {
    const sg = new THREE.PlaneGeometry(w, h, 6, 6);
    const sp = sg.attributes.position;
    for (let v = 0; v < sp.count; v++) {
      const u = sp.getX(v) / w + 0.5;
      const wv = sp.getY(v) / h + 0.5;
      sp.setZ(v, Math.sin(u * Math.PI) * Math.sin(wv * Math.PI) * 0.9 * sScale);
    }
    sg.computeVertexNormals();
    return sg;
  };
  // Shared flame material hoisted outside ship loop (eliminates 10 duplicate MeshBasicMaterials!)
  const macroFlameMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  ctx.extraMaterials.push(macroFlameMat);
  for (let s = 0; s < fleetDefs.length; s++) {
    const [ox, oz, scale, twinFire] = fleetDefs[s];
    const ship = new THREE.Group();
    ship.add(new THREE.Mesh(createWarJunkHullGeometry(scale, 3), ctx.materials.darkWood));

    const sail = new THREE.Mesh(makeBillowingSailGeo(9.6 * scale, 12.8 * scale, scale), royalSailMat);
    sail.position.set(1.52 * scale, 9.0 * scale, 0);
    sail.rotation.y = Math.PI * 0.5;
    ship.add(sail);

    // Secondary Fore-Sail on fore mast (aligned cleanly to mast battens at z = 0)
    const foreSail = new THREE.Mesh(makeBillowingSailGeo(6.4 * scale, 8.6 * scale, scale), royalSailMat);
    foreSail.position.set(6.72 * scale, 6.8 * scale, 0);
    foreSail.rotation.y = Math.PI * 0.5;
    ship.add(foreSail);

    // Third Stern-Sail on stern mast (Fixes Bug R38: stern mast previously had 5 bare battens and no sail!)
    const sternSail = new THREE.Mesh(makeBillowingSailGeo(5.6 * scale, 7.6 * scale, scale), royalSailMat);
    sternSail.position.set(-4.52 * scale, 6.2 * scale, 0);
    sternSail.rotation.y = Math.PI * 0.5;
    ship.add(sternSail);

    // FIX BD-05: Flush painted Prow Ship Eyes (*Mắt Thuyền*, flat scaleZ=0.14), tall crimson mast battle pennants & deck warrior silhouettes!
    if (s === 0) {
      const eyeWhiteGeo = new THREE.SphereGeometry(0.40 * scale, 8, 5);
      eyeWhiteGeo.scale(1.35, 0.82, 0.14);
      const pupilGeo = new THREE.SphereGeometry(0.22 * scale, 7, 4);
      pupilGeo.scale(1.2, 0.78, 0.16);
      const dragonGoldParts: THREE.BufferGeometry[] = [];
      const dragonCrimsonParts: THREE.BufferGeometry[] = [];
      for (const side of [-1, 1]) {
        const ew = new THREE.Mesh(eyeWhiteGeo, ctx.materials.whitePlaster);
        ew.position.set(9.8 * scale, 2.15 * scale, side * 1.38 * scale);
        const ep = new THREE.Mesh(pupilGeo, ctx.materials.darkVoid);
        ep.position.set(9.92 * scale, 2.15 * scale, side * 1.43 * scale);
        ship.add(ew, ep);
      }
      // Wave 18 Real-Photo Upgrade (Chiến Thuyền Đại Việt Flagship): Gilded dragon-prow mane crest, snout band & crimson mouth whorl
      const lenF = 22 * scale;
      addBoxPart(dragonGoldParts, 0.95 * scale, 0.22 * scale, 0.98 * scale, lenF * 0.65, 4.78 * scale, 0);
      addBoxPart(dragonGoldParts, 0.35 * scale, 0.55 * scale, 0.98 * scale, lenF * 0.70, 4.35 * scale, 0);
      for (let m = 0; m < 3; m++) {
        addConePart(dragonGoldParts, 0.14 * scale, 0.52 * scale, 4, lenF * (0.58 - m * 0.03), (4.65 - m * 0.65) * scale, 0, 0, 0, 0.55);
      }
      addBoxPart(dragonCrimsonParts, 0.65 * scale, 0.18 * scale, 0.42 * scale, lenF * 0.70, 4.02 * scale, 0, 0, 0, -0.15);
      const dgMesh = new THREE.Mesh(mergeNormalized(dragonGoldParts), ctx.materials.gold);
      dgMesh.castShadow = false;
      const dcMesh = new THREE.Mesh(mergeNormalized(dragonCrimsonParts), ctx.materials.crimsonLacquer);
      dcMesh.castShadow = false;
      ship.add(dgMesh, dcMesh);
    }
    if (s < 3) {
      // Stern command *Trống Trận Đại Việt* war drum & crimson command banner frame atop stern castle
      const lenS = 22 * scale;
      const drumParts: THREE.BufferGeometry[] = [];
      const bannerParts: THREE.BufferGeometry[] = [];
      const drumGeo = new THREE.CylinderGeometry(0.46 * scale, 0.42 * scale, 0.85 * scale, 8);
      drumGeo.rotateZ(Math.PI * 0.5);
      drumGeo.translate(-lenS * 0.24, 3.85 * scale, 0);
      drumParts.push(drumGeo);
      addBoxPart(drumParts, 0.95 * scale, 0.58 * scale, 0.72 * scale, -lenS * 0.24, 3.45 * scale, 0);
      addBoxPart(bannerParts, 0.14 * scale, 1.35 * scale, 2.2 * scale, -lenS * 0.37, 3.85 * scale, 0);
      const drumMesh = new THREE.Mesh(mergeNormalized(drumParts), ctx.materials.darkWood);
      drumMesh.castShadow = false;
      const banMesh = new THREE.Mesh(mergeNormalized(bannerParts), ctx.materials.crimsonLacquer);
      banMesh.castShadow = false;
      ship.add(drumMesh, banMesh);
    }
    if (s < 5) {
      // Tall crimson battle pennant streaming atop main mast + 4 deck warrior silhouettes
      const pennantGeo = new THREE.ConeGeometry(0.42 * scale, 3.8 * scale, 3);
      pennantGeo.rotateZ(-Math.PI * 0.45);
      pennantGeo.translate(3.4 * scale, 16.4 * scale, 0);
      ship.add(new THREE.Mesh(pennantGeo, ctx.materials.crimsonLacquer));
      const warriorParts: THREE.BufferGeometry[] = [];
      for (let w = 0; w < 4; w++) {
        const wx = (-2.2 + w * 2.1) * scale;
        const wz = (w % 2 === 0 ? -0.95 : 0.95) * scale;
        warriorParts.push(
          new THREE.CylinderGeometry(0.14 * scale, 0.18 * scale, 1.35 * scale, 5).translate(wx, 2.05 * scale, wz),
          new THREE.ConeGeometry(0.28 * scale, 0.18 * scale, 5).translate(wx, 2.86 * scale, wz)
        );
      }
      ship.add(new THREE.Mesh(mergeNormalized(warriorParts), ctx.materials.darkWood));
    }

    // FIX BD-03: Replace static red fire spheres with forged iron fire-baskets + multi-tongue 3-color flame plumes!
    const buildFlameCluster = (rad: number): THREE.BufferGeometry => {
      const fParts: THREE.BufferGeometry[] = [];
      for (let t = 0; t < 3; t++) {
        const a = (t / 3) * Math.PI * 2;
        const c = new THREE.ConeGeometry(rad * (0.58 - t * 0.08), rad * (2.2 + t * 0.45), 5);
        c.rotateZ((t - 1) * 0.16);
        c.translate(Math.cos(a) * rad * 0.22, rad * (0.95 + t * 0.18), Math.sin(a) * rad * 0.22);
        fParts.push(paintGeometryVertexColor(c, t === 0 ? '#fff0a0' : t === 1 ? '#ff7b1a' : '#c92212'));
      }
      return mergeNormalized(fParts);
    };
    if (twinFire) {
      for (const fx of [-6.5 * scale, 7.5 * scale]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * scale, 0.16 * scale, 9.0 * scale, 6), ctx.materials.darkWood);
        pole.position.set(fx, 4.8 * scale, 0);
        const ironPan = new THREE.Mesh(new THREE.CylinderGeometry(0.68 * scale, 0.36 * scale, 0.45 * scale, 7), ctx.materials.bronze);
        ironPan.position.set(fx, 9.25 * scale, 0);
        const fire = new THREE.Mesh(buildFlameCluster(0.75 * scale), macroFlameMat);
        fire.position.set(fx, 9.45 * scale, 0);
        ship.add(pole, ironPan, fire);
      }
    } else {
      const bowFire = new THREE.Mesh(buildFlameCluster(0.48 * scale), macroFlameMat);
      bowFire.position.set(10.5 * scale, 2.1 * scale, 0);
      ship.add(bowFire);
    }

    ship.position.set(bdx + ox, VIETNAM_WATER_LEVEL, bdz + oz);
    ship.rotation.y = Math.PI * 0.5;
    bdGroup.add(ship);
    ctx.junkBoats.push({
      group: ship,
      centerX: bdx + ox,
      centerZ: bdz + oz,
      radiusX: 1.8,
      radiusZ: 1.4,
      speed: 0.21,
      phase: s * 0.95
    });
  }

  // 2 Impaled Listing & Blazing Enemy War Junks + 4 Bundled-Log Flaming Fire-Rafts (*Bè Lửa*) + Rising Dark Smoke Columns (BD-03!)
  const wreckSmokeMat = new THREE.MeshBasicMaterial({
    color: '#242220',
    alphaMap: mistAlphaTex,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const wreckFlameMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  ctx.extraMaterials.push(wreckSmokeMat, wreckFlameMat);
  const wreckCoords: Array<[number, number, number]> = [
    [-42, 66, 0.85],
    [54, 72, 0.82]
  ];
  for (const [wx, wz, sc] of wreckCoords) {
    const wreck = new THREE.Group();
    wreck.add(new THREE.Mesh(createWarJunkHullGeometry(sc, 2), ctx.materials.darkWood));
    const tornSail = new THREE.Mesh(makeBillowingSailGeo(6.8 * sc, 9.0 * sc, sc), royalSailMat);
    tornSail.position.set(1.8 * sc, 7.2 * sc, 0.3);
    tornSail.rotation.y = Math.PI * 0.5;
    wreck.add(tornSail);
    const wFlames: THREE.BufferGeometry[] = [];
    for (const [fx, fy] of [
      [0, 3.0],
      [4.5, 2.6],
      [-2.5, 3.8]
    ]) {
      for (let t = 0; t < 3; t++) {
        const fc = new THREE.ConeGeometry(0.62 * sc, (2.2 + t * 0.55) * sc, 5);
        fc.rotateZ((t - 1) * 0.2);
        fc.translate(fx * sc + (t - 1) * 0.28, fy * sc + (0.9 + t * 0.2) * sc, (t % 2 === 0 ? 0.2 : -0.2));
        wFlames.push(paintGeometryVertexColor(fc, t === 0 ? '#fff0a0' : t === 1 ? '#ff7b1a' : '#c92212'));
      }
    }
    wreck.add(new THREE.Mesh(mergeNormalized(wFlames), wreckFlameMat));
    // Dark smoke plume rising 12m above each burning enemy warship
    for (let sm = 0; sm < 3; sm++) {
      const smokeCard = new THREE.Mesh(new THREE.PlaneGeometry(5.5 + sm * 2.2, 6.0 + sm * 1.8), wreckSmokeMat);
      smokeCard.position.set(0, 6.5 + sm * 3.6, 0);
      smokeCard.rotation.y = sm * 0.9;
      wreck.add(smokeCard);
    }
    wreck.position.set(bdx + wx, VIETNAM_WATER_LEVEL - 0.3, bdz + wz);
    wreck.rotation.set(-0.18, Math.PI * 0.45, 0.34);
    bdGroup.add(wreck);
  }
  const raftParts: THREE.BufferGeometry[] = [];
  const raftFireParts: THREE.BufferGeometry[] = [];
  for (const [rx, rz] of [
    [-92, 62],
    [-12, 70],
    [28, 64],
    [98, 76]
  ]) {
    // 8 Bundled timber logs lashed together forming an authentic *Bè Lửa* fire-raft (replacing single box!)
    for (let lg = -3; lg <= 4; lg++) {
      addCylPart(raftParts, 0.18, 0.20, 5.2, 5, bdx + rx, VIETNAM_WATER_LEVEL + 0.14, bdz + rz + lg * 0.38, 0, Math.PI * 0.5);
    }
    for (let ft = 0; ft < 3; ft++) {
      const rf = new THREE.ConeGeometry(0.68 - ft * 0.10, 2.4 + ft * 0.45, 5);
      rf.rotateZ((ft - 1) * 0.18);
      rf.translate(bdx + rx + (ft - 1) * 0.45, VIETNAM_WATER_LEVEL + 1.35 + ft * 0.18, bdz + rz);
      raftFireParts.push(paintGeometryVertexColor(rf, ft === 0 ? '#fff0a0' : ft === 1 ? '#ff7b1a' : '#c92212'));
    }
  }
  bdGroup.add(
    new THREE.Mesh(mergeNormalized(raftParts), ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(raftFireParts), wreckFlameMat)
  );

  // FIX BD-01 (Macro) + Wave 18 + Round 50: 180 Authentic Hand-Hewn Bạch Đằng Ironwood Stakes (*cọc gỗ lim bịt sắt*)
  // Deep 5.6m shaft shifted -0.8m down so every stake plunges 2-3m below waterline (ZERO floating stake bottoms!)
  const logPart = new THREE.CylinderGeometry(0.16, 0.23, 5.6, 5, 1, true);
  logPart.translate(0, -0.8, 0);
  const ironTip = new THREE.ConeGeometry(0.165, 1.08, 5);
  const tipPos = ironTip.attributes.position;
  for (let ti = 0; ti < tipPos.count; ti++) {
    if (tipPos.getY(ti) > 0.32) {
      tipPos.setX(ti, tipPos.getX(ti) + 0.055); // asymmetrical hand-forged spear bevel
    }
  }
  ironTip.computeVertexNormals();
  ironTip.translate(0, 2.52, 0);
  const ironCollar = new THREE.CylinderGeometry(0.185, 0.185, 0.22, 5, 1, true);
  ironCollar.translate(0, 1.98, 0);
  const stakeMat = new THREE.MeshStandardMaterial({
    color: '#3c2d23',
    map: ctx.pbr.bark.map,
    normalMap: ctx.pbr.bark.normalMap,
    roughness: 0.80,
    metalness: 0.03
  });
  // FIX BD-04: Soft feathered water ripples around stake bases & translucent river mist (replacing harsh opaque rings & visible plane edges!)
  const foamMat = new THREE.MeshBasicMaterial({
    color: '#dce6ee',
    alphaMap: mistAlphaTex,
    transparent: true,
    opacity: 0.22,
    depthWrite: false
  });
  mistMat.opacity = 0.18;
  ctx.extraMaterials.push(stakeMat, foamMat);
  const stakeInst = new THREE.InstancedMesh(logPart, stakeMat, 180);
  // Round 50 Upgrade (1:1 ref 15_bai_coc_bach_dang.jpg): Dark forged-iron spearheads (granite ironstone, eliminating bright orange traffic-cone look)
  // & elevated charred ironwood shafts rising 1.5m-3.2m out of tidal current with explicit bounding spheres so stakes never frustum-cull!
  const ironTipInst = new THREE.InstancedMesh(mergeNormalized([ironTip, ironCollar]), ctx.materials.granite, 180);
  ironTipInst.castShadow = false;
  const foamInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.45, 1.45).rotateX(-Math.PI / 2), foamMat, 180);
  for (let i = 0; i < 180; i++) {
    const row = i % 5;
    const t = i / 179;
    const sx = bdx - 165 + t * 330 + (rand() - 0.5) * 6;
    const sz = bdz + 58 + row * 11.0 + Math.sin(t * Math.PI * 6.0) * 7.5 + (rand() - 0.5) * 4;
    const tilt = 0.24 + rand() * 0.22;
    const yVar = -0.15 + rand() * 1.15;
    const yaw = (rand() - 0.5) * 0.32;
    setInstanceMatrix(stakeInst, i, sx, VIETNAM_WATER_LEVEL + yVar, sz, tilt, yaw, 0, 1, 1, 1);
    setInstanceMatrix(ironTipInst, i, sx, VIETNAM_WATER_LEVEL + yVar, sz, tilt, yaw, 0, 1, 1, 1);
    setInstanceMatrix(foamInst, i, sx, VIETNAM_WATER_LEVEL + 0.06, sz, 0, 0, 0, 1, 1, 1);
  }
  stakeInst.instanceMatrix.needsUpdate = true;
  stakeInst.computeBoundingSphere();
  ironTipInst.instanceMatrix.needsUpdate = true;
  ironTipInst.computeBoundingSphere();
  foamInst.instanceMatrix.needsUpdate = true;
  foamInst.computeBoundingSphere();
  bdGroup.add(stakeInst, ironTipInst, foamInst);

  const mistInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(42, 9.5), mistMat, 24);
  for (let i = 0; i < 24; i++) {
    setInstanceMatrix(mistInst, i, bdx + (rand() - 0.5) * 320, 3.2 + rand() * 5.0, bdz - 20 + (rand() - 0.5) * 180, 0, (rand() - 0.5) * 0.4, 0, 1, 1, 1);
  }
  mistInst.instanceMatrix.needsUpdate = true;

  // --- 200-Item Macro Visual QC & Expansion (187–200): Bạch Đằng Grand Armada ---
  const bdExpRock: THREE.BufferGeometry[] = [];
  const bdExpWood: THREE.BufferGeometry[] = [];
  const bdExpCrimson: THREE.BufferGeometry[] = [];
  const bdExpBronze: THREE.BufferGeometry[] = [];
  const bdExpGreen: THREE.BufferGeometry[] = [];

  // 187, 199, 200: Rocky shoreline command promontory with Ngô Quyền/Trần Hưng Đạo watchtower, fire brazier & stele
  const cmdX = bdx - 155;
  const cmdZ = bdz + 22;
  const cmdRock = createSculptedRockGeometry(1590, 14.0, 5.5, 12.0, 2);
  cmdRock.translate(cmdX, VIETNAM_WATER_LEVEL + 1.8, cmdZ);
  bdExpRock.push(cmdRock);
  for (const [ox, oz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) {
    addCylPart(bdExpWood, 0.14, 0.16, 6.2, 6, cmdX + ox, VIETNAM_WATER_LEVEL + 6.0, cmdZ + oz);
  }
  const cmdRoof = createVietnameseCurvedRoofGeometry(6.4, 6.4, 3.6, 1.2, 1.8, 0.55);
  cmdRoof.translate(cmdX, VIETNAM_WATER_LEVEL + 9.1, cmdZ);
  bdExpCrimson.push(cmdRoof);
  addBoxPart(bdExpRock, 1.4, 2.4, 0.36, cmdX + 5.2, VIETNAM_WATER_LEVEL + 4.8, cmdZ + 2.0);
  addCylPart(bdExpBronze, 0.65, 0.45, 1.1, 8, cmdX - 4.5, VIETNAM_WATER_LEVEL + 4.4, cmdZ + 3.0);
  // 188 (Round 50 Upgrade): Grounded Botanical Bãi Sú Vẹt Coastal Mangrove & Left-Bank Ambush Forest
  // Strictly grounded on dry shoreline/headland terrain (gy > VIETNAM_WATER_LEVEL + 0.2) with full trunk-to-canopy contact (ZERO mid-water floating leaves!)
  const bdMangroveLeaves: THREE.BufferGeometry[] = [];
  const mangrovePalette = ['#1f4b23', '#2a5d29', '#366f30', '#427f37'];
  const appendMangroveTree = (mx: number, baseY: number, mz: number, h: number, idx: number) => {
    const r = mulberry32(16100 + idx * 37);
    // Broad mangrove root-trunk anchored into terrain with low dense coastal canopy (zero sub-pixel floating crown gap at distance!)
    addCylPart(bdExpWood, 0.24, 0.42, h * 0.62, 5, mx, baseY + h * 0.26, mz);
    for (let b = 0; b < 3; b++) {
      const ang = r() * Math.PI * 2 + (b / 3) * Math.PI * 2;
      const reach = h * (0.16 + r() * 0.08);
      const cx = mx + Math.cos(ang) * reach;
      const cz = mz + Math.sin(ang) * reach;
      const cy = baseY + h * (0.42 + r() * 0.12);
      const span = h * (0.52 + r() * 0.14);
      const hex = mangrovePalette[(idx + b) % mangrovePalette.length];
      for (let k = 0; k < 3; k++) {
        const card = new THREE.PlaneGeometry(span, span * 0.84);
        card.rotateX((r() - 0.5) * 0.26);
        card.rotateY(ang + k * (Math.PI / 3));
        card.translate(cx, cy, cz);
        bdMangroveLeaves.push(paintGeometryVertexColor(card, hex));
      }
      const cap = new THREE.PlaneGeometry(span * 0.94, span * 0.94);
      cap.rotateX(-Math.PI * 0.5);
      cap.translate(cx, cy + span * 0.12, cz);
      bdMangroveLeaves.push(paintGeometryVertexColor(cap, hex));
    }
  };
  // Clothe the left-bank Bạch Đằng ambush shoreline & hillslope (-450..-290, -760..-640) strictly where terrain is above waterline
  for (let hIdx = 0; hIdx < 42; hIdx++) {
    const gx = bdx - 210 + (hIdx % 7) * 24 + ((hIdx * 7) % 9);
    const gz = bdz - 20 + Math.floor(hIdx / 7) * 24 + ((hIdx * 5) % 8);
    const gy = ctx.getHeight(gx, gz);
    if (gy > VIETNAM_WATER_LEVEL + 0.25) {
      appendMangroveTree(gx, gy - 0.5, gz, 9.0 + (hIdx % 4) * 2.4, 100 + hIdx);
    }
  }
  // Grounded mangrove grove right atop the rocky command promontory (cmdX, cmdZ)
  for (let m = 0; m < 6; m++) {
    const ang = (m / 6) * Math.PI * 2;
    const mx = cmdX + Math.cos(ang) * 9.5;
    const mz = cmdZ + Math.sin(ang) * 8.0;
    appendMangroveTree(mx, VIETNAM_WATER_LEVEL + 2.4, mz, 6.2 + (m % 2) * 1.4, m);
  }
  if (bdMangroveLeaves.length > 0) {
    const bdLeafMat = new THREE.MeshStandardMaterial({
      map: ctx.pbr.leafAtlas,
      alphaTest: 0.40,
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.0,
      side: THREE.DoubleSide
    });
    ctx.extraMaterials.push(bdLeafMat);
    const bdLeafMesh = new THREE.Mesh(mergeNormalized(bdMangroveLeaves), bdLeafMat);
    bdLeafMesh.name = 'BachDangMangroveCanopy';
    bdLeafMesh.castShadow = false;
    bdGroup.add(bdLeafMesh);
  }
  // 189: 4 Thuyền Nan & Thuyền Câu Móc grappling-hook boarding skiffs
  for (const [sx, sz] of [[-32, 28], [34, 30], [-78, 12], [78, 14]] as Array<[number, number]>) {
    const skiff = mergeNormalized(createTaperedSampanHullParts(5.4, 1.25, 0.42));
    skiff.rotateY(0.35);
    skiff.translate(bdx + sx, VIETNAM_WATER_LEVEL + 0.04, bdz + sz);
    bdExpWood.push(skiff);
  }
  // 190 & 191 & 194 & 195: War drums, wooden archer shields, command pennants & anchor on flagship/escorts
  for (let s = 0; s < 5; s++) {
    const [ox, oz, scale] = fleetDefs[s];
    const sx = bdx + ox;
    const sz = bdz + oz;
    addCylPart(bdExpBronze, 0.45 * scale, 0.45 * scale, 0.72 * scale, 8, sx, VIETNAM_WATER_LEVEL + 2.0 * scale, sz);
    for (let sh = -3; sh <= 3; sh++) {
      for (const side of [-1, 1]) {
        addBoxPart(bdExpCrimson, 0.12 * scale, 0.65 * scale, 0.55 * scale, sx + side * 1.45 * scale, VIETNAM_WATER_LEVEL + 1.65 * scale, sz + sh * 1.1 * scale);
      }
    }
  }
  // 192 & 193 & 196: 24 extra Cọc Gỗ Lim stakes on exposed sandbars, floating charred debris & rocky tidal reefs
  for (let k = 0; k < 24; k++) {
    const kx = bdx - 110 + (k / 23) * 220;
    const kz = bdz + 68 + (k % 3) * 6.5;
    addCylPart(bdExpWood, 0.14, 0.20, 3.6, 5, kx, VIETNAM_WATER_LEVEL + 0.85, kz, 0.38, 0);
  }
  for (let d = 0; d < 8; d++) {
    addBoxPart(bdExpWood, 2.8, 0.18, 0.42, bdx - 48 + d * 14, VIETNAM_WATER_LEVEL + 0.04, bdz + 70 + (d % 2) * 8, d * 0.7);
  }
  for (const [rx, rz] of [[-145, 58], [-128, 74], [138, 62]] as Array<[number, number]>) {
    bdExpRock.push(createSculptedRockGeometry(1650 + rx, 6.2, 2.2, 5.2, 1).translate(bdx + rx, VIETNAM_WATER_LEVEL + 0.4, bdz + rz));
  }

  // --- Wave 2 Macro Visual QC & Expansion (387–400): Bạch Đằng Ngô Quyền Pavilion, Signal Towers & Fortification ---
  // 387 & 391: Lầu Chỉ Huy Ngô Quyền (2-tier elevated command pavilion) & war-drum/gong signal dais
  const nqX = cmdX + 9.5;
  const nqZ = cmdZ - 4.5;
  addBoxPart(bdExpRock, 9.6, 2.2, 7.6, nqX, VIETNAM_WATER_LEVEL + 3.2, nqZ);
  addBoxPart(bdExpWood, 7.6, 2.8, 5.6, nqX, VIETNAM_WATER_LEVEL + 5.7, nqZ);
  addBoxPart(bdExpCrimson, 8.2, 0.32, 6.2, nqX, VIETNAM_WATER_LEVEL + 7.2, nqZ);
  addBoxPart(bdExpCrimson, 5.4, 2.2, 4.2, nqX, VIETNAM_WATER_LEVEL + 8.45, nqZ);
  addConePart(bdExpCrimson, 5.2, 2.1, 4, nqX, VIETNAM_WATER_LEVEL + 10.6, nqZ, Math.PI * 0.25);
  addBoxPart(bdExpWood, 3.6, 0.55, 3.2, nqX + 7.2, VIETNAM_WATER_LEVEL + 4.4, nqZ + 2.5);
  addCylPart(bdExpBronze, 0.65, 0.65, 0.85, 6, nqX + 7.2, VIETNAM_WATER_LEVEL + 5.2, nqZ + 2.5, 0, Math.PI * 0.5);
  // 388: 2 Tall Coastal Signal Fire Towers (Tháp Lửa Hiệu Bạch Đằng) on western & eastern headlands
  for (const [tx, tz] of [[cmdX - 14, cmdZ - 6], [bdx + 148, bdz + 26]] as Array<[number, number]>) {
    addBoxPart(bdExpRock, 5.6, 2.6, 5.6, tx, VIETNAM_WATER_LEVEL + 1.3, tz);
    for (const [ox, oz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
      addCylPart(bdExpWood, 0.14, 0.18, 7.8, 5, tx + ox, VIETNAM_WATER_LEVEL + 6.4, tz + oz);
    }
    addBoxPart(bdExpWood, 4.4, 0.35, 4.4, tx, VIETNAM_WATER_LEVEL + 10.4, tz);
    addCylPart(bdExpBronze, 0.95, 0.65, 0.9, 6, tx, VIETNAM_WATER_LEVEL + 11.0, tz);
    addConePart(bdExpCrimson, 0.72, 1.45, 5, tx, VIETNAM_WATER_LEVEL + 12.1, tz);
  }
  // 389, 395, 397, 400: Coastal Fortification timber palisade wall, 6 crimson banners, 2 crossbow stands & camp gateway
  addBoxPart(bdExpRock, 36.0, 2.2, 2.8, cmdX + 4.0, VIETNAM_WATER_LEVEL + 2.2, cmdZ + 11.5);
  for (let p = 0; p < 12; p++) {
    addCylPart(bdExpWood, 0.14, 0.22, 3.6, 5, cmdX - 12.5 + p * 3.0, VIETNAM_WATER_LEVEL + 4.4, cmdZ + 11.5);
  }
  for (let f = 0; f < 6; f++) {
    const fx = cmdX - 10.0 + f * 5.6;
    addCylPart(bdExpWood, 0.06, 0.08, 4.8, 5, fx, VIETNAM_WATER_LEVEL + 5.8, cmdZ + 10.8);
    addBoxPart(bdExpCrimson, 1.25, 0.85, 0.08, fx + 0.65, VIETNAM_WATER_LEVEL + 7.6, cmdZ + 10.8);
  }
  for (const cxOff of [-6.0, 6.0]) {
    addBoxPart(bdExpWood, 1.8, 0.85, 1.4, cmdX + cxOff, VIETNAM_WATER_LEVEL + 3.8, cmdZ + 9.2);
    addBoxPart(bdExpBronze, 2.2, 0.14, 0.18, cmdX + cxOff, VIETNAM_WATER_LEVEL + 4.35, cmdZ + 9.2);
  }
  addCylPart(bdExpWood, 0.22, 0.26, 5.6, 6, cmdX - 3.2, VIETNAM_WATER_LEVEL + 5.2, cmdZ - 11.5);
  addCylPart(bdExpWood, 0.22, 0.26, 5.6, 6, cmdX + 3.2, VIETNAM_WATER_LEVEL + 5.2, cmdZ - 11.5);
  addBoxPart(bdExpCrimson, 7.8, 0.85, 1.1, cmdX, VIETNAM_WATER_LEVEL + 7.9, cmdZ - 11.5);
  // 390, 392, 393, 394, 396, 398, 399: Stake-prep dock, tidal watchtower, boarding pier, iron-tip forge, 2 reserve fire-rafts, 12 oblique channel stakes & 2 scout canoes
  addBoxPart(bdExpWood, 12.0, 0.28, 3.8, cmdX + 22.0, VIETNAM_WATER_LEVEL + 1.2, cmdZ + 12.5);
  addBoxPart(bdExpRock, 2.2, 1.4, 1.8, cmdX + 19.5, VIETNAM_WATER_LEVEL + 2.0, cmdZ + 11.5);
  addConePart(bdExpCrimson, 0.35, 0.65, 5, cmdX + 19.5, VIETNAM_WATER_LEVEL + 3.0, cmdZ + 11.5);
  addBoxPart(bdExpWood, 2.6, 0.24, 11.0, cmdX + 4.0, VIETNAM_WATER_LEVEL + 1.0, cmdZ + 18.5);
  // 392: Tidal watchtower in eastern mangrove marsh
  const twX = bdx + 122;
  const twZ = bdz + 44;
  for (const [ox, oz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) {
    addCylPart(bdExpWood, 0.09, 0.12, 6.2, 5, twX + ox, VIETNAM_WATER_LEVEL + 3.1, twZ + oz);
  }
  addBoxPart(bdExpWood, 3.0, 0.24, 3.0, twX, VIETNAM_WATER_LEVEL + 5.4, twZ);
  addConePart(bdExpCrimson, 2.4, 1.2, 4, twX, VIETNAM_WATER_LEVEL + 6.75, twZ, Math.PI * 0.25);
  // 396 & 399: 2 Reserve fire-rafts & 2 scout canoes
  for (const rxOff of [26.0, 32.0]) {
    addBoxPart(bdExpWood, 4.4, 0.35, 2.4, cmdX + rxOff, VIETNAM_WATER_LEVEL + 0.18, cmdZ + 18.5);
  }
  for (const [sx, sz] of [[bdx - 132, bdz + 52], [bdx + 112, bdz + 56]] as Array<[number, number]>) {
    addBoxPart(bdExpWood, 4.8, 0.32, 0.95, sx, VIETNAM_WATER_LEVEL + 0.14, sz, 0.42);
  }
  // 398: 12 Shorter oblique tidal-edge iron-tipped stakes
  for (let k = 0; k < 12; k++) {
    const kx = bdx + 55 + k * 6.5;
    const kz = bdz + 46 + (k % 3) * 4.5;
    addCylPart(bdExpWood, 0.10, 0.16, 2.6, 5, kx, VIETNAM_WATER_LEVEL + 0.65, kz, 0.44, 0);
  }

  // --- Wave 3 Macro Visual QC & Expansion (773–800): War-Junk Fleet Details, Tidal Stake Rows & Coastal Bastions ---
  const w3BdRock: THREE.BufferGeometry[] = [];
  const w3BdWood: THREE.BufferGeometry[] = [];
  const w3BdCrimson: THREE.BufferGeometry[] = [];
  const w3BdBronze: THREE.BufferGeometry[] = [];
  const w3BdGreen: THREE.BufferGeometry[] = [];
  const bdBronzeMat = ctx.materials.bronzePatina ?? ctx.materials.bronze;
  const bdGreenMat = ctx.materials.bambooWeave ?? ctx.materials.ochreSand ?? ctx.materials.stone;
  // 773–776: War-junk stern castle extensions, steering-sweep/rudders, foredeck crossbow bulwarks & spare sail-yard rack
  for (const [jx, jz] of [[bdx - 42, bdz + 18], [bdx + 38, bdz + 16]] as Array<[number, number]>) {
    addBoxPart(w3BdWood, 11.2, 1.45, 3.4, jx, VIETNAM_WATER_LEVEL + 0.72, jz);
    addBoxPart(w3BdCrimson, 3.6, 1.85, 3.0, jx - 3.6, VIETNAM_WATER_LEVEL + 2.25, jz);
    addW3HipRoof(w3BdCrimson, w3BdBronze, 4.2, 3.5, VIETNAM_WATER_LEVEL + 3.18, 0.85, jx - 3.6, jz);
    // 774: Steering sweep & rudder
    addBoxPart(w3BdWood, 3.8, 0.18, 0.24, jx - 6.4, VIETNAM_WATER_LEVEL + 0.95, jz, 0, 0, 0.38);
    // 775: Foredeck crossbow bulwark
    addBoxPart(w3BdWood, 1.6, 1.15, 2.6, jx + 4.4, VIETNAM_WATER_LEVEL + 1.85, jz);
    addBoxPart(w3BdBronze, 1.8, 0.14, 0.18, jx + 4.8, VIETNAM_WATER_LEVEL + 2.48, jz);
  }
  addBoxPart(w3BdWood, 6.4, 1.25, 0.85, cmdX + 16.0, VIETNAM_WATER_LEVEL + 1.82, cmdZ + 12.5);
  for (const rxOff of [-2.8, 0, 2.8]) {
    addW3GroundedCol(w3BdWood, 0.10, 0.12, VIETNAM_WATER_LEVEL + 1.82, VIETNAM_WATER_LEVEL - 0.6, 5, cmdX + 16.0 + rxOff, cmdZ + 12.5);
  }
  // 777–779: Western ambush stake row (10), central bottleneck wedge (10) & submerged mud-bar stake-tips (8)
  for (let k = 0; k < 10; k++) {
    const wx = bdx - 92 + k * 6.2;
    const wz = bdz + 22 + (k % 2) * 4.5;
    addCylPart(w3BdWood, 0.11, 0.18, 3.8, 5, wx, VIETNAM_WATER_LEVEL + 0.95, wz, 0.36, 0);
    addConePart(w3BdBronze, 0.13, 0.55, 5, wx, VIETNAM_WATER_LEVEL + 2.85, wz + 0.65, 0, 0.36, 0);
    const cxSt = bdx - 18 + k * 4.2;
    const czSt = bdz + 38 + (k % 3) * 3.4;
    addCylPart(w3BdWood, 0.10, 0.16, 3.2, 5, cxSt, VIETNAM_WATER_LEVEL + 0.72, czSt, 0.42, 0);
    addConePart(w3BdBronze, 0.12, 0.45, 5, cxSt, VIETNAM_WATER_LEVEL + 2.28, czSt + 0.62, 0, 0.42, 0);
  }
  for (let k = 0; k < 8; k++) {
    addConePart(w3BdBronze, 0.14, 0.85, 5, bdx - 48 + k * 14.0, VIETNAM_WATER_LEVEL + 0.25, bdz + 54 + (k % 2) * 3.2, 0, 0.38, 0);
  }
  // 780–783: Western & eastern stone coastal beacon bastions, oil-jar & pitch depot & signal-flag gantry
  for (const [tx, tz] of [[cmdX - 14, cmdZ - 6], [bdx + 148, bdz + 26]] as Array<[number, number]>) {
    addW3Plinth(w3BdRock, 8.8, 8.8, VIETNAM_WATER_LEVEL + 2.8, VIETNAM_WATER_LEVEL - 0.5, tx, tz);
    addBoxPart(w3BdRock, 9.2, 0.85, 0.55, tx, VIETNAM_WATER_LEVEL + 3.2, tz + 4.1);
    addBoxPart(w3BdRock, 9.2, 0.85, 0.55, tx, VIETNAM_WATER_LEVEL + 3.2, tz - 4.1);
  }
  for (let j = 0; j < 4; j++) {
    addCylPart(w3BdCrimson, 0.28, 0.24, 0.62, 6, cmdX - 10.5 + (j % 2) * 0.85, VIETNAM_WATER_LEVEL + 3.1, cmdZ - 3.5 + Math.floor(j / 2) * 0.85);
  }
  addW3GroundedCol(w3BdWood, 0.12, 0.16, VIETNAM_WATER_LEVEL + 11.2, VIETNAM_WATER_LEVEL + 2.2, 5, cmdX - 6.5, cmdZ - 2.5);
  addBoxPart(w3BdWood, 4.4, 0.16, 0.16, cmdX - 6.5, VIETNAM_WATER_LEVEL + 9.8, cmdZ - 2.5);
  addBoxPart(w3BdCrimson, 1.4, 1.9, 0.08, cmdX - 8.2, VIETNAM_WATER_LEVEL + 8.8, cmdZ - 2.5);
  addBoxPart(w3BdBronze, 1.4, 1.9, 0.08, cmdX - 4.8, VIETNAM_WATER_LEVEL + 8.8, cmdZ - 2.5);
  // 784–788: War-council tent pavilion, tide strategy table, 3 weapon racks, shield wall rack & supply jetty (shifted to cmdX-8.5, cmdZ+3.0 clear of watchtower 187 & Lầu Chỉ Huy Ngô Quyền 387!)
  const wcX = cmdX - 8.5;
  const wcZ = cmdZ + 3.0;
  addW3Plinth(w3BdRock, 7.6, 5.8, VIETNAM_WATER_LEVEL + 3.4, VIETNAM_WATER_LEVEL + 0.8, wcX, wcZ);
  for (const [ox, oz] of [[-3.1, -2.2], [3.1, -2.2], [-3.1, 2.2], [3.1, 2.2]]) {
    addW3GroundedCol(w3BdCrimson, 0.12, 0.14, VIETNAM_WATER_LEVEL + 6.45, VIETNAM_WATER_LEVEL + 3.4, 5, wcX + ox, wcZ + oz);
  }
  addW3HipRoof(w3BdCrimson, w3BdBronze, 8.4, 6.6, VIETNAM_WATER_LEVEL + 6.45, 1.45, wcX, wcZ);
  addBoxPart(w3BdWood, 2.8, 0.88, 1.6, wcX, VIETNAM_WATER_LEVEL + 3.84, wcZ);
  addW3Plinth(w3BdRock, 9.6, 2.4, VIETNAM_WATER_LEVEL + 3.25, VIETNAM_WATER_LEVEL + 0.5, cmdX + 7.7, cmdZ + 6.5);
  for (let r = 0; r < 3; r++) {
    addBoxPart(w3BdWood, 2.2, 1.55, 0.42, cmdX + 4.5 + r * 3.2, VIETNAM_WATER_LEVEL + 4.0, cmdZ + 6.5);
    addBoxPart(w3BdBronze, 0.10, 2.2, 0.10, cmdX + 4.5 + r * 3.2, VIETNAM_WATER_LEVEL + 4.4, cmdZ + 6.5);
  }
  addBoxPart(w3BdCrimson, 3.2, 1.15, 0.35, cmdX - 5.5, VIETNAM_WATER_LEVEL + 3.8, cmdZ + 6.5);
  addBoxPart(w3BdWood, 8.4, 0.28, 3.2, cmdX - 18.0, VIETNAM_WATER_LEVEL + 1.25, cmdZ + 14.5);
  for (const [pxOff, pzOff] of [[-3.6, -1.2], [0, -1.2], [3.6, -1.2], [-3.6, 1.2], [0, 1.2], [3.6, 1.2]]) {
    addW3GroundedCol(w3BdWood, 0.10, 0.12, VIETNAM_WATER_LEVEL + 1.25, VIETNAM_WATER_LEVEL - 0.8, 5, cmdX - 18.0 + pxOff, cmdZ + 14.5 + pzOff);
  }
  for (let b = 0; b < 4; b++) addCylPart(w3BdWood, 0.36, 0.38, 0.82, 6, cmdX - 20.5 + b * 1.1, VIETNAM_WATER_LEVEL + 1.8, cmdZ + 14.5);
  // 789–800: Stake pile-driver frame, forge anvil/trough, tide-gauge pole, grappling-hook rack, 2 palisade corner turrets, entry bridge/barriers, promontory retaining stairs, bronze horn/drum stand, mangrove ambush skiff shelter, charred mast flotsam, victory stele canopy & ceremonial bronze incense tripod
  for (const [ox, oz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) {
    addW3GroundedCol(w3BdWood, 0.10, 0.12, VIETNAM_WATER_LEVEL + 6.2, VIETNAM_WATER_LEVEL - 0.6, 5, cmdX + 25.0 + ox, cmdZ + 12.5 + oz);
  }
  addBoxPart(w3BdBronze, 1.4, 1.1, 1.4, cmdX + 25.0, VIETNAM_WATER_LEVEL + 4.6, cmdZ + 12.5);
  addW3Plinth(w3BdRock, 3.8, 2.4, VIETNAM_WATER_LEVEL + 1.65, VIETNAM_WATER_LEVEL - 0.5, cmdX + 16.8, cmdZ + 11.5);
  addBoxPart(w3BdBronze, 0.85, 0.65, 0.45, cmdX + 17.5, VIETNAM_WATER_LEVEL + 2.0, cmdZ + 11.5);
  addBoxPart(w3BdRock, 1.4, 0.55, 0.85, cmdX + 16.0, VIETNAM_WATER_LEVEL + 1.85, cmdZ + 11.5);
  addW3GroundedCol(w3BdWood, 0.08, 0.10, VIETNAM_WATER_LEVEL + 5.8, VIETNAM_WATER_LEVEL - 0.8, 5, twX + 2.6, twZ);
  addBoxPart(w3BdWood, 2.6, 1.35, 0.45, cmdX + 4.0, VIETNAM_WATER_LEVEL + 1.75, cmdZ + 15.5);
  for (const side of [-1, 1]) {
    addW3Plinth(w3BdRock, 4.0, 4.0, VIETNAM_WATER_LEVEL + 2.0, VIETNAM_WATER_LEVEL - 0.5, cmdX + 4.0 + side * 18.0, cmdZ + 11.5);
    addBoxPart(w3BdWood, 3.6, 4.4, 3.6, cmdX + 4.0 + side * 18.0, VIETNAM_WATER_LEVEL + 4.2, cmdZ + 11.5);
  }
  addBoxPart(w3BdWood, 4.4, 0.26, 4.8, cmdX, VIETNAM_WATER_LEVEL + 2.4, cmdZ - 14.2);
  for (const [ox, oz] of [[-1.9, -2.0], [1.9, -2.0], [-1.9, 2.0], [1.9, 2.0]]) {
    addW3GroundedCol(w3BdWood, 0.12, 0.14, VIETNAM_WATER_LEVEL + 2.4, VIETNAM_WATER_LEVEL - 0.6, 5, cmdX + ox, cmdZ - 14.2 + oz);
  }
  for (let st = 0; st < 4; st++) {
    addW3Plinth(w3BdRock, 4.2, 0.95, VIETNAM_WATER_LEVEL + 2.0 + st * 0.45, VIETNAM_WATER_LEVEL + 0.5, nqX, nqZ + 6.8 - st * 0.85);
  }
  addW3Plinth(w3BdRock, 2.6, 1.8, VIETNAM_WATER_LEVEL + 4.2, VIETNAM_WATER_LEVEL + 0.8, nqX + 10.5, nqZ + 2.5);
  addBoxPart(w3BdWood, 1.8, 0.95, 0.85, nqX + 10.5, VIETNAM_WATER_LEVEL + 4.65, nqZ + 2.5);
  addConePart(w3BdBronze, 0.28, 1.25, 5, nqX + 10.5, VIETNAM_WATER_LEVEL + 5.35, nqZ + 2.5, 0, 0, Math.PI * 0.42);
  const shX = bdx + 104;
  const shZ = bdz + 54;
  for (const [ox, oz] of [[-2.2, -1.2], [2.2, -1.2], [-2.2, 1.2], [2.2, 1.2]]) {
    addW3GroundedCol(w3BdWood, 0.08, 0.10, VIETNAM_WATER_LEVEL + 2.6, VIETNAM_WATER_LEVEL - 0.5, 5, shX + ox, shZ + oz);
  }
  addBoxPart(w3BdGreen, 5.2, 0.24, 3.2, shX, VIETNAM_WATER_LEVEL + 2.68, shZ);
  addCylPart(w3BdWood, 0.16, 0.22, 7.6, 5, bdx - 26, VIETNAM_WATER_LEVEL + 0.55, bdz + 10, 0.4, 1.15);
  addW3Plinth(w3BdRock, 3.8, 3.2, VIETNAM_WATER_LEVEL + 3.1, VIETNAM_WATER_LEVEL + 0.5, cmdX + 14.5, cmdZ + 4.5);
  for (const [ox, oz] of [[-1.4, -1.1], [1.4, -1.1], [-1.4, 1.1], [1.4, 1.1]]) {
    addW3GroundedCol(w3BdWood, 0.10, 0.12, VIETNAM_WATER_LEVEL + 6.4, VIETNAM_WATER_LEVEL + 3.0, 5, cmdX + 14.5 + ox, cmdZ + 4.5 + oz);
  }
  addW3HipRoof(w3BdCrimson, w3BdBronze, 3.6, 3.0, VIETNAM_WATER_LEVEL + 6.4, 0.95, cmdX + 14.5, cmdZ + 4.5);
  addW3Plinth(w3BdRock, 1.8, 1.8, VIETNAM_WATER_LEVEL + 4.25, VIETNAM_WATER_LEVEL + 0.8, nqX, nqZ + 4.6);
  addCylPart(w3BdBronze, 0.72, 0.54, 1.25, 6, nqX, VIETNAM_WATER_LEVEL + 4.85, nqZ + 4.6);

  addWave3Mesh(bdGroup, w3BdRock, ctx.materials.granite);
  addWave3Mesh(bdGroup, w3BdWood, ctx.materials.darkWood);
  addWave3Mesh(bdGroup, w3BdCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(bdGroup, w3BdBronze, bdBronzeMat);
  addWave3Mesh(bdGroup, w3BdGreen, bdGreenMat);

  // --- Wave 4 Macro Visual QC & Outer Expansion (1173–1200): Stake-Sharpening Yard, Forge Shed, Signal-Drum Tower & Victory Stele Pavilion ---
  const w4BdRock: THREE.BufferGeometry[] = [];
  const w4BdWood: THREE.BufferGeometry[] = [];
  const w4BdCrimson: THREE.BufferGeometry[] = [];
  const w4BdBronze: THREE.BufferGeometry[] = [];
  const w4BdGreen: THREE.BufferGeometry[] = [];
  // 1173–1177: Stake-sharpening yard (cmdX - 24, cmdZ + 14), forge shed, tidal-clock sundial, eastern signal-drum tower & crossbow arsenal tent
  const syX = cmdX - 24;
  const syZ = cmdZ + 14;
  addW3Plinth(w4BdRock, 8.6, 5.4, VIETNAM_WATER_LEVEL + 2.4, VIETNAM_WATER_LEVEL + 0.2, syX, syZ);
  for (let s = -1; s <= 1; s++) addCylPart(w4BdWood, 0.14, 0.18, 4.8, 5, syX, VIETNAM_WATER_LEVEL + 2.85, syZ + s * 1.1, 0, Math.PI * 0.5);
  const fgX = cmdX - 24;
  const fgZ = cmdZ - 4;
  addW3Plinth(w4BdRock, 5.4, 4.4, VIETNAM_WATER_LEVEL + 2.6, VIETNAM_WATER_LEVEL + 0.2, fgX, fgZ);
  for (const [ox, oz] of [[-2.1, -1.6], [2.1, -1.6], [-2.1, 1.6], [2.1, 1.6]]) addW3GroundedCol(w4BdWood, 0.10, 0.12, VIETNAM_WATER_LEVEL + 5.2, VIETNAM_WATER_LEVEL + 2.6, 5, fgX + ox, fgZ + oz);
  addW3HipRoof(w4BdCrimson, w4BdBronze, 6.2, 5.2, VIETNAM_WATER_LEVEL + 5.2, 1.15, fgX, fgZ);
  addBoxPart(w4BdRock, 1.4, 1.15, 1.2, fgX, VIETNAM_WATER_LEVEL + 3.18, fgZ);
  addW3GroundedPost(w4BdRock, 0.55, 0.55, VIETNAM_WATER_LEVEL + 4.4, VIETNAM_WATER_LEVEL + 2.0, cmdX - 16, cmdZ + 20);
  addConePart(w4BdBronze, 0.35, 0.65, 4, cmdX - 16, VIETNAM_WATER_LEVEL + 4.72, cmdZ + 20);
  const sdX = bdx + 136;
  const sdZ = bdz + 38;
  for (const [ox, oz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) addW3GroundedCol(w4BdWood, 0.12, 0.14, VIETNAM_WATER_LEVEL + 6.4, VIETNAM_WATER_LEVEL - 0.6, 5, sdX + ox, sdZ + oz);
  addBoxPart(w4BdWood, 3.8, 0.24, 3.8, sdX, VIETNAM_WATER_LEVEL + 4.2, sdZ);
  addCylPart(w4BdCrimson, 0.65, 0.65, 0.95, 6, sdX, VIETNAM_WATER_LEVEL + 5.05, sdZ, 0, Math.PI * 0.5);
  addW3HipRoof(w4BdCrimson, w4BdBronze, 4.6, 4.6, VIETNAM_WATER_LEVEL + 6.4, 1.15, sdX, sdZ);
  const arBdX = cmdX + 22;
  const arBdZ = cmdZ - 4;
  addW3Plinth(w4BdRock, 5.2, 4.0, VIETNAM_WATER_LEVEL + 2.8, VIETNAM_WATER_LEVEL + 0.2, arBdX, arBdZ);
  for (const [ox, oz] of [[-2.0, -1.5], [2.0, -1.5], [-2.0, 1.5], [2.0, 1.5]]) addW3GroundedCol(w4BdCrimson, 0.10, 0.12, VIETNAM_WATER_LEVEL + 5.3, VIETNAM_WATER_LEVEL + 2.8, 5, arBdX + ox, arBdZ + oz);
  addW3HipRoof(w4BdCrimson, w4BdBronze, 6.0, 4.8, VIETNAM_WATER_LEVEL + 5.3, 1.15, arBdX, arBdZ);
  // 1178–1186: Careening cradle, scout-boat jetty, Victory Stele Pavilion (cmdX + 26, cmdZ + 18), pile-driver frame, firewood pyramid, 6 tidal poles, water-clock, ram-prow bench & 6 crimson war-banners
  addBoxPart(w4BdWood, 7.2, 0.45, 2.2, cmdX - 36, VIETNAM_WATER_LEVEL + 0.65, cmdZ + 20, 0.15, 0, 0.18);
  addBoxPart(w4BdWood, 2.4, 0.22, 10.5, bdx + 128, VIETNAM_WATER_LEVEL + 0.72, bdz + 56);
  const vsBdX = cmdX + 26;
  const vsBdZ = cmdZ + 18;
  addW3Plinth(w4BdRock, 5.4, 4.8, VIETNAM_WATER_LEVEL + 2.8, VIETNAM_WATER_LEVEL + 0.2, vsBdX, vsBdZ);
  for (const [ox, oz] of [[-2.0, -1.7], [2.0, -1.7], [-2.0, 1.7], [2.0, 1.7]]) addW3GroundedCol(w4BdCrimson, 0.11, 0.13, VIETNAM_WATER_LEVEL + 5.8, VIETNAM_WATER_LEVEL + 2.8, 5, vsBdX + ox, vsBdZ + oz);
  addBoxPart(w4BdRock, 1.35, 2.25, 0.36, vsBdX, VIETNAM_WATER_LEVEL + 3.92, vsBdZ);
  addW3HipRoof(w4BdCrimson, w4BdBronze, 6.2, 5.6, VIETNAM_WATER_LEVEL + 5.8, 1.25, vsBdX, vsBdZ);
  for (let p = 0; p < 3; p++) {
    const pa = (p / 3) * Math.PI * 2;
    addCylPart(w4BdWood, 0.10, 0.14, 5.8, 5, cmdX + 18 + Math.cos(pa) * 1.4, VIETNAM_WATER_LEVEL + 2.4, cmdZ + 28 + Math.sin(pa) * 1.4, 0.22, pa);
  }
  addConePart(w4BdWood, 1.35, 1.65, 5, cmdX - 10, VIETNAM_WATER_LEVEL + 3.6, cmdZ + 18);
  for (let t = 0; t < 6; t++) addW3GroundedCol(w4BdWood, 0.06, 0.08, VIETNAM_WATER_LEVEL + 2.2, VIETNAM_WATER_LEVEL - 0.8, 4, bdx - 75 + t * 28, bdz + 48);
  addBoxPart(w4BdWood, 1.25, 0.85, 0.85, wcX + 4.8, VIETNAM_WATER_LEVEL + 3.82, wcZ);
  addCylPart(w4BdBronze, 0.28, 0.22, 0.65, 5, wcX + 4.8, VIETNAM_WATER_LEVEL + 4.55, wcZ);
  addBoxPart(w4BdWood, 3.2, 0.85, 0.95, syX + 5.2, VIETNAM_WATER_LEVEL + 2.82, syZ);
  for (let b = 0; b < 6; b++) {
    const bx = cmdX - 28 + b * 11.5;
    addW3GroundedCol(w4BdWood, 0.06, 0.08, VIETNAM_WATER_LEVEL + 8.4, VIETNAM_WATER_LEVEL + 2.5, 5, bx, cmdZ - 14);
    addBoxPart(w4BdCrimson, 1.25, 2.1, 0.08, bx + 0.65, VIETNAM_WATER_LEVEL + 7.1, cmdZ - 14);
  }
  // 1187–1200: 4 mooring bollards, floating fire-boom, bamboo mantlets, 2 pitch cauldrons, oar rack, rock cairn beacon, supply barrels, retaining steps, signal gong, mangrove duckboard, anchor-stone, 4 pier lanterns, Trần Triều stele & Grand Estuary Overlook Terrace
  for (let m = 0; m < 4; m++) addW3GroundedPost(w4BdRock, 0.34, 0.34, VIETNAM_WATER_LEVEL + 2.2, VIETNAM_WATER_LEVEL + 0.2, cmdX + 12 + m * 3.8, cmdZ + 14);
  for (let b = 0; b < 4; b++) addCylPart(w4BdWood, 0.22, 0.22, 4.2, 5, bdx + 88 + b * 4.8, VIETNAM_WATER_LEVEL + 0.14, bdz + 34, 0, Math.PI * 0.5);
  for (let m = 0; m < 4; m++) addBoxPart(w4BdGreen, 2.2, 1.45, 0.24, cmdX - 18 + m * 2.8, VIETNAM_WATER_LEVEL + 3.2, cmdZ + 22, 0, -0.25, 0);
  for (const s of [-1, 1]) addCylPart(w4BdBronze, 0.48, 0.36, 0.72, 6, arBdX + s * 3.8, VIETNAM_WATER_LEVEL + 3.16, arBdZ + 3.2);
  addBoxPart(w4BdWood, 3.2, 1.25, 0.55, cmdX + 12, VIETNAM_WATER_LEVEL + 2.2, cmdZ + 20);
  addConePart(w4BdRock, 1.65, 2.4, 5, bdx + 144, VIETNAM_WATER_LEVEL + 1.2, bdz + 52);
  addCylPart(w4BdBronze, 0.52, 0.36, 0.55, 5, bdx + 144, VIETNAM_WATER_LEVEL + 2.55, bdz + 52);
  for (let c = 0; c < 3; c++) addCylPart(w4BdWood, 0.36, 0.38, 0.85, 6, cmdX + 3.5 + c * 0.95, VIETNAM_WATER_LEVEL + 1.55, cmdZ + 22);
  addBoxPart(w4BdRock, 4.2, 1.45, 2.8, cmdX + 14, VIETNAM_WATER_LEVEL + 1.85, cmdZ + 12);
  addW3GroundedPost(w4BdWood, 0.10, 0.10, VIETNAM_WATER_LEVEL + 3.8, VIETNAM_WATER_LEVEL + 1.0, cmdX + 4, cmdZ + 24);
  addCylPart(w4BdBronze, 0.48, 0.48, 0.12, 6, cmdX + 4, VIETNAM_WATER_LEVEL + 2.95, cmdZ + 24, Math.PI * 0.5, 0);
  addBoxPart(w4BdWood, 16.0, 0.18, 1.65, bdx + 114, VIETNAM_WATER_LEVEL + 0.95, bdz + 54);
  addBoxPart(w4BdRock, 1.65, 0.65, 0.95, syX - 5.2, VIETNAM_WATER_LEVEL + 2.72, syZ);
  for (let l = 0; l < 4; l++) addW3GroundedPost(w4BdRock, 0.32, 0.32, VIETNAM_WATER_LEVEL + 2.6, VIETNAM_WATER_LEVEL + 0.6, cmdX - 6 + l * 6, cmdZ + 24);
  addBoxPart(w4BdRock, 1.65, 2.85, 0.42, vsBdX + 6.5, VIETNAM_WATER_LEVEL + 4.2, vsBdZ);
  const otX = cmdX;
  const otZ = cmdZ - 18;
  addW3Plinth(w4BdRock, 12.0, 5.2, VIETNAM_WATER_LEVEL + 3.2, VIETNAM_WATER_LEVEL + 0.2, otX, otZ);
  addBoxPart(w4BdWood, 11.4, 0.22, 4.6, otX, VIETNAM_WATER_LEVEL + 3.32, otZ);

  addWave3Mesh(bdGroup, w4BdRock, ctx.materials.granite);
  addWave3Mesh(bdGroup, w4BdWood, ctx.materials.darkWood);
  addWave3Mesh(bdGroup, w4BdCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(bdGroup, w4BdBronze, bdBronzeMat);
  addWave3Mesh(bdGroup, w4BdGreen, bdGreenMat);

  // --- Wave 5 Macro Visual QC & Heritage Details (1573–1600): Đền Trần Gatehouse, Stake Oxcart, War-Council Map & Triumphal Archway ---
  const w5BdRock: THREE.BufferGeometry[] = [];
  const w5BdWood: THREE.BufferGeometry[] = [];
  const w5BdCrimson: THREE.BufferGeometry[] = [];
  const w5BdBronze: THREE.BufferGeometry[] = [];
  const w5BdGreen: THREE.BufferGeometry[] = [];
  // 1573–1576: Đền Trần Hưng Đạo Outer Gatehouse (cmdX - 18, cmdZ - 22), stake-transport oxcart, blacksmith bellows/trough & mast sheerlegs frame
  const dtX = cmdX - 18;
  const dtZ = cmdZ - 22;
  addW3Plinth(w5BdRock, 6.8, 3.8, VIETNAM_WATER_LEVEL + 3.2, VIETNAM_WATER_LEVEL + 0.2, dtX, dtZ);
  for (const ox of [-2.6, -0.9, 0.9, 2.6]) addW3GroundedCol(w5BdCrimson, 0.12, 0.14, VIETNAM_WATER_LEVEL + 6.4, VIETNAM_WATER_LEVEL + 3.2, 5, dtX + ox, dtZ);
  addW3HipRoof(w5BdCrimson, w5BdBronze, 7.6, 4.4, VIETNAM_WATER_LEVEL + 6.4, 1.25, dtX, dtZ);
  addBoxPart(w5BdWood, 3.4, 0.65, 1.65, syX, VIETNAM_WATER_LEVEL + 2.85, syZ - 5.2);
  for (let s = -1; s <= 1; s++) addCylPart(w5BdWood, 0.12, 0.14, 3.8, 5, syX, VIETNAM_WATER_LEVEL + 3.35, syZ - 5.2 + s * 0.45, 0, Math.PI * 0.5);
  addBoxPart(w5BdRock, 1.65, 0.68, 0.95, fgX - 4.8, VIETNAM_WATER_LEVEL + 2.94, fgZ);
  for (const s of [-1, 1]) addCylPart(w5BdWood, 0.12, 0.16, 6.4, 5, cmdX - 36 + s * 1.4, VIETNAM_WATER_LEVEL + 3.2, cmdZ + 14, 0, s * 0.22);
  // 1577–1585: 3 tidal-channel cairns, crow's-nest mast, fire-arrow quiver rack, war-council granite table, rope-walk capstans, eastern fish-weir, rice-cooking cauldron, iron-tip rack & stone slipway
  for (let c = 0; c < 3; c++) addConePart(w5BdRock, 1.15, 1.65, 5, bdx + 124 + c * 12, VIETNAM_WATER_LEVEL + 0.82, bdz + 64);
  addW3GroundedCol(w5BdWood, 0.12, 0.16, VIETNAM_WATER_LEVEL + 8.6, VIETNAM_WATER_LEVEL - 0.6, 5, sdX + 5.8, sdZ);
  addBoxPart(w5BdWood, 1.65, 0.22, 1.65, sdX + 5.8, VIETNAM_WATER_LEVEL + 7.2, sdZ);
  addBoxPart(w5BdCrimson, 2.2, 1.35, 0.52, arBdX + 4.8, VIETNAM_WATER_LEVEL + 3.48, arBdZ);
  addBoxPart(w5BdRock, 2.8, 0.92, 1.65, otX, VIETNAM_WATER_LEVEL + 3.78, otZ);
  for (const s of [-1, 1]) addW3GroundedCol(w5BdWood, 0.14, 0.18, VIETNAM_WATER_LEVEL + 3.8, VIETNAM_WATER_LEVEL + 2.0, 5, syX - 6.8, syZ + s * 3.8);
  for (let fw = 0; fw < 6; fw++) {
    const fa = (fw / 5) * 1.3 - 0.65;
    addW3GroundedCol(w5BdWood, 0.05, 0.06, VIETNAM_WATER_LEVEL + 1.15, VIETNAM_WATER_LEVEL - 0.8, 4, bdx + 138 + Math.cos(fa) * 4.2, bdz + 44 + Math.sin(fa) * 4.2);
  }
  addCylPart(w5BdBronze, 0.62, 0.48, 0.65, 6, arBdX - 4.8, VIETNAM_WATER_LEVEL + 3.12, arBdZ + 3.5);
  addBoxPart(w5BdWood, 2.6, 0.85, 0.95, syX + 5.8, VIETNAM_WATER_LEVEL + 2.82, syZ - 4.2);
  addBoxPart(w5BdRock, 8.2, 0.42, 3.2, cmdX - 42, VIETNAM_WATER_LEVEL + 0.65, cmdZ + 24, 0.12, 0, 0.16);
  // 1586–1593: 2 drum-banner posts, fire-raft timber stack, bat-wing sail drying rack, Bàn Thờ Thủy Thần altar, plank steam-box, granite balustrade extension, anchor/buoy rack & 3-dynasty bronze braziers
  for (const s of [-1, 1]) {
    addW3GroundedCol(w5BdCrimson, 0.09, 0.11, VIETNAM_WATER_LEVEL + 6.4, VIETNAM_WATER_LEVEL + 2.6, 5, vsBdX + s * 4.8, vsBdZ + 3.6);
    addBoxPart(w5BdBronze, 0.72, 1.35, 0.08, vsBdX + s * 4.8, VIETNAM_WATER_LEVEL + 5.4, vsBdZ + 3.6);
  }
  addBoxPart(w5BdWood, 3.8, 1.15, 1.85, cmdX - 30, VIETNAM_WATER_LEVEL + 1.95, cmdZ + 22);
  addBoxPart(w5BdWood, 0.22, 4.2, 3.4, cmdX - 32, VIETNAM_WATER_LEVEL + 4.4, cmdZ + 8);
  addBoxPart(w5BdRock, 1.85, 0.95, 0.95, cmdX + 8.5, VIETNAM_WATER_LEVEL + 2.15, cmdZ + 22);
  addCylPart(w5BdBronze, 0.34, 0.26, 0.48, 6, cmdX + 8.5, VIETNAM_WATER_LEVEL + 2.85, cmdZ + 22);
  addBoxPart(w5BdWood, 4.4, 0.78, 0.85, fgX + 5.2, VIETNAM_WATER_LEVEL + 2.98, fgZ);
  addBoxPart(w5BdRock, 12.0, 0.88, 0.42, otX + 12.5, VIETNAM_WATER_LEVEL + 3.65, otZ);
  addBoxPart(w5BdWood, 2.2, 1.15, 0.65, cmdX + 18, VIETNAM_WATER_LEVEL + 2.25, cmdZ + 20);
  for (let bz = -1; bz <= 1; bz++) {
    addW3GroundedPost(w5BdRock, 0.65, 0.65, VIETNAM_WATER_LEVEL + 4.2, VIETNAM_WATER_LEVEL + 2.6, otX + bz * 6.5, otZ + 4.5);
    addCylPart(w5BdBronze, 0.48, 0.34, 0.58, 6, otX + bz * 6.5, VIETNAM_WATER_LEVEL + 4.52, otZ + 4.5);
  }
  // 1594–1600: 4 soldier rest-benches, halberd/shield stand, mangrove observation deck, 5 fresh-water ceramic jars, 6 bronze-capped bollards, Hịch Tướng Sĩ stele & Grand Victory Triumphal Archway (cmdX, cmdZ - 26)
  for (let b = 0; b < 4; b++) addBoxPart(w5BdRock, 2.2, 0.50, 0.65, otX - 4.5 + b * 3.0, VIETNAM_WATER_LEVEL + 3.55, otZ - 2.6);
  addBoxPart(w5BdCrimson, 1.85, 1.65, 0.45, dtX + 5.2, VIETNAM_WATER_LEVEL + 3.85, dtZ);
  const mdX = bdx + 124;
  const mdZ = bdz + 54;
  for (const [ox, oz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) addW3GroundedCol(w5BdWood, 0.10, 0.12, VIETNAM_WATER_LEVEL + 1.35, VIETNAM_WATER_LEVEL - 0.8, 5, mdX + ox, mdZ + oz);
  addBoxPart(w5BdWood, 4.4, 0.22, 4.4, mdX, VIETNAM_WATER_LEVEL + 1.42, mdZ);
  for (let j = 0; j < 5; j++) addCylPart(w5BdRock, 0.28, 0.22, 0.68, 5, cmdX - 2 + j * 0.85, VIETNAM_WATER_LEVEL + 1.55, cmdZ + 20);
  for (let bb = 0; bb < 6; bb++) {
    const bx = cmdX - 20 + bb * 8.0;
    addW3GroundedPost(w5BdRock, 0.36, 0.36, VIETNAM_WATER_LEVEL + 4.1, VIETNAM_WATER_LEVEL + 2.6, bx, cmdZ - 23);
    addConePart(w5BdBronze, 0.22, 0.28, 4, bx, VIETNAM_WATER_LEVEL + 4.24, cmdZ - 23);
  }
  addBoxPart(w5BdRock, 2.2, 3.2, 0.48, otX + 9.2, VIETNAM_WATER_LEVEL + 4.8, otZ - 4.5);
  addBoxPart(w5BdBronze, 1.65, 2.2, 0.52, otX + 9.2, VIETNAM_WATER_LEVEL + 4.9, otZ - 4.5);
  const vaX = cmdX;
  const vaZ = cmdZ - 26;
  addW3Plinth(w5BdRock, 11.6, 3.6, VIETNAM_WATER_LEVEL + 3.2, VIETNAM_WATER_LEVEL + 0.2, vaX, vaZ);
  for (const ox of [-4.4, -1.8, 1.8, 4.4]) addW3GroundedCol(w5BdCrimson, 0.16, 0.20, VIETNAM_WATER_LEVEL + 7.2, VIETNAM_WATER_LEVEL + 3.2, 6, vaX + ox, vaZ);
  addBoxPart(w5BdCrimson, 10.4, 0.72, 0.85, vaX, VIETNAM_WATER_LEVEL + 7.1, vaZ);
  addW3HipRoof(w5BdCrimson, w5BdBronze, 12.2, 4.2, VIETNAM_WATER_LEVEL + 7.45, 1.45, vaX, vaZ);

  addWave3Mesh(bdGroup, w5BdRock, ctx.materials.granite);
  addWave3Mesh(bdGroup, w5BdWood, ctx.materials.darkWood);
  addWave3Mesh(bdGroup, w5BdCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(bdGroup, w5BdBronze, bdBronzeMat);
  addWave3Mesh(bdGroup, w5BdGreen, bdGreenMat);

  tagMotifIds(bdGroup, ['HV-D06', 'HV-NEW-MB-09', 'HV-NEW-MB-10', 'HV-NEW-MB-11', 'HV-NEW-MB-12']);
  ctx.scene.add(bdGroup);
  return { group: bdGroup, flareMat };
}
