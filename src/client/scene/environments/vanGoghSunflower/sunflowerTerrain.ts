import type { SunflowerPointOfInterest, Vec3Tuple } from './types';

export interface LandmarkFootprint {
  id: string;
  x: number;
  z: number;
  radius: number;
  flattenRadius?: number;
}

export const WORLD_PLAYABLE_RADIUS = 76;
export const WORLD_TERRAIN_RADIUS = 250;

/**
 * Key Arles & Auvers landmark locations:
 * - Hero Van Gogh Spire Church (right-midground on gentle rise, silhouetted against blazing yellow sky)
 * - Painter's Easel Overlook (left foreground shoulder, visitable & visible)
 * - The Yellow Provençal Farmhouse (*La Maison Jaune*) & wooden cart
 * - Provençal Stone Windmill (*Moulin d'Arles*) on Cypress Ridge
 */
export const LANDMARKS = {
  easel: { x: -6.2, z: 31.8, radius: 3.0, rotationY: -0.32 },
  church: { x: 8.6, z: 8.2, radius: 7.4, rotationY: -0.34 },
  farmhouse: { x: 26.5, z: -12.5, radius: 10.2, rotationY: -0.55 },
  windmill: { x: -24.0, z: -34.0, radius: 6.4, rotationY: 0.55 },
  cart: { x: 18.2, z: -5.2, radius: 2.8, rotationY: 0.72 },
} as const;

export const EXCLUSION_ZONES: LandmarkFootprint[] = [
  { id: 'easel', x: LANDMARKS.easel.x, z: LANDMARKS.easel.z, radius: 3.0, flattenRadius: 4.0 },
  { id: 'hero-overlook-pad', x: 0.0, z: 32.8, radius: 3.8, flattenRadius: 4.5 },
  { id: 'church', x: LANDMARKS.church.x, z: LANDMARKS.church.z, radius: 7.6, flattenRadius: 10.4 },
  { id: 'farmhouse', x: LANDMARKS.farmhouse.x, z: LANDMARKS.farmhouse.z, radius: 10.6, flattenRadius: 12.5 },
  { id: 'farmhouse-courtyard', x: 19.6, z: -8.0, radius: 5.5, flattenRadius: 7.0 },
  { id: 'windmill', x: LANDMARKS.windmill.x, z: LANDMARKS.windmill.z, radius: 6.6, flattenRadius: 8.2 },
  { id: 'cart', x: LANDMARKS.cart.x, z: LANDMARKS.cart.z, radius: 2.8 },
];

export interface TreePlacement {
  x: number;
  z: number;
  scale: number;
  rotationY: number;
  kind: 'cypress' | 'olive';
}

export const TREE_PLACEMENTS: TreePlacement[] = [
  // Flame cypresses flanking the Yellow Farmhouse (well clear of the Spire Church's iconic horizon silhouette!)
  { x: 35.5, z: -17.5, scale: 1.25, rotationY: 0.3, kind: 'cypress' },
  { x: 37.8, z: -11.2, scale: 1.05, rotationY: 1.7, kind: 'cypress' },
  { x: 32.0, z: -21.0, scale: 1.38, rotationY: 2.8, kind: 'cypress' },

  // Iconic Cypress Ridge sentinel grove around the Arles Windmill
  { x: -13.5, z: -29.5, scale: 1.42, rotationY: 0.9, kind: 'cypress' },
  { x: -16.8, z: -34.2, scale: 1.18, rotationY: 2.2, kind: 'cypress' },
  { x: -32.2, z: -29.8, scale: 1.32, rotationY: 3.6, kind: 'cypress' },
  { x: -35.5, z: -36.0, scale: 1.12, rotationY: 5.0, kind: 'cypress' },
  { x: -29.0, z: -41.5, scale: 1.35, rotationY: 0.5, kind: 'cypress' },

  // Outer valley framing cypresses (positioned wide so POI 1 shows clean yellow sky behind Sun & Spire Church!)
  { x: -27.5, z: 16.5, scale: 1.16, rotationY: 2.4, kind: 'cypress' },
  { x: -31.0, z: 12.2, scale: 0.96, rotationY: 4.4, kind: 'cypress' },
  { x: 28.5, z: 22.0, scale: 1.14, rotationY: 1.1, kind: 'cypress' },
  { x: 32.0, z: 19.2, scale: 0.9, rotationY: 3.2, kind: 'cypress' },

  // Gnarled Provençal olive trees near courtyard, footpaths & stone walls
  { x: 16.2, z: -18.5, scale: 1.12, rotationY: 0.6, kind: 'olive' },
  { x: 32.8, z: -2.2, scale: 1.05, rotationY: 2.1, kind: 'olive' },
  { x: -14.5, z: 25.5, scale: 1.08, rotationY: 1.5, kind: 'olive' },
  { x: -21.5, z: -12.0, scale: 1.02, rotationY: 3.4, kind: 'olive' },
  { x: 18.5, z: 24.5, scale: 0.94, rotationY: 5.1, kind: 'olive' },
  { x: -34.0, z: -4.5, scale: 1.1, rotationY: 0.9, kind: 'olive' },
];

/** Winding Provençal dirt footpaths as polylines (matched in GLSL ground shader) */
export const PATH_POLYLINES: Array<Array<[number, number]>> = [
  // Main path: winds from Easel Overlook around the left of the sunflower ocean to Cypress Windmill
  [
    [-6.0, 42.0],
    [-5.5, 34.5],
    [-8.2, 24.0],
    [-10.5, 14.5],
    [-9.2, 3.5],
    [-11.0, -7.5],
    [-15.5, -17.0],
    [-20.0, -26.0],
    [-22.5, -31.0],
  ],
  // Branch curving past Spire Church to The Yellow Farmhouse Courtyard
  [
    [-9.2, 3.5],
    [-1.0, 1.5],
    [8.0, -1.8],
    [16.5, -6.5],
    [20.2, -9.0],
  ],
  // Sunset Path Through Poppies (western leading line toward the horizon)
  [
    [-10.5, 14.5],
    [-18.5, 12.2],
    [-27.5, 8.2],
    [-38.0, 3.8],
    [-49.0, -0.5],
    [-62.0, -5.0],
  ],
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Distance from point (px, pz) to line segment (ax, az)-(bx, bz) */
export function distToSegment2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-8) {
    return Math.hypot(px - ax, pz - az);
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  const cx = ax + t * abx;
  const cz = az + t * abz;
  return Math.hypot(px - cx, pz - cz);
}

/**
 * Unsigned distance to the nearest winding dirt footpath centerline.
 */
export function getPathDistance(x: number, z: number): number {
  let minDist = Infinity;
  for (let p = 0; p < PATH_POLYLINES.length; p++) {
    const poly = PATH_POLYLINES[p];
    for (let i = 0; i < poly.length - 1; i++) {
      const d = distToSegment2D(x, z, poly[i][0], poly[i][1], poly[i + 1][0], poly[i + 1][1]);
      if (d < minDist) minDist = d;
    }
  }
  return minDist;
}

/** Raw organic Provençal rolling hills before landmark pad leveling */
function getRawHillHeight(x: number, z: number): number {
  // Primary gentle Provençal valley swells (kept low in center-north so the blazing low sun orb clears the horizon!)
  let h =
    Math.sin(x * 0.036 + 0.4) * Math.cos(z * 0.032 - 0.3) * 1.85 +
    Math.sin(x * 0.019 - z * 0.025 + 1.1) * 1.4 +
    Math.cos(x * 0.068 + z * 0.052) * 0.42 +
    Math.sin(x * 0.115 - z * 0.095) * 0.16;

  // Gentle Overlook rise in the south (+z ~ 33)
  const dxEasel = x + 1.0;
  const dzEasel = z - 34.5;
  h += Math.exp(-(dxEasel * dxEasel + dzEasel * dzEasel) / 260.0) * 1.85;

  // Gentle mound crowning the Van Gogh Spire Church
  const dxChurch = x - LANDMARKS.church.x;
  const dzChurch = z - LANDMARKS.church.z;
  h += Math.exp(-(dxChurch * dxChurch + dzChurch * dzChurch) / 210.0) * 1.65;

  // Dramatic Cypress & Windmill Ridge in the northwest (-24, -34)
  const dxRidge = (x + 24.0) * 0.72;
  const dzRidge = z + 35.0;
  h += Math.exp(-(dxRidge * dxRidge + dzRidge * dzRidge) / 480.0) * 6.5;

  // Continuous 360° Alpilles Mountain Ridge Skirt beyond playable zone (r > 82m)
  const dist = Math.hypot(x, z);
  if (dist > 82.0) {
    const angle = Math.atan2(z, x);
    const skirtBlend = smoothstep(82.0, 175.0, dist);
    const farPeak = smoothstep(120.0, 238.0, dist);
    const ridgeWave =
      0.7 +
      0.22 * Math.sin(angle * 3.0 - 0.7) +
      0.16 * Math.cos(angle * 5.0 + 1.2) +
      0.1 * Math.sin(angle * 9.0 + 0.4) +
      0.05 * Math.cos(angle * 15.0 - 0.8);
    // Low golden-horizon pass near azimuth ~ -1.85 rad so sun sits cleanly above horizon
    const sunGapDist = Math.abs(Math.atan2(Math.sin(angle + 1.85), Math.cos(angle + 1.85)));
    const sunGapFactor = 0.28 + 0.72 * smoothstep(0.18, 0.75, sunGapDist);
    const mountainH = (skirtBlend * 15.0 + farPeak * 28.0) * ridgeWave * sunGapFactor;
    h += mountainH;
  }

  return h;
}

// Precompute exact target pad heights at landmark centers so pads are perfectly flat
const CHURCH_PAD_HEIGHT = getRawHillHeight(LANDMARKS.church.x, LANDMARKS.church.z);
const FARMHOUSE_PAD_HEIGHT = getRawHillHeight(LANDMARKS.farmhouse.x, LANDMARKS.farmhouse.z);
const WINDMILL_PAD_HEIGHT = getRawHillHeight(LANDMARKS.windmill.x, LANDMARKS.windmill.z);
const EASEL_PAD_HEIGHT = getRawHillHeight(LANDMARKS.easel.x, LANDMARKS.easel.z);

/**
 * O(1) analytical Provençal terrain height function.
 */
export function getSunflowerHeight(x: number, z: number): number {
  let h = getRawHillHeight(x, z);

  // Smoothly flatten Van Gogh Spire Church knoll terrace
  const dChurch = Math.hypot(x - LANDMARKS.church.x, z - LANDMARKS.church.z);
  if (dChurch < 13.5) {
    const t = 1.0 - smoothstep(6.2, 13.5, dChurch);
    h = h + (CHURCH_PAD_HEIGHT - h) * t;
  }

  // Smoothly flatten Yellow Farmhouse terrace
  const dFarm = Math.hypot(x - LANDMARKS.farmhouse.x, z - LANDMARKS.farmhouse.z);
  if (dFarm < 16.5) {
    const t = 1.0 - smoothstep(8.2, 16.5, dFarm);
    h = h + (FARMHOUSE_PAD_HEIGHT - h) * t;
  }

  // Smoothly flatten Arles Windmill crest pad
  const dMill = Math.hypot(x - LANDMARKS.windmill.x, z - LANDMARKS.windmill.z);
  if (dMill < 11.5) {
    const t = 1.0 - smoothstep(5.0, 11.5, dMill);
    h = h + (WINDMILL_PAD_HEIGHT - h) * t;
  }

  // Smoothly gentle the Painter's Easel overlook knoll
  const dEasel = Math.hypot(x - LANDMARKS.easel.x, z - LANDMARKS.easel.z);
  if (dEasel < 6.5) {
    const t = 1.0 - smoothstep(2.4, 6.5, dEasel);
    h = h + (EASEL_PAD_HEIGHT - h) * t * 0.85;
  }

  return h;
}

/** O(1) analytical surface normal using central finite differences */
export function getSunflowerNormal(x: number, z: number, out?: Vec3Tuple): Vec3Tuple {
  const eps = 0.25;
  const hL = getSunflowerHeight(x - eps, z);
  const hR = getSunflowerHeight(x + eps, z);
  const hD = getSunflowerHeight(x, z - eps);
  const hU = getSunflowerHeight(x, z + eps);

  const nx = hL - hR;
  const ny = 2.0 * eps;
  const nz = hD - hU;
  const invLen = 1.0 / Math.hypot(nx, ny, nz);

  if (out) {
    out.x = nx * invLen;
    out.y = ny * invLen;
    out.z = nz * invLen;
    return out;
  }
  return { x: nx * invLen, y: ny * invLen, z: nz * invLen };
}

/** Returns true if (x, z) is inside any building, easel pad, courtyard, or tree trunk exclusion zone */
export function isInsideExclusionZone(x: number, z: number, extraMargin = 0): boolean {
  for (let i = 0; i < EXCLUSION_ZONES.length; i++) {
    const zone = EXCLUSION_ZONES[i];
    const r = zone.radius + extraMargin;
    const dx = x - zone.x;
    const dz = z - zone.z;
    if (dx * dx + dz * dz < r * r) {
      return true;
    }
  }
  for (let i = 0; i < TREE_PLACEMENTS.length; i++) {
    const tree = TREE_PLACEMENTS[i];
    const r = (tree.kind === 'olive' ? 2.6 : 1.9) * tree.scale + extraMargin;
    const dx = x - tree.x;
    const dz = z - tree.z;
    if (dx * dx + dz * dz < r * r) {
      return true;
    }
  }
  return false;
}

/**
 * Returns true if a sunflower can be planted at (x, z):
 * never inside footpaths, buildings, easel overlook, or tree trunks.
 */
export function canPlantSunflower(x: number, z: number): boolean {
  const r = Math.hypot(x, z);
  if (r > WORLD_PLAYABLE_RADIUS + 18) return false;
  if (getPathDistance(x, z) < 2.0) return false;
  if (isInsideExclusionZone(x, z, 0.3)) return false;
  return true;
}

/**
 * Returns true if a poppy / lavender wildflower can grow along the path shoulders.
 */
export function canPlantWildflower(x: number, z: number): boolean {
  const pathDist = getPathDistance(x, z);
  if (pathDist < 1.35 || pathDist > 4.6) return false;
  if (isInsideExclusionZone(x, z, 0.1)) return false;
  return true;
}

/** Deterministic PRNG (Mulberry32) */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Compute sun direction vector based on timeOfDay.
 * At Golden Hour (0.38), places the large creamy pale-yellow sun orb low on the left-of-center horizon
 * directly balancing the Van Gogh Spire Church on the right.
 */
export function getSunDirection(timeOfDay: number): Vec3Tuple {
  const t = Math.max(0, Math.min(1, timeOfDay));
  const azimuth = -1.92 + t * 0.36;
  let elevation: number;
  if (t < 0.38) {
    elevation = 0.45 - (t / 0.38) * 0.255;
  } else if (t < 0.72) {
    elevation = 0.195 - ((t - 0.38) / 0.34) * 0.125;
  } else {
    elevation = 0.07 - ((t - 0.72) / 0.28) * 0.22;
  }
  const cosElev = Math.cos(elevation);
  const x = Math.cos(azimuth) * cosElev;
  const y = Math.sin(elevation);
  const z = Math.sin(azimuth) * cosElev;
  const invLen = 1 / Math.hypot(x, y, z);
  return { x: x * invLen, y: y * invLen, z: z * invLen };
}

/** 5 Curated Arles & Auvers Points of Interest */
export function buildSunflowerPointsOfInterest(): SunflowerPointOfInterest[] {
  const h1 = getSunflowerHeight(0.0, 32.8);
  const h1T = getSunflowerHeight(2.6, 8.2);

  const h2 = getSunflowerHeight(-4.2, 35.8);
  const h2T = getSunflowerHeight(-6.0, 26.0);

  const h3 = getSunflowerHeight(14.0, -1.2);
  const h3T = getSunflowerHeight(LANDMARKS.farmhouse.x, LANDMARKS.farmhouse.z);

  const h4 = getSunflowerHeight(-10.5, -24.5);
  const h4T = getSunflowerHeight(LANDMARKS.windmill.x, LANDMARKS.windmill.z);

  const h5 = getSunflowerHeight(-13.5, 13.5);
  const h5T = getSunflowerHeight(-44.0, 0.5);

  return [
    {
      id: 'spire-church-vista',
      index: 1,
      name: 'Nhà Thờ Tháp Nhọn & Biển Hoa Hướng Dương',
      shortName: 'Spire Church',
      subtitle: 'Blazing golden sky, low sun orb, spire church & dense sunflowers',
      position: { x: 0.0, y: h1 + 2.58, z: 32.8 },
      target: { x: 2.0, y: h1T + 5.6, z: 8.2 },
      fov: 50,
    },
    {
      id: 'easel-overlook',
      index: 2,
      name: 'Giá Vẽ Họa Sĩ Overlook',
      shortName: 'Easel Overlook',
      subtitle: 'Field easel, palette, straw hat & sweeping sunflower valley',
      position: { x: -4.0, y: h2 + 1.95, z: 36.0 },
      target: { x: -5.6, y: h2T + 1.4, z: 26.0 },
      fov: 50,
    },
    {
      id: 'yellow-farmhouse',
      index: 3,
      name: 'Nông Trại Vàng La Maison Jaune',
      shortName: 'Yellow Farmhouse',
      subtitle: 'La Maison Jaune, cobalt shutters & wooden cart',
      position: { x: 14.0, y: h3 + 2.35, z: -1.2 },
      target: { x: LANDMARKS.farmhouse.x - 0.5, y: h3T + 3.1, z: LANDMARKS.farmhouse.z },
      fov: 48,
    },
    {
      id: 'cypress-windmill',
      index: 4,
      name: 'Đồi Cây Bách & Cối Xay Gió Arles',
      shortName: 'Cypress Windmill',
      subtitle: "Moulin d'Arles & panoramic vista over the valley",
      position: { x: -7.5, y: h4 + 4.4, z: -22.5 },
      target: { x: LANDMARKS.windmill.x + 1.5, y: h4T + 4.8, z: LANDMARKS.windmill.z },
      fov: 52,
    },
    {
      id: 'sunset-poppies',
      index: 5,
      name: 'Lối Mòn Hoa Anh Túc Hoàng Hôn',
      shortName: 'Poppy Path',
      subtitle: 'Footpath lined with crimson poppies into the golden horizon',
      position: { x: -13.5, y: h5 + 1.75, z: 13.5 },
      target: { x: -44.0, y: h5T + 2.8, z: 0.5 },
      fov: 52,
    },
  ];
}

