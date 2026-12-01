import { describe, expect, it } from 'vitest';
import {
  RoomSimulation,
  STUDY_HUB_HEIGHT,
  computeStudyAuraPower,
  computeStudySlot,
} from '../../src/shared/simulation/RoomSimulation';

function makeSim(now = 1000) {
  const sim = new RoomSimulation({
    roomCode: 'STUDY1',
    spaceSlug: 'breezy-meadow',
    isPublic: true,
    spawnCenter: [0, 0, 0],
    nowMs: now,
  });
  sim.addPlayer({ id: 'a', name: 'A', characterId: 'meo-huh', pos: [2, 0, 3], nowMs: now });
  sim.addPlayer({ id: 'b', name: 'B', characterId: 'meo-huh', pos: [-4, 0, 1], nowMs: now });
  return sim;
}

describe('Study lift (focus lock)', () => {
  it('lifts studiers to a shared sky hub, ignores their move input, and restores position on unlock', () => {
    let now = 1000;
    const sim = makeSim(now);

    sim.setStudying('a', true, now);
    expect(sim.players.get('a')?.studying).toBe(true);
    expect(sim.studyHub).toEqual([2, STUDY_HUB_HEIGHT, 3]);

    for (let i = 0; i < 120; i++) {
      now += 50;
      sim.step(0.05, now);
    }
    const lifted = sim.players.get('a')!;
    expect(lifted.pos[1]).toBeGreaterThan(STUDY_HUB_HEIGHT - 1);
    expect(Math.abs(lifted.pos[0] - 2)).toBeLessThan(0.5);

    // Client keeps sending ground position while locked: server ignores it
    sim.applyMoveInput('a', [9, 0, 9], [1, 1], 1, 'walk', now);
    expect(sim.players.get('a')!.pos[1]).toBeGreaterThan(STUDY_HUB_HEIGHT - 1);

    sim.setStudying('a', false, now);
    expect(sim.players.get('a')?.studying).toBe(false);
    expect(sim.players.get('a')!.pos).toEqual([2, 0, 3]);
    expect(sim.studyHub).toBeNull();
  });

  it('gathers several studiers around one hub without boops, and skips them in the ground simulation', () => {
    let now = 1000;
    const sim = makeSim(now);
    sim.setStudying('a', true, now);
    now += 100;
    sim.setStudying('b', true, now);

    const hubAtJoin = sim.studyHub!;
    for (let i = 0; i < 120; i++) {
      now += 50;
      sim.step(0.05, now);
    }
    const a = sim.players.get('a')!;
    const b = sim.players.get('b')!;
    expect(sim.studyHub).toEqual(hubAtJoin);
    expect(Math.abs(a.pos[1] - b.pos[1])).toBeLessThan(1);
    expect(Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2])).toBeGreaterThan(1.5);
    expect(sim.vibeMetrics.totalBoops).toBe(0);
    expect(sim.getSnapshot(now).studyHub).toEqual(hubAtJoin);
  });

  it('keeps the hub until the last studier leaves or disconnects', () => {
    const sim = makeSim();
    sim.setStudying('a', true, 1000);
    sim.setStudying('b', true, 1000);
    sim.setStudying('a', false, 1100);
    expect(sim.studyHub).not.toBeNull();
    sim.removePlayer('b');
    expect(sim.studyHub).toBeNull();
  });

  it('toggles bots into studying two at a time and releases them all when everyone studies', () => {
    const sim = makeSim();
    sim.spawnBots(3, 1000);
    sim.toggleBotsStudy(1000);
    expect(sim.getStudiers().length).toBe(2);
    sim.toggleBotsStudy(1000);
    expect(sim.getStudiers().length).toBe(3);
    sim.toggleBotsStudy(1000);
    expect(sim.getStudiers().length).toBe(0);
    expect(sim.studyHub).toBeNull();
  });

  it('aura power grows with the study crowd and slots spiral outward', () => {
    expect(computeStudyAuraPower(0)).toBe(0);
    const p1 = computeStudyAuraPower(1);
    const p4 = computeStudyAuraPower(4);
    const p9 = computeStudyAuraPower(9);
    expect(p4).toBeGreaterThan(p1);
    expect(p9).toBeGreaterThan(p4);
    expect(computeStudyAuraPower(99)).toBeLessThanOrEqual(2.4);

    const hub: [number, number, number] = [0, 10, 0];
    const center = computeStudySlot(0, hub, 0);
    const outer = computeStudySlot(5, hub, 0);
    expect(Math.hypot(center[0], center[2])).toBe(0);
    expect(Math.hypot(outer[0], outer[2])).toBeGreaterThan(3);
  });
});
