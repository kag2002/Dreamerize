import type { ElevationBand, Vec3 } from '../domain/WorldRegistry';

/**
 * Cold Path discrete domain events ONLY.
 * INVARIANT: NEVER emit 60 FPS per-frame pose updates through this bus.
 */
export interface SpatialEventMap {
  ZONE_ENTERED: {
    readonly spaceSlug: string;
    readonly zoneId: string;
    readonly anchorId?: string;
    readonly canonicalPos: Vec3;
    readonly elevationBand: ElevationBand;
    readonly timestampMs: number;
  };
  ZONE_EXITED: {
    readonly spaceSlug: string;
    readonly zoneId: string;
    readonly dwellMs: number;
    readonly timestampMs: number;
  };
  STATION_COMPLETED: {
    readonly spaceSlug: string;
    readonly anchorId: string;
    readonly landmarkName: string;
    readonly timestampMs: number;
  };
  WORLD_STATE_CHANGED: {
    readonly spaceSlug: string;
    readonly mapVersion: string;
    readonly reason: 'space_switched' | 'weather_changed' | 'time_changed' | 'quality_changed';
    readonly timestampMs: number;
  };
}

export type SpatialEventType = keyof SpatialEventMap;
export type SpatialEventListener<K extends SpatialEventType> = (payload: SpatialEventMap[K]) => void;

export class SpatialEventBus {
  private readonly listeners = new Map<SpatialEventType, Set<SpatialEventListener<any>>>();

  public on<K extends SpatialEventType>(type: K, listener: SpatialEventListener<K>): () => void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener);
    return () => {
      set?.delete(listener);
    };
  }

  public emit<K extends SpatialEventType>(type: K, payload: SpatialEventMap[K]): void {
    const set = this.listeners.get(type);
    if (!set || set.size === 0) return;
    for (const listener of set) {
      listener(payload);
    }
  }

  public clear(): void {
    this.listeners.clear();
  }
}
