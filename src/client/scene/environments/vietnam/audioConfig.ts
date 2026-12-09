import type { AudioConfig } from '../../../../shared/types/space';

/**
 * Dedicated 25-track soundtrack playlist for Việt Nam Kỳ Vĩ (Vietnam Heritage).
 * Plays via Fisher-Yates shuffle without repeats until the full cycle completes.
 */
export const VIETNAM_PLAYLIST: readonly string[] = [
  '/music/Bronze_Drums_at_the_Pass.mp3',
  '/music/Above_The_Cloud_Line.mp3',
  '/music/Above_the_Sea_of_Clouds.mp3',
  '/music/Breath_Of_The_High_Peak.mp3',
  '/music/Clouds_Over_the_Valley.mp3',
  '/music/Mist_Over_the_High_Peaks.mp3',
  '/music/Mist_Over_the_Summit.mp3',
  '/music/Still_Water_at_the_Summit.mp3',
  '/music/The_Cartographer_s_Desk.mp3',
  '/music/vietnam-heritage/above_the_cloud_line.m4a',
  '/music/vietnam-heritage/amber_currents_at_dusk.m4a',
  '/music/vietnam-heritage/bamboo_and_stone.m4a',
  '/music/vietnam-heritage/da_lat_mornings.m4a',
  '/music/vietnam-heritage/gold_upon_the_lotus.m4a',
  '/music/vietnam-heritage/lanterns_on_the_thu_bon.m4a',
  '/music/vietnam-heritage/limestone_morning.m4a',
  '/music/vietnam-heritage/mist_upon_the_emerald_slope.m4a',
  '/music/vietnam-heritage/moonlight_on_the_perfumed_river.m4a',
  '/music/vietnam-heritage/morning_at_the_jade_gate.m4a',
  '/music/vietnam-heritage/ochre_and_stone.m4a',
  '/music/vietnam-heritage/saigon_park_nocturne.m4a',
  '/music/vietnam-heritage/still_water_at_daybreak.m4a',
  '/music/vietnam-heritage/terraced_dawn.m4a',
  '/music/vietnam-heritage/twilight_reflected.m4a',
  '/music/vietnam-heritage/under_the_clay_roof.m4a',
];

export const VIETNAM_AUDIO_CONFIG: AudioConfig = {
  trackId: 'vietnam-heritage-ambient',
  name: 'Việt Nam Kỳ Vĩ — Playlist (25 bài)',
  sourceUrl: VIETNAM_PLAYLIST[0],
  playlist: [...VIETNAM_PLAYLIST],
  shuffle: true,
  defaultVolume: 0.72,
  loop: true,
  ambientType: 'audio_buffer',
  reverb: {
    decay: 2.4,
    wet: 0.28,
  },
};

export function toVietnamAudioConfig(): AudioConfig {
  return {
    ...VIETNAM_AUDIO_CONFIG,
    playlist: [...VIETNAM_PLAYLIST],
    reverb: VIETNAM_AUDIO_CONFIG.reverb
      ? { ...VIETNAM_AUDIO_CONFIG.reverb }
      : undefined,
  };
}
