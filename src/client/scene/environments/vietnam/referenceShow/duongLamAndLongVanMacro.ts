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



export function buildDuongLamVillageMacro(
  ctx: VietnamBuilderContext,
  animList: Array<{ uTime: { value: number } }>
): { group: THREE.Group; warmDoorMat: THREE.MeshStandardMaterial } {
  const cx = -640;
  const cz = -180;
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 140 });
  const group = new THREE.Group();
  group.name = 'DuongLamAncientVillageMacro';
  const rand = mulberry32(66066);

  // 1. Central 26m Banyan + Hero 300-Year Foreground Cây Đa Mông Phụ beside the laterite curb (matching 13_lang_co_duong_lam.jpg!) + Outer Framing Banyans
  const trunkParts: THREE.BufferGeometry[] = [];
  const stepParts: THREE.BufferGeometry[] = [];
  const canopyCenters: Array<[number, number, number, number]> = [];
  const anchors: Array<[number, number, number]> = [
    [cx, cz - 32, 1.45],
    [cx - 12.2, cz + 46.0, 1.12],
    [cx - 38, cz + 38, 1.25],
    [cx + 38, cz + 38, 1.25]
  ];
  for (let idx = 0; idx < anchors.length; idx++) {
    const [tx, tz, sc] = anchors[idx];
    const ty = ctx.getHeight(tx, tz);
    // FIX HV03-1: Organic flaring buttress roots + continuous CatmullRomCurve3 arching limbs & 100% attached hanging aerial roots!
    for (let t = 0; t < 8; t++) {
      const ang = (t / 8) * Math.PI * 2;
      const buttressCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(tx + Math.cos(ang) * 3.0 * sc, ty - 0.35, tz + Math.sin(ang) * 3.0 * sc),
        new THREE.Vector3(tx + Math.cos(ang) * 1.25 * sc, ty + 3.6 * sc, tz + Math.sin(ang) * 1.25 * sc),
        new THREE.Vector3(tx + Math.cos(ang) * 0.70 * sc, ty + 8.8 * sc, tz + Math.sin(ang) * 0.70 * sc)
      ]);
      trunkParts.push(new THREE.TubeGeometry(buttressCurve, 7, 0.42 * sc, 6, false));
    }
    for (let b = 0; b < 7; b++) {
      const ba = (b / 7) * Math.PI * 2 + rand() * 0.35;
      const reach = (idx === 1 ? 8.8 + rand() * 3.8 : 11.5 + rand() * 4.5) * sc;
      const p0 = new THREE.Vector3(tx + Math.cos(ba) * 0.62 * sc, ty + 8.4 * sc, tz + Math.sin(ba) * 0.62 * sc);
      const p1 = new THREE.Vector3(tx + Math.cos(ba) * reach * 0.52, ty + 11.4 * sc, tz + Math.sin(ba) * reach * 0.52);
      const p2 = new THREE.Vector3(tx + Math.cos(ba) * reach, ty + 10.6 * sc, tz + Math.sin(ba) * reach);
      const limbCurve = new THREE.CatmullRomCurve3([p0, p1, p2]);
      trunkParts.push(new THREE.TubeGeometry(limbCurve, 8, 0.30 * sc, 6, false));
      canopyCenters.push([p2.x, p2.y + 1.1 * sc, p2.z, (idx === 1 ? 6.4 : 7.2) * sc]);
      // 3 Curved hanging aerial roots anchored EXACTLY onto limbCurve.getPoint(rt) (skip across entrance road for hero banyan!)
      for (let r = 0; r < 3; r++) {
        const rt = 0.25 + (r / 3) * 0.48 + rand() * 0.08;
        const topPt = limbCurve.getPoint(rt);
        if (idx === 1 && topPt.x > cx - 4.2) continue;
        const groundY = ctx.getHeight(topPt.x, topPt.z) - 0.35;
        const midPt = new THREE.Vector3(
          topPt.x + (rand() - 0.5) * 0.65,
          (topPt.y + groundY) * 0.5,
          topPt.z + (rand() - 0.5) * 0.65
        );
        const botPt = new THREE.Vector3(topPt.x + (rand() - 0.5) * 0.45, groundY, topPt.z + (rand() - 0.5) * 0.45);
        trunkParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([topPt, midPt, botPt]), 6, 0.048 * sc, 4, false));
      }
    }
    canopyCenters.push([tx, ty + 13.5 * sc, tz, 8.8 * sc]);
    // Lush lower banyan shrub/undergrowth cluster hugging the hero trunk base (matching 13_lang_co_duong_lam.jpg!)
    if (idx === 1) {
      canopyCenters.push([tx + 3.2, ty + 3.2, tz - 1.8, 4.2]);
      canopyCenters.push([tx + 5.6, ty + 3.6, tz - 4.2, 3.8]);
      canopyCenters.push([tx - 2.6, ty + 3.8, tz + 0.5, 4.0]);
    }
  }
  // Background village bamboo & banyan skyline screen behind NE/N/NW houses (masks distant terrain hill)
  const bgTreeCoords: Array<[number, number, number]> = [
    [cx + 32, cz - 14, 1.05],
    [cx + 46, cz - 8, 1.15],
    [cx + 52, cz + 8, 1.10],
    [cx + 44, cz + 22, 1.02],
    [cx + 22, cz - 36, 1.15],
    [cx - 24, cz - 36, 1.15],
    [cx - 46, cz - 12, 1.10],
    [cx - 50, cz + 12, 1.05]
  ];
  for (const [btx, btz, btSc] of bgTreeCoords) {
    const bty = ctx.getHeight(btx, btz);
    addCylPart(trunkParts, 0.35 * btSc, 0.62 * btSc, 10.5 * btSc, 6, btx, bty + 5.0 * btSc, btz);
    canopyCenters.push([btx, bty + 11.2 * btSc, btz, 7.6 * btSc]);
  }
  // Carved stone steps wrapping right foreground banyan base
  const rightY = ctx.getHeight(cx + 38, cz + 38);
  for (let s = 0; s < 7; s++) {
    addBoxPart(stepParts, 5.2 - s * 0.2, 0.36, 1.1, cx + 34, rightY + 0.18 + s * 0.36, cz + 38 - s * 0.75);
  }
  const getDlMat = (params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => {
    if (ctx.materialLib) return ctx.materialLib.getOrCreateStandard(params);
    const mat = new THREE.MeshStandardMaterial(params);
    ctx.extraMaterials.push(mat);
    return mat;
  };
  // FIX DL-02: Authentic weathered ash-grey ancient banyan bark (#767268) — pooled via MaterialLibrary
  const uplitBarkMat = getDlMat({
    color: '#767268',
    map: ctx.pbr.bark.map,
    normalMap: ctx.pbr.bark.normalMap,
    roughness: 0.90
  });

  // White base color so instanceColor sunlit emerald/olive tones stay vibrant instead of multiplying into dark charcoal!
  const leafMat = getDlMat({
    color: '#ffffff',
    map: ctx.pbr.leafAtlas,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.80
  });
  // Lush multi-tone Northern Vietnamese Banyan canopy (sunlit emerald / deep banyan green / fresh olive)
  const leafInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.35, 2.15), leafMat, 4500);
  const banyanPalette = [new THREE.Color('#3b7832'), new THREE.Color('#285c24'), new THREE.Color('#56943c')];
  for (let i = 0; i < 4500; i++) {
    const cc = canopyCenters[i % canopyCenters.length];
    const u = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const rad = cc[3] * (0.35 + 0.65 * Math.pow(rand(), 0.45));
    const ly = cc[1] + rad * Math.cos(phi) * 0.48;
    setInstanceMatrix(
      leafInst,
      i,
      cc[0] + rad * Math.sin(phi) * Math.cos(u),
      ly,
      cc[2] + rad * Math.sin(phi) * Math.sin(u),
      (rand() - 0.5) * 1.2,
      rand() * 6.28,
      (rand() - 0.5) * 1.2,
      1,
      1,
      1
    );
    leafInst.setColorAt(i, banyanPalette[ly > cc[1] + 1.0 ? 2 : i % 3 === 0 ? 0 : 1]);
  }
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;

  // 2. Laterite (Đá Ong Tổ Ong) Compound Walls, Authentic Folk Cổng Làng Mông Phụ, Sân Đình Bát Tràng, Hollow Giếng Cổ & Chum Tương
  const latParts: THREE.BufferGeometry[] = [];
  const plasterParts: THREE.BufferGeometry[] = [];
  const roofParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const winParts: THREE.BufferGeometry[] = [];
  const brickParts: THREE.BufferGeometry[] = [];
  const urnParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const baseY = ctx.getHeight(cx, cz);

  for (const sx of [-42, 42]) {
    addBoxPart(latParts, 0.6, 2.2, 68, cx + sx, baseY + 1.1, cz);
    // Side Cổng Làng Gateway with wooden grill bars & folk gable roof
    addBoxPart(latParts, 1.2, 4.0, 1.2, cx + sx, baseY + 2.0, cz + 26);
    addBoxPart(latParts, 1.2, 4.0, 1.2, cx + sx, baseY + 2.0, cz + 31);
    for (let bar = 0; bar < 5; bar++) {
      addCylPart(woodParts, 0.06, 0.06, 3.0, 6, cx + sx, baseY + 1.6, cz + 27 + bar * 0.75);
    }
    const gr = createGableRoofGeometry(2.8, 6.8, 1.55, 0.14, 'z');
    gr.translate(cx + sx, baseY + 4.0, cz + 28.5);
    roofParts.push(gr);
  }

  // FIX R34: Cổng Làng Mông Phụ matching 13_lang_co_duong_lam.jpg — single-tier folk 2-slope pitched roof flanked by 2 stepped mossy grey-plaster gable walls (*bít đốc*) — NO 2-tier palace roof or golden dragons!
  const gateZ = cz + 34;
  const gateY = ctx.getHeight(cx, gateZ);
  // Arched laterite folk portal (8.4m wide × 4.6m tall)
  const gatePortalArch = createArchedWallGeometry(8.4, 4.6, 1.85, 3.4, 3.45);
  gatePortalArch.translate(cx, gateY, gateZ);
  latParts.push(gatePortalArch);
  // Two heavy weathered wooden entrance doors slightly ajar + horizontal locking bar
  addBoxPart(woodParts, 1.55, 3.35, 0.20, cx - 1.52, gateY + 1.68, gateZ - 0.18, 0.24);
  addBoxPart(woodParts, 1.55, 3.35, 0.20, cx + 1.52, gateY + 1.68, gateZ - 0.18, -0.24);
  addBoxPart(woodParts, 3.4, 0.20, 0.16, cx, gateY + 1.85, gateZ + 0.18);
  // Single-tier folk 2-slope pitched gable roof (*mái 2 dốc ngói mũi hài rêu*)
  const gateFolkRoof = createGableRoofGeometry(9.0, 4.8, 2.35, 0.18, 'x');
  gateFolkRoof.translate(cx, gateY + 4.58, gateZ);
  roofParts.push(gateFolkRoof);
  // 2 Stepped mossy grey-plaster gable walls (*tường hồi bít đốc*) flanking left & right ends of the pitched roof
  for (const endSide of [-1, 1]) {
    const gx = cx + endSide * 4.45;
    addBoxPart(plasterParts, 0.42, 0.95, 5.2, gx, gateY + 4.95, gateZ);
    addBoxPart(plasterParts, 0.42, 0.95, 3.7, gx, gateY + 5.75, gateZ);
    addBoxPart(plasterParts, 0.42, 0.85, 2.2, gx, gateY + 6.45, gateZ);
    addBoxPart(plasterParts, 0.44, 0.48, 0.95, gx, gateY + 7.02, gateZ);
    // Mossy plaster capping ledges on each step
    addBoxPart(plasterParts, 0.56, 0.12, 5.4, gx, gateY + 5.42, gateZ);
    addBoxPart(plasterParts, 0.56, 0.12, 3.9, gx, gateY + 6.22, gateZ);
  }
  // Weathered stone "MÔNG PHỤ" plaque above arch
  const mongPhuPlaque = createSignagePlaqueMesh(
    { text: 'MÔNG PHỤ', subText: 'LÀNG CỔ ĐƯỜNG LÂM', width: 2.6, height: 0.72, depth: 0.14, style: 'stone' },
    ctx
  );
  mongPhuPlaque.position.set(cx, gateY + 4.02, gateZ + 0.96);
  group.add(mongPhuPlaque);
  // Wave 18 Real-Photo Upgrade (Cổng Làng Mông Phụ & Cây Đa 300 năm):
  // Flanking vertical *Câu đối chữ Hán* plaster niches & weathered wood tablets, saddle ridge beam (*bờ nóc*), exposed rafter tails, stone threshold sill & mounting stones
  for (const side of [-1, 1]) {
    addBoxPart(plasterParts, 0.78, 2.55, 0.14, cx + side * 2.85, gateY + 2.25, gateZ + 0.94);
    addBoxPart(woodParts, 0.56, 2.25, 0.10, cx + side * 2.85, gateY + 2.25, gateZ + 1.00);
    // Flanking stone mounting blocks (*bậc đá chân cổng*) grounded flush at arch jambs
    addBoxPart(stepParts, 0.72, 0.42, 0.85, cx + side * 2.25, gateY + 0.21, gateZ + 0.85);
  }
  addBoxPart(stepParts, 3.65, 0.14, 1.95, cx, gateY + 0.07, gateZ); // weathered stone threshold sill
  addBoxPart(woodParts, 8.6, 0.18, 0.22, cx, gateY + 4.54, gateZ + 0.96); // timber eave lintel beam
  addBoxPart(plasterParts, 8.9, 0.24, 0.30, cx, gateY + 6.94, gateZ); // mossy mortar saddle ridge beam (*bờ nóc*)
  for (const rSide of [-1, 1]) {
    for (let rt = -3; rt <= 3; rt += 2) {
      addBoxPart(woodParts, 0.12, 0.12, 0.55, cx + rt * 1.15, gateY + 4.46, gateZ + rSide * 2.25);
    }
  }
  // Low octagonal laterite root-retaining curb (*bờ đá ong bó gốc đa*), stone resting bench & folk *Miếu Thổ Công* shrine beside the 300-year foreground banyan (cx - 38, cz + 38)
  const banyanW_X = cx - 38;
  const banyanW_Z = cz + 38;
  const banyanW_Y = ctx.getHeight(banyanW_X, banyanW_Z);
  for (let seg = 0; seg < 8; seg++) {
    const a = (seg / 8) * Math.PI * 2;
    addBoxPart(latParts, 3.4, 0.58, 0.42, banyanW_X + Math.cos(a) * 4.5, banyanW_Y + 0.24, banyanW_Z + Math.sin(a) * 4.5, -a + Math.PI * 0.5);
  }
  // Mossy stone resting bench under banyan shade
  addBoxPart(stepParts, 2.2, 0.14, 0.62, banyanW_X + 5.6, banyanW_Y + 0.52, banyanW_Z + 1.8, 0.32);
  addBoxPart(stepParts, 0.24, 0.48, 0.52, banyanW_X + 4.9, banyanW_Y + 0.24, banyanW_Z + 2.02, 0.32);
  addBoxPart(stepParts, 0.24, 0.48, 0.52, banyanW_X + 6.3, banyanW_Y + 0.24, banyanW_Z + 1.58, 0.32);
  // Folk *Miếu Thổ Công* village root-shrine nestled at banyan curb
  const mieuX = banyanW_X + 4.6;
  const mieuZ = banyanW_Z - 2.6;
  const mieuY = ctx.getHeight(mieuX, mieuZ);
  addBoxPart(latParts, 1.35, 0.42, 1.15, mieuX, mieuY + 0.21, mieuZ);
  addBoxPart(plasterParts, 1.12, 1.15, 0.92, mieuX, mieuY + 0.98, mieuZ);
  const mieuRoof = createGableRoofGeometry(1.52, 1.32, 0.58, 0.10, 'x');
  mieuRoof.translate(mieuX, mieuY + 1.54, mieuZ);
  roofParts.push(mieuRoof);
  addCylPart(urnParts, 0.12, 0.10, 0.18, 6, mieuX, mieuY + 0.95, mieuZ + 0.52);

  // 2.15 FIX DL-03: Crescent Village Pond (*Ao Làng*) shifted cleanly to the East flank (cx + 22)
  //      leaving the brick-paved village road running unobstructed straight through Cổng Làng Mông Phụ!
  const pondX = cx + 22.0;
  const pondZ = gateZ + 14.5;
  const pondY = ctx.getHeight(pondX, pondZ) + 0.05;
  const crescentShape = new THREE.Shape();
  crescentShape.absarc(0, 0, 14.5, -0.15, Math.PI + 0.15, false);
  crescentShape.quadraticCurveTo(0, 3.6, 14.5 * Math.cos(-0.15), 14.5 * Math.sin(-0.15));
  const pondGeo = new THREE.ShapeGeometry(crescentShape, 20);
  pondGeo.rotateX(-Math.PI * 0.5);
  const pondMat = getDlMat({
    color: '#255a4e',
    roughness: 0.20,
    metalness: 0.20,
    transparent: true,
    opacity: 0.90
  });
  const pondPadMat = getDlMat({ color: '#3f7236', roughness: 0.70, side: THREE.DoubleSide });
  const pondMesh = new THREE.Mesh(pondGeo, pondMat);
  pondMesh.position.set(pondX, pondY, pondZ + 6.5);
  group.add(pondMesh);
  // Lush Northern village grass lawn along West side of brick approach road & under 300-year Cây Đa (matching 13_lang_co_duong_lam.jpg!)
  const dlLawnMat = getDlMat({
    color: '#467432',
    normalMap: ctx.pbr.granite.normalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.92,
    metalness: 0.0
  });
  const dlGrassLawn = new THREE.Mesh(new THREE.PlaneGeometry(34.0, 28.0).rotateX(-Math.PI * 0.5), dlLawnMat);
  dlGrassLawn.position.set(cx - 20.5, gateY + 0.08, gateZ + 17.0);
  dlGrassLawn.receiveShadow = true;
  const dlEastLawn = new THREE.Mesh(new THREE.PlaneGeometry(24.0, 22.0).rotateX(-Math.PI * 0.5), dlLawnMat);
  dlEastLawn.position.set(cx + 15.0, gateY + 0.04, gateZ + 14.0);
  dlEastLawn.receiveShadow = true;
  group.add(dlGrassLawn, dlEastLawn);
  // Laterite pond rim curb stones & floating peltate lotus pads
  const aoPadParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI;
    const rx = pondX + Math.cos(a) * 14.8;
    const rz = pondZ + 6.5 - Math.sin(a) * 14.8;
    addBoxPart(latParts, 2.2, 0.42, 0.72, rx, pondY + 0.14, rz, a - Math.PI * 0.5);
  }
  for (let lp = 0; lp < 16; lp++) {
    const a = 0.2 + rand() * (Math.PI - 0.4);
    const rr = 5.5 + rand() * 7.2;
    const pad = createNotchedLotusPadGeometry(0.42 + rand() * 0.2, 8);
    pad.rotateY(rand() * Math.PI * 2);
    pad.translate(pondX + Math.cos(a) * rr, pondY + 0.04, pondZ + 6.5 - Math.sin(a) * rr);
    aoPadParts.push(pad);
  }
  if (aoPadParts.length > 0) group.add(new THREE.Mesh(mergeNormalized(aoPadParts), pondPadMat));
  // Unobstructed village approach road & low laterite root curb flanking the entrance to Cổng Làng Mông Phụ (matching 13_lang_co_duong_lam.jpg)
  addBoxPart(brickParts, 5.8, 0.14, 34.0, cx, gateY + 0.06, gateZ + 17.0);
  addBoxPart(latParts, 0.46, 0.56, 26.0, cx - 3.25, gateY + 0.28, gateZ + 15.0);

  // 2.18 Đình Mông Phụ (1684) facing Bát Tràng brick courtyard at (-640, -206): 5-bay elevated timber communal house + Authentic Nghi Môn + Tả/Hữu Mạc
  const dinhX = -640;
  const dinhZ = -206;
  const dinhY = ctx.getHeight(dinhX, dinhZ);
  // Stepped brick & laterite foundation platform + front staircase facing +Z courtyard
  addBoxPart(brickParts, 25.4, 0.95, 15.4, dinhX, dinhY + 0.48, dinhZ);
  addBoxPart(latParts, 24.4, 0.45, 14.4, dinhX, dinhY + 1.15, dinhZ);
  for (let st = 0; st < 5; st++) {
    addBoxPart(stepParts, 5.4, 0.28, 0.72, dinhX, dinhY + 0.14 + st * 0.26, dinhZ + 7.6 + (4 - st) * 0.62);
  }
  // Elevated stilt-timber floor deck (iconic 1684 Đình Mông Phụ wooden floor) & perimeter verandah balustrade
  const dinhFloorY = dinhY + 2.05;
  addBoxPart(woodParts, 24.0, 0.32, 14.0, dinhX, dinhFloorY, dinhZ);
  for (let ix = -5; ix <= 5; ix++) {
    for (const iz of [-6.2, -2.2, 2.2, 6.2]) {
      addCylPart(woodParts, 0.18, 0.22, 0.85, 8, dinhX + ix * 2.25, dinhY + 1.62, dinhZ + iz);
    }
  }
  // Open wooden front colonnade (5 bays = 6 column rows × 4 depth rows) — TRIMMED cleanly below roof slope so ZERO columns pierce roof!
  for (let ix = 0; ix < 6; ix++) {
    const colX = dinhX - 10.5 + ix * 4.2;
    for (let iz = 0; iz < 4; iz++) {
      const colZ = dinhZ - 5.4 + iz * 3.6;
      const isMain = iz === 1 || iz === 2;
      // Outer columns 3.55m, inner main columns 4.25m (cleanly inside roof envelope starting at dinhFloorY + 3.82!)
      const colH = isMain ? 4.25 : 3.55;
      const colR = isMain ? 0.28 : 0.21;
      addCylPart(woodParts, colR * 0.92, colR, colH, 10, colX, dinhFloorY + colH * 0.5, colZ);
      addCylPart(stepParts, colR * 1.45, colR * 1.65, 0.22, 8, colX, dinhFloorY + 0.22, colZ);
    }
    // Transverse carved tie beams (*xà ngang / kẻ truyền*)
    addBoxPart(woodParts, 0.26, 0.32, 11.4, colX, dinhFloorY + 3.62, dinhZ);
  }
  // Rear & side timber plank walls + central recessed warm sanctuary altar (*khám thờ*)
  addBoxPart(woodParts, 23.6, 3.65, 0.28, dinhX, dinhFloorY + 1.85, dinhZ - 6.6);
  addBoxPart(woodParts, 0.28, 3.65, 11.2, dinhX - 11.8, dinhFloorY + 1.85, dinhZ - 1.0);
  addBoxPart(woodParts, 0.28, 3.65, 11.2, dinhX + 11.8, dinhFloorY + 1.85, dinhZ - 1.0);
  addBoxPart(goldParts, 4.6, 1.35, 1.4, dinhX, dinhFloorY + 0.85, dinhZ - 4.8);
  addBoxPart(winParts, 2.2, 1.25, 0.18, dinhX, dinhFloorY + 2.35, dinhZ - 5.2);
  // EXPANSION (ref 116_dinh_co_bac_bo_ket_cau_vi_keo.jpg):
  // Walk-in Đình Mông Phụ interior timber truss brackets (*kẻ hiên, bẩy hậu, đầu dư chạm rồng*), elevated communal sitting platforms (*sập đình*), gilded Kiệu Bát Cống palanquin & Trống Đình
  for (let ix = 0; ix < 6; ix++) {
    const colX = dinhX - 10.5 + ix * 4.2;
    // Upper king-post tie beam (*câu đầu & trụ trốn*) + dragon-head corbels (*đầu dư*)
    addBoxPart(woodParts, 0.28, 0.34, 5.2, colX, dinhFloorY + 4.15, dinhZ);
    addCylPart(woodParts, 0.16, 0.18, 1.15, 8, colX, dinhFloorY + 4.75, dinhZ);
    addBoxPart(goldParts, 0.32, 0.28, 0.65, colX, dinhFloorY + 3.45, dinhZ + 1.55);
    addBoxPart(goldParts, 0.32, 0.28, 0.65, colX, dinhFloorY + 3.45, dinhZ - 1.55);
  }
  // Left & right elevated wooden communal sitting platforms (*sập gỗ gian bên*)
  for (const side of [-1, 1]) {
    addBoxPart(woodParts, 7.2, 0.42, 4.6, dinhX + side * 6.8, dinhFloorY + 0.38, dinhZ - 0.6);
  }
  // Gilded Kiệu Bát Cống ceremonial palanquin & pair of golden altar cranes (*Hạc thờ*) + communal Trống Đình drum
  addBoxPart(goldParts, 3.6, 0.14, 1.35, dinhX - 4.2, dinhFloorY + 0.72, dinhZ + 2.2);
  addBoxPart(goldParts, 1.35, 1.25, 1.15, dinhX - 4.2, dinhFloorY + 1.42, dinhZ + 2.2);
  for (const hx of [-2.6, 2.6]) {
    addCylPart(goldParts, 0.08, 0.16, 1.75, 7, dinhX + hx, dinhFloorY + 1.05, dinhZ - 3.6);
  }
  const dinhDrum = new THREE.CylinderGeometry(0.58, 0.48, 1.05, 10);
  dinhDrum.rotateZ(Math.PI * 0.5);
  dinhDrum.translate(dinhX + 4.2, dinhFloorY + 1.25, dinhZ + 2.2);
  woodParts.push(dinhDrum);
  addBoxPart(woodParts, 1.35, 0.85, 0.95, dinhX + 4.2, dinhFloorY + 0.58, dinhZ + 2.2);
  // Verandah balustrade on open front wings
  woodParts.push(
    ...createPiercedBalustradeParts(dinhX - 11.6, dinhZ + 6.7, dinhX - 2.9, dinhZ + 6.7, dinhFloorY + 0.16, 0.82, 'con_tien'),
    ...createPiercedBalustradeParts(dinhX + 2.9, dinhZ + 6.7, dinhX + 11.6, dinhZ + 6.7, dinhFloorY + 0.16, 0.82, 'con_tien')
  );
  // Sweeping 4-corner curved Vietnamese communal house roof (true wide-ridge hip roof so 14.4m dinhFinial seats with 0.0m air gap!)
  const dinhRoof = createHueImperialHipRoofGeometry(27.8, 17.8, 14.8, 1.8, 4.65, 1.08);
  dinhRoof.translate(dinhX, dinhFloorY + 3.82, dinhZ);
  roofParts.push(dinhRoof);
  const dinhFinial = createRoofFinialSetParts(dinhX, dinhFloorY + 8.43, dinhZ, 14.4, 0, 1.05, true);
  plasterParts.push(...dinhFinial.mainParts, ...dinhFinial.goldParts);
  const dinhPlaque = createSignagePlaqueMesh(
    { text: 'ĐÌNH MÔNG PHỤ', subText: '1684 · XỨ ĐOÀI', width: 3.6, height: 0.92, depth: 0.18, style: 'royal' },
    ctx
  );
  dinhPlaque.position.set(dinhX, dinhFloorY + 3.35, dinhZ + 6.45);
  group.add(dinhPlaque);
  // P0/P1 Đình Mông Phụ Motif Upgrades (`HV-D12`, `HV-A07`, `HV-NEW-MB-05`, `HV-NEW-MB-12`)
  goldParts.push(...createCuaVongParts(dinhX, dinhFloorY + 3.25, dinhZ - 2.6, 3.8, 0.86, 0, 'long_phung'));
  stepParts.push(
    ...createAncientStoneLanternParts(dinhX - 4.2, dinhY, dinhZ + 12.2, 0.92),
    ...createAncientStoneLanternParts(dinhX + 4.2, dinhY, dinhZ + 12.2, 0.92)
  );
  tagMotifIds(group, [
    'HV-A04', 'HV-A06', 'HV-A07', 'HV-B04', 'HV-B06', 'HV-C03', 'HV-C11',
    'HV-D10', 'HV-D12', 'HV-D13', 'HV-I01', 'HV-NEW-MB-02', 'HV-NEW-MB-03',
    'HV-NEW-MB-05', 'HV-NEW-MB-12'
  ]);

  // 2 Low Flanking *Tả Mạc / Hữu Mạc* Courtyard Pavilions framing the Bát Tràng brick courtyard
  for (const side of [-1, 1]) {
    const macX = dinhX + side * 19.2;
    const macZ = dinhZ + 9.5;
    const macY = ctx.getHeight(macX, macZ);
    addBoxPart(brickParts, 5.2, 0.42, 13.8, macX, macY + 0.21, macZ);
    // Laterite back wall + gable end walls
    addBoxPart(latParts, 0.36, 2.85, 13.0, macX + side * 2.15, macY + 1.82, macZ);
    addBoxPart(latParts, 4.6, 2.85, 0.36, macX, macY + 1.82, macZ - 6.4);
    addBoxPart(latParts, 4.6, 2.85, 0.36, macX, macY + 1.82, macZ + 6.4);
    // Open courtyard-facing dark ironwood colonnade (4 bays)
    for (let c = 0; c < 5; c++) {
      addCylPart(woodParts, 0.13, 0.15, 2.85, 7, macX - side * 2.05, macY + 1.82, macZ - 6.0 + c * 3.0);
    }
    const macRoof = createGableRoofGeometry(5.6, 14.4, 1.75, 0.14, 'z');
    macRoof.translate(macX, macY + 3.22, macZ);
    roofParts.push(macRoof);
  }

  // FIX R34: Authentic Nghi Môn Đình Mông Phụ (ref 69_nha_co_duong_lam_da_ong.jpg): mossy grey-white plaster, Nghê ONLY on 2 taller inner pillars, open 4-sided lantern boxes + lotus buds on 2 shorter outer pillars, 2 lintel side portals (*cổng nách*) + pierced laterite screen walls!
  const nghiMonZ = dinhZ + 16.5;
  const nghiMonBaseY = ctx.getHeight(dinhX, nghiMonZ);
  for (const [nxOff, nh, isInner] of [
    [-7.2, 3.85, false],
    [-3.1, 5.05, true],
    [3.1, 5.05, true],
    [7.2, 3.85, false]
  ] as Array<[number, number, boolean]>) {
    const px = dinhX + nxOff;
    const py = nghiMonBaseY;
    addBoxPart(plasterParts, 1.28, 0.45, 1.28, px, py + 0.22, nghiMonZ);
    addBoxPart(plasterParts, 0.82, nh, 0.82, px, py + 0.45 + nh * 0.5, nghiMonZ);
    addBoxPart(plasterParts, 1.12, 0.24, 1.12, px, py + 0.45 + nh + 0.12, nghiMonZ);
    const capTopY = py + 0.45 + nh + 0.24;
    if (isInner) {
      // Sculpted Nghê guardian beast ONLY on the 2 taller inner pillars!
      plasterParts.push(...createGuardianBeastParts(px, capTopY, nghiMonZ, 0, 0.82, 'nghe'));
    } else {
      // Open 4-sided lantern box (*ô lồng đèn rỗng 4 mặt*) + sculpted lotus bud (*búp sen*) on the 2 shorter outer pillars!
      const boxH = 0.72;
      for (const sx of [-0.30, 0.30]) {
        for (const sz of [-0.30, 0.30]) {
          addBoxPart(plasterParts, 0.11, boxH, 0.11, px + sx, capTopY + boxH * 0.5, nghiMonZ + sz);
        }
      }
      addBoxPart(plasterParts, 0.96, 0.18, 0.96, px, capTopY + boxH + 0.09, nghiMonZ);
      // Lotus bud crown (*búp sen*)
      const budBase = new THREE.CylinderGeometry(0.28, 0.36, 0.22, 8);
      budBase.translate(px, capTopY + boxH + 0.28, nghiMonZ);
      const budTip = new THREE.ConeGeometry(0.24, 0.58, 8);
      budTip.translate(px, capTopY + boxH + 0.66, nghiMonZ);
      plasterParts.push(budBase, budTip);
    }
  }
  // FIX DL-04: Flat mossy plaster side-portal lintels (NO pitched roofs on side portals — ref 69!),
  // lower pierced laterite lattice walls (1.25m) & 2 dark-green cypresses (*cây tùng tháp*, 5.5m) flanking Nghi Môn!
  const cypressParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const midX = dinhX + side * 5.15;
    // Flat stepped weathered plaster cornice over each side gate (*trán cổng nách phẳng*)
    addBoxPart(plasterParts, 3.6, 0.72, 0.76, midX, nghiMonBaseY + 3.15, nghiMonZ);
    addBoxPart(plasterParts, 3.85, 0.16, 0.94, midX, nghiMonBaseY + 3.58, nghiMonZ);
    addBoxPart(plasterParts, 3.45, 0.14, 0.84, midX, nghiMonBaseY + 3.72, nghiMonZ);
    // Lower pierced laterite screen wall (1.25m tall) extending outside each outer pillar
    const wallStartX = dinhX + side * 7.8;
    const wallEndX = dinhX + side * 14.8;
    latParts.push(
      ...createPiercedBalustradeParts(wallStartX, nghiMonZ, wallEndX, nghiMonZ, nghiMonBaseY, 1.25, 'lotus_stone')
    );
    // Flanking conical cypress tree (*cây tùng tháp*) standing directly behind each laterite wing wall (ref 69)
    const cyX = dinhX + side * 9.6;
    const cyZ = nghiMonZ - 1.65;
    addCylPart(woodParts, 0.14, 0.22, 1.8, 6, cyX, nghiMonBaseY + 0.9, cyZ);
    for (let t = 0; t < 4; t++) {
      const cone = new THREE.ConeGeometry(1.18 - t * 0.22, 1.85, 8);
      cone.translate(cyX, nghiMonBaseY + 2.0 + t * 1.15, cyZ);
      cypressParts.push(cone);
    }
  }
  const cypressMat = new THREE.MeshStandardMaterial({ color: '#1e4a1f', roughness: 0.82 });
  ctx.extraMaterials.push(cypressMat);
  group.add(new THREE.Mesh(mergeNormalized(cypressParts), cypressMat));

  // 2.2 Sân Đình Mông Phụ Lát Gạch Nghiêng Bát Tràng (Traditional Herringbone Red Brick Courtyard)
  addBoxPart(brickParts, 46.0, 0.18, 44.0, cx, baseY + 0.09, cz - 10);

  // Tea-stall bamboo bench (*chõng tre quán nước chè xanh*) beneath the hero banyan
  const teaX = cx - 8.5;
  const teaZ = cz - 23.5;
  const teaY = ctx.getHeight(teaX, teaZ);
  addBoxPart(woodParts, 2.6, 0.12, 1.25, teaX, teaY + 0.56, teaZ, 0.18);
  for (const [bx, bz] of [[-1.1, -0.48], [1.1, -0.48], [-1.1, 0.48], [1.1, 0.48]]) {
    addCylPart(woodParts, 0.045, 0.055, 0.56, 6, teaX + bx, teaY + 0.28, teaZ + bz);
  }
  addCylPart(urnParts, 0.14, 0.18, 0.26, 8, teaX - 0.3, teaY + 0.75, teaZ); // clay teapot
  addCylPart(urnParts, 0.07, 0.05, 0.09, 7, teaX + 0.15, teaY + 0.66, teaZ + 0.12); // tea bowl
  addCylPart(urnParts, 0.07, 0.05, 0.09, 7, teaX + 0.42, teaY + 0.66, teaZ - 0.08); // tea bowl
  addCylPart(woodParts, 0.05, 0.06, 2.35, 6, teaX - 1.35, teaY + 1.18, teaZ - 0.72);
  addCylPart(woodParts, 0.05, 0.06, 2.15, 6, teaX + 1.35, teaY + 1.08, teaZ - 0.72);
  addBoxPart(woodParts, 3.4, 0.08, 2.2, teaX, teaY + 2.25, teaZ - 0.1, 0.18, 0.22, 0);

  // 2.3 Hollow Giếng Cổ Đá Ong Đường Lâm (Hollow Laterite Masonry Ring + Dark Reflective Water Inside + Pulley Rope & Wooden Bucket)
  const wellX = cx + 14;
  const wellZ = cz - 4;
  const wellY = ctx.getHeight(wellX, wellZ);
  const wellOuterShape = new THREE.Shape();
  wellOuterShape.absarc(0, 0, 1.62, 0, Math.PI * 2, false);
  const wellInnerHole = new THREE.Path();
  wellInnerHole.absarc(0, 0, 1.18, 0, Math.PI * 2, true);
  wellOuterShape.holes.push(wellInnerHole);
  const wellRingGeo = new THREE.ExtrudeGeometry(wellOuterShape, { depth: 0.96, bevelEnabled: false, curveSegments: 10 });
  wellRingGeo.rotateX(-Math.PI * 0.5);
  wellRingGeo.translate(wellX, wellY, wellZ);
  latParts.push(wellRingGeo);
  // Dark reflective water surface sunken inside the hollow well
  const wellWaterMat = new THREE.MeshStandardMaterial({
    color: '#102826',
    roughness: 0.08,
    metalness: 0.45
  });
  ctx.extraMaterials.push(wellWaterMat);
  const wellWaterDisc = new THREE.Mesh(new THREE.CircleGeometry(1.18, 10).rotateX(-Math.PI * 0.5), wellWaterMat);
  wellWaterDisc.position.set(wellX, wellY + 0.24, wellZ);
  group.add(wellWaterDisc);

  addCylPart(brickParts, 2.65, 2.75, 0.18, 8, wellX, wellY + 0.09, wellZ);
  addCylPart(woodParts, 0.08, 0.08, 2.6, 6, wellX - 1.1, wellY + 1.3, wellZ);
  addCylPart(woodParts, 0.08, 0.08, 2.6, 6, wellX + 1.1, wellY + 1.3, wellZ);
  addBoxPart(woodParts, 2.4, 0.14, 0.14, wellX, wellY + 2.55, wellZ);
  addCylPart(woodParts, 0.16, 0.16, 0.12, 10, wellX, wellY + 2.35, wellZ);
  // Hanging pulley rope & wooden water bucket suspended over the hollow well
  addCylPart(woodParts, 0.022, 0.022, 1.38, 5, wellX, wellY + 1.62, wellZ);
  addCylPart(woodParts, 0.24, 0.19, 0.36, 10, wellX, wellY + 0.96, wellZ);

  // 2.4 Dãy Chum Gốm Phơi Tương Nếp Đường Lâm (Glazed Earthenware Jars Curing Soy Sauce)
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 12; c++) {
      const jx = cx - 14.5 + r * 2.2;
      const jz = cz - 26 + c * 2.4;
      const jy = ctx.getHeight(jx, jz) + 0.12;
      addCylPart(urnParts, 0.38, 0.28, 0.82, 10, jx, jy + 0.41, jz);
      addCylPart(urnParts, 0.14, 0.36, 0.16, 10, jx, jy + 0.90, jz);
    }
  }

  // Grounded Bamboo Resting Frame (*chõng tre*) + FIX HV03-5: woven bamboo rice-drying trays (*nong phơi*) & ceramic courtyard jars under banyan!
  const restX = cx - 18;
  const restZ = cz + 4;
  const restY = ctx.getHeight(restX, restZ);
  addBoxPart(woodParts, 6.4, 0.14, 4.2, restX, restY + 1.15, restZ);
  for (const [tx, tz] of [[cx - 10, cz + 12], [cx - 7.5, cz + 13.5], [cx + 12, cz + 14]]) {
    const ty = ctx.getHeight(tx, tz);
    addCylPart(goldParts, 1.05, 1.02, 0.08, 10, tx, ty + 0.16, tz);
    addCylPart(woodParts, 0.85, 0.85, 0.14, 8, tx, ty + 0.07, tz);
  }
  for (const lx of [-2.95, 0.0, 2.95]) {
    for (const lz of [-1.85, 1.85]) {
      addCylPart(woodParts, 0.06, 0.07, 1.22, 6, restX + lx, restY + 0.56, restZ + lz);
    }
  }
  addBoxPart(woodParts, 6.0, 0.09, 0.09, restX, restY + 0.42, restZ - 1.85);
  addBoxPart(woodParts, 6.0, 0.09, 0.09, restX, restY + 0.42, restZ + 1.85);

  // 8 Ancient Laterite Đường Lâm Houses with Folk 2-Slope Gable Roofs (*bít đốc*) & Wooden Verandah Eaves
  const houseCoords: Array<[number, number, number]> = [
    [cx - 26, cz - 14, 0.3], [cx - 28, cz + 8, 1.2], [cx + 26, cz - 14, -0.3], [cx + 28, cz + 8, -1.2],
    [cx - 32, cz - 38, 0.15], [cx + 32, cz - 38, -0.15], [cx - 18, cz - 52, 0.0], [cx + 18, cz - 52, 0.0]
  ];
  // FIX DL-01: 8 Authentic 3-Bay Laterite Đường Lâm Ancient Houses with Triangular *Bít Đốc* Gables (ZERO roof clipping!),
  // Recessed Veranda with 4 Wooden Columns & Dark-Wood *Cửa Bức Bàn* Doors (NO neon orange daytime boxes!)
  const houseGableShape = new THREE.Shape();
  houseGableShape.moveTo(-2.85, 0);
  houseGableShape.lineTo(2.85, 0);
  houseGableShape.lineTo(0, 2.22);
  houseGableShape.closePath();
  for (const [hx, hz, ry] of houseCoords) {
    const hy = ctx.getHeight(hx, hz);
    const body = new THREE.BoxGeometry(10.5, 3.4, 4.4);
    body.translate(0, 1.7, -0.6);
    body.rotateY(ry);
    body.translate(hx, hy, hz);
    latParts.push(body);
    // 4 Timber verandah columns framing recessed front porch (embedded -0.08m into ground, flush into roof eave!)
    for (const vx of [-4.4, -1.6, 1.6, 4.4]) {
      const col = new THREE.CylinderGeometry(0.13, 0.15, 3.45, 7);
      col.translate(vx, 1.65, 2.55);
      col.rotateY(ry);
      col.translate(hx, hy, hz);
      woodParts.push(col);
    }
    const hr = createGableRoofGeometry(11.4, 6.8, 2.35, 0.16, 'x');
    hr.rotateY(ry);
    hr.translate(hx, hy + 3.30, hz);
    roofParts.push(hr);
    // True triangular plaster gable infill fitting cleanly inside the sloped roof (ZERO rectangular corners piercing roof!)
    for (const endS of [-1, 1]) {
      const gTri = new THREE.ExtrudeGeometry(houseGableShape, { depth: 0.24, bevelEnabled: false });
      gTri.rotateY(Math.PI * 0.5);
      gTri.translate(endS * 5.22 - 0.12, 3.38, 0);
      gTri.rotateY(ry);
      gTri.translate(hx, hy, hz);
      plasterParts.push(gTri);
    }
    // 3-Bay traditional wooden *Cửa Bức Bàn* panels recessed under the porch (center bay ajar to reveal interior *Bàn thờ gia tiên & Sập gụ tủ chè*)
    for (const dx of [-3.0, 3.0]) {
      const door = new THREE.BoxGeometry(2.1, 2.25, 0.14);
      door.translate(dx, 1.15, 1.64);
      door.rotateY(ry);
      door.translate(hx, hy, hz);
      winParts.push(door);
    }
    const altar = new THREE.BoxGeometry(1.95, 1.18, 0.78);
    altar.translate(0, 0.65, -1.25);
    altar.rotateY(ry);
    altar.translate(hx, hy, hz);
    goldParts.push(altar);
    const sapGu = new THREE.BoxGeometry(2.2, 0.52, 1.45);
    sapGu.translate(-2.4, 0.32, -0.25);
    sapGu.rotateY(ry);
    sapGu.translate(hx, hy, hz);
    woodParts.push(sapGu);
  }

  // Reuse shared PBR lateriteHoneycomb, batTrangFloor & agedPlaster materials (with applyWorldBoxUV!)
  const lateriteMat = ctx.materials.lateriteHoneycomb ?? ctx.materials.stone;
  const plasterMat = ctx.materials.agedPlaster ?? ctx.materials.mossyPlaster ?? ctx.materials.whitePlaster;
  const brickMat = ctx.materials.batTrangFloor ?? ctx.materials.terracottaRoof;
  const warmDoorMat = new THREE.MeshStandardMaterial({
    color: '#4c3222',
    emissive: new THREE.Color('#3a1c0a'),
    emissiveIntensity: 0.15,
    roughness: 0.84
  });
  warmDoorMat.userData.noDedupe = true;
  const urnMat = new THREE.MeshStandardMaterial({
    color: '#4a2713',
    roughness: 0.34,
    metalness: 0.08
  });
  ctx.extraMaterials.push(warmDoorMat, urnMat);

  // 450 Animated Floating & Blinking Nocturnal Fireflies
  const ffUni = { uTime: { value: 0.0 } };
  registerAnimUniform(ctx, animList, ffUni);
  const ffMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: ffUni.uTime
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying float vBlink;
      void main() {
        vec3 instPos = vec3(0.0);
        #ifdef USE_INSTANCING
        instPos = vec3(instanceMatrix[3].xyz);
        #endif
        float phase = instPos.x * 0.37 + instPos.z * 0.53 + instPos.y * 1.17;
        vec3 drift = vec3(
          sin(uTime * 0.85 + phase) * 0.68,
          sin(uTime * 1.25 + phase * 1.7) * 0.48,
          cos(uTime * 0.78 + phase * 1.3) * 0.68
        );
        float pulse = 0.5 + 0.5 * sin(uTime * 2.8 + phase * 3.1);
        vBlink = 0.18 + 0.82 * pulse * pulse;
        vec3 localPos = position * (0.7 + 0.55 * vBlink);
        vec4 mvPos = vec4(localPos, 1.0);
        #ifdef USE_INSTANCING
        mvPos = instanceMatrix * mvPos;
        #endif
        mvPos.xyz += drift;
        gl_Position = projectionMatrix * modelViewMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vBlink;
      void main() {
        vec3 col = mix(vec3(0.68, 0.92, 0.28), vec3(0.96, 1.0, 0.58), vBlink);
        gl_FragColor = vec4(col * (0.75 + 0.85 * vBlink), 0.25 + 0.75 * vBlink);
      }
    `
  });
  ctx.extraMaterials.push(ffMat);
  const ffInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 5, 4), ffMat, 450);
  for (let i = 0; i < 450; i++) {
    setInstanceMatrix(ffInst, i, cx + (rand() - 0.5) * 95, baseY + 0.8 + rand() * 11.0, cz + (rand() - 0.5) * 95, 0, 0, 0, 1, 1, 1);
  }
  ffInst.instanceMatrix.needsUpdate = true;

  // --- 200-Item Macro Visual QC & Expansion (074–088): Làng Cổ Đường Lâm ---
  // 074 & 082 & 087: 4 additional 3-bay laterite houses (cleanly outside cx ± 42 village wall!), mossy ridge caps & brick-paved side alleys
  for (const [hx, hz, ry] of [
    [cx - 50, cz - 18, 0.25], [cx + 50, cz - 18, -0.25],
    [cx - 44, cz - 46, 0.1], [cx + 44, cz - 46, -0.1]
  ] as Array<[number, number, number]>) {
    const hy = ctx.getHeight(hx, hz);
    const body = new THREE.BoxGeometry(10.2, 3.3, 4.2);
    body.translate(0, 1.65, -0.5);
    body.rotateY(ry);
    body.translate(hx, hy, hz);
    latParts.push(body);
    const hr = createGableRoofGeometry(11.0, 6.4, 2.25, 0.16, 'x');
    hr.rotateY(ry);
    hr.translate(hx, hy + 3.28, hz);
    roofParts.push(hr);
    addBoxPart(plasterParts, 10.4, 0.22, 0.28, hx, hy + 5.48, hz, ry);
  }
  addBoxPart(brickParts, 28.0, 0.14, 3.6, cx - 28, baseY + 0.07, cz - 24);
  addBoxPart(brickParts, 28.0, 0.14, 3.6, cx + 28, baseY + 0.07, cz - 24);
  // 075: Lũy Tre Làng (outer village perimeter bamboo hedge clumps — 100% clear of Đình, houses & Chùa Mía!)
  const dlBambooParts: THREE.BufferGeometry[] = [];
  for (let b = 0; b < 28; b++) {
    const bx = b < 14 ? cx - 54 + b * 8.2 : (b < 21 ? cx - 60 : cx + 60);
    const bz = b < 14 ? cz - 72 : cz - 48 + (b < 21 ? (b - 14) : (b - 21)) * 11.0;
    const by = ctx.getHeight(bx, bz);
    for (let c = 0; c < 3; c++) {
      addCylPart(dlBambooParts, 0.06, 0.09, 6.2 + (c % 2) * 1.4, 5, bx + (c - 1) * 0.55, by + 3.1, bz + (c % 2) * 0.4);
    }
    dlBambooParts.push(createSculptedRockGeometry(6700 + b, 2.4, 2.2, 2.2, 1).translate(bx, by + 6.4, bz));
  }
  group.add(new THREE.Mesh(mergeNormalized(dlBambooParts), leafMat));
  // 076, 077, 078: Miếu Cây Đa root shrine, Bến Nước Ao Làng pond dock & Cối Giã Gạo rice mortar
  const by0 = ctx.getHeight(cx, cz - 32);
  addBoxPart(latParts, 1.35, 1.45, 1.15, cx + 3.2, by0 + 0.72, cz - 28.5);
  addCylPart(urnParts, 0.16, 0.14, 0.22, 7, cx + 3.2, by0 + 1.56, cz - 28.5);
  addBoxPart(woodParts, 3.2, 0.18, 6.2, pondX - 5.5, pondY + 0.28, pondZ + 2.5);
  for (const pxOff of [-1.2, 1.2]) {
    addCylPart(woodParts, 0.09, 0.10, 1.2, 5, pondX - 5.5 + pxOff, pondY - 0.1, pondZ + 4.8);
  }
  addCylPart(stepParts, 0.42, 0.36, 0.58, 8, teaX + 2.6, teaY + 0.29, teaZ + 1.4);
  addCylPart(woodParts, 0.05, 0.06, 1.4, 5, teaX + 2.6, teaY + 0.92, teaZ + 1.4, 0.35, 0);
  // 079, 080, 081, 088: Nhà Bia stele pavilion, Cột Cờ Sân Đình flagpole, 4 Cây Hương altars & Đình verandah lanterns
  addBoxPart(brickParts, 3.2, 0.35, 3.2, dinhX - 13.5, dinhY + 0.18, dinhZ + 12.0);
  for (const [ox, oz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
    addCylPart(woodParts, 0.09, 0.10, 2.4, 6, dinhX - 13.5 + ox, dinhY + 1.4, dinhZ + 12.0 + oz);
  }
  const biaRoof = createGableRoofGeometry(3.8, 3.8, 1.3, 0.12, 'x');
  biaRoof.translate(dinhX - 13.5, dinhY + 2.6, dinhZ + 12.0);
  roofParts.push(biaRoof);
  addBoxPart(stepParts, 0.85, 1.45, 0.22, dinhX - 13.5, dinhY + 1.05, dinhZ + 12.0);
  addCylPart(woodParts, 0.08, 0.12, 9.6, 6, dinhX + 12.5, dinhY + 4.8, dinhZ + 13.5);
  addBoxPart(goldParts, 1.8, 1.1, 0.06, dinhX + 13.4, dinhY + 8.8, dinhZ + 13.5);
  for (const [ax, az] of [[cx - 20, cz + 14], [cx + 20, cz + 14], [cx - 24, cz - 26], [cx + 24, cz - 26]] as Array<[number, number]>) {
    const ay = ctx.getHeight(ax, az);
    addCylPart(latParts, 0.16, 0.22, 1.25, 6, ax, ay + 0.62, az);
    addBoxPart(latParts, 0.62, 0.55, 0.55, ax, ay + 1.45, az);
  }
  for (let lx = -8.4; lx <= 8.4; lx += 4.2) {
    goldParts.push(createLanternCoreGeometry(0.20, 0.36).translate(dinhX + lx, dinhFloorY + 3.15, dinhZ + 6.9));
  }
  // 083, 084, 085, 086: Firewood/ladders, wheelbarrows, bamboo chicken coops & laterite benches
  for (const [wx, wz] of [[cx - 17, cz - 18], [cx - 12, cz - 24]] as Array<[number, number]>) {
    const wy = ctx.getHeight(wx, wz);
    addBoxPart(woodParts, 1.35, 0.35, 0.78, wx, wy + 0.42, wz);
    addCylPart(woodParts, 0.28, 0.28, 0.10, 8, wx + 0.65, wy + 0.28, wz, Math.PI * 0.5, 0);
  }
  for (const [bx, bz] of [[cx - 35, cz + 35], [cx + 35, cz + 35]] as Array<[number, number]>) {
    const by = ctx.getHeight(bx, bz);
    addBoxPart(latParts, 2.2, 0.46, 0.68, bx, by + 0.23, bz);
    addCylPart(urnParts, 0.38, 0.45, 0.45, 7, bx + 2.4, by + 0.22, bz);
  }

  // --- Wave 2 Macro Visual QC & Expansion (274–288): Đường Lâm Mông Phụ Yard, Straw Ricks & Stone Well Shrine ---
  // 274 & 285: Sân Đình Mông Phụ stone seating curbs & wide carved laterite ceremonial porch steps
  for (const side of [-1, 1]) {
    addBoxPart(latParts, 0.65, 0.48, 12.0, dinhX + side * 11.5, dinhY + 0.24, dinhZ + 11.5);
  }
  for (let st = 0; st < 3; st++) {
    addBoxPart(latParts, 8.4, 0.22, 0.75, dinhX, dinhY + 0.12 + st * 0.2, dinhZ + 8.4 - st * 0.65);
  }
  // 275: 5 Authentic conical golden-straw ricks (Đống Rơm Vàng Làng Cổ)
  for (const [rx, rz] of [[cx - 38, cz - 12], [cx - 34, cz - 14], [cx + 38, cz - 12], [cx - 36, cz - 42], [cx + 36, cz - 42]] as Array<[number, number]>) {
    const ry = ctx.getHeight(rx, rz);
    addCylPart(goldParts, 1.05, 1.35, 1.25, 6, rx, ry + 0.62, rz);
    addConePart(goldParts, 1.2, 1.35, 6, rx, ry + 1.88, rz);
    addCylPart(woodParts, 0.05, 0.06, 2.9, 5, rx, ry + 1.45, rz);
  }
  // 276: Miếu Giếng Cổ Đá Ong (laterite stone village well + pulley frame + Thần Giếng shrine niche)
  const gwX = cx + 16;
  const gwZ = cz - 12;
  const gwY = ctx.getHeight(gwX, gwZ);
  addCylPart(latParts, 1.25, 1.35, 0.78, 6, gwX, gwY + 0.39, gwZ);
  addCylPart(woodParts, 0.07, 0.08, 2.1, 5, gwX - 1.0, gwY + 1.4, gwZ);
  addCylPart(woodParts, 0.07, 0.08, 2.1, 5, gwX + 1.0, gwY + 1.4, gwZ);
  addBoxPart(woodParts, 2.2, 0.10, 0.10, gwX, gwY + 2.4, gwZ);
  addBoxPart(latParts, 0.95, 1.1, 0.75, gwX + 2.1, gwY + 0.55, gwZ);
  addConePart(roofParts, 0.85, 0.52, 4, gwX + 2.1, gwY + 1.35, gwZ, Math.PI * 0.25);
  // 277: 3 Traditional laterite-and-tile private compound gates (Cổng Nhà Cổ Đá Ong)
  for (const [gx, gz] of [[cx - 36, cz - 18], [cx + 36, cz - 18], [cx - 34, cz - 46]] as Array<[number, number]>) {
    const gy = ctx.getHeight(gx, gz);
    addBoxPart(latParts, 0.55, 2.6, 0.55, gx - 1.2, gy + 1.3, gz);
    addBoxPart(latParts, 0.55, 2.6, 0.55, gx + 1.2, gy + 1.3, gz);
    addBoxPart(woodParts, 1.8, 2.1, 0.14, gx, gy + 1.05, gz);
    addConePart(roofParts, 2.2, 0.95, 4, gx, gy + 3.05, gz, Math.PI * 0.25);
  }
  // 278 & 279: 2 Soy-sauce jar drying racks (Chum Tương) & Bát Tràng grain-drying yard
  for (let j = 0; j < 10; j++) {
    const jx = cx - 26 + (j % 5) * 1.1;
    const jz = cz + 6 + Math.floor(j / 5) * 1.4;
    addCylPart(urnParts, 0.24, 0.18, 0.55, 5, jx, ctx.getHeight(jx, jz) + 0.28, jz);
  }
  addBoxPart(brickParts, 8.2, 0.12, 6.2, cx + 22, ctx.getHeight(cx + 22, cz + 6) + 0.06, cz + 6);
  addCylPart(goldParts, 0.65, 0.65, 0.10, 6, cx + 22, ctx.getHeight(cx + 22, cz + 6) + 0.16, cz + 6);
  // 280: 6 Slender areca palms (Cây Cau) in front of house verandas
  for (let p = 0; p < 6; p++) {
    const px = cx + (p < 3 ? -28 : 28) + (p % 3) * 2.2;
    const pz = cz - 28;
    const py = ctx.getHeight(px, pz);
    addCylPart(woodParts, 0.09, 0.12, 5.4, 5, px, py + 2.7, pz);
    addConePart(plasterParts, 0.95, 0.65, 5, px, py + 5.5, pz);
  }
  // 281, 282, 283, 284, 286, 287, 288: Banyan tea bench, village boundary stele, northern laterite walls, buffalo lean-to, gourd trellis, lanterns & Hai Vua plaque
  addBoxPart(woodParts, 1.6, 0.42, 0.55, teaX - 2.2, teaY + 0.21, teaZ + 1.2);
  addCylPart(urnParts, 0.14, 0.16, 0.22, 5, teaX - 2.2, teaY + 0.52, teaZ + 1.2);
  addBoxPart(latParts, 0.85, 1.9, 0.36, cx - 5.2, baseY + 0.95, cz + 38);
  addBoxPart(latParts, 34.0, 1.55, 0.45, cx, baseY + 0.78, cz - 54);
  const bfX = cx - 48;
  const bfZ = cz - 32;
  const bfY = ctx.getHeight(bfX, bfZ);
  addCylPart(woodParts, 0.08, 0.10, 2.2, 5, bfX - 1.6, bfY + 1.1, bfZ - 1.2);
  addCylPart(woodParts, 0.08, 0.10, 2.2, 5, bfX + 1.6, bfY + 1.1, bfZ + 1.2);
  addBoxPart(roofParts, 3.8, 0.18, 2.8, bfX, bfY + 2.25, bfZ, 0, 0.22, 0);
  addBoxPart(woodParts, 3.6, 0.10, 2.4, cx + 28, ctx.getHeight(cx + 28, cz - 8) + 2.2, cz - 8);
  for (const lx of [dinhX - 6.2, dinhX + 6.2, cx - 36, cx + 36]) {
    addConePart(goldParts, 0.18, 0.34, 5, lx, dinhY + 2.75, dinhZ + 9.2);
  }
  addBoxPart(stepParts, 1.2, 1.6, 0.24, dinhX - 10.2, dinhY + 0.85, dinhZ + 12.0);

  // --- Wave 3 Macro Visual QC & Expansion (544–572): Chùa Mía, Mông Phụ Well Canopy, Laterite Alleys & Soy-Sauce Courtyard ---
  const w3DlLat: THREE.BufferGeometry[] = [];
  const w3DlRoof: THREE.BufferGeometry[] = [];
  const w3DlWood: THREE.BufferGeometry[] = [];
  const w3DlBrick: THREE.BufferGeometry[] = [];
  const w3DlUrn: THREE.BufferGeometry[] = [];
  const w3DlGold: THREE.BufferGeometry[] = [];
  const w3DlStone: THREE.BufferGeometry[] = [];
  const dlWoodMat = ctx.materials.darkIronwood ?? ctx.materials.darkWood;
  // 544–547: Chùa Mía (Sùng Nghiêm Tự) main hall, Cửu Phẩm Liên Hoa tower, Tam Quan bell gate & courtyard stone incense altar (shifted cleanly away from house at cx+32, cz-38!)
  const cmX = cx + 28;
  const cmZ = cz - 58;
  const cmY = ctx.getHeight(cmX, cmZ);
  addW3Plinth(w3DlLat, 10.4, 6.8, cmY + 0.55, cmY, cmX, cmZ);
  addBoxPart(w3DlLat, 8.6, 2.75, 4.8, cmX, cmY + 1.92, cmZ - 0.3);
  for (const ox of [-3.4, -1.1, 1.1, 3.4]) {
    addW3GroundedCol(w3DlWood, 0.11, 0.13, cmY + 3.25, cmY + 0.55, 5, cmX + ox, cmZ + 2.55);
  }
  addW3HipRoof(w3DlRoof, w3DlGold, 10.6, 7.2, cmY + 3.25, 1.55, cmX, cmZ);
  // 545: Tháp Cửu Phẩm Liên Hoa 4-tier octagonal pagoda stupa
  const tpCmX = cmX + 8.6;
  const tpCmZ = cmZ + 1.2;
  const tpCmY = ctx.getHeight(tpCmX, tpCmZ);
  addW3Plinth(w3DlBrick, 3.2, 3.2, tpCmY + 0.45, tpCmY, tpCmX, tpCmZ);
  for (let tier = 0; tier < 4; tier++) {
    const r = 1.15 - tier * 0.18;
    const ty = tpCmY + 0.45 + tier * 1.35;
    addCylPart(w3DlBrick, r * 0.9, r, 1.15, 6, tpCmX, ty + 0.58, tpCmZ);
    addConePart(w3DlRoof, r * 1.35, 0.42, 6, tpCmX, ty + 1.25, tpCmZ);
  }
  addConePart(w3DlGold, 0.18, 0.52, 4, tpCmX, tpCmY + 6.05, tpCmZ);
  // 546 & 547: Chùa Mía Tam Quan bell gate & courtyard stone incense altar
  for (const gxOff of [-2.4, -0.9, 0.9, 2.4]) {
    addW3GroundedPost(w3DlLat, 0.42, 0.42, cmY + 2.85, cmY, cmX + gxOff, cmZ + 8.8);
  }
  addW3HipRoof(w3DlRoof, w3DlGold, 6.2, 1.9, cmY + 2.85, 0.95, cmX, cmZ + 8.8);
  addW3GroundedCol(w3DlStone, 0.15, 0.20, cmY + 1.45, cmY, 5, cmX, cmZ + 5.2);
  addBoxPart(w3DlStone, 0.65, 0.45, 0.65, cmX, cmY + 1.62, cmZ + 5.2);
  // 548–551: Mông Phụ well timber canopy, washing apron/bucket, banyan tea-stall awning & chè lam counter
  for (const [ox, oz] of [[-1.35, -1.35], [1.35, -1.35], [-1.35, 1.35], [1.35, 1.35]]) {
    addW3GroundedCol(w3DlWood, 0.09, 0.11, gwY + 2.65, gwY, 5, gwX + ox, gwZ + oz);
  }
  addW3HipRoof(w3DlRoof, w3DlGold, 3.6, 3.6, gwY + 2.65, 0.95, gwX, gwZ);
  addCylPart(w3DlLat, 2.25, 2.35, 0.14, 6, gwX, gwY + 0.07, gwZ);
  addCylPart(w3DlWood, 0.22, 0.18, 0.34, 5, gwX - 1.5, gwY + 0.28, gwZ + 0.8);
  for (const [ox, oz] of [[-1.5, -1.1], [1.5, -1.1], [-1.5, 1.1], [1.5, 1.1]]) {
    addW3GroundedCol(w3DlWood, 0.07, 0.08, teaY + 2.25, teaY, 5, teaX - 2.2 + ox, teaZ + 1.2 + oz);
  }
  addBoxPart(w3DlGold, 3.5, 0.14, 2.6, teaX - 2.2, teaY + 2.32, teaZ + 1.2, 0, 0.14, 0);
  addBoxPart(w3DlWood, 1.5, 0.72, 0.55, teaX + 0.6, teaY + 0.36, teaZ + 1.4);
  for (const jxOff of [-0.45, 0, 0.45]) addCylPart(w3DlUrn, 0.12, 0.14, 0.28, 5, teaX + 0.6 + jxOff, teaY + 0.86, teaZ + 1.4);
  // 552–556: Laterite alley brick drains, wall lamp niches, soy-sauce raised sun-terrace, bamboo jar covers & bottling table
  for (const side of [-1, 1]) {
    addBoxPart(w3DlBrick, 0.55, 0.12, 26.0, cx + side * 6.8, baseY + 0.06, cz + 12.0);
    for (const nz of [cz + 4.0, cz + 18.0]) {
      addBoxPart(w3DlLat, 0.52, 0.68, 0.48, cx + side * 8.2, baseY + 1.25, nz);
      addConePart(w3DlGold, 0.14, 0.24, 4, cx + side * 8.0, baseY + 1.28, nz);
    }
  }
  const ssX = cx - 24;
  const ssZ = cz + 6.5;
  const ssY = ctx.getHeight(ssX, ssZ);
  addW3Plinth(w3DlBrick, 7.2, 4.4, ssY + 0.28, ssY, ssX, ssZ);
  for (let j = 0; j < 10; j++) {
    const jx = cx - 26 + (j % 5) * 1.1;
    const jz = cz + 6 + Math.floor(j / 5) * 1.4;
    addConePart(w3DlGold, 0.28, 0.18, 5, jx, ctx.getHeight(jx, jz) + 0.62, jz);
  }
  addBoxPart(w3DlWood, 1.8, 0.78, 0.85, ssX + 4.8, ssY + 0.39, ssZ);
  addCylPart(w3DlUrn, 0.16, 0.18, 0.32, 5, ssX + 4.5, ssY + 0.94, ssZ);
  // 557–572: Rice-husking mill, weaving shed, Đình flagstone walkway, drum/gong rack, hitching posts, pond duck-coop, harvest drying poles, gate plaque, ox-cart, blacksmith lean-to, tile repair stack, rainwater cistern, bonsai bench, northern dike footpath, fire-watch tower & heritage stele
  addCylPart(w3DlLat, 0.48, 0.52, 0.72, 6, cx - 30, ctx.getHeight(cx - 30, cz - 24) + 0.36, cz - 24);
  const wvX = cx + 38;
  const wvZ = cz - 26;
  const wvY = ctx.getHeight(wvX, wvZ);
  for (const [ox, oz] of [[-1.6, -1.2], [1.6, -1.2], [-1.6, 1.2], [1.6, 1.2]]) {
    addW3GroundedCol(w3DlWood, 0.08, 0.10, wvY + 2.35, wvY, 5, wvX + ox, wvZ + oz);
  }
  addW3HipRoof(w3DlRoof, null, 4.0, 3.2, wvY + 2.35, 0.85, wvX, wvZ);
  addBoxPart(w3DlWood, 1.8, 1.1, 0.95, wvX, wvY + 0.55, wvZ);
  addBoxPart(w3DlStone, 3.2, 0.14, 14.0, dinhX, dinhY + 0.07, dinhZ + 14.0);
  addBoxPart(w3DlWood, 1.8, 1.35, 0.45, dinhX + 5.2, dinhY + 0.68, dinhZ + 7.2);
  addCylPart(w3DlGold, 0.34, 0.34, 0.52, 6, dinhX + 5.2, dinhY + 0.85, dinhZ + 7.2, 0, Math.PI * 0.5);
  for (const side of [-1, 1]) addW3GroundedPost(w3DlLat, 0.36, 0.36, dinhY + 1.35, dinhY, dinhX + side * 4.8, dinhZ + 9.2);
  addBoxPart(w3DlWood, 2.8, 0.65, 2.2, cx + 14, baseY + 0.32, cz + 26);
  for (const pxOff of [-1.4, 1.4]) addW3GroundedPost(w3DlWood, 0.08, 0.08, baseY + 1.85, baseY, cx + 24 + pxOff, cz - 18);
  addBoxPart(w3DlGold, 3.0, 0.24, 0.24, cx + 24, baseY + 1.75, cz - 18);
  addBoxPart(w3DlGold, 2.4, 0.48, 0.14, cx, baseY + 3.45, cz + 36);
  const oxY = ctx.getHeight(cx - 36, cz - 14);
  addBoxPart(w3DlWood, 2.2, 0.65, 1.35, cx - 36, oxY + 0.72, cz - 14);
  addCylPart(w3DlWood, 0.48, 0.48, 0.10, 6, cx - 36, oxY + 0.48, cz - 14.8, 0, Math.PI * 0.5);
  addCylPart(w3DlWood, 0.48, 0.48, 0.10, 6, cx - 36, oxY + 0.48, cz - 13.2, 0, Math.PI * 0.5);
  const bsY = ctx.getHeight(cx - 26, cz + 24);
  addBoxPart(w3DlLat, 1.8, 0.92, 1.4, cx - 26, bsY + 0.46, cz + 24);
  addBoxPart(w3DlRoof, 1.4, 0.65, 0.85, cx + 32, ctx.getHeight(cx + 32, cz - 16) + 0.32, cz - 16);
  addBoxPart(w3DlLat, 1.8, 1.15, 1.8, cx - 32, ctx.getHeight(cx - 32, cz - 30) + 0.58, cz - 30);
  addBoxPart(w3DlLat, 2.2, 0.52, 0.65, cx + 18, ctx.getHeight(cx + 18, cz - 24) + 0.26, cz - 24);
  addBoxPart(w3DlLat, 22.0, 0.24, 2.2, cx + 12, baseY + 0.12, cz - 51);
  const fwX = cx - 50;
  const fwZ = cz - 54;
  const fwY = ctx.getHeight(fwX, fwZ);
  for (const [ox, oz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
    addW3GroundedCol(w3DlWood, 0.08, 0.10, fwY + 4.4, fwY, 5, fwX + ox, fwZ + oz);
  }
  addBoxPart(w3DlWood, 2.6, 0.18, 2.6, fwX, fwY + 3.4, fwZ);
  addW3HipRoof(w3DlRoof, null, 3.0, 3.0, fwY + 4.4, 0.85, fwX, fwZ);
  addBoxPart(w3DlLat, 1.35, 1.75, 0.28, cx + 5.4, baseY + 0.88, cz + 32);

  addWave3Mesh(group, w3DlLat, lateriteMat);
  addWave3Mesh(group, w3DlRoof, ctx.materials.terracottaRoof);
  addWave3Mesh(group, w3DlWood, dlWoodMat);
  addWave3Mesh(group, w3DlBrick, brickMat);
  addWave3Mesh(group, w3DlUrn, urnMat);
  addWave3Mesh(group, w3DlGold, ctx.materials.gold);
  addWave3Mesh(group, w3DlStone, ctx.materials.stone);

  // --- Wave 4 Macro Visual QC & Outer Expansion (945–973): Đền Phùng Hưng Gate, Lăng Ngô Quyền Pillars, Threshing Floor & Outer Hamlet ---
  const w4DlLat: THREE.BufferGeometry[] = [];
  const w4DlRoof: THREE.BufferGeometry[] = [];
  const w4DlWood: THREE.BufferGeometry[] = [];
  const w4DlBrick: THREE.BufferGeometry[] = [];
  const w4DlUrn: THREE.BufferGeometry[] = [];
  const w4DlGold: THREE.BufferGeometry[] = [];
  const w4DlStone: THREE.BufferGeometry[] = [];
  // 945 & 946: Đền Phùng Hưng outer shrine gatehouse & offering altar/stele (cx - 58, cz - 36 — clear of houses & bamboo!)
  const phX = cx - 58;
  const phZ = cz - 36;
  const phY = Math.max(ctx.getHeight(phX, phZ), ctx.getHeight(phX - 2, phZ));
  addW3Plinth(w4DlLat, 6.2, 2.4, phY + 0.35, phY, phX, phZ);
  for (const ox of [-2.4, -0.9, 0.9, 2.4]) addW3GroundedPost(w4DlLat, 0.42, 0.42, phY + 3.0, phY + 0.35, phX + ox, phZ);
  addW3HipRoof(w4DlRoof, w4DlGold, 6.8, 2.2, phY + 3.0, 0.95, phX, phZ);
  addBoxPart(w4DlLat, 1.4, 0.95, 0.85, phX, phY + 0.48, phZ - 4.2);
  addBoxPart(w4DlStone, 0.78, 1.55, 0.24, phX + 2.4, phY + 0.78, phZ - 4.2);
  // 947–951: Lăng Ngô Quyền ceremonial pillars (cx + 58, cz - 36), southern threshing floor, kẹo lạc stall, sugarcane press & drying rack
  const nqDlX = cx + 58;
  const nqDlZ = cz - 36;
  const nqDlY = ctx.getHeight(nqDlX, nqDlZ);
  for (const ox of [-3.6, -1.4, 1.4, 3.6]) {
    addW3GroundedPost(w4DlLat, 0.48, 0.48, nqDlY + 3.6, nqDlY, nqDlX + ox, nqDlZ);
    addConePart(w4DlGold, 0.28, 0.42, 4, nqDlX + ox, nqDlY + 3.82, nqDlZ);
  }
  const tfX = cx - 18;
  const tfZ = cz + 52;
  const tfY = ctx.getHeight(tfX, tfZ);
  addBoxPart(w4DlBrick, 11.2, 0.18, 7.6, tfX, tfY + 0.09, tfZ);
  for (let r = -2; r <= 2; r++) addBoxPart(w4DlGold, 8.6, 0.10, 0.45, tfX, tfY + 0.22, tfZ + r * 1.15);
  const klDlX = cx + 18;
  const klDlZ = cz + 50;
  const klDlY = Math.max(ctx.getHeight(klDlX, klDlZ), ctx.getHeight(klDlX + 2, klDlZ));
  addW3Plinth(w4DlLat, 4.2, 3.0, klDlY + 0.28, klDlY, klDlX, klDlZ);
  for (const [ox, oz] of [[-1.6, -1.1], [1.6, -1.1], [-1.6, 1.1], [1.6, 1.1]]) addW3GroundedCol(w4DlWood, 0.08, 0.10, klDlY + 2.45, klDlY + 0.28, 5, klDlX + ox, klDlZ + oz);
  addW3HipRoof(w4DlRoof, null, 4.8, 3.6, klDlY + 2.45, 0.85, klDlX, klDlZ);
  for (const ox of [-0.4, 0.4]) addCylPart(w4DlWood, 0.24, 0.26, 1.35, 6, cx + 52, ctx.getHeight(cx + 52, cz + 6) + 0.68, cz + 6 + ox);
  addBoxPart(w4DlWood, 3.2, 0.14, 0.14, cx + 52, ctx.getHeight(cx + 52, cz + 6) + 1.38, cz + 6);
  addBoxPart(w4DlWood, 2.2, 1.25, 0.72, cx - 52, ctx.getHeight(cx - 52, cz + 4) + 0.62, cz + 4);
  // 952–961: 4 boundary markers, well yoke, 4 straw haystacks, roadside shrine, winnowing fan, 4 laterite benches, sawhorse stack, jar-washing basin, 3 chicken coops & culvert bridge
  for (const [bx, bz] of [[-58, 42], [58, 42], [-58, -62], [58, -62]]) addW3GroundedPost(w4DlLat, 0.45, 0.45, ctx.getHeight(cx + bx, cz + bz) + 1.25, ctx.getHeight(cx + bx, cz + bz), cx + bx, cz + bz);
  addBoxPart(w4DlStone, 1.4, 0.48, 0.75, cx - 26, tfY + 0.24, cz + 46);
  for (let h = 0; h < 4; h++) {
    const hx = cx - 52;
    const hz = cz + 12 + h * 5.2;
    const hy = ctx.getHeight(hx, hz);
    addCylPart(w4DlGold, 1.05, 1.22, 1.15, 6, hx, hy + 0.58, hz);
    addConePart(w4DlGold, 1.18, 1.25, 6, hx, hy + 1.78, hz);
  }
  addW3GroundedPost(w4DlLat, 0.42, 0.42, tfY + 1.35, tfY, cx + 8, cz + 48);
  addW3HipRoof(w4DlRoof, null, 0.95, 0.95, tfY + 1.35, 0.35, cx + 8, cz + 48);
  addBoxPart(w4DlWood, 1.5, 1.25, 0.85, tfX + 7.2, tfY + 0.62, tfZ);
  for (let b = 0; b < 4; b++) addBoxPart(w4DlLat, 1.9, 0.48, 0.58, cx + (b < 2 ? -10 : 10), tfY + 0.24, cz + 42 + (b % 2) * 5.5);
  addBoxPart(w4DlWood, 3.6, 0.75, 1.1, cx + 52, ctx.getHeight(cx + 52, cz + 18) + 0.38, cz + 18);
  addCylPart(w4DlBrick, 1.35, 1.45, 0.52, 6, cx - 32, ctx.getHeight(cx - 32, cz + 14) + 0.26, cz + 14);
  for (let c = 0; c < 3; c++) addConePart(w4DlGold, 0.42, 0.55, 5, cx + 52 + c * 1.1, ctx.getHeight(cx + 52, cz - 6) + 0.28, cz - 6);
  addBoxPart(w4DlLat, 2.8, 0.28, 1.8, cx + 14.0, tfY + 0.16, cz + 46);
  // 962–973: 6 festival banners (placed along outer courtyard fence clear of main brick road), stone hand-mill, bamboo ladder, hitching post, Chùa Mía belfry, wheelbarrow, betel trellis, coping wall, tea set, southern rest pavilion, foot-mill & heritage monolith
  for (let f = 0; f < 6; f++) addW3GroundedCol(w4DlWood, 0.05, 0.07, tfY + 4.8, tfY, 4, cx + (f < 3 ? -26 + f * 3.5 : 18 + (f - 3) * 3.5), cz + 38);
  addCylPart(w4DlStone, 0.32, 0.34, 0.42, 6, tfX - 6.8, tfY + 0.48, tfZ);
  addBoxPart(w4DlWood, 0.55, 3.4, 0.12, cx - 48, ctx.getHeight(cx - 48, cz - 14) + 1.65, cz - 14, 0, 0, 0.22);
  addW3GroundedPost(w4DlLat, 0.26, 0.26, tfY + 1.15, tfY, tfX - 8.2, tfZ + 3.5);
  const cmBfX = cmX - 9.2;
  const cmBfZ = cmZ + 1.5;
  const cmBfY = ctx.getHeight(cmBfX, cmBfZ);
  for (const [ox, oz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) addW3GroundedCol(w4DlWood, 0.09, 0.11, cmBfY + 2.85, cmBfY, 5, cmBfX + ox, cmBfZ + oz);
  addW3HipRoof(w4DlRoof, w4DlGold, 3.0, 3.0, cmBfY + 2.85, 0.85, cmBfX, cmBfZ);
  addBoxPart(w4DlWood, 1.35, 0.52, 0.72, cx + 48, ctx.getHeight(cx + 48, cz + 24) + 0.38, cz + 24);
  for (const ox of [-1.2, 1.2]) addW3GroundedPost(w4DlWood, 0.07, 0.07, klDlY + 2.1, klDlY, klDlX + 4.8 + ox, klDlZ);
  addBoxPart(w4DlRoof, 6.2, 0.22, 0.52, phX, phY + 1.85, phZ - 7.2);
  addBoxPart(w4DlWood, 1.1, 0.45, 0.65, klDlX, klDlY + 0.52, klDlZ + 2.6);
  // Relocated southern rest pavilion cleanly off the central brick approach road onto the West village green so Cổng Làng Mông Phụ & Đình Mông Phụ stand 100% unobstructed!
  const rpX = cx - 22.0;
  const rpZ = cz + 64;
  const rpY = Math.max(ctx.getHeight(rpX, rpZ), ctx.getHeight(rpX + 2, rpZ));
  addW3Plinth(w4DlLat, 4.8, 3.8, rpY + 0.35, rpY, rpX, rpZ);
  for (const [ox, oz] of [[-1.8, -1.3], [1.8, -1.3], [-1.8, 1.3], [1.8, 1.3]]) addW3GroundedCol(w4DlWood, 0.09, 0.11, rpY + 2.75, rpY + 0.35, 5, rpX + ox, rpZ + oz);
  addW3HipRoof(w4DlRoof, w4DlGold, 5.4, 4.4, rpY + 2.75, 1.05, rpX, rpZ);
  addBoxPart(w4DlWood, 2.2, 0.18, 0.24, tfX + 6.8, tfY + 0.48, tfZ - 3.2, 0, 0, 0.18);
  addBoxPart(w4DlStone, 1.5, 2.25, 0.36, rpX + 7.2, rpY + 1.12, cz + 60);

  addWave3Mesh(group, w4DlLat, lateriteMat);
  addWave3Mesh(group, w4DlRoof, ctx.materials.terracottaRoof);
  addWave3Mesh(group, w4DlWood, dlWoodMat);
  addWave3Mesh(group, w4DlBrick, brickMat);
  addWave3Mesh(group, w4DlUrn, urnMat);
  addWave3Mesh(group, w4DlGold, ctx.materials.gold);
  addWave3Mesh(group, w4DlStone, ctx.materials.stone);

  // --- Wave 5 Macro Visual QC & Heritage Details (1345–1373): Đền Phùng Hưng Belfry, Rice-Husking Shed, Soy-Sauce Terrace & Laterite Crafts ---
  const w5DlLat: THREE.BufferGeometry[] = [];
  const w5DlRoof: THREE.BufferGeometry[] = [];
  const w5DlWood: THREE.BufferGeometry[] = [];
  const w5DlBrick: THREE.BufferGeometry[] = [];
  const w5DlUrn: THREE.BufferGeometry[] = [];
  const w5DlGold: THREE.BufferGeometry[] = [];
  const w5DlStone: THREE.BufferGeometry[] = [];
  // 1345 & 1346: Đền Phùng Hưng courtyard bell-shelter & Lăng Ngô Quyền stone altar/screen
  const phBfX = phX - 6.8;
  const phBfZ = phZ - 2.0;
  const phBfY = Math.max(ctx.getHeight(phBfX, phBfZ), ctx.getHeight(phBfX - 2, phBfZ));
  addW3Plinth(w5DlLat, 3.6, 3.6, phBfY + 0.32, phBfY, phBfX, phBfZ);
  for (const [ox, oz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) addW3GroundedCol(w5DlWood, 0.09, 0.11, phBfY + 2.75, phBfY + 0.32, 5, phBfX + ox, phBfZ + oz);
  addW3HipRoof(w5DlRoof, w5DlGold, 4.4, 4.4, phBfY + 2.75, 0.95, phBfX, phBfZ);
  addBoxPart(w5DlLat, 4.2, 1.95, 0.42, nqDlX, nqDlY + 0.98, nqDlZ - 4.8);
  addBoxPart(w5DlStone, 1.45, 0.88, 0.82, nqDlX, nqDlY + 0.44, nqDlZ - 2.4);
  // 1347–1350: Laterite village well-house, rice-husking shed (cx - 32, cz + 60), laterite brick-cutting yard & soy-sauce fermentation terrace
  const whX = cx - 60;
  const whZ = cz + 22;
  const whY = ctx.getHeight(whX, whZ);
  addCylPart(w5DlLat, 1.05, 1.15, 0.82, 6, whX, whY + 0.41, whZ);
  for (const s of [-1, 1]) addW3GroundedPost(w5DlWood, 0.10, 0.10, whY + 2.15, whY, whX + s * 0.95, whZ);
  addBoxPart(w5DlWood, 2.2, 0.12, 0.12, whX, whY + 1.95, whZ);
  const hsX = cx - 32;
  const hsZ = cz + 60;
  const hsY = Math.max(ctx.getHeight(hsX, hsZ), ctx.getHeight(hsX - 2, hsZ));
  addW3Plinth(w5DlLat, 5.2, 4.0, hsY + 0.28, hsY, hsX, hsZ);
  for (const [ox, oz] of [[-2.0, -1.5], [2.0, -1.5], [-2.0, 1.5], [2.0, 1.5]]) addW3GroundedCol(w5DlWood, 0.09, 0.11, hsY + 2.65, hsY + 0.28, 5, hsX + ox, hsZ + oz);
  addW3HipRoof(w5DlRoof, null, 6.0, 4.6, hsY + 2.65, 1.05, hsX, hsZ);
  for (let b = 0; b < 4; b++) addBoxPart(w5DlLat, 1.15, 0.55, 0.72, cx + 56, ctx.getHeight(cx + 56, cz + 14 + b * 1.4) + 0.28, cz + 14 + b * 1.4);
  const ssW5X = cx + 32;
  const ssW5Z = cz + 56;
  const ssW5Y = ctx.getHeight(ssW5X, ssW5Z);
  addBoxPart(w5DlBrick, 6.4, 0.22, 4.2, ssW5X, ssW5Y + 0.11, ssW5Z);
  for (let j = 0; j < 8; j++) addCylPart(w5DlUrn, 0.28, 0.22, 0.68, 5, ssW5X - 2.1 + (j % 4) * 1.4, ssW5Y + 0.56, ssW5Z - 0.9 + Math.floor(j / 4) * 1.8);
  // 1351–1361: Notice-board shelter, ox-yoke harrow, brick drainage channel, 4 hitching bollards, Chùa Mía lanterns, fish-drying rack, ceramic water cooler, Miếu Thổ Địa, rice bushel, rain trough & basket weaver bench
  addW3GroundedPost(w5DlWood, 0.10, 0.10, rpY + 2.15, rpY, rpX - 5.2, rpZ);
  addBoxPart(w5DlWood, 1.85, 1.05, 0.16, rpX - 5.2, rpY + 1.48, rpZ);
  addW3HipRoof(w5DlRoof, null, 2.2, 1.0, rpY + 2.15, 0.42, rpX - 5.2, rpZ);
  addBoxPart(w5DlWood, 1.65, 0.95, 0.22, cx - 48, ctx.getHeight(cx - 48, cz + 36) + 0.48, cz + 36, 0.25);
  addBoxPart(w5DlBrick, 11.6, 0.16, 0.65, tfX, tfY + 0.08, tfZ + 4.4);
  for (let hb = 0; hb < 4; hb++) addW3GroundedPost(w5DlLat, 0.32, 0.32, rpY + 1.05, rpY, cx - 12 + hb * 8, cz + 58);
  for (const s of [-1, 1]) addW3GroundedPost(w5DlStone, 0.34, 0.34, cmBfY + 1.55, cmBfY, cmBfX + s * 3.2, cmBfZ + 2.6);
  addBoxPart(w5DlWood, 2.2, 1.15, 0.65, whX, whY + 0.58, whZ + 4.2);
  addCylPart(w5DlUrn, 0.28, 0.22, 0.62, 5, klDlX - 3.6, klDlY + 0.42, klDlZ + 1.4);
  const tdY = ctx.getHeight(cx + 56, cz + 32);
  addW3Plinth(w5DlLat, 1.25, 1.25, tdY + 1.25, tdY, cx + 56, cz + 32);
  addW3HipRoof(w5DlRoof, null, 1.65, 1.65, tdY + 1.25, 0.45, cx + 56, cz + 32);
  addBoxPart(w5DlWood, 0.78, 0.65, 0.78, tfX - 4.5, tfY + 0.32, tfZ + 3.2);
  addBoxPart(w5DlStone, 1.25, 0.45, 0.78, hsX + 3.6, hsY + 0.22, hsZ - 2.2);
  addBoxPart(w5DlWood, 1.85, 0.68, 0.85, cx + 56, ctx.getHeight(cx + 56, cz + 24) + 0.34, cz + 24);
  // 1362–1373: West laterite archway, buffalo-bell post, Chùa Mía censer, corn-drying A-frame, laterite steps, roof-finial bench, 2 bamboo flagpoles, Sơn Tây milepost, 3 cassava mats, 4 oil-lamp niches, village drum & outer welcome stele
  for (const s of [-1, 1]) addW3GroundedPost(w5DlLat, 0.58, 0.58, whY + 3.1, whY, cx - 60, cz + 32 + s * 2.2);
  addBoxPart(w5DlRoof, 0.95, 0.32, 5.4, cx - 60, whY + 3.22, cz + 32);
  addW3GroundedPost(w5DlWood, 0.12, 0.12, tfY + 1.65, tfY, cx - 56, cz + 26);
  addBoxPart(w5DlStone, 0.95, 0.85, 0.95, cmBfX, cmBfY + 0.42, cmBfZ + 3.6);
  addBoxPart(w5DlWood, 2.2, 1.45, 0.45, hsX - 4.2, hsY + 0.72, hsZ);
  addBoxPart(w5DlGold, 1.85, 0.75, 0.22, hsX - 4.2, hsY + 1.02, hsZ);
  addBoxPart(w5DlLat, 4.8, 0.45, 2.2, rpX, rpY + 0.22, rpZ + 3.8);
  addBoxPart(w5DlWood, 1.95, 0.68, 0.85, cx + 56, ctx.getHeight(cx + 56, cz + 4) + 0.34, cz + 4);
  for (const s of [-1, 1]) {
    addW3GroundedCol(w5DlWood, 0.06, 0.08, rpY + 5.6, rpY, 5, rpX + s * 6.5, rpZ + 4.5);
    addConePart(w5DlGold, 0.20, 0.32, 4, rpX + s * 6.5, rpY + 5.75, rpZ + 4.5);
  }
  addW3GroundedPost(w5DlStone, 0.38, 0.38, rpY + 1.45, rpY, cx - 14, cz + 68);
  for (let cm = 0; cm < 3; cm++) addCylPart(w5DlGold, 0.68, 0.68, 0.08, 6, tfX - 2.4 + cm * 2.4, tfY + 0.24, tfZ - 4.8);
  for (let ln = 0; ln < 4; ln++) addW3GroundedPost(w5DlLat, 0.34, 0.34, rpY + 1.15, rpY, cx - 15 + ln * 10, cz + 62);
  addBoxPart(w5DlWood, 1.15, 0.82, 0.78, rpX + 5.2, rpY + 0.41, rpZ);
  addCylPart(w5DlUrn, 0.36, 0.36, 0.58, 6, rpX + 5.2, rpY + 0.98, rpZ, 0, Math.PI * 0.5);
  addBoxPart(w5DlStone, 1.55, 2.35, 0.38, rpX + 5.8, rpY + 1.18, cz + 72);
  addBoxPart(w5DlGold, 1.05, 1.55, 0.42, rpX + 5.8, rpY + 1.28, cz + 72);

  addWave3Mesh(group, w5DlLat, lateriteMat);
  addWave3Mesh(group, w5DlRoof, ctx.materials.terracottaRoof);
  addWave3Mesh(group, w5DlWood, dlWoodMat);
  addWave3Mesh(group, w5DlBrick, brickMat);
  addWave3Mesh(group, w5DlUrn, urnMat);
  addWave3Mesh(group, w5DlGold, ctx.materials.gold);
  addWave3Mesh(group, w5DlStone, ctx.materials.stone);

  group.add(
    new THREE.Mesh(mergeNormalized(trunkParts), uplitBarkMat),
    new THREE.Mesh(mergeNormalized(stepParts), ctx.materials.stone),
    leafInst,
    new THREE.Mesh(applyWorldBoxUV(mergeNormalized(latParts), 2.4), lateriteMat),
    new THREE.Mesh(applyWorldBoxUV(mergeNormalized(plasterParts), 2.4), plasterMat),
    new THREE.Mesh(mergeNormalized(roofParts), ctx.materials.terracottaRoof),
    new THREE.Mesh(mergeNormalized(woodParts), ctx.materials.darkIronwood ?? ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(winParts), warmDoorMat),
    new THREE.Mesh(applyWorldBoxUV(mergeNormalized(brickParts), 2.0), brickMat),
    new THREE.Mesh(mergeNormalized(urnParts), urnMat),
    new THREE.Mesh(mergeNormalized(goldParts), ctx.materials.gold),
    ffInst
  );
  ctx.scene.add(group);
  return { group, warmDoorMat };
}


export function buildLongVanLacquerValleyMacro(
  ctx: VietnamBuilderContext,
  animList: Array<{ uTime: { value: number } }>
): THREE.Group {
  const cx = 820;
  const cz = -80;
  ctx.exclusionCircles.push({ x: cx, z: cz, r: 145 });
  const group = new THREE.Group();
  group.name = 'LongVanLacquerValleyMacro';
  const baseY = ctx.getHeight(cx, cz);

  // 1. Monumental 35m Seamless Sculpted Coiling Vietnamese Dragon (smooth tapered parallel-transport body,
  //    continuous integrated dorsal ridge, sculpted lofted head, antlers, whiskers, cloud mane & 4 curved clawed legs!)
  const dragonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(cx - 22, baseY + 1.2, cz - 12),
    new THREE.Vector3(cx - 11, baseY + 7.4, cz - 21),
    new THREE.Vector3(cx + 10, baseY + 13.8, cz - 15),
    new THREE.Vector3(cx - 8, baseY + 21.4, cz - 25),
    new THREE.Vector3(cx + 5, baseY + 28.6, cz - 29),
    new THREE.Vector3(cx, baseY + 34.4, cz - 23.2),
    new THREE.Vector3(cx, baseY + 34.8, cz - 21.6)
  ]);
  const sculptedDragon = createSmoothDragonParts(dragonCurve, {
    baseRadius: 1.72,
    tubularSegments: 64,
    radialSegments: 10,
    headAt: 'end',
    includeLegs: true,
    dorsalCrestHeight: 0.48,
    crestWaveCount: 22
  });
  const dragonParts: THREE.BufferGeometry[] = [...sculptedDragon.bodyParts];
  const maneParts: THREE.BufferGeometry[] = [...sculptedDragon.maneParts];
  const goldAccentParts: THREE.BufferGeometry[] = [...sculptedDragon.accentParts];

  // Glowing Amber Dragon Eyes + Radiant Flaming Pearl (*Châu Lửa*) in front of jaws
  const pearlGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffe07a',
    emissive: new THREE.Color('#ff8c1a'),
    emissiveIntensity: 2.2,
    roughness: 0.18
  });
  ctx.extraMaterials.push(pearlGlowMat);
  const eyeAndPearlParts: THREE.BufferGeometry[] = [];
  for (const ep of sculptedDragon.eyePositions) {
    const eye = new THREE.SphereGeometry(0.42, 10, 8);
    eye.translate(ep.x, ep.y, ep.z);
    eyeAndPearlParts.push(eye);
  }
  const headY = baseY + 34.8;
  const headZ = cz - 21.6;
  const pearlX = cx;
  const pearlY = headY - 0.55;
  const pearlZ = headZ + 7.2;
  const pearlSphere = new THREE.SphereGeometry(1.55, 16, 12);
  pearlSphere.translate(pearlX, pearlY, pearlZ);
  eyeAndPearlParts.push(pearlSphere);
  // Swirling golden flame rings around the Flaming Pearl
  for (let fr = 0; fr < 2; fr++) {
    const ring = new THREE.TorusGeometry(2.25 + fr * 0.48, 0.14, 7, 24);
    ring.rotateX(fr === 0 ? 0.55 : -0.65);
    ring.rotateY(fr === 0 ? 0.42 : -0.42);
    ring.translate(pearlX, pearlY, pearlZ);
    goldAccentParts.push(ring);
  }
  for (let fl = 0; fl < 8; fl++) {
    const a = (fl / 8) * Math.PI * 2;
    const tongue = new THREE.ConeGeometry(0.24, 1.35, 5);
    tongue.rotateZ(a - Math.PI * 0.5);
    tongue.translate(pearlX + Math.cos(a) * 2.15, pearlY + Math.sin(a) * 2.15, pearlZ);
    goldAccentParts.push(tongue);
  }

  // Reflecting Lacquer Mirror Pool (*Hồ Sơn Mài Phản Chiếu*) & Low Curved Viewing Bridge (SEPARATED from dragonParts!)
  const mirrorPoolMat = new THREE.MeshPhysicalMaterial({
    color: '#1b080a',
    roughness: 0.05,
    metalness: 0.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04
  });
  ctx.extraMaterials.push(mirrorPoolMat);
  const mirrorPoolGeo = new THREE.CircleGeometry(28.0, 36);
  mirrorPoolGeo.scale(1.22, 0.74, 1.0);
  mirrorPoolGeo.rotateX(-Math.PI * 0.5);
  const mirrorPool = new THREE.Mesh(mirrorPoolGeo, mirrorPoolMat);
  mirrorPool.position.set(cx, baseY + 0.09, cz - 14);
  group.add(mirrorPool);
  // Gilded lacquer pool rim & foreground viewing bridge with proper dark-ironwood & crimson-lacquer decking
  const bridgeDeckParts: THREE.BufferGeometry[] = [];
  const bridgeTrimParts: THREE.BufferGeometry[] = [];
  const poolRim = new THREE.TorusGeometry(28.2, 0.38, 8, 48);
  poolRim.rotateX(Math.PI * 0.5);
  poolRim.scale(1.22, 1.0, 0.74);
  poolRim.translate(cx, baseY + 0.18, cz - 14);
  goldAccentParts.push(poolRim);
  for (let seg = 0; seg < 10; seg++) {
    const t0 = seg / 10;
    const t1 = (seg + 1) / 10;
    const bx0 = cx - 22 + t0 * 44;
    const bx1 = cx - 22 + t1 * 44;
    const by0 = baseY + 0.35 + Math.sin(t0 * Math.PI) * 1.65;
    const by1 = baseY + 0.35 + Math.sin(t1 * Math.PI) * 1.65;
    const bym = (by0 + by1) * 0.5;
    const segL = Math.hypot(bx1 - bx0, by1 - by0) + 0.12;
    const tiltZ = Math.atan2(by1 - by0, bx1 - bx0);
    // FIX R38: Dedicated dark-ironwood deck & crimson lacquer edge fascia — NO dragon-scale shader on bridge!
    addBoxPart(bridgeDeckParts, segL, 0.28, 3.2, (bx0 + bx1) * 0.5, bym, cz + 6.5, 0, 0, tiltZ);
    for (const sz of [-1.66, 1.66]) {
      addBoxPart(bridgeTrimParts, segL, 0.32, 0.18, (bx0 + bx1) * 0.5, bym, cz + 6.5 + sz, 0, 0, tiltZ);
      goldAccentParts.push(...createPiercedBalustradeParts(bx0, cz + 6.5 + sz * 0.94, bx1, cz + 6.5 + sz * 0.94, bym + 0.14, 0.85, 'gold_pipe'));
    }
  }
  // 4 Carved Golden Dragon-Cloud Bridge End Finials + 2 Lacquer Incense Burner Pedestals + 6 Floating Golden Lotus Offerings on Mirror Pool
  for (const endX of [cx - 22, cx + 22]) {
    for (const sz of [-1.66, 1.66]) {
      addBoxPart(bridgeTrimParts, 0.55, 1.18, 0.55, endX, baseY + 0.65, cz + 6.5 + sz);
      goldAccentParts.push(
        new THREE.SphereGeometry(0.22, 7, 5).translate(endX, baseY + 1.38, cz + 6.5 + sz),
        new THREE.TorusGeometry(0.28, 0.055, 5, 10).translate(endX, baseY + 1.38, cz + 6.5 + sz)
      );
    }
    addCylPart(bridgeTrimParts, 0.48, 0.58, 1.15, 8, endX + (endX < cx ? -2.4 : 2.4), baseY + 0.58, cz + 6.5);
    goldAccentParts.push(
      new THREE.CylinderGeometry(0.36, 0.28, 0.38, 8).translate(endX + (endX < cx ? -2.4 : 2.4), baseY + 1.32, cz + 6.5)
    );
  }
  for (let fl = 0; fl < 6; fl++) {
    const la = (fl / 6) * Math.PI * 2 + 0.35;
    const lx = cx + Math.cos(la) * 14.5;
    const lz = cz - 14 + Math.sin(la) * 9.5;
    goldAccentParts.push(
      new THREE.CylinderGeometry(0.45, 0.22, 0.14, 7).translate(lx, baseY + 0.16, lz),
      new THREE.SphereGeometry(0.16, 6, 4).translate(lx, baseY + 0.26, lz)
    );
  }

  // Upgraded Sơn Mài Dragon Shader: UV-mapped overlapping scalloped scales + segmented cyan-gold ventral belly plates
  const dragonMat = new THREE.MeshPhysicalMaterial({
    color: '#c8102e',
    roughness: 0.24,
    clearcoat: 0.85,
    clearcoatRoughness: 0.15
  });
  dragonMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDUv;\nvarying vec3 vDNorm;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vDUv = uv;
         vDNorm = normalize(normal);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vDUv;\nvarying vec3 vDNorm;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         // UV-mapped overlapping scalloped dragon scales along body
         float row = floor(vDUv.x * 46.0);
         vec2 scUv = vec2(fract(vDUv.x * 46.0), fract(vDUv.y * 14.0 + mod(row, 2.0) * 0.5));
         float dSc = length((scUv - vec2(0.5, 0.35)) * vec2(1.0, 1.28));
         float scaleRim = smoothstep(0.42, 0.54, dSc) * (1.0 - smoothstep(0.54, 0.62, dSc));
         float scaleShade = mix(0.74, 1.08, 1.0 - clamp(dSc * 1.4, 0.0, 1.0));
         // Segmented ROYAL COBALT BLUE ventral belly plates with pale ivory-blue cross ribs (ref 07 — HV04-1!)
         float bellyMask = 1.0 - smoothstep(-0.58, -0.18, vDNorm.y);
         float bellyRib = smoothstep(0.76, 0.92, abs(sin(vDUv.x * 46.0 * 3.14159)));
         vec3 bellyCol = mix(vec3(0.13, 0.27, 0.71), vec3(0.75, 0.85, 0.98), bellyRib * 0.78);
         vec3 scaledCol = mix(diffuseColor.rgb * scaleShade, vec3(0.92, 0.72, 0.26), scaleRim * 0.85);
         diffuseColor.rgb = mix(scaledCol, bellyCol, bellyMask * 0.85);`
      );
  };
  ctx.extraMaterials.push(dragonMat);

  // FIX HV04-5: Unified sacred Long Vân golden aureole — 3 concentric rings linked by 16 radiating sun-rays & 8 cloud-scroll bridges (ref 07!)
  const haloParts: THREE.BufferGeometry[] = [...goldAccentParts];
  const haloCy = baseY + 24.0;
  const haloCz = cz - 42;
  for (const r of [14.0, 11.2, 8.6]) {
    const ring = new THREE.TorusGeometry(r, 0.35, 7, 42);
    ring.translate(cx, haloCy, haloCz);
    haloParts.push(ring);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const ray = new THREE.BoxGeometry(0.18, 6.2, 0.18);
    ray.rotateZ(a - Math.PI * 0.5);
    ray.translate(cx + Math.cos(a) * 11.3, haloCy + Math.sin(a) * 11.3, haloCz);
    haloParts.push(ray);
    if (i % 2 === 0) {
      const cloudFiligree = new THREE.TorusGeometry(1.15, 0.16, 5, 10, Math.PI);
      cloudFiligree.rotateZ(a - Math.PI * 0.5);
      cloudFiligree.translate(cx + Math.cos(a) * 14.3, haloCy + Math.sin(a) * 14.3, haloCz);
      haloParts.push(cloudFiligree);
    }
  }
  group.add(
    new THREE.Mesh(mergeNormalized(dragonParts), dragonMat),
    new THREE.Mesh(mergeNormalized(bridgeDeckParts), ctx.materials.darkIronwood ?? ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(bridgeTrimParts), ctx.materials.crimsonLacquer),
    new THREE.Mesh(mergeNormalized(maneParts), ctx.materials.whitePlaster),
    new THREE.Mesh(mergeNormalized(haloParts), ctx.materials.gold),
    new THREE.Mesh(mergeNormalized(eyeAndPearlParts), pearlGlowMat)
  );

  // 2. FIX HV04-3 + HV04-4: 18 Tall Sharp Multi-Peak Sơn Mài Lacquer Karst Peaks & Organic Multi-Puff Emerald Jade Cloud Clusters!
  const peakParts: THREE.BufferGeometry[] = [];
  const jadeParts: THREE.BufferGeometry[] = [];
  const lvRand = mulberry32(40477);
  for (let i = 0; i < 18; i++) {
    const a = -Math.PI * 0.92 + (i / 17) * Math.PI * 0.84;
    const dist = 44 + (i % 3) * 30;
    const px = cx + Math.cos(a) * dist * 1.35;
    const pz = cz - 16 + Math.sin(a) * dist * 0.85;
    const h = 16.5 + (i % 4) * 6.5;
    const py = ctx.getHeight(px, pz);
    // Sharp tapered primary karst spire + lower shoulder crag (lacquer painting mountain silhouette)
    const spire = createSculptedRockGeometry(7700 + i, 4.6 + (i % 3) * 1.6, h * 0.68, 4.4, 2);
    const spPos = spire.attributes.position;
    for (let vi = 0; vi < spPos.count; vi++) {
      const sy = spPos.getY(vi);
      const tH = clamp01((sy + h * 0.68) / (h * 1.36));
      const pinch = Math.pow(1.0 - tH * 0.72, 0.85);
      spPos.setX(vi, spPos.getX(vi) * pinch);
      spPos.setZ(vi, spPos.getZ(vi) * pinch);
    }
    spire.computeVertexNormals();
    spire.translate(px, py + h * 0.42, pz);
    peakParts.push(spire);
    // Flanking secondary shoulder peak
    const sh = h * 0.56;
    const subPeak = createSculptedRockGeometry(7750 + i, 3.6, sh * 0.6, 3.4, 2);
    subPeak.translate(px + (i % 2 === 0 ? 4.8 : -4.8), py + sh * 0.36, pz + 2.4);
    peakParts.push(subPeak);
  }
  // Round 54 Upgrade: Flanking celadon-jade lacquer cloud scrolls framing left & right of the dragon sightline
  // (clears central avenue |jx - cx| < 22 so clouds frame the monument instead of blocking it like cyan UFO discs!)
  for (let i = 0; i < 18; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const lane = Math.floor(i / 2);
    const jx = cx + side * (26 + (lane % 4) * 16 + lvRand() * 8);
    const jz = cz - 48 + lane * 8.5 + (lvRand() - 0.5) * 6;
    const jy = baseY + 2.2 + lvRand() * 3.8;
    const mainR = 2.0 + lvRand() * 1.4;
    for (const [ox, oy, oz, sc] of [
      [0, 0, 0, 1.0],
      [mainR * 1.05, -0.3, 0.35, 0.68],
      [-mainR * 0.95, -0.22, -0.30, 0.72]
    ] as const) {
      const puff = new THREE.SphereGeometry(mainR * sc, 7, 5);
      puff.scale(1.65, 0.52, 1.05);
      puff.translate(jx + ox, jy + oy, jz + oz);
      jadeParts.push(puff);
    }
  }
  const lacquerPeakMat = new THREE.MeshPhysicalMaterial({
    color: '#a4221b',
    roughness: 0.20,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14
  });
  // FIX Bug B17: World-space vWorldPos.y + triplanar contour lines so gold lacquer contours stay locked on peaks!
  lacquerPeakMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNorm;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNorm;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec3 wBlend = abs(normalize(vWorldNorm));
         wBlend = pow(wBlend, vec3(3.0));
         wBlend /= max(wBlend.x + wBlend.y + wBlend.z, 0.0001);
         float strataWave = sin(vWorldPos.x * 0.16 + vWorldPos.z * 0.14) * 0.55;
         float bandY = fract((vWorldPos.y + strataWave) * 0.30);
         float bandTri = fract(vWorldPos.x * 0.11 + vWorldPos.z * 0.11 + vWorldPos.y * 0.24);
         float lineY = 1.0 - smoothstep(0.025, 0.075, abs(bandY - 0.5));
         float lineTri = 1.0 - smoothstep(0.020, 0.065, abs(bandTri - 0.5));
         float goldLine = clamp(lineY * (0.80 + 0.20 * wBlend.y) + lineTri * 0.35 * (1.0 - wBlend.y), 0.0, 1.0);
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.72, 0.24), goldLine * 0.92);`
      );
  };
  const jadeMat = new THREE.MeshStandardMaterial({
    color: '#2c6b54',
    emissive: new THREE.Color('#14382c'),
    emissiveIntensity: 0.14,
    roughness: 0.54,
    transparent: true,
    opacity: 0.78
  });
  ctx.extraMaterials.push(lacquerPeakMat, jadeMat);

  // 3. 48 Floating Kinh Bắc Nón Quai Thao Lantern Hats — FLAT drum crown, 16 glowing radial bamboo ribs & flowing 3.2m crimson silk ribbons (ref 07 — HV04-2!)
  const hatParts: THREE.BufferGeometry[] = [];
  const hatTop = new THREE.CylinderGeometry(0.84, 0.88, 0.10, 7);
  const hatFlatCrown = new THREE.CylinderGeometry(0.32, 0.34, 0.06, 6);
  hatFlatCrown.translate(0, 0.08, 0);
  const hatRim = new THREE.CylinderGeometry(0.88, 0.84, 0.20, 7, 1, true);
  hatRim.translate(0, -0.10, 0);
  hatParts.push(
    paintGeometryVertexColor(hatTop, '#f2d99b'),
    paintGeometryVertexColor(hatFlatCrown, '#e8c474'),
    paintGeometryVertexColor(hatRim, '#d9b568')
  );
  // 16 glowing radial bamboo ribs beneath brim (8 full-diameter spokes)
  for (let rb = 0; rb < 8; rb++) {
    const a = (rb / 8) * Math.PI;
    const rib = new THREE.BoxGeometry(0.026, 0.022, 1.72);
    rib.rotateY(a);
    rib.translate(0, -0.06, 0);
    hatParts.push(paintGeometryVertexColor(rib, '#f7d88a'));
  }
  // Curved red silk chin-sling + long 3.2m flowing twin crimson silk ribbons (*quai thao dải lụa đỏ*)
  const slingLoop = new THREE.TorusGeometry(0.52, 0.036, 3, 7, Math.PI);
  slingLoop.rotateZ(Math.PI);
  slingLoop.translate(0, -0.10, 0);
  hatParts.push(paintGeometryVertexColor(slingLoop, '#e01828'));
  for (const side of [-1, 1]) {
    const ribCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.50, -0.12, 0),
      new THREE.Vector3(side * 0.64, -0.95, 0.18),
      new THREE.Vector3(side * 0.40, -2.05, -0.16),
      new THREE.Vector3(side * 0.56, -3.20, 0.14)
    ]);
    const ribTube = new THREE.TubeGeometry(ribCurve, 5, 0.056, 3, false);
    ribTube.scale(1.0, 1.0, 0.28);
    hatParts.push(paintGeometryVertexColor(ribTube, '#e01828'));
    const knot = new THREE.SphereGeometry(0.08, 4, 3);
    knot.translate(side * 0.50, -0.12, 0);
    hatParts.push(paintGeometryVertexColor(knot, '#f0b840'));
  }
  const hatGeo = mergeNormalized(hatParts);
  const nonTime = { uTime: { value: 0 } };
  animList.push(nonTime);
  const nonMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    normalMap: ctx.pbr.bambooWeave?.normalMap ?? ctx.pbr.timber.normalMap,
    emissive: new THREE.Color('#ffe0a0'),
    emissiveIntensity: 0.22,
    side: THREE.DoubleSide
  });
  nonMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = nonTime.uTime;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vec3 np = vec3(0.0);
       #ifdef USE_INSTANCING
       np = vec3(instanceMatrix[3].xyz);
       #endif
       transformed.y += sin(uTime * 0.85 + np.x * 0.15 + np.z * 0.15) * 1.25;`
    );
  };
  ctx.extraMaterials.push(nonMat);
  const nonInst = new THREE.InstancedMesh(hatGeo, nonMat, 48);
  const rand = mulberry32(77077);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const rad = 28 + rand() * 88;
    setInstanceMatrix(nonInst, i, cx + Math.cos(a) * rad, baseY + 6.5 + rand() * 11.5, cz + Math.sin(a) * rad, 0.24, a, 0.14, 1.75, 1.75, 1.75);
  }
  nonInst.instanceMatrix.needsUpdate = true;

  // --- 200-Item Macro Visual QC & Expansion (089–102): Thung Lũng Sơn Mài Long Vân ---
  const lvExpCrimson: THREE.BufferGeometry[] = [];
  const lvExpGold: THREE.BufferGeometry[] = [];
  const lvExpWood: THREE.BufferGeometry[] = [];
  const lvExpStone: THREE.BufferGeometry[] = [];
  const lvExpJade: THREE.BufferGeometry[] = [];
  const lvExpOrb: THREE.BufferGeometry[] = [];

  // 089 & 100: 4 Monumental Bình Phong Sơn Mài curved folding screens with golden cloud-scroll finials
  for (const [sx, sz, sry] of [[cx - 28, cz - 4, 0.45], [cx + 28, cz - 4, -0.45], [cx - 32, cz - 24, 0.72], [cx + 32, cz - 24, -0.72]] as Array<[number, number, number]>) {
    const sy = ctx.getHeight(sx, sz);
    addBoxPart(lvExpStone, 7.6, 0.65, 1.45, sx, sy + 0.32, sz, sry);
    addBoxPart(lvExpCrimson, 6.8, 5.4, 0.32, sx, sy + 3.35, sz, sry);
    addBoxPart(lvExpGold, 7.2, 0.26, 0.42, sx, sy + 6.12, sz, sry);
    addCylPart(lvExpGold, 0.85, 0.85, 0.38, 12, sx, sy + 3.35, sz, Math.PI * 0.5, 0);
  }
  // 090 & 096 & 099: Lầu Thưởng Trà Sơn Mài open-air pavilion, nameplate stele & bonsai planters
  const teaPavZ = cz + 22;
  const teaPavY = ctx.getHeight(cx, teaPavZ);
  addBoxPart(lvExpStone, 10.4, 0.55, 7.4, cx, teaPavY + 0.28, teaPavZ);
  for (const [pxOff, pzOff] of [[-4.2, -2.8], [4.2, -2.8], [-4.2, 2.8], [4.2, 2.8]]) {
    addCylPart(lvExpCrimson, 0.20, 0.24, 4.2, 7, cx + pxOff, teaPavY + 2.6, teaPavZ + pzOff);
  }
  const lvPavRoof = createVietnameseCurvedRoofGeometry(12.2, 9.2, 6.4, 2.2, 2.2, 0.65);
  lvPavRoof.translate(cx, teaPavY + 4.7, teaPavZ);
  lvExpCrimson.push(lvPavRoof);
  addBoxPart(lvExpGold, 4.2, 1.6, 0.32, cx - 14.0, teaPavY + 1.1, teaPavZ + 2.0);
  for (const [bx, bz] of [[-12, 14], [12, 14], [-18, 18], [18, 18]] as Array<[number, number]>) {
    addBoxPart(lvExpCrimson, 1.4, 0.65, 1.4, cx + bx, baseY + 0.32, cz + bz);
    lvExpJade.push(new THREE.ConeGeometry(0.95, 1.85, 7).translate(cx + bx, baseY + 1.55, cz + bz));
  }
  // 091: 2 Golden Hạc Cưỡi Rùa cranes on tortoises flanking bridge ends
  for (const side of [-1, 1]) {
    const cxCrane = cx + side * 23.8;
    addCylPart(lvExpGold, 0.65, 0.78, 0.45, 8, cxCrane, baseY + 0.22, cz + 9.2);
    addCylPart(lvExpGold, 0.08, 0.14, 2.1, 6, cxCrane, baseY + 1.45, cz + 9.2);
    lvExpGold.push(new THREE.SphereGeometry(0.24, 6, 5).translate(cxCrane, baseY + 2.55, cz + 9.2));
  }
  // 092, 093, 095, 102: Terraced crimson retaining walls, mother-of-pearl stepping stones & pedestal lanterns
  for (let i = 0; i < 12; i++) {
    const a = (i / 11) * Math.PI - Math.PI;
    const rx = cx + Math.cos(a) * 42.0;
    const rz = cz - 14 + Math.sin(a) * 28.0;
    addBoxPart(lvExpCrimson, 11.5, 1.45, 0.85, rx, baseY + 0.72, rz, -a + Math.PI * 0.5);
  }
  for (let st = 0; st < 8; st++) {
    addCylPart(lvExpJade, 0.68, 0.72, 0.14, 8, cx + (st % 2 === 0 ? -0.8 : 0.8), baseY + 0.08, cz + 11.5 + st * 1.35);
    const lx = cx - 18 + st * 5.2;
    addCylPart(lvExpCrimson, 0.16, 0.20, 2.2, 6, lx, baseY + 1.1, cz + 12.2);
    lvExpOrb.push(createLanternCoreGeometry(0.22, 0.36).translate(lx, baseY + 2.38, cz + 12.2));
  }
  // 094, 097, 101: 12 Golden-lacquered bamboo clusters, extra lotus pads & rear cascade plinth
  for (let bm = 0; bm < 12; bm++) {
    const ba = (bm / 12) * Math.PI * 2;
    const bx = cx + Math.cos(ba) * 48.0;
    const bz = cz - 10 + Math.sin(ba) * 34.0;
    const by = ctx.getHeight(bx, bz);
    for (let k = 0; k < 3; k++) {
      addCylPart(lvExpGold, 0.06, 0.08, 5.4, 5, bx + (k - 1) * 0.45, by + 2.7, bz);
    }
  }
  addBoxPart(lvExpStone, 18.0, 4.5, 4.2, cx, baseY + 2.25, cz - 46);

  // --- Wave 2 Macro Visual QC & Expansion (289–302): Long Vân Lacquer Craft Workshop & Display Easels ---
  // 289, 291, 292, 300, 302: Hạ Thái lacquer craft workshop pavilion, grinding workbenches, vóc drying rack, sap barrels & hanging lanterns
  const wsX = cx + 32;
  const wsZ = cz + 14;
  const wsY = ctx.getHeight(wsX, wsZ);
  addBoxPart(lvExpStone, 10.4, 0.42, 6.8, wsX, wsY + 0.21, wsZ);
  for (const [ox, oz] of [[-4.4, -2.6], [4.4, -2.6], [-4.4, 2.6], [4.4, 2.6]]) {
    addCylPart(lvExpCrimson, 0.16, 0.18, 3.4, 5, wsX + ox, wsY + 2.1, wsZ + oz);
  }
  addConePart(lvExpCrimson, 7.6, 2.1, 4, wsX, wsY + 4.85, wsZ, Math.PI * 0.25);
  for (const bxOff of [-2.2, 2.2]) {
    addBoxPart(lvExpWood, 2.4, 0.82, 1.1, wsX + bxOff, wsY + 0.82, wsZ);
    addBoxPart(lvExpStone, 0.9, 0.26, 0.65, wsX + bxOff, wsY + 1.35, wsZ);
  }
  addBoxPart(lvExpWood, 2.6, 1.85, 0.65, wsX + 6.4, wsY + 0.92, wsZ);
  for (let k = 0; k < 4; k++) {
    addCylPart(lvExpWood, 0.34, 0.38, 0.78, 6, wsX + 6.6 + (k % 2) * 0.9, wsY + 0.39, wsZ + 2.6 + Math.floor(k / 2) * 0.9);
  }
  for (const lxOff of [-3.2, -1.1, 1.1, 3.2]) {
    addConePart(lvExpOrb, 0.28, 0.24, 5, wsX + lxOff, wsY + 3.45, wsZ + 2.8);
  }
  // 290: 6 Angled dark-wood lacquer display easels in semicircular outdoor gallery
  for (let e = 0; e < 6; e++) {
    const ea = -Math.PI * 0.35 + (e / 5) * Math.PI * 0.7;
    const ex = cx - 22 + Math.cos(ea) * 9.5;
    const ez = cz + 14 + Math.sin(ea) * 7.5;
    const ey = ctx.getHeight(ex, ez);
    addBoxPart(lvExpWood, 0.12, 2.2, 0.12, ex - 0.55, ey + 1.1, ez, -ea);
    addBoxPart(lvExpWood, 0.12, 2.2, 0.12, ex + 0.55, ey + 1.1, ez, -ea);
    addBoxPart(lvExpCrimson, 1.65, 1.25, 0.10, ex, ey + 1.45, ez, -ea, -0.18, 0);
    addBoxPart(lvExpGold, 1.42, 1.02, 0.12, ex, ey + 1.45, ez, -ea, -0.18, 0);
  }
  // 293 & 294: 4 Lacquer vase pedestals & mother-of-pearl inlay relief wall
  for (const [vx, vz] of [[-14, 22], [-10, 22], [10, 22], [14, 22]] as Array<[number, number]>) {
    addBoxPart(lvExpCrimson, 0.95, 1.1, 0.95, cx + vx, baseY + 0.55, cz + vz);
    addCylPart(lvExpGold, 0.22, 0.34, 0.85, 6, cx + vx, baseY + 1.52, cz + vz);
  }
  addBoxPart(lvExpStone, 10.2, 3.2, 0.55, cx - 34, ctx.getHeight(cx - 34, cz + 14) + 1.6, cz + 14, 0.35);
  addBoxPart(lvExpJade, 9.2, 2.4, 0.62, cx - 34, ctx.getHeight(cx - 34, cz + 14) + 1.65, cz + 14, 0.35);
  // 295–299 & 301: Southern lacquer gateway arch, artisan tea table, secondary footbridge, 6 jade bollards, sap planters & 3 process lecterns
  addCylPart(lvExpCrimson, 0.22, 0.26, 4.8, 6, cx - 3.6, teaPavY + 2.4, teaPavZ + 11.5);
  addCylPart(lvExpCrimson, 0.22, 0.26, 4.8, 6, cx + 3.6, teaPavY + 2.4, teaPavZ + 11.5);
  addBoxPart(lvExpCrimson, 8.6, 0.65, 0.95, cx, teaPavY + 4.9, teaPavZ + 11.5);
  addBoxPart(lvExpGold, 8.8, 0.20, 1.05, cx, teaPavY + 5.32, teaPavZ + 11.5);
  addBoxPart(lvExpCrimson, 2.2, 0.65, 1.4, cx, teaPavY + 0.88, teaPavZ);
  addBoxPart(lvExpCrimson, 9.2, 0.22, 2.4, cx + 22, baseY + 0.45, cz + 10.5, 0.25);
  for (let b = 0; b < 6; b++) {
    const bx = cx - 26 + b * 3.8;
    addCylPart(lvExpJade, 0.12, 0.14, 1.15, 5, bx, baseY + 0.58, cz + 23.5);
    addConePart(lvExpOrb, 0.14, 0.26, 5, bx, baseY + 1.28, cz + 23.5);
  }
  for (const [px, pz] of [[wsX - 5.5, wsZ + 4.2], [wsX + 5.5, wsZ + 4.2], [wsX - 5.5, wsZ - 4.2], [wsX + 5.5, wsZ - 4.2]] as Array<[number, number]>) {
    addBoxPart(lvExpStone, 1.1, 0.52, 1.1, px, wsY + 0.26, pz);
    addConePart(lvExpGold, 0.65, 1.25, 5, px, wsY + 1.1, pz);
  }
  for (const lx of [cx - 6, cx, cx + 6]) {
    addBoxPart(lvExpWood, 0.85, 0.95, 0.45, lx, teaPavY + 0.48, teaPavZ + 7.2);
    addBoxPart(lvExpGold, 0.82, 0.08, 0.52, lx, teaPavY + 0.98, teaPavZ + 7.2, 0, 0.35, 0);
  }

  // --- Wave 3 Macro Visual QC & Expansion (573–600): Lacquerware Gallery Pavilions, Gilded Screens & Bonsai Rockeries ---
  const w3LvCrimson: THREE.BufferGeometry[] = [];
  const w3LvGold: THREE.BufferGeometry[] = [];
  const w3LvWood: THREE.BufferGeometry[] = [];
  const w3LvStone: THREE.BufferGeometry[] = [];
  const w3LvJade: THREE.BufferGeometry[] = [];
  const w3LvOrb: THREE.BufferGeometry[] = [];
  // 573 & 574: Western Lacquerware Gallery Pavilion & Northern Masterpiece Gallery Pavilion (outside mirrorPool and screen 089!)
  const wgX = cx - 36;
  const wgZ = cz + 6;
  const wgY = ctx.getHeight(wgX, wgZ);
  addW3Plinth(w3LvStone, 9.8, 6.4, wgY + 0.48, wgY, wgX, wgZ);
  for (const [ox, oz] of [[-4.0, -2.4], [4.0, -2.4], [-4.0, 2.4], [4.0, 2.4]]) {
    addW3GroundedCol(w3LvCrimson, 0.14, 0.16, wgY + 3.55, wgY + 0.48, 5, wgX + ox, wgZ + oz);
  }
  addW3HipRoof(w3LvCrimson, w3LvGold, 10.8, 7.4, wgY + 3.55, 1.55, wgX, wgZ);
  // 589: 8 Suspended gallery lanterns along western pavilion eaves
  for (let l = 0; l < 4; l++) {
    addConePart(w3LvOrb, 0.18, 0.32, 5, wgX - 3.0 + l * 2.0, wgY + 3.2, wgZ + 2.8);
    addConePart(w3LvOrb, 0.18, 0.32, 5, wgX - 3.0 + l * 2.0, wgY + 3.2, wgZ - 2.8);
  }
  const ngX = cx + 24;
  const ngZ = cz - 36;
  const ngY = ctx.getHeight(ngX, ngZ);
  addW3Plinth(w3LvStone, 8.2, 5.8, ngY + 0.55, ngY, ngX, ngZ);
  for (const [ox, oz] of [[-3.2, -2.1], [3.2, -2.1], [-3.2, 2.1], [3.2, 2.1]]) {
    addW3GroundedCol(w3LvCrimson, 0.13, 0.15, ngY + 3.45, ngY + 0.55, 5, ngX + ox, ngZ + oz);
  }
  addW3HipRoof(w3LvJade, w3LvGold, 9.2, 6.8, ngY + 3.45, 1.45, ngX, ngZ);
  // 575 & 576: Pair of zigzagging 4-panel gilded folding screens & 4 cloud-scroll lacquer pedestals
  for (const side of [-1, 1]) {
    for (let p = 0; p < 4; p++) {
      const px = wgX + side * 6.8 + p * 0.85 * side;
      const pz = wgZ + 4.8 + (p % 2 === 0 ? -0.25 : 0.25);
      addBoxPart(w3LvCrimson, 0.92, 2.15, 0.10, px, wgY + 1.08, pz, p % 2 === 0 ? 0.35 : -0.35);
      addBoxPart(w3LvGold, 0.72, 1.75, 0.12, px, wgY + 1.08, pz, p % 2 === 0 ? 0.35 : -0.35);
    }
    for (const pzOff of [-1.2, 1.2]) {
      addBoxPart(w3LvCrimson, 0.92, 1.05, 0.92, wgX + side * 2.2, wgY + 1.0, wgZ + pzOff);
      addCylPart(w3LvGold, 0.22, 0.32, 0.78, 6, wgX + side * 2.2, wgY + 1.92, wgZ + pzOff);
    }
  }
  // 577: 6 Mother-of-pearl inlay viewing benches facing the mirror pool
  for (let b = 0; b < 6; b++) {
    const bx = cx - 18 + b * 7.2;
    const bz = cz + 25.5;
    const by = ctx.getHeight(bx, bz);
    addBoxPart(w3LvWood, 2.2, 0.45, 0.62, bx, by + 0.22, bz);
    addBoxPart(w3LvJade, 2.0, 0.08, 0.48, bx, by + 0.48, bz);
  }
  // 578 & 579: Eastern & western sculpted bonsai rockery basins
  for (const [rx, rz] of [[cx + 18, cz + 20], [cx - 18, cz + 20]] as Array<[number, number]>) {
    const ry = ctx.getHeight(rx, rz);
    addCylPart(w3LvStone, 2.4, 2.6, 0.62, 6, rx, ry + 0.31, rz);
    addConePart(w3LvStone, 1.25, 2.1, 5, rx, ry + 1.55, rz);
    addConePart(w3LvGold, 0.72, 0.95, 5, rx + 0.45, ry + 2.25, rz);
  }
  // 580–582, 588, 594, 597: Gold-leaf table, shell-cutting station, eggshell cabinet, pigment mortars, brush rack & polishing cistern
  addBoxPart(w3LvWood, 2.2, 0.82, 1.05, wsX, wsY + 0.83, wsZ - 1.6);
  addBoxPart(w3LvGold, 1.6, 0.08, 0.75, wsX, wsY + 1.28, wsZ - 1.6);
  addBoxPart(w3LvWood, 2.0, 0.82, 1.0, wsX - 6.2, wsY + 0.41, wsZ + 1.8);
  addBoxPart(w3LvJade, 1.2, 0.14, 0.65, wsX - 6.2, wsY + 0.88, wsZ + 1.8);
  addBoxPart(w3LvCrimson, 1.8, 1.95, 0.68, wsX - 6.2, wsY + 0.98, wsZ - 1.6);
  for (let m = 0; m < 3; m++) addCylPart(w3LvStone, 0.24, 0.20, 0.38, 6, wsX + 4.8, wsY + 0.55, wsZ - 1.8 + m * 1.1);
  addBoxPart(w3LvWood, 1.1, 1.25, 0.32, wsX + 4.8, wsY + 0.85, wsZ + 2.2);
  addBoxPart(w3LvStone, 2.6, 0.75, 1.4, wsX + 2.2, wsY + 0.38, wsZ - 5.2);
  // 583–587, 590–593, 595–596, 598–600: 6 floating lantern piers, 4 scroll steles, moon-gate, bridge dragon finials, 6 jade stepping-stones, bonsai shelves, cascade water-spouts, entrance guardian plinths, dragon-boat sculpture, terrace balustrades, compass medallion, 4 bamboo planters, stone chime stand & valley lantern signpost
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addW3GroundedCol(w3LvStone, 0.32, 0.38, baseY + 0.95, baseY - 0.5, 5, cx + Math.cos(a) * 14.5, cz - 14.0 + Math.sin(a) * 10.5);
    addConePart(w3LvOrb, 0.22, 0.38, 5, cx + Math.cos(a) * 14.5, baseY + 1.15, cz - 14.0 + Math.sin(a) * 10.5);
    addBoxPart(w3LvJade, 1.15, 0.12, 1.15, cx + 17.5, baseY + 0.12, cz + 7.5 + i * 2.2);
  }
  for (let s = 0; s < 4; s++) {
    addW3GroundedPost(w3LvCrimson, 0.85, 0.28, baseY + 2.65, baseY, cx - 35.5, cz - 16 + s * 5.2);
    addBoxPart(w3LvGold, 0.62, 1.85, 0.32, cx - 35.5, baseY + 1.55, cz - 16 + s * 5.2);
    addBoxPart(w3LvStone, 2.6, 0.48, 0.85, cx - 32 + s * 2.4, baseY + 0.24, cz + 18.5);
  }
  // 585: Crimson moon-gate portal
  for (const ox of [-2.1, 2.1]) addW3GroundedPost(w3LvCrimson, 0.55, 0.55, teaPavY + 3.8, teaPavY, cx + 16 + ox, teaPavZ + 2.0);
  addBoxPart(w3LvCrimson, 5.2, 0.55, 0.62, cx + 16, teaPavY + 3.95, teaPavZ + 2.0);
  addBoxPart(w3LvGold, 5.4, 0.16, 0.68, cx + 16, teaPavY + 4.3, teaPavZ + 2.0);
  // 586, 590–593, 595–596, 599–600
  for (const side of [-1, 1]) {
    addW3GroundedPost(w3LvGold, 0.35, 0.35, baseY + 1.85, baseY, cx + side * 4.5, cz + 16.0);
    addBoxPart(w3LvCrimson, 1.8, 1.1, 0.65, cx + side * 8.5, teaPavY + 0.55, teaPavZ + 4.2);
    addCylPart(w3LvGold, 0.14, 0.18, 1.45, 5, cx + side * 4.2, baseY + 3.4, cz - 43.8, Math.PI * 0.5, 0);
    addBoxPart(w3LvCrimson, 1.35, 1.45, 1.35, cx + side * 6.2, teaPavY + 0.72, teaPavZ + 11.5);
    addConePart(w3LvOrb, 0.38, 0.55, 5, cx + side * 6.2, teaPavY + 1.72, teaPavZ + 11.5);
    addBoxPart(w3LvCrimson, 12.0, 0.14, 0.14, cx + side * 12.0, teaPavY + 0.92, teaPavZ + 9.2);
  }
  addBoxPart(w3LvStone, 3.2, 0.75, 1.25, cx - 10.5, teaPavY + 0.38, teaPavZ + 4.2);
  addBoxPart(w3LvCrimson, 2.6, 0.55, 0.65, cx - 10.5, teaPavY + 1.02, teaPavZ + 4.2);
  addCylPart(w3LvJade, 2.4, 2.4, 0.08, 6, cx, teaPavY + 0.06, teaPavZ + 4.5);
  addW3GroundedPost(w3LvCrimson, 0.10, 0.10, baseY + 2.25, baseY, cx + 11.5, cz + 14.5);
  addW3GroundedPost(w3LvCrimson, 0.10, 0.10, baseY + 2.25, baseY, cx + 13.5, cz + 14.5);
  addBoxPart(w3LvCrimson, 2.4, 0.12, 0.12, cx + 12.5, baseY + 2.22, cz + 14.5);
  for (const jxOff of [-0.55, 0, 0.55]) addBoxPart(w3LvJade, 0.24, 0.85, 0.08, cx + 12.5 + jxOff, baseY + 1.65, cz + 14.5);
  addW3GroundedCol(w3LvCrimson, 0.10, 0.12, teaPavY + 3.4, teaPavY, 5, cx + 8.5, teaPavZ + 13.5);
  addConePart(w3LvOrb, 0.24, 0.42, 5, cx + 8.5, teaPavY + 3.65, teaPavZ + 13.5);

  addWave3Mesh(group, w3LvCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(group, w3LvGold, ctx.materials.gold);
  addWave3Mesh(group, w3LvWood, ctx.materials.darkWood);
  addWave3Mesh(group, w3LvStone, ctx.materials.stone);
  addWave3Mesh(group, w3LvJade, jadeMat);
  addWave3Mesh(group, w3LvOrb, pearlGlowMat);

  // --- Wave 4 Macro Visual QC & Outer Expansion (974–1001): Sơn Mài Sap Grove, Eggshell Pavilion, Curing Chamber & Dragon Fountain ---
  const w4LvCrimson: THREE.BufferGeometry[] = [];
  const w4LvGold: THREE.BufferGeometry[] = [];
  const w4LvWood: THREE.BufferGeometry[] = [];
  const w4LvStone: THREE.BufferGeometry[] = [];
  const w4LvJade: THREE.BufferGeometry[] = [];
  const w4LvOrb: THREE.BufferGeometry[] = [];
  // 974 & 975: Lacquer-tree sap-tapping grove & eggshell-inlay artisan pavilion (cx + 42, cz + 14)
  for (let t = 0; t < 3; t++) {
    const tx = cx + 52;
    const tz = cz - 4 + t * 5.2;
    const ty = ctx.getHeight(tx, tz);
    addW3GroundedCol(w4LvWood, 0.16, 0.22, ty + 2.8, ty, 5, tx, tz);
    addCylPart(w4LvJade, 0.14, 0.12, 0.22, 5, tx - 0.24, ty + 1.15, tz);
  }
  const egX = cx + 42;
  const egZ = cz + 14;
  const egY = Math.max(ctx.getHeight(egX, egZ), ctx.getHeight(egX + 3, egZ));
  addW3Plinth(w4LvStone, 7.6, 5.2, egY + 0.42, egY, egX, egZ);
  for (const [ox, oz] of [[-3.1, -1.9], [3.1, -1.9], [-3.1, 1.9], [3.1, 1.9]]) addW3GroundedCol(w4LvCrimson, 0.12, 0.14, egY + 3.15, egY + 0.42, 5, egX + ox, egZ + oz);
  addW3HipRoof(w4LvCrimson, w4LvGold, 8.4, 6.0, egY + 3.15, 1.25, egX, egZ);
  // 976–982: Polishing table, cinnabar mortar, dragon-head fountain, lacquer-curing hut (cx - 46, cz - 14), 4 easels, jade bridge & phoenix pillars
  addBoxPart(w4LvWood, 2.4, 0.85, 1.15, egX, egY + 0.85, egZ);
  addCylPart(w4LvStone, 0.34, 0.28, 0.45, 6, egX - 2.4, egY + 0.65, egZ + 1.2);
  addCylPart(w4LvJade, 2.2, 2.4, 0.55, 6, cx + 36, ctx.getHeight(cx + 36, cz + 28) + 0.28, cz + 28);
  addCylPart(w4LvGold, 0.24, 0.34, 1.45, 5, cx + 36, ctx.getHeight(cx + 36, cz + 28) + 1.15, cz + 28);
  const cuX = cx - 46;
  const cuZ = cz - 14;
  const cuY = Math.max(ctx.getHeight(cuX, cuZ), ctx.getHeight(cuX - 2, cuZ));
  addW3Plinth(w4LvStone, 4.8, 3.8, cuY + 0.35, cuY, cuX, cuZ);
  addBoxPart(w4LvWood, 3.8, 2.45, 2.8, cuX, cuY + 1.58, cuZ);
  addW3HipRoof(w4LvJade, w4LvGold, 4.8, 3.8, cuY + 2.8, 0.95, cuX, cuZ);
  for (let e = 0; e < 4; e++) {
    const ex = cx - 22 + e * 14.5;
    const ez = cz + 38;
    const ey = ctx.getHeight(ex, ez);
    addBoxPart(w4LvCrimson, 1.4, 1.9, 0.14, ex, ey + 1.15, ez, 0, -0.18, 0);
    addBoxPart(w4LvGold, 1.1, 1.4, 0.18, ex, ey + 1.18, ez + 0.04, 0, -0.18, 0);
  }
  addBoxPart(w4LvWood, 6.2, 0.24, 2.1, cx + 34, ctx.getHeight(cx + 34, cz - 16) + 0.48, cz - 16);
  for (const s of [-1, 1]) {
    addW3GroundedCol(w4LvCrimson, 0.22, 0.26, egY + 4.2, egY, 6, egX - 6.8, egZ + s * 3.2);
    addConePart(w4LvGold, 0.32, 0.55, 4, egX - 6.8, egY + 4.48, egZ + s * 3.2);
  }
  // 983–1001: 4 vase plinths, brush rack, 6 lanterns, gong arch, drying horse, 4 stone benches, 2 flagpoles, bronze lectern, 4 jade urns, resin brazier, scroll pergola, carp finial, panel stack, water steps, incense altar, 6 bollards, tea set, dragon vane & welcome stele
  for (let v = 0; v < 4; v++) {
    const vx = cx + (v < 2 ? -42 : 42);
    const vz = cz + (v % 2 === 0 ? -32 : 34);
    addBoxPart(w4LvCrimson, 0.92, 1.15, 0.92, vx, ctx.getHeight(vx, vz) + 0.58, vz);
    addCylPart(w4LvGold, 0.24, 0.18, 0.55, 6, vx, ctx.getHeight(vx, vz) + 1.42, vz);
  }
  addBoxPart(w4LvWood, 1.4, 1.15, 0.42, egX + 5.2, egY + 0.58, egZ);
  for (let l = 0; l < 6; l++) {
    const lx = cx - 30 + l * 12;
    const lz = cz + 44;
    addW3GroundedPost(w4LvJade, 0.28, 0.28, ctx.getHeight(lx, lz) + 1.45, ctx.getHeight(lx, lz), lx, lz);
    addConePart(w4LvOrb, 0.22, 0.34, 4, lx, ctx.getHeight(lx, lz) + 1.62, lz);
  }
  for (const ox of [-1.2, 1.2]) addW3GroundedCol(w4LvCrimson, 0.10, 0.12, baseY + 2.8, baseY, 5, cx - 24 + ox, cz + 32);
  addCylPart(w4LvGold, 0.55, 0.55, 0.12, 6, cx - 24, baseY + 1.85, cz + 32, Math.PI * 0.5, 0);
  addBoxPart(w4LvWood, 2.2, 1.45, 0.65, cuX + 4.8, cuY + 0.72, cuZ);
  for (let b = 0; b < 4; b++) addBoxPart(w4LvStone, 2.1, 0.48, 0.62, cx + (b < 2 ? -28 : 28), baseY + 0.24, cz + 26 + (b % 2) * 8);
  for (const s of [-1, 1]) addW3GroundedCol(w4LvGold, 0.06, 0.08, baseY + 6.2, baseY, 5, cx + s * 16, cz + 46);
  addBoxPart(w4LvStone, 0.85, 0.95, 0.55, cx, baseY + 0.48, cz + 48);
  for (let u = 0; u < 4; u++) addCylPart(w4LvJade, 0.34, 0.26, 0.78, 6, cx + (u < 2 ? -18 : 18), baseY + 0.39, cz - 42 + (u % 2) * 8);
  addCylPart(w4LvStone, 0.55, 0.62, 0.58, 6, cuX - 4.2, cuY + 0.29, cuZ);
  for (let p = 0; p < 4; p++) addW3GroundedCol(w4LvCrimson, 0.09, 0.11, baseY + 3.0, baseY, 5, cx - 44, cz + 20 + p * 3.2);
  addBoxPart(w4LvGold, 0.35, 0.22, 10.2, cx - 44, baseY + 3.0, cz + 24.8);
  addBoxPart(w4LvJade, 1.25, 0.95, 1.25, cx, baseY + 0.48, cz - 48);
  addConePart(w4LvGold, 0.45, 1.45, 5, cx, baseY + 1.65, cz - 48);
  addBoxPart(w4LvWood, 2.6, 0.65, 1.25, cuX, cuY + 0.32, cuZ + 4.4);
  addBoxPart(w4LvStone, 12.0, 0.35, 2.2, cx, baseY + 0.18, cz - 44);
  addBoxPart(w4LvCrimson, 1.85, 0.95, 0.88, ngX, ngY + 0.48, ngZ + 5.2);
  for (let b = 0; b < 6; b++) addW3GroundedPost(w4LvCrimson, 0.24, 0.24, baseY + 1.05, baseY, cx - 25 + b * 10, cz + 50);
  addBoxPart(w4LvCrimson, 1.35, 0.52, 0.92, egX, egY + 0.68, egZ + 4.2);
  addW3GroundedCol(w4LvGold, 0.05, 0.07, baseY + 5.8, baseY, 5, cx + 48, cz - 28);
  addBoxPart(w4LvStone, 1.65, 2.45, 0.42, cx, baseY + 1.22, cz + 54);

  addWave3Mesh(group, w4LvCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(group, w4LvGold, ctx.materials.gold);
  addWave3Mesh(group, w4LvWood, ctx.materials.darkWood);
  addWave3Mesh(group, w4LvStone, ctx.materials.stone);
  addWave3Mesh(group, w4LvJade, jadeMat);
  addWave3Mesh(group, w4LvOrb, pearlGlowMat);

  // --- Wave 5 Macro Visual QC & Heritage Details (1374–1401): Hạ Thái Gallery Pavilion, Sơn Mài Craft Stations & Moon Gate ---
  const w5LvCrimson: THREE.BufferGeometry[] = [];
  const w5LvGold: THREE.BufferGeometry[] = [];
  const w5LvWood: THREE.BufferGeometry[] = [];
  const w5LvStone: THREE.BufferGeometry[] = [];
  const w5LvJade: THREE.BufferGeometry[] = [];
  const w5LvOrb: THREE.BufferGeometry[] = [];
  // 1374 & 1375: Hạ Thái Master Lacquer Gallery Pavilion (cx - 46, cz + 14) & Gold-Leaf Workbench
  const htX = cx - 46;
  const htZ = cz + 14;
  const htY = Math.max(ctx.getHeight(htX, htZ), ctx.getHeight(htX - 3, htZ));
  addW3Plinth(w5LvStone, 7.2, 5.0, htY + 0.42, htY, htX, htZ);
  for (const [ox, oz] of [[-2.9, -1.8], [2.9, -1.8], [-2.9, 1.8], [2.9, 1.8]]) addW3GroundedCol(w5LvCrimson, 0.12, 0.14, htY + 3.15, htY + 0.42, 5, htX + ox, htZ + oz);
  addW3HipRoof(w5LvCrimson, w5LvGold, 8.0, 5.8, htY + 3.15, 1.25, htX, htZ);
  addBoxPart(w5LvWood, 2.2, 0.85, 1.05, htX, htY + 0.85, htZ);
  addBoxPart(w5LvGold, 0.72, 0.18, 0.55, htX, htY + 1.36, htZ);
  // 1376–1383: 3 raw-lacquer vats, water-sanding stone basin, cotton-gauze frame, northern moon gate, 4 sculpture plinths, charcoal mill, 6 jade pool lanterns & 4 masterpiece vitrines
  for (let v = 0; v < 3; v++) addCylPart(w5LvJade, 0.34, 0.28, 0.72, 6, cuX - 3.6 + v * 1.1, cuY + 0.36, cuZ - 4.2);
  addBoxPart(w5LvStone, 2.6, 0.72, 1.15, egX, egY + 0.36, egZ - 4.8);
  addBoxPart(w5LvWood, 1.85, 1.65, 0.22, cuX + 5.2, cuY + 0.82, cuZ - 3.8);
  for (const s of [-1, 1]) addW3GroundedPost(w5LvCrimson, 0.65, 0.65, baseY + 4.4, baseY, cx + s * 3.6, cz - 54);
  addBoxPart(w5LvCrimson, 8.6, 0.58, 0.72, cx, baseY + 4.4, cz - 54);
  addW3HipRoof(w5LvJade, w5LvGold, 9.2, 1.8, baseY + 4.68, 0.88, cx, cz - 54);
  for (const [sx, sz] of [[-34, -42], [34, -42], [-34, 44], [34, 44]]) {
    const sy = ctx.getHeight(cx + sx, cz + sz);
    addBoxPart(w5LvJade, 1.15, 1.15, 1.15, cx + sx, sy + 0.58, cz + sz);
    addConePart(w5LvGold, 0.38, 0.75, 4, cx + sx, sy + 1.52, cz + sz);
  }
  addCylPart(w5LvStone, 0.36, 0.38, 0.48, 6, cuX - 5.2, cuY + 0.24, cuZ + 2.8);
  for (let l = 0; l < 6; l++) {
    const lx = cx - 25 + l * 10;
    addW3GroundedPost(w5LvJade, 0.26, 0.26, baseY + 1.55, baseY, lx, cz - 48);
    addConePart(w5LvOrb, 0.20, 0.32, 4, lx, baseY + 1.72, cz - 48);
  }
  for (let mv = 0; mv < 4; mv++) {
    const vz = cz - 24 + mv * 16;
    const vy = ctx.getHeight(cx + 52, vz);
    addBoxPart(w5LvCrimson, 0.42, 2.1, 1.45, cx + 52, vy + 1.05, vz);
    addBoxPart(w5LvGold, 0.48, 1.55, 1.05, cx + 52, vy + 1.12, vz);
  }
  // 1384–1392: Phoenix garden arch, straining tripod, 8 jade stepping stones, pigment shelf, lotus fountain, 4 curved benches, eggshell mortar, 2 incense cauldrons & 4 balustrade segments
  for (const s of [-1, 1]) addW3GroundedCol(w5LvCrimson, 0.11, 0.13, egY + 3.6, egY, 5, egX - 8.5, egZ + s * 2.2);
  addBoxPart(w5LvGold, 0.28, 0.28, 5.0, egX - 8.5, egY + 3.55, egZ);
  addConePart(w5LvWood, 0.48, 1.25, 4, cuX + 4.8, cuY + 0.62, cuZ + 3.2);
  for (let st = 0; st < 8; st++) addBoxPart(w5LvJade, 1.15, 0.10, 0.85, htX + 6 + st * 1.8, baseY + 0.05, htZ - st * 2.4);
  addBoxPart(w5LvWood, 1.65, 1.25, 0.48, htX - 5.2, htY + 0.62, htZ);
  addCylPart(w5LvJade, 1.65, 1.85, 0.55, 6, htX, htY + 0.28, htZ + 6.8);
  addConePart(w5LvGold, 0.36, 0.72, 5, htX, htY + 0.92, htZ + 6.8);
  for (let b = 0; b < 4; b++) addBoxPart(w5LvStone, 2.2, 0.48, 0.62, cx + (b < 2 ? -18 : 18), baseY + 0.24, cz - 36 + (b % 2) * 8);
  addBoxPart(w5LvWood, 1.45, 0.78, 0.78, egX + 5.8, egY + 0.39, egZ + 3.2);
  for (const s of [-1, 1]) addCylPart(w5LvGold, 0.45, 0.35, 0.82, 6, cx + s * 6.5, baseY + 0.41, cz - 52);
  for (let bs = 0; bs < 4; bs++) addBoxPart(w5LvCrimson, 4.2, 0.82, 0.24, cx + (bs < 2 ? -22 + bs * 8 : 14 + (bs - 2) * 8), baseY + 0.41, cz + 56);
  // 1393–1401: Sap-bucket rack, 6 pearl-glow lamps, folding screen, drying cabinet, 4 crane posts, 3 timeline lecterns, jade drum cradle, rain-chain basin & outer southern arch stele
  addBoxPart(w5LvWood, 1.45, 1.05, 0.48, cx + 56, ctx.getHeight(cx + 56, cz + 2) + 0.52, cz + 2);
  for (let pl = 0; pl < 6; pl++) {
    const lx = cx - 30 + pl * 12;
    addW3GroundedCol(w5LvStone, 0.14, 0.18, baseY + 1.85, baseY, 5, lx, cz + 58);
    addConePart(w5LvOrb, 0.22, 0.34, 4, lx, baseY + 2.02, cz + 58);
  }
  addBoxPart(w5LvCrimson, 3.4, 2.05, 0.22, htX + 6.2, htY + 1.02, htZ + 3.2);
  addBoxPart(w5LvGold, 2.8, 1.55, 0.26, htX + 6.2, htY + 1.08, htZ + 3.2);
  addBoxPart(w5LvWood, 1.85, 1.55, 0.72, cuX - 4.8, cuY + 0.78, cuZ + 3.2);
  for (const [cxP, czP] of [[-54, -48], [54, -48], [-54, 52], [54, 52]]) {
    const py = ctx.getHeight(cx + cxP, cz + czP);
    addW3GroundedCol(w5LvCrimson, 0.10, 0.12, py + 3.6, py, 5, cx + cxP, cz + czP);
    addConePart(w5LvGold, 0.24, 0.42, 4, cx + cxP, py + 3.82, cz + czP);
  }
  for (let tl = 0; tl < 3; tl++) addBoxPart(w5LvStone, 0.92, 1.02, 0.52, cx - 8 + tl * 8, baseY + 0.51, cz + 52);
  addBoxPart(w5LvCrimson, 1.35, 0.85, 0.85, ngX - 6.2, ngY + 0.42, ngZ + 5.2);
  addCylPart(w5LvGold, 0.38, 0.38, 0.62, 6, ngX - 6.2, ngY + 1.05, ngZ + 5.2, 0, Math.PI * 0.5);
  addCylPart(w5LvGold, 0.04, 0.04, 2.8, 4, htX - 3.6, htY + 1.4, htZ + 2.4);
  addBoxPart(w5LvStone, 2.2, 3.2, 0.48, cx, baseY + 1.6, cz + 62);
  addBoxPart(w5LvGold, 1.55, 2.2, 0.52, cx, baseY + 1.72, cz + 62);

  addWave3Mesh(group, w5LvCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(group, w5LvGold, ctx.materials.gold);
  addWave3Mesh(group, w5LvWood, ctx.materials.darkWood);
  addWave3Mesh(group, w5LvStone, ctx.materials.stone);
  addWave3Mesh(group, w5LvJade, jadeMat);
  addWave3Mesh(group, w5LvOrb, pearlGlowMat);

  // --- Wave 23 Real-Photo QC: Long Vân Carved Pavilion Stone Benches & Courtyard Lanterns ---
  const w23LvStone: THREE.BufferGeometry[] = [];
  const w23LvCrimson: THREE.BufferGeometry[] = [];
  const w23LvGold: THREE.BufferGeometry[] = [];
  const w23LvJade: THREE.BufferGeometry[] = [];
  const w23LvOrb: THREE.BufferGeometry[] = [];
  const w23LvBenches: Array<[number, number, number]> = [
    [cx - 6.8, teaPavZ - 1.6, Math.PI * 0.5],
    [cx - 6.8, teaPavZ + 1.6, Math.PI * 0.5],
    [cx + 6.8, teaPavZ - 1.6, Math.PI * 0.5],
    [cx + 6.8, teaPavZ + 1.6, Math.PI * 0.5],
    [ngX - 5.8, ngZ, Math.PI * 0.5],
    [ngX + 5.8, ngZ, Math.PI * 0.5]
  ];
  for (const [w23Bx, w23Bz, w23Bry] of w23LvBenches) {
    const w23By = ctx.getHeight(w23Bx, w23Bz);
    const w23Sin = Math.sin(w23Bry);
    const w23Cos = Math.cos(w23Bry);
    for (const w23Ls of [-0.72, 0.72]) {
      addW3GroundedPost(w23LvStone, 0.24, 0.52, w23By + 0.44, w23By, w23Bx + w23Cos * w23Ls, w23Bz - w23Sin * w23Ls, w23Bry);
      addCylPart(w23LvJade, 0.11, 0.11, 0.54, 4, w23Bx + w23Cos * (w23Ls * 1.24), w23By + 0.58, w23Bz - w23Sin * (w23Ls * 1.24), 0, Math.PI * 0.5);
    }
    addBoxPart(w23LvStone, 1.38, 0.14, 0.34, w23Bx, w23By + 0.26, w23Bz, w23Bry);
    addBoxPart(w23LvStone, 2.05, 0.14, 0.62, w23Bx, w23By + 0.49, w23Bz, w23Bry);
  }
  const w23LvLanterns: Array<[number, number]> = [
    [cx - 6.4, teaPavZ - 4.4],
    [cx + 6.4, teaPavZ - 4.4],
    [cx - 6.4, teaPavZ + 4.8],
    [cx + 6.4, teaPavZ + 4.8],
    [ngX - 5.2, ngZ + 4.0],
    [ngX + 5.2, ngZ + 4.0]
  ];
  for (const [w23Lx, w23Lz] of w23LvLanterns) {
    const w23Ly = ctx.getHeight(w23Lx, w23Lz);
    addW3Plinth(w23LvStone, 0.72, 0.72, w23Ly + 0.24, w23Ly, w23Lx, w23Lz);
    addCylPart(w23LvStone, 0.16, 0.22, 0.88, 4, w23Lx, w23Ly + 0.68, w23Lz);
    addBoxPart(w23LvStone, 0.54, 0.10, 0.54, w23Lx, w23Ly + 1.16, w23Lz);
    addCylPart(w23LvOrb, 0.16, 0.16, 0.38, 4, w23Lx, w23Ly + 1.40, w23Lz);
    addBoxPart(w23LvCrimson, 0.74, 0.10, 0.74, w23Lx, w23Ly + 1.64, w23Lz);
    addConePart(w23LvCrimson, 0.48, 0.26, 4, w23Lx, w23Ly + 1.82, w23Lz, Math.PI * 0.25);
    addConePart(w23LvGold, 0.10, 0.22, 4, w23Lx, w23Ly + 2.04, w23Lz);
  }
  addWave3Mesh(group, w23LvStone, ctx.materials.stone);
  addWave3Mesh(group, w23LvCrimson, ctx.materials.crimsonLacquer);
  addWave3Mesh(group, w23LvGold, ctx.materials.gold);
  addWave3Mesh(group, w23LvJade, jadeMat);
  addWave3Mesh(group, w23LvOrb, pearlGlowMat);

  group.add(
    new THREE.Mesh(mergeNormalized(lvExpCrimson), ctx.materials.crimsonLacquer),
    new THREE.Mesh(mergeNormalized(lvExpGold), ctx.materials.gold),
    new THREE.Mesh(mergeNormalized(lvExpWood), ctx.materials.darkWood),
    new THREE.Mesh(mergeNormalized(lvExpStone), ctx.materials.stone),
    new THREE.Mesh(mergeNormalized(lvExpJade), jadeMat),
    new THREE.Mesh(mergeNormalized(lvExpOrb), pearlGlowMat),
    new THREE.Mesh(mergeNormalized(peakParts), lacquerPeakMat),
    new THREE.Mesh(mergeNormalized(jadeParts), jadeMat),
    nonInst
  );
  tagMotifIds(group, ['HV-A01', 'HV-A03', 'HV-D05', 'HV-J05']);
  ctx.scene.add(group);
  return group;
}
