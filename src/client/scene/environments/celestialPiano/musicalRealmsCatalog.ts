import type { PianoMoodId } from './PianoMoods';

export type MusicalRealmId =
  | 'baroque-clockwork'
  | 'circle-of-fifths'
  | 'pentatonic-bamboo'
  | 'polyrhythm-crater'
  | 'quantum-cymatics'
  | 'ethereal-harp-garden'
  | 'cosmic-vinyl-jazz'
  | 'nocturne-observatory';

export interface MusicalRealmSpec {
  id: MusicalRealmId;
  index: number;
  nameVi: string;
  nameEn: string;
  themeTagVi: string;
  descriptionVi: string;
  moodId: PianoMoodId;
  /** Polar angle around world origin (radians: 0 = +Z South, PI = -Z North) */
  angleRad: number;
  /** Distance from center piano sanctuary (meters, 920m..1180m) */
  radius: number;
  /** Diameter of the realm's explorable mirror-plaza (meters) */
  plazaRadius: number;
  /** Height of the sculptural centerpiece monument (meters) */
  monumentHeight: number;
  /** Spacious participant capacity for this realm */
  capacity: number;
  primaryHex: string;
  secondaryHex: string;
}

export const WORLD_EXPLORATION_RADIUS = 3200; // 6,400m x 6,400m (> 40 km^2)
export const WORLD_PARTICIPANT_CAPACITY = 1600;
export const ACTIVE_SPIRIT_CROWD_COUNT = 1280;

/**
 * 8 Creative Musical Theme Realms encircling the central 202m Piano & 40-Instrument Sanctuary.
 * Spaced ~1,400m-1,600m apart along a 4km grand ring so 1,280+ participants roam with vast open horizons.
 */
export const MUSICAL_THEME_REALMS: readonly MusicalRealmSpec[] = [
  {
    id: 'baroque-clockwork',
    index: 0,
    nameVi: 'Tháp Đồng Hồ Hợp Âm Baroque',
    nameEn: 'Baroque Clockwork Fugue Cathedral',
    themeTagVi: 'Đối âm Bach & Cơ khí Hoàng Kim',
    descriptionVi:
      'Những bánh răng hoàng kim khổng lồ cao 210m quay theo tỉ lệ hòa âm 3:2 và 4:3 phía sau Đại Phong Cầm.',
    moodId: 'baroque-gold',
    angleRad: Math.PI, // Due North (-Z)
    radius: 2080,
    plazaRadius: 190,
    monumentHeight: 210,
    capacity: 220,
    primaryHex: '#F59E0B',
    secondaryHex: '#FEF3C7',
  },
  {
    id: 'circle-of-fifths',
    index: 1,
    nameVi: 'Thành Cổ Vòng Tròn Quãng 5',
    nameEn: 'Circle of Fifths Polyhedral Citadel',
    themeTagVi: 'Hình học Hòa âm & 12 Tháp Cung Điệu',
    descriptionVi:
      '12 cột tinh thể ứng với 12 giọng trưởng-thứ nối bằng vòm ánh sáng tỉ lệ vàng quanh khối đa diện cộng hưởng.',
    moodId: 'moonlight',
    angleRad: Math.PI * 0.75, // North-East
    radius: 1860,
    plazaRadius: 180,
    monumentHeight: 165,
    capacity: 200,
    primaryHex: '#60A5FA',
    secondaryHex: '#E0F2FE',
  },
  {
    id: 'pentatonic-bamboo',
    index: 2,
    nameVi: 'Rừng Sáo Trúc & Ngũ Cung',
    nameEn: 'Pentatonic Spirit Bamboo & Guqin Grove',
    themeTagVi: 'Ngũ cung Đông Phương & Thiền Thủy Mặc',
    descriptionVi:
      'Rừng ống sáo trúc ngọc bích cao 145m uốn lượn theo cao âm, cổng nguyệt cầm và đảo sen thiền nổi.',
    moodId: 'jade-zen',
    angleRad: Math.PI * 0.5, // Due East (+X)
    radius: 1960,
    plazaRadius: 190,
    monumentHeight: 145,
    capacity: 200,
    primaryHex: '#10B981',
    secondaryHex: '#A7F3D0',
  },
  {
    id: 'polyrhythm-crater',
    index: 3,
    nameVi: 'Thác Nhịp Điệu & Trống Vũ Trụ',
    nameEn: 'Polyrhythm Drum Crater & Sonic Rings',
    themeTagVi: 'Đa tiết tấu & Xung chấn Bass',
    descriptionVi:
      'Đấu trường vòng trống đồng tâm rộng 180m nơi từng nhịp bass dội sóng xung kích qua các trụ chiêng lơ lửng.',
    moodId: 'golden',
    angleRad: Math.PI * 0.25, // South-East
    radius: 1860,
    plazaRadius: 185,
    monumentHeight: 150,
    capacity: 210,
    primaryHex: '#F97316',
    secondaryHex: '#FDE68A',
  },
  {
    id: 'quantum-cymatics',
    index: 4,
    nameVi: 'Đảo Sóng Âm Lượng Tử',
    nameEn: 'Quantum Synthwave & Cymatics Island',
    themeTagVi: 'Synthwave, Sóng Âm 3D & Ánh Sáng Neon',
    descriptionVi:
      'Quảng trường lăng kính lục giác với kim tự tháp sóng âm lượng tử cao 155m nhìn trọn toàn cảnh 6,4km.',
    moodId: 'cyber-synth',
    angleRad: 0, // Due South (+Z)
    radius: 2040,
    plazaRadius: 195,
    monumentHeight: 155,
    capacity: 220,
    primaryHex: '#22D3EE',
    secondaryHex: '#EC4899',
  },
  {
    id: 'ethereal-harp-garden',
    index: 5,
    nameVi: 'Vườn Đàn Hạc & Sóng Lụa',
    nameEn: 'Ethereal Harp & Acoustic Wave Garden',
    themeTagVi: 'Khúc mộng mơ & Dải dây tơ ánh sáng',
    descriptionVi:
      'Vòm đôi đàn hạc khổng lồ cao 170m căng những sợi tơ quang học và cầu sóng sin uốn lượn trên mặt hồ.',
    moodId: 'aurora',
    angleRad: -Math.PI * 0.25, // South-West
    radius: 1820,
    plazaRadius: 175,
    monumentHeight: 170,
    capacity: 185,
    primaryHex: '#2DD4BF',
    secondaryHex: '#C4B5FD',
  },
  {
    id: 'cosmic-vinyl-jazz',
    index: 6,
    nameVi: 'Thành Phố Đĩa Than & Jazz Vũ Trụ',
    nameEn: 'Cosmic Vinyl & Neon Jazz Metropolis',
    themeTagVi: 'Đĩa than cổ điển & Ngẫu hứng Jazz',
    descriptionVi:
      'Quảng trường đĩa than khổng lồ đường kính 190m xoay liên tục dưới cầu kim đọc ánh sáng và tháp kèn đồng.',
    moodId: 'cyber-synth',
    angleRad: -Math.PI * 0.5, // Due West (-X)
    radius: 1960,
    plazaRadius: 190,
    monumentHeight: 160,
    capacity: 195,
    primaryHex: '#E879F9',
    secondaryHex: '#FDE047',
  },
  {
    id: 'nocturne-observatory',
    index: 7,
    nameVi: 'Thánh Điện Khúc Dạ Khúc',
    nameEn: 'Nocturne Moonlit Observatory',
    themeTagVi: 'Dạ khúc Chopin & Đài thiên văn Trăng Khuyết',
    descriptionVi:
      'Đài thiên văn trăng khuyết bạc cao 180m treo chuông gió tinh vân và bậc thềm tĩnh lặng ngắm sao băng.',
    moodId: 'moonlight',
    angleRad: -Math.PI * 0.75, // North-West
    radius: 1820,
    plazaRadius: 175,
    monumentHeight: 180,
    capacity: 170,
    primaryHex: '#93C5FD',
    secondaryHex: '#F8FAFC',
  },
];

export function getMusicalRealmWorldPosition(spec: MusicalRealmSpec): { x: number; z: number } {
  return {
    x: Math.sin(spec.angleRad) * spec.radius,
    z: Math.cos(spec.angleRad) * spec.radius,
  };
}
