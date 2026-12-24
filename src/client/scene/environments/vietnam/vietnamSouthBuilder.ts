import * as THREE from 'three';
import {
  buildIndependencePalaceComplex,
  buildNotreDameSaigonComplex
} from './saigonHeritageBuilder';
import {
  buildBenThanhMarketComplex,
  buildCaiRangFloatingMarketComplex
} from './benThanhCaiRangBuilder';
import {
  VietnamBuilderContext,
  JunkBoatMotion,
  applyWorldBoxUV,
  createArchedWallGeometry,
  createBoatSaddleRoofGeometry,
  createChamTowerGeometry,
  createGothicSpireGeometry,
  createHueImperialHipRoofGeometry,
  createRoseWindowGeometry,
  createSculptedRockGeometry,
  createVietnameseCurvedRoofGeometry,
  createRibbedLanternShellGeometry,
  createLanternCoreGeometry,
  createLanternCapGeometry,
  createWarmLightPoolMaterial,
  createWavingSilkFlagMaterial,
  createBronzeIncenseTripodParts,
  createIncenseSmokeSystem,
  mergeNormalized,
  mulberry32,
  noise2D
} from './vietnamGeometryHelpers';
import {
  createSignagePlaqueMesh,
  createPiercedBalustradeParts,
  createRoofFinialSetParts,
  createSculptedDeityParts,
  createChamReliefTympanumParts,
  createHistoricalTankParts,
  createAngularTankParts,
  createUH1HelicopterParts,
  createMangroveTreeParts,
  createGuardianBeastParts,
  createSmoothTaperedTubeGeometry,
  createRealisticAncientBanyanParts,
  createMotifBandParts,
  createBasReliefPanelParts,
  createBambooBriseSoleilParts,
  createLouverShutterParts,
  createCuaVongParts,
  createAncientStoneLanternParts,
  createLotusPetalRingParts,
  createBoatEyeParts,
  tagMotifIds
} from './vietnamMotifHelpers';
import {
  colorizeGeometry,
  createMergedMesh,
  transformGeometryXYZ
} from '../../vietnam/geometry/PartsBuilder';
import {
  transformGeo,
  makeMergedMesh,
  addBox,
  addCyl,
  addColoredBox,
  addColoredCylinder,
  createHippedRoofGeometry,
  topWidthSafe,
  addClockDial,
  clampVal,
  addColoredSphere,
  addColoredCone,
  addHeritageStreetlampParts,
  createAnimatedFountainJetMaterial
} from './south/helpers';
import {
  buildIndependencePalace,
  buildNotreDameSaigon,
  buildCuChiTunnels
} from './south/cuChiTunnels';
import {
  buildPoNagarNhaTrang
} from './south/poNagarNhaTrang';
import {
  createDuckweedTexture,
  createXuongBaLaSampanGeometry,
  buildTraSuMelaleucaForest
} from './south/traSuMelaleuca';
import {
  buildMuiCaMau
} from './south/muiCaMau';
import {
  buildPhuQuocIsland
} from './south/phuQuocIsland';
import {
  buildConDaoIsland
} from './south/conDaoIsland';



// ============================================================================
// Master Entry Point: All 10 Southern Vietnam & Islands Landmarks
// ============================================================================
export function buildVietnamSouthLandmarks(
  ctx: VietnamBuilderContext
): { southernBoats: JunkBoatMotion[] } {
  buildBenThanhMarketComplex(ctx);
  buildIndependencePalace(ctx);
  buildNotreDameSaigon(ctx);
  buildCuChiTunnels(ctx);
  buildPoNagarNhaTrang(ctx);
  const southernBoats = buildCaiRangFloatingMarketComplex(ctx);
  southernBoats.push(...buildTraSuMelaleucaForest(ctx));
  buildMuiCaMau(ctx);
  // Removed Phu Quoc island to slim Vietnam map for mobile performance.
  buildConDaoIsland(ctx);

  return { southernBoats };
}
