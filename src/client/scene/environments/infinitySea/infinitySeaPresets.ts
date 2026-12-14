import * as THREE from 'three';

export type InfinitySkyPresetId = 'golden-dawn' | 'lavender-dusk' | 'astral-twilight';

export interface InfinitySkyPreset {
  id: InfinitySkyPresetId;
  nameVi: string;
  nameEn: string;
  subtitleVi: string;
  swatchHex: string;
  // Sky & atmosphere colors (hex -> THREE.Color)
  sunCore: string;
  sunHalo: string;
  horizonWarm: string;
  horizonScatter: string;
  skyMid: string;
  skyZenith: string;
  // Cloud shading
  cloudLit: string;
  cloudShadow: string;
  cloudSilver: string;
  // Shallow salt-flat water tint
  waterShallow: string;
  waterFloor: string;
  // Comet & sparkle aura palette (Kimi no Na wa / Makoto Shinkai)
  cometCore: string;
  cometAura: string;
  cometAccent: string;
  cometVisibility: number;
  // Lighting & sun/moon direction
  sunElevation: number;
  sunAzimuth: number;
  sunDiscSize: number;
  starIntensity: number;
  exposure: number;
  bloomStrength: number;
  bloomThreshold: number;
  keyLightColor: string;
  keyLightIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  rimLightColor: string;
  moteColor: string;
}

export const INFINITY_SKY_PRESETS: Record<InfinitySkyPresetId, InfinitySkyPreset> = {
  'golden-dawn': {
    id: 'golden-dawn',
    nameVi: 'Bình Minh Hổ Phách',
    nameEn: 'Golden Iridescence',
    subtitleVi: 'Hổ phách ấm, san hô hồng & sao chổi rực sáng',
    swatchHex: '#FFB36B',
    sunCore: '#FFF7E2',
    sunHalo: '#FFB46E',
    horizonWarm: '#F094A8',
    horizonScatter: '#F5DEDB',
    skyMid: '#5A9BD8',
    skyZenith: '#113068',
    cloudLit: '#FFE4BE',
    cloudShadow: '#425288',
    cloudSilver: '#FFD496',
    waterShallow: '#5C8EB8',
    waterFloor: '#C9C0B6',
    cometCore: '#FFFDF8',
    cometAura: '#8BE2FF',
    cometAccent: '#F898C4',
    cometVisibility: 0.90,
    sunElevation: 0.112,
    sunAzimuth: 0.0,
    sunDiscSize: 0.034,
    starIntensity: 0.24,
    exposure: 0.96,
    bloomStrength: 0.36,
    bloomThreshold: 0.90,
    keyLightColor: '#FFD6A0',
    keyLightIntensity: 1.85,
    hemiSkyColor: '#8EC5E8',
    hemiGroundColor: '#E5B29A',
    hemiIntensity: 0.78,
    rimLightColor: '#FFDBA6',
    moteColor: '#FFE8C2',
  },
  'lavender-dusk': {
    id: 'lavender-dusk',
    nameVi: 'Hoàng Hôn Oải Hương',
    nameEn: 'Lavender Twilight',
    subtitleVi: 'Tím pastel, cam đào & sao chổi lấp lánh',
    swatchHex: '#C58AD6',
    sunCore: '#FFE7CC',
    sunHalo: '#FF8A6C',
    horizonWarm: '#DC72A4',
    horizonScatter: '#E6ACC8',
    skyMid: '#483D8B',
    skyZenith: '#0B1036',
    cloudLit: '#FFBEAA',
    cloudShadow: '#231F4C',
    cloudSilver: '#FF9B84',
    waterShallow: '#534A82',
    waterFloor: '#AE97AE',
    cometCore: '#FFF8FE',
    cometAura: '#94DCFF',
    cometAccent: '#F88CD4',
    cometVisibility: 0.98,
    sunElevation: 0.095,
    sunAzimuth: 0.36,
    sunDiscSize: 0.038,
    starIntensity: 0.58,
    exposure: 0.96,
    bloomStrength: 0.40,
    bloomThreshold: 0.86,
    keyLightColor: '#FFA98E',
    keyLightIntensity: 1.6,
    hemiSkyColor: '#8470B8',
    hemiGroundColor: '#C48199',
    hemiIntensity: 0.72,
    rimLightColor: '#FFBFA8',
    moteColor: '#F5C4E5',
  },
  'astral-twilight': {
    id: 'astral-twilight',
    nameVi: 'Chạng Vạng Tinh Hà',
    nameEn: 'Starlight Astral Dusk',
    subtitleVi: 'Xanh lam đêm, tinh hà & mưa sao chổi phản chiếu',
    swatchHex: '#7AAAE6',
    sunCore: '#F4F9FF',
    sunHalo: '#689EE6',
    horizonWarm: '#342A5E',
    horizonScatter: '#2B3E74',
    skyMid: '#122254',
    skyZenith: '#03081C',
    cloudLit: '#6A8FC8',
    cloudShadow: '#0A132C',
    cloudSilver: '#C2E0FF',
    waterShallow: '#0E203D',
    waterFloor: '#1F3554',
    cometCore: '#FFFFFF',
    cometAura: '#7EE2FF',
    cometAccent: '#F68AD4',
    cometVisibility: 1.0,
    sunElevation: 0.145,
    sunAzimuth: -0.28,
    sunDiscSize: 0.030,
    starIntensity: 1.0,
    exposure: 1.04,
    bloomStrength: 0.45,
    bloomThreshold: 0.82,
    keyLightColor: '#B5D4FF',
    keyLightIntensity: 1.25,
    hemiSkyColor: '#3E6299',
    hemiGroundColor: '#192C4A',
    hemiIntensity: 0.62,
    rimLightColor: '#C4E0FF',
    moteColor: '#B8D8FF',
  },
};

export const INFINITY_PRESET_LIST: InfinitySkyPreset[] = [
  INFINITY_SKY_PRESETS['golden-dawn'],
  INFINITY_SKY_PRESETS['lavender-dusk'],
  INFINITY_SKY_PRESETS['astral-twilight'],
];

export interface InterpolatedSkyState {
  sunCore: THREE.Color;
  sunHalo: THREE.Color;
  horizonWarm: THREE.Color;
  horizonScatter: THREE.Color;
  skyMid: THREE.Color;
  skyZenith: THREE.Color;
  cloudLit: THREE.Color;
  cloudShadow: THREE.Color;
  cloudSilver: THREE.Color;
  waterShallow: THREE.Color;
  waterFloor: THREE.Color;
  cometCore: THREE.Color;
  cometAura: THREE.Color;
  cometAccent: THREE.Color;
  cometVisibility: number;
  keyLightColor: THREE.Color;
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  rimLightColor: THREE.Color;
  moteColor: THREE.Color;
  sunDir: THREE.Vector3;
  sunElevation: number;
  sunAzimuth: number;
  sunDiscSize: number;
  starIntensity: number;
  exposure: number;
  bloomStrength: number;
  bloomThreshold: number;
  keyLightIntensity: number;
  hemiIntensity: number;
}

export function createSkyState(preset: InfinitySkyPreset): InterpolatedSkyState {
  const dir = computeSunDirection(preset.sunElevation, preset.sunAzimuth, new THREE.Vector3());
  return {
    sunCore: new THREE.Color(preset.sunCore),
    sunHalo: new THREE.Color(preset.sunHalo),
    horizonWarm: new THREE.Color(preset.horizonWarm),
    horizonScatter: new THREE.Color(preset.horizonScatter),
    skyMid: new THREE.Color(preset.skyMid),
    skyZenith: new THREE.Color(preset.skyZenith),
    cloudLit: new THREE.Color(preset.cloudLit),
    cloudShadow: new THREE.Color(preset.cloudShadow),
    cloudSilver: new THREE.Color(preset.cloudSilver),
    waterShallow: new THREE.Color(preset.waterShallow),
    waterFloor: new THREE.Color(preset.waterFloor),
    cometCore: new THREE.Color(preset.cometCore),
    cometAura: new THREE.Color(preset.cometAura),
    cometAccent: new THREE.Color(preset.cometAccent),
    cometVisibility: preset.cometVisibility,
    keyLightColor: new THREE.Color(preset.keyLightColor),
    hemiSkyColor: new THREE.Color(preset.hemiSkyColor),
    hemiGroundColor: new THREE.Color(preset.hemiGroundColor),
    rimLightColor: new THREE.Color(preset.rimLightColor),
    moteColor: new THREE.Color(preset.moteColor),
    sunDir: dir,
    sunElevation: preset.sunElevation,
    sunAzimuth: preset.sunAzimuth,
    sunDiscSize: preset.sunDiscSize,
    starIntensity: preset.starIntensity,
    exposure: preset.exposure,
    bloomStrength: preset.bloomStrength,
    bloomThreshold: preset.bloomThreshold,
    keyLightIntensity: preset.keyLightIntensity,
    hemiIntensity: preset.hemiIntensity,
  };
}

export function computeSunDirection(
  elevation: number,
  azimuth: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const cosEl = Math.cos(elevation);
  out.set(Math.sin(azimuth) * cosEl, Math.sin(elevation), -Math.cos(azimuth) * cosEl).normalize();
  return out;
}

const _tmpColor = new THREE.Color();

export function dampSkyState(
  current: InterpolatedSkyState,
  target: InfinitySkyPreset,
  lambda: number,
  delta: number,
): void {
  const t = 1 - Math.exp(-lambda * delta);

  const lerpHex = (col: THREE.Color, hex: string) => {
    _tmpColor.set(hex);
    col.lerp(_tmpColor, t);
  };

  lerpHex(current.sunCore, target.sunCore);
  lerpHex(current.sunHalo, target.sunHalo);
  lerpHex(current.horizonWarm, target.horizonWarm);
  lerpHex(current.horizonScatter, target.horizonScatter);
  lerpHex(current.skyMid, target.skyMid);
  lerpHex(current.skyZenith, target.skyZenith);
  lerpHex(current.cloudLit, target.cloudLit);
  lerpHex(current.cloudShadow, target.cloudShadow);
  lerpHex(current.cloudSilver, target.cloudSilver);
  lerpHex(current.waterShallow, target.waterShallow);
  lerpHex(current.waterFloor, target.waterFloor);
  lerpHex(current.cometCore, target.cometCore);
  lerpHex(current.cometAura, target.cometAura);
  lerpHex(current.cometAccent, target.cometAccent);
  lerpHex(current.keyLightColor, target.keyLightColor);
  lerpHex(current.hemiSkyColor, target.hemiSkyColor);
  lerpHex(current.hemiGroundColor, target.hemiGroundColor);
  lerpHex(current.rimLightColor, target.rimLightColor);
  lerpHex(current.moteColor, target.moteColor);

  current.cometVisibility = THREE.MathUtils.lerp(current.cometVisibility, target.cometVisibility, t);
  current.sunElevation = THREE.MathUtils.lerp(current.sunElevation, target.sunElevation, t);
  current.sunAzimuth = THREE.MathUtils.lerp(current.sunAzimuth, target.sunAzimuth, t);
  computeSunDirection(current.sunElevation, current.sunAzimuth, current.sunDir);

  current.sunDiscSize = THREE.MathUtils.lerp(current.sunDiscSize, target.sunDiscSize, t);
  current.starIntensity = THREE.MathUtils.lerp(current.starIntensity, target.starIntensity, t);
  current.exposure = THREE.MathUtils.lerp(current.exposure, target.exposure, t);
  current.bloomStrength = THREE.MathUtils.lerp(current.bloomStrength, target.bloomStrength, t);
  current.bloomThreshold = THREE.MathUtils.lerp(current.bloomThreshold, target.bloomThreshold, t);
  current.keyLightIntensity = THREE.MathUtils.lerp(
    current.keyLightIntensity,
    target.keyLightIntensity,
    t,
  );
  current.hemiIntensity = THREE.MathUtils.lerp(current.hemiIntensity, target.hemiIntensity, t);
}
