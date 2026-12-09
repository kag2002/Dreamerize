import type { ElevationBand, Vec3 } from '../domain/WorldRegistry';
import type { SpatialAdapter } from './SpatialAdapter';

/**
 * Strict Legacy Heatmap Payload — 100% backward-compatible with `spatialPingSchema`
 * (`POST /api/moat/spatial-ping`). NEVER add extra keys to this object!
 */
export interface LegacySpatialPingPayload {
  readonly spaceSlug: string;
  readonly position: [number, number, number];
  readonly dwellSec: number;
}

/**
 * Opt-in V2 Extended Spatial Telemetry payload (isolated behind feature flag).
 * Disabled by default (`enableExtendedSpatialFields = false`) until backend supports it.
 */
export interface ExtendedSpatialTelemetryPayload extends LegacySpatialPingPayload {
  readonly mapVersion: string;
  readonly elevationBand: ElevationBand;
  readonly anchorId: string | null;
  readonly localOffset: { readonly dx: number; readonly dz: number } | null;
}

export interface TelemetryBridgeSinks {
  readonly sendLegacySpatialPing: (payload: LegacySpatialPingPayload) => void | Promise<void>;
  readonly sendExtendedSpatialPing?: (payload: ExtendedSpatialTelemetryPayload) => void | Promise<void>;
}

export interface TelemetryBridgeOptions {
  /** Sampling throttle interval in ms — preserves original 45s heatmap cadence by default. */
  readonly pingIntervalMs?: number;
  /** Default dwellSec reported per ping — preserves original 45s value by default. */
  readonly defaultDwellSec?: number;
  /** Feature flag for V2 extended spatial telemetry (strictly FALSE by default). */
  readonly enableExtendedSpatialFields?: boolean;
}

export const DEFAULT_HEATMAP_PING_INTERVAL_MS = 45_000;
export const DEFAULT_HEATMAP_DWELL_SEC = 45;

/**
 * TelemetryBridge guarantees:
 * 1. Legacy Heatmap Payload is emitted byte-for-byte identically (`{ spaceSlug, position, dwellSec }`).
 * 2. Render-space positions are normalized back into Canonical Space via `SpatialAdapter`.
 * 3. Sampling is throttled to the legacy 45s cadence (Cold Path).
 * 4. V2 extended fields (`mapVersion`, `anchorId`, `localOffset`, `elevationBand`) are strictly opt-in.
 */
export class TelemetryBridge {
  private readonly sinks: TelemetryBridgeSinks;
  private readonly pingIntervalMs: number;
  private readonly defaultDwellSec: number;
  private readonly enableExtendedSpatialFields: boolean;
  private lastPingAtMs = -Infinity;

  constructor(sinks: TelemetryBridgeSinks, options?: TelemetryBridgeOptions) {
    this.sinks = sinks;
    this.pingIntervalMs = options?.pingIntervalMs ?? DEFAULT_HEATMAP_PING_INTERVAL_MS;
    this.defaultDwellSec = options?.defaultDwellSec ?? DEFAULT_HEATMAP_DWELL_SEC;
    this.enableExtendedSpatialFields = options?.enableExtendedSpatialFields ?? false;
  }

  public resetThrottle(): void {
    this.lastPingAtMs = -Infinity;
  }

  /**
   * Emits a throttled spatial heatmap ping if `nowMs - lastPingAtMs >= pingIntervalMs`.
   * Returns the exact LegacySpatialPingPayload emitted (or `null` if throttled).
   */
  public recordSampleIfDue(params: {
    spaceSlug: string;
    mapVersion: string;
    renderPos: Vec3;
    groundHeight: number;
    adapter: SpatialAdapter;
    nowMs: number;
    dwellSec?: number;
  }): LegacySpatialPingPayload | null {
    if (params.nowMs - this.lastPingAtMs < this.pingIntervalMs) {
      return null;
    }
    this.lastPingAtMs = params.nowMs;

    const canonicalTuple = params.adapter.renderToCanonicalTuple(params.renderPos);
    const dwellSec = params.dwellSec ?? this.defaultDwellSec;

    // 1. Strict Legacy Payload (ONLY the 3 canonical fields accepted by backend Zod schema)
    const legacyPayload: LegacySpatialPingPayload = {
      spaceSlug: params.spaceSlug,
      position: canonicalTuple,
      dwellSec,
    };
    void this.sinks.sendLegacySpatialPing(legacyPayload);

    // 2. Opt-in Extended Telemetry Adapter (strictly gated behind feature flag)
    if (this.enableExtendedSpatialFields && this.sinks.sendExtendedSpatialPing) {
      const canonicalVec: Vec3 = {
        x: canonicalTuple[0],
        y: canonicalTuple[1],
        z: canonicalTuple[2],
      };
      const elevationBand = params.adapter.classifyElevationBand(canonicalVec.y, params.groundHeight);
      const rel = params.adapter.getRelativeToNearestAnchor(canonicalVec);

      const extendedPayload: ExtendedSpatialTelemetryPayload = {
        ...legacyPayload,
        mapVersion: params.mapVersion,
        elevationBand,
        anchorId: rel?.anchorId ?? null,
        localOffset: rel ? { dx: rel.dx, dz: rel.dz } : null,
      };
      void this.sinks.sendExtendedSpatialPing(extendedPayload);
    }

    return legacyPayload;
  }
}
