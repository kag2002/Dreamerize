import type { AudioConfig } from '../../../../shared/types/space';

/**
 * Dedicated 8-track soundtrack playlist for Sơn Thủy Mặc (Ink-Wash Sanctuary).
 * Files reside in `public/music/ink-wash-sanctuary/` and play via Fisher-Yates shuffle
 * without repeats until the full cycle completes.
 */
export const INK_WASH_PLAYLIST: readonly string[] = [
  '/music/ink-wash-sanctuary/Above_the_Cloud_Sea.mp3',
  '/music/ink-wash-sanctuary/above_the_ink_clouds.m4a',
  '/music/ink-wash-sanctuary/beneath_the_amber_ridge.m4a',
  '/music/ink-wash-sanctuary/beneath_the_frozen_bough.m4a',
  '/music/ink-wash-sanctuary/beneath_the_hanging_mountain.m4a',
  '/music/ink-wash-sanctuary/beneath_the_silver_arch.m4a',
  '/music/ink-wash-sanctuary/Between_the_Strokes.mp3',
  '/music/ink-wash-sanctuary/Brushing_the_Stream.mp3',
  '/music/ink-wash-sanctuary/Brushstrokes_on_Still_Water.mp3',
  '/music/ink-wash-sanctuary/calligraphy_at_dawn.m4a',
  '/music/ink-wash-sanctuary/Calligraphy_at_Noon.mp3',
  '/music/ink-wash-sanctuary/ink_and_morning_air.m4a',
  '/music/ink-wash-sanctuary/ink_and_still_water.m4a',
  '/music/ink-wash-sanctuary/mountains_at_first_light.m4a',
  '/music/ink-wash-sanctuary/path_above_the_mist.m4a',
  '/music/ink-wash-sanctuary/rainfall_at_the_hermitage.m4a',
  '/music/ink-wash-sanctuary/riverbank_at_dawn.m4a',
  '/music/ink-wash-sanctuary/spring_rain_on_paper.m4a',
  '/music/ink-wash-sanctuary/Still_Water_Calligraphy.mp3',
  '/music/ink-wash-sanctuary/the_unfolding_horizon.m4a',
  '/music/ink-wash-sanctuary/Tracing_the_Lines.mp3',
  '/music/ink-wash-sanctuary/upon_the_indigo_water.m4a',
  '/music/ink-wash-sanctuary/water_over_stone.m4a',
  '/music/ink-wash-sanctuary/where_clouds_touch_stone.m4a',
  '/music/ink-wash-sanctuary/Where_Streams_Meet_Stone.mp3',
];

export const INK_WASH_AUDIO_CONFIG: AudioConfig = {
  trackId: 'ink-wash-sanctuary-ambient',
  name: 'Sơn Thủy Mặc — Playlist (25 bài)',
  sourceUrl: INK_WASH_PLAYLIST[0],
  playlist: [
    '/music/ink-wash-sanctuary/Above_the_Cloud_Sea.mp3',
    '/music/ink-wash-sanctuary/Between_the_Strokes.mp3',
    '/music/ink-wash-sanctuary/Brushing_the_Stream.mp3',
    '/music/ink-wash-sanctuary/Brushstrokes_on_Still_Water.mp3',
    '/music/ink-wash-sanctuary/Calligraphy_at_Noon.mp3',
    '/music/ink-wash-sanctuary/Still_Water_Calligraphy.mp3',
    '/music/ink-wash-sanctuary/Tracing_the_Lines.mp3',
    '/music/ink-wash-sanctuary/Where_Streams_Meet_Stone.mp3',
    '/music/ink-wash-sanctuary/above_the_ink_clouds.m4a',
    '/music/ink-wash-sanctuary/beneath_the_amber_ridge.m4a',
    '/music/ink-wash-sanctuary/beneath_the_frozen_bough.m4a',
    '/music/ink-wash-sanctuary/beneath_the_hanging_mountain.m4a',
    '/music/ink-wash-sanctuary/beneath_the_silver_arch.m4a',
    '/music/ink-wash-sanctuary/calligraphy_at_dawn.m4a',
    '/music/ink-wash-sanctuary/ink_and_morning_air.m4a',
    '/music/ink-wash-sanctuary/ink_and_still_water.m4a',
    '/music/ink-wash-sanctuary/mountains_at_first_light.m4a',
    '/music/ink-wash-sanctuary/path_above_the_mist.m4a',
    '/music/ink-wash-sanctuary/rainfall_at_the_hermitage.m4a',
    '/music/ink-wash-sanctuary/riverbank_at_dawn.m4a',
    '/music/ink-wash-sanctuary/spring_rain_on_paper.m4a',
    '/music/ink-wash-sanctuary/the_unfolding_horizon.m4a',
    '/music/ink-wash-sanctuary/upon_the_indigo_water.m4a',
    '/music/ink-wash-sanctuary/water_over_stone.m4a',
    '/music/ink-wash-sanctuary/where_clouds_touch_stone.m4a',
  ],
  shuffle: true,
  defaultVolume: 0.65,
  loop: true,
  ambientType: 'audio_buffer',
  reverb: {
    decay: 3.0,
    wet: 0.3,
  },
};

export function toInkWashAudioConfig(): AudioConfig {
  return {
    ...INK_WASH_AUDIO_CONFIG,
    playlist: [...INK_WASH_PLAYLIST],
    reverb: INK_WASH_AUDIO_CONFIG.reverb
      ? { ...INK_WASH_AUDIO_CONFIG.reverb }
      : undefined,
  };
}
