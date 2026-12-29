import * as THREE from 'three';
import { DONG_HO_PALETTE } from './dongHoWorldBible';
import {
  createPopUpShaderMaterial,
  createWoodblockShadowMaterial,
  SharedWoodblockUniforms,
} from './DongHoVisualEngine';
import {
  extractAutoDongHoCutout,
  loadHtmlImage,
  NormalizedRect,
} from './OriginalCutoutProcessor';
import { groundHeightAt, MOON_REFLECTION_CENTER, WATER_LEVEL } from './BiomesBuilder';
import { InteractivePropHandle } from './DongHoArchitecture';
import { isMobileOrTabletDevice } from '../../framework/QualityPreset';

const treesRiceSheetUrl = '/assets/dongho-sheets/dh_world_trees_rice_sheet_1796985328349.jpg';
const villageArchSheetUrl = '/assets/dongho-sheets/dh_world_village_arch_sheet_1796985327966.jpg';
const kitesSkySheetUrl = '/assets/dongho-sheets/dh_world_kites_sky_sheet_1796985346347.jpg';
const folkLifeSheetUrl = '/assets/dongho-sheets/dh_sep_019_066_135_folk_1796985380434.jpg';
const sep147TuQuyTreesUrl = '/assets/dongho-sheets/dh_sep_147_tu_quy_trees_1797162861047.jpg';
const sacredCarpSheetUrl = '/assets/dongho-sheets/dh_cutout_sacred_carp_1796924726787.jpg';
const sep009BachDangFleetUrl = '/assets/dongho-sheets/dh_sep_009_bach_dang_fleet_1797171972924.jpg';
const sep130LeapingCarpsUrl = '/assets/dongho-sheets/dh_sep_130_leaping_carps_1797171987009.jpg';

export interface BuiltArtworkScenery {
  sceneryGroup: THREE.Group;
  interactiveProps: InteractivePropHandle[];
  update: (elapsed: number, delta: number, cameraPos: THREE.Vector3) => void;
  dispose: () => void;
}

type ScenerySpriteId =
  | 'banyan_sheet'
  | 'bamboo_sheet'
  | 'rice_sheet'
  | 'banana_palm_sheet'
  | 'thatched_cottage_sheet'
  | 'village_shrine_sheet'
  | 'arch_bridge_sheet'
  | 'sampan_boat_sheet'
  | 'flute_kite_sheet'
  | 'diamond_kite_sheet'
  | 'indigo_cloud_sheet'
  | 'storks_pair_sheet'
  | 'vermilion_sun_sheet'
  | 'kite_boy_sheet'
  // Authentic Tu Quy botanical & lotus world elements from 1:1 Dong Ho woodblock sheets
  | 'tu_quy_dao_sheet'
  | 'tu_quy_mau_don_sheet'
  | 'tu_quy_cuc_sheet'
  | 'tu_quy_tung_sheet'
  | 'lotus_bloom_sheet'
  // Authentic Bach Dang dragon warboats, leaping dragon carps & ceremonial banners
  | 'dragon_warboat_sheet'
  | 'leaping_dragon_carp_sheet'
  | 'leaping_gold_carp_sheet'
  | 'festival_banner_sheet'
  // Direct authentic extractions from original Dong Ho prints!
  | 'orig_kite_021'
  | 'orig_kite_039'
  | 'orig_house_065'
  | 'orig_banyan_065'
  | 'orig_rice_168'
  | 'orig_cottage_169'
  | 'orig_sailboats_120';

interface SpriteSourceSpec {
  url: string;
  cropRect: NormalizedRect;
  skipFrameDetection: boolean;
  tolerance: number;
  maxDim: number;
  clearInteriorWhite: 'all' | 'voids' | 'none';
  preExtracted?: boolean;
}

const SCENERY_SPRITE_SPECS: Record<ScenerySpriteId, SpriteSourceSpec> = {
  // Open-air skeletal foliage uses 'voids' (never 'all'); painted walls/clouds/sails/people use 'none'
  banyan_sheet: {
    url: treesRiceSheetUrl,
    cropRect: { x: 0.005, y: 0.14, w: 0.30, h: 0.74 },
    skipFrameDetection: true,
    tolerance: 36,
    maxDim: 512,
    clearInteriorWhite: 'all',
  },
  bamboo_sheet: {
    url: treesRiceSheetUrl,
    cropRect: { x: 0.30, y: 0.14, w: 0.21, h: 0.74 },
    skipFrameDetection: true,
    tolerance: 36,
    maxDim: 480,
    clearInteriorWhite: 'all',
  },
  rice_sheet: {
    url: treesRiceSheetUrl,
    cropRect: { x: 0.495, y: 0.16, w: 0.22, h: 0.72 },
    skipFrameDetection: true,
    tolerance: 36,
    maxDim: 448,
    clearInteriorWhite: 'all',
  },
  banana_palm_sheet: {
    url: treesRiceSheetUrl,
    cropRect: { x: 0.715, y: 0.14, w: 0.28, h: 0.74 },
    skipFrameDetection: true,
    tolerance: 36,
    maxDim: 480,
    clearInteriorWhite: 'all',
  },
  thatched_cottage_sheet: {
    url: '/assets/dongho/separated/dh_world_thatched_cottage.png',
    cropRect: { x: 0, y: 0, w: 1, h: 1 },
    skipFrameDetection: true,
    tolerance: 24,
    maxDim: 512,
    clearInteriorWhite: 'none',
    preExtracted: true,
  },
  village_shrine_sheet: {
    url: villageArchSheetUrl,
    cropRect: { x: 0.33, y: 0.19, w: 0.345, h: 0.61 },
    skipFrameDetection: true,
    tolerance: 36,
    maxDim: 512,
    clearInteriorWhite: 'none',
  },
  arch_bridge_sheet: {
    url: '/assets/dongho/separated/dh_world_wood_bridge.png',
    cropRect: { x: 0, y: 0, w: 1, h: 1 },
    skipFrameDetection: true,
    tolerance: 24,
    maxDim: 480,
    clearInteriorWhite: 'none',
    preExtracted: true,
  },
  sampan_boat_sheet: {
    url: '/assets/dongho/separated/dh_world_sampan_boat.png',
    cropRect: { x: 0, y: 0, w: 1, h: 1 },
    skipFrameDetection: true,
    tolerance: 24,
    maxDim: 384,
    clearInteriorWhite: 'none',
    preExtracted: true,
  },
  flute_kite_sheet: {
    url: kitesSkySheetUrl,
    cropRect: { x: 0.035, y: 0.15, w: 0.24, h: 0.70 },
    skipFrameDetection: true,
    tolerance: 36,
    maxDim: 448,
    clearInteriorWhite: 'none',
  },
  diamond_kite_sheet: {
    url: kitesSkySheetUrl,
    cropRect: { x: 0.27, y: 0.18, w: 0.245, h: 0.68 },
    skipFrameDetection: true,
    tolerance: 36,
    maxDim: 448,
    clearInteriorWhite: 'none',
  },
  indigo_cloud_sheet: {
    url: kitesSkySheetUrl,
    cropRect: { x: 0.455, y: 0.19, w: 0.265, h: 0.28 },
    skipFrameDetection: true,
    tolerance: 36,
    maxDim: 448,
    clearInteriorWhite: 'none',
  },
  // 'none' keeps bright white stork feathers, clouds, sails & village child's garment/face 100% solid
  storks_pair_sheet: {
    url: kitesSkySheetUrl,
    cropRect: { x: 0.715, y: 0.14, w: 0.245, h: 0.38 },
    skipFrameDetection: true,
    tolerance: 34,
    maxDim: 448,
    clearInteriorWhite: 'none',
  },
  vermilion_sun_sheet: {
    url: kitesSkySheetUrl,
    cropRect: { x: 0.64, y: 0.51, w: 0.32, h: 0.34 },
    skipFrameDetection: true,
    tolerance: 36,
    maxDim: 480,
    clearInteriorWhite: 'none',
  },
  kite_boy_sheet: {
    url: folkLifeSheetUrl,
    cropRect: { x: 0.78, y: 0.41, w: 0.145, h: 0.33 },
    skipFrameDetection: true,
    tolerance: 34,
    maxDim: 384,
    clearInteriorWhite: 'none',
  },

  // Pre-extracted borderless RGBA PNGs replacing raw /assets/dongho/dh_XXX.png runtime cutouts
  orig_kite_021: {
    url: '/assets/dongho/separated/dh_170_kite.png',
    cropRect: { x: 0, y: 0, w: 1, h: 1 },
    skipFrameDetection: true,
    tolerance: 24,
    maxDim: 384,
    clearInteriorWhite: 'none',
    preExtracted: true,
  },
  orig_kite_039: {
    url: '/assets/dongho/separated/dh_171_kite.png',
    cropRect: { x: 0, y: 0, w: 1, h: 1 },
    skipFrameDetection: true,
    tolerance: 24,
    maxDim: 384,
    clearInteriorWhite: 'none',
    preExtracted: true,
  },
  orig_house_065: {
    url: '/assets/dongho/separated/dh_066_farmhouse.png',
    cropRect: { x: 0, y: 0, w: 1, h: 1 },
    skipFrameDetection: true,
    tolerance: 24,
    maxDim: 448,
    clearInteriorWhite: 'none',
    preExtracted: true,
  },
  orig_banyan_065: {
    url: '/assets/dongho/separated/dh_163_cay_da_co.png',
    cropRect: { x: 0, y: 0, w: 1, h: 1 },
    skipFrameDetection: true,
    tolerance: 24,
    maxDim: 448,
    clearInteriorWhite: 'none',
    preExtracted: true,
  },
  orig_rice_168: {
    url: '/assets/dongho/separated/dh_168_rice_stalks.png',
    cropRect: { x: 0, y: 0, w: 1, h: 1 },
    skipFrameDetection: true,
    tolerance: 24,
    maxDim: 448,
    clearInteriorWhite: 'none',
    preExtracted: true,
  },
  orig_cottage_169: {
    url: '/assets/dongho/separated/dh_169_thatched_house.png',
    cropRect: { x: 0, y: 0, w: 1, h: 1 },
    skipFrameDetection: true,
    tolerance: 24,
    maxDim: 512,
    clearInteriorWhite: 'none',
    preExtracted: true,
  },
  orig_sailboats_120: {
    url: '/assets/dongho/separated/dh_120_war_fleet.png',
    cropRect: { x: 0, y: 0, w: 1, h: 1 },
    skipFrameDetection: true,
    tolerance: 24,
    maxDim: 448,
    clearInteriorWhite: 'none',
    preExtracted: true,
  },

  // Classical Dong Ho Tu Quy flowering trees & floating lotus blooms (pure #FFFFFF gaps between blossoms!)
  tu_quy_dao_sheet: {
    url: sep147TuQuyTreesUrl,
    cropRect: { x: 0.005, y: 0.03, w: 0.22, h: 0.94 },
    skipFrameDetection: true,
    tolerance: 36,
    maxDim: 512,
    clearInteriorWhite: 'all',
  },
  tu_quy_mau_don_sheet: {
    url: sep147TuQuyTreesUrl,
    cropRect: { x: 0.25, y: 0.04, w: 0.21, h: 0.94 },
    skipFrameDetection: true,
    tolerance: 36,
    maxDim: 512,
    clearInteriorWhite: 'all',
  },
  tu_quy_cuc_sheet: {
    url: sep147TuQuyTreesUrl,
    cropRect: { x: 0.51, y: 0.04, w: 0.20, h: 0.94 },
    skipFrameDetection: true,
    tolerance: 36,
    maxDim: 512,
    clearInteriorWhite: 'all',
  },
  tu_quy_tung_sheet: {
    url: sep147TuQuyTreesUrl,
    cropRect: { x: 0.78, y: 0.04, w: 0.215, h: 0.94 },
    skipFrameDetection: true,
    tolerance: 36,
    maxDim: 512,
    clearInteriorWhite: 'all',
  },
  lotus_bloom_sheet: {
    url: sacredCarpSheetUrl,
    cropRect: { x: 0.50, y: 0.14, w: 0.48, h: 0.72 },
    skipFrameDetection: true,
    tolerance: 36,
    maxDim: 384,
    clearInteriorWhite: 'none',
  },
  dragon_warboat_sheet: {
    url: '/assets/dongho/separated/dh_009_dragon_warboat.png',
    cropRect: { x: 0, y: 0, w: 1, h: 1 },
    skipFrameDetection: true,
    tolerance: 24,
    maxDim: 512,
    clearInteriorWhite: 'none',
    preExtracted: true,
  },
  leaping_dragon_carp_sheet: {
    url: sep130LeapingCarpsUrl,
    cropRect: { x: 0.27, y: 0.05, w: 0.37, h: 0.93 },
    skipFrameDetection: true,
    tolerance: 36,
    maxDim: 448,
    clearInteriorWhite: 'none',
  },
  leaping_gold_carp_sheet: {
    url: sep130LeapingCarpsUrl,
    cropRect: { x: 0.54, y: 0.44, w: 0.28, h: 0.54 },
    skipFrameDetection: true,
    tolerance: 36,
    maxDim: 384,
    clearInteriorWhite: 'none',
  },
  festival_banner_sheet: {
    url: '/assets/dongho/separated/dh_009_ngo_flag_bearer.png',
    cropRect: { x: 0, y: 0, w: 1, h: 1 },
    skipFrameDetection: true,
    tolerance: 24,
    maxDim: 480,
    clearInteriorWhite: 'none',
    preExtracted: true,
  },
};

interface CutoutSpriteResult {
  texture: THREE.CanvasTexture;
  aspect: number;
}

interface SceneryCardBinding {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  shadowMesh?: THREE.Mesh;
  targetHeight: number;
  maxAspect: number;
  flipX?: boolean;
}

interface SoaringKiteInstance {
  kiteGroup: THREE.Group;
  kiteMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
  boyGroup: THREE.Group | null;
  stringLine: THREE.Line;
  stringPosAttr: THREE.BufferAttribute;
  anchorX: number;
  anchorY: number;
  anchorZ: number;
  baseHeight: number;
  orbitRx: number;
  orbitRz: number;
  windDirX: number;
  windDirZ: number;
  speed: number;
  phase: number;
  swoopTimer: number;
}

interface DriftingBoatInstance {
  group: THREE.Group;
  centerX: number;
  centerZ: number;
  rx: number;
  rz: number;
  speed: number;
  phase: number;
  mesh: THREE.Mesh;
  baseWidth: number;
}

interface DriftingSkyProp {
  group: THREE.Group;
  baseX: number;
  baseY: number;
  baseZ: number;
  radius: number;
  speed: number;
  phase: number;
  kind: 'cloud' | 'stork' | 'sun';
  mesh: THREE.Mesh;
}

/**
 * Creative Dong Ho World-Scenery Builder
 * --------------------------------------
 * Extracts authentic trees (Cây Đa, Lũy Tre, Chuối Cau), swaying golden rice
 * sheaves (Lúa Chín), thatched cottages (Nhà Tranh), curved-eave houses (Nhà Cổ),
 * arched wooden bridges (Cầu Gỗ), drifting sampan/sailboats (Thuyền Mộc/Buồm),
 * soaring kites with animated catenary ink strings (Thả Diều Sáo), swirling
 * indigo clouds (Mây Chàm), vermilion sun, and circling white storks (Cánh Cò)
 * DIRECTLY from authentic Dong Ho woodblock artworks and 1:1 woodblock sheets!
 */
export function buildDongHoArtworkScenery(
  shared: SharedWoodblockUniforms,
  maxAnisotropy: number,
  avoidPositions: THREE.Vector3[],
): BuiltArtworkScenery {
  const sceneryGroup = new THREE.Group();
  sceneryGroup.name = 'DongHoArtworkExtractedScenery';

  const disposables: { dispose: () => void }[] = [];
  const interactiveProps: InteractivePropHandle[] = [];
  const bindingsBySprite = new Map<ScenerySpriteId, SceneryCardBinding[]>();
  const loadedTextures: THREE.Texture[] = [];

  const cardGeo = new THREE.PlaneGeometry(1, 1, 6, 5);
  cardGeo.translate(0, 0.5, 0);
  const centerCardGeo = new THREE.PlaneGeometry(1, 1, 6, 4);
  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);
  const hitGeo = new THREE.PlaneGeometry(1, 1);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
  const sharedShadowMat = createWoodblockShadowMaterial(shared);
  const placeholderCanvas = document.createElement('canvas');
  placeholderCanvas.width = 4;
  placeholderCanvas.height = 4;
  const placeholderTex = new THREE.CanvasTexture(placeholderCanvas);
  placeholderTex.colorSpace = THREE.SRGBColorSpace;

  disposables.push(cardGeo, centerCardGeo, shadowGeo, hitGeo, hitMat, sharedShadowMat, placeholderTex);

  // Helper to guarantee zero overlap against any placed artwork or major landmark
  const isClearSpot = (x: number, z: number, minDist = 4.5): boolean => {
    for (let i = 0; i < avoidPositions.length; i++) {
      const p = avoidPositions[i];
      const dx = p.x - x;
      const dz = p.z - z;
      if (dx * dx + dz * dz < minDist * minDist) return false;
    }
    return true;
  };

  const registerBinding = (spriteId: ScenerySpriteId, binding: SceneryCardBinding) => {
    let list = bindingsBySprite.get(spriteId);
    if (!list) {
      list = [];
      bindingsBySprite.set(spriteId, list);
    }
    list.push(binding);
  };

  const spawnGroundProp = (
    spriteId: ScenerySpriteId,
    x: number,
    z: number,
    height: number,
    rotY: number,
    opts: {
      waveAmp?: number;
      waveFreq?: number;
      shadow?: boolean;
      maxAspect?: number;
      flipX?: boolean;
      yOffset?: number;
      skipClearance?: boolean;
      minClear?: number;
      crossPlanes?: boolean;
    } = {},
  ): THREE.Group | null => {
    if (!opts.skipClearance && !isClearSpot(x, z, opts.minClear ?? 4.2)) return null;

    const ty = groundHeightAt(x, z);
    const y = Math.max(WATER_LEVEL + 0.08, ty) + (opts.yOffset ?? 0);
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.rotation.y = rotY;

    const mat = createPopUpShaderMaterial(shared, placeholderTex, {
      waveAmp: opts.waveAmp ?? 0.05,
      waveFreq: opts.waveFreq ?? 1.6,
      wavePhase: (x * 0.37 + z * 0.29) % 6.28,
      misregPx: 0.00035,
      doubleSided: true,
    });
    disposables.push(mat);

    const mesh = new THREE.Mesh(cardGeo, mat);
    mesh.scale.set(height * (opts.flipX ? -1 : 1), height, 1);
    grp.add(mesh);

    let shadowMesh: THREE.Mesh | undefined;
    if (opts.shadow !== false) {
      shadowMesh = new THREE.Mesh(shadowGeo, sharedShadowMat);
      shadowMesh.position.y = 0.04;
      shadowMesh.scale.set(height * 0.78, 1, Math.max(0.85, height * 0.32));
      grp.add(shadowMesh);
    }

    registerBinding(spriteId, {
      mesh,
      material: mat,
      shadowMesh,
      targetHeight: height,
      maxAspect: opts.maxAspect ?? 1.9,
      flipX: opts.flipX,
    });

    // Optional perpendicular crossed plane for volumetric Dong Ho rice & bamboo groves!
    if (opts.crossPlanes) {
      const crossMesh = new THREE.Mesh(cardGeo, mat);
      crossMesh.rotation.y = Math.PI * 0.42;
      crossMesh.scale.set(height * (opts.flipX ? 1 : -1), height * 0.94, 1);
      grp.add(crossMesh);
      registerBinding(spriteId, {
        mesh: crossMesh,
        material: mat,
        targetHeight: height * 0.94,
        maxAspect: opts.maxAspect ?? 1.9,
        flipX: !opts.flipX,
      });
    }

    sceneryGroup.add(grp);
    return grp;
  };

  // ============================================================================
  // 1. GOLDEN SWAYING DONG HO RICE FIELDS (Expanded Zone 3 - Đồng Lúa at -104, -12)
  //    Proportional waist-to-shoulder golden rice height: 1.75m .. 2.35m
  // ============================================================================
  const riceSpots: [number, number, number, ScenerySpriteId][] = [
    // Inner pastoral rice clusters framing walkways around (-104, -12)
    [-86, -4, 1.95, 'rice_sheet'],
    [-82, -16, 2.05, 'orig_rice_168'],
    [-90, -28, 1.90, 'rice_sheet'],
    [-102, -32, 2.10, 'orig_rice_168'],
    [-116, -30, 1.95, 'rice_sheet'],
    [-126, -20, 2.05, 'rice_sheet'],
    [-128, -4, 2.15, 'orig_rice_168'],
    [-122, 10, 1.95, 'rice_sheet'],
    [-110, 16, 2.05, 'rice_sheet'],
    [-96, 15, 1.90, 'orig_rice_168'],
    [-84, 8, 1.85, 'rice_sheet'],
    [-74, -6, 1.95, 'rice_sheet'],
    // Mid-field golden harvest swaths
    [-68, -22, 2.05, 'orig_rice_168'],
    [-78, -38, 2.15, 'rice_sheet'],
    [-96, -44, 2.20, 'rice_sheet'],
    [-118, -44, 2.25, 'orig_rice_168'],
    [-136, -34, 2.15, 'rice_sheet'],
    [-142, -16, 2.25, 'rice_sheet'],
    [-142, 4, 2.20, 'orig_rice_168'],
    [-134, 22, 2.15, 'rice_sheet'],
    [-118, 28, 2.10, 'rice_sheet'],
    [-100, 30, 2.20, 'orig_rice_168'],
    [-82, 26, 2.05, 'rice_sheet'],
    [-66, 16, 1.95, 'rice_sheet'],
    // Outer sweeping horizon rice belt along the dyke
    [-60, -34, 2.10, 'rice_sheet'],
    [-88, -52, 2.30, 'orig_rice_168'],
    [-110, -54, 2.35, 'rice_sheet'],
    [-132, -48, 2.25, 'rice_sheet'],
    [-150, -28, 2.35, 'orig_rice_168'],
    [-152, -8, 2.30, 'rice_sheet'],
    [-150, 14, 2.25, 'rice_sheet'],
    [-140, 32, 2.20, 'orig_rice_168'],
    [-124, 38, 2.15, 'rice_sheet'],
    [-92, 38, 2.20, 'rice_sheet'],
    [-62, 2, 1.90, 'orig_rice_168'],
    [-58, -14, 1.95, 'rice_sheet'],
  ];

  for (let i = 0; i < riceSpots.length; i++) {
    const [rx, rz, rh, sp] = riceSpots[i];
    spawnGroundProp(sp, rx, rz, rh, i * 0.85, {
      waveAmp: 0.11,
      waveFreq: 2.15,
      shadow: false,
      maxAspect: 1.55,
      flipX: i % 2 === 1,
      crossPlanes: sp === 'rice_sheet',
      minClear: 3.4,
    });
  }

  // ============================================================================
  // 2. TOWERING ANCIENT BANYANS (11.5-13.8m), BAMBOO GROVES (8.0-10.2m) &
  //    BANANA/ARECA PALMS (4.8-6.0m) ACROSS ALL 6 EXPANDED ZONES
  // ============================================================================
  const treePlacements: { x: number; z: number; h: number; sp: ScenerySpriteId; rot: number }[] = [
    // Zone 1 - Cổng Làng & Chợ Tết (center 0, 92; Gate at 0, 108)
    { x: -24.0, z: 114.5, h: 13.2, sp: 'banyan_sheet', rot: 0.3 },
    { x: 24.5, z: 113.5, h: 12.2, sp: 'banyan_sheet', rot: -0.35 },
    { x: -38.0, z: 96.0, h: 9.4, sp: 'bamboo_sheet', rot: 0.6 },
    { x: 38.5, z: 94.5, h: 5.8, sp: 'banana_palm_sheet', rot: -0.5 },
    { x: -28.0, z: 66.0, h: 8.8, sp: 'bamboo_sheet', rot: 0.9 },
    { x: 29.0, z: 65.0, h: 8.6, sp: 'bamboo_sheet', rot: -0.8 },
    { x: -34.0, z: 124.0, h: 9.0, sp: 'bamboo_sheet', rot: 0.4 },
    { x: 34.5, z: 123.0, h: 5.6, sp: 'banana_palm_sheet', rot: -0.6 },

    // Zone 2 - Sân Đình & Hội Làng (center 0, 0; Mái Đình at 0, -4.2)
    { x: -29.0, z: -24.0, h: 13.8, sp: 'banyan_sheet', rot: 0.5 },
    { x: 30.0, z: -23.5, h: 13.2, sp: 'banyan_sheet', rot: -0.45 },
    { x: -45.0, z: 24.0, h: 9.2, sp: 'bamboo_sheet', rot: 0.7 },
    { x: 46.0, z: 22.0, h: 5.9, sp: 'banana_palm_sheet', rot: -0.7 },
    { x: -46.0, z: -24.0, h: 9.0, sp: 'bamboo_sheet', rot: 1.0 },
    { x: 47.0, z: -22.0, h: 5.5, sp: 'banana_palm_sheet', rot: -1.1 },

    // Zone 3 - Đồng Lúa & Lũy Tre Làng (center -104, -12)
    { x: -146.0, z: -24.0, h: 13.6, sp: 'banyan_sheet', rot: 0.8 },
    { x: -124.0, z: -56.0, h: 9.8, sp: 'bamboo_sheet', rot: 1.1 },
    { x: -94.0, z: -57.0, h: 9.6, sp: 'bamboo_sheet', rot: 0.4 },
    { x: -156.0, z: 8.0, h: 10.2, sp: 'bamboo_sheet', rot: 1.4 },
    { x: -148.0, z: 32.0, h: 9.4, sp: 'bamboo_sheet', rot: 1.8 },
    { x: -108.0, z: 42.0, h: 12.6, sp: 'banyan_sheet', rot: 2.5 },
    { x: -72.0, z: 30.0, h: 5.8, sp: 'banana_palm_sheet', rot: 0.3 },
    { x: -64.0, z: -42.0, h: 8.6, sp: 'bamboo_sheet', rot: 0.6 },

    // Zone 4 - Hồ Sen shore framing (center 104, -12; Bridge at 80, -12)
    { x: 64.0, z: 22.0, h: 9.2, sp: 'bamboo_sheet', rot: -0.6 },
    { x: 66.0, z: -46.0, h: 12.8, sp: 'banyan_sheet', rot: -1.1 },
    { x: 148.0, z: -14.0, h: 13.4, sp: 'banyan_sheet', rot: -1.6 },
    { x: 140.0, z: 24.0, h: 6.0, sp: 'banana_palm_sheet', rot: -2.1 },
    { x: 138.0, z: -46.0, h: 9.6, sp: 'bamboo_sheet', rot: -1.3 },
    { x: 108.0, z: 42.0, h: 8.8, sp: 'bamboo_sheet', rot: -2.6 },

    // Zone 5 - Vườn Tứ Bình (center -66, -108; Moon Gate at -66, -116)
    { x: -98.0, z: -124.0, h: 9.8, sp: 'bamboo_sheet', rot: 0.7 },
    { x: -34.0, z: -126.0, h: 12.8, sp: 'banyan_sheet', rot: -0.5 },
    { x: -98.0, z: -82.0, h: 5.8, sp: 'banana_palm_sheet', rot: 1.1 },
    { x: -32.0, z: -84.0, h: 8.6, sp: 'bamboo_sheet', rot: -0.9 },
    { x: -66.0, z: -146.0, h: 12.2, sp: 'banyan_sheet', rot: 0.1 },

    // Zone 6 - Núi Sử Thi flanking (center 62, -110; Mountain Screen at 62, -136)
    { x: 24.0, z: -124.0, h: 13.4, sp: 'banyan_sheet', rot: 0.4 },
    { x: 102.0, z: -122.0, h: 10.0, sp: 'bamboo_sheet', rot: -0.7 },
    { x: 26.0, z: -84.0, h: 9.2, sp: 'bamboo_sheet', rot: 0.8 },
    { x: 100.0, z: -86.0, h: 5.6, sp: 'banana_palm_sheet', rot: -0.9 },
  ];

  for (let i = 0; i < treePlacements.length; i++) {
    const t = treePlacements[i];
    spawnGroundProp(t.sp, t.x, t.z, t.h, t.rot, {
      waveAmp: t.sp === 'bamboo_sheet' ? 0.08 : 0.034,
      waveFreq: t.sp === 'bamboo_sheet' ? 1.85 : 1.12,
      shadow: true,
      maxAspect: 1.48,
      flipX: i % 2 === 1,
      crossPlanes: t.sp === 'bamboo_sheet',
      minClear: 5.2,
    });
  }

  // ============================================================================
  // 3. AUTHENTIC DONG HO THATCHED COTTAGES (5.4-6.2m), VILLAGE SHRINES (7.6-8.4m)
  //    & WOODBLOCK FOOTBRIDGES (3.5-4.0m)
  // ============================================================================
  const structurePlacements: {
    x: number;
    z: number;
    h: number;
    sp: ScenerySpriteId;
    rot: number;
    yOff?: number;
  }[] = [
    // Zone 1 Village Cottages & Shrine flanking the grand village approach
    { x: -40.0, z: 112.0, h: 7.4, sp: 'thatched_cottage_sheet', rot: 0.45 },
    { x: 41.0, z: 110.0, h: 8.6, sp: 'village_shrine_sheet', rot: -0.45 },
    { x: -48.0, z: 80.0, h: 6.8, sp: 'village_shrine_sheet', rot: 0.8 },
    { x: 48.0, z: 78.0, h: 7.2, sp: 'thatched_cottage_sheet', rot: -0.85 },

    // Zone 2 Outer village lanes
    { x: -50.0, z: 10.0, h: 7.2, sp: 'village_shrine_sheet', rot: 1.2 },
    { x: 52.0, z: 8.0, h: 7.2, sp: 'thatched_cottage_sheet', rot: -1.2 },

    // Zone 3 Pastoral Thatched Cottages nestled along Đồng Lúa outer dyke
    { x: -136.0, z: -42.0, h: 7.8, sp: 'orig_cottage_169', rot: 0.7 },
    { x: -148.0, z: -6.0, h: 7.4, sp: 'thatched_cottage_sheet', rot: 1.45 },
    { x: -120.0, z: 34.0, h: 7.2, sp: 'village_shrine_sheet', rot: 2.85 },
    { x: -76.0, z: 34.0, h: 6.8, sp: 'thatched_cottage_sheet', rot: 3.1 },

    // Zone 4 Eastern lakeside heritage shrine
    { x: 146.0, z: 8.0, h: 7.8, sp: 'village_shrine_sheet', rot: -1.45 },

    // Zone 5 Scholar Garden Pavilion & Ancient House
    { x: -104.0, z: -106.0, h: 8.2, sp: 'village_shrine_sheet', rot: 1.2 },
    { x: -30.0, z: -116.0, h: 5.8, sp: 'village_shrine_sheet', rot: -0.8 },

    // Zone 6 Epic Ridge Shrine
    { x: 104.0, z: -104.0, h: 8.4, sp: 'village_shrine_sheet', rot: -1.1 },

    // Scenic Woodblock Footbridges framing Zone 4 Lotus Lake banks & Zone 3 canals
    { x: 74.0, z: 18.0, h: 3.8, sp: 'arch_bridge_sheet', rot: -0.65, yOff: -0.1 },
    { x: 76.0, z: -38.0, h: 3.8, sp: 'arch_bridge_sheet', rot: 0.6, yOff: -0.1 },
    { x: -56.0, z: -22.0, h: 3.6, sp: 'arch_bridge_sheet', rot: 0.25 },
    { x: -64.0, z: 16.0, h: 3.5, sp: 'arch_bridge_sheet', rot: -0.35 },

    // Ceremonial Dong Ho Standard-Bearers flanking Zone 6 Citadel & Zone 2 Festival Court
    { x: 48.5, z: -114.5, h: 3.6, sp: 'festival_banner_sheet', rot: 0.35 },
    { x: 75.5, z: -114.5, h: 3.6, sp: 'festival_banner_sheet', rot: -0.35 },
    { x: -18.0, z: 12.0, h: 3.2, sp: 'festival_banner_sheet', rot: 0.25 },
    { x: 18.5, z: 12.0, h: 3.2, sp: 'festival_banner_sheet', rot: -0.25 },
  ];

  for (let i = 0; i < structurePlacements.length; i++) {
    const s = structurePlacements[i];
    spawnGroundProp(s.sp, s.x, s.z, s.h, s.rot, {
      waveAmp: 0.008,
      waveFreq: 0.8,
      shadow: true,
      maxAspect: 2.1,
      yOffset: s.yOff ?? 0,
      minClear: 5.5,
    });
  }

  // ============================================================================
  // 4. DRIFTING WOODBLOCK SAMPANS, DRAGON WARBOATS & LEAPING CARPS ON HỒ SEN
  //    Proportional heights across the wide 124×112 lotus lake
  // ============================================================================
  const boats: DriftingBoatInstance[] = [];
  const boatSpecs: {
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    h: number;
    sp: ScenerySpriteId;
    speed: number;
    phase: number;
  }[] = [
    { cx: MOON_REFLECTION_CENTER.x - 10, cz: MOON_REFLECTION_CENTER.y + 10, rx: 9.5, rz: 6.2, h: 3.25, sp: 'sampan_boat_sheet', speed: 0.19, phase: 0.2 },
    { cx: MOON_REFLECTION_CENTER.x + 16, cz: MOON_REFLECTION_CENTER.y - 6, rx: 10.5, rz: 7.2, h: 3.45, sp: 'sampan_boat_sheet', speed: -0.15, phase: 2.1 },
    { cx: MOON_REFLECTION_CENTER.x + 4, cz: MOON_REFLECTION_CENTER.y - 22, rx: 12.0, rz: 6.5, h: 4.1, sp: 'sampan_boat_sheet', speed: 0.12, phase: 4.0 },
    { cx: MOON_REFLECTION_CENTER.x - 18, cz: MOON_REFLECTION_CENTER.y - 16, rx: 8.2, rz: 5.5, h: 3.2, sp: 'sampan_boat_sheet', speed: 0.21, phase: 5.1 },
    { cx: MOON_REFLECTION_CENTER.x + 24, cz: MOON_REFLECTION_CENTER.y + 18, rx: 9.5, rz: 6.0, h: 3.9, sp: 'sampan_boat_sheet', speed: -0.13, phase: 1.3 },
    { cx: MOON_REFLECTION_CENTER.x - 2, cz: MOON_REFLECTION_CENTER.y + 24, rx: 11.0, rz: 5.8, h: 3.35, sp: 'sampan_boat_sheet', speed: 0.16, phase: 3.2 },
    // Majestic Bach Dang Dragon-Prow Warboats patrolling the outer eastern bay
    { cx: MOON_REFLECTION_CENTER.x + 26, cz: MOON_REFLECTION_CENTER.y - 22, rx: 11.5, rz: 7.5, h: 5.4, sp: 'dragon_warboat_sheet', speed: 0.10, phase: 0.8 },
    { cx: MOON_REFLECTION_CENTER.x - 16, cz: MOON_REFLECTION_CENTER.y - 28, rx: 10.0, rz: 6.0, h: 5.1, sp: 'dragon_warboat_sheet', speed: -0.11, phase: 3.7 },
    // Playful multicolor Dong Ho carp gliding & breaching above the lotus ripples
    { cx: MOON_REFLECTION_CENTER.x + 6, cz: MOON_REFLECTION_CENTER.y + 8, rx: 6.5, rz: 5.2, h: 2.15, sp: 'leaping_dragon_carp_sheet', speed: 0.28, phase: 0.6 },
    { cx: MOON_REFLECTION_CENTER.x - 14, cz: MOON_REFLECTION_CENTER.y + 2, rx: 5.8, rz: 4.4, h: 1.65, sp: 'leaping_gold_carp_sheet', speed: -0.34, phase: 2.4 },
    { cx: MOON_REFLECTION_CENTER.x + 14, cz: MOON_REFLECTION_CENTER.y - 14, rx: 6.2, rz: 4.8, h: 1.75, sp: 'leaping_gold_carp_sheet', speed: 0.31, phase: 4.9 },
  ];

  for (const bs of boatSpecs) {
    const grp = new THREE.Group();
    grp.position.set(bs.cx, WATER_LEVEL + 0.08, bs.cz);
    const mat = createPopUpShaderMaterial(shared, placeholderTex, {
      waveAmp: 0.032,
      waveFreq: 1.9,
      wavePhase: bs.phase,
      misregPx: 0.00035,
      doubleSided: true,
    });
    disposables.push(mat);

    const mesh = new THREE.Mesh(cardGeo, mat);
    mesh.scale.set(bs.h * 1.4, bs.h, 1);
    grp.add(mesh);

    registerBinding(bs.sp, {
      mesh,
      material: mat,
      targetHeight: bs.h,
      maxAspect: 2.1,
    });

    sceneryGroup.add(grp);
    boats.push({
      group: grp,
      centerX: bs.cx,
      centerZ: bs.cz,
      rx: bs.rx,
      rz: bs.rz,
      speed: bs.speed,
      phase: bs.phase,
      mesh,
      baseWidth: bs.h * 1.4,
    });
  }

  // ============================================================================
  // 4B. CLASSICAL TU QUY FLOWERING TREES (Zone 5 Vườn Tứ Bình & Festive Gardens)
  //     + FLOATING WOODBLOCK PINK LOTUS BLOOMS ON ZONE 4 HỒ SEN
  // ============================================================================
  const tuQuyPlacements: { x: number; z: number; h: number; sp: ScenerySpriteId; rot: number }[] = [
    // Zone 5 - Vườn Tứ Bình Four-Seasons Botanical Ring (around -66, -108)
    { x: -82.0, z: -96.0, h: 6.4, sp: 'tu_quy_dao_sheet', rot: 0.4 },
    { x: -50.0, z: -96.0, h: 6.2, sp: 'tu_quy_mau_don_sheet', rot: -0.4 },
    { x: -86.0, z: -120.0, h: 6.3, sp: 'tu_quy_cuc_sheet', rot: 0.8 },
    { x: -46.0, z: -122.0, h: 7.0, sp: 'tu_quy_tung_sheet', rot: -0.75 },
    { x: -94.0, z: -108.0, h: 6.8, sp: 'tu_quy_dao_sheet', rot: 1.2 },
    { x: -38.0, z: -106.0, h: 6.6, sp: 'tu_quy_mau_don_sheet', rot: -1.1 },
    { x: -74.0, z: -136.0, h: 6.5, sp: 'tu_quy_cuc_sheet', rot: 0.2 },
    { x: -58.0, z: -136.0, h: 7.2, sp: 'tu_quy_tung_sheet', rot: -0.25 },
    // Zone 1 - Tet Peach Blossoms & Peonies greeting visitors at Cổng Làng
    { x: -16.0, z: 104.0, h: 6.2, sp: 'tu_quy_dao_sheet', rot: 0.35 },
    { x: 16.5, z: 103.5, h: 6.2, sp: 'tu_quy_dao_sheet', rot: -0.35 },
    { x: -26.0, z: 84.0, h: 5.8, sp: 'tu_quy_mau_don_sheet', rot: 0.6 },
    { x: 26.5, z: 84.5, h: 5.8, sp: 'tu_quy_cuc_sheet', rot: -0.6 },
    // Zone 2 - Sân Đình ceremonial flowering courtyard trees
    { x: -20.5, z: -14.0, h: 6.4, sp: 'tu_quy_dao_sheet', rot: 0.3 },
    { x: 21.0, z: -14.0, h: 6.8, sp: 'tu_quy_tung_sheet', rot: -0.3 },
    // Zone 6 - Núi Sử Thi ancient guardian pines (placed clear of the flanking peak skirts at x=44.5±11 and x=79.5±11.5)
    { x: 31.0, z: -122.0, h: 7.6, sp: 'tu_quy_tung_sheet', rot: 0.35 },
    { x: 93.0, z: -121.0, h: 7.6, sp: 'tu_quy_tung_sheet', rot: -0.35 },
  ];

  for (let i = 0; i < tuQuyPlacements.length; i++) {
    const tq = tuQuyPlacements[i];
    spawnGroundProp(tq.sp, tq.x, tq.z, tq.h, tq.rot, {
      waveAmp: 0.042,
      waveFreq: 1.4,
      shadow: true,
      maxAspect: 0.72,
      flipX: i % 2 === 1,
      minClear: 4.5,
    });
  }

  // 14 Real Dong Ho Pink Lotus Clusters floating gracefully on Zone 4 Hồ Sen
  const lotusOffsets: [number, number, number][] = [
    [-22, 14, 1.55],
    [-14, 24, 1.75],
    [12, 26, 1.65],
    [28, 12, 1.80],
    [30, -8, 1.60],
    [24, -24, 1.70],
    [8, -30, 1.55],
    [-16, -26, 1.75],
    [-28, -6, 1.65],
    [-6, 16, 1.45],
    [16, 6, 1.50],
    [-10, -14, 1.55],
    [18, -16, 1.60],
    [2, 28, 1.70],
  ];

  for (let i = 0; i < lotusOffsets.length; i++) {
    const [ox, oz, lh] = lotusOffsets[i];
    const lx = MOON_REFLECTION_CENTER.x + ox;
    const lz = MOON_REFLECTION_CENTER.y + oz;
    const lGrp = new THREE.Group();
    lGrp.position.set(lx, WATER_LEVEL + 0.04, lz);
    const lMat = createPopUpShaderMaterial(shared, placeholderTex, {
      waveAmp: 0.045,
      waveFreq: 1.8,
      wavePhase: i * 0.9,
      misregPx: 0.0003,
      doubleSided: true,
    });
    disposables.push(lMat);
    const lMesh = new THREE.Mesh(cardGeo, lMat);
    lMesh.scale.set(lh * 1.15, lh, 1);
    lGrp.add(lMesh);
    registerBinding('lotus_bloom_sheet', {
      mesh: lMesh,
      material: lMat,
      targetHeight: lh,
      maxAspect: 1.35,
      flipX: i % 2 === 1,
    });
    sceneryGroup.add(lGrp);
    boats.push({
      group: lGrp,
      centerX: lx,
      centerZ: lz,
      rx: 0.45,
      rz: 0.35,
      speed: 0.32 + (i % 3) * 0.07,
      phase: i * 1.1,
      mesh: lMesh,
      baseWidth: lh * 1.15,
    });
  }

  // ============================================================================
  // 5. SOARING DONG HO KITES (16.5-24.5m high) + CATENARY STRINGS + KITE-FLYERS!
  //    (Combines real original kites from dh_021 & dh_039 + Diều Sáo & Diều Giấy!)
  // ============================================================================
  const kites: SoaringKiteInstance[] = [];
  const stringMat = new THREE.LineBasicMaterial({
    color: new THREE.Color(DONG_HO_PALETTE.ink),
    transparent: true,
    opacity: 0.62,
  });
  disposables.push(stringMat);

  const STRING_SEGS = 12;
  const kiteConfigs: {
    ax: number;
    az: number;
    alt: number;
    size: number;
    sp: ScenerySpriteId;
    hasBoy: boolean;
    windX: number;
    windZ: number;
    speed: number;
    phase: number;
    label: string;
    artworkId: string;
  }[] = [
    // Zone 3 - Đồng Lúa Kite Festival (around -104, -12)
    { ax: -90.0, az: 4.0, alt: 18.0, size: 4.2, sp: 'flute_kite_sheet', hasBoy: true, windX: 8.5, windZ: -5.5, speed: 0.68, phase: 0.3, label: 'Diều Sáo Đồng Lúa', artworkId: 'dh_021' },
    { ax: -116.0, az: -22.0, alt: 21.5, size: 4.0, sp: 'orig_kite_021', hasBoy: true, windX: 9.2, windZ: -4.5, speed: 0.60, phase: 1.9, label: 'Diều Cổ Mục Đồng', artworkId: 'dh_021' },
    { ax: -124.0, az: 10.0, alt: 19.5, size: 3.9, sp: 'diamond_kite_sheet', hasBoy: false, windX: 8.8, windZ: -6.0, speed: 0.74, phase: 3.4, label: 'Diều Giấy Sắc Son', artworkId: 'dh_039' },
    { ax: -84.0, az: -28.0, alt: 23.0, size: 3.8, sp: 'orig_kite_039', hasBoy: false, windX: 9.5, windZ: -5.0, speed: 0.58, phase: 4.8, label: 'Diều Sáo Cổ Bản Điệp', artworkId: 'dh_039' },
    // Zone 2 - Sân Đình Festival Kites (around 0, 0)
    { ax: -22.0, az: 22.0, alt: 19.8, size: 4.1, sp: 'flute_kite_sheet', hasBoy: true, windX: 8.0, windZ: -6.2, speed: 0.65, phase: 2.4, label: 'Diều Sáo Hội Làng', artworkId: 'dh_021' },
    { ax: 24.0, az: 20.0, alt: 22.0, size: 3.9, sp: 'diamond_kite_sheet', hasBoy: false, windX: 8.6, windZ: -5.5, speed: 0.70, phase: 5.3, label: 'Diều Giấy Sân Đình', artworkId: 'dh_039' },
    // Zone 1 - Cổng Làng Welcome Kites (around 0, 92)
    { ax: -18.0, az: 102.0, alt: 18.5, size: 4.0, sp: 'flute_kite_sheet', hasBoy: true, windX: 7.8, windZ: -5.2, speed: 0.64, phase: 1.1, label: 'Diều Sáo Đón Xuân', artworkId: 'dh_021' },
    { ax: 20.0, az: 82.0, alt: 21.0, size: 3.8, sp: 'orig_kite_021', hasBoy: false, windX: 8.2, windZ: -4.8, speed: 0.69, phase: 3.9, label: 'Diều Mục Đồng Cổng Làng', artworkId: 'dh_021' },
    // Zone 5 - Vườn Tứ Bình Spring Breeze Kite (around -66, -108)
    { ax: -48.0, az: -90.0, alt: 24.0, size: 3.9, sp: 'diamond_kite_sheet', hasBoy: false, windX: 8.5, windZ: -5.5, speed: 0.62, phase: 2.8, label: 'Diều Gió Vườn Tứ Bình', artworkId: 'dh_039' },
  ];

  for (const kc of kiteConfigs) {
    const anchorY = Math.max(WATER_LEVEL + 0.15, groundHeightAt(kc.ax, kc.az));

    // Optional village kite-flyer child (realistic 1.72m child height) holding the string!
    let boyGroup: THREE.Group | null = null;
    if (kc.hasBoy && isClearSpot(kc.ax, kc.az, 3.8)) {
      boyGroup = new THREE.Group();
      boyGroup.position.set(kc.ax, anchorY, kc.az);
      const boyMat = createPopUpShaderMaterial(shared, placeholderTex, {
        waveAmp: 0.024,
        waveFreq: 2.0,
        wavePhase: kc.phase,
        misregPx: 0.00035,
        doubleSided: true,
      });
      disposables.push(boyMat);
      const boyMesh = new THREE.Mesh(cardGeo, boyMat);
      boyMesh.scale.set(1.45, 1.72, 1);
      boyGroup.add(boyMesh);

      const boyShadow = new THREE.Mesh(shadowGeo, sharedShadowMat);
      boyShadow.position.y = 0.04;
      boyShadow.scale.set(1.25, 1, 0.65);
      boyGroup.add(boyShadow);

      registerBinding('kite_boy_sheet', {
        mesh: boyMesh,
        material: boyMat,
        shadowMesh: boyShadow,
        targetHeight: 1.72,
        maxAspect: 1.3,
      });
      sceneryGroup.add(boyGroup);
    }

    // Soaring kite card in the sky
    const kiteGroup = new THREE.Group();
    const kiteMat = createPopUpShaderMaterial(shared, placeholderTex, {
      waveAmp: 0.14,
      waveFreq: 3.6,
      wavePhase: kc.phase,
      misregPx: 0.00035,
      doubleSided: true,
    });
    disposables.push(kiteMat);

    const kiteMesh = new THREE.Mesh(centerCardGeo, kiteMat);
    kiteMesh.scale.set(kc.size, kc.size, 1);
    kiteGroup.add(kiteMesh);

    const kiteHit = new THREE.Mesh(hitGeo, hitMat);
    kiteHit.scale.set(kc.size * 1.28, kc.size * 1.28, 1);
    kiteGroup.add(kiteHit);

    registerBinding(kc.sp, {
      mesh: kiteMesh,
      material: kiteMat,
      targetHeight: kc.size,
      maxAspect: 1.75,
    });

    sceneryGroup.add(kiteGroup);

    // Dynamic catenary ink kite string (12 segments -> 13 vertices)
    const strPositions = new Float32Array((STRING_SEGS + 1) * 3);
    const strGeo = new THREE.BufferGeometry();
    const strAttr = new THREE.BufferAttribute(strPositions, 3);
    strGeo.setAttribute('position', strAttr);
    disposables.push(strGeo);

    const strLine = new THREE.Line(strGeo, stringMat);
    strLine.frustumCulled = false;
    sceneryGroup.add(strLine);

    const kiteInst: SoaringKiteInstance = {
      kiteGroup,
      kiteMesh,
      hitMesh: kiteHit,
      boyGroup,
      stringLine: strLine,
      stringPosAttr: strAttr,
      anchorX: kc.ax,
      anchorY: anchorY + (boyGroup ? 1.38 : 0.4),
      anchorZ: kc.az,
      baseHeight: kc.alt,
      orbitRx: 3.2,
      orbitRz: 2.4,
      windDirX: kc.windX,
      windDirZ: kc.windZ,
      speed: kc.speed,
      phase: kc.phase,
      swoopTimer: 0,
    };
    kites.push(kiteInst);

    interactiveProps.push({
      hitMesh: kiteHit,
      artworkId: kc.artworkId,
      labelVi: kc.label,
      interactionNoteVi: 'Cánh diều sáo Đông Hồ chao lượn đón gió đồng quê!',
      soundKind: 'chime',
      onInteract: () => {
        kiteInst.swoopTimer = 1.0;
      },
    });
  }

  // ============================================================================
  // 6. DRIFTING WOODBLOCK CLOUDS (Mây Chàm), VERMILION SUN & SOARING WHITE STORKS
  //    Spread generously across the expanded 540m sky dome!
  // ============================================================================
  const skyProps: DriftingSkyProp[] = [];

  // Vermilion Sun in Clouds floating high over Zone 4/6 horizon
  {
    const sunGrp = new THREE.Group();
    const sunMat = createPopUpShaderMaterial(shared, placeholderTex, {
      waveAmp: 0.02,
      waveFreq: 0.7,
      wavePhase: 0.5,
      misregPx: 0.0003,
      doubleSided: true,
    });
    disposables.push(sunMat);
    const sunMesh = new THREE.Mesh(centerCardGeo, sunMat);
    sunMesh.scale.set(28, 23, 1);
    sunGrp.add(sunMesh);
    sunGrp.position.set(68, 56, -210);
    registerBinding('vermilion_sun_sheet', {
      mesh: sunMesh,
      material: sunMat,
      targetHeight: 23,
      maxAspect: 1.5,
    });
    sceneryGroup.add(sunGrp);
    skyProps.push({
      group: sunGrp,
      baseX: 132,
      baseY: 62,
      baseZ: -182,
      radius: 3.2,
      speed: 0.08,
      phase: 0,
      kind: 'sun',
      mesh: sunMesh,
    });
  }

  // 12 Swirling Indigo Woodblock Clouds drifting lazily around the expanded sky ring
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + 0.35;
    const dist = 128 + (i % 3) * 34;
    const cy = 34 + (i % 4) * 6.5;
    const ch = 9.5 + (i % 3) * 2.6;

    const cGrp = new THREE.Group();
    const cMat = createPopUpShaderMaterial(shared, placeholderTex, {
      waveAmp: 0.04,
      waveFreq: 0.85,
      wavePhase: i * 1.1,
      misregPx: 0.0003,
      doubleSided: true,
    });
    disposables.push(cMat);
    const cMesh = new THREE.Mesh(centerCardGeo, cMat);
    cMesh.scale.set(ch * 1.8, ch, 1);
    cGrp.add(cMesh);

    registerBinding('indigo_cloud_sheet', {
      mesh: cMesh,
      material: cMat,
      targetHeight: ch,
      maxAspect: 2.1,
      flipX: i % 2 === 1,
    });

    sceneryGroup.add(cGrp);
    skyProps.push({
      group: cGrp,
      baseX: Math.sin(ang) * dist,
      baseY: cy,
      baseZ: Math.cos(ang) * dist,
      radius: dist,
      speed: 0.011 + (i % 3) * 0.0035,
      phase: ang,
      kind: 'cloud',
      mesh: cMesh,
    });
  }

  // 7 Flocks of White Woodblock Storks (Đàn Cò Trắng) circling above all 6 expanded zones
  const storkCenters: [number, number, number, number, number][] = [
    [-104, 21.0, -12, 34, 0.16],
    [104, 19.5, -12, 32, -0.18],
    [0, 24.5, 16, 36, 0.14],
    [-66, 22.0, -108, 30, 0.16],
    [62, 26.0, -110, 34, -0.15],
    [0, 22.5, 92, 32, 0.15],
    [-46, 25.0, -48, 38, -0.13],
  ];

  for (let i = 0; i < storkCenters.length; i++) {
    const [sx, sy, sz, sr, ssp] = storkCenters[i];
    const sGrp = new THREE.Group();
    const sMat = createPopUpShaderMaterial(shared, placeholderTex, {
      waveAmp: 0.11,
      waveFreq: 4.2,
      wavePhase: i * 1.7,
      misregPx: 0.0003,
      doubleSided: true,
    });
    disposables.push(sMat);
    const sMesh = new THREE.Mesh(centerCardGeo, sMat);
    sMesh.scale.set(5.2, 3.9, 1);
    sGrp.add(sMesh);

    registerBinding('storks_pair_sheet', {
      mesh: sMesh,
      material: sMat,
      targetHeight: 3.9,
      maxAspect: 1.65,
    });

    sceneryGroup.add(sGrp);
    skyProps.push({
      group: sGrp,
      baseX: sx,
      baseY: sy,
      baseZ: sz,
      radius: sr,
      speed: ssp,
      phase: i * 1.35,
      kind: 'stork',
      mesh: sMesh,
    });
  }

  // ============================================================================
  // ASYNC NON-BLOCKING CUTOUT EXTRACTION PIPELINE FOR ALL SCENERY SPRITES
  // ============================================================================
  let disposed = false;

  const loadAllScenerySprites = async () => {
    const mobile = isMobileOrTabletDevice();
    if (mobile) {
      await new Promise((r) => setTimeout(r, 450));
      if (disposed) return;
    }
    const entries = Object.entries(SCENERY_SPRITE_SPECS) as [ScenerySpriteId, SpriteSourceSpec][];
    // Cache loaded HTMLImageElements by URL so shared sheets decode only ONCE
    const uniqueUrls = Array.from(new Set(entries.map(([, s]) => s.url)));
    const imgByUrl = new Map<string, HTMLImageElement>();

    await Promise.all(
      uniqueUrls.map(async (url) => {
        try {
          const img = await loadHtmlImage(url);
          if (!disposed) imgByUrl.set(url, img);
        } catch {
          // Gracefully skip unavailable image
        }
      }),
    );

    if (disposed) return;

    const extracted = new Map<ScenerySpriteId, CutoutSpriteResult>();
    for (const [id, spec] of entries) {
      if (disposed) return;
      const bindings = bindingsBySprite.get(id);
      if (!bindings || bindings.length === 0) continue;
      const img = imgByUrl.get(spec.url);
      if (!img) continue;

      let tex: THREE.Texture;
      let aspect: number;
      if (spec.preExtracted) {
        // Load pre-extracted RGBA PNG directly without running runtime white-stripping CV
        tex = new THREE.Texture(img);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = mobile ? Math.min(maxAnisotropy, 4) : maxAnisotropy;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        tex.needsUpdate = true;
        aspect = (img.naturalWidth || 1) / Math.max(1, img.naturalHeight || 1);
      } else {
        const cut = extractAutoDongHoCutout(img, {
          maxDim: mobile ? Math.min(spec.maxDim, 256) : spec.maxDim,
          cropRect: spec.cropRect,
          tolerance: spec.tolerance,
          skipFrameDetection: spec.skipFrameDetection,
          maxSubjects: 1,
          clearInteriorWhite: spec.clearInteriorWhite,
        });

        tex = new THREE.CanvasTexture(cut.canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = mobile ? Math.min(maxAnisotropy, 4) : maxAnisotropy;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        aspect = cut.aspect;
        extracted.set(id, { texture: tex as THREE.CanvasTexture, aspect });
      }
      loadedTextures.push(tex);

      for (const b of bindings) {
        const clampedAsp = THREE.MathUtils.clamp(aspect, 0.35, b.maxAspect);
        const w = b.targetHeight * clampedAsp;
        b.material.uniforms.uMap.value = tex;
        b.mesh.scale.set(b.flipX ? -w : w, b.targetHeight, 1);
        if (b.shadowMesh) {
          b.shadowMesh.scale.set(w * 0.82, 1, Math.max(0.75, w * 0.32));
        }
      }

      // Yield between crops so startup stays silky 60 FPS (wider slice on mobile CPUs)
      await new Promise((r) => setTimeout(r, mobile ? 160 : 20));
    }
  };

  void loadAllScenerySprites();

  // ============================================================================
  // ZERO-ALLOCATION PER-FRAME LIVING WORLD ANIMATION LOOP
  // ============================================================================
  const update = (elapsed: number, delta: number, cameraPos: THREE.Vector3) => {
    // 1. Update soaring kites, catenary ink strings & kite-flyer boys
    for (let i = 0; i < kites.length; i++) {
      const k = kites[i];
      if (k.swoopTimer > 0) {
        k.swoopTimer = Math.max(0, k.swoopTimer - delta * 0.85);
      }

      const t = elapsed * k.speed + k.phase;
      const swoopArc = Math.sin(k.swoopTimer * Math.PI);
      const swoopDip = swoopArc * 2.4;
      const swoopLateral = Math.sin(k.swoopTimer * Math.PI * 2) * 3.0;

      // Kite boy runs gently in a playful arc below the kite
      let handX = k.anchorX;
      let handY = k.anchorY;
      let handZ = k.anchorZ;

      if (k.boyGroup) {
        const bt = elapsed * 0.65 + k.phase;
        const bx = k.anchorX + Math.cos(bt) * 1.85;
        const bz = k.anchorZ + Math.sin(bt * 1.2) * 1.35;
        const by = Math.max(WATER_LEVEL + 0.15, groundHeightAt(bx, bz));
        const runHop = Math.abs(Math.sin(elapsed * 5.2 + k.phase)) * 0.14 + swoopArc * 0.35;
        k.boyGroup.position.set(bx, by + runHop, bz);
        k.boyGroup.rotation.y = Math.atan2(cameraPos.x - bx, cameraPos.z - bz);
        handX = bx;
        handY = by + 1.38 + runHop;
        handZ = bz;
      }

      const kx = k.anchorX + k.windDirX + Math.sin(t) * k.orbitRx + swoopLateral;
      const ky =
        k.anchorY + k.baseHeight + Math.sin(t * 1.7) * 1.25 + swoopDip;
      const kz = k.anchorZ + k.windDirZ + Math.cos(t * 0.85) * k.orbitRz;

      k.kiteGroup.position.set(kx, ky, kz);
      k.kiteGroup.rotation.y = Math.atan2(cameraPos.x - kx, cameraPos.z - kz);
      k.kiteGroup.rotation.z =
        Math.sin(t * 1.3) * 0.22 + Math.cos(k.swoopTimer * Math.PI * 3) * 0.35 * k.swoopTimer;

      // Update catenary ink kite string from ground hand up to soaring kite
      const arr = k.stringPosAttr.array as Float32Array;
      for (let s = 0; s <= STRING_SEGS; s++) {
        const u = s / STRING_SEGS;
        const sag = Math.sin(u * Math.PI) * (1.35 + Math.sin(t * 1.5) * 0.25);
        const windBow = Math.sin(u * Math.PI) * 0.65;
        const idx = s * 3;
        arr[idx] = handX + (kx - handX) * u + windBow;
        arr[idx + 1] = handY + (ky - handY) * u - sag;
        arr[idx + 2] = handZ + (kz - handZ) * u;
      }
      k.stringPosAttr.needsUpdate = true;
    }

    // 2. Drifting wooden sampan & sailboats on Zone 4 Hồ Sen
    for (let i = 0; i < boats.length; i++) {
      const b = boats[i];
      const t = elapsed * b.speed + b.phase;
      const bx = b.centerX + Math.cos(t) * b.rx;
      const bz = b.centerZ + Math.sin(t) * b.rz;
      const bob = Math.sin(elapsed * 1.9 + b.phase) * 0.08;
      b.group.position.set(bx, WATER_LEVEL + 0.06 + bob, bz);
      b.group.rotation.y = Math.atan2(cameraPos.x - bx, cameraPos.z - bz);
      b.group.rotation.z = Math.sin(elapsed * 1.35 + b.phase) * 0.045;
    }

    // 3. Drifting woodblock clouds, vermilion sun & circling white storks
    for (let i = 0; i < skyProps.length; i++) {
      const p = skyProps[i];
      if (p.kind === 'cloud') {
        const ang = p.phase + elapsed * p.speed;
        const x = Math.sin(ang) * p.radius;
        const z = Math.cos(ang) * p.radius;
        const y = p.baseY + Math.sin(elapsed * 0.4 + p.phase) * 0.8;
        p.group.position.set(x, y, z);
        p.group.rotation.y = Math.atan2(cameraPos.x - x, cameraPos.z - z);
      } else if (p.kind === 'stork') {
        const ang = p.phase + elapsed * p.speed;
        const x = p.baseX + Math.cos(ang) * p.radius;
        const z = p.baseZ + Math.sin(ang) * p.radius;
        const y = p.baseY + Math.sin(elapsed * 1.3 + p.phase) * 1.1;
        p.group.position.set(x, y, z);
        p.group.rotation.y = Math.atan2(cameraPos.x - x, cameraPos.z - z);
        p.group.rotation.z = Math.sin(elapsed * 2.2 + p.phase) * 0.07;
      } else {
        // Vermilion sun gently breathing on horizon
        const y = p.baseY + Math.sin(elapsed * 0.3) * 0.6;
        p.group.position.set(p.baseX, y, p.baseZ);
        p.group.rotation.y = Math.atan2(cameraPos.x - p.baseX, cameraPos.z - p.baseZ);
      }
    }
  };

  const dispose = () => {
    disposed = true;
    loadedTextures.forEach((t) => t.dispose());
    disposables.forEach((d) => d.dispose());
  };

  return {
    sceneryGroup,
    interactiveProps,
    update,
    dispose,
  };
}
