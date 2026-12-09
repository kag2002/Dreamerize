import type { AudioConfig } from '../../../../shared/types/space';

/**
 * Dedicated 10-track soundtrack folder for Vô Hạn Thành (Infinity Castle).
 * All files reside in `public/music/infinity-castle/` and are played via
 * Fisher-Yates shuffle without repeats until the full cycle completes.
 */
export const INFINITY_CASTLE_PLAYLIST: readonly string[] = [
  '/music/infinity-castle/The_Shifting_Walls.mp3',
  '/music/infinity-castle/Before_the_Blade_Falls.mp3',
  '/music/infinity-castle/Beneath_the_Floating_Hall.mp3',
  '/music/infinity-castle/Blade_Against_The_Storm.mp3',
  '/music/infinity-castle/Breath_Before_the_Strike.mp3',
  '/music/infinity-castle/Castle_of_Black_Bamboo.mp3',
  '/music/infinity-castle/Dance_of_the_Iron_Gate.mp3',
  '/music/infinity-castle/Dawn_at_the_Gates.mp3',
  '/music/infinity-castle/Gate_of_Iron_Petals.mp3',
  '/music/infinity-castle/Seven_Gates_of_Granite.mp3',
  '/music/infinity-castle/shadows_on_tatami.m4a',
  '/music/infinity-castle/night_in_the_timbered_hall.m4a',
];

export const INFINITY_CASTLE_AUDIO_CONFIG: AudioConfig = {
  trackId: 'infinity-castle-ambient',
  name: 'Vô Hạn Thành — Playlist (10 bài)',
  sourceUrl: INFINITY_CASTLE_PLAYLIST[0],
  playlist: [...INFINITY_CASTLE_PLAYLIST],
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
