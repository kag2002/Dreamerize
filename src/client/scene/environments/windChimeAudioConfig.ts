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
 * Meditative Zen Koshi wind-chime + whisper-quiet gentle breeze soundscape
 * (sparse warm harmonic chimes spaced ~12–18s apart with peaceful silence
 * between phrases, arranged from a CC0 Koshi harmonic wind chime recording).
 */
export const WIND_CHIME_AUDIO_CONFIG: WindChimeAudioConfig = {
  trackId: 'wind-chime-sanctuary-ambient',
  name: 'Thiền Định Chuông Gió Koshi (Thanh Tịnh)',
  sourceUrl: '/music/wind-chime-zen-meditation.m4a',
  defaultVolume: 0.68,
  loop: true,
  ambientType: 'audio_buffer',
  reverb: {
    decay: 3.4,
    wet: 0.38,
  },
  licenseMetadata: {
    originalTitle: 'Windglockenspiel.Koshi.ogg (Zen Meditation Arrangement)',
    creator: 'Wikimedia Commons contributor (CC0 1.0) — meditative arrangement',
    location: 'Studio Koshi harmonic wind chime recording',
    licenseName: 'Creative Commons CC0 1.0 Universal (Public Domain Dedication)',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Windglockenspiel.Koshi.ogg',
    sourceFileUrl: 'https://upload.wikimedia.org/wikipedia/commons/a/a6/Windglockenspiel.Koshi.ogg',
    durationSeconds: 180,
    fileSizeBytes: 3694006,
    formatSummary: 'AAC (M4A), Stereo 2ch, 44100 Hz, ~162.5 kbps',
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
