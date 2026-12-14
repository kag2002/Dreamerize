import * as THREE from 'three';

export type KaleidoscopePaletteId =
  | 'kusama-cosmos'
  | 'teamlab-crystal'
  | 'palace-amber'
  | 'sakura-aurora';

export interface KaleidoscopePalette {
  id: KaleidoscopePaletteId;
  name: string;
  subtitle: string;
  swatchHex: [string, string, string];
  bgHex: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  fogHex: string;
  metalHex: string;
  floorTintHex: string;
  mirrorTintHex: string;
  crystalHex: string;
  crystalEmissiveHex: string;
  keyLightHex: string;
  rimLightHex: string;
}

export const DEFAULT_KALEIDOSCOPE_PALETTE_ID: KaleidoscopePaletteId = 'kusama-cosmos';

export const KALEIDOSCOPE_PALETTES: Record<KaleidoscopePaletteId, KaleidoscopePalette> = {
  'kusama-cosmos': {
    id: 'kusama-cosmos',
    name: 'Vũ Trụ Kusama',
    subtitle: 'Kusama Lanterns & Silver-Emerald Mirror',
    swatchHex: ['#FFD17A', '#2AD1C9', '#7B61FF'],
    bgHex: '#030710',
    primaryHex: '#FFD17A',
    secondaryHex: '#2AD1C9',
    accentHex: '#7B61FF',
    fogHex: '#030b14',
    metalHex: '#E3BE74',
    floorTintHex: '#071420',
    // Classic physical iron-glass silvered mirror with crisp teal-emerald multi-bounce depth
    mirrorTintHex: '#d4f2ec',
    crystalHex: '#2ad1c9',
    crystalEmissiveHex: '#0c434a',
    keyLightHex: '#ffebd0',
    rimLightHex: '#2ad1c9',
  },
  'teamlab-crystal': {
    id: 'teamlab-crystal',
    name: 'Pha Lê teamLab',
    subtitle: 'Infinite Crystal Universe & Diamond Mirror',
    swatchHex: ['#5AF2FF', '#6B8CFF', '#EAF7FF'],
    bgHex: '#020714',
    primaryHex: '#EAF7FF',
    secondaryHex: '#5AF2FF',
    accentHex: '#6B8CFF',
    fogHex: '#030a1c',
    metalHex: '#D5E5F5',
    floorTintHex: '#061228',
    // High-clarity diamond-arctic mirror reflection
    mirrorTintHex: '#d6ecff',
    crystalHex: '#5ae4ff',
    crystalEmissiveHex: '#0d365c',
    keyLightHex: '#e3f4ff',
    rimLightHex: '#6b8cff',
  },
  'palace-amber': {
    id: 'palace-amber',
    name: 'Hoàng Kim & Hồng Ngọc',
    subtitle: 'Hall of Mirrors & Venetian Amber-Ruby',
    swatchHex: ['#FFB85C', '#F24D74', '#FFF0D6'],
    bgHex: '#100409',
    primaryHex: '#FFB85C',
    secondaryHex: '#F24D74',
    accentHex: '#FFF0D6',
    fogHex: '#15060c',
    metalHex: '#E5A86E',
    floorTintHex: '#180810',
    // Warm gilded antique champagne-bronze mirror reflection
    mirrorTintHex: '#f5ded0',
    crystalHex: '#f2577a',
    crystalEmissiveHex: '#541225',
    keyLightHex: '#ffe3bd',
    rimLightHex: '#f24d74',
  },
  'sakura-aurora': {
    id: 'sakura-aurora',
    name: 'Cực Quang Anh Đào',
    subtitle: 'Sakura Blossom & Opalescent Pearl Mirror',
    swatchHex: ['#FF82BA', '#4BF2C5', '#F9E6B3'],
    bgHex: '#080614',
    primaryHex: '#FF82BA',
    secondaryHex: '#4BF2C5',
    accentHex: '#F9E6B3',
    fogHex: '#0b081b',
    metalHex: '#E2CBE0',
    floorTintHex: '#100c20',
    // Soft opalescent pearl-violet mirror glass
    mirrorTintHex: '#eee0f7',
    crystalHex: '#ff8cc2',
    crystalEmissiveHex: '#4b163b',
    keyLightHex: '#ffe6f2',
    rimLightHex: '#4bf2c5',
  },
};

export const KALEIDOSCOPE_PALETTE_LIST: readonly KaleidoscopePalette[] = [
  KALEIDOSCOPE_PALETTES['kusama-cosmos'],
  KALEIDOSCOPE_PALETTES['teamlab-crystal'],
  KALEIDOSCOPE_PALETTES['palace-amber'],
  KALEIDOSCOPE_PALETTES['sakura-aurora'],
];

export function getKaleidoscopePalette(id?: string): KaleidoscopePalette {
  if (id && id in KALEIDOSCOPE_PALETTES) {
    return KALEIDOSCOPE_PALETTES[id as KaleidoscopePaletteId];
  }
  return KALEIDOSCOPE_PALETTES[DEFAULT_KALEIDOSCOPE_PALETTE_ID];
}

export function createPaletteColors(palette: KaleidoscopePalette) {
  return {
    bg: new THREE.Color(palette.bgHex),
    primary: new THREE.Color(palette.primaryHex),
    secondary: new THREE.Color(palette.secondaryHex),
    accent: new THREE.Color(palette.accentHex),
    fog: new THREE.Color(palette.fogHex),
    metal: new THREE.Color(palette.metalHex),
    floorTint: new THREE.Color(palette.floorTintHex),
    mirrorTint: new THREE.Color(palette.mirrorTintHex),
  };
}
