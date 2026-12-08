import type { SunflowerPointOfInterest, Vec3Tuple } from './types';

export interface LandmarkFootprint {
  id: string;
  x: number;
  z: number;
  radius: number;
  flattenRadius?: number;
}

export const WORLD_PLAYABLE_RADIUS = 96;
export const WORLD_TERRAIN_RADIUS = 250;

/**
 * Key Arles & Auvers landmark locations:
 * - Hero Van Gogh Spire Church (*L'Église*) on gentle rise
 * - Painter's Easel Overlook (foreground shoulder)
 * - The Yellow Provençal Farmhouse (*La Maison Jaune*) & wooden cart
 * - Provençal Stone Windmill (*Moulin d'Arles*) on Cypress Ridge
 * - Langlois Wooden Drawbridge (*Le Pont de Langlois*) spanning the Arles Canal
 * - 5 Arles Village Cottages clustered along the eastern/northern ridge
 */
export const LANDMARKS = {
  easel: { x: -6.2, z: 31.8, radius: 3.2, rotationY: -0.32 },
  church: { x: 8.6, z: 8.2, radius: 7.8, rotationY: -0.34 },
  farmhouse: { x: 26.5, z: -12.5, radius: 10.4, rotationY: -0.55 },
  windmill: { x: -24.0, z: -34.0, radius: 6.8, rotationY: 0.55 },
  cart: { x: 18.2, z: -5.2, radius: 2.8, rotationY: 0.72 },
  bridge: { x: -16.5, z: 14.2, radius: 5.5, rotationY: 0.36 },
} as const;

export interface VillageCottagePlacement {
  id: string;
  x: number;
  z: number;
  rotationY: number;
  scale: number;
  wallHex: number;
  roofHex: number;
  shutterHex: number;
}

export const VILLAGE_COTTAGES: VillageCottagePlacement[] = [
  { id: 'cottage-north-1', x: 17.5, z: -26.5, rotationY: -0.42, scale: 1.0, wallHex: 0xe6be5c, roofHex: 0xc2542b, shutterHex: 0x24589c },
  { id: 'cottage-north-2', x: 6.0, z: -30.5, rotationY: -0.18, scale: 0.92, wallHex: 0xdcc592, roofHex: 0xb64b26, shutterHex: 0x3b6e58 },
  { id: 'cottage-east-1', x: 40.5, z: -3.5, rotationY: -0.82, scale: 1.05, wallHex: 0xe2a842, roofHex: 0xc65b30, shutterHex: 0x234e8c },
  { id: 'cottage-east-2', x: 35.0, z: 14.0, rotationY: -1.15, scale: 0.9, wallHex: 0xd9b878, roofHex: 0x5c8c8a, shutterHex: 0x2b5a94 },
  { id: 'cottage-far-ne', x: 26.0, z: -42.0, rotationY: -0.3, scale: 1.1, wallHex: 0xe5c46a, roofHex: 0xb84c28, shutterHex: 0x24569a },
  { id: 'cottage-far-nw', x: -42.0, z: -24.0, rotationY: 0.65, scale: 0.95, wallHex: 0xdcc080, roofHex: 0xc0562c, shutterHex: 0x2d5f7e },
  // Distant Provençal hillside cottages crowning the outer ridges for breathtaking aerial & 360° vistas
  { id: 'cottage-hill-n', x: -8.0, z: -68.0, rotationY: 0.15, scale: 1.15, wallHex: 0xe6be5c, roofHex: 0xc2542b, shutterHex: 0x24569a },
  { id: 'cottage-hill-e', x: 64.0, z: -26.0, rotationY: -0.75, scale: 1.12, wallHex: 0xdfb868, roofHex: 0x548a88, shutterHex: 0x24569a },
  { id: 'cottage-hill-se', x: 56.0, z: 36.0, rotationY: -1.35, scale: 1.05, wallHex: 0xe4b64c, roofHex: 0xba4c26, shutterHex: 0x2b5a94 },
  { id: 'cottage-hill-sw', x: -58.0, z: 48.0, rotationY: 0.95, scale: 1.08, wallHex: 0xdcc288, roofHex: 0xc0582c, shutterHex: 0x24589c },
];

export const HAYSTACK_PLACEMENTS: Array<{ x: number; z: number; scale: number; rotationY: number }> = [
  { x: 38.0, z: -22.5, scale: 1.15, rotationY: 0.3 },
  { x: 43.2, z: -18.5, scale: 0.95, rotationY: 1.4 },
  { x: 46.5, z: -24.0, scale: 1.05, rotationY: 2.5 },
  { x: 48.0, z: 7.0, scale: 1.2, rotationY: 0.8 },
  { x: 53.5, z: 11.5, scale: 0.92, rotationY: 2.1 },
  { x: -39.0, z: -38.0, scale: 1.1, rotationY: 1.1 },
  { x: -44.5, z: -33.5, scale: 0.88, rotationY: 3.0 },
  { x: 18.0, z: 38.0, scale: 1.05, rotationY: 0.4 },
  { x: 23.5, z: 42.0, scale: 0.9, rotationY: 1.9 },
];

/** Winding Arles Provençal Canal centerline extending far into the valley hills */
export const CANAL_POLYLINE: Array<[number, number]> = [
  [-155.0, 74.0],
  [-118.0, 58.0],
  [-74.0, 44.0],
  [-45.0, 32.0],
  [-28.0, 22.0],
  [-16.5, 14.2], // Langlois Drawbridge crossing!
  [-14.5, 2.0],
  [-18.0, -10.0],
  [-32.0, -16.5],
  [-56.0, -18.0],
  [-92.0, -24.0],
  [-134.0, -38.0],
  [-175.0, -56.0],
];

export const CANAL_WATER_LEVEL = -0.35;

export const EXCLUSION_ZONES: LandmarkFootprint[] = [
  { id: 'easel', x: LANDMARKS.easel.x, z: LANDMARKS.easel.z, radius: 3.2, flattenRadius: 4.2 },
  { id: 'hero-overlook-pad', x: 0.0, z: 32.8, radius: 4.2, flattenRadius: 4.8 },
  { id: 'church', x: LANDMARKS.church.x, z: LANDMARKS.church.z, radius: 8.2, flattenRadius: 10.8 },
  { id: 'farmhouse', x: LANDMARKS.farmhouse.x, z: LANDMARKS.farmhouse.z, radius: 10.8, flattenRadius: 12.8 },
  { id: 'farmhouse-courtyard', x: 19.6, z: -8.0, radius: 6.2, flattenRadius: 7.4 },
  { id: 'farmhouse-poi-pad', x: 14.0, z: -1.2, radius: 3.6, flattenRadius: 4.0 },
  { id: 'windmill', x: LANDMARKS.windmill.x, z: LANDMARKS.windmill.z, radius: 7.0, flattenRadius: 8.8 },
  { id: 'windmill-poi-pad', x: -11.0, z: -21.5, radius: 3.8, flattenRadius: 4.2 },
  { id: 'cart', x: LANDMARKS.cart.x, z: LANDMARKS.cart.z, radius: 2.8 },
  { id: 'bridge', x: LANDMARKS.bridge.x, z: LANDMARKS.bridge.z, radius: 5.2 },
  ...VILLAGE_COTTAGES.map((c) => ({
    id: c.id,
    x: c.x,
    z: c.z,
    radius: 5.6 * c.scale,
    flattenRadius: 7.2 * c.scale,
  })),
  ...HAYSTACK_PLACEMENTS.map((h, i) => ({
    id: `haystack-${i}`,
    x: h.x,
    z: h.z,
    radius: 2.8 * h.scale,
  })),
];

export interface TreePlacement {
  x: number;
  z: number;
  scale: number;
  rotationY: number;
  kind: 'cypress' | 'olive';
}

function buildValleyTreePlacements(): TreePlacement[] {
  const curated: TreePlacement[] = [
    // Flame cypresses flanking the Yellow Farmhouse & Arles Village
    { x: 35.5, z: -17.5, scale: 1.28, rotationY: 0.3, kind: 'cypress' },
    { x: 38.2, z: -11.2, scale: 1.08, rotationY: 1.7, kind: 'cypress' },
    { x: 32.0, z: -22.0, scale: 1.4, rotationY: 2.8, kind: 'cypress' },
    { x: 24.5, z: -29.5, scale: 1.32, rotationY: 1.2, kind: 'cypress' },
    { x: 12.2, z: -34.0, scale: 1.45, rotationY: 0.7, kind: 'cypress' },
    { x: 0.5, z: -33.0, scale: 1.22, rotationY: 2.1, kind: 'cypress' },
    { x: 46.0, z: -9.0, scale: 1.35, rotationY: 3.4, kind: 'cypress' },
    { x: 43.0, z: 6.0, scale: 1.2, rotationY: 4.1, kind: 'cypress' },

    // Iconic Cypress Ridge sentinel grove around the Arles Windmill (clear of POI 4 sightline!)
    { x: -16.8, z: -36.2, scale: 1.25, rotationY: 2.2, kind: 'cypress' },
    { x: -32.2, z: -29.8, scale: 1.36, rotationY: 3.6, kind: 'cypress' },
    { x: -35.8, z: -36.5, scale: 1.18, rotationY: 5.0, kind: 'cypress' },
    { x: -29.0, z: -42.5, scale: 1.42, rotationY: 0.5, kind: 'cypress' },
    { x: -21.5, z: -45.0, scale: 1.3, rotationY: 1.9, kind: 'cypress' },
    { x: -38.5, z: -26.0, scale: 1.24, rotationY: 2.7, kind: 'cypress' },

    // Outer valley framing cypresses (wide of hero Spire Church & low sun orb sightline)
    { x: -29.5, z: 16.5, scale: 1.2, rotationY: 2.4, kind: 'cypress' },
    { x: -34.0, z: 12.2, scale: 1.02, rotationY: 4.4, kind: 'cypress' },
    { x: 28.5, z: 22.0, scale: 1.18, rotationY: 1.1, kind: 'cypress' },
    { x: 32.5, z: 19.2, scale: 0.96, rotationY: 3.2, kind: 'cypress' },
    { x: -22.5, z: 36.5, scale: 1.26, rotationY: 0.8, kind: 'cypress' },
    { x: -27.0, z: 40.5, scale: 1.12, rotationY: 2.6, kind: 'cypress' },
    { x: 22.0, z: 34.0, scale: 1.22, rotationY: 3.9, kind: 'cypress' },
    { x: 27.5, z: 38.5, scale: 1.34, rotationY: 1.5, kind: 'cypress' },

    // Gnarled Provençal olive groves near courtyard, footpaths, canal & terraces
    { x: 16.2, z: -18.5, scale: 1.14, rotationY: 0.6, kind: 'olive' },
    { x: 32.8, z: -2.2, scale: 1.08, rotationY: 2.1, kind: 'olive' },
    { x: -14.5, z: 26.5, scale: 1.1, rotationY: 1.5, kind: 'olive' },
    { x: -23.5, z: -8.5, scale: 1.05, rotationY: 3.4, kind: 'olive' },
    { x: 18.5, z: 24.5, scale: 0.98, rotationY: 5.1, kind: 'olive' },
    { x: -36.0, z: -4.5, scale: 1.14, rotationY: 0.9, kind: 'olive' },
    { x: -10.5, z: 20.0, scale: 0.94, rotationY: 4.2, kind: 'olive' },
    { x: 29.0, z: 8.5, scale: 1.08, rotationY: 1.8, kind: 'olive' },
    { x: 46.0, z: 18.0, scale: 1.18, rotationY: 2.9, kind: 'olive' },
    { x: 52.0, z: -6.0, scale: 1.12, rotationY: 0.4, kind: 'olive' },
    { x: -46.0, z: 18.0, scale: 1.15, rotationY: 3.7, kind: 'olive' },
    { x: -50.0, z: 4.0, scale: 1.08, rotationY: 5.3, kind: 'olive' },
    { x: -4.0, z: -42.0, scale: 1.12, rotationY: 1.1, kind: 'olive' },
    { x: 14.0, z: 44.0, scale: 1.15, rotationY: 2.4, kind: 'olive' },
    { x: -16.0, z: 46.0, scale: 1.1, rotationY: 4.8, kind: 'olive' },
  ];

  // Deterministic outer-ring cypress windbreaks & olive orchards (r = 56..165m) so aerial/peak views look lush 360°!
  const rng = createSeededRng(188842);
  const targetOuter = 96;
  let added = 0;
  let attempts = 0;
  while (added < targetOuter && attempts < 1100) {
    attempts++;
    const angle = rng() * Math.PI * 2;
    // Keep narrow low-sun azimuth gap (-1.95..-1.55) open on the far north-west so the sun orb shines unimpeded
    if (angle > -1.95 && angle < -1.55) continue;
    const r = 56 + rng() * 108;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;

    // Avoid canal water and buildings
    if (getCanalDistance(x, z) < 5.5) continue;
    let tooClose = false;
    for (let i = 0; i < curated.length; i++) {
      const dx = x - curated[i].x;
      const dz = z - curated[i].z;
      if (dx * dx + dz * dz < 36) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const kind: 'cypress' | 'olive' = rng() < 0.60 ? 'cypress' : 'olive';
    curated.push({
      x,
      z,
      scale: kind === 'cypress' ? 1.1 + rng() * 0.68 : 1.0 + rng() * 0.48,
      rotationY: rng() * Math.PI * 2,
      kind,
    });
    added++;
  }

  return curated;
}

/** Winding Provençal dirt footpaths as polylines (matched in GLSL ground shader) */
export const PATH_POLYLINES: Array<Array<[number, number]>> = [
  // Main path: winds from Easel Overlook past Langlois Drawbridge to Cypress Windmill
  [
    [-6.0, 46.0],
    [-5.5, 34.5],
    [-8.2, 24.0],
    [-12.5, 16.5],
    [-16.5, 14.2],
    [-11.0, 4.5],
    [-11.0, -7.5],
    [-15.5, -17.0],
    [-20.0, -26.0],
    [-22.5, -31.0],
  ],
  // Branch curving past Spire Church to The Yellow Farmhouse Courtyard & Arles Village
  [
    [-11.0, 4.5],
    [-1.0, 1.5],
    [8.0, -1.8],
    [16.5, -6.5],
    [20.2, -9.0],
    [28.5, -20.0],
    [20.0, -28.0],
  ],
  // Sunset Path Through Poppies & Lavender (western leading line toward the horizon)
  [
    [-16.5, 14.2],
    [-25.5, 11.5],
    [-36.0, 7.2],
    [-48.0, 3.0],
    [-62.0, -2.0],
    [-78.0, -6.5],
  ],
  // Eastern Orchard Lane through olive grove & wheat fields
  [
    [20.2, -9.0],
    [32.0, -4.0],
    [45.0, 2.0],
    [62.0, 10.0],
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

/** Unsigned distance to the nearest winding dirt footpath centerline. */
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

/** Unsigned distance to the winding Provençal Arles Canal centerline. */
export function getCanalDistance(x: number, z: number): number {
  let minDist = Infinity;
  for (let i = 0; i < CANAL_POLYLINE.length - 1; i++) {
    const d = distToSegment2D(
      x,
      z,
      CANAL_POLYLINE[i][0],
      CANAL_POLYLINE[i][1],
      CANAL_POLYLINE[i + 1][0],
      CANAL_POLYLINE[i + 1][1],
    );
    if (d < minDist) minDist = d;
  }
  return minDist;
}

export const TREE_PLACEMENTS: TreePlacement[] = buildValleyTreePlacements();

/** Raw organic Provençal rolling hills before landmark pad leveling & canal carving */
function getRawHillHeight(x: number, z: number): number {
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

  // Continuous 360° Alpilles Mountain Ridge Skirt beyond playable zone (r > 96m)
  const dist = Math.hypot(x, z);
  if (dist > 92.0) {
    const angle = Math.atan2(z, x);
    const skirtBlend = smoothstep(92.0, 182.0, dist);
    const farPeak = smoothstep(130.0, 240.0, dist);
    const ridgeWave =
      0.7 +
      0.22 * Math.sin(angle * 3.0 - 0.7) +
      0.16 * Math.cos(angle * 5.0 + 1.2) +
      0.1 * Math.sin(angle * 9.0 + 0.4) +
      0.05 * Math.cos(angle * 15.0 - 0.8);
    const sunGapDist = Math.abs(Math.atan2(Math.sin(angle + 1.85), Math.cos(angle + 1.85)));
    const sunGapFactor = 0.28 + 0.72 * smoothstep(0.18, 0.75, sunGapDist);
    const mountainH = (skirtBlend * 16.0 + farPeak * 30.0) * ridgeWave * sunGapFactor;
    h += mountainH;
  }

  return h;
}

const CHURCH_PAD_HEIGHT = getRawHillHeight(LANDMARKS.church.x, LANDMARKS.church.z);
const FARMHOUSE_PAD_HEIGHT = getRawHillHeight(LANDMARKS.farmhouse.x, LANDMARKS.farmhouse.z);
const WINDMILL_PAD_HEIGHT = getRawHillHeight(LANDMARKS.windmill.x, LANDMARKS.windmill.z);
const EASEL_PAD_HEIGHT = getRawHillHeight(LANDMARKS.easel.x, LANDMARKS.easel.z);
const COTTAGE_PAD_HEIGHTS = VILLAGE_COTTAGES.map((c) => getRawHillHeight(c.x, c.z));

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

  // Smoothly flatten Arles Village cottage pads
  for (let i = 0; i < VILLAGE_COTTAGES.length; i++) {
    const c = VILLAGE_COTTAGES[i];
    const dc = Math.hypot(x - c.x, z - c.z);
    if (dc < 9.0) {
      const t = 1.0 - smoothstep(4.2, 9.0, dc);
      h = h + (COTTAGE_PAD_HEIGHTS[i] - h) * t;
    }
  }

  // Carve winding Arles Canal trough cleanly below CANAL_WATER_LEVEL
  const dCanal = getCanalDistance(x, z);
  if (dCanal < 8.5) {
    const bankT = 1.0 - smoothstep(2.8, 8.5, dCanal);
    const bedY = CANAL_WATER_LEVEL - 1.35;
    h = h + (bedY - h) * bankT;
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
 * never inside footpaths, canal water, buildings, easel overlook, or tree trunks.
 */
export function canPlantSunflower(x: number, z: number): boolean {
  const r = Math.hypot(x, z);
  if (r > WORLD_PLAYABLE_RADIUS + 42) return false;
  if (getCanalDistance(x, z) < 4.6) return false;
  if (getPathDistance(x, z) < 2.0) return false;
  if (isInsideExclusionZone(x, z, 0.35)) return false;
  return true;
}

/**
 * Returns true if a poppy / lavender wildflower can grow along path shoulders, canal banks, or western lavender hills.
 */
export function canPlantWildflower(x: number, z: number): boolean {
  if (getCanalDistance(x, z) < 4.0) return false;
  if (isInsideExclusionZone(x, z, 0.15)) return false;
  const pathDist = getPathDistance(x, z);
  const canalBank = getCanalDistance(x, z) < 7.2;
  const lavenderZone = x < -20 && z > -16 && z < 44 && Math.hypot(x, z) < 95;
  if (pathDist >= 1.35 && pathDist <= 4.8) return true;
  if (canalBank) return true;
  if (lavenderZone && pathDist > 1.5) return true;
  return false;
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

/** 7 Curated Arles & Auvers Points of Interest (guaranteed zero occlusion!) */
export function buildSunflowerPointsOfInterest(): SunflowerPointOfInterest[] {
  const h1 = getSunflowerHeight(0.0, 32.8);
  const h1T = getSunflowerHeight(2.6, 8.2);

  const h2 = getSunflowerHeight(-3.8, 35.6);
  const h2T = getSunflowerHeight(LANDMARKS.easel.x, LANDMARKS.easel.z);

  const h3 = getSunflowerHeight(14.0, -1.2);
  const h3T = getSunflowerHeight(LANDMARKS.farmhouse.x, LANDMARKS.farmhouse.z);

  const h4 = getSunflowerHeight(-11.0, -21.5);
  const h4T = getSunflowerHeight(LANDMARKS.windmill.x, LANDMARKS.windmill.z);

  const h5 = getSunflowerHeight(-24.5, 22.0);
  const h5T = getSunflowerHeight(LANDMARKS.bridge.x, LANDMARKS.bridge.z);

  const h6 = getSunflowerHeight(-22.0, 11.0);
  const h6T = getSunflowerHeight(-52.0, 0.5);

  const h7 = getSunflowerHeight(-36.0, 46.0);
  const h7T = getSunflowerHeight(8.0, 2.0);

  return [
    {
      id: 'spire-church-vista',
      index: 1,
      name: 'Nhà Thờ Tháp Nhọn & Biển Hoa Hướng Dương',
      shortName: 'Spire Church',
      subtitle: 'Blazing golden sky, low sun orb, impasto spire church & dense sunflowers',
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
      position: { x: -3.8, y: h2 + 1.95, z: 35.6 },
      target: { x: LANDMARKS.easel.x, y: h2T + 1.35, z: LANDMARKS.easel.z },
      fov: 50,
    },
    {
      id: 'yellow-farmhouse',
      index: 3,
      name: 'Nông Trại Vàng La Maison Jaune',
      shortName: 'Yellow Farmhouse',
      subtitle: 'La Maison Jaune, cobalt shutters, courtyard well & wooden cart',
      position: { x: 14.0, y: h3 + 2.65, z: -1.2 },
      target: { x: LANDMARKS.farmhouse.x - 0.5, y: h3T + 3.2, z: LANDMARKS.farmhouse.z },
      fov: 48,
    },
    {
      id: 'cypress-windmill',
      index: 4,
      name: 'Đồi Cây Bách & Cối Xay Gió Arles',
      shortName: 'Cypress Windmill',
      subtitle: "Moulin d'Arles & panoramic vista over the valley",
      position: { x: -11.0, y: h4 + 4.4, z: -21.5 },
      target: { x: LANDMARKS.windmill.x + 0.5, y: h4T + 5.2, z: LANDMARKS.windmill.z },
      fov: 52,
    },
    {
      id: 'langlois-bridge',
      index: 5,
      name: 'Cầu Kéo Langlois & Kênh Đào Arles',
      shortName: 'Langlois Bridge',
      subtitle: 'Le Pont de Langlois timber drawbridge over swirling turquoise canal',
      position: { x: -24.5, y: h5 + 3.2, z: 22.0 },
      target: { x: LANDMARKS.bridge.x, y: h5T + 2.4, z: LANDMARKS.bridge.z },
      fov: 50,
    },
    {
      id: 'sunset-poppies',
      index: 6,
      name: 'Cánh Đồng Oải Hương & Hoa Anh Túc',
      shortName: 'Lavender & Poppies',
      subtitle: 'Crimson poppies and Provençal lavender hills into the golden horizon',
      position: { x: -22.0, y: h6 + 2.4, z: 11.0 },
      target: { x: -52.0, y: h6T + 2.5, z: 0.5 },
      fov: 52,
    },
    {
      id: 'arles-valley-panorama',
      index: 7,
      name: 'Toàn Cảnh Thung Lũng Sơn Dầu Arles',
      shortName: 'Arles Panorama',
      subtitle: 'Elevated painterly vista over sunflower sea, canal, village & Alpilles',
      position: { x: -36.0, y: h7 + 18.5, z: 46.0 },
      target: { x: 8.0, y: h7T + 4.0, z: 2.0 },
      fov: 54,
    },
  ];
}
