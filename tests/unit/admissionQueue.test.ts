import { describe, expect, it, vi } from 'vitest';
import { AdmissionQueue } from '../../src/server/realtime/AdmissionQueue';
import { formatFriendlyRoomError, formatWaitEta } from '../../src/client/components/multiplayer/CrowdQueueOverlay';
import type { RealtimeSocket } from '../../src/server/realtime/RoomManager';

function makeSocket(readyState = 1): RealtimeSocket & { sent: string[] } {
  const sent: string[] = [];
  return {
    readyState,
    sent,
    send: vi.fn((data: string) => {
      sent.push(data);
    }),
  };
}

describe('AdmissionQueue & CrowdQueueOverlay helpers', () => {
  it('enqueues waiting users in FIFO order with live position and ETA', () => {
    const queue = new AdmissionQueue(100);
    const s1 = makeSocket();
    const s2 = makeSocket();

    const q1 = queue.enqueue(
      {
        clientId: 'c1',
        socket: s1,
        joinMsg: { type: 'join_room', mode: 'public', spaceSlug: 'vietnam-heritage', name: 'A', characterId: 'cat' },
        reason: 'server_full',
      },
      10_000,
    );
    const q2 = queue.enqueue(
      {
        clientId: 'c2',
        socket: s2,
        joinMsg: { type: 'join_room', mode: 'public', spaceSlug: 'vietnam-heritage', name: 'B', characterId: 'cat' },
        reason: 'server_full',
      },
      10_000,
    );

    expect(q1?.position).toBe(1);
    expect(q1?.activeUsers).toBe(10_000);
    expect(q2?.position).toBe(2);
    expect(q2?.queueLength).toBe(2);
    expect(q2?.estimatedWaitSec).toBeGreaterThanOrEqual(4);
  });

  it('skips closed sockets on dequeueNextOpen and updates remaining positions via broadcastStatus', () => {
    const queue = new AdmissionQueue(100);
    const closedSock = makeSocket(3);
    const openSock = makeSocket(1);

    queue.enqueue(
      {
        clientId: 'closed-1',
        socket: closedSock,
        joinMsg: { type: 'join_room', mode: 'public', spaceSlug: 'vietnam-heritage', name: 'Ghost', characterId: 'cat' },
        reason: 'server_full',
      },
      5000,
    );
    queue.enqueue(
      {
        clientId: 'open-2',
        socket: openSock,
        joinMsg: { type: 'join_room', mode: 'public', spaceSlug: 'vietnam-heritage', name: 'Live', characterId: 'cat' },
        reason: 'server_full',
      },
      5000,
    );

    const sentCount = queue.broadcastStatus(5000);
    expect(sentCount).toBe(1);
    expect(openSock.sent).toHaveLength(1);
    const parsed = JSON.parse(openSock.sent[0]);
    expect(parsed.type).toBe('queue_status');
    expect(parsed.queue.position).toBe(1);

    const admitted = queue.dequeueNextOpen();
    expect(admitted?.clientId).toBe('open-2');
    expect(queue.size).toBe(0);
  });

  it('formats ETA and friendly error messages in Vietnamese and English', () => {
    expect(formatWaitEta(45, 'vi')).toBe('~45 giây');
    expect(formatWaitEta(80, 'vi')).toBe('~1 phút 20 giây');
    expect(formatWaitEta(80, 'en')).toBe('~1m 20s');
    expect(formatFriendlyRoomError('RATE_LIMITED', 'raw', 'vi')).toContain('nhanh');
    expect(formatFriendlyRoomError('SERVER_FULL', 'raw', 'en')).toContain('auto-queue');
  });
});
