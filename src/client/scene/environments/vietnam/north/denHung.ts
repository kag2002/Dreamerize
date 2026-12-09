import * as THREE from 'three';
import {
  VietnamBuilderContext,
  applyWorldBoxUV,
  createArchedWallGeometry,
  createBronzeIncenseTripodParts,
  createGableRoofGeometry,
  createHaLongKarstGeometry,
  createHueImperialHipRoofGeometry,
  createIncenseSmokeSystem,
  createLanternCapGeometry,
  createLanternCoreGeometry,
  createLotusFinialParts,
  createNotchedLotusPadGeometry,
  createRibbedLanternShellGeometry,
  createRoseWindowGeometry,
  createSculptedRockGeometry,
  createVietnameseCurvedRoofGeometry,
  createWavingSilkFlagMaterial,
  mergeNormalized,
  mulberry32
} from '../vietnamGeometryHelpers';
import {
  createBronzeBellParts,
  createBronzeCraneOnTortoiseParts,
  createCarvedDragonBalustradeParts,
  createCarvedTurtleSteleParts,
  createDongSonDrum3DParts,
  createGuardianBeastParts,
  createPiercedBalustradeParts,
  createRealisticAncientBanyanParts,
  createRoofFinialSetParts,
  createSculptedDeityParts,
  createSignagePlaqueMesh,
  createSmoothTaperedTubeGeometry,
  createMotifBandParts,
  createShouCharacterParts,
  createLotusPetalRingParts,
  createPhoenixFinialParts,
  createCuaVongParts,
  createDoorStudGridParts,
  createBasReliefPanelParts,
  createLouverShutterParts,
  createKhauCutGableParts,
  createAncientStoneLanternParts,
  tagMotifIds
} from '../vietnamMotifHelpers';
import {
  createMergedMesh,
  registerAnimatedUniform,
  transformGeometryXZY
} from '../../../vietnam/geometry/PartsBuilder';
import { buildThangLongCitadelComplex } from '../thangLongCitadelBuilder';
import {
  registerUniform,
  addIncenseSmoke,
  addWavingFlagMat,
  addMergedMesh,
  makeBox,
  makeCylinder,
  addPortalVoussoirsAndDoors
} from './helpers';



export /**
 * 5. Đền Hùng — Núi Nghĩa Lĩnh at (-195, -210).
 * Pilgrimage axis from Đền Giếng (-160, -175) -> Đền Trung on Landing 1 -> Nghi Môn Gate
 * -> Expanded 22x17m Đền Thượng courtyard & open-clerestory hall + Hùng Vương Lăng.
 */
function buildDenHung(
  ctx: VietnamBuilderContext,
  flagUniforms: Array<{ uTime: { value: number }; uWindSpeed?: { value: number } }>
): void {
  const cx = -195;
  const cz = -210;
  const yBase = ctx.getHeight(cx, cz);
  ctx.exclusionCircles.push(
    { x: cx, z: cz, r: 22.0 },
    { x: -182, z: -197, r: 12.0 },
    { x: -174, z: -189, r: 14.0 },
    { x: -167, z: -182, r: 10.5 },
    { x: -160, z: -175, r: 13.0 }
  );

  const group = new THREE.Group();
  group.name = 'DenHungComplex';

  const jadeWaterMat = ctx.huePack?.moatReflectiveWaterMat ?? ctx.materials.granite;

  const stoneParts: THREE.BufferGeometry[] = [];
  const plasterParts: THREE.BufferGeometry[] = [];
  const lateriteParts: THREE.BufferGeometry[] = [];
  const crimsonParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  const roofParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const lanternParts: THREE.BufferGeometry[] = [];
  const lanternCoreParts: THREE.BufferGeometry[] = [];
  const voidParts: THREE.BufferGeometry[] = [];
  const jadeWaterParts: THREE.BufferGeometry[] = [];
  const smokeSources: Array<{ x: number; y: number; z: number; scale?: number }> = [];

  // Helper for carved green-stone courtyard lanterns (*Đèn đá sân đền*)
  const addCourtyardStoneLantern = (
    targetStone: THREE.BufferGeometry[],
    targetCore: THREE.BufferGeometry[],
    x: number,
    y: number,
    z: number
  ) => {
    targetStone.push(
      makeBox(0.76, 0.24, 0.76, x, y + 0.12, z),
      makeCylinder(0.18, 0.24, 1.15, 6, x, y + 0.82, z),
      makeCylinder(0.38, 0.24, 0.18, 6, x, y + 1.48, z)
    );
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI * 0.25;
      targetStone.push(makeBox(0.07, 0.42, 0.07, x + Math.cos(a) * 0.24, y + 1.78, z + Math.sin(a) * 0.24));
    }
    targetCore.push(new THREE.SphereGeometry(0.13, 6, 5).translate(x, y + 1.78, z));
    const cap = createVietnameseCurvedRoofGeometry(0.95, 0.95, 0.22, 0.22, 0.38, 0.12);
    cap.translate(x, y + 1.98, z);
    targetStone.push(cap);
    targetStone.push(new THREE.SphereGeometry(0.09, 6, 5).translate(x, y + 2.40, z));
  };

  const facingRotY = Math.PI * 0.25;
  const dirSE = new THREE.Vector2(Math.SQRT1_2, Math.SQRT1_2);

  const getStairGroundSpan = (sx: number, sz: number, halfW: number) => {
    const perpX = Math.cos(facingRotY) * halfW;
    const perpZ = -Math.sin(facingRotY) * halfW;
    const hC = ctx.getHeight(sx, sz);
    const hL = ctx.getHeight(sx - perpX, sz - perpZ);
    const hR = ctx.getHeight(sx + perpX, sz + perpZ);
    return { maxH: Math.max(hC, hL, hR), minH: Math.min(hC, hL, hR) };
  };

  const getLandingSpan = (dCenter: number, length: number, width: number) => {
    let maxH = -Infinity;
    let minH = Infinity;
    for (let i = 0; i < 5; i++) {
      const d = THREE.MathUtils.lerp(dCenter - length * 0.5, dCenter + length * 0.5, i / 4);
      const sx = cx + dirSE.x * d;
      const sz = cz + dirSE.y * d;
      const span = getStairGroundSpan(sx, sz, width * 0.5);
      if (span.maxH > maxH) maxH = span.maxH;
      if (span.minH < minH) minH = span.minH;
    }
    return { maxH, minH };
  };

  const buildLanding = (dCenter: number, length: number, width: number, extraClearance = 0.62) => {
    const lx = cx + dirSE.x * dCenter;
    const lz = cz + dirSE.y * dCenter;
    const span = getLandingSpan(dCenter, length, width);
    const topY = span.maxH + extraClearance;
    const bot = span.minH - 9.0;
    const h = topY - bot;
    stoneParts.push(makeBox(width, h, length, lx, bot + h * 0.5, lz, facingRotY));
    return { x: lx, z: lz, topY };
  };

  const buildStairFlight = (
    dStart: number,
    dEnd: number,
    steps: number,
    yStartOverride?: number,
    yEndOverride?: number
  ) => {
    const halfW = 2.8;
    const pStart = new THREE.Vector2(cx + dirSE.x * dStart, cz + dirSE.y * dStart);
    const pEnd = new THREE.Vector2(cx + dirSE.x * dEnd, cz + dirSE.y * dEnd);

    const yTopStart = yStartOverride ?? getStairGroundSpan(pStart.x, pStart.y, halfW).maxH + 0.62;
    const yTopEnd = yEndOverride ?? getStairGroundSpan(pEnd.x, pEnd.y, halfW).maxH + 0.62;
    const flightLen = Math.hypot(pEnd.x - pStart.x, pEnd.y - pStart.y);
    const stepLen = flightLen / Math.max(1, steps - 1) + 0.55;

    for (let i = 0; i < steps; i++) {
      const t = steps === 1 ? 0 : i / (steps - 1);
      const sx = THREE.MathUtils.lerp(pStart.x, pEnd.x, t);
      const sz = THREE.MathUtils.lerp(pStart.y, pEnd.y, t);
      const span = getStairGroundSpan(sx, sz, halfW + 0.4);
      const sy = Math.max(span.maxH + 0.62, THREE.MathUtils.lerp(yTopStart, yTopEnd, t));
      const bot = span.minH - 9.0;
      const h = Math.max(1.5, sy - bot);

      stoneParts.push(makeBox(halfW * 2.0, h, stepLen, sx, bot + h * 0.5, sz, facingRotY));

      for (const side of [-1, 1]) {
        const ox = Math.cos(facingRotY) * (halfW + 0.34) * side;
        const oz = -Math.sin(facingRotY) * (halfW + 0.34) * side;
        // Cleanly offset laterite stair cheek walls outside ±halfW and raise +0.24m as continuous Phu Tho laterite curbs (ZERO Z-fighting!)
        const latH = Math.max(0.8, h + 0.24);
        lateriteParts.push(
          makeBox(0.56, latH, stepLen + 0.22, sx + ox, bot + latH * 0.5, sz + oz, facingRotY)
        );
      }
    }

    // Sculpted Lê-dynasty dragon balustrades resting cleanly ON TOP of continuous laterite stair cheeks
    for (const side of [-1, 1]) {
      const ox = Math.cos(facingRotY) * (halfW + 0.34) * side;
      const oz = -Math.sin(facingRotY) * (halfW + 0.34) * side;
      stoneParts.push(
        ...createCarvedDragonBalustradeParts(
          pStart.x + ox,
          yTopStart + 0.28,
          pStart.y + oz,
          pEnd.x + ox,
          yTopEnd + 0.28,
          pEnd.y + oz,
          1.05
        )
      );
    }
  };

  // 1. 3-Flight Pilgrimage Staircase + Mid-slope Landing 1 & Nghi Môn Landing 2 + FIX DH-01: Lower 2-Tier Raw-Ironwood Tam Quan Gate (ref 65_cong_nghi_mon_den_hung.jpg!)
  const courtTop = 1.85;
  const lowerGateLanding = buildLanding(39.0, 7.6, 12.6, 0.85);
  const landing1 = buildLanding(31.2, 6.2, 8.6, 1.45);
  const nghiLanding = buildLanding(19.2, 5.2, 8.6, 0.90);

  buildStairFlight(45.0, 42.2, 5, undefined, lowerGateLanding.topY);
  buildStairFlight(35.8, 33.4, 5, lowerGateLanding.topY, landing1.topY);
  buildStairFlight(28.2, 21.5, 10, landing1.topY, nghiLanding.topY);
  buildStairFlight(16.8, 9.8, 11, nghiLanding.topY, yBase + courtTop);

  // Authentic 3-Bay Raw Ironwood Tam Quan Gate (*Cổng Tam Quan Đền Hạ*) with upper bell-tower gallery & grey plaster ridge dragons (ref 65)
  {
    const lgStone: THREE.BufferGeometry[] = [];
    const lgWood: THREE.BufferGeometry[] = [];
    const lgRoof: THREE.BufferGeometry[] = [];
    const lgPlaster: THREE.BufferGeometry[] = [];
    const lgCore: THREE.BufferGeometry[] = [];
    // 8 Round raw ironwood columns (4 bays × front/back) on stone plinths
    for (const gx of [-4.8, -1.75, 1.75, 4.8]) {
      for (const gz of [-1.85, 1.85]) {
        lgStone.push(makeCylinder(0.28, 0.34, 0.28, 8, gx, 0.14, gz));
        lgWood.push(makeCylinder(0.18, 0.21, 3.4, 8, gx, 1.92, gz));
      }
    }
    lgWood.push(
      makeBox(10.6, 0.26, 0.26, 0, 3.52, 1.85),
      makeBox(10.6, 0.26, 0.26, 0, 3.52, -1.85)
    );
    // Flanking grey-plaster temple enclosure walls tying into gate sides
    for (const side of [-1, 1]) {
      lgPlaster.push(makeBox(4.2, 2.4, 0.36, side * 7.2, 1.2, 0));
      addCourtyardStoneLantern(lgStone, lgCore, side * 4.4, 0, 3.6);
    }
    // Lower sweeping 2-tier mossy terracotta roof (12.2m × 6.2m)
    const lgRoof1 = createVietnameseCurvedRoofGeometry(12.2, 6.2, 5.2, 3.4, 1.65, 0.42);
    lgRoof1.translate(0, 3.62, 0);
    lgRoof.push(lgRoof1);
    // Upper central bell-tower gallery (*gác chuông*) with wooden columns & open balustrades
    for (const ux of [-1.8, 1.8]) {
      for (const uz of [-1.25, 1.25]) {
        lgWood.push(makeCylinder(0.13, 0.15, 2.05, 7, ux, 5.95, uz));
      }
    }
    lgWood.push(
      ...createPiercedBalustradeParts(-1.8, 1.25, 1.8, 1.25, 5.05, 0.72, 'con_tien'),
      ...createPiercedBalustradeParts(-1.8, -1.25, 1.8, -1.25, 5.05, 0.72, 'con_tien')
    );
    const lgRoof2 = createHueImperialHipRoofGeometry(5.6, 4.2, 2.4, 0.30, 1.55, 0.34, 8, 5, false);
    lgRoof2.translate(0, 6.95, 0);
    lgRoof.push(lgRoof2);
    lgPlaster.push(makeBox(2.55, 0.18, 0.22, 0, 8.54, 0));
    const lgFin = createRoofFinialSetParts(0, 8.58, 0, 2.3, 0, 0.58, false);
    lgPlaster.push(...lgFin.mainParts, ...lgFin.goldParts);
    const applyLg = (src: THREE.BufferGeometry[], dst: THREE.BufferGeometry[]) => {
      for (const g of src) {
        g.rotateY(facingRotY);
        g.translate(lowerGateLanding.x, lowerGateLanding.topY, lowerGateLanding.z);
        dst.push(g);
      }
    };
    applyLg(lgStone, stoneParts);
    applyLg(lgWood, woodParts);
    applyLg(lgRoof, roofParts);
    applyLg(lgPlaster, plasterParts);
    applyLg(lgCore, lanternCoreParts);
  }

  // 1b. ADD Đền Trung Mid-Slope Pavilion on SW terrace off Landing 1
  const perpSW = new THREE.Vector3(-Math.SQRT1_2, 0, Math.SQRT1_2); // left/SW perpendicular to SE climb
  const dtX = landing1.x + perpSW.x * 8.2;
  const dtZ = landing1.z + perpSW.z * 8.2;
  const dtY = landing1.topY;
  ctx.exclusionCircles.push({ x: dtX, z: dtZ, r: 9.5 });

  const mStone: THREE.BufferGeometry[] = [];
  const mCrimson: THREE.BufferGeometry[] = [];
  const mWood: THREE.BufferGeometry[] = [];
  const mRoof: THREE.BufferGeometry[] = [];
  const mGold: THREE.BufferGeometry[] = [];
  const mBronze: THREE.BufferGeometry[] = [];
  const mLantern: THREE.BufferGeometry[] = [];
  const mCore: THREE.BufferGeometry[] = [];

  // Connecting terrace slab deeply skirted -5.5m into hillside
  mStone.push(makeBox(11.6, 6.5, 9.0, 0, -3.25, 0));
  mStone.push(makeBox(4.8, 4.5, 4.0, 5.8, -2.25, 0)); // walkway bridge to Landing 1
  const mFloorY = 0.55;
  mStone.push(makeBox(8.6, 0.55, 6.2, -0.5, 0.275, -0.4));
  const mH = 3.2;
  for (const px of [-3.6, -1.2, 1.2, 3.6]) {
    for (const pz of [-2.8, 2.0]) {
      mWood.push(makeCylinder(0.17, 0.20, mH, 8, px - 0.5, mFloorY + mH * 0.5, pz));
      mStone.push(makeCylinder(0.26, 0.30, 0.22, 8, px - 0.5, mFloorY + 0.11, pz));
    }
  }
  mWood.push(makeBox(7.2, mH * 0.86, 0.26, -0.5, mFloorY + mH * 0.43, -2.65));
  mWood.push(makeBox(0.26, mH * 0.86, 4.6, -4.0, mFloorY + mH * 0.43, -0.4));
  mWood.push(makeBox(0.26, mH * 0.86, 4.6, 3.0, mFloorY + mH * 0.43, -0.4));
  mCrimson.push(makeBox(2.8, 0.95, 1.0, -0.5, mFloorY + 0.475, -1.75));
  mGold.push(makeBox(3.0, 0.14, 1.12, -0.5, mFloorY + 0.98, -1.75));
  mLantern.push(
    createRibbedLanternShellGeometry(0.20, 0.30, 8, 6).translate(-2.3, mFloorY + mH - 0.46, 2.25),
    createRibbedLanternShellGeometry(0.20, 0.30, 8, 6).translate(1.3, mFloorY + mH - 0.46, 2.25)
  );
  mCore.push(
    createLanternCoreGeometry(0.12, 0.19).translate(-2.3, mFloorY + mH - 0.46, 2.25),
    createLanternCoreGeometry(0.12, 0.19).translate(1.3, mFloorY + mH - 0.46, 2.25)
  );
  const dtRoof1 = createVietnameseCurvedRoofGeometry(10.6, 7.6, 6.4, 3.2, 1.65, 0.38);
  dtRoof1.translate(-0.5, mFloorY + mH, -0.4);
  mRoof.push(dtRoof1);
  const dtRoof2 = createHueImperialHipRoofGeometry(7.6, 5.2, 3.4, 0.30, 1.85, 0.34, 8, 5, false);
  dtRoof2.translate(-0.5, mFloorY + mH + 1.45, -0.4);
  mRoof.push(dtRoof2);
  mStone.push(makeBox(3.55, 0.18, 0.22, -0.5, mFloorY + mH + 3.34, -0.4));
  const dtFin = createRoofFinialSetParts(-0.5, mFloorY + mH + 3.38, -0.4, 3.25, 0, 0.62, false);
  mStone.push(...dtFin.mainParts, ...dtFin.goldParts);

  // Paired green-stone courtyard lanterns flanking Đền Trung terrace
  addCourtyardStoneLantern(mStone, mCore, -3.8, 0, 3.35);
  addCourtyardStoneLantern(mStone, mCore, 2.8, 0, 3.35);

  const dtCenser = createBronzeIncenseTripodParts(-0.5, 0, 3.35, 0.85);
  mStone.push(...dtCenser.limestoneParts);
  mBronze.push(...dtCenser.bronzeParts);
  mGold.push(...dtCenser.goldParts);

  const applyMid = (src: THREE.BufferGeometry[], dst: THREE.BufferGeometry[]) => {
    for (const g of src) {
      g.rotateY(facingRotY);
      g.translate(dtX, dtY, dtZ);
      dst.push(g);
    }
  };
  applyMid(mStone, stoneParts);
  applyMid(mCrimson, crimsonParts);
  applyMid(mWood, woodParts);
  applyMid(mRoof, roofParts);
  applyMid(mGold, goldParts);
  applyMid(mBronze, bronzeParts);
  applyMid(mLantern, lanternParts);
  applyMid(mCore, lanternCoreParts);

  const dtPlaquePos = new THREE.Vector3(-0.5, mFloorY + 2.85, 2.22)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), facingRotY)
    .add(new THREE.Vector3(dtX, dtY, dtZ));
  const dtPlaque = createSignagePlaqueMesh(
    { text: 'ĐỀN TRUNG', subText: 'HÙNG VƯƠNG TỔ MIẾU', style: 'royal', width: 2.6, height: 0.72, depth: 0.14 },
    ctx
  );
  dtPlaque.name = 'DenTrungPlaque';
  dtPlaque.position.copy(dtPlaquePos);
  dtPlaque.rotation.y = facingRotY;
  group.add(dtPlaque);

  // 1c. ADD Đền Giếng Curved-Roof Shrine & Round Emerald Jade Well (*Giếng Ngọc*) at (-160, -175)
  const dgX = -160.0;
  const dgZ = -175.0;
  const dgY = ctx.getHeight(dgX, dgZ);
  const dgRotY = facingRotY;
  const dgStone: THREE.BufferGeometry[] = [];
  const dgCrimson: THREE.BufferGeometry[] = [];
  const dgWood: THREE.BufferGeometry[] = [];
  const dgRoof: THREE.BufferGeometry[] = [];
  const dgGold: THREE.BufferGeometry[] = [];
  const dgBronze: THREE.BufferGeometry[] = [];
  const dgLantern: THREE.BufferGeometry[] = [];
  const dgCore: THREE.BufferGeometry[] = [];
  const dgWater: THREE.BufferGeometry[] = [];

  // Skirted foothill terrace (15.0m x 12.0m)
  dgStone.push(makeBox(15.0, 5.2, 12.0, 0, -2.0, 0));
  const dgFloorY = 0.60;
  dgStone.push(
    ...createPiercedBalustradeParts(-7.1, -5.6, 7.1, -5.6, dgFloorY, 0.85, 'lotus_stone'),
    ...createPiercedBalustradeParts(-7.1, -5.6, -7.1, 5.6, dgFloorY, 0.85, 'lotus_stone'),
    ...createPiercedBalustradeParts(7.1, -5.6, 7.1, 5.6, dgFloorY, 0.85, 'lotus_stone')
  );

  // Round Emerald Jade Well (*Giếng Ngọc*, r = 2.2m) on front-right side of courtyard
  const wellX = 3.2;
  const wellZ = 1.6;
  const wellCurb = new THREE.TorusGeometry(2.25, 0.34, 6, 16);
  wellCurb.rotateX(Math.PI * 0.5);
  wellCurb.translate(wellX, dgFloorY + 0.34, wellZ);
  dgStone.push(wellCurb);
  dgWater.push(makeCylinder(2.12, 2.12, 0.16, 16, wellX, dgFloorY + 0.26, wellZ));

  // Đền Giếng Curved-Roof Shrine beside the jade well
  const shX = -2.4;
  const shZ = -0.8;
  dgStone.push(makeBox(7.8, 0.52, 5.8, shX, dgFloorY + 0.26, shZ));
  const shBaseY = dgFloorY + 0.52;
  const shH = 3.1;
  for (const px of [-3.2, -1.1, 1.1, 3.2]) {
    for (const pz of [-2.2, 2.2]) {
      dgWood.push(makeCylinder(0.16, 0.19, shH, 8, shX + px, shBaseY + shH * 0.5, shZ + pz));
      dgStone.push(makeCylinder(0.25, 0.29, 0.20, 8, shX + px, shBaseY + 0.10, shZ + pz));
    }
  }
  dgWood.push(makeBox(6.4, shH * 0.85, 0.24, shX, shBaseY + shH * 0.42, shZ - 2.1));
  dgWood.push(makeBox(0.24, shH * 0.85, 4.2, shX - 3.1, shBaseY + shH * 0.42, shZ));
  dgWood.push(makeBox(0.24, shH * 0.85, 4.2, shX + 3.1, shBaseY + shH * 0.42, shZ));
  dgCrimson.push(makeBox(2.4, 0.88, 0.92, shX, shBaseY + 0.44, shZ - 1.25));
  dgGold.push(makeBox(2.55, 0.14, 1.04, shX, shBaseY + 0.92, shZ - 1.25));
  dgLantern.push(
    createRibbedLanternShellGeometry(0.20, 0.28, 8, 6).translate(shX - 1.8, shBaseY + shH - 0.44, shZ + 2.4),
    createRibbedLanternShellGeometry(0.20, 0.28, 8, 6).translate(shX + 1.8, shBaseY + shH - 0.44, shZ + 2.4)
  );
  dgCore.push(
    createLanternCoreGeometry(0.12, 0.18).translate(shX - 1.8, shBaseY + shH - 0.44, shZ + 2.4),
    createLanternCoreGeometry(0.12, 0.18).translate(shX + 1.8, shBaseY + shH - 0.44, shZ + 2.4)
  );
  const dgRoof1 = createVietnameseCurvedRoofGeometry(9.6, 7.2, 5.6, 3.0, 1.55, 0.38);
  dgRoof1.translate(shX, shBaseY + shH, shZ);
  dgRoof.push(dgRoof1);
  const dgRoof2 = createHueImperialHipRoofGeometry(6.8, 4.8, 3.0, 0.30, 1.75, 0.34, 8, 5, false);
  dgRoof2.translate(shX, shBaseY + shH + 1.38, shZ);
  dgRoof.push(dgRoof2);
  dgStone.push(makeBox(3.15, 0.18, 0.22, shX, shBaseY + shH + 3.17, shZ));
  const dgFin = createRoofFinialSetParts(shX, shBaseY + shH + 3.21, shZ, 2.85, 0, 0.58, false);
  dgStone.push(...dgFin.mainParts, ...dgFin.goldParts);
  addCourtyardStoneLantern(dgStone, dgCore, -5.6, dgFloorY, 4.2);
  addCourtyardStoneLantern(dgStone, dgCore, 5.6, dgFloorY, 4.2);

  const dgCenser = createBronzeIncenseTripodParts(shX, dgFloorY, shZ + 3.65, 0.95);
  dgStone.push(...dgCenser.limestoneParts);
  dgBronze.push(...dgCenser.bronzeParts);
  dgGold.push(...dgCenser.goldParts);
  const dgSmokeWorld = new THREE.Vector3(shX, dgCenser.smokeY, shZ + 3.65)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), dgRotY)
    .add(new THREE.Vector3(dgX, dgY, dgZ));
  smokeSources.push({ x: dgSmokeWorld.x, y: dgSmokeWorld.y, z: dgSmokeWorld.z, scale: 0.95 });

  const applyDg = (src: THREE.BufferGeometry[], dst: THREE.BufferGeometry[]) => {
    for (const g of src) {
      g.rotateY(dgRotY);
      g.translate(dgX, dgY, dgZ);
      dst.push(g);
    }
  };
  applyDg(dgStone, stoneParts);
  applyDg(dgCrimson, crimsonParts);
  applyDg(dgWood, woodParts);
  applyDg(dgRoof, roofParts);
  applyDg(dgGold, goldParts);
  applyDg(dgBronze, bronzeParts);
  applyDg(dgLantern, lanternParts);
  applyDg(dgCore, lanternCoreParts);
  applyDg(dgWater, jadeWaterParts);

  const dgPlaquePos = new THREE.Vector3(shX, shBaseY + 2.72, shZ + 2.38)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), dgRotY)
    .add(new THREE.Vector3(dgX, dgY, dgZ));
  const dgPlaque = createSignagePlaqueMesh(
    { text: 'ĐỀN GIẾNG', subText: 'GIẾNG NGỌC', style: 'royal', width: 2.5, height: 0.68, depth: 0.14 },
    ctx
  );
  dgPlaque.name = 'DenGiengPlaque';
  dgPlaque.position.copy(dgPlaquePos);
  dgPlaque.rotation.y = dgRotY;
  group.add(dgPlaque);

  // 2. AUTHENTIC Cổng Nghi Môn Đền Thượng (ref 79_den_thuong_den_hung.jpg):
  //    3-arch grey-plaster masonry gate + 4 square couplet pillars + 2 polychrome Guardian Warrior relief panels
  //    flanking the main arch + "南越肇祖" inscription with golden dragon + grey-plaster Lưỡng Long Chầu Nguyệt on top!
  const nghiX = nghiLanding.x;
  const nghiZ = nghiLanding.z;
  const nghiY = nghiLanding.topY;
  const nStone: THREE.BufferGeometry[] = [];
  const nPlaster: THREE.BufferGeometry[] = [];
  const nGold: THREE.BufferGeometry[] = [];
  const nLantern: THREE.BufferGeometry[] = [];
  const nLanternCore: THREE.BufferGeometry[] = [];

  // 3-arch grey-plaster masonry gate body (tall central arch + 2 flanking side arches)
  const midArch = createArchedWallGeometry(3.30, 5.25, 0.96, 2.18, 3.65);
  nPlaster.push(midArch);
  for (const side of [-1, 1]) {
    const sideArch = createArchedWallGeometry(2.15, 4.05, 0.86, 1.32, 2.68);
    sideArch.translate(side * 2.72, 0, 0);
    nPlaster.push(sideArch);
    // Stepped grey-plaster cornice caps over side arches
    nPlaster.push(
      makeBox(2.35, 0.22, 1.04, side * 2.72, 4.16, 0),
      makeBox(2.10, 0.24, 0.94, side * 2.72, 4.38, 0)
    );
  }

  // FIX DH-02: Tall inner couplet pillars rising ABOVE gate pediment (7.35m) + clean flat crown with grand grey-plaster Lưỡng Long Chầu Nguyệt (ref 79!)
  for (const [px, colH] of [
    [-3.85, 5.65],
    [-1.65, 7.35],
    [1.65, 7.35],
    [3.85, 5.65]
  ]) {
    nStone.push(makeBox(0.92, 0.85, 0.96, px, 0.425, 0));
    nPlaster.push(makeBox(0.68, colH, 0.72, px, 0.85 + colH * 0.5, 0));
    // Vertical recessed couplet border molding on front face of each pillar
    nStone.push(makeBox(0.38, colH * 0.62, 0.08, px, 0.85 + colH * 0.45, 0.37));
    if (Math.abs(px) > 2.5) {
      nStone.push(makeBox(0.84, 0.24, 0.84, px, 0.85 + colH + 0.12, 0));
      nStone.push(...createGuardianBeastParts(px, 0.85 + colH + 0.24, 0, 0, 0.92, 'nghe'));
    } else {
      nPlaster.push(...createLotusFinialParts(px, 0.85 + colH, 0, 0.98));
    }
  }

  // Clean flat pediment cornice crowning central arch + bold grey-plaster Lưỡng Long Chầu Nguyệt (NO thick stepped pyramid!)
  nPlaster.push(makeBox(3.95, 0.34, 1.18, 0, 5.42, 0));
  const nghiFin = createRoofFinialSetParts(0, 5.64, 0, 3.9, 0, 1.18, false);
  nPlaster.push(...nghiFin.mainParts, ...nghiFin.goldParts);

  // Sculpted golden dragon arching right above the "南越肇祖" inscription tablet
  const archDragonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.25, 4.95, 0.56),
    new THREE.Vector3(-0.62, 5.18, 0.60),
    new THREE.Vector3(0, 5.06, 0.62),
    new THREE.Vector3(0.62, 5.18, 0.60),
    new THREE.Vector3(1.25, 4.95, 0.56)
  ]);
  nGold.push(new THREE.TubeGeometry(archDragonCurve, 10, 0.065, 5, false));
  nGold.push(new THREE.SphereGeometry(0.11, 7, 5).translate(0, 5.12, 0.64));

  for (const side of [-1, 1]) {
    nLantern.push(createRibbedLanternShellGeometry(0.20, 0.28, 8, 5).translate(side * 2.72, 3.65, 0.54));
    nLanternCore.push(createLanternCoreGeometry(0.12, 0.18).translate(side * 2.72, 3.65, 0.54));
  }

  const applyNghiTransform = (src: THREE.BufferGeometry[], dst: THREE.BufferGeometry[]) => {
    for (const g of src) {
      g.rotateY(facingRotY);
      g.translate(nghiX, nghiY, nghiZ);
      dst.push(g);
    }
  };
  applyNghiTransform(nStone, stoneParts);
  applyNghiTransform(nPlaster, plasterParts);
  applyNghiTransform(nGold, goldParts);
  applyNghiTransform(nLantern, lanternParts);
  applyNghiTransform(nLanternCore, lanternCoreParts);

  // 2 Polychrome Guardian Warrior (*Võ Sĩ / Hộ Pháp*) relief panels flanking the main arch!
  for (const side of [-1, 1]) {
    const warPos = new THREE.Vector3(side * 1.65, 2.28, 0.42)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), facingRotY)
      .add(new THREE.Vector3(nghiX, nghiY, nghiZ));
    const warriorPanel = createSignagePlaqueMesh(
      {
        text: 'HỘ PHÁP',
        subText: 'VÕ SĨ',
        style: 'lacquer_mural',
        motifSeed: side < 0 ? 791 : 792,
        width: 0.66,
        height: 1.65,
        depth: 0.08
      },
      ctx
    );
    warriorPanel.name = `DenHungNghiMonWarrior_${side < 0 ? 'Left' : 'Right'}`;
    warriorPanel.position.copy(warPos);
    warriorPanel.rotation.y = facingRotY;
    group.add(warriorPanel);
  }
  // FIX DH-02 & DH-05: 2 Sculpted 3D Polychrome Guardian Warriors (*Võ Tướng / Hộ Pháp*) flanking central arch +
  // vertical black-on-white Han couplet strips (*Câu đối*) on all 4 pillars of Cổng Đền Thượng (ref 79!)
  const nghiPolyParts: THREE.BufferGeometry[] = [];
  const paintNghi = (g: THREE.BufferGeometry, hex: string) => {
    const c = new THREE.Color(hex);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let vi = 0; vi < n; vi++) {
      arr[vi * 3] = c.r;
      arr[vi * 3 + 1] = c.g;
      arr[vi * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    g.rotateY(facingRotY);
    g.translate(nghiX, nghiY, nghiZ);
    nghiPolyParts.push(g);
  };
  for (const side of [-1, 1]) {
    const wx = side * 1.38;
    const wz = 0.56;
    // Warrior crimson armored chest & skirt + indigo sash + gilded helmet + upright halberd spear
    paintNghi(makeBox(0.38, 0.76, 0.14, wx, 1.85, wz), '#b3342c');
    paintNghi(makeBox(0.42, 0.18, 0.16, wx, 1.56, wz + 0.02), '#3c6e8f');
    paintNghi(new THREE.SphereGeometry(0.14, 6, 5).translate(wx, 2.38, wz + 0.02), '#cfa13a');
    paintNghi(makeCylinder(0.025, 0.028, 1.65, 5, wx + side * 0.24, 1.98, wz + 0.06), '#cfa13a');
  }
  for (const [px, colH] of [[-3.85, 5.65], [-1.65, 7.35], [1.65, 7.35], [3.85, 5.65]]) {
    // Crisp white couplet tablet with vertical ink-black Han calligraphy bars on front face of each pillar
    paintNghi(makeBox(0.28, colH * 0.56, 0.03, px, 0.85 + colH * 0.45, 0.42), '#ece8dc');
    for (let ch = 0; ch < 6; ch++) {
      const cy = 0.85 + colH * (0.24 + ch * 0.085);
      paintNghi(makeBox(0.14, 0.14, 0.035, px, cy, 0.44), '#231f1b');
    }
  }
  const nghiPolyMat = ctx.materialLib?.getOrCreateStandard({
    vertexColors: true,
    roughness: 0.80,
    bumpMap: ctx.materials.whitePlaster?.bumpMap ?? ctx.materials.stone?.bumpMap ?? null,
    bumpScale: 0.03
  }) ?? new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.80,
    bumpMap: ctx.materials.whitePlaster?.bumpMap ?? ctx.materials.stone?.bumpMap ?? null,
    bumpScale: 0.03
  });
  ctx.extraMaterials.push(nghiPolyMat);
  group.add(new THREE.Mesh(mergeNormalized(nghiPolyParts), nghiPolyMat));

  // FIX DH-02: Traditional right-to-left "祖 肇 越 南" (*NAM VIỆT TRIỆU TỔ*) inscription plaque above central arch (ref 79!)
  const nghiPlaquePos = new THREE.Vector3(0, 4.46, 0.52)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), facingRotY)
    .add(new THREE.Vector3(nghiX, nghiY, nghiZ));
  const nghiPlaque = createSignagePlaqueMesh(
    {
      text: '祖 肇 越 南',
      subText: 'NAM VIỆT TRIỆU TỔ',
      style: 'stone',
      bgColor: '#c9c4b8',
      textColor: '#3a2b1c',
      borderColor: '#9c7e3a',
      width: 2.85,
      height: 0.78,
      depth: 0.14
    },
    ctx
  );
  nghiPlaque.name = 'DenHungNghiMonPlaque';
  nghiPlaque.position.copy(nghiPlaquePos);
  nghiPlaque.rotation.y = facingRotY;
  group.add(nghiPlaque);

  // 3. EXPANDED Đền Thượng (22m x 17m Courtyard + Open-Clerestory Lattice Windows + Tapered Obelisk Cột Đá Thề)
  const dStone: THREE.BufferGeometry[] = [];
  const dLaterite: THREE.BufferGeometry[] = [];
  const dCrimson: THREE.BufferGeometry[] = [];
  const dWood: THREE.BufferGeometry[] = [];
  const dRoof: THREE.BufferGeometry[] = [];
  const dGold: THREE.BufferGeometry[] = [];
  const dBronze: THREE.BufferGeometry[] = [];
  const dLantern: THREE.BufferGeometry[] = [];
  const dLanternCore: THREE.BufferGeometry[] = [];
  const dVoid: THREE.BufferGeometry[] = [];

  // Expanded 22m x 17m courtyard platform (top at yBase + 1.85m, skirted -4.5m down)
  const courtH = courtTop + 4.5;
  dStone.push(makeBox(22.0, courtH, 17.0, 0, -4.5 + courtH * 0.5, 1.5));
  dLaterite.push(makeBox(22.4, 0.45, 17.4, 0, courtTop - 0.25, 1.5));

  // Connected `lotus_stone` perimeter balustrade around 22m x 17m courtyard
  dStone.push(
    ...createPiercedBalustradeParts(-10.6, -6.6, 10.6, -6.6, courtTop, 0.92, 'lotus_stone'),
    ...createPiercedBalustradeParts(-10.6, -6.6, -10.6, 9.6, courtTop, 0.92, 'lotus_stone'),
    ...createPiercedBalustradeParts(10.6, -6.6, 10.6, 9.6, courtTop, 0.92, 'lotus_stone'),
    ...createPiercedBalustradeParts(-10.6, 9.6, -3.2, 9.6, courtTop, 0.92, 'lotus_stone'),
    ...createPiercedBalustradeParts(3.2, 9.6, 10.6, 9.6, courtTop, 0.92, 'lotus_stone')
  );

  // Temple raised stone dais + sculpted dragon balustrades
  dStone.push(makeBox(13.8, 1.15, 8.8, 0, courtTop + 0.575, -1.2));
  for (let s = 0; s < 5; s++) {
    dStone.push(makeBox(4.8, 0.28, 0.65, 0, courtTop + 0.14 + s * 0.22, 3.65 - s * 0.42));
  }
  dStone.push(
    ...createCarvedDragonBalustradeParts(-2.65, courtTop + 0.05, 4.15, -2.65, courtTop + 1.15, 2.1, 0.98),
    ...createCarvedDragonBalustradeParts(2.65, courtTop + 0.05, 4.15, 2.65, courtTop + 1.15, 2.1, 0.98)
  );

  const floorY = courtTop + 1.15;
  const hallH = 4.15;
  for (const px of [-5.2, -2.6, 0, 2.6, 5.2]) {
    for (const pz of [-4.0, 1.6]) {
      if (px === 0 && pz > 0) continue;
      dWood.push(makeCylinder(0.22, 0.25, hallH, 10, px, floorY + hallH * 0.5, pz));
      dStone.push(makeCylinder(0.32, 0.38, 0.26, 10, px, floorY + 0.13, pz));
    }
  }
  dWood.push(makeBox(0.32, hallH * 0.88, 4.8, -4.85, floorY + hallH * 0.44, -1.2));
  dWood.push(makeBox(0.32, hallH * 0.88, 4.8, 4.85, floorY + hallH * 0.44, -1.2));
  dWood.push(makeBox(9.8, hallH * 0.88, 0.32, 0, floorY + hallH * 0.44, -3.55));
  for (const side of [-1, 1]) {
    dWood.push(makeBox(2.55, hallH * 0.86, 0.24, side * 3.65, floorY + hallH * 0.43, 1.15));
    dWood.push(makeBox(1.12, hallH * 0.78, 0.12, side * 2.08, floorY + hallH * 0.39, 1.55, side * -0.58));
    dGold.push(makeBox(0.32, 2.65, 0.08, side * 2.55, floorY + 2.05, 1.78));
    dCrimson.push(makeBox(0.22, 2.45, 0.10, side * 2.55, floorY + 2.05, 1.80));
    // Carved green-stone courtyard lanterns flanking Đền Thượng sanctuary
    addCourtyardStoneLantern(dStone, dLanternCore, side * 5.8, courtTop, 6.2);
  }
  dWood.push(makeBox(10.8, 0.28, 5.8, 0, floorY + hallH - 0.10, -1.2));

  // Readable "KÍNH THIÊN LĨNH ĐIỆN" plaque over Đền Thượng front portal
  const ktldPlaquePos = new THREE.Vector3(0, floorY + 3.45, 1.78)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), facingRotY)
    .add(new THREE.Vector3(cx, yBase, cz));
  const ktldPlaque = createSignagePlaqueMesh(
    { text: 'KÍNH THIÊN LĨNH ĐIỆN', subText: 'ĐỀN THƯỢNG — HÙNG VƯƠNG', style: 'royal', width: 3.5, height: 0.86, depth: 0.16 },
    ctx
  );
  ktldPlaque.name = 'DenThuongHoanhPhiPlaque';
  ktldPlaque.position.copy(ktldPlaquePos);
  ktldPlaque.rotation.y = facingRotY;
  group.add(ktldPlaque);

  // Sacred Đền Thượng *Hậu Cung* Interior Altar + 3D Đông Sơn Drum + Sculpted Bronze Cranes on Tortoises
  dCrimson.push(makeBox(4.4, 1.12, 1.25, 0, floorY + 0.56, -2.35));
  dGold.push(makeBox(4.56, 0.14, 1.38, 0, floorY + 1.14, -2.35));
  dGold.push(makeBox(3.6, 0.68, 0.10, 0, floorY + 0.62, -1.70));
  dCrimson.push(makeBox(1.95, 2.15, 0.85, 0, floorY + 2.18, -2.68));
  dGold.push(makeBox(1.65, 1.82, 0.16, 0, floorY + 2.15, -2.42));
  dGold.push(makeBox(0.68, 1.15, 0.14, 0, floorY + 1.86, -2.22));
  // 3D Đông Sơn Drum on timber stand
  dWood.push(makeBox(0.95, 0.44, 0.72, 0, floorY + 0.22, -0.85));
  dBronze.push(...createDongSonDrum3DParts(0, floorY + 0.44, -0.85, 0.42));
  dBronze.push(makeCylinder(0.24, 0.18, 0.36, 8, 0, floorY + 1.38, -1.92));

  for (const side of [-1, 1]) {
    // Sculpted bronze cranes standing on tortoises (*Hạc chầu quy*)
    dBronze.push(...createBronzeCraneOnTortoiseParts(side * 1.55, floorY, -1.55, side > 0 ? -0.25 : 0.25, 1.0));
    // Paired golden ceremonial parasols (*Tàn Lọng Vàng*)
    dGold.push(makeCylinder(0.04, 0.05, 2.65, 6, side * 2.65, floorY + 1.32, -2.2));
    dGold.push(makeCylinder(0.58, 0.68, 0.34, 8, side * 2.65, floorY + 2.68, -2.2));
    // FIX DH-04: Retained only solemn altar bronze oil lamps (removed 4 ahistorical Hội An silk lanterns from Đền Thượng eaves!)
    dBronze.push(makeCylinder(0.09, 0.14, 0.26, 8, side * 1.05, floorY + 1.34, -1.92));
    dLanternCore.push(new THREE.SphereGeometry(0.14, 8, 8).translate(side * 1.05, floorY + 1.58, -1.92));
  }
  const sanctumLightPos = new THREE.Vector3(0, floorY + 2.4, -1.2).applyAxisAngle(new THREE.Vector3(0, 1, 0), facingRotY);
  const denThuongLight = new THREE.PointLight('#ffcc6e', 2.2, 16, 1.5);
  denThuongLight.position.set(cx + sanctumLightPos.x, yBase + sanctumLightPos.y, cz + sanctumLightPos.z);
  group.add(denThuongLight);

  // Lower curved terracotta roof
  const lowRoof = createVietnameseCurvedRoofGeometry(14.8, 9.6, 9.8, 4.8, 2.35, 0.42);
  lowRoof.translate(0, floorY + hallH + 0.04, -1.2);
  dRoof.push(lowRoof);

  // Upper Clerestory Tier in dark ironwood with OPEN LATTICE WINDOWS
  const upperHallY = floorY + hallH + 1.45;
  const upperHallH = 1.90;
  for (const ux of [-4.2, -2.1, 0, 2.1, 4.2]) {
    for (const uz of [-3.2, 0.8]) {
      dWood.push(makeBox(0.22, upperHallH, 0.22, ux, upperHallY + upperHallH * 0.5, uz));
    }
  }
  dVoid.push(makeBox(7.8, upperHallH * 0.82, 3.3, 0, upperHallY + upperHallH * 0.5, -1.2));
  for (const zSide of [-3.2, 0.8]) {
    dWood.push(makeBox(8.6, 0.22, 0.20, 0, upperHallY + 0.11, zSide));
    dWood.push(makeBox(8.6, 0.22, 0.20, 0, upperHallY + upperHallH - 0.11, zSide));
    for (const bx of [-3.15, -1.05, 1.05, 3.15]) {
      dWood.push(makeBox(1.85, 0.06, 0.08, bx, upperHallY + upperHallH * 0.5, zSide));
      dWood.push(makeBox(0.06, upperHallH * 0.78, 0.08, bx, upperHallY + upperHallH * 0.5, zSide));
      const ring = new THREE.TorusGeometry(0.42, 0.045, 5, 8);
      ring.translate(bx, upperHallY + upperHallH * 0.5, zSide);
      dWood.push(ring);
    }
  }
  for (const xSide of [-4.2, 4.2]) {
    dWood.push(makeBox(0.20, 0.22, 4.2, xSide, upperHallY + 0.11, -1.2));
    dWood.push(makeBox(0.20, 0.22, 4.2, xSide, upperHallY + upperHallH - 0.11, -1.2));
    for (const bz of [-2.2, -0.2]) {
      dWood.push(makeBox(0.08, 0.06, 1.75, xSide, upperHallY + upperHallH * 0.5, bz));
      dWood.push(makeBox(0.08, upperHallH * 0.78, 0.06, xSide, upperHallY + upperHallH * 0.5, bz));
    }
  }
  dWood.push(makeBox(9.2, 0.22, 4.8, 0, upperHallY + upperHallH - 0.04, -1.2));

  const highRoof = createHueImperialHipRoofGeometry(11.6, 7.0, 4.6, 0.34, 2.65, 0.38, 10, 6, false);
  highRoof.translate(0, upperHallY + upperHallH + 0.02, -1.2);
  dRoof.push(highRoof);

  const crestY = upperHallY + upperHallH + 2.70;
  dStone.push(makeBox(4.8, 0.22, 0.24, 0, crestY, -1.2));
  const dtUpperFin = createRoofFinialSetParts(0, crestY + 0.06, -1.2, 4.4, 0, 0.78, false);
  dStone.push(...dtUpperFin.mainParts, ...dtUpperFin.goldParts);

  // Monumental Sculpted Bronze *Đỉnh Đồng* Tripod Censer in front courtyard + GPU Incense Smoke
  const censerZ = 6.6;
  const dhCenser = createBronzeIncenseTripodParts(0, courtTop, censerZ, 1.38);
  dStone.push(...dhCenser.limestoneParts);
  dBronze.push(...dhCenser.bronzeParts);
  dGold.push(...dhCenser.goldParts);
  const dhSmokeWorld = new THREE.Vector3(0, dhCenser.smokeY, censerZ)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), facingRotY)
    .add(new THREE.Vector3(cx, yBase, cz));
  smokeSources.push({ x: dhSmokeWorld.x, y: dhSmokeWorld.y, z: dhSmokeWorld.z, scale: 1.25 });

  // 4. Ancient Weathered *Cột Đá Thề* (Natural Sculpted Stone Oath Pillar on Stepped Plinth) on West Terrace
  const oathX = -7.4;
  const oathZ = 5.4;
  dStone.push(makeBox(1.85, 0.36, 1.85, oathX, courtTop + 0.18, oathZ));
  dStone.push(makeBox(1.22, 0.30, 1.22, oathX, courtTop + 0.51, oathZ));
  const oathPillar = createSculptedRockGeometry(918, 0.44, 1.15, 0.42, 2);
  oathPillar.translate(oathX, courtTop + 1.65, oathZ);
  dStone.push(oathPillar);
  // Low square carved stone fence surrounding Cột Đá Thề
  const fOff = 1.65;
  dStone.push(
    ...createPiercedBalustradeParts(oathX - fOff, oathZ - fOff, oathX + fOff, oathZ - fOff, courtTop, 0.62, 'lotus_stone'),
    ...createPiercedBalustradeParts(oathX - fOff, oathZ - fOff, oathX - fOff, oathZ + fOff, courtTop, 0.62, 'lotus_stone'),
    ...createPiercedBalustradeParts(oathX + fOff, oathZ - fOff, oathX + fOff, oathZ + fOff, courtTop, 0.62, 'lotus_stone'),
    ...createPiercedBalustradeParts(oathX - fOff, oathZ + fOff, oathX - 0.65, oathZ + fOff, courtTop, 0.62, 'lotus_stone'),
    ...createPiercedBalustradeParts(oathX + 0.65, oathZ + fOff, oathX + fOff, oathZ + fOff, courtTop, 0.62, 'lotus_stone')
  );

  const applyTempleTransform = (src: THREE.BufferGeometry[], dst: THREE.BufferGeometry[]) => {
    for (const g of src) {
      g.rotateY(facingRotY);
      g.translate(cx, yBase, cz);
      dst.push(g);
    }
  };
  applyTempleTransform(dStone, stoneParts);
  applyTempleTransform(dLaterite, lateriteParts);
  applyTempleTransform(dCrimson, crimsonParts);
  applyTempleTransform(dWood, woodParts);
  applyTempleTransform(dRoof, roofParts);
  applyTempleTransform(dGold, goldParts);
  applyTempleTransform(dBronze, bronzeParts);
  applyTempleTransform(dLantern, lanternParts);
  applyTempleTransform(dLanternCore, lanternCoreParts);
  applyTempleTransform(dVoid, voidParts);

  // 5. AUTHENTIC *Hùng Vương Lăng* (Tomb of the 6th Hung King — ref 10_den_hung_nghia_linh.jpg):
  //    Square mossy white-grey plastered mausoleum, 4 arched portals with Hổ Phù relief keystones,
  //    4 corner Hán couplet pilasters, "雄王陵" upper plaque, 2-tier roof with 4 white-grey plaster
  //    dragons crawling down all 4 hip ridges, pierced octagonal-flower stone balustrade & square stone censer!
  const tombLocal = new THREE.Vector3(16.6, 0, 1.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), facingRotY);
  const tombX = cx + tombLocal.x;
  const tombZ = cz + tombLocal.z;
  const tombY = ctx.getHeight(tombX, tombZ);
  ctx.exclusionCircles.push({ x: tombX, z: tombZ, r: 10.0 });

  const tStone: THREE.BufferGeometry[] = [];
  const tPlaster: THREE.BufferGeometry[] = [];
  const tLaterite: THREE.BufferGeometry[] = [];
  const tRoof: THREE.BufferGeometry[] = [];
  const tGold: THREE.BufferGeometry[] = [];
  const tLantern: THREE.BufferGeometry[] = [];
  const tLanternCore: THREE.BufferGeometry[] = [];

  const tPlatTop = 1.4;
  const tPlatH = tPlatTop + 5.5;
  tStone.push(makeBox(10.6, tPlatH, 10.6, 0, -5.5 + tPlatH * 0.5, 0));
  tLaterite.push(makeBox(11.0, 0.36, 11.0, 0, tPlatTop - 0.18, 0));

  // Pierced octagonal-flower stone balustrade (`lotus_stone`) surrounding Hùng Vương Lăng
  tStone.push(
    ...createPiercedBalustradeParts(-5.0, -5.0, 5.0, -5.0, tPlatTop, 1.05, 'lotus_stone'),
    ...createPiercedBalustradeParts(-5.0, -5.0, -5.0, 5.0, tPlatTop, 1.05, 'lotus_stone'),
    ...createPiercedBalustradeParts(5.0, -5.0, 5.0, 5.0, tPlatTop, 1.05, 'lotus_stone'),
    ...createPiercedBalustradeParts(-5.0, 5.0, -1.9, 5.0, tPlatTop, 1.05, 'lotus_stone'),
    ...createPiercedBalustradeParts(1.9, 5.0, 5.0, 5.0, tPlatTop, 1.05, 'lotus_stone')
  );
  for (const side of [-1, 1]) {
    tStone.push(makeBox(0.84, 0.65, 0.84, side * 1.55, tPlatTop + 0.325, 5.05));
    tStone.push(...createGuardianBeastParts(side * 1.55, tPlatTop + 0.65, 5.05, 0, 0.90, 'kylan'));
    addCourtyardStoneLantern(tStone, tLanternCore, side * 3.6, tPlatTop, 3.6);
  }

  // Square mossy white-grey plastered mausoleum centered at (0, tBaseY, -0.4)
  const tombCenterZ = -0.4;
  const tBaseY = tPlatTop + 0.36;
  const tombHalf = 2.30;
  const tombWallH = 3.45;
  tStone.push(makeBox(5.8, 0.36, 5.8, 0, tPlatTop + 0.18, tombCenterZ));

  // 4 Arched Portals on all 4 cardinal sides + sculpted Hổ Phù (tiger-mask) relief keystones!
  for (let sideIdx = 0; sideIdx < 4; sideIdx++) {
    const rot = sideIdx * Math.PI * 0.5;
    const archWall = createArchedWallGeometry(tombHalf * 2.0, tombWallH, 0.52, 2.05, 2.48);
    archWall.translate(0, 0, tombHalf - 0.16);
    archWall.rotateY(rot);
    archWall.translate(0, tBaseY, tombCenterZ);
    tPlaster.push(archWall);

    // Sculpted Hổ Phù tiger-mask relief keystone directly above each arch crown
    const hoPhuGroup: THREE.BufferGeometry[] = [];
    const maskFace = new THREE.SphereGeometry(0.28, 8, 6);
    maskFace.scale(1.25, 0.92, 0.52);
    maskFace.translate(0, 2.68, tombHalf + 0.16);
    hoPhuGroup.push(maskFace);
    for (const sx of [-1, 1]) {
      const volute = new THREE.TorusGeometry(0.16, 0.05, 5, 8);
      volute.translate(sx * 0.36, 2.62, tombHalf + 0.15);
      hoPhuGroup.push(volute);
    }
    const archLip = new THREE.TorusGeometry(1.08, 0.065, 5, 8, Math.PI);
    archLip.translate(0, 1.46, tombHalf + 0.12);
    hoPhuGroup.push(archLip);
    for (const g of hoPhuGroup) {
      g.rotateY(rot);
      g.translate(0, tBaseY, tombCenterZ);
      tPlaster.push(g);
    }
  }

  // 4 Square Corner Hán-Character Couplet Pilasters (FIX DH-05: recessed ink-on-plaster vertical Han couplets on all 4 corners!)
  const tombCoupletParts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx * tombHalf;
      const pz = tombCenterZ + sz * tombHalf;
      tStone.push(makeBox(0.68, 0.36, 0.68, px, tBaseY + 0.18, pz));
      tPlaster.push(makeBox(0.56, tombWallH + 0.12, 0.56, px, tBaseY + (tombWallH + 0.12) * 0.5, pz));
      // Inset couplet panel border + vertical ink-black Han glyphs on front/side pilaster faces
      tStone.push(
        makeBox(0.28, 2.15, 0.06, px, tBaseY + 1.65, pz + sz * 0.29),
        makeBox(0.06, 2.15, 0.28, px + sx * 0.29, tBaseY + 1.65, pz)
      );
      for (const faceZ of [true, false]) {
        for (let gIdx = 0; gIdx < 5; gIdx++) {
          const gy = tBaseY + 0.85 + gIdx * 0.40;
          const glyph = makeBox(faceZ ? 0.12 : 0.035, 0.15, faceZ ? 0.035 : 0.12, faceZ ? px : px + sx * 0.33, gy, faceZ ? pz + sz * 0.33 : pz);
          const colB = new THREE.Color('#231f1b');
          const arrB = new Float32Array(glyph.attributes.position.count * 3);
          for (let vi = 0; vi < glyph.attributes.position.count; vi++) {
            arrB[vi * 3] = colB.r; arrB[vi * 3 + 1] = colB.g; arrB[vi * 3 + 2] = colB.b;
          }
          glyph.setAttribute('color', new THREE.BufferAttribute(arrB, 3));
          glyph.rotateY(facingRotY);
          glyph.translate(tombX, tombY, tombZ);
          tombCoupletParts.push(glyph);
        }
      }
    }
  }
  const tombCoupletMat = ctx.materialLib?.getOrCreateStandard({
    vertexColors: true,
    roughness: 0.82,
    bumpMap: ctx.materials.stone?.bumpMap ?? ctx.materials.whitePlaster?.bumpMap ?? null,
    bumpScale: 0.03
  }) ?? new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    bumpMap: ctx.materials.stone?.bumpMap ?? ctx.materials.whitePlaster?.bumpMap ?? null,
    bumpScale: 0.03
  });
  ctx.extraMaterials.push(tombCoupletMat);
  group.add(new THREE.Mesh(mergeNormalized(tombCoupletParts), tombCoupletMat));
  // Upper plaster frieze band around mausoleum top
  tPlaster.push(makeBox(5.25, 0.34, 5.25, 0, tBaseY + tombWallH + 0.08, tombCenterZ));

  // Inner ancestral stone burial sarcophagus & royal tablet visible through all 4 arches
  tStone.push(makeBox(2.15, 1.12, 2.35, 0, tBaseY + 0.56, tombCenterZ));
  tGold.push(makeBox(0.56, 0.98, 0.12, 0, tBaseY + 1.52, tombCenterZ - 0.65));

  // Square Carved Stone Censer (*Lư hương đá vuông*) centered in front of Hùng Vương Lăng + GPU Smoke
  const sqCenserZ = 3.15;
  tStone.push(
    makeBox(1.55, 0.28, 1.55, 0, tPlatTop + 0.14, sqCenserZ),
    makeBox(1.18, 0.34, 1.18, 0, tPlatTop + 0.45, sqCenserZ),
    makeBox(1.38, 0.72, 1.08, 0, tPlatTop + 0.98, sqCenserZ),
    makeBox(1.52, 0.14, 1.22, 0, tPlatTop + 1.38, sqCenserZ)
  );
  for (const side of [-1, 1]) {
    const ear = new THREE.TorusGeometry(0.18, 0.045, 5, 8, Math.PI);
    ear.translate(side * 0.66, tPlatTop + 1.44, sqCenserZ);
    tStone.push(ear);
  }
  // FIX DH-03: Carved Square Stone Offering Table (*Bàn lễ đá vuông*) right in front of the square censer (ref 10!)
  tStone.push(
    makeBox(1.12, 0.74, 0.94, 0, tPlatTop + 0.37, sqCenserZ + 1.48),
    makeBox(1.22, 0.12, 1.04, 0, tPlatTop + 0.78, sqCenserZ + 1.48)
  );
  const tombSmokeWorld = new THREE.Vector3(0, tPlatTop + 1.52, sqCenserZ)
    .applyAxisAngle(new THREE.Vector3(0, 1, 0), facingRotY)
    .add(new THREE.Vector3(tombX, tombY, tombZ));
  smokeSources.push({ x: tombSmokeWorld.x, y: tombSmokeWorld.y, z: tombSmokeWorld.z, scale: 0.95 });

  // 2-Tier Mossy Mausoleum Roof with 4 White-Grey Plaster Dragons crawling down ALL 4 Hip Ridges!
  const tRoof1Y = tBaseY + tombWallH + 0.24;
  const tRoof1 = createVietnameseCurvedRoofGeometry(7.0, 7.0, 3.8, 3.8, 1.62, 0.40);
  tRoof1.translate(0, tRoof1Y, tombCenterZ);
  tRoof.push(tRoof1);

  // Mossy white-grey plaster clerestory neck between Tier 1 & Tier 2 roofs
  const tNeckY = tRoof1Y + 1.32;
  tPlaster.push(makeBox(3.45, 0.96, 3.45, 0, tNeckY + 0.48, tombCenterZ));
  const tRoof2Y = tNeckY + 0.94;
  const tRoof2 = createVietnameseCurvedRoofGeometry(5.1, 5.1, 0.95, 0.95, 1.92, 0.44);
  tRoof2.translate(0, tRoof2Y, tombCenterZ);
  tRoof.push(tRoof2);
  // Mossy white-grey plaster lotus-gourd finial crowning the mausoleum apex
  tPlaster.push(...createLotusFinialParts(0, tRoof2Y + 1.90, tombCenterZ, 1.15));

  // 4 Sculpted White-Grey Plaster Dragons crawling down all 4 diagonal hip ridges (on BOTH tiers!)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      // Lower tier hip-ridge plaster dragon
      const d1Curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 1.85, tRoof1Y + 1.56, tombCenterZ + sz * 1.85),
        new THREE.Vector3(sx * 2.45, tRoof1Y + 0.88, tombCenterZ + sz * 2.45),
        new THREE.Vector3(sx * 3.05, tRoof1Y + 0.46, tombCenterZ + sz * 3.05),
        new THREE.Vector3(sx * 3.45, tRoof1Y + 0.62, tombCenterZ + sz * 3.45)
      ]);
      tPlaster.push(new THREE.TubeGeometry(d1Curve, 8, 0.12, 5, false));
      const d1Head = new THREE.SphereGeometry(0.18, 6, 5);
      d1Head.translate(sx * 3.48, tRoof1Y + 0.68, tombCenterZ + sz * 3.48);
      tPlaster.push(d1Head);

      // Upper tier hip-ridge plaster dragon
      const d2Curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.55, tRoof2Y + 1.86, tombCenterZ + sz * 0.55),
        new THREE.Vector3(sx * 1.35, tRoof2Y + 1.05, tombCenterZ + sz * 1.35),
        new THREE.Vector3(sx * 2.05, tRoof2Y + 0.48, tombCenterZ + sz * 2.05),
        new THREE.Vector3(sx * 2.52, tRoof2Y + 0.64, tombCenterZ + sz * 2.52)
      ]);
      tPlaster.push(new THREE.TubeGeometry(d2Curve, 8, 0.11, 5, false));
      const d2Head = new THREE.SphereGeometry(0.16, 6, 5);
      d2Head.translate(sx * 2.55, tRoof2Y + 0.70, tombCenterZ + sz * 2.55);
      tPlaster.push(d2Head);
    }
  }

  const applyTombTransform = (src: THREE.BufferGeometry[], dst: THREE.BufferGeometry[]) => {
    for (const g of src) {
      g.rotateY(facingRotY);
      g.translate(tombX, tombY, tombZ);
      dst.push(g);
    }
  };
  applyTombTransform(tStone, stoneParts);
  applyTombTransform(tPlaster, plasterParts);
  applyTombTransform(tLaterite, lateriteParts);
  applyTombTransform(tRoof, roofParts);
  applyTombTransform(tGold, goldParts);
  applyTombTransform(tLantern, lanternParts);
  applyTombTransform(tLanternCore, lanternCoreParts);

  // Wave 17 Real-Photo Architectural Details for Đền Hùng (castShadow = false, 0 new materials):
  // 1) Cổng Đền Thượng Nghi Môn stone drum plinths & wheel-guards + lower Tam Quan flanking offering pedestals
  // 2) Cột Đá Thề front square stone offering slab & bronze incense bowl inside the low carved stone fence
  // 3) Lăng Vua Hùng golden Sacred Pearl (*Quả Ngọc*) apex crown, stepped sarcophagus molding & twin bronze candlesticks
  const dhW17Stone: THREE.BufferGeometry[] = [];
  const dhW17Bronze: THREE.BufferGeometry[] = [];
  const dhW17Gold: THREE.BufferGeometry[] = [];
  const pushDenHungLocal = (
    list: THREE.BufferGeometry[],
    dst: THREE.BufferGeometry[],
    ox: number,
    oy: number,
    oz: number
  ) => {
    for (const g of list) {
      g.rotateY(facingRotY);
      g.translate(ox, oy, oz);
      dst.push(g);
    }
  };
  // Nghi Môn stepped stone plinth caps & wheel-guards flanking central arch
  const nghiW17Stone: THREE.BufferGeometry[] = [];
  for (const px of [-3.85, -1.65, 1.65, 3.85]) {
    nghiW17Stone.push(makeBox(1.06, 0.16, 1.10, px, 0.08, 0));
  }
  for (const side of [-1, 1]) {
    nghiW17Stone.push(makeCylinder(0.22, 0.28, 0.56, 6, side * 1.12, 0.28, 0.58));
  }
  pushDenHungLocal(nghiW17Stone, dhW17Stone, nghiX, nghiY, nghiZ);
  // Lower Tam Quan Gate flanking stone offering pedestals
  const lgW17Stone: THREE.BufferGeometry[] = [];
  const lgW17Bronze: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    lgW17Stone.push(makeBox(0.86, 0.68, 0.72, side * 3.25, 0.34, 2.75));
    lgW17Bronze.push(makeCylinder(0.20, 0.16, 0.24, 6, side * 3.25, 0.80, 2.75));
  }
  pushDenHungLocal(lgW17Stone, dhW17Stone, lowerGateLanding.x, lowerGateLanding.topY, lowerGateLanding.z);
  pushDenHungLocal(lgW17Bronze, dhW17Bronze, lowerGateLanding.x, lowerGateLanding.topY, lowerGateLanding.z);
  // Cột Đá Thề front square stone offering slab & bronze incense bowl
  pushDenHungLocal(
    [makeBox(0.82, 0.34, 0.56, oathX, courtTop + 0.17, oathZ + 1.05)],
    dhW17Stone,
    cx,
    yBase,
    cz
  );
  pushDenHungLocal(
    [makeCylinder(0.16, 0.13, 0.22, 6, oathX, courtTop + 0.45, oathZ + 1.05)],
    dhW17Bronze,
    cx,
    yBase,
    cz
  );
  // Lăng Vua Hùng golden Quả Ngọc pearl crown, sarcophagus rim molding & twin bronze candlesticks
  pushDenHungLocal(
    [makeBox(2.38, 0.16, 2.58, 0, tBaseY + 0.08, tombCenterZ), makeBox(2.32, 0.12, 2.52, 0, tBaseY + 1.16, tombCenterZ)],
    dhW17Stone,
    tombX,
    tombY,
    tombZ
  );
  pushDenHungLocal(
    [
      makeCylinder(0.06, 0.09, 0.52, 6, -0.78, tBaseY + 1.44, tombCenterZ + 0.58),
      makeCylinder(0.06, 0.09, 0.52, 6, 0.78, tBaseY + 1.44, tombCenterZ + 0.58)
    ],
    dhW17Bronze,
    tombX,
    tombY,
    tombZ
  );
  pushDenHungLocal(
    [new THREE.SphereGeometry(0.22, 8, 6).translate(0, tRoof2Y + 3.06, tombCenterZ)],
    dhW17Gold,
    tombX,
    tombY,
    tombZ
  );
  addMergedMesh(group, dhW17Stone, ctx.materials.stone, 'DenHungWave17Stone', false, true);
  addMergedMesh(group, dhW17Bronze, ctx.materials.bronze, 'DenHungWave17Bronze', false, true);
  addMergedMesh(group, dhW17Gold, ctx.materials.gold, 'DenHungWave17Gold', false, false);

  // Wave 23 Real-Photo Architectural Details for Đền Hùng (castShadow = false, 0 new materials):
  // 1) Ceremonial Vietnamese temple drum (*Trống Đại*) on carved ironwood X-trestle stand on Đền Thượng East courtyard
  // 2) 6 carved granite pilgrimage stone mileposts (*cột mốc bậc đá*) flanking the 3-flight SE Nghĩa Lĩnh staircase
  const w23DhStone: THREE.BufferGeometry[] = [];
  const w23DhWood: THREE.BufferGeometry[] = [];
  const w23DhCrimson: THREE.BufferGeometry[] = [];
  const w23DhGold: THREE.BufferGeometry[] = [];

  // 1) Ceremonial temple drum & carved X-trestle stand on East courtyard (local x = 7.4, z = 4.2)
  const w23DrumX = 7.4;
  const w23DrumZ = 4.2;
  const w23DrumWoodLocal: THREE.BufferGeometry[] = [
    makeBox(1.28, 0.14, 0.14, w23DrumX, courtTop + 0.23, w23DrumZ - 0.38),
    makeBox(1.28, 0.14, 0.14, w23DrumX, courtTop + 0.23, w23DrumZ + 0.38),
    makeBox(0.12, 0.86, 0.12, w23DrumX - 0.42, courtTop + 0.64, w23DrumZ - 0.34),
    makeBox(0.12, 0.86, 0.12, w23DrumX + 0.42, courtTop + 0.64, w23DrumZ - 0.34),
    makeBox(0.12, 0.86, 0.12, w23DrumX - 0.42, courtTop + 0.64, w23DrumZ + 0.34),
    makeBox(0.12, 0.86, 0.12, w23DrumX + 0.42, courtTop + 0.64, w23DrumZ + 0.34),
    // Resting wooden ceremonial drumstick beside drum cradle
    makeCylinder(0.026, 0.032, 0.72, 4, w23DrumX + 0.76, courtTop + 0.22, w23DrumZ, Math.PI * 0.5)
  ];
  const w23DrumBarrelLocal = [
    makeCylinder(0.45, 0.45, 1.06, 8, w23DrumX, courtTop + 1.18, w23DrumZ, 0, Math.PI * 0.5)
  ];
  const w23DrumGoldLocal = [
    makeCylinder(0.47, 0.47, 0.08, 8, w23DrumX - 0.48, courtTop + 1.18, w23DrumZ, 0, Math.PI * 0.5),
    makeCylinder(0.47, 0.47, 0.08, 8, w23DrumX + 0.48, courtTop + 1.18, w23DrumZ, 0, Math.PI * 0.5),
    makeBox(0.56, 0.18, 0.04, w23DrumX, courtTop + 0.62, w23DrumZ + 0.40)
  ];
  pushDenHungLocal([makeBox(1.56, 0.16, 1.08, w23DrumX, courtTop + 0.08, w23DrumZ)], w23DhStone, cx, yBase, cz);
  pushDenHungLocal(w23DrumWoodLocal, w23DhWood, cx, yBase, cz);
  pushDenHungLocal(w23DrumBarrelLocal, w23DhCrimson, cx, yBase, cz);
  pushDenHungLocal(w23DrumGoldLocal, w23DhGold, cx, yBase, cz);

  // 2) 6 carved pilgrimage stone mileposts flanking the 3-flight SE Nghĩa Lĩnh staircase
  const w23MileDists: Array<[number, number]> = [
    [43.5, -1],
    [34.8, 1],
    [25.8, -1],
    [23.0, 1],
    [14.5, -1],
    [11.8, 1]
  ];
  for (const [w23Md, w23Ms] of w23MileDists) {
    const w23Mx = cx + dirSE.x * w23Md + Math.cos(facingRotY) * 3.95 * w23Ms;
    const w23Mz = cz + dirSE.y * w23Md - Math.sin(facingRotY) * 3.95 * w23Ms;
    const w23My = ctx.getHeight(w23Mx, w23Mz);
    w23DhStone.push(
      makeBox(0.68, 1.18, 0.68, w23Mx, w23My - 0.36, w23Mz, facingRotY),
      makeCylinder(0.18, 0.24, 1.12, 4, w23Mx, w23My + 0.78, w23Mz, 0, 0, facingRotY + Math.PI * 0.25),
      new THREE.ConeGeometry(0.22, 0.24, 4).rotateY(facingRotY + Math.PI * 0.25).translate(w23Mx, w23My + 1.46, w23Mz)
    );
    w23DhGold.push(makeBox(0.28, 0.22, 0.32, w23Mx, w23My + 1.06, w23Mz, facingRotY));
  }

  addMergedMesh(group, w23DhStone, ctx.materials.stone, 'DenHungWave23Stone', false, true);
  addMergedMesh(group, w23DhWood, ctx.materials.darkIronwood ?? ctx.materials.darkWood, 'DenHungWave23Wood', false, true);
  addMergedMesh(group, w23DhCrimson, ctx.materials.crimsonLacquer, 'DenHungWave23Crimson', false, true);
  addMergedMesh(group, w23DhGold, ctx.materials.gold, 'DenHungWave23Gold', false, false);

  // FIX DH-03: Mount traditional right-to-left "陵 王 雄" plaque cleanly on ALL 4 faces of the upper clerestory neck (tNeckY + 0.48) so the Tier-1 Hổ Phù mask stays 100% unobstructed!
  for (let f = 0; f < 4; f++) {
    const faceRot = f * Math.PI * 0.5;
    const localOff = new THREE.Vector3(0, tNeckY + 0.48, 1.78).applyAxisAngle(new THREE.Vector3(0, 1, 0), faceRot);
    const tombPlaquePos = new THREE.Vector3(localOff.x, localOff.y, tombCenterZ + localOff.z)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), facingRotY)
      .add(new THREE.Vector3(tombX, tombY, tombZ));
    const tombPlaque = createSignagePlaqueMesh(
      {
        text: '陵 王 雄',
        style: 'stone',
        bgColor: '#474a4d',
        textColor: '#e8e9e4',
        borderColor: '#989a96',
        width: 2.15,
        height: 0.62,
        depth: 0.10
      },
      ctx
    );
    if (f === 0) tombPlaque.name = 'HungVuongLangPlaque';
    tombPlaque.position.copy(tombPlaquePos);
    tombPlaque.rotation.y = facingRotY + faceRot;
    group.add(tombPlaque);
  }

  addMergedMesh(group, stoneParts, ctx.materials.stone, 'DenHungStoneStepsAndPlinth', true, true, 2.4);
  addMergedMesh(
    group,
    plasterParts,
    ctx.materials.mossyPlaster ?? ctx.materials.agedPlaster ?? ctx.materials.whitePlaster,
    'DenHungWeatheredPlasterMasonry',
    true,
    true,
    2.2
  );
  tagMotifIds(group, [
    'HV-A04', 'HV-A06', 'HV-B02', 'HV-B03', 'HV-B04', 'HV-B06', 'HV-D01',
    'HV-D02', 'HV-D12', 'HV-D13', 'HV-E01', 'HV-E07', 'HV-I01', 'HV-J04',
    'HV-NEW-MB-03', 'HV-NEW-MB-10', 'HV-NEW-MB-12'
  ]);
  // 6. ĐỀN HÙNG & NÚI NGHĨA LĨNH QC EXPANSIONS (Items 183..193 — with deep hillside retaining skirts & full 4-corner columns!)
  // 183-186. Đền Hạ Lower Temple (cx, cz + 28), Nhà Bia Uncle Ho stele kiosk & flanking guardian markers
  const dHaZ = cz + 28.0;
  const dHaY = Math.max(
    ctx.getHeight(cx, dHaZ),
    ctx.getHeight(cx - 4.1, dHaZ - 3.2),
    ctx.getHeight(cx + 4.1, dHaZ - 3.2),
    ctx.getHeight(cx - 4.1, dHaZ + 3.2),
    ctx.getHeight(cx + 4.1, dHaZ + 3.2)
  );
  lateriteParts.push(makeBox(8.2, 4.2, 6.4, cx, dHaY - 1.65, dHaZ));
  for (const dx of [-3.2, 0, 3.2]) {
    for (const dz of [-2.4, 2.4]) {
      crimsonParts.push(makeCylinder(0.12, 0.14, 2.95, 6, cx + dx, dHaY + 1.85, dHaZ + dz));
    }
  }
  roofParts.push(createVietnameseCurvedRoofGeometry(9.2, 7.4, 3.8, 2.2, 1.45, 0.28).translate(cx, dHaY + 3.3, dHaZ));
  // Nhà Bia Stele House flanking Đền Hạ (4 grounded columns supporting its roof + deep hillside skirt!)
  const nbHaY = Math.max(
    ctx.getHeight(cx - 7.5, dHaZ),
    ctx.getHeight(cx - 8.7, dHaZ - 1.2),
    ctx.getHeight(cx - 6.3, dHaZ + 1.2)
  );
  lateriteParts.push(makeBox(2.6, 3.6, 2.6, cx - 7.5, nbHaY - 1.48, dHaZ));
  for (const dx of [-0.95, 0.95]) {
    for (const dz of [-0.95, 0.95]) {
      crimsonParts.push(makeCylinder(0.09, 0.10, 2.15, 6, cx - 7.5 + dx, nbHaY + 1.38, dHaZ + dz));
    }
  }
  bronzeParts.push(makeBox(0.95, 1.45, 0.22, cx - 7.5, nbHaY + 1.05, dHaZ));
  roofParts.push(createVietnameseCurvedRoofGeometry(3.1, 3.1, 0.5, 0.5, 0.95, 0.24).translate(cx - 7.5, nbHaY + 2.4, dHaZ));
  for (const side of [-1, 1]) {
    const gY = ctx.getHeight(cx + side * 4.5, dHaZ + 5.2);
    lateriteParts.push(makeBox(1.15, 1.45, 1.65, cx + side * 4.5, gY + 0.22, dHaZ + 5.2));
  }
  // 187-193. Đền Thượng Tả Vu / Hữu Vu (full 4-corner columns + deep hillside skirt!), Trống Đồng, well curb & festival banners
  const dThuongY = ctx.getHeight(cx, cz - 2.0);
  for (const side of [-1, 1]) {
    const tvX = cx + side * 11.5;
    const tvZ = cz - 2.0;
    const tvY = Math.max(
      ctx.getHeight(tvX, tvZ),
      ctx.getHeight(tvX - 2.2, tvZ - 3.4),
      ctx.getHeight(tvX + 2.2, tvZ - 3.4),
      ctx.getHeight(tvX - 2.2, tvZ + 3.4),
      ctx.getHeight(tvX + 2.2, tvZ + 3.4)
    );
    lateriteParts.push(makeBox(4.4, 4.2, 6.8, tvX, tvY - 1.76, tvZ));
    for (const dx of [-1.7, 1.7]) {
      for (const dz of [-2.6, 2.6]) {
        crimsonParts.push(makeCylinder(0.11, 0.12, 2.75, 6, tvX + dx, tvY + 1.68, tvZ + dz));
      }
    }
    roofParts.push(createVietnameseCurvedRoofGeometry(5.2, 7.6, 1.4, 3.8, 1.25, 0.25).translate(tvX, tvY + 3.04, tvZ));
    // Festival banners flanking summit approach
    const banY = ctx.getHeight(cx + side * 6.2, cz + 8.5);
    woodParts.push(makeCylinder(0.04, 0.05, 4.2, 6, cx + side * 6.2, banY + 2.1, cz + 8.5));
    crimsonParts.push(makeBox(0.95, 1.85, 0.04, cx + side * 6.2, banY + 3.2, cz + 8.5));
  }
  bronzeParts.push(...createDongSonDrum3DParts(cx + 1.8, yBase + courtTop, cz + 1.5, 0.68));
  const wCurbY = ctx.getHeight(cx - 10.5, dHaZ + 3.5);
  lateriteParts.push(makeCylinder(1.05, 1.15, 0.85, 8, cx - 10.5, wCurbY + 0.15, dHaZ + 3.5));
  const rearAltY = ctx.getHeight(cx, cz - 14.5);
  lateriteParts.push(makeBox(1.65, 1.25, 0.85, cx, rearAltY + 0.05, cz - 14.5));

  addMergedMesh(
    group,
    lateriteParts,
    ctx.materials.lateriteHoneycomb ?? ctx.materials.stone,
    'DenHungLateriteCurbs',
    true,
    true,
    2.0
  );

  addMergedMesh(group, crimsonParts, ctx.materials.crimsonLacquer, 'DenHungCrimsonHall');
  addMergedMesh(
    group,
    woodParts,
    ctx.materials.darkIronwood ?? ctx.materials.darkWood,
    'DenHungTimberSanctuary'
  );
  addMergedMesh(group, roofParts, ctx.materials.terracottaRoof, 'DenHungCurvedRoofs');
  addMergedMesh(group, goldParts, ctx.materials.gold, 'DenHungGoldFrieze');
  addMergedMesh(
    group,
    bronzeParts,
    ctx.materials.bronzePatina ?? ctx.materials.bronze,
    'DenHungBronzeCenser'
  );
  addMergedMesh(group, voidParts, ctx.materials.darkVoid, 'DenHungClerestoryVoids', false, false);
  addMergedMesh(group, jadeWaterParts, jadeWaterMat, 'DenGiengJadeWellWater', false, true);
  addMergedMesh(group, lanternParts, ctx.materials.lanternSilk, 'DenHungTempleLanterns', false, false);

  // 6B. ĐỀN HÙNG & NÚI NGHĨA LĨNH WAVE 2 REAL-WORLD DETAILS (Items 381..390, castShadow = false, 0 new materials)
  const dhW2Stone: THREE.BufferGeometry[] = [];
  const dhW2Crimson: THREE.BufferGeometry[] = [];
  const dhW2Wood: THREE.BufferGeometry[] = [];
  const dhW2Roof: THREE.BufferGeometry[] = [];
  const dhW2Bronze: THREE.BufferGeometry[] = [];
  const dhW2Gold: THREE.BufferGeometry[] = [];
  // 381-382. Mid-slope rest pavilion (cx, cz + 14.5, with deep hillside retaining skirt!) & ancestral altar
  const dTrZ = cz + 14.5;
  const dTrY = Math.max(
    ctx.getHeight(cx, dTrZ),
    ctx.getHeight(cx - 3.4, dTrZ - 2.6),
    ctx.getHeight(cx + 3.4, dTrZ - 2.6),
    ctx.getHeight(cx - 3.4, dTrZ + 2.6),
    ctx.getHeight(cx + 3.4, dTrZ + 2.6)
  );
  dhW2Stone.push(makeBox(6.8, 4.2, 5.2, cx, dTrY - 1.65, dTrZ));
  for (const dx of [-2.6, 0, 2.6]) {
    for (const dz of [-1.9, 1.9]) {
      dhW2Crimson.push(makeCylinder(0.11, 0.13, 2.8, 6, cx + dx, dTrY + 1.82, dTrZ + dz));
    }
  }
  dhW2Roof.push(
    makeBox(7.6, 0.45, 6.0, cx, dTrY + 3.42, dTrZ),
    makeBox(5.2, 0.48, 3.6, cx, dTrY + 3.88, dTrZ)
  );
  dhW2Crimson.push(makeBox(2.2, 0.92, 0.85, cx, dTrY + 0.90, dTrZ - 1.1));
  dhW2Bronze.push(makeCylinder(0.18, 0.14, 0.36, 6, cx, dTrY + 1.54, dTrZ - 1.1));
  // 383-385. Đền Hạ inner altar & candlesticks, pair of laterite lanterns flanking Đền Hạ steps, Chùa Thiên Quang compact hall (with hillside skirt!)
  dhW2Crimson.push(makeBox(2.4, 0.92, 0.92, cx, dHaY + 0.90, dHaZ - 1.4));
  for (const side of [-1, 1]) {
    dhW2Bronze.push(makeCylinder(0.05, 0.10, 0.48, 5, cx + side * 0.85, dHaY + 1.60, dHaZ - 1.4));
    const dlY = ctx.getHeight(cx + side * 3.2, dHaZ + 3.8);
    dhW2Stone.push(
      makeBox(0.42, 0.95, 0.42, cx + side * 3.2, dlY + 0.48, dHaZ + 3.8),
      makeBox(0.55, 0.16, 0.55, cx + side * 3.2, dlY + 1.05, dHaZ + 3.8)
    );
  }
  const ctqY = Math.max(
    ctx.getHeight(cx - 12.2, dHaZ - 1.5),
    ctx.getHeight(cx - 14.3, dHaZ - 3.3),
    ctx.getHeight(cx - 10.1, dHaZ + 0.3)
  );
  dhW2Stone.push(makeBox(4.2, 3.8, 3.6, cx - 12.2, ctqY - 1.54, dHaZ - 1.5));
  dhW2Wood.push(makeBox(3.6, 2.2, 3.0, cx - 12.2, ctqY + 1.45, dHaZ - 1.5));
  dhW2Roof.push(makeBox(4.8, 0.48, 4.2, cx - 12.2, ctqY + 2.78, dHaZ - 1.5));
  // 386-390. Well 4-post tiled roof canopy, Tả Vu/Hữu Vu offering tables & drums, Nghi Môn stone Nghê, Nghĩa Lĩnh history stele & Cổng Làng Cổ Tích arch
  for (const dx of [-1.2, 1.2]) {
    for (const dz of [-1.2, 1.2]) {
      dhW2Wood.push(makeCylinder(0.09, 0.10, 2.55, 5, cx - 10.5 + dx, wCurbY + 1.2, dHaZ + 3.5 + dz));
    }
  }
  dhW2Roof.push(makeBox(3.2, 0.36, 3.2, cx - 10.5, wCurbY + 2.58, dHaZ + 3.5));
  for (const side of [-1, 1]) {
    const tvX = cx + side * 11.5;
    const tvZ = cz - 2.0;
    const tvY = Math.max(
      ctx.getHeight(tvX, tvZ),
      ctx.getHeight(tvX - 2.2, tvZ - 3.4),
      ctx.getHeight(tvX + 2.2, tvZ - 3.4),
      ctx.getHeight(tvX - 2.2, tvZ + 3.4),
      ctx.getHeight(tvX + 2.2, tvZ + 3.4)
    );
    dhW2Crimson.push(makeBox(1.45, 0.85, 2.2, tvX, tvY + 0.76, tvZ));
    dhW2Bronze.push(makeCylinder(0.28, 0.32, 0.42, 6, tvX, tvY + 1.38, tvZ));
    const ngY = ctx.getHeight(cx + side * 3.4, cz + 9.2);
    dhW2Stone.push(
      makeBox(0.55, 0.48, 0.68, cx + side * 3.4, ngY + 0.24, cz + 9.2),
      makeBox(0.38, 0.56, 0.48, cx + side * 3.4, ngY + 0.76, cz + 9.2)
    );
  }
  const hsY = ctx.getHeight(cx - 9.8, cz + 5.4);
  dhW2Stone.push(makeBox(0.95, 1.45, 0.24, cx - 9.8, hsY + 0.72, cz + 5.4));

  addMergedMesh(group, dhW2Stone, ctx.materials.lateriteHoneycomb ?? ctx.materials.stone, 'DenHungWave2Stone', false, true);
  addMergedMesh(group, dhW2Crimson, ctx.materials.crimsonLacquer, 'DenHungWave2Crimson', false, true);
  addMergedMesh(group, dhW2Wood, ctx.materials.darkIronwood ?? ctx.materials.darkWood, 'DenHungWave2Wood', false, true);
  addMergedMesh(group, dhW2Roof, ctx.materials.terracottaRoof, 'DenHungWave2Roof', false, true);
  addMergedMesh(group, dhW2Bronze, ctx.materials.bronzePatina ?? ctx.materials.bronze, 'DenHungWave2Bronze', false, true);
  addMergedMesh(group, dhW2Gold, ctx.materials.gold, 'DenHungWave2Gold', false, false);

  // 6C. ĐỀN HÙNG & NÚI NGHĨA LĨNH WAVE 3 REAL-WORLD DETAILS (Items 761..780, castShadow = false, 0 new materials)
  const dhW3Stone: THREE.BufferGeometry[] = [];
  const dhW3Crimson: THREE.BufferGeometry[] = [];
  const dhW3Wood: THREE.BufferGeometry[] = [];
  const dhW3Roof: THREE.BufferGeometry[] = [];
  const dhW3Bronze: THREE.BufferGeometry[] = [];
  const dhW3Gold: THREE.BufferGeometry[] = [];

  // 761. Ceremonial incense pavilion (Lầu Hóa Vàng) beside Đền Thượng (deep hillside skirt!)
  const lhvX = cx + 12.5;
  const lhvZ = cz - 8.5;
  const lhvY = Math.max(ctx.getHeight(lhvX, lhvZ), ctx.getHeight(lhvX - 1.5, lhvZ - 1.5), ctx.getHeight(lhvX + 1.5, lhvZ + 1.5));
  dhW3Stone.push(
    makeBox(3.2, 3.8, 3.2, lhvX, lhvY - 1.65, lhvZ),
    makeBox(1.85, 1.85, 1.85, lhvX, lhvY + 1.15, lhvZ)
  );
  dhW3Roof.push(
    makeBox(2.45, 0.34, 2.45, lhvX, lhvY + 2.22, lhvZ),
    makeBox(1.45, 0.32, 1.45, lhvX, lhvY + 2.52, lhvZ)
  );

  // 762-764, 773. 8 Nghĩa Lĩnh festival banners (Cờ Hội), Giỗ Tổ festival arch, 6 laterite rest-landing steps & 6 laterite trail lanterns
  for (let fb = 0; fb < 8; fb++) {
    const fSide = fb % 2 === 0 ? -1 : 1;
    const fx = cx + 6.5 + fb * 2.1 + fSide * 2.2;
    const fz = cz + 10.5 + fb * 2.2 - fSide * 2.2;
    const fy = ctx.getHeight(fx, fz);
    dhW3Wood.push(makeCylinder(0.04, 0.05, 3.8, 5, fx, fy + 1.82, fz));
    dhW3Crimson.push(makeBox(0.05, 1.65, 0.58, fx, fy + 2.95, fz + 0.32));
  }
  for (let ls = 0; ls < 6; ls++) {
    const sz = cz + 18.5 + ls * 1.1;
    const sy = ctx.getHeight(cx, sz);
    dhW3Stone.push(makeBox(3.8, 0.65, 1.05, cx, sy + 0.10, sz));
  }
  for (const lz of [cz + 12.0, cz + 18.0, cz + 28.0]) {
    for (const side of [-1, 1]) {
      const ly = ctx.getHeight(cx + side * 3.6, lz);
      dhW3Stone.push(
        makeBox(0.42, 1.05, 0.42, cx + side * 3.6, ly + 0.52, lz),
        makeBox(0.56, 0.18, 0.56, cx + side * 3.6, ly + 1.14, lz)
      );
    }
  }

  // 765-772, 774-780. Đền Trung incense pavilion & cranes, Đền Hạ Đông Sơn drum & gong rack, Bánh Chưng/Bánh Giầy offering table, Kiệu Rước palanquin, Lỗ Bộ halberds, đấu củng, Đền Giếng benches & 1954 stele, Văn Lang shelter, Nghi Môn censers, Thiên Quang parapet & bell frame, signpost
  const cdX = cx + 5.8;
  const cdZ = dTrZ + 1.5;
  const cdY = Math.max(ctx.getHeight(cdX, cdZ), ctx.getHeight(cdX - 1.5, cdZ - 1.5), ctx.getHeight(cdX + 1.5, cdZ + 1.5));
  dhW3Stone.push(makeBox(3.2, 3.6, 3.2, cdX, cdY - 1.55, cdZ));
  for (const dx of [-1.2, 1.2]) {
    for (const dz of [-1.2, 1.2]) {
      dhW3Wood.push(makeBox(0.11, 2.45, 0.11, cdX + dx, cdY + 1.35, cdZ + dz));
    }
  }
  dhW3Roof.push(makeBox(3.8, 0.34, 3.8, cdX, cdY + 2.66, cdZ));
  dhW3Bronze.push(
    makeCylinder(0.24, 0.18, 0.45, 6, cdX, cdY + 0.48, cdZ),
    makeCylinder(0.05, 0.10, 0.85, 5, cx - 1.6, dTrY + 0.85, dTrZ - 0.8),
    makeCylinder(0.05, 0.10, 0.85, 5, cx + 1.6, dTrY + 0.85, dTrZ - 0.8),
    // 767-768. Đền Hạ monumental Đông Sơn bronze drum & West gong rack
    makeCylinder(0.58, 0.64, 0.72, 8, cx + 4.8, dHaY + 0.92, dHaZ + 2.8),
    makeCylinder(0.34, 0.34, 0.08, 6, cx - 4.8, dHaY + 1.35, dHaZ + 2.8, Math.PI * 0.5)
  );
  dhW3Wood.push(
    makeBox(1.35, 0.56, 1.35, cx + 4.8, dHaY + 0.28, dHaZ + 2.8),
    makeBox(1.55, 1.85, 0.14, cx - 4.8, dHaY + 0.92, dHaZ + 2.8),
    // 772. Đấu củng fascia beams under Đền Trung & Đền Hạ eaves
    makeBox(5.6, 0.26, 0.34, cx, dTrY + 3.12, dTrZ + 1.95),
    makeBox(5.6, 0.26, 0.34, cx, dHaY + 3.12, dHaZ + 1.95)
  );
  // 769-771. Bánh Chưng / Bánh Giầy offering table (with deep hillside stone plinth!), Kiệu Rước palanquin (on grounded table!) & Lỗ Bộ halberds
  const bcY = Math.max(ctx.getHeight(cx, cz + 6.2), ctx.getHeight(cx - 1.0, cz + 6.2), ctx.getHeight(cx + 1.0, cz + 6.2));
  const krY = Math.max(ctx.getHeight(cx + 11.5, cz + 2.8), ctx.getHeight(cx + 10.5, cz + 2.8), ctx.getHeight(cx + 12.5, cz + 2.8));
  dhW3Stone.push(
    makeBox(2.4, 2.8, 1.3, cx, bcY - 1.35, cz + 6.2),
    makeBox(2.0, 2.6, 2.2, cx + 11.5, krY - 1.25, cz + 2.8)
  );
  dhW3Wood.push(makeBox(1.45, 0.44, 1.65, cx + 11.5, krY + 0.22, cz + 2.8));
  dhW3Crimson.push(
    makeBox(1.95, 0.82, 0.85, cx, bcY + 0.41, cz + 6.2),
    makeBox(1.15, 1.15, 1.45, cx + 11.5, krY + 1.02, cz + 2.8)
  );
  dhW3Gold.push(
    makeBox(0.32, 0.16, 0.32, cx - 0.35, bcY + 0.90, cz + 6.2),
    makeCylinder(0.18, 0.18, 0.14, 6, cx + 0.35, bcY + 0.89, cz + 6.2),
    makeBox(1.35, 0.26, 1.65, cx + 11.5, krY + 1.68, cz + 2.8)
  );
  for (const side of [-1, 1]) {
    const lbY = ctx.getHeight(cx + side * 4.2, cz + 3.2);
    const cnY = ctx.getHeight(cx + side * 4.8, cz + 10.5);
    dhW3Stone.push(
      makeBox(0.75, 1.85, 0.75, cx + side * 4.2, lbY - 0.88, cz + 3.2),
      makeBox(0.85, 1.85, 0.85, cx + side * 4.8, cnY - 0.88, cz + 10.5)
    );
    dhW3Bronze.push(
      makeCylinder(0.03, 0.04, 2.2, 5, cx + side * 4.2, lbY + 1.1, cz + 3.2),
      makeCylinder(0.03, 0.04, 2.2, 5, cx + side * 4.6, lbY + 1.1, cz + 3.2),
      makeCylinder(0.24, 0.18, 0.48, 6, cx + side * 4.8, cnY + 0.24, cz + 10.5)
    );
  }
  // 774-776, 778-780. Đền Giếng benches & 1954 stele, Văn Lang exhibition shelter, Chùa Thiên Quang parapet & bell frame, directional signpost
  const dgBY = ctx.getHeight(-155.5, -172.0);
  dhW3Stone.push(
    makeBox(1.65, 0.42, 0.52, -155.5, dgBY + 0.21, -172.0),
    makeBox(1.05, 1.55, 0.24, -164.5, ctx.getHeight(-164.5, -172.0) + 0.78, -172.0),
    makeBox(4.4, 0.65, 0.28, cx - 12.2, ctqY + 0.65, dHaZ + 1.2),
    makeBox(0.32, 1.85, 0.32, cx + 6.5, ctx.getHeight(cx + 6.5, cz + 29.5) + 0.92, cz + 29.5)
  );
  dhW3Gold.push(makeBox(0.95, 0.28, 0.10, cx + 6.9, ctx.getHeight(cx + 6.5, cz + 29.5) + 1.65, cz + 29.5));
  const vlX = cx + 7.5;
  const vlZ = cz + 34.0;
  const vlY = Math.max(ctx.getHeight(vlX, vlZ), ctx.getHeight(vlX - 2.0, vlZ - 1.5), ctx.getHeight(vlX + 2.0, vlZ + 1.5));
  dhW3Stone.push(makeBox(4.2, 3.6, 3.4, vlX, vlY - 1.55, vlZ));
  for (const dx of [-1.6, 1.6]) {
    for (const dz of [-1.25, 1.25]) {
      dhW3Wood.push(makeBox(0.11, 2.55, 0.11, vlX + dx, vlY + 1.40, vlZ + dz));
    }
  }
  dhW3Roof.push(makeBox(4.8, 0.34, 4.0, vlX, vlY + 2.78, vlZ));
  const tqbX = cx - 15.2;
  const tqbZ = dHaZ - 1.5;
  const tqbY = Math.max(ctx.getHeight(tqbX, tqbZ), ctx.getHeight(tqbX - 1.0, tqbZ - 1.0));
  dhW3Stone.push(makeBox(2.4, 3.2, 2.2, tqbX, tqbY - 1.45, tqbZ));
  dhW3Wood.push(
    makeBox(0.12, 2.25, 0.12, tqbX - 0.75, tqbY + 1.20, tqbZ),
    makeBox(0.12, 2.25, 0.12, tqbX + 0.75, tqbY + 1.20, tqbZ),
    makeBox(1.85, 0.14, 0.16, tqbX, tqbY + 2.32, tqbZ)
  );
  dhW3Bronze.push(makeCylinder(0.22, 0.32, 0.72, 6, tqbX, tqbY + 1.58, tqbZ));

  addMergedMesh(group, dhW3Stone, ctx.materials.lateriteHoneycomb ?? ctx.materials.stone, 'DenHungWave3Stone', false, true);
  addMergedMesh(group, dhW3Crimson, ctx.materials.crimsonLacquer, 'DenHungWave3Crimson', false, true);
  addMergedMesh(group, dhW3Wood, ctx.materials.darkIronwood ?? ctx.materials.darkWood, 'DenHungWave3Wood', false, true);
  addMergedMesh(group, dhW3Roof, ctx.materials.terracottaRoof, 'DenHungWave3Roof', false, true);
  addMergedMesh(group, dhW3Bronze, ctx.materials.bronzePatina ?? ctx.materials.bronze, 'DenHungWave3Bronze', false, true);
  addMergedMesh(group, dhW3Gold, ctx.materials.gold, 'DenHungWave3Gold', false, false);

  // 6D. ĐỀN HÙNG WAVE 4 MEMORIAL STELE PAVILION & BRONZE DRUM PLAZA (Items 1176..1185, castShadow = false, 0 new materials)
  const dhW4Stone: THREE.BufferGeometry[] = [];
  const dhW4Crimson: THREE.BufferGeometry[] = [];
  const dhW4Wood: THREE.BufferGeometry[] = [];
  const dhW4Roof: THREE.BufferGeometry[] = [];
  const dhW4Bronze: THREE.BufferGeometry[] = [];
  const dhW4Gold: THREE.BufferGeometry[] = [];
  // 1176-1177, 1184. Memorial Stele Pavilion east of Đền Hạ (cx + 14.5, cz + 28.0) & connecting steps
  const msX = cx + 14.5;
  const msZ = cz + 28.0;
  const msY = Math.max(ctx.getHeight(msX, msZ), ctx.getHeight(msX - 2.0, msZ - 2.0), ctx.getHeight(msX + 2.0, msZ + 2.0));
  dhW4Stone.push(
    makeBox(4.4, 3.8, 4.4, msX, msY - 1.65, msZ),
    makeBox(1.05, 1.65, 0.26, msX, msY + 1.05, msZ)
  );
  for (const dx of [-1.6, 1.6]) {
    for (const dz of [-1.6, 1.6]) {
      dhW4Crimson.push(makeCylinder(0.11, 0.13, 2.85, 6, msX + dx, msY + 1.60, msZ + dz));
    }
  }
  const msRoof = createHueImperialHipRoofGeometry(5.6, 5.6, 2.2, 2.2, 1.15, 0.24, 6, 4, false);
  msRoof.translate(msX, msY + 3.04, msZ);
  dhW4Roof.push(msRoof);
  for (let st = 0; st < 4; st++) {
    const sx = cx + 8.5 + st * 1.15;
    dhW4Stone.push(makeBox(1.10, 0.65, 2.2, sx, ctx.getHeight(sx, msZ) + 0.08, msZ));
  }
  // Ceremonial Đông Sơn bronze drum seated cleanly on Đền Thượng courtyard level terrace (cx + 6.5, cz + 6.5)
  const dpX = cx + 6.5;
  const dpZ = cz + 6.5;
  const dpY = ctx.getHeight(dpX, dpZ);
  dhW4Stone.push(makeBox(2.4, 0.62, 2.4, dpX, dpY + 0.31, dpZ));
  dhW4Bronze.push(...createDongSonDrum3DParts(dpX, dpY + 0.62, dpZ, 1.05));
  // 1181-1183, 1185. Festival banners, Đền Hạ benches, Chùa Thiên Quang censer & slope signpost
  for (const side of [-1, 1]) {
    const fY = ctx.getHeight(cx + side * 5.2, cz + 39.5);
    dhW4Wood.push(makeCylinder(0.04, 0.05, 4.0, 5, cx + side * 5.2, fY + 1.95, cz + 39.5));
    dhW4Crimson.push(makeBox(0.05, 1.35, 0.55, cx + side * 5.2, fY + 3.25, cz + 39.85));
    dhW4Stone.push(
      makeBox(1.65, 0.42, 0.52, cx + side * 8.5, ctx.getHeight(cx + side * 8.5, cz + 31.5) + 0.21, cz + 31.5),
      makeBox(1.65, 0.42, 0.52, cx + side * 8.5, ctx.getHeight(cx + side * 8.5, cz + 33.8) + 0.21, cz + 33.8)
    );
  }
  dhW4Bronze.push(
    makeCylinder(0.26, 0.20, 0.52, 6, cx - 12.2, ctqY + 0.58, dHaZ + 2.5),
    makeCylinder(0.06, 0.08, 2.15, 6, cx - 6.5, ctx.getHeight(cx - 6.5, cz + 16.5) + 1.08, cz + 16.5)
  );
  dhW4Gold.push(makeBox(0.88, 0.24, 0.10, cx - 6.1, ctx.getHeight(cx - 6.5, cz + 16.5) + 1.85, cz + 16.5));
  addMergedMesh(group, dhW4Stone, ctx.materials.lateriteHoneycomb ?? ctx.materials.stone, 'DenHungWave4Stone', false, true);
  addMergedMesh(group, dhW4Crimson, ctx.materials.crimsonLacquer, 'DenHungWave4Crimson', false, true);
  addMergedMesh(group, dhW4Wood, ctx.materials.darkIronwood ?? ctx.materials.darkWood, 'DenHungWave4Wood', false, true);
  addMergedMesh(group, dhW4Roof, ctx.materials.terracottaRoof, 'DenHungWave4Roof', false, true);
  addMergedMesh(group, dhW4Bronze, ctx.materials.bronzePatina ?? ctx.materials.bronze, 'DenHungWave4Bronze', false, true);
  addMergedMesh(group, dhW4Gold, ctx.materials.gold, 'DenHungWave4Gold', false, false);

  // 6E. ĐỀN HÙNG WAVE 5 RITUAL ACCENTS (Protruding hillside boxes at ±20.5 removed for natural forest silhouette!)
  const dhW5Stone: THREE.BufferGeometry[] = [];
  const dhW5Crimson: THREE.BufferGeometry[] = [];
  const dhW5Wood: THREE.BufferGeometry[] = [];
  const dhW5Roof: THREE.BufferGeometry[] = [];
  const dhW5Bronze: THREE.BufferGeometry[] = [];
  const dhW5Gold: THREE.BufferGeometry[] = [];
  // 1565-1567, 1573-1574, 1577-1580. Chim Lạc totem pillars, censer, festival flags, legend stelae, gong rack, desk, bollards & signpost
  for (const side of [-1, 1]) {
    for (const tz of [cz + 22.0, cz + 26.0]) {
      const ty = ctx.getHeight(cx + side * 12.5, tz);
      dhW5Crimson.push(makeCylinder(0.14, 0.18, 3.25, 6, cx + side * 12.5, ty + 1.55, tz));
      dhW5Gold.push(makeBox(0.52, 0.42, 0.18, cx + side * 12.5, ty + 3.35, tz));
    }
    for (const fz of [cz + 18.0, cz + 28.0]) {
      const fy = ctx.getHeight(cx + side * 16.5, fz);
      dhW5Wood.push(makeCylinder(0.04, 0.05, 3.8, 5, cx + side * 16.5, fy + 1.85, fz));
      dhW5Crimson.push(makeBox(0.05, 1.25, 0.52, cx + side * 16.5, fy + 3.10, fz + 0.30));
      dhW5Stone.push(makeCylinder(0.14, 0.18, 0.68, 5, cx + side * 14.5, ctx.getHeight(cx + side * 14.5, fz) + 0.34, fz));
    }
  }
  dhW5Stone.push(
    makeBox(0.95, 1.55, 0.24, cx + 16.5, ctx.getHeight(cx + 16.5, cz + 24.0) + 0.78, cz + 24.0),
    makeBox(0.95, 1.55, 0.24, cx - 16.5, ctx.getHeight(cx - 16.5, cz + 20.0) + 0.78, cz + 20.0)
  );
  const gY = ctx.getHeight(cx + 18.5, cz + 23.5);
  dhW5Wood.push(
    makeBox(0.12, 1.90, 0.12, cx + 17.8, gY + 0.90, cz + 23.5),
    makeBox(0.12, 1.90, 0.12, cx + 19.2, gY + 0.90, cz + 23.5),
    makeBox(1.65, 0.14, 0.14, cx + 18.5, gY + 1.88, cz + 23.5),
    makeBox(1.15, 0.78, 0.58, cx - 18.5, ctx.getHeight(cx - 18.5, cz + 27.5) + 0.39, cz + 27.5)
  );
  dhW5Bronze.push(
    makeCylinder(0.28, 0.22, 0.56, 6, cx + 17.5, ctx.getHeight(cx + 17.5, cz + 20.0) + 0.28, cz + 20.0),
    makeCylinder(0.36, 0.36, 0.08, 6, cx + 18.5, gY + 1.28, cz + 23.5, Math.PI * 0.5),
    makeCylinder(0.06, 0.08, 2.15, 6, cx + 14.5, ctx.getHeight(cx + 14.5, cz + 22.0) + 1.08, cz + 22.0)
  );
  dhW5Gold.push(makeBox(0.88, 0.24, 0.10, cx + 14.9, ctx.getHeight(cx + 14.5, cz + 22.0) + 1.85, cz + 22.0));
  addMergedMesh(group, dhW5Stone, ctx.materials.lateriteHoneycomb ?? ctx.materials.stone, 'DenHungWave5Stone', false, true);
  addMergedMesh(group, dhW5Crimson, ctx.materials.crimsonLacquer, 'DenHungWave5Crimson', false, true);
  addMergedMesh(group, dhW5Wood, ctx.materials.darkIronwood ?? ctx.materials.darkWood, 'DenHungWave5Wood', false, true);
  addMergedMesh(group, dhW5Roof, ctx.materials.terracottaRoof, 'DenHungWave5Roof', false, true);
  addMergedMesh(group, dhW5Bronze, ctx.materials.bronzePatina ?? ctx.materials.bronze, 'DenHungWave5Bronze', false, true);
  addMergedMesh(group, dhW5Gold, ctx.materials.gold, 'DenHungWave5Gold', false, false);

  addMergedMesh(
    group,
    lanternCoreParts,
    ctx.materials.lanternCore ?? ctx.materials.lanternSilk,
    'DenHungTempleLanternCores',
    false,
    false
  );

  // 6F. Nghĩa Lĩnh Sacred Ancient Forest (Lush Multi-Tier Leaf-Atlas Trees framing the grand stairs & hill flanks — ZERO roof clipping!)
  const forestTrunks: THREE.BufferGeometry[] = [];
  const forestLeaves: THREE.BufferGeometry[] = [];
  const treeRng = mulberry32(842159);
  const addNghiaLinhTree = (tx: number, tz: number, tScale: number, paletteHex: string) => {
    const ty = ctx.getHeight(tx, tz);
    // Sink root collar 1.65m into steep Nghĩa Lĩnh hillside so ZERO trunks float on slopes!
    const th = 6.2 * tScale + 1.65;
    const tTrunk = makeCylinder(0.15 * tScale, 0.30 * tScale, th, 6, tx, ty + th * 0.5 - 1.65, tz);
    forestTrunks.push(tTrunk);
    const crownBaseY = ty + 6.2 * tScale;
    const col = new THREE.Color(paletteHex);
    const addBough = (bx: number, by: number, bz: number, rad: number) => {
      for (let c = 0; c < 5; c++) {
        const isCap = c === 4;
        const card = new THREE.PlaneGeometry(rad * (isCap ? 1.55 : 1.42), rad * (isCap ? 1.55 : 1.15));
        if (isCap) {
          card.rotateX(Math.PI * 0.40);
          card.rotateY(treeRng() * Math.PI);
        } else {
          card.rotateX((c % 2 === 0 ? 1 : -1) * 0.36);
          card.rotateY((c / 4) * Math.PI + treeRng() * 0.4);
        }
        card.translate(bx, by, bz);
        const cnt = card.attributes.position.count;
        const arr = new Float32Array(cnt * 3);
        for (let k = 0; k < cnt; k++) {
          arr[k * 3] = col.r;
          arr[k * 3 + 1] = col.g;
          arr[k * 3 + 2] = col.b;
        }
        card.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
        forestLeaves.push(card);
      }
    };
    addBough(tx, crownBaseY + 0.9 * tScale, tz, 3.8 * tScale);
    // Round 90: Lush primeval Nghĩa Lĩnh understory fern/shrub collar grounding every hillside tree root into the slope
    addBough(tx, ty + 1.05 * tScale, tz, 2.35 * tScale);
    for (let b = 0; b < 4; b++) {
      const ba = (b / 4) * Math.PI * 2 + treeRng() * 0.5;
      const reach = 2.2 * tScale;
      const bStart = new THREE.Vector3(tx, ty + 4.2 * tScale, tz);
      const bEnd = new THREE.Vector3(tx + Math.cos(ba) * reach, crownBaseY + 0.1 * tScale, tz + Math.sin(ba) * reach);
      const bDir = new THREE.Vector3().subVectors(bEnd, bStart);
      const br = new THREE.CylinderGeometry(0.075 * tScale, 0.13 * tScale, bDir.length(), 5);
      br.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), bDir.clone().normalize()));
      br.translate((bStart.x + bEnd.x) * 0.5, (bStart.y + bEnd.y) * 0.5, (bStart.z + bEnd.z) * 0.5);
      forestTrunks.push(br);
      addBough(bEnd.x, bEnd.y, bEnd.z, 2.9 * tScale);
    }
  };
  // Pair sacred trees framing the outer flanks of the SE pilgrimage axis (>= 11m clear of all pavilion roofs & stair sightline!)
  const perpSE = new THREE.Vector2(-dirSE.y, dirSE.x);
  for (let i = 0; i < 22; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const dStep = 11.5 + Math.floor(i / 2) * 4.4;
    const off = side * (11.2 + (i % 3) * 2.4);
    const fx = cx + dirSE.x * dStep + perpSE.x * off;
    const fz = cz + dirSE.y * dStep + perpSE.y * off;
    if (Math.hypot(fx - tombX, fz - tombZ) < 9.5) continue;
    addNghiaLinhTree(fx, fz, 1.05 + treeRng() * 0.42, i % 3 === 0 ? '#235822' : i % 2 === 0 ? '#2d6828' : '#3a722a');
  }
  // Round 90: Mid-slope emerald hillside shrubs & young Chò Chỉ saplings clothing the bare green flanks immediately beside the grand stone steps!
  for (let sIdx = 0; sIdx < 12; sIdx++) {
    const side = sIdx % 2 === 0 ? -1 : 1;
    const dStep = 13.5 + Math.floor(sIdx / 2) * 4.2;
    const off = side * (7.4 + (sIdx % 3) * 1.15);
    const fx = cx + dirSE.x * dStep + perpSE.x * off;
    const fz = cz + dirSE.y * dStep + perpSE.y * off;
    if (Math.hypot(fx - tombX, fz - tombZ) < 8.5) continue;
    addNghiaLinhTree(fx, fz, 0.58 + (sIdx % 3) * 0.12, sIdx % 2 === 0 ? '#286024' : '#336e28');
  }
  // Ring outer West, North, South & East hillside flanks of Núi Nghĩa Lĩnh (clothing the previously bare right green slope!)
  for (let j = 0; j < 34; j++) {
    const ang = THREE.MathUtils.lerp(Math.PI * 0.40, Math.PI * 2.12, j / 33);
    const rad = 24.5 + (j % 3) * 6.8 + treeRng() * 3.2;
    const fx = cx + Math.cos(ang) * rad;
    const fz = cz + Math.sin(ang) * rad;
    if (Math.hypot(fx - tombX, fz - tombZ) < 10.5) continue;
    // Keep SE pilgrimage sightline corridor open
    const relX = fx - cx;
    const relZ = fz - cz;
    const along = relX * dirSE.x + relZ * dirSE.y;
    const perp = Math.abs(relX * perpSE.x + relZ * perpSE.y);
    if (along > 0 && along < 58 && perp < 10.5) continue;
    if (ctx.getHeight(fx, fz) < 2.2) continue;
    addNghiaLinhTree(fx, fz, 1.10 + treeRng() * 0.48, j % 4 === 0 ? '#3f6d29' : j % 2 === 0 ? '#255a23' : '#1e4a20');
  }
  const dhForestMat =
    ctx.materialLib?.getOrCreateStandard({
      map: ctx.pbr.leafAtlas,
      alphaTest: 0.42,
      vertexColors: true,
      roughness: 0.85,
      side: THREE.DoubleSide
    }) ?? ctx.materials.darkWood;
  addMergedMesh(group, forestTrunks, ctx.materials.darkWood, 'DenHungForestTrunks', false, true);
  addMergedMesh(group, forestLeaves, dhForestMat, 'DenHungForestCanopies', false, true);

  addIncenseSmoke(ctx, flagUniforms, group, smokeSources, 'DenHungIncenseSmoke');
  ctx.scene.add(group);
}
