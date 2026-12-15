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

const replace002ThachSanhUrl = '/assets/dongho-sheets/dh_replace_002_thach_sanh_1796976570938.jpg';
const replace003MonThanUrl = '/assets/dongho-sheets/dh_replace_003_mon_than_1796976568271.jpg';
const replace005CocKienTroiUrl = '/assets/dongho-sheets/dh_replace_005_coc_kien_troi_1796976574457.jpg';
const replace098ToNuSheetUrl = '/assets/dongho-sheets/dh_replace_098_099_to_nu_1796976576159.jpg';
const replace109FolkSheetUrl = '/assets/dongho-sheets/dh_replace_109_180_folk_1796976579721.jpg';
const peacockMonkeyPigSheetUrl = '/assets/dongho-sheets/dh_cutout_peacock_monkey_pig_1796974730686.jpg';
const buffaloFluteSheetUrl = '/assets/dongho-sheets/dh_cutout_buffalo_flute_1796924720668.jpg';
const pigFamilySheetUrl = '/assets/dongho-sheets/dh_cutout_pig_family_1796924696997.jpg';
const mouseWeddingSheetUrl = '/assets/dongho-sheets/dh_cutout_mouse_wedding_1796924710110.jpg';
const roosterFlockSheetUrl = '/assets/dongho-sheets/dh_cutout_rooster_flock_1796924728485.jpg';
const coconutSwingSheetUrl = '/assets/dongho-sheets/dh_cutout_coconut_swing_1796974740040.jpg';
const goldenTurtleSheetUrl = '/assets/dongho-sheets/dh_cutout_golden_turtle_1796974740212.jpg';
const haiBaTrungSheetUrl = '/assets/dongho-sheets/dh_cutout_hai_ba_trung_1796974721710.jpg';
const wrestlersLionSheetUrl = '/assets/dongho-sheets/dh_cutout_wrestlers_lion_1796974717999.jpg';
const sacredCarpSheetUrl = '/assets/dongho-sheets/dh_cutout_sacred_carp_1796924726787.jpg';
const epicHeroesSheetUrl = '/assets/dongho-sheets/dh_cutout_epic_heroes_1796924703962.jpg';

// Newly generated 1:1 separated multi-character sheets (zero border, pure #FFFFFF)
const sep004TamDaTrioUrl = '/assets/dongho-sheets/dh_sep_004_tam_da_trio_1796979024959.jpg';
const sep026DanhGhenUrl = '/assets/dongho-sheets/dh_sep_026_102_danh_ghen_1796979018284.jpg';
const sep042HoiDuUrl = '/assets/dongho-sheets/dh_sep_042_hoi_du_1796979021133.jpg';
const sep051BabiesUrl = '/assets/dongho-sheets/dh_sep_051_075_babies_1796979020249.jpg';
const sep084KeoCoUrl = '/assets/dongho-sheets/dh_sep_084_keo_co_1796979026811.jpg';
const sep090ToadBallBabiesUrl = '/assets/dongho-sheets/dh_sep_090_toad_ball_babies_1796979018473.jpg';
const sep129ThayBoiVoiUrl = '/assets/dongho-sheets/dh_sep_129_thay_boi_voi_1796985330464.jpg';
const sep145NguHoUrl = '/assets/dongho-sheets/dh_sep_145_ngu_ho_1796985352858.jpg';
const sep019FolkSheetUrl = '/assets/dongho-sheets/dh_sep_019_066_135_folk_1796985380434.jpg';
const sep081VinhQuyUrl = '/assets/dongho-sheets/dh_sep_081_vinh_quy_1797162847774.jpg';
const sep071BitMatBatDeUrl = '/assets/dongho-sheets/dh_sep_071_bit_mat_bat_de_1797162850356.jpg';
const sep118MuaRongLanUrl = '/assets/dongho-sheets/dh_sep_118_mua_rong_lan_1797162852596.jpg';
const sep055QuanHoChoQueUrl = '/assets/dongho-sheets/dh_sep_055_quan_ho_cho_que_1797162854327.jpg';
const sep076NongThonUrl = '/assets/dongho-sheets/dh_sep_076_091_nong_thon_1797162858464.jpg';
const sep009BachDangFleetUrl = '/assets/dongho-sheets/dh_sep_009_bach_dang_fleet_1797171972924.jpg';
const sep112ChildrenGamesUrl = '/assets/dongho-sheets/dh_sep_112_children_games_1797171973228.jpg';
const sep117FightingRoostersUrl = '/assets/dongho-sheets/dh_sep_117_fighting_roosters_1797171981116.jpg';
const sep130LeapingCarpsUrl = '/assets/dongho-sheets/dh_sep_130_leaping_carps_1797171987009.jpg';
const sep069TuLinhBeastsUrl = '/assets/dongho-sheets/dh_sep_069_tu_linh_beasts_1797171979378.jpg';
const sep108ImmortalScholarsUrl = '/assets/dongho-sheets/dh_sep_108_immortal_scholars_1797171986700.jpg';

// Newly generated 1:1 authentic Dong Ho replacement sheets (pure #FFFFFF, 24 unique artworks)
const fixSheet1Url = '/assets/dongho-sheets/dongho_fix_sheet1_1797238238327.jpg';
const fixSheet2Url = '/assets/dongho-sheets/dongho_fix_sheet2_1797238224955.jpg';
const fixSheet3Url = '/assets/dongho-sheets/dongho_fix_sheet3_1797238232354.jpg';
const fixSheet4Url = '/assets/dongho-sheets/dongho_fix_sheet4_1797238228069.jpg';
const fixSheet5Url = '/assets/dongho-sheets/dongho_fix_sheet5_1797238231906.jpg';
const fixSheet6Url = '/assets/dongho-sheets/dongho_fix_sheet6_1797238232350.jpg';

// Strict-QC 2nd-pass 1:1 authentic Dong Ho replacement sheets (pure #FFFFFF, 24 unique artworks)
const strictSheet1Url = '/assets/dongho-sheets/dongho_strict_sheet1_1797251468066.jpg';
const strictSheet2Url = '/assets/dongho-sheets/dongho_strict_sheet2_1797251489673.jpg';
const strictSheet3Url = '/assets/dongho-sheets/dongho_strict_sheet3_1797251474922.jpg';
const strictSheet4Url = '/assets/dongho-sheets/dongho_strict_sheet4_1797251489279.jpg';
const strictSheet5Url = '/assets/dongho-sheets/dongho_strict_sheet5_1797251477816.jpg';
const strictSheet6Url = '/assets/dongho-sheets/dongho_strict_sheet6_1797251504314.jpg';

// Strict-QC 3rd-pass 1:1 authentic Dong Ho replacement sheets (24 unique artworks fixing duplicates, wrong subjects & eroded scans)
const pass3Sheet1Url = '/assets/dongho-sheets/dongho_pass3_sheet1_1797256167011.jpg';
const pass3Sheet2Url = '/assets/dongho-sheets/dongho_pass3_sheet2_1797256168668.jpg';
const pass3Sheet3Url = '/assets/dongho-sheets/dongho_pass3_sheet3_1797256185841.jpg';
const pass3Sheet4Url = '/assets/dongho-sheets/dongho_pass3_sheet4_1797256173869.jpg';
const pass3Sheet5Url = '/assets/dongho-sheets/dongho_pass3_sheet5_1797256182609.jpg';
const pass3Sheet6Url = '/assets/dongho-sheets/dongho_pass3_sheet6_1797256181907.jpg';

export type TextureSourceKind = 'user_original' | 'painting_cutout';

export interface ExtractedSubjectAsset {
  texture: THREE.Texture;
  aspect: number;
  relCenterX: number;
  relHeight: number;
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
}

/**
 * STRICT 1-TO-1 CURATED SHEETS (ZERO DUPLICATES ACROSS ALL 200 ARTWORKS):
 * Every generated multi-character sheet or unique crop region is bound to ONE
 * and ONLY ONE primary artwork ID. All remaining artworks render their own
 * unique authentic original painting from `/assets/dongho/dh_XXX.png` through
 * the upgraded ink-barrier, anti-hollow, zero-border cutout extractor -
 * guaranteeing 200 completely distinct, non-repeating Dong Ho artworks!
 */
const CURATED_1TO1_OVERRIDES: Record<string, CuratedReplacementSpec> = {
  dh_001: {
    imageUrl: goldenTurtleSheetUrl,
    options: { maxDim: 512, tolerance: 36, skipFrameDetection: true, maxSubjects: 2 },
  },
  dh_002: {
    imageUrl: replace002ThachSanhUrl,
    options: {
      maxDim: 512,
      cropRect: { x: 0.096, y: 0.126, w: 0.818, h: 0.752 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'all',
    },
  },
  dh_003: {
    imageUrl: replace003MonThanUrl,
    options: {
      maxDim: 512,
      cropRect: { x: 0.08, y: 0.10, w: 0.85, h: 0.79 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'voids',
    },
  },
  dh_004: {
    imageUrl: sep004TamDaTrioUrl,
    options: { maxDim: 560, tolerance: 36, skipFrameDetection: true, maxSubjects: 3 },
  },
  dh_005: {
    imageUrl: replace005CocKienTroiUrl,
    options: { maxDim: 560, tolerance: 36, skipFrameDetection: true, maxSubjects: 5, clearInteriorWhite: 'voids' },
  },
  dh_006: {
    imageUrl: fixSheet1Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
      clearInteriorWhite: 'voids',
    },
  },
  dh_007: {
    imageUrl: mouseWeddingSheetUrl,
    options: { maxDim: 560, tolerance: 36, skipFrameDetection: true, maxSubjects: 3 },
  },
  dh_008: {
    imageUrl: wrestlersLionSheetUrl,
    options: {
      maxDim: 512,
      cropRect: { x: 0.01, y: 0.25, w: 0.36, h: 0.56 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
    },
  },
  dh_009: {
    imageUrl: sep009BachDangFleetUrl,
    options: { maxDim: 600, tolerance: 36, skipFrameDetection: true, maxSubjects: 5, clearInteriorWhite: 'voids' },
  },
  dh_010: {
    imageUrl: pass3Sheet1Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 3,
      clearInteriorWhite: 'all',
    },
  },
  dh_011: {
    imageUrl: roosterFlockSheetUrl,
    options: { maxDim: 560, tolerance: 36, skipFrameDetection: true, maxSubjects: 3 },
  },
  dh_012: {
    imageUrl: strictSheet1Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'all',
    },
  },
  dh_013: {
    imageUrl: strictSheet1Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'all',
    },
  },
  dh_014: {
    imageUrl: pass3Sheet1Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'voids',
    },
  },
  dh_015: {
    imageUrl: fixSheet5Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.058, y: 0.056, w: 0.392, h: 0.388 },
      tolerance: 36,
      skipFrameDetection: false,
      maxSubjects: 2,
      clearInteriorWhite: 'voids',
    },
  },
  dh_018: {
    imageUrl: pigFamilySheetUrl,
    options: { maxDim: 560, tolerance: 36, skipFrameDetection: true, maxSubjects: 4 },
  },
  dh_019: {
    imageUrl: sep019FolkSheetUrl,
    options: {
      maxDim: 560,
      cropRect: { x: 0.01, y: 0.25, w: 0.26, h: 0.54 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
    },
  },
  dh_020: {
    imageUrl: coconutSwingSheetUrl,
    options: { maxDim: 560, tolerance: 36, skipFrameDetection: true, maxSubjects: 3 },
  },
  dh_022: {
    imageUrl: buffaloFluteSheetUrl,
    options: {
      maxDim: 512,
      cropRect: { x: 0.16, y: 0.02, w: 0.68, h: 0.96 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
    },
  },
  dh_023: {
    imageUrl: pass3Sheet1Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
      clearInteriorWhite: 'all',
    },
  },
  dh_026: {
    imageUrl: sep026DanhGhenUrl,
    options: { maxDim: 560, tolerance: 36, skipFrameDetection: true, maxSubjects: 3 },
  },
  dh_028: {
    imageUrl: haiBaTrungSheetUrl,
    options: { maxDim: 560, tolerance: 36, skipFrameDetection: true, maxSubjects: 2 },
  },
  dh_030: {
    imageUrl: wrestlersLionSheetUrl,
    options: {
      maxDim: 560,
      cropRect: { x: 0.37, y: 0.16, w: 0.62, h: 0.72 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'all',
    },
  },
  dh_032: {
    imageUrl: pass3Sheet2Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.1143, y: 0.0537, w: 0.2803, h: 0.3965 },
      tolerance: 32,
      skipFrameDetection: true,
      maxSubjects: 1,
      clearInteriorWhite: 'voids',
    },
  },
  dh_033: {
    imageUrl: fixSheet4Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
      clearInteriorWhite: 'voids',
    },
  },
  dh_034: {
    imageUrl: strictSheet1Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'all',
    },
  },
  dh_035: {
    imageUrl: pass3Sheet2Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.6123, y: 0.0527, w: 0.2705, h: 0.3965 },
      tolerance: 34,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'all',
    },
  },
  dh_036: {
    imageUrl: sacredCarpSheetUrl,
    options: { maxDim: 540, tolerance: 36, skipFrameDetection: true, maxSubjects: 2 },
  },
  dh_037: {
    imageUrl: strictSheet1Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
      clearInteriorWhite: 'voids',
    },
  },
  dh_038: {
    imageUrl: pass3Sheet1Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
      clearInteriorWhite: 'all',
    },
  },
  dh_041: {
    imageUrl: peacockMonkeyPigSheetUrl,
    options: {
      maxDim: 512,
      cropRect: { x: 0.01, y: 0.07, w: 0.35, h: 0.78 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
    },
  },
  dh_042: {
    imageUrl: sep042HoiDuUrl,
    options: { maxDim: 560, tolerance: 36, skipFrameDetection: true, maxSubjects: 3 },
  },
  dh_044: {
    imageUrl: peacockMonkeyPigSheetUrl,
    options: {
      maxDim: 512,
      cropRect: { x: 0.66, y: 0.32, w: 0.33, h: 0.38 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
    },
  },
  dh_046: {
    imageUrl: fixSheet1Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
      clearInteriorWhite: 'voids',
    },
  },
  dh_047: {
    imageUrl: strictSheet2Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'voids',
    },
  },
  dh_049: {
    options: {
      maxDim: 512,
      cropRect: { x: 0.08, y: 0.08, w: 0.84, h: 0.84 },
      tolerance: 36,
      skipFrameDetection: false,
      maxSubjects: 3,
      clearInteriorWhite: 'voids',
    },
  },
  dh_050: {
    imageUrl: peacockMonkeyPigSheetUrl,
    options: {
      maxDim: 512,
      cropRect: { x: 0.38, y: 0.30, w: 0.27, h: 0.50 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
    },
  },
  dh_051: {
    imageUrl: sep051BabiesUrl,
    options: { maxDim: 560, tolerance: 36, skipFrameDetection: true, maxSubjects: 2 },
  },
  dh_052: {
    imageUrl: strictSheet2Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'all',
    },
  },
  dh_054: {
    imageUrl: fixSheet3Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'all',
    },
  },
  dh_055: {
    imageUrl: sep055QuanHoChoQueUrl,
    options: {
      maxDim: 580,
      cropRect: { x: 0.01, y: 0.04, w: 0.47, h: 0.92 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'voids',
    },
  },
  dh_056: {
    imageUrl: strictSheet2Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'all',
    },
  },
  dh_057: {
    imageUrl: strictSheet2Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'all',
    },
  },
  dh_058: {
    imageUrl: epicHeroesSheetUrl,
    options: {
      maxDim: 560,
      cropRect: { x: 0.01, y: 0.03, w: 0.60, h: 0.94 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
      clearInteriorWhite: 'voids',
    },
  },
  dh_060: {
    options: {
      maxDim: 512,
      cropRect: { x: 0.05, y: 0.06, w: 0.90, h: 0.88 },
      tolerance: 36,
      skipFrameDetection: false,
      maxSubjects: 4,
      clearInteriorWhite: 'voids',
    },
  },
  dh_062: {
    imageUrl: fixSheet4Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'voids',
    },
  },
  dh_063: {
    imageUrl: pass3Sheet2Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.0635, y: 0.6172, w: 0.3838, h: 0.2568 },
      tolerance: 34,
      skipFrameDetection: true,
      maxSubjects: 5,
      clearInteriorWhite: 'all',
    },
  },
  dh_064: {
    options: {
      maxDim: 512,
      cropRect: { x: 0.14, y: 0.14, w: 0.68, h: 0.72 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
      clearInteriorWhite: 'voids',
    },
  },
  dh_065: {
    imageUrl: sep055QuanHoChoQueUrl,
    options: {
      maxDim: 580,
      cropRect: { x: 0.49, y: 0.04, w: 0.50, h: 0.92 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'voids',
    },
  },
  dh_066: {
    imageUrl: sep019FolkSheetUrl,
    options: {
      maxDim: 560,
      cropRect: { x: 0.27, y: 0.26, w: 0.26, h: 0.52 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
    },
  },
  dh_068: {
    imageUrl: strictSheet3Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 3,
      clearInteriorWhite: 'all',
    },
  },
  dh_069: {
    imageUrl: sep069TuLinhBeastsUrl,
    options: { maxDim: 600, tolerance: 36, skipFrameDetection: true, maxSubjects: 4, clearInteriorWhite: 'voids' },
  },
  dh_070: {
    imageUrl: pass3Sheet2Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.6143, y: 0.5537, w: 0.2666, h: 0.3916 },
      tolerance: 34,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'all',
    },
  },
  dh_071: {
    imageUrl: sep071BitMatBatDeUrl,
    options: { maxDim: 580, tolerance: 36, skipFrameDetection: true, maxSubjects: 4, clearInteriorWhite: 'voids' },
  },
  dh_072: {
    options: {
      maxDim: 480,
      cropRect: { x: 0.055, y: 0.06, w: 0.89, h: 0.85 },
      tolerance: 36,
      skipFrameDetection: false,
      maxSubjects: 2,
    },
  },
  dh_073: {
    options: {
      maxDim: 512,
      cropRect: { x: 0.04, y: 0.04, w: 0.78, h: 0.90 },
      tolerance: 36,
      skipFrameDetection: false,
      maxSubjects: 2,
      clearInteriorWhite: 'voids',
    },
  },
  dh_074: {
    imageUrl: pass3Sheet3Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.0625, y: 0.0693, w: 0.3730, h: 0.3770 },
      tolerance: 32,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'voids',
    },
  },
  dh_075: {
    imageUrl: strictSheet3Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'all',
    },
  },
  dh_076: {
    imageUrl: sep076NongThonUrl,
    options: {
      maxDim: 580,
      cropRect: { x: 0.01, y: 0.06, w: 0.98, h: 0.42 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 3,
      clearInteriorWhite: 'voids',
    },
  },
  dh_080: {
    imageUrl: pass3Sheet3Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.5469, y: 0.1299, w: 0.3984, h: 0.2656 },
      tolerance: 34,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'all',
    },
  },
  dh_081: {
    imageUrl: sep081VinhQuyUrl,
    options: { maxDim: 600, tolerance: 36, skipFrameDetection: true, maxSubjects: 5, clearInteriorWhite: 'voids' },
  },
  dh_083: {
    imageUrl: pass3Sheet3Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.056, y: 0.5811, w: 0.395, h: 0.2959 },
      tolerance: 34,
      skipFrameDetection: true,
      maxSubjects: 3,
      clearInteriorWhite: 'none',
      extraBgWhite: true,
    },
  },
  dh_084: {
    imageUrl: sep084KeoCoUrl,
    options: { maxDim: 560, tolerance: 36, skipFrameDetection: true, maxSubjects: 3 },
  },
  dh_086: {
    imageUrl: fixSheet3Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 3,
      clearInteriorWhite: 'voids',
    },
  },
  dh_087: {
    imageUrl: pass3Sheet3Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.5479, y: 0.5508, w: 0.3965, h: 0.3867 },
      tolerance: 34,
      skipFrameDetection: true,
      maxSubjects: 3,
      clearInteriorWhite: 'voids',
    },
  },
  dh_090: {
    imageUrl: sep090ToadBallBabiesUrl,
    options: { maxDim: 560, tolerance: 36, skipFrameDetection: true, maxSubjects: 2 },
  },
  dh_091: {
    imageUrl: sep076NongThonUrl,
    options: {
      maxDim: 580,
      cropRect: { x: 0.01, y: 0.49, w: 0.98, h: 0.49 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 3,
      clearInteriorWhite: 'voids',
    },
  },
  dh_092: {
    imageUrl: strictSheet3Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'all',
    },
  },
  dh_095: {
    options: {
      maxDim: 512,
      cropRect: { x: 0.06, y: 0.05, w: 0.88, h: 0.90 },
      tolerance: 36,
      skipFrameDetection: false,
      maxSubjects: 3,
      clearInteriorWhite: 'voids',
    },
  },
  dh_096: {
    imageUrl: fixSheet6Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
      clearInteriorWhite: 'voids',
    },
  },
  dh_097: {
    options: {
      maxDim: 512,
      cropRect: { x: 0.05, y: 0.05, w: 0.90, h: 0.90 },
      tolerance: 36,
      skipFrameDetection: false,
      maxSubjects: 3,
      clearInteriorWhite: 'voids',
    },
  },
  dh_098: {
    imageUrl: replace098ToNuSheetUrl,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.01, w: 0.48, h: 0.48 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
    },
  },
  dh_099: {
    imageUrl: replace098ToNuSheetUrl,
    options: {
      maxDim: 560,
      cropRect: { x: 0.50, y: 0.51, w: 0.48, h: 0.48 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
    },
  },
  dh_101: {
    imageUrl: pass3Sheet4Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 3,
      clearInteriorWhite: 'voids',
    },
  },
  dh_102: {
    imageUrl: fixSheet4Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 3,
      clearInteriorWhite: 'voids',
    },
  },
  dh_103: {
    imageUrl: pass3Sheet4Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'all',
    },
  },
  dh_105: {
    imageUrl: pass3Sheet4Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'voids',
    },
  },
  dh_106: {
    imageUrl: pass3Sheet4Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'voids',
    },
  },
  dh_107: {
    imageUrl: strictSheet3Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'all',
    },
  },
  dh_108: {
    imageUrl: sep108ImmortalScholarsUrl,
    options: { maxDim: 600, tolerance: 36, skipFrameDetection: true, maxSubjects: 4, clearInteriorWhite: 'voids' },
  },
  dh_109: {
    imageUrl: replace109FolkSheetUrl,
    options: {
      maxDim: 512,
      cropRect: { x: 0.0, y: 0.03, w: 0.48, h: 0.95 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
    },
  },
  dh_110: {
    imageUrl: pass3Sheet5Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'all',
    },
  },
  dh_111: {
    imageUrl: fixSheet5Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.03, y: 0.52, w: 0.44, h: 0.45 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
      clearInteriorWhite: 'voids',
    },
  },
  dh_112: {
    imageUrl: sep112ChildrenGamesUrl,
    options: { maxDim: 580, tolerance: 36, skipFrameDetection: true, maxSubjects: 3, clearInteriorWhite: 'voids' },
  },
  dh_113: {
    imageUrl: pass3Sheet5Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 3,
      clearInteriorWhite: 'voids',
    },
  },
  dh_114: {
    imageUrl: pass3Sheet5Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'all',
    },
  },
  dh_116: {
    imageUrl: fixSheet6Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
      clearInteriorWhite: 'voids',
    },
  },
  dh_117: {
    imageUrl: sep117FightingRoostersUrl,
    options: { maxDim: 580, tolerance: 36, skipFrameDetection: true, maxSubjects: 2, clearInteriorWhite: 'voids' },
  },
  dh_118: {
    imageUrl: sep118MuaRongLanUrl,
    options: { maxDim: 580, tolerance: 36, skipFrameDetection: true, maxSubjects: 5, clearInteriorWhite: 'voids' },
  },
  dh_119: {
    imageUrl: strictSheet4Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 3,
      clearInteriorWhite: 'all',
    },
  },
  dh_120: {
    imageUrl: strictSheet4Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'all',
    },
  },
  dh_122: {
    imageUrl: strictSheet4Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'voids',
    },
  },
  dh_124: {
    imageUrl: strictSheet4Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'all',
    },
  },
  dh_125: {
    imageUrl: pass3Sheet5Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 3,
      clearInteriorWhite: 'voids',
    },
  },
  dh_129: {
    imageUrl: sep129ThayBoiVoiUrl,
    options: { maxDim: 580, tolerance: 36, skipFrameDetection: true, maxSubjects: 4 },
  },
  dh_130: {
    imageUrl: sep130LeapingCarpsUrl,
    options: { maxDim: 580, tolerance: 36, skipFrameDetection: true, maxSubjects: 4, clearInteriorWhite: 'all' },
  },
  dh_132: {
    imageUrl: strictSheet5Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 3,
      clearInteriorWhite: 'all',
    },
  },
  dh_133: {
    imageUrl: pass3Sheet6Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.0498, y: 0.1172, w: 0.4072, h: 0.2832 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'all',
    },
  },
  dh_134: {
    imageUrl: pass3Sheet6Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.5430, y: 0.1143, w: 0.4063, h: 0.2861 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
      clearInteriorWhite: 'all',
    },
  },
  dh_135: {
    imageUrl: sep019FolkSheetUrl,
    options: {
      maxDim: 560,
      cropRect: { x: 0.54, y: 0.22, w: 0.45, h: 0.56 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
    },
  },
  dh_136: {
    imageUrl: strictSheet5Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'voids',
    },
  },
  dh_138: {
    imageUrl: fixSheet5Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.52, w: 0.46, h: 0.45 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'voids',
    },
  },
  dh_140: {
    imageUrl: strictSheet5Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'all',
    },
  },
  dh_142: {
    imageUrl: strictSheet5Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 3,
      clearInteriorWhite: 'all',
    },
  },
  dh_145: {
    imageUrl: sep145NguHoUrl,
    options: { maxDim: 580, tolerance: 36, skipFrameDetection: true, maxSubjects: 3 },
  },
  dh_146: {
    imageUrl: fixSheet2Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.044, y: 0.120, w: 0.412, h: 0.274 },
      tolerance: 36,
      skipFrameDetection: false,
      maxSubjects: 3,
      clearInteriorWhite: 'voids',
    },
  },
  dh_147: {
    imageUrl: pass3Sheet6Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.0498, y: 0.5977, w: 0.4072, h: 0.2900 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'all',
    },
  },
  dh_148: {
    imageUrl: strictSheet6Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.106, y: 0.047, w: 0.315, h: 0.425 },
      tolerance: 36,
      skipFrameDetection: false,
      maxSubjects: 3,
      clearInteriorWhite: 'all',
    },
  },
  dh_149: {
    imageUrl: fixSheet2Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.544, y: 0.120, w: 0.412, h: 0.274 },
      tolerance: 36,
      skipFrameDetection: false,
      maxSubjects: 4,
      clearInteriorWhite: 'voids',
    },
  },
  dh_150: {
    imageUrl: fixSheet6Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'voids',
    },
  },
  dh_151: {
    options: {
      maxDim: 512,
      cropRect: { x: 0.04, y: 0.04, w: 0.92, h: 0.88 },
      tolerance: 36,
      skipFrameDetection: false,
      maxSubjects: 2,
      clearInteriorWhite: 'voids',
    },
  },
  dh_152: {
    imageUrl: fixSheet3Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'all',
    },
  },
  dh_154: {
    imageUrl: fixSheet2Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.044, y: 0.607, w: 0.412, h: 0.281 },
      tolerance: 36,
      skipFrameDetection: false,
      maxSubjects: 4,
      clearInteriorWhite: 'voids',
    },
  },
  dh_175: {
    options: {
      maxDim: 512,
      cropRect: { x: 0.03, y: 0.03, w: 0.94, h: 0.94 },
      tolerance: 36,
      skipFrameDetection: false,
      maxSubjects: 3,
      clearInteriorWhite: 'all',
    },
  },
  dh_180: {
    imageUrl: replace109FolkSheetUrl,
    options: {
      maxDim: 512,
      cropRect: { x: 0.50, y: 0.14, w: 0.50, h: 0.78 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
    },
  },
  dh_185: {
    imageUrl: fixSheet3Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.02, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 3,
      clearInteriorWhite: 'voids',
    },
  },
  dh_186: {
    imageUrl: strictSheet6Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.593, y: 0.046, w: 0.310, h: 0.426 },
      tolerance: 36,
      skipFrameDetection: false,
      maxSubjects: 3,
      clearInteriorWhite: 'all',
    },
  },
  dh_187: {
    imageUrl: strictSheet6Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'all',
    },
  },
  dh_188: {
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.28, w: 0.96, h: 0.56 },
      tolerance: 36,
      skipFrameDetection: false,
      maxSubjects: 4,
      clearInteriorWhite: 'voids',
    },
  },
  dh_189: {
    imageUrl: strictSheet6Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'all',
    },
  },
  dh_190: {
    imageUrl: fixSheet2Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.544, y: 0.607, w: 0.412, h: 0.281 },
      tolerance: 36,
      skipFrameDetection: false,
      maxSubjects: 1,
      clearInteriorWhite: 'voids',
    },
  },
  dh_191: {
    options: {
      maxDim: 512,
      cropRect: { x: 0.05, y: 0.46, w: 0.90, h: 0.48 },
      tolerance: 38,
      skipFrameDetection: false,
      maxSubjects: 4,
      clearInteriorWhite: 'voids',
    },
  },
  dh_194: {
    options: {
      maxDim: 512,
      cropRect: { x: 0.17, y: 0.05, w: 0.81, h: 0.90 },
      tolerance: 36,
      skipFrameDetection: false,
      maxSubjects: 2,
      clearInteriorWhite: 'voids',
    },
  },
  dh_195: {
    imageUrl: fixSheet1Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.02, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
      clearInteriorWhite: 'voids',
    },
  },
  dh_196: {
    imageUrl: pass3Sheet6Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.5430, y: 0.5957, w: 0.4072, h: 0.2920 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'all',
    },
  },
  dh_197: {
    imageUrl: fixSheet1Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 1,
      clearInteriorWhite: 'voids',
    },
  },
  dh_198: {
    imageUrl: fixSheet6Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 4,
      clearInteriorWhite: 'voids',
    },
  },
  dh_199: {
    imageUrl: fixSheet4Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.52, y: 0.52, w: 0.46, h: 0.46 },
      tolerance: 36,
      skipFrameDetection: true,
      maxSubjects: 2,
      clearInteriorWhite: 'all',
    },
  },
  dh_200: {
    imageUrl: fixSheet5Url,
    options: {
      maxDim: 560,
      cropRect: { x: 0.620, y: 0.050, w: 0.248, h: 0.406 },
      tolerance: 38,
      skipFrameDetection: false,
      maxSubjects: 1,
      clearInteriorWhite: 'all',
    },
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
    this.maxAnisotropy = Math.min(maxAnisotropy, 8);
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
    const onOneDone = () => {
      remaining--;
      if (remaining <= 0) {
        if (this.loadQueue.length > 0) {
          this.drainTimerId = window.setTimeout(() => this.drainBatch(), 28);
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
      const sourceUrl = override?.imageUrl ?? item.imageUrl;

      void loadHtmlImage(sourceUrl)
        .then((img) => {
          if (this.userOverrides.has(item.motifKey)) {
            onOneDone();
            return;
          }

          const result = extractAutoDongHoCutout(
            img,
            override ? override.options : { maxDim: 448, maxSubjects: 6 },
          );

          const assets: ExtractedSubjectAsset[] = result.subjects.map((piece) => ({
            texture: this.createCanvasTexture(piece.canvas),
            aspect: piece.aspect,
            relCenterX: piece.relCenterX,
            relHeight: piece.relHeight,
          }));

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

export type ChoreographyMode = 'parade' | 'duel_game' | 'flock' | 'glide' | 'stroll';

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

    const count = assets.length;

    // Spacious village stage spacing so separated characters walk & interact cleanly side-by-side
    const spreadSpan = count === 1 ? 0 : Math.min(8.2, Math.max(2.6, count * 1.65));

    let maxSpanX = 2.0;
    let maxSpanH = this.baseHeight;

    for (let i = 0; i < count; i++) {
      const a = assets[i];
      const clampedAspect = THREE.MathUtils.clamp(a.aspect, 0.36, 2.25);

      let h: number;
      if (count === 1) {
        const areaFactor = clampedAspect < 0.75 ? 1.05 : clampedAspect > 1.55 ? 0.85 : 1.0;
        h = this.baseHeight * areaFactor;
      } else {
        const troopScale = count >= 5 ? 0.68 : count === 4 ? 0.74 : count === 3 ? 0.8 : 0.86;
        const relScale = THREE.MathUtils.clamp(a.relHeight, 0.45, 1.0);
        h = this.baseHeight * troopScale * (0.58 + 0.42 * relScale);
      }
      const w = h * clampedAspect;

      const holder = new THREE.Group();
      const mat = createPopUpShaderMaterial(this.shared, a.texture, {
        waveAmp: this.cfg.waveAmp ?? 0.024,
        waveFreq: this.cfg.waveFreq ?? 1.45,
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
        shadowMesh.scale.set(w * 0.78, 1, Math.max(0.85, w * 0.28));
        shadowMesh.position.y = 0.05;
        holder.add(shadowMesh);
      }

      // Compute 3D home position in local artwork stage space (role-aware!)
      let homeX = 0;
      let homeZ = 0;
      if (count > 1) {
        const frac = i / (count - 1) - 0.5;
        if (this.choreographyMode === 'duel_game') {
          homeX = (frac * 0.8 + a.relCenterX * 0.2) * spreadSpan;
          homeZ = (i % 2 === 0 ? -0.65 : 0.65);
        } else if (this.choreographyMode === 'flock' && i === 0) {
          homeX = 0;
          homeZ = 0;
        } else {
          homeX = (frac * 0.65 + a.relCenterX * 0.35) * spreadSpan;
          homeZ = Math.sin(i * 2.1 + seed) * 1.85;
        }
      }

      holder.position.set(homeX, 0, homeZ);
      this.group.add(holder);

      maxSpanX = Math.max(maxSpanX, Math.abs(homeX) * 2 + w);
      maxSpanH = Math.max(maxSpanH, h);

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
        orbitR: count > 1 ? 1.2 + (i % 3) * 0.45 : 0.4,
        walkSpeed: (count > 1 ? 0.52 : 0.3) + ((i * 37) % 10) * 0.022,
        walkPhase: seed + i * ((Math.PI * 2) / Math.max(1, count)),
        stepFreq: count > 1 ? 4.2 + (i % 3) * 0.7 : 2.4,
        stepAmp: count > 1 ? 0.16 : 0.06,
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

    const camDx = cameraPos.x - this.group.position.x;
    const camDz = cameraPos.z - this.group.position.z;
    const camDistSq = camDx * camDx + camDz * camDz;
    // Gentle welcoming liveliness when the viewer walks close (< 14m)
    const greetBoost = camDistSq < 196 ? 1.0 - Math.sqrt(camDistSq) / 14.0 : 0.0;

    const billboardYaw = Math.atan2(camDx, camDz);
    const localBillboardYaw = billboardYaw - this.group.rotation.y;
    const cosG = Math.cos(this.group.rotation.y);
    const sinG = Math.sin(this.group.rotation.y);
    const cosB = Math.cos(billboardYaw);
    const sinB = Math.sin(billboardYaw);
    const mode = this.choreographyMode;

    for (let i = 0; i < count; i++) {
      const n = this.subNodes[i];
      let px = n.homeX;
      let pz = n.homeZ;
      let vxLocal = 0;
      let vzLocal = 0;
      let extraTilt = 0;
      let extraLift = 0;
      let forcedFaceSign = 0;

      if (count > 1 && mode === 'parade') {
        // Rhythmic folk procession marching single-file along an oval courtyard loop
        const pAng = elapsed * 0.42 + this.swayPhase - i * 0.62;
        const rx = 2.6;
        const rz = 1.45;
        px = Math.cos(pAng) * rx;
        pz = Math.sin(pAng) * rz;
        vxLocal = -Math.sin(pAng) * rx * 0.42;
        vzLocal = Math.cos(pAng) * rz * 0.42;
      } else if (count > 1 && mode === 'duel_game') {
        // Playful folk games / wrestling / tug-of-war / confrontation:
        // Characters face each other across center, lean in, lunge & spring back in rhythm!
        const sideSign = n.homeX <= 0 ? -1 : 1;
        const beat = Math.sin(elapsed * 2.5 + this.swayPhase + (i % 2) * 0.35);
        const lunge = beat * 0.48;
        px = n.homeX - sideSign * lunge;
        pz = n.homeZ + Math.cos(elapsed * 1.4 + i) * 0.32;
        vxLocal = -sideSign * Math.cos(elapsed * 2.5 + this.swayPhase) * 0.4;
        extraTilt = sideSign * (0.07 + beat * 0.06);
        extraLift = Math.max(0, beat) * 0.14;
        forcedFaceSign = -sideSign;
      } else if (count > 1 && mode === 'flock') {
        // Leader strolls warmly while companions orbit & hop energetically around it
        const leadT = elapsed * 0.38 + this.swayPhase;
        const lx = Math.cos(leadT) * 1.45;
        const lz = Math.sin(leadT * 0.85) * 1.05;
        if (i === 0) {
          px = lx;
          pz = lz;
          vxLocal = -Math.sin(leadT) * 1.45 * 0.38;
          vzLocal = Math.cos(leadT * 0.85) * 1.05 * 0.32;
        } else {
          const orbT = elapsed * (0.95 + (i % 3) * 0.22) + i * 2.15 + this.swayPhase;
          const orbR = 1.45 + (i % 2) * 0.55;
          px = lx + Math.cos(orbT) * orbR;
          pz = lz + Math.sin(orbT) * (orbR * 0.72);
          vxLocal = -Math.sin(orbT) * orbR;
          vzLocal = Math.cos(orbT) * orbR * 0.72;
          extraLift = Math.abs(Math.sin(elapsed * 6.4 + i)) * 0.08;
        }
      } else if (count > 1 && mode === 'glide') {
        // Smooth buoyant figure-eight swoop (carp, boats, birds, kites, lotus spirits)
        const gT = elapsed * 0.48 + n.walkPhase;
        px = n.homeX + Math.sin(gT) * 1.35;
        pz = n.homeZ + Math.sin(gT * 2.0) * 0.72;
        vxLocal = Math.cos(gT) * 1.35 * 0.48;
        vzLocal = Math.cos(gT * 2.0) * 1.44 * 0.48;
        extraLift = Math.sin(elapsed * 2.1 + n.walkPhase) * 0.16 + 0.14;
        extraTilt = Math.cos(gT) * 0.06;
      } else {
        // Classic companion stroll (figure-eight / organic loop around home spot)
        const t = elapsed * n.walkSpeed + n.walkPhase;
        const zFreq = count > 1 ? 1.5 : 1.0;
        px = n.homeX + Math.cos(t) * n.orbitR;
        pz = n.homeZ + Math.sin(t * zFreq) * (n.orbitR * 0.65);
        vxLocal = -Math.sin(t) * n.orbitR * n.walkSpeed;
        vzLocal = Math.cos(t * zFreq) * (n.orbitR * 0.65) * n.walkSpeed * zFreq;
      }

      const stepBob = Math.abs(Math.sin(elapsed * n.stepFreq + n.walkPhase)) * n.stepAmp;
      const greetHop =
        greetBoost > 0.05
          ? Math.abs(Math.sin(elapsed * (5.2 + i * 0.5) + n.walkPhase)) * 0.16 * greetBoost
          : 0;
      const groupReact =
        this.reactTimer > 0
          ? Math.max(0, Math.sin((this.reactTimer - i * 0.075) * Math.PI)) * 0.52
          : reactBounce;
      const liftY = stepBob + extraLift + greetHop + groupReact;

      n.holder.position.set(px, liftY, pz);

      if (n.shadowMesh) {
        n.shadowMesh.position.y = 0.04 - liftY;
        const shadowShrink = Math.max(0.65, 1 - liftY * 0.35);
        n.shadowMesh.scale.set(
          n.width * 0.8 * shadowShrink,
          1,
          Math.max(0.72, n.width * 0.3) * shadowShrink,
        );
      }

      if (count > 1) {
        n.holder.rotation.y = localBillboardYaw;
        const sway =
          Math.sin(elapsed * n.stepFreq + n.walkPhase) * 0.055 + extraTilt + reactTilt;
        n.cardMesh.rotation.z = sway;

        if (forcedFaceSign !== 0) {
          n.cardMesh.scale.x = Math.abs(n.width) * forcedFaceSign;
        } else {
          const vxWorld = vxLocal * cosG + vzLocal * sinG;
          const vzWorld = -vxLocal * sinG + vzLocal * cosG;
          const screenVx = vxWorld * cosB - vzWorld * sinB;
          if (Math.abs(screenVx) > 0.03) {
            const sign = screenVx >= 0 ? 1 : -1;
            n.cardMesh.scale.x = Math.abs(n.width) * sign;
          }
        }
      } else {
        const t = elapsed * n.walkSpeed + n.walkPhase;
        n.holder.rotation.y = Math.sin(t * 0.5) * 0.16 + greetBoost * 0.08 * Math.sin(elapsed * 3.0);
        n.cardMesh.rotation.z = Math.sin(elapsed * 1.25 + n.walkPhase) * 0.03 + reactTilt;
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
