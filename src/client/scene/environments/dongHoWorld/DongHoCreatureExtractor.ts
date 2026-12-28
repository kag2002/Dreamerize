import * as THREE from 'three';
import { loadHtmlImage, NormalizedRect } from './OriginalCutoutProcessor';

const pigFamilySheetUrl = '/assets/dongho-sheets/dh_cutout_pig_family_1796924696997.jpg';
const mouseWeddingSheetUrl = '/assets/dongho-sheets/dh_cutout_mouse_wedding_1796924710110.jpg';
const roosterFlockSheetUrl = '/assets/dongho-sheets/dh_cutout_rooster_flock_1796924728485.jpg';
const buffaloFluteSheetUrl = '/assets/dongho-sheets/dh_cutout_buffalo_flute_1796924720668.jpg';
const sacredCarpSheetUrl = '/assets/dongho-sheets/dh_cutout_sacred_carp_1796924726787.jpg';
const epicHeroesSheetUrl = '/assets/dongho-sheets/dh_cutout_epic_heroes_1796924703962.jpg';
const wrestlersLionSheetUrl = '/assets/dongho-sheets/dh_cutout_wrestlers_lion_1796974717999.jpg';
const toadSchoolSheetUrl = '/assets/dongho-sheets/dh_cutout_toad_school_1796974744694.jpg';
const coconutSwingSheetUrl = '/assets/dongho-sheets/dh_cutout_coconut_swing_1796974740040.jpg';
const goldenTurtleSheetUrl = '/assets/dongho-sheets/dh_cutout_golden_turtle_1796974740212.jpg';
const haiBaTrungSheetUrl = '/assets/dongho-sheets/dh_cutout_hai_ba_trung_1796974721710.jpg';
const peacockMonkeyPigSheetUrl = '/assets/dongho-sheets/dh_cutout_peacock_monkey_pig_1796974730686.jpg';

export type CreatureSpriteId =
  | 'pig_mother'
  | 'piglet_purple'
  | 'piglet_yellow'
  | 'piglet_green'
  | 'cat_emperor'
  | 'mouse_tribute'
  | 'mouse_groom'
  | 'rooster_grand'
  | 'hen_mother'
  | 'chick_little'
  | 'buffalo_flute'
  | 'buffalo_kite'
  | 'sacred_carp'
  | 'lotus_bloom'
  | 'thanh_giong'
  | 'to_nu_lute'
  | 'ba_trieu_elephant'
  | 'baby_vinh_hoa'
  | 'baby_phu_quy'
  | 'baby_nhan_nghia'
  | 'wrestlers_pair'
  | 'lion_dance_beast'
  | 'festival_drummer'
  | 'scholar_toad_desk'
  | 'student_toad_scroll'
  | 'student_toad_pair'
  | 'coconut_climber_tree'
  | 'coconut_catcher_mom'
  | 'coconut_children'
  | 'golden_turtle'
  | 'king_le_loi_boat'
  | 'trung_trac_elephant'
  | 'trung_nhi_elephant'
  | 'peacock_royal'
  | 'spring_monkey'
  | 'taro_pig_gold';

export interface CreatureSpriteSpec {
  id: CreatureSpriteId;
  sourceArtworkId: string;
  labelVi: string;
  sourceKind: 'generated_1to1_qc' | 'direct_original_qc';
  imageUrl: string;
  cropRect?: NormalizedRect;
  eraseRects?: NormalizedRect[];
  tolerance: number;
  inkGuardLuma: number;
  /** Minimum island ratio relative to largest connected component to keep (strips stray ink dots) */
  minIslandRatio?: number;
  /** True ONLY for open-air foliage/canopy sprites whose enclosed pure-#FFFFFF pockets are background air (never white animals/people/clothing). */
  punchInteriorWhite?: boolean;
  /** True if the subject faces left in the source sprite (helps orient walking movement) */
  facesLeft: boolean;
}

/**
 * QC-verified catalog of 19 living Dong Ho creatures & characters:
 * - 15 isolated 1:1 faithful cutouts from complex/overlapping paintings (where direct auto-cutout
 *   failed QC due to occluded legs, dense water backgrounds, calligraphy, or crowded borders).
 * - 4 direct original cutouts from real paintings that passed clean single-silhouette QC
 *   (dh_006 Ba Trieu, dh_023 Vinh Hoa, dh_027 Phu Quy, dh_017 Nhan Nghia) with surgical text erasing.
 */
export const CREATURE_SPRITE_SPECS: Record<CreatureSpriteId, CreatureSpriteSpec> = {
  // --- Zone 1: Đàn Lợn Âm Dương (1:1 faithful from dh_018.png) ---
  pig_mother: {
    id: 'pig_mother',
    sourceArtworkId: 'dh_018',
    labelVi: 'Lợn Mẹ Âm Dương',
    sourceKind: 'generated_1to1_qc',
    imageUrl: pigFamilySheetUrl,
    cropRect: { x: 0.03, y: 0.06, w: 0.52, h: 0.54 },
    eraseRects: [{ x: 0.0, y: 0.9, w: 0.25, h: 0.1 }],
    tolerance: 38,
    inkGuardLuma: 110,
    minIslandRatio: 0.12,
    facesLeft: true,
  },
  piglet_purple: {
    id: 'piglet_purple',
    sourceArtworkId: 'dh_018',
    labelVi: 'Lợn Con Tím',
    sourceKind: 'generated_1to1_qc',
    imageUrl: pigFamilySheetUrl,
    cropRect: { x: 0.01, y: 0.56, w: 0.36, h: 0.36 },
    tolerance: 38,
    inkGuardLuma: 110,
    minIslandRatio: 0.15,
    facesLeft: true,
  },
  piglet_yellow: {
    id: 'piglet_yellow',
    sourceArtworkId: 'dh_018',
    labelVi: 'Lợn Con Vàng',
    sourceKind: 'generated_1to1_qc',
    imageUrl: pigFamilySheetUrl,
    cropRect: { x: 0.38, y: 0.58, w: 0.29, h: 0.34 },
    tolerance: 38,
    inkGuardLuma: 110,
    minIslandRatio: 0.15,
    facesLeft: false,
  },
  piglet_green: {
    id: 'piglet_green',
    sourceArtworkId: 'dh_018',
    labelVi: 'Lợn Con Xanh',
    sourceKind: 'generated_1to1_qc',
    imageUrl: pigFamilySheetUrl,
    cropRect: { x: 0.67, y: 0.52, w: 0.32, h: 0.40 },
    tolerance: 38,
    inkGuardLuma: 110,
    minIslandRatio: 0.15,
    facesLeft: true,
  },

  // --- Zone 1: Gà Đại Cát & Gà Thư Hùng (1:1 faithful from dh_016.png & dh_011.png) ---
  rooster_grand: {
    id: 'rooster_grand',
    sourceArtworkId: 'dh_016',
    labelVi: 'Gà Trống Đại Cát',
    sourceKind: 'generated_1to1_qc',
    imageUrl: roosterFlockSheetUrl,
    cropRect: { x: 0.01, y: 0.03, w: 0.43, h: 0.94 },
    tolerance: 38,
    inkGuardLuma: 110,
    minIslandRatio: 0.08,
    facesLeft: false,
  },
  hen_mother: {
    id: 'hen_mother',
    sourceArtworkId: 'dh_011',
    labelVi: 'Gà Mái Mẹ',
    sourceKind: 'generated_1to1_qc',
    imageUrl: roosterFlockSheetUrl,
    cropRect: { x: 0.43, y: 0.12, w: 0.37, h: 0.85 },
    tolerance: 38,
    inkGuardLuma: 110,
    minIslandRatio: 0.12,
    facesLeft: true,
  },
  chick_little: {
    id: 'chick_little',
    sourceArtworkId: 'dh_011',
    labelVi: 'Gà Con',
    sourceKind: 'generated_1to1_qc',
    imageUrl: roosterFlockSheetUrl,
    cropRect: { x: 0.80, y: 0.56, w: 0.19, h: 0.41 },
    tolerance: 38,
    inkGuardLuma: 110,
    minIslandRatio: 0.15,
    facesLeft: true,
  },

  // --- Zone 1: Direct Authentic Original Cutouts (QC-passed single silhouettes) ---
  baby_vinh_hoa: {
    id: 'baby_vinh_hoa',
    sourceArtworkId: 'dh_023',
    labelVi: 'Em Bé Vinh Hoa Ôm Gà',
    sourceKind: 'direct_original_qc',
    imageUrl: '/assets/dongho/dh_023.png',
    eraseRects: [{ x: 0.77, y: 0.01, w: 0.22, h: 0.29 }],
    tolerance: 46,
    inkGuardLuma: 108,
    minIslandRatio: 0.18,
    facesLeft: false,
  },
  baby_phu_quy: {
    id: 'baby_phu_quy',
    sourceArtworkId: 'dh_027',
    labelVi: 'Em Bé Phú Quý Ôm Vịt',
    sourceKind: 'direct_original_qc',
    imageUrl: '/assets/dongho/dh_027.png',
    eraseRects: [{ x: 0.04, y: 0.02, w: 0.155, h: 0.23 }],
    tolerance: 42,
    inkGuardLuma: 108,
    minIslandRatio: 0.18,
    facesLeft: true,
  },
  baby_nhan_nghia: {
    id: 'baby_nhan_nghia',
    sourceArtworkId: 'dh_017',
    labelVi: 'Em Bé Nhân Nghĩa Ôm Cóc',
    sourceKind: 'direct_original_qc',
    imageUrl: '/assets/dongho/dh_017.png',
    eraseRects: [{ x: 0.10, y: 0.04, w: 0.25, h: 0.28 }],
    tolerance: 48,
    inkGuardLuma: 108,
    minIslandRatio: 0.18,
    facesLeft: true,
  },

  // --- Zone 2: Đám Cưới Chuột (1:1 faithful from dh_007.png) ---
  cat_emperor: {
    id: 'cat_emperor',
    sourceArtworkId: 'dh_007',
    labelVi: 'Ông Mèo Đám Cưới Chuột',
    sourceKind: 'generated_1to1_qc',
    imageUrl: mouseWeddingSheetUrl,
    cropRect: { x: 0.0, y: 0.08, w: 0.39, h: 0.78 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.12,
    facesLeft: true,
  },
  mouse_tribute: {
    id: 'mouse_tribute',
    sourceArtworkId: 'dh_007',
    labelVi: 'Chuột Dâng Cá',
    sourceKind: 'generated_1to1_qc',
    imageUrl: mouseWeddingSheetUrl,
    cropRect: { x: 0.39, y: 0.10, w: 0.23, h: 0.80 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.06,
    facesLeft: false,
  },
  mouse_groom: {
    id: 'mouse_groom',
    sourceArtworkId: 'dh_007',
    labelVi: 'Chú Rể Chuột Cưỡi Ngựa',
    sourceKind: 'generated_1to1_qc',
    imageUrl: mouseWeddingSheetUrl,
    cropRect: { x: 0.61, y: 0.08, w: 0.39, h: 0.86 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.12,
    facesLeft: false,
  },

  // --- Zone 3: Chăn Trâu Thổi Sáo (1:1 faithful from dh_022.png) ---
  buffalo_flute: {
    id: 'buffalo_flute',
    sourceArtworkId: 'dh_022',
    labelVi: 'Mục Đồng Cưỡi Trâu Thổi Sáo',
    sourceKind: 'generated_1to1_qc',
    imageUrl: buffaloFluteSheetUrl,
    cropRect: { x: 0.16, y: 0.02, w: 0.68, h: 0.96 },
    tolerance: 38,
    inkGuardLuma: 115,
    minIslandRatio: 0.12,
    facesLeft: false,
  },

  // --- Zone 4: Lý Ngư Vọng Nguyệt & Hoa Sen (1:1 faithful from dh_015.png) ---
  sacred_carp: {
    id: 'sacred_carp',
    sourceArtworkId: 'dh_015',
    labelVi: 'Cá Chép Lý Ngư',
    sourceKind: 'generated_1to1_qc',
    imageUrl: sacredCarpSheetUrl,
    cropRect: { x: 0.01, y: 0.01, w: 0.44, h: 0.98 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.12,
    facesLeft: false,
  },
  lotus_bloom: {
    id: 'lotus_bloom',
    sourceArtworkId: 'dh_025',
    labelVi: 'Hoa Sen Đông Hồ',
    sourceKind: 'generated_1to1_qc',
    imageUrl: sacredCarpSheetUrl,
    cropRect: { x: 0.52, y: 0.14, w: 0.46, h: 0.72 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.12,
    facesLeft: false,
  },

  // --- Zone 5: Bộ Tứ Bình Tố Nữ (1:1 faithful from dh_013.png) ---
  to_nu_lute: {
    id: 'to_nu_lute',
    sourceArtworkId: 'dh_013',
    labelVi: 'Tố Nữ Gảy Đàn Nguyệt',
    sourceKind: 'generated_1to1_qc',
    imageUrl: epicHeroesSheetUrl,
    cropRect: { x: 0.68, y: 0.05, w: 0.31, h: 0.94 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.12,
    facesLeft: true,
  },

  // --- Zone 6: Cõi Sử Thi - Thánh Gióng (1:1 faithful) & Bà Triệu (direct QC original!) ---
  thanh_giong: {
    id: 'thanh_giong',
    sourceArtworkId: 'dh_010',
    labelVi: 'Thánh Gióng Nhổ Tre Đánh Giặc',
    sourceKind: 'generated_1to1_qc',
    imageUrl: epicHeroesSheetUrl,
    cropRect: { x: 0.01, y: 0.04, w: 0.62, h: 0.90 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.06,
    facesLeft: true,
  },
  ba_trieu_elephant: {
    id: 'ba_trieu_elephant',
    sourceArtworkId: 'dh_006',
    labelVi: 'Bà Triệu Cưỡi Voi Trắng',
    sourceKind: 'direct_original_qc',
    imageUrl: '/assets/dongho/dh_006.png',
    cropRect: { x: 0.02, y: 0.02, w: 0.96, h: 0.96 },
    eraseRects: [
      { x: 0.06, y: 0.32, w: 0.10, h: 0.10 },
      { x: 0.25, y: 0.86, w: 0.24, h: 0.14 },
      { x: 0.77, y: 0.84, w: 0.19, h: 0.16 },
    ],
    tolerance: 68,
    inkGuardLuma: 112,
    minIslandRatio: 0.2,
    facesLeft: false,
  },

  // --- Zone 2: Hội Đấu Vật & Múa Lân (1:1 faithful from dh_008.png & dh_030.png) ---
  wrestlers_pair: {
    id: 'wrestlers_pair',
    sourceArtworkId: 'dh_008',
    labelVi: 'Đôi Đô Vật Hội Làng',
    sourceKind: 'generated_1to1_qc',
    imageUrl: wrestlersLionSheetUrl,
    cropRect: { x: 0.01, y: 0.28, w: 0.36, h: 0.52 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.12,
    facesLeft: false,
  },
  lion_dance_beast: {
    id: 'lion_dance_beast',
    sourceArtworkId: 'dh_030',
    labelVi: 'Kỳ Lân Múa Hội',
    sourceKind: 'generated_1to1_qc',
    imageUrl: wrestlersLionSheetUrl,
    cropRect: { x: 0.37, y: 0.18, w: 0.39, h: 0.67 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.08,
    facesLeft: false,
  },
  festival_drummer: {
    id: 'festival_drummer',
    sourceArtworkId: 'dh_030',
    labelVi: 'Cậu Bé Đánh Trống Lân',
    sourceKind: 'generated_1to1_qc',
    imageUrl: wrestlersLionSheetUrl,
    cropRect: { x: 0.77, y: 0.33, w: 0.21, h: 0.52 },
    tolerance: 24,
    inkGuardLuma: 112,
    minIslandRatio: 0.12,
    facesLeft: true,
  },

  // --- Zone 2: Thầy Đồ Cóc (1:1 faithful from dh_014.png) ---
  scholar_toad_desk: {
    id: 'scholar_toad_desk',
    sourceArtworkId: 'dh_014',
    labelVi: 'Thầy Đồ Cóc Ngồi Bàn Sách',
    sourceKind: 'generated_1to1_qc',
    imageUrl: toadSchoolSheetUrl,
    cropRect: { x: 0.02, y: 0.14, w: 0.53, h: 0.80 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.02,
    facesLeft: false,
  },
  student_toad_scroll: {
    id: 'student_toad_scroll',
    sourceArtworkId: 'dh_014',
    labelVi: 'Học Trò Cóc Ôm Sách',
    sourceKind: 'generated_1to1_qc',
    imageUrl: toadSchoolSheetUrl,
    cropRect: { x: 0.54, y: 0.25, w: 0.22, h: 0.54 },
    eraseRects: [{ x: 0.72, y: 0.72, w: 0.28, h: 0.28 }],
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.12,
    facesLeft: false,
  },
  student_toad_pair: {
    id: 'student_toad_pair',
    sourceArtworkId: 'dh_014',
    labelVi: 'Đôi Học Trò Nhái & Cóc Con',
    sourceKind: 'generated_1to1_qc',
    imageUrl: toadSchoolSheetUrl,
    cropRect: { x: 0.68, y: 0.39, w: 0.31, h: 0.58 },
    eraseRects: [{ x: 0.0, y: 0.0, w: 0.28, h: 0.26 }],
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.08,
    facesLeft: true,
  },

  // --- Zone 2: Hứng Dừa (1:1 faithful from dh_020.png) ---
  coconut_climber_tree: {
    id: 'coconut_climber_tree',
    sourceArtworkId: 'dh_020',
    labelVi: 'Cây Dừa & Người Hái Dừa',
    sourceKind: 'generated_1to1_qc',
    imageUrl: coconutSwingSheetUrl,
    cropRect: { x: 0.0, y: 0.0, w: 0.39, h: 0.99 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.05,
    punchInteriorWhite: true,
    facesLeft: false,
  },
  coconut_catcher_mom: {
    id: 'coconut_catcher_mom',
    sourceArtworkId: 'dh_020',
    labelVi: 'Người Mẹ Hứng Dừa',
    sourceKind: 'generated_1to1_qc',
    imageUrl: coconutSwingSheetUrl,
    cropRect: { x: 0.39, y: 0.22, w: 0.27, h: 0.75 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.12,
    facesLeft: true,
  },
  coconut_children: {
    id: 'coconut_children',
    sourceArtworkId: 'dh_020',
    labelVi: 'Đôi Bé Trông Dừa',
    sourceKind: 'generated_1to1_qc',
    imageUrl: coconutSwingSheetUrl,
    cropRect: { x: 0.71, y: 0.44, w: 0.28, h: 0.55 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.12,
    facesLeft: false,
  },

  // --- Zone 3: Mục Đồng Thả Diều (Direct QC Original from dh_021.png) ---
  buffalo_kite: {
    id: 'buffalo_kite',
    sourceArtworkId: 'dh_021',
    labelVi: 'Mục Đồng Cưỡi Trâu Thả Diều',
    sourceKind: 'direct_original_qc',
    imageUrl: '/assets/dongho/dh_021.png',
    eraseRects: [
      { x: 0.04, y: 0.01, w: 0.36, h: 0.33 },
      { x: 0.02, y: 0.80, w: 0.96, h: 0.20 },
    ],
    tolerance: 66,
    inkGuardLuma: 108,
    minIslandRatio: 0.12,
    facesLeft: true,
  },

  // --- Zone 4: Vua Lê Lợi Trả Gươm Hồ Hoàn Kiếm (1:1 faithful from dh_001.png) ---
  golden_turtle: {
    id: 'golden_turtle',
    sourceArtworkId: 'dh_001',
    labelVi: 'Cụ Rùa Vàng Hồ Gươm',
    sourceKind: 'generated_1to1_qc',
    imageUrl: goldenTurtleSheetUrl,
    cropRect: { x: 0.02, y: 0.24, w: 0.43, h: 0.52 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.12,
    facesLeft: false,
  },
  king_le_loi_boat: {
    id: 'king_le_loi_boat',
    sourceArtworkId: 'dh_001',
    labelVi: 'Vua Lê Lợi Thuyền Rồng Trả Gươm',
    sourceKind: 'generated_1to1_qc',
    imageUrl: goldenTurtleSheetUrl,
    cropRect: { x: 0.49, y: 0.07, w: 0.49, h: 0.86 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.12,
    facesLeft: true,
  },

  // --- Zone 6: Hai Bà Trưng Đánh Giặc (1:1 faithful from dh_028.png) ---
  trung_trac_elephant: {
    id: 'trung_trac_elephant',
    sourceArtworkId: 'dh_028',
    labelVi: 'Bà Trưng Trắc Cưỡi Voi Vàng',
    sourceKind: 'generated_1to1_qc',
    imageUrl: haiBaTrungSheetUrl,
    cropRect: { x: 0.04, y: 0.03, w: 0.46, h: 0.94 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.12,
    facesLeft: false,
  },
  trung_nhi_elephant: {
    id: 'trung_nhi_elephant',
    sourceArtworkId: 'dh_028',
    labelVi: 'Bà Trưng Nhị Cưỡi Voi Ô',
    sourceKind: 'generated_1to1_qc',
    imageUrl: haiBaTrungSheetUrl,
    cropRect: { x: 0.52, y: 0.04, w: 0.46, h: 0.93 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.12,
    facesLeft: true,
  },

  // --- Zone 5 & Zone 1: Chim Công, Khỉ Đón Xuân & Lợn Ăn Cây Ráy (1:1 faithful from dh_041, dh_050, dh_044) ---
  peacock_royal: {
    id: 'peacock_royal',
    sourceArtworkId: 'dh_041',
    labelVi: 'Chim Công Thiên Hạ Thái Bình',
    sourceKind: 'generated_1to1_qc',
    imageUrl: peacockMonkeyPigSheetUrl,
    cropRect: { x: 0.01, y: 0.07, w: 0.35, h: 0.78 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.08,
    facesLeft: true,
  },
  spring_monkey: {
    id: 'spring_monkey',
    sourceArtworkId: 'dh_050',
    labelVi: 'Khỉ Vàng Đón Xuân',
    sourceKind: 'generated_1to1_qc',
    imageUrl: peacockMonkeyPigSheetUrl,
    cropRect: { x: 0.38, y: 0.30, w: 0.27, h: 0.50 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.12,
    facesLeft: false,
  },
  taro_pig_gold: {
    id: 'taro_pig_gold',
    sourceArtworkId: 'dh_044',
    labelVi: 'Lợn Vàng Ăn Cây Ráy',
    sourceKind: 'generated_1to1_qc',
    imageUrl: peacockMonkeyPigSheetUrl,
    cropRect: { x: 0.66, y: 0.32, w: 0.33, h: 0.38 },
    tolerance: 38,
    inkGuardLuma: 112,
    minIslandRatio: 0.08,
    facesLeft: false,
  },
};

export interface ExtractedCreatureTexture {
  texture: THREE.CanvasTexture;
  aspect: number;
}

const _extractedCache = new Map<CreatureSpriteId, Promise<ExtractedCreatureTexture>>();

/**
 * Extracts a crisp transparent sprite canvas with:
 * 1. Exact cropRect + optional eraseRects (removing calligraphy/stray grass).
 * 2. Edge-seeded flood-fill background removal (preserves inner white highlights, eyes, & bellies).
 * 3. Connected-component QC island filter (removes stray specks while preserving intact appendages).
 * 4. Anti-fringe clean border + bottom-aligned tight bounding box so feet stand flush on terrain.
 */
function buildCleanSpriteCanvas(
  img: HTMLImageElement,
  spec: CreatureSpriteSpec,
): { canvas: HTMLCanvasElement; aspect: number } {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;

  const crop = spec.cropRect ?? { x: 0, y: 0, w: 1, h: 1 };
  const sx = Math.max(0, Math.floor(crop.x * natW));
  const sy = Math.max(0, Math.floor(crop.y * natH));
  const sw = Math.max(16, Math.min(natW - sx, Math.floor(crop.w * natW)));
  const sh = Math.max(16, Math.min(natH - sy, Math.floor(crop.h * natH)));

  const maxDim = 640;
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const w = Math.max(16, Math.round(sw * scale));
  const h = Math.max(16, Math.round(sh * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { canvas: work, aspect: w / h };

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Sample perimeter paper/white color (median of light border pixels)
  const sR: number[] = [];
  const sG: number[] = [];
  const sB: number[] = [];
  const stepX = Math.max(1, Math.floor(w / 32));
  const stepY = Math.max(1, Math.floor(h / 32));

  const samplePx = (px: number, py: number) => {
    const idx = (py * w + px) * 4;
    if (data[idx + 3] < 200) return;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    if (luma > spec.inkGuardLuma + 20) {
      sR.push(r);
      sG.push(g);
      sB.push(b);
    }
  };

  for (let x = 0; x < w; x += stepX) {
    samplePx(x, 0);
    samplePx(x, h - 1);
  }
  for (let y = 0; y < h; y += stepY) {
    samplePx(0, y);
    samplePx(w - 1, y);
  }

  sR.sort((a, b) => a - b);
  sG.sort((a, b) => a - b);
  sB.sort((a, b) => a - b);
  const mid = Math.floor(sR.length / 2);
  const bgR = sR[mid] ?? 255;
  const bgG = sG[mid] ?? 255;
  const bgB = sB[mid] ?? 255;

  // Erase calligraphy / stray grass tufts into paper background color
  if (spec.eraseRects && spec.eraseRects.length > 0) {
    for (const r of spec.eraseRects) {
      const rx0 = Math.max(0, Math.floor(r.x * w));
      const ry0 = Math.max(0, Math.floor(r.y * h));
      const rx1 = Math.min(w, Math.ceil((r.x + r.w) * w));
      const ry1 = Math.min(h, Math.ceil((r.y + r.h) * h));
      for (let py = ry0; py < ry1; py++) {
        for (let px = rx0; px < rx1; px++) {
          const i = (py * w + px) * 4;
          data[i] = bgR;
          data[i + 1] = bgG;
          data[i + 2] = bgB;
          data[i + 3] = 255;
        }
      }
    }
  }

  const total = w * h;
  const tol = spec.tolerance;
  const tolSq = tol * tol * 3;
  const featherSq = (tol + 24) * (tol + 24) * 3;
  const chromaSq = Math.max(15, tol * 0.52) ** 2 * 3;
  const lumaDriftMax = tol * 1.4;

  const bgSat = Math.max(bgR, bgG, bgB) - Math.min(bgR, bgG, bgB);
  const isPureWhiteBg = bgR > 234 && bgG > 234 && bgB > 234 && bgSat < 18;

  // Seal 1px ink-contour pinhole gaps on original scans so BFS cannot hollow out white elephants/robes/faces
  const inkBarrier = new Uint8Array(total);
  if (!isPureWhiteBg) {
    const rawInk = new Uint8Array(total);
    for (let p = 0; p < total; p++) {
      const i = p * 4;
      const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (luma < spec.inkGuardLuma + 8) rawInk[p] = 1;
    }
    for (let py = 1; py < h - 1; py++) {
      const row = py * w;
      for (let px = 1; px < w - 1; px++) {
        const p = row + px;
        if (
          rawInk[p] === 1 ||
          (rawInk[p - 1] === 1 && rawInk[p + 1] === 1) ||
          (rawInk[p - w] === 1 && rawInk[p + w] === 1) ||
          (rawInk[p - w - 1] === 1 && rawInk[p + w + 1] === 1) ||
          (rawInk[p - w + 1] === 1 && rawInk[p + w - 1] === 1)
        ) {
          inkBarrier[p] = 1;
        }
      }
    }
  }

  const isWarmPaperBg = !isPureWhiteBg && bgR - bgB >= 14;

  const isBgPixel = (p: number): boolean => {
    if (inkBarrier[p] === 1) return false;
    const i = p * 4;
    if (data[i + 3] < 40) return true;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    if (luma < spec.inkGuardLuma) return false;
    if (isWarmPaperBg) {
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (luma > 218 && sat < 18 && r - b < 12) return false;
    }

    const dr = r - bgR;
    const dg = g - bgG;
    const db = b - bgB;
    if (dr * dr + dg * dg + db * db <= tolSq) return true;

    const avg = (dr + dg + db) / 3;
    if (Math.abs(avg) <= lumaDriftMax) {
      const cr = dr - avg;
      const cg = dg - avg;
      const cb = db - avg;
      if (cr * cr + cg * cg + cb * cb <= chromaSq) return true;
    }
    return false;
  };

  // Edge-seeded BFS flood-fill to strip exterior background while keeping interior white/cream opaque
  const bgMask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const seed = (px: number, py: number) => {
    const p = py * w + px;
    if (bgMask[p] === 0 && isBgPixel(p)) {
      bgMask[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    seed(x, 0);
    seed(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    seed(0, y);
    seed(w - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    data[p * 4 + 3] = 0;
    const px = p % w;
    const py = (p - px) / w;

    if (px > 0 && bgMask[p - 1] === 0 && isBgPixel(p - 1)) {
      bgMask[p - 1] = 1;
      queue[tail++] = p - 1;
    }
    if (px < w - 1 && bgMask[p + 1] === 0 && isBgPixel(p + 1)) {
      bgMask[p + 1] = 1;
      queue[tail++] = p + 1;
    }
    if (py > 0 && bgMask[p - w] === 0 && isBgPixel(p - w)) {
      bgMask[p - w] = 1;
      queue[tail++] = p - w;
    }
    if (py < h - 1 && bgMask[p + w] === 0 && isBgPixel(p + w)) {
      bgMask[p + w] = 1;
      queue[tail++] = p + w;
    }
  }

  // Clear trapped pure-white (#FFFFFF) studio voids ONLY when explicitly opted in (e.g. open palm fronds)
  // so white horses, mice, elephants, pig bellies, faces, and garments are NEVER hollowed out at runtime.
  if (isPureWhiteBg && spec.punchInteriorWhite) {
    const holeVis = new Uint8Array(total);
    const isTrappedPureWhite = (p: number): boolean => {
      if (bgMask[p] === 1) return false;
      const i = p * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      return r >= 248 && g >= 248 && b >= 248 && sat <= 6;
    };

    for (let p = 0; p < total; p++) {
      if (bgMask[p] === 1 || holeVis[p] === 1 || !isTrappedPureWhite(p)) continue;
      let hHead = 0;
      let hTail = 0;
      holeVis[p] = 1;
      queue[hTail++] = p;
      while (hHead < hTail) {
        const cur = queue[hHead++];
        const px = cur % w;
        const py = (cur - px) / w;
        if (px > 0 && holeVis[cur - 1] === 0 && isTrappedPureWhite(cur - 1)) {
          holeVis[cur - 1] = 1;
          queue[hTail++] = cur - 1;
        }
        if (px < w - 1 && holeVis[cur + 1] === 0 && isTrappedPureWhite(cur + 1)) {
          holeVis[cur + 1] = 1;
          queue[hTail++] = cur + 1;
        }
        if (py > 0 && holeVis[cur - w] === 0 && isTrappedPureWhite(cur - w)) {
          holeVis[cur - w] = 1;
          queue[hTail++] = cur - w;
        }
        if (py < h - 1 && holeVis[cur + w] === 0 && isTrappedPureWhite(cur + w)) {
          holeVis[cur + w] = 1;
          queue[hTail++] = cur + w;
        }
      }
      if (hTail >= 48) {
        for (let k = 0; k < hTail; k++) {
          const vp = queue[k];
          bgMask[vp] = 1;
          data[vp * 4 + 3] = 0;
        }
      }
    }

    // Peel 1px bright-white halo rim around exterior & cleared interior voids
    const haloKill: number[] = [];
    for (let py = 1; py < h - 1; py++) {
      const row = py * w;
      for (let px = 1; px < w - 1; px++) {
        const p = row + px;
        if (bgMask[p] === 1) continue;
        if (
          bgMask[p - 1] === 1 ||
          bgMask[p + 1] === 1 ||
          bgMask[p - w] === 1 ||
          bgMask[p + w] === 1
        ) {
          const i = p * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          const sat = Math.max(r, g, b) - Math.min(r, g, b);
          if (luma > 240 && sat < 12) {
            haloKill.push(p);
          }
        }
      }
    }
    for (let k = 0; k < haloKill.length; k++) {
      const fp = haloKill[k];
      bgMask[fp] = 1;
      data[fp * 4 + 3] = 0;
    }
  }

  // QC Connected-Component Island Filter: discard tiny floating ink dust / neighbor edges
  const labels = new Int32Array(total);
  const compSizes: number[] = [0];
  let currentLabel = 0;
  let largestSize = 0;

  for (let p = 0; p < total; p++) {
    if (bgMask[p] === 1 || labels[p] !== 0) continue;
    currentLabel++;
    let cHead = 0;
    let cTail = 0;
    labels[p] = currentLabel;
    queue[cTail++] = p;

    while (cHead < cTail) {
      const cur = queue[cHead++];
      const px = cur % w;
      const py = (cur - px) / w;

      const tryNeighbor = (np: number) => {
        if (bgMask[np] === 0 && labels[np] === 0) {
          labels[np] = currentLabel;
          queue[cTail++] = np;
        }
      };
      if (px > 0) tryNeighbor(cur - 1);
      if (px < w - 1) tryNeighbor(cur + 1);
      if (py > 0) tryNeighbor(cur - w);
      if (py < h - 1) tryNeighbor(cur + w);
    }

    compSizes.push(cTail);
    if (cTail > largestSize) largestSize = cTail;
  }

  const minRatio = spec.minIslandRatio ?? 0.1;
  const minKeepSize = Math.max(24, Math.floor(largestSize * minRatio));
  for (let p = 0; p < total; p++) {
    const lbl = labels[p];
    if (lbl > 0 && compSizes[lbl] < minKeepSize) {
      bgMask[p] = 1;
      data[p * 4 + 3] = 0;
    }
  }

  // Soft 1px edge anti-fringe feathering against white halo
  for (let py = 1; py < h - 1; py++) {
    for (let px = 1; px < w - 1; px++) {
      const p = py * w + px;
      if (bgMask[p] === 1) continue;
      if (
        bgMask[p - 1] === 1 ||
        bgMask[p + 1] === 1 ||
        bgMask[p - w] === 1 ||
        bgMask[p + w] === 1
      ) {
        const i = p * 4;
        const dr = data[i] - bgR;
        const dg = data[i + 1] - bgG;
        const db = data[i + 2] - bgB;
        const dSq = dr * dr + dg * dg + db * db;
        if (dSq < featherSq) {
          const t = Math.max(0, Math.min(1, (dSq - tolSq) / Math.max(1, featherSq - tolSq)));
          data[i + 3] = Math.round(t * 255);
          // Slightly darken near-white halo edge toward warm woodblock charcoal ink
          data[i] = Math.round(data[i] * 0.78 + 30 * 0.22);
          data[i + 1] = Math.round(data[i + 1] * 0.78 + 26 * 0.22);
          data[i + 2] = Math.round(data[i + 2] * 0.78 + 23 * 0.22);
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Tight bounding box trim (bottom-aligned with small breathing margin so hooves touch ground!)
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      if (data[(py * w + px) * 4 + 3] > 60) {
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return { canvas: work, aspect: w / h };
  }

  const trimW = maxX - minX + 1;
  const trimH = maxY - minY + 1;
  const padX = Math.max(4, Math.round(trimW * 0.03));
  const padTop = Math.max(4, Math.round(trimH * 0.03));
  const padBottom = 2;

  const outW = trimW + padX * 2;
  const outH = trimH + padTop + padBottom;
  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const octx = out.getContext('2d');
  if (octx) {
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(work, minX, minY, trimW, trimH, padX, padTop, trimW, trimH);
  }

  return {
    canvas: out,
    aspect: outW / outH,
  };
}

export function loadCreatureSpriteTexture(
  id: CreatureSpriteId,
  maxAnisotropy = 4,
): Promise<ExtractedCreatureTexture> {
  const existing = _extractedCache.get(id);
  if (existing) return existing;

  const spec = CREATURE_SPRITE_SPECS[id];
  const promise = loadHtmlImage(spec.imageUrl).then((img) => {
    const { canvas, aspect } = buildCleanSpriteCanvas(img, spec);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = Math.min(maxAnisotropy, 8);
    texture.needsUpdate = true;
    return { texture, aspect };
  });

  _extractedCache.set(id, promise);
  return promise;
}

export function disposeCreatureSpriteCache(): void {
  for (const prom of _extractedCache.values()) {
    void prom
      .then(({ texture }) => {
        texture.dispose();
      })
      .catch(() => {});
  }
  _extractedCache.clear();
}
