import type { AudioConfig } from '../../../shared/types/space';

export interface WindChimeAudioLicenseMetadata {
  /** Human-readable track title from the source archive. */
  originalTitle: string;
  /** Field recordist / creator handle on the source archive. */
  creator: string;
  /** Recording location and context. */
  location: string;
  /** License name (Public Domain Mark 1.0 / royalty-free). */
  licenseName: string;
  /** Canonical license URI. */
  licenseUrl: string;
  /** Canonical archive item URL. */
  sourcePageUrl: string;
  /** Direct source file URL. */
  sourceFileUrl: string;
  /** Verified duration in seconds (via afinfo). */
  durationSeconds: number;
  /** File size in bytes. */
  fileSizeBytes: number;
  /** Stream format summary. */
  formatSummary: string;
}

export interface WindChimeAudioConfig extends AudioConfig {
  /** Royalty-free / Public Domain provenance & stream verification metadata. */
  licenseMetadata: WindChimeAudioLicenseMetadata;
}

/**
 * Continuous meditative Zen Koshi wind-chime + real gentle forest wind soundscape
 * (continuous CC0 Koshi harmonic chimes blended seamlessly with real CC BY 4.0
 * forest breeze swells so both wind and chimes remain calmly present throughout).
 */
export const WIND_CHIME_AUDIO_CONFIG: WindChimeAudioConfig = {
  trackId: 'wind-chime-sanctuary-ambient',
  name: 'Thiền Định Chuông Gió Koshi & Gió Rừng Thanh Tịnh',
  sourceUrl: '/music/wind-chime-zen-meditation.m4a',
  defaultVolume: 0.74,
  loop: true,
  ambientType: 'audio_buffer',
  reverb: {
    decay: 3.4,
    wet: 0.38,
  },
  licenseMetadata: {
    originalTitle:
      'Windglockenspiel.Koshi.ogg (CC0) + Wind in forest (Gravity Sound).wav (CC BY 4.0)',
    creator: 'Wikimedia Commons CC0 contributor + Gravity Sound (CC BY 4.0)',
    location: 'Continuous Koshi harmonic wind chimes + natural forest breeze mix',
    licenseName:
      'Creative Commons CC0 1.0 (Koshi Chimes) & CC BY 4.0 (Gravity Sound Forest Wind)',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    sourcePageUrl:
      'https://commons.wikimedia.org/wiki/File:Wind_in_forest_(Gravity_Sound).wav',
    sourceFileUrl:
      'https://upload.wikimedia.org/wikipedia/commons/4/47/Wind_in_forest_%28Gravity_Sound%29.wav',
    durationSeconds: 180,
    fileSizeBytes: 4242199,
    formatSummary: 'AAC (M4A), Stereo 2ch, 44100 Hz, ~186.8 kbps',
  },
};

/**
 * Returns a plain `AudioConfig` object stripped of extra metadata properties
 * for strict schema / persistence payloads.
 */
export function toWindChimeSpaceAudioConfig(): AudioConfig {
  const {
    trackId,
    name,
    sourceUrl,
    defaultVolume,
    loop,
    ambientType,
    reverb,
  } = WIND_CHIME_AUDIO_CONFIG;
  return {
    trackId,
    name,
    sourceUrl,
    defaultVolume,
    loop,
    ambientType,
    reverb: reverb ? { ...reverb } : undefined,
  };
}
