import type { ElevationBand, SemanticAnchor, SpatialZone, Vec3, WorldDefinition } from '../domain/WorldRegistry';

export interface AnchorRelativeOffset {
  readonly anchorId: string;
  readonly dx: number;
  readonly dz: number;
  readonly dy: number;
  readonly distance2D: number;
}

export interface Projected2D {
  readonly x: number;
  readonly z: number;
}

export interface SpatialAdapterOptions {
  readonly originOffset?: Vec3;
  readonly yawOffsetRad?: number;
  readonly waterLevel?: number;
}

const ZERO_VEC: Vec3 = Object.freeze({ x: 0, y: 0, z: 0 });
const MAX_CANONICAL_COORD = 5000;

function clampCoord(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(-MAX_CANONICAL_COORD, Math.min(MAX_CANONICAL_COORD, v));
}

/**
 * SpatialAdapter decouples Canonical Space (logical heatmap/analytics truth)
 * from Render Space (visual terrain, multi-level bridges, versioned layout shifts).
 * Pure math — ZERO Three.js / DOM dependencies.
 */
export class SpatialAdapter {
  private readonly originOffset: Vec3;
  private readonly yawRad: number;
  private readonly cosYaw: number;
  private readonly sinYaw: number;
  private readonly cosNegYaw: number;
  private readonly sinNegYaw: number;
  private readonly waterLevel: number;
  private readonly anchors: readonly SemanticAnchor[];
  private readonly zones: readonly SpatialZone[];

  constructor(world?: WorldDefinition, options?: SpatialAdapterOptions) {
    this.originOffset = options?.originOffset ?? world?.originOffset ?? ZERO_VEC;
    this.yawRad = options?.yawOffsetRad ?? world?.yawOffsetRad ?? 0;
    this.cosYaw = Math.cos(this.yawRad);
    this.sinYaw = Math.sin(this.yawRad);
    this.cosNegYaw = Math.cos(-this.yawRad);
    this.sinNegYaw = Math.sin(-this.yawRad);
    this.waterLevel = options?.waterLevel ?? world?.waterLevel ?? 0;
    this.anchors = world?.anchors ?? [];
    this.zones = world?.zones ?? [];
  }

  /** Converts Canonical logical coordinates into Render Space coordinates. */
  public canonicalToRender(pos: Vec3): Vec3 {
    const x = pos.x * this.cosYaw - pos.z * this.sinYaw + this.originOffset.x;
    const y = pos.y + this.originOffset.y;
    const z = pos.x * this.sinYaw + pos.z * this.cosYaw + this.originOffset.z;
    return { x, y, z };
  }

  /** Converts Render Space coordinates back into Canonical logical coordinates (exact inverse). */
  public renderToCanonical(pos: Vec3): Vec3 {
    const dx = pos.x - this.originOffset.x;
    const dy = pos.y - this.originOffset.y;
    const dz = pos.z - this.originOffset.z;
    return {
      x: dx * this.cosNegYaw - dz * this.sinNegYaw,
      y: dy,
      z: dx * this.sinNegYaw + dz * this.cosNegYaw,
    };
  }

  /** Converts Render Space coordinates into a clamped legacy 3-tuple `[x, y, z]`. */
  public renderToCanonicalTuple(pos: Vec3): [number, number, number] {
    const c = this.renderToCanonical(pos);
    return [clampCoord(c.x), clampCoord(c.y), clampCoord(c.z)];
  }

  /** Safe 2D projection for legacy 2D heatmap renderers. */
  public projectTo2D(canonicalPos: Vec3): Projected2D {
    return { x: canonicalPos.x, z: canonicalPos.z };
  }

  /**
   * Classifies 3D verticality into discrete elevation bands so multi-level structures
   * (e.g. Golden Bridge at +24m above gorge floor) never pollute ground-level analytics.
   */
  public classifyElevationBand(y: number, groundY = this.waterLevel): ElevationBand {
    if (y < this.waterLevel - 0.25) return 'submerged';
    const aboveGround = y - groundY;
    if (aboveGround < 4.5) return 'ground';
    if (aboveGround < 14.0) return 'elevated_1';
    if (aboveGround < 35.0) return 'elevated_2';
    return 'sky';
  }

  /**
   * Computes offset relative to the nearest registered SemanticAnchor so station
   * attraction can be compared across map versions even if an anchor is physically relocated.
   */
  public getRelativeToNearestAnchor(canonicalPos: Vec3): AnchorRelativeOffset | null {
    if (this.anchors.length === 0) return null;
    let best: SemanticAnchor | null = null;
    let bestDistSq = Infinity;

    for (let i = 0; i < this.anchors.length; i++) {
      const a = this.anchors[i];
      const dx = canonicalPos.x - a.canonicalPos.x;
      const dz = canonicalPos.z - a.canonicalPos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = a;
      }
    }

    if (!best) return null;
    return {
      anchorId: best.anchorId,
      dx: canonicalPos.x - best.canonicalPos.x,
      dy: canonicalPos.y - best.canonicalPos.y,
      dz: canonicalPos.z - best.canonicalPos.z,
      distance2D: Math.sqrt(bestDistSq),
    };
  }

  /** Returns the first SpatialZone containing `canonicalPos` (honoring optional Y bounds). */
  public findContainingZone(canonicalPos: Vec3): SpatialZone | null {
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      const dx = canonicalPos.x - z.center.x;
      const dz = canonicalPos.z - z.center.z;
      if (dx * dx + dz * dz > z.radius * z.radius) continue;
      if (typeof z.minY === 'number' && canonicalPos.y < z.minY) continue;
      if (typeof z.maxY === 'number' && canonicalPos.y > z.maxY) continue;
      return z;
    }
    return null;
  }
}
