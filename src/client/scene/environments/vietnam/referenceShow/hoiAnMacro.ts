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



export function createHoiAnMacroSilkMat(uTimeObj: { uTime: { value: number } }): THREE.MeshStandardMaterial {
  const silkMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: new THREE.Color('#ffaa44'),
    emissiveIntensity: 0.45,
    roughness: 0.52
  });
  silkMat.userData.noDedupe = true;
  silkMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTimeObj.uTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec3 lp = vec3(0.0);
       #ifdef USE_INSTANCING
       lp = vec3(instanceMatrix[3].xyz);
       #endif
       transformed.x += sin(uTime * 1.35 + lp.x * 0.4 + lp.z * 0.35) * 0.06 * (0.5 - position.y);`
    );
  };
  return silkMat;
}


export function buildHoiAnGrandLanternQuarterMacro(
  ctx: VietnamBuilderContext,
  animList: Array<{ uTime: { value: number } }>
): { group: THREE.Group; silkMat: THREE.MeshStandardMaterial } {
  const uTimeObj = { uTime: { value: 0 } };
  animList.push(uTimeObj);

  // --- M2: HoiAnGrandLanternQuarter (640, 140) ---
  const qx = 640;
  const qz = 140;
  ctx.exclusionCircles.push({ x: qx, z: qz - 10, r: 118 });
  const qGroup = new THREE.Group();
  qGroup.name = 'HoiAnGrandLanternQuarter';
  const qY = ctx.getHeight(qx, qz);

  const colParts: THREE.BufferGeometry[] = [];
  const roofParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const wallParts: THREE.BufferGeometry[] = [];
  const winParts: THREE.BufferGeometry[] = [];

  // Twin monumental 2-tier Hội Quán pavilions (Left & Right) + Walk-in Hội Quán Phúc Kiến Interior Assembly Hall (ref 115_hoi_an_hoi_quan_phuc_kien_noi_that.jpg)
  for (const side of [-1, 1]) {
    const px = qx + side * 26;
    const pz = qz + 18;
    const py = ctx.getHeight(px, pz);
    for (const [ox, oz] of [[-4.2, -3.2], [4.2, -3.2], [-4.2, 3.2], [4.2, 3.2]]) {
      addCylPart(colParts, 0.30, 0.34, 9.0, 8, px + ox, py + 4.5, pz + oz);
    }
    addBoxPart(woodParts, 10.6, 0.35, 8.2, px, py + 5.2, pz); // upper balcony deck
    addBoxPart(woodParts, 10.8, 0.95, 0.25, px, py + 5.85, pz + 4.0);
    addBoxPart(woodParts, 10.8, 0.95, 0.25, px, py + 5.85, pz - 4.0);
    const r1 = createVietnameseCurvedRoofGeometry(13.0, 10.2, 6.4, 4.4, 2.8, 0.85);
    r1.translate(px, py + 5.1, pz);
    roofParts.push(r1);
    // Upper-story crimson clerestory walls so r2 seats flush with zero detached air gap
    addBoxPart(colParts, 7.4, 1.9, 5.4, px, py + 7.95, pz);
    const r2 = createVietnameseCurvedRoofGeometry(9.6, 7.2, 2.2, 1.0, 3.0, 1.05);
    r2.translate(px, py + 8.88, pz);
    roofParts.push(r2);
    addBoxPart(goldParts, 4.8, 0.45, 0.3, px, py + 4.7, pz + 3.2);
    // Ground-floor Hội Quán Phúc Kiến assembly hall sanctuary interior (ref 115):
    // Stepped stone-wood floor podium, ornate triple-gateway screen, Thiên Hậu Thánh Mẫu gilded shrine, model junk ship offering & hanging spiral incense coils (*nhang vòng*)
    addBoxPart(woodParts, 9.8, 0.26, 7.6, px, py + 0.13, pz);
    addBoxPart(colParts, 8.8, 3.8, 0.24, px, py + 2.0, pz + 3.45); // rear crimson sanctuary screen wall
    addBoxPart(goldParts, 3.6, 1.35, 1.15, px, py + 0.88, pz + 2.55); // Thiên Hậu gilded altar table
    addBoxPart(colParts, 2.4, 2.35, 0.85, px, py + 2.45, pz + 2.75); // ornate red-gold khám thờ alcove
    addCylPart(goldParts, 0.28, 0.38, 1.15, 8, px, py + 2.15, pz + 2.65); // seated Thiên Hậu Thánh Mẫu figure
    for (const gx of [-1.45, 1.45]) {
      addCylPart(colParts, 0.22, 0.26, 1.25, 7, px + gx, py + 0.88, pz + 2.55); // Thiên Lý Nhãn & Thuận Phong Nhĩ guardians
    }
    // Ceremonial wooden model Chinese merchant junk ship (*thuyền buồm Phúc Kiến*) on side offering stand
    addBoxPart(woodParts, 1.65, 0.36, 0.52, px - side * 2.4, py + 1.15, pz + 0.6);
    addCylPart(goldParts, 0.04, 0.05, 1.25, 5, px - side * 2.4, py + 1.85, pz + 0.6);
    addBoxPart(goldParts, 0.75, 0.62, 0.06, px - side * 2.4, py + 1.92, pz + 0.6);
    // 6 Conical spiral incense coils (*nhang vòng Hội Quán*) suspended beneath the ground-floor ceiling deck + Carved Cửa Võng (`HV-D12`) & Tứ Quý (`HV-C08`)
    for (const [cxOff, czOff] of [[-2.2, -1.2], [0, -1.2], [2.2, -1.2], [-1.6, 0.6], [0, 0.6], [1.6, 0.6]]) {
      const coilCone = new THREE.ConeGeometry(0.46, 0.72, 8, 1, true);
      coilCone.translate(px + cxOff, py + 4.35, pz + czOff);
      goldParts.push(coilCone);
    }
    goldParts.push(
      ...createCuaVongParts(px, py + 4.05, pz + 1.45, 3.6, 0.85, 0, 'long_phung'),
      ...createBasReliefPanelParts(px + side * 2.8, py + 2.1, pz + 3.3, 1.8, 0.85, 0, 'tu_quy')
    );
    // Side access staircase climbing cleanly to upper Hội Quán balcony
    const stairX = px + side * 6.2;
    for (let st = 0; st < 10; st++) {
      const f = st / 9;
      addBoxPart(woodParts, 1.9, 0.24, 0.65, stairX, py + 0.35 + f * 4.85, pz + 4.2 - f * 6.4);
    }
    colParts.push(...createPiercedBalustradeParts(stairX + side * 0.92, pz + 4.2, stairX + side * 0.92, pz - 2.2, py + 2.8, 0.85, 'con_tien'));
  }
  tagMotifIds(qGroup, [
    'HV-A04', 'HV-A06', 'HV-B10', 'HV-C08', 'HV-D08', 'HV-D10', 'HV-D12',
    'HV-D15', 'HV-I01', 'HV-J01', 'HV-J04', 'HV-NEW-MT-01', 'HV-NEW-MT-14'
  ]);

  // FIX R32: Illuminated 7-Tier Crimson Lattice Lantern Tower packed with glowing red/gold/cyan lanterns + red railing base (ref 02)
  const towerZ = qz - 42;
  const towerY = ctx.getHeight(qx, towerZ);
  const macroBridgeStone: THREE.BufferGeometry[] = [];
  addBoxPart(macroBridgeStone, 4.4, 0.75, 4.4, qx, towerY + 0.38, towerZ);
  // Crimson perimeter railing base around the 7-tier lantern tower
  colParts.push(
    ...createPiercedBalustradeParts(qx - 2.1, towerZ - 2.1, qx + 2.1, towerZ - 2.1, towerY + 0.75, 0.88, 'con_tien'),
    ...createPiercedBalustradeParts(qx - 2.1, towerZ + 2.1, qx + 2.1, towerZ + 2.1, towerY + 0.75, 0.88, 'con_tien'),
    ...createPiercedBalustradeParts(qx - 2.1, towerZ - 2.1, qx - 2.1, towerZ + 2.1, towerY + 0.75, 0.88, 'con_tien'),
    ...createPiercedBalustradeParts(qx + 2.1, towerZ - 2.1, qx + 2.1, towerZ + 2.1, towerY + 0.75, 0.88, 'con_tien')
  );
  const towerLanternCoords: Array<{ x: number; y: number; z: number; sc: number; col: THREE.Color }> = [];
  const towerTierColors = [
    new THREE.Color('#ff3628'), // crimson red
    new THREE.Color('#ffe07a'), // warm gold
    new THREE.Color('#2bb3b1')  // Hội An lantern cyan
  ];
  for (let t = 0; t < 7; t++) {
    const r = 1.48 - t * 0.13;
    const tierBaseY = towerY + 0.80 + t * 1.24;
    // 4 Crimson corner lattice posts per tier (open frame so glowing lanterns shine through!)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addCylPart(colParts, 0.08, 0.09, 1.24, 6, qx + sx * r * 0.82, tierBaseY + 0.62, towerZ + sz * r * 0.82);
      }
    }
    // Tiered upturned crimson pagoda eave cornice & golden trim ring
    const tierEave = createVietnameseCurvedRoofGeometry(r * 2.55, r * 2.55, r * 1.65, r * 1.65, 0.42, 0.22);
    tierEave.translate(qx, tierBaseY + 1.08, towerZ);
    roofParts.push(tierEave);
    addBoxPart(goldParts, r * 1.85, 0.10, r * 1.85, qx, tierBaseY + 1.04, towerZ);
    // Glowing central lantern core + 4 perimeter glowing lanterns per tier (red / gold / cyan)
    const tierCol = towerTierColors[t % 3];
    towerLanternCoords.push({ x: qx, y: tierBaseY + 0.58, z: towerZ, sc: Math.max(0.75, 1.35 - t * 0.09), col: tierCol });
    for (let c = 0; c < 4; c++) {
      const a = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
      towerLanternCoords.push({
        x: qx + Math.cos(a) * (r * 0.92),
        y: tierBaseY + 0.56,
        z: towerZ + Math.sin(a) * (r * 0.92),
        sc: 0.72,
        col: towerTierColors[(t + c) % 3]
      });
    }
  }
  // Golden pagoda finial crowning the 7th tier
  addCylPart(goldParts, 0.04, 0.14, 1.15, 8, qx, towerY + 10.1, towerZ);

  // FIX R32: Grounded Macro Chùa Cầu with full rows of crimson/ironwood columns supporting macroBridgeRoof cleanly down to deck!
  const brCenterZ = qz - 26;
  const brDeckY = towerY + 0.85;
  addBoxPart(colParts, 14.4, 0.55, 5.4, qx, brDeckY, brCenterZ);
  // Grounded stone & timber bridge piers supporting deck from below
  for (const pxOff of [-6.4, -3.2, 0, 3.2, 6.4]) {
    const pierH = Math.max(1.8, brDeckY - (ctx.getHeight(qx + pxOff, brCenterZ) - 0.8));
    for (const s of [-1, 1]) {
      addBoxPart(macroBridgeStone, 0.72, pierH, 0.72, qx + pxOff, brDeckY - 0.25 - pierH * 0.5, brCenterZ + s * 2.15);
    }
  }
  for (const s of [-1, 1]) {
    addBoxPart(colParts, 14.0, 1.05, 0.25, qx, brDeckY + 0.70, brCenterZ + s * 2.55);
    // Longitudinal crimson eave tie-beams directly beneath macroBridgeRoof eave
    addBoxPart(colParts, 14.4, 0.26, 0.26, qx, towerY + 4.35, brCenterZ + s * 2.48);
    // 6 Full-height crimson & ironwood roof support columns per side (zero air gap!)
    for (let c = 0; c < 6; c++) {
      const colX = qx - 6.4 + c * 2.56;
      const colH = 3.35; // spans cleanly from deck top (towerY + 1.10) to roof eave (towerY + 4.45)
      addCylPart(colParts, 0.17, 0.19, colH, 8, colX, towerY + 1.10 + colH * 0.5, brCenterZ + s * 2.48);
      addCylPart(macroBridgeStone, 0.24, 0.28, 0.20, 8, colX, towerY + 1.18, brCenterZ + s * 2.48);
    }
  }
  // Covered Chùa Cầu roof, Lai Viễn Kiều plaque, Bắc Đế Trấn Võ shrine & Dog/Monkey guardians on macro bridge
  const macroBridgeRoof = createVietnameseCurvedRoofGeometry(15.2, 6.2, 10.6, 1.6, 2.1, 0.42);
  macroBridgeRoof.translate(qx, towerY + 4.35, brCenterZ);
  roofParts.push(macroBridgeRoof);
  const macroBridgeLanterns: THREE.BufferGeometry[] = [];
  addChuaCauInteriorAndGuardians(
    colParts,
    goldParts,
    woodParts,
    macroBridgeStone,
    macroBridgeLanterns,
    qx,
    towerY + 1.15,
    brCenterZ,
    14.0,
    'x',
    qGroup,
    ctx
  );
  if (macroBridgeStone.length > 0) {
    qGroup.add(new THREE.Mesh(mergeNormalized(macroBridgeStone), ctx.materials.stone));
  }
  if (macroBridgeLanterns.length > 0) {
    qGroup.add(new THREE.Mesh(mergeNormalized(macroBridgeLanterns), ctx.materials.lanternCore ?? ctx.materials.gold));
  }

  // 12 Colonnaded Ochre Shophouses along both flanks with Mắt cửa Hội An, shuttered windows, doors & awnings
  for (const side of [-1, 1]) {
    const faceRotY = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    for (let i = 0; i < 6; i++) {
      const sx = qx + side * 28;
      const sz = qz - 48 + i * 18;
      const sy = ctx.getHeight(sx, sz);
      const frontX = sx - side * 4.55;
      addBoxPart(wallParts, 9.0, 5.2, 14.0, sx, sy + 2.6, sz);
      // Traditional paneled wooden sliding doors (*cửa bàn khoa*) & frame
      addBoxPart(woodParts, 0.35, 3.2, 10.4, frontX, sy + 1.6, sz);
      for (const doorOff of [-3.4, 0, 3.4]) {
        addBoxPart(woodParts, 0.16, 2.75, 2.3, frontX - side * 0.14, sy + 1.4, sz + doorOff);
      }
      // Iconic Hội An Door Eyes (*Mắt cửa Hội An*) mounted above main doorway
      const eyes = createHoiAnDoorEyesParts(frontX - side * 0.18, sy + 3.05, sz, faceRotY, 1.35, 0.18);
      woodParts.push(...eyes.woodParts);
      goldParts.push(...eyes.goldParts);
      // Sloped wooden street-front rain awning (*mái hiên gỗ*) + timber support struts
      addBoxPart(woodParts, 2.2, 0.14, 13.4, frontX - side * 1.0, sy + 3.18, sz, 0, 0, side * 0.24);
      for (const stZ of [-5.4, 0, 5.4]) {
        addCylPart(woodParts, 0.08, 0.09, 3.1, 6, frontX - side * 1.9, sy + 1.55, sz + stZ);
      }
      // Upper glowing windows framed by pairs of louvered wooden shutters
      for (const wz of [-2.8, 2.8]) {
        addBoxPart(winParts, 0.18, 1.4, 2.2, frontX - side * 0.08, sy + 4.05, sz + wz);
        addBoxPart(woodParts, 0.12, 1.45, 0.52, frontX - side * 0.16, sy + 4.05, sz + wz - 1.32);
        addBoxPart(woodParts, 0.12, 1.45, 0.52, frontX - side * 0.16, sy + 4.05, sz + wz + 1.32);
        addBoxPart(woodParts, 0.22, 0.12, 2.8, frontX - side * 0.16, sy + 3.28, sz + wz);
      }
      const sRoof = createVietnameseCurvedRoofGeometry(11.4, 15.6, 2.4, 10.8, 2.5, 0.32);
      sRoof.translate(sx, sy + 5.2, sz);
      roofParts.push(sRoof);
    }
  }

  const silkMat = createHoiAnMacroSilkMat(uTimeObj);
  ctx.extraMaterials.push(silkMat);

  // Street lantern shell optimized to 26 tris/instance (saves ~55k tris across canopy + lantern tower!)
  const shellMain = createRibbedLanternShellGeometry(0.28, 0.48, 4, 2);
  const topCap = new THREE.CylinderGeometry(0.11, 0.12, 0.07, 3, 1, true);
  topCap.translate(0, 0.27, 0);
  const botCap = new THREE.CylinderGeometry(0.10, 0.08, 0.06, 3, 1, true);
  botCap.translate(0, -0.26, 0);
  const tassel = new THREE.ConeGeometry(0.055, 0.26, 3, 1, true);
  tassel.translate(0, -0.42, 0);
  const lanternGeo = mergeNormalized([shellMain, topCap, botCap, tassel]);

  // Glowing lanterns packed inside the 7-tier Lantern Tower
  const towerLanternInst = new THREE.InstancedMesh(lanternGeo, silkMat, towerLanternCoords.length);
  for (let i = 0; i < towerLanternCoords.length; i++) {
    const lc = towerLanternCoords[i];
    setInstanceMatrix(towerLanternInst, i, lc.x, lc.y, lc.z, 0, i * 0.5, 0, lc.sc, lc.sc, lc.sc);
    towerLanternInst.setColorAt(i, lc.col);
  }
  towerLanternInst.instanceMatrix.needsUpdate = true;
  if (towerLanternInst.instanceColor) towerLanternInst.instanceColor.needsUpdate = true;
  qGroup.add(towerLanternInst);

  const canopyInst = new THREE.InstancedMesh(lanternGeo, silkMat, 640);
  const rand = mulberry32(22022);
  const cols = HOI_AN_LANTERN_PALETTE;
  let idx = 0;
  for (let row = 0; row < 20; row++) {
    const rz = qz - 40 + row * 4.6;
    const rowLift = (row % 2) * 0.4;
    // Catenary hanging cable spanning cleanly across street above every row of lanterns
    const wirePts: THREE.Vector3[] = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const wx = qx - 23.0 + t * 46.0;
      const sag = 0.72 * 4.0 * t * (1.0 - t);
      wirePts.push(new THREE.Vector3(wx, qY + 5.52 - sag + rowLift, rz));
    }
    woodParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wirePts), 10, 0.025, 4, false));

    for (let col = 0; col < 32 && idx < 640; col++) {
      const t = col / 31;
      const rx = qx - 21.5 + t * 43.0;
      const sag = 0.72 * 4.0 * t * (1.0 - t);
      const ry = qY + 5.2 - sag + rowLift;
      const sc = 0.9 + rand() * 0.35;
      setInstanceMatrix(canopyInst, idx, rx, ry, rz, 0, rand() * 3.14, 0, sc, sc, sc);
      canopyInst.setColorAt(idx, cols[Math.floor(rand() * cols.length)]);
      idx++;
    }
  }
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;

  // 96 Vertical crimson pillar lantern strings
  const cylGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.56, 6);
  const pillarLanterns = new THREE.InstancedMesh(cylGeo, silkMat, 96);
  let pIdx = 0;
  for (const side of [-1, 1]) {
    const px = qx + side * 26;
    for (const [ox, oz] of [[-4.2, -3.2], [4.2, -3.2], [-4.2, 3.2], [4.2, 3.2]]) {
      for (let k = 0; k < 12 && pIdx < 96; k++) {
        setInstanceMatrix(pillarLanterns, pIdx, px + ox * 1.08, qY + 1.2 + k * 0.68, qz + 18 + oz, 0, 0, 0, 1, 1, 1);
        pillarLanterns.setColorAt(pIdx, cols[2]);
        pIdx++;
      }
    }
  }
  pillarLanterns.instanceMatrix.needsUpdate = true;
  if (pillarLanterns.instanceColor) pillarLanterns.instanceColor.needsUpdate = true;

  const poolMat = ctx.sharedShaders
    ? ctx.sharedShaders.warmLightPool.material
    : (() => {
      const poolHelper = createWarmLightPoolMaterial();
      animList.push(poolHelper.uniforms);
      ctx.extraMaterials.push(poolHelper.material);
      return poolHelper.material;
    })();
  const poolGeo = new THREE.PlaneGeometry(7.2, 7.2);
  poolGeo.rotateX(-Math.PI / 2);
  const poolInst = new THREE.InstancedMesh(poolGeo, poolMat, 16);
  for (let i = 0; i < 16; i++) {
    const px = qx - 16 + (i % 4) * 10.5;
    const pz = qz - 32 + Math.floor(i / 4) * 24;
    setInstanceMatrix(poolInst, i, px, ctx.getHeight(px, pz) + 0.08, pz, 0, 0, 0, 1, 1, 1);
  }
  poolInst.instanceMatrix.needsUpdate = true;

  // --- 200-Item Macro Visual QC & Expansion (016–030): Phố Đèn Lồng Hội An ---
  const haExpStone: THREE.BufferGeometry[] = [];
  const haExpWood: THREE.BufferGeometry[] = [];
  const haExpWall: THREE.BufferGeometry[] = [];
  const haExpRoof: THREE.BufferGeometry[] = [];
  const haExpGold: THREE.BufferGeometry[] = [];
  const haExpLeaf: THREE.BufferGeometry[] = [];
  const haExpLantern: THREE.BufferGeometry[] = [];

  // 016 & 017: 4 additional 2-story ochre merchant shophouses extending the alleys + stepped fire-walls
  for (const [ex, ez, side] of [[qx - 28, qz - 66, -1], [qx + 28, qz - 66, 1], [qx - 28, qz + 60, -1], [qx + 28, qz + 60, 1]] as Array<[number, number, number]>) {
    const ey = ctx.getHeight(ex, ez);
    addBoxPart(haExpWall, 9.0, 5.2, 13.0, ex, ey + 2.6, ez);
    addBoxPart(haExpWall, 9.4, 5.8, 0.35, ex, ey + 2.9, ez - 6.6);
    addBoxPart(haExpWall, 9.4, 5.8, 0.35, ex, ey + 2.9, ez + 6.6);
    const er = createVietnameseCurvedRoofGeometry(11.2, 14.6, 2.4, 10.2, 2.4, 0.32);
    er.translate(ex, ey + 5.2, ez);
    haExpRoof.push(er);
    addBoxPart(haExpWood, 0.3, 3.0, 9.6, ex - side * 4.55, ey + 1.5, ez);
  }
  // 018, 019, 028, 030: Hanging carved shop signboards, bougainvillea trellises, display counters & doorway step-lanterns
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const sx = qx + side * 28;
      const sz = qz - 48 + i * 18;
      const sy = ctx.getHeight(sx, sz);
      const frontX = sx - side * 4.75;
      // 018: Hanging carved signboard
      addBoxPart(haExpWood, 0.14, 0.65, 2.2, frontX - side * 1.4, sy + 2.65, sz);
      addBoxPart(haExpGold, 0.16, 0.45, 1.9, frontX - side * 1.4, sy + 2.65, sz);
      // 019: Bougainvillea trellis pot on upper balcony
      addBoxPart(haExpRoof, 0.65, 0.48, 1.4, frontX - side * 0.3, sy + 3.45, sz);
      haExpLeaf.push(createSculptedRockGeometry(2100 + i * 2 + (side > 0 ? 1 : 0), 0.72, 0.55, 0.95, 1).translate(frontX - side * 0.35, sy + 4.15, sz));
      // 028: Sidewalk wooden display counter
      addBoxPart(haExpWood, 0.95, 0.85, 2.6, frontX - side * 0.75, sy + 0.42, sz + 3.2);
      // 030: Ground-level doorway step-lanterns
      const stepLan = createLanternCoreGeometry(0.18, 0.34);
      stepLan.translate(frontX - side * 0.45, sy + 0.35, sz - 2.2);
      haExpLantern.push(stepLan);
    }
  }
  // 020: Street-vendor bamboo shoulder-pole stalls & low wooden stools
  for (const [vx, vz] of [[qx - 18, qz - 12], [qx + 17, qz + 8], [qx - 16, qz + 24]] as Array<[number, number]>) {
    const vy = ctx.getHeight(vx, vz);
    addBoxPart(haExpWood, 1.45, 0.08, 0.08, vx, vy + 0.72, vz);
    for (const sOff of [-0.55, 0.55]) {
      addCylPart(haExpRoof, 0.28, 0.22, 0.32, 7, vx + sOff, vy + 0.22, vz);
      addBoxPart(haExpWood, 0.38, 0.26, 0.38, vx + sOff * 1.6, vy + 0.13, vz + 0.65);
    }
  }
  // 021 & 022: Lantern street posts, mossy stone curbs & carved stone bollards
  for (let p = 0; p < 10; p++) {
    const pz = qz - 42 + p * 10.5;
    for (const side of [-1, 1]) {
      const px = qx + side * 19.5;
      const py = ctx.getHeight(px, pz);
      addCylPart(haExpWood, 0.09, 0.11, 3.6, 6, px, py + 1.8, pz);
      addBoxPart(haExpWood, 0.65, 0.08, 0.08, px - side * 0.32, py + 3.45, pz);
      haExpLantern.push(createLanternCoreGeometry(0.18, 0.32).translate(px - side * 0.55, py + 3.15, pz));
    }
  }
  for (const bz of [qz - 54, qz + 52]) {
    for (const bx of [qx - 10, qx - 4, qx + 4, qx + 10]) {
      addCylPart(haExpStone, 0.22, 0.26, 0.85, 6, bx, ctx.getHeight(bx, bz) + 0.42, bz);
    }
  }
  // 023 & 024: Hội Quán Phúc Kiến guardian pedestals & bonsai planters
  for (const side of [-1, 1]) {
    const hx = qx + side * 26;
    const hz = qz + 18;
    const hy = ctx.getHeight(hx, hz);
    for (const gz of [hz - 4.8, hz + 4.8]) {
      addBoxPart(haExpStone, 0.95, 0.72, 0.95, hx - side * 5.8, hy + 0.36, gz);
      haExpStone.push(...createGuardianBeastParts(hx - side * 5.8, hy + 0.72, gz, side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5, 0.62, 'nghe'));
      addCylPart(haExpRoof, 0.48, 0.36, 0.55, 8, hx - side * 6.4, hy + 0.28, gz + (gz > hz ? 2.2 : -2.2));
      addCylPart(haExpLeaf, 0.62, 0.25, 1.35, 6, hx - side * 6.4, hy + 1.15, gz + (gz > hz ? 2.2 : -2.2));
    }
  }
  // 025 & 026: Chùa Cầu interior Bắc Đế Trấn Võ altar table & wooden bench seating
  addBoxPart(haExpGold, 1.8, 0.92, 0.85, qx, towerY + 1.62, brCenterZ - 1.2);
  addCylPart(haExpGold, 0.22, 0.16, 0.36, 8, qx, towerY + 2.26, brCenterZ - 1.2);
  for (const s of [-1, 1]) {
    addBoxPart(haExpWood, 9.6, 0.12, 0.55, qx, towerY + 1.62, brCenterZ + s * 1.95);
  }
  // 027: 3 crisscrossing overhead silk lantern garland strings in expanded alleys
  for (const gz of [qz - 62, qz + 56, qz + 64]) {
    for (let k = -6; k <= 6; k++) {
      haExpLantern.push(createLanternCoreGeometry(0.20, 0.36).translate(qx + k * 3.2, qY + 5.1 - Math.cos(k * 0.22) * 0.4, gz));
    }
  }
  // 029: Giếng Bá Lễ square mossy brick well in eastern side alley
  const wellHx = qx + 36;
  const wellHz = qz - 28;
  const wellHy = ctx.getHeight(wellHx, wellHz);
  addBoxPart(haExpStone, 2.2, 0.85, 2.2, wellHx, wellHy + 0.42, wellHz);
  addBoxPart(haExpWood, 0.12, 2.2, 0.12, wellHx - 0.9, wellHy + 1.5, wellHz);
  addBoxPart(haExpWood, 0.12, 2.2, 0.12, wellHx + 0.9, wellHy + 1.5, wellHz);
  addBoxPart(haExpWood, 2.0, 0.12, 0.12, wellHx, wellHy + 2.55, wellHz);

  // --- Wave 2 Macro Visual QC & Expansion (216–230): Hội An Silk Tailors, Wooden Canal Bridge & Alley Craft ---
  // 216, 217, 220: 2 Silk-tailor storefronts (Tiệm May Áo Dài), outdoor garment racks & vertical glowing lantern signs
  for (const [tx, tz, side] of [[qx - 28, qz - 22, -1], [qx + 28, qz - 4, 1]] as Array<[number, number, number]>) {
    const ty = ctx.getHeight(tx, tz);
    const fx = tx - side * 4.85;
    addBoxPart(haExpWood, 0.45, 2.4, 4.2, fx, ty + 1.2, tz);
    addBoxPart(haExpGold, 0.22, 1.45, 0.45, fx - side * 0.35, ty + 1.15, tz - 1.1);
    addBoxPart(haExpRoof, 0.22, 1.45, 0.45, fx - side * 0.35, ty + 1.15, tz + 1.1);
    addBoxPart(haExpWood, 0.08, 1.8, 2.4, fx - side * 1.1, ty + 0.9, tz);
    addCylPart(haExpLantern, 0.18, 0.18, 0.95, 5, fx - side * 1.35, ty + 2.45, tz - 2.4);
  }
  // 218: Humped dark-timber pedestrian canal footbridge (Cầu Gỗ Nhỏ Qua Kênh Phố Cổ)
  const wbrX = qx + 40;
  const wbrZ = qz + 6;
  const wbrY = ctx.getHeight(wbrX, wbrZ);
  addBoxPart(haExpWood, 8.6, 0.24, 2.8, wbrX, wbrY + 0.85, wbrZ);
  for (const s of [-1.32, 1.32]) {
    addBoxPart(haExpWood, 8.6, 0.12, 0.12, wbrX, wbrY + 1.75, wbrZ + s);
    for (const pxOff of [-3.8, 0, 3.8]) {
      addBoxPart(haExpWood, 0.14, 1.0, 0.14, wbrX + pxOff, wbrY + 1.3, wbrZ + s);
    }
  }
  // 219, 223, 228, 229: Cantilevered awning brackets, louvered shutter frames, downspouts & stone column bases
  for (const [ex, ez, side] of [[qx - 28, qz - 66, -1], [qx + 28, qz - 66, 1], [qx - 28, qz + 60, -1], [qx + 28, qz + 60, 1]] as Array<[number, number, number]>) {
    const ey = ctx.getHeight(ex, ez);
    const fx = ex - side * 4.6;
    addBoxPart(haExpWood, 1.8, 0.16, 10.4, fx - side * 0.9, ey + 3.1, ez);
    addBoxPart(haExpWood, 0.22, 1.6, 1.4, fx - side * 0.05, ey + 4.1, ez);
    addCylPart(haExpStone, 0.06, 0.06, 5.0, 5, fx, ey + 2.5, ez + 6.4);
    addBoxPart(haExpStone, 0.42, 0.35, 0.42, fx - side * 1.4, ey + 0.18, ez - 3.8);
    addBoxPart(haExpStone, 0.42, 0.35, 0.42, fx - side * 1.4, ey + 0.18, ez + 3.8);
  }
  // 221 & 222: 4 Sidewalk heritage tea tables & 3 vintage bicycle silhouettes
  for (const [tx, tz] of [[qx - 21, qz - 32], [qx + 21, qz - 16], [qx - 21, qz + 12], [qx + 21, qz + 28]] as Array<[number, number]>) {
    const ty = ctx.getHeight(tx, tz);
    addBoxPart(haExpWood, 0.85, 0.52, 0.85, tx, ty + 0.26, tz);
    addCylPart(haExpRoof, 0.12, 0.14, 0.16, 5, tx, ty + 0.6, tz);
  }
  for (const [bx, bz] of [[qx - 23.2, qz - 40], [qx + 23.2, qz + 4], [qx - 23.2, qz + 36]] as Array<[number, number]>) {
    const by = ctx.getHeight(bx, bz);
    addCylPart(haExpWood, 0.32, 0.32, 0.08, 6, bx, by + 0.34, bz - 0.52, 0, Math.PI * 0.5);
    addCylPart(haExpWood, 0.32, 0.32, 0.08, 6, bx, by + 0.34, bz + 0.52, 0, Math.PI * 0.5);
    addBoxPart(haExpWood, 0.08, 0.12, 1.1, bx, by + 0.68, bz);
  }
  // 224, 225, 230: Thanh Hà ceramic stall, ochre side-alley archway & Nước Mót herbal tea kiosk
  addBoxPart(haExpWood, 2.4, 0.78, 1.1, qx + 18, ctx.getHeight(qx + 18, qz - 34) + 0.39, qz - 34);
  for (const vxOff of [-0.6, 0, 0.6]) {
    addCylPart(haExpRoof, 0.14, 0.18, 0.36, 5, qx + 18 + vxOff, ctx.getHeight(qx + 18, qz - 34) + 0.96, qz - 34);
  }
  const archAx = qx + 34;
  const archAz = qz - 14;
  const archAy = ctx.getHeight(archAx, archAz);
  addBoxPart(haExpWall, 0.75, 3.8, 0.75, archAx, archAy + 1.9, archAz - 2.2);
  addBoxPart(haExpWall, 0.75, 3.8, 0.75, archAx, archAy + 1.9, archAz + 2.2);
  addBoxPart(haExpWall, 0.85, 0.95, 5.2, archAx, archAy + 4.1, archAz);
  addBoxPart(haExpRoof, 1.25, 0.35, 5.6, archAx, archAy + 4.75, archAz);
  const motX = qx - 19;
  const motZ = qz + 4;
  const motY = ctx.getHeight(motX, motZ);
  addBoxPart(haExpWood, 1.2, 0.92, 2.6, motX, motY + 0.46, motZ);
  addBoxPart(haExpLeaf, 0.4, 0.65, 2.2, motX, motY + 1.25, motZ);
  addConePart(haExpLantern, 0.22, 0.36, 5, motX, motY + 1.78, motZ);
  // 226 & 227: 6 Alternating diamond/garlic silk lanterns near Chùa Cầu & 4 corner terracotta planters
  for (let i = 0; i < 6; i++) {
    const lx = qx - 10 + i * 4.0;
    addConePart(haExpLantern, 0.22, 0.38, 5, lx, qY + 4.4, brCenterZ + (i % 2 === 0 ? -4.2 : 4.2));
  }
  for (const [px, pz] of [[qx - 21, qz - 50], [qx + 21, qz - 50], [qx - 21, qz + 48], [qx + 21, qz + 48]] as Array<[number, number]>) {
    const py = ctx.getHeight(px, pz);
    addBoxPart(haExpRoof, 1.1, 0.55, 1.1, px, py + 0.28, pz);
    addConePart(haExpLeaf, 0.72, 1.15, 5, px, py + 1.05, pz);
  }

  // --- Wave 3 Macro Visual QC & Expansion (430–458): Assembly Hall Inner Courtyard, Tailors, Lantern Workshops & Rooftops ---
  const w3HaCrimson: THREE.BufferGeometry[] = [];
  const w3HaRoof: THREE.BufferGeometry[] = [];
  const w3HaGold: THREE.BufferGeometry[] = [];
  const w3HaWood: THREE.BufferGeometry[] = [];
  const w3HaWall: THREE.BufferGeometry[] = [];
  const w3HaStone: THREE.BufferGeometry[] = [];
  const w3HaLeaf: THREE.BufferGeometry[] = [];
  const w3HaLantern: THREE.BufferGeometry[] = [];
  const leafMatHa = ctx.materials.bambooWeave ?? ctx.materials.ochreSand ?? ctx.materials.stone;
  // 430–434: Phúc Kiến Assembly Hall inner courtyard pond/rockery, spiral incense rack, model dragon-boat altar, ancestor tablet pavilion & stone dragon screen
  const fkX = qx;
  const fkZ = qz - 62;
  const fkY = ctx.getHeight(fkX, fkZ);
  addW3Plinth(w3HaStone, 5.2, 4.2, fkY + 0.52, fkY, fkX, fkZ + 6.5);
  addConePart(w3HaStone, 1.35, 1.95, 5, fkX, fkY + 1.48, fkZ + 6.5);
  // 431: Spiral incense rack
  for (const ixOff of [-1.8, 1.8]) addW3GroundedCol(w3HaWood, 0.08, 0.10, fkY + 2.85, fkY, 5, fkX + ixOff, fkZ + 2.2);
  addBoxPart(w3HaWood, 4.0, 0.12, 0.14, fkX, fkY + 2.82, fkZ + 2.2);
  for (const sxOff of [-1.1, 0, 1.1]) addConePart(w3HaGold, 0.26, 0.52, 5, fkX + sxOff, fkY + 2.42, fkZ + 2.2);
  // 432: Model dragon-boat altar
  addBoxPart(w3HaStone, 2.2, 0.78, 0.95, fkX - 5.4, fkY + 0.39, fkZ + 4.8);
  addBoxPart(w3HaCrimson, 1.85, 0.42, 0.52, fkX - 5.4, fkY + 0.98, fkZ + 4.8);
  addConePart(w3HaGold, 0.18, 0.45, 4, fkX - 6.3, fkY + 1.25, fkZ + 4.8);
  // 433: Ancestor tablet side pavilion
  const apX = fkX + 6.8;
  const apZ = fkZ + 4.2;
  const apY = ctx.getHeight(apX, apZ);
  addW3Plinth(w3HaStone, 3.8, 3.4, apY + 0.38, apY, apX, apZ);
  for (const [ox, oz] of [[-1.4, -1.2], [1.4, -1.2], [-1.4, 1.2], [1.4, 1.2]]) {
    addW3GroundedCol(w3HaCrimson, 0.10, 0.12, apY + 2.75, apY + 0.38, 5, apX + ox, apZ + oz);
  }
  addW3HipRoof(w3HaRoof, w3HaGold, 4.5, 4.1, apY + 2.75, 1.05, apX, apZ);
  // 434: Stone dragon screen
  addBoxPart(w3HaStone, 4.2, 2.1, 0.36, fkX, fkY + 1.05, fkZ + 10.6);
  addBoxPart(w3HaGold, 3.6, 0.22, 0.42, fkX, fkY + 2.15, fkZ + 10.6);
  // 435–437: Tailor shop Áo Dài mannequins, fabric swatch shelves & fitting mirror/stool
  for (const [tx, tz, side] of [[qx - 28, qz - 22, -1], [qx + 28, qz - 4, 1]] as Array<[number, number, number]>) {
    const ty = ctx.getHeight(tx, tz);
    const fx = tx - side * 5.8;
    // 435: Mannequin pair
    addW3GroundedCol(w3HaWood, 0.04, 0.06, ty + 1.35, ty, 5, fx, tz - 1.6);
    addConePart(w3HaCrimson, 0.24, 0.92, 5, fx, ty + 1.15, tz - 1.6);
    addW3GroundedCol(w3HaWood, 0.04, 0.06, ty + 1.35, ty, 5, fx, tz + 1.6);
    addConePart(w3HaGold, 0.24, 0.92, 5, fx, ty + 1.15, tz + 1.6);
    // 436: Fabric swatch shelving
    addBoxPart(w3HaWood, 0.48, 1.95, 1.85, fx + side * 0.45, ty + 0.98, tz + 3.2);
    addBoxPart(w3HaCrimson, 0.38, 0.32, 1.55, fx + side * 0.42, ty + 1.35, tz + 3.2);
    // 437: Standing mirror & fitting stool
    addBoxPart(w3HaWood, 0.14, 1.65, 0.72, fx - side * 0.35, ty + 0.82, tz - 3.2);
    addCylPart(w3HaWood, 0.32, 0.34, 0.32, 6, fx - side * 0.95, ty + 0.16, tz - 3.2);
  }
  // 438–440: Lantern workshop bamboo-rib bench, silk dye vats & overhead drying pole
  const lwX = qx + 20;
  const lwZ = qz + 18;
  const lwY = ctx.getHeight(lwX, lwZ);
  addBoxPart(w3HaWood, 2.6, 0.82, 1.15, lwX, lwY + 0.41, lwZ);
  addConePart(w3HaLantern, 0.24, 0.36, 5, lwX - 0.6, lwY + 1.02, lwZ);
  addConePart(w3HaGold, 0.22, 0.34, 5, lwX + 0.6, lwY + 1.0, lwZ);
  for (const dzOff of [-0.95, 0.95]) {
    addCylPart(w3HaRoof, 0.38, 0.32, 0.68, 6, lwX + 2.2, lwY + 0.34, lwZ + dzOff);
  }
  addW3GroundedPost(w3HaWood, 0.10, 0.10, lwY + 2.65, lwY, lwX - 1.8, lwZ + 2.2);
  addW3GroundedPost(w3HaWood, 0.10, 0.10, lwY + 2.65, lwY, lwX + 1.8, lwZ + 2.2);
  addBoxPart(w3HaWood, 3.8, 0.08, 0.08, lwX, lwY + 2.62, lwZ + 2.2);
  for (const lxOff of [-1.0, 0, 1.0]) addConePart(w3HaLantern, 0.20, 0.36, 5, lwX + lxOff, lwY + 2.32, lwZ + 2.2);
  // 441–444: Ochre alleyway arched shutter bays, mossy brick drain, heritage plaque/door-eyes & wall shrine niche
  for (const [ax, az, side] of [[qx - 28, qz - 42, -1], [qx + 28, qz - 42, 1], [qx - 28, qz + 34, -1], [qx + 28, qz + 34, 1]] as Array<[number, number, number]>) {
    const ay = ctx.getHeight(ax, az);
    const fx = ax - side * 4.75;
    addBoxPart(w3HaWood, 0.18, 1.35, 1.15, fx, ay + 4.2, az);
    addBoxPart(w3HaRoof, 0.55, 0.16, 1.35, fx - side * 0.22, ay + 4.95, az);
    addBoxPart(w3HaStone, 0.55, 0.14, 9.5, fx - side * 1.65, ay + 0.07, az);
    addBoxPart(w3HaGold, 0.14, 0.42, 1.65, fx - side * 0.1, ay + 2.95, az);
  }
  const nchY = ctx.getHeight(qx + 34, qz - 22);
  addBoxPart(w3HaWall, 0.65, 1.1, 0.65, qx + 34, nchY + 1.4, qz - 22);
  addW3HipRoof(w3HaRoof, null, 0.95, 0.95, nchY + 1.95, 0.35, qx + 34, qz - 22);
  // 445–447: Rooftop café terrace deck, parasols/tables & terracotta chimney/dormer
  const rtX = qx - 28;
  const rtZ = qz - 66;
  const rtY = ctx.getHeight(rtX, rtZ) + 5.65;
  addBoxPart(w3HaWood, 6.4, 0.18, 7.6, rtX, rtY, rtZ);
  addBoxPart(w3HaWood, 6.4, 0.10, 0.10, rtX, rtY + 0.95, rtZ + 3.7);
  addBoxPart(w3HaWood, 0.10, 0.10, 7.6, rtX + 3.1, rtY + 0.95, rtZ);
  for (const pzOff of [-1.8, 1.8]) {
    addW3GroundedCol(w3HaWood, 0.04, 0.05, rtY + 2.25, rtY, 5, rtX + 0.8, rtZ + pzOff);
    addConePart(w3HaCrimson, 1.15, 0.45, 6, rtX + 0.8, rtY + 2.38, rtZ + pzOff);
    addBoxPart(w3HaWood, 0.85, 0.55, 0.85, rtX + 0.8, rtY + 0.32, rtZ + pzOff);
  }
  addBoxPart(w3HaRoof, 0.65, 1.25, 0.65, qx + 28, ctx.getHeight(qx + 28, qz - 66) + 6.4, qz - 66);
  // 448–458: Chùa Cầu approach steps, cyclo, calligraphy stall, leather counter, rainwater jar, balcony rails, alley tie-beams, well bucket, street-food cart, UNESCO bollard & tassel banners
  for (let st = 0; st < 3; st++) {
    addBoxPart(w3HaStone, 1.0, 0.22, 4.4, qx - 12.2 - st * 0.72, qY + 0.12 + (2 - st) * 0.18, brCenterZ);
  }
  const cycY = ctx.getHeight(qx - 18, qz - 12);
  addBoxPart(w3HaWood, 0.95, 0.65, 1.65, qx - 18, cycY + 0.52, qz - 12);
  addCylPart(w3HaWood, 0.32, 0.32, 0.08, 6, qx - 18.52, cycY + 0.34, qz - 11.4, 0, Math.PI * 0.5);
  addCylPart(w3HaWood, 0.32, 0.32, 0.08, 6, qx - 17.48, cycY + 0.34, qz - 11.4, 0, Math.PI * 0.5);
  const calY = ctx.getHeight(qx + 18, qz + 32);
  addBoxPart(w3HaWood, 2.2, 0.78, 0.95, qx + 18, calY + 0.39, qz + 32);
  addBoxPart(w3HaCrimson, 0.32, 1.15, 0.06, qx + 17.5, calY + 1.35, qz + 32);
  addBoxPart(w3HaGold, 0.32, 1.15, 0.06, qx + 18.5, calY + 1.35, qz + 32);
  const lthY = ctx.getHeight(qx - 21, qz + 24);
  addBoxPart(w3HaWood, 1.9, 0.85, 0.85, qx - 21, lthY + 0.42, qz + 24);
  addCylPart(w3HaRoof, 0.42, 0.34, 0.78, 6, qx - 22.8, ctx.getHeight(qx - 22.8, qz - 56) + 0.39, qz - 56);
  addBoxPart(w3HaWood, 0.12, 0.85, 8.4, qx - 23.2, ctx.getHeight(qx - 23.2, qz + 60) + 4.1, qz + 60);
  addBoxPart(w3HaWood, 5.2, 0.16, 0.16, qx + 34, archAy + 3.6, archAz - 5.5);
  addConePart(w3HaLantern, 0.20, 0.36, 5, qx + 34, archAy + 3.25, archAz - 5.5);
  addCylPart(w3HaWood, 0.22, 0.18, 0.34, 5, wellHx + 1.4, wellHy + 0.18, wellHz + 0.8);
  addBoxPart(w3HaStone, 1.2, 0.16, 0.95, wellHx - 1.5, wellHy + 0.08, wellHz + 1.1);
  const fcY = ctx.getHeight(qx - 17, qz + 42);
  addBoxPart(w3HaWood, 1.65, 1.15, 0.95, qx - 17, fcY + 0.65, qz + 42);
  addConePart(w3HaLantern, 0.20, 0.32, 5, qx - 17, fcY + 1.55, qz + 42);
  addW3GroundedPost(w3HaStone, 0.42, 0.42, qY + 1.35, qY, qx - 15.5, qz - 48);
  for (let b = 0; b < 4; b++) {
    addBoxPart(w3HaCrimson, 0.10, 0.68, 0.42, qx - 19.5, qY + 3.15, qz - 28 + b * 14);
  }

  addWave3Mesh(qGroup, w3HaCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(qGroup, w3HaRoof, ctx.materials.terracottaRoof);
  addWave3Mesh(qGroup, w3HaGold, ctx.materials.gold);
  addWave3Mesh(qGroup, w3HaWood, ctx.materials.darkWood);
  addWave3Mesh(qGroup, w3HaWall, ctx.materials.yellowOchrePlaster);
  addWave3Mesh(qGroup, w3HaStone, ctx.materials.stone);
  addWave3Mesh(qGroup, w3HaLeaf, leafMatHa);
  addWave3Mesh(qGroup, w3HaLantern, silkMat);

  // --- Wave 4 Macro Visual QC & Outer Expansion (830–858): Quảng Đông Gatehouse, Silk Loom Bay, Nước Mót & Outer Old Town ---
  const w4HaCrimson: THREE.BufferGeometry[] = [];
  const w4HaRoof: THREE.BufferGeometry[] = [];
  const w4HaGold: THREE.BufferGeometry[] = [];
  const w4HaWood: THREE.BufferGeometry[] = [];
  const w4HaWall: THREE.BufferGeometry[] = [];
  const w4HaStone: THREE.BufferGeometry[] = [];
  const w4HaLeaf: THREE.BufferGeometry[] = [];
  const w4HaLantern: THREE.BufferGeometry[] = [];
  // 830 & 831: Quảng Đông Assembly Hall outer gatehouse & octagonal dragon-fountain basin (outer south qz + 82!)
  const qdX = qx;
  const qdZ = qz + 82;
  const qdY = Math.max(ctx.getHeight(qdX, qdZ), ctx.getHeight(qdX - 4, qdZ), ctx.getHeight(qdX + 4, qdZ));
  addW3Plinth(w4HaStone, 10.6, 5.2, qdY + 0.45, qdY, qdX, qdZ);
  for (const ox of [-4.2, -1.6, 1.6, 4.2]) {
    addW3GroundedCol(w4HaCrimson, 0.14, 0.16, qdY + 3.65, qdY + 0.45, 5, qdX + ox, qdZ - 1.6);
    addW3GroundedCol(w4HaCrimson, 0.14, 0.16, qdY + 3.65, qdY + 0.45, 5, qdX + ox, qdZ + 1.6);
  }
  addW3HipRoof(w4HaRoof, w4HaGold, 11.4, 6.0, qdY + 3.65, 1.45, qdX, qdZ);
  addCylPart(w4HaStone, 2.2, 2.4, 0.62, 6, qdX, qdY + 0.31, qdZ + 6.8);
  addCylPart(w4HaGold, 0.24, 0.34, 1.35, 5, qdX, qdY + 1.15, qdZ + 6.8);
  // 832–835: Tấn Ký courtyard terrace, silk-weaving loom bay, porcelain shopfront & Thanh Hà tile-kiln shed
  const tkHaX = qx;
  const tkHaZ = qz - 84;
  const tkHaY = ctx.getHeight(tkHaX, tkHaZ);
  addW3Plinth(w4HaStone, 9.6, 5.8, tkHaY + 0.38, tkHaY, tkHaX, tkHaZ);
  const loomX = qx + 44;
  const loomZ = qz - 48;
  const loomY = Math.max(ctx.getHeight(loomX, loomZ), ctx.getHeight(loomX + 2, loomZ));
  addW3Plinth(w4HaStone, 5.2, 4.0, loomY + 0.32, loomY, loomX, loomZ);
  for (const [ox, oz] of [[-2.1, -1.5], [2.1, -1.5], [-2.1, 1.5], [2.1, 1.5]]) addW3GroundedCol(w4HaWood, 0.09, 0.11, loomY + 2.75, loomY + 0.32, 5, loomX + ox, loomZ + oz);
  addW3HipRoof(w4HaRoof, null, 5.8, 4.6, loomY + 2.75, 1.05, loomX, loomZ);
  addBoxPart(w4HaWood, 2.2, 1.25, 1.05, loomX, loomY + 0.95, loomZ);
  const pcX = qx - 44;
  const pcZ = qz - 48;
  const pcY = ctx.getHeight(pcX, pcZ);
  addBoxPart(w4HaWall, 5.4, 3.2, 4.2, pcX, pcY + 1.6, pcZ);
  addW3HipRoof(w4HaRoof, null, 6.2, 4.8, pcY + 3.2, 1.15, pcX, pcZ);
  const klX = qx + 48;
  const klZ = qz + 44;
  const klY = ctx.getHeight(klX, klZ);
  addBoxPart(w4HaWall, 4.4, 2.4, 3.6, klX, klY + 1.2, klZ);
  addW3HipRoof(w4HaRoof, null, 5.0, 4.2, klY + 2.4, 0.95, klX, klZ);
  // 836–842: Nước Mót tea kiosk, watchmaker sign, lion gargoyle, yellow alley arch, cyclo canopy, lantern drying loft & paper-mask table
  const nmX = qx - 16;
  const nmZ = qz + 72;
  const nmY = ctx.getHeight(nmX, nmZ);
  addBoxPart(w4HaWood, 3.2, 0.88, 1.4, nmX, nmY + 0.44, nmZ);
  for (const ox of [-1.4, 1.4]) addW3GroundedCol(w4HaWood, 0.07, 0.08, nmY + 2.45, nmY, 5, nmX + ox, nmZ);
  addW3HipRoof(w4HaRoof, null, 3.8, 2.2, nmY + 2.45, 0.68, nmX, nmZ);
  addW3GroundedPost(w4HaWood, 0.10, 0.10, nmY + 2.8, nmY, nmX + 5.2, nmZ);
  addBoxPart(w4HaGold, 0.95, 0.48, 0.12, nmX + 5.7, nmY + 2.45, nmZ);
  addW3GroundedPost(w4HaStone, 0.42, 0.42, tkHaY + 1.6, tkHaY, qx - 16, qz - 76);
  for (const s of [-1, 1]) addW3GroundedPost(w4HaWall, 0.72, 0.72, tkHaY + 3.4, tkHaY, qx + s * 3.2, qz - 76);
  addBoxPart(w4HaWall, 7.2, 0.65, 0.85, qx, tkHaY + 3.4, qz - 76);
  addW3HipRoof(w4HaRoof, null, 7.8, 1.5, tkHaY + 3.72, 0.65, qx, qz - 76);
  const cyX = qx + 44;
  const cyZ = qz + 18;
  const cyY = ctx.getHeight(cyX, cyZ);
  for (const [ox, oz] of [[-2.4, -1.2], [2.4, -1.2], [-2.4, 1.2], [2.4, 1.2]]) addW3GroundedCol(w4HaWood, 0.08, 0.10, cyY + 2.5, cyY, 5, cyX + ox, cyZ + oz);
  addW3HipRoof(w4HaRoof, null, 5.4, 3.0, cyY + 2.5, 0.82, cyX, cyZ);
  addBoxPart(w4HaWood, 2.8, 1.85, 0.75, loomX, loomY + 1.25, loomZ + 4.2);
  addBoxPart(w4HaWood, 2.4, 0.82, 0.95, qx + 16, nmY + 0.41, qz + 72);
  for (let m = -1; m <= 1; m++) addConePart(w4HaLantern, 0.16, 0.28, 5, qx + 16 + m * 0.65, nmY + 1.0, qz + 72);
  // 843–858: 6 bougainvillea planters, 4 balcony brackets, stone well, Bàn Thờ Thiên, bamboo blinds, woodblock stand, bronze map, coffee cart, outer catenary span, 4 bonsai pedestals, tea-chest counter, flood-mark pillar, 4 benches, tassel stools, rain-chain & festival drum
  for (let p = 0; p < 6; p++) {
    const px = qx + (p < 3 ? -36 : 36);
    const pz = qz - 62 + (p % 3) * 44;
    addBoxPart(w4HaWall, 1.15, 0.58, 0.72, px, ctx.getHeight(px, pz) + 0.29, pz);
    addBoxPart(w4HaLeaf, 0.95, 0.65, 0.55, px, ctx.getHeight(px, pz) + 0.82, pz);
  }
  for (let b = 0; b < 4; b++) {
    const bx = qx + (b < 2 ? -34 : 34);
    const bz = qz + (b % 2 === 0 ? -52 : 52);
    addConePart(w4HaLantern, 0.18, 0.34, 5, bx, ctx.getHeight(bx, bz) + 3.6, bz);
  }
  addCylPart(w4HaStone, 0.95, 1.05, 0.75, 6, qx + 44, ctx.getHeight(qx + 44, qz - 18) + 0.38, qz - 18);
  addW3GroundedPost(w4HaWall, 0.32, 0.32, qdY + 1.65, qdY, qx - 36, qz + 76);
  addW3HipRoof(w4HaRoof, null, 0.78, 0.78, qdY + 1.65, 0.28, qx - 36, qz + 76);
  addBoxPart(w4HaLeaf, 4.2, 0.12, 1.1, pcX + 3.2, pcY + 2.4, pcZ, 0, 0.35, 0);
  addBoxPart(w4HaWood, 1.8, 0.82, 0.92, pcX, pcY + 0.41, pcZ + 4.2);
  addBoxPart(w4HaStone, 0.75, 0.95, 0.55, qx, tkHaY + 0.48, qz - 70);
  addBoxPart(w4HaGold, 0.78, 0.12, 0.58, qx, tkHaY + 1.02, qz - 70, 0, 0.35, 0);
  addBoxPart(w4HaWood, 1.6, 0.82, 0.85, qx + 22, nmY + 0.41, qz + 64);
  for (const s of [-1, 1]) addW3GroundedCol(w4HaCrimson, 0.08, 0.10, qdY + 4.4, qdY, 5, qx + s * 10.5, qz + 74);
  for (let l = -2; l <= 2; l++) addConePart(w4HaLantern, 0.20, 0.36, 5, qx + l * 3.8, qdY + 4.05, qz + 74);
  for (const [bx, bz] of [[-5.2, 5.2], [5.2, 5.2], [-5.2, 8.6], [5.2, 8.6]]) {
    addBoxPart(w4HaStone, 0.65, 0.72, 0.65, qdX + bx, qdY + 0.36, qdZ + bz);
    addConePart(w4HaLeaf, 0.42, 0.68, 5, qdX + bx, qdY + 1.05, qdZ + bz);
  }
  addBoxPart(w4HaWood, 2.2, 0.78, 0.85, pcX - 4.2, pcY + 0.39, pcZ);
  addW3GroundedPost(w4HaStone, 0.38, 0.38, qdY + 1.95, qdY, qx + 36, qz + 76);
  for (let b = 0; b < 4; b++) addBoxPart(w4HaWood, 1.85, 0.48, 0.55, qx + (b < 2 ? -12 : 12), qdY + 0.24, qz + 68 + (b % 2) * 5.0);
  for (let s = 0; s < 3; s++) addCylPart(w4HaWood, 0.22, 0.22, 0.36, 5, loomX - 3.6 + s * 0.75, loomY + 0.18, loomZ + 3.2);
  addCylPart(w4HaGold, 0.04, 0.04, 2.8, 4, pcX + 2.8, pcY + 1.4, pcZ + 2.2);
  addBoxPart(w4HaCrimson, 1.35, 0.85, 0.95, qdX, qdY + 0.88, qdZ - 3.8);
  addCylPart(w4HaGold, 0.42, 0.42, 0.65, 6, qdX, qdY + 1.15, qdZ - 3.8, 0, Math.PI * 0.5);

  addWave3Mesh(qGroup, w4HaCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(qGroup, w4HaRoof, ctx.materials.terracottaRoof);
  addWave3Mesh(qGroup, w4HaGold, ctx.materials.gold);
  addWave3Mesh(qGroup, w4HaWood, ctx.materials.darkWood);
  addWave3Mesh(qGroup, w4HaWall, ctx.materials.yellowOchrePlaster);
  addWave3Mesh(qGroup, w4HaStone, ctx.materials.stone);
  addWave3Mesh(qGroup, w4HaLeaf, leafMatHa);
  addWave3Mesh(qGroup, w4HaLantern, silkMat);

  // --- Wave 5 Macro Visual QC & Heritage Details (1230–1258): Phúc Kiến Side-Gate, Outer Arcade, Cao Lầu Stall & Craft Vignettes ---
  const w5HaCrimson: THREE.BufferGeometry[] = [];
  const w5HaRoof: THREE.BufferGeometry[] = [];
  const w5HaGold: THREE.BufferGeometry[] = [];
  const w5HaWood: THREE.BufferGeometry[] = [];
  const w5HaWall: THREE.BufferGeometry[] = [];
  const w5HaStone: THREE.BufferGeometry[] = [];
  const w5HaLeaf: THREE.BufferGeometry[] = [];
  const w5HaLantern: THREE.BufferGeometry[] = [];
  // 1230 & 1231: Phúc Kiến Heritage Side-Gate Pavilion (outer west qx - 52, qz + 18) & Outer East Shophouse Arcade Bay (qx + 54, qz - 2)
  const pkX = qx - 52;
  const pkZ = qz + 18;
  const pkY = Math.max(ctx.getHeight(pkX, pkZ), ctx.getHeight(pkX - 3, pkZ));
  addW3Plinth(w5HaStone, 6.8, 3.8, pkY + 0.38, pkY, pkX, pkZ);
  for (const ox of [-2.6, -0.9, 0.9, 2.6]) addW3GroundedCol(w5HaCrimson, 0.12, 0.14, pkY + 3.45, pkY + 0.38, 5, pkX + ox, pkZ);
  addW3HipRoof(w5HaRoof, w5HaGold, 7.6, 4.4, pkY + 3.45, 1.15, pkX, pkZ);
  const shX = qx + 54;
  const shZ = qz - 2;
  const shY = Math.max(ctx.getHeight(shX, shZ), ctx.getHeight(shX + 3, shZ));
  addW3Plinth(w5HaStone, 6.4, 4.8, shY + 0.35, shY, shX, shZ);
  addBoxPart(w5HaWall, 5.4, 3.1, 3.8, shX, shY + 1.9, shZ);
  addW3HipRoof(w5HaRoof, null, 6.6, 5.0, shY + 3.45, 1.15, shX, shZ);
  // 1232–1238: Quảng Đông twin guardian pedestals, lantern-frame bench, Cao Lầu stall, Thanh Hà pottery shelf, woodcarver log yard, Khám Thờ Tường niche & silk-bolt cart
  for (const s of [-1, 1]) {
    addBoxPart(w5HaStone, 1.05, 1.15, 1.05, qdX + s * 6.4, qdY + 0.58, qdZ + 2.8);
    addConePart(w5HaGold, 0.32, 0.48, 4, qdX + s * 6.4, qdY + 1.38, qdZ + 2.8);
  }
  addBoxPart(w5HaWood, 2.8, 0.84, 0.98, loomX + 5.2, loomY + 0.42, loomZ);
  const clX = qx - 28;
  const clZ = qz + 72;
  const clY = ctx.getHeight(clX, clZ);
  addBoxPart(w5HaWood, 3.2, 0.85, 1.35, clX, clY + 0.42, clZ);
  for (const ox of [-1.4, 1.4]) addW3GroundedCol(w5HaWood, 0.07, 0.08, clY + 2.45, clY, 5, clX + ox, clZ);
  addW3HipRoof(w5HaRoof, null, 3.8, 2.1, clY + 2.45, 0.65, clX, clZ);
  addConePart(w5HaLantern, 0.18, 0.32, 5, clX, clY + 2.15, clZ + 0.9);
  addBoxPart(w5HaWood, 2.4, 1.35, 0.65, klX - 4.8, klY + 0.68, klZ);
  addBoxPart(w5HaWood, 3.6, 0.68, 1.25, nmX + 9.2, nmY + 0.34, nmZ - 3.2);
  addBoxPart(w5HaWall, 1.65, 1.85, 0.48, qx - 36, qdY + 0.92, qz + 64);
  addW3HipRoof(w5HaRoof, null, 2.0, 0.92, qdY + 1.85, 0.36, qx - 36, qz + 64);
  addBoxPart(w5HaWood, 1.85, 0.92, 0.85, shX - 4.8, shY + 0.46, shZ + 3.2);
  addCylPart(w5HaCrimson, 0.14, 0.14, 0.95, 5, shX - 4.8, shY + 1.05, shZ + 3.2, 0, Math.PI * 0.5);
  // 1239–1248: 4 drainage grates, Gánh Hàng Rong stand, lattice screen, postbox pillar, incense-coil tripod, 4 lamp standards, clay-kneading slab, calligraphy table, 4 step stoops & birdcage rack
  for (let g = 0; g < 4; g++) addBoxPart(w5HaStone, 1.15, 0.12, 0.65, qx - 18 + g * 12, qdY + 0.06, qz + 62);
  addBoxPart(w5HaWood, 1.65, 0.08, 0.08, nmX - 3.6, nmY + 0.72, nmZ + 1.4);
  for (const s of [-1, 1]) addCylPart(w5HaLeaf, 0.28, 0.22, 0.34, 5, nmX - 3.6 + s * 0.65, nmY + 0.24, nmZ + 1.4);
  addBoxPart(w5HaWood, 3.4, 1.85, 0.16, tkHaX + 6.4, tkHaY + 0.92, tkHaZ);
  addW3GroundedPost(w5HaWall, 0.42, 0.42, tkHaY + 1.45, tkHaY, qx + 14, qz - 76);
  addBoxPart(w5HaCrimson, 0.46, 0.42, 0.46, qx + 14, tkHaY + 1.25, qz - 76);
  addW3GroundedCol(w5HaGold, 0.08, 0.10, qdY + 1.75, qdY, 5, qdX + 4.8, qdZ + 6.8);
  for (let l = 0; l < 4; l++) {
    const lz = qz - 32 + l * 22;
    const ly = ctx.getHeight(qx + 42, lz);
    addW3GroundedCol(w5HaWood, 0.06, 0.08, ly + 3.25, ly, 5, qx + 42, lz);
    addConePart(w5HaLantern, 0.18, 0.34, 5, qx + 42, ly + 3.35, lz);
  }
  addBoxPart(w5HaStone, 1.45, 0.42, 1.15, klX + 4.6, klY + 0.21, klZ);
  addBoxPart(w5HaWood, 2.2, 0.82, 0.95, pcX, pcY + 0.41, pcZ - 4.4);
  for (let st = 0; st < 4; st++) addBoxPart(w5HaStone, 1.65, 0.28, 0.72, qx + (st < 2 ? -40 : 40), ctx.getHeight(qx + (st < 2 ? -40 : 40), qz - 16 + (st % 2) * 32) + 0.14, qz - 16 + (st % 2) * 32);
  addW3GroundedPost(w5HaWood, 0.08, 0.08, cyY + 2.35, cyY, cyX - 4.8, cyZ);
  for (let bc = -1; bc <= 1; bc++) addConePart(w5HaLeaf, 0.16, 0.28, 5, cyX - 4.8 + bc * 0.55, cyY + 2.05, cyZ);
  // 1249–1258: Yin-yang tile stack, stone koi-trough, apothecary cabinet, twin southern lantern arches, clog-maker bench, bronze fire-bell, stone tea table, glue-pot stand, 6 bollards & UNESCO stele
  addBoxPart(w5HaRoof, 2.0, 0.78, 1.15, klX, klY + 0.39, klZ + 4.2);
  addBoxPart(w5HaStone, 2.4, 0.65, 1.25, tkHaX - 6.8, tkHaY + 0.32, tkHaZ);
  addBoxPart(w5HaWood, 1.65, 1.45, 0.65, shX - 4.8, shY + 0.72, shZ - 2.6);
  for (const s of [-1, 1]) {
    addW3GroundedCol(w5HaCrimson, 0.10, 0.12, qdY + 4.1, qdY, 5, qx + s * 6.5, qz + 90);
    addConePart(w5HaLantern, 0.20, 0.36, 5, qx + s * 3.0, qdY + 3.85, qz + 90);
  }
  addBoxPart(w5HaCrimson, 13.6, 0.22, 0.22, qx, qdY + 4.05, qz + 90);
  addBoxPart(w5HaWood, 1.65, 0.76, 0.82, pkX + 5.2, pkY + 0.38, pkZ);
  addW3GroundedCol(w5HaWood, 0.07, 0.09, qdY + 2.65, qdY, 5, qx + 28, qz + 76);
  addCylPart(w5HaGold, 0.18, 0.24, 0.32, 5, qx + 28, qdY + 2.35, qz + 76);
  addCylPart(w5HaStone, 0.78, 0.62, 0.72, 6, pkX, pkY + 0.36, pkZ + 5.2);
  addBoxPart(w5HaWood, 1.15, 0.78, 0.68, loomX - 4.8, loomY + 0.39, loomZ);
  for (let b = 0; b < 6; b++) addW3GroundedPost(w5HaStone, 0.32, 0.32, tkHaY + 1.05, tkHaY, qx - 10 + b * 4.0, qz - 90);
  addBoxPart(w5HaStone, 1.45, 2.25, 0.38, qx, qdY + 1.12, qz + 95);
  addBoxPart(w5HaGold, 1.05, 1.45, 0.42, qx, qdY + 1.25, qz + 95);

  addWave3Mesh(qGroup, w5HaCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(qGroup, w5HaRoof, ctx.materials.terracottaRoof);
  addWave3Mesh(qGroup, w5HaGold, ctx.materials.gold);
  addWave3Mesh(qGroup, w5HaWood, ctx.materials.darkWood);
  addWave3Mesh(qGroup, w5HaWall, ctx.materials.yellowOchrePlaster);
  addWave3Mesh(qGroup, w5HaStone, ctx.materials.stone);
  addWave3Mesh(qGroup, w5HaLeaf, leafMatHa);
  addWave3Mesh(qGroup, w5HaLantern, silkMat);

  // --- Wave 25 Real-Photo QC: Giếng Bá Lễ Square Cham-Brick Well & Canal Stone Bridge Details ---
  const w25HaStone: THREE.BufferGeometry[] = [];
  const w25HaWood: THREE.BufferGeometry[] = [];
  const w25HaRoof: THREE.BufferGeometry[] = [];
  // Giếng Bá Lễ: stepped square Cham-brick coping rim, recessed dark-stone water mouth, courtyard wing-walls, pulley roller & 2 earthenware water jars
  for (const w25Side of [-1, 1]) {
    addBoxPart(w25HaStone, 2.38, 0.16, 0.26, wellHx, wellHy + 0.92, wellHz + w25Side * 1.06);
    addBoxPart(w25HaStone, 0.26, 0.16, 1.86, wellHx + w25Side * 1.06, wellHy + 0.92, wellHz);
    addBoxPart(w25HaRoof, 0.28, 1.15, 2.6, wellHx + w25Side * 2.45, wellHy + 0.58, wellHz - 0.65);
  }
  addBoxPart(w25HaStone, 1.72, 0.08, 1.72, wellHx, wellHy + 0.86, wellHz);
  addCylPart(w25HaWood, 0.10, 0.10, 0.56, 6, wellHx, wellHy + 2.42, wellHz, 0, Math.PI * 0.5);
  addCylPart(w25HaWood, 0.025, 0.025, 1.48, 4, wellHx, wellHy + 1.66, wellHz);
  for (const w25JarOff of [-0.42, 0.42]) {
    addCylPart(w25HaRoof, 0.22, 0.18, 0.52, 6, wellHx - 1.55, wellHy + 0.42, wellHz + 1.1 + w25JarOff);
  }
  // Hội An Canal Footbridge (wbrX, wbrZ): grounded stone abutments, stepped stone approaches & 4 lotus-bud stone bridge-head bollards
  for (const w25End of [-1, 1]) {
    const w25AbX = wbrX + w25End * 4.75;
    const w25AbY = ctx.getHeight(w25AbX, wbrZ);
    addW3Plinth(w25HaStone, 1.35, 3.15, wbrY + 0.82, w25AbY, w25AbX, wbrZ);
    for (let w25St = 0; w25St < 2; w25St++) {
      const w25Sx = wbrX + w25End * (5.65 + w25St * 0.62);
      const w25TopY = wbrY + 0.58 - w25St * 0.26;
      addBoxPart(w25HaStone, 0.66, Math.max(0.28, w25TopY - w25AbY + 0.2), 2.9, w25Sx, (w25TopY + w25AbY - 0.2) * 0.5, wbrZ);
    }
    for (const w25Bs of [-1.32, 1.32]) {
      const w25Bx = wbrX + w25End * 4.32;
      addW3GroundedPost(w25HaStone, 0.26, 0.26, wbrY + 1.78, wbrY + 0.82, w25Bx, wbrZ + w25Bs);
      addConePart(w25HaStone, 0.18, 0.26, 4, w25Bx, wbrY + 1.91, wbrZ + w25Bs);
    }
  }
  addWave3Mesh(qGroup, w25HaStone, ctx.materials.stone);
  addWave3Mesh(qGroup, w25HaWood, ctx.materials.darkWood);
  addWave3Mesh(qGroup, w25HaRoof, ctx.materials.terracottaRoof);

  qGroup.add(
    new THREE.Mesh(mergeNormalized(colParts), ctx.materials.crimsonLacquer),
    new THREE.Mesh(mergeNormalized([...roofParts, ...haExpRoof]), ctx.materials.terracottaRoof),
    new THREE.Mesh(mergeNormalized([...goldParts, ...haExpGold]), ctx.materials.gold),
    new THREE.Mesh(mergeNormalized([...woodParts, ...haExpWood]), ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized([...wallParts, ...haExpWall]), ctx.materials.yellowOchrePlaster),
    new THREE.Mesh(mergeNormalized(winParts), silkMat),
    new THREE.Mesh(mergeNormalized(haExpStone), ctx.materials.stone),
    new THREE.Mesh(mergeNormalized(haExpLeaf), ctx.materials.bambooWeave ?? ctx.materials.ochreSand ?? ctx.materials.stone),
    new THREE.Mesh(mergeNormalized(haExpLantern), silkMat),
    canopyInst,
    pillarLanterns,
    poolInst
  );
  ctx.scene.add(qGroup);
  return { group: qGroup, silkMat };
}


export function buildHoaiRiverNightPromenadeMacro(
  ctx: VietnamBuilderContext,
  animList: Array<{ uTime: { value: number } }>
): {
  group: THREE.Group;
  silkMat: THREE.MeshStandardMaterial;
  skyMat: THREE.MeshStandardMaterial;
  flowerMat: THREE.MeshStandardMaterial;
} {
  const uTimeObj = { uTime: { value: 0 } };
  animList.push(uTimeObj);
  const silkMat = createHoiAnMacroSilkMat(uTimeObj);
  ctx.extraMaterials.push(silkMat);
  const cylGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.56, 10);
  const cols = HOI_AN_LANTERN_PALETTE;
  const rand = mulberry32(22023);

  // --- M3: HoaiRiverNightPromenade (760, 260) ---
  const rx = 760;
  const rz = 260;
  ctx.exclusionCircles.push({ x: rx, z: rz, r: 135 });
  const rGroup = new THREE.Group();
  rGroup.name = 'HoaiRiverNightPromenade';
  const brCrimsonParts: THREE.BufferGeometry[] = [];
  const brStoneParts: THREE.BufferGeometry[] = [];
  const bankWoodParts: THREE.BufferGeometry[] = [];
  const bankShopParts: THREE.BufferGeometry[] = [];
  const bankRoofParts: THREE.BufferGeometry[] = [];
  const bankGoldParts: THREE.BufferGeometry[] = [];
  const bankWinParts: THREE.BufferGeometry[] = [];

  // FIX R32: Gently Arched 92m CRIMSON-LACQUER Balustrade Bridge over Hoài River (z = 236..328) + Grounded Approach Staircases & Stone Abutments at BOTH ends!
  const brStartZ = rz - 24;
  const brSpanZ = 92.0;
  const brSegs = 24;
  const brArchY = (t: number): number => VIETNAM_WATER_LEVEL + 2.1 + Math.sin(clamp01(t) * Math.PI) * 2.35;
  for (let p = 0; p < brSegs; p++) {
    const t0 = p / brSegs;
    const t1 = (p + 1) / brSegs;
    const tm = (t0 + t1) * 0.5;
    const z0 = brStartZ + t0 * brSpanZ;
    const z1 = brStartZ + t1 * brSpanZ;
    const zm = (z0 + z1) * 0.5;
    const y0 = brArchY(t0);
    const y1 = brArchY(t1);
    const ym = brArchY(tm);
    const dz = z1 - z0;
    const dy = y1 - y0;
    const segLen = Math.hypot(dz, dy) + 0.08;
    const pitch = -Math.atan2(dy, dz);
    addBoxPart(brCrimsonParts, 4.8, 0.36, segLen, rx, ym, zm, 0, pitch, 0);
    for (const s of [-1, 1]) {
      addBoxPart(brCrimsonParts, 0.16, 0.14, segLen, rx + s * 2.1, ym + 1.12, zm, 0, pitch, 0);
      addBoxPart(brCrimsonParts, 0.12, 0.10, segLen, rx + s * 2.1, ym + 0.55, zm, 0, pitch, 0);
    }
  }
  for (let p = 0; p <= brSegs; p++) {
    const t = p / brSegs;
    const pz = brStartZ + t * brSpanZ;
    const py = brArchY(t);
    const pierH = Math.max(2.6, py - (VIETNAM_WATER_LEVEL - 1.6));
    for (const s of [-1, 1]) {
      addCylPart(brCrimsonParts, 0.14, 0.18, pierH, 8, rx + s * 2.1, py - pierH * 0.5, pz);
      addBoxPart(brCrimsonParts, 0.14, 1.05, 0.14, rx + s * 2.1, py + 0.65, pz);
      addBoxPart(brCrimsonParts, 0.09, 2.35, 0.09, rx + s * 2.1, py + 1.72, pz);
    }
    addBoxPart(brCrimsonParts, 4.6, 0.12, 0.12, rx, py + 2.85, pz);
  }
  // Grounded stepped stone abutments & approach staircases connecting BOTH ends of the 92m bridge cleanly into terrain
  const endDeckY = brArchY(0);
  for (const [endZ, dir] of [
    [brStartZ, -1],
    [brStartZ + brSpanZ, 1]
  ] as Array<[number, number]>) {
    const groundAtFoot = Math.min(VIETNAM_WATER_LEVEL - 0.2, ctx.getHeight(rx, endZ + dir * 7.5) - 0.35);
    const abutH = Math.max(2.8, endDeckY - groundAtFoot);
    // Solid stone abutment pier beneath bridge end
    addBoxPart(brStoneParts, 5.4, abutH, 2.4, rx, endDeckY - abutH * 0.5 - 0.12, endZ + dir * 0.8);
    // 8 descending stone-and-crimson approach steps from bridge deck down into bank terrain
    const steps = 8;
    for (let st = 0; st < steps; st++) {
      const f = st / (steps - 1);
      const sz = endZ + dir * (1.8 + st * 0.88);
      const topY = endDeckY - 0.14 - f * (endDeckY - Math.max(groundAtFoot + 0.2, ctx.getHeight(rx, sz) - 0.1));
      const blockH = Math.max(0.55, topY - (groundAtFoot - 0.4));
      addBoxPart(brStoneParts, 4.8, blockH, 0.96, rx, topY - blockH * 0.5, sz);
      // Crimson handrails stepping down both cheeks of approach stairs
      for (const s of [-1, 1]) {
        addBoxPart(brStoneParts, 0.36, blockH + 0.45, 0.96, rx + s * 2.25, topY - blockH * 0.5 + 0.22, sz);
        addBoxPart(brCrimsonParts, 0.14, 0.95, 0.14, rx + s * 2.15, topY + 0.55, sz);
      }
    }
  }

  // 10 riverside ochre shophouses along northern bank (z = 218) with Mắt cửa, doors, shutters & wooden awnings
  for (let i = 0; i < 10; i++) {
    const sx = rx - 110 + i * 24;
    const sz = 218;
    const sy = ctx.getHeight(sx, sz);
    const frontZ = sz + 5.05;
    addBoxPart(bankShopParts, 16, 4.8, 10, sx, sy + 2.4, sz);
    addBoxPart(bankWoodParts, 10.6, 2.9, 0.30, sx, sy + 1.45, frontZ);
    const eyes = createHoiAnDoorEyesParts(sx, sy + 2.85, frontZ + 0.14, 0, 1.35, 0.18);
    bankWoodParts.push(...eyes.woodParts);
    bankGoldParts.push(...eyes.goldParts);
    // Wooden awning projecting toward riverfront
    addBoxPart(bankWoodParts, 14.8, 0.14, 2.1, sx, sy + 2.95, frontZ + 0.95, 0, 0.24, 0);
    for (const ax of [-6.0, 0, 6.0]) {
      addCylPart(bankWoodParts, 0.08, 0.09, 2.85, 6, sx + ax, sy + 1.42, frontZ + 1.85);
    }
    // Upper shuttered windows facing Hoài River
    for (const wx of [-4.2, 4.2]) {
      addBoxPart(bankWinParts, 2.1, 1.25, 0.16, sx + wx, sy + 3.75, frontZ + 0.06);
      addBoxPart(bankWoodParts, 0.48, 1.32, 0.12, sx + wx - 1.28, sy + 3.75, frontZ + 0.12);
      addBoxPart(bankWoodParts, 0.48, 1.32, 0.12, sx + wx + 1.28, sy + 3.75, frontZ + 0.12);
    }
    const rf = createVietnameseCurvedRoofGeometry(17.5, 11.4, 12.0, 2.2, 2.4, 0.3);
    rf.translate(sx, sy + 4.8, sz);
    bankRoofParts.push(rf);
  }
  rGroup.add(
    new THREE.Mesh(mergeNormalized(brCrimsonParts), ctx.materials.crimsonLacquer),
    new THREE.Mesh(applyWorldBoxUV(mergeNormalized(brStoneParts), 2.2), ctx.materials.stone),
    new THREE.Mesh(mergeNormalized(bankWoodParts), ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(bankShopParts), ctx.materials.agedYellowPlaster ?? ctx.materials.yellowOchrePlaster),
    new THREE.Mesh(mergeNormalized(bankRoofParts), ctx.materials.terracottaRoof),
    new THREE.Mesh(mergeNormalized(bankGoldParts), ctx.materials.gold),
    new THREE.Mesh(mergeNormalized(bankWinParts), silkMat)
  );

  // 140 Bridge Rail & Overhead Lanterns following the arched bridge profile
  const brLanterns = new THREE.InstancedMesh(cylGeo, silkMat, 140);
  for (let i = 0; i < 140; i++) {
    const slot = i % 70;
    const t = slot / 69;
    const lz = brStartZ + t * brSpanZ;
    const lx = rx + (i < 70 ? -2.05 : 2.05);
    setInstanceMatrix(brLanterns, i, lx, brArchY(t) + 2.52, lz, 0, 0, 0, 0.85, 0.85, 0.85);
    brLanterns.setColorAt(i, cols[i % 2]);
  }
  brLanterns.instanceMatrix.needsUpdate = true;
  if (brLanterns.instanceColor) brLanterns.instanceColor.needsUpdate = true;
  rGroup.add(brLanterns);

  // 450 Animated Bobbing & Drifting Multi-Petal Blooming Hoa Đăng + 260 Sky Lanterns
  const flowerGeo = createBloomingHoaDangGeometry(1.18);
  const flowerMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    normalMap: ctx.pbr.bambooWeave?.normalMap ?? ctx.pbr.timber.normalMap,
    emissive: new THREE.Color('#ff8844'),
    emissiveIntensity: 0.55,
    side: THREE.DoubleSide
  });
  flowerMat.userData.noDedupe = true;
  flowerMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTimeObj.uTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec3 fPos = vec3(0.0);
       #ifdef USE_INSTANCING
       fPos = vec3(instanceMatrix[3].xyz);
       #endif
       transformed.y += sin(uTime * 2.1 + fPos.x * 0.55 + fPos.z * 0.72) * 0.055;
       transformed.x += mod(uTime * 0.24 + fPos.z * 1.35 + fPos.x * 0.35, 16.0) - 8.0;`
    );
  };
  ctx.extraMaterials.push(flowerMat);
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, 450);
  for (let i = 0; i < 450; i++) {
    const fx = rx + (rand() - 0.5) * 235;
    const fz = 248 + rand() * 72;
    setInstanceMatrix(flowerInst, i, fx, VIETNAM_WATER_LEVEL + 0.06, fz, 0, rand() * 6.28, 0, 1, 1, 1);
  }
  flowerInst.instanceMatrix.needsUpdate = true;

  const skyMat = new THREE.MeshStandardMaterial({
    color: '#ff9040',
    emissive: new THREE.Color('#ff6a2b'),
    emissiveIntensity: 0.45,
    roughness: 0.6
  });
  skyMat.userData.noDedupe = true;
  skyMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTimeObj.uTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec3 sp = vec3(0.0);
       #ifdef USE_INSTANCING
       sp = vec3(instanceMatrix[3].xyz);
       #endif
       transformed.y += mod(uTime * 0.85 + sp.x * 1.1 + sp.z * 1.7, 95.0);
       transformed.x += sin(uTime * 0.4 + sp.z) * 1.8;`
    );
  };
  ctx.extraMaterials.push(skyMat);
  const skyInst = new THREE.InstancedMesh(createLanternCoreGeometry(0.45, 0.78), skyMat, 260);
  for (let i = 0; i < 260; i++) {
    setInstanceMatrix(
      skyInst,
      i,
      rx + (rand() - 0.5) * 240,
      10 + rand() * 14,
      rz + (rand() - 0.5) * 180,
      0,
      rand() * 3.14,
      0,
      1,
      1,
      1
    );
  }
  skyInst.instanceMatrix.needsUpdate = true;

  // 6 Tapered Wooden River Sampans carrying lanterns along Hoài River
  for (let b = 0; b < 6; b++) {
    const bx = rx - 95 + b * 38;
    const bz = 268 + (b % 2) * 26;
    const sampan = new THREE.Group();
    const sParts: THREE.BufferGeometry[] = createTaperedSampanHullParts(6.6, 1.55, 0.52);
    addCylPart(sParts, 0.045, 0.055, 2.25, 6, 2.75, 1.22, 0);
    addCylPart(sParts, 0.04, 0.04, 0.75, 5, 2.45, 2.25, 0, 0, Math.PI * 0.5);
    sampan.add(new THREE.Mesh(mergeNormalized(sParts), ctx.materials.darkIronwood ?? ctx.materials.darkWood));
    const bowLantern = new THREE.Mesh(cylGeo, silkMat);
    bowLantern.position.set(2.15, 2.02, 0);
    sampan.add(bowLantern);
    sampan.position.set(bx, VIETNAM_WATER_LEVEL + 0.04, bz);
    rGroup.add(sampan);
    ctx.junkBoats.push({
      group: sampan,
      centerX: bx,
      centerZ: bz,
      radiusX: 2.2,
      radiusZ: 1.4,
      speed: 0.20,
      phase: b * 1.1
    });
  }

  // --- 200-Item Macro Visual QC & Expansion (031–044): Sông Hoài Promenade & Chợ Đêm An Hội ---
  const hrExpStone: THREE.BufferGeometry[] = [];
  const hrExpWood: THREE.BufferGeometry[] = [];
  const hrExpCrimson: THREE.BufferGeometry[] = [];
  const hrExpGold: THREE.BufferGeometry[] = [];
  const hrExpLantern: THREE.BufferGeometry[] = [];
  const hrExpLeaf: THREE.BufferGeometry[] = [];

  // 031 & 032: Continuous stone riverfront embankment wall & 3 stepped boat-landing stairs
  addBoxPart(hrExpStone, 232.0, 2.2, 2.4, rx, VIETNAM_WATER_LEVEL + 0.55, 231.0);
  for (const lsx of [rx - 64, rx - 18, rx + 54]) {
    for (let st = 0; st < 5; st++) {
      addBoxPart(hrExpStone, 5.2, 0.28, 0.72, lsx, VIETNAM_WATER_LEVEL + 0.18 + st * 0.26, 234.6 - st * 0.65);
    }
    // 037: Bamboo hoa đăng vendor baskets on landing steps
    addCylPart(hrExpGold, 0.42, 0.32, 0.28, 7, lsx + 1.8, VIETNAM_WATER_LEVEL + 0.95, 232.8);
  }
  // 033 & 034: 6 An Hội Night Market stalls on southern bank with fabric canopies & lantern racks
  for (let m = 0; m < 6; m++) {
    const mx = rx - 65 + m * 26;
    if (Math.abs(mx - rx) < 8) continue;
    const mz = 336.0;
    const my = Math.max(VIETNAM_WATER_LEVEL + 1.2, ctx.getHeight(mx, mz));
    for (const [ox, oz] of [[-2.4, -1.6], [2.4, -1.6], [-2.4, 1.6], [2.4, 1.6]]) {
      addCylPart(hrExpWood, 0.06, 0.07, 2.8, 5, mx + ox, my + 1.4, mz + oz);
    }
    const canopy = createGableRoofGeometry(5.6, 4.0, 1.15, 0.12, 'x');
    canopy.translate(mx, my + 2.8, mz);
    hrExpCrimson.push(canopy);
    addBoxPart(hrExpWood, 4.4, 0.78, 1.2, mx, my + 0.39, mz);
    for (let lk = -2; lk <= 2; lk++) {
      hrExpLantern.push(createLanternCoreGeometry(0.16, 0.30).translate(mx + lk * 0.9, my + 2.35, mz - 1.55));
    }
  }
  // 035 & 036: 8 riverside café tables & carved stone balustrades + streetlamps along northern quay
  for (let c = 0; c < 8; c++) {
    const cxTab = rx - 92 + c * 26;
    const czTab = 226.5;
    const cyTab = ctx.getHeight(cxTab, czTab);
    addCylPart(hrExpWood, 0.55, 0.55, 0.08, 8, cxTab, cyTab + 0.72, czTab);
    addCylPart(hrExpWood, 0.08, 0.12, 0.72, 6, cxTab, cyTab + 0.36, czTab);
    hrExpLantern.push(createLanternCoreGeometry(0.12, 0.22).translate(cxTab, cyTab + 0.88, czTab));
    // Heritage streetlamp
    addCylPart(hrExpWood, 0.08, 0.12, 3.8, 6, cxTab + 6.0, cyTab + 1.9, 229.6);
    hrExpLantern.push(createLanternCoreGeometry(0.22, 0.38).translate(cxTab + 6.0, cyTab + 3.95, 229.6));
  }
  hrExpStone.push(...createPiercedBalustradeParts(rx - 112, 229.8, rx - 4, 229.8, VIETNAM_WATER_LEVEL + 1.65, 0.82, 'lotus_stone'));
  hrExpStone.push(...createPiercedBalustradeParts(rx + 4, 229.8, rx + 112, 229.8, VIETNAM_WATER_LEVEL + 1.65, 0.82, 'lotus_stone'));
  // 038: 6 weeping riverside trees framing open promenade margins (>= 4.5m clear of all shophouses & stalls!)
  const hoaiTreeCoords: Array<[number, number]> = [
    [rx - 126, 225.5], [rx + 126, 225.5], [rx - 94, 328.0],
    [rx - 34, 328.0], [rx + 44, 328.0], [rx + 94, 328.0]
  ];
  for (let t = 0; t < hoaiTreeCoords.length; t++) {
    const [tx, tz] = hoaiTreeCoords[t];
    const ty = Math.max(VIETNAM_WATER_LEVEL + 1.0, ctx.getHeight(tx, tz));
    addCylPart(hrExpWood, 0.22, 0.32, 3.8, 6, tx, ty + 1.9, tz);
    hrExpLeaf.push(createSculptedRockGeometry(2400 + t, 3.4, 2.6, 3.4, 1).translate(tx, ty + 4.8, tz));
  }
  // 040 & 041 & 043: An Hội welcome archway at southern bridge end, mooring posts & timber viewing deck
  const archSz = brStartZ + brSpanZ + 2.0;
  const archSy = ctx.getHeight(rx, archSz);
  addCylPart(hrExpCrimson, 0.24, 0.28, 5.2, 7, rx - 3.0, archSy + 2.6, archSz);
  addCylPart(hrExpCrimson, 0.24, 0.28, 5.2, 7, rx + 3.0, archSy + 2.6, archSz);
  const anHoiRoof = createVietnameseCurvedRoofGeometry(7.8, 3.2, 4.6, 1.1, 1.4, 0.45);
  anHoiRoof.translate(rx, archSy + 5.1, archSz);
  hrExpCrimson.push(anHoiRoof);
  for (let mp = -4; mp <= 4; mp++) {
    addCylPart(hrExpStone, 0.18, 0.22, 0.9, 6, rx + mp * 24, VIETNAM_WATER_LEVEL + 1.1, 232.6);
  }
  addBoxPart(hrExpWood, 12.0, 0.24, 4.8, rx + 34, VIETNAM_WATER_LEVEL + 1.55, 232.2);

  // --- Wave 2 Macro Visual QC & Expansion (231–244): Sông Hoài Floating Shrine & Bài Chòi Music Stage ---
  // 231: Đài Hoa Đăng Nổi Sông Hoài floating lotus-lantern shrine platform mid-channel
  const flShrineX = rx - 28;
  const flShrineZ = 278.0;
  addCylPart(hrExpWood, 3.8, 4.2, 0.45, 6, flShrineX, VIETNAM_WATER_LEVEL + 0.16, flShrineZ);
  addCylPart(hrExpGold, 2.4, 3.2, 0.4, 6, flShrineX, VIETNAM_WATER_LEVEL + 0.55, flShrineZ);
  for (let c = 0; c < 4; c++) {
    const ca = (c / 4) * Math.PI * 2 + Math.PI * 0.25;
    addCylPart(hrExpCrimson, 0.12, 0.14, 2.8, 5, flShrineX + Math.cos(ca) * 1.9, VIETNAM_WATER_LEVEL + 2.1, flShrineZ + Math.sin(ca) * 1.9);
  }
  addConePart(hrExpCrimson, 3.2, 1.65, 6, flShrineX, VIETNAM_WATER_LEVEL + 4.2, flShrineZ);
  addConePart(hrExpLantern, 0.65, 1.1, 5, flShrineX, VIETNAM_WATER_LEVEL + 2.1, flShrineZ);
  // 232 & 233: Sân Khấu Bài Chòi riverside folk-music stage & 3 bamboo calling-huts (shifted cleanly west of shophouses to rx - 134!)
  const stgX = rx - 134;
  const stgZ = 224.0;
  const stgY = ctx.getHeight(stgX, stgZ);
  addBoxPart(hrExpWood, 8.8, 0.65, 5.4, stgX, stgY + 0.32, stgZ);
  addBoxPart(hrExpCrimson, 8.4, 3.2, 0.25, stgX, stgY + 2.2, stgZ - 2.6);
  addBoxPart(hrExpGold, 4.6, 0.72, 0.18, stgX, stgY + 3.2, stgZ - 2.42);
  for (const cxOff of [-7.5, 0, 7.5]) {
    const chX = stgX + cxOff;
    const chZ = stgZ - 6.8;
    const chY = ctx.getHeight(chX, chZ);
    addBoxPart(hrExpWood, 1.8, 0.14, 1.8, chX, chY + 1.35, chZ);
    addCylPart(hrExpWood, 0.06, 0.07, 2.5, 5, chX - 0.75, chY + 1.25, chZ - 0.75);
    addCylPart(hrExpWood, 0.06, 0.07, 2.5, 5, chX + 0.75, chY + 1.25, chZ + 0.75);
    addConePart(hrExpLeaf, 1.55, 1.0, 4, chX, chY + 2.95, chZ, Math.PI * 0.25);
  }
  // 234 & 235: Southern An Hội boat-landing stairs & Night Market entrance archway
  for (let st = 0; st < 4; st++) {
    addBoxPart(hrExpStone, 4.8, 0.26, 0.7, rx + 26, VIETNAM_WATER_LEVEL + 0.2 + st * 0.25, 326.5 + st * 0.68);
  }
  const nmAx = rx - 82;
  const nmAz = 336.0;
  const nmAy = Math.max(VIETNAM_WATER_LEVEL + 1.2, ctx.getHeight(nmAx, nmAz));
  addCylPart(hrExpCrimson, 0.2, 0.24, 4.4, 6, nmAx, nmAy + 2.2, nmAz - 2.8);
  addCylPart(hrExpCrimson, 0.2, 0.24, 4.4, 6, nmAx, nmAy + 2.2, nmAz + 2.8);
  addBoxPart(hrExpCrimson, 0.45, 0.65, 6.4, nmAx, nmAy + 4.3, nmAz);
  addBoxPart(hrExpGold, 0.52, 0.42, 3.8, nmAx, nmAy + 4.3, nmAz);
  // 236, 237, 240: Lantern craftsman stall (shifted clear of Night Market stall m=4), floating timber pontoon dock & flower-lantern releasing pole stall
  addBoxPart(hrExpWood, 3.6, 0.78, 1.2, rx + 78, ctx.getHeight(rx + 78, 336.0) + 0.39, 336.0);
  for (let k = -1; k <= 1; k++) {
    addConePart(hrExpLantern, 0.22, 0.38, 5, rx + 78 + k * 1.1, ctx.getHeight(rx + 78, 336.0) + 1.85, 336.0);
  }
  addBoxPart(hrExpWood, 6.8, 0.22, 2.6, rx + 58, VIETNAM_WATER_LEVEL + 0.14, 236.5);
  addBoxPart(hrExpWood, 2.2, 0.75, 0.9, rx - 14, VIETNAM_WATER_LEVEL + 1.5, 231.2);
  addCylPart(hrExpGold, 0.04, 0.04, 3.2, 5, rx - 13.5, VIETNAM_WATER_LEVEL + 2.2, 231.5, 0.4, 0.2);
  // 238 & 239: 6 Southern embankment lantern posts & 6 carved granite riverside benches along Bạch Đằng
  for (let i = 0; i < 6; i++) {
    const px = rx - 75 + i * 30;
    const sy = Math.max(VIETNAM_WATER_LEVEL + 1.2, ctx.getHeight(px, 331.5));
    addCylPart(hrExpWood, 0.08, 0.10, 3.2, 5, px, sy + 1.6, 331.5);
    addConePart(hrExpLantern, 0.20, 0.34, 5, px, sy + 3.25, 331.5);
    addBoxPart(hrExpStone, 2.2, 0.48, 0.65, px, ctx.getHeight(px, 228.4) + 0.24, 228.4);
  }
  // 241–244: Moored sampan bow-lantern poles, carp-dragon plinth, acoustic musician dais & bridge lantern pendants
  for (const bx of [rx - 52, rx - 22, rx + 44]) {
    addCylPart(hrExpWood, 0.04, 0.05, 1.4, 5, bx, VIETNAM_WATER_LEVEL + 0.85, 238.5);
    addConePart(hrExpLantern, 0.14, 0.26, 5, bx, VIETNAM_WATER_LEVEL + 1.6, 238.5);
  }
  addBoxPart(hrExpStone, 1.2, 0.9, 1.2, rx + 5.2, archSy + 0.45, archSz + 1.5);
  addConePart(hrExpGold, 0.45, 1.1, 5, rx + 5.2, archSy + 1.45, archSz + 1.5);
  addBoxPart(hrExpWood, 3.6, 0.35, 2.4, rx + 34, VIETNAM_WATER_LEVEL + 1.82, 232.2);
  addCylPart(hrExpCrimson, 0.32, 0.32, 0.55, 6, rx + 34, VIETNAM_WATER_LEVEL + 2.25, 232.2);
  for (let k = 0; k < 8; k++) {
    const side = k < 4 ? -1 : 1;
    const kz = brStartZ + 12 + (k % 4) * 20;
    addConePart(hrExpLantern, 0.18, 0.34, 5, rx + side * 3.1, VIETNAM_WATER_LEVEL + 4.4, kz);
  }

  // --- Wave 3 Macro Visual QC & Expansion (459–486): Sông Hoài Bridges, Floating Music Stage & Night-Market Stalls ---
  const w3HrStone: THREE.BufferGeometry[] = [];
  const w3HrWood: THREE.BufferGeometry[] = [];
  const w3HrCrimson: THREE.BufferGeometry[] = [];
  const w3HrGold: THREE.BufferGeometry[] = [];
  const w3HrLantern: THREE.BufferGeometry[] = [];
  const w3HrLeaf: THREE.BufferGeometry[] = [];
  const hrLeafMat = ctx.materials.bambooWeave ?? ctx.materials.ochreSand ?? ctx.materials.stone;
  // 459 & 460: Western arched timber footbridge & eastern stone-pier canal footbridge
  const wbX = rx - 78;
  const wbZ = 235.5;
  addBoxPart(w3HrWood, 12.0, 0.24, 2.8, wbX, VIETNAM_WATER_LEVEL + 1.65, wbZ);
  for (const sx of [-5.4, 0, 5.4]) {
    addW3GroundedCol(w3HrWood, 0.12, 0.14, VIETNAM_WATER_LEVEL + 1.6, VIETNAM_WATER_LEVEL - 1.2, 5, wbX + sx, wbZ - 1.2);
    addW3GroundedCol(w3HrWood, 0.12, 0.14, VIETNAM_WATER_LEVEL + 1.6, VIETNAM_WATER_LEVEL - 1.2, 5, wbX + sx, wbZ + 1.2);
    addW3GroundedPost(w3HrCrimson, 0.12, 0.12, VIETNAM_WATER_LEVEL + 2.55, VIETNAM_WATER_LEVEL + 1.65, wbX + sx, wbZ - 1.28);
    addW3GroundedPost(w3HrCrimson, 0.12, 0.12, VIETNAM_WATER_LEVEL + 2.55, VIETNAM_WATER_LEVEL + 1.65, wbX + sx, wbZ + 1.28);
  }
  addBoxPart(w3HrCrimson, 12.0, 0.12, 0.12, wbX, VIETNAM_WATER_LEVEL + 2.55, wbZ - 1.28);
  addBoxPart(w3HrCrimson, 12.0, 0.12, 0.12, wbX, VIETNAM_WATER_LEVEL + 2.55, wbZ + 1.28);
  const ebX = rx + 76;
  const ebZ = 324.0;
  addW3Plinth(w3HrStone, 2.2, 3.0, VIETNAM_WATER_LEVEL + 1.4, VIETNAM_WATER_LEVEL - 0.5, ebX - 4.5, ebZ);
  addW3Plinth(w3HrStone, 2.2, 3.0, VIETNAM_WATER_LEVEL + 1.4, VIETNAM_WATER_LEVEL - 0.5, ebX + 4.5, ebZ);
  addBoxPart(w3HrWood, 10.6, 0.24, 2.6, ebX, VIETNAM_WATER_LEVEL + 1.52, ebZ);
  // 461 & 462: Floating traditional music stage barge & curved lantern canopy
  const fmX = rx + 36;
  const fmZ = 282.0;
  addBoxPart(w3HrWood, 10.4, 0.45, 6.2, fmX, VIETNAM_WATER_LEVEL + 0.22, fmZ);
  addBoxPart(w3HrCrimson, 9.6, 2.8, 0.22, fmX, VIETNAM_WATER_LEVEL + 1.85, fmZ - 2.85);
  addBoxPart(w3HrGold, 5.4, 0.55, 0.26, fmX, VIETNAM_WATER_LEVEL + 2.75, fmZ - 2.75);
  for (const [ox, oz] of [[-4.6, -2.6], [4.6, -2.6], [-4.6, 2.6], [4.6, 2.6]]) {
    addW3GroundedCol(w3HrCrimson, 0.10, 0.12, VIETNAM_WATER_LEVEL + 3.45, VIETNAM_WATER_LEVEL + 0.4, 5, fmX + ox, fmZ + oz);
  }
  addW3HipRoof(w3HrCrimson, w3HrGold, 10.8, 6.6, VIETNAM_WATER_LEVEL + 3.45, 1.25, fmX, fmZ);
  for (const lxOff of [-3.2, 0, 3.2]) addConePart(w3HrLantern, 0.22, 0.38, 5, fmX + lxOff, VIETNAM_WATER_LEVEL + 3.1, fmZ + 2.6);
  // 463–467: Night-market Cao Lầu stall, grilled skewer brazier, Chè dessert cart, Bánh Xèo kiosk & silk-fan stand
  const stallConfigs: Array<[number, number, boolean]> = [
    [rx - 74, 336.5, true],
    [rx - 48, 336.5, false],
    [rx - 22, 336.5, true],
    [rx + 24, 336.5, false],
    [rx + 52, 336.5, true]
  ];
  for (let i = 0; i < stallConfigs.length; i++) {
    const [sx, sz, hasHip] = stallConfigs[i];
    const sy = Math.max(VIETNAM_WATER_LEVEL + 1.1, ctx.getHeight(sx, sz));
    addBoxPart(w3HrWood, 3.8, 0.85, 1.45, sx, sy + 0.42, sz);
    for (const [ox, oz] of [[-1.7, -0.65], [1.7, -0.65], [-1.7, 0.65], [1.7, 0.65]]) {
      addW3GroundedCol(w3HrWood, 0.07, 0.08, sy + 2.55, sy, 5, sx + ox, sz + oz);
    }
    if (hasHip) {
      addW3HipRoof(w3HrCrimson, null, 4.4, 2.2, sy + 2.55, 0.72, sx, sz);
    } else {
      addBoxPart(w3HrLeaf, 4.4, 0.14, 2.2, sx, sy + 2.6, sz, 0, 0.12, 0);
    }
    addCylPart(i === 1 ? w3HrLantern : w3HrGold, 0.28, 0.24, 0.42, 6, sx - 0.8, sy + 1.05, sz);
    addConePart(w3HrLantern, 0.18, 0.34, 5, sx + 1.1, sy + 2.25, sz + 0.55);
  }
  // 468–470: Wooden boat-pier ticket booth, extended timber jetty & southern boat-repair slipway
  const tkX = rx - 28;
  const tkZ = 229.5;
  const tkY = Math.max(VIETNAM_WATER_LEVEL + 1.2, ctx.getHeight(tkX, tkZ));
  addBoxPart(w3HrWood, 2.8, 2.25, 2.2, tkX, tkY + 1.12, tkZ);
  addW3HipRoof(w3HrCrimson, w3HrGold, 3.4, 2.8, tkY + 2.25, 0.85, tkX, tkZ);
  addBoxPart(w3HrWood, 3.2, 0.22, 11.5, rx - 28, VIETNAM_WATER_LEVEL + 0.65, 240.5);
  for (let p = 0; p < 4; p++) {
    addW3GroundedCol(w3HrWood, 0.10, 0.12, VIETNAM_WATER_LEVEL + 1.15, VIETNAM_WATER_LEVEL - 0.7, 5, rx - 29.4, 236.0 + p * 3.2);
    addW3GroundedCol(w3HrWood, 0.10, 0.12, VIETNAM_WATER_LEVEL + 1.15, VIETNAM_WATER_LEVEL - 0.7, 5, rx - 26.6, 236.0 + p * 3.2);
  }
  addBoxPart(w3HrWood, 4.8, 0.52, 1.35, rx - 66, VIETNAM_WATER_LEVEL + 0.45, 325.0, 0.25, Math.PI, 0); // Upturned sampan hull
  // 471: 4-bay riverside lantern pergola tunnel along Bạch Đằng walkway
  for (let b = 0; b < 5; b++) {
    const px = rx + 6 + b * 4.4;
    const py = Math.max(VIETNAM_WATER_LEVEL + 1.2, ctx.getHeight(px, 226.5));
    addW3GroundedCol(w3HrWood, 0.09, 0.11, py + 3.1, py, 5, px, 224.8);
    addW3GroundedCol(w3HrWood, 0.09, 0.11, py + 3.1, py, 5, px, 228.2);
    addBoxPart(w3HrWood, 0.16, 0.16, 3.8, px, py + 3.05, 226.5);
    if (b < 4) addConePart(w3HrLantern, 0.22, 0.38, 5, px + 2.2, py + 2.72, 226.5);
  }
  addBoxPart(w3HrWood, 18.0, 0.14, 0.16, rx + 14.8, VIETNAM_WATER_LEVEL + 4.35, 224.8);
  addBoxPart(w3HrWood, 18.0, 0.14, 0.16, rx + 14.8, VIETNAM_WATER_LEVEL + 4.35, 228.2);
  // 472–486: River-gauge pillar, acoustic instrument stand, 6 mooring bollards, hoa đăng supply barge, 4 dining clusters, drain scuppers, bridge balconies, pottery stall, waste/hook posts, willow curbs, oar bundle, festival map board, 6 reed lanterns, stair cheeks & crimson entry banners
  addW3GroundedPost(w3HrStone, 0.45, 0.45, VIETNAM_WATER_LEVEL + 3.4, VIETNAM_WATER_LEVEL - 0.5, rx - 8, 231.5);
  addBoxPart(w3HrGold, 0.48, 0.14, 0.48, rx - 8, VIETNAM_WATER_LEVEL + 2.4, 231.5);
  addBoxPart(w3HrWood, 1.6, 0.72, 0.55, stgX + 2.4, stgY + 1.0, stgZ);
  for (let i = 0; i < 6; i++) {
    const bx = rx - 60 + i * 24;
    addW3GroundedCol(w3HrStone, 0.18, 0.22, VIETNAM_WATER_LEVEL + 2.05, VIETNAM_WATER_LEVEL + 1.0, 5, bx, 230.8);
    addCylPart(w3HrLantern, 0.10, 0.12, 1.35, 5, bx + 4.0, VIETNAM_WATER_LEVEL + 0.65, 233.2);
  }
  addBoxPart(w3HrWood, 5.2, 0.38, 1.65, rx + 12, VIETNAM_WATER_LEVEL + 0.18, 239.0);
  addBoxPart(w3HrLantern, 2.8, 0.45, 1.15, rx + 12, VIETNAM_WATER_LEVEL + 0.58, 239.0);
  for (let t = 0; t < 4; t++) {
    const tx = rx - 52 + t * 28;
    const ty = Math.max(VIETNAM_WATER_LEVEL + 1.1, ctx.getHeight(tx, 342.0));
    addBoxPart(w3HrWood, 1.25, 0.62, 0.95, tx, ty + 0.31, 342.0);
    addBoxPart(w3HrWood, 0.35, 0.34, 0.35, tx - 0.85, ty + 0.17, 342.0);
    addBoxPart(w3HrWood, 0.35, 0.34, 0.35, tx + 0.85, ty + 0.17, 342.0);
  }
  for (const dx of [rx - 40, rx + 18, rx + 50]) {
    addBoxPart(w3HrStone, 0.55, 0.48, 0.75, dx, VIETNAM_WATER_LEVEL + 0.95, 231.4);
  }
  for (const side of [-1, 1]) {
    addBoxPart(w3HrWood, 2.2, 0.22, 4.6, rx + side * 4.2, VIETNAM_WATER_LEVEL + 3.45, brStartZ + 46);
    addBoxPart(w3HrCrimson, 0.12, 0.92, 4.6, rx + side * 5.2, VIETNAM_WATER_LEVEL + 3.95, brStartZ + 46);
  }
  const potY = Math.max(VIETNAM_WATER_LEVEL + 1.1, ctx.getHeight(rx + 68, 336.5));
  addBoxPart(w3HrWood, 2.4, 0.78, 1.05, rx + 68, potY + 0.39, 336.5);
  addCylPart(w3HrLeaf, 0.28, 0.24, 0.65, 6, rx - 32, ctx.getHeight(rx - 32, 227.5) + 0.32, 227.5);
  for (const wx of [rx - 38, rx + 38]) {
    addCylPart(w3HrStone, 1.45, 1.55, 0.42, 6, wx, Math.max(VIETNAM_WATER_LEVEL + 1.1, ctx.getHeight(wx, 332.0)) + 0.21, 332.0);
  }
  addBoxPart(w3HrWood, 3.6, 0.22, 0.45, rx + 58, VIETNAM_WATER_LEVEL + 0.42, 236.5);
  const mpY = Math.max(VIETNAM_WATER_LEVEL + 1.2, ctx.getHeight(rx - 2, 225.5));
  addW3GroundedPost(w3HrWood, 0.12, 0.12, mpY + 2.4, mpY, rx - 3.2, 225.5);
  addW3GroundedPost(w3HrWood, 0.12, 0.12, mpY + 2.4, mpY, rx - 0.8, 225.5);
  addBoxPart(w3HrGold, 2.2, 1.15, 0.14, rx - 2.0, mpY + 1.72, 225.5);
  addBoxPart(w3HrStone, 0.38, 0.85, 2.8, rx + 23.4, VIETNAM_WATER_LEVEL + 0.72, 327.8);
  addBoxPart(w3HrStone, 0.38, 0.85, 2.8, rx + 28.6, VIETNAM_WATER_LEVEL + 0.72, 327.8);
  for (const szOff of [-2.4, 2.4]) {
    const by = Math.max(VIETNAM_WATER_LEVEL + 1.1, ctx.getHeight(rx + 82, 336.0 + szOff));
    addW3GroundedCol(w3HrCrimson, 0.08, 0.10, by + 4.6, by, 5, rx + 82, 336.0 + szOff);
    addBoxPart(w3HrGold, 0.08, 1.65, 0.55, rx + 82, by + 3.6, 336.0 + szOff);
  }

  addWave3Mesh(rGroup, w3HrStone, ctx.materials.stone);
  addWave3Mesh(rGroup, w3HrWood, ctx.materials.darkWood);
  addWave3Mesh(rGroup, w3HrCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(rGroup, w3HrGold, ctx.materials.gold);
  addWave3Mesh(rGroup, w3HrLantern, silkMat);
  addWave3Mesh(rGroup, w3HrLeaf, hrLeafMat);

  // --- Wave 4 Macro Visual QC & Outer Expansion (859–886): Cồn An Hội Gazebos, Boatyard Cradle, Dip-Net & Waterfront Crafts ---
  const w4HrStone: THREE.BufferGeometry[] = [];
  const w4HrWood: THREE.BufferGeometry[] = [];
  const w4HrCrimson: THREE.BufferGeometry[] = [];
  const w4HrGold: THREE.BufferGeometry[] = [];
  const w4HrLantern: THREE.BufferGeometry[] = [];
  const w4HrLeaf: THREE.BufferGeometry[] = [];
  // 859 & 860: Western & Eastern Cồn An Hội waterfront park gazebos (outside night-market lane!)
  for (const gx of [rx - 108, rx + 108]) {
    const gz = 330.5;
    const gy = Math.max(VIETNAM_WATER_LEVEL + 1.1, ctx.getHeight(gx, gz));
    addW3Plinth(w4HrStone, 4.8, 4.8, gy + 0.35, gy, gx, gz);
    for (const [ox, oz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) addW3GroundedCol(w4HrCrimson, 0.10, 0.12, gy + 2.85, gy + 0.35, 5, gx + ox, gz + oz);
    addW3HipRoof(w4HrCrimson, w4HrGold, 5.4, 5.4, gy + 2.85, 1.15, gx, gz);
  }
  // 861 & 862: Sampan boatbuilding cradle (far west shore) & bamboo fish-trap weir (east shallows)
  const byX = rx - 122;
  const byZ = 324.0;
  const byY = Math.max(VIETNAM_WATER_LEVEL + 0.5, ctx.getHeight(byX, byZ));
  for (const ox of [-1.8, 0, 1.8]) addBoxPart(w4HrWood, 0.35, 0.55, 1.6, byX + ox, byY + 0.28, byZ);
  addBoxPart(w4HrWood, 5.6, 0.45, 1.35, byX, byY + 0.72, byZ);
  for (let w = 0; w < 6; w++) {
    const wa = (w / 5) * 1.4 - 0.7;
    addW3GroundedCol(w4HrWood, 0.05, 0.06, VIETNAM_WATER_LEVEL + 1.15, VIETNAM_WATER_LEVEL - 0.8, 4, rx + 118 + Math.cos(wa) * 4.5, 298 + Math.sin(wa) * 5.2);
  }
  // 863–870: Wish kiosk, Bài Chòi prize-flag, floating candle tray, 6 mooring posts, Chè pushcart, footbridge lantern arches, spice stall & busker platform
  const wkX = rx + 96;
  const wkZ = 336.5;
  const wkY = Math.max(VIETNAM_WATER_LEVEL + 1.1, ctx.getHeight(wkX, wkZ));
  addBoxPart(w4HrWood, 3.2, 0.82, 1.35, wkX, wkY + 0.41, wkZ);
  for (const [ox, oz] of [[-1.4, -0.6], [1.4, -0.6], [-1.4, 0.6], [1.4, 0.6]]) addW3GroundedCol(w4HrWood, 0.07, 0.08, wkY + 2.45, wkY, 5, wkX + ox, wkZ + oz);
  addW3HipRoof(w4HrCrimson, w4HrGold, 3.8, 2.0, wkY + 2.45, 0.68, wkX, wkZ);
  addW3GroundedCol(w4HrCrimson, 0.07, 0.09, stgY + 5.2, stgY, 5, stgX + 6.4, stgZ);
  addBoxPart(w4HrGold, 1.35, 0.85, 0.06, stgX + 7.1, stgY + 4.6, stgZ);
  addCylPart(w4HrWood, 1.15, 1.15, 0.14, 6, rx + 72, VIETNAM_WATER_LEVEL + 0.08, 266);
  for (let c = 0; c < 6; c++) {
    const ca = (c / 6) * Math.PI * 2;
    addConePart(w4HrLantern, 0.12, 0.24, 4, rx + 72 + Math.cos(ca) * 0.72, VIETNAM_WATER_LEVEL + 0.24, 266 + Math.sin(ca) * 0.72);
  }
  for (let m = 0; m < 6; m++) addW3GroundedCol(w4HrStone, 0.16, 0.20, VIETNAM_WATER_LEVEL + 1.35, VIETNAM_WATER_LEVEL - 0.4, 5, rx + (m < 3 ? -120 + m * 8 : 114 + (m - 3) * 8), 230.2);
  addBoxPart(w4HrWood, 1.85, 0.85, 0.92, rx - 94, wkY + 0.42, 336.5);
  addConePart(w4HrLantern, 0.18, 0.34, 5, rx - 94, wkY + 1.85, 336.5);
  for (const s of [-1, 1]) addW3GroundedCol(w4HrCrimson, 0.09, 0.11, VIETNAM_WATER_LEVEL + 3.8, VIETNAM_WATER_LEVEL + 1.0, 5, rx + 96 + s * 2.2, 232.0);
  addBoxPart(w4HrCrimson, 4.8, 0.24, 0.24, rx + 96, VIETNAM_WATER_LEVEL + 3.75, 232.0);
  addBoxPart(w4HrWood, 3.4, 0.82, 1.25, rx + 112, wkY + 0.41, 336.5);
  addBoxPart(w4HrWood, 4.2, 0.42, 2.8, rx + 82, Math.max(VIETNAM_WATER_LEVEL + 1.1, ctx.getHeight(rx + 82, 226.5)) + 0.21, 226.5);
  // 871–886: Riprap steps, oar pontoon, bronze compass rose, corn brazier, birdcage corner, 8 bollards, dip-net derrick, photo-frame arch, foot-wash basin, 4 planters, pole rack, channel buoy, tea stand, 4 benches, drainage arch & welcome drum
  for (let st = 0; st < 3; st++) addBoxPart(w4HrStone, 3.8, 0.28, 0.65, rx - 102, VIETNAM_WATER_LEVEL + 0.25 + st * 0.28, 323.5 + st * 0.65);
  addBoxPart(w4HrWood, 3.8, 0.18, 1.85, rx - 82, VIETNAM_WATER_LEVEL + 0.12, 240.0);
  addCylPart(w4HrGold, 1.25, 1.25, 0.08, 6, rx - 118, Math.max(VIETNAM_WATER_LEVEL + 1.1, ctx.getHeight(rx - 118, 226.5)) + 0.05, 226.5);
  addBoxPart(w4HrStone, 1.4, 0.68, 0.85, rx - 86, wkY + 0.34, 336.5);
  addW3GroundedCol(w4HrWood, 0.07, 0.09, wkY + 2.6, wkY, 5, rx - 116, 332.5);
  for (let b = 0; b < 8; b++) addW3GroundedPost(w4HrStone, 0.26, 0.26, VIETNAM_WATER_LEVEL + 1.95, VIETNAM_WATER_LEVEL + 1.0, rx + (b < 4 ? -136 + b * 4.2 : 122 + (b - 4) * 4.2), 229.8);
  addCylPart(w4HrWood, 0.06, 0.08, 5.2, 5, rx + 124, VIETNAM_WATER_LEVEL + 2.2, 244.0, 0.45, 0.35);
  for (const s of [-1, 1]) addW3GroundedCol(w4HrCrimson, 0.08, 0.10, wkY + 2.95, wkY, 5, rx + 88 + s * 1.4, 332.0);
  addBoxPart(w4HrGold, 3.2, 0.18, 0.18, rx + 88, wkY + 2.92, 332.0);
  addCylPart(w4HrStone, 0.55, 0.48, 0.45, 6, rx + 30, wkY + 0.22, 330.0);
  for (let p = 0; p < 4; p++) {
    const px = rx + (p < 2 ? -128 + p * 8 : 118 + (p - 2) * 8);
    addBoxPart(w4HrStone, 1.15, 0.55, 1.15, px, VIETNAM_WATER_LEVEL + 1.45, 226.5);
    addConePart(w4HrLeaf, 0.65, 0.88, 5, px, VIETNAM_WATER_LEVEL + 2.15, 226.5);
  }
  addBoxPart(w4HrWood, 1.8, 1.35, 0.45, rx - 34, VIETNAM_WATER_LEVEL + 1.85, 231.2);
  addCylPart(w4HrWood, 0.48, 0.58, 0.55, 6, rx + 84, VIETNAM_WATER_LEVEL + 0.22, 282.0);
  addConePart(w4HrLantern, 0.22, 0.42, 5, rx + 84, VIETNAM_WATER_LEVEL + 0.72, 282.0);
  addBoxPart(w4HrWood, 1.65, 0.78, 0.85, rx - 102, wkY + 0.39, 336.5);
  for (let b = 0; b < 4; b++) addBoxPart(w4HrWood, 1.95, 0.48, 0.55, rx - 124 + b * 78, VIETNAM_WATER_LEVEL + 1.45, 227.5);
  addBoxPart(w4HrStone, 2.2, 1.45, 0.65, rx - 134, VIETNAM_WATER_LEVEL + 0.65, 230.8);
  addBoxPart(w4HrCrimson, 1.25, 0.85, 0.85, rx + 102, wkY + 0.42, 332.5);
  addCylPart(w4HrGold, 0.38, 0.38, 0.58, 6, rx + 102, wkY + 1.05, 332.5, 0, Math.PI * 0.5);

  addWave3Mesh(rGroup, w4HrStone, ctx.materials.stone);
  addWave3Mesh(rGroup, w4HrWood, ctx.materials.darkWood);
  addWave3Mesh(rGroup, w4HrCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(rGroup, w4HrGold, ctx.materials.gold);
  addWave3Mesh(rGroup, w4HrLantern, silkMat);
  addWave3Mesh(rGroup, w4HrLeaf, hrLeafMat);

  // --- Wave 5 Macro Visual QC & Heritage Details (1259–1286): Outer Wharf Pavilion, Folk Canopy, Sampan Pair & Lantern Promenade ---
  const w5HrStone: THREE.BufferGeometry[] = [];
  const w5HrWood: THREE.BufferGeometry[] = [];
  const w5HrCrimson: THREE.BufferGeometry[] = [];
  const w5HrGold: THREE.BufferGeometry[] = [];
  const w5HrLantern: THREE.BufferGeometry[] = [];
  const w5HrLeaf: THREE.BufferGeometry[] = [];
  // 1259 & 1260: Outer Western Bạch Đằng Wharf Pavilion (rx - 144, 224.0) & Eastern Cồn An Hội Folk-Music Stage Canopy (rx + 124, 332.0)
  const wpX = rx - 144;
  const wpZ = 224.0;
  const wpY = Math.max(VIETNAM_WATER_LEVEL + 1.1, ctx.getHeight(wpX, wpZ));
  addW3Plinth(w5HrStone, 5.0, 4.4, wpY + 0.35, wpY, wpX, wpZ);
  for (const [ox, oz] of [[-1.9, -1.6], [1.9, -1.6], [-1.9, 1.6], [1.9, 1.6]]) addW3GroundedCol(w5HrCrimson, 0.10, 0.12, wpY + 2.95, wpY + 0.35, 5, wpX + ox, wpZ + oz);
  addW3HipRoof(w5HrCrimson, w5HrGold, 5.8, 5.2, wpY + 2.95, 1.15, wpX, wpZ);
  const fcX = rx + 124;
  const fcZ = 332.0;
  const fcY = Math.max(VIETNAM_WATER_LEVEL + 1.1, ctx.getHeight(fcX, fcZ));
  addW3Plinth(w5HrStone, 5.2, 4.2, fcY + 0.35, fcY, fcX, fcZ);
  for (const [ox, oz] of [[-2.0, -1.5], [2.0, -1.5], [-2.0, 1.5], [2.0, 1.5]]) addW3GroundedCol(w5HrWood, 0.10, 0.12, fcY + 2.85, fcY + 0.35, 5, fcX + ox, fcZ + oz);
  addW3HipRoof(w5HrCrimson, w5HrGold, 6.0, 4.8, fcY + 2.85, 1.10, fcX, fcZ);
  // 1261–1268: Moored sampan twin pair, Bánh Mì skewer cart, 6 lamp standards, balustrade extension, pitch brazier, bamboo lotus catch-boom, silk-scarf stall & tide-gauge pillar
  for (let sp = 0; sp < 2; sp++) {
    const spx = rx + 106 + sp * 7.5;
    addBoxPart(w5HrWood, 4.4, 0.36, 1.25, spx, VIETNAM_WATER_LEVEL + 0.16, 248.0, 0.18);
    addConePart(w5HrLantern, 0.16, 0.30, 5, spx + 1.8, VIETNAM_WATER_LEVEL + 0.65, 248.0);
  }
  addBoxPart(w5HrWood, 2.2, 0.88, 1.05, rx - 114, wkY + 0.44, 338.0);
  addBoxPart(w5HrCrimson, 2.4, 0.18, 1.25, rx - 114, wkY + 2.05, 338.0);
  for (let l = 0; l < 6; l++) {
    const lx = rx + (l < 3 ? -142 + l * 10 : 114 + (l - 3) * 10);
    const lz = l < 3 ? 228.5 : 326.5;
    const ly = Math.max(VIETNAM_WATER_LEVEL + 1.1, ctx.getHeight(lx, lz));
    addW3GroundedCol(w5HrWood, 0.06, 0.08, ly + 3.25, ly, 5, lx, lz);
    addConePart(w5HrLantern, 0.18, 0.34, 5, lx, ly + 3.35, lz);
  }
  addBoxPart(w5HrStone, 14.0, 0.78, 0.42, rx + 128, VIETNAM_WATER_LEVEL + 1.52, 323.2);
  addBoxPart(w5HrStone, 1.25, 0.65, 0.95, byX - 4.8, byY + 0.32, byZ);
  for (let fb = 0; fb < 4; fb++) addCylPart(w5HrWood, 0.10, 0.10, 3.2, 4, rx + 96 + fb * 3.6, VIETNAM_WATER_LEVEL + 0.08, 286.0, 0, Math.PI * 0.5);
  addBoxPart(w5HrWood, 2.8, 1.45, 0.85, rx + 118, wkY + 0.72, 338.5);
  addBoxPart(w5HrCrimson, 2.2, 0.65, 0.14, rx + 118, wkY + 1.15, 338.1);
  addW3GroundedPost(w5HrStone, 0.32, 0.32, VIETNAM_WATER_LEVEL + 2.45, VIETNAM_WATER_LEVEL - 0.5, rx - 108, 322.5);
  // 1269–1277: Wind-chime arch, life-ring rack, sugarcane stand, 4 north benches, floating duck-house, Bài Chòi card-rack, Miếu Hà Bá altar, ceramic cart & 6 mooring cleats
  for (const s of [-1, 1]) addW3GroundedCol(w5HrCrimson, 0.08, 0.10, wpY + 3.1, wpY, 5, wpX + 7.5 + s * 1.6, wpZ);
  addBoxPart(w5HrGold, 3.6, 0.18, 0.18, wpX + 7.5, wpY + 3.05, wpZ);
  addW3GroundedPost(w5HrWood, 0.12, 0.12, VIETNAM_WATER_LEVEL + 2.35, VIETNAM_WATER_LEVEL + 1.0, rx + 106, 231.0);
  addBoxPart(w5HrWood, 2.0, 0.85, 0.95, rx - 122, wkY + 0.42, 338.0);
  for (let b = 0; b < 4; b++) addBoxPart(w5HrWood, 1.9, 0.48, 0.55, rx + (b < 2 ? -148 + b * 6 : 126 + (b - 2) * 6), VIETNAM_WATER_LEVEL + 1.45, 227.0);
  addBoxPart(w5HrWood, 2.2, 0.75, 1.65, rx - 126, VIETNAM_WATER_LEVEL + 0.38, 252.0);
  addBoxPart(w5HrWood, 1.65, 1.25, 0.45, stgX - 5.2, stgY + 0.62, stgZ);
  const hbY = Math.max(VIETNAM_WATER_LEVEL + 1.1, ctx.getHeight(rx + 134, 226.5));
  addW3Plinth(w5HrStone, 1.45, 1.45, hbY + 1.35, hbY, rx + 134, 226.5);
  addW3HipRoof(w5HrCrimson, w5HrGold, 1.85, 1.85, hbY + 1.35, 0.55, rx + 134, 226.5);
  addBoxPart(w5HrWood, 1.85, 0.82, 0.88, rx + 130, wkY + 0.41, 338.5);
  for (let mc = 0; mc < 6; mc++) addBoxPart(w5HrStone, 0.38, 0.28, 0.38, rx + (mc < 3 ? -120 + mc * 6 : 108 + (mc - 3) * 6), VIETNAM_WATER_LEVEL + 1.25, 323.5);
  // 1278–1286: Hoa đăng step-dock, eastern lantern catenary, fish-vendor stall, 2 lantern planters, origami table, eastern culvert wall, 3 trash casks, photo-boat display & welcome stele
  addBoxPart(w5HrWood, 3.8, 0.18, 2.2, rx - 94, VIETNAM_WATER_LEVEL + 0.32, 320.5);
  for (const s of [-1, 1]) addW3GroundedCol(w5HrCrimson, 0.08, 0.10, fcY + 4.2, fcY, 5, fcX - 4.5, fcZ + s * 4.2);
  for (let l = -2; l <= 2; l++) addConePart(w5HrLantern, 0.18, 0.32, 5, fcX - 4.5, fcY + 3.85, fcZ + l * 1.6);
  addBoxPart(w5HrWood, 2.4, 0.78, 0.95, rx - 138, VIETNAM_WATER_LEVEL + 1.55, 228.5);
  for (const s of [-1, 1]) {
    addBoxPart(w5HrStone, 1.15, 0.62, 1.15, fcX + s * 4.5, fcY + 0.31, fcZ - 3.6);
    addConePart(w5HrLeaf, 0.58, 0.78, 5, fcX + s * 4.5, fcY + 0.98, fcZ - 3.6);
  }
  addBoxPart(w5HrWood, 2.0, 0.82, 0.92, rx + 136, wkY + 0.41, 334.0);
  addBoxPart(w5HrStone, 4.2, 1.35, 0.65, rx + 138, VIETNAM_WATER_LEVEL + 0.65, 231.0);
  for (let tc = 0; tc < 3; tc++) addCylPart(w5HrWood, 0.28, 0.24, 0.68, 6, rx - 98 + tc * 98, wkY + 0.34, 334.5);
  addBoxPart(w5HrWood, 4.8, 0.55, 1.45, rx + 134, fcY + 0.28, 328.5, 0.32);
  addConePart(w5HrLantern, 0.20, 0.36, 5, rx + 134, fcY + 0.92, 328.5);
  addBoxPart(w5HrStone, 1.45, 2.25, 0.38, rx + 142, fcY + 1.12, 332.0);
  addBoxPart(w5HrGold, 1.05, 1.45, 0.42, rx + 142, fcY + 1.25, 332.0);

  addWave3Mesh(rGroup, w5HrStone, ctx.materials.stone);
  addWave3Mesh(rGroup, w5HrWood, ctx.materials.darkWood);
  addWave3Mesh(rGroup, w5HrCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(rGroup, w5HrGold, ctx.materials.gold);
  addWave3Mesh(rGroup, w5HrLantern, silkMat);
  addWave3Mesh(rGroup, w5HrLeaf, hrLeafMat);

  rGroup.add(
    new THREE.Mesh(mergeNormalized(hrExpStone), ctx.materials.stone),
    new THREE.Mesh(mergeNormalized(hrExpWood), ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(hrExpCrimson), ctx.materials.crimsonLacquer),
    new THREE.Mesh(mergeNormalized(hrExpGold), ctx.materials.gold),
    new THREE.Mesh(mergeNormalized(hrExpLantern), silkMat),
    new THREE.Mesh(mergeNormalized(hrExpLeaf), ctx.materials.bambooWeave ?? ctx.materials.ochreSand ?? ctx.materials.stone),
    flowerInst,
    skyInst
  );
  ctx.scene.add(rGroup);
  return { group: rGroup, silkMat, skyMat, flowerMat };
}
