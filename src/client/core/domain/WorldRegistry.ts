/**
 * Pure Core Domain types & WorldRegistry.
 * INVARIANT: ZERO imports from Three.js, DOM, React, shaders, or UI.
 * Must run deterministically in headless Node / Vitest environments.
 */

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export type ElevationBand = 'submerged' | 'ground' | 'elevated_1' | 'elevated_2' | 'sky';

export interface SemanticAnchor {
  /** Stable semantic identifier that survives layout moves across map versions (e.g. 'vn:khue-van-cac'). */
  readonly anchorId: string;
  readonly label: string;
  readonly region?: string;
  /** Canonical logical coordinates (used for historical heatmap continuity). */
  readonly canonicalPos: Vec3;
  /** Physical render coordinates in the active mapVersion (defaults to canonicalPos when unchanged). */
  readonly renderPos?: Vec3;
  /** Radius (meters) within which a visitor is considered inside this station/anchor zone. */
  readonly radius: number;
  readonly elevationBand?: ElevationBand;
}

export interface SpatialZone {
  readonly zoneId: string;
  readonly label: string;
  readonly anchorId?: string;
  readonly center: Vec3;
  readonly radius: number;
  readonly minY?: number;
  readonly maxY?: number;
}

export interface WorldDefinition {
  readonly spaceSlug: string;
  readonly mapVersion: string;
  readonly originOffset?: Vec3;
  readonly yawOffsetRad?: number;
  readonly waterLevel?: number;
  readonly anchors: readonly SemanticAnchor[];
  readonly zones: readonly SpatialZone[];
}

export class WorldRegistry {
  private readonly worlds = new Map<string, WorldDefinition>();

  public registerWorld(def: WorldDefinition): void {
    this.worlds.set(def.spaceSlug, def);
  }

  public getWorld(spaceSlug: string): WorldDefinition | undefined {
    return this.worlds.get(spaceSlug);
  }

  public getAnchors(spaceSlug: string): readonly SemanticAnchor[] {
    return this.worlds.get(spaceSlug)?.anchors ?? [];
  }

  public getZones(spaceSlug: string): readonly SpatialZone[] {
    return this.worlds.get(spaceSlug)?.zones ?? [];
  }

  public getAnchorById(spaceSlug: string, anchorId: string): SemanticAnchor | undefined {
    return this.getAnchors(spaceSlug).find((a) => a.anchorId === anchorId);
  }

  public getMapVersion(spaceSlug: string): string {
    return this.worlds.get(spaceSlug)?.mapVersion ?? '1.0.0';
  }

  public listSpaceSlugs(): string[] {
    return Array.from(this.worlds.keys());
  }
}
