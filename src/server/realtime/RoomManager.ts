import { randomInt } from 'node:crypto';
import { RoomSimulation } from '../../shared/simulation/RoomSimulation';
import {
  CrowdDeltaTracker,
  encodeCrowdDeltaFrameAuto,
  filterCrowdRecordsByAoi,
} from '../../shared/simulation/CrowdDeltaCodec';
import { AdmissionQueue } from './AdmissionQueue';
import { PrivateRoomGuard } from './PrivateRoomGuard';
import {
  ClientMessage,
  IRoomRegistry,
  RoomEvent,
  RoomSummary,
  ServerMessage,
} from '../../shared/types/multiplayer';

const parsedMaxPlayers = Number.parseInt(process.env.MAX_PLAYERS_PER_ROOM || '32', 10);
export const MAX_PLAYERS_PER_ROOM =
  Number.isInteger(parsedMaxPlayers) && parsedMaxPlayers >= 2 ? parsedMaxPlayers : 32;
export const MAX_ROOMS = 500;
export const MAX_ROOM_CODE_LEN = 32;
export const MAX_PENDING_EVENTS = 256;
export const MAX_SPAWN_COORD = 4096;
export const CHAT_RATE_LIMIT_MS = 500;
export const EMOTE_RATE_LIMIT_MS = 350;
export const STICKER_RATE_LIMIT_MS = 600;
export const ACTION_RATE_LIMIT_MS = 300;
export const COSMETIC_RATE_LIMIT_MS = 300;
export const ROOM_CONTROL_RATE_LIMIT_MS = 750;
export const MAX_BOT_SPAWN_PER_REQUEST = 12;
export const MAX_BOTS_PER_ROOM = 24;
export const HEARTBEAT_INTERVAL_MS = 500;
export const MAX_SOCKET_BUFFERED_BYTES = 256 * 1024;

const SPACE_SLUG_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const MAX_CODE_GENERATION_ATTEMPTS = 32;
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const CODE_DIGITS = '23456789';

export interface RealtimeSocket {
  readyState: number;
  bufferedAmount?: number;
  send(data: string | Uint8Array): void;
}

interface ClientSession {
  id: string;
  socket: RealtimeSocket;
  lastChatAt: number;
  lastEmoteAt: number;
  lastStickerAt: number;
  lastActionAt: number;
  lastCosmeticAt: number;
  lastControlAt: number;
}

interface RoomInstance {
  sim: RoomSimulation;
  clients: Map<string, ClientSession>;
  pendingEvents: RoomEvent[];
  dirty: boolean;
  keepAlive?: boolean;
  lastTickAt: number;
  lastBroadcastAt: number;
  lastKeyframeAt: number;
  deltaTracker: CrowdDeltaTracker;
}

export function normalizeRoomCode(code: string): string {
  return code.trim().slice(0, MAX_ROOM_CODE_LEN).toUpperCase().replace(/[^A-Z0-9-]/g, '');
}

export function isValidSpaceSlug(slug: string): boolean {
  return typeof slug === 'string' && SPACE_SLUG_RE.test(slug);
}

/**
 * Strips invisible Bidi overrides (U+202A..U+202E), zero-width spoofing chars (U+200B, U+FEFF, U+2060..U+206F),
 * and control characters from user-supplied display names & chat messages while preserving Vietnamese diacritics
 * and emoji joiners (U+200C / U+200D).
 */
export function stripDisguisingUnicode(input: string): string {
  return input
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F-\u009F\u00AD\u061C\u180E\u200B\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF\uFFF9-\uFFFB]/g, '')
    .trim();
}

export class RoomManager implements IRoomRegistry {
  private rooms = new Map<string, RoomInstance>();
  private clientToRoom = new Map<string, string>();
  private publicSeq = 0;
  public readonly admissionQueue = new AdmissionQueue();
  public readonly privateRoomGuard = new PrivateRoomGuard();

  public getTotalActiveUsers(): number {
    let total = 0;
    for (const r of this.rooms.values()) {
      total += r.sim.players.size;
    }
    return total;
  }

  public handleLeaveQueue(clientId: string): boolean {
    const removed = this.admissionQueue.remove(clientId);
    if (removed) {
      this.admissionQueue.broadcastStatus(this.getTotalActiveUsers());
    }
    return removed;
  }

  public admitNextFromQueue(nowMs = Date.now()): boolean {
    const next = this.admissionQueue.dequeueNextOpen();
    if (!next) return false;
    const joined = this.handleJoin(next.clientId, next.socket, next.joinMsg, nowMs);
    if (joined) {
      const roomCode = this.clientToRoom.get(next.clientId) ?? '';
      this.sendToSocket(next.socket, {
        type: 'queue_admitted',
        spaceSlug: next.joinMsg.spaceSlug,
        roomCode,
      });
      this.admissionQueue.broadcastStatus(this.getTotalActiveUsers());
    }
    return joined;
  }

  public joinPublicRoom(
    spaceSlug: string,
    spawnPos?: [number, number, number],
    nowMs = Date.now(),
  ): RoomSummary {
    const instance = this.getOrCreatePublicRoom(spaceSlug, spawnPos, nowMs);
    return instance.sim.getSummary(MAX_PLAYERS_PER_ROOM);
  }

  public createPrivateRoom(
    spaceSlug: string,
    spawnPos?: [number, number, number],
    nowMs = Date.now(),
  ): RoomSummary {
    const instance = this.createRoomInstance(spaceSlug, false, spawnPos, nowMs);
    return instance.sim.getSummary(MAX_PLAYERS_PER_ROOM);
  }

  public findRoom(roomCode: string): RoomSummary | null {
    const normalized = normalizeRoomCode(roomCode);
    const room = this.rooms.get(normalized);
    return room ? room.sim.getSummary(MAX_PLAYERS_PER_ROOM) : null;
  }

  public listPublicRooms(spaceSlug?: string): RoomSummary[] {
    const result: RoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (!room.sim.isPublic) continue;
      if (spaceSlug && room.sim.spaceSlug !== spaceSlug) continue;
      result.push(room.sim.getSummary(MAX_PLAYERS_PER_ROOM));
    }
    return result;
  }

  public getRoomCount(): number {
    return this.rooms.size;
  }

  /**
   * Dev/demo helper: pre-populates a public room with N bots (85% studying, 15% walking)
   * so developers can visually inspect 1,000-user crowd rendering & performance live.
   */
  public seedDevCrowd(spaceSlug: string, count: number, nowMs = Date.now()): string {
    const safeCount = Math.max(1, Math.min(2000, Math.floor(count)));
    const instance = this.getOrCreatePublicRoom(spaceSlug, [0, 0, 58], nowMs);
    while (instance.sim.players.size < safeCount) {
      const batch = Math.min(20, safeCount - instance.sim.players.size);
      instance.sim.spawnBots(batch, nowMs);
    }
    const studyCutoff = Math.floor(safeCount * 0.35);
    const dense = instance.sim.computeDensestCrowdCenter([0, 0, 58]);
    instance.sim.studyHub = [dense[0], dense[1] + 13, dense[2]];
    let idx = 0;
    for (const p of instance.sim.players.values()) {
      if (idx < studyCutoff) {
        p.studying = true;
        p.studyingSince = nowMs;
      }
      idx++;
    }
    instance.keepAlive = true;
    instance.dirty = true;
    return instance.sim.roomCode;
  }

  public handleJoin(
    clientId: string,
    socket: RealtimeSocket,
    msg: Extract<ClientMessage, { type: 'join_room' }>,
    nowMs = Date.now(),
  ): boolean {
    const spaceSlug = typeof msg.spaceSlug === 'string' ? msg.spaceSlug.trim() : '';
    if (!isValidSpaceSlug(spaceSlug)) {
      this.sendToSocket(socket, {
        type: 'error',
        code: 'INVALID_SPACE',
        message: 'spaceSlug must be 1-64 alphanumeric, dash, or underscore characters',
      });
      return false;
    }

    if (this.clientToRoom.has(clientId)) {
      this.removeClient(clientId);
    }

    let room: RoomInstance | undefined;

    if (msg.mode === 'private_create') {
      const guard = this.privateRoomGuard.checkAndRecordCreate(clientId, nowMs);
      if (!guard.allowed) {
        this.sendToSocket(socket, {
          type: 'error',
          code: 'RATE_LIMITED',
          message: `Too many private rooms created; retry in ${guard.retryAfterSec ?? 60}s`,
        });
        return false;
      }
      if (this.rooms.size >= MAX_ROOMS) {
        this.sendToSocket(socket, {
          type: 'error',
          code: 'SERVER_BUSY',
          message: 'Maximum room capacity reached',
        });
        return false;
      }
      room = this.createRoomInstance(spaceSlug, false, msg.spawnPos, nowMs);
      this.privateRoomGuard.registerActiveRoom(clientId, room.sim.roomCode);
    } else if (msg.mode === 'private_join') {
      const normalized = normalizeRoomCode(msg.roomCode ?? '');
      if (!normalized) {
        this.sendToSocket(socket, {
          type: 'error',
          code: 'INVALID_ROOM_CODE',
          message: 'Room code is required',
        });
        return false;
      }
      room = this.rooms.get(normalized);
      if (!room) {
        const guessCheck = this.privateRoomGuard.recordFailedCodeJoin(clientId, nowMs);
        this.sendToSocket(socket, {
          type: 'error',
          code: guessCheck.allowed ? 'ROOM_NOT_FOUND' : 'RATE_LIMITED',
          message: guessCheck.allowed
            ? 'Room was not found'
            : `Too many invalid room code attempts; retry in ${guessCheck.retryAfterSec ?? 60}s`,
        });
        return false;
      }
      if (room.sim.players.size >= MAX_PLAYERS_PER_ROOM) {
        this.sendToSocket(socket, {
          type: 'error',
          code: 'ROOM_FULL',
          message: 'Room has reached max capacity',
        });
        return false;
      }
    } else {
      room = this.findAvailablePublicRoom(spaceSlug);
      if (!room) {
        if (this.rooms.size >= MAX_ROOMS) {
          const queued = this.admissionQueue.enqueue(
            { clientId, socket, joinMsg: msg, reason: 'server_full' },
            this.getTotalActiveUsers(),
            nowMs,
          );
          if (queued) {
            this.sendToSocket(socket, { type: 'queue_status', queue: queued });
            return false;
          }
          this.sendToSocket(socket, {
            type: 'error',
            code: 'SERVER_BUSY',
            message: 'Maximum room capacity reached',
          });
          return false;
        }
        room = this.createRoomInstance(spaceSlug, true, msg.spawnPos, nowMs);
      }
    }

    const spawnPos = this.pickNonOverlappingSpawn(room.sim, msg.spawnPos);
    const safeName = stripDisguisingUnicode(msg.name) || 'Spirit';
    room.sim.addPlayer({
      id: clientId,
      name: safeName,
      role: msg.role,
      characterId: msg.characterId,
      pos: spawnPos,
      nowMs,
    });

    room.clients.set(clientId, {
      id: clientId,
      socket,
      lastChatAt: 0,
      lastEmoteAt: 0,
      lastStickerAt: 0,
      lastActionAt: 0,
      lastCosmeticAt: 0,
      lastControlAt: 0,
    });
    this.clientToRoom.set(clientId, room.sim.roomCode);
    room.dirty = true;

    this.sendToSocket(socket, {
      type: 'joined_room',
      playerId: clientId,
      snapshot: room.sim.getSnapshot(nowMs),
    });

    return true;
  }

  public removeClient(clientId: string): void {
    const roomCode = this.clientToRoom.get(clientId);
    if (!roomCode) return;

    this.clientToRoom.delete(clientId);
    const room = this.rooms.get(roomCode);
    if (!room) return;

    room.clients.delete(clientId);
    room.sim.removePlayer(clientId);

    if (room.clients.size === 0 && !room.keepAlive) {
      this.rooms.delete(roomCode);
    } else {
      room.dirty = true;
    }
  }

  public handleMessage(
    clientId: string,
    socket: RealtimeSocket,
    msg: ClientMessage,
    nowMs = Date.now(),
  ): void {
    if (msg.type === 'ping') {
      this.sendToSocket(socket, {
        type: 'pong',
        t: msg.t,
        serverTime: nowMs,
      });
      return;
    }

    if (msg.type === 'join_room') {
      this.handleJoin(clientId, socket, msg, nowMs);
      return;
    }

    if (msg.type === 'leave_room') {
      this.removeClient(clientId);
      return;
    }

    if (msg.type === 'leave_queue') {
      this.handleLeaveQueue(clientId);
      return;
    }

    const roomCode = this.clientToRoom.get(clientId);
    const room = roomCode ? this.rooms.get(roomCode) : undefined;
    if (!room) {
      this.sendToSocket(socket, {
        type: 'error',
        code: 'NOT_IN_ROOM',
        message: 'Join a room before sending gameplay actions',
      });
      return;
    }

    const session = room.clients.get(clientId);
    if (!session) return;

    switch (msg.type) {
      case 'move_input':
        room.sim.applyMoveInput(clientId, msg.pos, msg.vel, msg.facing, msg.animState, nowMs);
        room.dirty = true;
        break;
      case 'trigger_action':
        if (nowMs - session.lastActionAt < ACTION_RATE_LIMIT_MS) return;
        session.lastActionAt = nowMs;
        room.sim.triggerAction(clientId, nowMs);
        room.dirty = true;
        break;
      case 'trigger_interaction':
        if (nowMs - session.lastActionAt < ACTION_RATE_LIMIT_MS) return;
        session.lastActionAt = nowMs;
        room.sim.triggerInteraction(clientId, msg.interactionId, nowMs);
        room.dirty = true;
        break;
      case 'change_character':
        if (nowMs - session.lastCosmeticAt < COSMETIC_RATE_LIMIT_MS) return;
        session.lastCosmeticAt = nowMs;
        room.sim.changeCharacter(clientId, msg.characterId);
        room.dirty = true;
        break;
      case 'send_chat': {
        if (nowMs - session.lastChatAt < CHAT_RATE_LIMIT_MS) {
          return;
        }
        const safeText = stripDisguisingUnicode(msg.text);
        if (!safeText) return;
        session.lastChatAt = nowMs;
        room.sim.sendChat(clientId, safeText, nowMs);
        room.dirty = true;
        break;
      }
      case 'send_emote':
        if (nowMs - session.lastEmoteAt < EMOTE_RATE_LIMIT_MS) {
          return;
        }
        session.lastEmoteAt = nowMs;
        room.sim.sendEmote(clientId, msg.emoteId, msg.magnified, nowMs);
        room.dirty = true;
        break;
      case 'decline_contagion':
        room.sim.declineContagion(clientId, nowMs);
        room.dirty = true;
        break;
      case 'update_accessories':
        if (nowMs - session.lastCosmeticAt < COSMETIC_RATE_LIMIT_MS) return;
        session.lastCosmeticAt = nowMs;
        room.sim.updateAccessories(clientId, msg.accessories);
        room.dirty = true;
        break;
      case 'set_locomotion':
        if (nowMs - session.lastCosmeticAt < COSMETIC_RATE_LIMIT_MS) return;
        session.lastCosmeticAt = nowMs;
        room.sim.setLocomotion(clientId, msg.locomotion);
        room.dirty = true;
        break;
      case 'place_sticker':
        if (nowMs - session.lastStickerAt < STICKER_RATE_LIMIT_MS) {
          return;
        }
        session.lastStickerAt = nowMs;
        room.sim.placeSticker(clientId, msg.stickerId, msg.pos, nowMs, msg.yaw);
        room.dirty = true;
        break;
      case 'toggle_voting_zone': {
        if (nowMs - session.lastControlAt < ROOM_CONTROL_RATE_LIMIT_MS) {
          return;
        }
        session.lastControlAt = nowMs;
        room.sim.toggleVotingZone(msg.active, msg.center, {
          question: msg.question ? stripDisguisingUnicode(msg.question) : undefined,
          agreeLabel: msg.agreeLabel ? stripDisguisingUnicode(msg.agreeLabel) : undefined,
          disagreeLabel: msg.disagreeLabel ? stripDisguisingUnicode(msg.disagreeLabel) : undefined,
        });
        room.dirty = true;
        break;
      }
      case 'toggle_silent_mode':
        if (nowMs - session.lastControlAt < ROOM_CONTROL_RATE_LIMIT_MS) return;
        session.lastControlAt = nowMs;
        room.sim.toggleSilentMode(msg.silentMode);
        room.dirty = true;
        break;
      case 'toggle_role_swap':
        if (nowMs - session.lastControlAt < ROOM_CONTROL_RATE_LIMIT_MS) return;
        session.lastControlAt = nowMs;
        room.sim.toggleRoleSwap(msg.roleSwapMode);
        room.dirty = true;
        break;
      case 'toggle_magnify_emotes':
        if (nowMs - session.lastControlAt < ROOM_CONTROL_RATE_LIMIT_MS) return;
        session.lastControlAt = nowMs;
        room.sim.toggleMagnifyEmotes(msg.magnifyEmotes);
        room.dirty = true;
        break;
      case 'offer_combine':
        if (nowMs - session.lastControlAt < ROOM_CONTROL_RATE_LIMIT_MS) return;
        session.lastControlAt = nowMs;
        room.sim.offerCombine(clientId, msg.targetId, msg.formId, nowMs);
        room.dirty = true;
        break;
      case 'accept_combine':
        room.sim.acceptCombine(clientId, msg.offerId, nowMs);
        room.dirty = true;
        break;
      case 'spawn_micro_event':
        if (nowMs - session.lastControlAt < ROOM_CONTROL_RATE_LIMIT_MS) return;
        session.lastControlAt = nowMs;
        room.sim.spawnMicroEvent(undefined, nowMs);
        room.dirty = true;
        break;
      case 'set_studying':
        room.sim.setStudying(clientId, msg.studying, nowMs);
        room.dirty = true;
        break;
      case 'boop_report':
      case 'claim_micro_event':
        // Handled natively in Go roomd; legacy Node RoomSimulation already runs physics on tickAll.
        break;
      case 'bot_control': {
        if (process.env.NODE_ENV === 'production' && process.env.ALLOW_ROOM_BOTS !== '1') {
          return;
        }
        if (nowMs - session.lastControlAt < ROOM_CONTROL_RATE_LIMIT_MS) return;
        session.lastControlAt = nowMs;
        if (msg.action === 'spawn') {
          let currentBots = 0;
          for (const p of room.sim.players.values()) {
            if (p.isBot) currentBots += 1;
          }
          const remainingBotSlots = Math.max(0, MAX_BOTS_PER_ROOM - currentBots);
          const requested =
            typeof msg.count === 'number' && Number.isFinite(msg.count) ? Math.floor(msg.count) : 5;
          const safeCount = Math.min(remainingBotSlots, Math.max(1, Math.min(MAX_BOT_SPAWN_PER_REQUEST, requested)));
          if (safeCount > 0) {
            room.sim.spawnBots(safeCount, nowMs);
          }
        } else if (msg.action === 'clear') {
          room.sim.clearBots();
        } else if (msg.action === 'domino') {
          room.sim.triggerBotDomino(nowMs);
        } else if (msg.action === 'combo') {
          room.sim.triggerBotCombo(nowMs);
        } else if (msg.action === 'study') {
          room.sim.toggleBotsStudy(nowMs);
        }
        room.dirty = true;
        break;
      }
    }
  }

  public tickAll(nowMs = Date.now()): void {
    for (const [roomCode, room] of this.rooms.entries()) {
      if (room.clients.size === 0 && !room.keepAlive) {
        this.rooms.delete(roomCode);
        continue;
      }

      const dtSec = Math.max(0, Math.min(0.25, (nowMs - room.lastTickAt) / 1000));
      room.lastTickAt = nowMs;

      const stepEvents = room.sim.step(dtSec, nowMs);
      if (stepEvents.length > 0) {
        room.pendingEvents.push(...stepEvents);
        if (room.pendingEvents.length > MAX_PENDING_EVENTS) {
          room.pendingEvents.splice(0, room.pendingEvents.length - MAX_PENDING_EVENTS);
        }
      }

      const playerCount = room.sim.players.size;
      const minBroadcastGapMs =
        playerCount > 150 ? 200 : playerCount > 16 ? 100 : 0;
      const sinceLastBroadcast = nowMs - room.lastBroadcastAt;

      // Enforce crowd broadcast throttle even when room.dirty is true every tick
      if (minBroadcastGapMs > 0 && sinceLastBroadcast < minBroadcastGapMs) {
        continue;
      }

      let shouldBroadcast =
        room.dirty ||
        room.pendingEvents.length > 0 ||
        sinceLastBroadcast >= HEARTBEAT_INTERVAL_MS;

      if (!shouldBroadcast) {
        if (room.sim.microEvent !== null || room.sim.studyHub !== null) {
          shouldBroadcast = true;
        } else {
          for (const p of room.sim.players.values()) {
            if (p.isBot) {
              shouldBroadcast = true;
              break;
            }
          }
        }
      }

      if (!shouldBroadcast) continue;

      const events = room.pendingEvents.splice(0);
      let hasReadyClient = false;
      for (const session of room.clients.values()) {
        if (
          session.socket.readyState === 1 &&
          (session.socket.bufferedAmount ?? 0) <= MAX_SOCKET_BUFFERED_BYTES
        ) {
          hasReadyClient = true;
          break;
        }
      }
      if (hasReadyClient) {
        const monotonicTime = Math.max(nowMs, room.lastBroadcastAt + 1);
        const useBinaryDelta =
          playerCount > 12 &&
          events.length === 0 &&
          monotonicTime - room.lastKeyframeAt < 10_000;

        let payload: string | Uint8Array | null = null;
        let useAoiPerClient = false;
        let deltaRecords: ReturnType<CrowdDeltaTracker['buildDelta']>['records'] = [];
        if (useBinaryDelta) {
          const playerList = Array.from(room.sim.players.values());
          const delta = room.deltaTracker.buildDelta(playerList, false);
          if (delta.updatedCount > 0) {
            payload = delta.frame;
            deltaRecords = delta.records;
            if (playerCount > 20) {
              let minX = Infinity;
              let maxX = -Infinity;
              let minZ = Infinity;
              let maxZ = -Infinity;
              for (let i = 0; i < playerList.length; i++) {
                const pos = playerList[i].pos;
                if (pos[0] < minX) minX = pos[0];
                if (pos[0] > maxX) maxX = pos[0];
                if (pos[2] < minZ) minZ = pos[2];
                if (pos[2] > maxZ) maxZ = pos[2];
              }
              if (maxX - minX > 180 || maxZ - minZ > 180) {
                useAoiPerClient = true;
              }
            }
          }
        } else {
          payload = JSON.stringify({
            type: 'room_snapshot',
            snapshot: room.sim.getSnapshot(monotonicTime),
            events,
          } satisfies ServerMessage);
          room.lastKeyframeAt = monotonicTime;
          if (playerCount > 12) {
            room.deltaTracker.buildDelta(Array.from(room.sim.players.values()), true);
          }
        }

        if (payload !== null) {
          for (const session of room.clients.values()) {
            if (
              session.socket.readyState === 1 &&
              (session.socket.bufferedAmount ?? 0) <= MAX_SOCKET_BUFFERED_BYTES
            ) {
              if (useAoiPerClient) {
                const listener = room.sim.players.get(session.id);
                if (listener) {
                  const nearby = filterCrowdRecordsByAoi(deltaRecords, listener.pos, 180);
                  if (nearby.length > 0) {
                    session.socket.send(encodeCrowdDeltaFrameAuto(nearby, false));
                  }
                  continue;
                }
              }
              session.socket.send(payload);
            }
          }
        }
        room.lastBroadcastAt = monotonicTime;
      } else {
        room.lastBroadcastAt = nowMs;
      }

      room.dirty = false;
    }
  }

  private findAvailablePublicRoom(spaceSlug: string): RoomInstance | undefined {
    let bestMatch: RoomInstance | undefined;
    for (const room of this.rooms.values()) {
      if (!room.sim.isPublic || room.sim.spaceSlug !== spaceSlug) continue;
      if (room.sim.players.size >= MAX_PLAYERS_PER_ROOM) continue;
      if (!bestMatch || room.sim.players.size > bestMatch.sim.players.size) {
        bestMatch = room;
      }
    }
    return bestMatch;
  }

  private getOrCreatePublicRoom(
    spaceSlug: string,
    spawnPos?: [number, number, number],
    nowMs = Date.now(),
  ): RoomInstance {
    const bestMatch = this.findAvailablePublicRoom(spaceSlug);
    if (bestMatch) return bestMatch;
    return this.createRoomInstance(spaceSlug, true, spawnPos, nowMs);
  }

  private createRoomInstance(
    spaceSlug: string,
    isPublic: boolean,
    spawnPos?: [number, number, number],
    nowMs = Date.now(),
  ): RoomInstance {
    const roomCode = isPublic ? this.generatePublicCode() : this.generatePrivateCode();
    const sim = new RoomSimulation({
      roomCode,
      spaceSlug,
      isPublic,
      spawnCenter: spawnPos,
      nowMs,
    });
    const instance: RoomInstance = {
      sim,
      clients: new Map(),
      pendingEvents: [],
      dirty: false,
      lastTickAt: nowMs,
      lastBroadcastAt: nowMs,
      lastKeyframeAt: nowMs,
      deltaTracker: new CrowdDeltaTracker(),
    };
    this.rooms.set(roomCode, instance);
    return instance;
  }

  private generatePublicCode(): string {
    for (let attempt = 0; attempt < MAX_CODE_GENERATION_ATTEMPTS; attempt++) {
      this.publicSeq += 1;
      const suffix = this.randomCodeSuffix(3);
      const code = `PUB-${suffix}${this.publicSeq}`;
      if (!this.rooms.has(code)) return code;
    }
    this.publicSeq += 1;
    return `PUB-${Date.now().toString(36).toUpperCase()}${this.publicSeq}`;
  }

  private generatePrivateCode(): string {
    for (let attempt = 0; attempt < MAX_CODE_GENERATION_ATTEMPTS; attempt++) {
      let letters = '';
      let digits = '';
      for (let i = 0; i < 3; i++) {
        letters += CODE_LETTERS[randomInt(0, CODE_LETTERS.length)];
        digits += CODE_DIGITS[randomInt(0, CODE_DIGITS.length)];
      }
      const code = `${letters}${digits}`;
      if (!this.rooms.has(code)) return code;
    }
    this.publicSeq += 1;
    return `${this.randomCodeSuffix(4)}${this.publicSeq}`;
  }

  private randomCodeSuffix(len: number): string {
    let out = '';
    for (let i = 0; i < len; i++) {
      out += CODE_LETTERS[randomInt(0, CODE_LETTERS.length)];
    }
    return out;
  }

  private sanitizeSpawnPos(requested?: [number, number, number]): [number, number, number] | undefined {
    if (!requested || requested.length !== 3) return undefined;
    const clampCoord = (v: number): number =>
      Number.isFinite(v) ? Math.max(-MAX_SPAWN_COORD, Math.min(MAX_SPAWN_COORD, v)) : 0;
    return [clampCoord(requested[0]), clampCoord(requested[1]), clampCoord(requested[2])];
  }

  private pickNonOverlappingSpawn(
    sim: RoomSimulation,
    requested?: [number, number, number],
  ): [number, number, number] | undefined {
    const safeRequested = this.sanitizeSpawnPos(requested);
    if (!safeRequested) return undefined;
    let tooClose = false;
    for (const p of sim.players.values()) {
      if (Math.hypot(p.pos[0] - safeRequested[0], p.pos[2] - safeRequested[2]) < 2.1) {
        tooClose = true;
        break;
      }
    }
    if (!tooClose) return safeRequested;

    const index = sim.players.size;
    const angle = (index * 2.39996) % (Math.PI * 2);
    const radius = 2.4 + (index % 3) * 0.7;
    return [
      safeRequested[0] + Math.cos(angle) * radius,
      safeRequested[1],
      safeRequested[2] + Math.sin(angle) * radius,
    ];
  }

  private sendToSocket(socket: RealtimeSocket, msg: ServerMessage): void {
    if (
      socket.readyState === 1 &&
      (socket.bufferedAmount === undefined || socket.bufferedAmount <= MAX_SOCKET_BUFFERED_BYTES)
    ) {
      socket.send(JSON.stringify(msg));
    }
  }
}
