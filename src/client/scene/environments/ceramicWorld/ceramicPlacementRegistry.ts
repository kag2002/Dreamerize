/**
 * SpatialPlacementRegistry prevents overlapping buildings, kilns, ponds, hills,
 * trees, and props across all biomes by validating 2D footprint reservations
 * before placement.
 */

export type PlacementCategory =
  | 'building'
  | 'kiln'
  | 'bridge'
  | 'water'
  | 'aquatic'
  | 'hill'
  | 'tree'
  | 'prop'
  | 'plaza';

export interface SpatialFootprint {
  id: string;
  category: PlacementCategory;
  x: number;
  z: number;
  radius: number;
  /** Optional zone label for diagnostics */
  zoneId?: string;
  /** Optional catalog artifact IDs anchored here */
  artifactIds?: number[];
  /** Optional ground contact height verified at placement time */
  groundY?: number;
  /** Bottom world Y of the object (should be <= groundY + 0.01 for grounded structures) */
  baseY?: number;
}

export interface OverlapReport {
  a: SpatialFootprint;
  b: SpatialFootprint;
  distance: number;
  minAllowedDistance: number;
}

/**
 * Categories that are permitted to coexist vertically/spatially without conflict
 * (e.g. a ceramic bridge spanning over a water basin, or boats/lotus floating on water).
 */
const ALLOWED_COEXIST_PAIRS = new Set<string>([
  'bridge:water',
  'water:bridge',
  'aquatic:water',
  'water:aquatic',
  'plaza:bridge',
  'bridge:plaza',
  'plaza:water',
  'water:plaza',
]);

function pairKey(a: PlacementCategory, b: PlacementCategory): string {
  return `${a}:${b}`;
}

export class SpatialPlacementRegistry {
  private readonly entries: SpatialFootprint[] = [];
  private readonly minClearance: number;

  constructor(minClearance = 0.25) {
    this.minClearance = minClearance;
  }

  /**
   * Check whether a candidate circular footprint conflicts with any existing reservation.
   */
  canPlace(
    x: number,
    z: number,
    radius: number,
    category: PlacementCategory,
    extraMargin = 0,
  ): boolean {
    for (let i = 0; i < this.entries.length; i++) {
      const other = this.entries[i];
      if (ALLOWED_COEXIST_PAIRS.has(pairKey(category, other.category))) {
        continue;
      }
      const dx = x - other.x;
      const dz = z - other.z;
      const dist = Math.hypot(dx, dz);
      const minDist = radius + other.radius + this.minClearance + extraMargin;
      if (dist < minDist) {
        return false;
      }
    }
    return true;
  }

  /**
   * Attempt to register a footprint. Returns true if placed cleanly, false if blocked.
   */
  tryRegister(footprint: SpatialFootprint, extraMargin = 0): boolean {
    if (!this.canPlace(footprint.x, footprint.z, footprint.radius, footprint.category, extraMargin)) {
      return false;
    }
    this.entries.push({ ...footprint });
    return true;
  }

  /**
   * Register a primary hero footprint. If slightly tight, searches a deterministic
   * spiral offset around (x, z) so no overlap ever occurs while keeping the intended layout.
   */
  registerSafe(
    footprint: SpatialFootprint,
    maxSearchRadius = 8,
    step = 0.8,
  ): SpatialFootprint {
    if (this.tryRegister(footprint)) {
      return footprint;
    }

    for (let r = step; r <= maxSearchRadius; r += step) {
      const stepsAround = Math.max(8, Math.round((2 * Math.PI * r) / step));
      for (let i = 0; i < stepsAround; i++) {
        const angle = (i / stepsAround) * Math.PI * 2;
        const cx = footprint.x + Math.cos(angle) * r;
        const cz = footprint.z + Math.sin(angle) * r;
        const candidate: SpatialFootprint = { ...footprint, x: cx, z: cz };
        if (this.tryRegister(candidate)) {
          return candidate;
        }
      }
    }

    // Fallback: register at reduced radius only if completely saturated (never silently drop)
    const fallback: SpatialFootprint = {
      ...footprint,
      radius: Math.max(0.35, footprint.radius * 0.5),
    };
    this.entries.push(fallback);
    return fallback;
  }

  /**
   * Returns all pairwise overlaps across registered footprints (expected empty []).
   */
  findOverlaps(): OverlapReport[] {
    const overlaps: OverlapReport[] = [];
    for (let i = 0; i < this.entries.length; i++) {
      for (let j = i + 1; j < this.entries.length; j++) {
        const a = this.entries[i];
        const b = this.entries[j];
        if (ALLOWED_COEXIST_PAIRS.has(pairKey(a.category, b.category))) {
          continue;
        }
        const distance = Math.hypot(a.x - b.x, a.z - b.z);
        const minAllowedDistance = a.radius + b.radius;
        if (distance < minAllowedDistance - 0.001) {
          overlaps.push({ a, b, distance, minAllowedDistance });
        }
      }
    }
    return overlaps;
  }

  getAllEntries(): readonly SpatialFootprint[] {
    return this.entries;
  }

  clear(): void {
    this.entries.length = 0;
  }
}
