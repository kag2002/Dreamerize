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



export function buildHueGrandImperialPalaceMacro(ctx: VietnamBuilderContext): {
  group: THREE.Group;
  palMat: THREE.MeshStandardMaterial;
} {
  const res = buildHoangCungHueMasterCompound(ctx);
  // --- 200-Item Macro Visual QC & Expansion (045–059): Đại Nội Huế & Kinh Thành ---
  const hx = -660;
  const hz = 80;
  const hy = ctx.getHeight(hx, hz);
  const hueStone: THREE.BufferGeometry[] = [];
  const hueWood: THREE.BufferGeometry[] = [];
  const hueRoof: THREE.BufferGeometry[] = [];
  const hueGold: THREE.BufferGeometry[] = [];
  const hueCrimson: THREE.BufferGeometry[] = [];
  const hueBronze: THREE.BufferGeometry[] = [];
  const hueLeaf: THREE.BufferGeometry[] = [];

  // 045 & 046: 2 Flanking Cửu Vị Thần Công (Nine Holy Cannons) pavilions & 9 bronze cannon barrels
  for (const side of [-1, 1]) {
    const px = hx + side * 38;
    const pz = hz + 44;
    const py = ctx.getHeight(px, pz);
    addBoxPart(hueStone, 14.0, 0.55, 5.6, px, py + 0.28, pz);
    for (let c = 0; c < 4; c++) {
      addCylPart(hueCrimson, 0.16, 0.18, 3.4, 6, px - 5.4 + c * 3.6, py + 2.2, pz + 2.2);
      addCylPart(hueCrimson, 0.16, 0.18, 3.4, 6, px - 5.4 + c * 3.6, py + 2.2, pz - 2.2);
    }
    const cRoof = createVietnameseCurvedRoofGeometry(15.4, 6.8, 10.2, 1.8, 1.9, 0.45);
    cRoof.translate(px, py + 3.9, pz);
    hueRoof.push(cRoof);
    const cannons = side < 0 ? 4 : 5;
    for (let k = 0; k < cannons; k++) {
      const cxOff = px - (cannons - 1) * 1.2 + k * 2.4;
      addBoxPart(hueWood, 0.72, 0.62, 1.65, cxOff, py + 0.86, pz);
      addCylPart(hueBronze, 0.14, 0.20, 2.8, 7, cxOff, py + 1.32, pz + 0.45, 1.42, 0);
    }
  }
  // 047 & 048: Cửu Đỉnh (Nine Dynastic Bronze Urns) & Phẩm Sơn mandarin rank markers
  for (let u = 0; u < 9; u++) {
    const ux = hx - 16 + u * 4.0;
    const uz = hz - 18;
    addBoxPart(hueStone, 1.25, 0.55, 1.25, ux, hy + 0.28, uz);
    const urn = createImperialUrnParts(ux, hy + 0.55, uz, 0.72);
    hueBronze.push(...urn.bronzeParts);
    hueStone.push(...urn.stoneParts);
  }
  addHuePhamSonMandarinStones(hueStone, hueGold, hx - 18, hy, hz + 8);
  // 049, 052, 055, 056: Monumental bronze incense tripods, Ngọ Môn drum/bell stands, dragon stairways & stone lanterns
  for (const side of [-1, 1]) {
    const tri = createBronzeIncenseTripodParts(hx + side * 9.5, hy, hz + 26, 0.95);
    hueStone.push(...tri.limestoneParts);
    hueBronze.push(...tri.bronzeParts);
    hueGold.push(...tri.goldParts);
    addBoxPart(hueWood, 1.6, 1.2, 1.6, hx + side * 14.0, hy + 5.8, hz + 18);
    addCylPart(hueBronze, 0.55, 0.55, 0.85, 8, hx + side * 14.0, hy + 6.9, hz + 18);
    addBoxPart(hueStone, 2.6, 0.65, 5.2, hx + side * 2.2, hy + 0.35, hz + 34);
  }
  for (let l = 0; l < 8; l++) {
    const side = l < 4 ? -1 : 1;
    const rank = l % 4;
    hueStone.push(...createAncientStoneLanternParts(hx + side * 7.5, hy, hz + 28 + rank * 7.5, 0.95));
  }
  // 050, 051, 054: 4 Corner Vọng Lâu bastion watchtowers, moat retaining curbs & Tả/Hữu Vu porticos
  for (const [wx, wz] of [[-58, -46], [58, -46], [-58, 48], [58, 48]] as Array<[number, number]>) {
    const wpx = hx + wx;
    const wpz = hz + wz;
    const wpy = ctx.getHeight(wpx, wpz);
    addBoxPart(hueStone, 6.4, 3.2, 6.4, wpx, wpy + 1.6, wpz);
    const wr = createVietnameseCurvedRoofGeometry(7.8, 7.8, 4.2, 1.4, 1.8, 0.55);
    wr.translate(wpx, wpy + 3.2, wpz);
    hueRoof.push(wr);
  }
  addBoxPart(hueStone, 116.0, 1.2, 1.8, hx, VIETNAM_WATER_LEVEL + 0.4, hz + 56);
  for (const side of [-1, 1]) {
    addBoxPart(hueCrimson, 4.4, 3.2, 18.0, hx + side * 24, hy + 1.6, hz + 6);
    const tvR = createVietnameseCurvedRoofGeometry(6.2, 20.0, 2.6, 14.0, 1.6, 0.4);
    tvR.translate(hx + side * 24, hy + 3.2, hz + 6);
    hueRoof.push(tvR);
  }
  // 053, 057, 058, 059: Imperial garden pines (outer garden avenue >= 5.5m clear of all pavilions & pergolas!), Núi Ngự Bình feng-shui screen hillock, 5-color banners & Bình Phong spirit screen
  for (let t = 0; t < 12; t++) {
    const side = t < 6 ? -1 : 1;
    const tx = hx + side * 49.5;
    const tz = hz - 34 + (t % 6) * 11.4;
    const ty = ctx.getHeight(tx, tz);
    addBoxPart(hueStone, 1.8, 0.55, 1.8, tx, ty + 0.28, tz);
    addCylPart(hueWood, 0.14, 0.20, 2.8, 6, tx, ty + 1.65, tz);
    hueLeaf.push(createSculptedRockGeometry(4050 + t * 2, 1.55, 1.15, 1.48, 2).translate(tx, ty + 3.15, tz));
    hueLeaf.push(createSculptedRockGeometry(4051 + t * 2, 1.05, 0.95, 1.02, 2).translate(tx, ty + 4.15, tz));
  }
  const nguBinh = createSculptedRockGeometry(4100, 22.0, 6.5, 10.0, 2);
  nguBinh.translate(hx, ctx.getHeight(hx, hz + 82) + 2.8, hz + 82);
  hueLeaf.push(nguBinh);
  for (const fx of [-8.0, 8.0]) {
    addCylPart(hueGold, 0.08, 0.11, 7.5, 6, hx + fx, hy + 3.75, hz + 52);
    addBoxPart(hueCrimson, 0.08, 2.6, 1.1, hx + fx + 0.55, hy + 6.2, hz + 52);
  }
  addBoxPart(hueStone, 6.2, 3.4, 0.65, hx, hy + 1.7, hz + 58);

  // --- Wave 2 Macro Visual QC & Expansion (245–259): Đại Nội Huế Tứ Phương Vô Sự, Palanquin & Gardens ---
  // 245 & 246: Lầu Tứ Phương Vô Sự two-story pavilion on northern Khuyết Đài bastion + twin stone stairs
  const tpX = hx;
  const tpZ = hz - 44;
  const tpY = ctx.getHeight(tpX, tpZ);
  addBoxPart(hueStone, 14.0, 2.8, 9.6, tpX, tpY + 1.4, tpZ);
  addBoxPart(hueCrimson, 9.2, 2.8, 6.4, tpX, tpY + 4.2, tpZ);
  addBoxPart(hueGold, 9.8, 0.22, 7.0, tpX, tpY + 5.65, tpZ);
  addBoxPart(hueCrimson, 7.2, 2.4, 4.8, tpX, tpY + 6.95, tpZ);
  addConePart(hueRoof, 6.4, 2.2, 4, tpX, tpY + 9.25, tpZ, Math.PI * 0.25);
  for (const side of [-1, 1]) {
    addBoxPart(hueStone, 2.4, 1.4, 4.2, tpX + side * 4.5, tpY + 0.7, tpZ + 6.4);
  }
  // 247 & 248: Kiệu Hoàng Đế (Imperial Palanquin seated on trestle stands) & 4 Lọng Vàng ceremonial parasols
  const palX = hx + 11.5;
  const palZ = hz + 14.0;
  addBoxPart(hueWood, 2.1, 0.72, 0.24, palX, hy + 0.36, palZ - 1.4);
  addBoxPart(hueWood, 2.1, 0.72, 0.24, palX, hy + 0.36, palZ + 1.4);
  addBoxPart(hueCrimson, 1.6, 1.5, 1.4, palX, hy + 1.2, palZ);
  addBoxPart(hueGold, 0.12, 0.12, 5.2, palX - 0.95, hy + 0.75, palZ);
  addBoxPart(hueGold, 0.12, 0.12, 5.2, palX + 0.95, hy + 0.75, palZ);
  addConePart(hueGold, 1.35, 0.85, 4, palX, hy + 2.35, palZ, Math.PI * 0.25);
  for (const [px, pz] of [[hx - 5.2, hz + 14], [hx + 5.2, hz + 14], [hx - 5.2, hz + 22], [hx + 5.2, hz + 22]] as Array<[number, number]>) {
    addCylPart(hueGold, 0.05, 0.06, 3.8, 5, px, hy + 1.9, pz);
    addConePart(hueCrimson, 0.95, 0.55, 6, px, hy + 3.85, pz);
  }
  // 249, 250, 251: Vườn Cơ Hạ rockery & arched garden footbridge (east) + Ngự Uyển hexagonal tea gazebo (west)
  addBoxPart(hueStone, 5.6, 0.45, 4.4, hx + 40, hy + 0.22, hz - 6);
  addConePart(hueStone, 1.8, 2.6, 5, hx + 40, hy + 1.7, hz - 6);
  addBoxPart(hueStone, 6.2, 0.32, 2.0, hx + 40, hy + 0.75, hz + 2.5);
  const gzX = hx - 40;
  const gzZ = hz - 6;
  addCylPart(hueStone, 2.8, 3.1, 0.45, 6, gzX, hy + 0.22, gzZ);
  for (let c = 0; c < 6; c++) {
    const ca = (c / 6) * Math.PI * 2;
    addCylPart(hueCrimson, 0.10, 0.12, 2.8, 5, gzX + Math.cos(ca) * 2.2, hy + 1.8, gzZ + Math.sin(ca) * 2.2);
  }
  addConePart(hueRoof, 3.5, 1.6, 6, gzX, hy + 3.95, gzZ);
  // 252 & 258: Hành Lang Trường Lang covered connecting corridors & Tả/Hữu Vu stone landings
  for (const side of [-1, 1]) {
    addBoxPart(hueCrimson, 3.2, 2.8, 16.0, hx + side * 24, hy + 1.4, hz - 14);
    addBoxPart(hueRoof, 4.2, 0.55, 16.8, hx + side * 24, hy + 3.05, hz - 14);
    addBoxPart(hueStone, 3.8, 0.45, 3.2, hx + side * 20.5, hy + 0.22, hz + 6);
  }
  // 253–257 & 259: 2 Bronze royal cauldrons, 4 Ngọ Môn banner poles, 6 octagonal planters, 2 side gates, spirit screen & 4 bronze lanterns
  for (const side of [-1, 1]) {
    addBoxPart(hueStone, 1.8, 0.5, 1.8, hx + side * 12, hy + 0.25, hz - 8);
    addCylPart(hueBronze, 0.92, 0.65, 1.15, 6, hx + side * 12, hy + 1.05, hz - 8);
    addBoxPart(hueStone, 1.8, 4.2, 8.6, hx + side * 56, hy + 2.1, hz + 4);
    addConePart(hueRoof, 3.2, 1.5, 4, hx + side * 56, hy + 4.95, hz + 4, Math.PI * 0.25);
  }
  for (const [bx, bz] of [[hx - 3.6, hz + 40], [hx + 3.6, hz + 40], [hx - 3.6, hz + 48], [hx + 3.6, hz + 48]] as Array<[number, number]>) {
    addCylPart(hueGold, 0.05, 0.07, 5.2, 5, bx, hy + 2.6, bz);
  }
  for (let p = 0; p < 6; p++) {
    const px = hx - 15 + p * 6.0;
    addCylPart(hueStone, 0.72, 0.62, 0.55, 6, px, hy + 0.28, hz + 31);
    addConePart(hueLeaf, 0.55, 0.85, 5, px, hy + 0.95, hz + 31);
  }
  addBoxPart(hueCrimson, 4.8, 2.4, 0.45, tpX, tpY + 1.2, tpZ + 11.5);
  addBoxPart(hueGold, 5.1, 0.24, 0.55, tpX, tpY + 2.48, tpZ + 11.5);
  for (const lx of [hx - 18, hx - 6, hx + 6, hx + 18]) {
    addCylPart(hueBronze, 0.12, 0.16, 2.2, 5, lx, hy + 1.1, hz - 14);
    addConePart(hueGold, 0.34, 0.45, 5, lx, hy + 2.4, hz - 14);
  }

  // --- Wave 3 Macro Visual QC & Expansion (487–515): Hiển Lâm Các, Thái Hòa Dais, Cửu Đỉnh Plaques & Moat Gates ---
  const w3HueStone: THREE.BufferGeometry[] = [];
  const w3HueWood: THREE.BufferGeometry[] = [];
  const w3HueRoof: THREE.BufferGeometry[] = [];
  const w3HueGold: THREE.BufferGeometry[] = [];
  const w3HueCrimson: THREE.BufferGeometry[] = [];
  const w3HueBronze: THREE.BufferGeometry[] = [];
  const w3HueLeaf: THREE.BufferGeometry[] = [];
  const hueBronzeMat = ctx.materials.bronzePatina ?? ctx.materials.bronze;
  const hueLeafMat = ctx.materials.bambooWeave ?? ctx.materials.ochreSand ?? ctx.materials.stone;
  // 487 & 488: Thái Hòa Ceremonial Throne Dais Forecourt Replica & Gilded Dragon Screen
  const tdX = hx;
  const tdZ = hz + 10.5;
  addBoxPart(w3HueCrimson, 5.2, 0.42, 3.8, tdX, hy + 0.21, tdZ);
  addBoxPart(w3HueGold, 3.8, 0.42, 2.8, tdX, hy + 0.62, tdZ);
  addBoxPart(w3HueGold, 1.5, 1.35, 1.15, tdX, hy + 1.48, tdZ - 0.2);
  addBoxPart(w3HueCrimson, 4.4, 2.45, 0.26, tdX, hy + 1.65, tdZ - 1.65);
  addBoxPart(w3HueGold, 4.65, 0.22, 0.32, tdX, hy + 2.92, tdZ - 1.65);
  // 489 & 490: Cửu Đỉnh 9 inscribed bronze name plaques & continuous carved stone terrace curb
  for (let u = 0; u < 9; u++) {
    const ux = hx - 16.0 + u * 4.0;
    addBoxPart(w3HueStone, 0.62, 0.72, 0.32, ux, hy + 0.36, hz - 16.5);
    addBoxPart(w3HueBronze, 0.56, 0.08, 0.38, ux, hy + 0.76, hz - 16.5, 0, 0.38, 0);
  }
  addBoxPart(w3HueStone, 38.0, 0.38, 0.38, hx, hy + 0.19, hz - 17.6);
  // 491 & 492: Hiển Lâm Các 3-story memorial pavilion (opposite Cửu Đỉnh) & twin stone stairways
  const hlX = hx - 34;
  const hlZ = hz - 32;
  const hlY = ctx.getHeight(hlX, hlZ);
  addW3Plinth(w3HueStone, 11.4, 8.6, hlY + 1.35, hlY, hlX, hlZ);
  addBoxPart(w3HueCrimson, 8.8, 2.8, 6.2, hlX, hlY + 2.75, hlZ);
  addW3HipRoof(w3HueRoof, null, 10.6, 7.8, hlY + 4.15, 1.15, hlX, hlZ);
  addBoxPart(w3HueCrimson, 6.6, 2.2, 4.6, hlX, hlY + 6.2, hlZ);
  addW3HipRoof(w3HueRoof, null, 8.2, 6.0, hlY + 7.3, 1.05, hlX, hlZ);
  addBoxPart(w3HueCrimson, 4.6, 1.9, 3.2, hlX, hlY + 9.15, hlZ);
  addW3HipRoof(w3HueRoof, w3HueGold, 6.2, 4.6, hlY + 10.1, 1.35, hlX, hlZ);
  for (const s of [-1, 1]) {
    addBoxPart(w3HueStone, 3.4, 0.95, 2.8, hlX, hlY + 0.52, hlZ + s * 5.4);
  }
  // 493: Thế Tổ Miếu forecourt ceremonial screen
  addBoxPart(w3HueStone, 7.4, 2.8, 0.55, hx, hy + 1.4, hz - 24.0);
  addBoxPart(w3HueCrimson, 6.4, 2.1, 0.62, hx, hy + 1.45, hz - 24.0);
  // 494–497: Thiệu Phương lotus basin, frangipani pergola, rockery arch & stone chess table
  addCylPart(w3HueStone, 2.6, 2.8, 0.58, 6, hx - 42, hy + 0.29, hz + 10);
  addCylPart(w3HueBronze, 0.72, 0.48, 0.85, 6, hx - 42, hy + 0.95, hz + 10);
  for (let p = 0; p < 4; p++) {
    const px = hx + 36 + p * 3.2;
    addW3GroundedCol(w3HueCrimson, 0.10, 0.12, hy + 2.95, hy, 5, px, hz + 10.5);
    addW3GroundedCol(w3HueCrimson, 0.10, 0.12, hy + 2.95, hy, 5, px, hz + 13.5);
    addBoxPart(w3HueWood, 0.16, 0.16, 3.4, px, hy + 2.92, hz + 12.0);
  }
  addBoxPart(w3HueWood, 10.4, 0.14, 0.16, hx + 40.8, hy + 3.05, hz + 10.5);
  addBoxPart(w3HueWood, 10.4, 0.14, 0.16, hx + 40.8, hy + 3.05, hz + 13.5);
  addBoxPart(w3HueStone, 1.2, 2.6, 1.2, hx + 42, hy + 1.3, hz - 14.5);
  addBoxPart(w3HueStone, 1.2, 2.6, 1.2, hx + 46, hy + 1.3, hz - 14.5);
  addBoxPart(w3HueStone, 5.6, 0.95, 1.4, hx + 44, hy + 2.9, hz - 14.5);
  addCylPart(w3HueStone, 0.68, 0.55, 0.72, 6, gzX, hy + 0.82, gzZ);
  for (let s = 0; s < 4; s++) {
    const sa = (s / 4) * Math.PI * 2;
    addCylPart(w3HueStone, 0.24, 0.24, 0.44, 5, gzX + Math.cos(sa) * 1.15, hy + 0.68, gzZ + Math.sin(sa) * 1.15);
  }
  // 498 & 499: Moat gates — Cửa Thể Nhơn (east) & Cửa Quảng Đức (west)
  for (const side of [-1, 1]) {
    const gx = hx + side * 42;
    const gz = hz + 56;
    const gy = ctx.getHeight(gx, gz);
    addW3Plinth(w3HueStone, 9.6, 4.8, gy + 3.2, gy, gx, gz);
    addBoxPart(w3HueCrimson, 5.4, 2.2, 3.2, gx, gy + 4.3, gz);
    addW3HipRoof(w3HueRoof, w3HueGold, 7.2, 4.4, gy + 5.4, 1.35, gx, gz);
  }
  // 500–515: Moat bridge piers, guard boxes, fire-water vats, Kỳ Đài winch, cannonball pyramids, mounting stones, Ngự Đạo curbs, Tả/Hữu Vu censers, Tàng Thư Lâu, garden culvert, battlements, Duyệt Thị Đường stand, phoenix lanterns, elephant bollards, bastion bell & Ngự Bình stele
  for (let b = 0; b < 6; b++) {
    addW3GroundedPost(w3HueStone, 0.36, 0.36, hy + 1.35, hy, hx + (b < 3 ? -4.2 : 4.2), hz + 34 + (b % 3) * 4.5);
    addConePart(w3HueGold, 0.22, 0.28, 4, hx + (b < 3 ? -4.2 : 4.2), hy + 1.48, hz + 34 + (b % 3) * 4.5);
  }
  for (const side of [-1, 1]) {
    addBoxPart(w3HueCrimson, 1.4, 2.4, 1.4, hx + side * 12.2, hy + 1.2, hz + 26);
    addW3HipRoof(w3HueRoof, w3HueGold, 1.9, 1.9, hy + 2.4, 0.55, hx + side * 12.2, hz + 26);
    addCylPart(w3HueBronze, 0.72, 0.56, 0.85, 6, hx + side * 26, hy + 0.42, hz + 22);
    addCylPart(w3HueBronze, 0.72, 0.56, 0.85, 6, hx + side * 26, hy + 0.42, hz - 22);
    addConePart(w3HueBronze, 0.58, 0.65, 4, hx + side * 28, hy + 0.32, hz + 56);
    addBoxPart(w3HueStone, 1.1, 0.62, 0.75, hx + side * 7.8, hy + 0.31, hz + 34);
    addBoxPart(w3HueStone, 0.35, 0.22, 34.0, hx + side * 3.8, hy + 0.11, hz + 22);
    addCylPart(w3HueBronze, 0.48, 0.36, 0.92, 6, hx + side * 19.5, hy + 0.46, hz + 10);
    addBoxPart(w3HueStone, 14.0, 1.25, 0.65, hx + side * 24, hy + 0.62, hz + 56);
    addW3GroundedPost(w3HueStone, 0.48, 0.48, hy + 1.45, hy, hx + side * 18.5, hz + 54);
  }
  addBoxPart(w3HueStone, 3.6, 0.85, 1.8, hx, hy + 0.42, hz + 54);
  const ttlX = hx + 52;
  const ttlZ = hz + 34;
  const ttlY = ctx.getHeight(ttlX, ttlZ);
  addW3Plinth(w3HueStone, 5.4, 4.2, ttlY + 0.65, ttlY, ttlX, ttlZ);
  addBoxPart(w3HueCrimson, 4.4, 3.2, 3.2, ttlX, ttlY + 2.25, ttlZ);
  addW3HipRoof(w3HueRoof, w3HueGold, 5.4, 4.2, ttlY + 3.85, 1.15, ttlX, ttlZ);
  addBoxPart(w3HueStone, 1.6, 0.75, 1.2, hx + 46, hy + 0.38, hz + 4);
  addBoxPart(w3HueCrimson, 2.8, 1.85, 0.42, hx + 32, hy + 0.92, hz + 16);
  for (let l = 0; l < 6; l++) {
    const lx = hx + (l < 3 ? -21.5 : 21.5);
    const lz = hz - 20 + (l % 3) * 7.0;
    addW3GroundedCol(w3HueCrimson, 0.08, 0.10, hy + 2.65, hy, 5, lx, lz);
    addConePart(w3HueGold, 0.26, 0.38, 5, lx, hy + 2.82, lz);
  }
  addW3GroundedCol(w3HueCrimson, 0.10, 0.12, tpY + 3.4, tpY + 1.4, 5, tpX + 9.2, tpZ);
  addCylPart(w3HueBronze, 0.36, 0.44, 0.68, 6, tpX + 9.2, tpY + 2.55, tpZ);
  addBoxPart(w3HueStone, 1.4, 2.2, 0.38, hx, hy + 1.1, hz + 66);

  addWave3Mesh(res.group, w3HueStone, ctx.materials.stone);
  addWave3Mesh(res.group, w3HueWood, ctx.materials.darkWood);
  addWave3Mesh(res.group, w3HueRoof, ctx.materials.terracottaRoof);
  addWave3Mesh(res.group, w3HueGold, ctx.materials.gold);
  addWave3Mesh(res.group, w3HueCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(res.group, w3HueBronze, hueBronzeMat);
  addWave3Mesh(res.group, w3HueLeaf, hueLeafMat);

  // --- Wave 4 Macro Visual QC & Outer Expansion (887–915): Thái Bình Lâu, Duyệt Thị Đường, Phu Văn Lâu & Nghênh Lương Đình ---
  const w4HueStone: THREE.BufferGeometry[] = [];
  const w4HueWood: THREE.BufferGeometry[] = [];
  const w4HueRoof: THREE.BufferGeometry[] = [];
  const w4HueGold: THREE.BufferGeometry[] = [];
  const w4HueCrimson: THREE.BufferGeometry[] = [];
  const w4HueBronze: THREE.BufferGeometry[] = [];
  const w4HueLeaf: THREE.BufferGeometry[] = [];
  // 887: Thái Bình Lâu 2-story royal reading pavilion (hx + 40, hz - 38, flush double hip roofs!)
  const tblX = hx + 40;
  const tblZ = hz - 38;
  const tblY = Math.max(ctx.getHeight(tblX, tblZ), ctx.getHeight(tblX - 4, tblZ), ctx.getHeight(tblX + 4, tblZ));
  addW3Plinth(w4HueStone, 10.2, 7.6, tblY + 0.95, tblY, tblX, tblZ);
  addBoxPart(w4HueCrimson, 8.0, 2.6, 5.4, tblX, tblY + 2.25, tblZ);
  addW3HipRoof(w4HueRoof, null, 9.6, 6.8, tblY + 3.55, 1.05, tblX, tblZ);
  addBoxPart(w4HueCrimson, 5.8, 2.0, 3.8, tblX, tblY + 5.45, tblZ);
  addW3HipRoof(w4HueRoof, w4HueGold, 7.2, 5.0, tblY + 6.45, 1.25, tblX, tblZ);
  // 888: Duyệt Thị Đường royal opera theatre portico (hx + 38, hz - 22)
  const dtdX = hx + 38;
  const dtdZ = hz - 22;
  const dtdY = Math.max(ctx.getHeight(dtdX, dtdZ), ctx.getHeight(dtdX - 3, dtdZ));
  addW3Plinth(w4HueStone, 8.8, 6.4, dtdY + 0.55, dtdY, dtdX, dtdZ);
  addBoxPart(w4HueCrimson, 7.2, 2.8, 4.8, dtdX, dtdY + 1.95, dtdZ);
  addW3HipRoof(w4HueRoof, w4HueGold, 8.6, 6.0, dtdY + 3.35, 1.25, dtdX, dtdZ);
  // 889 & 890 & 891: Phu Văn Lâu (hx, hz + 74), Nghênh Lương Đình (hx, hz + 92) & twin Khuynh Cái Hạ Mã steles
  const pvlX = hx;
  const pvlZ = hz + 74;
  const pvlY = Math.max(ctx.getHeight(pvlX, pvlZ), ctx.getHeight(pvlX - 3, pvlZ));
  addW3Plinth(w4HueStone, 9.2, 6.8, pvlY + 0.75, pvlY, pvlX, pvlZ);
  addBoxPart(w4HueCrimson, 6.8, 2.5, 4.6, pvlX, pvlY + 2.0, pvlZ);
  addW3HipRoof(w4HueRoof, null, 8.4, 6.0, pvlY + 3.25, 0.95, pvlX, pvlZ);
  addBoxPart(w4HueCrimson, 4.8, 1.9, 3.2, pvlX, pvlY + 5.0, pvlZ);
  addW3HipRoof(w4HueRoof, w4HueGold, 6.2, 4.4, pvlY + 5.95, 1.15, pvlX, pvlZ);
  const nldX = hx;
  const nldZ = hz + 92;
  const nldY = Math.max(ctx.getHeight(nldX, nldZ), ctx.getHeight(nldX - 3, nldZ));
  addW3Plinth(w4HueStone, 8.4, 5.6, nldY + 0.55, nldY, nldX, nldZ);
  for (const [ox, oz] of [[-3.2, -2.0], [3.2, -2.0], [-3.2, 2.0], [3.2, 2.0]]) addW3GroundedCol(w4HueCrimson, 0.13, 0.15, nldY + 3.25, nldY + 0.55, 5, nldX + ox, nldZ + oz);
  addW3HipRoof(w4HueRoof, w4HueGold, 9.2, 6.4, nldY + 3.25, 1.25, nldX, nldZ);
  for (const s of [-1, 1]) {
    addBoxPart(w4HueStone, 0.85, 2.2, 0.32, pvlX + s * 6.8, pvlY + 1.1, pvlZ + 2.2);
    addBoxPart(w4HueGold, 0.95, 0.18, 0.38, pvlX + s * 6.8, pvlY + 2.25, pvlZ + 2.2);
  }
  // 892–899: Bell-tower frame, 4 elephant tethering pillars, outer guardhouse, Lục Bộ screen, Thái Bình Lâu pond, palanquin shelter, Ngự Hà bridge & 2 bronze cauldrons
  for (const ox of [-1.2, 1.2]) addW3GroundedCol(w4HueCrimson, 0.11, 0.13, dtdY + 3.1, dtdY, 5, dtdX - 7.5 + ox, dtdZ);
  addBoxPart(w4HueCrimson, 3.0, 0.22, 0.24, dtdX - 7.5, dtdY + 3.05, dtdZ);
  addCylPart(w4HueBronze, 0.38, 0.52, 0.88, 6, dtdX - 7.5, dtdY + 2.1, dtdZ);
  for (let e = 0; e < 4; e++) addW3GroundedPost(w4HueStone, 0.48, 0.48, hy + 1.65, hy, hx - 68, hz - 12 + e * 6.5);
  const ghX = hx - 66;
  const ghZ = hz + 24;
  const ghY = ctx.getHeight(ghX, ghZ);
  addW3Plinth(w4HueStone, 4.4, 3.8, ghY + 0.42, ghY, ghX, ghZ);
  addBoxPart(w4HueCrimson, 3.4, 2.35, 2.8, ghX, ghY + 1.6, ghZ);
  addW3HipRoof(w4HueRoof, w4HueGold, 4.4, 3.6, ghY + 2.78, 0.88, ghX, ghZ);
  addBoxPart(w4HueStone, 5.2, 2.4, 0.48, hx + 64, hy + 1.2, hz + 8);
  addCylPart(w4HueStone, 2.8, 3.0, 0.55, 6, tblX, tblY + 0.28, tblZ + 7.2);
  const psX = hx - 66;
  const psZ = hz - 30;
  const psY = ctx.getHeight(psX, psZ);
  for (const [ox, oz] of [[-2.0, -1.3], [2.0, -1.3], [-2.0, 1.3], [2.0, 1.3]]) addW3GroundedCol(w4HueCrimson, 0.10, 0.12, psY + 2.65, psY, 5, psX + ox, psZ + oz);
  addW3HipRoof(w4HueRoof, null, 4.8, 3.4, psY + 2.65, 0.88, psX, psZ);
  addBoxPart(w4HueStone, 5.8, 0.35, 2.2, hx - 64, hy + 0.45, hz + 6);
  for (const s of [-1, 1]) addCylPart(w4HueBronze, 0.85, 0.62, 1.1, 6, pvlX + s * 9.5, pvlY + 0.55, pvlZ - 4.5);
  // 900–915: Salute cannons, chess table, 4 bastion braziers, theatre drum, moat steps, tile bench, milestone, 6 lamp posts, moon-window wall, archery target, herb terrace, 4 mooring bollards, culvert, hitching rail, 4 banner poles & 6 stone lanterns
  for (const s of [-1, 1]) {
    addBoxPart(w4HueWood, 0.72, 0.58, 1.5, hx + s * 14, pvlY + 0.29, hz + 64);
    addCylPart(w4HueBronze, 0.13, 0.18, 2.4, 6, hx + s * 14, pvlY + 0.75, hz + 64.4, 1.4, 0);
  }
  addCylPart(w4HueStone, 0.72, 0.58, 0.72, 6, tblX - 7.8, tblY + 0.36, tblZ);
  for (const [bx, bz] of [[-58, -46], [58, -46], [-58, 48], [58, 48]]) addCylPart(w4HueBronze, 0.42, 0.28, 0.95, 5, hx + bx, ctx.getHeight(hx + bx, hz + bz) + 3.65, hz + bz);
  addBoxPart(w4HueCrimson, 1.4, 0.85, 0.85, dtdX, dtdY + 0.98, dtdZ + 4.8);
  addBoxPart(w4HueStone, 5.4, 0.85, 2.2, hx, VIETNAM_WATER_LEVEL + 0.45, hz + 60.5);
  addBoxPart(w4HueStone, 2.4, 0.55, 0.92, hx + 64, hy + 0.28, hz - 12);
  addW3GroundedPost(w4HueStone, 0.45, 0.45, pvlY + 1.85, pvlY, hx + 12.5, hz + 82);
  for (let l = 0; l < 6; l++) addW3GroundedCol(w4HueBronze, 0.06, 0.08, pvlY + 3.2, pvlY, 5, hx + (l < 3 ? -6.2 : 6.2), hz + 70 + (l % 3) * 8.5);
  addBoxPart(w4HueStone, 5.4, 2.4, 0.42, hx - 58, hy + 1.2, hz - 6);
  addBoxPart(w4HueWood, 1.6, 1.8, 0.22, hx - 68, hy + 0.9, hz - 22);
  addBoxPart(w4HueStone, 4.6, 0.52, 2.8, hx + 64, hy + 0.26, hz - 24);
  for (const ox of [-3.6, -1.2, 1.2, 3.6]) addW3GroundedPost(w4HueStone, 0.32, 0.32, nldY + 1.25, nldY, nldX + ox, nldZ + 3.8);
  addBoxPart(w4HueStone, 2.4, 1.25, 0.55, hx - 16, VIETNAM_WATER_LEVEL + 0.45, hz + 56.5);
  addBoxPart(w4HueStone, 3.4, 0.18, 0.18, hx + 52, hy + 0.95, hz + 56);
  for (const [fx, fz] of [[-5.6, -3.5], [5.6, -3.5], [-5.6, 3.5], [5.6, 3.5]]) {
    addW3GroundedCol(w4HueGold, 0.05, 0.07, pvlY + 6.4, pvlY, 5, pvlX + fx, pvlZ + fz);
    addBoxPart(w4HueCrimson, 0.08, 1.8, 0.92, pvlX + fx, pvlY + 5.3, pvlZ + fz + 0.45);
  }
  for (let s = 0; s < 6; s++) addW3GroundedPost(w4HueStone, 0.34, 0.34, hy + 1.55, hy, hx + (s < 3 ? -62 : 62), hz - 26 + (s % 3) * 26);

  addWave3Mesh(res.group, w4HueStone, ctx.materials.stone);
  addWave3Mesh(res.group, w4HueWood, ctx.materials.darkWood);
  addWave3Mesh(res.group, w4HueRoof, ctx.materials.terracottaRoof);
  addWave3Mesh(res.group, w4HueGold, ctx.materials.gold);
  addWave3Mesh(res.group, w4HueCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(res.group, w4HueBronze, hueBronzeMat);
  addWave3Mesh(res.group, w4HueLeaf, hueLeafMat);

  // --- Wave 5 Macro Visual QC & Heritage Details (1287–1315): Thế Miếu Side-Gate, Hiển Lâm Các Pavilion, Cửu Đỉnh Tribute & Royal Court ---
  const w5HueStone: THREE.BufferGeometry[] = [];
  const w5HueWood: THREE.BufferGeometry[] = [];
  const w5HueRoof: THREE.BufferGeometry[] = [];
  const w5HueGold: THREE.BufferGeometry[] = [];
  const w5HueCrimson: THREE.BufferGeometry[] = [];
  const w5HueBronze: THREE.BufferGeometry[] = [];
  const w5HueLeaf: THREE.BufferGeometry[] = [];
  // 1287 & 1288: Thế Miếu Outer Side-Gate (hx - 74, hz - 6) & Hiển Lâm Các Outer Terrace Pavilion (hx - 72, hz + 44)
  const tmX = hx - 74;
  const tmZ = hz - 6;
  const tmY = Math.max(ctx.getHeight(tmX, tmZ), ctx.getHeight(tmX - 2, tmZ));
  addW3Plinth(w5HueStone, 7.2, 3.8, tmY + 0.45, tmY, tmX, tmZ);
  for (const ox of [-2.8, -1.0, 1.0, 2.8]) addW3GroundedCol(w5HueCrimson, 0.12, 0.14, tmY + 3.45, tmY + 0.45, 5, tmX + ox, tmZ);
  addW3HipRoof(w5HueRoof, w5HueGold, 8.0, 4.4, tmY + 3.45, 1.15, tmX, tmZ);
  const hlW5X = hx - 72;
  const hlW5Z = hz + 44;
  const hlW5Y = Math.max(ctx.getHeight(hlW5X, hlW5Z), ctx.getHeight(hlW5X - 2, hlW5Z));
  addW3Plinth(w5HueStone, 6.2, 5.2, hlW5Y + 0.45, hlW5Y, hlW5X, hlW5Z);
  for (const [ox, oz] of [[-2.3, -1.9], [2.3, -1.9], [-2.3, 1.9], [2.3, 1.9]]) addW3GroundedCol(w5HueCrimson, 0.12, 0.14, hlW5Y + 3.25, hlW5Y + 0.45, 5, hlW5X + ox, hlW5Z + oz);
  addW3HipRoof(w5HueRoof, w5HueGold, 7.2, 6.0, hlW5Y + 3.25, 1.25, hlW5X, hlW5Z);
  // 1289–1296: Cửu Đỉnh tribute pedestals, Kỳ Đài stone watch-bastion, Thái Bình Lâu porcelain screen, Duyệt Thị Đường prop pavilion, Nghênh Lương Đình barge pier, 4 bronze vats, 6 dragon boundary posts & Phu Văn Lâu edict board
  for (const s of [-1, 1]) {
    addBoxPart(w5HueStone, 1.65, 0.65, 1.65, tmX + 6.5, tmY + 0.32, tmZ + s * 4.5);
    addCylPart(w5HueBronze, 0.62, 0.48, 0.95, 6, tmX + 6.5, tmY + 1.12, tmZ + s * 4.5);
  }
  addBoxPart(w5HueStone, 6.8, 1.85, 3.6, pvlX - 18, pvlY + 0.92, pvlZ - 6);
  addBoxPart(w5HueStone, 5.6, 2.35, 0.45, tblX, tblY + 1.18, tblZ - 7.8);
  addBoxPart(w5HueGold, 4.8, 0.22, 0.52, tblX, tblY + 2.42, tblZ - 7.8);
  const dpX = dtdX + 10.5;
  const dpZ = dtdZ;
  const dpY = Math.max(ctx.getHeight(dpX, dpZ), ctx.getHeight(dpX + 2, dpZ));
  addW3Plinth(w5HueStone, 4.6, 3.8, dpY + 0.35, dpY, dpX, dpZ);
  for (const [ox, oz] of [[-1.7, -1.3], [1.7, -1.3], [-1.7, 1.3], [1.7, 1.3]]) addW3GroundedCol(w5HueCrimson, 0.09, 0.11, dpY + 2.75, dpY + 0.35, 5, dpX + ox, dpZ + oz);
  addW3HipRoof(w5HueRoof, null, 5.4, 4.4, dpY + 2.75, 0.92, dpX, dpZ);
  addBoxPart(w5HueWood, 3.6, 0.22, 8.8, nldX, nldY + 0.35, nldZ + 7.4);
  for (const [vx, vz] of [[-64, -42], [64, -42], [-64, 42], [64, 42]]) addCylPart(w5HueBronze, 0.72, 0.56, 0.88, 6, hx + vx, ctx.getHeight(hx + vx, hz + vz) + 0.44, hz + vz);
  for (let p = 0; p < 6; p++) {
    const px = hx - 20 + p * 8;
    addW3GroundedPost(w5HueStone, 0.34, 0.34, pvlY + 1.35, pvlY, px, pvlZ + 10.5);
    addConePart(w5HueGold, 0.22, 0.28, 4, px, pvlY + 1.48, pvlZ + 10.5);
  }
  addBoxPart(w5HueCrimson, 2.8, 1.85, 0.22, pvlX + 10.5, pvlY + 1.35, pvlZ + 4.5);
  // 1297–1306: Eastern water-gate arch, Thiệu Phương rockery terrace, 2 halberd racks, royal tea table, 2 cannonball stacks, sundial pedestal, Ngự Hà stairs, silk-embroidery frame, 4 bronze censers & 2 corner sentry-boxes
  addBoxPart(w5HueStone, 3.4, 1.65, 0.72, hx + 58, VIETNAM_WATER_LEVEL + 0.65, hz + 56.5);
  addBoxPart(w5HueStone, 4.6, 0.65, 3.4, hx - 66, hy + 0.32, hz - 16);
  addConePart(w5HueLeaf, 1.15, 1.65, 5, hx - 66, hy + 1.45, hz - 16);
  for (const s of [-1, 1]) addBoxPart(w5HueCrimson, 1.35, 1.65, 0.38, ghX + s * 3.6, ghY + 0.82, ghZ + 2.4);
  addCylPart(w5HueStone, 0.72, 0.58, 0.72, 6, tblX + 7.8, tblY + 0.36, tblZ);
  addCylPart(w5HueBronze, 0.22, 0.26, 0.32, 5, tblX + 7.8, tblY + 0.88, tblZ);
  for (const s of [-1, 1]) addConePart(w5HueBronze, 0.52, 0.48, 4, hx + s * 16.5, pvlY + 0.24, hz + 64);
  addW3GroundedPost(w5HueStone, 0.55, 0.55, pvlY + 1.15, pvlY, pvlX - 11.5, pvlZ + 5.5);
  addCylPart(w5HueBronze, 0.42, 0.42, 0.08, 6, pvlX - 11.5, pvlY + 1.25, pvlZ + 5.5, 0.35, 0);
  addBoxPart(w5HueStone, 3.8, 0.75, 2.2, hx - 68, hy + 0.38, hz + 12);
  addBoxPart(w5HueCrimson, 2.6, 1.75, 0.16, hx + 68, hy + 0.92, hz + 12);
  addBoxPart(w5HueGold, 2.1, 1.25, 0.20, hx + 68, hy + 0.98, hz + 12);
  for (let c = 0; c < 4; c++) addCylPart(w5HueBronze, 0.42, 0.32, 0.85, 6, nldX + (c < 2 ? -6.5 : 6.5), nldY + 0.42, nldZ - 5.5 + (c % 2) * 8.0);
  for (const s of [-1, 1]) {
    const sbX = hx + s * 68;
    const sbZ = hz - 46;
    const sbY = ctx.getHeight(sbX, sbZ);
    addBoxPart(w5HueStone, 2.2, 2.25, 2.2, sbX, sbY + 1.12, sbZ);
    addW3HipRoof(w5HueRoof, null, 2.8, 2.8, sbY + 2.25, 0.68, sbX, sbZ);
  }
  // 1307–1315: 4 curved stone benches, Nhã Nhạc chime-frame, moat punt, tile-kiln display, 6 crimson lantern standards, elephant trough, 4 lion-spouts, Phu Văn Lâu gong & UNESCO monolith
  for (let b = 0; b < 4; b++) addBoxPart(w5HueStone, 2.3, 0.50, 0.65, hx + (b < 2 ? -18 + b * 8 : 10 + (b - 2) * 8), pvlY + 0.25, hz + 68);
  addBoxPart(w5HueCrimson, 2.8, 1.95, 0.22, dtdX - 4.8, dtdY + 0.98, dtdZ + 6.2);
  for (let ch = -2; ch <= 2; ch++) addCylPart(w5HueGold, 0.12, 0.14, 0.28, 5, dtdX - 4.8 + ch * 0.48, dtdY + 1.35, dtdZ + 6.2);
  addBoxPart(w5HueWood, 3.8, 0.38, 1.15, hx + 12, VIETNAM_WATER_LEVEL + 0.16, hz + 59.5, 0.22);
  addBoxPart(w5HueStone, 2.4, 0.65, 1.15, hx + 70, hy + 0.32, hz - 12);
  for (let l = 0; l < 6; l++) {
    const lz = hz - 32 + l * 13;
    addW3GroundedCol(w5HueCrimson, 0.07, 0.09, hy + 3.4, hy, 5, hx + 72, lz);
    addConePart(w5HueGold, 0.20, 0.32, 4, hx + 72, hy + 3.55, lz);
  }
  addBoxPart(w5HueStone, 2.6, 0.68, 0.95, hx - 74, hy + 0.34, hz - 4);
  for (let sp = 0; sp < 4; sp++) addBoxPart(w5HueStone, 0.55, 0.48, 0.85, hx - 30 + sp * 20, pvlY + 1.65, hz + 58);
  addBoxPart(w5HueCrimson, 2.2, 2.1, 0.24, pvlX + 14, pvlY + 1.05, pvlZ);
  addCylPart(w5HueGold, 0.48, 0.48, 0.12, 6, pvlX + 14, pvlY + 1.25, pvlZ, Math.PI * 0.5, 0);
  addBoxPart(w5HueStone, 1.75, 2.85, 0.44, hx, nldY + 1.42, nldZ + 14.5);
  addBoxPart(w5HueGold, 1.25, 1.85, 0.48, hx, nldY + 1.55, nldZ + 14.5);

  addWave3Mesh(res.group, w5HueStone, ctx.materials.stone);
  addWave3Mesh(res.group, w5HueWood, ctx.materials.darkWood);
  addWave3Mesh(res.group, w5HueRoof, ctx.materials.terracottaRoof);
  addWave3Mesh(res.group, w5HueGold, ctx.materials.gold);
  addWave3Mesh(res.group, w5HueCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(res.group, w5HueBronze, hueBronzeMat);
  addWave3Mesh(res.group, w5HueLeaf, hueLeafMat);

  return res;
}


export function buildDaiLienHoaLotusSanctuaryMacro(ctx: VietnamBuilderContext): {
  group: THREE.Group;
  daiSenMat: THREE.MeshStandardMaterial;
} {
  const cx = 0;
  const cz = -560;
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 108 });
  const group = new THREE.Group();
  group.name = 'DaiLienHoaLotusSanctuary';

  const daiSenMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    normalMap: ctx.pbr.plaster?.normalMap ?? ctx.pbr.stone.normalMap,
    emissive: new THREE.Color('#ff8fb3'),
    emissiveIntensity: 0.18,
    roughness: 0.40,
    side: THREE.DoubleSide
  });
  daiSenMat.userData.noDedupe = true;
  const cloudTealMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        color: '#2bb3b1',
        emissive: new THREE.Color('#2bb3b1'),
        emissiveIntensity: 0.45,
        roughness: 0.42
      })
    : new THREE.MeshStandardMaterial({
        color: '#2bb3b1',
        emissive: new THREE.Color('#2bb3b1'),
        emissiveIntensity: 0.45,
        roughness: 0.42
      });
  const padMat = ctx.materialLib?.getOrCreateStandard({ color: '#3f7236', roughness: 0.60, side: THREE.DoubleSide }) ?? new THREE.MeshStandardMaterial({ color: '#3f7236', roughness: 0.60, side: THREE.DoubleSide });
  ctx.extraMaterials.push(daiSenMat);
  if (!ctx.materialLib) ctx.extraMaterials.push(cloudTealMat);

  // Helper to apply authentic Vietnamese lotus-petal gradient vertex colors (HV02-2: pure creamy-white lower body -> vivid rose-pink outer 30% tips + fine longitudinal veins)
  const applyLotusGradientColors = (geo: THREE.BufferGeometry, minY: number, maxY: number, centerX: number, centerZ: number, maxR: number): THREE.BufferGeometry => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    const pos = g.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const cBase = new THREE.Color('#fbf7f2');
    const cMid = new THREE.Color('#f7e2eb');
    const cTip = new THREE.Color('#e03c86');
    const tmp = new THREE.Color();
    const spanY = Math.max(0.1, maxY - minY);
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const tY = clamp01((py - minY) / spanY);
      const rDist = clamp01(Math.hypot(px - centerX, pz - centerZ) / Math.max(0.1, maxR));
      const grad = clamp01(Math.max(tY * 0.92, rDist * 0.88));
      const vein = 0.045 * Math.sin(Math.atan2(pz - centerZ, px - centerX) * 64.0);
      const gVal = clamp01(grad + vein);
      if (gVal < 0.56) {
        tmp.copy(cBase).lerp(cMid, gVal / 0.56);
      } else {
        tmp.copy(cMid).lerp(cTip, Math.pow((gVal - 0.56) / 0.44, 0.85));
      }
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return g;
  };

  // 1. Monumental 32-petal ~10.2m Đài Sen Hero Centerpiece on 3-tier White-Jade Pedestal
  const pedParts: THREE.BufferGeometry[] = [];
  const baseY = Math.max(0.0, VIETNAM_WATER_LEVEL);
  addCylPart(pedParts, 7.6, 8.2, 0.52, 28, cx, baseY + 0.26, cz); // walkable circular terrace ring
  addCylPart(pedParts, 5.4, 6.4, 0.72, 24, cx, baseY + 0.86, cz);
  addCylPart(pedParts, 4.2, 5.0, 0.65, 24, cx, baseY + 1.48, cz);
  const heroFlower = createMonumentalLotusParts(cx, baseY + 1.65, cz, 2.35);
  const heroPetalGeo = applyLotusGradientColors(mergeNormalized(heroFlower.petalParts), baseY + 2.0, baseY + 9.2, cx, cz, 8.8);

  // Walkable white-marble arched causeway bridge with lotus_stone balustrades connecting Tam Quan archway to central Đài Sen
  const bridgeStartZ = cz - 41.2;
  const bridgeEndZ = cz - 7.4;
  const bridgeLen = bridgeEndZ - bridgeStartZ; // ~33.8m
  const bridgeW = 4.4;
  const bridgeSegs = 12;
  const bridgeArchY = (t: number): number => baseY + 0.56 + Math.sin(clamp01(t) * Math.PI) * 1.45;
  for (let i = 0; i < bridgeSegs; i++) {
    const t0 = i / bridgeSegs;
    const t1 = (i + 1) / bridgeSegs;
    const tm = (t0 + t1) * 0.5;
    const z0 = bridgeStartZ + t0 * bridgeLen;
    const z1 = bridgeStartZ + t1 * bridgeLen;
    const zm = (z0 + z1) * 0.5;
    const y0 = bridgeArchY(t0);
    const y1 = bridgeArchY(t1);
    const ym = bridgeArchY(tm);
    const dz = z1 - z0;
    const dy = y1 - y0;
    const segLen = Math.hypot(dz, dy) + 0.08;
    const pitch = -Math.atan2(dy, dz);
    addBoxPart(pedParts, bridgeW, 0.34, segLen, cx, ym, zm, 0, pitch, 0);
    for (const side of [-1, 1]) {
      pedParts.push(
        ...createPiercedBalustradeParts(
          cx + side * (bridgeW * 0.46),
          z0,
          cx + side * (bridgeW * 0.46),
          z1,
          ym + 0.16,
          0.92,
          'lotus_stone'
        )
      );
      if (i % 2 === 0 && i > 0) {
        const pierH = Math.max(1.2, y0 - (baseY - 1.2));
        addCylPart(pedParts, 0.32, 0.42, pierH, 10, cx + side * (bridgeW * 0.42), y0 - pierH * 0.5, z0);
      }
    }
  }
  // White-marble balustrade ring enclosing the central Đài Sen terrace (leaving entry opening toward Tam Quan)
  const terraceRingSegs = 12;
  for (let i = 0; i < terraceRingSegs; i++) {
    const a0 = (i / terraceRingSegs) * Math.PI * 2;
    const a1 = ((i + 1) / terraceRingSegs) * Math.PI * 2;
    const am = (a0 + a1) * 0.5;
    // Leave opening around -Z (angle ~ 1.5*PI) where arched causeway arrives
    if (Math.sin(am) < -0.82) continue;
    const rr = 7.4;
    pedParts.push(
      ...createPiercedBalustradeParts(
        cx + Math.cos(a0) * rr,
        cz + Math.sin(a0) * rr,
        cx + Math.cos(a1) * rr,
        cz + Math.sin(a1) * rr,
        baseY + 0.52,
        0.88,
        'lotus_stone'
      )
    );
  }

  // Sweeping Carved Lotus-Scroll Tam Quan Archway & Curved Roof behind lake + Deep Grounded Column Footings & 5 Relief Lotus Blooms (HV02-3)
  const archParts: THREE.BufferGeometry[] = [];
  const archGoldParts: THREE.BufferGeometry[] = [...heroFlower.coreParts];
  const friezeLotusParts: THREE.BufferGeometry[] = [];
  addBoxPart(archParts, 46, 2.5, 1.4, cx, 10.65, cz - 42);
  // Gilded lotus-scroll floral frieze & 5 3D relief lotus-and-cloud medallions running along Tam Quan architrave
  addBoxPart(archGoldParts, 45.6, 0.26, 1.58, cx, 9.48, cz - 42);
  addBoxPart(archGoldParts, 45.6, 0.26, 1.58, cx, 11.78, cz - 42);
  for (const fm of [-18.0, -9.8, 0.0, 9.8, 18.0]) {
    const outerRing = new THREE.TorusGeometry(0.88, 0.09, 4, 10);
    outerRing.translate(cx + fm, 10.65, cz - 41.22);
    archGoldParts.push(outerRing);
    if (Math.abs(fm) > 3.5) {
      // Sculpted 8-petal relief lotus bloom flanking the central plaque
      for (let lp = 0; lp < 8; lp++) {
        const la = (lp / 8) * Math.PI * 2;
        const pet = new THREE.SphereGeometry(0.32, 6, 5);
        pet.scale(0.65, 1.35, 0.35);
        pet.rotateZ(la);
        pet.translate(cx + fm + Math.sin(-la) * 0.52, 10.65 + Math.cos(la) * 0.52, cz - 41.15);
        friezeLotusParts.push(pet);
      }
      // Connecting gilded cloud scroll bars flanking each relief lotus
      for (const sDir of [-1, 1]) {
        const scCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(cx + fm + sDir * 1.15, 10.65, cz - 41.20),
          new THREE.Vector3(cx + fm + sDir * 2.15, 11.12, cz - 41.18),
          new THREE.Vector3(cx + fm + sDir * 3.15, 10.35, cz - 41.20)
        ]);
        archGoldParts.push(new THREE.TubeGeometry(scCurve, 5, 0.085, 4, false));
      }
    }
  }
  const friezeLotusGeo = applyLotusGradientColors(mergeNormalized(friezeLotusParts), 9.6, 11.6, cx, cz - 41.15, 22.0);
  for (const sx of [-21.5, -10.5, 10.5, 21.5]) {
    addCylPart(archParts, 0.42, 0.48, 9.6, 12, cx + sx, 5.1, cz - 42);
    // Deep submerged white-jade masonry foundation pier reaching y = -1.65m below lake bed (ZERO floating columns!)
    addCylPart(pedParts, 1.04, 1.24, 1.75, 12, cx + sx, -0.78, cz - 42);
    // Carved multi-tier white-jade lotus column base (*chân tảng cánh sen*)
    addCylPart(pedParts, 0.84, 1.04, 0.48, 12, cx + sx, 0.28, cz - 42);
    addCylPart(pedParts, 0.68, 0.88, 0.45, 12, cx + sx, 0.72, cz - 42);
    addCylPart(archGoldParts, 0.54, 0.62, 0.22, 12, cx + sx, 1.02, cz - 42);
  }
  const archRoofGeo = createVietnameseCurvedRoofGeometry(48.5, 4.8, 36.0, 1.4, 2.4, 0.48);
  archRoofGeo.translate(cx, 11.65, cz - 42);
  const archRoofMat = ctx.materials.terracottaRoof;
  const archPlaque = createSignagePlaqueMesh(
    { text: 'LIÊN HOA BẠCH NGỌC ĐÀI', subText: 'ĐẠI SEN HỒNG', width: 5.4, height: 1.25, depth: 0.20, style: 'royal' },
    ctx
  );
  archPlaque.position.set(cx, 10.65, cz - 41.18);
  group.add(archPlaque);
  group.add(
    new THREE.Mesh(mergeNormalized(pedParts), ctx.materials.whiteMarble ?? ctx.materials.whitePlaster),
    new THREE.Mesh(heroPetalGeo, daiSenMat),
    new THREE.Mesh(friezeLotusGeo, daiSenMat),
    new THREE.Mesh(mergeNormalized(archGoldParts), ctx.materials.gold),
    new THREE.Mesh(mergeNormalized(archParts), ctx.materials.crimsonLacquer),
    new THREE.Mesh(archRoofGeo, archRoofMat)
  );

  // 2. 16 Tall Lotus-Etched Red Lacquer Columns on Deep Submerged White-Jade Bases with Flared Lotus Capitals
  const lotusColMat = ctx.huePack?.dragonColumnMat ?? ctx.materials.crimsonLacquer;
  const lotusColGeo = mergeNormalized([
    new THREE.CylinderGeometry(0.36, 0.40, 8.8, 16),
    new THREE.CylinderGeometry(0.68, 0.40, 0.48, 12).translate(0, 4.62, 0),
    new THREE.ConeGeometry(0.46, 0.75, 10).translate(0, 5.22, 0)
  ]);
  const colInst = new THREE.InstancedMesh(lotusColGeo, lotusColMat, 16);
  const carvedBaseParts: THREE.BufferGeometry[] = [
    new THREE.CylinderGeometry(0.84, 0.96, 1.8, 8).translate(0, -1.0, 0),
    new THREE.CylinderGeometry(0.68, 0.84, 0.42, 8),
    (() => { const c = new THREE.CylinderGeometry(0.52, 0.72, 0.36, 8); c.translate(0, 0.36, 0); return c; })()
  ];
  const baseInst = new THREE.InstancedMesh(
    mergeNormalized(carvedBaseParts),
    ctx.materials.whiteMarble ?? ctx.materials.whitePlaster,
    16
  );
  // FIX HV02-4: Arrange 8 ceremonial lotus columns in 2 grand flanking rows along the white marble bridge approach,
  // and 8 columns framing the inner sanctuary circle (r = 46m) instead of scattered far away at 58–70m!
  const bridgeColZ = [-42, -31, -20, -9];
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1;
    const ax = cx + side * 6.8;
    const az = cz + bridgeColZ[i % 4];
    const ay = VIETNAM_WATER_LEVEL - 0.15;
    setInstanceMatrix(colInst, i, ax, ay + 5.1, az, 0, side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, 0, 1, 1, 1);
    setInstanceMatrix(baseInst, i, ax, ay + 0.22, az, 0, 0, 0, 1, 1, 1);
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const rad = 46;
    const ax = cx + Math.cos(a) * rad;
    const az = cz + Math.sin(a) * rad;
    const ay = Math.max(ctx.getHeight(ax, az), 1.4);
    setInstanceMatrix(colInst, 8 + i, ax, ay + 5.1, az, 0, -a, 0, 1, 1, 1);
    setInstanceMatrix(baseInst, 8 + i, ax, ay + 0.22, az, 0, -a, 0, 1, 1, 1);
  }
  colInst.instanceMatrix.needsUpdate = true;
  baseInst.instanceMatrix.needsUpdate = true;

  // 3. 18 3D Cyan-Cobalt Tường Vân Auspicious Clouds flanking Sanctuary
  const tvInst = new THREE.InstancedMesh(createTuongVanScrollGeometry(), cloudTealMat, 18);
  for (let i = 0; i < 18; i++) {
    const side = i < 9 ? -1 : 1;
    const k = i % 9;
    setInstanceMatrix(tvInst, i, cx + side * (36 + (k % 3) * 14), 5.5 + (k % 4) * 2.4, cz - 36 + k * 9, 0, side * 0.25, 0, 1.5, 1.2, 1.0);
  }
  tvInst.instanceMatrix.needsUpdate = true;

  // 4. 600 Living Sacred Lotus Flowers (36 tris/flower optimized) + 720 Floating & Raised Lotus Pads (7-seg optimized)
  const rand = mulberry32(55055);
  const instPetalParts: THREE.BufferGeometry[] = [];
  const fScale = 2.2;
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const petal = new THREE.ConeGeometry(0.082 * fScale, 0.22 * fScale, 3);
    petal.scale(0.88, 1.0, 0.44);
    petal.translate(0, 0.068 * fScale, 0);
    petal.rotateX(0.86);
    petal.rotateY(ang);
    petal.translate(0, 0.4, 0);
    instPetalParts.push(petal);
  }
  for (let i = 0; i < 2; i++) {
    const ang = 0.45 + (i / 2) * Math.PI * 2;
    const petal = new THREE.ConeGeometry(0.064 * fScale, 0.18 * fScale, 3);
    petal.scale(0.84, 1.0, 0.44);
    petal.translate(0, 0.056 * fScale, 0);
    petal.rotateX(0.42);
    petal.rotateY(ang);
    petal.translate(0, 0.4 + 0.015 * fScale, 0);
    instPetalParts.push(petal);
  }
  const petalGeo = applyLotusGradientColors(mergeNormalized(instPetalParts), 0.35, 0.88, 0, 0, 0.35);
  const flowerInst = new THREE.InstancedMesh(petalGeo, daiSenMat, 360);
  const padGeo = createNotchedLotusPadGeometry(0.56, 8);
  const padInst = new THREE.InstancedMesh(padGeo, padMat, 460);
  const isInBridgeCorridor = (px: number, pz: number): boolean =>
    Math.abs(px - cx) < 3.6 && pz >= cz - 43.0 && pz <= cz - 5.5;

  for (let i = 0; i < 360; i++) {
    let fx = cx;
    let fz = cz;
    for (let attempt = 0; attempt < 16; attempt++) {
      const a = rand() * Math.PI * 2;
      const r = 10 + Math.sqrt(rand()) * 38;
      fx = cx + Math.cos(a) * r;
      fz = cz + Math.sin(a) * r;
      if (!isInBridgeCorridor(fx, fz)) break;
    }
    const sc = 0.82 + rand() * 0.55;
    setInstanceMatrix(flowerInst, i, fx, VIETNAM_WATER_LEVEL + 0.35 + rand() * 0.5, fz, 0, rand() * 6.28, 0, sc, sc, sc);
  }
  for (let i = 0; i < 460; i++) {
    let px = cx;
    let pz = cz;
    for (let attempt = 0; attempt < 16; attempt++) {
      const a = rand() * Math.PI * 2;
      const r = 8.5 + Math.sqrt(rand()) * 41.5;
      px = cx + Math.cos(a) * r;
      pz = cz + Math.sin(a) * r;
      if (!isInBridgeCorridor(px, pz)) break;
    }
    const sc = 0.7 + rand() * 0.75;
    setInstanceMatrix(padInst, i, px, VIETNAM_WATER_LEVEL + 0.04 + (rand() > 0.65 ? rand() * 0.45 : 0), pz, 0, rand() * 6.28, 0, sc, 1, sc);
  }
  flowerInst.instanceMatrix.needsUpdate = true;
  padInst.instanceMatrix.needsUpdate = true;

  // --- 200-Item Macro Visual QC & Expansion (060–073): Đại Liên Hoa Sanctuary ---
  const dlExpMarble: THREE.BufferGeometry[] = [];
  const dlExpRoof: THREE.BufferGeometry[] = [];
  const dlExpCrimson: THREE.BufferGeometry[] = [];
  const dlExpGold: THREE.BufferGeometry[] = [];
  const dlExpBronze: THREE.BufferGeometry[] = [];
  const dlExpOrb: THREE.BufferGeometry[] = [];
  const dlExpStem: THREE.BufferGeometry[] = [];

  // 060 & 065 & 069: Outer circular white-marble promenade ring, stepped shore ghats & viewing benches
  for (let i = 0; i < 24; i++) {
    const a0 = (i / 24) * Math.PI * 2;
    const a1 = ((i + 1) / 24) * Math.PI * 2;
    const am = (a0 + a1) * 0.5;
    const pr = 52.0;
    const px = cx + Math.cos(am) * pr;
    const pz = cz + Math.sin(am) * pr;
    addBoxPart(dlExpMarble, 14.2, 0.36, 3.6, px, baseY + 0.18, pz, -am + Math.PI * 0.5);
    if (i % 4 === 0) {
      addBoxPart(dlExpCrimson, 2.8, 0.42, 0.72, px, baseY + 0.52, pz, -am + Math.PI * 0.5);
    }
  }
  for (let st = 0; st < 4; st++) {
    addBoxPart(dlExpMarble, 16.0, 0.24, 1.1, cx, baseY + 0.12 - st * 0.18, cz + 50.0 - st * 0.9);
  }
  // 061: 4 Octagonal Lầu Vọng Nguyệt meditation pavilions at NE, NW, SE, SW lake corners
  for (const [vx, vz] of [[-38, -38], [38, -38], [-38, 38], [38, 38]] as Array<[number, number]>) {
    const px = cx + vx;
    const pz = cz + vz;
    addCylPart(dlExpMarble, 4.4, 4.8, 0.9, 8, px, baseY + 0.25, pz);
    for (let c = 0; c < 8; c++) {
      const ca = (c / 8) * Math.PI * 2;
      addCylPart(dlExpCrimson, 0.14, 0.16, 3.6, 6, px + Math.cos(ca) * 3.4, baseY + 2.5, pz + Math.sin(ca) * 3.4);
    }
    const pRoof = createVietnameseCurvedRoofGeometry(9.2, 9.2, 2.2, 2.2, 2.4, 0.85);
    pRoof.translate(px, baseY + 4.3, pz);
    dlExpRoof.push(pRoof);
    addCylPart(dlExpGold, 0.06, 0.22, 1.1, 6, px, baseY + 7.2, pz);
  }
  // 062 & 073: 8 Stone lotus-lantern pillars flanking the marble causeway with glowing pink orbs
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1;
    const lz = bridgeStartZ + 4.5 + (i % 4) * 7.8;
    const lx = cx + side * 2.55;
    const ly = bridgeArchY((lz - bridgeStartZ) / bridgeLen);
    dlExpMarble.push(...createAncientStoneLanternParts(lx, ly + 0.16, lz, 0.72));
    dlExpOrb.push(createLanternCoreGeometry(0.18, 0.32).translate(lx, ly + 1.48, lz));
  }
  // 063: Golden Dharma-wheel / lotus-stamen halo crown above central Đài Sen
  const haloWheel = new THREE.TorusGeometry(3.4, 0.16, 6, 20);
  haloWheel.translate(cx, baseY + 12.6, cz);
  dlExpGold.push(haloWheel);
  for (let sp = 0; sp < 8; sp++) {
    const sa = (sp / 8) * Math.PI * 2;
    const spoke = new THREE.CylinderGeometry(0.06, 0.06, 6.6, 5);
    spoke.rotateZ(sa);
    spoke.translate(cx, baseY + 12.6, cz);
    dlExpGold.push(spoke);
  }
  // 064, 067, 068, 071: Bridgehead bronze censers, dragon spouts, Bia Công Đức steles & flagpoles
  for (const side of [-1, 1]) {
    const tri = createBronzeIncenseTripodParts(cx + side * 3.6, baseY + 0.35, bridgeStartZ - 1.5, 0.78);
    dlExpMarble.push(...tri.limestoneParts);
    dlExpBronze.push(...tri.bronzeParts);
    dlExpGold.push(...tri.goldParts);
    addBoxPart(dlExpMarble, 2.2, 0.45, 2.2, cx + side * 14.5, baseY + 0.22, cz - 46);
    addBoxPart(dlExpMarble, 1.1, 2.4, 0.26, cx + side * 14.5, baseY + 1.6, cz - 46);
    addCylPart(dlExpMarble, 0.12, 0.16, 8.2, 6, cx + side * 26.0, baseY + 4.1, cz - 44);
    addCylPart(dlExpGold, 0.16, 0.05, 0.65, 6, cx + side * 26.0, baseY + 8.4, cz - 44);
  }
  for (let d = 0; d < 8; d++) {
    const da = (d / 8) * Math.PI * 2;
    addCylPart(dlExpMarble, 0.14, 0.22, 0.9, 6, cx + Math.cos(da) * 8.1, baseY + 0.55, cz + Math.sin(da) * 8.1, 0, Math.PI * 0.42);
  }
  // 066: 48 Tall emergent lotus-bud stems around central pedestal
  for (let s = 0; s < 48; s++) {
    const sa = (s / 48) * Math.PI * 2;
    const sr = 9.2 + (s % 4) * 3.8;
    const sx = cx + Math.cos(sa) * sr;
    const sz = cz + Math.sin(sa) * sr;
    addCylPart(dlExpStem, 0.03, 0.04, 1.35, 5, sx, VIETNAM_WATER_LEVEL + 0.65, sz);
    dlExpOrb.push(new THREE.ConeGeometry(0.14, 0.34, 6).translate(sx, VIETNAM_WATER_LEVEL + 1.42, sz));
  }

  // --- Wave 2 Macro Visual QC & Expansion (260–273): Đại Liên Hoa Meditation Bridges & Sutra Pillars ---
  // 260 & 262: 2 White-marble meditation bridges (Cầu Thiền) & 2 octagonal chanting platforms (Đài Tụng Kinh)
  for (const side of [-1, 1]) {
    const mx = cx + side * 34;
    addBoxPart(dlExpMarble, 18.0, 0.32, 2.8, mx, baseY + 0.65, cz);
    addBoxPart(dlExpMarble, 18.0, 0.16, 0.16, mx, baseY + 1.45, cz - 1.3);
    addBoxPart(dlExpMarble, 18.0, 0.16, 0.16, mx, baseY + 1.45, cz + 1.3);
    addCylPart(dlExpMarble, 4.2, 4.6, 0.65, 6, cx + side * 23, baseY + 0.32, cz);
    addCylPart(dlExpGold, 0.95, 1.15, 0.22, 6, cx + side * 23, baseY + 0.75, cz);
  }
  // 261: 4 Hexagonal Buddhist Sutra Pillars (Kinh Tràng Đá) at cardinal axes
  for (const [kx, kz] of [[cx - 46, cz], [cx + 46, cz], [cx, cz - 46], [cx, cz + 46]] as Array<[number, number]>) {
    addCylPart(dlExpMarble, 0.72, 0.85, 0.55, 6, kx, baseY + 0.28, kz);
    addCylPart(dlExpMarble, 0.36, 0.42, 4.4, 6, kx, baseY + 2.75, kz);
    addConePart(dlExpGold, 0.48, 0.95, 6, kx, baseY + 5.4, kz);
  }
  // 263 & 264: Tháp Chuông Sen (NE bell tower) & Tháp Trống Bát Nhã (NW drum pavilion)
  for (const side of [-1, 1]) {
    const tx = cx + side * 22;
    const tz = cz - 44;
    addBoxPart(dlExpMarble, 4.2, 0.55, 4.2, tx, baseY + 0.28, tz);
    for (const [ox, oz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) {
      addCylPart(dlExpCrimson, 0.12, 0.14, 3.6, 5, tx + ox, baseY + 2.35, tz + oz);
    }
    addConePart(dlExpRoof, 3.4, 1.65, 4, tx, baseY + 4.95, tz, Math.PI * 0.25);
    addCylPart(side > 0 ? dlExpBronze : dlExpCrimson, 0.48, 0.58, 0.85, 6, tx, baseY + 2.4, tz);
  }
  // 265, 268: 8 Marble lotus meditation stools & 8 outer promenade lantern pillars with glowing pink orbs
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const sx = cx + Math.cos(a) * 50.2;
    const sz = cz + Math.sin(a) * 50.2;
    addCylPart(dlExpMarble, 0.52, 0.48, 0.36, 6, sx, baseY + 0.45, sz);
    const lx = cx + Math.cos(a) * 54.0;
    const lz = cz + Math.sin(a) * 54.0;
    addCylPart(dlExpMarble, 0.14, 0.18, 2.4, 5, lx, baseY + 1.2, lz);
    addConePart(dlExpOrb, 0.24, 0.42, 5, lx, baseY + 2.6, lz);
  }
  // 266, 267, 269, 270, 271, 272, 273: Side portals, purification basin, stepping stones, wind-chime arches, sutra tablet, incense burners & ghat curbs
  for (const side of [-1, 1]) {
    addBoxPart(dlExpMarble, 0.75, 4.6, 0.75, cx + side * 52, baseY + 2.3, cz - 2.6);
    addBoxPart(dlExpMarble, 0.75, 4.6, 0.75, cx + side * 52, baseY + 2.3, cz + 2.6);
    addBoxPart(dlExpMarble, 0.95, 0.65, 6.4, cx + side * 52, baseY + 4.8, cz);
    addCylPart(dlExpGold, 0.55, 0.55, 0.16, 6, cx + side * 52, baseY + 5.5, cz, 0, Math.PI * 0.5);
  }
  addCylPart(dlExpMarble, 1.15, 0.85, 0.72, 6, cx, baseY + 0.36, cz - 46.5);
  for (let k = 0; k < 6; k++) {
    addCylPart(dlExpMarble, 0.68, 0.72, 0.12, 6, cx + (k < 3 ? -1 : 1) * (17 + (k % 3) * 1.8), baseY + 0.08, cz + 4.2);
  }
  for (const [vx, vz] of [[-38, -38], [38, -38], [-38, 38], [38, 38]] as Array<[number, number]>) {
    addBoxPart(dlExpGold, 1.8, 0.08, 0.08, cx + vx, baseY + 3.2, cz + vz + 4.4);
    addCylPart(dlExpBronze, 0.28, 0.22, 0.55, 5, cx + vx, baseY + 0.65, cz + vz + 4.6);
  }
  addBoxPart(dlExpMarble, 16.0, 0.42, 0.28, cx, baseY + 0.35, cz + 50.8);

  // --- Wave 3 Macro Visual QC & Expansion (516–543): Meditation Cloisters, Dharma Towers & Lotus Causeway ---
  const w3DlMarble: THREE.BufferGeometry[] = [];
  const w3DlRoof: THREE.BufferGeometry[] = [];
  const w3DlCrimson: THREE.BufferGeometry[] = [];
  const w3DlGold: THREE.BufferGeometry[] = [];
  const w3DlBronze: THREE.BufferGeometry[] = [];
  const w3DlOrb: THREE.BufferGeometry[] = [];
  const w3DlWood: THREE.BufferGeometry[] = [];
  const dlMarbleMat = ctx.materials.whiteMarble ?? ctx.materials.whitePlaster;
  const dlBronzeMat = ctx.materials.bronzePatina ?? ctx.materials.bronze;
  // 516–518: Eastern & western 3-bay curved meditation cloisters + 12 suspended lotus-petal lanterns
  for (const side of [-1, 1]) {
    for (let b = -1; b <= 1; b++) {
      const a = (side > 0 ? 0 : Math.PI) + b * 0.24;
      const mx = cx + Math.cos(a) * 51.2;
      const mz = cz + Math.sin(a) * 51.2;
      const ry = -a + Math.PI * 0.5;
      addW3Plinth(w3DlMarble, 9.6, 3.6, baseY + 0.42, baseY, mx, mz, ry);
      for (const lxOff of [-3.6, 0, 3.6]) {
        const px = mx + Math.cos(ry) * lxOff;
        const pz = mz - Math.sin(ry) * lxOff;
        addW3GroundedCol(w3DlCrimson, 0.11, 0.13, baseY + 3.45, baseY + 0.42, 5, px, pz);
      }
      addW3HipRoof(w3DlRoof, w3DlGold, 10.4, 4.4, baseY + 3.45, 1.05, mx, mz, ry);
      addConePart(w3DlOrb, 0.20, 0.36, 5, mx - Math.cos(a) * 1.4, baseY + 3.1, mz - Math.sin(a) * 1.4);
      addConePart(w3DlOrb, 0.20, 0.36, 5, mx + Math.cos(a) * 1.4, baseY + 3.1, mz + Math.sin(a) * 1.4);
      // 530: Timber sutra benches inside cloisters
      addBoxPart(w3DlWood, 2.2, 0.46, 0.58, mx, baseY + 0.65, mz, ry);
    }
  }
  // 519–521: Dharma bell & drum tower marble staircases + wooden bell striker log
  for (const side of [-1, 1]) {
    const tx = cx + side * 22;
    const tz = cz - 44;
    for (let st = 0; st < 3; st++) {
      addBoxPart(w3DlMarble, 2.6, 0.22, 0.68, tx, baseY + 0.11 + st * 0.18, tz + 2.4 + (2 - st) * 0.62);
    }
  }
  addCylPart(w3DlWood, 0.08, 0.08, 1.55, 5, cx + 22, baseY + 2.35, cz - 42.9, Math.PI * 0.5, 0);
  // 522–525: Causeway mid-span lotus lanterns, side-bridge marble balusters, 4 prayer-wheel alcoves & sandalwood offering tables
  for (const [lx, lz] of [[-2.4, cz - 28], [2.4, cz - 28], [-2.4, cz - 16], [2.4, cz - 16]] as Array<[number, number]>) {
    const lArchY = bridgeArchY((lz - bridgeStartZ) / bridgeLen);
    addW3GroundedCol(w3DlMarble, 0.14, 0.18, lArchY + 2.2, lArchY - 0.1, 5, cx + lx, lz);
    addConePart(w3DlOrb, 0.24, 0.42, 5, cx + lx, lArchY + 2.42, lz);
  }
  for (const side of [-1, 1]) {
    for (let p = 0; p < 5; p++) {
      const px = cx + side * (26.5 + p * 3.8);
      addW3GroundedPost(w3DlMarble, 0.16, 0.16, baseY + 1.45, baseY + 0.6, px, cz - 1.3);
      addW3GroundedPost(w3DlMarble, 0.16, 0.16, baseY + 1.45, baseY + 0.6, px, cz + 1.3);
    }
    // 525: Sandalwood offering tables seated cleanly on central Đài Sen terrace ring (r = 5.8m)
    addW3Plinth(w3DlMarble, 2.2, 1.1, baseY + 1.18, baseY, cx + side * 5.8, cz - 2.2);
    addBoxPart(w3DlGold, 2.3, 0.10, 1.18, cx + side * 5.8, baseY + 1.22, cz - 2.2);
  }
  for (const [px, pz] of [[-32, -40], [32, -40], [-32, 40], [32, 40]] as Array<[number, number]>) {
    addW3Plinth(w3DlMarble, 2.2, 1.4, baseY + 0.35, baseY, cx + px, cz + pz);
    for (const [ox, oz] of [[-0.85, -0.45], [0.85, -0.45], [-0.85, 0.45], [0.85, 0.45]]) {
      addW3GroundedCol(w3DlCrimson, 0.08, 0.10, baseY + 1.85, baseY + 0.35, 5, cx + px + ox, cz + pz + oz);
    }
    addCylPart(w3DlGold, 0.38, 0.38, 0.95, 6, cx + px, baseY + 1.05, cz + pz);
    addW3HipRoof(w3DlRoof, null, 2.5, 1.7, baseY + 1.85, 0.55, cx + px, cz + pz);
  }
  // 526–529, 531–543: Koi curbs, bronze ash cauldrons, 8 Eightfold Path medallions, Tam Quan lotus plinths, floating alms-bowls, eaves wind-bells, drinking fountain, Dharma wheel monument, incense pillars, northern viewing balconies, 8 ceramic lotus urns, sutra canopy, bridgehead posts, island tea tables, northern moon-gate, 6 beacon stalks & scuppers
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addCylPart(w3DlGold, 0.95, 0.95, 0.08, 6, cx + Math.cos(a) * 51.5, baseY + 0.38, cz + Math.sin(a) * 51.5);
    if (i < 6) {
      const ba = (i / 6) * Math.PI * 2 + 0.3;
      addW3GroundedCol(w3DlGold, 0.07, 0.09, baseY + 1.75, baseY - 0.3, 5, cx + Math.cos(ba) * 28.0, cz + Math.sin(ba) * 28.0);
      addConePart(w3DlOrb, 0.16, 0.32, 5, cx + Math.cos(ba) * 28.0, baseY + 1.92, cz + Math.sin(ba) * 28.0);
    }
  }
  for (const side of [-1, 1]) {
    addBoxPart(w3DlMarble, 8.5, 0.35, 0.35, cx + side * 14, baseY + 0.18, cz + 50.2);
    addCylPart(w3DlBronze, 0.62, 0.48, 0.95, 6, cx + side * 8.5, baseY + 0.48, cz - 42);
    addCylPart(w3DlMarble, 0.85, 1.05, 0.92, 6, cx + side * 5.2, baseY + 0.46, cz - 44);
    addCylPart(w3DlMarble, 3.6, 3.8, 0.38, 6, cx + side * 14, baseY + 0.32, cz - 48);
    // 539 & 540: Causeway bridgehead piers & island marble tea-tables
    addW3GroundedPost(w3DlMarble, 0.65, 0.65, baseY + 1.95, baseY, cx + side * 3.8, cz + 50.0);
    addConePart(w3DlGold, 0.32, 0.45, 5, cx + side * 3.8, baseY + 2.18, cz + 50.0);
    addCylPart(w3DlMarble, 0.65, 0.55, 0.62, 6, cx + side * 23, baseY + 0.95, cz + 2.2);
    for (const uz of [-4.2, -1.8, 1.8, 4.2]) {
      addCylPart(w3DlMarble, 0.42, 0.32, 0.65, 6, cx + side * 50.5, baseY + 0.32, cz + uz);
    }
  }
  for (const [fx, fz] of [[-18, -18], [18, -18], [-18, 18], [18, 18]] as Array<[number, number]>) {
    addCylPart(w3DlMarble, 0.95, 1.1, 0.55, 6, cx + fx, baseY + 0.28, cz + fz);
    addCylPart(w3DlGold, 0.68, 0.48, 0.45, 6, cx + fx, baseY + 0.78, cz + fz);
  }
  for (const [vx, vz] of [[-38, -38], [38, -38], [-38, 38], [38, 38]] as Array<[number, number]>) {
    addConePart(w3DlGold, 0.14, 0.32, 4, cx + vx + 2.2, baseY + 3.3, cz + vz + 2.2);
  }
  // 533, 534, 538, 541: Cam Lồ fountain, Dharma wheel monument, sutra tablet canopy & northern moon-gate
  addW3Plinth(w3DlMarble, 2.2, 2.2, baseY + 0.35, baseY, cx + 6.5, cz - 46.5);
  addCylPart(w3DlMarble, 0.95, 0.72, 0.85, 6, cx + 6.5, baseY + 0.76, cz - 46.5);
  addCylPart(w3DlGold, 0.18, 0.14, 0.42, 5, cx + 6.5, baseY + 1.36, cz - 46.5);
  addBoxPart(w3DlMarble, 2.4, 0.85, 1.4, cx, baseY + 0.42, cz - 52);
  addCylPart(w3DlGold, 1.15, 1.15, 0.18, 6, cx, baseY + 2.05, cz - 52, Math.PI * 0.5, 0);
  addW3Plinth(w3DlMarble, 3.2, 2.2, baseY + 0.35, baseY, cx, cz - 44.5);
  addBoxPart(w3DlMarble, 1.6, 2.2, 0.28, cx, baseY + 1.45, cz - 44.5);
  for (const ox of [-1.0, 1.0]) addW3GroundedCol(w3DlMarble, 0.10, 0.12, baseY + 2.85, baseY + 0.35, 5, cx + ox, cz - 44.5);
  addW3HipRoof(w3DlRoof, w3DlGold, 2.8, 1.8, baseY + 2.85, 0.68, cx, cz - 44.5);
  for (const ox of [-2.4, 2.4]) addW3GroundedPost(w3DlMarble, 0.75, 0.75, baseY + 4.4, baseY, cx + ox, cz - 55.5);
  addBoxPart(w3DlMarble, 5.8, 0.75, 0.85, cx, baseY + 4.55, cz - 55.5);
  for (const [ix, iz] of [[-51, 2], [51, 2], [2, -51], [2, 51]] as Array<[number, number]>) {
    addW3GroundedCol(w3DlMarble, 0.14, 0.18, baseY + 1.25, baseY, 5, cx + ix, cz + iz);
    addCylPart(w3DlBronze, 0.18, 0.14, 0.25, 5, cx + ix, baseY + 1.38, cz + iz);
  }
  addBoxPart(w3DlMarble, 2.4, 0.24, 0.65, cx, baseY + 0.12, cz + 54.2);

  addWave3Mesh(group, w3DlMarble, dlMarbleMat);
  addWave3Mesh(group, w3DlRoof, ctx.materials.terracottaRoof);
  addWave3Mesh(group, w3DlCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(group, w3DlGold, ctx.materials.gold);
  addWave3Mesh(group, w3DlBronze, dlBronzeMat);
  addWave3Mesh(group, w3DlOrb, daiSenMat);
  addWave3Mesh(group, w3DlWood, ctx.materials.darkWood);

  // --- Wave 4 Macro Visual QC & Outer Expansion (916–944): Outer Bodhi Gates, Singing Bowls, Prayer Pillars & Lotus-Tea Pavilion ---
  const w4DlMarble: THREE.BufferGeometry[] = [];
  const w4DlRoof: THREE.BufferGeometry[] = [];
  const w4DlCrimson: THREE.BufferGeometry[] = [];
  const w4DlGold: THREE.BufferGeometry[] = [];
  const w4DlBronze: THREE.BufferGeometry[] = [];
  const w4DlOrb: THREE.BufferGeometry[] = [];
  const w4DlWood: THREE.BufferGeometry[] = [];
  // 916 & 917: Northern & Southern Bodhi-Leaf Lantern Archways (cz ± 62)
  for (const s of [-1, 1]) {
    const az = cz + s * 62;
    const ay = Math.max(baseY, ctx.getHeight(cx, az));
    for (const ox of [-3.4, 3.4]) addW3GroundedPost(w4DlMarble, 0.62, 0.62, ay + 4.4, ay, cx + ox, az);
    addBoxPart(w4DlMarble, 7.8, 0.58, 0.72, cx, ay + 4.4, az);
    addW3HipRoof(w4DlRoof, w4DlGold, 8.4, 2.0, ay + 4.68, 0.92, cx, az);
  }
  // 918–922: Twin outer lakeside meditation decks, 4 singing-bowl pedestals, 8 sutra prayer pillars, 12 floating candle-lotus rings & zen water-clapper
  for (const s of [-1, 1]) {
    addBoxPart(w4DlMarble, 5.4, 0.35, 8.6, cx + s * 57.5, baseY + 0.32, cz);
    addBoxPart(w4DlWood, 4.6, 0.14, 7.8, cx + s * 57.5, baseY + 0.56, cz);
  }
  for (const [dx, dz] of [[-44, -44], [44, -44], [-44, 44], [44, 44]]) {
    addW3GroundedCol(w4DlMarble, 0.24, 0.30, baseY + 1.15, baseY, 6, cx + dx, cz + dz);
    addCylPart(w4DlGold, 0.36, 0.22, 0.28, 6, cx + dx, baseY + 1.28, cz + dz);
  }
  for (let p = 0; p < 8; p++) {
    const pa = (p / 8) * Math.PI * 2 + Math.PI / 8;
    const px = cx + Math.cos(pa) * 63.0;
    const pz = cz + Math.sin(pa) * 63.0;
    addW3GroundedCol(w4DlMarble, 0.22, 0.26, baseY + 3.2, baseY, 6, px, pz);
    addConePart(w4DlGold, 0.28, 0.42, 5, px, baseY + 3.42, pz);
  }
  for (let f = 0; f < 12; f++) {
    const fa = (f / 12) * Math.PI * 2;
    addConePart(w4DlOrb, 0.24, 0.32, 5, cx + Math.cos(fa) * 34.0, VIETNAM_WATER_LEVEL + 0.18, cz + Math.sin(fa) * 34.0);
  }
  addCylPart(w4DlMarble, 0.68, 0.75, 0.55, 6, cx + 61, baseY + 0.28, cz + 12);
  addCylPart(w4DlWood, 0.06, 0.07, 1.25, 5, cx + 61, baseY + 0.82, cz + 12, 0.45, 0);
  // 923–928: Lotus-Tea Ceremony Pavilion (west lawn), 4 white-jade incense burners, 4 shoe-rack benches, 8 lotus-bud bollards, bell pavilion (east lawn) & Bodhi shrine ring
  const tpX = cx - 64;
  const tpZ = cz + 14;
  const tpY = Math.max(baseY, ctx.getHeight(tpX, tpZ));
  addW3Plinth(w4DlMarble, 5.2, 4.6, tpY + 0.42, tpY, tpX, tpZ);
  for (const [ox, oz] of [[-2.0, -1.7], [2.0, -1.7], [-2.0, 1.7], [2.0, 1.7]]) addW3GroundedCol(w4DlCrimson, 0.10, 0.12, tpY + 2.95, tpY + 0.42, 5, tpX + ox, tpZ + oz);
  addW3HipRoof(w4DlRoof, w4DlGold, 6.0, 5.4, tpY + 2.95, 1.15, tpX, tpZ);
  for (const [ix, iz] of [[-5.5, -58], [5.5, -58], [-5.5, 58], [5.5, 58]]) addBoxPart(w4DlMarble, 0.92, 0.85, 0.92, cx + ix, baseY + 0.42, cz + iz);
  for (let b = 0; b < 4; b++) addBoxPart(w4DlWood, 2.2, 0.48, 0.62, cx + (b < 2 ? -56 : 56), baseY + 0.24, cz + (b % 2 === 0 ? -14 : 14));
  for (let b = 0; b < 8; b++) {
    const ba = (b / 8) * Math.PI * 2;
    addW3GroundedPost(w4DlMarble, 0.28, 0.28, baseY + 1.05, baseY, cx + Math.cos(ba) * 66, cz + Math.sin(ba) * 66);
    addConePart(w4DlGold, 0.18, 0.26, 4, cx + Math.cos(ba) * 66, baseY + 1.18, cz + Math.sin(ba) * 66);
  }
  const bpX = cx + 64;
  const bpZ = cz - 14;
  const bpY = Math.max(baseY, ctx.getHeight(bpX, bpZ));
  addW3Plinth(w4DlMarble, 4.2, 4.2, bpY + 0.42, bpY, bpX, bpZ);
  for (const [ox, oz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) addW3GroundedCol(w4DlCrimson, 0.10, 0.12, bpY + 3.1, bpY + 0.42, 5, bpX + ox, bpZ + oz);
  addCylPart(w4DlBronze, 0.42, 0.56, 1.05, 6, bpX, bpY + 2.05, bpZ);
  addW3HipRoof(w4DlRoof, w4DlGold, 5.0, 5.0, bpY + 3.1, 1.15, bpX, bpZ);
  addCylPart(w4DlMarble, 2.4, 2.6, 0.48, 6, cx, baseY + 0.24, cz - 68);
  // 929–944: 12 stepping stones, 6 floating oil-lamps, sutra desk, koi balcony, Dharma podium, lotus fountain, 2 alms chests, 4 wind-chime standards, 2 sutra steles, labyrinth curb, lotus skiff, 4 ash urns, 8 lanterns, 4 benches, mõ gỗ stand & bronze signpost
  for (let s = 0; s < 12; s++) addCylPart(w4DlMarble, 0.48, 0.52, 0.10, 5, tpX + 3.5 + s * 1.1, baseY + 0.05, tpZ - s * 0.8);
  for (let o = 0; o < 6; o++) {
    const oa = (o / 6) * Math.PI * 2 + 0.3;
    addW3GroundedCol(w4DlBronze, 0.06, 0.08, VIETNAM_WATER_LEVEL + 1.05, VIETNAM_WATER_LEVEL - 0.5, 5, cx + Math.cos(oa) * 28, cz + Math.sin(oa) * 28);
    addConePart(w4DlOrb, 0.18, 0.28, 4, cx + Math.cos(oa) * 28, VIETNAM_WATER_LEVEL + 1.18, cz + Math.sin(oa) * 28);
  }
  addBoxPart(w4DlWood, 1.6, 0.76, 0.72, tpX, tpY + 0.8, tpZ);
  addBoxPart(w4DlMarble, 3.6, 0.35, 2.8, cx - 48, baseY + 0.32, cz + 38);
  addCylPart(w4DlMarble, 2.6, 2.8, 0.42, 6, cx + 64, baseY + 0.21, cz + 26);
  addCylPart(w4DlGold, 1.6, 1.6, 0.08, 6, cx + 64, baseY + 0.46, cz + 26);
  addCylPart(w4DlMarble, 1.1, 0.85, 0.88, 6, cx - 8.5, baseY + 0.44, cz + 64);
  for (const s of [-1, 1]) addBoxPart(w4DlCrimson, 0.95, 0.82, 0.65, cx + s * 4.2, baseY + 0.41, cz + 56);
  for (const [wx, wz] of [[-58, -28], [58, -28], [-58, 28], [58, 28]]) addW3GroundedCol(w4DlCrimson, 0.06, 0.08, baseY + 3.4, baseY, 5, cx + wx, cz + wz);
  for (const s of [-1, 1]) addBoxPart(w4DlMarble, 1.15, 2.1, 0.28, cx + s * 6.8, baseY + 1.05, cz - 62);
  addCylPart(w4DlMarble, 3.4, 3.4, 0.14, 6, cx + 48, baseY + 0.07, cz + 48);
  addBoxPart(w4DlWood, 3.6, 0.38, 1.15, cx - 32, VIETNAM_WATER_LEVEL + 0.16, cz + 26, 0.4);
  for (let u = 0; u < 4; u++) addCylPart(w4DlBronze, 0.22, 0.18, 0.58, 5, cx + (u < 2 ? -10 : 10), baseY + 0.29, cz + (u % 2 === 0 ? -56 : 56));
  for (let l = 0; l < 8; l++) {
    const la = (l / 8) * Math.PI * 2 + 0.2;
    addW3GroundedPost(w4DlMarble, 0.26, 0.26, baseY + 1.25, baseY, cx + Math.cos(la) * 58.5, cz + Math.sin(la) * 58.5);
  }
  for (let b = 0; b < 4; b++) {
    const ba = (b / 4) * Math.PI * 2 + Math.PI * 0.25;
    addBoxPart(w4DlMarble, 2.4, 0.48, 0.68, cx + Math.cos(ba) * 60, baseY + 0.24, cz + Math.sin(ba) * 60, -ba);
  }
  addBoxPart(w4DlCrimson, 0.95, 0.72, 0.58, bpX - 3.6, bpY + 0.36, bpZ);
  addW3GroundedPost(w4DlGold, 0.22, 0.22, baseY + 2.2, baseY, cx + 8.5, cz + 66);

  addWave3Mesh(group, w4DlMarble, dlMarbleMat);
  addWave3Mesh(group, w4DlRoof, ctx.materials.terracottaRoof);
  addWave3Mesh(group, w4DlCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(group, w4DlGold, ctx.materials.gold);
  addWave3Mesh(group, w4DlBronze, dlBronzeMat);
  addWave3Mesh(group, w4DlOrb, daiSenMat);
  addWave3Mesh(group, w4DlWood, ctx.materials.darkWood);

  // --- Wave 5 Macro Visual QC & Heritage Details (1316–1344): E/W Bodhi Arches, 4 Outer Gazebos, Drum Pavilion & Outer Ring ---
  const w5DlMarble: THREE.BufferGeometry[] = [];
  const w5DlRoof: THREE.BufferGeometry[] = [];
  const w5DlCrimson: THREE.BufferGeometry[] = [];
  const w5DlGold: THREE.BufferGeometry[] = [];
  const w5DlBronze: THREE.BufferGeometry[] = [];
  const w5DlOrb: THREE.BufferGeometry[] = [];
  const w5DlWood: THREE.BufferGeometry[] = [];
  // 1316 & 1317: Eastern & Western Bodhi-Leaf Lantern Archways (cx ± 70, cz)
  for (const s of [-1, 1]) {
    const ax = cx + s * 70;
    const ay = Math.max(baseY, ctx.getHeight(ax, cz));
    for (const oz of [-3.4, 3.4]) addW3GroundedPost(w5DlMarble, 0.62, 0.62, ay + 4.4, ay, ax, cz + oz);
    addBoxPart(w5DlMarble, 0.72, 0.58, 7.8, ax, ay + 4.4, cz);
    addW3HipRoof(w5DlRoof, w5DlGold, 2.0, 8.4, ay + 4.68, 0.92, ax, cz);
  }
  // 1318: Four Outer-Ring Lotus Meditation Gazebos (NE/NW/SE/SW at r = 72m)
  for (const [gx, gz] of [[-51, -51], [51, -51], [-51, 51], [51, 51]]) {
    const gy = Math.max(baseY, ctx.getHeight(cx + gx, cz + gz));
    addW3Plinth(w5DlMarble, 4.4, 4.4, gy + 0.38, gy, cx + gx, cz + gz);
    for (const [ox, oz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) addW3GroundedCol(w5DlCrimson, 0.09, 0.11, gy + 2.85, gy + 0.38, 5, cx + gx + ox, cz + gz + oz);
    addW3HipRoof(w5DlRoof, w5DlGold, 5.2, 5.2, gy + 2.85, 1.05, cx + gx, cz + gz);
  }
  // 1319–1328: 12 boundary stanchions, 7-tier prayer-lamp tree, Dharma-wheel stele, SE timber bridge, ablution basin, 8 floating orbs, sutra cabinet, 4 marble vases, Zen gravel curb & Bronze Temple-Drum Pavilion
  for (let st = 0; st < 12; st++) {
    const sa = (st / 12) * Math.PI * 2 + 0.14;
    const sx = cx + Math.cos(sa) * 73.5;
    const sz = cz + Math.sin(sa) * 73.5;
    addW3GroundedPost(w5DlMarble, 0.24, 0.24, baseY + 1.15, baseY, sx, sz);
    addConePart(w5DlGold, 0.16, 0.24, 4, sx, baseY + 1.28, sz);
  }
  addBoxPart(w5DlMarble, 1.85, 0.55, 1.85, cx, baseY + 0.28, cz - 74);
  addW3GroundedCol(w5DlBronze, 0.10, 0.18, baseY + 3.4, baseY + 0.55, 5, cx, cz - 74);
  addConePart(w5DlOrb, 0.34, 0.48, 5, cx, baseY + 3.65, cz - 74);
  addCylPart(w5DlMarble, 1.35, 1.35, 0.28, 6, cx + 12, baseY + 1.55, cz - 68, Math.PI * 0.5, 0);
  addBoxPart(w5DlWood, 5.8, 0.22, 2.2, cx + 38, baseY + 0.42, cz + 56, -0.55);
  addBoxPart(w5DlMarble, 2.2, 0.68, 0.95, cx - 10, baseY + 0.34, cz + 70);
  for (let fo = 0; fo < 8; fo++) {
    const fa = (fo / 8) * Math.PI * 2 + 0.4;
    addConePart(w5DlOrb, 0.22, 0.34, 4, cx + Math.cos(fa) * 38.5, VIETNAM_WATER_LEVEL + 0.22, cz + Math.sin(fa) * 38.5);
  }
  addBoxPart(w5DlCrimson, 1.45, 1.65, 0.65, tpX - 4.8, tpY + 0.82, tpZ);
  for (const [vx, vz] of [[-66, -6.5], [-66, 6.5], [66, -6.5], [66, 6.5]]) addCylPart(w5DlMarble, 0.36, 0.28, 0.95, 6, cx + vx, baseY + 0.48, cz + vz);
  addBoxPart(w5DlMarble, 5.2, 0.22, 3.6, cx - 38, baseY + 0.11, cz - 56);
  const dpDlX = cx - 64;
  const dpDlZ = cz - 14;
  const dpDlY = Math.max(baseY, ctx.getHeight(dpDlX, dpDlZ));
  addW3Plinth(w5DlMarble, 4.2, 4.2, dpDlY + 0.42, dpDlY, dpDlX, dpDlZ);
  for (const [ox, oz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) addW3GroundedCol(w5DlCrimson, 0.10, 0.12, dpDlY + 3.1, dpDlY + 0.42, 5, dpDlX + ox, dpDlZ + oz);
  addCylPart(w5DlCrimson, 0.52, 0.52, 0.82, 6, dpDlX, dpDlY + 1.95, dpDlZ, 0, Math.PI * 0.5);
  addW3HipRoof(w5DlRoof, w5DlGold, 5.0, 5.0, dpDlY + 3.1, 1.15, dpDlX, dpDlZ);
  // 1329–1344: Parasol rack, 4 rainwater basins, 6 prayer-scroll standards, merit stele, tea table, koi steps, wind-bell pergola, 8 stone lanterns, meditation deck, 4 offering pedestals, 4 bridge bollards, cymbal stand, compass medallion, 4 wood benches, 4 cardinal finials & outer monolith
  addBoxPart(w5DlWood, 2.2, 1.05, 0.55, cx - 10, baseY + 0.52, cz - 64);
  for (const [rx, rz] of [[-42, -56], [42, -56], [-42, 56], [42, 56]]) addCylPart(w5DlMarble, 0.65, 0.48, 0.42, 6, cx + rx, baseY + 0.21, cz + rz);
  for (let ps = 0; ps < 6; ps++) {
    const pa = (ps / 6) * Math.PI * 2 + 0.5;
    const px = cx + Math.cos(pa) * 68;
    const pz = cz + Math.sin(pa) * 68;
    addW3GroundedCol(w5DlCrimson, 0.06, 0.08, baseY + 3.8, baseY, 5, px, pz);
    addBoxPart(w5DlGold, 0.55, 1.45, 0.08, px, baseY + 2.85, pz);
  }
  addBoxPart(w5DlMarble, 1.25, 2.05, 0.34, cx - 12, baseY + 1.02, cz - 68);
  addBoxPart(w5DlWood, 1.35, 0.68, 0.85, tpX + 4.8, tpY + 0.34, tpZ);
  addBoxPart(w5DlMarble, 4.2, 0.45, 2.4, cx + 48, baseY + 0.22, cz - 38);
  for (let pg = 0; pg < 4; pg++) addW3GroundedCol(w5DlCrimson, 0.09, 0.11, baseY + 3.1, baseY, 5, cx + 10.5, cz + 64 + pg * 3.0);
  addBoxPart(w5DlGold, 0.35, 0.22, 9.8, cx + 10.5, baseY + 3.1, cz + 68.5);
  for (let l = 0; l < 8; l++) {
    const la = (l / 8) * Math.PI * 2 + 0.38;
    addW3GroundedPost(w5DlMarble, 0.28, 0.28, baseY + 1.65, baseY, cx + Math.cos(la) * 69.5, cz + Math.sin(la) * 69.5);
  }
  addBoxPart(w5DlWood, 4.2, 0.26, 3.2, cx + 68, baseY + 0.13, cz + 14);
  for (let op = 0; op < 4; op++) addW3GroundedCol(w5DlBronze, 0.14, 0.18, baseY + 1.15, baseY, 5, cx - 7.5 + op * 5.0, cz - 70);
  for (let bb = 0; bb < 4; bb++) addW3GroundedPost(w5DlMarble, 0.26, 0.26, baseY + 0.95, baseY, cx + 35 + (bb % 2) * 6.0, cz + 54 + Math.floor(bb / 2) * 4.0);
  addBoxPart(w5DlCrimson, 1.15, 0.78, 0.65, bpX + 4.2, bpY + 0.39, bpZ);
  addCylPart(w5DlMarble, 2.4, 2.4, 0.08, 6, cx, baseY + 0.04, cz + 69);
  for (let wb = 0; wb < 4; wb++) {
    const wa = (wb / 4) * Math.PI * 2 + 0.35;
    addBoxPart(w5DlWood, 2.2, 0.48, 0.62, cx + Math.cos(wa) * 65, baseY + 0.24, cz + Math.sin(wa) * 65, -wa);
  }
  for (const [fx, fz] of [[0, -78], [0, 78], [-78, 0], [78, 0]]) {
    addW3GroundedCol(w5DlGold, 0.08, 0.10, baseY + 4.2, baseY, 5, cx + fx, cz + fz);
    addConePart(w5DlOrb, 0.26, 0.42, 4, cx + fx, baseY + 4.45, cz + fz);
  }
  addBoxPart(w5DlMarble, 1.65, 2.65, 0.42, cx, baseY + 1.32, cz + 74);
  addBoxPart(w5DlGold, 1.15, 1.65, 0.46, cx, baseY + 1.42, cz + 74);

  addWave3Mesh(group, w5DlMarble, dlMarbleMat);
  addWave3Mesh(group, w5DlRoof, ctx.materials.terracottaRoof);
  addWave3Mesh(group, w5DlCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(group, w5DlGold, ctx.materials.gold);
  addWave3Mesh(group, w5DlBronze, dlBronzeMat);
  addWave3Mesh(group, w5DlOrb, daiSenMat);
  addWave3Mesh(group, w5DlWood, ctx.materials.darkWood);

  // --- Wave 23 Real-Photo QC: Marble Lotus-Bridge Stone Lanterns & Ceremonial Incense Censers ---
  const w23DlMarble: THREE.BufferGeometry[] = [];
  const w23DlBronze: THREE.BufferGeometry[] = [];
  const w23DlGold: THREE.BufferGeometry[] = [];
  const w23DlOrb: THREE.BufferGeometry[] = [];
  const w23DlRoof: THREE.BufferGeometry[] = [];
  const w23BridgeLanterns: Array<[number, number, number]> = [
    [cx - 2.85, bridgeArchY(0.6 / bridgeLen) + 0.16, bridgeStartZ + 0.6],
    [cx + 2.85, bridgeArchY(0.6 / bridgeLen) + 0.16, bridgeStartZ + 0.6],
    [cx - 2.85, bridgeArchY(1.0 - 0.6 / bridgeLen) + 0.16, bridgeEndZ - 0.6],
    [cx + 2.85, bridgeArchY(1.0 - 0.6 / bridgeLen) + 0.16, bridgeEndZ - 0.6],
    [cx - 8.2, baseY + 0.45, cz - 40.4],
    [cx + 8.2, baseY + 0.45, cz - 40.4]
  ];
  for (const [w23Lx, w23Ly, w23Lz] of w23BridgeLanterns) {
    // Deep grounded marble abutment pier + carved lotus collar + fire-chamber + pagoda roof cap + golden lotus bud
    addW3Plinth(w23DlMarble, 0.78, 0.78, w23Ly, baseY, w23Lx, w23Lz);
    addCylPart(w23DlMarble, 0.28, 0.36, 0.26, 4, w23Lx, w23Ly + 0.13, w23Lz);
    addCylPart(w23DlMarble, 0.16, 0.20, 0.72, 4, w23Lx, w23Ly + 0.62, w23Lz);
    addBoxPart(w23DlMarble, 0.56, 0.10, 0.56, w23Lx, w23Ly + 1.02, w23Lz);
    for (const [w23Mx, w23Mz] of [[-0.20, -0.20], [0.20, -0.20], [-0.20, 0.20], [0.20, 0.20]]) {
      addBoxPart(w23DlMarble, 0.06, 0.42, 0.06, w23Lx + w23Mx, w23Ly + 1.28, w23Lz + w23Mz);
    }
    addCylPart(w23DlOrb, 0.14, 0.14, 0.34, 4, w23Lx, w23Ly + 1.28, w23Lz);
    addBoxPart(w23DlRoof, 0.76, 0.10, 0.76, w23Lx, w23Ly + 1.54, w23Lz);
    addConePart(w23DlRoof, 0.50, 0.28, 4, w23Lx, w23Ly + 1.72, w23Lz, Math.PI * 0.25);
    addConePart(w23DlGold, 0.10, 0.22, 4, w23Lx, w23Ly + 1.94, w23Lz);
  }
  const w23Censers: Array<[number, number, number, boolean]> = [
    [cx - 3.2, baseY + 0.52, cz - 6.6, false],
    [cx + 3.2, baseY + 0.52, cz - 6.6, false],
    [cx - 5.0, baseY + 0.42, cz - 40.6, true],
    [cx + 5.0, baseY + 0.42, cz - 40.6, true]
  ];
  for (const [w23Cx, w23Cy, w23Cz, w23Deep] of w23Censers) {
    // Stepped marble censer plinth + 3-legged bronze đỉnh hương cauldron + dragon-ear handles + golden lid finial
    if (w23Deep) {
      addW3Plinth(w23DlMarble, 1.32, 1.32, w23Cy, baseY, w23Cx, w23Cz);
    } else {
      addBoxPart(w23DlMarble, 1.26, 0.22, 1.26, w23Cx, w23Cy + 0.11, w23Cz);
    }
    const w23TopY = w23Deep ? w23Cy : w23Cy + 0.22;
    addBoxPart(w23DlMarble, 1.02, 0.16, 1.02, w23Cx, w23TopY + 0.08, w23Cz);
    for (let w23L = 0; w23L < 3; w23L++) {
      const w23La = (w23L / 3) * Math.PI * 2 + Math.PI / 6;
      addCylPart(w23DlBronze, 0.06, 0.08, 0.38, 4, w23Cx + Math.cos(w23La) * 0.28, w23TopY + 0.34, w23Cz + Math.sin(w23La) * 0.28);
    }
    addCylPart(w23DlBronze, 0.40, 0.32, 0.48, 6, w23Cx, w23TopY + 0.74, w23Cz);
    addCylPart(w23DlBronze, 0.46, 0.42, 0.12, 6, w23Cx, w23TopY + 1.02, w23Cz);
    for (const w23Hs of [-1, 1]) {
      addBoxPart(w23DlBronze, 0.10, 0.42, 0.12, w23Cx + w23Hs * 0.46, w23TopY + 0.96, w23Cz);
    }
    addConePart(w23DlGold, 0.36, 0.24, 6, w23Cx, w23TopY + 1.18, w23Cz);
    addConePart(w23DlGold, 0.10, 0.20, 4, w23Cx, w23TopY + 1.36, w23Cz);
  }
  addWave3Mesh(group, w23DlMarble, dlMarbleMat);
  addWave3Mesh(group, w23DlBronze, dlBronzeMat);
  addWave3Mesh(group, w23DlGold, ctx.materials.gold);
  addWave3Mesh(group, w23DlOrb, daiSenMat);
  addWave3Mesh(group, w23DlRoof, ctx.materials.terracottaRoof);

  // 16 Sacred Bodhi & Weeping Willow Sanctuary Trees framing the outer white-jade promenade & Tam Quan flanks
  const dlTreeBark: THREE.BufferGeometry[] = [];
  const dlTreeLeaf: THREE.BufferGeometry[] = [];
  const dlTreeRand = mulberry32(49049);
  const dlTreePalette = ['#235e2c', '#2f7436', '#3d863f', '#4e9644'];
  const dlTreeAngles = [
    -2.75, -2.42, -2.10, -1.85, -1.28, -1.04, -0.72, -0.38,
    0.18, 0.52, 0.85, 2.28, 2.62, 2.96, -0.10, 3.24
  ];
  for (let ti = 0; ti < dlTreeAngles.length; ti++) {
    const a = dlTreeAngles[ti];
    const r = 56.5 + (ti % 3) * 4.5;
    const tx = cx + Math.cos(a) * r;
    const tz = cz + Math.sin(a) * r;
    const th = 7.2 + dlTreeRand() * 3.4;
    addCylPart(dlTreeBark, 0.20, 0.36, th + 1.2, 5, tx, baseY + th * 0.5 - 0.5, tz);
    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * Math.PI * 2 + dlTreeRand() * 0.7;
      const cr = c === 0 ? 0 : 2.2 + dlTreeRand() * 1.1;
      const cSize = c === 0 ? 5.6 : 4.2 + dlTreeRand() * 1.0;
      const colHex = dlTreePalette[(ti + c) % dlTreePalette.length];
      for (let k = 0; k < 2; k++) {
        const card = new THREE.PlaneGeometry(cSize, cSize * 0.86);
        card.rotateX((dlTreeRand() - 0.5) * 0.32);
        card.rotateY(k * Math.PI * 0.5 + dlTreeRand() * 0.8);
        card.translate(tx + Math.cos(ca) * cr, baseY + th + (c === 0 ? 0.9 : -0.2 + dlTreeRand() * 0.8), tz + Math.sin(ca) * cr);
        dlTreeLeaf.push(paintGeometryVertexColor(card, colHex));
      }
    }
  }
  const dlTreeLeafMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
        map: ctx.pbr.leafAtlas,
        alphaTest: 0.42,
        vertexColors: true,
        roughness: 0.80,
        metalness: 0.0,
        side: THREE.DoubleSide
      })
    : padMat;

  group.add(
    new THREE.Mesh(mergeNormalized(dlExpMarble), ctx.materials.whiteMarble ?? ctx.materials.whitePlaster),
    new THREE.Mesh(mergeNormalized(dlExpRoof), ctx.materials.terracottaRoof),
    new THREE.Mesh(mergeNormalized(dlExpCrimson), ctx.materials.crimsonLacquer),
    new THREE.Mesh(mergeNormalized(dlExpGold), ctx.materials.gold),
    new THREE.Mesh(mergeNormalized(dlExpBronze), ctx.materials.bronzePatina ?? ctx.materials.bronze),
    new THREE.Mesh(mergeNormalized(dlExpOrb), daiSenMat),
    new THREE.Mesh(mergeNormalized(dlExpStem), padMat),
    new THREE.Mesh(mergeNormalized(dlTreeBark), ctx.materials.bark),
    new THREE.Mesh(mergeNormalized(dlTreeLeaf), dlTreeLeafMat),
    colInst,
    baseInst,
    tvInst,
    flowerInst,
    padInst
  );
  tagMotifIds(group, ['HV-C01', 'HV-C04', 'HV-C05', 'HV-D01']);
  ctx.scene.add(group);
  return { group, daiSenMat };
}
