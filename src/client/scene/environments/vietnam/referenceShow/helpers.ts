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



export function registerAnimUniform(
  ctx: VietnamBuilderContext,
  animList: Array<{ uTime: { value: number } }>,
  uni: { uTime: { value: number }; uWindSpeed?: { value: number } }
): void {
  registerAnimatedUniform(ctx.animatedUniforms, animList, uni, true);
}


export const radialAlphaCache = new WeakMap<VietnamBuilderContext, Map<number, THREE.DataTexture>>();


export function createSoftRadialAlphaTexture(ctx: VietnamBuilderContext, size = 64): THREE.DataTexture {
  let bySize = radialAlphaCache.get(ctx);
  if (!bySize) {
    bySize = new Map();
    radialAlphaCache.set(ctx, bySize);
  }
  const cached = bySize.get(size);
  if (cached) return cached;
  const data = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++) {
    const ny = (py / (size - 1)) * 2 - 1;
    for (let px = 0; px < size; px++) {
      const nx = (px / (size - 1)) * 2 - 1;
      const r2 = nx * nx + ny * ny;
      const falloff = r2 >= 1.0 ? 0.0 : Math.pow(1.0 - r2, 2.2);
      const val = clampByte(falloff * 255);
      const idx = (py * size + px) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.needsUpdate = true;
  ctx.extraTextures.push(tex);
  bySize.set(size, tex);
  return tex;
}


export interface VietnamReferenceShowAtmosphereState {
  timeOfDay: number;
  weather: string;
  nightAmount: number;
  duskAmount: number;
}


export const MAX_ANISO = (renderer?: THREE.WebGLRenderer): number => {
  const caps = renderer && (renderer as unknown as { capabilities?: { getMaxAnisotropy?: () => number } }).capabilities;
  return caps && typeof caps.getMaxAnisotropy === 'function' ? Math.min(8, caps.getMaxAnisotropy()) : 1;
};


export const clampByte = (v: number): number => (v <= 0 ? 0 : v >= 255 ? 255 : (v + 0.5) | 0);


export function addBoxPart(
  parts: THREE.BufferGeometry[],
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  ry = 0,
  rx = 0,
  rz = 0
): void {
  parts.push(transformGeometryXYZ(new THREE.BoxGeometry(w, h, d), x, y, z, ry, rx, rz));
}


export function addCylPart(
  parts: THREE.BufferGeometry[],
  rTop: number,
  rBot: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  rz = 0
): void {
  parts.push(transformGeometryXYZ(new THREE.CylinderGeometry(rTop, rBot, h, segs), x, y, z, 0, rx, rz));
}


export function addConePart(
  parts: THREE.BufferGeometry[],
  r: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  ry = 0,
  rx = 0,
  rz = 0
): void {
  parts.push(transformGeometryXYZ(new THREE.ConeGeometry(r, h, segs), x, y, z, ry, rx, rz));
}


export // --- Wave 3 Zero-Bug Grounded Architectural Helpers (Items 401–800) ---
function addWave3Mesh(
  group: THREE.Group,
  parts: THREE.BufferGeometry[],
  material: THREE.Material
): void {
  if (parts.length === 0) return;
  const mesh = new THREE.Mesh(mergeNormalized(parts), material);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  group.add(mesh);
}


export /** Grounded cylindrical column embedded -0.20m into ground/plinth and rising flush to topY. */
function addW3GroundedCol(
  parts: THREE.BufferGeometry[],
  rTop: number,
  rBot: number,
  topY: number,
  groundY: number,
  segs: number,
  x: number,
  z: number
): void {
  const botY = groundY - 0.2;
  const h = Math.max(0.25, topY - botY);
  addCylPart(parts, rTop, rBot, h, segs, x, botY + h * 0.5, z);
}


export /** Grounded rectangular post embedded -0.20m into ground/plinth and rising flush to topY. */
function addW3GroundedPost(
  parts: THREE.BufferGeometry[],
  w: number,
  d: number,
  topY: number,
  groundY: number,
  x: number,
  z: number,
  ry = 0
): void {
  const botY = groundY - 0.2;
  const h = Math.max(0.25, topY - botY);
  addBoxPart(parts, w, h, d, x, botY + h * 0.5, z, ry);
}


export /** Deep stone retaining plinth extending -1.20m below groundY so slopes never expose air. */
function addW3Plinth(
  parts: THREE.BufferGeometry[],
  w: number,
  d: number,
  topY: number,
  groundY: number,
  x: number,
  z: number,
  ry = 0
): void {
  const botY = groundY - 3.2;
  const h = Math.max(0.6, topY - botY);
  addBoxPart(parts, w, h, d, x, botY + h * 0.5, z, ry);
}


export /** Low-poly flat-ridge curved Vietnamese hip roof with optional flush-seated finial (ridgeTopY - 0.05). */
function addW3HipRoof(
  roofParts: THREE.BufferGeometry[],
  finialParts: THREE.BufferGeometry[] | null,
  w: number,
  d: number,
  eaveY: number,
  ridgeH: number,
  x: number,
  z: number,
  ry = 0
): void {
  const topW = Math.max(0.35, w * 0.45);
  const topD = Math.max(0.22, d * 0.14);
  const roof = createHueImperialHipRoofGeometry(w, d, topW, topD, ridgeH, 0.22, 4, 2, true);
  if (ry !== 0) roof.rotateY(ry);
  roof.translate(x, eaveY, z);
  roofParts.push(roof);
  if (finialParts) {
    const ridgeTopY = eaveY + ridgeH;
    addBoxPart(finialParts, topW + 0.18, 0.14, 0.14, x, ridgeTopY - 0.02, z, ry);
    addConePart(finialParts, 0.16, 0.34, 4, x, ridgeTopY + 0.12, z, ry);
  }
}


export function addThaiHoaInteriorDetails(
  crimsonParts: THREE.BufferGeometry[],
  goldParts: THREE.BufferGeometry[],
  throneX: number,
  floorY: number,
  centerZ: number,
  canopyY: number,
  ceilY: number,
  runnerLen: number,
  runnerCenterX: number
): void {
  // 1. Ceremonial imperial crimson-and-gold woven carpet runner along central nave axis
  addBoxPart(crimsonParts, runnerLen, 0.04, 3.6, runnerCenterX, floorY + 0.03, centerZ);
  for (const s of [-1, 1]) {
    addBoxPart(goldParts, runnerLen, 0.045, 0.22, runnerCenterX, floorY + 0.032, centerZ + s * 1.72);
  }

  // 2. Authentic Square Gilded Openwork Bửu Tán Canopy Box with Scalloped Fringe & 4 Corner Tassels
  // Inner crimson lacquer coffered ceiling panel + gilded central Thọ medallion
  addBoxPart(crimsonParts, 3.1, 0.14, 3.1, throneX, canopyY + 0.42, centerZ);
  addCylPart(goldParts, 0.52, 0.52, 0.12, 14, throneX, canopyY + 0.28, centerZ);
  // 4 Openwork gilded perimeter fascia walls with stepped cornice & scalloped valance teeth
  for (const s of [-1, 1]) {
    // North/South gilded box walls + cornice crown
    addBoxPart(goldParts, 3.45, 0.48, 0.14, throneX, canopyY + 0.48, centerZ + s * 1.65);
    addBoxPart(goldParts, 3.68, 0.14, 0.22, throneX, canopyY + 0.78, centerZ + s * 1.72);
    // East/West gilded box walls + cornice crown
    addBoxPart(goldParts, 0.14, 0.48, 3.45, throneX + s * 1.65, canopyY + 0.48, centerZ);
    addBoxPart(goldParts, 0.22, 0.14, 3.68, throneX + s * 1.72, canopyY + 0.78, centerZ);
    // Scalloped golden fringe lappets along all 4 sides (6 scallops per side)
    for (let k = -2; k <= 2; k++) {
      const off = k * 0.58;
      const sc1 = new THREE.CylinderGeometry(0.16, 0.03, 0.34, 4);
      sc1.translate(throneX + off, canopyY + 0.08, centerZ + s * 1.65);
      goldParts.push(sc1);
      const sc2 = new THREE.CylinderGeometry(0.16, 0.03, 0.34, 4);
      sc2.translate(throneX + s * 1.65, canopyY + 0.08, centerZ + off);
      goldParts.push(sc2);
    }
  }
  // 4 Corner ascending dragon-head finials & hanging crimson-and-gold corner tassels (*tua rủ*)
  for (const sx of [-1.68, 1.68]) {
    for (const sz of [-1.68, 1.68]) {
      addBoxPart(goldParts, 0.30, 0.36, 0.30, throneX + sx, canopyY + 0.84, centerZ + sz);
      addCylPart(goldParts, 0.11, 0.05, 0.92, 7, throneX + sx * 0.95, canopyY - 0.32, centerZ + sz * 0.95);
      addCylPart(crimsonParts, 0.08, 0.15, 0.78, 7, throneX + sx * 0.95, canopyY - 0.82, centerZ + sz * 0.95);
    }
  }

  // 3. Coffered crimson-and-gold ceiling beams (*Trần gỗ chia ô hộc & Thơ Văn trên kiến trúc*)
  const baySpan = runnerLen * 0.85;
  const xStart = runnerCenterX - baySpan * 0.5;
  for (let b = 0; b <= 5; b++) {
    const bx = xStart + (b / 5) * baySpan;
    addBoxPart(crimsonParts, 0.28, 0.34, 24.0, bx, ceilY, centerZ);
    if (b < 5) {
      addBoxPart(goldParts, (baySpan / 5) * 0.65, 0.16, 1.2, bx + baySpan / 10, ceilY - 0.14, centerZ);
    }
  }
  for (const lz of [-8.0, -3.2, 3.2, 8.0]) {
    addBoxPart(crimsonParts, baySpan, 0.30, 0.26, runnerCenterX, ceilY + 0.12, centerZ + lz);
  }
}


export function addHuePhamSonMandarinStones(
  stoneParts: THREE.BufferGeometry[],
  goldParts: THREE.BufferGeometry[],
  baseX: number,
  groundY: number,
  centerZ: number
): void {
  // 18 Carved stone Phẩm Sơn mandarin rank markers (9 Civil Văn north/left, 9 Military Võ south/right)
  for (const side of [-1, 1]) {
    for (let rank = 0; rank < 9; rank++) {
      const rx = baseX + (rank % 5) * 4.4 + (rank >= 5 ? 2.2 : 0);
      const rz = centerZ + side * (6.2 + Math.floor(rank / 5) * 3.8);
      addBoxPart(stoneParts, 0.85, 0.32, 0.85, rx, groundY + 0.16, rz);
      addBoxPart(stoneParts, 0.42, 0.92, 0.24, rx, groundY + 0.78, rz);
      addBoxPart(goldParts, 0.28, 0.26, 0.26, rx, groundY + 0.96, rz);
    }
  }
}


export function addChuaCauInteriorAndGuardians(
  crimsonParts: THREE.BufferGeometry[],
  goldParts: THREE.BufferGeometry[],
  woodParts: THREE.BufferGeometry[],
  stoneParts: THREE.BufferGeometry[],
  lanternParts: THREE.BufferGeometry[],
  cx: number,
  deckY: number,
  cz: number,
  spanX: number,
  axis: 'x' | 'z',
  group?: THREE.Group,
  ctx?: VietnamBuilderContext
): void {
  // 1. Gilded "Lai Viễn Kiều" (來遠橋) entrance plaques & sculpted Sacred Dog / Monkey guardian statues
  const half = spanX * 0.5;
  for (const endSign of [-1, 1]) {
    const beastType: 'dog' | 'monkey' = endSign < 0 ? 'dog' : 'monkey';
    if (axis === 'x') {
      if (group && ctx) {
        const plaque = createSignagePlaqueMesh(
          {
            text: 'LAI VIỄN KIỀU',
            subText: '來 遠 橋',
            width: 2.15,
            height: 0.62,
            depth: 0.14,
            style: 'royal'
          },
          ctx
        );
        plaque.rotation.y = endSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        plaque.position.set(cx + endSign * (half - 0.18), deckY + 2.68, cz);
        group.add(plaque);
      } else {
        addBoxPart(goldParts, 0.16, 0.56, 1.95, cx + endSign * (half - 0.2), deckY + 2.65, cz);
      }
      // Guardian pedestals & sculpted Sacred Dog (-X) / Sacred Monkey (+X)
      for (const sz of [-1.95, 1.95]) {
        const gx = cx + endSign * (half + 1.0);
        const gz = cz + sz;
        addBoxPart(stoneParts, 0.88, 0.68, 0.88, gx, deckY - 0.12, gz);
        const faceRotY = endSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        stoneParts.push(...createGuardianBeastParts(gx, deckY + 0.22, gz, faceRotY, 0.92, beastType));
      }
    } else {
      if (group && ctx) {
        const plaque = createSignagePlaqueMesh(
          {
            text: 'LAI VIỄN KIỀU',
            subText: '來 遠 橋',
            width: 2.15,
            height: 0.62,
            depth: 0.14,
            style: 'royal'
          },
          ctx
        );
        plaque.rotation.y = endSign > 0 ? 0 : Math.PI;
        plaque.position.set(cx, deckY + 2.68, cz + endSign * (half - 0.18));
        group.add(plaque);
      } else {
        addBoxPart(goldParts, 1.95, 0.56, 0.16, cx, deckY + 2.65, cz + endSign * (half - 0.2));
      }
      for (const sx of [-1.95, 1.95]) {
        const gx = cx + sx;
        const gz = cz + endSign * (half + 1.0);
        addBoxPart(stoneParts, 0.88, 0.68, 0.88, gx, deckY - 0.12, gz);
        const faceRotY = endSign > 0 ? 0 : Math.PI;
        stoneParts.push(...createGuardianBeastParts(gx, deckY + 0.22, gz, faceRotY, 0.92, beastType));
      }
    }
  }

  // 2. Interior interlocking timber roof truss rafters along bridge corridor
  for (let r = -3; r <= 3; r++) {
    if (axis === 'x') {
      addBoxPart(woodParts, 0.22, 0.24, 4.3, cx + r * (spanX / 7), deckY + 3.05, cz);
    } else {
      addBoxPart(woodParts, 4.3, 0.24, 0.22, cx, deckY + 3.05, cz + r * (spanX / 7));
    }
  }

  // 3. Interior Bắc Đế Trấn Võ crimson-and-gold shrine alcove & altar lanterns at bridge center
  const shrineZ = axis === 'x' ? cz - 1.55 : cz;
  const shrineX = axis === 'x' ? cx : cx - 1.55;
  addBoxPart(crimsonParts, 1.65, 1.15, 0.85, shrineX, deckY + 0.75, shrineZ);
  addBoxPart(crimsonParts, 1.95, 2.25, 0.24, shrineX, deckY + 1.45, shrineZ - (axis === 'x' ? 0.48 : 0));
  addCylPart(goldParts, 0.18, 0.26, 0.68, 10, shrineX, deckY + 1.68, shrineZ); // Bắc Đế Trấn Võ statue
  addCylPart(goldParts, 0.14, 0.14, 0.28, 10, shrineX, deckY + 2.15, shrineZ);
  for (const s of [-0.58, 0.58]) {
    const lGeo = createLanternCoreGeometry(0.14, 0.34);
    lGeo.translate(shrineX + (axis === 'x' ? s : 0), deckY + 1.55, shrineZ + (axis === 'x' ? 0 : s));
    lanternParts.push(lGeo);
  }
}


export function setInstanceMatrix(
  mesh: THREE.InstancedMesh,
  index: number,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  sx: number,
  sy: number,
  sz: number
): void {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  mesh.setMatrixAt(index, m);
}


export /**
 * Assigns a uniform RGB vertex color attribute onto a non-indexed BufferGeometry so multi-colored
 * subparts can be merged cleanly into a single draw call with `vertexColors: true`.
 */
function paintGeometryVertexColor(
  geo: THREE.BufferGeometry,
  hex: string
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  const count = g.attributes.position.count;
  const c = new THREE.Color(hex);
  const cols = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}


export /**
 * Builds a 2-tier blooming Hội An paper lotus lantern (*hoa đăng*) with cupped outer/inner petals
 * and a bright warm candle core encoded in vertex colors (single draw call for InstancedMesh!).
 */
function createBloomingHoaDangGeometry(scale = 1.0): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Floating paper saucer base (5-seg optimized for instanced headroom)
  const base = new THREE.CylinderGeometry(0.16 * scale, 0.13 * scale, 0.03 * scale, 5);
  base.translate(0, 0.015 * scale, 0);
  parts.push(paintGeometryVertexColor(base, '#e05842'));

  // Outer tier: 5 wide spreading cupped lotus petals (2-tri DoubleSide planes -> saves ~136 tris/instance!)
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const p = new THREE.PlaneGeometry(0.13 * scale, 0.19 * scale, 1, 1);
    p.translate(0, 0.075 * scale, 0);
    p.rotateX(0.92);
    p.rotateY(ang);
    p.translate(Math.sin(ang) * 0.06 * scale, 0.02 * scale, Math.cos(ang) * 0.06 * scale);
    parts.push(paintGeometryVertexColor(p, i % 2 === 0 ? '#ff6c8a' : '#ff8c64'));
  }
  // Inner tier: 4 upright cupped petals glowing warmer toward center
  for (let i = 0; i < 4; i++) {
    const ang = Math.PI / 4 + (i / 4) * Math.PI * 2;
    const p = new THREE.PlaneGeometry(0.10 * scale, 0.15 * scale, 1, 1);
    p.translate(0, 0.062 * scale, 0);
    p.rotateX(0.46);
    p.rotateY(ang);
    p.translate(Math.sin(ang) * 0.035 * scale, 0.03 * scale, Math.cos(ang) * 0.035 * scale);
    parts.push(paintGeometryVertexColor(p, '#ffc288'));
  }
  // Bright warm glowing wax candle & flame core at center (4-seg open cone)
  const flame = new THREE.ConeGeometry(0.034 * scale, 0.13 * scale, 4, 1, true);
  flame.translate(0, 0.085 * scale, 0);
  parts.push(paintGeometryVertexColor(flame, '#fff6d6'));
  return mergeNormalized(parts);
}


export /**
 * Builds an authentic tapered Vietnamese wooden sampan hull (*đò nan / thuyền gỗ*)
 * with curved planked floor, swept gunwales, pointed upturned bow & stern, and seating thwarts.
 */
function createTaperedSampanHullParts(
  len: number,
  beam: number,
  depth = 0.46
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const segs = 10;
  const halfLen = len * 0.5;
  const halfBeam = beam * 0.5;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const tm = (t0 + t1) * 0.5;
    const u = tm * 2 - 1; // -1..1 from stern to bow
    const x0 = -halfLen + t0 * len;
    const x1 = -halfLen + t1 * len;
    const xm = (x0 + x1) * 0.5;
    const segLen = x1 - x0 + 0.06;
    // Taper beam smoothly toward pointed bow and stern
    const taper = Math.pow(Math.max(0.14, 1.0 - u * u), 0.62);
    const wSeg = beam * taper;
    const sheerY = u * u * depth * 0.72;
    const pitchZ = u * 0.28;
    // Hull bottom plank
    addBoxPart(parts, segLen, 0.08, Math.max(0.22, wSeg * 0.76), xm, 0.05 + sheerY * 0.75, 0, 0, 0, pitchZ);
    // Port & starboard flared hull side planks
    for (const side of [-1, 1]) {
      const gunwaleZ = side * (wSeg * 0.44);
      addBoxPart(
        parts,
        segLen,
        depth * (0.78 + 0.22 * taper),
        0.07,
        xm,
        0.05 + depth * 0.42 + sheerY,
        gunwaleZ,
        0,
        side * 0.26,
        pitchZ
      );
    }
  }
  // Swept pointed bow & stern stem posts
  for (const endSign of [-1, 1]) {
    addBoxPart(
      parts,
      0.24,
      depth * 1.15,
      0.16,
      endSign * (halfLen + 0.04),
      depth * 0.92,
      0,
      0,
      0,
      -endSign * 0.45
    );
  }
  // 2 interior wooden seating thwarts
  addBoxPart(parts, 0.34, 0.07, halfBeam * 1.56, -len * 0.24, depth * 0.68, 0);
  addBoxPart(parts, 0.34, 0.07, halfBeam * 1.56, len * 0.22, depth * 0.68, 0);
  return parts;
}


export // ---------------------------------------------------------------------------
// Procedural Texture Generators (registered into ctx.extraTextures)
// ---------------------------------------------------------------------------

function createBrocadeTexture(renderer?: THREE.WebGLRenderer): THREE.DataTexture {
  // FIX HV05-2: High-res 512×512 authentic Central Highlands woven brocade with nested diamonds, 8-pointed stars & twin serrated borders (ref 09, 42!)
  const size = 512;
  const data = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const cu = ((u * 4.0) % 1.0) - 0.5;
      const cv = ((v * 8.0) % 1.0) - 0.5;
      const manhattan = Math.abs(cu) + Math.abs(cv);
      const outerDiamond = manhattan < 0.42 && manhattan > 0.30;
      const innerDiamond = manhattan < 0.24 && manhattan > 0.14;
      // Crisp 8-pointed Central Highlands star motif centered inside each diamond
      const starAxis = (Math.abs(cu) < 0.032 && Math.abs(cv) < 0.13) || (Math.abs(cv) < 0.032 && Math.abs(cu) < 0.13);
      const starDiag =
        (Math.abs(cu - cv) < 0.036 || Math.abs(cu + cv) < 0.036) && Math.hypot(cu, cv) < 0.12;
      const star8 = starAxis || starDiag;
      const borderStripe = u < 0.08 || u > 0.92;
      const zigzag = Math.abs(((v * 24.0 + Math.abs(((u * 8.0) % 1.0) - 0.5) * 1.4) % 1.0) - 0.5) < 0.13;
      const band = Math.floor(v * 8.0) % 4;
      const weave = 0.91 + 0.09 * Math.sin(u * 320.0) * Math.cos(v * 320.0);

      let r = 27;
      let g = 26;
      let b = 31; // #1b1a1f indigo-black handwoven base
      if (borderStripe) {
        r = 194;
        g = 34;
        b = 32; // #c22220 crimson outer edge band
      } else if (band === 1) {
        r = 186;
        g = 34;
        b = 30; // #ba221e highland crimson band
      } else if (band === 3) {
        r = 218;
        g = 98;
        b = 28; // #da621c earthy terracotta-orange band
      }
      if (star8) {
        r = 248;
        g = 238;
        b = 204; // #f8eecc bright ivory-gold 8-pointed star
      } else if (innerDiamond) {
        r = 228;
        g = 172;
        b = 48; // #e4ac30 ochre-gold inner diamond
      } else if (outerDiamond) {
        r = 234;
        g = 226;
        b = 210; // #eae2d2 woven ivory outer diamond
      } else if (zigzag) {
        r = 224;
        g = 168;
        b = 46; // #e0a82e serrated zigzag weave
      }
      const idx = (py * size + px) * 4;
      data[idx] = clampByte(r * weave);
      data[idx + 1] = clampByte(g * weave);
      data[idx + 2] = clampByte(b * weave);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = MAX_ANISO(renderer);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}


export function createFilmstripArchivalTexture(
  renderer?: THREE.WebGLRenderer,
  variant = 0
): THREE.DataTexture {
  const w = 256;
  const h = 1024;
  const data = new Uint8Array(w * h * 4);
  // FIX HV07-2: Crisp high-contrast silver-gelatin BLACK & WHITE documentary photographs framed inside glowing fiery red-orange 35mm sprocket rails (ref 11!)
  const tones: Array<[number, number, number]> = [
    [242, 244, 248],
    [234, 236, 240],
    [246, 246, 246],
    [230, 234, 238]
  ];
  const [tr, tg, tb] = tones[Math.abs(variant) % tones.length];

  for (let py = 0; py < h; py++) {
    const v = py / h;
    const frameFloat = v * 5.0;
    const frameIdx = Math.floor(frameFloat);
    const fv = frameFloat - frameIdx;
    const isFrameBar = fv < 0.055 || fv > 0.945;
    const isInnerBorder = (fv >= 0.055 && fv < 0.072) || (fv <= 0.945 && fv > 0.928);
    for (let px = 0; px < w; px++) {
      const u = px / w;
      const inMargin = u < 0.15 || u > 0.85;
      const inOuterGlowRim = u < 0.028 || u > 0.972 || (u > 0.132 && u < 0.15) || (u > 0.85 && u < 0.868);
      const sprockU = (u > 0.042 && u < 0.118) || (u > 0.882 && u < 0.958);
      const sprockV = ((fv * 4.0) % 1.0) > 0.24 && ((fv * 4.0) % 1.0) < 0.74;
      const sprocket = sprockU && sprockV;
      const idx = (py * w + px) * 4;

      if (sprocket) {
        // Crisp black rectangular 35mm sprocket perforation holes
        data[idx] = 14;
        data[idx + 1] = 10;
        data[idx + 2] = 8;
        data[idx + 3] = 255;
      } else if (inOuterGlowRim || isInnerBorder) {
        // Glowing vibrant amber-orange 35mm filmstrip rail borders (ref 11_historical_filmstrip.jpg)
        data[idx] = 252;
        data[idx + 1] = 148;
        data[idx + 2] = 46;
        data[idx + 3] = 255;
      } else if (isFrameBar) {
        data[idx] = 28;
        data[idx + 1] = 19;
        data[idx + 2] = 13;
        data[idx + 3] = 255;
      } else if (inMargin) {
        // Warm luminous orange-amber sprocket track strip
        data[idx] = 216;
        data[idx + 1] = 104;
        data[idx + 2] = 32;
        data[idx + 3] = 255;
      } else {
        // Distinct high-contrast archival documentary scenes per variant
        const fu = (u - 0.15) / 0.70;
        const grain = 0.035 * Math.sin(px * 2.7 + py * 1.9 + variant * 5.3);
        let lum = 0.88 + grain;
        const vMode = Math.abs(variant) % 4;
        if (vMode === 0) {
          // Variant 0: Northern karst & marching soldiers with rifles & flag
          const horizon = 0.34 + 0.08 * Math.sin(fu * 7.0 + frameIdx * 1.9);
          const ridge = horizon + 0.20 * Math.exp(-Math.pow((fu - 0.5) * 2.8, 2.0));
          const soldier1 = Math.abs(fu - 0.34 - (frameIdx % 2) * 0.08) < 0.055 && fv < 0.68 && fv > 0.14;
          const head1 = Math.hypot((fu - 0.34 - (frameIdx % 2) * 0.08) * 1.6, fv - 0.71) < 0.045;
          const soldier2 = Math.abs(fu - 0.58) < 0.05 && fv < 0.62 && fv > 0.14;
          const head2 = Math.hypot((fu - 0.58) * 1.6, fv - 0.65) < 0.042;
          const flag = fu > 0.60 && fu < 0.84 && fv > 0.68 && fv < 0.84;
          const pole = Math.abs(fu - 0.60) < 0.015 && fv > 0.18 && fv < 0.86;
          lum = soldier1 || head1 || soldier2 || head2 || pole ? 0.14 : flag ? 0.34 : fv < horizon ? 0.30 : fv < ridge ? 0.50 : 0.90 + grain;
        } else if (vMode === 1) {
          // Variant 1: Imperial citadel arches, multi-tier pagoda roofs & banner
          const roof1 = fv > 0.56 && fv < 0.68 && Math.abs(fu - 0.5) < 0.38 - (fv - 0.56) * 1.75;
          const roof2 = fv >= 0.68 && fv < 0.80 && Math.abs(fu - 0.5) < 0.25 - (fv - 0.68) * 1.55;
          const finial = Math.abs(fu - 0.5) < 0.02 && fv >= 0.80 && fv < 0.88;
          const wall = fv > 0.18 && fv <= 0.56 && Math.abs(fu - 0.5) < 0.33;
          const archVoid =
            fv > 0.18 && fv < 0.45 && Math.hypot((fu - 0.5) * 2.1, (fv - 0.20) * 1.55) < 0.23;
          lum = archVoid ? 0.12 : roof1 || roof2 || finial ? 0.22 : wall ? 0.48 : fv <= 0.18 ? 0.34 : 0.90 + grain;
        } else if (vMode === 2) {
          // Variant 2: Historic river bridge, sampans & karst peaks reflection
          const waterLine = 0.42;
          const arch = Math.abs(fv - (waterLine + 0.19 * Math.sin(fu * Math.PI))) < 0.042;
          const truss = fv > waterLine && fv < waterLine + 0.19 * Math.sin(fu * Math.PI) && Math.abs(((fu * 8.0) % 1.0) - 0.5) < 0.08;
          const sampan = fv > 0.23 && fv < 0.31 && Math.abs(fu - 0.34 - (frameIdx % 2) * 0.30) < 0.19;
          const karst = fv >= waterLine && fv < waterLine + 0.32 * Math.exp(-Math.pow((fu - 0.78) * 4.5, 2.0));
          const ripple = fv < waterLine ? 0.06 * Math.sin(fv * 70.0 + fu * 14.0) : 0.0;
          lum = arch || truss ? 0.16 : sampan ? 0.15 : karst ? 0.40 : fv < waterLine ? 0.50 + ripple : 0.88 + grain;
        } else {
          // Variant 3: Celebration flags, radiant sunbeams & heritage crowd
          const sunDist = Math.hypot(fu - 0.5, fv - 0.68);
          const rays = Math.sin(Math.atan2(fv - 0.68, fu - 0.5) * 14.0 + frameIdx) > 0.22;
          const flag = fv > 0.46 && fv < 0.76 && fu > 0.24 && fu < 0.58;
          const pole = Math.abs(fu - 0.24) < 0.02 && fv > 0.15 && fv < 0.82;
          const crowd = fv < 0.32 + 0.065 * Math.sin(fu * 22.0 + frameIdx);
          lum = pole ? 0.14 : crowd ? 0.20 : flag ? 0.34 : sunDist < 0.13 ? 0.98 : rays ? 0.80 : 0.64 + grain;
        }
        data[idx] = clampByte(tr * lum);
        data[idx + 1] = clampByte(tg * lum);
        data[idx + 2] = clampByte(tb * lum);
        data[idx + 3] = 255;
      }
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = MAX_ANISO(renderer);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}


export // ---------------------------------------------------------------------------
// Macro Expansion Builders (4800m × 4800m Outer Cultural Sanctuary Ring)
// ---------------------------------------------------------------------------

function createNonLaLatticeGeometry(radius: number, height: number, ribs = 16, rings = 5): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const slantLen = Math.hypot(radius, height);
  const tilt = Math.atan2(radius, height);
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * Math.PI * 2;
    const rib = new THREE.CylinderGeometry(0.035, 0.05, slantLen, 5);
    rib.translate(0, -slantLen * 0.5, 0);
    rib.rotateZ(tilt);
    rib.rotateY(a);
    rib.translate(0, height, 0);
    parts.push(rib);
  }
  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    const ring = new THREE.TorusGeometry(radius * t, 0.04, 6, ribs * 2);
    ring.rotateX(Math.PI * 0.5);
    ring.translate(0, height * (1.0 - t), 0);
    parts.push(ring);
  }
  return mergeNormalized(parts);
}


export function createTuongVanScrollGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // FIX HV05-3: Multi-color Tường Vân cloud scrolls (fiery crimson-orange -> emerald-cobalt gradient + bright golden #ffd64a scroll borders — ref 09!)
  const puffs: Array<[number, number, number, string]> = [
    [-2.4, -0.1, 1.35, '#ff3b1a'],
    [-0.9, 0.35, 1.65, '#ff9a24'],
    [0.7, 0.72, 1.9, '#12c2dc'],
    [2.1, 0.15, 1.5, '#1b48b8'],
    [3.3, -0.25, 1.05, '#1b48b8']
  ];
  for (const [ox, oy, rad, colHex] of puffs) {
    const puff = new THREE.SphereGeometry(rad, 5, 4);
    puff.scale(1.45, 0.50, 0.38);
    puff.translate(ox, oy, 0);
    parts.push(paintGeometryVertexColor(puff, colHex));
  }
  // Carved golden spiral Tường Vân scroll curls (*viền chỉ vàng xoắn ốc*) & tapering cloud tail
  for (const [sx, sy, sr, rot] of [
    [-3.1, -0.15, 0.72, 0.4],
    [0.55, 0.92, 0.88, -0.2],
    [3.85, -0.35, 0.62, 2.4]
  ] as Array<[number, number, number, number]>) {
    const spiralOuter = new THREE.TorusGeometry(sr, 0.14, 3, 6, Math.PI * 1.45);
    spiralOuter.rotateZ(rot);
    spiralOuter.translate(sx, sy, 0.22);
    const spiralInner = new THREE.TorusGeometry(sr * 0.52, 0.10, 3, 5, Math.PI * 1.35);
    spiralInner.rotateZ(rot + 1.1);
    spiralInner.translate(sx, sy, 0.24);
    parts.push(
      paintGeometryVertexColor(spiralOuter, '#ffd64a'),
      paintGeometryVertexColor(spiralInner, '#ffe878')
    );
  }
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-3.6, -0.35, 0),
    new THREE.Vector3(-4.8, -0.15, 0),
    new THREE.Vector3(-5.8, -0.52, 0)
  ]);
  parts.push(paintGeometryVertexColor(new THREE.TubeGeometry(tailCurve, 4, 0.18, 3, false), '#ff6822'));
  return mergeNormalized(parts);
}


export function createWarJunkHullGeometry(scale: number, mastCount = 3): THREE.BufferGeometry {
  const hullParts: THREE.BufferGeometry[] = [];
  const len = 22 * scale;
  const beam = 5.2 * scale;
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-len * 0.52, 0.4 * scale);
  hullShape.quadraticCurveTo(-len * 0.25, -1.0 * scale, 0, -1.1 * scale);
  hullShape.quadraticCurveTo(len * 0.32, -0.95 * scale, len * 0.54, 0.95 * scale);
  hullShape.lineTo(len * 0.46, 1.55 * scale);
  hullShape.quadraticCurveTo(0, 0.75 * scale, -len * 0.44, 1.35 * scale);
  hullShape.closePath();
  const hull = new THREE.ExtrudeGeometry(hullShape, {
    depth: beam,
    bevelEnabled: true,
    bevelThickness: 0.18 * scale,
    bevelSize: 0.15 * scale,
    bevelSegments: 2
  });
  hull.translate(0, 0.4 * scale, -beam * 0.5);
  hullParts.push(hull);
  // Stern command castle & steering rudder
  addBoxPart(hullParts, 5.8 * scale, 2.2 * scale, beam * 0.86, -len * 0.26, 2.2 * scale, 0);
  addBoxPart(hullParts, 1.8 * scale, 3.2 * scale, 0.24 * scale, -len * 0.52, 0.2 * scale, 0);
  // Swept carved Dragon Prow (*Đầu Rồng mũi chiến thuyền*)
  const dragonNeck = new THREE.CatmullRomCurve3([
    new THREE.Vector3(len * 0.46, 1.55 * scale, 0),
    new THREE.Vector3(len * 0.56, 2.85 * scale, 0),
    new THREE.Vector3(len * 0.62, 4.15 * scale, 0)
  ]);
  hullParts.push(new THREE.TubeGeometry(dragonNeck, 10, 0.42 * scale, 8, false));
  addBoxPart(hullParts, 1.35 * scale, 0.88 * scale, 0.92 * scale, len * 0.65, 4.35 * scale, 0);
  addBoxPart(hullParts, 0.95 * scale, 0.32 * scale, 0.72 * scale, len * 0.69, 3.82 * scale, 0, 0, 0, -0.22);
  for (const s of [-1, 1]) {
    const horn = new THREE.ConeGeometry(0.11 * scale, 0.95 * scale, 5);
    horn.rotateZ(0.65);
    horn.translate(len * 0.61, 4.95 * scale, s * 0.32 * scale);
    hullParts.push(horn);
  }
  // 2–3 Masts with upper yardarms & bamboo batten spars
  const mastSpecs: Array<[number, number, number]> =
    mastCount >= 3
      ? [
        [-len * 0.22, 11.8 * scale, 6.8 * scale],
        [1.2 * scale, 16.2 * scale, 10.2 * scale],
        [len * 0.29, 11.4 * scale, 6.4 * scale]
      ]
      : [
        [-len * 0.16, 11.5 * scale, 7.2 * scale],
        [2.0 * scale, 15.2 * scale, 9.6 * scale]
      ];
  for (const [mx, mh, yardW] of mastSpecs) {
    addCylPart(hullParts, 0.16 * scale, 0.25 * scale, mh, 8, mx, mh * 0.52, 0);
    // 6 horizontal bamboo battens spanning the sail width cleanly centered at z = 0
    for (let bt = 0; bt < 6; bt++) {
      const by = mh * 0.25 + (bt / 5) * (mh * 0.68);
      addCylPart(hullParts, 0.055 * scale, 0.065 * scale, yardW, 6, mx + 0.32 * scale, by, 0, Math.PI * 0.5, 0);
    }
    // Mast rigging ropes: port & starboard shrouds anchoring masthead to hull gunwales
    for (const side of [-1, 1]) {
      for (const zOff of [-0.65 * scale, 0.65 * scale]) {
        const shroudCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(mx, mh * 0.90, 0),
          new THREE.Vector3(mx + zOff * 0.45, mh * 0.52, side * beam * 0.32),
          new THREE.Vector3(mx + zOff, 1.45 * scale, side * beam * 0.48)
        ]);
        hullParts.push(new THREE.TubeGeometry(shroudCurve, 4, 0.032 * scale, 4, false));
      }
    }
  }
  // Longitudinal fore-stay & inter-mast backstays linking all masts down to bow & stern
  const stayPts: THREE.Vector3[] = [new THREE.Vector3(len * 0.46, 1.65 * scale, 0)];
  for (let m = mastSpecs.length - 1; m >= 0; m--) {
    stayPts.push(new THREE.Vector3(mastSpecs[m][0], mastSpecs[m][1] * 0.92, 0));
  }
  stayPts.push(new THREE.Vector3(-len * 0.42, 2.8 * scale, 0));
  for (let i = 0; i < stayPts.length - 1; i++) {
    hullParts.push(
      new THREE.TubeGeometry(new THREE.LineCurve3(stayPts[i], stayPts[i + 1]), 2, 0.038 * scale, 4, false)
    );
  }
  // Raised horizontal hull plank strakes along port & starboard flanks
  for (const side of [-1, 1]) {
    for (const py of [0.35, 0.95]) {
      addBoxPart(hullParts, len * 0.84, 0.14 * scale, 0.10 * scale, 0, py * scale, side * (beam * 0.51));
    }
  }
  // Side wooden battle shields & protruding war oars
  for (const side of [-1, 1]) {
    for (let s = 0; s < 5; s++) {
      addBoxPart(
        hullParts,
        1.1 * scale,
        0.95 * scale,
        0.14 * scale,
        (-2.5 + s * 2.1) * scale,
        1.65 * scale,
        side * (beam * 0.52)
      );
      addCylPart(
        hullParts,
        0.045 * scale,
        0.065 * scale,
        4.6 * scale,
        5,
        (-2.5 + s * 2.1) * scale,
        0.65 * scale,
        side * (beam * 0.5 + 1.45 * scale),
        side * 1.15,
        0
      );
    }
  }
  return mergeNormalized(hullParts);
}


export const HOI_AN_LANTERN_PALETTE = [
  new THREE.Color('#ffb347'),
  new THREE.Color('#ffe08a'),
  new THREE.Color('#c8102e'),
  new THREE.Color('#ff7a3c'),
  new THREE.Color('#e8749a')
];
