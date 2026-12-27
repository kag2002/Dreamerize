import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  CROWD_DELTA_HEADER_BYTES,
  CROWD_DELTA_QUANTIZED_RECORD_BYTES,
  CROWD_DELTA_RECORD_BYTES,
  CrowdDeltaTracker,
  decodeCrowdDeltaFrame,
  encodeCrowdDeltaFrame,
  encodeCrowdDeltaFrameAuto,
  encodeCrowdDeltaFrameQuantized,
  filterCrowdRecordsByAoi,
} from '../../src/shared/simulation/CrowdDeltaCodec';
import {
  decodeQuantizedCrowdFrame,
  encodeQuantizedCrowdFrame,
  QUANTIZED_HEADER_BYTES,
  QUANTIZED_RECORD_BYTES,
  selectTieredCrowdUpdates,
} from '../../src/shared/simulation/QuantizedCrowdCodec';
import {
  computeAdaptiveHeroBudget,
  DEFAULT_MAX_HERO_AVATARS,
  InstancedCrowdRenderer,
  partitionCrowdByDistance,
} from '../../src/client/scene/avatars/InstancedCrowdRenderer';
import { SpiritPlayerState } from '../../src/shared/types/multiplayer';

function makePlayer(id: string, x: number, z: number, studying = false): SpiritPlayerState {
  return {
    id,
    name: `User_${id}`,
    role: 'member',
    characterId: 'cat',
    isBot: false,
    pos: [x, studying ? 13 : 0, z],
    vel: [studying ? 0 : 1.5, 0],
    facing: 1,
    animState: studying ? 'idle' : 'walk',
    locomotion: 'walk',
    studying,
    accessories: { hat: 'none', glasses: 'none', prop: 'none' },
    powerUp: null,
    activeEmote: null,
    activeChat: null,
    activeInteraction: null,
    pendingContagion: null,
    combineForm: null,
    combinePartnerId: null,
    lastBoopAt: 0,
    lastActiveAt: 1000,
  };
}

describe('CrowdStudyScaling (1,000+ users studying together)', () => {
  it('partitions 1,000 players into local + 32 closest heroes and 967 instanced crowd without hiding anyone', () => {
    const players: SpiritPlayerState[] = [makePlayer('local', 0, 0, true)];
    for (let i = 1; i < 1000; i++) {
      players.push(makePlayer(`p_${i}`, i * 0.5, 0, true));
    }

    const { heroPlayers, crowdPlayers } = partitionCrowdByDistance(
      players,
      'local',
      0,
      0,
      DEFAULT_MAX_HERO_AVATARS,
    );

    expect(heroPlayers.length).toBe(DEFAULT_MAX_HERO_AVATARS + 1);
    expect(crowdPlayers.length).toBe(1000 - DEFAULT_MAX_HERO_AVATARS - 1);
    expect(heroPlayers[0].id).toBe('local');
    expect(heroPlayers[1].id).toBe('p_1');
    expect(heroPlayers.length + crowdPlayers.length).toBe(1000);
  });

  it('renders 1,000 studying crowd avatars in 2 InstancedMesh draw calls and disposes cleanly', () => {
    const scene = new THREE.Scene();
    const renderer = new InstancedCrowdRenderer(scene, 1200);
    const crowd: SpiritPlayerState[] = [];
    for (let i = 0; i < 1000; i++) {
      crowd.push(makePlayer(`study_${i}`, (i % 40) * 2, Math.floor(i / 40) * 2, true));
    }

    renderer.update(crowd, 10_000);
    const counts = renderer.getRenderedCount();
    expect(counts.bodies).toBe(1000);
    expect(counts.auras).toBe(1000);
    expect(scene.children.length).toBe(2);

    renderer.dispose();
    expect(scene.children.length).toBe(0);
  });

  it('encodes and decodes binary crowd delta frames at 20 bytes/player', () => {
    const frame = encodeCrowdDeltaFrame(
      [
        { slotId: 7, pos: [12.5, 13.25, -8.75], vel: [2.5, -1.25], facing: -1, isStudying: true },
        { slotId: 42, pos: [-3.0, 0.0, 4.5], vel: [0, 0], facing: 1, isStudying: false },
      ],
      true,
    );

    expect(frame.byteLength).toBe(CROWD_DELTA_HEADER_BYTES + 2 * CROWD_DELTA_RECORD_BYTES);

    const decoded = decodeCrowdDeltaFrame(frame);
    expect(decoded.isKeyframe).toBe(true);
    expect(decoded.records).toHaveLength(2);
    expect(decoded.records[0].slotId).toBe(7);
    expect(decoded.records[0].pos[0]).toBeCloseTo(12.5, 3);
    expect(decoded.records[0].pos[1]).toBeCloseTo(13.25, 3);
    expect(decoded.records[0].vel[0]).toBeCloseTo(2.5, 2);
    expect(decoded.records[0].vel[1]).toBeCloseTo(-1.25, 2);
    expect(decoded.records[0].facing).toBe(-1);
    expect(decoded.records[0].isStudying).toBe(true);
    expect(decoded.records[1].isStudying).toBe(false);
  });

  it('elides 900 studying users from delta frames, sending only 100 moving users (~2 KB)', () => {
    const tracker = new CrowdDeltaTracker();
    const players: SpiritPlayerState[] = [];
    for (let i = 0; i < 1000; i++) {
      players.push(makePlayer(`u_${i}`, i, 0, i < 900));
    }

    // First frame sends all 1,000 initial positions (auto float32 because max x = 999 > 320)
    const initial = tracker.buildDelta(players, true);
    expect(initial.updatedCount).toBe(1000);
    expect(initial.frame.byteLength).toBe(8 + 1000 * 20);

    // Next tick: 900 studying users stay in study mode; 100 walking users move
    for (let i = 900; i < 1000; i++) {
      players[i].pos[0] += 0.5;
    }

    const delta = tracker.buildDelta(players, false);
    expect(delta.updatedCount).toBe(100);
    expect(delta.skippedCount).toBe(900);
    expect(delta.frame.byteLength).toBe(8 + 100 * 20); // 2,008 bytes (~2 KB) for 1,000-user room!
  });

  it('encodes 12-byte quantized deltas with <= 0.015m error, falls back to 20-byte float32, and filters by AoI', () => {
    const inRange = [
      { slotId: 5, pos: [12.345, 1.23, -89.765] as [number, number, number], vel: [1.5, -0.5] as [number, number], facing: -1 as const, isStudying: false },
      { slotId: 9, pos: [250.12, 0.0, 10.4] as [number, number, number], vel: [0, 0] as [number, number], facing: 1 as const, isStudying: true },
    ];
    const qFrame = encodeCrowdDeltaFrameQuantized(inRange, false);
    expect(qFrame.byteLength).toBe(CROWD_DELTA_HEADER_BYTES + 2 * CROWD_DELTA_QUANTIZED_RECORD_BYTES);

    const decodedQ = decodeCrowdDeltaFrame(qFrame);
    expect(decodedQ.isKeyframe).toBe(false);
    expect(decodedQ.records).toHaveLength(2);
    expect(Math.abs(decodedQ.records[0].pos[0] - 12.345)).toBeLessThanOrEqual(0.015);
    expect(Math.abs(decodedQ.records[0].pos[2] - -89.765)).toBeLessThanOrEqual(0.015);
    expect(decodedQ.records[0].facing).toBe(-1);
    expect(decodedQ.records[1].isStudying).toBe(true);

    // Auto selects 12-byte quantized when within +/-320m
    const autoSmall = encodeCrowdDeltaFrameAuto(inRange, true);
    expect(autoSmall.byteLength).toBe(CROWD_DELTA_HEADER_BYTES + 2 * CROWD_DELTA_QUANTIZED_RECORD_BYTES);

    // Auto falls back to 20-byte float32 when coords exceed +/-320m
    const outOfRange = [
      { slotId: 1, pos: [410.5, 0, -10] as [number, number, number], vel: [0, 0] as [number, number], facing: 1 as const, isStudying: false },
    ];
    const autoLarge = encodeCrowdDeltaFrameAuto(outOfRange, false);
    expect(autoLarge.byteLength).toBe(CROWD_DELTA_HEADER_BYTES + CROWD_DELTA_RECORD_BYTES);
    expect(decodeCrowdDeltaFrame(autoLarge).records[0].pos[0]).toBeCloseTo(410.5, 3);

    // Spatial AoI filter keeps nearby records and drops distant records
    const nearby = filterCrowdRecordsByAoi(inRange, [0, 0, 0], 180);
    expect(nearby.map((r) => r.slotId)).toEqual([5]);
  });

  it('encodes quantized 10-byte records with <= 2cm error and applies 3-tier distance-scaled sync', () => {
    const encoded = encodeQuantizedCrowdFrame([
      { slotId: 12, pos: [123.44, 13.02, -45.68], facing: -1, isStudying: true },
      { slotId: 99, pos: [-2.5, 0, 88.2], facing: 1, isStudying: false },
    ]);
    expect(encoded.byteLength).toBe(QUANTIZED_HEADER_BYTES + 2 * QUANTIZED_RECORD_BYTES);

    const decoded = decodeQuantizedCrowdFrame(encoded);
    expect(decoded).toHaveLength(2);
    expect(decoded[0].slotId).toBe(12);
    expect(Math.abs(decoded[0].pos[0] - 123.44)).toBeLessThanOrEqual(0.02);
    expect(Math.abs(decoded[0].pos[2] - -45.68)).toBeLessThanOrEqual(0.02);
    expect(decoded[0].facing).toBe(-1);
    expect(decoded[0].isStudying).toBe(true);

    const tieredPlayers = [
      makePlayer('near', 10, 0, false),  // 10m -> every tick
      makePlayer('mid', 50, 0, false),   // 50m -> every 4th tick
      makePlayer('far', 120, 0, false),  // 120m -> every 10th tick
    ];
    expect(selectTieredCrowdUpdates(tieredPlayers, 0, 0, 1).map((p) => p.id)).toEqual(['near']);
    expect(selectTieredCrowdUpdates(tieredPlayers, 0, 0, 4).map((p) => p.id)).toEqual(['near', 'mid']);
    expect(selectTieredCrowdUpdates(tieredPlayers, 0, 0, 10).map((p) => p.id)).toEqual(['near', 'far']);
    expect(selectTieredCrowdUpdates(tieredPlayers, 0, 0, 20).map((p) => p.id)).toEqual(['near', 'mid', 'far']);
  });

  it('scales hero budget adaptively by room size & power mode and enforces distance cutoff', () => {
    expect(computeAdaptiveHeroBudget(40, 'performance')).toBe(80);
    expect(computeAdaptiveHeroBudget(150, 'performance')).toBe(72);
    expect(computeAdaptiveHeroBudget(1000, 'performance')).toBe(64);
    expect(computeAdaptiveHeroBudget(1000, 'eco')).toBe(36);
    expect(computeAdaptiveHeroBudget(1000, 'ultra-eco')).toBe(20);
    expect(computeAdaptiveHeroBudget(40, 'performance', true)).toBe(24);
    expect(computeAdaptiveHeroBudget(150, 'performance', true)).toBe(18);
    expect(computeAdaptiveHeroBudget(1000, 'eco', true)).toBe(18);
    expect(computeAdaptiveHeroBudget(1000, 'ultra-eco', true)).toBe(12);

    const players = [
      makePlayer('local', 0, 0, false),
      makePlayer('near_1', 10, 0, false),
      makePlayer('far_1', 60, 0, false),
    ];
    const { heroPlayers, crowdPlayers } = partitionCrowdByDistance(
      players,
      'local',
      0,
      0,
      32,
      undefined,
      45,
    );
    expect(heroPlayers.map((p) => p.id)).toEqual(['local', 'near_1']);
    expect(crowdPlayers.map((p) => p.id)).toEqual(['far_1']);
  });
});
