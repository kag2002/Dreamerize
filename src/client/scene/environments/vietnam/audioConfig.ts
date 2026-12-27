import type { AudioConfig } from '../../../../shared/types/space';

/**
 * Dedicated 25-track soundtrack playlist for Việt Nam Kỳ Vĩ (Vietnam Heritage).
 * Plays via Fisher-Yates shuffle without repeats until the full cycle completes.
 */
export const VIETNAM_PLAYLIST: readonly string[] = [
  '/music/vietnam-heritage/above_the_cloud_line.m4a',
  '/music/vietnam-heritage/amber_currents_at_dusk.m4a',
  '/music/vietnam-heritage/ba_na_cloud_bridge.m4a',
  '/music/vietnam-heritage/bamboo_and_stone.m4a',
  '/music/vietnam-heritage/ban_gioc_misty_falls.m4a',
  '/music/vietnam-heritage/cat_ba_jade_cove.m4a',
  '/music/vietnam-heritage/da_lat_mornings.m4a',
  '/music/vietnam-heritage/da_lat_pine_mist.m4a',
  '/music/vietnam-heritage/gold_upon_the_lotus.m4a',
  '/music/vietnam-heritage/ha_long_emerald_mist.m4a',
  '/music/vietnam-heritage/hanoi_old_quarter_dawn.m4a',
  '/music/vietnam-heritage/hoi_an_silk_evening.m4a',
  '/music/vietnam-heritage/hue_imperial_courtyard.m4a',
  '/music/vietnam-heritage/imperial_citadel_rain.m4a',
  '/music/vietnam-heritage/khue_van_cac_twilight.m4a',
  '/music/vietnam-heritage/lanterns_on_the_thu_bon.m4a',
  '/music/vietnam-heritage/limestone_morning.m4a',
  '/music/vietnam-heritage/lotus_pond_at_one_pillar.m4a',
  '/music/vietnam-heritage/mekong_drifting_dawn.m4a',
  '/music/vietnam-heritage/mist_upon_the_emerald_slope.m4a',
  '/music/vietnam-heritage/moonlight_on_the_perfumed_river.m4a',
  '/music/vietnam-heritage/morning_at_the_jade_gate.m4a',
  '/music/vietnam-heritage/my_son_ancient_brick.m4a',
  '/music/vietnam-heritage/nha_trang_dawn_tide.m4a',
  '/music/vietnam-heritage/ochre_and_stone.m4a',
  '/music/vietnam-heritage/phong_nha_emerald_cavern.m4a',
  '/music/vietnam-heritage/red_river_golden_hour.m4a',
  '/music/vietnam-heritage/saigon_park_nocturne.m4a',
  '/music/vietnam-heritage/sapa_morning_valleys.m4a',
  '/music/vietnam-heritage/still_water_at_daybreak.m4a',
  '/music/vietnam-heritage/tam_coc_limestone_oars.m4a',
  '/music/vietnam-heritage/terraced_dawn.m4a',
  '/music/vietnam-heritage/twilight_reflected.m4a',
  '/music/vietnam-heritage/under_the_clay_roof.m4a',
  '/music/vietnam-heritage/west_lake_lotus_dusk.m4a',
];

export const VIETNAM_AUDIO_CONFIG: AudioConfig = {
  trackId: 'vietnam-heritage-ambient',
  name: 'Việt Nam Kỳ Vĩ - Playlist (35 bài)',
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
