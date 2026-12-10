import type { AudioConfig } from '../../../../shared/types/space';

/**
 * Dedicated 10-track soundtrack folder for Vô Hạn Thành (Infinity Castle).
 * All files reside in `public/music/infinity-castle/` and are played via
 * Fisher-Yates shuffle without repeats until the full cycle completes.
 */
export const INFINITY_CASTLE_PLAYLIST: readonly string[] = [
  '/music/infinity-castle/amber_lantern_passage.m4a',
  '/music/infinity-castle/Before_the_Blade_Falls.mp3',
  '/music/infinity-castle/Beneath_the_Floating_Hall.mp3',
  '/music/infinity-castle/beneath_the_gabled_roof.m4a',
  '/music/infinity-castle/Blade_Against_The_Storm.mp3',
  '/music/infinity-castle/Breath_Before_the_Strike.mp3',
  '/music/infinity-castle/breath_of_the_fortress.m4a',
  '/music/infinity-castle/Castle_of_Black_Bamboo.mp3',
  '/music/infinity-castle/cedar_and_silk.m4a',
  '/music/infinity-castle/Dance_of_the_Iron_Gate.mp3',
  '/music/infinity-castle/Dawn_at_the_Gates.mp3',
  '/music/infinity-castle/dawn_through_shoji.m4a',
  '/music/infinity-castle/Gate_of_Iron_Petals.mp3',
  '/music/infinity-castle/gold_paper_lanterns.m4a',
  '/music/infinity-castle/lanterns_at_twilight.m4a',
  '/music/infinity-castle/lanterns_in_the_infinite_palace.m4a',
  '/music/infinity-castle/moonlight_on_rice_paper.m4a',
  '/music/infinity-castle/moonlit_bamboo_chamber.m4a',
  '/music/infinity-castle/night_in_the_timbered_hall.m4a',
  '/music/infinity-castle/paper_walls_and_moonlight.m4a',
  '/music/infinity-castle/Seven_Gates_of_Granite.mp3',
  '/music/infinity-castle/shadows_on_tatami.m4a',
  '/music/infinity-castle/shadows_on_the_tatami.m4a',
  '/music/infinity-castle/stone_threshold.m4a',
  '/music/infinity-castle/The_Shifting_Walls.mp3',
];

export const INFINITY_CASTLE_AUDIO_CONFIG: AudioConfig = {
  trackId: 'infinity-castle-ambient',
  name: 'Vô Hạn Thành — Playlist (25 bài)',
  sourceUrl: INFINITY_CASTLE_PLAYLIST[0],
  playlist: [
    '/music/infinity-castle/Before_the_Blade_Falls.mp3',
    '/music/infinity-castle/Beneath_the_Floating_Hall.mp3',
    '/music/infinity-castle/Blade_Against_The_Storm.mp3',
    '/music/infinity-castle/Breath_Before_the_Strike.mp3',
    '/music/infinity-castle/Castle_of_Black_Bamboo.mp3',
    '/music/infinity-castle/Dance_of_the_Iron_Gate.mp3',
    '/music/infinity-castle/Dawn_at_the_Gates.mp3',
    '/music/infinity-castle/Gate_of_Iron_Petals.mp3',
    '/music/infinity-castle/Seven_Gates_of_Granite.mp3',
    '/music/infinity-castle/The_Shifting_Walls.mp3',
    '/music/infinity-castle/amber_lantern_passage.m4a',
    '/music/infinity-castle/beneath_the_gabled_roof.m4a',
    '/music/infinity-castle/breath_of_the_fortress.m4a',
    '/music/infinity-castle/cedar_and_silk.m4a',
    '/music/infinity-castle/dawn_through_shoji.m4a',
    '/music/infinity-castle/gold_paper_lanterns.m4a',
    '/music/infinity-castle/lanterns_at_twilight.m4a',
    '/music/infinity-castle/lanterns_in_the_infinite_palace.m4a',
    '/music/infinity-castle/moonlight_on_rice_paper.m4a',
    '/music/infinity-castle/moonlit_bamboo_chamber.m4a',
    '/music/infinity-castle/night_in_the_timbered_hall.m4a',
    '/music/infinity-castle/paper_walls_and_moonlight.m4a',
    '/music/infinity-castle/shadows_on_tatami.m4a',
    '/music/infinity-castle/shadows_on_the_tatami.m4a',
    '/music/infinity-castle/stone_threshold.m4a',
  ],
  shuffle: true,
  defaultVolume: 0.72,
  loop: true,
  ambientType: 'audio_buffer',
  reverb: {
    decay: 3.4,
    wet: 0.35,
  },
};

export function toInfinityCastleAudioConfig(): AudioConfig {
  return {
    ...INFINITY_CASTLE_AUDIO_CONFIG,
    playlist: [...INFINITY_CASTLE_PLAYLIST],
    reverb: INFINITY_CASTLE_AUDIO_CONFIG.reverb
      ? { ...INFINITY_CASTLE_AUDIO_CONFIG.reverb }
      : undefined,
  };
}
