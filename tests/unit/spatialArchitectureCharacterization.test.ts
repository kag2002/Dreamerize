import { describe, it, expect } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { runMigrations } from '../../src/server/db/migrations';
import { recordSpatialPing, listSpatialHotspots } from '../../src/server/services/moatService';
import { spatialPingSchema, stampLandmarkSchema } from '../../src/shared/schemas/moatSchema';
import { analyticsBatchSchema } from '../../src/shared/schemas/analyticsSchema';
import {
  getVietnamHeritageHeight,
  getGoldenBridgeCurveAtX,
  VIETNAM_WATER_LEVEL,
} from '../../src/client/scene/shaders/vietnamHeritageShader';
import {
  RoomSimulation,
  computeProximityFactor,
  computeAudioProximityGain,
  PLAYER_COLLISION_RADIUS,
} from '../../src/shared/simulation/RoomSimulation';

interface Vec3Tuple {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * Reference mathematical contract for Canonical <-> Render spatial mapping
 * used as the Stage 2 acceptance oracle before Stage 3 SpatialAdapter extraction.
 */
function referenceCanonicalToRender(
  pos: Vec3Tuple,
  originOffset: Vec3Tuple = { x: 0, y: 0, z: 0 },
  yawRad = 0,
): Vec3Tuple {
  const cos = Math.cos(yawRad);
  const sin = Math.sin(yawRad);
  return {
    x: pos.x * cos - pos.z * sin + originOffset.x,
    y: pos.y + originOffset.y,
    z: pos.x * sin + pos.z * cos + originOffset.z,
  };
}

function referenceRenderToCanonical(
  pos: Vec3Tuple,
  originOffset: Vec3Tuple = { x: 0, y: 0, z: 0 },
  yawRad = 0,
): Vec3Tuple {
  const dx = pos.x - originOffset.x;
  const dy = pos.y - originOffset.y;
  const dz = pos.z - originOffset.z;
  const cos = Math.cos(-yawRad);
  const sin = Math.sin(-yawRad);
  return {
    x: dx * cos - dz * sin,
    y: dy,
    z: dx * sin + dz * cos,
  };
}

describe('Stage 2 Characterization Harness: Core Spatial & Telemetry Invariants', () => {
  const JOURNEY_WAYPOINTS: ReadonlyArray<{
    name: string;
    spaceSlug: string;
    position: [number, number, number];
    dwellSec: number;
  }> = [
    { name: 'KhueVanCac', spaceSlug: 'vietnam-heritage', position: [0, 3.2, 0], dwellSec: 45 },
    { name: 'KhueVanCac_Near', spaceSlug: 'vietnam-heritage', position: [2.5, 3.2, -1.5], dwellSec: 45 },
    { name: 'CauVangBridge', spaceSlug: 'vietnam-heritage', position: [0, 26.35, -160], dwellSec: 45 },
    { name: 'HueNgoMon', spaceSlug: 'vietnam-heritage', position: [-185, 3.3, 52], dwellSec: 45 },
    { name: 'HaLongBay', spaceSlug: 'vietnam-heritage', position: [120, 4.5, -340], dwellSec: 45 },
  ];

  it('locks 100% Legacy Spatial Heatmap Payload schema & byte-for-byte JSON shape', () => {
    for (const wp of JOURNEY_WAYPOINTS) {
      const legacyPayload = {
        spaceSlug: wp.spaceSlug,
        position: wp.position,
        dwellSec: wp.dwellSec,
      };
      const parsed = spatialPingSchema.safeParse(legacyPayload);
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(JSON.stringify(parsed.data)).toBe(JSON.stringify(legacyPayload));
        expect(Object.keys(parsed.data).sort()).toEqual(['dwellSec', 'position', 'spaceSlug']);
      }
    }

    // Legacy landmark stamp payload contract
    const stampParsed = stampLandmarkSchema.safeParse({
      spaceSlug: 'vietnam-heritage',
      landmarkName: 'Khuê Văn Các',
    });
    expect(stampParsed.success).toBe(true);
  });

  it('locks SQLite 18m 3D voxel aggregation, rolling centroid & hotspot ranking', () => {
    const db = new DatabaseSync(':memory:');
    runMigrations(db);

    try {
      for (const wp of JOURNEY_WAYPOINTS) {
        recordSpatialPing(
          {
            spaceSlug: wp.spaceSlug,
            position: wp.position,
            dwellSec: wp.dwellSec,
          },
          db,
        );
      }

      const hotspots = listSpatialHotspots('vietnam-heritage', 6, db);
      // KhueVanCac (0,3.2,0) & KhueVanCac_Near (2.5,3.2,-1.5) both quantize to cell (0,0,0) -> 90s, 2 hits
      // Note: listSpatialHotspots rounds returned centroid coordinates to 1 decimal place (1.3, 3.2, -0.7)
      expect(hotspots).toHaveLength(4);
      expect(hotspots[0]).toEqual({
        spaceSlug: 'vietnam-heritage',
        position: [1.3, 3.2, -0.7],
        dwellSec: 90,
        hits: 2,
      });

      // Verify exact 18m voxel cell coordinates in SQLite
      const cellRow = db
        .prepare(
          `SELECT cell_x, cell_y, cell_z, dwell_sec, hits FROM spatial_hotspots
           WHERE space_slug = 'vietnam-heritage' AND dwell_sec = 90`,
        )
        .get() as Record<string, number>;
      expect(cellRow).toEqual({
        cell_x: 0,
        cell_y: 0,
        cell_z: 0,
        dwell_sec: 90,
        hits: 2,
      });
    } finally {
      db.close();
    }
  });

  it('locks General Analytics Batch schema contract (strict meta key & type bounds)', () => {
    const legacyBatch = {
      events: [
        {
          eventType: 'map_view',
          sessionId: 'ses_abc12345',
          spaceSlug: 'vietnam-heritage',
          durationMs: 0,
          valueNum: 1,
        },
        {
          eventType: 'feature_use',
          sessionId: 'ses_abc12345',
          spaceSlug: 'vietnam-heritage',
          featureName: 'poi_teleport',
          durationMs: 0,
          valueNum: 1,
          meta: { poi: 'KhueVanCac', deviceType: 'desktop' },
        },
      ],
    };

    const parsed = analyticsBatchSchema.safeParse(legacyBatch);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.events).toHaveLength(2);
      expect(parsed.data.events[0].eventType).toBe('map_view');
      expect(parsed.data.events[1].featureName).toBe('poi_teleport');
    }
  });

  it('locks Canonical Vietnam terrain height & Golden Bridge elevation invariants', () => {
    expect(VIETNAM_WATER_LEVEL).toBe(0.0);
    // Deterministic canonical anchor heights
    expect(getVietnamHeritageHeight(0, 58)).toBeCloseTo(0.5, 2);
    expect(getVietnamHeritageHeight(0, 0)).toBeCloseTo(1.45, 2);
    expect(getVietnamHeritageHeight(-185, 52)).toBeCloseTo(1.55, 2);
    expect(getVietnamHeritageHeight(-48, 22)).toBeCloseTo(-1.25, 2); // Hồ Linh Chiểu submerged lotus pond basin

    // Elevated Golden Bridge deck vs gorge floor beneath it
    const bridgeMid = getGoldenBridgeCurveAtX(0);
    const gorgeFloor = getVietnamHeritageHeight(0, bridgeMid.z);
    expect(bridgeMid.y).toBeCloseTo(24.6, 2);
    expect(bridgeMid.y - gorgeFloor).toBeGreaterThan(15.0);
  });

  it('locks Multiplayer RoomSimulation spatial zone & proximity invariants', () => {
    expect(PLAYER_COLLISION_RADIUS).toBe(0.95);
    expect(computeProximityFactor(5)).toBe(1.0);
    expect(computeProximityFactor(30)).toBe(0.15);
    expect(computeAudioProximityGain(3)).toBe(1.0);
    expect(computeAudioProximityGain(25)).toBe(0.0);

    const sim = new RoomSimulation({
      roomCode: 'TEST01',
      spaceSlug: 'vietnam-heritage',
      isPublic: false,
      spawnCenter: [0, 1.45, 0],
      nowMs: 1_000,
    });
    sim.addPlayer({
      id: 'p1',
      name: 'Tester',
      characterId: 'cat',
      pos: [0, 1.45, 0],
      nowMs: 1_000,
    });
    sim.toggleVotingZone(true, [0, 1.45, 0], { nowMs: 1_100 });
    const snapshot = sim.getSnapshot();
    expect(snapshot.roomCode).toBe('TEST01');
    expect(snapshot.spaceSlug).toBe('vietnam-heritage');
    expect(snapshot.votingZone.active).toBe(true);
    expect(snapshot.votingZone.center).toEqual([0, 1.45, 0]);
    expect(snapshot.players).toHaveLength(1);
    expect(snapshot.players[0].pos).toEqual([0, 1.45, 0]);
  });

  it('verifies canonicalToRender <-> renderToCanonical round-trip within float epsilon (< 1e-9)', () => {
    const testPoints: Vec3Tuple[] = [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 24.6, z: -160 },
      { x: -185.25, y: 3.3, z: 52.75 },
      { x: 2400, y: 74.0, z: -2400 },
      { x: -1450.125, y: -2.2, z: 980.5 },
    ];
    const transforms = [
      { offset: { x: 0, y: 0, z: 0 }, yaw: 0 },
      { offset: { x: 12.5, y: 4.0, z: -28.25 }, yaw: Math.PI / 6 },
      { offset: { x: -120, y: 15.5, z: 88.75 }, yaw: -Math.PI * 0.75 },
    ];

    for (const tf of transforms) {
      for (const pt of testPoints) {
        const rendered = referenceCanonicalToRender(pt, tf.offset, tf.yaw);
        const restored = referenceRenderToCanonical(rendered, tf.offset, tf.yaw);
        expect(Math.abs(restored.x - pt.x)).toBeLessThan(1e-9);
        expect(Math.abs(restored.y - pt.y)).toBeLessThan(1e-9);
        expect(Math.abs(restored.z - pt.z)).toBeLessThan(1e-9);
      }
    }
  });
});
