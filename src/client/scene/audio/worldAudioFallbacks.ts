import type { AudioConfig } from '../../../shared/types/space';

const WORLD_AUDIO_FALLBACKS: Record<string, AudioConfig> = {
  'kaleidoscope-sanctuary': {
    trackId: 'kaleidoscope-sanctuary-ambient',
    name: 'Kính Vạn Hoa',
    sourceUrl: '/music/infinity-mirror-house/a_single_drop_of_light.m4a',
    playlist: [
      '/music/infinity-mirror-house/a_single_drop_of_light.m4a',
      '/music/infinity-mirror-house/angle_of_incidence.m4a',
      '/music/infinity-mirror-house/crystalline_pool.m4a',
    ],
    shuffle: true,
    defaultVolume: 0.65,
    loop: true,
    ambientType: 'audio_buffer',
    reverb: { decay: 3.2, wet: 0.35 },
  },
  'celestial-piano-sanctuary': {
    trackId: 'celestial-piano-sanctuary-ambient',
    name: 'Đại Dương Cầm',
    sourceUrl: '/music/starry-night/beneath_a_velvet_sky.m4a',
    playlist: [
      '/music/starry-night/beneath_a_velvet_sky.m4a',
      '/music/starry-night/beneath_the_indigo_canopy.m4a',
      '/music/starry-night/beneath_the_sleeping_gable.m4a',
    ],
    shuffle: true,
    defaultVolume: 0.68,
    loop: true,
    ambientType: 'audio_buffer',
    reverb: { decay: 3.4, wet: 0.36 },
  },
  'infinity-sea': {
    trackId: 'infinity-sea-ambient',
    name: 'Biển Vô Cực',
    sourceUrl: '/music/infinity-sea/before_the_sun_breaks.m4a',
    playlist: [
      '/music/infinity-sea/before_the_sun_breaks.m4a',
      '/music/infinity-sea/beneath_the_morning_mist.m4a',
      '/music/infinity-sea/between_sky_and_tide.m4a',
    ],
    shuffle: true,
    defaultVolume: 0.65,
    loop: true,
    ambientType: 'audio_buffer',
    reverb: { decay: 3.2, wet: 0.32 },
  },
  'ceramic-world': {
    trackId: 'ceramic-world-ambient',
    name: 'Gốm Sứ Việt',
    sourceUrl: '/music/ceramic-porcelain/ancient_kiln_valley.m4a',
    playlist: [
      '/music/ceramic-porcelain/ancient_kiln_valley.m4a',
      '/music/ceramic-porcelain/autumn_ceramic_chimes.m4a',
      '/music/ceramic-porcelain/cobalt_glaze.m4a',
    ],
    shuffle: true,
    defaultVolume: 0.65,
    loop: true,
    ambientType: 'audio_buffer',
    reverb: { decay: 2.8, wet: 0.28 },
  },
  'mother-of-pearl-world': {
    trackId: 'mother-of-pearl-world-ambient',
    name: 'Khảm Trai & Sơn Thếp',
    sourceUrl: '/music/lacquer-mother-of-pearl/amber_and_the_bow.m4a',
    playlist: [
      '/music/lacquer-mother-of-pearl/amber_and_the_bow.m4a',
      '/music/lacquer-mother-of-pearl/beneath_the_waning_lantern.m4a',
      '/music/lacquer-mother-of-pearl/bronze_and_lacquer.m4a',
    ],
    shuffle: true,
    defaultVolume: 0.65,
    loop: true,
    ambientType: 'audio_buffer',
    reverb: { decay: 3.1, wet: 0.32 },
  },
  'dong-ho-world': {
    trackId: 'dong-ho-world-ambient',
    name: 'Hồn Mộc Bản Đông Hồ',
    sourceUrl: '/music/dong-ho-painting/afternoon_by_the_lotus.m4a',
    playlist: [
      '/music/dong-ho-painting/afternoon_by_the_lotus.m4a',
      '/music/dong-ho-painting/afternoon_in_the_canopy.m4a',
      '/music/dong-ho-painting/bamboo_at_first_light.m4a',
    ],
    shuffle: true,
    defaultVolume: 0.65,
    loop: true,
    ambientType: 'audio_buffer',
    reverb: { decay: 2.6, wet: 0.26 },
  },
};

export function getWorldAudioFallback(slug: string): AudioConfig | null {
  return WORLD_AUDIO_FALLBACKS[slug] ?? null;
}
