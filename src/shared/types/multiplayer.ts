import { z } from 'zod';

export type Locale = 'en' | 'vi';

export type CharacterId =
  | 'meo-huh'
  | 'shiba-wheelchair'
  | 'vit-cam-dao'
  | 'capybara-chill'
  | 'cheems-buff'
  | 'meo-bongo'
  | 'tieu-ky-lan'
  | 'tieu-thanh-long'
  | 'ho-ly-chin-duoi'
  | 'tieu-phuong-hoang'
  | 'meo-than-tai'
  | 'robot-thu-cung'
  | 'pepe-sadge'
  | 'doge-classic'
  | 'nyan-pop'
  | 'meo-khoc-chuoi'
  | 'hac-long-nhi'
  | 'meo-popcat'
  | 'ech-uong-tra'
  | 'gau-truc-tre'
  | 'kim-quy-than'
  | 'meo-bong-ma'
  | 'chuot-hamster-khoc'
  | 'canh-cut-dab'
  | 'bach-tuoc-vui'
  | 'bach-ho-than'
  | 'ech-pepe-deal'
  | 'cho-shiba-hat'
  | 'tho-ngoc-trang'
  | 'tinh-linh-cay'
  | 'gau-meo-pedro'
  | 'ha-ma-moo-deng'
  | 'cho-this-is-fine'
  | 'meo-an-rau'
  | 'meo-xoay-maxwell'
  | 'meo-khoc-like'
  | 'meo-xoay-uiia'
  | 'cho-liec-mat'
  | 'ky-giong-hong'
  | 'ngong-troll'
  | 'corgi-lac-mong'
  | 'bo-sua-nhay'
  | 'soc-het-to'
  | 'gau-truc-do'
  | 'meo-ban-phim'
  | 'dom-lua-be'
  | 'khuc-go-mam'
  | 'rai-ca-cute'
  | 'tinh-linh-may'
  | 'nam-phat-sang'
  | 'den-long-nho'
  | 'hai-cau-mochi'
  | 'axolotl-hong'
  | 'cho-mui-dai'
  | 'meo-cau-co'
  | 'chim-noot-noot'
  | 'vua-slime'
  | 'nguoi-stonks';

export type CharacterCategory = 'meme' | 'mythic' | 'animal' | 'elemental';

export type EmoteId =
  | 'question'
  | 'laugh'
  | 'thumbsup'
  | 'heart'
  | 'angry'
  | 'zzz'
  | 'dance'
  | 'cry'
  | 'clap'
  | 'mindblown'
  | 'fire'
  | 'coffee'
  | 'bonk'
  | 'stonks'
  | 'sparkle'
  | 'skull'
  | 'boba'
  | 'gg'
  | 'rip'
  | 'rocket'
  | 'music'
  | 'popcorn'
  | 'trophy'
  | 'crown'
  | 'rainbow'
  | 'pizza'
  | 'shades'
  | 'ghost'
  | 'bulb'
  | 'confetti'
  | 'disco'
  | 'salad'
  | 'hippo'
  | 'fine_mug'
  | 'spin'
  | 'sad_like'
  | 'uiia'
  | 'side_eye'
  | 'axolotl'
  | 'honk'
  | 'corgi'
  | 'cow_dance'
  | 'scream_aaa'
  | 'panda_boo'
  | 'synth_keys'
  | 'borzoi_nose'
  | 'grumpy_no'
  | 'noot_horn'
  | 'slime_crown'
  | 'stonks_chart';

export type LocomotionMode =
  | 'walk'
  | 'skateboard'
  | 'wheelchair'
  | 'cloud'
  | 'superman'
  | 'rocket-wheelchair'
  | 'ufo-abduct'
  | 'plastic-chair'
  | 'flying-slipper'
  | 'toilet-jet'
  | 'shopping-cart'
  | 'rainbow-nyan';

export type MountCategory = 'ground' | 'flight' | 'meme';

export type HatId = 'none' | 'party' | 'crown' | 'wizard' | 'tangerine';

export type GlassesId = 'none' | 'shades' | 'pixel';

export type HeldId = 'none' | 'boba' | 'keyboard' | 'sword' | 'pencil';

export type StickerId =
  | 'huh'
  | 'bonk'
  | 'chill'
  | 'stonks'
  | 'fire'
  | 'heart10'
  | 'sadge'
  | 'smudge'
  | 'doge'
  | 'pedro';

export type CombineFormId = 'loaf-cat' | 'knight-duck' | 'zen-capybara' | 'dragon-lord';

export type PlayerRole = 'host' | 'member' | 'intern';

export type PowerUpType = 'giant' | 'aura' | 'speed';

export type AvatarAnimState = 'idle' | 'walk' | 'jump' | 'action' | 'boop' | 'contagion';

export type SignatureVfxType =
  | 'question'
  | 'fire_wheelie'
  | 'knife_rage'
  | 'tangerine_onsen'
  | 'bonk_wave'
  | 'bongo_notes'
  | 'rainbow_stars'
  | 'dragon_orb'
  | 'sakura_tails'
  | 'phoenix_flame'
  | 'gold_coins'
  | 'holo_scan'
  | 'sadge_rain'
  | 'doge_wow_burst'
  | 'nyan_rainbow_trail'
  | 'banana_tear_splash'
  | 'void_ember_vortex'
  | 'popcat_bubbles'
  | 'tea_steam_chill'
  | 'bamboo_leaves'
  | 'jade_lotus_ripple'
  | 'ecto_spirit_wisps'
  | 'hamster_violin_notes'
  | 'frost_ice_shards'
  | 'ocean_bubble_pop'
  | 'thunder_tiger_claw'
  | 'deal_shades_flash'
  | 'heart_blush_burst'
  | 'moon_crescent_glow'
  | 'forest_firefly_swirl'
  | 'pedro_disco_spin'
  | 'moo_deng_splash'
  | 'fine_fire_ring'
  | 'salad_nope_wave'
  | 'maxwell_synth_spin'
  | 'sad_thumbs_spark'
  | 'uiia_vortex'
  | 'laser_glare'
  | 'pink_gill_bubbles'
  | 'golden_honk_bell'
  | 'corgi_heart_shake'
  | 'cow_disco_moo'
  | 'marmot_sonic_scream'
  | 'red_panda_pounce'
  | 'keyboard_synth_wave'
  | 'ember_wisp_dance'
  | 'sprout_log_bloom'
  | 'otter_pearl_splash'
  | 'cloud_puff_rainbow'
  | 'glow_shroom_spores'
  | 'lantern_wisp_glow'
  | 'mochi_seal_bubbles'
  | 'axolotl_gill_sparkle'
  | 'borzoi_nose_extend'
  | 'grumpy_nope_cloud'
  | 'noot_trumpet_wave'
  | 'slime_king_bounce'
  | 'stonks_arrow_boom';

export type InteractionId =
  | 'wave-hi'
  | 'spin-twirl'
  | 'backflip'
  | 'sit-chill'
  | 'high-five'
  | 'group-cheer'
  | 'bonk-tap'
  | 'tea-toast'
  | 'zen-meditate'
  | 'confetti-pop'
  | 'rock-out'
  | 'gg-salute'
  | 'ghost-boo'
  | 'tea-zen'
  | 'rocket-launch'
  | 'dab-pose'
  | 'pizza-party'
  | 'violin-cry'
  | 'crown-bow'
  | 'ocean-float'
  | 'deal-shades'
  | 'eureka-idea'
  | 'moon-gaze'
  | 'party-popper'
  | 'forest-nap'
  | 'fist-bump'
  | 'star-wish'
  | 'coffee-break'
  | 'victory-jump'
  | 'bongo-jam'
  | 'pedro-spin'
  | 'moo-chomp'
  | 'this-is-fine'
  | 'salad-nope'
  | 'maxwell-loop'
  | 'im-fine-like'
  | 'uiia-spin'
  | 'side-eye'
  | 'aqua-blush'
  | 'goose-honk'
  | 'corgi-shake'
  | 'cow-boogie'
  | 'marmot-scream'
  | 'red-panda-boo'
  | 'keyboard-jam'
  | 'borzoi-reach'
  | 'grumpy-nope'
  | 'noot-noot'
  | 'slime-bounce'
  | 'stonks-pump';

export type InteractionCategory = 'solo' | 'social' | 'playful' | 'zen';

export interface ActiveInteractionState {
  id: InteractionId;
  startedAt: number;
  expiresAt: number;
  partnerId?: string | null;
}

export type ComboKeywordType = 'deal' | 'fire' | 'rip' | EmoteId;

export interface AccessoryState {
  hat: HatId;
  glasses: GlassesId;
  held: HeldId;
  statusSign: string;
}

export interface ActiveEmoteState {
  id: EmoteId;
  magnified: boolean;
  expiresAt: number;
  contagious?: boolean;
}

export interface ActiveChatState {
  text: string;
  voteTag?: 'agree' | 'disagree' | null;
  expiresAt: number;
}

export interface PowerUpState {
  type: PowerUpType;
  expiresAt: number;
}

export interface ContagionPendingState {
  emoteId: EmoteId;
  sourceId: string;
  triggerAt: number;
}

export interface SpiritPlayerState {
  id: string;
  name: string;
  role: PlayerRole;
  isBot?: boolean;
  characterId: CharacterId;
  locomotion: LocomotionMode;
  accessories: AccessoryState;
  combinedForm?: CombineFormId | null;
  combinedWithId?: string | null;
  powerUp?: PowerUpState | null;
  pos: [number, number, number];
  vel: [number, number];
  facing: -1 | 1;
  animState: AvatarAnimState;
  actionUntil: number;
  boopCooldownUntil: number;
  activeEmote?: ActiveEmoteState | null;
  activeChat?: ActiveChatState | null;
  activeInteraction?: ActiveInteractionState | null;
  pendingContagion?: ContagionPendingState | null;
  /** True while the player is "locked in studying": lifted into the sky hub, aura-charged. */
  studying?: boolean;
  studyingSince?: number;
  joinedAt: number;
}

export interface FloorSticker {
  id: string;
  stickerId: StickerId;
  ownerId: string;
  ownerName: string;
  pos: [number, number, number];
  yaw?: number;
  createdAt: number;
  expiresAt: number;
}

export interface ActiveMicroEvent {
  id: string;
  kind: 'tangerine' | 'mystery_box' | 'knife_duck';
  pos: [number, number, number];
  vel: [number, number];
  reward: PowerUpType;
  startedAt: number;
  expiresAt: number;
}

export interface CombineOffer {
  id: string;
  fromId: string;
  fromName: string;
  toId: string;
  formId: CombineFormId;
  expiresAt: number;
}

export interface VotingZoneState {
  active: boolean;
  center: [number, number, number];
  radius: number;
  question: string;
  agreeLabel: string;
  disagreeLabel: string;
  agreeCount: number;
  disagreeCount: number;
  quickVoteAgree: number;
  quickVoteDisagree: number;
}

export interface VibeMetrics {
  vibeScore: number;
  totalBoops: number;
  totalCombos: number;
}

export interface RoomStateSnapshot {
  roomCode: string;
  spaceSlug: string;
  isPublic: boolean;
  silentMode: boolean;
  roleSwapMode: boolean;
  magnifyEmotes: boolean;
  serverTime: number;
  votingZone: VotingZoneState;
  vibeMetrics: VibeMetrics;
  players: SpiritPlayerState[];
  stickers: FloorSticker[];
  microEvent: ActiveMicroEvent | null;
  combineOffers: CombineOffer[];
  /** Sky gathering point of everyone currently studying (null when nobody studies). */
  studyHub?: [number, number, number] | null;
}

export interface RoomSummary {
  roomCode: string;
  spaceSlug: string;
  isPublic: boolean;
  playerCount: number;
  maxPlayers: number;
  vibeScore: number;
}

export type RoomEvent =
  | {
      type: 'boop';
      playerAId: string;
      playerBId: string;
      pos: [number, number, number];
      timestamp: number;
    }
  | {
      type: 'domino';
      sourceId: string;
      targetId: string;
      emoteId: EmoteId;
      timestamp: number;
    }
  | {
      type: 'map_combo';
      comboKey: ComboKeywordType;
      participantCount: number;
      pos: [number, number, number];
      timestamp: number;
    }
  | {
      type: 'micro_event_claim';
      playerId: string;
      playerName: string;
      reward: PowerUpType;
      pos: [number, number, number];
      timestamp: number;
    }
  | {
      type: 'combine_accepted';
      playerAId: string;
      playerBId: string;
      formId: CombineFormId;
      timestamp: number;
    }
  | {
      type: 'interaction';
      playerId: string;
      partnerId?: string | null;
      interactionId: InteractionId;
      vfx: SignatureVfxType;
      pos: [number, number, number];
      timestamp: number;
    };

/**
 * Interface abstracting Room Directory & Matchmaking so Local Dev runs in-memory
 * and 10M-user Production can swap in Redis Cluster + Consistent Hashing shards.
 */
export interface IRoomRegistry {
  joinPublicRoom(spaceSlug: string, spawnPos?: [number, number, number]): Promise<RoomSummary> | RoomSummary;
  createPrivateRoom(spaceSlug: string, spawnPos?: [number, number, number]): Promise<RoomSummary> | RoomSummary;
  findRoom(roomCode: string): Promise<RoomSummary | null> | RoomSummary | null;
  listPublicRooms(spaceSlug?: string): Promise<RoomSummary[]> | RoomSummary[];
}

export const CharacterIdSchema = z.enum([
  'meo-huh',
  'shiba-wheelchair',
  'vit-cam-dao',
  'capybara-chill',
  'cheems-buff',
  'meo-bongo',
  'tieu-ky-lan',
  'tieu-thanh-long',
  'ho-ly-chin-duoi',
  'tieu-phuong-hoang',
  'meo-than-tai',
  'robot-thu-cung',
  'pepe-sadge',
  'doge-classic',
  'nyan-pop',
  'meo-khoc-chuoi',
  'hac-long-nhi',
  'meo-popcat',
  'ech-uong-tra',
  'gau-truc-tre',
  'kim-quy-than',
  'meo-bong-ma',
  'chuot-hamster-khoc',
  'canh-cut-dab',
  'bach-tuoc-vui',
  'bach-ho-than',
  'ech-pepe-deal',
  'cho-shiba-hat',
  'tho-ngoc-trang',
  'tinh-linh-cay',
  'gau-meo-pedro',
  'ha-ma-moo-deng',
  'cho-this-is-fine',
  'meo-an-rau',
  'meo-xoay-maxwell',
  'meo-khoc-like',
  'meo-xoay-uiia',
  'cho-liec-mat',
  'ky-giong-hong',
  'ngong-troll',
  'corgi-lac-mong',
  'bo-sua-nhay',
  'soc-het-to',
  'gau-truc-do',
  'meo-ban-phim',
  'dom-lua-be',
  'khuc-go-mam',
  'rai-ca-cute',
  'tinh-linh-may',
  'nam-phat-sang',
  'den-long-nho',
  'hai-cau-mochi',
  'axolotl-hong',
  'cho-mui-dai',
  'meo-cau-co',
  'chim-noot-noot',
  'vua-slime',
  'nguoi-stonks',
]);

export const EmoteIdSchema = z.enum([
  'question',
  'laugh',
  'thumbsup',
  'heart',
  'angry',
  'zzz',
  'dance',
  'cry',
  'clap',
  'mindblown',
  'fire',
  'coffee',
  'bonk',
  'stonks',
  'sparkle',
  'skull',
  'boba',
  'gg',
  'rip',
  'rocket',
  'music',
  'popcorn',
  'trophy',
  'crown',
  'rainbow',
  'pizza',
  'shades',
  'ghost',
  'bulb',
  'confetti',
  'disco',
  'salad',
  'hippo',
  'fine_mug',
  'spin',
  'sad_like',
  'uiia',
  'side_eye',
  'axolotl',
  'honk',
  'corgi',
  'cow_dance',
  'scream_aaa',
  'panda_boo',
  'synth_keys',
  'borzoi_nose',
  'grumpy_no',
  'noot_horn',
  'slime_crown',
  'stonks_chart',
]);

export const SignatureVfxTypeSchema = z.enum([
  'question',
  'fire_wheelie',
  'knife_rage',
  'tangerine_onsen',
  'bonk_wave',
  'bongo_notes',
  'rainbow_stars',
  'dragon_orb',
  'sakura_tails',
  'phoenix_flame',
  'gold_coins',
  'holo_scan',
  'sadge_rain',
  'doge_wow_burst',
  'nyan_rainbow_trail',
  'banana_tear_splash',
  'void_ember_vortex',
  'popcat_bubbles',
  'tea_steam_chill',
  'bamboo_leaves',
  'jade_lotus_ripple',
  'ecto_spirit_wisps',
  'hamster_violin_notes',
  'frost_ice_shards',
  'ocean_bubble_pop',
  'thunder_tiger_claw',
  'deal_shades_flash',
  'heart_blush_burst',
  'moon_crescent_glow',
  'forest_firefly_swirl',
  'pedro_disco_spin',
  'moo_deng_splash',
  'fine_fire_ring',
  'salad_nope_wave',
  'maxwell_synth_spin',
  'sad_thumbs_spark',
  'uiia_vortex',
  'laser_glare',
  'pink_gill_bubbles',
  'golden_honk_bell',
  'corgi_heart_shake',
  'cow_disco_moo',
  'marmot_sonic_scream',
  'red_panda_pounce',
  'keyboard_synth_wave',
  'ember_wisp_dance',
  'sprout_log_bloom',
  'otter_pearl_splash',
  'cloud_puff_rainbow',
  'glow_shroom_spores',
  'lantern_wisp_glow',
  'mochi_seal_bubbles',
  'axolotl_gill_sparkle',
  'borzoi_nose_extend',
  'grumpy_nope_cloud',
  'noot_trumpet_wave',
  'slime_king_bounce',
  'stonks_arrow_boom',
]);

export const InteractionIdSchema = z.enum([
  'wave-hi',
  'spin-twirl',
  'backflip',
  'sit-chill',
  'high-five',
  'group-cheer',
  'bonk-tap',
  'tea-toast',
  'zen-meditate',
  'confetti-pop',
  'rock-out',
  'gg-salute',
  'ghost-boo',
  'tea-zen',
  'rocket-launch',
  'dab-pose',
  'pizza-party',
  'violin-cry',
  'crown-bow',
  'ocean-float',
  'deal-shades',
  'eureka-idea',
  'moon-gaze',
  'party-popper',
  'forest-nap',
  'fist-bump',
  'star-wish',
  'coffee-break',
  'victory-jump',
  'bongo-jam',
  'pedro-spin',
  'moo-chomp',
  'this-is-fine',
  'salad-nope',
  'maxwell-loop',
  'im-fine-like',
  'uiia-spin',
  'side-eye',
  'aqua-blush',
  'goose-honk',
  'corgi-shake',
  'cow-boogie',
  'marmot-scream',
  'red-panda-boo',
  'keyboard-jam',
  'borzoi-reach',
  'grumpy-nope',
  'noot-noot',
  'slime-bounce',
  'stonks-pump',
]);

export const LocomotionModeSchema = z.enum([
  'walk',
  'skateboard',
  'wheelchair',
  'cloud',
  'superman',
  'rocket-wheelchair',
  'ufo-abduct',
  'plastic-chair',
  'flying-slipper',
  'toilet-jet',
  'shopping-cart',
  'rainbow-nyan',
]);
export const HatIdSchema = z.enum(['none', 'party', 'crown', 'wizard', 'tangerine']);
export const GlassesIdSchema = z.enum(['none', 'shades', 'pixel']);
export const HeldIdSchema = z.enum(['none', 'boba', 'keyboard', 'sword', 'pencil']);
export const StickerIdSchema = z.enum([
  'huh',
  'bonk',
  'chill',
  'stonks',
  'fire',
  'heart10',
  'sadge',
  'smudge',
  'doge',
  'pedro',
]);
export const CombineFormIdSchema = z.enum(['loaf-cat', 'knight-duck', 'zen-capybara', 'dragon-lord']);
export const PlayerRoleSchema = z.enum(['host', 'member', 'intern']);
export const AvatarAnimStateSchema = z.enum(['idle', 'walk', 'jump', 'action', 'boop', 'contagion']);

export const ClientMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('join_room'),
    mode: z.enum(['public', 'private_create', 'private_join']),
    roomCode: z.string().trim().max(16).optional(),
    spaceSlug: z.string().trim().min(1).max(64),
    name: z.string().trim().min(1).max(20),
    role: PlayerRoleSchema.default('member'),
    characterId: CharacterIdSchema,
    spawnPos: z.tuple([z.number(), z.number(), z.number()]).optional(),
  }),
  z.object({
    type: z.literal('leave_room'),
  }),
  z.object({
    type: z.literal('move_input'),
    pos: z.tuple([z.number(), z.number(), z.number()]),
    vel: z.tuple([z.number(), z.number()]),
    facing: z.union([z.literal(-1), z.literal(1)]),
    animState: AvatarAnimStateSchema.optional(),
  }),
  z.object({
    type: z.literal('trigger_action'),
  }),
  z.object({
    type: z.literal('trigger_interaction'),
    interactionId: InteractionIdSchema,
  }),
  z.object({
    type: z.literal('change_character'),
    characterId: CharacterIdSchema,
  }),
  z.object({
    type: z.literal('send_chat'),
    text: z.string().trim().min(1).max(140),
  }),
  z.object({
    type: z.literal('send_emote'),
    emoteId: EmoteIdSchema,
    magnified: z.boolean().optional(),
    sourceId: z.string().max(64).optional(),
  }),
  z.object({
    type: z.literal('decline_contagion'),
  }),
  z.object({
    type: z.literal('update_accessories'),
    accessories: z.object({
      hat: HatIdSchema.optional(),
      glasses: GlassesIdSchema.optional(),
      held: HeldIdSchema.optional(),
      statusSign: z.string().max(32).optional(),
    }),
  }),
  z.object({
    type: z.literal('set_locomotion'),
    locomotion: LocomotionModeSchema,
  }),
  z.object({
    type: z.literal('place_sticker'),
    stickerId: StickerIdSchema,
    pos: z.tuple([z.number(), z.number(), z.number()]),
    yaw: z.number().finite().optional(),
  }),
  z.object({
    type: z.literal('toggle_voting_zone'),
    active: z.boolean(),
    center: z.tuple([z.number(), z.number(), z.number()]).optional(),
    question: z.string().trim().max(96).optional(),
    agreeLabel: z.string().trim().max(24).optional(),
    disagreeLabel: z.string().trim().max(24).optional(),
  }),
  z.object({
    type: z.literal('toggle_silent_mode'),
    silentMode: z.boolean(),
  }),
  z.object({
    type: z.literal('toggle_role_swap'),
    roleSwapMode: z.boolean(),
  }),
  z.object({
    type: z.literal('toggle_magnify_emotes'),
    magnifyEmotes: z.boolean(),
  }),
  z.object({
    type: z.literal('offer_combine'),
    targetId: z.string().optional(),
    formId: CombineFormIdSchema.optional(),
  }),
  z.object({
    type: z.literal('accept_combine'),
    offerId: z.string(),
  }),
  z.object({
    type: z.literal('spawn_micro_event'),
  }),
  z.object({
    type: z.literal('set_studying'),
    studying: z.boolean(),
  }),
  z.object({
    type: z.literal('boop_report'),
    partnerId: z.string().trim().min(1).max(64),
  }),
  z.object({
    type: z.literal('claim_micro_event'),
    eventId: z.string().trim().min(1).max(64),
  }),
  z.object({
    type: z.literal('bot_control'),
    action: z.enum(['spawn', 'clear', 'domino', 'combo', 'study']),
    count: z.number().int().min(1).max(12).optional(),
  }),
  z.object({
    type: z.literal('leave_queue'),
  }),
  z.object({
    type: z.literal('ping'),
    t: z.number(),
  }),
]);

export type ClientMessage = z.infer<typeof ClientMessageSchema>;

export type CompactMoveTuple = [
  id: string,
  x: number,
  y: number,
  z: number,
  vx: number,
  vz: number,
  facing: -1 | 1,
  animState: AvatarAnimState,
];

export interface RoomMetaPatch {
  silentMode: boolean;
  roleSwapMode: boolean;
  magnifyEmotes: boolean;
  votingZone: VotingZoneState;
  vibeMetrics: VibeMetrics;
  stickers: FloorSticker[];
  microEvent: ActiveMicroEvent | null;
  combineOffers: CombineOffer[];
  studyHub?: [number, number, number] | null;
}

export interface QueueStatusPayload {
  spaceSlug: string;
  position: number;
  queueLength: number;
  activeUsers: number;
  estimatedWaitSec: number;
  reason: 'searching_room' | 'server_full' | 'room_full';
}

export type ServerMessage =
  | {
      type: 'queue_status';
      queue: QueueStatusPayload;
    }
  | {
      type: 'queue_admitted';
      spaceSlug: string;
      roomCode: string;
    }
  | {
      type: 'joined_room';
      playerId: string;
      snapshot: RoomStateSnapshot;
    }
  | {
      type: 'room_snapshot';
      snapshot: RoomStateSnapshot;
      events: RoomEvent[];
    }
  | {
      type: 'room_delta';
      serverTime: number;
      moved?: CompactMoveTuple[];
      upsert?: SpiritPlayerState[];
      removed?: string[];
      roomPatch?: RoomMetaPatch;
      events?: RoomEvent[];
    }
  | {
      type: 'public_rooms';
      rooms: RoomSummary[];
    }
  | {
      type: 'error';
      code: string;
      message: string;
    }
  | {
      type: 'pong';
      t: number;
      serverTime: number;
    };

export const ACCESSORY_OPTIONS = {
  hats: ['none', 'party', 'crown', 'wizard', 'tangerine'] as const,
  glasses: ['none', 'shades', 'pixel'] as const,
  held: ['none', 'boba', 'keyboard', 'sword', 'pencil'] as const,
  locomotion: [
    'walk',
    'skateboard',
    'wheelchair',
    'cloud',
    'superman',
    'rocket-wheelchair',
    'ufo-abduct',
    'plastic-chair',
    'flying-slipper',
    'toilet-jet',
    'shopping-cart',
    'rainbow-nyan',
  ] as const,
  stickers: [
    'huh',
    'bonk',
    'chill',
    'stonks',
    'fire',
    'heart10',
    'sadge',
    'smudge',
    'doge',
    'pedro',
  ] as const,
  combineForms: ['loaf-cat', 'knight-duck', 'zen-capybara', 'dragon-lord'] as const,
  emotes: [
    'question',
    'laugh',
    'thumbsup',
    'heart',
    'angry',
    'zzz',
    'dance',
    'cry',
    'clap',
    'mindblown',
    'fire',
    'coffee',
    'bonk',
    'stonks',
    'sparkle',
    'skull',
    'boba',
    'gg',
    'rip',
    'rocket',
    'music',
    'popcorn',
    'trophy',
    'crown',
    'rainbow',
    'pizza',
    'shades',
    'ghost',
    'bulb',
    'confetti',
    'disco',
    'salad',
    'hippo',
    'fine_mug',
    'spin',
    'sad_like',
    'uiia',
    'side_eye',
    'axolotl',
    'honk',
    'corgi',
    'cow_dance',
    'scream_aaa',
    'panda_boo',
    'synth_keys',
    'borzoi_nose',
    'grumpy_no',
    'noot_horn',
    'slime_crown',
    'stonks_chart',
  ] as const,
  vfx: [
    'question',
    'fire_wheelie',
    'knife_rage',
    'tangerine_onsen',
    'bonk_wave',
    'bongo_notes',
    'rainbow_stars',
    'dragon_orb',
    'sakura_tails',
    'phoenix_flame',
    'gold_coins',
    'holo_scan',
    'sadge_rain',
    'doge_wow_burst',
    'nyan_rainbow_trail',
    'banana_tear_splash',
    'void_ember_vortex',
    'popcat_bubbles',
    'tea_steam_chill',
    'bamboo_leaves',
    'jade_lotus_ripple',
    'ecto_spirit_wisps',
    'hamster_violin_notes',
    'frost_ice_shards',
    'ocean_bubble_pop',
    'thunder_tiger_claw',
    'deal_shades_flash',
    'heart_blush_burst',
    'moon_crescent_glow',
    'forest_firefly_swirl',
    'pedro_disco_spin',
    'moo_deng_splash',
    'fine_fire_ring',
    'salad_nope_wave',
    'maxwell_synth_spin',
    'sad_thumbs_spark',
    'uiia_vortex',
    'laser_glare',
    'pink_gill_bubbles',
    'golden_honk_bell',
    'corgi_heart_shake',
    'cow_disco_moo',
    'marmot_sonic_scream',
    'red_panda_pounce',
    'keyboard_synth_wave',
    'ember_wisp_dance',
    'sprout_log_bloom',
    'otter_pearl_splash',
    'cloud_puff_rainbow',
    'glow_shroom_spores',
    'lantern_wisp_glow',
    'mochi_seal_bubbles',
    'axolotl_gill_sparkle',
    'borzoi_nose_extend',
    'grumpy_nope_cloud',
    'noot_trumpet_wave',
    'slime_king_bounce',
    'stonks_arrow_boom',
  ] as const,
  interactions: [
    'wave-hi',
    'spin-twirl',
    'backflip',
    'sit-chill',
    'high-five',
    'group-cheer',
    'bonk-tap',
    'tea-toast',
    'zen-meditate',
    'confetti-pop',
    'rock-out',
    'gg-salute',
    'ghost-boo',
    'tea-zen',
    'rocket-launch',
    'dab-pose',
    'pizza-party',
    'violin-cry',
    'crown-bow',
    'ocean-float',
    'deal-shades',
    'eureka-idea',
    'moon-gaze',
    'party-popper',
    'forest-nap',
    'fist-bump',
    'star-wish',
    'coffee-break',
    'victory-jump',
    'bongo-jam',
    'pedro-spin',
    'moo-chomp',
    'this-is-fine',
    'salad-nope',
    'maxwell-loop',
    'im-fine-like',
    'uiia-spin',
    'side-eye',
    'aqua-blush',
    'goose-honk',
    'corgi-shake',
    'cow-boogie',
    'marmot-scream',
    'red-panda-boo',
    'keyboard-jam',
    'borzoi-reach',
    'grumpy-nope',
    'noot-noot',
    'slime-bounce',
    'stonks-pump',
  ] as const,
};
