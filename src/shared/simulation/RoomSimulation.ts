import { PIXEL_CHARACTERS } from '../data/pixelCharacters';
import { detectComboKeyword, detectQuickVoteTag } from '../i18n/roomI18n';
import { censorProfanity, sanitizeUserText } from '../moderation/profanityFilter';
import { applySpiritInteraction, InteractionExecutionContext } from './interactionLogic';
import {
  ACCESSORY_OPTIONS,
  AccessoryState,
  ActiveMicroEvent,
  AvatarAnimState,
  CharacterId,
  CombineFormId,
  CombineOffer,
  ComboKeywordType,
  EmoteId,
  FloorSticker,
  InteractionId,
  LocomotionMode,
  PlayerRole,
  PowerUpType,
  RoomEvent,
  RoomStateSnapshot,
  RoomSummary,
  SpiritPlayerState,
  StickerId,
  VibeMetrics,
  VotingZoneState,
} from '../types/multiplayer';

export const PLAYER_COLLISION_RADIUS = 0.95;
export const PLAYER_COLLISION_HEIGHT = 2.2;
export const INTERACTION_MAX_VERTICAL_GAP = 4.2;
export const SPATIAL_GRID_CELL_SIZE = 2.5;
export const BOOP_COOLDOWN_MS = 1500;
export const CONTAGION_RADIUS = 6.5;
export const CONTAGION_DELAY_MS = 650;
export const COMBO_WINDOW_MS = 3000;
export const COMBO_COOLDOWN_MS = 8000;
export const COMBO_MIN_PARTICIPANTS = 5;
export const STICKER_TTL_MS = 30_000;
export const STICKER_MAX_PER_OWNER = 5;
export const MICRO_EVENT_INTERVAL_MS = 15 * 60 * 1000;
export const MICRO_EVENT_CLAIM_RADIUS = 2.2;
export const MICRO_EVENT_CLAIM_HEIGHT = 2.8;
export const MICRO_EVENT_SERVER_VERTICAL_TOLERANCE = 5.0;
export const POWERUP_DURATION_MS = 20_000;
export const COMBINE_RANGE = 8.0;
const MAX_SIM_COORD = 5000;
const MAX_SIM_VEL = 120;

function clampFinite(value: number, minVal: number, maxVal: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(minVal, Math.min(maxVal, value));
}

/**
 * Computes visual proximity emphasis factor based on 3D/XZ distance in meters.
 * <= 8m -> 1.0, 8..24m -> smoothstep down to 0.22, > 24m -> 0.15.
 */
export function computeProximityFactor(dist: number): number {
  if (!Number.isFinite(dist) || dist <= 8) return 1.0;
  if (dist <= 24) {
    const t = (dist - 8) / 16;
    const smooth = t * t * (3 - 2 * t);
    return 1.0 - 0.78 * smooth;
  }
  return 0.15;
}

/**
 * Computes spatial audio gain based on distance in meters.
 * <= 4m -> 1.0, 4..24m -> smooth falloff to 0.0, >= 24m -> 0.0.
 */
export function computeAudioProximityGain(dist: number): number {
  if (!Number.isFinite(dist) || dist <= 4) return 1.0;
  if (dist >= 24) return 0.0;
  const t = (dist - 4) / 20;
  const smooth = t * t * (3 - 2 * t);
  return Math.max(0, 1.0 - smooth);
}

export interface RoomSimulationOptions {
  roomCode: string;
  spaceSlug: string;
  isPublic: boolean;
  spawnCenter?: [number, number, number];
  nowMs?: number;
}

export interface AddPlayerInput {
  id: string;
  name: string;
  role?: PlayerRole;
  characterId: CharacterId;
  isBot?: boolean;
  pos?: [number, number, number];
  locomotion?: LocomotionMode;
  nowMs?: number;
}

interface BotMeta {
  targetX: number;
  targetZ: number;
  nextDecisionAt: number;
  speed: number;
}

interface ComboEntry {
  playerId: string;
  timestamp: number;
}

const BOT_NAMES = [
  'Mèo_Bot',
  'Capy_Bot',
  'Cheems_Bot',
  'Vịt_Bot',
  'Shiba_Bot',
  'Qilin_Bot',
  'Long_Bot',
  'Cáo_Bot',
  'Phượng_Bot',
  'Tài_Bot',
  'Pixel_Bot',
  'Bongo_Bot',
];

const MICRO_EVENT_REWARDS: Record<ActiveMicroEvent['kind'], PowerUpType> = {
  tangerine: 'aura',
  mystery_box: 'giant',
  knife_duck: 'speed',
};

const MICRO_EVENT_KINDS: ActiveMicroEvent['kind'][] = ['tangerine', 'mystery_box', 'knife_duck'];

/** Height above the first studier's feet where the study hub forms. */
export const STUDY_HUB_HEIGHT = 13;
const STUDY_RISE_RATE = 2.4;
const STUDY_SLOT_SPACING = 2.1;
const STUDY_MAX_BOTS_PER_TOGGLE = 2;

/**
 * Deterministic floating slot for the Nth studier around the sky hub:
 * index 0 sits at the center, the rest spiral outward (golden angle) so crowds stay compact.
 */
export function computeStudySlot(
  index: number,
  hub: [number, number, number],
  nowMs: number,
  out: [number, number, number] = [0, 0, 0],
): [number, number, number] {
  const angle = index * 2.39996;
  const radius = index === 0 ? 0 : STUDY_SLOT_SPACING * Math.sqrt(index);
  const bob = Math.sin(nowMs * 0.0011 + index * 1.7) * 0.22;
  out[0] = hub[0] + Math.cos(angle) * radius;
  out[1] = hub[1] + bob + (index % 2 === 0 ? 0 : 0.35);
  out[2] = hub[2] + Math.sin(angle) * radius;
  return out;
}

/** Aura power for the whole study crowd: grows with every extra studier (Super Saiyan style). */
export function computeStudyAuraPower(studierCount: number): number {
  if (studierCount <= 0) return 0;
  return Math.min(2.4, 0.35 + 0.3 * (studierCount - 1));
}

function reflectBounce(val: number, minV: number, maxV: number): number {
  const span = maxV - minV;
  if (span <= 0) return minV;
  const period = 2 * span;
  let m = (val - minV) % period;
  if (m < 0) m += period;
  return m <= span ? minV + m : maxV - (m - span);
}

/**
 * Computes the deterministic bouncing position of a micro-event inside [-18, 18]
 * in O(1), matching the Go thin server's EvalMicroEventPos so clients can animate
 * micro-events at 60 FPS without server physics ticks.
 */
export function evaluateMicroEventPos(
  ev: ActiveMicroEvent,
  nowMs: number,
): [number, number, number] {
  const dtSec = (nowMs - ev.startedAt) / 1000;
  if (!Number.isFinite(dtSec) || dtSec <= 0) {
    return [ev.pos[0], ev.pos[1], ev.pos[2]];
  }
  const x = reflectBounce(ev.pos[0] + ev.vel[0] * dtSec, -18, 18);
  const z = reflectBounce(ev.pos[2] + ev.vel[1] * dtSec, -18, 18);
  return [x, ev.pos[1], z];
}

export class RoomSimulation {
  public readonly roomCode: string;
  public readonly spaceSlug: string;
  public readonly isPublic: boolean;
  public silentMode = false;
  public roleSwapMode = false;
  public magnifyEmotes = false;
  public votingZone: VotingZoneState;
  public vibeMetrics: VibeMetrics = { vibeScore: 25, totalBoops: 0, totalCombos: 0 };
  public players = new Map<string, SpiritPlayerState>();
  public stickers: FloorSticker[] = [];
  public microEvent: ActiveMicroEvent | null = null;
  public combineOffers: CombineOffer[] = [];
  public spawnCenter: [number, number, number];
  public studyHub: [number, number, number] | null = null;

  private studyReturnPos = new Map<string, [number, number, number]>();
  private currentNowMs: number;
  private lastMicroEventAt: number;
  private seqCounter = 0;
  private comboCooldownUntil = 0;
  private pairCooldowns = new Map<string, number>();
  private knockbackVel = new Map<string, [number, number]>();
  private contagionImmuneUntil = new Map<string, number>();
  private comboWindow = new Map<ComboKeywordType, ComboEntry[]>();
  private botMeta = new Map<string, BotMeta>();
  private readonly spatialGrid = new Map<number, SpiritPlayerState[]>();
  private readonly tmpNewlyInfected: Array<{ player: SpiritPlayerState; emoteId: EmoteId }> = [];
  private readonly tmpComboPlayerIds = new Set<string>();
  private readonly tmpStudiers: SpiritPlayerState[] = [];
  private readonly tmpStudySlot: [number, number, number] = [0, 0, 0];
  private readonly pendingEvents: RoomEvent[] = [];
  private readonly interactionCtx: InteractionExecutionContext = {
    players: this.players,
    knockbackVel: this.knockbackVel,
    pendingEvents: this.pendingEvents,
    bumpVibe: (delta) => this.bumpVibe(delta),
    sendEmote: (pid, emoteId, magnified, ts) => this.sendEmote(pid, emoteId, magnified, ts),
  };

  private pruneExpiredInPlace<T extends { expiresAt: number }>(items: T[], nowMs: number): void {
    const len = items.length;
    if (len === 0) return;
    let write = 0;
    for (let i = 0; i < len; i++) {
      const item = items[i];
      if (nowMs < item.expiresAt) {
        if (write !== i) items[write] = item;
        write += 1;
      }
    }
    if (write !== len) items.length = write;
  }

  private cellKey(cx: number, cz: number): number {
    return (cx + 32768) * 65536 + (cz + 32768);
  }

  constructor(options: RoomSimulationOptions) {
    this.roomCode = options.roomCode;
    this.spaceSlug = options.spaceSlug;
    this.isPublic = options.isPublic;
    this.spawnCenter = options.spawnCenter ? [...options.spawnCenter] : [0, 0, 0];
    this.currentNowMs = options.nowMs ?? Date.now();
    this.lastMicroEventAt = this.currentNowMs;
    this.votingZone = {
      active: false,
      center: [...this.spawnCenter],
      radius: 10,
      question: '',
      agreeLabel: '',
      disagreeLabel: '',
      agreeCount: 0,
      disagreeCount: 0,
      quickVoteAgree: 0,
      quickVoteDisagree: 0,
    };
  }

  private resolveNow(nowMs?: number): number {
    if (typeof nowMs === 'number') {
      this.currentNowMs = nowMs;
    }
    return this.currentNowMs;
  }

  private nextId(prefix: string): string {
    this.seqCounter += 1;
    return `${prefix}_${this.seqCounter}`;
  }

  private bumpVibe(delta: number): void {
    this.vibeMetrics.vibeScore = Math.max(0, Math.min(100, this.vibeMetrics.vibeScore + delta));
  }

  public addPlayer(input: AddPlayerInput): SpiritPlayerState {
    const now = this.resolveNow(input.nowMs);
    const index = this.players.size;
    let spawnPos: [number, number, number];

    if (input.pos) {
      spawnPos = [input.pos[0], input.pos[1], input.pos[2]];
    } else if (index === 0) {
      spawnPos = [this.spawnCenter[0], this.spawnCenter[1], this.spawnCenter[2]];
    } else {
      const angle = (index * 2.39996) % (Math.PI * 2);
      const radius = 2.4 + (index % 3) * 0.7;
      spawnPos = [
        this.spawnCenter[0] + Math.cos(angle) * radius,
        this.spawnCenter[1],
        this.spawnCenter[2] + Math.sin(angle) * radius,
      ];
    }

    const player: SpiritPlayerState = {
      id: input.id,
      name: sanitizeUserText(input.name, 20, 'Spirit'),
      role: input.role ?? 'member',
      isBot: input.isBot ?? false,
      characterId: input.characterId,
      locomotion: input.locomotion ?? 'walk',
      accessories: {
        hat: 'none',
        glasses: 'none',
        held: 'none',
        statusSign: '',
      },
      combinedForm: null,
      combinedWithId: null,
      powerUp: null,
      pos: spawnPos,
      vel: [0, 0],
      facing: 1,
      animState: 'idle',
      actionUntil: 0,
      boopCooldownUntil: 0,
      activeEmote: null,
      activeChat: null,
      activeInteraction: null,
      pendingContagion: null,
      joinedAt: now,
    };

    this.players.set(player.id, player);
    if (this.votingZone.active) {
      this.recomputeSpatialVotes();
    }
    return player;
  }

  public removePlayer(id: string): boolean {
    const existing = this.players.get(id);
    if (!existing) return false;

    if (existing.combinedWithId) {
      const partner = this.players.get(existing.combinedWithId);
      if (partner && partner.combinedWithId === id) {
        partner.combinedWithId = null;
        partner.combinedForm = null;
      }
    }

    this.players.delete(id);
    this.studyReturnPos.delete(id);
    this.refreshStudyHub();
    this.botMeta.delete(id);
    this.knockbackVel.delete(id);
    this.contagionImmuneUntil.delete(id);
    this.combineOffers = this.combineOffers.filter((o) => o.fromId !== id && o.toId !== id);

    for (const key of this.pairCooldowns.keys()) {
      if (key.startsWith(`${id}|`) || key.endsWith(`|${id}`)) {
        this.pairCooldowns.delete(key);
      }
    }

    if (this.votingZone.active) {
      this.recomputeSpatialVotes();
    }
    return true;
  }

  public applyMoveInput(
    id: string,
    pos: [number, number, number],
    vel: [number, number],
    facing: -1 | 1,
    animState?: AvatarAnimState,
    nowMs?: number,
  ): void {
    const now = this.resolveNow(nowMs);
    const player = this.players.get(id);
    if (!player) return;

    if (player.studying) {
      // Lifted into the sky hub: the server owns position until the player unlocks.
      player.facing = facing;
      return;
    }

    const safeX = clampFinite(pos[0], -MAX_SIM_COORD, MAX_SIM_COORD, player.pos[0]);
    const safeY = clampFinite(pos[1], -MAX_SIM_COORD, MAX_SIM_COORD, player.pos[1]);
    const safeZ = clampFinite(pos[2], -MAX_SIM_COORD, MAX_SIM_COORD, player.pos[2]);
    const safeVx = clampFinite(vel[0], -MAX_SIM_VEL, MAX_SIM_VEL, 0);
    const safeVz = clampFinite(vel[1], -MAX_SIM_VEL, MAX_SIM_VEL, 0);

    const dx = safeX - player.pos[0];
    const dz = safeZ - player.pos[2];
    const distMoved = Math.hypot(dx, dz);
    const speed = Math.hypot(safeVx, safeVz);

    if (player.pendingContagion && (speed > 0.4 || distMoved > 0.25)) {
      player.pendingContagion = null;
      this.contagionImmuneUntil.set(id, now + 1500);
    }

    player.pos = [safeX, safeY, safeZ];
    player.vel = [safeVx, safeVz];
    player.facing = facing === -1 ? -1 : 1;

    if (now < player.actionUntil && player.animState === 'action') {
      return;
    }
    if (now < player.boopCooldownUntil && player.animState === 'boop') {
      return;
    }

    if (animState) {
      player.animState = animState;
    } else {
      player.animState = speed > 0.05 ? 'walk' : 'idle';
    }
  }

  private refreshStudyHub(): void {
    for (const p of this.players.values()) {
      if (p.studying) return;
    }
    this.studyHub = null;
  }

  private fillStudiers(out: SpiritPlayerState[]): SpiritPlayerState[] {
    out.length = 0;
    for (const p of this.players.values()) {
      if (p.studying) out.push(p);
    }
    if (out.length > 1) {
      out.sort(
        (a, b) =>
          (a.studyingSince ?? 0) - (b.studyingSince ?? 0) ||
          (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
      );
    }
    return out;
  }

  public getStudiers(): SpiritPlayerState[] {
    return this.fillStudiers([]);
  }

  /**
   * Finds the centroid of the densest 10m x 10m crowd cluster in the room so Focus Lock
   * (`studyHub`) anchors accurately above where the most people are gathered.
   */
  public computeDensestCrowdCenter(fallback: [number, number, number]): [number, number, number] {
    if (this.players.size < 3) return [fallback[0], fallback[1], fallback[2]];
    const cellSize = 10;
    const buckets = new Map<string, { count: number; sumX: number; sumY: number; sumZ: number }>();
    let best: { count: number; sumX: number; sumY: number; sumZ: number } | null = null;

    for (const p of this.players.values()) {
      const cx = Math.floor(p.pos[0] / cellSize);
      const cz = Math.floor(p.pos[2] / cellSize);
      const key = `${cx},${cz}`;
      let b = buckets.get(key);
      if (!b) {
        b = { count: 0, sumX: 0, sumY: 0, sumZ: 0 };
        buckets.set(key, b);
      }
      b.count++;
      b.sumX += p.pos[0];
      b.sumY += p.pos[1];
      b.sumZ += p.pos[2];
      if (!best || b.count > best.count) {
        best = b;
      }
    }

    if (!best || best.count < 2) return [fallback[0], fallback[1], fallback[2]];
    return [best.sumX / best.count, best.sumY / best.count, best.sumZ / best.count];
  }

  public setStudying(id: string, studying: boolean, nowMs?: number): void {
    const now = this.resolveNow(nowMs);
    const player = this.players.get(id);
    if (!player) return;
    if (Boolean(player.studying) === studying) return;

    if (studying) {
      this.studyReturnPos.set(id, [player.pos[0], player.pos[1], player.pos[2]]);
      if (!this.studyHub) {
        const dense = this.computeDensestCrowdCenter(player.pos);
        this.studyHub = [dense[0], Math.max(dense[1], player.pos[1]) + STUDY_HUB_HEIGHT, dense[2]];
      }
      player.studying = true;
      player.studyingSince = now;
      player.vel = [0, 0];
      player.animState = 'idle';
      player.pendingContagion = null;
      this.knockbackVel.delete(id);
      this.bumpVibe(1);
    } else {
      const back = this.studyReturnPos.get(id);
      player.studying = false;
      player.studyingSince = undefined;
      this.studyReturnPos.delete(id);
      if (back) {
        player.pos = [back[0], back[1], back[2]];
      }
      player.vel = [0, 0];
      player.animState = 'idle';
      this.refreshStudyHub();
    }
  }

  /** Test helper for solo users: add 2 more studying bots; when all bots study, release them all. */
  public toggleBotsStudy(nowMs?: number): void {
    const now = this.resolveNow(nowMs);
    const bots = Array.from(this.players.values()).filter((p) => p.isBot);
    const idle = bots.filter((b) => !b.studying);
    if (idle.length === 0) {
      for (const b of bots) this.setStudying(b.id, false, now);
      return;
    }
    for (const b of idle.slice(0, STUDY_MAX_BOTS_PER_TOGGLE)) {
      this.setStudying(b.id, true, now);
    }
  }

  private stepStudy(dtSec: number, nowMs: number): void {
    if (!this.studyHub) return;
    const studiers = this.fillStudiers(this.tmpStudiers);
    if (studiers.length === 0) {
      this.studyHub = null;
      return;
    }
    const k = dtSec > 0 ? 1 - Math.exp(-STUDY_RISE_RATE * dtSec) : 1;
    for (let i = 0; i < studiers.length; i++) {
      const p = studiers[i];
      const slot = computeStudySlot(i, this.studyHub, nowMs, this.tmpStudySlot);
      p.pos[0] += (slot[0] - p.pos[0]) * k;
      p.pos[1] += (slot[1] - p.pos[1]) * k;
      p.pos[2] += (slot[2] - p.pos[2]) * k;
      p.vel[0] = 0;
      p.vel[1] = 0;
      if (nowMs >= p.actionUntil) p.animState = 'idle';
    }
    studiers.length = 0;
  }

  public triggerAction(id: string, nowMs?: number): void {
    const now = this.resolveNow(nowMs);
    const player = this.players.get(id);
    if (!player) return;
    player.animState = 'action';
    player.actionUntil = now + 900;
    this.bumpVibe(1);
  }

  public triggerInteraction(id: string, interactionId: InteractionId, nowMs?: number): void {
    const now = this.resolveNow(nowMs);
    applySpiritInteraction(id, interactionId, now, this.interactionCtx);
  }

  public changeCharacter(id: string, charId: CharacterId): void {
    const player = this.players.get(id);
    if (!player) return;
    player.characterId = charId;
  }

  public sendChat(
    id: string,
    text: string,
    nowMs?: number,
  ): { voteTag: 'agree' | 'disagree' | null; comboKeyword: 'deal' | 'fire' | 'rip' | null } | null {
    const now = this.resolveNow(nowMs);
    const player = this.players.get(id);
    if (!player) return null;

    // eslint-disable-next-line no-control-regex
    const trimmed = text.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 140);
    if (!trimmed) return null;

    const voteTag = detectQuickVoteTag(trimmed);
    const comboKeyword = detectComboKeyword(trimmed);
    const safeText = censorProfanity(trimmed);
    const ttl = this.silentMode ? 2800 : 5000;

    player.activeChat = {
      text: safeText,
      voteTag,
      expiresAt: now + ttl,
    };

    if (voteTag === 'agree') {
      this.votingZone.quickVoteAgree += 1;
    } else if (voteTag === 'disagree') {
      this.votingZone.quickVoteDisagree += 1;
    }

    if (comboKeyword) {
      this.recordComboParticipation(comboKeyword, id, now);
    }

    this.bumpVibe(1);
    return { voteTag, comboKeyword };
  }

  public sendEmote(id: string, emoteId: EmoteId, magnified?: boolean, nowMs?: number): void {
    const now = this.resolveNow(nowMs);
    const player = this.players.get(id);
    if (!player) return;

    const isContagious = emoteId === 'zzz' || emoteId === 'dance';
    const isMagnified = Boolean(magnified || this.magnifyEmotes);

    player.activeEmote = {
      id: emoteId,
      magnified: isMagnified,
      expiresAt: now + 3500,
      contagious: isContagious,
    };
    player.pendingContagion = null;

    this.recordComboParticipation(emoteId, id, now);
    this.bumpVibe(1);

    if (isContagious) {
      this.spreadContagionFrom(player, emoteId, now);
    }
  }

  public declineContagion(id: string, nowMs?: number): void {
    const now = this.resolveNow(nowMs);
    const player = this.players.get(id);
    if (!player) return;
    player.pendingContagion = null;
    this.contagionImmuneUntil.set(id, now + 1500);
  }

  public updateAccessories(id: string, partial: Partial<AccessoryState>): void {
    const player = this.players.get(id);
    if (!player) return;

    if (partial.hat !== undefined) player.accessories.hat = partial.hat;
    if (partial.glasses !== undefined) player.accessories.glasses = partial.glasses;
    if (partial.held !== undefined) player.accessories.held = partial.held;
    if (partial.statusSign !== undefined) {
      player.accessories.statusSign = sanitizeUserText(partial.statusSign, 32);
    }
  }

  public setLocomotion(id: string, mode: LocomotionMode): void {
    const player = this.players.get(id);
    if (!player) return;
    player.locomotion = mode;
  }

  public placeSticker(
    id: string,
    stickerId: StickerId,
    pos: [number, number, number],
    nowMs?: number,
    yaw?: number,
  ): FloorSticker | null {
    const now = this.resolveNow(nowMs);
    const player = this.players.get(id);
    if (!player) return null;

    // Remove already expired stickers before checking quota
    this.stickers = this.stickers.filter((s) => now < s.expiresAt);

    const ownerStickers = this.stickers.filter((s) => s.ownerId === id);
    if (ownerStickers.length >= STICKER_MAX_PER_OWNER) {
      const oldestId = ownerStickers[0].id;
      this.stickers = this.stickers.filter((s) => s.id !== oldestId);
    }

    const sticker: FloorSticker = {
      id: this.nextId('stk'),
      stickerId,
      ownerId: id,
      ownerName: player.name,
      pos: [
        clampFinite(pos[0], -MAX_SIM_COORD, MAX_SIM_COORD, player.pos[0]),
        clampFinite(pos[1], -MAX_SIM_COORD, MAX_SIM_COORD, player.pos[1]),
        clampFinite(pos[2], -MAX_SIM_COORD, MAX_SIM_COORD, player.pos[2]),
      ],
      yaw: typeof yaw === 'number' && Number.isFinite(yaw) ? yaw : 0,
      createdAt: now,
      expiresAt: now + STICKER_TTL_MS,
    };

    this.stickers.push(sticker);
    this.bumpVibe(1);
    return sticker;
  }

  public toggleVotingZone(
    active: boolean,
    center?: [number, number, number],
    options?: { question?: string; agreeLabel?: string; disagreeLabel?: string },
  ): void {
    this.votingZone.active = active;
    if (center) {
      this.votingZone.center = [
        clampFinite(center[0], -MAX_SIM_COORD, MAX_SIM_COORD, this.spawnCenter[0]),
        clampFinite(center[1], -MAX_SIM_COORD, MAX_SIM_COORD, this.spawnCenter[1]),
        clampFinite(center[2], -MAX_SIM_COORD, MAX_SIM_COORD, this.spawnCenter[2]),
      ];
    }
    if (options) {
      if (typeof options.question === 'string') {
        const nextQuestion = sanitizeUserText(options.question, 96);
        if (nextQuestion !== this.votingZone.question) {
          this.votingZone.quickVoteAgree = 0;
          this.votingZone.quickVoteDisagree = 0;
        }
        this.votingZone.question = nextQuestion;
      }
      if (typeof options.agreeLabel === 'string') {
        this.votingZone.agreeLabel = sanitizeUserText(options.agreeLabel, 24);
      }
      if (typeof options.disagreeLabel === 'string') {
        this.votingZone.disagreeLabel = sanitizeUserText(options.disagreeLabel, 24);
      }
    }
    this.recomputeSpatialVotes();
  }

  public toggleSilentMode(silent: boolean): void {
    this.silentMode = silent;
  }

  public toggleRoleSwap(swap: boolean): void {
    this.roleSwapMode = swap;
  }

  public toggleMagnifyEmotes(mag: boolean): void {
    this.magnifyEmotes = mag;
  }

  public offerCombine(
    fromId: string,
    targetId?: string,
    formId?: CombineFormId,
    nowMs?: number,
  ): CombineOffer | null {
    const now = this.resolveNow(nowMs);
    const from = this.players.get(fromId);
    if (!from) return null;

    let target: SpiritPlayerState | undefined;
    if (targetId) {
      if (targetId === fromId) return null;
      target = this.players.get(targetId);
    } else {
      let bestDist = COMBINE_RANGE;
      for (const candidate of this.players.values()) {
        if (candidate.id === fromId) continue;
        const dy = candidate.pos[1] - from.pos[1];
        if (Math.abs(dy) > INTERACTION_MAX_VERTICAL_GAP) continue;
        const dist = Math.hypot(
          candidate.pos[0] - from.pos[0],
          dy,
          candidate.pos[2] - from.pos[2],
        );
        if (dist <= bestDist) {
          bestDist = dist;
          target = candidate;
        }
      }
    }

    if (!target) return null;

    const forms = ACCESSORY_OPTIONS.combineForms;
    const chosenForm: CombineFormId = formId ?? forms[this.seqCounter % forms.length];

    const offer: CombineOffer = {
      id: this.nextId('cmb'),
      fromId: from.id,
      fromName: from.name,
      toId: target.id,
      formId: chosenForm,
      expiresAt: now + 15_000,
    };

    this.combineOffers = this.combineOffers.filter(
      (o) => !(o.fromId === from.id && o.toId === target.id),
    );

    if (target.isBot) {
      this.applyCombine(from, target, chosenForm, now);
      return offer;
    }

    this.combineOffers.push(offer);
    return offer;
  }

  public acceptCombine(playerId: string, offerId: string, nowMs?: number): boolean {
    const now = this.resolveNow(nowMs);
    const offerIndex = this.combineOffers.findIndex(
      (o) => o.id === offerId && o.toId === playerId && o.expiresAt > now,
    );
    if (offerIndex === -1) return false;

    const [offer] = this.combineOffers.splice(offerIndex, 1);
    const from = this.players.get(offer.fromId);
    const to = this.players.get(offer.toId);
    if (!from || !to) return false;

    this.applyCombine(from, to, offer.formId, now);
    return true;
  }

  public spawnMicroEvent(kind?: ActiveMicroEvent['kind'], nowMs?: number): ActiveMicroEvent {
    const now = this.resolveNow(nowMs);
    const chosenKind = kind ?? MICRO_EVENT_KINDS[this.seqCounter % MICRO_EVENT_KINDS.length];
    const reward = MICRO_EVENT_REWARDS[chosenKind];
    const offsetAngle = (this.seqCounter * 1.7) % (Math.PI * 2);
    const startX = Math.max(-14, Math.min(14, this.spawnCenter[0] + Math.cos(offsetAngle) * 7));
    const startZ = Math.max(-14, Math.min(14, this.spawnCenter[2] + Math.sin(offsetAngle) * 7));

    const event: ActiveMicroEvent = {
      id: this.nextId('mev'),
      kind: chosenKind,
      pos: [startX, this.spawnCenter[1], startZ],
      vel: [2.4 * Math.cos(offsetAngle + 0.8), 2.4 * Math.sin(offsetAngle + 0.8)],
      reward,
      startedAt: now,
      expiresAt: now + 45_000,
    };

    this.microEvent = event;
    this.lastMicroEventAt = now;
    return event;
  }

  public spawnBots(count: number, nowMs?: number): SpiritPlayerState[] {
    const now = this.resolveNow(nowMs);
    const safeCount = Math.max(1, Math.min(20, Math.floor(count)));
    const spawned: SpiritPlayerState[] = [];
    const roles: PlayerRole[] = ['host', 'member', 'intern'];
    const existingBotCount = Array.from(this.players.values()).filter((p) => p.isBot).length;

    for (let i = 0; i < safeCount; i++) {
      const idx = existingBotCount + i;
      const charSpec = PIXEL_CHARACTERS[idx % PIXEL_CHARACTERS.length];
      const useSpiral = existingBotCount + safeCount > 12;
      const angle = useSpiral
        ? idx * 2.39996
        : (i / safeCount) * Math.PI * 2 + (idx % 3) * 0.25;
      const radius = useSpiral
        ? Math.min(220, Math.max(3.0, 2.2 * Math.sqrt(idx + 1)))
        : 3.0;
      const pos: [number, number, number] = [
        this.spawnCenter[0] + Math.cos(angle) * radius,
        this.spawnCenter[1],
        this.spawnCenter[2] + Math.sin(angle) * radius,
      ];
      const botId = this.nextId('bot');
      const botName = `${BOT_NAMES[idx % BOT_NAMES.length]}_${idx + 1}`;
      const bot = this.addPlayer({
        id: botId,
        name: botName,
        role: roles[idx % roles.length],
        characterId: charSpec.id,
        isBot: true,
        pos,
        nowMs: now,
      });

      this.botMeta.set(bot.id, {
        targetX: pos[0],
        targetZ: pos[2],
        nextDecisionAt: now + 600 + (i % 5) * 350,
        speed: 2.1 + (i % 3) * 0.35,
      });

      spawned.push(bot);
    }

    return spawned;
  }

  public clearBots(): void {
    const botIds: string[] = [];
    for (const player of this.players.values()) {
      if (player.isBot) botIds.push(player.id);
    }
    for (const id of botIds) {
      this.removePlayer(id);
    }
  }

  public triggerBotDomino(nowMs?: number): boolean {
    const now = this.resolveNow(nowMs);
    const bots = Array.from(this.players.values()).filter((p) => p.isBot);
    const source = bots[0] ?? Array.from(this.players.values())[0];
    if (!source) return false;

    this.sendEmote(source.id, 'dance', false, now);
    return true;
  }

  public triggerBotCombo(nowMs?: number): boolean {
    const now = this.resolveNow(nowMs);
    let bots = Array.from(this.players.values()).filter((p) => p.isBot);
    if (bots.length < COMBO_MIN_PARTICIPANTS) {
      this.spawnBots(COMBO_MIN_PARTICIPANTS - bots.length, now);
      bots = Array.from(this.players.values()).filter((p) => p.isBot);
    }

    const participants = bots.slice(0, COMBO_MIN_PARTICIPANTS);
    if (participants.length < COMBO_MIN_PARTICIPANTS) return false;

    for (const bot of participants) {
      this.sendChat(bot.id, 'fire', now);
    }
    return true;
  }

  public step(dtSec: number, nowMs: number): RoomEvent[] {
    this.currentNowMs = nowMs;
    const clampedDt = Math.max(0, Math.min(0.25, dtSec));
    const events: RoomEvent[] = this.pendingEvents.splice(0);

    // 1. Expire ephemeral player states, offers, and stickers
    for (const player of this.players.values()) {
      if (player.activeChat && nowMs >= player.activeChat.expiresAt) {
        player.activeChat = null;
      }
      if (player.activeEmote && nowMs >= player.activeEmote.expiresAt) {
        player.activeEmote = null;
      }
      if (player.activeInteraction && nowMs >= player.activeInteraction.expiresAt) {
        player.activeInteraction = null;
      }
      if (player.powerUp && nowMs >= player.powerUp.expiresAt) {
        player.powerUp = null;
      }
      if (player.actionUntil > 0 && nowMs >= player.actionUntil && (player.animState === 'action' || player.animState === 'contagion')) {
        player.actionUntil = 0;
        player.animState = Math.hypot(player.vel[0], player.vel[1]) > 0.05 ? 'walk' : 'idle';
      }
      if (player.boopCooldownUntil > 0 && nowMs >= player.boopCooldownUntil && player.animState === 'boop') {
        player.boopCooldownUntil = 0;
        player.animState = Math.hypot(player.vel[0], player.vel[1]) > 0.05 ? 'walk' : 'idle';
      }
    }

    this.pruneExpiredInPlace(this.combineOffers, nowMs);
    this.pruneExpiredInPlace(this.stickers, nowMs);

    // 2. Step bot movement + lift/gather everyone who is studying
    this.stepBots(clampedDt, nowMs);
    this.stepStudy(clampedDt, nowMs);

    // 3. Apply knockback velocity & spatial-hash circle-circle collision detection
    this.stepKnockback(clampedDt);
    this.stepCollisions(clampedDt, nowMs, events);

    // 4. Step pending domino contagions
    this.stepContagions(nowMs, events);

    // 5. Evaluate 3000ms sliding combo window
    this.stepCombos(nowMs, events);

    // 6. Step active micro-event or auto-spawn every 15 minutes
    this.stepMicroEvent(clampedDt, nowMs, events);

    // 7. Recompute spatial voting counts
    this.recomputeSpatialVotes();

    return events;
  }

  public getSnapshot(nowMs?: number): RoomStateSnapshot {
    const now = this.resolveNow(nowMs);
    const players: SpiritPlayerState[] = [];
    for (const p of this.players.values()) {
      players.push({
        ...p,
        pos: [p.pos[0], p.pos[1], p.pos[2]],
        vel: [p.vel[0], p.vel[1]],
        accessories: { ...p.accessories },
        powerUp: p.powerUp ? { ...p.powerUp } : null,
        activeEmote: p.activeEmote ? { ...p.activeEmote } : null,
        activeChat: p.activeChat ? { ...p.activeChat } : null,
        activeInteraction: p.activeInteraction ? { ...p.activeInteraction } : null,
        pendingContagion: p.pendingContagion ? { ...p.pendingContagion } : null,
      });
    }
    return {
      roomCode: this.roomCode,
      spaceSlug: this.spaceSlug,
      isPublic: this.isPublic,
      silentMode: this.silentMode,
      roleSwapMode: this.roleSwapMode,
      magnifyEmotes: this.magnifyEmotes,
      serverTime: now,
      votingZone: {
        ...this.votingZone,
        center: [this.votingZone.center[0], this.votingZone.center[1], this.votingZone.center[2]],
      },
      vibeMetrics: { ...this.vibeMetrics },
      players,
      stickers: this.stickers.map((s) => ({
        ...s,
        pos: [s.pos[0], s.pos[1], s.pos[2]],
      })),
      microEvent: this.microEvent
        ? {
            ...this.microEvent,
            pos: [this.microEvent.pos[0], this.microEvent.pos[1], this.microEvent.pos[2]],
            vel: [this.microEvent.vel[0], this.microEvent.vel[1]],
          }
        : null,
      combineOffers: this.combineOffers.map((o) => ({ ...o })),
      studyHub: this.studyHub ? [this.studyHub[0], this.studyHub[1], this.studyHub[2]] : null,
    };
  }

  public getSummary(maxPlayers = 32): RoomSummary {
    return {
      roomCode: this.roomCode,
      spaceSlug: this.spaceSlug,
      isPublic: this.isPublic,
      playerCount: this.players.size,
      maxPlayers,
      vibeScore: this.vibeMetrics.vibeScore,
    };
  }

  private applyCombine(
    from: SpiritPlayerState,
    to: SpiritPlayerState,
    formId: CombineFormId,
    nowMs: number,
  ): void {
    this.clearCombinePartner(from);
    this.clearCombinePartner(to);

    from.combinedForm = formId;
    from.combinedWithId = to.id;
    to.combinedForm = formId;
    to.combinedWithId = from.id;

    this.bumpVibe(5);
    this.pendingEvents.push({
      type: 'combine_accepted',
      playerAId: from.id,
      playerBId: to.id,
      formId,
      timestamp: nowMs,
    });
  }

  private clearCombinePartner(player: SpiritPlayerState): void {
    if (player.combinedWithId) {
      const prevPartner = this.players.get(player.combinedWithId);
      if (prevPartner && prevPartner.combinedWithId === player.id) {
        prevPartner.combinedWithId = null;
        prevPartner.combinedForm = null;
      }
    }
    player.combinedWithId = null;
    player.combinedForm = null;
  }

  private recordComboParticipation(comboKey: ComboKeywordType, playerId: string, nowMs: number): void {
    let entries = this.comboWindow.get(comboKey);
    if (!entries) {
      entries = [];
      this.comboWindow.set(comboKey, entries);
    }
    const existing = entries.find((e) => e.playerId === playerId);
    if (existing) {
      existing.timestamp = nowMs;
    } else {
      entries.push({ playerId, timestamp: nowMs });
    }
  }

  private spreadContagionFrom(source: SpiritPlayerState, emoteId: EmoteId, nowMs: number): void {
    for (const other of this.players.values()) {
      if (other.id === source.id) continue;
      if (other.activeEmote && other.activeEmote.id === emoteId && other.activeEmote.expiresAt > nowMs) {
        continue;
      }
      if (other.pendingContagion) continue;
      const immuneUntil = this.contagionImmuneUntil.get(other.id) ?? 0;
      if (immuneUntil > nowMs) continue;

      const dy = other.pos[1] - source.pos[1];
      if (Math.abs(dy) > INTERACTION_MAX_VERTICAL_GAP) continue;
      const dist = Math.hypot(other.pos[0] - source.pos[0], dy, other.pos[2] - source.pos[2]);
      if (dist <= CONTAGION_RADIUS) {
        other.pendingContagion = {
          emoteId,
          sourceId: source.id,
          triggerAt: nowMs + CONTAGION_DELAY_MS,
        };
      }
    }
  }

  private stepBots(dtSec: number, nowMs: number): void {
    if (dtSec <= 0) return;
    const totalPlayers = this.players.size;
    const crowdSpread = totalPlayers > 16 ? Math.min(55, Math.max(8.5, 2.4 * Math.sqrt(totalPlayers))) : 0;

    for (const player of this.players.values()) {
      if (!player.isBot || player.studying) continue;
      let meta = this.botMeta.get(player.id);
      if (!meta) {
        meta = {
          targetX: player.pos[0],
          targetZ: player.pos[2],
          nextDecisionAt: nowMs + 1000,
          speed: 2.2,
        };
        this.botMeta.set(player.id, meta);
      }

      if (this.microEvent) {
        meta.targetX = this.microEvent.pos[0];
        meta.targetZ = this.microEvent.pos[2];
      } else if (nowMs >= meta.nextDecisionAt) {
        this.seqCounter += 1;
        const angle = (this.seqCounter * 2.13 + player.joinedAt * 0.01) % (Math.PI * 2);
        const radius =
          crowdSpread > 0
            ? 2.5 + ((this.seqCounter * 7.31) % crowdSpread)
            : 2.5 + (this.seqCounter % 7);
        meta.targetX = this.spawnCenter[0] + Math.cos(angle) * radius;
        meta.targetZ = this.spawnCenter[2] + Math.sin(angle) * radius;
        meta.nextDecisionAt = nowMs + 1800 + (this.seqCounter % 4) * 600;
      }

      const dx = meta.targetX - player.pos[0];
      const dz = meta.targetZ - player.pos[2];
      const dist = Math.hypot(dx, dz);

      if (dist > 0.35) {
        const vx = (dx / dist) * meta.speed;
        const vz = (dz / dist) * meta.speed;
        player.pos[0] += vx * dtSec;
        player.pos[2] += vz * dtSec;
        player.vel[0] = vx;
        player.vel[1] = vz;
        player.facing = vx >= 0 ? 1 : -1;
        if (nowMs >= player.actionUntil && nowMs >= player.boopCooldownUntil) {
          player.animState = 'walk';
        }
      } else {
        player.vel[0] = 0;
        player.vel[1] = 0;
        if (nowMs >= player.actionUntil && nowMs >= player.boopCooldownUntil) {
          player.animState = 'idle';
        }
      }
    }
  }

  private stepKnockback(dtSec: number): void {
    if (dtSec <= 0 || this.knockbackVel.size === 0) return;
    const damping = Math.exp(-7 * dtSec);

    for (const [id, vel] of this.knockbackVel.entries()) {
      const player = this.players.get(id);
      if (!player || player.studying) {
        this.knockbackVel.delete(id);
        continue;
      }
      player.pos[0] += vel[0] * dtSec;
      player.pos[2] += vel[1] * dtSec;
      vel[0] *= damping;
      vel[1] *= damping;
      if (Math.hypot(vel[0], vel[1]) < 0.05) {
        this.knockbackVel.delete(id);
      }
    }
  }

  private stepCollisions(dtSec: number, nowMs: number, events: RoomEvent[]): void {
    if (this.players.size < 2) return;

    const minDist = PLAYER_COLLISION_RADIUS * 2;
    const grid = this.spatialGrid;
    if (grid.size > 128) {
      for (const [k, bucket] of grid) {
        if (bucket.length === 0) grid.delete(k);
        else bucket.length = 0;
      }
    } else {
      for (const bucket of grid.values()) {
        bucket.length = 0;
      }
    }

    for (const player of this.players.values()) {
      if (player.studying) continue;
      const cx = Math.floor(player.pos[0] / SPATIAL_GRID_CELL_SIZE);
      const cz = Math.floor(player.pos[2] / SPATIAL_GRID_CELL_SIZE);
      const key = this.cellKey(cx, cz);
      let bucket = grid.get(key);
      if (!bucket) {
        bucket = [];
        grid.set(key, bucket);
      }
      bucket.push(player);
    }

    const maxNeighborsPerPlayer = 6;
    const maxBoopEventsPerTick = 12;
    let boopEventsThisTick = 0;

    for (const a of this.players.values()) {
      if (a.studying) continue;
      const cx = Math.floor(a.pos[0] / SPATIAL_GRID_CELL_SIZE);
      const cz = Math.floor(a.pos[2] / SPATIAL_GRID_CELL_SIZE);
      let resolvedForA = 0;

      for (let ox = -1; ox <= 1 && resolvedForA < maxNeighborsPerPlayer; ox++) {
        for (let oz = -1; oz <= 1 && resolvedForA < maxNeighborsPerPlayer; oz++) {
          const neighbors = grid.get(this.cellKey(cx + ox, cz + oz));
          if (!neighbors || neighbors.length === 0) continue;

          for (const b of neighbors) {
            if (resolvedForA >= maxNeighborsPerPlayer) break;
            if (a.id >= b.id) continue;

            const dy = b.pos[1] - a.pos[1];
            if (Math.abs(dy) >= PLAYER_COLLISION_HEIGHT) continue;

            const dx = b.pos[0] - a.pos[0];
            const dz = b.pos[2] - a.pos[2];
            const distSq = dx * dx + dz * dz;
            if (distSq >= minDist * minDist) continue;
            const dist = Math.sqrt(distSq);
            resolvedForA += 1;

            const nx = dist > 1e-5 ? dx / dist : 1;
            const nz = dist > 1e-5 ? dz / dist : 0;
            const overlap = minDist - dist;

            // Elastic positional separation
            a.pos[0] -= nx * overlap * 0.5;
            a.pos[2] -= nz * overlap * 0.5;
            b.pos[0] += nx * overlap * 0.5;
            b.pos[2] += nz * overlap * 0.5;

            const pairKey = `${a.id}|${b.id}`;
            const cooldownUntil = this.pairCooldowns.get(pairKey) ?? 0;

            if (cooldownUntil <= nowMs) {
              const knockSpeed = 4.8;
              const prevA = this.knockbackVel.get(a.id);
              if (prevA) {
                prevA[0] -= nx * knockSpeed;
                prevA[1] -= nz * knockSpeed;
              } else {
                this.knockbackVel.set(a.id, [-nx * knockSpeed, -nz * knockSpeed]);
              }
              const prevB = this.knockbackVel.get(b.id);
              if (prevB) {
                prevB[0] += nx * knockSpeed;
                prevB[1] += nz * knockSpeed;
              } else {
                this.knockbackVel.set(b.id, [nx * knockSpeed, nz * knockSpeed]);
              }

              if (dtSec > 0) {
                a.pos[0] -= nx * knockSpeed * Math.min(dtSec, 0.05);
                a.pos[2] -= nz * knockSpeed * Math.min(dtSec, 0.05);
                b.pos[0] += nx * knockSpeed * Math.min(dtSec, 0.05);
                b.pos[2] += nz * knockSpeed * Math.min(dtSec, 0.05);
              }

              a.animState = 'boop';
              b.animState = 'boop';
              a.boopCooldownUntil = nowMs + 600;
              b.boopCooldownUntil = nowMs + 600;
              this.pairCooldowns.set(pairKey, nowMs + BOOP_COOLDOWN_MS);

              this.vibeMetrics.totalBoops += 1;
              this.bumpVibe(2);

              if (boopEventsThisTick < maxBoopEventsPerTick || !a.isBot || !b.isBot) {
                boopEventsThisTick += 1;
                events.push({
                  type: 'boop',
                  playerAId: a.id,
                  playerBId: b.id,
                  pos: [(a.pos[0] + b.pos[0]) * 0.5, a.pos[1], (a.pos[2] + b.pos[2]) * 0.5],
                  timestamp: nowMs,
                });
              }
            }
          }
        }
      }
    }

    if (this.pairCooldowns.size > 512) {
      for (const [k, exp] of this.pairCooldowns) {
        if (exp <= nowMs) this.pairCooldowns.delete(k);
      }
    }
  }

  private stepContagions(nowMs: number, events: RoomEvent[]): void {
    const newlyInfected = this.tmpNewlyInfected;
    newlyInfected.length = 0;

    for (const player of this.players.values()) {
      const pending = player.pendingContagion;
      if (!pending) continue;

      if (Math.hypot(player.vel[0], player.vel[1]) > 0.4) {
        player.pendingContagion = null;
        this.contagionImmuneUntil.set(player.id, nowMs + 1500);
        continue;
      }

      if (pending.triggerAt <= nowMs) {
        player.pendingContagion = null;
        player.activeEmote = {
          id: pending.emoteId,
          magnified: this.magnifyEmotes,
          expiresAt: nowMs + 3500,
          contagious: true,
        };
        player.animState = 'contagion';
        player.actionUntil = nowMs + 700;

        this.recordComboParticipation(pending.emoteId, player.id, nowMs);
        events.push({
          type: 'domino',
          sourceId: pending.sourceId,
          targetId: player.id,
          emoteId: pending.emoteId,
          timestamp: nowMs,
        });
        newlyInfected.push({ player, emoteId: pending.emoteId });
      }
    }

    for (let i = 0; i < newlyInfected.length; i++) {
      const item = newlyInfected[i];
      this.spreadContagionFrom(item.player, item.emoteId, nowMs);
    }
    newlyInfected.length = 0;
  }

  private stepCombos(nowMs: number, events: RoomEvent[]): void {
    if (this.comboWindow.size === 0) return;
    const cutoff = nowMs - COMBO_WINDOW_MS;

    for (const [comboKey, entries] of this.comboWindow.entries()) {
      let write = 0;
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        if (entry.timestamp >= cutoff && this.players.has(entry.playerId)) {
          if (write !== i) entries[write] = entry;
          write += 1;
        }
      }
      if (write === 0) {
        this.comboWindow.delete(comboKey);
      } else if (write !== entries.length) {
        entries.length = write;
      }
    }

    if (nowMs < this.comboCooldownUntil) return;

    const uniqueIds = this.tmpComboPlayerIds;
    for (const [comboKey, entries] of this.comboWindow.entries()) {
      uniqueIds.clear();
      for (let i = 0; i < entries.length; i++) {
        uniqueIds.add(entries[i].playerId);
      }
      if (uniqueIds.size >= COMBO_MIN_PARTICIPANTS) {
        this.comboWindow.delete(comboKey);
        this.comboCooldownUntil = nowMs + COMBO_COOLDOWN_MS;
        this.vibeMetrics.totalCombos += 1;
        this.bumpVibe(25);

        let sumX = 0;
        let sumY = 0;
        let sumZ = 0;
        let count = 0;
        for (const pid of uniqueIds) {
          const p = this.players.get(pid);
          if (p) {
            sumX += p.pos[0];
            sumY += p.pos[1];
            sumZ += p.pos[2];
            count += 1;
          }
        }
        const pos: [number, number, number] =
          count > 0 ? [sumX / count, sumY / count, sumZ / count] : [...this.spawnCenter];

        events.push({
          type: 'map_combo',
          comboKey,
          participantCount: uniqueIds.size,
          pos,
          timestamp: nowMs,
        });
        uniqueIds.clear();
        break;
      }
    }
    uniqueIds.clear();
  }

  private stepMicroEvent(dtSec: number, nowMs: number, events: RoomEvent[]): void {
    if (this.microEvent) {
      if (nowMs >= this.microEvent.expiresAt) {
        this.microEvent = null;
        return;
      }

      if (dtSec > 0) {
        this.microEvent.pos[0] += this.microEvent.vel[0] * dtSec;
        this.microEvent.pos[2] += this.microEvent.vel[1] * dtSec;

        if (this.microEvent.pos[0] < -18) {
          this.microEvent.pos[0] = -18;
          this.microEvent.vel[0] = Math.abs(this.microEvent.vel[0]);
        } else if (this.microEvent.pos[0] > 18) {
          this.microEvent.pos[0] = 18;
          this.microEvent.vel[0] = -Math.abs(this.microEvent.vel[0]);
        }

        if (this.microEvent.pos[2] < -18) {
          this.microEvent.pos[2] = -18;
          this.microEvent.vel[1] = Math.abs(this.microEvent.vel[1]);
        } else if (this.microEvent.pos[2] > 18) {
          this.microEvent.pos[2] = 18;
          this.microEvent.vel[1] = -Math.abs(this.microEvent.vel[1]);
        }
      }

      for (const player of this.players.values()) {
        if (player.studying) continue;
        if (Math.abs(player.pos[1] - this.microEvent.pos[1]) > MICRO_EVENT_SERVER_VERTICAL_TOLERANCE) {
          continue;
        }
        const dist = Math.hypot(
          player.pos[0] - this.microEvent.pos[0],
          player.pos[2] - this.microEvent.pos[2],
        );
        if (dist <= MICRO_EVENT_CLAIM_RADIUS) {
          const claimed = this.microEvent;
          player.powerUp = {
            type: claimed.reward,
            expiresAt: nowMs + POWERUP_DURATION_MS,
          };
          this.microEvent = null;
          this.bumpVibe(10);
          events.push({
            type: 'micro_event_claim',
            playerId: player.id,
            playerName: player.name,
            reward: claimed.reward,
            pos: [...claimed.pos],
            timestamp: nowMs,
          });
          break;
        }
      }
    } else if (nowMs - this.lastMicroEventAt >= MICRO_EVENT_INTERVAL_MS) {
      this.spawnMicroEvent(undefined, nowMs);
    }
  }

  private recomputeSpatialVotes(): void {
    if (!this.votingZone.active) {
      this.votingZone.agreeCount = 0;
      this.votingZone.disagreeCount = 0;
      return;
    }

    const [cx, , cz] = this.votingZone.center;
    const rSq = this.votingZone.radius * this.votingZone.radius;
    let agree = 0;
    let disagree = 0;

    for (const player of this.players.values()) {
      if (player.studying) continue;
      const dx = player.pos[0] - cx;
      const dz = player.pos[2] - cz;
      if (dx * dx + dz * dz <= rSq) {
        if (player.pos[0] < cx) {
          agree += 1;
        } else {
          disagree += 1;
        }
      }
    }

    this.votingZone.agreeCount = agree;
    this.votingZone.disagreeCount = disagree;
  }
}
