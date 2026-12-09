import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { InkWashSharedUniforms } from './shaders';
import {
  createInkCloudRibbonMaterial,
  createInkFoliageMaterial,
  createInkTrailMaterial,
  createInkWashObjectMaterial,
} from './shaders';
import type { InkWashTextureBundle } from './textures';
import { SW_LOTUS_LAKE, WATER_LEVEL, getBaseTerrainHeight, getRiverCenterX, getRiverHalfWidth } from './terrain';

export interface InkWashNatureResult {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

interface CraneAgent {
  root: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  baseY: number;
  speed: number;
  phase: number;
  flapSpeed: number;
}

interface KoiAgent {
  root: THREE.Group;
  tail: THREE.Mesh;
  centerZ: number;
  spanZ: number;
  lateralOffset: number;
  speed: number;
  phase: number;
}

interface FallingLeafState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spin: number;
  scale: number;
  baseX: number;
  baseZ: number;
  maxY: number;
}

interface FloatingLanternState {
  z: number;
  lateral: number;
  speed: number;
  bobPhase: number;
  scale: number;
}

interface CloudRibbonState {
  mesh: THREE.Mesh;
  baseX: number;
  speed: number;
  range: number;
}

// Pre-allocated scratch transforms for ZERO per-frame heap allocations
const _scratchMatrix = new THREE.Matrix4();
const _scratchPos = new THREE.Vector3();
const _scratchQuat = new THREE.Quaternion();
const _scratchEuler = new THREE.Euler();
const _scratchScale = new THREE.Vector3();

function createSeededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Organically curved & gnarly branch geometry with subtle vertex noise displacement
 * so no trunk or bough ever looks like a rigid straight cylinder.
 */
function createBranchGeo(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 7,
  radialSegments = 5,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, 1.0, radialSegments, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const center = new THREE.Vector3();
  const vertex = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const radius = THREE.MathUtils.lerp(radiusStart, radiusEnd, t);
    curve.getPointAt(t, center);
    for (let j = 0; j <= radialSegments; j++) {
      const idx = i * (radialSegments + 1) + j;
      if (idx < pos.count) {
        vertex.fromBufferAttribute(pos, idx);
        const knot = 1.0 + Math.sin(t * 14.0 + j * 1.9) * 0.14;
        vertex.sub(center).multiplyScalar(radius * knot).add(center);
        pos.setXYZ(idx, vertex.x, vertex.y, vertex.z);
      }
    }
  }
  geo.computeVertexNormals();
  return geo.toNonIndexed();
}

/**
 * Helper to verify a candidate tree spot stays clear of major plazas, bridges, and river channels.
 */
function isClearForVegetation(x: number, z: number): boolean {
  const h = getBaseTerrainHeight(x, z);
  if (h < 0.75 || h > 34.0) return false;
  // Keep open plazas & main monuments unobstructed
  const clearZones: Array<[number, number, number]> = [
    [0, 145, 36], // Quảng Trường Nghênh Phong
    [0, -155, 26], // Bảo Tháp Mặc Vân
    [74, 82, 23], // Thái Cực Bát Quái Đài
    [-72, -106, 20], // Kỳ Bàn Cờ Vây
    [-128, -42, 32], // Tĩnh Viện Thiền Đá
    [118, 22, 26], // Bi Lâm & Ấn Ngọc
    [-26, -18, 9], // Lầu Thủy Tạ
    [142, -92, 14], // Đài Cầm Cổ
    [78, -142, 13], // Lầu Thưởng Nguyệt
    [-134, 68, 12], // Trà Thất Trúc Lâm
    [SW_LOTUS_LAKE.x, SW_LOTUS_LAKE.z, 27], // Hồ Sen Tây Nam
    [42, -108, 22], // Hồ Sen Phía Bắc
  ];
  for (const [cx, cz, cr] of clearZones) {
    if (Math.hypot(x - cx, z - cz) < cr) return false;
  }
  // Keep central Scroll Gallery Boulevard clear
  if (Math.abs(x) < 16 && z < -54 && z > -136) return false;
  return true;
}

/**
 * Pushes a lush 3D multi-layered Sumi-e brush canopy (2 angled horizontal umbrella cards + 2 crossed
 * vertical cards) so EVERY tree looks full, painterly, and layered from BOTH walking eye-level AND
 * straight-down 90° Top-Down aerial view!
 */
function pushLayeredCanopy(
  cx: number,
  cy: number,
  cz: number,
  scaleX: number,
  scaleY: number,
  rand: () => number,
  dummy: THREE.Object3D,
  matrices: THREE.Matrix4[],
  tints: THREE.Color[],
  tintColor: THREE.Color,
): void {
  // 1. Two overlapping gently-tilted horizontal umbrella brush cards (crucial for rich Top-Down silhouette!)
  for (let h = 0; h < 2; h++) {
    dummy.position.set(
      cx + (rand() - 0.5) * scaleX * 0.25,
      cy + (h === 0 ? 0.15 : 0.65) * scaleY * 0.35,
      cz + (rand() - 0.5) * scaleX * 0.25,
    );
    dummy.rotation.set(-Math.PI * (0.43 + rand() * 0.08), rand() * Math.PI * 2, (rand() - 0.5) * 0.18);
    const s = scaleX * (h === 0 ? 1.05 : 0.84);
    dummy.scale.set(s, s * 0.92, s);
    dummy.updateMatrix();
    matrices.push(dummy.matrix.clone());
    tints.push(tintColor.clone());
  }

  // 2. Two crossed vertical brush-stroke cards (crucial for rich ground-level layered depth!)
  for (let v = 0; v < 2; v++) {
    dummy.position.set(
      cx + (rand() - 0.5) * scaleX * 0.2,
      cy,
      cz + (rand() - 0.5) * scaleX * 0.2,
    );
    dummy.rotation.set(-0.18 + (rand() - 0.5) * 0.2, v * Math.PI * 0.5 + rand() * 0.4, (rand() - 0.5) * 0.16);
    dummy.scale.set(scaleX * 0.92, scaleY * 0.78, scaleX * 0.92);
    dummy.updateMatrix();
    matrices.push(dummy.matrix.clone());
    tints.push(tintColor.clone());
  }
}

function createRedCrownedCrane(
  whiteMat: THREE.Material,
  blackInkMat: THREE.Material,
  vermilionMat: THREE.Material,
): { root: THREE.Group; leftWing: THREE.Group; rightWing: THREE.Group } {
  const root = new THREE.Group();

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 7), whiteMat);
  body.scale.set(0.85, 0.72, 2.25);
  root.add(body);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.7, 6), whiteMat);
  neck.rotation.x = Math.PI * 0.44;
  neck.position.set(0, 0.09, 0.72);
  root.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 7, 7), whiteMat);
  head.position.set(0, 0.17, 1.04);
  root.add(head);

  const crest = new THREE.Mesh(new THREE.SphereGeometry(0.072, 7, 5), vermilionMat);
  crest.scale.set(1.0, 0.68, 1.25);
  crest.position.set(0, 0.25, 1.05);
  root.add(crest);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.3, 5), blackInkMat);
  beak.rotation.x = Math.PI * 0.5;
  beak.position.set(0, 0.16, 1.25);
  root.add(beak);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.62, 5), blackInkMat);
  tail.rotation.x = -Math.PI * 0.5;
  tail.scale.set(1.2, 1.0, 0.45);
  tail.position.set(0, 0.0, -0.72);
  root.add(tail);

  const buildWing = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.18, 0.04, 0.08);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.036, 0.46), whiteMat);
    inner.position.set(side * 0.49, 0, 0);
    pivot.add(inner);
    const outer = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.028, 0.36), blackInkMat);
    outer.position.set(side * 1.3, 0, -0.06);
    outer.rotation.y = side * -0.14;
    pivot.add(outer);
    return pivot;
  };

  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);
  root.add(leftWing);
  root.add(rightWing);
  return { root, leftWing, rightWing };
}

function createInkKoi(
  bodyMat: THREE.Material,
  finMat: THREE.Material,
  hasVermilionSpot: boolean,
  vermilionMat: THREE.Material,
  trailMat: THREE.Material,
): { root: THREE.Group; tail: THREE.Mesh } {
  const root = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 7), bodyMat);
  torso.scale.set(0.68, 0.55, 2.45);
  root.add(torso);

  if (hasVermilionSpot) {
    const spot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 5), vermilionMat);
    spot.scale.set(0.9, 0.3, 1.3);
    spot.position.set(0, 0.072, 0.14);
    root.add(spot);
  }

  const finGeo = new THREE.ConeGeometry(0.09, 0.26, 4);
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(finGeo, finMat);
    fin.rotation.z = side * Math.PI * 0.45;
    fin.rotation.x = -0.35;
    fin.scale.set(0.3, 1.0, 0.8);
    fin.position.set(side * 0.14, -0.02, 0.06);
    root.add(fin);
  }

  const tailGeo = new THREE.ConeGeometry(0.14, 0.42, 4);
  tailGeo.rotateX(Math.PI * 0.5);
  tailGeo.scale(0.25, 1.0, 1.0);
  tailGeo.translate(0, 0, -0.2);
  const tail = new THREE.Mesh(tailGeo, finMat);
  tail.position.set(0, 0, -0.34);
  root.add(tail);

  // Flowing wet-ink trail ribbon ("Vết cọ động") fading smoothly behind swimming Koi
  const trailGeo = new THREE.PlaneGeometry(0.75, 3.8);
  trailGeo.rotateX(-Math.PI / 2);
  trailGeo.translate(0, 0.04, -2.3);
  const trail = new THREE.Mesh(trailGeo, trailMat);
  root.add(trail);

  return { root, tail };
}

export function buildInkWashNatureFx(
  uniforms: InkWashSharedUniforms,
  textures: InkWashTextureBundle,
): InkWashNatureResult {
  const group = new THREE.Group();
  group.name = 'InkWashNatureFxGroup';
  const rand = createSeededRand(202608);

  const barkMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#252424',
    outlineStrength: 0.82,
    useWoodMap: true,
    customMap: textures.woodGrain,
  });
  // Mineral jade-ink bamboo culms (#2e4f49)
  const bambooStalkMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#2d4d46',
    outlineStrength: 0.7,
    edgeBleed: 0.28,
  });

  // Layered Alpha-Card Brush Foliage Materials in the 3-Mineral Thủy Mặc Đạm Thái palette
  const pineFoliageMat = createInkFoliageMaterial(uniforms, textures.pineFoliage, false, '#264943', 0.28);
  const willowFoliageMat = createInkFoliageMaterial(uniforms, textures.willowFoliage, false, '#2e6b62', 0.22);
  const ginkgoFoliageMat = createInkFoliageMaterial(uniforms, textures.ginkgoFoliage, false, '#c99a45', 0.18);
  const mapleFoliageMat = createInkFoliageMaterial(uniforms, textures.mapleFoliage, true);
  const plumFoliageMat = createInkFoliageMaterial(uniforms, textures.plumBlossomFoliage, true);

  const trunkGeos: THREE.BufferGeometry[] = [];
  const pineMatrices: THREE.Matrix4[] = [];
  const pineTints: THREE.Color[] = [];
  const willowMatrices: THREE.Matrix4[] = [];
  const willowTints: THREE.Color[] = [];
  const ginkgoMatrices: THREE.Matrix4[] = [];
  const ginkgoTints: THREE.Color[] = [];
  const mapleMatrices: THREE.Matrix4[] = [];
  const mapleTints: THREE.Color[] = [];
  const plumMatrices: THREE.Matrix4[] = [];
  const plumTints: THREE.Color[] = [];
  const mapleCanopyOrigins: Array<{ x: number; y: number; z: number }> = [];

  const dummy = new THREE.Object3D();
  const scratchTint = new THREE.Color();

  // =========================================================================
  // 1. 180+ LUSH CALLIGRAPHIC SHAN SHUI PINE GROVES (Hero + Inner Hills + Rim)
  // =========================================================================
  interface PinePlacement {
    x: number;
    z: number;
    leanX: number;
    leanZ: number;
    scale: number;
  }

  const pineSpots: PinePlacement[] = [
    // Hero cliff-clinging pine perched dramatically on Vách Tùng Huyền!
    { x: -56.5, z: 18.8, leanX: 8.4, leanZ: -1.8, scale: 2.1 },
    { x: -62.0, z: 11.5, leanX: 6.2, leanZ: 1.4, scale: 1.75 },
    { x: -38.0, z: -26.0, leanX: 4.5, leanZ: 1.5, scale: 1.55 },
    { x: -34.0, z: -8.0, leanX: 3.8, leanZ: -1.2, scale: 1.45 },
    { x: 36.0, z: 66.0, leanX: -3.5, leanZ: -1.6, scale: 1.55 },
    { x: 14.0, z: 82.0, leanX: 2.6, leanZ: -2.0, scale: 1.4 },
    { x: -34.0, z: -148.0, leanX: 4.2, leanZ: 1.6, scale: 1.65 },
    { x: 36.0, z: -152.0, leanX: -4.4, leanZ: 1.8, scale: 1.65 },
    { x: -24.0, z: -178.0, leanX: 3.6, leanZ: 2.2, scale: 1.6 },
    { x: 26.0, z: -180.0, leanX: -3.8, leanZ: 2.0, scale: 1.58 },
    { x: 158.0, z: -72.0, leanX: -5.2, leanZ: 1.4, scale: 1.75 },
    { x: 162.0, z: -124.0, leanX: -5.6, leanZ: -1.5, scale: 1.8 },
    { x: 148.0, z: 46.0, leanX: -3.5, leanZ: -1.8, scale: 1.5 },
    { x: 94.0, z: 48.0, leanX: 2.8, leanZ: -2.2, scale: 1.45 },
    { x: 146.0, z: -12.0, leanX: -3.4, leanZ: 1.5, scale: 1.52 },
    { x: -94.0, z: -58.0, leanX: 4.2, leanZ: 1.8, scale: 1.6 },
    { x: -162.0, z: -56.0, leanX: 5.0, leanZ: 1.4, scale: 1.75 },
    { x: -126.0, z: -116.0, leanX: 4.6, leanZ: 1.8, scale: 1.65 },
    { x: -88.0, z: -146.0, leanX: -3.8, leanZ: 2.1, scale: 1.6 },
    { x: -46.0, z: 148.0, leanX: 3.6, leanZ: -1.2, scale: 1.52 },
    { x: 46.0, z: 146.0, leanX: -3.6, leanZ: -1.4, scale: 1.54 },
  ];

  // Dense lush groves blanketing the inner rolling Shan Shui hills & mid-valley meadows!
  for (let attempt = 0; attempt < 950 && pineSpots.length < 185; attempt++) {
    const px = -222 + rand() * 444;
    const pz = -222 + rand() * 444;
    if (!isClearForVegetation(px, pz)) continue;
    const a = Math.atan2(pz, px);
    pineSpots.push({
      x: px,
      z: pz,
      leanX: (rand() - 0.5) * 4.5 - Math.cos(a) * 1.4,
      leanZ: (rand() - 0.5) * 4.5 - Math.sin(a) * 1.4,
      scale: 1.25 + rand() * 0.9,
    });
  }

  for (const spot of pineSpots) {
    const y0 = getBaseTerrainHeight(spot.x, spot.z) - 0.25;
    const s = spot.scale;
    const p0 = new THREE.Vector3(spot.x, y0, spot.z);
    const p1 = new THREE.Vector3(spot.x + spot.leanX * 0.3, y0 + 2.4 * s, spot.z + spot.leanZ * 0.3);
    const p2 = new THREE.Vector3(spot.x + spot.leanX * 0.72, y0 + 4.4 * s, spot.z + spot.leanZ * 0.72);
    const p3 = new THREE.Vector3(spot.x + spot.leanX * 1.04, y0 + 5.6 * s, spot.z + spot.leanZ * 1.04);
    trunkGeos.push(createBranchGeo([p0, p1, p2, p3], 0.38 * s, 0.12 * s, 6, 5));

    const boughTips: THREE.Vector3[] = [p3];
    for (let b = 0; b < 3; b++) {
      const origin = b === 0 ? p1.clone().lerp(p2, 0.55) : p2.clone();
      const angle = b * 2.15 + rand() * 0.65;
      const reach = (2.6 + rand() * 1.6) * s;
      const tip = origin
        .clone()
        .add(new THREE.Vector3(Math.cos(angle) * reach, (0.5 + rand() * 0.6) * s, Math.sin(angle) * reach));
      trunkGeos.push(createBranchGeo([origin, tip], 0.14 * s, 0.05 * s, 4, 4));
      boughTips.push(tip);
    }

    const shade = 0.76 + rand() * 0.34;
    scratchTint.setRGB(shade * 0.94, shade * 1.02, shade * 0.98);
    for (const tip of boughTips) {
      pushLayeredCanopy(tip.x, tip.y + 0.3 * s, tip.z, 4.4 * s, 3.2 * s, rand, dummy, pineMatrices, pineTints, scratchTint);
    }
  }

  // =========================================================================
  // 2. 92 CASCADING RIVERSIDE WEEPING WILLOWS (Liễu Rủ Xanh Ngọc Bích #2E6B62)
  // =========================================================================
  let willowsPlaced = 0;
  for (let attempt = 0; attempt < 500 && willowsPlaced < 92; attempt++) {
    const z = -205 + rand() * 410;
    const side = rand() > 0.5 ? 1 : -1;
    const rx = getRiverCenterX(z);
    const rw = getRiverHalfWidth(z);
    const wx = rx + side * (rw + 3.5 + rand() * 11.0);
    if (!isClearForVegetation(wx, z)) continue;

    const wy = getBaseTerrainHeight(wx, z) - 0.2;
    const s = 1.2 + rand() * 0.65;
    const p0 = new THREE.Vector3(wx, wy, z);
    const lean = -side * (2.2 + rand() * 1.8);
    const p1 = new THREE.Vector3(wx + lean * 0.45, wy + 2.8 * s, z + (rand() - 0.5) * 1.2);
    const p2 = new THREE.Vector3(wx + lean, wy + 5.2 * s, z + (rand() - 0.5) * 1.8);
    trunkGeos.push(createBranchGeo([p0, p1, p2], 0.3 * s, 0.09 * s, 5, 5));

    const v = 0.85 + rand() * 0.24;
    scratchTint.setRGB(v * 0.92, v * 1.04, v);
    pushLayeredCanopy(p2.x, p2.y - 0.5 * s, p2.z, 6.2 * s, 5.4 * s, rand, dummy, willowMatrices, willowTints, scratchTint);
    willowsPlaced++;
  }

  // =========================================================================
  // 3. 86 AUTUMN OCHRE-GOLD GINKGO & OSMANTHUS GROVES (Vàng Thư #C99A45)
  // =========================================================================
  let ginkgoPlaced = 0;
  for (let attempt = 0; attempt < 600 && ginkgoPlaced < 86; attempt++) {
    const gx = -215 + rand() * 430;
    const gz = -215 + rand() * 430;
    if (!isClearForVegetation(gx, gz)) continue;
    const gy = getBaseTerrainHeight(gx, gz) - 0.2;
    const s = 1.15 + rand() * 0.72;
    const p0 = new THREE.Vector3(gx, gy, gz);
    const p1 = new THREE.Vector3(gx + (rand() - 0.5) * 1.1, gy + 2.6 * s, gz + (rand() - 0.5) * 1.1);
    const p2 = new THREE.Vector3(gx + (rand() - 0.5) * 1.6, gy + 4.8 * s, gz + (rand() - 0.5) * 1.6);
    trunkGeos.push(createBranchGeo([p0, p1, p2], 0.26 * s, 0.08 * s, 5, 4));

    const v = 0.9 + rand() * 0.18;
    scratchTint.setRGB(v, v * 0.95, v * 0.85);
    pushLayeredCanopy(p2.x, p2.y + 0.4 * s, p2.z, 5.4 * s, 4.4 * s, rand, dummy, ginkgoMatrices, ginkgoTints, scratchTint);
    ginkgoPlaced++;
  }

  // =========================================================================
  // 4. 68 CRIMSON MAPLES & FLOWERING VERMILION PLUM TREES (Đỏ Chu Sa #C83E2B)
  // =========================================================================
  const mapleSpots: Array<{ x: number; z: number; scale: number; isPlum: boolean }> = [
    { x: -33.5, z: -10.5, scale: 1.35, isPlum: false },
    { x: -20.5, z: 22.0, scale: 1.25, isPlum: true },
    { x: 18.5, z: 22.5, scale: 1.28, isPlum: false },
    { x: 31.5, z: 66.0, scale: 1.35, isPlum: true },
    { x: 28.5, z: -30.0, scale: 1.26, isPlum: false },
    { x: -24.0, z: -78.0, scale: 1.32, isPlum: true },
    { x: 24.5, z: -86.0, scale: 1.3, isPlum: false },
    { x: -24.0, z: -116.0, scale: 1.36, isPlum: true },
    { x: 24.0, z: -124.0, scale: 1.32, isPlum: false },
    { x: 64.0, z: -102.0, scale: 1.28, isPlum: true },
    { x: 20.0, z: -146.0, scale: 1.4, isPlum: false },
    { x: -20.0, z: -146.0, scale: 1.38, isPlum: true },
    { x: 96.0, z: 8.0, scale: 1.3, isPlum: false },
    { x: 140.0, z: 34.0, scale: 1.34, isPlum: true },
    { x: 126.0, z: -84.0, scale: 1.28, isPlum: false },
    { x: 152.0, z: -104.0, scale: 1.36, isPlum: true },
    { x: -98.0, z: -26.0, scale: 1.3, isPlum: false },
    { x: -158.0, z: -28.0, scale: 1.34, isPlum: true },
    { x: -114.0, z: -122.0, scale: 1.32, isPlum: false },
    { x: -38.0, z: 126.0, scale: 1.3, isPlum: true },
    { x: 38.0, z: 126.0, scale: 1.32, isPlum: false },
  ];

  for (let attempt = 0; attempt < 420 && mapleSpots.length < 68; attempt++) {
    const mx = -212 + rand() * 424;
    const mz = -212 + rand() * 424;
    if (!isClearForVegetation(mx, mz)) continue;
    mapleSpots.push({ x: mx, z: mz, scale: 1.15 + rand() * 0.6, isPlum: attempt % 2 === 0 });
  }

  for (const spot of mapleSpots) {
    const y0 = getBaseTerrainHeight(spot.x, spot.z) - 0.16;
    const s = spot.scale;
    const p0 = new THREE.Vector3(spot.x, y0, spot.z);
    const p1 = new THREE.Vector3(spot.x + (rand() - 0.5) * 1.0, y0 + 2.1 * s, spot.z + (rand() - 0.5) * 1.0);
    const p2 = new THREE.Vector3(spot.x + (rand() - 0.5) * 1.6, y0 + 3.9 * s, spot.z + (rand() - 0.5) * 1.6);
    trunkGeos.push(createBranchGeo([p0, p1, p2], 0.24 * s, 0.08 * s, 5, 4));
    mapleCanopyOrigins.push({ x: p2.x, y: p2.y + 1.4 * s, z: p2.z });

    scratchTint.setRGB(0.94 + rand() * 0.12, 0.92, 0.92);
    const targetMats = spot.isPlum ? plumMatrices : mapleMatrices;
    const targetTints = spot.isPlum ? plumTints : mapleTints;
    pushLayeredCanopy(p2.x, p2.y + 0.4 * s, p2.z, 4.9 * s, 4.1 * s, rand, dummy, targetMats, targetTints, scratchTint);
  }

  const mergedTrunks = mergeGeometries(trunkGeos, false);
  for (const g of trunkGeos) g.dispose();
  if (mergedTrunks) {
    const trunksMesh = new THREE.Mesh(mergedTrunks, barkMat);
    trunksMesh.name = 'InkTreeTrunksMerged';
    group.add(trunksMesh);
  }

  const buildFoliageInstanced = (
    name: string,
    mat: THREE.Material,
    matrices: THREE.Matrix4[],
    tints: THREE.Color[],
  ) => {
    if (matrices.length === 0) return;
    const geo = new THREE.PlaneGeometry(1, 1);
    const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
    mesh.name = name;
    for (let i = 0; i < matrices.length; i++) {
      mesh.setMatrixAt(i, matrices[i]);
      mesh.setColorAt(i, tints[i]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  };

  buildFoliageInstanced('InstancedPineBrushFoliage', pineFoliageMat, pineMatrices, pineTints);
  buildFoliageInstanced('InstancedWillowJadeFoliage', willowFoliageMat, willowMatrices, willowTints);
  buildFoliageInstanced('InstancedGinkgoGoldFoliage', ginkgoFoliageMat, ginkgoMatrices, ginkgoTints);
  buildFoliageInstanced('InstancedMapleFoliage', mapleFoliageMat, mapleMatrices, mapleTints);
  buildFoliageInstanced('InstancedPlumBlossomFoliage', plumFoliageMat, plumMatrices, plumTints);

  // =========================================================================
  // 5. RỪNG TRÚC NGÀN CÂY — Organic Jade-Ink Bamboo Groves + Feathery Canopies
  // =========================================================================
  const bambooCount = 460;
  const bambooGeo = new THREE.CylinderGeometry(0.11, 0.16, 12.0, 6);
  bambooGeo.translate(0, 6.0, 0);
  const bambooMesh = new THREE.InstancedMesh(bambooGeo, bambooStalkMat, bambooCount);
  bambooMesh.name = 'ThousandStalkBambooForest';

  const bambooCanopyMatrices: THREE.Matrix4[] = [];
  const bambooCanopyTints: THREE.Color[] = [];
  let bPlaced = 0;

  // Cluster naturally into organic curved groves around Trà Thất (-134, 68) + NW Bamboo Hill
  const bambooClusters = [
    { cx: -134, cz: 68, rMin: 12, rMax: 36, quota: 340 },
    { cx: -102, cz: 46, rMin: 3, rMax: 20, quota: 60 },
    { cx: 102, cz: 108, rMin: 4, rMax: 22, quota: 60 },
  ];

  for (const cl of bambooClusters) {
    let clPlaced = 0;
    for (let attempt = 0; attempt < 900 && clPlaced < cl.quota && bPlaced < bambooCount; attempt++) {
      const angle = rand() * Math.PI * 2;
      const rad = cl.rMin + Math.sqrt(rand()) * (cl.rMax - cl.rMin);
      const bx = cl.cx + Math.cos(angle) * rad + Math.sin(angle * 3.0) * 3.5;
      const bz = cl.cz + Math.sin(angle) * rad + Math.cos(angle * 2.0) * 3.5;
      if (cl.cx === -134 && Math.abs(bx - -134) < 5.5 && bz < 68) continue;
      const by = getBaseTerrainHeight(bx, bz);
      if (by < 0.55) continue;

      const hScale = 0.72 + rand() * 0.78;
      const leanX = (rand() - 0.5) * 0.18;
      const leanZ = (rand() - 0.5) * 0.18;
      dummy.position.set(bx, by - 0.15, bz);
      dummy.rotation.set(leanX, rand() * Math.PI * 2, leanZ);
      dummy.scale.set(0.8 + rand() * 0.45, hScale, 0.8 + rand() * 0.45);
      dummy.updateMatrix();
      bambooMesh.setMatrixAt(bPlaced, dummy.matrix);

      const shade = 0.76 + rand() * 0.34;
      bambooMesh.setColorAt(bPlaced, new THREE.Color(shade * 0.9, shade * 1.05, shade));

      // Lush horizontal + angled jade-ink bamboo canopies so top-down view looks feathery & verdant!
      if (bPlaced % 2 === 0) {
        scratchTint.setRGB(shade * 0.88, shade * 1.04, shade * 0.98);
        pushLayeredCanopy(
          bx + leanZ * 7,
          by + 10.2 * hScale,
          bz - leanX * 7,
          4.2,
          3.0,
          rand,
          dummy,
          bambooCanopyMatrices,
          bambooCanopyTints,
          scratchTint,
        );
      }
      bPlaced++;
      clPlaced++;
    }
  }
  bambooMesh.count = bPlaced;
  bambooMesh.instanceMatrix.needsUpdate = true;
  if (bambooMesh.instanceColor) bambooMesh.instanceColor.needsUpdate = true;
  bambooMesh.computeBoundingSphere();
  group.add(bambooMesh);

  buildFoliageInstanced('BambooCanopyCards', willowFoliageMat, bambooCanopyMatrices, bambooCanopyTints);

  // =========================================================================
  // 6. 340 SWAYING RIVERSIDE INK REED & MOSS CLUSTERS (Soft Shoreline Bleed)
  // =========================================================================
  const reedMatrices: THREE.Matrix4[] = [];
  const reedTints: THREE.Color[] = [];
  for (let i = 0; i < 340; i++) {
    const z = -205 + rand() * 410;
    const side = i % 2 === 0 ? 1 : -1;
    const rx = getRiverCenterX(z);
    const rw = getRiverHalfWidth(z);
    const x = rx + side * (rw - 1.2 + rand() * 4.5);
    const y = getBaseTerrainHeight(x, z);
    if (y < -0.25 || y > 1.8) continue;

    const sc = 1.4 + rand() * 1.3;
    dummy.position.set(x, Math.max(WATER_LEVEL + 0.55, y + 0.6), z);
    dummy.rotation.set(0, rand() * Math.PI * 2, (rand() - 0.5) * 0.16);
    dummy.scale.set(sc * 1.25, sc * 1.15, sc);
    dummy.updateMatrix();
    reedMatrices.push(dummy.matrix.clone());
    const v = 0.72 + rand() * 0.35;
    reedTints.push(new THREE.Color(v * 0.86, v * 1.02, v * 0.96));
  }
  buildFoliageInstanced('RiversideInkReeds', willowFoliageMat, reedMatrices, reedTints);

  // =========================================================================
  // 7. ĐÀN SẾU ĐẦU ĐỎ — 20 Animated Red-Crowned Cranes Across 3 Valley Flocks
  // =========================================================================
  const craneWhiteMat = createInkWashObjectMaterial(uniforms, { baseColor: '#f6f1e6', outlineStrength: 0.72 });
  const craneBlackMat = createInkWashObjectMaterial(uniforms, { baseColor: '#141416', outlineStrength: 0.55 });
  const craneVermilionMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#c83e2b',
    accentColor: '#c83e2b',
    accentMix: 0.9,
    outlineStrength: 0.25,
    emissiveColor: '#c83e2b',
    emissiveStrength: 0.32,
  });

  const cranes: CraneAgent[] = [];
  const craneGroup = new THREE.Group();
  craneGroup.name = 'RedCrownedCraneFlocks';
  const flockCenters = [
    { x: 0, z: -28, y: 24, rx: 48, rz: 62 },
    { x: 86, z: -64, y: 34, rx: 56, rz: 48 },
    { x: -92, z: -48, y: 30, rx: 54, rz: 58 },
  ];

  for (let i = 0; i < 20; i++) {
    const flock = flockCenters[i % flockCenters.length];
    const crane = createRedCrownedCrane(craneWhiteMat, craneBlackMat, craneVermilionMat);
    crane.root.scale.setScalar(0.95 + (i % 3) * 0.18);
    craneGroup.add(crane.root);
    cranes.push({
      root: crane.root,
      leftWing: crane.leftWing,
      rightWing: crane.rightWing,
      centerX: flock.x + ((i * 7) % 15 - 7) * 1.8,
      centerZ: flock.z + ((i * 11) % 15 - 7) * 1.8,
      radiusX: flock.rx + (i % 4) * 11,
      radiusZ: flock.rz + (i % 3) * 12,
      baseY: flock.y + (i % 5) * 3.4,
      speed: 0.085 + (i % 4) * 0.014,
      phase: i * 0.68,
      flapSpeed: 3.0 + (i % 3) * 0.35,
    });
  }
  group.add(craneGroup);

  // =========================================================================
  // 8. CÁ CHÉP MỰC — 12 Swimming Ink Koi with Dynamic Wet-Ink Trails (Vết cọ động)
  // =========================================================================
  const koiDarkMat = createInkWashObjectMaterial(uniforms, { baseColor: '#16171b', outlineStrength: 0.45 });
  const koiIvoryMat = createInkWashObjectMaterial(uniforms, { baseColor: '#f4efe6', outlineStrength: 0.6 });
  const koiFinMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#2c2e33',
    outlineStrength: 0.4,
    doubleSide: true,
  });
  const koiTrailMat = createInkTrailMaterial(uniforms, '#243432', 0.44);

  const koiAgents: KoiAgent[] = [];
  const koiGroup = new THREE.Group();
  koiGroup.name = 'InkKoiFishGroup';

  for (let i = 0; i < 12; i++) {
    const isRed = i % 3 === 1;
    const koi = createInkKoi(isRed ? koiIvoryMat : koiDarkMat, koiFinMat, isRed, craneVermilionMat, koiTrailMat);
    koi.root.scale.setScalar(1.25 + (i % 2) * 0.25);
    koiGroup.add(koi.root);
    koiAgents.push({
      root: koi.root,
      tail: koi.tail,
      centerZ: -70 + i * 16.5,
      spanZ: 9.0 + (i % 3) * 2.5,
      lateralOffset: (i % 2 === 0 ? -1 : 1) * (3.2 + (i % 3) * 1.8),
      speed: 0.21 + (i % 4) * 0.025,
      phase: i * 0.92,
    });
  }
  group.add(koiGroup);

  // =========================================================================
  // 9. HOA ĐĂNG ĐỎ SON — 48 Floating Vermilion & Gold River Lanterns
  // =========================================================================
  const lanternCount = 48;
  const lotusGeo = new THREE.OctahedronGeometry(0.42, 0);
  lotusGeo.scale(1.15, 0.72, 1.15);
  const floatingLanternsMesh = new THREE.InstancedMesh(lotusGeo, craneVermilionMat, lanternCount);
  floatingLanternsMesh.name = 'FloatingRiverLotusLanterns';
  floatingLanternsMesh.frustumCulled = false;

  const floatingLanterns: FloatingLanternState[] = [];
  for (let i = 0; i < lanternCount; i++) {
    floatingLanterns.push({
      z: -165 + (i / lanternCount) * 330,
      lateral: (rand() - 0.5) * 16.0,
      speed: 0.55 + rand() * 0.55,
      bobPhase: rand() * Math.PI * 2,
      scale: 0.75 + rand() * 0.55,
    });
  }
  group.add(floatingLanternsMesh);

  // =========================================================================
  // 10. LÁ PHONG & CÁNH HOA RƠI XOÁY GIÓ — 320 Drifting Petals & Leaves
  // =========================================================================
  const leafCount = 320;
  const leafGeo = new THREE.PlaneGeometry(0.36, 0.36);
  const fallingLeafMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uAtlas: { value: textures.mapleFoliage },
      uVermilion: uniforms.uVermilion,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      uniform vec3 uVermilion;
      varying vec2 vUv;
      void main() {
        vec2 leafUv = vUv * 0.34 + vec2(0.35, 0.44);
        vec4 tex = texture2D(uAtlas, leafUv);
        if (tex.a < 0.3) discard;
        gl_FragColor = vec4(mix(tex.rgb, uVermilion, 0.45), 1.0);
      }
    `,
  });

  const fallingLeavesMesh = new THREE.InstancedMesh(leafGeo, fallingLeafMat, leafCount);
  fallingLeavesMesh.name = 'FallingCrimsonMapleLeaves';
  fallingLeavesMesh.frustumCulled = false;

  const leafStates: FallingLeafState[] = [];
  for (let i = 0; i < leafCount; i++) {
    const origin = mapleCanopyOrigins[i % mapleCanopyOrigins.length];
    const startX = origin.x + (rand() - 0.5) * 20.0;
    const startZ = origin.z + (rand() - 0.5) * 20.0;
    const maxY = origin.y + 4.5 + rand() * 6.0;
    leafStates.push({
      x: startX,
      y: 0.4 + rand() * maxY,
      z: startZ,
      vx: 0.28 + rand() * 0.38,
      vy: -(0.32 + rand() * 0.34),
      vz: (rand() - 0.5) * 0.3,
      rotX: rand() * Math.PI * 2,
      rotY: rand() * Math.PI * 2,
      rotZ: rand() * Math.PI * 2,
      spin: 0.7 + rand() * 1.4,
      scale: 0.8 + rand() * 0.58,
      baseX: origin.x,
      baseZ: origin.z,
      maxY,
    });
  }
  group.add(fallingLeavesMesh);

  // =========================================================================
  // 11. DẢI MÂY & SƯƠNG LƯU BẠCH — 42 Drifting Mountain + Inner Valley Mist Ribbons
  // =========================================================================
  const cloudMat = createInkCloudRibbonMaterial(uniforms, textures.inkCloud);
  const cloudRibbons: CloudRibbonState[] = [];
  const cloudGroup = new THREE.Group();
  cloudGroup.name = 'DriftingInkCloudRibbons';

  const cloudPlaneGeo = new THREE.PlaneGeometry(1, 1, 8, 2);
  for (let i = 0; i < 42; i++) {
    const isLowValley = i >= 26;
    const a = isLowValley ? ((i - 26) / 16) * Math.PI * 2 : (i / 26) * Math.PI * 2;
    const dist = isLowValley
      ? 55 + (i % 4) * 38
      : i < 12
        ? 225 + (i % 3) * 28
        : 340 + (i % 4) * 32;
    const cx = Math.cos(a) * dist;
    const cz = Math.sin(a) * dist;
    const cy = isLowValley ? 5.5 + (i % 3) * 3.8 : i < 12 ? 32 + (i % 4) * 9 : 64 + (i % 5) * 12;
    const w = isLowValley ? 54 + (i % 3) * 22 : i < 12 ? 120 + (i % 3) * 35 : 190 + (i % 4) * 42;
    const h = w * 0.24;

    const mesh = new THREE.Mesh(cloudPlaneGeo, cloudMat);
    mesh.position.set(cx, cy, cz);
    mesh.rotation.y = Math.atan2(-cx, -cz);
    mesh.scale.set(w, h, 1);
    mesh.renderOrder = 3;
    cloudGroup.add(mesh);
    cloudRibbons.push({
      mesh,
      baseX: cx,
      speed: isLowValley ? 0.55 + (i % 3) * 0.18 : 0.9 + (i % 5) * 0.22,
      range: isLowValley ? 26 : 55,
    });
  }
  group.add(cloudGroup);

  // =========================================================================
  // ZERO-ALLOCATION per-frame update loop
  // =========================================================================
  const update = (dt: number, elapsed: number) => {
    const clampedDt = Math.min(Math.max(dt, 0.001), 0.1);
    const wind = uniforms.uWindStrength.value;

    // 1. Update 20 Red-Crowned Cranes
    for (let i = 0; i < cranes.length; i++) {
      const c = cranes[i];
      const theta = elapsed * c.speed + c.phase;
      const x = c.centerX + Math.cos(theta) * c.radiusX;
      const z = c.centerZ + Math.sin(theta) * c.radiusZ;
      const y = c.baseY + Math.sin(theta * 2.0 + c.phase) * 3.2;

      const vx = -Math.sin(theta) * c.radiusX * c.speed;
      const vz = Math.cos(theta) * c.radiusZ * c.speed;
      c.root.position.set(x, y, z);
      c.root.rotation.set(
        Math.cos(theta * 2.0 + c.phase) * 0.08,
        Math.atan2(vx, vz),
        Math.sin(theta) * 0.12,
      );

      const glideMod = 0.35 + 0.65 * Math.max(0, Math.sin(elapsed * 0.45 + c.phase));
      const flap = Math.sin(elapsed * c.flapSpeed + c.phase) * 0.56 * glideMod;
      c.leftWing.rotation.z = -flap;
      c.rightWing.rotation.z = flap;
    }

    // 2. Update 12 Ink Koi & sync first 8 with Mirror River ripple shader
    const koiUniforms = uniforms.uKoiPositions.value;
    for (let i = 0; i < koiAgents.length; i++) {
      const k = koiAgents[i];
      const t = elapsed * k.speed + k.phase;
      const z = k.centerZ + Math.sin(t) * k.spanZ;
      const x = getRiverCenterX(z) + k.lateralOffset + Math.cos(t * 2.0) * 1.8;
      const dz = Math.cos(t) * k.spanZ * k.speed;
      const dx = -Math.sin(t * 2.0) * 3.6 * k.speed + Math.cos(z * 0.014) * 0.36 * dz;

      k.root.position.set(x, WATER_LEVEL - 0.14, z);
      k.root.rotation.y = Math.atan2(dx, dz);
      k.tail.rotation.y = Math.sin(elapsed * 6.2 + k.phase) * 0.45;

      if (i < koiUniforms.length) {
        koiUniforms[i].set(x, WATER_LEVEL, z, k.phase * 0.18);
      }
    }

    // 3. Update 48 Floating Vermilion River Lotus Lanterns (Hoa Đăng)
    for (let i = 0; i < floatingLanterns.length; i++) {
      const fl = floatingLanterns[i];
      fl.z += fl.speed * clampedDt;
      if (fl.z > 175) fl.z = -175;
      const rx = getRiverCenterX(fl.z) + fl.lateral + Math.sin(elapsed * 0.4 + fl.bobPhase) * 0.65;
      const ry = WATER_LEVEL + 0.16 + Math.sin(elapsed * 1.6 + fl.bobPhase) * 0.04;
      _scratchPos.set(rx, ry, fl.z);
      _scratchEuler.set(0, elapsed * 0.35 + fl.bobPhase, 0);
      _scratchQuat.setFromEuler(_scratchEuler);
      _scratchScale.setScalar(fl.scale);
      _scratchMatrix.compose(_scratchPos, _scratchQuat, _scratchScale);
      floatingLanternsMesh.setMatrixAt(i, _scratchMatrix);
    }
    floatingLanternsMesh.instanceMatrix.needsUpdate = true;

    // 4. Update 320 Swirling Wind-Borne Petals & Maple Leaves
    for (let i = 0; i < leafStates.length; i++) {
      const leaf = leafStates[i];
      const swirl = Math.sin(elapsed * 1.35 + i * 0.7) * 0.42 * wind;
      leaf.x += (leaf.vx * wind + swirl) * clampedDt;
      leaf.y += leaf.vy * clampedDt;
      leaf.z += (leaf.vz * wind + Math.cos(elapsed * 1.15 + i * 0.7) * 0.36 * wind) * clampedDt;
      leaf.rotX += leaf.spin * clampedDt;
      leaf.rotY += leaf.spin * 0.7 * clampedDt;
      leaf.rotZ += Math.sin(elapsed * 1.8 + i) * 0.9 * clampedDt;

      if (leaf.y < WATER_LEVEL + 0.1) {
        leaf.x = leaf.baseX + ((i * 73) % 17 - 8.5) * 1.35;
        leaf.z = leaf.baseZ + ((i * 41) % 17 - 8.5) * 1.35;
        leaf.y = leaf.maxY;
      }

      _scratchPos.set(leaf.x, leaf.y, leaf.z);
      _scratchEuler.set(leaf.rotX, leaf.rotY, leaf.rotZ);
      _scratchQuat.setFromEuler(_scratchEuler);
      _scratchScale.setScalar(leaf.scale);
      _scratchMatrix.compose(_scratchPos, _scratchQuat, _scratchScale);
      fallingLeavesMesh.setMatrixAt(i, _scratchMatrix);
    }
    fallingLeavesMesh.instanceMatrix.needsUpdate = true;

    // 5. Gently drift 42 Ink-Mist Cloud & Valley Lưu Bạch Ribbons
    for (let i = 0; i < cloudRibbons.length; i++) {
      const c = cloudRibbons[i];
      const offset = ((elapsed * c.speed * wind + i * 11.3) % (c.range * 2)) - c.range;
      c.mesh.position.x = c.baseX + offset;
    }
  };

  return { group, update };
}
