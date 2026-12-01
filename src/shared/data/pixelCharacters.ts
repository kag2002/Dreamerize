import { CharacterCategory, CharacterId, CombineFormId, SignatureVfxType } from '../types/multiplayer';

/**
 * Palette & 16x16 compact pixel-art definitions using single-char color tokens.
 * '.' = transparent, 'K' = outline, other tokens defined per character.
 */
export type PixelGrid16 = readonly string[];

export interface PixelCharacterSpec {
  id: CharacterId;
  category: CharacterCategory;
  accentColor: string;
  primaryColor: string;
  secondaryColor: string;
  outlineColor: string;
  signatureVfx: SignatureVfxType;
  palette: Record<string, string>;
  frames: {
    idle0: PixelGrid16;
    idle1: PixelGrid16;
    walk0: PixelGrid16;
    walk1: PixelGrid16;
    action0: PixelGrid16;
    action1: PixelGrid16;
  };
}

// Reusable 16x16 chibi cat/dog/duck/dragon silhouettes tuned for crisp HD-2D sprite rendering
const CAT_BASE_0: PixelGrid16 = [
  '................',
  '...KK......KK...',
  '..KPPK....KPPK..',
  '..KPPKKKKKKPPK..',
  '..KPPPPPPPPPPK..',
  '..KPPEPPPPPEPK..',
  '..KPPPPNNPPPPK..',
  '...KKKKKKKKKK...',
  '....KPPPPPPK....',
  '...KPPSSSSPPK...',
  '...KPPSSSSPPK.K.',
  '...KPPPPPPPPKKP.',
  '....KKKKKKKKKK..',
  '....KPK..KPK....',
  '....KK....KK....',
  '................',
];

const CAT_BASE_1: PixelGrid16 = [
  '................',
  '................',
  '...KK......KK...',
  '..KPPK....KPPK..',
  '..KPPKKKKKKPPK..',
  '..KPPPPPPPPPPK..',
  '..KPPEPPPPPEPK..',
  '..KPPPPNNPPPPK..',
  '...KKKKKKKKKK...',
  '...KPPSSSSPPK...',
  '..KPPPSSSSPPPKK.',
  '...KPPPPPPPPKKP.',
  '....KKKKKKKKKK..',
  '...KPK....KPK...',
  '...KK......KK...',
  '................',
];

const SHIBA_WHEEL_0: PixelGrid16 = [
  '................',
  '...KK....KK.....',
  '..KPPK..KPPK....',
  '..KPPKKKKPPK....',
  '..KPPGGGGPPK....',
  '..KPPSSSSPPK....',
  '...KKKKKKKK.....',
  '..KCCPPPPPPK....',
  '..KCPSSSSPPK....',
  '.KKWKKKKKKWKK...',
  'KWWAWWKKWWAWWK..',
  'KWWWWKAAKWWWWK..',
  '.KKKK....KKKK...',
  '................',
  '................',
  '................',
];

const SHIBA_WHEEL_1: PixelGrid16 = [
  '................',
  '....KK....KK....',
  '...KPPK..KPPK...',
  '...KPPKKKKPPK...',
  '...KPPGGGGPPK...',
  '...KPPSSSSPPK...',
  '....KKKKKKKK....',
  '..KCCPPPPPPK....',
  '..KCPSSSSPPK....',
  '.KKWKKKKKKWKK...',
  'KWAAWWKKWWAAWK..',
  'KWWWWKAAKWWWWK..',
  '.KKKK....KKKK...',
  '................',
  '................',
  '................',
];

const DUCK_KNIFE_0: PixelGrid16 = [
  '................',
  '.....KKKKKK.....',
  '....KPPPPPPK....',
  '....KPPEPPPKKK..',
  '....KPPPPKOOOK..',
  '....KPPPPKKKK...',
  '...KPPPPPPPK.KK.',
  '..KPPPPPPPPKKMK.',
  '..KPPPPPPPPKKMK.',
  '..KPPPPPPPPK.KH.',
  '...KKKKKKKKK.K..',
  '.....KPK.KPK....',
  '....KOOK.KOOK...',
  '................',
  '................',
  '................',
];

const DUCK_KNIFE_1: PixelGrid16 = [
  '................',
  '.....KKKKKK.....',
  '....KPPPPPPK.KK.',
  '....KPPEPPPKKMK.',
  '....KPPPPKOOOMK.',
  '....KPPPPKKKKKH.',
  '...KPPPPPPPK.K..',
  '..KPPPPPPPPK....',
  '..KPPPPPPPPK....',
  '...KKKKKKKK.....',
  '....KPK..KPK....',
  '...KOOK..KOOK...',
  '................',
  '................',
  '................',
  '................',
];

const CAPY_CHILL_0: PixelGrid16 = [
  '......KKKK......',
  '.....KOOOOOK....',
  '....KKKKKKKK....',
  '...KPPPPPPPPK...',
  '..KPEPPPPPPPEK..',
  '..KPPPPNNPPPPK..',
  '..KPPPPPPPPPPK..',
  '..KTTTTTTTTTTK..',
  '..KTTTTTTTTTTK..',
  '.KBBBBBBBBBBBBK.',
  '.KBBBBWWWWBBBBK.',
  '.KBBBBBBBBBBBBK.',
  '..KKKKKKKKKKKK..',
  '................',
  '................',
  '................',
];

const CAPY_CHILL_1: PixelGrid16 = [
  '.......KKKK.....',
  '......KOOOOOK...',
  '....KKKKKKKK....',
  '...KPPPPPPPPK...',
  '..KPKPPPPPPKPK..',
  '..KPPPPNNPPPPK..',
  '..KPPPPPPPPPPK..',
  '..KTTTTTTTTTTK..',
  '..KTTTTTTTTTTK..',
  '.KBBBBBBBBBBBBK.',
  '.KBBBBWWWWBBBBK.',
  '.KBBBBBBBBBBBBK.',
  '..KKKKKKKKKKKK..',
  '................',
  '................',
  '................',
];

const CHEEMS_BUFF_0: PixelGrid16 = [
  '....KK....KK....',
  '...KPPK..KPPK...',
  '...KPPKKKKPPK...',
  '...KPPEPPPEPK...',
  '...KPPPSSPPPK...',
  '.KKKKKKKKKKKKKK.',
  'KPPPPPPPPPPPPPPK',
  'KPPSSSSSSSSSSPPK',
  'KPPKPPPPPPPPKPPK',
  '.KK.KPPPPPPK.KK.',
  '....KPPPPPPK....',
  '....KPPKKPPK....',
  '....KPK..KPK....',
  '....KK....KK....',
  '................',
  '................',
];

const CHEEMS_BUFF_1: PixelGrid16 = [
  '....KK....KK.KK.',
  '...KPPK..KPPKBBK',
  '...KPPKKKKPPKBBK',
  '...KPPEPPPEPKBK.',
  '...KPPPSSPPPKBK.',
  '.KKKKKKKKKKKKKK.',
  'KPPPPPPPPPPPPPK.',
  'KPPSSSSSSSSSSPK.',
  'KPPKPPPPPPPPK...',
  '.KK.KPPPPPPK....',
  '....KPPPPPPK....',
  '....KPPKKPPK....',
  '...KPK....KPK...',
  '...KK......KK...',
  '................',
  '................',
];

const BONGO_CAT_0: PixelGrid16 = [
  '...KK......KK...',
  '..KPPK....KPPK..',
  '..KPPKKKKKKPPK..',
  '..KPPPPPPPPPPK..',
  '..KPPEPPPPPEPK..',
  '..KPPPPNNPPPPK..',
  '..KPKKKKKKKKPK..',
  '..KPK.KPPK.KPK..',
  '.KKKK.KKKK.KKKK.',
  'KBBBBK....KBBBBK',
  'KWWWWK....KWWWWK',
  'KBBBBK....KBBBBK',
  '.KKKK......KKKK.',
  '................',
  '................',
  '................',
];

const BONGO_CAT_1: PixelGrid16 = [
  '...KK......KK...',
  '..KPPK....KPPK..',
  '..KPPKKKKKKPPK..',
  '..KPPPPPPPPPPK..',
  '..KPPEPPPPPEPK..',
  '..KPPPPNNPPPPK..',
  '...KKKKKKKKKK...',
  '..KPPPPPPPPPPK..',
  '.KKKKKKKKKKKKKK.',
  'KBBBBKPPPPKBBBBK',
  'KWWWWKPPPPKWWWWK',
  'KBBBBK....KBBBBK',
  '.KKKK......KKKK.',
  '................',
  '................',
  '................',
];

const DRAGON_QILIN_0: PixelGrid16 = [
  '..KK......KK....',
  '..KGGK..KGGK....',
  '..KPPKKKKPPK....',
  '.KPPPPPPPPPPK...',
  '.KPPEPPPPPEPK...',
  '.KPPPPSSPPPPK...',
  '..KKKKKKKKKK....',
  '..KWWPPPPPPKK...',
  '.KWWKPPSSPPKPK..',
  '..KKKPPPPPPKPK..',
  '....KPPPPPPKK...',
  '....KPK..KPK....',
  '....KK....KK....',
  '................',
  '................',
  '................',
];

const DRAGON_QILIN_1: PixelGrid16 = [
  '..KK......KK....',
  '..KGGK..KGGK....',
  '..KPPKKKKPPK....',
  '.KPPPPPPPPPPK...',
  '.KPPEPPPPPEPK...',
  '.KPPPPSSPPPPK...',
  '..KKKKKKKKKK....',
  '.KWWKPPPPPPKK...',
  'KWWWKPPSSPPKPK..',
  '.KKKKPPPPPPKK...',
  '...KPPPPPPPK....',
  '...KPK....KPK...',
  '...KK......KK...',
  '................',
  '................',
  '................',
];

const FOX_NINE_0: PixelGrid16 = [
  '..KK......KK....',
  '.KPPK....KPPK...',
  '.KPSSKKKKSSPK...',
  '..KPPPPPPPPK....',
  '..KPPEPPPEPK....',
  '...KPPNNPPK.....',
  'KK..KKKKKK..KK..',
  'KSSKPPPPPPKSSK..',
  'KPPKPSSSSPKPPK..',
  '.KK.KPPPPK.KK...',
  '.KK.KPKKPK.KK...',
  'KSSKKK..KKKSSK..',
  '.KK........KK...',
  '................',
  '................',
  '................',
];

const FOX_NINE_1: PixelGrid16 = [
  '..KK......KK....',
  '.KPPK....KPPK...',
  '.KPSSKKKKSSPK...',
  '..KPPPPPPPPK....',
  '..KPPEPPPEPK....',
  '...KPPNNPPK.....',
  'KKK.KKKKKK.KKK..',
  'KSSKPPPPPPKSSK..',
  'KSSKPSSSSPKSSK..',
  'KPPK.KPPK.KPPK..',
  '.KK..K..K..KK...',
  '....KK..KK......',
  '................',
  '................',
  '................',
  '................',
];

const PHOENIX_0: PixelGrid16 = [
  '......KKKK......',
  '....KKGGGGKK....',
  '....KPPPPPPK....',
  '....KPPEOEPK....',
  '....KPPKKPPK....',
  '.KKKPPPPPPPPKKK.',
  'KSSSPPPPPPPPSSSK',
  'KGGGPPPPPPPPGGGK',
  '.KKK.KPPPPK.KKK.',
  '.....KSSSSK.....',
  '.....KPKKPK.....',
  '....KOOKKOOK....',
  '................',
  '................',
  '................',
  '................',
];

const PHOENIX_1: PixelGrid16 = [
  '......KKKK......',
  '.KK.KKGGGGKK.KK.',
  'KSSKKPPPPPPKKSSK',
  'KGGGKPEOOEPKGGGK',
  '.KK.KPPPPPPK.KK.',
  '....KPPPPPPK....',
  '....KPPSSPPK....',
  '....KPPPPPPK....',
  '.....KKKKKK.....',
  '....KPK..KPK....',
  '...KOOK..KOOK...',
  '................',
  '................',
  '................',
  '................',
  '................',
];

const ROBOT_0: PixelGrid16 = [
  '.......KK.......',
  '......KAAK......',
  '....KKKKKKKK....',
  '...KPPPPPPPPK...',
  '...KPKKKKKKPK...',
  '...KPKAAAAKPK...',
  '...KPKKKKKKPK...',
  '....KKKKKKKK....',
  '..KKPPPPPPPPKK..',
  '.KPPKPPSSPPKPPK.',
  '.KPPKPPPPPPKPPK.',
  '..KK.KKKKKK.KK..',
  '.....KPKKPK.....',
  '.....KK..KK.....',
  '................',
  '................',
];

const ROBOT_1: PixelGrid16 = [
  '......KAAK......',
  '.......KK.......',
  '....KKKKKKKK....',
  '...KPPPPPPPPK...',
  '...KPKKKKKKPK...',
  '...KPKCAAAKPK...',
  '...KPKKKKKKPK...',
  '....KKKKKKKK....',
  '..KKPPPPPPPPKK..',
  '.KPPKPPAAAPKPPK.',
  '.KPPKPPPPPPKPPK.',
  '..KK.KKKKKK.KK..',
  '....KPK..KPK....',
  '....KK....KK....',
  '................',
  '................',
];

export const PIXEL_CHARACTERS: PixelCharacterSpec[] = [
  {
    id: 'meo-huh',
    category: 'meme',
    accentColor: '#94a3b8',
    primaryColor: '#cbd5e1',
    secondaryColor: '#f8fafc',
    outlineColor: '#1e293b',
    signatureVfx: 'question',
    palette: { K: '#1e293b', P: '#9ca3af', S: '#f8fafc', E: '#0f172a', N: '#f472b6' },
    frames: { idle0: CAT_BASE_0, idle1: CAT_BASE_1, walk0: CAT_BASE_1, walk1: CAT_BASE_0, action0: CAT_BASE_1, action1: CAT_BASE_0 },
  },
  {
    id: 'shiba-wheelchair',
    category: 'meme',
    accentColor: '#f97316',
    primaryColor: '#f59e0b',
    secondaryColor: '#fef3c7',
    outlineColor: '#27272a',
    signatureVfx: 'fire_wheelie',
    palette: { K: '#1e1b18', P: '#f59e0b', S: '#fef3c7', G: '#111827', C: '#ef4444', W: '#94a3b8', A: '#fb923c' },
    frames: { idle0: SHIBA_WHEEL_0, idle1: SHIBA_WHEEL_1, walk0: SHIBA_WHEEL_1, walk1: SHIBA_WHEEL_0, action0: SHIBA_WHEEL_1, action1: SHIBA_WHEEL_0 },
  },
  {
    id: 'vit-cam-dao',
    category: 'meme',
    accentColor: '#e2e8f0',
    primaryColor: '#ffffff',
    secondaryColor: '#fb923c',
    outlineColor: '#0f172a',
    signatureVfx: 'knife_rage',
    palette: { K: '#0f172a', P: '#f8fafc', O: '#f97316', E: '#dc2626', M: '#cbd5e1', H: '#78350f' },
    frames: { idle0: DUCK_KNIFE_0, idle1: DUCK_KNIFE_1, walk0: DUCK_KNIFE_1, walk1: DUCK_KNIFE_0, action0: DUCK_KNIFE_1, action1: DUCK_KNIFE_0 },
  },
  {
    id: 'capybara-chill',
    category: 'meme',
    accentColor: '#b45309',
    primaryColor: '#a16207',
    secondaryColor: '#fde047',
    outlineColor: '#292524',
    signatureVfx: 'tangerine_onsen',
    palette: { K: '#292524', P: '#a16207', O: '#f97316', E: '#1c1917', N: '#451a03', T: '#38bdf8', B: '#92400e', W: '#bae6fd' },
    frames: { idle0: CAPY_CHILL_0, idle1: CAPY_CHILL_1, walk0: CAPY_CHILL_1, walk1: CAPY_CHILL_0, action0: CAPY_CHILL_1, action1: CAPY_CHILL_0 },
  },
  {
    id: 'cheems-buff',
    category: 'meme',
    accentColor: '#eab308',
    primaryColor: '#facc15',
    secondaryColor: '#fef08a',
    outlineColor: '#422006',
    signatureVfx: 'bonk_wave',
    palette: { K: '#422006', P: '#eab308', S: '#fef9c3', E: '#1c1917', B: '#92400e' },
    frames: { idle0: CHEEMS_BUFF_0, idle1: CHEEMS_BUFF_1, walk0: CHEEMS_BUFF_1, walk1: CHEEMS_BUFF_0, action0: CHEEMS_BUFF_1, action1: CHEEMS_BUFF_0 },
  },
  {
    id: 'meo-bongo',
    category: 'meme',
    accentColor: '#f43f5e',
    primaryColor: '#ffffff',
    secondaryColor: '#fda4af',
    outlineColor: '#1e293b',
    signatureVfx: 'bongo_notes',
    palette: { K: '#1e293b', P: '#ffffff', E: '#0f172a', N: '#fb7185', B: '#d97706', W: '#fef3c7' },
    frames: { idle0: BONGO_CAT_0, idle1: BONGO_CAT_1, walk0: BONGO_CAT_1, walk1: BONGO_CAT_0, action0: BONGO_CAT_1, action1: BONGO_CAT_0 },
  },
  {
    id: 'tieu-ky-lan',
    category: 'mythic',
    accentColor: '#34d399',
    primaryColor: '#6ee7b7',
    secondaryColor: '#fef08a',
    outlineColor: '#064e3b',
    signatureVfx: 'rainbow_stars',
    palette: { K: '#064e3b', P: '#6ee7b7', S: '#ecfdf5', G: '#fde047', E: '#7c3aed', W: '#a7f3d0' },
    frames: { idle0: DRAGON_QILIN_0, idle1: DRAGON_QILIN_1, walk0: DRAGON_QILIN_1, walk1: DRAGON_QILIN_0, action0: DRAGON_QILIN_1, action1: DRAGON_QILIN_0 },
  },
  {
    id: 'tieu-thanh-long',
    category: 'mythic',
    accentColor: '#38bdf8',
    primaryColor: '#60a5fa',
    secondaryColor: '#bae6fd',
    outlineColor: '#1e3a8a',
    signatureVfx: 'dragon_orb',
    palette: { K: '#1e3a8a', P: '#38bdf8', S: '#e0f2fe', G: '#fef08a', E: '#0f172a', W: '#7dd3fc' },
    frames: { idle0: DRAGON_QILIN_0, idle1: DRAGON_QILIN_1, walk0: DRAGON_QILIN_1, walk1: DRAGON_QILIN_0, action0: DRAGON_QILIN_1, action1: DRAGON_QILIN_0 },
  },
  {
    id: 'ho-ly-chin-duoi',
    category: 'mythic',
    accentColor: '#f472b6',
    primaryColor: '#fbcfe8',
    secondaryColor: '#ffffff',
    outlineColor: '#831843',
    signatureVfx: 'sakura_tails',
    palette: { K: '#831843', P: '#fff1f2', S: '#f472b6', E: '#be185d', N: '#fb7185' },
    frames: { idle0: FOX_NINE_0, idle1: FOX_NINE_1, walk0: FOX_NINE_1, walk1: FOX_NINE_0, action0: FOX_NINE_1, action1: FOX_NINE_0 },
  },
  {
    id: 'tieu-phuong-hoang',
    category: 'mythic',
    accentColor: '#fb7185',
    primaryColor: '#f97316',
    secondaryColor: '#fde047',
    outlineColor: '#7c2d12',
    signatureVfx: 'phoenix_flame',
    palette: { K: '#7c2d12', P: '#f97316', S: '#ef4444', G: '#fde047', O: '#f59e0b', E: '#1e293b' },
    frames: { idle0: PHOENIX_0, idle1: PHOENIX_1, walk0: PHOENIX_1, walk1: PHOENIX_0, action0: PHOENIX_1, action1: PHOENIX_0 },
  },
  {
    id: 'meo-than-tai',
    category: 'animal',
    accentColor: '#fbbf24',
    primaryColor: '#fffbeb',
    secondaryColor: '#ef4444',
    outlineColor: '#451a03',
    signatureVfx: 'gold_coins',
    palette: { K: '#451a03', P: '#fffbeb', S: '#fbbf24', E: '#1c1917', N: '#ef4444' },
    frames: { idle0: CAT_BASE_0, idle1: BONGO_CAT_1, walk0: CAT_BASE_1, walk1: CAT_BASE_0, action0: BONGO_CAT_0, action1: BONGO_CAT_1 },
  },
  {
    id: 'robot-thu-cung',
    category: 'elemental',
    accentColor: '#22d3ee',
    primaryColor: '#cbd5e1',
    secondaryColor: '#38bdf8',
    outlineColor: '#0f172a',
    signatureVfx: 'holo_scan',
    palette: { K: '#0f172a', P: '#cbd5e1', S: '#64748b', A: '#22d3ee', C: '#a855f7' },
    frames: { idle0: ROBOT_0, idle1: ROBOT_1, walk0: ROBOT_1, walk1: ROBOT_0, action0: ROBOT_1, action1: ROBOT_0 },
  },
];

const CHAR_MAP = new Map<CharacterId, PixelCharacterSpec>(PIXEL_CHARACTERS.map((c) => [c.id, c]));

export function getCharacterById(id: CharacterId): PixelCharacterSpec {
  return CHAR_MAP.get(id) ?? PIXEL_CHARACTERS[0];
}

export const COMBINE_FORM_SPECS: Record<CombineFormId, { accent: string; baseChar: CharacterId; label: string }> = {
  'loaf-cat': { accent: '#d97706', baseChar: 'meo-huh', label: 'Loaf Cat' },
  'knight-duck': { accent: '#60a5fa', baseChar: 'vit-cam-dao', label: 'Knight Duck' },
  'zen-capybara': { accent: '#22c55e', baseChar: 'capybara-chill', label: 'Zen Capybara' },
  'dragon-lord': { accent: '#a855f7', baseChar: 'tieu-thanh-long', label: 'Dragon Lord' },
};
