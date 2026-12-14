import * as THREE from 'three';
import type { SpaceConfig } from '../../../../../shared/types/space';
import type { IPointOfInterest } from '../../../ISpace';
import { ThreeResourceDisposer } from '../../../ThreeResourceDisposer';
import { disposePbrTextureSet } from '../../../textures/pbrTextures';
import type { LanternNightScene } from '../LanternNightScene';

export function updateLanternNight(this: LanternNightScene, deltaTime: number, elapsedTime: number): void {
    if (!this.isInitialized) return;
    this.lastDeltaTime = deltaTime;
    this.lastElapsedTime = elapsedTime;

    if (this.skyMaterial) this.skyMaterial.uniforms.uTime.value = elapsedTime;
    if (this.waterMaterial) this.waterMaterial.uniforms.uTime.value = elapsedTime;
    for (const sm of this.sharedShaderMats) {
      if (sm.uniforms.uTime) sm.uniforms.uTime.value = elapsedTime;
    }
    if (this.skyLanternMaterial) this.skyLanternMaterial.uniforms.uTime.value = elapsedTime;
    if (this.spiritRootMaterial) this.spiritRootMaterial.uniforms.uTime.value = elapsedTime;
    if (this.skyLanternReflMaterial) this.skyLanternReflMaterial.uniforms.uTime.value = elapsedTime;
    if (this.brassLanternMaterial) this.brassLanternMaterial.uniforms.uTime.value = elapsedTime;
    if (this.brassLanternReflMaterial) this.brassLanternReflMaterial.uniforms.uTime.value = elapsedTime;
    if (this.hangingLanternMaterial) this.hangingLanternMaterial.uniforms.uTime.value = elapsedTime;
    if (this.hangingLanternReflMaterial) this.hangingLanternReflMaterial.uniforms.uTime.value = elapsedTime;
    if (this.hoaDangMaterial) this.hoaDangMaterial.uniforms.uTime.value = elapsedTime;
    if (this.hoaDangReflMaterial) this.hoaDangReflMaterial.uniforms.uTime.value = elapsedTime;
    if (this.rippleMaterial) this.rippleMaterial.uniforms.uTime.value = elapsedTime;
    if (this.emberMaterial) this.emberMaterial.uniforms.uTime.value = elapsedTime;
    if (this.boatWakeMaterial) this.boatWakeMaterial.uniforms.uTime.value = elapsedTime;
    if (this.petalMaterial) this.petalMaterial.uniforms.uTime.value = elapsedTime;
    if (this.horizonLanternMaterial) this.horizonLanternMaterial.uniforms.uTime.value = elapsedTime;
    if (this.horizonLanternReflMaterial) this.horizonLanternReflMaterial.uniforms.uTime.value = elapsedTime;
    if (this.waterFireflyMaterial) this.waterFireflyMaterial.uniforms.uTime.value = elapsedTime;
    if (this.lanternAuraMaterial) this.lanternAuraMaterial.uniforms.uTime.value = elapsedTime;
    if (this.lanternAuraReflMaterial) this.lanternAuraReflMaterial.uniforms.uTime.value = elapsedTime;
    if (this.koiMaterial) this.koiMaterial.uniforms.uTime.value = elapsedTime;
    if (this.dropRippleMaterial) this.dropRippleMaterial.uniforms.uTime.value = elapsedTime;
    if (this.deepSkyLanternMaterial) this.deepSkyLanternMaterial.uniforms.uTime.value = elapsedTime;
    if (this.deepSkyLanternReflMaterial) this.deepSkyLanternReflMaterial.uniforms.uTime.value = elapsedTime;
    if (this.surfaceMistMaterial) this.surfaceMistMaterial.uniforms.uTime.value = elapsedTime;
    if (this.lotusPadMaterial) this.lotusPadMaterial.uniforms.uTime.value = elapsedTime;
    if (this.incenseSmokeMaterial) this.incenseSmokeMaterial.uniforms.uTime.value = elapsedTime;
    if (this.wishRibbonMaterial) this.wishRibbonMaterial.uniforms.uTime.value = elapsedTime;
    if (this.wishRibbonReflMaterial) this.wishRibbonReflMaterial.uniforms.uTime.value = elapsedTime;
    if (this.shimmerColumnMaterial) this.shimmerColumnMaterial.uniforms.uTime.value = elapsedTime;
    if (this.paperBoatMaterial) this.paperBoatMaterial.uniforms.uTime.value = elapsedTime;
    if (this.paperBoatReflMaterial) this.paperBoatReflMaterial.uniforms.uTime.value = elapsedTime;
    if (this.spiralLanternMaterial) this.spiralLanternMaterial.uniforms.uTime.value = elapsedTime;
    if (this.spiralLanternReflMaterial) this.spiralLanternReflMaterial.uniforms.uTime.value = elapsedTime;
    if (this.landmarkRippleMaterial) this.landmarkRippleMaterial.uniforms.uTime.value = elapsedTime;
    if (this.pierLotusStreamMat) this.pierLotusStreamMat.uniforms.uTime.value = elapsedTime;
    if (this.pierLotusStreamReflMat) this.pierLotusStreamReflMat.uniforms.uTime.value = elapsedTime;
    if (this.horizonSparkMaterial) this.horizonSparkMaterial.uniforms.uTime.value = elapsedTime;
    if (this.zenithDustMaterial) this.zenithDustMaterial.uniforms.uTime.value = elapsedTime;
    if (this.clusterRippleMaterial) this.clusterRippleMaterial.uniforms.uTime.value = elapsedTime;
    if (this.altarHaloMat) this.altarHaloMat.uniforms.uTime.value = elapsedTime;
    if (this.altarHaloReflMat) this.altarHaloReflMat.uniforms.uTime.value = elapsedTime;
    if (this.lotusBudMat) this.lotusBudMat.uniforms.uTime.value = elapsedTime;
    if (this.lotusBudReflMat) this.lotusBudReflMat.uniforms.uTime.value = elapsedTime;
    if (this.miniBrassMat) this.miniBrassMat.uniforms.uTime.value = elapsedTime;
    if (this.miniBrassReflMat) this.miniBrassReflMat.uniforms.uTime.value = elapsedTime;
    if (this.starHoaDangMat) this.starHoaDangMat.uniforms.uTime.value = elapsedTime;
    if (this.starHoaDangReflMat) this.starHoaDangReflMat.uniforms.uTime.value = elapsedTime;
    if (this.beaconRippleMat) this.beaconRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.diamondLanternMat) this.diamondLanternMat.uniforms.uTime.value = elapsedTime;
    if (this.diamondLanternReflMat) this.diamondLanternReflMat.uniforms.uTime.value = elapsedTime;
    if (this.pierDropRippleMat) this.pierDropRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.horizonHoaDangMat) this.horizonHoaDangMat.uniforms.uTime.value = elapsedTime;
    if (this.horizonHoaDangReflMat) this.horizonHoaDangReflMat.uniforms.uTime.value = elapsedTime;
    if (this.farKioskRippleMat) this.farKioskRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.launchBrassMat) this.launchBrassMat.uniforms.uTime.value = elapsedTime;
    if (this.launchBrassReflMat) this.launchBrassReflMat.uniforms.uTime.value = elapsedTime;
    if (this.innerHoaDangMat) this.innerHoaDangMat.uniforms.uTime.value = elapsedTime;
    if (this.innerHoaDangReflMat) this.innerHoaDangReflMat.uniforms.uTime.value = elapsedTime;
    if (this.teaRaftRippleMat) this.teaRaftRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.copperLanternMat) this.copperLanternMat.uniforms.uTime.value = elapsedTime;
    if (this.copperLanternReflMat) this.copperLanternReflMat.uniforms.uTime.value = elapsedTime;
    if (this.workshopRippleMat) this.workshopRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.rearHoaDangMat) this.rearHoaDangMat.uniforms.uTime.value = elapsedTime;
    if (this.rearHoaDangReflMat) this.rearHoaDangReflMat.uniforms.uTime.value = elapsedTime;
    if (this.teaHouseRippleMat) this.teaHouseRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.rearSkyLanternMat) this.rearSkyLanternMat.uniforms.uTime.value = elapsedTime;
    if (this.rearSkyLanternReflMat) this.rearSkyLanternReflMat.uniforms.uTime.value = elapsedTime;
    if (this.rearKoiMat) this.rearKoiMat.uniforms.uTime.value = elapsedTime;
    if (this.midAuraMat) this.midAuraMat.uniforms.uTime.value = elapsedTime;
    if (this.midAuraReflMat) this.midAuraReflMat.uniforms.uTime.value = elapsedTime;
    if (this.rearEmberMat) this.rearEmberMat.uniforms.uTime.value = elapsedTime;
    if (this.horizonCrownMat) this.horizonCrownMat.uniforms.uTime.value = elapsedTime;
    if (this.horizonCrownReflMat) this.horizonCrownReflMat.uniforms.uTime.value = elapsedTime;
    if (this.fgShimmerMat) this.fgShimmerMat.uniforms.uTime.value = elapsedTime;
    if (this.rearBudMat) this.rearBudMat.uniforms.uTime.value = elapsedTime;
    if (this.rearBudReflMat) this.rearBudReflMat.uniforms.uTime.value = elapsedTime;
    if (this.outerWishMat) this.outerWishMat.uniforms.uTime.value = elapsedTime;
    if (this.outerWishReflMat) this.outerWishReflMat.uniforms.uTime.value = elapsedTime;
    if (this.outerPaperBoatMat) this.outerPaperBoatMat.uniforms.uTime.value = elapsedTime;
    if (this.outerPaperBoatReflMat) this.outerPaperBoatReflMat.uniforms.uTime.value = elapsedTime;
    if (this.midHighSilkMat) this.midHighSilkMat.uniforms.uTime.value = elapsedTime;
    if (this.midHighSilkReflMat) this.midHighSilkReflMat.uniforms.uTime.value = elapsedTime;
    if (this.outerLotusRingMat) this.outerLotusRingMat.uniforms.uTime.value = elapsedTime;
    if (this.outerLotusRingReflMat) this.outerLotusRingReflMat.uniforms.uTime.value = elapsedTime;
    if (this.rearFireflyMat) this.rearFireflyMat.uniforms.uTime.value = elapsedTime;
    if (this.lowMidBrassMat) this.lowMidBrassMat.uniforms.uTime.value = elapsedTime;
    if (this.lowMidBrassReflMat) this.lowMidBrassReflMat.uniforms.uTime.value = elapsedTime;
    if (this.outerSanctuaryRippleMat) this.outerSanctuaryRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.farCurtainLanternMat) this.farCurtainLanternMat.uniforms.uTime.value = elapsedTime;
    if (this.farCurtainLanternReflMat) this.farCurtainLanternReflMat.uniforms.uTime.value = elapsedTime;
    if (this.eastCorridorHoaDangMat) this.eastCorridorHoaDangMat.uniforms.uTime.value = elapsedTime;
    if (this.eastCorridorHoaDangReflMat) this.eastCorridorHoaDangReflMat.uniforms.uTime.value = elapsedTime;
    if (this.highAltGoldMat) this.highAltGoldMat.uniforms.uTime.value = elapsedTime;
    if (this.highAltGoldReflMat) this.highAltGoldReflMat.uniforms.uTime.value = elapsedTime;
    if (this.channelHoaDangMat) this.channelHoaDangMat.uniforms.uTime.value = elapsedTime;
    if (this.channelHoaDangReflMat) this.channelHoaDangReflMat.uniforms.uTime.value = elapsedTime;
    if (this.northHorizonBrassMat) this.northHorizonBrassMat.uniforms.uTime.value = elapsedTime;
    if (this.northHorizonBrassReflMat) this.northHorizonBrassReflMat.uniforms.uTime.value = elapsedTime;
    if (this.westCorridorHoaDangMat) this.westCorridorHoaDangMat.uniforms.uTime.value = elapsedTime;
    if (this.westCorridorHoaDangReflMat) this.westCorridorHoaDangReflMat.uniforms.uTime.value = elapsedTime;
    if (this.crescentHoaDangMat) this.crescentHoaDangMat.uniforms.uTime.value = elapsedTime;
    if (this.crescentHoaDangReflMat) this.crescentHoaDangReflMat.uniforms.uTime.value = elapsedTime;
    if (this.zenithAmberMat) this.zenithAmberMat.uniforms.uTime.value = elapsedTime;
    if (this.zenithAmberReflMat) this.zenithAmberReflMat.uniforms.uTime.value = elapsedTime;
    if (this.gateLotusProcMat) this.gateLotusProcMat.uniforms.uTime.value = elapsedTime;
    if (this.gateLotusProcReflMat) this.gateLotusProcReflMat.uniforms.uTime.value = elapsedTime;
    if (this.zenithCrownLanternMat) this.zenithCrownLanternMat.uniforms.uTime.value = elapsedTime;
    if (this.zenithCrownLanternReflMat) this.zenithCrownLanternReflMat.uniforms.uTime.value = elapsedTime;
    if (this.grandGateRippleMat) this.grandGateRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.southSanctuaryLanternMat) this.southSanctuaryLanternMat.uniforms.uTime.value = elapsedTime;
    if (this.southSanctuaryLanternReflMat) this.southSanctuaryLanternReflMat.uniforms.uTime.value = elapsedTime;

    for (const gb of this.grandLagoonBuoys) {
      gb.group.position.y = 0.02 + Math.sin(elapsedTime * 1.15 + gb.phase) * 0.032;
      gb.group.rotation.z = Math.sin(elapsedTime * 0.85 + gb.phase) * 0.026;
    }
    if (this.westCorridorHoaDangMat) this.westCorridorHoaDangMat.uniforms.uTime.value = elapsedTime;
    if (this.westCorridorHoaDangReflMat) this.westCorridorHoaDangReflMat.uniforms.uTime.value = elapsedTime;
    if (this.pavilionRippleMat) this.pavilionRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.gateLotusProcMat) this.gateLotusProcMat.uniforms.uTime.value = elapsedTime;
    if (this.gateLotusProcReflMat) this.gateLotusProcReflMat.uniforms.uTime.value = elapsedTime;
    if (this.zenithCrownLanternMat) this.zenithCrownLanternMat.uniforms.uTime.value = elapsedTime;
    if (this.zenithCrownLanternReflMat) this.zenithCrownLanternReflMat.uniforms.uTime.value = elapsedTime;
    if (this.grandGateRippleMat) this.grandGateRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.southSanctuaryLanternMat) this.southSanctuaryLanternMat.uniforms.uTime.value = elapsedTime;
    if (this.southSanctuaryLanternReflMat) this.southSanctuaryLanternReflMat.uniforms.uTime.value = elapsedTime;
    if (this.northLotusArcMat) this.northLotusArcMat.uniforms.uTime.value = elapsedTime;
    if (this.northLotusArcReflMat) this.northLotusArcReflMat.uniforms.uTime.value = elapsedTime;
    if (this.northCascadeLanternMat) this.northCascadeLanternMat.uniforms.uTime.value = elapsedTime;
    if (this.northCascadeLanternReflMat) this.northCascadeLanternReflMat.uniforms.uTime.value = elapsedTime;
    if (this.midLakeShimmerMat) this.midLakeShimmerMat.uniforms.uTime.value = elapsedTime;
    if (this.eastWestHorizonLanternMat) this.eastWestHorizonLanternMat.uniforms.uTime.value = elapsedTime;
    if (this.eastWestHorizonLanternReflMat) this.eastWestHorizonLanternReflMat.uniforms.uTime.value = elapsedTime;
    if (this.southBridgeLotusMat) this.southBridgeLotusMat.uniforms.uTime.value = elapsedTime;
    if (this.southBridgeLotusReflMat) this.southBridgeLotusReflMat.uniforms.uTime.value = elapsedTime;
    if (this.farNorthShimmerMat) this.farNorthShimmerMat.uniforms.uTime.value = elapsedTime;
    if (this.southPagodaRippleMat) this.southPagodaRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.deepHorizonLanternMat) this.deepHorizonLanternMat.uniforms.uTime.value = elapsedTime;
    if (this.deepHorizonLanternReflMat) this.deepHorizonLanternReflMat.uniforms.uTime.value = elapsedTime;
    if (this.southPagodaLotusMat) this.southPagodaLotusMat.uniforms.uTime.value = elapsedTime;
    if (this.southPagodaLotusReflMat) this.southPagodaLotusReflMat.uniforms.uTime.value = elapsedTime;
    if (this.upperZenithSilkMat) this.upperZenithSilkMat.uniforms.uTime.value = elapsedTime;
    if (this.upperZenithSilkReflMat) this.upperZenithSilkReflMat.uniforms.uTime.value = elapsedTime;
    if (this.bargeChannelRippleMat) this.bargeChannelRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.innerLagoonSilkMat) this.innerLagoonSilkMat.uniforms.uTime.value = elapsedTime;
    if (this.innerLagoonSilkReflMat) this.innerLagoonSilkReflMat.uniforms.uTime.value = elapsedTime;
    if (this.outerFlankLotusMat) this.outerFlankLotusMat.uniforms.uTime.value = elapsedTime;
    if (this.outerFlankLotusReflMat) this.outerFlankLotusReflMat.uniforms.uTime.value = elapsedTime;
    if (this.horizonVeilLanternMat) this.horizonVeilLanternMat.uniforms.uTime.value = elapsedTime;
    if (this.horizonVeilLanternReflMat) this.horizonVeilLanternReflMat.uniforms.uTime.value = elapsedTime;
    if (this.outerArchRippleMat) this.outerArchRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.southOuterShimmerMat) this.southOuterShimmerMat.uniforms.uTime.value = elapsedTime;
    if (this.midZenithBrassMat) this.midZenithBrassMat.uniforms.uTime.value = elapsedTime;
    if (this.midZenithBrassReflMat) this.midZenithBrassReflMat.uniforms.uTime.value = elapsedTime;
    if (this.southFlankLotusMat) this.southFlankLotusMat.uniforms.uTime.value = elapsedTime;
    if (this.southFlankLotusReflMat) this.southFlankLotusReflMat.uniforms.uTime.value = elapsedTime;
    if (this.nwNeCrownLanternMat) this.nwNeCrownLanternMat.uniforms.uTime.value = elapsedTime;
    if (this.nwNeCrownLanternReflMat) this.nwNeCrownLanternReflMat.uniforms.uTime.value = elapsedTime;
    if (this.southPierRippleMat) this.southPierRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.swSeCrownLanternMat) this.swSeCrownLanternMat.uniforms.uTime.value = elapsedTime;
    if (this.swSeCrownLanternReflMat) this.swSeCrownLanternReflMat.uniforms.uTime.value = elapsedTime;
    if (this.stoneLanternRippleMat) this.stoneLanternRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.centralStoneLotusMat) this.centralStoneLotusMat.uniforms.uTime.value = elapsedTime;
    if (this.centralStoneLotusReflMat) this.centralStoneLotusReflMat.uniforms.uTime.value = elapsedTime;
    if (this.outerRingAmberMat) this.outerRingAmberMat.uniforms.uTime.value = elapsedTime;
    if (this.outerRingAmberReflMat) this.outerRingAmberReflMat.uniforms.uTime.value = elapsedTime;
    if (this.sanctuaryMandalaMat) this.sanctuaryMandalaMat.uniforms.uTime.value = elapsedTime;
    if (this.sanctuaryMandalaReflMat) this.sanctuaryMandalaReflMat.uniforms.uTime.value = elapsedTime;
    if (this.milestoneRiverMat) this.milestoneRiverMat.uniforms.uTime.value = elapsedTime;
    if (this.milestoneRiverReflMat) this.milestoneRiverReflMat.uniforms.uTime.value = elapsedTime;
    if (this.sanctuaryPavRippleMat) this.sanctuaryPavRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.farNorthSilkCurtainMat) this.farNorthSilkCurtainMat.uniforms.uTime.value = elapsedTime;
    if (this.farNorthSilkCurtainReflMat) this.farNorthSilkCurtainReflMat.uniforms.uTime.value = elapsedTime;
    if (this.farNorthLotusGarlandMat) this.farNorthLotusGarlandMat.uniforms.uTime.value = elapsedTime;
    if (this.farNorthLotusGarlandReflMat) this.farNorthLotusGarlandReflMat.uniforms.uTime.value = elapsedTime;
    if (this.deepZenithGoldDriftMat) this.deepZenithGoldDriftMat.uniforms.uTime.value = elapsedTime;
    if (this.deepZenithGoldDriftReflMat) this.deepZenithGoldDriftReflMat.uniforms.uTime.value = elapsedTime;
    if (this.sanctuaryBeaconRippleMat) this.sanctuaryBeaconRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.sanctuaryMirrorShimmerMat) this.sanctuaryMirrorShimmerMat.uniforms.uTime.value = elapsedTime;
    if (this.ewMidSkySilkMat) this.ewMidSkySilkMat.uniforms.uTime.value = elapsedTime;
    if (this.ewMidSkySilkReflMat) this.ewMidSkySilkReflMat.uniforms.uTime.value = elapsedTime;
    if (this.midLagoonConstellationMat) this.midLagoonConstellationMat.uniforms.uTime.value = elapsedTime;
    if (this.midLagoonConstellationReflMat) this.midLagoonConstellationReflMat.uniforms.uTime.value = elapsedTime;
    if (this.farSouthHorizonArcMat) this.farSouthHorizonArcMat.uniforms.uTime.value = elapsedTime;
    if (this.farSouthHorizonArcReflMat) this.farSouthHorizonArcReflMat.uniforms.uTime.value = elapsedTime;
    if (this.moonBridgeRippleMat) this.moonBridgeRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.ewOuterShimmerMat) this.ewOuterShimmerMat.uniforms.uTime.value = elapsedTime;
    if (this.grandApexLanternMat) this.grandApexLanternMat.uniforms.uTime.value = elapsedTime;
    if (this.grandApexLanternReflMat) this.grandApexLanternReflMat.uniforms.uTime.value = elapsedTime;
    if (this.bridgeChannelLotusMat) this.bridgeChannelLotusMat.uniforms.uTime.value = elapsedTime;
    if (this.bridgeChannelLotusReflMat) this.bridgeChannelLotusReflMat.uniforms.uTime.value = elapsedTime;
    if (this.lowHorizonDriftMat) this.lowHorizonDriftMat.uniforms.uTime.value = elapsedTime;
    if (this.lowHorizonDriftReflMat) this.lowHorizonDriftReflMat.uniforms.uTime.value = elapsedTime;
    if (this.viewingPlatRippleMat) this.viewingPlatRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.southShimmerVeilMat) this.southShimmerVeilMat.uniforms.uTime.value = elapsedTime;
    if (this.northStarlightBrassMat) this.northStarlightBrassMat.uniforms.uTime.value = elapsedTime;
    if (this.northStarlightBrassReflMat) this.northStarlightBrassReflMat.uniforms.uTime.value = elapsedTime;
    if (this.southGateLotusMat) this.southGateLotusMat.uniforms.uTime.value = elapsedTime;
    if (this.southGateLotusReflMat) this.southGateLotusReflMat.uniforms.uTime.value = elapsedTime;
    if (this.midHorizonHaloMat) this.midHorizonHaloMat.uniforms.uTime.value = elapsedTime;
    if (this.midHorizonHaloReflMat) this.midHorizonHaloReflMat.uniforms.uTime.value = elapsedTime;
    if (this.southGateRippleMat) this.southGateRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.upperHaloSilkMat) this.upperHaloSilkMat.uniforms.uTime.value = elapsedTime;
    if (this.upperHaloSilkReflMat) this.upperHaloSilkReflMat.uniforms.uTime.value = elapsedTime;
    if (this.southMandalaMat) this.southMandalaMat.uniforms.uTime.value = elapsedTime;
    if (this.southMandalaReflMat) this.southMandalaReflMat.uniforms.uTime.value = elapsedTime;
    if (this.southCelestialRiverMat) this.southCelestialRiverMat.uniforms.uTime.value = elapsedTime;
    if (this.southCelestialRiverReflMat) this.southCelestialRiverReflMat.uniforms.uTime.value = elapsedTime;
    if (this.southSanctuaryRippleMat) this.southSanctuaryRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.southOuterBrassMat) this.southOuterBrassMat.uniforms.uTime.value = elapsedTime;
    if (this.southOuterBrassReflMat) this.southOuterBrassReflMat.uniforms.uTime.value = elapsedTime;
    if (this.farSouthGarlandMat) this.farSouthGarlandMat.uniforms.uTime.value = elapsedTime;
    if (this.farSouthGarlandReflMat) this.farSouthGarlandReflMat.uniforms.uTime.value = elapsedTime;
    if (this.northOuterSilkMat) this.northOuterSilkMat.uniforms.uTime.value = elapsedTime;
    if (this.northOuterSilkReflMat) this.northOuterSilkReflMat.uniforms.uTime.value = elapsedTime;
    if (this.southBeaconRippleMat) this.southBeaconRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.southSanctuaryShimmerMat) this.southSanctuaryShimmerMat.uniforms.uTime.value = elapsedTime;
    if (this.innerHorizonRingMat) this.innerHorizonRingMat.uniforms.uTime.value = elapsedTime;
    if (this.innerHorizonRingReflMat) this.innerHorizonRingReflMat.uniforms.uTime.value = elapsedTime;
    if (this.southMoonBridgeLotusMat) this.southMoonBridgeLotusMat.uniforms.uTime.value = elapsedTime;
    if (this.southMoonBridgeLotusReflMat) this.southMoonBridgeLotusReflMat.uniforms.uTime.value = elapsedTime;
    if (this.midSkyRibbonLanternMat) this.midSkyRibbonLanternMat.uniforms.uTime.value = elapsedTime;
    if (this.midSkyRibbonLanternReflMat) this.midSkyRibbonLanternReflMat.uniforms.uTime.value = elapsedTime;
    if (this.southMoonBridgeRippleMat) this.southMoonBridgeRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.zenithConstellationMat) this.zenithConstellationMat.uniforms.uTime.value = elapsedTime;
    if (this.zenithConstellationReflMat) this.zenithConstellationReflMat.uniforms.uTime.value = elapsedTime;
    if (this.southBargeRippleMat) this.southBargeRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.midHorizonSilkCrownMat) this.midHorizonSilkCrownMat.uniforms.uTime.value = elapsedTime;
    if (this.midHorizonSilkCrownReflMat) this.midHorizonSilkCrownReflMat.uniforms.uTime.value = elapsedTime;
    if (this.southStoneLotusMat) this.southStoneLotusMat.uniforms.uTime.value = elapsedTime;
    if (this.southStoneLotusReflMat) this.southStoneLotusReflMat.uniforms.uTime.value = elapsedTime;
    if (this.deepSouthBrassCurtainMat) this.deepSouthBrassCurtainMat.uniforms.uTime.value = elapsedTime;
    if (this.deepSouthBrassCurtainReflMat) this.deepSouthBrassCurtainReflMat.uniforms.uTime.value = elapsedTime;
    if (this.southStoneHaloRippleMat) this.southStoneHaloRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.deepSouthShimmerMat) this.deepSouthShimmerMat.uniforms.uTime.value = elapsedTime;
    if (this.nsAxisZenithMat) this.nsAxisZenithMat.uniforms.uTime.value = elapsedTime;
    if (this.nsAxisZenithReflMat) this.nsAxisZenithReflMat.uniforms.uTime.value = elapsedTime;
    if (this.ewPierLotusMat) this.ewPierLotusMat.uniforms.uTime.value = elapsedTime;
    if (this.ewPierLotusReflMat) this.ewPierLotusReflMat.uniforms.uTime.value = elapsedTime;
    if (this.ewApexGoldMat) this.ewApexGoldMat.uniforms.uTime.value = elapsedTime;
    if (this.ewApexGoldReflMat) this.ewApexGoldReflMat.uniforms.uTime.value = elapsedTime;
    if (this.ewSanctuaryMandalaMat) this.ewSanctuaryMandalaMat.uniforms.uTime.value = elapsedTime;
    if (this.ewSanctuaryMandalaReflMat) this.ewSanctuaryMandalaReflMat.uniforms.uTime.value = elapsedTime;
    if (this.ewCelestialRiverMat) this.ewCelestialRiverMat.uniforms.uTime.value = elapsedTime;
    if (this.ewCelestialRiverReflMat) this.ewCelestialRiverReflMat.uniforms.uTime.value = elapsedTime;
    if (this.ewSanctuaryRippleMat) this.ewSanctuaryRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.farEWSilkCurtainMat) this.farEWSilkCurtainMat.uniforms.uTime.value = elapsedTime;
    if (this.farEWSilkCurtainReflMat) this.farEWSilkCurtainReflMat.uniforms.uTime.value = elapsedTime;
    if (this.farEWLotusGarlandMat) this.farEWLotusGarlandMat.uniforms.uTime.value = elapsedTime;
    if (this.farEWLotusGarlandReflMat) this.farEWLotusGarlandReflMat.uniforms.uTime.value = elapsedTime;
    if (this.cardinalZenithHaloMat) this.cardinalZenithHaloMat.uniforms.uTime.value = elapsedTime;
    if (this.cardinalZenithHaloReflMat) this.cardinalZenithHaloReflMat.uniforms.uTime.value = elapsedTime;
    if (this.ewBeaconRippleMat) this.ewBeaconRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.ewSanctuaryShimmerMat) this.ewSanctuaryShimmerMat.uniforms.uTime.value = elapsedTime;
    if (this.midHorizonEWBrassMat) this.midHorizonEWBrassMat.uniforms.uTime.value = elapsedTime;
    if (this.midHorizonEWBrassReflMat) this.midHorizonEWBrassReflMat.uniforms.uTime.value = elapsedTime;
    if (this.ewMoonBridgeLotusMat) this.ewMoonBridgeLotusMat.uniforms.uTime.value = elapsedTime;
    if (this.ewMoonBridgeLotusReflMat) this.ewMoonBridgeLotusReflMat.uniforms.uTime.value = elapsedTime;
    if (this.upperZenithAmberVeilMat) this.upperZenithAmberVeilMat.uniforms.uTime.value = elapsedTime;
    if (this.upperZenithAmberVeilReflMat) this.upperZenithAmberVeilReflMat.uniforms.uTime.value = elapsedTime;
    if (this.ewMoonBridgeRippleMat) this.ewMoonBridgeRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.diagQuadGoldMat) this.diagQuadGoldMat.uniforms.uTime.value = elapsedTime;
    if (this.diagQuadGoldReflMat) this.diagQuadGoldReflMat.uniforms.uTime.value = elapsedTime;
    if (this.diagQuadLotusMat) this.diagQuadLotusMat.uniforms.uTime.value = elapsedTime;
    if (this.diagQuadLotusReflMat) this.diagQuadLotusReflMat.uniforms.uTime.value = elapsedTime;
    if (this.outerHorizonSilkRingMat) this.outerHorizonSilkRingMat.uniforms.uTime.value = elapsedTime;
    if (this.outerHorizonSilkRingReflMat) this.outerHorizonSilkRingReflMat.uniforms.uTime.value = elapsedTime;
    if (this.diagStoneHaloRippleMat) this.diagStoneHaloRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.diagQuadShimmerMat) this.diagQuadShimmerMat.uniforms.uTime.value = elapsedTime;
    if (this.highZenithBrassConstMat) this.highZenithBrassConstMat.uniforms.uTime.value = elapsedTime;
    if (this.highZenithBrassConstReflMat) this.highZenithBrassConstReflMat.uniforms.uTime.value = elapsedTime;
    if (this.diagGateLotusMat) this.diagGateLotusMat.uniforms.uTime.value = elapsedTime;
    if (this.diagGateLotusReflMat) this.diagGateLotusReflMat.uniforms.uTime.value = elapsedTime;
    if (this.midSkySpiralAmberMat) this.midSkySpiralAmberMat.uniforms.uTime.value = elapsedTime;
    if (this.midSkySpiralAmberReflMat) this.midSkySpiralAmberReflMat.uniforms.uTime.value = elapsedTime;
    if (this.diagToriiRippleMat) this.diagToriiRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.outerQuadShimmerVeilMat) this.outerQuadShimmerVeilMat.uniforms.uTime.value = elapsedTime;
    if (this.lowerHorizonGoldHaloMat) this.lowerHorizonGoldHaloMat.uniforms.uTime.value = elapsedTime;
    if (this.lowerHorizonGoldHaloReflMat) this.lowerHorizonGoldHaloReflMat.uniforms.uTime.value = elapsedTime;
    if (this.eightDirLotusRingMat) this.eightDirLotusRingMat.uniforms.uTime.value = elapsedTime;
    if (this.eightDirLotusRingReflMat) this.eightDirLotusRingReflMat.uniforms.uTime.value = elapsedTime;
    if (this.milestoneOctagonCanopyMat) this.milestoneOctagonCanopyMat.uniforms.uTime.value = elapsedTime;
    if (this.milestoneOctagonCanopyReflMat) this.milestoneOctagonCanopyReflMat.uniforms.uTime.value = elapsedTime;
    if (this.octPagodaRippleMat) this.octPagodaRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.farOctSilkCurtainMat) this.farOctSilkCurtainMat.uniforms.uTime.value = elapsedTime;
    if (this.farOctSilkCurtainReflMat) this.farOctSilkCurtainReflMat.uniforms.uTime.value = elapsedTime;
    if (this.innerArchLotusMat) this.innerArchLotusMat.uniforms.uTime.value = elapsedTime;
    if (this.innerArchLotusReflMat) this.innerArchLotusReflMat.uniforms.uTime.value = elapsedTime;
    if (this.centralZenithCrownMat) this.centralZenithCrownMat.uniforms.uTime.value = elapsedTime;
    if (this.centralZenithCrownReflMat) this.centralZenithCrownReflMat.uniforms.uTime.value = elapsedTime;
    if (this.innerArchRippleMat) this.innerArchRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.innerLagoonShimmerMat) this.innerLagoonShimmerMat.uniforms.uTime.value = elapsedTime;
    if (this.midLowBrassVeilMat) this.midLowBrassVeilMat.uniforms.uTime.value = elapsedTime;
    if (this.midLowBrassVeilReflMat) this.midLowBrassVeilReflMat.uniforms.uTime.value = elapsedTime;
    if (this.ewBargeRippleMat) this.ewBargeRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.deepZenithSilkConstMat) this.deepZenithSilkConstMat.uniforms.uTime.value = elapsedTime;
    if (this.deepZenithSilkConstReflMat) this.deepZenithSilkConstReflMat.uniforms.uTime.value = elapsedTime;
    if (this.outerRingLotusConstMat) this.outerRingLotusConstMat.uniforms.uTime.value = elapsedTime;
    if (this.outerRingLotusConstReflMat) this.outerRingLotusConstReflMat.uniforms.uTime.value = elapsedTime;
    if (this.midHorizonAmberCascadeMat) this.midHorizonAmberCascadeMat.uniforms.uTime.value = elapsedTime;
    if (this.midHorizonAmberCascadeReflMat) this.midHorizonAmberCascadeReflMat.uniforms.uTime.value = elapsedTime;
    if (this.outerBuoyRippleMat) this.outerBuoyRippleMat.uniforms.uTime.value = elapsedTime;
    if (this.farHorizonShimmerMat) this.farHorizonShimmerMat.uniforms.uTime.value = elapsedTime;
    if (this.upperCelestialArchMat) this.upperCelestialArchMat.uniforms.uTime.value = elapsedTime;
    if (this.upperCelestialArchReflMat) this.upperCelestialArchReflMat.uniforms.uTime.value = elapsedTime;

    for (const ob of this.outerMirrorBellBuoys) {
      ob.group.position.y = 0.02 + Math.sin(elapsedTime * 1.15 + ob.phase) * 0.036;
      ob.group.rotation.z = Math.sin(elapsedTime * 0.8 + ob.phase) * 0.03;
    }

    for (const ewcb of this.ewCeremonialBargePair) {
      const ang = elapsedTime * 0.04 + ewcb.phase;
      const bx = ewcb.baseX + Math.cos(ang * 2.0) * 2.2;
      const bz = ewcb.baseZ + Math.sin(ang) * 5.2;
      const vx = -Math.sin(ang * 2.0) * 4.4 * 0.04;
      const vz = Math.cos(ang) * 5.2 * 0.04;
      ewcb.group.position.set(bx, 0.02 + Math.sin(elapsedTime * 1.05 + ewcb.phase) * 0.026, bz);
      ewcb.group.rotation.y = Math.atan2(-vx, -vz);
    }

    for (const scb of this.southCeremonialBargePair) {
      const ang = elapsedTime * 0.042 + scb.phase;
      const bx = scb.baseX + Math.sin(ang) * 4.5;
      const bz = scb.baseZ + Math.cos(ang * 2.0) * 2.4;
      const vx = Math.cos(ang) * 4.5 * 0.042;
      const vz = -Math.sin(ang * 2.0) * 4.8 * 0.042;
      scb.group.position.set(bx, 0.02 + Math.sin(elapsedTime * 1.05 + scb.phase) * 0.026, bz);
      scb.group.rotation.y = Math.atan2(-vx, -vz);
    }

    for (const cb of this.ceremonialBargePair) {
      const ang = elapsedTime * 0.042 + cb.phase;
      const bx = cb.baseX + Math.sin(ang) * 4.5;
      const bz = cb.baseZ + Math.cos(ang * 2.0) * 2.4;
      const vx = Math.cos(ang) * 4.5 * 0.042;
      const vz = -Math.sin(ang * 2.0) * 4.8 * 0.042;
      cb.group.position.set(bx, 0.02 + Math.sin(elapsedTime * 1.05 + cb.phase) * 0.026, bz);
      cb.group.rotation.y = Math.atan2(-vx, -vz);
    }

    if (this.eastPavilionRaft) {
      this.eastPavilionRaft.position.y = 0.02 + Math.sin(elapsedTime * 1.0 + 1.7) * 0.024;
      this.eastPavilionRaft.rotation.z = Math.sin(elapsedTime * 0.75 + 0.9) * 0.014;
    }
    if (this.westPavilionRaft) {
      this.westPavilionRaft.position.y = 0.02 + Math.sin(elapsedTime * 1.0 + 4.3) * 0.024;
      this.westPavilionRaft.rotation.z = Math.sin(elapsedTime * 0.75 + 3.5) * 0.014;
    }

    if (this.workshopRaft) {
      this.workshopRaft.position.y = 0.02 + Math.sin(elapsedTime * 1.05 + 2.4) * 0.026;
      this.workshopRaft.rotation.z = Math.sin(elapsedTime * 0.8 + 1.1) * 0.018;
    }
    if (this.teaHouseRaft) {
      this.teaHouseRaft.position.y = 0.02 + Math.sin(elapsedTime * 1.05 + 4.9) * 0.026;
      this.teaHouseRaft.rotation.z = Math.sin(elapsedTime * 0.8 + 3.6) * 0.018;
    }

    for (const tr of this.quietTeaRafts) {
      tr.group.position.y = 0.02 + Math.sin(elapsedTime * 1.15 + tr.phase) * 0.03;
      tr.group.rotation.z = Math.sin(elapsedTime * 0.9 + tr.phase) * 0.025;
    }

    for (const lc of this.lotusClusters) {
      lc.group.position.y = 0.02 + Math.sin(elapsedTime * 1.15 + lc.phase) * 0.028;
      lc.group.rotation.y = elapsedTime * 0.05 + lc.phase;
    }

    for (const u of this.umbrellaRafts) {
      u.group.position.y = 0.02 + Math.sin(elapsedTime * 1.1 + u.phase) * 0.032;
      u.group.rotation.y = elapsedTime * 0.06 + u.phase;
    }

    for (const pb of this.phoenixBoats) {
      const ang = elapsedTime * 0.036 + pb.phase;
      const px = Math.sin(ang) * pb.ampX;
      const pz = pb.baseZ + Math.cos(ang * 2.0) * 2.2;
      const vx = Math.cos(ang) * pb.ampX * 0.036;
      const vz = -Math.sin(ang * 2.0) * 4.4 * 0.036;
      pb.group.position.set(px, 0.02 + Math.sin(elapsedTime * 0.95 + pb.phase) * 0.028, pz);
      pb.group.rotation.y = Math.atan2(-vz, vx);
    }

    if (this.crescentRefl) {
      this.crescentRefl.scale.set(
        1.0 + Math.sin(elapsedTime * 1.6) * 0.04,
        1.0,
        1.0 + Math.cos(elapsedTime * 1.3) * 0.05
      );
    }

    if (this.mooredRaft) {
      this.mooredRaft.position.y = 0.02 + Math.sin(elapsedTime * 1.35 + 1.2) * 0.032;
      this.mooredRaft.rotation.z = Math.sin(elapsedTime * 1.05 + 0.8) * 0.028;
    }

    for (const buoy of this.bellBuoys) {
      buoy.group.position.y = 0.02 + Math.sin(elapsedTime * 1.2 + buoy.phase) * 0.04;
      buoy.group.rotation.x = Math.sin(elapsedTime * 0.9 + buoy.phase) * 0.035;
      buoy.group.rotation.z = Math.cos(elapsedTime * 0.8 + buoy.phase) * 0.035;
    }

    if (this.lotusAltar) {
      this.lotusAltar.position.y = 0.02 + Math.sin(elapsedTime * 1.1) * 0.035;
      this.lotusAltar.rotation.y = elapsedTime * 0.04;
      this.lotusAltar.rotation.x = Math.sin(elapsedTime * 0.85) * 0.018;
    }

    // Gentle ceremonial glide for the Royal Dragon Lantern Barge across the far-mid water
    if (this.dragonBarge) {
      const bAng = elapsedTime * 0.032;
      const bx = Math.sin(bAng) * 26.0;
      const bz = -46.0 + Math.cos(bAng * 2.0) * 3.5;
      const vx = Math.cos(bAng) * 26.0 * 0.032;
      const vz = -Math.sin(bAng * 2.0) * 7.0 * 0.032;
      this.dragonBarge.position.set(bx, 0.02 + Math.sin(elapsedTime * 0.85) * 0.03, bz);
      this.dragonBarge.rotation.y = Math.atan2(-vz, vx);
      this.dragonBarge.rotation.x = Math.sin(elapsedTime * 0.65) * 0.015;
    }

    // Serene elliptical gliding & gentle oar sculling for night lantern sampans
    for (const b of this.boatGroups) {
      const ang = elapsedTime * b.speed + b.phase;
      const nx = b.baseX + Math.cos(ang) * b.orbitRx;
      const nz = b.baseZ + Math.sin(ang) * b.orbitRz;
      const vx = -Math.sin(ang) * b.orbitRx * b.speed;
      const vz = Math.cos(ang) * b.orbitRz * b.speed;

      b.group.position.set(nx, 0.02 + Math.sin(elapsedTime * 1.15 + b.phase) * 0.035, nz);
      b.group.rotation.y = Math.atan2(-vz, vx);
      b.group.rotation.x = Math.sin(elapsedTime * 0.9 + b.phase) * 0.025;
      b.group.rotation.z = Math.cos(elapsedTime * 0.8 + b.phase) * 0.02;
      b.oar.rotation.z = 0.25 + Math.sin(elapsedTime * 1.65 + b.phase) * 0.28;
    }

    // Subtle candle flicker on warm pier/water point lights (preserving each light's base intensity)
    for (let i = 0; i < this.warmLights.length; i++) {
      const baseInt =
        this.warmLightBaseIntensities[i] ??
        (this.warmLights[i].userData.baseIntensity as number | undefined) ??
        this.warmLights[i].intensity;
      this.warmLights[i].userData.baseIntensity = baseInt;
      this.warmLights[i].intensity = baseInt * (0.92 + 0.08 * Math.sin(elapsedTime * 4.2 + i * 2.1));
    }

    this.worldRuntime.update(this.boundCamera, elapsedTime);
  }

export function updateLanternNightConfig(this: LanternNightScene, newConfig: Partial<SpaceConfig>): void {
    if (!this.currentConfig) return;

    if (newConfig.fog) {
      this.currentConfig.fog = { ...this.currentConfig.fog, ...newConfig.fog };
      const c = new THREE.Color(this.currentConfig.fog.color);
      this.scene.background = c;
      this.scene.fog = new THREE.FogExp2(this.currentConfig.fog.color, this.currentConfig.fog.density);
    }

    if (newConfig.wind) {
      this.currentConfig.wind = { ...this.currentConfig.wind, ...newConfig.wind };
      const wStr = Math.max(0.1, Math.min(3.0, this.currentConfig.wind.swayIntensity * 1.4));
      if (this.skyLanternMaterial) this.skyLanternMaterial.uniforms.uWindStrength.value = wStr;
      if (this.skyLanternReflMaterial) this.skyLanternReflMaterial.uniforms.uWindStrength.value = wStr;
      if (this.brassLanternMaterial) this.brassLanternMaterial.uniforms.uWindStrength.value = wStr;
      if (this.brassLanternReflMaterial) this.brassLanternReflMaterial.uniforms.uWindStrength.value = wStr;
      if (this.hangingLanternMaterial) this.hangingLanternMaterial.uniforms.uWindStrength.value = wStr;
      if (this.hangingLanternReflMaterial) this.hangingLanternReflMaterial.uniforms.uWindStrength.value = wStr;
      if (this.petalMaterial) this.petalMaterial.uniforms.uWindStrength.value = wStr;
      if (this.lanternAuraMaterial) this.lanternAuraMaterial.uniforms.uWindStrength.value = wStr;
      if (this.lanternAuraReflMaterial) this.lanternAuraReflMaterial.uniforms.uWindStrength.value = wStr;
      if (this.incenseSmokeMaterial) this.incenseSmokeMaterial.uniforms.uWindStrength.value = wStr;
      if (this.wishRibbonMaterial) this.wishRibbonMaterial.uniforms.uWindStrength.value = wStr;
      if (this.wishRibbonReflMaterial) this.wishRibbonReflMaterial.uniforms.uWindStrength.value = wStr;
      if (this.spiralLanternMaterial) this.spiralLanternMaterial.uniforms.uWindStrength.value = wStr;
      if (this.spiralLanternReflMaterial) this.spiralLanternReflMaterial.uniforms.uWindStrength.value = wStr;
      if (this.miniBrassMat) this.miniBrassMat.uniforms.uWindStrength.value = wStr;
      if (this.miniBrassReflMat) this.miniBrassReflMat.uniforms.uWindStrength.value = wStr;
      if (this.diamondLanternMat) this.diamondLanternMat.uniforms.uWindStrength.value = wStr;
      if (this.diamondLanternReflMat) this.diamondLanternReflMat.uniforms.uWindStrength.value = wStr;
      if (this.launchBrassMat) this.launchBrassMat.uniforms.uWindStrength.value = wStr;
      if (this.launchBrassReflMat) this.launchBrassReflMat.uniforms.uWindStrength.value = wStr;
      if (this.copperLanternMat) this.copperLanternMat.uniforms.uWindStrength.value = wStr;
      if (this.copperLanternReflMat) this.copperLanternReflMat.uniforms.uWindStrength.value = wStr;
      if (this.rearSkyLanternMat) this.rearSkyLanternMat.uniforms.uWindStrength.value = wStr;
      if (this.rearSkyLanternReflMat) this.rearSkyLanternReflMat.uniforms.uWindStrength.value = wStr;
      if (this.midAuraMat) this.midAuraMat.uniforms.uWindStrength.value = wStr;
      if (this.midAuraReflMat) this.midAuraReflMat.uniforms.uWindStrength.value = wStr;
      if (this.horizonCrownMat) this.horizonCrownMat.uniforms.uWindStrength.value = wStr;
      if (this.horizonCrownReflMat) this.horizonCrownReflMat.uniforms.uWindStrength.value = wStr;
      if (this.outerWishMat) this.outerWishMat.uniforms.uWindStrength.value = wStr;
      if (this.outerWishReflMat) this.outerWishReflMat.uniforms.uWindStrength.value = wStr;
      if (this.midHighSilkMat) this.midHighSilkMat.uniforms.uWindStrength.value = wStr;
      if (this.midHighSilkReflMat) this.midHighSilkReflMat.uniforms.uWindStrength.value = wStr;
      if (this.lowMidBrassMat) this.lowMidBrassMat.uniforms.uWindStrength.value = wStr;
      if (this.lowMidBrassReflMat) this.lowMidBrassReflMat.uniforms.uWindStrength.value = wStr;
      if (this.farCurtainLanternMat) this.farCurtainLanternMat.uniforms.uWindStrength.value = wStr;
      if (this.farCurtainLanternReflMat) this.farCurtainLanternReflMat.uniforms.uWindStrength.value = wStr;
      if (this.highAltGoldMat) this.highAltGoldMat.uniforms.uWindStrength.value = wStr;
      if (this.highAltGoldReflMat) this.highAltGoldReflMat.uniforms.uWindStrength.value = wStr;
      if (this.northHorizonBrassMat) this.northHorizonBrassMat.uniforms.uWindStrength.value = wStr;
      if (this.northHorizonBrassReflMat) this.northHorizonBrassReflMat.uniforms.uWindStrength.value = wStr;
      if (this.zenithAmberMat) this.zenithAmberMat.uniforms.uWindStrength.value = wStr;
      if (this.zenithAmberReflMat) this.zenithAmberReflMat.uniforms.uWindStrength.value = wStr;
      if (this.zenithCrownLanternMat) this.zenithCrownLanternMat.uniforms.uWindStrength.value = wStr;
      if (this.zenithCrownLanternReflMat) this.zenithCrownLanternReflMat.uniforms.uWindStrength.value = wStr;
      if (this.southSanctuaryLanternMat) this.southSanctuaryLanternMat.uniforms.uWindStrength.value = wStr;
      if (this.southSanctuaryLanternReflMat) this.southSanctuaryLanternReflMat.uniforms.uWindStrength.value = wStr;
      if (this.northCascadeLanternMat) this.northCascadeLanternMat.uniforms.uWindStrength.value = wStr;
      if (this.northCascadeLanternReflMat) this.northCascadeLanternReflMat.uniforms.uWindStrength.value = wStr;
      if (this.eastWestHorizonLanternMat) this.eastWestHorizonLanternMat.uniforms.uWindStrength.value = wStr;
      if (this.eastWestHorizonLanternReflMat) this.eastWestHorizonLanternReflMat.uniforms.uWindStrength.value = wStr;
      if (this.deepHorizonLanternMat) this.deepHorizonLanternMat.uniforms.uWindStrength.value = wStr;
      if (this.deepHorizonLanternReflMat) this.deepHorizonLanternReflMat.uniforms.uWindStrength.value = wStr;
      if (this.upperZenithSilkMat) this.upperZenithSilkMat.uniforms.uWindStrength.value = wStr;
      if (this.upperZenithSilkReflMat) this.upperZenithSilkReflMat.uniforms.uWindStrength.value = wStr;
      if (this.innerLagoonSilkMat) this.innerLagoonSilkMat.uniforms.uWindStrength.value = wStr;
      if (this.innerLagoonSilkReflMat) this.innerLagoonSilkReflMat.uniforms.uWindStrength.value = wStr;
      if (this.horizonVeilLanternMat) this.horizonVeilLanternMat.uniforms.uWindStrength.value = wStr;
      if (this.horizonVeilLanternReflMat) this.horizonVeilLanternReflMat.uniforms.uWindStrength.value = wStr;
      if (this.midZenithBrassMat) this.midZenithBrassMat.uniforms.uWindStrength.value = wStr;
      if (this.midZenithBrassReflMat) this.midZenithBrassReflMat.uniforms.uWindStrength.value = wStr;
      if (this.nwNeCrownLanternMat) this.nwNeCrownLanternMat.uniforms.uWindStrength.value = wStr;
      if (this.nwNeCrownLanternReflMat) this.nwNeCrownLanternReflMat.uniforms.uWindStrength.value = wStr;
      if (this.swSeCrownLanternMat) this.swSeCrownLanternMat.uniforms.uWindStrength.value = wStr;
      if (this.swSeCrownLanternReflMat) this.swSeCrownLanternReflMat.uniforms.uWindStrength.value = wStr;
      if (this.outerRingAmberMat) this.outerRingAmberMat.uniforms.uWindStrength.value = wStr;
      if (this.outerRingAmberReflMat) this.outerRingAmberReflMat.uniforms.uWindStrength.value = wStr;
      if (this.milestoneRiverMat) this.milestoneRiverMat.uniforms.uWindStrength.value = wStr;
      if (this.milestoneRiverReflMat) this.milestoneRiverReflMat.uniforms.uWindStrength.value = wStr;
      if (this.farNorthSilkCurtainMat) this.farNorthSilkCurtainMat.uniforms.uWindStrength.value = wStr;
      if (this.farNorthSilkCurtainReflMat) this.farNorthSilkCurtainReflMat.uniforms.uWindStrength.value = wStr;
      if (this.deepZenithGoldDriftMat) this.deepZenithGoldDriftMat.uniforms.uWindStrength.value = wStr;
      if (this.deepZenithGoldDriftReflMat) this.deepZenithGoldDriftReflMat.uniforms.uWindStrength.value = wStr;
      if (this.ewMidSkySilkMat) this.ewMidSkySilkMat.uniforms.uWindStrength.value = wStr;
      if (this.ewMidSkySilkReflMat) this.ewMidSkySilkReflMat.uniforms.uWindStrength.value = wStr;
      if (this.farSouthHorizonArcMat) this.farSouthHorizonArcMat.uniforms.uWindStrength.value = wStr;
      if (this.farSouthHorizonArcReflMat) this.farSouthHorizonArcReflMat.uniforms.uWindStrength.value = wStr;
      if (this.grandApexLanternMat) this.grandApexLanternMat.uniforms.uWindStrength.value = wStr;
      if (this.grandApexLanternReflMat) this.grandApexLanternReflMat.uniforms.uWindStrength.value = wStr;
      if (this.lowHorizonDriftMat) this.lowHorizonDriftMat.uniforms.uWindStrength.value = wStr;
      if (this.lowHorizonDriftReflMat) this.lowHorizonDriftReflMat.uniforms.uWindStrength.value = wStr;
      if (this.northStarlightBrassMat) this.northStarlightBrassMat.uniforms.uWindStrength.value = wStr;
      if (this.northStarlightBrassReflMat) this.northStarlightBrassReflMat.uniforms.uWindStrength.value = wStr;
      if (this.midHorizonHaloMat) this.midHorizonHaloMat.uniforms.uWindStrength.value = wStr;
      if (this.midHorizonHaloReflMat) this.midHorizonHaloReflMat.uniforms.uWindStrength.value = wStr;
      if (this.upperHaloSilkMat) this.upperHaloSilkMat.uniforms.uWindStrength.value = wStr;
      if (this.upperHaloSilkReflMat) this.upperHaloSilkReflMat.uniforms.uWindStrength.value = wStr;
      if (this.southCelestialRiverMat) this.southCelestialRiverMat.uniforms.uWindStrength.value = wStr;
      if (this.southCelestialRiverReflMat) this.southCelestialRiverReflMat.uniforms.uWindStrength.value = wStr;
      if (this.southOuterBrassMat) this.southOuterBrassMat.uniforms.uWindStrength.value = wStr;
      if (this.southOuterBrassReflMat) this.southOuterBrassReflMat.uniforms.uWindStrength.value = wStr;
      if (this.northOuterSilkMat) this.northOuterSilkMat.uniforms.uWindStrength.value = wStr;
      if (this.northOuterSilkReflMat) this.northOuterSilkReflMat.uniforms.uWindStrength.value = wStr;
      if (this.innerHorizonRingMat) this.innerHorizonRingMat.uniforms.uWindStrength.value = wStr;
      if (this.innerHorizonRingReflMat) this.innerHorizonRingReflMat.uniforms.uWindStrength.value = wStr;
      if (this.midSkyRibbonLanternMat) this.midSkyRibbonLanternMat.uniforms.uWindStrength.value = wStr;
      if (this.midSkyRibbonLanternReflMat) this.midSkyRibbonLanternReflMat.uniforms.uWindStrength.value = wStr;
      if (this.zenithConstellationMat) this.zenithConstellationMat.uniforms.uWindStrength.value = wStr;
      if (this.zenithConstellationReflMat) this.zenithConstellationReflMat.uniforms.uWindStrength.value = wStr;
      if (this.midHorizonSilkCrownMat) this.midHorizonSilkCrownMat.uniforms.uWindStrength.value = wStr;
      if (this.midHorizonSilkCrownReflMat) this.midHorizonSilkCrownReflMat.uniforms.uWindStrength.value = wStr;
      if (this.deepSouthBrassCurtainMat) this.deepSouthBrassCurtainMat.uniforms.uWindStrength.value = wStr;
      if (this.deepSouthBrassCurtainReflMat) this.deepSouthBrassCurtainReflMat.uniforms.uWindStrength.value = wStr;
      if (this.nsAxisZenithMat) this.nsAxisZenithMat.uniforms.uWindStrength.value = wStr;
      if (this.nsAxisZenithReflMat) this.nsAxisZenithReflMat.uniforms.uWindStrength.value = wStr;
      if (this.ewApexGoldMat) this.ewApexGoldMat.uniforms.uWindStrength.value = wStr;
      if (this.ewApexGoldReflMat) this.ewApexGoldReflMat.uniforms.uWindStrength.value = wStr;
      if (this.ewCelestialRiverMat) this.ewCelestialRiverMat.uniforms.uWindStrength.value = wStr;
      if (this.ewCelestialRiverReflMat) this.ewCelestialRiverReflMat.uniforms.uWindStrength.value = wStr;
      if (this.farEWSilkCurtainMat) this.farEWSilkCurtainMat.uniforms.uWindStrength.value = wStr;
      if (this.farEWSilkCurtainReflMat) this.farEWSilkCurtainReflMat.uniforms.uWindStrength.value = wStr;
      if (this.cardinalZenithHaloMat) this.cardinalZenithHaloMat.uniforms.uWindStrength.value = wStr;
      if (this.cardinalZenithHaloReflMat) this.cardinalZenithHaloReflMat.uniforms.uWindStrength.value = wStr;
      if (this.midHorizonEWBrassMat) this.midHorizonEWBrassMat.uniforms.uWindStrength.value = wStr;
      if (this.midHorizonEWBrassReflMat) this.midHorizonEWBrassReflMat.uniforms.uWindStrength.value = wStr;
      if (this.upperZenithAmberVeilMat) this.upperZenithAmberVeilMat.uniforms.uWindStrength.value = wStr;
      if (this.upperZenithAmberVeilReflMat) this.upperZenithAmberVeilReflMat.uniforms.uWindStrength.value = wStr;
      if (this.diagQuadGoldMat) this.diagQuadGoldMat.uniforms.uWindStrength.value = wStr;
      if (this.diagQuadGoldReflMat) this.diagQuadGoldReflMat.uniforms.uWindStrength.value = wStr;
      if (this.outerHorizonSilkRingMat) this.outerHorizonSilkRingMat.uniforms.uWindStrength.value = wStr;
      if (this.outerHorizonSilkRingReflMat) this.outerHorizonSilkRingReflMat.uniforms.uWindStrength.value = wStr;
      if (this.highZenithBrassConstMat) this.highZenithBrassConstMat.uniforms.uWindStrength.value = wStr;
      if (this.highZenithBrassConstReflMat) this.highZenithBrassConstReflMat.uniforms.uWindStrength.value = wStr;
      if (this.midSkySpiralAmberMat) this.midSkySpiralAmberMat.uniforms.uWindStrength.value = wStr;
      if (this.midSkySpiralAmberReflMat) this.midSkySpiralAmberReflMat.uniforms.uWindStrength.value = wStr;
      if (this.lowerHorizonGoldHaloMat) this.lowerHorizonGoldHaloMat.uniforms.uWindStrength.value = wStr;
      if (this.lowerHorizonGoldHaloReflMat) this.lowerHorizonGoldHaloReflMat.uniforms.uWindStrength.value = wStr;
      if (this.milestoneOctagonCanopyMat) this.milestoneOctagonCanopyMat.uniforms.uWindStrength.value = wStr;
      if (this.milestoneOctagonCanopyReflMat) this.milestoneOctagonCanopyReflMat.uniforms.uWindStrength.value = wStr;
      if (this.farOctSilkCurtainMat) this.farOctSilkCurtainMat.uniforms.uWindStrength.value = wStr;
      if (this.farOctSilkCurtainReflMat) this.farOctSilkCurtainReflMat.uniforms.uWindStrength.value = wStr;
      if (this.centralZenithCrownMat) this.centralZenithCrownMat.uniforms.uWindStrength.value = wStr;
      if (this.centralZenithCrownReflMat) this.centralZenithCrownReflMat.uniforms.uWindStrength.value = wStr;
      if (this.midLowBrassVeilMat) this.midLowBrassVeilMat.uniforms.uWindStrength.value = wStr;
      if (this.midLowBrassVeilReflMat) this.midLowBrassVeilReflMat.uniforms.uWindStrength.value = wStr;
      if (this.deepZenithSilkConstMat) this.deepZenithSilkConstMat.uniforms.uWindStrength.value = wStr;
      if (this.deepZenithSilkConstReflMat) this.deepZenithSilkConstReflMat.uniforms.uWindStrength.value = wStr;
      if (this.midHorizonAmberCascadeMat) this.midHorizonAmberCascadeMat.uniforms.uWindStrength.value = wStr;
      if (this.midHorizonAmberCascadeReflMat) this.midHorizonAmberCascadeReflMat.uniforms.uWindStrength.value = wStr;
      if (this.upperCelestialArchMat) this.upperCelestialArchMat.uniforms.uWindStrength.value = wStr;
      if (this.upperCelestialArchReflMat) this.upperCelestialArchReflMat.uniforms.uWindStrength.value = wStr;
    }

    if (this.onConfigUpdate) {
      this.onConfigUpdate(this.currentConfig);
    }
  }

export function getLanternNightPointsOfInterest(): IPointOfInterest[] {
    return [
      {
        name: 'Bến Thả Hoa Đăng',
        position: new THREE.Vector3(0, 2.15, 22),
        lookAt: new THREE.Vector3(0, 5.2, -32),
        dwellTime: 10.0
      },
      {
        name: 'Giữa Biển Hoa Đăng',
        position: new THREE.Vector3(-12, 1.35, 2),
        lookAt: new THREE.Vector3(4, 1.6, -24),
        dwellTime: 10.0
      },
      {
        name: 'Dòng Đèn Trời Bay Cao',
        position: new THREE.Vector3(0, 2.4, 8),
        lookAt: new THREE.Vector3(0, 24.0, -35),
        dwellTime: 12.0
      },
      {
        name: 'Gương Nước Đêm Đen',
        position: new THREE.Vector3(14, 0.95, 10),
        lookAt: new THREE.Vector3(-6, -2.5, -28),
        dwellTime: 10.0
      },
      {
        name: 'Thuyền Hoa Đăng Đêm',
        position: new THREE.Vector3(-10, 1.9, -4),
        lookAt: new THREE.Vector3(-18, 1.1, -12),
        dwellTime: 9.0
      },
      {
        name: 'Cầu Nguyệt Kiều Ánh Đèn',
        position: new THREE.Vector3(-14, 2.4, -8),
        lookAt: new THREE.Vector3(-28, 2.2, -18),
        dwellTime: 10.0
      },
      {
        name: 'Thủy Tạ Ngắm Hoa Đăng',
        position: new THREE.Vector3(-35, 2.3, -18),
        lookAt: new THREE.Vector3(0, 6.0, -32),
        dwellTime: 11.0
      },
      {
        name: 'Thủy Môn Soi Bóng Đêm',
        position: new THREE.Vector3(16, 2.2, -10),
        lookAt: new THREE.Vector3(28, 3.8, -22),
        dwellTime: 10.0
      },
      {
        name: 'Thuyền Rồng Đêm Hoa Đăng',
        position: new THREE.Vector3(8, 3.2, -30),
        lookAt: new THREE.Vector3(0, 2.2, -46),
        dwellTime: 11.0
      },
      {
        name: 'Đài Sen Hoa Đăng',
        position: new THREE.Vector3(8, 2.0, 4),
        lookAt: new THREE.Vector3(14, 1.0, -4),
        dwellTime: 10.0
      },
      {
        name: 'Tháp Chuông Gió Đêm',
        position: new THREE.Vector3(24, 2.4, 2),
        lookAt: new THREE.Vector3(34, 2.6, -6),
        dwellTime: 10.0
      },
      {
        name: 'Đảo Sen Tĩnh Lặng',
        position: new THREE.Vector3(-36, 2.2, -4),
        lookAt: new THREE.Vector3(-46, 1.5, -12),
        dwellTime: 10.0
      },
      {
        name: 'Nhà Bè Làm Đèn & Trà Đêm',
        position: new THREE.Vector3(0, 3.2, 34),
        lookAt: new THREE.Vector3(0, 2.2, 16),
        dwellTime: 10.0
      },
      {
        name: 'Toàn Cảnh Sông Đèn 360°',
        position: new THREE.Vector3(0, 22.0, 54),
        lookAt: new THREE.Vector3(0, 8.0, -32),
        dwellTime: 12.0
      },
      {
        name: 'Lầu Chuông, Lầu Trống & Cổng Tam Quan',
        position: new THREE.Vector3(0, 3.6, -34),
        lookAt: new THREE.Vector3(0, 5.4, -64),
        dwellTime: 11.0
      },
      {
        name: 'Bảo Điện Hoa Sen Vàng Phương Bắc',
        position: new THREE.Vector3(0, 4.4, -46),
        lookAt: new THREE.Vector3(0, 5.8, -78),
        dwellTime: 12.0
      },
      {
        name: 'Bảo Điện Hoa Sen Vàng Phương Nam',
        position: new THREE.Vector3(0, 4.4, 58),
        lookAt: new THREE.Vector3(0, 5.8, 88),
        dwellTime: 12.0
      },
      {
        name: 'Song Bảo Điện Hoa Sen Đông – Tây',
        position: new THREE.Vector3(44, 4.4, 22),
        lookAt: new THREE.Vector3(72, 5.8, 8),
        dwellTime: 12.0
      },
      {
        name: 'Bát Phương Liên Hoa Bảo Tháp',
        position: new THREE.Vector3(36, 9.5, 42),
        lookAt: new THREE.Vector3(74, 6.2, 78),
        dwellTime: 12.0
      },
      {
        name: 'Toàn Cảnh Đêm Đèn Lồng',
        position: new THREE.Vector3(0, 14.0, 42),
        lookAt: new THREE.Vector3(0, 7.0, -28),
        dwellTime: 12.0
      }
    ];
  }

export function disposeLanternNight(this: LanternNightScene): void {
    if (!this.isInitialized) return;

    this.pipeline?.dispose();
    this.pipeline = null;
    this.worldRuntime.dispose();

    ThreeResourceDisposer.disposeHierarchy(this.scene);

    for (const pbr of this.pbrSets) {
      disposePbrTextureSet(pbr);
    }
    this.pbrSets = [];
    for (const mat of this.sharedShaderMats) {
      mat.dispose();
    }
    this.sharedShaderMats = [];
    this.sharedMatSet.clear();
    this.sharedMats = null;
    this.envRenderTarget?.dispose();
    this.envRenderTarget = null;
    this.scene.environment = null;
    this.warmLightBaseIntensities = [];

    this.boundCamera = null;
    this.skyMaterial = null;
    this.waterMaterial = null;
    this.skyLanternMaterial = null;
    this.spiritRootMaterial = null;
    this.skyLanternReflMaterial = null;
    this.brassLanternMaterial = null;
    this.brassLanternReflMaterial = null;
    this.hangingLanternMaterial = null;
    this.hangingLanternReflMaterial = null;
    this.hoaDangMaterial = null;
    this.hoaDangReflMaterial = null;
    this.rippleMaterial = null;
    this.emberMaterial = null;
    this.boatWakeMaterial = null;
    this.petalMaterial = null;
    this.horizonLanternMaterial = null;
    this.horizonLanternReflMaterial = null;
    this.waterFireflyMaterial = null;
    this.lanternAuraMaterial = null;
    this.lanternAuraReflMaterial = null;
    this.koiMaterial = null;
    this.dropRippleMaterial = null;
    this.deepSkyLanternMaterial = null;
    this.deepSkyLanternReflMaterial = null;
    this.surfaceMistMaterial = null;
    this.lotusPadMaterial = null;
    this.incenseSmokeMaterial = null;
    this.wishRibbonMaterial = null;
    this.wishRibbonReflMaterial = null;
    this.shimmerColumnMaterial = null;
    this.paperBoatMaterial = null;
    this.paperBoatReflMaterial = null;
    this.spiralLanternMaterial = null;
    this.spiralLanternReflMaterial = null;
    this.landmarkRippleMaterial = null;
    this.pierLotusStreamMat = null;
    this.pierLotusStreamReflMat = null;
    this.horizonSparkMaterial = null;
    this.zenithDustMaterial = null;
    this.clusterRippleMaterial = null;
    this.altarHaloMat = null;
    this.altarHaloReflMat = null;
    this.lotusBudMat = null;
    this.lotusBudReflMat = null;
    this.miniBrassMat = null;
    this.miniBrassReflMat = null;
    this.starHoaDangMat = null;
    this.starHoaDangReflMat = null;
    this.beaconRippleMat = null;
    this.diamondLanternMat = null;
    this.diamondLanternReflMat = null;
    this.pierDropRippleMat = null;
    this.horizonHoaDangMat = null;
    this.horizonHoaDangReflMat = null;
    this.farKioskRippleMat = null;
    this.launchBrassMat = null;
    this.launchBrassReflMat = null;
    this.innerHoaDangMat = null;
    this.innerHoaDangReflMat = null;
    this.teaRaftRippleMat = null;
    this.copperLanternMat = null;
    this.copperLanternReflMat = null;
    this.workshopRippleMat = null;
    this.rearHoaDangMat = null;
    this.rearHoaDangReflMat = null;
    this.teaHouseRippleMat = null;
    this.rearSkyLanternMat = null;
    this.rearSkyLanternReflMat = null;
    this.rearKoiMat = null;
    this.midAuraMat = null;
    this.midAuraReflMat = null;
    this.rearEmberMat = null;
    this.horizonCrownMat = null;
    this.horizonCrownReflMat = null;
    this.fgShimmerMat = null;
    this.rearBudMat = null;
    this.rearBudReflMat = null;
    this.outerWishMat = null;
    this.outerWishReflMat = null;
    this.outerPaperBoatMat = null;
    this.outerPaperBoatReflMat = null;
    this.midHighSilkMat = null;
    this.midHighSilkReflMat = null;
    this.outerLotusRingMat = null;
    this.outerLotusRingReflMat = null;
    this.rearFireflyMat = null;
    this.lowMidBrassMat = null;
    this.lowMidBrassReflMat = null;
    this.outerSanctuaryRippleMat = null;
    this.eastPavilionRaft = null;
    this.highAltGoldMat = null;
    this.highAltGoldReflMat = null;
    this.channelHoaDangMat = null;
    this.channelHoaDangReflMat = null;
    this.westPavilionRaft = null;
    this.northHorizonBrassMat = null;
    this.northHorizonBrassReflMat = null;
    this.westCorridorHoaDangMat = null;
    this.westCorridorHoaDangReflMat = null;
    this.crescentHoaDangMat = null;
    this.crescentHoaDangReflMat = null;
    this.zenithAmberMat = null;
    this.zenithAmberReflMat = null;
    this.grandLagoonBuoys = [];
    this.farCurtainLanternMat = null;
    this.farCurtainLanternReflMat = null;
    this.eastCorridorHoaDangMat = null;
    this.eastCorridorHoaDangReflMat = null;
    this.gateLotusProcMat = null;
    this.gateLotusProcReflMat = null;
    this.zenithCrownLanternMat = null;
    this.zenithCrownLanternReflMat = null;
    this.grandGateRippleMat = null;
    this.southSanctuaryLanternMat = null;
    this.southSanctuaryLanternReflMat = null;
    this.northLotusArcMat = null;
    this.northLotusArcReflMat = null;
    this.northCascadeLanternMat = null;
    this.northCascadeLanternReflMat = null;
    this.midLakeShimmerMat = null;
    this.eastWestHorizonLanternMat = null;
    this.eastWestHorizonLanternReflMat = null;
    this.southBridgeLotusMat = null;
    this.southBridgeLotusReflMat = null;
    this.farNorthShimmerMat = null;
    this.southPagodaRippleMat = null;
    this.deepHorizonLanternMat = null;
    this.deepHorizonLanternReflMat = null;
    this.southPagodaLotusMat = null;
    this.southPagodaLotusReflMat = null;
    this.upperZenithSilkMat = null;
    this.upperZenithSilkReflMat = null;
    this.bargeChannelRippleMat = null;
    this.innerLagoonSilkMat = null;
    this.innerLagoonSilkReflMat = null;
    this.outerFlankLotusMat = null;
    this.outerFlankLotusReflMat = null;
    this.horizonVeilLanternMat = null;
    this.horizonVeilLanternReflMat = null;
    this.outerArchRippleMat = null;
    this.southOuterShimmerMat = null;
    this.midZenithBrassMat = null;
    this.midZenithBrassReflMat = null;
    this.southFlankLotusMat = null;
    this.southFlankLotusReflMat = null;
    this.nwNeCrownLanternMat = null;
    this.nwNeCrownLanternReflMat = null;
    this.southPierRippleMat = null;
    this.swSeCrownLanternMat = null;
    this.swSeCrownLanternReflMat = null;
    this.stoneLanternRippleMat = null;
    this.centralStoneLotusMat = null;
    this.centralStoneLotusReflMat = null;
    this.outerRingAmberMat = null;
    this.outerRingAmberReflMat = null;
    this.sanctuaryMandalaMat = null;
    this.sanctuaryMandalaReflMat = null;
    this.milestoneRiverMat = null;
    this.milestoneRiverReflMat = null;
    this.sanctuaryPavRippleMat = null;
    this.farNorthSilkCurtainMat = null;
    this.farNorthSilkCurtainReflMat = null;
    this.farNorthLotusGarlandMat = null;
    this.farNorthLotusGarlandReflMat = null;
    this.deepZenithGoldDriftMat = null;
    this.deepZenithGoldDriftReflMat = null;
    this.sanctuaryBeaconRippleMat = null;
    this.sanctuaryMirrorShimmerMat = null;
    this.ewMidSkySilkMat = null;
    this.ewMidSkySilkReflMat = null;
    this.midLagoonConstellationMat = null;
    this.midLagoonConstellationReflMat = null;
    this.farSouthHorizonArcMat = null;
    this.farSouthHorizonArcReflMat = null;
    this.moonBridgeRippleMat = null;
    this.ewOuterShimmerMat = null;
    this.grandApexLanternMat = null;
    this.grandApexLanternReflMat = null;
    this.bridgeChannelLotusMat = null;
    this.bridgeChannelLotusReflMat = null;
    this.lowHorizonDriftMat = null;
    this.lowHorizonDriftReflMat = null;
    this.viewingPlatRippleMat = null;
    this.southShimmerVeilMat = null;
    this.northStarlightBrassMat = null;
    this.northStarlightBrassReflMat = null;
    this.southGateLotusMat = null;
    this.southGateLotusReflMat = null;
    this.midHorizonHaloMat = null;
    this.midHorizonHaloReflMat = null;
    this.southGateRippleMat = null;
    this.upperHaloSilkMat = null;
    this.upperHaloSilkReflMat = null;
    this.southMandalaMat = null;
    this.southMandalaReflMat = null;
    this.southCelestialRiverMat = null;
    this.southCelestialRiverReflMat = null;
    this.southSanctuaryRippleMat = null;
    this.southOuterBrassMat = null;
    this.southOuterBrassReflMat = null;
    this.farSouthGarlandMat = null;
    this.farSouthGarlandReflMat = null;
    this.northOuterSilkMat = null;
    this.northOuterSilkReflMat = null;
    this.southBeaconRippleMat = null;
    this.southSanctuaryShimmerMat = null;
    this.innerHorizonRingMat = null;
    this.innerHorizonRingReflMat = null;
    this.southMoonBridgeLotusMat = null;
    this.southMoonBridgeLotusReflMat = null;
    this.midSkyRibbonLanternMat = null;
    this.midSkyRibbonLanternReflMat = null;
    this.southMoonBridgeRippleMat = null;
    this.zenithConstellationMat = null;
    this.zenithConstellationReflMat = null;
    this.southBargeRippleMat = null;
    this.midHorizonSilkCrownMat = null;
    this.midHorizonSilkCrownReflMat = null;
    this.southStoneLotusMat = null;
    this.southStoneLotusReflMat = null;
    this.deepSouthBrassCurtainMat = null;
    this.deepSouthBrassCurtainReflMat = null;
    this.southStoneHaloRippleMat = null;
    this.deepSouthShimmerMat = null;
    this.nsAxisZenithMat = null;
    this.nsAxisZenithReflMat = null;
    this.ewPierLotusMat = null;
    this.ewPierLotusReflMat = null;
    this.ewApexGoldMat = null;
    this.ewApexGoldReflMat = null;
    this.ewSanctuaryMandalaMat = null;
    this.ewSanctuaryMandalaReflMat = null;
    this.ewCelestialRiverMat = null;
    this.ewCelestialRiverReflMat = null;
    this.ewSanctuaryRippleMat = null;
    this.farEWSilkCurtainMat = null;
    this.farEWSilkCurtainReflMat = null;
    this.farEWLotusGarlandMat = null;
    this.farEWLotusGarlandReflMat = null;
    this.cardinalZenithHaloMat = null;
    this.cardinalZenithHaloReflMat = null;
    this.ewBeaconRippleMat = null;
    this.ewSanctuaryShimmerMat = null;
    this.midHorizonEWBrassMat = null;
    this.midHorizonEWBrassReflMat = null;
    this.ewMoonBridgeLotusMat = null;
    this.ewMoonBridgeLotusReflMat = null;
    this.upperZenithAmberVeilMat = null;
    this.upperZenithAmberVeilReflMat = null;
    this.ewMoonBridgeRippleMat = null;
    this.diagQuadGoldMat = null;
    this.diagQuadGoldReflMat = null;
    this.diagQuadLotusMat = null;
    this.diagQuadLotusReflMat = null;
    this.outerHorizonSilkRingMat = null;
    this.outerHorizonSilkRingReflMat = null;
    this.diagStoneHaloRippleMat = null;
    this.diagQuadShimmerMat = null;
    this.highZenithBrassConstMat = null;
    this.highZenithBrassConstReflMat = null;
    this.diagGateLotusMat = null;
    this.diagGateLotusReflMat = null;
    this.midSkySpiralAmberMat = null;
    this.midSkySpiralAmberReflMat = null;
    this.diagToriiRippleMat = null;
    this.outerQuadShimmerVeilMat = null;
    this.lowerHorizonGoldHaloMat = null;
    this.lowerHorizonGoldHaloReflMat = null;
    this.eightDirLotusRingMat = null;
    this.eightDirLotusRingReflMat = null;
    this.milestoneOctagonCanopyMat = null;
    this.milestoneOctagonCanopyReflMat = null;
    this.octPagodaRippleMat = null;
    this.farOctSilkCurtainMat = null;
    this.farOctSilkCurtainReflMat = null;
    this.innerArchLotusMat = null;
    this.innerArchLotusReflMat = null;
    this.centralZenithCrownMat = null;
    this.centralZenithCrownReflMat = null;
    this.innerArchRippleMat = null;
    this.innerLagoonShimmerMat = null;
    this.midLowBrassVeilMat = null;
    this.midLowBrassVeilReflMat = null;
    this.ewCeremonialBargePair = [];
    this.ewBargeRippleMat = null;
    this.deepZenithSilkConstMat = null;
    this.deepZenithSilkConstReflMat = null;
    this.outerMirrorBellBuoys = [];
    this.outerRingLotusConstMat = null;
    this.outerRingLotusConstReflMat = null;
    this.midHorizonAmberCascadeMat = null;
    this.midHorizonAmberCascadeReflMat = null;
    this.outerBuoyRippleMat = null;
    this.farHorizonShimmerMat = null;
    this.upperCelestialArchMat = null;
    this.upperCelestialArchReflMat = null;
    this.southCeremonialBargePair = [];
    this.ceremonialBargePair = [];
    this.westCorridorHoaDangMat = null;
    this.westCorridorHoaDangReflMat = null;
    this.pavilionRippleMat = null;
    this.workshopRaft = null;
    this.teaHouseRaft = null;
    this.quietTeaRafts = [];
    this.lotusClusters = [];
    this.umbrellaRafts = [];
    this.mooredRaft = null;
    this.phoenixBoats = [];
    this.crescentRefl = null;
    this.bellBuoys = [];
    this.lotusAltar = null;
    this.dragonBarge = null;
    this.boatGroups = [];
    this.warmLights = [];

    this.isInitialized = false;
  }
