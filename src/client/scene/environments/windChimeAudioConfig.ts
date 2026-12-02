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
 * Genuine Japanese wind-chime + gentle outdoor breeze ambient recording
 * (Tanabata Furin wind-chime installation at Miyajidake Shrine, Fukuoka, Japan),
 * sourced under Creative Commons Public Domain Mark 1.0.
 */
export const WIND_CHIME_AUDIO_CONFIG: WindChimeAudioConfig = {
  trackId: 'wind-chime-sanctuary-ambient',
  name: 'Vườn Chuông Gió Thanh Tịnh (Miyajidake Furin)',
  sourceUrl: '/music/wind-chime-sanctuary.mp3',
  defaultVolume: 0.78,
  loop: true,
  ambientType: 'audio_buffer',
  reverb: {
    decay: 2.8,
    wet: 0.32,
  },
  licenseMetadata: {
    originalTitle: '7-1 Miyaji Motomachi, Fukutsu, Fukuoka 811-3309, Japan - Miyajidake Wind Chimes',
    creator: 'thomasmartinnutt (Radio Aporee Maps)',
    location: 'Miyajidake Shrine, Fukutsu, Fukuoka, Japan',
    licenseName: 'Creative Commons Public Domain Mark 1.0 (CC-PDM / Royalty-Free)',
    licenseUrl: 'https://creativecommons.org/publicdomain/mark/1.0/',
    sourcePageUrl: 'https://archive.org/details/aporee_65280_75384',
    sourceFileUrl: 'https://archive.org/download/aporee_65280_75384/LongwinfchimesMASTER.mp3',
    durationSeconds: 605.33,
    fileSizeBytes: 16333997,
    formatSummary: 'MPEG Layer III (MP3), Stereo 2ch, 48000 Hz, VBR ~215.6 kbps',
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
