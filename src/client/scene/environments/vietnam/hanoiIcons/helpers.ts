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

const hanoiIconsPackCache = new WeakMap<THREE.Scene, HanoiIconsMaterialPack>();

export function getOrCreateHanoiIconsPack(ctx: VietnamBuilderContext): HanoiIconsMaterialPack {
  let pack = hanoiIconsPackCache.get(ctx.scene);
  if (!pack) {
    pack = createHanoiIconsMaterialPack(ctx.renderer);
    hanoiIconsPackCache.set(ctx.scene, pack);
    ctx.extraMaterials.push(...pack.allMaterials);
    ctx.extraTextures.push(...pack.allTextures);
  }
  return pack;
}

// mulberry32 imported from ../../framework/math


export function remapUvRect(
  geo: THREE.BufferGeometry,
  rect: readonly [number, number, number, number],
  inset = 0.004
): THREE.BufferGeometry {
  const uv = geo.attributes.uv;
  if (!uv) return geo;
  const u0 = rect[0] + inset;
  const v0 = rect[1] + inset;
  const du = Math.max(0.001, rect[2] - rect[0] - inset * 2);
  const dv = Math.max(0.001, rect[3] - rect[1] - inset * 2);
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, u0 + clamp01(uv.getX(i)) * du, v0 + clamp01(uv.getY(i)) * dv);
  }
  uv.needsUpdate = true;
  return geo;
}

export function normalizeExtrudeUv(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (!bb || !pos || !uv) return geo;
  const sx = Math.max(0.01, bb.max.x - bb.min.x);
  const sy = Math.max(0.01, bb.max.y - bb.min.y);
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) - bb.min.x) / sx, (pos.getY(i) - bb.min.y) / sy);
  }
  uv.needsUpdate = true;
  return geo;
}

export function remapRelief(geo: THREE.BufferGeometry, key: HanoiIconsReliefKey, inset = 0.004): THREE.BufferGeometry {
  return remapUvRect(geo, HANOI_ICONS_RELIEF_UV[key], inset);
}

export function remapArt(geo: THREE.BufferGeometry, key: HanoiIconsArtKey, inset = 0.004): THREE.BufferGeometry {
  return remapUvRect(geo, HANOI_ICONS_ART_UV[key], inset);
}

export function makeReliefBox(
  w: number,
  h: number,
  d: number,
  key: HanoiIconsReliefKey,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  rotX = 0,
  rotZ = 0
): THREE.BufferGeometry {
  const g = remapRelief(new THREE.BoxGeometry(w, h, d), key);
  if (rotX) g.rotateX(rotX);
  if (rotZ) g.rotateZ(rotZ);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y, z);
  return g;
}

export function makeReliefCyl(
  rTop: number,
  rBot: number,
  h: number,
  seg: number,
  key: HanoiIconsReliefKey,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  rotX = 0,
  rotZ = 0
): THREE.BufferGeometry {
  const g = remapRelief(new THREE.CylinderGeometry(rTop, rBot, h, seg), key);
  if (rotX) g.rotateX(rotX);
  if (rotZ) g.rotateZ(rotZ);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y, z);
  return g;
}

export function makeArtPlane(
  w: number,
  h: number,
  key: HanoiIconsArtKey,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  rotX = 0,
  verticalFromHorizontal = false
): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h);
  if (verticalFromHorizontal) {
    // Map a horizontal calligraphy strip cleanly top-to-bottom onto a vertical board!
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      uv.setXY(i, 1 - v, u);
    }
    uv.needsUpdate = true;
  }
  remapArt(g, key);
  if (rotX) g.rotateX(rotX);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y, z);
  return g;
}

export function colorizeGeo(geo: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  if (!pos) return geo;
  const col = new THREE.Color(hex);
  const arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    arr[i * 3] = col.r;
    arr[i * 3 + 1] = col.g;
    arr[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

export function addTiledFloor(
  parts: THREE.BufferGeometry[],
  x0: number,
  z0: number,
  width: number,
  depth: number,
  y: number,
  nx: number,
  nz: number,
  key: HanoiIconsReliefKey
): void {
  const tw = width / nx;
  const td = depth / nz;
  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const g = remapRelief(new THREE.PlaneGeometry(tw, td), key);
      g.rotateX(-Math.PI * 0.5);
      g.translate(x0 - width * 0.5 + (ix + 0.5) * tw, y, z0 - depth * 0.5 + (iz + 0.5) * td);
      parts.push(g);
    }
  }
}

/**
 * Helper to create a SOLID, thick, multi-layered curved Vietnamese tiled hip roof
 * with dark timber rafter soffit (ZERO see-through gaps, ZERO red tiles underneath!)
 */
export function addVietnameseRoofWithSoffit(
  parts: THREE.BufferGeometry[],
  cx: number,
  baseY: number,
  cz: number,
  botW: number,
  botD: number,
  topW: number,
  topD: number,
  height: number,
  eaveCurve: number,
  roofKey: HanoiIconsReliefKey = 'ngoiMuiHaiMossy',
  soffitKey: HanoiIconsReliefKey = 'darkTimberSoffit'
): void {
  // 1. Dark timber rafter soffit plate closing the underside cleanly
  const soffit = remapRelief(new THREE.BoxGeometry(botW * 0.96, 0.14, botD * 0.96), soffitKey);
  soffit.translate(cx, baseY + 0.05, cz);
  parts.push(soffit);

  // 2. Solid stepped concave-profile tiled core (5 layered frustum courses -> thick, opaque from EVERY angle!)
  const courses = 5;
  for (let i = 0; i < courses; i++) {
    const t0 = i / courses;
    const t1 = (i + 1) / courses;
    // Concave Vietnamese roof sag curve
    const ease0 = 1 - Math.pow(1 - t0, 1.45);
    const ease1 = 1 - Math.pow(1 - t1, 1.45);
    const w0 = botW + (topW - botW) * ease0;
    const d0 = botD + (topD - botD) * ease0;
    const w1 = botW + (topW - botW) * ease1;
    const d1 = botD + (topD - botD) * ease1;
    const cw = (w0 + w1) * 0.5;
    const cd = (d0 + d1) * 0.5;
    const ch = height / courses + 0.06;
    const cy = baseY + 0.10 + (t0 + t1) * 0.5 * height;
    parts.push(makeReliefBox(cw, ch, cd, roofKey, cx, cy, cz));
  }

  // 3. Sweeping upturned curved outer shell hugging the stepped core for authentic silhouette
  const roof = remapRelief(
    createVietnameseCurvedRoofGeometry(botW * 1.02, botD * 1.02, topW, topD, height + 0.06, eaveCurve),
    roofKey
  );
  roof.translate(cx, baseY + 0.10, cz);
  parts.push(roof);

  // 4. Solid stone-plaster ridge beam crowning the top of the hipped roof
  parts.push(
    makeReliefBox(Math.max(0.32, topW + 0.16), 0.22, Math.max(0.32, topD + 0.16), 'monolithicStoneDrum', cx, baseY + height + 0.16, cz)
  );
}

/**
 * Helper to build a pointed Gothic-Vietnamese arched wall bay (for Tháp Rùa Tiers 1 & 2)
 */
export function createPointedArchBayGeometry(
  bayW: number,
  bayH: number,
  wallT: number,
  archW: number,
  archH: number
): THREE.BufferGeometry {
  const halfW = bayW * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(halfW, 0);
  shape.lineTo(halfW, bayH);
  shape.lineTo(-halfW, bayH);
  shape.closePath();

  const hw = archW * 0.5;
  const springY = archH * 0.62;
  const hole = new THREE.Path();
  hole.moveTo(-hw, 0);
  hole.lineTo(-hw, springY);
  hole.quadraticCurveTo(-hw * 0.92, archH * 0.88, 0, archH);
  hole.quadraticCurveTo(hw * 0.92, archH * 0.88, hw, springY);
  hole.lineTo(hw, 0);
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: wallT,
    bevelEnabled: false,
    curveSegments: 7
  });
  geo.translate(0, 0, -wallT * 0.5);
  return normalizeExtrudeUv(geo);
}

export function addFoliageCanopy(
  barkParts: THREE.BufferGeometry[],
  leafParts: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  scale: number,
  seed: number,
  leafColors: number[],
  drooping = false
): void {
  const rand = mulberry32(seed);
  const trunkH = (drooping ? 3.5 : 4.2) * scale;
  const trunk = new THREE.CylinderGeometry(0.22 * scale, 0.42 * scale, trunkH, 8);
  trunk.rotateZ((rand() - 0.5) * 0.22);
  trunk.translate(x, y + trunkH * 0.5, z);
  barkParts.push(trunk);

  const limbs = drooping ? 5 : 6;
  for (let b = 0; b < limbs; b++) {
    const ang = (b / limbs) * Math.PI * 2 + rand() * 0.4;
    const limbLen = (drooping ? 2.4 : 3.2) * scale * (0.85 + rand() * 0.35);
    const br = new THREE.CylinderGeometry(0.08 * scale, 0.18 * scale, limbLen, 6);
    br.translate(0, limbLen * 0.5, 0);
    br.rotateZ(0.75 + rand() * 0.25);
    br.rotateY(ang);
    br.translate(x, y + trunkH * 0.86, z);
    barkParts.push(br);

    const cards = drooping ? 4 : 3;
    for (let k = 0; k < cards; k++) {
      const ca = ang + (k - 1.5) * 0.34;
      const r = (drooping ? 1.15 + k * 0.45 : 1.5 + k * 0.65) * scale;
      const w = (drooping ? 2.1 : 3.0) * scale;
      const h = (drooping ? 3.2 : 2.5) * scale;
      const card = new THREE.PlaneGeometry(w, h);
      card.rotateY(ca + k * 0.7);
      card.rotateX((k % 2 === 0 ? 1 : -1) * (drooping ? 0.16 : 0.3));
      card.translate(
        x + Math.cos(ca) * r,
        y + (drooping ? trunkH * 1.06 - k * 0.20 * scale : trunkH * 1.12 + rand() * 0.95 * scale),
        z + Math.sin(ca) * r
      );
      colorizeGeo(card, leafColors[(b + k) % leafColors.length]);
      leafParts.push(card);
    }
    // Lower-mid inner crown bough spray cloaking the bare V-fork junction cleanly
    const midCard = new THREE.PlaneGeometry((drooping ? 2.2 : 2.8) * scale, (drooping ? 2.4 : 2.2) * scale);
    midCard.rotateY(ang + 0.45);
    midCard.rotateX((b % 2 === 0 ? 1 : -1) * 0.28);
    midCard.translate(
      x + Math.cos(ang) * 0.95 * scale,
      y + trunkH * 0.92,
      z + Math.sin(ang) * 0.95 * scale
    );
    colorizeGeo(midCard, leafColors[b % leafColors.length]);
    leafParts.push(midCard);
  }
  for (let k = 0; k < 4; k++) {
    const topCard = new THREE.PlaneGeometry((drooping ? 3.4 : 4.0) * scale, (drooping ? 2.6 : 3.0) * scale);
    topCard.rotateY((k / 4) * Math.PI);
    topCard.rotateX((k % 2 === 0 ? 1 : -1) * 0.22);
    topCard.translate(x, y + (drooping ? trunkH * 1.24 : trunkH * 1.34), z);
    colorizeGeo(topCard, leafColors[k % leafColors.length]);
    leafParts.push(topCard);
  }
}

/**
 * ============================================================================
 * PART 1: CHÙA MỘT CỘT (LIÊN HOA ĐÀI & HỒ LINH CHIỂU) + CHÍNH ĐIỆN CHÙA DIÊN HỰU
 * Implements MC-01..MC-32 & DH-01..DH-32
 * ============================================================================
 */