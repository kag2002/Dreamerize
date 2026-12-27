import * as THREE from 'three';
import { SpaceConfig } from '../../../../shared/types/space';
import { IPointOfInterest,ISpace,ISpawnPoint,IWanderBounds } from '../../ISpace';
import { WorldRuntime } from '../../framework/WorldRuntime';
import { mulberry32 } from '../../framework/math';
import type { QualityTier,WorldPerfMetrics } from '../../framework/types';
import { CinematicPipeline } from '../../postprocessing/CinematicPipeline';
import {
  LANTERN_MOON_DIR,
  createLanternInkSkyMaterial
} from '../../shaders/lanternNightShader';
import { isHeadlessRenderer } from '../../textures/hueImperialPbrTextures';
import {
  PbrTextureSet
} from '../../textures/pbrTextures';
import {
  createLanternCapGeometry,
  createRibbedLanternShellGeometry
} from '../vietnam/vietnamGeometryHelpers';
import {
  addMossyRockFoundation as addMossyRockFoundationImpl,
  buildAltarIncenseSmoke as buildAltarIncenseSmokeImpl,
  buildDistantPagodaSilhouettes as buildDistantPagodaSilhouettesImpl,
  buildEastPavilionMooringDock as buildEastPavilionMooringDockImpl,
  buildPavilionOfferingTable as buildPavilionOfferingTableImpl,
  buildPierCandleStands as buildPierCandleStandsImpl,
  buildPierCraneNeckPoles as buildPierCraneNeckPolesImpl,
  buildPierMooringPosts as buildPierMooringPostsImpl,
  buildPierTipIncenseBurner as buildPierTipIncenseBurnerImpl,
  buildPierViewingBenches as buildPierViewingBenchesImpl,
  buildPierWishingBoard as buildPierWishingBoardImpl,
  buildRearKoiSchool as buildRearKoiSchoolImpl,
  buildSubmergedCrescentReflection as buildSubmergedCrescentReflectionImpl,
  buildTeaHouseEntryArch as buildTeaHouseEntryArchImpl,
  buildWestPavilionMooringDock as buildWestPavilionMooringDockImpl,
  buildWorkshopDryingRacks as buildWorkshopDryingRacksImpl
} from './builders/atmosphereAndProps';
import {
  setAudioEnergy as setAudioEnergyImpl
} from './builders/audioReactivity';
import {
  buildBellShrineFloatingDock as buildBellShrineFloatingDockImpl,
  buildDragonLanternBarge as buildDragonLanternBargeImpl,
  buildFarHorizonMarkerPylons as buildFarHorizonMarkerPylonsImpl,
  buildFarWaterLanternKiosks as buildFarWaterLanternKiosksImpl,
  buildFloatingBellBuoys as buildFloatingBellBuoysImpl,
  buildMoonBridgeAndPavilion as buildMoonBridgeAndPavilionImpl,
  buildNightReedClusters as buildNightReedClustersImpl,
  buildPhoenixEscortBoats as buildPhoenixEscortBoatsImpl,
  buildSilhouettedSampanBoats as buildSilhouettedSampanBoatsImpl,
  buildWaterArchwayGate as buildWaterArchwayGateImpl,
  buildWaterBambooArches as buildWaterBambooArchesImpl,
  buildWaterBellShrine as buildWaterBellShrineImpl,
  buildWeepingWillowIslets as buildWeepingWillowIsletsImpl
} from './builders/bridgesShrinesAndFlora';
import {
  buildCentralZenithGoldenCrown as buildCentralZenithGoldenCrownImpl,
  buildDiagonalGateLotusProcessions as buildDiagonalGateLotusProcessionsImpl,
  buildDiagonalMirrorWaterToriiGates as buildDiagonalMirrorWaterToriiGatesImpl,
  buildDiagonalQuadrantLotusRings as buildDiagonalQuadrantLotusRingsImpl,
  buildDiagonalQuadrantStoneLanterns as buildDiagonalQuadrantStoneLanternsImpl,
  buildEastWestCeremonialBargePair as buildEastWestCeremonialBargePairImpl,
  buildEightDirectionSacredLotusRing as buildEightDirectionSacredLotusRingImpl,
  buildFarOctagonalHorizonSilkCurtain as buildFarOctagonalHorizonSilkCurtainImpl,
  buildGrandOctagonalMirrorSkyLanternPagodas as buildGrandOctagonalMirrorSkyLanternPagodasImpl,
  buildHighZenithBrassConstellation as buildHighZenithBrassConstellationImpl,
  buildInnerArchwayLotusGarlands as buildInnerArchwayLotusGarlandsImpl,
  buildInnerMirrorLakeLotusArchways as buildInnerMirrorLakeLotusArchwaysImpl,
  buildLowerHorizonWarmGoldHalo as buildLowerHorizonWarmGoldHaloImpl,
  buildMidLowBrassLanternVeil as buildMidLowBrassLanternVeilImpl,
  buildMidSkySpiralAmberLanterns as buildMidSkySpiralAmberLanternsImpl,
  buildMilestoneCelestialOctagonCanopy as buildMilestoneCelestialOctagonCanopyImpl,
  buildOctagonalPagodaSteppingStoneCauseways as buildOctagonalPagodaSteppingStoneCausewaysImpl,
  buildOuterHorizonAmberSilkRing as buildOuterHorizonAmberSilkRingImpl
} from './builders/diagonalAndOctagonalPagodas';
import {
  buildCardinalZenithHaloLanterns as buildCardinalZenithHaloLanternsImpl,
  buildDiagonalQuadrantGoldLanterns as buildDiagonalQuadrantGoldLanternsImpl,
  buildEastWestApexGoldLanterns as buildEastWestApexGoldLanternsImpl,
  buildEastWestMoonBridgeLotusDrift as buildEastWestMoonBridgeLotusDriftImpl,
  buildEastWestPierLotusStreams as buildEastWestPierLotusStreamsImpl,
  buildEastWestSanctuaryCausewaySteppingStones as buildEastWestSanctuaryCausewaySteppingStonesImpl,
  buildEastWestSanctuaryFlankBeacons as buildEastWestSanctuaryFlankBeaconsImpl,
  buildEastWestSanctuaryLanternPiers as buildEastWestSanctuaryLanternPiersImpl,
  buildEastWestSanctuaryLotusMandala as buildEastWestSanctuaryLotusMandalaImpl,
  buildEastWestSanctuaryMoonLanternBridges as buildEastWestSanctuaryMoonLanternBridgesImpl,
  buildEastWestSanctuaryViewingPlatforms as buildEastWestSanctuaryViewingPlatformsImpl,
  buildFarEastWestLotusGarland as buildFarEastWestLotusGarlandImpl,
  buildFarEastWestSilkCurtainLanterns as buildFarEastWestSilkCurtainLanternsImpl,
  buildGrandEastWestTwinLotusSanctuaries as buildGrandEastWestTwinLotusSanctuariesImpl,
  buildGrandLagoonLanternBuoys as buildGrandLagoonLanternBuoysImpl,
  buildMidHorizonEastWestBrassCrown as buildMidHorizonEastWestBrassCrownImpl,
  buildMilestoneCelestialEastWestRiver as buildMilestoneCelestialEastWestRiverImpl,
  buildNorthSouthAxisZenithLanterns as buildNorthSouthAxisZenithLanternsImpl,
  buildUpperZenithAmberSilkVeil as buildUpperZenithAmberSilkVeilImpl
} from './builders/eastWestSanctuaries';
import {
  disposeLanternNight as disposeLanternNightImpl,
  getLanternNightPointsOfInterest as getLanternNightPointsOfInterestImpl,
  updateLanternNightConfig as updateLanternNightConfigImpl,
  updateLanternNight as updateLanternNightImpl,
} from './builders/lifecycleAndUpdate';
import {
  buildAltarLotusHalo as buildAltarLotusHaloImpl,
  buildCrescentLagoonHoaDang as buildCrescentLagoonHoaDangImpl,
  buildDriftingLotusPetals as buildDriftingLotusPetalsImpl,
  buildEastCorridorHoaDang as buildEastCorridorHoaDangImpl,
  buildFarNorthLotusGarland as buildFarNorthLotusGarlandImpl,
  buildFarSouthLotusGarland as buildFarSouthLotusGarlandImpl,
  buildFloatingLotusPads as buildFloatingLotusPadsImpl,
  buildGrandBridgeChannelLotusDrift as buildGrandBridgeChannelLotusDriftImpl,
  buildHorizonFloatingHoaDang as buildHorizonFloatingHoaDangImpl,
  buildLagoonGateLotusProcession as buildLagoonGateLotusProcessionImpl,
  buildMidLagoonLotusConstellation as buildMidLagoonLotusConstellationImpl,
  buildNorthSanctuaryLotusArc as buildNorthSanctuaryLotusArcImpl,
  buildOuterFlankLotusStreams as buildOuterFlankLotusStreamsImpl,
  buildOuterLotusLanternRings as buildOuterLotusLanternRingsImpl,
  buildPierLotusReleaseStream as buildPierLotusReleaseStreamImpl,
  buildQuietLotusShrineIslet as buildQuietLotusShrineIsletImpl,
  buildSanctuaryLotusMandala as buildSanctuaryLotusMandalaImpl,
  buildSouthBridgeLotusDrift as buildSouthBridgeLotusDriftImpl,
  buildSouthFlankLotusDrifts as buildSouthFlankLotusDriftsImpl,
  buildSouthGateLotusProcession as buildSouthGateLotusProcessionImpl,
  buildSouthMoonBridgeLotusDrift as buildSouthMoonBridgeLotusDriftImpl,
  buildSouthPagodaLotusRing as buildSouthPagodaLotusRingImpl,
  buildSouthSanctuaryLotusMandala as buildSouthSanctuaryLotusMandalaImpl,
  buildWestCorridorHoaDang as buildWestCorridorHoaDangImpl,
  buildWestEastChannelHoaDang as buildWestEastChannelHoaDangImpl
} from './builders/lotusAndGarlandStreams';
import {
  buildGrandGoldenLotusSanctuaryPavilion as buildGrandGoldenLotusSanctuaryPavilionImpl,
  buildGrandSanctuaryMoonLanternBridges as buildGrandSanctuaryMoonLanternBridgesImpl,
  buildGrandSouthLotusSanctuaryPavilion as buildGrandSouthLotusSanctuaryPavilionImpl,
  buildSanctuaryCausewayLanternSteppingStones as buildSanctuaryCausewayLanternSteppingStonesImpl,
  buildSanctuaryEastWestViewingPlatforms as buildSanctuaryEastWestViewingPlatformsImpl,
  buildSanctuaryFlankLanternBeacons as buildSanctuaryFlankLanternBeaconsImpl,
  buildSanctuaryPavilionConcentricRipples as buildSanctuaryPavilionConcentricRipplesImpl,
  buildSouthCeremonialBargePair as buildSouthCeremonialBargePairImpl,
  buildSouthCeremonialBridge as buildSouthCeremonialBridgeImpl,
  buildSouthCeremonialStoneLanterns as buildSouthCeremonialStoneLanternsImpl,
  buildSouthGateSideLanternTowers as buildSouthGateSideLanternTowersImpl,
  buildSouthHorizonMirrorGate as buildSouthHorizonMirrorGateImpl,
  buildSouthSanctuaryConcentricRipples as buildSouthSanctuaryConcentricRipplesImpl,
  buildSouthSanctuaryFlankBeacons as buildSouthSanctuaryFlankBeaconsImpl,
  buildSouthSanctuaryMoonLanternBridges as buildSouthSanctuaryMoonLanternBridgesImpl,
  buildSouthSanctuarySteppingStoneCauseway as buildSouthSanctuarySteppingStoneCausewayImpl,
  buildSouthSanctuaryViewingPlatforms as buildSouthSanctuaryViewingPlatformsImpl,
  buildSouthStoneLotusDrift as buildSouthStoneLotusDriftImpl
} from './builders/northSouthSanctuaries';
import {
  batchStaticGroupsForDrawCallHygiene as batchStaticGroupsForDrawCallHygieneImpl,
  buildDeepZenithSilkConstellation as buildDeepZenithSilkConstellationImpl,
  buildMidHorizonAmberCascade as buildMidHorizonAmberCascadeImpl,
  buildOuterCardinalMirrorBellBuoys as buildOuterCardinalMirrorBellBuoysImpl,
  buildOuterRingLotusConstellation as buildOuterRingLotusConstellationImpl,
  buildShorelineConnectivityAndBays as buildShorelineConnectivityAndBaysImpl,
  buildUpperCelestialGoldArchLanterns as buildUpperCelestialGoldArchLanternsImpl,
  consolidateInstancedMeshes as consolidateInstancedMeshesImpl
} from './builders/outerConstellationsAndBatching';
import {
  addGatewayRoofWithTimberSoffit as addGatewayRoofWithTimberSoffitImpl,
  buildDiamondSkyLanterns as buildDiamondSkyLanternsImpl,
  buildFestivalHorizonShore as buildFestivalHorizonShoreImpl,
  buildFloatingHoaDangAndRipples as buildFloatingHoaDangAndRipplesImpl,
  buildHeroBrassLanternsAndReflections as buildHeroBrassLanternsAndReflectionsImpl,
  buildLanternReleaseSpirals as buildLanternReleaseSpiralsImpl,
  buildSkyLanternsAndReflections as buildSkyLanternsAndReflectionsImpl,
  buildUniversalLanternSpiritRoots as buildUniversalLanternSpiritRootsImpl,
  initSharedPbrMaterials as initSharedPbrMaterialsImpl,
  upgradeLegacyMaterials as upgradeLegacyMaterialsImpl
} from './builders/pbrAndSkyLanterns';
import {
  buildAltarSteppingStones as buildAltarSteppingStonesImpl,
  buildFloatingLotusAltar as buildFloatingLotusAltarImpl,
  buildFloatingLotusBuds as buildFloatingLotusBudsImpl,
  buildGlowingKoiSchool as buildGlowingKoiSchoolImpl,
  buildInnerSanctuaryHoaDang as buildInnerSanctuaryHoaDangImpl,
  buildLotusClusterFloats as buildLotusClusterFloatsImpl,
  buildOuterPaperCandleBoats as buildOuterPaperCandleBoatsImpl,
  buildPaperCandleBoats as buildPaperCandleBoatsImpl,
  buildPaperUmbrellaRafts as buildPaperUmbrellaRaftsImpl,
  buildPierSideLanternRaft as buildPierSideLanternRaftImpl,
  buildPierWishShrine as buildPierWishShrineImpl,
  buildRearLotusBuds as buildRearLotusBudsImpl,
  buildRearSanctuaryHoaDang as buildRearSanctuaryHoaDangImpl,
  buildStarLotusHoaDang as buildStarLotusHoaDangImpl,
  buildSteppingStoneLanternPath as buildSteppingStoneLanternPathImpl,
  buildWoodenLanternPier as buildWoodenLanternPierImpl
} from './builders/pierLotusAndBoats';
import {
  buildBargeChannelConcentricRipples as buildBargeChannelConcentricRipplesImpl,
  buildCentralLagoonMirrorStoneLanterns as buildCentralLagoonMirrorStoneLanternsImpl,
  buildCentralStoneLotusDrift as buildCentralStoneLotusDriftImpl,
  buildCeremonialLanternBellTower as buildCeremonialLanternBellTowerImpl,
  buildCeremonialLanternDrumTower as buildCeremonialLanternDrumTowerImpl,
  buildDrumBellTowerBridgeWalkways as buildDrumBellTowerBridgeWalkwaysImpl,
  buildEastViewingPavilionRaft as buildEastViewingPavilionRaftImpl,
  buildEastWestMirrorLanternArches as buildEastWestMirrorLanternArchesImpl,
  buildFloatingLotusLanternBargePair as buildFloatingLotusLanternBargePairImpl,
  buildGrandLagoonMirrorGate as buildGrandLagoonMirrorGateImpl,
  buildLanternWorkshopRaft as buildLanternWorkshopRaftImpl,
  buildOuterSanctuaryRipples as buildOuterSanctuaryRipplesImpl,
  buildQuietTeaRafts as buildQuietTeaRaftsImpl,
  buildSouthHorizonLanternPiers as buildSouthHorizonLanternPiersImpl,
  buildSouthSanctuaryLanternPagoda as buildSouthSanctuaryLanternPagodaImpl,
  buildTeaHouseBoatRaft as buildTeaHouseBoatRaftImpl,
  buildWestViewingPavilionRaft as buildWestViewingPavilionRaftImpl
} from './builders/raftsGatesAndTowers';
import {
  buildCopperSkyLanterns as buildCopperSkyLanternsImpl,
  buildDeepHorizonRisingLanterns as buildDeepHorizonRisingLanternsImpl,
  buildDeepHorizonSouthBrassCurtain as buildDeepHorizonSouthBrassCurtainImpl,
  buildDeepSkyLanternRiver as buildDeepSkyLanternRiverImpl,
  buildDeepZenithGoldDrift as buildDeepZenithGoldDriftImpl,
  buildEastWestHorizonLanterns as buildEastWestHorizonLanternsImpl,
  buildEastWestMidSkySilkLanterns as buildEastWestMidSkySilkLanternsImpl,
  buildFarCurtainSkyLanterns as buildFarCurtainSkyLanternsImpl,
  buildFarNorthSilkCurtainLanterns as buildFarNorthSilkCurtainLanternsImpl,
  buildFarSouthHorizonLanternArc as buildFarSouthHorizonLanternArcImpl,
  buildFestivalLaunchBrassLanterns as buildFestivalLaunchBrassLanternsImpl,
  buildGrandApexSkyLanterns as buildGrandApexSkyLanternsImpl,
  buildHighAltitudeGoldLanterns as buildHighAltitudeGoldLanternsImpl,
  buildHorizonCrownAmberLanterns as buildHorizonCrownAmberLanternsImpl,
  buildHorizonCrownLanterns as buildHorizonCrownLanternsImpl,
  buildHorizonGoldenVeilLanterns as buildHorizonGoldenVeilLanternsImpl,
  buildHorizonMicroGlints as buildHorizonMicroGlintsImpl,
  buildInkSkyDome as buildInkSkyDomeImpl,
  buildInnerHorizonGoldenRing as buildInnerHorizonGoldenRingImpl,
  buildInnerLagoonSilkLanterns as buildInnerLagoonSilkLanternsImpl,
  buildLowHorizonGoldenDrift as buildLowHorizonGoldenDriftImpl,
  buildLowMidBrassLanterns as buildLowMidBrassLanternsImpl,
  buildMidHighSilkLanterns as buildMidHighSilkLanternsImpl,
  buildMidHorizonAmberHaloLanterns as buildMidHorizonAmberHaloLanternsImpl,
  buildMidHorizonSilkCrown as buildMidHorizonSilkCrownImpl,
  buildMidSkyGoldenRibbonLanterns as buildMidSkyGoldenRibbonLanternsImpl,
  buildMidSkyLanternAuras as buildMidSkyLanternAurasImpl,
  buildMidZenithBrassLanterns as buildMidZenithBrassLanternsImpl,
  buildMilestoneCelestialSouthRiver as buildMilestoneCelestialSouthRiverImpl,
  buildMilestoneZenithLanternRiver as buildMilestoneZenithLanternRiverImpl,
  buildMiniBrassSkyLanterns as buildMiniBrassSkyLanternsImpl,
  buildMoonBridgeLanternTowers as buildMoonBridgeLanternTowersImpl,
  buildNorthEastWestOuterSilkLanterns as buildNorthEastWestOuterSilkLanternsImpl,
  buildNorthHorizonBrassLanterns as buildNorthHorizonBrassLanternsImpl,
  buildNorthSkyLanternCascade as buildNorthSkyLanternCascadeImpl,
  buildNorthStarlightBrassLanterns as buildNorthStarlightBrassLanternsImpl,
  buildNorthWestEastCrownLanterns as buildNorthWestEastCrownLanternsImpl,
  buildOuterWishLanterns as buildOuterWishLanternsImpl,
  buildPierEntranceLanternPosts as buildPierEntranceLanternPostsImpl,
  buildRearHorizonEmbers as buildRearHorizonEmbersImpl,
  buildRearSkyLanterns as buildRearSkyLanternsImpl,
  buildRisingEmbers as buildRisingEmbersImpl,
  buildSouthEastWestOuterBrassLanterns as buildSouthEastWestOuterBrassLanternsImpl,
  buildSouthPagodaLanternCorridor as buildSouthPagodaLanternCorridorImpl,
  buildSouthSanctuaryMirrorLanterns as buildSouthSanctuaryMirrorLanternsImpl,
  buildSouthWestEastCrownLanterns as buildSouthWestEastCrownLanternsImpl,
  buildUpperHaloGoldenSilkLanterns as buildUpperHaloGoldenSilkLanternsImpl,
  buildUpperZenithSilkLanterns as buildUpperZenithSilkLanternsImpl,
  buildWishRibbonLanterns as buildWishRibbonLanternsImpl,
  buildZenithAmberLanterns as buildZenithAmberLanternsImpl,
  buildZenithConstellationBrassLanterns as buildZenithConstellationBrassLanternsImpl,
  buildZenithCrownLanterns as buildZenithCrownLanternsImpl,
  buildZenithLanternDust as buildZenithLanternDustImpl
} from './builders/skyLanternConstellations';
import {
  buildAmbientWaterDropRipples as buildAmbientWaterDropRipplesImpl,
  buildBeaconConcentricRipples as buildBeaconConcentricRipplesImpl,
  buildBronzeWaterBraziers as buildBronzeWaterBraziersImpl,
  buildClusterRippleRings as buildClusterRippleRingsImpl,
  buildDeepSouthShimmerRibbons as buildDeepSouthShimmerRibbonsImpl,
  buildDiagonalQuadrantShimmerRibbons as buildDiagonalQuadrantShimmerRibbonsImpl,
  buildDiagonalStoneHaloRipples as buildDiagonalStoneHaloRipplesImpl,
  buildDiagonalToriiConcentricRipples as buildDiagonalToriiConcentricRipplesImpl,
  buildEastWestBargeChannelRipples as buildEastWestBargeChannelRipplesImpl,
  buildEastWestBeaconConcentricRipples as buildEastWestBeaconConcentricRipplesImpl,
  buildEastWestMoonBridgeRipples as buildEastWestMoonBridgeRipplesImpl,
  buildEastWestOuterShimmerRibbons as buildEastWestOuterShimmerRibbonsImpl,
  buildEastWestSanctuaryConcentricRipples as buildEastWestSanctuaryConcentricRipplesImpl,
  buildEastWestSanctuaryMirrorShimmerBands as buildEastWestSanctuaryMirrorShimmerBandsImpl,
  buildFarHorizonMirrorShimmerBands as buildFarHorizonMirrorShimmerBandsImpl,
  buildFarKioskRipples as buildFarKioskRipplesImpl,
  buildFarNorthShimmerRibbons as buildFarNorthShimmerRibbonsImpl,
  buildForegroundShimmerRibbons as buildForegroundShimmerRibbonsImpl,
  buildGrandGateConcentricRipples as buildGrandGateConcentricRipplesImpl,
  buildInnerArchwayConcentricRipples as buildInnerArchwayConcentricRipplesImpl,
  buildInnerLagoonMirrorShimmerRibbons as buildInnerLagoonMirrorShimmerRibbonsImpl,
  buildLandmarkConcentricRipples as buildLandmarkConcentricRipplesImpl,
  buildLandmarkWaterGlowPools as buildLandmarkWaterGlowPoolsImpl,
  buildMidLakeMirrorShimmerBands as buildMidLakeMirrorShimmerBandsImpl,
  buildMirrorWaterPlane as buildMirrorWaterPlaneImpl,
  buildOctagonalPagodaConcentricRipples as buildOctagonalPagodaConcentricRipplesImpl,
  buildOuterArchConcentricRipples as buildOuterArchConcentricRipplesImpl,
  buildOuterBellBuoyConcentricRipples as buildOuterBellBuoyConcentricRipplesImpl,
  buildOuterQuadrantMirrorShimmerVeil as buildOuterQuadrantMirrorShimmerVeilImpl,
  buildPierForegroundRipples as buildPierForegroundRipplesImpl,
  buildRearWaterFireflies as buildRearWaterFirefliesImpl,
  buildSanctuaryBeaconRipples as buildSanctuaryBeaconRipplesImpl,
  buildSanctuaryMirrorShimmerBands as buildSanctuaryMirrorShimmerBandsImpl,
  buildSanctuaryMoonBridgeRipples as buildSanctuaryMoonBridgeRipplesImpl,
  buildSouthBargeChannelRipples as buildSouthBargeChannelRipplesImpl,
  buildSouthBeaconConcentricRipples as buildSouthBeaconConcentricRipplesImpl,
  buildSouthGateConcentricRipples as buildSouthGateConcentricRipplesImpl,
  buildSouthLanternShimmerVeil as buildSouthLanternShimmerVeilImpl,
  buildSouthMoonBridgeRipples as buildSouthMoonBridgeRipplesImpl,
  buildSouthOuterShimmerRibbons as buildSouthOuterShimmerRibbonsImpl,
  buildSouthPagodaConcentricRipples as buildSouthPagodaConcentricRipplesImpl,
  buildSouthPierConcentricRipples as buildSouthPierConcentricRipplesImpl,
  buildSouthSanctuaryMirrorShimmerBands as buildSouthSanctuaryMirrorShimmerBandsImpl,
  buildSouthStoneLanternHaloRipples as buildSouthStoneLanternHaloRipplesImpl,
  buildStoneLanternHaloRipples as buildStoneLanternHaloRipplesImpl,
  buildSurfaceWaterMist as buildSurfaceWaterMistImpl,
  buildTeaHouseRipple as buildTeaHouseRippleImpl,
  buildTeaRaftRipples as buildTeaRaftRipplesImpl,
  buildViewingPlatformConcentricRipples as buildViewingPlatformConcentricRipplesImpl,
  buildWaterFireflies as buildWaterFirefliesImpl,
  buildWaterLanternGarlands as buildWaterLanternGarlandsImpl,
  buildWaterShimmerColumns as buildWaterShimmerColumnsImpl,
  buildWestEastPavilionRipples as buildWestEastPavilionRipplesImpl,
  buildWorkshopAndBridgeRipples as buildWorkshopAndBridgeRipplesImpl
} from './builders/waterRipplesAndShimmers';
export { mulberry32 };


/**
 * Analytical floor height for "Đêm Hoa Đăng & Đèn Trời" (LanternNightScene).
 * - Wooden lantern-release pier (x in [-4.5, 4.5], z in [14, 30]): y = 0.52m
 * - Arched Moon Bridge (x in [-31, -17], z in [-20.2, -15.8]): smooth arch y = 0.45..2.85m
 * - Hexagonal Water Pavilion (center x = -36, z = -18, r <= 5.2m): y = 0.62m
 * - Open mirror water surface elsewhere: y = 0.22m (gliding smoothly right above water y = 0)
 */
export function getLanternNightHeight(x: number, z: number): number {
  if (Math.abs(x) <= 4.5 && z >= 14.0 && z <= 30.0) {
    return 0.52;
  }
  // Arched Moon Bridge deck
  if (x >= -31.0 && x <= -17.0 && Math.abs(z + 18.0) <= 2.2) {
    const t = (x + 24.0) / 7.0; // -1 .. +1
    return 0.45 + Math.max(0, Math.cos(t * Math.PI * 0.5)) * 2.4;
  }
  // Hexagonal Water Pavilion deck
  const pdx = x + 36.0;
  const pdz = z + 18.0;
  if (pdx * pdx + pdz * pdz <= 5.2 * 5.2) {
    return 0.62;
  }
  return 0.22;
}

// mulberry32 re-exported from ../../framework/math

/**
 * Builds an authentic tapered paper/brass-rimmed sky lantern geometry ("Đèn Trời / Đèn Lồng Bay").
 * Local Y spans [-0.55 .. +0.55].
 */
export {
  createBrassLanternGeometry,createHoaDangGeometry,createSkyLanternGeometry,createWishRibbonLanternGeometry
} from './builders/lanternGeometry';

export class LanternNightScene implements ISpace {
  readonly id = 'space-lantern-night';
  readonly name = 'Đêm Hoa Đăng & Đèn Trời';
  readonly slug = 'lantern-night';

  /** @internal */ scene: THREE.Scene;
  /** @internal */ currentConfig: SpaceConfig | null = null;
  /** @internal */ isInitialized = false;
  public onConfigUpdate?: (config: SpaceConfig) => void;

  public get config(): SpaceConfig | null {
    return this.currentConfig;
  }

  /** @internal */ pipeline: CinematicPipeline | null = null;
  /** @internal */ boundCamera: THREE.PerspectiveCamera | null = null;
  /** @internal */ readonly worldRuntime = new WorldRuntime({
    enableDistanceCulling: false,
    enableShadowTracking: false,
    unculledExactNames: ['LanternInkSkyDome', 'LanternMirrorWater']
  });
  /** @internal */ lastDeltaTime = 0.016;
  /** @internal */ lastElapsedTime = 0;

  // Shader materials updated every frame
  /** @internal */ skyMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ waterMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ skyLanternMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ spiritRootMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ skyLanternReflMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ brassLanternMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ brassLanternReflMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ hangingLanternMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ hangingLanternReflMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ hoaDangMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ hoaDangReflMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ rippleMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ emberMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ boatWakeMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ petalMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ horizonLanternMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ horizonLanternReflMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ waterFireflyMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ lanternAuraMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ lanternAuraReflMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ koiMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ dropRippleMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ deepSkyLanternMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ deepSkyLanternReflMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ surfaceMistMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ lotusPadMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ incenseSmokeMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ wishRibbonMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ wishRibbonReflMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ shimmerColumnMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ paperBoatMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ paperBoatReflMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ spiralLanternMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ spiralLanternReflMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ landmarkRippleMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ pierLotusStreamMat: THREE.ShaderMaterial | null = null;
  /** @internal */ pierLotusStreamReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ horizonSparkMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ zenithDustMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ clusterRippleMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ altarHaloMat: THREE.ShaderMaterial | null = null;
  /** @internal */ altarHaloReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ lotusBudMat: THREE.ShaderMaterial | null = null;
  /** @internal */ lotusBudReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ miniBrassMat: THREE.ShaderMaterial | null = null;
  /** @internal */ miniBrassReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ starHoaDangMat: THREE.ShaderMaterial | null = null;
  /** @internal */ starHoaDangReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ beaconRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ diamondLanternMat: THREE.ShaderMaterial | null = null;
  /** @internal */ diamondLanternReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ pierDropRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ horizonHoaDangMat: THREE.ShaderMaterial | null = null;
  /** @internal */ horizonHoaDangReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ farKioskRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ launchBrassMat: THREE.ShaderMaterial | null = null;
  /** @internal */ launchBrassReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ innerHoaDangMat: THREE.ShaderMaterial | null = null;
  /** @internal */ innerHoaDangReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ teaRaftRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ copperLanternMat: THREE.ShaderMaterial | null = null;
  /** @internal */ copperLanternReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ workshopRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ rearHoaDangMat: THREE.ShaderMaterial | null = null;
  /** @internal */ rearHoaDangReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ teaHouseRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ rearSkyLanternMat: THREE.ShaderMaterial | null = null;
  /** @internal */ rearSkyLanternReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ rearKoiMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midAuraMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midAuraReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ rearEmberMat: THREE.ShaderMaterial | null = null;
  /** @internal */ horizonCrownMat: THREE.ShaderMaterial | null = null;
  /** @internal */ horizonCrownReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ fgShimmerMat: THREE.ShaderMaterial | null = null;
  /** @internal */ rearBudMat: THREE.ShaderMaterial | null = null;
  /** @internal */ rearBudReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ outerWishMat: THREE.ShaderMaterial | null = null;
  /** @internal */ outerWishReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ outerPaperBoatMat: THREE.ShaderMaterial | null = null;
  /** @internal */ outerPaperBoatReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midHighSilkMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midHighSilkReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ outerLotusRingMat: THREE.ShaderMaterial | null = null;
  /** @internal */ outerLotusRingReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ rearFireflyMat: THREE.ShaderMaterial | null = null;
  /** @internal */ lowMidBrassMat: THREE.ShaderMaterial | null = null;
  /** @internal */ lowMidBrassReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ outerSanctuaryRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ eastPavilionRaft: THREE.Group | null = null;
  /** @internal */ highAltGoldMat: THREE.ShaderMaterial | null = null;
  /** @internal */ highAltGoldReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ channelHoaDangMat: THREE.ShaderMaterial | null = null;
  /** @internal */ channelHoaDangReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ westPavilionRaft: THREE.Group | null = null;
  /** @internal */ farCurtainLanternMat: THREE.ShaderMaterial | null = null;
  /** @internal */ farCurtainLanternReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ eastCorridorHoaDangMat: THREE.ShaderMaterial | null = null;
  /** @internal */ eastCorridorHoaDangReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ northHorizonBrassMat: THREE.ShaderMaterial | null = null;
  /** @internal */ northHorizonBrassReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ westCorridorHoaDangMat: THREE.ShaderMaterial | null = null;
  /** @internal */ westCorridorHoaDangReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ pavilionRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ gateLotusProcMat: THREE.ShaderMaterial | null = null;
  /** @internal */ gateLotusProcReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ zenithCrownLanternMat: THREE.ShaderMaterial | null = null;
  /** @internal */ zenithCrownLanternReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ grandGateRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southSanctuaryLanternMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southSanctuaryLanternReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ northLotusArcMat: THREE.ShaderMaterial | null = null;
  /** @internal */ northLotusArcReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ northCascadeLanternMat: THREE.ShaderMaterial | null = null;
  /** @internal */ northCascadeLanternReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midLakeShimmerMat: THREE.ShaderMaterial | null = null;
  /** @internal */ eastWestHorizonLanternMat: THREE.ShaderMaterial | null = null;
  /** @internal */ eastWestHorizonLanternReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southBridgeLotusMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southBridgeLotusReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ farNorthShimmerMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southPagodaRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ deepHorizonLanternMat: THREE.ShaderMaterial | null = null;
  /** @internal */ deepHorizonLanternReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southPagodaLotusMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southPagodaLotusReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ upperZenithSilkMat: THREE.ShaderMaterial | null = null;
  /** @internal */ upperZenithSilkReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ bargeChannelRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ innerLagoonSilkMat: THREE.ShaderMaterial | null = null;
  /** @internal */ innerLagoonSilkReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ outerFlankLotusMat: THREE.ShaderMaterial | null = null;
  /** @internal */ outerFlankLotusReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ horizonVeilLanternMat: THREE.ShaderMaterial | null = null;
  /** @internal */ horizonVeilLanternReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ outerArchRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southOuterShimmerMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midZenithBrassMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midZenithBrassReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southFlankLotusMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southFlankLotusReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ nwNeCrownLanternMat: THREE.ShaderMaterial | null = null;
  /** @internal */ nwNeCrownLanternReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southPierRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ swSeCrownLanternMat: THREE.ShaderMaterial | null = null;
  /** @internal */ swSeCrownLanternReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ stoneLanternRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ centralStoneLotusMat: THREE.ShaderMaterial | null = null;
  /** @internal */ centralStoneLotusReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ outerRingAmberMat: THREE.ShaderMaterial | null = null;
  /** @internal */ outerRingAmberReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ sanctuaryMandalaMat: THREE.ShaderMaterial | null = null;
  /** @internal */ sanctuaryMandalaReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ milestoneRiverMat: THREE.ShaderMaterial | null = null;
  /** @internal */ milestoneRiverReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ sanctuaryPavRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ farNorthSilkCurtainMat: THREE.ShaderMaterial | null = null;
  /** @internal */ farNorthSilkCurtainReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ farNorthLotusGarlandMat: THREE.ShaderMaterial | null = null;
  /** @internal */ farNorthLotusGarlandReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ deepZenithGoldDriftMat: THREE.ShaderMaterial | null = null;
  /** @internal */ deepZenithGoldDriftReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ sanctuaryBeaconRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ sanctuaryMirrorShimmerMat: THREE.ShaderMaterial | null = null;
  /** @internal */ ewMidSkySilkMat: THREE.ShaderMaterial | null = null;
  /** @internal */ ewMidSkySilkReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midLagoonConstellationMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midLagoonConstellationReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ farSouthHorizonArcMat: THREE.ShaderMaterial | null = null;
  /** @internal */ farSouthHorizonArcReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ moonBridgeRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ ewOuterShimmerMat: THREE.ShaderMaterial | null = null;
  /** @internal */ grandApexLanternMat: THREE.ShaderMaterial | null = null;
  /** @internal */ grandApexLanternReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ bridgeChannelLotusMat: THREE.ShaderMaterial | null = null;
  /** @internal */ bridgeChannelLotusReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ lowHorizonDriftMat: THREE.ShaderMaterial | null = null;
  /** @internal */ lowHorizonDriftReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ viewingPlatRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southShimmerVeilMat: THREE.ShaderMaterial | null = null;
  /** @internal */ northStarlightBrassMat: THREE.ShaderMaterial | null = null;
  /** @internal */ northStarlightBrassReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southGateLotusMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southGateLotusReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midHorizonHaloMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midHorizonHaloReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southGateRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ upperHaloSilkMat: THREE.ShaderMaterial | null = null;
  /** @internal */ upperHaloSilkReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southMandalaMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southMandalaReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southCelestialRiverMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southCelestialRiverReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southSanctuaryRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southOuterBrassMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southOuterBrassReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ farSouthGarlandMat: THREE.ShaderMaterial | null = null;
  /** @internal */ farSouthGarlandReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ northOuterSilkMat: THREE.ShaderMaterial | null = null;
  /** @internal */ northOuterSilkReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southBeaconRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southSanctuaryShimmerMat: THREE.ShaderMaterial | null = null;
  /** @internal */ innerHorizonRingMat: THREE.ShaderMaterial | null = null;
  /** @internal */ innerHorizonRingReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southMoonBridgeLotusMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southMoonBridgeLotusReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midSkyRibbonLanternMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midSkyRibbonLanternReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southMoonBridgeRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ zenithConstellationMat: THREE.ShaderMaterial | null = null;
  /** @internal */ zenithConstellationReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southBargeRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midHorizonSilkCrownMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midHorizonSilkCrownReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southStoneLotusMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southStoneLotusReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ deepSouthBrassCurtainMat: THREE.ShaderMaterial | null = null;
  /** @internal */ deepSouthBrassCurtainReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southStoneHaloRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ deepSouthShimmerMat: THREE.ShaderMaterial | null = null;
  /** @internal */ nsAxisZenithMat: THREE.ShaderMaterial | null = null;
  /** @internal */ nsAxisZenithReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ ewPierLotusMat: THREE.ShaderMaterial | null = null;
  /** @internal */ ewPierLotusReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ ewApexGoldMat: THREE.ShaderMaterial | null = null;
  /** @internal */ ewApexGoldReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ ewSanctuaryMandalaMat: THREE.ShaderMaterial | null = null;
  /** @internal */ ewSanctuaryMandalaReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ ewCelestialRiverMat: THREE.ShaderMaterial | null = null;
  /** @internal */ ewCelestialRiverReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ ewSanctuaryRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ farEWSilkCurtainMat: THREE.ShaderMaterial | null = null;
  /** @internal */ farEWSilkCurtainReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ farEWLotusGarlandMat: THREE.ShaderMaterial | null = null;
  /** @internal */ farEWLotusGarlandReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ cardinalZenithHaloMat: THREE.ShaderMaterial | null = null;
  /** @internal */ cardinalZenithHaloReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ ewBeaconRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ ewSanctuaryShimmerMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midHorizonEWBrassMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midHorizonEWBrassReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ ewMoonBridgeLotusMat: THREE.ShaderMaterial | null = null;
  /** @internal */ ewMoonBridgeLotusReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ upperZenithAmberVeilMat: THREE.ShaderMaterial | null = null;
  /** @internal */ upperZenithAmberVeilReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ ewMoonBridgeRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ diagQuadGoldMat: THREE.ShaderMaterial | null = null;
  /** @internal */ diagQuadGoldReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ diagQuadLotusMat: THREE.ShaderMaterial | null = null;
  /** @internal */ diagQuadLotusReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ outerHorizonSilkRingMat: THREE.ShaderMaterial | null = null;
  /** @internal */ outerHorizonSilkRingReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ diagStoneHaloRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ diagQuadShimmerMat: THREE.ShaderMaterial | null = null;
  /** @internal */ highZenithBrassConstMat: THREE.ShaderMaterial | null = null;
  /** @internal */ highZenithBrassConstReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ diagGateLotusMat: THREE.ShaderMaterial | null = null;
  /** @internal */ diagGateLotusReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midSkySpiralAmberMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midSkySpiralAmberReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ diagToriiRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ outerQuadShimmerVeilMat: THREE.ShaderMaterial | null = null;
  /** @internal */ lowerHorizonGoldHaloMat: THREE.ShaderMaterial | null = null;
  /** @internal */ lowerHorizonGoldHaloReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ eightDirLotusRingMat: THREE.ShaderMaterial | null = null;
  /** @internal */ eightDirLotusRingReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ milestoneOctagonCanopyMat: THREE.ShaderMaterial | null = null;
  /** @internal */ milestoneOctagonCanopyReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ octPagodaRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ farOctSilkCurtainMat: THREE.ShaderMaterial | null = null;
  /** @internal */ farOctSilkCurtainReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ innerArchLotusMat: THREE.ShaderMaterial | null = null;
  /** @internal */ innerArchLotusReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ centralZenithCrownMat: THREE.ShaderMaterial | null = null;
  /** @internal */ centralZenithCrownReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ innerArchRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ innerLagoonShimmerMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midLowBrassVeilMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midLowBrassVeilReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ ewCeremonialBargePair: Array<{ group: THREE.Group; baseX: number; baseZ: number; phase: number }> = [];
  /** @internal */ ewBargeRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ deepZenithSilkConstMat: THREE.ShaderMaterial | null = null;
  /** @internal */ deepZenithSilkConstReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ outerMirrorBellBuoys: Array<{ group: THREE.Group; phase: number }> = [];
  /** @internal */ outerRingLotusConstMat: THREE.ShaderMaterial | null = null;
  /** @internal */ outerRingLotusConstReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midHorizonAmberCascadeMat: THREE.ShaderMaterial | null = null;
  /** @internal */ midHorizonAmberCascadeReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ outerBuoyRippleMat: THREE.ShaderMaterial | null = null;
  /** @internal */ farHorizonShimmerMat: THREE.ShaderMaterial | null = null;
  /** @internal */ upperCelestialArchMat: THREE.ShaderMaterial | null = null;
  /** @internal */ upperCelestialArchReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ southCeremonialBargePair: Array<{ group: THREE.Group; baseX: number; baseZ: number; phase: number }> = [];
  /** @internal */ ceremonialBargePair: Array<{ group: THREE.Group; baseX: number; baseZ: number; phase: number }> = [];
  /** @internal */ crescentHoaDangMat: THREE.ShaderMaterial | null = null;
  /** @internal */ crescentHoaDangReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ zenithAmberMat: THREE.ShaderMaterial | null = null;
  /** @internal */ zenithAmberReflMat: THREE.ShaderMaterial | null = null;
  /** @internal */ grandLagoonBuoys: Array<{ group: THREE.Group; phase: number }> = [];
  /** @internal */ workshopRaft: THREE.Group | null = null;
  /** @internal */ teaHouseRaft: THREE.Group | null = null;
  /** @internal */ quietTeaRafts: Array<{ group: THREE.Group; phase: number }> = [];
  /** @internal */ lotusClusters: Array<{ group: THREE.Group; phase: number }> = [];
  /** @internal */ umbrellaRafts: Array<{ group: THREE.Group; phase: number }> = [];
  /** @internal */ mooredRaft: THREE.Group | null = null;
  /** @internal */ phoenixBoats: Array<{ group: THREE.Group; baseZ: number; phase: number; ampX: number }> = [];
  /** @internal */ crescentRefl: THREE.Mesh | null = null;
  /** @internal */ bellBuoys: Array<{ group: THREE.Group; phase: number }> = [];
  /** @internal */ lotusAltar: THREE.Group | null = null;
  /** @internal */ dragonBarge: THREE.Group | null = null;

  // Gentle gliding boats & pier lanterns
  /** @internal */ boatGroups: Array<{
    group: THREE.Group;
    oar: THREE.Object3D;
    baseX: number;
    baseZ: number;
    orbitRx: number;
    orbitRz: number;
    speed: number;
    phase: number;
  }> = [];
  /** @internal */ warmLights: THREE.PointLight[] = [];
  /** @internal */ warmLightBaseIntensities: number[] = [];
  /** @internal */ envRenderTarget: THREE.WebGLRenderTarget | null = null;
  /** @internal */ pbrSets: PbrTextureSet[] = [];
  /** @internal */ sharedShaderMats: THREE.ShaderMaterial[] = [];
  /** @internal */ sharedMatSet = new Set<THREE.Material>();
  /** @internal */ sharedMats: {
    wetPierWood: THREE.MeshStandardMaterial;
    carvedTimber: THREE.MeshStandardMaterial;
    soffitTimber: THREE.MeshStandardMaterial;
    pagodaRoof: THREE.MeshStandardMaterial;
    pagodaRoofOuter: THREE.MeshStandardMaterial;
    darkRidgeTile: THREE.MeshStandardMaterial;
    stoneMasonry: THREE.MeshStandardMaterial;
    mossyRock: THREE.MeshStandardMaterial;
    burnishedBrass: THREE.MeshStandardMaterial;
    shoreSilhouette: THREE.MeshStandardMaterial;
    foliageNight: THREE.MeshStandardMaterial;
    silkAmber: THREE.ShaderMaterial;
    silkCrimson: THREE.ShaderMaterial;
    silkIvory: THREE.ShaderMaterial;
    silkGold: THREE.ShaderMaterial;
    halo: THREE.ShaderMaterial;
    recessedWindow: THREE.ShaderMaterial;
    sanctuaryWindow: THREE.ShaderMaterial;
    waterReflColumn: THREE.ShaderMaterial;
    parasol: THREE.ShaderMaterial;
    horizonMountain: THREE.ShaderMaterial;
  } | null = null;

  constructor() {
    this.scene = new THREE.Scene();
  }

  public getPipeline(): CinematicPipeline | null {
    return this.pipeline;
  }

  public getQualityTier(): QualityTier {
    return this.worldRuntime.getQualityTier();
  }

  public setQualityTier(tier: QualityTier): void {
    this.worldRuntime.setQualityTier(tier);
  }

  public getPerfMetrics(): WorldPerfMetrics {
    return this.worldRuntime.getPerfMetrics();
  }

  public getScene(): THREE.Scene {
    return this.scene;
  }

  public async init(
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
    config?: SpaceConfig
  ): Promise<void> {
    if (this.isInitialized) {
      this.dispose();
      this.scene = new THREE.Scene();
    }
    this.boundCamera = camera ?? null;

    this.currentConfig = {
      fog: {
        type: 'exp2',
        color: config?.fog?.color ?? '#140601',
        density: config?.fog?.density ?? 0.0014
      },
      sky: {
        type: 'lantern_ink_night',
        topColor: config?.sky?.topColor ?? '#03081a',
        bottomColor: config?.sky?.bottomColor ?? '#010103',
        horizonColor: config?.sky?.horizonColor ?? '#3b1908',
        swirlSpeed: config?.sky?.swirlSpeed ?? 0.6,
        starDensity: config?.sky?.starDensity ?? 0.7
      },
      wind: {
        speed: config?.wind?.speed ?? 0.8,
        direction: config?.wind?.direction ?? [0.6, 0.2, -0.4],
        gustiness: config?.wind?.gustiness ?? 0.2,
        swayIntensity: config?.wind?.swayIntensity ?? 0.65
      },
      lighting: {
        ambient: {
          color: config?.lighting?.ambient?.color ?? '#2a1204',
          intensity: config?.lighting?.ambient?.intensity ?? 0.16
        },
        directional: {
          color: config?.lighting?.directional?.color ?? '#ff9234',
          intensity: config?.lighting?.directional?.intensity ?? 0.34,
          position: config?.lighting?.directional?.position ?? [28, 56, -86],
          castShadow: false
        },
        pointLights: config?.lighting?.pointLights ?? [
          { color: '#ff6e0c', intensity: 16.0, distance: 36, position: [0, 3.4, 18.5] },
          { color: '#ff700e', intensity: 12.5, distance: 34, position: [-24, 4.0, -18.0] },
          { color: '#ff700e', intensity: 12.5, distance: 34, position: [28, 4.5, -22.0] },
          { color: '#ff7410', intensity: 14.0, distance: 38, position: [0, 5.2, -56.0] },
          { color: '#ff8418', intensity: 32.0, distance: 62, position: [0, 12.0, -76.0] }
        ]
      },
      shaders: config?.shaders ?? {},
      audio: {
        trackId: config?.audio?.trackId ?? 'lantern-night-ambient',
        name: config?.audio?.name ?? 'Đêm Hoa Đăng',
        sourceUrl: config?.audio?.sourceUrl ?? '/music/lantern-night/paper_lanterns_at_midnight.m4a',
        playlist: config?.audio?.playlist?.length
          ? config.audio.playlist
          : [
              '/music/lantern-night/amber_lanterns_on_the_lake.m4a',
              '/music/lantern-night/amber_lanterns_on_the_river.m4a',
              '/music/lantern-night/amber_sky_procession.m4a',
              '/music/lantern-night/constellation_of_ember.m4a',
              '/music/lantern-night/crimson_lanterns_on_the_canal.m4a',
              '/music/lantern-night/drifting_amber_sky.m4a',
              '/music/lantern-night/floating_paper_light.m4a',
              '/music/lantern-night/floating_wish_nocturne.m4a',
              '/music/lantern-night/golden_festival_stillness.m4a',
              '/music/lantern-night/indigo_canal_reflection.m4a',
              '/music/lantern-night/lantern_night_finale.m4a',
              '/music/lantern-night/lanterns_at_dusk.m4a',
              '/music/lantern-night/lanterns_by_the_water.m4a',
              '/music/lantern-night/lanterns_drift_at_midnight.m4a',
              '/music/lantern-night/lanterns_drifting_home.m4a',
              '/music/lantern-night/lanterns_on_still_water.m4a',
              '/music/lantern-night/lanterns_on_the_canal.m4a',
              '/music/lantern-night/lanterns_on_the_midnight_lake.m4a',
              '/music/lantern-night/lanterns_on_the_midnight_river.m4a',
              '/music/lantern-night/lanterns_on_the_pond.m4a',
              '/music/lantern-night/lanterns_on_the_still_water.m4a',
              '/music/lantern-night/lanterns_on_the_stream.m4a',
              '/music/lantern-night/lanterns_on_the_tide.m4a',
              '/music/lantern-night/lanterns_upon_the_water.m4a',
              '/music/lantern-night/midnight_lantern_harbor.m4a',
              '/music/lantern-night/paper_lantern_drift.m4a',
              '/music/lantern-night/paper_lantern_pier.m4a',
              '/music/lantern-night/paper_lanterns_at_midnight.m4a',
              '/music/lantern-night/paper_moons_over_the_lake.m4a',
              '/music/lantern-night/river_glow_lullaby.m4a',
              '/music/lantern-night/river_of_paper_light.m4a',
              '/music/lantern-night/silver_light_on_quiet_water.m4a',
              '/music/lantern-night/still_water_at_dusk.m4a',
              '/music/lantern-night/warm_silk_lantern_breeze.m4a',
              '/music/lantern-night/where_the_water_sleeps.m4a',
              '/music/starry-night-horizon.mp3',
            ],
        shuffle: config?.audio?.shuffle ?? true,
        defaultVolume: config?.audio?.defaultVolume ?? 0.68,
        loop: config?.audio?.loop ?? true,
        ambientType: config?.audio?.ambientType ?? 'audio_buffer',
        reverb: config?.audio?.reverb ?? { decay: 3.2, wet: 0.36 }
      },
      camera: {
        spawnPosition: config?.camera?.spawnPosition ?? [0, 2.15, 22],
        lookAt: config?.camera?.lookAt ?? [0, 5.2, -32],
        fov: config?.camera?.fov ?? 60,
        moveSpeed: config?.camera?.moveSpeed ?? 5.5,
        wanderSpeed: config?.camera?.wanderSpeed ?? 1.4,
        wanderRadius: config?.camera?.wanderRadius ?? 95,
        wanderWaypoints: config?.camera?.wanderWaypoints ?? [
          [0, 2.2, 22],
          [-16, 1.8, 4],
          [18, 3.2, -16],
          [0, 7.5, -36]
        ],
        heightOffset: config?.camera?.heightOffset ?? 1.65
      }
    };

    // 1. Preserve exact scene.background hex ('010103') while rendering rich midnight-indigo/amber sky over it
    this.scene.background = new THREE.Color('#010103');
    this.scene.fog = new THREE.FogExp2(this.currentConfig.fog.color, this.currentConfig.fog.density);

    const headless = isHeadlessRenderer(renderer);
    const texSize = headless ? 64 : 512;
    this.initSharedPbrMaterials(renderer, texSize);
    if (!headless && renderer) {
      this.buildNightSkyPmremEnvironment(renderer);
    }

    // 2. Cool Moonlight Rim + Warm Amber Water Bounce & Local Lantern Illumination
    const amb = new THREE.AmbientLight(
      this.currentConfig.lighting.ambient.color,
      this.currentConfig.lighting.ambient.intensity
    );
    this.scene.add(amb);

    const hemi = new THREE.HemisphereLight('#5c2408', '#1c0902', 0.28);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(
      this.currentConfig.lighting.directional.color,
      this.currentConfig.lighting.directional.intensity
    );
    dir.position.set(...this.currentConfig.lighting.directional.position);
    this.scene.add(dir);

    const frontBounce = new THREE.DirectionalLight('#ff6a0c', 0.62);
    frontBounce.position.set(-16, 12, 46);
    this.scene.add(frontBounce);

    this.warmLights = [];
    this.warmLightBaseIntensities = [];
    for (const pl of this.currentConfig.lighting.pointLights) {
      const light = new THREE.PointLight(pl.color, pl.intensity, pl.distance, 1.25);
      light.position.set(...pl.position);
      this.scene.add(light);
      this.warmLights.push(light);
      this.warmLightBaseIntensities.push(pl.intensity);
    }

    // 3. Build Core World Layers
    this.buildInkSkyDome();
    this.buildMirrorWaterPlane();
    this.buildWaterShimmerColumns();
    this.buildForegroundShimmerRibbons();
    this.buildSkyLanternsAndReflections();
    this.buildHeroBrassLanternsAndReflections();
    this.buildMiniBrassSkyLanterns();
    this.buildDiamondSkyLanterns();
    this.buildFestivalLaunchBrassLanterns();
    this.buildCopperSkyLanterns();
    this.buildRearSkyLanterns();
    this.buildMidSkyLanternAuras();
    this.buildHorizonCrownLanterns();
    this.buildMidHighSilkLanterns();
    this.buildLowMidBrassLanterns();
    this.buildHighAltitudeGoldLanterns();
    this.buildFarCurtainSkyLanterns();
    this.buildWishRibbonLanterns();
    this.buildOuterWishLanterns();
    this.buildLanternReleaseSpirals();
    this.buildDeepSkyLanternRiver();
    this.buildZenithLanternDust();
    this.buildFestivalHorizonShore();
    this.buildFloatingHoaDangAndRipples();
    this.buildLotusClusterFloats();
    this.buildPierLotusReleaseStream();
    this.buildPaperCandleBoats();
    this.buildOuterPaperCandleBoats();
    this.buildFloatingLotusPads();
    this.buildGlowingKoiSchool();
    this.buildRearKoiSchool();
    this.buildAmbientWaterDropRipples();
    this.buildPierForegroundRipples();
    this.buildSurfaceWaterMist();
    this.buildRisingEmbers();
    this.buildHorizonMicroGlints();
    this.buildRearHorizonEmbers();
    this.buildDriftingLotusPetals();
    this.buildWaterFireflies();
    this.buildRearWaterFireflies();
    this.buildWoodenLanternPier();
    this.buildPierMooringPosts();
    this.buildPierCandleStands();
    this.buildPierCraneNeckPoles();
    this.buildPierSideLanternRaft();
    this.buildPierWishShrine();
    this.buildPierWishingBoard();
    this.buildPierTipIncenseBurner();
    this.buildPierEntranceLanternPosts();
    this.buildPierViewingBenches();
    this.buildSteppingStoneLanternPath();
    this.buildAltarSteppingStones();
    this.buildPaperUmbrellaRafts();
    this.buildFloatingLotusAltar();
    this.buildAltarLotusHalo();
    this.buildFloatingLotusBuds();
    this.buildStarLotusHoaDang();
    this.buildHorizonFloatingHoaDang();
    this.buildInnerSanctuaryHoaDang();
    this.buildRearSanctuaryHoaDang();
    this.buildRearLotusBuds();
    this.buildOuterLotusLanternRings();
    this.buildWestEastChannelHoaDang();
    this.buildEastCorridorHoaDang();
    this.buildAltarIncenseSmoke();
    this.buildMoonBridgeAndPavilion();
    this.buildMoonBridgeLanternTowers();
    this.buildPavilionOfferingTable();
    this.buildWaterLanternGarlands();
    this.buildWaterBambooArches();
    this.buildWaterArchwayGate();
    this.buildWaterBellShrine();
    this.buildBellShrineFloatingDock();
    this.buildQuietLotusShrineIslet();
    this.buildWeepingWillowIslets();
    this.buildNightReedClusters();
    this.buildDistantPagodaSilhouettes();
    this.buildFarHorizonMarkerPylons();
    this.buildFarWaterLanternKiosks();
    this.buildBeaconConcentricRipples();
    this.buildFarKioskRipples();
    this.buildTeaRaftRipples();
    this.buildWorkshopAndBridgeRipples();
    this.buildTeaHouseRipple();
    this.buildOuterSanctuaryRipples();
    this.buildFloatingBellBuoys();
    this.buildBronzeWaterBraziers();
    this.buildLandmarkConcentricRipples();
    this.buildClusterRippleRings();
    this.buildLandmarkWaterGlowPools();
    this.buildSilhouettedSampanBoats();
    this.buildDragonLanternBarge();
    this.buildPhoenixEscortBoats();
    this.buildQuietTeaRafts();
    this.buildLanternWorkshopRaft();
    this.buildWorkshopDryingRacks();
    this.buildTeaHouseBoatRaft();
    this.buildTeaHouseEntryArch();
    this.buildEastViewingPavilionRaft();
    this.buildEastPavilionMooringDock();
    this.buildWestViewingPavilionRaft();
    this.buildWestPavilionMooringDock();
    this.buildWestCorridorHoaDang();
    this.buildWestEastPavilionRipples();
    this.buildNorthHorizonBrassLanterns();
    this.buildGrandLagoonLanternBuoys();
    this.buildCrescentLagoonHoaDang();
    this.buildZenithAmberLanterns();
    this.buildGrandLagoonMirrorGate();
    this.buildLagoonGateLotusProcession();
    this.buildZenithCrownLanterns();
    this.buildGrandGateConcentricRipples();
    this.buildSouthSanctuaryMirrorLanterns();
    this.buildCeremonialLanternBellTower();
    this.buildCeremonialLanternDrumTower();
    this.buildNorthSanctuaryLotusArc();
    this.buildNorthSkyLanternCascade();
    this.buildSouthCeremonialBridge();
    this.buildSouthBridgeLotusDrift();
    this.buildFarNorthShimmerRibbons();
    this.buildMidLakeMirrorShimmerBands();
    this.buildDrumBellTowerBridgeWalkways();
    this.buildEastWestHorizonLanterns();
    this.buildSouthSanctuaryLanternPagoda();
    this.buildSouthPagodaConcentricRipples();
    this.buildDeepHorizonRisingLanterns();
    this.buildFloatingLotusLanternBargePair();
    this.buildSouthPagodaLotusRing();
    this.buildUpperZenithSilkLanterns();
    this.buildSouthPagodaLanternCorridor();
    this.buildBargeChannelConcentricRipples();
    this.buildInnerLagoonSilkLanterns();
    this.buildEastWestMirrorLanternArches();
    this.buildOuterFlankLotusStreams();
    this.buildHorizonGoldenVeilLanterns();
    this.buildOuterArchConcentricRipples();
    this.buildSouthOuterShimmerRibbons();
    this.buildMidZenithBrassLanterns();
    this.buildSouthHorizonLanternPiers();
    this.buildSouthFlankLotusDrifts();
    this.buildNorthWestEastCrownLanterns();
    this.buildSouthPierConcentricRipples();
    this.buildSouthWestEastCrownLanterns();
    this.buildCentralLagoonMirrorStoneLanterns();
    this.buildStoneLanternHaloRipples();
    this.buildCentralStoneLotusDrift();
    this.buildHorizonCrownAmberLanterns();
    this.buildGrandGoldenLotusSanctuaryPavilion();
    this.buildSanctuaryLotusMandala();
    this.buildMilestoneZenithLanternRiver();
    this.buildSanctuaryPavilionConcentricRipples();
    this.buildSanctuaryCausewayLanternSteppingStones();
    this.buildFarNorthSilkCurtainLanterns();
    this.buildSanctuaryFlankLanternBeacons();
    this.buildFarNorthLotusGarland();
    this.buildDeepZenithGoldDrift();
    this.buildSanctuaryBeaconRipples();
    this.buildSanctuaryMirrorShimmerBands();
    this.buildEastWestMidSkySilkLanterns();
    this.buildGrandSanctuaryMoonLanternBridges();
    this.buildMidLagoonLotusConstellation();
    this.buildFarSouthHorizonLanternArc();
    this.buildSanctuaryMoonBridgeRipples();
    this.buildEastWestOuterShimmerRibbons();
    this.buildGrandApexSkyLanterns();
    this.buildSanctuaryEastWestViewingPlatforms();
    this.buildGrandBridgeChannelLotusDrift();
    this.buildLowHorizonGoldenDrift();
    this.buildViewingPlatformConcentricRipples();
    this.buildSouthLanternShimmerVeil();
    this.buildNorthStarlightBrassLanterns();
    this.buildSouthHorizonMirrorGate();
    this.buildSouthGateLotusProcession();
    this.buildMidHorizonAmberHaloLanterns();
    this.buildSouthGateConcentricRipples();
    this.buildSouthGateSideLanternTowers();
    this.buildUpperHaloGoldenSilkLanterns();
    this.buildGrandSouthLotusSanctuaryPavilion();
    this.buildSouthSanctuaryLotusMandala();
    this.buildMilestoneCelestialSouthRiver();
    this.buildSouthSanctuaryConcentricRipples();
    this.buildSouthSanctuarySteppingStoneCauseway();
    this.buildSouthEastWestOuterBrassLanterns();
    this.buildSouthSanctuaryFlankBeacons();
    this.buildFarSouthLotusGarland();
    this.buildNorthEastWestOuterSilkLanterns();
    this.buildSouthBeaconConcentricRipples();
    this.buildSouthSanctuaryMirrorShimmerBands();
    this.buildInnerHorizonGoldenRing();
    this.buildSouthSanctuaryMoonLanternBridges();
    this.buildSouthMoonBridgeLotusDrift();
    this.buildMidSkyGoldenRibbonLanterns();
    this.buildSouthSanctuaryViewingPlatforms();
    this.buildSouthMoonBridgeRipples();
    this.buildZenithConstellationBrassLanterns();
    this.buildSouthCeremonialBargePair();
    this.buildSouthBargeChannelRipples();
    this.buildMidHorizonSilkCrown();
    this.buildSouthCeremonialStoneLanterns();
    this.buildSouthStoneLotusDrift();
    this.buildDeepHorizonSouthBrassCurtain();
    this.buildSouthStoneLanternHaloRipples();
    this.buildDeepSouthShimmerRibbons();
    this.buildNorthSouthAxisZenithLanterns();
    this.buildEastWestSanctuaryLanternPiers();
    this.buildEastWestPierLotusStreams();
    this.buildEastWestApexGoldLanterns();
    this.buildGrandEastWestTwinLotusSanctuaries();
    this.buildEastWestSanctuaryLotusMandala();
    this.buildMilestoneCelestialEastWestRiver();
    this.buildEastWestSanctuaryConcentricRipples();
    this.buildEastWestSanctuaryCausewaySteppingStones();
    this.buildFarEastWestSilkCurtainLanterns();
    this.buildEastWestSanctuaryFlankBeacons();
    this.buildFarEastWestLotusGarland();
    this.buildCardinalZenithHaloLanterns();
    this.buildEastWestBeaconConcentricRipples();
    this.buildEastWestSanctuaryMirrorShimmerBands();
    this.buildMidHorizonEastWestBrassCrown();
    this.buildEastWestSanctuaryMoonLanternBridges();
    this.buildEastWestMoonBridgeLotusDrift();
    this.buildUpperZenithAmberSilkVeil();
    this.buildEastWestSanctuaryViewingPlatforms();
    this.buildEastWestMoonBridgeRipples();
    this.buildDiagonalQuadrantGoldLanterns();
    this.buildDiagonalQuadrantStoneLanterns();
    this.buildDiagonalQuadrantLotusRings();
    this.buildOuterHorizonAmberSilkRing();
    this.buildDiagonalStoneHaloRipples();
    this.buildDiagonalQuadrantShimmerRibbons();
    this.buildHighZenithBrassConstellation();
    this.buildDiagonalMirrorWaterToriiGates();
    this.buildDiagonalGateLotusProcessions();
    this.buildMidSkySpiralAmberLanterns();
    this.buildDiagonalToriiConcentricRipples();
    this.buildOuterQuadrantMirrorShimmerVeil();
    this.buildLowerHorizonWarmGoldHalo();
    this.buildGrandOctagonalMirrorSkyLanternPagodas();
    this.buildEightDirectionSacredLotusRing();
    this.buildMilestoneCelestialOctagonCanopy();
    this.buildOctagonalPagodaConcentricRipples();
    this.buildOctagonalPagodaSteppingStoneCauseways();
    this.buildFarOctagonalHorizonSilkCurtain();
    this.buildInnerMirrorLakeLotusArchways();
    this.buildInnerArchwayLotusGarlands();
    this.buildCentralZenithGoldenCrown();
    this.buildInnerArchwayConcentricRipples();
    this.buildInnerLagoonMirrorShimmerRibbons();
    this.buildMidLowBrassLanternVeil();
    this.buildEastWestCeremonialBargePair();
    this.buildEastWestBargeChannelRipples();
    this.buildDeepZenithSilkConstellation();
    this.buildOuterCardinalMirrorBellBuoys();
    this.buildOuterRingLotusConstellation();
    this.buildMidHorizonAmberCascade();
    this.buildOuterBellBuoyConcentricRipples();
    this.buildFarHorizonMirrorShimmerBands();
    this.buildUpperCelestialGoldArchLanterns();
    this.buildSubmergedCrescentReflection();

    // 3b. Upgrade any legacy placeholder flat-glow / dark materials across outer wave layers
    this.upgradeLegacyMaterials();

    // 3c. Wave 6 Upgrade: 360° Shoreline Connectivity, Bay Enrichments, Moored Boats & Global Draw-Call / Instancing Optimization
    this.buildShorelineConnectivityAndBays();
    this.batchStaticGroupsForDrawCallHygiene();
    this.consolidateInstancedMeshes();
    this.buildUniversalLanternSpiritRoots();

    // 4. HDR Cinematic Post-Processing (blazing molten-gold Yi Peng halo with crisp pitch-black sky)
    if (renderer && typeof renderer.getSize === 'function') {
      this.pipeline = new CinematicPipeline(renderer, this.scene, camera, {
        defaultStyle: 'natural',
        bloomStrength: 0.56,
        bloomRadius: 0.36,
        bloomThreshold: 0.98
      });
    }

    this.worldRuntime.attach({
      scene: this.scene,
      renderer,
      camera,
      directionalLight: dir,
      pipeline: this.pipeline,
      fallbackFocusPos: this.getSpawnPoint().position
    });

    this.isInitialized = true;
  }

  /** @internal */ initSharedPbrMaterials(renderer: THREE.WebGLRenderer, texSize: number): void { return initSharedPbrMaterialsImpl.call(this, renderer, texSize); }

  /** @internal */ buildNightSkyPmremEnvironment(renderer: THREE.WebGLRenderer): void {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();
      const envGeo = new THREE.SphereGeometry(40, 24, 14);
      const envMat = createLanternInkSkyMaterial();
      envScene.add(new THREE.Mesh(envGeo, envMat));

      const moonProxyGeo = new THREE.SphereGeometry(3.2, 12, 8);
      const moonProxyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.45, 2.0) });
      const moonProxy = new THREE.Mesh(moonProxyGeo, moonProxyMat);
      moonProxy.position.copy(LANTERN_MOON_DIR).multiplyScalar(28);
      envScene.add(moonProxy);

      const amberProxyGeo = new THREE.SphereGeometry(6.5, 10, 8);
      const amberProxyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.75, 0.25) });
      const amberProxy = new THREE.Mesh(amberProxyGeo, amberProxyMat);
      amberProxy.position.set(0, 2.5, -24);
      envScene.add(amberProxy);

      this.envRenderTarget = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = 0.68;

      envGeo.dispose();
      envMat.dispose();
      moonProxyGeo.dispose();
      moonProxyMat.dispose();
      amberProxyGeo.dispose();
      amberProxyMat.dispose();
      pmrem.dispose();
    } catch {
      // Safe fallback when running without WebGL context
    }
  }

  /** @internal */ createSilkLanternUnit(
    radius: number,
    height: number,
    profile: 'pumpkin' | 'garlic' | 'diamond' | 'cylinder',
    mat: THREE.Material,
    includeHalo = true
  ): THREE.Group {
    const g = new THREE.Group();
    const shellGeo = createRibbedLanternShellGeometry(radius, height, 10, 6, profile);
    const shell = new THREE.Mesh(shellGeo, mat);
    g.add(shell);

    const capGeo = createLanternCapGeometry(radius, height, true);
    const cap = new THREE.Mesh(capGeo, this.sharedMats?.burnishedBrass ?? mat);
    g.add(cap);

    if (includeHalo && this.sharedMats) {
      const haloGeo = new THREE.SphereGeometry(Math.max(radius, height * 0.5) * 2.1, 16, 12);
      const haloMesh = new THREE.Mesh(haloGeo, this.sharedMats.halo);
      haloMesh.renderOrder = 4;
      g.add(haloMesh);
    }
    return g;
  }

  /** @internal */ createRecessedLatticeWindowGroup(
    width: number,
    height: number,
    cols = 4,
    rows = 3,
    winMatOverride?: THREE.Material
  ): THREE.Group {
    const g = new THREE.Group();
    const timberMat = this.sharedMats?.carvedTimber ?? new THREE.MeshStandardMaterial({ color: '#7c4b2c' });
    const winMat = winMatOverride ?? this.sharedMats?.recessedWindow ?? new THREE.MeshBasicMaterial({ color: '#ffae44' });

    // Dark recessed interior backing + glowing translucent paper pane
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), winMat);
    pane.position.z = -0.04;
    g.add(pane);

    // Outer 3D timber frame (top, bottom sill, left & right jambs)
    const frameThick = 0.075;
    const frameDepth = 0.14;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(width + frameThick * 2, frameThick, frameDepth), timberMat);
    topBar.position.set(0, height * 0.5 + frameThick * 0.5, 0);
    g.add(topBar);

    const botSill = new THREE.Mesh(new THREE.BoxGeometry(width + frameThick * 2.6, frameThick * 1.15, frameDepth * 1.45), timberMat);
    botSill.position.set(0, -height * 0.5 - frameThick * 0.5, 0.02);
    g.add(botSill);

    for (const sx of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(frameThick, height, frameDepth), timberMat);
      jamb.position.set(sx * (width * 0.5 + frameThick * 0.5), 0, 0);
      g.add(jamb);
    }

    // 3D wooden lattice mullions across the glowing window pane
    const mullionThick = 0.032;
    const vGeo = new THREE.BoxGeometry(mullionThick, height, 0.045);
    for (let c = 1; c < cols; c++) {
      const m = new THREE.Mesh(vGeo, timberMat);
      m.position.set(-width * 0.5 + (c / cols) * width, 0, -0.01);
      g.add(m);
    }
    const hGeo = new THREE.BoxGeometry(width, mullionThick, 0.045);
    for (let r = 1; r < rows; r++) {
      const m = new THREE.Mesh(hGeo, timberMat);
      m.position.set(0, -height * 0.5 + (r / rows) * height, -0.01);
      g.add(m);
    }
    return g;
  }

  /** @internal */ addGatewayRoofWithTimberSoffit(
    parent: THREE.Group,
    baseW: number,
    baseD: number,
    topW: number,
    topD: number,
    roofH: number,
    flare: number,
    yBase: number,
    zPos: number,
    rafterCount = 11
  ): void { return addGatewayRoofWithTimberSoffitImpl.call(this, parent, baseW, baseD, topW, topD, roofH, flare, yBase, zPos, rafterCount); }

  /** @internal */ addMossyRockFoundation(parent: THREE.Group, x: number, z: number, radius: number, count = 6, seed = 42): void { return addMossyRockFoundationImpl.call(this, parent, x, z, radius, count, seed); }

  /** @internal */ upgradeLegacyMaterials(): void { return upgradeLegacyMaterialsImpl.call(this); }

  /** @internal */ buildInkSkyDome(): void { return buildInkSkyDomeImpl.call(this); }

  /** @internal */ buildMirrorWaterPlane(): void { return buildMirrorWaterPlaneImpl.call(this); }

  /**
   * Wave 11: 16 Undulating Vertical Golden Shimmer Columns across the black mirror water,
   * echoing the broken liquid-gold reflection streaks of dense night lantern releases.
   */
  /** @internal */ buildWaterShimmerColumns(): void { return buildWaterShimmerColumnsImpl.call(this); }

  /**
   * Wave 31: 16 Foreground-to-Midground Undulating Golden Shimmer Ribbons (z = -6..-26)
   * Bringing delicate liquid-gold wave reflections right up toward the Release Pier.
   */
  /** @internal */ buildForegroundShimmerRibbons(): void { return buildForegroundShimmerRibbonsImpl.call(this); }

  /** @internal */ buildSkyLanternsAndReflections(): void { return buildSkyLanternsAndReflectionsImpl.call(this); }

  /** @internal */ buildHeroBrassLanternsAndReflections(): void { return buildHeroBrassLanternsAndReflectionsImpl.call(this); }

  /**
   * Wave 19: 30 Intimate Foreground-Midground Miniature Brass Palace Lanterns + 30 Reflections
   * Gliding closer overhead around the Release Pier & Moon Bridge (rad = 8..34m).
   */
  /** @internal */ buildMiniBrassSkyLanterns(): void { return buildMiniBrassSkyLanternsImpl.call(this); }

  /**
   * Wave 22: 40 Faceted Diamond-Silhouette Sky Lanterns ("Đèn Lồng Kim Cương") + 40 Reflections.
   */
  /** @internal */ buildDiamondSkyLanterns(): void { return buildDiamondSkyLanternsImpl.call(this); }

  /**
   * Wave 24: 50 Low-to-Mid Altitude Brass-Gold Festival Release Lanterns + 50 Crisp Water Reflections
   * Enriching the forward golden reflection corridor (z = -18 .. -48, x = -36 .. +36).
   */
  /** @internal */ buildFestivalLaunchBrassLanterns(): void { return buildFestivalLaunchBrassLanternsImpl.call(this); }

  /**
   * Wave 26: 60 Deep Copper-Amber Mid-Sky Lanterns + 60 Rippled Water Reflections
   * Spanning a wide panoramic arc (r = 32..92m) for rich fire-warm tonal depth.
   */
  /** @internal */ buildCopperSkyLanterns(): void { return buildCopperSkyLanternsImpl.call(this); }

  /**
   * Wave 28: 48 Rear-Panorama Rising Sky Lanterns + 48 Reflections behind the Release Pier
   * (z = 22..98, x = -75..+75) completing the full 360-degree nocturnal lantern sky.
   */
  /** @internal */ buildRearSkyLanterns(): void { return buildRearSkyLanternsImpl.call(this); }

  /**
   * Wave 29: 24 Soft Volumetric Mid-Sky Lantern Halos + 24 Vertical Water Shimmer Columns
   * Deepening the atmospheric golden aura in the forward festival corridor (z = -18..-52).
   */
  /** @internal */ buildMidSkyLanternAuras(): void { return buildMidSkyLanternAurasImpl.call(this); }

  /**
   * Wave 30: 80 High-Density Lower-Horizon Golden Sky Lanterns + 80 Blazing Mirror Reflections
   * Spanning z = -48 .. -70, y = 3 .. 26m to echo the iconic dense golden band of the reference photo.
   */
  /** @internal */ buildHorizonCrownLanterns(): void { return buildHorizonCrownLanternsImpl.call(this); }

  /**
   * Wave 33: 60 Mid-High Altitude Golden Silk Lanterns + 60 Reflections bridging y = 22..98m
   * seamlessly between the lower horizon crown and the zenith bokeh river.
   */
  /** @internal */ buildMidHighSilkLanterns(): void { return buildMidHighSilkLanternsImpl.call(this); }

  /**
   * Wave 10: 40 tall cylindrical Wish-Ribbon Sky Lanterns + 40 mirrored rippled water reflections.
   */
  /** @internal */ buildWishRibbonLanterns(): void { return buildWishRibbonLanternsImpl.call(this); }

  /**
   * Wave 32: 40 Outer-Flank Rising Wish-Ribbon Sky Lanterns + 40 Reflections framing the
   * far left & right nocturnal horizon arcs (|x| = 32..84, z = -10..-60).
   */
  /** @internal */ buildOuterWishLanterns(): void { return buildOuterWishLanternsImpl.call(this); }

  /**
   * Wave 12: 3 Rising Thermal Sky-Lantern Release Spirals (60 lanterns + 60 mirrored reflections)
   * Ascending in cohesive golden ribbons from 3 focal launch zones along the distant dark water.
   */
  /** @internal */ buildLanternReleaseSpirals(): void { return buildLanternReleaseSpiralsImpl.call(this); }

  /**
   * Wave 8: High-Altitude Distant Sky Lantern Bokeh River (320 points + 320 mirrored deep-water reflections)
   * Extending the rising lantern festival up into the ink-black zenith (y = 28..158m).
   */
  /** @internal */ buildDeepSkyLanternRiver(): void { return buildDeepSkyLanternRiverImpl.call(this); }

  /**
   * Wave 15: 180 Ultra-High Zenith Sky Lantern Pinpricks (y = 85..210m) vanishing gently
   * into the infinite pitch-black ink sky.
   */
  /** @internal */ buildZenithLanternDust(): void { return buildZenithLanternDustImpl.call(this); }

  /**
   * Distant Festival Release Horizon Line (inspired directly by the reference photo):
   * - Dark low silhouette crowd standing along the far water edge (z ~ -74)
   * - 120 glowing low-altitude newly-lit lanterns hovering right above the silhouettes
   * - 120 mirrored vertical glow reflections shimmering in the pitch-black water below
   */
  /** @internal */ buildFestivalHorizonShore(): void { return buildFestivalHorizonShoreImpl.call(this); }

  /** @internal */ buildFloatingHoaDangAndRipples(): void { return buildFloatingHoaDangAndRipplesImpl.call(this); }

  /**
   * Wave 13: 18 Newly-Released Miniature Lotus Hoa Đăng gliding continuously outward
   * from the Release Pier water-edge step (z = 13.8) into the dark mirror lake, with reflections.
   */
  /** @internal */ buildPierLotusReleaseStream(): void { return buildPierLotusReleaseStreamImpl.call(this); }

  /**
   * Wave 15: 4 Radiant Woven Lotus-Candle Cluster Floats ("Bè Hoa Sen Đêm") drifting gently
   * across the foreground & mid-water with 5 clustered glowing lotus lanterns & mirrored reflections.
   */
  /** @internal */ buildLotusClusterFloats(): void { return buildLotusClusterFloatsImpl.call(this); }

  /**
   * Wave 11: 36 Miniature Folded Paper Candle Boats ("Thuyền Giấy Hoa Đăng Nhỏ")
   * drifting gently outward from the Release Pier water-edge step into the dark mirror water.
   */
  /** @internal */ buildPaperCandleBoats(): void { return buildPaperCandleBoatsImpl.call(this); }

  /**
   * Wave 32: 24 Origami Paper Candle Boats + 24 Reflections drifting gently outward from
   * beneath the Arched Moon Bridge (-24, -18) and Water Gate (+28, -22).
   */
  /** @internal */ buildOuterPaperCandleBoats(): void { return buildOuterPaperCandleBoatsImpl.call(this); }

  /**
   * Wave 9: 140 nocturnal notched lotus lily pads ("Lá Sen Đêm") floating quietly between
   * the glowing hoa đăng, catching warm golden rim candlelight against the mirror-black water.
   */
  /** @internal */ buildFloatingLotusPads(): void { return buildFloatingLotusPadsImpl.call(this); }

  /**
   * Wave 7: 24 Golden Koi silhouettes swimming gracefully just beneath the pitch-black mirror water
   * around the Release Pier, Stepping Stones, and Moon Bridge.
   */
  /** @internal */ buildGlowingKoiSchool(): void { return buildGlowingKoiSchoolImpl.call(this); }

  /**
   * Wave 28: 12 Golden Koi gliding beneath the mirror-black water around the Rear Workshop
   * & Tea-House Rafts ([-22, 18] & [+22, 18]).
   */
  /** @internal */ buildRearKoiSchool(): void { return buildRearKoiSchoolImpl.call(this); }

  /**
   * Wave 7: 48 sporadic delicate hairline water-drop ripples blooming across open mirror water.
   */
  /** @internal */ buildAmbientWaterDropRipples(): void { return buildAmbientWaterDropRipplesImpl.call(this); }

  /**
   * Wave 22: 16 Intimate Foreground Dew-Drop Ripples right in front of the Release Pier (z = 2..13).
   */
  /** @internal */ buildPierForegroundRipples(): void { return buildPierForegroundRipplesImpl.call(this); }

  /**
   * Wave 8: 32 wispy warm-lit surface mist ribbons drifting delicately above the pitch-black water.
   */
  /** @internal */ buildSurfaceWaterMist(): void { return buildSurfaceWaterMistImpl.call(this); }

  /** @internal */ buildRisingEmbers(): void { return buildRisingEmbersImpl.call(this); }

  /**
   * Wave 14: 120 Ultra-Fine Golden Ember Sparks rising specifically along the distant
   * festival shoreline (z = -68 .. -80) to bring the far release horizon alive.
   */
  /** @internal */ buildHorizonMicroGlints(): void { return buildHorizonMicroGlintsImpl.call(this); }

  /**
   * Wave 29: 100 Drifting Golden Candle Embers rising softly behind the Release Pier (z = 18..68).
   */
  /** @internal */ buildRearHorizonEmbers(): void { return buildRearHorizonEmbersImpl.call(this); }

  /**
   * Wave 4: 260 delicate glowing lotus petals drifting on the night breeze above the black mirror water.
   */
  /** @internal */ buildDriftingLotusPetals(): void { return buildDriftingLotusPetalsImpl.call(this); }

  /**
   * Wave 5: 160 warm golden fireflies weaving gently just above the drifting lotus hoa đăng.
   */
  /** @internal */ buildWaterFireflies(): void { return buildWaterFirefliesImpl.call(this); }

  /**
   * Wave 33: 80 Warm Golden Fireflies weaving gently around the Rear Workshop, Tea-House Raft
   * and Release Pier entrance (z = 12..46).
   */
  /** @internal */ buildRearWaterFireflies(): void { return buildRearWaterFirefliesImpl.call(this); }

  /** @internal */ buildWoodenLanternPier(): void { return buildWoodenLanternPierImpl.call(this); }

  /**
   * Wave 19: 6 Weathered Dark-Wood Water Mooring Bollards flanking the Release Pier.
   */
  /** @internal */ buildPierMooringPosts(): void { return buildPierMooringPostsImpl.call(this); }

  /**
   * Wave 17: Twin Antique-Bronze 3-Candle Lighting Stands flanking the Release Pier water-edge step.
   */
  /** @internal */ buildPierCandleStands(): void { return buildPierCandleStandsImpl.call(this); }

  /**
   * Wave 15: 4 Graceful Arched Bamboo Crane-Neck Lantern Poles ("Cần Tre Treo Đèn").
   */
  /** @internal */ buildPierCraneNeckPoles(): void { return buildPierCraneNeckPolesImpl.call(this); }

  /**
   * Wave 13: Moored Dark-Timber Lantern Raft ("Bè Thả Hoa Đăng") beside the Release Pier.
   */
  /** @internal */ buildPierSideLanternRaft(): void { return buildPierSideLanternRaftImpl.call(this); }

  /**
   * Wave 9: Ornate Pier Wish Shrine Archway ("Cổng Chào Bến Hoa Đăng"), hanging bronze wish bell,
   * curved upturned Vietnamese pagoda eaves, and illuminated lantern-prep table at z = 27.6.
   */
  /** @internal */ buildPierWishShrine(): void { return buildPierWishShrineImpl.call(this); }

  /**
   * Wave 16: Wooden Wishing-Card Rack ("Giá Treo Thẻ Ước Nguyện").
   */
  /** @internal */ buildPierWishingBoard(): void { return buildPierWishingBoardImpl.call(this); }

  /**
   * Wave 30: Sculpted Antique-Bronze Lotus Censer ("Lư Hương Sen Đồng") at Release Pier entrance.
   */
  /** @internal */ buildPierTipIncenseBurner(): void { return buildPierTipIncenseBurnerImpl.call(this); }

  /**
   * Wave 31: Twin Tall Hexagonal Lantern Posts flanking the Release Pier rear entry.
   */
  /** @internal */ buildPierEntranceLanternPosts(): void { return buildPierEntranceLanternPostsImpl.call(this); }

  /**
   * Wave 32: Twin Crafted Wooden Viewing Benches on the Release Pier.
   */
  /** @internal */ buildPierViewingBenches(): void { return buildPierViewingBenchesImpl.call(this); }

  /**
   * Wave 6: Curved Dark-Basalt Stepping-Stone Lantern Path connecting the Release Pier's
   * left water-edge toward the Moon Bridge, flanked by 6 miniature stone water-lanterns.
   */
  /** @internal */ buildSteppingStoneLanternPath(): void { return buildSteppingStoneLanternPathImpl.call(this); }

  /**
   * Wave 14: Right-side curved 8-stone dark basalt stepping-stone path leading from the Release
   * Pier toward the Grand Lotus Altar (+14, -4), flanked by 4 miniature stone water lanterns.
   */
  /** @internal */ buildAltarSteppingStones(): void { return buildAltarSteppingStonesImpl.call(this); }

  /**
   * Wave 14: 2 Poetic Oiled-Paper Umbrella Lantern Floats ("Ô Giấy Dầu Hoa Đăng")
   * Glowing warm amber oiled-paper parasols tilted over floating lotus cradles at [-12, 12] & [18, -16].
   */
  /** @internal */ buildPaperUmbrellaRafts(): void { return buildPaperUmbrellaRaftsImpl.call(this); }

  /**
   * Wave 8: Ceremonial Floating Grand Lotus Altar ("Đài Sen Hoa Đăng") at x = +14, z = -4
   * Sculpted octagonal stone & carved timber island plinth, mossy shoreline boulders,
   * shaded cupped lotus petals, antique bronze incense tripod & subtle water reflection.
   */
  /** @internal */ buildFloatingLotusAltar(): void { return buildFloatingLotusAltarImpl.call(this); }

  /**
   * Wave 17: Intimate Halo of 12 Glowing Lotus Hoa Đăng orbiting serenely around the
   * Grand Lotus Altar (x = +14, z = -4), with mirrored underwater reflections.
   */
  /** @internal */ buildAltarLotusHalo(): void { return buildAltarLotusHaloImpl.call(this); }

  /**
   * Wave 18: 24 Sculpted Glowing Lotus-Bud Lanterns ("Nụ Sen Hoa Đăng") bobbing quietly
   * around the Hexagonal Water Pavilion (-36, -18) & Water Gate (+28, -22), with reflections.
   */
  /** @internal */ buildFloatingLotusBuds(): void { return buildFloatingLotusBudsImpl.call(this); }

  /**
   * Wave 21: 24 Five-Pointed Star-Lotus Floating Lanterns ("Hoa Đăng Hình Sao") drifting
   * gently across the outer mid-water (rad = 18..56m), with mirrored underwater reflections.
   */
  /** @internal */ buildStarLotusHoaDang(): void { return buildStarLotusHoaDangImpl.call(this); }

  /**
   * Wave 23: 60 Distant Horizon Floating Hoa Đăng + 60 Mirrored Reflections forming a seamless
   * glittering ribbon of candlelight across z = -56 .. -68 toward the festival shoreline.
   */
  /** @internal */ buildHorizonFloatingHoaDang(): void { return buildHorizonFloatingHoaDangImpl.call(this); }

  /**
   * Wave 25: 80 Petite Inner-Sanctuary Rose-Amber Hoa Đăng + 80 Underwater Reflections
   * Enriching the central reflection mirror (r = 10..34m, clear of pier).
   */
  /** @internal */ buildInnerSanctuaryHoaDang(): void { return buildInnerSanctuaryHoaDangImpl.call(this); }

  /**
   * Wave 27: 48 Rear-Sanctuary Lotus Hoa Đăng + 48 Reflections filling the 360-degree
   * mirror water behind the Release Pier (z = 16 .. 56, clear of the wooden pier).
   */
  /** @internal */ buildRearSanctuaryHoaDang(): void { return buildRearSanctuaryHoaDangImpl.call(this); }

  /**
   * Wave 31: 24 Delicate Rear-Sanctuary Lotus Buds + 24 Reflections drifting quietly around
   * the Lantern Workshop (-22, 18) & Tea-House Raft (+22, 18).
   */
  /** @internal */ buildRearLotusBuds(): void { return buildRearLotusBudsImpl.call(this); }

  /**
   * Wave 33: 20 Meditative Floating Lotus Lanterns + 20 Reflections orbiting quietly around
   * the Quiet Lotus Shrine Islet (-46, -12) & Water Bell Shrine (+34, -6).
   */
  /** @internal */ buildOuterLotusLanternRings(): void { return buildOuterLotusLanternRingsImpl.call(this); }

  /**
   * Wave 9: 36 curling golden-lit incense smoke wisps rising gently from the Grand Lotus Altar
   * bronze tripod (x = +14, z = -4) and the Pier Wish Table (x = -2.2, z = 25.8).
   */
  /** @internal */ buildAltarIncenseSmoke(): void { return buildAltarIncenseSmokeImpl.call(this); }

  /**
   * Wave 3: Arched Dark-Wood Moon Bridge ("Cầu Nguyệt Kiều") & Hexagonal Water Pavilion ("Thủy Tạ Đêm Hoa Đăng")
   * Positioned gracefully on the left midground (x = -17 .. -41, z = -18) so the central lantern-release
   * horizon remains wide open, while adding a dramatic silhouetted reflection and 19 swaying silk-and-brass
   * hanging lanterns mirrored in the pitch-black water.
   */
  /** @internal */ buildMoonBridgeAndPavilion(): void { return buildMoonBridgeAndPavilionImpl.call(this); }

  /**
   * Wave 18: Intimate Nocturnal Tea-Offering Table, Antique Bronze Singing Bowl & Table Lotus Lantern
   * centered inside the Hexagonal Water Pavilion (x = -36, z = -18, y = 0.62).
   */
  /** @internal */ buildPavilionOfferingTable(): void { return buildPavilionOfferingTableImpl.call(this); }

  /**
   * Wave 25: Twin Bronze-and-Stone Pagoda Lantern Towers welcoming visitors at the East Entry
   * of the Arched Moon Bridge ([-16.2, -15.4] & [-16.2, -20.6]), with water reflections.
   */
  /** @internal */ buildMoonBridgeLanternTowers(): void { return buildMoonBridgeLanternTowersImpl.call(this); }

  /**
   * Wave 7: Festive Catenary Silk Lantern Garlands ("Dây Đèn Lồng Nối Bến & Cầu")
   * Run longitudinally along the left & right pier handrails (leaving center view 100% open!)
   * and curving along the Moon Bridge with realistic 3D ribbed Hoi An silk lanterns.
   */
  /** @internal */ buildWaterLanternGarlands(): void { return buildWaterLanternGarlandsImpl.call(this); }

  /**
   * Wave 16 (Rebuilt): 2 Grounded Mossy-Rock & Carved-Timber Lantern Shrine Platforms
   * at [-18, -4] & [+20, -10] replacing thin floating half-arch hoops with substantial
   * stone/timber plinths, twin lantern pillars, curved timber eaves, 3D silk lanterns & reflections.
   */
  /** @internal */ buildWaterBambooArches(): void { return buildWaterBambooArchesImpl.call(this); }

  /**
   * Wave 5: Silhouetted Dark-Lacquer Water Gate ("Thủy Môn Soi Bóng Đêm") on the right midground
   * (x = +28, z = -22, facing toward center water) balancing the left Moon Bridge while keeping
   * the central sky-lantern panorama completely unobstructed. Includes 2 monumental hanging gate
   * lanterns, 2 flanking stone water-lantern pedestals, and mirrored water reflections.
   */
  /** @internal */ buildWaterArchwayGate(): void { return buildWaterArchwayGateImpl.call(this); }

  /**
   * Wave 19: Floating 4-Pillar Brass Bell Shrine ("Tháp Chuông Gió Mặt Nước") at x = +34, z = -6.
   */
  /** @internal */ buildWaterBellShrine(): void { return buildWaterBellShrineImpl.call(this); }

  /**
   * Wave 21: Intimate Floating Timber Boat-Dock extending from the Water Bell Shrine (+34, -1.8)
   * with twin brass-capped bollards, a basket of 3 glowing lotus hoa đăng & low water-edge lantern.
   */
  /** @internal */ buildBellShrineFloatingDock(): void { return buildBellShrineFloatingDockImpl.call(this); }

  /**
   * Wave 22: Serene Obsidian Lotus-Throne Shrine Islet ("Đảo Sen Tĩnh Lặng") at x = -46, z = -12
   * with a glowing gilded lotus pedestal, twin stone incense pillars & mirrored reflection.
   */
  /** @internal */ buildQuietLotusShrineIslet(): void { return buildQuietLotusShrineIsletImpl.call(this); }

  /**
   * Wave 11: 2 Quiet Silhouetted Weeping Willow Lantern Islets flanking the far left & right edges
   * of the black mirror lake ([-48, -34] & [+46, -38]) with drooping dark willow curtains and
   * 12 nestled warm silk lanterns + 12 mirrored water reflections.
   */
  /** @internal */ buildWeepingWillowIslets(): void { return buildWeepingWillowIsletsImpl.call(this); }

  /**
   * Wave 17 + Outer Bay Shoals: Nocturnal Water-Reed & Lily-Pad Shoals, 2 Perched Night Cranes,
   * Outer-Bay Mossy Rock Islets with Stone Lanterns, and Anchored Outer-Bay Sampan Boats
   * enriching the NW, NE, SW, and SE bays.
   */
  /** @internal */ buildNightReedClusters(): void { return buildNightReedClustersImpl.call(this); }

  /**
   * Wave 13: Twin Distant 5-Tier Lantern Pagoda Silhouettes at the extreme far horizon flanks
   * ([-68, -76] & [+68, -76]) with warm amber tier-window glints & elongated water reflections.
   */
  /** @internal */ buildDistantPagodaSilhouettes(): void { return buildDistantPagodaSilhouettesImpl.call(this); }

  /**
   * Wave 18: Twin Far-Horizon Water Beacon Pylons ("Đài Đèn Tiêu Chân Trời") at [-34, -64] & [+34, -64]
   * with caged warm brass beacons & elongated vertical reflections in the black mirror water.
   */
  /** @internal */ buildFarHorizonMarkerPylons(): void { return buildFarHorizonMarkerPylonsImpl.call(this); }

  /**
   * Wave 23: Twin Far-Water Umbrella Lantern Kiosks ("Đình Đèn Mặt Nước") flanking the
   * Dragon Barge corridor at [-28, -46] & [+28, -46] with suspended bronze lanterns & reflections.
   */
  /** @internal */ buildFarWaterLanternKiosks(): void { return buildFarWaterLanternKiosksImpl.call(this); }

  /**
   * Wave 21: 3 Synchronized Concentric Water Ripple Rings around the Water Bell Shrine &
   * Twin Far-Horizon Beacon Pylons.
   */
  /** @internal */ buildBeaconConcentricRipples(): void { return buildBeaconConcentricRipplesImpl.call(this); }

  /**
   * Wave 23: 3 Synchronized Concentric Water Ripple Rings around the Quiet Lotus Shrine Islet
   * & Twin Far-Water Umbrella Lantern Kiosks.
   */
  /** @internal */ buildFarKioskRipples(): void { return buildFarKioskRipplesImpl.call(this); }

  /**
   * Wave 25: 2 Synchronized Concentric Water Ripple Rings around the 2 Quiet Bamboo Tea Rafts.
   */
  /** @internal */ buildTeaRaftRipples(): void { return buildTeaRaftRipplesImpl.call(this); }

  /**
   * Wave 26: 3 Synchronized Concentric Ripple Rings beneath the Lantern Workshop Raft &
   * Moon Bridge East Entry Lantern Towers.
   */
  /** @internal */ buildWorkshopAndBridgeRipples(): void { return buildWorkshopAndBridgeRipplesImpl.call(this); }

  /**
   * Wave 27: Concentric Golden Water Ripple Ring beneath the Rear-Right Floating Tea-House Raft.
   */
  /** @internal */ buildTeaHouseRipple(): void { return buildTeaHouseRippleImpl.call(this); }

  /**
   * Wave 10: 4 Ceremonial Floating Brass Bell-Lantern Buoys framing the outer mirror-water sanctuary.
   */
  /** @internal */ buildFloatingBellBuoys(): void { return buildFloatingBellBuoysImpl.call(this); }

  /**
   * Wave 12: 6 Antique-Bronze Water Braziers ("Chậu Lửa Đồng Mặt Nước") framing the central
   * reflection channel from the Release Pier toward the horizon, each with flickering flame
   * & mirrored underwater reflection.
   */
  /** @internal */ buildBronzeWaterBraziers(): void { return buildBronzeWaterBraziersImpl.call(this); }

  /**
   * Wave 12: 10 Synchronized Concentric Water Ripple Rings surrounding the 4 Bell Buoys &
   * 6 Bronze Water Braziers right on the pitch-black mirror water surface.
   */
  /** @internal */ buildLandmarkConcentricRipples(): void { return buildLandmarkConcentricRipplesImpl.call(this); }

  /**
   * Wave 16: 8 Synchronized Concentric Water Ripple Rings beneath the 4 Lotus Cluster Floats,
   * 2 Paper Umbrella Rafts, Grand Lotus Altar & Moored Pier Raft.
   */
  /** @internal */ buildClusterRippleRings(): void { return buildClusterRippleRingsImpl.call(this); }

  /**
   * Wave 10: Soft Golden Water-Surface Candlelight Glow Pools grounding major waterfront landmarks.
   */
  /** @internal */ buildLandmarkWaterGlowPools(): void { return buildLandmarkWaterGlowPoolsImpl.call(this); }

  /** @internal */ buildSilhouettedSampanBoats(): void { return buildSilhouettedSampanBoatsImpl.call(this); }

  /**
   * Wave 6: Ceremonial Royal Dragon-Prow Lantern Barge ("Thuyền Rồng Đêm Hoa Đăng")
   */
  /** @internal */ buildDragonLanternBarge(): void { return buildDragonLanternBargeImpl.call(this); }

  /**
   * Wave 20: Twin Ceremonial Phoenix-Prow Escort Boats ("Đôi Thuyền Phượng Hộ Tống")
   * Gliding serenely alongside the Royal Dragon Barge with glowing silk-lantern cabins,
   * mirrored water reflections, and golden V-shaped Kelvin wakes.
   */
  /** @internal */ buildPhoenixEscortBoats(): void { return buildPhoenixEscortBoatsImpl.call(this); }

  /**
   * Wave 24: 2 Quiet Silhouetted Bamboo Tea-Rafts ("Bè Trà Đêm") bobbing gently on the
   * outer flanks ([-26, 4] & [+26, -16]) with low curved canopies & warm bow lanterns.
   */
  /** @internal */ buildQuietTeaRafts(): void { return buildQuietTeaRaftsImpl.call(this); }

  /**
   * Wave 20: Subtle Poetic Crescent Moon Reflection ("Trăng Non Đáy Nước") shimmering
   * softly on the pitch-black mirror water at (x = +2, z = -34, y = 0.015).
   */
  /** @internal */ buildSubmergedCrescentReflection(): void { return buildSubmergedCrescentReflectionImpl.call(this); }

  /**
   * Wave 26: Cozy Floating Lantern-Makers' Workshop Boathouse ("Nhà Bè Làm Đèn Lồng") moored
   * at (-22, 18) with carved timber colonnade, curved upturned Vietnamese roof,
   * recessed shoji lattice windows with 3D mullions, 3D silk lanterns & rippled water reflections.
   */
  /** @internal */ buildLanternWorkshopRaft(): void { return buildLanternWorkshopRaftImpl.call(this); }

  /**
   * Wave 28: Twin Floating Bamboo Lantern-Drying Racks ("Giàn Phơi Đèn Lồng") beside the
   * Workshop Raft ([-17.2, 18.4] & [-26.8, 17.6]) holding 6 glowing newly-made paper lanterns.
   */
  /** @internal */ buildWorkshopDryingRacks(): void { return buildWorkshopDryingRacksImpl.call(this); }

  /**
   * Wave 27: Floating Nocturnal Tea-House Boathouse ("Trà Quán Bè Đêm") moored at (+22, 18)
   * Symmetrically balancing the Lantern Workshop with recessed shoji lattice windows, curved roof & 3D lanterns.
   */
  /** @internal */ buildTeaHouseBoatRaft(): void { return buildTeaHouseBoatRaftImpl.call(this); }

  /**
   * Wave 29: Bamboo Arrival Archway & Moored Tea Skiff beside the Floating Tea-House Raft
   * at (+17.2, 18.4), hung with 3 glowing silk lanterns + 3 mirrored water reflections.
   */
  /** @internal */ buildTeaHouseEntryArch(): void { return buildTeaHouseEntryArchImpl.call(this); }

  /**
   * Wave 34: 50 Low-to-Mid Altitude Brass-Framed Sky Lanterns + 50 Rippled Vertical Reflections
   * Framing the golden-amber lantern curtain just above the mirror-black waterline (x = -46..+46, z = -10..-66).
   */
  /** @internal */ buildLowMidBrassLanterns(): void { return buildLowMidBrassLanternsImpl.call(this); }

  /**
   * Wave 34: 24 Concentric Expanding Water Ripples beneath the Outer Lotus Rings &
   * East Viewing Pavilion water lanes.
   */
  /** @internal */ buildOuterSanctuaryRipples(): void { return buildOuterSanctuaryRipplesImpl.call(this); }

  /**
   * Wave 34: East Floating Lantern-Viewing Pavilion Raft ("Thủy Đình Ngắm Đèn Đông") at (34, 0, -24)
   * Dark-lacquer timber platform with 4 corner brass hanging lanterns + mirror water reflections
   * and a central lotus-candle offering table.
   */
  /** @internal */ buildEastViewingPavilionRaft(): void { return buildEastViewingPavilionRaftImpl.call(this); }

  /**
   * Wave 35: 64 High-Altitude Golden Sky Lanterns (y = 42..96m) + 64 Vertical Mirror Reflections
   * Sweeping gracefully across the pitch-black zenith void above the river of lanterns.
   */
  /** @internal */ buildHighAltitudeGoldLanterns(): void { return buildHighAltitudeGoldLanternsImpl.call(this); }

  /**
   * Wave 35: 32 Glowing Lotus Hoa Đăng + 32 Crisp Water Reflections drifting along the
   * West & East Pavilion Channels (16 west + 16 east) over the mirror-black water.
   */
  /** @internal */ buildWestEastChannelHoaDang(): void { return buildWestEastChannelHoaDangImpl.call(this); }

  /**
   * Wave 35: West Floating Lantern-Viewing Pavilion Raft ("Thủy Đình Ngắm Đèn Tây") at (-34, 0, -24)
   * Symmetric counterpart to the East Pavilion Raft with dark timber, 4 brass hanging lanterns +
   * vertical water reflections, pitched canopy, and lotus-candle offering table.
   */
  /** @internal */ buildWestViewingPavilionRaft(): void { return buildWestViewingPavilionRaftImpl.call(this); }

  /**
   * Wave 37: West Pavilion Floating Mooring Dock & Twin Lantern Posts ("Cầu Bến Thủy Đình Tây")
   * Symmetric counterpart to EastPavilionMooringDock beside WestViewingPavilionRaft, with twin
   * bronze mooring lantern posts and vertical additive mirror water reflections.
   */
  /** @internal */ buildWestPavilionMooringDock(): void { return buildWestPavilionMooringDockImpl.call(this); }

  /**
   * Wave 37: 32 Glowing Lotus Hoa Đăng + 32 Underwater Mirror Reflections drifting along the
   * West Pavilion Corridor (x = -38..-16, z = -34..-6), balancing EastCorridorHoaDang.
   */
  /** @internal */ buildWestCorridorHoaDang(): void { return buildWestCorridorHoaDangImpl.call(this); }

  /**
   * Wave 37: 16 Concentric Golden-Rimmed Ripples pulsing softly around both the East & West
   * Viewing Pavilions and their floating mooring docks over the pitch-black mirror water.
   */
  /** @internal */ buildWestEastPavilionRipples(): void { return buildWestEastPavilionRipplesImpl.call(this); }

  /**
   * Wave 35: 48 Far-Sky Golden Lantern Curtain + 48 Rippled Vertical Water Reflections
   * Broad distant golden lantern band (x = -72..+72, y = 4..48, z = -52..-98) deepening the night horizon.
   */
  /** @internal */ buildFarCurtainSkyLanterns(): void { return buildFarCurtainSkyLanternsImpl.call(this); }

  /**
   * Wave 35: 32 East-Corridor Drifting Lotus Hoa Đăng + 32 Underwater Mirror Reflections
   * Tracing a luminous water-lantern ribbon from the Release Pier toward the East Viewing Pavilion.
   */
  /** @internal */ buildEastCorridorHoaDang(): void { return buildEastCorridorHoaDangImpl.call(this); }

  /**
   * Wave 35: East Pavilion Floating Mooring Dock & Twin Lantern Posts ("Cầu Bến Thủy Đình Đông")
   * Dark-lacquered timber gangway beside EastViewingPavilionRaft with glowing brass lanterns & mirror reflections.
   */
  /** @internal */ buildEastPavilionMooringDock(): void { return buildEastPavilionMooringDockImpl.call(this); }

  /**
   * Wave 37: 56 Deep Northern Horizon Golden Sky Lanterns (z = -62..-96, y = 6..46m) +
   * 56 Mirrored Rippled Water Reflections enriching the central vanishing river of lanterns.
   */
  /** @internal */ buildNorthHorizonBrassLanterns(): void { return buildNorthHorizonBrassLanternsImpl.call(this); }

  /**
   * Wave 38: Grand Ceremonial Three-Bay Mirror-Water Gate ("Cổng Tam Quan Soi Gương Giữa Hồ")
   * Positioned at (0, 0, -56) framing the northern river of rising lanterns with 4 dark-lacquer
   * pillars, curved dark-wood eaves, and 6 glowing silk lanterns + stretched vertical water reflections.
   */
  /** @internal */ buildGrandLagoonMirrorGate(): void { return buildGrandLagoonMirrorGateImpl.call(this); }

  /**
   * Wave 38: 28 Ceremonial Lotus Hoa Đăng + 28 Underwater Reflections drifting in a twin-ribbon
   * procession through the Grand Lagoon Mirror Gate (z = -66..-44).
   */
  /** @internal */ buildLagoonGateLotusProcession(): void { return buildLagoonGateLotusProcessionImpl.call(this); }

  /**
   * Wave 38: 72 High-Zenith Golden Crown Sky Lanterns (y = 58..112m) + 72 Mirrored Water
   * Reflections forming an expansive overhead vault of warm floating lights on the ink-black sky.
   */
  /** @internal */ buildZenithCrownLanterns(): void { return buildZenithCrownLanternsImpl.call(this); }

  /**
   * Wave 39: 12 Concentric Golden Ripple Rings pulsing around the 4 pillars of the
   * Grand Lagoon Mirror Gate and along its ceremonial lotus-procession channel (z = -56).
   */
  /** @internal */ buildGrandGateConcentricRipples(): void { return buildGrandGateConcentricRipplesImpl.call(this); }

  /**
   * Wave 39: 44 Southern Sanctuary Mirror Sky Lanterns (z = +26..+68, y = 8..58m) +
   * 44 Vertical Water Reflections completing the 360-degree lantern horizon behind the Release Pier.
   */
  /** @internal */ buildSouthSanctuaryMirrorLanterns(): void { return buildSouthSanctuaryMirrorLanternsImpl.call(this); }

  /**
   * Wave 39: Northern Ceremonial Water Bell Tower ("Lầu Chuông Hoa Đăng Phía Bắc") at (18, 0, -58)
   * Dark-lacquer octagonal wooden water bell tower with hanging bronze bell, tiered eaves,
   * and 4 warm golden eave lanterns + 4 stretched underwater mirror reflections.
   */
  /** @internal */ buildCeremonialLanternBellTower(): void { return buildCeremonialLanternBellTowerImpl.call(this); }

  /**
   * Wave 40: Northern Ceremonial Water Drum Tower ("Lầu Trống Hoa Đăng Phía Bắc") at (-18, 0, -58)
   */
  /** @internal */ buildCeremonialLanternDrumTower(): void { return buildCeremonialLanternDrumTowerImpl.call(this); }

  /**
   * Wave 40: 36 Glowing Lotus Hoa Đăng + 36 Crisp Underwater Reflections arranged in a sweeping
   * northern ceremonial crescent linking Drum Tower (-18,-58), Mirror Gate (0,-56), and Bell Tower (+18,-58).
   */
  /** @internal */ buildNorthSanctuaryLotusArc(): void { return buildNorthSanctuaryLotusArcImpl.call(this); }

  /**
   * Wave 40: 60 Cascading Golden Sky Lanterns (z = -72..-110, y = 14..78m) + 60 Mirrored Vertical
   * Water Reflections ascending behind the Grand Lagoon Mirror Gate into the pitch-black ink void.
   */
  /** @internal */ buildNorthSkyLanternCascade(): void { return buildNorthSkyLanternCascadeImpl.call(this); }

  /**
   * Wave 41: 18 Undulating Liquid-Gold Shimmer Bands across the mid-north mirror lagoon (z = -30..-56)
   * echoing the shimmering golden reflection veil cast by the Mirror Gate, Bell Tower & Drum Tower.
   */
  /** @internal */ buildMidLakeMirrorShimmerBands(): void { return buildMidLakeMirrorShimmerBandsImpl.call(this); }

  /**
   * Wave 41: Twin Arched Dark-Lacquer Ceremonial Footbridges ("Cầu Nối Lầu Chuông - Lầu Trống")
   * Linking the Drum Tower (-18, -58) and Bell Tower (+18, -58) to GrandLagoonMirrorGate (±7.2, -56),
   * lined with 8 warm golden post lanterns + 8 stretched vertical underwater mirror reflections.
   */
  /** @internal */ buildDrumBellTowerBridgeWalkways(): void { return buildDrumBellTowerBridgeWalkwaysImpl.call(this); }

  /**
   * Wave 41: 56 East & West Flank Horizon Sky Lanterns (28 east + 28 west, |x| = 58..92, y = 8..54m)
   * + 56 Rippled Vertical Water Reflections completing the 360-degree golden horizon ring.
   */
  /** @internal */ buildEastWestHorizonLanterns(): void { return buildEastWestHorizonLanternsImpl.call(this); }

  /**
   * Wave 42: Southern 3-Tier Water Lantern Pagoda ("Tháp Đèn Lồng Tứ Giác Phía Nam") at (0, 0, 56)
   * Rising straight out of the mirror-black southern sanctuary behind SouthCeremonialBridge,
   * with 3 tiered glowing amber chambers, dark-lacquer eaves, brass spire & vertical water reflections.
   */
  /** @internal */ buildSouthSanctuaryLanternPagoda(): void { return buildSouthSanctuaryLanternPagodaImpl.call(this); }

  /**
   * Wave 42: 10 Concentric Golden Ripple Rings pulsing around the Southern Water Lantern Pagoda
   * and the dark-timber abutments of SouthCeremonialBridge.
   */
  /** @internal */ buildSouthPagodaConcentricRipples(): void { return buildSouthPagodaConcentricRipplesImpl.call(this); }

  /**
   * Wave 42: 64 Ultra-Deep Northern Horizon Rising Sky Lanterns (z = -98..-138, y = 10..86m) +
   * 64 Vertical Mirror Reflections creating a seemingly endless luminous river of lanterns in the ink void.
   */
  /** @internal */ buildDeepHorizonRisingLanterns(): void { return buildDeepHorizonRisingLanternsImpl.call(this); }

  /**
   * Wave 43: Pair of Ceremonial Lotus-Canopy Lantern Barges ("Đôi Thuyền Hoa Đăng Rước Lễ Đông-Tây")
   * Silently gliding along the East (+26, -40) and West (-26, -40) lagoon flanks with glowing lotus
   * lanterns on deck and stretched golden underwater mirror reflections.
   */
  /** @internal */ buildFloatingLotusLanternBargePair(): void { return buildFloatingLotusLanternBargePairImpl.call(this); }

  /**
   * Wave 43: 24 Glowing Lotus Hoa Đăng + 24 Underwater Reflections orbiting gently around
   * the Southern 3-Tier Water Lantern Pagoda (0, 0, 56).
   */
  /** @internal */ buildSouthPagodaLotusRing(): void { return buildSouthPagodaLotusRingImpl.call(this); }

  /**
   * Wave 43: 56 Upper-Zenith Golden Silk Sky Lanterns (y = 72..126m) + 56 Vertical Mirror Reflections
   * Extending the luminous golden canopy high into the pitch-black ink void.
   */
  /** @internal */ buildUpperZenithSilkLanterns(): void { return buildUpperZenithSilkLanternsImpl.call(this); }

  /**
   * Wave 44: Southern Ceremonial Water Lantern Corridor ("Hàng Trụ Đèn Soi Bóng Đường Nam")
   * 8 dark-lacquer timber & brass water lantern posts lining the approach between
   * SouthCeremonialBridge (z = 40) and SouthSanctuaryLanternPagoda (z = 56), with vertical reflections.
   */
  /** @internal */ buildSouthPagodaLanternCorridor(): void { return buildSouthPagodaLanternCorridorImpl.call(this); }

  /**
   * Wave 44: 14 Concentric Golden Ripple Rings pulsing along the East & West ceremonial barge
   * channels (x = ±26, z = -46..-34) and southern corridor approaches.
   */
  /** @internal */ buildBargeChannelConcentricRipples(): void { return buildBargeChannelConcentricRipplesImpl.call(this); }

  /**
   * Wave 44: 48 Intimate Mid-Low Inner-Lagoon Golden Silk Sky Lanterns (x = -24..+24, z = -34..-4, y = 4..34m)
   * + 48 Vertical Water Reflections enriching the primary foreground-to-midground sightline.
   */
  /** @internal */ buildInnerLagoonSilkLanterns(): void { return buildInnerLagoonSilkLanternsImpl.call(this); }

  /**
   * Wave 45: Twin Outer-Flank Ceremonial Water Lantern Arches ("Đôi Cổng Vòm Đèn Lồng Đông-Tây")
   * Positioned at (-42, 0, -24) and (+42, 0, -24), framing the outer lagoon horizon with dark-lacquer
   * timber portals and 6 warm golden silk lanterns + 6 stretched vertical underwater mirror reflections.
   */
  /** @internal */ buildEastWestMirrorLanternArches(): void { return buildEastWestMirrorLanternArchesImpl.call(this); }

  /**
   * Wave 45: 32 Glowing Lotus Hoa Đăng + 32 Underwater Reflections drifting gracefully through
   * the outer West (-52..-36) and East (+36..+52) arch channels.
   */
  /** @internal */ buildOuterFlankLotusStreams(): void { return buildOuterFlankLotusStreamsImpl.call(this); }

  /**
   * Wave 45: 64 Panoramic Horizon Golden Veil Sky Lanterns (x = -96..+96, z = -78..-118, y = 20..92m)
   * + 64 Rippled Vertical Mirror Reflections enriching the sweeping night-sky golden curtain.
   */
  /** @internal */ buildHorizonGoldenVeilLanterns(): void { return buildHorizonGoldenVeilLanternsImpl.call(this); }

  /**
   * Wave 46: 12 Concentric Golden Ripple Rings pulsing around the pillars of
   * EastWestMirrorLanternArches (±42, -24) and along their outer lotus stream channels.
   */
  /** @internal */ buildOuterArchConcentricRipples(): void { return buildOuterArchConcentricRipplesImpl.call(this); }

  /**
   * Wave 46: 16 Undulating Liquid-Gold Water Shimmer Ribbons across the southern mirror sanctuary
   * (z = +26..+54), echoing the warm reflections of SouthCeremonialBridge and SouthSanctuaryLanternPagoda.
   */
  /** @internal */ buildSouthOuterShimmerRibbons(): void { return buildSouthOuterShimmerRibbonsImpl.call(this); }

  /**
   * Wave 46: 52 Mid-Zenith Golden Brass Sky Lanterns (y = 46..102m, radius = 26..88m) +
   * 52 Vertical Water Reflections enriching the luminous overhead vault against the ink-black sky.
   */
  /** @internal */ buildMidZenithBrassLanterns(): void { return buildMidZenithBrassLanternsImpl.call(this); }

  /**
   * Wave 47: Twin Southern Viewing Lantern Piers ("Đôi Bến Đèn Soi Bóng Đông-Tây Nam")
   * Dark-lacquer timber decks at (-20, 0, 52) and (+20, 0, 52) flanking SouthSanctuaryLanternPagoda,
   * each lit by 3 bronze-capped golden post lanterns + 3 stretched vertical underwater reflections.
   */
  /** @internal */ buildSouthHorizonLanternPiers(): void { return buildSouthHorizonLanternPiersImpl.call(this); }

  /**
   * Wave 47: 28 Glowing Lotus Hoa Đăng + 28 Crisp Underwater Reflections drifting around the
   * two Southern Viewing Lantern Piers (14 west + 14 east, |x| = 12..28, z = 44..60).
   */
  /** @internal */ buildSouthFlankLotusDrifts(): void { return buildSouthFlankLotusDriftsImpl.call(this); }

  /**
   * Wave 47: 60 Northwest & Northeast Diagonal Horizon Sky Lanterns (|x| = 48..108, z = -42..-102, y = 16..84m)
   * + 60 Rippled Vertical Mirror Reflections framing the grand diagonal sky flanks.
   */
  /** @internal */ buildNorthWestEastCrownLanterns(): void { return buildNorthWestEastCrownLanternsImpl.call(this); }

  /**
   * Wave 48: 12 Concentric Golden Ripple Rings pulsing around the Twin Southern Viewing Lantern Piers
   * (±20, 52) and their surrounding south-flank lotus drifts.
   */
  /** @internal */ buildSouthPierConcentricRipples(): void { return buildSouthPierConcentricRipplesImpl.call(this); }

  /**
   * Wave 48: 56 Southwest & Southeast Diagonal Horizon Sky Lanterns (|x| = 46..104, z = +34..+92, y = 14..78m)
   * + 56 Rippled Vertical Mirror Reflections completing the full 4-quadrant diagonal sky crown.
   */
  /** @internal */ buildSouthWestEastCrownLanterns(): void { return buildSouthWestEastCrownLanternsImpl.call(this); }

  /**
   * Wave 48: Four Central-Lagoon Dark-Basalt Stone Water Lanterns ("Tứ Trụ Đèn Đá Soi Gương Giữa Hồ")
   * Standing serenely in the mirror-black water at (±14, 0, -28) and (±14, 0, -10) with glowing amber
   * fireboxes and stretched vertical underwater reflections.
   */
  /** @internal */ buildCentralLagoonMirrorStoneLanterns(): void { return buildCentralLagoonMirrorStoneLanternsImpl.call(this); }

  /**
   * Wave 49: 12 Concentric Golden Halo Ripples pulsing around the 4 Central-Lagoon Stone Water Lanterns
   * (±14, -28 & ±14, -10) and along the primary central mirror reflection axis.
   */
  /** @internal */ buildStoneLanternHaloRipples(): void { return buildStoneLanternHaloRipplesImpl.call(this); }

  /**
   * Wave 49: 24 Glowing Lotus Hoa Đăng + 24 Crisp Underwater Reflections gently circling
   * the four Central-Lagoon Stone Water Lanterns (6 per stone lantern).
   */
  /** @internal */ buildCentralStoneLotusDrift(): void { return buildCentralStoneLotusDriftImpl.call(this); }

  /**
   * Wave 49: 64 Panoramic Outer-Ring Amber Sky Lanterns (radius = 86..126m, y = 22..94m) +
   * 64 Vertical Mirror Reflections enveloping the distant pitch-black horizon in a 360-degree glow.
   */
  /** @internal */ buildHorizonCrownAmberLanterns(): void { return buildHorizonCrownAmberLanternsImpl.call(this); }

  /**
   * Monumental 3-Tiered Central Hero Golden Moon Sanctuary Pagoda ("Bảo Điện Nguyệt Đăng Tam Tầng")
   * Rising ~19.5m tall from a mossy granite rock island & carved stone terrace at (0, 0, -78)
   * directly beneath the luminous Moon along the forward spawn vista axis.
   */
  /** @internal */ buildGrandGoldenLotusSanctuaryPavilion(): void { return buildGrandGoldenLotusSanctuaryPavilionImpl.call(this); }

  /**
   * Wave 50 Milestone: 40 Sacred Mandala Lotus Hoa Đăng (16 inner + 24 outer) + 40 Underwater Reflections
   * Orbiting GrandGoldenLotusSanctuaryPavilion at (0, 0, -78).
   */
  /** @internal */ buildSanctuaryLotusMandala(): void { return buildSanctuaryLotusMandalaImpl.call(this); }

  /**
   * Wave 50 Milestone: 80 Celestial Zenith River Sky Lanterns (z = -58..-122, y = 26..124m) +
   * 80 Rippled Vertical Mirror Reflections crowning the northern Golden Lotus Sanctuary Pavilion.
   */
  /** @internal */ buildMilestoneZenithLanternRiver(): void { return buildMilestoneZenithLanternRiverImpl.call(this); }

  /**
   * Wave 51: 14 Concentric Golden Ripple Rings pulsing around GrandGoldenLotusSanctuaryPavilion
   * (0, 0, -78) and along the ceremonial approach from GrandLagoonMirrorGate.
   */
  /** @internal */ buildSanctuaryPavilionConcentricRipples(): void { return buildSanctuaryPavilionConcentricRipplesImpl.call(this); }

  /**
   * Wave 51: Dark-Basalt Ceremonial Stepping-Stone Causeway ("Lối Đá Đèn Lồng Dẫn Bảo Điện")
   * 10 stepping stones crossing the black mirror water from GrandLagoonMirrorGate (z = -59)
   * to GrandGoldenLotusSanctuaryPavilion (z = -72), flanked by 6 bronze water lanterns + reflections.
   */
  /** @internal */ buildSanctuaryCausewayLanternSteppingStones(): void { return buildSanctuaryCausewayLanternSteppingStonesImpl.call(this); }

  /**
   * Wave 51: 64 Far-North Silk Curtain Sky Lanterns (z = -112..-156, y = 18..108m) +
   * 64 Rippled Vertical Mirror Reflections rising behind GrandGoldenLotusSanctuaryPavilion.
   */
  /** @internal */ buildFarNorthSilkCurtainLanterns(): void { return buildFarNorthSilkCurtainLanternsImpl.call(this); }

  /**
   * Wave 52: Four Sanctuary Flank Lantern Beacons ("Tứ Tháp Đèn Canh Bảo Điện")
   * Slender dark-lacquer wooden lantern beacon towers guarding GrandGoldenLotusSanctuaryPavilion
   * at (±14, 0, -70) and (±14, 0, -86) with glowing amber beacons + stretched vertical water reflections.
   */
  /** @internal */ buildSanctuaryFlankLanternBeacons(): void { return buildSanctuaryFlankLanternBeaconsImpl.call(this); }

  /**
   * Wave 52: 32 Glowing Lotus Hoa Đăng + 32 Underwater Reflections forming a sweeping northern
   * garland arc behind GrandGoldenLotusSanctuaryPavilion (x = -36..+36, z = -98..-84).
   */
  /** @internal */ buildFarNorthLotusGarland(): void { return buildFarNorthLotusGarlandImpl.call(this); }

  /**
   * Wave 52: 56 Deep-Zenith Golden Drift Sky Lanterns (y = 84..142m, radius = 18..106m) +
   * 56 Vertical Mirror Reflections floating high in the pitch-black ink cosmos.
   */
  /** @internal */ buildDeepZenithGoldDrift(): void { return buildDeepZenithGoldDriftImpl.call(this); }

  /**
   * Wave 53: 12 Concentric Golden Ripple Rings pulsing around the 4 Sanctuary Flank Lantern Beacons
   * (±14, -70 & ±14, -86) and along the far-north lotus garland arc.
   */
  /** @internal */ buildSanctuaryBeaconRipples(): void { return buildSanctuaryBeaconRipplesImpl.call(this); }

  /**
   * Wave 53: 16 Undulating Liquid-Gold Mirror Shimmer Bands across the deep northern sanctuary
   * reflection plane (z = -62..-96), echoing the warm golden glow of the Pavilion & 4 Beacons.
   */
  /** @internal */ buildSanctuaryMirrorShimmerBands(): void { return buildSanctuaryMirrorShimmerBandsImpl.call(this); }

  /**
   * Wave 53: 56 East & West Mid-Sky Silk Lanterns (|x| = 38..84, z = -36..+24, y = 22..76m) +
   * 56 Rippled Vertical Mirror Reflections enriching the lateral golden sky canopies.
   */
  /** @internal */ buildEastWestMidSkySilkLanterns(): void { return buildEastWestMidSkySilkLanternsImpl.call(this); }

  /**
   * Wave 54: Twin Arched Sanctuary Moon Lantern Bridges ("Đôi Cầu Nguyệt Đèn Lồng Bảo Điện")
   * Graceful dark-lacquer timber footbridges extending East & West from GrandGoldenLotusSanctuaryPavilion
   * (x = ±5.4..±13.2, z = -78), lined with 8 golden rail lanterns + 8 stretched vertical water reflections.
   */
  /** @internal */ buildGrandSanctuaryMoonLanternBridges(): void { return buildGrandSanctuaryMoonLanternBridgesImpl.call(this); }

  /**
   * Wave 54: 36 Glowing Lotus Hoa Đăng + 36 Crisp Underwater Reflections arranged in a serene
   * central-north constellation across the mirror-black lagoon (x = -28..+28, z = -48..-16).
   */
  /** @internal */ buildMidLagoonLotusConstellation(): void { return buildMidLagoonLotusConstellationImpl.call(this); }

  /**
   * Wave 54: 52 Far-South Horizon Golden Sky Lanterns (x = -86..+86, z = +68..+112, y = 16..82m) +
   * 52 Rippled Vertical Mirror Reflections rising behind SouthSanctuaryLanternPagoda.
   */
  /** @internal */ buildFarSouthHorizonLanternArc(): void { return buildFarSouthHorizonLanternArcImpl.call(this); }

  /**
   * Wave 55: 12 Concentric Golden Ripple Rings pulsing beneath the twin GrandSanctuaryMoonLanternBridges
   * (x = ±5.4..±13.2, z = -78) and along the central lagoon reflection axis.
   */
  /** @internal */ buildSanctuaryMoonBridgeRipples(): void { return buildSanctuaryMoonBridgeRipplesImpl.call(this); }

  /**
   * Wave 55: 16 Undulating Liquid-Gold Water Shimmer Ribbons across the outer East & West mirror
   * wings (|x| = 34..56, z = -46..-4), balancing the luminous water reflections laterally.
   */
  /** @internal */ buildEastWestOuterShimmerRibbons(): void { return buildEastWestOuterShimmerRibbonsImpl.call(this); }

  /**
   * Wave 55: 64 Grand Apex Golden Sky Lanterns (y = 96..158m, radius = 14..112m) +
   * 64 Rippled Vertical Mirror Reflections ascending into the highest ink-black vault.
   */
  /** @internal */ buildGrandApexSkyLanterns(): void { return buildGrandApexSkyLanternsImpl.call(this); }

  /**
   * Wave 56: Twin Octagonal Sanctuary Viewing Platforms ("Đôi Đài Vọng Nguyệt Bảo Điện Đông-Tây")
   * Anchored at (±15.2, 0, -78) at the tips of GrandSanctuaryMoonLanternBridges, each featuring
   * 4 golden corner lantern posts + vertical water reflections and a central glowing lotus brazier.
   */
  /** @internal */ buildSanctuaryEastWestViewingPlatforms(): void { return buildSanctuaryEastWestViewingPlatformsImpl.call(this); }

  /**
   * Wave 56: 28 Glowing Lotus Hoa Đăng + 28 Crisp Underwater Reflections drifting around the
   * twin Sanctuary Moon Bridges & Viewing Platforms (14 west + 14 east, |x| = 8..22, z = -88..-68).
   */
  /** @internal */ buildGrandBridgeChannelLotusDrift(): void { return buildGrandBridgeChannelLotusDriftImpl.call(this); }

  /**
   * Wave 56: 60 Low-Altitude 360-Degree Horizon Golden Sky Lanterns (radius = 66..108m, y = 3..26m) +
   * 60 Rippled Vertical Mirror Reflections lifting gently right off the pitch-black water horizon.
   */
  /** @internal */ buildLowHorizonGoldenDrift(): void { return buildLowHorizonGoldenDriftImpl.call(this); }

  /**
   * Wave 57: 12 Concentric Golden Ripple Rings pulsing around the Twin Sanctuary Viewing Platforms
   * (±15.2, -78) and their flanking octagonal lantern corners.
   */
  /** @internal */ buildViewingPlatformConcentricRipples(): void { return buildViewingPlatformConcentricRipplesImpl.call(this); }

  /**
   * Wave 57: 14 Undulating Liquid-Gold Water Shimmer Ribbons across the deep southern mirror
   * sanctuary (z = +46..+78), echoing the warm golden glow of the South Pagoda & Southern Piers.
   */
  /** @internal */ buildSouthLanternShimmerVeil(): void { return buildSouthLanternShimmerVeilImpl.call(this); }

  /**
   * Wave 57: 64 Far-North Starlight Brass Sky Lanterns (x = -68..+68, z = -124..-176, y = 24..136m) +
   * 64 Rippled Vertical Mirror Reflections extending the northern river of lanterns into infinity.
   */
  /** @internal */ buildNorthStarlightBrassLanterns(): void { return buildNorthStarlightBrassLanternsImpl.call(this); }

  /**
   * Wave 58: Southern Ceremonial Water Mirror Gate ("Nam Môn Soi Gương Đêm Đen") at (0, 0, 72)
   * Dark-lacquer 4-pillar portal behind SouthSanctuaryLanternPagoda with tiered eaves and
   * 4 hanging warm golden silk lanterns + 4 stretched vertical underwater reflections.
   */
  /** @internal */ buildSouthHorizonMirrorGate(): void { return buildSouthHorizonMirrorGateImpl.call(this); }

  /**
   * Wave 58: 24 Glowing Lotus Hoa Đăng + 24 Underwater Reflections drifting in a twin ceremonial
   * ribbon from SouthSanctuaryLanternPagoda (z = 59) through SouthHorizonMirrorGate (z = 72..82).
   */
  /** @internal */ buildSouthGateLotusProcession(): void { return buildSouthGateLotusProcessionImpl.call(this); }

  /**
   * Wave 58: 56 Mid-Altitude 360-Degree Amber Halo Sky Lanterns (radius = 52..94m, y = 32..82m) +
   * 56 Rippled Vertical Mirror Reflections enriching the seamless golden surround.
   */
  /** @internal */ buildMidHorizonAmberHaloLanterns(): void { return buildMidHorizonAmberHaloLanternsImpl.call(this); }

  /**
   * Wave 59: 10 Concentric Golden Ripple Rings pulsing around the 4 pillars of SouthHorizonMirrorGate
   * (0, 0, 72) and its flanking southern watch towers (±14, 74).
   */
  /** @internal */ buildSouthGateConcentricRipples(): void { return buildSouthGateConcentricRipplesImpl.call(this); }

  /**
   * Wave 59: Twin Southern Gate Lantern Watch Towers ("Đôi Lầu Đèn Canh Nam Môn") at (±14, 0, 74)
   * Slender dark-lacquer octagonal wooden watch towers flanking SouthHorizonMirrorGate with
   * tiered dark roofs, warm golden beacon chambers & stretched vertical underwater reflections.
   */
  /** @internal */ buildSouthGateSideLanternTowers(): void { return buildSouthGateSideLanternTowersImpl.call(this); }

  /**
   * Wave 59: 64 Upper-Halo 360-Degree Golden Silk Sky Lanterns (radius = 44..108m, y = 66..128m) +
   * 64 Rippled Vertical Mirror Reflections completing the upper-sky luminous cathedral.
   */
  /** @internal */ buildUpperHaloGoldenSilkLanterns(): void { return buildUpperHaloGoldenSilkLanternsImpl.call(this); }

  /**
   * Wave 60 Milestone: Grand Octagonal Southern Golden Lotus Sanctuary Pavilion ("Bảo Điện Hoa Sen Vàng Phương Nam")
   * Rising from the pitch-black mirror water at (0, 0, 88) beyond SouthHorizonMirrorGate, symmetrically
   * balancing the northern sanctuary pavilion with 8 pillars, glowing inner lotus sanctum & 8 eave lanterns + reflections.
   */
  /** @internal */ buildGrandSouthLotusSanctuaryPavilion(): void { return buildGrandSouthLotusSanctuaryPavilionImpl.call(this); }

  /**
   * Wave 60 Milestone: 40 Sacred Southern Mandala Lotus Hoa Đăng (16 inner + 24 outer) +
   * 40 Underwater Reflections orbiting GrandSouthLotusSanctuaryPavilion at (0, 0, 88).
   */
  /** @internal */ buildSouthSanctuaryLotusMandala(): void { return buildSouthSanctuaryLotusMandalaImpl.call(this); }

  /**
   * Wave 60 Milestone: 80 Celestial Southern Zenith River Sky Lanterns (z = +72..+136, y = 26..124m) +
   * 80 Rippled Vertical Mirror Reflections crowning the southern Golden Lotus Sanctuary Pavilion.
   */
  /** @internal */ buildMilestoneCelestialSouthRiver(): void { return buildMilestoneCelestialSouthRiverImpl.call(this); }

  /**
   * Wave 61: 14 Concentric Golden Ripple Rings pulsing around GrandSouthLotusSanctuaryPavilion
   * (0, 0, 88) and along the ceremonial approach from SouthHorizonMirrorGate.
   */
  /** @internal */ buildSouthSanctuaryConcentricRipples(): void { return buildSouthSanctuaryConcentricRipplesImpl.call(this); }

  /**
   * Wave 61: Dark-Basalt Southern Stepping-Stone Causeway ("Lối Đá Đèn Lồng Dẫn Bảo Điện Nam")
   * 8 stepping stones connecting SouthHorizonMirrorGate (z = 74.5) to GrandSouthLotusSanctuaryPavilion
   * (z = 82.5), flanked by 4 bronze-capped glowing water lanterns + 4 stretched vertical reflections.
   */
  /** @internal */ buildSouthSanctuarySteppingStoneCauseway(): void { return buildSouthSanctuarySteppingStoneCausewayImpl.call(this); }

  /**
   * Wave 61: 56 Deep Outer Southeast & Southwest Brass Sky Lanterns (|x| = 64..128, z = +54..+122, y = 20..98m)
   * + 56 Rippled Vertical Mirror Reflections framing the southern sanctuary wings.
   */
  /** @internal */ buildSouthEastWestOuterBrassLanterns(): void { return buildSouthEastWestOuterBrassLanternsImpl.call(this); }

  /**
   * Wave 62: Four Southern Sanctuary Flank Lantern Beacons ("Tứ Tháp Đèn Canh Bảo Điện Nam")
   * Slender dark-lacquer wooden lantern beacon towers guarding GrandSouthLotusSanctuaryPavilion
   * at (±14, 0, 80) and (±14, 0, 96) with glowing amber beacons + stretched vertical water reflections.
   */
  /** @internal */ buildSouthSanctuaryFlankBeacons(): void { return buildSouthSanctuaryFlankBeaconsImpl.call(this); }

  /**
   * Wave 62: 32 Glowing Lotus Hoa Đăng + 32 Underwater Reflections forming a sweeping southern
   * garland arc behind GrandSouthLotusSanctuaryPavilion (x = -36..+36, z = +94..+108).
   */
  /** @internal */ buildFarSouthLotusGarland(): void { return buildFarSouthLotusGarlandImpl.call(this); }

  /**
   * Wave 62: 60 Deep Outer Northeast & Northwest Silk Sky Lanterns (|x| = 64..128, z = -122..-54, y = 20..98m)
   * + 60 Rippled Vertical Mirror Reflections symmetrically balancing the southern outer wings.
   */
  /** @internal */ buildNorthEastWestOuterSilkLanterns(): void { return buildNorthEastWestOuterSilkLanternsImpl.call(this); }

  /**
   * Wave 63: 12 Concentric Golden Ripple Rings pulsing around the 4 Southern Sanctuary Flank Beacons
   * (±14, 80 & ±14, 96) and along the far-south lotus garland arc.
   */
  /** @internal */ buildSouthBeaconConcentricRipples(): void { return buildSouthBeaconConcentricRipplesImpl.call(this); }

  /**
   * Wave 63: 16 Undulating Liquid-Gold Mirror Shimmer Bands across the deep southern sanctuary
   * reflection plane (z = +74..+106), echoing the warm golden glow of the South Pavilion & 4 Beacons.
   */
  /** @internal */ buildSouthSanctuaryMirrorShimmerBands(): void { return buildSouthSanctuaryMirrorShimmerBandsImpl.call(this); }

  /**
   * Wave 63: 56 Inner-Mid 360-Degree Golden Ring Sky Lanterns (radius = 32..64m, y = 14..52m) +
   * 56 Rippled Vertical Mirror Reflections enriching the close-to-mid panoramic lantern canopy.
   */
  /** @internal */ buildInnerHorizonGoldenRing(): void { return buildInnerHorizonGoldenRingImpl.call(this); }

  /**
   * Wave 64: Twin Arched Southern Sanctuary Moon Lantern Bridges ("Đôi Cầu Nguyệt Đèn Lồng Bảo Điện Nam")
   * Graceful dark-lacquer timber footbridges extending East & West from GrandSouthLotusSanctuaryPavilion
   * (x = ±5.4..±13.2, z = +88), lined with 8 golden rail lanterns + 8 stretched vertical water reflections.
   */
  /** @internal */ buildSouthSanctuaryMoonLanternBridges(): void { return buildSouthSanctuaryMoonLanternBridgesImpl.call(this); }

  /**
   * Wave 64: 28 Glowing Lotus Hoa Đăng + 28 Underwater Reflections drifting around the
   * twin Southern Sanctuary Moon Lantern Bridges (14 west + 14 east, |x| = 7..20, z = +78..+98).
   */
  /** @internal */ buildSouthMoonBridgeLotusDrift(): void { return buildSouthMoonBridgeLotusDriftImpl.call(this); }

  /**
   * Wave 64: 60 Sweeping Mid-Sky Golden Ribbon Sky Lanterns (x = -88..+88, z = -72..+72, y = 44..96m) +
   * 60 Rippled Vertical Mirror Reflections weaving a luminous golden river across the ink-black vault.
   */
  /** @internal */ buildMidSkyGoldenRibbonLanterns(): void { return buildMidSkyGoldenRibbonLanternsImpl.call(this); }

  /**
   * Wave 65: Twin Octagonal Southern Sanctuary Viewing Platforms ("Đôi Đài Vọng Nguyệt Bảo Điện Nam")
   * Anchored at (±15.2, 0, +88) at the tips of SouthSanctuaryMoonLanternBridges, each featuring
   * 4 golden corner lantern posts + vertical water reflections and a central glowing lotus brazier.
   */
  /** @internal */ buildSouthSanctuaryViewingPlatforms(): void { return buildSouthSanctuaryViewingPlatformsImpl.call(this); }

  /**
   * Wave 65: 12 Concentric Golden Ripple Rings pulsing beneath SouthSanctuaryMoonLanternBridges
   * and around SouthSanctuaryViewingPlatforms (±15.2, +88).
   */
  /** @internal */ buildSouthMoonBridgeRipples(): void { return buildSouthMoonBridgeRipplesImpl.call(this); }

  /**
   * Wave 65: 64 High-Zenith Constellation Brass Sky Lanterns (y = 108..168m, radius = 12..118m) +
   * 64 Rippled Vertical Mirror Reflections expanding the starry golden canopy overhead.
   */
  /** @internal */ buildZenithConstellationBrassLanterns(): void { return buildZenithConstellationBrassLanternsImpl.call(this); }

  /**
   * Wave 66: Southern Pair of Ceremonial Lotus-Canopy Lantern Barges ("Đôi Thuyền Hoa Đăng Rước Lễ Phía Nam")
   * Silently gliding along the Southeast (+26, +64) and Southwest (-26, +64) lagoon flanks with glowing
   * lotus lanterns on deck and stretched golden underwater mirror reflections.
   */
  /** @internal */ buildSouthCeremonialBargePair(): void { return buildSouthCeremonialBargePairImpl.call(this); }

  /**
   * Wave 66: 12 Concentric Golden Ripple Rings pulsing along the Southeast & Southwest ceremonial
   * barge channels (x = ±26, z = +58..+70).
   */
  /** @internal */ buildSouthBargeChannelRipples(): void { return buildSouthBargeChannelRipplesImpl.call(this); }

  /**
   * Wave 66: 56 Mid-Horizon 360-Degree Silk Crown Sky Lanterns (radius = 68..112m, y = 38..88m) +
   * 56 Rippled Vertical Mirror Reflections enriching the seamless mid-sky golden halo.
   */
  /** @internal */ buildMidHorizonSilkCrown(): void { return buildMidHorizonSilkCrownImpl.call(this); }

  /**
   * Wave 67: Four Southern-Lagoon Dark-Basalt Stone Water Lanterns ("Tứ Trụ Đèn Đá Soi Gương Phía Nam")
   * Standing serenely in the mirror-black water at (±14, 0, 44) and (±14, 0, 62) with glowing amber
   * fireboxes and stretched vertical underwater mirror reflections.
   */
  /** @internal */ buildSouthCeremonialStoneLanterns(): void { return buildSouthCeremonialStoneLanternsImpl.call(this); }

  /**
   * Wave 67: 24 Glowing Lotus Hoa Đăng + 24 Crisp Underwater Reflections gently circling
   * the four Southern-Lagoon Stone Water Lanterns (6 per stone lantern).
   */
  /** @internal */ buildSouthStoneLotusDrift(): void { return buildSouthStoneLotusDriftImpl.call(this); }

  /**
   * Wave 67: 60 Deep-South Horizon Brass Curtain Sky Lanterns (x = -72..+72, z = +118..+166, y = 20..124m)
   * + 60 Rippled Vertical Mirror Reflections rising behind GrandSouthLotusSanctuaryPavilion.
   */
  /** @internal */ buildDeepHorizonSouthBrassCurtain(): void { return buildDeepHorizonSouthBrassCurtainImpl.call(this); }

  /**
   * Wave 41: Southern Ceremonial Wooden Lantern Bridge ("Cầu Gỗ Soi Đèn Phía Nam") at (0, 0, 40)
   * Low-arched dark-lacquer timber footbridge spanning the southern sanctuary channel,
   * lined with 8 warm amber rail lanterns + 8 stretched vertical water reflections.
   */
  /** @internal */ buildSouthCeremonialBridge(): void { return buildSouthCeremonialBridgeImpl.call(this); }

  /**
   * Wave 41: 24 Glowing Lotus Hoa Đăng + 24 Crisp Water Reflections drifting gently beneath
   * and around the Southern Ceremonial Bridge (x = -22..+22, z = 34..46).
   */
  /** @internal */ buildSouthBridgeLotusDrift(): void { return buildSouthBridgeLotusDriftImpl.call(this); }

  /**
   * Wave 41: 18 Far-North Liquid-Gold Water Shimmer Ribbons (z = -58..-84) mirroring the
   * Grand Gate, Bell & Drum Towers, and cascading golden sky lanterns on the ink-black water.
   */
  /** @internal */ buildFarNorthShimmerRibbons(): void { return buildFarNorthShimmerRibbonsImpl.call(this); }

  /**
   * Wave 38: 6 Ornate Dark-Timber & Bronze Ceremonial Floating Lantern Buoys ("Phao Đèn Lồng Vịnh Bắc")
   * Arranged in a sweeping crescent across the central-north mirror lagoon (z = -38..-52),
   * each casting a warm vertical reflection onto the pitch-black water.
   */
  /** @internal */ buildGrandLagoonLanternBuoys(): void { return buildGrandLagoonLanternBuoysImpl.call(this); }

  /**
   * Wave 38: 36 Glowing Lotus Hoa Đăng + 36 Crisp Water Reflections forming a luminous crescent
   * across the northern central lagoon between the Moon Bridge, Lotus Altar, and Lantern Buoys.
   */
  /** @internal */ buildCrescentLagoonHoaDang(): void { return buildCrescentLagoonHoaDangImpl.call(this); }

  /**
   * Wave 38: 48 Zenith Amber-Gold Sky Lanterns (y = 54..112m) + 48 Vertical Water Reflections
   * Ascending serenely into the pitch-black ink void overhead.
   */
  /** @internal */ buildZenithAmberLanterns(): void { return buildZenithAmberLanternsImpl.call(this); }

  /**
   * Wave 68: 12 Concentric Golden Halo Ripples beneath the 4 South Ceremonial Stone Lanterns
   * at (±14, 0, 44) and (±14, 0, 62), casting delicate expanding rings onto the mirror-black water.
   */
  /** @internal */ buildSouthStoneLanternHaloRipples(): void { return buildSouthStoneLanternHaloRipplesImpl.call(this); }

  /**
   * Wave 68: 14 Undulating Deep-South Mirror Water Shimmer Ribbons framing the southern
   * sanctuary corridor and ceremonial stone lanterns in warm liquid-gold reflections.
   */
  /** @internal */ buildDeepSouthShimmerRibbons(): void { return buildDeepSouthShimmerRibbonsImpl.call(this); }

  /**
   * Wave 68: 60 Luminous Golden-Amber Rising Sky Lanterns + 60 Rippled Mirror-Water Reflections
   * spanning the grand North–South ceremonial zenith corridor above the black-ink lake.
   */
  /** @internal */ buildNorthSouthAxisZenithLanterns(): void { return buildNorthSouthAxisZenithLanternsImpl.call(this); }

  /**
   * Wave 69: 2 Ceremonial East–West Sanctuary Lantern Piers at (±54, 0, 8),
   * silhouetted dark-lacquered timber decks with glowing golden corner lanterns
   * and submerged mirror-water reflections.
   */
  /** @internal */ buildEastWestSanctuaryLanternPiers(): void { return buildEastWestSanctuaryLanternPiersImpl.call(this); }

  /**
   * Wave 69: 32 Luminous Drifting Lotus Hoa Đăng + 32 Underwater Reflections
   * gliding along the East & West sanctuary pier channels.
   */
  /** @internal */ buildEastWestPierLotusStreams(): void { return buildEastWestPierLotusStreamsImpl.call(this); }

  /**
   * Wave 69: 64 Luminous Golden-Amber Rising Sky Lanterns + 64 Rippled Water Reflections
   * crowning the East & West ceremonial flanks against the pitch-black ink void.
   */
  /** @internal */ buildEastWestApexGoldLanterns(): void { return buildEastWestApexGoldLanternsImpl.call(this); }

  /**
   * Wave 70 Milestone: Grand East–West Twin Golden Lotus Sanctuary Pavilions at (±72, 0, 8),
   * completing the four-cardinal ceremonial water sanctuaries (North, South, East, West)
   * with two-tiered dark-lacquered octagonal pagoda roofs, glowing amber lotus cores, and water reflections.
   */
  /** @internal */ buildGrandEastWestTwinLotusSanctuaries(): void { return buildGrandEastWestTwinLotusSanctuariesImpl.call(this); }

  /**
   * Wave 70 Milestone: 40 Sacred Drifting Lotus Hoa Đăng + 40 Underwater Reflections
   * forming twin 20-lotus luminous mandalas encircling the East and West Sanctuary Pavilions.
   */
  /** @internal */ buildEastWestSanctuaryLotusMandala(): void { return buildEastWestSanctuaryLotusMandalaImpl.call(this); }

  /**
   * Wave 70 Milestone: 80 Luminous Golden-Amber Rising Sky Lanterns + 80 Rippled Mirror-Water
   * Reflections arching in a grand Celestial River along the East–West sanctuary axis.
   */
  /** @internal */ buildMilestoneCelestialEastWestRiver(): void { return buildMilestoneCelestialEastWestRiverImpl.call(this); }

  /**
   * Wave 71: 14 Concentric Golden Ripples encircling the East & West Sanctuary Pavilions
   * at (±72, 0, 8), 7 expanding luminous rings per pavilion on the mirror-black lake.
   */
  /** @internal */ buildEastWestSanctuaryConcentricRipples(): void { return buildEastWestSanctuaryConcentricRipplesImpl.call(this); }

  /**
   * Wave 71: Twin Obsidian Stepping-Stone Lantern Causeways connecting the East–West Piers
   * (±54, 0, 8) to the Grand East–West Twin Lotus Sanctuaries (±72, 0, 8), flanked by glowing low lanterns.
   */
  /** @internal */ buildEastWestSanctuaryCausewaySteppingStones(): void { return buildEastWestSanctuaryCausewaySteppingStonesImpl.call(this); }

  /**
   * Wave 71: 64 Far East–West Silk Curtain Sky Lanterns + 64 Rippled Vertical Reflections
   * framing the outer East & West sanctuary horizons against the pitch-black ink void.
   */
  /** @internal */ buildFarEastWestSilkCurtainLanterns(): void { return buildFarEastWestSilkCurtainLanternsImpl.call(this); }

  /**
   * Wave 72: 4 Ceremonial Flank Lantern Beacons guarding the East & West Sanctuaries
   * at (±72, 0, -6) and (±72, 0, 22), casting warm amber beacon light & mirror-water reflections.
   */
  /** @internal */ buildEastWestSanctuaryFlankBeacons(): void { return buildEastWestSanctuaryFlankBeaconsImpl.call(this); }

  /**
   * Wave 72: 32 Far East–West Outer Lotus Garland Hoa Đăng + 32 Underwater Reflections
   * arching softly behind the East & West Sanctuaries on the mirror-black lake.
   */
  /** @internal */ buildFarEastWestLotusGarland(): void { return buildFarEastWestLotusGarlandImpl.call(this); }

  /**
   * Wave 72: 64 Cardinal Zenith Halo Sky Lanterns + 64 Rippled Vertical Mirror-Water Reflections
   * forming a high luminous golden crown uniting the North, South, East & West Sanctuaries.
   */
  /** @internal */ buildCardinalZenithHaloLanterns(): void { return buildCardinalZenithHaloLanternsImpl.call(this); }

  /**
   * Wave 73: 12 Concentric Golden Ripples beneath the 4 East–West Sanctuary Flank Beacons
   * at (±72, 0, -6) and (±72, 0, 22), 3 nested rings per beacon on the mirror-black lake.
   */
  /** @internal */ buildEastWestBeaconConcentricRipples(): void { return buildEastWestBeaconConcentricRipplesImpl.call(this); }

  /**
   * Wave 73: 16 Undulating Golden-Amber Water Shimmer Bands across the East & West
   * sanctuary mirror channels, echoing warm pavilion lantern light on pitch-black water.
   */
  /** @internal */ buildEastWestSanctuaryMirrorShimmerBands(): void { return buildEastWestSanctuaryMirrorShimmerBandsImpl.call(this); }

  /**
   * Wave 73: 60 Mid-Horizon East–West Brass Crown Sky Lanterns + 60 Rippled Mirror-Water
   * Reflections gliding above the East & West sanctuary flanks against the ink-black void.
   */
  /** @internal */ buildMidHorizonEastWestBrassCrown(): void { return buildMidHorizonEastWestBrassCrownImpl.call(this); }

  /**
   * Wave 74: 4 Arched Moon Lantern Bridges linking the East & West Sanctuaries (±72, 0, 8)
   * to their North & South flank beacons, adorned with glowing railing lanterns & water reflections.
   */
  /** @internal */ buildEastWestSanctuaryMoonLanternBridges(): void { return buildEastWestSanctuaryMoonLanternBridgesImpl.call(this); }

  /**
   * Wave 74: 28 Luminous Drifting Lotus Hoa Đăng + 28 Underwater Reflections
   * gliding softly beneath and alongside the 4 East–West Sanctuary Moon Bridges.
   */
  /** @internal */ buildEastWestMoonBridgeLotusDrift(): void { return buildEastWestMoonBridgeLotusDriftImpl.call(this); }

  /**
   * Wave 74: 64 Upper Zenith Amber Silk Veil Sky Lanterns + 64 Rippled Vertical Reflections
   * drifting high across the pitch-black celestial dome above the entire mirror-black lake.
   */
  /** @internal */ buildUpperZenithAmberSilkVeil(): void { return buildUpperZenithAmberSilkVeilImpl.call(this); }

  /**
   * Wave 75: 2 Outer Viewing Platforms on the far flanks of the East & West Sanctuaries
   * at (±84.5, 0, 8), dark-lacquered timber decks with warm golden corner lanterns & water reflections.
   */
  /** @internal */ buildEastWestSanctuaryViewingPlatforms(): void { return buildEastWestSanctuaryViewingPlatformsImpl.call(this); }

  /**
   * Wave 75: 12 Concentric Golden Ripples beneath the 4 East–West Sanctuary Moon Bridges
   * at (±72, 0, -0.5) and (±72, 0, 16.5), 3 expanding rings per bridge on the mirror-black lake.
   */
  /** @internal */ buildEastWestMoonBridgeRipples(): void { return buildEastWestMoonBridgeRipplesImpl.call(this); }

  /**
   * Wave 75: 64 Diagonal Quadrant Golden Sky Lanterns + 64 Rippled Vertical Reflections
   * uniting the NE, NW, SE & SW quadrants into a seamless 360° golden canopy over the ink-black void.
   */
  /** @internal */ buildDiagonalQuadrantGoldLanterns(): void { return buildDiagonalQuadrantGoldLanternsImpl.call(this); }

  /**
   * Wave 76: 4 Diagonal Quadrant Ceremonial Stone Lanterns at (±42, 0, -40) and (±42, 0, 52),
   * anchoring the NE, NW, SE & SW mirror-water quadrants with warm amber fireboxes & reflections.
   */
  /** @internal */ buildDiagonalQuadrantStoneLanterns(): void { return buildDiagonalQuadrantStoneLanternsImpl.call(this); }

  /**
   * Wave 76: 32 Luminous Drifting Lotus Hoa Đăng + 32 Underwater Reflections
   * forming 4 sacred 8-lotus rings encircling the 4 Diagonal Quadrant Stone Lanterns.
   */
  /** @internal */ buildDiagonalQuadrantLotusRings(): void { return buildDiagonalQuadrantLotusRingsImpl.call(this); }

  /**
   * Wave 76: 64 Outer Horizon Amber Silk Ring Sky Lanterns + 64 Rippled Vertical Reflections
   * circling the distant 360° perimeter of the mirror-black lake against the #010103 void.
   */
  /** @internal */ buildOuterHorizonAmberSilkRing(): void { return buildOuterHorizonAmberSilkRingImpl.call(this); }

  /**
   * Wave 77: 12 Concentric Golden Halo Ripples beneath the 4 Diagonal Quadrant Stone Lanterns
   * at (±42, 0, -40) and (±42, 0, 52), 3 expanding rings per lantern on the mirror-black lake.
   */
  /** @internal */ buildDiagonalStoneHaloRipples(): void { return buildDiagonalStoneHaloRipplesImpl.call(this); }

  /**
   * Wave 77: 16 Undulating Diagonal Quadrant Water Shimmer Ribbons across the NE, NW, SE & SW
   * mirror-black channels, weaving warm liquid-gold reflection streaks across the dark lake.
   */
  /** @internal */ buildDiagonalQuadrantShimmerRibbons(): void { return buildDiagonalQuadrantShimmerRibbonsImpl.call(this); }

  /**
   * Wave 77: 64 High Zenith Brass Constellation Sky Lanterns + 64 Rippled Vertical Reflections
   * drifting high in the pitch-black #010103 celestial void above the central mirror lake.
   */
  /** @internal */ buildHighZenithBrassConstellation(): void { return buildHighZenithBrassConstellationImpl.call(this); }

  /**
   * Wave 78 (Grounded): 4 Diagonal Mirror-Water Torii Gates at (±56, 0, -52) and (±56, 0, 64),
   * each anchored cleanly onto a mossy rock islet, stepped stone masonry plinth, timber landing deck,
   * guardian stone lanterns, 3D warm hanging lanterns & water reflections.
   */
  /** @internal */ buildDiagonalMirrorWaterToriiGates(): void { return buildDiagonalMirrorWaterToriiGatesImpl.call(this); }

  /**
   * Wave 78: 32 Luminous Drifting Lotus Hoa Đăng + 32 Underwater Reflections
   * processing gracefully through the 4 Diagonal Mirror-Water Gates toward the lagoon center.
   */
  /** @internal */ buildDiagonalGateLotusProcessions(): void { return buildDiagonalGateLotusProcessionsImpl.call(this); }

  /**
   * Wave 78: 64 Mid-Sky Spiral Amber Sky Lanterns + 64 Rippled Vertical Mirror-Water Reflections
   * ascending in a gentle double-helix spiral over the central lagoon against the #010103 void.
   */
  /** @internal */ buildMidSkySpiralAmberLanterns(): void { return buildMidSkySpiralAmberLanternsImpl.call(this); }

  /**
   * Wave 79: 12 Concentric Golden Ripples beneath the 4 Diagonal Mirror-Water Gates
   * at (±56, 0, -52) and (±56, 0, 64), 3 expanding rings per gate on the mirror-black water.
   */
  /** @internal */ buildDiagonalToriiConcentricRipples(): void { return buildDiagonalToriiConcentricRipplesImpl.call(this); }

  /**
   * Wave 79: 16 Undulating Outer Quadrant Water Shimmer Veil Ribbons framing the distant
   * diagonal mirror-water approaches (r ∈ [64, 92]) in warm golden-amber reflections.
   */
  /** @internal */ buildOuterQuadrantMirrorShimmerVeil(): void { return buildOuterQuadrantMirrorShimmerVeilImpl.call(this); }

  /**
   * Wave 79: 64 Lower Horizon Warm Gold Halo Sky Lanterns + 64 Rippled Vertical Reflections
   * hovering low above the 360° perimeter, casting long liquid-gold trails onto the mirror-black lake.
   */
  /** @internal */ buildLowerHorizonWarmGoldHalo(): void { return buildLowerHorizonWarmGoldHaloImpl.call(this); }

  /**
   * Wave 80 Milestone: 4 Grand Octagonal Mirror Sky-Lantern Pagodas at (±74, 0, -68) and (±74, 0, 78),
   * completing the sacred 8-Direction Octagonal Sanctuary Ring with triple-tiered golden-eaved roofs,
   * glowing lotus cores, spires, and additive mirror-water reflections.
   */
  /** @internal */ buildGrandOctagonalMirrorSkyLanternPagodas(): void { return buildGrandOctagonalMirrorSkyLanternPagodasImpl.call(this); }

  /**
   * Wave 80 Milestone: 48 Sacred Drifting Lotus Hoa Đăng + 48 Underwater Reflections
   * forming four 12-lotus luminous rings encircling the 4 Diagonal Milestone Pagodas.
   */
  /** @internal */ buildEightDirectionSacredLotusRing(): void { return buildEightDirectionSacredLotusRingImpl.call(this); }

  /**
   * Wave 80 Milestone: 96 Celestial Octagon Canopy Sky Lanterns + 96 Rippled Vertical Reflections
   * forming an 8-fold golden lantern dome crowning the pitch-black #010103 sky and mirror-black lake.
   */
  /** @internal */ buildMilestoneCelestialOctagonCanopy(): void { return buildMilestoneCelestialOctagonCanopyImpl.call(this); }

  /**
   * Wave 81: 16 Concentric Golden Ripples encircling the 4 Grand Octagonal Mirror Pagodas
   * at (±74, 0, -68) and (±74, 0, 78), 4 expanding rings per pagoda on the mirror-black lake.
   */
  /** @internal */ buildOctagonalPagodaConcentricRipples(): void { return buildOctagonalPagodaConcentricRipplesImpl.call(this); }

  /**
   * Wave 81: 4 Obsidian Stepping-Stone Lantern Causeways connecting the Diagonal Torii Gates
   * to the 4 Grand Octagonal Mirror Pagodas, lined with glowing low lanterns & water reflections.
   */
  /** @internal */ buildOctagonalPagodaSteppingStoneCauseways(): void { return buildOctagonalPagodaSteppingStoneCausewaysImpl.call(this); }

  /**
   * Wave 81: 64 Far Octagonal Horizon Silk Curtain Sky Lanterns + 64 Rippled Vertical Reflections
   * framing the outer diagonal horizons behind the 4 Grand Octagonal Pagodas against #010103.
   */
  /** @internal */ buildFarOctagonalHorizonSilkCurtain(): void { return buildFarOctagonalHorizonSilkCurtainImpl.call(this); }

  /**
   * Wave 82: 4 Inner Mirror-Lake Lotus Archways at (±24, 0, -24) and (±24, 0, 32),
   * framing the central lagoon heart with dark-lacquered twin columns, warm hanging lanterns & reflections.
   */
  /** @internal */ buildInnerMirrorLakeLotusArchways(): void { return buildInnerMirrorLakeLotusArchwaysImpl.call(this); }

  /**
   * Wave 82: 32 Luminous Drifting Lotus Hoa Đăng + 32 Underwater Reflections
   * forming four intimate 8-lotus garlands embracing the 4 Inner Mirror-Lake Archways.
   */
  /** @internal */ buildInnerArchwayLotusGarlands(): void { return buildInnerArchwayLotusGarlandsImpl.call(this); }

  /**
   * Wave 82: 64 Central Zenith Golden Crown Sky Lanterns + 64 Rippled Vertical Mirror-Water
   * Reflections floating directly above the central lagoon heart against the #010103 void.
   */
  /** @internal */ buildCentralZenithGoldenCrown(): void { return buildCentralZenithGoldenCrownImpl.call(this); }

  /**
   * Wave 83: 12 Concentric Golden Ripples beneath the 4 Inner Mirror-Lake Lotus Archways
   * at (±24, 0, -24) and (±24, 0, 32), 3 expanding rings per archway on the mirror-black lake.
   */
  /** @internal */ buildInnerArchwayConcentricRipples(): void { return buildInnerArchwayConcentricRipplesImpl.call(this); }

  /**
   * Wave 83: 16 Undulating Inner Lagoon Mirror Shimmer Ribbons weaving warm liquid-gold
   * reflection streaks across the central mirror-black water (r ∈ [16, 36]).
   */
  /** @internal */ buildInnerLagoonMirrorShimmerRibbons(): void { return buildInnerLagoonMirrorShimmerRibbonsImpl.call(this); }

  /**
   * Wave 83: 64 Mid-Low Brass Lantern Veil Sky Lanterns + 64 Rippled Vertical Mirror-Water
   * Reflections gliding smoothly at intimate mid-low altitude (y ∈ [12, 34]) over the dark lake.
   */
  /** @internal */ buildMidLowBrassLanternVeil(): void { return buildMidLowBrassLanternVeilImpl.call(this); }

  /**
   * Wave 84: 2 Silhouetted East–West Ceremonial Lantern Barges gliding serenely
   * along the East & West sanctuary channels at (±48, 0, 8) with warm deck lanterns & water reflections.
   */
  /** @internal */ buildEastWestCeremonialBargePair(): void { return buildEastWestCeremonialBargePairImpl.call(this); }

  /**
   * Wave 84: 12 Concentric Golden Ripples along the East & West ceremonial barge channels
   * at x = ±48, gently pulsing across the mirror-black lake.
   */
  /** @internal */ buildEastWestBargeChannelRipples(): void { return buildEastWestBargeChannelRipplesImpl.call(this); }

  /**
   * Wave 84: 64 Deep Zenith Silk Constellation Sky Lanterns + 64 Rippled Vertical Reflections
   * drifting high in the pitch-black #010103 sky vault (y ∈ [62, 108]) above the mirror lake.
   */
  /** @internal */ buildDeepZenithSilkConstellation(): void { return buildDeepZenithSilkConstellationImpl.call(this); }

  /**
   * Wave 85: 8 Outer Cardinal Mirror-Water Lantern Bell Buoys bobbing gently in a wide
   * symmetric ring (r = 62) with glowing golden lanterns and additive water reflections.
   */
  /** @internal */ buildOuterCardinalMirrorBellBuoys(): void { return buildOuterCardinalMirrorBellBuoysImpl.call(this); }

  /**
   * Wave 85: 36 Outer Ring Lotus Constellation Hoa Đăng + 36 Underwater Reflections
   * drifting gracefully along the outer mirror-water perimeter (r ∈ [58, 70]).
   */
  /** @internal */ buildOuterRingLotusConstellation(): void { return buildOuterRingLotusConstellationImpl.call(this); }

  /**
   * Wave 85: 64 Mid-Horizon Amber Cascade Sky Lanterns + 64 Rippled Vertical Reflections
   * rising in a luminous 360° cascade (r ∈ [52, 92], y ∈ [18, 54]) over the mirror-black lake.
   */
  /** @internal */ buildMidHorizonAmberCascade(): void { return buildMidHorizonAmberCascadeImpl.call(this); }

  /**
   * Wave 86: 16 Concentric Golden Ripples encircling the 8 Outer Cardinal Mirror Bell Buoys
   * (r = 62), 2 expanding rings per buoy across the mirror-black lake.
   */
  /** @internal */ buildOuterBellBuoyConcentricRipples(): void { return buildOuterBellBuoyConcentricRipplesImpl.call(this); }

  /**
   * Wave 86: 18 Undulating Far Horizon Mirror Shimmer Bands spanning the distant 360° perimeter
   * (r ∈ [78, 108]), echoing golden lantern reflections across the pitch-black water.
   */
  /** @internal */ buildFarHorizonMirrorShimmerBands(): void { return buildFarHorizonMirrorShimmerBandsImpl.call(this); }

  /**
   * Wave 86: 64 Upper Celestial Gold Arch Sky Lanterns + 64 Rippled Vertical Reflections
   * sweeping in two crossing high-altitude golden arches above the mirror-black lake.
   */
  /** @internal */ buildUpperCelestialGoldArchLanterns(): void { return buildUpperCelestialGoldArchLanternsImpl.call(this); }

  /**
   * Wave 6 Upgrade: Connects isolated NW/NE/SW/SE Torii pads, mid-right archway/bridge,
   * and outer bays with grounded timber boardwalks, stepping stones, coastal rocky promontories,
   * reed/lotus islets, moored fisherman skiffs with bow lanterns, and bay hoa đăng drifts.
   */
  /** @internal */ buildShorelineConnectivityAndBays(): void { return buildShorelineConnectivityAndBaysImpl.call(this); }

  /**
   * Globally batches repetitive static meshes sharing identical materials across ALL static
   * top-level Groups into a single `StaticBatchedWorld` group (slashing 1,300+ static draw calls
   * down to ~20), and converts repeated static silk lantern meshes into per-material InstancedMeshes
   * (preserving vLocalPos for ribs/glow). Preserves every named Group and animated root.
   */
  /** @internal */ batchStaticGroupsForDrawCallHygiene(): void { return batchStaticGroupsForDrawCallHygieneImpl.call(this); }

  /**
   * Consolidates duplicate shader-driven InstancedMeshes across wave layers into a single
   * primary InstancedMesh per shader+geometry signature. Slashes ~288 instanced draw calls
   * and ~119 WebGL shader programs down to ~25 while keeping absorbed named stubs hidden
   * (`visible = false`, 0 draw calls) so scene graph queries remain 100% compatible.
   */
  /** @internal */ consolidateInstancedMeshes(): void { return consolidateInstancedMeshesImpl.call(this); }
  /** @internal */ buildUniversalLanternSpiritRoots(): void { return buildUniversalLanternSpiritRootsImpl.call(this); }

  public update(deltaTime: number, elapsedTime: number): void { return updateLanternNightImpl.call(this, deltaTime, elapsedTime); }

  public render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    if (!this.isInitialized) return;
    if (typeof renderer.getPixelRatio === 'function') {
      const pr = renderer.getPixelRatio();
      if (this.emberMaterial) this.emberMaterial.uniforms.uPixelRatio.value = pr;
      if (this.waterFireflyMaterial) this.waterFireflyMaterial.uniforms.uPixelRatio.value = pr;
      if (this.deepSkyLanternMaterial) this.deepSkyLanternMaterial.uniforms.uPixelRatio.value = pr;
      if (this.deepSkyLanternReflMaterial) this.deepSkyLanternReflMaterial.uniforms.uPixelRatio.value = pr;
      if (this.horizonSparkMaterial) this.horizonSparkMaterial.uniforms.uPixelRatio.value = pr;
      if (this.zenithDustMaterial) this.zenithDustMaterial.uniforms.uPixelRatio.value = pr;
      if (this.rearEmberMat) this.rearEmberMat.uniforms.uPixelRatio.value = pr;
      if (this.rearFireflyMat) this.rearFireflyMat.uniforms.uPixelRatio.value = pr;
    }
    if (this.pipeline) {
      this.pipeline.renderFrame(renderer, camera, this.lastDeltaTime, this.lastElapsedTime);
    } else {
      renderer.render(this.scene, camera);
    }
  }

  public setAudioEnergy(bass: number, mid: number, _treble: number): void { return setAudioEnergyImpl.call(this, bass, mid, _treble); }

  public updateConfig(newConfig: Partial<SpaceConfig>): void { return updateLanternNightConfigImpl.call(this, newConfig); }

  public getGroundHeight(x: number, z: number): number {
    return getLanternNightHeight(x, z);
  }

  public getSpawnPoint(): ISpawnPoint {
    const x = this.currentConfig?.camera?.spawnPosition?.[0] ?? 0;
    const z = this.currentConfig?.camera?.spawnPosition?.[2] ?? 22;
    const groundY = this.getGroundHeight(x, z);
    const heightOffset = this.currentConfig?.camera?.heightOffset ?? 1.65;
    const lookAt = this.currentConfig?.camera?.lookAt ?? [0, 5.2, -32];
    return {
      position: new THREE.Vector3(x, groundY + heightOffset, z),
      lookAt: new THREE.Vector3(lookAt[0], lookAt[1], lookAt[2])
    };
  }

  public getWanderBounds(): IWanderBounds {
    const radius = this.currentConfig?.camera?.wanderRadius ?? 95;
    return {
      radius,
      center: new THREE.Vector3(0, 0, 0),
      minX: -radius,
      maxX: radius,
      minZ: -radius,
      maxZ: radius
    };
  }

  public getPointsOfInterest(): IPointOfInterest[] { return getLanternNightPointsOfInterestImpl(); }

  public dispose(): void { return disposeLanternNightImpl.call(this); }
}
