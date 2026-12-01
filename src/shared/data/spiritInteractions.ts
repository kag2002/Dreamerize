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
  | 'pop';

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
