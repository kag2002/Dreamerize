import * as THREE from 'three';
import { ARTWORKS_BY_ID } from './dongHoWorldBible';
import {
  createPopUpShaderMaterial,
  createWoodblockShadowMaterial,
  SharedWoodblockUniforms,
} from './DongHoVisualEngine';
import {
  AutoCutoutOptions,
  deleteUserCutoutDataUrl,
  extractAutoDongHoCutout,
  loadAllUserCutoutDataUrls,
  loadHtmlImage,
  saveUserCutoutDataUrl,
} from './OriginalCutoutProcessor';
import type { DongHoActionMode, DongHoArtworkRole } from './DongHoArtworkRoles';
import { isMobileOrTabletDevice } from '../../framework/QualityPreset';

export type TextureSourceKind = 'user_original' | 'painting_cutout';

export interface ExtractedSubjectAsset {
  texture: THREE.Texture;
  aspect: number;
  relCenterX: number;
  relHeight: number;
  relCenterY?: number;
  role?: DongHoArtworkRole;
  choreographyMode?: DongHoActionMode;
  altitudeOffset?: number;
  exactScale?: boolean;
}

export interface SeparatedSpriteSpec {
  imageUrl: string;
  role: DongHoArtworkRole;
  action: DongHoActionMode;
  relCenterX: number;
  relHeight: number;
  altitudeOffset?: number;
}

export interface ManifestGroupSpec {
  id: string;
  name: string;
  role: DongHoArtworkRole;
  action: DongHoActionMode;
  bbox: { x: number; y: number; w: number; h: number };
  options: AutoCutoutOptions;
}

interface PendingLoadItem {
  motifKey: string;
  imageUrl: string;
  priority: number;
}

interface ActorBinding {
  onSubjectsReady: (assets: ExtractedSubjectAsset[]) => void;
}

interface CuratedReplacementSpec {
  imageUrl?: string;
  options: AutoCutoutOptions;
  manifestGroups?: ManifestGroupSpec[];
  separatedAssets?: SeparatedSpriteSpec[];
}

/**
 * FAITHFUL BORDERLESS 1:1 PER-ARTWORK OPTIONS (200/200 TRUE DONG HO ORIGINALS):
 * Every artwork renders its own authentic, unique `/assets/dongho/dh_XXX.png`
 * with ZERO printed border frames, ZERO wooden scroll stands, and ZERO keepFullFrame
 * poster bypasses! Scenery renders 2D double-sided at natural world scale; living
 * creatures & people animate with action-specific motion.
 */
const CURATED_1TO1_OVERRIDES: Record<string, CuratedReplacementSpec> = {
  // --- BORDERLESS FULL-COMPOSITION & NARRATIVE CUTOUTS (NO keepFullFrame, NO borders!) ---
  dh_001: {
    options: { maxDim: 512, cropRect: { x: 0.088, y: 0.118, w: 0.848, h: 0.772 }, maxSubjects: 4, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_001_golden_turtle.png', role: 'creature', action: 'swim', relCenterX: -0.58, relHeight: 0.44 },
      { imageUrl: '/assets/dongho/separated/dh_001_royal_dragon_boat.png', role: 'creature', action: 'row_boat', relCenterX: 0.12, relHeight: 0.80 },
      { imageUrl: '/assets/dongho/separated/dh_001_turtle_tower.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.72, relHeight: 0.42 },
      { imageUrl: '/assets/dongho/separated/dh_001_weeping_willow.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.82, relHeight: 0.56 },
    ],
  },
  dh_002: {
    options: { maxDim: 512, cropRect: { x: 0.095, y: 0.130, w: 0.822, h: 0.768 }, maxSubjects: 4, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_002_thach_sanh.png', role: 'creature', action: 'play_duel', relCenterX: -0.45, relHeight: 0.58 },
      { imageUrl: '/assets/dongho/separated/dh_002_chan_tinh.png', role: 'creature', action: 'play_duel', relCenterX: 0.15, relHeight: 0.62 },
      { imageUrl: '/assets/dongho/separated/dh_002_banyan_tree.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.62, relHeight: 0.88 },
      { imageUrl: '/assets/dongho/separated/dh_002_folk_cloud.png', role: 'scenery', action: 'fly_glide', relCenterX: -0.35, relHeight: 0.22, altitudeOffset: 2.2 },
      { imageUrl: '/assets/dongho/separated/dh_002_rock_shrub.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.78, relHeight: 0.28 },
    ],
  },
  dh_003: {
    options: { maxDim: 512, maxSubjects: 2, tolerance: 36, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_003_vo_tuong_cam_dao.png', role: 'creature', action: 'play_duel', relCenterX: -0.35, relHeight: 0.88 },
      { imageUrl: '/assets/dongho/separated/dh_003_vo_tuong_cam_hoa_dao.png', role: 'creature', action: 'stroll', relCenterX: 0.35, relHeight: 0.86 },
    ],
  },
  dh_004: {
    options: { maxDim: 512, cropRect: { x: 0.052, y: 0.110, w: 0.908, h: 0.790 }, maxSubjects: 4, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_004_ong_phuc.png', role: 'creature', action: 'stroll', relCenterX: -0.52, relHeight: 0.80 },
      { imageUrl: '/assets/dongho/separated/dh_004_ong_loc.png', role: 'creature', action: 'stroll', relCenterX: 0.0, relHeight: 0.85 },
      { imageUrl: '/assets/dongho/separated/dh_004_ong_tho.png', role: 'creature', action: 'stroll', relCenterX: 0.52, relHeight: 0.82 },
      { imageUrl: '/assets/dongho/separated/dh_004_huou_sao.png', role: 'creature', action: 'trot_herd', relCenterX: 0.82, relHeight: 0.48 },
      { imageUrl: '/assets/dongho/separated/dh_004_cay_tung.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.78, relHeight: 0.36, altitudeOffset: 1.8 },
    ],
  },
  dh_005: {
    options: { maxDim: 512, maxSubjects: 5, tolerance: 36, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_005_trong_troi.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.60, relHeight: 0.62 },
      { imageUrl: '/assets/dongho/separated/dh_005_coc.png', role: 'creature', action: 'parade_dance', relCenterX: -0.15, relHeight: 0.38 },
      { imageUrl: '/assets/dongho/separated/dh_005_gau.png', role: 'creature', action: 'stroll', relCenterX: 0.22, relHeight: 0.56 },
      { imageUrl: '/assets/dongho/separated/dh_005_ho.png', role: 'creature', action: 'stroll', relCenterX: 0.58, relHeight: 0.48 },
      { imageUrl: '/assets/dongho/separated/dh_005_dan_ong.png', role: 'creature', action: 'fly_glide', relCenterX: 0.10, relHeight: 0.30, altitudeOffset: 1.5 },
    ],
  },
  dh_089: {
    options: { maxDim: 512, maxSubjects: 1, tolerance: 36, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_089_nong_nhan.png', role: 'creature', action: 'work_farm', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_126: {
    options: { maxDim: 512, maxSubjects: 1, tolerance: 36, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_126_chan_trau_sao.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_138: {
    options: { maxDim: 512, maxSubjects: 1, tolerance: 36, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_138_bach_xa.png', role: 'creature', action: 'stroll', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  dh_189: {
    options: { maxDim: 512, maxSubjects: 1, tolerance: 36, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_189_nong_nhan_nam.png', role: 'creature', action: 'work_farm', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_007: { options: { maxDim: 512, cropRect: { x: 0.012, y: 0.044, w: 0.968, h: 0.862 }, eraseRects: [{ x: 0.0, y: 0.0, w: 0.56, h: 0.14 }, { x: 0.90, y: 0.0, w: 0.10, h: 0.16 }], maxSubjects: 6, tolerance: 42, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_007_dam_cuoi_chuot.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.88 },
    ],
  },
  dh_009: {
    options: { maxDim: 640, cropRect: { x: 0.018, y: 0.036, w: 0.962, h: 0.930 }, eraseRects: [{ x: 0.42, y: 0.0, w: 0.18, h: 0.14 }], maxSubjects: 1, tolerance: 34, clearInteriorWhite: 'none', closeSilhouetteRadius: 6, clearTrappedPockets: false, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_009_ngo_quyen_flagship.png', role: 'creature', action: 'row_boat', relCenterX: -0.22, relHeight: 0.72 },
      { imageUrl: '/assets/dongho/separated/dh_009_enemy_junk.png', role: 'creature', action: 'row_boat', relCenterX: 0.36, relHeight: 0.62 },
      { imageUrl: '/assets/dongho/separated/dh_009_distant_fleet.png', role: 'scenery', action: 'float_water', relCenterX: 0.05, relHeight: 0.34, altitudeOffset: 0.6 },
      { imageUrl: '/assets/dongho/separated/dh_009_enemy_swimmer.png', role: 'creature', action: 'swim', relCenterX: 0.10, relHeight: 0.26 },
      { imageUrl: '/assets/dongho/separated/dh_009_riverbank.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.58, relHeight: 0.28 },
    ],
  },
  dh_010: {
    options: { maxDim: 512, cropRect: { x: 0.032, y: 0.086, w: 0.936, h: 0.836 }, eraseRects: [{ x: 0.0, y: 0.0, w: 0.96, h: 0.125 }], maxSubjects: 6, tolerance: 42, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_010_thanh_giong_cuoi_ngua.png', role: 'creature', action: 'play_duel', relCenterX: 0.0, relHeight: 0.78 },
      { imageUrl: '/assets/dongho/separated/dh_010_linh_an_cam_co.png', role: 'creature', action: 'parade_dance', relCenterX: -0.62, relHeight: 0.48 },
      { imageUrl: '/assets/dongho/separated/dh_010_linh_an_bo_chay.png', role: 'creature', action: 'trot_herd', relCenterX: -0.34, relHeight: 0.36 },
      { imageUrl: '/assets/dongho/separated/dh_010_linh_an_nga_nhao.png', role: 'creature', action: 'play_duel', relCenterX: 0.52, relHeight: 0.40 },
      { imageUrl: '/assets/dongho/separated/dh_010_khien_mat_ho.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.78, relHeight: 0.22 },
    ],
  },
  dh_013: {
    options: { maxDim: 512, maxSubjects: 4, tolerance: 34, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, defringePasses: 2, antiAliasEdge: true, rectifyScrollPanels: [{ topL: 0.045, topR: 0.255, botL: 0.045, botR: 0.255, topY: 0.30, botY: 0.91 }, { topL: 0.275, topR: 0.490, botL: 0.275, botR: 0.490, topY: 0.30, botY: 0.91 }, { topL: 0.505, topR: 0.720, botL: 0.505, botR: 0.720, topY: 0.30, botY: 0.91 }, { topL: 0.735, topR: 0.955, botL: 0.735, botR: 0.955, topY: 0.30, botY: 0.91 }] },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_013_to_nu_1.png', role: 'creature', action: 'parade_dance', relCenterX: -0.62, relHeight: 0.78 },
      { imageUrl: '/assets/dongho/separated/dh_013_to_nu_2.png', role: 'creature', action: 'parade_dance', relCenterX: -0.20, relHeight: 0.80 },
      { imageUrl: '/assets/dongho/separated/dh_013_to_nu_3.png', role: 'creature', action: 'parade_dance', relCenterX: 0.22, relHeight: 0.78 },
      { imageUrl: '/assets/dongho/separated/dh_013_to_nu_4.png', role: 'creature', action: 'parade_dance', relCenterX: 0.64, relHeight: 0.78 },
    ],
  },
  dh_017: {
    options: { maxDim: 512, maxSubjects: 1, tolerance: 36, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_017_be_om_coc.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_031: {
    options: { maxDim: 512, maxSubjects: 1, tolerance: 36, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_031_ba_trieu_voi.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  dh_039: {
    options: { maxDim: 512, maxSubjects: 1, tolerance: 36, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_039_chan_trau_dieu.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_040: {
    options: { maxDim: 512, maxSubjects: 1, tolerance: 36, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_040_chan_trau_sao.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_067: {
    options: { maxDim: 512, maxSubjects: 1, tolerance: 36, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_067_meo_cay_cau.png', role: 'creature', action: 'stroll', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_088: {
    options: { maxDim: 512, maxSubjects: 1, tolerance: 36, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_088_song_ke.png', role: 'creature', action: 'peck_flock', relCenterX: 0.0, relHeight: 0.78 },
    ],
  },
  dh_125: {
    options: { maxDim: 512, maxSubjects: 1, tolerance: 36, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_125_ba_trung_voi.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.88 },
    ],
  },
  dh_014: {
    options: { maxDim: 640, cropRect: { x: 0.034, y: 0.060, w: 0.932, h: 0.880 }, eraseRects: [{ x: 0.22, y: 0.0, w: 0.25, h: 0.11 }, { x: 0.72, y: 0.0, w: 0.08, h: 0.14 }, { x: 0.58, y: 0.44, w: 0.21, h: 0.22 }], seedBgPoints: [{ x: 0.58, y: 0.22, tol: 44, ignoreBarrier: true }, { x: 0.64, y: 0.36, tol: 44, ignoreBarrier: true }, { x: 0.62, y: 0.60, tol: 44, ignoreBarrier: true }, { x: 0.48, y: 0.18, tol: 40, ignoreBarrier: true }], maxSubjects: 2, tolerance: 40, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_014_thay_do_coc.png', role: 'creature', action: 'grounded_prop', relCenterX: -0.42, relHeight: 0.62 },
      { imageUrl: '/assets/dongho/separated/dh_014_coc_rot_tra.png', role: 'creature', action: 'work_farm', relCenterX: 0.12, relHeight: 0.44 },
      { imageUrl: '/assets/dongho/separated/dh_014_coc_cam_sach.png', role: 'creature', action: 'stroll', relCenterX: 0.42, relHeight: 0.42 },
      { imageUrl: '/assets/dongho/separated/dh_014_coc_ngoi_nghe.png', role: 'creature', action: 'grounded_prop', relCenterX: -0.05, relHeight: 0.42 },
      { imageUrl: '/assets/dongho/separated/dh_014_coc_phat_don.png', role: 'creature', action: 'play_duel', relCenterX: 0.68, relHeight: 0.48 },
    ],
  },
  dh_015: {
    options: { maxDim: 640, cropRect: { x: 0.040, y: 0.028, w: 0.920, h: 0.944 }, maxSubjects: 2, tolerance: 34, clearInteriorWhite: 'none', clearTrappedPockets: false, closeSilhouetteRadius: 5, protectPolygons: [[{ x: 0.36, y: 0.02 }, { x: 0.72, y: 0.02 }, { x: 0.72, y: 0.22 }, { x: 0.36, y: 0.22 }]], defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_015_carp_hero.png', role: 'creature', action: 'swim', relCenterX: 0.0, relHeight: 0.85 },
      { imageUrl: '/assets/dongho/separated/dh_015_small_fish_curved.png', role: 'creature', action: 'swim', relCenterX: -0.45, relHeight: 0.22 },
      { imageUrl: '/assets/dongho/separated/dh_015_full_moon.png', role: 'scenery', action: 'float_water', relCenterX: 0.42, relHeight: 0.22, altitudeOffset: 2.2 },
      { imageUrl: '/assets/dongho/separated/dh_015_small_fish_horizontal.png', role: 'creature', action: 'swim', relCenterX: 0.48, relHeight: 0.16 },
      { imageUrl: '/assets/dongho/separated/dh_015_water_weeds.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.72, relHeight: 0.34 },
    ],
  },
  dh_019: {
    options: { maxDim: 512, cropRect: { x: 0.058, y: 0.072, w: 0.884, h: 0.856 }, maxSubjects: 2, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_019_tao_quan_triad.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.86 },
      { imageUrl: '/assets/dongho/separated/dh_019_attendant_left.png', role: 'creature', action: 'stroll', relCenterX: -0.78, relHeight: 0.56 },
      { imageUrl: '/assets/dongho/separated/dh_019_attendant_right.png', role: 'creature', action: 'stroll', relCenterX: 0.78, relHeight: 0.56 },
      { imageUrl: '/assets/dongho/separated/dh_019_carp_offering.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.34 },
      { imageUrl: '/assets/dongho/separated/dh_019_buffalo.png', role: 'creature', action: 'trot_herd', relCenterX: 0.36, relHeight: 0.30 },
    ],
  },
  dh_028: {
    options: { maxDim: 512, cropRect: { x: 0.018, y: 0.025, w: 0.964, h: 0.948 }, maxSubjects: 4, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_028_hai_ba_trung.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.82 }],
  },
  dh_030: { options: { maxDim: 768, cropRect: { x: 0.142, y: 0.150, w: 0.584, h: 0.656 }, maxSubjects: 4, tolerance: 42, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_030_mua_lan.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.88 },
    ],
  },
  dh_032: { options: { maxDim: 768, cropRect: { x: 0.125, y: 0.162, w: 0.695, h: 0.676 }, maxSubjects: 4, tolerance: 36, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_032_hai_ba_trung.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.88 },
    ],
  },
  dh_047: {
    options: { maxDim: 512, cropRect: { x: 0.086, y: 0.096, w: 0.840, h: 0.808 }, maxSubjects: 2, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_047_tao_quan_trio.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.84 },
      { imageUrl: '/assets/dongho/separated/dh_047_attendant_left.png', role: 'creature', action: 'stroll', relCenterX: -0.78, relHeight: 0.56 },
      { imageUrl: '/assets/dongho/separated/dh_047_attendant_right.png', role: 'creature', action: 'stroll', relCenterX: 0.78, relHeight: 0.56 },
      { imageUrl: '/assets/dongho/separated/dh_047_carp_offering.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.34 },
      { imageUrl: '/assets/dongho/separated/dh_047_brown_ox.png', role: 'creature', action: 'trot_herd', relCenterX: 0.38, relHeight: 0.30 },
    ],
  },
  dh_049: {
    options: { maxDim: 512, cropRect: { x: 0.084, y: 0.115, w: 0.832, h: 0.770 }, maxSubjects: 2, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_049_ong_ba_cong.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.74 },
      { imageUrl: '/assets/dongho/separated/dh_049_ga_trong.png', role: 'creature', action: 'peck_flock', relCenterX: -0.68, relHeight: 0.26 },
      { imageUrl: '/assets/dongho/separated/dh_049_lon_den.png', role: 'creature', action: 'peck_flock', relCenterX: -0.34, relHeight: 0.26 },
      { imageUrl: '/assets/dongho/separated/dh_049_trau_nau.png', role: 'creature', action: 'trot_herd', relCenterX: 0.36, relHeight: 0.36 },
      { imageUrl: '/assets/dongho/separated/dh_049_bo_vang.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.70, relHeight: 0.32 },
    ],
  },
  dh_054: { options: { maxDim: 640, maxSubjects: 4, tolerance: 28, preserveSmallSubjects: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 6, defringePasses: 2, antiAliasEdge: true, rectifyScrollPanels: [{ topL: 0.118, topR: 0.295, botL: 0.118, botR: 0.295, topY: 0.362, botY: 0.780 }, { topL: 0.308, topR: 0.488, botL: 0.308, botR: 0.488, topY: 0.362, botY: 0.780 }, { topL: 0.502, topR: 0.688, botL: 0.502, botR: 0.688, topY: 0.362, botY: 0.780 }, { topL: 0.702, topR: 0.888, botL: 0.702, botR: 0.888, topY: 0.362, botY: 0.780 }] },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_054_to_nu.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_055: {
    options: { maxDim: 512, cropRect: { x: 0.086, y: 0.092, w: 0.832, h: 0.816 }, maxSubjects: 4, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_055_quan_ho_couple.png', role: 'creature', action: 'stroll', relCenterX: -0.45, relHeight: 0.62 },
      { imageUrl: '/assets/dongho/separated/dh_055_festival_flag.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.02, relHeight: 0.78 },
      { imageUrl: '/assets/dongho/separated/dh_055_dinh_pavilion.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.48, relHeight: 0.80 },
    ],
  },
  dh_056: { options: { maxDim: 512, cropRect: { x: 0.178, y: 0.166, w: 0.668, h: 0.674 }, maxSubjects: 3, tolerance: 42, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_056_nong_nhan_nu.png', role: 'creature', action: 'work_farm', relCenterX: 0.0, relHeight: 0.80 },
    ],
  },
  dh_057: {
    options: { maxDim: 512, cropRect: { x: 0.135, y: 0.234, w: 0.736, h: 0.562 }, eraseRects: [{ x: 0.68, y: 0.0, w: 0.28, h: 0.24 }], maxSubjects: 3, tolerance: 42, allowWovenPaperBg: true, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_057_dinh_tien_hoang_dragon.png', role: 'creature', action: 'fly_glide', relCenterX: 0.22, relHeight: 0.78 },
      { imageUrl: '/assets/dongho/separated/dh_057_boy_bowing.png', role: 'creature', action: 'parade_dance', relCenterX: -0.48, relHeight: 0.56 },
      { imageUrl: '/assets/dongho/separated/dh_057_riverbank_mound.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.62, relHeight: 0.42 },
    ],
  },
  dh_058: {
    options: { maxDim: 768, cropRect: { x: 0.142, y: 0.158, w: 0.728, h: 0.684 }, maxSubjects: 4, tolerance: 38, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_058_thanh_giong.png', role: 'creature', action: 'play_duel', relCenterX: 0.0, relHeight: 0.78 },
      { imageUrl: '/assets/dongho/separated/dh_058_linh_cam_co.png', role: 'creature', action: 'parade_dance', relCenterX: -0.62, relHeight: 0.48 },
      { imageUrl: '/assets/dongho/separated/dh_058_linh_bo_chay.png', role: 'creature', action: 'stroll', relCenterX: -0.34, relHeight: 0.36 },
      { imageUrl: '/assets/dongho/separated/dh_058_linh_nga_nhao.png', role: 'creature', action: 'play_duel', relCenterX: 0.52, relHeight: 0.40 },
      { imageUrl: '/assets/dongho/separated/dh_058_khien_mat_ho.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.78, relHeight: 0.22 },
    ],
  },
  dh_060: {
    options: { maxDim: 512, cropRect: { x: 0.150, y: 0.228, w: 0.706, h: 0.616 }, maxSubjects: 3, tolerance: 38, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_060_boy_butterfly_net.png', role: 'creature', action: 'play_duel', relCenterX: -0.62, relHeight: 0.72 },
      { imageUrl: '/assets/dongho/separated/dh_060_boy_scoop_fish.png', role: 'creature', action: 'work_farm', relCenterX: -0.05, relHeight: 0.62 },
      { imageUrl: '/assets/dongho/separated/dh_060_boy_pointing.png', role: 'creature', action: 'stroll', relCenterX: 0.58, relHeight: 0.70 },
      { imageUrl: '/assets/dongho/separated/dh_060_fish_bowl.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.24, relHeight: 0.34 },
      { imageUrl: '/assets/dongho/separated/dh_060_butterfly.png', role: 'creature', action: 'fly_glide', relCenterX: -0.28, relHeight: 0.16, altitudeOffset: 2.0 },
    ],
  },
  dh_063: {
    options: { maxDim: 640, cropRect: { x: 0.171, y: 0.145, w: 0.675, h: 0.675 }, eraseRects: [{ x: 0.34, y: 0.0, w: 0.28, h: 0.16 }], maxSubjects: 1, tolerance: 50, allowWovenPaperBg: true, clearFlatPaperSlabs: true, clearInteriorWhite: 'all', clearTrappedPockets: true, closeSilhouetteRadius: 2, defringePasses: 2, antiAliasEdge: true, erodeFringePasses: 1 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_063_banner_mouse.png', role: 'creature', action: 'parade_dance', relCenterX: -0.82, relHeight: 0.72 },
      { imageUrl: '/assets/dongho/separated/dh_063_drum_cart.png', role: 'creature', action: 'parade_dance', relCenterX: -0.34, relHeight: 0.62 },
      { imageUrl: '/assets/dongho/separated/dh_063_dragon.png', role: 'creature', action: 'fly_glide', relCenterX: 0.06, relHeight: 0.78, altitudeOffset: 1.55 },
      { imageUrl: '/assets/dongho/separated/dh_063_musicians.png', role: 'creature', action: 'parade_dance', relCenterX: 0.68, relHeight: 0.66 },
    ],
  },
  dh_065: {
    options: { maxDim: 512, cropRect: { x: 0.138, y: 0.154, w: 0.795, h: 0.730 }, maxSubjects: 4, tolerance: 42, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_065_me_con_mua_tranh.png', role: 'creature', action: 'stroll', relCenterX: -0.58, relHeight: 0.56 },
      { imageUrl: '/assets/dongho/separated/dh_065_nhom_ban_tranh.png', role: 'creature', action: 'work_farm', relCenterX: 0.05, relHeight: 0.52 },
      { imageUrl: '/assets/dongho/separated/dh_065_gio_tranh_cuon.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.25, relHeight: 0.34 },
      { imageUrl: '/assets/dongho/separated/dh_065_cay_da.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.62, relHeight: 0.88 },
      { imageUrl: '/assets/dongho/separated/dh_065_dinh_lang.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.42, relHeight: 0.50 },
    ],
  },
  dh_066: { options: { maxDim: 512, cropRect: { x: 0.136, y: 0.175, w: 0.750, h: 0.705 }, eraseRects: [{ x: 0.38, y: 0.0, w: 0.50, h: 0.24 }], maxSubjects: 4, tolerance: 42, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_066_farmhouse.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.22, relHeight: 0.86 },
      { imageUrl: '/assets/dongho/separated/dh_066_farmer_pond.png', role: 'creature', action: 'work_farm', relCenterX: 0.24, relHeight: 0.72 },
    ],
  },
  dh_068: { options: { maxDim: 768, cropRect: { x: 0.185, y: 0.158, w: 0.630, h: 0.665 }, eraseRects: [{ x: 0.28, y: 0.0, w: 0.30, h: 0.14 }], maxSubjects: 4, tolerance: 44, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_068_ngay_mua.png', role: 'creature', action: 'work_farm', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  dh_069: { options: { maxDim: 768, maxSubjects: 4, tolerance: 34, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true, rectifyScrollPanels: [{ topL: 0.105, topR: 0.295, botL: 0.105, botR: 0.295, topY: 0.38, botY: 0.80 }, { topL: 0.305, topR: 0.495, botL: 0.305, botR: 0.495, topY: 0.38, botY: 0.80 }, { topL: 0.505, topR: 0.695, botL: 0.505, botR: 0.695, topY: 0.38, botY: 0.80 }, { topL: 0.705, topR: 0.895, botL: 0.705, botR: 0.895, topY: 0.38, botY: 0.80 }] },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_069_long.png', role: 'creature', action: 'parade_dance', relCenterX: -0.36, relHeight: 0.80 },
      { imageUrl: '/assets/dongho/separated/dh_069_lan.png', role: 'creature', action: 'parade_dance', relCenterX: -0.12, relHeight: 0.80 },
      { imageUrl: '/assets/dongho/separated/dh_069_quy.png', role: 'creature', action: 'parade_dance', relCenterX: 0.12, relHeight: 0.80 },
      { imageUrl: '/assets/dongho/separated/dh_069_phung.png', role: 'creature', action: 'parade_dance', relCenterX: 0.36, relHeight: 0.80 },
    ],
  },
  dh_070: { options: { maxDim: 512, cropRect: { x: 0.161, y: 0.268, w: 0.698, h: 0.570 }, maxSubjects: 4, tolerance: 38, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_070_chim_long.png', role: 'creature', action: 'stroll', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_071: {
    options: { maxDim: 512, cropRect: { x: 0.215, y: 0.218, w: 0.570, h: 0.562 }, maxSubjects: 4, tolerance: 42, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_071_blindfolded_man.png', role: 'creature', action: 'play_duel', relCenterX: -0.26, relHeight: 0.58 },
      { imageUrl: '/assets/dongho/separated/dh_071_blindfolded_woman.png', role: 'creature', action: 'play_duel', relCenterX: 0.36, relHeight: 0.56 },
      { imageUrl: '/assets/dongho/separated/dh_071_goat.png', role: 'creature', action: 'trot_herd', relCenterX: 0.04, relHeight: 0.44 },
      { imageUrl: '/assets/dongho/separated/dh_071_left_couple.png', role: 'creature', action: 'stroll', relCenterX: -0.72, relHeight: 0.62 },
      { imageUrl: '/assets/dongho/separated/dh_071_back_crowd_umbrella.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.02, relHeight: 0.56 },
    ],
  },
  dh_076: { options: { maxDim: 512, cropRect: { x: 0.094, y: 0.160, w: 0.812, h: 0.735 }, maxSubjects: 3, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_076_choi_trau.png', role: 'creature', action: 'play_duel', relCenterX: 0.0, relHeight: 0.80 },
    ],
  },
  dh_079: { options: { maxDim: 640, cropRect: { x: 0.072, y: 0.032, w: 0.858, h: 0.738 }, eraseRects: [{ x: 0.24, y: 0.0, w: 0.26, h: 0.14 }, { x: 0.72, y: 0.0, w: 0.10, h: 0.16 }, { x: 0.56, y: 0.42, w: 0.20, h: 0.22 }], maxSubjects: 6, tolerance: 44, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_079_thay_do_coc_co.png', role: 'creature', action: 'stroll', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_080: { options: { maxDim: 640, cropRect: { x: 0.084, y: 0.014, w: 0.838, h: 0.798 }, eraseRects: [{ x: 0.0, y: 0.0, w: 0.56, h: 0.13 }, { x: 0.80, y: 0.0, w: 0.18, h: 0.14 }, { x: 0.90, y: 0.34, w: 0.10, h: 0.26 }], maxSubjects: 6, tolerance: 44, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_080_dam_cuoi_chuot_co.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_083: { options: { maxDim: 512, cropRect: { x: 0.064, y: 0.096, w: 0.872, h: 0.810 }, maxSubjects: 6, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_083_tre_coc.png', role: 'creature', action: 'play_duel', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_086: { options: { maxDim: 768, cropRect: { x: 0.155, y: 0.102, w: 0.716, h: 0.774 }, maxSubjects: 4, tolerance: 46, allowWovenPaperBg: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_086_mua_rong.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.90 },
    ],
  },
  dh_087: {
    options: { maxDim: 512, cropRect: { x: 0.171, y: 0.156, w: 0.654, h: 0.696 }, maxSubjects: 4, tolerance: 40, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_087_ngo_quyen_flagship.png', role: 'creature', action: 'row_boat', relCenterX: 0.34, relHeight: 0.74 },
      { imageUrl: '/assets/dongho/separated/dh_087_han_warship.png', role: 'scenery', action: 'float_water', relCenterX: -0.32, relHeight: 0.58 },
      { imageUrl: '/assets/dongho/separated/dh_087_distant_han_boat.png', role: 'scenery', action: 'float_water', relCenterX: -0.58, relHeight: 0.34, altitudeOffset: 0.5 },
      { imageUrl: '/assets/dongho/separated/dh_087_swimming_soldier.png', role: 'creature', action: 'swim', relCenterX: -0.02, relHeight: 0.28 },
    ],
  },
  dh_091: {
    options: { maxDim: 512, cropRect: { x: 0.138, y: 0.296, w: 0.742, h: 0.556 }, maxSubjects: 4, tolerance: 42, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_091_boy_buffalo.png', role: 'creature', action: 'trot_herd', relCenterX: -0.20, relHeight: 0.44 },
      { imageUrl: '/assets/dongho/separated/dh_091_woman_kettle.png', role: 'creature', action: 'work_farm', relCenterX: -0.62, relHeight: 0.46 },
      { imageUrl: '/assets/dongho/separated/dh_091_harvesters.png', role: 'creature', action: 'work_farm', relCenterX: 0.52, relHeight: 0.54 },
      { imageUrl: '/assets/dongho/separated/dh_091_courtyard_couple.png', role: 'creature', action: 'stroll', relCenterX: 0.14, relHeight: 0.34 },
      { imageUrl: '/assets/dongho/separated/dh_091_fruit_tree.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.78, relHeight: 0.62 },
    ],
  },
  dh_092: { options: { maxDim: 512, cropRect: { x: 0.084, y: 0.112, w: 0.848, h: 0.736 }, eraseRects: [{ x: 0.28, y: 0.0, w: 0.48, h: 0.24 }], watermarkRect: { x: 0.44, y: 0.50, w: 0.42, h: 0.36 }, watermarkStrong: true, maxSubjects: 4, tolerance: 42, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_092_di_cay.png', role: 'creature', action: 'work_farm', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_093: { options: { maxDim: 512, cropRect: { x: 0.048, y: 0.080, w: 0.914, h: 0.852 }, maxSubjects: 4, tolerance: 40, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_093_bac_ho_thieu_nhi.png', role: 'creature', action: 'stroll', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  dh_096: { options: { maxDim: 768, cropRect: { x: 0.072, y: 0.058, w: 0.848, h: 0.884 }, maxSubjects: 2, tolerance: 40, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_096_ca_chep_hoa_rong.png', role: 'creature', action: 'swim', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_098: {
    options: { maxDim: 768, maxSubjects: 4, tolerance: 28, preserveSmallSubjects: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 6, defringePasses: 2, antiAliasEdge: true, rectifyScrollPanels: [{ topL: 0.058, topR: 0.184, botL: 0.058, botR: 0.184, topY: 0.340, botY: 0.858 }, { topL: 0.303, topR: 0.432, botL: 0.303, botR: 0.432, topY: 0.340, botY: 0.858 }, { topL: 0.553, topR: 0.679, botL: 0.553, botR: 0.679, topY: 0.340, botY: 0.858 }, { topL: 0.813, topR: 0.939, botL: 0.813, botR: 0.939, topY: 0.340, botY: 0.858 }] },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_098_to_nu_nhac_cong.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.72 }],
  },
  dh_099: { options: { maxDim: 640, maxSubjects: 4, tolerance: 38, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, defringePasses: 2, antiAliasEdge: true, rectifyScrollPanels: [{ topL: 0.076, topR: 0.230, botL: 0.066, botR: 0.220, topY: 0.322, botY: 0.855 }, { topL: 0.307, topR: 0.459, botL: 0.299, botR: 0.453, topY: 0.322, botY: 0.855 }, { topL: 0.547, topR: 0.697, botL: 0.549, botR: 0.701, topY: 0.322, botY: 0.855 }, { topL: 0.780, topR: 0.929, botL: 0.787, botR: 0.937, topY: 0.322, botY: 0.855 }] },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_099_to_nu_4.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_103: { options: { maxDim: 512, cropRect: { x: 0.025, y: 0.025, w: 0.950, h: 0.950 }, maxSubjects: 1, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_103_rain_cottage.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.15, relHeight: 0.86 },
      { imageUrl: '/assets/dongho/separated/dh_103_bamboo_clump.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.56, relHeight: 0.72 },
      { imageUrl: '/assets/dongho/separated/dh_103_lotus_pond.png', role: 'scenery', action: 'float_water', relCenterX: 0.25, relHeight: 0.36 },
    ],
  },
  dh_105: { options: { maxDim: 512, cropRect: { x: 0.024, y: 0.024, w: 0.952, h: 0.952 }, maxSubjects: 1, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_105_thatched_hut.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.22, relHeight: 0.86 },
      { imageUrl: '/assets/dongho/separated/dh_105_palm_trees.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.24, relHeight: 0.92 },
    ],
  },
  dh_106: { options: { maxDim: 512, cropRect: { x: 0.024, y: 0.026, w: 0.952, h: 0.948 }, maxSubjects: 1, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_106_cua_so_hoa.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_108: { options: { maxDim: 640, maxSubjects: 4, tolerance: 42, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true, rectifyScrollPanels: [{ topL: 0.040, topR: 0.245, botL: 0.040, botR: 0.245, topY: 0.08, botY: 0.88 }, { topL: 0.265, topR: 0.480, botL: 0.265, botR: 0.480, topY: 0.08, botY: 0.88 }, { topL: 0.500, topR: 0.720, botL: 0.500, botR: 0.720, topY: 0.08, botY: 0.88 }, { topL: 0.740, topR: 0.955, botL: 0.740, botR: 0.955, topY: 0.08, botY: 0.88 }] },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_108_panel_1.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.36, relHeight: 0.84 },
      { imageUrl: '/assets/dongho/separated/dh_108_panel_2.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.12, relHeight: 0.84 },
      { imageUrl: '/assets/dongho/separated/dh_108_panel_3.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.12, relHeight: 0.84 },
      { imageUrl: '/assets/dongho/separated/dh_108_panel_4.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.36, relHeight: 0.84 },
    ],
  },
  dh_109: {
    options: { maxDim: 512, cropRect: { x: 0.045, y: 0.045, w: 0.910, h: 0.910 }, maxSubjects: 3, tolerance: 40, clearCyanSkyBg: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_109_tay_du_ky.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.82 }],
  },
  dh_119: {
    options: { maxDim: 512, cropRect: { x: 0.024, y: 0.062, w: 0.952, h: 0.888 }, maxSubjects: 4, tolerance: 42, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_119_swingers.png', role: 'creature', action: 'play_duel', relCenterX: -0.68, relHeight: 0.62 },
      { imageUrl: '/assets/dongho/separated/dh_119_scholars_umbrella.png', role: 'creature', action: 'stroll', relCenterX: -0.22, relHeight: 0.56 },
      { imageUrl: '/assets/dongho/separated/dh_119_women_festival.png', role: 'creature', action: 'stroll', relCenterX: 0.28, relHeight: 0.54 },
      { imageUrl: '/assets/dongho/separated/dh_119_drummer.png', role: 'creature', action: 'parade_dance', relCenterX: 0.52, relHeight: 0.44 },
      { imageUrl: '/assets/dongho/separated/dh_119_roosters.png', role: 'creature', action: 'peck_flock', relCenterX: 0.72, relHeight: 0.28 },
    ],
  },
  dh_120: {
    options: { maxDim: 512, cropRect: { x: 0.032, y: 0.022, w: 0.916, h: 0.896 }, maxSubjects: 3, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_120_tran_hung_dao_boat.png', role: 'creature', action: 'row_boat', relCenterX: -0.45, relHeight: 0.85 },
      { imageUrl: '/assets/dongho/separated/dh_120_soldiers_group.png', role: 'creature', action: 'play_duel', relCenterX: 0.25, relHeight: 0.52 },
      { imageUrl: '/assets/dongho/separated/dh_120_war_fleet.png', role: 'scenery', action: 'float_water', relCenterX: 0.65, relHeight: 0.36 },
      { imageUrl: '/assets/dongho/separated/dh_120_drowning_soldier.png', role: 'creature', action: 'swim', relCenterX: 0.72, relHeight: 0.24 },
    ],
  },
  dh_124: {
    options: { maxDim: 512, cropRect: { x: 0.06, y: 0.04, w: 0.88, h: 0.92 }, maxSubjects: 2, tolerance: 42, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_124_ho_xanh_tren_trai.png', role: 'creature', action: 'play_duel', relCenterX: -0.68, relHeight: 0.56, altitudeOffset: 1.2 },
      { imageUrl: '/assets/dongho/separated/dh_124_ho_vang_tren_phai.png', role: 'creature', action: 'play_duel', relCenterX: 0.68, relHeight: 0.56, altitudeOffset: 1.2 },
      { imageUrl: '/assets/dongho/separated/dh_124_ho_do.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.84 },
      { imageUrl: '/assets/dongho/separated/dh_124_ho_vang_duoi_trai.png', role: 'creature', action: 'stroll', relCenterX: -0.78, relHeight: 0.60 },
      { imageUrl: '/assets/dongho/separated/dh_124_ho_xanh_duoi_phai.png', role: 'creature', action: 'stroll', relCenterX: 0.78, relHeight: 0.60 },
    ],
  },
  dh_129: {
    options: { maxDim: 512, cropRect: { x: 0.024, y: 0.078, w: 0.952, h: 0.865 }, maxSubjects: 4, tolerance: 38, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_129_voi.png', role: 'creature', action: 'stroll', relCenterX: -0.05, relHeight: 0.78 },
      { imageUrl: '/assets/dongho/separated/dh_129_thay_boi_cam_quat.png', role: 'creature', action: 'parade_dance', relCenterX: -0.58, relHeight: 0.52 },
      { imageUrl: '/assets/dongho/separated/dh_129_thay_boi_ao_vang.png', role: 'creature', action: 'stroll', relCenterX: 0.54, relHeight: 0.50 },
      { imageUrl: '/assets/dongho/separated/dh_129_thay_boi_ao_xanh.png', role: 'creature', action: 'work_farm', relCenterX: 0.82, relHeight: 0.52 },
      { imageUrl: '/assets/dongho/separated/dh_129_nha_tranh_cay_dua.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.82, relHeight: 0.66 },
    ],
  },
  dh_130: { options: { maxDim: 640, cropRect: { x: 0.135, y: 0.048, w: 0.730, h: 0.922 }, maxSubjects: 2, tolerance: 34, clearInteriorWhite: 'none', clearTrappedPockets: false, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_130_ca_chep_vu_mon.png', role: 'creature', action: 'swim', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_132: { options: { maxDim: 640, maxSubjects: 4, tolerance: 40, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true, rectifyScrollPanels: [{ topL: 0.035, topR: 0.185, botL: 0.035, botR: 0.185, topY: 0.075, botY: 0.920 }, { topL: 0.295, topR: 0.435, botL: 0.295, botR: 0.435, topY: 0.075, botY: 0.920 }, { topL: 0.540, topR: 0.705, botL: 0.540, botR: 0.705, topY: 0.075, botY: 0.920 }, { topL: 0.810, topR: 0.970, botL: 0.810, botR: 0.970, topY: 0.075, botY: 0.920 }] },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_132_vase_1.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.36, relHeight: 0.82 },
      { imageUrl: '/assets/dongho/separated/dh_132_vase_2.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.12, relHeight: 0.82 },
      { imageUrl: '/assets/dongho/separated/dh_132_vase_3.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.12, relHeight: 0.82 },
      { imageUrl: '/assets/dongho/separated/dh_132_vase_4.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.36, relHeight: 0.82 },
    ],
  },
  dh_135: {
    options: { maxDim: 512, cropRect: { x: 0.024, y: 0.036, w: 0.952, h: 0.928 }, maxSubjects: 4, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_135_woman_baskets.png', role: 'creature', action: 'stroll', relCenterX: -0.68, relHeight: 0.56 },
      { imageUrl: '/assets/dongho/separated/dh_135_chicken_pair.png', role: 'creature', action: 'peck_flock', relCenterX: -0.05, relHeight: 0.30 },
      { imageUrl: '/assets/dongho/separated/dh_135_boy_yellow.png', role: 'creature', action: 'stroll', relCenterX: 0.65, relHeight: 0.54 },
      { imageUrl: '/assets/dongho/separated/dh_135_paddy_farmers.png', role: 'creature', action: 'work_farm', relCenterX: -0.32, relHeight: 0.56 },
      { imageUrl: '/assets/dongho/separated/dh_135_buffalo_farmer.png', role: 'creature', action: 'work_farm', relCenterX: 0.32, relHeight: 0.48 },
    ],
  },
  dh_136: {
    options: { maxDim: 512, cropRect: { x: 0.044, y: 0.106, w: 0.912, h: 0.818 }, eraseRects: [{ x: 0.24, y: 0.12, w: 0.20, h: 0.24 }], maxSubjects: 4, tolerance: 44, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_136_vinh_quy_bai_to.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.78 }],
  },
  dh_140: { options: { maxDim: 640, maxSubjects: 4, tolerance: 40, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true, rectifyScrollPanels: [{ topL: 0.028, topR: 0.184, botL: 0.028, botR: 0.184, topY: 0.050, botY: 0.950 }, { topL: 0.282, topR: 0.438, botL: 0.282, botR: 0.438, topY: 0.050, botY: 0.950 }, { topL: 0.536, topR: 0.692, botL: 0.536, botR: 0.692, topY: 0.050, botY: 0.950 }, { topL: 0.792, topR: 0.952, botL: 0.792, botR: 0.952, topY: 0.050, botY: 0.950 }] },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_140_vase_1.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.36, relHeight: 0.82 },
      { imageUrl: '/assets/dongho/separated/dh_140_vase_2.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.12, relHeight: 0.82 },
      { imageUrl: '/assets/dongho/separated/dh_140_vase_3.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.12, relHeight: 0.82 },
      { imageUrl: '/assets/dongho/separated/dh_140_vase_4.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.36, relHeight: 0.82 },
    ],
  },
  dh_142: {
    options: { maxDim: 512, cropRect: { x: 0.118, y: 0.060, w: 0.798, h: 0.860 }, maxSubjects: 4, tolerance: 30, closeSilhouetteRadius: 6, preserveSmallSubjects: true, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_142_ky_lan.png', role: 'creature', action: 'parade_dance', relCenterX: -0.05, relHeight: 0.54 },
      { imageUrl: '/assets/dongho/separated/dh_142_doi_trong.png', role: 'creature', action: 'parade_dance', relCenterX: -0.58, relHeight: 0.44 },
      { imageUrl: '/assets/dongho/separated/dh_142_co_thanh_dao.png', role: 'creature', action: 'parade_dance', relCenterX: 0.34, relHeight: 0.40 },
      { imageUrl: '/assets/dongho/separated/dh_142_nguoi_danh_chieng.png', role: 'creature', action: 'parade_dance', relCenterX: 0.56, relHeight: 0.38 },
      { imageUrl: '/assets/dongho/separated/dh_142_nguoi_cam_co_rong.png', role: 'creature', action: 'parade_dance', relCenterX: 0.80, relHeight: 0.68 },
    ],
  },
  dh_145: {
    options: { maxDim: 512, cropRect: { x: 0.075, y: 0.065, w: 0.850, h: 0.870 }, maxSubjects: 1, tolerance: 40, clearCyanSkyBg: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_145_ho_vang.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.60 },
      { imageUrl: '/assets/dongho/separated/dh_145_ho_xanh.png', role: 'creature', action: 'trot_herd', relCenterX: -0.58, relHeight: 0.48 },
      { imageUrl: '/assets/dongho/separated/dh_145_ho_do.png', role: 'creature', action: 'trot_herd', relCenterX: 0.58, relHeight: 0.48 },
      { imageUrl: '/assets/dongho/separated/dh_145_ho_den.png', role: 'creature', action: 'stroll', relCenterX: -0.34, relHeight: 0.48 },
      { imageUrl: '/assets/dongho/separated/dh_145_ho_trang.png', role: 'creature', action: 'stroll', relCenterX: 0.34, relHeight: 0.48 },
    ],
  },
  dh_146: { options: { maxDim: 640, skipFrameDetection: true, cropRect: { x: 0.015, y: 0.020, w: 0.970, h: 0.960 }, eraseRects: [{ x: 0.31, y: 0.02, w: 0.39, h: 0.18 }], maxSubjects: 1, tolerance: 42, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 6, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_146_cay_lua.png', role: 'creature', action: 'work_farm', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_147: {
    options: { maxDim: 640, maxSubjects: 4, tolerance: 42, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true, rectifyScrollPanels: [{ topL: 0.042, topR: 0.255, botL: 0.042, botR: 0.255, topY: 0.095, botY: 0.925 }, { topL: 0.268, topR: 0.485, botL: 0.268, botR: 0.485, topY: 0.095, botY: 0.925 }, { topL: 0.502, topR: 0.722, botL: 0.502, botR: 0.722, topY: 0.095, botY: 0.925 }, { topL: 0.738, topR: 0.958, botL: 0.738, botR: 0.958, topY: 0.095, botY: 0.925 }] },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_147_panel_plum_cranes.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.72, relHeight: 0.92 },
      { imageUrl: '/assets/dongho/separated/dh_147_panel_peony_phoenix.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.24, relHeight: 0.92 },
      { imageUrl: '/assets/dongho/separated/dh_147_panel_camellia_pheasants.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.24, relHeight: 0.92 },
      { imageUrl: '/assets/dongho/separated/dh_147_panel_pine_peacocks.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.72, relHeight: 0.92 },
    ],
  },
  dh_148: {
    options: { maxDim: 512, cropRect: { x: 0.032, y: 0.044, w: 0.936, h: 0.910 }, maxSubjects: 4, tolerance: 36, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_148_choi_ga_le_hoi.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.74 }],
  },
  dh_149: {
    options: { maxDim: 512, cropRect: { x: 0.045, y: 0.040, w: 0.875, h: 0.915 }, maxSubjects: 2, tolerance: 34, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_149_wife_scissors.png', role: 'creature', action: 'play_duel', relCenterX: 0.44, relHeight: 0.56 },
      { imageUrl: '/assets/dongho/separated/dh_149_husband_rival.png', role: 'creature', action: 'play_duel', relCenterX: -0.26, relHeight: 0.58 },
      { imageUrl: '/assets/dongho/separated/dh_149_child.png', role: 'creature', action: 'stroll', relCenterX: 0.06, relHeight: 0.26 },
      { imageUrl: '/assets/dongho/separated/dh_149_pine_tree.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.58, relHeight: 0.62, altitudeOffset: 1.4 },
      { imageUrl: '/assets/dongho/separated/dh_149_corner_plant.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.68, relHeight: 0.24 },
    ],
  },
  dh_150: {
    options: { maxDim: 640, cropRect: { x: 0.012, y: 0.016, w: 0.976, h: 0.968 }, eraseRects: [{ x: 0.0, y: 0.0, w: 0.44, h: 0.10 }, { x: 0.54, y: 0.26, w: 0.12, h: 0.18 }], maxSubjects: 1, tolerance: 38, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_150_tribute_mice.png', role: 'creature', action: 'parade_dance', relCenterX: -0.42, relHeight: 0.36 },
      { imageUrl: '/assets/dongho/separated/dh_150_cat.png', role: 'creature', action: 'play_duel', relCenterX: 0.48, relHeight: 0.44 },
      { imageUrl: '/assets/dongho/separated/dh_150_palanquin.png', role: 'creature', action: 'parade_dance', relCenterX: -0.52, relHeight: 0.48 },
      { imageUrl: '/assets/dongho/separated/dh_150_escort_mice.png', role: 'creature', action: 'parade_dance', relCenterX: 0.05, relHeight: 0.38 },
      { imageUrl: '/assets/dongho/separated/dh_150_groom_horse.png', role: 'creature', action: 'trot_herd', relCenterX: 0.62, relHeight: 0.40 },
    ],
  },
  dh_153: {
    options: { maxDim: 768, cropRect: { x: 0.038, y: 0.060, w: 0.924, h: 0.872 }, eraseRects: [{ x: 0.0, y: 0.0, w: 1.0, h: 0.24 }], maxSubjects: 2, tolerance: 42, allowWovenPaperBg: true, clearFlatPaperSlabs: true, clearInteriorWhite: 'voids', clearTrappedPockets: true, closeSilhouetteRadius: 3, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_153_teacher.png', role: 'creature', action: 'work_farm', relCenterX: -0.78, relHeight: 0.82 },
      { imageUrl: '/assets/dongho/separated/dh_153_reader.png', role: 'creature', action: 'parade_dance', relCenterX: -0.14, relHeight: 0.56 },
      { imageUrl: '/assets/dongho/separated/dh_153_students.png', role: 'creature', action: 'trot_herd', relCenterX: 0.62, relHeight: 0.80 },
    ],
  },
  dh_154: {
    options: { maxDim: 640, cropRect: { x: 0.038, y: 0.060, w: 0.924, h: 0.872 }, eraseRects: [{ x: 0.0, y: 0.0, w: 1.0, h: 0.20 }], maxSubjects: 1, tolerance: 34, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_154_thay_do_coc.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.55, relHeight: 0.72 },
      { imageUrl: '/assets/dongho/separated/dh_154_ban_tra_va_coc_hau.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.08, relHeight: 0.58 },
      { imageUrl: '/assets/dongho/separated/dh_154_coc_tro_tren_phan.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.58, relHeight: 0.44 },
      { imageUrl: '/assets/dongho/separated/dh_154_coc_dung_viet_thu.png', role: 'creature', action: 'work_farm', relCenterX: -0.22, relHeight: 0.48 },
      { imageUrl: '/assets/dongho/separated/dh_154_dam_coc_nghich_ngom.png', role: 'creature', action: 'play_duel', relCenterX: -0.78, relHeight: 0.46 },
    ],
  },
  dh_157: { options: { maxDim: 512, maxSubjects: 2, tolerance: 38, preserveSmallSubjects: true, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_157_trau_cay.png', role: 'creature', action: 'work_farm', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_158: { options: { maxDim: 512, maxSubjects: 2, tolerance: 38, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_158_huou_sao.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_159: { options: { maxDim: 512, maxSubjects: 2, tolerance: 38, preserveSmallSubjects: true, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_159_ga_choi.png', role: 'creature', action: 'play_duel', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_160: { options: { maxDim: 512, maxSubjects: 1, tolerance: 38, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_160_banyan_tree.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.25, relHeight: 0.88 },
      { imageUrl: '/assets/dongho/separated/dh_160_river_bush.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.52, relHeight: 0.52 },
      { imageUrl: '/assets/dongho/separated/dh_160_butterfly.png', role: 'creature', action: 'fly_glide', relCenterX: 0.25, relHeight: 0.24, altitudeOffset: 1.8 },
    ],
  },
  dh_161: {
    options: { maxDim: 512, maxSubjects: 1, tolerance: 38, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_161_co_trang.png', role: 'creature', action: 'fly_glide', relCenterX: -0.25, relHeight: 0.22, altitudeOffset: 2.2 },
      { imageUrl: '/assets/dongho/separated/dh_161_cay_co_thu.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.55, relHeight: 0.78 },
      { imageUrl: '/assets/dongho/separated/dh_161_khuc_go_troi.png', role: 'scenery', action: 'float_water', relCenterX: 0.15, relHeight: 0.24 },
      { imageUrl: '/assets/dongho/separated/dh_161_bui_lau.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.62, relHeight: 0.38 },
      { imageUrl: '/assets/dongho/separated/dh_161_cum_nha_lang.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.82, relHeight: 0.26 },
    ],
  },
  dh_162: { options: { maxDim: 512, maxSubjects: 1, tolerance: 38, preserveSmallSubjects: true, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_162_banana_clump.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.18, relHeight: 0.88 },
      { imageUrl: '/assets/dongho/separated/dh_162_swallows.png', role: 'creature', action: 'fly_glide', relCenterX: 0.24, relHeight: 0.44, altitudeOffset: 2.2 },
    ],
  },
  dh_163: { options: { maxDim: 512, maxSubjects: 1, tolerance: 38, preserveSmallSubjects: true, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_163_cay_da_co.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.0, relHeight: 0.88 },
    ],
  },
  dh_164: { options: { maxDim: 512, maxSubjects: 2, tolerance: 38, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_164_chim_cong.png', role: 'creature', action: 'peck_flock', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_165: {
    options: { maxDim: 512, maxSubjects: 2, tolerance: 38, preserveSmallSubjects: true, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_165_pine_tree.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.52, relHeight: 1.05 },
      { imageUrl: '/assets/dongho/separated/dh_165_moss_rock.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.14, relHeight: 0.34 },
      { imageUrl: '/assets/dongho/separated/dh_165_crane.png', role: 'creature', action: 'stroll', relCenterX: 0.18, relHeight: 0.56 },
      { imageUrl: '/assets/dongho/separated/dh_165_cloud_sun.png', role: 'scenery', action: 'float_water', relCenterX: 0.68, relHeight: 0.30, altitudeOffset: 2.3 },
    ],
  },
  dh_166: { options: { maxDim: 512, maxSubjects: 1, tolerance: 34, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_166_meo_trang.png', role: 'creature', action: 'stroll', relCenterX: 0.0, relHeight: 0.80 },
    ],
  },
  dh_167: { options: { maxDim: 512, maxSubjects: 1, tolerance: 38, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_167_trau_ngam_trang.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_168: { options: { maxDim: 512, maxSubjects: 1, tolerance: 38, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_168_rain_hut.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.35, relHeight: 0.82 },
      { imageUrl: '/assets/dongho/separated/dh_168_rice_stalks.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.45, relHeight: 0.56 },
      { imageUrl: '/assets/dongho/separated/dh_168_swallows.png', role: 'creature', action: 'fly_glide', relCenterX: 0.15, relHeight: 0.34, altitudeOffset: 2.2 },
      { imageUrl: '/assets/dongho/separated/dh_168_rain_cloud.png', role: 'scenery', action: 'fly_glide', relCenterX: -0.15, relHeight: 0.32, altitudeOffset: 3.1 },
    ],
  },
  dh_169: {
    options: { maxDim: 512, maxSubjects: 1, tolerance: 38, preserveSmallSubjects: true, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_169_hen_chicks.png', role: 'creature', action: 'peck_flock', relCenterX: -0.52, relHeight: 0.28 },
      { imageUrl: '/assets/dongho/separated/dh_169_thatched_house.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.62 },
      { imageUrl: '/assets/dongho/separated/dh_169_clay_jars.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.42, relHeight: 0.22 },
      { imageUrl: '/assets/dongho/separated/dh_169_bamboo_clump.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.72, relHeight: 0.64 },
      { imageUrl: '/assets/dongho/separated/dh_169_storm_cloud.png', role: 'scenery', action: 'fly_glide', relCenterX: -0.25, relHeight: 0.24, altitudeOffset: 2.4 },
    ],
  },
  dh_170: { options: { maxDim: 512, maxSubjects: 1, tolerance: 38, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_170_bamboo.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.22, relHeight: 0.88 },
      { imageUrl: '/assets/dongho/separated/dh_170_kite.png', role: 'scenery', action: 'fly_glide', relCenterX: 0.24, relHeight: 0.48, altitudeOffset: 3.4 },
    ],
  },
  dh_171: {
    options: { maxDim: 640, maxSubjects: 1, tolerance: 36, preserveSmallSubjects: true, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_171_kite.png', role: 'scenery', action: 'fly_glide', relCenterX: -0.25, relHeight: 0.42, altitudeOffset: 2.2 },
      { imageUrl: '/assets/dongho/separated/dh_171_swallows.png', role: 'creature', action: 'fly_glide', relCenterX: 0.35, relHeight: 0.25, altitudeOffset: 2.0 },
      { imageUrl: '/assets/dongho/separated/dh_171_carp.png', role: 'creature', action: 'swim', relCenterX: 0.28, relHeight: 0.22 },
      { imageUrl: '/assets/dongho/separated/dh_171_bridge.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.12, relHeight: 0.38 },
      { imageUrl: '/assets/dongho/separated/dh_171_bamboo.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.62, relHeight: 0.85 },
    ],
  },
  dh_172: { options: { maxDim: 512, maxSubjects: 1, tolerance: 34, preserveSmallSubjects: true, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_172_thuyen_moc.png', role: 'creature', action: 'row_boat', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_173: {
    options: { maxDim: 512, maxSubjects: 1, tolerance: 38, preserveSmallSubjects: true, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_173_swallows.png', role: 'creature', action: 'fly_glide', relCenterX: -0.35, relHeight: 0.22, altitudeOffset: 2.2 },
      { imageUrl: '/assets/dongho/separated/dh_173_ducks.png', role: 'creature', action: 'swim', relCenterX: 0.35, relHeight: 0.20 },
      { imageUrl: '/assets/dongho/separated/dh_173_flower_boat.png', role: 'scenery', action: 'float_water', relCenterX: -0.05, relHeight: 0.22 },
      { imageUrl: '/assets/dongho/separated/dh_173_blossom_tree.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.68, relHeight: 0.78 },
      { imageUrl: '/assets/dongho/separated/dh_173_shoulder_pole.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.68, relHeight: 0.36 },
    ],
  },
  dh_174: { options: { maxDim: 512, maxSubjects: 3, tolerance: 38, preserveSmallSubjects: true, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_174_herder.png', role: 'creature', action: 'stroll', relCenterX: -0.26, relHeight: 0.78 },
      { imageUrl: '/assets/dongho/separated/dh_174_buffaloes.png', role: 'creature', action: 'trot_herd', relCenterX: 0.16, relHeight: 0.64 },
    ],
  },
  dh_175: {
    options: { maxDim: 512, maxSubjects: 1, tolerance: 38, preserveSmallSubjects: true, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_175_lotus_bloom.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.10, relHeight: 0.62 },
      { imageUrl: '/assets/dongho/separated/dh_175_lotus_bud_pod.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.28, relHeight: 0.40 },
      { imageUrl: '/assets/dongho/separated/dh_175_dragonfly.png', role: 'creature', action: 'fly_glide', relCenterX: -0.35, relHeight: 0.16, altitudeOffset: 1.8 },
      { imageUrl: '/assets/dongho/separated/dh_175_tea_cup_rock.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.62, relHeight: 0.36 },
      { imageUrl: '/assets/dongho/separated/dh_175_bamboo_clump.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.72, relHeight: 0.85 },
    ],
  },
  dh_176: {
    options: { maxDim: 640, maxSubjects: 2, tolerance: 36, preserveSmallSubjects: true, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', protectPolygons: [[{ x: 0.36, y: 0.56 }, { x: 0.86, y: 0.56 }, { x: 0.86, y: 0.98 }, { x: 0.36, y: 0.98 }]], defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_176_rooster.png', role: 'creature', action: 'parade_dance', relCenterX: -0.22, relHeight: 0.52 },
      { imageUrl: '/assets/dongho/separated/dh_176_bamboo_cluster.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.72, relHeight: 0.80 },
      { imageUrl: '/assets/dongho/separated/dh_176_village_well.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.55, relHeight: 0.44 },
      { imageUrl: '/assets/dongho/separated/dh_176_morning_birds.png', role: 'creature', action: 'fly_glide', relCenterX: 0.25, relHeight: 0.18, altitudeOffset: 2.4 },
      { imageUrl: '/assets/dongho/separated/dh_176_brick_pillar.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.18, relHeight: 0.42 },
    ],
  },
  dh_177: { options: { maxDim: 512, maxSubjects: 2, tolerance: 38, preserveSmallSubjects: true, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_177_chim_en_long.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_178: { options: { maxDim: 512, maxSubjects: 1, tolerance: 38, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_178_binh_hoa_buoi.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_179: {
    options: { maxDim: 640, eraseRects: [{ x: 0.0, y: 0.89, w: 0.18, h: 0.11 }], maxSubjects: 4, tolerance: 38, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_179_boy_dong_leaf.png', role: 'creature', action: 'parade_dance', relCenterX: -0.68, relHeight: 0.46 },
      { imageUrl: '/assets/dongho/separated/dh_179_grandmother_mold.png', role: 'creature', action: 'work_farm', relCenterX: -0.32, relHeight: 0.50 },
      { imageUrl: '/assets/dongho/separated/dh_179_boys_carry_pot.png', role: 'creature', action: 'parade_dance', relCenterX: 0.08, relHeight: 0.55 },
      { imageUrl: '/assets/dongho/separated/dh_179_girl_blossom.png', role: 'creature', action: 'stroll', relCenterX: 0.48, relHeight: 0.46 },
      { imageUrl: '/assets/dongho/separated/dh_179_mother_child.png', role: 'creature', action: 'stroll', relCenterX: 0.78, relHeight: 0.56 },
    ],
  },
  dh_180: {
    options: { maxDim: 640, cropRect: { x: 0.115, y: 0.035, w: 0.865, h: 0.930 }, maxSubjects: 2, tolerance: 42, clearCyanSkyBg: true, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_180_pavilion.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.92, relHeight: 0.72 },
      { imageUrl: '/assets/dongho/separated/dh_180_dragon_boat.png', role: 'scenery', action: 'float_water', relCenterX: -0.10, relHeight: 0.62 },
      { imageUrl: '/assets/dongho/separated/dh_180_male_singer.png', role: 'creature', action: 'row_boat', relCenterX: -0.22, relHeight: 0.78 },
      { imageUrl: '/assets/dongho/separated/dh_180_female_singer.png', role: 'creature', action: 'row_boat', relCenterX: 0.18, relHeight: 0.82 },
      { imageUrl: '/assets/dongho/separated/dh_180_lotus_right.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.88, relHeight: 0.54 },
    ],
  },
  dh_183: {
    options: { maxDim: 640, maxSubjects: 4, tolerance: 42, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true, rectifyScrollPanels: [{ topL: 0.044, topR: 0.210, botL: 0.044, botR: 0.210, topY: 0.072, botY: 0.928 }, { topL: 0.282, topR: 0.466, botL: 0.282, botR: 0.466, topY: 0.072, botY: 0.928 }, { topL: 0.542, topR: 0.708, botL: 0.542, botR: 0.708, topY: 0.072, botY: 0.928 }, { topL: 0.782, topR: 0.948, botL: 0.782, botR: 0.948, topY: 0.072, botY: 0.928 }] },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_183_panel_plum_birds.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.72, relHeight: 0.92 },
      { imageUrl: '/assets/dongho/separated/dh_183_panel_bamboo_birds.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.24, relHeight: 0.92 },
      { imageUrl: '/assets/dongho/separated/dh_183_panel_banana_chrysanthemum.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.24, relHeight: 0.92 },
      { imageUrl: '/assets/dongho/separated/dh_183_panel_pine_deer.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.72, relHeight: 0.92 },
    ],
  },
  dh_185: { options: { maxDim: 512, cropRect: { x: 0.055, y: 0.045, w: 0.890, h: 0.910 }, maxSubjects: 4, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_185_coc_nhai.png', role: 'creature', action: 'stroll', relCenterX: 0.0, relHeight: 0.80 },
    ],
  },
  dh_188: { options: { maxDim: 768, maxSubjects: 4, tolerance: 36, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, defringePasses: 2, antiAliasEdge: true, rectifyScrollPanels: [{ topL: 0.030, topR: 0.200, botL: 0.030, botR: 0.200, topY: 0.290, botY: 0.820 }, { topL: 0.275, topR: 0.475, botL: 0.275, botR: 0.475, topY: 0.290, botY: 0.820 }, { topL: 0.550, topR: 0.720, botL: 0.550, botR: 0.720, topY: 0.290, botY: 0.820 }, { topL: 0.790, topR: 0.965, botL: 0.790, botR: 0.965, topY: 0.290, botY: 0.820 }] },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_188_to_nu_4.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_191: {
    options: { maxDim: 512, cropRect: { x: 0.106, y: 0.036, w: 0.788, h: 0.928 }, eraseRects: [{ x: 0.0, y: 0.89, w: 0.18, h: 0.11 }], maxSubjects: 4, tolerance: 42, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_191_ruoc_noi_banh.png', role: 'creature', action: 'parade_dance', relCenterX: -0.52, relHeight: 0.56 },
      { imageUrl: '/assets/dongho/separated/dh_191_ba_goi_banh.png', role: 'creature', action: 'work_farm', relCenterX: -0.08, relHeight: 0.52 },
      { imageUrl: '/assets/dongho/separated/dh_191_be_cam_la_dong.png', role: 'creature', action: 'parade_dance', relCenterX: 0.24, relHeight: 0.48 },
      { imageUrl: '/assets/dongho/separated/dh_191_be_co_sao_vang.png', role: 'creature', action: 'parade_dance', relCenterX: 0.52, relHeight: 0.48 },
      { imageUrl: '/assets/dongho/separated/dh_191_be_gai_canh_hoa.png', role: 'creature', action: 'stroll', relCenterX: 0.78, relHeight: 0.48 },
    ],
  },
  dh_192: {
    options: { maxDim: 512, cropRect: { x: 0.028, y: 0.062, w: 0.944, h: 0.818 }, maxSubjects: 4, tolerance: 34, preserveSmallSubjects: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_192_students_left.png', role: 'creature', action: 'stroll', relCenterX: -0.64, relHeight: 0.78 },
      { imageUrl: '/assets/dongho/separated/dh_192_red_aodai_student.png', role: 'creature', action: 'stroll', relCenterX: -0.18, relHeight: 0.52 },
      { imageUrl: '/assets/dongho/separated/dh_192_coconut_palm.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.06, relHeight: 0.68 },
      { imageUrl: '/assets/dongho/separated/dh_192_western_group_right.png', role: 'creature', action: 'stroll', relCenterX: 0.44, relHeight: 0.62 },
      { imageUrl: '/assets/dongho/separated/dh_192_school_facade.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.76, relHeight: 0.92 },
    ],
  },
  dh_196: { options: { maxDim: 768, cropRect: { x: 0.104, y: 0.135, w: 0.790, h: 0.722 }, eraseRects: [{ x: 0.34, y: 0.0, w: 0.28, h: 0.16 }], maxSubjects: 4, tolerance: 44, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_196_rong_luon_196.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.88 },
    ],
  },
  dh_198: { options: { maxDim: 640, cropRect: { x: 0.125, y: 0.112, w: 0.742, h: 0.722 }, eraseRects: [{ x: 0.58, y: 0.30, w: 0.09, h: 0.14 }], maxSubjects: 4, tolerance: 44, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_198_dam_cuoi_198.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },

  // --- CLEAN TRANSPARENT CUTOUTS (ISOLATED MOTIFS, ANIMALS, FIGURES, PROCESSIONS) ---
  // Keep flying bees in Cóc Kiện Trời intact while cropping thin outer border lines & top-right cloud stub
  // Clean borderless cutouts (no keepFullFrame, no wooden scroll frames)
  dh_006: { options: { maxDim: 512, cropRect: { x: 0.040, y: 0.030, w: 0.920, h: 0.930 }, maxSubjects: 1, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_006_ba_trieu_clean.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.88 },
    ],
  },
  dh_011: {
    options: { maxDim: 512, cropRect: { x: 0.040, y: 0.030, w: 0.920, h: 0.895 }, maxSubjects: 4, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_011_dan_ga.png', role: 'creature', action: 'peck_flock', relCenterX: 0.0, relHeight: 0.72 }],
  },
  dh_012: {
    options: { maxDim: 640, cropRect: { x: 0.030, y: 0.030, w: 0.940, h: 0.940 }, eraseRects: [{ x: 0.34, y: 0.0, w: 0.28, h: 0.16 }], maxSubjects: 4, tolerance: 44, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_012_dragon_parade.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  // Clean borderless wrestlers from verified white-bg separation + upper pair
  dh_008: {
    options: { maxDim: 640, cropRect: { x: 0.04, y: 0.186, w: 0.92, h: 0.626 }, tolerance: 34, maxSubjects: 1, clearInteriorWhite: 'none', clearTrappedPockets: false, preserveSmallSubjects: true, closeSilhouetteRadius: 6, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_008_wrestlers_clean.png', role: 'creature', action: 'play_duel', relCenterX: -0.35, relHeight: 0.78 },
      { imageUrl: '/assets/dongho/separated/dh_008_wrestlers_upper.png', role: 'creature', action: 'play_duel', relCenterX: 0.42, relHeight: 0.72 },
    ],
  },
  dh_016: {
    options: { maxDim: 640, skipFrameDetection: true, eraseRects: [{ x: 0.04, y: 0.03, w: 0.50, h: 0.31 }, { x: 0.54, y: 0.04, w: 0.28, h: 0.22 }], tolerance: 58, extraBgWarmWhite: true, allowWovenPaperBg: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, erodeFringePasses: 1, defringePasses: 3, antiAliasEdge: true, maxSubjects: 1 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_016_rooster.png', role: 'creature', action: 'peck_flock', relCenterX: 0.0, relHeight: 0.94 },
    ],
  },
  dh_020: { options: { maxDim: 640, eraseRects: [{ x: 0.68, y: 0.0, w: 0.32, h: 0.44 }], tolerance: 36, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true, maxSubjects: 1 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_020_hung_dua.png', role: 'creature', action: 'play_duel', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  dh_021: { options: { maxDim: 480, eraseRects: [{ x: 0.0, y: 0.0, w: 0.44, h: 0.36 }], maxSubjects: 1 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_021_muc_dong_dieu.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  // Buffalo & flute boy on aged tan paper: calligraphy erase strictly at x>=0.75 so curved buffalo horn stays 100% intact with zero box halo!
  dh_022: { options: { maxDim: 640, cropRect: { x: 0.055, y: 0.030, w: 0.890, h: 0.940 }, maxSubjects: 1, tolerance: 46, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_022_chan_trau_sao.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_023: {
    options: { maxDim: 480, eraseRects: [{ x: 0.70, y: 0.0, w: 0.30, h: 0.31 }], maxSubjects: 1 },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_023_vinh_hoa.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.85 }],
  },
  // Prevent hollowing buffalo torso & farmer hair
  dh_024: {
    options: { maxDim: 480, tolerance: 32, maxSubjects: 1, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 5 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_024_trau.png', role: 'creature', action: 'stroll', relCenterX: -0.32, relHeight: 0.73 },
      { imageUrl: '/assets/dongho/separated/dh_024_nguoi_ngoi_bua.png', role: 'creature', action: 'work_farm', relCenterX: 0.34, relHeight: 0.75 },
    ],
  },
  dh_025: {
    options: { maxDim: 480, tolerance: 30, maxSubjects: 1, clearInteriorWhite: 'none', preserveSmallSubjects: true, defringePasses: 2, seedBgPoints: [{ x: 0.60, y: 0.82, tol: 28 }, { x: 0.65, y: 0.84, tol: 28 }] },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_025_ca_chep_sen.png', role: 'creature', action: 'swim', relCenterX: 0.0, relHeight: 0.78 }],
  },
  dh_026: { options: { maxDim: 640, eraseRects: [{ x: 0.0, y: 0.0, w: 0.29, h: 0.54 }], tolerance: 38, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true, maxSubjects: 1 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_026_wife_scissors.png', role: 'creature', action: 'play_duel', relCenterX: -0.58, relHeight: 0.78 },
      { imageUrl: '/assets/dongho/separated/dh_026_couple_pillar.png', role: 'creature', action: 'play_duel', relCenterX: 0.05, relHeight: 0.82 },
      { imageUrl: '/assets/dongho/separated/dh_026_running_child.png', role: 'creature', action: 'stroll', relCenterX: 0.64, relHeight: 0.56 },
    ],
  },
  dh_027: {
    options: { maxDim: 640, eraseRects: [{ x: 0.04, y: 0.02, w: 0.155, h: 0.23 }], tolerance: 36, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, defringePasses: 3, antiAliasEdge: true, maxSubjects: 1 },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_027_em_be_om_vit.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.85 }],
  },
  dh_029: {
    options: { maxDim: 480, eraseRects: [{ x: 0.90, y: 0.72, w: 0.10, h: 0.28 }], erodeFringePasses: 1, defringePasses: 3, seedBgPoints: [{ x: 0.88, y: 0.86, tol: 36 }, { x: 0.82, y: 0.92, tol: 36 }], maxSubjects: 1 },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_029_dan_lon_hong.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.65 }],
  },
  // Keep Đại Cát signboard solid white interior
  dh_033: {
    options: { maxDim: 480, cropRect: { x: 0.15, y: 0.03, w: 0.70, h: 0.94 }, tolerance: 32, maxSubjects: 1, clearInteriorWhite: 'none' },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_033_rooster.png', role: 'creature', action: 'peck_flock', relCenterX: 0.0, relHeight: 0.74 },
      { imageUrl: '/assets/dongho/separated/dh_033_dai_cat_plaque.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.58, relHeight: 0.46 },
    ],
  },
  dh_034: { options: { maxDim: 768, cropRect: { x: 0.140, y: 0.014, w: 0.745, h: 0.818 }, eraseRects: [{ x: 0.0, y: 0.0, w: 0.30, h: 0.42 }], maxSubjects: 4, tolerance: 42, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_026_wife_scissors.png', role: 'creature', action: 'play_duel', relCenterX: -0.58, relHeight: 0.78 },
      { imageUrl: '/assets/dongho/separated/dh_026_couple_pillar.png', role: 'creature', action: 'play_duel', relCenterX: 0.05, relHeight: 0.82 },
      { imageUrl: '/assets/dongho/separated/dh_026_running_child.png', role: 'creature', action: 'stroll', relCenterX: 0.64, relHeight: 0.56 },
    ],
  },
  dh_035: { options: { maxDim: 768, cropRect: { x: 0.190, y: 0.018, w: 0.775, h: 0.814 }, eraseRects: [{ x: 0.70, y: 0.0, w: 0.30, h: 0.44 }], maxSubjects: 1, tolerance: 36, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_035_hung_dua_co.png', role: 'creature', action: 'play_duel', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  dh_036: { options: { maxDim: 768, cropRect: { x: 0.268, y: 0.166, w: 0.524, h: 0.668 }, maxSubjects: 1, tolerance: 36, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, protectPolygons: [[{ x: 0.34, y: 0.01 }, { x: 0.76, y: 0.01 }, { x: 0.76, y: 0.24 }, { x: 0.34, y: 0.24 }]], defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_036_ly_ngu.png', role: 'creature', action: 'swim', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  dh_037: {
    options: { maxDim: 640, maxSubjects: 1, tolerance: 36, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_037_baby_duck.png', role: 'creature', action: 'stroll', relCenterX: 0.0, relHeight: 0.85 },
    ],
  },
  // Seal baby white shoulder/arm from eroding & remove top-left haloed calligraphy
  dh_038: {
    options: { maxDim: 640, eraseRects: [{ x: 0.0, y: 0.0, w: 0.31, h: 0.34 }], tolerance: 38, extraBgWhite: true, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, defringePasses: 3, antiAliasEdge: true, seedBgPoints: [{ x: 0.26, y: 0.22, tol: 42, ignoreBarrier: true }, { x: 0.86, y: 0.16, tol: 42, ignoreBarrier: true }, { x: 0.88, y: 0.34, tol: 42, ignoreBarrier: true }, { x: 0.08, y: 0.42, tol: 42, ignoreBarrier: true }] },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_038_boy_duck.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.85 }],
  },
  dh_043: {
    options: { maxDim: 768, cropRect: { x: 0.132, y: 0.048, w: 0.848, h: 0.790 }, maxSubjects: 1, tolerance: 36, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_043_boy_buffalo.png', role: 'creature', action: 'trot_herd', relCenterX: -0.15, relHeight: 0.72 },
      { imageUrl: '/assets/dongho/separated/dh_043_tree.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.45, relHeight: 0.86 },
    ],
  },
  dh_044: {
    options: { maxDim: 480, cropRect: { x: 0.08, y: 0.10, w: 0.84, h: 0.80 }, tolerance: 36, maxSubjects: 1, clearInteriorWhite: 'voids', clearTrappedPockets: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_044_yin_yang_pig.png', role: 'creature', action: 'stroll', relCenterX: -0.18, relHeight: 0.60 },
      { imageUrl: '/assets/dongho/separated/dh_044_taro_plant.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.55, relHeight: 0.65 },
    ],
  },
  dh_041: {
    options: { maxDim: 512, maxSubjects: 1, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_041_peacock.png', role: 'creature', action: 'peck_flock', relCenterX: 0.0, relHeight: 0.96 },
    ],
  },
  dh_045: {
    options: { maxDim: 480, eraseRects: [{ x: 0.64, y: 0.12, w: 0.26, h: 0.22 }], defringePasses: 2, seedBgPoints: [{ x: 0.48, y: 0.82, tol: 28 }], maxSubjects: 1 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_045_tien_loc.png', role: 'creature', action: 'stroll', relCenterX: 0.0, relHeight: 0.96 },
    ],
  },
  dh_046: {
    options: { maxDim: 480, skipFrameDetection: true, eraseRects: [{ x: 0.08, y: 0.12, w: 0.30, h: 0.24 }], defringePasses: 2, maxSubjects: 1 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_046_tien_tai.png', role: 'creature', action: 'stroll', relCenterX: 0.0, relHeight: 0.96 },
    ],
  },
  dh_048: {
    options: { maxDim: 480, cropRect: { x: 0.06, y: 0.03, w: 0.88, h: 0.94 }, eraseRects: [{ x: 0.0, y: 0.68, w: 0.19, h: 0.26 }], tolerance: 34, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 6, defringePasses: 2 },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_048_dinh_tai_tuong_vuong.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.85 }],
  },
  dh_042: { options: { maxDim: 480, cropRect: { x: 0.138, y: 0.168, w: 0.742, h: 0.664 }, tolerance: 38, maxSubjects: 1, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_042_hoi_du.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  dh_050: {
    options: { maxDim: 640, cropRect: { x: 0.176, y: 0.178, w: 0.650, h: 0.646 }, eraseRects: [{ x: 0.80, y: 0.0, w: 0.20, h: 0.98 }], maxSubjects: 1, tolerance: 42, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_050_khi.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.56 },
      { imageUrl: '/assets/dongho/separated/dh_050_canh_mai.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.52, relHeight: 0.48, altitudeOffset: 1.5 },
      { imageUrl: '/assets/dongho/separated/dh_050_nui_da.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.45, relHeight: 0.42 },
      { imageUrl: '/assets/dongho/separated/dh_050_thuyen_buom.png', role: 'scenery', action: 'float_water', relCenterX: 0.78, relHeight: 0.22 },
    ],
  },
  dh_051: {
    options: { maxDim: 640, cropRect: { x: 0.165, y: 0.275, w: 0.675, h: 0.465 }, eraseRects: [{ x: 0.43, y: 0.0, w: 0.15, h: 0.40 }], maxSubjects: 2, tolerance: 36, clearInteriorWhite: 'none', clearTrappedPockets: false, closeSilhouetteRadius: 5, protectPolygons: [[{ x: 0.02, y: 0.64 }, { x: 0.98, y: 0.64 }, { x: 0.98, y: 0.98 }, { x: 0.02, y: 0.98 }]], defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_051_doi_em_be.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.62 }],
  },
  dh_052: { options: { maxDim: 768, cropRect: { x: 0.180, y: 0.156, w: 0.640, h: 0.674 }, eraseRects: [{ x: 0.0, y: 0.0, w: 0.34, h: 0.36 }], maxSubjects: 2, tolerance: 38, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_052_ba_nguyet.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  dh_053: {
    options: { maxDim: 480, cropRect: { x: 0.03, y: 0.03, w: 0.94, h: 0.94 }, protectPolygons: [[{ x: 0.39, y: 0.15 }, { x: 0.60, y: 0.15 }, { x: 0.60, y: 0.34 }, { x: 0.39, y: 0.34 }]], tolerance: 40, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, postSeedBgPoints: [{ x: 0.36, y: 0.16, tol: 38 }, { x: 0.64, y: 0.16, tol: 38 }, { x: 0.36, y: 0.27, tol: 38 }, { x: 0.66, y: 0.24, tol: 42, ignoreBarrier: true }, { x: 0.68, y: 0.28, tol: 42, ignoreBarrier: true }, { x: 0.24, y: 0.36, tol: 38 }, { x: 0.76, y: 0.36, tol: 38 }, { x: 0.26, y: 0.90, tol: 38 }, { x: 0.74, y: 0.90, tol: 38 }] },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_053_than_tai.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.96 },
    ],
  },
  dh_059: {
    options: { maxDim: 640, cropRect: { x: 0.04, y: 0.04, w: 0.92, h: 0.88 }, eraseRects: [{ x: 0.42, y: 0.96, w: 0.20, h: 0.04 }], tolerance: 38, maxSubjects: 1, clearInteriorWhite: 'all', closeSilhouetteRadius: 4, erodeFringePasses: 1, defringePasses: 3, antiAliasEdge: true },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_059_ga_trong_hoa_hong.png', role: 'creature', action: 'peck_flock', relCenterX: 0.0, relHeight: 0.78 }],
  },
  dh_062: { options: { maxDim: 480, cropRect: { x: 0.232, y: 0.344, w: 0.526, h: 0.352 }, tolerance: 34, maxSubjects: 1, clearInteriorWhite: 'none', defringePasses: 2 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_062_dau_vat_co.png', role: 'creature', action: 'play_duel', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_018: {
    options: { maxDim: 512, maxSubjects: 1 },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_018_dan_lon_tim.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.68 }],
  },
  dh_104: {
    options: { maxDim: 512, maxSubjects: 1 },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_104_phuong_hoang.png', role: 'creature', action: 'fly_glide', relCenterX: 0.0, relHeight: 0.85 }],
  },
  dh_141: {
    options: { maxDim: 512, maxSubjects: 1 },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_141_doi_phuong_hoang.png', role: 'creature', action: 'fly_glide', relCenterX: 0.0, relHeight: 0.78 }],
  },
  dh_064: {
    options: { maxDim: 512, maxSubjects: 1 },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_064_linh_dat_ngua.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.85 }],
  },
  dh_072: {
    options: { maxDim: 480, cropRect: { x: 0.05, y: 0.05, w: 0.90, h: 0.82 }, tolerance: 40, maxSubjects: 1, clearInteriorWhite: 'none' },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_072_lon_an_mang.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.65 }],
  },
  dh_073: {
    options: { maxDim: 480, cropRect: { x: 0.08, y: 0.08, w: 0.82, h: 0.69 }, tolerance: 40, maxSubjects: 1, clearInteriorWhite: 'none', defringePasses: 2, seedBgPoints: [{ x: 0.20, y: 0.93, tol: 32, ignoreBarrier: true }, { x: 0.12, y: 0.86, tol: 32, ignoreBarrier: true }] },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_073_em_be_om_rua.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.80 }],
  },
  dh_082: {
    options: { maxDim: 512, maxSubjects: 1 },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_082_pig_herd.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.65 }],
  },
  dh_115: {
    options: { maxDim: 512, maxSubjects: 1 },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_115_hai_ba_trung.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.88 }],
  },
  dh_121: {
    options: { maxDim: 512, maxSubjects: 1 },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_121_lon_am_duong.png', role: 'creature', action: 'stroll', relCenterX: 0.0, relHeight: 0.65 }],
  },
  dh_074: { options: { maxDim: 768, cropRect: { x: 0.180, y: 0.040, w: 0.640, h: 0.920 }, eraseRects: [{ x: 0.0, y: 0.78, w: 0.34, h: 0.22 }], maxSubjects: 1, tolerance: 36, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_074_con_ho.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  dh_075: {
    options: { maxDim: 640, cropRect: { x: 0.218, y: 0.242, w: 0.562, h: 0.514 }, eraseRects: [{ x: 0.43, y: 0.0, w: 0.15, h: 0.40 }], maxSubjects: 2, tolerance: 36, clearInteriorWhite: 'none', clearTrappedPockets: false, closeSilhouetteRadius: 5, protectPolygons: [[{ x: 0.02, y: 0.64 }, { x: 0.98, y: 0.64 }, { x: 0.98, y: 0.98 }, { x: 0.02, y: 0.98 }]], defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_075_doi_em_be_rua.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.62 }],
  },
  dh_077: {
    options: { maxDim: 480, tolerance: 38, maxSubjects: 1, clearInteriorWhite: 'voids', clearTrappedPockets: true, defringePasses: 2, seedBgPoints: [{ x: 0.57, y: 0.56, tol: 30 }, { x: 0.39, y: 0.72, tol: 30 }, { x: 0.78, y: 0.85, tol: 30 }] },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_077_dan_ga_me_con.png', role: 'creature', action: 'peck_flock', relCenterX: 0.0, relHeight: 0.72 }],
  },
  dh_061: { options: { maxDim: 640, cropRect: { x: 0.01, y: 0.02, w: 0.98, h: 0.96 }, eraseRects: [{ x: 0.0, y: 0.0, w: 0.32, h: 0.42 }, { x: 0.80, y: 0.84, w: 0.14, h: 0.16 }], tolerance: 30, maxSubjects: 1, preserveSmallSubjects: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_061_thu_hung_ga.png', role: 'creature', action: 'peck_flock', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_078: {
    options: { maxDim: 480, cropRect: { x: 0.03, y: 0.05, w: 0.94, h: 0.88 }, tolerance: 34, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 3, defringePasses: 3, antiAliasEdge: true, postSeedBgPoints: [{ x: 0.48, y: 0.88, tol: 34, ignoreBarrier: true }, { x: 0.38, y: 0.90, tol: 34, ignoreBarrier: true }, { x: 0.58, y: 0.88, tol: 34, ignoreBarrier: true }, { x: 0.64, y: 0.90, tol: 34, ignoreBarrier: true }, { x: 0.54, y: 0.76, tol: 34, ignoreBarrier: true }, { x: 0.20, y: 0.93, tol: 34, ignoreBarrier: true }, { x: 0.82, y: 0.93, tol: 34, ignoreBarrier: true }] },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_078_dan_lon_am_duong.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.65 }],
  },
  dh_081: {
    options: { maxDim: 640, eraseRects: [{ x: 0.0, y: 0.0, w: 0.56, h: 0.20 }], tolerance: 36, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true, maxSubjects: 1 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_081_flag_bearer.png', role: 'creature', action: 'parade_dance', relCenterX: -0.78, relHeight: 0.72 },
      { imageUrl: '/assets/dongho/separated/dh_081_plaque_bearer.png', role: 'creature', action: 'parade_dance', relCenterX: -0.42, relHeight: 0.68 },
      { imageUrl: '/assets/dongho/separated/dh_081_laureate_horse.png', role: 'creature', action: 'parade_dance', relCenterX: 0.02, relHeight: 0.78 },
      { imageUrl: '/assets/dongho/separated/dh_081_parasol_bearer.png', role: 'creature', action: 'parade_dance', relCenterX: 0.44, relHeight: 0.70 },
      { imageUrl: '/assets/dongho/separated/dh_081_canopy_bearer.png', role: 'creature', action: 'parade_dance', relCenterX: 0.78, relHeight: 0.72 },
    ],
  },
  dh_084: {
    options: { maxDim: 640, cropRect: { x: 0.12, y: 0.17, w: 0.76, h: 0.64 }, tolerance: 34, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_084_keo_co.png', role: 'creature', action: 'play_duel', relCenterX: 0.0, relHeight: 0.72 },
    ],
  },
  dh_085: { options: { maxDim: 480, eraseRects: [{ x: 0.42, y: 0.73, w: 0.16, h: 0.08 }], maxSubjects: 1 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_085_ma_dao.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  // Match passing twin dh_187: vivid orange seeds ignore barrier while protecting white dancer robes
  dh_090: { options: { maxDim: 480, cropRect: { x: 0.08, y: 0.10, w: 0.84, h: 0.80 }, eraseRects: [{ x: 0.36, y: 0.06, w: 0.22, h: 0.44 }], tolerance: 36, maxSubjects: 1, clearInteriorWhite: 'none' },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_090_be_om_coc_bong.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_094: { options: { maxDim: 480, cropRect: { x: 0.10, y: 0.14, w: 0.80, h: 0.76 }, eraseRects: [{ x: 0.0, y: 0.0, w: 0.56, h: 0.17 }], tolerance: 36, maxSubjects: 1, clearInteriorWhite: 'voids', clearTrappedPockets: true, defringePasses: 3, antiAliasEdge: true, seedBgPoints: [{ x: 0.32, y: 0.78, tol: 22 }, { x: 0.68, y: 0.78, tol: 22 }, { x: 0.50, y: 0.76, tol: 22 }] },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_094_xe_dap.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_095: { options: { maxDim: 640, eraseRects: [{ x: 0.0, y: 0.0, w: 0.33, h: 0.45 }, { x: 0.14, y: 0.84, w: 0.32, h: 0.16 }, { x: 0.24, y: 0.88, w: 0.22, h: 0.12 }], clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true, maxSubjects: 1 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_095_luc_van_tien.png', role: 'creature', action: 'stroll', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  dh_097: { options: { maxDim: 640, cropRect: { x: 0.145, y: 0.130, w: 0.710, h: 0.745 }, eraseRects: [{ x: 0.68, y: 0.14, w: 0.26, h: 0.36 }], maxSubjects: 2, tolerance: 38, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_097_o_to.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_100: {
    options: { maxDim: 640, cropRect: { x: 0.03, y: 0.0, w: 0.97, h: 1.0 }, eraseRects: [{ x: 0.56, y: 0.0, w: 0.34, h: 0.22 }], clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true, maxSubjects: 1 },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_100_doi_ga_trong_mai.png', role: 'creature', action: 'peck_flock', relCenterX: 0.0, relHeight: 0.72 }],
  },
  // Circular book medallion: curved polygon removes outer bottom-left publisher stamp cleanly OUTSIDE black oval curve
  dh_101: {
    options: { maxDim: 512, cropRect: { x: 0.03, y: 0.015, w: 0.95, h: 0.965 }, erasePolygons: [[{ x: 0.0, y: 0.50 }, { x: 0.082, y: 0.54 }, { x: 0.115, y: 0.66 }, { x: 0.165, y: 0.77 }, { x: 0.235, y: 0.87 }, { x: 0.325, y: 0.96 }, { x: 0.325, y: 1.0 }, { x: 0.0, y: 1.0 }]], tolerance: 42, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 6, defringePasses: 3, antiAliasEdge: true, seedBgPoints: [{ x: 0.02, y: 0.02, tol: 44 }, { x: 0.98, y: 0.02, tol: 44 }, { x: 0.98, y: 0.96, tol: 44 }] },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_101_farmer_hoe.png', role: 'creature', action: 'work_farm', relCenterX: -0.68, relHeight: 0.62 },
      { imageUrl: '/assets/dongho/separated/dh_101_elephant.png', role: 'creature', action: 'stroll', relCenterX: -0.18, relHeight: 0.72 },
      { imageUrl: '/assets/dongho/separated/dh_101_official.png', role: 'creature', action: 'stroll', relCenterX: 0.25, relHeight: 0.64 },
      { imageUrl: '/assets/dongho/separated/dh_101_attendant_parasol.png', role: 'creature', action: 'stroll', relCenterX: 0.56, relHeight: 0.84 },
      { imageUrl: '/assets/dongho/separated/dh_101_yellow_pavilion.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.82, relHeight: 0.44 },
    ],
  },
  dh_102: { options: { maxDim: 640, cropRect: { x: 0.14, y: 0.06, w: 0.72, h: 0.88 }, eraseRects: [{ x: 0.0, y: 0.0, w: 0.19, h: 0.32 }], tolerance: 46, allowWovenPaperBg: true, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_102_van_su_nhu_y.png', role: 'creature', action: 'play_duel', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_107: {
    options: { maxDim: 512, cropRect: { x: 0.092, y: 0.118, w: 0.816, h: 0.768 }, maxSubjects: 4, tolerance: 38, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_107_dragon.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.54, altitudeOffset: 1.4 },
      { imageUrl: '/assets/dongho/separated/dh_107_banner_bearers.png', role: 'creature', action: 'parade_dance', relCenterX: -0.52, relHeight: 0.68 },
      { imageUrl: '/assets/dongho/separated/dh_107_drum_musicians.png', role: 'creature', action: 'parade_dance', relCenterX: 0.48, relHeight: 0.56 },
    ],
  },
  dh_110: {
    options: { maxDim: 512, cropRect: { x: 0.010, y: 0.010, w: 0.980, h: 0.980 }, maxSubjects: 3, tolerance: 36, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_110_mother_hen.png', role: 'creature', action: 'peck_flock', relCenterX: 0.0, relHeight: 0.76 },
      { imageUrl: '/assets/dongho/separated/dh_110_chick_red_brown_walk.png', role: 'creature', action: 'peck_flock', relCenterX: -0.45, relHeight: 0.30 },
      { imageUrl: '/assets/dongho/separated/dh_110_chick_yellow_leap.png', role: 'creature', action: 'peck_flock', relCenterX: 0.52, relHeight: 0.34 },
      { imageUrl: '/assets/dongho/separated/dh_110_chick_red_fly.png', role: 'creature', action: 'fly_glide', relCenterX: 0.62, relHeight: 0.28, altitudeOffset: 1.4 },
      { imageUrl: '/assets/dongho/separated/dh_110_chick_green.png', role: 'creature', action: 'stroll', relCenterX: -0.72, relHeight: 0.26 },
    ],
  },
  dh_111: { options: { maxDim: 640, cropRect: { x: 0.08, y: 0.06, w: 0.84, h: 0.88 }, eraseRects: [{ x: 0.0, y: 0.0, w: 0.21, h: 0.44 }], tolerance: 46, extraBgWhite: true, maxSubjects: 1, clearInteriorWhite: 'all', closeSilhouetteRadius: 4, erodeFringePasses: 1, defringePasses: 3, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_111_meo_tet.png', role: 'creature', action: 'stroll', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_112: {
    options: { maxDim: 512, cropRect: { x: 0.045, y: 0.055, w: 0.910, h: 0.890 }, maxSubjects: 3, tolerance: 42, extraBgWhite: true, clearFlatPaperSlabs: true, clearInteriorWhite: 'voids', clearTrappedPockets: true, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_112_boy_left.png', role: 'creature', action: 'parade_dance', relCenterX: -0.78, relHeight: 0.92 },
      { imageUrl: '/assets/dongho/separated/dh_112_boy_center.png', role: 'creature', action: 'work_farm', relCenterX: -0.10, relHeight: 0.78 },
      { imageUrl: '/assets/dongho/separated/dh_112_boy_right.png', role: 'creature', action: 'play_duel', relCenterX: 0.72, relHeight: 0.92 },
      { imageUrl: '/assets/dongho/separated/dh_112_fish_basin.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.42, relHeight: 0.42 },
      { imageUrl: '/assets/dongho/separated/dh_112_butterfly_1.png', role: 'creature', action: 'fly_glide', relCenterX: -0.36, relHeight: 0.18, altitudeOffset: 2.1 },
    ],
  },
  dh_113: {
    options: { maxDim: 480, cropRect: { x: 0.04, y: 0.05, w: 0.92, h: 0.90 }, tolerance: 32, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 5 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_113_flag_bearer.png', role: 'creature', action: 'parade_dance', relCenterX: -0.78, relHeight: 0.86 },
      { imageUrl: '/assets/dongho/separated/dh_113_plaque_bearer.png', role: 'creature', action: 'parade_dance', relCenterX: -0.44, relHeight: 0.82 },
      { imageUrl: '/assets/dongho/separated/dh_113_scholar_horse.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.78 },
      { imageUrl: '/assets/dongho/separated/dh_113_fan_bearer.png', role: 'creature', action: 'parade_dance', relCenterX: 0.44, relHeight: 0.84 },
      { imageUrl: '/assets/dongho/separated/dh_113_parasol_bearer.png', role: 'creature', action: 'parade_dance', relCenterX: 0.78, relHeight: 0.86 },
    ],
  },
  dh_114: { options: { maxDim: 640, cropRect: { x: 0.14, y: 0.05, w: 0.72, h: 0.89 }, eraseRects: [{ x: 0.68, y: 0.0, w: 0.32, h: 0.44 }, { x: 0.72, y: 0.42, w: 0.28, h: 0.16 }, { x: 0.88, y: 0.56, w: 0.12, h: 0.44 }], clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true, maxSubjects: 1 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_114_hung_dua_114.png', role: 'creature', action: 'play_duel', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  dh_116: { options: { maxDim: 480, cropRect: { x: 0.06, y: 0.04, w: 0.88, h: 0.92 }, tolerance: 38, maxSubjects: 1, clearInteriorWhite: 'voids', clearTrappedPockets: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_116_ca_chep_sen.png', role: 'creature', action: 'swim', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_117: { options: { maxDim: 640, skipFrameDetection: true, eraseRects: [{ x: 0.0, y: 0.88, w: 0.14, h: 0.12 }, { x: 0.32, y: 0.04, w: 0.34, h: 0.18 }], tolerance: 30, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 6, preserveSmallSubjects: true, defringePasses: 2, antiAliasEdge: true, maxSubjects: 2 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_117_song_ke.png', role: 'creature', action: 'peck_flock', relCenterX: 0.0, relHeight: 0.80 },
    ],
  },
  dh_118: { options: { maxDim: 480, protectPolygons: [[{ x: 0.80, y: 0.16 }, { x: 0.90, y: 0.16 }, { x: 0.90, y: 0.44 }, { x: 0.80, y: 0.44 }], [{ x: 0.37, y: 0.48 }, { x: 0.46, y: 0.48 }, { x: 0.46, y: 0.59 }, { x: 0.37, y: 0.59 }]], tolerance: 40, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 2, erodeFringePasses: 1, defringePasses: 4, antiAliasEdge: true, seedBgPoints: [{ x: 0.14, y: 0.36, tol: 32 }, { x: 0.26, y: 0.32, tol: 32 }, { x: 0.34, y: 0.28, tol: 32 }, { x: 0.44, y: 0.26, tol: 32 }, { x: 0.50, y: 0.36, tol: 32 }, { x: 0.24, y: 0.50, tol: 32 }, { x: 0.40, y: 0.48, tol: 32 }, { x: 0.42, y: 0.60, tol: 32 }, { x: 0.26, y: 0.66, tol: 32 }, { x: 0.38, y: 0.80, tol: 32 }, { x: 0.58, y: 0.82, tol: 32 }, { x: 0.72, y: 0.84, tol: 32 }], postSeedBgPoints: [{ x: 0.36, y: 0.18, tol: 38, ignoreBarrier: true }, { x: 0.28, y: 0.22, tol: 38, ignoreBarrier: true }, { x: 0.42, y: 0.22, tol: 38, ignoreBarrier: true }, { x: 0.18, y: 0.64, tol: 36, ignoreBarrier: true }, { x: 0.30, y: 0.64, tol: 36, ignoreBarrier: true }, { x: 0.56, y: 0.44, tol: 36, ignoreBarrier: true }, { x: 0.50, y: 0.76, tol: 36, ignoreBarrier: true }, { x: 0.64, y: 0.78, tol: 36, ignoreBarrier: true }, { x: 0.72, y: 0.76, tol: 36, ignoreBarrier: true }] },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_118_mua_lan.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.88 },
    ],
  },
  dh_122: { options: { maxDim: 640, cropRect: { x: 0.14, y: 0.08, w: 0.78, h: 0.86 }, eraseRects: [{ x: 0.75, y: 0.0, w: 0.25, h: 0.44 }, { x: 0.42, y: 0.88, w: 0.20, h: 0.12 }], tolerance: 38, maxSubjects: 1, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true, seedBgPoints: [{ x: 0.54, y: 0.50, tol: 36, ignoreBarrier: true }, { x: 0.56, y: 0.54, tol: 36, ignoreBarrier: true }, { x: 0.52, y: 0.46, tol: 36, ignoreBarrier: true }, { x: 0.58, y: 0.56, tol: 36, ignoreBarrier: true }] },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_122_em_be_rua.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.82 },
    ],
  },
  dh_123: {
    options: { maxDim: 640, skipFrameDetection: true, eraseRects: [{ x: 0.14, y: 0.04, w: 0.36, h: 0.32 }], tolerance: 26, preserveSmallSubjects: true, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 6, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_123_boy_buffalo_kite.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.88 },
    ],
  },
  // Tight watermark cleanup strictly over the letters on green piglet + clean cutout of bottom-center paper gap
  dh_127: {
    options: { maxDim: 480, cropRect: { x: 0.03, y: 0.05, w: 0.94, h: 0.90 }, watermarkWhiteRect: { x: 0.54, y: 0.65, w: 0.18, h: 0.10 }, tolerance: 36, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, erodeFringePasses: 1, defringePasses: 3, antiAliasEdge: true },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_127_dan_lon_am_duong.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.68 }],
  },
  dh_128: {
    options: { maxDim: 640, tolerance: 40, extraBgWhite: true, clearFlatPaperSlabs: true, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, erodeFringePasses: 1, defringePasses: 3, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_128_mua_su_tu.png', role: 'creature', action: 'parade_dance', relCenterX: -0.05, relHeight: 0.68 },
      { imageUrl: '/assets/dongho/separated/dh_128_trong_chap_cheng.png', role: 'creature', action: 'parade_dance', relCenterX: -0.62, relHeight: 0.56 },
      { imageUrl: '/assets/dongho/separated/dh_128_be_mua_gay.png', role: 'creature', action: 'parade_dance', relCenterX: -0.34, relHeight: 0.58 },
      { imageUrl: '/assets/dongho/separated/dh_128_gian_den_long.png', role: 'creature', action: 'parade_dance', relCenterX: 0.42, relHeight: 0.68 },
      { imageUrl: '/assets/dongho/separated/dh_128_den_ong_sao.png', role: 'creature', action: 'parade_dance', relCenterX: 0.74, relHeight: 0.70 },
    ],
  },
  // Source dh_131.png corrected 90 CW to upright ("Lưỡng Nghi Sinh Tứ Tượng"); strip top-left Vietnamese text
  dh_131: {
    options: { maxDim: 512, cropRect: { x: 0.08, y: 0.04, w: 0.84, h: 0.92 }, eraseRects: [{ x: 0.0, y: 0.0, w: 0.38, h: 0.24 }], tolerance: 36, maxSubjects: 1, clearInteriorWhite: 'none', clearTrappedPockets: false, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_131_luong_nghi_tu_tuong.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.90 },
    ],
  },
  dh_133: {
    options: { maxDim: 640, skipFrameDetection: true, eraseRects: [{ x: 0.30, y: 0.0, w: 0.36, h: 0.22 }], tolerance: 30, maxSubjects: 2, clearFlatPaperSlabs: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 6, preserveSmallSubjects: true, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_133_doi_ga_choi.png', role: 'creature', action: 'play_duel', relCenterX: 0.0, relHeight: 0.72 }],
  },
  dh_134: {
    options: { maxDim: 480, cropRect: { x: 0.09, y: 0.12, w: 0.82, h: 0.76 }, tolerance: 36, extraBgWhite: true, maxSubjects: 1, clearInteriorWhite: 'voids', clearTrappedPockets: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_134_lon_vang.png', role: 'creature', action: 'stroll', relCenterX: -0.18, relHeight: 0.65 },
      { imageUrl: '/assets/dongho/separated/dh_134_cay_ray.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.56, relHeight: 0.68 },
    ],
  },
  dh_137: { options: { maxDim: 480, cropRect: { x: 0.098, y: 0.152, w: 0.774, h: 0.678 }, skipFrameDetection: true, preserveSmallSubjects: true, eraseRects: [{ x: 0.56, y: 0.0, w: 0.36, h: 0.22 }, { x: 0.16, y: 0.84, w: 0.14, h: 0.16 }, { x: 0.52, y: 0.88, w: 0.14, h: 0.12 }], tolerance: 34, maxSubjects: 1, clearInteriorWhite: 'none', defringePasses: 2 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_137_voi_ho.png', role: 'creature', action: 'play_duel', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_139: {
    options: { maxDim: 640, cropRect: { x: 0.105, y: 0.120, w: 0.850, h: 0.775 }, eraseRects: [{ x: 0.0, y: 0.0, w: 0.36, h: 0.34 }, { x: 0.34, y: 0.0, w: 0.32, h: 0.22 }, { x: 0.62, y: 0.0, w: 0.38, h: 0.26 }], maxSubjects: 1, tolerance: 42, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_139_ong_binh_an.png', role: 'creature', action: 'stroll', relCenterX: 0.0, relHeight: 0.96 },
    ],
  },
  dh_143: {
    options: { maxDim: 480, tolerance: 40, maxSubjects: 1, clearFlatPaperSlabs: true, clearInteriorWhite: 'voids', clearTrappedPockets: true },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_143_dan_ga_mai_me.png', role: 'creature', action: 'peck_flock', relCenterX: 0.0, relHeight: 0.74 }],
  },
  dh_144: {
    options: { maxDim: 480, cropRect: { x: 0.06, y: 0.05, w: 0.88, h: 0.90 }, tolerance: 38, maxSubjects: 1, clearInteriorWhite: 'voids', clearTrappedPockets: true },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_144_ga_trong_hoa_hong.png', role: 'scenery', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.82 }],
  },
  dh_151: { options: { maxDim: 640, cropRect: { x: 0.055, y: 0.030, w: 0.890, h: 0.940 }, eraseRects: [{ x: 0.78, y: 0.0, w: 0.22, h: 0.34 }], maxSubjects: 1, tolerance: 42, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_151_muc_dong_doc_sach.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  dh_152: { options: { maxDim: 480, cropRect: { x: 0.04, y: 0.06, w: 0.92, h: 0.84 }, tolerance: 38, maxSubjects: 2 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_152_ruoc_kieu.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  dh_155: {
    options: { maxDim: 480, cropRect: { x: 0.015, y: 0.015, w: 0.97, h: 0.97 }, protectPolygons: [[{ x: 0.28, y: 0.64 }, { x: 0.50, y: 0.56 }, { x: 0.50, y: 0.86 }, { x: 0.28, y: 0.86 }]], tolerance: 40, maxSubjects: 1, clearInteriorWhite: 'voids', clearTrappedPockets: true, closeSilhouetteRadius: 2, defringePasses: 3, antiAliasEdge: true, postSeedBgPoints: [{ x: 0.72, y: 0.44, tol: 34, ignoreBarrier: true }, { x: 0.70, y: 0.56, tol: 34, ignoreBarrier: true }, { x: 0.71, y: 0.68, tol: 34, ignoreBarrier: true }, { x: 0.85, y: 0.28, tol: 34, ignoreBarrier: true }, { x: 0.89, y: 0.36, tol: 34, ignoreBarrier: true }, { x: 0.94, y: 0.46, tol: 34, ignoreBarrier: true }, { x: 0.92, y: 0.64, tol: 34, ignoreBarrier: true }, { x: 0.58, y: 0.76, tol: 32, ignoreBarrier: true }, { x: 0.61, y: 0.74, tol: 30 }, { x: 0.64, y: 0.72, tol: 32, ignoreBarrier: true }, { x: 0.76, y: 0.94, tol: 34, ignoreBarrier: true }, { x: 0.04, y: 0.34, tol: 32, ignoreBarrier: true }, { x: 0.14, y: 0.86, tol: 32, ignoreBarrier: true }] },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_155_dan_ga_me_con.png', role: 'creature', action: 'peck_flock', relCenterX: 0.0, relHeight: 0.76 }],
  },
  // White horse & parasol on overexposed warm-white paper: tight canopy, tassel, shaft, flag & hind leg protection; anti-aliased edges
  dh_156: {
    options: { maxDim: 640, cropRect: { x: 0.02, y: 0.02, w: 0.96, h: 0.96 }, erasePolygons: [[{ x: 0.0, y: 0.0 }, { x: 0.20, y: 0.0 }, { x: 0.0, y: 0.16 }], [{ x: 0.0, y: 0.46 }, { x: 0.12, y: 0.50 }, { x: 0.13, y: 0.64 }, { x: 0.0, y: 0.66 }], [{ x: 0.945, y: 0.20 }, { x: 1.0, y: 0.20 }, { x: 1.0, y: 0.33 }, { x: 0.955, y: 0.33 }], [{ x: 0.61, y: 0.12 }, { x: 0.72, y: 0.12 }, { x: 0.71, y: 0.19 }, { x: 0.665, y: 0.37 }, { x: 0.60, y: 0.37 }], [{ x: 0.39, y: 0.165 }, { x: 0.468, y: 0.215 }, { x: 0.485, y: 0.335 }, { x: 0.42, y: 0.34 }], [{ x: 0.502, y: 0.18 }, { x: 0.55, y: 0.155 }, { x: 0.55, y: 0.29 }, { x: 0.502, y: 0.29 }]], protectPolygons: [[{ x: 0.21, y: 0.02 }, { x: 0.64, y: 0.02 }, { x: 0.62, y: 0.11 }, { x: 0.54, y: 0.14 }, { x: 0.485, y: 0.18 }, { x: 0.34, y: 0.14 }, { x: 0.21, y: 0.10 }], [{ x: 0.555, y: 0.16 }, { x: 0.592, y: 0.16 }, { x: 0.592, y: 0.25 }, { x: 0.555, y: 0.25 }], [{ x: 0.72, y: 0.21 }, { x: 0.85, y: 0.26 }, { x: 0.81, y: 0.46 }, { x: 0.68, y: 0.42 }], [{ x: 0.76, y: 0.60 }, { x: 0.88, y: 0.60 }, { x: 0.86, y: 0.83 }, { x: 0.76, y: 0.83 }]], tolerance: 36, extraBgWhite: true, extraBgWarmWhite: true, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 3, defringePasses: 5, antiAliasEdge: true, postSeedBgPoints: [{ x: 0.12, y: 0.08, tol: 40, ignoreBarrier: true }, { x: 0.06, y: 0.20, tol: 40, ignoreBarrier: true }, { x: 0.91, y: 0.16, tol: 40, ignoreBarrier: true }, { x: 0.91, y: 0.24, tol: 40, ignoreBarrier: true }, { x: 0.92, y: 0.30, tol: 40, ignoreBarrier: true }, { x: 0.94, y: 0.36, tol: 40, ignoreBarrier: true }, { x: 0.92, y: 0.44, tol: 40, ignoreBarrier: true }, { x: 0.65, y: 0.15, tol: 40, ignoreBarrier: true }, { x: 0.61, y: 0.27, tol: 34, ignoreBarrier: true }, { x: 0.52, y: 0.25, tol: 34, ignoreBarrier: true }, { x: 0.43, y: 0.25, tol: 34, ignoreBarrier: true }, { x: 0.41, y: 0.30, tol: 32 }, { x: 0.28, y: 0.86, tol: 32 }, { x: 0.53, y: 0.94, tol: 34, ignoreBarrier: true }, { x: 0.70, y: 0.92, tol: 32, ignoreBarrier: true }, { x: 0.69, y: 0.84, tol: 28 }, { x: 0.87, y: 0.82, tol: 32, ignoreBarrier: true }, { x: 0.90, y: 0.80, tol: 38, ignoreBarrier: true }, { x: 0.14, y: 0.86, tol: 32 }, { x: 0.66, y: 0.62, tol: 28 }] },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_156_linh_dat_ngua.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.86 }],
  },
  dh_181: {
    options: { maxDim: 512, cropRect: { x: 0.040, y: 0.040, w: 0.920, h: 0.920 }, maxSubjects: 1, tolerance: 38, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_181_ngua.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.90 },
      { imageUrl: '/assets/dongho/separated/dh_181_canh_dao_trai.png', role: 'scenery', action: 'sway_foliage', relCenterX: -0.68, relHeight: 0.93 },
      { imageUrl: '/assets/dongho/separated/dh_181_canh_dao_phai.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.68, relHeight: 0.70 },
      { imageUrl: '/assets/dongho/separated/dh_181_bui_hoa_giua.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.05, relHeight: 0.30 },
      { imageUrl: '/assets/dongho/separated/dh_181_bui_hoa_phai.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.56, relHeight: 0.26 },
    ],
  },
  // Dark boar on vivid crimson paper: preserve red yin-yang swirl & boar contours
  dh_182: {
    options: { maxDim: 480, cropRect: { x: 0.02, y: 0.03, w: 0.96, h: 0.94 }, tolerance: 32, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 6 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_182_pig.png', role: 'creature', action: 'stroll', relCenterX: -0.18, relHeight: 0.62 },
      { imageUrl: '/assets/dongho/separated/dh_182_taro_leaves.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.56, relHeight: 0.65 },
    ],
  },
  dh_184: {
    options: { maxDim: 480, tolerance: 42, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, erodeFringePasses: 1, defringePasses: 3 },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_184_quang_trung_cuoi_ngua.png', role: 'creature', action: 'trot_herd', relCenterX: 0.0, relHeight: 0.88 }],
  },
  dh_186: { options: { maxDim: 640, cropRect: { x: 0.040, y: 0.040, w: 0.920, h: 0.920 }, eraseRects: [{ x: 0.72, y: 0.0, w: 0.28, h: 0.34 }], maxSubjects: 3, tolerance: 46, allowWovenPaperBg: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 4, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_186_hung_dua_186.png', role: 'creature', action: 'play_duel', relCenterX: 0.0, relHeight: 0.84 },
    ],
  },
  dh_187: { options: { maxDim: 768, cropRect: { x: 0.058, y: 0.010, w: 0.884, h: 0.970 }, maxSubjects: 3, tolerance: 40, clearInteriorWhite: 'none', defringePasses: 2, antiAliasEdge: true, postSeedBgPoints: [{ x: 0.16, y: 0.24, tol: 46, ignoreBarrier: true }, { x: 0.16, y: 0.54, tol: 46, ignoreBarrier: true }, { x: 0.35, y: 0.70, tol: 46, ignoreBarrier: true }, { x: 0.42, y: 0.44, tol: 46, ignoreBarrier: true }, { x: 0.42, y: 0.58, tol: 46, ignoreBarrier: true }, { x: 0.36, y: 0.50, tol: 46, ignoreBarrier: true }, { x: 0.32, y: 0.46, tol: 46, ignoreBarrier: true }, { x: 0.42, y: 0.70, tol: 46, ignoreBarrier: true }, { x: 0.62, y: 0.62, tol: 46, ignoreBarrier: true }] },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_086_mua_rong.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.90 },
    ],
  },
  dh_190: {
    options: { maxDim: 480, cropRect: { x: 0.05, y: 0.11, w: 0.90, h: 0.79 }, eraseRects: [{ x: 0.38, y: 0.0, w: 0.22, h: 0.10 }], tolerance: 36, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 3, defringePasses: 2, seedBgPoints: [{ x: 0.46, y: 0.92, tol: 38 }, { x: 0.58, y: 0.92, tol: 38 }, { x: 0.68, y: 0.92, tol: 38 }, { x: 0.34, y: 0.90, tol: 36 }, { x: 0.20, y: 0.86, tol: 34 }, { x: 0.46, y: 0.06, tol: 32 }, { x: 0.65, y: 0.08, tol: 32 }] },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_190_pig.png', role: 'creature', action: 'stroll', relCenterX: 0.12, relHeight: 0.62 },
      { imageUrl: '/assets/dongho/separated/dh_190_bowl.png', role: 'scenery', action: 'grounded_prop', relCenterX: -0.58, relHeight: 0.24 },
    ],
  },
  dh_193: { options: { maxDim: 480, eraseRects: [{ x: 0.0, y: 0.0, w: 0.88, h: 0.29 }, { x: 0.0, y: 0.28, w: 0.64, h: 0.10 }], maxSubjects: 1 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_193_ga_trong_dung.png', role: 'creature', action: 'peck_flock', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  // Step cleanly inside all 4 black border lines (y:0.278..0.768) and protect full pig head & torso
  dh_194: {
    options: { maxDim: 480, cropRect: { x: 0.184, y: 0.278, w: 0.616, h: 0.490 }, protectPolygons: [[{ x: 0.05, y: 0.16 }, { x: 0.62, y: 0.12 }, { x: 0.72, y: 0.42 }, { x: 0.68, y: 0.82 }, { x: 0.05, y: 0.82 }]], tolerance: 36, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, defringePasses: 2, postSeedBgPoints: [{ x: 0.84, y: 0.12, tol: 30 }, { x: 0.82, y: 0.50, tol: 30 }, { x: 0.92, y: 0.36, tol: 30 }, { x: 0.88, y: 0.72, tol: 30 }, { x: 0.76, y: 0.76, tol: 30 }, { x: 0.94, y: 0.90, tol: 30 }] },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_194_pig.png', role: 'creature', action: 'stroll', relCenterX: -0.22, relHeight: 0.72 },
      { imageUrl: '/assets/dongho/separated/dh_194_taro_plant.png', role: 'scenery', action: 'sway_foliage', relCenterX: 0.52, relHeight: 0.76 },
    ],
  },
  dh_195: {
    options: { maxDim: 480, cropRect: { x: 0.06, y: 0.04, w: 0.82, h: 0.92 }, eraseRects: [{ x: 0.64, y: 0.0, w: 0.36, h: 0.38 }, { x: 0.72, y: 0.36, w: 0.28, h: 0.04 }], tolerance: 36, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 3, erodeFringePasses: 1, defringePasses: 3, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_195_em_be_om_ga_vinh_hoa.png', role: 'creature', action: 'grounded_prop', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  dh_197: {
    options: { maxDim: 640, cropRect: { x: 0.06, y: 0.04, w: 0.88, h: 0.92 }, eraseRects: [{ x: 0.0, y: 0.0, w: 0.12, h: 0.12 }], protectPolygons: [[{ x: 0.50, y: 0.12 }, { x: 0.61, y: 0.09 }, { x: 0.68, y: 0.13 }, { x: 0.68, y: 0.25 }, { x: 0.50, y: 0.25 }]], tolerance: 42, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 6, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [{ imageUrl: '/assets/dongho/separated/dh_197_em_be_om_ca.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.92 }],
  },
  dh_199: { options: { maxDim: 640, cropRect: { x: 0.114, y: 0.145, w: 0.772, h: 0.715 }, eraseRects: [{ x: 0.0, y: 0.08, w: 0.095, h: 0.28 }, { x: 0.80, y: 0.0, w: 0.16, h: 0.14 }], tolerance: 48, allowWovenPaperBg: true, clearInteriorWhite: 'none', closeSilhouetteRadius: 5, defringePasses: 2, antiAliasEdge: true, maxSubjects: 1 },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_199_hoi_du.png', role: 'creature', action: 'parade_dance', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
  dh_200: { options: { maxDim: 640, cropRect: { x: 0.14, y: 0.05, w: 0.72, h: 0.90 }, eraseRects: [{ x: 0.0, y: 0.0, w: 0.26, h: 0.28 }], tolerance: 38, clearFlatPaperSlabs: true, maxSubjects: 1, clearInteriorWhite: 'none', closeSilhouetteRadius: 6, preserveSmallSubjects: true, defringePasses: 2, antiAliasEdge: true },
    separatedAssets: [
      { imageUrl: '/assets/dongho/separated/dh_200_ly_ngu_dung.png', role: 'creature', action: 'swim', relCenterX: 0.0, relHeight: 0.86 },
    ],
  },
};

/**
 * Shared unit geometries for all 200 cut-out multi-character painting actors.
 */
let _sharedCardGeo: THREE.PlaneGeometry | null = null;
let _sharedShadowGeo: THREE.PlaneGeometry | null = null;
let _sharedHitGeo: THREE.PlaneGeometry | null = null;
let _sharedHitMat: THREE.MeshBasicMaterial | null = null;
let _sharedPlaceholderTex: THREE.CanvasTexture | null = null;

function getSharedCardGeometry(): THREE.PlaneGeometry {
  if (!_sharedCardGeo) {
    _sharedCardGeo = new THREE.PlaneGeometry(1, 1, 6, 4);
    _sharedCardGeo.translate(0, 0.5, 0);
  }
  return _sharedCardGeo;
}

function getSharedShadowGeometry(): THREE.PlaneGeometry {
  if (!_sharedShadowGeo) {
    _sharedShadowGeo = new THREE.PlaneGeometry(1, 1);
    _sharedShadowGeo.rotateX(-Math.PI / 2);
  }
  return _sharedShadowGeo;
}

function getSharedHitGeometry(): THREE.PlaneGeometry {
  if (!_sharedHitGeo) {
    _sharedHitGeo = new THREE.PlaneGeometry(1, 1);
    _sharedHitGeo.translate(0, 0.5, 0);
  }
  return _sharedHitGeo;
}

function getSharedHitMaterial(): THREE.MeshBasicMaterial {
  if (!_sharedHitMat) {
    _sharedHitMat = new THREE.MeshBasicMaterial({
      visible: false,
      side: THREE.DoubleSide,
    });
  }
  return _sharedHitMat;
}

function getSharedPlaceholderTexture(): THREE.CanvasTexture {
  if (!_sharedPlaceholderTex) {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 4;
    _sharedPlaceholderTex = new THREE.CanvasTexture(c);
    _sharedPlaceholderTex.colorSpace = THREE.SRGBColorSpace;
  }
  return _sharedPlaceholderTex;
}

/**
 * Authentic Dong Ho Multi-Subject Cutout Asset Registry
 * -----------------------------------------------------
 * Streams all 200 Dong Ho woodblock paintings, strips borders/sticks/paper
 * automatically, splits separated subjects into individual transparent character
 * textures (`ExtractedSubjectAsset[]`), and delivers them to each 3D actor so
 * separated figures walk & interact together in the same artwork!
 */
export class AssetRegistry {
  private static subjectAssets = new Map<string, ExtractedSubjectAsset[]>();
  private static sourceKinds = new Map<string, TextureSourceKind>();
  private static bindings = new Map<string, Set<ActorBinding>>();
  private static listeners = new Set<() => void>();
  private static loadedKeys = new Set<string>();
  private static queuedKeys = new Set<string>();
  private static loadQueue: PendingLoadItem[] = [];
  private static isDraining = false;
  private static drainTimerId = 0;
  private static maxAnisotropy = 4;
  private static hydratedUserDb = false;
  private static userOverrides = new Map<string, string>();

  public static subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private static notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  public static getSourceKind(motifKey: string): TextureSourceKind {
    return this.sourceKinds.get(motifKey) ?? 'painting_cutout';
  }

  public static getLoadedCount(): number {
    return this.loadedKeys.size;
  }

  /**
   * Resolves the exact source URL and AutoCutoutOptions used by the 3D engine
   * for any artwork ID (including 1:1 curated sheets and user overrides).
   */
  public static resolveArtworkSource(motifKey: string): {
    sourceUrl: string;
    originalUrl: string;
    options: AutoCutoutOptions;
    isCuratedSheet: boolean;
    isUserOverride: boolean;
  } | null {
    const entry = ARTWORKS_BY_ID[motifKey];
    if (!entry) return null;
    const userUrl = this.userOverrides.get(motifKey);
    const override = CURATED_1TO1_OVERRIDES[motifKey];
    return {
      sourceUrl: userUrl ?? override?.imageUrl ?? entry.imageUrl,
      originalUrl: override?.imageUrl ?? entry.imageUrl,
      options: override ? override.options : { maxDim: 448, maxSubjects: 6 },
      isCuratedSheet: Boolean(override?.imageUrl),
      isUserOverride: Boolean(userUrl),
    };
  }

  /**
   * Executes the LIVE production cutout pipeline on an artwork and returns real
   * rendered PNG data URLs + pixel transparency metrics for 1-click visual QC proof.
   */
  public static async runLiveCutoutProof(
    motifKey: string,
    previewMaxDim = 340,
  ): Promise<{
    originalUrl: string;
    cutoutDataUrl: string;
    subjectDataUrls: string[];
    subjectCount: number;
    opaquePercent: number;
    qcPassed: boolean;
    isCuratedSheet: boolean;
    isUserOverride: boolean;
    width: number;
    height: number;
  } | null> {
    const resolved = this.resolveArtworkSource(motifKey);
    if (!resolved) return null;

    if (resolved.isUserOverride) {
      const img = await loadHtmlImage(resolved.sourceUrl);
      return {
        originalUrl: resolved.originalUrl,
        cutoutDataUrl: resolved.sourceUrl,
        subjectDataUrls: [resolved.sourceUrl],
        subjectCount: 1,
        opaquePercent: 100,
        qcPassed: true,
        isCuratedSheet: false,
        isUserOverride: true,
        width: img.naturalWidth || 256,
        height: img.naturalHeight || 256,
      };
    }

    const img = await loadHtmlImage(resolved.sourceUrl);
    const opts: AutoCutoutOptions = {
      ...resolved.options,
      maxDim: Math.min(resolved.options.maxDim ?? 448, previewMaxDim),
    };
    const result = extractAutoDongHoCutout(img, opts);

    // Measure actual non-transparent pixel ratio directly on the produced cutout canvas
    const c = result.canvas;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    let opaquePx = 0;
    const totalPx = Math.max(1, c.width * c.height);
    if (ctx) {
      const bytes = ctx.getImageData(0, 0, c.width, c.height).data;
      for (let i = 3; i < bytes.length; i += 4) {
        if (bytes[i] > 60) opaquePx++;
      }
    }

    return {
      originalUrl: resolved.originalUrl,
      cutoutDataUrl: c.toDataURL('image/png'),
      subjectDataUrls: result.subjects.map((s) => s.canvas.toDataURL('image/png')),
      subjectCount: result.subjects.length,
      opaquePercent: Math.round((opaquePx / totalPx) * 100),
      qcPassed: result.qcPassed,
      isCuratedSheet: resolved.isCuratedSheet,
      isUserOverride: false,
      width: c.width,
      height: c.height,
    };
  }

  public static registerActorBinding(
    motifKey: string,
    onSubjectsReady: (assets: ExtractedSubjectAsset[]) => void,
  ): ActorBinding {
    const binding: ActorBinding = { onSubjectsReady };
    let set = this.bindings.get(motifKey);
    if (!set) {
      set = new Set();
      this.bindings.set(motifKey, set);
    }
    set.add(binding);

    const existing = this.subjectAssets.get(motifKey);
    if (existing && existing.length > 0) {
      onSubjectsReady(existing);
    }
    return binding;
  }

  public static unregisterActorBinding(motifKey: string, binding: ActorBinding): void {
    const set = this.bindings.get(motifKey);
    if (set) {
      set.delete(binding);
      if (set.size === 0) this.bindings.delete(motifKey);
    }
  }

  private static applyAssetsToBindings(
    motifKey: string,
    assets: ExtractedSubjectAsset[],
    kind: TextureSourceKind,
  ): void {
    const prev = this.subjectAssets.get(motifKey);
    if (prev && prev !== assets) {
      for (const a of prev) {
        if (a.texture !== _sharedPlaceholderTex) a.texture.dispose();
      }
    }
    this.subjectAssets.set(motifKey, assets);
    this.sourceKinds.set(motifKey, kind);
    this.loadedKeys.add(motifKey);

    const listeners = this.bindings.get(motifKey);
    if (listeners) {
      listeners.forEach((b) => b.onSubjectsReady(assets));
    }
  }

  public static requestArtworkCutout(
    motifKey: string,
    imageUrl: string,
    priority: number,
    maxAnisotropy = 4,
  ): void {
    const mobile = isMobileOrTabletDevice();
    this.maxAnisotropy = Math.min(maxAnisotropy, mobile ? 4 : 8);
    this.ensureUserDbHydrated();

    if (this.subjectAssets.has(motifKey)) return;

    if (!this.sourceKinds.has(motifKey)) {
      this.sourceKinds.set(motifKey, 'painting_cutout');
    }

    if (!this.queuedKeys.has(motifKey)) {
      this.queuedKeys.add(motifKey);
      this.loadQueue.push({ motifKey, imageUrl, priority });
      this.scheduleDrain();
    }
  }

  public static prioritizeZone(zoneId: number): void {
    let changed = false;
    for (const item of this.loadQueue) {
      const entry = ARTWORKS_BY_ID[item.motifKey];
      if (entry && entry.zone === zoneId && item.priority > 0) {
        item.priority = 0;
        changed = true;
      }
    }
    if (changed) {
      this.loadQueue.sort((a, b) => a.priority - b.priority);
    }
  }

  private static scheduleDrain(): void {
    if (this.isDraining) return;
    this.isDraining = true;
    this.drainTimerId = window.setTimeout(() => this.drainBatch(), 16);
  }

  private static createCanvasTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    return tex;
  }

  private static drainBatch(): void {
    if (this.loadQueue.length === 0) {
      this.isDraining = false;
      return;
    }

    this.loadQueue.sort((a, b) => a.priority - b.priority);
    // Process 1 artwork per slice to avoid multi-BFS main-thread spikes on startup
    const batch = this.loadQueue.splice(0, 1);

    let remaining = batch.length;
    const mobile = isMobileOrTabletDevice();
    const onOneDone = () => {
      remaining--;
      if (remaining <= 0) {
        if (this.loadQueue.length > 0) {
          this.drainTimerId = window.setTimeout(() => this.drainBatch(), mobile ? 160 : 28);
        } else {
          this.isDraining = false;
          this.notify();
        }
      }
    };

    for (const item of batch) {
      if (this.userOverrides.has(item.motifKey)) {
        onOneDone();
        continue;
      }

      const override = CURATED_1TO1_OVERRIDES[item.motifKey];
      if (override?.separatedAssets && override.separatedAssets.length > 0) {
        void Promise.all(
          override.separatedAssets.map(async (spec) => {
            const sepImg = await loadHtmlImage(spec.imageUrl);
            const tex = new THREE.Texture(sepImg);
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.generateMipmaps = true;
            tex.anisotropy = this.maxAnisotropy;
            tex.needsUpdate = true;
            const aspect = (sepImg.naturalWidth || 1) / Math.max(1, sepImg.naturalHeight || 1);
            return {
              texture: tex,
              aspect,
              relCenterX: spec.relCenterX,
              relHeight: spec.relHeight,
              role: spec.role,
              choreographyMode: spec.action,
              altitudeOffset: spec.altitudeOffset,
              exactScale: true,
            } as ExtractedSubjectAsset;
          }),
        )
          .then((assets) => {
            if (!this.userOverrides.has(item.motifKey)) {
              this.applyAssetsToBindings(item.motifKey, assets, 'painting_cutout');
            }
            onOneDone();
          })
          .catch(() => {
            onOneDone();
          });
        continue;
      }

      const sourceUrl = override?.imageUrl ?? item.imageUrl;

      void loadHtmlImage(sourceUrl)
        .then((img) => {
          if (this.userOverrides.has(item.motifKey)) {
            onOneDone();
            return;
          }

          let assets: ExtractedSubjectAsset[];
          if (override?.manifestGroups && override.manifestGroups.length > 0) {
            assets = override.manifestGroups.map((g) => {
              const rawMaxDim = g.options?.maxDim ?? 448;
              const cut = extractAutoDongHoCutout(img, {
                ...g.options,
                maxDim: mobile ? Math.min(rawMaxDim, 256) : rawMaxDim,
                cropRect: g.bbox,
                maxSubjects: 1,
                skipFrameDetection: true,
              });
              const relCenterX = (g.bbox.x + g.bbox.w * 0.5 - 0.5) * 2.0;
              const relCenterY = 0.5 - (g.bbox.y + g.bbox.h * 0.5);
              return {
                texture: this.createCanvasTexture(cut.canvas),
                aspect: cut.aspect,
                relCenterX,
                relCenterY,
                relHeight: Math.max(0.32, Math.min(1.0, g.bbox.h)),
                role: g.role,
                choreographyMode: g.action,
              };
            });
          } else {
            const baseOpts = override ? override.options : { maxDim: 448, maxSubjects: 6 };
            const cutOpts = mobile
              ? { ...baseOpts, maxDim: Math.min(baseOpts.maxDim ?? 448, 256) }
              : baseOpts;
            const result = extractAutoDongHoCutout(img, cutOpts);

            assets = result.subjects.map((piece) => ({
              texture: this.createCanvasTexture(piece.canvas),
              aspect: piece.aspect,
              relCenterX: piece.relCenterX,
              relHeight: piece.relHeight,
            }));
          }

          this.applyAssetsToBindings(item.motifKey, assets, 'painting_cutout');
          onOneDone();
        })
        .catch(() => {
          onOneDone();
        });
    }
  }

  private static ensureUserDbHydrated(): void {
    if (this.hydratedUserDb) return;
    this.hydratedUserDb = true;
    void loadAllUserCutoutDataUrls().then((stored) => {
      const keys = Object.keys(stored);
      if (keys.length === 0) return;
      for (const motifKey of keys) {
        const dataUrl = stored[motifKey];
        this.userOverrides.set(motifKey, dataUrl);
        void loadHtmlImage(dataUrl)
          .then((img) => {
            const tex = new THREE.Texture(img);
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.anisotropy = this.maxAnisotropy;
            tex.needsUpdate = true;
            const aspect = (img.naturalWidth || 1) / Math.max(1, img.naturalHeight || 1);
            this.applyAssetsToBindings(
              motifKey,
              [{ texture: tex, aspect, relCenterX: 0, relHeight: 1 }],
              'user_original',
            );
            this.notify();
          })
          .catch(() => {});
      }
    });
  }

  public static async applyUserCutout(
    motifKey: string,
    cutoutCanvas: HTMLCanvasElement,
  ): Promise<void> {
    const dataUrl = cutoutCanvas.toDataURL('image/png');
    this.userOverrides.set(motifKey, dataUrl);

    const tex = this.createCanvasTexture(cutoutCanvas);
    const aspect = cutoutCanvas.width / Math.max(1, cutoutCanvas.height);

    this.applyAssetsToBindings(
      motifKey,
      [{ texture: tex, aspect, relCenterX: 0, relHeight: 1 }],
      'user_original',
    );
    await saveUserCutoutDataUrl(motifKey, dataUrl);
    this.notify();
  }

  public static async resetUserCutout(motifKey: string): Promise<void> {
    this.userOverrides.delete(motifKey);
    await deleteUserCutoutDataUrl(motifKey);

    const entry = ARTWORKS_BY_ID[motifKey];
    if (entry) {
      this.queuedKeys.delete(motifKey);
      this.subjectAssets.delete(motifKey);
      this.requestArtworkCutout(motifKey, entry.imageUrl, 0, this.maxAnisotropy);
    }
    this.notify();
  }

  public static disposeAll(): void {
    window.clearTimeout(this.drainTimerId);
    this.isDraining = false;
    this.loadQueue = [];
    this.queuedKeys.clear();
    this.loadedKeys.clear();

    this.subjectAssets.forEach((arr) => {
      for (const a of arr) {
        if (a.texture !== _sharedPlaceholderTex) a.texture.dispose();
      }
    });
    this.subjectAssets.clear();
    this.bindings.clear();

    if (_sharedCardGeo) {
      _sharedCardGeo.dispose();
      _sharedCardGeo = null;
    }
    if (_sharedShadowGeo) {
      _sharedShadowGeo.dispose();
      _sharedShadowGeo = null;
    }
    if (_sharedHitGeo) {
      _sharedHitGeo.dispose();
      _sharedHitGeo = null;
    }
    if (_sharedHitMat) {
      _sharedHitMat.dispose();
      _sharedHitMat = null;
    }
    if (_sharedPlaceholderTex) {
      _sharedPlaceholderTex.dispose();
      _sharedPlaceholderTex = null;
    }
  }
}

export type ChoreographyMode = DongHoActionMode;

export interface PopUpActorConfig {
  motifType: string;
  imageUrl: string;
  artworkIds: string[];
  width: number;
  height: number;
  priority?: number;
  waveAmp?: number;
  waveFreq?: number;
  includeGroundShadow?: boolean;
  maxAnisotropy?: number;
  sharedShadowMat?: THREE.ShaderMaterial;
  choreographyMode?: ChoreographyMode;
  role?: DongHoArtworkRole;
  altitudeOffset?: number;
}

interface SubCharacterNode {
  holder: THREE.Group;
  cardMesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  ownsMaterial: boolean;
  shadowMesh: THREE.Mesh | null;
  homeX: number;
  homeZ: number;
  width: number;
  height: number;
  orbitR: number;
  walkSpeed: number;
  walkPhase: number;
  stepFreq: number;
  stepAmp: number;
  role: DongHoArtworkRole;
  choreographyMode: ChoreographyMode;
  altitudeOffset: number;
}

/**
 * Living Multi-Character Dong Ho Woodblock Actor
 * ----------------------------------------------
 * Renders an artwork's extracted subject(s) as 1 to 6 INDEPENDENT living 3D
 * characters! Separated figures perform authentic Dong Ho folk choreographies
 * (procession parades, playful games/duels facing each other, animal flocks
 * orbiting a leader, buoyant water/sky glides, and friendly companion strolls)
 * and warmly greet the explorer when approached or clicked.
 */
export class WoodblockPopUpActor {
  public readonly group: THREE.Group;
  public readonly hitProxy: THREE.Mesh;
  public readonly artworkIds: string[];
  public readonly motifKey: string;
  public readonly baseHeight: number;
  public readonly choreographyMode: ChoreographyMode;
  public readonly role: DongHoArtworkRole;
  public readonly altitudeOffset: number;
  public basePosition = new THREE.Vector3();
  public baseRotationY = 0;
  public swayPhase = 0;
  public reactTimer = 0;

  private shared: SharedWoodblockUniforms;
  private cfg: PopUpActorConfig;
  private subNodes: SubCharacterNode[] = [];
  private highlightVal = 0;
  private currentScale = 1.0;
  private targetScale = 1.0;
  private binding: ActorBinding;

  constructor(shared: SharedWoodblockUniforms, cfg: PopUpActorConfig) {
    this.shared = shared;
    this.cfg = cfg;
    this.group = new THREE.Group();
    this.group.name = `DongHoArtwork_${cfg.motifType}`;
    this.artworkIds = cfg.artworkIds;
    this.motifKey = cfg.motifType;
    this.baseHeight = cfg.height;
    this.choreographyMode = cfg.choreographyMode ?? 'stroll';
    this.role = cfg.role ?? 'creature';
    this.altitudeOffset = cfg.altitudeOffset ?? 0;

    this.hitProxy = new THREE.Mesh(getSharedHitGeometry(), getSharedHitMaterial());
    this.hitProxy.scale.set(cfg.width, cfg.height, 1);
    this.hitProxy.userData = {
      artworkIds: cfg.artworkIds,
      actor: this,
    };
    this.group.add(this.hitProxy);

    AssetRegistry.requestArtworkCutout(
      cfg.motifType,
      cfg.imageUrl,
      cfg.priority ?? 1,
      cfg.maxAnisotropy ?? 4,
    );

    this.binding = AssetRegistry.registerActorBinding(cfg.motifType, (assets) => {
      this.rebuildSubCharacters(assets);
    });
  }

  private clearSubNodes(): void {
    for (const node of this.subNodes) {
      this.group.remove(node.holder);
      if (node.ownsMaterial) {
        node.material.dispose();
      }
    }
    this.subNodes = [];
  }

  private rebuildSubCharacters(assets: ExtractedSubjectAsset[]): void {
    this.clearSubNodes();
    if (assets.length === 0) return;

    const seed =
      (this.motifKey.charCodeAt(this.motifKey.length - 1) || 1) * 1.37 +
      (this.motifKey.charCodeAt(this.motifKey.length - 2) || 2) * 0.71;

    const isScenery = this.role === 'scenery';
    const count = assets.length;

    // Spacious village stage spacing so separated characters/trees/flowers breathe naturally
    const spreadSpan =
      count === 1
        ? 0
        : isScenery
          ? Math.min(11.0, Math.max(3.6, count * 2.4))
          : Math.min(8.2, Math.max(2.6, count * 1.65));

    let maxSpanX = 2.0;
    let maxSpanH = this.baseHeight;

    for (let i = 0; i < count; i++) {
      const a = assets[i];
      const clampedAspect = THREE.MathUtils.clamp(a.aspect, 0.30, 2.25);

      let h: number;
      if (a.exactScale) {
        h = this.baseHeight * THREE.MathUtils.clamp(a.relHeight, 0.12, 1.45);
      } else if (count === 1) {
        const areaFactor = clampedAspect < 0.75 ? 1.05 : clampedAspect > 1.55 ? 0.88 : 1.0;
        h = this.baseHeight * areaFactor;
      } else {
        const troopScale = isScenery
          ? 0.96
          : count >= 5
            ? 0.68
            : count === 4
              ? 0.74
              : count === 3
                ? 0.8
                : 0.86;
        const relScale = THREE.MathUtils.clamp(a.relHeight, 0.45, 1.0);
        h = this.baseHeight * troopScale * (0.58 + 0.42 * relScale);
      }
      const w = h * clampedAspect;

      const holder = new THREE.Group();
      // ALWAYS 2D double-sided (`doubleSided: true`) so scenery & cutouts read from both front and back!
      const mat = createPopUpShaderMaterial(this.shared, a.texture, {
        waveAmp: this.cfg.waveAmp ?? (isScenery ? 0.032 : 0.022),
        waveFreq: this.cfg.waveFreq ?? (isScenery ? 1.15 : 1.45),
        wavePhase: seed + i * 1.45,
        misregPx: 0.00038,
        doubleSided: true,
      });
      mat.uniforms.uHighlight.value = this.highlightVal;

      const cardMesh = new THREE.Mesh(getSharedCardGeometry(), mat);
      cardMesh.scale.set(w, h, 1);
      holder.add(cardMesh);

      let shadowMesh: THREE.Mesh | null = null;
      if (this.cfg.includeGroundShadow !== false) {
        const shadowMat = this.cfg.sharedShadowMat ?? createWoodblockShadowMaterial(this.shared);
        shadowMesh = new THREE.Mesh(getSharedShadowGeometry(), shadowMat);
        shadowMesh.scale.set(
          w * (isScenery ? 0.88 : 0.78),
          1,
          Math.max(0.8, w * 0.28),
        );
        shadowMesh.position.y = 0.03;
        holder.add(shadowMesh);
      }

      // Compute 3D home position in local stage space
      let homeX = 0;
      let homeZ = 0;
      if (count > 1) {
        const frac = i / (count - 1) - 0.5;
        if (isScenery) {
          homeX = frac * spreadSpan;
          homeZ = Math.sin(i * 1.7 + seed) * 0.9;
        } else if (this.choreographyMode === 'play_duel') {
          homeX = (frac * 0.8 + a.relCenterX * 0.2) * spreadSpan;
          homeZ = i % 2 === 0 ? -0.65 : 0.65;
        } else if (this.choreographyMode === 'peck_flock' && i === 0) {
          homeX = 0;
          homeZ = 0;
        } else {
          homeX = (frac * 0.65 + a.relCenterX * 0.35) * spreadSpan;
          homeZ = Math.sin(i * 2.1 + seed) * 1.85;
        }
      }

      holder.position.set(homeX, this.altitudeOffset, homeZ);
      this.group.add(holder);

      maxSpanX = Math.max(maxSpanX, Math.abs(homeX) * 2 + w);
      maxSpanH = Math.max(maxSpanH, h);

      const nodeRole: DongHoArtworkRole = a.role ?? this.role;
      const nodeMode: ChoreographyMode = a.choreographyMode ?? this.choreographyMode;
      const nodeIsScenery = nodeRole === 'scenery';
      const nodeAlt = a.altitudeOffset ?? this.altitudeOffset;

      holder.position.y = nodeAlt;

      this.subNodes.push({
        holder,
        cardMesh,
        material: mat,
        ownsMaterial: true,
        shadowMesh,
        homeX,
        homeZ,
        width: w,
        height: h,
        orbitR: nodeIsScenery ? 0 : count > 1 ? 1.2 + (i % 3) * 0.45 : 0.55,
        walkSpeed: nodeIsScenery ? 0 : (count > 1 ? 0.52 : 0.32) + ((i * 37) % 10) * 0.022,
        walkPhase: seed + i * ((Math.PI * 2) / Math.max(1, count)),
        stepFreq: count > 1 ? 4.2 + (i % 3) * 0.7 : 2.6,
        stepAmp: nodeIsScenery ? 0 : count > 1 ? 0.14 : 0.06,
        role: nodeRole,
        choreographyMode: nodeMode,
        altitudeOffset: nodeAlt,
      });
    }

    this.hitProxy.scale.set(Math.max(2.2, maxSpanX * 0.9), Math.max(2.2, maxSpanH), 1);
  }

  /**
   * Zero-allocation per-frame Dong Ho folk choreography update.
   * Separated figures parade in line, duel/play games facing each other, orbit
   * a leader in flocks, glide smoothly over water/sky, or stroll together - and
   * warmly hop to greet the viewer when approached or clicked!
   */
  public updateMotion(elapsed: number, delta: number, cameraPos: THREE.Vector3): void {
    let reactBounce = 0;
    let reactTilt = 0;
    if (this.reactTimer > 0) {
      this.reactTimer = Math.max(0, this.reactTimer - delta * 1.45);
      reactBounce = Math.sin(this.reactTimer * Math.PI) * 0.52;
      reactTilt = Math.sin(this.reactTimer * Math.PI * 2) * 0.09 * this.reactTimer;
    }

    const isOverWater = Boolean(this.group.userData?.isOverWater);
    const waterBob = isOverWater ? Math.sin(elapsed * 1.6 + this.swayPhase) * 0.08 : 0;
    this.group.position.y = this.basePosition.y + waterBob;

    if (Math.abs(this.currentScale - this.targetScale) > 0.0005) {
      this.currentScale = THREE.MathUtils.damp(this.currentScale, this.targetScale, 8.5, delta);
      this.group.scale.setScalar(this.currentScale);
    }

    const count = this.subNodes.length;
    if (count === 0) return;

    const mode = this.choreographyMode;

    // 2D double-sided scenery & inanimate objects stay world-anchored and blend gently with breeze/water
    if (this.role === 'scenery') {
      for (let i = 0; i < count; i++) {
        const n = this.subNodes[i];
        const sway =
          mode === 'sway_foliage'
            ? Math.sin(elapsed * 1.3 + n.walkPhase) * 0.042 + Math.sin(elapsed * 2.7 + i) * 0.012
            : mode === 'float_water'
              ? Math.sin(elapsed * 1.1 + n.walkPhase) * 0.028
              : Math.sin(elapsed * 0.65 + n.walkPhase) * 0.01;
        const bob =
          mode === 'float_water'
            ? Math.sin(elapsed * 1.55 + n.walkPhase) * 0.065
            : 0;
        n.holder.position.set(n.homeX, bob + reactBounce * 0.15, n.homeZ);
        n.holder.rotation.y = 0;
        n.cardMesh.rotation.z = sway + reactTilt * 0.35;
        n.cardMesh.scale.x = Math.abs(n.width);
        n.cardMesh.scale.y = Math.abs(n.height);
        if (n.shadowMesh) {
          n.shadowMesh.position.y = 0.03 - bob - reactBounce * 0.15;
        }
      }
      return;
    }

    const camDx = cameraPos.x - this.group.position.x;
    const camDz = cameraPos.z - this.group.position.z;
    const camDistSq = camDx * camDx + camDz * camDz;
    const greetBoost = camDistSq < 196 ? 1.0 - Math.sqrt(camDistSq) / 14.0 : 0.0;

    const billboardYaw = Math.atan2(camDx, camDz);
    const localBillboardYaw = billboardYaw - this.group.rotation.y;
    const cosG = Math.cos(this.group.rotation.y);
    const sinG = Math.sin(this.group.rotation.y);
    const cosB = Math.cos(billboardYaw);
    const sinB = Math.sin(billboardYaw);

    for (let i = 0; i < count; i++) {
      const n = this.subNodes[i];
      const nodeMode = n.choreographyMode;
      if (n.role === 'scenery') {
        const sway =
          nodeMode === 'sway_foliage'
            ? Math.sin(elapsed * 1.3 + n.walkPhase) * 0.042 + Math.sin(elapsed * 2.7 + i) * 0.012
            : nodeMode === 'float_water'
              ? Math.sin(elapsed * 1.1 + n.walkPhase) * 0.028
              : Math.sin(elapsed * 0.65 + n.walkPhase) * 0.01;
        const bob = nodeMode === 'float_water' ? Math.sin(elapsed * 1.55 + n.walkPhase) * 0.065 : 0;
        n.holder.position.set(n.homeX, bob + reactBounce * 0.15, n.homeZ);
        n.holder.rotation.y = 0;
        n.cardMesh.rotation.z = sway + reactTilt * 0.35;
        n.cardMesh.scale.x = Math.abs(n.width);
        n.cardMesh.scale.y = Math.abs(n.height);
        if (n.shadowMesh) n.shadowMesh.position.y = 0.03 - bob - reactBounce * 0.15;
        continue;
      }
      let px = n.homeX;
      let pz = n.homeZ;
      let vxLocal = 0;
      let vzLocal = 0;
      let extraTilt = 0;
      let extraLift = n.altitudeOffset;
      let extraScaleY = 1.0;
      let forcedFaceSign = 0;

      if (nodeMode === 'parade_dance') {
        if (count > 1) {
          const pAng = elapsed * 0.44 + this.swayPhase - i * 0.62;
          const rx = 2.6;
          const rz = 1.45;
          px = Math.cos(pAng) * rx;
          pz = Math.sin(pAng) * rz;
          vxLocal = -Math.sin(pAng) * rx * 0.44;
          vzLocal = Math.cos(pAng) * rz * 0.44;
        }
        extraTilt = Math.sin(elapsed * 2.8 + n.walkPhase) * 0.055;
        extraLift += Math.abs(Math.sin(elapsed * 3.1 + n.walkPhase)) * 0.09;
      } else if (nodeMode === 'play_duel') {
        const sideSign = count > 1 ? (n.homeX <= 0 ? -1 : 1) : 1;
        const beat = Math.sin(elapsed * 2.8 + this.swayPhase + (i % 2) * 0.35);
        px = n.homeX - sideSign * beat * (count > 1 ? 0.5 : 0.25);
        pz = n.homeZ + Math.cos(elapsed * 1.5 + i) * 0.28;
        vxLocal = -sideSign * Math.cos(elapsed * 2.8 + this.swayPhase) * 0.4;
        extraTilt = sideSign * (0.065 + beat * 0.075);
        extraLift += Math.max(0, beat) * 0.16;
        if (count > 1) forcedFaceSign = -sideSign;
      } else if (nodeMode === 'peck_flock') {
        // Birds/chickens/ducks: brisk strut + periodic forward pecking dip
        const leadT = elapsed * 0.46 + this.swayPhase;
        const lx = Math.cos(leadT) * 1.35;
        const lz = Math.sin(leadT * 0.85) * 0.95;
        if (count > 1 && i > 0) {
          const orbT = elapsed * (0.98 + (i % 3) * 0.2) + i * 2.15 + this.swayPhase;
          const orbR = 1.4 + (i % 2) * 0.55;
          px = lx + Math.cos(orbT) * orbR;
          pz = lz + Math.sin(orbT) * (orbR * 0.72);
          vxLocal = -Math.sin(orbT) * orbR;
          vzLocal = Math.cos(orbT) * orbR * 0.72;
        } else {
          px = lx;
          pz = lz;
          vxLocal = -Math.sin(leadT) * 1.35 * 0.46;
          vzLocal = Math.cos(leadT * 0.85) * 0.95 * 0.39;
        }
        const peckWave = Math.max(0, Math.sin(elapsed * 3.8 + n.walkPhase));
        const peckBurst = Math.pow(peckWave, 6);
        extraTilt = peckBurst * 0.19;
        extraScaleY = 1.0 - peckBurst * 0.07;
        extraLift += Math.abs(Math.sin(elapsed * 6.2 + i)) * 0.07 * (1.0 - peckBurst);
      } else if (nodeMode === 'trot_herd') {
        // Quadrupeds (buffaloes, pigs, horses, elephants, deer, tiger, cat): grounded gait + periodic grazing dip
        const t = elapsed * (0.36 + (i % 3) * 0.07) + n.walkPhase;
        const rx = count > 1 ? 1.55 : 0.95;
        const rz = count > 1 ? 0.95 : 0.55;
        px = n.homeX + Math.cos(t) * rx;
        pz = n.homeZ + Math.sin(t) * rz;
        vxLocal = -Math.sin(t) * rx * 0.36;
        vzLocal = Math.cos(t) * rz * 0.36;
        const graze = Math.pow(Math.max(0, Math.sin(elapsed * 0.9 + n.walkPhase)), 8);
        extraTilt = Math.sin(elapsed * 4.4 + n.walkPhase) * 0.045 + graze * 0.13;
        extraScaleY = 1.0 - graze * 0.05;
        extraLift += Math.abs(Math.sin(elapsed * 4.4 + n.walkPhase)) * 0.07;
      } else if (nodeMode === 'work_farm') {
        // Farmers planting, harvesting, bailing water: rhythmic bending/scooping work cycle
        const work = Math.sin(elapsed * 2.1 + n.walkPhase);
        px = n.homeX + Math.sin(elapsed * 0.35 + n.walkPhase) * 0.38;
        pz = n.homeZ + Math.cos(elapsed * 0.25 + n.walkPhase) * 0.22;
        extraTilt = work * 0.11;
        extraScaleY = 1.0 - Math.max(0, work) * 0.09;
        extraLift += Math.max(0, -work) * 0.04;
      } else if (nodeMode === 'swim') {
        // Carp & fish: sinuous figure-eight glide + soft leap arcs
        const sT = elapsed * 0.58 + n.walkPhase;
        px = n.homeX + Math.sin(sT) * 1.65;
        pz = n.homeZ + Math.sin(sT * 2.0) * 0.85;
        vxLocal = Math.cos(sT) * 1.65 * 0.58;
        vzLocal = Math.cos(sT * 2.0) * 1.7 * 0.58;
        const leap = Math.pow(Math.max(0, Math.sin(elapsed * 0.85 + n.walkPhase)), 10);
        extraLift += Math.sin(elapsed * 2.2 + n.walkPhase) * 0.09 + leap * 0.62;
        extraTilt = Math.cos(sT) * 0.08 + leap * 0.22;
      } else if (nodeMode === 'fly_glide') {
        // Birds, cranes, swallows, phoenix, flying dragons, kites: soaring figure-eight + wingbeat bob
        const gT = elapsed * 0.64 + n.walkPhase;
        px = n.homeX + Math.sin(gT) * 2.15;
        pz = n.homeZ + Math.sin(gT * 2.0) * 1.15;
        vxLocal = Math.cos(gT) * 2.15 * 0.64;
        vzLocal = Math.cos(gT * 2.0) * 2.3 * 0.64;
        extraLift += Math.sin(elapsed * 3.8 + n.walkPhase) * 0.24 + 0.25;
        extraTilt = Math.cos(gT) * 0.11;
      } else if (nodeMode === 'row_boat') {
        // Boats gliding across water with rhythmic rowing pitch
        const rT = elapsed * 0.34 + n.walkPhase;
        px = n.homeX + Math.sin(rT) * 1.9;
        pz = n.homeZ + Math.cos(rT * 0.5) * 0.65;
        vxLocal = Math.cos(rT) * 1.9 * 0.34;
        extraLift += Math.sin(elapsed * 1.9 + n.walkPhase) * 0.08;
        extraTilt = Math.sin(elapsed * 2.4 + n.walkPhase) * 0.048;
      } else {
        const t = elapsed * Math.max(0.28, n.walkSpeed) + n.walkPhase;
        const zFreq = count > 1 ? 1.5 : 1.0;
        const r = Math.max(0.45, n.orbitR);
        px = n.homeX + Math.cos(t) * r;
        pz = n.homeZ + Math.sin(t * zFreq) * (r * 0.65);
        vxLocal = -Math.sin(t) * r * Math.max(0.28, n.walkSpeed);
        vzLocal = Math.cos(t * zFreq) * (r * 0.65) * Math.max(0.28, n.walkSpeed) * zFreq;
      }

      const stepBob =
        nodeMode === 'fly_glide' || nodeMode === 'swim' || nodeMode === 'row_boat' || nodeMode === 'work_farm'
          ? 0
          : Math.abs(Math.sin(elapsed * n.stepFreq + n.walkPhase)) * n.stepAmp;
      const greetHop =
        greetBoost > 0.05
          ? Math.abs(Math.sin(elapsed * (5.2 + i * 0.5) + n.walkPhase)) * 0.14 * greetBoost
          : 0;
      const groupReact =
        this.reactTimer > 0
          ? Math.max(0, Math.sin((this.reactTimer - i * 0.075) * Math.PI)) * 0.48
          : reactBounce;
      const liftY = stepBob + extraLift + greetHop + groupReact;

      n.holder.position.set(px, liftY, pz);

      if (n.shadowMesh) {
        n.shadowMesh.position.y = 0.04 - liftY;
        const shadowShrink = Math.max(0.55, 1 - liftY * 0.28);
        n.shadowMesh.scale.set(
          n.width * 0.8 * shadowShrink,
          1,
          Math.max(0.68, n.width * 0.3) * shadowShrink,
        );
      }

      // Smooth Y-axis orientation + natural double-sided horizontal velocity flip
      n.holder.rotation.y = localBillboardYaw;
      n.cardMesh.rotation.z =
        (nodeMode === 'work_farm' || nodeMode === 'peck_flock' || nodeMode === 'trot_herd'
          ? extraTilt
          : Math.sin(elapsed * 2.2 + n.walkPhase) * 0.04 + extraTilt) + reactTilt;
      n.cardMesh.scale.y = Math.abs(n.height) * extraScaleY;

      if (forcedFaceSign !== 0) {
        n.cardMesh.scale.x = Math.abs(n.width) * forcedFaceSign;
      } else {
        const vxWorld = vxLocal * cosG + vzLocal * sinG;
        const vzWorld = -vxLocal * sinG + vzLocal * cosG;
        const screenVx = vxWorld * cosB - vzWorld * sinB;
        if (Math.abs(screenVx) > 0.04) {
          n.cardMesh.scale.x = Math.abs(n.width) * (screenVx >= 0 ? 1 : -1);
        }
      }
    }
  }

  public setScaleMultiplier(scale: number, instant = false): void {
    this.targetScale = THREE.MathUtils.clamp(scale, 0.35, 4.0);
    if (instant) {
      this.currentScale = this.targetScale;
      this.group.scale.setScalar(this.currentScale);
    }
  }

  public getScaleMultiplier(): number {
    return this.targetScale;
  }

  public setHighlight(val: number): void {
    this.highlightVal = val;
    for (let i = 0; i < this.subNodes.length; i++) {
      const node = this.subNodes[i];
      if (node.ownsMaterial) {
        node.material.uniforms.uHighlight.value = val;
      }
    }
  }

  public triggerBounce(): void {
    this.reactTimer = 1.0;
  }

  public dispose(): void {
    AssetRegistry.unregisterActorBinding(this.motifKey, this.binding);
    this.clearSubNodes();
  }
}
