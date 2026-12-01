import { RoomSimulation } from '../../shared/simulation/RoomSimulation';
import type {
  AvatarAnimState,
  CharacterId,
  ClientMessage,
  CombineFormId,
  EmoteId,
  GlassesId,
  HatId,
  HeldId,
  InteractionId,
  LocomotionMode,
  PlayerRole,
  RoomEvent,
  RoomStateSnapshot,
  RoomSummary,
  ServerMessage,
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

const MOVE_THROTTLE_MS = 50; // ~20 Hz
const SANDBOX_FALLBACK_TIMEOUT_MS = 1200;
const SANDBOX_TICK_MS = 100; // 10 Hz local tick

export class RoomClient {
  private ws: WebSocket | null = null;
  private status: RoomConnectionStatus = 'disconnected';
  private playerId: string | null = null;
  private latestSnapshot: RoomStateSnapshot | null = null;
  private publicRooms: RoomSummary[] = [];

  private hasJoinedWs = false;
  private intentionalLeave = false;
  private pendingJoin: JoinRoomParams | null = null;
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;
  private fallbackTimer: number | null = null;

  // Move throttling state
  private lastMoveSentAt = 0;
  private pendingMove: {
    pos: [number, number, number];
    vel: [number, number];
    facing: -1 | 1;
    animState?: AvatarAnimState;
  } | null = null;
  private moveThrottleTimer: number | null = null;

  // Local offline / static-preview sandbox simulation
  private sandbox: RoomSimulation | null = null;
  private sandboxTimer: number | null = null;
  private sandboxLastTickAt = 0;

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
    const wsUrl = `${protocol}//${window.location.host}/ws`;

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

    socket.onmessage = (event: MessageEvent) => {
      if (this.ws !== socket) return;
      if (typeof event.data !== 'string') return;
      let msg: ServerMessage;
      try {
        msg = JSON.parse(event.data) as ServerMessage;
      } catch {
        return;
      }
      this.handleServerMessage(msg);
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
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }
    this.snapshotListeners.clear();
    this.eventListeners.clear();
    this.publicRoomListeners.clear();
    this.connectionListeners.clear();
    this.errorListeners.clear();
  }

  // --- ClientMessage Actions ---

  public joinRoom(params: JoinRoomParams): void {
    this.intentionalLeave = false;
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
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }
    this.connect();
  }

  public leaveRoom(): void {
    this.intentionalLeave = true;
    this.pendingJoin = null;
    this.hasJoinedWs = false;
    this.clearTimers();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendWsMessage({ type: 'leave_room' });
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }

    this.stopSandbox();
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

    const payload = {
      pos: [pos[0], pos[1], pos[2]] as [number, number, number],
      vel: [vel[0], vel[1]] as [number, number],
      facing,
      animState,
    };

    const now = performance.now();
    const elapsed = now - this.lastMoveSentAt;
    if (elapsed >= MOVE_THROTTLE_MS) {
      this.flushMoveInput(payload);
      return;
    }

    this.pendingMove = payload;
    if (this.moveThrottleTimer === null) {
      this.moveThrottleTimer = window.setTimeout(() => {
        this.moveThrottleTimer = null;
        if (this.pendingMove) {
          const next = this.pendingMove;
          this.pendingMove = null;
          this.flushMoveInput(next);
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
    this.sendWsMessage({ type: 'bot_control', action, count });
  }

  // --- Internal Helpers ---

  private flushMoveInput(payload: {
    pos: [number, number, number];
    vel: [number, number];
    facing: -1 | 1;
    animState?: AvatarAnimState;
  }): void {
    this.lastMoveSentAt = performance.now();
    this.sendWsMessage({
      type: 'move_input',
      pos: payload.pos,
      vel: payload.vel,
      facing: payload.facing,
      animState: payload.animState,
    });
  }

  private sendWsMessage(msg: ClientMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    try {
      this.ws.send(JSON.stringify(msg));
    } catch {}
  }

  private handleServerMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 'joined_room': {
        this.clearFallbackTimer();
        this.hasJoinedWs = true;
        this.playerId = msg.playerId;
        this.latestSnapshot = msg.snapshot;
        this.setStatus('connected');
        this.emitSnapshot(msg.snapshot);
        break;
      }
      case 'room_snapshot': {
        this.latestSnapshot = msg.snapshot;
        this.emitSnapshot(msg.snapshot);
        if (msg.events.length > 0) {
          this.emitEvents(msg.events);
        }
        break;
      }
      case 'public_rooms': {
        this.publicRooms = msg.rooms;
        for (const listener of this.publicRoomListeners) {
          listener(msg.rooms);
        }
        break;
      }
      case 'error': {
        for (const listener of this.errorListeners) {
          listener({ code: msg.code, message: msg.message });
        }
        break;
      }
      case 'pong': {
        break;
      }
    }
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

  private scheduleReconnect(): void {
    this.clearReconnectTimer();
    const delayMs = Math.min(15_000, 1000 * Math.pow(2, this.reconnectAttempts));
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
    if (this.moveThrottleTimer !== null) {
      window.clearTimeout(this.moveThrottleTimer);
      this.moveThrottleTimer = null;
    }
  }
}
