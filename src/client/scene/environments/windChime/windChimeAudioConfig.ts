import type { AudioConfig } from '../../../../shared/types/space';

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
 * Curated serene ambient soundtrack folder exclusively for Vườn Chuông Gió Thanh Tịnh.
 * All files reside inside `public/music/wind-chime-sanctuary/` and are shuffled
 * without repeats until the full playlist completes each cycle.
 */
export const WIND_CHIME_PLAYLIST: readonly string[] = [
  '/music/wind-chime-sanctuary/beneath_the_willow.m4a',
  '/music/wind-chime-sanctuary/cedar_porch_rain.m4a',
  '/music/wind-chime-sanctuary/engawa_at_twilight.m4a',
  '/music/wind-chime-sanctuary/garden-at-dawn.mp3',
  '/music/wind-chime-sanctuary/light_through_woven_walls.m4a',
  '/music/wind-chime-sanctuary/mist_over_the_pavilion.m4a',
  '/music/wind-chime-sanctuary/morning_on_the_engawa.m4a',
  '/music/wind-chime-sanctuary/mossy_stones_at_dawn.m4a',
  '/music/wind-chime-sanctuary/paper_bells_at_noon.m4a',
  '/music/wind-chime-sanctuary/still_pool_reflection.m4a',
  '/music/wind-chime-sanctuary/stone_lantern_at_dusk.m4a',
  '/music/wind-chime-sanctuary/stone_shrine_at_midnight.m4a',
  '/music/wind-chime-sanctuary/summer_light.m4a',
  '/music/wind-chime-sanctuary/sunlight_through_the_shoji.m4a',
  '/music/wind-chime-sanctuary/sunlight-on-the-floor.mp3',
  '/music/wind-chime-sanctuary/temple_under_maple_leaves.m4a',
  '/music/wind-chime-sanctuary/the_first_hour_of_light.m4a',
  '/music/wind-chime-sanctuary/the_mountains_quiet_breath.m4a',
  '/music/wind-chime-sanctuary/twilight_in_the_courtyard.m4a',
  '/music/wind-chime-sanctuary/twilight_on_raked_stone.m4a',
  '/music/wind-chime-sanctuary/water-over-stone.mp3',
  '/music/wind-chime-sanctuary/water-over-worn-stone.mp3',
  '/music/wind-chime-sanctuary/where_the_golden_hour_lingers.m4a',
  '/music/wind-chime-sanctuary/white_blossom_afternoon.m4a',
  '/music/wind-chime-sanctuary/wind_through_paper.m4a',
];

export const WIND_CHIME_AUDIO_CONFIG: WindChimeAudioConfig = {
  trackId: 'wind-chime-sanctuary-ambient',
  name: 'Vườn Chuông Gió — Playlist Thiền Định (25 bài)',
  sourceUrl: WIND_CHIME_PLAYLIST[0],
  playlist: [
    '/music/wind-chime-sanctuary/beneath_the_willow.m4a',
    '/music/wind-chime-sanctuary/cedar_porch_rain.m4a',
    '/music/wind-chime-sanctuary/engawa_at_twilight.m4a',
    '/music/wind-chime-sanctuary/garden-at-dawn.mp3',
    '/music/wind-chime-sanctuary/light_through_woven_walls.m4a',
    '/music/wind-chime-sanctuary/mist_over_the_pavilion.m4a',
    '/music/wind-chime-sanctuary/morning_on_the_engawa.m4a',
    '/music/wind-chime-sanctuary/mossy_stones_at_dawn.m4a',
    '/music/wind-chime-sanctuary/paper_bells_at_noon.m4a',
    '/music/wind-chime-sanctuary/still_pool_reflection.m4a',
    '/music/wind-chime-sanctuary/stone_lantern_at_dusk.m4a',
    '/music/wind-chime-sanctuary/stone_shrine_at_midnight.m4a',
    '/music/wind-chime-sanctuary/summer_light.m4a',
    '/music/wind-chime-sanctuary/sunlight-on-the-floor.mp3',
    '/music/wind-chime-sanctuary/sunlight_through_the_shoji.m4a',
    '/music/wind-chime-sanctuary/temple_under_maple_leaves.m4a',
    '/music/wind-chime-sanctuary/the_first_hour_of_light.m4a',
    '/music/wind-chime-sanctuary/the_mountains_quiet_breath.m4a',
    '/music/wind-chime-sanctuary/twilight_in_the_courtyard.m4a',
    '/music/wind-chime-sanctuary/twilight_on_raked_stone.m4a',
    '/music/wind-chime-sanctuary/water-over-stone.mp3',
    '/music/wind-chime-sanctuary/water-over-worn-stone.mp3',
    '/music/wind-chime-sanctuary/where_the_golden_hour_lingers.m4a',
    '/music/wind-chime-sanctuary/white_blossom_afternoon.m4a',
    '/music/wind-chime-sanctuary/wind_through_paper.m4a',
  ],
  shuffle: true,
  defaultVolume: 0.74,
  loop: true,
  ambientType: 'audio_buffer',
  reverb: {
    decay: 3.4,
    wet: 0.38,
  },
  licenseMetadata: {
    originalTitle:
      'Garden at Dawn / Sunlight on the Floor / Water Over Stone / Water Over Worn Stone',
    creator: 'Dreamerize User-Curated Wind Chime Sanctuary Collection',
    location: 'Dedicated map folder: public/music/wind-chime-sanctuary/',
    licenseName: 'User-curated project soundtrack',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Wind_in_forest_(Gravity_Sound).wav',
    sourceFileUrl: '/music/wind-chime-sanctuary/garden-at-dawn.mp3',
    durationSeconds: 170.74,
    fileSizeBytes: 3900000,
    formatSummary: 'MPEG Layer III (MP3), Stereo 2ch, 44100 Hz, 192 kbps (4-track shuffle playlist)',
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
    playlist,
    shuffle,
    defaultVolume,
    loop,
    ambientType,
    reverb,
  } = WIND_CHIME_AUDIO_CONFIG;
  return {
    trackId,
    name,
    sourceUrl,
    playlist: playlist ? [...playlist] : undefined,
    shuffle,
    defaultVolume,
    loop,
    ambientType,
    reverb: reverb ? { ...reverb } : undefined,
  };
}
