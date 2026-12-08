import { describe, expect, it } from 'vitest';
import { evaluateMicroEventPos } from '../../src/shared/simulation/RoomSimulation';
import { ClientMessageSchema, type ActiveMicroEvent, type RoomStateSnapshot } from '../../src/shared/types/multiplayer';
import { RoomClient } from '../../src/client/network/RoomClient';

describe('Thin Go Server Protocol & Client Offloading', () => {
  it('evaluates deterministic micro-event bounce position inside [-18, 18]', () => {
    const ev: ActiveMicroEvent = {
      id: 'mev_1',
      kind: 'tangerine',
      pos: [15, 0, -16],
      vel: [2.4, -2.4],
      reward: 'aura',
      startedAt: 1000,
      expiresAt: 46_000,
    };

    // After 2 seconds: x = 15 + 4.8 = 19.8 -> bounces off +18 to 16.2; z = -16 - 4.8 = -20.8 -> bounces off -18 to -15.2
    const p = evaluateMicroEventPos(ev, 3000);
    expect(p[0]).toBeCloseTo(16.2, 4);
    expect(p[1]).toBe(0);
    expect(p[2]).toBeCloseTo(-15.2, 4);

    // Must remain strictly within [-18, 18] over long time horizons
    for (let t = 1000; t <= 46_000; t += 1750) {
      const pos = evaluateMicroEventPos(ev, t);
      expect(pos[0]).toBeGreaterThanOrEqual(-18.0001);
      expect(pos[0]).toBeLessThanOrEqual(18.0001);
      expect(pos[2]).toBeGreaterThanOrEqual(-18.0001);
      expect(pos[2]).toBeLessThanOrEqual(18.0001);
    }
  });

  it('validates new client-offloaded boop_report and claim_micro_event messages', () => {
    expect(ClientMessageSchema.safeParse({ type: 'boop_report', partnerId: 'usr_1234' }).success).toBe(true);
    expect(ClientMessageSchema.safeParse({ type: 'claim_micro_event', eventId: 'mev_1' }).success).toBe(true);
    expect(ClientMessageSchema.safeParse({ type: 'send_emote', emoteId: 'dance', sourceId: 'usr_1' }).success).toBe(true);
  });

  it('applies Go room_delta frames incrementally and computes spatial votes on the client', () => {
    const client = new RoomClient();
    const received: RoomStateSnapshot[] = [];
    client.onSnapshot((snap) => received.push(snap));

    const initial: RoomStateSnapshot = {
      roomCode: 'PUB-ABC1',
      spaceSlug: 'breezy-meadow',
      isPublic: true,
      silentMode: false,
      roleSwapMode: false,
      magnifyEmotes: false,
      serverTime: 1000,
      votingZone: {
        active: true,
        center: [0, 0, 0],
        radius: 10,
        question: 'Go server?',
        agreeLabel: 'Yes',
        disagreeLabel: 'No',
        agreeCount: 0,
        disagreeCount: 0,
        quickVoteAgree: 0,
        quickVoteDisagree: 0,
      },
      vibeMetrics: { vibeScore: 25, totalBoops: 0, totalCombos: 0 },
      players: [
        {
          id: 'usr_1',
          name: 'Alice',
          role: 'host',
          characterId: 'meo-huh',
          locomotion: 'walk',
          accessories: { hat: 'none', glasses: 'none', held: 'none', statusSign: '' },
          pos: [-3, 0, 0],
          vel: [0, 0],
          facing: 1,
          animState: 'idle',
          actionUntil: 0,
          boopCooldownUntil: 0,
          joinedAt: 1000,
        },
      ],
      stickers: [],
      microEvent: null,
      combineOffers: [],
      studyHub: null,
    };

    // Exercise handleServerMessage directly for joined_room -> room_delta flow
    (client as unknown as { handleServerMessage: (m: unknown) => void }).handleServerMessage({
      type: 'joined_room',
      playerId: 'usr_1',
      snapshot: initial,
    });

    expect(received).toHaveLength(1);
    expect(received[0].votingZone.agreeCount).toBe(1);
    expect(received[0].votingZone.disagreeCount).toBe(0);

    // Apply compact room_delta: upsert usr_2 on disagree side (+4, 0, 0), move usr_1
    (client as unknown as { handleServerMessage: (m: unknown) => void }).handleServerMessage({
      type: 'room_delta',
      serverTime: 1100,
      moved: [['usr_1', -2.5, 0, 1.0, 1.2, 0.5, 1, 'walk']],
      upsert: [
        {
          ...initial.players[0],
          id: 'usr_2',
          name: 'Bob',
          pos: [4, 0, 0],
        },
      ],
    });

    expect(received).toHaveLength(2);
    const latest = received[1];
    expect(latest.players).toHaveLength(2);
    expect(latest.players.find((p) => p.id === 'usr_1')?.pos).toEqual([-2.5, 0, 1.0]);
    expect(latest.votingZone.agreeCount).toBe(1);
    expect(latest.votingZone.disagreeCount).toBe(1);

    // Remove usr_2
    (client as unknown as { handleServerMessage: (m: unknown) => void }).handleServerMessage({
      type: 'room_delta',
      serverTime: 1200,
      removed: ['usr_2'],
    });

    expect(received[2].players).toHaveLength(1);
    expect(received[2].votingZone.disagreeCount).toBe(0);

    client.dispose();
  });

  it('caps reconnect attempts and emits RECONNECT_EXHAUSTED instead of retrying infinitely', () => {
    const client = new RoomClient();
    const statuses: string[] = [];
    const errors: Array<{ code: string; message: string }> = [];
    client.onConnectionChange((s) => statuses.push(s));
    client.onError((e) => errors.push(e));

    const internal = client as unknown as {
      reconnectAttempts: number;
      scheduleReconnect: () => void;
      setStatus: (s: string) => void;
    };
    internal.setStatus('reconnecting');
    internal.reconnectAttempts = 12;
    internal.scheduleReconnect();

    expect(statuses[statuses.length - 1]).toBe('disconnected');
    expect(errors).toHaveLength(1);
    expect(errors[0].code).toBe('RECONNECT_EXHAUSTED');

    client.dispose();
  });
});
