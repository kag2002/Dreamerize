import * as THREE from 'three';

export type PlacementCategory = 'building' | 'mountain' | 'tree' | 'prop' | 'path';

export interface CircleFootprint {
  kind: 'circle';
  x: number;
  z: number;
  radius: number;
  category: PlacementCategory;
  label?: string;
}

export interface BoxFootprint {
  kind: 'box';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  category: PlacementCategory;
  label?: string;
}

export type SpatialFootprint = CircleFootprint | BoxFootprint;

/**
 * Spatial anti-overlap registry preventing procedural entities from clipping into each other:
 * - Trees clipping into buildings or mountains
 * - Mountains/karsts clipping into buildings/landmarks
 * - Trees clipping into other trees (enforces minimum trunk/canopy spacing)
 *
 * Uses a 2D spatial hash grid for fast O(1) average-case queries across large maps.
 */
export class SpatialPlacementRegistry {
  private readonly cellSize: number;
  private readonly cells = new Map<string, SpatialFootprint[]>();
  private readonly allFootprints: SpatialFootprint[] = [];

  constructor(cellSize = 24) {
    this.cellSize = Math.max(4, cellSize);
  }

  private cellKey(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  private insertFootprint(fp: SpatialFootprint, minX: number, maxX: number, minZ: number, maxZ: number): void {
    this.allFootprints.push(fp);
    const cx0 = Math.floor(minX / this.cellSize);
    const cx1 = Math.floor(maxX / this.cellSize);
    const cz0 = Math.floor(minZ / this.cellSize);
    const cz1 = Math.floor(maxZ / this.cellSize);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const key = this.cellKey(cx, cz);
        let bucket = this.cells.get(key);
        if (!bucket) {
          bucket = [];
          this.cells.set(key, bucket);
        }
        bucket.push(fp);
      }
    }
  }

  registerCircle(
    x: number,
    z: number,
    radius: number,
    category: PlacementCategory,
    label?: string
  ): void {
    const r = Math.max(0.1, radius);
    const fp: CircleFootprint = { kind: 'circle', x, z, radius: r, category, label };
    this.insertFootprint(fp, x - r, x + r, z - r, z + r);
  }

  registerBox(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    category: PlacementCategory,
    padding = 0,
    label?: string
  ): void {
    const p = Math.max(0, padding);
    const fp: BoxFootprint = {
      kind: 'box',
      minX: Math.min(minX, maxX) - p,
      maxX: Math.max(minX, maxX) + p,
      minZ: Math.min(minZ, maxZ) - p,
      maxZ: Math.max(minZ, maxZ) + p,
      category,
      label,
    };
    this.insertFootprint(fp, fp.minX, fp.maxX, fp.minZ, fp.maxZ);
  }

  /**
   * Computes the real world-space 2D bounding box of a Three.js Object3D
   * and registers it as a collision footprint.
   */
  registerObject3D(
    obj: THREE.Object3D,
    category: PlacementCategory,
    padding = 1.2,
    label?: string
  ): void {
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    if (box.isEmpty()) return;
    this.registerBox(box.min.x, box.max.x, box.min.z, box.max.z, category, padding, label ?? obj.name);
  }

  /**
   * Returns true if a circle at (x, z) with given radius overlaps any registered footprint
   * whose category is in `blockedCategories`.
   */
  hasOverlap(
    x: number,
    z: number,
    radius: number,
    blockedCategories: readonly PlacementCategory[],
    extraPadding = 0
  ): boolean {
    const r = Math.max(0.05, radius) + Math.max(0, extraPadding);
    const cx0 = Math.floor((x - r) / this.cellSize);
    const cx1 = Math.floor((x + r) / this.cellSize);
    const cz0 = Math.floor((z - r) / this.cellSize);
    const cz1 = Math.floor((z + r) / this.cellSize);

    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const bucket = this.cells.get(this.cellKey(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const fp = bucket[i];
          if (!blockedCategories.includes(fp.category)) continue;
          if (fp.kind === 'circle') {
            const sumR = r + fp.radius;
            const dx = x - fp.x;
            const dz = z - fp.z;
            if (dx * dx + dz * dz < sumR * sumR) {
              return true;
            }
          } else {
            // Circle vs AABB intersection
            const closestX = Math.max(fp.minX, Math.min(x, fp.maxX));
            const closestZ = Math.max(fp.minZ, Math.min(z, fp.maxZ));
            const dx = x - closestX;
            const dz = z - closestZ;
            if (dx * dx + dz * dz < r * r) {
              return true;
            }
          }
        }
      }
    }
    return false;
  }

  /**
   * Atomically checks for overlap against `blockedCategories` and, if clear,
   * registers the new circle under `category` so future placements cannot overlap it.
   */
  tryReserveCircle(
    x: number,
    z: number,
    radius: number,
    category: PlacementCategory,
    blockedCategories: readonly PlacementCategory[],
    extraPadding = 0,
    label?: string
  ): boolean {
    if (this.hasOverlap(x, z, radius, blockedCategories, extraPadding)) {
      return false;
    }
    this.registerCircle(x, z, radius, category, label);
    return true;
  }

  /**
   * Deterministic spiral search to find the nearest non-overlapping spot for a circle.
   * Returns `{ x, z }` if a clear spot is found within `maxSearchRadius`, otherwise `null`.
   */
  findNearestClearSpot(
    x: number,
    z: number,
    radius: number,
    blockedCategories: readonly PlacementCategory[],
    maxSearchRadius = 18,
    extraPadding = 0
  ): { x: number; z: number } | null {
    if (!this.hasOverlap(x, z, radius, blockedCategories, extraPadding)) {
      return { x, z };
    }
    const radialStep = Math.max(1.5, radius * 0.75);
    const angleSteps = 12;
    for (let dist = radialStep; dist <= maxSearchRadius; dist += radialStep) {
      for (let a = 0; a < angleSteps; a++) {
        const theta = (a / angleSteps) * Math.PI * 2;
        const cx = x + Math.cos(theta) * dist;
        const cz = z + Math.sin(theta) * dist;
        if (!this.hasOverlap(cx, cz, radius, blockedCategories, extraPadding)) {
          return { x: cx, z: cz };
        }
      }
    }
    return null;
  }

  get count(): number {
    return this.allFootprints.length;
  }

  clear(): void {
    this.cells.clear();
    this.allFootprints.length = 0;
  }
}
