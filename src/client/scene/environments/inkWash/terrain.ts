import * as THREE from 'three';
import type { InkWashSharedUniforms } from './shaders';
import {
  createInkWashObjectMaterial,
  createInkWashTerrainMaterial,
  createMirrorInkRiverMaterial,
} from './shaders';

export const WATER_LEVEL = 0.0;

// Central Arched Ink Bridge (wider 4.8m span for high visitor throughput)
export const BRIDGE_Z = 12.0;
export const BRIDGE_SPAN_HALF = 13.5;
export const BRIDGE_ARCH_HEIGHT = 4.2;
export const BRIDGE_HALF_WIDTH = 2.4;

// Eastern Five-Arch Imperial Stone Bridge spanning the Eastern River Tributary
export const EAST_BRIDGE_CENTER = { x: 88.0, z: -58.0, spanHalf: 24.0, halfWidth: 3.4, deckY: 2.85 };

// Northern Nine-Turn Zigzag Bridge crossing the Lotus Reflection Lake
export const ZIGZAG_BRIDGE_ANCHOR = { x: 42.0, z: -108.0 };

// Southwest Hundred-Petal Lotus & Ink-Shrimp Lake
export const SW_LOTUS_LAKE = { x: -78.0, z: 94.0, rx: 28.0, rz: 24.0 };

export interface MountainPeakSpec {
  x: number;
  z: number;
  radiusX: number;
  radiusZ: number;
  height: number;
  steepness: number;
  layer: 'foreground' | 'midground' | 'background';
}

export function getRiverCenterX(z: number): number {
  return Math.sin(z * 0.014) * 26.0 + Math.cos(z * 0.0075) * 10.0 - 4.0;
}

export function getRiverHalfWidth(z: number): number {
  const bridgePinch = Math.exp(-Math.pow((z - BRIDGE_Z) / 22.0, 2)) * 3.8;
  const centralLake = Math.exp(-Math.pow((z + 24.0) / 36.0, 2)) * 5.2;
  const southHarbor = Math.exp(-Math.pow((z - 115.0) / 38.0, 2)) * 6.5;
  return 15.2 - bridgePinch + centralLake + southHarbor + Math.sin(z * 0.022) * 1.8;
}

export function getBridgeCenterX(): number {
  return getRiverCenterX(BRIDGE_Z);
}

export const MOUNTAIN_PEAKS: MountainPeakSpec[] = [
  // Organic Inner-Valley Shan Shui Hills, Mossy Knolls & Karst Outcrops framing every district!
  // (Breaks up flat expanses from both ground level and Top-Down aerial view without blocking plazas)
  { x: -72, z: 22, radiusX: 24, radiusZ: 22, height: 22.0, steepness: 1.6, layer: 'foreground' },
  { x: 64, z: -18, radiusX: 22, radiusZ: 18, height: 14.5, steepness: 1.55, layer: 'foreground' },
  { x: -56, z: -56, radiusX: 20, radiusZ: 18, height: 13.5, steepness: 1.55, layer: 'foreground' },
  { x: 58, z: 42, radiusX: 19, radiusZ: 17, height: 11.5, steepness: 1.5, layer: 'foreground' },
  { x: -48, z: 62, radiusX: 18, radiusZ: 16, height: 10.5, steepness: 1.5, layer: 'foreground' },
  { x: 142, z: -24, radiusX: 24, radiusZ: 22, height: 18.0, steepness: 1.65, layer: 'foreground' },
  { x: 148, z: 76, radiusX: 24, radiusZ: 24, height: 17.5, steepness: 1.6, layer: 'foreground' },
  { x: -162, z: 12, radiusX: 24, radiusZ: 26, height: 19.0, steepness: 1.65, layer: 'foreground' },
  { x: -124, z: 132, radiusX: 24, radiusZ: 22, height: 16.5, steepness: 1.55, layer: 'foreground' },
  { x: 114, z: 128, radiusX: 22, radiusZ: 20, height: 15.0, steepness: 1.55, layer: 'foreground' },
  { x: -34, z: -186, radiusX: 24, radiusZ: 20, height: 21.0, steepness: 1.65, layer: 'foreground' },
  { x: 42, z: -184, radiusX: 24, radiusZ: 20, height: 22.0, steepness: 1.65, layer: 'foreground' },
  { x: 128, z: -158, radiusX: 26, radiusZ: 24, height: 24.0, steepness: 1.7, layer: 'foreground' },
  { x: -148, z: -98, radiusX: 24, radiusZ: 22, height: 20.5, steepness: 1.65, layer: 'foreground' },
  { x: 44, z: 188, radiusX: 22, radiusZ: 18, height: 14.0, steepness: 1.5, layer: 'foreground' },
  { x: -58, z: 186, radiusX: 22, radiusZ: 18, height: 14.5, steepness: 1.5, layer: 'foreground' },

  // Scenic cliff overlooks framing the 480m sanctuary
  { x: 184, z: -116, radiusX: 38, radiusZ: 34, height: 48.0, steepness: 1.9, layer: 'foreground' },
  { x: 204, z: -82, radiusX: 34, radiusZ: 32, height: 44.0, steepness: 1.8, layer: 'foreground' },
  { x: -188, z: -135, radiusX: 38, radiusZ: 34, height: 46.0, steepness: 1.75, layer: 'foreground' },
  { x: 182, z: 108, radiusX: 36, radiusZ: 32, height: 38.0, steepness: 1.65, layer: 'foreground' },
  { x: -182, z: 132, radiusX: 36, radiusZ: 34, height: 40.0, steepness: 1.65, layer: 'foreground' },

  // Midground towering karst spires encircling the 480m sanctuary
  { x: -160, z: -245, radiusX: 54, radiusZ: 48, height: 84.0, steepness: 1.9, layer: 'midground' },
  { x: -64, z: -265, radiusX: 48, radiusZ: 44, height: 78.0, steepness: 2.0, layer: 'midground' },
  { x: 74, z: -260, radiusX: 50, radiusZ: 46, height: 88.0, steepness: 1.95, layer: 'midground' },
  { x: 185, z: -230, radiusX: 56, radiusZ: 50, height: 82.0, steepness: 1.85, layer: 'midground' },
  { x: 278, z: -120, radiusX: 54, radiusZ: 58, height: 76.0, steepness: 1.8, layer: 'midground' },
  { x: 286, z: 16, radiusX: 52, radiusZ: 56, height: 72.0, steepness: 1.75, layer: 'midground' },
  { x: 265, z: 155, radiusX: 54, radiusZ: 52, height: 68.0, steepness: 1.75, layer: 'midground' },
  { x: -275, z: -115, radiusX: 56, radiusZ: 56, height: 80.0, steepness: 1.85, layer: 'midground' },
  { x: -284, z: 24, radiusX: 54, radiusZ: 58, height: 74.0, steepness: 1.8, layer: 'midground' },
  { x: -262, z: 162, radiusX: 52, radiusZ: 50, height: 70.0, steepness: 1.75, layer: 'midground' },
  { x: -130, z: 268, radiusX: 58, radiusZ: 48, height: 66.0, steepness: 1.7, layer: 'midground' },
  { x: 135, z: 272, radiusX: 58, radiusZ: 48, height: 68.0, steepness: 1.7, layer: 'midground' },

  // Background monumental horizon scroll ranges
  { x: -280, z: -390, radiusX: 92, radiusZ: 82, height: 138.0, steepness: 1.95, layer: 'background' },
  { x: -125, z: -425, radiusX: 84, radiusZ: 76, height: 126.0, steepness: 2.05, layer: 'background' },
  { x: 132, z: -430, radiusX: 86, radiusZ: 78, height: 134.0, steepness: 2.0, layer: 'background' },
  { x: 295, z: -380, radiusX: 94, radiusZ: 84, height: 142.0, steepness: 1.9, layer: 'background' },
  { x: -420, z: -180, radiusX: 90, radiusZ: 96, height: 122.0, steepness: 1.85, layer: 'background' },
  { x: 425, z: -165, radiusX: 90, radiusZ: 96, height: 120.0, steepness: 1.85, layer: 'background' },
  { x: -415, z: 165, radiusX: 92, radiusZ: 92, height: 112.0, steepness: 1.8, layer: 'background' },
  { x: 420, z: 175, radiusX: 92, radiusZ: 92, height: 114.0, steepness: 1.8, layer: 'background' },
  { x: 0, z: 405, radiusX: 115, radiusZ: 80, height: 105.0, steepness: 1.7, layer: 'background' },
];

function smoothstepJS(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function getBaseTerrainHeight(x: number, z: number): number {
  const riverX = getRiverCenterX(z);
  const riverHalfW = getRiverHalfWidth(z);
  const distToRiver = Math.abs(x - riverX);

  let h =
    1.45 +
    Math.sin(x * 0.028) * Math.cos(z * 0.024) * 0.55 +
    Math.sin(x * 0.075 + z * 0.062) * 0.22;

  for (let i = 0; i < MOUNTAIN_PEAKS.length; i++) {
    const p = MOUNTAIN_PEAKS[i];
    const dx = (x - p.x) / p.radiusX;
    const dz = (z - p.z) / p.radiusZ;
    const r2 = dx * dx + dz * dz;
    if (r2 < 2.5) {
      const r = Math.sqrt(r2);
      const angle = Math.atan2(dz, dx);
      const flute = 1.0 + 0.12 * Math.sin(angle * 5.0 + i * 1.7) + 0.06 * Math.cos(angle * 9.0 - i);
      const peakShape = Math.exp(-Math.pow(Math.max(0, r * flute), p.steepness) * 2.1);
      const terrace = 0.94 + 0.06 * Math.sin(peakShape * Math.PI * 4.0);
      h += p.height * peakShape * terrace;
    }
  }

  const flattenCircle = (cx: number, cz: number, innerR: number, outerR: number, targetY: number) => {
    const d = Math.hypot(x - cx, z - cz);
    if (d < outerR) {
      const t = 1.0 - smoothstepJS(innerR, outerR, d);
      h = THREE.MathUtils.lerp(h, targetY, t);
    }
  };

  // Core + 5 District Plateaus + 4 New Quadrant Art Gardens (zero empty gaps anywhere!)
  flattenCircle(-26.0, -18.0, 6.5, 16.0, 1.5); // Lầu Thủy Tạ
  flattenCircle(24.0, 72.0, 8.0, 20.0, 1.9); // Cổng Đá Sơn Môn
  flattenCircle(-58.0, 18.0, 5.5, 14.0, 9.2); // Vách Tùng Huyền
  flattenCircle(24.0, -36.0, 7.0, 16.0, 0.95); // Bến Thuyền Độc Mộc
  flattenCircle(0.0, -155.0, 26.0, 44.0, 2.6); // Bảo Tháp Mặc Vân
  if (Math.abs(x) < 42 && z < -54 && z > -142) {
    const tx = 1.0 - smoothstepJS(24.0, 42.0, Math.abs(x));
    const tz = smoothstepJS(-142.0, -126.0, z) * (1.0 - smoothstepJS(-66.0, -54.0, z));
    h = THREE.MathUtils.lerp(h, 2.2, tx * tz);
  }
  flattenCircle(118.0, 22.0, 28.0, 46.0, 2.1); // Bi Lâm & Ấn Ngọc
  flattenCircle(142.0, -92.0, 16.0, 28.0, 2.0); // Đài Cầm Cổ
  flattenCircle(-128.0, -42.0, 32.0, 50.0, 2.2); // Tĩnh Viện Thiền Đá
  flattenCircle(-134.0, 68.0, 34.0, 54.0, 1.95); // Rừng Trúc & Trà Thất
  flattenCircle(0.0, 145.0, 36.0, 58.0, 2.35); // Quảng Trường Nghênh Phong
  flattenCircle(-108.0, -135.0, 16.0, 30.0, 4.4); // Tượng Song Hạc

  // 4 NEW QUADRANT MONUMENTAL CULTURAL GARDENS (eliminates all empty expanses from top-down view!)
  flattenCircle(74.0, 82.0, 26.0, 42.0, 2.2); // SE: Thái Cực Bát Quái Đài (32m Yin-Yang Plaza + Bronze Ding)
  flattenCircle(-72.0, -106.0, 22.0, 38.0, 2.3); // NW: Bàn Cờ Vây Thiên Hạ (28m Giant Weiqi Board Courtyard)
  flattenCircle(78.0, -142.0, 24.0, 40.0, 2.25); // NE: Vườn Hồng Mai Tứ Quý & Lầu Thưởng Nguyệt
  flattenCircle(-78.0, 94.0, 32.0, 48.0, 1.6); // SW: Surrounding banks of Hồ Liên Hoa & Tôm Thủy Mặc

  // Carve main winding Mirror Ink River channel
  const channelMask = 1.0 - smoothstepJS(riverHalfW * 0.58, riverHalfW + 6.5, distToRiver);
  if (channelMask > 0.001) {
    const bedDepth = -2.6 + Math.sin(z * 0.06) * 0.3;
    h = THREE.MathUtils.lerp(h, bedDepth, channelMask);
  }

  // Carve Northern Lotus Pond under Nine-Turn Zigzag Bridge (42, -108)
  const lotusDist = Math.hypot((x - 42.0) / 26.0, (z - -108.0) / 20.0);
  if (lotusDist < 1.35) {
    const mask = 1.0 - smoothstepJS(0.68, 1.35, lotusDist);
    h = THREE.MathUtils.lerp(h, -1.65, mask);
  }

  // Carve Southwest Hundred-Petal Lotus & Ink-Shrimp Lake (-78, 94)
  const swLakeDist = Math.hypot((x - SW_LOTUS_LAKE.x) / SW_LOTUS_LAKE.rx, (z - SW_LOTUS_LAKE.z) / SW_LOTUS_LAKE.rz);
  if (swLakeDist < 1.28) {
    const mask = 1.0 - smoothstepJS(0.66, 1.28, swLakeDist);
    h = THREE.MathUtils.lerp(h, -1.55, mask);
  }

  // Carve Eastern River Tributary flowing from Waterfall under Five-Arch Bridge
  const tribZAtX = -58.0 - Math.sin((x - 88.0) * 0.025) * 18.0;
  if (x > 10.0 && x < 176.0) {
    const distTrib = Math.abs(z - tribZAtX);
    const tribHalfW = 10.5 + (x > 142.0 ? 8.0 : 0.0);
    const tribEndFade = smoothstepJS(10.0, 26.0, x) * (1.0 - smoothstepJS(162.0, 176.0, x));
    const tribMask = (1.0 - smoothstepJS(tribHalfW * 0.52, tribHalfW + 5.5, distTrib)) * tribEndFade;
    if (tribMask > 0.001) {
      h = THREE.MathUtils.lerp(h, -2.2, tribMask);
    }
  }

  // Bridge abutments
  const bx = getBridgeCenterX();
  flattenCircle(bx + BRIDGE_SPAN_HALF + 2.2, BRIDGE_Z, 2.5, 7.5, 1.25);
  flattenCircle(bx - BRIDGE_SPAN_HALF - 2.2, BRIDGE_Z, 2.5, 7.5, 1.25);
  flattenCircle(EAST_BRIDGE_CENTER.x, EAST_BRIDGE_CENTER.z + EAST_BRIDGE_CENTER.spanHalf + 2.0, 3.5, 9.0, 1.9);
  flattenCircle(EAST_BRIDGE_CENTER.x, EAST_BRIDGE_CENTER.z - EAST_BRIDGE_CENTER.spanHalf - 2.0, 3.5, 9.0, 1.9);

  return h;
}

export function getInkWashGroundHeight(x: number, z: number): number {
  const baseH = getBaseTerrainHeight(x, z);

  // 1. Central Arched Wooden Bridge
  const bx = getBridgeCenterX();
  const dx = x - bx;
  const dz = z - BRIDGE_Z;
  if (Math.abs(dz) <= BRIDGE_HALF_WIDTH + 0.5 && Math.abs(dx) <= BRIDGE_SPAN_HALF + 0.9) {
    const u = Math.max(-1, Math.min(1, dx / BRIDGE_SPAN_HALF));
    const archDeckY = 1.25 + (1.0 - u * u) * (BRIDGE_ARCH_HEIGHT - 1.25);
    return Math.max(baseH, archDeckY);
  }

  // 2. Five-Arch Eastern Stone Bridge
  const edx = Math.abs(x - EAST_BRIDGE_CENTER.x);
  const edz = Math.abs(z - EAST_BRIDGE_CENTER.z);
  if (edx <= EAST_BRIDGE_CENTER.halfWidth + 0.5 && edz <= EAST_BRIDGE_CENTER.spanHalf + 1.0) {
    const u = Math.min(1, edz / EAST_BRIDGE_CENTER.spanHalf);
    const crownY = 1.95 + (1.0 - u * u) * (EAST_BRIDGE_CENTER.deckY - 1.95);
    return Math.max(baseH, crownY);
  }

  // 3. Northern Nine-Turn Zigzag Bridge
  if (Math.abs(x - ZIGZAG_BRIDGE_ANCHOR.x) <= 22.0 && Math.abs(z - ZIGZAG_BRIDGE_ANCHOR.z) <= 16.0) {
    if (baseH < 0.7) return 0.85;
  }

  // 4. Southwest Lotus Lake Moon-Gate Bridge & Shrimp Viewing Pier (-78, 94)
  if (Math.abs(x - SW_LOTUS_LAKE.x) <= 3.5 && Math.abs(z - SW_LOTUS_LAKE.z) <= SW_LOTUS_LAKE.rz + 2.0) {
    const u = Math.min(1, Math.abs(z - SW_LOTUS_LAKE.z) / SW_LOTUS_LAKE.rz);
    return Math.max(baseH, 0.95 + (1.0 - u * u) * 1.4);
  }

  // 5. Lầu Thủy Tạ Pavilion Deck
  if (Math.hypot(x - -26.0, z - -18.0) <= 5.2) {
    return Math.max(baseH, 2.42);
  }

  // 6. Bảo Tháp Mặc Vân Pagoda Stone Terrace
  if (Math.hypot(x, z - -155.0) <= 13.5) {
    return Math.max(baseH, 3.6);
  }

  return Math.max(baseH, WATER_LEVEL + 0.2);
}

export interface InkWashTerrainResult {
  group: THREE.Group;
  terrainMesh: THREE.Mesh;
  waterMesh: THREE.Mesh;
  steppingStonesMesh: THREE.InstancedMesh;
  pebblesMesh: THREE.InstancedMesh;
}

export function buildInkWashTerrain(uniforms: InkWashSharedUniforms): InkWashTerrainResult {
  const group = new THREE.Group();
  group.name = 'InkWashTerrainGroup';

  const terrainSize = 1150;
  const segments = 240;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segments, segments);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, getBaseTerrainHeight(x, z));
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = createInkWashTerrainMaterial(uniforms);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.name = 'InkWashKarstTerrain';
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  const waterGeo = new THREE.PlaneGeometry(980, 1020, 1, 1);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = createMirrorInkRiverMaterial(uniforms);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.name = 'MirrorInkRiver';
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.renderOrder = 2;
  group.add(waterMesh);

  // Interconnected Ring & Radial Grand Stone Flagstone Avenues linking ALL 10 Cultural Complexes
  const bx = getBridgeCenterX();
  const avenueStones: Array<{ x: number; z: number; sx: number; sz: number; rot: number }> = [];

  const addBroadPath = (pts: THREE.Vector3[], steps: number, width: number) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    for (let i = 0; i < steps; i++) {
      const t = i / Math.max(1, steps - 1);
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t);
      const rot = Math.atan2(tan.x, tan.z);
      const perpX = Math.cos(rot);
      const perpZ = -Math.sin(rot);
      for (const side of [-0.36, 0.36]) {
        const sx = p.x + perpX * width * side;
        const sz = p.z + perpZ * width * side;
        if (getBaseTerrainHeight(sx, sz) > 0.28) {
          avenueStones.push({ x: sx, z: sz, sx: width * 0.48, sz: 1.65, rot });
        }
      }
    }
  };

  // 1. South Welcome Plaza -> Mountain Gate -> Central Bridge -> Scroll Gallery -> Pagoda
  addBroadPath(
    [
      new THREE.Vector3(0, 0, 114),
      new THREE.Vector3(16, 0, 92),
      new THREE.Vector3(24, 0, 72),
      new THREE.Vector3(22, 0, 42),
      new THREE.Vector3(bx + BRIDGE_SPAN_HALF + 3.5, 0, BRIDGE_Z + 2),
    ],
    44,
    4.8,
  );
  addBroadPath(
    [
      new THREE.Vector3(bx - BRIDGE_SPAN_HALF - 3.5, 0, BRIDGE_Z),
      new THREE.Vector3(-21, 0, -4),
      new THREE.Vector3(-22, 0, -28),
      new THREE.Vector3(-8, 0, -58),
      new THREE.Vector3(0, 0, -95),
      new THREE.Vector3(0, 0, -138),
    ],
    60,
    5.4,
  );

  // 2. Grand Outer Cultural Loop: Welcome Plaza -> SE Taiji Plaza -> Bi Lâm -> Five-Arch Bridge -> NE Plum Garden -> Pagoda
  addBroadPath(
    [
      new THREE.Vector3(26, 0, 134),
      new THREE.Vector3(54, 0, 108),
      new THREE.Vector3(74, 0, 82),
      new THREE.Vector3(98, 0, 52),
      new THREE.Vector3(114, 0, 22),
      new THREE.Vector3(96, 0, -24),
      new THREE.Vector3(EAST_BRIDGE_CENTER.x, 0, EAST_BRIDGE_CENTER.z + EAST_BRIDGE_CENTER.spanHalf + 3),
    ],
    68,
    4.6,
  );
  addBroadPath(
    [
      new THREE.Vector3(EAST_BRIDGE_CENTER.x, 0, EAST_BRIDGE_CENTER.z - EAST_BRIDGE_CENTER.spanHalf - 3),
      new THREE.Vector3(114, 0, -88),
      new THREE.Vector3(138, 0, -92),
    ],
    22,
    4.6,
  );
  addBroadPath(
    [
      new THREE.Vector3(88, 0, -88),
      new THREE.Vector3(84, 0, -118),
      new THREE.Vector3(78, 0, -142),
      new THREE.Vector3(44, 0, -152),
      new THREE.Vector3(14, 0, -155),
    ],
    42,
    4.6,
  );

  // 3. Western Cultural Loop: Pagoda -> NW Weiqi Board -> Twin Cranes -> Zen Rock Garden -> Bamboo Forest -> SW Lotus Lake -> Welcome Plaza
  addBroadPath(
    [
      new THREE.Vector3(-14, 0, -150),
      new THREE.Vector3(-44, 0, -128),
      new THREE.Vector3(-72, 0, -106),
      new THREE.Vector3(-104, 0, -76),
      new THREE.Vector3(-124, 0, -40),
    ],
    48,
    4.6,
  );
  addBroadPath(
    [
      new THREE.Vector3(-124, 0, -10),
      new THREE.Vector3(-130, 0, 32),
      new THREE.Vector3(-134, 0, 68),
      new THREE.Vector3(-106, 0, 88),
      new THREE.Vector3(-78, 0, 122),
      new THREE.Vector3(-34, 0, 140),
    ],
    56,
    4.6,
  );
  // Radial link: Central Bridge <-> SE Taiji Plaza & Central Bridge <-> Vách Tùng Huyền
  addBroadPath(
    [
      new THREE.Vector3(bx + BRIDGE_SPAN_HALF + 5.0, 0, BRIDGE_Z),
      new THREE.Vector3(64, 0, 18),
      new THREE.Vector3(114, 0, 22),
    ],
    26,
    4.4,
  );
  addBroadPath(
    [
      new THREE.Vector3(bx - BRIDGE_SPAN_HALF - 4.0, 0, BRIDGE_Z + 4),
      new THREE.Vector3(-56, 0, 18),
      new THREE.Vector3(-92, 0, -14),
      new THREE.Vector3(-124, 0, -40),
    ],
    40,
    4.4,
  );

  // Organic weathered stone slabs (rounded irregular stepping stones instead of rigid ladder bars!)
  const flagstoneGeo = new THREE.CylinderGeometry(0.68, 0.74, 0.2, 7);
  const fPos = flagstoneGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    const vx = fPos.getX(i);
    const vz = fPos.getZ(i);
    const wobble = 1.0 + Math.sin(vx * 5.2 + vz * 3.7) * 0.14;
    fPos.setX(i, vx * wobble);
    fPos.setZ(i, vz * wobble);
  }
  flagstoneGeo.computeVertexNormals();

  const flagstoneMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#b9b2a4',
    outlineStrength: 0.42,
    edgeBleed: 0.35,
  });
  const steppingStonesMesh = new THREE.InstancedMesh(flagstoneGeo, flagstoneMat, Math.max(1, avenueStones.length));
  steppingStonesMesh.name = 'GrandAvenueFlagstones';

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < avenueStones.length; i++) {
    const s = avenueStones[i];
    const y = getBaseTerrainHeight(s.x, s.z);
    const jitter = Math.sin(i * 2.3) * 0.18;
    dummy.position.set(s.x + jitter, Math.max(y + 0.03, 0.2), s.z - jitter * 0.7);
    dummy.rotation.set(0, s.rot + Math.sin(i * 1.7) * 0.24, 0);
    dummy.scale.set(s.sx * 0.85, 1.0, s.sz * 0.88);
    dummy.updateMatrix();
    steppingStonesMesh.setMatrixAt(i, dummy.matrix);
    const v = 0.88 + ((i * 19) % 10) * 0.018;
    tint.setRGB(v, v * 0.99, v * 0.95);
    steppingStonesMesh.setColorAt(i, tint);
  }
  steppingStonesMesh.instanceMatrix.needsUpdate = true;
  if (steppingStonesMesh.instanceColor) steppingStonesMesh.instanceColor.needsUpdate = true;
  steppingStonesMesh.computeBoundingSphere();
  group.add(steppingStonesMesh);

  // Instanced Shoreline Cobbles & Organically Vertex-Displaced Taihu River Boulders
  const pebbleCount = 580;
  const pebbleGeo = new THREE.IcosahedronGeometry(0.68, 2);
  const pPos = pebbleGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pPos.count; i++) {
    const vx = pPos.getX(i);
    const vy = pPos.getY(i);
    const vz = pPos.getZ(i);
    const crag = 1.0 + Math.sin(vx * 4.5 + vy * 3.1) * 0.24 + Math.cos(vz * 5.2 - vx * 2.8) * 0.18;
    pPos.setXYZ(i, vx * crag * 1.22, vy * crag * 0.7, vz * crag);
  }
  pebbleGeo.computeVertexNormals();

  const pebbleMat = createInkWashObjectMaterial(uniforms, {
    baseColor: '#485452',
    outlineStrength: 0.74,
    edgeBleed: 0.26,
  });
  const pebblesMesh = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  pebblesMesh.name = 'ShorelinePebbles';

  let placed = 0;
  let seed = 4219;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let attempt = 0; attempt < 2600 && placed < pebbleCount; attempt++) {
    const z = -225 + nextRand() * 450;
    const side = nextRand() > 0.5 ? 1 : -1;
    const rX = getRiverCenterX(z);
    const rW = getRiverHalfWidth(z);
    const x = rX + side * (rW - 0.8 + nextRand() * 6.5);
    const y = getBaseTerrainHeight(x, z);
    if (y < -0.3 || y > 2.6) continue;
    if (Math.abs(z - BRIDGE_Z) < 5.5) continue;

    const isBoulder = nextRand() > 0.84;
    const s = isBoulder ? 2.1 + nextRand() * 2.8 : 0.45 + nextRand() * 0.95;
    dummy.position.set(x, y + s * 0.16, z);
    dummy.rotation.set(nextRand() * 0.35, nextRand() * Math.PI * 2, nextRand() * 0.35);
    dummy.scale.set(
      s * (0.85 + nextRand() * 0.4),
      s * (0.72 + nextRand() * 0.45),
      s * (0.85 + nextRand() * 0.4),
    );
    dummy.updateMatrix();
    pebblesMesh.setMatrixAt(placed, dummy.matrix);

    const v = isBoulder ? 0.52 + nextRand() * 0.22 : 0.72 + nextRand() * 0.38;
    tint.setRGB(v, v, v * 0.98);
    pebblesMesh.setColorAt(placed, tint);
    placed++;
  }
  pebblesMesh.count = placed;
  pebblesMesh.instanceMatrix.needsUpdate = true;
  if (pebblesMesh.instanceColor) pebblesMesh.instanceColor.needsUpdate = true;
  pebblesMesh.computeBoundingSphere();
  group.add(pebblesMesh);

  return {
    group,
    terrainMesh,
    waterMesh,
    steppingStonesMesh,
    pebblesMesh,
  };
}
