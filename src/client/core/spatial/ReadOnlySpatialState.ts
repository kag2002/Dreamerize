import type { ElevationBand, Vec3 } from '../domain/WorldRegistry';

/**
 * Hot Path (60 FPS) Read-Only Spatial State.
 * Presentation, VFX, Shaders, and UI Plugins read directly from this view with
 * ZERO per-frame allocations and ZERO EventBus traffic.
 * Mutating fields directly from consumers is forbidden by TypeScript's Readonly contract.
 */
export interface ReadOnlySpatialState {
  readonly spaceSlug: string;
  readonly mapVersion: string;
  readonly canonicalPos: Vec3;
  readonly renderPos: Vec3;
  readonly yaw: number;
  readonly pitch: number;
  readonly groundHeight: number;
  readonly elevationBand: ElevationBand;
  readonly activeZoneId: string | null;
  readonly nearestAnchorId: string | null;
  readonly elapsedTime: number;
}

interface MutableVec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Internal engine-owned store backing ReadOnlySpatialState.
 * Reuses pre-allocated coordinate buffers so 60 FPS updates incur zero GC pressure.
 */
export class SpatialStateStore {
  private _spaceSlug = '';
  private _mapVersion = '1.0.0';
  private readonly _canonicalPos: MutableVec3 = { x: 0, y: 0, z: 0 };
  private readonly _renderPos: MutableVec3 = { x: 0, y: 0, z: 0 };
  private _yaw = 0;
  private _pitch = 0;
  private _groundHeight = 0;
  private _elevationBand: ElevationBand = 'ground';
  private _activeZoneId: string | null = null;
  private _nearestAnchorId: string | null = null;
  private _elapsedTime = 0;

  /** Stable read-only view (single allocated facade, zero per-frame object creation). */
  public readonly readOnlyView: ReadOnlySpatialState;

  constructor() {
    const store = this;
    this.readOnlyView = {
      get spaceSlug() { return store._spaceSlug; },
      get mapVersion() { return store._mapVersion; },
      get canonicalPos() { return store._canonicalPos; },
      get renderPos() { return store._renderPos; },
      get yaw() { return store._yaw; },
      get pitch() { return store._pitch; },
      get groundHeight() { return store._groundHeight; },
      get elevationBand() { return store._elevationBand; },
      get activeZoneId() { return store._activeZoneId; },
      get nearestAnchorId() { return store._nearestAnchorId; },
      get elapsedTime() { return store._elapsedTime; },
    };
  }

  public setWorldContext(spaceSlug: string, mapVersion: string): void {
    this._spaceSlug = spaceSlug;
    this._mapVersion = mapVersion;
  }

  /** Zero-allocation 60 FPS hot-path update called strictly by the core spatial controller. */
  public updatePose(
    renderX: number,
    renderY: number,
    renderZ: number,
    canonicalX: number,
    canonicalY: number,
    canonicalZ: number,
    yaw: number,
    pitch: number,
    groundHeight: number,
    elevationBand: ElevationBand,
    activeZoneId: string | null,
    nearestAnchorId: string | null,
    elapsedTime: number,
  ): void {
    this._renderPos.x = renderX;
    this._renderPos.y = renderY;
    this._renderPos.z = renderZ;
    this._canonicalPos.x = canonicalX;
    this._canonicalPos.y = canonicalY;
    this._canonicalPos.z = canonicalZ;
    this._yaw = yaw;
    this._pitch = pitch;
    this._groundHeight = groundHeight;
    this._elevationBand = elevationBand;
    this._activeZoneId = activeZoneId;
    this._nearestAnchorId = nearestAnchorId;
    this._elapsedTime = elapsedTime;
  }
}
