import { RoomSimulation } from '../../shared/simulation/RoomSimulation';
import { decodeCrowdDeltaFrame } from '../../shared/simulation/CrowdDeltaCodec';
import type {
  AvatarAnimState,
  CharacterId,
  ClientMessage,
  CombineFormId,
  CompactMoveTuple,
  EmoteId,
  GlassesId,
  HatId,
  HeldId,
  InteractionId,
  LocomotionMode,
  PlayerRole,
  QueueStatusPayload,
  RoomEvent,
  RoomMetaPatch,
  RoomStateSnapshot,
  RoomSummary,
  ServerMessage,
  SpiritPlayerState,
  StickerId,
} from '../../shared/types/multiplayer';

export type RoomConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'sandbox';

export interface JoinRoomParams {
  mode: 'public' | 'private_create' | 'private_join';
  roomCode?: string;
  spaceSlug: string;
  name: string;
  role?: PlayerRole;
  characterId: CharacterId;
  spawnPos?: [number, number, number];
}

export interface RoomErrorPayload {
  code: string;
  message: string;
}

type SnapshotListener = (snapshot: RoomStateSnapshot, playerId: string | null) => void;
type EventsListener = (events: RoomEvent[]) => void;
type PublicRoomsListener = (rooms: RoomSummary[]) => void;
type ConnectionListener = (status: RoomConnectionStatus) => void;
type ErrorListener = (error: RoomErrorPayload) => void;
type QueueStatusListener = (queue: QueueStatusPayload | null) => void;

const MOVE_THROTTLE_MS = 50; // ~20 Hz
const SANDBOX_FALLBACK_TIMEOUT_MS = 1200;
const SANDBOX_TICK_MS = 100; // 10 Hz local tick
const MAX_EARLY_MOVES = 64;
const MAX_EARLY_EVENTS = 64;
const EARLY_BUFFER_TTL_MS = 2500;
const RATE_LIMIT_PAUSE_MS = 900;
const MAX_INCOMING_WS_FRAME_CHARS = 2 * 1024 * 1024;
const MAX_RECONNECT_ATTEMPTS = 12;
const MAX_CLIENT_PLAYERS = 1500;
const MAX_CLIENT_EVENTS_PER_FRAME = 128;
const MAX_CLIENT_ROOMS = 200;
const ROOM_SESSION_STORAGE_KEY = 'dreamerize_active_room_session';
const ROOM_SESSION_TTL_MS = 30 * 60 * 1000;

interface PersistedRoomSession {
  params: JoinRoomParams;
  roomCode?: string;
  savedAt: number;
}

export function savePersistedRoomSession(params: JoinRoomParams, roomCode?: string): void {
  try {
    if (typeof window === 'undefined') return;
    const payload: PersistedRoomSession = { params, roomCode, savedAt: Date.now() };
    window.sessionStorage?.setItem(ROOM_SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function readPersistedRoomSession(spaceSlug: string): JoinRoomParams | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.sessionStorage?.getItem(ROOM_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedRoomSession>;
    if (!parsed || !parsed.params || typeof parsed.savedAt !== 'number') return null;
    if (Date.now() - parsed.savedAt > ROOM_SESSION_TTL_MS) {
      window.sessionStorage?.removeItem(ROOM_SESSION_STORAGE_KEY);
      return null;
    }
    if (parsed.params.spaceSlug !== spaceSlug) return null;
    return parsed.params;
  } catch {
    return null;
  }
}

export function clearPersistedRoomSession(): void {
  try {
    if (typeof window === 'undefined') return;
    window.sessionStorage?.removeItem(ROOM_SESSION_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function isFiniteCoord(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isValidServerSnapshot(snap: unknown): snap is RoomStateSnapshot {
  if (!snap || typeof snap !== 'object') return false;
  const s = snap as Partial<RoomStateSnapshot>;
  return (
    typeof s.roomCode === 'string' &&
    typeof s.spaceSlug === 'string' &&
    isFiniteCoord(s.serverTime) &&
    Array.isArray(s.players)
  );
}

export function isAllowedClientWsUrl(rawUrl: string, pageProtocol: string): boolean {
  if (!rawUrl || rawUrl.length > 512 || /[\u0000-\u001F\u007F]/.test(rawUrl)) {
    return false;
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') return false;
    if (parsed.username || parsed.password) return false;
    if (pageProtocol === 'https:' && parsed.protocol !== 'wss:') {
      const h = parsed.hostname;
      if (h !== 'localhost' && h !== '127.0.0.1' && h !== '[::1]') return false;
    }
    return true;
  } catch {
    return false;
  }
}

export class RoomClient {
  private ws: WebSocket | null = null;
  private status: RoomConnectionStatus = 'disconnected';
  private playerId: string | null = null;
  private latestSnapshot: RoomStateSnapshot | null = null;
  private publicRooms: RoomSummary[] = [];
  private queueStatus: QueueStatusPayload | null = null;
  private readonly queueListeners = new Set<QueueStatusListener>();

  private hasJoinedWs = false;
  private intentionalLeave = false;
  private pendingJoin: JoinRoomParams | null = null;
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;
  private fallbackTimer: number | null = null;

  // Move throttling state (reuses single pre-allocated payload buffer: 0 GC allocs/frame)
  private lastMoveSentAt = 0;
  private hasPendingMove = false;
  private readonly moveInputMsg: Extract<ClientMessage, { type: 'move_input' }> = {
    type: 'move_input',
    pos: [0, 0, 0],
    vel: [0, 0],
    facing: 1,
    animState: undefined,
  };
  private moveThrottleTimer: number | null = null;

  // Local offline / static-preview sandbox simulation
  private sandbox: RoomSimulation | null = null;
  private sandboxTimer: number | null = null;
  private sandboxLastTickAt = 0;

  // Incremental server snapshot store (for thin-server Go room_delta frames)
  private serverSnapshot: RoomStateSnapshot | null = null;
  private serverPlayersById = new Map<string, SpiritPlayerState>();
  // Monotonic serverTime guard (drops out-of-order stale snapshots/deltas)
  private lastAppliedServerTime = 0;
  // Bounded early-events & early-move buffers (zapfast early_events.rs pattern)
  private pendingEarlyMoves = new Map<string, { tuple: CompactMoveTuple; queuedAt: number }>();
  private pendingEarlyEvents: Array<{ event: RoomEvent; queuedAt: number }> = [];
  // Client-side rate-limit yield timer (zapfast sticker_pace.rs pattern)
  private rateLimitPauseUntil = 0;

  // Client-offloaded ambient bots overlay (zero CPU/RAM/network load on Go server)
  private localBotSim: RoomSimulation | null = null;
  private localBotTimer: number | null = null;
  private localBotLastTickAt = 0;
  private lastClaimEventId = '';
  private lastClaimSentAt = 0;

  // Reactive listener sets
  private snapshotListeners = new Set<SnapshotListener>();
  private eventListeners = new Set<EventsListener>();
  private publicRoomListeners = new Set<PublicRoomsListener>();
  private connectionListeners = new Set<ConnectionListener>();
  private errorListeners = new Set<ErrorListener>();

  // --- Listener Subscriptions ---

  public onSnapshot(listener: SnapshotListener): () => void {
    this.snapshotListeners.add(listener);
    if (this.latestSnapshot) {
      listener(this.latestSnapshot, this.playerId);
    }
    return () => {
      this.snapshotListeners.delete(listener);
    };
  }

  public onEvents(listener: EventsListener): () => void {
    this.eventListeners.add(listener);
    return () => {
      this.eventListeners.delete(listener);
    };
  }

  public onPublicRooms(listener: PublicRoomsListener): () => void {
    this.publicRoomListeners.add(listener);
    if (this.publicRooms.length > 0) {
      listener(this.publicRooms);
    }
    return () => {
      this.publicRoomListeners.delete(listener);
    };
  }

  public onConnectionChange(listener: ConnectionListener): () => void {
    this.connectionListeners.add(listener);
    listener(this.status);
    return () => {
      this.connectionListeners.delete(listener);
    };
  }

  public onError(listener: ErrorListener): () => void {
    this.errorListeners.add(listener);
    return () => {
      this.errorListeners.delete(listener);
    };
  }

  // --- Accessors ---

  public getStatus(): RoomConnectionStatus {
    return this.status;
  }

  public getPlayerId(): string | null {
    return this.playerId;
  }

  public getSnapshot(): RoomStateSnapshot | null {
    return this.latestSnapshot;
  }

  public getPublicRooms(): RoomSummary[] {
    return this.publicRooms;
  }

  public isSandbox(): boolean {
    return this.sandbox !== null;
  }

  // --- Connection Management ---

  public connect(): void {
    if (typeof window === 'undefined') return;
    if (this.sandbox) return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    this.intentionalLeave = false;
    this.clearReconnectTimer();
    this.setStatus(this.hasJoinedWs ? 'reconnecting' : 'connecting');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const envWsUrl = (
      import.meta as unknown as { env?: Record<string, string | undefined> }
    ).env?.VITE_ROOM_WS_URL;
    const wsUrl = envWsUrl || `${protocol}//${window.location.host}/ws`;
    if (!isAllowedClientWsUrl(wsUrl, window.location.protocol)) {
      this.handlePreJoinSocketFailure();
      return;
    }

    let socket: WebSocket;
    try {
      socket = new WebSocket(wsUrl);
    } catch {
      this.handlePreJoinSocketFailure();
      return;
    }

    this.ws = socket;

    if (this.pendingJoin && !this.hasJoinedWs) {
      this.armSandboxFallbackTimer();
    }

    socket.onopen = () => {
      if (this.ws !== socket) return;
      this.reconnectAttempts = 0;

      if (this.pendingJoin) {
        this.sendWsMessage({
          type: 'join_room',
          mode: this.pendingJoin.mode,
          roomCode: this.pendingJoin.roomCode,
          spaceSlug: this.pendingJoin.spaceSlug,
          name: this.pendingJoin.name,
          role: this.pendingJoin.role ?? 'member',
          characterId: this.pendingJoin.characterId,
          spawnPos: this.pendingJoin.spawnPos,
        });
      }
    };

    socket.binaryType = 'arraybuffer';
    socket.onmessage = (event: MessageEvent) => {
      if (this.ws !== socket) return;
      if (event.data instanceof ArrayBuffer) {
        if (event.data.byteLength > MAX_INCOMING_WS_FRAME_CHARS) return;
        this.handleBinaryCrowdDelta(new Uint8Array(event.data));
        return;
      }
      if (typeof event.data !== 'string' || event.data.length > MAX_INCOMING_WS_FRAME_CHARS) return;
      let parsed: unknown;
      try {
        parsed = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!parsed || typeof parsed !== 'object' || typeof (parsed as { type?: unknown }).type !== 'string') {
        return;
      }
      this.handleServerMessage(parsed as ServerMessage);
    };

    socket.onerror = () => {
      if (this.ws !== socket) return;
      if (!this.hasJoinedWs && this.pendingJoin) {
        this.handlePreJoinSocketFailure();
      }
    };

    socket.onclose = () => {
      if (this.ws !== socket) return;
      this.ws = null;

      if (this.intentionalLeave || this.sandbox) {
        return;
      }

      if (!this.hasJoinedWs) {
        if (this.pendingJoin) {
          this.handlePreJoinSocketFailure();
        } else {
          this.setStatus('disconnected');
        }
        return;
      }

      this.scheduleReconnect();
    };
  }

  public dispose(): void {
    this.intentionalLeave = true;
    this.pendingJoin = null;
    this.clearTimers();
    this.stopSandbox();
    this.stopLocalBotSim();
    this.serverSnapshot = null;
    this.serverPlayersById.clear();
    this.lastAppliedServerTime = 0;
    this.pendingEarlyMoves.clear();
    this.pendingEarlyEvents = [];
    this.rateLimitPauseUntil = 0;
    this.detachAndCloseWs();
    this.snapshotListeners.clear();
    this.eventListeners.clear();
    this.publicRoomListeners.clear();
    this.connectionListeners.clear();
    this.errorListeners.clear();
  }

  // --- ClientMessage Actions ---

  public joinRoom(params: JoinRoomParams): void {
    this.intentionalLeave = false;
    this.reconnectAttempts = 0;
    this.pendingJoin = { ...params };
    this.stopSandbox();
    this.hasJoinedWs = false;

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.armSandboxFallbackTimer();
      this.sendWsMessage({
        type: 'join_room',
        mode: params.mode,
        roomCode: params.roomCode,
        spaceSlug: params.spaceSlug,
        name: params.name,
        role: params.role ?? 'member',
        characterId: params.characterId,
        spawnPos: params.spawnPos,
      });
      return;
    }

    // Close any stale/connecting socket to ensure clean 1200ms handshake window
    this.detachAndCloseWs();
    this.connect();
  }

  public autoRejoinIfPersisted(spaceSlug: string): boolean {
    if (this.hasJoinedWs || this.pendingJoin) return false;
    const saved = readPersistedRoomSession(spaceSlug);
    if (!saved) return false;
    this.joinRoom(saved);
    return true;
  }

  public leaveRoom(): void {
    clearPersistedRoomSession();
    this.intentionalLeave = true;
    this.pendingJoin = null;
    this.hasJoinedWs = false;
    this.clearTimers();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendWsMessage({ type: 'leave_room' });
    }
    this.detachAndCloseWs();

    this.stopSandbox();
    this.stopLocalBotSim();
    this.serverSnapshot = null;
    this.serverPlayersById.clear();
    this.lastAppliedServerTime = 0;
    this.pendingEarlyMoves.clear();
    this.pendingEarlyEvents = [];
    this.rateLimitPauseUntil = 0;
    this.playerId = null;
    this.latestSnapshot = null;
    this.setStatus('disconnected');
  }

  public sendMoveInput(
    pos: [number, number, number],
    vel: [number, number],
    facing: -1 | 1,
    animState?: AvatarAnimState
  ): void {
    if (this.sandbox && this.playerId) {
      this.sandbox.applyMoveInput(this.playerId, pos, vel, facing, animState);
      return;
    }

    const msg = this.moveInputMsg;
    msg.pos[0] = pos[0];
    msg.pos[1] = pos[1];
    msg.pos[2] = pos[2];
    msg.vel[0] = vel[0];
    msg.vel[1] = vel[1];
    msg.facing = facing;
    msg.animState = animState;

    const now = performance.now();
    const elapsed = now - this.lastMoveSentAt;
    if (elapsed >= MOVE_THROTTLE_MS) {
      this.flushMoveInput();
      return;
    }

    this.hasPendingMove = true;
    if (this.moveThrottleTimer === null) {
      this.moveThrottleTimer = window.setTimeout(() => {
        this.moveThrottleTimer = null;
        if (this.hasPendingMove) {
          this.flushMoveInput();
        }
      }, MOVE_THROTTLE_MS - elapsed);
    }
  }

  public triggerAction(): void {
    if (this.sandbox && this.playerId) {
      this.sandbox.triggerAction(this.playerId);
      this.emitSandboxUpdate();
      return;
    }
    this.sendWsMessage({ type: 'trigger_action' });
  }

  public triggerInteraction(interactionId: InteractionId): void {
    if (this.sandbox && this.playerId) {
      this.sandbox.triggerInteraction(this.playerId, interactionId);
      this.emitSandboxUpdate();
      return;
    }
    this.sendWsMessage({ type: 'trigger_interaction', interactionId });
  }

  public changeCharacter(characterId: CharacterId): void {
    if (this.pendingJoin) {
      this.pendingJoin.characterId = characterId;
    }
    if (this.sandbox && this.playerId) {
      this.sandbox.changeCharacter(this.playerId, characterId);
      this.emitSandboxUpdate();
      return;
    }
    this.sendWsMessage({ type: 'change_character', characterId });
  }

  public sendChat(text: string): void {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (this.sandbox && this.playerId) {
      this.sandbox.sendChat(this.playerId, trimmed);
      this.emitSandboxUpdate();
      return;
    }
    this.sendWsMessage({ type: 'send_chat', text: trimmed });
  }

  public sendEmote(emoteId: EmoteId, magnified?: boolean): void {
    if (this.sandbox && this.playerId) {
      this.sandbox.sendEmote(this.playerId, emoteId, magnified);
      this.emitSandboxUpdate();
      return;
    }
    this.sendWsMessage({ type: 'send_emote', emoteId, magnified });
  }

  public declineContagion(): void {
    if (this.sandbox && this.playerId) {
      this.sandbox.declineContagion(this.playerId);
      this.emitSandboxUpdate();
      return;
    }
    this.sendWsMessage({ type: 'decline_contagion' });
  }

  public updateAccessories(accessories: {
    hat?: HatId;
    glasses?: GlassesId;
    held?: HeldId;
    statusSign?: string;
  }): void {
    if (this.sandbox && this.playerId) {
      this.sandbox.updateAccessories(this.playerId, accessories);
      this.emitSandboxUpdate();
      return;
    }
    this.sendWsMessage({ type: 'update_accessories', accessories });
  }

  public setLocomotion(locomotion: LocomotionMode): void {
    if (this.sandbox && this.playerId) {
      this.sandbox.setLocomotion(this.playerId, locomotion);
      this.emitSandboxUpdate();
      return;
    }
    this.sendWsMessage({ type: 'set_locomotion', locomotion });
  }

  public placeSticker(stickerId: StickerId, pos: [number, number, number], yaw?: number): void {
    if (this.sandbox && this.playerId) {
      this.sandbox.placeSticker(this.playerId, stickerId, pos, undefined, yaw);
      this.emitSandboxUpdate();
      return;
    }
    this.sendWsMessage({ type: 'place_sticker', stickerId, pos, yaw });
  }

  public toggleVotingZone(
    active: boolean,
    center?: [number, number, number],
    options?: { question?: string; agreeLabel?: string; disagreeLabel?: string }
  ): void {
    if (this.sandbox) {
      this.sandbox.toggleVotingZone(active, center, options);
      this.emitSandboxUpdate();
      return;
    }
    this.sendWsMessage({
      type: 'toggle_voting_zone',
      active,
      center,
      question: options?.question,
      agreeLabel: options?.agreeLabel,
      disagreeLabel: options?.disagreeLabel,
    });
  }

  public toggleSilentMode(silentMode: boolean): void {
    if (this.sandbox) {
      this.sandbox.toggleSilentMode(silentMode);
      this.emitSandboxUpdate();
      return;
    }
    this.sendWsMessage({ type: 'toggle_silent_mode', silentMode });
  }

  public toggleRoleSwap(roleSwapMode: boolean): void {
    if (this.sandbox) {
      this.sandbox.toggleRoleSwap(roleSwapMode);
      this.emitSandboxUpdate();
      return;
    }
    this.sendWsMessage({ type: 'toggle_role_swap', roleSwapMode });
  }

  public toggleMagnifyEmotes(magnifyEmotes: boolean): void {
    if (this.sandbox) {
      this.sandbox.toggleMagnifyEmotes(magnifyEmotes);
      this.emitSandboxUpdate();
      return;
    }
    this.sendWsMessage({ type: 'toggle_magnify_emotes', magnifyEmotes });
  }

  public offerCombine(targetId?: string, formId?: CombineFormId): void {
    if (this.sandbox && this.playerId) {
      this.sandbox.offerCombine(this.playerId, targetId, formId);
      this.emitSandboxUpdate();
      return;
    }
    this.sendWsMessage({ type: 'offer_combine', targetId, formId });
  }

  public acceptCombine(offerId: string): void {
    if (this.sandbox && this.playerId) {
      this.sandbox.acceptCombine(this.playerId, offerId);
      this.emitSandboxUpdate();
      return;
    }
    this.sendWsMessage({ type: 'accept_combine', offerId });
  }

  public spawnMicroEvent(): void {
    if (this.sandbox) {
      this.sandbox.spawnMicroEvent();
      this.emitSandboxUpdate();
      return;
    }
    this.sendWsMessage({ type: 'spawn_micro_event' });
  }

  public setStudying(studying: boolean): void {
    if (this.sandbox && this.playerId) {
      this.sandbox.setStudying(this.playerId, studying);
      this.emitSandboxUpdate();
      return;
    }
    this.sendWsMessage({ type: 'set_studying', studying });
  }

  public reportBoop(partnerId: string): void {
    if (!partnerId || this.sandbox) return;
    // Skip reporting client-only ambient bots to the server.
    if (this.localBotSim?.players.has(partnerId)) return;
    this.sendWsMessage({ type: 'boop_report', partnerId });
  }

  public claimMicroEvent(eventId: string): void {
    if (!eventId || this.sandbox) return;
    const now = performance.now();
    if (eventId === this.lastClaimEventId && now - this.lastClaimSentAt < 300) {
      return;
    }
    this.lastClaimEventId = eventId;
    this.lastClaimSentAt = now;
    this.sendWsMessage({ type: 'claim_micro_event', eventId });
  }

  public botControl(
    action: 'spawn' | 'clear' | 'domino' | 'combo' | 'study',
    count?: number
  ): void {
    if (this.sandbox) {
      if (action === 'spawn') {
        this.sandbox.spawnBots(count ?? 5);
      } else if (action === 'clear') {
        this.sandbox.clearBots();
      } else if (action === 'domino') {
        this.sandbox.triggerBotDomino();
      } else if (action === 'combo') {
        this.sandbox.triggerBotCombo();
      } else if (action === 'study') {
        this.sandbox.toggleBotsStudy();
      }
      this.emitSandboxUpdate();
      return;
    }

    // Offload ambient bots 100% to the user's browser so spawning bots uses ZERO server CPU/RAM.
    if (action === 'clear') {
      this.stopLocalBotSim();
      this.publishMergedServerSnapshot();
      return;
    }

    const botSim = this.ensureLocalBotSim();
    if (!botSim) return;

    const now = Date.now();
    if (action === 'spawn') {
      botSim.spawnBots(count ?? 5, now);
    } else if (action === 'domino') {
      botSim.triggerBotDomino(now);
    } else if (action === 'combo') {
      botSim.triggerBotCombo(now);
    } else if (action === 'study') {
      botSim.toggleBotsStudy(now);
    }
    const events = botSim.step(0, now);
    this.publishMergedServerSnapshot();
    if (events.length > 0) {
      this.emitEvents(events);
    }
  }

  // --- Internal Helpers ---

  private flushMoveInput(): void {
    this.hasPendingMove = false;
    const now = performance.now();
    if (now < this.rateLimitPauseUntil) {
      return;
    }
    this.lastMoveSentAt = now;
    this.sendWsMessage(this.moveInputMsg);
  }

  private sendWsMessage(msg: ClientMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(msg));
    } catch {}
  }

  private handleBinaryCrowdDelta(bytes: Uint8Array): void {
    const base = this.latestSnapshot;
    if (!base) return;
    let decoded;
    try {
      decoded = decodeCrowdDeltaFrame(bytes);
    } catch {
      return;
    }
    if (decoded.records.length === 0) return;

    const players = base.players;
    for (let i = 0; i < decoded.records.length; i++) {
      const rec = decoded.records[i];
      const idx = rec.slotId - 1;
      if (idx < 0 || idx >= players.length) continue;
      const p = players[idx];
      p.pos[0] = rec.pos[0];
      p.pos[1] = rec.pos[1];
      p.pos[2] = rec.pos[2];
      p.vel[0] = rec.vel[0];
      p.vel[1] = rec.vel[1];
      p.facing = rec.facing;
      p.studying = rec.isStudying;
    }

    this.emitSnapshot(base);
  }

  public onQueueStatus(listener: QueueStatusListener): () => void {
    this.queueListeners.add(listener);
    listener(this.queueStatus);
    return () => {
      this.queueListeners.delete(listener);
    };
  }

  public leaveQueue(): void {
    this.queueStatus = null;
    for (const l of this.queueListeners) l(null);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'leave_queue' } satisfies ClientMessage));
    }
  }

  private setQueueStatus(next: QueueStatusPayload | null): void {
    this.queueStatus = next;
    for (const l of this.queueListeners) l(next);
  }

  private handleServerMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 'queue_status': {
        this.clearFallbackTimer();
        this.setQueueStatus(msg.queue);
        break;
      }
      case 'queue_admitted': {
        this.setQueueStatus(null);
        break;
      }
      case 'joined_room': {
        this.setQueueStatus(null);
        if (typeof msg.playerId !== 'string' || !msg.playerId || !isValidServerSnapshot(msg.snapshot)) {
          return;
        }
        if (this.pendingJoin) {
          savePersistedRoomSession(this.pendingJoin, msg.snapshot.roomCode);
        }
        this.clearFallbackTimer();
        this.hasJoinedWs = true;
        this.playerId = msg.playerId;
        this.lastAppliedServerTime = msg.snapshot.serverTime;
        this.replaceServerSnapshot(msg.snapshot);
        this.setStatus('connected');
        this.publishMergedServerSnapshot();
        this.flushPendingEarlyEvents();
        break;
      }
      case 'room_snapshot': {
        if (!isValidServerSnapshot(msg.snapshot)) {
          return;
        }
        if (msg.snapshot.serverTime < this.lastAppliedServerTime) {
          return;
        }
        this.lastAppliedServerTime = msg.snapshot.serverTime;
        this.replaceServerSnapshot(msg.snapshot);
        this.publishMergedServerSnapshot();
        if (Array.isArray(msg.events) && msg.events.length > 0) {
          this.emitEvents(msg.events.slice(0, MAX_CLIENT_EVENTS_PER_FRAME));
        }
        break;
      }
      case 'room_delta': {
        if (!isFiniteCoord(msg.serverTime)) {
          return;
        }
        const safeEvents = Array.isArray(msg.events)
          ? msg.events.slice(0, MAX_CLIENT_EVENTS_PER_FRAME)
          : undefined;
        if (!this.serverSnapshot) {
          if (safeEvents && safeEvents.length > 0) {
            this.queueEarlyEvents(safeEvents);
          }
          return;
        }
        if (msg.serverTime < this.lastAppliedServerTime) {
          return;
        }
        this.lastAppliedServerTime = msg.serverTime;
        this.applyRoomDelta(
          msg.serverTime,
          Array.isArray(msg.moved) ? msg.moved : undefined,
          Array.isArray(msg.upsert) ? msg.upsert : undefined,
          Array.isArray(msg.removed) ? msg.removed : undefined,
          msg.roomPatch && typeof msg.roomPatch === 'object' ? msg.roomPatch : undefined
        );
        this.publishMergedServerSnapshot();
        if (safeEvents && safeEvents.length > 0) {
          this.emitEvents(safeEvents);
        }
        break;
      }
      case 'public_rooms': {
        if (!Array.isArray(msg.rooms)) return;
        const boundedRooms = msg.rooms.slice(0, MAX_CLIENT_ROOMS);
        this.publicRooms = boundedRooms;
        for (const listener of this.publicRoomListeners) {
          listener(boundedRooms);
        }
        break;
      }
      case 'error': {
        const code = typeof msg.code === 'string' ? msg.code.slice(0, 64) : 'UNKNOWN_ERROR';
        const message = typeof msg.message === 'string' ? msg.message.slice(0, 256) : 'Room error';
        if (code === 'RATE_LIMITED') {
          this.rateLimitPauseUntil = performance.now() + RATE_LIMIT_PAUSE_MS;
        }
        for (const listener of this.errorListeners) {
          listener({ code, message });
        }
        break;
      }
      case 'pong': {
        break;
      }
    }
  }

  private queueEarlyEvents(events: RoomEvent[]): void {
    const now = Date.now();
    this.pendingEarlyEvents = this.pendingEarlyEvents.filter(
      (e) => now - e.queuedAt <= EARLY_BUFFER_TTL_MS
    );
    for (let i = 0; i < events.length; i++) {
      if (this.pendingEarlyEvents.length >= MAX_EARLY_EVENTS) {
        this.pendingEarlyEvents.shift();
      }
      this.pendingEarlyEvents.push({ event: events[i], queuedAt: now });
    }
  }

  private flushPendingEarlyEvents(): void {
    if (this.pendingEarlyEvents.length === 0) return;
    const now = Date.now();
    const ready = this.pendingEarlyEvents
      .filter((e) => now - e.queuedAt <= EARLY_BUFFER_TTL_MS)
      .map((e) => e.event);
    this.pendingEarlyEvents = [];
    if (ready.length > 0) {
      this.emitEvents(ready);
    }
  }

  private replaceServerSnapshot(snapshot: RoomStateSnapshot): void {
    this.serverPlayersById.clear();
    const limit = Math.min(snapshot.players.length, MAX_CLIENT_PLAYERS);
    const boundedPlayers: SpiritPlayerState[] = [];
    for (let i = 0; i < limit; i++) {
      const p = snapshot.players[i];
      if (!p || typeof p.id !== 'string' || !p.id) continue;
      this.serverPlayersById.set(p.id, p);
      boundedPlayers.push(p);
    }
    this.serverSnapshot = boundedPlayers.length === snapshot.players.length
      ? snapshot
      : { ...snapshot, players: boundedPlayers };
  }

  private applyRoomDelta(
    serverTime: number,
    moved?: CompactMoveTuple[],
    upsert?: SpiritPlayerState[],
    removed?: string[],
    roomPatch?: RoomMetaPatch
  ): void {
    const base = this.serverSnapshot;
    if (!base) return;

    if (removed) {
      for (let i = 0; i < removed.length; i++) {
        const id = removed[i];
        if (typeof id === 'string') {
          this.serverPlayersById.delete(id);
        }
      }
    }

    const nowMs = Date.now();
    if (upsert) {
      for (let i = 0; i < upsert.length; i++) {
        const p = upsert[i];
        if (!p || typeof p.id !== 'string' || !p.id) continue;
        if (!this.serverPlayersById.has(p.id) && this.serverPlayersById.size >= MAX_CLIENT_PLAYERS) {
          continue;
        }
        this.serverPlayersById.set(p.id, p);
        // Replay any buffered early movement tuple that arrived before this player's upsert
        const early = this.pendingEarlyMoves.get(p.id);
        if (early) {
          this.pendingEarlyMoves.delete(p.id);
          if (nowMs - early.queuedAt <= EARLY_BUFFER_TTL_MS) {
            const [, x, y, z, vx, vz, facing, animState] = early.tuple;
            if (isFiniteCoord(x) && isFiniteCoord(y) && isFiniteCoord(z) && isFiniteCoord(vx) && isFiniteCoord(vz)) {
              p.pos[0] = x;
              p.pos[1] = y;
              p.pos[2] = z;
              p.vel[0] = vx;
              p.vel[1] = vz;
              p.facing = facing;
              p.animState = animState;
            }
          }
        }
      }
    }

    if (moved) {
      for (let i = 0; i < moved.length; i++) {
        const tuple = moved[i];
        if (!Array.isArray(tuple) || tuple.length < 8) continue;
        const [id, x, y, z, vx, vz, facing, animState] = tuple;
        if (
          typeof id !== 'string' ||
          !isFiniteCoord(x) ||
          !isFiniteCoord(y) ||
          !isFiniteCoord(z) ||
          !isFiniteCoord(vx) ||
          !isFiniteCoord(vz)
        ) {
          continue;
        }
        const existing = this.serverPlayersById.get(id);
        if (existing) {
          // Mutate pos/vel tuples in-place to avoid allocating 2 arrays per player per 10Hz delta frame
          existing.pos[0] = x;
          existing.pos[1] = y;
          existing.pos[2] = z;
          existing.vel[0] = vx;
          existing.vel[1] = vz;
          existing.facing = facing;
          existing.animState = animState;
        } else {
          if (this.pendingEarlyMoves.size >= MAX_EARLY_MOVES) {
            const firstEntry = this.pendingEarlyMoves.keys().next();
            if (!firstEntry.done) this.pendingEarlyMoves.delete(firstEntry.value);
          }
          this.pendingEarlyMoves.set(id, { tuple, queuedAt: nowMs });
        }
      }
    }

    this.serverSnapshot = roomPatch
      ? {
          ...base,
          serverTime,
          silentMode: roomPatch.silentMode,
          roleSwapMode: roomPatch.roleSwapMode,
          magnifyEmotes: roomPatch.magnifyEmotes,
          votingZone: roomPatch.votingZone,
          vibeMetrics: roomPatch.vibeMetrics,
          stickers: roomPatch.stickers,
          microEvent: roomPatch.microEvent,
          combineOffers: roomPatch.combineOffers,
          studyHub: roomPatch.studyHub ?? null,
          players: Array.from(this.serverPlayersById.values()),
        }
      : {
          ...base,
          serverTime,
          players: Array.from(this.serverPlayersById.values()),
        };
  }

  private publishMergedServerSnapshot(): void {
    const base = this.serverSnapshot;
    if (!base) return;

    let players = base.players;
    let studyHub = base.studyHub ?? null;

    if (this.localBotSim && this.localBotSim.players.size > 0) {
      const botSnap = this.localBotSim.getSnapshot(Date.now());
      if (botSnap.players.length > 0) {
        players = base.players.concat(botSnap.players);
      }
      if (!studyHub && botSnap.studyHub) {
        studyHub = botSnap.studyHub;
      }
    }

    // Offload spatial voting counts to the client so the thin Go server never loops per-tick.
    let votingZone = base.votingZone;
    if (votingZone.active) {
      const [cx, , cz] = votingZone.center;
      const rSq = votingZone.radius * votingZone.radius;
      let agree = 0;
      let disagree = 0;
      for (let i = 0; i < players.length; i++) {
        const p = players[i];
        if (p.studying) continue;
        const dx = p.pos[0] - cx;
        const dz = p.pos[2] - cz;
        if (dx * dx + dz * dz <= rSq) {
          if (p.pos[0] < cx) agree += 1;
          else disagree += 1;
        }
      }
      votingZone = { ...votingZone, agreeCount: agree, disagreeCount: disagree };
    }

    const merged: RoomStateSnapshot = {
      ...base,
      players,
      studyHub,
      votingZone,
    };
    this.latestSnapshot = merged;
    this.emitSnapshot(merged);
  }

  private ensureLocalBotSim(): RoomSimulation | null {
    if (this.localBotSim) return this.localBotSim;
    const base = this.serverSnapshot;
    if (!base) return null;

    const localPlayer = this.playerId ? this.serverPlayersById.get(this.playerId) : undefined;
    const center: [number, number, number] = localPlayer
      ? [localPlayer.pos[0], localPlayer.pos[1], localPlayer.pos[2]]
      : [0, 0, 0];

    this.localBotSim = new RoomSimulation({
      roomCode: base.roomCode,
      spaceSlug: base.spaceSlug,
      isPublic: base.isPublic,
      spawnCenter: center,
    });
    this.localBotLastTickAt = Date.now();
    this.localBotTimer = window.setInterval(() => {
      if (!this.localBotSim || this.localBotSim.players.size === 0) return;
      if (typeof document !== 'undefined' && document.hidden) {
        this.localBotLastTickAt = Date.now();
        return;
      }
      const now = Date.now();
      const dtSec = Math.max(0.016, Math.min(0.25, (now - this.localBotLastTickAt) / 1000));
      this.localBotLastTickAt = now;
      const events = this.localBotSim.step(dtSec, now);
      this.publishMergedServerSnapshot();
      if (events.length > 0) {
        this.emitEvents(events);
      }
    }, SANDBOX_TICK_MS);

    return this.localBotSim;
  }

  private stopLocalBotSim(): void {
    if (this.localBotTimer !== null) {
      window.clearInterval(this.localBotTimer);
      this.localBotTimer = null;
    }
    this.localBotSim = null;
  }

  private armSandboxFallbackTimer(): void {
    this.clearFallbackTimer();
    this.fallbackTimer = window.setTimeout(() => {
      this.fallbackTimer = null;
      if (!this.hasJoinedWs && this.pendingJoin && !this.sandbox) {
        this.activateLocalSandbox(this.pendingJoin);
      }
    }, SANDBOX_FALLBACK_TIMEOUT_MS);
  }

  private handlePreJoinSocketFailure(): void {
    this.clearFallbackTimer();
    if (this.pendingJoin && !this.sandbox) {
      this.activateLocalSandbox(this.pendingJoin);
    } else {
      this.setStatus('disconnected');
    }
  }

  private activateLocalSandbox(params: JoinRoomParams): void {
    this.clearTimers();

    if (this.ws) {
      const stale = this.ws;
      this.ws = null;
      try {
        stale.close();
      } catch {}
    }

    const roomCode =
      params.roomCode?.trim().toUpperCase() ||
      `LOCAL-${Math.floor(100 + Math.random() * 900)}`;

    const sim = new RoomSimulation({
      roomCode,
      spaceSlug: params.spaceSlug,
      isPublic: params.mode === 'public',
      spawnCenter: params.spawnPos ?? [0, 0, 0],
    });

    const localId = 'local_player';
    sim.addPlayer({
      id: localId,
      name: params.name,
      role: params.role ?? 'member',
      characterId: params.characterId,
      pos: params.spawnPos,
    });

    this.sandbox = sim;
    this.playerId = localId;
    this.sandboxLastTickAt = Date.now();
    this.setStatus('sandbox');

    const initialSnap = sim.getSnapshot(this.sandboxLastTickAt);
    this.latestSnapshot = initialSnap;
    this.emitSnapshot(initialSnap);

    const summary = sim.getSummary();
    this.publicRooms = [summary];
    for (const listener of this.publicRoomListeners) {
      listener(this.publicRooms);
    }

    this.sandboxTimer = window.setInterval(() => {
      this.tickSandbox();
    }, SANDBOX_TICK_MS);
  }

  private tickSandbox(): void {
    if (!this.sandbox) return;
    if (typeof document !== 'undefined' && document.hidden) {
      this.sandboxLastTickAt = Date.now();
      return;
    }
    const now = Date.now();
    const dtSec = Math.max(0.016, Math.min(0.25, (now - this.sandboxLastTickAt) / 1000));
    this.sandboxLastTickAt = now;

    const events = this.sandbox.step(dtSec, now);
    const snap = this.sandbox.getSnapshot(now);
    this.latestSnapshot = snap;
    this.emitSnapshot(snap);
    if (events.length > 0) {
      this.emitEvents(events);
    }
  }

  private emitSandboxUpdate(): void {
    if (!this.sandbox) return;
    const now = Date.now();
    const events = this.sandbox.step(0, now);
    const snap = this.sandbox.getSnapshot(now);
    this.latestSnapshot = snap;
    this.emitSnapshot(snap);
    if (events.length > 0) {
      this.emitEvents(events);
    }
  }

  private stopSandbox(): void {
    if (this.sandboxTimer !== null) {
      window.clearInterval(this.sandboxTimer);
      this.sandboxTimer = null;
    }
    this.sandbox = null;
  }

  private detachAndCloseWs(): void {
    const ws = this.ws;
    if (!ws) return;
    this.ws = null;
    ws.onopen = null;
    ws.onmessage = null;
    ws.onerror = null;
    ws.onclose = null;
    try {
      ws.close();
    } catch {}
  }

  private scheduleReconnect(): void {
    this.clearReconnectTimer();
    if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      this.setStatus('disconnected');
      for (const listener of this.errorListeners) {
        listener({
          code: 'RECONNECT_EXHAUSTED',
          message: 'Connection lost after maximum retry attempts.',
        });
      }
      return;
    }
    const baseDelay = Math.min(15_000, 1000 * Math.pow(2, this.reconnectAttempts));
    // Full jitter prevents thundering-herd reconnect storms when many users drop at once
    const delayMs = Math.round(baseDelay * (0.65 + Math.random() * 0.7));
    this.reconnectAttempts += 1;
    this.setStatus('reconnecting');

    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.intentionalLeave && !this.sandbox) {
        this.connect();
      }
    }, delayMs);
  }

  private emitSnapshot(snapshot: RoomStateSnapshot): void {
    for (const listener of this.snapshotListeners) {
      listener(snapshot, this.playerId);
    }
  }

  private emitEvents(events: RoomEvent[]): void {
    for (const listener of this.eventListeners) {
      listener(events);
    }
  }

  private setStatus(next: RoomConnectionStatus): void {
    if (this.status === next) return;
    this.status = next;
    for (const listener of this.connectionListeners) {
      listener(next);
    }
  }

  private clearFallbackTimer(): void {
    if (this.fallbackTimer !== null) {
      window.clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private clearTimers(): void {
    this.clearFallbackTimer();
    this.clearReconnectTimer();
    this.hasPendingMove = false;
    if (this.moveThrottleTimer !== null) {
      window.clearTimeout(this.moveThrottleTimer);
      this.moveThrottleTimer = null;
    }
  }
}
