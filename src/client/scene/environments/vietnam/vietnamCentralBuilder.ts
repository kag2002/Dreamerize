import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { buildHoiAnAncientTownComplex } from './hoiAnAncientTownBuilder';
import {
  buildMySonSanctuaryComplex,
  buildBienHoTNungComplex
} from './mySonTayNguyenBuilder';
import {
  VietnamBuilderContext,
  clamp01,
  mulberry32,
  mergeNormalized,
  applyWorldBoxUV,
  createSculptedRockGeometry,
  createArchedWallGeometry,
  createSteppedCorbelArchWallGeometry,
  createGableRoofGeometry,
  createBoatSaddleRoofGeometry,
  createVietnameseCurvedRoofGeometry,
  createHueImperialHipRoofGeometry,
  createChamTowerGeometry,
  createLotusFinialParts,
  createNotchedLotusPadGeometry,
  createBronzeIncenseTripodParts,
  createIncenseSmokeSystem,
  createRibbedLanternShellGeometry,
  createLanternCoreGeometry,
  createLanternCapGeometry,
  createWarmLightPoolMaterial,
  createWavingSilkFlagMaterial
} from './vietnamGeometryHelpers';
import {
  createSignagePlaqueMesh,
  createPiercedBalustradeParts,
  createRoofFinialSetParts,
  createCarvedDragonBalustradeParts,
  createGuardianBeastParts,
  createSculptedDeityParts,
  createHoiAnDoorEyesParts,
  createImperialUrnParts,
  createBronzeBellParts,
  createBronzeCraneOnTortoiseParts,
  createChamReliefTympanumParts,
  createUAZ469JeepParts,
  createNhaMoFolkStatueParts,
  createUmbrellaPineParts,
  createSmoothTaperedTubeGeometry,
  createSmoothDragonParts,
  createMotifBandParts,
  createShouCharacterParts,
  createLotusPetalRingParts,
  createPhoenixFinialParts,
  createCuaVongParts,
  createDoorStudGridParts,
  createBasReliefPanelParts,
  createLouverShutterParts,
  createArtDecoReliefParts,
  tagMotifIds
} from './vietnamMotifHelpers';
import {
  addStrut,
  colorizeGeometry,
  transformGeometryXZY
} from '../../vietnam/geometry/PartsBuilder';
import {
  addBox,
  addCyl,
  addCone,
  addBatteredBox,
  createHeartGeometry,
  createHexCurvedRoofGeometry,
  createNhaRongGableWallsGeometry,
  colorizeForMerge,
  createVariableTubeGeometry,
  createShrubCardCluster,
  createNhaRongRoofSplitGeometries
} from './central/helpers';
import {
  buildHueImperialCitadel,
  buildHoiAnAncientTown
} from './central/hueAndHoiAn';
import {
  buildDragonBridgeDaNang
} from './central/dragonBridgeDaNang';
import {
  buildSonDoongCave
} from './central/sonDoongCave';
import {
  buildPhongNhaGrotto
} from './central/phongNhaGrotto';
import {
  buildPoshanuTowers
} from './central/poshanuTowers';
import {
  buildDaLatLangbiang
} from './central/daLatLangbiang';



export interface VietnamCentralBuildResult {
  animatedUniforms: Array<{ uTime: { value: number }; uWindSpeed?: { value: number } }>;
}


/**
 * 9. Biển hồ T'Nưng (-455, 42 lake / -405, 42 rim): 18m-tall traditional Gia Lai Nhà Rông
 *    axe-blade thatched communal longhouse anchored at (-404, 42) (y = 14m rim) with timber deck,
 *    grounded staircase stringers + basalt rim boulders framing the 85m sapphire crater lake.
 */
/**
 * Builds all 9 Central Vietnam & Central Highlands heritage landmarks and returns animated shader uniforms.
 */
export function buildVietnamCentralLandmarks(ctx: VietnamBuilderContext): VietnamCentralBuildResult {
  const animatedUniforms: Array<{ uTime: { value: number } }> = [];

  // Shared extra materials used across Central landmarks
  const imperialGoldRoofMat = ctx.huePack?.hoangLuuLyMat ?? new THREE.MeshStandardMaterial({
    color: '#c48534',
    normalMap: ctx.pbr.darkRoof.normalMap,
    roughnessMap: ctx.pbr.darkRoof.roughnessMap,
    roughness: 0.24,
    metalness: 0.12,
    side: THREE.DoubleSide
  });
  const foliageCanopyMat = new THREE.MeshStandardMaterial({
    color: '#3a7a30',
    map: ctx.pbr.leafAtlas,
    alphaTest: 0.42,
    roughness: 0.78,
    side: THREE.DoubleSide
  });
  if (!ctx.huePack?.hoangLuuLyMat) ctx.extraMaterials.push(imperialGoldRoofMat);
  ctx.extraMaterials.push(foliageCanopyMat);

  buildHueImperialCitadel(ctx, imperialGoldRoofMat, animatedUniforms);
  buildHoiAnAncientTown(ctx, animatedUniforms);
  buildDragonBridgeDaNang(ctx, animatedUniforms);
  buildSonDoongCave(ctx, animatedUniforms, foliageCanopyMat);
  buildPhongNhaGrotto(ctx);
  buildMySonSanctuaryComplex(ctx);
  buildPoshanuTowers(ctx);
  // Removed Da Lat / Langbiang to slim Vietnam map for mobile performance.
  buildBienHoTNungComplex(ctx);

  return { animatedUniforms };
}
