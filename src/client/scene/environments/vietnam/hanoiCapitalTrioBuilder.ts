import * as THREE from 'three';
import {
  VietnamBuilderContext,
  applyWorldBoxUV,
  createGableRoofGeometry,
  createHueImperialHipRoofGeometry,
  createWavingSilkFlagMaterial,
  mulberry32
} from './vietnamGeometryHelpers';
import { tagMotifIds } from './vietnamMotifHelpers';
import {
  PartsBuilder,
  registerAnimatedUniform
} from '../../vietnam/geometry/PartsBuilder';

export interface HanoiCapitalTrioBuildResult {
  flagUniforms: Array<{ uTime: { value: number }; uWindSpeed?: { value: number } }>;
}

/**
 * Thủ Đô Hà Nội Capital Trio Landmark Builder (`hanoiCapitalTrioBuilder.ts`).
 *
 * Implements two monumental Hanoi heritage complexes directly on `ctx.scene`
 * with 220 distinct architectural details (`NB-001..220`), zero new `MeshStandardMaterial`
 * allocations, strict shadow discipline (only 4 hero meshes cast shadows), and <= 48,000 triangles:
 *
 * 1. `BaDinhMausoleumComplex` centered at `(-940, -120)` (`NB-001..110`):
 *    - Lăng Chủ Tịch Hồ Chí Minh (3-tier granite podium, 18 square granite peristyle columns,
 *      3-stepped modernist granite attic crown, dark-crimson "CHỦ TỊCH HỒ CHÍ MINH" fascia plaque,
 *      bronze double portal doors, gold hammer-sickle & star emblems, 2 white-uniformed tiêu binh
 *      honor guards, North & South stepped Ba Đình viewing tribunes)
 *    - Quảng Trường Ba Đình (`x = -915..-855`, Đường Hùng Vương parade avenue, 192 merged
 *      vertex-colored grass grid squares `ô cỏ Ba Đình` with gravel walkways, octagonal 3-tier
 *      Cột Cờ Ba Đình + 26m tapered flagstaff & animated red silk Cờ Tổ Quốc, crystal cluster
 *      streetlamps, twin golden bamboo hedges `tre ngà`, floral parterres)
 *    - Phủ Chủ Tịch, Đường Xoài, Ao Cá & Nhà Sàn Bác Hồ (`x = -998..-960`, 3-story mustard-ochre
 *      French Renaissance palace with white rusticated arcade, Ionic pilasters, pediment, dark
 *      mansard roof & wrought-iron gate; brick Đường Xoài mango path; reflective Ao Cá pond with
 *      stone coping, wooden fish-feeding pier & cypress root knees `bụt mọc`; 2-story dark-timber
 *      Nhà Sàn on 8 grounded stilts, ground-floor meeting table & chairs, twin stairs, upper study
 *      & flush terracotta gable roof, pomelo trees >= 5m clear of all roofs)
 *
 * 2. `HanoiOperaLongBienComplex` centered at `(1040, -240)` (`NB-111..220`):
 *    - Nhà Hát Lớn Hà Nội at `(1005, -240)` (1911 Palais-Garnier Beaux-Arts facade, stepped granite
 *      parvis stairs, 5-arch rusticated ground loggia, 6 pairs of fluted white Ionic columns,
 *      sculpted triangular pediment & balustrade cornice, cream-yellow & white plaster walls, green
 *      louvered arched windows, 3 dark-slate French mansard domes with flush gilded bronze lantern
 *      finials, warm glowing foyer windows, Quảng Trường Cách Mạng Tháng Tám circular fountain
 *      island, Parisian cast-iron lamps, benches & vintage cyclos)
 *    - Cầu Long Biên Lịch Sử at `(1068, -240)` spanning `z = -315..-165` (`150m` long over Sông Hồng
 *      river channel & green Bãi Giữa alluvial sandbar, 8 deep-grounded masonry cutwater stone piers,
 *      9 cantilevered weathered-steel truss spans with undulating dragon-spine silhouette, full
 *      node-locked X-bracing & overhead tie-beams, central wooden-sleeper railway with vintage
 *      green-and-crimson Đầu Máy & Toa Tàu Hà Nội train crossing mid-bridge, flanking cantilever
 *      walkways with iron railings, "1899-1902 DAYDÉ & PILLÉ" portal girder plaque, iron stepped
 *      stair down to Bãi Giữa banana/corn garden, and 2 moored Red River wooden boats)
 */

type FlagUniformEntry = { uTime: { value: number }; uWindSpeed?: { value: number } };

const GLYPH_STROKES: Record<string, ReadonlyArray<readonly [number, number, number, number]>> = {
  A: [
    [-0.34, 0.0, 0.16, 1.0],
    [0.34, 0.0, 0.16, 1.0],
    [0.0, 0.42, 0.68, 0.16],
    [0.0, -0.04, 0.56, 0.15]
  ],
  C: [
    [-0.34, 0.0, 0.16, 1.0],
    [0.04, 0.42, 0.68, 0.16],
    [0.04, -0.42, 0.68, 0.16]
  ],
  D: [
    [-0.34, 0.0, 0.16, 1.0],
    [-0.02, 0.42, 0.58, 0.16],
    [-0.02, -0.42, 0.58, 0.16],
    [0.32, 0.0, 0.16, 0.74]
  ],
  E: [
    [-0.34, 0.0, 0.16, 1.0],
    [0.04, 0.42, 0.68, 0.16],
    [-0.02, 0.0, 0.54, 0.15],
    [0.04, -0.42, 0.68, 0.16]
  ],
  H: [
    [-0.34, 0.0, 0.16, 1.0],
    [0.34, 0.0, 0.16, 1.0],
    [0.0, 0.0, 0.68, 0.16]
  ],
  I: [
    [0.0, 0.0, 0.18, 1.0]
  ],
  L: [
    [-0.32, 0.0, 0.16, 1.0],
    [0.04, -0.42, 0.68, 0.16]
  ],
  M: [
    [-0.38, 0.0, 0.15, 1.0],
    [0.38, 0.0, 0.15, 1.0],
    [-0.14, 0.16, 0.15, 0.58],
    [0.14, 0.16, 0.15, 0.58]
  ],
  N: [
    [-0.34, 0.0, 0.16, 1.0],
    [0.34, 0.0, 0.16, 1.0],
    [0.0, 0.04, 0.42, 0.22]
  ],
  O: [
    [-0.34, 0.0, 0.16, 1.0],
    [0.34, 0.0, 0.16, 1.0],
    [0.0, 0.42, 0.68, 0.16],
    [0.0, -0.42, 0.68, 0.16]
  ],
  P: [
    [-0.34, 0.0, 0.16, 1.0],
    [0.0, 0.42, 0.64, 0.16],
    [0.0, 0.04, 0.64, 0.15],
    [0.32, 0.23, 0.16, 0.42]
  ],
  T: [
    [0.0, 0.0, 0.18, 1.0],
    [0.0, 0.42, 0.80, 0.16]
  ],
  U: [
    [-0.34, 0.04, 0.16, 0.92],
    [0.34, 0.04, 0.16, 0.92],
    [0.0, -0.42, 0.68, 0.16]
  ],
  Y: [
    [-0.24, 0.26, 0.16, 0.48],
    [0.24, 0.26, 0.16, 0.48],
    [0.0, -0.20, 0.18, 0.60]
  ],
  '&': [
    [-0.06, 0.24, 0.48, 0.36],
    [-0.04, -0.20, 0.58, 0.44],
    [0.30, -0.22, 0.22, 0.34]
  ],
  '-': [
    [0.0, 0.0, 0.56, 0.16]
  ],
  '0': [
    [-0.32, 0.0, 0.16, 1.0],
    [0.32, 0.0, 0.16, 1.0],
    [0.0, 0.42, 0.64, 0.16],
    [0.0, -0.42, 0.64, 0.16]
  ],
  '1': [
    [0.04, 0.0, 0.18, 1.0],
    [-0.12, 0.34, 0.24, 0.15],
    [0.0, -0.42, 0.48, 0.15]
  ],
  '2': [
    [0.0, 0.42, 0.66, 0.16],
    [0.28, 0.21, 0.16, 0.42],
    [0.0, 0.0, 0.64, 0.15],
    [-0.28, -0.21, 0.16, 0.42],
    [0.0, -0.42, 0.68, 0.16]
  ],
  '8': [
    [-0.30, 0.0, 0.15, 1.0],
    [0.30, 0.0, 0.15, 1.0],
    [0.0, 0.42, 0.62, 0.15],
    [0.0, 0.0, 0.56, 0.14],
    [0.0, -0.42, 0.62, 0.15]
  ],
  '9': [
    [-0.30, 0.21, 0.15, 0.46],
    [0.30, 0.0, 0.15, 1.0],
    [0.0, 0.42, 0.62, 0.15],
    [0.0, 0.02, 0.60, 0.15],
    [0.0, -0.42, 0.62, 0.15]
  ]
};

interface GlyphToken {
  base: string;
  diacritic?: 'hook' | 'dotBelow' | 'circumflexGrave' | 'acute';
}

function add3DReliefInscription(
  pb: PartsBuilder,
  tokens: ReadonlyArray<GlyphToken | null>,
  centerX: number,
  centerY: number,
  centerZ: number,
  charHeight: number,
  depth: number,
  facing: 'east' | 'west' | 'south' | 'north'
): void {
  const charW = charHeight * 0.66;
  const step = charHeight * 0.84;
  const totalSpan = (tokens.length - 1) * step;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!tok) continue;
    const strokes = GLYPH_STROKES[tok.base];
    if (!strokes) continue;
    const offsetAlong = -totalSpan * 0.5 + i * step;

    const emitStroke = (lx: number, ly: number, lw: number, lh: number) => {
      const wSpan = lw * charW;
      const hSpan = lh * charHeight;
      if (facing === 'east') {
        // Faces +X: left-to-right runs from South (+Z) to North (-Z), i.e., -Z direction
        pb.box(depth, hSpan, wSpan, centerX, centerY + ly * charHeight, centerZ - (offsetAlong + lx * charW));
      } else if (facing === 'west') {
        // Faces -X: left-to-right runs from North (-Z) to South (+Z), i.e., +Z direction
        pb.box(depth, hSpan, wSpan, centerX, centerY + ly * charHeight, centerZ + (offsetAlong + lx * charW));
      } else if (facing === 'south') {
        // Faces +Z: left-to-right runs along +X
        pb.box(wSpan, hSpan, depth, centerX + offsetAlong + lx * charW, centerY + ly * charHeight, centerZ);
      } else {
        // Faces -Z: left-to-right runs along -X
        pb.box(wSpan, hSpan, depth, centerX - (offsetAlong + lx * charW), centerY + ly * charHeight, centerZ);
      }
    };

    for (const [sx, sy, sw, sh] of strokes) {
      emitStroke(sx, sy, sw, sh);
    }

    if (tok.diacritic === 'hook') {
      emitStroke(0.08, 0.66, 0.24, 0.14);
      emitStroke(0.16, 0.56, 0.14, 0.16);
    } else if (tok.diacritic === 'dotBelow') {
      emitStroke(0.0, -0.64, 0.18, 0.16);
    } else if (tok.diacritic === 'circumflexGrave') {
      emitStroke(-0.10, 0.62, 0.24, 0.13);
      emitStroke(0.10, 0.62, 0.24, 0.13);
      emitStroke(-0.18, 0.76, 0.22, 0.12);
    } else if (tok.diacritic === 'acute') {
      emitStroke(0.10, 0.65, 0.26, 0.14);
    }
  }
}

function getSharedVertexColorMat(
  ctx: VietnamBuilderContext,
  roughness: number,
  metalness: number,
  fallback: THREE.Material
): THREE.Material {
  if (ctx.materialLib) {
    return ctx.materialLib.getOrCreateStandard({
      color: '#ffffff',
      vertexColors: true,
      roughness,
      metalness,
      side: THREE.DoubleSide
    });
  }
  return fallback;
}

function getWavingFlagShader(
  ctx: VietnamBuilderContext,
  flagUniforms: FlagUniformEntry[],
  waveScale: number
): THREE.ShaderMaterial {
  if (ctx.sharedShaders) {
    const entry = ctx.sharedShaders.getWavingFlag({
      waveScale,
      color: '#d91619',
      showStar: true
    });
    if (!flagUniforms.includes(entry.uniforms)) {
      flagUniforms.push(entry.uniforms);
    }
    return entry.material;
  }
  const { material, uniforms } = createWavingSilkFlagMaterial({
    waveScale,
    color: '#d91619',
    showStar: true
  });
  ctx.extraMaterials.push(material);
  registerAnimatedUniform(ctx.animatedUniforms, flagUniforms, uniforms, true);
  return material;
}

function finalizeAndAddMesh(
  group: THREE.Group,
  pb: PartsBuilder,
  name: string,
  material: THREE.Material,
  castShadow = false,
  receiveShadow = true,
  worldUvScale?: number
): THREE.Mesh | null {
  const mesh = pb.buildMesh(name, material, castShadow, receiveShadow);
  if (!mesh) return null;
  if (worldUvScale && worldUvScale > 0) {
    applyWorldBoxUV(mesh.geometry, worldUvScale);
  }
  mesh.geometry.computeBoundingBox();
  mesh.geometry.computeBoundingSphere();
  group.add(mesh);
  return mesh;
}

function sampleMaxTerrain(
  ctx: VietnamBuilderContext,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  stepsX = 5,
  stepsZ = 5
): number {
  let maxH = -Infinity;
  for (let ix = 0; ix <= stepsX; ix++) {
    const x = x0 + ((x1 - x0) * ix) / stepsX;
    for (let iz = 0; iz <= stepsZ; iz++) {
      const z = z0 + ((z1 - z0) * iz) / stepsZ;
      const h = ctx.getHeight(x, z);
      if (Number.isFinite(h) && h > maxH) {
        maxH = h;
      }
    }
  }
  return Number.isFinite(maxH) ? maxH : 0;
}

function addColoredBox(
  pb: PartsBuilder,
  color: string,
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
  const g = new THREE.BoxGeometry(Math.max(0.01, w), Math.max(0.01, h), Math.max(0.01, d));
  if (rx !== 0) g.rotateX(rx);
  if (ry !== 0) g.rotateY(ry);
  if (rz !== 0) g.rotateZ(rz);
  g.translate(x, y, z);
  pb.addColored(g, color);
}

function addColoredCone(
  pb: PartsBuilder,
  color: string,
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
  const g = new THREE.ConeGeometry(Math.max(0.01, r), Math.max(0.01, h), Math.max(3, segs));
  if (rx !== 0) g.rotateX(rx);
  if (ry !== 0) g.rotateY(ry);
  if (rz !== 0) g.rotateZ(rz);
  g.translate(x, y, z);
  pb.addColored(g, color);
}

function addColoredCyl(
  pb: PartsBuilder,
  color: string,
  rTop: number,
  rBot: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  ry = 0,
  rx = 0,
  rz = 0
): void {
  const g = new THREE.CylinderGeometry(
    Math.max(0.01, rTop),
    Math.max(0.01, rBot),
    Math.max(0.01, h),
    Math.max(3, segs)
  );
  if (rx !== 0) g.rotateX(rx);
  if (ry !== 0) g.rotateY(ry);
  if (rz !== 0) g.rotateZ(rz);
  g.translate(x, y, z);
  pb.addColored(g, color);
}

function addHonorGuardFigure(
  whitePb: PartsBuilder,
  darkPb: PartsBuilder,
  goldPb: PartsBuilder,
  woodPb: PartsBuilder,
  x: number,
  feetY: number,
  z: number,
  facingYaw: number
): void {
  const cos = Math.cos(facingYaw);
  const sin = Math.sin(facingYaw);
  const lx = (ox: number, oz: number) => x + ox * cos + oz * sin;
  const lz = (ox: number, oz: number) => z - ox * sin + oz * cos;

  // Boots + white ceremonial trousers + crisp white tunic + peaked visor cap + ceremonial rifle
  for (const side of [-0.11, 0.11]) {
    darkPb.box(0.13, 0.22, 0.24, lx(side, 0.03), feetY + 0.11, lz(side, 0.03), { ry: facingYaw });
    whitePb.box(0.14, 0.68, 0.16, lx(side, 0), feetY + 0.54, lz(side, 0), { ry: facingYaw });
  }
  whitePb.box(0.42, 0.66, 0.24, x, feetY + 1.18, z, { ry: facingYaw });
  darkPb.box(0.44, 0.07, 0.26, x, feetY + 1.04, z, { ry: facingYaw });
  goldPb.box(0.10, 0.08, 0.04, lx(0, 0.13), feetY + 1.04, lz(0, 0.13), { ry: facingYaw });
  // Gold shoulder epaulets & aiguillette cord
  for (const side of [-0.18, 0.18]) {
    goldPb.box(0.12, 0.04, 0.20, lx(side, 0), feetY + 1.50, lz(side, 0), { ry: facingYaw });
    whitePb.box(0.12, 0.56, 0.13, lx(side * 1.38, 0.02), feetY + 1.20, lz(side * 1.38, 0.02), { ry: facingYaw });
  }
  // Head & white peaked cap
  whitePb.cyl(0.11, 0.10, 0.22, 5, x, feetY + 1.62, z);
  whitePb.cyl(0.17, 0.13, 0.10, 6, x, feetY + 1.76, z);
  darkPb.box(0.22, 0.03, 0.14, lx(0, 0.09), feetY + 1.72, lz(0, 0.09), { ry: facingYaw });
  goldPb.box(0.05, 0.05, 0.03, lx(0, 0.14), feetY + 1.77, lz(0, 0.14), { ry: facingYaw });
  // SKS ceremonial rifle with silver-gold bayonet held upright at right side
  woodPb.box(0.06, 0.96, 0.09, lx(0.28, 0.08), feetY + 0.58, lz(0.28, 0.08), { ry: facingYaw });
  goldPb.cyl(0.016, 0.022, 0.62, 4, lx(0.28, 0.08), feetY + 1.34, lz(0.28, 0.08));
}

function addTropicalTree(
  barkPb: PartsBuilder,
  foliagePb: PartsBuilder,
  x: number,
  groundY: number,
  z: number,
  trunkH: number,
  crownR: number,
  leafColors: readonly [string, string, string],
  fruitColor?: string
): void {
  // Deterministic per-tree PRNG for genuine organic randomness in trunk lean, branch growth & foliage
  let s = ((Math.round(x * 13.7) * 73856093) ^ (Math.round(z * 17.3) * 19349663) ^ 0x9e3779b9) >>> 0;
  const rand = (): number => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // Gently curving 2-segment organic trunk (-0.32m rooted into soil) + 4 asymmetric flared root buttresses
  const leanAng = rand() * Math.PI * 2;
  const leanAmt = trunkH * (0.04 + rand() * 0.06);
  const midX = x + Math.cos(leanAng) * leanAmt * 0.45;
  const midZ = z + Math.sin(leanAng) * leanAmt * 0.45;
  const midY = groundY + trunkH * 0.52;
  const topX = x + Math.cos(leanAng + (rand() - 0.5) * 0.6) * leanAmt;
  const topZ = z + Math.sin(leanAng + (rand() - 0.5) * 0.6) * leanAmt;
  const topY = groundY + trunkH;

  barkPb.strut(new THREE.Vector3(x, groundY - 0.32, z), new THREE.Vector3(midX, midY, midZ), trunkH * 0.068, trunkH * 0.105, 6);
  barkPb.strut(new THREE.Vector3(midX, midY - 0.08, midZ), new THREE.Vector3(topX, topY, topZ), trunkH * 0.044, trunkH * 0.068, 6);

  for (let rf = 0; rf < 4; rf++) {
    const rAng = (rf / 4) * Math.PI * 2 + (rand() - 0.5) * 0.55;
    const rReach = trunkH * (0.12 + rand() * 0.06);
    barkPb.strut(
      new THREE.Vector3(x, groundY + trunkH * (0.14 + rand() * 0.06), z),
      new THREE.Vector3(x + Math.cos(rAng) * rReach, groundY - 0.06, z + Math.sin(rAng) * rReach),
      trunkH * 0.026,
      trunkH * 0.048,
      5
    );
  }

  // 6 organic asymmetric primary boughs + forked secondary twigs + leaf sprays anchored to branch tips
  const boughCount = 6;
  const leafAnchors: Array<{ ax: number; ay: number; az: number; r: number; cIdx: number }> = [];
  for (let b = 0; b < boughCount; b++) {
    const baseAng = (b / boughCount) * Math.PI * 2 + (rand() - 0.5) * 0.65;
    const reach = crownR * (0.45 + rand() * 0.42);
    const startFrac = 0.58 + rand() * 0.34;
    const sx = THREE.MathUtils.lerp(midX, topX, Math.max(0, (startFrac - 0.5) * 2));
    const sz = THREE.MathUtils.lerp(midZ, topZ, Math.max(0, (startFrac - 0.5) * 2));
    const sy = groundY + trunkH * startFrac;
    const tipY = groundY + trunkH + crownR * (0.12 + rand() * 0.56);
    const bx = sx + Math.cos(baseAng) * reach;
    const bz = sz + Math.sin(baseAng) * reach;
    barkPb.strut(new THREE.Vector3(sx, sy, sz), new THREE.Vector3(bx, tipY, bz), trunkH * 0.020, trunkH * 0.044, 5);

    // 2 forked secondary twigs per primary bough at randomized azimuth & pitch
    for (let tw = 0; tw < 2; tw++) {
      const tFrac = 0.45 + tw * 0.32 + rand() * 0.14;
      const mx = THREE.MathUtils.lerp(sx, bx, tFrac);
      const my = THREE.MathUtils.lerp(sy, tipY, tFrac);
      const mz = THREE.MathUtils.lerp(sz, bz, tFrac);
      const subAng = baseAng + (tw === 0 ? 1 : -1) * (0.42 + rand() * 0.48);
      const subReach = crownR * (0.24 + rand() * 0.24);
      const tx = mx + Math.cos(subAng) * subReach;
      const ty = my + crownR * (0.10 + rand() * 0.28);
      const tz = mz + Math.sin(subAng) * subReach;
      barkPb.strut(new THREE.Vector3(mx, my, mz), new THREE.Vector3(tx, ty, tz), trunkH * 0.012, trunkH * 0.024, 4);
      leafAnchors.push({ ax: tx, ay: ty, az: tz, r: crownR * (0.24 + rand() * 0.14), cIdx: rand() > 0.45 ? 1 : 0 });
    }
    leafAnchors.push({ ax: bx, ay: tipY, az: bz, r: crownR * (0.28 + rand() * 0.15), cIdx: rand() > 0.35 ? 1 : 2 });
  }

  // Sunlit upper crown leader tufts
  for (let u = 0; u < 6; u++) {
    const ua = (u / 6) * Math.PI * 2 + rand() * 0.8;
    const ur = crownR * (0.10 + rand() * 0.36);
    leafAnchors.push({
      ax: topX + Math.cos(ua) * ur,
      ay: topY + crownR * (0.56 + rand() * 0.36),
      az: topZ + Math.sin(ua) * ur,
      r: crownR * (0.22 + rand() * 0.14),
      cIdx: u % 3 === 0 ? 1 : 2
    });
  }

  // 24 irregular, organically scattered multi-scale foliage clusters
  for (const a of leafAnchors) {
    const g = new THREE.IcosahedronGeometry(Math.max(0.15, a.r), 0);
    g.scale(0.82 + rand() * 0.46, 0.48 + rand() * 0.30, 0.82 + rand() * 0.46);
    g.rotateX((rand() - 0.5) * 0.7);
    g.rotateY(rand() * Math.PI * 2);
    g.rotateZ((rand() - 0.5) * 0.6);
    g.translate(a.ax, a.ay, a.az);
    foliagePb.addColored(g, leafColors[a.cIdx]);
  }

  if (fruitColor) {
    for (let f = 0; f < 5; f++) {
      const ang = (f / 5) * Math.PI * 2 + rand() * 0.6;
      addColoredBox(
        foliagePb,
        fruitColor,
        0.22,
        0.24,
        0.22,
        topX + Math.cos(ang) * crownR * (0.48 + rand() * 0.2),
        topY + crownR * (0.04 + rand() * 0.24),
        topZ + Math.sin(ang) * crownR * (0.48 + rand() * 0.2)
      );
    }
  }
}

// ============================================================================
// 1. BA ĐÌNH MAUSOLEUM, QUẢNG TRƯỜNG BA ĐÌNH & PHỦ CHỦ TỊCH COMPLEX (-940, -120)
// ============================================================================
function buildBaDinhMausoleumComplex(
  ctx: VietnamBuilderContext,
  flagUniforms: FlagUniformEntry[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'BaDinhMausoleumComplex';

  const detailIds: string[] = [];
  for (let i = 1; i <= 110; i++) {
    detailIds.push(`NB-${String(i).padStart(3, '0')}`);
  }
  group.userData = {
    landmarkId: 'hanoi.ba-dinh-complex',
    center: [-940, -120],
    detailIds
  };

  // Register exclusion halos so procedural meadow grass/trees never pierce plazas, ponds, or roofs
  ctx.exclusionCircles.push(
    { x: -940, z: -120, r: 52 },
    { x: -884, z: -120, r: 48 },
    { x: -980, z: -120, r: 44 }
  );

  // Sample terrain across the precinct so zero slope gap or hill poke-through ever occurs
  const sampledMax = sampleMaxTerrain(ctx, -1000, -854, -162, -78, 6, 6);
  const baseY = Math.max(ctx.getHeight(-940, -120), sampledMax + 0.12, 2.2);
  const plazaY = baseY - 0.08;
  const skirtDepth = 4.6;

  // Material accumulators — strictly reusing ctx.materials.* & canonical vertex-color library
  const heroGranitePb = new PartsBuilder(); // HERO 1 (castShadow = true)
  const heroPalaceOchrePb = new PartsBuilder(); // HERO 2 (castShadow = true)

  const graniteTrimPb = new PartsBuilder();
  const stonePb = new PartsBuilder();
  const whitePb = new PartsBuilder();
  const crimsonPb = new PartsBuilder();
  const darkRoofPb = new PartsBuilder();
  const terracottaPb = new PartsBuilder();
  const brickPathPb = new PartsBuilder();
  const darkWoodPb = new PartsBuilder();
  const goldPb = new PartsBuilder();
  const bronzePb = new PartsBuilder();
  const barkPb = new PartsBuilder();
  const voidPb = new PartsBuilder();
  const glowPb = new PartsBuilder();
  const silkPb = new PartsBuilder();

  const grassAndFoliageVcPb = new PartsBuilder();
  const waterVcPb = new PartsBuilder();

  // --------------------------------------------------------------------------
  // A. HO CHI MINH MAUSOLEUM (LĂNG CHỦ TỊCH HỒ CHÍ MINH) AT (-940, -120)
  //    NB-001..036: Facing East (+X) onto Đường Hùng Vương & Quảng Trường Ba Đình
  // --------------------------------------------------------------------------
  const mX = -940.0;
  const mZ = -120.0;

  // NB-001..003: Deep -4.6m granite retaining foundation skirt + ceremonial terrace deck
  graniteTrimPb.box(29.0, skirtDepth, 36.0, mX, baseY - skirtDepth * 0.5, mZ);
  graniteTrimPb.box(12.5, skirtDepth, 76.0, -920.5, plazaY - skirtDepth * 0.5, mZ);
  stonePb.box(28.4, 0.24, 35.4, mX, baseY - 0.12, mZ);

  // NB-004..006: Stepped 3-tier grey-purple & dark-red granite modernist podium
  const pod1H = 0.86;
  const pod2H = 0.84;
  const pod3H = 0.80;
  const podTopY = baseY + pod1H + pod2H + pod3H; // baseY + 2.50m
  heroGranitePb.box(25.2, pod1H, 31.2, mX, baseY + pod1H * 0.5, mZ);
  heroGranitePb.box(22.8, pod2H, 28.6, mX, baseY + pod1H + pod2H * 0.5, mZ);
  heroGranitePb.box(20.6, pod3H, 26.2, mX, baseY + pod1H + pod2H + pod3H * 0.5, mZ);

  // Dark-red porphyry horizontal podium bands & plinth coping
  crimsonPb.box(25.36, 0.16, 31.36, mX, baseY + pod1H - 0.06, mZ);
  crimsonPb.box(22.96, 0.16, 28.76, mX, baseY + pod1H + pod2H - 0.06, mZ);
  crimsonPb.box(20.76, 0.16, 26.36, mX, podTopY - 0.06, mZ);

  // Wave 19: Red porphyry recessed plinth relief panels & gilded corner studs on Mausoleum podium faces
  for (const rz of [-12.2, -8.4, 8.4, 12.2]) {
    // East (+X) lower & middle podium relief plaques flanking the grand stair cheeks
    crimsonPb.box(0.10, 0.44, 2.55, mX + 12.64, baseY + pod1H * 0.46, mZ + rz);
    graniteTrimPb.box(0.14, 0.28, 2.15, mX + 12.66, baseY + pod1H * 0.46, mZ + rz);
    crimsonPb.box(0.10, 0.42, 2.25, mX + 11.44, baseY + pod1H + pod2H * 0.46, mZ + rz * 0.92);
    graniteTrimPb.box(0.14, 0.26, 1.85, mX + 11.46, baseY + pod1H + pod2H * 0.46, mZ + rz * 0.92);
  }
  for (const sz of [-1, 1]) {
    for (const rx of [-8.4, -2.8, 2.8, 8.4]) {
      // North (-Z) and South (+Z) lower podium porphyry relief panels
      crimsonPb.box(3.4, 0.44, 0.10, mX + rx, baseY + pod1H * 0.46, mZ + sz * 15.64);
      graniteTrimPb.box(2.9, 0.28, 0.14, mX + rx, baseY + pod1H * 0.46, mZ + sz * 15.66);
      goldPb.box(0.12, 0.12, 0.16, mX + rx - 1.55, baseY + pod1H * 0.46, mZ + sz * 15.66);
      goldPb.box(0.12, 0.12, 0.16, mX + rx + 1.55, baseY + pod1H * 0.46, mZ + sz * 15.66);
    }
  }

  // NB-007..009: Grand East (+X) 9-step granite entrance stairs & flanking granite cheek blocks
  const stairSteps = 9;
  const stairW = 10.6;
  for (let s = 0; s < stairSteps; s++) {
    const stepH = (podTopY - baseY) / stairSteps;
    const sx = mX + 13.4 - s * 0.42;
    graniteTrimPb.box(0.56, stepH * (s + 1), stairW, sx, baseY + stepH * (s + 1) * 0.5, mZ);
    // Wave 29: Ceremonial crimson stair carpet runner strip centered on grand entrance flight
    const w29RunTopY = baseY + stepH * (s + 1) + 0.02;
    crimsonPb.box(0.58, 0.04, 3.4, sx, w29RunTopY, mZ);
  }
  // Wave 29: 6 Formal Sculpted Cây Vạn Tuế (Cycad) Granite Planters flanking Mausoleum forecourt
  for (const w29CySide of [-1, 1]) {
    for (const [w29CyX, w29CyZOff] of [
      [-926.6, 15.8],
      [-926.6, 18.4],
      [-928.8, 17.1]
    ] as const) {
      const w29CyZ = mZ + w29CySide * w29CyZOff;
      graniteTrimPb.cyl(0.68, 0.76, 0.54, 4, w29CyX, baseY + 0.27, w29CyZ);
      barkPb.cyl(0.14, 0.18, 0.62, 4, w29CyX, baseY + 0.78, w29CyZ);
      for (let w29Fr = 0; w29Fr < 4; w29Fr++) {
        const w29Fa = (w29Fr / 4) * Math.PI * 2 + Math.PI * 0.25;
        addColoredBox(
          grassAndFoliageVcPb,
          w29Fr % 2 === 0 ? '#235e28' : '#2f7232',
          0.92,
          0.08,
          0.26,
          w29CyX + Math.cos(w29Fa) * 0.44,
          baseY + 1.14,
          w29CyZ + Math.sin(w29Fa) * 0.44,
          -w29Fa,
          0,
          -0.28
        );
      }
    }
  }
  for (const sz of [-1, 1]) {
    graniteTrimPb.box(4.6, 1.55, 1.25, mX + 12.0, baseY + 0.775, mZ + sz * (stairW * 0.5 + 0.62));
    crimsonPb.box(4.7, 0.18, 1.35, mX + 12.0, baseY + 1.62, mZ + sz * (stairW * 0.5 + 0.62));
    // Ceremonial stone braziers atop stair cheeks (NB-009)
    bronzePb.cyl(0.42, 0.28, 0.36, 6, mX + 13.5, baseY + 1.88, mZ + sz * (stairW * 0.5 + 0.62));
    // Wave 14: Bronze stair cheek handrail + stanchion balusters & carved granite forecourt urn planters
    const railZ = mZ + sz * (stairW * 0.5 - 0.12);
    bronzePb.strut(
      new THREE.Vector3(mX + 13.55, baseY + 1.02, railZ),
      new THREE.Vector3(mX + 9.95, podTopY + 0.92, railZ),
      0.038,
      0.038,
      4
    );
    for (let rp = 0; rp < 4; rp++) {
      const t = rp / 3;
      const rx = mX + 13.45 - t * 3.45;
      const ry = baseY + 0.52 + t * (podTopY - baseY - 0.08);
      bronzePb.box(0.05, 0.92, 0.05, rx, ry, railZ);
    }
    // Formal granite ceremonial urn planters flanking East entrance forecourt
    const urnZ = mZ + sz * (stairW * 0.5 + 3.2);
    graniteTrimPb.box(1.35, 0.58, 1.35, mX + 13.2, baseY + 0.29, urnZ);
    crimsonPb.box(1.44, 0.12, 1.44, mX + 13.2, baseY + 0.62, urnZ);
    addColoredBox(grassAndFoliageVcPb, '#2e7229', 1.05, 0.32, 1.05, mX + 13.2, baseY + 0.80, urnZ);
    addColoredBox(grassAndFoliageVcPb, '#cc2828', 0.58, 0.20, 0.58, mX + 13.2, baseY + 1.00, urnZ);
  }

  // NB-010..013: Inner sanctum chamber hall (crimson-granite core + recessed gallery shadow bays)
  const colClearH = 4.50;
  const entY = podTopY + colClearH; // baseY + 7.00m
  heroGranitePb.box(14.6, colClearH + 0.16, 19.8, mX, podTopY + colClearH * 0.5, mZ);
  crimsonPb.box(14.76, colClearH - 0.30, 19.96, mX, podTopY + colClearH * 0.5, mZ);
  // Pilaster strips along inner sanctum walls
  for (let pz = -7.5; pz <= 7.51; pz += 3.75) {
    graniteTrimPb.box(14.92, colClearH, 0.44, mX, podTopY + colClearH * 0.5, mZ + pz);
  }

  // NB-014..016: 18 Square Granite Peristyle Columns around upper gallery
  //   6 on East (+X), 6 on West (-X), 3 intermediate on North (-Z), 3 intermediate on South (+Z) = 18 columns!
  //   Embedded -0.15m into podiumTopY and +0.10m flush into upper entablature!
  const colPositions: Array<[number, number]> = [];
  const colHalfX = 9.15;
  const colHalfZ = 11.60;
  for (let i = 0; i < 6; i++) {
    const cz = mZ - colHalfZ + (i * (colHalfZ * 2)) / 5;
    colPositions.push([mX + colHalfX, cz]);
    colPositions.push([mX - colHalfX, cz]);
  }
  for (let j = 1; j <= 3; j++) {
    const cx = mX - colHalfX + (j * (colHalfX * 2)) / 4;
    colPositions.push([cx, mZ - colHalfZ]);
    colPositions.push([cx, mZ + colHalfZ]);
  }
  const colTotalH = colClearH + 0.25; // -0.15m podium embed .. +0.10m entablature embed
  const colCenterY = podTopY - 0.15 + colTotalH * 0.5;
  for (const [cx, cz] of colPositions) {
    heroGranitePb.box(0.84, colTotalH, 0.84, cx, colCenterY, cz);
    graniteTrimPb.box(1.06, 0.26, 1.06, cx, podTopY + 0.13, cz);
    graniteTrimPb.box(1.02, 0.22, 1.02, cx, entY - 0.11, cz);
    // Wave 14: Chamfered vertical relief ribs & necking collar on each square granite peristyle column
    graniteTrimPb.box(0.92, colClearH - 0.65, 0.36, cx, podTopY + colClearH * 0.5, cz);
    graniteTrimPb.box(0.36, colClearH - 0.65, 0.92, cx, podTopY + colClearH * 0.5, cz);
    crimsonPb.box(0.96, 0.10, 0.96, cx, entY - 0.28, cz);
  }
  // Wave 29: Coffered transverse peristyle ceiling tie-beams joining East columns to inner sanctum
  for (let w29Bi = 0; w29Bi < 6; w29Bi++) {
    const w29Bz = mZ - colHalfZ + (w29Bi * (colHalfZ * 2)) / 5;
    graniteTrimPb.box(2.10, 0.28, 0.52, mX + 8.25, entY - 0.14, w29Bz);
  }

  // NB-017..020: Upper Entablature + 3-Stepped Flat Modernist Granite Attic Crown
  const entH = 1.28;
  heroGranitePb.box(20.4, entH, 26.0, mX, entY + entH * 0.5, mZ);
  crimsonPb.box(20.55, 0.20, 26.15, mX, entY + entH - 0.08, mZ);
  // Wave 14: Coffered entablature dentil blocks along East & West cornices + recessed granite crown ledges
  for (let dz = -11.4; dz <= 11.41; dz += 1.9) {
    graniteTrimPb.box(0.28, 0.22, 0.64, mX + 10.28, entY + 0.14, mZ + dz);
    graniteTrimPb.box(0.28, 0.22, 0.64, mX - 10.28, entY + 0.14, mZ + dz);
  }
  for (let dx = -8.4; dx <= 8.41; dx += 2.1) {
    graniteTrimPb.box(0.64, 0.22, 0.28, mX + dx, entY + 0.14, mZ - 13.08);
    graniteTrimPb.box(0.64, 0.22, 0.28, mX + dx, entY + 0.14, mZ + 13.08);
  }

  const atticBaseY = entY + entH;
  heroGranitePb.box(18.6, 0.82, 24.0, mX, atticBaseY + 0.41, mZ);
  heroGranitePb.box(16.4, 0.76, 21.6, mX, atticBaseY + 0.82 + 0.38, mZ);
  heroGranitePb.box(14.2, 0.72, 19.2, mX, atticBaseY + 1.58 + 0.36, mZ);
  graniteTrimPb.box(11.4, 0.32, 15.8, mX, atticBaseY + 2.30 + 0.16, mZ);
  // Wave 14: Stepped lotus-inspired attic coping bands & subtle crimson reveal strips
  crimsonPb.box(18.74, 0.12, 24.14, mX, atticBaseY + 0.78, mZ);
  crimsonPb.box(16.54, 0.12, 21.74, mX, atticBaseY + 1.54, mZ);
  crimsonPb.box(14.34, 0.12, 19.34, mX, atticBaseY + 2.26, mZ);

  // NB-021..022: Dark-crimson "CHỦ TỊCH HỒ CHÍ MINH" lintel fascia plaque + 3D gold relief inscription
  const plaqueX = mX + 10.28;
  const plaqueY = entY + entH * 0.52;
  crimsonPb.box(0.22, 0.94, 14.4, plaqueX, plaqueY, mZ);
  goldPb.box(0.25, 0.07, 14.6, plaqueX + 0.02, plaqueY + 0.46, mZ);
  goldPb.box(0.25, 0.07, 14.6, plaqueX + 0.02, plaqueY - 0.46, mZ);
  // Wave 14: Beveled vertical plaque end-caps & corner bronze mounting bosses
  for (const ez of [-7.28, 7.28]) {
    goldPb.box(0.26, 0.98, 0.12, plaqueX + 0.02, plaqueY, mZ + ez);
    bronzePb.cyl(0.07, 0.07, 0.12, 5, plaqueX + 0.08, plaqueY + 0.36, mZ + ez * 0.95, { rz: Math.PI * 0.5 });
    bronzePb.cyl(0.07, 0.07, 0.12, 5, plaqueX + 0.08, plaqueY - 0.36, mZ + ez * 0.95, { rz: Math.PI * 0.5 });
  }
  add3DReliefInscription(
    goldPb,
    [
      { base: 'C' },
      { base: 'H' },
      { base: 'U', diacritic: 'hook' },
      null,
      { base: 'T' },
      { base: 'I', diacritic: 'dotBelow' },
      { base: 'C' },
      { base: 'H' },
      null,
      { base: 'H' },
      { base: 'O', diacritic: 'circumflexGrave' },
      null,
      { base: 'C' },
      { base: 'H' },
      { base: 'I', diacritic: 'acute' },
      null,
      { base: 'M' },
      { base: 'I' },
      { base: 'N' },
      { base: 'H' }
    ],
    plaqueX + 0.12,
    plaqueY - 0.03,
    mZ,
    0.42,
    0.07,
    'east'
  );

  // NB-023..026: Portal vestibule, bronze double portal doors, gold Hammer-Sickle & 5-Pointed Star,
  //              warm vestibule sconce glow & 2 white-uniformed Tiêu Binh Honor Guards
  const portalFaceX = mX + 7.35;
  voidPb.box(0.45, 3.65, 3.85, portalFaceX - 0.10, podTopY + 1.825, mZ);
  graniteTrimPb.box(0.42, 3.92, 0.48, portalFaceX + 0.08, podTopY + 1.96, mZ - 2.05);
  graniteTrimPb.box(0.42, 3.92, 0.48, portalFaceX + 0.08, podTopY + 1.96, mZ + 2.05);
  graniteTrimPb.box(0.46, 0.46, 4.58, portalFaceX + 0.08, podTopY + 3.98, mZ);

  // Bronze double portal doors with raised coffered panels & ring handles
  for (const side of [-0.88, 0.88]) {
    bronzePb.box(0.16, 3.38, 1.66, portalFaceX + 0.06, podTopY + 1.69, mZ + side);
    for (const py of [0.78, 1.75, 2.72]) {
      goldPb.box(0.06, 0.62, 1.16, portalFaceX + 0.15, podTopY + py, mZ + side);
    }
    goldPb.cyl(0.11, 0.11, 0.05, 6, portalFaceX + 0.18, podTopY + 1.52, mZ + side * 0.32, { rz: Math.PI * 0.5 });
  }

  // Gold Star & Hammer-Sickle ceremonial emblems flanking upper vestibule screen
  goldPb.cyl(0.34, 0.34, 0.08, 5, portalFaceX + 0.16, podTopY + 3.98, mZ - 1.15, { rz: Math.PI * 0.5 });
  goldPb.box(0.08, 0.54, 0.10, portalFaceX + 0.16, podTopY + 3.98, mZ + 1.15, { rx: 0.72 });
  goldPb.box(0.08, 0.18, 0.28, portalFaceX + 0.16, podTopY + 4.14, mZ + 1.02, { rx: 0.72 });
  goldPb.cyl(0.24, 0.24, 0.07, 6, portalFaceX + 0.16, podTopY + 3.98, mZ + 1.22, { rz: Math.PI * 0.5 });

  // Warm interior sanctuary sconces
  for (const sz of [-3.2, 3.2]) {
    glowPb.box(0.18, 0.42, 0.24, portalFaceX + 0.16, podTopY + 2.85, mZ + sz);
  }

  // 2 White-Uniformed Honor Guards (Tiêu Binh Lăng Bác) standing on crisp red-carpet podium mats
  for (const gz of [-2.85, 2.85]) {
    crimsonPb.box(1.15, 0.08, 1.15, mX + 10.15, podTopY + 0.04, mZ + gz);
    // Wave 26: Grounded granite honor-guard podium plinth & gilded brass border trim
    graniteTrimPb.box(1.32, 0.36, 1.38, mX + 10.10, podTopY - 0.11, mZ + gz);
    goldPb.box(1.36, 0.03, 1.42, mX + 10.10, podTopY + 0.065, mZ + gz);
    addHonorGuardFigure(whitePb, darkRoofPb, goldPb, darkWoodPb, mX + 10.15, podTopY + 0.08, mZ + gz, Math.PI * 0.5);
  }

  // Wave 19: Ba Đình Ceremonial Review Podium Lectern & Twin Gooseneck Microphones on East Terrace
  const lecX = mX + 9.48;
  crimsonPb.box(1.56, 0.14, 1.96, lecX, podTopY + 0.07, mZ);
  goldPb.box(1.62, 0.04, 2.02, lecX, podTopY + 0.14, mZ);
  darkWoodPb.box(0.62, 1.06, 0.88, lecX + 0.24, podTopY + 0.67, mZ);
  crimsonPb.box(0.08, 0.92, 0.72, lecX + 0.56, podTopY + 0.68, mZ);
  goldPb.cyl(0.14, 0.14, 0.05, 5, lecX + 0.61, podTopY + 0.78, mZ, { rz: Math.PI * 0.5 });
  darkWoodPb.box(0.76, 0.08, 1.02, lecX + 0.26, podTopY + 1.24, mZ, { rz: -0.18 });
  for (const mz of [-0.22, 0.22]) {
    bronzePb.strut(
      new THREE.Vector3(lecX + 0.42, podTopY + 1.24, mZ + mz),
      new THREE.Vector3(lecX + 0.22, podTopY + 1.48, mZ + mz * 0.72),
      0.014,
      0.014,
      4
    );
    darkRoofPb.sphere(0.032, 4, 3, lecX + 0.21, podTopY + 1.49, mZ + mz * 0.72);
  }

  // Wave 19: Flanking Forecourt Honor-Guard Sentry Boxes (Bốt Gác Tiêu Binh) at x = -924.2, z = mZ ± 11.8
  for (const sz of [-1, 1]) {
    const sbX = mX + 15.8;
    const sbZ = mZ + sz * 11.8;
    // 2-step granite plinth grounded on plazaY
    graniteTrimPb.box(2.08, 0.14, 2.08, sbX, plazaY + 0.07, sbZ);
    stonePb.box(1.76, 0.12, 1.76, sbX, plazaY + 0.20, sbZ);
    // Crisp white sentry booth body with open East (-/+X) guard doorway & crimson-gold fascia band
    whitePb.box(1.38, 2.32, 1.38, sbX, plazaY + 1.42, sbZ);
    voidPb.box(0.24, 1.92, 0.84, sbX + 0.62, plazaY + 1.22, sbZ);
    // Corner white pilasters & crimson-gold honor band
    for (const cx of [-0.66, 0.66]) {
      for (const cz of [-0.66, 0.66]) {
        graniteTrimPb.box(0.16, 2.34, 0.16, sbX + cx, plazaY + 1.43, sbZ + cz);
      }
    }
    crimsonPb.box(1.48, 0.22, 1.48, sbX, plazaY + 2.40, sbZ);
    goldPb.cyl(0.11, 0.11, 0.05, 5, sbX + 0.76, plazaY + 2.40, sbZ, { rz: Math.PI * 0.5 });
    // Flush overhanging hipped sentry canopy roof + bronze finial + warm interior lamp
    terracottaPb.add(
      createHueImperialHipRoofGeometry(2.12, 2.12, 0.56, 0.56, 0.66, 0.12, 3, 2).translate(sbX, plazaY + 2.54, sbZ)
    );
    goldPb.cone(0.08, 0.26, 4, sbX, plazaY + 3.30, sbZ);
    glowPb.sphere(0.10, 4, 3, sbX + 0.54, plazaY + 2.08, sbZ);

    // Wave 26: 3-step ceremonial honor-guard review platform (bục tiêu binh danh dự) in front of each sentry box
    const w26PlatX = sbX + 2.10;
    graniteTrimPb.box(1.84, 0.14, 2.10, w26PlatX, plazaY + 0.07, sbZ);
    stonePb.box(1.46, 0.14, 1.72, w26PlatX, plazaY + 0.21, sbZ);
    graniteTrimPb.box(1.12, 0.14, 1.38, w26PlatX, plazaY + 0.35, sbZ);
    crimsonPb.box(0.92, 0.04, 1.14, w26PlatX, plazaY + 0.44, sbZ);
    goldPb.box(0.98, 0.025, 1.20, w26PlatX, plazaY + 0.43, sbZ);
  }

  // Ceremonial queue brass stanchions with red velvet ropes along East forecourt
  for (let q = -2; q <= 2; q++) {
    if (q === 0) continue;
    const qz = mZ + q * 3.4;
    goldPb.cyl(0.04, 0.06, 0.96, 5, mX + 16.2, plazaY + 0.48, qz);
    crimsonPb.box(0.06, 0.06, 2.9, mX + 16.2, plazaY + 0.84, qz - Math.sign(q) * 1.45);
  }

  // NB-027..036: North & South Stepped Viewing Tribunes (Khán Đài Ba Đình A & B)
  for (const side of [-1, 1]) {
    const tribZ = mZ + side * 26.8;
    const tribX = -937.5;
    graniteTrimPb.box(16.4, skirtDepth, 15.6, tribX, baseY - skirtDepth * 0.5, tribZ);
    // 5 stepped granite spectator seating tiers facing East (+X) onto Đường Hùng Vương
    for (let st = 0; st < 5; st++) {
      const tierW = 15.2;
      const tierD = 2.2;
      const tierH = 0.56 * (st + 1);
      const tx = tribX + 5.2 - st * 2.2;
      stonePb.box(tierD, tierH, tierW, tx, baseY + tierH * 0.5, tribZ);
      graniteTrimPb.box(0.22, 0.12, tierW, tx + 1.0, baseY + tierH + 0.06, tribZ);
    }
    // Rear modernist colonnade wall + cantilevered sun canopy roof + VIP balustrade
    const rearTop = baseY + 5.85;
    whitePb.box(1.35, 5.85, 15.4, tribX - 5.2, baseY + 2.925, tribZ);
    for (let c = -2; c <= 2; c++) {
      // Embedded -0.15m into top tier, flush into canopy soffit
      graniteTrimPb.box(0.48, 3.30, 0.48, tribX - 2.6, baseY + 2.65 + 1.50, tribZ + c * 3.2);
      // Wave 14: Recessed modernist pilasters on rear tribune wall & VIP brass front balustrade posts
      graniteTrimPb.box(0.26, 5.65, 0.42, tribX - 4.46, baseY + 2.85, tribZ + c * 3.2);
      goldPb.box(0.06, 0.88, 0.06, tribX + 6.18, baseY + 1.00, tribZ + c * 3.4);
    }
    // Wave 14: Continuous VIP brass front parapet rail, canopy fascia band & ceremonial PA speaker masts
    goldPb.box(0.07, 0.07, 14.4, tribX + 6.18, baseY + 1.44, tribZ);
    crimsonPb.box(0.18, 0.16, 16.1, tribX + 3.42, rearTop + 0.21, tribZ);
    bronzePb.cyl(0.07, 0.10, 4.4, 5, tribX + 6.6, baseY + 2.2, tribZ + side * 7.1);
    whitePb.box(0.28, 0.64, 0.24, tribX + 6.72, baseY + 4.1, tribZ + side * 7.1);
    graniteTrimPb.box(9.6, 0.42, 16.0, tribX - 1.4, rearTop + 0.21, tribZ);
    crimsonPb.box(0.16, 0.62, 6.4, tribX + 6.32, baseY + 0.88, tribZ);
    goldPb.cyl(0.18, 0.18, 0.06, 5, tribX + 6.42, baseY + 0.88, tribZ, { rz: Math.PI * 0.5 });
    // Wave 19: Tribune VIP announcer lectern & dual microphones centered on lower review tier
    darkWoodPb.box(0.48, 0.92, 0.66, tribX + 5.55, baseY + 1.02, tribZ);
    darkWoodPb.box(0.58, 0.06, 0.76, tribX + 5.58, baseY + 1.50, tribZ, { rz: -0.16 });
    bronzePb.strut(
      new THREE.Vector3(tribX + 5.72, baseY + 1.50, tribZ - 0.12),
      new THREE.Vector3(tribX + 5.56, baseY + 1.72, tribZ - 0.08),
      0.012,
      0.012,
      4
    );
    bronzePb.strut(
      new THREE.Vector3(tribX + 5.72, baseY + 1.50, tribZ + 0.12),
      new THREE.Vector3(tribX + 5.56, baseY + 1.72, tribZ + 0.08),
      0.012,
      0.012,
      4
    );
  }

  // --------------------------------------------------------------------------
  // B. QUẢNG TRƯỜNG BA ĐÌNH (`x = -915..-855, z = -158..-82`)
  //    NB-037..070: Đường Hùng Vương, 192 Grass Squares, Cột Cờ Ba Đình,
  //                 Crystal Cluster Lamps, Bamboo Hedges & Floral Parterres
  // --------------------------------------------------------------------------
  // NB-037..040: Retaining skirt under entire Ba Đình Square + Đường Hùng Vương parade avenue
  graniteTrimPb.box(64.0, skirtDepth, 78.0, -885.5, plazaY - skirtDepth * 0.5, mZ);
  // Đường Hùng Vương ceremonial granite/asphalt avenue (x = -916..-902)
  graniteTrimPb.box(14.4, 0.22, 76.8, -909.0, plazaY - 0.05, mZ);
  // Crisp white stone ceremonial parade lane markers & review line
  for (let lz = -152; lz <= -88; lz += 8) {
    whitePb.box(0.24, 0.04, 3.6, -909.0, plazaY + 0.07, lz);
  }
  stonePb.box(0.45, 0.10, 76.8, -916.1, plazaY + 0.04, mZ);
  stonePb.box(0.45, 0.10, 76.8, -901.9, plazaY + 0.04, mZ);

  // Wave 24: Đường Hùng Vương ceremonial stone bollards & lotus-carved floral urn borders
  for (const w24CurbX of [-916.1, -901.9]) {
    for (const w24BollardOffZ of [-24.5, -16.5, -8.5, 8.5, 16.5, 24.5]) {
      const w24BollardZ = mZ + w24BollardOffZ;
      graniteTrimPb.box(0.42, 0.16, 0.42, w24CurbX, plazaY + 0.08, w24BollardZ);
      stonePb.cyl(0.14, 0.17, 0.62, 5, w24CurbX, plazaY + 0.47, w24BollardZ);
      bronzePb.box(0.32, 0.07, 0.32, w24CurbX, plazaY + 0.81, w24BollardZ);
      goldPb.sphere(0.08, 4, 3, w24CurbX, plazaY + 0.90, w24BollardZ);
    }
  }
  const w24UrnCoords: ReadonlyArray<readonly [number, number, string]> = [
    [-901.5, mZ - 20.5, '#d12c2c'],
    [-901.5, mZ - 12.5, '#ebb82d'],
    [-901.5, mZ + 12.5, '#ebb82d'],
    [-901.5, mZ + 20.5, '#d12c2c'],
    [-916.4, mZ - 12.5, '#d12c2c'],
    [-916.4, mZ + 12.5, '#d12c2c']
  ];
  for (const [w24UrnX, w24UrnZ, w24BloomCol] of w24UrnCoords) {
    graniteTrimPb.box(0.86, 0.26, 0.86, w24UrnX, plazaY + 0.13, w24UrnZ);
    crimsonPb.box(0.90, 0.10, 0.90, w24UrnX, plazaY + 0.31, w24UrnZ);
    stonePb.cyl(0.46, 0.30, 0.38, 5, w24UrnX, plazaY + 0.55, w24UrnZ);
    addColoredBox(grassAndFoliageVcPb, '#2f782b', 0.62, 0.22, 0.62, w24UrnX, plazaY + 0.81, w24UrnZ);
    addColoredBox(grassAndFoliageVcPb, w24BloomCol, 0.38, 0.16, 0.38, w24UrnX, plazaY + 0.97, w24UrnZ);
  }

  // NB-041..048: Gravel grid bed + 192 Lush Green Grass Grid Squares (Ô Cỏ Ba Đình: 16 rows × 12 cols)
  addColoredBox(grassAndFoliageVcPb, '#cfc7b6', 47.6, 0.14, 71.2, -878.0, plazaY - 0.03, mZ);
  const rows = 16; // along Z (-153.6 .. -86.4)
  const cols = 12; // along X (-899.6 .. -856.4)
  const cellSpanZ = 67.2 / rows; // 4.20m
  const cellSpanX = 43.2 / cols; // 3.60m
  const padZ = cellSpanZ - 0.56; // 3.64m grass square + 0.56m gravel path
  const padX = cellSpanX - 0.54; // 3.06m grass square + 0.54m gravel path
  const lawnShades = ['#37752e', '#408236', '#316a29', '#478b3c'] as const;
  const lawnTrimShades = ['#2b5e24', '#316829'] as const;
  const randLawn = mulberry32(19450902);

  for (let r = 0; r < rows; r++) {
    const cz = -153.6 + (r + 0.5) * cellSpanZ;
    for (let c = 0; c < cols; c++) {
      const cx = -899.6 + (c + 0.5) * cellSpanX;
      // Leave clean ceremonial paved sanctuary around Cột Cờ Ba Đình at (-895.5, -120)
      if (Math.abs(cx - (-895.5)) < 4.3 && Math.abs(cz - mZ) < 4.6) {
        addColoredBox(grassAndFoliageVcPb, '#dcd5c6', padX, 0.08, padZ, cx, plazaY + 0.05, cz);
        continue;
      }
      const shadeIdx = (r + c + (randLawn() > 0.65 ? 1 : 0)) % lawnShades.length;
      // Grounded recessed darker turf base + slightly inset manicured lawn crown for crisp depth
      addColoredBox(grassAndFoliageVcPb, lawnTrimShades[(r + c) % 2], padX, 0.07, padZ, cx, plazaY + 0.045, cz);
      addColoredBox(grassAndFoliageVcPb, lawnShades[shadeIdx], padX - 0.18, 0.06, padZ - 0.18, cx, plazaY + 0.095, cz);
    }
  }

  // NB-049..056: Cột Cờ Ba Đình (Octagonal 3-Tier Stone Pedestal + 26m Tapered Flagstaff + Animated Silk Cờ Tổ Quốc)
  const fpX = -895.5;
  const fpZ = mZ;
  stonePb.cyl(3.85, 4.15, 0.62, 8, fpX, plazaY + 0.31, fpZ);
  graniteTrimPb.cyl(2.90, 3.15, 0.58, 8, fpX, plazaY + 0.91, fpZ);
  stonePb.cyl(1.95, 2.18, 0.56, 8, fpX, plazaY + 1.48, fpZ);
  // 8 carved corner stone bollards with bronze chains around Cột Cờ base
  const bollardPts: THREE.Vector3[] = [];
  for (let k = 0; k < 8; k++) {
    const ang = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const bx = fpX + Math.cos(ang) * 3.55;
    const bz = fpZ + Math.sin(ang) * 3.55;
    stonePb.box(0.26, 0.64, 0.26, bx, plazaY + 0.94, bz);
    goldPb.sphere(0.11, 5, 3, bx, plazaY + 1.30, bz);
    bollardPts.push(new THREE.Vector3(bx, plazaY + 1.12, bz));
  }
  // Wave 14: Actual bronze catenary chain links joining adjacent Cột Cờ bollards + 4 cardinal granite step flights
  for (let k = 0; k < 8; k++) {
    const a = bollardPts[k];
    const b = bollardPts[(k + 1) % 8];
    const mid = new THREE.Vector3((a.x + b.x) * 0.5, plazaY + 0.96, (a.z + b.z) * 0.5);
    bronzePb.strut(a, mid, 0.024, 0.024, 4);
    bronzePb.strut(mid, b, 0.024, 0.024, 4);
  }
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ] as const) {
    for (let st = 0; st < 3; st++) {
      const dist = 4.18 - st * 0.44;
      const sh = 0.22 * (st + 1);
      graniteTrimPb.box(
        dx !== 0 ? 0.52 : 1.55,
        sh,
        dz !== 0 ? 0.52 : 1.55,
        fpX + dx * dist,
        plazaY + sh * 0.5,
        fpZ + dz * dist
      );
    }
    // Ceremonial uplight housings aimed at Cột Cờ flagstaff
    darkRoofPb.box(0.32, 0.22, 0.32, fpX + dx * 2.25, plazaY + 1.30, fpZ + dz * 2.25);
    glowPb.box(0.20, 0.08, 0.20, fpX + dx * 2.25, plazaY + 1.44, fpZ + dz * 2.25);
  }
  // Bronze National Emblem relief plaque & molded frames on East/West pedestal faces
  for (const sx of [-1, 1]) {
    goldPb.box(0.08, 0.92, 0.92, fpX + sx * 1.98, plazaY + 1.48, fpZ);
    bronzePb.cyl(0.36, 0.36, 0.10, 6, fpX + sx * 2.02, plazaY + 1.48, fpZ, { rz: Math.PI * 0.5 });
  }

  // 26m tapered steel/white-granite flagstaff (embedded -0.40m into pedestal) + gold finial orb
  const poleBaseY = plazaY + 1.76;
  const poleH = 26.0;
  whitePb.cyl(0.11, 0.34, poleH + 0.40, 6, fpX, poleBaseY + (poleH - 0.40) * 0.5, fpZ);
  bronzePb.cyl(0.44, 0.54, 0.68, 6, fpX, poleBaseY + 0.34, fpZ);
  // Wave 14: Flagstaff bronze halyard cleat box & upper gilded finial collar rings
  bronzePb.box(0.16, 0.42, 0.24, fpX + 0.32, poleBaseY + 1.35, fpZ);
  goldPb.cyl(0.24, 0.20, 0.26, 6, fpX, poleBaseY + poleH - 0.12, fpZ);
  goldPb.sphere(0.28, 6, 4, fpX, poleBaseY + poleH + 0.22, fpZ);
  // Wave 29: Twin taut metallic halyard lines & West honor-guard flag-raising podium step
  for (const w29Hz of [-0.07, 0.07]) {
    bronzePb.strut(
      new THREE.Vector3(fpX + 0.30, poleBaseY + 1.50, fpZ + w29Hz),
      new THREE.Vector3(fpX + 0.14, poleBaseY + poleH - 0.22, fpZ + w29Hz),
      0.014,
      0.014,
      4
    );
  }
  graniteTrimPb.box(1.55, 0.24, 2.35, fpX - 4.95, plazaY + 0.12, fpZ);
  crimsonPb.box(1.22, 0.05, 1.96, fpX - 4.95, plazaY + 0.26, fpZ);
  bronzePb.cyl(0.28, 0.30, 0.14, 5, fpX, poleBaseY + 1.95, fpZ);
  bronzePb.cyl(0.22, 0.24, 0.14, 5, fpX, poleBaseY + poleH - 3.95, fpZ);

  // Animated waving red silk Cờ Tổ Quốc (5.4m × 3.6m)
  const baDinhFlagGeo = new THREE.PlaneGeometry(5.4, 3.6, 10, 6);
  baDinhFlagGeo.translate(fpX + 2.74, poleBaseY + poleH - 2.05, fpZ);
  baDinhFlagGeo.computeBoundingBox();
  baDinhFlagGeo.computeBoundingSphere();
  const baDinhFlagMat = getWavingFlagShader(ctx, flagUniforms, 1.0);
  const baDinhFlagMesh = new THREE.Mesh(baDinhFlagGeo, baDinhFlagMat);
  baDinhFlagMesh.name = 'BaDinhNationalFlag';
  baDinhFlagMesh.castShadow = false;
  baDinhFlagMesh.receiveShadow = false;
  group.add(baDinhFlagMesh);

  // NB-057..062: 8 Crystal Cluster High-Mast Plaza Streetlamps (Đèn Chùm Pha Lê Ba Đình)
  for (const side of [-1, 1]) {
    const lampZ = mZ + side * 36.6;
    for (let li = 0; li < 4; li++) {
      const lampX = -906.0 + li * 15.5;
      stonePb.cyl(0.46, 0.58, 0.72, 6, lampX, plazaY + 0.36, lampZ);
      graniteTrimPb.cyl(0.36, 0.44, 0.28, 6, lampX, plazaY + 0.84, lampZ);
      bronzePb.cyl(0.09, 0.20, 9.6, 5, lampX, plazaY + 5.4, lampZ);
      bronzePb.cyl(0.24, 0.28, 0.42, 6, lampX, plazaY + 1.18, lampZ);
      bronzePb.cyl(0.95, 0.24, 0.32, 6, lampX, plazaY + 10.1, lampZ);
      // 5 glowing lotus-crystal cluster globes per mast + Wave 14 curved lotus-arm bronze brackets
      glowPb.sphere(0.28, 5, 3, lampX, plazaY + 10.65, lampZ);
      for (let g = 0; g < 4; g++) {
        const ga = (g / 4) * Math.PI * 2 + Math.PI * 0.25;
        const gx = lampX + Math.cos(ga) * 0.74;
        const gz = lampZ + Math.sin(ga) * 0.74;
        bronzePb.strut(
          new THREE.Vector3(lampX, plazaY + 9.55, lampZ),
          new THREE.Vector3(gx, plazaY + 10.12, gz),
          0.036,
          0.044,
          4
        );
        glowPb.sphere(0.21, 5, 3, gx, plazaY + 10.35, gz);
      }
      // Wave 14: Ceremonial carved granite plaza bench beside inner Ba Đình walkways
      if (li === 1 || li === 2) {
        const benchZ = lampZ - side * 2.4;
        stonePb.box(2.15, 0.14, 0.62, lampX, plazaY + 0.46, benchZ);
        graniteTrimPb.box(0.24, 0.42, 0.54, lampX - 0.78, plazaY + 0.21, benchZ);
        graniteTrimPb.box(0.24, 0.42, 0.54, lampX + 0.78, plazaY + 0.21, benchZ);
      }
    }
  }

  const baDinhLeafPb = new PartsBuilder();
  // NB-063..070: Twin Flanks of Golden-Stem Bamboo Hedges (Tre Ngà Ba Đình) & Floral Parterres
  //   Kept at z = -160.5 and z = -79.5 (>= 7m clear of Mausoleum & Viewing Tribunes!)
  for (const side of [-1, 1]) {
    const hedgeZ = mZ + side * 40.5;
    stonePb.box(56.0, 0.42, 2.2, -886.0, plazaY + 0.21, hedgeZ);
    for (let cl = 0; cl < 14; cl++) {
      const bx = -912.0 + cl * 4.0;
      // 3 golden bamboo culms per clump + feathery botanical leafAtlas bamboo sprays (replaces legacy green cones!)
      for (let stem = -1; stem <= 1; stem++) {
        const hCulm = 4.2 + ((cl + stem + 3) % 3) * 0.55;
        goldPb.cyl(0.055, 0.075, hCulm, 4, bx + stem * 0.38, plazaY + 0.35 + hCulm * 0.5, hedgeZ + (stem % 2) * 0.22);
      }
      for (let k = 0; k < 2; k++) {
        const spray = new THREE.PlaneGeometry(2.6, 2.4);
        spray.rotateY(cl * 0.6 + k * Math.PI * 0.5);
        spray.translate(bx, plazaY + 4.85, hedgeZ);
        baDinhLeafPb.addColored(spray, k === 0 ? '#3a7830' : '#4d8e3c');
      }
    }

    // Seasonal crimson & marigold floral parterre beds along East avenue (x = -855)
    const bedZ = mZ + side * 18.0;
    stonePb.box(3.4, 0.36, 16.0, -854.5, plazaY + 0.18, bedZ);
    addColoredBox(grassAndFoliageVcPb, '#2e6e28', 2.9, 0.22, 15.4, -854.5, plazaY + 0.38, bedZ);
    addColoredBox(grassAndFoliageVcPb, '#cc2929', 1.2, 0.18, 14.2, -854.5, plazaY + 0.52, bedZ);
    addColoredBox(grassAndFoliageVcPb, '#ebba2d', 0.45, 0.22, 13.4, -854.5, plazaY + 0.60, bedZ);

    // Wave 26: Ba Đình ceremonial flower-bed granite coping borders, corner lotus plinths & hedge curbs
    graniteTrimPb.box(0.24, 0.12, 16.16, -856.12, plazaY + 0.39, bedZ);
    graniteTrimPb.box(0.24, 0.12, 16.16, -852.88, plazaY + 0.39, bedZ);
    graniteTrimPb.box(3.48, 0.12, 0.24, -854.5, plazaY + 0.39, bedZ - 7.96);
    graniteTrimPb.box(3.48, 0.12, 0.24, -854.5, plazaY + 0.39, bedZ + 7.96);
    crimsonPb.box(0.08, 0.16, 6.4, -856.24, plazaY + 0.20, bedZ - 3.8);
    crimsonPb.box(0.08, 0.16, 6.4, -856.24, plazaY + 0.20, bedZ + 3.8);
    for (const w26BedCornerX of [-856.12, -852.88]) {
      for (const w26BedCornerZ of [bedZ - 7.96, bedZ + 7.96]) {
        graniteTrimPb.box(0.42, 0.56, 0.42, w26BedCornerX, plazaY + 0.28, w26BedCornerZ);
        goldPb.cone(0.14, 0.18, 5, w26BedCornerX, plazaY + 0.65, w26BedCornerZ);
      }
    }
    // Beveled granite border coping & rhythmic pilasters along plaza-facing Tre Ngà hedge beds
    const w26HedgeFaceZ = hedgeZ - side * 1.12;
    graniteTrimPb.box(56.2, 0.12, 0.26, -886.0, plazaY + 0.44, w26HedgeFaceZ);
    for (let w26Hp = 0; w26Hp < 6; w26Hp++) {
      const w26HpX = -911.0 + w26Hp * 10.0;
      graniteTrimPb.box(0.36, 0.50, 0.34, w26HpX, plazaY + 0.25, w26HedgeFaceZ);
    }
  }

  // Ceremonial white sentry pavilions & granite perimeter bollards along Độc Lập edge
  for (const sz of [-29.5, 29.5]) {
    const pvZ = mZ + sz;
    graniteTrimPb.box(2.15, 0.16, 2.15, -915.2, plazaY + 0.08, pvZ);
    whitePb.box(1.75, 2.55, 1.75, -915.2, plazaY + 1.435, pvZ);
    // Wave 19: Recessed doorway, crimson fascia collar & gilded roof finial on outer sentry pavilions
    voidPb.box(0.24, 1.98, 0.92, -914.38, plazaY + 1.15, pvZ);
    crimsonPb.box(1.84, 0.18, 1.84, -915.2, plazaY + 2.58, pvZ);
    terracottaPb.add(
      createHueImperialHipRoofGeometry(2.35, 2.35, 0.65, 0.65, 0.68, 0.14, 3, 2).translate(-915.2, plazaY + 2.68, pvZ)
    );
    goldPb.cone(0.09, 0.28, 4, -915.2, plazaY + 3.48, pvZ);
  }
  for (let bz = -150; bz <= -90; bz += 10) {
    graniteTrimPb.cyl(0.18, 0.22, 0.78, 5, -853.2, plazaY + 0.39, bz);
  }

  // --------------------------------------------------------------------------
  // C. PHỦ CHỦ TỊCH, ĐƯỜNG XOÀI, AO CÁ & NHÀ SÀN BÁC HỒ (`x = -1000..-960`)
  //    NB-071..110: West / NW Garden Precinct behind Mausoleum
  // --------------------------------------------------------------------------
  const gardenY = baseY - 0.04;
  graniteTrimPb.box(44.0, skirtDepth, 80.0, -980.0, gardenY - skirtDepth * 0.5, -120.0);
  addColoredBox(grassAndFoliageVcPb, '#397830', 43.2, 0.10, 79.2, -980.0, gardenY - 0.03, -120.0);

  // NB-071..084: PHỦ CHỦ TỊCH (3-Story Mustard-Ochre French Renaissance Palace at (-979, -94))
  //   Facing South (+Z) toward Ao Cá & Đường Xoài
  const ppX = -979.0;
  const ppZ = -94.0;
  const ppW = 22.4;
  const ppD = 11.4;
  const ppPlinthH = 1.15;
  const ppFloor1Y = gardenY + ppPlinthH;

  stonePb.box(ppW + 1.2, ppPlinthH + 0.40, ppD + 1.2, ppX, gardenY + (ppPlinthH - 0.40) * 0.5, ppZ);
  // 3-story mustard-ochre Renaissance main block + twin projecting corner pavilions (HERO 2)
  const ppBodyH = 10.4;
  heroPalaceOchrePb.box(ppW - 5.2, ppBodyH, ppD - 0.8, ppX, ppFloor1Y + ppBodyH * 0.5, ppZ);
  for (const sx of [-1, 1]) {
    heroPalaceOchrePb.box(4.6, ppBodyH + 0.45, ppD + 0.6, ppX + sx * 8.9, ppFloor1Y + (ppBodyH + 0.45) * 0.5, ppZ);
  }

  // White rusticated ground-floor 5-arch central arcade + perron double staircase
  whitePb.box(ppW - 5.0, 0.34, ppD - 0.5, ppX, ppFloor1Y + 3.35, ppZ);
  whitePb.box(ppW + 0.4, 0.38, ppD + 0.9, ppX, ppFloor1Y + 6.95, ppZ);
  whitePb.box(ppW + 0.7, 0.48, ppD + 1.1, ppX, ppFloor1Y + ppBodyH + 0.18, ppZ);

  // Perron front steps (+Z face) + Wave 14: Flanking stone stair balustrades, globe newels & wrought-iron porte-cochère canopy
  for (let st = 0; st < 5; st++) {
    stonePb.box(7.8 - st * 0.35, ppPlinthH * ((st + 1) / 5), 0.55, ppX, gardenY + (ppPlinthH * (st + 1)) / 10, ppZ + ppD * 0.5 + 2.4 - st * 0.48);
  }
  stonePb.box(8.4, ppPlinthH, 1.4, ppX, gardenY + ppPlinthH * 0.5, ppZ + ppD * 0.5 + 0.5);
  for (const sx of [-1, 1]) {
    stonePb.box(0.46, 0.92, 0.46, ppX + sx * 4.05, gardenY + 0.46, ppZ + ppD * 0.5 + 2.55);
    bronzePb.cyl(0.08, 0.14, 0.34, 5, ppX + sx * 4.05, gardenY + 1.08, ppZ + ppD * 0.5 + 2.55);
    glowPb.sphere(0.18, 5, 3, ppX + sx * 4.05, gardenY + 1.38, ppZ + ppD * 0.5 + 2.55);
    whitePb.strut(
      new THREE.Vector3(ppX + sx * 4.05, gardenY + 0.88, ppZ + ppD * 0.5 + 2.45),
      new THREE.Vector3(ppX + sx * 4.05, ppFloor1Y + 0.72, ppZ + ppD * 0.5 + 0.25),
      0.08,
      0.08,
      4
    );
  }
  // Wave 26: Phủ Chủ Tịch classical wrought-iron Medici garden urns on grounded veranda pedestals
  const w26UrnSpots: ReadonlyArray<readonly [number, number, string]> = [
    [ppX - 4.65, -87.70, '#cc2b2b'],
    [ppX + 4.65, -87.70, '#cc2b2b'],
    [ppX - 10.95, -87.15, '#e8b62e'],
    [ppX + 10.95, -87.15, '#e8b62e']
  ];
  for (const [w26Ux, w26Uz, w26UCol] of w26UrnSpots) {
    stonePb.box(0.86, 0.24, 0.86, w26Ux, gardenY + 0.12, w26Uz);
    whitePb.box(0.66, 0.72, 0.66, w26Ux, gardenY + 0.60, w26Uz);
    stonePb.box(0.82, 0.14, 0.82, w26Ux, gardenY + 1.03, w26Uz);
    darkRoofPb.cyl(0.14, 0.24, 0.18, 5, w26Ux, gardenY + 1.19, w26Uz);
    darkRoofPb.cyl(0.36, 0.16, 0.42, 5, w26Ux, gardenY + 1.49, w26Uz);
    bronzePb.cyl(0.40, 0.36, 0.08, 5, w26Ux, gardenY + 1.72, w26Uz);
    darkRoofPb.box(0.10, 0.24, 0.06, w26Ux - 0.34, gardenY + 1.54, w26Uz);
    darkRoofPb.box(0.10, 0.24, 0.06, w26Ux + 0.34, gardenY + 1.54, w26Uz);
    addColoredCone(grassAndFoliageVcPb, '#2c7029', 0.34, 0.38, 5, w26Ux, gardenY + 1.92, w26Uz);
    addColoredBox(grassAndFoliageVcPb, w26UCol, 0.22, 0.14, 0.22, w26Ux, gardenY + 2.12, w26Uz);
  }
  // Ornate Parisian iron-and-glass porte-cochère entrance awning over central arch
  darkRoofPb.box(3.4, 0.10, 1.45, ppX, ppFloor1Y + 3.05, ppZ + (ppD - 0.8) * 0.5 + 0.78, { rx: 0.16 });
  for (const sx of [-1.45, 1.45]) {
    darkRoofPb.strut(
      new THREE.Vector3(ppX + sx, ppFloor1Y + 2.45, ppZ + (ppD - 0.8) * 0.5 + 0.08),
      new THREE.Vector3(ppX + sx, ppFloor1Y + 2.95, ppZ + (ppD - 0.8) * 0.5 + 1.35),
      0.04,
      0.04,
      4
    );
  }

  // 5 ground arcade openings + 6 white Ionic pilasters (embedded -0.15m) + green louvered French windows
  const frontZ = ppZ + (ppD - 0.8) * 0.5;
  for (let b = -2; b <= 2; b++) {
    const bx = ppX + b * 2.45;
    // Ground arcade recessed shadow arch + keystone
    voidPb.box(1.42, 2.55, 0.24, bx, ppFloor1Y + 1.28, frontZ + 0.04);
    whitePb.box(1.72, 0.34, 0.28, bx, ppFloor1Y + 2.68, frontZ + 0.08);
    whitePb.box(0.32, 0.46, 0.34, bx, ppFloor1Y + 2.78, frontZ + 0.12);

    // 2nd & 3rd floor green louvered shuttered windows + white classical pediments + Juliette iron balconies
    for (const wy of [4.95, 8.45]) {
      glowPb.box(1.06, 1.88, 0.16, bx, ppFloor1Y + wy, frontZ + 0.04);
      addColoredBox(grassAndFoliageVcPb, '#245c3c', 0.42, 1.86, 0.14, bx - 0.68, ppFloor1Y + wy, frontZ + 0.10);
      addColoredBox(grassAndFoliageVcPb, '#245c3c', 0.42, 1.86, 0.14, bx + 0.68, ppFloor1Y + wy, frontZ + 0.10);
      whitePb.box(1.56, 0.22, 0.28, bx, ppFloor1Y + wy + 1.06, frontZ + 0.10);
      // Wave 14: Molded white window sill + triangular pediment (2nd fl) / broken cornice hood (3rd fl)
      whitePb.box(1.52, 0.16, 0.26, bx, ppFloor1Y + wy - 1.00, frontZ + 0.10);
      if (wy < 6.0) {
        whitePb.add(createGableRoofGeometry(1.66, 0.34, 0.42, 0.09, 'z').translate(bx, ppFloor1Y + wy + 1.15, frontZ + 0.12));
        // Wrought-iron Juliette balcony rail on 2nd-story piano nobile windows
        darkRoofPb.box(1.46, 0.06, 0.06, bx, ppFloor1Y + wy - 0.42, frontZ + 0.28);
        for (const rbx of [-0.62, -0.22, 0.22, 0.62]) {
          darkRoofPb.box(0.04, 0.56, 0.04, bx + rbx, ppFloor1Y + wy - 0.70, frontZ + 0.28);
        }
      } else {
        whitePb.box(0.54, 0.22, 0.28, bx - 0.52, ppFloor1Y + wy + 1.24, frontZ + 0.12);
        whitePb.box(0.54, 0.22, 0.28, bx + 0.52, ppFloor1Y + wy + 1.24, frontZ + 0.12);
        goldPb.sphere(0.10, 4, 3, bx, ppFloor1Y + wy + 1.28, frontZ + 0.16);
      }
    }
  }
  // 6 white Ionic pilasters across 2nd-3rd story facade (embedded -0.15m into belt course & +0.10m into cornice)
  for (let p = 0; p < 6; p++) {
    const px = ppX - 6.125 + p * 2.45;
    whitePb.box(0.42, 7.10, 0.32, px, ppFloor1Y + 3.35 + 3.45, frontZ + 0.14);
    whitePb.box(0.58, 0.26, 0.40, px, ppFloor1Y + ppBodyH - 0.08, frontZ + 0.16);
  }
  // Corner pavilion windows & quoins
  for (const sx of [-1, 1]) {
    const cpx = ppX + sx * 8.9;
    const cpz = ppZ + (ppD + 0.6) * 0.5;
    for (const wy of [1.65, 5.05, 8.55]) {
      glowPb.box(1.24, 1.95, 0.16, cpx, ppFloor1Y + wy, cpz + 0.04);
      addColoredBox(grassAndFoliageVcPb, '#245c3c', 0.46, 1.92, 0.14, cpx - 0.78, ppFloor1Y + wy, cpz + 0.10);
      addColoredBox(grassAndFoliageVcPb, '#245c3c', 0.46, 1.92, 0.14, cpx + 0.78, ppFloor1Y + wy, cpz + 0.10);
      whitePb.box(1.80, 0.24, 0.28, cpx, ppFloor1Y + wy + 1.08, cpz + 0.10);
    }
    for (let q = 0; q < 9; q++) {
      whitePb.box(0.48, 0.56, 0.48, cpx + sx * 2.18, ppFloor1Y + 0.55 + q * 1.12, cpz - 0.08);
    }
  }

  // Sculpted central triangular Renaissance pediment + rooftop stone balustrade + steep dark-slate mansard roofs
  const ppRoofY = ppFloor1Y + ppBodyH + 0.36;
  whitePb.add(createGableRoofGeometry(8.4, 1.4, 2.15, 0.24, 'z').translate(ppX, ppRoofY - 0.06, frontZ + 0.18));
  heroPalaceOchrePb.box(6.8, 1.25, 0.85, ppX, ppRoofY + 0.56, frontZ + 0.04);
  goldPb.cyl(0.44, 0.44, 0.14, 6, ppX, ppRoofY + 0.82, frontZ + 0.54, { rx: Math.PI * 0.5 });

  // Flush dark-slate French mansard roofs (central + twin corner pavilions) + bronze cresting
  // Wave 14: Rooftop Neo-Renaissance stone balustrade parapet + mansard dormer windows (lucarnes)
  for (const sx of [-1, 1]) {
    const bxStart = ppX + sx * 4.55;
    whitePb.box(2.8, 0.16, 0.24, bxStart + sx * 1.15, ppRoofY + 0.72, frontZ + 0.22);
    for (let bp = 0; bp < 4; bp++) {
      whitePb.box(0.14, 0.68, 0.18, bxStart + sx * (bp * 0.78), ppRoofY + 0.36, frontZ + 0.22);
    }
    whitePb.box(0.42, 0.84, 0.42, ppX + sx * 6.55, ppRoofY + 0.42, frontZ + 0.22);
    whitePb.sphere(0.18, 5, 3, ppX + sx * 6.55, ppRoofY + 0.96, frontZ + 0.22);
    // Corner pavilion rooftop balustrade & lucarne dormer window
    const cpx = ppX + sx * 8.9;
    const cpFrontZ = ppZ + (ppD + 0.6) * 0.5;
    whitePb.box(4.4, 0.16, 0.24, cpx, ppRoofY + 0.74, cpFrontZ + 0.08);
    for (const offX of [-1.8, -0.6, 0.6, 1.8]) {
      whitePb.box(0.16, 0.68, 0.18, cpx + offX, ppRoofY + 0.38, cpFrontZ + 0.08);
    }
    // Mansard dormer window on corner pavilion front slope
    whitePb.box(1.18, 1.24, 0.56, cpx, ppRoofY + 1.52, cpFrontZ - 0.58);
    glowPb.box(0.76, 0.88, 0.18, cpx, ppRoofY + 1.48, cpFrontZ - 0.28);
    whitePb.add(createGableRoofGeometry(1.36, 0.64, 0.44, 0.09, 'z').translate(cpx, ppRoofY + 2.10, cpFrontZ - 0.54));
  }
  // 2 Central mansard dormers flanking the pediment
  for (const dx of [-5.2, 5.2]) {
    whitePb.box(1.12, 1.15, 0.52, ppX + dx, ppRoofY + 1.38, frontZ - 0.75);
    glowPb.box(0.72, 0.80, 0.16, ppX + dx, ppRoofY + 1.35, frontZ - 0.47);
    whitePb.add(createGableRoofGeometry(1.28, 0.58, 0.38, 0.08, 'z').translate(ppX + dx, ppRoofY + 1.92, frontZ - 0.72));
  }
  darkRoofPb.add(
    createHueImperialHipRoofGeometry(ppW - 4.4, ppD - 0.2, ppW - 8.2, ppD - 3.8, 2.85, 0.08, 4, 3).translate(ppX, ppRoofY - 0.05, ppZ)
  );
  for (const sx of [-1, 1]) {
    darkRoofPb.add(
      createHueImperialHipRoofGeometry(5.2, ppD + 1.1, 2.4, ppD - 2.2, 3.45, 0.08, 4, 3).translate(ppX + sx * 8.9, ppRoofY + 0.04, ppZ)
    );
    bronzePb.box(2.3, 0.36, 0.12, ppX + sx * 8.9, ppRoofY + 3.62, ppZ);
    goldPb.cone(0.16, 0.95, 5, ppX + sx * 8.9, ppRoofY + 4.15, ppZ);
  }
  // Palace rooftop Cờ Tổ Quốc flagpole
  whitePb.cyl(0.05, 0.08, 4.6, 5, ppX, ppRoofY + 4.9, ppZ);
  const palaceFlagGeo = new THREE.PlaneGeometry(2.1, 1.4, 8, 5);
  palaceFlagGeo.translate(ppX + 1.08, ppRoofY + 6.45, ppZ);
  palaceFlagGeo.computeBoundingBox();
  palaceFlagGeo.computeBoundingSphere();
  const palaceFlagMesh = new THREE.Mesh(palaceFlagGeo, getWavingFlagShader(ctx, flagUniforms, 0.65));
  palaceFlagMesh.name = 'PresidentialPalaceFlag';
  palaceFlagMesh.castShadow = false;
  palaceFlagMesh.receiveShadow = false;
  group.add(palaceFlagMesh);

  // NB-085..087: Ornate Wrought-Iron Ceremonial Gate (Cổng Sắt Phủ Chủ Tịch at (-961.5, -94))
  const gateX = -961.5;
  const gateZ = -94.0;
  for (const sz of [-4.2, -1.8, 1.8, 4.2]) {
    heroPalaceOchrePb.box(0.92, 3.55, 0.92, gateX, gardenY + 1.775, gateZ + sz);
    whitePb.box(1.12, 0.28, 1.12, gateX, gardenY + 3.65, gateZ + sz);
    glowPb.sphere(0.22, 5, 3, gateX, gardenY + 4.02, gateZ + sz);
  }
  // Wave 14: Open-bar Parisian wrought-iron gate leaves with gilded spear finials & horizontal lock rails
  for (const ry of [0.32, 1.48, 2.76]) {
    darkRoofPb.box(0.10, 0.12, 3.4, gateX, gardenY + ry, gateZ);
  }
  for (let p = -4; p <= 4; p++) {
    const pz = gateZ + p * 0.36;
    const picketH = 2.86 + (1 - Math.abs(p) / 5) * 0.38;
    darkRoofPb.box(0.06, picketH, 0.06, gateX, gardenY + picketH * 0.5 + 0.12, pz);
    goldPb.cone(0.055, 0.24, 4, gateX, gardenY + picketH + 0.22, pz);
  }
  for (const sideSgn of [-1, 1]) {
    const sideCenterZ = gateZ + sideSgn * 3.0;
    darkRoofPb.box(0.09, 0.10, 2.0, gateX, gardenY + 0.32, sideCenterZ);
    darkRoofPb.box(0.09, 0.10, 2.0, gateX, gardenY + 2.32, sideCenterZ);
    for (let sp = -2; sp <= 2; sp++) {
      const spz = sideCenterZ + sp * 0.38;
      darkRoofPb.box(0.055, 2.35, 0.055, gateX, gardenY + 1.28, spz);
      goldPb.cone(0.05, 0.20, 4, gateX, gardenY + 2.52, spz);
    }
  }
  goldPb.box(0.18, 0.34, 2.6, gateX, gardenY + 3.28, gateZ);
  goldPb.cyl(0.28, 0.28, 0.16, 6, gateX, gardenY + 3.62, gateZ, { rz: Math.PI * 0.5 });

  // NB-088..091: ĐƯỜNG XOÀI (Warm Red-Brick Mango Path + Whitewashed Curbs + Mango Trees >= 6.5m clear of roofs)
  brickPathPb.box(14.0, 0.14, 3.6, -969.5, gardenY + 0.08, -104.2);
  brickPathPb.box(3.6, 0.14, 39.5, -964.2, gardenY + 0.08, -123.5);
  brickPathPb.box(14.5, 0.14, 3.4, -971.0, gardenY + 0.08, -141.2);
  whitePb.box(0.22, 0.18, 39.5, -962.3, gardenY + 0.10, -123.5);
  whitePb.box(0.22, 0.18, 39.5, -966.1, gardenY + 0.10, -123.5);

  // 4 Ancient Mango Trees (Cây Xoài Đường Bác) along x = -959.2, z = -109..-133 (>= 6.8m clear of all buildings!)
  for (const mz of [-109.5, -117.5, -125.5, -133.5]) {
    addTropicalTree(
      barkPb,
      grassAndFoliageVcPb,
      -959.2,
      gardenY,
      mz,
      3.8,
      2.35,
      ['#2d6e27', '#398232', '#47943c'],
      '#e5b535'
    );
    // Wave 14: Low cast-iron garden path lanterns along Đường Xoài
    darkRoofPb.cyl(0.06, 0.09, 1.35, 5, -962.0, gardenY + 0.68, mz + 3.2);
    glowPb.sphere(0.13, 5, 3, -962.0, gardenY + 1.44, mz + 3.2);
  }
  // Wave 14: 3 Classic Hanoi garden benches along Đường Xoài facing Ao Cá
  for (const bz of [-113.5, -129.5, -137.5]) {
    darkWoodPb.box(0.54, 0.09, 1.85, -966.8, gardenY + 0.46, bz);
    darkWoodPb.box(0.09, 0.46, 1.85, -966.55, gardenY + 0.74, bz);
    stonePb.box(0.48, 0.42, 0.14, -966.8, gardenY + 0.21, bz - 0.72);
    stonePb.box(0.48, 0.42, 0.14, -966.8, gardenY + 0.21, bz + 0.72);
  }

  // NB-092..098: AO CÁ BÁC HỒ (Reflective Blue-Green Pond + Stone Coping + Fish-Feeding Pier + Cypress Knees)
  const pondX = -980.5;
  const pondZ = -122.5;
  const pondW = 21.6;
  const pondD = 18.8;
  // Stone coping curb wall around pond (with -4.0m skirt) + reflective blue-green water plane slightly above ground
  stonePb.box(pondW + 1.3, 1.2, pondD + 1.3, pondX, gardenY - 0.34, pondZ);
  stonePb.box(pondW + 1.4, 0.42, 0.68, pondX, gardenY + 0.24, pondZ - pondD * 0.5 - 0.30);
  stonePb.box(pondW + 1.4, 0.42, 0.68, pondX, gardenY + 0.24, pondZ + pondD * 0.5 + 0.30);
  stonePb.box(0.68, 0.42, pondD + 0.2, pondX - pondW * 0.5 - 0.30, gardenY + 0.24, pondZ);
  stonePb.box(0.68, 0.42, pondD + 0.2, pondX + pondW * 0.5 + 0.30, gardenY + 0.24, pondZ);

  const pondWaterY = gardenY + 0.16;
  addColoredBox(waterVcPb, '#1c6d6a', pondW, 0.12, pondD, pondX, pondWaterY - 0.04, pondZ);

  // Wooden fish-feeding pier (Cầu Gỗ Cho Cá Ăn) jutting West into Ao Cá from Đường Xoài shore
  const pierX = pondX + pondW * 0.5 - 2.1;
  const pierZ = pondZ + 3.2;
  darkWoodPb.box(5.0, 0.18, 2.35, pierX, pondWaterY + 0.34, pierZ);
  for (const px of [-2.1, 0.0, 2.1]) {
    for (const pz of [-0.98, 0.98]) {
      darkWoodPb.cyl(0.09, 0.10, 1.95, 5, pierX + px, pondWaterY - 0.15, pierZ + pz);
    }
  }
  darkWoodPb.box(4.8, 0.08, 0.09, pierX, pondWaterY + 1.06, pierZ - 1.06);
  darkWoodPb.box(4.8, 0.08, 0.09, pierX, pondWaterY + 1.06, pierZ + 1.06);
  darkWoodPb.box(0.09, 0.08, 2.20, pierX - 2.36, pondWaterY + 1.06, pierZ);
  for (const pz of [-1.06, 1.06]) {
    darkWoodPb.box(0.09, 0.72, 0.09, pierX - 2.36, pondWaterY + 0.72, pierZ + pz);
    darkWoodPb.box(0.09, 0.72, 0.09, pierX, pondWaterY + 0.72, pierZ + pz);
    // Wave 14: Intermediate pier railing balusters & mid-rail
    darkWoodPb.box(4.8, 0.05, 0.06, pierX, pondWaterY + 0.72, pierZ + pz);
    darkWoodPb.box(0.06, 0.70, 0.06, pierX - 1.18, pondWaterY + 0.72, pierZ + pz);
    darkWoodPb.box(0.06, 0.70, 0.06, pierX + 1.18, pondWaterY + 0.72, pierZ + pz);
  }
  // Wave 14: Wooden pier lantern post & floating lotus pads on Ao Cá
  darkWoodPb.cyl(0.06, 0.07, 1.65, 5, pierX - 2.36, pondWaterY + 1.15, pierZ - 1.06);
  glowPb.sphere(0.14, 5, 3, pierX - 2.36, pondWaterY + 2.04, pierZ - 1.06);
  for (const [lx, lz, hasBloom] of [
    [pondX - 6.8, pondZ - 5.2, true],
    [pondX - 5.4, pondZ - 4.1, false],
    [pondX - 7.5, pondZ + 3.4, true],
    [pondX - 6.0, pondZ + 4.8, false],
    [pondX + 3.2, pondZ - 6.4, true],
    [pondX + 4.6, pondZ - 5.5, false],
    [pondX - 2.2, pondZ + 6.2, true]
  ] as const) {
    addColoredCyl(grassAndFoliageVcPb, '#2e7d32', 0.48, 0.48, 0.04, 6, lx, pondWaterY + 0.03, lz);
    if (hasBloom) {
      silkPb.cone(0.14, 0.18, 5, lx, pondWaterY + 0.12, lz);
    }
  }
  // Golden-red carp / Cá Chép Bác Hồ swimming right at the feeding pier!
  for (let k = 0; k < 7; k++) {
    const kx = pierX - 2.9 - (k % 3) * 0.65;
    const kz = pierZ - 0.9 + k * 0.32;
    goldPb.box(0.38, 0.06, 0.13, kx, pondWaterY + 0.02, kz, { ry: (k - 3) * 0.28 });
  }

  // Pond-side Bald Cypress Root Knees (Bụt Mọc) along West & NW pond bank (x = -992.6, >= 6.5m clear of roofs!)
  for (let rk = 0; rk < 14; rk++) {
    const rkx = -992.6 - (rk % 2) * 0.65;
    const rkz = -130.5 + rk * 1.35;
    const kh = 0.42 + (rk % 3) * 0.18;
    barkPb.cone(0.14, kh + 0.20, 5, rkx, gardenY + kh * 0.5 - 0.06, rkz);
  }
  addTropicalTree(barkPb, grassAndFoliageVcPb, -995.5, gardenY, -122.5, 4.6, 2.4, ['#2b6633', '#36783d', '#458c4b']);

  // Wave 19: Ao Cá Bác Hồ Grounded Flagstone Stepping Stones & Lakeside Fish-Feeding Stone Steps
  for (const [sx, sz, rad] of [
    [-980.5, -141.6, 0.46],
    [-979.6, -140.2, 0.42],
    [-980.2, -138.8, 0.48],
    [-979.2, -137.4, 0.44],
    [-979.8, -136.0, 0.46],
    [-978.9, -134.6, 0.42],
    [-979.4, -133.2, 0.48],
    [-974.0, -133.0, 0.44],
    [-972.4, -132.4, 0.42],
    [-970.8, -131.6, 0.45]
  ] as const) {
    graniteTrimPb.cyl(rad, rad * 1.08, 0.16, 6, sx, gardenY + 0.02, sz);
  }
  // 3 broad lakeside stone steps descending to water edge along South-East Ao Cá coping
  for (let st = 0; st < 3; st++) {
    stonePb.box(1.95, 0.18, 0.44, pondX + 3.6, gardenY + 0.24 - st * 0.09, pondZ - pondD * 0.5 - 0.18 + st * 0.36);
  }
  // Mossy natural shoreline boulders along West cypress-knee bank
  for (const [bx, bz, rx, ry, rz] of [
    [-991.8, -128.4, 0.72, 0.42, 0.58],
    [-991.5, -124.2, 0.62, 0.36, 0.52],
    [-991.9, -118.6, 0.78, 0.44, 0.64],
    [-991.6, -114.8, 0.58, 0.34, 0.48]
  ] as const) {
    stonePb.box(rx, ry, rz, bx, gardenY + ry * 0.35, bz, { ry: bx * 0.7 });
  }

  // Wave 24: Ao Cá Bác Hồ South-shore wooden duck-feeding jetty with railing & twin garden stone lanterns
  const w24JettyX = -978.0;
  const w24JettyZ = -114.4;
  stonePb.box(2.20, 0.28, 0.56, w24JettyX, gardenY + 0.30, -112.55);
  darkWoodPb.box(2.10, 0.14, 3.60, w24JettyX, pondWaterY + 0.34, w24JettyZ);
  for (const w24Jpx of [-0.92, 0.92]) {
    for (const w24Jpz of [-1.55, 0.0, 1.55]) {
      darkWoodPb.cyl(0.075, 0.085, 1.35, 5, w24JettyX + w24Jpx, pondWaterY - 0.18, w24JettyZ + w24Jpz);
      darkWoodPb.box(0.08, 0.78, 0.08, w24JettyX + w24Jpx, pondWaterY + 0.78, w24JettyZ + w24Jpz);
    }
    darkWoodPb.box(0.08, 0.07, 3.22, w24JettyX + w24Jpx, pondWaterY + 1.16, w24JettyZ);
    darkWoodPb.box(0.05, 0.05, 3.22, w24JettyX + w24Jpx, pondWaterY + 0.78, w24JettyZ);
  }
  darkWoodPb.box(1.94, 0.07, 0.08, w24JettyX, pondWaterY + 1.16, w24JettyZ - 1.55);
  darkWoodPb.box(1.94, 0.05, 0.05, w24JettyX, pondWaterY + 0.78, w24JettyZ - 1.55);
  // Pair of white pond ducks gliding beside the feeding jetty tip
  for (const [w24DuckX, w24DuckZ, w24DuckYaw] of [
    [-977.35, -117.05, 0.45],
    [-978.65, -117.35, -0.35]
  ] as const) {
    whitePb.box(0.24, 0.16, 0.42, w24DuckX, pondWaterY + 0.07, w24DuckZ, { ry: w24DuckYaw });
    whitePb.box(0.14, 0.18, 0.14, w24DuckX + Math.sin(w24DuckYaw) * 0.16, pondWaterY + 0.21, w24DuckZ + Math.cos(w24DuckYaw) * 0.16, { ry: w24DuckYaw });
    goldPb.box(0.08, 0.05, 0.12, w24DuckX + Math.sin(w24DuckYaw) * 0.25, pondWaterY + 0.21, w24DuckZ + Math.cos(w24DuckYaw) * 0.25, { ry: w24DuckYaw });
  }
  // Twin carved Vietnamese garden stone lanterns (Đèn Đá Vườn Phủ Chủ Tịch)
  for (const [w24LanX, w24LanZ] of [
    [-975.8, -111.6],
    [-983.2, -133.6]
  ] as const) {
    stonePb.cyl(0.36, 0.44, 0.26, 5, w24LanX, gardenY + 0.09, w24LanZ);
    graniteTrimPb.cyl(0.14, 0.18, 0.78, 5, w24LanX, gardenY + 0.59, w24LanZ);
    stonePb.cyl(0.32, 0.22, 0.16, 5, w24LanX, gardenY + 1.04, w24LanZ);
    glowPb.cyl(0.15, 0.15, 0.28, 5, w24LanX, gardenY + 1.25, w24LanZ);
    for (const w24Mx of [-0.18, 0.18]) {
      for (const w24Mz of [-0.18, 0.18]) {
        graniteTrimPb.box(0.05, 0.30, 0.05, w24LanX + w24Mx, gardenY + 1.25, w24LanZ + w24Mz);
      }
    }
    stonePb.cone(0.46, 0.32, 5, w24LanX, gardenY + 1.55, w24LanZ);
    graniteTrimPb.sphere(0.08, 4, 3, w24LanX, gardenY + 1.75, w24LanZ);
  }

  // NB-099..110: NHÀ SÀN BÁC HỒ (Authentic 2-Story Dark-Timber Stilt House at (-980.5, -146.5))
  const nsX = -980.5;
  const nsZ = -146.5;
  const nsPatioY = gardenY + 0.14;
  const stiltTopY = nsPatioY + 2.55;

  // Grounded Bát Tràng red-brick patio plinth
  brickPathPb.box(13.8, 0.28, 8.2, nsX, nsPatioY - 0.06, nsZ);
  stonePb.box(14.2, 0.16, 8.6, nsX, gardenY + 0.04, nsZ);

  // 8 Grounded Wooden Stilts (embedded -0.25m into brick plinth, flush into upper floor beams)
  for (let ix = 0; ix < 4; ix++) {
    const sx = nsX - 5.1 + ix * 3.4;
    for (const sz of [-2.45, 2.45]) {
      stonePb.cyl(0.26, 0.30, 0.24, 6, sx, nsPatioY + 0.10, nsZ + sz);
      darkWoodPb.cyl(0.18, 0.20, 2.85, 6, sx, nsPatioY - 0.20 + 1.425, nsZ + sz);
      // Wave 14: Traditional Tày-Thái diagonal timber knee-braces (chống xiên) joining stilts to girders
      darkWoodPb.strut(
        new THREE.Vector3(sx, stiltTopY - 0.92, nsZ + sz),
        new THREE.Vector3(sx, stiltTopY - 0.14, nsZ + sz - Math.sign(sz) * 0.78),
        0.055,
        0.055,
        4
      );
      if (ix < 3) {
        darkWoodPb.strut(
          new THREE.Vector3(sx, stiltTopY - 0.88, nsZ + sz),
          new THREE.Vector3(sx + 0.76, stiltTopY - 0.14, nsZ + sz),
          0.055,
          0.055,
          4
        );
      }
    }
  }
  // Wave 14: Hanging warm ceiling lantern under open ground-floor Politburo meeting pavilion
  darkWoodPb.cyl(0.025, 0.025, 0.42, 4, nsX, stiltTopY - 0.30, nsZ);
  glowPb.sphere(0.16, 5, 3, nsX, stiltTopY - 0.56, nsZ);
  // Transverse & longitudinal timber floor girders
  for (let ix = 0; ix < 4; ix++) {
    darkWoodPb.box(0.24, 0.28, 5.8, nsX - 5.1 + ix * 3.4, stiltTopY - 0.12, nsZ);
  }
  darkWoodPb.box(12.2, 0.22, 6.2, nsX, stiltTopY + 0.05, nsZ);

  // Open ground-floor Politburo meeting table, 10 chairs & aquarium stone planter
  darkWoodPb.box(3.8, 0.10, 1.15, nsX, nsPatioY + 0.78, nsZ);
  darkWoodPb.box(0.14, 0.76, 0.90, nsX - 1.45, nsPatioY + 0.38, nsZ);
  darkWoodPb.box(0.14, 0.76, 0.90, nsX + 1.45, nsPatioY + 0.38, nsZ);
  for (let ch = 0; ch < 4; ch++) {
    const cx = nsX - 1.35 + ch * 0.90;
    for (const cz of [-0.92, 0.92]) {
      darkWoodPb.box(0.42, 0.44, 0.42, cx, nsPatioY + 0.22, nsZ + cz);
      darkWoodPb.box(0.42, 0.46, 0.08, cx, nsPatioY + 0.65, nsZ + cz + Math.sign(cz) * 0.18);
    }
  }
  for (const ex of [-2.35, 2.35]) {
    darkWoodPb.box(0.44, 0.44, 0.44, nsX + ex, nsPatioY + 0.22, nsZ);
    darkWoodPb.box(0.08, 0.48, 0.44, nsX + ex + Math.sign(ex) * 0.18, nsPatioY + 0.66, nsZ);
  }
  // Stone fish-aquarium planter box on ground patio
  stonePb.box(1.35, 0.68, 0.62, nsX + 4.2, nsPatioY + 0.34, nsZ + 1.6);

  // Wave 19: Nhà Sàn Bác Hồ Interior/Ground Study Desk, Standing Bookshelf, Reading Lamp & Bamboo Blinds (Mành Tre)
  // Summer writing desk & chair on West open stilt bay
  const deskX = nsX - 3.65;
  const deskZ = nsZ - 0.35;
  darkWoodPb.box(1.32, 0.08, 0.74, deskX, nsPatioY + 0.76, deskZ);
  for (const dx of [-0.56, 0.56]) {
    for (const dz of [-0.28, 0.28]) {
      darkWoodPb.box(0.07, 0.74, 0.07, deskX + dx, nsPatioY + 0.37, deskZ + dz);
    }
  }
  // Desk chair, stack of manuscripts/books, vintage black telephone & brass desk lamp
  darkWoodPb.box(0.42, 0.44, 0.42, deskX, nsPatioY + 0.22, deskZ + 0.62);
  darkWoodPb.box(0.42, 0.46, 0.07, deskX, nsPatioY + 0.66, deskZ + 0.80);
  whitePb.box(0.28, 0.05, 0.22, deskX - 0.18, nsPatioY + 0.82, deskZ - 0.05);
  crimsonPb.box(0.24, 0.06, 0.18, deskX + 0.32, nsPatioY + 0.83, deskZ - 0.10);
  darkRoofPb.box(0.18, 0.12, 0.16, deskX + 0.36, nsPatioY + 0.86, deskZ + 0.16);
  bronzePb.cyl(0.06, 0.08, 0.24, 5, deskX - 0.44, nsPatioY + 0.92, deskZ - 0.18);
  glowPb.cone(0.11, 0.12, 5, deskX - 0.44, nsPatioY + 1.08, deskZ - 0.18);

  // Standing wooden bookshelf (giá sách Bác Hồ) with 3 shelves & multicolored book rows
  const bkX = nsX - 3.65;
  const bkZ = nsZ - 1.92;
  darkWoodPb.box(1.48, 1.72, 0.34, bkX, nsPatioY + 0.86, bkZ);
  for (let sh = 0; sh < 3; sh++) {
    const sy = nsPatioY + 0.38 + sh * 0.46;
    darkWoodPb.box(1.42, 0.05, 0.36, bkX, sy, bkZ + 0.02);
    crimsonPb.box(0.36, 0.28, 0.22, bkX - 0.44, sy + 0.16, bkZ + 0.06);
    whitePb.box(0.32, 0.26, 0.22, bkX - 0.04, sy + 0.15, bkZ + 0.06);
    goldPb.box(0.34, 0.29, 0.22, bkX + 0.38, sy + 0.17, bkZ + 0.06);
  }

  // Twin wooden stairs with handrails ascending on East & West ends
  for (const sideX of [-1, 1]) {
    const stairBaseX = nsX + sideX * 6.55;
    const stairTopX = nsX + sideX * 5.65;
    for (let st = 0; st < 8; st++) {
      const t = (st + 0.5) / 8;
      darkWoodPb.box(
        0.34,
        0.10,
        1.25,
        stairBaseX + (stairTopX - stairBaseX) * t,
        nsPatioY + 0.20 + t * 2.35,
        nsZ + 1.35
      );
    }
    for (const rzOff of [0.72, 1.98]) {
      darkWoodPb.strut(
        new THREE.Vector3(stairBaseX, nsPatioY + 0.85, nsZ + rzOff),
        new THREE.Vector3(stairTopX, stiltTopY + 0.92, nsZ + rzOff),
        0.05,
        0.05,
        4
      );
    }
  }

  // Upper timber study & bedroom cabin + wrap-around veranda railing + warm desk lamp glow
  const cabinH = 2.48;
  darkWoodPb.box(9.6, cabinH, 4.3, nsX, stiltTopY + cabinH * 0.5, nsZ);
  // Veranda wooden balustrade + Wave 14: Mid-rail, denser pickets & built-in veranda bench
  darkWoodPb.box(12.1, 0.10, 0.10, nsX, stiltTopY + 0.92, nsZ + 3.02);
  darkWoodPb.box(12.1, 0.10, 0.10, nsX, stiltTopY + 0.92, nsZ - 3.02);
  darkWoodPb.box(12.1, 0.06, 0.07, nsX, stiltTopY + 0.48, nsZ + 3.02);
  darkWoodPb.box(12.1, 0.06, 0.07, nsX, stiltTopY + 0.48, nsZ - 3.02);
  for (let rp = -10; rp <= 10; rp++) {
    darkWoodPb.box(0.07, 0.92, 0.07, nsX + rp * 0.58, stiltTopY + 0.46, nsZ + 3.02);
    darkWoodPb.box(0.07, 0.92, 0.07, nsX + rp * 0.58, stiltTopY + 0.46, nsZ - 3.02);
  }
  // Upper study windows + warm reading lamp glow + Wave 14: Propped-open wooden louvered window shutters
  for (const wx of [-2.6, 0.0, 2.6]) {
    glowPb.box(1.10, 1.05, 0.12, nsX + wx, stiltTopY + 1.35, nsZ + 2.18);
    glowPb.box(1.10, 1.05, 0.12, nsX + wx, stiltTopY + 1.35, nsZ - 2.18);
    darkWoodPb.box(1.16, 0.08, 0.68, nsX + wx, stiltTopY + 1.88, nsZ + 2.48, { rx: 0.38 });
    darkWoodPb.box(1.16, 0.08, 0.68, nsX + wx, stiltTopY + 1.88, nsZ - 2.48, { rx: -0.38 });
    // Wave 19: Rolled bamboo sun-blinds (mành tre) tucked beneath upper veranda eaves
    goldPb.cyl(0.065, 0.065, 1.32, 5, nsX + wx, stiltTopY + 2.28, nsZ + 2.86, { rz: Math.PI * 0.5 });
    goldPb.cyl(0.065, 0.065, 1.32, 5, nsX + wx, stiltTopY + 2.28, nsZ - 2.86, { rz: Math.PI * 0.5 });
  }
  // Wave 19: Built-in low wooden study bench along South upper veranda
  darkWoodPb.box(2.4, 0.08, 0.44, nsX, stiltTopY + 0.44, nsZ + 2.66);
  darkWoodPb.box(0.10, 0.42, 0.38, nsX - 0.96, stiltTopY + 0.21, nsZ + 2.66);
  darkWoodPb.box(0.10, 0.42, 0.38, nsX + 0.96, stiltTopY + 0.21, nsZ + 2.66);
  // Upper veranda corner posts supporting roof eaves flush
  for (const sx of [-5.8, -2.0, 2.0, 5.8]) {
    for (const sz of [-2.95, 2.95]) {
      darkWoodPb.box(0.16, cabinH + 0.12, 0.16, nsX + sx, stiltTopY + cabinH * 0.5, nsZ + sz);
    }
  }

  // Flush terracotta 2-slope pitched gable roof (`createGableRoofGeometry` seated flush on cabin eaves!)
  terracottaPb.add(
    createGableRoofGeometry(13.4, 7.4, 2.05, 0.18, 'x').translate(nsX, stiltTopY + cabinH - 0.05, nsZ)
  );
  // Wave 14: Terracotta ridge cap beam & traditional Vietnamese gable ridge end-finials
  terracottaPb.box(13.5, 0.22, 0.26, nsX, stiltTopY + cabinH + 2.02, nsZ);
  for (const sx of [-6.68, 6.68]) {
    terracottaPb.cone(0.16, 0.42, 4, nsX + sx, stiltTopY + cabinH + 2.24, nsZ);
  }
  // Timber gable triangles closing East & West ends flush under pitched roof
  darkWoodPb.cone(3.55, 1.95, 3, nsX - 4.78, stiltTopY + cabinH + 0.92, nsZ, { ry: Math.PI * 0.5 });
  darkWoodPb.cone(3.55, 1.95, 3, nsX + 4.78, stiltTopY + cabinH + 0.92, nsZ, { ry: -Math.PI * 0.5 });

  // Red Hibiscus hedge (Hàng Râm Bụt) + 2 Pomelo Trees (Cây Bưởi Bác Hồ, >= 8.5m clear of Nhà Sàn roof!)
  addColoredBox(grassAndFoliageVcPb, '#2c722a', 14.0, 0.95, 0.85, nsX, gardenY + 0.48, -155.2);
  for (let hb = -6; hb <= 6; hb += 2) {
    silkPb.sphere(0.16, 4, 3, nsX + hb * 1.05, gardenY + 0.98, -155.2);
  }
  addTropicalTree(
    barkPb,
    grassAndFoliageVcPb,
    -996.2, // |-996.2 - (-987.2)| = 9.0m >= 5.0m clear of Nhà Sàn roof!
    gardenY,
    -146.5,
    3.4,
    2.05,
    ['#367d2c', '#459138', '#56a346'],
    '#dce35b'
  );
  addTropicalTree(
    barkPb,
    grassAndFoliageVcPb,
    -964.0, // |-964.0 - (-973.8)| = 9.8m >= 5.0m clear of Nhà Sàn roof!
    gardenY,
    -147.0,
    3.5,
    2.10,
    ['#367d2c', '#459138', '#56a346'],
    '#dce35b'
  );

  // Finalize BaDinhMausoleumComplex merged meshes (ONLY 2 hero meshes have castShadow = true!)
  const matVcGrass = getSharedVertexColorMat(
    ctx,
    0.75,
    0.0,
    ctx.materials.jadeRoof ?? ctx.materials.stone
  );
  const matVcWater = getSharedVertexColorMat(
    ctx,
    0.30,
    0.15,
    ctx.materials.bronzePatina ?? ctx.materials.granite
  );

  finalizeAndAddMesh(group, heroGranitePb, 'BaDinhMausoleumHeroGranite', ctx.materials.granite, true, true, 2.8);
  finalizeAndAddMesh(
    group,
    heroPalaceOchrePb,
    'PresidentialPalaceHeroOchre',
    ctx.materials.yellowOchrePlaster,
    true,
    true,
    2.6
  );

  finalizeAndAddMesh(group, graniteTrimPb, 'BaDinhGranitePlazasAndTrim', ctx.materials.granite, false, true, 3.2);
  finalizeAndAddMesh(group, stonePb, 'BaDinhStoneTerracesAndCoping', ctx.materials.stone, false, true, 2.6);
  finalizeAndAddMesh(group, whitePb, 'BaDinhWhiteArchitecturalTrim', ctx.materials.whitePlaster, false, true, 2.4);
  finalizeAndAddMesh(group, crimsonPb, 'BaDinhCrimsonGraniteBands', ctx.materials.crimsonLacquer, false, true, 2.2);
  finalizeAndAddMesh(group, darkRoofPb, 'BaDinhMansardSlateAndIron', ctx.materials.darkRoof, false, true, 2.2);
  finalizeAndAddMesh(group, terracottaPb, 'BaDinhNhaSanTerracottaRoofs', ctx.materials.terracottaRoof, false, true);
  finalizeAndAddMesh(
    group,
    brickPathPb,
    'BaDinhDuongXoaiBrickWalk',
    ctx.materials.marseilleBrick ?? ctx.materials.terracottaRoof,
    false,
    true,
    1.8
  );
  finalizeAndAddMesh(
    group,
    darkWoodPb,
    'BaDinhNhaSanTimberStructure',
    ctx.materials.darkIronwood ?? ctx.materials.darkWood,
    false,
    true,
    1.8
  );
  finalizeAndAddMesh(group, goldPb, 'BaDinhGildedEmblemsAndBamboo', ctx.materials.gold, false, false);
  finalizeAndAddMesh(group, bronzePb, 'BaDinhBronzeDoorsAndMasts', ctx.materials.bronze, false, true);
  finalizeAndAddMesh(group, barkPb, 'BaDinhTrunksAndCypressKnees', ctx.materials.bark, false, true, 1.5);
  finalizeAndAddMesh(group, voidPb, 'BaDinhPortalShadowRecesses', ctx.materials.darkVoid, false, false);
  finalizeAndAddMesh(
    group,
    glowPb,
    'BaDinhCrystalLampsAndWindows',
    ctx.materials.lanternCore ?? ctx.materials.lanternSilk,
    false,
    false
  );
  // Round 42: Lush Hanoi Vườn Bách Thảo & Phủ Chủ Tịch Botanical Shade Trees framing Lăng Chủ Tịch Hồ Chí Minh (0 new materials!)
  const bdUp = new THREE.Vector3(0, 1, 0);
  const addBaDinhParkTree = (tx: number, tz: number, height: number, seed: number) => {
    const r = mulberry32(seed);
    const ty = ctx.getHeight(tx, tz);
    const p0 = new THREE.Vector3(tx, ty - 0.5, tz);
    const pFork = new THREE.Vector3(tx + (r() - 0.5) * 0.4, ty + height * 0.46, tz + (r() - 0.5) * 0.4);
    barkPb.strut(p0, pFork, height * 0.022, height * 0.036, 5);
    const palette = ['#214b22', '#2d5e28', '#3a7130', '#488138'];
    const addSpray = (sx: number, sy: number, sz: number, span: number, hex: string) => {
      const yaw0 = r() * Math.PI;
      for (let k = 0; k < 2; k++) {
        const pl = new THREE.PlaneGeometry(span, span * 0.84);
        pl.rotateX((r() - 0.5) * 0.25);
        pl.rotateY(yaw0 + k * Math.PI * 0.5);
        pl.translate(sx, sy, sz);
        baDinhLeafPb.addColored(pl, hex);
      }
      const cap = new THREE.PlaneGeometry(span * 0.92, span * 0.92);
      cap.rotateX(-Math.PI * 0.5);
      cap.translate(sx, sy + span * 0.14, sz);
      baDinhLeafPb.addColored(cap, hex);
    };
    const baseYaw = r() * Math.PI * 2;
    for (let b = 0; b < 3; b++) {
      const ang = baseYaw + (b / 3) * Math.PI * 2 + (r() - 0.5) * 0.4;
      const reach = height * (0.28 + r() * 0.10);
      const pTip = new THREE.Vector3(pFork.x + Math.cos(ang) * reach, ty + height * (0.74 + r() * 0.14), pFork.z + Math.sin(ang) * reach);
      barkPb.strut(pFork, pTip, height * 0.010, height * 0.020, 4);
      addSpray(pTip.x, pTip.y, pTip.z, height * 0.38, palette[Math.floor(r() * palette.length)]);
    }
    addSpray(pFork.x, ty + height * 0.88, pFork.z, height * 0.44, palette[2]);
  };
  const baDinhBackdropTrees: Array<[number, number, number]> = [
    // Lush park canopy behind South & North viewing tribunes & Lăng Bác
    [-932.0, -162.0, 14.5],
    [-944.0, -168.0, 16.0],
    [-958.0, -158.0, 16.5],
    [-968.0, -144.0, 17.5],
    [-974.0, -126.0, 18.0],
    [-974.0, -110.0, 17.8],
    [-968.0, -94.0, 17.0],
    [-956.0, -82.0, 16.2],
    [-944.0, -72.0, 15.5],
    [-930.0, -76.0, 14.2],
    [-918.0, -164.0, 13.8],
    [-916.0, -76.0, 13.5],
    [-984.0, -152.0, 18.5],
    [-986.0, -134.0, 19.0],
    [-986.0, -104.0, 18.8],
    [-982.0, -86.0, 18.0]
  ];
  baDinhBackdropTrees.forEach(([tx, tz, th], idx) => {
    addBaDinhParkTree(tx, tz, th, 16200 + idx * 29);
  });
  void bdUp;
  const baDinhLeafMat =
    ctx.materialLib?.getOrCreateStandard({
      map: ctx.pbr.leafAtlas,
      alphaTest: 0.42,
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.02,
      side: THREE.DoubleSide
    }) ?? ctx.materials.bark;

  finalizeAndAddMesh(group, silkPb, 'BaDinhHibiscusBlossoms', ctx.materials.lanternSilk, false, false);
  finalizeAndAddMesh(group, grassAndFoliageVcPb, 'BaDinhGrassGridMesh', matVcGrass, false, true);
  finalizeAndAddMesh(group, baDinhLeafPb, 'BaDinhBotanicalParkCanopy', baDinhLeafMat, false, false);
  finalizeAndAddMesh(group, waterVcPb, 'BaDinhAoCaWaterMesh', matVcWater, false, true);

  tagMotifIds(group, ['HV-A04', 'HV-D01', 'HV-I01', 'NB-001', 'NB-050', 'NB-100', 'NB-110']);
  ctx.scene.add(group);
  return group;
}

// ============================================================================
// 2. HANOI OPERA HOUSE & LONG BIÊN BRIDGE COMPLEX (1040, -240)
// ============================================================================
function buildHanoiOperaLongBienComplex(
  ctx: VietnamBuilderContext,
  flagUniforms: FlagUniformEntry[]
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'HanoiOperaLongBienComplex';

  const detailIds: string[] = [];
  for (let i = 111; i <= 220; i++) {
    detailIds.push(`NB-${String(i).padStart(3, '0')}`);
  }
  group.userData = {
    landmarkId: 'hanoi.opera-long-bien-complex',
    center: [1040, -240],
    detailIds
  };

  // Register exclusion circles covering Cách Mạng Tháng Tám Square, Opera House, and full 150m Long Biên Bridge
  ctx.exclusionCircles.push(
    { x: 992, z: -240, r: 46 },
    { x: 1068, z: -240, r: 48 },
    { x: 1068, z: -292, r: 42 },
    { x: 1068, z: -188, r: 42 }
  );

  // Material accumulators — ONLY 2 hero meshes (`heroOperaPb`, `heroBridgeTrussPb`) cast shadows!
  const heroOperaPb = new PartsBuilder(); // HERO 3 (castShadow = true)
  const heroBridgeTrussPb = new PartsBuilder(); // HERO 4 (castShadow = true)

  const whitePb = new PartsBuilder();
  const ochrePb = new PartsBuilder();
  const stonePb = new PartsBuilder();
  const granitePb = new PartsBuilder();
  const darkRoofPb = new PartsBuilder();
  const crimsonPb = new PartsBuilder();
  const darkWoodPb = new PartsBuilder();
  const sandPb = new PartsBuilder();
  const goldPb = new PartsBuilder();
  const bronzePb = new PartsBuilder();
  const barkPb = new PartsBuilder();
  const voidPb = new PartsBuilder();
  const glowPb = new PartsBuilder();
  const silkPb = new PartsBuilder();

  const vcFoliageAndTrainPb = new PartsBuilder();
  const vcRiverWaterPb = new PartsBuilder();

  // --------------------------------------------------------------------------
  // A. NHÀ HÁT LỚN HÀ NỘI (1005, -240) & QUẢNG TRƯỜNG CÁCH MẠNG THÁNG TÁM (972, -240)
  //    NB-111..165: Facing West (-X) toward Circular Fountain Square
  // --------------------------------------------------------------------------
  const opX = 1005.0;
  const opZ = -240.0;
  const operaMaxH = sampleMaxTerrain(ctx, 956, 1024, -270, -210, 5, 5);
  const opBaseY = Math.max(ctx.getHeight(opX, opZ), operaMaxH + 0.14, 2.4);
  const opSkirt = 4.6;

  // NB-111..114: Deep -4.6m stone retaining skirt under Opera House & Cách Mạng Tháng Tám Square
  granitePb.box(70.0, opSkirt, 60.0, 990.0, opBaseY - opSkirt * 0.5, opZ);
  stonePb.box(69.2, 0.22, 59.2, 990.0, opBaseY - 0.08, opZ);

  // NB-115..118: Wide stepped granite parvis stairs on West (-X) front + carriage cheek ramps
  const opPodH = 1.80;
  const opPodY = opBaseY + opPodH;
  stonePb.box(24.8, opPodH, 40.8, opX + 1.0, opBaseY + opPodH * 0.5, opZ);
  for (let s = 0; s < 9; s++) {
    const sh = (opPodH * (s + 1)) / 9;
    granitePb.box(0.58, sh, 24.4, opX - 15.2 + s * 0.48, opBaseY + sh * 0.5, opZ);
  }
  for (const sz of [-1, 1]) {
    const cz = opZ + sz * 13.0;
    stonePb.box(4.8, opPodH + 0.45, 1.6, opX - 13.2, opBaseY + (opPodH + 0.45) * 0.5, cz);
    // Classical bronze 3-globe parvis candelabra
    bronzePb.cyl(0.10, 0.22, 3.1, 5, opX - 14.8, opBaseY + opPodH + 1.65, cz);
    glowPb.sphere(0.24, 5, 3, opX - 14.8, opBaseY + opPodH + 3.35, cz);
    glowPb.sphere(0.18, 5, 3, opX - 14.8, opBaseY + opPodH + 3.05, cz - 0.42);
    glowPb.sphere(0.18, 5, 3, opX - 14.8, opBaseY + opPodH + 3.05, cz + 0.42);
  }
  // Wave 29: Twin Parisian wrought-iron center stair handrails on Opera parvis steps
  for (const w29HrZ of [opZ - 4.65, opZ + 4.65]) {
    darkRoofPb.strut(
      new THREE.Vector3(opX - 15.15, opBaseY + 1.02, w29HrZ),
      new THREE.Vector3(opX - 11.35, opPodY + 0.92, w29HrZ),
      0.036,
      0.036,
      4
    );
    for (let w29Hp = 0; w29Hp < 3; w29Hp++) {
      const w29Ht = w29Hp / 2;
      const w29Hx = opX - 15.10 + w29Ht * 3.70;
      const w29Hy = opBaseY + 0.56 + w29Ht * (opPodH - 0.08);
      darkRoofPb.box(0.05, 0.92, 0.05, w29Hx, w29Hy, w29HrZ);
    }
  }

  // Wave 26: Nhà Hát Lớn parvis Parisian cast-iron bollards with sagging iron chains
  for (const w26Wing of [-1, 1] as const) {
    const w26BollardCoords: ReadonlyArray<readonly [number, number]> = [
      [987.6, opZ + w26Wing * 3.6],
      [987.6, opZ + w26Wing * 7.4],
      [987.6, opZ + w26Wing * 11.2],
      [987.6, opZ + w26Wing * 15.0],
      [991.2, opZ + w26Wing * 15.0]
    ];
    for (let w26Bi = 0; w26Bi < w26BollardCoords.length; w26Bi++) {
      const [w26Bx, w26Bz] = w26BollardCoords[w26Bi];
      granitePb.box(0.34, 0.14, 0.34, w26Bx, opBaseY + 0.07, w26Bz);
      darkRoofPb.cyl(0.09, 0.13, 0.84, 5, w26Bx, opBaseY + 0.54, w26Bz);
      bronzePb.box(0.22, 0.07, 0.22, w26Bx, opBaseY + 0.94, w26Bz);
      goldPb.cone(0.085, 0.16, 5, w26Bx, opBaseY + 1.05, w26Bz);
      if (w26Bi + 1 < w26BollardCoords.length) {
        const [w26Nx, w26Nz] = w26BollardCoords[w26Bi + 1];
        const w26A = new THREE.Vector3(w26Bx, opBaseY + 0.84, w26Bz);
        const w26B = new THREE.Vector3(w26Nx, opBaseY + 0.84, w26Nz);
        const w26Mid = new THREE.Vector3((w26Bx + w26Nx) * 0.5, opBaseY + 0.62, (w26Bz + w26Nz) * 0.5);
        darkRoofPb.strut(w26A, w26Mid, 0.022, 0.022, 4);
        darkRoofPb.strut(w26Mid, w26B, 0.022, 0.022, 4);
      }
    }
  }

  // NB-119..126: Beaux-Arts Main Building Massing (HERO 3: pale cream-ochre walls)
  //   Central 5-bay loggia & auditorium + North/South corner pavilions + East fly-tower stage house
  const gFloorH = 4.25;
  const pNobileH = 5.40;
  const entOperaY = opPodY + gFloorH + pNobileH; // opPodY + 9.65m
  heroOperaPb.box(16.6, gFloorH + pNobileH, 25.6, opX - 2.2, opPodY + (gFloorH + pNobileH) * 0.5, opZ);
  for (const sz of [-1, 1]) {
    heroOperaPb.box(14.8, gFloorH + pNobileH + 0.35, 8.2, opX - 3.6, opPodY + (gFloorH + pNobileH + 0.35) * 0.5, opZ + sz * 16.2);
  }
  // Rear stage fly-tower drum
  heroOperaPb.box(13.2, gFloorH + pNobileH + 2.6, 19.6, opX + 6.4, opPodY + (gFloorH + pNobileH + 2.6) * 0.5, opZ);

  // Crisp white rusticated ground-floor horizontal bands & classical cornices
  const westFacadeX = opX - 10.55;
  for (let r = 0; r < 5; r++) {
    whitePb.box(0.32, 0.34, 26.0, westFacadeX, opPodY + 0.48 + r * 0.82, opZ);
  }
  whitePb.box(17.4, 0.42, 41.2, opX - 2.4, opPodY + gFloorH, opZ);
  whitePb.box(17.8, 0.56, 41.6, opX - 2.4, entOperaY + 0.24, opZ);

  // NB-127..132: 5-Arch Rusticated Ground Loggia + Warm Glowing Foyer Windows + Iron Balconies
  for (let b = -2; b <= 2; b++) {
    const bz = opZ + b * 4.65;
    // Ground-floor arched portal opening + white keystone + warm foyer crystal chandelier glow inside
    voidPb.box(0.52, 3.15, 2.48, westFacadeX - 0.02, opPodY + 1.58, bz);
    glowPb.box(0.18, 2.55, 1.82, westFacadeX + 0.22, opPodY + 1.52, bz);
    whitePb.box(0.42, 0.42, 2.96, westFacadeX - 0.08, opPodY + 3.25, bz);
    whitePb.box(0.50, 0.58, 0.42, westFacadeX - 0.14, opPodY + 3.42, bz);
    // Wave 14 + Wave 19: Suspended wrought-iron entrance arch lantern with bronze hood/finial & stepped Beaux-Arts archivolt
    darkRoofPb.cyl(0.025, 0.025, 0.44, 4, westFacadeX - 0.16, opPodY + 2.94, bz);
    bronzePb.cone(0.20, 0.16, 6, westFacadeX - 0.16, opPodY + 2.82, bz);
    glowPb.sphere(0.14, 5, 3, westFacadeX - 0.16, opPodY + 2.66, bz);
    bronzePb.cone(0.08, 0.12, 5, westFacadeX - 0.16, opPodY + 2.48, bz, { rx: Math.PI });
    // Stepped archivolt pier imposts flanking each ground-floor foyer arch
    for (const az of [-1.42, 1.42]) {
      whitePb.box(0.46, 0.24, 0.34, westFacadeX - 0.10, opPodY + 2.72, bz + az);
    }
    // Wave 29: Wrought-iron arched fanlight transom grille in upper ground-floor foyer portal
    darkRoofPb.box(0.06, 0.07, 2.42, westFacadeX - 0.08, opPodY + 2.42, bz);
    darkRoofPb.box(0.05, 0.68, 0.06, westFacadeX - 0.08, opPodY + 2.78, bz - 0.62, { rx: 0.34 });
    darkRoofPb.box(0.05, 0.68, 0.06, westFacadeX - 0.08, opPodY + 2.78, bz + 0.62, { rx: -0.34 });
    // Wave 19: Classical bronze wall sconce on ground loggia piers between arches
    if (b < 2) {
      const pierZ = bz + 2.325;
      bronzePb.box(0.10, 0.34, 0.16, westFacadeX - 0.20, opPodY + 2.35, pierZ);
      bronzePb.strut(
        new THREE.Vector3(westFacadeX - 0.22, opPodY + 2.32, pierZ),
        new THREE.Vector3(westFacadeX - 0.46, opPodY + 2.48, pierZ),
        0.028,
        0.028,
        4
      );
      glowPb.sphere(0.11, 5, 3, westFacadeX - 0.48, opPodY + 2.58, pierZ);
    }

    // 2nd-story Piano Nobile arched French doors + green louvered shutters + wrought-iron balcony
    const winY = opPodY + gFloorH + 2.55;
    glowPb.box(0.22, 3.35, 1.86, westFacadeX + 0.04, winY, bz);
    addColoredBox(vcFoliageAndTrainPb, '#266141', 0.18, 3.25, 0.52, westFacadeX - 0.08, winY, bz - 1.16);
    addColoredBox(vcFoliageAndTrainPb, '#266141', 0.18, 3.25, 0.52, westFacadeX - 0.08, winY, bz + 1.16);
    whitePb.box(0.44, 0.36, 2.56, westFacadeX - 0.14, winY + 1.86, bz);
    // Wave 14: Arched tympanum pediment hood + carved keystone above each Piano Nobile French door
    whitePb.add(createGableRoofGeometry(0.46, 2.68, 0.52, 0.10, 'x').translate(westFacadeX - 0.16, winY + 2.02, bz));
    // Projecting stone balcony deck & open-bar wrought-iron balustrade with gilded central medallion
    whitePb.box(0.92, 0.24, 3.10, westFacadeX - 0.42, opPodY + gFloorH + 0.12, bz);
    darkRoofPb.box(0.08, 0.08, 2.98, westFacadeX - 0.82, opPodY + gFloorH + 0.96, bz);
    darkRoofPb.box(0.06, 0.06, 2.98, westFacadeX - 0.82, opPodY + gFloorH + 0.32, bz);
    for (let ib = -3; ib <= 3; ib++) {
      darkRoofPb.box(0.05, 0.72, 0.05, westFacadeX - 0.82, opPodY + gFloorH + 0.62, bz + ib * 0.46);
    }
    goldPb.cyl(0.18, 0.18, 0.06, 6, westFacadeX - 0.86, opPodY + gFloorH + 0.64, bz, { rz: Math.PI * 0.5 });
  }

  // NB-133..138: 6 Pairs of Fluted White Ionic Columns (12 Columns!) across 2nd-Story Facade
  //   Embedded -0.15m into 2nd-story stylobate and +0.10m flush into upper classical entablature!
  const ionicColH = pNobileH + 0.25;
  const ionicColCenterY = opPodY + gFloorH - 0.15 + ionicColH * 0.5;
  for (let pair = 0; pair < 6; pair++) {
    const pairZ = opZ - 11.625 + pair * 4.65;
    // Wave 14: Paneled Ionic stylobate pedestal block beneath each column pair
    whitePb.box(0.88, 0.52, 1.62, westFacadeX - 0.56, opPodY + gFloorH + 0.26, pairZ);
    for (const offZ of [-0.46, 0.46]) {
      const cz = pairZ + offZ;
      const cx = westFacadeX - 0.56;
      whitePb.box(0.62, 0.34, 0.62, cx, opPodY + gFloorH + 0.52, cz);
      whitePb.cyl(0.25, 0.29, ionicColH, 6, cx, ionicColCenterY, cz);
      // Twin Ionic volute scroll capital
      whitePb.box(0.56, 0.24, 0.74, cx, entOperaY - 0.12, cz);
      goldPb.cyl(0.12, 0.12, 0.58, 5, cx - 0.08, entOperaY - 0.16, cz - 0.30, { rz: Math.PI * 0.5 });
      goldPb.cyl(0.12, 0.12, 0.58, 5, cx - 0.08, entOperaY - 0.16, cz + 0.30, { rz: Math.PI * 0.5 });
    }
  }
  // Wave 14: Classical cornice dentil/console brackets running beneath the main West entablature
  for (let dz = -19.2; dz <= 19.21; dz += 1.6) {
    whitePb.box(0.42, 0.24, 0.22, westFacadeX - 0.36, entOperaY - 0.04, opZ + dz);
  }

  // Corner pavilion arched windows, green shutters & side facade bays
  for (const sz of [-1, 1]) {
    const pavZ = opZ + sz * 16.2;
    const pavWestX = opX - 11.0;
    for (const wy of [opPodY + 2.05, opPodY + gFloorH + 2.55]) {
      glowPb.box(0.22, 2.85, 1.92, pavWestX - 0.02, wy, pavZ);
      addColoredBox(vcFoliageAndTrainPb, '#266141', 0.18, 2.80, 0.54, pavWestX - 0.10, wy, pavZ - 1.20);
      addColoredBox(vcFoliageAndTrainPb, '#266141', 0.18, 2.80, 0.54, pavWestX - 0.10, wy, pavZ + 1.20);
      whitePb.box(0.46, 0.34, 2.65, pavWestX - 0.14, wy + 1.58, pavZ);
    }
    // Wave 29: Corner pavilion Piano Nobile projecting stone balcony, console corbels & wrought-iron balustrade
    const w29BalY = opPodY + gFloorH + 0.12;
    whitePb.box(0.96, 0.24, 3.20, pavWestX - 0.46, w29BalY, pavZ);
    for (const w29Cbz of [-1.15, 1.15]) {
      whitePb.box(0.72, 0.42, 0.28, pavWestX - 0.34, w29BalY - 0.28, pavZ + w29Cbz);
    }
    darkRoofPb.box(0.07, 0.07, 3.06, pavWestX - 0.88, opPodY + gFloorH + 0.96, pavZ);
    darkRoofPb.box(0.05, 0.05, 3.06, pavWestX - 0.88, opPodY + gFloorH + 0.32, pavZ);
    for (let w29Pb = -2; w29Pb <= 2; w29Pb++) {
      darkRoofPb.box(0.05, 0.70, 0.05, pavWestX - 0.88, opPodY + gFloorH + 0.62, pavZ + w29Pb * 0.68);
    }
    goldPb.cyl(0.18, 0.18, 0.06, 5, pavWestX - 0.92, opPodY + gFloorH + 0.64, pavZ, { rz: Math.PI * 0.5 });
    // Side wing green-louvered windows along North/South faces + Wave 14: Art Nouveau iron carriage canopy
    const sideFaceZ = opZ + sz * 20.32;
    darkRoofPb.box(5.6, 0.12, 1.85, opX - 3.6, opPodY + gFloorH - 0.22, sideFaceZ + sz * 0.92, { rx: sz * -0.14 });
    for (const cxOff of [-6.0, -1.2]) {
      darkRoofPb.strut(
        new THREE.Vector3(opX + cxOff, opPodY + gFloorH - 0.95, sideFaceZ + sz * 0.04),
        new THREE.Vector3(opX + cxOff, opPodY + gFloorH - 0.36, sideFaceZ + sz * 1.72),
        0.045,
        0.045,
        4
      );
    }
    for (let sxOff = -8.0; sxOff <= 8.0; sxOff += 4.0) {
      glowPb.box(1.55, 2.65, 0.18, opX + sxOff, opPodY + gFloorH + 2.45, sideFaceZ);
      addColoredBox(vcFoliageAndTrainPb, '#266141', 0.48, 2.60, 0.16, opX + sxOff - 1.0, opPodY + gFloorH + 2.45, sideFaceZ);
      addColoredBox(vcFoliageAndTrainPb, '#266141', 0.48, 2.60, 0.16, opX + sxOff + 1.0, opPodY + gFloorH + 2.45, sideFaceZ);
      // Wave 19: Classical white window sill & molded Beaux-Arts cornice hood on side-wing windows
      whitePb.box(2.24, 0.22, 0.28, opX + sxOff, opPodY + gFloorH + 3.92, sideFaceZ + sz * 0.08);
      whitePb.box(2.12, 0.18, 0.24, opX + sxOff, opPodY + gFloorH + 1.02, sideFaceZ + sz * 0.06);
    }
    // Wave 19: 6 Side-Wing Beaux-Arts Ionic Pilasters & Exterior Bronze Wall Sconces along North & South facades
    for (let pxOff = -10.0; pxOff <= 10.01; pxOff += 4.0) {
      const pilX = opX + pxOff;
      // Pilaster shaft embedded flush from belt course to upper entablature
      whitePb.box(0.52, pNobileH + 0.20, 0.30, pilX, opPodY + gFloorH + pNobileH * 0.5, sideFaceZ + sz * 0.10);
      whitePb.box(0.68, 0.28, 0.38, pilX, opPodY + gFloorH + 0.22, sideFaceZ + sz * 0.12);
      whitePb.box(0.72, 0.26, 0.40, pilX, entOperaY - 0.10, sideFaceZ + sz * 0.12);
      goldPb.cyl(0.09, 0.09, 0.42, 4, pilX - 0.24, entOperaY - 0.16, sideFaceZ + sz * 0.18, { rx: Math.PI * 0.5 });
      goldPb.cyl(0.09, 0.09, 0.42, 4, pilX + 0.24, entOperaY - 0.16, sideFaceZ + sz * 0.18, { rx: Math.PI * 0.5 });
      // Exterior bronze wall sconce on ground-floor side pier below each pilaster
      bronzePb.box(0.16, 0.34, 0.10, pilX, opPodY + 2.45, sideFaceZ + sz * 0.12);
      bronzePb.strut(
        new THREE.Vector3(pilX, opPodY + 2.42, sideFaceZ + sz * 0.14),
        new THREE.Vector3(pilX, opPodY + 2.58, sideFaceZ + sz * 0.38),
        0.026,
        0.026,
        4
      );
      glowPb.sphere(0.11, 5, 3, pilX, opPodY + 2.68, sideFaceZ + sz * 0.40);
    }
  }

  // NB-139..143: Sculpted Triangular Beaux-Arts Pediment, "1911" Frieze & Pierced Balustrade Cornice
  const atticTopY = entOperaY + 0.52;
  whitePb.add(
    createGableRoofGeometry(2.2, 14.8, 2.85, 0.28, 'x').translate(westFacadeX - 0.15, atticTopY - 0.04, opZ)
  );
  ochrePb.box(1.4, 1.45, 11.4, westFacadeX + 0.05, atticTopY + 0.72, opZ);
  // Wave 14: Sculpted Gilded Apollo Lyre Crest (horns, crossbar, 4 strings, acanthus base) + pediment acroteria
  const lyreX = westFacadeX - 0.74;
  const lyreY = atticTopY + 1.15;
  goldPb.box(0.16, 0.36, 0.88, lyreX, lyreY - 0.42, opZ);
  goldPb.strut(new THREE.Vector3(lyreX, lyreY - 0.30, opZ - 0.34), new THREE.Vector3(lyreX, lyreY + 0.58, opZ - 0.56), 0.075, 0.06, 4);
  goldPb.strut(new THREE.Vector3(lyreX, lyreY - 0.30, opZ + 0.34), new THREE.Vector3(lyreX, lyreY + 0.58, opZ + 0.56), 0.075, 0.06, 4);
  goldPb.box(0.14, 0.12, 1.24, lyreX, lyreY + 0.56, opZ);
  for (const stZ of [-0.26, -0.09, 0.09, 0.26]) {
    goldPb.box(0.06, 0.84, 0.04, lyreX - 0.04, lyreY + 0.14, opZ + stZ);
  }
  // Flanking theatrical garland medallions & pediment apex gilded sunburst acroterion
  for (const gz of [-2.4, 2.4]) {
    goldPb.cyl(0.32, 0.32, 0.12, 6, lyreX + 0.04, atticTopY + 0.72, opZ + gz, { rz: Math.PI * 0.5 });
  }
  goldPb.cone(0.34, 0.92, 5, westFacadeX - 0.15, atticTopY + 3.24, opZ);
  add3DReliefInscription(
    goldPb,
    [{ base: '1' }, { base: '9' }, { base: '1' }, { base: '1' }],
    westFacadeX - 0.64,
    entOperaY + 0.24,
    opZ,
    0.34,
    0.08,
    'west'
  );
  // Rooftop stone balustrade cornice + carved urn finials
  for (let bz = -19.5; bz <= 19.51; bz += 3.0) {
    if (Math.abs(bz) < 7.2) continue;
    whitePb.box(0.44, 0.96, 0.44, westFacadeX - 0.25, atticTopY + 0.48, opZ + bz);
    whitePb.sphere(0.22, 5, 3, westFacadeX - 0.25, atticTopY + 1.12, opZ + bz);
  }
  whitePb.box(0.28, 0.20, 12.6, westFacadeX - 0.25, atticTopY + 0.86, opZ - 13.6);
  whitePb.box(0.28, 0.20, 12.6, westFacadeX - 0.25, atticTopY + 0.86, opZ + 13.6);
  // Wave 29: Rooftop balustrade bottom plinth rails & 16 sculpted stone balusters filling the parapet bays
  whitePb.box(0.32, 0.16, 12.6, westFacadeX - 0.25, atticTopY + 0.08, opZ - 13.6);
  whitePb.box(0.32, 0.16, 12.6, westFacadeX - 0.25, atticTopY + 0.08, opZ + 13.6);
  for (const w29Bside of [-1, 1]) {
    for (let w29Bay = 0; w29Bay < 4; w29Bay++) {
      const w29BayCenter = opZ + w29Bside * (9.0 + w29Bay * 3.0);
      for (const w29Boff of [-0.62, 0.62]) {
        whitePb.box(0.16, 0.68, 0.16, westFacadeX - 0.25, atticTopY + 0.48, w29BayCenter + w29Boff);
      }
    }
  }

  // NB-144..148: 3 Iconic Dark-Slate French Mansard Domes (ctx.materials.darkRoof) + Flush Gilded Bronze Finials
  //   1) Central Grand Auditorium Mansard Dome + Wave 14: 3 Palais-Garnier West Dormer Lucarnes & Ridge Cresting
  const mainDomeBaseY = opPodY + gFloorH + pNobileH + 2.52;
  heroOperaPb.add(
    createHueImperialHipRoofGeometry(14.2, 20.6, 6.8, 11.2, 4.85, 0.08, 4, 3).translate(opX + 5.6, mainDomeBaseY, opZ)
  );
  darkRoofPb.add(
    createHueImperialHipRoofGeometry(14.4, 20.8, 6.9, 11.3, 4.90, 0.08, 4, 3).translate(opX + 5.6, mainDomeBaseY + 0.02, opZ)
  );
  for (const dz of [-4.6, 0.0, 4.6]) {
    whitePb.box(0.92, 1.68, 1.56, opX - 0.28, mainDomeBaseY + 1.85, opZ + dz);
    glowPb.box(0.22, 1.18, 0.96, opX - 0.70, mainDomeBaseY + 1.80, opZ + dz);
    whitePb.add(createGableRoofGeometry(1.05, 1.82, 0.56, 0.10, 'x').translate(opX - 0.30, mainDomeBaseY + 2.66, opZ + dz));
  }
  bronzePb.box(7.0, 0.42, 11.4, opX + 5.6, mainDomeBaseY + 5.02, opZ);
  // Wrought-iron ridge cresting (crête de toit) along main auditorium dome crown
  for (let cr = -5; cr <= 5; cr++) {
    goldPb.cone(0.08, 0.48, 4, opX + 2.25, mainDomeBaseY + 5.42, opZ + cr * 1.08);
    goldPb.cone(0.08, 0.48, 4, opX + 8.95, mainDomeBaseY + 5.42, opZ + cr * 1.08);
  }
  goldPb.cyl(0.32, 0.56, 1.35, 6, opX + 5.6, mainDomeBaseY + 5.75, opZ);
  goldPb.cone(0.26, 2.35, 5, opX + 5.6, mainDomeBaseY + 7.45, opZ);

  //   2) & 3) North and South Corner Pavilion French Mansard Domes + Gilded Finials
  for (const sz of [-1, 1]) {
    const dZ = opZ + sz * 16.2;
    const dX = opX - 3.6;
    const pDomeY = atticTopY + 0.28;
    darkRoofPb.add(
      createHueImperialHipRoofGeometry(15.2, 8.8, 6.8, 3.8, 3.65, 0.08, 4, 3).translate(dX, pDomeY, dZ)
    );
    // Bull's-eye oculus dormer on West face + Wave 14: Side mansard lucarne dormer facing North/South
    whitePb.cyl(0.62, 0.62, 0.36, 6, dX - 5.9, pDomeY + 1.55, dZ, { rz: Math.PI * 0.5 });
    glowPb.cyl(0.42, 0.42, 0.40, 6, dX - 5.95, pDomeY + 1.55, dZ, { rz: Math.PI * 0.5 });
    whitePb.box(1.36, 1.32, 0.84, dX, pDomeY + 1.48, dZ + sz * 3.25);
    glowPb.box(0.86, 0.92, 0.20, dX, pDomeY + 1.44, dZ + sz * 3.62);
    whitePb.add(createGableRoofGeometry(1.56, 0.96, 0.48, 0.09, 'z').translate(dX, pDomeY + 2.12, dZ + sz * 3.25));
    // Flush gilded bronze lantern finial (embedded -0.20m into dome crown!)
    bronzePb.box(6.9, 0.32, 3.9, dX, pDomeY + 3.74, dZ);
    goldPb.cyl(0.24, 0.42, 1.05, 6, dX, pDomeY + 4.25, dZ);
    goldPb.cone(0.20, 1.85, 5, dX, pDomeY + 5.55, dZ);
  }
  // Opera rooftop flag
  whitePb.cyl(0.05, 0.07, 4.4, 5, westFacadeX - 0.15, atticTopY + 4.8, opZ);
  const operaFlagGeo = new THREE.PlaneGeometry(2.0, 1.35, 8, 5);
  operaFlagGeo.translate(westFacadeX + 0.88, atticTopY + 6.28, opZ);
  operaFlagGeo.computeBoundingBox();
  operaFlagGeo.computeBoundingSphere();
  const operaFlagMesh = new THREE.Mesh(operaFlagGeo, getWavingFlagShader(ctx, flagUniforms, 0.65));
  operaFlagMesh.name = 'HanoiOperaFlag';
  operaFlagMesh.castShadow = false;
  operaFlagMesh.receiveShadow = false;
  group.add(operaFlagMesh);

  // NB-149..165: QUẢNG TRƯỜNG CÁCH MẠNG THÁNG TÁM (Circular Traffic Fountain Island, Parisian Lamps, Benches & Cyclos)
  const sqX = 971.5;
  const sqZ = opZ;
  granitePb.cyl(8.8, 9.2, 0.24, 12, sqX, opBaseY + 0.12, sqZ);
  stonePb.cyl(6.2, 6.5, 0.62, 10, sqX, opBaseY + 0.42, sqZ);
  addColoredCyl(vcRiverWaterPb, '#257d84', 5.65, 5.65, 0.14, 10, sqX, opBaseY + 0.72, sqZ);
  // Central sculpted 3-tier Beaux-Arts stone & bronze fountain pedestal + classical finial + arching water plumes
  stonePb.cyl(1.65, 2.05, 0.42, 12, sqX, opBaseY + 0.92, sqZ);
  stonePb.cyl(1.22, 1.52, 0.72, 12, sqX, opBaseY + 1.44, sqZ);
  bronzePb.cyl(2.25, 1.05, 0.34, 12, sqX, opBaseY + 1.92, sqZ);
  addColoredCyl(vcRiverWaterPb, '#7ec8d4', 2.02, 1.92, 0.08, 12, sqX, opBaseY + 2.10, sqZ);
  bronzePb.cyl(0.46, 0.72, 0.88, 10, sqX, opBaseY + 2.54, sqZ);
  bronzePb.cyl(1.18, 0.48, 0.24, 10, sqX, opBaseY + 3.06, sqZ);
  goldPb.cyl(0.24, 0.36, 0.42, 10, sqX, opBaseY + 3.36, sqZ);
  goldPb.sphere(0.22, 8, 6, sqX, opBaseY + 3.68, sqZ);
  // Central frothy water plume crown + 6 segmented arching water jets
  addColoredCyl(vcRiverWaterPb, '#d6f1f6', 0.05, 0.13, 0.78, 8, sqX, opBaseY + 4.10, sqZ);
  for (let cr = 0; cr < 4; cr++) {
    const ca = (cr / 4) * Math.PI * 2 + Math.PI / 4;
    whitePb.strut(
      new THREE.Vector3(sqX, opBaseY + 3.74, sqZ),
      new THREE.Vector3(sqX + Math.cos(ca) * 0.42, opBaseY + 4.32, sqZ + Math.sin(ca) * 0.42),
      0.022,
      0.036,
      4
    );
  }
  for (let sp = 0; sp < 6; sp++) {
    const a = (sp / 6) * Math.PI * 2;
    const sx = sqX + Math.cos(a) * 3.85;
    const sz = sqZ + Math.sin(a) * 3.85;
    const midX = sqX + Math.cos(a) * 2.75;
    const midZ = sqZ + Math.sin(a) * 2.75;
    const tipX = sqX + Math.cos(a) * 1.65;
    const tipZ = sqZ + Math.sin(a) * 1.65;
    bronzePb.cyl(0.14, 0.22, 0.48, 6, sx, opBaseY + 0.92, sz);
    whitePb.strut(
      new THREE.Vector3(sx, opBaseY + 1.14, sz),
      new THREE.Vector3(midX, opBaseY + 2.02, midZ),
      0.026,
      0.042,
      5
    );
    whitePb.strut(
      new THREE.Vector3(midX, opBaseY + 2.02, midZ),
      new THREE.Vector3(tipX, opBaseY + 2.18, tipZ),
      0.018,
      0.026,
      5
    );
  }
  // Ring of layered foliage + crimson/gold floral beds around fountain island curb
  for (let fl = 0; fl < 10; fl++) {
    const ang = (fl / 10) * Math.PI * 2;
    const fx = sqX + Math.cos(ang) * 7.45;
    const fz = sqZ + Math.sin(ang) * 7.45;
    addColoredBox(vcFoliageAndTrainPb, '#2d682a', 1.24, 0.16, 1.24, fx, opBaseY + 0.29, fz, -ang);
    addColoredBox(
      vcFoliageAndTrainPb,
      fl % 2 === 0 ? '#c92a2a' : '#eab62c',
      0.86,
      0.18,
      0.86,
      fx,
      opBaseY + 0.42,
      fz,
      -ang + 0.2
    );
  }

  // Wave 24: Molded Beaux-Arts fountain rim coping blocks & corner bronze rosette plinths
  for (let w24Cp = 0; w24Cp < 10; w24Cp++) {
    const w24Ang0 = (w24Cp / 10) * Math.PI * 2;
    const w24AngMid = ((w24Cp + 0.5) / 10) * Math.PI * 2;
    stonePb.box(
      0.64,
      0.18,
      3.92,
      sqX + Math.cos(w24AngMid) * 6.08,
      opBaseY + 0.80,
      sqZ + Math.sin(w24AngMid) * 6.08,
      { ry: -w24AngMid }
    );
    whitePb.box(
      0.46,
      0.22,
      0.46,
      sqX + Math.cos(w24Ang0) * 6.18,
      opBaseY + 0.84,
      sqZ + Math.sin(w24Ang0) * 6.18,
      { ry: -w24Ang0 }
    );
    bronzePb.box(
      0.22,
      0.08,
      0.22,
      sqX + Math.cos(w24Ang0) * 6.18,
      opBaseY + 0.98,
      sqZ + Math.sin(w24Ang0) * 6.18,
      { ry: -w24Ang0 }
    );
  }

  // Wave 24: Classic Parisian hexagonal newsstand kiosk (Kiosque à Journaux) on SE Opera Square margin
  const w24KioskX = 983.5;
  const w24KioskZ = -225.5;
  stonePb.cyl(1.76, 1.88, 0.20, 6, w24KioskX, opBaseY + 0.10, w24KioskZ);
  addColoredCyl(vcFoliageAndTrainPb, '#1d5239', 1.54, 1.54, 1.15, 6, w24KioskX, opBaseY + 0.78, w24KioskZ);
  darkWoodPb.cyl(1.66, 1.62, 0.10, 6, w24KioskX, opBaseY + 1.38, w24KioskZ);
  glowPb.cyl(1.34, 1.34, 1.24, 6, w24KioskX, opBaseY + 2.04, w24KioskZ);
  // Horizontal Parisian transom bands & vertical window mullions breaking up the kiosk glass
  darkRoofPb.cyl(1.46, 1.46, 0.07, 6, w24KioskX, opBaseY + 2.06, w24KioskZ);
  darkRoofPb.cyl(1.48, 1.48, 0.09, 6, w24KioskX, opBaseY + 2.58, w24KioskZ);
  for (let w24Km = 0; w24Km < 6; w24Km++) {
    const w24Ka = (w24Km / 6) * Math.PI * 2;
    darkRoofPb.box(0.08, 1.30, 0.08, w24KioskX + Math.cos(w24Ka) * 1.46, opBaseY + 2.04, w24KioskZ + Math.sin(w24Ka) * 1.46);
    const w24Mid = ((w24Km + 0.5) / 6) * Math.PI * 2;
    darkRoofPb.box(0.05, 1.26, 0.05, w24KioskX + Math.cos(w24Mid) * 1.30, opBaseY + 2.04, w24KioskZ + Math.sin(w24Mid) * 1.30);
  }
  darkRoofPb.cyl(1.86, 1.70, 0.24, 6, w24KioskX, opBaseY + 2.76, w24KioskZ);
  goldPb.cyl(1.80, 1.80, 0.08, 6, w24KioskX, opBaseY + 2.90, w24KioskZ);
  darkRoofPb.cone(1.84, 0.92, 6, w24KioskX, opBaseY + 3.38, w24KioskZ);
  goldPb.cyl(0.08, 0.14, 0.28, 5, w24KioskX, opBaseY + 3.96, w24KioskZ);
  goldPb.cone(0.07, 0.42, 5, w24KioskX, opBaseY + 4.28, w24KioskZ);
  // Side wooden newspaper rack & colorful folded Hanoi press bundles facing the fountain
  darkWoodPb.box(0.32, 0.92, 1.24, w24KioskX - 1.64, opBaseY + 0.66, w24KioskZ);
  whitePb.box(0.14, 0.34, 0.44, w24KioskX - 1.76, opBaseY + 0.92, w24KioskZ - 0.30);
  crimsonPb.box(0.14, 0.34, 0.44, w24KioskX - 1.76, opBaseY + 0.92, w24KioskZ + 0.30);

  // 8 Parisian Cast-Iron Streetlamps + 4 Slatted Park Benches around Cách Mạng Tháng Tám Square
  for (let lp = 0; lp < 8; lp++) {
    const ang = (lp / 8) * Math.PI * 2 + Math.PI / 8;
    const lx = sqX + Math.cos(ang) * 13.6;
    const lz = sqZ + Math.sin(ang) * 13.6;
    const cA = Math.cos(ang);
    const sA = Math.sin(ang);
    // Stepped cast-iron plinth + decorative collar rings + fluted shaft
    darkRoofPb.cyl(0.24, 0.34, 0.42, 8, lx, opBaseY + 0.21, lz);
    darkRoofPb.cyl(0.16, 0.24, 0.44, 8, lx, opBaseY + 0.62, lz);
    bronzePb.cyl(0.18, 0.18, 0.08, 8, lx, opBaseY + 0.86, lz);
    darkRoofPb.cyl(0.068, 0.125, 4.10, 8, lx, opBaseY + 2.92, lz);
    bronzePb.cyl(0.13, 0.13, 0.10, 8, lx, opBaseY + 2.45, lz);
    bronzePb.cyl(0.15, 0.09, 0.18, 8, lx, opBaseY + 4.92, lz);
    // Parisian scroll crossbar + diagonal under-braces + central bronze finial spire
    bronzePb.box(0.96, 0.075, 0.075, lx, opBaseY + 4.96, lz, { ry: -ang });
    for (const dir of [-1, 1]) {
      const gx = lx + cA * 0.44 * dir;
      const gz = lz + sA * 0.44 * dir;
      bronzePb.strut(
        new THREE.Vector3(lx, opBaseY + 4.52, lz),
        new THREE.Vector3(lx + cA * 0.34 * dir, opBaseY + 4.94, lz + sA * 0.34 * dir),
        0.022,
        0.028,
        5
      );
      // Lantern socket collar, warm globe, and Parisian dome cap
      bronzePb.cyl(0.11, 0.07, 0.10, 6, gx, opBaseY + 4.66, gz);
      glowPb.sphere(0.19, 8, 6, gx, opBaseY + 4.84, gz);
      bronzePb.cone(0.21, 0.13, 6, gx, opBaseY + 5.04, gz);
    }
    goldPb.cone(0.06, 0.28, 6, lx, opBaseY + 5.14, lz);

    if (lp % 2 === 0) {
      const bx = sqX + cA * 12.1;
      const bz = sqZ + sA * 12.1;
      // 2-slat wooden seat + 3-slat contoured backrest + cast-iron legs & armrests
      darkWoodPb.box(0.22, 0.07, 1.88, bx - cA * 0.14, opBaseY + 0.47, bz - sA * 0.14, { ry: -ang });
      darkWoodPb.box(0.22, 0.07, 1.88, bx + cA * 0.12, opBaseY + 0.46, bz + sA * 0.12, { ry: -ang });
      for (let sl = 0; sl < 3; sl++) {
        darkWoodPb.box(
          0.06,
          0.11,
          1.88,
          bx + cA * (0.24 + sl * 0.025),
          opBaseY + 0.62 + sl * 0.15,
          bz + sA * (0.24 + sl * 0.025),
          { ry: -ang }
        );
      }
      for (const endDir of [-1, 1]) {
        const ex = bx - sA * 0.76 * endDir;
        const ez = bz + cA * 0.76 * endDir;
        darkRoofPb.box(0.54, 0.44, 0.09, ex, opBaseY + 0.22, ez, { ry: -ang });
        darkRoofPb.box(0.56, 0.06, 0.08, ex, opBaseY + 0.66, ez, { ry: -ang });
      }
    }
  }

  // 3 Vintage Hanoi Cyclos (Xích Lô Hà Nội) parked near Opera Square edge
  for (let cy = 0; cy < 3; cy++) {
    const cx = 983.5;
    const cz = opZ - 16.5 + cy * 4.2;
    // Crimson passenger seat tub + cream sun hood + twin front wheels + rear driver frame/wheel
    crimsonPb.box(0.88, 0.44, 0.86, cx, opBaseY + 0.52, cz);
    whitePb.box(0.76, 0.56, 0.88, cx + 0.22, opBaseY + 0.98, cz, { rz: -0.25 });
    darkRoofPb.cyl(0.34, 0.34, 0.07, 6, cx - 0.12, opBaseY + 0.34, cz - 0.48, { rx: Math.PI * 0.5 });
    darkRoofPb.cyl(0.34, 0.34, 0.07, 6, cx - 0.12, opBaseY + 0.34, cz + 0.48, { rx: Math.PI * 0.5 });
    darkRoofPb.cyl(0.34, 0.34, 0.07, 6, cx + 1.05, opBaseY + 0.34, cz, { rx: Math.PI * 0.5 });
    darkRoofPb.box(1.15, 0.08, 0.12, cx + 0.52, opBaseY + 0.46, cz);
    darkWoodPb.box(0.24, 0.08, 0.22, cx + 0.92, opBaseY + 0.82, cz);
  }

  // Boulevard shade trees along North & South plaza margins (z = -268.2 and z = -211.8, >= 7.5m clear of Opera roofs!)
  // Round 46: Replaced primitive IcosahedronGeometry blob trees with botanical leafAtlas Hanoi boulevard trees (-1,800+ tris, 0 new materials!)
  const operaLeafPb = new PartsBuilder();
  const addOperaBoulevardTree = (tx: number, tz: number, height: number, seed: number) => {
    const r = mulberry32(seed);
    const ty = Math.max(opBaseY, ctx.getHeight(tx, tz));
    const p0 = new THREE.Vector3(tx, ty - 0.4, tz);
    const pFork = new THREE.Vector3(tx + (r() - 0.5) * 0.35, ty + height * 0.48, tz + (r() - 0.5) * 0.35);
    barkPb.strut(p0, pFork, height * 0.024, height * 0.038, 5);
    const palette = ['#235426', '#2f6b2e', '#3c7d36', '#4a8e40'];
    const addSpray = (sx: number, sy: number, sz: number, span: number, hex: string) => {
      const yaw0 = r() * Math.PI;
      for (let k = 0; k < 2; k++) {
        const pl = new THREE.PlaneGeometry(span, span * 0.84);
        pl.rotateX((r() - 0.5) * 0.22);
        pl.rotateY(yaw0 + k * Math.PI * 0.5);
        pl.translate(sx, sy, sz);
        operaLeafPb.addColored(pl, hex);
      }
      const cap = new THREE.PlaneGeometry(span * 0.92, span * 0.92);
      cap.rotateX(-Math.PI * 0.5);
      cap.translate(sx, sy + span * 0.14, sz);
      operaLeafPb.addColored(cap, hex);
    };
    const baseYaw = r() * Math.PI * 2;
    for (let b = 0; b < 3; b++) {
      const ang = baseYaw + (b / 3) * Math.PI * 2 + (r() - 0.5) * 0.4;
      const reach = height * (0.28 + r() * 0.10);
      const pTip = new THREE.Vector3(
        pFork.x + Math.cos(ang) * reach,
        ty + height * (0.74 + r() * 0.14),
        pFork.z + Math.sin(ang) * reach
      );
      barkPb.strut(pFork, pTip, height * 0.011, height * 0.022, 4);
      addSpray(pTip.x, pTip.y, pTip.z, height * 0.42, palette[Math.floor(r() * palette.length)]);
    }
    addSpray(pFork.x, ty + height * 0.88, pFork.z, height * 0.46, palette[2]);
  };
  const operaBoulevardTrees: Array<[number, number, number]> = [
    [960.0, -267.5, 11.5],
    [968.0, -268.2, 10.6],
    [986.0, -268.2, 11.2],
    [1004.0, -268.2, 10.8],
    [1018.0, -268.5, 11.4],
    [968.0, -211.8, 10.4],
    [986.0, -211.8, 11.0],
    [1004.0, -211.8, 10.6]
  ];
  operaBoulevardTrees.forEach(([tx, tz, th], idx) => {
    addOperaBoulevardTree(tx, tz, th, 17400 + idx * 31);
  });

  // --------------------------------------------------------------------------
  // B. CẦU LONG BIÊN LỊCH SỬ, SÔNG HỒNG & BÃI GIỮA ((1068, -240), z = -315..-165, 150m!)
  //    NB-166..220: 8 Cutwater Stone Piers, 9 Undulating Dragon-Spine Steel Spans,
  //                 Central Railway + Vintage Hanoi Train, Iron Stair to Bãi Giữa & 2 Boats
  // --------------------------------------------------------------------------
  const brX = 1068.0;
  const zNorth = -315.0;
  const zSouth = -165.0;
  const bridgeLen = zSouth - zNorth; // 150.0m!
  const numSpans = 9;
  const spanLen = bridgeLen / numSpans; // 16.6667m

  const riverMaxTerrain = sampleMaxTerrain(ctx, 1038, 1098, -322, -158, 5, 9);
  const riverWaterY = Math.max(riverMaxTerrain + 0.36, 2.05);
  const sandbarY = riverWaterY + 0.58;
  const deckY = riverWaterY + 7.20;

  // NB-166..170: Scenic Sông Hồng River Channel + Retaining Embankment Dikes (-5.5m skirt) + Bãi Giữa Sandbar
  const bankSkirt = 5.8;
  // Riverbed & West/East stone flood dikes so water is 100% framed with zero terrain leaks
  granitePb.box(62.0, bankSkirt, 166.0, brX, riverWaterY - 0.35 - bankSkirt * 0.5, -240.0);
  stonePb.box(3.8, 1.45, 166.0, 1038.5, riverWaterY + 0.25, -240.0);
  stonePb.box(3.8, 1.45, 166.0, 1097.5, riverWaterY + 0.25, -240.0);
  stonePb.box(62.0, 1.65, 6.0, brX, riverWaterY + 0.35, zNorth - 2.0);
  stonePb.box(62.0, 1.65, 6.0, brX, riverWaterY + 0.35, zSouth + 2.0);

  // Silty terracotta-rose Sông Hồng water surface (phù sa Sông Hồng)
  addColoredBox(vcRiverWaterPb, '#9c5d43', 55.6, 0.14, 152.0, brX, riverWaterY - 0.05, -240.0);
  // Subtle shimmering mid-channel current ribbons
  addColoredBox(vcRiverWaterPb, '#ad6d52', 12.0, 0.04, 148.0, 1051.5, riverWaterY + 0.02, -240.0);
  addColoredBox(vcRiverWaterPb, '#ad6d52', 12.0, 0.04, 148.0, 1084.5, riverWaterY + 0.02, -240.0);

  // Bãi Giữa Alluvial Sandbar Island (z = -256..-216, x = 1047..1089)
  sandPb.box(39.0, 0.68, 39.0, brX, riverWaterY + 0.24, -236.0);
  addColoredBox(vcFoliageAndTrainPb, '#448434', 34.0, 0.18, 34.0, brX, sandbarY + 0.04, -236.0);

  // NB-171..175: 2 Masonry Portal Abutments (i=0, 9) + 8 Massive Cutwater Stone Piers (i=1..8)
  //   Grounded -6.5m below riverWaterY (total pier height ~13.7m!)
  const pierDeepBottomY = riverWaterY - 6.5;
  const pierTotalH = deckY - pierDeepBottomY;
  const pierCenterY = pierDeepBottomY + pierTotalH * 0.5;

  for (let i = 0; i <= numSpans; i++) {
    const pz = zNorth + i * spanLen;
    if (i === 0 || i === numSpans) {
      const dir = i === 0 ? -1 : 1;
      // Portal abutment + sloped approach ramp down to embankment road
      stonePb.box(10.8, pierTotalH + 0.4, 5.2, brX, pierCenterY, pz + dir * 2.2);
      granitePb.box(11.4, 0.55, 5.6, brX, deckY - 0.18, pz + dir * 2.2);
      // Approach ramp (14m long) + deep skirt
      granitePb.box(9.4, pierTotalH, 14.0, brX, pierCenterY - 2.6, pz + dir * 11.4);
      for (let rs = 0; rs < 6; rs++) {
        const frac = (rs + 0.5) / 6;
        const ry = deckY * (1 - frac * 0.72) + riverWaterY * (frac * 0.72);
        stonePb.box(9.2, 0.48, 2.55, brX, ry, pz + dir * (4.8 + rs * 2.25));
      }
      // Wave 24: Historic French-Indochina stone kilometer milestone markers (Cột Mốc Km) flanking bridge portal abutments
      for (const w24KmSide of [-1, 1]) {
        const w24KmX = brX + w24KmSide * 5.05;
        const w24KmZ = pz + dir * 1.85;
        const w24KmBaseY = deckY + 0.09;
        granitePb.box(0.68, 0.20, 0.56, w24KmX, w24KmBaseY + 0.10, w24KmZ);
        whitePb.box(0.46, 0.86, 0.34, w24KmX, w24KmBaseY + 0.62, w24KmZ);
        crimsonPb.cyl(0.23, 0.23, 0.34, 6, w24KmX, w24KmBaseY + 1.05, w24KmZ, { rx: Math.PI * 0.5 });
        bronzePb.box(0.34, 0.26, 0.38, w24KmX, w24KmBaseY + 0.68, w24KmZ);
      }
    } else {
      // Dressed ashlar masonry pier shaft + upstream (-X) & downstream (+X) pointed cutwaters!
      heroBridgeTrussPb.box(6.2, pierTotalH, 3.1, brX, pierCenterY, pz);
      // Upstream (-X) and downstream (+X) triangular/faceted cutwater prows + Wave 14: Hooded conical stone caps & belt course
      stonePb.cyl(1.45, 1.75, pierTotalH - 0.5, 4, brX - 3.35, pierCenterY - 0.25, pz);
      stonePb.cyl(1.45, 1.75, pierTotalH - 0.5, 4, brX + 3.35, pierCenterY - 0.25, pz);
      stonePb.cone(1.56, 1.35, 4, brX - 3.35, deckY - 0.20, pz);
      stonePb.cone(1.56, 1.35, 4, brX + 3.35, deckY - 0.20, pz);
      // Wave 29: Waterline granite cutwater flood-plinth collars anchoring upstream/downstream prows
      granitePb.cyl(1.90, 2.14, 0.86, 4, brX - 3.35, riverWaterY + 0.22, pz);
      granitePb.cyl(1.90, 2.14, 0.86, 4, brX + 3.35, riverWaterY + 0.22, pz);
      granitePb.box(6.6, 0.34, 3.45, brX, riverWaterY + 2.85, pz);
      // Stepped granite pier cap & steel rocker bearing pedestals + expansion roller drums
      granitePb.box(9.4, 0.58, 3.6, brX, deckY - 0.34, pz);
      darkRoofPb.box(0.75, 0.36, 0.95, brX - 2.35, deckY - 0.02, pz);
      darkRoofPb.box(0.75, 0.36, 0.95, brX + 2.35, deckY - 0.02, pz);
      bronzePb.cyl(0.14, 0.14, 0.88, 5, brX - 2.35, deckY - 0.14, pz, { rx: Math.PI * 0.5 });
      bronzePb.cyl(0.14, 0.14, 0.88, 5, brX + 2.35, deckY - 0.14, pz, { rx: Math.PI * 0.5 });
      // Wave 19: Historic Cantilevered Pier Watch-Boxes (Chòi Gác Mố Cầu) on Pier 2 (East) & Pier 6 (West)
      if (i === 2 || i === 6) {
        const wSide = i === 2 ? 1 : -1;
        const wbX = brX + wSide * 5.28;
        // Cantilevered steel deck + twin diagonal support struts anchored into masonry pier shaft
        darkRoofPb.box(1.95, 0.16, 2.35, wbX, deckY + 0.08, pz);
        for (const dz of [-0.88, 0.88]) {
          darkRoofPb.strut(
            new THREE.Vector3(brX + wSide * 3.15, deckY - 1.75, pz + dz),
            new THREE.Vector3(wbX + wSide * 0.82, deckY + 0.04, pz + dz),
            0.07,
            0.08,
            4
          );
        }
        // Weathered ochre-plaster & timber guard watch-box + recessed lookout window + glowing lantern + pitched iron roof
        ochrePb.box(1.48, 2.18, 1.72, wbX, deckY + 1.25, pz);
        darkWoodPb.box(1.54, 0.24, 1.78, wbX, deckY + 0.28, pz);
        voidPb.box(0.20, 0.72, 0.88, wbX - wSide * 0.68, deckY + 1.56, pz);
        voidPb.box(0.82, 0.72, 0.20, wbX, deckY + 1.56, pz + 0.80);
        voidPb.box(0.82, 0.72, 0.20, wbX, deckY + 1.56, pz - 0.80);
        glowPb.sphere(0.12, 4, 3, wbX, deckY + 1.88, pz);
        darkRoofPb.add(
          createGableRoofGeometry(1.92, 2.18, 0.56, 0.10, 'z').translate(wbX, deckY + 2.32, pz)
        );
        // Perimeter iron safety railing around watch-box refuge balcony
        darkRoofPb.box(0.06, 0.06, 2.35, wbX + wSide * 0.94, deckY + 1.05, pz);
        for (const dz of [-1.12, 1.12]) {
          darkRoofPb.box(1.92, 0.06, 0.06, wbX, deckY + 1.05, pz + dz);
          darkRoofPb.box(0.06, 0.98, 0.06, wbX + wSide * 0.94, deckY + 0.56, pz + dz);
        }
      }
      // Wave 26: Cantilevered steel railway inspection refuge platforms (sàn tránh tàu) at high-cantilever piers 1, 3, 5, 7
      if (i === 1 || i === 3 || i === 5 || i === 7) {
        const w26RefSide = i === 1 || i === 5 ? 1 : -1;
        const w26RefX = brX + w26RefSide * 5.20;
        const w26RefOuterX = w26RefX + w26RefSide * 0.80;
        // Checkered steel refuge deck + outer channel rim
        darkRoofPb.box(1.66, 0.12, 2.10, w26RefX, deckY + 0.08, pz);
        darkRoofPb.box(0.10, 0.18, 2.10, w26RefOuterX, deckY - 0.02, pz);
        // Twin diagonal riveted steel cantilever brackets anchored into masonry pier shaft
        for (const w26Rdz of [-0.78, 0.78]) {
          darkRoofPb.strut(
            new THREE.Vector3(brX + w26RefSide * 3.15, deckY - 1.45, pz + w26Rdz),
            new THREE.Vector3(w26RefOuterX - w26RefSide * 0.06, deckY + 0.02, pz + w26Rdz),
            0.06,
            0.07,
            4
          );
        }
        // Perimeter steel safety handrail (outer face + North/South ends + 4 corner upright posts)
        darkRoofPb.box(0.06, 0.06, 2.10, w26RefOuterX, deckY + 1.08, pz);
        darkRoofPb.box(0.05, 0.05, 2.10, w26RefOuterX, deckY + 0.58, pz);
        for (const w26EndZ of [-1.02, 1.02]) {
          darkRoofPb.box(1.64, 0.06, 0.06, w26RefX, deckY + 1.08, pz + w26EndZ);
          darkRoofPb.box(0.06, 1.00, 0.06, w26RefOuterX, deckY + 0.58, pz + w26EndZ);
          darkRoofPb.box(0.06, 1.00, 0.06, brX + w26RefSide * 4.42, deckY + 0.58, pz + w26EndZ);
        }
        // Vietnam Railways red/white safety refuge marker plate on outer handrail
        crimsonPb.box(0.06, 0.34, 0.44, w26RefOuterX + w26RefSide * 0.04, deckY + 0.84, pz);
        whitePb.box(0.08, 0.10, 0.30, w26RefOuterX + w26RefSide * 0.05, deckY + 0.84, pz);
      }
    }
  }

  // NB-176..195: 9 Iconic Cantilevered Steel Truss Spans (Undulating Dragon-Spine Silhouette!)
  //   54 panels (6 per span, panel length = 2.7778m). Every chord, vertical post, X-diagonal,
  //   and overhead tie-beam connects exact shared 3D nodes -> ZERO floating struts!
  const panelsPerSpan = 6;
  const totalPanels = numSpans * panelsPerSpan; // 54
  const panelDz = bridgeLen / totalPanels;
  const trussHalfW = 2.35;
  const xTrussW = brX - trussHalfW;
  const xTrussE = brX + trussHalfW;

  // Compute authentic Long Biên undulating dragon-spine top-chord height at panel node k = 0..54:
  //   High cantilevered peaks (6.35m) over odd piers i = 1, 3, 5, 7,
  //   secondary portal/anchor peaks (3.85m) at piers i = 0, 2, 4, 6, 8, 9,
  //   graceful catenary saddles (2.45m) across mid-spans!
  const topChordY: number[] = [];
  for (let k = 0; k <= totalPanels; k++) {
    const spanFloat = k / panelsPerSpan;
    const nearPier = Math.round(spanFloat);
    const distFromPier = Math.abs(spanFloat - nearPier); // 0 at pier .. 0.5 at mid-span
    const isHighCantileverPier = nearPier % 2 === 1; // piers 1, 3, 5, 7
    const pierPeakH = isHighCantileverPier ? 6.35 : 3.85;
    const saddleH = 2.45;
    // Smooth cosine/parabolic cantilever curve from pier peak down to mid-span saddle
    const curve = Math.pow(1.0 - distFromPier * 2.0, 1.45);
    const h = saddleH + (pierPeakH - saddleH) * curve;
    topChordY.push(deckY + h);
  }

  const botY = deckY + 0.14;
  for (let k = 0; k <= totalPanels; k++) {
    const zk = zNorth + k * panelDz;
    const ty = topChordY[k];

    const pBotW = new THREE.Vector3(xTrussW, botY, zk);
    const pTopW = new THREE.Vector3(xTrussW, ty, zk);
    const pBotE = new THREE.Vector3(xTrussE, botY, zk);
    const pTopE = new THREE.Vector3(xTrussE, ty, zk);

    // Vertical riveted truss posts (node-locked!)
    const isPierPost = k % panelsPerSpan === 0;
    const postR = isPierPost ? 0.16 : 0.10;
    heroBridgeTrussPb.strut(pBotW, pTopW, postR, postR, 4);
    heroBridgeTrussPb.strut(pBotE, pTopE, postR, postR, 4);

    // Under-deck transverse steel floor girder supporting central track + cantilevered walkways
    heroBridgeTrussPb.box(9.2, 0.24, 0.26, brX, deckY - 0.08, zk);

    // Wave 14 (castShadow = false): Riveted steel gusset plates at major truss nodes & under-walkway cantilever knee-brackets
    if (isPierPost || k % 3 === 0) {
      darkRoofPb.box(0.18, 0.62, 0.62, xTrussW, ty - 0.06, zk);
      darkRoofPb.box(0.18, 0.62, 0.62, xTrussE, ty - 0.06, zk);
      darkRoofPb.box(0.18, 0.52, 0.56, xTrussW, botY + 0.08, zk);
      darkRoofPb.box(0.18, 0.52, 0.56, xTrussE, botY + 0.08, zk);
    }
    if (k % 2 === 0) {
      darkRoofPb.strut(
        new THREE.Vector3(xTrussW, deckY - 0.95, zk),
        new THREE.Vector3(brX - 4.35, deckY - 0.04, zk),
        0.055,
        0.065,
        4
      );
      darkRoofPb.strut(
        new THREE.Vector3(xTrussE, deckY - 0.95, zk),
        new THREE.Vector3(brX + 4.35, deckY - 0.04, zk),
        0.055,
        0.065,
        4
      );
    }
    // Overhead portal X-sway wind bracing at high cantilevered piers (piers 1, 3, 5, 7)
    if (isPierPost && ty - deckY >= 5.5) {
      darkRoofPb.strut(
        new THREE.Vector3(xTrussW, ty, zk),
        new THREE.Vector3(xTrussE, ty - 1.15, zk),
        0.055,
        0.055,
        4
      );
      darkRoofPb.strut(
        new THREE.Vector3(xTrussE, ty, zk),
        new THREE.Vector3(xTrussW, ty - 1.15, zk),
        0.055,
        0.055,
        4
      );
      // Wave 29: Overhead railway clearance/signal target disc at high cantilevered piers
      whitePb.box(0.56, 0.56, 0.08, brX, ty - 0.58, zk);
      crimsonPb.box(0.32, 0.32, 0.12, brX, ty - 0.58, zk);
    }

    // Overhead transverse top-chord tie-beams & corner gusset knee-braces (where clearance >= 4.2m above rail!)
    if (ty - deckY >= 4.35 && k % 2 === 0) {
      heroBridgeTrussPb.strut(pTopW, pTopE, 0.11, 0.11, 4);
      heroBridgeTrussPb.strut(
        new THREE.Vector3(xTrussW, ty - 0.68, zk),
        new THREE.Vector3(xTrussW + 0.78, ty, zk),
        0.065,
        0.065,
        4
      );
      heroBridgeTrussPb.strut(
        new THREE.Vector3(xTrussE, ty - 0.68, zk),
        new THREE.Vector3(xTrussE - 0.78, ty, zk),
        0.065,
        0.065,
        4
      );
    }

    if (k < totalPanels) {
      const zk1 = zNorth + (k + 1) * panelDz;
      const ty1 = topChordY[k + 1];

      const nBotW = new THREE.Vector3(xTrussW, botY, zk1);
      const nTopW = new THREE.Vector3(xTrussW, ty1, zk1);
      const nBotE = new THREE.Vector3(xTrussE, botY, zk1);
      const nTopE = new THREE.Vector3(xTrussE, ty1, zk1);

      // Top & bottom chords
      heroBridgeTrussPb.strut(pTopW, nTopW, 0.14, 0.14, 4);
      heroBridgeTrussPb.strut(pTopE, nTopE, 0.14, 0.14, 4);
      heroBridgeTrussPb.strut(pBotW, nBotW, 0.15, 0.15, 4);
      heroBridgeTrussPb.strut(pBotE, nBotE, 0.15, 0.15, 4);

      // Full double X-bracing diagonals in every panel (100% node-to-node!)
      heroBridgeTrussPb.strut(pBotW, nTopW, 0.072, 0.072, 4);
      heroBridgeTrussPb.strut(pTopW, nBotW, 0.072, 0.072, 4);
      heroBridgeTrussPb.strut(pBotE, nTopE, 0.072, 0.072, 4);
      heroBridgeTrussPb.strut(pTopE, nBotE, 0.072, 0.072, 4);
    }
  }

  // Entrance Portal Overhead Girder & "1899-1902 DAYDÉ & PILLÉ" Heritage Plaque (South & North Portals)
  for (const [pz, facing] of [
    [zSouth, 'south'] as const,
    [zNorth, 'north'] as const
  ]) {
    const pTop = deckY + 4.35;
    darkRoofPb.box(5.3, 0.92, 0.44, brX, pTop, pz);
    bronzePb.box(4.85, 0.68, 0.48, brX, pTop, pz);
    // Wave 14: Ornate cast-iron portal spandrel brackets & molded bronze plaque frame + corner rivets
    const zFace = facing === 'south' ? pz + 0.24 : pz - 0.24;
    goldPb.box(4.95, 0.07, 0.08, brX, pTop + 0.35, zFace);
    goldPb.box(4.95, 0.07, 0.08, brX, pTop - 0.35, zFace);
    for (const sx of [-1, 1]) {
      darkRoofPb.strut(
        new THREE.Vector3(brX + sx * 2.35, pTop - 1.15, pz),
        new THREE.Vector3(brX + sx * 1.45, pTop - 0.42, pz),
        0.06,
        0.06,
        4
      );
      goldPb.cyl(0.06, 0.06, 0.10, 5, brX + sx * 2.32, pTop + 0.26, zFace, { rx: Math.PI * 0.5 });
      goldPb.cyl(0.06, 0.06, 0.10, 5, brX + sx * 2.32, pTop - 0.26, zFace, { rx: Math.PI * 0.5 });
    }
    const zSign = facing === 'south' ? pz + 0.26 : pz - 0.26;
    add3DReliefInscription(
      goldPb,
      [
        { base: '1' },
        { base: '8' },
        { base: '9' },
        { base: '9' },
        { base: '-' },
        { base: '1' },
        { base: '9' },
        { base: '0' },
        { base: '2' },
        null,
        { base: 'D' },
        { base: 'A' },
        { base: 'Y' },
        { base: 'D' },
        { base: 'E', diacritic: 'acute' },
        null,
        { base: '&' },
        null,
        { base: 'P' },
        { base: 'I' },
        { base: 'L' },
        { base: 'L' },
        { base: 'E', diacritic: 'acute' }
      ],
      brX,
      pTop - 0.02,
      zSign,
      0.22,
      0.06,
      facing
    );
  }

  // NB-196..206: Central Wooden-Sleeper Railway Track + Vintage "Đầu Máy & Toa Tàu Hà Nội" Train
  const railTopY = deckY + 0.24;
  // Longitudinal steel stringers & twin steel rails + Wave 14: Inner steel bridge guard-rails & South semaphore signal
  darkRoofPb.box(0.18, 0.20, bridgeLen + 18.0, brX - 0.56, deckY + 0.04, -240.0);
  darkRoofPb.box(0.18, 0.20, bridgeLen + 18.0, brX + 0.56, deckY + 0.04, -240.0);
  granitePb.box(0.09, 0.12, bridgeLen + 18.0, brX - 0.56, railTopY - 0.04, -240.0);
  granitePb.box(0.09, 0.12, bridgeLen + 18.0, brX + 0.56, railTopY - 0.04, -240.0);
  darkRoofPb.box(0.06, 0.08, bridgeLen, brX - 0.36, railTopY - 0.05, -240.0);
  darkRoofPb.box(0.06, 0.08, bridgeLen, brX + 0.36, railTopY - 0.05, -240.0);
  // Vintage French-Indochina railway semaphore signal post at South bridge portal
  const sigX = brX + 2.55;
  const sigZ = zSouth + 2.8;
  darkRoofPb.cyl(0.06, 0.09, 5.4, 5, sigX, deckY + 2.7, sigZ);
  crimsonPb.box(1.15, 0.22, 0.08, sigX - 0.48, deckY + 4.85, sigZ, { rz: 0.18 });
  whitePb.box(0.16, 0.23, 0.10, sigX - 0.82, deckY + 4.92, sigZ, { rz: 0.18 });
  glowPb.sphere(0.13, 5, 3, sigX - 0.05, deckY + 4.85, sigZ + 0.12);

  // Wave 19: Riveted Steel Overhead Railway Signal Gantry at North Bridge Approach (zNorth - 2.6)
  const ganZ = zNorth - 2.6;
  const ganTopY = deckY + 4.95;
  for (const gxSide of [-1, 1]) {
    const gx = brX + gxSide * 2.55;
    // Twin vertical lattice leg uprights grounded into North abutment cap + diagonal bracing
    darkRoofPb.box(0.12, 5.25, 0.12, gx, deckY + 2.50, ganZ - 0.26);
    darkRoofPb.box(0.12, 5.25, 0.12, gx, deckY + 2.50, ganZ + 0.26);
    for (let lv = 0; lv < 4; lv++) {
      const y0 = deckY + 0.35 + lv * 1.12;
      const y1 = y0 + 1.12;
      darkRoofPb.strut(new THREE.Vector3(gx, y0, ganZ - 0.26), new THREE.Vector3(gx, y1, ganZ + 0.26), 0.032, 0.032, 4);
      darkRoofPb.strut(new THREE.Vector3(gx, y0, ganZ + 0.26), new THREE.Vector3(gx, y1, ganZ - 0.26), 0.032, 0.032, 4);
    }
  }
  // Overhead steel catwalk bridge, safety handrails & twin semaphore dolls with red/white blades & signal lamps
  darkRoofPb.box(5.45, 0.16, 0.72, brX, ganTopY, ganZ);
  darkRoofPb.box(5.45, 0.06, 0.06, brX, ganTopY + 0.86, ganZ - 0.34);
  darkRoofPb.box(5.45, 0.06, 0.06, brX, ganTopY + 0.86, ganZ + 0.34);
  for (let gp = -2; gp <= 2; gp++) {
    darkRoofPb.box(0.05, 0.86, 0.05, brX + gp * 1.25, ganTopY + 0.43, ganZ - 0.34);
    darkRoofPb.box(0.05, 0.86, 0.05, brX + gp * 1.25, ganTopY + 0.43, ganZ + 0.34);
  }
  for (const sxOff of [-1.05, 1.05]) {
    darkRoofPb.cyl(0.05, 0.065, 2.05, 4, brX + sxOff, ganTopY + 1.02, ganZ);
    crimsonPb.box(1.05, 0.20, 0.07, brX + sxOff + 0.46, ganTopY + 1.72, ganZ, { rz: sxOff < 0 ? 0.24 : -0.05 });
    whitePb.box(0.16, 0.21, 0.09, brX + sxOff + 0.76, ganTopY + 1.78, ganZ, { rz: sxOff < 0 ? 0.24 : -0.05 });
    glowPb.sphere(0.11, 4, 3, brX + sxOff, ganTopY + 1.70, ganZ - 0.12);
    silkPb.sphere(0.09, 4, 3, brX + sxOff, ganTopY + 1.44, ganZ - 0.12);
  }
  // Vertical maintenance access ladder on East gantry leg
  for (let rung = 0; rung < 9; rung++) {
    darkRoofPb.box(0.04, 0.04, 0.46, brX + 2.72, deckY + 0.45 + rung * 0.52, ganZ);
  }
  // 96 dark-timber railway sleepers spaced cleanly along the 150m deck
  for (let sl = 0; sl < 96; sl++) {
    const sz = zNorth - 4.0 + (sl * (bridgeLen + 8.0)) / 95;
    darkWoodPb.box(2.25, 0.12, 0.26, brX, deckY + 0.13, sz);
  }

  // Vintage Green-and-Crimson "Đầu Máy & Toa Tàu Hà Nội" Train crossing mid-bridge (z = -255..-223)
  //   1) Diesel-Heritage Locomotive heading South (+Z) at z = -227.5
  const locoZ = -227.5;
  crimsonPb.box(2.55, 0.52, 8.8, brX, railTopY + 0.52, locoZ);
  crimsonPb.box(2.40, 0.36, 0.65, brX, railTopY + 0.28, locoZ + 4.55, { rx: 0.35 }); // cowcatcher
  addColoredBox(vcFoliageAndTrainPb, '#21583b', 2.42, 1.85, 5.6, brX, railTopY + 1.68, locoZ + 0.8);
  addColoredBox(vcFoliageAndTrainPb, '#21583b', 2.52, 2.15, 2.7, brX, railTopY + 1.84, locoZ - 2.85);
  whitePb.box(2.56, 0.22, 8.4, brX, railTopY + 1.24, locoZ);
  darkRoofPb.box(2.58, 0.24, 8.5, brX, railTopY + 2.88, locoZ - 0.2);
  darkRoofPb.cyl(0.22, 0.26, 0.55, 6, brX, railTopY + 3.18, locoZ + 1.8); // exhaust stack
  glowPb.cyl(0.24, 0.24, 0.18, 6, brX, railTopY + 2.05, locoZ + 3.65, { rx: Math.PI * 0.5 }); // headlamp
  glowPb.box(1.95, 0.62, 0.14, brX, railTopY + 2.18, locoZ - 1.48);
  goldPb.cyl(0.22, 0.22, 0.08, 5, brX, railTopY + 1.38, locoZ + 3.65, { rx: Math.PI * 0.5 }); // star badge
  // Wave 14: Locomotive twin front steel buffers, brass bell, roof air-horn & side engine louver vents
  for (const bx of [-0.72, 0.72]) {
    darkRoofPb.cyl(0.16, 0.16, 0.34, 5, brX + bx, railTopY + 0.64, locoZ + 4.58, { rx: Math.PI * 0.5 });
  }
  goldPb.cone(0.14, 0.24, 5, brX, railTopY + 3.14, locoZ + 3.05);
  bronzePb.cyl(0.06, 0.09, 0.42, 4, brX - 0.45, railTopY + 3.12, locoZ - 2.2, { rx: Math.PI * 0.5 });
  for (const side of [-1, 1]) {
    for (let lv = 0; lv < 3; lv++) {
      darkRoofPb.box(0.08, 0.68, 0.92, brX + side * 1.24, railTopY + 1.92, locoZ - 0.2 + lv * 1.25);
    }
    goldPb.box(0.05, 1.35, 0.05, brX + side * 1.30, railTopY + 1.55, locoZ - 3.95);
  }

  //   2) Two Classic Hanoi-Saigon Passenger Coaches at z = -238.2 and z = -249.4
  for (const coachZ of [-238.2, -249.4]) {
    crimsonPb.box(2.56, 0.42, 9.8, brX, railTopY + 0.48, coachZ);
    addColoredBox(vcFoliageAndTrainPb, '#255e3e', 2.52, 2.05, 9.6, brX, railTopY + 1.70, coachZ);
    whitePb.box(2.56, 0.68, 9.4, brX, railTopY + 1.92, coachZ);
    crimsonPb.box(2.58, 0.14, 9.5, brX, railTopY + 1.48, coachZ);
    darkRoofPb.box(2.60, 0.28, 9.8, brX, railTopY + 2.84, coachZ);
    darkRoofPb.box(1.35, 0.20, 8.2, brX, railTopY + 3.04, coachZ); // clerestory roof vent
    darkRoofPb.box(1.65, 1.85, 0.95, brX, railTopY + 1.65, coachZ + 5.15); // inter-car bellows gangway
    for (let w = -3; w <= 3; w++) {
      glowPb.box(2.60, 0.54, 0.88, brX, railTopY + 1.94, coachZ + w * 1.24);
      // Wave 14: Coach window top drip-hood molding
      darkRoofPb.box(2.64, 0.06, 0.96, brX, railTopY + 2.24, coachZ + w * 1.24);
    }
    // Wave 14: Roof torpedo ventilator cowls along passenger coach clerestory
    for (const vz of [-3.2, 0.0, 3.2]) {
      darkRoofPb.cyl(0.14, 0.10, 0.22, 5, brX, railTopY + 3.22, coachZ + vz);
    }
  }
  // Steel bogie wheelsets & side-frames under locomotive & both coaches resting flush on railTopY
  for (const wz of [-224.8, -230.2, -235.0, -241.4, -246.2, -252.6]) {
    for (const side of [-0.66, 0.66]) {
      darkRoofPb.box(0.14, 0.34, 1.85, brX + side, railTopY + 0.42, wz);
    }
    for (const ax of [-0.65, 0.65]) {
      for (const side of [-0.56, 0.56]) {
        darkRoofPb.cyl(0.38, 0.38, 0.12, 6, brX + side, railTopY + 0.38, wz + ax, { rz: Math.PI * 0.5 });
      }
    }
  }

  // NB-207..212: Flanking Cantilever Motorbike/Pedestrian Walkways + Iron Railings + Bridge Lamps
  for (const side of [-1, 1]) {
    const walkX = brX + side * 3.55;
    const railOuterX = brX + side * 4.42;
    stonePb.box(1.68, 0.16, bridgeLen + 16.0, walkX, deckY + 0.08, -240.0);
    // Wave 29: Continuous inner steel safety curb separating railway corridor from motorbike lane
    darkRoofPb.box(0.14, 0.22, bridgeLen + 12.0, brX + side * 2.68, deckY + 0.20, -240.0);
    // Continuous outer iron handrails
    darkRoofPb.box(0.08, 0.08, bridgeLen + 16.0, railOuterX, deckY + 1.12, -240.0);
    darkRoofPb.box(0.06, 0.06, bridgeLen + 16.0, railOuterX, deckY + 0.62, -240.0);
    for (let rp = 0; rp <= 30; rp++) {
      const rz = zNorth - 4.0 + (rp * (bridgeLen + 8.0)) / 30;
      // Leave clean opening on West walkway at z = -236 for stair down to Bãi Giữa
      if (side === -1 && Math.abs(rz - (-236.0)) < 2.2) continue;
      darkRoofPb.box(0.08, 1.12, 0.08, railOuterX, deckY + 0.56, rz);
      if (rp % 5 === 0) {
        darkRoofPb.cyl(0.05, 0.07, 2.65, 4, railOuterX, deckY + 1.95, rz);
        // Wave 29: Riveted iron gooseneck bracket arm & conical metal lamp hood connecting post to globe
        const w29LampX = railOuterX - side * 0.25;
        darkRoofPb.strut(
          new THREE.Vector3(railOuterX, deckY + 3.22, rz),
          new THREE.Vector3(w29LampX, deckY + 3.44, rz),
          0.032,
          0.036,
          4
        );
        darkRoofPb.cone(0.24, 0.14, 4, w29LampX, deckY + 3.44, rz);
        glowPb.sphere(0.17, 5, 3, w29LampX, deckY + 3.28, rz);
      }
    }
  }
  // Vintage motorbikes crossing East/West cantilever lanes
  for (const [mx, mz, col] of [
    [brX - 3.55, -206.0, '#b52828'],
    [brX - 3.55, -268.0, '#275778'],
    [brX + 3.55, -220.0, '#2c6b45'],
    [brX + 3.55, -282.0, '#c28b29']
  ] as const) {
    addColoredBox(vcFoliageAndTrainPb, col, 0.44, 0.48, 1.35, mx, deckY + 0.54, mz);
    darkRoofPb.cyl(0.26, 0.26, 0.09, 5, mx, deckY + 0.42, mz - 0.48, { rz: Math.PI * 0.5 });
    darkRoofPb.cyl(0.26, 0.26, 0.09, 5, mx, deckY + 0.42, mz + 0.48, { rz: Math.PI * 0.5 });
  }

  // NB-213..216: Historic Iron Stepped Stairway descending from West Walkway to Bãi Giữa Sandbar
  const stairX = brX - 5.15;
  const stairZ0 = -236.0;
  const stairDrop = deckY - sandbarY; // ~6.62m
  const midLandingY = sandbarY + stairDrop * 0.5;
  // Grounded stone footing pad + steel support columns (-1.8m embed into sandbar!)
  stonePb.box(2.6, 1.9, 3.2, stairX, sandbarY - 0.80, stairZ0 + 6.8);
  darkRoofPb.box(1.5, 0.16, 1.8, stairX + 0.45, deckY + 0.08, stairZ0);
  darkRoofPb.box(1.8, 0.16, 2.2, stairX, midLandingY, stairZ0 + 3.8);
  darkRoofPb.cyl(0.11, 0.13, (midLandingY - sandbarY) + 1.8, 4, stairX - 0.72, sandbarY - 0.9 + (midLandingY - sandbarY + 1.8) * 0.5, stairZ0 + 3.8);
  darkRoofPb.cyl(0.11, 0.13, (midLandingY - sandbarY) + 1.8, 4, stairX + 0.72, sandbarY - 0.9 + (midLandingY - sandbarY + 1.8) * 0.5, stairZ0 + 3.8);
  // Flight 1 (deckY -> midLandingY) & Flight 2 (midLandingY -> sandbarY) + iron handrails
  for (let s = 0; s < 10; s++) {
    const t = (s + 0.5) / 10;
    darkRoofPb.box(1.25, 0.09, 0.34, stairX, deckY - t * (stairDrop * 0.5), stairZ0 + 0.5 + t * 3.0);
    darkRoofPb.box(1.25, 0.09, 0.34, stairX, midLandingY - t * (stairDrop * 0.5), stairZ0 + 4.3 + t * 2.8);
  }
  for (const rxOff of [-0.62, 0.62]) {
    darkRoofPb.strut(
      new THREE.Vector3(stairX + rxOff, deckY + 0.95, stairZ0 + 0.4),
      new THREE.Vector3(stairX + rxOff, midLandingY + 0.95, stairZ0 + 3.6),
      0.045,
      0.045,
      4
    );
    darkRoofPb.strut(
      new THREE.Vector3(stairX + rxOff, midLandingY + 0.95, stairZ0 + 4.2),
      new THREE.Vector3(stairX + rxOff, sandbarY + 0.95, stairZ0 + 7.2),
      0.045,
      0.045,
      4
    );
    // Wave 14: Structural iron stair stringers underneath both flights
    darkRoofPb.strut(
      new THREE.Vector3(stairX + rxOff, deckY - 0.04, stairZ0 + 0.4),
      new THREE.Vector3(stairX + rxOff, midLandingY - 0.04, stairZ0 + 3.6),
      0.075,
      0.075,
      4
    );
    darkRoofPb.strut(
      new THREE.Vector3(stairX + rxOff, midLandingY - 0.04, stairZ0 + 4.2),
      new THREE.Vector3(stairX + rxOff, sandbarY + 0.04, stairZ0 + 7.2),
      0.075,
      0.075,
      4
    );
  }

  // NB-217..218: Bãi Giữa Alluvial Banana & Corn Garden (kept outside bridge corridor & <= 3.1m tall!)
  //   West banana grove (x = 1051..1059) & East sweet-corn garden + bamboo watch-hut (x = 1076..1085)
  for (let bp = 0; bp < 8; bp++) {
    const bx = 1051.5 + (bp % 2) * 4.6;
    const bz = -249.0 + Math.floor(bp / 2) * 8.2;
    barkPb.cyl(0.11, 0.16, 2.25, 5, bx, sandbarY + 1.0, bz);
    for (let lf = 0; lf < 4; lf++) {
      const ang = (lf / 4) * Math.PI * 2 + bp * 0.4;
      addColoredBox(
        vcFoliageAndTrainPb,
        lf % 2 === 0 ? '#4ca136' : '#5cb342',
        1.55,
        0.06,
        0.46,
        bx + Math.cos(ang) * 0.78,
        sandbarY + 2.15,
        bz + Math.sin(ang) * 0.78,
        -ang,
        0,
        -0.32
      );
    }
  }
  // Sweet-corn rows & Wave 24 upgraded flood-elevated Bãi Giữa stilt watch-hut (Chòi Canh Sàn Bãi Giữa)
  for (let row = 0; row < 4; row++) {
    const rx = 1076.5 + row * 2.2;
    addColoredBox(vcFoliageAndTrainPb, '#529c38', 0.55, 1.35, 18.0, rx, sandbarY + 0.68, -238.0);
    addColoredBox(vcFoliageAndTrainPb, '#dec252', 0.24, 0.22, 17.4, rx, sandbarY + 1.42, -238.0);
  }
  const w24HutX = 1081.5;
  const w24HutZ = -223.0;
  const w24HutDeckY = sandbarY + 1.55;
  // 4 grounded timber stilts (-0.6m embed into sandbar) + diagonal flood-braces
  for (const w24Hx of [-1.20, 1.20]) {
    for (const w24Hz of [-1.20, 1.20]) {
      barkPb.cyl(0.085, 0.105, 2.18, 5, w24HutX + w24Hx, sandbarY + 0.48, w24HutZ + w24Hz);
      darkWoodPb.box(0.11, 1.88, 0.11, w24HutX + w24Hx, w24HutDeckY + 0.94, w24HutZ + w24Hz);
    }
    darkWoodPb.strut(
      new THREE.Vector3(w24HutX + w24Hx, sandbarY + 0.12, w24HutZ - 1.20),
      new THREE.Vector3(w24HutX + w24Hx, w24HutDeckY - 0.08, w24HutZ + 1.20),
      0.045,
      0.045,
      4
    );
    darkWoodPb.strut(
      new THREE.Vector3(w24HutX + w24Hx, sandbarY + 0.12, w24HutZ + 1.20),
      new THREE.Vector3(w24HutX + w24Hx, w24HutDeckY - 0.08, w24HutZ - 1.20),
      0.045,
      0.045,
      4
    );
  }
  // Elevated wooden stilt floor deck, floor joists, rear slatted windbreak walls & lookout railing
  darkWoodPb.box(2.78, 0.14, 2.78, w24HutX, w24HutDeckY, w24HutZ);
  darkWoodPb.box(2.74, 0.14, 0.14, w24HutX, w24HutDeckY - 0.12, w24HutZ - 1.16);
  darkWoodPb.box(2.74, 0.14, 0.14, w24HutX, w24HutDeckY - 0.12, w24HutZ + 1.16);
  darkWoodPb.box(0.10, 1.15, 2.36, w24HutX + 1.20, w24HutDeckY + 0.64, w24HutZ);
  darkWoodPb.box(2.36, 1.15, 0.10, w24HutX, w24HutDeckY + 0.64, w24HutZ + 1.20);
  darkWoodPb.box(2.36, 0.08, 0.08, w24HutX, w24HutDeckY + 0.88, w24HutZ - 1.20);
  darkWoodPb.box(0.08, 0.08, 2.36, w24HutX - 1.20, w24HutDeckY + 0.88, w24HutZ);
  darkWoodPb.box(0.06, 0.84, 0.06, w24HutX, w24HutDeckY + 0.46, w24HutZ - 1.20);
  // Angled bamboo access ladder climbing from sandbar up to West stilt deck edge
  for (const w24Lz of [-0.26, 0.26]) {
    darkWoodPb.strut(
      new THREE.Vector3(w24HutX - 2.10, sandbarY - 0.05, w24HutZ + w24Lz),
      new THREE.Vector3(w24HutX - 1.36, w24HutDeckY + 0.18, w24HutZ + w24Lz),
      0.04,
      0.04,
      4
    );
  }
  for (let w24Rung = 0; w24Rung < 5; w24Rung++) {
    const w24Rt = (w24Rung + 0.5) / 5;
    sandPb.box(0.06, 0.05, 0.54, w24HutX - 2.10 + w24Rt * 0.74, sandbarY + w24Rt * (w24HutDeckY - sandbarY), w24HutZ);
  }
  // Round 5 Focal Upgrade: Opera Square Colonial Tiered Fountain Centerpiece + 6 Parisian Streetlamps + Red River Barge Mooring Pier
  const fqX = 964.0;
  const fqZ = -240.0;
  const fqY = ctx.getHeight(fqX, fqZ);
  granitePb.cyl(5.2, 5.6, 0.72, 10, fqX, fqY + 0.36, fqZ);
  whitePb.cyl(3.8, 4.1, 0.45, 10, fqX, fqY + 0.92, fqZ);
  granitePb.cyl(1.35, 1.65, 1.85, 8, fqX, fqY + 1.85, fqZ);
  whitePb.cyl(2.15, 1.45, 0.36, 8, fqX, fqY + 2.88, fqZ);
  goldPb.cyl(0.42, 0.65, 1.45, 6, fqX, fqY + 3.65, fqZ);
  goldPb.sphere(0.36, 6, 4, fqX, fqY + 4.52, fqZ);
  // 6 Parisian-style colonial streetlamp standards framing Cách Mạng Tháng Tám Square
  for (let sl = 0; sl < 6; sl++) {
    const a = (sl / 6) * Math.PI * 2 + 0.25;
    const lx = fqX + Math.cos(a) * 11.5;
    const lz = fqZ + Math.sin(a) * 11.5;
    const ly = ctx.getHeight(lx, lz);
    granitePb.cyl(0.28, 0.36, 0.65, 6, lx, ly + 0.32, lz);
    darkRoofPb.cyl(0.08, 0.12, 4.2, 5, lx, ly + 2.65, lz);
    glowPb.sphere(0.24, 6, 4, lx, ly + 4.92, lz);
  }
  // Red River timber-and-steel barge mooring pier extending beneath Long Biên Bridge
  const rpX = 1070.0;
  const rpZ = -212.0;
  granitePb.box(16.0, 2.8, 4.2, rpX, sandbarY - 0.85, rpZ);
  darkWoodPb.box(15.4, 0.22, 3.6, rpX, sandbarY + 0.62, rpZ);
  for (const bx of [rpX - 5.5, rpX, rpX + 5.5]) {
    bronzePb.cyl(0.15, 0.18, 0.55, 5, bx, sandbarY + 0.92, rpZ + 1.45);
  }

  // Flush overhanging thatched gable roof seated on stilt cabin corner posts + bamboo ridge & warm guard lantern
  sandPb.add(createGableRoofGeometry(3.45, 3.45, 1.08, 0.16, 'x').translate(w24HutX, w24HutDeckY + 1.84, w24HutZ));
  sandPb.cyl(0.07, 0.07, 3.55, 5, w24HutX, w24HutDeckY + 2.94, w24HutZ, { rz: Math.PI * 0.5 });
  glowPb.sphere(0.11, 4, 3, w24HutX - 0.95, w24HutDeckY + 1.62, w24HutZ);

  // Wave 19: Bãi Giữa Bamboo Vegetable Trellises (Giàn Mướp / Giàn Rau) & Raised Furrow Beds (outside bridge corridor, <= 2.2m tall!)
  for (const [tx, tz, spanX, spanZ] of [
    [1055.8, -221.2, 5.4, 3.2],
    [1079.5, -250.4, 6.2, 3.2]
  ] as const) {
    // 6 grounded bamboo upright poles + overhead bamboo lattice crossbars
    for (let px = -1; px <= 1; px++) {
      for (const pz of [-1, 1]) {
        barkPb.cyl(0.05, 0.065, 2.15, 4, tx + px * (spanX * 0.46), sandbarY + 0.88, tz + pz * (spanZ * 0.44));
      }
      sandPb.cyl(0.04, 0.04, spanZ + 0.25, 4, tx + px * (spanX * 0.46), sandbarY + 1.90, tz, { rx: Math.PI * 0.5 });
    }
    for (const pz of [-0.44, 0.0, 0.44]) {
      sandPb.cyl(0.04, 0.04, spanX + 0.30, 4, tx, sandbarY + 1.94, tz + pz * spanZ, { rz: Math.PI * 0.5 });
    }
    // Lush overhead gourd vine mat + small hanging gourds + raised soil furrow beds below
    addColoredBox(vcFoliageAndTrainPb, '#3c882e', spanX * 0.94, 0.16, spanZ * 0.92, tx, sandbarY + 2.04, tz);
    addColoredBox(vcFoliageAndTrainPb, '#52a33e', spanX * 0.72, 0.14, spanZ * 0.68, tx + 0.2, sandbarY + 2.14, tz - 0.1);
    for (const gx of [-1.6, 0.0, 1.6]) {
      addColoredCyl(vcFoliageAndTrainPb, '#9ec947', 0.07, 0.09, 0.34, 4, tx + gx, sandbarY + 1.76, tz + (gx === 0 ? 0.5 : -0.45));
    }
    for (const fz of [-0.72, 0.72]) {
      darkWoodPb.box(spanX * 0.88, 0.18, 0.78, tx, sandbarY + 0.09, tz + fz);
      addColoredBox(vcFoliageAndTrainPb, '#4ca136', spanX * 0.82, 0.20, 0.52, tx, sandbarY + 0.24, tz + fz);
    }
  }

  // NB-219..220: 2 Moored Red River Wooden Boats (Thuyền Gỗ Sông Hồng)
  for (const [bx, bz, yaw] of [
    [1052.5, -274.0, 0.18] as const,
    [1082.5, -196.0, -0.22] as const
  ]) {
    const hullY = riverWaterY + 0.18;
    darkWoodPb.box(2.15, 0.56, 8.6, bx, hullY, bz, { ry: yaw });
    darkWoodPb.cone(1.08, 2.2, 4, bx + Math.sin(yaw) * 5.1, hullY + 0.12, bz + Math.cos(yaw) * 5.1, {
      rx: Math.PI * 0.5,
      ry: yaw
    });
    darkWoodPb.cone(0.98, 1.9, 4, bx - Math.sin(yaw) * 4.9, hullY + 0.12, bz - Math.cos(yaw) * 4.9, {
      rx: -Math.PI * 0.5,
      ry: yaw
    });
    // Woven bamboo sampan arched cabin canopy + glowing stern lantern + mooring post
    sandPb.cyl(1.02, 1.02, 3.4, 6, bx, hullY + 0.62, bz, { rx: Math.PI * 0.5, ry: yaw });
    // Wave 29: Grounded bamboo stern lantern pole supporting the glowing stern lantern
    darkWoodPb.cyl(0.03, 0.038, 1.02, 4, bx, hullY + 0.64, bz + 2.8);
    silkPb.sphere(0.18, 5, 3, bx, hullY + 1.15, bz + 2.8);
    darkWoodPb.cyl(0.08, 0.10, 2.2, 4, bx + 2.4, riverWaterY + 0.4, bz + 2.6);
    // Wave 19: Paired sculpted sampan oars (loom shafts, angled paddle blades & thole-pins), bamboo fish-trap & mooring rope
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    for (const oarSide of [-1, 1]) {
      const ox = bx + oarSide * 1.08 * cosY - 2.0 * sinY;
      const oz = bz - oarSide * 1.08 * sinY - 2.0 * cosY;
      // Wooden thole-pin on gunwale
      darkWoodPb.cyl(0.035, 0.04, 0.26, 4, ox, hullY + 0.34, oz);
      // Cylindrical oar loom shaft + flat paddle blade
      darkWoodPb.cyl(0.038, 0.042, 3.6, 4, ox + oarSide * 0.18, hullY + 0.44, oz - 0.55, {
        rx: Math.PI * 0.5 - 0.12,
        ry: yaw + oarSide * 0.16
      });
      darkWoodPb.box(0.24, 0.04, 0.92, ox + oarSide * 0.46, hullY + 0.24, oz - 2.35, {
        ry: yaw + oarSide * 0.16,
        rz: oarSide * 0.20
      });
    }
    // Woven bamboo conical fish-trap basket (lờ cá) on foredeck + taut mooring rope to stake
    sandPb.cone(0.32, 0.78, 5, bx + sinY * 2.55, hullY + 0.48, bz + cosY * 2.55, { rx: Math.PI * 0.5, ry: yaw + 0.4 });
    sandPb.strut(
      new THREE.Vector3(bx + sinY * 3.8 + 0.4 * cosY, hullY + 0.34, bz + cosY * 3.8 - 0.4 * sinY),
      new THREE.Vector3(bx + 2.4, riverWaterY + 1.15, bz + 2.6),
      0.025,
      0.025,
      4
    );
  }

  // Finalize HanoiOperaLongBienComplex merged meshes (ONLY 2 hero meshes have castShadow = true!)
  const matVcSolid = getSharedVertexColorMat(
    ctx,
    0.75,
    0.0,
    ctx.materials.jadeRoof ?? ctx.materials.stone
  );
  const matVcRiver = getSharedVertexColorMat(
    ctx,
    0.30,
    0.15,
    ctx.materials.bronzePatina ?? ctx.materials.granite
  );

  finalizeAndAddMesh(
    group,
    heroOperaPb,
    'HanoiOperaHeroFacade',
    ctx.materials.agedYellowPlaster ?? ctx.materials.yellowOchrePlaster,
    true,
    true,
    2.6
  );
  finalizeAndAddMesh(
    group,
    heroBridgeTrussPb,
    'LongBienBridgeHeroTruss',
    ctx.materials.granite,
    true,
    true,
    2.4
  );

  finalizeAndAddMesh(group, whitePb, 'OperaAndBridgeWhiteStonework', ctx.materials.whitePlaster, false, true, 2.4);
  finalizeAndAddMesh(
    group,
    ochrePb,
    'OperaPedimentOchreTrim',
    ctx.materials.yellowOchrePlaster,
    false,
    true,
    2.4
  );
  finalizeAndAddMesh(group, stonePb, 'OperaParvisAndLongBienMasonry', ctx.materials.stone, false, true, 2.8);
  finalizeAndAddMesh(group, granitePb, 'OperaPlazaAndRailFoundations', ctx.materials.granite, false, true, 3.2);
  finalizeAndAddMesh(group, darkRoofPb, 'OperaMansardDomesAndIronwork', ctx.materials.darkRoof, false, true, 2.2);
  finalizeAndAddMesh(group, crimsonPb, 'LongBienTrainAndCycloCrimson', ctx.materials.crimsonLacquer, false, true, 2.0);
  finalizeAndAddMesh(
    group,
    darkWoodPb,
    'LongBienSleepersAndRiverBoats',
    ctx.materials.darkWood,
    false,
    true,
    1.8
  );
  finalizeAndAddMesh(
    group,
    sandPb,
    'BaiGiuaSandbarAndSampanMats',
    ctx.materials.bambooWeave ?? ctx.materials.ochreSand ?? ctx.materials.stone,
    false,
    true,
    2.6
  );
  finalizeAndAddMesh(group, goldPb, 'OperaGildedFinialsAndPlaques', ctx.materials.gold, false, false);
  finalizeAndAddMesh(group, bronzePb, 'OperaCandelabraAndPortalPlaques', ctx.materials.bronze, false, true);
  finalizeAndAddMesh(group, barkPb, 'OperaAndBaiGiuaTreeTrunks', ctx.materials.bark, false, true, 1.5);
  finalizeAndAddMesh(group, voidPb, 'OperaLoggiaShadowRecesses', ctx.materials.darkVoid, false, false);
  finalizeAndAddMesh(
    group,
    glowPb,
    'OperaFoyerAndTrainWarmGlow',
    ctx.materials.lanternCore ?? ctx.materials.lanternSilk,
    false,
    false
  );
  finalizeAndAddMesh(group, silkPb, 'RedRiverBoatLanterns', ctx.materials.lanternSilk, false, false);
  const operaLeafMat =
    ctx.materialLib?.getOrCreateStandard({
      map: ctx.pbr.leafAtlas,
      alphaTest: 0.42,
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.02,
      side: THREE.DoubleSide
    }) ?? ctx.materials.bark;
  finalizeAndAddMesh(group, operaLeafPb, 'OperaBoulevardBotanicalCanopy', operaLeafMat, false, false);
  finalizeAndAddMesh(group, vcFoliageAndTrainPb, 'OperaShuttersTrainAndBaiGiuaFoliage', matVcSolid, false, true);
  finalizeAndAddMesh(group, vcRiverWaterPb, 'SongHongRiverAndFountainWater', matVcRiver, false, true);

  tagMotifIds(group, ['HV-A06', 'HV-D10', 'HV-I01', 'NB-111', 'NB-165', 'NB-195', 'NB-220']);
  ctx.scene.add(group);
  return group;
}

/**
 * Builds and mounts both Thủ Đô Hà Nội landmark complexes (`BaDinhMausoleumComplex` and
 * `HanoiOperaLongBienComplex`) directly onto `ctx.scene`.
 */
export function buildHanoiCapitalTrioLandmarks(
  ctx: VietnamBuilderContext
): HanoiCapitalTrioBuildResult {
  const flagUniforms: FlagUniformEntry[] = [];

  buildBaDinhMausoleumComplex(ctx, flagUniforms);
  buildHanoiOperaLongBienComplex(ctx, flagUniforms);

  return { flagUniforms };
}
