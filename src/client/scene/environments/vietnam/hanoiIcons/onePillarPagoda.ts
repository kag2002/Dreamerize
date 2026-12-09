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

export function buildOnePillarPagodaComplex(
  ctx: VietnamBuilderContext,
  registerFoliage?: (mesh: THREE.InstancedMesh, count: number) => void,
  foliageScale = 1.0
): THREE.Group {
  const pack = getOrCreateHanoiIconsPack(ctx);
  const group = new THREE.Group();
  group.name = 'OnePillarPagodaComplex';

  const cx = -48.0;
  const cz = 22.0;
  ctx.exclusionCircles.push(
    { x: cx, z: cz, r: 22.0 },
    { x: -63.0, z: 8.0, r: 6.5 },
    { x: -48.0, z: 43.5, r: 12.0 }
  );

  const atlasParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const bronzeParts: THREE.BufferGeometry[] = [];
  const barkParts: THREE.BufferGeometry[] = [];
  const leafParts: THREE.BufferGeometry[] = [];
  const warmGlowParts: THREE.BufferGeometry[] = [];

  // --------------------------------------------------------------------------
  // 1. HỒ LINH CHIỂU SQUARE BASIN + GREEN GLAZED HOA CHANH BALUSTRADE (MC-27..MC-30)
  // --------------------------------------------------------------------------
  const halfBasin = 17.0;
  const rimH = 1.95;
  const rimY = -1.40 + rimH * 0.5;

  // Basin granite coping walls + green ceramic hoa chanh parapet on 4 sides (with East entrance gap for stairway)
  for (const sideZ of [-1, 1]) {
    atlasParts.push(
      makeReliefBox(halfBasin * 2 + 1.0, rimH, 0.8, 'monolithicStoneDrum', cx, rimY, cz + sideZ * halfBasin)
    );
    // Pierced green-glazed hoa chanh ceramic balustrade panels
    for (let px = -15.0; px <= 15.0; px += 3.0) {
      atlasParts.push(
        makeReliefBox(2.72, 0.68, 0.16, 'hoaChanhGreenTile', cx + px, 0.92, cz + sideZ * halfBasin),
        makeReliefBox(0.24, 0.82, 0.24, 'weatheredLimeStucco', cx + px - 1.5, 0.96, cz + sideZ * halfBasin),
        makeReliefBox(2.96, 0.10, 0.24, 'monolithicStoneDrum', cx + px, 1.30, cz + sideZ * halfBasin)
      );
    }
  }
  for (const sideX of [-1, 1]) {
    atlasParts.push(
      makeReliefBox(0.8, rimH, halfBasin * 2 + 1.0, 'monolithicStoneDrum', cx + sideX * halfBasin, rimY, cz)
    );
    for (let pz = -15.0; pz <= 15.0; pz += 3.0) {
      if (sideX === 1 && Math.abs(pz) < 2.2) continue; // Entrance to stairway
      atlasParts.push(
        makeReliefBox(0.16, 0.68, 2.72, 'hoaChanhGreenTile', cx + sideX * halfBasin, 0.92, cz + pz),
        makeReliefBox(0.24, 0.82, 0.24, 'weatheredLimeStucco', cx + sideX * halfBasin, 0.96, cz + pz - 1.5),
        makeReliefBox(0.24, 0.10, 2.96, 'monolithicStoneDrum', cx + sideX * halfBasin, 1.30, cz + pz)
      );
    }
  }
  // Corner square stone posts with lotus-bud caps
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      atlasParts.push(
        makeReliefBox(0.46, 1.15, 0.46, 'weatheredLimeStucco', cx + sx * halfBasin, 1.12, cz + sz * halfBasin),
        makeReliefCyl(0.06, 0.18, 0.28, 8, 'monolithicStoneDrum', cx + sx * halfBasin, 1.82, cz + sz * halfBasin)
      );
    }
  }

  // --------------------------------------------------------------------------
  // 2. MONOLITHIC 2-DRUM STONE PILLAR (MC-01..MC-04) — Clean footing, ZERO spiky collar!
  // --------------------------------------------------------------------------
  // Submerged + waterline square-to-round granite footing
  atlasParts.push(
    makeReliefCyl(0.88, 1.02, 1.25, 8, 'monolithicStoneDrum', cx, VIETNAM_WATER_LEVEL - 0.52, cz),
    makeReliefCyl(0.72, 0.80, 0.22, 8, 'monolithicStoneDrum', cx, VIETNAM_WATER_LEVEL + 0.14, cz),
    // Lower monolithic stone drum (1.25m diameter -> radius 0.625m)
    makeReliefCyl(0.625, 0.635, 1.85, 16, 'monolithicStoneDrum', cx, VIETNAM_WATER_LEVEL + 1.16, cz),
    // Subtle recessed mortar seam ring between the two monolithic drums
    makeReliefCyl(0.60, 0.60, 0.06, 8, 'darkTimberSoffit', cx, VIETNAM_WATER_LEVEL + 2.11, cz),
    // Upper monolithic stone drum
    makeReliefCyl(0.62, 0.625, 1.82, 16, 'monolithicStoneDrum', cx, VIETNAM_WATER_LEVEL + 3.04, cz),
    // Clean octagonal stone capital collar supporting timber bracketry
    makeReliefCyl(0.74, 0.66, 0.22, 8, 'monolithicStoneDrum', cx, VIETNAM_WATER_LEVEL + 4.02, cz)
  );

  // --------------------------------------------------------------------------
  // 3. THICK ORTHOGONAL 8-STRUT DARK-IRONWOOD ĐẤU CỦNG BRACKETRY (MC-05..MC-10)
  // --------------------------------------------------------------------------
  const floorY = VIETNAM_WATER_LEVEL + 4.42;
  // Crossed heavy timber capital bolster beams
  atlasParts.push(
    makeReliefBox(3.45, 0.26, 0.34, 'agedIronwood', cx, floorY - 0.18, cz),
    makeReliefBox(0.34, 0.26, 3.45, 'agedIronwood', cx, floorY - 0.18, cz),
    // Outer perimeter ring beams beneath Lien Hoa Dai floor
    makeReliefBox(3.55, 0.22, 0.22, 'agedIronwood', cx, floorY - 0.16, cz - 1.58),
    makeReliefBox(3.55, 0.22, 0.22, 'agedIronwood', cx, floorY - 0.16, cz + 1.58),
    makeReliefBox(0.22, 0.22, 3.55, 'agedIronwood', cx - 1.58, floorY - 0.16, cz),
    makeReliefBox(0.22, 0.22, 3.55, 'agedIronwood', cx + 1.58, floorY - 0.16, cz)
  );

  // 8 heavy diagonal timber struts radiating from pillar neck (y + 2.45) to pavilion floor grid + horizontal tie collars & drop-posts
  const strutDirs: Array<[number, number]> = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [0.78, 0.78], [-0.78, 0.78], [0.78, -0.78], [-0.78, -0.78]
  ];
  for (const [dx, dz] of strutDirs) {
    const start = new THREE.Vector3(cx + dx * 0.56, VIETNAM_WATER_LEVEL + 2.52, cz + dz * 0.56);
    const end = new THREE.Vector3(cx + dx * 1.55, floorY - 0.16, cz + dz * 1.55);
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = dir.length();
    const strut = remapRelief(new THREE.BoxGeometry(0.18, len, 0.18), 'agedIronwood');
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    strut.applyQuaternion(q);
    strut.translate((start.x + end.x) * 0.5, (start.y + end.y) * 0.5, (start.z + end.z) * 0.5);
    atlasParts.push(strut);

    // Secondary parallel inner knee-brace (double-tiered đấu củng timber density!)
    const start2 = new THREE.Vector3(cx + dx * 0.58, VIETNAM_WATER_LEVEL + 3.05, cz + dz * 0.58);
    const end2 = new THREE.Vector3(cx + dx * 1.18, floorY - 0.16, cz + dz * 1.18);
    const dir2 = new THREE.Vector3().subVectors(end2, start2);
    const brace = remapRelief(new THREE.BoxGeometry(0.14, dir2.length(), 0.14), 'agedIronwood');
    brace.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir2.clone().normalize()));
    brace.translate((start2.x + end2.x) * 0.5, (start2.y + end2.y) * 0.5, (start2.z + end2.z) * 0.5);
    atlasParts.push(brace);
  }
  // Horizontal octagonal collar beam clamping struts around pillar + 4 carved lotus drop-posts (trụ treo)
  for (const s of [-1, 1]) {
    atlasParts.push(
      makeReliefBox(1.85, 0.16, 0.16, 'agedIronwood', cx, VIETNAM_WATER_LEVEL + 3.35, cz + s * 0.88),
      makeReliefBox(0.16, 0.16, 1.85, 'agedIronwood', cx + s * 0.88, VIETNAM_WATER_LEVEL + 3.35, cz)
    );
  }
  for (const sx of [-1.52, 1.52]) {
    for (const sz of [-1.52, 1.52]) {
      atlasParts.push(
        makeReliefBox(0.16, 0.58, 0.16, 'agedIronwood', cx + sx, floorY - 0.44, cz + sz),
        makeReliefCyl(0.05, 0.11, 0.18, 8, 'agedIronwood', cx + sx, floorY - 0.78, cz + sz)
      );
    }
  }

  // --------------------------------------------------------------------------
  // 4. OPEN WOODEN LIÊN HOA ĐÀI PAVILION, BALUSTERS, PLAQUE & QUAN ÂM SHRINE (MC-11..MC-16)
  // --------------------------------------------------------------------------
  // Wooden floor deck
  atlasParts.push(makeReliefBox(3.48, 0.16, 3.48, 'agedIronwood', cx, floorY, cz));

  // 4 corner dark ironwood columns + 4 inner doorway framing posts
  for (const sx of [-1.52, 1.52]) {
    for (const sz of [-1.52, 1.52]) {
      atlasParts.push(makeReliefCyl(0.11, 0.125, 2.38, 8, 'agedIronwood', cx + sx, floorY + 1.24, cz + sz));
    }
  }
  // Upper lintel beams & carved frieze
  for (const s of [-1.52, 1.52]) {
    atlasParts.push(
      makeReliefBox(3.26, 0.22, 0.20, 'agedIronwood', cx, floorY + 2.34, cz + s),
      makeReliefBox(0.20, 0.22, 3.26, 'agedIronwood', cx + s, floorY + 2.34, cz)
    );
  }

  // Closely-spaced wooden balusters around all 4 sides (leaving East stairway entrance open!)
  const railH = 0.76;
  for (const s of [-1.52, 1.52]) {
    // North & South top + bottom rails
    atlasParts.push(
      makeReliefBox(3.04, 0.08, 0.10, 'agedIronwood', cx, floorY + railH, cz + s),
      makeReliefBox(3.04, 0.08, 0.10, 'agedIronwood', cx, floorY + 0.14, cz + s)
    );
    for (let bx = -1.26; bx <= 1.27; bx += 0.21) {
      atlasParts.push(makeReliefBox(0.055, railH - 0.14, 0.055, 'agedIronwood', cx + bx, floorY + 0.45, cz + s));
    }
  }
  // West rail (full)
  atlasParts.push(
    makeReliefBox(0.10, 0.08, 3.04, 'agedIronwood', cx - 1.52, floorY + railH, cz),
    makeReliefBox(0.10, 0.08, 3.04, 'agedIronwood', cx - 1.52, floorY + 0.14, cz)
  );
  for (let bz = -1.26; bz <= 1.27; bz += 0.21) {
    atlasParts.push(makeReliefBox(0.055, railH - 0.14, 0.055, 'agedIronwood', cx - 1.52, floorY + 0.45, cz + bz));
  }
  // East rail flanking stairway opening
  for (const side of [-1, 1]) {
    atlasParts.push(
      makeReliefBox(0.10, 0.08, 0.92, 'agedIronwood', cx + 1.52, floorY + railH, cz + side * 1.06),
      makeReliefBox(0.10, 0.08, 0.92, 'agedIronwood', cx + 1.52, floorY + 0.14, cz + side * 1.06)
    );
    for (let b = 0; b < 4; b++) {
      atlasParts.push(
        makeReliefBox(0.055, railH - 0.14, 0.055, 'agedIronwood', cx + 1.52, floorY + 0.45, cz + side * (0.72 + b * 0.22))
      );
    }
  }

  // Crisp Gilded "蓮 花 臺" Plaque + Couplets on East (front stairway) AND North (ref 02/50 visibility)
  atlasParts.push(
    makeReliefBox(0.12, 0.56, 1.56, 'agedIronwood', cx + 1.56, floorY + 2.08, cz),
    makeArtPlane(1.48, 0.48, 'lienHoaDaiPlaque', cx + 1.63, floorY + 2.08, cz, Math.PI * 0.5),
    makeReliefBox(1.56, 0.56, 0.12, 'agedIronwood', cx, floorY + 2.08, cz - 1.56),
    makeArtPlane(1.48, 0.48, 'lienHoaDaiPlaque', cx, floorY + 2.08, cz - 1.63, Math.PI)
  );
  // Hanging crimson-gold couplets flanking East doorway
  for (const side of [-1, 1]) {
    atlasParts.push(
      makeReliefBox(0.08, 1.48, 0.24, 'tamBaoGoldLacquer', cx + 1.54, floorY + 1.32, cz + side * 0.95),
      makeArtPlane(0.20, 1.40, 'cauDoiPair', cx + 1.59, floorY + 1.32, cz + side * 0.95, Math.PI * 0.5, 0, true)
    );
  }
  // Sculpted glowing lotus lanterns (replacing pastel cylinders!)
  for (const sx of [-1.25, 1.25]) {
    for (const sz of [-1.25, 1.25]) {
      const lTop = makeReliefCyl(0.03, 0.14, 0.12, 8, 'tamBaoGoldLacquer', cx + sx, floorY + 2.15, cz + sz);
      const lOrb = new THREE.SphereGeometry(0.13, 8, 6);
      lOrb.scale(1.0, 1.25, 1.0);
      lOrb.translate(cx + sx, floorY + 1.98, cz + sz);
      atlasParts.push(lTop);
      warmGlowParts.push(lOrb);
    }
  }

  // Shadowed inner Quan Âm shrine & gilded Bodhisattva inside Liên Hoa Đài
  atlasParts.push(
    makeReliefBox(0.92, 1.55, 1.48, 'darkTimberSoffit', cx - 0.92, floorY + 0.86, cz),
    makeReliefBox(0.68, 0.82, 1.24, 'tamBaoGoldLacquer', cx - 0.68, floorY + 0.49, cz)
  );
  const qaLotus = new THREE.CylinderGeometry(0.28, 0.20, 0.24, 8);
  qaLotus.translate(cx - 0.64, floorY + 1.02, cz);
  const qaBody = new THREE.ConeGeometry(0.22, 0.58, 8);
  qaBody.translate(cx - 0.64, floorY + 1.40, cz);
  const qaHead = new THREE.SphereGeometry(0.11, 8, 6);
  qaHead.translate(cx - 0.64, floorY + 1.76, cz);
  const qaHalo = new THREE.TorusGeometry(0.26, 0.03, 5, 8);
  qaHalo.rotateY(Math.PI * 0.5);
  qaHalo.translate(cx - 0.78, floorY + 1.62, cz);
  goldParts.push(qaLotus, qaBody, qaHead, qaHalo);

  // --------------------------------------------------------------------------
  // 5. STEEP 4-SLOPE MOSSY NGÓI MŨI HÀI ROOF + DARK SOFFIT + LƯỠNG LONG CHẦU NGUYỆT (MC-17..MC-22)
  // --------------------------------------------------------------------------
  const roofBaseY = floorY + 2.42;
  addVietnameseRoofWithSoffit(
    atlasParts,
    cx,
    roofBaseY,
    cz,
    5.65,
    5.65,
    0.72,
    0.72,
    2.45,
    0.72,
    'ngoiMuiHaiMossy',
    'darkTimberSoffit'
  );
  // Sleek tapered grey-mossy upturned corner đao góc eaves hugging the 4 hip corners
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const dao = makeReliefCyl(0.04, 0.14, 0.62, 6, 'monolithicStoneDrum', cx + sx * 2.68, roofBaseY + 0.34, cz + sz * 2.68, Math.atan2(sx, sz), 0.55);
      atlasParts.push(dao);
    }
  }
  const opcFinials = createRoofFinialSetParts(cx, roofBaseY + 2.67, cz, 0.82, Math.PI * 0.5, 0.48, false);
  for (const p of opcFinials.mainParts) atlasParts.push(remapRelief(p, 'monolithicStoneDrum'));
  goldParts.push(...opcFinials.goldParts);

  // --------------------------------------------------------------------------
  // 6. SHORTER, STEEPER 13-STEP TERRACOTTA BRICK STAIRWAY & GATE (MC-23..MC-26)
  // --------------------------------------------------------------------------
  const stairStartX = cx + 6.95; // Connects cleanly from East causeway/landing up to floorY (4.42m)
  const stairEndX = cx + 1.65;
  const steps = 13;
  const totalRun = stairStartX - stairEndX;
  const totalRise = floorY - (VIETNAM_WATER_LEVEL + 0.32);
  const stepRun = totalRun / steps;
  const stepRise = totalRise / steps;

  // East stone causeway from basin rim (x = cx + 17) to stair foot (x = cx + 6.95)
  atlasParts.push(
    makeReliefBox(10.4, 1.35, 2.35, 'monolithicStoneDrum', cx + 12.0, VIETNAM_WATER_LEVEL - 0.35, cz),
    makeReliefBox(10.2, 0.12, 2.15, 'batTrangFloor', cx + 12.0, VIETNAM_WATER_LEVEL + 0.36, cz)
  );
  // Causeway low weathered lime parapet walls
  for (const sz of [-1.05, 1.05]) {
    atlasParts.push(
      makeReliefBox(9.8, 0.62, 0.22, 'weatheredLimeStucco', cx + 12.0, VIETNAM_WATER_LEVEL + 0.68, cz + sz),
      makeReliefBox(9.85, 0.10, 0.28, 'monolithicStoneDrum', cx + 12.0, VIETNAM_WATER_LEVEL + 1.02, cz + sz)
    );
  }

  // 13 terracotta brick steps + weathered moss-streaked lime cheek walls
  for (let i = 0; i < steps; i++) {
    const sx = stairStartX - (i + 0.5) * stepRun;
    const topY = VIETNAM_WATER_LEVEL + 0.32 + (i + 1) * stepRise;
    const h = topY - (VIETNAM_WATER_LEVEL - 0.95);
    atlasParts.push(
      makeReliefBox(stepRun + 0.04, h, 1.68, 'batTrangFloor', sx, topY - h * 0.5, cz)
    );
    // Stepped cheek walls on both sides of the staircase + weathered stone waterline plinth
    for (const side of [-1, 1]) {
      const ch = h + 0.62;
      atlasParts.push(
        makeReliefBox(stepRun + 0.08, ch, 0.28, 'weatheredLimeStucco', sx, topY + 0.62 - ch * 0.5, cz + side * 0.96),
        makeReliefBox(stepRun + 0.10, 0.09, 0.34, 'monolithicStoneDrum', sx, topY + 0.65, cz + side * 0.96),
        makeReliefBox(stepRun + 0.10, 0.52, 0.36, 'monolithicStoneDrum', sx, VIETNAM_WATER_LEVEL + 0.16, cz + side * 0.96)
      );
    }
  }
  // Sculpted lotus-bud finials & Nghê guardian posts at stair foot + carved timber entry gate
  for (const side of [-1, 1]) {
    atlasParts.push(
      makeReliefBox(0.46, 1.55, 0.46, 'weatheredLimeStucco', stairStartX + 0.25, VIETNAM_WATER_LEVEL + 1.05, cz + side * 1.02),
      makeReliefCyl(0.06, 0.16, 0.32, 8, 'monolithicStoneDrum', stairStartX + 0.25, VIETNAM_WATER_LEVEL + 1.98, cz + side * 1.02),
      // Carved wood gate jambs at top of stairs
      makeReliefBox(0.16, 1.75, 0.16, 'agedIronwood', stairEndX + 0.1, floorY + 0.88, cz + side * 0.72)
    );
  }

  // Bronze incense tripod placed gracefully beside the East entrance terrace (leaving causeway stairway 100% open!)
  const tripod = createBronzeIncenseTripodParts(cx + 19.2, ctx.getHeight(cx + 19.2, cz - 3.2) + 0.04, cz - 3.2, 0.82);
  for (const p of tripod.limestoneParts) atlasParts.push(remapRelief(p, 'monolithicStoneDrum'));
  bronzeParts.push(...tripod.bronzeParts);
  goldParts.push(...tripod.goldParts);

  // Ornamental glazed ceramic planter with fern spray resting on south stair cheek (matching 02_chua_mot_cot.jpg!)
  atlasParts.push(
    makeReliefCyl(0.28, 0.22, 0.34, 8, 'hoaChanhGreenTile', stairStartX - 1.35, VIETNAM_WATER_LEVEL + 1.98, cz + 0.96)
  );
  for (let fc = 0; fc < 4; fc++) {
    const fCard = new THREE.PlaneGeometry(0.68, 0.82);
    fCard.rotateX((fc % 2 === 0 ? 1 : -1) * 0.25);
    fCard.rotateY((fc / 4) * Math.PI);
    fCard.translate(stairStartX - 1.35, VIETNAM_WATER_LEVEL + 2.48, cz + 0.96);
    colorizeGeo(fCard, fc % 2 === 0 ? 0x2e6e24 : 0x3f8430);
    leafParts.push(fCard);
  }

  // --------------------------------------------------------------------------
  // 7. SACRED BODHI TREE (CÂY BỒ ĐỀ) & LUSH ENVELOPING HANOI GARDEN BACKDROP (MC-31..MC-32)
  // --------------------------------------------------------------------------
  const bodhiX = -63.0;
  const bodhiZ = 8.0;
  const bodhiY = ctx.getHeight(bodhiX, bodhiZ);
  // Lotus-petal stone planter
  atlasParts.push(
    makeReliefCyl(2.75, 2.95, 0.65, 8, 'monolithicStoneDrum', bodhiX, bodhiY + 0.26, bodhiZ),
    makeReliefCyl(2.45, 2.55, 0.22, 8, 'lushIsletGrass', bodhiX, bodhiY + 0.62, bodhiZ)
  );
  addFoliageCanopy(barkParts, leafParts, bodhiX, bodhiY + 0.55, bodhiZ, 1.52, 195801, [0x235920, 0x31702c, 0x3e8234]);
  // Hanging aerial prop roots
  for (let r = 0; r < 6; r++) {
    const a = (r / 6) * Math.PI * 2 + 0.4;
    const root = new THREE.CylinderGeometry(0.05, 0.08, 3.8, 5);
    root.translate(bodhiX + Math.cos(a) * 1.55, bodhiY + 2.4, bodhiZ + Math.sin(a) * 1.55);
    barkParts.push(root);
  }
  // Lush enveloping ancient temple garden grove framing North & West sides of Hồ Linh Chiểu (matching 02_chua_mot_cot.jpg!)
  const gardenTrees: Array<[number, number, number, number]> = [
    [-74.0, 20.5, 1.32, 701],
    [-72.0, 42.0, 1.25, 702],
    [-30.5, 47.5, 1.08, 703],
    [-31.5, 53.5, 1.05, 704],
    // Dense North & Northwest canopy backdrop behind Hồ Linh Chiểu (strictly outside 17m basin & clear of North Pavilion at -48, -3.5)
    [-68.5, 12.5, 1.48, 705],
    [-70.5, 28.5, 1.38, 706],
    [-68.0, 35.5, 1.30, 707],
    [-58.5, 1.5, 1.45, 708],
    [-53.5, 2.5, 1.32, 709],
    [-38.5, 2.0, 1.42, 710],
    [-34.0, 4.5, 1.35, 711],
    [-64.0, -3.5, 1.55, 712],
    [-36.0, -5.0, 1.48, 713],
    [-56.0, -6.5, 1.40, 714]
  ];
  for (const [tx, tz, ts, tSeed] of gardenTrees) {
    const ty = ctx.getHeight(tx, tz);
    addFoliageCanopy(barkParts, leafParts, tx, ty, tz, ts, tSeed, [0x245e22, 0x33752e, 0x428836, 0x1d4d1b]);
  }

  // --------------------------------------------------------------------------
  // 8. CHÍNH ĐIỆN TAM BẢO — CHÙA DIÊN HỰU AT (-48, 43.5) (DH-01..DH-32)
  // Full 3-bay enclosed Northern Vietnamese sanctuary facing North (-Z) toward camera at (-48, 34.5)!
  // --------------------------------------------------------------------------
  const dhX = -48.0;
  const dhZ = 43.5;
  const dhBaseY = ctx.getHeight(dhX, dhZ);
  const dhFloorY = dhBaseY + 0.62;
  const hallW = 13.6;
  const hallD = 9.4;

  // Raised stone plinth + 3-step tam cấp entry staircase on North (-Z) face
  atlasParts.push(
    makeReliefBox(hallW + 1.2, 0.68, hallD + 1.4, 'monolithicStoneDrum', dhX, dhBaseY + 0.30, dhZ)
  );
  for (let s = 0; s < 3; s++) {
    atlasParts.push(
      makeReliefBox(5.6, 0.20, 0.42, 'monolithicStoneDrum', dhX, dhBaseY + 0.12 + s * 0.20, dhZ - hallD * 0.5 - 0.95 + s * 0.36)
    );
  }
  // 30×30cm Bát Tràng terracotta floor inside sanctuary
  addTiledFloor(atlasParts, dhX, dhZ, hallW, hallD, dhFloorY + 0.02, 8, 6, 'batTrangFloor');

  // Enclosed warm ochre-plastered side & back walls (DH-01..04) — North face open 3-bay veranda so interior is completely visible!
  const wallH = 4.25;
  atlasParts.push(
    makeReliefBox(hallW, wallH, 0.42, 'weatheredLimeStucco', dhX, dhFloorY + wallH * 0.5, dhZ + hallD * 0.5 - 0.21), // Back South wall
    makeReliefBox(0.42, wallH, hallD, 'weatheredLimeStucco', dhX - hallW * 0.5 + 0.21, dhFloorY + wallH * 0.5, dhZ), // West wall
    makeReliefBox(0.42, wallH, hallD, 'weatheredLimeStucco', dhX + hallW * 0.5 - 0.21, dhFloorY + wallH * 0.5, dhZ), // East wall
    // Partial flanking front wing walls framing the wide 3-bay central opening
    makeReliefBox(2.2, wallH, 0.38, 'weatheredLimeStucco', dhX - hallW * 0.5 + 1.1, dhFloorY + wallH * 0.5, dhZ - hallD * 0.5 + 0.19),
    makeReliefBox(2.2, wallH, 0.38, 'weatheredLimeStucco', dhX + hallW * 0.5 - 1.1, dhFloorY + wallH * 0.5, dhZ - hallD * 0.5 + 0.19)
  );

  // Cylindrical dark gỗ lim columns on stone lotus bases (DH-07..09)
  const colXs = [-4.2, -1.9, 1.9, 4.2];
  const colZs = [dhZ - hallD * 0.5 + 0.35, dhZ - 1.2, dhZ + 2.4];
  for (const ox of colXs) {
    for (const czPos of colZs) {
      atlasParts.push(
        makeReliefCyl(0.28, 0.34, 0.26, 8, 'monolithicStoneDrum', dhX + ox, dhFloorY + 0.13, czPos),
        makeReliefCyl(0.18, 0.20, wallH - 0.22, 8, 'agedIronwood', dhX + ox, dhFloorY + 0.26 + (wallH - 0.22) * 0.5, czPos)
      );
    }
  }

  // Exposed dark timber chồng rường rafters & crimson-gold tie beams (DH-10..12)
  for (const ox of colXs) {
    atlasParts.push(
      makeReliefBox(0.26, 0.32, hallD - 0.6, 'agedIronwood', dhX + ox, dhFloorY + wallH - 0.18, dhZ)
    );
  }
  for (const czPos of colZs) {
    atlasParts.push(
      makeReliefBox(hallW - 0.8, 0.30, 0.24, 'tamBaoGoldLacquer', dhX, dhFloorY + wallH - 0.22, czPos)
    );
  }

  // Grand double-eave curved mossy terracotta roof with dark timber soffit (WELL above the Hoành Phi — zero clipping!)
  const dhRoofY = dhFloorY + wallH + 0.05;
  addVietnameseRoofWithSoffit(
    atlasParts,
    dhX,
    dhRoofY,
    dhZ,
    hallW + 2.6,
    hallD + 2.6,
    hallW * 0.58,
    1.1,
    3.15,
    0.75,
    'ngoiMuiHaiMossy',
    'darkTimberSoffit'
  );
  const dhFinials = createRoofFinialSetParts(dhX, dhRoofY + 3.37, dhZ, 7.2, 0, 0.82, false);
  for (const p of dhFinials.mainParts) atlasParts.push(remapRelief(p, 'monolithicStoneDrum'));
  goldParts.push(...dhFinials.goldParts);

  // Exterior & Interior Angled Gilded Hoành Phi ("大 雄 寶 殿 / CHÙA DIÊN HỰU"), Cửa Võng & Câu Đối (DH-13..18)
  // Exterior front fascia plaque (cleanly tucked high under roof eave for generous interior sightline)
  atlasParts.push(
    makeReliefBox(3.15, 0.64, 0.14, 'tamBaoGoldLacquer', dhX, dhFloorY + wallH - 0.36, dhZ - hallD * 0.5 + 0.12),
    makeArtPlane(3.02, 0.56, 'dienHuuHoanhPhi', dhX, dhFloorY + wallH - 0.36, dhZ - hallD * 0.5 + 0.04, Math.PI)
  );
  // Interior tilted gilded Hoành Phi suspended over central altar bay
  atlasParts.push(
    makeReliefBox(3.05, 0.72, 0.12, 'tamBaoGoldLacquer', dhX, dhFloorY + 3.48, dhZ - 1.15, 0, 0.22),
    makeArtPlane(2.94, 0.64, 'dienHuuHoanhPhi', dhX, dhFloorY + 3.46, dhZ - 1.22, Math.PI, -0.22)
  );
  // Carved filigree Cửa Võng hanging gracefully across central sanctuary arch
  atlasParts.push(
    makeReliefBox(3.55, 0.95, 0.12, 'cuaVongFiligree', dhX, dhFloorY + 2.74, dhZ - 1.2),
    makeReliefBox(0.55, 1.95, 0.12, 'cuaVongFiligree', dhX - 1.52, dhFloorY + 1.85, dhZ - 1.2),
    makeReliefBox(0.55, 1.95, 0.12, 'cuaVongFiligree', dhX + 1.52, dhFloorY + 1.85, dhZ - 1.2)
  );
  // Vertical crimson-gold Câu Đối on the two central front columns
  for (const sx of [-1.9, 1.9]) {
    atlasParts.push(
      makeReliefBox(0.32, 2.35, 0.10, 'tamBaoGoldLacquer', dhX + sx, dhFloorY + 1.75, dhZ - 1.44),
      makeArtPlane(0.28, 2.25, 'cauDoiPair', dhX + sx, dhFloorY + 1.75, dhZ - 1.50, Math.PI, 0, true)
    );
  }
  // Hanging embroidered crimson-saffron silk Phướn banners flanking the altar
  for (const sx of [-3.1, 3.1]) {
    atlasParts.push(
      makeReliefBox(0.42, 2.1, 0.04, 'tamBaoGoldLacquer', dhX + sx, dhFloorY + 2.15, dhZ - 0.35),
      makeArtPlane(0.38, 2.02, 'silkPhuonBanner', dhX + sx, dhFloorY + 2.15, dhZ - 0.38, Math.PI, 0, true)
    );
  }

  // 5-Tier Stepped Crimson-Gold Tam Bảo Altar Dais (DH-13..15)
  const altarZ = dhZ + 2.55;
  for (let t = 0; t < 5; t++) {
    const tw = 5.4 - t * 0.42;
    const td = 3.2 - t * 0.42;
    const th = 0.34;
    atlasParts.push(
      makeReliefBox(tw, th, td, 'tamBaoGoldLacquer', dhX, dhFloorY + 0.17 + t * th, altarZ + t * 0.22)
    );
  }

  // Gilded Tam Thế Phật Triad (top tier) + Centerpiece Thousand-Arm Quan Thế Âm Bồ Tát (DH-19..24)
  const buddhaSpots: Array<[number, number, number, number]> = [
    [dhX - 1.15, dhFloorY + 1.72, altarZ + 0.85, 0.92],
    [dhX, dhFloorY + 1.76, altarZ + 0.85, 1.05],
    [dhX + 1.15, dhFloorY + 1.72, altarZ + 0.85, 0.92]
  ];
  for (const [bx, by, bz, bs] of buddhaSpots) {
    const lotus = new THREE.CylinderGeometry(0.36 * bs, 0.24 * bs, 0.26 * bs, 8);
    lotus.translate(bx, by + 0.13 * bs, bz);
    const body = new THREE.ConeGeometry(0.28 * bs, 0.72 * bs, 8);
    body.translate(bx, by + 0.58 * bs, bz);
    const head = new THREE.SphereGeometry(0.14 * bs, 8, 6);
    head.translate(bx, by + 1.02 * bs, bz);
    const ushnisha = new THREE.SphereGeometry(0.06 * bs, 6, 5);
    ushnisha.translate(bx, by + 1.16 * bs, bz);
    const halo = new THREE.TorusGeometry(0.34 * bs, 0.035 * bs, 5, 8);
    halo.translate(bx, by + 0.85 * bs, bz + 0.18 * bs);
    goldParts.push(lotus, body, head, ushnisha, halo);
  }
  // Centerpiece Thousand-Arm Quan Thế Âm Bồ Tát (tier 3 front center) with radiant multi-arm gold fan
  const qaX = dhX;
  const qaY = dhFloorY + 1.04;
  const qaZ = altarZ + 0.18;
  const qaThrone = new THREE.CylinderGeometry(0.42, 0.28, 0.30, 8);
  qaThrone.translate(qaX, qaY + 0.15, qaZ);
  const qaTorso = new THREE.ConeGeometry(0.30, 0.78, 8);
  qaTorso.translate(qaX, qaY + 0.64, qaZ);
  const qaHead2 = new THREE.SphereGeometry(0.14, 8, 6);
  qaHead2.translate(qaX, qaY + 1.10, qaZ);
  const qaAureole = new THREE.TorusGeometry(0.56, 0.045, 5, 8);
  qaAureole.translate(qaX, qaY + 0.84, qaZ + 0.14);
  goldParts.push(qaThrone, qaTorso, qaHead2, qaAureole);
  for (let a = -5; a <= 5; a++) {
    const ang = (a / 5) * 1.25;
    const arm = new THREE.BoxGeometry(0.045, 0.52, 0.03);
    arm.translate(0, 0.26, 0);
    arm.rotateZ(ang);
    arm.translate(qaX, qaY + 0.68, qaZ + 0.08);
    goldParts.push(arm);
  }

  // Crimson Án Gian Offering Table + Bronze Lư Hương + Twin Hạc Chầu Quy + Candlesticks, Vases, Fruit Trays, Mõ & Chuông (DH-25..32)
  const tableZ = dhZ + 0.15;
  atlasParts.push(
    makeReliefBox(3.4, 1.02, 1.05, 'tamBaoGoldLacquer', dhX, dhFloorY + 0.51, tableZ),
    makeReliefBox(3.55, 0.10, 1.16, 'tamBaoGoldLacquer', dhX, dhFloorY + 1.04, tableZ)
  );
  // Central bronze lư hương (incense burner)
  const luBody = new THREE.CylinderGeometry(0.24, 0.18, 0.36, 8);
  luBody.translate(dhX, dhFloorY + 1.28, tableZ);
  bronzeParts.push(luBody);
  // Twin Hạc Chầu Quy (bronze cranes standing on tortoises) flanking the offering table
  for (const sx of [-1.25, 1.25]) {
    const tort = new THREE.SphereGeometry(0.22, 8, 6);
    tort.scale(1.2, 0.55, 1.4);
    tort.translate(dhX + sx, dhFloorY + 1.16, tableZ);
    const legs = new THREE.CylinderGeometry(0.03, 0.04, 0.58, 6);
    legs.translate(dhX + sx, dhFloorY + 1.52, tableZ);
    const craneBody = new THREE.SphereGeometry(0.14, 8, 6);
    craneBody.scale(0.85, 1.0, 1.35);
    craneBody.translate(dhX + sx, dhFloorY + 1.84, tableZ);
    const neck = new THREE.CylinderGeometry(0.025, 0.035, 0.34, 6);
    neck.translate(dhX + sx, dhFloorY + 2.08, tableZ - 0.06);
    bronzeParts.push(tort, legs, craneBody, neck);
  }
  // Brass candlesticks + glowing red candles + lotus vases + fruit trays + mõ & chuông gia trì
  for (const sx of [-0.72, 0.72]) {
    const cBase = new THREE.CylinderGeometry(0.08, 0.12, 0.32, 6);
    cBase.translate(dhX + sx, dhFloorY + 1.26, tableZ - 0.22);
    goldParts.push(cBase);
    const flame = new THREE.SphereGeometry(0.055, 6, 4);
    flame.translate(dhX + sx, dhFloorY + 1.58, tableZ - 0.22);
    warmGlowParts.push(flame);
    // Porcelain lotus vase
    const vase = new THREE.CylinderGeometry(0.10, 0.13, 0.38, 6);
    vase.translate(dhX + sx * 1.45, dhFloorY + 1.28, tableZ + 0.18);
    atlasParts.push(remapRelief(vase, 'hoaChanhGreenTile'));
  }
  // Mõ gỗ (wooden fish) & Chuông gia trì (singing bowl bell)
  const mo = new THREE.SphereGeometry(0.16, 8, 6);
  mo.scale(1.25, 0.9, 1.0);
  mo.translate(dhX - 0.55, dhFloorY + 1.22, tableZ - 0.32);
  atlasParts.push(remapRelief(mo, 'tamBaoGoldLacquer'));
  const chuong = new THREE.CylinderGeometry(0.15, 0.11, 0.20, 8);
  chuong.translate(dhX + 0.55, dhFloorY + 1.20, tableZ - 0.32);
  bronzeParts.push(chuong);

  // Warm sanctuary candlelit PointLight illuminating Tam Bảo interior!
  const altarLight = new THREE.PointLight('#ffbe66', 4.5, 16, 1.6);
  altarLight.position.set(dhX, dhFloorY + 2.8, dhZ + 0.2);
  group.add(altarLight);

  // --------------------------------------------------------------------------
  // 8B. CHÙA MỘT CỘT & DIÊN HỰU QC EXPANSIONS (Items 001..025)
  // --------------------------------------------------------------------------
  const ePlzY = ctx.getHeight(cx + 20.0, cz);
  // 001-002. Tam Quan outer ceremonial entrance gate at East approach (-26, 22) with twin side archways
  const tqX = cx + 22.0; // -26.0
  const tqGateArch = remapRelief(
    createArchedWallGeometry(3.8, 4.2, 0.9, 2.2, 3.1),
    'weatheredLimeStucco'
  );
  tqGateArch.rotateY(Math.PI * 0.5);
  tqGateArch.translate(tqX, ePlzY, cz);
  atlasParts.push(tqGateArch);
  for (const sz of [-3.6, 3.6]) {
    const sideArch = remapRelief(
      createArchedWallGeometry(2.6, 3.2, 0.75, 1.35, 2.3),
      'weatheredLimeStucco'
    );
    sideArch.rotateY(Math.PI * 0.5);
    sideArch.translate(tqX, ePlzY, cz + sz);
    atlasParts.push(sideArch);
    addVietnameseRoofWithSoffit(atlasParts, tqX, ePlzY + 3.15, cz + sz, 1.6, 3.1, 0.45, 1.5, 0.95, 0.35);
    // 023. Carved timber câu đối vertical couplet boards on Tam Quan inner gate piers
    atlasParts.push(
      makeReliefBox(0.08, 1.75, 0.30, 'tamBaoGoldLacquer', tqX - 0.50, ePlzY + 1.95, cz + sz * 0.42),
      makeArtPlane(0.24, 1.65, 'cauDoiPair', tqX - 0.56, ePlzY + 1.95, cz + sz * 0.42, -Math.PI * 0.5, 0, true)
    );
  }
  addVietnameseRoofWithSoffit(atlasParts, tqX, ePlzY + 4.12, cz, 2.2, 4.8, 0.65, 2.2, 1.35, 0.48);
  const tqFinials = createRoofFinialSetParts(tqX, ePlzY + 5.69, cz, 2.15, Math.PI * 0.5, 0.52, false);
  for (const p of tqFinials.mainParts) atlasParts.push(remapRelief(p, 'monolithicStoneDrum'));
  goldParts.push(...tqFinials.goldParts);

  // 003-004. Stone Hạ Mã bollards + Bát Tràng diamond-tile East approach apron
  addTiledFloor(atlasParts, cx + 19.8, cz, 5.2, 5.0, ePlzY + 0.04, 3, 3, 'batTrangFloor');
  for (const sz of [-2.8, 2.8]) {
    atlasParts.push(
      makeReliefBox(0.42, 0.95, 0.42, 'monolithicStoneDrum', cx + 18.6, ePlzY + 0.48, cz + sz),
      makeReliefCyl(0.06, 0.16, 0.24, 8, 'monolithicStoneDrum', cx + 18.6, ePlzY + 1.06, cz + sz)
    );
  }

  // 005-006. Stone drainage dragon spouts & submerged stepped granite footing ledges on Hồ Linh Chiểu
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    atlasParts.push(
      makeReliefBox(0.32, 0.22, 0.56, 'monolithicStoneDrum', cx + sx * 10.0, VIETNAM_WATER_LEVEL + 0.28, cz + sz * (halfBasin - 0.55)),
      makeReliefBox(16.0, 0.35, 0.75, 'monolithicStoneDrum', cx, VIETNAM_WATER_LEVEL - 0.18, cz + sz * (halfBasin - 0.55))
    );
  }

  // 007-008. Miniature Hòn Non Bộ mossy limestone rockery islands in NW & SW corners of Hồ Linh Chiểu
  for (const rz of [-9.5, 9.5]) {
    const rRock = remapRelief(createSculptedRockGeometry(901 + rz, 1.45, 1.25, 1.35, 1), 'thapButSandstone');
    rRock.translate(cx - 10.2, VIETNAM_WATER_LEVEL + 0.28, cz + rz);
    atlasParts.push(rRock);
    if (rz > 0) {
      addFoliageCanopy(barkParts, leafParts, cx - 10.2, VIETNAM_WATER_LEVEL + 0.88, cz + rz, 0.26, 912, [0x2a6626, 0x3b7f35]);
    }
  }

  // 009. Carved stone incense burner (lư hương đá) & offering table at East courtyard entrance (outside basin rim!)
  const mcBurner = createBronzeIncenseTripodParts(cx + 19.2, ePlzY + 0.04, cz, 0.56);
  for (const p of mcBurner.limestoneParts) atlasParts.push(remapRelief(p, 'monolithicStoneDrum'));
  bronzeParts.push(...mcBurner.bronzeParts);
  goldParts.push(...mcBurner.goldParts);
  atlasParts.push(makeReliefBox(1.15, 0.62, 0.65, 'monolithicStoneDrum', cx + 19.2, ePlzY + 0.31, cz + 1.55));

  // 010. Twin Bia Công Đức (merit stele) sheltered kiosks flanking East courtyard (outside basin rim!)
  for (const sz of [-6.5, 6.5]) {
    const bx = cx + 19.6;
    const bz = cz + sz;
    const by = ctx.getHeight(bx, bz);
    atlasParts.push(
      makeReliefBox(1.4, 0.22, 1.0, 'monolithicStoneDrum', bx, by + 0.11, bz),
      makeReliefBox(0.76, 1.42, 0.16, 'monolithicStoneDrum', bx, by + 0.92, bz),
      makeReliefBox(0.10, 1.85, 0.10, 'agedIronwood', bx - 0.65, by + 0.92, bz),
      makeReliefBox(0.10, 1.85, 0.10, 'agedIronwood', bx + 0.65, by + 0.92, bz)
    );
    addVietnameseRoofWithSoffit(atlasParts, bx, by + 1.82, bz, 1.85, 1.35, 0.55, 0.35, 0.65, 0.22);
  }

  // 011-012. Traditional Quán Trà Sen (Lotus Tea Pavilion) area expansion at SE courtyard (-26, 35.5 — outside pond!)
  const teaX = cx + 22.0; // -26.0
  const teaZ = cz + 13.5; // 35.5
  const teaY = ctx.getHeight(teaX, teaZ);
  atlasParts.push(makeReliefBox(5.4, 0.88, 4.4, 'monolithicStoneDrum', teaX, teaY - 0.16, teaZ));
  addTiledFloor(atlasParts, teaX, teaZ, 5.0, 4.0, teaY + 0.29, 3, 2, 'batTrangFloor');
  for (const px of [-2.1, 2.1]) {
    for (const pz of [-1.6, 1.6]) {
      atlasParts.push(makeReliefCyl(0.11, 0.13, 2.55, 8, 'agedIronwood', teaX + px, teaY + 1.50, teaZ + pz));
    }
  }
  addVietnameseRoofWithSoffit(atlasParts, teaX, teaY + 2.72, teaZ, 6.2, 5.2, 2.4, 1.6, 1.35, 0.45);
  // Timber tea tables, low wooden stools & ceramic celadon tea sets inside Quán Trà Sen
  for (const txOff of [-1.1, 1.1]) {
    atlasParts.push(
      makeReliefBox(0.95, 0.08, 0.75, 'agedIronwood', teaX + txOff, teaY + 0.82, teaZ),
      makeReliefBox(0.14, 0.52, 0.14, 'agedIronwood', teaX + txOff, teaY + 0.54, teaZ),
      makeReliefCyl(0.09, 0.07, 0.18, 8, 'hoaChanhGreenTile', teaX + txOff, teaY + 0.95, teaZ)
    );
    for (const szOff of [-0.62, 0.62]) {
      atlasParts.push(makeReliefBox(0.42, 0.34, 0.32, 'agedIronwood', teaX + txOff, teaY + 0.45, teaZ + szOff));
    }
  }

  // 013-014. Carved stone benches & heritage stone lanterns along East & South promenades
  for (const [bx, bz, rot] of [
    [cx + 18.8, cz - 11.5, Math.PI * 0.5],
    [cx + 18.8, cz + 11.5, Math.PI * 0.5],
    [cx - 6.0, cz + 19.2, 0],
    [cx + 6.0, cz + 19.2, 0]
  ] as const) {
    const by = ctx.getHeight(bx, bz);
    atlasParts.push(
      makeReliefBox(1.85, 0.12, 0.56, 'monolithicStoneDrum', bx, by + 0.48, bz, rot),
      makeReliefBox(0.24, 0.42, 0.46, 'monolithicStoneDrum', bx - Math.cos(rot) * 0.65, by + 0.21, bz + Math.sin(rot) * 0.65, rot),
      makeReliefBox(0.24, 0.42, 0.46, 'monolithicStoneDrum', bx + Math.cos(rot) * 0.65, by + 0.21, bz - Math.sin(rot) * 0.65, rot)
    );
  }
  for (const [lx, lz] of [
    [cx + 20.5, cz - 4.2], [cx + 20.5, cz + 4.2],
    [cx - 4.5, cz + 29.0], [cx + 4.5, cz + 29.0]
  ] as const) {
    const ly = ctx.getHeight(lx, lz);
    atlasParts.push(
      makeReliefBox(0.48, 0.85, 0.48, 'monolithicStoneDrum', lx, ly + 0.42, lz),
      makeReliefBox(0.36, 0.42, 0.36, 'weatheredLimeStucco', lx, ly + 1.05, lz),
      makeReliefBox(0.56, 0.16, 0.56, 'ngoiMuiHaiMossy', lx, ly + 1.34, lz)
    );
    warmGlowParts.push(new THREE.BoxGeometry(0.22, 0.24, 0.22).translate(lx, ly + 1.05, lz));
  }

  // 015-016. Lầu Chuông (Bell Pavilion, East) & Lầu Trống (Drum Pavilion, West) flanking Diên Hựu (-48, 43.5)
  const dhY = ctx.getHeight(cx, 43.5);
  for (const side of [-1, 1]) {
    const px = cx + side * 10.5; // -58.5 & -37.5
    const pz = 43.5;
    atlasParts.push(makeReliefBox(3.4, 0.36, 3.4, 'monolithicStoneDrum', px, dhY + 0.18, pz));
    for (const dx of [-1.25, 1.25]) {
      for (const dz of [-1.25, 1.25]) {
        atlasParts.push(makeReliefCyl(0.11, 0.13, 3.0, 8, 'agedIronwood', px + dx, dhY + 1.86, pz + dz));
      }
    }
    addVietnameseRoofWithSoffit(atlasParts, px, dhY + 3.36, pz, 4.2, 4.2, 1.2, 1.2, 1.35, 0.48);
    if (side > 0) {
      // 015. Suspended Đại Hồng Chung bronze bell
      bronzeParts.push(new THREE.CylinderGeometry(0.36, 0.52, 1.15, 8).translate(px, dhY + 2.15, pz));
    } else {
      // 016. Red-lacquered Trống Chùa festival drum
      atlasParts.push(makeReliefCyl(0.46, 0.46, 0.92, 8, 'tamBaoGoldLacquer', px, dhY + 1.85, pz, 0, 0, Math.PI * 0.5));
    }
  }

  // 017-025. Diên Hựu walkway, potted kumquat/tùng planters, brass altar candle stands, roof finials, Cây Đại, info plaque, Bodhi curb & perimeter coping
  addTiledFloor(atlasParts, cx, 34.5, 4.6, 11.5, dhY + 0.04, 2, 5, 'batTrangFloor');
  for (const side of [-1, 1]) {
    // 018. Ceramic potted planters flanking Diên Hựu veranda
    atlasParts.push(makeReliefCyl(0.34, 0.24, 0.48, 8, 'hoaChanhGreenTile', cx + side * 4.8, dhY + 0.42, 38.2));
    addFoliageCanopy(barkParts, leafParts, cx + side * 4.8, dhY + 0.65, 38.2, 0.24, 920 + side, [0x2a6626, 0x3b7f35]);
    // 019. Brass candle stands & offering tray on Diên Hựu porch
    bronzeParts.push(new THREE.CylinderGeometry(0.05, 0.14, 0.68, 8).translate(cx + side * 1.15, dhFloorY + 0.34, 41.2));
  }
  // 021. Traditional Cây Đại (frangipani) temple trees with pale trunks
  for (const [fx, fz, fSeed] of [[cx - 12.5, 37.0, 931], [cx + 12.5, 37.0, 932]] as const) {
    addFoliageCanopy(barkParts, leafParts, fx, ctx.getHeight(fx, fz), fz, 0.68, fSeed, [0x3d7c34, 0xf2f0d8, 0x4b8a42]);
  }
  // 022. Heritage information plaque at Tam Quan entrance (-27.5, 25.8)
  atlasParts.push(
    makeReliefBox(0.14, 1.35, 0.95, 'agedIronwood', cx + 20.5, ePlzY + 0.85, cz + 3.8),
    makeArtPlane(0.84, 0.56, 'dienHuuHoanhPhi', cx + 20.41, ePlzY + 1.15, cz + 3.8, -Math.PI * 0.5)
  );
  // 024. Low mossy stone border curbing around Sacred Bodhi Tree root bed (-63, 8)
  const bdY = ctx.getHeight(-63.0, 8.0);
  atlasParts.push(makeReliefCyl(3.1, 3.3, 0.32, 8, 'monolithicStoneDrum', -63.0, bdY + 0.16, 8.0));
  // 025. Decorative Ngói Âm Dương coping caps along outer courtyard low wall (leave East causeway opening clear!)
  atlasParts.push(
    makeReliefBox(0.36, 0.32, 34.0, 'ngoiMuiHaiMossy', cx - (halfBasin + 0.05), 1.48, cz),
    makeReliefBox(0.36, 0.32, 14.4, 'ngoiMuiHaiMossy', cx + (halfBasin + 0.05), 1.48, cz - 9.8),
    makeReliefBox(0.36, 0.32, 14.4, 'ngoiMuiHaiMossy', cx + (halfBasin + 0.05), 1.48, cz + 9.8)
  );
  // 026. One-Pillar Pond outer rim carved corner stone lanterns & lush courtyard trees framing Hồ Linh Chiểu
  for (const [rx, rz, fSeed, palette] of [
    [cx - 19.2, cz - 18.4, 941, [0x2a6626, 0x3d7f35, 0x4b8a42]],
    [cx + 18.8, cz - 18.6, 942, [0x2d6d28, 0x428838, 0x529648]],
    [cx - 19.4, cz + 18.2, 943, [0x2a6626, 0x3b7a32, 0xf2e4c8]],
    [cx - 20.5, cz, 944, [0x276224, 0x3d7c34, 0x4f9044]],
    [cx, cz - 19.8, 945, [0x2a6626, 0x3b7f35, 0x4d8e42]]
  ] as const) {
    const ry = ctx.getHeight(rx, rz);
    addFoliageCanopy(barkParts, leafParts, rx, ry, rz, 0.85, fSeed, [...palette]);
  }
  for (const [lx, lz] of [
    [cx - 16.8, cz - 16.8],
    [cx + 16.8, cz - 16.8],
    [cx - 16.8, cz + 16.8],
    [cx + 16.8, cz + 16.8]
  ] as const) {
    const ly = ctx.getHeight(lx, lz);
    atlasParts.push(
      makeReliefBox(0.42, 0.72, 0.42, 'monolithicStoneDrum', lx, ly + 0.36, lz),
      makeReliefBox(0.32, 0.34, 0.32, 'weatheredLimeStucco', lx, ly + 0.88, lz),
      makeReliefBox(0.48, 0.14, 0.48, 'ngoiMuiHaiMossy', lx, ly + 1.12, lz)
    );
    warmGlowParts.push(new THREE.BoxGeometry(0.18, 0.20, 0.18).translate(lx, ly + 0.88, lz));
  }

  // --------------------------------------------------------------------------
  // 9. CLUSTERED ORGANIC LOTUS PADS & BLOOMS IN HỒ LINH CHIỂU (MC-29..MC-30)
  // --------------------------------------------------------------------------
  const rand = mulberry32(482201);
  const leafCount = 320;
  const flowerCount = 100;
  // Smooth peltate cupped Vietnamese lotus leaf + lean 4-whorl (25-petal) lotus blossom (Nelumbo nucifera)
  const leafGeo = createNotchedLotusPadGeometry(0.46, 10);
  const lotusProto = createForegroundLotusFlowerParts(0, 0, 0, 0.0, 1.0, 1.0, 0.0);
  const petalGeo = mergeNormalized(lotusProto.petalParts);
  const coreGeo = mergeNormalized(lotusProto.coreParts);
  for (const sp of lotusProto.stemParts) sp.dispose();

  // Natural green lotus stem extending cleanly below water surface
  const stemGeo = new THREE.CylinderGeometry(0.014, 0.021, 0.64, 5);
  stemGeo.translate(0, -0.31, 0);

  const leafMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({ color: '#ffffff', roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide })
    : ctx.materials.stone;
  const stemMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({ color: '#2d5e22', roughness: 0.72, metalness: 0.02 })
    : ctx.materials.stone;
  const petalMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.40,
      metalness: 0.02,
      emissive: '#3b0c1e',
      emissiveIntensity: 0.12,
      side: THREE.DoubleSide
    })
    : ctx.materials.whitePlaster;
  const coreMat = ctx.materialLib
    ? ctx.materialLib.getOrCreateStandard({
      color: '#ffffff',
      vertexColors: true,
      roughness: 0.56,
      metalness: 0.05,
      emissive: '#5a3d00',
      emissiveIntensity: 0.16
    })
    : ctx.materials.gold;

  const lotusLeaves = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  lotusLeaves.name = 'InstancedLotusLeaves';
  const lotusFlowers = new THREE.InstancedMesh(petalGeo, petalMat, flowerCount);
  lotusFlowers.name = 'InstancedLotusFlowers';
  const lotusCores = new THREE.InstancedMesh(coreGeo, coreMat, flowerCount);
  const lotusStems = new THREE.InstancedMesh(stemGeo, stemMat, flowerCount);
  lotusLeaves.receiveShadow = true;

  const dummy = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const euler = new THREE.Euler();
  const upAxis = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();

  const isInsidePond = (px: number, pz: number): boolean => {
    if (Math.abs(px - cx) > 15.6 || Math.abs(pz - cz) > 15.6) return false;
    if (Math.hypot(px - cx, pz - cz) < 2.2) return false;
    if (px > cx - 0.5 && px < cx + 17.2 && Math.abs(pz - cz) < 2.2) return false;
    return true;
  };

  const clusterCenters: Array<[number, number]> = [
    [cx - 10.2, cz - 10.2],
    [cx + 9.5, cz - 10.5],
    [cx - 10.4, cz + 9.8],
    [cx + 9.2, cz + 10.2],
    // Round 83: Inner Hồ Linh Chiểu lotus clusters framing the single stone pillar & foreground mirror water
    [cx - 4.8, cz - 4.8],
    [cx + 4.6, cz - 5.2],
    [cx - 5.2, cz + 5.0],
    [cx + 4.4, cz + 5.4]
  ];
  let placedLeaves = 0;
  for (let i = 0; i < leafCount * 6 && placedLeaves < leafCount; i++) {
    const cl = clusterCenters[placedLeaves % clusterCenters.length];
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 5.8;
    const lx = cl[0] + Math.cos(a) * r;
    const lz = cl[1] + Math.sin(a) * r;
    if (!isInsidePond(lx, lz)) continue;
    const sc = 0.56 + rand() * 0.50;
    pos.set(lx, VIETNAM_WATER_LEVEL + 0.04 + rand() * 0.03, lz);
    euler.set((rand() - 0.5) * 0.05, rand() * Math.PI * 2, (rand() - 0.5) * 0.05);
    quat.setFromEuler(euler);
    scale.set(sc, sc, sc);
    dummy.compose(pos, quat, scale);
    lotusLeaves.setMatrixAt(placedLeaves, dummy);
    col.setHSL(0.30 + (rand() - 0.5) * 0.06, 0.52, 0.17 + rand() * 0.11);
    lotusLeaves.setColorAt(placedLeaves, col);
    placedLeaves++;
  }
  if (registerFoliage) registerFoliage(lotusLeaves, placedLeaves);
  lotusLeaves.count = Math.max(1, Math.round(placedLeaves * foliageScale));
  lotusLeaves.instanceMatrix.needsUpdate = true;
  if (lotusLeaves.instanceColor) lotusLeaves.instanceColor.needsUpdate = true;
  lotusLeaves.computeBoundingBox();
  lotusLeaves.computeBoundingSphere();
  group.add(lotusLeaves);

  let placedFlowers = 0;
  for (let i = 0; i < flowerCount * 6 && placedFlowers < flowerCount; i++) {
    const cl = clusterCenters[placedFlowers % clusterCenters.length];
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 5.2;
    const fx = cl[0] + Math.cos(a) * r;
    const fz = cl[1] + Math.sin(a) * r;
    if (!isInsidePond(fx, fz)) continue;
    const sc = 0.85 + rand() * 0.50;
    pos.set(fx, VIETNAM_WATER_LEVEL + 0.24 + rand() * 0.28, fz);
    quat.setFromAxisAngle(upAxis, rand() * Math.PI * 2);
    scale.set(sc, sc, sc);
    dummy.compose(pos, quat, scale);
    lotusFlowers.setMatrixAt(placedFlowers, dummy);
    lotusCores.setMatrixAt(placedFlowers, dummy);
    lotusStems.setMatrixAt(placedFlowers, dummy);
    col.set(rand() > 0.22 ? '#ffffff' : '#ffe8f2');
    lotusFlowers.setColorAt(placedFlowers, col);
    placedFlowers++;
  }
  if (registerFoliage) {
    registerFoliage(lotusFlowers, placedFlowers);
    registerFoliage(lotusCores, placedFlowers);
    registerFoliage(lotusStems, placedFlowers);
  }
  const scaledF = Math.max(1, Math.round(placedFlowers * foliageScale));
  lotusFlowers.count = scaledF;
  lotusCores.count = scaledF;
  lotusStems.count = scaledF;
  lotusFlowers.instanceMatrix.needsUpdate = true;
  lotusCores.instanceMatrix.needsUpdate = true;
  lotusStems.instanceMatrix.needsUpdate = true;
  if (lotusFlowers.instanceColor) lotusFlowers.instanceColor.needsUpdate = true;
  lotusFlowers.computeBoundingBox();
  lotusCores.computeBoundingBox();
  lotusStems.computeBoundingBox();
  group.add(lotusFlowers, lotusCores, lotusStems);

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
      color: '#ffe8a8',
      emissive: '#ffaa33',
      emissiveIntensity: 2.5,
      roughness: 0.25
    })
    : ctx.materials.gold;

  const atlasMesh = createMergedMesh('OnePillarAtlasMesh', atlasParts, pack.hanoiIconsMasterAtlasMat, true, true);
  if (atlasMesh) group.add(atlasMesh);
  const goldMesh = createMergedMesh('OnePillarGoldMesh', goldParts, ctx.materials.gold, true, true);
  if (goldMesh) group.add(goldMesh);
  const bronzeMesh = createMergedMesh('OnePillarBronzeMesh', bronzeParts, ctx.materials.bronze, true, true);
  if (bronzeMesh) group.add(bronzeMesh);
  const barkMesh = createMergedMesh('OnePillarBarkMesh', barkParts, ctx.materials.bark, true, true);
  if (barkMesh) group.add(barkMesh);
  const leafMesh = createMergedMesh('OnePillarLeafMesh', leafParts, foliageMat, true, false);
  if (leafMesh) group.add(leafMesh);
  const glowMesh = createMergedMesh('OnePillarGlowMesh', warmGlowParts, glowMat, false, false);
  if (glowMesh) group.add(glowMesh);

  // --------------------------------------------------------------------------
  // 10. CHÙA MỘT CỘT & DIÊN HỰU WAVE 2 REAL-WORLD DETAILS (Items 201..225)
  // Low-poly batched meshes (castShadow = false, 0 new materials)
  // --------------------------------------------------------------------------
  const opcW2Atlas: THREE.BufferGeometry[] = [];
  const opcW2Gold: THREE.BufferGeometry[] = [];
  const opcW2Bronze: THREE.BufferGeometry[] = [];
  const opcW2Glow: THREE.BufferGeometry[] = [];

  // 201. Cổng Làng Bắc Bộ secondary West garden gatehouse (-63.0, 16.5) framing Bodhi Tree path
  const wgY = ctx.getHeight(-63.0, 16.5);
  opcW2Atlas.push(
    makeReliefBox(0.55, 2.85, 0.55, 'weatheredLimeStucco', -64.4, wgY + 1.42, 16.5),
    makeReliefBox(0.55, 2.85, 0.55, 'weatheredLimeStucco', -61.6, wgY + 1.42, 16.5),
    makeReliefBox(3.5, 0.42, 0.65, 'weatheredLimeStucco', -63.0, wgY + 2.85, 16.5),
    makeReliefBox(3.9, 0.36, 1.35, 'ngoiMuiHaiMossy', -63.0, wgY + 3.22, 16.5),
    makeReliefBox(2.8, 0.28, 0.72, 'ngoiMuiHaiMossy', -63.0, wgY + 3.52, 16.5)
  );
  // 202-204. Diên Hựu sutra lectern, mõ gỗ & chuông gia trì, and pair of armored Hộ Pháp guardian statues
  opcW2Atlas.push(
    makeReliefBox(0.75, 0.92, 0.55, 'agedIronwood', dhX - 1.45, dhFloorY + 0.46, dhZ - 2.35),
    makeReliefBox(0.62, 0.08, 0.44, 'tamBaoGoldLacquer', dhX - 1.45, dhFloorY + 0.96, dhZ - 2.35, 0, 0.25),
    makeReliefBox(0.32, 0.22, 0.26, 'tamBaoGoldLacquer', dhX + 1.15, dhFloorY + 1.02, dhZ - 1.85)
  );
  opcW2Bronze.push(
    new THREE.CylinderGeometry(0.16, 0.12, 0.18, 6).translate(dhX - 1.15, dhFloorY + 1.02, dhZ - 1.85)
  );
  for (const side of [-1, 1]) {
    opcW2Atlas.push(makeReliefBox(0.72, 0.48, 0.72, 'monolithicStoneDrum', dhX + side * 3.1, dhFloorY + 0.24, dhZ - 3.6));
    opcW2Gold.push(
      new THREE.CylinderGeometry(0.20, 0.26, 1.25, 6).translate(dhX + side * 3.1, dhFloorY + 1.10, dhZ - 3.6),
      new THREE.ConeGeometry(0.16, 0.36, 5).translate(dhX + side * 3.1, dhFloorY + 1.88, dhZ - 3.6)
    );
  }
  // 205-206. Merit donation table & Hòm Công Đức near Tam Quan + Quán Trà Sen floral pergola arbor
  opcW2Atlas.push(
    makeReliefBox(1.35, 0.78, 0.65, 'agedIronwood', cx + 19.2, ePlzY + 0.39, cz - 3.2),
    makeReliefBox(0.48, 0.42, 0.38, 'tamBaoGoldLacquer', cx + 19.2, ePlzY + 0.98, cz - 3.2)
  );
  const pergX = teaX + 5.2; // -20.8, East of Quán Trà Sen (cleanly clear of Hành Lang Đông!)
  const pergY = ctx.getHeight(pergX, teaZ);
  for (const px of [pergX - 1.4, pergX + 1.4]) {
    for (const pz of [teaZ - 1.5, teaZ + 1.5]) {
      opcW2Atlas.push(makeReliefBox(0.14, 2.75, 0.14, 'agedIronwood', px, pergY + 1.24, pz));
    }
  }
  for (let b = -1.4; b <= 1.45; b += 0.7) {
    opcW2Atlas.push(makeReliefBox(3.2, 0.10, 0.12, 'agedIronwood', pergX, pergY + 2.58, teaZ + b));
  }
  // 207-208. Chu Đậu ceramic lotus vases flanking Diên Hựu altar + brass oil-lamp stands inside Liên Hoa Đài
  for (const side of [-1, 1]) {
    opcW2Atlas.push(
      makeReliefBox(0.38, 0.45, 0.38, 'agedIronwood', dhX + side * 2.35, dhFloorY + 0.22, dhZ + 1.8),
      makeReliefCyl(0.14, 0.18, 0.65, 6, 'hoaChanhGreenTile', dhX + side * 2.35, dhFloorY + 0.78, dhZ + 1.8)
    );
    opcW2Bronze.push(
      new THREE.CylinderGeometry(0.04, 0.10, 0.56, 5).translate(cx + 0.95, floorY + 0.36, cz + side * 0.58)
    );
    opcW2Glow.push(new THREE.BoxGeometry(0.08, 0.10, 0.08).translate(cx + 0.95, floorY + 0.68, cz + side * 0.58));
  }
  // 209-211. NW mossy stone footbridge, SW votive paper burner (Lư Hóa Vàng) & Diên Hựu scripture cabinets
  const nwBrY = ctx.getHeight(-62.5, 11.5);
  opcW2Atlas.push(
    makeReliefBox(2.6, 0.22, 1.25, 'monolithicStoneDrum', -62.5, nwBrY + 0.24, 11.5),
    makeReliefBox(2.6, 0.36, 0.14, 'monolithicStoneDrum', -62.5, nwBrY + 0.48, 10.92),
    makeReliefBox(2.6, 0.36, 0.14, 'monolithicStoneDrum', -62.5, nwBrY + 0.48, 12.08)
  );
  const lhvY = ctx.getHeight(cx - 20.5, 34.5);
  opcW2Atlas.push(
    makeReliefBox(1.15, 1.55, 1.15, 'weatheredLimeStucco', cx - 20.5, lhvY + 0.78, 34.5),
    makeReliefBox(1.38, 0.28, 1.38, 'ngoiMuiHaiMossy', cx - 20.5, lhvY + 1.68, 34.5),
    makeReliefCyl(0.16, 0.24, 0.58, 5, 'monolithicStoneDrum', cx - 20.5, lhvY + 2.08, 34.5)
  );
  for (const side of [-1, 1]) {
    opcW2Atlas.push(makeReliefBox(0.52, 1.85, 2.2, 'agedIronwood', dhX + side * 6.0, dhFloorY + 0.92, dhZ + 0.8));
  }
  // 212-214. Hanging bronze Khánh gong beside Lầu Chuông, drum cradle under Lầu Trống, Lý Thái Tông 1049 stele
  opcW2Atlas.push(
    makeReliefBox(0.12, 1.85, 0.12, 'agedIronwood', -35.2, dhY + 0.92, 43.5),
    makeReliefBox(0.12, 1.85, 0.12, 'agedIronwood', -33.6, dhY + 0.92, 43.5),
    makeReliefBox(1.85, 0.14, 0.14, 'agedIronwood', -34.4, dhY + 1.86, 43.5),
    makeReliefBox(1.15, 0.52, 0.72, 'agedIronwood', -58.5, dhY + 0.62, 43.5)
  );
  opcW2Bronze.push(new THREE.BoxGeometry(0.92, 0.48, 0.08).translate(-34.4, dhY + 1.32, 43.5));
  opcW2Atlas.push(
    makeReliefBox(0.95, 0.28, 0.55, 'monolithicStoneDrum', cx + 19.2, ePlzY + 0.14, cz - 2.6),
    makeReliefBox(0.72, 1.35, 0.18, 'monolithicStoneDrum', cx + 19.2, ePlzY + 0.95, cz - 2.6)
  );
  // 215-217. Bamboo tea table outside Quán Trà Sen, hexagonal lotus bowls at stair foot, seated stone Nghê flanking Diên Hựu stairs
  const qtOutY = ctx.getHeight(teaX - 3.4, teaZ);
  opcW2Atlas.push(
    makeReliefBox(0.92, 0.52, 0.62, 'agedIronwood', teaX - 3.4, qtOutY + 0.26, teaZ),
    makeReliefBox(0.32, 0.32, 0.32, 'agedIronwood', teaX - 4.1, qtOutY + 0.16, teaZ),
    makeReliefBox(0.32, 0.32, 0.32, 'agedIronwood', teaX - 2.7, qtOutY + 0.16, teaZ)
  );
  for (const side of [-1, 1]) {
    opcW2Atlas.push(
      makeReliefCyl(0.32, 0.24, 0.36, 6, 'monolithicStoneDrum', stairStartX + 1.2, VIETNAM_WATER_LEVEL + 0.58, cz + side * 0.82),
      makeReliefBox(0.55, 0.42, 0.68, 'monolithicStoneDrum', dhX + side * 3.15, dhBaseY + 0.21, dhZ - hallD * 0.5 - 1.1),
      makeReliefBox(0.36, 0.56, 0.48, 'monolithicStoneDrum', dhX + side * 3.15, dhBaseY + 0.68, dhZ - hallD * 0.5 - 1.1)
    );
  }
  // 218-221. West timber gallery walkway (outside West basin wall!), 5-color Buddhist flagpoles at Tam Quan, outdoor Bàn Thờ Thiên & Bodhi meditation pads
  const wg2X = cx - 20.2;
  const wg2Y = ctx.getHeight(wg2X, 29.0);
  opcW2Atlas.push(
    makeReliefBox(2.2, 0.38, 9.5, 'batTrangFloor', wg2X, wg2Y + 0.02, 29.0),
    makeReliefBox(2.6, 0.24, 9.8, 'ngoiMuiHaiMossy', wg2X, wg2Y + 2.85, 29.0)
  );
  for (const pz of [24.8, 29.0, 33.2]) {
    opcW2Atlas.push(
      makeReliefBox(0.14, 2.75, 0.14, 'agedIronwood', wg2X - 0.9, wg2Y + 1.42, pz),
      makeReliefBox(0.14, 2.75, 0.14, 'agedIronwood', wg2X + 0.9, wg2Y + 1.42, pz)
    );
  }
  for (const side of [-1, 1]) {
    opcW2Atlas.push(makeReliefCyl(0.04, 0.05, 4.2, 5, 'agedIronwood', cx + 23.2, ePlzY + 2.1, cz + side * 5.2));
    opcW2Gold.push(new THREE.BoxGeometry(0.05, 1.35, 0.62).translate(cx + 23.2, ePlzY + 3.45, cz + side * 5.55));
  }
  opcW2Atlas.push(
    makeReliefBox(0.52, 1.05, 0.52, 'monolithicStoneDrum', -60.0, bdY + 0.52, 8.0),
    makeReliefBox(0.72, 0.14, 0.72, 'ngoiMuiHaiMossy', -60.0, bdY + 1.12, 8.0),
    makeReliefBox(1.85, 0.24, 1.25, 'monolithicStoneDrum', -63.0, bdY + 0.12, 12.2),
    makeReliefBox(1.85, 0.24, 1.25, 'monolithicStoneDrum', -59.5, bdY + 0.12, 10.8)
  );
  // 222-225. Diên Hựu eaves lanterns, granite rainwater runnels, directional signpost & gilded altar cranes
  for (const lx of [-3.4, -1.2, 1.2, 3.4]) {
    opcW2Atlas.push(makeReliefCyl(0.14, 0.14, 0.34, 6, 'tamBaoGoldLacquer', dhX + lx, dhFloorY + wallH - 0.55, dhZ - hallD * 0.5 + 0.12));
    opcW2Glow.push(new THREE.BoxGeometry(0.14, 0.20, 0.14).translate(dhX + lx, dhFloorY + wallH - 0.55, dhZ - hallD * 0.5 + 0.12));
  }
  for (const side of [-1, 1]) {
    opcW2Atlas.push(makeReliefBox(0.32, 0.08, hallD + 1.8, 'monolithicStoneDrum', dhX + side * (hallW * 0.5 + 0.95), dhBaseY + 0.06, dhZ));
    opcW2Gold.push(
      new THREE.CylinderGeometry(0.12, 0.16, 0.14, 5).translate(dhX + side * 1.55, dhFloorY + 0.08, dhZ + 1.2),
      new THREE.CylinderGeometry(0.03, 0.04, 1.15, 5).translate(dhX + side * 1.55, dhFloorY + 0.68, dhZ + 1.2),
      new THREE.ConeGeometry(0.10, 0.26, 5).translate(dhX + side * 1.55, dhFloorY + 1.32, dhZ + 1.2)
    );
  }
  const spY = ctx.getHeight(-44.5, 33.0);
  opcW2Atlas.push(
    makeReliefBox(0.12, 1.85, 0.12, 'agedIronwood', -44.5, spY + 0.92, 33.0),
    makeReliefBox(0.88, 0.26, 0.08, 'tamBaoGoldLacquer', -44.5, spY + 1.65, 33.0)
  );

  // --------------------------------------------------------------------------
  // 10B. CHÙA MỘT CỘT & DIÊN HỰU WAVE 3 REAL-WORLD DETAILS (Items 401..450)
  // Low-poly batched meshes (castShadow = false, 0 new materials, columns embedded -0.15m)
  // --------------------------------------------------------------------------
  const opcW3Atlas: THREE.BufferGeometry[] = [];
  const opcW3Gold: THREE.BufferGeometry[] = [];
  const opcW3Bronze: THREE.BufferGeometry[] = [];
  const opcW3Glow: THREE.BufferGeometry[] = [];

  // 401-403, 449. West Nhà Tổ ancestral shrine pavilion (-74.5, 30.5 — cleanly West of West timber gallery!), altar, censer & rainwater jars
  const ntX = -74.5;
  const ntZ = 30.5;
  const ntY = ctx.getHeight(ntX, ntZ);
  opcW3Atlas.push(makeReliefBox(4.8, 0.72, 4.0, 'monolithicStoneDrum', ntX, ntY + 0.14, ntZ));
  for (const dx of [-1.9, 1.9]) {
    for (const dz of [-1.5, 1.5]) {
      opcW3Atlas.push(makeReliefCyl(0.11, 0.13, 2.75, 6, 'agedIronwood', ntX + dx, ntY + 1.62, ntZ + dz));
    }
  }
  opcW3Atlas.push(
    makeReliefBox(4.4, 2.35, 0.24, 'weatheredLimeStucco', ntX - 1.95, ntY + 1.68, ntZ, Math.PI * 0.5),
    makeReliefBox(5.6, 0.36, 4.8, 'ngoiMuiHaiMossy', ntX, ntY + 3.08, ntZ),
    makeReliefBox(3.4, 0.42, 2.4, 'ngoiMuiHaiMossy', ntX, ntY + 3.44, ntZ),
    makeReliefBox(0.92, 0.88, 1.85, 'tamBaoGoldLacquer', ntX - 1.15, ntY + 0.94, ntZ),
    makeReliefCyl(0.24, 0.28, 0.56, 6, 'hoaChanhGreenTile', ntX + 2.35, ntY + 0.28, ntZ - 1.7),
    makeReliefCyl(0.24, 0.28, 0.56, 6, 'hoaChanhGreenTile', ntX + 2.35, ntY + 0.28, ntZ + 1.7)
  );
  opcW3Gold.push(new THREE.BoxGeometry(0.14, 0.65, 0.38).translate(ntX - 1.35, ntY + 1.70, ntZ));
  opcW3Bronze.push(
    new THREE.CylinderGeometry(0.14, 0.11, 0.28, 6).translate(ntX - 0.95, ntY + 1.52, ntZ),
    new THREE.CylinderGeometry(0.04, 0.08, 0.36, 5).translate(ntX - 0.95, ntY + 1.56, ntZ - 0.58),
    new THREE.CylinderGeometry(0.04, 0.08, 0.36, 5).translate(ntX - 0.95, ntY + 1.56, ntZ + 0.58)
  );

  // 404-405, 412. East covered timber walkway Hành Lang Đông (-27.8, 30.0), veranda bench & monastic reception sập
  const hldX = -27.8;
  const hldZ = 30.0;
  const hldY = ctx.getHeight(hldX, hldZ);
  opcW3Atlas.push(
    makeReliefBox(2.4, 0.42, 7.6, 'batTrangFloor', hldX, hldY + 0.06, hldZ),
    makeReliefBox(2.8, 0.28, 8.0, 'ngoiMuiHaiMossy', hldX, hldY + 2.86, hldZ),
    makeReliefBox(0.42, 0.42, 5.2, 'agedIronwood', hldX + 0.72, hldY + 0.48, hldZ),
    makeReliefBox(1.35, 0.44, 1.85, 'agedIronwood', hldX - 0.15, hldY + 0.49, hldZ)
  );
  for (const pz of [-3.2, 0, 3.2]) {
    opcW3Atlas.push(
      makeReliefBox(0.13, 2.85, 0.13, 'agedIronwood', hldX - 0.95, hldY + 1.44, hldZ + pz),
      makeReliefBox(0.13, 2.85, 0.13, 'agedIronwood', hldX + 0.95, hldY + 1.44, hldZ + pz)
    );
  }

  // 406-407, 440-441. South Diên Hựu garden gate (-48, 50.8), hoa chanh boundary wall, stone footbridge & podocarpus urns
  const sgY = ctx.getHeight(dhX, 50.8);
  opcW3Atlas.push(
    makeReliefBox(0.55, 2.95, 0.55, 'weatheredLimeStucco', dhX - 1.65, sgY + 1.32, 50.8),
    makeReliefBox(0.55, 2.95, 0.55, 'weatheredLimeStucco', dhX + 1.65, sgY + 1.32, 50.8),
    makeReliefBox(4.0, 0.42, 0.68, 'weatheredLimeStucco', dhX, sgY + 2.82, 50.8),
    makeReliefBox(4.4, 0.34, 1.35, 'ngoiMuiHaiMossy', dhX, sgY + 3.16, 50.8),
    makeReliefBox(2.2, 0.20, 1.15, 'monolithicStoneDrum', dhX, ctx.getHeight(dhX, 49.0) + 0.12, 49.0)
  );
  for (const side of [-1, 1]) {
    opcW3Atlas.push(
      makeReliefBox(6.8, 1.15, 0.26, 'hoaChanhGreenTile', dhX + side * 5.6, sgY + 0.58, 50.8),
      makeReliefBox(7.0, 0.18, 0.42, 'ngoiMuiHaiMossy', dhX + side * 5.6, sgY + 1.24, 50.8),
      makeReliefCyl(0.34, 0.24, 0.44, 6, 'monolithicStoneDrum', dhX + side * 2.55, sgY + 0.22, 49.6),
      makeReliefCyl(0.28, 0.18, 0.58, 5, 'lushIsletGrass', dhX + side * 2.55, sgY + 0.72, 49.6)
    );
  }

  // 408-409. Diên Hựu ancient octagonal well (-36.5, 48.2) + 4-post tiled canopy
  const dwX = -36.5;
  const dwZ = 48.2;
  const dwY = ctx.getHeight(dwX, dwZ);
  opcW3Atlas.push(
    makeReliefCyl(0.95, 1.05, 0.68, 6, 'monolithicStoneDrum', dwX, dwY + 0.34, dwZ),
    makeReliefCyl(0.06, 0.06, 1.95, 5, 'agedIronwood', dwX, dwY + 1.55, dwZ, 0, 0, Math.PI * 0.5),
    makeReliefBox(2.9, 0.34, 2.9, 'ngoiMuiHaiMossy', dwX, dwY + 2.56, dwZ)
  );
  for (const dx of [-1.15, 1.15]) {
    for (const dz of [-1.15, 1.15]) {
      opcW3Atlas.push(makeReliefBox(0.12, 2.65, 0.12, 'agedIronwood', dwX + dx, dwY + 1.18, dwZ + dz));
    }
  }

  // 410-411, 413-415, 419-420, 429, 444, 447, 450. East Tam Quan courtyard details (ablution basin, lanterns, steps, 1955 stele, racks, bollards, etiquette board)
  const abY = ctx.getHeight(-28.5, 16.5);
  opcW3Atlas.push(
    makeReliefCyl(0.48, 0.34, 0.72, 6, 'monolithicStoneDrum', -28.5, abY + 0.36, 16.5),
    makeReliefBox(0.12, 1.85, 0.12, 'agedIronwood', -60.8, dhY + 0.85, 42.6),
    makeReliefBox(0.12, 1.85, 0.12, 'agedIronwood', -60.8, dhY + 0.85, 44.4),
    makeReliefBox(0.14, 0.14, 1.95, 'agedIronwood', -60.8, dhY + 1.78, 43.5),
    makeReliefBox(0.12, 0.52, 0.95, 'monolithicStoneDrum', -60.8, dhY + 1.25, 43.5),
    // 414. Tam Quan East 3-step apron
    makeReliefBox(0.95, 0.22, 3.6, 'monolithicStoneDrum', -24.8, ePlzY + 0.08, cz),
    // 415. 1955 reconstruction stele + hood
    makeReliefBox(0.92, 0.28, 0.56, 'monolithicStoneDrum', -28.5, ctx.getHeight(-28.5, 27.5) + 0.14, 27.5),
    makeReliefBox(0.72, 1.38, 0.18, 'monolithicStoneDrum', -28.5, ctx.getHeight(-28.5, 27.5) + 0.96, 27.5),
    makeReliefBox(1.18, 0.22, 0.72, 'ngoiMuiHaiMossy', -28.5, ctx.getHeight(-28.5, 27.5) + 1.74, 27.5),
    // 419-420. Dharma booklet rack & incense offering table
    makeReliefBox(0.75, 1.15, 0.42, 'agedIronwood', -28.8, ePlzY + 0.58, 18.8),
    makeReliefBox(1.25, 0.72, 0.62, 'agedIronwood', -29.2, ePlzY + 0.36, 25.2),
    // 447, 450. Architectural diagram lectern & etiquette signboard
    makeReliefBox(0.95, 0.88, 0.52, 'agedIronwood', -28.5, ePlzY + 0.44, 20.5),
    makeReliefBox(0.10, 1.55, 0.82, 'tamBaoGoldLacquer', -25.2, ePlzY + 0.78, 19.6)
  );
  for (const side of [-1, 1]) {
    const lqY = ctx.getHeight(-24.2, cz + side * 3.2);
    opcW3Atlas.push(
      makeReliefBox(0.46, 1.15, 0.46, 'monolithicStoneDrum', -24.2, lqY + 0.58, cz + side * 3.2),
      makeReliefBox(0.62, 0.18, 0.62, 'ngoiMuiHaiMossy', -24.2, lqY + 1.52, cz + side * 3.2),
      // 444. Stone flagpole sockets
      makeReliefCyl(0.24, 0.30, 0.34, 6, 'monolithicStoneDrum', cx + 23.2, ePlzY + 0.17, cz + side * 5.2)
    );
    opcW3Glow.push(new THREE.BoxGeometry(0.22, 0.26, 0.22).translate(-24.2, lqY + 1.28, cz + side * 3.2));
  }
  for (const bz of [15.5, 19.5, 24.5, 28.5]) {
    opcW3Atlas.push(makeReliefCyl(0.14, 0.18, 0.78, 5, 'monolithicStoneDrum', -24.0, ctx.getHeight(-24.0, bz) + 0.39, bz));
  }

  // 416-418, 421-424, 437-438, 442, 445. Diên Hựu sanctuary & veranda refinements (outdoor urn, fruit trays, streamers, đấu củng, chấn song, doors, lotus bowls, butter-lamp rack, shoe rack)
  opcW3Atlas.push(
    makeReliefCyl(0.55, 0.42, 0.92, 6, 'monolithicStoneDrum', dhX, dhY + 0.46, 36.8),
    makeReliefBox(1.35, 0.58, 0.42, 'agedIronwood', dhX + 4.8, dhFloorY + 0.29, dhZ - hallD * 0.5 - 0.15),
    makeReliefBox(1.45, 0.62, 0.42, 'agedIronwood', dhX, dhFloorY + 0.31, dhZ - 2.65),
    // 438. Stepped granite plinth reinforcing Lầu Trống
    makeReliefBox(3.8, 0.24, 3.8, 'monolithicStoneDrum', -58.5, dhY + 0.08, 43.5)
  );
  for (let b = -2; b <= 2; b++) {
    opcW3Glow.push(new THREE.BoxGeometry(0.08, 0.08, 0.08).translate(dhX + b * 0.24, dhFloorY + 0.68, dhZ - 2.65));
  }
  for (const bx of [-4.2, -1.9, 1.9, 4.2]) {
    // 421. Stepped timber đấu củng eave brackets under front fascia beam
    opcW3Atlas.push(makeReliefBox(0.32, 0.28, 0.52, 'tamBaoGoldLacquer', dhX + bx, dhFloorY + wallH - 0.34, dhZ - hallD * 0.5 + 0.05));
  }
  for (const side of [-1, 1]) {
    // 417-418. Gilded fruit trays & hanging prayer streamers
    opcW3Gold.push(
      new THREE.CylinderGeometry(0.24, 0.14, 0.18, 6).translate(dhX + side * 1.15, dhFloorY + 1.18, dhZ + 0.65),
      new THREE.BoxGeometry(0.26, 1.65, 0.06).translate(dhX + side * 2.85, dhFloorY + wallH - 1.35, dhZ - 1.2)
    );
    // 422-423. Side-wall chấn song window mullions & open front panel doors
    opcW3Atlas.push(
      makeReliefBox(0.16, 1.15, 1.35, 'agedIronwood', dhX + side * (hallW * 0.5 + 0.04), dhFloorY + 2.15, dhZ),
      makeReliefBox(0.14, 2.65, 0.95, 'agedIronwood', dhX + side * 4.55, dhFloorY + 1.32, dhZ - hallD * 0.5 + 0.72)
    );
    // 424. 4 lotus bowls lining Diên Hựu walkway
    for (const wz of [33.0, 36.2]) {
      opcW3Atlas.push(
        makeReliefBox(0.55, 0.36, 0.55, 'monolithicStoneDrum', dhX + side * 3.2, dhY + 0.18, wz),
        makeReliefCyl(0.24, 0.18, 0.32, 6, 'hoaChanhGreenTile', dhX + side * 3.2, dhY + 0.52, wz)
      );
    }
    // 437. Miniature bronze crane stands flanking Lầu Chuông
    opcW3Bronze.push(
      new THREE.CylinderGeometry(0.05, 0.12, 0.85, 5).translate(-37.5 + side * 1.15, dhY + 0.42, 41.2)
    );
    // 430, 439. Granite benches under Cây Đại & Buddhist-parable display boards
    const bcdY = ctx.getHeight(cx + side * 12.2, 39.2);
    opcW3Atlas.push(
      makeReliefBox(1.65, 0.42, 0.48, 'monolithicStoneDrum', cx + side * 12.2, bcdY + 0.21, 39.2),
      makeReliefBox(1.45, 1.25, 0.12, 'agedIronwood', dhX + side * 6.5, dhY + 0.82, 48.2)
    );
  }

  // 425-428, 436, 443, 446, 448. West & SW garden: 2 Tháp Tổ stupas (with deep stone plinth skirts!), epitaphs, Bodhi sutra table, raised lotus bed, 3 stone Arhats, West gate lions, garden bollards & Bodhi railing
  for (const tz of [44.0, 47.2]) {
    const ty = ctx.getHeight(-65.5, tz);
    opcW3Atlas.push(
      makeReliefBox(1.55, 0.92, 1.55, 'monolithicStoneDrum', -65.5, ty + 0.02, tz),
      makeReliefBox(1.15, 1.15, 1.15, 'weatheredLimeStucco', -65.5, ty + 1.05, tz),
      makeReliefBox(1.38, 0.22, 1.38, 'ngoiMuiHaiMossy', -65.5, ty + 1.72, tz),
      makeReliefBox(0.82, 0.88, 0.82, 'weatheredLimeStucco', -65.5, ty + 2.26, tz),
      makeReliefBox(1.02, 0.20, 1.02, 'ngoiMuiHaiMossy', -65.5, ty + 2.80, tz),
      makeReliefCyl(0.06, 0.22, 0.45, 5, 'monolithicStoneDrum', -65.5, ty + 3.12, tz),
      makeReliefBox(0.16, 0.72, 0.42, 'monolithicStoneDrum', -64.4, ty + 0.36, tz)
    );
  }
  const stBdY = ctx.getHeight(-61.2, 13.8);
  opcW3Atlas.push(
    makeReliefCyl(0.58, 0.36, 0.65, 6, 'monolithicStoneDrum', -61.2, stBdY + 0.32, 13.8),
    makeReliefCyl(0.22, 0.22, 0.38, 5, 'monolithicStoneDrum', -60.2, stBdY + 0.19, 13.8),
    makeReliefCyl(0.22, 0.22, 0.38, 5, 'monolithicStoneDrum', -62.2, stBdY + 0.19, 13.8),
    makeReliefBox(1.35, 0.38, 3.8, 'batTrangFloor', -66.8, ctx.getHeight(-66.8, 22.0) + 0.19, 22.0),
    makeReliefBox(1.10, 0.18, 3.5, 'lushIsletGrass', -66.8, ctx.getHeight(-66.8, 22.0) + 0.42, 22.0),
    // 448. Protective Bodhi railing on East flank
    makeReliefBox(0.10, 0.72, 3.8, 'agedIronwood', -59.5, bdY + 0.36, 8.0)
  );
  for (const az of [16.0, 20.0, 24.0]) {
    const ay = ctx.getHeight(-67.5, az);
    opcW3Atlas.push(
      makeReliefBox(0.62, 0.42, 0.62, 'monolithicStoneDrum', -67.5, ay + 0.21, az),
      makeReliefCyl(0.18, 0.24, 0.92, 6, 'monolithicStoneDrum', -67.5, ay + 0.88, az)
    );
  }
  for (const side of [-1, 1]) {
    opcW3Atlas.push(
      makeReliefBox(0.48, 0.38, 0.56, 'monolithicStoneDrum', -63.0 + side * 1.85, wgY + 0.19, 17.6),
      makeReliefBox(0.34, 0.48, 0.40, 'monolithicStoneDrum', -63.0 + side * 1.85, wgY + 0.62, 17.6)
    );
  }
  for (const lz of [11.5, 15.2, 19.0]) {
    const ly = ctx.getHeight(-66.2, lz);
    opcW3Atlas.push(makeReliefCyl(0.12, 0.16, 0.85, 5, 'hoaChanhGreenTile', -66.2, ly + 0.42, lz));
    opcW3Glow.push(new THREE.BoxGeometry(0.14, 0.16, 0.14).translate(-66.2, ly + 0.92, lz));
  }

  // 431-435. Quán Trà Sen souvenir kiosk (-26, 41.2), tea-brewing counter, eaves lanterns (on grounded hooks!), brick Bình Phong & East drainage runnel
  const qtsKioskY = ctx.getHeight(-26.0, 41.2);
  opcW3Atlas.push(
    makeReliefBox(2.6, 2.25, 2.2, 'agedIronwood', -26.0, qtsKioskY + 1.12, 41.2),
    makeReliefBox(3.1, 0.34, 2.7, 'ngoiMuiHaiMossy', -26.0, qtsKioskY + 2.40, 41.2),
    makeReliefBox(1.85, 0.85, 0.55, 'agedIronwood', teaX + 1.65, teaY + 0.70, teaZ),
    makeReliefBox(2.4, 1.55, 0.34, 'weatheredLimeStucco', teaX - 3.6, teaY + 0.78, teaZ + 2.8),
    makeReliefBox(2.65, 0.22, 0.52, 'ngoiMuiHaiMossy', teaX - 3.6, teaY + 1.66, teaZ + 2.8),
    makeReliefBox(0.32, 0.08, 12.0, 'monolithicStoneDrum', -26.5, ePlzY + 0.05, cz)
  );
  opcW3Bronze.push(new THREE.CylinderGeometry(0.12, 0.15, 0.24, 6).translate(teaX + 1.65, teaY + 1.24, teaZ));
  for (const lx of [-1.8, 1.8]) {
    for (const lz of [-1.4, 1.4]) {
      opcW3Atlas.push(makeReliefCyl(0.03, 0.03, 0.32, 5, 'agedIronwood', teaX + lx, teaY + 2.66, teaZ + lz));
      opcW3Glow.push(new THREE.BoxGeometry(0.16, 0.22, 0.16).translate(teaX + lx, teaY + 2.45, teaZ + lz));
    }
  }

  const opcW3AtlasMesh = createMergedMesh('OnePillarWave3AtlasMesh', opcW3Atlas, pack.hanoiIconsMasterAtlasMat, false, true);
  if (opcW3AtlasMesh) group.add(opcW3AtlasMesh);
  const opcW3GoldMesh = createMergedMesh('OnePillarWave3GoldMesh', opcW3Gold, ctx.materials.gold, false, false);
  if (opcW3GoldMesh) group.add(opcW3GoldMesh);
  const opcW3BronzeMesh = createMergedMesh('OnePillarWave3BronzeMesh', opcW3Bronze, ctx.materials.bronze, false, true);
  if (opcW3BronzeMesh) group.add(opcW3BronzeMesh);
  const opcW3GlowMesh = createMergedMesh('OnePillarWave3GlowMesh', opcW3Glow, glowMat, false, false);
  if (opcW3GlowMesh) group.add(opcW3GlowMesh);

  const opcW2AtlasMesh = createMergedMesh('OnePillarWave2AtlasMesh', opcW2Atlas, pack.hanoiIconsMasterAtlasMat, false, true);
  if (opcW2AtlasMesh) group.add(opcW2AtlasMesh);
  const opcW2GoldMesh = createMergedMesh('OnePillarWave2GoldMesh', opcW2Gold, ctx.materials.gold, false, false);
  if (opcW2GoldMesh) group.add(opcW2GoldMesh);
  const opcW2BronzeMesh = createMergedMesh('OnePillarWave2BronzeMesh', opcW2Bronze, ctx.materials.bronze, false, true);
  if (opcW2BronzeMesh) group.add(opcW2BronzeMesh);
  const opcW2GlowMesh = createMergedMesh('OnePillarWave2GlowMesh', opcW2Glow, glowMat, false, false);
  if (opcW2GlowMesh) group.add(opcW2GlowMesh);

  // --------------------------------------------------------------------------
  // 10C. CHÙA MỘT CỘT & DIÊN HỰU WAVE 4 OUTER MONASTIC QUARTER (Items 801..850)
  // Low-poly batched meshes (castShadow = false, 0 new materials, columns embedded -0.15m)
  // --------------------------------------------------------------------------
  const opcW4Atlas: THREE.BufferGeometry[] = [];
  const opcW4Gold: THREE.BufferGeometry[] = [];
  const opcW4Bronze: THREE.BufferGeometry[] = [];
  const opcW4Glow: THREE.BufferGeometry[] = [];

  // 801-804, 825-826, 839, 842. Tàng Kinh Các Sutra Library (-74.5, 38.5), shelves, lectern, lanterns, steps, slab & censer
  const tkcX = -74.5;
  const tkcZ = 38.5;
  const tkcY = Math.max(ctx.getHeight(tkcX, tkcZ), ctx.getHeight(tkcX - 2.4, tkcZ - 2.0), ctx.getHeight(tkcX + 2.4, tkcZ + 2.0));
  opcW4Atlas.push(
    makeReliefBox(5.2, 2.2, 4.4, 'monolithicStoneDrum', tkcX, tkcY - 0.72, tkcZ),
    makeReliefBox(4.4, 2.55, 0.24, 'weatheredLimeStucco', tkcX - 2.15, tkcY + 1.66, tkcZ, Math.PI * 0.5),
    makeReliefBox(5.8, 0.36, 5.0, 'ngoiMuiHaiMossy', tkcX, tkcY + 3.04, tkcZ),
    makeReliefBox(3.6, 0.42, 2.8, 'ngoiMuiHaiMossy', tkcX, tkcY + 3.42, tkcZ),
    makeReliefBox(0.55, 1.95, 2.6, 'agedIronwood', tkcX - 1.45, tkcY + 1.36, tkcZ),
    makeReliefBox(0.85, 0.88, 0.55, 'agedIronwood', tkcX + 0.35, tkcY + 0.82, tkcZ),
    makeReliefBox(1.15, 0.28, 2.4, 'monolithicStoneDrum', tkcX + 3.05, tkcY + 0.14, tkcZ),
    makeReliefBox(1.85, 0.18, 1.15, 'monolithicStoneDrum', -71.2, ctx.getHeight(-71.2, 38.5) + 0.10, 38.5)
  );
  for (const dx of [-2.05, 2.05]) {
    for (const dz of [-1.65, 1.65]) {
      opcW4Atlas.push(makeReliefCyl(0.11, 0.13, 2.80, 6, 'agedIronwood', tkcX + dx, tkcY + 1.62, tkcZ + dz));
    }
  }
  for (const dz of [-1.4, 1.4]) {
    opcW4Atlas.push(
      makeReliefBox(0.42, 1.05, 0.42, 'monolithicStoneDrum', tkcX + 3.4, tkcY + 0.52, tkcZ + dz),
      makeReliefBox(0.56, 0.16, 0.56, 'ngoiMuiHaiMossy', tkcX + 3.4, tkcY + 1.12, tkcZ + dz),
      makeReliefCyl(0.03, 0.03, 0.32, 5, 'agedIronwood', tkcX + 2.1, tkcY + 2.72, tkcZ + dz)
    );
    opcW4Glow.push(new THREE.BoxGeometry(0.16, 0.22, 0.16).translate(tkcX + 2.1, tkcY + 2.52, tkcZ + dz));
  }
  opcW4Gold.push(new THREE.BoxGeometry(0.45, 0.08, 0.32).translate(tkcX + 0.35, tkcY + 1.30, tkcZ));
  opcW4Bronze.push(new THREE.CylinderGeometry(0.18, 0.14, 0.36, 6).translate(tkcX + 3.85, tkcY + 0.36, tkcZ));

  // 805-808, 818, 822, 827, 833, 836-837, 841, 844, 847. Nhà Trai Đường South Vegetarian Hall (-48.0, 56.5) & South Garden Expansion
  const tdX = -48.0;
  const tdZ = 56.5;
  const tdY = Math.max(ctx.getHeight(tdX, tdZ), ctx.getHeight(tdX - 3.6, tdZ - 2.2), ctx.getHeight(tdX + 3.6, tdZ + 2.2));
  opcW4Atlas.push(
    makeReliefBox(7.8, 2.2, 4.8, 'monolithicStoneDrum', tdX, tdY - 0.72, tdZ),
    makeReliefBox(7.2, 2.55, 0.24, 'weatheredLimeStucco', tdX, tdY + 1.66, tdZ + 2.05),
    makeReliefBox(8.6, 0.38, 5.6, 'ngoiMuiHaiMossy', tdX, tdY + 3.04, tdZ),
    makeReliefBox(5.4, 0.42, 3.0, 'ngoiMuiHaiMossy', tdX, tdY + 3.44, tdZ),
    makeReliefBox(2.2, 0.78, 0.85, 'agedIronwood', tdX - 1.6, tdY + 0.76, tdZ - 0.2),
    makeReliefBox(2.2, 0.78, 0.85, 'agedIronwood', tdX + 1.6, tdY + 0.76, tdZ - 0.2),
    makeReliefBox(2.0, 0.42, 0.36, 'agedIronwood', tdX - 1.6, tdY + 0.58, tdZ - 1.0),
    makeReliefBox(2.0, 0.42, 0.36, 'agedIronwood', tdX + 1.6, tdY + 0.58, tdZ - 1.0),
    makeReliefBox(2.4, 1.65, 0.45, 'agedIronwood', tdX, tdY + 1.20, tdZ + 1.65),
    // 808, 818, 822, 833, 844, 847. Bình Phong, cistern, herb beds, votive burner, drainage runnel & donation stand
    makeReliefBox(2.8, 1.55, 0.36, 'monolithicStoneDrum', tdX, tdY + 0.78, tdZ - 3.6),
    makeReliefBox(3.0, 0.22, 0.55, 'ngoiMuiHaiMossy', tdX, tdY + 1.64, tdZ - 3.6),
    makeReliefBox(2.2, 1.25, 1.85, 'weatheredLimeStucco', -55.5, ctx.getHeight(-55.5, 56.5) + 0.62, 56.5),
    makeReliefBox(2.4, 0.38, 1.65, 'batTrangFloor', -41.5, ctx.getHeight(-41.5, 55.2) + 0.19, 55.2),
    makeReliefBox(2.4, 0.38, 1.65, 'batTrangFloor', -41.5, ctx.getHeight(-41.5, 57.8) + 0.19, 57.8),
    makeReliefBox(1.05, 1.45, 1.05, 'weatheredLimeStucco', -38.5, ctx.getHeight(-38.5, 56.5) + 0.72, 56.5),
    makeReliefBox(1.28, 0.24, 1.28, 'ngoiMuiHaiMossy', -38.5, ctx.getHeight(-38.5, 56.5) + 1.54, 56.5),
    makeReliefBox(14.0, 0.08, 0.36, 'monolithicStoneDrum', tdX, ctx.getHeight(tdX, 53.2) + 0.04, 53.2),
    makeReliefBox(1.05, 0.82, 0.55, 'agedIronwood', tdX + 3.2, sgY + 0.41, 52.2)
  );
  for (const dx of [-3.3, -1.1, 1.1, 3.3]) {
    for (const dz of [-1.95, 1.95]) {
      opcW4Atlas.push(makeReliefCyl(0.11, 0.13, 2.80, 6, 'agedIronwood', tdX + dx, tdY + 1.62, tdZ + dz));
    }
  }
  for (const lx of [-2.2, 0, 2.2]) {
    opcW4Atlas.push(makeReliefCyl(0.03, 0.03, 0.30, 5, 'agedIronwood', tdX + lx, tdY + 2.72, tdZ - 2.0));
    opcW4Glow.push(new THREE.BoxGeometry(0.16, 0.22, 0.16).translate(tdX + lx, tdY + 2.52, tdZ - 2.0));
  }
  // 827, 829, 836, 841. South garden tea table, bollards, guardian pedestals & flagpoles
  const sTeaY = ctx.getHeight(-56.0, 52.5);
  opcW4Atlas.push(
    makeReliefCyl(0.55, 0.34, 0.65, 6, 'monolithicStoneDrum', -56.0, sTeaY + 0.32, 52.5),
    makeReliefCyl(0.22, 0.22, 0.38, 5, 'monolithicStoneDrum', -57.0, sTeaY + 0.19, 52.5),
    makeReliefCyl(0.22, 0.22, 0.38, 5, 'monolithicStoneDrum', -55.0, sTeaY + 0.19, 52.5)
  );
  for (const bx of [-58.0, -51.5, -44.5, -38.0]) {
    opcW4Atlas.push(makeReliefCyl(0.14, 0.18, 0.72, 6, 'monolithicStoneDrum', bx, ctx.getHeight(bx, 59.5) + 0.36, 59.5));
  }
  for (const side of [-1, 1]) {
    opcW4Atlas.push(
      makeReliefBox(0.58, 0.62, 0.58, 'monolithicStoneDrum', tdX + side * 2.4, sgY + 0.31, 52.2),
      makeReliefCyl(0.04, 0.05, 3.6, 5, 'agedIronwood', tdX + side * 6.5, sgY + 1.72, 52.5)
    );
    opcW4Gold.push(new THREE.BoxGeometry(0.05, 1.15, 0.52).translate(tdX + side * 6.5, sgY + 2.95, 52.85));
  }

  // 809-813, 819-821, 823-824, 834-835, 840, 843, 845, 849-850. East Outer Pilgrim Rest Courtyard (-20.5, 22.0) & Quán Trà Sen East Props
  const epY = ctx.getHeight(-20.5, cz);
  opcW4Atlas.push(
    makeReliefBox(5.2, 0.16, 12.0, 'batTrangFloor', -20.5, epY + 0.08, cz),
    makeReliefCyl(0.95, 0.72, 0.65, 6, 'monolithicStoneDrum', -20.5, epY + 0.40, cz),
    makeReliefCyl(0.36, 0.28, 0.68, 6, 'monolithicStoneDrum', -22.2, epY + 0.42, cz),
    // 819-821, 823-824, 834-835, 840, 843, 845, 850. Tam Quan lintel, Lầu Chuông striker, lotus-seed trays, jars, signpost, vendor table, hat rack, archive showcase, flowerbed & bench
    makeReliefBox(0.18, 0.26, 2.4, 'tamBaoGoldLacquer', tqX + 0.45, ePlzY + 3.25, cz),
    makeReliefBox(0.12, 1.65, 0.12, 'agedIronwood', -35.8, dhY + 0.82, 44.6),
    makeReliefBox(0.12, 1.65, 0.12, 'agedIronwood', -35.8, dhY + 0.82, 45.8),
    makeReliefCyl(0.24, 0.28, 0.56, 6, 'hoaChanhGreenTile', teaX + 2.6, teaY + 0.28, teaZ - 1.6),
    makeReliefCyl(0.24, 0.28, 0.56, 6, 'hoaChanhGreenTile', teaX + 2.6, teaY + 0.28, teaZ + 1.6),
    makeReliefBox(0.12, 2.05, 0.12, 'agedIronwood', -22.5, epY + 1.02, 26.5),
    makeReliefBox(0.88, 0.24, 0.08, 'tamBaoGoldLacquer', -22.1, epY + 1.85, 26.5),
    makeReliefBox(1.25, 0.68, 0.62, 'agedIronwood', -22.5, epY + 0.34, 18.2),
    makeReliefBox(0.14, 1.55, 1.35, 'agedIronwood', hldX + 1.45, hldY + 0.78, hldZ),
    makeReliefBox(1.45, 1.55, 0.48, 'agedIronwood', -21.0, ctx.getHeight(-21.0, 15.5) + 0.78, 15.5),
    makeReliefBox(2.6, 0.36, 1.35, 'batTrangFloor', -19.5, ctx.getHeight(-19.5, 29.5) + 0.18, 29.5),
    makeReliefBox(1.85, 0.44, 0.52, 'agedIronwood', pergX, pergY + 0.22, teaZ),
    makeReliefBox(0.88, 1.45, 0.22, 'monolithicStoneDrum', -28.5, ctx.getHeight(-28.5, 5.5) + 0.72, 5.5)
  );
  opcW4Bronze.push(
    new THREE.CylinderGeometry(0.06, 0.06, 1.25, 5).rotateX(Math.PI * 0.5).translate(-35.8, dhY + 1.35, 45.2),
    new THREE.CylinderGeometry(0.03, 0.03, 0.42, 5).translate(teaX + 2.1, teaY + 2.45, teaZ)
  );
  for (const lz of [16.5, 19.5, 24.5, 27.5]) {
    const ly = ctx.getHeight(-18.5, lz);
    opcW4Atlas.push(
      makeReliefBox(0.42, 1.08, 0.42, 'monolithicStoneDrum', -18.5, ly + 0.54, lz),
      makeReliefBox(0.56, 0.16, 0.56, 'ngoiMuiHaiMossy', -18.5, ly + 1.16, lz),
      makeReliefBox(0.52, 0.42, 1.65, 'monolithicStoneDrum', -20.5, epY + 0.21, lz)
    );
  }
  for (let tr = 0; tr < 3; tr++) {
    const trY = ctx.getHeight(-21.5 + tr * 1.05, 39.2);
    opcW4Atlas.push(makeReliefCyl(0.38, 0.36, 0.10, 6, 'agedIronwood', -21.5 + tr * 1.05, trY + 0.42, 39.2));
  }

  // 814-817, 828, 830-832, 838, 846, 848. Prayer-Wheel Gallery (-74.5, 24.0), West stelae, Bodhi alcove, bonsai terrace, hoa chanh wall & North basin walk
  const pwY = ctx.getHeight(-74.5, 24.0);
  opcW4Atlas.push(
    makeReliefBox(1.45, 0.24, 5.2, 'monolithicStoneDrum', -74.5, pwY + 0.12, 24.0),
    makeReliefBox(1.85, 0.28, 5.6, 'ngoiMuiHaiMossy', -74.5, pwY + 2.38, 24.0),
    makeReliefBox(0.12, 2.45, 0.12, 'agedIronwood', -74.5, pwY + 1.15, 21.8),
    makeReliefBox(0.12, 2.45, 0.12, 'agedIronwood', -74.5, pwY + 1.15, 26.2),
    // 816-817, 828, 838. Bodhi meditation alcove, bonsai terrace, West hoa chanh wall & 1954 North stele
    makeReliefBox(1.65, 0.42, 0.58, 'monolithicStoneDrum', -63.0, ctx.getHeight(-63.0, 2.5) + 0.21, 2.5),
    makeReliefBox(2.2, 0.24, 1.35, 'ngoiMuiHaiMossy', -63.0, ctx.getHeight(-63.0, 2.5) + 2.25, 2.5),
    makeReliefBox(0.12, 2.25, 0.12, 'agedIronwood', -63.8, ctx.getHeight(-63.0, 2.5) + 1.08, 2.5),
    makeReliefBox(0.12, 2.25, 0.12, 'agedIronwood', -62.2, ctx.getHeight(-63.0, 2.5) + 1.08, 2.5),
    makeReliefBox(1.45, 0.42, 3.6, 'monolithicStoneDrum', -71.5, ctx.getHeight(-71.5, 34.5) + 0.21, 34.5),
    makeReliefBox(0.28, 1.15, 14.0, 'hoaChanhGreenTile', -77.8, ctx.getHeight(-77.8, 35.0) + 0.58, 35.0),
    makeReliefBox(0.44, 0.18, 14.2, 'ngoiMuiHaiMossy', -77.8, ctx.getHeight(-77.8, 35.0) + 1.24, 35.0),
    makeReliefBox(0.92, 1.48, 0.22, 'monolithicStoneDrum', -36.0, ctx.getHeight(-36.0, 3.5) + 0.74, 3.5)
  );
  for (let pwi = 0; pwi < 6; pwi++) {
    opcW4Gold.push(new THREE.CylinderGeometry(0.16, 0.16, 0.44, 6).translate(-74.5, pwY + 1.15, 22.2 + pwi * 0.72));
  }
  for (const sz of [15.5, 17.5, 19.5]) {
    const sy = ctx.getHeight(-73.0, sz);
    opcW4Atlas.push(makeReliefBox(0.22, 1.25, 0.72, 'monolithicStoneDrum', -73.0, sy + 0.62, sz));
  }
  for (const lz of [25.0, 29.0, 33.0]) {
    const ly = ctx.getHeight(-71.5, lz);
    opcW4Atlas.push(makeReliefCyl(0.12, 0.16, 0.82, 5, 'hoaChanhGreenTile', -71.5, ly + 0.41, lz));
    opcW4Glow.push(new THREE.BoxGeometry(0.14, 0.16, 0.14).translate(-71.5, ly + 0.88, lz));
  }
  for (const side of [-1, 1]) {
    const nbY = ctx.getHeight(cx + side * 8.0, 3.2);
    opcW4Atlas.push(
      makeReliefBox(0.58, 0.38, 0.58, 'monolithicStoneDrum', cx + side * 8.0, nbY + 0.19, 3.2),
      makeReliefCyl(0.24, 0.18, 0.34, 6, 'hoaChanhGreenTile', cx + side * 8.0, nbY + 0.54, 3.2),
      makeReliefBox(1.65, 0.42, 0.48, 'monolithicStoneDrum', cx + side * 4.0, ctx.getHeight(cx + side * 4.0, 3.2) + 0.21, 3.2),
      makeReliefBox(0.42, 1.05, 0.42, 'monolithicStoneDrum', cx + side * 14.5, ctx.getHeight(cx + side * 14.5, 3.5) + 0.52, 3.5),
      makeReliefBox(0.56, 0.16, 0.56, 'ngoiMuiHaiMossy', cx + side * 14.5, ctx.getHeight(cx + side * 14.5, 3.5) + 1.12, 3.5),
      makeReliefCyl(0.32, 0.24, 0.46, 6, 'hoaChanhGreenTile', cx + side * 16.5, ctx.getHeight(cx + side * 16.5, 3.5) + 0.23, 3.5)
    );
  }

  const opcW4AtlasMesh = createMergedMesh('OnePillarWave4AtlasMesh', opcW4Atlas, pack.hanoiIconsMasterAtlasMat, false, true);
  if (opcW4AtlasMesh) group.add(opcW4AtlasMesh);
  const opcW4GoldMesh = createMergedMesh('OnePillarWave4GoldMesh', opcW4Gold, ctx.materials.gold, false, false);
  if (opcW4GoldMesh) group.add(opcW4GoldMesh);
  const opcW4BronzeMesh = createMergedMesh('OnePillarWave4BronzeMesh', opcW4Bronze, ctx.materials.bronze, false, true);
  if (opcW4BronzeMesh) group.add(opcW4BronzeMesh);
  const opcW4GlowMesh = createMergedMesh('OnePillarWave4GlowMesh', opcW4Glow, glowMat, false, false);
  if (opcW4GlowMesh) group.add(opcW4GlowMesh);

  // --------------------------------------------------------------------------
  // 10D. CHÙA MỘT CỘT & DIÊN HỰU WAVE 5 OUTER HERITAGE PRECINCTS (Items 1201..1250)
  // Low-poly batched meshes (castShadow = false, 0 new materials, columns embedded -0.15m)
  // --------------------------------------------------------------------------
  const opcW5Atlas: THREE.BufferGeometry[] = [];
  const opcW5Gold: THREE.BufferGeometry[] = [];
  const opcW5Bronze: THREE.BufferGeometry[] = [];
  const opcW5Glow: THREE.BufferGeometry[] = [];

  // 1201-1210, 1241, 1243, 1245-1248. North Lotus-Viewing Pavilion (-48.0, -3.5) & North Promenade
  const nlX = -48.0;
  const nlZ = -3.5;
  const nlY = Math.max(ctx.getHeight(nlX, nlZ), ctx.getHeight(nlX - 2.2, nlZ - 2.2), ctx.getHeight(nlX + 2.2, nlZ + 2.2));
  opcW5Atlas.push(
    makeReliefBox(4.8, 2.2, 4.8, 'monolithicStoneDrum', nlX, nlY - 0.72, nlZ),
    makeReliefBox(5.6, 0.36, 5.6, 'ngoiMuiHaiMossy', nlX, nlY + 3.04, nlZ),
    makeReliefBox(3.2, 0.42, 3.2, 'ngoiMuiHaiMossy', nlX, nlY + 3.42, nlZ),
    makeReliefCyl(0.55, 0.36, 0.64, 6, 'monolithicStoneDrum', nlX, nlY + 0.70, nlZ),
    makeReliefCyl(0.22, 0.22, 0.38, 5, 'monolithicStoneDrum', nlX - 1.0, nlY + 0.56, nlZ),
    makeReliefCyl(0.22, 0.22, 0.38, 5, 'monolithicStoneDrum', nlX + 1.0, nlY + 0.56, nlZ),
    makeReliefBox(2.4, 0.28, 1.15, 'monolithicStoneDrum', nlX, nlY + 0.14, nlZ + 2.85),
    makeReliefBox(3.0, 1.55, 0.36, 'monolithicStoneDrum', nlX, ctx.getHeight(nlX, -8.0) + 0.78, -8.0),
    makeReliefBox(3.2, 0.22, 0.54, 'ngoiMuiHaiMossy', nlX, ctx.getHeight(nlX, -8.0) + 1.64, -8.0),
    makeReliefBox(0.92, 1.48, 0.22, 'monolithicStoneDrum', -59.5, ctx.getHeight(-59.5, -2.5) + 0.74, -2.5),
    makeReliefBox(0.12, 2.05, 0.12, 'agedIronwood', -34.5, ctx.getHeight(-34.5, -2.5) + 1.02, -2.5),
    makeReliefBox(0.88, 0.24, 0.08, 'tamBaoGoldLacquer', -34.1, ctx.getHeight(-34.5, -2.5) + 1.85, -2.5),
    makeReliefCyl(0.52, 0.32, 0.64, 6, 'monolithicStoneDrum', -66.5, ctx.getHeight(-66.5, 2.5) + 0.32, 2.5),
    makeReliefBox(16.0, 1.05, 0.28, 'hoaChanhGreenTile', nlX, ctx.getHeight(nlX, -10.0) + 0.52, -10.0),
    makeReliefBox(16.2, 0.18, 0.44, 'ngoiMuiHaiMossy', nlX, ctx.getHeight(nlX, -10.0) + 1.12, -10.0)
  );
  for (const dx of [-1.75, 1.75]) {
    for (const dz of [-1.75, 1.75]) {
      opcW5Atlas.push(makeReliefCyl(0.11, 0.13, 2.80, 6, 'agedIronwood', nlX + dx, nlY + 1.62, nlZ + dz));
    }
  }
  for (const side of [-1, 1]) {
    opcW5Atlas.push(
      makeReliefCyl(0.03, 0.03, 0.30, 5, 'agedIronwood', nlX + side * 1.4, nlY + 2.72, nlZ + 1.8),
      makeReliefCyl(0.04, 0.05, 3.6, 5, 'agedIronwood', nlX + side * 4.8, ctx.getHeight(nlX + side * 4.8, -7.5) + 1.72, -7.5),
      makeReliefBox(2.4, 0.36, 1.35, 'batTrangFloor', nlX + side * 9.5, ctx.getHeight(nlX + side * 9.5, -5.5) + 0.18, -5.5),
      makeReliefCyl(0.30, 0.22, 0.42, 6, 'hoaChanhGreenTile', nlX + side * 2.2, ctx.getHeight(nlX + side * 2.2, -8.0) + 0.21, -8.0)
    );
    opcW5Glow.push(new THREE.BoxGeometry(0.16, 0.22, 0.16).translate(nlX + side * 1.4, nlY + 2.52, nlZ + 1.8));
    opcW5Gold.push(new THREE.BoxGeometry(0.05, 1.15, 0.52).translate(nlX + side * 4.8, ctx.getHeight(nlX + side * 4.8, -7.5) + 2.95, -7.15));
    opcW5Bronze.push(new THREE.CylinderGeometry(0.03, 0.03, 0.36, 5).translate(nlX + side * 2.1, nlY + 2.68, nlZ - 2.1));
  }
  for (const nx of [-58.0, -52.5, -43.5, -38.0]) {
    const ny = ctx.getHeight(nx, -3.5);
    opcW5Atlas.push(
      makeReliefBox(0.42, 1.02, 0.42, 'monolithicStoneDrum', nx, ny + 0.51, -3.5),
      makeReliefBox(0.56, 0.16, 0.56, 'ngoiMuiHaiMossy', nx, ny + 1.09, -3.5),
      makeReliefBox(1.65, 0.42, 0.48, 'monolithicStoneDrum', nx, ctx.getHeight(nx, -1.2) + 0.21, -1.2)
    );
  }
  for (const bx of [-66.0, -62.0, -58.0]) {
    const by = ctx.getHeight(bx, 0.5);
    opcW5Atlas.push(makeReliefCyl(0.12, 0.16, 0.78, 5, 'monolithicStoneDrum', bx, by + 0.39, 0.5));
    opcW5Glow.push(new THREE.BoxGeometry(0.14, 0.16, 0.14).translate(bx, by + 0.84, 0.5));
  }

  // 1211-1220. West Monastic Reception Pavilion (-74.5, 48.5), Stupa (-68.5, 51.5), Incense Alcove & West Gate
  const wkX = -74.5;
  const wkZ = 48.5;
  const wkY = Math.max(ctx.getHeight(wkX, wkZ), ctx.getHeight(wkX - 2.4, wkZ - 2.0), ctx.getHeight(wkX + 2.4, wkZ + 2.0));
  opcW5Atlas.push(
    makeReliefBox(5.2, 2.4, 4.4, 'monolithicStoneDrum', wkX, wkY - 0.82, wkZ),
    makeReliefBox(4.4, 2.55, 0.24, 'weatheredLimeStucco', wkX - 2.15, wkY + 1.66, wkZ, Math.PI * 0.5),
    makeReliefBox(5.8, 0.36, 5.0, 'ngoiMuiHaiMossy', wkX, wkY + 3.04, wkZ),
    makeReliefBox(3.4, 0.40, 2.8, 'ngoiMuiHaiMossy', wkX, wkY + 3.40, wkZ),
    makeReliefBox(1.45, 0.72, 0.85, 'agedIronwood', wkX, wkY + 0.74, wkZ),
    makeReliefBox(1.25, 0.42, 0.38, 'agedIronwood', wkX, wkY + 0.58, wkZ - 1.0),
    // 1214. 3-tier Stone Stupa (-68.5, 51.5)
    makeReliefBox(1.45, 0.52, 1.45, 'monolithicStoneDrum', -68.5, ctx.getHeight(-68.5, 51.5) + 0.26, 51.5),
    makeReliefBox(1.05, 0.82, 1.05, 'monolithicStoneDrum', -68.5, ctx.getHeight(-68.5, 51.5) + 0.92, 51.5),
    makeReliefBox(0.68, 0.75, 0.68, 'monolithicStoneDrum', -68.5, ctx.getHeight(-68.5, 51.5) + 1.68, 51.5),
    // 1215-1218, 1220. Incense alcove, calligraphy desk, West gate, jars & bonsai terrace
    makeReliefBox(1.45, 1.55, 1.25, 'monolithicStoneDrum', -74.5, ctx.getHeight(-74.5, 54.5) + 0.78, 54.5),
    makeReliefBox(1.85, 0.26, 1.65, 'ngoiMuiHaiMossy', -74.5, ctx.getHeight(-74.5, 54.5) + 1.66, 54.5),
    makeReliefBox(1.15, 0.74, 0.58, 'agedIronwood', -70.5, ctx.getHeight(-70.5, 46.5) + 0.37, 46.5),
    makeReliefBox(0.45, 2.45, 0.45, 'weatheredLimeStucco', -77.8, ctx.getHeight(-77.8, 46.5) + 1.22, 45.4),
    makeReliefBox(0.45, 2.45, 0.45, 'weatheredLimeStucco', -77.8, ctx.getHeight(-77.8, 46.5) + 1.22, 47.6),
    makeReliefBox(0.95, 0.32, 3.0, 'ngoiMuiHaiMossy', -77.8, ctx.getHeight(-77.8, 46.5) + 2.58, 46.5),
    makeReliefCyl(0.24, 0.28, 0.56, 6, 'hoaChanhGreenTile', wkX + 2.4, wkY + 0.28, wkZ - 1.8),
    makeReliefCyl(0.24, 0.28, 0.56, 6, 'hoaChanhGreenTile', wkX + 2.4, wkY + 0.28, wkZ + 1.8),
    makeReliefBox(1.35, 0.42, 1.35, 'monolithicStoneDrum', -68.5, ctx.getHeight(-68.5, 48.0) + 0.21, 48.0)
  );
  for (const dx of [-2.05, 2.05]) {
    for (const dz of [-1.65, 1.65]) {
      opcW5Atlas.push(makeReliefCyl(0.11, 0.13, 2.80, 6, 'agedIronwood', wkX + dx, wkY + 1.62, wkZ + dz));
    }
  }
  for (const dz of [-1.4, 1.4]) {
    opcW5Glow.push(new THREE.BoxGeometry(0.16, 0.22, 0.16).translate(wkX + 2.1, wkY + 2.52, wkZ + dz));
  }
  opcW5Bronze.push(new THREE.CylinderGeometry(0.18, 0.14, 0.36, 6).translate(-74.5, ctx.getHeight(-74.5, 54.5) + 0.92, 53.5));
  for (const wz of [42.5, 46.5, 50.5]) {
    const wy = ctx.getHeight(-71.5, wz);
    opcW5Atlas.push(
      makeReliefBox(0.40, 0.98, 0.40, 'monolithicStoneDrum', -71.5, wy + 0.49, wz),
      makeReliefBox(0.54, 0.16, 0.54, 'ngoiMuiHaiMossy', -71.5, wy + 1.06, wz)
    );
  }

  // 1221-1230. South Zen Garden Arbor (-61.5, 58.5), Rockery (-35.5, 58.5), South Gate (-48.0, 62.5) & Path Props
  const zaX = -61.5;
  const zaZ = 58.5;
  const zaY = Math.max(ctx.getHeight(zaX, zaZ), ctx.getHeight(zaX - 1.6, zaZ - 1.6), ctx.getHeight(zaX + 1.6, zaZ + 1.6));
  opcW5Atlas.push(
    makeReliefBox(3.4, 2.2, 3.4, 'monolithicStoneDrum', zaX, zaY - 0.72, zaZ),
    makeReliefBox(4.0, 0.34, 4.0, 'ngoiMuiHaiMossy', zaX, zaY + 2.74, zaZ),
    makeReliefBox(1.65, 0.42, 0.52, 'monolithicStoneDrum', zaX, zaY + 0.58, zaZ),
    // 1222-1223, 1225, 1229-1230. SE Rockery, South triple gate, trellis, flower stand & drainage runnel
    makeReliefCyl(1.45, 1.62, 0.52, 6, 'monolithicStoneDrum', -35.5, ctx.getHeight(-35.5, 58.5) + 0.26, 58.5),
    makeReliefBox(0.85, 1.15, 0.75, 'monolithicStoneDrum', -35.5, ctx.getHeight(-35.5, 58.5) + 0.92, 58.5),
    makeReliefBox(0.42, 2.85, 0.42, 'agedIronwood', -49.6, ctx.getHeight(-48.0, 62.5) + 1.35, 62.5),
    makeReliefBox(0.42, 2.85, 0.42, 'agedIronwood', -46.4, ctx.getHeight(-48.0, 62.5) + 1.35, 62.5),
    makeReliefBox(4.4, 0.36, 1.45, 'ngoiMuiHaiMossy', -48.0, ctx.getHeight(-48.0, 62.5) + 2.88, 62.5),
    makeReliefBox(2.6, 0.14, 1.45, 'agedIronwood', -41.5, ctx.getHeight(-41.5, 60.5) + 2.25, 60.5),
    makeReliefBox(0.10, 2.25, 0.10, 'agedIronwood', -42.6, ctx.getHeight(-41.5, 60.5) + 1.08, 60.5),
    makeReliefBox(0.10, 2.25, 0.10, 'agedIronwood', -40.4, ctx.getHeight(-41.5, 60.5) + 1.08, 60.5),
    makeReliefBox(1.85, 0.58, 0.85, 'batTrangFloor', -35.5, ctx.getHeight(-35.5, 54.5) + 0.29, 54.5),
    makeReliefBox(22.0, 0.08, 0.32, 'monolithicStoneDrum', -48.0, ctx.getHeight(-48.0, 64.2) + 0.04, 64.2)
  );
  for (const dx of [-1.25, 1.25]) {
    for (const dz of [-1.25, 1.25]) {
      opcW5Atlas.push(makeReliefCyl(0.09, 0.11, 2.50, 6, 'agedIronwood', zaX + dx, zaY + 1.48, zaZ + dz));
    }
  }
  opcW5Bronze.push(new THREE.CylinderGeometry(0.24, 0.18, 0.48, 6).translate(-48.0, ctx.getHeight(-48.0, 60.5) + 0.24, 60.5));
  for (const side of [-1, 1]) {
    const sy = ctx.getHeight(-48.0 + side * 3.2, 62.5);
    opcW5Atlas.push(
      makeReliefBox(0.42, 1.02, 0.42, 'monolithicStoneDrum', -48.0 + side * 3.2, sy + 0.51, 62.5),
      makeReliefBox(0.56, 0.16, 0.56, 'ngoiMuiHaiMossy', -48.0 + side * 3.2, sy + 1.09, 62.5)
    );
  }
  for (let i = 0; i < 6; i++) {
    const bx = -60.0 + i * 4.8;
    opcW5Atlas.push(makeReliefCyl(0.14, 0.18, 0.68, 5, 'monolithicStoneDrum', bx, ctx.getHeight(bx, 63.5) + 0.34, 63.5));
  }
  for (const sx of [-55.5, -48.0, -40.5]) {
    opcW5Atlas.push(makeReliefBox(1.65, 0.42, 0.48, 'monolithicStoneDrum', sx, ctx.getHeight(sx, 61.2) + 0.21, 61.2));
  }

  // 1231-1240, 1242, 1244, 1249-1250. East Exhibition Pavilion (-15.5, 22.0), Stalls, Rose Beds & East Heritage Lane
  const exX = -15.5;
  const exZ = cz;
  const exY = Math.max(ctx.getHeight(exX, exZ), ctx.getHeight(exX - 2.2, exZ - 2.4), ctx.getHeight(exX + 2.2, exZ + 2.4));
  opcW5Atlas.push(
    makeReliefBox(4.8, 2.2, 5.4, 'monolithicStoneDrum', exX, exY - 0.72, exZ),
    makeReliefBox(5.4, 0.36, 6.0, 'ngoiMuiHaiMossy', exX, exY + 3.04, exZ),
    makeReliefBox(3.2, 0.40, 3.6, 'ngoiMuiHaiMossy', exX, exY + 3.40, exZ),
    makeReliefBox(1.35, 1.15, 1.85, 'agedIronwood', exX, exY + 0.94, exZ),
    makeReliefBox(1.15, 0.82, 0.58, 'agedIronwood', -17.8, ctx.getHeight(-17.8, exZ) + 0.41, exZ),
    makeReliefBox(0.95, 1.15, 0.22, 'monolithicStoneDrum', -17.8, ctx.getHeight(-17.8, 18.5) + 0.58, 18.5),
    makeReliefBox(1.25, 1.55, 0.65, 'agedIronwood', -21.5, ctx.getHeight(-21.5, 34.5) + 0.78, 34.5),
    makeReliefBox(1.45, 0.22, 0.85, 'ngoiMuiHaiMossy', -21.5, ctx.getHeight(-21.5, 34.5) + 1.62, 34.5),
    makeReliefBox(0.10, 1.85, 1.45, 'agedIronwood', -20.5, ctx.getHeight(-20.5, 39.2) + 0.92, 39.2),
    makeReliefBox(0.88, 1.55, 0.26, 'monolithicStoneDrum', -13.5, ctx.getHeight(-13.5, exZ) + 0.78, exZ)
  );
  opcW5Gold.push(
    new THREE.BoxGeometry(0.68, 0.52, 0.68).translate(exX, exY + 1.72, exZ),
    new THREE.BoxGeometry(0.58, 0.75, 0.30).translate(-13.5, ctx.getHeight(-13.5, exZ) + 1.05, exZ)
  );
  for (const dx of [-1.85, 1.85]) {
    for (const dz of [-2.15, 2.15]) {
      opcW5Atlas.push(makeReliefCyl(0.11, 0.13, 2.80, 6, 'agedIronwood', exX + dx, exY + 1.62, exZ + dz));
    }
  }
  for (const lz of [exZ - 1.8, exZ, exZ + 1.8]) {
    opcW5Glow.push(new THREE.BoxGeometry(0.16, 0.22, 0.16).translate(exX - 1.9, exY + 2.52, lz));
  }
  for (const sz of [16.0, 28.0]) {
    const sy = ctx.getHeight(-15.5, sz);
    for (const dx of [-0.95, 0.95]) {
      for (const dz of [-0.75, 0.75]) {
        opcW5Atlas.push(makeReliefBox(0.10, 2.20, 0.10, 'agedIronwood', -15.5 + dx, sy + 1.02, sz + dz));
      }
    }
    opcW5Atlas.push(
      makeReliefBox(2.3, 0.20, 1.9, 'tamBaoGoldLacquer', -15.5, sy + 2.18, sz),
      makeReliefBox(1.55, 0.62, 0.62, 'agedIronwood', -15.5, sy + 0.31, sz)
    );
  }
  for (const ez of [14.0, 19.5, 24.5, 30.0]) {
    const ey = ctx.getHeight(-13.5, ez);
    opcW5Atlas.push(
      makeReliefCyl(0.06, 0.08, 2.65, 5, 'agedIronwood', -13.5, ey + 1.28, ez),
      makeReliefCyl(0.14, 0.18, 0.68, 5, 'monolithicStoneDrum', -12.5, ctx.getHeight(-12.5, ez) + 0.34, ez)
    );
    opcW5Glow.push(new THREE.BoxGeometry(0.18, 0.22, 0.18).translate(-13.5, ey + 2.68, ez));
  }
  for (const rz of [12.5, 31.5, 34.5]) {
    opcW5Atlas.push(makeReliefBox(2.2, 0.36, 1.25, 'batTrangFloor', -15.5, ctx.getHeight(-15.5, rz) + 0.18, rz));
  }
  for (const bz of [17.5, 22.0, 26.5]) {
    opcW5Atlas.push(makeReliefBox(0.52, 0.42, 1.65, 'monolithicStoneDrum', -14.2, ctx.getHeight(-14.2, bz) + 0.21, bz));
  }
  for (const side of [-1, 1]) {
    opcW5Atlas.push(
      makeReliefBox(0.58, 0.38, 0.58, 'monolithicStoneDrum', -17.8, ctx.getHeight(-17.8, exZ + side * 2.4) + 0.19, exZ + side * 2.4),
      makeReliefCyl(0.24, 0.18, 0.34, 6, 'hoaChanhGreenTile', -17.8, ctx.getHeight(-17.8, exZ + side * 2.4) + 0.54, exZ + side * 2.4)
    );
  }

  const opcW5AtlasMesh = createMergedMesh('OnePillarWave5AtlasMesh', opcW5Atlas, pack.hanoiIconsMasterAtlasMat, false, true);
  if (opcW5AtlasMesh) group.add(opcW5AtlasMesh);
  const opcW5GoldMesh = createMergedMesh('OnePillarWave5GoldMesh', opcW5Gold, ctx.materials.gold, false, false);
  if (opcW5GoldMesh) group.add(opcW5GoldMesh);
  const opcW5BronzeMesh = createMergedMesh('OnePillarWave5BronzeMesh', opcW5Bronze, ctx.materials.bronze, false, true);
  if (opcW5BronzeMesh) group.add(opcW5BronzeMesh);
  const opcW5GlowMesh = createMergedMesh('OnePillarWave5GlowMesh', opcW5Glow, glowMat, false, false);
  if (opcW5GlowMesh) group.add(opcW5GlowMesh);

  // =================================================================================================
  // WAVE 15 REAL-PHOTO ARCHITECTURAL DETAIL UPGRADE — CHÙA MỘT CỘT (DIÊN HỰU TỰ)
  // Batched low-poly architectural detailing (castShadow = false, 0 new materials)
  // =================================================================================================
  const opcW15Atlas: THREE.BufferGeometry[] = [];
  const opcW15Gold: THREE.BufferGeometry[] = [];

  // 1. Molded octagonal stone capital collar ring anchoring the pillar-to-timber transition
  opcW15Atlas.push(
    makeReliefCyl(0.70, 0.76, 0.10, 8, 'monolithicStoneDrum', cx, VIETNAM_WATER_LEVEL + 3.88, cz)
  );

  // 2. Carved lotus-petal timber bracket tips (đầu kẻ / bộ vì kèo) on all 8 radiating ironwood struts
  for (const [dx, dz] of strutDirs) {
    const az = Math.atan2(dx, dz);
    const norm = Math.hypot(dx, dz) || 1;
    const ux = dx / norm;
    const uz = dz / norm;
    // Outer flared lotus-petal cantilever tip under floor ring beam
    opcW15Atlas.push(
      makeReliefBox(0.20, 0.14, 0.30, 'agedIronwood', cx + ux * 1.66, floorY - 0.24, cz + uz * 1.66, az, -0.28),
      makeReliefBox(0.14, 0.10, 0.18, 'tamBaoGoldLacquer', cx + ux * 1.78, floorY - 0.19, cz + uz * 1.78, az, -0.35),
      // Inner lotus corbel knee-block seated firmly against the upper stone pillar drum
      makeReliefBox(0.18, 0.22, 0.20, 'agedIronwood', cx + ux * 0.70, VIETNAM_WATER_LEVEL + 3.88, cz + uz * 0.70, az, 0.22)
    );
  }
  // 4 stepped corner con sơn eave brackets connecting ironwood corner posts to roof soffit
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const az = Math.atan2(sx, sz);
      opcW15Atlas.push(
        makeReliefBox(0.18, 0.24, 0.42, 'agedIronwood', cx + sx * 1.66, roofBaseY - 0.10, cz + sz * 1.66, az, -0.32),
        makeReliefBox(0.14, 0.16, 0.56, 'agedIronwood', cx + sx * 1.82, roofBaseY - 0.02, cz + sz * 1.82, az, -0.22)
      );
    }
  }

  // 3. Hipped roof mortar ribs (bờ chảy) descending to upturned đao góc corners + ridge dragon scrolls (kìm nóc) + gilded mặt nguyệt pearl
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const hipTop = new THREE.Vector3(cx + sx * 0.36, roofBaseY + 2.52, cz + sz * 0.36);
      const hipBot = new THREE.Vector3(cx + sx * 2.48, roofBaseY + 0.36, cz + sz * 2.48);
      const hipDir = new THREE.Vector3().subVectors(hipBot, hipTop);
      const hipRib = remapRelief(new THREE.BoxGeometry(0.11, hipDir.length(), 0.13), 'monolithicStoneDrum');
      hipRib.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), hipDir.clone().normalize()));
      hipRib.translate((hipTop.x + hipBot.x) * 0.5, (hipTop.y + hipBot.y) * 0.5, (hipTop.z + hipBot.z) * 0.5);
      opcW15Atlas.push(hipRib);
    }
  }
  for (const sz of [-0.42, 0.42]) {
    opcW15Atlas.push(
      makeReliefBox(0.16, 0.26, 0.22, 'monolithicStoneDrum', cx, roofBaseY + 2.74, cz + sz, 0, sz > 0 ? -0.35 : 0.35),
      makeReliefBox(0.12, 0.18, 0.14, 'monolithicStoneDrum', cx, roofBaseY + 2.90, cz + sz * 1.12, 0, sz > 0 ? -0.55 : 0.55)
    );
  }
  const opcMoonPearl = new THREE.CylinderGeometry(0.15, 0.15, 0.05, 8);
  opcMoonPearl.rotateZ(Math.PI * 0.5);
  opcMoonPearl.translate(cx, roofBaseY + 2.94, cz);
  opcW15Gold.push(opcMoonPearl);

  // 4. Stairway entry carved timber arch lintel & gilded lotus frieze spanning top gate jambs
  opcW15Atlas.push(
    makeReliefBox(0.18, 0.20, 1.66, 'agedIronwood', stairEndX + 0.1, floorY + 1.80, cz),
    makeReliefBox(0.24, 0.10, 1.78, 'ngoiMuiHaiMossy', stairEndX + 0.1, floorY + 1.94, cz)
  );
  opcW15Gold.push(
    new THREE.BoxGeometry(0.06, 0.10, 1.38).translate(stairEndX + 0.19, floorY + 1.80, cz)
  );

  const opcW15AtlasMesh = createMergedMesh('OnePillarWave15AtlasMesh', opcW15Atlas, pack.hanoiIconsMasterAtlasMat, false, true);
  if (opcW15AtlasMesh) group.add(opcW15AtlasMesh);
  const opcW15GoldMesh = createMergedMesh('OnePillarWave15GoldMesh', opcW15Gold, ctx.materials.gold, false, false);
  if (opcW15GoldMesh) group.add(opcW15GoldMesh);

  // =================================================================================================
  // WAVE 21 REAL-PHOTO ARCHITECTURAL DETAIL UPGRADE — CHÙA MỘT CỘT POND STEPS & BODHI SHRINE ALTAR
  // Batched low-poly detailing (castShadow = false, 0 new materials, <= +1,200 tris)
  // =================================================================================================
  const opcW21Atlas: THREE.BufferGeometry[] = [];
  const opcW21Gold: THREE.BufferGeometry[] = [];
  const opcW21Bronze: THREE.BufferGeometry[] = [];
  const opcW21Glow: THREE.BufferGeometry[] = [];

  // 1. Two symmetrical 4-step stone pond water-access landings (bậc đá thả hoa đăng) tucked flush against East inner basin wall
  for (const side of [-1, 1]) {
    const landZ = cz + side * 3.6;
    for (let st = 0; st < 4; st++) {
      const sx = cx + halfBasin - 0.58 - st * 0.34;
      const sy = VIETNAM_WATER_LEVEL + 0.36 - st * 0.16;
      const sh = Math.max(0.18, sy - (VIETNAM_WATER_LEVEL - 0.42));
      opcW21Atlas.push(
        makeReliefBox(0.36, sh, 1.56, 'monolithicStoneDrum', sx, sy - sh * 0.5, landZ)
      );
    }
    // Stepped stone cheek curbs & lotus-bud end-posts flanking each water-access landing
    for (const cSide of [-1, 1]) {
      const czEdge = landZ + cSide * 0.86;
      opcW21Atlas.push(
        makeReliefBox(0.72, 0.52, 0.16, 'monolithicStoneDrum', cx + halfBasin - 0.74, VIETNAM_WATER_LEVEL + 0.34, czEdge),
        makeReliefBox(0.68, 0.34, 0.16, 'monolithicStoneDrum', cx + halfBasin - 1.40, VIETNAM_WATER_LEVEL + 0.12, czEdge),
        makeReliefBox(0.24, 0.56, 0.24, 'weatheredLimeStucco', cx + halfBasin - 1.72, VIETNAM_WATER_LEVEL + 0.24, czEdge),
        makeReliefCyl(0.03, 0.09, 0.16, 6, 'monolithicStoneDrum', cx + halfBasin - 1.72, VIETNAM_WATER_LEVEL + 0.60, czEdge)
      );
    }
  }

  // 2. Carved granite step-nosings & mid-flight cheek-wall lotus finials along the 13-step Chùa Một Cột stairway
  for (let i = 0; i < steps; i++) {
    const sx = stairStartX - (i + 0.5) * stepRun;
    const topY = VIETNAM_WATER_LEVEL + 0.32 + (i + 1) * stepRise;
    opcW21Atlas.push(
      makeReliefBox(0.08, 0.05, 1.70, 'monolithicStoneDrum', sx + stepRun * 0.48, topY + 0.01, cz)
    );
  }
  for (const stepIdx of [4, 9]) {
    const sx = stairStartX - (stepIdx + 0.5) * stepRun;
    const topY = VIETNAM_WATER_LEVEL + 0.32 + (stepIdx + 1) * stepRise;
    for (const side of [-1, 1]) {
      opcW21Atlas.push(
        makeReliefCyl(0.03, 0.10, 0.22, 6, 'monolithicStoneDrum', sx, topY + 0.78, cz + side * 0.96)
      );
    }
  }

  // 3. Sacred Bodhi Tree (Cây Bồ Đề) Shrine Altar Upgrades:
  // 3a. Open-front miniature gilded Buddha shrine niche, bronze incense bowl & twin candlesticks atop existing East Bàn Thờ Thiên (-60.0, 8.0)
  opcW21Atlas.push(
    makeReliefBox(0.08, 0.46, 0.44, 'tamBaoGoldLacquer', -60.18, bdY + 1.42, 8.0),
    makeReliefBox(0.36, 0.46, 0.06, 'tamBaoGoldLacquer', -60.02, bdY + 1.42, 7.81),
    makeReliefBox(0.36, 0.46, 0.06, 'tamBaoGoldLacquer', -60.02, bdY + 1.42, 8.19),
    makeReliefBox(0.54, 0.12, 0.56, 'ngoiMuiHaiMossy', -60.02, bdY + 1.70, 8.0)
  );
  const bdMiniBody = new THREE.ConeGeometry(0.09, 0.24, 6);
  bdMiniBody.translate(-60.02, bdY + 1.32, 8.0);
  const bdMiniHead = new THREE.SphereGeometry(0.05, 6, 4);
  bdMiniHead.translate(-60.02, bdY + 1.48, 8.0);
  opcW21Gold.push(bdMiniBody, bdMiniHead);
  opcW21Bronze.push(
    new THREE.CylinderGeometry(0.075, 0.055, 0.12, 6).translate(-59.78, bdY + 1.24, 8.0),
    new THREE.CylinderGeometry(0.022, 0.04, 0.18, 5).translate(-59.78, bdY + 1.27, 7.82),
    new THREE.CylinderGeometry(0.022, 0.04, 0.18, 5).translate(-59.78, bdY + 1.27, 8.18)
  );
  opcW21Glow.push(
    new THREE.BoxGeometry(0.04, 0.06, 0.04).translate(-59.78, bdY + 1.39, 7.82),
    new THREE.BoxGeometry(0.04, 0.06, 0.04).translate(-59.78, bdY + 1.39, 8.18)
  );

  // 3b. Dedicated West Bodhi Tree Shrine Altar (Bàn Thờ Cây Bồ Đề) at (-66.8, 8.0) + 1958 Commemorative Stele at (-66.8, 6.2)
  const bsaX = -66.8;
  const bsaZ = 8.0;
  const bsaY = ctx.getHeight(bsaX, bsaZ);
  opcW21Atlas.push(
    // 2-tier carved stone altar plinth
    makeReliefBox(1.55, 0.24, 2.35, 'monolithicStoneDrum', bsaX, bsaY + 0.12, bsaZ),
    makeReliefBox(1.28, 0.16, 2.08, 'monolithicStoneDrum', bsaX, bsaY + 0.32, bsaZ),
    // Crimson-gold lacquered offering table + carved apron + 4 grounded legs
    makeReliefBox(0.86, 0.12, 1.72, 'tamBaoGoldLacquer', bsaX, bsaY + 1.06, bsaZ),
    makeReliefBox(0.76, 0.20, 1.56, 'tamBaoGoldLacquer', bsaX, bsaY + 0.90, bsaZ),
    makeReliefBox(0.11, 0.64, 0.11, 'agedIronwood', bsaX - 0.34, bsaY + 0.72, bsaZ - 0.74),
    makeReliefBox(0.11, 0.64, 0.11, 'agedIronwood', bsaX + 0.34, bsaY + 0.72, bsaZ - 0.74),
    makeReliefBox(0.11, 0.64, 0.11, 'agedIronwood', bsaX - 0.34, bsaY + 0.72, bsaZ + 0.74),
    makeReliefBox(0.11, 0.64, 0.11, 'agedIronwood', bsaX + 0.34, bsaY + 0.72, bsaZ + 0.74),
    // Twin celadon lotus flower vases flanking the altar
    makeReliefCyl(0.08, 0.10, 0.28, 6, 'hoaChanhGreenTile', bsaX + 0.06, bsaY + 1.26, bsaZ - 0.66),
    makeReliefCyl(0.08, 0.10, 0.28, 6, 'hoaChanhGreenTile', bsaX + 0.06, bsaY + 1.26, bsaZ + 0.66),
    // 1958 Rajendra Prasad Bodhi Tree Commemorative Stone Stele at (-66.8, 6.2)
    makeReliefBox(0.56, 0.24, 0.92, 'monolithicStoneDrum', bsaX, ctx.getHeight(bsaX, 6.2) + 0.12, 6.2),
    makeReliefBox(0.18, 1.24, 0.74, 'monolithicStoneDrum', bsaX, ctx.getHeight(bsaX, 6.2) + 0.86, 6.2),
    makeReliefBox(0.46, 0.16, 0.98, 'ngoiMuiHaiMossy', bsaX, ctx.getHeight(bsaX, 6.2) + 1.54, 6.2),
    makeReliefBox(0.28, 0.12, 0.62, 'ngoiMuiHaiMossy', bsaX, ctx.getHeight(bsaX, 6.2) + 1.66, 6.2)
  );
  // Central bronze lư hương urn + twin dragon-ear handles + twin brass candlesticks with drip-pans & glowing flames
  opcW21Bronze.push(
    new THREE.CylinderGeometry(0.16, 0.12, 0.26, 6).translate(bsaX, bsaY + 1.25, bsaZ),
    new THREE.BoxGeometry(0.06, 0.10, 0.05).translate(bsaX, bsaY + 1.32, bsaZ - 0.18),
    new THREE.BoxGeometry(0.06, 0.10, 0.05).translate(bsaX, bsaY + 1.32, bsaZ + 0.18)
  );
  for (const cSide of [-1, 1]) {
    opcW21Bronze.push(
      new THREE.CylinderGeometry(0.03, 0.06, 0.28, 5).translate(bsaX + 0.12, bsaY + 1.26, bsaZ + cSide * 0.40),
      new THREE.CylinderGeometry(0.075, 0.04, 0.04, 5).translate(bsaX + 0.12, bsaY + 1.40, bsaZ + cSide * 0.40)
    );
    opcW21Glow.push(
      new THREE.BoxGeometry(0.05, 0.08, 0.05).translate(bsaX + 0.12, bsaY + 1.47, bsaZ + cSide * 0.40)
    );
  }
  // Gilded fruit-offering tray (mâm ngũ quả) centered in front of the urn
  opcW21Gold.push(
    new THREE.CylinderGeometry(0.15, 0.08, 0.10, 6).translate(bsaX + 0.24, bsaY + 1.17, bsaZ),
    new THREE.ConeGeometry(0.12, 0.14, 6).translate(bsaX + 0.24, bsaY + 1.29, bsaZ)
  );

  const opcW21AtlasMesh = createMergedMesh('OnePillarWave21AtlasMesh', opcW21Atlas, pack.hanoiIconsMasterAtlasMat, false, true);
  if (opcW21AtlasMesh) group.add(opcW21AtlasMesh);
  const opcW21GoldMesh = createMergedMesh('OnePillarWave21GoldMesh', opcW21Gold, ctx.materials.gold, false, false);
  if (opcW21GoldMesh) group.add(opcW21GoldMesh);
  const opcW21BronzeMesh = createMergedMesh('OnePillarWave21BronzeMesh', opcW21Bronze, ctx.materials.bronze, false, true);
  if (opcW21BronzeMesh) group.add(opcW21BronzeMesh);
  const opcW21GlowMesh = createMergedMesh('OnePillarWave21GlowMesh', opcW21Glow, glowMat, false, false);
  if (opcW21GlowMesh) group.add(opcW21GlowMesh);

  // =================================================================================================
  // WAVE 25 REAL-PHOTO QC UPGRADE — CHÙA MỘT CỘT INCENSE CAULDRONS, STONE RAILINGS & BONSAI PLANTERS
  // Batched low-poly micro-details (castShadow = false, 0 new materials, net tris <= 0 via trims)
  // =================================================================================================
  const w25OpcAtlas: THREE.BufferGeometry[] = [];
  const w25OpcBronze: THREE.BufferGeometry[] = [];
  const w25OpcGlow: THREE.BufferGeometry[] = [];

  // 1. Courtyard & Causeway Incense Cauldrons (Lư Hương): octagonal granite plinths, dragon-ear handles, glowing embers & incense tray
  w25OpcAtlas.push(
    makeReliefCyl(0.68, 0.78, 0.14, 8, 'monolithicStoneDrum', cx + 19.2, ePlzY + 0.07, cz),
    makeReliefCyl(0.76, 0.84, 0.12, 8, 'monolithicStoneDrum', cx + 9.2, VIETNAM_WATER_LEVEL + 0.46, cz),
    // Carved stone incense-stick tray & offering ledge mirroring the East courtyard offering table
    makeReliefBox(0.95, 0.56, 0.52, 'monolithicStoneDrum', cx + 19.2, ePlzY + 0.28, cz - 1.45),
    makeReliefBox(1.06, 0.08, 0.62, 'monolithicStoneDrum', cx + 19.2, ePlzY + 0.58, cz - 1.45)
  );
  for (const [w25Cx, w25Cy, w25Scale] of [
    [cx + 19.2, ePlzY + 0.74, 0.56],
    [cx + 9.2, VIETNAM_WATER_LEVEL + 1.24, 0.78]
  ] as const) {
    w25OpcBronze.push(
      new THREE.CylinderGeometry(0.32 * w25Scale, 0.28 * w25Scale, 0.10 * w25Scale, 6).translate(w25Cx, w25Cy, cz),
      new THREE.BoxGeometry(0.08 * w25Scale, 0.22 * w25Scale, 0.09 * w25Scale).translate(w25Cx, w25Cy + 0.08 * w25Scale, cz - 0.34 * w25Scale),
      new THREE.BoxGeometry(0.08 * w25Scale, 0.22 * w25Scale, 0.09 * w25Scale).translate(w25Cx, w25Cy + 0.08 * w25Scale, cz + 0.34 * w25Scale)
    );
    w25OpcGlow.push(
      new THREE.BoxGeometry(0.10 * w25Scale, 0.06, 0.10 * w25Scale).translate(w25Cx, w25Cy + 0.16 * w25Scale, cz),
      new THREE.BoxGeometry(0.04, 0.14 * w25Scale, 0.04).translate(w25Cx + 0.04, w25Cy + 0.24 * w25Scale, cz - 0.04),
      new THREE.BoxGeometry(0.04, 0.14 * w25Scale, 0.04).translate(w25Cx - 0.04, w25Cy + 0.24 * w25Scale, cz + 0.04)
    );
  }

  // 2. Stone Railings (Lan Can Đá): rhythmic causeway parapet piers & Hồ Linh Chiểu balustrade lotus-bud finials
  for (const w25Rx of [cx + 8.5, cx + 11.5, cx + 14.5]) {
    for (const w25Side of [-1.05, 1.05]) {
      w25OpcAtlas.push(
        makeReliefBox(0.30, 0.24, 0.30, 'weatheredLimeStucco', w25Rx, VIETNAM_WATER_LEVEL + 1.14, cz + w25Side),
        makeReliefCyl(0.03, 0.10, 0.20, 5, 'monolithicStoneDrum', w25Rx, VIETNAM_WATER_LEVEL + 1.35, cz + w25Side)
      );
    }
  }
  const w25BalustradeFinials: ReadonlyArray<readonly [number, number]> = [
    [cx + halfBasin, cz - 3.5], [cx + halfBasin, cz + 3.5],
    [cx + halfBasin, cz - 6.5], [cx + halfBasin, cz + 6.5],
    [cx - 3.0, cz - halfBasin], [cx, cz - halfBasin], [cx + 3.0, cz - halfBasin],
    [cx - 3.0, cz + halfBasin], [cx, cz + halfBasin], [cx + 3.0, cz + halfBasin]
  ];
  for (const [w25Fx, w25Fz] of w25BalustradeFinials) {
    w25OpcAtlas.push(
      makeReliefCyl(0.03, 0.10, 0.20, 5, 'monolithicStoneDrum', w25Fx, 1.46, w25Fz)
    );
  }

  // 3. Sculpted Courtyard Bonsai Planters (Chậu Cây Cảnh) flanking East approach & Diên Hựu walkway
  const w25BonsaiSpots: ReadonlyArray<readonly [number, number, number]> = [
    [cx + 18.2, cz - 4.6, 1],
    [cx + 18.2, cz + 4.6, -1],
    [cx - 4.2, 31.8, 1],
    [cx + 4.2, 31.8, -1]
  ];
  for (const [w25Bx, w25Bz, w25Lean] of w25BonsaiSpots) {
    const w25By = ctx.getHeight(w25Bx, w25Bz);
    w25OpcAtlas.push(
      makeReliefBox(0.72, 0.18, 0.72, 'monolithicStoneDrum', w25Bx, w25By + 0.09, w25Bz),
      makeReliefCyl(0.32, 0.24, 0.34, 6, 'hoaChanhGreenTile', w25Bx, w25By + 0.35, w25Bz),
      makeReliefCyl(0.04, 0.07, 0.56, 5, 'agedIronwood', w25Bx, w25By + 0.74, w25Bz, 0, 0, w25Lean * 0.22),
      makeReliefCyl(0.03, 0.045, 0.36, 5, 'agedIronwood', w25Bx + w25Lean * 0.12, w25By + 0.88, w25Bz, 0, 0, -w25Lean * 0.48),
      makeReliefCyl(0.28, 0.22, 0.16, 6, 'lushIsletGrass', w25Bx - w25Lean * 0.10, w25By + 1.06, w25Bz),
      makeReliefCyl(0.22, 0.18, 0.14, 6, 'lushIsletGrass', w25Bx + w25Lean * 0.22, w25By + 1.00, w25Bz)
    );
  }

  const w25OpcAtlasMesh = createMergedMesh('OnePillarWave25AtlasMesh', w25OpcAtlas, pack.hanoiIconsMasterAtlasMat, false, true);
  if (w25OpcAtlasMesh) group.add(w25OpcAtlasMesh);
  const w25OpcBronzeMesh = createMergedMesh('OnePillarWave25BronzeMesh', w25OpcBronze, ctx.materials.bronze, false, true);
  if (w25OpcBronzeMesh) group.add(w25OpcBronzeMesh);
  const w25OpcGlowMesh = createMergedMesh('OnePillarWave25GlowMesh', w25OpcGlow, glowMat, false, false);
  if (w25OpcGlowMesh) group.add(w25OpcGlowMesh);

  tagMotifIds(group, [
    'HV-A04', 'HV-A06', 'HV-C01', 'HV-C02', 'HV-C04', 'HV-C05', 'HV-C13',
    'HV-D01', 'HV-D10', 'HV-D12', 'HV-E07', 'HV-J04', 'HV-NEW-MB-05', 'HV-NEW-MB-12'
  ]);

  ctx.scene.add(group);
  return group;
}

/**
 * ============================================================================
 * PART 2: HỒ HOÀN KIẾM — THÁP RÙA — CẦU THÊ HÚC — ĐẮC NGUYỆT LÂU — TRẤN BA ĐÌNH — THÁP BÚT & ĐÀI NGHIÊN
 * Implements TR-01..TR-32 & TH-01..TH-32
 * ============================================================================
 */