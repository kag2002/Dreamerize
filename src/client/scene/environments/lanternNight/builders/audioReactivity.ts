import {
  LanternNightScene
} from '../LanternNightScene';

export function setAudioEnergy(this: LanternNightScene, bass: number, mid: number, _treble: number): void {
    if (!this.isInitialized) return;
    const safeBass = Number.isFinite(bass) ? Math.max(0, Math.min(2, bass)) : 0;
    const safeMid = Number.isFinite(mid) ? Math.max(0, Math.min(2, mid)) : 0;

    if (this.skyMaterial) this.skyMaterial.uniforms.uBassEnergy.value = safeBass;
    for (const sm of this.sharedShaderMats) {
      if (sm.uniforms.uBassEnergy) sm.uniforms.uBassEnergy.value = safeBass;
    }
    if (this.waterMaterial) {
      this.waterMaterial.uniforms.uBassEnergy.value = safeBass;
      this.waterMaterial.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.skyLanternMaterial) {
      this.skyLanternMaterial.uniforms.uBassEnergy.value = safeBass;
      this.skyLanternMaterial.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.skyLanternReflMaterial) {
      this.skyLanternReflMaterial.uniforms.uBassEnergy.value = safeBass;
      this.skyLanternReflMaterial.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.brassLanternMaterial) {
      this.brassLanternMaterial.uniforms.uBassEnergy.value = safeBass;
      this.brassLanternMaterial.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.brassLanternReflMaterial) {
      this.brassLanternReflMaterial.uniforms.uBassEnergy.value = safeBass;
      this.brassLanternReflMaterial.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.hangingLanternMaterial) {
      this.hangingLanternMaterial.uniforms.uBassEnergy.value = safeBass;
      this.hangingLanternMaterial.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.hangingLanternReflMaterial) {
      this.hangingLanternReflMaterial.uniforms.uBassEnergy.value = safeBass;
      this.hangingLanternReflMaterial.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.hoaDangMaterial) {
      this.hoaDangMaterial.uniforms.uBassEnergy.value = safeBass;
      this.hoaDangMaterial.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.hoaDangReflMaterial) {
      this.hoaDangReflMaterial.uniforms.uBassEnergy.value = safeBass;
      this.hoaDangReflMaterial.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.rippleMaterial) this.rippleMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.emberMaterial) this.emberMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.boatWakeMaterial) this.boatWakeMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.petalMaterial) this.petalMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.horizonLanternMaterial) {
      this.horizonLanternMaterial.uniforms.uBassEnergy.value = safeBass;
      this.horizonLanternMaterial.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.horizonLanternReflMaterial) {
      this.horizonLanternReflMaterial.uniforms.uBassEnergy.value = safeBass;
      this.horizonLanternReflMaterial.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.waterFireflyMaterial) this.waterFireflyMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.lanternAuraMaterial) this.lanternAuraMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.lanternAuraReflMaterial) this.lanternAuraReflMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.koiMaterial) this.koiMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.dropRippleMaterial) this.dropRippleMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.deepSkyLanternMaterial) this.deepSkyLanternMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.deepSkyLanternReflMaterial) this.deepSkyLanternReflMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.surfaceMistMaterial) this.surfaceMistMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.lotusPadMaterial) this.lotusPadMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.wishRibbonMaterial) {
      this.wishRibbonMaterial.uniforms.uBassEnergy.value = safeBass;
      this.wishRibbonMaterial.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.wishRibbonReflMaterial) {
      this.wishRibbonReflMaterial.uniforms.uBassEnergy.value = safeBass;
      this.wishRibbonReflMaterial.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.shimmerColumnMaterial) this.shimmerColumnMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.paperBoatMaterial) this.paperBoatMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.paperBoatReflMaterial) this.paperBoatReflMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.spiralLanternMaterial) {
      this.spiralLanternMaterial.uniforms.uBassEnergy.value = safeBass;
      this.spiralLanternMaterial.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.spiralLanternReflMaterial) {
      this.spiralLanternReflMaterial.uniforms.uBassEnergy.value = safeBass;
      this.spiralLanternReflMaterial.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.landmarkRippleMaterial) this.landmarkRippleMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.pierLotusStreamMat) this.pierLotusStreamMat.uniforms.uBassEnergy.value = safeBass;
    if (this.pierLotusStreamReflMat) this.pierLotusStreamReflMat.uniforms.uBassEnergy.value = safeBass;
    if (this.horizonSparkMaterial) this.horizonSparkMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.zenithDustMaterial) this.zenithDustMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.clusterRippleMaterial) this.clusterRippleMaterial.uniforms.uBassEnergy.value = safeBass;
    if (this.altarHaloMat) {
      this.altarHaloMat.uniforms.uBassEnergy.value = safeBass;
      this.altarHaloMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.altarHaloReflMat) {
      this.altarHaloReflMat.uniforms.uBassEnergy.value = safeBass;
      this.altarHaloReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.lotusBudMat) {
      this.lotusBudMat.uniforms.uBassEnergy.value = safeBass;
      this.lotusBudMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.lotusBudReflMat) {
      this.lotusBudReflMat.uniforms.uBassEnergy.value = safeBass;
      this.lotusBudReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.miniBrassMat) {
      this.miniBrassMat.uniforms.uBassEnergy.value = safeBass;
      this.miniBrassMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.miniBrassReflMat) {
      this.miniBrassReflMat.uniforms.uBassEnergy.value = safeBass;
      this.miniBrassReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.starHoaDangMat) {
      this.starHoaDangMat.uniforms.uBassEnergy.value = safeBass;
      this.starHoaDangMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.starHoaDangReflMat) {
      this.starHoaDangReflMat.uniforms.uBassEnergy.value = safeBass;
      this.starHoaDangReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.beaconRippleMat) this.beaconRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.diamondLanternMat) {
      this.diamondLanternMat.uniforms.uBassEnergy.value = safeBass;
      this.diamondLanternMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.diamondLanternReflMat) {
      this.diamondLanternReflMat.uniforms.uBassEnergy.value = safeBass;
      this.diamondLanternReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.pierDropRippleMat) this.pierDropRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.horizonHoaDangMat) {
      this.horizonHoaDangMat.uniforms.uBassEnergy.value = safeBass;
      this.horizonHoaDangMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.horizonHoaDangReflMat) {
      this.horizonHoaDangReflMat.uniforms.uBassEnergy.value = safeBass;
      this.horizonHoaDangReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.farKioskRippleMat) this.farKioskRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.launchBrassMat) {
      this.launchBrassMat.uniforms.uBassEnergy.value = safeBass;
      this.launchBrassMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.launchBrassReflMat) {
      this.launchBrassReflMat.uniforms.uBassEnergy.value = safeBass;
      this.launchBrassReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.innerHoaDangMat) {
      this.innerHoaDangMat.uniforms.uBassEnergy.value = safeBass;
      this.innerHoaDangMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.innerHoaDangReflMat) {
      this.innerHoaDangReflMat.uniforms.uBassEnergy.value = safeBass;
      this.innerHoaDangReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.teaRaftRippleMat) this.teaRaftRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.copperLanternMat) {
      this.copperLanternMat.uniforms.uBassEnergy.value = safeBass;
      this.copperLanternMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.copperLanternReflMat) {
      this.copperLanternReflMat.uniforms.uBassEnergy.value = safeBass;
      this.copperLanternReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.workshopRippleMat) this.workshopRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.rearHoaDangMat) {
      this.rearHoaDangMat.uniforms.uBassEnergy.value = safeBass;
      this.rearHoaDangMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.rearHoaDangReflMat) {
      this.rearHoaDangReflMat.uniforms.uBassEnergy.value = safeBass;
      this.rearHoaDangReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.teaHouseRippleMat) this.teaHouseRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.rearSkyLanternMat) {
      this.rearSkyLanternMat.uniforms.uBassEnergy.value = safeBass;
      this.rearSkyLanternMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.rearSkyLanternReflMat) {
      this.rearSkyLanternReflMat.uniforms.uBassEnergy.value = safeBass;
      this.rearSkyLanternReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.rearKoiMat) this.rearKoiMat.uniforms.uBassEnergy.value = safeBass;
    if (this.midAuraMat) this.midAuraMat.uniforms.uBassEnergy.value = safeBass;
    if (this.midAuraReflMat) this.midAuraReflMat.uniforms.uBassEnergy.value = safeBass;
    if (this.rearEmberMat) this.rearEmberMat.uniforms.uBassEnergy.value = safeBass;
    if (this.horizonCrownMat) {
      this.horizonCrownMat.uniforms.uBassEnergy.value = safeBass;
      this.horizonCrownMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.horizonCrownReflMat) {
      this.horizonCrownReflMat.uniforms.uBassEnergy.value = safeBass;
      this.horizonCrownReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.fgShimmerMat) this.fgShimmerMat.uniforms.uBassEnergy.value = safeBass;
    if (this.rearBudMat) {
      this.rearBudMat.uniforms.uBassEnergy.value = safeBass;
      this.rearBudMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.rearBudReflMat) {
      this.rearBudReflMat.uniforms.uBassEnergy.value = safeBass;
      this.rearBudReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.outerWishMat) {
      this.outerWishMat.uniforms.uBassEnergy.value = safeBass;
      this.outerWishMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.outerWishReflMat) {
      this.outerWishReflMat.uniforms.uBassEnergy.value = safeBass;
      this.outerWishReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.outerPaperBoatMat) this.outerPaperBoatMat.uniforms.uBassEnergy.value = safeBass;
    if (this.outerPaperBoatReflMat) this.outerPaperBoatReflMat.uniforms.uBassEnergy.value = safeBass;
    if (this.midHighSilkMat) {
      this.midHighSilkMat.uniforms.uBassEnergy.value = safeBass;
      this.midHighSilkMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.midHighSilkReflMat) {
      this.midHighSilkReflMat.uniforms.uBassEnergy.value = safeBass;
      this.midHighSilkReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.outerLotusRingMat) {
      this.outerLotusRingMat.uniforms.uBassEnergy.value = safeBass;
      this.outerLotusRingMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.outerLotusRingReflMat) {
      this.outerLotusRingReflMat.uniforms.uBassEnergy.value = safeBass;
      this.outerLotusRingReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.rearFireflyMat) this.rearFireflyMat.uniforms.uBassEnergy.value = safeBass;
    if (this.lowMidBrassMat) {
      this.lowMidBrassMat.uniforms.uBassEnergy.value = safeBass;
      this.lowMidBrassMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.lowMidBrassReflMat) {
      this.lowMidBrassReflMat.uniforms.uBassEnergy.value = safeBass;
      this.lowMidBrassReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.outerSanctuaryRippleMat) this.outerSanctuaryRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.farCurtainLanternMat) {
      this.farCurtainLanternMat.uniforms.uBassEnergy.value = safeBass;
      this.farCurtainLanternMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.farCurtainLanternReflMat) {
      this.farCurtainLanternReflMat.uniforms.uBassEnergy.value = safeBass;
      this.farCurtainLanternReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.eastCorridorHoaDangMat) {
      this.eastCorridorHoaDangMat.uniforms.uBassEnergy.value = safeBass;
      this.eastCorridorHoaDangMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.eastCorridorHoaDangReflMat) {
      this.eastCorridorHoaDangReflMat.uniforms.uBassEnergy.value = safeBass;
      this.eastCorridorHoaDangReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.highAltGoldMat) {
      this.highAltGoldMat.uniforms.uBassEnergy.value = safeBass;
      this.highAltGoldMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.highAltGoldReflMat) {
      this.highAltGoldReflMat.uniforms.uBassEnergy.value = safeBass;
      this.highAltGoldReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.channelHoaDangMat) {
      this.channelHoaDangMat.uniforms.uBassEnergy.value = safeBass;
      this.channelHoaDangMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.channelHoaDangReflMat) {
      this.channelHoaDangReflMat.uniforms.uBassEnergy.value = safeBass;
      this.channelHoaDangReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.westCorridorHoaDangMat) {
      this.westCorridorHoaDangMat.uniforms.uBassEnergy.value = safeBass;
      this.westCorridorHoaDangMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.westCorridorHoaDangReflMat) {
      this.westCorridorHoaDangReflMat.uniforms.uBassEnergy.value = safeBass;
      this.westCorridorHoaDangReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.pavilionRippleMat) this.pavilionRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.northHorizonBrassMat) {
      this.northHorizonBrassMat.uniforms.uBassEnergy.value = safeBass;
      this.northHorizonBrassMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.northHorizonBrassReflMat) {
      this.northHorizonBrassReflMat.uniforms.uBassEnergy.value = safeBass;
      this.northHorizonBrassReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.crescentHoaDangMat) {
      this.crescentHoaDangMat.uniforms.uBassEnergy.value = safeBass;
      this.crescentHoaDangMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.crescentHoaDangReflMat) {
      this.crescentHoaDangReflMat.uniforms.uBassEnergy.value = safeBass;
      this.crescentHoaDangReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.zenithAmberMat) {
      this.zenithAmberMat.uniforms.uBassEnergy.value = safeBass;
      this.zenithAmberMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.zenithAmberReflMat) {
      this.zenithAmberReflMat.uniforms.uBassEnergy.value = safeBass;
      this.zenithAmberReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.gateLotusProcMat) {
      this.gateLotusProcMat.uniforms.uBassEnergy.value = safeBass;
      this.gateLotusProcMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.gateLotusProcReflMat) {
      this.gateLotusProcReflMat.uniforms.uBassEnergy.value = safeBass;
      this.gateLotusProcReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.zenithCrownLanternMat) {
      this.zenithCrownLanternMat.uniforms.uBassEnergy.value = safeBass;
      this.zenithCrownLanternMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.zenithCrownLanternReflMat) {
      this.zenithCrownLanternReflMat.uniforms.uBassEnergy.value = safeBass;
      this.zenithCrownLanternReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.grandGateRippleMat) this.grandGateRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.southSanctuaryLanternMat) {
      this.southSanctuaryLanternMat.uniforms.uBassEnergy.value = safeBass;
      this.southSanctuaryLanternMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southSanctuaryLanternReflMat) {
      this.southSanctuaryLanternReflMat.uniforms.uBassEnergy.value = safeBass;
      this.southSanctuaryLanternReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.northLotusArcMat) {
      this.northLotusArcMat.uniforms.uBassEnergy.value = safeBass;
      this.northLotusArcMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.northLotusArcReflMat) {
      this.northLotusArcReflMat.uniforms.uBassEnergy.value = safeBass;
      this.northLotusArcReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.northCascadeLanternMat) {
      this.northCascadeLanternMat.uniforms.uBassEnergy.value = safeBass;
      this.northCascadeLanternMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.northCascadeLanternReflMat) {
      this.northCascadeLanternReflMat.uniforms.uBassEnergy.value = safeBass;
      this.northCascadeLanternReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southBridgeLotusMat) {
      this.southBridgeLotusMat.uniforms.uBassEnergy.value = safeBass;
      this.southBridgeLotusMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southBridgeLotusReflMat) {
      this.southBridgeLotusReflMat.uniforms.uBassEnergy.value = safeBass;
      this.southBridgeLotusReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.farNorthShimmerMat) this.farNorthShimmerMat.uniforms.uBassEnergy.value = safeBass;
    if (this.midLakeShimmerMat) this.midLakeShimmerMat.uniforms.uBassEnergy.value = safeBass;
    if (this.eastWestHorizonLanternMat) {
      this.eastWestHorizonLanternMat.uniforms.uBassEnergy.value = safeBass;
      this.eastWestHorizonLanternMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.eastWestHorizonLanternReflMat) {
      this.eastWestHorizonLanternReflMat.uniforms.uBassEnergy.value = safeBass;
      this.eastWestHorizonLanternReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southPagodaRippleMat) this.southPagodaRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.deepHorizonLanternMat) {
      this.deepHorizonLanternMat.uniforms.uBassEnergy.value = safeBass;
      this.deepHorizonLanternMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.deepHorizonLanternReflMat) {
      this.deepHorizonLanternReflMat.uniforms.uBassEnergy.value = safeBass;
      this.deepHorizonLanternReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southPagodaLotusMat) {
      this.southPagodaLotusMat.uniforms.uBassEnergy.value = safeBass;
      this.southPagodaLotusMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southPagodaLotusReflMat) {
      this.southPagodaLotusReflMat.uniforms.uBassEnergy.value = safeBass;
      this.southPagodaLotusReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.upperZenithSilkMat) {
      this.upperZenithSilkMat.uniforms.uBassEnergy.value = safeBass;
      this.upperZenithSilkMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.upperZenithSilkReflMat) {
      this.upperZenithSilkReflMat.uniforms.uBassEnergy.value = safeBass;
      this.upperZenithSilkReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.bargeChannelRippleMat) this.bargeChannelRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.innerLagoonSilkMat) {
      this.innerLagoonSilkMat.uniforms.uBassEnergy.value = safeBass;
      this.innerLagoonSilkMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.innerLagoonSilkReflMat) {
      this.innerLagoonSilkReflMat.uniforms.uBassEnergy.value = safeBass;
      this.innerLagoonSilkReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.outerFlankLotusMat) {
      this.outerFlankLotusMat.uniforms.uBassEnergy.value = safeBass;
      this.outerFlankLotusMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.outerFlankLotusReflMat) {
      this.outerFlankLotusReflMat.uniforms.uBassEnergy.value = safeBass;
      this.outerFlankLotusReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.horizonVeilLanternMat) {
      this.horizonVeilLanternMat.uniforms.uBassEnergy.value = safeBass;
      this.horizonVeilLanternMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.horizonVeilLanternReflMat) {
      this.horizonVeilLanternReflMat.uniforms.uBassEnergy.value = safeBass;
      this.horizonVeilLanternReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.outerArchRippleMat) this.outerArchRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.southOuterShimmerMat) this.southOuterShimmerMat.uniforms.uBassEnergy.value = safeBass;
    if (this.midZenithBrassMat) {
      this.midZenithBrassMat.uniforms.uBassEnergy.value = safeBass;
      this.midZenithBrassMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.midZenithBrassReflMat) {
      this.midZenithBrassReflMat.uniforms.uBassEnergy.value = safeBass;
      this.midZenithBrassReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southFlankLotusMat) {
      this.southFlankLotusMat.uniforms.uBassEnergy.value = safeBass;
      this.southFlankLotusMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southFlankLotusReflMat) {
      this.southFlankLotusReflMat.uniforms.uBassEnergy.value = safeBass;
      this.southFlankLotusReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.nwNeCrownLanternMat) {
      this.nwNeCrownLanternMat.uniforms.uBassEnergy.value = safeBass;
      this.nwNeCrownLanternMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.nwNeCrownLanternReflMat) {
      this.nwNeCrownLanternReflMat.uniforms.uBassEnergy.value = safeBass;
      this.nwNeCrownLanternReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southPierRippleMat) this.southPierRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.swSeCrownLanternMat) {
      this.swSeCrownLanternMat.uniforms.uBassEnergy.value = safeBass;
      this.swSeCrownLanternMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.swSeCrownLanternReflMat) {
      this.swSeCrownLanternReflMat.uniforms.uBassEnergy.value = safeBass;
      this.swSeCrownLanternReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.stoneLanternRippleMat) this.stoneLanternRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.centralStoneLotusMat) {
      this.centralStoneLotusMat.uniforms.uBassEnergy.value = safeBass;
      this.centralStoneLotusMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.centralStoneLotusReflMat) {
      this.centralStoneLotusReflMat.uniforms.uBassEnergy.value = safeBass;
      this.centralStoneLotusReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.outerRingAmberMat) {
      this.outerRingAmberMat.uniforms.uBassEnergy.value = safeBass;
      this.outerRingAmberMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.outerRingAmberReflMat) {
      this.outerRingAmberReflMat.uniforms.uBassEnergy.value = safeBass;
      this.outerRingAmberReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.sanctuaryMandalaMat) {
      this.sanctuaryMandalaMat.uniforms.uBassEnergy.value = safeBass;
      this.sanctuaryMandalaMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.sanctuaryMandalaReflMat) {
      this.sanctuaryMandalaReflMat.uniforms.uBassEnergy.value = safeBass;
      this.sanctuaryMandalaReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.milestoneRiverMat) {
      this.milestoneRiverMat.uniforms.uBassEnergy.value = safeBass;
      this.milestoneRiverMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.milestoneRiverReflMat) {
      this.milestoneRiverReflMat.uniforms.uBassEnergy.value = safeBass;
      this.milestoneRiverReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.sanctuaryPavRippleMat) this.sanctuaryPavRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.farNorthSilkCurtainMat) {
      this.farNorthSilkCurtainMat.uniforms.uBassEnergy.value = safeBass;
      this.farNorthSilkCurtainMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.farNorthSilkCurtainReflMat) {
      this.farNorthSilkCurtainReflMat.uniforms.uBassEnergy.value = safeBass;
      this.farNorthSilkCurtainReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.farNorthLotusGarlandMat) {
      this.farNorthLotusGarlandMat.uniforms.uBassEnergy.value = safeBass;
      this.farNorthLotusGarlandMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.farNorthLotusGarlandReflMat) {
      this.farNorthLotusGarlandReflMat.uniforms.uBassEnergy.value = safeBass;
      this.farNorthLotusGarlandReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.deepZenithGoldDriftMat) {
      this.deepZenithGoldDriftMat.uniforms.uBassEnergy.value = safeBass;
      this.deepZenithGoldDriftMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.deepZenithGoldDriftReflMat) {
      this.deepZenithGoldDriftReflMat.uniforms.uBassEnergy.value = safeBass;
      this.deepZenithGoldDriftReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.sanctuaryBeaconRippleMat) this.sanctuaryBeaconRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.sanctuaryMirrorShimmerMat) this.sanctuaryMirrorShimmerMat.uniforms.uBassEnergy.value = safeBass;
    if (this.ewMidSkySilkMat) {
      this.ewMidSkySilkMat.uniforms.uBassEnergy.value = safeBass;
      this.ewMidSkySilkMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.ewMidSkySilkReflMat) {
      this.ewMidSkySilkReflMat.uniforms.uBassEnergy.value = safeBass;
      this.ewMidSkySilkReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.midLagoonConstellationMat) {
      this.midLagoonConstellationMat.uniforms.uBassEnergy.value = safeBass;
      this.midLagoonConstellationMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.midLagoonConstellationReflMat) {
      this.midLagoonConstellationReflMat.uniforms.uBassEnergy.value = safeBass;
      this.midLagoonConstellationReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.farSouthHorizonArcMat) {
      this.farSouthHorizonArcMat.uniforms.uBassEnergy.value = safeBass;
      this.farSouthHorizonArcMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.farSouthHorizonArcReflMat) {
      this.farSouthHorizonArcReflMat.uniforms.uBassEnergy.value = safeBass;
      this.farSouthHorizonArcReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.moonBridgeRippleMat) this.moonBridgeRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.ewOuterShimmerMat) this.ewOuterShimmerMat.uniforms.uBassEnergy.value = safeBass;
    if (this.grandApexLanternMat) {
      this.grandApexLanternMat.uniforms.uBassEnergy.value = safeBass;
      this.grandApexLanternMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.grandApexLanternReflMat) {
      this.grandApexLanternReflMat.uniforms.uBassEnergy.value = safeBass;
      this.grandApexLanternReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.bridgeChannelLotusMat) {
      this.bridgeChannelLotusMat.uniforms.uBassEnergy.value = safeBass;
      this.bridgeChannelLotusMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.bridgeChannelLotusReflMat) {
      this.bridgeChannelLotusReflMat.uniforms.uBassEnergy.value = safeBass;
      this.bridgeChannelLotusReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.lowHorizonDriftMat) {
      this.lowHorizonDriftMat.uniforms.uBassEnergy.value = safeBass;
      this.lowHorizonDriftMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.lowHorizonDriftReflMat) {
      this.lowHorizonDriftReflMat.uniforms.uBassEnergy.value = safeBass;
      this.lowHorizonDriftReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.viewingPlatRippleMat) this.viewingPlatRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.southShimmerVeilMat) this.southShimmerVeilMat.uniforms.uBassEnergy.value = safeBass;
    if (this.northStarlightBrassMat) {
      this.northStarlightBrassMat.uniforms.uBassEnergy.value = safeBass;
      this.northStarlightBrassMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.northStarlightBrassReflMat) {
      this.northStarlightBrassReflMat.uniforms.uBassEnergy.value = safeBass;
      this.northStarlightBrassReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southGateLotusMat) {
      this.southGateLotusMat.uniforms.uBassEnergy.value = safeBass;
      this.southGateLotusMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southGateLotusReflMat) {
      this.southGateLotusReflMat.uniforms.uBassEnergy.value = safeBass;
      this.southGateLotusReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.midHorizonHaloMat) {
      this.midHorizonHaloMat.uniforms.uBassEnergy.value = safeBass;
      this.midHorizonHaloMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.midHorizonHaloReflMat) {
      this.midHorizonHaloReflMat.uniforms.uBassEnergy.value = safeBass;
      this.midHorizonHaloReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southGateRippleMat) this.southGateRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.upperHaloSilkMat) {
      this.upperHaloSilkMat.uniforms.uBassEnergy.value = safeBass;
      this.upperHaloSilkMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.upperHaloSilkReflMat) {
      this.upperHaloSilkReflMat.uniforms.uBassEnergy.value = safeBass;
      this.upperHaloSilkReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southMandalaMat) {
      this.southMandalaMat.uniforms.uBassEnergy.value = safeBass;
      this.southMandalaMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southMandalaReflMat) {
      this.southMandalaReflMat.uniforms.uBassEnergy.value = safeBass;
      this.southMandalaReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southCelestialRiverMat) {
      this.southCelestialRiverMat.uniforms.uBassEnergy.value = safeBass;
      this.southCelestialRiverMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southCelestialRiverReflMat) {
      this.southCelestialRiverReflMat.uniforms.uBassEnergy.value = safeBass;
      this.southCelestialRiverReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southSanctuaryRippleMat) this.southSanctuaryRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.southOuterBrassMat) {
      this.southOuterBrassMat.uniforms.uBassEnergy.value = safeBass;
      this.southOuterBrassMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southOuterBrassReflMat) {
      this.southOuterBrassReflMat.uniforms.uBassEnergy.value = safeBass;
      this.southOuterBrassReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.farSouthGarlandMat) {
      this.farSouthGarlandMat.uniforms.uBassEnergy.value = safeBass;
      this.farSouthGarlandMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.farSouthGarlandReflMat) {
      this.farSouthGarlandReflMat.uniforms.uBassEnergy.value = safeBass;
      this.farSouthGarlandReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.northOuterSilkMat) {
      this.northOuterSilkMat.uniforms.uBassEnergy.value = safeBass;
      this.northOuterSilkMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.northOuterSilkReflMat) {
      this.northOuterSilkReflMat.uniforms.uBassEnergy.value = safeBass;
      this.northOuterSilkReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southBeaconRippleMat) this.southBeaconRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.southSanctuaryShimmerMat) this.southSanctuaryShimmerMat.uniforms.uBassEnergy.value = safeBass;
    if (this.innerHorizonRingMat) {
      this.innerHorizonRingMat.uniforms.uBassEnergy.value = safeBass;
      this.innerHorizonRingMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.innerHorizonRingReflMat) {
      this.innerHorizonRingReflMat.uniforms.uBassEnergy.value = safeBass;
      this.innerHorizonRingReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southMoonBridgeLotusMat) {
      this.southMoonBridgeLotusMat.uniforms.uBassEnergy.value = safeBass;
      this.southMoonBridgeLotusMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southMoonBridgeLotusReflMat) {
      this.southMoonBridgeLotusReflMat.uniforms.uBassEnergy.value = safeBass;
      this.southMoonBridgeLotusReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.midSkyRibbonLanternMat) {
      this.midSkyRibbonLanternMat.uniforms.uBassEnergy.value = safeBass;
      this.midSkyRibbonLanternMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.midSkyRibbonLanternReflMat) {
      this.midSkyRibbonLanternReflMat.uniforms.uBassEnergy.value = safeBass;
      this.midSkyRibbonLanternReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southMoonBridgeRippleMat) this.southMoonBridgeRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.zenithConstellationMat) {
      this.zenithConstellationMat.uniforms.uBassEnergy.value = safeBass;
      this.zenithConstellationMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.zenithConstellationReflMat) {
      this.zenithConstellationReflMat.uniforms.uBassEnergy.value = safeBass;
      this.zenithConstellationReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southBargeRippleMat) this.southBargeRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.midHorizonSilkCrownMat) {
      this.midHorizonSilkCrownMat.uniforms.uBassEnergy.value = safeBass;
      this.midHorizonSilkCrownMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.midHorizonSilkCrownReflMat) {
      this.midHorizonSilkCrownReflMat.uniforms.uBassEnergy.value = safeBass;
      this.midHorizonSilkCrownReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southStoneLotusMat) {
      this.southStoneLotusMat.uniforms.uBassEnergy.value = safeBass;
      this.southStoneLotusMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southStoneLotusReflMat) {
      this.southStoneLotusReflMat.uniforms.uBassEnergy.value = safeBass;
      this.southStoneLotusReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.deepSouthBrassCurtainMat) {
      this.deepSouthBrassCurtainMat.uniforms.uBassEnergy.value = safeBass;
      this.deepSouthBrassCurtainMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.deepSouthBrassCurtainReflMat) {
      this.deepSouthBrassCurtainReflMat.uniforms.uBassEnergy.value = safeBass;
      this.deepSouthBrassCurtainReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.southStoneHaloRippleMat) this.southStoneHaloRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.deepSouthShimmerMat) this.deepSouthShimmerMat.uniforms.uBassEnergy.value = safeBass;
    if (this.nsAxisZenithMat) {
      this.nsAxisZenithMat.uniforms.uBassEnergy.value = safeBass;
      this.nsAxisZenithMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.nsAxisZenithReflMat) {
      this.nsAxisZenithReflMat.uniforms.uBassEnergy.value = safeBass;
      this.nsAxisZenithReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.ewPierLotusMat) {
      this.ewPierLotusMat.uniforms.uBassEnergy.value = safeBass;
      this.ewPierLotusMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.ewPierLotusReflMat) {
      this.ewPierLotusReflMat.uniforms.uBassEnergy.value = safeBass;
      this.ewPierLotusReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.ewApexGoldMat) {
      this.ewApexGoldMat.uniforms.uBassEnergy.value = safeBass;
      this.ewApexGoldMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.ewApexGoldReflMat) {
      this.ewApexGoldReflMat.uniforms.uBassEnergy.value = safeBass;
      this.ewApexGoldReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.ewSanctuaryMandalaMat) {
      this.ewSanctuaryMandalaMat.uniforms.uBassEnergy.value = safeBass;
      this.ewSanctuaryMandalaMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.ewSanctuaryMandalaReflMat) {
      this.ewSanctuaryMandalaReflMat.uniforms.uBassEnergy.value = safeBass;
      this.ewSanctuaryMandalaReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.ewCelestialRiverMat) {
      this.ewCelestialRiverMat.uniforms.uBassEnergy.value = safeBass;
      this.ewCelestialRiverMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.ewCelestialRiverReflMat) {
      this.ewCelestialRiverReflMat.uniforms.uBassEnergy.value = safeBass;
      this.ewCelestialRiverReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.ewSanctuaryRippleMat) this.ewSanctuaryRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.farEWSilkCurtainMat) {
      this.farEWSilkCurtainMat.uniforms.uBassEnergy.value = safeBass;
      this.farEWSilkCurtainMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.farEWSilkCurtainReflMat) {
      this.farEWSilkCurtainReflMat.uniforms.uBassEnergy.value = safeBass;
      this.farEWSilkCurtainReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.farEWLotusGarlandMat) {
      this.farEWLotusGarlandMat.uniforms.uBassEnergy.value = safeBass;
      this.farEWLotusGarlandMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.farEWLotusGarlandReflMat) {
      this.farEWLotusGarlandReflMat.uniforms.uBassEnergy.value = safeBass;
      this.farEWLotusGarlandReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.cardinalZenithHaloMat) {
      this.cardinalZenithHaloMat.uniforms.uBassEnergy.value = safeBass;
      this.cardinalZenithHaloMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.cardinalZenithHaloReflMat) {
      this.cardinalZenithHaloReflMat.uniforms.uBassEnergy.value = safeBass;
      this.cardinalZenithHaloReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.ewBeaconRippleMat) this.ewBeaconRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.ewSanctuaryShimmerMat) this.ewSanctuaryShimmerMat.uniforms.uBassEnergy.value = safeBass;
    if (this.midHorizonEWBrassMat) {
      this.midHorizonEWBrassMat.uniforms.uBassEnergy.value = safeBass;
      this.midHorizonEWBrassMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.midHorizonEWBrassReflMat) {
      this.midHorizonEWBrassReflMat.uniforms.uBassEnergy.value = safeBass;
      this.midHorizonEWBrassReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.ewMoonBridgeLotusMat) {
      this.ewMoonBridgeLotusMat.uniforms.uBassEnergy.value = safeBass;
      this.ewMoonBridgeLotusMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.ewMoonBridgeLotusReflMat) {
      this.ewMoonBridgeLotusReflMat.uniforms.uBassEnergy.value = safeBass;
      this.ewMoonBridgeLotusReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.upperZenithAmberVeilMat) {
      this.upperZenithAmberVeilMat.uniforms.uBassEnergy.value = safeBass;
      this.upperZenithAmberVeilMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.upperZenithAmberVeilReflMat) {
      this.upperZenithAmberVeilReflMat.uniforms.uBassEnergy.value = safeBass;
      this.upperZenithAmberVeilReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.ewMoonBridgeRippleMat) this.ewMoonBridgeRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.diagQuadGoldMat) {
      this.diagQuadGoldMat.uniforms.uBassEnergy.value = safeBass;
      this.diagQuadGoldMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.diagQuadGoldReflMat) {
      this.diagQuadGoldReflMat.uniforms.uBassEnergy.value = safeBass;
      this.diagQuadGoldReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.diagQuadLotusMat) {
      this.diagQuadLotusMat.uniforms.uBassEnergy.value = safeBass;
      this.diagQuadLotusMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.diagQuadLotusReflMat) {
      this.diagQuadLotusReflMat.uniforms.uBassEnergy.value = safeBass;
      this.diagQuadLotusReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.outerHorizonSilkRingMat) {
      this.outerHorizonSilkRingMat.uniforms.uBassEnergy.value = safeBass;
      this.outerHorizonSilkRingMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.outerHorizonSilkRingReflMat) {
      this.outerHorizonSilkRingReflMat.uniforms.uBassEnergy.value = safeBass;
      this.outerHorizonSilkRingReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.diagStoneHaloRippleMat) this.diagStoneHaloRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.diagQuadShimmerMat) this.diagQuadShimmerMat.uniforms.uBassEnergy.value = safeBass;
    if (this.highZenithBrassConstMat) {
      this.highZenithBrassConstMat.uniforms.uBassEnergy.value = safeBass;
      this.highZenithBrassConstMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.highZenithBrassConstReflMat) {
      this.highZenithBrassConstReflMat.uniforms.uBassEnergy.value = safeBass;
      this.highZenithBrassConstReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.diagGateLotusMat) {
      this.diagGateLotusMat.uniforms.uBassEnergy.value = safeBass;
      this.diagGateLotusMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.diagGateLotusReflMat) {
      this.diagGateLotusReflMat.uniforms.uBassEnergy.value = safeBass;
      this.diagGateLotusReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.midSkySpiralAmberMat) {
      this.midSkySpiralAmberMat.uniforms.uBassEnergy.value = safeBass;
      this.midSkySpiralAmberMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.midSkySpiralAmberReflMat) {
      this.midSkySpiralAmberReflMat.uniforms.uBassEnergy.value = safeBass;
      this.midSkySpiralAmberReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.diagToriiRippleMat) this.diagToriiRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.outerQuadShimmerVeilMat) this.outerQuadShimmerVeilMat.uniforms.uBassEnergy.value = safeBass;
    if (this.lowerHorizonGoldHaloMat) {
      this.lowerHorizonGoldHaloMat.uniforms.uBassEnergy.value = safeBass;
      this.lowerHorizonGoldHaloMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.lowerHorizonGoldHaloReflMat) {
      this.lowerHorizonGoldHaloReflMat.uniforms.uBassEnergy.value = safeBass;
      this.lowerHorizonGoldHaloReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.eightDirLotusRingMat) {
      this.eightDirLotusRingMat.uniforms.uBassEnergy.value = safeBass;
      this.eightDirLotusRingMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.eightDirLotusRingReflMat) {
      this.eightDirLotusRingReflMat.uniforms.uBassEnergy.value = safeBass;
      this.eightDirLotusRingReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.milestoneOctagonCanopyMat) {
      this.milestoneOctagonCanopyMat.uniforms.uBassEnergy.value = safeBass;
      this.milestoneOctagonCanopyMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.milestoneOctagonCanopyReflMat) {
      this.milestoneOctagonCanopyReflMat.uniforms.uBassEnergy.value = safeBass;
      this.milestoneOctagonCanopyReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.octPagodaRippleMat) this.octPagodaRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.farOctSilkCurtainMat) {
      this.farOctSilkCurtainMat.uniforms.uBassEnergy.value = safeBass;
      this.farOctSilkCurtainMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.farOctSilkCurtainReflMat) {
      this.farOctSilkCurtainReflMat.uniforms.uBassEnergy.value = safeBass;
      this.farOctSilkCurtainReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.innerArchLotusMat) {
      this.innerArchLotusMat.uniforms.uBassEnergy.value = safeBass;
      this.innerArchLotusMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.innerArchLotusReflMat) {
      this.innerArchLotusReflMat.uniforms.uBassEnergy.value = safeBass;
      this.innerArchLotusReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.centralZenithCrownMat) {
      this.centralZenithCrownMat.uniforms.uBassEnergy.value = safeBass;
      this.centralZenithCrownMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.centralZenithCrownReflMat) {
      this.centralZenithCrownReflMat.uniforms.uBassEnergy.value = safeBass;
      this.centralZenithCrownReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.innerArchRippleMat) this.innerArchRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.innerLagoonShimmerMat) this.innerLagoonShimmerMat.uniforms.uBassEnergy.value = safeBass;
    if (this.midLowBrassVeilMat) {
      this.midLowBrassVeilMat.uniforms.uBassEnergy.value = safeBass;
      this.midLowBrassVeilMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.midLowBrassVeilReflMat) {
      this.midLowBrassVeilReflMat.uniforms.uBassEnergy.value = safeBass;
      this.midLowBrassVeilReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.ewBargeRippleMat) this.ewBargeRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.deepZenithSilkConstMat) {
      this.deepZenithSilkConstMat.uniforms.uBassEnergy.value = safeBass;
      this.deepZenithSilkConstMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.deepZenithSilkConstReflMat) {
      this.deepZenithSilkConstReflMat.uniforms.uBassEnergy.value = safeBass;
      this.deepZenithSilkConstReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.outerRingLotusConstMat) {
      this.outerRingLotusConstMat.uniforms.uBassEnergy.value = safeBass;
      this.outerRingLotusConstMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.outerRingLotusConstReflMat) {
      this.outerRingLotusConstReflMat.uniforms.uBassEnergy.value = safeBass;
      this.outerRingLotusConstReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.midHorizonAmberCascadeMat) {
      this.midHorizonAmberCascadeMat.uniforms.uBassEnergy.value = safeBass;
      this.midHorizonAmberCascadeMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.midHorizonAmberCascadeReflMat) {
      this.midHorizonAmberCascadeReflMat.uniforms.uBassEnergy.value = safeBass;
      this.midHorizonAmberCascadeReflMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.outerBuoyRippleMat) this.outerBuoyRippleMat.uniforms.uBassEnergy.value = safeBass;
    if (this.farHorizonShimmerMat) this.farHorizonShimmerMat.uniforms.uBassEnergy.value = safeBass;
    if (this.upperCelestialArchMat) {
      this.upperCelestialArchMat.uniforms.uBassEnergy.value = safeBass;
      this.upperCelestialArchMat.uniforms.uMidEnergy.value = safeMid;
    }
    if (this.upperCelestialArchReflMat) {
      this.upperCelestialArchReflMat.uniforms.uBassEnergy.value = safeBass;
      this.upperCelestialArchReflMat.uniforms.uMidEnergy.value = safeMid;
    }
  }
