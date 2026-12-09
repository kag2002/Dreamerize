import * as THREE from 'three';
import { mulberry32, clamp01 } from '../../../framework/math';
import {
  VietnamBuilderContext,
  mergeNormalized,
  createArchedWallGeometry,
  createGableRoofGeometry,
  createHaLongKarstGeometry,
  createSculptedRockGeometry,
  createVietnameseCurvedRoofGeometry,
  createWavingSilkFlagMaterial
} from '../vietnamGeometryHelpers';
import {
  createSmoothTaperedTubeGeometry,
  tagMotifIds
} from '../vietnamMotifHelpers';
import {
  getGoldenBridgeCurveAtX
} from '../../../shaders/vietnamHeritageShader';
import {
  createMergedMesh
} from '../../../vietnam/geometry/PartsBuilder';
import {
  createCauVangHaLongMaterialPack,
  CVHL_ART_UV,
  CVHL_RELIEF_UV,
  type CauVangHaLongMaterialPack,
  type CvhlArtKey,
  type CvhlReliefKey
} from '../../../textures/cauVangHaLongPbrTextures';

/**
 * Cầu Vàng (Bà Nà Hills) & Vịnh Hạ Long Museum Builder — implements all 128 QC items:
 *   - Cầu Vàng Giant Mossy Stone Hands & Sweeping 150m Arc (`CV-01..32`)
 *   - Cầu Vàng Merbau Walkway, Lobelia Troughs, Marseille Station & Le Jardin d'Amour (`CW-01..32`)
 *   - Vịnh Hạ Long Hòn Trống Mái, Hòn Đỉnh Hương (200k VND) & Stratified Karsts (`HL-01..32`)
 *   - Vịnh Hạ Long Bat-Wing Junk Boats, Làng Chài Cửa Vạn & Đảo Ti Tốp (`HJ-01..32`)
 *
 * Shares ONE single 2048×3072 Master PBR & Artwork Atlas (`cauVangHaLongMasterAtlasMat`)
 * across BOTH landmarks -> net reduction of 10+ GPU materials vs legacy!
 */

export const cvhlPackCache = new WeakMap<THREE.Scene, CauVangHaLongMaterialPack>();

export function getOrCreateCvhlPack(ctx: VietnamBuilderContext): CauVangHaLongMaterialPack {
  let pack = cvhlPackCache.get(ctx.scene);
  if (!pack) {
    pack = createCauVangHaLongMaterialPack(ctx.renderer);
    cvhlPackCache.set(ctx.scene, pack);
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

export function remapRelief(geo: THREE.BufferGeometry, key: CvhlReliefKey, inset = 0.004): THREE.BufferGeometry {
  return remapUvRect(geo, CVHL_RELIEF_UV[key], inset);
}

export function remapArt(geo: THREE.BufferGeometry, key: CvhlArtKey, inset = 0.004): THREE.BufferGeometry {
  return remapUvRect(geo, CVHL_ART_UV[key], inset);
}

export function makeReliefBox(
  w: number,
  h: number,
  d: number,
  key: CvhlReliefKey,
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
  key: CvhlReliefKey,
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
  key: CvhlArtKey,
  x: number,
  y: number,
  z: number,
  rotY = 0,
  rotX = 0
): THREE.BufferGeometry {
  const g = remapArt(new THREE.PlaneGeometry(w, h), key);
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

export function addForestTree(
  barkParts: THREE.BufferGeometry[],
  leafParts: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  scale: number,
  seed: number,
  palette: number[]
): void {
  const rand = mulberry32(seed);
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const quat = new THREE.Quaternion();

  // Deeply anchored Bà Nà tropical cloud-forest trunk + spreading quaternion-aligned boughs
  const trunkH = (5.4 + rand() * 2.2) * scale;
  const baseR = 0.34 * scale;
  const topR = 0.16 * scale;
  const leanX = (rand() - 0.5) * 0.75 * scale;
  const leanZ = (rand() - 0.5) * 0.75 * scale;

  const trunk = new THREE.CylinderGeometry(topR, baseR, trunkH, 6);
  dir.set(leanX, trunkH, leanZ).normalize();
  quat.setFromUnitVectors(up, dir);
  trunk.applyQuaternion(quat);
  trunk.translate(x + leanX * 0.5, y + trunkH * 0.5, z + leanZ * 0.5);
  barkParts.push(trunk);

  const addSpray = (sx: number, sy: number, sz: number, w: number, h: number, hex: number, yaw: number, pitch = 0.22) => {
    for (let c = 0; c < 3; c++) {
      const card = new THREE.PlaneGeometry(w, h);
      card.rotateX((rand() - 0.5) * 0.30 + pitch);
      card.rotateY(yaw + (c * Math.PI) / 3 + (rand() - 0.5) * 0.25);
      card.rotateZ((rand() - 0.5) * 0.20);
      card.translate(sx, sy, sz);
      colorizeGeo(card, hex);
      leafParts.push(card);
    }
  };

  // Multi-tier botanical leafAtlas canopy sprays (properly UV-mapped for alphaTest: 0.42 AND 30x fewer tris than icosahedrons!)
  const crownX = x + leanX;
  const crownY = y + trunkH * 0.88;
  const crownZ = z + leanZ;
  const boughCount = 4;
  for (let b = 0; b < boughCount; b++) {
    const ba = (b / boughCount) * Math.PI * 2 + rand() * 0.55;
    const bLen = (2.6 + rand() * 1.1) * scale;
    const bRise = (1.5 + rand() * 0.85) * scale;
    const bx = Math.cos(ba) * bLen;
    const bz = Math.sin(ba) * bLen;
    const bough = new THREE.CylinderGeometry(topR * 0.36, topR * 0.72, Math.hypot(bx, bRise, bz), 5);
    dir.set(bx, bRise, bz).normalize();
    quat.setFromUnitVectors(up, dir);
    bough.applyQuaternion(quat);
    bough.translate(crownX + bx * 0.5, crownY + bRise * 0.5, crownZ + bz * 0.5);
    barkParts.push(bough);

    const sprayW = (4.2 + rand() * 1.1) * scale;
    const sprayH = sprayW * 0.68;
    addSpray(crownX + bx, crownY + bRise + 0.3 * scale, crownZ + bz, sprayW, sprayH, palette[b % palette.length], ba);
    addSpray(
      crownX + bx * 0.55,
      crownY + bRise * 0.68 + 0.4 * scale,
      crownZ + bz * 0.55,
      sprayW * 0.82,
      sprayH * 0.82,
      palette[(b + 2) % palette.length],
      ba + 0.7
    );
  }
  // Lush sunlit crown crest & lower understory frond skirt
  addSpray(crownX, crownY + 2.35 * scale, crownZ, 5.2 * scale, 3.4 * scale, palette[2 % palette.length], rand() * Math.PI, 0.14);
  addSpray(x + leanX * 0.55, y + trunkH * 0.62, z + leanZ * 0.55, 4.4 * scale, 2.7 * scale, palette[0], rand() * Math.PI, 0.24);
}

/**
 * ============================================================================
 * PART 1: CẦU VÀNG — BÀ NÀ HILLS (GIANT MOSSY HANDS, 150M ARC, MARSEILLE & LE JARDIN D'AMOUR)
 * Implements CV-01..CV-32 & CW-01..CW-32
 * ============================================================================
 */