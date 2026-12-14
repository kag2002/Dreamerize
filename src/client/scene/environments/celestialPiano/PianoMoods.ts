import * as THREE from 'three';

export type PianoMoodId =
  | 'moonlight'
  | 'golden'
  | 'aurora'
  | 'baroque-gold'
  | 'cyber-synth'
  | 'jade-zen';

export interface PianoMoodPalette {
  id: PianoMoodId;
  nameVi: string;
  nameEn: string;
  skyTopHex: string;
  skyHorizonHex: string;
  fogHex: string;
  leftHandPrimaryHex: string;
  leftHandSecondaryHex: string;
  rightHandPrimaryHex: string;
  rightHandSecondaryHex: string;
  rippleHex: string;
  accentMetalHex: string;
  keyLightHex: string;
  rimLightHex: string;
  swatches: [string, string, string];
}

export const PIANO_MOODS: Record<PianoMoodId, PianoMoodPalette> = {
  moonlight: {
    id: 'moonlight',
    nameVi: 'Huyền Ngọc Cổ Tích',
    nameEn: 'Ethereal Jade Aether',
    skyTopHex: '#030714',
    skyHorizonHex: '#07142b',
    fogHex: '#050b1c',
    leftHandPrimaryHex: '#1de9b6',
    leftHandSecondaryHex: '#9d6bff',
    rightHandPrimaryHex: '#38e8ff',
    rightHandSecondaryHex: '#ffd166',
    rippleHex: '#7ef9ff',
    accentMetalHex: '#ffd166',
    keyLightHex: '#fff0d4',
    rimLightHex: '#38e8ff',
    swatches: ['#07142b', '#1de9b6', '#ffd166'],
  },
  golden: {
    id: 'golden',
    nameVi: 'Hoàng Hôn Hổ Phách',
    nameEn: 'Amber Dusk',
    skyTopHex: '#0c0616',
    skyHorizonHex: '#21102a',
    fogHex: '#170c22',
    leftHandPrimaryHex: '#9d6bff',
    leftHandSecondaryHex: '#ff8c42',
    rightHandPrimaryHex: '#ffd166',
    rightHandSecondaryHex: '#ffe8a3',
    rippleHex: '#ffdf91',
    accentMetalHex: '#ffd166',
    keyLightHex: '#ffe7bf',
    rimLightHex: '#ff8c42',
    swatches: ['#21102a', '#ff8c42', '#ffd166'],
  },
  aurora: {
    id: 'aurora',
    nameVi: 'Cực Quang Ngọc Bích',
    nameEn: 'Emerald Aurora',
    skyTopHex: '#030a14',
    skyHorizonHex: '#071c2b',
    fogHex: '#051422',
    leftHandPrimaryHex: '#9d6bff',
    leftHandSecondaryHex: '#38e8ff',
    rightHandPrimaryHex: '#1de9b6',
    rightHandSecondaryHex: '#ffd166',
    rippleHex: '#9fffe8',
    accentMetalHex: '#ffd166',
    keyLightHex: '#e6fff9',
    rimLightHex: '#1de9b6',
    swatches: ['#071c2b', '#1de9b6', '#9d6bff'],
  },
  'baroque-gold': {
    id: 'baroque-gold',
    nameVi: 'Kim Quang Lễ Hội',
    nameEn: 'Golden Festival',
    skyTopHex: '#0b0714',
    skyHorizonHex: '#1e1326',
    fogHex: '#140c1d',
    leftHandPrimaryHex: '#ff8c42',
    leftHandSecondaryHex: '#1de9b6',
    rightHandPrimaryHex: '#ffd166',
    rightHandSecondaryHex: '#fff3c4',
    rippleHex: '#ffe49e',
    accentMetalHex: '#ffd166',
    keyLightHex: '#fff1cc',
    rimLightHex: '#ff8c42',
    swatches: ['#1e1326', '#ff8c42', '#ffd166'],
  },
  'cyber-synth': {
    id: 'cyber-synth',
    nameVi: 'Tinh Vân Tím Sâu',
    nameEn: 'Deep Nebula Violet',
    skyTopHex: '#060314',
    skyHorizonHex: '#170a33',
    fogHex: '#100726',
    leftHandPrimaryHex: '#9d6bff',
    leftHandSecondaryHex: '#ec4899',
    rightHandPrimaryHex: '#38e8ff',
    rightHandSecondaryHex: '#ffd166',
    rippleHex: '#d8b4fe',
    accentMetalHex: '#ffd166',
    keyLightHex: '#ede9fe',
    rimLightHex: '#9d6bff',
    swatches: ['#170a33', '#9d6bff', '#38e8ff'],
  },
  'jade-zen': {
    id: 'jade-zen',
    nameVi: 'Ngũ Cung Ngọc Bích',
    nameEn: 'Pentatonic Spirit Jade',
    skyTopHex: '#030d12',
    skyHorizonHex: '#082226',
    fogHex: '#05181d',
    leftHandPrimaryHex: '#1de9b6',
    leftHandSecondaryHex: '#10b981',
    rightHandPrimaryHex: '#38e8ff',
    rightHandSecondaryHex: '#ffd166',
    rippleHex: '#a7f3d0',
    accentMetalHex: '#ffd166',
    keyLightHex: '#e6fff5',
    rimLightHex: '#1de9b6',
    swatches: ['#082226', '#1de9b6', '#ffd166'],
  },
};

export interface AetherAtmospherePreset {
  id: PianoMoodId;
  labelVi: string;
  swatchHex: string;
}

export const AETHER_ATMOSPHERE_PRESETS: AetherAtmospherePreset[] = [
  { id: 'moonlight', labelVi: 'Huyền Ngọc Cổ Tích', swatchHex: '#1de9b6' },
  { id: 'cyber-synth', labelVi: 'Tinh Vân Tím Sâu', swatchHex: '#9d6bff' },
  { id: 'baroque-gold', labelVi: 'Kim Quang Lễ Hội', swatchHex: '#ffd166' },
];

export const PIANO_MOOD_LIST: PianoMoodPalette[] = [
  PIANO_MOODS.moonlight,
  PIANO_MOODS.golden,
  PIANO_MOODS.aurora,
  PIANO_MOODS['baroque-gold'],
  PIANO_MOODS['cyber-synth'],
  PIANO_MOODS['jade-zen'],
];

export const DEFAULT_PIANO_MOOD: PianoMoodId = 'moonlight';

export interface LiveMoodColors {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  fog: THREE.Color;
  leftPrimary: THREE.Color;
  leftSecondary: THREE.Color;
  rightPrimary: THREE.Color;
  rightSecondary: THREE.Color;
  ripple: THREE.Color;
  accentMetal: THREE.Color;
  keyLight: THREE.Color;
  rimLight: THREE.Color;
}

export function createLiveMoodColors(moodId: PianoMoodId = DEFAULT_PIANO_MOOD): LiveMoodColors {
  const m = PIANO_MOODS[moodId] ?? PIANO_MOODS.moonlight;
  return {
    skyTop: new THREE.Color(m.skyTopHex),
    skyHorizon: new THREE.Color(m.skyHorizonHex),
    fog: new THREE.Color(m.fogHex),
    leftPrimary: new THREE.Color(m.leftHandPrimaryHex),
    leftSecondary: new THREE.Color(m.leftHandSecondaryHex),
    rightPrimary: new THREE.Color(m.rightHandPrimaryHex),
    rightSecondary: new THREE.Color(m.rightHandSecondaryHex),
    ripple: new THREE.Color(m.rippleHex),
    accentMetal: new THREE.Color(m.accentMetalHex),
    keyLight: new THREE.Color(m.keyLightHex),
    rimLight: new THREE.Color(m.rimLightHex),
  };
}

export function lerpLiveMoodColors(
  current: LiveMoodColors,
  target: LiveMoodColors,
  alpha: number,
): void {
  const t = Math.min(1, Math.max(0, alpha));
  current.skyTop.lerp(target.skyTop, t);
  current.skyHorizon.lerp(target.skyHorizon, t);
  current.fog.lerp(target.fog, t);
  current.leftPrimary.lerp(target.leftPrimary, t);
  current.leftSecondary.lerp(target.leftSecondary, t);
  current.rightPrimary.lerp(target.rightPrimary, t);
  current.rightSecondary.lerp(target.rightSecondary, t);
  current.ripple.lerp(target.ripple, t);
  current.accentMetal.lerp(target.accentMetal, t);
  current.keyLight.lerp(target.keyLight, t);
  current.rimLight.lerp(target.rimLight, t);
}
