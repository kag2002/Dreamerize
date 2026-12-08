import { describe, it, expect } from 'vitest';
import {
  RoomManager,
  MAX_BOTS_PER_ROOM,
  ROOM_CONTROL_RATE_LIMIT_MS,
  RealtimeSocket,
} from '../../src/server/realtime/RoomManager';

function createMockSocket(): RealtimeSocket & { sent: string[] } {
  return {
    readyState: 1,
    bufferedAmount: 0,
    sent: [],
    send(data: string) {
      this.sent.push(data);
    },
  };
}

describe('RoomManager Bot Cap & Combine Rate-Limit Hardening (Round 66)', () => {
  it('enforces MAX_BOTS_PER_ROOM across repeated spawn requests and guards against NaN count', () => {
    const mgr = new RoomManager();
    const sock = createMockSocket();
    let now = 10_000;

    mgr.handleJoin(
      'host-1',
      sock,
      {
        type: 'join_room',
        mode: 'private_create',
        spaceSlug: 'vietnam-heritage',
        name: 'Host',
        role: 'creator',
        characterId: 'spirit',
      },
      now,
    );

    // Repeatedly request max bots (including NaN count) well past MAX_BOTS_PER_ROOM
    for (let i = 0; i < 6; i++) {
      now += ROOM_CONTROL_RATE_LIMIT_MS + 100;
      mgr.handleMessage(
        'host-1',
        sock,
        { type: 'bot_control', action: 'spawn', count: i === 0 ? Number.NaN : 12 },
        now,
      );
    }

    mgr.tickAll(now + 600);
    const lastSnapshotMsg = [...sock.sent]
      .reverse()
      .map((s) => JSON.parse(s))
      .find((m) => m.type === 'room_snapshot');

    expect(lastSnapshotMsg).toBeDefined();
    const bots = (lastSnapshotMsg.snapshot.players as Array<{ isBot?: boolean }>).filter((p) => p.isBot);
    expect(bots.length).toBeLessThanOrEqual(MAX_BOTS_PER_ROOM);
    expect(bots.length).toBeGreaterThan(0);
  });
});
