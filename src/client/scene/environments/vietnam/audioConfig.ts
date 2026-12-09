import type { AudioConfig } from '../../../../shared/types/space';

/**
 * Dedicated 9-track soundtrack playlist for Việt Nam Kỳ Vĩ (Vietnam Heritage).
 * Files reside in `public/music/` and play via Fisher-Yates shuffle
 * without repeats until the full cycle completes.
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
];

export const VIETNAM_AUDIO_CONFIG: AudioConfig = {
  trackId: 'vietnam-heritage-ambient',
  name: 'Việt Nam Kỳ Vĩ — Playlist (9 bài)',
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
