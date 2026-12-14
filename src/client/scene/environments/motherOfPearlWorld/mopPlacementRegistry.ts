import * as THREE from 'three';

export type PlacementGroup = 'building' | 'mountain' | 'tree' | 'prop' | 'path';

export interface CircleFootprint {
  kind: 'circle';
  id: string;
  group: PlacementGroup;
  x: number;
  z: number;
  radius: number;
}

export interface BoxFootprint {
  kind: 'box';
  id: string;
  group: PlacementGroup;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type SpatialFootprint = CircleFootprint | BoxFootprint;

export interface OverlapQueryOptions {
  padding?: number;
  ignoreGroups?: readonly PlacementGroup[];
  ignoreIds?: readonly string[];
}

export interface ClearSpotOptions extends OverlapQueryOptions {
  maxRadius?: number;
  radialStep?: number;
  angularSamples?: number;
  bounds?: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export interface OverlapPair {
  a: SpatialFootprint;
  b: SpatialFootprint;
}

function getFootprintBounds(fp: SpatialFootprint, pad = 0): [number, number, number, number] {
  if (fp.kind === 'circle') {
    const r = fp.radius + pad;
    return [fp.x - r, fp.x + r, fp.z - r, fp.z + r];
  }
  return [fp.minX - pad, fp.maxX + pad, fp.minZ - pad, fp.maxZ + pad];
}

function footprintsOverlap(a: SpatialFootprint, b: SpatialFootprint, padding = 0): boolean {
  if (a.kind === 'circle' && b.kind === 'circle') {
    const dx = a.x - b.x;
    const dz = a.z - b.z;
    const minDist = a.radius + b.radius + padding;
    return dx * dx + dz * dz < minDist * minDist;
  }

  if (a.kind === 'box' && b.kind === 'box') {
    return (
      a.minX - padding < b.maxX &&
      a.maxX + padding > b.minX &&
      a.minZ - padding < b.maxZ &&
      a.maxZ + padding > b.minZ
    );
  }

  const circle = a.kind === 'circle' ? a : (b as CircleFootprint);
  const box = a.kind === 'box' ? a : (b as BoxFootprint);
  const clampedX = Math.max(box.minX, Math.min(circle.x, box.maxX));
  const clampedZ = Math.max(box.minZ, Math.min(circle.z, box.maxZ));
  const dx = circle.x - clampedX;
  const dz = circle.z - clampedZ;
  const r = circle.radius + padding;
  return dx * dx + dz * dz < r * r;
}

/**
 * 2D spatial hash grid preventing building, hill, tree, prop, and path overlap.
 */
export class SpatialPlacementRegistry {
  private readonly cellSize: number;
  private readonly grid = new Map<string, SpatialFootprint[]>();
  private readonly entries: SpatialFootprint[] = [];
  private autoIdCounter = 0;

  constructor(cellSize = 8) {
    this.cellSize = Math.max(1, cellSize);
  }

  private nextId(prefix: string): string {
    this.autoIdCounter += 1;
    return `${prefix}_${this.autoIdCounter}`;
  }

  private cellKey(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  private insertFootprint(fp: SpatialFootprint): SpatialFootprint {
    this.entries.push(fp);
    const [minX, maxX, minZ, maxZ] = getFootprintBounds(fp, 0);
    const cMinX = Math.floor(minX / this.cellSize);
    const cMaxX = Math.floor(maxX / this.cellSize);
    const cMinZ = Math.floor(minZ / this.cellSize);
    const cMaxZ = Math.floor(maxZ / this.cellSize);

    for (let cx = cMinX; cx <= cMaxX; cx++) {
      for (let cz = cMinZ; cz <= cMaxZ; cz++) {
        const key = this.cellKey(cx, cz);
        let bucket = this.grid.get(key);
        if (!bucket) {
          bucket = [];
          this.grid.set(key, bucket);
        }
        bucket.push(fp);
      }
    }
    return fp;
  }

  private queryCandidates(fp: SpatialFootprint, padding = 0): Set<SpatialFootprint> {
    const [minX, maxX, minZ, maxZ] = getFootprintBounds(fp, padding);
    const cMinX = Math.floor(minX / this.cellSize);
    const cMaxX = Math.floor(maxX / this.cellSize);
    const cMinZ = Math.floor(minZ / this.cellSize);
    const cMaxZ = Math.floor(maxZ / this.cellSize);

    const candidates = new Set<SpatialFootprint>();
    for (let cx = cMinX; cx <= cMaxX; cx++) {
      for (let cz = cMinZ; cz <= cMaxZ; cz++) {
        const bucket = this.grid.get(this.cellKey(cx, cz));
        if (!bucket) continue;
        for (const item of bucket) {
          candidates.add(item);
        }
      }
    }
    return candidates;
  }

  registerCircle(
    x: number,
    z: number,
    radius: number,
    group: PlacementGroup,
    id?: string,
  ): CircleFootprint {
    const fp: CircleFootprint = {
      kind: 'circle',
      id: id ?? this.nextId(group),
      group,
      x,
      z,
      radius: Math.max(0.05, radius),
    };
    return this.insertFootprint(fp) as CircleFootprint;
  }

  registerBox(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    group: PlacementGroup,
    id?: string,
  ): BoxFootprint {
    const fp: BoxFootprint = {
      kind: 'box',
      id: id ?? this.nextId(group),
      group,
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
    };
    return this.insertFootprint(fp) as BoxFootprint;
  }

  registerObject3D(
    object: THREE.Object3D,
    group: PlacementGroup,
    id?: string,
    inset = 0,
  ): BoxFootprint {
    object.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(object);
    if (box.isEmpty()) {
      return this.registerBox(
        object.position.x - 0.25,
        object.position.x + 0.25,
        object.position.z - 0.25,
        object.position.z + 0.25,
        group,
        id,
      );
    }
    const minX = box.min.x + inset;
    const maxX = box.max.x - inset;
    const minZ = box.min.z + inset;
    const maxZ = box.max.z - inset;
    return this.registerBox(
      Math.min(minX, maxX),
      Math.max(minX, maxX),
      Math.min(minZ, maxZ),
      Math.max(minZ, maxZ),
      group,
      id,
    );
  }

  hasOverlap(
    xOrFootprint: number | SpatialFootprint,
    zOrOptions?: number | OverlapQueryOptions,
    radius?: number,
    options?: OverlapQueryOptions,
  ): boolean {
    let queryFp: SpatialFootprint;
    let opts: OverlapQueryOptions;

    if (typeof xOrFootprint === 'number') {
      queryFp = {
        kind: 'circle',
        id: '__query__',
        group: 'prop',
        x: xOrFootprint,
        z: typeof zOrOptions === 'number' ? zOrOptions : 0,
        radius: Math.max(0.01, radius ?? 0.5),
      };
      opts = options ?? {};
    } else {
      queryFp = xOrFootprint;
      opts = (typeof zOrOptions === 'object' ? zOrOptions : options) ?? {};
    }

    const padding = opts.padding ?? 0;
    const ignoreGroups = opts.ignoreGroups;
    const ignoreIds = opts.ignoreIds;

    const candidates = this.queryCandidates(queryFp, padding);
    for (const candidate of candidates) {
      if (candidate.id === queryFp.id) continue;
      if (ignoreGroups && ignoreGroups.includes(candidate.group)) continue;
      if (ignoreIds && ignoreIds.includes(candidate.id)) continue;
      if (footprintsOverlap(queryFp, candidate, padding)) {
        return true;
      }
    }
    return false;
  }

  tryReserveCircle(
    x: number,
    z: number,
    radius: number,
    group: PlacementGroup,
    id?: string,
    options?: OverlapQueryOptions,
  ): CircleFootprint | null {
    if (this.hasOverlap(x, z, radius, options)) {
      return null;
    }
    return this.registerCircle(x, z, radius, group, id);
  }

  findNearestClearSpot(
    originX: number,
    originZ: number,
    radius: number,
    options?: ClearSpotOptions,
  ): { x: number; z: number } | null {
    const maxRadius = options?.maxRadius ?? 18;
    const radialStep = options?.radialStep ?? Math.max(0.6, radius * 0.75);
    const angularSamples = options?.angularSamples ?? 16;
    const bounds = options?.bounds;

    const inBounds = (x: number, z: number): boolean => {
      if (!bounds) return true;
      return x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ;
    };

    if (inBounds(originX, originZ) && !this.hasOverlap(originX, originZ, radius, options)) {
      return { x: originX, z: originZ };
    }

    for (let dist = radialStep; dist <= maxRadius; dist += radialStep) {
      const steps = Math.max(8, Math.round(angularSamples * (1 + dist / 12)));
      for (let i = 0; i < steps; i++) {
        const angle = (i / steps) * Math.PI * 2;
        const cx = originX + Math.cos(angle) * dist;
        const cz = originZ + Math.sin(angle) * dist;
        if (!inBounds(cx, cz)) continue;
        if (!this.hasOverlap(cx, cz, radius, options)) {
          return { x: cx, z: cz };
        }
      }
    }

    return null;
  }

  getEntries(): readonly SpatialFootprint[] {
    return this.entries;
  }

  /**
   * Audits all registered footprints and returns any unexpected overlap pairs.
   */
  auditOverlaps(
    allowedGroupPairs: ReadonlyArray<readonly [PlacementGroup, PlacementGroup]> = [],
  ): OverlapPair[] {
    const isAllowed = (g1: PlacementGroup, g2: PlacementGroup): boolean =>
      allowedGroupPairs.some(
        ([a, b]) => (a === g1 && b === g2) || (a === g2 && b === g1),
      );

    const overlaps: OverlapPair[] = [];
    for (let i = 0; i < this.entries.length; i++) {
      const a = this.entries[i];
      for (let j = i + 1; j < this.entries.length; j++) {
        const b = this.entries[j];
        if (isAllowed(a.group, b.group)) continue;
        if (footprintsOverlap(a, b, 0)) {
          overlaps.push({ a, b });
        }
      }
    }
    return overlaps;
  }

  clear(): void {
    this.grid.clear();
    this.entries.length = 0;
    this.autoIdCounter = 0;
  }
}
