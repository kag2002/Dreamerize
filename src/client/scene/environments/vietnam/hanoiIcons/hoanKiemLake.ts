import * as THREE from 'three';
import { mulberry32, clamp01 } from '../../../framework/math';
import {
  VietnamBuilderContext,
  createArchedWallGeometry,
  createBronzeIncenseTripodParts,
  createForegroundLotusFlowerParts,
  createNotchedLotusPadGeometry,
  createSculptedRockGeometry,
  createVietnameseCurvedRoofGeometry,
  mergeNormalized
} from '../vietnamGeometryHelpers';
import {
  createRoofFinialSetParts,
  tagMotifIds
} from '../vietnamMotifHelpers';
import { VIETNAM_WATER_LEVEL } from '../../../shaders/vietnamHeritageShader';
import { createMergedMesh } from '../../../vietnam/geometry/PartsBuilder';
import {
  createHanoiIconsMaterialPack,
  HANOI_ICONS_ART_UV,
  HANOI_ICONS_RELIEF_UV,
  type HanoiIconsArtKey,
  type HanoiIconsMaterialPack,
  type HanoiIconsReliefKey
} from '../../../textures/hanoiIconsPbrTextures';

/**
 * Core Hanoi Heritage Icons Museum Builder — implements all 128 QC items:
 *   - Chùa Một Cột — Liên Hoa Đài & Hồ Linh Chiểu (`MC-01..32`) at (-48, 22)
 *   - Chính Điện Tam Bảo — Chùa Diên Hựu (`DH-01..32`) at (-48, 43.5)
 *   - Tháp Rùa & Hồ Hoàn Kiếm (`TR-01..32`) at (52, 22)
 *   - Cầu Thê Húc, Đắc Nguyệt Lâu, Trấn Ba Đình, Tháp Bút & Đài Nghiên (`TH-01..32`) at (73..102, 3..14)
 *
 * Shares ONE single 2048×3072 Master PBR & Calligraphic Atlas (`hanoiIconsMasterAtlasMat`)
 * across BOTH complexes -> net GPU material reduction (-7 materials vs legacy)!
 */

import {
  getOrCreateHanoiIconsPack,
  remapUvRect,
  normalizeExtrudeUv,
  remapRelief,
  remapArt,
  makeReliefBox,
  makeReliefCyl,
  makeArtPlane,
  colorizeGeo,
  addTiledFloor,
  addVietnameseRoofWithSoffit,
  createPointedArchBayGeometry,
  addFoliageCanopy,
} from './helpers';

export function buildHoanKiemComplex(ctx: VietnamBuilderContext): THREE.Group {
  const pack = getOrCreateHanoiIconsPack(ctx);
  const group = new THREE.Group();
  group.name = 'TurtleTowerIslet';

  const cx = 52.0;
  const cz = 22.0;
  const isletY = ctx.getHeight(cx, cz);

  ctx.exclusionCircles.push(
    { x: cx, z: cz, r: 12.5 },
    { x: 75.5, z: 3.0, r: 13.5 },
    { x: 90.5, z: 3.0, r: 10.5 },
    { x: 101.0, z: 13.5, r: 9.0 }
  );

  const atlasParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const barkParts: THREE.BufferGeometry[] = [];
  const leafParts: THREE.BufferGeometry[] = [];
  const warmGlowParts: THREE.BufferGeometry[] = [];

  // --------------------------------------------------------------------------
  // 1. SLOPING GRASSY GÒ RÙA MOUND & MOSSY SHORELINE REVETMENT (TR-25..TR-32)
  // --------------------------------------------------------------------------
  // Organic sloping lush emerald grassy Gò Rùa mound (smoothly rising from seamless animated Fresnel water!)
  const moundBot = makeReliefCyl(9.6, 11.4, 1.25, 12, 'lushIsletGrass', cx, VIETNAM_WATER_LEVEL + 0.25, cz);
  const moundMid = makeReliefCyl(7.8, 9.5, 0.72, 12, 'lushIsletGrass', cx, isletY - 0.06, cz);
  const moundTop = makeReliefCyl(6.2, 7.6, 0.36, 10, 'lushIsletGrass', cx, isletY + 0.22, cz);
  atlasParts.push(moundBot, moundMid, moundTop);

  // Natural varied mossy shoreline boulder clusters ringing Gò Rùa (asymmetric sizes, yaws & grassy gaps)
  const grRand = mulberry32(31947);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + (grRand() - 0.5) * 0.18;
    const r = 9.2 + grRand() * 1.15;
    const rx = cx + Math.cos(a) * r;
    const rz = cz + Math.sin(a) * r;
    const w = 0.72 + grRand() * 0.95;
    const h = 0.42 + grRand() * 0.48;
    const d = 0.68 + grRand() * 0.82;
    const reliefKey = i % 3 === 0 ? 'lushIsletGrass' : i % 3 === 1 ? 'monolithicStoneDrum' : 'thapRuaMossyStucco';
    const rock = remapRelief(createSculptedRockGeometry(3100 + i * 29, w, h, d, 1), reliefKey);
    rock.rotateY(grRand() * Math.PI * 2);
    rock.rotateX((grRand() - 0.5) * 0.22);
    rock.translate(rx, VIETNAM_WATER_LEVEL + h * 0.24, rz);
    atlasParts.push(rock);
    // Secondary mossy companion stone on alternating clusters
    if (i % 2 === 0) {
      const subA = a + (grRand() - 0.5) * 0.14;
      const subR = r + 0.55 + grRand() * 0.45;
      const sw = 0.45 + grRand() * 0.55;
      const sh = 0.28 + grRand() * 0.28;
      const sd = 0.42 + grRand() * 0.50;
      const subRock = remapRelief(
        createSculptedRockGeometry(3300 + i * 37, sw, sh, sd, 1),
        i % 4 === 0 ? 'lushIsletGrass' : 'monolithicStoneDrum'
      );
      subRock.rotateY(grRand() * Math.PI * 2);
      subRock.translate(cx + Math.cos(subA) * subR, VIETNAM_WATER_LEVEL + sh * 0.16, cz + Math.sin(subA) * subR);
      atlasParts.push(subRock);
    }
  }

  // --------------------------------------------------------------------------
  // 2. THÁP RÙA — ICONIC WEATHERED 3-TIER + SOLIDLY ANCHORED TIER 4 CROWN (TR-01..TR-24)
  // Rectangular footprint: Long sides (North/South, X-axis) = 6.2m (3 pointed arches: narrow-wide-narrow)
  //                        Short sides (East/West, Z-axis) = 4.5m (2 pointed arches)
  // --------------------------------------------------------------------------
  const baseY = isletY + 0.38;
  // Stepped weathered stone plinth
  atlasParts.push(
    makeReliefBox(7.2, 0.48, 5.5, 'monolithicStoneDrum', cx, baseY + 0.24, cz),
    makeReliefBox(6.6, 0.32, 4.9, 'thapRuaMossyStucco', cx, baseY + 0.62, cz)
  );

  // Helper to build one complete Gothic-Vietnamese arched tier (Tier 1 or Tier 2)
  const addThapRuaArchedTier = (
    ty: number,
    w: number,
    d: number,
    h: number,
    wallT: number
  ) => {
    // Dark recessed vaulted interior core (creates deep authentic architectural shadow through the pointed arches!)
    atlasParts.push(makeReliefBox(w - wallT * 2.2, h - 0.15, d - wallT * 2.2, 'darkTimberSoffit', cx, ty + h * 0.5, cz));

    // Long sides (North & South: 3 pointed arches: narrow-wide-narrow)
    const sideW = w * 0.29;
    const midW = w - sideW * 2;
    for (const sz of [-1, 1]) {
      const zPos = cz + sz * (d * 0.5 - wallT * 0.5);
      // Center wide pointed arch
      const midArch = remapRelief(
        createPointedArchBayGeometry(midW, h, wallT, midW * 0.66, h * 0.80),
        'thapRuaMossyStucco'
      );
      midArch.translate(cx, ty, zPos);
      atlasParts.push(midArch);
      // Left & right narrower pointed arches
      for (const sx of [-1, 1]) {
        const sArch = remapRelief(
          createPointedArchBayGeometry(sideW, h, wallT, sideW * 0.58, h * 0.74),
          'thapRuaMossyStucco'
        );
        sArch.translate(cx + sx * (midW * 0.5 + sideW * 0.5), ty, zPos);
        atlasParts.push(sArch);
      }
      // Vertical decorative pilasters between bays & corners
      for (const px of [-w * 0.48, -midW * 0.5, midW * 0.5, w * 0.48]) {
        atlasParts.push(
          makeReliefBox(0.24, h, 0.14, 'thapRuaOchrePebble', cx + px, ty + h * 0.5, zPos + sz * (wallT * 0.5 + 0.04))
        );
      }
    }

    // Short sides (East & West: 2 pointed arches)
    const bayD = d * 0.5;
    for (const sx of [-1, 1]) {
      const xPos = cx + sx * (w * 0.5 - wallT * 0.5);
      for (const sz of [-1, 1]) {
        const sArch = remapRelief(
          createPointedArchBayGeometry(bayD, h, wallT, bayD * 0.58, h * 0.76),
          'thapRuaMossyStucco'
        );
        sArch.rotateY(Math.PI * 0.5);
        sArch.translate(xPos, ty, cz + sz * (bayD * 0.5));
        atlasParts.push(sArch);
      }
      for (const pz of [-d * 0.48, 0, d * 0.48]) {
        atlasParts.push(
          makeReliefBox(0.14, h, 0.24, 'thapRuaOchrePebble', xPos + sx * (wallT * 0.5 + 0.04), ty + h * 0.5, cz + pz)
        );
      }
    }
  };

  // TIER 1
  const t1Y = baseY + 0.78;
  const t1H = 2.65;
  addThapRuaArchedTier(t1Y, 6.2, 4.5, t1H, 0.44);
  // Multi-stepped cornice + ochre pebbled parapet around Tier 1 -> Tier 2 ledge
  const t1TopY = t1Y + t1H;
  atlasParts.push(
    makeReliefBox(6.65, 0.22, 4.95, 'thapRuaOchrePebble', cx, t1TopY + 0.11, cz),
    makeReliefBox(6.48, 0.14, 4.78, 'thapRuaMossyStucco', cx, t1TopY + 0.28, cz)
  );
  // Low pebbled parapet walls on Tier 1 roof ledge
  for (const sz of [-2.22, 2.22]) {
    atlasParts.push(makeReliefBox(6.35, 0.46, 0.20, 'thapRuaOchrePebble', cx, t1TopY + 0.56, cz + sz));
  }
  for (const sx of [-3.08, 3.08]) {
    atlasParts.push(makeReliefBox(0.20, 0.46, 4.64, 'thapRuaOchrePebble', cx + sx, t1TopY + 0.56, cz));
  }

  // TIER 2
  const t2Y = t1TopY + 0.35;
  const t2H = 2.25;
  addThapRuaArchedTier(t2Y, 5.0, 3.6, t2H, 0.38);
  const t2TopY = t2Y + t2H;
  atlasParts.push(
    makeReliefBox(5.42, 0.20, 4.02, 'thapRuaOchrePebble', cx, t2TopY + 0.10, cz)
  );
  // Pierced spindle balustrade on Tier 2 -> Tier 3 ledge (TR-14)
  for (const sz of [-1.84, 1.84]) {
    atlasParts.push(makeReliefBox(5.16, 0.09, 0.14, 'thapRuaOchrePebble', cx, t2TopY + 0.58, cz + sz));
    for (let px = -2.4; px <= 2.41; px += 0.30) {
      atlasParts.push(makeReliefBox(0.08, 0.38, 0.08, 'thapRuaMossyStucco', cx + px, t2TopY + 0.36, cz + sz));
    }
  }
  for (const sx of [-2.52, 2.52]) {
    atlasParts.push(makeReliefBox(0.14, 0.09, 3.76, 'thapRuaOchrePebble', cx + sx, t2TopY + 0.58, cz));
    for (let pz = -1.6; pz <= 1.61; pz += 0.32) {
      atlasParts.push(makeReliefBox(0.08, 0.38, 0.08, 'thapRuaMossyStucco', cx + sx, t2TopY + 0.36, cz + pz));
    }
  }

  // TIER 3 (Solid weathered mossy stucco with recessed "龜 塔" plaque on long sides & circular emblem on short sides!)
  const t3Y = t2TopY + 0.20;
  const t3H = 1.65;
  atlasParts.push(
    makeReliefBox(3.75, t3H, 2.68, 'thapRuaMossyStucco', cx, t3Y + t3H * 0.5, cz),
    // Recessed "龜 塔" calligraphic plaques on South (+Z) & North (-Z) long sides
    makeReliefBox(1.52, 0.72, 0.10, 'thapRuaOchrePebble', cx, t3Y + t3H * 0.52, cz + 1.35),
    makeArtPlane(1.38, 0.58, 'thapRuaPlaque', cx, t3Y + t3H * 0.52, cz + 1.41, 0),
    makeReliefBox(1.52, 0.72, 0.10, 'thapRuaOchrePebble', cx, t3Y + t3H * 0.52, cz - 1.35),
    makeArtPlane(1.38, 0.58, 'thapRuaPlaque', cx, t3Y + t3H * 0.52, cz - 1.41, Math.PI),
    // Short-side circular relief medallions (East & West)
    makeReliefCyl(0.36, 0.36, 0.10, 8, 'thapRuaOchrePebble', cx - 1.89, t3Y + t3H * 0.52, cz, 0, 0, Math.PI * 0.5),
    makeReliefCyl(0.36, 0.36, 0.10, 8, 'thapRuaOchrePebble', cx + 1.89, t3Y + t3H * 0.52, cz, 0, 0, Math.PI * 0.5)
  );

  // TIER 3 CURVED MOSSY CLAY-TILE LOWER EAVE + SOLIDLY ANCHORED TIER 4 CROWN & ROOF (ZERO floating horns!)
  const t3RoofY = t3Y + t3H;
  addVietnameseRoofWithSoffit(
    atlasParts,
    cx,
    t3RoofY,
    cz,
    4.65,
    3.58,
    2.45,
    1.72,
    0.88,
    0.34,
    'ngoiMuiHaiMossy',
    'darkTimberSoffit'
  );
  // Tier 4 lantern box anchored SOLIDLY inside Tier 3 roof crown (overlapping by 0.22m!)
  const t4Y = t3RoofY + 0.66;
  const t4H = 0.92;
  atlasParts.push(
    makeReliefBox(2.25, t4H, 1.56, 'thapRuaMossyStucco', cx, t4Y + t4H * 0.5, cz),
    makeReliefBox(2.42, 0.14, 1.72, 'thapRuaOchrePebble', cx, t4Y + t4H, cz)
  );
  // Tier 4 curved hipped roof + 4 hip-ridge corner dragons + central gourd finial (bầu hồ lô)
  const t4RoofY = t4Y + t4H + 0.04;
  addVietnameseRoofWithSoffit(
    atlasParts,
    cx,
    t4RoofY,
    cz,
    3.08,
    2.36,
    0.68,
    0.32,
    0.96,
    0.30,
    'ngoiMuiHaiMossy',
    'darkTimberSoffit'
  );
  // 4 sculpted corner hip-ridge scrolls resting firmly on Tier 4 roof corners
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      atlasParts.push(
        makeReliefBox(0.14, 0.24, 0.42, 'thapRuaOchrePebble', cx + sx * 1.32, t4RoofY + 0.20, cz + sz * 0.98, Math.atan2(sx, sz), -0.35)
      );
    }
  }
  // Central gourd finial (bầu hồ lô) crowning Tháp Rùa
  atlasParts.push(
    makeReliefCyl(0.18, 0.24, 0.22, 8, 'thapRuaOchrePebble', cx, t4RoofY + 1.06, cz),
    makeReliefCyl(0.10, 0.18, 0.26, 8, 'thapRuaOchrePebble', cx, t4RoofY + 1.28, cz),
    makeReliefCyl(0.03, 0.11, 0.28, 8, 'thapRuaOchrePebble', cx, t4RoofY + 1.52, cz)
  );

  // --------------------------------------------------------------------------
  // 3. CẦU THÊ HÚC — VIBRANT VERMILION-SCARLET CURVED WOODEN BRIDGE (TH-01..TH-08)
  // Spanning x = 80.5 (Đảo Ngọc / Đắc Nguyệt Lâu) to x = 100.5 (East shore) along z = 3.0
  // --------------------------------------------------------------------------
  const ngocZ = 3.0;
  const brStartX = 81.2;
  const brEndX = 100.4;
  const brLen = brEndX - brStartX;
  const brW = 2.65;
  const spans = 15; // Authentic 15 pairs of splayed round vermilion piles!
  const deckBaseY = VIETNAM_WATER_LEVEL + 1.35;
  const archRise = 1.65;

  const getBridgeY = (t: number) => deckBaseY + Math.sin(t * Math.PI) * archRise;

  // Dressed-stone abutments + cascading yellow-flower planter boxes at both ends
  for (const ax of [brStartX - 0.55, brEndX + 0.55]) {
    atlasParts.push(
      makeReliefBox(1.4, 2.3, brW + 0.8, 'monolithicStoneDrum', ax, VIETNAM_WATER_LEVEL + 0.25, ngocZ)
    );
    for (const sz of [-1, 1]) {
      atlasParts.push(
        makeReliefBox(1.1, 0.55, 0.55, 'monolithicStoneDrum', ax, deckBaseY + 0.22, ngocZ + sz * (brW * 0.5 + 0.35)),
        makeReliefBox(0.96, 0.24, 0.42, 'lushIsletGrass', ax, deckBaseY + 0.56, ngocZ + sz * (brW * 0.5 + 0.35))
      );
      // Warm golden flower cluster accent
      const fl = new THREE.SphereGeometry(0.18, 8, 6);
      fl.scale(2.2, 0.8, 1.0);
      fl.translate(ax, deckBaseY + 0.72, ngocZ + sz * (brW * 0.5 + 0.35));
      goldParts.push(fl);
    }
  }

  // 15 pairs of outward-splayed round vermilion piles + crossbeams + curved arch girders + dark plank deck + X-braced railings + warm bulb string
  for (let i = 0; i <= spans; i++) {
    const t = i / spans;
    const x = brStartX + t * brLen;
    const y = getBridgeY(t);
    const pileH = y - (VIETNAM_WATER_LEVEL - 1.2);

    // Outward-splayed round vermilion piles + transverse cap beam
    for (const sz of [-1, 1]) {
      atlasParts.push(
        makeReliefCyl(0.10, 0.12, pileH, 8, 'vermilionBridgeWood', x, y - pileH * 0.5 - 0.08, ngocZ + sz * (brW * 0.48), 0, sz * 0.09, 0)
      );
    }
    atlasParts.push(
      makeReliefBox(0.20, 0.20, brW + 0.45, 'vermilionBridgeWood', x, y - 0.14, ngocZ)
    );

    if (i < spans) {
      const tNext = (i + 1) / spans;
      const xNext = brStartX + tNext * brLen;
      const yNext = getBridgeY(tNext);
      const segDx = xNext - x;
      const segDy = yNext - y;
      const segLen = Math.hypot(segDx, segDy);
      const slope = Math.atan2(segDy, segDx);
      const mx = (x + xNext) * 0.5;
      const my = (y + yNext) * 0.5;

      // Dark transverse plank deck
      atlasParts.push(
        makeReliefBox(segLen + 0.04, 0.14, brW, 'agedIronwood', mx, my, ngocZ, 0, 0, slope)
      );

      // Curved vermilion arch fascia girders + low authentic railing (top rail, bottom curb, posts, X-bracing, spindles) + warm bulb
      for (const sz of [-1, 1]) {
        const rz = ngocZ + sz * (brW * 0.5 - 0.06);
        atlasParts.push(
          // Lower curved arch fascia girder
          makeReliefBox(segLen + 0.06, 0.24, 0.14, 'vermilionBridgeWood', mx, my - 0.12, rz, 0, 0, slope),
          // Top handrail (authentic low 0.78m height)
          makeReliefBox(segLen + 0.05, 0.09, 0.10, 'vermilionBridgeWood', mx, my + 0.76, rz, 0, 0, slope),
          // Mid rail
          makeReliefBox(segLen + 0.05, 0.06, 0.08, 'vermilionBridgeWood', mx, my + 0.42, rz, 0, 0, slope),
          // Vertical railing post
          makeReliefBox(0.09, 0.84, 0.09, 'vermilionBridgeWood', x, y + 0.40, rz),
          // Authentic X-brace crossbars inside railing bay
          makeReliefBox(segLen * 0.92, 0.05, 0.05, 'vermilionBridgeWood', mx, my + 0.40, rz, 0, 0, slope + 0.48),
          makeReliefBox(segLen * 0.92, 0.05, 0.05, 'vermilionBridgeWood', mx, my + 0.40, rz, 0, 0, slope - 0.48)
        );
        // Warm golden bulb string along lower arch fascia
        const bulb = new THREE.SphereGeometry(0.065, 6, 4);
        bulb.translate(mx, my - 0.26, rz + sz * 0.06);
        warmGlowParts.push(bulb);
      }
    }
  }

  // --------------------------------------------------------------------------
  // 4. ĐẮC NGUYỆT LÂU — COMMANDING 2-TIER MOON-GAZING GATE ON-AXIS AT (79.8, 3.0) (TH-09..TH-14)
  // --------------------------------------------------------------------------
  const ngocY = Math.max(VIETNAM_WATER_LEVEL + 0.85, ctx.getHeight(76.5, ngocZ));
  const dnlX = 79.8;
  // Lower arched masonry gatehouse (East-West passage aligned cleanly with Cầu Thê Húc!)
  const dnlArch = remapRelief(
    createArchedWallGeometry(4.4, 3.55, 2.2, 2.15, 2.65),
    'weatheredLimeStucco'
  );
  dnlArch.rotateY(Math.PI * 0.5);
  dnlArch.translate(dnlX, ngocY, ngocZ);
  atlasParts.push(dnlArch);
  // Couplets flanking the East archway (facing Cầu Thê Húc)
  for (const sz of [-1.42, 1.42]) {
    atlasParts.push(
      makeReliefBox(0.08, 1.85, 0.34, 'tamBaoGoldLacquer', dnlX + 1.12, ngocY + 1.55, ngocZ + sz),
      makeArtPlane(0.30, 1.75, 'cauDoiPair', dnlX + 1.18, ngocY + 1.55, ngocZ + sz, Math.PI * 0.5, 0, true)
    );
  }
  // Lower opaque curved dark mossy roof
  const dnlRoof1Y = ngocY + 3.52;
  addVietnameseRoofWithSoffit(
    atlasParts,
    dnlX,
    dnlRoof1Y,
    ngocZ,
    4.6,
    6.4,
    2.7,
    4.1,
    1.15,
    0.45,
    'ngoiMuiHaiMossy',
    'darkTimberSoffit'
  );
  // Upper pavilion with pale turquoise dragon/cloud relief panel anchored snugly onto lower roof + circular Moon Oculus + "得 月 樓" plaque!
  const dnlUpperY = dnlRoof1Y + 0.92;
  atlasParts.push(
    makeReliefBox(2.55, 1.85, 3.9, 'dacNguyetTurquoise', dnlX, dnlUpperY + 0.92, ngocZ),
    // Circular moon oculus recessed ring on East, West & South faces
    makeReliefCyl(0.56, 0.56, 0.14, 8, 'darkTimberSoffit', dnlX + 1.26, dnlUpperY + 0.88, ngocZ, 0, 0, Math.PI * 0.5),
    makeReliefCyl(0.56, 0.56, 0.14, 8, 'darkTimberSoffit', dnlX - 1.26, dnlUpperY + 0.88, ngocZ, 0, 0, Math.PI * 0.5),
    makeReliefCyl(0.48, 0.48, 0.14, 8, 'darkTimberSoffit', dnlX, dnlUpperY + 0.80, ngocZ + 1.94, 0, Math.PI * 0.5, 0),
    // Crimson-gold "得 月 樓" plaques on East (bridge arrival) & South (camera 05 view)
    makeReliefBox(0.10, 0.52, 1.56, 'tamBaoGoldLacquer', dnlX + 1.30, dnlUpperY + 1.56, ngocZ),
    makeArtPlane(1.48, 0.44, 'dacNguyetLauPlaque', dnlX + 1.37, dnlUpperY + 1.56, ngocZ, Math.PI * 0.5),
    makeReliefBox(1.56, 0.52, 0.10, 'tamBaoGoldLacquer', dnlX, dnlUpperY + 1.56, ngocZ + 1.98),
    makeArtPlane(1.48, 0.44, 'dacNguyetLauPlaque', dnlX, dnlUpperY + 1.56, ngocZ + 2.04, 0)
  );
  // Upper opaque curved dark mossy roof + ridge finial
  const dnlRoof2Y = dnlUpperY + 1.82;
  addVietnameseRoofWithSoffit(
    atlasParts,
    dnlX,
    dnlRoof2Y,
    ngocZ,
    3.9,
    5.4,
    0.65,
    2.2,
    1.35,
    0.42,
    'ngoiMuiHaiMossy',
    'darkTimberSoffit'
  );
  const dnlFin = createRoofFinialSetParts(dnlX, dnlRoof2Y + 1.57, ngocZ, 2.05, Math.PI * 0.5, 0.56, false);
  for (const p of dnlFin.mainParts) atlasParts.push(remapRelief(p, 'monolithicStoneDrum'));
  goldParts.push(...dnlFin.goldParts);

  // --------------------------------------------------------------------------
  // 5. TRẤN BA ĐÌNH — OPEN-AIR 4-SIDED WAVE-QUELLING PAVILION ON ĐẢO NGỌC (73.4, 3.0) (TH-15..TH-20)
  // Completely replaces the blank windowless white cube!
  // --------------------------------------------------------------------------
  const tbdX = 73.4;
  // Carved stone quay platform + stone balustrade + natural mossy shoreline revetment
  atlasParts.push(
    makeReliefBox(9.2, 1.65, 9.2, 'monolithicStoneDrum', tbdX, ngocY - 0.58, ngocZ),
    makeReliefBox(8.6, 0.14, 8.6, 'batTrangFloor', tbdX, ngocY + 0.28, ngocZ)
  );
  // Stone balustrade around Trấn Ba Đình quay (leaving East path to Đắc Nguyệt Lâu open)
  for (const sz of [-4.2, 4.2]) {
    atlasParts.push(makeReliefBox(8.4, 0.58, 0.22, 'monolithicStoneDrum', tbdX, ngocY + 0.62, ngocZ + sz));
  }
  atlasParts.push(makeReliefBox(0.22, 0.58, 8.4, 'monolithicStoneDrum', tbdX - 4.2, ngocY + 0.62, ngocZ));
  // Natural varied mossy shoreline boulders around Đảo Ngọc
  const dnRand = mulberry32(42917);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + (dnRand() - 0.5) * 0.20;
    const rad = 6.0 + dnRand() * 0.95;
    const rx = tbdX + Math.cos(a) * rad;
    const rz = ngocZ + Math.sin(a) * rad;
    if (rx > 79.0 && Math.abs(rz - ngocZ) < 2.5) continue;
    const rw = 0.68 + dnRand() * 0.88;
    const rh = 0.40 + dnRand() * 0.46;
    const rd = 0.62 + dnRand() * 0.80;
    const rock = remapRelief(
      createSculptedRockGeometry(4200 + i * 31, rw, rh, rd, 1),
      i % 2 === 0 ? 'lushIsletGrass' : 'monolithicStoneDrum'
    );
    rock.rotateY(dnRand() * Math.PI * 2);
    rock.translate(rx, VIETNAM_WATER_LEVEL + rh * 0.22, rz);
    atlasParts.push(rock);
  }

  // 8 outer + 4 inner crimson columns on stone lotus bases (OPEN-AIR on all 4 sides!)
  const tbdFloorY = ngocY + 0.35;
  const outerOff = [-2.85, 0, 2.85];
  for (const ox of outerOff) {
    for (const oz of outerOff) {
      if (ox === 0 && oz === 0) continue;
      atlasParts.push(
        makeReliefCyl(0.24, 0.28, 0.22, 8, 'monolithicStoneDrum', tbdX + ox, tbdFloorY + 0.11, ngocZ + oz),
        makeReliefCyl(0.14, 0.16, 3.15, 8, 'tamBaoGoldLacquer', tbdX + ox, tbdFloorY + 1.78, ngocZ + oz)
      );
    }
  }
  // 4 taller inner crimson columns supporting the upper pavilion tier
  for (const ix of [-1.45, 1.45]) {
    for (const iz of [-1.45, 1.45]) {
      atlasParts.push(
        makeReliefCyl(0.24, 0.28, 0.22, 8, 'monolithicStoneDrum', tbdX + ix, tbdFloorY + 0.11, ngocZ + iz),
        makeReliefCyl(0.15, 0.17, 4.95, 8, 'tamBaoGoldLacquer', tbdX + ix, tbdFloorY + 2.68, ngocZ + iz)
      );
    }
  }
  // Perimeter red-gold lintel beams + "鎮 波 亭" plaque on South & East faces
  for (const s of [-2.85, 2.85]) {
    atlasParts.push(
      makeReliefBox(5.9, 0.26, 0.22, 'tamBaoGoldLacquer', tbdX, tbdFloorY + 3.28, ngocZ + s),
      makeReliefBox(0.22, 0.26, 5.9, 'tamBaoGoldLacquer', tbdX + s, tbdFloorY + 3.28, ngocZ)
    );
  }
  atlasParts.push(
    makeReliefBox(1.85, 0.56, 0.10, 'tamBaoGoldLacquer', tbdX, tbdFloorY + 2.95, ngocZ + 2.95),
    makeArtPlane(1.75, 0.48, 'tranBaDinhPlaque', tbdX, tbdFloorY + 2.95, ngocZ + 3.02, 0),
    makeReliefBox(0.10, 0.56, 1.85, 'tamBaoGoldLacquer', tbdX + 2.95, tbdFloorY + 2.95, ngocZ),
    makeArtPlane(1.75, 0.48, 'tranBaDinhPlaque', tbdX + 3.02, tbdFloorY + 2.95, ngocZ, Math.PI * 0.5)
  );
  // 2-tier 8-eave curved dark mossy tiled roof + central gourd finial
  const tbdRoof1Y = tbdFloorY + 3.38;
  addVietnameseRoofWithSoffit(
    atlasParts,
    tbdX,
    tbdRoof1Y,
    ngocZ,
    7.8,
    7.8,
    3.6,
    3.6,
    1.45,
    0.65,
    'ngoiMuiHaiMossy',
    'darkTimberSoffit'
  );
  const tbdRoof2Y = tbdRoof1Y + 1.55;
  addVietnameseRoofWithSoffit(
    atlasParts,
    tbdX,
    tbdRoof2Y,
    ngocZ,
    4.9,
    4.9,
    0.55,
    0.55,
    1.75,
    0.58,
    'ngoiMuiHaiMossy',
    'darkTimberSoffit'
  );
  // Central gilded gourd finial crowning Trấn Ba Đình
  const gourd = new THREE.CylinderGeometry(0.06, 0.22, 0.65, 8);
  gourd.translate(tbdX, tbdRoof2Y + 2.02, ngocZ);
  goldParts.push(gourd);

  // Bronze incense tripod between Đắc Nguyệt Lâu & Trấn Ba Đình
  const dnsTripod = createBronzeIncenseTripodParts(77.2, tbdFloorY + 0.02, ngocZ, 0.66);
  for (const p of dnsTripod.limestoneParts) atlasParts.push(remapRelief(p, 'monolithicStoneDrum'));
  bronzeParts.push(...dnsTripod.bronzeParts);
  goldParts.push(...dnsTripod.goldParts);

  // --------------------------------------------------------------------------
  // 6. THÁP BÚT (PEN TOWER) AT (102, 14) & ĐÀI NGHIÊN (INKSLAB ON 3 TOADS) AT (97.2, 12.2) (TH-21..TH-30)
  // --------------------------------------------------------------------------
  const butX = 102.0;
  const butZ = 14.0;
  const butY = ctx.getHeight(butX, butZ);

  // Paved lakeside stone promenade around Tháp Bút & Đài Nghiên
  addTiledFloor(atlasParts, 99.5, 13.5, 13.0, 11.5, butY + 0.06, 4, 4, 'monolithicStoneDrum');

  // Craggy mossy Núi Độc Tôn rockery mound supporting Tháp Bút
  for (let k = 0; k < 9; k++) {
    const a = (k / 8) * Math.PI * 2;
    const rOff = k === 0 ? 0 : 1.85;
    const rock = remapRelief(
      createSculptedRockGeometry(5100 + k * 29, k === 0 ? 2.75 : 1.55, k === 0 ? 2.1 : 1.35, k === 0 ? 2.65 : 1.45, k === 0 ? 2 : 1),
      'thapButSandstone'
    );
    rock.translate(butX + Math.cos(a) * rOff, butY + (k === 0 ? 1.15 : 0.62), butZ + Math.sin(a) * rOff);
    atlasParts.push(rock);
  }
  // Mossy turf accents nestled into Núi Độc Tôn rock crevices
  for (let m = 0; m < 5; m++) {
    const a = (m / 5) * Math.PI * 2 + 0.3;
    atlasParts.push(
      makeReliefCyl(0.55, 0.72, 0.22, 8, 'lushIsletGrass', butX + Math.cos(a) * 1.45, butY + 1.35, butZ + Math.sin(a) * 1.45)
    );
  }

  // 5-story tapering weathered sandstone Tháp Bút tower (total ~9.5m) + sharp calligraphy brush-tip apex
  let tierY = butY + 2.25;
  const tierSpecs = [
    { w: 1.62, h: 1.38 },
    { w: 1.38, h: 1.28 },
    { w: 1.16, h: 1.18 },
    { w: 0.96, h: 1.08 },
    { w: 0.78, h: 0.96 }
  ];
  for (let idx = 0; idx < tierSpecs.length; idx++) {
    const ts = tierSpecs[idx];
    atlasParts.push(
      makeReliefBox(ts.w, ts.h, ts.w, 'thapButSandstone', butX, tierY + ts.h * 0.5, butZ),
      makeReliefBox(ts.w + 0.22, 0.14, ts.w + 0.22, 'monolithicStoneDrum', butX, tierY + ts.h + 0.07, butZ)
    );
    tierY += ts.h + 0.14;
  }
  // Crisp vertical "寫 青 天" (Tả Thanh Thiên) cartouche spanning Tiers 2–4 on West (-X) & South (+Z) faces!
  const cartoucheY = butY + 5.25;
  atlasParts.push(
    makeReliefBox(0.10, 2.75, 0.62, 'thapButSandstone', butX - 0.64, cartoucheY, butZ),
    makeArtPlane(0.54, 2.62, 'taThanhThienCartouche', butX - 0.70, cartoucheY, butZ, -Math.PI * 0.5, 0, true),
    makeReliefBox(0.62, 2.75, 0.10, 'thapButSandstone', butX, cartoucheY, butZ + 0.64),
    makeArtPlane(0.54, 2.62, 'taThanhThienCartouche', butX, cartoucheY, butZ + 0.70, 0, 0, true)
  );
  // Sharp calligraphy brush-tip apex (Ngọn Bút) via LatheGeometry
  const nibPts = [
    new THREE.Vector2(0.32, 0.0),
    new THREE.Vector2(0.42, 0.36),
    new THREE.Vector2(0.36, 0.78),
    new THREE.Vector2(0.22, 1.30),
    new THREE.Vector2(0.09, 1.82),
    new THREE.Vector2(0.015, 2.25)
  ];
  const brushNib = remapRelief(new THREE.LatheGeometry(nibPts, 8), 'thapButSandstone');
  brushNib.translate(butX, tierY, butZ);
  atlasParts.push(brushNib);

  // ĐÀI NGHIÊN (Inkslab Gate) at (97.2, 12.2) — Masonry archway with couplets + hollowed half-peach dark stone inkslab on 3 sculpted stone toads (Ba Con Thiềm Thừ)!
  const dnX = 97.2;
  const dnZ = 12.2;
  const dnY = ctx.getHeight(dnX, dnZ);
  const dnArch = remapRelief(
    createArchedWallGeometry(3.4, 3.25, 1.05, 1.65, 2.25),
    'thapButSandstone'
  );
  dnArch.translate(dnX, dnY, dnZ);
  atlasParts.push(
    dnArch,
    makeReliefBox(3.75, 0.24, 1.35, 'monolithicStoneDrum', dnX, dnY + 3.36, dnZ)
  );
  // Couplets flanking Đài Nghiên archway (facing South/West camera 06!)
  for (const sx of [-1.22, 1.22]) {
    atlasParts.push(
      makeReliefBox(0.32, 1.95, 0.08, 'tamBaoGoldLacquer', dnX + sx, dnY + 1.55, dnZ + 0.56),
      makeArtPlane(0.28, 1.85, 'cauDoiPair', dnX + sx, dnY + 1.55, dnZ + 0.62, 0, 0, true)
    );
  }
  // 3 Sculpted Stone Toads (Ba Con Thiềm Thừ) supporting the hollowed half-peach dark stone Inkslab!
  const toadY = dnY + 3.66;
  for (let t = 0; t < 3; t++) {
    const a = (t / 3) * Math.PI * 2 + Math.PI * 0.5;
    const tx = dnX + Math.cos(a) * 0.58;
    const tz = dnZ + Math.sin(a) * 0.42;
    const toadBody = remapRelief(new THREE.SphereGeometry(0.28, 8, 6), 'monolithicStoneDrum');
    toadBody.scale(1.15, 0.72, 1.35);
    toadBody.rotateY(-a);
    toadBody.translate(tx, toadY, tz);
    const toadHead = remapRelief(new THREE.SphereGeometry(0.16, 6, 5), 'monolithicStoneDrum');
    toadHead.translate(tx + Math.cos(a) * 0.26, toadY + 0.08, tz + Math.sin(a) * 0.26);
    atlasParts.push(toadBody, toadHead);
  }
  // Unmistakable hollowed half-peach dark stone inkslab (Đài Nghiên) resting on the 3 toads
  const peachOuter = remapRelief(
    new THREE.SphereGeometry(0.76, 8, 6, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58),
    'thapButSandstone'
  );
  peachOuter.scale(1.32, 0.68, 0.96);
  peachOuter.translate(dnX, dnY + 4.38, dnZ);
  const inkBasin = remapRelief(new THREE.CylinderGeometry(0.72, 0.62, 0.14, 8), 'darkTimberSoffit');
  inkBasin.scale(1.25, 1.0, 0.88);
  inkBasin.translate(dnX, dnY + 4.30, dnZ);
  atlasParts.push(peachOuter, inkBasin);

  // --------------------------------------------------------------------------
  // 7. WEEPING WILLOWS, LỘC VỪNG & HANOI LAKESIDE PROMENADE GROVE AROUND HỒ HOÀN KIẾM (TR-31, TH-31..32)
  //    Keeps Gò Rùa grassy mound & Tháp Rùa -> Đền Ngọc Sơn -> Cầu Thê Húc sightline 100% open (ref 03 & 70!),
  //    while enveloping the North, NE & East lakefront promenade in lush ancient Hanoi willows & Lộc Vừng trees!
  // --------------------------------------------------------------------------
  const willowSpots: Array<[number, number, number, number, boolean, number[]?]> = [
    // Đảo Ngọc (Đền Ngọc Sơn) lush sacred grove framing behind Trấn Ba Đình & Đắc Nguyệt Lâu (ref 70!)
    [62.5, -5.8, 1.18, 601, false],
    [68.5, -7.8, 1.24, 603, false],
    [77.5, -6.2, 1.28, 604, false, [0x2a6626, 0x3b8033, 0xd8462c]],  // Red-tassel Lộc Vừng behind Đắc Nguyệt Lâu
    [85.5, -9.8, 1.16, 608, true],                                    // Weeping willow arching behind Cầu Thê Húc
    [95.5, -9.2, 1.22, 609, false, [0x2d6d28, 0x428838, 0xcf3828]],  // Lộc Vừng & flame canopy north of East shore
    // North lakeside promenade backdrop (creating lush green Hanoi canopy behind Tháp Rùa like ref 03!)
    [45.0, -14.5, 1.28, 610, true],
    [54.0, -16.0, 1.35, 611, false],
    [63.5, -16.5, 1.32, 612, true],
    [74.0, -15.8, 1.38, 613, false],
    [86.5, -17.5, 1.34, 614, false],
    [98.5, -16.5, 1.30, 615, false],
    // East shoreline promenade (framing Old Quarter houses & screening distant modern towers)
    [104.8, 15.8, 1.04, 606, true],
    [106.5, 24.5, 1.18, 616, true],
    [108.0, 32.5, 1.24, 617, false],
    [115.5, 3.0, 1.26, 605, false],
    [116.5, 12.0, 1.32, 618, false],
    [116.5, 19.5, 1.30, 607, false],
    [115.0, 29.0, 1.34, 620, false, [0xd83b28, 0x2e6f2a, 0xe85a38]],  // Hanoi Phượng Vĩ flame tree
    [112.5, -5.5, 1.28, 621, false],
    [108.5, -12.0, 1.26, 622, true],
    // West lakeside promenade framing far-left edge behind Gò Rùa
    [34.0, -8.5, 1.18, 623, true],
    [28.5, 6.5, 1.14, 624, true]
  ];
  for (const [tx, tz, ts, tSeed, isWillow, customPalette] of willowSpots) {
    const ty = Math.max(VIETNAM_WATER_LEVEL + 0.18, ctx.getHeight(tx, tz));
    addFoliageCanopy(
      barkParts,
      leafParts,
      tx,
      ty,
      tz,
      ts,
      tSeed,
      customPalette ?? (isWillow ? [0x4c8e38, 0x5ea144, 0x3a732b] : [0x2a6626, 0x387c32, 0x22541e]),
      isWillow
    );
  }

  // --------------------------------------------------------------------------
  // 8. HỒ HOÀN KIẾM & THÁP RÙA QC EXPANSIONS (Items 026..050)
  // --------------------------------------------------------------------------
  // 027-028. Wrought-iron Gothic lancet window grilles & weathered brick dentil cornice bands seated flush on Tháp Rùa Tiers 1 & 2
  const trTierSpecs = [
    { y: t1Y, w: 6.15, halfD: 2.26, grilleZ: 2.08, grilleSpan: 1.75, corniceH: 2.15 },
    { y: t2Y, w: 4.95, halfD: 1.82, grilleZ: 1.66, grilleSpan: 1.42, corniceH: 1.82 }
  ];
  for (const ts of trTierSpecs) {
    for (const sz of [-1, 1]) {
      atlasParts.push(makeReliefBox(ts.w, 0.14, 0.18, 'thapRuaOchrePebble', cx, ts.y + ts.corniceH, cz + sz * ts.halfD));
      for (const gx of [-ts.grilleSpan, 0, ts.grilleSpan]) {
        bronzeParts.push(new THREE.BoxGeometry(0.04, 1.25, 0.04).translate(cx + gx, ts.y + 0.95, cz + sz * ts.grilleZ));
      }
    }
  }

  // 029-031. Mossy stone boat-landing steps on East Gò Rùa, lakeside sedge tufts & Golden Turtle marker
  for (let st = 0; st < 3; st++) {
    atlasParts.push(
      makeReliefBox(0.55, 0.22, 1.65, 'monolithicStoneDrum', cx + 8.6 + st * 0.45, VIETNAM_WATER_LEVEL + 0.55 - st * 0.18, cz)
    );
  }
  // Lush sun-dappled golden-emerald waterfront sedge & soft grassy rim ringing Gò Rùa (ref 03_thap_rua_ho_hoan_kiem.jpg!)
  for (let rIdx = 0; rIdx < 32; rIdx++) {
    const ra = (rIdx / 32) * Math.PI * 2 + 0.12;
    const rr = 8.8 + (rIdx % 3) * 0.55;
    const rx = cx + Math.cos(ra) * rr;
    const rz = cz + Math.sin(ra) * rr;
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.PlaneGeometry(0.68, 0.54);
      blade.rotateX(0.32 + (b % 2) * 0.14);
      blade.rotateY(ra + b * (Math.PI / 3));
      blade.translate(rx, VIETNAM_WATER_LEVEL + 0.34, rz);
      colorizeGeo(blade, (rIdx + b) % 3 === 0 ? 0x7c8f32 : (rIdx + b) % 2 === 0 ? 0x4b7c2f : 0x3a6a29);
      leafParts.push(blade);
    }
  }
  bronzeParts.push(new THREE.SphereGeometry(0.32, 8, 6).scale(1.3, 0.45, 1.0).translate(92.5, ctx.getHeight(92.5, 19.5) + 0.24, 19.5));

  // 032-036. Expanded Đền Ngọc Sơn sanctuary hall (66.0, 3.0) west of Trấn Ba Đình + Đảo Ngọc props
  const ngocSanctX = 65.5;
  const ngocSanctY = Math.max(ngocY, ctx.getHeight(ngocSanctX, 3.0));
  atlasParts.push(makeReliefBox(6.8, 1.92, 7.6, 'monolithicStoneDrum', ngocSanctX, ngocSanctY - 0.54, 3.0));
  for (const px of [-2.8, 2.8]) {
    for (const pz of [-3.1, -1.0, 1.0, 3.1]) {
      atlasParts.push(makeReliefCyl(0.13, 0.15, 3.1, 8, 'tamBaoGoldLacquer', ngocSanctX + px, ngocSanctY + 1.97, 3.0 + pz));
    }
  }
  atlasParts.push(
    makeReliefBox(5.6, 2.8, 0.36, 'thapRuaOchrePebble', ngocSanctX - 2.6, ngocSanctY + 1.82, 3.0, Math.PI * 0.5),
    makeReliefBox(0.10, 0.58, 2.4, 'tamBaoGoldLacquer', ngocSanctX + 2.86, ngocSanctY + 3.15, 3.0),
    makeArtPlane(2.2, 0.48, 'dacNguyetLauPlaque', ngocSanctX + 2.94, ngocSanctY + 3.15, 3.0, Math.PI * 0.5)
  );
  addVietnameseRoofWithSoffit(atlasParts, ngocSanctX, ngocSanctY + 3.52, 3.0, 7.8, 8.6, 2.2, 4.2, 1.85, 0.55);
  const nsBurner = createBronzeIncenseTripodParts(69.8, ngocSanctY + 0.04, 3.0, 0.58);
  for (const p of nsBurner.limestoneParts) atlasParts.push(remapRelief(p, 'monolithicStoneDrum'));
  bronzeParts.push(...nsBurner.bronzeParts);
  goldParts.push(...nsBurner.goldParts);
  for (const lx of [70.8, 76.2]) {
    atlasParts.push(
      makeReliefBox(0.42, 0.78, 0.42, 'monolithicStoneDrum', lx, ngocSanctY + 0.39, 5.8),
      makeReliefBox(0.46, 0.14, 0.46, 'ngoiMuiHaiMossy', lx, ngocSanctY + 1.15, 5.8)
    );
    warmGlowParts.push(new THREE.BoxGeometry(0.20, 0.22, 0.20).translate(lx, ngocSanctY + 0.92, 5.8));
  }
  atlasParts.push(makeReliefBox(1.8, 0.42, 0.52, 'monolithicStoneDrum', 73.4, ngocSanctY + 0.21, 8.0));

  // Shoreline boat landing & Tháp Bút approach steps kept strictly on dry eastern embankment (clear of open lake water!)
  const dockX = 104.5;
  const dockZ = 19.5;
  const dockY = Math.max(VIETNAM_WATER_LEVEL + 0.36, ctx.getHeight(dockX, dockZ));
  // Tháp Bút approach terrace steps & dedication plinth
  atlasParts.push(
    makeReliefBox(4.2, 0.22, 1.6, 'monolithicStoneDrum', butX - 2.6, butY + 0.12, butZ + 3.2),
    makeReliefBox(0.95, 0.82, 0.48, 'monolithicStoneDrum', butX - 3.6, butY + 0.45, butZ + 1.2)
  );
  // Đài Nghiên bronze brush-rest & Cầu Thê Húc East shore entrance floral planters (on shore, not in lake!)
  bronzeParts.push(new THREE.BoxGeometry(0.65, 0.18, 0.22).translate(dnX, dnY + 0.42, dnZ + 1.15));
  for (const sz of [-1.8, 1.8]) {
    atlasParts.push(makeReliefCyl(0.32, 0.24, 0.42, 8, 'hoaChanhGreenTile', 101.6, ctx.getHeight(101.6, 3.0 + sz) + 0.21, 3.0 + sz));
  }

  // 047-050. Cầu Thê Húc underside iron tie-plates (following curved arch!), Đắc Nguyệt Lâu signboard trim, Phượng Vĩ accent tree & wayfinding post
  for (const bxOff of [-3.2, 0, 3.2]) {
    const tieX = 90.8 + bxOff;
    const tieT = clamp01((tieX - brStartX) / brLen);
    bronzeParts.push(new THREE.BoxGeometry(0.18, 0.12, 2.35).translate(tieX, getBridgeY(tieT) - 0.16, 3.0));
  }
  goldParts.push(new THREE.BoxGeometry(0.06, 0.14, 1.85).translate(80.95, ngocY + 3.35, 3.0));
  addFoliageCanopy(barkParts, leafParts, 115.5, ctx.getHeight(115.5, 25.5), 25.5, 0.92, 619, [0xd83b28, 0x2e6f2a, 0xe85a38]);
  const wfY = ctx.getHeight(95.0, 18.0);
  atlasParts.push(
    makeReliefCyl(0.08, 0.10, 2.15, 6, 'agedIronwood', 95.0, wfY + 1.08, 18.0),
    makeReliefBox(0.75, 0.28, 0.08, 'tamBaoGoldLacquer', 95.0, wfY + 1.95, 18.0)
  );

  // Merge all static batches
  const foliageMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
      map: ctx.pbr.leafAtlas,
      alphaTest: 0.42,
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.02,
      side: THREE.DoubleSide
    })
    : ctx.materials.stone;
  const glowMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
      color: '#fff0b8',
      emissive: '#ffaa33',
      emissiveIntensity: 2.5,
      roughness: 0.25
    })
    : ctx.materials.gold;

  const atlasMesh = createMergedMesh('HoanKiemAtlasMesh', atlasParts, pack.hanoiIconsMasterAtlasMat, true, true);
  if (atlasMesh) group.add(atlasMesh);
  const goldMesh = createMergedMesh('HoanKiemGoldMesh', goldParts, ctx.materials.gold, true, true);
  if (goldMesh) group.add(goldMesh);
  const bronzeMesh = createMergedMesh('HoanKiemBronzeMesh', bronzeParts, ctx.materials.bronze, true, true);
  if (bronzeMesh) group.add(bronzeMesh);
  const barkMesh = createMergedMesh('HoanKiemBarkMesh', barkParts, ctx.materials.bark, true, true);
  if (barkMesh) group.add(barkMesh);
  const leafMesh = createMergedMesh('HoanKiemLeafMesh', leafParts, foliageMat, true, false);
  if (leafMesh) group.add(leafMesh);
  const glowMesh = createMergedMesh('HoanKiemGlowMesh', warmGlowParts, glowMat, false, false);
  if (glowMesh) group.add(glowMesh);

  // --------------------------------------------------------------------------
  // 9. HỒ HOÀN KIẾM & ĐẢO NGỌC WAVE 2 REAL-WORLD DETAILS (Items 226..250)
  // Low-poly batched meshes (castShadow = false, 0 new materials)
  // --------------------------------------------------------------------------
  const hkW2Atlas: THREE.BufferGeometry[] = [];
  const hkW2Gold: THREE.BufferGeometry[] = [];
  const hkW2Bronze: THREE.BufferGeometry[] = [];
  const hkW2Glow: THREE.BufferGeometry[] = [];

  // East-shore boat stalls & kiosks cleared from Hồ Hoàn Kiếm water & Old Quarter vista; keep Đền Ngọc Sơn, Tháp Bút & Tháp Rùa uplight details!
  const elY = ctx.getHeight(104.0, 7.2);
  hkW2Bronze.push(
    new THREE.BoxGeometry(0.75, 1.45, 0.52).translate(104.0, elY + 0.72, 7.2),
    new THREE.ConeGeometry(0.52, 0.32, 4).rotateY(Math.PI * 0.25).translate(104.0, elY + 1.60, 7.2)
  );

  // 231-234. Đền Ngọc Sơn stone guardian lions, Trần Hưng Đạo sanctuary altar, Bát Bửu racks & compact Đảo Ngọc bell stand
  for (const side of [-1, 1]) {
    hkW2Atlas.push(
      makeReliefBox(0.52, 0.42, 0.65, 'monolithicStoneDrum', 69.0, ngocSanctY + 0.21, 3.0 + side * 2.15),
      makeReliefBox(0.36, 0.54, 0.46, 'monolithicStoneDrum', 69.0, ngocSanctY + 0.68, 3.0 + side * 2.15)
    );
    hkW2Bronze.push(
      new THREE.CylinderGeometry(0.03, 0.04, 1.85, 5).translate(66.4, ngocSanctY + 1.35, 3.0 + side * 1.45),
      new THREE.CylinderGeometry(0.03, 0.04, 1.85, 5).translate(66.4, ngocSanctY + 1.35, 3.0 + side * 1.85)
    );
  }
  hkW2Atlas.push(makeReliefBox(1.15, 0.96, 2.6, 'tamBaoGoldLacquer', 64.2, ngocSanctY + 0.90, 3.0));
  hkW2Gold.push(new THREE.BoxGeometry(0.18, 1.15, 0.52).translate(63.85, ngocSanctY + 1.85, 3.0));
  const dnBellY = ctx.getHeight(71.5, -1.2);
  hkW2Atlas.push(
    makeReliefBox(0.14, 2.2, 0.14, 'agedIronwood', 70.7, dnBellY + 1.1, -1.2),
    makeReliefBox(0.14, 2.2, 0.14, 'agedIronwood', 72.3, dnBellY + 1.1, -1.2),
    makeReliefBox(2.0, 0.18, 0.22, 'agedIronwood', 71.5, dnBellY + 2.22, -1.2),
    makeReliefBox(2.2, 0.24, 1.05, 'ngoiMuiHaiMossy', 71.5, dnBellY + 2.45, -1.2)
  );
  hkW2Bronze.push(new THREE.CylinderGeometry(0.24, 0.34, 0.78, 6).translate(71.5, dnBellY + 1.55, -1.2));

  // 235-238. Nguyễn Văn Siêu 1865 stele beside Tháp Bút, 4 brass Tháp Rùa uplight bollards, stone mooring posts & boat-dock awning
  hkW2Atlas.push(
    makeReliefBox(1.05, 0.28, 0.58, 'monolithicStoneDrum', butX - 3.2, butY + 0.14, butZ - 1.8),
    makeReliefBox(0.76, 1.42, 0.18, 'thapButSandstone', butX - 3.2, butY + 0.98, butZ - 1.8)
  );
  for (const sx of [-4.2, 4.2]) {
    for (const sz of [-3.4, 3.4]) {
      hkW2Bronze.push(new THREE.CylinderGeometry(0.09, 0.11, 0.42, 5).translate(cx + sx, baseY + 0.21, cz + sz));
      hkW2Glow.push(new THREE.BoxGeometry(0.10, 0.10, 0.10).translate(cx + sx, baseY + 0.46, cz + sz));
    }
  }

  // Lakeside granite benches kept strictly on dry eastern promenade edge (x = 104.2)
  for (const bz of [8.5, 13.5, 18.5, 23.5]) {
    const by = ctx.getHeight(104.2, bz);
    hkW2Atlas.push(
      makeReliefBox(0.48, 0.12, 1.65, 'monolithicStoneDrum', 104.2, by + 0.42, bz),
      makeReliefBox(0.42, 0.38, 0.16, 'monolithicStoneDrum', 104.2, by + 0.19, bz - 0.62),
      makeReliefBox(0.42, 0.38, 0.16, 'monolithicStoneDrum', 104.2, by + 0.19, bz + 0.62)
    );
  }
  const chY = ctx.getHeight(104.0, 24.5);
  hkW2Atlas.push(
    makeReliefCyl(0.55, 0.32, 0.68, 6, 'monolithicStoneDrum', 104.0, chY + 0.34, 24.5),
    makeReliefCyl(0.22, 0.22, 0.38, 5, 'monolithicStoneDrum', 103.0, chY + 0.19, 24.5),
    makeReliefCyl(0.22, 0.22, 0.38, 5, 'monolithicStoneDrum', 105.0, chY + 0.19, 24.5)
  );
  const clY = ctx.getHeight(103.5, 13.8);
  hkW2Bronze.push(
    new THREE.CylinderGeometry(0.14, 0.22, 2.85, 6).translate(103.5, clY + 1.42, 13.8),
    new THREE.BoxGeometry(0.55, 0.55, 0.24).translate(103.5, clY + 3.05, 13.8)
  );
  hkW2Glow.push(new THREE.BoxGeometry(0.38, 0.38, 0.28).translate(103.5, clY + 3.05, 13.8));

  // 243-250. Đắc Nguyệt Lâu stone parapet, Cầu Thê Húc red entrance lanterns (on grounded posts!), portrait-artist easels, Rùa Cổ plinth, leaning Lộc Vừng bough, drinking fountain, rose flowerbed & festival pennants
  for (const sz of [-2.2, 2.2]) {
    hkW2Atlas.push(makeReliefBox(1.8, 0.52, 0.22, 'monolithicStoneDrum', 78.2, ngocY + 0.26, ngocZ + sz));
    hkW2Atlas.push(
      makeReliefCyl(0.05, 0.07, 1.55, 6, 'agedIronwood', 100.8, deckBaseY + 0.72, ngocZ + sz * 0.72),
      makeReliefCyl(0.16, 0.16, 0.42, 6, 'tamBaoGoldLacquer', 100.8, deckBaseY + 1.58, ngocZ + sz * 0.72)
    );
    hkW2Glow.push(new THREE.BoxGeometry(0.16, 0.22, 0.16).translate(100.8, deckBaseY + 1.58, ngocZ + sz * 0.72));
  }
  const eaY = ctx.getHeight(97.8, 18.8);
  for (const ez of [18.2, 19.6]) {
    hkW2Atlas.push(
      makeReliefBox(0.08, 1.45, 0.08, 'agedIronwood', 97.8, eaY + 0.72, ez),
      makeReliefBox(0.08, 0.72, 0.58, 'weatheredLimeStucco', 97.72, eaY + 1.05, ez)
    );
  }
  hkW2Atlas.push(makeReliefBox(1.25, 0.78, 0.85, 'monolithicStoneDrum', 67.2, ngocSanctY + 0.39, 1.4));
  hkW2Gold.push(new THREE.BoxGeometry(1.15, 0.12, 0.75).translate(67.2, ngocSanctY + 0.84, 1.4));
  hkW2Atlas.push(makeReliefCyl(0.12, 0.18, 2.8, 5, 'agedIronwood', 75.5, ngocY + 1.1, -1.8, 0, 0.55, 0.35));
  hkW2Bronze.push(new THREE.CylinderGeometry(0.16, 0.12, 0.95, 6).translate(95.8, ctx.getHeight(95.8, 11.8) + 0.48, 11.8));
  hkW2Atlas.push(
    makeReliefBox(2.6, 0.34, 1.4, 'batTrangFloor', 99.6, butY + 0.17, 9.2),
    makeReliefBox(2.3, 0.18, 1.1, 'lushIsletGrass', 99.6, butY + 0.38, 9.2)
  );
  for (const sz of [-2.4, 2.4]) {
    const py = ctx.getHeight(102.5, ngocZ + sz);
    hkW2Atlas.push(makeReliefCyl(0.04, 0.05, 3.2, 5, 'agedIronwood', 102.5, py + 1.6, ngocZ + sz));
    hkW2Gold.push(new THREE.ConeGeometry(0.24, 0.95, 4).translate(102.5, py + 2.65, ngocZ + sz));
  }

  // --------------------------------------------------------------------------
  // 9B. HỒ HOÀN KIẾM, ĐẢO NGỌC & OLD QUARTER EDGE WAVE 3 DETAILS (Items 451..500)
  // Low-poly batched meshes (castShadow = false, 0 new materials, columns embedded -0.15m)
  // --------------------------------------------------------------------------
  const hkW3Atlas: THREE.BufferGeometry[] = [];
  const hkW3Gold: THREE.BufferGeometry[] = [];
  const hkW3Bronze: THREE.BufferGeometry[] = [];
  const hkW3Glow: THREE.BufferGeometry[] = [];

  // 451-453. Nhà Hát Múa Rối Nước Thăng Long heritage pavilion (104.5, 1.5), marquee & water-puppet preview showcase
  const wpX = 104.5;
  const wpZ = 1.5;
  const wpY = ctx.getHeight(wpX, wpZ);
  hkW3Atlas.push(
    makeReliefBox(7.2, 0.65, 6.2, 'monolithicStoneDrum', wpX, wpY + 0.18, wpZ),
    makeReliefBox(6.4, 3.8, 5.4, 'thapRuaOchrePebble', wpX, wpY + 2.40, wpZ),
    makeReliefBox(7.8, 0.42, 6.8, 'ngoiMuiHaiMossy', wpX, wpY + 4.48, wpZ),
    makeReliefBox(5.2, 0.55, 4.2, 'ngoiMuiHaiMossy', wpX, wpY + 4.95, wpZ),
    makeReliefBox(0.18, 0.85, 3.6, 'tamBaoGoldLacquer', wpX - 3.30, wpY + 3.85, wpZ),
    // 453. Mini water-puppet preview basin & bamboo screen
    makeReliefBox(1.85, 0.42, 2.4, 'monolithicStoneDrum', wpX - 4.4, wpY + 0.21, wpZ),
    makeReliefBox(0.16, 1.35, 2.1, 'tamBaoGoldLacquer', wpX - 3.6, wpY + 1.05, wpZ)
  );
  hkW3Gold.push(new THREE.BoxGeometry(0.10, 0.52, 3.2).translate(wpX - 3.42, wpY + 3.85, wpZ));
  for (const pz of [-2.2, -0.8, 0.8, 2.2]) {
    hkW3Atlas.push(makeReliefCyl(0.13, 0.15, 3.95, 6, 'tamBaoGoldLacquer', wpX - 3.32, wpY + 2.30, wpZ + pz));
  }

  // (Legacy cloned shophouses at x=110 replaced by curated staggered Old Quarter in vietnamWorldCraftUpgrade.ts)

  // 457, 459-462, 465-468, 472-475. Vintage cyclos, Bánh Mì cart, phone booth, mailbox & Old Quarter arch (zero in-water stalls/kiosks!)
  for (const cyZ of [11.2, 15.0]) {
    const cyX = 104.2;
    const cyY = ctx.getHeight(cyX, cyZ);
    hkW3Bronze.push(
      new THREE.CylinderGeometry(0.34, 0.34, 0.06, 6).rotateZ(Math.PI * 0.5).translate(cyX - 0.4, cyY + 0.34, cyZ - 0.35),
      new THREE.CylinderGeometry(0.34, 0.34, 0.06, 6).rotateZ(Math.PI * 0.5).translate(cyX + 0.4, cyY + 0.34, cyZ - 0.35),
      new THREE.CylinderGeometry(0.34, 0.34, 0.06, 6).rotateZ(Math.PI * 0.5).translate(cyX, cyY + 0.34, cyZ + 0.85),
      new THREE.CylinderGeometry(0.025, 0.025, 0.65, 4).translate(cyX - 0.42, cyY + 1.05, cyZ - 0.65),
      new THREE.CylinderGeometry(0.025, 0.025, 0.65, 4).translate(cyX + 0.42, cyY + 1.05, cyZ - 0.65)
    );
    hkW3Atlas.push(
      makeReliefBox(0.95, 0.65, 0.95, 'agedIronwood', cyX, cyY + 0.68, cyZ - 0.25),
      makeReliefBox(1.02, 0.22, 1.05, 'tamBaoGoldLacquer', cyX, cyY + 1.38, cyZ - 0.25)
    );
  }
  const cartX = 104.6;
  const cartY = ctx.getHeight(cartX, 20.8);
  hkW3Atlas.push(
    makeReliefBox(0.95, 0.92, 1.45, 'agedIronwood', cartX, cartY + 0.62, 20.8),
    makeReliefBox(0.06, 0.85, 0.06, 'agedIronwood', cartX - 0.42, cartY + 1.42, 20.15),
    makeReliefBox(0.06, 0.85, 0.06, 'agedIronwood', cartX + 0.42, cartY + 1.42, 20.15),
    makeReliefBox(0.06, 0.85, 0.06, 'agedIronwood', cartX - 0.42, cartY + 1.42, 21.45),
    makeReliefBox(0.06, 0.85, 0.06, 'agedIronwood', cartX + 0.42, cartY + 1.42, 21.45),
    makeReliefBox(1.15, 0.16, 1.65, 'tamBaoGoldLacquer', cartX, cartY + 1.85, 20.8)
  );
  hkW3Bronze.push(
    new THREE.CylinderGeometry(0.26, 0.26, 0.06, 6).rotateZ(Math.PI * 0.5).translate(cartX - 0.5, cartY + 0.26, 20.8),
    new THREE.CylinderGeometry(0.26, 0.26, 0.06, 6).rotateZ(Math.PI * 0.5).translate(cartX + 0.5, cartY + 0.26, 20.8)
  );
  // 461-462. Vintage phone booth & Hanoi Post Office pillar mailbox (on dry East promenade)
  const phY = ctx.getHeight(104.2, 7.8);
  hkW3Atlas.push(makeReliefBox(0.92, 2.25, 0.92, 'tamBaoGoldLacquer', 104.2, phY + 1.12, 7.8));
  hkW3Glow.push(new THREE.BoxGeometry(0.68, 1.15, 0.96).translate(104.2, phY + 1.35, 7.8));
  hkW3Gold.push(new THREE.CylinderGeometry(0.24, 0.26, 1.25, 6).translate(104.2, ctx.getHeight(104.2, 11.8) + 0.62, 11.8));
  // 474. Old Quarter walking-street arch (105.0, 5.5)
  hkW3Atlas.push(
    makeReliefBox(0.32, 3.6, 0.32, 'tamBaoGoldLacquer', 103.2, ctx.getHeight(103.2, 5.5) + 1.68, 5.5),
    makeReliefBox(0.32, 3.6, 0.32, 'tamBaoGoldLacquer', 106.8, ctx.getHeight(106.8, 5.5) + 1.68, 5.5),
    makeReliefBox(4.2, 0.45, 0.36, 'tamBaoGoldLacquer', 105.0, ctx.getHeight(105.0, 5.5) + 3.55, 5.5)
  );
  hkW3Bronze.push(new THREE.BoxGeometry(0.45, 0.65, 2.4).translate(103.5, ctx.getHeight(103.5, 4.5) + 0.32, 4.5));

  // Festive walking-street flags aligned safely along dry East sidewalk (x=104.6)
  for (let i = 0; i < 6; i++) {
    const rz = 5.0 + i * 4.0;
    const fy = ctx.getHeight(104.6, rz);
    hkW3Bronze.push(new THREE.CylinderGeometry(0.03, 0.04, 3.2, 5).translate(104.6, fy + 1.6, rz));
    hkW3Gold.push(new THREE.BoxGeometry(0.05, 0.68, 1.05).translate(104.6, fy + 2.85, rz + 0.45));
  }
  // (Wave 3 East-shore water dock & cube streetlamps removed; keep Tháp Bút terrace rails!)
  const btY = ctx.getHeight(104.2, 22.0);
  hkW3Atlas.push(
    makeReliefBox(2.75, 0.38, 0.08, 'agedIronwood', 99.6, butY + 0.22, 8.45),
    makeReliefBox(2.75, 0.38, 0.08, 'agedIronwood', 99.6, butY + 0.22, 9.95)
  );
  hkW3Bronze.push(
    new THREE.CylinderGeometry(0.42, 0.48, 0.32, 6).translate(104.2, btY + 0.68, 22.0),
    new THREE.CylinderGeometry(0.06, 0.09, 2.35, 6).translate(97.5, ctx.getHeight(97.5, 9.5) + 1.18, 9.5),
    new THREE.BoxGeometry(0.85, 0.22, 0.06).translate(97.9, ctx.getHeight(97.5, 9.5) + 2.05, 9.5),
    new THREE.BoxGeometry(0.06, 0.22, 0.85).translate(97.5, ctx.getHeight(97.5, 9.5) + 1.82, 9.9)
  );

  // 479-498. Đền Ngọc Sơn, Trấn Ba Đình, Cầu Thê Húc, Tháp Bút, Gò Rùa & Nhà Bát Giác refinements
  hkW3Atlas.push(
    // 479-480, 482-483. Đền Ngọc Sơn brackets, Văn Xương altar, kneeling mats & Rùa Cổ glass vitrine
    makeReliefBox(0.32, 0.26, 6.2, 'tamBaoGoldLacquer', ngocSanctX + 2.8, ngocSanctY + 3.40, 3.0),
    makeReliefBox(0.95, 0.88, 1.65, 'tamBaoGoldLacquer', 64.2, ngocSanctY + 0.86, 5.4),
    makeReliefBox(1.15, 0.08, 1.85, 'tamBaoGoldLacquer', 66.8, ngocSanctY + 0.46, 3.0),
    makeReliefBox(1.18, 0.58, 0.78, 'agedIronwood', 67.2, ngocSanctY + 1.16, 1.4),
    // 485-489. Trấn Ba Đình tea table, tide gauge, Đền Ngọc Sơn merit desk, votive burner & stepping slab
    makeReliefCyl(0.52, 0.32, 0.62, 6, 'monolithicStoneDrum', 70.2, ngocY + 0.31, 6.2),
    makeReliefBox(0.24, 1.25, 0.24, 'monolithicStoneDrum', 73.4, VIETNAM_WATER_LEVEL + 0.45, 7.6),
    makeReliefBox(1.15, 0.78, 0.62, 'agedIronwood', 78.6, ngocY + 0.39, 1.0),
    makeReliefBox(0.42, 0.38, 0.34, 'tamBaoGoldLacquer', 78.6, ngocY + 0.96, 1.0),
    makeReliefBox(1.05, 1.45, 1.05, 'weatheredLimeStucco', 68.5, ngocY + 0.72, -1.5),
    makeReliefBox(1.28, 0.26, 1.28, 'ngoiMuiHaiMossy', 68.5, ngocY + 1.56, -1.5),
    makeReliefBox(1.85, 0.18, 1.15, 'monolithicStoneDrum', 69.5, ngocY + 0.12, -0.5),
    // 490, 492-493. Cầu Thê Húc restoration plaque, Tháp Bút photo terrace & Đài Nghiên urns
    makeReliefBox(0.85, 1.18, 0.20, 'thapButSandstone', 101.2, ctx.getHeight(101.2, 5.2) + 0.59, 5.2),
    makeReliefBox(2.4, 0.24, 3.2, 'monolithicStoneDrum', 100.2, butY + 0.12, 14.0),
    makeReliefCyl(0.32, 0.24, 0.42, 6, 'hoaChanhGreenTile', dnX - 2.1, dnY + 0.21, dnZ),
    makeReliefCyl(0.32, 0.24, 0.42, 6, 'hoaChanhGreenTile', dnX + 2.1, dnY + 0.21, dnZ)
  );
  // 481. Gilded parasols inside Đền Ngọc Sơn
  for (const side of [-1, 1]) {
    hkW3Atlas.push(makeReliefCyl(0.04, 0.04, 2.35, 5, 'tamBaoGoldLacquer', 64.6, ngocSanctY + 1.60, 3.0 + side * 1.45));
    hkW3Gold.push(new THREE.ConeGeometry(0.48, 0.36, 6).translate(64.6, ngocSanctY + 2.85, 3.0 + side * 1.45));
    // 491. Cầu Thê Húc East bridgehead bronze lamp standards
    hkW3Bronze.push(new THREE.CylinderGeometry(0.05, 0.09, 2.65, 5).translate(100.5, deckBaseY + 1.25, ngocZ + side * 2.2));
    hkW3Glow.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(100.5, deckBaseY + 2.68, ngocZ + side * 2.2));
  }
  // 484. 4 hanging corner lanterns under Trấn Ba Đình eaves (with timber hanging rods!)
  for (const sx of [-2.85, 2.85]) {
    for (const sz of [-2.85, 2.85]) {
      hkW3Atlas.push(makeReliefCyl(0.03, 0.03, 0.32, 5, 'tamBaoGoldLacquer', tbdX + sx, tbdFloorY + 3.24, ngocZ + sz));
      hkW3Glow.push(new THREE.BoxGeometry(0.18, 0.26, 0.18).translate(tbdX + sx, tbdFloorY + 3.05, ngocZ + sz));
    }
  }
  // 494-496. West Gò Rùa steps, 4 Gò Rùa perimeter bollards & subtle Tháp Rùa Tier 4 ridge collar accent
  for (let st = 0; st < 3; st++) {
    hkW3Atlas.push(makeReliefBox(0.55, 0.22, 1.55, 'monolithicStoneDrum', cx - 8.6 - st * 0.45, VIETNAM_WATER_LEVEL + 0.52 - st * 0.16, cz));
  }
  for (const sx of [-5.8, 5.8]) {
    for (const sz of [-4.6, 4.6]) {
      hkW3Atlas.push(makeReliefCyl(0.14, 0.18, 0.58, 5, 'monolithicStoneDrum', cx + sx, baseY + 0.29, cz + sz));
    }
  }
  hkW3Bronze.push(new THREE.CylinderGeometry(0.14, 0.22, 0.24, 6).translate(cx, t4RoofY + 0.96, cz));

  const hkW3AtlasMesh = createMergedMesh('HoanKiemWave3AtlasMesh', hkW3Atlas, pack.hanoiIconsMasterAtlasMat, false, true);
  if (hkW3AtlasMesh) group.add(hkW3AtlasMesh);
  const hkW3GoldMesh = createMergedMesh('HoanKiemWave3GoldMesh', hkW3Gold, ctx.materials.gold, false, false);
  if (hkW3GoldMesh) group.add(hkW3GoldMesh);
  const hkW3BronzeMesh = createMergedMesh('HoanKiemWave3BronzeMesh', hkW3Bronze, ctx.materials.bronze, false, true);
  if (hkW3BronzeMesh) group.add(hkW3BronzeMesh);
  const hkW3GlowMesh = createMergedMesh('HoanKiemWave3GlowMesh', hkW3Glow, glowMat, false, false);
  if (hkW3GlowMesh) group.add(hkW3GlowMesh);

  const hkW2AtlasMesh = createMergedMesh('HoanKiemWave2AtlasMesh', hkW2Atlas, pack.hanoiIconsMasterAtlasMat, false, true);
  if (hkW2AtlasMesh) group.add(hkW2AtlasMesh);
  const hkW2GoldMesh = createMergedMesh('HoanKiemWave2GoldMesh', hkW2Gold, ctx.materials.gold, false, false);
  if (hkW2GoldMesh) group.add(hkW2GoldMesh);
  const hkW2BronzeMesh = createMergedMesh('HoanKiemWave2BronzeMesh', hkW2Bronze, ctx.materials.bronze, false, true);
  if (hkW2BronzeMesh) group.add(hkW2BronzeMesh);
  const hkW2GlowMesh = createMergedMesh('HoanKiemWave2GlowMesh', hkW2Glow, glowMat, false, false);
  if (hkW2GlowMesh) group.add(hkW2GlowMesh);

  // --------------------------------------------------------------------------
  // 9C. HỒ HOÀN KIẾM, ĐẢO NGỌC & OLD QUARTER EXTENDED WAVE 4 DETAILS (Items 851..900)
  // Low-poly batched meshes (castShadow = false, 0 new materials, columns embedded -0.15m)
  // --------------------------------------------------------------------------
  const hkW4Atlas: THREE.BufferGeometry[] = [];
  const hkW4Gold: THREE.BufferGeometry[] = [];
  const hkW4Bronze: THREE.BufferGeometry[] = [];
  const hkW4Glow: THREE.BufferGeometry[] = [];

  // (Legacy cloned shophouses at z=23.5/29.0 replaced by curated Old Quarter)

  // (East-shore Wave 4 Lý Thái Tổ box pedestal 106.5,35.5 & Nhà Kèn 98.5,34.5 removed to keep lakeside Kè Đá & Old Quarter street vista open)

  // (Legacy East-shore Wave 4 & Wave 5 pergolas, stalls, water docks & white cube lamps removed so Hoàn Kiếm Kè Đá & Old Quarter street read cleanly)
  const w4EastClean = true;
  if (!w4EastClean) {
    // 860
  }

  // 866-868, 877-878, 886-890, 895. Đảo Ngọc, Cầu Thê Húc, Tháp Bút & Water Puppet Pavilion refinements
  hkW4Atlas.push(
    makeReliefBox(1.85, 0.42, 2.4, 'monolithicStoneDrum', 73.4, ngocY + 0.12, -4.2),
    makeReliefBox(0.44, 1.05, 0.44, 'monolithicStoneDrum', 73.4, ngocY + 0.82, -5.0),
    makeReliefBox(0.58, 0.16, 0.58, 'ngoiMuiHaiMossy', 73.4, ngocY + 1.42, -5.0),
    makeReliefBox(0.18, 0.26, 3.2, 'tamBaoGoldLacquer', dnlX - 1.25, dnlRoof1Y - 0.18, ngocZ),
    makeReliefBox(1.15, 0.85, 0.62, 'agedIronwood', 100.5, wpY + 0.42, 1.5),
    makeReliefBox(0.95, 0.86, 1.45, 'tamBaoGoldLacquer', 64.2, ngocSanctY + 0.86, 0.8),
    makeReliefBox(2.4, 0.32, 1.15, 'monolithicStoneDrum', 75.8, ngocY + 0.16, -1.8)
  );
  hkW4Bronze.push(new THREE.CylinderGeometry(0.14, 0.10, 0.18, 6).translate(64.2, ngocSanctY + 1.38, 3.0));
  for (const side of [-1, 1]) {
    hkW4Atlas.push(
      makeReliefCyl(0.30, 0.22, 0.40, 6, 'hoaChanhGreenTile', 81.2, ngocY + 0.20, ngocZ + side * 1.8),
      makeReliefBox(0.46, 0.52, 0.52, 'monolithicStoneDrum', 99.2, butY + 0.26, 16.5 + side * 1.2),
      makeReliefBox(0.42, 1.05, 0.42, 'monolithicStoneDrum', 61.8, ngocSanctY + 0.52, 3.0 + side * 3.2),
      makeReliefBox(0.56, 0.16, 0.56, 'ngoiMuiHaiMossy', 61.8, ngocSanctY + 1.12, 3.0 + side * 3.2),
      makeReliefCyl(0.32, 0.24, 0.44, 6, 'hoaChanhGreenTile', 100.8, wpY + 0.22, 1.5 + side * 2.4)
    );
    hkW4Glow.push(
      new THREE.BoxGeometry(0.18, 0.24, 0.18).translate(wpX - 3.32, wpY + 3.95, 1.5 + side * 1.4)
    );
  }

  const hkW4AtlasMesh = createMergedMesh('HoanKiemWave4AtlasMesh', hkW4Atlas, pack.hanoiIconsMasterAtlasMat, false, true);
  if (hkW4AtlasMesh) group.add(hkW4AtlasMesh);
  const hkW4GoldMesh = createMergedMesh('HoanKiemWave4GoldMesh', hkW4Gold, ctx.materials.gold, false, false);
  if (hkW4GoldMesh) group.add(hkW4GoldMesh);
  const hkW4BronzeMesh = createMergedMesh('HoanKiemWave4BronzeMesh', hkW4Bronze, ctx.materials.bronze, false, true);
  if (hkW4BronzeMesh) group.add(hkW4BronzeMesh);
  const hkW4GlowMesh = createMergedMesh('HoanKiemWave4GlowMesh', hkW4Glow, glowMat, false, false);
  if (hkW4GlowMesh) group.add(hkW4GlowMesh);

  // --------------------------------------------------------------------------
  // 9D. HỒ HOÀN KIẾM, HÀNG KHAY & ĐINH TIÊN HOÀNG WAVE 5 DETAILS (Items 1251..1300)
  // Low-poly batched meshes (castShadow = false, 0 new materials, columns embedded -0.15m)
  // --------------------------------------------------------------------------
  const hkW5Atlas: THREE.BufferGeometry[] = [];
  const hkW5Gold: THREE.BufferGeometry[] = [];
  const hkW5Bronze: THREE.BufferGeometry[] = [];
  const hkW5Glow: THREE.BufferGeometry[] = [];

  // (Legacy cloned 5th/6th shophouses, Đông Hồ kiosk & lantern arches at x=106.5..110 replaced by curated Old Quarter)

  // (Wave 5 East-shore rescue dock 92.8/90.2,36.5 & North Rest Gazebo 96.5,42.5 removed so Lake Hoàn Kiếm East shore & Old Quarter remain clean)
  // 1287-1294. Đảo Ngọc & Đền Ngọc Sơn Micro-Architectural Details (Hàng Khay & North East water stalls removed)
  hkW5Atlas.push(
    makeReliefCyl(0.36, 0.28, 0.68, 6, 'monolithicStoneDrum', 70.2, ngocY + 0.34, 4.8),
    makeReliefCyl(0.52, 0.32, 0.62, 6, 'monolithicStoneDrum', 76.5, ngocY + 0.31, 6.2),
    makeReliefBox(0.88, 1.38, 0.22, 'thapButSandstone', 100.8, ctx.getHeight(100.8, 6.8) + 0.69, 6.8)
  );
  for (const side of [-1, 1]) {
    hkW5Gold.push(new THREE.BoxGeometry(0.10, 1.85, 0.28).translate(67.2, ngocSanctY + 1.85, 3.0 + side * 1.85));
    hkW5Glow.push(
      new THREE.BoxGeometry(0.16, 0.22, 0.16).translate(67.2, ngocSanctY + 2.95, 3.0 + side * 1.15),
      new THREE.BoxGeometry(0.16, 0.22, 0.16).translate(67.2, ngocSanctY + 2.95, 3.0 + side * 2.55)
    );
    hkW5Atlas.push(
      makeReliefCyl(0.30, 0.22, 0.42, 6, 'hoaChanhGreenTile', 78.5, ngocY + 0.21, 3.0 + side * 2.4),
      makeReliefBox(0.40, 0.98, 0.40, 'monolithicStoneDrum', 71.8 + side * 3.2, ngocY + 0.49, 7.2),
      makeReliefBox(0.54, 0.16, 0.54, 'ngoiMuiHaiMossy', 71.8 + side * 3.2, ngocY + 1.06, 7.2),
      makeReliefCyl(0.14, 0.18, 0.58, 5, 'monolithicStoneDrum', 73.4 + side * 1.2, ngocY + 0.29, -4.5)
    );
  }

  const hkW5AtlasMesh = createMergedMesh('HoanKiemWave5AtlasMesh', hkW5Atlas, pack.hanoiIconsMasterAtlasMat, false, true);
  if (hkW5AtlasMesh) group.add(hkW5AtlasMesh);
  const hkW5GoldMesh = createMergedMesh('HoanKiemWave5GoldMesh', hkW5Gold, ctx.materials.gold, false, false);
  if (hkW5GoldMesh) group.add(hkW5GoldMesh);
  const hkW5BronzeMesh = createMergedMesh('HoanKiemWave5BronzeMesh', hkW5Bronze, ctx.materials.bronze, false, true);
  if (hkW5BronzeMesh) group.add(hkW5BronzeMesh);
  const hkW5GlowMesh = createMergedMesh('HoanKiemWave5GlowMesh', hkW5Glow, glowMat, false, false);
  if (hkW5GlowMesh) group.add(hkW5GlowMesh);

  // =================================================================================================
  // WAVE 15 REAL-PHOTO ARCHITECTURAL DETAIL UPGRADE — THÁP RÙA, CẦU THÊ HÚC, ĐỀN NGỌC SƠN, THÁP BÚT & ĐÀI NGHIÊN
  // Batched low-poly architectural detailing (castShadow = false, 0 new materials)
  // =================================================================================================
  const hkW15Atlas: THREE.BufferGeometry[] = [];
  const hkW15Gold: THREE.BufferGeometry[] = [];

  // 1. THÁP RÙA — Gothic-Vietnamese arch moldings (viền cửa cuốn nhọn), corner crenellation piers, hip ribs & rooftop star medallion
  const trArchTiers = [
    { ty: t1Y, w: 6.2, d: 4.5, h: t1H },
    { ty: t2Y, w: 5.0, d: 3.6, h: t2H }
  ];
  for (const tier of trArchTiers) {
    const sideW = tier.w * 0.29;
    const midW = tier.w - sideW * 2;
    const longArches = [
      { ox: 0, aw: midW * 0.66, ah: tier.h * 0.80 },
      { ox: -(midW * 0.5 + sideW * 0.5), aw: sideW * 0.58, ah: tier.h * 0.74 },
      { ox: midW * 0.5 + sideW * 0.5, aw: sideW * 0.58, ah: tier.h * 0.74 }
    ];
    for (const sz of [-1, 1]) {
      const zOut = cz + sz * (tier.d * 0.5 + 0.04);
      for (const a of longArches) {
        const springY = tier.ty + a.ah * 0.62;
        const apexY = tier.ty + a.ah;
        const hw = a.aw * 0.5;
        const moldLen = Math.hypot(hw, apexY - springY);
        const moldAng = Math.atan2(apexY - springY, hw);
        hkW15Atlas.push(
          makeReliefBox(moldLen, 0.09, 0.09, 'thapRuaOchrePebble', cx + a.ox - hw * 0.5, (springY + apexY) * 0.5, zOut, 0, 0, moldAng),
          makeReliefBox(moldLen, 0.09, 0.09, 'thapRuaOchrePebble', cx + a.ox + hw * 0.5, (springY + apexY) * 0.5, zOut, 0, 0, -moldAng),
          // Raised Gothic apex keystone
          makeReliefBox(0.14, 0.18, 0.12, 'thapRuaOchrePebble', cx + a.ox, apexY + 0.04, zOut)
        );
      }
    }
    const bayD = tier.d * 0.5;
    for (const sx of [-1, 1]) {
      const xOut = cx + sx * (tier.w * 0.5 + 0.04);
      for (const sz of [-1, 1]) {
        const oz = sz * bayD * 0.5;
        const aw = bayD * 0.58;
        const ah = tier.h * 0.76;
        const springY = tier.ty + ah * 0.62;
        const apexY = tier.ty + ah;
        const hw = aw * 0.5;
        const moldLen = Math.hypot(hw, apexY - springY);
        const moldAng = Math.atan2(apexY - springY, hw);
        hkW15Atlas.push(
          makeReliefBox(0.09, 0.09, moldLen, 'thapRuaOchrePebble', xOut, (springY + apexY) * 0.5, cz + oz - hw * 0.5, 0, -moldAng, 0),
          makeReliefBox(0.09, 0.09, moldLen, 'thapRuaOchrePebble', xOut, (springY + apexY) * 0.5, cz + oz + hw * 0.5, 0, moldAng, 0),
          makeReliefBox(0.12, 0.18, 0.14, 'thapRuaOchrePebble', xOut, apexY + 0.04, cz + oz)
        );
      }
    }
  }
  // Corner crenellation piers with lotus-bud caps on Tier 1 & Tier 2 parapets + Tier 3 stringcourse
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      hkW15Atlas.push(
        makeReliefBox(0.30, 0.64, 0.30, 'thapRuaOchrePebble', cx + sx * 3.08, t1TopY + 0.62, cz + sz * 2.22),
        makeReliefCyl(0.04, 0.11, 0.18, 6, 'thapRuaOchrePebble', cx + sx * 3.08, t1TopY + 1.02, cz + sz * 2.22),
        makeReliefBox(0.24, 0.56, 0.24, 'thapRuaOchrePebble', cx + sx * 2.52, t2TopY + 0.54, cz + sz * 1.84),
        makeReliefCyl(0.03, 0.09, 0.14, 6, 'thapRuaOchrePebble', cx + sx * 2.52, t2TopY + 0.88, cz + sz * 1.84)
      );
    }
  }
  hkW15Atlas.push(
    makeReliefBox(3.92, 0.12, 2.86, 'thapRuaOchrePebble', cx, t3Y + 0.20, cz)
  );
  // Hip-ridge ribs (bờ chảy) on Tier 3 & Tier 4 roofs + subtle 5-pointed star relief medallion on Tier 4 crown
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const r3Top = new THREE.Vector3(cx + sx * 1.18, t3RoofY + 0.92, cz + sz * 0.82);
      const r3Bot = new THREE.Vector3(cx + sx * 2.24, t3RoofY + 0.14, cz + sz * 1.72);
      const d3 = new THREE.Vector3().subVectors(r3Bot, r3Top);
      const rib3 = remapRelief(new THREE.BoxGeometry(0.10, d3.length(), 0.10), 'thapRuaOchrePebble');
      rib3.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d3.clone().normalize()));
      rib3.translate((r3Top.x + r3Bot.x) * 0.5, (r3Top.y + r3Bot.y) * 0.5, (r3Top.z + r3Bot.z) * 0.5);
      hkW15Atlas.push(rib3);

      const r4Top = new THREE.Vector3(cx + sx * 0.32, t4RoofY + 1.00, cz + sz * 0.16);
      const r4Bot = new THREE.Vector3(cx + sx * 1.46, t4RoofY + 0.18, cz + sz * 1.10);
      const d4 = new THREE.Vector3().subVectors(r4Bot, r4Top);
      const rib4 = remapRelief(new THREE.BoxGeometry(0.09, d4.length(), 0.09), 'thapRuaOchrePebble');
      rib4.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d4.clone().normalize()));
      rib4.translate((r4Top.x + r4Bot.x) * 0.5, (r4Top.y + r4Bot.y) * 0.5, (r4Top.z + r4Bot.z) * 0.5);
      hkW15Atlas.push(rib4);
    }
  }
  for (const sz of [-1, 1]) {
    const starZ = cz + sz * 0.81;
    const starY = t4Y + t4H * 0.54;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      hkW15Atlas.push(
        makeReliefBox(0.06, 0.24, 0.06, 'thapRuaOchrePebble', cx + Math.sin(a) * 0.09, starY + Math.cos(a) * 0.09, starZ, 0, 0, -a)
      );
    }
  }

  // 2. CẦU THÊ HÚC — Crimson lotus-bud railing post finials, under-arch knee-braces & ceremonial bridgehead newel piers/plaques
  for (let i = 0; i <= spans; i++) {
    const t = i / spans;
    const x = brStartX + t * brLen;
    const y = getBridgeY(t);
    for (const sz of [-1, 1]) {
      const rz = ngocZ + sz * (brW * 0.5 - 0.06);
      // Carved lotus-bud finial cap atop every crimson railing post
      hkW15Atlas.push(
        makeReliefCyl(0.025, 0.06, 0.14, 6, 'vermilionBridgeWood', x, y + 0.88, rz)
      );
      // Angled under-arch knee-brace connecting splayed piles to transverse cap beam
      if (i > 0 && i < spans) {
        hkW15Atlas.push(
          makeReliefBox(0.09, 0.48, 0.09, 'vermilionBridgeWood', x, y - 0.36, ngocZ + sz * (brW * 0.38), 0, sz * 0.58, 0)
        );
      }
    }
  }
  for (const ax of [brStartX - 0.12, brEndX + 0.12]) {
    for (const sz of [-1, 1]) {
      const pz = ngocZ + sz * (brW * 0.5 - 0.04);
      hkW15Atlas.push(
        makeReliefBox(0.24, 1.24, 0.24, 'vermilionBridgeWood', ax, deckBaseY + 0.62, pz),
        makeReliefCyl(0.04, 0.11, 0.22, 6, 'vermilionBridgeWood', ax, deckBaseY + 1.34, pz)
      );
      hkW15Gold.push(
        new THREE.BoxGeometry(0.28, 0.07, 0.28).translate(ax, deckBaseY + 1.18, pz)
      );
    }
  }
  // East bridgehead ceremonial dedication plaque mounted beside East approach pier
  hkW15Atlas.push(
    makeReliefBox(0.10, 0.62, 0.96, 'vermilionBridgeWood', brEndX + 0.68, deckBaseY + 0.95, ngocZ + brW * 0.5 + 0.35),
    makeReliefBox(0.14, 0.12, 1.08, 'ngoiMuiHaiMossy', brEndX + 0.68, deckBaseY + 1.30, ngocZ + brW * 0.5 + 0.35)
  );
  hkW15Gold.push(
    new THREE.BoxGeometry(0.04, 0.44, 0.76).translate(brEndX + 0.74, deckBaseY + 0.95, ngocZ + brW * 0.5 + 0.35)
  );

  // 3. ĐỀN NGỌC SƠN — Đắc Nguyệt Lâu Moon Oculus moldings, Trấn Ba Đình eave brackets (kẻ hiền) & Sanctuary eave frieze
  for (const sx of [-1, 1]) {
    for (const sy of [-0.56, 0.56]) {
      hkW15Gold.push(new THREE.BoxGeometry(0.06, 0.06, 0.76).translate(dnlX + sx * 1.31, dnlUpperY + 0.88 + sy, ngocZ));
    }
    for (const sz of [-0.56, 0.56]) {
      hkW15Gold.push(new THREE.BoxGeometry(0.06, 0.76, 0.06).translate(dnlX + sx * 1.31, dnlUpperY + 0.88, ngocZ + sz));
    }
  }
  for (const ox of outerOff) {
    for (const oz of outerOff) {
      if (ox === 0 && oz === 0) continue;
      const az = Math.atan2(ox, oz);
      hkW15Atlas.push(
        makeReliefBox(0.14, 0.22, 0.48, 'tamBaoGoldLacquer', tbdX + ox * 1.06, tbdFloorY + 3.16, ngocZ + oz * 1.06, az, -0.35)
      );
    }
  }
  // Đền Ngọc Sơn Sanctuary carved front eave frieze + ridge dragon scrolls
  hkW15Atlas.push(
    makeReliefBox(0.10, 0.24, 6.2, 'tamBaoGoldLacquer', ngocSanctX + 2.90, ngocSanctY + 3.40, 3.0),
    makeReliefBox(0.18, 0.28, 0.26, 'monolithicStoneDrum', ngocSanctX, ngocSanctY + 5.56, 3.0 - 2.05, 0, 0.35),
    makeReliefBox(0.18, 0.28, 0.26, 'monolithicStoneDrum', ngocSanctX, ngocSanctY + 5.56, 3.0 + 2.05, 0, -0.35)
  );
  hkW15Gold.push(
    new THREE.BoxGeometry(0.05, 0.08, 5.8).translate(ngocSanctX + 2.96, ngocSanctY + 3.36, 3.0)
  );

  // 4. THÁP BÚT ("Tả Thanh Thiên" relief frame & brush-ferrule collar) + ĐÀI NGHIÊN (Three-Toad Pedestal & Arch Voussoirs)
  // Sculpted brush-ferrule collar (cổ bút) right below nib + sandstone cartouche moldings
  hkW15Atlas.push(
    makeReliefCyl(0.36, 0.40, 0.18, 8, 'monolithicStoneDrum', butX, tierY + 0.08, butZ),
    // West (-X) "寫 青 天" relief border moldings
    makeReliefBox(0.08, 2.86, 0.08, 'monolithicStoneDrum', butX - 0.68, cartoucheY, butZ - 0.31),
    makeReliefBox(0.08, 2.86, 0.08, 'monolithicStoneDrum', butX - 0.68, cartoucheY, butZ + 0.31),
    makeReliefBox(0.10, 0.12, 0.72, 'monolithicStoneDrum', butX - 0.68, cartoucheY + 1.42, butZ),
    // South (+Z) "寫 青 天" relief border moldings
    makeReliefBox(0.08, 2.86, 0.08, 'monolithicStoneDrum', butX - 0.31, cartoucheY, butZ + 0.68),
    makeReliefBox(0.08, 2.86, 0.08, 'monolithicStoneDrum', butX + 0.31, cartoucheY, butZ + 0.68),
    makeReliefBox(0.72, 0.12, 0.10, 'monolithicStoneDrum', butX, cartoucheY + 1.42, butZ + 0.68)
  );
  hkW15Gold.push(
    new THREE.BoxGeometry(0.05, 0.12, 0.24).translate(butX - 0.72, cartoucheY + 1.42, butZ),
    new THREE.BoxGeometry(0.24, 0.12, 0.05).translate(butX, cartoucheY + 1.42, butZ + 0.72)
  );
  // Đài Nghiên lotus-cloud plinth pad + anatomical forelegs, hind haunches & dorsal crest on the 3 Stone Toads (Ba Con Thiềm Thừ) + arch keystone/voussoirs
  hkW15Atlas.push(
    makeReliefBox(1.72, 0.12, 1.18, 'monolithicStoneDrum', dnX, dnY + 3.52, dnZ),
    // Archway apex keystone & flanking voussoir blocks on South (+Z) face
    makeReliefBox(0.22, 0.28, 0.14, 'monolithicStoneDrum', dnX, dnY + 2.30, dnZ + 0.56),
    makeReliefBox(0.18, 0.22, 0.12, 'monolithicStoneDrum', dnX - 0.56, dnY + 2.04, dnZ + 0.56, 0, 0, 0.48),
    makeReliefBox(0.18, 0.22, 0.12, 'monolithicStoneDrum', dnX + 0.56, dnY + 2.04, dnZ + 0.56, 0, 0, -0.48)
  );
  for (let t = 0; t < 3; t++) {
    const a = (t / 3) * Math.PI * 2 + Math.PI * 0.5;
    const tx = dnX + Math.cos(a) * 0.58;
    const tz = dnZ + Math.sin(a) * 0.42;
    const perpX = -Math.sin(a);
    const perpZ = Math.cos(a);
    // Outward-facing crouched forelegs, hind haunches & dorsal ridge spine on each toad
    for (const side of [-1, 1]) {
      hkW15Atlas.push(
        makeReliefBox(0.10, 0.16, 0.18, 'monolithicStoneDrum', tx + Math.cos(a) * 0.18 + perpX * side * 0.18, toadY - 0.08, tz + Math.sin(a) * 0.18 + perpZ * side * 0.18, -a),
        makeReliefBox(0.14, 0.18, 0.22, 'monolithicStoneDrum', tx - Math.cos(a) * 0.12 + perpX * side * 0.22, toadY - 0.06, tz - Math.sin(a) * 0.12 + perpZ * side * 0.22, -a)
      );
    }
    hkW15Atlas.push(
      makeReliefBox(0.12, 0.08, 0.34, 'thapButSandstone', tx, toadY + 0.18, tz, -a)
    );
  }

  const hkW15AtlasMesh = createMergedMesh('HoanKiemWave15AtlasMesh', hkW15Atlas, pack.hanoiIconsMasterAtlasMat, false, true);
  if (hkW15AtlasMesh) group.add(hkW15AtlasMesh);
  const hkW15GoldMesh = createMergedMesh('HoanKiemWave15GoldMesh', hkW15Gold, ctx.materials.gold, false, false);
  if (hkW15GoldMesh) group.add(hkW15GoldMesh);

  // =================================================================================================
  // WAVE 21 REAL-PHOTO ARCHITECTURAL DETAIL UPGRADE — WATERFRONT BENCHES/LAMPPOSTS, ĐỀN NGỌC SƠN ALTAR,
  // TRẤN BA ĐÌNH LAKESIDE STONE STEPS & THÁP RÙA MOSSY EMBANKMENT BOULDERS
  // Batched low-poly detailing (castShadow = false, 0 new materials, <= +3,700 tris)
  // =================================================================================================
  const hkW21Atlas: THREE.BufferGeometry[] = [];
  const hkW21Gold: THREE.BufferGeometry[] = [];
  const hkW21Bronze: THREE.BufferGeometry[] = [];
  const hkW21Glow: THREE.BufferGeometry[] = [];

  // 1. HỒ HOÀN KIẾM WATERFRONT STONE BENCHES — Kept on dry outer promenade (`x >= 103.5`), clear of superellipse Kè Đá water!
  for (const bz of [8.5, 13.5, 18.5, 23.5]) {
    const bx = 104.2;
    const by = ctx.getHeight(bx, bz);
    hkW21Atlas.push(
      makeReliefBox(0.84, 0.06, 1.92, 'monolithicStoneDrum', bx, by + 0.03, bz),
      makeReliefBox(0.09, 0.44, 1.66, 'monolithicStoneDrum', bx + 0.26, by + 0.68, bz, 0, 0, -0.18),
      makeReliefBox(0.12, 0.34, 0.12, 'monolithicStoneDrum', bx + 0.20, by + 0.56, bz - 0.58),
      makeReliefBox(0.12, 0.34, 0.12, 'monolithicStoneDrum', bx + 0.20, by + 0.56, bz + 0.58),
      makeReliefBox(0.46, 0.14, 0.11, 'monolithicStoneDrum', bx + 0.02, by + 0.54, bz - 0.78),
      makeReliefBox(0.46, 0.14, 0.11, 'monolithicStoneDrum', bx + 0.02, by + 0.54, bz + 0.78)
    );
  }

  // 2. VINTAGE HANOI FRENCH-INDOCHINE CAST-IRON LAMPPOSTS on dry eastern sidewalk (x = 103.8)
  const existingLampZs = [6.5, 15.5, 24.5];
  const newLampZs = [11.0, 20.0];
  for (const lz of [...existingLampZs, ...newLampZs]) {
    const lx = 103.8;
    const ly = ctx.getHeight(lx, lz);
    const isNew = newLampZs.includes(lz);
    if (isNew) {
      hkW21Bronze.push(
        new THREE.CylinderGeometry(0.055, 0.10, 3.15, 6).translate(lx, ly + 1.58, lz)
      );
      hkW21Glow.push(
        new THREE.SphereGeometry(0.17, 6, 4).translate(lx, ly + 3.24, lz - 0.30),
        new THREE.SphereGeometry(0.17, 6, 4).translate(lx, ly + 3.24, lz + 0.30)
      );
    }
    const armOff = isNew ? 0.30 : 0.26;
    hkW21Bronze.push(
      // Fluted octagonal cast-iron pedestal base + mid & neck decorative collar rings
      new THREE.CylinderGeometry(0.13, 0.21, 0.64, 6).translate(lx, ly + 0.32, lz),
      new THREE.CylinderGeometry(0.11, 0.13, 0.12, 6).translate(lx, ly + 1.42, lz),
      new THREE.CylinderGeometry(0.10, 0.08, 0.12, 6).translate(lx, ly + 2.86, lz),
      // Ornate twin-branch cross-arm & curved scroll brackets
      new THREE.BoxGeometry(0.07, 0.07, armOff * 2.2).translate(lx, ly + 3.04, lz),
      new THREE.BoxGeometry(0.05, 0.26, 0.05).rotateX(0.55).translate(lx, ly + 2.94, lz - armOff * 0.55),
      new THREE.BoxGeometry(0.05, 0.26, 0.05).rotateX(-0.55).translate(lx, ly + 2.94, lz + armOff * 0.55),
      // Hexagonal peaked lantern caps atop each glass globe + central cast-iron finial spire
      new THREE.ConeGeometry(0.20, 0.14, 6).translate(lx, ly + 3.44, lz - armOff),
      new THREE.ConeGeometry(0.20, 0.14, 6).translate(lx, ly + 3.44, lz + armOff),
      new THREE.ConeGeometry(0.06, 0.30, 6).translate(lx, ly + 3.24, lz)
    );
  }

  // 3. ĐỀN NGỌC SƠN CEREMONIAL ALTAR CANDLESTICKS, URNS & HẠC CHẦU QUY + SANCTUARY THRESHOLD STEPS
  const altarTopY = ngocSanctY + 1.38;
  // Main Trần Hưng Đạo altar bronze đỉnh đồng incense urn (pedestal, belly, pierced lid, dragon ears, finial)
  hkW21Bronze.push(
    new THREE.CylinderGeometry(0.14, 0.17, 0.12, 6).translate(64.45, altarTopY + 0.06, 3.0),
    new THREE.CylinderGeometry(0.22, 0.16, 0.28, 6).translate(64.45, altarTopY + 0.26, 3.0),
    new THREE.CylinderGeometry(0.15, 0.20, 0.10, 6).translate(64.45, altarTopY + 0.45, 3.0),
    new THREE.BoxGeometry(0.06, 0.14, 0.06).translate(64.45, altarTopY + 0.34, 3.0 - 0.24),
    new THREE.BoxGeometry(0.06, 0.14, 0.06).translate(64.45, altarTopY + 0.34, 3.0 + 0.24),
    new THREE.ConeGeometry(0.06, 0.14, 6).translate(64.45, altarTopY + 0.56, 3.0)
  );
  // Twin brass ceremonial candlesticks with flared lotus drip-pans & glowing flames + twin bronze Hạc Chầu Quy cranes + celadon lotus vases
  for (const side of [-1, 1]) {
    hkW21Bronze.push(
      new THREE.CylinderGeometry(0.035, 0.085, 0.46, 5).translate(64.45, altarTopY + 0.23, 3.0 + side * 0.62),
      new THREE.CylinderGeometry(0.10, 0.045, 0.05, 5).translate(64.45, altarTopY + 0.47, 3.0 + side * 0.62),
      // Bronze Hạc Chầu Quy (crane standing on tortoise) flanking candlesticks
      new THREE.BoxGeometry(0.22, 0.10, 0.18).translate(64.45, altarTopY + 0.05, 3.0 + side * 1.02),
      new THREE.CylinderGeometry(0.02, 0.03, 0.38, 5).translate(64.45, altarTopY + 0.28, 3.0 + side * 1.02),
      new THREE.BoxGeometry(0.16, 0.14, 0.12).translate(64.45, altarTopY + 0.50, 3.0 + side * 1.02),
      new THREE.CylinderGeometry(0.02, 0.025, 0.24, 5).translate(64.50, altarTopY + 0.68, 3.0 + side * 1.02)
    );
    hkW21Glow.push(
      new THREE.BoxGeometry(0.055, 0.09, 0.055).translate(64.45, altarTopY + 0.55, 3.0 + side * 0.62)
    );
    hkW21Atlas.push(
      makeReliefCyl(0.08, 0.10, 0.32, 6, 'hoaChanhGreenTile', 64.58, altarTopY + 0.16, 3.0 + side * 0.36)
    );
  }
  // Gilded five-fruit offering tray (mâm ngũ quả) on main altar
  hkW21Gold.push(
    new THREE.CylinderGeometry(0.16, 0.09, 0.10, 6).translate(64.64, altarTopY + 0.05, 3.0),
    new THREE.ConeGeometry(0.13, 0.15, 6).translate(64.64, altarTopY + 0.17, 3.0)
  );
  // Secondary Văn Xương altar bronze incense urn & twin candlesticks with glowing flames
  const vxTopY = ngocSanctY + 1.30;
  hkW21Bronze.push(
    new THREE.CylinderGeometry(0.14, 0.11, 0.22, 6).translate(64.35, vxTopY + 0.11, 5.4),
    new THREE.CylinderGeometry(0.03, 0.065, 0.34, 5).translate(64.35, vxTopY + 0.17, 5.4 - 0.44),
    new THREE.CylinderGeometry(0.03, 0.065, 0.34, 5).translate(64.35, vxTopY + 0.17, 5.4 + 0.44)
  );
  hkW21Glow.push(
    new THREE.BoxGeometry(0.05, 0.08, 0.05).translate(64.35, vxTopY + 0.39, 5.4 - 0.44),
    new THREE.BoxGeometry(0.05, 0.08, 0.05).translate(64.35, vxTopY + 0.39, 5.4 + 0.44)
  );
  // Carved stone threshold steps at East entrance of Đền Ngọc Sơn Sanctuary
  hkW21Atlas.push(
    makeReliefBox(0.32, 0.28, 2.75, 'monolithicStoneDrum', ngocSanctX + 3.55, ngocSanctY + 0.14, 3.0),
    makeReliefBox(0.32, 0.16, 2.75, 'monolithicStoneDrum', ngocSanctX + 3.84, ngocSanctY + 0.08, 3.0),
    makeReliefBox(0.64, 0.34, 0.18, 'monolithicStoneDrum', ngocSanctX + 3.68, ngocSanctY + 0.17, 3.0 - 1.46),
    makeReliefBox(0.64, 0.34, 0.18, 'monolithicStoneDrum', ngocSanctX + 3.68, ngocSanctY + 0.17, 3.0 + 1.46)
  );

  // 4. TRẤN BA ĐÌNH LAKESIDE STONE STEPS — Two 4-step weathered granite water-access flights (South & North quay flanks)
  for (const [stepX, sideZ] of [[76.0, 1], [75.6, -1]] as const) {
    const edgeZ = ngocZ + sideZ * 4.65;
    for (let st = 0; st < 4; st++) {
      const sz = edgeZ + sideZ * (st * 0.36 + 0.18);
      const topY = ngocY + 0.22 - st * 0.20;
      const sh = Math.max(0.20, topY - (VIETNAM_WATER_LEVEL - 0.45));
      hkW21Atlas.push(
        makeReliefBox(1.72, sh, 0.38, 'monolithicStoneDrum', stepX, topY - sh * 0.5, sz)
      );
    }
    for (const cSide of [-1, 1]) {
      const cxEdge = stepX + cSide * 0.94;
      hkW21Atlas.push(
        makeReliefBox(0.18, 0.58, 0.76, 'monolithicStoneDrum', cxEdge, ngocY - 0.04, edgeZ + sideZ * 0.38),
        makeReliefBox(0.18, 0.38, 0.72, 'monolithicStoneDrum', cxEdge, VIETNAM_WATER_LEVEL + 0.14, edgeZ + sideZ * 1.10),
        makeReliefBox(0.24, 0.54, 0.24, 'monolithicStoneDrum', cxEdge, VIETNAM_WATER_LEVEL + 0.22, edgeZ + sideZ * 1.48),
        makeReliefCyl(0.03, 0.09, 0.16, 6, 'monolithicStoneDrum', cxEdge, VIETNAM_WATER_LEVEL + 0.56, edgeZ + sideZ * 1.48)
      );
    }
  }

  // 5. THÁP RÙA ISLET (GÒ RÙA) MOSSY EMBANKMENT BOULDERS — Varied multi-tier craggy riprap & mossy turf cushions
  const w21Rand = mulberry32(21377);
  let boulderCount = 0;
  for (let i = 0; i < 18 && boulderCount < 12; i++) {
    const a = (i / 18) * Math.PI * 2 + (w21Rand() - 0.5) * 0.22;
    // Keep East & West boat-landing steps 100% clear!
    if (Math.abs(Math.sin(a)) < 0.24) continue;
    const r = 10.25 + w21Rand() * 0.95;
    const bw = 0.65 + w21Rand() * 0.85;
    const bh = 0.36 + w21Rand() * 0.36;
    const bd = 0.58 + w21Rand() * 0.75;
    const rock = remapRelief(
      createSculptedRockGeometry(21300 + i * 31, bw, bh, bd, 2),
      boulderCount % 2 === 0 ? 'lushIsletGrass' : 'monolithicStoneDrum'
    );
    rock.rotateY(w21Rand() * Math.PI * 2);
    rock.translate(cx + Math.cos(a) * r, VIETNAM_WATER_LEVEL + bh * 0.18, cz + Math.sin(a) * r);
    hkW21Atlas.push(rock);
    boulderCount++;
  }
  // Organic mossy turf & stone shelf cushions bridging boulders into the grassy Gò Rùa mound
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + (w21Rand() - 0.5) * 0.24;
    if (Math.abs(Math.sin(a)) < 0.22) continue;
    const r = 9.25 + w21Rand() * 0.75;
    const cushion = remapRelief(
      createSculptedRockGeometry(21700 + i * 19, 0.85 + w21Rand() * 0.55, 0.32 + w21Rand() * 0.18, 0.75 + w21Rand() * 0.45, 2),
      i % 3 === 0 ? 'monolithicStoneDrum' : 'lushIsletGrass'
    );
    cushion.rotateY(w21Rand() * Math.PI * 2);
    cushion.translate(cx + Math.cos(a) * r, VIETNAM_WATER_LEVEL + 0.28, cz + Math.sin(a) * r);
    hkW21Atlas.push(cushion);
  }

  const hkW21AtlasMesh = createMergedMesh('HoanKiemWave21AtlasMesh', hkW21Atlas, pack.hanoiIconsMasterAtlasMat, false, true);
  if (hkW21AtlasMesh) group.add(hkW21AtlasMesh);
  const hkW21GoldMesh = createMergedMesh('HoanKiemWave21GoldMesh', hkW21Gold, ctx.materials.gold, false, false);
  if (hkW21GoldMesh) group.add(hkW21GoldMesh);
  const hkW21BronzeMesh = createMergedMesh('HoanKiemWave21BronzeMesh', hkW21Bronze, ctx.materials.bronze, false, true);
  if (hkW21BronzeMesh) group.add(hkW21BronzeMesh);
  const hkW21GlowMesh = createMergedMesh('HoanKiemWave21GlowMesh', hkW21Glow, glowMat, false, false);
  if (hkW21GlowMesh) group.add(hkW21GlowMesh);

  // =================================================================================================
  // WAVE 25 REAL-PHOTO QC UPGRADE — ĐỀN NGỌC SƠN / LẦU ĐẮC NGUYỆT PLAQUES, CENSERS & LAKESIDE BOLLARDS
  // Batched low-poly micro-details (castShadow = false, 0 new materials, net tris <= 0 via trims)
  // =================================================================================================
  const w25HkAtlas: THREE.BufferGeometry[] = [];
  const w25HkGold: THREE.BufferGeometry[] = [];
  const w25HkBronze: THREE.BufferGeometry[] = [];
  const w25HkGlow: THREE.BufferGeometry[] = [];

  // 1. Hanging Calligraphy Plaques (Hoành Phi & Câu Đối) on Đắc Nguyệt Lâu, Trấn Ba Đình & Đền Ngọc Sơn
  // Đắc Nguyệt Lâu West-facing inner "得 月 樓" plaque + West archway vertical couplets
  w25HkAtlas.push(
    makeReliefBox(0.10, 0.52, 1.56, 'tamBaoGoldLacquer', dnlX - 1.30, dnlUpperY + 1.56, ngocZ),
    makeArtPlane(1.48, 0.44, 'dacNguyetLauPlaque', dnlX - 1.37, dnlUpperY + 1.56, ngocZ, -Math.PI * 0.5)
  );
  for (const w25Sz of [-1.42, 1.42]) {
    w25HkAtlas.push(
      makeReliefBox(0.08, 1.85, 0.34, 'tamBaoGoldLacquer', dnlX - 1.12, ngocY + 1.55, ngocZ + w25Sz),
      makeArtPlane(0.30, 1.75, 'cauDoiPair', dnlX - 1.18, ngocY + 1.55, ngocZ + w25Sz, -Math.PI * 0.5, 0, true)
    );
  }
  // Gilded suspension brackets & scalloped crest bars on Đắc Nguyệt Lâu (East/West/South) & Đền Ngọc Sơn plaques
  for (const w25Side of [-1, 1]) {
    w25HkGold.push(
      new THREE.BoxGeometry(0.08, 0.08, 1.62).translate(dnlX + w25Side * 1.32, dnlUpperY + 1.84, ngocZ),
      new THREE.BoxGeometry(0.05, 0.24, 0.05).translate(dnlX + w25Side * 1.32, dnlUpperY + 1.94, ngocZ - 0.55),
      new THREE.BoxGeometry(0.05, 0.24, 0.05).translate(dnlX + w25Side * 1.32, dnlUpperY + 1.94, ngocZ + 0.55)
    );
  }
  w25HkGold.push(
    new THREE.BoxGeometry(1.62, 0.08, 0.08).translate(dnlX, dnlUpperY + 1.84, ngocZ + 2.00),
    new THREE.BoxGeometry(0.08, 0.08, 2.48).translate(ngocSanctX + 2.88, ngocSanctY + 3.46, 3.0),
    new THREE.BoxGeometry(0.05, 0.22, 0.05).translate(ngocSanctX + 2.88, ngocSanctY + 3.56, 3.0 - 0.85),
    new THREE.BoxGeometry(0.05, 0.22, 0.05).translate(ngocSanctX + 2.88, ngocSanctY + 3.56, 3.0 + 0.85)
  );
  // Trấn Ba Đình hanging interior gilded Hoành Phi boards & East front column Câu Đối couplets
  for (const w25Side of [-1, 1]) {
    w25HkAtlas.push(
      makeReliefBox(0.08, 0.44, 1.48, 'tamBaoGoldLacquer', tbdX + w25Side * 1.45, tbdFloorY + 2.90, ngocZ),
      makeArtPlane(1.40, 0.36, 'tranBaDinhPlaque', tbdX + w25Side * 1.51, tbdFloorY + 2.90, ngocZ, w25Side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5),
      makeReliefBox(0.08, 1.92, 0.26, 'tamBaoGoldLacquer', tbdX + 2.96, tbdFloorY + 1.72, ngocZ + w25Side * 2.85),
      makeArtPlane(0.22, 1.82, 'cauDoiPair', tbdX + 3.02, tbdFloorY + 1.72, ngocZ + w25Side * 2.85, Math.PI * 0.5, 0, true)
    );
  }

  // 2. Bronze Censers (Lư Hương Đồng) on Đảo Ngọc: octagonal granite plinths, dragon-ear handles, glowing embers & flanking incense bowls
  for (const [w25Ux, w25Uy, w25Us] of [
    [77.2, tbdFloorY, 0.66],
    [69.8, ngocSanctY, 0.58]
  ] as const) {
    w25HkAtlas.push(
      makeReliefCyl(0.66, 0.76, 0.12, 8, 'monolithicStoneDrum', w25Ux, w25Uy + 0.06, ngocZ)
    );
    w25HkBronze.push(
      new THREE.CylinderGeometry(0.32 * w25Us, 0.28 * w25Us, 0.10 * w25Us, 6).translate(w25Ux, w25Uy + 0.78 * w25Us + 0.32, ngocZ),
      new THREE.BoxGeometry(0.08 * w25Us, 0.22 * w25Us, 0.09 * w25Us).translate(w25Ux, w25Uy + 0.86 * w25Us + 0.32, ngocZ - 0.34 * w25Us),
      new THREE.BoxGeometry(0.08 * w25Us, 0.22 * w25Us, 0.09 * w25Us).translate(w25Ux, w25Uy + 0.86 * w25Us + 0.32, ngocZ + 0.34 * w25Us)
    );
    w25HkGlow.push(
      new THREE.BoxGeometry(0.10 * w25Us, 0.06, 0.10 * w25Us).translate(w25Ux, w25Uy + 0.94 * w25Us + 0.32, ngocZ),
      new THREE.BoxGeometry(0.04, 0.14 * w25Us, 0.04).translate(w25Ux + 0.04, w25Uy + 1.02 * w25Us + 0.32, ngocZ)
    );
  }
  for (const w25Side of [-1, 1]) {
    w25HkAtlas.push(
      makeReliefBox(0.46, 0.54, 0.46, 'monolithicStoneDrum', 77.2, tbdFloorY + 0.27, ngocZ + w25Side * 1.55)
    );
    w25HkBronze.push(
      new THREE.CylinderGeometry(0.18, 0.13, 0.24, 6).translate(77.2, tbdFloorY + 0.66, ngocZ + w25Side * 1.55)
    );
  }

  // 3. Lakeside Stone Bollards (Cột Đá Ven Hồ) on Trấn Ba Đình quay & East Hồ Hoàn Kiếm embankment with bronze chains
  const w25QuayBollards: ReadonlyArray<readonly [number, number]> = [
    [70.2, ngocZ + 4.2], [73.4, ngocZ + 4.2], [76.6, ngocZ + 4.2],
    [tbdX - 4.2, ngocZ - 3.0], [tbdX - 4.2, ngocZ], [tbdX - 4.2, ngocZ + 3.0]
  ];
  for (const [w25Qx, w25Qz] of w25QuayBollards) {
    w25HkAtlas.push(
      makeReliefBox(0.30, 0.26, 0.30, 'monolithicStoneDrum', w25Qx, ngocY + 1.02, w25Qz),
      makeReliefCyl(0.03, 0.10, 0.20, 5, 'monolithicStoneDrum', w25Qx, ngocY + 1.24, w25Qz)
    );
  }
  // (Wave 25 x=94.2 east-shore bollards removed so worldCraft Kè Đá seawall on true superellipse perimeter stays unclipped)

  const w25HkAtlasMesh = createMergedMesh('HoanKiemWave25AtlasMesh', w25HkAtlas, pack.hanoiIconsMasterAtlasMat, false, true);
  if (w25HkAtlasMesh) group.add(w25HkAtlasMesh);
  const w25HkGoldMesh = createMergedMesh('HoanKiemWave25GoldMesh', w25HkGold, ctx.materials.gold, false, false);
  if (w25HkGoldMesh) group.add(w25HkGoldMesh);
  const w25HkBronzeMesh = createMergedMesh('HoanKiemWave25BronzeMesh', w25HkBronze, ctx.materials.bronze, false, true);
  if (w25HkBronzeMesh) group.add(w25HkBronzeMesh);
  const w25HkGlowMesh = createMergedMesh('HoanKiemWave25GlowMesh', w25HkGlow, glowMat, false, false);
  if (w25HkGlowMesh) group.add(w25HkGlowMesh);

  tagMotifIds(group, [
    'HV-A04', 'HV-A06', 'HV-B07', 'HV-D01', 'HV-D02', 'HV-D06', 'HV-D10',
    'HV-D12', 'HV-H02', 'HV-I01', 'HV-NEW-MB-12'
  ]);

  ctx.scene.add(group);
  return group;
}
