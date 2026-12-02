import { getInteractionById, SpiritInteractionSpec } from '../data/spiritInteractions';
import { EmoteId, InteractionId, RoomEvent, SpiritPlayerState } from '../types/multiplayer';

export interface InteractionExecutionContext {
  players: Map<string, SpiritPlayerState>;
  knockbackVel: Map<string, [number, number]>;
  pendingEvents: RoomEvent[];
  bumpVibe: (delta: number) => void;
  sendEmote?: (playerId: string, emoteId: EmoteId, magnified?: boolean, nowMs?: number) => void;
}

const DEFAULT_INTERACTION_EMOTE_TTL_MS = 2600;
const BONK_KNOCKBACK_SPEED = 6.5;
const GHOST_BOO_KNOCKBACK_SPEED = 4.2;
const GHOST_BOO_EMOTE_TTL_MS = 2400;
const RED_PANDA_BOO_KNOCKBACK_SPEED = 3.6;
const MARMOT_SCREAM_KNOCKBACK_SPEED = 3.8;
const MARMOT_SCREAM_EMOTE_TTL_MS = 2200;
const GRUMPY_NOPE_KNOCKBACK_SPEED = 3.4;
const GRUMPY_NOPE_EMOTE_TTL_MS = 2200;
const GROUP_INTERACTION_MAX_PARTNERS = 6;

interface TargetedKnockbackConfig {
  speed: number;
  boopCooldownMs: number;
  emoteId: EmoteId;
  emoteTtlMs: number;
}

const TARGETED_KNOCKBACK_CONFIG: Partial<Record<InteractionId, TargetedKnockbackConfig>> = {
  'bonk-tap': {
    speed: BONK_KNOCKBACK_SPEED,
    boopCooldownMs: 900,
    emoteId: 'bonk',
    emoteTtlMs: DEFAULT_INTERACTION_EMOTE_TTL_MS,
  },
  'ghost-boo': {
    speed: GHOST_BOO_KNOCKBACK_SPEED,
    boopCooldownMs: 700,
    emoteId: 'question',
    emoteTtlMs: GHOST_BOO_EMOTE_TTL_MS,
  },
  'red-panda-boo': {
    speed: RED_PANDA_BOO_KNOCKBACK_SPEED,
    boopCooldownMs: 650,
    emoteId: 'panda_boo',
    emoteTtlMs: GHOST_BOO_EMOTE_TTL_MS,
  },
  'marmot-scream': {
    speed: MARMOT_SCREAM_KNOCKBACK_SPEED,
    boopCooldownMs: 650,
    emoteId: 'scream_aaa',
    emoteTtlMs: MARMOT_SCREAM_EMOTE_TTL_MS,
  },
  'grumpy-nope': {
    speed: GRUMPY_NOPE_KNOCKBACK_SPEED,
    boopCooldownMs: 650,
    emoteId: 'grumpy_no',
    emoteTtlMs: GRUMPY_NOPE_EMOTE_TTL_MS,
  },
};

function applyTargetedKnockback(
  actor: SpiritPlayerState,
  target: SpiritPlayerState,
  speed: number,
  boopCooldownMs: number,
  emoteId: EmoteId,
  emoteTtlMs: number,
  nowMs: number,
  ctx: InteractionExecutionContext,
): void {
  const dx = target.pos[0] - actor.pos[0];
  const dz = target.pos[2] - actor.pos[2];
  const dist = Math.hypot(dx, dz);
  const nx = dist > 0.001 ? dx / dist : actor.facing;
  const nz = dist > 0.001 ? dz / dist : 0;

  const existingVel = ctx.knockbackVel.get(target.id);
  if (existingVel) {
    existingVel[0] = nx * speed;
    existingVel[1] = nz * speed;
  } else {
    ctx.knockbackVel.set(target.id, [nx * speed, nz * speed]);
  }
  target.animState = 'boop';
  target.boopCooldownUntil = nowMs + boopCooldownMs;
  target.activeEmote = {
    id: emoteId,
    magnified: false,
    expiresAt: nowMs + emoteTtlMs,
    contagious: false,
  };
}

const MAX_INTERACTION_VERTICAL_GAP = 4.2;

function findNearestPlayer(
  origin: SpiritPlayerState,
  radius: number,
  players: Map<string, SpiritPlayerState>,
): SpiritPlayerState | null {
  if (radius <= 0) return null;
  const radiusSq = radius * radius;
  const maxVert = Math.min(radius, MAX_INTERACTION_VERTICAL_GAP);
  let bestPlayer: SpiritPlayerState | null = null;
  let bestDistSq = radiusSq;

  for (const other of players.values()) {
    if (other.id === origin.id || other.studying) continue;
    const dy = other.pos[1] - origin.pos[1];
    if (Math.abs(dy) > maxVert) continue;
    const dx = other.pos[0] - origin.pos[0];
    const dz = other.pos[2] - origin.pos[2];
    const distSq = dx * dx + dy * dy + dz * dz;
    if (distSq <= bestDistSq) {
      bestDistSq = distSq;
      bestPlayer = other;
    }
  }

  return bestPlayer;
}

function findNearbyPlayers(
  origin: SpiritPlayerState,
  radius: number,
  players: Map<string, SpiritPlayerState>,
  maxCount = Infinity,
): SpiritPlayerState[] {
  if (radius <= 0 || maxCount <= 0) return [];
  const radiusSq = radius * radius;
  const maxVert = Math.min(radius, MAX_INTERACTION_VERTICAL_GAP);
  const candidates: Array<{ player: SpiritPlayerState; distSq: number }> = [];

  for (const other of players.values()) {
    if (other.id === origin.id || other.studying) continue;
    const dy = other.pos[1] - origin.pos[1];
    if (Math.abs(dy) > maxVert) continue;
    const dx = other.pos[0] - origin.pos[0];
    const dz = other.pos[2] - origin.pos[2];
    const distSq = dx * dx + dy * dy + dz * dz;
    if (distSq <= radiusSq) {
      candidates.push({ player: other, distSq });
    }
  }

  if (candidates.length > 1) {
    candidates.sort((a, b) => a.distSq - b.distSq);
  }
  const limit = Math.min(candidates.length, maxCount);
  const out: SpiritPlayerState[] = [];
  for (let i = 0; i < limit; i++) {
    out.push(candidates[i].player);
  }
  return out;
}

function applyPartnerInteractionState(
  partner: SpiritPlayerState,
  actorId: string,
  spec: SpiritInteractionSpec,
  actionWindowMs: number,
  nowMs: number,
  includeAutoEmote: boolean,
): void {
  partner.activeInteraction = {
    id: spec.id,
    startedAt: nowMs,
    expiresAt: nowMs + spec.durationMs,
    partnerId: actorId,
  };
  partner.animState = 'action';
  partner.actionUntil = Math.max(partner.actionUntil, nowMs + actionWindowMs);
  if (includeAutoEmote && spec.autoEmote) {
    partner.activeEmote = {
      id: spec.autoEmote,
      magnified: false,
      expiresAt: nowMs + DEFAULT_INTERACTION_EMOTE_TTL_MS,
      contagious: false,
    };
  }
}

/**
 * Executes a spirit interaction for a player, applying local state, auto-emote,
 * proximity social reactions, vibe bonuses, and queueing a room interaction event.
 */
export function applySpiritInteraction(
  playerId: string,
  interactionId: InteractionId,
  nowMs: number,
  ctx: InteractionExecutionContext,
): SpiritInteractionSpec | null {
  const player = ctx.players.get(playerId);
  if (!player) return null;

  const spec = getInteractionById(interactionId);
  let partnerId: string | null = null;

  player.activeInteraction = {
    id: interactionId,
    startedAt: nowMs,
    expiresAt: nowMs + spec.durationMs,
    partnerId: null,
  };
  player.animState = 'action';
  player.actionUntil = Math.max(player.actionUntil, nowMs + Math.min(spec.durationMs, 1600));

  if (spec.autoEmote) {
    if (ctx.sendEmote) {
      ctx.sendEmote(playerId, spec.autoEmote, false, nowMs);
    } else {
      player.activeEmote = {
        id: spec.autoEmote,
        magnified: false,
        expiresAt: nowMs + DEFAULT_INTERACTION_EMOTE_TTL_MS,
        contagious: false,
      };
    }
  }

  switch (interactionId) {
    case 'high-five':
    case 'fist-bump': {
      const nearest = findNearestPlayer(player, spec.radius, ctx.players);
      if (nearest) {
        partnerId = nearest.id;
        player.activeInteraction.partnerId = partnerId;
        applyPartnerInteractionState(nearest, playerId, spec, 1200, nowMs, false);
        ctx.bumpVibe(spec.vibeBonus + 2);
      } else {
        ctx.bumpVibe(spec.vibeBonus);
      }
      break;
    }

    case 'bonk-tap':
    case 'ghost-boo':
    case 'red-panda-boo':
    case 'marmot-scream':
    case 'grumpy-nope': {
      const knockbackConfig = TARGETED_KNOCKBACK_CONFIG[interactionId];
      const nearest = findNearestPlayer(player, spec.radius, ctx.players);
      if (nearest && knockbackConfig) {
        applyTargetedKnockback(
          player,
          nearest,
          knockbackConfig.speed,
          knockbackConfig.boopCooldownMs,
          knockbackConfig.emoteId,
          knockbackConfig.emoteTtlMs,
          nowMs,
          ctx,
        );
        partnerId = nearest.id;
        player.activeInteraction.partnerId = partnerId;
      }
      ctx.bumpVibe(spec.vibeBonus);
      break;
    }

    case 'group-cheer':
    case 'tea-toast':
    case 'gg-salute':
    case 'rock-out':
    case 'pizza-party':
    case 'crown-bow':
    case 'party-popper':
    case 'coffee-break':
    case 'bongo-jam':
    case 'pedro-spin':
    case 'salad-nope':
    case 'uiia-spin':
    case 'side-eye':
    case 'goose-honk':
    case 'corgi-shake':
    case 'cow-boogie':
    case 'keyboard-jam':
    case 'noot-noot':
    case 'slime-bounce':
    case 'stonks-pump': {
      const nearby = findNearbyPlayers(
        player,
        spec.radius,
        ctx.players,
        GROUP_INTERACTION_MAX_PARTNERS,
      );
      for (const other of nearby) {
        applyPartnerInteractionState(other, playerId, spec, 1100, nowMs, true);
      }
      ctx.bumpVibe(spec.vibeBonus + Math.min(4, nearby.length));
      break;
    }

    case 'wave-hi':
    case 'violin-cry':
    case 'borzoi-reach': {
      const nearest = findNearestPlayer(player, spec.radius, ctx.players);
      if (nearest) {
        partnerId = nearest.id;
        player.activeInteraction.partnerId = partnerId;
      }
      ctx.bumpVibe(spec.vibeBonus);
      break;
    }

    case 'spin-twirl':
    case 'backflip':
    case 'sit-chill':
    case 'zen-meditate':
    case 'confetti-pop':
    case 'tea-zen':
    case 'rocket-launch':
    case 'dab-pose':
    case 'ocean-float':
    case 'deal-shades':
    case 'eureka-idea':
    case 'moon-gaze':
    case 'forest-nap':
    case 'star-wish':
    case 'victory-jump':
    case 'moo-chomp':
    case 'this-is-fine':
    case 'maxwell-loop':
    case 'im-fine-like':
    case 'aqua-blush':
      ctx.bumpVibe(spec.vibeBonus);
      break;

    default: {
      const _exhaustive: never = interactionId;
      void _exhaustive;
      ctx.bumpVibe(spec.vibeBonus);
      break;
    }
  }

  ctx.pendingEvents.push({
    type: 'interaction',
    playerId,
    partnerId,
    interactionId,
    vfx: spec.defaultVfx,
    pos: [player.pos[0], player.pos[1], player.pos[2]],
    timestamp: nowMs,
  });

  return spec;
}
