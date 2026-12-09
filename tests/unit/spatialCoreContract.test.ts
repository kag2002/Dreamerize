import { describe, it, expect, vi } from 'vitest';
import {
  WorldRegistry,
  SpatialAdapter,
  SpatialStateStore,
  SpatialEventBus,
  TelemetryBridge,
  type LegacySpatialPingPayload,
  type ExtendedSpatialTelemetryPayload,
} from '../../src/client/core';
import { spatialPingSchema } from '../../src/shared/schemas/moatSchema';

describe('Stage 3 Core Domain & Spatial-Telemetry Contract', () => {
  const createVietnamRegistry = () => {
    const registry = new WorldRegistry();
    registry.registerWorld({
      spaceSlug: 'vietnam-heritage',
      mapVersion: '2.0.0',
      originOffset: { x: 10, y: 0, z: -20 },
      yawOffsetRad: Math.PI / 8,
      waterLevel: 0,
      anchors: [
        {
          anchorId: 'vn:khue-van-cac',
          label: 'Khuê Văn Các',
          region: 'north',
          canonicalPos: { x: 0, y: 1.45, z: 0 },
          radius: 26,
          elevationBand: 'ground',
        },
        {
          anchorId: 'vn:cau-vang',
          label: 'Cầu Vàng',
          region: 'central',
          canonicalPos: { x: 0, y: 24.6, z: -160 },
          radius: 45,
          elevationBand: 'elevated_2',
        },
      ],
      zones: [
        {
          zoneId: 'zone:khue-van-cac',
          label: 'Khuê Văn Các Courtyard',
          anchorId: 'vn:khue-van-cac',
          center: { x: 0, y: 1.45, z: 0 },
          radius: 26,
          minY: -2,
          maxY: 12,
        },
      ],
    });
    return registry;
  };

  it('SpatialAdapter preserves exact canonical <-> render round-trip, 2D projection, elevation bands & anchor offsets', () => {
    const registry = createVietnamRegistry();
    const adapter = new SpatialAdapter(registry.getWorld('vietnam-heritage'));

    const canonical = { x: -185.25, y: 24.6, z: -160.5 };
    const rendered = adapter.canonicalToRender(canonical);
    const restored = adapter.renderToCanonical(rendered);

    expect(Math.abs(restored.x - canonical.x)).toBeLessThan(1e-9);
    expect(Math.abs(restored.y - canonical.y)).toBeLessThan(1e-9);
    expect(Math.abs(restored.z - canonical.z)).toBeLessThan(1e-9);

    expect(adapter.projectTo2D(canonical)).toEqual({ x: -185.25, z: -160.5 });

    // Elevation band classification (3D verticality vs 2D heatmap)
    expect(adapter.classifyElevationBand(-1.2, 0)).toBe('submerged');
    expect(adapter.classifyElevationBand(3.2, 1.45)).toBe('ground');
    expect(adapter.classifyElevationBand(10.0, 1.45)).toBe('elevated_1');
    expect(adapter.classifyElevationBand(24.6, 2.2)).toBe('elevated_2');
    expect(adapter.classifyElevationBand(60.0, 2.2)).toBe('sky');

    // Relative offset to nearest SemanticAnchor
    const rel = adapter.getRelativeToNearestAnchor({ x: 3, y: 2.0, z: -4 });
    expect(rel).toEqual({
      anchorId: 'vn:khue-van-cac',
      dx: 3,
      dy: 0.55,
      dz: -4,
      distance2D: 5,
    });

    // Zone containment respects both XZ radius and Y bounds
    expect(adapter.findContainingZone({ x: 5, y: 3, z: 5 })?.zoneId).toBe('zone:khue-van-cac');
    expect(adapter.findContainingZone({ x: 5, y: 25, z: 5 })).toBeNull();
  });

  it('SpatialStateStore exposes a zero-allocation ReadOnlySpatialState view on Hot Path', () => {
    const store = new SpatialStateStore();
    store.setWorldContext('vietnam-heritage', '2.0.0');
    const viewRef = store.readOnlyView;
    const posRef = viewRef.canonicalPos;

    store.updatePose(10, 2, 30, 1, 2, 3, 0.5, -0.1, 1.45, 'ground', 'zone:khue-van-cac', 'vn:khue-van-cac', 1.25);

    // Same object references (zero per-frame allocations)
    expect(store.readOnlyView).toBe(viewRef);
    expect(store.readOnlyView.canonicalPos).toBe(posRef);
    expect(viewRef.canonicalPos).toEqual({ x: 1, y: 2, z: 3 });
    expect(viewRef.renderPos).toEqual({ x: 10, y: 2, z: 30 });
    expect(viewRef.elevationBand).toBe('ground');
    expect(viewRef.activeZoneId).toBe('zone:khue-van-cac');
  });

  it('SpatialEventBus delivers discrete Cold Path events and cleans up listeners', () => {
    const bus = new SpatialEventBus();
    const entered = vi.fn();
    const unsub = bus.on('ZONE_ENTERED', entered);

    bus.emit('ZONE_ENTERED', {
      spaceSlug: 'vietnam-heritage',
      zoneId: 'zone:khue-van-cac',
      anchorId: 'vn:khue-van-cac',
      canonicalPos: { x: 0, y: 1.45, z: 0 },
      elevationBand: 'ground',
      timestampMs: 1000,
    });
    expect(entered).toHaveBeenCalledTimes(1);

    unsub();
    bus.emit('ZONE_ENTERED', {
      spaceSlug: 'vietnam-heritage',
      zoneId: 'zone:khue-van-cac',
      canonicalPos: { x: 0, y: 1.45, z: 0 },
      elevationBand: 'ground',
      timestampMs: 2000,
    });
    expect(entered).toHaveBeenCalledTimes(1);
  });

  it('TelemetryBridge preserves 100% Legacy Payload by default and gates Extended V2 behind feature flag', () => {
    const registry = createVietnamRegistry();
    const adapter = new SpatialAdapter(registry.getWorld('vietnam-heritage'));
    const legacyPayloads: LegacySpatialPingPayload[] = [];
    const extendedPayloads: ExtendedSpatialTelemetryPayload[] = [];

    // 1. Default mode: enableExtendedSpatialFields = false
    const bridgeLegacyOnly = new TelemetryBridge({
      sendLegacySpatialPing: (p) => { legacyPayloads.push(p); },
      sendExtendedSpatialPing: (p) => { extendedPayloads.push(p); },
    });

    const renderPos = adapter.canonicalToRender({ x: 0, y: 3.2, z: 0 });
    const first = bridgeLegacyOnly.recordSampleIfDue({
      spaceSlug: 'vietnam-heritage',
      mapVersion: '2.0.0',
      renderPos,
      groundHeight: 1.45,
      adapter,
      nowMs: 45_000,
    });

    // Throttled within 45s window
    const throttled = bridgeLegacyOnly.recordSampleIfDue({
      spaceSlug: 'vietnam-heritage',
      mapVersion: '2.0.0',
      renderPos,
      groundHeight: 1.45,
      adapter,
      nowMs: 60_000,
    });

    expect(throttled).toBeNull();
    expect(first).not.toBeNull();
    expect(legacyPayloads).toHaveLength(1);
    expect(extendedPayloads).toHaveLength(0); // Strictly OFF by default!

    // Byte-for-byte Legacy Zod schema verification (exact 3 keys only)
    const parsed = spatialPingSchema.safeParse(legacyPayloads[0]);
    expect(parsed.success).toBe(true);
    expect(Object.keys(legacyPayloads[0]).sort()).toEqual(['dwellSec', 'position', 'spaceSlug']);
    expect(legacyPayloads[0].position[0]).toBeCloseTo(0, 6);
    expect(legacyPayloads[0].position[1]).toBeCloseTo(3.2, 6);
    expect(legacyPayloads[0].position[2]).toBeCloseTo(0, 6);

    // 2. Opt-in V2 mode: enableExtendedSpatialFields = true
    const bridgeV2 = new TelemetryBridge(
      {
        sendLegacySpatialPing: (p) => { legacyPayloads.push(p); },
        sendExtendedSpatialPing: (p) => { extendedPayloads.push(p); },
      },
      { enableExtendedSpatialFields: true },
    );

    const bridgeRenderPos = adapter.canonicalToRender({ x: 2, y: 24.6, z: -158 });
    bridgeV2.recordSampleIfDue({
      spaceSlug: 'vietnam-heritage',
      mapVersion: '2.0.0',
      renderPos: bridgeRenderPos,
      groundHeight: 2.2,
      adapter,
      nowMs: 100_000,
    });

    expect(legacyPayloads).toHaveLength(2);
    expect(extendedPayloads).toHaveLength(1);
    expect(extendedPayloads[0].mapVersion).toBe('2.0.0');
    expect(extendedPayloads[0].elevationBand).toBe('elevated_2');
    expect(extendedPayloads[0].anchorId).toBe('vn:cau-vang');
    expect(extendedPayloads[0].localOffset?.dx).toBeCloseTo(2, 6);
    expect(extendedPayloads[0].localOffset?.dz).toBeCloseTo(2, 6);
  });
});
