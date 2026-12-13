import { ClientMessage, QueueStatusPayload, ServerMessage } from '../../shared/types/multiplayer';
import type { RealtimeSocket } from './RoomManager';

export interface QueuedJoinEntry {
  clientId: string;
  socket: RealtimeSocket;
  joinMsg: Extract<ClientMessage, { type: 'join_room' }>;
  enqueuedAt: number;
  reason: QueueStatusPayload['reason'];
}

export const DEFAULT_MAX_QUEUE_SIZE = 5000;
const AVG_WAIT_SEC_PER_POSITION = 2.0;

/**
 * FIFO Admission Queue for graceful overflow handling when rooms or server reach capacity.
 * Keeps waiting users informed with live position, active user count, and ETA,
 * and automatically admits the next user as soon as a slot opens.
 */
export class AdmissionQueue {
  private readonly queue: QueuedJoinEntry[] = [];
  private readonly maxQueueSize: number;

  constructor(maxQueueSize = DEFAULT_MAX_QUEUE_SIZE) {
    this.maxQueueSize = Math.max(10, maxQueueSize);
  }

  public get size(): number {
    return this.queue.length;
  }

  public has(clientId: string): boolean {
    return this.queue.some((e) => e.clientId === clientId);
  }

  public enqueue(
    entry: Omit<QueuedJoinEntry, 'enqueuedAt'>,
    activeUsers: number,
    nowMs = Date.now(),
  ): QueueStatusPayload | null {
    const existingIdx = this.queue.findIndex((e) => e.clientId === entry.clientId);
    if (existingIdx >= 0) {
      this.queue[existingIdx] = { ...entry, enqueuedAt: this.queue[existingIdx].enqueuedAt };
      return this.buildPayload(existingIdx, activeUsers);
    }

    if (this.queue.length >= this.maxQueueSize) {
      return null;
    }

    this.queue.push({ ...entry, enqueuedAt: nowMs });
    return this.buildPayload(this.queue.length - 1, activeUsers);
  }

  public remove(clientId: string): boolean {
    const idx = this.queue.findIndex((e) => e.clientId === clientId);
    if (idx < 0) return false;
    this.queue.splice(idx, 1);
    return true;
  }

  /**
   * Pops the next waiting client whose socket is still open (readyState === 1).
   */
  public dequeueNextOpen(): QueuedJoinEntry | null {
    while (this.queue.length > 0) {
      const next = this.queue.shift()!;
      if (next.socket.readyState === 1) {
        return next;
      }
    }
    return null;
  }

  public getStatus(clientId: string, activeUsers: number): QueueStatusPayload | null {
    const idx = this.queue.findIndex((e) => e.clientId === clientId);
    if (idx < 0) return null;
    return this.buildPayload(idx, activeUsers);
  }

  /**
   * Sends updated `queue_status` payloads to all open waiting sockets and prunes closed ones.
   */
  public broadcastStatus(activeUsers: number): number {
    let sent = 0;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      if (this.queue[i].socket.readyState !== 1) {
        this.queue.splice(i, 1);
      }
    }
    for (let i = 0; i < this.queue.length; i++) {
      const entry = this.queue[i];
      const payload: ServerMessage = {
        type: 'queue_status',
        queue: this.buildPayload(i, activeUsers),
      };
      try {
        entry.socket.send(JSON.stringify(payload));
        sent++;
      } catch {
        // ignore transient send errors
      }
    }
    return sent;
  }

  private buildPayload(index: number, activeUsers: number): QueueStatusPayload {
    const entry = this.queue[index];
    const position = index + 1;
    return {
      spaceSlug: entry.joinMsg.spaceSlug,
      position,
      queueLength: this.queue.length,
      activeUsers: Math.max(0, activeUsers),
      estimatedWaitSec: Math.max(2, Math.round(position * AVG_WAIT_SEC_PER_POSITION)),
      reason: entry.reason,
    };
  }
}
