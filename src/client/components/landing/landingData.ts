import type { SpaceEntity } from '../../../shared/types/space';

export interface SpaceCardItem {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  accentColor: string;
  gradient: string;
  tags: string[];
  entity?: SpaceEntity;
}

export type WorldCategoryId = 'all' | 'heritage' | 'nature' | 'art' | 'cosmos';

export interface WorldCategoryDef {
  id: WorldCategoryId;
  labelEn: string;
  labelVi: string;
}

export const WORLD_CATEGORIES: readonly WorldCategoryDef[] = [
  { id: 'all', labelEn: 'All Worlds', labelVi: 'Tất cả' },
  { id: 'heritage', labelEn: 'Vietnamese Heritage', labelVi: 'Di sản Việt' },
  { id: 'nature', labelEn: 'Nature & Zen', labelVi: 'Thiên nhiên & Thiền' },
  { id: 'art', labelEn: 'Fine Art', labelVi: 'Hội họa' },
  { id: 'cosmos', labelEn: 'Cosmos & Surreal', labelVi: 'Vũ trụ & Siêu thực' },
];

const SLUG_CATEGORY_MAP: Record<string, Exclude<WorldCategoryId, 'all'>> = {
  'vietnam-heritage': 'heritage',
  'lantern-night': 'heritage',
  'ceramic-world': 'heritage',
  'mother-of-pearl-world': 'heritage',
  'dong-ho-world': 'heritage',
  'ghibli-valley': 'nature',
  'misty-forest': 'nature',
  'paradise-sanctuary': 'nature',
  'wind-chime-sanctuary': 'nature',
  'infinity-sea': 'nature',
  'starry-night': 'art',
  'van-gogh-sunflower': 'art',
  'ink-wash-sanctuary': 'art',
  'cosmic-blackhole': 'cosmos',
  'infinity-castle': 'cosmos',
  'kaleidoscope-sanctuary': 'cosmos',
  'celestial-piano-sanctuary': 'cosmos',
};

export function getWorldCategory(slug: string): Exclude<WorldCategoryId, 'all'> {
  return SLUG_CATEGORY_MAP[slug] ?? 'cosmos';
}

/**
 * Human-friendly, zero-jargon mood tags for every built-in world (100% localized EN/VI).
 * Replaces internal engineering strings like "GLSL Swirl Sky" or "420+ Instanced Pines".
 */
const WORLD_MOOD_TAGS: Record<string, { en: string; vi: string }> = {
  'starry-night': { en: 'Starlit Village', vi: 'Đêm sao Van Gogh' },
  'cosmic-blackhole': { en: 'Deep Cosmos', vi: 'Hố đen & Vũ trụ' },
  'misty-forest': { en: 'Misty Pine Valley', vi: 'Rừng thông sương sớm' },
  'paradise-sanctuary': { en: 'Cloud Sea & Blossom', vi: 'Biển mây & Hoa đào' },
  'ghibli-valley': { en: 'Coastal Flower Hills', vi: 'Thung lũng gió biển' },
  'vietnam-heritage': { en: '30 Vietnam Landmarks', vi: '30 danh thắng Việt Nam' },
  'lantern-night': { en: 'Lotus & Sky Lanterns', vi: 'Hoa đăng & Đèn trời' },
  'wind-chime-sanctuary': { en: 'Sakura & Wind Chimes', vi: 'Chuông gió & Anh đào' },
  'infinity-castle': { en: 'Floating Timber Halls', vi: 'Vô Hạn Thành' },
  'van-gogh-sunflower': { en: 'Golden Sunflowers', vi: 'Cánh đồng hướng dương' },
  'ink-wash-sanctuary': { en: 'Ink & Mist Peaks', vi: 'Sơn thủy thủy mặc' },
  'kaleidoscope-sanctuary': { en: 'Infinity Mirrors', vi: 'Vạn hoa kính' },
  'celestial-piano-sanctuary': { en: 'Aurora Water Piano', vi: 'Dương cầm cực quang' },
  'infinity-sea': { en: 'Mirror Salt Sea', vi: 'Biển gương vô cực' },
  'ceramic-world': { en: 'Four Ceramic Realms', vi: 'Tứ đại dòng gốm Việt' },
  'mother-of-pearl-world': { en: 'Lacquer & Pearl', vi: 'Sơn mài & Khảm trai' },
  'dong-ho-world': { en: 'Folk Woodblock Village', vi: 'Tranh dân gian Đông Hồ' },
};

export function getWorldMoodTag(slug: string, locale: 'en' | 'vi', fallback: string): string {
  const entry = WORLD_MOOD_TAGS[slug];
  if (entry) return locale === 'vi' ? entry.vi : entry.en;
  return fallback;
}

/** Curated signature worlds featured in the Full-HD Hero stage. */
export const HERO_SPOTLIGHT_SLUGS: readonly string[] = [
  'lantern-night',
  'vietnam-heritage',
  'celestial-piano-sanctuary',
  'ghibli-valley',
  'dong-ho-world',
];
