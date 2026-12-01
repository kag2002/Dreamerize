import {
  EmoteId,
  InteractionCategory,
  InteractionId,
  SignatureVfxType,
} from '../types/multiplayer';

export type InteractionMotionKind =
  | 'wave'
  | 'spin'
  | 'flip'
  | 'sit'
  | 'cheer'
  | 'bonk'
  | 'toast'
  | 'levitate'
  | 'pop'
  | 'launch';

export interface SpiritInteractionSpec {
  id: InteractionId;
  category: InteractionCategory;
  durationMs: number;
  radius: number;
  vibeBonus: number;
  defaultVfx: SignatureVfxType;
  visualMotion: InteractionMotionKind;
  accentColor: string;
  autoEmote?: EmoteId;
}

export const SPIRIT_INTERACTIONS: SpiritInteractionSpec[] = [
  {
    id: 'wave-hi',
    category: 'social',
    durationMs: 1600,
    radius: 4.5,
    vibeBonus: 2,
    defaultVfx: 'rainbow_stars',
    visualMotion: 'wave',
    accentColor: '#38bdf8',
    autoEmote: 'thumbsup',
  },
  {
    id: 'spin-twirl',
    category: 'playful',
    durationMs: 1400,
    radius: 0,
    vibeBonus: 1,
    defaultVfx: 'sakura_tails',
    visualMotion: 'spin',
    accentColor: '#f472b6',
    autoEmote: 'sparkle',
  },
  {
    id: 'backflip',
    category: 'playful',
    durationMs: 1200,
    radius: 0,
    vibeBonus: 2,
    defaultVfx: 'doge_wow_burst',
    visualMotion: 'flip',
    accentColor: '#facc15',
  },
  {
    id: 'sit-chill',
    category: 'zen',
    durationMs: 4000,
    radius: 0,
    vibeBonus: 1,
    defaultVfx: 'tangerine_onsen',
    visualMotion: 'sit',
    accentColor: '#34d399',
    autoEmote: 'coffee',
  },
  {
    id: 'high-five',
    category: 'social',
    durationMs: 1800,
    radius: 4.5,
    vibeBonus: 3,
    defaultVfx: 'bonk_wave',
    visualMotion: 'cheer',
    accentColor: '#fb923c',
    autoEmote: 'clap',
  },
  {
    id: 'group-cheer',
    category: 'social',
    durationMs: 2200,
    radius: 7.0,
    vibeBonus: 4,
    defaultVfx: 'rainbow_stars',
    visualMotion: 'cheer',
    accentColor: '#a855f7',
    autoEmote: 'fire',
  },
  {
    id: 'bonk-tap',
    category: 'playful',
    durationMs: 1200,
    radius: 3.8,
    vibeBonus: 2,
    defaultVfx: 'bonk_wave',
    visualMotion: 'bonk',
    accentColor: '#f59e0b',
    autoEmote: 'bonk',
  },
  {
    id: 'tea-toast',
    category: 'social',
    durationMs: 2600,
    radius: 5.0,
    vibeBonus: 3,
    defaultVfx: 'gold_coins',
    visualMotion: 'toast',
    accentColor: '#f43f5e',
    autoEmote: 'boba',
  },
  {
    id: 'zen-meditate',
    category: 'zen',
    durationMs: 4500,
    radius: 0,
    vibeBonus: 2,
    defaultVfx: 'dragon_orb',
    visualMotion: 'levitate',
    accentColor: '#22d3ee',
    autoEmote: 'sparkle',
  },
  {
    id: 'confetti-pop',
    category: 'playful',
    durationMs: 1800,
    radius: 5.5,
    vibeBonus: 3,
    defaultVfx: 'nyan_rainbow_trail',
    visualMotion: 'pop',
    accentColor: '#ec4899',
    autoEmote: 'laugh',
  },
  {
    id: 'rock-out',
    category: 'playful',
    durationMs: 2400,
    radius: 5.0,
    vibeBonus: 2,
    defaultVfx: 'bongo_notes',
    visualMotion: 'cheer',
    accentColor: '#f43f5e',
    autoEmote: 'music',
  },
  {
    id: 'gg-salute',
    category: 'social',
    durationMs: 2000,
    radius: 5.0,
    vibeBonus: 3,
    defaultVfx: 'gold_coins',
    visualMotion: 'wave',
    accentColor: '#fbbf24',
    autoEmote: 'gg',
  },
  {
    id: 'ghost-boo',
    category: 'playful',
    durationMs: 1500,
    radius: 4.2,
    vibeBonus: 2,
    defaultVfx: 'ecto_spirit_wisps',
    visualMotion: 'pop',
    accentColor: '#a5b4fc',
    autoEmote: 'skull',
  },
  {
    id: 'tea-zen',
    category: 'zen',
    durationMs: 3800,
    radius: 0,
    vibeBonus: 2,
    defaultVfx: 'tea_steam_chill',
    visualMotion: 'sit',
    accentColor: '#34d399',
    autoEmote: 'coffee',
  },
  {
    id: 'rocket-launch',
    category: 'playful',
    durationMs: 1800,
    radius: 0,
    vibeBonus: 3,
    defaultVfx: 'phoenix_flame',
    visualMotion: 'launch',
    accentColor: '#ef4444',
    autoEmote: 'rocket',
  },
  {
    id: 'dab-pose',
    category: 'playful',
    durationMs: 1300,
    radius: 0,
    vibeBonus: 2,
    defaultVfx: 'frost_ice_shards',
    visualMotion: 'pop',
    accentColor: '#38bdf8',
    autoEmote: 'sparkle',
  },
  {
    id: 'pizza-party',
    category: 'social',
    durationMs: 2600,
    radius: 5.5,
    vibeBonus: 3,
    defaultVfx: 'gold_coins',
    visualMotion: 'cheer',
    accentColor: '#f97316',
    autoEmote: 'pizza',
  },
  {
    id: 'violin-cry',
    category: 'playful',
    durationMs: 2200,
    radius: 4.0,
    vibeBonus: 2,
    defaultVfx: 'hamster_violin_notes',
    visualMotion: 'wave',
    accentColor: '#f472b6',
    autoEmote: 'cry',
  },
  {
    id: 'crown-bow',
    category: 'social',
    durationMs: 2000,
    radius: 4.8,
    vibeBonus: 3,
    defaultVfx: 'rainbow_stars',
    visualMotion: 'wave',
    accentColor: '#fde047',
    autoEmote: 'crown',
  },
  {
    id: 'ocean-float',
    category: 'zen',
    durationMs: 3800,
    radius: 0,
    vibeBonus: 2,
    defaultVfx: 'ocean_bubble_pop',
    visualMotion: 'levitate',
    accentColor: '#22d3ee',
    autoEmote: 'rainbow',
  },
  {
    id: 'deal-shades',
    category: 'playful',
    durationMs: 1500,
    radius: 0,
    vibeBonus: 2,
    defaultVfx: 'deal_shades_flash',
    visualMotion: 'pop',
    accentColor: '#38bdf8',
    autoEmote: 'shades',
  },
  {
    id: 'eureka-idea',
    category: 'playful',
    durationMs: 1600,
    radius: 0,
    vibeBonus: 2,
    defaultVfx: 'doge_wow_burst',
    visualMotion: 'pop',
    accentColor: '#fde047',
    autoEmote: 'bulb',
  },
  {
    id: 'moon-gaze',
    category: 'zen',
    durationMs: 4000,
    radius: 0,
    vibeBonus: 2,
    defaultVfx: 'moon_crescent_glow',
    visualMotion: 'levitate',
    accentColor: '#e2e8f0',
    autoEmote: 'sparkle',
  },
  {
    id: 'party-popper',
    category: 'social',
    durationMs: 2400,
    radius: 5.5,
    vibeBonus: 4,
    defaultVfx: 'nyan_rainbow_trail',
    visualMotion: 'cheer',
    accentColor: '#ec4899',
    autoEmote: 'confetti',
  },
  {
    id: 'forest-nap',
    category: 'zen',
    durationMs: 4200,
    radius: 0,
    vibeBonus: 2,
    defaultVfx: 'forest_firefly_swirl',
    visualMotion: 'sit',
    accentColor: '#4ade80',
    autoEmote: 'zzz',
  },
];

const INTERACTION_BY_ID = new Map<InteractionId, SpiritInteractionSpec>(
  SPIRIT_INTERACTIONS.map((spec) => [spec.id, spec]),
);

/**
 * Looks up a spirit interaction specification by its identifier.
 */
export function getInteractionById(id: InteractionId): SpiritInteractionSpec {
  return INTERACTION_BY_ID.get(id) ?? SPIRIT_INTERACTIONS[0];
}
