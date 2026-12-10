import type { AudioConfig } from '../../../../shared/types/space';

export const VAN_GOGH_SUNFLOWER_AUDIO_CONFIG: AudioConfig = {
  trackId: 'van-gogh-sunflower-ambient',
  name: 'Arles Sunflower Field',
  sourceUrl: '/music/van-gogh-sunflower/afternoon_in_provence.m4a',
  playlist: [
    '/music/van-gogh-sunflower/afternoon_in_provence.m4a',
    '/music/van-gogh-sunflower/beneath_the_golden_canopy.m4a',
    '/music/van-gogh-sunflower/beneath_the_golden_petals.m4a',
    '/music/van-gogh-sunflower/fields_of_provence.m4a',
    '/music/van-gogh-sunflower/gold_among_the_stalks.m4a',
    '/music/van-gogh-sunflower/gold_in_the_tall_grass.m4a',
    '/music/van-gogh-sunflower/golden_hour_in_arles.m4a',
    '/music/van-gogh-sunflower/golden_sunflower_noon.m4a',
    '/music/van-gogh-sunflower/late_summer_quiet.m4a',
    '/music/van-gogh-sunflower/output.m4a',
    '/music/van-gogh-sunflower/provence_at_golden_hour.m4a',
    '/music/van-gogh-sunflower/sun-drenched_wheat.m4a',
    '/music/van-gogh-sunflower/sunflowers_in_stillness.m4a',
    '/music/van-gogh-sunflower/sunlight_among_the_rows.m4a',
    '/music/van-gogh-sunflower/sunlight_on_petals.m4a',
    '/music/van-gogh-sunflower/sunlight_on_the_canvas.m4a',
    '/music/van-gogh-sunflower/sunlight_on_the_hillside.m4a',
    '/music/van-gogh-sunflower/sunlight_on_the_olive_grove.m4a',
    '/music/van-gogh-sunflower/sunlight_on_the_wheat.m4a',
    '/music/van-gogh-sunflower/terrace_light.m4a',
    '/music/van-gogh-sunflower/the_orchard_at_noon.m4a',
    '/music/van-gogh-sunflower/under_the_golden_canopy.m4a',
    '/music/van-gogh-sunflower/warm_wind_on_the_hillside.m4a',
    '/music/van-gogh-sunflower/where_sunflowers_bend.m4a',
    '/music/van-gogh-sunflower/where_the_sunflowers_bloom.m4a',
  ],
  shuffle: true,
  defaultVolume: 0.42,
  loop: true,
  ambientType: 'audio_buffer',
};

export function toVanGoghSunflowerAudioConfig(): AudioConfig {
  return {
    ...VAN_GOGH_SUNFLOWER_AUDIO_CONFIG,
    playlist: [...(VAN_GOGH_SUNFLOWER_AUDIO_CONFIG.playlist ?? [])],
  };
}
