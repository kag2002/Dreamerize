export { WorldRegistry } from './domain/WorldRegistry';
export type {
  Vec3,
  ElevationBand,
  SemanticAnchor,
  SpatialZone,
  WorldDefinition,
} from './domain/WorldRegistry';

export { SpatialAdapter } from './spatial/SpatialAdapter';
export type {
  AnchorRelativeOffset,
  Projected2D,
  SpatialAdapterOptions,
} from './spatial/SpatialAdapter';

export { SpatialStateStore } from './spatial/ReadOnlySpatialState';
export type { ReadOnlySpatialState } from './spatial/ReadOnlySpatialState';

export { SpatialEventBus } from './spatial/SpatialEventBus';
export type {
  SpatialEventMap,
  SpatialEventType,
  SpatialEventListener,
} from './spatial/SpatialEventBus';

export {
  TelemetryBridge,
  DEFAULT_HEATMAP_PING_INTERVAL_MS,
  DEFAULT_HEATMAP_DWELL_SEC,
} from './spatial/TelemetryBridge';
export type {
  LegacySpatialPingPayload,
  ExtendedSpatialTelemetryPayload,
  TelemetryBridgeSinks,
  TelemetryBridgeOptions,
} from './spatial/TelemetryBridge';
