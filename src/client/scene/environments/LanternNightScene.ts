import * as THREE from 'three';
import { ISpace, IPointOfInterest, ISpawnPoint, IWanderBounds } from '../ISpace';
import { SpaceConfig } from '../../../shared/types/space';
import { ThreeResourceDisposer } from '../ThreeResourceDisposer';
import { CinematicPipeline } from '../postprocessing/CinematicPipeline';
import { WorldRuntime } from '../framework/WorldRuntime';
import type { QualityTier, WorldPerfMetrics } from '../framework/types';
import { isHeadlessRenderer } from '../textures/hueImperialPbrTextures';
import {
  PbrTextureSet,
  createTimberBeamPbrTextures,
  createTerracottaRoofPbrTextures,
  createStoneMasonryPbrTextures,
  createGraniteCliffPbrTextures,
  disposePbrTextureSet
} from '../textures/pbrTextures';
import {
  createRibbedLanternShellGeometry,
  createLanternCapGeometry,
  createVietnameseCurvedRoofGeometry,
  createHueImperialHipRoofGeometry,
  createSculptedRockGeometry,
  createBronzeIncenseTripodParts,
  createLotusFinialParts,
  mergeNormalized
} from './vietnamGeometryHelpers';
import {
  LANTERN_MOON_DIR,
  createLanternInkSkyMaterial,
  createLanternMirrorWaterMaterial,
  createSkyLanternMaterial,
  createBrassLanternMaterial,
  createHangingLanternMaterial,
  createBoatWakeMaterial,
  createDriftingPetalMaterial,
  createHorizonLanternMaterial,
  createWaterFireflyMaterial,
  createLanternAuraMaterial,
  createGoldenKoiMaterial,
  createAmbientDropRippleMaterial,
  createDeepSkyLanternMaterial,
  createSurfaceMistMaterial,
  createNightLotusPadMaterial,
  createIncenseSmokeMaterial,
  createWishRibbonLanternMaterial,
  createShimmerColumnMaterial,
  createPaperBoatMaterial,
  createHoaDangMaterial,
  createHoaDangRippleMaterial,
  createLanternEmberMaterial,
  createSilkLanternGlowMaterial,
  createSoftLanternHaloMaterial,
  createRecessedLatticeWindowMaterial,
  createWaterColumnReflectionMaterial,
  createWaterLightBounceMaterial,
  createMoonWaterShimmerMaterial,
  createOiledPaperParasolMaterial,
  createHorizonMountainMaterial
} from '../shaders/lanternNightShader';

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

/** Deterministic PRNG for reproducible lantern layout & tests */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds an authentic tapered paper/brass-rimmed sky lantern geometry ("Đèn Trời / Đèn Lồng Bay").
 * Local Y spans [-0.55 .. +0.55].
 */
function createSkyLanternGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.24, -0.55), // open bottom brass rim
    new THREE.Vector2(0.32, -0.44),
    new THREE.Vector2(0.42, -0.18),
    new THREE.Vector2(0.46, 0.14),  // widest upper belly
    new THREE.Vector2(0.42, 0.38),
    new THREE.Vector2(0.28, 0.51),
    new THREE.Vector2(0.01, 0.55)   // closed dome crown
  ];
  const geo = new THREE.LatheGeometry(pts, 10);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an ornate hexagonal brass-framed palace sky lantern with top/bottom crown caps
 * and a hanging silk tassel underneath (y spans [-0.88 .. +0.58]).
 */
function createBrassLanternGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.015, -0.88), // tassel tip
    new THREE.Vector2(0.045, -0.68), // tassel bell
    new THREE.Vector2(0.02, -0.48),  // tassel cord
    new THREE.Vector2(0.24, -0.45),  // lower brass crown rim
    new THREE.Vector2(0.28, -0.37),
    new THREE.Vector2(0.38, -0.18),  // lower lantern belly
    new THREE.Vector2(0.41, 0.08),   // mid lantern belly
    new THREE.Vector2(0.36, 0.34),
    new THREE.Vector2(0.26, 0.44),   // upper brass crown rim
    new THREE.Vector2(0.18, 0.52),   // finial cap
    new THREE.Vector2(0.01, 0.58)
  ];
  const geo = new THREE.LatheGeometry(pts, 6);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Wave 10: Tall cylindrical Wish-Ribbon Sky Lantern geometry with a fluttering ribbon tail
 * hanging below y = -0.52 down to -1.35.
 */
function createWishRibbonLanternGeometry(): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.02, -1.35), // wish ribbon tip
    new THREE.Vector2(0.055, -0.95),
    new THREE.Vector2(0.04, -0.55), // ribbon attachment
    new THREE.Vector2(0.24, -0.52), // open bottom rim
    new THREE.Vector2(0.32, -0.20),
    new THREE.Vector2(0.35, 0.25),  // tall slender cylinder body
    new THREE.Vector2(0.31, 0.54),
    new THREE.Vector2(0.01, 0.64)   // soft dome crown
  ];
  const geo = new THREE.LatheGeometry(pts, 8);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted 3D floating lotus water lantern ("Đèn Hoa Đăng") merged into one clean BufferGeometry:
 * - Octagonal floating leaf base (y = 0..0.03)
 * - Outer & inner curved lotus petals
 * - Central wax candle + bright flame teardrop
 */
function createHoaDangGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];

  const pushTri = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number
  ) => {
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;

    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  };

  // 1. Octagonal floating leaf pad (y = 0.01)
  const baseR = 0.36;
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2;
    const a1 = ((i + 1) / 8) * Math.PI * 2;
    pushTri(
      0, 0.014, 0,
      Math.cos(a0) * baseR, 0.008, Math.sin(a0) * baseR,
      Math.cos(a1) * baseR, 0.008, Math.sin(a1) * baseR
    );
  }

  // 2. Outer cupped lotus petal ring (10 softly curved, organic petals — zero harsh spikes)
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const aL = a - 0.25;
    const aR = a + 0.25;
    const r0 = 0.11;
    const rMid = 0.28;
    const rTip = 0.35;
    const y0 = 0.022;
    const yMid = 0.095;
    const yTip = 0.145;

    pushTri(
      Math.cos(aL) * r0, y0, Math.sin(aL) * r0,
      Math.cos(aR) * r0, y0, Math.sin(aR) * r0,
      Math.cos(aR) * rMid, yMid, Math.sin(aR) * rMid
    );
    pushTri(
      Math.cos(aL) * r0, y0, Math.sin(aL) * r0,
      Math.cos(aR) * rMid, yMid, Math.sin(aR) * rMid,
      Math.cos(aL) * rMid, yMid, Math.sin(aL) * rMid
    );
    pushTri(
      Math.cos(aL) * rMid, yMid, Math.sin(aL) * rMid,
      Math.cos(aR) * rMid, yMid, Math.sin(aR) * rMid,
      Math.cos(a) * rTip, yTip, Math.sin(a) * rTip
    );
  }

  // 3. Inner cupped lotus petal ring (8 petals, softly rounded upper silhouette)
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const aL = a - 0.24;
    const aR = a + 0.24;
    const r0 = 0.08;
    const rMid = 0.18;
    const rTip = 0.21;
    const y0 = 0.032;
    const yMid = 0.135;
    const yTip = 0.195;

    pushTri(
      Math.cos(aL) * r0, y0, Math.sin(aL) * r0,
      Math.cos(aR) * r0, y0, Math.sin(aR) * r0,
      Math.cos(aR) * rMid, yMid, Math.sin(aR) * rMid
    );
    pushTri(
      Math.cos(aL) * r0, y0, Math.sin(aL) * r0,
      Math.cos(aR) * rMid, yMid, Math.sin(aR) * rMid,
      Math.cos(aL) * rMid, yMid, Math.sin(aL) * rMid
    );
    pushTri(
      Math.cos(aL) * rMid, yMid, Math.sin(aL) * rMid,
      Math.cos(aR) * rMid, yMid, Math.sin(aR) * rMid,
      Math.cos(a) * rTip, yTip, Math.sin(a) * rTip
    );
  }

  // 4. Central candle flame octahedron (r = 0.044, y = 0.09..0.24)
  const fr = 0.044;
  for (let i = 0; i < 4; i++) {
    const a0 = (i / 4) * Math.PI * 2;
    const a1 = ((i + 1) / 4) * Math.PI * 2;
    pushTri(
      Math.cos(a0) * fr, 0.145, Math.sin(a0) * fr,
      Math.cos(a1) * fr, 0.145, Math.sin(a1) * fr,
      0, 0.245, 0
    );
    pushTri(
      Math.cos(a1) * fr, 0.145, Math.sin(a1) * fr,
      Math.cos(a0) * fr, 0.145, Math.sin(a0) * fr,
      0, 0.085, 0
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

/**
 * LanternNightScene ("Đêm Hoa Đăng & Đèn Trời")
 * Pitch-black ink night sky, colorless mirror-black water seamlessly blending into the void,
 * 420 rising golden sky lanterns + 420 rippled water reflections,
 * 180 floating lotus hoa đăng + 180 expanding concentric ripple rings + 180 underwater reflections,
 * drifting warm embers, a dark wooden lantern-release pier, and quiet silhouetted sampan boats.
 */
export class LanternNightScene implements ISpace {
  readonly id = 'space-lantern-night';
  readonly name = 'Đêm Hoa Đăng & Đèn Trời';
  readonly slug = 'lantern-night';

  private scene: THREE.Scene;
  private currentConfig: SpaceConfig | null = null;
  private isInitialized = false;
  public onConfigUpdate?: (config: SpaceConfig) => void;

  public get config(): SpaceConfig | null {
    return this.currentConfig;
  }

  private pipeline: CinematicPipeline | null = null;
  private boundCamera: THREE.PerspectiveCamera | null = null;
  private readonly worldRuntime = new WorldRuntime({
    enableDistanceCulling: false,
    enableShadowTracking: false,
    unculledExactNames: ['LanternInkSkyDome', 'LanternMirrorWater']
  });
  private lastDeltaTime = 0.016;
  private lastElapsedTime = 0;

  // Shader materials updated every frame
  private skyMaterial: THREE.ShaderMaterial | null = null;
  private waterMaterial: THREE.ShaderMaterial | null = null;
  private skyLanternMaterial: THREE.ShaderMaterial | null = null;
  private skyLanternReflMaterial: THREE.ShaderMaterial | null = null;
  private brassLanternMaterial: THREE.ShaderMaterial | null = null;
  private brassLanternReflMaterial: THREE.ShaderMaterial | null = null;
  private hangingLanternMaterial: THREE.ShaderMaterial | null = null;
  private hangingLanternReflMaterial: THREE.ShaderMaterial | null = null;
  private hoaDangMaterial: THREE.ShaderMaterial | null = null;
  private hoaDangReflMaterial: THREE.ShaderMaterial | null = null;
  private rippleMaterial: THREE.ShaderMaterial | null = null;
  private emberMaterial: THREE.ShaderMaterial | null = null;
  private boatWakeMaterial: THREE.ShaderMaterial | null = null;
  private petalMaterial: THREE.ShaderMaterial | null = null;
  private horizonLanternMaterial: THREE.ShaderMaterial | null = null;
  private horizonLanternReflMaterial: THREE.ShaderMaterial | null = null;
  private waterFireflyMaterial: THREE.ShaderMaterial | null = null;
  private lanternAuraMaterial: THREE.ShaderMaterial | null = null;
  private lanternAuraReflMaterial: THREE.ShaderMaterial | null = null;
  private koiMaterial: THREE.ShaderMaterial | null = null;
  private dropRippleMaterial: THREE.ShaderMaterial | null = null;
  private deepSkyLanternMaterial: THREE.ShaderMaterial | null = null;
  private deepSkyLanternReflMaterial: THREE.ShaderMaterial | null = null;
  private surfaceMistMaterial: THREE.ShaderMaterial | null = null;
  private lotusPadMaterial: THREE.ShaderMaterial | null = null;
  private incenseSmokeMaterial: THREE.ShaderMaterial | null = null;
  private wishRibbonMaterial: THREE.ShaderMaterial | null = null;
  private wishRibbonReflMaterial: THREE.ShaderMaterial | null = null;
  private shimmerColumnMaterial: THREE.ShaderMaterial | null = null;
  private paperBoatMaterial: THREE.ShaderMaterial | null = null;
  private paperBoatReflMaterial: THREE.ShaderMaterial | null = null;
  private spiralLanternMaterial: THREE.ShaderMaterial | null = null;
  private spiralLanternReflMaterial: THREE.ShaderMaterial | null = null;
  private landmarkRippleMaterial: THREE.ShaderMaterial | null = null;
  private pierLotusStreamMat: THREE.ShaderMaterial | null = null;
  private pierLotusStreamReflMat: THREE.ShaderMaterial | null = null;
  private horizonSparkMaterial: THREE.ShaderMaterial | null = null;
  private zenithDustMaterial: THREE.ShaderMaterial | null = null;
  private clusterRippleMaterial: THREE.ShaderMaterial | null = null;
  private altarHaloMat: THREE.ShaderMaterial | null = null;
  private altarHaloReflMat: THREE.ShaderMaterial | null = null;
  private lotusBudMat: THREE.ShaderMaterial | null = null;
  private lotusBudReflMat: THREE.ShaderMaterial | null = null;
  private miniBrassMat: THREE.ShaderMaterial | null = null;
  private miniBrassReflMat: THREE.ShaderMaterial | null = null;
  private starHoaDangMat: THREE.ShaderMaterial | null = null;
  private starHoaDangReflMat: THREE.ShaderMaterial | null = null;
  private beaconRippleMat: THREE.ShaderMaterial | null = null;
  private diamondLanternMat: THREE.ShaderMaterial | null = null;
  private diamondLanternReflMat: THREE.ShaderMaterial | null = null;
  private pierDropRippleMat: THREE.ShaderMaterial | null = null;
  private horizonHoaDangMat: THREE.ShaderMaterial | null = null;
  private horizonHoaDangReflMat: THREE.ShaderMaterial | null = null;
  private farKioskRippleMat: THREE.ShaderMaterial | null = null;
  private launchBrassMat: THREE.ShaderMaterial | null = null;
  private launchBrassReflMat: THREE.ShaderMaterial | null = null;
  private innerHoaDangMat: THREE.ShaderMaterial | null = null;
  private innerHoaDangReflMat: THREE.ShaderMaterial | null = null;
  private teaRaftRippleMat: THREE.ShaderMaterial | null = null;
  private copperLanternMat: THREE.ShaderMaterial | null = null;
  private copperLanternReflMat: THREE.ShaderMaterial | null = null;
  private workshopRippleMat: THREE.ShaderMaterial | null = null;
  private rearHoaDangMat: THREE.ShaderMaterial | null = null;
  private rearHoaDangReflMat: THREE.ShaderMaterial | null = null;
  private teaHouseRippleMat: THREE.ShaderMaterial | null = null;
  private rearSkyLanternMat: THREE.ShaderMaterial | null = null;
  private rearSkyLanternReflMat: THREE.ShaderMaterial | null = null;
  private rearKoiMat: THREE.ShaderMaterial | null = null;
  private midAuraMat: THREE.ShaderMaterial | null = null;
  private midAuraReflMat: THREE.ShaderMaterial | null = null;
  private rearEmberMat: THREE.ShaderMaterial | null = null;
  private horizonCrownMat: THREE.ShaderMaterial | null = null;
  private horizonCrownReflMat: THREE.ShaderMaterial | null = null;
  private fgShimmerMat: THREE.ShaderMaterial | null = null;
  private rearBudMat: THREE.ShaderMaterial | null = null;
  private rearBudReflMat: THREE.ShaderMaterial | null = null;
  private outerWishMat: THREE.ShaderMaterial | null = null;
  private outerWishReflMat: THREE.ShaderMaterial | null = null;
  private outerPaperBoatMat: THREE.ShaderMaterial | null = null;
  private outerPaperBoatReflMat: THREE.ShaderMaterial | null = null;
  private midHighSilkMat: THREE.ShaderMaterial | null = null;
  private midHighSilkReflMat: THREE.ShaderMaterial | null = null;
  private outerLotusRingMat: THREE.ShaderMaterial | null = null;
  private outerLotusRingReflMat: THREE.ShaderMaterial | null = null;
  private rearFireflyMat: THREE.ShaderMaterial | null = null;
  private lowMidBrassMat: THREE.ShaderMaterial | null = null;
  private lowMidBrassReflMat: THREE.ShaderMaterial | null = null;
  private outerSanctuaryRippleMat: THREE.ShaderMaterial | null = null;
  private eastPavilionRaft: THREE.Group | null = null;
  private highAltGoldMat: THREE.ShaderMaterial | null = null;
  private highAltGoldReflMat: THREE.ShaderMaterial | null = null;
  private channelHoaDangMat: THREE.ShaderMaterial | null = null;
  private channelHoaDangReflMat: THREE.ShaderMaterial | null = null;
  private westPavilionRaft: THREE.Group | null = null;
  private farCurtainLanternMat: THREE.ShaderMaterial | null = null;
  private farCurtainLanternReflMat: THREE.ShaderMaterial | null = null;
  private eastCorridorHoaDangMat: THREE.ShaderMaterial | null = null;
  private eastCorridorHoaDangReflMat: THREE.ShaderMaterial | null = null;
  private northHorizonBrassMat: THREE.ShaderMaterial | null = null;
  private northHorizonBrassReflMat: THREE.ShaderMaterial | null = null;
  private westCorridorHoaDangMat: THREE.ShaderMaterial | null = null;
  private westCorridorHoaDangReflMat: THREE.ShaderMaterial | null = null;
  private pavilionRippleMat: THREE.ShaderMaterial | null = null;
  private gateLotusProcMat: THREE.ShaderMaterial | null = null;
  private gateLotusProcReflMat: THREE.ShaderMaterial | null = null;
  private zenithCrownLanternMat: THREE.ShaderMaterial | null = null;
  private zenithCrownLanternReflMat: THREE.ShaderMaterial | null = null;
  private grandGateRippleMat: THREE.ShaderMaterial | null = null;
  private southSanctuaryLanternMat: THREE.ShaderMaterial | null = null;
  private southSanctuaryLanternReflMat: THREE.ShaderMaterial | null = null;
  private northLotusArcMat: THREE.ShaderMaterial | null = null;
  private northLotusArcReflMat: THREE.ShaderMaterial | null = null;
  private northCascadeLanternMat: THREE.ShaderMaterial | null = null;
  private northCascadeLanternReflMat: THREE.ShaderMaterial | null = null;
  private midLakeShimmerMat: THREE.ShaderMaterial | null = null;
  private eastWestHorizonLanternMat: THREE.ShaderMaterial | null = null;
  private eastWestHorizonLanternReflMat: THREE.ShaderMaterial | null = null;
  private southBridgeLotusMat: THREE.ShaderMaterial | null = null;
  private southBridgeLotusReflMat: THREE.ShaderMaterial | null = null;
  private farNorthShimmerMat: THREE.ShaderMaterial | null = null;
  private southPagodaRippleMat: THREE.ShaderMaterial | null = null;
  private deepHorizonLanternMat: THREE.ShaderMaterial | null = null;
  private deepHorizonLanternReflMat: THREE.ShaderMaterial | null = null;
  private southPagodaLotusMat: THREE.ShaderMaterial | null = null;
  private southPagodaLotusReflMat: THREE.ShaderMaterial | null = null;
  private upperZenithSilkMat: THREE.ShaderMaterial | null = null;
  private upperZenithSilkReflMat: THREE.ShaderMaterial | null = null;
  private bargeChannelRippleMat: THREE.ShaderMaterial | null = null;
  private innerLagoonSilkMat: THREE.ShaderMaterial | null = null;
  private innerLagoonSilkReflMat: THREE.ShaderMaterial | null = null;
  private outerFlankLotusMat: THREE.ShaderMaterial | null = null;
  private outerFlankLotusReflMat: THREE.ShaderMaterial | null = null;
  private horizonVeilLanternMat: THREE.ShaderMaterial | null = null;
  private horizonVeilLanternReflMat: THREE.ShaderMaterial | null = null;
  private outerArchRippleMat: THREE.ShaderMaterial | null = null;
  private southOuterShimmerMat: THREE.ShaderMaterial | null = null;
  private midZenithBrassMat: THREE.ShaderMaterial | null = null;
  private midZenithBrassReflMat: THREE.ShaderMaterial | null = null;
  private southFlankLotusMat: THREE.ShaderMaterial | null = null;
  private southFlankLotusReflMat: THREE.ShaderMaterial | null = null;
  private nwNeCrownLanternMat: THREE.ShaderMaterial | null = null;
  private nwNeCrownLanternReflMat: THREE.ShaderMaterial | null = null;
  private southPierRippleMat: THREE.ShaderMaterial | null = null;
  private swSeCrownLanternMat: THREE.ShaderMaterial | null = null;
  private swSeCrownLanternReflMat: THREE.ShaderMaterial | null = null;
  private stoneLanternRippleMat: THREE.ShaderMaterial | null = null;
  private centralStoneLotusMat: THREE.ShaderMaterial | null = null;
  private centralStoneLotusReflMat: THREE.ShaderMaterial | null = null;
  private outerRingAmberMat: THREE.ShaderMaterial | null = null;
  private outerRingAmberReflMat: THREE.ShaderMaterial | null = null;
  private sanctuaryMandalaMat: THREE.ShaderMaterial | null = null;
  private sanctuaryMandalaReflMat: THREE.ShaderMaterial | null = null;
  private milestoneRiverMat: THREE.ShaderMaterial | null = null;
  private milestoneRiverReflMat: THREE.ShaderMaterial | null = null;
  private sanctuaryPavRippleMat: THREE.ShaderMaterial | null = null;
  private farNorthSilkCurtainMat: THREE.ShaderMaterial | null = null;
  private farNorthSilkCurtainReflMat: THREE.ShaderMaterial | null = null;
  private farNorthLotusGarlandMat: THREE.ShaderMaterial | null = null;
  private farNorthLotusGarlandReflMat: THREE.ShaderMaterial | null = null;
  private deepZenithGoldDriftMat: THREE.ShaderMaterial | null = null;
  private deepZenithGoldDriftReflMat: THREE.ShaderMaterial | null = null;
  private sanctuaryBeaconRippleMat: THREE.ShaderMaterial | null = null;
  private sanctuaryMirrorShimmerMat: THREE.ShaderMaterial | null = null;
  private ewMidSkySilkMat: THREE.ShaderMaterial | null = null;
  private ewMidSkySilkReflMat: THREE.ShaderMaterial | null = null;
  private midLagoonConstellationMat: THREE.ShaderMaterial | null = null;
  private midLagoonConstellationReflMat: THREE.ShaderMaterial | null = null;
  private farSouthHorizonArcMat: THREE.ShaderMaterial | null = null;
  private farSouthHorizonArcReflMat: THREE.ShaderMaterial | null = null;
  private moonBridgeRippleMat: THREE.ShaderMaterial | null = null;
  private ewOuterShimmerMat: THREE.ShaderMaterial | null = null;
  private grandApexLanternMat: THREE.ShaderMaterial | null = null;
  private grandApexLanternReflMat: THREE.ShaderMaterial | null = null;
  private bridgeChannelLotusMat: THREE.ShaderMaterial | null = null;
  private bridgeChannelLotusReflMat: THREE.ShaderMaterial | null = null;
  private lowHorizonDriftMat: THREE.ShaderMaterial | null = null;
  private lowHorizonDriftReflMat: THREE.ShaderMaterial | null = null;
  private viewingPlatRippleMat: THREE.ShaderMaterial | null = null;
  private southShimmerVeilMat: THREE.ShaderMaterial | null = null;
  private northStarlightBrassMat: THREE.ShaderMaterial | null = null;
  private northStarlightBrassReflMat: THREE.ShaderMaterial | null = null;
  private southGateLotusMat: THREE.ShaderMaterial | null = null;
  private southGateLotusReflMat: THREE.ShaderMaterial | null = null;
  private midHorizonHaloMat: THREE.ShaderMaterial | null = null;
  private midHorizonHaloReflMat: THREE.ShaderMaterial | null = null;
  private southGateRippleMat: THREE.ShaderMaterial | null = null;
  private upperHaloSilkMat: THREE.ShaderMaterial | null = null;
  private upperHaloSilkReflMat: THREE.ShaderMaterial | null = null;
  private southMandalaMat: THREE.ShaderMaterial | null = null;
  private southMandalaReflMat: THREE.ShaderMaterial | null = null;
  private southCelestialRiverMat: THREE.ShaderMaterial | null = null;
  private southCelestialRiverReflMat: THREE.ShaderMaterial | null = null;
  private southSanctuaryRippleMat: THREE.ShaderMaterial | null = null;
  private southOuterBrassMat: THREE.ShaderMaterial | null = null;
  private southOuterBrassReflMat: THREE.ShaderMaterial | null = null;
  private farSouthGarlandMat: THREE.ShaderMaterial | null = null;
  private farSouthGarlandReflMat: THREE.ShaderMaterial | null = null;
  private northOuterSilkMat: THREE.ShaderMaterial | null = null;
  private northOuterSilkReflMat: THREE.ShaderMaterial | null = null;
  private southBeaconRippleMat: THREE.ShaderMaterial | null = null;
  private southSanctuaryShimmerMat: THREE.ShaderMaterial | null = null;
  private innerHorizonRingMat: THREE.ShaderMaterial | null = null;
  private innerHorizonRingReflMat: THREE.ShaderMaterial | null = null;
  private southMoonBridgeLotusMat: THREE.ShaderMaterial | null = null;
  private southMoonBridgeLotusReflMat: THREE.ShaderMaterial | null = null;
  private midSkyRibbonLanternMat: THREE.ShaderMaterial | null = null;
  private midSkyRibbonLanternReflMat: THREE.ShaderMaterial | null = null;
  private southMoonBridgeRippleMat: THREE.ShaderMaterial | null = null;
  private zenithConstellationMat: THREE.ShaderMaterial | null = null;
  private zenithConstellationReflMat: THREE.ShaderMaterial | null = null;
  private southBargeRippleMat: THREE.ShaderMaterial | null = null;
  private midHorizonSilkCrownMat: THREE.ShaderMaterial | null = null;
  private midHorizonSilkCrownReflMat: THREE.ShaderMaterial | null = null;
  private southStoneLotusMat: THREE.ShaderMaterial | null = null;
  private southStoneLotusReflMat: THREE.ShaderMaterial | null = null;
  private deepSouthBrassCurtainMat: THREE.ShaderMaterial | null = null;
  private deepSouthBrassCurtainReflMat: THREE.ShaderMaterial | null = null;
  private southStoneHaloRippleMat: THREE.ShaderMaterial | null = null;
  private deepSouthShimmerMat: THREE.ShaderMaterial | null = null;
  private nsAxisZenithMat: THREE.ShaderMaterial | null = null;
  private nsAxisZenithReflMat: THREE.ShaderMaterial | null = null;
  private ewPierLotusMat: THREE.ShaderMaterial | null = null;
  private ewPierLotusReflMat: THREE.ShaderMaterial | null = null;
  private ewApexGoldMat: THREE.ShaderMaterial | null = null;
  private ewApexGoldReflMat: THREE.ShaderMaterial | null = null;
  private ewSanctuaryMandalaMat: THREE.ShaderMaterial | null = null;
  private ewSanctuaryMandalaReflMat: THREE.ShaderMaterial | null = null;
  private ewCelestialRiverMat: THREE.ShaderMaterial | null = null;
  private ewCelestialRiverReflMat: THREE.ShaderMaterial | null = null;
  private ewSanctuaryRippleMat: THREE.ShaderMaterial | null = null;
  private farEWSilkCurtainMat: THREE.ShaderMaterial | null = null;
  private farEWSilkCurtainReflMat: THREE.ShaderMaterial | null = null;
  private farEWLotusGarlandMat: THREE.ShaderMaterial | null = null;
  private farEWLotusGarlandReflMat: THREE.ShaderMaterial | null = null;
  private cardinalZenithHaloMat: THREE.ShaderMaterial | null = null;
  private cardinalZenithHaloReflMat: THREE.ShaderMaterial | null = null;
  private ewBeaconRippleMat: THREE.ShaderMaterial | null = null;
  private ewSanctuaryShimmerMat: THREE.ShaderMaterial | null = null;
  private midHorizonEWBrassMat: THREE.ShaderMaterial | null = null;
  private midHorizonEWBrassReflMat: THREE.ShaderMaterial | null = null;
  private ewMoonBridgeLotusMat: THREE.ShaderMaterial | null = null;
  private ewMoonBridgeLotusReflMat: THREE.ShaderMaterial | null = null;
  private upperZenithAmberVeilMat: THREE.ShaderMaterial | null = null;
  private upperZenithAmberVeilReflMat: THREE.ShaderMaterial | null = null;
  private ewMoonBridgeRippleMat: THREE.ShaderMaterial | null = null;
  private diagQuadGoldMat: THREE.ShaderMaterial | null = null;
  private diagQuadGoldReflMat: THREE.ShaderMaterial | null = null;
  private diagQuadLotusMat: THREE.ShaderMaterial | null = null;
  private diagQuadLotusReflMat: THREE.ShaderMaterial | null = null;
  private outerHorizonSilkRingMat: THREE.ShaderMaterial | null = null;
  private outerHorizonSilkRingReflMat: THREE.ShaderMaterial | null = null;
  private diagStoneHaloRippleMat: THREE.ShaderMaterial | null = null;
  private diagQuadShimmerMat: THREE.ShaderMaterial | null = null;
  private highZenithBrassConstMat: THREE.ShaderMaterial | null = null;
  private highZenithBrassConstReflMat: THREE.ShaderMaterial | null = null;
  private diagGateLotusMat: THREE.ShaderMaterial | null = null;
  private diagGateLotusReflMat: THREE.ShaderMaterial | null = null;
  private midSkySpiralAmberMat: THREE.ShaderMaterial | null = null;
  private midSkySpiralAmberReflMat: THREE.ShaderMaterial | null = null;
  private diagToriiRippleMat: THREE.ShaderMaterial | null = null;
  private outerQuadShimmerVeilMat: THREE.ShaderMaterial | null = null;
  private lowerHorizonGoldHaloMat: THREE.ShaderMaterial | null = null;
  private lowerHorizonGoldHaloReflMat: THREE.ShaderMaterial | null = null;
  private eightDirLotusRingMat: THREE.ShaderMaterial | null = null;
  private eightDirLotusRingReflMat: THREE.ShaderMaterial | null = null;
  private milestoneOctagonCanopyMat: THREE.ShaderMaterial | null = null;
  private milestoneOctagonCanopyReflMat: THREE.ShaderMaterial | null = null;
  private octPagodaRippleMat: THREE.ShaderMaterial | null = null;
  private farOctSilkCurtainMat: THREE.ShaderMaterial | null = null;
  private farOctSilkCurtainReflMat: THREE.ShaderMaterial | null = null;
  private innerArchLotusMat: THREE.ShaderMaterial | null = null;
  private innerArchLotusReflMat: THREE.ShaderMaterial | null = null;
  private centralZenithCrownMat: THREE.ShaderMaterial | null = null;
  private centralZenithCrownReflMat: THREE.ShaderMaterial | null = null;
  private innerArchRippleMat: THREE.ShaderMaterial | null = null;
  private innerLagoonShimmerMat: THREE.ShaderMaterial | null = null;
  private midLowBrassVeilMat: THREE.ShaderMaterial | null = null;
  private midLowBrassVeilReflMat: THREE.ShaderMaterial | null = null;
  private ewCeremonialBargePair: Array<{ group: THREE.Group; baseX: number; baseZ: number; phase: number }> = [];
  private ewBargeRippleMat: THREE.ShaderMaterial | null = null;
  private deepZenithSilkConstMat: THREE.ShaderMaterial | null = null;
  private deepZenithSilkConstReflMat: THREE.ShaderMaterial | null = null;
  private outerMirrorBellBuoys: Array<{ group: THREE.Group; phase: number }> = [];
  private outerRingLotusConstMat: THREE.ShaderMaterial | null = null;
  private outerRingLotusConstReflMat: THREE.ShaderMaterial | null = null;
  private midHorizonAmberCascadeMat: THREE.ShaderMaterial | null = null;
  private midHorizonAmberCascadeReflMat: THREE.ShaderMaterial | null = null;
  private outerBuoyRippleMat: THREE.ShaderMaterial | null = null;
  private farHorizonShimmerMat: THREE.ShaderMaterial | null = null;
  private upperCelestialArchMat: THREE.ShaderMaterial | null = null;
  private upperCelestialArchReflMat: THREE.ShaderMaterial | null = null;
  private southCeremonialBargePair: Array<{ group: THREE.Group; baseX: number; baseZ: number; phase: number }> = [];
  private ceremonialBargePair: Array<{ group: THREE.Group; baseX: number; baseZ: number; phase: number }> = [];
  private crescentHoaDangMat: THREE.ShaderMaterial | null = null;
  private crescentHoaDangReflMat: THREE.ShaderMaterial | null = null;
  private zenithAmberMat: THREE.ShaderMaterial | null = null;
  private zenithAmberReflMat: THREE.ShaderMaterial | null = null;
  private grandLagoonBuoys: Array<{ group: THREE.Group; phase: number }> = [];
  private workshopRaft: THREE.Group | null = null;
  private teaHouseRaft: THREE.Group | null = null;
  private quietTeaRafts: Array<{ group: THREE.Group; phase: number }> = [];
  private lotusClusters: Array<{ group: THREE.Group; phase: number }> = [];
  private umbrellaRafts: Array<{ group: THREE.Group; phase: number }> = [];
  private mooredRaft: THREE.Group | null = null;
  private phoenixBoats: Array<{ group: THREE.Group; baseZ: number; phase: number; ampX: number }> = [];
  private crescentRefl: THREE.Mesh | null = null;
  private bellBuoys: Array<{ group: THREE.Group; phase: number }> = [];
  private lotusAltar: THREE.Group | null = null;
  private dragonBarge: THREE.Group | null = null;

  // Gentle gliding boats & pier lanterns
  private boatGroups: Array<{
    group: THREE.Group;
    oar: THREE.Object3D;
    baseX: number;
    baseZ: number;
    orbitRx: number;
    orbitRz: number;
    speed: number;
    phase: number;
  }> = [];
  private warmLights: THREE.PointLight[] = [];
  private warmLightBaseIntensities: number[] = [];
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private pbrSets: PbrTextureSet[] = [];
  private sharedShaderMats: THREE.ShaderMaterial[] = [];
  private sharedMatSet = new Set<THREE.Material>();
  private sharedMats: {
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
        sourceUrl: config?.audio?.sourceUrl ?? '/music/starry-night-horizon.mp3',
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

  private initSharedPbrMaterials(renderer: THREE.WebGLRenderer, texSize: number): void {
    this.pbrSets = [];
    this.sharedShaderMats = [];
    this.sharedMatSet.clear();

    const timberPbr = createTimberBeamPbrTextures({ size: texSize, seed: 301, renderer, repeatX: 2, repeatY: 2 });
    const roofPbr = createTerracottaRoofPbrTextures({ size: texSize, seed: 302, renderer, repeatX: 3, repeatY: 3 });
    const stonePbr = createStoneMasonryPbrTextures({ size: texSize, seed: 303, renderer, repeatX: 2, repeatY: 2 });
    const cliffPbr = createGraniteCliffPbrTextures({ size: texSize, seed: 304, renderer, repeatX: 2, repeatY: 2 });
    this.pbrSets.push(timberPbr, roofPbr, stonePbr, cliffPbr);

    const wetPierWood = new THREE.MeshStandardMaterial({
      color: '#9c6844',
      map: timberPbr.map,
      normalMap: timberPbr.normalMap,
      roughnessMap: timberPbr.roughnessMap,
      aoMap: timberPbr.aoMap,
      roughness: 0.72,
      metalness: 0.05,
      emissive: '#261104',
      emissiveIntensity: 0.36,
      envMapIntensity: 0.42
    });
    wetPierWood.customProgramCacheKey = () => 'lantern_wet_pier_v2';
    wetPierWood.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPierWorldPos;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvPierWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPierWorldPos;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          // Bevelled plank seam AO + wood-grain plank variation + deck prop & pillar contact AO
          float plankPhase = fract((vPierWorldPos.z - 14.57) / 0.46);
          float plankIdx = floor((vPierWorldPos.z - 14.57) / 0.46);
          float plankTone = 0.90 + 0.14 * sin(plankIdx * 2.37 + vPierWorldPos.x * 0.28);
          float seamAO = smoothstep(0.0, 0.11, plankPhase) * (1.0 - smoothstep(0.89, 1.0, plankPhase));
          float edgeAO = 1.0 - smoothstep(3.15, 4.25, abs(vPierWorldPos.x));
          float waterStepDamp = 1.0 - 0.24 * exp(-max(0.0, vPierWorldPos.z - 14.3) * 0.72);
          float censerAO = 1.0 - 0.56 * exp(-dot(vPierWorldPos.xz - vec2(0.0, 28.4), vPierWorldPos.xz - vec2(0.0, 28.4)) * 2.2);
          float tableAO = 1.0 - 0.46 * exp(-dot((vPierWorldPos.xz - vec2(-2.2, 25.8)) * vec2(0.95, 1.5), (vPierWorldPos.xz - vec2(-2.2, 25.8)) * vec2(0.95, 1.5)) * 1.8);
          float boardAO = 1.0 - 0.42 * exp(-dot(vPierWorldPos.xz - vec2(2.35, 25.4), vPierWorldPos.xz - vec2(2.35, 25.4)) * 2.1);
          float bowlL = 1.0 - 0.50 * exp(-dot(vPierWorldPos.xz - vec2(-2.25, 16.2), vPierWorldPos.xz - vec2(-2.25, 16.2)) * 2.6);
          float bowlR = 1.0 - 0.50 * exp(-dot(vPierWorldPos.xz - vec2(2.35, 16.1), vPierWorldPos.xz - vec2(2.35, 16.1)) * 2.6);
          float bowlM = 1.0 - 0.50 * exp(-dot(vPierWorldPos.xz - vec2(1.10, 17.65), vPierWorldPos.xz - vec2(1.10, 17.65)) * 2.6);
          float gwColL = 1.0 - 0.52 * exp(-dot(vPierWorldPos.xz - vec2(-4.05, 15.2), vPierWorldPos.xz - vec2(-4.05, 15.2)) * 2.4);
          float gwColR = 1.0 - 0.52 * exp(-dot(vPierWorldPos.xz - vec2(4.05, 15.2), vPierWorldPos.xz - vec2(4.05, 15.2)) * 2.4);
          float shColL = 1.0 - 0.48 * exp(-dot(vPierWorldPos.xz - vec2(-3.65, 27.6), vPierWorldPos.xz - vec2(-3.65, 27.6)) * 2.5);
          float shColR = 1.0 - 0.48 * exp(-dot(vPierWorldPos.xz - vec2(3.65, 27.6), vPierWorldPos.xz - vec2(3.65, 27.6)) * 2.5);
          float flLant =
            (1.0 - 0.46 * exp(-dot(vPierWorldPos.xz - vec2(-3.35, 16.5), vPierWorldPos.xz - vec2(-3.35, 16.5)) * 4.5)) *
            (1.0 - 0.46 * exp(-dot(vPierWorldPos.xz - vec2(3.35, 16.5), vPierWorldPos.xz - vec2(3.35, 16.5)) * 4.5)) *
            (1.0 - 0.46 * exp(-dot(vPierWorldPos.xz - vec2(-3.35, 19.6), vPierWorldPos.xz - vec2(-3.35, 19.6)) * 4.5)) *
            (1.0 - 0.46 * exp(-dot(vPierWorldPos.xz - vec2(3.35, 19.6), vPierWorldPos.xz - vec2(3.35, 19.6)) * 4.5));
          diffuseColor.rgb *= plankTone * (0.58 + 0.42 * seamAO) * (0.76 + 0.24 * edgeAO) * waterStepDamp *
            censerAO * tableAO * boardAO * bowlL * bowlR * bowlM * gwColL * gwColR * shColL * shColR * flLant;`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          // Wet-wood dampness patch roughness variation (eliminates flat mirror smear)
          float wetPatch = 0.5 + 0.5 * sin(vPierWorldPos.x * 1.15 + vPierWorldPos.z * 0.72) * cos(vPierWorldPos.x * 0.65 - vPierWorldPos.z * 1.35);
          float frontWet = exp(-max(0.0, vPierWorldPos.z - 14.3) * 0.35);
          roughnessFactor = clamp(roughnessFactor * mix(0.62, 1.16, wetPatch) * (1.0 - frontWet * 0.22), 0.40, 0.94);`
        );
    };

    const applyWetShoreline = (mat: THREE.MeshStandardMaterial, cacheKey: string): void => {
      mat.customProgramCacheKey = () => cacheKey;
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vShoreWorldPos;')
          .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvShoreWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vShoreWorldPos;')
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            float dampBand = (1.0 - smoothstep(-0.04, 0.54, vShoreWorldPos.y)) * smoothstep(-0.85, -0.02, vShoreWorldPos.y);
            diffuseColor.rgb *= (1.0 - dampBand * 0.44);`
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `#include <roughnessmap_fragment>
            float dampBandR = 1.0 - smoothstep(0.0, 0.50, vShoreWorldPos.y);
            roughnessFactor = clamp(mix(roughnessFactor, 0.34, dampBandR * 0.65), 0.30, 0.96);`
          );
      };
    };

    const carvedTimber = new THREE.MeshStandardMaterial({
      color: '#7c4b2c',
      map: timberPbr.map,
      normalMap: timberPbr.normalMap,
      roughnessMap: timberPbr.roughnessMap,
      roughness: 0.58,
      metalness: 0.06,
      emissive: '#1e0c03',
      emissiveIntensity: 0.36,
      envMapIntensity: 0.85
    });
    applyWetShoreline(carvedTimber, 'lantern_wet_shore_timber_v1');

    const soffitTimber = new THREE.MeshStandardMaterial({
      color: '#5a351e',
      map: timberPbr.map,
      roughness: 0.82,
      metalness: 0.03,
      emissive: '#381806',
      emissiveIntensity: 0.44,
      envMapIntensity: 0.32,
      side: THREE.DoubleSide
    });

    const applyRoofSpecularAA = (mat: THREE.MeshStandardMaterial, cacheKey: string): void => {
      mat.customProgramCacheKey = () => cacheKey;
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <lights_physical_fragment>',
          `// Toksvig / derivative specular anti-aliasing + roughness clamping along distant roof eaves
          vec3 dNdx = dFdx(normal);
          vec3 dNdy = dFdy(normal);
          float aaVar = max(dot(dNdx, dNdx), dot(dNdy, dNdy));
          float aaRough = min(2.6 * aaVar, 0.45);
          roughnessFactor = clamp(sqrt(roughnessFactor * roughnessFactor + aaRough), 0.60, 0.98);
          #include <lights_physical_fragment>`
        );
      };
    };

    const pagodaRoof = new THREE.MeshStandardMaterial({
      color: '#253042',
      map: roofPbr.map,
      normalMap: roofPbr.normalMap,
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughnessMap: roofPbr.roughnessMap,
      roughness: 0.78,
      metalness: 0.02,
      emissive: '#060c18',
      emissiveIntensity: 0.16,
      envMapIntensity: 0.24,
      side: THREE.DoubleSide
    });
    applyRoofSpecularAA(pagodaRoof, 'lantern_roof_aa_ds_v1');

    const pagodaRoofOuter = pagodaRoof.clone();
    pagodaRoofOuter.side = THREE.FrontSide;
    applyRoofSpecularAA(pagodaRoofOuter, 'lantern_roof_aa_fs_v1');

    const darkRidgeTile = new THREE.MeshStandardMaterial({
      color: '#1b2230',
      roughness: 0.88,
      metalness: 0.04,
      emissive: '#080e1a',
      emissiveIntensity: 0.16,
      envMapIntensity: 0.18
    });

    const stoneMasonry = new THREE.MeshStandardMaterial({
      color: '#646c7d',
      map: stonePbr.map,
      normalMap: stonePbr.normalMap,
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.76,
      metalness: 0.05,
      emissive: '#0c1220',
      emissiveIntensity: 0.32,
      envMapIntensity: 0.75
    });
    applyWetShoreline(stoneMasonry, 'lantern_wet_shore_stone_v1');

    const mossyRock = new THREE.MeshStandardMaterial({
      color: '#465448',
      map: cliffPbr.map,
      normalMap: cliffPbr.normalMap,
      roughnessMap: cliffPbr.roughnessMap,
      roughness: 0.84,
      metalness: 0.04,
      emissive: '#09120e',
      emissiveIntensity: 0.26,
      envMapIntensity: 0.65
    });
    applyWetShoreline(mossyRock, 'lantern_wet_shore_rock_v1');

    const burnishedBrass = new THREE.MeshStandardMaterial({
      color: '#d99c3c',
      roughness: 0.26,
      metalness: 0.84,
      emissive: '#3d1c04',
      emissiveIntensity: 0.36,
      envMapIntensity: 1.35
    });

    const shoreSilhouette = new THREE.MeshStandardMaterial({
      color: '#182034',
      roughness: 0.92,
      metalness: 0.04,
      emissive: '#060a14',
      emissiveIntensity: 0.32
    });

    const foliageNight = new THREE.MeshStandardMaterial({
      color: '#0c1718',
      roughness: 0.94,
      metalness: 0.01,
      emissive: '#040a0a',
      emissiveIntensity: 0.08
    });

    const silkAmber = createSilkLanternGlowMaterial({ hue: 'amber', ribCount: 10 });
    const silkCrimson = createSilkLanternGlowMaterial({ hue: 'crimson', ribCount: 10 });
    const silkIvory = createSilkLanternGlowMaterial({ hue: 'ivory', ribCount: 9 });
    const silkGold = createSilkLanternGlowMaterial({ hue: 'gold', ribCount: 8 });
    const halo = createSoftLanternHaloMaterial({ color: '#ff8a2b', intensity: 0.22 });
    const recessedWindow = createRecessedLatticeWindowMaterial({ warmth: 1.0 });
    const sanctuaryWindow = createRecessedLatticeWindowMaterial({ warmth: 1.95 });
    const waterReflColumn = createWaterColumnReflectionMaterial({ color: '#ff8822', opacity: 0.38 });
    const parasol = createOiledPaperParasolMaterial();
    const horizonMountain = createHorizonMountainMaterial();

    this.sharedShaderMats.push(
      silkAmber,
      silkCrimson,
      silkIvory,
      silkGold,
      halo,
      recessedWindow,
      sanctuaryWindow,
      waterReflColumn,
      parasol,
      horizonMountain
    );

    this.sharedMats = {
      wetPierWood,
      carvedTimber,
      soffitTimber,
      pagodaRoof,
      pagodaRoofOuter,
      darkRidgeTile,
      stoneMasonry,
      mossyRock,
      burnishedBrass,
      shoreSilhouette,
      foliageNight,
      silkAmber,
      silkCrimson,
      silkIvory,
      silkGold,
      halo,
      recessedWindow,
      sanctuaryWindow,
      waterReflColumn,
      parasol,
      horizonMountain
    };

    for (const m of Object.values(this.sharedMats)) {
      this.sharedMatSet.add(m);
    }
  }

  private buildNightSkyPmremEnvironment(renderer: THREE.WebGLRenderer): void {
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

  private createSilkLanternUnit(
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

  private createRecessedLatticeWindowGroup(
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

  private addGatewayRoofWithTimberSoffit(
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
  ): void {
    const mats = this.sharedMats!;
    // Outer tiled roof shell (FrontSide only so grazing underside views never suffer barrel-tile moiré)
    const outerGeo = createHueImperialHipRoofGeometry(baseW, baseD, topW, topD, roofH, flare, 8, 6, true);
    const outerRoof = new THREE.Mesh(outerGeo, mats.pagodaRoofOuter);
    outerRoof.position.set(0, yBase, zPos);
    parent.add(outerRoof);

    // Solid dark-timber soffit boards tucked cleanly beneath the outer roof catching warm amber bounce light
    const soffitGeo = createHueImperialHipRoofGeometry(
      baseW - 0.14,
      baseD - 0.14,
      topW - 0.12,
      topD - 0.12,
      roofH - 0.06,
      flare * 0.94,
      8,
      5,
      false
    );
    const soffit = new THREE.Mesh(soffitGeo, mats.soffitTimber);
    soffit.position.set(0, yBase - 0.055, zPos);
    parent.add(soffit);

    // Solid 3D carved timber rafters sloping cleanly from upper lintel to front & back eaves
    const halfSpanZ = baseD * 0.45;
    const rafterLen = Math.hypot(halfSpanZ, roofH * 0.65);
    const rafterAngle = Math.atan2(roofH * 0.55, halfSpanZ);
    const rafterGeo = new THREE.BoxGeometry(0.085, 0.11, rafterLen);
    for (let i = 0; i < rafterCount; i++) {
      const rx = -baseW * 0.42 + (i / (rafterCount - 1)) * (baseW * 0.84);
      for (const side of [-1, 1]) {
        const rafter = new THREE.Mesh(rafterGeo, mats.carvedTimber);
        rafter.position.set(rx, yBase + 0.10, zPos + side * (halfSpanZ * 0.48));
        rafter.rotation.x = side * rafterAngle;
        parent.add(rafter);
      }
    }

    // Front & back solid dark-timber eaves fascia beams framing the overhang
    const fasciaGeo = new THREE.BoxGeometry(baseW - 0.48, 0.10, 0.10);
    for (const side of [-1, 1]) {
      const fascia = new THREE.Mesh(fasciaGeo, mats.carvedTimber);
      fascia.position.set(0, yBase + 0.02, zPos + side * (baseD * 0.475));
      parent.add(fascia);
    }

    // Matte dark-ceramic ridge beam (eliminates bright specular orange ridge glare)
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(topW + 0.14, 0.16, 0.24), mats.darkRidgeTile);
    ridge.position.set(0, yBase + roofH, zPos);
    parent.add(ridge);
  }

  private addMossyRockFoundation(parent: THREE.Group, x: number, z: number, radius: number, count = 6, seed = 42): void {
    if (!this.sharedMats) return;
    const rng = mulberry32(seed);
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + rng() * 0.4;
      const dist = radius * (0.72 + rng() * 0.36);
      const rx = 0.55 + rng() * 0.75;
      const ry = 0.34 + rng() * 0.42;
      const rz = 0.55 + rng() * 0.75;
      const rockGeo = createSculptedRockGeometry(Math.floor(rng() * 9999), rx, ry, rz, 1);
      const rock = new THREE.Mesh(rockGeo, this.sharedMats.mossyRock);
      rock.position.set(x + Math.cos(ang) * dist, ry * 0.12 - 0.08, z + Math.sin(ang) * dist);
      rock.rotation.y = rng() * Math.PI * 2;
      parent.add(rock);
    }
  }

  private upgradeLegacyMaterials(): void {
    if (!this.sharedMats) return;
    const mats = this.sharedMats;
    const toDispose = new Set<THREE.Material>();

    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || (obj as THREE.InstancedMesh).isInstancedMesh) return;
      if (
        mesh.name === 'LanternInkSkyDome' ||
        mesh.name === 'LanternMirrorWater' ||
        mesh.name === 'FestivalHorizonMountainEnclosure' ||
        mesh.name === 'SubmergedCrescentReflection'
      ) {
        return;
      }
      const m = mesh.material;
      if (!m || Array.isArray(m) || this.sharedMatSet.has(m)) return;
      if ((m as THREE.ShaderMaterial).isShaderMaterial) return;

      if ((m as THREE.MeshBasicMaterial).isMeshBasicMaterial) {
        const bm = m as THREE.MeshBasicMaterial;
        if (bm.transparent && bm.blending === THREE.AdditiveBlending) {
          mesh.material = mats.waterReflColumn;
          toDispose.add(bm);
        } else {
          // Warm glowing lantern / ornament / flame
          const r = bm.color.r;
          const g = bm.color.g;
          if (r > 0.4 && g > 0.15) {
            const hash = Math.abs(Math.round((mesh.position.x * 3.1 + mesh.position.z * 5.7) * 10)) % 3;
            mesh.material = hash === 0 ? mats.silkAmber : hash === 1 ? mats.silkGold : mats.silkCrimson;
            toDispose.add(bm);
          }
        }
        return;
      }

      if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const sm = m as THREE.MeshStandardMaterial;
        const lum = sm.color.r * 0.2126 + sm.color.g * 0.7152 + sm.color.b * 0.0722;
        if (sm.metalness > 0.45) {
          mesh.material = mats.burnishedBrass;
          toDispose.add(sm);
        } else if (lum < 0.05) {
          const isConeRoof = mesh.geometry instanceof THREE.ConeGeometry;
          const isStone = sm.color.b >= sm.color.r * 0.9 && sm.roughness >= 0.9;
          mesh.material = isConeRoof ? mats.pagodaRoof : isStone ? mats.stoneMasonry : mats.carvedTimber;
          toDispose.add(sm);
        }
      }
    });

    for (const oldMat of toDispose) {
      oldMat.dispose();
    }
  }

  private buildInkSkyDome(): void {
    const skyGeo = new THREE.SphereGeometry(420, 48, 32);
    this.skyMaterial = createLanternInkSkyMaterial();
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    skyMesh.name = 'LanternInkSkyDome';
    skyMesh.frustumCulled = false;
    this.scene.add(skyMesh);
  }

  private buildMirrorWaterPlane(): void {
    const waterGeo = new THREE.PlaneGeometry(780, 780, 1, 1);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMaterial = createLanternMirrorWaterMaterial();
    const waterMesh = new THREE.Mesh(waterGeo, this.waterMaterial);
    waterMesh.name = 'LanternMirrorWater';
    waterMesh.position.y = 0.0;
    waterMesh.renderOrder = 2;
    waterMesh.frustumCulled = false;
    this.scene.add(waterMesh);
  }

  /**
   * Wave 11: 16 Undulating Vertical Golden Shimmer Columns across the black mirror water,
   * echoing the broken liquid-gold reflection streaks of dense night lantern releases.
   */
  private buildWaterShimmerColumns(): void {
    const count = 16;
    const rng = mulberry32(11112026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1; // -1 .. +1 across horizon fan
      colSpecArr[i * 4 + 0] = t * 56 + (rng() - 0.5) * 4.0;
      colSpecArr[i * 4 + 1] = 28 + rng() * 34; // reflection streak length
      colSpecArr[i * 4 + 2] = -36 - Math.abs(t) * 14 + (rng() - 0.5) * 6.0;
      colSpecArr[i * 4 + 3] = rng() * Math.PI * 2;

      colWidthArr[i * 2 + 0] = 3.2 + rng() * 4.5;
      colWidthArr[i * 2 + 1] = 0.65 + rng() * 0.45;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    quad.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.shimmerColumnMaterial = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(quad, this.shimmerColumnMaterial, count);
    inst.name = 'WaterLanternShimmerColumns';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
  }

  /**
   * Wave 31: 16 Foreground-to-Midground Undulating Golden Shimmer Ribbons (z = -6..-26)
   * Bringing delicate liquid-gold wave reflections right up toward the Release Pier.
   */
  private buildForegroundShimmerRibbons(): void {
    const count = 16;
    const rng = mulberry32(31312026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      colSpecArr[i * 4 + 0] = t * 34 + (rng() - 0.5) * 3.0;
      colSpecArr[i * 4 + 1] = 14 + rng() * 16;
      colSpecArr[i * 4 + 2] = -14 - rng() * 12;
      colSpecArr[i * 4 + 3] = rng() * Math.PI * 2;

      colWidthArr[i * 2 + 0] = 2.0 + rng() * 2.6;
      colWidthArr[i * 2 + 1] = 0.55 + rng() * 0.35;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    quad.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.fgShimmerMat = createShimmerColumnMaterial();
    const fgInst = new THREE.InstancedMesh(quad, this.fgShimmerMat, count);
    fgInst.name = 'ForegroundShimmerRibbons';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) fgInst.setMatrixAt(i, identity);
    fgInst.instanceMatrix.needsUpdate = true;
    fgInst.frustumCulled = false;
    fgInst.renderOrder = 2;
    this.scene.add(fgInst);
  }

  private buildSkyLanternsAndReflections(): void {
    const count = 420;
    const rng = mulberry32(20261129);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Choreography: 76% flow along an ascending diagonal / S-curve river streaming
      // upward from the lantern harbor toward the glowing Moon; 24% provide gentle 360° wings.
      let x: number;
      let z: number;
      let startY: number;
      let travelH: number;

      if (i < 320) {
        const u = i / 320;
        const riverCurveX = Math.sin(u * Math.PI * 1.9 - 0.55) * 28.0 + (u - 0.35) * 18.0;
        const spreadX = (rng() - 0.5) * (16.0 + u * 26.0);
        x = riverCurveX + spreadX;
        z = -18.0 - u * 108.0 + (rng() - 0.5) * 26.0;
        startY = 2.0 + u * 54.0 + rng() * 34.0;
        travelH = 68.0 + rng() * 28.0;
      } else {
        // Gentle 360-degree East / West / South horizon sky closure outside spawn camera cone
        let attempts = 0;
        do {
          const ang = rng() * Math.PI * 2;
          const rad = 28 + Math.pow(rng(), 0.72) * 125;
          x = Math.cos(ang) * rad;
          z = Math.sin(ang) * rad;
          attempts++;
        } while (Math.abs(x) < 12.0 && z > 6.0 && z < 36.0 && attempts < 8);
        startY = 4.0 + rng() * 78.0;
        travelH = 72.0 + rng() * 26.0;
      }

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = startY;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = travelH;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;       // phase
      paramsArr[i * 4 + 1] = 0.50 + rng() * 0.85;       // rise speed (m/s)
      paramsArr[i * 4 + 2] = 0.75 + rng() * 1.85;       // horizontal breeze sway
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.64;       // natural refined lantern scale

      tintArr[i] = rng();
    }

    const createInstancedLayer = (isReflection: boolean): THREE.InstancedMesh => {
      const geo = baseGeo.clone();
      geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));

      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.skyLanternReflMaterial = mat;
      } else {
        this.skyLanternMaterial = mat;
      }

      const inst = new THREE.InstancedMesh(geo, mat, count);
      inst.name = isReflection ? 'SkyLanternReflections' : 'RisingSkyLanterns';
      const identity = new THREE.Matrix4();
      for (let i = 0; i < count; i++) {
        inst.setMatrixAt(i, identity);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    const skyLayer = createInstancedLayer(false);
    const reflLayer = createInstancedLayer(true);
    baseGeo.dispose();

    this.scene.add(reflLayer);
    this.scene.add(skyLayer);
  }

  private buildHeroBrassLanternsAndReflections(): void {
    const count = 80;
    const rng = mulberry32(29002026);
    const baseGeo = createBrassLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Cluster hero brass lanterns along graceful S-curve ascent while keeping center spawn clear
      if (i < 60) {
        const u = i / 60;
        const sCurve = Math.sin(u * Math.PI * 1.8 - 0.45) * 20.0 + (rng() - 0.5) * 14.0;
        basePosArr[i * 4 + 0] = sCurve;
        basePosArr[i * 4 + 1] = 3.0 + u * 26.0 + rng() * 18.0;
        basePosArr[i * 4 + 2] = -14.0 - u * 68.0 + (rng() - 0.5) * 16.0;
      } else {
        const side = i % 2 === 0 ? -1 : 1;
        const ang = (rng() - 0.5) * Math.PI * 0.85;
        const rad = 24 + rng() * 44;
        basePosArr[i * 4 + 0] = side * (16 + Math.abs(Math.sin(ang)) * rad * 0.65);
        basePosArr[i * 4 + 1] = 4.0 + rng() * 38.0;
        basePosArr[i * 4 + 2] = -Math.cos(ang) * rad + 8.0;
      }
      basePosArr[i * 4 + 3] = 52 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.40 + rng() * 0.52; // majestic slower rise
      paramsArr[i * 4 + 2] = 0.65 + rng() * 1.4;
      paramsArr[i * 4 + 3] = 0.84 + rng() * 0.56; // refined silhouette without giant blobs

      tintArr[i] = rng();
    }

    const createLayer = (isReflection: boolean): THREE.InstancedMesh => {
      const geo = baseGeo.clone();
      geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));

      const mat = createBrassLanternMaterial(isReflection);
      if (isReflection) {
        this.brassLanternReflMaterial = mat;
      } else {
        this.brassLanternMaterial = mat;
      }

      const inst = new THREE.InstancedMesh(geo, mat, count);
      inst.name = isReflection ? 'HeroBrassLanternReflections' : 'HeroBrassSkyLanterns';
      const identity = new THREE.Matrix4();
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    const skyLayer = createLayer(false);
    const reflLayer = createLayer(true);
    baseGeo.dispose();

    this.scene.add(reflLayer);
    this.scene.add(skyLayer);

    // Wave 6: Soft volumetric golden-amber halos & vertical water shimmer columns around hero brass lanterns
    const makeAuraLayer = (isReflection: boolean): THREE.InstancedMesh => {
      const quad = new THREE.PlaneGeometry(1, 1);
      quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createLanternAuraMaterial(isReflection);
      if (isReflection) {
        this.lanternAuraReflMaterial = mat;
      } else {
        this.lanternAuraMaterial = mat;
      }
      const inst = new THREE.InstancedMesh(quad, mat, count);
      inst.name = isReflection ? 'SkyLanternAuraReflections' : 'SkyLanternAuras';
      const identity = new THREE.Matrix4();
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeAuraLayer(true));
    this.scene.add(makeAuraLayer(false));
  }

  /**
   * Wave 19: 30 Intimate Foreground-Midground Miniature Brass Palace Lanterns + 30 Reflections
   * Gliding closer overhead around the Release Pier & Moon Bridge (rad = 8..34m).
   */
  private buildMiniBrassSkyLanterns(): void {
    const count = 30;
    const rng = mulberry32(19192026);
    const baseGeo = createBrassLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (rng() - 0.5) * Math.PI * 1.5;
      const rad = 8 + rng() * 26;
      basePosArr[i * 4 + 0] = Math.sin(ang) * rad;
      basePosArr[i * 4 + 1] = rng() * 38;
      basePosArr[i * 4 + 2] = -Math.cos(ang) * rad + 12;
      basePosArr[i * 4 + 3] = 44 + rng() * 18;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.38 + rng() * 0.42;
      paramsArr[i * 4 + 2] = 0.55 + rng() * 1.1;
      paramsArr[i * 4 + 3] = 0.62 + rng() * 0.32;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeMini = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createBrassLanternMaterial(isReflection);
      if (isReflection) {
        this.miniBrassReflMat = mat;
      } else {
        this.miniBrassMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MiniBrassLanternRefls' : 'MiniBrassSkyLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeMini(true));
    this.scene.add(makeMini(false));
    baseGeo.dispose();
  }

  /**
   * Wave 22: 40 Faceted Diamond-Silhouette Sky Lanterns ("Đèn Lồng Kim Cương") + 40 Reflections.
   */
  private buildDiamondSkyLanterns(): void {
    const count = 40;
    const rng = mulberry32(22222026);
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.18, -0.52),
      new THREE.Vector2(0.46, 0.0),
      new THREE.Vector2(0.22, 0.48),
      new THREE.Vector2(0.01, 0.56)
    ];
    const baseGeo = new THREE.LatheGeometry(pts, 8);
    baseGeo.computeVertexNormals();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (rng() - 0.5) * Math.PI * 1.45;
      const rad = 14 + rng() * 68;
      basePosArr[i * 4 + 0] = Math.sin(ang) * rad;
      basePosArr[i * 4 + 1] = rng() * 62;
      basePosArr[i * 4 + 2] = -Math.cos(ang) * rad + 6;
      basePosArr[i * 4 + 3] = 64 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.48 + rng() * 0.58;
      paramsArr[i * 4 + 2] = 0.7 + rng() * 1.4;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.52;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeDiamond = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.diamondLanternReflMat = mat;
      } else {
        this.diamondLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'DiamondSkyLanternRefls' : 'DiamondSkyLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeDiamond(true));
    this.scene.add(makeDiamond(false));
    baseGeo.dispose();
  }

  /**
   * Wave 24: 50 Low-to-Mid Altitude Brass-Gold Festival Release Lanterns + 50 Crisp Water Reflections
   * Enriching the forward golden reflection corridor (z = -18 .. -48, x = -36 .. +36).
   */
  private buildFestivalLaunchBrassLanterns(): void {
    const count = 50;
    const rng = mulberry32(24242026);
    const baseGeo = createBrassLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      basePosArr[i * 4 + 0] = (rng() - 0.5) * 72.0;
      basePosArr[i * 4 + 1] = rng() * 44.0;
      basePosArr[i * 4 + 2] = -18.0 - rng() * 30.0;
      basePosArr[i * 4 + 3] = 48.0 + rng() * 20.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.65 + rng() * 1.25;
      paramsArr[i * 4 + 3] = 0.85 + rng() * 0.55;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeLaunch = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createBrassLanternMaterial(isReflection);
      if (isReflection) {
        this.launchBrassReflMat = mat;
      } else {
        this.launchBrassMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FestivalLaunchBrassRefls' : 'FestivalLaunchBrassLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeLaunch(true));
    this.scene.add(makeLaunch(false));
    baseGeo.dispose();
  }

  /**
   * Wave 26: 60 Deep Copper-Amber Mid-Sky Lanterns + 60 Rippled Water Reflections
   * Spanning a wide panoramic arc (r = 32..92m) for rich fire-warm tonal depth.
   */
  private buildCopperSkyLanterns(): void {
    const count = 60;
    const rng = mulberry32(26262026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (rng() - 0.5) * Math.PI * 1.6;
      const rad = 32 + rng() * 60;
      basePosArr[i * 4 + 0] = Math.sin(ang) * rad;
      basePosArr[i * 4 + 1] = rng() * 72;
      basePosArr[i * 4 + 2] = -Math.cos(ang) * rad + 4;
      basePosArr[i * 4 + 3] = 74 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.50 + rng() * 0.62;
      paramsArr[i * 4 + 2] = 0.8 + rng() * 1.6;
      paramsArr[i * 4 + 3] = 0.8 + rng() * 0.55;
      tintArr[i] = rng() * 0.35; // deep fiery copper-amber
    }

    const identity = new THREE.Matrix4();
    const makeCopper = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.copperLanternReflMat = mat;
      } else {
        this.copperLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'CopperSkyLanternRefls' : 'CopperSkyLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeCopper(true));
    this.scene.add(makeCopper(false));
    baseGeo.dispose();
  }

  /**
   * Wave 28: 48 Rear-Panorama Rising Sky Lanterns + 48 Reflections behind the Release Pier
   * (z = 22..98, x = -75..+75) completing the full 360-degree nocturnal lantern sky.
   */
  private buildRearSkyLanterns(): void {
    const count = 48;
    const rng = mulberry32(28282026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      basePosArr[i * 4 + 0] = (rng() - 0.5) * 145.0;
      basePosArr[i * 4 + 1] = rng() * 68.0;
      basePosArr[i * 4 + 2] = 24.0 + rng() * 72.0;
      basePosArr[i * 4 + 3] = 70.0 + rng() * 24.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.48 + rng() * 0.56;
      paramsArr[i * 4 + 2] = 0.75 + rng() * 1.4;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.52;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeRearSky = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.rearSkyLanternReflMat = mat;
      } else {
        this.rearSkyLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'RearSkyLanternRefls' : 'RearSkyLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeRearSky(true));
    this.scene.add(makeRearSky(false));
    baseGeo.dispose();
  }

  /**
   * Wave 29: 24 Soft Volumetric Mid-Sky Lantern Halos + 24 Vertical Water Shimmer Columns
   * Deepening the atmospheric golden aura in the forward festival corridor (z = -18..-52).
   */
  private buildMidSkyLanternAuras(): void {
    const count = 24;
    const rng = mulberry32(29292026);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      basePosArr[i * 4 + 0] = (rng() - 0.5) * 68.0;
      basePosArr[i * 4 + 1] = rng() * 48.0;
      basePosArr[i * 4 + 2] = -18.0 - rng() * 34.0;
      basePosArr[i * 4 + 3] = 52.0 + rng() * 20.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.45 + rng() * 0.45;
      paramsArr[i * 4 + 2] = 0.65 + rng() * 1.1;
      paramsArr[i * 4 + 3] = 1.05 + rng() * 0.55;
    }

    const identity = new THREE.Matrix4();
    const makeMidAura = (isReflection: boolean): THREE.InstancedMesh => {
      const quad = new THREE.PlaneGeometry(1, 1);
      quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createLanternAuraMaterial(isReflection);
      if (isReflection) {
        this.midAuraReflMat = mat;
      } else {
        this.midAuraMat = mat;
      }
      const inst = new THREE.InstancedMesh(quad, mat, count);
      inst.name = isReflection ? 'MidSkyLanternAuraRefls' : 'MidSkyLanternAuras';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeMidAura(true));
    this.scene.add(makeMidAura(false));
  }

  /**
   * Wave 30: 80 High-Density Lower-Horizon Golden Sky Lanterns + 80 Blazing Mirror Reflections
   * Spanning z = -48 .. -70, y = 3 .. 26m to echo the iconic dense golden band of the reference photo.
   */
  private buildHorizonCrownLanterns(): void {
    const count = 80;
    const rng = mulberry32(30302026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (rng() - 0.5) * 2;
      basePosArr[i * 4 + 0] = t * 76.0;
      basePosArr[i * 4 + 1] = rng() * 24.0;
      basePosArr[i * 4 + 2] = -48.0 - rng() * 22.0 - Math.abs(t) * 10.0;
      basePosArr[i * 4 + 3] = 28.0 + rng() * 14.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.36 + rng() * 0.42;
      paramsArr[i * 4 + 2] = 0.55 + rng() * 1.1;
      paramsArr[i * 4 + 3] = 0.72 + rng() * 0.52;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeCrown = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.horizonCrownReflMat = mat;
      } else {
        this.horizonCrownMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'HorizonCrownRefls' : 'HorizonCrownLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeCrown(true));
    this.scene.add(makeCrown(false));
    baseGeo.dispose();
  }

  /**
   * Wave 33: 60 Mid-High Altitude Golden Silk Lanterns + 60 Reflections bridging y = 22..98m
   * seamlessly between the lower horizon crown and the zenith bokeh river.
   */
  private buildMidHighSilkLanterns(): void {
    const count = 60;
    const rng = mulberry32(33332026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (rng() - 0.5) * Math.PI * 1.55;
      const rad = 24 + rng() * 88;
      basePosArr[i * 4 + 0] = Math.sin(ang) * rad;
      basePosArr[i * 4 + 1] = 20 + rng() * 76;
      basePosArr[i * 4 + 2] = -Math.cos(ang) * rad + 2;
      basePosArr[i * 4 + 3] = 82 + rng() * 22;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.52 + rng() * 0.62;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.5;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.52;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeMH = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.midHighSilkReflMat = mat;
      } else {
        this.midHighSilkMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidHighSilkLanternRefls' : 'MidHighSilkLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeMH(true));
    this.scene.add(makeMH(false));
    baseGeo.dispose();
  }

  /**
   * Wave 10: 40 tall cylindrical Wish-Ribbon Sky Lanterns + 40 mirrored rippled water reflections.
   */
  private buildWishRibbonLanterns(): void {
    const count = 40;
    const rng = mulberry32(10102026);
    const baseGeo = createWishRibbonLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (rng() - 0.5) * Math.PI * 1.4;
      const rad = 12 + rng() * 58;
      basePosArr[i * 4 + 0] = Math.sin(ang) * rad;
      basePosArr[i * 4 + 1] = rng() * 54;
      basePosArr[i * 4 + 2] = -Math.cos(ang) * rad + 8;
      basePosArr[i * 4 + 3] = 58 + rng() * 26;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.45 + rng() * 0.55;
      paramsArr[i * 4 + 2] = 0.75 + rng() * 1.45;
      paramsArr[i * 4 + 3] = 0.9 + rng() * 0.55;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeLayer = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createWishRibbonLanternMaterial(isReflection);
      if (isReflection) {
        this.wishRibbonReflMaterial = mat;
      } else {
        this.wishRibbonMaterial = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'WishRibbonLanternReflections' : 'WishRibbonSkyLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeLayer(true));
    this.scene.add(makeLayer(false));
    baseGeo.dispose();
  }

  /**
   * Wave 32: 40 Outer-Flank Rising Wish-Ribbon Sky Lanterns + 40 Reflections framing the
   * far left & right nocturnal horizon arcs (|x| = 32..84, z = -10..-60).
   */
  private buildOuterWishLanterns(): void {
    const count = 40;
    const rng = mulberry32(32322026);
    const baseGeo = createWishRibbonLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const side = i < 20 ? -1 : 1;
      basePosArr[i * 4 + 0] = side * (32 + rng() * 52);
      basePosArr[i * 4 + 1] = rng() * 60;
      basePosArr[i * 4 + 2] = -10 - rng() * 50;
      basePosArr[i * 4 + 3] = 62 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.52;
      paramsArr[i * 4 + 2] = 0.7 + rng() * 1.3;
      paramsArr[i * 4 + 3] = 0.88 + rng() * 0.52;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeOuterWish = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createWishRibbonLanternMaterial(isReflection);
      if (isReflection) {
        this.outerWishReflMat = mat;
      } else {
        this.outerWishMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'OuterWishLanternRefls' : 'OuterWishLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeOuterWish(true));
    this.scene.add(makeOuterWish(false));
    baseGeo.dispose();
  }

  /**
   * Wave 12: 3 Rising Thermal Sky-Lantern Release Spirals (60 lanterns + 60 mirrored reflections)
   * Ascending in cohesive golden ribbons from 3 focal launch zones along the distant dark water.
   */
  private buildLanternReleaseSpirals(): void {
    const count = 60;
    const rng = mulberry32(12122026);
    const baseGeo = createSkyLanternGeometry();

    const centers: Array<[number, number]> = [
      [-22, -52],
      [0, -56],
      [24, -50]
    ];

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const [cx, cz] = centers[i % centers.length];
      const idxInSpiral = Math.floor(i / centers.length);
      const ang = idxInSpiral * 0.65 + (rng() - 0.5) * 0.35;
      const rad = 1.8 + (idxInSpiral % 5) * 1.15 + rng() * 1.2;

      basePosArr[i * 4 + 0] = cx + Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = (idxInSpiral / 20) * 64.0 + rng() * 3.0;
      basePosArr[i * 4 + 2] = cz + Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 68 + rng() * 18;

      paramsArr[i * 4 + 0] = ang;
      paramsArr[i * 4 + 1] = 0.72 + rng() * 0.45;
      paramsArr[i * 4 + 2] = 1.2 + rng() * 1.1;
      paramsArr[i * 4 + 3] = 0.85 + rng() * 0.55;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeSpiral = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.spiralLanternReflMaterial = mat;
      } else {
        this.spiralLanternMaterial = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'LanternReleaseSpiralRefls' : 'LanternReleaseSpirals';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeSpiral(true));
    this.scene.add(makeSpiral(false));
    baseGeo.dispose();
  }

  /**
   * Wave 8: High-Altitude Distant Sky Lantern Bokeh River (320 points + 320 mirrored deep-water reflections)
   * Extending the rising lantern festival up into the ink-black zenith (y = 28..158m).
   */
  private buildDeepSkyLanternRiver(): void {
    const count = 320;
    const rng = mulberry32(88002026);
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const speed = new Float32Array(count);
    const size = new Float32Array(count);
    const travelH = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = i < 200 ? (rng() - 0.5) * Math.PI * 1.25 : rng() * Math.PI * 2;
      const rad = 45 + rng() * 165;
      pos[i * 3 + 0] = Math.sin(ang) * rad;
      pos[i * 3 + 1] = rng() * 120;
      pos[i * 3 + 2] = -Math.cos(ang) * rad;
      phase[i] = rng() * Math.PI * 2;
      speed[i] = 0.55 + rng() * 0.85;
      size[i] = 2.0 + rng() * 2.8;
      travelH[i] = 95 + rng() * 35;
    }

    const makePoints = (isReflection: boolean): THREE.Points => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
      geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
      geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
      geo.setAttribute('aTravelH', new THREE.BufferAttribute(travelH, 1));

      const mat = createDeepSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.deepSkyLanternReflMaterial = mat;
      } else {
        this.deepSkyLanternMaterial = mat;
      }
      const pts = new THREE.Points(geo, mat);
      pts.name = isReflection ? 'DeepSkyLanternReflSpecs' : 'DeepSkyLanternSpecs';
      pts.frustumCulled = false;
      pts.renderOrder = isReflection ? 1 : 3;
      return pts;
    };

    this.scene.add(makePoints(true));
    this.scene.add(makePoints(false));
  }

  /**
   * Wave 15: 180 Ultra-High Zenith Sky Lantern Pinpricks (y = 85..210m) vanishing gently
   * into the infinite pitch-black ink sky.
   */
  private buildZenithLanternDust(): void {
    const count = 180;
    const rng = mulberry32(15152026);
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const speed = new Float32Array(count);
    const size = new Float32Array(count);
    const travelH = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 35 + rng() * 190;
      pos[i * 3 + 0] = Math.cos(ang) * rad;
      pos[i * 3 + 1] = 60 + rng() * 110;
      pos[i * 3 + 2] = Math.sin(ang) * rad - 25;
      phase[i] = rng() * Math.PI * 2;
      speed[i] = 0.45 + rng() * 0.65;
      size[i] = 1.1 + rng() * 1.4;
      travelH[i] = 120 + rng() * 45;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aTravelH', new THREE.BufferAttribute(travelH, 1));

    this.zenithDustMaterial = createDeepSkyLanternMaterial(false);
    const dust = new THREE.Points(geo, this.zenithDustMaterial);
    dust.name = 'ZenithLanternDust';
    dust.frustumCulled = false;
    dust.renderOrder = 3;
    this.scene.add(dust);
  }

  /**
   * Distant Festival Release Horizon Line (inspired directly by the reference photo):
   * - Dark low silhouette crowd standing along the far water edge (z ~ -74)
   * - 120 glowing low-altitude newly-lit lanterns hovering right above the silhouettes
   * - 120 mirrored vertical glow reflections shimmering in the pitch-black water below
   */
  private buildFestivalHorizonShore(): void {
    const rng = mulberry32(773311);
    const mats = this.sharedMats!;
    const shoreGroup = new THREE.Group();
    shoreGroup.name = 'FestivalHorizonShore';

    // 1. 360-degree 3-ring layered rugged FBM mountain ridges & limestone karsts veiled in valley mist
    const mountainPositions: number[] = [];
    const mountainUvs: number[] = [];
    const mountainIndices: number[] = [];
    let vOffset = 0;

    const mountainFbm1D = (theta: number, seedOff: number): number => {
      let val = 0;
      let amp = 0.52;
      let freq = 4.0;
      for (let oct = 0; oct < 5; oct++) {
        const s1 = Math.sin(theta * freq + seedOff * (oct + 1.3));
        const c1 = Math.cos(theta * (freq * 1.37) - seedOff * (oct * 0.8 + 0.7));
        const ridged = 1.0 - Math.abs(s1 * 0.65 + c1 * 0.35);
        val += amp * ridged;
        freq *= 2.05;
        amp *= 0.5;
      }
      return val;
    };

    const addMountainRing = (
      rInner: number,
      rCrest: number,
      rOuter: number,
      basePeakH: number,
      ampH: number,
      seedOff: number
    ): void => {
      const segs = 256;
      const radialSteps = 6; // 7 vertices from inner foothill to craggy crest to outer slope
      const stride = radialSteps + 1;
      for (let s = 0; s <= segs; s++) {
        const theta = ((s % segs) / segs) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        // Scenic saddle directly north (-Z, theta ≈ -PI/2) behind the Grand Moon Pagoda so the full moon frames cleanly
        const northAlign = Math.max(0, -sinT);
        const moonValleySaddle = 1.0 - 0.50 * Math.pow(northAlign, 6.0);

        const cragVal = mountainFbm1D(theta, seedOff);
        const spire = Math.pow(Math.max(0, Math.sin(theta * 7.0 + seedOff * 1.4) * 0.5 + 0.5), 2.4) * 0.45;
        const peakH = (basePeakH + ampH * (cragVal * 0.85 + spire)) * moonValleySaddle;
        const rCrestVar = rCrest + (cragVal - 0.5) * 18.0 + Math.sin(theta * 6.0 + seedOff) * 7.5;

        for (let k = 0; k < stride; k++) {
          const t = k / radialSteps; // 0 = inner base, 0.6 = crest, 1.0 = outer base
          let rr: number;
          let yy: number;
          let vv: number;
          if (t <= 0.6) {
            const u = t / 0.6; // 0..1 ascending inner slope
            rr = THREE.MathUtils.lerp(rInner, rCrestVar, u);
            const shoulderJut = Math.sin(u * Math.PI) * (mountainFbm1D(theta + u * 0.14, seedOff + 4.1) - 0.5) * 4.5;
            yy = THREE.MathUtils.lerp(-4.5, peakH, Math.pow(u, 1.18)) + shoulderJut * u;
            vv = u;
          } else {
            const u = (t - 0.6) / 0.4; // 0..1 descending backslope
            rr = THREE.MathUtils.lerp(rCrestVar, rOuter, u);
            yy = THREE.MathUtils.lerp(peakH, -11.5, Math.pow(u, 0.92));
            vv = 1.0 - u * 0.85;
          }
          mountainPositions.push(cosT * rr, yy, sinT * rr);
          mountainUvs.push(s / segs, vv);
        }
      }

      for (let s = 0; s < segs; s++) {
        const row0 = vOffset + s * stride;
        const row1 = vOffset + (s + 1) * stride;
        for (let k = 0; k < stride - 1; k++) {
          const a = row0 + k;
          const b = row0 + k + 1;
          const c = row1 + k;
          const d = row1 + k + 1;
          mountainIndices.push(a, c, b, b, c, d);
        }
      }
      vOffset += (segs + 1) * stride;
    };

    addMountainRing(140, 190, 246, 15, 26, 0.9);
    addMountainRing(212, 282, 355, 26, 38, 2.7);
    addMountainRing(292, 382, 458, 42, 46, 5.1);

    const mountainGeo = new THREE.BufferGeometry();
    mountainGeo.setAttribute('position', new THREE.Float32BufferAttribute(mountainPositions, 3));
    mountainGeo.setAttribute('uv', new THREE.Float32BufferAttribute(mountainUvs, 2));
    mountainGeo.setIndex(mountainIndices);
    mountainGeo.computeVertexNormals();
    const mountainMesh = new THREE.Mesh(mountainGeo, mats.horizonMountain);
    mountainMesh.name = 'FestivalHorizonMountainEnclosure';
    shoreGroup.add(mountainMesh);

    // 2. 360-degree continuous wooded earthen riverbanks (closes horizon behind E/W/S/N)
    const bankGeo = new THREE.RingGeometry(98, 152, 128, 4);
    bankGeo.rotateX(-Math.PI / 2);
    const bankPos = bankGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bankPos.count; i++) {
      const vx = bankPos.getX(i);
      const vz = bankPos.getZ(i);
      const r = Math.hypot(vx, vz);
      const ang = Math.atan2(vz, vx);
      const t = THREE.MathUtils.clamp((r - 98) / 54, 0, 1);
      const slope = Math.sin(t * Math.PI * 0.65) * 3.8;
      const undulation = (Math.sin(ang * 9.0) * 0.65 + Math.cos(ang * 15.0) * 0.4) * t;
      bankPos.setY(i, -0.45 + slope + undulation);
    }
    bankGeo.computeVertexNormals();
    const bankMesh = new THREE.Mesh(bankGeo, mats.mossyRock);
    bankMesh.name = 'FestivalHorizonRiverbank';
    shoreGroup.add(bankMesh);

    // 3. 360-degree multi-scale organic mountain cloud pines, drooping shoreline willows & ridge cypresses
    // 3a. Gnarled asymmetric Mountain Cloud Pines (FestivalHorizonTreeline) — layered tiered foliage cards attached to full-height trunk & limbs
    const pineParts: THREE.BufferGeometry[] = [];
    const pineTrunk = new THREE.CylinderGeometry(0.14, 0.42, 5.4, 6);
    pineTrunk.rotateZ(0.06);
    pineTrunk.translate(0, 2.6, 0);
    pineParts.push(pineTrunk);

    const pineCanopySpecs: Array<[number, number, number, number, number]> = [
      // [radius, height, cx, cy, cz] - asymmetric layered bough pads connected by limbs to the trunk
      [2.35, 1.15, -0.55, 3.3, 0.35],
      [1.95, 1.05, 0.75, 4.3, -0.30],
      [1.55, 0.95, -0.15, 5.15, 0.25],
      [2.10, 1.05, 0.25, 2.55, -0.55]
    ];
    for (let pi = 0; pi < pineCanopySpecs.length; pi++) {
      const [rad, h, cx, cy, cz] = pineCanopySpecs[pi];
      // Limb connecting trunk to bough center
      const trunkAttachY = Math.max(1.8, cy - 0.35);
      const limbVec = new THREE.Vector3(cx, cy - trunkAttachY, cz);
      const limbLen = Math.max(0.4, limbVec.length());
      const limb = new THREE.CylinderGeometry(0.06, 0.12, limbLen, 5);
      limb.translate(0, limbLen * 0.5, 0);
      const limbQuat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        limbVec.clone().normalize()
      );
      limb.applyQuaternion(limbQuat);
      limb.translate(0, trunkAttachY, 0);
      pineParts.push(limb);

      // 3 crossed, gently arched botanical bough cards per tier (no blocky icosahedrons)
      for (let ci = 0; ci < 3; ci++) {
        const card = new THREE.PlaneGeometry(rad * 1.85, h * 1.15, 2, 2);
        const cPos = card.attributes.position as THREE.BufferAttribute;
        for (let vi = 0; vi < cPos.count; vi++) {
          const vx = cPos.getX(vi);
          const vy = cPos.getY(vi);
          const distN = Math.abs(vx) / Math.max(0.01, rad * 0.925);
          // Arch downward slightly toward tips for natural pine-bough silhouette
          cPos.setXYZ(vi, vx, vy - distN * distN * h * 0.24, cPos.getZ(vi));
        }
        card.rotateX((ci === 0 ? -0.22 : 0.18) * (pi % 2 === 0 ? 1 : -1));
        card.rotateY((ci / 3) * Math.PI + pi * 0.55);
        card.translate(cx, cy, cz);
        card.computeVertexNormals();
        pineParts.push(card);
      }
    }
    const treeGeo = mergeNormalized(pineParts);
    for (const tp of pineParts) tp.dispose();

    const treeCount = 135;
    const treeInst = new THREE.InstancedMesh(treeGeo, mats.foliageNight, treeCount);
    treeInst.name = 'FestivalHorizonTreeline';
    const treeDummy = new THREE.Object3D();
    for (let i = 0; i < treeCount; i++) {
      const clumpAngle = Math.floor(i / 3) * ((Math.PI * 2) / 45) + (rng() - 0.5) * 0.08;
      const rad = 99 + rng() * 28;
      const tx = Math.cos(clumpAngle) * rad + (rng() - 0.5) * 3.5;
      const tz = Math.sin(clumpAngle) * rad + (rng() - 0.5) * 3.5;
      const nearNorthAxis = Math.abs(tx) < 18 && tz < -85;
      const scaleY = nearNorthAxis ? 0.45 : 0.65 + rng() * 1.15;
      const scaleXZ = 0.78 + rng() * 0.95;
      treeDummy.position.set(tx, -0.15 + rng() * 0.65, tz);
      treeDummy.scale.set(scaleXZ, scaleY, scaleXZ * (0.80 + rng() * 0.40));
      treeDummy.rotation.set((rng() - 0.5) * 0.14, rng() * Math.PI * 2, (rng() - 0.5) * 0.14);
      treeDummy.updateMatrix();
      treeInst.setMatrixAt(i, treeDummy.matrix);
    }
    treeInst.instanceMatrix.needsUpdate = true;
    treeInst.computeBoundingSphere();
    shoreGroup.add(treeInst);

    // 3b. Lakeside Weeping Willow Silhouettes along low coves & promontories — arched branches + crossed crown cards
    const willowParts: THREE.BufferGeometry[] = [];
    const wTrunk = new THREE.CylinderGeometry(0.18, 0.34, 3.2, 6);
    wTrunk.rotateZ(0.16);
    wTrunk.translate(0, 1.5, 0);
    willowParts.push(wTrunk);
    const wCrownX = -Math.sin(0.16) * 1.5;
    const wCrownY = 1.5 + Math.cos(0.16) * 1.5;
    // Crossed botanical crown cards seated directly on the trunk fork (replaces blocky dodecahedron)
    for (let ci = 0; ci < 3; ci++) {
      const crownCard = new THREE.PlaneGeometry(3.8, 1.85, 2, 2);
      crownCard.rotateX(-0.18);
      crownCard.rotateY((ci / 3) * Math.PI);
      crownCard.translate(wCrownX, wCrownY + 0.55, 0);
      crownCard.computeVertexNormals();
      willowParts.push(crownCard);
    }
    for (let fi = 0; fi < 7; fi++) {
      const fang = (fi / 7) * Math.PI * 2;
      const fx = wCrownX + Math.cos(fang) * 1.55;
      const fz = Math.sin(fang) * 1.55;
      // Primary bough connecting trunk crown directly to drooping frond top
      const boughVec = new THREE.Vector3(fx - wCrownX, 0.65, fz);
      const boughLen = boughVec.length();
      const bough = new THREE.CylinderGeometry(0.05, 0.10, boughLen, 5);
      bough.translate(0, boughLen * 0.5, 0);
      bough.applyQuaternion(
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), boughVec.clone().normalize())
      );
      bough.translate(wCrownX, wCrownY, 0);
      willowParts.push(bough);

      const frond = new THREE.CylinderGeometry(0.14, 0.04, 3.2, 4);
      frond.translate(fx, wCrownY + 0.65 - 1.55, fz);
      willowParts.push(frond);
    }
    const willowGeo = mergeNormalized(willowParts);
    for (const wp of willowParts) wp.dispose();

    const willowCount = 60;
    const willowInst = new THREE.InstancedMesh(willowGeo, mats.foliageNight, willowCount);
    willowInst.name = 'FestivalShoreWillows';
    for (let i = 0; i < willowCount; i++) {
      const theta = (i / willowCount) * Math.PI * 2 + (rng() - 0.5) * 0.12;
      const rad = 94 + rng() * 14;
      const wx = Math.cos(theta) * rad;
      const wz = Math.sin(theta) * rad;
      const nearNorth = Math.abs(wx) < 18 && wz < -84;
      const sc = nearNorth ? 0.5 : 0.78 + rng() * 0.65;
      treeDummy.position.set(wx, -0.15 + rng() * 0.35, wz);
      treeDummy.scale.set(sc * (0.9 + rng() * 0.25), sc, sc * (0.9 + rng() * 0.25));
      treeDummy.rotation.set(0, rng() * Math.PI * 2, (rng() - 0.5) * 0.12);
      treeDummy.updateMatrix();
      willowInst.setMatrixAt(i, treeDummy.matrix);
    }
    willowInst.instanceMatrix.needsUpdate = true;
    willowInst.computeBoundingSphere();
    shoreGroup.add(willowInst);

    // 3c. Asymmetric Ridge Cypress / Crag Pines on upper rocky foothills
    const cyParts: THREE.BufferGeometry[] = [];
    const cyBoughs: Array<[number, number, number, number]> = [
      [1.35, 3.2, -0.22, 2.2],
      [1.10, 3.0, 0.25, 4.1],
      [0.75, 2.6, -0.12, 5.8]
    ];
    for (let ci = 0; ci < cyBoughs.length; ci++) {
      const [r, h, ox, cy] = cyBoughs[ci];
      const cg = new THREE.ConeGeometry(r, h, 6, 1);
      cg.translate(ox, cy, (ci % 2 === 0 ? 1 : -1) * 0.14);
      cyParts.push(cg);
    }
    const cyGeo = mergeNormalized(cyParts);
    for (const cp of cyParts) cp.dispose();

    const cyCount = 65;
    const cyInst = new THREE.InstancedMesh(cyGeo, mats.foliageNight, cyCount);
    cyInst.name = 'FestivalRidgeCypress';
    for (let i = 0; i < cyCount; i++) {
      const theta = (i / cyCount) * Math.PI * 2 + (rng() - 0.5) * 0.1;
      const rad = 110 + rng() * 26;
      const cx = Math.cos(theta) * rad;
      const cz = Math.sin(theta) * rad;
      const nearNorth = Math.abs(cx) < 20 && cz < -90;
      const sy = nearNorth ? 0.45 : 0.8 + rng() * 0.95;
      treeDummy.position.set(cx, 0.55 + rng() * 1.9, cz);
      treeDummy.scale.set(0.85 + rng() * 0.45, sy, 0.85 + rng() * 0.45);
      treeDummy.rotation.set((rng() - 0.5) * 0.10, rng() * Math.PI * 2, (rng() - 0.5) * 0.10);
      treeDummy.updateMatrix();
      cyInst.setMatrixAt(i, treeDummy.matrix);
    }
    cyInst.instanceMatrix.needsUpdate = true;
    cyInst.computeBoundingSphere();
    shoreGroup.add(cyInst);

    // 4. Far-off warm-lit riverside shophouses & small shoreline pagodas across NE/NW/E/W/S banks
    const riversideGroup = new THREE.Group();
    riversideGroup.name = 'DistantRiversideTownHouses';
    for (let i = 0; i < 24; i++) {
      const sectorAng = (i / 24) * Math.PI * 2 + 0.14 + (rng() - 0.5) * 0.08;
      const rad = 102 + rng() * 12;
      const hx = Math.cos(sectorAng) * rad;
      const hz = Math.sin(sectorAng) * rad;
      // Keep directly behind center hero moon pagoda clear
      if (Math.abs(hx) < 15 && hz < -90) continue;

      const house = new THREE.Group();
      house.position.set(hx, 0.35, hz);
      house.lookAt(0, 0.35, 0);

      const w = 4.2 + rng() * 2.4;
      const h = 3.2 + rng() * 1.8;
      const d = 3.4 + rng() * 1.4;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.carvedTimber);
      body.position.y = h * 0.5;
      house.add(body);

      const roof = new THREE.Mesh(
        createVietnameseCurvedRoofGeometry(w + 1.1, d + 1.1, 0.4, 0.4, 1.55 + rng() * 0.55, 0.36, 4, 4),
        mats.pagodaRoof
      );
      roof.position.y = h + 0.1;
      house.add(roof);

      const win = this.createRecessedLatticeWindowGroup(w * 0.58, h * 0.42, 3, 2);
      win.position.set(0, h * 0.56, d * 0.5 + 0.04);
      house.add(win);

      const townRefl = new THREE.Mesh(
        new THREE.PlaneGeometry(w * 0.52, 8.5),
        mats.waterReflColumn
      );
      townRefl.rotation.x = -Math.PI / 2;
      townRefl.position.set(0, -0.31, d * 0.5 + 5.2);
      house.add(townRefl);

      riversideGroup.add(house);
    }
    shoreGroup.add(riversideGroup);

    // 5. Silhouetted festival-goers along the far water bank (keep frustumCulled = true & valid boundingSphere)
    const silhouetteCount = 110;
    const personGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.65, 6);
    const peopleInst = new THREE.InstancedMesh(personGeo, mats.shoreSilhouette, silhouetteCount);
    peopleInst.name = 'FestivalShoreSilhouettes';
    const dummy = new THREE.Object3D();

    for (let i = 0; i < silhouetteCount; i++) {
      const t = (i / (silhouetteCount - 1)) * 2 - 1; // -1 .. +1
      const x = t * 88 + (rng() - 0.5) * 2.2;
      const z = -74 - Math.abs(t) * 14 + (rng() - 0.5) * 3.0;
      const hScale = 0.85 + rng() * 0.35;
      dummy.position.set(x, 0.82 * hScale, z);
      dummy.scale.set(0.9 + rng() * 0.3, hScale, 0.9 + rng() * 0.3);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.updateMatrix();
      peopleInst.setMatrixAt(i, dummy.matrix);
    }
    peopleInst.instanceMatrix.needsUpdate = true;
    peopleInst.computeBoundingSphere();
    peopleInst.renderOrder = 4;
    shoreGroup.add(peopleInst);

    // 6. Dense warm golden horizon release lanterns + live rippled water reflections (Wave 5 GPU shader)
    const lanternCount = 120;
    const bulbBaseGeo = new THREE.CylinderGeometry(0.42, 0.30, 0.96, 7);
    const basePosArr = new Float32Array(lanternCount * 4);
    const scaleTintArr = new Float32Array(lanternCount * 2);

    for (let i = 0; i < lanternCount; i++) {
      const t = (rng() - 0.5) * 2;
      basePosArr[i * 4 + 0] = t * 84;
      basePosArr[i * 4 + 1] = 1.45 + Math.pow(rng(), 1.6) * 4.2;
      basePosArr[i * 4 + 2] = -72.5 - Math.abs(t) * 14 + (rng() - 0.5) * 4.5;
      basePosArr[i * 4 + 3] = rng() * Math.PI * 2;

      scaleTintArr[i * 2 + 0] = 0.78 + rng() * 0.85;
      scaleTintArr[i * 2 + 1] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeHorizonLayer = (isReflection: boolean): THREE.InstancedMesh => {
      const g = bulbBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aScaleTint', new THREE.InstancedBufferAttribute(scaleTintArr, 2));
      const mat = createHorizonLanternMaterial(isReflection);
      if (isReflection) {
        this.horizonLanternReflMaterial = mat;
      } else {
        this.horizonLanternMaterial = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, lanternCount);
      inst.name = isReflection ? 'FestivalHorizonReflections' : 'FestivalHorizonLanterns';
      for (let i = 0; i < lanternCount; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    shoreGroup.add(makeHorizonLayer(true));
    shoreGroup.add(makeHorizonLayer(false));
    bulbBaseGeo.dispose();
    this.scene.add(shoreGroup);
  }

  private buildFloatingHoaDangAndRipples(): void {
    // 180 classic drifting lotus hoa đăng + 36 larger foreground royal hoa đăng = 216 total
    const count = 216;
    const rng = mulberry32(99002026);

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const isRoyal = i >= 180;
      let x: number;
      let z: number;

      // Carve clear dark reflective mirror water channel down central vista & avoid pier footprint
      let attempts = 0;
      do {
        const ang = isRoyal ? (rng() - 0.5) * Math.PI * 1.1 : rng() * Math.PI * 2;
        const rad = isRoyal
          ? 8.5 + rng() * 28
          : 5.5 + Math.pow(rng(), 0.78) * 98;
        x = isRoyal ? Math.sin(ang) * rad : Math.cos(ang) * rad;
        z = isRoyal ? -Math.cos(ang) * rad + 10 : Math.sin(ang) * rad;
        attempts++;
      } while (
        attempts < 24 &&
        ((Math.abs(x) <= 5.8 && z >= 11.5 && z <= 32.5) ||
          (Math.abs(x) <= 5.0 && z >= -46.0 && z <= 11.5))
      );

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = isRoyal ? 0.35 + rng() * 0.95 : 0.45 + rng() * 1.65;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = isRoyal ? 0.03 + rng() * 0.045 : 0.045 + rng() * 0.075;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = isRoyal ? 0.66 + rng() * 0.28 : 0.44 + rng() * 0.24;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const lotusBaseGeo = createHoaDangGeometry();
    const identity = new THREE.Matrix4();

    // 1. Floating Hoa Đăng above water
    const lotusGeo = lotusBaseGeo.clone();
    lotusGeo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    lotusGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.hoaDangMaterial = createHoaDangMaterial(false);
    const lotusMesh = new THREE.InstancedMesh(lotusGeo, this.hoaDangMaterial, count);
    lotusMesh.name = 'FloatingHoaDangLanterns';
    for (let i = 0; i < count; i++) lotusMesh.setMatrixAt(i, identity);
    lotusMesh.instanceMatrix.needsUpdate = true;
    lotusMesh.frustumCulled = false;
    lotusMesh.renderOrder = 4;
    this.scene.add(lotusMesh);

    // 2. Mirrored Hoa Đăng underwater reflections
    const lotusReflGeo = lotusBaseGeo.clone();
    lotusReflGeo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    lotusReflGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.hoaDangReflMaterial = createHoaDangMaterial(true);
    const lotusReflMesh = new THREE.InstancedMesh(lotusReflGeo, this.hoaDangReflMaterial, count);
    lotusReflMesh.name = 'HoaDangWaterReflections';
    for (let i = 0; i < count; i++) lotusReflMesh.setMatrixAt(i, identity);
    lotusReflMesh.instanceMatrix.needsUpdate = true;
    lotusReflMesh.frustumCulled = false;
    lotusReflMesh.renderOrder = 1;
    this.scene.add(lotusReflMesh);
    lotusBaseGeo.dispose();

    // 3. Concentric expanding glowing ripple rings on water around each Hoa Đăng
    const rippleQuad = new THREE.PlaneGeometry(1, 1);
    rippleQuad.rotateX(-Math.PI / 2);
    rippleQuad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    rippleQuad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.rippleMaterial = createHoaDangRippleMaterial();
    const rippleMesh = new THREE.InstancedMesh(rippleQuad, this.rippleMaterial, count);
    rippleMesh.name = 'HoaDangConcentricRipples';
    for (let i = 0; i < count; i++) rippleMesh.setMatrixAt(i, identity);
    rippleMesh.instanceMatrix.needsUpdate = true;
    rippleMesh.frustumCulled = false;
    rippleMesh.renderOrder = 3;
    this.scene.add(rippleMesh);
  }

  /**
   * Wave 13: 18 Newly-Released Miniature Lotus Hoa Đăng gliding continuously outward
   * from the Release Pier water-edge step (z = 13.8) into the dark mirror lake, with reflections.
   */
  private buildPierLotusReleaseStream(): void {
    const count = 18;
    const rng = mulberry32(13132026);
    const baseGeo = createHoaDangGeometry();

    const launchArr = new Float32Array(count * 4);
    const spdScaleArr = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      launchArr[i * 4 + 0] = (rng() - 0.5) * 6.8; // right across pier release ledge
      launchArr[i * 4 + 1] = 18 + rng() * 14;     // outward glide distance
      launchArr[i * 4 + 2] = 13.6 - rng() * 1.2;
      launchArr[i * 4 + 3] = i / count;           // evenly staggered release cadence

      spdScaleArr[i * 2 + 0] = 0.015 + rng() * 0.008;
      spdScaleArr[i * 2 + 1] = 0.58 + rng() * 0.28;
    }

    const identity = new THREE.Matrix4();
    const makeStream = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aLaunch', new THREE.InstancedBufferAttribute(launchArr, 4));
      g.setAttribute('aSpeedScale', new THREE.InstancedBufferAttribute(spdScaleArr, 2));
      const mat = createPaperBoatMaterial(isReflection);
      if (isReflection) {
        this.pierLotusStreamReflMat = mat;
      } else {
        this.pierLotusStreamMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'PierLotusReleaseStreamRefls' : 'PierLotusReleaseStream';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeStream(true));
    this.scene.add(makeStream(false));
    baseGeo.dispose();
  }

  /**
   * Wave 15: 4 Radiant Woven Lotus-Candle Cluster Floats ("Bè Hoa Sen Đêm") drifting gently
   * across the foreground & mid-water with 5 clustered glowing lotus lanterns & mirrored reflections.
   */
  private buildLotusClusterFloats(): void {
    this.lotusClusters = [];
    const root = new THREE.Group();
    root.name = 'LotusClusterFloats';

    const ringMat = new THREE.MeshStandardMaterial({ color: '#1a110b', roughness: 0.9 });
    const petalMat = new THREE.MeshBasicMaterial({ color: '#ff9e32' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const clusterSpots: Array<[number, number, number]> = [
      [-8, -2, 0.5],
      [7, -14, 1.8],
      [-14, -26, 3.4],
      [14, -28, 4.9]
    ];

    const ringGeo = new THREE.TorusGeometry(0.95, 0.06, 6, 12);
    ringGeo.rotateX(Math.PI / 2);
    const lotusGeo = createHoaDangGeometry();

    for (const [cx, cz, phase] of clusterSpots) {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 0.03;
      g.add(ring);

      // 1 central larger lotus + 4 surrounding lotus hoa đăng
      const offsets: Array<[number, number, number]> = [
        [0, 0, 0.95],
        [0.58, 0.15, 0.65],
        [-0.55, 0.22, 0.65],
        [0.12, -0.58, 0.65],
        [-0.22, 0.56, 0.65]
      ];
      for (const [ox, oz, sc] of offsets) {
        const l = new THREE.Mesh(lotusGeo, petalMat);
        l.position.set(ox, 0.04, oz);
        l.scale.setScalar(sc);
        g.add(l);

        const lr = new THREE.Mesh(lotusGeo, reflMat);
        lr.position.set(ox, -0.10, oz);
        lr.scale.set(sc * 1.05, -sc * 1.4, sc * 1.05);
        lr.renderOrder = 1;
        g.add(lr);
      }

      g.position.set(cx, 0.02, cz);
      root.add(g);
      this.lotusClusters.push({ group: g, phase });
    }

    this.scene.add(root);
  }

  /**
   * Wave 11: 36 Miniature Folded Paper Candle Boats ("Thuyền Giấy Hoa Đăng Nhỏ")
   * drifting gently outward from the Release Pier water-edge step into the dark mirror water.
   */
  private buildPaperCandleBoats(): void {
    const count = 36;
    const rng = mulberry32(11223344);

    // Origami paper boat hull + central peaked candle sail (8 triangles)
    const bPos = new Float32Array([
      // Left hull side
      0.0, 0.0, -0.34,   -0.16, 0.12, 0.0,   0.0, 0.0, 0.34,
      // Right hull side
      0.0, 0.0, 0.34,     0.16, 0.12, 0.0,   0.0, 0.0, -0.34,
      // Center folded sail / candle peak (left & right faces)
      0.0, 0.04, -0.14,  -0.08, 0.06, 0.0,   0.0, 0.24, 0.0,
      0.0, 0.04, 0.14,    0.0, 0.24, 0.0,   -0.08, 0.06, 0.0,
      0.0, 0.04, -0.14,   0.0, 0.24, 0.0,    0.08, 0.06, 0.0,
      0.0, 0.04, 0.14,    0.08, 0.06, 0.0,   0.0, 0.24, 0.0
    ]);
    const boatBaseGeo = new THREE.BufferGeometry();
    boatBaseGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    boatBaseGeo.computeVertexNormals();

    const launchArr = new Float32Array(count * 4);
    const spdScaleArr = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      launchArr[i * 4 + 0] = (rng() - 0.5) * 16.0; // spread in front of pier
      launchArr[i * 4 + 1] = 24 + rng() * 22;      // outward drift distance
      launchArr[i * 4 + 2] = 13.2 - rng() * 4.0;   // starting near pier edge
      launchArr[i * 4 + 3] = rng();                // lifecycle phase

      spdScaleArr[i * 2 + 0] = 0.012 + rng() * 0.014;
      spdScaleArr[i * 2 + 1] = 0.72 + rng() * 0.55;
    }

    const identity = new THREE.Matrix4();
    const makeLayer = (isReflection: boolean): THREE.InstancedMesh => {
      const g = boatBaseGeo.clone();
      g.setAttribute('aLaunch', new THREE.InstancedBufferAttribute(launchArr, 4));
      g.setAttribute('aSpeedScale', new THREE.InstancedBufferAttribute(spdScaleArr, 2));
      const mat = createPaperBoatMaterial(isReflection);
      if (isReflection) {
        this.paperBoatReflMaterial = mat;
      } else {
        this.paperBoatMaterial = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'PaperCandleBoatReflections' : 'PaperCandleBoats';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeLayer(true));
    this.scene.add(makeLayer(false));
    boatBaseGeo.dispose();
  }

  /**
   * Wave 32: 24 Origami Paper Candle Boats + 24 Reflections drifting gently outward from
   * beneath the Arched Moon Bridge (-24, -18) and Water Gate (+28, -22).
   */
  private buildOuterPaperCandleBoats(): void {
    const count = 24;
    const rng = mulberry32(320055);
    const bPos = new Float32Array([
      0.0, 0.0, -0.34, -0.16, 0.12, 0.0, 0.0, 0.0, 0.34,
      0.0, 0.0, 0.34, 0.16, 0.12, 0.0, 0.0, 0.0, -0.34,
      0.0, 0.04, -0.14, -0.08, 0.06, 0.0, 0.0, 0.24, 0.0,
      0.0, 0.04, 0.14, 0.0, 0.24, 0.0, -0.08, 0.06, 0.0,
      0.0, 0.04, -0.14, 0.0, 0.24, 0.0, 0.08, 0.06, 0.0,
      0.0, 0.04, 0.14, 0.08, 0.06, 0.0, 0.0, 0.24, 0.0
    ]);
    const boatGeo = new THREE.BufferGeometry();
    boatGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    boatGeo.computeVertexNormals();

    const launchArr = new Float32Array(count * 4);
    const spdScaleArr = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const fromBridge = i < 12;
      launchArr[i * 4 + 0] = (fromBridge ? -24 : 28) + (rng() - 0.5) * 8.0;
      launchArr[i * 4 + 1] = 18 + rng() * 18;
      launchArr[i * 4 + 2] = (fromBridge ? -18 : -22) + (rng() - 0.5) * 4.0;
      launchArr[i * 4 + 3] = rng();

      spdScaleArr[i * 2 + 0] = 0.012 + rng() * 0.012;
      spdScaleArr[i * 2 + 1] = 0.72 + rng() * 0.48;
    }

    const identity = new THREE.Matrix4();
    const makeOB = (isReflection: boolean): THREE.InstancedMesh => {
      const g = boatGeo.clone();
      g.setAttribute('aLaunch', new THREE.InstancedBufferAttribute(launchArr, 4));
      g.setAttribute('aSpeedScale', new THREE.InstancedBufferAttribute(spdScaleArr, 2));
      const mat = createPaperBoatMaterial(isReflection);
      if (isReflection) {
        this.outerPaperBoatReflMat = mat;
      } else {
        this.outerPaperBoatMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'OuterPaperCandleBoatRefls' : 'OuterPaperCandleBoats';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeOB(true));
    this.scene.add(makeOB(false));
    boatGeo.dispose();
  }

  /**
   * Wave 9: 140 nocturnal notched lotus lily pads ("Lá Sen Đêm") floating quietly between
   * the glowing hoa đăng, catching warm golden rim candlelight against the mirror-black water.
   */
  private buildFloatingLotusPads(): void {
    const count = 140;
    const rng = mulberry32(91912026);
    const padPosArr = new Float32Array(count * 4);
    const rotArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      let x: number;
      let z: number;
      do {
        const ang = rng() * Math.PI * 2;
        const rad = 5.0 + Math.pow(rng(), 0.78) * 62;
        x = Math.cos(ang) * rad;
        z = Math.sin(ang) * rad;
      } while (Math.abs(x) <= 5.2 && z >= 13.0 && z <= 31.0);

      padPosArr[i * 4 + 0] = x;
      padPosArr[i * 4 + 1] = 0.45 + rng() * 0.55; // leaf radius
      padPosArr[i * 4 + 2] = z;
      padPosArr[i * 4 + 3] = rng() * Math.PI * 2;
      rotArr[i] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aPadPos', new THREE.InstancedBufferAttribute(padPosArr, 4));
    quad.setAttribute('aRotY', new THREE.InstancedBufferAttribute(rotArr, 1));

    this.lotusPadMaterial = createNightLotusPadMaterial();
    const padInst = new THREE.InstancedMesh(quad, this.lotusPadMaterial, count);
    padInst.name = 'FloatingLotusPads';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) padInst.setMatrixAt(i, identity);
    padInst.instanceMatrix.needsUpdate = true;
    padInst.frustumCulled = false;
    padInst.renderOrder = 3;
    this.scene.add(padInst);
  }

  /**
   * Wave 7: 24 Golden Koi silhouettes swimming gracefully just beneath the pitch-black mirror water
   * around the Release Pier, Stepping Stones, and Moon Bridge.
   */
  private buildGlowingKoiSchool(): void {
    const count = 24;
    const rng = mulberry32(77002026);

    // Sleek sculpted fish body + forked tail silhouette (head at +X = 0.42, tail at -X = -0.52)
    const kPos = new Float32Array([
      // Front torso (head to mid)
      0.42, 0.0, 0.0,     0.06, 0.03, 0.13,   0.06, 0.03, -0.13,
      // Rear torso (mid to tail base)
      0.06, 0.03, 0.13,  -0.30, 0.01, 0.0,    0.06, 0.03, -0.13,
      // Forked tail fin
     -0.28, 0.01, 0.0,   -0.52, 0.0, 0.14,   -0.44, 0.0, 0.0,
     -0.28, 0.01, 0.0,   -0.44, 0.0, 0.0,    -0.52, 0.0, -0.14,
      // Pectoral fins
      0.16, 0.01, 0.09,   0.02, 0.0, 0.24,    0.0, 0.01, 0.09,
      0.16, 0.01, -0.09,  0.0, 0.01, -0.09,   0.02, 0.0, -0.24
    ]);
    const koiGeo = new THREE.BufferGeometry();
    koiGeo.setAttribute('position', new THREE.BufferAttribute(kPos, 3));
    koiGeo.computeVertexNormals();

    const orbitArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const clusters: Array<[number, number]> = [
      [0, 10],
      [-10, 4],
      [-24, -14],
      [12, 6]
    ];

    for (let i = 0; i < count; i++) {
      const [cx, cz] = clusters[i % clusters.length];
      orbitArr[i * 4 + 0] = cx + (rng() - 0.5) * 6.0;
      orbitArr[i * 4 + 1] = 2.4 + rng() * 4.2;
      orbitArr[i * 4 + 2] = cz + (rng() - 0.5) * 6.0;
      orbitArr[i * 4 + 3] = (rng() > 0.5 ? 1 : -1) * (0.14 + rng() * 0.14);

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.85 + rng() * 0.55;
      paramsArr[i * 4 + 2] = -0.18 - rng() * 0.22;
      paramsArr[i * 4 + 3] = rng();
    }

    koiGeo.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(orbitArr, 4));
    koiGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.koiMaterial = createGoldenKoiMaterial();
    const inst = new THREE.InstancedMesh(koiGeo, this.koiMaterial, count);
    inst.name = 'GlowingKoiSchool';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 1;
    this.scene.add(inst);
  }

  /**
   * Wave 28: 12 Golden Koi gliding beneath the mirror-black water around the Rear Workshop
   * & Tea-House Rafts ([-22, 18] & [+22, 18]).
   */
  private buildRearKoiSchool(): void {
    const count = 12;
    const rng = mulberry32(280099);
    const kPos = new Float32Array([
      0.42, 0.0, 0.0, 0.06, 0.03, 0.13, 0.06, 0.03, -0.13,
      0.06, 0.03, 0.13, -0.30, 0.01, 0.0, 0.06, 0.03, -0.13,
      -0.28, 0.01, 0.0, -0.52, 0.0, 0.14, -0.44, 0.0, 0.0,
      -0.28, 0.01, 0.0, -0.44, 0.0, 0.0, -0.52, 0.0, -0.14
    ]);
    const koiGeo = new THREE.BufferGeometry();
    koiGeo.setAttribute('position', new THREE.BufferAttribute(kPos, 3));
    koiGeo.computeVertexNormals();

    const orbitArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const cx = i < 6 ? -22 : 22;
      orbitArr[i * 4 + 0] = cx + (rng() - 0.5) * 4.5;
      orbitArr[i * 4 + 1] = 2.8 + rng() * 3.6;
      orbitArr[i * 4 + 2] = 18 + (rng() - 0.5) * 4.5;
      orbitArr[i * 4 + 3] = (rng() > 0.5 ? 1 : -1) * (0.14 + rng() * 0.12);

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.85 + rng() * 0.45;
      paramsArr[i * 4 + 2] = -0.18 - rng() * 0.2;
      paramsArr[i * 4 + 3] = rng();
    }

    koiGeo.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(orbitArr, 4));
    koiGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.rearKoiMat = createGoldenKoiMaterial();
    const koiInst = new THREE.InstancedMesh(koiGeo, this.rearKoiMat, count);
    koiInst.name = 'RearKoiSchool';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) koiInst.setMatrixAt(i, identity);
    koiInst.instanceMatrix.needsUpdate = true;
    koiInst.frustumCulled = false;
    koiInst.renderOrder = 1;
    this.scene.add(koiInst);
  }

  /**
   * Wave 7: 48 sporadic delicate hairline water-drop ripples blooming across open mirror water.
   */
  private buildAmbientWaterDropRipples(): void {
    const count = 48;
    const rng = mulberry32(31415926);
    const dropArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 5 + rng() * 68;
      dropArr[i * 4 + 0] = Math.cos(ang) * rad;
      dropArr[i * 4 + 1] = 2.2 + rng() * 2.8; // max ripple radius
      dropArr[i * 4 + 2] = Math.sin(ang) * rad;
      dropArr[i * 4 + 3] = rng(); // phase 0..1
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aDrop', new THREE.InstancedBufferAttribute(dropArr, 4));

    this.dropRippleMaterial = createAmbientDropRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.dropRippleMaterial, count);
    inst.name = 'AmbientWaterDropRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 22: 16 Intimate Foreground Dew-Drop Ripples right in front of the Release Pier (z = 2..13).
   */
  private buildPierForegroundRipples(): void {
    const count = 16;
    const rng = mulberry32(224466);
    const dropArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      dropArr[i * 4 + 0] = (rng() - 0.5) * 20.0;
      dropArr[i * 4 + 1] = 1.6 + rng() * 1.8;
      dropArr[i * 4 + 2] = 2.0 + rng() * 11.0;
      dropArr[i * 4 + 3] = rng();
    }
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aDrop', new THREE.InstancedBufferAttribute(dropArr, 4));
    this.pierDropRippleMat = createAmbientDropRippleMaterial();
    const ringInst = new THREE.InstancedMesh(quad, this.pierDropRippleMat, count);
    ringInst.name = 'PierForegroundRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) ringInst.setMatrixAt(i, identity);
    ringInst.instanceMatrix.needsUpdate = true;
    ringInst.frustumCulled = false;
    ringInst.renderOrder = 3;
    this.scene.add(ringInst);
  }

  /**
   * Wave 8: 32 wispy warm-lit surface mist ribbons drifting delicately above the pitch-black water.
   */
  private buildSurfaceWaterMist(): void {
    const count = 32;
    const rng = mulberry32(424288);
    const posArr = new Float32Array(count * 4);
    const sizeArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const isShoreMist = i >= 14;
      const rad = isShoreMist ? 62 + rng() * 44 : 18 + rng() * 38;
      posArr[i * 4 + 0] = Math.cos(ang) * rad;
      posArr[i * 4 + 1] = isShoreMist ? 0.35 + rng() * 1.15 : 0.18 + rng() * 0.38;
      posArr[i * 4 + 2] = Math.sin(ang) * rad - (isShoreMist ? 0 : 12);
      posArr[i * 4 + 3] = rng() * Math.PI * 2;

      sizeArr[i * 2 + 0] = isShoreMist ? 18 + rng() * 18 : 11 + rng() * 12;
      sizeArr[i * 2 + 1] = isShoreMist ? 0.14 + rng() * 0.12 : 0.07 + rng() * 0.08;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aMistPos', new THREE.InstancedBufferAttribute(posArr, 4));
    quad.setAttribute('aMistSize', new THREE.InstancedBufferAttribute(sizeArr, 2));

    this.surfaceMistMaterial = createSurfaceMistMaterial();
    const inst = new THREE.InstancedMesh(quad, this.surfaceMistMaterial, count);
    inst.name = 'SurfaceWaterMist';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  private buildRisingEmbers(): void {
    const count = 360;
    const rng = mulberry32(441188);
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const speed = new Float32Array(count);
    const size = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 5 + rng() * 115;
      pos[i * 3 + 0] = Math.cos(ang) * rad;
      pos[i * 3 + 1] = rng() * 68;
      pos[i * 3 + 2] = Math.sin(ang) * rad;
      phase[i] = rng() * Math.PI * 2;
      speed[i] = 0.65 + rng() * 1.15;
      size[i] = 1.2 + rng() * 2.2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));

    this.emberMaterial = createLanternEmberMaterial();
    const pts = new THREE.Points(geo, this.emberMaterial);
    pts.name = 'RisingLanternEmbers';
    pts.frustumCulled = false;
    pts.renderOrder = 4;
    this.scene.add(pts);
  }

  /**
   * Wave 14: 120 Ultra-Fine Golden Ember Sparks rising specifically along the distant
   * festival shoreline (z = -68 .. -80) to bring the far release horizon alive.
   */
  private buildHorizonMicroGlints(): void {
    const count = 120;
    const rng = mulberry32(14142026);
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const speed = new Float32Array(count);
    const size = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (rng() - 0.5) * 2;
      pos[i * 3 + 0] = t * 82;
      pos[i * 3 + 1] = rng() * 34;
      pos[i * 3 + 2] = -71 - Math.abs(t) * 12 + (rng() - 0.5) * 6;
      phase[i] = rng() * Math.PI * 2;
      speed[i] = 0.5 + rng() * 0.9;
      size[i] = 1.4 + rng() * 1.8;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));

    this.horizonSparkMaterial = createLanternEmberMaterial();
    const sparks = new THREE.Points(geo, this.horizonSparkMaterial);
    sparks.name = 'HorizonMicroGlints';
    sparks.frustumCulled = false;
    sparks.renderOrder = 4;
    this.scene.add(sparks);
  }

  /**
   * Wave 29: 100 Drifting Golden Candle Embers rising softly behind the Release Pier (z = 18..68).
   */
  private buildRearHorizonEmbers(): void {
    const count = 100;
    const rng = mulberry32(290077);
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const speed = new Float32Array(count);
    const size = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      pos[i * 3 + 0] = (rng() - 0.5) * 90.0;
      pos[i * 3 + 1] = rng() * 44.0;
      pos[i * 3 + 2] = 18.0 + rng() * 50.0;
      phase[i] = rng() * Math.PI * 2;
      speed[i] = 0.55 + rng() * 0.85;
      size[i] = 1.2 + rng() * 1.8;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));

    this.rearEmberMat = createLanternEmberMaterial();
    const rearPts = new THREE.Points(geo, this.rearEmberMat);
    rearPts.name = 'RearHorizonEmbers';
    rearPts.frustumCulled = false;
    rearPts.renderOrder = 4;
    this.scene.add(rearPts);
  }

  /**
   * Wave 4: 260 delicate glowing lotus petals drifting on the night breeze above the black mirror water.
   */
  private buildDriftingLotusPetals(): void {
    const count = 260;
    const rng = mulberry32(884422);

    // Sculpted diamond-cup lotus petal geometry (2 triangles per petal)
    const pPos = new Float32Array([
      0, 0, -0.09,   0.055, 0.015, 0,   0, 0.01, 0.11,
      0, 0, -0.09,   0, 0.01, 0.11,    -0.055, 0.015, 0
    ]);
    const petalGeo = new THREE.BufferGeometry();
    petalGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    petalGeo.computeVertexNormals();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 4 + rng() * 68;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = rng() * 5.8;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 1.2 + rng() * 2.8;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.25 + rng() * 0.45;
      paramsArr[i * 4 + 2] = 0.75 + rng() * 0.85;
      paramsArr[i * 4 + 3] = rng();
    }

    petalGeo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    petalGeo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.petalMaterial = createDriftingPetalMaterial();
    const inst = new THREE.InstancedMesh(petalGeo, this.petalMaterial, count);
    inst.name = 'DriftingLotusPetals';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 4;
    this.scene.add(inst);
  }

  /**
   * Wave 5: 160 warm golden fireflies weaving gently just above the drifting lotus hoa đăng.
   */
  private buildWaterFireflies(): void {
    const count = 160;
    const rng = mulberry32(551199);
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const radius = new Float32Array(count);
    const speed = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 5 + rng() * 58;
      pos[i * 3 + 0] = Math.cos(ang) * rad;
      pos[i * 3 + 1] = 0.45 + rng() * 2.9;
      pos[i * 3 + 2] = Math.sin(ang) * rad;
      phase[i] = rng() * Math.PI * 2;
      radius[i] = 0.9 + rng() * 2.4;
      speed[i] = 0.35 + rng() * 0.55;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aRadius', new THREE.BufferAttribute(radius, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));

    this.waterFireflyMaterial = createWaterFireflyMaterial();
    const pts = new THREE.Points(geo, this.waterFireflyMaterial);
    pts.name = 'WaterFireflies';
    pts.frustumCulled = false;
    pts.renderOrder = 4;
    this.scene.add(pts);
  }

  /**
   * Wave 33: 80 Warm Golden Fireflies weaving gently around the Rear Workshop, Tea-House Raft
   * and Release Pier entrance (z = 12..46).
   */
  private buildRearWaterFireflies(): void {
    const count = 80;
    const rng = mulberry32(330077);
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const radius = new Float32Array(count);
    const speed = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      pos[i * 3 + 0] = (rng() - 0.5) * 68;
      pos[i * 3 + 1] = 0.45 + rng() * 2.8;
      pos[i * 3 + 2] = 12 + rng() * 34;
      phase[i] = rng() * Math.PI * 2;
      radius[i] = 0.8 + rng() * 2.1;
      speed[i] = 0.35 + rng() * 0.5;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aRadius', new THREE.BufferAttribute(radius, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));

    this.rearFireflyMat = createWaterFireflyMaterial();
    const rfPts = new THREE.Points(geo, this.rearFireflyMat);
    rfPts.name = 'RearWaterFireflies';
    rfPts.frustumCulled = false;
    rfPts.renderOrder = 4;
    this.scene.add(rfPts);
  }

  private buildWoodenLanternPier(): void {
    const pierGroup = new THREE.Group();
    pierGroup.name = 'LanternReleasePier';
    const mats = this.sharedMats!;

    // 1. Wet weathered teak planks (z = 14.5 .. 29.5, width = 8.4m) with subtle plank variation
    for (let idx = 0, z = 14.8; z <= 29.3; z += 0.46, idx++) {
      const w = 8.35 + ((idx % 3) - 1) * 0.05;
      const plankGeo = new THREE.BoxGeometry(w, 0.14, 0.40);
      const plank = new THREE.Mesh(plankGeo, mats.wetPierWood);
      plank.position.set(0, 0.44 + (idx % 2) * 0.004, z);
      pierGroup.add(plank);
    }

    // 2. Heavy timber stringer beams, cross joists & deep submerged pilings plunging to y = -1.8
    const beamGeo = new THREE.BoxGeometry(0.30, 0.28, 15.4);
    for (const bx of [-3.55, 0, 3.55]) {
      const beam = new THREE.Mesh(beamGeo, mats.carvedTimber);
      beam.position.set(bx, 0.25, 22.0);
      pierGroup.add(beam);
    }

    const submergedPilingGeo = new THREE.CylinderGeometry(0.16, 0.20, 2.4, 8);
    const stoneCollarGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.42, 8);
    for (const px of [-3.95, 3.95]) {
      for (const pz of [14.8, 18.4, 22.0, 25.6, 29.2]) {
        const piling = new THREE.Mesh(submergedPilingGeo, mats.carvedTimber);
        piling.position.set(px, -0.78, pz);
        pierGroup.add(piling);

        const collar = new THREE.Mesh(stoneCollarGeo, mats.stoneMasonry);
        collar.position.set(px, 0.08, pz);
        pierGroup.add(collar);
      }
    }

    // 3. Carved Pier Handrails & Turned Balusters along both sides (x = ±3.95, z = 14.8..29.2)
    const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.35, 8);
    const capGeo = new THREE.CylinderGeometry(0.15, 0.13, 0.08, 8);
    const railLen = 14.5;
    const topRailGeo = new THREE.BoxGeometry(0.14, 0.09, railLen);
    const midRailGeo = new THREE.BoxGeometry(0.10, 0.06, railLen);
    const balusterGeo = new THREE.CylinderGeometry(0.036, 0.045, 0.82, 6);

    for (const px of [-3.95, 3.95]) {
      const topRail = new THREE.Mesh(topRailGeo, mats.carvedTimber);
      topRail.position.set(px, 1.32, 22.0);
      pierGroup.add(topRail);

      const midRail = new THREE.Mesh(midRailGeo, mats.carvedTimber);
      midRail.position.set(px, 0.78, 22.0);
      pierGroup.add(midRail);

      for (let bz = 15.4; bz <= 28.8; bz += 0.96) {
        const bal = new THREE.Mesh(balusterGeo, mats.carvedTimber);
        bal.position.set(px, 0.92, bz);
        pierGroup.add(bal);
      }

      for (const pz of [14.8, 19.6, 24.4, 29.2]) {
        const post = new THREE.Mesh(postGeo, mats.carvedTimber);
        post.position.set(px, 0.82, pz);
        pierGroup.add(post);

        const cap = new THREE.Mesh(capGeo, mats.burnishedBrass);
        cap.position.set(px, 1.52, pz);
        pierGroup.add(cap);

        // 3D Hoi An ribbed post-lanterns atop railing posts
        if (pz === 14.8 || pz === 19.6 || pz === 24.4) {
          const lMat = pz === 19.6 ? mats.silkCrimson : mats.silkAmber;
          const postLantern = this.createSilkLanternUnit(0.15, 0.34, 'pumpkin', lMat, true);
          postLantern.position.set(px, 1.75, pz);
          pierGroup.add(postLantern);
        }
      }
    }

    // 4. Ornate Open Timber Harbor Gateway ("Cổng Bến Hoa Đăng") at z = 15.2 framing top-left/top-right of spawn view
    const gwZ = 15.2;
    const gwColGeo = new THREE.CylinderGeometry(0.17, 0.22, 4.75, 10);
    const gwPlinthGeo = new THREE.CylinderGeometry(0.34, 0.42, 0.46, 8);
    for (const sx of [-4.05, 4.05]) {
      const pl = new THREE.Mesh(gwPlinthGeo, mats.stoneMasonry);
      pl.position.set(sx, 0.62, gwZ);
      pierGroup.add(pl);

      const col = new THREE.Mesh(gwColGeo, mats.carvedTimber);
      col.position.set(sx, 2.82, gwZ);
      pierGroup.add(col);

      // Decorative diagonal carved timber knee-braces framing the top corners cleanly
      const brace = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.14, 0.18), mats.carvedTimber);
      brace.position.set(sx + (sx < 0 ? 0.56 : -0.56), 4.05, gwZ);
      brace.rotation.z = sx < 0 ? 0.65 : -0.65;
      pierGroup.add(brace);
    }

    const lowerLintel = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.24, 0.34), mats.carvedTimber);
    lowerLintel.position.set(0, 4.45, gwZ);
    pierGroup.add(lowerLintel);

    const upperLintel = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.28, 0.42), mats.carvedTimber);
    upperLintel.position.set(0, 4.92, gwZ);
    pierGroup.add(upperLintel);

    // Sweeping upturned Vietnamese curved pagoda gateway roof with solid dark-timber soffit & rafters
    this.addGatewayRoofWithTimberSoffit(pierGroup, 10.6, 2.35, 7.9, 0.34, 1.32, 0.44, 5.00, gwZ, 13);

    // 6 Glowing 3D Hoi An Silk Lanterns framing top-left & top-right under the gateway eaves (center stays open!)
    const gwLanternSpecs: Array<{ x: number; y: number; r: number; h: number; profile: 'pumpkin' | 'garlic' | 'diamond'; mat: THREE.Material }> = [
      { x: -3.35, y: 3.72, r: 0.22, h: 0.48, profile: 'garlic', mat: mats.silkCrimson },
      { x: -2.65, y: 3.92, r: 0.20, h: 0.42, profile: 'pumpkin', mat: mats.silkAmber },
      { x: -1.95, y: 4.08, r: 0.17, h: 0.36, profile: 'diamond', mat: mats.silkGold },
      { x: 1.95, y: 4.08, r: 0.17, h: 0.36, profile: 'diamond', mat: mats.silkGold },
      { x: 2.65, y: 3.92, r: 0.20, h: 0.42, profile: 'pumpkin', mat: mats.silkAmber },
      { x: 3.35, y: 3.72, r: 0.22, h: 0.48, profile: 'garlic', mat: mats.silkCrimson }
    ];
    for (const gl of gwLanternSpecs) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 4.45 - gl.y, 5), mats.burnishedBrass);
      cord.position.set(gl.x, (4.45 + gl.y) * 0.5, gwZ);
      pierGroup.add(cord);

      const lantern = this.createSilkLanternUnit(gl.r, gl.h, gl.profile, gl.mat, true);
      lantern.position.set(gl.x, gl.y, gwZ);
      pierGroup.add(lantern);
    }

    // 5. Warm Deck Floor Lanterns illuminating wet wood plank grain along both pier edges
    const floorLanternCageGeo = new THREE.CylinderGeometry(0.15, 0.18, 0.32, 6);
    const floorLanternRoofGeo = new THREE.ConeGeometry(0.28, 0.16, 6);
    for (const fx of [-3.35, 3.35]) {
      for (const fz of [16.5, 19.6, 23.0]) {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.24, 0.12, 6), mats.stoneMasonry);
        base.position.set(fx, 0.56, fz);
        pierGroup.add(base);

        const chamber = new THREE.Mesh(floorLanternCageGeo, mats.silkGold);
        chamber.position.set(fx, 0.78, fz);
        pierGroup.add(chamber);

        const cap = new THREE.Mesh(floorLanternRoofGeo, mats.carvedTimber);
        cap.position.set(fx, 1.02, fz);
        pierGroup.add(cap);

        const halo = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), mats.halo);
        halo.position.set(fx, 0.78, fz);
        halo.renderOrder = 4;
        pierGroup.add(halo);
      }
    }

    // 6. Stepped stone & timber water-edge landing at z = 14.1 + mossy rock anchors
    const stoneLanding = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.24, 1.05), mats.stoneMasonry);
    stoneLanding.position.set(0, 0.14, 14.05);
    pierGroup.add(stoneLanding);

    const step = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.14, 0.85), mats.wetPierWood);
    step.position.set(0, 0.28, 14.15);
    pierGroup.add(step);

    this.addMossyRockFoundation(pierGroup, -4.4, 14.4, 0.8, 4, 101);
    this.addMossyRockFoundation(pierGroup, 4.4, 14.4, 0.8, 4, 202);

    // 7. Woven Bamboo Lotus-Release Baskets cleanly spaced on the pier deck (zero overlap!)
    const basketSpots: Array<[number, number, number]> = [
      [-2.25, 0.52, 16.2],
      [2.35, 0.52, 16.1],
      [1.10, 0.52, 17.65]
    ];
    const spareLotusGeo = createHoaDangGeometry();
    for (const [bx, by, bz] of basketSpots) {
      const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.52, 0.16, 12), mats.carvedTimber);
      tray.position.set(bx, by + 0.06, bz);
      pierGroup.add(tray);

      for (const [dx, dz, idx] of [[-0.22, -0.08, 0], [0.20, -0.10, 1], [0.02, 0.22, 2]]) {
        const spare = new THREE.Mesh(spareLotusGeo, idx === 1 ? mats.silkCrimson : mats.silkIvory);
        spare.position.set(bx + dx, by + 0.14, bz + dz);
        spare.scale.setScalar(0.58);
        pierGroup.add(spare);
      }
    }

    this.scene.add(pierGroup);
  }

  /**
   * Wave 19: 6 Weathered Dark-Wood Water Mooring Bollards flanking the Release Pier.
   */
  private buildPierMooringPosts(): void {
    const group = new THREE.Group();
    group.name = 'PierMooringPosts';
    const mats = this.sharedMats!;

    const postGeo = new THREE.CylinderGeometry(0.11, 0.15, 1.85, 8);
    for (const px of [-6.4, 6.4]) {
      for (const pz of [15.0, 20.0, 25.0]) {
        const post = new THREE.Mesh(postGeo, mats.carvedTimber);
        post.position.set(px, 0.12, pz);
        group.add(post);

        const lUnit = this.createSilkLanternUnit(0.12, 0.24, 'pumpkin', mats.silkAmber, true);
        lUnit.position.set(px, 1.15, pz);
        group.add(lUnit);

        const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.10, 0.55, 6), mats.waterReflColumn);
        refl.position.set(px, -1.16, pz);
        refl.renderOrder = 1;
        group.add(refl);
      }
    }

    this.scene.add(group);
  }

  /**
   * Wave 17: Twin Antique-Bronze 3-Candle Lighting Stands flanking the Release Pier water-edge step.
   */
  private buildPierCandleStands(): void {
    const stands = new THREE.Group();
    stands.name = 'PierCandleStands';
    const mats = this.sharedMats!;
    const waxMat = new THREE.MeshStandardMaterial({ color: '#e8c488', roughness: 0.7 });

    const pedGeo = new THREE.CylinderGeometry(0.06, 0.14, 0.72, 8);
    const trayGeo = new THREE.CylinderGeometry(0.28, 0.22, 0.06, 8);
    const candleGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.18, 6);
    const flameGeo = new THREE.ConeGeometry(0.035, 0.11, 5);

    for (const sx of [-3.2, 3.2]) {
      const g = new THREE.Group();
      const ped = new THREE.Mesh(pedGeo, mats.burnishedBrass);
      ped.position.y = 0.62;
      g.add(ped);

      const tray = new THREE.Mesh(trayGeo, mats.burnishedBrass);
      tray.position.y = 0.98;
      g.add(tray);

      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const cx = Math.cos(ang) * 0.12;
        const cz = Math.sin(ang) * 0.12;
        const h = 0.14 + (i % 2) * 0.06;

        const c = new THREE.Mesh(candleGeo, waxMat);
        c.position.set(cx, 1.01 + h * 0.5, cz);
        c.scale.y = h / 0.18;
        g.add(c);

        const fl = new THREE.Mesh(flameGeo, mats.silkIvory);
        fl.position.set(cx, 1.05 + h, cz);
        g.add(fl);
      }

      const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.65, 6), mats.waterReflColumn);
      refl.position.y = -1.12;
      refl.renderOrder = 1;
      g.add(refl);

      g.position.set(sx, 0, 14.3);
      stands.add(g);
    }

    this.scene.add(stands);
  }

  /**
   * Wave 15: 4 Graceful Arched Bamboo Crane-Neck Lantern Poles ("Cần Tre Treo Đèn").
   */
  private buildPierCraneNeckPoles(): void {
    const poles = new THREE.Group();
    poles.name = 'PierCraneNeckPoles';
    const mats = this.sharedMats!;

    const poleSpecs: Array<{ x: number; z: number; dx: number; dz: number }> = [
      { x: -3.95, z: 14.6, dx: -1.15, dz: -0.95 },
      { x: 3.95, z: 14.6, dx: 1.15, dz: -0.95 },
      { x: -31.8, z: -14.8, dx: 0.9, dz: 1.0 },
      { x: -31.8, z: -21.2, dx: 0.9, dz: -1.0 }
    ];

    const bellGeo = new THREE.CylinderGeometry(0.06, 0.10, 0.18, 6);

    for (const s of poleSpecs) {
      const p0 = new THREE.Vector3(s.x, 0.45, s.z);
      const p1 = new THREE.Vector3(s.x + s.dx * 0.35, 3.15, s.z + s.dz * 0.35);
      const p2 = new THREE.Vector3(s.x + s.dx, 2.75, s.z + s.dz);
      const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
      poles.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.04, 6, false), mats.carvedTimber));

      const bell = new THREE.Mesh(bellGeo, mats.burnishedBrass);
      bell.position.set(p2.x, p2.y - 0.18, p2.z);
      poles.add(bell);

      const gl = this.createSilkLanternUnit(0.18, 0.38, 'garlic', mats.silkAmber, true);
      gl.position.set(p2.x, p2.y - 0.56, p2.z);
      poles.add(gl);

      const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.85, 6), mats.waterReflColumn);
      refl.position.set(p2.x, -(p2.y - 0.56) * 1.08, p2.z);
      refl.renderOrder = 1;
      poles.add(refl);
    }

    this.scene.add(poles);
  }

  /**
   * Wave 13: Moored Dark-Timber Lantern Raft ("Bè Thả Hoa Đăng") beside the Release Pier.
   */
  private buildPierSideLanternRaft(): void {
    const raft = new THREE.Group();
    raft.name = 'PierSideLanternRaft';
    const mats = this.sharedMats!;

    const logGeo = new THREE.CylinderGeometry(0.11, 0.11, 3.6, 8);
    logGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const log = new THREE.Mesh(logGeo, mats.wetPierWood);
      log.position.set(-0.6 + i * 0.24, 0.06, 0);
      raft.add(log);
    }

    const tieGeo = new THREE.BoxGeometry(1.45, 0.06, 0.14);
    for (const tz of [-1.2, 1.2]) {
      const tie = new THREE.Mesh(tieGeo, mats.carvedTimber);
      tie.position.set(0, 0.16, tz);
      raft.add(tie);
    }

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 3.4, 6), mats.carvedTimber);
    pole.position.set(0.45, 0.24, 0.1);
    pole.rotation.x = Math.PI / 2 - 0.14;
    pole.rotation.z = 0.08;
    raft.add(pole);

    const spareGeo = createHoaDangGeometry();
    for (const [lx, lz] of [[-0.25, -0.55], [0.22, -0.45], [-0.12, 0.05], [0.28, 0.25], [-0.20, 0.65]]) {
      const l = new THREE.Mesh(spareGeo, mats.silkIvory);
      l.position.set(lx, 0.18, lz);
      l.scale.setScalar(0.54);
      raft.add(l);
    }

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.85, 5), mats.burnishedBrass);
    post.position.set(0, 0.56, -1.55);
    raft.add(post);

    const orb = this.createSilkLanternUnit(0.14, 0.30, 'pumpkin', mats.silkAmber, true);
    orb.position.set(0, 0.98, -1.55);
    raft.add(orb);

    const orbRefl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.65, 6), mats.waterReflColumn);
    orbRefl.position.set(0, -1.08, -1.55);
    orbRefl.renderOrder = 1;
    raft.add(orbRefl);

    raft.position.set(5.6, 0.02, 18.2);
    raft.rotation.y = -0.18;
    this.scene.add(raft);
    this.mooredRaft = raft;
  }

  /**
   * Wave 9: Ornate Pier Wish Shrine Archway ("Cổng Chào Bến Hoa Đăng"), hanging bronze wish bell,
   * curved upturned Vietnamese pagoda eaves, and illuminated lantern-prep table at z = 27.6.
   */
  private buildPierWishShrine(): void {
    const shrine = new THREE.Group();
    shrine.name = 'PierWishShrine';
    const mats = this.sharedMats!;

    const colGeo = new THREE.CylinderGeometry(0.16, 0.20, 4.15, 10);
    const baseGeo = new THREE.CylinderGeometry(0.30, 0.36, 0.36, 8);
    for (const sx of [-3.65, 3.65]) {
      const base = new THREE.Mesh(baseGeo, mats.stoneMasonry);
      base.position.set(sx, 0.62, 27.6);
      shrine.add(base);

      const col = new THREE.Mesh(colGeo, mats.carvedTimber);
      col.position.set(sx, 2.52, 27.6);
      shrine.add(col);
    }

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.26, 0.36), mats.carvedTimber);
    lintel.position.set(0, 4.25, 27.6);
    shrine.add(lintel);

    this.addGatewayRoofWithTimberSoffit(shrine, 9.8, 2.05, 7.5, 0.32, 1.24, 0.38, 4.35, 27.6, 11);

    const bellCord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.48, 5), mats.burnishedBrass);
    bellCord.position.set(0, 3.92, 27.6);
    shrine.add(bellCord);

    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.26, 0.38, 10), mats.burnishedBrass);
    bell.position.set(0, 3.52, 27.6);
    shrine.add(bell);

    for (const sx of [-2.75, 2.75]) {
      const gl = this.createSilkLanternUnit(0.22, 0.48, 'garlic', mats.silkCrimson, true);
      gl.position.set(sx, 3.68, 27.6);
      shrine.add(gl);
    }

    // Wooden lantern-preparation table (x = -2.2, z = 25.8)
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 0.82), mats.wetPierWood);
    tableTop.position.set(-2.2, 1.18, 25.8);
    shrine.add(tableTop);

    const legGeo = new THREE.CylinderGeometry(0.04, 0.045, 0.68, 6);
    for (const dx of [-0.62, 0.62]) {
      for (const dz of [-0.28, 0.28]) {
        const leg = new THREE.Mesh(legGeo, mats.carvedTimber);
        leg.position.set(-2.2 + dx, 0.82, 25.8 + dz);
        shrine.add(leg);
      }
    }

    for (const [dx, mat] of [[-0.40, mats.silkAmber], [0.12, mats.silkIvory]] as const) {
      const sp = this.createSilkLanternUnit(0.18, 0.38, 'cylinder', mat, false);
      sp.position.set(-2.2 + dx, 1.44, 25.8);
      shrine.add(sp);
    }
    const lamp = this.createSilkLanternUnit(0.10, 0.20, 'pumpkin', mats.silkGold, true);
    lamp.position.set(-1.68, 1.32, 25.8);
    shrine.add(lamp);

    this.scene.add(shrine);
  }

  /**
   * Wave 16: Wooden Wishing-Card Rack ("Giá Treo Thẻ Ước Nguyện").
   */
  private buildPierWishingBoard(): void {
    const board = new THREE.Group();
    board.name = 'PierWishingBoard';
    const mats = this.sharedMats!;

    const plaqueMat = new THREE.MeshStandardMaterial({
      color: '#d99846',
      emissive: '#592808',
      emissiveIntensity: 0.48,
      roughness: 0.6
    });

    const postGeo = new THREE.CylinderGeometry(0.055, 0.06, 2.05, 6);
    for (const dx of [-0.72, 0.72]) {
      const p = new THREE.Mesh(postGeo, mats.carvedTimber);
      p.position.set(dx, 1.48, 0);
      board.add(p);
    }

    const roof = new THREE.Mesh(createVietnameseCurvedRoofGeometry(2.1, 0.85, 1.5, 0.2, 0.45, 0.16, 4, 3), mats.pagodaRoof);
    roof.position.set(0, 2.50, 0);
    board.add(roof);

    const barGeo = new THREE.BoxGeometry(1.42, 0.04, 0.04);
    const cardGeo = new THREE.BoxGeometry(0.14, 0.24, 0.02);
    for (let row = 0; row < 2; row++) {
      const ry = 2.08 - row * 0.44;
      const bar = new THREE.Mesh(barGeo, mats.carvedTimber);
      bar.position.set(0, ry, 0);
      board.add(bar);

      for (let i = 0; i < 6; i++) {
        const card = new THREE.Mesh(cardGeo, plaqueMat);
        card.position.set(-0.52 + i * 0.21, ry - 0.18, 0);
        card.rotation.z = ((i + row) % 3 - 1) * 0.06;
        board.add(card);
      }
    }

    board.position.set(2.35, 0, 25.4);
    board.rotation.y = -0.35;
    this.scene.add(board);
  }

  /**
   * Wave 30: Sculpted Antique-Bronze Lotus Censer ("Lư Hương Sen Đồng") at Release Pier entrance.
   */
  private buildPierTipIncenseBurner(): void {
    const censer = new THREE.Group();
    censer.name = 'PierTipIncenseBurner';
    censer.position.set(0, 0.52, 28.4);
    const mats = this.sharedMats!;

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 0.24, 8), mats.stoneMasonry);
    ped.position.y = 0.12;
    censer.add(ped);

    const tripodParts = createBronzeIncenseTripodParts(0, 0, 0, 0.62);
    if (tripodParts.limestoneParts.length > 0) {
      const stoneMesh = new THREE.Mesh(mergeNormalized(tripodParts.limestoneParts), mats.stoneMasonry);
      stoneMesh.position.y = 0.24;
      censer.add(stoneMesh);
    }
    const tripod = new THREE.Mesh(mergeNormalized(tripodParts.bronzeParts), mats.burnishedBrass);
    tripod.position.y = 0.24;
    censer.add(tripod);
    if (tripodParts.goldParts.length > 0) {
      const goldTrim = new THREE.Mesh(mergeNormalized(tripodParts.goldParts), mats.silkGold);
      goldTrim.position.y = 0.24;
      censer.add(goldTrim);
    }

    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 10), mats.silkGold);
    glow.position.y = 0.68;
    censer.add(glow);

    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 12), mats.halo);
    halo.position.y = 0.72;
    halo.renderOrder = 4;
    censer.add(halo);

    this.scene.add(censer);
  }

  /**
   * Wave 31: Twin Tall Hexagonal Lantern Posts flanking the Release Pier rear entry.
   */
  private buildPierEntranceLanternPosts(): void {
    const group = new THREE.Group();
    group.name = 'PierEntranceLanternPosts';
    const mats = this.sharedMats!;

    const colGeo = new THREE.CylinderGeometry(0.14, 0.18, 2.85, 6);
    const chamberGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.46, 6);
    const roofGeo = new THREE.ConeGeometry(0.48, 0.34, 6);

    for (const px of [-4.4, 4.4]) {
      const col = new THREE.Mesh(colGeo, mats.carvedTimber);
      col.position.set(px, 1.35, 28.8);
      group.add(col);

      const ch = new THREE.Mesh(chamberGeo, mats.silkAmber);
      ch.position.set(px, 2.95, 28.8);
      group.add(ch);

      const rf = new THREE.Mesh(roofGeo, mats.burnishedBrass);
      rf.position.set(px, 3.34, 28.8);
      group.add(rf);

      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 6), mats.halo);
      halo.position.set(px, 2.95, 28.8);
      halo.renderOrder = 4;
      group.add(halo);

      const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.14, 0.95, 6), mats.waterReflColumn);
      refl.position.set(px, -3.15, 28.8);
      refl.renderOrder = 1;
      group.add(refl);
    }

    this.scene.add(group);
  }

  /**
   * Wave 32: Twin Crafted Wooden Viewing Benches on the Release Pier.
   */
  private buildPierViewingBenches(): void {
    const benches = new THREE.Group();
    benches.name = 'PierViewingBenches';
    const mats = this.sharedMats!;

    const seatGeo = new THREE.BoxGeometry(0.58, 0.08, 2.45);
    const backGeo = new THREE.BoxGeometry(0.08, 0.38, 2.45);
    const legGeo = new THREE.BoxGeometry(0.48, 0.42, 0.10);

    for (const bx of [-3.1, 3.1]) {
      const seat = new THREE.Mesh(seatGeo, mats.wetPierWood);
      seat.position.set(bx, 0.94, 22.0);
      benches.add(seat);

      const backrest = new THREE.Mesh(backGeo, mats.carvedTimber);
      backrest.position.set(bx + (bx < 0 ? -0.24 : 0.24), 1.15, 22.0);
      benches.add(backrest);

      for (const dz of [-0.95, 0.95]) {
        const leg = new THREE.Mesh(legGeo, mats.carvedTimber);
        leg.position.set(bx, 0.72, 22.0 + dz);
        benches.add(leg);
      }

      const cup = this.createSilkLanternUnit(0.08, 0.16, 'pumpkin', mats.silkGold, true);
      cup.position.set(bx, 1.08, 20.95);
      benches.add(cup);
    }

    this.scene.add(benches);
  }

  /**
   * Wave 6: Curved Dark-Basalt Stepping-Stone Lantern Path connecting the Release Pier's
   * left water-edge toward the Moon Bridge, flanked by 6 miniature stone water-lanterns.
   */
  private buildSteppingStoneLanternPath(): void {
    const pathGroup = new THREE.Group();
    pathGroup.name = 'SteppingStoneLanternPath';

    const basaltMat = new THREE.MeshStandardMaterial({
      color: '#151418',
      roughness: 0.9,
      metalness: 0.06
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#8f5a20',
      roughness: 0.45,
      metalness: 0.72
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffa434' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const stoneGeo = new THREE.CylinderGeometry(0.68, 0.78, 0.24, 7);
    const lanternPostGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.78, 6);
    const lanternFireGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.22, 6);
    const lanternCapGeo = new THREE.ConeGeometry(0.28, 0.22, 6);

    const stoneCount = 16;
    for (let i = 0; i < stoneCount; i++) {
      const t = i / (stoneCount - 1);
      // Graceful S-curve from (-4.6, 13.8) seamlessly onto the Moon Bridge East abutment (-17.0, -17.8)
      const x = -4.6 - t * 12.4 + Math.sin(t * Math.PI) * -2.2;
      const z = 13.8 - t * 31.6;

      const stone = new THREE.Mesh(stoneGeo, basaltMat);
      stone.position.set(x, -0.02, z);
      stone.scale.set(1.0 + (i % 3) * 0.1, 1, 0.85 + ((i + 1) % 2) * 0.18);
      stone.rotation.y = i * 0.85;
      pathGroup.add(stone);

      // Place miniature stone water-lanterns alternating along the stepping-stone edge
      if (i % 2 === 1 && i < 14) {
        const side = i % 4 === 1 ? -1.35 : 1.35;
        const lx = x + side;
        const lz = z;

        const post = new THREE.Mesh(lanternPostGeo, basaltMat);
        post.position.set(lx, 0.18, lz);
        pathGroup.add(post);

        const fire = new THREE.Mesh(lanternFireGeo, glowMat);
        fire.position.set(lx, 0.68, lz);
        pathGroup.add(fire);

        const cap = new THREE.Mesh(lanternCapGeo, brassMat);
        cap.position.set(lx, 0.90, lz);
        pathGroup.add(cap);

        const fireRefl = new THREE.Mesh(lanternFireGeo, reflMat);
        fireRefl.position.set(lx, -0.76, lz);
        fireRefl.scale.set(1.15, 1.8, 1.15);
        fireRefl.renderOrder = 1;
        pathGroup.add(fireRefl);
      }
    }

    // Curved basalt stepping-stone & timber footbridge spurs connecting Release Pier (±4.5, 18)
    // seamlessly to LanternWorkshopRaft (-19.0, 18) and TeaHouseBoatRaft (+19.0, 18)
    for (const side of [-1, 1]) {
      const spurCount = 11;
      for (let i = 0; i < spurCount; i++) {
        const t = i / (spurCount - 1);
        const sx = side * (4.6 + t * 14.4);
        const sz = 18.0 + Math.sin(t * Math.PI) * 1.15;
        const stone = new THREE.Mesh(stoneGeo, basaltMat);
        stone.position.set(sx, 0.0, sz);
        stone.scale.set(1.08, 1.0, 0.96);
        stone.rotation.y = i * 0.72;
        pathGroup.add(stone);

        if (i === 3 || i === 7) {
          const lx = sx;
          const lz = sz - 1.05;
          const post = new THREE.Mesh(lanternPostGeo, basaltMat);
          post.position.set(lx, 0.18, lz);
          pathGroup.add(post);

          const fire = new THREE.Mesh(lanternFireGeo, glowMat);
          fire.position.set(lx, 0.68, lz);
          pathGroup.add(fire);

          const cap = new THREE.Mesh(lanternCapGeo, brassMat);
          cap.position.set(lx, 0.90, lz);
          pathGroup.add(cap);

          const fireRefl = new THREE.Mesh(lanternFireGeo, reflMat);
          fireRefl.position.set(lx, -0.76, lz);
          fireRefl.scale.set(1.15, 1.8, 1.15);
          fireRefl.renderOrder = 1;
          pathGroup.add(fireRefl);
        }
      }
    }

    this.scene.add(pathGroup);
  }

  /**
   * Wave 14: Right-side curved 8-stone dark basalt stepping-stone path leading from the Release
   * Pier toward the Grand Lotus Altar (+14, -4), flanked by 4 miniature stone water lanterns.
   */
  private buildAltarSteppingStones(): void {
    const group = new THREE.Group();
    group.name = 'AltarSteppingStones';

    const basaltMat = new THREE.MeshStandardMaterial({ color: '#151418', roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#8f5a20', roughness: 0.45, metalness: 0.72 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffa434' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const stoneGeo = new THREE.CylinderGeometry(0.62, 0.72, 0.22, 7);
    const postGeo = new THREE.CylinderGeometry(0.12, 0.16, 0.72, 6);
    const fireGeo = new THREE.CylinderGeometry(0.10, 0.10, 0.20, 6);
    const capGeo = new THREE.ConeGeometry(0.24, 0.20, 6);

    const stoneCount = 10;
    for (let i = 0; i < stoneCount; i++) {
      const t = i / (stoneCount - 1);
      const x = 4.6 + t * 8.1 + Math.sin(t * Math.PI) * 1.4;
      const z = 13.2 - t * 15.6;

      const stone = new THREE.Mesh(stoneGeo, basaltMat);
      stone.position.set(x, -0.02, z);
      stone.rotation.y = i * 0.9;
      group.add(stone);

      if (i % 2 === 1) {
        const side = i % 4 === 1 ? 1.25 : -1.25;
        const lx = x + side;

        const post = new THREE.Mesh(postGeo, basaltMat);
        post.position.set(lx, 0.16, z);
        group.add(post);

        const fire = new THREE.Mesh(fireGeo, glowMat);
        fire.position.set(lx, 0.62, z);
        group.add(fire);

        const cap = new THREE.Mesh(capGeo, brassMat);
        cap.position.set(lx, 0.82, z);
        group.add(cap);

        const refl = new THREE.Mesh(fireGeo, reflMat);
        refl.position.set(lx, -0.70, z);
        refl.scale.set(1.12, 1.75, 1.12);
        refl.renderOrder = 1;
        group.add(refl);
      }
    }

    this.scene.add(group);
  }

  /**
   * Wave 14: 2 Poetic Oiled-Paper Umbrella Lantern Floats ("Ô Giấy Dầu Hoa Đăng")
   * Glowing warm amber oiled-paper parasols tilted over floating lotus cradles at [-12, 12] & [18, -16].
   */
  private buildPaperUmbrellaRafts(): void {
    this.umbrellaRafts = [];
    const root = new THREE.Group();
    root.name = 'PaperUmbrellaRafts';
    const mats = this.sharedMats!;

    const specs: Array<[number, number, number]> = [
      [-12, 12, 0.7],
      [18, -16, 3.2]
    ];

    const stoneShoalGeo = new THREE.CylinderGeometry(1.45, 1.82, 0.42, 9);
    const baseGeo = new THREE.CylinderGeometry(1.26, 1.38, 0.20, 10);
    const standGeo = new THREE.CylinderGeometry(0.14, 0.22, 0.28, 8);
    const poleGeo = new THREE.CylinderGeometry(0.032, 0.04, 1.62, 6);
    const canopyGeo = new THREE.ConeGeometry(1.18, 0.38, 12, 1, true);
    const lotusGeo = createHoaDangGeometry();

    for (const [ux, uz, phase] of specs) {
      const g = new THREE.Group();

      // Grounded mossy stone & timber pontoon platform so parasol never floats above water
      const shoal = new THREE.Mesh(stoneShoalGeo, mats.mossyRock);
      shoal.position.y = -0.06;
      g.add(shoal);
      this.addMossyRockFoundation(g, 0, 0, 1.38, 5, Math.round((ux + 40) * 17 + phase * 10));

      const base = new THREE.Mesh(baseGeo, mats.wetPierWood);
      base.position.y = 0.14;
      g.add(base);

      const stand = new THREE.Mesh(standGeo, mats.stoneMasonry);
      stand.position.y = 0.34;
      g.add(stand);

      const pole = new THREE.Mesh(poleGeo, mats.carvedTimber);
      pole.position.set(-0.06, 1.06, 0);
      pole.rotation.z = 0.14;
      g.add(pole);

      const canopy = new THREE.Mesh(canopyGeo, mats.parasol);
      canopy.position.set(-0.17, 1.86, 0);
      canopy.rotation.z = 0.14;
      g.add(canopy);

      const core = this.createSilkLanternUnit(0.14, 0.28, 'pumpkin', mats.silkAmber, true);
      core.position.set(-0.12, 1.48, 0);
      g.add(core);

      for (let li = 0; li < 3; li++) {
        const ang = (li / 3) * Math.PI * 2 + 0.4;
        const l = new THREE.Mesh(lotusGeo, li === 1 ? mats.silkCrimson : mats.silkIvory);
        l.position.set(Math.cos(ang) * 0.78, 0.25, Math.sin(ang) * 0.78);
        l.scale.setScalar(0.55);
        g.add(l);
      }

      const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.18, 0.95, 8), mats.waterReflColumn);
      refl.position.set(-0.12, -1.35, 0);
      refl.renderOrder = 1;
      g.add(refl);

      g.position.set(ux, 0.02, uz);
      root.add(g);
      this.umbrellaRafts.push({ group: g, phase });
    }

    this.scene.add(root);
  }

  /**
   * Wave 8: Ceremonial Floating Grand Lotus Altar ("Đài Sen Hoa Đăng") at x = +14, z = -4
   * Sculpted octagonal stone & carved timber island plinth, mossy shoreline boulders,
   * shaded cupped lotus petals, antique bronze incense tripod & subtle water reflection.
   */
  private buildFloatingLotusAltar(): void {
    const altar = new THREE.Group();
    altar.name = 'FloatingLotusAltar';
    const mats = this.sharedMats!;

    // Octagonal stone masonry foundation + carved wet timber deck (grounded cleanly into water)
    const stonePlinth = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 3.05, 0.95, 8), mats.stoneMasonry);
    stonePlinth.position.y = -0.32;
    altar.add(stonePlinth);

    const raft = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.65, 0.22, 8), mats.wetPierWood);
    raft.position.y = 0.16;
    altar.add(raft);

    // Subtle sculpted glowing lotus flowers circling the platform rim (replaces spiky orange cones)
    const lotusGeo = createHoaDangGeometry();
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const l = new THREE.Mesh(lotusGeo, i % 2 === 0 ? mats.silkAmber : mats.silkCrimson);
      l.position.set(Math.cos(ang) * 1.85, 0.26, Math.sin(ang) * 1.85);
      l.scale.setScalar(0.85);
      altar.add(l);
    }

    // Central stone lotus pedestal & sculpted bronze incense tripod
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.05, 0.42, 8), mats.stoneMasonry);
    ped.position.y = 0.42;
    altar.add(ped);

    const tripodParts = createBronzeIncenseTripodParts(0, 0, 0, 0.85);
    if (tripodParts.limestoneParts.length > 0) {
      const stoneMesh = new THREE.Mesh(mergeNormalized(tripodParts.limestoneParts), mats.stoneMasonry);
      stoneMesh.position.y = 0.62;
      altar.add(stoneMesh);
    }
    const tripod = new THREE.Mesh(mergeNormalized(tripodParts.bronzeParts), mats.burnishedBrass);
    tripod.position.y = 0.62;
    altar.add(tripod);
    if (tripodParts.goldParts.length > 0) {
      const goldTrim = new THREE.Mesh(mergeNormalized(tripodParts.goldParts), mats.silkGold);
      goldTrim.position.y = 0.62;
      altar.add(goldTrim);
    }

    const coreLantern = this.createSilkLanternUnit(0.24, 0.46, 'garlic', mats.silkGold, true);
    coreLantern.position.y = 1.56;
    altar.add(coreLantern);

    // 6 perimeter brass candle lanterns
    const cupGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.22, 6);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const cx = Math.cos(ang) * 1.32;
      const cz = Math.sin(ang) * 1.32;

      const cup = new THREE.Mesh(cupGeo, mats.burnishedBrass);
      cup.position.set(cx, 0.34, cz);
      altar.add(cup);

      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.18, 6), mats.silkIvory);
      fl.position.set(cx, 0.52, cz);
      altar.add(fl);
    }

    const altarRefl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.72, 1.45, 8), mats.waterReflColumn);
    altarRefl.position.y = -0.95;
    altarRefl.renderOrder = 1;
    altar.add(altarRefl);

    const altarLight = new THREE.PointLight('#ff9d2e', 4.5, 22, 1.3);
    altarLight.position.set(0, 1.8, 0);
    altarLight.userData.baseIntensity = 4.5;
    altar.add(altarLight);
    this.warmLights.push(altarLight);

    altar.position.set(14, 0.02, -4);
    this.scene.add(altar);
    this.lotusAltar = altar;
  }

  /**
   * Wave 17: Intimate Halo of 12 Glowing Lotus Hoa Đăng orbiting serenely around the
   * Grand Lotus Altar (x = +14, z = -4), with mirrored underwater reflections.
   */
  private buildAltarLotusHalo(): void {
    const count = 12;
    const baseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const r = 3.8 + (i % 2) * 1.4;
      basePosArr[i * 4 + 0] = 14.0;
      basePosArr[i * 4 + 1] = r;
      basePosArr[i * 4 + 2] = -4.0;
      basePosArr[i * 4 + 3] = 0.065;

      paramsArr[i * 4 + 0] = ang;
      paramsArr[i * 4 + 1] = 0.85 + (i % 3) * 0.15;
      paramsArr[i * 4 + 2] = (i % 3) * 0.45;
      paramsArr[i * 4 + 3] = ang;
    }

    const identity = new THREE.Matrix4();
    const makeHalo = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.altarHaloReflMat = mat;
      } else {
        this.altarHaloMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'AltarLotusHaloRefls' : 'AltarLotusHalo';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeHalo(true));
    this.scene.add(makeHalo(false));
    baseGeo.dispose();
  }

  /**
   * Wave 18: 24 Sculpted Glowing Lotus-Bud Lanterns ("Nụ Sen Hoa Đăng") bobbing quietly
   * around the Hexagonal Water Pavilion (-36, -18) & Water Gate (+28, -22), with reflections.
   */
  private buildFloatingLotusBuds(): void {
    const count = 24;
    const rng = mulberry32(18182026);
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.28, 0.01),
      new THREE.Vector2(0.22, 0.08),
      new THREE.Vector2(0.18, 0.22),
      new THREE.Vector2(0.11, 0.36),
      new THREE.Vector2(0.01, 0.44)
    ];
    const budGeo = new THREE.LatheGeometry(pts, 7);
    budGeo.computeVertexNormals();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const nearPav = i < 12;
      const cx = nearPav ? -36.0 : 28.0;
      const cz = nearPav ? -18.0 : -22.0;
      const ang = ((i % 12) / 12) * Math.PI * 2 + rng() * 0.25;
      const rad = 6.2 + rng() * 5.8;

      basePosArr[i * 4 + 0] = cx + Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 0.45 + rng() * 0.85;
      basePosArr[i * 4 + 2] = cz + Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 0.04 + rng() * 0.05;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.85 + rng() * 0.45;
      paramsArr[i * 4 + 2] = 0.45 + rng() * 0.35; // warm lotus-rose & amber
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeBuds = (isReflection: boolean): THREE.InstancedMesh => {
      const g = budGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.lotusBudReflMat = mat;
      } else {
        this.lotusBudMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FloatingLotusBudRefls' : 'FloatingLotusBuds';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeBuds(true));
    this.scene.add(makeBuds(false));
    budGeo.dispose();
  }

  /**
   * Wave 21: 24 Five-Pointed Star-Lotus Floating Lanterns ("Hoa Đăng Hình Sao") drifting
   * gently across the outer mid-water (rad = 18..56m), with mirrored underwater reflections.
   */
  private buildStarLotusHoaDang(): void {
    const count = 24;
    const rng = mulberry32(21212026);
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.01, 0.01),
      new THREE.Vector2(0.36, 0.02),
      new THREE.Vector2(0.28, 0.14),
      new THREE.Vector2(0.16, 0.24),
      new THREE.Vector2(0.04, 0.28)
    ];
    const starGeo = new THREE.LatheGeometry(pts, 5);
    starGeo.computeVertexNormals();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + rng() * 0.2;
      const rad = 18 + rng() * 38;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 0.65 + rng() * 1.4;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 8;
      basePosArr[i * 4 + 3] = 0.045 + rng() * 0.055;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.9 + rng() * 0.5;
      paramsArr[i * 4 + 2] = rng() * 0.4; // rich gold-amber star paper
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeStars = (isReflection: boolean): THREE.InstancedMesh => {
      const g = starGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.starHoaDangReflMat = mat;
      } else {
        this.starHoaDangMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'StarLotusHoaDangRefls' : 'StarLotusHoaDang';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeStars(true));
    this.scene.add(makeStars(false));
    starGeo.dispose();
  }

  /**
   * Wave 23: 60 Distant Horizon Floating Hoa Đăng + 60 Mirrored Reflections forming a seamless
   * glittering ribbon of candlelight across z = -56 .. -68 toward the festival shoreline.
   */
  private buildHorizonFloatingHoaDang(): void {
    const count = 60;
    const rng = mulberry32(23232026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const t = (rng() - 0.5) * 2;
      basePosArr[i * 4 + 0] = t * 66;
      basePosArr[i * 4 + 1] = 0.5 + rng() * 1.1;
      basePosArr[i * 4 + 2] = -56 - rng() * 12 - Math.abs(t) * 6;
      basePosArr[i * 4 + 3] = 0.03 + rng() * 0.04;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.72 + rng() * 0.45;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeBand = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.horizonHoaDangReflMat = mat;
      } else {
        this.horizonHoaDangMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'HorizonFloatingHoaDangRefls' : 'HorizonFloatingHoaDang';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeBand(true));
    this.scene.add(makeBand(false));
    baseGeo.dispose();
  }

  /**
   * Wave 25: 80 Petite Inner-Sanctuary Rose-Amber Hoa Đăng + 80 Underwater Reflections
   * Enriching the central reflection mirror (r = 10..34m, clear of pier).
   */
  private buildInnerSanctuaryHoaDang(): void {
    const count = 80;
    const rng = mulberry32(25252026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      let x: number;
      let z: number;
      do {
        const ang = rng() * Math.PI * 2;
        const rad = 10 + rng() * 24;
        x = Math.cos(ang) * rad;
        z = Math.sin(ang) * rad - 4;
      } while (Math.abs(x) <= 5.5 && z >= 12.5 && z <= 31.5);

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.45 + rng() * 1.05;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = 0.04 + rng() * 0.05;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.56 + rng() * 0.34;
      paramsArr[i * 4 + 2] = 0.25 + rng() * 0.55;
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeInner = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.innerHoaDangReflMat = mat;
      } else {
        this.innerHoaDangMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'InnerSanctuaryHoaDangRefls' : 'InnerSanctuaryHoaDang';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeInner(true));
    this.scene.add(makeInner(false));
    baseGeo.dispose();
  }

  /**
   * Wave 27: 48 Rear-Sanctuary Lotus Hoa Đăng + 48 Reflections filling the 360-degree
   * mirror water behind the Release Pier (z = 16 .. 56, clear of the wooden pier).
   */
  private buildRearSanctuaryHoaDang(): void {
    const count = 48;
    const rng = mulberry32(27272026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      let x: number;
      let z: number;
      do {
        x = (rng() - 0.5) * 76.0;
        z = 16.0 + rng() * 40.0;
      } while (Math.abs(x) <= 6.2 && z <= 32.0);

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.5 + rng() * 1.1;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = 0.035 + rng() * 0.045;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.65 + rng() * 0.42;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeRear = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.rearHoaDangReflMat = mat;
      } else {
        this.rearHoaDangMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'RearSanctuaryHoaDangRefls' : 'RearSanctuaryHoaDang';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeRear(true));
    this.scene.add(makeRear(false));
    baseGeo.dispose();
  }

  /**
   * Wave 31: 24 Delicate Rear-Sanctuary Lotus Buds + 24 Reflections drifting quietly around
   * the Lantern Workshop (-22, 18) & Tea-House Raft (+22, 18).
   */
  private buildRearLotusBuds(): void {
    const count = 24;
    const rng = mulberry32(310088);
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(0.26, 0.01),
      new THREE.Vector2(0.20, 0.08),
      new THREE.Vector2(0.16, 0.20),
      new THREE.Vector2(0.09, 0.34),
      new THREE.Vector2(0.01, 0.42)
    ];
    const budGeo = new THREE.LatheGeometry(pts, 7);
    budGeo.computeVertexNormals();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const cx = i < 12 ? -22.0 : 22.0;
      const ang = ((i % 12) / 12) * Math.PI * 2 + rng() * 0.25;
      const rad = 5.4 + rng() * 5.2;
      basePosArr[i * 4 + 0] = cx + Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 0.4 + rng() * 0.75;
      basePosArr[i * 4 + 2] = 18.0 + Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 0.035 + rng() * 0.04;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.78 + rng() * 0.42;
      paramsArr[i * 4 + 2] = 0.4 + rng() * 0.4;
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeRB = (isReflection: boolean): THREE.InstancedMesh => {
      const g = budGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.rearBudReflMat = mat;
      } else {
        this.rearBudMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'RearLotusBudRefls' : 'RearLotusBuds';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeRB(true));
    this.scene.add(makeRB(false));
    budGeo.dispose();
  }

  /**
   * Wave 33: 20 Meditative Floating Lotus Lanterns + 20 Reflections orbiting quietly around
   * the Quiet Lotus Shrine Islet (-46, -12) & Water Bell Shrine (+34, -6).
   */
  private buildOuterLotusLanternRings(): void {
    const count = 20;
    const baseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const atShrine = i < 10;
      const idx = i % 10;
      const ang = (idx / 10) * Math.PI * 2;
      basePosArr[i * 4 + 0] = atShrine ? -46.0 : 34.0;
      basePosArr[i * 4 + 1] = 6.2 + (idx % 2) * 2.4;
      basePosArr[i * 4 + 2] = atShrine ? -12.0 : -6.0;
      basePosArr[i * 4 + 3] = atShrine ? 0.045 : -0.045;

      paramsArr[i * 4 + 0] = ang;
      paramsArr[i * 4 + 1] = 0.8 + (idx % 3) * 0.14;
      paramsArr[i * 4 + 2] = (idx % 3) * 0.42;
      paramsArr[i * 4 + 3] = ang;
    }

    const identity = new THREE.Matrix4();
    const makeRing = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.outerLotusRingReflMat = mat;
      } else {
        this.outerLotusRingMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'OuterLotusLanternRingRefls' : 'OuterLotusLanternRings';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeRing(true));
    this.scene.add(makeRing(false));
    baseGeo.dispose();
  }

  /**
   * Wave 9: 36 curling golden-lit incense smoke wisps rising gently from the Grand Lotus Altar
   * bronze tripod (x = +14, z = -4) and the Pier Wish Table (x = -2.2, z = 25.8).
   */
  private buildAltarIncenseSmoke(): void {
    const count = 36;
    const rng = mulberry32(60602026);
    const originArr = new Float32Array(count * 4);
    const smokeArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const onAltar = i < 24;
      originArr[i * 4 + 0] = onAltar ? 14.0 + (rng() - 0.5) * 0.24 : -1.68 + (rng() - 0.5) * 0.12;
      originArr[i * 4 + 1] = onAltar ? 1.52 : 1.38;
      originArr[i * 4 + 2] = onAltar ? -4.0 + (rng() - 0.5) * 0.24 : 25.8 + (rng() - 0.5) * 0.12;
      originArr[i * 4 + 3] = rng(); // phase 0..1

      smokeArr[i * 2 + 0] = 0.08 + rng() * 0.06; // riseSpeed
      smokeArr[i * 2 + 1] = onAltar ? 0.55 + rng() * 0.45 : 0.32 + rng() * 0.28;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(originArr, 4));
    quad.setAttribute('aSmoke', new THREE.InstancedBufferAttribute(smokeArr, 2));

    this.incenseSmokeMaterial = createIncenseSmokeMaterial();
    const smokeInst = new THREE.InstancedMesh(quad, this.incenseSmokeMaterial, count);
    smokeInst.name = 'AltarIncenseSmoke';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) smokeInst.setMatrixAt(i, identity);
    smokeInst.instanceMatrix.needsUpdate = true;
    smokeInst.frustumCulled = false;
    smokeInst.renderOrder = 4;
    this.scene.add(smokeInst);
  }

  /**
   * Wave 3: Arched Dark-Wood Moon Bridge ("Cầu Nguyệt Kiều") & Hexagonal Water Pavilion ("Thủy Tạ Đêm Hoa Đăng")
   * Positioned gracefully on the left midground (x = -17 .. -41, z = -18) so the central lantern-release
   * horizon remains wide open, while adding a dramatic silhouetted reflection and 19 swaying silk-and-brass
   * hanging lanterns mirrored in the pitch-black water.
   */
  private buildMoonBridgeAndPavilion(): void {
    const complexGroup = new THREE.Group();
    complexGroup.name = 'MoonBridgeAndPavilion';
    const mats = this.sharedMats!;

    const bridgeZ = -18.0;
    const bridgeCenterX = -24.0;
    const halfSpan = 7.0;
    const archHeight = 2.4;

    const getArchY = (x: number): number => {
      const t = (x - bridgeCenterX) / halfSpan;
      return 0.45 + Math.max(0, Math.cos(t * Math.PI * 0.5)) * archHeight;
    };

    // 1. Arched Moon Bridge wet teak deck planks (25 stepped slats following cosine arch)
    const plankGeo = new THREE.BoxGeometry(0.62, 0.12, 3.4);
    for (let i = 0; i <= 24; i++) {
      const x = bridgeCenterX - halfSpan + (i / 24) * (halfSpan * 2);
      const y = getArchY(x);
      const nextY = getArchY(x + 0.15);
      const slope = Math.atan2(nextY - y, 0.15);
      const plank = new THREE.Mesh(plankGeo, mats.wetPierWood);
      plank.position.set(x, y - 0.06, bridgeZ);
      plank.rotation.z = slope;
      complexGroup.add(plank);
    }

    // 2. Curved side arch stringers & railings (North & South edges of bridge)
    const anchorPoints: Array<{ x: number; y: number; z: number; scale: number; tint: number }> = [];
    for (const side of [-1, 1]) {
      const rz = bridgeZ + side * 1.62;
      const deckPts: THREE.Vector3[] = [];
      const railPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 16; i++) {
        const x = bridgeCenterX - halfSpan + (i / 16) * (halfSpan * 2);
        const y = getArchY(x);
        deckPts.push(new THREE.Vector3(x, y - 0.16, rz));
        railPts.push(new THREE.Vector3(x, y + 0.92, rz));
      }
      const stringerCurve = new THREE.CatmullRomCurve3(deckPts);
      const railCurve = new THREE.CatmullRomCurve3(railPts);
      complexGroup.add(new THREE.Mesh(new THREE.TubeGeometry(stringerCurve, 20, 0.11, 6, false), mats.carvedTimber));
      complexGroup.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 20, 0.065, 6, false), mats.carvedTimber));

      const postGeo = new THREE.CylinderGeometry(0.055, 0.065, 1.05, 6);
      const finialGeo = new THREE.SphereGeometry(0.085, 8, 6);
      for (let i = 0; i <= 8; i++) {
        const x = bridgeCenterX - halfSpan + (i / 8) * (halfSpan * 2);
        const y = getArchY(x);
        const post = new THREE.Mesh(postGeo, mats.carvedTimber);
        post.position.set(x, y + 0.45, rz);
        complexGroup.add(post);

        const finial = new THREE.Mesh(finialGeo, mats.burnishedBrass);
        finial.position.set(x, y + 1.04, rz);
        complexGroup.add(finial);

        if (i === 1 || i === 3 || i === 5 || i === 7) {
          anchorPoints.push({
            x,
            y: y + 0.85,
            z: rz + side * 0.24,
            scale: 0.72,
            tint: i % 4 === 1 ? 0.15 : 0.75
          });
        }
      }
    }

    // Bridge stone abutments & submerged pilings grounded below water
    const pilingGeo = new THREE.CylinderGeometry(0.16, 0.19, 3.2, 7);
    const collarGeo = new THREE.CylinderGeometry(0.32, 0.42, 0.65, 7);
    for (const px of [bridgeCenterX - halfSpan + 0.6, bridgeCenterX + halfSpan - 0.6]) {
      for (const pz of [bridgeZ - 1.35, bridgeZ + 1.35]) {
        const piling = new THREE.Mesh(pilingGeo, mats.carvedTimber);
        piling.position.set(px, -0.25, pz);
        complexGroup.add(piling);

        const collar = new THREE.Mesh(collarGeo, mats.stoneMasonry);
        collar.position.set(px, 0.05, pz);
        complexGroup.add(collar);
      }
    }

    // 3. Hexagonal Water Pavilion ("Thủy Tạ") at x = -36, z = -18 on stepped stone plinth
    const pavX = -36.0;
    const pavZ = bridgeZ;
    const pavDeckY = 0.62;
    const pavRadius = 4.6;

    const pavStoneBase = new THREE.Mesh(new THREE.CylinderGeometry(pavRadius + 0.45, pavRadius + 0.85, 0.95, 6), mats.stoneMasonry);
    pavStoneBase.position.set(pavX, -0.05, pavZ);
    complexGroup.add(pavStoneBase);

    const pavDeck = new THREE.Mesh(new THREE.CylinderGeometry(pavRadius, pavRadius + 0.25, 0.22, 6), mats.wetPierWood);
    pavDeck.position.set(pavX, pavDeckY - 0.11, pavZ);
    complexGroup.add(pavDeck);

    const pillarGeo = new THREE.CylinderGeometry(0.14, 0.16, 3.6, 8);
    const pavPilingGeo = new THREE.CylinderGeometry(0.18, 0.20, 2.2, 7);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const cx = pavX + Math.cos(ang) * (pavRadius - 0.55);
      const cz = pavZ + Math.sin(ang) * (pavRadius - 0.55);

      const piling = new THREE.Mesh(pavPilingGeo, mats.carvedTimber);
      piling.position.set(cx, -0.45, cz);
      complexGroup.add(piling);

      const pillar = new THREE.Mesh(pillarGeo, mats.carvedTimber);
      pillar.position.set(cx, pavDeckY + 1.8, cz);
      complexGroup.add(pillar);

      const ex = pavX + Math.cos(ang) * (pavRadius + 0.55);
      const ez = pavZ + Math.sin(ang) * (pavRadius + 0.55);
      anchorPoints.push({
        x: ex,
        y: pavDeckY + 3.45,
        z: ez,
        scale: 0.85,
        tint: i % 2 === 0 ? 0.1 : 0.85
      });
    }

    // Double-tier curved upturned hexagonal pagoda roof + brass finial
    const lowerRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(pavRadius * 2.45, pavRadius * 2.45, pavRadius * 1.15, pavRadius * 1.15, 1.45, 0.48, 8, 8),
      mats.pagodaRoof
    );
    lowerRoof.position.set(pavX, pavDeckY + 3.65, pavZ);
    lowerRoof.rotation.y = Math.PI / 6;
    complexGroup.add(lowerRoof);

    const upperRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(pavRadius * 1.55, pavRadius * 1.55, 0.35, 0.35, 1.35, 0.34, 6, 6),
      mats.pagodaRoof
    );
    upperRoof.position.set(pavX, pavDeckY + 4.95, pavZ);
    upperRoof.rotation.y = Math.PI / 6;
    complexGroup.add(upperRoof);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.16, 1.05, 8), mats.burnishedBrass);
    spire.position.set(pavX, pavDeckY + 6.65, pavZ);
    complexGroup.add(spire);

    // Central grand hanging lantern inside the pavilion + 4 warm pier hanging lanterns (keeps count = 19 exact!)
    anchorPoints.push({ x: pavX, y: pavDeckY + 3.25, z: pavZ, scale: 1.15, tint: 0.25 });
    for (const [px, pz] of [[-3.95, 14.8], [3.95, 14.8], [-3.95, 19.6], [3.95, 19.6]]) {
      anchorPoints.push({ x: px, y: 1.72, z: pz, scale: 0.62, tint: 0.2 });
    }

    const hCount = anchorPoints.length;
    const hBaseGeo = createBrassLanternGeometry();
    const anchorArr = new Float32Array(hCount * 4);
    const sizeTintArr = new Float32Array(hCount * 2);

    for (let i = 0; i < hCount; i++) {
      const a = anchorPoints[i];
      anchorArr[i * 4 + 0] = a.x;
      anchorArr[i * 4 + 1] = a.y;
      anchorArr[i * 4 + 2] = a.z;
      anchorArr[i * 4 + 3] = i * 1.37;
      sizeTintArr[i * 2 + 0] = a.scale;
      sizeTintArr[i * 2 + 1] = a.tint;
    }

    const identity = new THREE.Matrix4();
    const makeHangingLayer = (isReflection: boolean): THREE.InstancedMesh => {
      const g = hBaseGeo.clone();
      g.setAttribute('aAnchor', new THREE.InstancedBufferAttribute(anchorArr, 4));
      g.setAttribute('aSizeTint', new THREE.InstancedBufferAttribute(sizeTintArr, 2));
      const mat = createHangingLanternMaterial(isReflection);
      if (isReflection) {
        this.hangingLanternReflMaterial = mat;
      } else {
        this.hangingLanternMaterial = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, hCount);
      inst.name = isReflection ? 'HangingLanternReflections' : 'HangingSilkLanterns';
      for (let i = 0; i < hCount; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    complexGroup.add(makeHangingLayer(true));
    complexGroup.add(makeHangingLayer(false));
    hBaseGeo.dispose();

    const pavLight = new THREE.PointLight('#ff9a2e', 5.2, 24, 1.3);
    pavLight.position.set(pavX, pavDeckY + 2.6, pavZ);
    pavLight.userData.baseIntensity = 5.2;
    complexGroup.add(pavLight);
    this.warmLights.push(pavLight);

    this.scene.add(complexGroup);
  }

  /**
   * Wave 18: Intimate Nocturnal Tea-Offering Table, Antique Bronze Singing Bowl & Table Lotus Lantern
   * centered inside the Hexagonal Water Pavilion (x = -36, z = -18, y = 0.62).
   */
  private buildPavilionOfferingTable(): void {
    const table = new THREE.Group();
    table.name = 'PavilionOfferingTable';
    table.position.set(-36.0, 0.62, -18.0);

    const lacquerMat = new THREE.MeshStandardMaterial({ color: '#1a0f0a', roughness: 0.72 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a66e26', roughness: 0.36, metalness: 0.82 });
    const cupMat = new THREE.MeshStandardMaterial({ color: '#d8c4a0', roughness: 0.55 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb84d' });

    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.08, 8), lacquerMat);
    top.position.y = 0.56;
    table.add(top);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.54, 8), lacquerMat);
    ped.position.y = 0.27;
    table.add(ped);

    // Antique bronze singing bowl + striker
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.16, 10), brassMat);
    bowl.position.set(-0.42, 0.68, 0.18);
    table.add(bowl);

    // Twin porcelain tea cups
    const cupGeo = new THREE.CylinderGeometry(0.06, 0.045, 0.08, 7);
    for (const [cx, cz] of [[0.42, 0.24], [0.46, -0.22]]) {
      const cup = new THREE.Mesh(cupGeo, cupMat);
      cup.position.set(cx, 0.64, cz);
      table.add(cup);
    }

    // Warm central lotus table-lantern
    const lantern = new THREE.Mesh(createHoaDangGeometry(), glowMat);
    lantern.position.set(0, 0.60, 0);
    lantern.scale.setScalar(0.68);
    table.add(lantern);

    this.scene.add(table);
  }

  /**
   * Wave 25: Twin Bronze-and-Stone Pagoda Lantern Towers welcoming visitors at the East Entry
   * of the Arched Moon Bridge ([-16.2, -15.4] & [-16.2, -20.6]), with water reflections.
   */
  private buildMoonBridgeLanternTowers(): void {
    const towers = new THREE.Group();
    towers.name = 'MoonBridgeLanternTowers';

    const stoneMat = new THREE.MeshStandardMaterial({ color: '#141318', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#9c6622', roughness: 0.4, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffae3c' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const baseGeo = new THREE.CylinderGeometry(0.32, 0.46, 1.85, 6);
    const chamberGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.44, 6);
    const roofGeo = new THREE.ConeGeometry(0.62, 0.42, 6);

    for (const tz of [-15.4, -20.6]) {
      const g = new THREE.Group();
      const base = new THREE.Mesh(baseGeo, stoneMat);
      base.position.y = 0.52;
      g.add(base);

      const chamber = new THREE.Mesh(chamberGeo, glowMat);
      chamber.position.y = 1.66;
      g.add(chamber);

      const roof = new THREE.Mesh(roofGeo, brassMat);
      roof.position.y = 2.08;
      g.add(roof);

      const refl = new THREE.Mesh(chamberGeo, reflMat);
      refl.position.y = -1.78;
      refl.scale.set(1.18, 1.9, 1.18);
      refl.renderOrder = 1;
      g.add(refl);

      g.position.set(-16.2, 0, tz);
      towers.add(g);
    }

    this.scene.add(towers);
  }

  /**
   * Wave 7: Festive Catenary Silk Lantern Garlands ("Dây Đèn Lồng Nối Bến & Cầu")
   * Run longitudinally along the left & right pier handrails (leaving center view 100% open!)
   * and curving along the Moon Bridge with realistic 3D ribbed Hoi An silk lanterns.
   */
  private buildWaterLanternGarlands(): void {
    const garlandGroup = new THREE.Group();
    garlandGroup.name = 'WaterLanternGarlands';
    const mats = this.sharedMats!;

    const spans: Array<{ p0: THREE.Vector3; p1: THREE.Vector3; sag: number; lanterns: number }> = [
      // Longitudinal garlands along LEFT & RIGHT pier railings (zero obstruction across center vista!)
      { p0: new THREE.Vector3(-3.95, 2.75, 15.2), p1: new THREE.Vector3(-3.95, 2.75, 24.4), sag: 0.35, lanterns: 6 },
      { p0: new THREE.Vector3(3.95, 2.75, 15.2), p1: new THREE.Vector3(3.95, 2.75, 24.4), sag: 0.35, lanterns: 6 },
      // From Moon Bridge arch crown toward Water Pavilion eaves
      { p0: new THREE.Vector3(-24.0, 3.85, -16.4), p1: new THREE.Vector3(-31.8, 4.15, -15.2), sag: 0.62, lanterns: 5 },
      { p0: new THREE.Vector3(-24.0, 3.85, -19.6), p1: new THREE.Vector3(-31.8, 4.15, -20.8), sag: 0.62, lanterns: 5 }
    ];

    const poleGeo = new THREE.CylinderGeometry(0.055, 0.07, 2.6, 8);
    for (const [px, pz] of [[-3.95, 19.6], [3.95, 19.6], [-3.95, 24.4], [3.95, 24.4]]) {
      const p = new THREE.Mesh(poleGeo, mats.carvedTimber);
      p.position.set(px, 1.55, pz);
      garlandGroup.add(p);
    }

    for (const span of spans) {
      const mid = span.p0.clone().lerp(span.p1, 0.5);
      mid.y -= span.sag;
      const curve = new THREE.QuadraticBezierCurve3(span.p0, mid, span.p1);
      garlandGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.018, 5, false), mats.carvedTimber));

      for (let i = 1; i <= span.lanterns; i++) {
        const pt = curve.getPoint(i / (span.lanterns + 1));
        const mat = i % 2 === 0 ? mats.silkCrimson : mats.silkAmber;
        const prof = i % 3 === 0 ? 'garlic' : 'pumpkin';
        const lantern = this.createSilkLanternUnit(0.14, 0.30, prof, mat, true);
        lantern.position.set(pt.x, pt.y - 0.18, pt.z);
        garlandGroup.add(lantern);

        const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.72, 6), mats.waterReflColumn);
        refl.position.set(pt.x, -(pt.y - 0.18) * 1.06, pt.z);
        refl.renderOrder = 1;
        garlandGroup.add(refl);
      }
    }

    this.scene.add(garlandGroup);
  }

  /**
   * Wave 16 (Rebuilt): 2 Grounded Mossy-Rock & Carved-Timber Lantern Shrine Platforms
   * at [-18, -4] & [+20, -10] replacing thin floating half-arch hoops with substantial
   * stone/timber plinths, twin lantern pillars, curved timber eaves, 3D silk lanterns & reflections.
   */
  private buildWaterBambooArches(): void {
    const arches = new THREE.Group();
    arches.name = 'WaterBambooArches';
    const mats = this.sharedMats!;

    const archSpecs: Array<{ x: number; z: number; rotY: number }> = [
      { x: -18, z: -4, rotY: 0.52 },
      { x: 20, z: -10, rotY: -0.48 }
    ];

    const plinthGeo = new THREE.CylinderGeometry(2.15, 2.65, 0.72, 8);
    const deckGeo = new THREE.BoxGeometry(3.4, 0.20, 2.4);
    const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 3.25, 8);
    const lintelGeo = new THREE.BoxGeometry(3.5, 0.22, 0.28);

    for (let idx = 0; idx < archSpecs.length; idx++) {
      const spec = archSpecs[idx];
      const g = new THREE.Group();

      // Grounded stone & mossy boulder islet foundation
      this.addMossyRockFoundation(g, 0, 0, 2.1, 6, 1601 + idx * 97);
      const plinth = new THREE.Mesh(plinthGeo, mats.stoneMasonry);
      plinth.position.y = -0.05;
      g.add(plinth);

      const deck = new THREE.Mesh(deckGeo, mats.wetPierWood);
      deck.position.y = 0.36;
      g.add(deck);

      for (const sx of [-1.25, 1.25]) {
        const post = new THREE.Mesh(postGeo, mats.carvedTimber);
        post.position.set(sx, 1.98, 0);
        g.add(post);
      }

      const lintel = new THREE.Mesh(lintelGeo, mats.carvedTimber);
      lintel.position.set(0, 3.45, 0);
      g.add(lintel);

      const capRoof = new THREE.Mesh(
        createVietnameseCurvedRoofGeometry(4.4, 2.1, 2.6, 0.4, 0.78, 0.24, 6, 4),
        mats.pagodaRoof
      );
      capRoof.position.set(0, 3.58, 0);
      g.add(capRoof);

      // 3 suspended 3D Hoi An silk lanterns + mirrored reflections
      for (const [li, lx] of ([-0.95, 0.0, 0.95] as const).entries()) {
        const l = this.createSilkLanternUnit(0.17, 0.36, li === 1 ? 'garlic' : 'pumpkin', li === 1 ? mats.silkCrimson : mats.silkAmber, true);
        l.position.set(lx, 2.86, 0);
        g.add(l);

        const lr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 1.25, 6), mats.waterReflColumn);
        lr.position.set(lx, -2.86, 0);
        lr.renderOrder = 1;
        g.add(lr);
      }

      g.position.set(spec.x, 0, spec.z);
      g.rotation.y = spec.rotY;
      arches.add(g);
    }

    this.scene.add(arches);
  }

  /**
   * Wave 5: Silhouetted Dark-Lacquer Water Gate ("Thủy Môn Soi Bóng Đêm") on the right midground
   * (x = +28, z = -22, facing toward center water) balancing the left Moon Bridge while keeping
   * the central sky-lantern panorama completely unobstructed. Includes 2 monumental hanging gate
   * lanterns, 2 flanking stone water-lantern pedestals, and mirrored water reflections.
   */
  private buildWaterArchwayGate(): void {
    const gateGroup = new THREE.Group();
    gateGroup.name = 'WaterArchwayGate';
    gateGroup.position.set(28, 0, -22);
    gateGroup.rotation.y = -0.42;
    const mats = this.sharedMats!;

    const colGeo = new THREE.CylinderGeometry(0.28, 0.36, 8.8, 10);
    const collarGeo = new THREE.CylinderGeometry(0.62, 0.78, 1.15, 8);
    for (const sx of [-3.4, 3.4]) {
      const col = new THREE.Mesh(colGeo, mats.carvedTimber);
      col.position.set(sx, 3.4, 0);
      gateGroup.add(col);

      const collar = new THREE.Mesh(collarGeo, mats.stoneMasonry);
      collar.position.set(sx, 0.05, 0);
      gateGroup.add(collar);
    }

    const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.38, 0.44), mats.carvedTimber);
    lowerBeam.position.set(0, 6.2, 0);
    gateGroup.add(lowerBeam);

    const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.44, 0.62), mats.carvedTimber);
    upperBeam.position.set(0, 7.55, 0);
    gateGroup.add(upperBeam);

    // Sweeping upturned curved Vietnamese pagoda gateway roof
    const gateRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(12.2, 2.8, 8.8, 0.6, 1.55, 0.56, 8, 5),
      mats.pagodaRoof
    );
    gateRoof.position.set(0, 7.65, 0);
    gateGroup.add(gateRoof);

    const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.92, 0.20), mats.burnishedBrass);
    plaque.position.set(0, 6.88, 0);
    gateGroup.add(plaque);

    for (const [idx, sx] of ([-2.05, 2.05] as const).entries()) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 5), mats.burnishedBrass);
      cord.position.set(sx, 5.55, 0);
      gateGroup.add(cord);

      const lantern = this.createSilkLanternUnit(0.34, 0.78, 'garlic', idx === 0 ? mats.silkAmber : mats.silkCrimson, true);
      lantern.position.set(sx, 4.78, 0);
      gateGroup.add(lantern);

      const glRefl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 1.85, 8), mats.waterReflColumn);
      glRefl.position.set(sx, -4.85, 0);
      glRefl.renderOrder = 1;
      gateGroup.add(glRefl);
    }

    const pedBaseGeo = new THREE.CylinderGeometry(0.38, 0.54, 1.85, 6);
    const pedCapGeo = new THREE.ConeGeometry(0.68, 0.45, 6);
    for (const sx of [-5.8, 5.8]) {
      const ped = new THREE.Mesh(pedBaseGeo, mats.stoneMasonry);
      ped.position.set(sx, 0.45, 1.2);
      gateGroup.add(ped);

      const fire = this.createSilkLanternUnit(0.22, 0.38, 'cylinder', mats.silkGold, true);
      fire.position.set(sx, 1.56, 1.2);
      gateGroup.add(fire);

      const cap = new THREE.Mesh(pedCapGeo, mats.pagodaRoof);
      cap.position.set(sx, 1.98, 1.2);
      gateGroup.add(cap);

      const fireRefl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.95, 6), mats.waterReflColumn);
      fireRefl.position.set(sx, -1.68, 1.2);
      fireRefl.renderOrder = 1;
      gateGroup.add(fireRefl);
    }

    const gateLight = new THREE.PointLight('#ff982e', 5.0, 26, 1.3);
    gateLight.position.set(0, 4.5, 0);
    gateLight.userData.baseIntensity = 5.0;
    gateGroup.add(gateLight);
    this.warmLights.push(gateLight);

    this.scene.add(gateGroup);
  }

  /**
   * Wave 19: Floating 4-Pillar Brass Bell Shrine ("Tháp Chuông Gió Mặt Nước") at x = +34, z = -6.
   */
  private buildWaterBellShrine(): void {
    const shrine = new THREE.Group();
    shrine.name = 'WaterBellShrine';
    shrine.position.set(34, 0, -6);
    const mats = this.sharedMats!;

    const stoneBase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 4.2), mats.stoneMasonry);
    stoneBase.position.y = -0.02;
    shrine.add(stoneBase);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, 3.8), mats.wetPierWood);
    deck.position.y = 0.55;
    shrine.add(deck);

    const colGeo = new THREE.CylinderGeometry(0.11, 0.14, 4.4, 8);
    for (const cx of [-1.45, 1.45]) {
      for (const cz of [-1.45, 1.45]) {
        const col = new THREE.Mesh(colGeo, mats.carvedTimber);
        col.position.set(cx, 1.65, cz);
        shrine.add(col);

        const gl = this.createSilkLanternUnit(0.16, 0.34, 'pumpkin', mats.silkAmber, true);
        gl.position.set(cx * 1.25, 3.35, cz * 1.25);
        shrine.add(gl);

        const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 1.15, 6), mats.waterReflColumn);
        refl.position.set(cx * 1.25, -3.45, cz * 1.25);
        refl.renderOrder = 1;
        shrine.add(refl);
      }
    }

    const roof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(5.2, 5.2, 1.1, 1.1, 1.65, 0.42, 6, 6),
      mats.pagodaRoof
    );
    roof.position.y = 3.72;
    shrine.add(roof);

    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 0.92, 10), mats.burnishedBrass);
    bell.position.y = 2.65;
    shrine.add(bell);

    const light = new THREE.PointLight('#ff9a26', 4.4, 22, 1.3);
    light.position.set(0, 2.5, 0);
    light.userData.baseIntensity = 4.4;
    shrine.add(light);
    this.warmLights.push(light);

    this.scene.add(shrine);
  }

  /**
   * Wave 21: Intimate Floating Timber Boat-Dock extending from the Water Bell Shrine (+34, -1.8)
   * with twin brass-capped bollards, a basket of 3 glowing lotus hoa đăng & low water-edge lantern.
   */
  private buildBellShrineFloatingDock(): void {
    const dock = new THREE.Group();
    dock.name = 'BellShrineFloatingDock';
    dock.position.set(34, 0, -2.0);
    const mats = this.sharedMats!;

    const brassMat = mats.burnishedBrass;
    const glowMat = mats.silkGold;
    const reflMat = mats.waterReflColumn;

    // Grounded timber dock deck spanning seamlessly from WaterBellShrine (z = -6) to z = +0.3
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 4.6), mats.wetPierWood);
    deck.position.set(0, 0.46, 0);
    dock.add(deck);

    const pilingGeo = new THREE.CylinderGeometry(0.10, 0.13, 1.55, 6);
    for (const dx of [-1.1, 1.1]) {
      for (const dz of [-1.8, 0.2, 1.95]) {
        const piling = new THREE.Mesh(pilingGeo, mats.carvedTimber);
        piling.position.set(dx, -0.25, dz);
        dock.add(piling);
      }
    }

    const postGeo = new THREE.CylinderGeometry(0.08, 0.10, 1.35, 6);
    const capGeo = new THREE.SphereGeometry(0.10, 7, 5);
    for (const dx of [-1.05, 1.05]) {
      const p = new THREE.Mesh(postGeo, mats.carvedTimber);
      p.position.set(dx, 0.72, 2.05);
      dock.add(p);

      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.set(dx, 1.42, 2.05);
      dock.add(cap);
    }

    // Low water-edge dock lantern + mirrored reflection
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), glowMat);
    orb.position.set(-1.05, 1.62, 2.05);
    dock.add(orb);

    const orbRefl = new THREE.Mesh(new THREE.SphereGeometry(0.15, 7, 5), reflMat);
    orbRefl.position.set(-1.05, -1.62, 2.05);
    orbRefl.scale.set(1.1, 1.85, 1.1);
    orbRefl.renderOrder = 1;
    dock.add(orbRefl);

    // 3 spare glowing lotus hoa đăng resting near the dock tip
    const spareGeo = createHoaDangGeometry();
    for (const [lx, lz] of [[0.35, 1.4], [0.65, 1.65], [0.22, 1.78]]) {
      const s = new THREE.Mesh(spareGeo, glowMat);
      s.position.set(lx, 0.56, lz);
      s.scale.setScalar(0.5);
      dock.add(s);
    }

    this.scene.add(dock);
  }

  /**
   * Wave 22: Serene Obsidian Lotus-Throne Shrine Islet ("Đảo Sen Tĩnh Lặng") at x = -46, z = -12
   * with a glowing gilded lotus pedestal, twin stone incense pillars & mirrored reflection.
   */
  private buildQuietLotusShrineIslet(): void {
    const islet = new THREE.Group();
    islet.name = 'QuietLotusShrineIslet';
    islet.position.set(-46, 0, -12);

    const mats = this.sharedMats!;
    this.addMossyRockFoundation(islet, 0, 0, 3.1, 7, 2201);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 0.72, 8), mats.stoneMasonry);
    base.position.y = 0.16;
    islet.add(base);

    const lotusBase = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 0.42, 8), mats.burnishedBrass);
    lotusBase.position.y = 0.68;
    islet.add(lotusBase);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 6, 16), mats.silkGold);
    halo.position.y = 1.65;
    islet.add(halo);

    const coreOrb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), mats.silkAmber);
    coreOrb.position.y = 1.48;
    islet.add(coreOrb);

    const pillarGeo = new THREE.CylinderGeometry(0.14, 0.18, 1.35, 6);
    for (const dx of [-1.65, 1.65]) {
      const p = new THREE.Mesh(pillarGeo, mats.stoneMasonry);
      p.position.set(dx, 0.85, 0.85);
      islet.add(p);
    }

    const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.55, 1.85, 8), mats.waterReflColumn);
    refl.position.y = -1.25;
    refl.renderOrder = 1;
    islet.add(refl);

    this.scene.add(islet);
  }

  /**
   * Wave 11: 2 Quiet Silhouetted Weeping Willow Lantern Islets flanking the far left & right edges
   * of the black mirror lake ([-48, -34] & [+46, -38]) with drooping dark willow curtains and
   * 12 nestled warm silk lanterns + 12 mirrored water reflections.
   */
  private buildWeepingWillowIslets(): void {
    const isletsGroup = new THREE.Group();
    isletsGroup.name = 'WeepingWillowLanternIslets';

    const rockMat = new THREE.MeshStandardMaterial({ color: '#0b0a0e', roughness: 0.95 });
    const barkMat = new THREE.MeshStandardMaterial({ color: '#110c09', roughness: 0.92 });
    const curtainMat = new THREE.MeshStandardMaterial({
      color: '#090d0b',
      roughness: 0.95,
      side: THREE.DoubleSide
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffa230' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const isletCoords: Array<[number, number, number]> = [
      [-48, -34, 0.3],
      [46, -38, -0.4]
    ];

    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.48, 5.2, 7);
    const frondGeo = new THREE.CylinderGeometry(0.06, 0.16, 4.4, 5);
    const orbGeo = new THREE.SphereGeometry(0.18, 7, 6);

    for (const [ix, iz, lean] of isletCoords) {
      const islet = new THREE.Group();
      islet.position.set(ix, 0, iz);

      // Low dark obsidian islet mound
      const mound = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.6, 0.85, 8), rockMat);
      mound.position.y = 0.2;
      islet.add(mound);

      // Leaning willow trunk
      const trunk = new THREE.Mesh(trunkGeo, barkMat);
      trunk.position.set(0, 2.75, 0);
      trunk.rotation.z = lean;
      islet.add(trunk);

      // Exact top of leaning trunk (height 5.2, centered at y=2.75)
      const crownX = -Math.sin(lean) * 2.45;
      const crownY = 2.75 + Math.cos(lean) * 2.45;
      const upVec = new THREE.Vector3(0, 1, 0);

      // 8 arched primary boughs from trunk crown to drooping weeping willow curtains + 6 nestled warm lanterns per islet
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const r = 2.1 + (i % 2) * 0.7;
        const fx = crownX + Math.cos(ang) * r;
        const fz = Math.sin(ang) * r;
        const frondTopY = crownY + 0.35;

        // Primary bough physically connecting trunk crown to frond attachment point
        const boughVec = new THREE.Vector3(fx - crownX, frondTopY - crownY, fz);
        const boughLen = boughVec.length();
        const boughGeo = new THREE.CylinderGeometry(0.06, 0.13, boughLen, 5);
        boughGeo.translate(0, boughLen * 0.5, 0);
        const bough = new THREE.Mesh(boughGeo, barkMat);
        bough.position.set(crownX, crownY, 0);
        bough.quaternion.setFromUnitVectors(upVec, boughVec.clone().normalize());
        islet.add(bough);

        const frond = new THREE.Mesh(frondGeo, curtainMat);
        frond.position.set(fx, frondTopY - 2.15, fz);
        islet.add(frond);

        if (i < 6) {
          const ly = 2.0 + (i % 3) * 0.75;
          const orb = new THREE.Mesh(orbGeo, glowMat);
          orb.position.set(fx * 1.05, ly, fz * 1.05);
          islet.add(orb);

          const refl = new THREE.Mesh(orbGeo, reflMat);
          refl.position.set(fx * 1.05, -ly * 1.08, fz * 1.05);
          refl.scale.set(1.15, 1.9, 1.15);
          refl.renderOrder = 1;
          islet.add(refl);
        }
      }

      isletsGroup.add(islet);
    }

    this.scene.add(isletsGroup);
  }

  /**
   * Wave 17 + Outer Bay Shoals: Nocturnal Water-Reed & Lily-Pad Shoals, 2 Perched Night Cranes,
   * Outer-Bay Mossy Rock Islets with Stone Lanterns, and Anchored Outer-Bay Sampan Boats
   * enriching the NW, NE, SW, and SE bays.
   */
  private buildNightReedClusters(): void {
    const group = new THREE.Group();
    group.name = 'NightReedClusters';
    const mats = this.sharedMats!;

    const reedMat = new THREE.MeshStandardMaterial({ color: '#0c1610', roughness: 0.94 });
    const lilyPadMat = new THREE.MeshStandardMaterial({ color: '#0e2217', roughness: 0.88, side: THREE.DoubleSide });
    const rockMat = new THREE.MeshStandardMaterial({ color: '#111014', roughness: 0.95 });
    const craneMat = new THREE.MeshStandardMaterial({
      color: '#524432',
      emissive: '#2c1808',
      emissiveIntensity: 0.35,
      roughness: 0.65
    });

    const clusterCoords: Array<[number, number]> = [
      [-30, -24], [-42, -26], [-44, -12],
      [34, -26], [40, -18], [38, -32],
      // Outer NW / NE / SW / SE bay reed shoals
      [-58, -38], [-70, -24], [-48, -64],
      [58, -38], [70, -24], [48, -64],
      [-54, 38], [-68, 22], [-42, 54],
      [54, 38], [68, 22], [42, 54]
    ];

    const stalkGeo = new THREE.CylinderGeometry(0.022, 0.038, 2.1, 4);
    const tipGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.28, 5);
    const padGeo = new THREE.CircleGeometry(0.58, 9, 0.22, Math.PI * 1.86);
    padGeo.rotateX(-Math.PI / 2);

    for (let c = 0; c < clusterCoords.length; c++) {
      const [rx, rz] = clusterCoords[c];
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + c;
        const rad = 0.28 + (i % 3) * 0.48;
        const sx = rx + Math.cos(ang) * rad;
        const sz = rz + Math.sin(ang) * rad;
        const hScale = 0.72 + (i % 4) * 0.16;

        const stalk = new THREE.Mesh(stalkGeo, reedMat);
        stalk.position.set(sx, 0.75 * hScale, sz);
        stalk.scale.y = hScale;
        stalk.rotation.z = Math.cos(ang) * 0.14;
        stalk.rotation.x = Math.sin(ang) * 0.12;
        group.add(stalk);

        if (i % 2 === 0) {
          const tip = new THREE.Mesh(tipGeo, reedMat);
          tip.position.set(sx + Math.cos(ang) * 0.15, 1.52 * hScale, sz + Math.sin(ang) * 0.12);
          group.add(tip);
        }

        // Surrounding floating lily-pad shoal discs
        const pad = new THREE.Mesh(padGeo, lilyPadMat);
        pad.position.set(sx + Math.cos(ang) * 0.85, 0.015, sz + Math.sin(ang) * 0.85);
        pad.rotation.y = ang + c;
        pad.scale.setScalar(0.75 + (i % 3) * 0.28);
        group.add(pad);
      }
    }

    // Outer NW / NE / SW / SE bay mossy rock islets with carved stone lanterns
    const isletSpecs: Array<[number, number, number]> = [
      [-60, -34, 1.15],
      [-74, -14, 1.05],
      [60, -34, 1.15],
      [74, -14, 1.05],
      [-52, 42, 1.10],
      [-70, 26, 1.00],
      [52, 42, 1.10],
      [70, 26, 1.00],
      [-38, 52, 1.05],
      [38, 52, 1.05]
    ];
    const isletBaseGeo = new THREE.CylinderGeometry(2.1, 2.8, 0.65, 8);
    const stonePedGeo = new THREE.CylinderGeometry(0.24, 0.34, 1.25, 6);
    const stoneCapGeo = new THREE.ConeGeometry(0.52, 0.36, 6);
    for (let ii = 0; ii < isletSpecs.length; ii++) {
      const [ix, iz, sc] = isletSpecs[ii];
      const islet = new THREE.Group();
      islet.position.set(ix, 0, iz);
      islet.scale.setScalar(sc);

      this.addMossyRockFoundation(islet, 0, 0, 2.0, 6, 8100 + ii * 31);
      const base = new THREE.Mesh(isletBaseGeo, mats.mossyRock);
      base.position.y = -0.04;
      islet.add(base);

      const ped = new THREE.Mesh(stonePedGeo, mats.stoneMasonry);
      ped.position.y = 0.72;
      islet.add(ped);

      const chamber = this.createSilkLanternUnit(0.18, 0.34, 'cylinder', mats.silkGold, true);
      chamber.position.y = 1.48;
      islet.add(chamber);

      const cap = new THREE.Mesh(stoneCapGeo, mats.pagodaRoof);
      cap.position.y = 1.82;
      islet.add(cap);

      const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 1.2, 6), mats.waterReflColumn);
      refl.position.y = -1.48;
      refl.renderOrder = 1;
      islet.add(refl);

      group.add(islet);
    }

    // Anchored outer-bay sampan boats moored in NW, NE, SW, SE coves beside mooring posts
    const anchoredSampans: Array<[number, number, number]> = [
      [-64, -26, 0.45],
      [64, -26, -0.45],
      [-58, 34, -0.35],
      [58, 34, 0.35],
      [-44, 46, 0.78],
      [44, 46, -0.78]
    ];
    const hullGeo = new THREE.CylinderGeometry(0.68, 0.38, 5.4, 8, 1, false, 0, Math.PI);
    hullGeo.rotateZ(Math.PI / 2);
    hullGeo.rotateX(Math.PI);
    const canopyGeo = new THREE.CylinderGeometry(0.60, 0.60, 1.9, 8, 1, true, -Math.PI * 0.5, Math.PI);
    canopyGeo.rotateZ(Math.PI / 2);
    const moorGeo = new THREE.CylinderGeometry(0.08, 0.10, 1.65, 6);
    for (const [bx, bz, yaw] of anchoredSampans) {
      const boat = new THREE.Group();
      boat.position.set(bx, 0.02, bz);
      boat.rotation.y = yaw;

      const hull = new THREE.Mesh(hullGeo, mats.wetPierWood);
      hull.position.y = 0.24;
      boat.add(hull);

      const canopy = new THREE.Mesh(canopyGeo, mats.pagodaRoof);
      canopy.position.set(-0.2, 0.38, 0);
      boat.add(canopy);

      const post = new THREE.Mesh(moorGeo, mats.carvedTimber);
      post.position.set(2.9, 0.25, 0.9);
      boat.add(post);

      const bowLantern = this.createSilkLanternUnit(0.15, 0.30, 'garlic', mats.silkAmber, true);
      bowLantern.position.set(2.35, 1.15, 0);
      boat.add(bowLantern);

      const bowRefl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.9, 6), mats.waterReflColumn);
      bowRefl.position.set(2.35, -1.25, 0);
      bowRefl.renderOrder = 1;
      boat.add(bowRefl);

      group.add(boat);
    }

    // 2 serene night cranes perched on low dark basalt rocks near Water Pavilion & Water Gate
    const craneSpots: Array<[number, number, number]> = [
      [-30, -24, 0.6],
      [34, -26, -0.8]
    ];
    for (const [cx, cz, yaw] of craneSpots) {
      const cg = new THREE.Group();
      const rock = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.42, 6), rockMat);
      rock.position.y = 0.08;
      cg.add(rock);

      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.65, 4), craneMat);
      leg.position.set(0, 0.56, 0);
      cg.add(leg);

      const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 7, 6), craneMat);
      body.position.set(0, 0.92, 0);
      body.scale.set(0.85, 0.75, 1.45);
      cg.add(body);

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.52, 5), craneMat);
      neck.position.set(0, 1.24, 0.22);
      neck.rotation.x = 0.25;
      cg.add(neck);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 5), craneMat);
      head.position.set(0, 1.50, 0.29);
      cg.add(head);

      cg.position.set(cx, 0, cz);
      cg.rotation.y = yaw;
      group.add(cg);
    }

    this.scene.add(group);
  }

  /**
   * Wave 13: Twin Distant 5-Tier Lantern Pagoda Silhouettes at the extreme far horizon flanks
   * ([-68, -76] & [+68, -76]) with warm amber tier-window glints & elongated water reflections.
   */
  private buildDistantPagodaSilhouettes(): void {
    const pagodas = new THREE.Group();
    pagodas.name = 'DistantPagodaSilhouettes';
    const mats = this.sharedMats!;

    for (const px of [-68, 68]) {
      const p = new THREE.Group();
      p.position.set(px, 0, -76);
      this.addMossyRockFoundation(p, 0, 0, 4.2, 7, px > 0 ? 901 : 902);

      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.2, 0.9, 8), mats.stoneMasonry);
      plinth.position.y = 0.25;
      p.add(plinth);

      for (let tier = 0; tier < 5; tier++) {
        const y = 1.6 + tier * 2.25;
        const r = 2.7 - tier * 0.34;

        const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.78, 1.65, 8), mats.carvedTimber);
        body.position.y = y;
        p.add(body);

        const roof = new THREE.Mesh(
          createVietnameseCurvedRoofGeometry(r * 2.45, r * 2.45, r * 1.05, r * 1.05, 0.95, 0.32, 6, 6),
          mats.pagodaRoof
        );
        roof.position.y = y + 0.75;
        p.add(roof);

        const win = this.createRecessedLatticeWindowGroup(0.62, 0.72, 2, 2);
        win.position.set(0, y, r * 0.77);
        p.add(win);

        const winRefl = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 1.45), mats.waterReflColumn);
        winRefl.position.set(0, -y * 1.08, r * 0.78);
        winRefl.renderOrder = 1;
        p.add(winRefl);
      }

      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.18, 2.4, 8), mats.burnishedBrass);
      spire.position.y = 13.0;
      p.add(spire);

      pagodas.add(p);
    }

    this.scene.add(pagodas);
  }

  /**
   * Wave 18: Twin Far-Horizon Water Beacon Pylons ("Đài Đèn Tiêu Chân Trời") at [-34, -64] & [+34, -64]
   * with caged warm brass beacons & elongated vertical reflections in the black mirror water.
   */
  private buildFarHorizonMarkerPylons(): void {
    const pylons = new THREE.Group();
    pylons.name = 'FarHorizonMarkerPylons';

    const woodMat = new THREE.MeshStandardMaterial({ color: '#110b08', roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#9c6622', roughness: 0.42, metalness: 0.76 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffae3c' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const mastGeo = new THREE.CylinderGeometry(0.12, 0.22, 6.2, 6);
    const capGeo = new THREE.ConeGeometry(0.62, 0.48, 6);
    const beaconGeo = new THREE.CylinderGeometry(0.28, 0.24, 0.62, 7);

    for (const px of [-34, 34]) {
      const g = new THREE.Group();
      this.addMossyRockFoundation(g, 0, 0, 1.25, 5, px > 0 ? 1801 : 1802);
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.15, 0.55, 7), this.sharedMats!.stoneMasonry);
      plinth.position.y = 0.05;
      g.add(plinth);

      const mast = new THREE.Mesh(mastGeo, woodMat);
      mast.position.y = 2.6;
      g.add(mast);

      const beacon = new THREE.Mesh(beaconGeo, glowMat);
      beacon.position.y = 5.85;
      g.add(beacon);

      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.y = 6.38;
      g.add(cap);

      const refl = new THREE.Mesh(beaconGeo, reflMat);
      refl.position.y = -6.25;
      refl.scale.set(1.25, 2.3, 1.25);
      refl.renderOrder = 1;
      g.add(refl);

      g.position.set(px, 0, -64);
      pylons.add(g);
    }

    this.scene.add(pylons);
  }

  /**
   * Wave 23: Twin Far-Water Umbrella Lantern Kiosks ("Đình Đèn Mặt Nước") flanking the
   * Dragon Barge corridor at [-28, -46] & [+28, -46] with suspended bronze lanterns & reflections.
   */
  private buildFarWaterLanternKiosks(): void {
    const kiosks = new THREE.Group();
    kiosks.name = 'FarWaterLanternKiosks';

    const woodMat = new THREE.MeshStandardMaterial({ color: '#140c08', roughness: 0.88 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#9c6622', roughness: 0.4, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffab38' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const postGeo = new THREE.CylinderGeometry(0.14, 0.20, 4.8, 7);
    const roofGeo = new THREE.ConeGeometry(1.95, 0.85, 6);
    const orbGeo = new THREE.CylinderGeometry(0.24, 0.20, 0.55, 7);

    for (const kx of [-28, 28]) {
      const g = new THREE.Group();
      this.addMossyRockFoundation(g, 0, 0, 1.45, 5, kx > 0 ? 2301 : 2302);
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 0.55, 7), this.sharedMats!.stoneMasonry);
      plinth.position.y = 0.05;
      g.add(plinth);

      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.y = 2.0;
      g.add(post);

      const roof = new THREE.Mesh(roofGeo, woodMat);
      roof.position.y = 4.65;
      g.add(roof);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 5), brassMat);
      finial.position.y = 5.15;
      g.add(finial);

      const orb = new THREE.Mesh(orbGeo, glowMat);
      orb.position.y = 3.72;
      g.add(orb);

      const refl = new THREE.Mesh(orbGeo, reflMat);
      refl.position.y = -3.95;
      refl.scale.set(1.2, 2.1, 1.2);
      refl.renderOrder = 1;
      g.add(refl);

      g.position.set(kx, 0, -46);
      kiosks.add(g);
    }

    this.scene.add(kiosks);
  }

  /**
   * Wave 21: 3 Synchronized Concentric Water Ripple Rings around the Water Bell Shrine &
   * Twin Far-Horizon Beacon Pylons.
   */
  private buildBeaconConcentricRipples(): void {
    const spots: Array<[number, number, number]> = [
      [34, -6, 2.2],
      [-34, -64, 2.0],
      [34, -64, 2.0]
    ];
    const count = spots.length;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const [sx, sz, sc] = spots[i];
      basePosArr[i * 4 + 0] = sx;
      basePosArr[i * 4 + 1] = 0.0;
      basePosArr[i * 4 + 2] = sz;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = i * 1.05;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = 0.0;
      paramsArr[i * 4 + 3] = 0.0;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.beaconRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.beaconRippleMat, count);
    inst.name = 'BeaconConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 23: 3 Synchronized Concentric Water Ripple Rings around the Quiet Lotus Shrine Islet
   * & Twin Far-Water Umbrella Lantern Kiosks.
   */
  private buildFarKioskRipples(): void {
    const spots: Array<[number, number, number]> = [
      [-46, -12, 2.2],
      [-28, -46, 1.8],
      [28, -46, 1.8]
    ];
    const count = spots.length;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const [sx, sz, sc] = spots[i];
      basePosArr[i * 4 + 0] = sx;
      basePosArr[i * 4 + 1] = 0.0;
      basePosArr[i * 4 + 2] = sz;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = i * 1.12;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = 0.0;
      paramsArr[i * 4 + 3] = 0.0;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.farKioskRippleMat = createHoaDangRippleMaterial();
    const ringInst = new THREE.InstancedMesh(quad, this.farKioskRippleMat, count);
    ringInst.name = 'FarKioskRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) ringInst.setMatrixAt(i, identity);
    ringInst.instanceMatrix.needsUpdate = true;
    ringInst.frustumCulled = false;
    ringInst.renderOrder = 3;
    this.scene.add(ringInst);
  }

  /**
   * Wave 25: 2 Synchronized Concentric Water Ripple Rings around the 2 Quiet Bamboo Tea Rafts.
   */
  private buildTeaRaftRipples(): void {
    const spots: Array<[number, number, number]> = [
      [-26, 4, 1.9],
      [26, -16, 1.9]
    ];
    const count = spots.length;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      basePosArr[i * 4 + 0] = spots[i][0];
      basePosArr[i * 4 + 1] = 0.0;
      basePosArr[i * 4 + 2] = spots[i][1];
      basePosArr[i * 4 + 3] = 0.0;
      paramsArr[i * 4 + 0] = i * 1.4;
      paramsArr[i * 4 + 1] = spots[i][2];
      paramsArr[i * 4 + 2] = 0.0;
      paramsArr[i * 4 + 3] = 0.0;
    }
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.teaRaftRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.teaRaftRippleMat, count);
    inst.name = 'TeaRaftRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 26: 3 Synchronized Concentric Ripple Rings beneath the Lantern Workshop Raft &
   * Moon Bridge East Entry Lantern Towers.
   */
  private buildWorkshopAndBridgeRipples(): void {
    const spots: Array<[number, number, number]> = [
      [-22, 18, 2.6],
      [-16.2, -15.4, 1.3],
      [-16.2, -20.6, 1.3]
    ];
    const count = spots.length;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      basePosArr[i * 4 + 0] = spots[i][0];
      basePosArr[i * 4 + 1] = 0.0;
      basePosArr[i * 4 + 2] = spots[i][1];
      basePosArr[i * 4 + 3] = 0.0;
      paramsArr[i * 4 + 0] = i * 1.1;
      paramsArr[i * 4 + 1] = spots[i][2];
      paramsArr[i * 4 + 2] = 0.0;
      paramsArr[i * 4 + 3] = 0.0;
    }
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.workshopRippleMat = createHoaDangRippleMaterial();
    const ringInst = new THREE.InstancedMesh(quad, this.workshopRippleMat, count);
    ringInst.name = 'WorkshopAndBridgeRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) ringInst.setMatrixAt(i, identity);
    ringInst.instanceMatrix.needsUpdate = true;
    ringInst.frustumCulled = false;
    ringInst.renderOrder = 3;
    this.scene.add(ringInst);
  }

  /**
   * Wave 27: Concentric Golden Water Ripple Ring beneath the Rear-Right Floating Tea-House Raft.
   */
  private buildTeaHouseRipple(): void {
    const basePosArr = new Float32Array([22, 0.0, 18, 0.0]);
    const paramsArr = new Float32Array([0.85, 2.6, 0.0, 0.0]);
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.teaHouseRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.teaHouseRippleMat, 1);
    inst.name = 'TeaHouseRipple';
    inst.setMatrixAt(0, new THREE.Matrix4());
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 10: 4 Ceremonial Floating Brass Bell-Lantern Buoys framing the outer mirror-water sanctuary.
   */
  private buildFloatingBellBuoys(): void {
    this.bellBuoys = [];
    const root = new THREE.Group();
    root.name = 'FloatingBellBuoys';

    const woodMat = new THREE.MeshStandardMaterial({ color: '#160e09', roughness: 0.88 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#9c6622', roughness: 0.4, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffa334' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const positions: Array<[number, number, number]> = [
      [-20, 8, 0.4],
      [24, 6, 1.9],
      [-16, -34, 3.5],
      [22, -36, 5.1]
    ];

    const floatGeo = new THREE.CylinderGeometry(0.95, 1.05, 0.20, 6);
    const legGeo = new THREE.CylinderGeometry(0.055, 0.065, 2.35, 6);
    const bellGeo = new THREE.CylinderGeometry(0.16, 0.28, 0.42, 8);
    const orbGeo = new THREE.SphereGeometry(0.22, 8, 6);

    for (const [bx, bz, phase] of positions) {
      const g = new THREE.Group();
      const base = new THREE.Mesh(floatGeo, woodMat);
      base.position.y = 0.05;
      g.add(base);

      // Tripod timber frame supporting a central brass bell & glowing lantern
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const leg = new THREE.Mesh(legGeo, woodMat);
        leg.position.set(Math.cos(ang) * 0.45, 1.15, Math.sin(ang) * 0.45);
        leg.rotation.z = Math.cos(ang) * 0.22;
        leg.rotation.x = -Math.sin(ang) * 0.22;
        g.add(leg);
      }

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.42, 6), woodMat);
      cap.position.y = 2.35;
      g.add(cap);

      const bell = new THREE.Mesh(bellGeo, brassMat);
      bell.position.y = 1.82;
      g.add(bell);

      const orb = new THREE.Mesh(orbGeo, glowMat);
      orb.position.y = 1.25;
      g.add(orb);

      const orbRefl = new THREE.Mesh(orbGeo, reflMat);
      orbRefl.position.y = -1.38;
      orbRefl.scale.set(1.15, 1.9, 1.15);
      orbRefl.renderOrder = 1;
      g.add(orbRefl);

      g.position.set(bx, 0.02, bz);
      root.add(g);
      this.bellBuoys.push({ group: g, phase });
    }

    this.scene.add(root);
  }

  /**
   * Wave 12: 6 Antique-Bronze Water Braziers ("Chậu Lửa Đồng Mặt Nước") framing the central
   * reflection channel from the Release Pier toward the horizon, each with flickering flame
   * & mirrored underwater reflection.
   */
  private buildBronzeWaterBraziers(): void {
    const braziers = new THREE.Group();
    braziers.name = 'BronzeWaterBraziers';

    const stoneMat = new THREE.MeshStandardMaterial({ color: '#121116', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#8f5920', roughness: 0.42, metalness: 0.76 });
    const flameMat = new THREE.MeshBasicMaterial({ color: '#ffb84d' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const coords: Array<[number, number]> = [
      [-9.5, 4], [9.5, 4],
      [-9.5, -10], [9.5, -10],
      [-9.5, -24], [9.5, -24]
    ];

    const colGeo = new THREE.CylinderGeometry(0.18, 0.28, 1.35, 7);
    const bowlGeo = new THREE.CylinderGeometry(0.46, 0.24, 0.28, 8);
    const flameGeo = new THREE.ConeGeometry(0.19, 0.44, 6);

    for (const [bx, bz] of coords) {
      const col = new THREE.Mesh(colGeo, stoneMat);
      col.position.set(bx, 0.25, bz);
      braziers.add(col);

      const bowl = new THREE.Mesh(bowlGeo, brassMat);
      bowl.position.set(bx, 0.96, bz);
      braziers.add(bowl);

      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(bx, 1.24, bz);
      braziers.add(flame);

      const refl = new THREE.Mesh(flameGeo, reflMat);
      refl.position.set(bx, -1.35, bz);
      refl.scale.set(1.2, 2.0, 1.2);
      refl.rotation.x = Math.PI;
      refl.renderOrder = 1;
      braziers.add(refl);
    }

    this.scene.add(braziers);
  }

  /**
   * Wave 12: 10 Synchronized Concentric Water Ripple Rings surrounding the 4 Bell Buoys &
   * 6 Bronze Water Braziers right on the pitch-black mirror water surface.
   */
  private buildLandmarkConcentricRipples(): void {
    const spots: Array<[number, number, number]> = [
      [-20, 8, 1.6], [24, 6, 1.6], [-16, -34, 1.6], [22, -36, 1.6],
      [-9.5, 4, 1.2], [9.5, 4, 1.2], [-9.5, -10, 1.2], [9.5, -10, 1.2],
      [-9.5, -24, 1.2], [9.5, -24, 1.2]
    ];
    const count = spots.length;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const [sx, sz, sc] = spots[i];
      basePosArr[i * 4 + 0] = sx;
      basePosArr[i * 4 + 1] = 0.0; // anchored in place
      basePosArr[i * 4 + 2] = sz;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = i * 0.63;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = 0.0;
      paramsArr[i * 4 + 3] = 0.0;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.landmarkRippleMaterial = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.landmarkRippleMaterial, count);
    inst.name = 'LandmarkConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 16: 8 Synchronized Concentric Water Ripple Rings beneath the 4 Lotus Cluster Floats,
   * 2 Paper Umbrella Rafts, Grand Lotus Altar & Moored Pier Raft.
   */
  private buildClusterRippleRings(): void {
    const spots: Array<[number, number, number]> = [
      [-8, -2, 1.5], [7, -14, 1.5], [-14, -26, 1.5], [14, -28, 1.5],
      [-12, 12, 1.3], [18, -16, 1.3],
      [14, -4, 2.4], [5.6, 18.2, 1.6]
    ];
    const count = spots.length;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const [sx, sz, sc] = spots[i];
      basePosArr[i * 4 + 0] = sx;
      basePosArr[i * 4 + 1] = 0.0;
      basePosArr[i * 4 + 2] = sz;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = i * 0.79;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = 0.0;
      paramsArr[i * 4 + 3] = 0.0;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.clusterRippleMaterial = createHoaDangRippleMaterial();
    const ringInst = new THREE.InstancedMesh(quad, this.clusterRippleMaterial, count);
    ringInst.name = 'ClusterRippleRings';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) ringInst.setMatrixAt(i, identity);
    ringInst.instanceMatrix.needsUpdate = true;
    ringInst.frustumCulled = false;
    ringInst.renderOrder = 3;
    this.scene.add(ringInst);
  }

  /**
   * Wave 10: Soft Golden Water-Surface Candlelight Glow Pools grounding major waterfront landmarks.
   */
  private buildLandmarkWaterGlowPools(): void {
    const poolsGroup = new THREE.Group();
    poolsGroup.name = 'LandmarkWaterGlowPools';

    // Soft wave-broken water bounce glow (zero solid orange circular cutouts!)
    const poolMat = createWaterLightBounceMaterial();
    this.sharedShaderMats.push(poolMat);

    const spots: Array<[number, number, number]> = [
      [0, 14.0, 5.2],      // Release Pier water-edge step
      [14, -4, 4.6],       // Grand Lotus Altar
      [-36, -18, 6.4],     // Hexagonal Water Pavilion
      [28, -22, 6.8],      // Water Archway Gate
      [0, -56, 8.5],       // Grand Lagoon Mirror Gate
      [0, -78, 12.0]       // Central Golden Moon Sanctuary Pagoda
    ];

    for (const [px, pz, rad] of spots) {
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(rad * 2.4, rad * 2.4), poolMat);
      quad.rotation.x = -Math.PI / 2;
      quad.position.set(px, 0.013, pz);
      quad.renderOrder = 2;
      poolsGroup.add(quad);
    }

    // Ground key architectural islands & bridge abutments with 3D mossy rock clusters
    this.addMossyRockFoundation(poolsGroup, -17.0, -18.0, 1.8, 5, 303);
    this.addMossyRockFoundation(poolsGroup, -36.0, -18.0, 5.4, 9, 404);
    this.addMossyRockFoundation(poolsGroup, 28.0, -22.0, 4.8, 7, 505);
    this.addMossyRockFoundation(poolsGroup, 34.0, -6.0, 2.8, 6, 606);
    this.addMossyRockFoundation(poolsGroup, 14.0, -4.0, 3.0, 6, 707);

    this.scene.add(poolsGroup);
  }

  private buildSilhouettedSampanBoats(): void {
    this.boatGroups = [];
    const mats = this.sharedMats!;
    this.boatWakeMaterial = createBoatWakeMaterial();

    const boatSpecs: Array<{
      x: number;
      z: number;
      orbitRx: number;
      orbitRz: number;
      speed: number;
      phase: number;
    }> = [
      { x: -6, z: -10, orbitRx: 6.5, orbitRz: 4.5, speed: 0.068, phase: 0.6 },
      { x: 12, z: -22, orbitRx: 8.5, orbitRz: 5.5, speed: -0.055, phase: 2.3 },
      { x: 4, z: -38, orbitRx: 11.0, orbitRz: 6.0, speed: 0.048, phase: 4.1 }
    ];

    const hullGeo = new THREE.CylinderGeometry(0.75, 0.42, 6.4, 8, 1, false, 0, Math.PI);
    hullGeo.rotateZ(Math.PI / 2);
    hullGeo.rotateX(Math.PI);

    const canopyGeo = new THREE.CylinderGeometry(0.68, 0.68, 2.2, 8, 1, true, -Math.PI * 0.5, Math.PI);
    canopyGeo.rotateZ(Math.PI / 2);

    const prowCurveGeo = new THREE.ConeGeometry(0.24, 1.15, 6);
    const poleGeo = new THREE.CylinderGeometry(0.03, 0.035, 1.55, 6);
    const boatmanGeo = new THREE.ConeGeometry(0.26, 0.95, 6);
    const hatGeo = new THREE.ConeGeometry(0.32, 0.16, 8);
    const oarGeo = new THREE.CylinderGeometry(0.02, 0.03, 2.2, 5);

    const wakeGeo = new THREE.PlaneGeometry(11.5, 4.4);
    wakeGeo.rotateX(-Math.PI / 2);

    for (const spec of boatSpecs) {
      const group = new THREE.Group();
      group.name = 'LanternSampanBoat';

      const hull = new THREE.Mesh(hullGeo, mats.wetPierWood);
      hull.position.set(0, 0.28, 0);
      group.add(hull);

      const prow = new THREE.Mesh(prowCurveGeo, mats.carvedTimber);
      prow.position.set(3.25, 0.62, 0);
      prow.rotation.z = -0.65;
      group.add(prow);

      const stern = new THREE.Mesh(prowCurveGeo, mats.carvedTimber);
      stern.position.set(-3.15, 0.55, 0);
      stern.rotation.z = 0.58;
      group.add(stern);

      const canopy = new THREE.Mesh(canopyGeo, mats.pagodaRoof);
      canopy.position.set(-0.2, 0.42, 0);
      group.add(canopy);

      // Warm miniature glowing cabin lantern inside sampan canopy
      const cabinGlow = this.createSilkLanternUnit(0.14, 0.24, 'pumpkin', mats.silkAmber, false);
      cabinGlow.position.set(-0.2, 0.65, 0);
      group.add(cabinGlow);

      const boatman = new THREE.Mesh(boatmanGeo, mats.shoreSilhouette);
      boatman.position.set(-1.95, 0.85, 0);
      group.add(boatman);

      const hat = new THREE.Mesh(hatGeo, mats.wetPierWood);
      hat.position.set(-1.95, 1.38, 0);
      group.add(hat);

      const oar = new THREE.Mesh(oarGeo, mats.carvedTimber);
      oar.position.set(-2.25, 0.52, 0.42);
      oar.rotation.x = 0.55;
      oar.rotation.z = 0.25;
      group.add(oar);

      const pole = new THREE.Mesh(poleGeo, mats.carvedTimber);
      pole.position.set(2.62, 0.98, 0);
      pole.rotation.z = -0.28;
      group.add(pole);

      const bowLantern = this.createSilkLanternUnit(0.17, 0.36, 'garlic', mats.silkAmber, true);
      bowLantern.position.set(2.90, 1.52, 0);
      group.add(bowLantern);

      const bowRefl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.95, 6), mats.waterReflColumn);
      bowRefl.position.set(2.90, -1.62, 0);
      bowRefl.renderOrder = 1;
      group.add(bowRefl);

      const wake = new THREE.Mesh(wakeGeo, this.boatWakeMaterial);
      wake.name = 'BoatRippleWake';
      wake.position.set(-3.1, 0.015, 0);
      wake.renderOrder = 3;
      group.add(wake);

      group.position.set(spec.x, 0.02, spec.z);
      this.scene.add(group);
      this.boatGroups.push({
        group,
        oar,
        baseX: spec.x,
        baseZ: spec.z,
        orbitRx: spec.orbitRx,
        orbitRz: spec.orbitRz,
        speed: spec.speed,
        phase: spec.phase
      });
    }
  }

  /**
   * Wave 6: Ceremonial Royal Dragon-Prow Lantern Barge ("Thuyền Rồng Đêm Hoa Đăng")
   */
  private buildDragonLanternBarge(): void {
    const barge = new THREE.Group();
    barge.name = 'DragonLanternBarge';
    const mats = this.sharedMats!;

    const hull = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.75, 2.7), mats.wetPierWood);
    hull.position.set(0, 0.35, 0);
    barge.add(hull);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 2.6, 8), mats.carvedTimber);
    neck.position.set(6.15, 1.35, 0);
    neck.rotation.z = -0.45;
    barge.add(neck);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.35, 6), mats.burnishedBrass);
    head.position.set(7.05, 2.48, 0);
    head.rotation.z = -1.25;
    barge.add(head);

    const pearl = this.createSilkLanternUnit(0.22, 0.34, 'pumpkin', mats.silkGold, true);
    pearl.position.set(7.75, 2.42, 0);
    barge.add(pearl);

    const pearlRefl = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.14, 1.15, 6), mats.waterReflColumn);
    pearlRefl.position.set(7.75, -2.55, 0);
    pearlRefl.renderOrder = 1;
    barge.add(pearlRefl);

    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.38, 2.2, 7), mats.carvedTimber);
    tail.position.set(-5.95, 1.22, 0);
    tail.rotation.z = 0.48;
    barge.add(tail);

    const pillarGeo = new THREE.CylinderGeometry(0.09, 0.1, 2.2, 6);
    for (const px of [-2.4, 2.4]) {
      for (const pz of [-1.05, 1.05]) {
        const p = new THREE.Mesh(pillarGeo, mats.carvedTimber);
        p.position.set(px, 1.75, pz);
        barge.add(p);
      }
    }

    // Glowing recessed lattice cabin panels along the barge pavilion sides
    for (const sz of [-1.05, 1.05]) {
      const bargeWin = this.createRecessedLatticeWindowGroup(3.2, 1.15, 6, 2);
      bargeWin.position.set(0, 1.55, sz);
      if (sz < 0) bargeWin.rotation.y = Math.PI;
      barge.add(bargeWin);
    }

    const lowerRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(7.2, 3.8, 3.4, 1.2, 0.85, 0.28, 6, 4),
      mats.pagodaRoof
    );
    lowerRoof.position.set(0, 2.85, 0);
    barge.add(lowerRoof);

    const upperRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(4.4, 2.4, 1.2, 0.4, 0.85, 0.22, 5, 4),
      mats.pagodaRoof
    );
    upperRoof.position.set(0, 3.55, 0);
    barge.add(upperRoof);

    for (const [idx, lx] of ([-2.8, 0.0, 2.8] as const).entries()) {
      for (const lz of [-1.52, 1.52]) {
        const l = this.createSilkLanternUnit(0.18, 0.40, 'garlic', idx === 1 ? mats.silkCrimson : mats.silkAmber, true);
        l.position.set(lx, 2.52, lz);
        barge.add(l);

        const lr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 1.25, 6), mats.waterReflColumn);
        lr.position.set(lx, -2.72, lz);
        lr.renderOrder = 1;
        barge.add(lr);
      }
    }

    if (this.boatWakeMaterial) {
      const bargeWakeGeo = new THREE.PlaneGeometry(18.0, 6.8);
      bargeWakeGeo.rotateX(-Math.PI / 2);
      const bargeWake = new THREE.Mesh(bargeWakeGeo, this.boatWakeMaterial);
      bargeWake.name = 'DragonBargeWake';
      bargeWake.position.set(-5.8, 0.016, 0);
      bargeWake.renderOrder = 3;
      barge.add(bargeWake);
    }

    const bargeLight = new THREE.PointLight('#ff9a26', 4.6, 28, 1.3);
    bargeLight.position.set(0, 2.2, 0);
    bargeLight.userData.baseIntensity = 4.6;
    barge.add(bargeLight);
    this.warmLights.push(bargeLight);

    barge.position.set(-14, 0.02, -46);
    this.scene.add(barge);
    this.dragonBarge = barge;
  }

  /**
   * Wave 20: Twin Ceremonial Phoenix-Prow Escort Boats ("Đôi Thuyền Phượng Hộ Tống")
   * Gliding serenely alongside the Royal Dragon Barge with glowing silk-lantern cabins,
   * mirrored water reflections, and golden V-shaped Kelvin wakes.
   */
  private buildPhoenixEscortBoats(): void {
    this.phoenixBoats = [];
    const root = new THREE.Group();
    root.name = 'PhoenixEscortBoats';

    const hullMat = new THREE.MeshStandardMaterial({ color: '#130b08', roughness: 0.88 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a36b24', roughness: 0.38, metalness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffab38' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const specs: Array<{ baseZ: number; phase: number; ampX: number }> = [
      { baseZ: -39, phase: 0.6, ampX: 22 },
      { baseZ: -53, phase: 3.7, ampX: 24 }
    ];

    const hullGeo = new THREE.BoxGeometry(6.8, 0.52, 1.75);
    const prowGeo = new THREE.ConeGeometry(0.24, 1.45, 6);
    const cabinGeo = new THREE.CylinderGeometry(0.58, 0.58, 1.65, 6);
    const wakeGeo = new THREE.PlaneGeometry(12.5, 4.6);
    wakeGeo.rotateX(-Math.PI / 2);

    for (const s of specs) {
      const g = new THREE.Group();
      const hull = new THREE.Mesh(hullGeo, hullMat);
      hull.position.y = 0.25;
      g.add(hull);

      const prow = new THREE.Mesh(prowGeo, brassMat);
      prow.position.set(3.85, 0.95, 0);
      prow.rotation.z = -0.68;
      g.add(prow);

      const cabin = new THREE.Mesh(cabinGeo, glowMat);
      cabin.position.set(0, 1.15, 0);
      g.add(cabin);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.65, 6), hullMat);
      roof.position.set(0, 2.25, 0);
      g.add(roof);

      const cabinRefl = new THREE.Mesh(cabinGeo, reflMat);
      cabinRefl.position.set(0, -1.25, 0);
      cabinRefl.scale.set(1.15, 1.85, 1.15);
      cabinRefl.renderOrder = 1;
      g.add(cabinRefl);

      if (this.boatWakeMaterial) {
        const wake = new THREE.Mesh(wakeGeo, this.boatWakeMaterial);
        wake.position.set(-3.8, 0.015, 0);
        wake.renderOrder = 3;
        g.add(wake);
      }

      g.position.set(0, 0.02, s.baseZ);
      root.add(g);
      this.phoenixBoats.push({ group: g, baseZ: s.baseZ, phase: s.phase, ampX: s.ampX });
    }

    this.scene.add(root);
  }

  /**
   * Wave 24: 2 Quiet Silhouetted Bamboo Tea-Rafts ("Bè Trà Đêm") bobbing gently on the
   * outer flanks ([-26, 4] & [+26, -16]) with low curved canopies & warm bow lanterns.
   */
  private buildQuietTeaRafts(): void {
    this.quietTeaRafts = [];
    const root = new THREE.Group();
    root.name = 'QuietTeaRafts';

    const woodMat = new THREE.MeshStandardMaterial({ color: '#150e0a', roughness: 0.9 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffab38' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const spots: Array<[number, number, number, number]> = [
      [-26, 4, 0.35, 0.9],
      [26, -16, -0.55, 3.8]
    ];

    const deckGeo = new THREE.BoxGeometry(2.2, 0.16, 4.4);
    const canopyGeo = new THREE.CylinderGeometry(0.85, 0.85, 2.0, 8, 1, true, -Math.PI * 0.5, Math.PI);
    canopyGeo.rotateZ(Math.PI / 2);
    canopyGeo.rotateY(Math.PI / 2);
    const orbGeo = new THREE.SphereGeometry(0.16, 8, 6);

    for (const [rx, rz, rotY, phase] of spots) {
      const g = new THREE.Group();
      const deck = new THREE.Mesh(deckGeo, woodMat);
      deck.position.y = 0.08;
      g.add(deck);

      const canopy = new THREE.Mesh(canopyGeo, woodMat);
      canopy.position.set(0, 0.45, 0.25);
      g.add(canopy);

      const orb = new THREE.Mesh(orbGeo, glowMat);
      orb.position.set(0, 0.95, -1.75);
      g.add(orb);

      const refl = new THREE.Mesh(orbGeo, reflMat);
      refl.position.set(0, -1.05, -1.75);
      refl.scale.set(1.15, 1.85, 1.15);
      refl.renderOrder = 1;
      g.add(refl);

      g.position.set(rx, 0.02, rz);
      g.rotation.y = rotY;
      root.add(g);
      this.quietTeaRafts.push({ group: g, phase });
    }

    this.scene.add(root);
  }

  /**
   * Wave 20: Subtle Poetic Crescent Moon Reflection ("Trăng Non Đáy Nước") shimmering
   * softly on the pitch-black mirror water at (x = +2, z = -34, y = 0.015).
   */
  private buildSubmergedCrescentReflection(): void {
    const shimmerGeo = new THREE.PlaneGeometry(14.0, 38.0);
    shimmerGeo.rotateX(-Math.PI / 2);
    const mat = createMoonWaterShimmerMaterial();
    this.sharedShaderMats.push(mat);
    const crescent = new THREE.Mesh(shimmerGeo, mat);
    crescent.name = 'SubmergedCrescentReflection';
    crescent.position.set(1.5, 0.014, -28.0);
    crescent.renderOrder = 2;
    this.scene.add(crescent);
    this.crescentRefl = crescent;
  }

  /**
   * Wave 26: Cozy Floating Lantern-Makers' Workshop Boathouse ("Nhà Bè Làm Đèn Lồng") moored
   * at (-22, 18) with carved timber colonnade, curved upturned Vietnamese roof,
   * recessed shoji lattice windows with 3D mullions, 3D silk lanterns & rippled water reflections.
   */
  private buildLanternWorkshopRaft(): void {
    const hut = new THREE.Group();
    hut.name = 'LanternWorkshopRaft';
    const mats = this.sharedMats!;

    // Timber raft deck + stone mooring plinths & submerged pilings
    const raft = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.24, 4.6), mats.wetPierWood);
    raft.position.y = 0.14;
    hut.add(raft);

    const pilingGeo = new THREE.CylinderGeometry(0.11, 0.14, 1.8, 7);
    for (const px of [-2.75, 2.75]) {
      for (const pz of [-2.05, 2.05]) {
        const piling = new THREE.Mesh(pilingGeo, mats.carvedTimber);
        piling.position.set(px, -0.45, pz);
        hut.add(piling);
      }
    }

    const walls = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.25, 3.0), mats.carvedTimber);
    walls.position.set(0, 1.38, -0.15);
    hut.add(walls);

    // Corner timber columns & front veranda railing
    const postGeo = new THREE.CylinderGeometry(0.085, 0.10, 2.45, 7);
    for (const px of [-2.18, 2.18]) {
      for (const pz of [-1.68, 1.48]) {
        const post = new THREE.Mesh(postGeo, mats.carvedTimber);
        post.position.set(px, 1.48, pz);
        hut.add(post);
      }
    }

    // Sweeping upturned curved Vietnamese roof (replaces sharp black pyramid!)
    const roofGeo = createVietnameseCurvedRoofGeometry(6.6, 5.4, 2.4, 1.1, 1.55, 0.36, 8, 6);
    const roof = new THREE.Mesh(roofGeo, mats.pagodaRoof);
    roof.position.set(0, 2.52, -0.1);
    hut.add(roof);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.14, 0.22), mats.burnishedBrass);
    ridge.position.set(0, 4.08, -0.1);
    hut.add(ridge);

    // Recessed glowing shoji lattice windows with 3D wooden mullions on front AND side walls!
    const frontWin = this.createRecessedLatticeWindowGroup(2.15, 1.05, 5, 3);
    frontWin.position.set(0, 1.46, 1.38);
    hut.add(frontWin);

    for (const side of [-1, 1]) {
      const sideWin = this.createRecessedLatticeWindowGroup(1.35, 0.92, 3, 3);
      sideWin.position.set(side * 2.13, 1.46, -0.15);
      sideWin.rotation.y = side * Math.PI * 0.5;
      hut.add(sideWin);
    }

    // 3 glowing 3D Hoi An silk lanterns under the front eaves + soft rippled reflections
    for (const [idx, lx] of ([-1.45, 0.0, 1.45] as const).entries()) {
      const l = this.createSilkLanternUnit(0.16, 0.36, idx === 1 ? 'garlic' : 'pumpkin', idx === 1 ? mats.silkCrimson : mats.silkAmber, true);
      l.position.set(lx, 2.16, 1.75);
      hut.add(l);

      const lr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 1.25, 6), mats.waterReflColumn);
      lr.position.set(lx, -1.75, 1.75);
      lr.renderOrder = 1;
      hut.add(lr);
    }

    const winRefl = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.6), mats.waterReflColumn);
    winRefl.position.set(0, -1.35, 1.42);
    winRefl.renderOrder = 1;
    hut.add(winRefl);

    hut.position.set(-22, 0.02, 18);
    hut.rotation.y = 0.55;
    this.scene.add(hut);
    this.workshopRaft = hut;
  }

  /**
   * Wave 28: Twin Floating Bamboo Lantern-Drying Racks ("Giàn Phơi Đèn Lồng") beside the
   * Workshop Raft ([-17.2, 18.4] & [-26.8, 17.6]) holding 6 glowing newly-made paper lanterns.
   */
  private buildWorkshopDryingRacks(): void {
    const racks = new THREE.Group();
    racks.name = 'WorkshopDryingRacks';
    const mats = this.sharedMats!;

    const postGeo = new THREE.CylinderGeometry(0.05, 0.06, 2.2, 6);
    const barGeo = new THREE.CylinderGeometry(0.04, 0.04, 2.8, 6);
    barGeo.rotateZ(Math.PI / 2);

    for (const [rx, rz] of [[-17.2, 18.4], [-26.8, 17.6]]) {
      const g = new THREE.Group();
      for (const dx of [-1.25, 1.25]) {
        const p = new THREE.Mesh(postGeo, mats.carvedTimber);
        p.position.set(dx, 0.85, 0);
        g.add(p);
      }
      const bar = new THREE.Mesh(barGeo, mats.carvedTimber);
      bar.position.y = 1.9;
      g.add(bar);

      for (const [idx, lx] of ([-0.75, 0.0, 0.75] as const).entries()) {
        const l = this.createSilkLanternUnit(0.15, 0.34, 'pumpkin', idx === 1 ? mats.silkCrimson : mats.silkAmber, true);
        l.position.set(lx, 1.52, 0);
        g.add(l);

        const lr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.85, 6), mats.waterReflColumn);
        lr.position.set(lx, -1.65, 0);
        lr.renderOrder = 1;
        g.add(lr);
      }

      g.position.set(rx, 0, rz);
      g.rotation.y = 0.55;
      racks.add(g);
    }

    this.scene.add(racks);
  }

  /**
   * Wave 27: Floating Nocturnal Tea-House Boathouse ("Trà Quán Bè Đêm") moored at (+22, 18)
   * Symmetrically balancing the Lantern Workshop with recessed shoji lattice windows, curved roof & 3D lanterns.
   */
  private buildTeaHouseBoatRaft(): void {
    const tea = new THREE.Group();
    tea.name = 'TeaHouseBoatRaft';
    const mats = this.sharedMats!;

    const raft = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.24, 4.6), mats.wetPierWood);
    raft.position.y = 0.14;
    tea.add(raft);

    const pilingGeo = new THREE.CylinderGeometry(0.11, 0.14, 1.8, 7);
    for (const px of [-2.75, 2.75]) {
      for (const pz of [-2.05, 2.05]) {
        const piling = new THREE.Mesh(pilingGeo, mats.carvedTimber);
        piling.position.set(px, -0.45, pz);
        tea.add(piling);
      }
    }

    const walls = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.25, 3.0), mats.carvedTimber);
    walls.position.set(0, 1.38, -0.15);
    tea.add(walls);

    const postGeo = new THREE.CylinderGeometry(0.085, 0.10, 2.45, 7);
    for (const px of [-2.18, 2.18]) {
      for (const pz of [-1.68, 1.48]) {
        const post = new THREE.Mesh(postGeo, mats.carvedTimber);
        post.position.set(px, 1.48, pz);
        tea.add(post);
      }
    }

    const roofGeo = createVietnameseCurvedRoofGeometry(6.6, 5.4, 2.4, 1.1, 1.55, 0.36, 8, 6);
    const roof = new THREE.Mesh(roofGeo, mats.pagodaRoof);
    roof.position.set(0, 2.52, -0.1);
    tea.add(roof);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.14, 0.22), mats.burnishedBrass);
    ridge.position.set(0, 4.08, -0.1);
    tea.add(ridge);

    const frontWin = this.createRecessedLatticeWindowGroup(2.15, 1.05, 5, 3);
    frontWin.position.set(0, 1.46, 1.38);
    tea.add(frontWin);

    for (const side of [-1, 1]) {
      const sideWin = this.createRecessedLatticeWindowGroup(1.35, 0.92, 3, 3);
      sideWin.position.set(side * 2.13, 1.46, -0.15);
      sideWin.rotation.y = side * Math.PI * 0.5;
      tea.add(sideWin);
    }

    for (const [idx, lx] of ([-1.45, 0.0, 1.45] as const).entries()) {
      const l = this.createSilkLanternUnit(0.16, 0.36, idx === 1 ? 'garlic' : 'pumpkin', idx === 1 ? mats.silkCrimson : mats.silkAmber, true);
      l.position.set(lx, 2.16, 1.75);
      tea.add(l);

      const lr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 1.25, 6), mats.waterReflColumn);
      lr.position.set(lx, -1.75, 1.75);
      lr.renderOrder = 1;
      tea.add(lr);
    }

    const winRefl = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.6), mats.waterReflColumn);
    winRefl.position.set(0, -1.35, 1.42);
    winRefl.renderOrder = 1;
    tea.add(winRefl);

    tea.position.set(22, 0.02, 18);
    tea.rotation.y = -0.55;
    this.scene.add(tea);
    this.teaHouseRaft = tea;
  }

  /**
   * Wave 29: Bamboo Arrival Archway & Moored Tea Skiff beside the Floating Tea-House Raft
   * at (+17.2, 18.4), hung with 3 glowing silk lanterns + 3 mirrored water reflections.
   */
  private buildTeaHouseEntryArch(): void {
    const group = new THREE.Group();
    group.name = 'TeaHouseEntryArch';
    group.position.set(17.2, 0, 18.4);
    group.rotation.y = -0.55;

    const bambooMat = new THREE.MeshStandardMaterial({ color: '#17100b', roughness: 0.88 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffa838' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-1.4, -0.2, 0),
      new THREE.Vector3(0, 3.2, 0),
      new THREE.Vector3(1.4, -0.2, 0)
    );
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.06, 5, false), bambooMat));

    const orbGeo = new THREE.CylinderGeometry(0.15, 0.12, 0.34, 7);
    for (const t of [0.28, 0.5, 0.72]) {
      const pt = curve.getPoint(t);
      const l = new THREE.Mesh(orbGeo, glowMat);
      l.position.set(pt.x, pt.y - 0.34, 0);
      group.add(l);

      const lr = new THREE.Mesh(orbGeo, reflMat);
      lr.position.set(pt.x, -(pt.y - 0.34) * 1.08, 0);
      lr.scale.set(1.15, 1.85, 1.15);
      lr.renderOrder = 1;
      group.add(lr);
    }

    // Miniature moored wooden tea-delivery skiff beside the arch
    const skiff = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 3.2), bambooMat);
    skiff.position.set(2.2, 0.08, 1.4);
    skiff.rotation.y = 0.22;
    group.add(skiff);

    this.scene.add(group);
  }

  /**
   * Wave 34: 50 Low-to-Mid Altitude Brass-Framed Sky Lanterns + 50 Rippled Vertical Reflections
   * Framing the golden-amber lantern curtain just above the mirror-black waterline (x = -46..+46, z = -10..-66).
   */
  private buildLowMidBrassLanterns(): void {
    const count = 50;
    const rng = mulberry32(34342026);
    const baseGeo = createBrassLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      basePosArr[i * 4 + 0] = (rng() - 0.5) * 92.0;
      basePosArr[i * 4 + 1] = 7.0 + rng() * 21.0;
      basePosArr[i * 4 + 2] = -10.0 - rng() * 56.0;
      basePosArr[i * 4 + 3] = 36.0 + rng() * 18.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.36 + rng() * 0.42;
      paramsArr[i * 4 + 2] = 0.55 + rng() * 1.1;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.52;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeBrass = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createBrassLanternMaterial(isReflection);
      if (isReflection) {
        this.lowMidBrassReflMat = mat;
      } else {
        this.lowMidBrassMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'LowMidBrassLanternRefls' : 'LowMidBrassLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeBrass(true));
    this.scene.add(makeBrass(false));
    baseGeo.dispose();
  }

  /**
   * Wave 34: 24 Concentric Expanding Water Ripples beneath the Outer Lotus Rings &
   * East Viewing Pavilion water lanes.
   */
  private buildOuterSanctuaryRipples(): void {
    const count = 24;
    const rng = mulberry32(34352026);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      let sx: number;
      let sz: number;
      let sc: number;
      if (i < 10) {
        const ang = (i / 10) * Math.PI * 2;
        sx = 34 + Math.cos(ang) * 5.8;
        sz = -6 + Math.sin(ang) * 5.8;
        sc = 1.15 + rng() * 0.45;
      } else if (i < 20) {
        const ang = ((i - 10) / 10) * Math.PI * 2;
        sx = -46 + Math.cos(ang) * 6.2;
        sz = -12 + Math.sin(ang) * 6.2;
        sc = 1.15 + rng() * 0.45;
      } else {
        const ang = ((i - 20) / 4) * Math.PI * 2 + 0.4;
        sx = 34 + Math.cos(ang) * 4.5;
        sz = -24 + Math.sin(ang) * 4.5;
        sc = 1.65 + rng() * 0.45;
      }
      basePosArr[i * 4 + 0] = sx;
      basePosArr[i * 4 + 1] = 0.0;
      basePosArr[i * 4 + 2] = sz;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = 0.0;
      paramsArr[i * 4 + 3] = 0.0;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.outerSanctuaryRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.outerSanctuaryRippleMat, count);
    inst.name = 'OuterSanctuaryRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 34: East Floating Lantern-Viewing Pavilion Raft ("Thủy Đình Ngắm Đèn Đông") at (34, 0, -24)
   * Dark-lacquer timber platform with 4 corner brass hanging lanterns + mirror water reflections
   * and a central lotus-candle offering table.
   */
  private buildEastViewingPavilionRaft(): void {
    const raft = new THREE.Group();
    raft.name = 'EastViewingPavilionRaft';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#110a07', roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: '#ffb544' });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: '#ff801a',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    // Floating timber deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 5.6), darkWoodMat);
    deck.position.y = 0.14;
    raft.add(deck);

    // 4 corner posts + hanging brass lanterns + vertical mirror reflections
    const postGeo = new THREE.CylinderGeometry(0.09, 0.11, 2.75, 6);
    const lanternGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.42, 7);
    const capGeo = new THREE.ConeGeometry(0.24, 0.18, 7);
    const corners: Array<[number, number]> = [
      [-2.35, -2.35],
      [2.35, -2.35],
      [-2.35, 2.35],
      [2.35, 2.35]
    ];

    for (const [cx, cz] of corners) {
      const post = new THREE.Mesh(postGeo, darkWoodMat);
      post.position.set(cx, 1.52, cz);
      raft.add(post);

      const orb = new THREE.Mesh(lanternGeo, lanternGlowMat);
      orb.position.set(cx, 2.52, cz);
      raft.add(orb);

      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.set(cx, 2.82, cz);
      raft.add(cap);

      const refl = new THREE.Mesh(lanternGeo, reflGlowMat);
      refl.position.set(cx, -2.65, cz);
      refl.scale.set(1.18, 2.2, 1.18);
      refl.renderOrder = 1;
      raft.add(refl);
    }

    // Low dark-wood perimeter eaves beam & dark pitched canopy
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 1.15, 4), darkWoodMat);
    roof.position.y = 3.45;
    roof.rotation.y = Math.PI / 4;
    raft.add(roof);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 5), brassMat);
    finial.position.y = 4.08;
    raft.add(finial);

    // Central low lotus-candle offering table
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 0.42, 8), darkWoodMat);
    table.position.y = 0.45;
    raft.add(table);

    const centerFlame = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 5), lanternGlowMat);
    centerFlame.position.y = 0.76;
    raft.add(centerFlame);

    raft.position.set(34, 0.02, -24);
    raft.rotation.y = -0.32;
    this.eastPavilionRaft = raft;
    this.scene.add(raft);
  }

  /**
   * Wave 35: 64 High-Altitude Golden Sky Lanterns (y = 42..96m) + 64 Vertical Mirror Reflections
   * Sweeping gracefully across the pitch-black zenith void above the river of lanterns.
   */
  private buildHighAltitudeGoldLanterns(): void {
    const count = 64;
    const rng = mulberry32(35352026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (rng() - 0.5) * Math.PI * 1.65;
      const rad = 30 + rng() * 75;
      basePosArr[i * 4 + 0] = Math.sin(ang) * rad;
      basePosArr[i * 4 + 1] = 42 + rng() * 54;
      basePosArr[i * 4 + 2] = -Math.cos(ang) * rad - 4;
      basePosArr[i * 4 + 3] = 95 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.45 + rng() * 0.55;
      paramsArr[i * 4 + 2] = 0.9 + rng() * 1.4;
      paramsArr[i * 4 + 3] = 0.72 + rng() * 0.48;
      tintArr[i] = 0.15 + rng() * 0.85;
    }

    const identity = new THREE.Matrix4();
    const makeLayer = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.highAltGoldReflMat = mat;
      } else {
        this.highAltGoldMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'HighAltitudeGoldLanternRefls' : 'HighAltitudeGoldLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeLayer(true));
    this.scene.add(makeLayer(false));
    baseGeo.dispose();
  }

  /**
   * Wave 35: 32 Glowing Lotus Hoa Đăng + 32 Crisp Water Reflections drifting along the
   * West & East Pavilion Channels (16 west + 16 east) over the mirror-black water.
   */
  private buildWestEastChannelHoaDang(): void {
    const count = 32;
    const rng = mulberry32(35359901);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const isEast = i >= 16;
      const side = isEast ? 1 : -1;
      const localIdx = i % 16;
      const t = localIdx / 15;
      basePosArr[i * 4 + 0] = side * (22 + rng() * 14);
      basePosArr[i * 4 + 1] = 0.45 + rng() * 0.95;
      basePosArr[i * 4 + 2] = -34 + t * 24 + (rng() - 0.5) * 3.2;
      basePosArr[i * 4 + 3] = 0.04 + rng() * 0.055;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.95 + rng() * 0.55;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const lotusBaseGeo = createHoaDangGeometry();
    const identity = new THREE.Matrix4();

    const makeChannel = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.channelHoaDangReflMat = mat;
      } else {
        this.channelHoaDangMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'WestEastChannelHoaDangRefls' : 'WestEastChannelHoaDang';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeChannel(true));
    this.scene.add(makeChannel(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 35: West Floating Lantern-Viewing Pavilion Raft ("Thủy Đình Ngắm Đèn Tây") at (-34, 0, -24)
   * Symmetric counterpart to the East Pavilion Raft with dark timber, 4 brass hanging lanterns +
   * vertical water reflections, pitched canopy, and lotus-candle offering table.
   */
  private buildWestViewingPavilionRaft(): void {
    const raft = new THREE.Group();
    raft.name = 'WestViewingPavilionRaft';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#110a07', roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: '#ffb544' });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: '#ff801a',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 5.6), darkWoodMat);
    deck.position.y = 0.14;
    raft.add(deck);

    const postGeo = new THREE.CylinderGeometry(0.09, 0.11, 2.75, 6);
    const lanternGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.42, 7);
    const capGeo = new THREE.ConeGeometry(0.24, 0.18, 7);
    const corners: Array<[number, number]> = [
      [-2.35, -2.35],
      [2.35, -2.35],
      [-2.35, 2.35],
      [2.35, 2.35]
    ];

    for (const [cx, cz] of corners) {
      const post = new THREE.Mesh(postGeo, darkWoodMat);
      post.position.set(cx, 1.52, cz);
      raft.add(post);

      const orb = new THREE.Mesh(lanternGeo, lanternGlowMat);
      orb.position.set(cx, 2.52, cz);
      raft.add(orb);

      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.set(cx, 2.82, cz);
      raft.add(cap);

      const refl = new THREE.Mesh(lanternGeo, reflGlowMat);
      refl.position.set(cx, -2.65, cz);
      refl.scale.set(1.18, 2.2, 1.18);
      refl.renderOrder = 1;
      raft.add(refl);
    }

    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 1.15, 4), darkWoodMat);
    roof.position.y = 3.45;
    roof.rotation.y = Math.PI / 4;
    raft.add(roof);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 5), brassMat);
    finial.position.y = 4.08;
    raft.add(finial);

    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 0.42, 8), darkWoodMat);
    table.position.y = 0.45;
    raft.add(table);

    const centerFlame = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 5), lanternGlowMat);
    centerFlame.position.y = 0.76;
    raft.add(centerFlame);

    raft.position.set(-34, 0.02, -24);
    raft.rotation.y = 0.32;
    this.westPavilionRaft = raft;
    this.scene.add(raft);
  }

  /**
   * Wave 37: West Pavilion Floating Mooring Dock & Twin Lantern Posts ("Cầu Bến Thủy Đình Tây")
   * Symmetric counterpart to EastPavilionMooringDock beside WestViewingPavilionRaft, with twin
   * bronze mooring lantern posts and vertical additive mirror water reflections.
   */
  private buildWestPavilionMooringDock(): void {
    const dock = new THREE.Group();
    dock.name = 'WestPavilionMooringDock';
    const mats = this.sharedMats!;

    const walkway = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.18, 1.65), mats.wetPierWood);
    walkway.position.set(0, 0.14, 0);
    dock.add(walkway);

    const pilingGeo = new THREE.CylinderGeometry(0.08, 0.11, 1.35, 6);
    for (const px of [-2.2, 0, 2.2]) {
      for (const pz of [-0.66, 0.66]) {
        const piling = new THREE.Mesh(pilingGeo, mats.carvedTimber);
        piling.position.set(px, -0.42, pz);
        dock.add(piling);
      }
    }

    const postGeo = new THREE.CylinderGeometry(0.075, 0.095, 1.9, 6);
    const orbGeo = new THREE.CylinderGeometry(0.14, 0.11, 0.34, 7);
    const capGeo = new THREE.ConeGeometry(0.20, 0.14, 7);

    for (const pz of [-0.66, 0.66]) {
      const post = new THREE.Mesh(postGeo, mats.carvedTimber);
      post.position.set(2.35, 1.05, pz);
      dock.add(post);

      const orb = new THREE.Mesh(orbGeo, mats.silkAmber);
      orb.position.set(2.35, 1.88, pz);
      dock.add(orb);

      const cap = new THREE.Mesh(capGeo, mats.burnishedBrass);
      cap.position.set(2.35, 2.12, pz);
      dock.add(cap);

      const refl = new THREE.Mesh(orbGeo, mats.waterReflColumn);
      refl.position.set(2.35, -2.02, pz);
      refl.scale.set(1.16, 2.05, 1.16);
      refl.renderOrder = 1;
      dock.add(refl);
    }

    dock.position.set(-29.8, 0.02, -22.5);
    dock.rotation.y = 0.32;
    this.scene.add(dock);
  }

  /**
   * Wave 37: 32 Glowing Lotus Hoa Đăng + 32 Underwater Mirror Reflections drifting along the
   * West Pavilion Corridor (x = -38..-16, z = -34..-6), balancing EastCorridorHoaDang.
   */
  private buildWestCorridorHoaDang(): void {
    const count = 32;
    const rng = mulberry32(37372026);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      basePosArr[i * 4 + 0] = -38 + rng() * 22;
      basePosArr[i * 4 + 1] = 0.45 + rng() * 0.95;
      basePosArr[i * 4 + 2] = -34 + t * 28 + (rng() - 0.5) * 3.0;
      basePosArr[i * 4 + 3] = 0.042 + rng() * 0.052;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.92 + rng() * 0.48;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const lotusBaseGeo = createHoaDangGeometry();
    const identity = new THREE.Matrix4();

    const makeWestLotus = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.westCorridorHoaDangReflMat = mat;
      } else {
        this.westCorridorHoaDangMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'WestCorridorHoaDangRefls' : 'WestCorridorHoaDang';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeWestLotus(true));
    this.scene.add(makeWestLotus(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 37: 16 Concentric Golden-Rimmed Ripples pulsing softly around both the East & West
   * Viewing Pavilions and their floating mooring docks over the pitch-black mirror water.
   */
  private buildWestEastPavilionRipples(): void {
    const count = 16;
    const rng = mulberry32(37379901);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const isEast = i >= 8;
      const side = isEast ? 1 : -1;
      const localIdx = i % 8;
      const ang = (localIdx / 8) * Math.PI * 2 + (isEast ? 0.25 : -0.25);
      const rad = localIdx < 6 ? 4.4 + rng() * 1.4 : 2.2 + rng() * 0.8;
      const cx = localIdx < 6 ? side * 34.0 : side * 29.2;
      const cz = localIdx < 6 ? -24.0 : -23.6;

      basePosArr[i * 4 + 0] = cx + Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 0.0;
      basePosArr[i * 4 + 2] = cz + Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 1.35 + rng() * 0.55;
      paramsArr[i * 4 + 2] = 0.0;
      paramsArr[i * 4 + 3] = 0.0;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.pavilionRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.pavilionRippleMat, count);
    inst.name = 'WestEastPavilionRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 35: 48 Far-Sky Golden Lantern Curtain + 48 Rippled Vertical Water Reflections
   * Broad distant golden lantern band (x = -72..+72, y = 4..48, z = -52..-98) deepening the night horizon.
   */
  private buildFarCurtainSkyLanterns(): void {
    const count = 48;
    const rng = mulberry32(35352026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      basePosArr[i * 4 + 0] = (rng() - 0.5) * 144.0;
      basePosArr[i * 4 + 1] = 4.0 + rng() * 44.0;
      basePosArr[i * 4 + 2] = -52.0 - rng() * 46.0;
      basePosArr[i * 4 + 3] = 52.0 + rng() * 24.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.34 + rng() * 0.42;
      paramsArr[i * 4 + 2] = 0.65 + rng() * 1.3;
      paramsArr[i * 4 + 3] = 0.85 + rng() * 0.62;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeCurtain = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.farCurtainLanternReflMat = mat;
      } else {
        this.farCurtainLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FarCurtainSkyLanternRefls' : 'FarCurtainSkyLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeCurtain(true));
    this.scene.add(makeCurtain(false));
    baseGeo.dispose();
  }

  /**
   * Wave 35: 32 East-Corridor Drifting Lotus Hoa Đăng + 32 Underwater Mirror Reflections
   * Tracing a luminous water-lantern ribbon from the Release Pier toward the East Viewing Pavilion.
   */
  private buildEastCorridorHoaDang(): void {
    const count = 32;
    const rng = mulberry32(35362026);
    const lotusBaseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const curveX = 7.5 + t * 24.5 + Math.sin(t * Math.PI * 2.0) * 3.8 + (rng() - 0.5) * 4.2;
      const curveZ = 11.0 - t * 34.0 + (rng() - 0.5) * 4.4;

      basePosArr[i * 4 + 0] = curveX;
      basePosArr[i * 4 + 1] = 0.35 + rng() * 0.9;
      basePosArr[i * 4 + 2] = curveZ;
      basePosArr[i * 4 + 3] = 0.04 + rng() * 0.055;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.92 + rng() * 0.48;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeEastLotus = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.eastCorridorHoaDangReflMat = mat;
      } else {
        this.eastCorridorHoaDangMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'EastCorridorHoaDangRefls' : 'EastCorridorHoaDang';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeEastLotus(true));
    this.scene.add(makeEastLotus(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 35: East Pavilion Floating Mooring Dock & Twin Lantern Posts ("Cầu Bến Thủy Đình Đông")
   * Dark-lacquered timber gangway beside EastViewingPavilionRaft with glowing brass lanterns & mirror reflections.
   */
  private buildEastPavilionMooringDock(): void {
    const dock = new THREE.Group();
    dock.name = 'EastPavilionMooringDock';
    const mats = this.sharedMats!;

    // Grounded timber plank gangway extending seamlessly from EastViewingPavilionRaft toward WaterArchwayGate
    const walkway = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.18, 1.65), mats.wetPierWood);
    walkway.position.set(0, 0.14, 0);
    dock.add(walkway);

    const pilingGeo = new THREE.CylinderGeometry(0.08, 0.11, 1.35, 6);
    for (const px of [-2.2, 0, 2.2]) {
      for (const pz of [-0.66, 0.66]) {
        const piling = new THREE.Mesh(pilingGeo, mats.carvedTimber);
        piling.position.set(px, -0.42, pz);
        dock.add(piling);
      }
    }

    // Twin bronze mooring lantern posts + mirror water reflections
    const postGeo = new THREE.CylinderGeometry(0.075, 0.095, 1.9, 6);
    const orbGeo = new THREE.CylinderGeometry(0.14, 0.11, 0.34, 7);
    const capGeo = new THREE.ConeGeometry(0.20, 0.14, 7);

    for (const pz of [-0.66, 0.66]) {
      const post = new THREE.Mesh(postGeo, mats.carvedTimber);
      post.position.set(-2.35, 0.98, pz);
      dock.add(post);

      const orb = new THREE.Mesh(orbGeo, mats.silkAmber);
      orb.position.set(-2.35, 1.88, pz);
      dock.add(orb);

      const cap = new THREE.Mesh(capGeo, mats.burnishedBrass);
      cap.position.set(-2.35, 2.12, pz);
      dock.add(cap);

      const refl = new THREE.Mesh(orbGeo, mats.waterReflColumn);
      refl.position.set(-2.35, -2.02, pz);
      refl.scale.set(1.15, 2.0, 1.15);
      refl.renderOrder = 1;
      dock.add(refl);
    }

    dock.position.set(29.8, 0.02, -22.5);
    dock.rotation.y = -0.32;
    this.scene.add(dock);
  }

  /**
   * Wave 37: 56 Deep Northern Horizon Golden Sky Lanterns (z = -62..-96, y = 6..46m) +
   * 56 Mirrored Rippled Water Reflections enriching the central vanishing river of lanterns.
   */
  private buildNorthHorizonBrassLanterns(): void {
    const count = 56;
    const rng = mulberry32(37372026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 58 + (rng() - 0.5) * 6.5;
      basePosArr[i * 4 + 1] = 6 + rng() * 40;
      basePosArr[i * 4 + 2] = -62 - rng() * 34;
      basePosArr[i * 4 + 3] = 52 + rng() * 20;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.50 + rng() * 0.55;
      paramsArr[i * 4 + 2] = 0.75 + rng() * 1.2;
      paramsArr[i * 4 + 3] = 0.85 + rng() * 0.45;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeNorth = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.northHorizonBrassReflMat = mat;
      } else {
        this.northHorizonBrassMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'NorthHorizonBrassLanternRefls' : 'NorthHorizonBrassLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeNorth(true));
    this.scene.add(makeNorth(false));
    baseGeo.dispose();
  }

  /**
   * Wave 38: Grand Ceremonial Three-Bay Mirror-Water Gate ("Cổng Tam Quan Soi Gương Giữa Hồ")
   * Positioned at (0, 0, -56) framing the northern river of rising lanterns with 4 dark-lacquer
   * pillars, curved dark-wood eaves, and 6 glowing silk lanterns + stretched vertical water reflections.
   */
  private buildGrandLagoonMirrorGate(): void {
    const gate = new THREE.Group();
    gate.name = 'GrandLagoonMirrorGate';
    const mats = this.sharedMats!;

    const pillarPositions = [-7.2, -2.8, 2.8, 7.2];
    const outerPillarGeo = new THREE.CylinderGeometry(0.18, 0.24, 5.4, 8);
    const innerPillarGeo = new THREE.CylinderGeometry(0.24, 0.30, 6.8, 8);
    const plinthGeo = new THREE.CylinderGeometry(0.42, 0.56, 0.95, 8);

    for (let i = 0; i < pillarPositions.length; i++) {
      const px = pillarPositions[i];
      const isInner = i === 1 || i === 2;
      const h = isInner ? 6.8 : 5.4;

      const plinth = new THREE.Mesh(plinthGeo, mats.stoneMasonry);
      plinth.position.set(px, 0.05, 0);
      gate.add(plinth);

      const pillar = new THREE.Mesh(isInner ? innerPillarGeo : outerPillarGeo, mats.carvedTimber);
      pillar.position.set(px, h * 0.5, 0);
      gate.add(pillar);
    }

    const centerBeam = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 0.52), mats.carvedTimber);
    centerBeam.position.set(0, 6.2, 0);
    gate.add(centerBeam);

    const centerRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(9.2, 2.4, 6.8, 0.55, 1.25, 0.42, 8, 4),
      mats.pagodaRoof
    );
    centerRoof.position.set(0, 6.55, 0);
    gate.add(centerRoof);

    const centerRidge = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.20, 0.26), mats.darkRidgeTile);
    centerRidge.position.set(0, 7.82, 0);
    gate.add(centerRidge);

    for (const sx of [-5.0, 5.0]) {
      const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.28, 0.42), mats.carvedTimber);
      sideBeam.position.set(sx, 4.85, 0);
      gate.add(sideBeam);

      const sideRoof = new THREE.Mesh(
        createVietnameseCurvedRoofGeometry(5.6, 1.9, 4.2, 0.45, 0.95, 0.30, 6, 4),
        mats.pagodaRoof
      );
      sideRoof.position.set(sx, 5.05, 0);
      gate.add(sideRoof);
    }

    const lanternSpecs: Array<[number, number]> = [
      [-6.0, 4.15],
      [-4.0, 4.15],
      [-1.5, 5.35],
      [1.5, 5.35],
      [4.0, 4.15],
      [6.0, 4.15]
    ];

    for (const [idx, [lx, ly]] of lanternSpecs.entries()) {
      const orb = this.createSilkLanternUnit(0.22, 0.48, 'garlic', idx % 2 === 0 ? mats.silkAmber : mats.silkCrimson, true);
      orb.position.set(lx, ly, 0);
      gate.add(orb);

      const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 1.8, 6), mats.waterReflColumn);
      refl.position.set(lx, -ly * 0.95, 0);
      refl.renderOrder = 1;
      gate.add(refl);
    }

    gate.position.set(0, 0, -56);
    this.scene.add(gate);
  }

  /**
   * Wave 38: 28 Ceremonial Lotus Hoa Đăng + 28 Underwater Reflections drifting in a twin-ribbon
   * procession through the Grand Lagoon Mirror Gate (z = -66..-44).
   */
  private buildLagoonGateLotusProcession(): void {
    const count = 28;
    const rng = mulberry32(38389901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const ribbon = i % 2 === 0 ? -1 : 1;
      const t = Math.floor(i / 2) / 13;
      const z = -66 + t * 22 + (rng() - 0.5) * 1.4;
      const x = ribbon * (1.8 + Math.sin(t * Math.PI) * 3.6 + rng() * 1.6);
      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.45 + rng() * 0.85;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = 0.04 + rng() * 0.05;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 1.0 + rng() * 0.55;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeProc = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.gateLotusProcReflMat = mat;
      } else {
        this.gateLotusProcMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'LagoonGateLotusProcessionRefls' : 'LagoonGateLotusProcession';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeProc(true));
    this.scene.add(makeProc(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 38: 72 High-Zenith Golden Crown Sky Lanterns (y = 58..112m) + 72 Mirrored Water
   * Reflections forming an expansive overhead vault of warm floating lights on the ink-black sky.
   */
  private buildZenithCrownLanterns(): void {
    const count = 72;
    const rng = mulberry32(38382026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 18 + rng() * 92;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 58 + rng() * 54;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 10;
      basePosArr[i * 4 + 3] = 110 + rng() * 26;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.52;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.45;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.46;
      tintArr[i] = 0.1 + rng() * 0.9;
    }

    const identity = new THREE.Matrix4();
    const makeZenith = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.zenithCrownLanternReflMat = mat;
      } else {
        this.zenithCrownLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'ZenithCrownLanternRefls' : 'ZenithCrownLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeZenith(true));
    this.scene.add(makeZenith(false));
    baseGeo.dispose();
  }

  /**
   * Wave 39: 12 Concentric Golden Ripple Rings pulsing around the 4 pillars of the
   * Grand Lagoon Mirror Gate and along its ceremonial lotus-procession channel (z = -56).
   */
  private buildGrandGateConcentricRipples(): void {
    const count = 12;
    const rng = mulberry32(39391102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-7.2, -56.0, 1.5],
      [-2.8, -56.0, 1.65],
      [2.8, -56.0, 1.65],
      [7.2, -56.0, 1.5],
      [-4.2, -52.0, 1.3],
      [4.2, -52.0, 1.3],
      [-4.2, -60.0, 1.3],
      [4.2, -60.0, 1.3],
      [0.0, -56.0, 1.9],
      [0.0, -49.0, 1.4],
      [18.0, -58.0, 1.85],
      [-18.0, -58.0, 1.5]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.grandGateRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.grandGateRippleMat, count);
    inst.name = 'GrandGateConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 39: 44 Southern Sanctuary Mirror Sky Lanterns (z = +26..+68, y = 8..58m) +
   * 44 Vertical Water Reflections completing the 360-degree lantern horizon behind the Release Pier.
   */
  private buildSouthSanctuaryMirrorLanterns(): void {
    const count = 44;
    const rng = mulberry32(39392026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 56 + (rng() - 0.5) * 7.0;
      basePosArr[i * 4 + 1] = 8 + rng() * 50;
      basePosArr[i * 4 + 2] = 26 + rng() * 42;
      basePosArr[i * 4 + 3] = 56 + rng() * 20;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.48 + rng() * 0.52;
      paramsArr[i * 4 + 2] = 0.8 + rng() * 1.3;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.45;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeSouth = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.southSanctuaryLanternReflMat = mat;
      } else {
        this.southSanctuaryLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthSanctuaryMirrorLanternRefls' : 'SouthSanctuaryMirrorLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeSouth(true));
    this.scene.add(makeSouth(false));
    baseGeo.dispose();
  }

  /**
   * Wave 39: Northern Ceremonial Water Bell Tower ("Lầu Chuông Hoa Đăng Phía Bắc") at (18, 0, -58)
   * Dark-lacquer octagonal wooden water bell tower with hanging bronze bell, tiered eaves,
   * and 4 warm golden eave lanterns + 4 stretched underwater mirror reflections.
   */
  private buildCeremonialLanternBellTower(): void {
    const tower = new THREE.Group();
    tower.name = 'CeremonialLanternBellTower';
    const mats = this.sharedMats!;

    this.addMossyRockFoundation(tower, 0, 0, 2.8, 6, 801);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.65, 0.85, 8), mats.stoneMasonry);
    base.position.y = 0.08;
    tower.add(base);

    const pillarGeo = new THREE.CylinderGeometry(0.13, 0.16, 4.6, 8);
    const offsets: Array<[number, number]> = [
      [-1.35, -1.35],
      [1.35, -1.35],
      [-1.35, 1.35],
      [1.35, 1.35]
    ];
    for (const [ox, oz] of offsets) {
      const p = new THREE.Mesh(pillarGeo, mats.carvedTimber);
      p.position.set(ox, 2.65, oz);
      tower.add(p);
    }

    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 0.92, 10), mats.burnishedBrass);
    bell.position.y = 3.15;
    tower.add(bell);

    const lowerRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(5.6, 5.6, 1.6, 1.6, 1.15, 0.38, 6, 6),
      mats.pagodaRoof
    );
    lowerRoof.position.y = 4.85;
    tower.add(lowerRoof);

    const upperRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(3.6, 3.6, 0.35, 0.35, 1.05, 0.28, 5, 5),
      mats.pagodaRoof
    );
    upperRoof.position.y = 5.90;
    tower.add(upperRoof);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mats.burnishedBrass);
    finial.position.y = 7.05;
    tower.add(finial);

    for (const [ox, oz] of offsets) {
      const lx = ox * 1.24;
      const lz = oz * 1.24;

      const orb = this.createSilkLanternUnit(0.18, 0.40, 'pumpkin', mats.silkAmber, true);
      orb.position.set(lx, 4.45, lz);
      tower.add(orb);

      const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 1.55, 6), mats.waterReflColumn);
      refl.position.set(lx, -4.35, lz);
      refl.renderOrder = 1;
      tower.add(refl);
    }

    tower.position.set(18, 0, -58);
    this.scene.add(tower);
  }

  /**
   * Wave 40: Northern Ceremonial Water Drum Tower ("Lầu Trống Hoa Đăng Phía Bắc") at (-18, 0, -58)
   */
  private buildCeremonialLanternDrumTower(): void {
    const tower = new THREE.Group();
    tower.name = 'CeremonialLanternDrumTower';
    const mats = this.sharedMats!;
    const drumMat = new THREE.MeshStandardMaterial({ color: '#6b1c12', roughness: 0.52, metalness: 0.22 });

    this.addMossyRockFoundation(tower, 0, 0, 2.8, 6, 802);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.65, 0.85, 8), mats.stoneMasonry);
    base.position.y = 0.08;
    tower.add(base);

    const pillarGeo = new THREE.CylinderGeometry(0.13, 0.16, 4.6, 8);
    const offsets: Array<[number, number]> = [
      [-1.35, -1.35],
      [1.35, -1.35],
      [-1.35, 1.35],
      [1.35, 1.35]
    ];
    for (const [ox, oz] of offsets) {
      const p = new THREE.Mesh(pillarGeo, mats.carvedTimber);
      p.position.set(ox, 2.65, oz);
      tower.add(p);
    }

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.96, 12), drumMat);
    drum.rotation.z = Math.PI / 2;
    drum.position.y = 3.15;
    tower.add(drum);

    const lowerRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(5.6, 5.6, 1.6, 1.6, 1.15, 0.38, 6, 6),
      mats.pagodaRoof
    );
    lowerRoof.position.y = 4.85;
    tower.add(lowerRoof);

    const upperRoof = new THREE.Mesh(
      createVietnameseCurvedRoofGeometry(3.6, 3.6, 0.35, 0.35, 1.05, 0.28, 5, 5),
      mats.pagodaRoof
    );
    upperRoof.position.y = 5.90;
    tower.add(upperRoof);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mats.burnishedBrass);
    finial.position.y = 7.05;
    tower.add(finial);

    for (const [ox, oz] of offsets) {
      const lx = ox * 1.24;
      const lz = oz * 1.24;

      const orb = this.createSilkLanternUnit(0.18, 0.40, 'pumpkin', mats.silkAmber, true);
      orb.position.set(lx, 4.45, lz);
      tower.add(orb);

      const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 1.55, 6), mats.waterReflColumn);
      refl.position.set(lx, -4.35, lz);
      refl.renderOrder = 1;
      tower.add(refl);
    }

    tower.position.set(-18, 0, -58);
    this.scene.add(tower);
  }

  /**
   * Wave 40: 36 Glowing Lotus Hoa Đăng + 36 Crisp Underwater Reflections arranged in a sweeping
   * northern ceremonial crescent linking Drum Tower (-18,-58), Mirror Gate (0,-56), and Bell Tower (+18,-58).
   */
  private buildNorthSanctuaryLotusArc(): void {
    const count = 36;
    const rng = mulberry32(40409901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1; // -1 .. +1
      const x = t * 30 + (rng() - 0.5) * 2.4;
      const z = -52 - Math.cos(t * Math.PI * 0.5) * 10 + (rng() - 0.5) * 2.8;
      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.85;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = 0.038 + rng() * 0.048;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.98 + rng() * 0.52;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeArc = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.northLotusArcReflMat = mat;
      } else {
        this.northLotusArcMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'NorthSanctuaryLotusArcRefls' : 'NorthSanctuaryLotusArc';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeArc(true));
    this.scene.add(makeArc(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 40: 60 Cascading Golden Sky Lanterns (z = -72..-110, y = 14..78m) + 60 Mirrored Vertical
   * Water Reflections ascending behind the Grand Lagoon Mirror Gate into the pitch-black ink void.
   */
  private buildNorthSkyLanternCascade(): void {
    const count = 60;
    const rng = mulberry32(40402026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 48 + (rng() - 0.5) * 6.5;
      basePosArr[i * 4 + 1] = 14 + rng() * 64;
      basePosArr[i * 4 + 2] = -72 - rng() * 38;
      basePosArr[i * 4 + 3] = 74 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.46 + rng() * 0.54;
      paramsArr[i * 4 + 2] = 0.8 + rng() * 1.35;
      paramsArr[i * 4 + 3] = 0.8 + rng() * 0.46;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeCascade = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.northCascadeLanternReflMat = mat;
      } else {
        this.northCascadeLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'NorthSkyLanternCascadeRefls' : 'NorthSkyLanternCascade';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeCascade(true));
    this.scene.add(makeCascade(false));
    baseGeo.dispose();
  }

  /**
   * Wave 41: 18 Undulating Liquid-Gold Shimmer Bands across the mid-north mirror lagoon (z = -30..-56)
   * echoing the shimmering golden reflection veil cast by the Mirror Gate, Bell Tower & Drum Tower.
   */
  private buildMidLakeMirrorShimmerBands(): void {
    const count = 18;
    const rng = mulberry32(41412026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      colSpecArr[i * 4 + 0] = t * 32 + (rng() - 0.5) * 2.5;
      colSpecArr[i * 4 + 1] = 16 + rng() * 18;
      colSpecArr[i * 4 + 2] = -34 - rng() * 20;
      colSpecArr[i * 4 + 3] = rng() * Math.PI * 2;

      colWidthArr[i * 2 + 0] = 2.2 + rng() * 2.8;
      colWidthArr[i * 2 + 1] = 0.58 + rng() * 0.36;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    quad.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.midLakeShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(quad, this.midLakeShimmerMat, count);
    inst.name = 'MidLakeMirrorShimmerBands';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
  }

  /**
   * Wave 41: Twin Arched Dark-Lacquer Ceremonial Footbridges ("Cầu Nối Lầu Chuông - Lầu Trống")
   * Linking the Drum Tower (-18, -58) and Bell Tower (+18, -58) to GrandLagoonMirrorGate (±7.2, -56),
   * lined with 8 warm golden post lanterns + 8 stretched vertical underwater mirror reflections.
   */
  private buildDrumBellTowerBridgeWalkways(): void {
    const group = new THREE.Group();
    group.name = 'DrumBellTowerBridgeWalkways';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0f0906', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb544' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const plankGeo = new THREE.BoxGeometry(1.18, 0.14, 1.35);
    const postGeo = new THREE.CylinderGeometry(0.065, 0.08, 1.35, 6);
    const orbGeo = new THREE.CylinderGeometry(0.13, 0.10, 0.30, 7);
    const capGeo = new THREE.ConeGeometry(0.18, 0.13, 7);

    for (const side of [-1, 1]) {
      const steps = 9;
      for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1);
        const x = side * (7.6 + t * 8.6);
        const z = -56.2 - t * 1.6;
        const archY = 0.28 + Math.sin(t * Math.PI) * 0.95;

        const plank = new THREE.Mesh(plankGeo, darkWoodMat);
        plank.position.set(x, archY, z);
        plank.rotation.z = side * Math.cos(t * Math.PI) * 0.18;
        group.add(plank);

        if (i === 2 || i === 6) {
          for (const rz of [-0.62, 0.62]) {
            const post = new THREE.Mesh(postGeo, darkWoodMat);
            post.position.set(x, archY + 0.68, z + rz);
            group.add(post);

            const orb = new THREE.Mesh(orbGeo, glowMat);
            orb.position.set(x, archY + 1.38, z + rz);
            group.add(orb);

            const cap = new THREE.Mesh(capGeo, brassMat);
            cap.position.set(x, archY + 1.58, z + rz);
            group.add(cap);

            const refl = new THREE.Mesh(orbGeo, reflMat);
            refl.position.set(x, -(archY + 1.38) * 0.95, z + rz);
            refl.scale.set(1.15, 2.0, 1.15);
            refl.renderOrder = 1;
            group.add(refl);
          }
        }
      }
    }

    this.scene.add(group);
  }

  /**
   * Wave 41: 56 East & West Flank Horizon Sky Lanterns (28 east + 28 west, |x| = 58..92, y = 8..54m)
   * + 56 Rippled Vertical Water Reflections completing the 360-degree golden horizon ring.
   */
  private buildEastWestHorizonLanterns(): void {
    const count = 56;
    const rng = mulberry32(41418801);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const isEast = i >= 28;
      const side = isEast ? 1 : -1;
      const t = ((i % 28) / 27) * 2 - 1;
      basePosArr[i * 4 + 0] = side * (58 + rng() * 34);
      basePosArr[i * 4 + 1] = 8 + rng() * 46;
      basePosArr[i * 4 + 2] = t * 56 - 14 + (rng() - 0.5) * 6.0;
      basePosArr[i * 4 + 3] = 56 + rng() * 20;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.48 + rng() * 0.52;
      paramsArr[i * 4 + 2] = 0.78 + rng() * 1.25;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.44;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeEW = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.eastWestHorizonLanternReflMat = mat;
      } else {
        this.eastWestHorizonLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'EastWestHorizonLanternRefls' : 'EastWestHorizonLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeEW(true));
    this.scene.add(makeEW(false));
    baseGeo.dispose();
  }

  /**
   * Wave 42: Southern 3-Tier Water Lantern Pagoda ("Tháp Đèn Lồng Tứ Giác Phía Nam") at (0, 0, 56)
   * Rising straight out of the mirror-black southern sanctuary behind SouthCeremonialBridge,
   * with 3 tiered glowing amber chambers, dark-lacquer eaves, brass spire & vertical water reflections.
   */
  private buildSouthSanctuaryLanternPagoda(): void {
    const pagoda = new THREE.Group();
    pagoda.name = 'SouthSanctuaryLanternPagoda';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.36, metalness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb542' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    // Dark timber plinth resting on the black mirror water
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.52, 4.4), darkWoodMat);
    plinth.position.y = 0.22;
    pagoda.add(plinth);

    const tiers: Array<{ y: number; bodyW: number; bodyH: number; roofR: number; roofH: number }> = [
      { y: 1.45, bodyW: 2.5, bodyH: 1.9, roofR: 3.15, roofH: 0.92 },
      { y: 3.65, bodyW: 1.95, bodyH: 1.55, roofR: 2.48, roofH: 0.82 },
      { y: 5.55, bodyW: 1.42, bodyH: 1.25, roofR: 1.88, roofH: 0.78 }
    ];

    for (const tier of tiers) {
      const body = new THREE.Mesh(new THREE.BoxGeometry(tier.bodyW, tier.bodyH, tier.bodyW), darkWoodMat);
      body.position.y = tier.y;
      pagoda.add(body);

      const glow = new THREE.Mesh(
        new THREE.BoxGeometry(tier.bodyW * 0.76, tier.bodyH * 0.62, tier.bodyW * 0.76),
        glowMat
      );
      glow.position.y = tier.y;
      pagoda.add(glow);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(tier.roofR, tier.roofH, 4), darkWoodMat);
      roof.position.y = tier.y + tier.bodyH * 0.5 + tier.roofH * 0.46;
      roof.rotation.y = Math.PI / 4;
      pagoda.add(roof);

      const refl = new THREE.Mesh(
        new THREE.BoxGeometry(tier.bodyW * 0.82, tier.bodyH * 0.95, tier.bodyW * 0.82),
        reflMat
      );
      refl.position.y = -tier.y * 0.96;
      refl.renderOrder = 1;
      pagoda.add(refl);
    }

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 1.25, 7), brassMat);
    spire.position.y = 7.42;
    pagoda.add(spire);

    pagoda.position.set(0, 0, 56);
    this.scene.add(pagoda);
  }

  /**
   * Wave 42: 10 Concentric Golden Ripple Rings pulsing around the Southern Water Lantern Pagoda
   * and the dark-timber abutments of SouthCeremonialBridge.
   */
  private buildSouthPagodaConcentricRipples(): void {
    const count = 10;
    const rng = mulberry32(42421109);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [0.0, 56.0, 2.25],
      [-3.4, 56.0, 1.4],
      [3.4, 56.0, 1.4],
      [0.0, 52.2, 1.5],
      [0.0, 59.8, 1.5],
      [-5.5, 40.0, 1.45],
      [5.5, 40.0, 1.45],
      [0.0, 40.0, 1.6],
      [-2.8, 47.5, 1.25],
      [2.8, 47.5, 1.25]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.southPagodaRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southPagodaRippleMat, count);
    inst.name = 'SouthPagodaConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 42: 64 Ultra-Deep Northern Horizon Rising Sky Lanterns (z = -98..-138, y = 10..86m) +
   * 64 Vertical Mirror Reflections creating a seemingly endless luminous river of lanterns in the ink void.
   */
  private buildDeepHorizonRisingLanterns(): void {
    const count = 64;
    const rng = mulberry32(42422026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 76 + (rng() - 0.5) * 9.0;
      basePosArr[i * 4 + 1] = 10 + rng() * 76;
      basePosArr[i * 4 + 2] = -98 - rng() * 40;
      basePosArr[i * 4 + 3] = 86 + rng() * 28;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.52;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.4;
      paramsArr[i * 4 + 3] = 0.82 + rng() * 0.52;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeDeep = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.deepHorizonLanternReflMat = mat;
      } else {
        this.deepHorizonLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'DeepHorizonRisingLanternRefls' : 'DeepHorizonRisingLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeDeep(true));
    this.scene.add(makeDeep(false));
    baseGeo.dispose();
  }

  /**
   * Wave 43: Pair of Ceremonial Lotus-Canopy Lantern Barges ("Đôi Thuyền Hoa Đăng Rước Lễ Đông-Tây")
   * Silently gliding along the East (+26, -40) and West (-26, -40) lagoon flanks with glowing lotus
   * lanterns on deck and stretched golden underwater mirror reflections.
   */
  private buildFloatingLotusLanternBargePair(): void {
    const parent = new THREE.Group();
    parent.name = 'FloatingLotusLanternBargePair';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb642' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const specs: Array<{ baseX: number; baseZ: number; phase: number }> = [
      { baseX: -26, baseZ: -40, phase: 0.6 },
      { baseX: 26, baseZ: -40, phase: 3.7 }
    ];

    this.ceremonialBargePair = [];
    for (const spec of specs) {
      const barge = new THREE.Group();

      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 5.4), darkWoodMat);
      hull.position.y = 0.14;
      barge.add(hull);

      const prow = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.35, 4), darkWoodMat);
      prow.rotation.x = Math.PI / 2;
      prow.position.set(0, 0.24, -3.15);
      barge.add(prow);

      // Central glowing lotus lantern centerpiece + canopy posts
      const lotusCore = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), glowMat);
      lotusCore.position.set(0, 0.88, 0);
      barge.add(lotusCore);

      const lotusRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.10, 6, 12), brassMat);
      lotusRing.rotation.x = Math.PI / 2;
      lotusRing.position.set(0, 0.66, 0);
      barge.add(lotusRing);

      const coreRefl = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 6), reflMat);
      coreRefl.position.set(0, -1.15, 0);
      coreRefl.scale.set(1.15, 2.2, 1.15);
      coreRefl.renderOrder = 1;
      barge.add(coreRefl);

      // Fore & aft hanging bow lanterns + reflections
      const orbGeo = new THREE.CylinderGeometry(0.14, 0.11, 0.32, 7);
      for (const lz of [-2.25, 2.25]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.45, 6), darkWoodMat);
        pole.position.set(0, 0.85, lz);
        barge.add(pole);

        const orb = new THREE.Mesh(orbGeo, glowMat);
        orb.position.set(0, 1.55, lz);
        barge.add(orb);

        const orbRefl = new THREE.Mesh(orbGeo, reflMat);
        orbRefl.position.set(0, -1.62, lz);
        orbRefl.scale.set(1.15, 1.9, 1.15);
        orbRefl.renderOrder = 1;
        barge.add(orbRefl);
      }

      barge.position.set(spec.baseX, 0.02, spec.baseZ);
      parent.add(barge);
      this.ceremonialBargePair.push({ group: barge, baseX: spec.baseX, baseZ: spec.baseZ, phase: spec.phase });
    }

    this.scene.add(parent);
  }

  /**
   * Wave 43: 24 Glowing Lotus Hoa Đăng + 24 Underwater Reflections orbiting gently around
   * the Southern 3-Tier Water Lantern Pagoda (0, 0, 56).
   */
  private buildSouthPagodaLotusRing(): void {
    const count = 24;
    const rng = mulberry32(43439901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.18;
      const rad = 6.5 + rng() * 7.0;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 0.40 + rng() * 0.82;
      basePosArr[i * 4 + 2] = 56.0 + Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 0.038 + rng() * 0.048;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.94 + rng() * 0.52;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeRing = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.southPagodaLotusReflMat = mat;
      } else {
        this.southPagodaLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthPagodaLotusRingRefls' : 'SouthPagodaLotusRing';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeRing(true));
    this.scene.add(makeRing(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 43: 56 Upper-Zenith Golden Silk Sky Lanterns (y = 72..126m) + 56 Vertical Mirror Reflections
   * Extending the luminous golden canopy high into the pitch-black ink void.
   */
  private buildUpperZenithSilkLanterns(): void {
    const count = 56;
    const rng = mulberry32(43432026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 16 + rng() * 98;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 72 + rng() * 54;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 16;
      basePosArr[i * 4 + 3] = 122 + rng() * 28;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.40 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.45;
      paramsArr[i * 4 + 3] = 0.66 + rng() * 0.44;
      tintArr[i] = 0.12 + rng() * 0.88;
    }

    const identity = new THREE.Matrix4();
    const makeUpper = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.upperZenithSilkReflMat = mat;
      } else {
        this.upperZenithSilkMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'UpperZenithSilkLanternRefls' : 'UpperZenithSilkLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeUpper(true));
    this.scene.add(makeUpper(false));
    baseGeo.dispose();
  }

  /**
   * Wave 44: Southern Ceremonial Water Lantern Corridor ("Hàng Trụ Đèn Soi Bóng Đường Nam")
   * 8 dark-lacquer timber & brass water lantern posts lining the approach between
   * SouthCeremonialBridge (z = 40) and SouthSanctuaryLanternPagoda (z = 56), with vertical reflections.
   */
  private buildSouthPagodaLanternCorridor(): void {
    const group = new THREE.Group();
    group.name = 'SouthPagodaLanternCorridor';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0f0906', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb542' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const postGeo = new THREE.CylinderGeometry(0.08, 0.10, 2.25, 6);
    const orbGeo = new THREE.CylinderGeometry(0.15, 0.12, 0.36, 7);
    const capGeo = new THREE.ConeGeometry(0.22, 0.16, 7);

    const zPositions = [43.5, 47.0, 50.5, 53.5];
    for (const pz of zPositions) {
      for (const side of [-1, 1]) {
        const px = side * 4.4;

        const post = new THREE.Mesh(postGeo, darkWoodMat);
        post.position.set(px, 1.05, pz);
        group.add(post);

        const orb = new THREE.Mesh(orbGeo, glowMat);
        orb.position.set(px, 2.22, pz);
        group.add(orb);

        const cap = new THREE.Mesh(capGeo, brassMat);
        cap.position.set(px, 2.48, pz);
        group.add(cap);

        const refl = new THREE.Mesh(orbGeo, reflMat);
        refl.position.set(px, -2.32, pz);
        refl.scale.set(1.16, 2.1, 1.16);
        refl.renderOrder = 1;
        group.add(refl);
      }
    }

    this.scene.add(group);
  }

  /**
   * Wave 44: 14 Concentric Golden Ripple Rings pulsing along the East & West ceremonial barge
   * channels (x = ±26, z = -46..-34) and southern corridor approaches.
   */
  private buildBargeChannelConcentricRipples(): void {
    const count = 14;
    const rng = mulberry32(44441102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-26.0, -45.0, 1.55],
      [-26.0, -40.0, 1.75],
      [-26.0, -35.0, 1.55],
      [-21.5, -40.0, 1.35],
      [-30.5, -40.0, 1.35],
      [26.0, -45.0, 1.55],
      [26.0, -40.0, 1.75],
      [26.0, -35.0, 1.55],
      [21.5, -40.0, 1.35],
      [30.5, -40.0, 1.35],
      [-4.4, 47.0, 1.25],
      [4.4, 47.0, 1.25],
      [-4.4, 52.0, 1.25],
      [4.4, 52.0, 1.25]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.bargeChannelRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.bargeChannelRippleMat, count);
    inst.name = 'BargeChannelConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 44: 48 Intimate Mid-Low Inner-Lagoon Golden Silk Sky Lanterns (x = -24..+24, z = -34..-4, y = 4..34m)
   * + 48 Vertical Water Reflections enriching the primary foreground-to-midground sightline.
   */
  private buildInnerLagoonSilkLanterns(): void {
    const count = 48;
    const rng = mulberry32(44442026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 24 + (rng() - 0.5) * 4.5;
      basePosArr[i * 4 + 1] = 4 + rng() * 30;
      basePosArr[i * 4 + 2] = -4 - rng() * 30;
      basePosArr[i * 4 + 3] = 36 + rng() * 18;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.52 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.72 + rng() * 1.15;
      paramsArr[i * 4 + 3] = 0.76 + rng() * 0.42;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeInner = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.innerLagoonSilkReflMat = mat;
      } else {
        this.innerLagoonSilkMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'InnerLagoonSilkLanternRefls' : 'InnerLagoonSilkLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeInner(true));
    this.scene.add(makeInner(false));
    baseGeo.dispose();
  }

  /**
   * Wave 45: Twin Outer-Flank Ceremonial Water Lantern Arches ("Đôi Cổng Vòm Đèn Lồng Đông-Tây")
   * Positioned at (-42, 0, -24) and (+42, 0, -24), framing the outer lagoon horizon with dark-lacquer
   * timber portals and 6 warm golden silk lanterns + 6 stretched vertical underwater mirror reflections.
   */
  private buildEastWestMirrorLanternArches(): void {
    const group = new THREE.Group();
    group.name = 'EastWestMirrorLanternArches';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb544' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const pillarGeo = new THREE.CylinderGeometry(0.16, 0.20, 4.9, 8);
    const beamGeo = new THREE.BoxGeometry(0.42, 0.32, 6.2);
    const roofGeo = new THREE.BoxGeometry(1.15, 0.24, 7.2);
    const lanternGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.42, 7);
    const capGeo = new THREE.ConeGeometry(0.24, 0.16, 7);

    for (const side of [-1, 1]) {
      const arch = new THREE.Group();

      for (const pz of [-2.6, 2.6]) {
        const pillar = new THREE.Mesh(pillarGeo, darkWoodMat);
        pillar.position.set(0, 2.45, pz);
        arch.add(pillar);
      }

      const beam = new THREE.Mesh(beamGeo, darkWoodMat);
      beam.position.set(0, 4.65, 0);
      arch.add(beam);

      const roof = new THREE.Mesh(roofGeo, darkWoodMat);
      roof.position.set(0, 5.15, 0);
      arch.add(roof);

      for (const lz of [-1.7, 0, 1.7]) {
        const ly = lz === 0 ? 4.05 : 3.92;
        const orb = new THREE.Mesh(lanternGeo, glowMat);
        orb.position.set(0, ly, lz);
        arch.add(orb);

        const cap = new THREE.Mesh(capGeo, brassMat);
        cap.position.set(0, ly + 0.28, lz);
        arch.add(cap);

        const refl = new THREE.Mesh(lanternGeo, reflMat);
        refl.position.set(0, -ly * 0.95, lz);
        refl.scale.set(1.2, 2.3, 1.2);
        refl.renderOrder = 1;
        arch.add(refl);
      }

      arch.position.set(side * 42, 0, -24);
      group.add(arch);
    }

    this.scene.add(group);
  }

  /**
   * Wave 45: 32 Glowing Lotus Hoa Đăng + 32 Underwater Reflections drifting gracefully through
   * the outer West (-52..-36) and East (+36..+52) arch channels.
   */
  private buildOuterFlankLotusStreams(): void {
    const count = 32;
    const rng = mulberry32(45459901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const side = i < 16 ? -1 : 1;
      const t = (i % 16) / 15;
      basePosArr[i * 4 + 0] = side * (36 + rng() * 16);
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.88;
      basePosArr[i * 4 + 2] = -38 + t * 28 + (rng() - 0.5) * 2.8;
      basePosArr[i * 4 + 3] = 0.04 + rng() * 0.05;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.94 + rng() * 0.50;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeStream = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.outerFlankLotusReflMat = mat;
      } else {
        this.outerFlankLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'OuterFlankLotusStreamRefls' : 'OuterFlankLotusStreams';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeStream(true));
    this.scene.add(makeStream(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 45: 64 Panoramic Horizon Golden Veil Sky Lanterns (x = -96..+96, z = -78..-118, y = 20..92m)
   * + 64 Rippled Vertical Mirror Reflections enriching the sweeping night-sky golden curtain.
   */
  private buildHorizonGoldenVeilLanterns(): void {
    const count = 64;
    const rng = mulberry32(45452026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 96 + (rng() - 0.5) * 8.0;
      basePosArr[i * 4 + 1] = 20 + rng() * 72;
      basePosArr[i * 4 + 2] = -78 - rng() * 40;
      basePosArr[i * 4 + 3] = 88 + rng() * 26;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.50;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.4;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.48;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeVeil = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.horizonVeilLanternReflMat = mat;
      } else {
        this.horizonVeilLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'HorizonGoldenVeilLanternRefls' : 'HorizonGoldenVeilLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeVeil(true));
    this.scene.add(makeVeil(false));
    baseGeo.dispose();
  }

  /**
   * Wave 46: 12 Concentric Golden Ripple Rings pulsing around the pillars of
   * EastWestMirrorLanternArches (±42, -24) and along their outer lotus stream channels.
   */
  private buildOuterArchConcentricRipples(): void {
    const count = 12;
    const rng = mulberry32(46461102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-42.0, -26.6, 1.5],
      [-42.0, -21.4, 1.5],
      [-42.0, -24.0, 1.75],
      [-46.5, -24.0, 1.35],
      [-37.5, -28.0, 1.3],
      [-37.5, -20.0, 1.3],
      [42.0, -26.6, 1.5],
      [42.0, -21.4, 1.5],
      [42.0, -24.0, 1.75],
      [46.5, -24.0, 1.35],
      [37.5, -28.0, 1.3],
      [37.5, -20.0, 1.3]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.outerArchRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.outerArchRippleMat, count);
    inst.name = 'OuterArchConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 46: 16 Undulating Liquid-Gold Water Shimmer Ribbons across the southern mirror sanctuary
   * (z = +26..+54), echoing the warm reflections of SouthCeremonialBridge and SouthSanctuaryLanternPagoda.
   */
  private buildSouthOuterShimmerRibbons(): void {
    const count = 16;
    const rng = mulberry32(46465501);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      colSpecArr[i * 4 + 0] = t * 30 + (rng() - 0.5) * 2.6;
      colSpecArr[i * 4 + 1] = 14 + rng() * 16;
      colSpecArr[i * 4 + 2] = 28 + rng() * 24;
      colSpecArr[i * 4 + 3] = rng() * Math.PI * 2;

      colWidthArr[i * 2 + 0] = 2.0 + rng() * 2.6;
      colWidthArr[i * 2 + 1] = 0.54 + rng() * 0.34;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    quad.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.southOuterShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southOuterShimmerMat, count);
    inst.name = 'SouthOuterShimmerRibbons';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
  }

  /**
   * Wave 46: 52 Mid-Zenith Golden Brass Sky Lanterns (y = 46..102m, radius = 26..88m) +
   * 52 Vertical Water Reflections enriching the luminous overhead vault against the ink-black sky.
   */
  private buildMidZenithBrassLanterns(): void {
    const count = 52;
    const rng = mulberry32(46462026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 26 + rng() * 62;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 46 + rng() * 56;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 12;
      basePosArr[i * 4 + 3] = 102 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.50;
      paramsArr[i * 4 + 2] = 0.82 + rng() * 1.38;
      paramsArr[i * 4 + 3] = 0.72 + rng() * 0.46;
      tintArr[i] = 0.14 + rng() * 0.86;
    }

    const identity = new THREE.Matrix4();
    const makeMidZenith = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.midZenithBrassReflMat = mat;
      } else {
        this.midZenithBrassMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidZenithBrassLanternRefls' : 'MidZenithBrassLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeMidZenith(true));
    this.scene.add(makeMidZenith(false));
    baseGeo.dispose();
  }

  /**
   * Wave 47: Twin Southern Viewing Lantern Piers ("Đôi Bến Đèn Soi Bóng Đông-Tây Nam")
   * Dark-lacquer timber decks at (-20, 0, 52) and (+20, 0, 52) flanking SouthSanctuaryLanternPagoda,
   * each lit by 3 bronze-capped golden post lanterns + 3 stretched vertical underwater reflections.
   */
  private buildSouthHorizonLanternPiers(): void {
    const group = new THREE.Group();
    group.name = 'SouthHorizonLanternPiers';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb544' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const deckGeo = new THREE.BoxGeometry(5.2, 0.20, 2.2);
    const postGeo = new THREE.CylinderGeometry(0.075, 0.095, 1.95, 6);
    const orbGeo = new THREE.CylinderGeometry(0.14, 0.11, 0.34, 7);
    const capGeo = new THREE.ConeGeometry(0.20, 0.14, 7);

    for (const side of [-1, 1]) {
      const pier = new THREE.Group();

      const deck = new THREE.Mesh(deckGeo, darkWoodMat);
      deck.position.y = 0.12;
      pier.add(deck);

      for (const lx of [-2.1, 0.0, 2.1]) {
        const post = new THREE.Mesh(postGeo, darkWoodMat);
        post.position.set(lx, 1.05, -0.82);
        pier.add(post);

        const orb = new THREE.Mesh(orbGeo, glowMat);
        orb.position.set(lx, 2.02, -0.82);
        pier.add(orb);

        const cap = new THREE.Mesh(capGeo, brassMat);
        cap.position.set(lx, 2.26, -0.82);
        pier.add(cap);

        const refl = new THREE.Mesh(orbGeo, reflMat);
        refl.position.set(lx, -2.14, -0.82);
        refl.scale.set(1.16, 2.1, 1.16);
        refl.renderOrder = 1;
        pier.add(refl);
      }

      pier.position.set(side * 20, 0, 52);
      pier.rotation.y = side * 0.24;
      group.add(pier);
    }

    this.scene.add(group);
  }

  /**
   * Wave 47: 28 Glowing Lotus Hoa Đăng + 28 Crisp Underwater Reflections drifting around the
   * two Southern Viewing Lantern Piers (14 west + 14 east, |x| = 12..28, z = 44..60).
   */
  private buildSouthFlankLotusDrifts(): void {
    const count = 28;
    const rng = mulberry32(47479901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const side = i < 14 ? -1 : 1;
      const t = (i % 14) / 13;
      basePosArr[i * 4 + 0] = side * (12 + rng() * 16);
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.85;
      basePosArr[i * 4 + 2] = 44 + t * 16 + (rng() - 0.5) * 2.4;
      basePosArr[i * 4 + 3] = 0.038 + rng() * 0.048;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.94 + rng() * 0.48;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeSouthFlank = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.southFlankLotusReflMat = mat;
      } else {
        this.southFlankLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthFlankLotusDriftRefls' : 'SouthFlankLotusDrifts';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeSouthFlank(true));
    this.scene.add(makeSouthFlank(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 47: 60 Northwest & Northeast Diagonal Horizon Sky Lanterns (|x| = 48..108, z = -42..-102, y = 16..84m)
   * + 60 Rippled Vertical Mirror Reflections framing the grand diagonal sky flanks.
   */
  private buildNorthWestEastCrownLanterns(): void {
    const count = 60;
    const rng = mulberry32(47472026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const side = i < 30 ? -1 : 1;
      basePosArr[i * 4 + 0] = side * (48 + rng() * 60);
      basePosArr[i * 4 + 1] = 16 + rng() * 68;
      basePosArr[i * 4 + 2] = -42 - rng() * 60;
      basePosArr[i * 4 + 3] = 84 + rng() * 26;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.50;
      paramsArr[i * 4 + 2] = 0.82 + rng() * 1.38;
      paramsArr[i * 4 + 3] = 0.76 + rng() * 0.46;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeNWNE = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.nwNeCrownLanternReflMat = mat;
      } else {
        this.nwNeCrownLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'NorthWestEastCrownLanternRefls' : 'NorthWestEastCrownLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeNWNE(true));
    this.scene.add(makeNWNE(false));
    baseGeo.dispose();
  }

  /**
   * Wave 48: 12 Concentric Golden Ripple Rings pulsing around the Twin Southern Viewing Lantern Piers
   * (±20, 52) and their surrounding south-flank lotus drifts.
   */
  private buildSouthPierConcentricRipples(): void {
    const count = 12;
    const rng = mulberry32(48481102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-20.0, 52.0, 1.85],
      [-24.2, 52.0, 1.35],
      [-15.8, 52.0, 1.35],
      [-20.0, 47.8, 1.4],
      [-20.0, 56.2, 1.4],
      [-14.0, -28.0, 1.35],
      [20.0, 52.0, 1.85],
      [24.2, 52.0, 1.35],
      [15.8, 52.0, 1.35],
      [20.0, 47.8, 1.4],
      [20.0, 56.2, 1.4],
      [14.0, -28.0, 1.35]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.southPierRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southPierRippleMat, count);
    inst.name = 'SouthPierConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 48: 56 Southwest & Southeast Diagonal Horizon Sky Lanterns (|x| = 46..104, z = +34..+92, y = 14..78m)
   * + 56 Rippled Vertical Mirror Reflections completing the full 4-quadrant diagonal sky crown.
   */
  private buildSouthWestEastCrownLanterns(): void {
    const count = 56;
    const rng = mulberry32(48482026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const side = i < 28 ? -1 : 1;
      basePosArr[i * 4 + 0] = side * (46 + rng() * 58);
      basePosArr[i * 4 + 1] = 14 + rng() * 64;
      basePosArr[i * 4 + 2] = 34 + rng() * 58;
      basePosArr[i * 4 + 3] = 78 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.50;
      paramsArr[i * 4 + 2] = 0.80 + rng() * 1.32;
      paramsArr[i * 4 + 3] = 0.76 + rng() * 0.44;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeSWSE = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.swSeCrownLanternReflMat = mat;
      } else {
        this.swSeCrownLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthWestEastCrownLanternRefls' : 'SouthWestEastCrownLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeSWSE(true));
    this.scene.add(makeSWSE(false));
    baseGeo.dispose();
  }

  /**
   * Wave 48: Four Central-Lagoon Dark-Basalt Stone Water Lanterns ("Tứ Trụ Đèn Đá Soi Gương Giữa Hồ")
   * Standing serenely in the mirror-black water at (±14, 0, -28) and (±14, 0, -10) with glowing amber
   * fireboxes and stretched vertical underwater reflections.
   */
  private buildCentralLagoonMirrorStoneLanterns(): void {
    const group = new THREE.Group();
    group.name = 'CentralLagoonMirrorStoneLanterns';

    const basaltMat = new THREE.MeshStandardMaterial({ color: '#141317', roughness: 0.92, metalness: 0.08 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#9c6620', roughness: 0.42, metalness: 0.74 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb43f' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const baseGeo = new THREE.CylinderGeometry(0.46, 0.58, 0.42, 6);
    const stemGeo = new THREE.CylinderGeometry(0.18, 0.24, 1.35, 6);
    const fireGeo = new THREE.CylinderGeometry(0.24, 0.22, 0.46, 6);
    const capGeo = new THREE.ConeGeometry(0.56, 0.42, 6);
    const finialGeo = new THREE.SphereGeometry(0.10, 7, 5);

    const coords: Array<[number, number]> = [
      [-14, -28],
      [14, -28],
      [-14, -10],
      [14, -10]
    ];

    for (const [cx, cz] of coords) {
      const base = new THREE.Mesh(baseGeo, basaltMat);
      base.position.set(cx, 0.16, cz);
      group.add(base);

      const stem = new THREE.Mesh(stemGeo, basaltMat);
      stem.position.set(cx, 1.0, cz);
      group.add(stem);

      const fire = new THREE.Mesh(fireGeo, glowMat);
      fire.position.set(cx, 1.88, cz);
      group.add(fire);

      const cap = new THREE.Mesh(capGeo, basaltMat);
      cap.position.set(cx, 2.30, cz);
      group.add(cap);

      const finial = new THREE.Mesh(finialGeo, brassMat);
      finial.position.set(cx, 2.58, cz);
      group.add(finial);

      const refl = new THREE.Mesh(fireGeo, reflMat);
      refl.position.set(cx, -1.96, cz);
      refl.scale.set(1.2, 2.3, 1.2);
      refl.renderOrder = 1;
      group.add(refl);
    }

    this.scene.add(group);
  }

  /**
   * Wave 49: 12 Concentric Golden Halo Ripples pulsing around the 4 Central-Lagoon Stone Water Lanterns
   * (±14, -28 & ±14, -10) and along the primary central mirror reflection axis.
   */
  private buildStoneLanternHaloRipples(): void {
    const count = 12;
    const rng = mulberry32(49491102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-14.0, -28.0, 1.75],
      [14.0, -28.0, 1.75],
      [-14.0, -10.0, 1.75],
      [14.0, -10.0, 1.75],
      [-14.0, -19.0, 1.35],
      [14.0, -19.0, 1.35],
      [-7.0, -28.0, 1.3],
      [7.0, -28.0, 1.3],
      [-7.0, -10.0, 1.3],
      [7.0, -10.0, 1.3],
      [0.0, -24.0, 1.6],
      [0.0, -14.0, 1.5]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.stoneLanternRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.stoneLanternRippleMat, count);
    inst.name = 'StoneLanternHaloRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 49: 24 Glowing Lotus Hoa Đăng + 24 Crisp Underwater Reflections gently circling
   * the four Central-Lagoon Stone Water Lanterns (6 per stone lantern).
   */
  private buildCentralStoneLotusDrift(): void {
    const count = 24;
    const rng = mulberry32(49499901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const centers: Array<[number, number]> = [
      [-14, -28],
      [14, -28],
      [-14, -10],
      [14, -10]
    ];

    for (let i = 0; i < count; i++) {
      const [cx, cz] = centers[Math.floor(i / 6)];
      const ang = ((i % 6) / 6) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const rad = 2.4 + rng() * 2.8;
      basePosArr[i * 4 + 0] = cx + Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 0.40 + rng() * 0.80;
      basePosArr[i * 4 + 2] = cz + Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 0.036 + rng() * 0.044;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.92 + rng() * 0.46;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeStoneLotus = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.centralStoneLotusReflMat = mat;
      } else {
        this.centralStoneLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'CentralStoneLotusDriftRefls' : 'CentralStoneLotusDrift';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeStoneLotus(true));
    this.scene.add(makeStoneLotus(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 49: 64 Panoramic Outer-Ring Amber Sky Lanterns (radius = 86..126m, y = 22..94m) +
   * 64 Vertical Mirror Reflections enveloping the distant pitch-black horizon in a 360-degree glow.
   */
  private buildHorizonCrownAmberLanterns(): void {
    const count = 64;
    const rng = mulberry32(49492026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 86 + rng() * 40;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 22 + rng() * 72;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 8;
      basePosArr[i * 4 + 3] = 92 + rng() * 26;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.4;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.46;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeOuterRing = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.outerRingAmberReflMat = mat;
      } else {
        this.outerRingAmberMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'HorizonCrownAmberLanternRefls' : 'HorizonCrownAmberLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeOuterRing(true));
    this.scene.add(makeOuterRing(false));
    baseGeo.dispose();
  }

  /**
   * Monumental 3-Tiered Central Hero Golden Moon Sanctuary Pagoda ("Bảo Điện Nguyệt Đăng Tam Tầng")
   * Rising ~19.5m tall from a mossy granite rock island & carved stone terrace at (0, 0, -78)
   * directly beneath the luminous Moon along the forward spawn vista axis.
   */
  private buildGrandGoldenLotusSanctuaryPavilion(): void {
    const pav = new THREE.Group();
    pav.name = 'GrandGoldenLotusSanctuaryPavilion';
    const mats = this.sharedMats!;

    // 1. Layered mossy granite island & 2-step carved stone masonry terrace
    this.addMossyRockFoundation(pav, 0, 0, 9.5, 12, 951);
    const islandStone = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 10.6, 1.35, 10), mats.stoneMasonry);
    islandStone.position.y = 0.05;
    pav.add(islandStone);

    const upperTerrace = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 7.1, 0.65, 8), mats.stoneMasonry);
    upperTerrace.position.y = 1.02;
    pav.add(upperTerrace);

    // Waterfront stone staircase facing the forward lagoon (+Z)
    for (let s = 0; s < 4; s++) {
      const stair = new THREE.Mesh(new THREE.BoxGeometry(3.4 - s * 0.25, 0.24, 0.65), mats.stoneMasonry);
      stair.position.set(0, 0.32 + s * 0.24, 7.6 - s * 0.55);
      pav.add(stair);
    }

    // 4 Corner stone guardian lanterns guarding the terrace
    for (const [sx, sz] of [[-5.6, 5.6], [5.6, 5.6], [-5.6, -5.6], [5.6, -5.6]]) {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.35, 6), mats.stoneMasonry);
      ped.position.set(sx, 1.38, sz);
      pav.add(ped);

      const fire = this.createSilkLanternUnit(0.22, 0.42, 'cylinder', mats.silkGold, true);
      fire.position.set(sx, 2.22, sz);
      pav.add(fire);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.38, 6), mats.pagodaRoof);
      cap.position.set(sx, 2.62, sz);
      pav.add(cap);
    }

    // 2. Three Ascending Pagoda Tiers with recessed golden lattice sanctums & curved upturned roofs
    const tiers = [
      { yBase: 1.35, radius: 5.1, height: 4.5, roofW: 13.4, roofTop: 6.2, roofH: 1.75, flare: 0.62, winW: 2.35, winH: 2.45 },
      { yBase: 6.25, radius: 3.7, height: 3.9, roofW: 9.8, roofTop: 4.2, roofH: 1.55, flare: 0.48, winW: 1.85, winH: 2.05 },
      { yBase: 10.65, radius: 2.45, height: 3.3, roofW: 6.8, roofTop: 0.85, roofH: 1.65, flare: 0.38, winW: 1.25, winH: 1.65 }
    ];

    for (let tIdx = 0; tIdx < tiers.length; tIdx++) {
      const t = tiers[tIdx];
      // Carved timber core enclosure
      const coreWall = new THREE.Mesh(new THREE.CylinderGeometry(t.radius * 0.72, t.radius * 0.76, t.height, 8), mats.carvedTimber);
      coreWall.position.y = t.yBase + t.height * 0.5;
      pav.add(coreWall);

      // Recessed glowing golden lattice sanctum screens on 4 cardinal faces (high-warmth luminous gold)
      for (let f = 0; f < 4; f++) {
        const ang = (f / 4) * Math.PI * 2;
        const win = this.createRecessedLatticeWindowGroup(
          t.winW * 1.12,
          t.winH * 1.08,
          4,
          3,
          mats.sanctuaryWindow
        );
        const wDist = t.radius * 0.76;
        win.position.set(Math.sin(ang) * wDist, t.yBase + t.height * 0.52, Math.cos(ang) * wDist);
        win.rotation.y = ang;
        pav.add(win);
      }

      // Warm golden inner sanctum ambient halo illuminating each tier gallery
      const tierHalo = new THREE.Mesh(new THREE.SphereGeometry(t.radius * 0.92, 12, 8), mats.halo);
      tierHalo.position.y = t.yBase + t.height * 0.55;
      tierHalo.renderOrder = 4;
      pav.add(tierHalo);

      // 8 perimeter carved timber columns + 8 glowing 3D golden eaves lanterns on EVERY tier
      const pillarGeo = new THREE.CylinderGeometry(0.14 - tIdx * 0.02, 0.18 - tIdx * 0.02, t.height, 8);
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const px = Math.cos(ang) * t.radius;
        const pz = Math.sin(ang) * t.radius;

        const pillar = new THREE.Mesh(pillarGeo, mats.carvedTimber);
        pillar.position.set(px, t.yBase + t.height * 0.5, pz);
        pav.add(pillar);

        const lx = Math.cos(ang) * (t.roofW * 0.45);
        const lz = Math.sin(ang) * (t.roofW * 0.45);
        const orb = this.createSilkLanternUnit(
          0.26 - tIdx * 0.025,
          0.54 - tIdx * 0.05,
          'garlic',
          i % 2 === 0 ? mats.silkGold : mats.silkAmber,
          true
        );
        orb.position.set(lx, t.yBase + t.height - 0.12, lz);
        pav.add(orb);

        if (tIdx === 0) {
          const orbRefl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.14, 2.5, 6), mats.waterReflColumn);
          orbRefl.position.set(lx, -3.8, lz);
          orbRefl.renderOrder = 1;
          pav.add(orbRefl);
        }
      }

      // Warm amber soffit under-eaves + sweeping upturned curved Vietnamese pagoda roof
      const soffit = new THREE.Mesh(
        createVietnameseCurvedRoofGeometry(t.roofW * 0.96, t.roofW * 0.96, t.roofTop * 0.96, t.roofTop * 0.96, t.roofH * 0.94, t.flare * 0.94, 8, 6),
        mats.soffitTimber
      );
      soffit.position.y = t.yBase + t.height - 0.22;
      pav.add(soffit);

      const roof = new THREE.Mesh(
        createVietnameseCurvedRoofGeometry(t.roofW, t.roofW, t.roofTop, t.roofTop, t.roofH, t.flare, 8, 8),
        mats.pagodaRoofOuter
      );
      roof.position.y = t.yBase + t.height - 0.15;
      pav.add(roof);

      // Subtle gilded eaves collar rim catching golden amber light around each tier
      const eaveRim = new THREE.Mesh(new THREE.TorusGeometry(t.roofW * 0.47, 0.075, 6, 8), mats.burnishedBrass);
      eaveRim.rotation.x = Math.PI / 2;
      eaveRim.rotation.z = Math.PI / 8;
      eaveRim.position.y = t.yBase + t.height - 0.18;
      pav.add(eaveRim);
    }

    // 3. Monumental gilded bronze lotus finial spire crowning the 3rd tier (reaching ~28m when scaled 1.45x)
    const finialGeo = mergeNormalized(createLotusFinialParts(0, 0, 0, 3.4));
    const spire = new THREE.Mesh(finialGeo, mats.burnishedBrass);
    spire.position.y = 15.35;
    pav.add(spire);

    const spireHalo = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 8), mats.halo);
    spireHalo.position.y = 16.9;
    spireHalo.renderOrder = 4;
    pav.add(spireHalo);

    // Tall shimmering golden reflection column on the mirror lake
    const sanctRefl = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 14.5), mats.waterReflColumn);
    sanctRefl.position.set(0, -6.2, 5.2);
    sanctRefl.renderOrder = 1;
    pav.add(sanctRefl);

    pav.scale.setScalar(1.45);
    pav.position.set(0, 0, -76);
    this.scene.add(pav);
  }

  /**
   * Wave 50 Milestone: 40 Sacred Mandala Lotus Hoa Đăng (16 inner + 24 outer) + 40 Underwater Reflections
   * Orbiting GrandGoldenLotusSanctuaryPavilion at (0, 0, -78).
   */
  private buildSanctuaryLotusMandala(): void {
    const count = 40;
    const rng = mulberry32(50509901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const isInner = i < 16;
      const idx = isInner ? i : i - 16;
      const ringTotal = isInner ? 16 : 24;
      const ang = (idx / ringTotal) * Math.PI * 2 + (isInner ? 0 : Math.PI / 24);
      const rad = isInner ? 8.2 + rng() * 1.4 : 13.4 + rng() * 2.2;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 0.44 + rng() * 0.88;
      basePosArr[i * 4 + 2] = -78.0 + Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 0.036 + rng() * 0.044;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = (isInner ? 1.05 : 0.92) + rng() * 0.45;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeMandala = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.sanctuaryMandalaReflMat = mat;
      } else {
        this.sanctuaryMandalaMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SanctuaryLotusMandalaRefls' : 'SanctuaryLotusMandala';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeMandala(true));
    this.scene.add(makeMandala(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 50 Milestone: 80 Celestial Zenith River Sky Lanterns (z = -58..-122, y = 26..124m) +
   * 80 Rippled Vertical Mirror Reflections crowning the northern Golden Lotus Sanctuary Pavilion.
   */
  private buildMilestoneZenithLanternRiver(): void {
    const count = 80;
    const rng = mulberry32(50502026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 52 + Math.sin(t * Math.PI * 2) * 8 + (rng() - 0.5) * 7.0;
      basePosArr[i * 4 + 1] = 26 + rng() * 98;
      basePosArr[i * 4 + 2] = -58 - rng() * 64;
      basePosArr[i * 4 + 3] = 116 + rng() * 28;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.52;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.45;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.48;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeRiver = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.milestoneRiverReflMat = mat;
      } else {
        this.milestoneRiverMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MilestoneZenithLanternRiverRefls' : 'MilestoneZenithLanternRiver';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeRiver(true));
    this.scene.add(makeRiver(false));
    baseGeo.dispose();
  }

  /**
   * Wave 51: 14 Concentric Golden Ripple Rings pulsing around GrandGoldenLotusSanctuaryPavilion
   * (0, 0, -78) and along the ceremonial approach from GrandLagoonMirrorGate.
   */
  private buildSanctuaryPavilionConcentricRipples(): void {
    const count = 14;
    const rng = mulberry32(51511102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [0.0, -78.0, 2.6],
      [-6.5, -78.0, 1.65],
      [6.5, -78.0, 1.65],
      [0.0, -84.5, 1.75],
      [0.0, -71.5, 1.65],
      [-4.8, -82.8, 1.45],
      [4.8, -82.8, 1.45],
      [-4.8, -73.2, 1.45],
      [4.8, -73.2, 1.45],
      [0.0, -66.5, 1.4],
      [-2.2, -62.5, 1.25],
      [2.2, -62.5, 1.25],
      [-2.2, -68.5, 1.25],
      [2.2, -68.5, 1.25]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.sanctuaryPavRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.sanctuaryPavRippleMat, count);
    inst.name = 'SanctuaryPavilionConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 51: Dark-Basalt Ceremonial Stepping-Stone Causeway ("Lối Đá Đèn Lồng Dẫn Bảo Điện")
   * 10 stepping stones crossing the black mirror water from GrandLagoonMirrorGate (z = -59)
   * to GrandGoldenLotusSanctuaryPavilion (z = -72), flanked by 6 bronze water lanterns + reflections.
   */
  private buildSanctuaryCausewayLanternSteppingStones(): void {
    const group = new THREE.Group();
    group.name = 'SanctuaryCausewayLanternSteppingStones';

    const basaltMat = new THREE.MeshStandardMaterial({ color: '#141317', roughness: 0.92, metalness: 0.06 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.4, metalness: 0.76 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb544' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const stoneGeo = new THREE.CylinderGeometry(0.72, 0.82, 0.24, 7);
    const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.82, 6);
    const fireGeo = new THREE.CylinderGeometry(0.12, 0.11, 0.24, 6);
    const capGeo = new THREE.ConeGeometry(0.24, 0.18, 6);

    const stoneCount = 10;
    for (let i = 0; i < stoneCount; i++) {
      const t = i / (stoneCount - 1);
      const z = -59.0 - t * 13.0;
      const x = Math.sin(t * Math.PI) * 1.1;

      const stone = new THREE.Mesh(stoneGeo, basaltMat);
      stone.position.set(x, -0.02, z);
      stone.rotation.y = i * 0.7;
      group.add(stone);

      if (i === 1 || i === 4 || i === 7) {
        for (const side of [-1, 1]) {
          const lx = x + side * 1.65;
          const post = new THREE.Mesh(postGeo, basaltMat);
          post.position.set(lx, 0.24, z);
          group.add(post);

          const fire = new THREE.Mesh(fireGeo, glowMat);
          fire.position.set(lx, 0.76, z);
          group.add(fire);

          const cap = new THREE.Mesh(capGeo, brassMat);
          cap.position.set(lx, 0.98, z);
          group.add(cap);

          const refl = new THREE.Mesh(fireGeo, reflMat);
          refl.position.set(lx, -0.86, z);
          refl.scale.set(1.16, 2.0, 1.16);
          refl.renderOrder = 1;
          group.add(refl);
        }
      }
    }

    this.scene.add(group);
  }

  /**
   * Wave 51: 64 Far-North Silk Curtain Sky Lanterns (z = -112..-156, y = 18..108m) +
   * 64 Rippled Vertical Mirror Reflections rising behind GrandGoldenLotusSanctuaryPavilion.
   */
  private buildFarNorthSilkCurtainLanterns(): void {
    const count = 64;
    const rng = mulberry32(51512026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 88 + (rng() - 0.5) * 9.0;
      basePosArr[i * 4 + 1] = 18 + rng() * 90;
      basePosArr[i * 4 + 2] = -112 - rng() * 44;
      basePosArr[i * 4 + 3] = 104 + rng() * 28;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.50;
      paramsArr[i * 4 + 2] = 0.86 + rng() * 1.44;
      paramsArr[i * 4 + 3] = 0.80 + rng() * 0.50;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeCurtain = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.farNorthSilkCurtainReflMat = mat;
      } else {
        this.farNorthSilkCurtainMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FarNorthSilkCurtainLanternRefls' : 'FarNorthSilkCurtainLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeCurtain(true));
    this.scene.add(makeCurtain(false));
    baseGeo.dispose();
  }

  /**
   * Wave 52: Four Sanctuary Flank Lantern Beacons ("Tứ Tháp Đèn Canh Bảo Điện")
   * Slender dark-lacquer wooden lantern beacon towers guarding GrandGoldenLotusSanctuaryPavilion
   * at (±14, 0, -70) and (±14, 0, -86) with glowing amber beacons + stretched vertical water reflections.
   */
  private buildSanctuaryFlankLanternBeacons(): void {
    const group = new THREE.Group();
    group.name = 'SanctuaryFlankLanternBeacons';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.36, metalness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb844' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const baseGeo = new THREE.CylinderGeometry(0.68, 0.84, 0.44, 6);
    const mastGeo = new THREE.CylinderGeometry(0.14, 0.19, 3.8, 6);
    const fireGeo = new THREE.CylinderGeometry(0.28, 0.24, 0.62, 7);
    const roofGeo = new THREE.ConeGeometry(0.68, 0.52, 6);
    const finialGeo = new THREE.SphereGeometry(0.11, 7, 5);

    const coords: Array<[number, number]> = [
      [-14, -70],
      [14, -70],
      [-14, -86],
      [14, -86]
    ];

    for (const [bx, bz] of coords) {
      const base = new THREE.Mesh(baseGeo, darkWoodMat);
      base.position.set(bx, 0.18, bz);
      group.add(base);

      const mast = new THREE.Mesh(mastGeo, darkWoodMat);
      mast.position.set(bx, 2.25, bz);
      group.add(mast);

      const fire = new THREE.Mesh(fireGeo, glowMat);
      fire.position.set(bx, 4.35, bz);
      group.add(fire);

      const roof = new THREE.Mesh(roofGeo, darkWoodMat);
      roof.position.set(bx, 4.92, bz);
      group.add(roof);

      const finial = new THREE.Mesh(finialGeo, brassMat);
      finial.position.set(bx, 5.26, bz);
      group.add(finial);

      const refl = new THREE.Mesh(fireGeo, reflMat);
      refl.position.set(bx, -4.25, bz);
      refl.scale.set(1.22, 2.4, 1.22);
      refl.renderOrder = 1;
      group.add(refl);
    }

    this.scene.add(group);
  }

  /**
   * Wave 52: 32 Glowing Lotus Hoa Đăng + 32 Underwater Reflections forming a sweeping northern
   * garland arc behind GrandGoldenLotusSanctuaryPavilion (x = -36..+36, z = -98..-84).
   */
  private buildFarNorthLotusGarland(): void {
    const count = 32;
    const rng = mulberry32(52529901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 36 + (rng() - 0.5) * 2.6;
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.85;
      basePosArr[i * 4 + 2] = -86 - Math.cos(t * Math.PI * 0.5) * 12 + (rng() - 0.5) * 2.8;
      basePosArr[i * 4 + 3] = 0.036 + rng() * 0.046;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.94 + rng() * 0.50;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeGarland = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.farNorthLotusGarlandReflMat = mat;
      } else {
        this.farNorthLotusGarlandMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FarNorthLotusGarlandRefls' : 'FarNorthLotusGarland';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeGarland(true));
    this.scene.add(makeGarland(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 52: 56 Deep-Zenith Golden Drift Sky Lanterns (y = 84..142m, radius = 18..106m) +
   * 56 Vertical Mirror Reflections floating high in the pitch-black ink cosmos.
   */
  private buildDeepZenithGoldDrift(): void {
    const count = 56;
    const rng = mulberry32(52522026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 18 + rng() * 88;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 84 + rng() * 58;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 18;
      basePosArr[i * 4 + 3] = 136 + rng() * 30;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.38 + rng() * 0.46;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.45;
      paramsArr[i * 4 + 3] = 0.64 + rng() * 0.44;
      tintArr[i] = 0.1 + rng() * 0.9;
    }

    const identity = new THREE.Matrix4();
    const makeDeepZenith = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.deepZenithGoldDriftReflMat = mat;
      } else {
        this.deepZenithGoldDriftMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'DeepZenithGoldDriftRefls' : 'DeepZenithGoldDrift';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeDeepZenith(true));
    this.scene.add(makeDeepZenith(false));
    baseGeo.dispose();
  }

  /**
   * Wave 53: 12 Concentric Golden Ripple Rings pulsing around the 4 Sanctuary Flank Lantern Beacons
   * (±14, -70 & ±14, -86) and along the far-north lotus garland arc.
   */
  private buildSanctuaryBeaconRipples(): void {
    const count = 12;
    const rng = mulberry32(53531102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-14.0, -70.0, 1.8],
      [14.0, -70.0, 1.8],
      [-14.0, -86.0, 1.8],
      [14.0, -86.0, 1.8],
      [-14.0, -78.0, 1.45],
      [14.0, -78.0, 1.45],
      [-24.0, -90.0, 1.4],
      [24.0, -90.0, 1.4],
      [-10.0, -95.0, 1.35],
      [10.0, -95.0, 1.35],
      [0.0, -96.5, 1.55],
      [0.0, -89.0, 1.45]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.sanctuaryBeaconRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.sanctuaryBeaconRippleMat, count);
    inst.name = 'SanctuaryBeaconRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 53: 16 Undulating Liquid-Gold Mirror Shimmer Bands across the deep northern sanctuary
   * reflection plane (z = -62..-96), echoing the warm golden glow of the Pavilion & 4 Beacons.
   */
  private buildSanctuaryMirrorShimmerBands(): void {
    const count = 16;
    const rng = mulberry32(53535501);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      colSpecArr[i * 4 + 0] = t * 34 + (rng() - 0.5) * 2.8;
      colSpecArr[i * 4 + 1] = 16 + rng() * 18;
      colSpecArr[i * 4 + 2] = -64 - rng() * 30;
      colSpecArr[i * 4 + 3] = rng() * Math.PI * 2;

      colWidthArr[i * 2 + 0] = 2.2 + rng() * 2.8;
      colWidthArr[i * 2 + 1] = 0.56 + rng() * 0.34;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    quad.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.sanctuaryMirrorShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(quad, this.sanctuaryMirrorShimmerMat, count);
    inst.name = 'SanctuaryMirrorShimmerBands';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
  }

  /**
   * Wave 53: 56 East & West Mid-Sky Silk Lanterns (|x| = 38..84, z = -36..+24, y = 22..76m) +
   * 56 Rippled Vertical Mirror Reflections enriching the lateral golden sky canopies.
   */
  private buildEastWestMidSkySilkLanterns(): void {
    const count = 56;
    const rng = mulberry32(53532026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const side = i < 28 ? -1 : 1;
      basePosArr[i * 4 + 0] = side * (38 + rng() * 46);
      basePosArr[i * 4 + 1] = 22 + rng() * 54;
      basePosArr[i * 4 + 2] = -36 + rng() * 60;
      basePosArr[i * 4 + 3] = 74 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.50;
      paramsArr[i * 4 + 2] = 0.80 + rng() * 1.32;
      paramsArr[i * 4 + 3] = 0.74 + rng() * 0.46;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeEWMid = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.ewMidSkySilkReflMat = mat;
      } else {
        this.ewMidSkySilkMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'EastWestMidSkySilkLanternRefls' : 'EastWestMidSkySilkLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeEWMid(true));
    this.scene.add(makeEWMid(false));
    baseGeo.dispose();
  }

  /**
   * Wave 54: Twin Arched Sanctuary Moon Lantern Bridges ("Đôi Cầu Nguyệt Đèn Lồng Bảo Điện")
   * Graceful dark-lacquer timber footbridges extending East & West from GrandGoldenLotusSanctuaryPavilion
   * (x = ±5.4..±13.2, z = -78), lined with 8 golden rail lanterns + 8 stretched vertical water reflections.
   */
  private buildGrandSanctuaryMoonLanternBridges(): void {
    const group = new THREE.Group();
    group.name = 'GrandSanctuaryMoonLanternBridges';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb644' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const plankGeo = new THREE.BoxGeometry(1.08, 0.14, 1.38);
    const postGeo = new THREE.CylinderGeometry(0.065, 0.08, 1.32, 6);
    const orbGeo = new THREE.CylinderGeometry(0.13, 0.10, 0.30, 7);
    const capGeo = new THREE.ConeGeometry(0.18, 0.13, 7);

    for (const side of [-1, 1]) {
      const steps = 8;
      for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1);
        const x = side * (5.4 + t * 7.8);
        const archY = 0.30 + Math.sin(t * Math.PI) * 0.92;

        const plank = new THREE.Mesh(plankGeo, darkWoodMat);
        plank.position.set(x, archY, -78.0);
        plank.rotation.z = side * Math.cos(t * Math.PI) * 0.19;
        group.add(plank);

        if (i === 2 || i === 5) {
          for (const rz of [-0.64, 0.64]) {
            const post = new THREE.Mesh(postGeo, darkWoodMat);
            post.position.set(x, archY + 0.66, -78.0 + rz);
            group.add(post);

            const orb = new THREE.Mesh(orbGeo, glowMat);
            orb.position.set(x, archY + 1.35, -78.0 + rz);
            group.add(orb);

            const cap = new THREE.Mesh(capGeo, brassMat);
            cap.position.set(x, archY + 1.56, -78.0 + rz);
            group.add(cap);

            const refl = new THREE.Mesh(orbGeo, reflMat);
            refl.position.set(x, -(archY + 1.35) * 0.95, -78.0 + rz);
            refl.scale.set(1.16, 2.0, 1.16);
            refl.renderOrder = 1;
            group.add(refl);
          }
        }
      }
    }

    this.scene.add(group);
  }

  /**
   * Wave 54: 36 Glowing Lotus Hoa Đăng + 36 Crisp Underwater Reflections arranged in a serene
   * central-north constellation across the mirror-black lagoon (x = -28..+28, z = -48..-16).
   */
  private buildMidLagoonLotusConstellation(): void {
    const count = 36;
    const rng = mulberry32(54549901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.22;
      const rad = 6 + rng() * 20;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad * 1.15;
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.86;
      basePosArr[i * 4 + 2] = -32 + Math.sin(ang) * rad * 0.72;
      basePosArr[i * 4 + 3] = 0.038 + rng() * 0.048;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.92 + rng() * 0.48;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeConstellation = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.midLagoonConstellationReflMat = mat;
      } else {
        this.midLagoonConstellationMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidLagoonLotusConstellationRefls' : 'MidLagoonLotusConstellation';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeConstellation(true));
    this.scene.add(makeConstellation(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 54: 52 Far-South Horizon Golden Sky Lanterns (x = -86..+86, z = +68..+112, y = 16..82m) +
   * 52 Rippled Vertical Mirror Reflections rising behind SouthSanctuaryLanternPagoda.
   */
  private buildFarSouthHorizonLanternArc(): void {
    const count = 52;
    const rng = mulberry32(54542026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 86 + (rng() - 0.5) * 8.0;
      basePosArr[i * 4 + 1] = 16 + rng() * 66;
      basePosArr[i * 4 + 2] = 68 + rng() * 44;
      basePosArr[i * 4 + 3] = 82 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.50;
      paramsArr[i * 4 + 2] = 0.80 + rng() * 1.35;
      paramsArr[i * 4 + 3] = 0.76 + rng() * 0.46;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeFarSouth = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.farSouthHorizonArcReflMat = mat;
      } else {
        this.farSouthHorizonArcMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FarSouthHorizonLanternArcRefls' : 'FarSouthHorizonLanternArc';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeFarSouth(true));
    this.scene.add(makeFarSouth(false));
    baseGeo.dispose();
  }

  /**
   * Wave 55: 12 Concentric Golden Ripple Rings pulsing beneath the twin GrandSanctuaryMoonLanternBridges
   * (x = ±5.4..±13.2, z = -78) and along the central lagoon reflection axis.
   */
  private buildSanctuaryMoonBridgeRipples(): void {
    const count = 12;
    const rng = mulberry32(55551102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-6.5, -78.0, 1.45],
      [-9.5, -78.0, 1.65],
      [-12.5, -78.0, 1.45],
      [-9.5, -74.5, 1.3],
      [-9.5, -81.5, 1.3],
      [6.5, -78.0, 1.45],
      [9.5, -78.0, 1.65],
      [12.5, -78.0, 1.45],
      [9.5, -74.5, 1.3],
      [9.5, -81.5, 1.3],
      [-18.0, -32.0, 1.5],
      [18.0, -32.0, 1.5]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.moonBridgeRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.moonBridgeRippleMat, count);
    inst.name = 'SanctuaryMoonBridgeRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 55: 16 Undulating Liquid-Gold Water Shimmer Ribbons across the outer East & West mirror
   * wings (|x| = 34..56, z = -46..-4), balancing the luminous water reflections laterally.
   */
  private buildEastWestOuterShimmerRibbons(): void {
    const count = 16;
    const rng = mulberry32(55555501);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const side = i < 8 ? -1 : 1;
      const t = (i % 8) / 7;
      colSpecArr[i * 4 + 0] = side * (36 + rng() * 18);
      colSpecArr[i * 4 + 1] = 14 + rng() * 16;
      colSpecArr[i * 4 + 2] = -46 + t * 40 + (rng() - 0.5) * 3.0;
      colSpecArr[i * 4 + 3] = rng() * Math.PI * 2;

      colWidthArr[i * 2 + 0] = 2.0 + rng() * 2.5;
      colWidthArr[i * 2 + 1] = 0.54 + rng() * 0.34;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    quad.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.ewOuterShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(quad, this.ewOuterShimmerMat, count);
    inst.name = 'EastWestOuterShimmerRibbons';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
  }

  /**
   * Wave 55: 64 Grand Apex Golden Sky Lanterns (y = 96..158m, radius = 14..112m) +
   * 64 Rippled Vertical Mirror Reflections ascending into the highest ink-black vault.
   */
  private buildGrandApexSkyLanterns(): void {
    const count = 64;
    const rng = mulberry32(55552026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 14 + rng() * 98;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 96 + rng() * 62;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 20;
      basePosArr[i * 4 + 3] = 152 + rng() * 32;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.36 + rng() * 0.44;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.45;
      paramsArr[i * 4 + 3] = 0.62 + rng() * 0.44;
      tintArr[i] = 0.1 + rng() * 0.9;
    }

    const identity = new THREE.Matrix4();
    const makeApex = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.grandApexLanternReflMat = mat;
      } else {
        this.grandApexLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'GrandApexSkyLanternRefls' : 'GrandApexSkyLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeApex(true));
    this.scene.add(makeApex(false));
    baseGeo.dispose();
  }

  /**
   * Wave 56: Twin Octagonal Sanctuary Viewing Platforms ("Đôi Đài Vọng Nguyệt Bảo Điện Đông-Tây")
   * Anchored at (±15.2, 0, -78) at the tips of GrandSanctuaryMoonLanternBridges, each featuring
   * 4 golden corner lantern posts + vertical water reflections and a central glowing lotus brazier.
   */
  private buildSanctuaryEastWestViewingPlatforms(): void {
    const group = new THREE.Group();
    group.name = 'SanctuaryEastWestViewingPlatforms';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.36, metalness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb644' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const deckGeo = new THREE.CylinderGeometry(2.6, 2.9, 0.36, 8);
    const postGeo = new THREE.CylinderGeometry(0.075, 0.095, 1.85, 6);
    const orbGeo = new THREE.CylinderGeometry(0.14, 0.11, 0.34, 7);
    const capGeo = new THREE.ConeGeometry(0.20, 0.14, 7);
    const brazierGeo = new THREE.CylinderGeometry(0.42, 0.30, 0.48, 8);
    const flameGeo = new THREE.SphereGeometry(0.22, 8, 6);

    for (const side of [-1, 1]) {
      const plat = new THREE.Group();

      const deck = new THREE.Mesh(deckGeo, darkWoodMat);
      deck.position.y = 0.16;
      plat.add(deck);

      const brazier = new THREE.Mesh(brazierGeo, brassMat);
      brazier.position.y = 0.56;
      plat.add(brazier);

      const flame = new THREE.Mesh(flameGeo, glowMat);
      flame.position.y = 0.96;
      plat.add(flame);

      const flameRefl = new THREE.Mesh(flameGeo, reflMat);
      flameRefl.position.y = -1.1;
      flameRefl.scale.set(1.2, 2.2, 1.2);
      flameRefl.renderOrder = 1;
      plat.add(flameRefl);

      const corners: Array<[number, number]> = [
        [-1.85, -1.85],
        [1.85, -1.85],
        [-1.85, 1.85],
        [1.85, 1.85]
      ];
      for (const [cx, cz] of corners) {
        const post = new THREE.Mesh(postGeo, darkWoodMat);
        post.position.set(cx, 1.15, cz);
        plat.add(post);

        const orb = new THREE.Mesh(orbGeo, glowMat);
        orb.position.set(cx, 2.08, cz);
        plat.add(orb);

        const cap = new THREE.Mesh(capGeo, brassMat);
        cap.position.set(cx, 2.32, cz);
        plat.add(cap);

        const refl = new THREE.Mesh(orbGeo, reflMat);
        refl.position.set(cx, -2.18, cz);
        refl.scale.set(1.16, 2.1, 1.16);
        refl.renderOrder = 1;
        plat.add(refl);
      }

      plat.position.set(side * 15.2, 0, -78.0);
      group.add(plat);
    }

    this.scene.add(group);
  }

  /**
   * Wave 56: 28 Glowing Lotus Hoa Đăng + 28 Crisp Underwater Reflections drifting around the
   * twin Sanctuary Moon Bridges & Viewing Platforms (14 west + 14 east, |x| = 8..22, z = -88..-68).
   */
  private buildGrandBridgeChannelLotusDrift(): void {
    const count = 28;
    const rng = mulberry32(56569901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const side = i < 14 ? -1 : 1;
      const t = (i % 14) / 13;
      basePosArr[i * 4 + 0] = side * (8 + rng() * 14);
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.85;
      basePosArr[i * 4 + 2] = -88 + t * 20 + (rng() - 0.5) * 2.6;
      basePosArr[i * 4 + 3] = 0.036 + rng() * 0.046;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.92 + rng() * 0.48;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeChannelLotus = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.bridgeChannelLotusReflMat = mat;
      } else {
        this.bridgeChannelLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'GrandBridgeChannelLotusDriftRefls' : 'GrandBridgeChannelLotusDrift';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeChannelLotus(true));
    this.scene.add(makeChannelLotus(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 56: 60 Low-Altitude 360-Degree Horizon Golden Sky Lanterns (radius = 66..108m, y = 3..26m) +
   * 60 Rippled Vertical Mirror Reflections lifting gently right off the pitch-black water horizon.
   */
  private buildLowHorizonGoldenDrift(): void {
    const count = 60;
    const rng = mulberry32(56562026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 66 + rng() * 42;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 3 + rng() * 23;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 8;
      basePosArr[i * 4 + 3] = 28 + rng() * 16;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.48 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.72 + rng() * 1.18;
      paramsArr[i * 4 + 3] = 0.80 + rng() * 0.44;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeLowDrift = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.lowHorizonDriftReflMat = mat;
      } else {
        this.lowHorizonDriftMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'LowHorizonGoldenDriftRefls' : 'LowHorizonGoldenDrift';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeLowDrift(true));
    this.scene.add(makeLowDrift(false));
    baseGeo.dispose();
  }

  /**
   * Wave 57: 12 Concentric Golden Ripple Rings pulsing around the Twin Sanctuary Viewing Platforms
   * (±15.2, -78) and their flanking octagonal lantern corners.
   */
  private buildViewingPlatformConcentricRipples(): void {
    const count = 12;
    const rng = mulberry32(57571102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-15.2, -78.0, 2.05],
      [-19.2, -78.0, 1.4],
      [-15.2, -74.0, 1.4],
      [-15.2, -82.0, 1.4],
      [-11.2, -75.0, 1.25],
      [-11.2, -81.0, 1.25],
      [15.2, -78.0, 2.05],
      [19.2, -78.0, 1.4],
      [15.2, -74.0, 1.4],
      [15.2, -82.0, 1.4],
      [11.2, -75.0, 1.25],
      [11.2, -81.0, 1.25]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.viewingPlatRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.viewingPlatRippleMat, count);
    inst.name = 'ViewingPlatformConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 57: 14 Undulating Liquid-Gold Water Shimmer Ribbons across the deep southern mirror
   * sanctuary (z = +46..+78), echoing the warm golden glow of the South Pagoda & Southern Piers.
   */
  private buildSouthLanternShimmerVeil(): void {
    const count = 14;
    const rng = mulberry32(57575501);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      colSpecArr[i * 4 + 0] = t * 34 + (rng() - 0.5) * 2.8;
      colSpecArr[i * 4 + 1] = 15 + rng() * 17;
      colSpecArr[i * 4 + 2] = 48 + rng() * 28;
      colSpecArr[i * 4 + 3] = rng() * Math.PI * 2;

      colWidthArr[i * 2 + 0] = 2.0 + rng() * 2.6;
      colWidthArr[i * 2 + 1] = 0.54 + rng() * 0.34;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    quad.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.southShimmerVeilMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southShimmerVeilMat, count);
    inst.name = 'SouthLanternShimmerVeil';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
  }

  /**
   * Wave 57: 64 Far-North Starlight Brass Sky Lanterns (x = -68..+68, z = -124..-176, y = 24..136m) +
   * 64 Rippled Vertical Mirror Reflections extending the northern river of lanterns into infinity.
   */
  private buildNorthStarlightBrassLanterns(): void {
    const count = 64;
    const rng = mulberry32(57572026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 68 + (rng() - 0.5) * 9.0;
      basePosArr[i * 4 + 1] = 24 + rng() * 112;
      basePosArr[i * 4 + 2] = -124 - rng() * 52;
      basePosArr[i * 4 + 3] = 132 + rng() * 32;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.40 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.86 + rng() * 1.46;
      paramsArr[i * 4 + 3] = 0.80 + rng() * 0.50;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeNorthStar = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.northStarlightBrassReflMat = mat;
      } else {
        this.northStarlightBrassMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'NorthStarlightBrassLanternRefls' : 'NorthStarlightBrassLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeNorthStar(true));
    this.scene.add(makeNorthStar(false));
    baseGeo.dispose();
  }

  /**
   * Wave 58: Southern Ceremonial Water Mirror Gate ("Nam Môn Soi Gương Đêm Đen") at (0, 0, 72)
   * Dark-lacquer 4-pillar portal behind SouthSanctuaryLanternPagoda with tiered eaves and
   * 4 hanging warm golden silk lanterns + 4 stretched vertical underwater reflections.
   */
  private buildSouthHorizonMirrorGate(): void {
    const gate = new THREE.Group();
    gate.name = 'SouthHorizonMirrorGate';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.36, metalness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb544' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const pillarXs = [-5.8, -2.2, 2.2, 5.8];
    const outerPillarGeo = new THREE.CylinderGeometry(0.15, 0.19, 4.4, 8);
    const innerPillarGeo = new THREE.CylinderGeometry(0.18, 0.23, 5.6, 8);
    for (let i = 0; i < pillarXs.length; i++) {
      const isInner = i === 1 || i === 2;
      const h = isInner ? 5.6 : 4.4;
      const p = new THREE.Mesh(isInner ? innerPillarGeo : outerPillarGeo, darkWoodMat);
      p.position.set(pillarXs[i], h * 0.5, 0);
      gate.add(p);
    }

    const centerRoof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.24, 1.3), darkWoodMat);
    centerRoof.position.set(0, 5.72, 0);
    gate.add(centerRoof);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.20, 0.28), brassMat);
    ridge.position.set(0, 5.94, 0);
    gate.add(ridge);

    const sideRoofGeo = new THREE.BoxGeometry(4.2, 0.20, 1.05);
    for (const sx of [-4.0, 4.0]) {
      const sr = new THREE.Mesh(sideRoofGeo, darkWoodMat);
      sr.position.set(sx, 4.48, 0);
      gate.add(sr);
    }

    const lanternGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.44, 7);
    const capGeo = new THREE.ConeGeometry(0.24, 0.16, 7);
    const specs: Array<[number, number]> = [
      [-4.0, 3.88],
      [-1.25, 4.82],
      [1.25, 4.82],
      [4.0, 3.88]
    ];
    for (const [lx, ly] of specs) {
      const orb = new THREE.Mesh(lanternGeo, glowMat);
      orb.position.set(lx, ly, 0);
      gate.add(orb);

      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.set(lx, ly + 0.30, 0);
      gate.add(cap);

      const refl = new THREE.Mesh(lanternGeo, reflMat);
      refl.position.set(lx, -ly * 0.95, 0);
      refl.scale.set(1.2, 2.35, 1.2);
      refl.renderOrder = 1;
      gate.add(refl);
    }

    gate.position.set(0, 0, 72);
    this.scene.add(gate);
  }

  /**
   * Wave 58: 24 Glowing Lotus Hoa Đăng + 24 Underwater Reflections drifting in a twin ceremonial
   * ribbon from SouthSanctuaryLanternPagoda (z = 59) through SouthHorizonMirrorGate (z = 72..82).
   */
  private buildSouthGateLotusProcession(): void {
    const count = 24;
    const rng = mulberry32(58589901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const t = Math.floor(i / 2) / 11;
      basePosArr[i * 4 + 0] = side * (1.6 + Math.sin(t * Math.PI) * 2.8 + rng() * 1.4);
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.84;
      basePosArr[i * 4 + 2] = 59.0 + t * 23.0 + (rng() - 0.5) * 1.4;
      basePosArr[i * 4 + 3] = 0.038 + rng() * 0.046;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.94 + rng() * 0.48;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeSouthProc = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.southGateLotusReflMat = mat;
      } else {
        this.southGateLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthGateLotusProcessionRefls' : 'SouthGateLotusProcession';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeSouthProc(true));
    this.scene.add(makeSouthProc(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 58: 56 Mid-Altitude 360-Degree Amber Halo Sky Lanterns (radius = 52..94m, y = 32..82m) +
   * 56 Rippled Vertical Mirror Reflections enriching the seamless golden surround.
   */
  private buildMidHorizonAmberHaloLanterns(): void {
    const count = 56;
    const rng = mulberry32(58582026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 52 + rng() * 42;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 32 + rng() * 50;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 6;
      basePosArr[i * 4 + 3] = 84 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.44 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.80 + rng() * 1.32;
      paramsArr[i * 4 + 3] = 0.74 + rng() * 0.46;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeHalo = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.midHorizonHaloReflMat = mat;
      } else {
        this.midHorizonHaloMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidHorizonAmberHaloLanternRefls' : 'MidHorizonAmberHaloLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeHalo(true));
    this.scene.add(makeHalo(false));
    baseGeo.dispose();
  }

  /**
   * Wave 59: 10 Concentric Golden Ripple Rings pulsing around the 4 pillars of SouthHorizonMirrorGate
   * (0, 0, 72) and its flanking southern watch towers (±14, 74).
   */
  private buildSouthGateConcentricRipples(): void {
    const count = 10;
    const rng = mulberry32(59591102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-5.8, 72.0, 1.45],
      [-2.2, 72.0, 1.55],
      [2.2, 72.0, 1.55],
      [5.8, 72.0, 1.45],
      [0.0, 72.0, 1.85],
      [0.0, 66.0, 1.35],
      [0.0, 78.0, 1.4],
      [-14.0, 74.0, 1.75],
      [14.0, 74.0, 1.75],
      [0.0, 82.0, 1.3]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.southGateRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southGateRippleMat, count);
    inst.name = 'SouthGateConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 59: Twin Southern Gate Lantern Watch Towers ("Đôi Lầu Đèn Canh Nam Môn") at (±14, 0, 74)
   * Slender dark-lacquer octagonal wooden watch towers flanking SouthHorizonMirrorGate with
   * tiered dark roofs, warm golden beacon chambers & stretched vertical underwater reflections.
   */
  private buildSouthGateSideLanternTowers(): void {
    const group = new THREE.Group();
    group.name = 'SouthGateSideLanternTowers';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.36, metalness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb644' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const baseGeo = new THREE.CylinderGeometry(1.45, 1.75, 0.48, 8);
    const bodyGeo = new THREE.CylinderGeometry(0.92, 1.08, 3.2, 8);
    const fireGeo = new THREE.CylinderGeometry(0.68, 0.62, 1.05, 8);
    const lowerRoofGeo = new THREE.ConeGeometry(2.15, 0.85, 8);
    const upperRoofGeo = new THREE.ConeGeometry(1.45, 0.78, 8);
    const finialGeo = new THREE.SphereGeometry(0.14, 7, 5);

    for (const side of [-1, 1]) {
      const tx = side * 14.0;
      const tz = 74.0;

      const base = new THREE.Mesh(baseGeo, darkWoodMat);
      base.position.set(tx, 0.20, tz);
      group.add(base);

      const body = new THREE.Mesh(bodyGeo, darkWoodMat);
      body.position.set(tx, 2.0, tz);
      group.add(body);

      const fire = new THREE.Mesh(fireGeo, glowMat);
      fire.position.set(tx, 4.05, tz);
      group.add(fire);

      const lowerRoof = new THREE.Mesh(lowerRoofGeo, darkWoodMat);
      lowerRoof.position.set(tx, 4.82, tz);
      group.add(lowerRoof);

      const upperRoof = new THREE.Mesh(upperRoofGeo, darkWoodMat);
      upperRoof.position.set(tx, 5.62, tz);
      group.add(upperRoof);

      const finial = new THREE.Mesh(finialGeo, brassMat);
      finial.position.set(tx, 6.12, tz);
      group.add(finial);

      const refl = new THREE.Mesh(fireGeo, reflMat);
      refl.position.set(tx, -3.95, tz);
      refl.scale.set(1.22, 2.35, 1.22);
      refl.renderOrder = 1;
      group.add(refl);
    }

    this.scene.add(group);
  }

  /**
   * Wave 59: 64 Upper-Halo 360-Degree Golden Silk Sky Lanterns (radius = 44..108m, y = 66..128m) +
   * 64 Rippled Vertical Mirror Reflections completing the upper-sky luminous cathedral.
   */
  private buildUpperHaloGoldenSilkLanterns(): void {
    const count = 64;
    const rng = mulberry32(59592026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 44 + rng() * 64;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 66 + rng() * 62;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 10;
      basePosArr[i * 4 + 3] = 124 + rng() * 28;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.40 + rng() * 0.46;
      paramsArr[i * 4 + 2] = 0.84 + rng() * 1.42;
      paramsArr[i * 4 + 3] = 0.70 + rng() * 0.46;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeUpperHalo = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.upperHaloSilkReflMat = mat;
      } else {
        this.upperHaloSilkMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'UpperHaloGoldenSilkLanternRefls' : 'UpperHaloGoldenSilkLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeUpperHalo(true));
    this.scene.add(makeUpperHalo(false));
    baseGeo.dispose();
  }

  /**
   * Wave 60 Milestone: Grand Octagonal Southern Golden Lotus Sanctuary Pavilion ("Bảo Điện Hoa Sen Vàng Phương Nam")
   * Rising from the pitch-black mirror water at (0, 0, 88) beyond SouthHorizonMirrorGate, symmetrically
   * balancing the northern sanctuary pavilion with 8 pillars, glowing inner lotus sanctum & 8 eave lanterns + reflections.
   */
  private buildGrandSouthLotusSanctuaryPavilion(): void {
    const pav = new THREE.Group();
    pav.name = 'GrandSouthLotusSanctuaryPavilion';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0d0705', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#b87a24', roughness: 0.34, metalness: 0.82 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffba46' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff801a',
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const lowerBase = new THREE.Mesh(new THREE.CylinderGeometry(5.0, 5.6, 0.54, 8), darkWoodMat);
    lowerBase.position.y = 0.22;
    pav.add(lowerBase);

    const upperBase = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.4, 0.40, 8), darkWoodMat);
    upperBase.position.y = 0.66;
    pav.add(upperBase);

    const core = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 2.7, 8), glowMat);
    core.position.y = 2.25;
    pav.add(core);

    const coreRefl = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 3.6, 8), reflMat);
    coreRefl.position.y = -2.55;
    coreRefl.renderOrder = 1;
    pav.add(coreRefl);

    const pillarGeo = new THREE.CylinderGeometry(0.14, 0.17, 4.7, 7);
    const orbGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.44, 7);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(ang) * 3.5;
      const pz = Math.sin(ang) * 3.5;

      const pillar = new THREE.Mesh(pillarGeo, darkWoodMat);
      pillar.position.set(px, 3.05, pz);
      pav.add(pillar);

      const lx = Math.cos(ang) * 4.35;
      const lz = Math.sin(ang) * 4.35;

      const orb = new THREE.Mesh(orbGeo, glowMat);
      orb.position.set(lx, 5.0, lz);
      pav.add(orb);

      const orbRefl = new THREE.Mesh(orbGeo, reflMat);
      orbRefl.position.set(lx, -4.8, lz);
      orbRefl.scale.set(1.2, 2.45, 1.2);
      orbRefl.renderOrder = 1;
      pav.add(orbRefl);
    }

    const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(5.9, 1.6, 8), darkWoodMat);
    lowerRoof.position.y = 6.05;
    pav.add(lowerRoof);

    const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(3.95, 1.5, 8), darkWoodMat);
    upperRoof.position.y = 7.5;
    pav.add(upperRoof);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.17, 1.6, 8), brassMat);
    spire.position.y = 8.95;
    pav.add(spire);

    pav.position.set(0, 0, 88);
    this.scene.add(pav);
  }

  /**
   * Wave 60 Milestone: 40 Sacred Southern Mandala Lotus Hoa Đăng (16 inner + 24 outer) +
   * 40 Underwater Reflections orbiting GrandSouthLotusSanctuaryPavilion at (0, 0, 88).
   */
  private buildSouthSanctuaryLotusMandala(): void {
    const count = 40;
    const rng = mulberry32(60609901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const isInner = i < 16;
      const idx = isInner ? i : i - 16;
      const ringTotal = isInner ? 16 : 24;
      const ang = (idx / ringTotal) * Math.PI * 2 + (isInner ? 0 : Math.PI / 24);
      const rad = isInner ? 8.0 + rng() * 1.4 : 13.0 + rng() * 2.2;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 0.44 + rng() * 0.86;
      basePosArr[i * 4 + 2] = 88.0 + Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 0.036 + rng() * 0.044;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = (isInner ? 1.04 : 0.92) + rng() * 0.44;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeSouthMandala = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.southMandalaReflMat = mat;
      } else {
        this.southMandalaMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthSanctuaryLotusMandalaRefls' : 'SouthSanctuaryLotusMandala';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeSouthMandala(true));
    this.scene.add(makeSouthMandala(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 60 Milestone: 80 Celestial Southern Zenith River Sky Lanterns (z = +72..+136, y = 26..124m) +
   * 80 Rippled Vertical Mirror Reflections crowning the southern Golden Lotus Sanctuary Pavilion.
   */
  private buildMilestoneCelestialSouthRiver(): void {
    const count = 80;
    const rng = mulberry32(60602026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 52 + Math.sin(t * Math.PI * 2) * 8 + (rng() - 0.5) * 7.0;
      basePosArr[i * 4 + 1] = 26 + rng() * 98;
      basePosArr[i * 4 + 2] = 72 + rng() * 64;
      basePosArr[i * 4 + 3] = 116 + rng() * 28;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.50;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.45;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.48;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeSouthRiver = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.southCelestialRiverReflMat = mat;
      } else {
        this.southCelestialRiverMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MilestoneCelestialSouthRiverRefls' : 'MilestoneCelestialSouthRiver';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeSouthRiver(true));
    this.scene.add(makeSouthRiver(false));
    baseGeo.dispose();
  }

  /**
   * Wave 61: 14 Concentric Golden Ripple Rings pulsing around GrandSouthLotusSanctuaryPavilion
   * (0, 0, 88) and along the ceremonial approach from SouthHorizonMirrorGate.
   */
  private buildSouthSanctuaryConcentricRipples(): void {
    const count = 14;
    const rng = mulberry32(61611102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [0.0, 88.0, 2.5],
      [-6.2, 88.0, 1.6],
      [6.2, 88.0, 1.6],
      [0.0, 94.2, 1.7],
      [0.0, 81.8, 1.6],
      [-4.6, 92.6, 1.4],
      [4.6, 92.6, 1.4],
      [-4.6, 83.4, 1.4],
      [4.6, 83.4, 1.4],
      [0.0, 77.5, 1.35],
      [-2.0, 75.5, 1.25],
      [2.0, 75.5, 1.25],
      [-2.0, 80.5, 1.25],
      [2.0, 80.5, 1.25]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.southSanctuaryRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southSanctuaryRippleMat, count);
    inst.name = 'SouthSanctuaryConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 61: Dark-Basalt Southern Stepping-Stone Causeway ("Lối Đá Đèn Lồng Dẫn Bảo Điện Nam")
   * 8 stepping stones connecting SouthHorizonMirrorGate (z = 74.5) to GrandSouthLotusSanctuaryPavilion
   * (z = 82.5), flanked by 4 bronze-capped glowing water lanterns + 4 stretched vertical reflections.
   */
  private buildSouthSanctuarySteppingStoneCauseway(): void {
    const group = new THREE.Group();
    group.name = 'SouthSanctuarySteppingStoneCauseway';

    const basaltMat = new THREE.MeshStandardMaterial({ color: '#141317', roughness: 0.92, metalness: 0.06 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.4, metalness: 0.76 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb544' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const stoneGeo = new THREE.CylinderGeometry(0.70, 0.80, 0.24, 7);
    const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.80, 6);
    const fireGeo = new THREE.CylinderGeometry(0.12, 0.11, 0.24, 6);
    const capGeo = new THREE.ConeGeometry(0.24, 0.18, 6);

    const stoneCount = 8;
    for (let i = 0; i < stoneCount; i++) {
      const t = i / (stoneCount - 1);
      const z = 74.5 + t * 8.0;
      const x = Math.sin(t * Math.PI) * -0.9;

      const stone = new THREE.Mesh(stoneGeo, basaltMat);
      stone.position.set(x, -0.02, z);
      stone.rotation.y = i * 0.75;
      group.add(stone);

      if (i === 2 || i === 5) {
        for (const side of [-1, 1]) {
          const lx = x + side * 1.65;
          const post = new THREE.Mesh(postGeo, basaltMat);
          post.position.set(lx, 0.24, z);
          group.add(post);

          const fire = new THREE.Mesh(fireGeo, glowMat);
          fire.position.set(lx, 0.75, z);
          group.add(fire);

          const cap = new THREE.Mesh(capGeo, brassMat);
          cap.position.set(lx, 0.96, z);
          group.add(cap);

          const refl = new THREE.Mesh(fireGeo, reflMat);
          refl.position.set(lx, -0.84, z);
          refl.scale.set(1.16, 2.0, 1.16);
          refl.renderOrder = 1;
          group.add(refl);
        }
      }
    }

    this.scene.add(group);
  }

  /**
   * Wave 61: 56 Deep Outer Southeast & Southwest Brass Sky Lanterns (|x| = 64..128, z = +54..+122, y = 20..98m)
   * + 56 Rippled Vertical Mirror Reflections framing the southern sanctuary wings.
   */
  private buildSouthEastWestOuterBrassLanterns(): void {
    const count = 56;
    const rng = mulberry32(61612026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const side = i < 28 ? -1 : 1;
      basePosArr[i * 4 + 0] = side * (64 + rng() * 64);
      basePosArr[i * 4 + 1] = 20 + rng() * 78;
      basePosArr[i * 4 + 2] = 54 + rng() * 68;
      basePosArr[i * 4 + 3] = 96 + rng() * 28;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.84 + rng() * 1.40;
      paramsArr[i * 4 + 3] = 0.76 + rng() * 0.48;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeSouthOuter = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.southOuterBrassReflMat = mat;
      } else {
        this.southOuterBrassMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthEastWestOuterBrassLanternRefls' : 'SouthEastWestOuterBrassLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeSouthOuter(true));
    this.scene.add(makeSouthOuter(false));
    baseGeo.dispose();
  }

  /**
   * Wave 62: Four Southern Sanctuary Flank Lantern Beacons ("Tứ Tháp Đèn Canh Bảo Điện Nam")
   * Slender dark-lacquer wooden lantern beacon towers guarding GrandSouthLotusSanctuaryPavilion
   * at (±14, 0, 80) and (±14, 0, 96) with glowing amber beacons + stretched vertical water reflections.
   */
  private buildSouthSanctuaryFlankBeacons(): void {
    const group = new THREE.Group();
    group.name = 'SouthSanctuaryFlankBeacons';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.36, metalness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb844' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const baseGeo = new THREE.CylinderGeometry(0.68, 0.84, 0.44, 6);
    const mastGeo = new THREE.CylinderGeometry(0.14, 0.19, 3.8, 6);
    const fireGeo = new THREE.CylinderGeometry(0.28, 0.24, 0.62, 7);
    const roofGeo = new THREE.ConeGeometry(0.68, 0.52, 6);
    const finialGeo = new THREE.SphereGeometry(0.11, 7, 5);

    const coords: Array<[number, number]> = [
      [-14, 80],
      [14, 80],
      [-14, 96],
      [14, 96]
    ];

    for (const [bx, bz] of coords) {
      const base = new THREE.Mesh(baseGeo, darkWoodMat);
      base.position.set(bx, 0.18, bz);
      group.add(base);

      const mast = new THREE.Mesh(mastGeo, darkWoodMat);
      mast.position.set(bx, 2.25, bz);
      group.add(mast);

      const fire = new THREE.Mesh(fireGeo, glowMat);
      fire.position.set(bx, 4.35, bz);
      group.add(fire);

      const roof = new THREE.Mesh(roofGeo, darkWoodMat);
      roof.position.set(bx, 4.92, bz);
      group.add(roof);

      const finial = new THREE.Mesh(finialGeo, brassMat);
      finial.position.set(bx, 5.26, bz);
      group.add(finial);

      const refl = new THREE.Mesh(fireGeo, reflMat);
      refl.position.set(bx, -4.25, bz);
      refl.scale.set(1.22, 2.4, 1.22);
      refl.renderOrder = 1;
      group.add(refl);
    }

    this.scene.add(group);
  }

  /**
   * Wave 62: 32 Glowing Lotus Hoa Đăng + 32 Underwater Reflections forming a sweeping southern
   * garland arc behind GrandSouthLotusSanctuaryPavilion (x = -36..+36, z = +94..+108).
   */
  private buildFarSouthLotusGarland(): void {
    const count = 32;
    const rng = mulberry32(62629901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 36 + (rng() - 0.5) * 2.6;
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.85;
      basePosArr[i * 4 + 2] = 96 + Math.cos(t * Math.PI * 0.5) * 12 + (rng() - 0.5) * 2.8;
      basePosArr[i * 4 + 3] = 0.036 + rng() * 0.046;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.94 + rng() * 0.50;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeFarSouthGarland = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.farSouthGarlandReflMat = mat;
      } else {
        this.farSouthGarlandMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FarSouthLotusGarlandRefls' : 'FarSouthLotusGarland';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeFarSouthGarland(true));
    this.scene.add(makeFarSouthGarland(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 62: 60 Deep Outer Northeast & Northwest Silk Sky Lanterns (|x| = 64..128, z = -122..-54, y = 20..98m)
   * + 60 Rippled Vertical Mirror Reflections symmetrically balancing the southern outer wings.
   */
  private buildNorthEastWestOuterSilkLanterns(): void {
    const count = 60;
    const rng = mulberry32(62622026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const side = i < 30 ? -1 : 1;
      basePosArr[i * 4 + 0] = side * (64 + rng() * 64);
      basePosArr[i * 4 + 1] = 20 + rng() * 78;
      basePosArr[i * 4 + 2] = -54 - rng() * 68;
      basePosArr[i * 4 + 3] = 96 + rng() * 28;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.84 + rng() * 1.40;
      paramsArr[i * 4 + 3] = 0.76 + rng() * 0.48;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeNorthOuter = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.northOuterSilkReflMat = mat;
      } else {
        this.northOuterSilkMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'NorthEastWestOuterSilkLanternRefls' : 'NorthEastWestOuterSilkLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeNorthOuter(true));
    this.scene.add(makeNorthOuter(false));
    baseGeo.dispose();
  }

  /**
   * Wave 63: 12 Concentric Golden Ripple Rings pulsing around the 4 Southern Sanctuary Flank Beacons
   * (±14, 80 & ±14, 96) and along the far-south lotus garland arc.
   */
  private buildSouthBeaconConcentricRipples(): void {
    const count = 12;
    const rng = mulberry32(63631102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-14.0, 80.0, 1.8],
      [14.0, 80.0, 1.8],
      [-14.0, 96.0, 1.8],
      [14.0, 96.0, 1.8],
      [-14.0, 88.0, 1.45],
      [14.0, 88.0, 1.45],
      [-24.0, 100.0, 1.4],
      [24.0, 100.0, 1.4],
      [-10.0, 105.0, 1.35],
      [10.0, 105.0, 1.35],
      [0.0, 106.5, 1.55],
      [0.0, 99.0, 1.45]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.southBeaconRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southBeaconRippleMat, count);
    inst.name = 'SouthBeaconConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 63: 16 Undulating Liquid-Gold Mirror Shimmer Bands across the deep southern sanctuary
   * reflection plane (z = +74..+106), echoing the warm golden glow of the South Pavilion & 4 Beacons.
   */
  private buildSouthSanctuaryMirrorShimmerBands(): void {
    const count = 16;
    const rng = mulberry32(63635501);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      colSpecArr[i * 4 + 0] = t * 34 + (rng() - 0.5) * 2.8;
      colSpecArr[i * 4 + 1] = 16 + rng() * 18;
      colSpecArr[i * 4 + 2] = 74 + rng() * 32;
      colSpecArr[i * 4 + 3] = rng() * Math.PI * 2;

      colWidthArr[i * 2 + 0] = 2.2 + rng() * 2.8;
      colWidthArr[i * 2 + 1] = 0.56 + rng() * 0.34;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    quad.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.southSanctuaryShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southSanctuaryShimmerMat, count);
    inst.name = 'SouthSanctuaryMirrorShimmerBands';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
  }

  /**
   * Wave 63: 56 Inner-Mid 360-Degree Golden Ring Sky Lanterns (radius = 32..64m, y = 14..52m) +
   * 56 Rippled Vertical Mirror Reflections enriching the close-to-mid panoramic lantern canopy.
   */
  private buildInnerHorizonGoldenRing(): void {
    const count = 56;
    const rng = mulberry32(63632026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 32 + rng() * 32;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 14 + rng() * 38;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 4;
      basePosArr[i * 4 + 3] = 54 + rng() * 20;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.46 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.76 + rng() * 1.24;
      paramsArr[i * 4 + 3] = 0.74 + rng() * 0.44;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeInnerRing = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.innerHorizonRingReflMat = mat;
      } else {
        this.innerHorizonRingMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'InnerHorizonGoldenRingRefls' : 'InnerHorizonGoldenRing';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeInnerRing(true));
    this.scene.add(makeInnerRing(false));
    baseGeo.dispose();
  }

  /**
   * Wave 64: Twin Arched Southern Sanctuary Moon Lantern Bridges ("Đôi Cầu Nguyệt Đèn Lồng Bảo Điện Nam")
   * Graceful dark-lacquer timber footbridges extending East & West from GrandSouthLotusSanctuaryPavilion
   * (x = ±5.4..±13.2, z = +88), lined with 8 golden rail lanterns + 8 stretched vertical water reflections.
   */
  private buildSouthSanctuaryMoonLanternBridges(): void {
    const group = new THREE.Group();
    group.name = 'SouthSanctuaryMoonLanternBridges';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb644' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const plankGeo = new THREE.BoxGeometry(1.08, 0.14, 1.38);
    const postGeo = new THREE.CylinderGeometry(0.065, 0.08, 1.32, 6);
    const orbGeo = new THREE.CylinderGeometry(0.13, 0.10, 0.30, 7);
    const capGeo = new THREE.ConeGeometry(0.18, 0.13, 7);

    for (const side of [-1, 1]) {
      const steps = 8;
      for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1);
        const x = side * (5.4 + t * 7.8);
        const archY = 0.30 + Math.sin(t * Math.PI) * 0.92;

        const plank = new THREE.Mesh(plankGeo, darkWoodMat);
        plank.position.set(x, archY, 88.0);
        plank.rotation.z = side * Math.cos(t * Math.PI) * 0.19;
        group.add(plank);

        if (i === 2 || i === 5) {
          for (const rz of [-0.64, 0.64]) {
            const post = new THREE.Mesh(postGeo, darkWoodMat);
            post.position.set(x, archY + 0.66, 88.0 + rz);
            group.add(post);

            const orb = new THREE.Mesh(orbGeo, glowMat);
            orb.position.set(x, archY + 1.35, 88.0 + rz);
            group.add(orb);

            const cap = new THREE.Mesh(capGeo, brassMat);
            cap.position.set(x, archY + 1.56, 88.0 + rz);
            group.add(cap);

            const refl = new THREE.Mesh(orbGeo, reflMat);
            refl.position.set(x, -(archY + 1.35) * 0.95, 88.0 + rz);
            refl.scale.set(1.16, 2.0, 1.16);
            refl.renderOrder = 1;
            group.add(refl);
          }
        }
      }
    }

    this.scene.add(group);
  }

  /**
   * Wave 64: 28 Glowing Lotus Hoa Đăng + 28 Underwater Reflections drifting around the
   * twin Southern Sanctuary Moon Lantern Bridges (14 west + 14 east, |x| = 7..20, z = +78..+98).
   */
  private buildSouthMoonBridgeLotusDrift(): void {
    const count = 28;
    const rng = mulberry32(64649901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const side = i < 14 ? -1 : 1;
      const t = (i % 14) / 13;
      basePosArr[i * 4 + 0] = side * (7 + rng() * 13);
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.85;
      basePosArr[i * 4 + 2] = 78 + t * 20 + (rng() - 0.5) * 2.6;
      basePosArr[i * 4 + 3] = 0.036 + rng() * 0.046;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.92 + rng() * 0.48;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeSouthBridgeLotus = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.southMoonBridgeLotusReflMat = mat;
      } else {
        this.southMoonBridgeLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthMoonBridgeLotusDriftRefls' : 'SouthMoonBridgeLotusDrift';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeSouthBridgeLotus(true));
    this.scene.add(makeSouthBridgeLotus(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 64: 60 Sweeping Mid-Sky Golden Ribbon Sky Lanterns (x = -88..+88, z = -72..+72, y = 44..96m) +
   * 60 Rippled Vertical Mirror Reflections weaving a luminous golden river across the ink-black vault.
   */
  private buildMidSkyGoldenRibbonLanterns(): void {
    const count = 60;
    const rng = mulberry32(64642026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 88 + (rng() - 0.5) * 9.0;
      basePosArr[i * 4 + 1] = 44 + rng() * 52;
      basePosArr[i * 4 + 2] = Math.sin(t * Math.PI * 1.5) * 52 + (rng() - 0.5) * 20;
      basePosArr[i * 4 + 3] = 96 + rng() * 26;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.82 + rng() * 1.38;
      paramsArr[i * 4 + 3] = 0.74 + rng() * 0.46;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeMidRibbon = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.midSkyRibbonLanternReflMat = mat;
      } else {
        this.midSkyRibbonLanternMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidSkyGoldenRibbonLanternRefls' : 'MidSkyGoldenRibbonLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeMidRibbon(true));
    this.scene.add(makeMidRibbon(false));
    baseGeo.dispose();
  }

  /**
   * Wave 65: Twin Octagonal Southern Sanctuary Viewing Platforms ("Đôi Đài Vọng Nguyệt Bảo Điện Nam")
   * Anchored at (±15.2, 0, +88) at the tips of SouthSanctuaryMoonLanternBridges, each featuring
   * 4 golden corner lantern posts + vertical water reflections and a central glowing lotus brazier.
   */
  private buildSouthSanctuaryViewingPlatforms(): void {
    const group = new THREE.Group();
    group.name = 'SouthSanctuaryViewingPlatforms';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.92 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.36, metalness: 0.8 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb644' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const deckGeo = new THREE.CylinderGeometry(2.6, 2.9, 0.36, 8);
    const postGeo = new THREE.CylinderGeometry(0.075, 0.095, 1.85, 6);
    const orbGeo = new THREE.CylinderGeometry(0.14, 0.11, 0.34, 7);
    const capGeo = new THREE.ConeGeometry(0.20, 0.14, 7);
    const brazierGeo = new THREE.CylinderGeometry(0.42, 0.30, 0.48, 8);
    const flameGeo = new THREE.SphereGeometry(0.22, 8, 6);

    for (const side of [-1, 1]) {
      const plat = new THREE.Group();

      const deck = new THREE.Mesh(deckGeo, darkWoodMat);
      deck.position.y = 0.16;
      plat.add(deck);

      const brazier = new THREE.Mesh(brazierGeo, brassMat);
      brazier.position.y = 0.56;
      plat.add(brazier);

      const flame = new THREE.Mesh(flameGeo, glowMat);
      flame.position.y = 0.96;
      plat.add(flame);

      const flameRefl = new THREE.Mesh(flameGeo, reflMat);
      flameRefl.position.y = -1.1;
      flameRefl.scale.set(1.2, 2.2, 1.2);
      flameRefl.renderOrder = 1;
      plat.add(flameRefl);

      const corners: Array<[number, number]> = [
        [-1.85, -1.85],
        [1.85, -1.85],
        [-1.85, 1.85],
        [1.85, 1.85]
      ];
      for (const [cx, cz] of corners) {
        const post = new THREE.Mesh(postGeo, darkWoodMat);
        post.position.set(cx, 1.15, cz);
        plat.add(post);

        const orb = new THREE.Mesh(orbGeo, glowMat);
        orb.position.set(cx, 2.08, cz);
        plat.add(orb);

        const cap = new THREE.Mesh(capGeo, brassMat);
        cap.position.set(cx, 2.32, cz);
        plat.add(cap);

        const refl = new THREE.Mesh(orbGeo, reflMat);
        refl.position.set(cx, -2.18, cz);
        refl.scale.set(1.16, 2.1, 1.16);
        refl.renderOrder = 1;
        plat.add(refl);
      }

      plat.position.set(side * 15.2, 0, 88.0);
      group.add(plat);
    }

    this.scene.add(group);
  }

  /**
   * Wave 65: 12 Concentric Golden Ripple Rings pulsing beneath SouthSanctuaryMoonLanternBridges
   * and around SouthSanctuaryViewingPlatforms (±15.2, +88).
   */
  private buildSouthMoonBridgeRipples(): void {
    const count = 12;
    const rng = mulberry32(65651102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-15.2, 88.0, 2.05],
      [-19.2, 88.0, 1.4],
      [-15.2, 84.0, 1.4],
      [-15.2, 92.0, 1.4],
      [-9.5, 88.0, 1.55],
      [-9.5, 84.5, 1.25],
      [15.2, 88.0, 2.05],
      [19.2, 88.0, 1.4],
      [15.2, 84.0, 1.4],
      [15.2, 92.0, 1.4],
      [9.5, 88.0, 1.55],
      [9.5, 84.5, 1.25]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.southMoonBridgeRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southMoonBridgeRippleMat, count);
    inst.name = 'SouthMoonBridgeRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 65: 64 High-Zenith Constellation Brass Sky Lanterns (y = 108..168m, radius = 12..118m) +
   * 64 Rippled Vertical Mirror Reflections expanding the starry golden canopy overhead.
   */
  private buildZenithConstellationBrassLanterns(): void {
    const count = 64;
    const rng = mulberry32(65652026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 12 + rng() * 106;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 108 + rng() * 60;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 8;
      basePosArr[i * 4 + 3] = 162 + rng() * 34;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.36 + rng() * 0.44;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.45;
      paramsArr[i * 4 + 3] = 0.62 + rng() * 0.44;
      tintArr[i] = 0.1 + rng() * 0.9;
    }

    const identity = new THREE.Matrix4();
    const makeZenithConst = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.zenithConstellationReflMat = mat;
      } else {
        this.zenithConstellationMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'ZenithConstellationBrassLanternRefls' : 'ZenithConstellationBrassLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeZenithConst(true));
    this.scene.add(makeZenithConst(false));
    baseGeo.dispose();
  }

  /**
   * Wave 66: Southern Pair of Ceremonial Lotus-Canopy Lantern Barges ("Đôi Thuyền Hoa Đăng Rước Lễ Phía Nam")
   * Silently gliding along the Southeast (+26, +64) and Southwest (-26, +64) lagoon flanks with glowing
   * lotus lanterns on deck and stretched golden underwater mirror reflections.
   */
  private buildSouthCeremonialBargePair(): void {
    const parent = new THREE.Group();
    parent.name = 'SouthCeremonialBargePair';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#0e0806', roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb642' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const specs: Array<{ baseX: number; baseZ: number; phase: number }> = [
      { baseX: -26, baseZ: 64, phase: 1.4 },
      { baseX: 26, baseZ: 64, phase: 4.5 }
    ];

    this.southCeremonialBargePair = [];
    for (const spec of specs) {
      const barge = new THREE.Group();

      const hull = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 5.4), darkWoodMat);
      hull.position.y = 0.14;
      barge.add(hull);

      const prow = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.35, 4), darkWoodMat);
      prow.rotation.x = Math.PI / 2;
      prow.position.set(0, 0.24, -3.15);
      barge.add(prow);

      const lotusCore = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), glowMat);
      lotusCore.position.set(0, 0.88, 0);
      barge.add(lotusCore);

      const lotusRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.10, 6, 12), brassMat);
      lotusRing.rotation.x = Math.PI / 2;
      lotusRing.position.set(0, 0.66, 0);
      barge.add(lotusRing);

      const coreRefl = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 6), reflMat);
      coreRefl.position.set(0, -1.15, 0);
      coreRefl.scale.set(1.15, 2.2, 1.15);
      coreRefl.renderOrder = 1;
      barge.add(coreRefl);

      const orbGeo = new THREE.CylinderGeometry(0.14, 0.11, 0.32, 7);
      for (const lz of [-2.25, 2.25]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.45, 6), darkWoodMat);
        pole.position.set(0, 0.85, lz);
        barge.add(pole);

        const orb = new THREE.Mesh(orbGeo, glowMat);
        orb.position.set(0, 1.55, lz);
        barge.add(orb);

        const orbRefl = new THREE.Mesh(orbGeo, reflMat);
        orbRefl.position.set(0, -1.62, lz);
        orbRefl.scale.set(1.15, 1.9, 1.15);
        orbRefl.renderOrder = 1;
        barge.add(orbRefl);
      }

      barge.position.set(spec.baseX, 0.02, spec.baseZ);
      parent.add(barge);
      this.southCeremonialBargePair.push({ group: barge, baseX: spec.baseX, baseZ: spec.baseZ, phase: spec.phase });
    }

    this.scene.add(parent);
  }

  /**
   * Wave 66: 12 Concentric Golden Ripple Rings pulsing along the Southeast & Southwest ceremonial
   * barge channels (x = ±26, z = +58..+70).
   */
  private buildSouthBargeChannelRipples(): void {
    const count = 12;
    const rng = mulberry32(66661102);
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const anchors: Array<[number, number, number]> = [
      [-26.0, 59.0, 1.55],
      [-26.0, 64.0, 1.75],
      [-26.0, 69.0, 1.55],
      [-21.5, 64.0, 1.35],
      [-30.5, 64.0, 1.35],
      [-26.0, 74.0, 1.3],
      [26.0, 59.0, 1.55],
      [26.0, 64.0, 1.75],
      [26.0, 69.0, 1.55],
      [21.5, 64.0, 1.35],
      [30.5, 64.0, 1.35],
      [26.0, 74.0, 1.3]
    ];

    for (let i = 0; i < count; i++) {
      const [ax, az, sc] = anchors[i];
      basePosArr[i * 4 + 0] = ax;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = az;
      basePosArr[i * 4 + 3] = 0.0;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = sc;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    quad.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
    this.southBargeRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(quad, this.southBargeRippleMat, count);
    inst.name = 'SouthBargeChannelRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 66: 56 Mid-Horizon 360-Degree Silk Crown Sky Lanterns (radius = 68..112m, y = 38..88m) +
   * 56 Rippled Vertical Mirror Reflections enriching the seamless mid-sky golden halo.
   */
  private buildMidHorizonSilkCrown(): void {
    const count = 56;
    const rng = mulberry32(66662026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 68 + rng() * 44;
      basePosArr[i * 4 + 0] = Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 38 + rng() * 50;
      basePosArr[i * 4 + 2] = Math.sin(ang) * rad - 4;
      basePosArr[i * 4 + 3] = 88 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.80 + rng() * 1.34;
      paramsArr[i * 4 + 3] = 0.74 + rng() * 0.46;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeMidCrown = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.midHorizonSilkCrownReflMat = mat;
      } else {
        this.midHorizonSilkCrownMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidHorizonSilkCrownRefls' : 'MidHorizonSilkCrown';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeMidCrown(true));
    this.scene.add(makeMidCrown(false));
    baseGeo.dispose();
  }

  /**
   * Wave 67: Four Southern-Lagoon Dark-Basalt Stone Water Lanterns ("Tứ Trụ Đèn Đá Soi Gương Phía Nam")
   * Standing serenely in the mirror-black water at (±14, 0, 44) and (±14, 0, 62) with glowing amber
   * fireboxes and stretched vertical underwater mirror reflections.
   */
  private buildSouthCeremonialStoneLanterns(): void {
    const group = new THREE.Group();
    group.name = 'SouthCeremonialStoneLanterns';

    const basaltMat = new THREE.MeshStandardMaterial({ color: '#141317', roughness: 0.92, metalness: 0.08 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#9c6620', roughness: 0.42, metalness: 0.74 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb43f' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const baseGeo = new THREE.CylinderGeometry(0.46, 0.58, 0.42, 6);
    const stemGeo = new THREE.CylinderGeometry(0.18, 0.24, 1.35, 6);
    const fireGeo = new THREE.CylinderGeometry(0.24, 0.22, 0.46, 6);
    const capGeo = new THREE.ConeGeometry(0.56, 0.42, 6);
    const finialGeo = new THREE.SphereGeometry(0.10, 7, 5);

    const coords: Array<[number, number]> = [
      [-14, 44],
      [14, 44],
      [-14, 62],
      [14, 62]
    ];

    for (const [cx, cz] of coords) {
      const base = new THREE.Mesh(baseGeo, basaltMat);
      base.position.set(cx, 0.16, cz);
      group.add(base);

      const stem = new THREE.Mesh(stemGeo, basaltMat);
      stem.position.set(cx, 1.0, cz);
      group.add(stem);

      const fire = new THREE.Mesh(fireGeo, glowMat);
      fire.position.set(cx, 1.88, cz);
      group.add(fire);

      const cap = new THREE.Mesh(capGeo, basaltMat);
      cap.position.set(cx, 2.30, cz);
      group.add(cap);

      const finial = new THREE.Mesh(finialGeo, brassMat);
      finial.position.set(cx, 2.58, cz);
      group.add(finial);

      const refl = new THREE.Mesh(fireGeo, reflMat);
      refl.position.set(cx, -1.96, cz);
      refl.scale.set(1.2, 2.3, 1.2);
      refl.renderOrder = 1;
      group.add(refl);
    }

    this.scene.add(group);
  }

  /**
   * Wave 67: 24 Glowing Lotus Hoa Đăng + 24 Crisp Underwater Reflections gently circling
   * the four Southern-Lagoon Stone Water Lanterns (6 per stone lantern).
   */
  private buildSouthStoneLotusDrift(): void {
    const count = 24;
    const rng = mulberry32(67679901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const centers: Array<[number, number]> = [
      [-14, 44],
      [14, 44],
      [-14, 62],
      [14, 62]
    ];

    for (let i = 0; i < count; i++) {
      const [cx, cz] = centers[Math.floor(i / 6)];
      const ang = ((i % 6) / 6) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const rad = 2.4 + rng() * 2.8;
      basePosArr[i * 4 + 0] = cx + Math.cos(ang) * rad;
      basePosArr[i * 4 + 1] = 0.40 + rng() * 0.80;
      basePosArr[i * 4 + 2] = cz + Math.sin(ang) * rad;
      basePosArr[i * 4 + 3] = 0.036 + rng() * 0.044;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.92 + rng() * 0.46;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeSouthStoneLotus = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.southStoneLotusReflMat = mat;
      } else {
        this.southStoneLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthStoneLotusDriftRefls' : 'SouthStoneLotusDrift';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeSouthStoneLotus(true));
    this.scene.add(makeSouthStoneLotus(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 67: 60 Deep-South Horizon Brass Curtain Sky Lanterns (x = -72..+72, z = +118..+166, y = 20..124m)
   * + 60 Rippled Vertical Mirror Reflections rising behind GrandSouthLotusSanctuaryPavilion.
   */
  private buildDeepHorizonSouthBrassCurtain(): void {
    const count = 60;
    const rng = mulberry32(67672026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 72 + (rng() - 0.5) * 9.0;
      basePosArr[i * 4 + 1] = 20 + rng() * 104;
      basePosArr[i * 4 + 2] = 118 + rng() * 48;
      basePosArr[i * 4 + 3] = 120 + rng() * 30;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.40 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.84 + rng() * 1.44;
      paramsArr[i * 4 + 3] = 0.78 + rng() * 0.48;
      tintArr[i] = rng();
    }

    const identity = new THREE.Matrix4();
    const makeDeepSouthCurtain = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.deepSouthBrassCurtainReflMat = mat;
      } else {
        this.deepSouthBrassCurtainMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'DeepHorizonSouthBrassCurtainRefls' : 'DeepHorizonSouthBrassCurtain';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeDeepSouthCurtain(true));
    this.scene.add(makeDeepSouthCurtain(false));
    baseGeo.dispose();
  }

  /**
   * Wave 41: Southern Ceremonial Wooden Lantern Bridge ("Cầu Gỗ Soi Đèn Phía Nam") at (0, 0, 40)
   * Low-arched dark-lacquer timber footbridge spanning the southern sanctuary channel,
   * lined with 8 warm amber rail lanterns + 8 stretched vertical water reflections.
   */
  private buildSouthCeremonialBridge(): void {
    const bridge = new THREE.Group();
    bridge.name = 'SouthCeremonialBridge';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#100906', roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb544' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7d18',
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const segments = 11;
    const span = 22.0;
    const plankGeo = new THREE.BoxGeometry(2.25, 0.18, 2.35);
    const postGeo = new THREE.CylinderGeometry(0.065, 0.08, 1.25, 6);
    const orbGeo = new THREE.CylinderGeometry(0.13, 0.10, 0.30, 7);
    const capGeo = new THREE.ConeGeometry(0.18, 0.13, 7);

    for (let i = 0; i < segments; i++) {
      const t = i / (segments - 1);
      const x = (t - 0.5) * span;
      const archY = 0.45 + Math.sin(t * Math.PI) * 1.45;
      const slope = Math.cos(t * Math.PI) * 0.20;

      const plank = new THREE.Mesh(plankGeo, darkWoodMat);
      plank.position.set(x, archY, 0);
      plank.rotation.z = slope;
      bridge.add(plank);

      if (i === 1 || i === 4 || i === 6 || i === 9) {
        for (const rz of [-1.05, 1.05]) {
          const post = new THREE.Mesh(postGeo, darkWoodMat);
          post.position.set(x, archY + 0.68, rz);
          bridge.add(post);

          const orb = new THREE.Mesh(orbGeo, glowMat);
          orb.position.set(x, archY + 1.38, rz);
          bridge.add(orb);

          const cap = new THREE.Mesh(capGeo, brassMat);
          cap.position.set(x, archY + 1.60, rz);
          bridge.add(cap);

          const refl = new THREE.Mesh(orbGeo, reflMat);
          refl.position.set(x, -(archY + 1.38) * 0.95, rz);
          refl.scale.set(1.18, 2.1, 1.18);
          refl.renderOrder = 1;
          bridge.add(refl);
        }
      }
    }

    // 4 submerged support piers rising from the black mirror water
    const pierGeo = new THREE.CylinderGeometry(0.16, 0.20, 2.2, 7);
    for (const px of [-8.0, -3.2, 3.2, 8.0]) {
      for (const pz of [-0.88, 0.88]) {
        const pier = new THREE.Mesh(pierGeo, darkWoodMat);
        pier.position.set(px, 0.25, pz);
        bridge.add(pier);
      }
    }

    bridge.position.set(0, 0, 40);
    this.scene.add(bridge);
  }

  /**
   * Wave 41: 24 Glowing Lotus Hoa Đăng + 24 Crisp Water Reflections drifting gently beneath
   * and around the Southern Ceremonial Bridge (x = -22..+22, z = 34..46).
   */
  private buildSouthBridgeLotusDrift(): void {
    const count = 24;
    const rng = mulberry32(41419901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      basePosArr[i * 4 + 0] = t * 20 + (rng() - 0.5) * 2.8;
      basePosArr[i * 4 + 1] = 0.42 + rng() * 0.82;
      basePosArr[i * 4 + 2] = 34 + rng() * 12;
      basePosArr[i * 4 + 3] = 0.036 + rng() * 0.048;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.94 + rng() * 0.48;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeDrift = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.southBridgeLotusReflMat = mat;
      } else {
        this.southBridgeLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'SouthBridgeLotusDriftRefls' : 'SouthBridgeLotusDrift';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeDrift(true));
    this.scene.add(makeDrift(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 41: 18 Far-North Liquid-Gold Water Shimmer Ribbons (z = -58..-84) mirroring the
   * Grand Gate, Bell & Drum Towers, and cascading golden sky lanterns on the ink-black water.
   */
  private buildFarNorthShimmerRibbons(): void {
    const count = 18;
    const rng = mulberry32(41412026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1;
      colSpecArr[i * 4 + 0] = t * 44 + (rng() - 0.5) * 3.5;
      colSpecArr[i * 4 + 1] = 20 + rng() * 24;
      colSpecArr[i * 4 + 2] = -60 - rng() * 24;
      colSpecArr[i * 4 + 3] = rng() * Math.PI * 2;

      colWidthArr[i * 2 + 0] = 2.4 + rng() * 3.2;
      colWidthArr[i * 2 + 1] = 0.58 + rng() * 0.36;
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.rotateX(-Math.PI / 2);
    quad.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    quad.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.farNorthShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(quad, this.farNorthShimmerMat, count);
    inst.name = 'FarNorthShimmerRibbons';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
  }

  /**
   * Wave 38: 6 Ornate Dark-Timber & Bronze Ceremonial Floating Lantern Buoys ("Phao Đèn Lồng Vịnh Bắc")
   * Arranged in a sweeping crescent across the central-north mirror lagoon (z = -38..-52),
   * each casting a warm vertical reflection onto the pitch-black water.
   */
  private buildGrandLagoonLanternBuoys(): void {
    const parent = new THREE.Group();
    parent.name = 'GrandLagoonLanternBuoys';

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#100906', roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#a86e22', roughness: 0.38, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffb642' });
    const reflMat = new THREE.MeshBasicMaterial({
      color: '#ff7e1a',
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const baseGeo = new THREE.CylinderGeometry(0.62, 0.76, 0.18, 8);
    const stemGeo = new THREE.CylinderGeometry(0.08, 0.11, 1.35, 6);
    const orbGeo = new THREE.CylinderGeometry(0.24, 0.18, 0.52, 8);
    const capGeo = new THREE.ConeGeometry(0.32, 0.22, 8);
    const finialGeo = new THREE.SphereGeometry(0.07, 6, 5);

    const coords: Array<[number, number]> = [
      [-26, -39],
      [-16, -45],
      [-5.5, -49.5],
      [5.5, -49.5],
      [16, -45],
      [26, -39]
    ];

    this.grandLagoonBuoys = [];
    for (let i = 0; i < coords.length; i++) {
      const [bx, bz] = coords[i];
      const buoy = new THREE.Group();

      const raft = new THREE.Mesh(baseGeo, darkWoodMat);
      raft.position.y = 0.08;
      buoy.add(raft);

      const stem = new THREE.Mesh(stemGeo, darkWoodMat);
      stem.position.y = 0.78;
      buoy.add(stem);

      const orb = new THREE.Mesh(orbGeo, glowMat);
      orb.position.y = 1.62;
      buoy.add(orb);

      const cap = new THREE.Mesh(capGeo, brassMat);
      cap.position.y = 1.98;
      buoy.add(cap);

      const finial = new THREE.Mesh(finialGeo, brassMat);
      finial.position.y = 2.13;
      buoy.add(finial);

      const refl = new THREE.Mesh(orbGeo, reflMat);
      refl.position.y = -1.78;
      refl.scale.set(1.22, 2.3, 1.22);
      refl.renderOrder = 1;
      buoy.add(refl);

      buoy.position.set(bx, 0.02, bz);
      parent.add(buoy);
      this.grandLagoonBuoys.push({ group: buoy, phase: i * 1.15 });
    }

    this.scene.add(parent);
  }

  /**
   * Wave 38: 36 Glowing Lotus Hoa Đăng + 36 Crisp Water Reflections forming a luminous crescent
   * across the northern central lagoon between the Moon Bridge, Lotus Altar, and Lantern Buoys.
   */
  private buildCrescentLagoonHoaDang(): void {
    const count = 36;
    const rng = mulberry32(38389901);
    const lotusBaseGeo = createHoaDangGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1; // -1 .. +1
      const ang = t * 1.05;
      const rad = 28 + rng() * 14;
      basePosArr[i * 4 + 0] = Math.sin(ang) * rad + (rng() - 0.5) * 3.5;
      basePosArr[i * 4 + 1] = 0.45 + rng() * 0.9;
      basePosArr[i * 4 + 2] = -Math.cos(ang) * rad - 8 + (rng() - 0.5) * 3.5;
      basePosArr[i * 4 + 3] = 0.04 + rng() * 0.05;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.95 + rng() * 0.52;
      paramsArr[i * 4 + 2] = rng();
      paramsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }

    const identity = new THREE.Matrix4();
    const makeCrescent = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.crescentHoaDangReflMat = mat;
      } else {
        this.crescentHoaDangMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'CrescentLagoonHoaDangRefls' : 'CrescentLagoonHoaDang';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeCrescent(true));
    this.scene.add(makeCrescent(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Wave 38: 48 Zenith Amber-Gold Sky Lanterns (y = 54..112m) + 48 Vertical Water Reflections
   * Ascending serenely into the pitch-black ink void overhead.
   */
  private buildZenithAmberLanterns(): void {
    const count = 48;
    const rng = mulberry32(38382026);
    const baseGeo = createSkyLanternGeometry();
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (rng() - 0.5) * Math.PI * 1.45;
      const rad = 18 + rng() * 64;
      basePosArr[i * 4 + 0] = Math.sin(ang) * rad;
      basePosArr[i * 4 + 1] = 54 + rng() * 58;
      basePosArr[i * 4 + 2] = -Math.cos(ang) * rad - 8;
      basePosArr[i * 4 + 3] = 108 + rng() * 24;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.48;
      paramsArr[i * 4 + 2] = 0.85 + rng() * 1.3;
      paramsArr[i * 4 + 3] = 0.72 + rng() * 0.46;
      tintArr[i] = 0.2 + rng() * 0.8;
    }

    const identity = new THREE.Matrix4();
    const makeZenith = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.zenithAmberReflMat = mat;
      } else {
        this.zenithAmberMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'ZenithAmberLanternRefls' : 'ZenithAmberLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeZenith(true));
    this.scene.add(makeZenith(false));
    baseGeo.dispose();
  }

  /**
   * Wave 68: 12 Concentric Golden Halo Ripples beneath the 4 South Ceremonial Stone Lanterns
   * at (±14, 0, 44) and (±14, 0, 62), casting delicate expanding rings onto the mirror-black water.
   */
  private buildSouthStoneLanternHaloRipples(): void {
    const anchors: Array<[number, number]> = [
      [-14, 44],
      [14, 44],
      [-14, 62],
      [14, 62]
    ];
    const ringsPerAnchor = 3;
    const count = anchors.length * ringsPerAnchor;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let a = 0; a < anchors.length; a++) {
      const [ax, az] = anchors[a];
      for (let r = 0; r < ringsPerAnchor; r++) {
        basePosArr[idx * 4 + 0] = ax;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = az;
        basePosArr[idx * 4 + 3] = 2.6 + r * 0.95;

        paramsArr[idx * 4 + 0] = a * 1.45 + r * 2.1;
        paramsArr[idx * 4 + 1] = 0.24 + r * 0.04;
        paramsArr[idx * 4 + 2] = 0.08;
        paramsArr[idx * 4 + 3] = 0.72 - r * 0.14;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.southStoneHaloRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.southStoneHaloRippleMat, count);
    inst.name = 'SouthStoneLanternHaloRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 68: 14 Undulating Deep-South Mirror Water Shimmer Ribbons framing the southern
   * sanctuary corridor and ceremonial stone lanterns in warm liquid-gold reflections.
   */
  private buildDeepSouthShimmerRibbons(): void {
    const count = 14;
    const rng = mulberry32(68682026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lane = Math.floor(i / 2);
      const x = side * (6.5 + lane * 4.2 + (rng() - 0.5) * 2.4);
      const z = 48.0 + lane * 7.2 + (rng() - 0.5) * 4.0;
      const len = 14.0 + rng() * 12.0;
      const phase = rng() * Math.PI * 2;

      colSpecArr[i * 4 + 0] = x;
      colSpecArr[i * 4 + 1] = z;
      colSpecArr[i * 4 + 2] = len;
      colSpecArr[i * 4 + 3] = phase;

      colWidthArr[i * 2 + 0] = 0.72 + rng() * 0.65;
      colWidthArr[i * 2 + 1] = 0.58 + rng() * 0.34;
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    geo.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.deepSouthShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(geo, this.deepSouthShimmerMat, count);
    inst.name = 'DeepSouthShimmerRibbons';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
  }

  /**
   * Wave 68: 60 Luminous Golden-Amber Rising Sky Lanterns + 60 Rippled Mirror-Water Reflections
   * spanning the grand North–South ceremonial zenith corridor above the black-ink lake.
   */
  private buildNorthSouthAxisZenithLanterns(): void {
    const count = 60;
    const rng = mulberry32(68992026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const z = -96.0 + t * 198.0 + (rng() - 0.5) * 6.0;
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (4.0 + rng() * 26.0);
      const y = 28.0 + rng() * 48.0;
      const scale = 0.92 + rng() * 0.68;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.48 + rng() * 0.52;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.58;

      tintArr[i] = 0.16 + rng() * 0.72;
    }

    const identity = new THREE.Matrix4();
    const makeNSAxisZenith = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.nsAxisZenithReflMat = mat;
      } else {
        this.nsAxisZenithMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'NorthSouthAxisZenithLanternRefls' : 'NorthSouthAxisZenithLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeNSAxisZenith(true));
    this.scene.add(makeNSAxisZenith(false));
    baseGeo.dispose();
  }

  /**
   * Wave 69: 2 Ceremonial East–West Sanctuary Lantern Piers at (±54, 0, 8),
   * silhouetted dark-lacquered timber decks with glowing golden corner lanterns
   * and submerged mirror-water reflections.
   */
  private buildEastWestSanctuaryLanternPiers(): void {
    const group = new THREE.Group();
    group.name = 'EastWestSanctuaryLanternPiers';

    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x0b0806,
      roughness: 0.85,
      metalness: 0.1
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x1a1109,
      roughness: 0.65,
      metalness: 0.25
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffb84d
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98426,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const deckGeo = new THREE.BoxGeometry(6.8, 0.28, 3.6);
    const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 2.35, 8);
    const pilGeo = new THREE.CylinderGeometry(0.16, 0.18, 1.4, 8);
    const lanternGeo = new THREE.CylinderGeometry(0.24, 0.19, 0.56, 8);
    const capGeo = new THREE.ConeGeometry(0.38, 0.28, 8);
    const railGeo = new THREE.BoxGeometry(6.4, 0.09, 0.09);

    const sides = [-1, 1];
    for (const side of sides) {
      const pier = new THREE.Group();
      pier.position.set(side * 54, 0, 8);

      const deck = new THREE.Mesh(deckGeo, woodMat);
      deck.position.y = 0.42;
      pier.add(deck);

      for (const rz of [-1.55, 1.55]) {
        const rail = new THREE.Mesh(railGeo, trimMat);
        rail.position.set(0, 1.15, rz);
        pier.add(rail);
      }

      const corners: Array<[number, number]> = [
        [-3.0, -1.55],
        [3.0, -1.55],
        [-3.0, 1.55],
        [3.0, 1.55]
      ];
      for (const [cx, cz] of corners) {
        const piling = new THREE.Mesh(pilGeo, woodMat);
        piling.position.set(cx, -0.15, cz);
        pier.add(piling);

        const post = new THREE.Mesh(postGeo, trimMat);
        post.position.set(cx, 1.55, cz);
        pier.add(post);

        const lantern = new THREE.Mesh(lanternGeo, glowMat);
        lantern.position.set(cx, 2.52, cz);
        pier.add(lantern);

        const cap = new THREE.Mesh(capGeo, woodMat);
        cap.position.set(cx, 2.94, cz);
        pier.add(cap);

        const reflLantern = new THREE.Mesh(lanternGeo, reflGlowMat);
        reflLantern.position.set(cx, -2.52, cz);
        reflLantern.scale.set(1.15, 1.55, 1.15);
        pier.add(reflLantern);
      }

      group.add(pier);
    }

    this.scene.add(group);
  }

  /**
   * Wave 69: 32 Luminous Drifting Lotus Hoa Đăng + 32 Underwater Reflections
   * gliding along the East & West sanctuary pier channels.
   */
  private buildEastWestPierLotusStreams(): void {
    const count = 32;
    const rng = mulberry32(69322026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const idxInSide = Math.floor(i / 2);
      const t = idxInSide / (count / 2 - 1);
      const x = side * (42.0 + rng() * 22.0);
      const z = -14.0 + t * 44.0 + (rng() - 0.5) * 4.5;
      const scale = 0.85 + rng() * 0.45;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.14 + rng() * 0.18;
      paramsArr[i * 4 + 2] = 0.32 + rng() * 0.36;
      paramsArr[i * 4 + 3] = 0.65 + rng() * 0.5;
    }

    const identity = new THREE.Matrix4();
    const makeEWPierLotus = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.ewPierLotusReflMat = mat;
      } else {
        this.ewPierLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'EastWestPierLotusStreamRefls' : 'EastWestPierLotusStreams';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeEWPierLotus(true));
    this.scene.add(makeEWPierLotus(false));
    baseGeo.dispose();
  }

  /**
   * Wave 69: 64 Luminous Golden-Amber Rising Sky Lanterns + 64 Rippled Water Reflections
   * crowning the East & West ceremonial flanks against the pitch-black ink void.
   */
  private buildEastWestApexGoldLanterns(): void {
    const count = 64;
    const rng = mulberry32(69642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (34.0 + rng() * 42.0);
      const y = 22.0 + rng() * 46.0;
      const z = -42.0 + rng() * 96.0;
      const scale = 0.88 + rng() * 0.66;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.4 + rng() * 0.38;
      paramsArr[i * 4 + 2] = 0.45 + rng() * 0.5;
      paramsArr[i * 4 + 3] = 0.66 + rng() * 0.56;

      tintArr[i] = 0.14 + rng() * 0.74;
    }

    const identity = new THREE.Matrix4();
    const makeEWApexGold = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.ewApexGoldReflMat = mat;
      } else {
        this.ewApexGoldMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'EastWestApexGoldLanternRefls' : 'EastWestApexGoldLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeEWApexGold(true));
    this.scene.add(makeEWApexGold(false));
    baseGeo.dispose();
  }

  /**
   * Wave 70 Milestone: Grand East–West Twin Golden Lotus Sanctuary Pavilions at (±72, 0, 8),
   * completing the four-cardinal ceremonial water sanctuaries (North, South, East, West)
   * with two-tiered dark-lacquered octagonal pagoda roofs, glowing amber lotus cores, and water reflections.
   */
  private buildGrandEastWestTwinLotusSanctuaries(): void {
    const root = new THREE.Group();
    root.name = 'GrandEastWestTwinLotusSanctuaries';

    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x090706,
      roughness: 0.78,
      metalness: 0.18
    });
    const lacquerMat = new THREE.MeshStandardMaterial({
      color: 0x160d07,
      roughness: 0.58,
      metalness: 0.3
    });
    const goldTrimMat = new THREE.MeshBasicMaterial({
      color: 0xffb444
    });
    const coreGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffd27a
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98020,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const plinthBaseGeo = new THREE.CylinderGeometry(6.8, 7.4, 0.55, 8);
    const plinthTopGeo = new THREE.CylinderGeometry(5.6, 6.2, 0.42, 8);
    const pillarGeo = new THREE.CylinderGeometry(0.18, 0.22, 4.4, 8);
    const lowerRoofGeo = new THREE.ConeGeometry(7.2, 2.2, 8);
    const lowerRimGeo = new THREE.TorusGeometry(6.8, 0.1, 6, 8);
    const upperRoofGeo = new THREE.ConeGeometry(4.8, 2.3, 8);
    const upperRimGeo = new THREE.TorusGeometry(4.5, 0.09, 6, 8);
    const spireGeo = new THREE.CylinderGeometry(0.06, 0.24, 2.1, 8);
    const coreGeo = new THREE.OctahedronGeometry(1.15, 1);
    const lanternGeo = new THREE.CylinderGeometry(0.26, 0.2, 0.62, 8);

    for (const side of [-1, 1]) {
      const pav = new THREE.Group();
      pav.position.set(side * 72, 0, 8);

      const pBase = new THREE.Mesh(plinthBaseGeo, obsidianMat);
      pBase.position.y = 0.26;
      pav.add(pBase);

      const pTop = new THREE.Mesh(plinthTopGeo, lacquerMat);
      pTop.position.y = 0.72;
      pav.add(pTop);

      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2 + Math.PI / 8;
        const px = Math.cos(ang) * 4.65;
        const pz = Math.sin(ang) * 4.65;
        const pillar = new THREE.Mesh(pillarGeo, lacquerMat);
        pillar.position.set(px, 3.1, pz);
        pav.add(pillar);

        const eaveLantern = new THREE.Mesh(lanternGeo, goldTrimMat);
        eaveLantern.position.set(Math.cos(ang) * 6.3, 4.7, Math.sin(ang) * 6.3);
        pav.add(eaveLantern);

        const eaveRefl = new THREE.Mesh(lanternGeo, reflGlowMat);
        eaveRefl.position.set(Math.cos(ang) * 6.3, -4.7, Math.sin(ang) * 6.3);
        eaveRefl.scale.set(1.2, 1.8, 1.2);
        pav.add(eaveRefl);
      }

      const lowerRoof = new THREE.Mesh(lowerRoofGeo, obsidianMat);
      lowerRoof.position.y = 6.2;
      pav.add(lowerRoof);

      const lowerRim = new THREE.Mesh(lowerRimGeo, goldTrimMat);
      lowerRim.rotation.x = Math.PI / 2;
      lowerRim.position.y = 5.15;
      pav.add(lowerRim);

      const upperRoof = new THREE.Mesh(upperRoofGeo, obsidianMat);
      upperRoof.position.y = 8.35;
      pav.add(upperRoof);

      const upperRim = new THREE.Mesh(upperRimGeo, goldTrimMat);
      upperRim.rotation.x = Math.PI / 2;
      upperRim.position.y = 7.25;
      pav.add(upperRim);

      const spire = new THREE.Mesh(spireGeo, goldTrimMat);
      spire.position.y = 10.4;
      pav.add(spire);

      const core = new THREE.Mesh(coreGeo, coreGlowMat);
      core.position.y = 2.8;
      pav.add(core);

      const coreRefl = new THREE.Mesh(coreGeo, reflGlowMat);
      coreRefl.position.y = -2.8;
      coreRefl.scale.set(1.4, 2.2, 1.4);
      pav.add(coreRefl);

      root.add(pav);
    }

    this.scene.add(root);
  }

  /**
   * Wave 70 Milestone: 40 Sacred Drifting Lotus Hoa Đăng + 40 Underwater Reflections
   * forming twin 20-lotus luminous mandalas encircling the East and West Sanctuary Pavilions.
   */
  private buildEastWestSanctuaryLotusMandala(): void {
    const count = 40;
    const rng = mulberry32(70402026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const side = i < 20 ? -1 : 1;
      const k = i % 20;
      const ang = (k / 20) * Math.PI * 2 + (rng() - 0.5) * 0.12;
      const rad = 10.5 + (k % 2) * 3.8 + rng() * 1.4;
      const x = side * 72.0 + Math.cos(ang) * rad;
      const z = 8.0 + Math.sin(ang) * rad;
      const scale = 0.92 + rng() * 0.42;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.14 + rng() * 0.16;
      paramsArr[i * 4 + 2] = 0.34 + rng() * 0.32;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.48;
    }

    const identity = new THREE.Matrix4();
    const makeEWMandala70 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.ewSanctuaryMandalaReflMat = mat;
      } else {
        this.ewSanctuaryMandalaMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'EastWestSanctuaryLotusMandalaRefls' : 'EastWestSanctuaryLotusMandala';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeEWMandala70(true));
    this.scene.add(makeEWMandala70(false));
    baseGeo.dispose();
  }

  /**
   * Wave 70 Milestone: 80 Luminous Golden-Amber Rising Sky Lanterns + 80 Rippled Mirror-Water
   * Reflections arching in a grand Celestial River along the East–West sanctuary axis.
   */
  private buildMilestoneCelestialEastWestRiver(): void {
    const count = 80;
    const rng = mulberry32(70802026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const x = -92.0 + t * 184.0 + (rng() - 0.5) * 6.0;
      const arch = Math.sin(t * Math.PI);
      const y = 18.0 + arch * 36.0 + rng() * 20.0;
      const z = 8.0 + (rng() - 0.5) * 48.0;
      const scale = 0.94 + rng() * 0.72;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.48 + rng() * 0.52;
      paramsArr[i * 4 + 3] = 0.7 + rng() * 0.58;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeEWCeRiver70 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.ewCelestialRiverReflMat = mat;
      } else {
        this.ewCelestialRiverMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MilestoneCelestialEastWestRiverRefls' : 'MilestoneCelestialEastWestRiver';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeEWCeRiver70(true));
    this.scene.add(makeEWCeRiver70(false));
    baseGeo.dispose();
  }

  /**
   * Wave 71: 14 Concentric Golden Ripples encircling the East & West Sanctuary Pavilions
   * at (±72, 0, 8), 7 expanding luminous rings per pavilion on the mirror-black lake.
   */
  private buildEastWestSanctuaryConcentricRipples(): void {
    const centers: Array<[number, number]> = [
      [-72, 8],
      [72, 8]
    ];
    const ringsPerCenter = 7;
    const count = centers.length * ringsPerCenter;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let c = 0; c < centers.length; c++) {
      const [cx, cz] = centers[c];
      for (let r = 0; r < ringsPerCenter; r++) {
        basePosArr[idx * 4 + 0] = cx;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = cz;
        basePosArr[idx * 4 + 3] = 8.4 + r * 1.55;

        paramsArr[idx * 4 + 0] = c * 2.2 + r * 0.92;
        paramsArr[idx * 4 + 1] = 0.2 + r * 0.025;
        paramsArr[idx * 4 + 2] = 0.07;
        paramsArr[idx * 4 + 3] = 0.7 - r * 0.065;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.ewSanctuaryRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.ewSanctuaryRippleMat, count);
    inst.name = 'EastWestSanctuaryConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 71: Twin Obsidian Stepping-Stone Lantern Causeways connecting the East–West Piers
   * (±54, 0, 8) to the Grand East–West Twin Lotus Sanctuaries (±72, 0, 8), flanked by glowing low lanterns.
   */
  private buildEastWestSanctuaryCausewaySteppingStones(): void {
    const group = new THREE.Group();
    group.name = 'EastWestSanctuaryCausewaySteppingStones';

    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x0c0a09,
      roughness: 0.88,
      metalness: 0.12
    });
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x191008,
      roughness: 0.65,
      metalness: 0.28
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffbc52
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98424,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const slabGeo = new THREE.BoxGeometry(1.55, 0.24, 1.95);
    const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 1.05, 6);
    const lanternGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.38, 6);

    for (const side of [-1, 1]) {
      for (let s = 0; s < 6; s++) {
        const x = side * (57.2 + s * 1.95);
        const slab = new THREE.Mesh(slabGeo, stoneMat);
        slab.position.set(x, 0.14, 8);
        group.add(slab);

        if (s % 2 === 0) {
          for (const dz of [-1.25, 1.25]) {
            const post = new THREE.Mesh(postGeo, postMat);
            post.position.set(x, 0.58, 8 + dz);
            group.add(post);

            const lantern = new THREE.Mesh(lanternGeo, glowMat);
            lantern.position.set(x, 1.24, 8 + dz);
            group.add(lantern);

            const refl = new THREE.Mesh(lanternGeo, reflGlowMat);
            refl.position.set(x, -1.24, 8 + dz);
            refl.scale.set(1.15, 1.55, 1.15);
            group.add(refl);
          }
        }
      }
    }

    this.scene.add(group);
  }

  /**
   * Wave 71: 64 Far East–West Silk Curtain Sky Lanterns + 64 Rippled Vertical Reflections
   * framing the outer East & West sanctuary horizons against the pitch-black ink void.
   */
  private buildFarEastWestSilkCurtainLanterns(): void {
    const count = 64;
    const rng = mulberry32(71642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (68.0 + rng() * 38.0);
      const y = 14.0 + rng() * 44.0;
      const z = -34.0 + rng() * 84.0;
      const scale = 0.86 + rng() * 0.64;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.38 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.44 + rng() * 0.48;
      paramsArr[i * 4 + 3] = 0.64 + rng() * 0.56;

      tintArr[i] = 0.16 + rng() * 0.72;
    }

    const identity = new THREE.Matrix4();
    const makeFarEWSilk71 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.farEWSilkCurtainReflMat = mat;
      } else {
        this.farEWSilkCurtainMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FarEastWestSilkCurtainLanternRefls' : 'FarEastWestSilkCurtainLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeFarEWSilk71(true));
    this.scene.add(makeFarEWSilk71(false));
    baseGeo.dispose();
  }

  /**
   * Wave 72: 4 Ceremonial Flank Lantern Beacons guarding the East & West Sanctuaries
   * at (±72, 0, -6) and (±72, 0, 22), casting warm amber beacon light & mirror-water reflections.
   */
  private buildEastWestSanctuaryFlankBeacons(): void {
    const group = new THREE.Group();
    group.name = 'EastWestSanctuaryFlankBeacons';

    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x0a0807,
      roughness: 0.85,
      metalness: 0.14
    });
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x180f08,
      roughness: 0.62,
      metalness: 0.28
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffc05c
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98624,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const baseGeo = new THREE.CylinderGeometry(1.1, 1.35, 0.55, 8);
    const mastGeo = new THREE.CylinderGeometry(0.18, 0.25, 4.8, 8);
    const housingGeo = new THREE.CylinderGeometry(0.46, 0.38, 0.96, 8);
    const roofGeo = new THREE.ConeGeometry(0.88, 0.62, 8);

    const coords: Array<[number, number]> = [
      [-72, -6],
      [-72, 22],
      [72, -6],
      [72, 22]
    ];

    for (const [bx, bz] of coords) {
      const beacon = new THREE.Group();
      beacon.position.set(bx, 0, bz);

      const base = new THREE.Mesh(baseGeo, stoneMat);
      base.position.y = 0.26;
      beacon.add(base);

      const mast = new THREE.Mesh(mastGeo, woodMat);
      mast.position.y = 2.75;
      beacon.add(mast);

      const housing = new THREE.Mesh(housingGeo, glowMat);
      housing.position.y = 5.42;
      beacon.add(housing);

      const roof = new THREE.Mesh(roofGeo, stoneMat);
      roof.position.y = 6.18;
      beacon.add(roof);

      const refl = new THREE.Mesh(housingGeo, reflGlowMat);
      refl.position.y = -5.42;
      refl.scale.set(1.25, 1.85, 1.25);
      beacon.add(refl);

      group.add(beacon);
    }

    this.scene.add(group);
  }

  /**
   * Wave 72: 32 Far East–West Outer Lotus Garland Hoa Đăng + 32 Underwater Reflections
   * arching softly behind the East & West Sanctuaries on the mirror-black lake.
   */
  private buildFarEastWestLotusGarland(): void {
    const count = 32;
    const rng = mulberry32(72322026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const side = i < 16 ? -1 : 1;
      const k = i % 16;
      const t = k / 15;
      const arcAng = -Math.PI * 0.44 + t * Math.PI * 0.88;
      const rad = 16.5 + (k % 2) * 3.2 + rng() * 1.6;
      const x = side * (72.0 + Math.cos(arcAng) * rad);
      const z = 8.0 + Math.sin(arcAng) * rad;
      const scale = 0.86 + rng() * 0.44;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.14 + rng() * 0.16;
      paramsArr[i * 4 + 2] = 0.32 + rng() * 0.34;
      paramsArr[i * 4 + 3] = 0.66 + rng() * 0.48;
    }

    const identity = new THREE.Matrix4();
    const makeFarEWGarland72 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.farEWLotusGarlandReflMat = mat;
      } else {
        this.farEWLotusGarlandMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FarEastWestLotusGarlandRefls' : 'FarEastWestLotusGarland';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeFarEWGarland72(true));
    this.scene.add(makeFarEWGarland72(false));
    baseGeo.dispose();
  }

  /**
   * Wave 72: 64 Cardinal Zenith Halo Sky Lanterns + 64 Rippled Vertical Mirror-Water Reflections
   * forming a high luminous golden crown uniting the North, South, East & West Sanctuaries.
   */
  private buildCardinalZenithHaloLanterns(): void {
    const count = 64;
    const rng = mulberry32(72642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.08;
      const rad = 58.0 + rng() * 28.0;
      const x = Math.cos(ang) * rad;
      const z = 5.0 + Math.sin(ang) * rad;
      const y = 34.0 + rng() * 44.0;
      const scale = 0.9 + rng() * 0.68;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.4 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.46 + rng() * 0.5;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.56;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeCardinalHalo72 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.cardinalZenithHaloReflMat = mat;
      } else {
        this.cardinalZenithHaloMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'CardinalZenithHaloLanternRefls' : 'CardinalZenithHaloLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeCardinalHalo72(true));
    this.scene.add(makeCardinalHalo72(false));
    baseGeo.dispose();
  }

  /**
   * Wave 73: 12 Concentric Golden Ripples beneath the 4 East–West Sanctuary Flank Beacons
   * at (±72, 0, -6) and (±72, 0, 22), 3 nested rings per beacon on the mirror-black lake.
   */
  private buildEastWestBeaconConcentricRipples(): void {
    const anchors: Array<[number, number]> = [
      [-72, -6],
      [-72, 22],
      [72, -6],
      [72, 22]
    ];
    const ringsPerAnchor = 3;
    const count = anchors.length * ringsPerAnchor;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let a = 0; a < anchors.length; a++) {
      const [ax, az] = anchors[a];
      for (let r = 0; r < ringsPerAnchor; r++) {
        basePosArr[idx * 4 + 0] = ax;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = az;
        basePosArr[idx * 4 + 3] = 2.8 + r * 1.05;

        paramsArr[idx * 4 + 0] = a * 1.55 + r * 2.05;
        paramsArr[idx * 4 + 1] = 0.23 + r * 0.035;
        paramsArr[idx * 4 + 2] = 0.08;
        paramsArr[idx * 4 + 3] = 0.72 - r * 0.14;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.ewBeaconRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.ewBeaconRippleMat, count);
    inst.name = 'EastWestBeaconConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 73: 16 Undulating Golden-Amber Water Shimmer Bands across the East & West
   * sanctuary mirror channels, echoing warm pavilion lantern light on pitch-black water.
   */
  private buildEastWestSanctuaryMirrorShimmerBands(): void {
    const count = 16;
    const rng = mulberry32(73162026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lane = Math.floor(i / 2);
      const x = side * (56.0 + lane * 4.2 + (rng() - 0.5) * 2.6);
      const z = -14.0 + lane * 6.2 + (rng() - 0.5) * 4.8;
      const len = 13.0 + rng() * 11.0;
      const phase = rng() * Math.PI * 2;

      colSpecArr[i * 4 + 0] = x;
      colSpecArr[i * 4 + 1] = z;
      colSpecArr[i * 4 + 2] = len;
      colSpecArr[i * 4 + 3] = phase;

      colWidthArr[i * 2 + 0] = 0.72 + rng() * 0.64;
      colWidthArr[i * 2 + 1] = 0.56 + rng() * 0.34;
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    geo.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.ewSanctuaryShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(geo, this.ewSanctuaryShimmerMat, count);
    inst.name = 'EastWestSanctuaryMirrorShimmerBands';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
  }

  /**
   * Wave 73: 60 Mid-Horizon East–West Brass Crown Sky Lanterns + 60 Rippled Mirror-Water
   * Reflections gliding above the East & West sanctuary flanks against the ink-black void.
   */
  private buildMidHorizonEastWestBrassCrown(): void {
    const count = 60;
    const rng = mulberry32(73602026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (46.0 + rng() * 52.0);
      const y = 18.0 + rng() * 38.0;
      const z = -48.0 + rng() * 108.0;
      const scale = 0.88 + rng() * 0.64;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.39 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.45 + rng() * 0.48;
      paramsArr[i * 4 + 3] = 0.66 + rng() * 0.56;

      tintArr[i] = 0.15 + rng() * 0.74;
    }

    const identity = new THREE.Matrix4();
    const makeMidHorizonEWBrass73 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.midHorizonEWBrassReflMat = mat;
      } else {
        this.midHorizonEWBrassMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidHorizonEastWestBrassCrownRefls' : 'MidHorizonEastWestBrassCrown';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeMidHorizonEWBrass73(true));
    this.scene.add(makeMidHorizonEWBrass73(false));
    baseGeo.dispose();
  }

  /**
   * Wave 74: 4 Arched Moon Lantern Bridges linking the East & West Sanctuaries (±72, 0, 8)
   * to their North & South flank beacons, adorned with glowing railing lanterns & water reflections.
   */
  private buildEastWestSanctuaryMoonLanternBridges(): void {
    const root = new THREE.Group();
    root.name = 'EastWestSanctuaryMoonLanternBridges';

    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x0b0705,
      roughness: 0.82,
      metalness: 0.14
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x1a1008,
      roughness: 0.62,
      metalness: 0.28
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffba4d
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98424,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const plankGeo = new THREE.BoxGeometry(2.2, 0.16, 0.96);
    const postGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.92, 6);
    const lanternGeo = new THREE.CylinderGeometry(0.16, 0.13, 0.34, 6);

    const placements: Array<[number, number]> = [
      [-72, -0.5],
      [-72, 16.5],
      [72, -0.5],
      [72, 16.5]
    ];

    for (const [bx, bz] of placements) {
      const bridge = new THREE.Group();
      bridge.position.set(bx, 0, bz);

      const segs = 9;
      for (let s = 0; s < segs; s++) {
        const u = s / (segs - 1);
        const dz = (u - 0.5) * 8.2;
        const archY = 0.45 + Math.sin(u * Math.PI) * 1.45;
        const slope = Math.cos(u * Math.PI) * 0.36;

        const plank = new THREE.Mesh(plankGeo, woodMat);
        plank.position.set(0, archY, dz);
        plank.rotation.x = -slope;
        bridge.add(plank);

        if (s === 1 || s === 4 || s === 7) {
          for (const dx of [-1.02, 1.02]) {
            const post = new THREE.Mesh(postGeo, railMat);
            post.position.set(dx, archY + 0.48, dz);
            bridge.add(post);

            const lantern = new THREE.Mesh(lanternGeo, glowMat);
            lantern.position.set(dx, archY + 1.06, dz);
            bridge.add(lantern);

            const refl = new THREE.Mesh(lanternGeo, reflGlowMat);
            refl.position.set(dx, -(archY + 1.06), dz);
            refl.scale.set(1.15, 1.65, 1.15);
            bridge.add(refl);
          }
        }
      }

      root.add(bridge);
    }

    this.scene.add(root);
  }

  /**
   * Wave 74: 28 Luminous Drifting Lotus Hoa Đăng + 28 Underwater Reflections
   * gliding softly beneath and alongside the 4 East–West Sanctuary Moon Bridges.
   */
  private buildEastWestMoonBridgeLotusDrift(): void {
    const count = 28;
    const rng = mulberry32(74282026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const side = i < 14 ? -1 : 1;
      const isNorth = i % 2 === 0;
      const cx = side * 72.0;
      const cz = isNorth ? -0.5 : 16.5;
      const x = cx + (rng() - 0.5) * 10.5;
      const z = cz + (rng() - 0.5) * 9.5;
      const scale = 0.84 + rng() * 0.42;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.14 + rng() * 0.16;
      paramsArr[i * 4 + 2] = 0.32 + rng() * 0.34;
      paramsArr[i * 4 + 3] = 0.65 + rng() * 0.48;
    }

    const identity = new THREE.Matrix4();
    const makeEWMoonLotus74 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.ewMoonBridgeLotusReflMat = mat;
      } else {
        this.ewMoonBridgeLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'EastWestMoonBridgeLotusDriftRefls' : 'EastWestMoonBridgeLotusDrift';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeEWMoonLotus74(true));
    this.scene.add(makeEWMoonLotus74(false));
    baseGeo.dispose();
  }

  /**
   * Wave 74: 64 Upper Zenith Amber Silk Veil Sky Lanterns + 64 Rippled Vertical Reflections
   * drifting high across the pitch-black celestial dome above the entire mirror-black lake.
   */
  private buildUpperZenithAmberSilkVeil(): void {
    const count = 64;
    const rng = mulberry32(74642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.12;
      const rad = 26.0 + rng() * 68.0;
      const x = Math.cos(ang) * rad;
      const z = 4.0 + Math.sin(ang) * rad;
      const y = 46.0 + rng() * 42.0;
      const scale = 0.92 + rng() * 0.7;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.48 + rng() * 0.52;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.58;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeUpperZenithVeil74 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.upperZenithAmberVeilReflMat = mat;
      } else {
        this.upperZenithAmberVeilMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'UpperZenithAmberSilkVeilRefls' : 'UpperZenithAmberSilkVeil';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeUpperZenithVeil74(true));
    this.scene.add(makeUpperZenithVeil74(false));
    baseGeo.dispose();
  }

  /**
   * Wave 75: 2 Outer Viewing Platforms on the far flanks of the East & West Sanctuaries
   * at (±84.5, 0, 8), dark-lacquered timber decks with warm golden corner lanterns & water reflections.
   */
  private buildEastWestSanctuaryViewingPlatforms(): void {
    const root = new THREE.Group();
    root.name = 'EastWestSanctuaryViewingPlatforms';

    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x0b0806,
      roughness: 0.84,
      metalness: 0.14
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x191008,
      roughness: 0.62,
      metalness: 0.26
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffbc50
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98424,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const deckGeo = new THREE.CylinderGeometry(3.6, 3.9, 0.32, 8);
    const postGeo = new THREE.CylinderGeometry(0.09, 0.11, 1.85, 6);
    const lanternGeo = new THREE.CylinderGeometry(0.2, 0.16, 0.46, 6);
    const capGeo = new THREE.ConeGeometry(0.32, 0.24, 6);

    for (const side of [-1, 1]) {
      const plat = new THREE.Group();
      plat.position.set(side * 84.5, 0, 8);

      const deck = new THREE.Mesh(deckGeo, woodMat);
      deck.position.y = 0.32;
      plat.add(deck);

      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
        const px = Math.cos(ang) * 2.95;
        const pz = Math.sin(ang) * 2.95;

        const post = new THREE.Mesh(postGeo, trimMat);
        post.position.set(px, 1.25, pz);
        plat.add(post);

        const lantern = new THREE.Mesh(lanternGeo, glowMat);
        lantern.position.set(px, 2.28, pz);
        plat.add(lantern);

        const cap = new THREE.Mesh(capGeo, woodMat);
        cap.position.set(px, 2.64, pz);
        plat.add(cap);

        const refl = new THREE.Mesh(lanternGeo, reflGlowMat);
        refl.position.set(px, -2.28, pz);
        refl.scale.set(1.15, 1.65, 1.15);
        plat.add(refl);
      }

      root.add(plat);
    }

    this.scene.add(root);
  }

  /**
   * Wave 75: 12 Concentric Golden Ripples beneath the 4 East–West Sanctuary Moon Bridges
   * at (±72, 0, -0.5) and (±72, 0, 16.5), 3 expanding rings per bridge on the mirror-black lake.
   */
  private buildEastWestMoonBridgeRipples(): void {
    const anchors: Array<[number, number]> = [
      [-72, -0.5],
      [-72, 16.5],
      [72, -0.5],
      [72, 16.5]
    ];
    const ringsPerAnchor = 3;
    const count = anchors.length * ringsPerAnchor;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let a = 0; a < anchors.length; a++) {
      const [ax, az] = anchors[a];
      for (let r = 0; r < ringsPerAnchor; r++) {
        basePosArr[idx * 4 + 0] = ax;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = az;
        basePosArr[idx * 4 + 3] = 3.2 + r * 1.15;

        paramsArr[idx * 4 + 0] = a * 1.4 + r * 2.08;
        paramsArr[idx * 4 + 1] = 0.22 + r * 0.035;
        paramsArr[idx * 4 + 2] = 0.08;
        paramsArr[idx * 4 + 3] = 0.72 - r * 0.14;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.ewMoonBridgeRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.ewMoonBridgeRippleMat, count);
    inst.name = 'EastWestMoonBridgeRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 75: 64 Diagonal Quadrant Golden Sky Lanterns + 64 Rippled Vertical Reflections
   * uniting the NE, NW, SE & SW quadrants into a seamless 360° golden canopy over the ink-black void.
   */
  private buildDiagonalQuadrantGoldLanterns(): void {
    const count = 64;
    const rng = mulberry32(75642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    const quadCenters = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];

    for (let i = 0; i < count; i++) {
      const q = i % 4;
      const ang = quadCenters[q] + (rng() - 0.5) * 0.52;
      const rad = 42.0 + rng() * 50.0;
      const x = Math.cos(ang) * rad;
      const z = 4.0 + Math.sin(ang) * rad;
      const y = 20.0 + rng() * 48.0;
      const scale = 0.9 + rng() * 0.68;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.4 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.46 + rng() * 0.5;
      paramsArr[i * 4 + 3] = 0.66 + rng() * 0.58;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeDiagQuadGold75 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.diagQuadGoldReflMat = mat;
      } else {
        this.diagQuadGoldMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'DiagonalQuadrantGoldLanternRefls' : 'DiagonalQuadrantGoldLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeDiagQuadGold75(true));
    this.scene.add(makeDiagQuadGold75(false));
    baseGeo.dispose();
  }

  /**
   * Wave 76: 4 Diagonal Quadrant Ceremonial Stone Lanterns at (±42, 0, -40) and (±42, 0, 52),
   * anchoring the NE, NW, SE & SW mirror-water quadrants with warm amber fireboxes & reflections.
   */
  private buildDiagonalQuadrantStoneLanterns(): void {
    const root = new THREE.Group();
    root.name = 'DiagonalQuadrantStoneLanterns';

    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x0b0908,
      roughness: 0.88,
      metalness: 0.12
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x19110a,
      roughness: 0.66,
      metalness: 0.24
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffc25c
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98624,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const plinthGeo = new THREE.CylinderGeometry(1.15, 1.45, 0.55, 8);
    const shaftGeo = new THREE.CylinderGeometry(0.28, 0.36, 2.8, 8);
    const fireboxGeo = new THREE.CylinderGeometry(0.54, 0.48, 0.92, 6);
    const roofGeo = new THREE.ConeGeometry(1.12, 0.72, 6);
    const finialGeo = new THREE.SphereGeometry(0.18, 8, 6);

    const coords: Array<[number, number]> = [
      [-42, -40],
      [42, -40],
      [-42, 52],
      [42, 52]
    ];

    for (const [lx, lz] of coords) {
      const sl = new THREE.Group();
      sl.position.set(lx, 0, lz);

      const plinth = new THREE.Mesh(plinthGeo, stoneMat);
      plinth.position.y = 0.26;
      sl.add(plinth);

      const shaft = new THREE.Mesh(shaftGeo, trimMat);
      shaft.position.y = 1.9;
      sl.add(shaft);

      const firebox = new THREE.Mesh(fireboxGeo, glowMat);
      firebox.position.y = 3.72;
      sl.add(firebox);

      const roof = new THREE.Mesh(roofGeo, stoneMat);
      roof.position.y = 4.52;
      sl.add(roof);

      const finial = new THREE.Mesh(finialGeo, glowMat);
      finial.position.y = 4.98;
      sl.add(finial);

      const refl = new THREE.Mesh(fireboxGeo, reflGlowMat);
      refl.position.y = -3.72;
      refl.scale.set(1.3, 1.85, 1.3);
      sl.add(refl);

      root.add(sl);
    }

    this.scene.add(root);
  }

  /**
   * Wave 76: 32 Luminous Drifting Lotus Hoa Đăng + 32 Underwater Reflections
   * forming 4 sacred 8-lotus rings encircling the 4 Diagonal Quadrant Stone Lanterns.
   */
  private buildDiagonalQuadrantLotusRings(): void {
    const count = 32;
    const rng = mulberry32(76322026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const centers: Array<[number, number]> = [
      [-42, -40],
      [42, -40],
      [-42, 52],
      [42, 52]
    ];

    for (let i = 0; i < count; i++) {
      const cIdx = Math.floor(i / 8);
      const k = i % 8;
      const [cx, cz] = centers[cIdx];
      const ang = (k / 8) * Math.PI * 2 + (rng() - 0.5) * 0.16;
      const rad = 4.6 + (k % 2) * 2.1 + rng() * 0.9;
      const x = cx + Math.cos(ang) * rad;
      const z = cz + Math.sin(ang) * rad;
      const scale = 0.86 + rng() * 0.42;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.14 + rng() * 0.16;
      paramsArr[i * 4 + 2] = 0.32 + rng() * 0.34;
      paramsArr[i * 4 + 3] = 0.66 + rng() * 0.48;
    }

    const identity = new THREE.Matrix4();
    const makeDiagQuadLotus76 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.diagQuadLotusReflMat = mat;
      } else {
        this.diagQuadLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'DiagonalQuadrantLotusRingRefls' : 'DiagonalQuadrantLotusRings';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeDiagQuadLotus76(true));
    this.scene.add(makeDiagQuadLotus76(false));
    baseGeo.dispose();
  }

  /**
   * Wave 76: 64 Outer Horizon Amber Silk Ring Sky Lanterns + 64 Rippled Vertical Reflections
   * circling the distant 360° perimeter of the mirror-black lake against the #010103 void.
   */
  private buildOuterHorizonAmberSilkRing(): void {
    const count = 64;
    const rng = mulberry32(76642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.08;
      const rad = 96.0 + rng() * 32.0;
      const x = Math.cos(ang) * rad;
      const z = 5.0 + Math.sin(ang) * rad;
      const y = 14.0 + rng() * 38.0;
      const scale = 0.9 + rng() * 0.68;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.38 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.44 + rng() * 0.48;
      paramsArr[i * 4 + 3] = 0.64 + rng() * 0.56;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeOuterHorizonRing76 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.outerHorizonSilkRingReflMat = mat;
      } else {
        this.outerHorizonSilkRingMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'OuterHorizonAmberSilkRingRefls' : 'OuterHorizonAmberSilkRing';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeOuterHorizonRing76(true));
    this.scene.add(makeOuterHorizonRing76(false));
    baseGeo.dispose();
  }

  /**
   * Wave 77: 12 Concentric Golden Halo Ripples beneath the 4 Diagonal Quadrant Stone Lanterns
   * at (±42, 0, -40) and (±42, 0, 52), 3 expanding rings per lantern on the mirror-black lake.
   */
  private buildDiagonalStoneHaloRipples(): void {
    const anchors: Array<[number, number]> = [
      [-42, -40],
      [42, -40],
      [-42, 52],
      [42, 52]
    ];
    const ringsPerAnchor = 3;
    const count = anchors.length * ringsPerAnchor;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let a = 0; a < anchors.length; a++) {
      const [ax, az] = anchors[a];
      for (let r = 0; r < ringsPerAnchor; r++) {
        basePosArr[idx * 4 + 0] = ax;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = az;
        basePosArr[idx * 4 + 3] = 2.9 + r * 1.1;

        paramsArr[idx * 4 + 0] = a * 1.52 + r * 2.06;
        paramsArr[idx * 4 + 1] = 0.22 + r * 0.035;
        paramsArr[idx * 4 + 2] = 0.08;
        paramsArr[idx * 4 + 3] = 0.72 - r * 0.14;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.diagStoneHaloRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.diagStoneHaloRippleMat, count);
    inst.name = 'DiagonalStoneHaloRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 77: 16 Undulating Diagonal Quadrant Water Shimmer Ribbons across the NE, NW, SE & SW
   * mirror-black channels, weaving warm liquid-gold reflection streaks across the dark lake.
   */
  private buildDiagonalQuadrantShimmerRibbons(): void {
    const count = 16;
    const rng = mulberry32(77162026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    const quadCenters = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];

    for (let i = 0; i < count; i++) {
      const q = i % 4;
      const lane = Math.floor(i / 4);
      const ang = quadCenters[q] + (lane - 1.5) * 0.14 + (rng() - 0.5) * 0.08;
      const rad = 34.0 + lane * 7.5 + rng() * 5.0;
      const x = Math.cos(ang) * rad;
      const z = 4.0 + Math.sin(ang) * rad;
      const len = 13.0 + rng() * 11.0;
      const phase = rng() * Math.PI * 2;

      colSpecArr[i * 4 + 0] = x;
      colSpecArr[i * 4 + 1] = z;
      colSpecArr[i * 4 + 2] = len;
      colSpecArr[i * 4 + 3] = phase;

      colWidthArr[i * 2 + 0] = 0.72 + rng() * 0.62;
      colWidthArr[i * 2 + 1] = 0.56 + rng() * 0.34;
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    geo.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.diagQuadShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(geo, this.diagQuadShimmerMat, count);
    inst.name = 'DiagonalQuadrantShimmerRibbons';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
  }

  /**
   * Wave 77: 64 High Zenith Brass Constellation Sky Lanterns + 64 Rippled Vertical Reflections
   * drifting high in the pitch-black #010103 celestial void above the central mirror lake.
   */
  private buildHighZenithBrassConstellation(): void {
    const count = 64;
    const rng = mulberry32(77642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 14.0 + rng() * 64.0;
      const x = Math.cos(ang) * rad;
      const z = 4.0 + Math.sin(ang) * rad;
      const y = 52.0 + rng() * 44.0;
      const scale = 0.94 + rng() * 0.72;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.48 + rng() * 0.52;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.58;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeHighZenithBrass77 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.highZenithBrassConstReflMat = mat;
      } else {
        this.highZenithBrassConstMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'HighZenithBrassConstellationRefls' : 'HighZenithBrassConstellation';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeHighZenithBrass77(true));
    this.scene.add(makeHighZenithBrass77(false));
    baseGeo.dispose();
  }

  /**
   * Wave 78 (Grounded): 4 Diagonal Mirror-Water Torii Gates at (±56, 0, -52) and (±56, 0, 64),
   * each anchored cleanly onto a mossy rock islet, stepped stone masonry plinth, timber landing deck,
   * guardian stone lanterns, 3D warm hanging lanterns & water reflections.
   */
  private buildDiagonalMirrorWaterToriiGates(): void {
    const root = new THREE.Group();
    root.name = 'DiagonalMirrorWaterToriiGates';
    const mats = this.sharedMats!;

    const colGeo = new THREE.CylinderGeometry(0.24, 0.3, 6.4, 8);
    const collarGeo = new THREE.CylinderGeometry(0.54, 0.68, 0.72, 8);
    const topBeamGeo = new THREE.BoxGeometry(7.6, 0.38, 0.48);
    const subBeamGeo = new THREE.BoxGeometry(5.8, 0.26, 0.34);
    const isletPlinthGeo = new THREE.CylinderGeometry(4.6, 5.8, 0.95, 10);
    const deckGeo = new THREE.BoxGeometry(7.2, 0.22, 3.6);
    const pedGeo = new THREE.CylinderGeometry(0.24, 0.34, 1.15, 6);
    const capGeo = new THREE.ConeGeometry(0.48, 0.32, 6);

    const gates: Array<[number, number]> = [
      [-56, -52],
      [56, -52],
      [-56, 64],
      [56, 64]
    ];

    for (let gi = 0; gi < gates.length; gi++) {
      const [gx, gz] = gates[gi];
      const gate = new THREE.Group();
      gate.position.set(gx, 0, gz);
      gate.rotation.y = Math.atan2(-gx, -gz);

      // Grounded mossy rock islet + stone plinth + timber landing deck
      this.addMossyRockFoundation(gate, 0, 0, 4.3, 8, 7801 + gi * 43);
      const plinth = new THREE.Mesh(isletPlinthGeo, mats.stoneMasonry);
      plinth.position.y = -0.05;
      gate.add(plinth);

      const deck = new THREE.Mesh(deckGeo, mats.wetPierWood);
      deck.position.y = 0.46;
      gate.add(deck);

      for (const dx of [-2.4, 2.4]) {
        const collar = new THREE.Mesh(collarGeo, mats.stoneMasonry);
        collar.position.set(dx, 0.72, 0);
        gate.add(collar);

        const col = new THREE.Mesh(colGeo, mats.carvedTimber);
        col.position.set(dx, 3.4, 0);
        gate.add(col);
      }

      const topBeam = new THREE.Mesh(topBeamGeo, mats.carvedTimber);
      topBeam.position.y = 6.45;
      gate.add(topBeam);

      const subBeam = new THREE.Mesh(subBeamGeo, mats.carvedTimber);
      subBeam.position.y = 5.35;
      gate.add(subBeam);

      // Flanking stone guardian lanterns on the islet edge
      for (const fx of [-3.4, 3.4]) {
        const ped = new THREE.Mesh(pedGeo, mats.stoneMasonry);
        ped.position.set(fx, 0.96, 1.35);
        gate.add(ped);

        const fire = this.createSilkLanternUnit(0.16, 0.30, 'cylinder', mats.silkGold, true);
        fire.position.set(fx, 1.66, 1.35);
        gate.add(fire);

        const cap = new THREE.Mesh(capGeo, mats.pagodaRoof);
        cap.position.set(fx, 1.94, 1.35);
        gate.add(cap);
      }

      for (const [li, lx] of ([-1.45, 0, 1.45] as const).entries()) {
        const lantern = this.createSilkLanternUnit(0.26, 0.52, 'garlic', li === 1 ? mats.silkCrimson : mats.silkAmber, true);
        lantern.position.set(lx, 4.68, 0);
        gate.add(lantern);

        const refl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 1.45, 7), mats.waterReflColumn);
        refl.position.set(lx, -4.68, 0);
        gate.add(refl);
      }

      root.add(gate);
    }

    this.scene.add(root);
  }

  /**
   * Wave 78: 32 Luminous Drifting Lotus Hoa Đăng + 32 Underwater Reflections
   * processing gracefully through the 4 Diagonal Mirror-Water Gates toward the lagoon center.
   */
  private buildDiagonalGateLotusProcessions(): void {
    const count = 32;
    const rng = mulberry32(78322026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const gates: Array<[number, number]> = [
      [-56, -52],
      [56, -52],
      [-56, 64],
      [56, 64]
    ];

    for (let i = 0; i < count; i++) {
      const gIdx = Math.floor(i / 8);
      const step = i % 8;
      const [gx, gz] = gates[gIdx];
      const len = Math.hypot(gx, gz);
      const dirX = -gx / len;
      const dirZ = -gz / len;
      const perpX = -dirZ;
      const perpZ = dirX;

      const along = -6.0 + step * 2.4 + (rng() - 0.5) * 1.1;
      const across = ((step % 2 === 0 ? -1 : 1) * (1.2 + rng() * 1.8));
      const x = gx + dirX * along + perpX * across;
      const z = gz + dirZ * along + perpZ * across;
      const scale = 0.86 + rng() * 0.44;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.14 + rng() * 0.16;
      paramsArr[i * 4 + 2] = 0.32 + rng() * 0.34;
      paramsArr[i * 4 + 3] = 0.66 + rng() * 0.48;
    }

    const identity = new THREE.Matrix4();
    const makeDiagGateLotus78 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.diagGateLotusReflMat = mat;
      } else {
        this.diagGateLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'DiagonalGateLotusProcessionRefls' : 'DiagonalGateLotusProcessions';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeDiagGateLotus78(true));
    this.scene.add(makeDiagGateLotus78(false));
    baseGeo.dispose();
  }

  /**
   * Wave 78: 64 Mid-Sky Spiral Amber Sky Lanterns + 64 Rippled Vertical Mirror-Water Reflections
   * ascending in a gentle double-helix spiral over the central lagoon against the #010103 void.
   */
  private buildMidSkySpiralAmberLanterns(): void {
    const count = 64;
    const rng = mulberry32(78642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const arm = i % 2;
      const t = Math.floor(i / 2) / (count / 2 - 1);
      const ang = arm * Math.PI + t * Math.PI * 3.5 + (rng() - 0.5) * 0.16;
      const rad = 28.0 + t * 46.0 + (rng() - 0.5) * 5.0;
      const x = Math.cos(ang) * rad;
      const z = 4.0 + Math.sin(ang) * rad;
      const y = 24.0 + t * 44.0 + (rng() - 0.5) * 5.0;
      const scale = 0.9 + rng() * 0.68;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.4 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.46 + rng() * 0.5;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.58;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeMidSkySpiral78 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.midSkySpiralAmberReflMat = mat;
      } else {
        this.midSkySpiralAmberMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidSkySpiralAmberLanternRefls' : 'MidSkySpiralAmberLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeMidSkySpiral78(true));
    this.scene.add(makeMidSkySpiral78(false));
    baseGeo.dispose();
  }

  /**
   * Wave 79: 12 Concentric Golden Ripples beneath the 4 Diagonal Mirror-Water Gates
   * at (±56, 0, -52) and (±56, 0, 64), 3 expanding rings per gate on the mirror-black water.
   */
  private buildDiagonalToriiConcentricRipples(): void {
    const anchors: Array<[number, number]> = [
      [-56, -52],
      [56, -52],
      [-56, 64],
      [56, 64]
    ];
    const ringsPerAnchor = 3;
    const count = anchors.length * ringsPerAnchor;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let a = 0; a < anchors.length; a++) {
      const [ax, az] = anchors[a];
      for (let r = 0; r < ringsPerAnchor; r++) {
        basePosArr[idx * 4 + 0] = ax;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = az;
        basePosArr[idx * 4 + 3] = 3.8 + r * 1.35;

        paramsArr[idx * 4 + 0] = a * 1.5 + r * 2.08;
        paramsArr[idx * 4 + 1] = 0.21 + r * 0.035;
        paramsArr[idx * 4 + 2] = 0.08;
        paramsArr[idx * 4 + 3] = 0.72 - r * 0.14;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.diagToriiRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.diagToriiRippleMat, count);
    inst.name = 'DiagonalToriiConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 79: 16 Undulating Outer Quadrant Water Shimmer Veil Ribbons framing the distant
   * diagonal mirror-water approaches (r ∈ [64, 92]) in warm golden-amber reflections.
   */
  private buildOuterQuadrantMirrorShimmerVeil(): void {
    const count = 16;
    const rng = mulberry32(79162026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    const quadCenters = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];

    for (let i = 0; i < count; i++) {
      const q = i % 4;
      const lane = Math.floor(i / 4);
      const ang = quadCenters[q] + (lane - 1.5) * 0.16 + (rng() - 0.5) * 0.08;
      const rad = 64.0 + lane * 7.2 + rng() * 5.0;
      const x = Math.cos(ang) * rad;
      const z = 5.0 + Math.sin(ang) * rad;
      const len = 14.0 + rng() * 12.0;
      const phase = rng() * Math.PI * 2;

      colSpecArr[i * 4 + 0] = x;
      colSpecArr[i * 4 + 1] = z;
      colSpecArr[i * 4 + 2] = len;
      colSpecArr[i * 4 + 3] = phase;

      colWidthArr[i * 2 + 0] = 0.74 + rng() * 0.64;
      colWidthArr[i * 2 + 1] = 0.56 + rng() * 0.34;
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    geo.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.outerQuadShimmerVeilMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(geo, this.outerQuadShimmerVeilMat, count);
    inst.name = 'OuterQuadrantMirrorShimmerVeil';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
  }

  /**
   * Wave 79: 64 Lower Horizon Warm Gold Halo Sky Lanterns + 64 Rippled Vertical Reflections
   * hovering low above the 360° perimeter, casting long liquid-gold trails onto the mirror-black lake.
   */
  private buildLowerHorizonWarmGoldHalo(): void {
    const count = 64;
    const rng = mulberry32(79642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.08;
      const rad = 82.0 + rng() * 36.0;
      const x = Math.cos(ang) * rad;
      const z = 5.0 + Math.sin(ang) * rad;
      const y = 8.0 + rng() * 22.0;
      const scale = 0.88 + rng() * 0.64;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.36 + rng() * 0.34;
      paramsArr[i * 4 + 2] = 0.42 + rng() * 0.46;
      paramsArr[i * 4 + 3] = 0.64 + rng() * 0.56;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeLowerHorizonHalo79 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.lowerHorizonGoldHaloReflMat = mat;
      } else {
        this.lowerHorizonGoldHaloMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'LowerHorizonWarmGoldHaloRefls' : 'LowerHorizonWarmGoldHalo';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeLowerHorizonHalo79(true));
    this.scene.add(makeLowerHorizonHalo79(false));
    baseGeo.dispose();
  }

  /**
   * Wave 80 Milestone: 4 Grand Octagonal Mirror Sky-Lantern Pagodas at (±74, 0, -68) and (±74, 0, 78),
   * completing the sacred 8-Direction Octagonal Sanctuary Ring with triple-tiered golden-eaved roofs,
   * glowing lotus cores, spires, and additive mirror-water reflections.
   */
  private buildGrandOctagonalMirrorSkyLanternPagodas(): void {
    const root = new THREE.Group();
    root.name = 'GrandOctagonalMirrorSkyLanternPagodas';

    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x090706,
      roughness: 0.78,
      metalness: 0.18
    });
    const lacquerMat = new THREE.MeshStandardMaterial({
      color: 0x160d07,
      roughness: 0.58,
      metalness: 0.3
    });
    const goldTrimMat = new THREE.MeshBasicMaterial({
      color: 0xffb848
    });
    const coreGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffd480
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98020,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const plinthGeo = new THREE.CylinderGeometry(5.8, 6.4, 0.55, 8);
    const pillarGeo = new THREE.CylinderGeometry(0.16, 0.2, 4.2, 8);
    const tier1RoofGeo = new THREE.ConeGeometry(6.2, 2.0, 8);
    const tier1RimGeo = new THREE.TorusGeometry(5.85, 0.09, 6, 8);
    const tier2RoofGeo = new THREE.ConeGeometry(4.6, 1.9, 8);
    const tier2RimGeo = new THREE.TorusGeometry(4.3, 0.08, 6, 8);
    const tier3RoofGeo = new THREE.ConeGeometry(3.2, 1.9, 8);
    const tier3RimGeo = new THREE.TorusGeometry(2.95, 0.07, 6, 8);
    const spireGeo = new THREE.CylinderGeometry(0.05, 0.22, 2.2, 8);
    const coreGeo = new THREE.OctahedronGeometry(1.05, 1);

    const coords: Array<[number, number]> = [
      [-74, -68],
      [74, -68],
      [-74, 78],
      [74, 78]
    ];

    for (const [px, pz] of coords) {
      const pagoda = new THREE.Group();
      pagoda.position.set(px, 0, pz);

      const plinth = new THREE.Mesh(plinthGeo, obsidianMat);
      plinth.position.y = 0.26;
      pagoda.add(plinth);

      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2 + Math.PI / 8;
        const pillar = new THREE.Mesh(pillarGeo, lacquerMat);
        pillar.position.set(Math.cos(ang) * 4.1, 2.6, Math.sin(ang) * 4.1);
        pagoda.add(pillar);
      }

      const r1 = new THREE.Mesh(tier1RoofGeo, obsidianMat);
      r1.position.y = 5.5;
      pagoda.add(r1);
      const rim1 = new THREE.Mesh(tier1RimGeo, goldTrimMat);
      rim1.rotation.x = Math.PI / 2;
      rim1.position.y = 4.55;
      pagoda.add(rim1);

      const r2 = new THREE.Mesh(tier2RoofGeo, obsidianMat);
      r2.position.y = 7.6;
      pagoda.add(r2);
      const rim2 = new THREE.Mesh(tier2RimGeo, goldTrimMat);
      rim2.rotation.x = Math.PI / 2;
      rim2.position.y = 6.7;
      pagoda.add(rim2);

      const r3 = new THREE.Mesh(tier3RoofGeo, obsidianMat);
      r3.position.y = 9.65;
      pagoda.add(r3);
      const rim3 = new THREE.Mesh(tier3RimGeo, goldTrimMat);
      rim3.rotation.x = Math.PI / 2;
      rim3.position.y = 8.75;
      pagoda.add(rim3);

      const spire = new THREE.Mesh(spireGeo, goldTrimMat);
      spire.position.y = 11.65;
      pagoda.add(spire);

      const core = new THREE.Mesh(coreGeo, coreGlowMat);
      core.position.y = 2.65;
      pagoda.add(core);

      const coreRefl = new THREE.Mesh(coreGeo, reflGlowMat);
      coreRefl.position.y = -2.65;
      coreRefl.scale.set(1.4, 2.3, 1.4);
      pagoda.add(coreRefl);

      const rimRefl = new THREE.Mesh(tier1RimGeo, reflGlowMat);
      rimRefl.rotation.x = Math.PI / 2;
      rimRefl.position.y = -4.55;
      pagoda.add(rimRefl);

      root.add(pagoda);
    }

    this.scene.add(root);
  }

  /**
   * Wave 80 Milestone: 48 Sacred Drifting Lotus Hoa Đăng + 48 Underwater Reflections
   * forming four 12-lotus luminous rings encircling the 4 Diagonal Milestone Pagodas.
   */
  private buildEightDirectionSacredLotusRing(): void {
    const count = 48;
    const rng = mulberry32(80482026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const centers: Array<[number, number]> = [
      [-74, -68],
      [74, -68],
      [-74, 78],
      [74, 78]
    ];

    for (let i = 0; i < count; i++) {
      const cIdx = Math.floor(i / 12);
      const k = i % 12;
      const [cx, cz] = centers[cIdx];
      const ang = (k / 12) * Math.PI * 2 + (rng() - 0.5) * 0.12;
      const rad = 8.8 + (k % 2) * 3.2 + rng() * 1.2;
      const x = cx + Math.cos(ang) * rad;
      const z = cz + Math.sin(ang) * rad;
      const scale = 0.9 + rng() * 0.44;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.14 + rng() * 0.16;
      paramsArr[i * 4 + 2] = 0.34 + rng() * 0.34;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.48;
    }

    const identity = new THREE.Matrix4();
    const makeEightDirLotus80 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.eightDirLotusRingReflMat = mat;
      } else {
        this.eightDirLotusRingMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'EightDirectionSacredLotusRingRefls' : 'EightDirectionSacredLotusRing';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeEightDirLotus80(true));
    this.scene.add(makeEightDirLotus80(false));
    baseGeo.dispose();
  }

  /**
   * Wave 80 Milestone: 96 Celestial Octagon Canopy Sky Lanterns + 96 Rippled Vertical Reflections
   * forming an 8-fold golden lantern dome crowning the pitch-black #010103 sky and mirror-black lake.
   */
  private buildMilestoneCelestialOctagonCanopy(): void {
    const count = 96;
    const rng = mulberry32(80962026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const sector = i % 8;
      const step = Math.floor(i / 8) / 11;
      const ang = (sector / 8) * Math.PI * 2 + (rng() - 0.5) * 0.28;
      const rad = 36.0 + step * 76.0 + (rng() - 0.5) * 6.0;
      const x = Math.cos(ang) * rad;
      const z = 5.0 + Math.sin(ang) * rad;
      const y = 28.0 + (1.0 - step * 0.45) * 44.0 + rng() * 20.0;
      const scale = 0.94 + rng() * 0.72;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.48 + rng() * 0.52;
      paramsArr[i * 4 + 3] = 0.7 + rng() * 0.58;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeOctagonCanopy80 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.milestoneOctagonCanopyReflMat = mat;
      } else {
        this.milestoneOctagonCanopyMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MilestoneCelestialOctagonCanopyRefls' : 'MilestoneCelestialOctagonCanopy';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeOctagonCanopy80(true));
    this.scene.add(makeOctagonCanopy80(false));
    baseGeo.dispose();
  }

  /**
   * Wave 81: 16 Concentric Golden Ripples encircling the 4 Grand Octagonal Mirror Pagodas
   * at (±74, 0, -68) and (±74, 0, 78), 4 expanding rings per pagoda on the mirror-black lake.
   */
  private buildOctagonalPagodaConcentricRipples(): void {
    const centers: Array<[number, number]> = [
      [-74, -68],
      [74, -68],
      [-74, 78],
      [74, 78]
    ];
    const ringsPerCenter = 4;
    const count = centers.length * ringsPerCenter;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let c = 0; c < centers.length; c++) {
      const [cx, cz] = centers[c];
      for (let r = 0; r < ringsPerCenter; r++) {
        basePosArr[idx * 4 + 0] = cx;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = cz;
        basePosArr[idx * 4 + 3] = 7.4 + r * 1.65;

        paramsArr[idx * 4 + 0] = c * 1.65 + r * 1.48;
        paramsArr[idx * 4 + 1] = 0.2 + r * 0.03;
        paramsArr[idx * 4 + 2] = 0.075;
        paramsArr[idx * 4 + 3] = 0.72 - r * 0.11;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.octPagodaRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.octPagodaRippleMat, count);
    inst.name = 'OctagonalPagodaConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 81: 4 Obsidian Stepping-Stone Lantern Causeways connecting the Diagonal Torii Gates
   * to the 4 Grand Octagonal Mirror Pagodas, lined with glowing low lanterns & water reflections.
   */
  private buildOctagonalPagodaSteppingStoneCauseways(): void {
    const root = new THREE.Group();
    root.name = 'OctagonalPagodaSteppingStoneCauseways';

    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x0c0a09,
      roughness: 0.88,
      metalness: 0.12
    });
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x191008,
      roughness: 0.64,
      metalness: 0.28
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffbc50
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98424,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const slabGeo = new THREE.BoxGeometry(1.75, 0.24, 1.55);
    const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 1.05, 6);
    const lanternGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.38, 6);

    const pairs: Array<[number, number, number, number]> = [
      [-56, -52, -74, -68],
      [56, -52, 74, -68],
      [-56, 64, -74, 78],
      [56, 64, 74, 78]
    ];

    for (const [x0, z0, x1, z1] of pairs) {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const nx = dx / len;
      const nz = dz / len;
      const px = -nz;
      const pz = nx;
      const yaw = Math.atan2(dx, dz);

      for (let s = 1; s <= 6; s++) {
        const t = s / 7;
        const sx = x0 + dx * t;
        const sz = z0 + dz * t;

        const slab = new THREE.Mesh(slabGeo, stoneMat);
        slab.position.set(sx, 0.14, sz);
        slab.rotation.y = yaw;
        root.add(slab);

        if (s % 2 === 0) {
          for (const side of [-1, 1]) {
            const lx = sx + px * side * 1.25;
            const lz = sz + pz * side * 1.25;

            const post = new THREE.Mesh(postGeo, postMat);
            post.position.set(lx, 0.58, lz);
            root.add(post);

            const lantern = new THREE.Mesh(lanternGeo, glowMat);
            lantern.position.set(lx, 1.24, lz);
            root.add(lantern);

            const refl = new THREE.Mesh(lanternGeo, reflGlowMat);
            refl.position.set(lx, -1.24, lz);
            refl.scale.set(1.15, 1.55, 1.15);
            root.add(refl);
          }
        }
      }
    }

    this.scene.add(root);
  }

  /**
   * Wave 81: 64 Far Octagonal Horizon Silk Curtain Sky Lanterns + 64 Rippled Vertical Reflections
   * framing the outer diagonal horizons behind the 4 Grand Octagonal Pagodas against #010103.
   */
  private buildFarOctagonalHorizonSilkCurtain(): void {
    const count = 64;
    const rng = mulberry32(81642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    const quadCenters = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];

    for (let i = 0; i < count; i++) {
      const q = i % 4;
      const ang = quadCenters[q] + (rng() - 0.5) * 0.42;
      const rad = 106.0 + rng() * 32.0;
      const x = Math.cos(ang) * rad;
      const z = 5.0 + Math.sin(ang) * rad;
      const y = 16.0 + rng() * 46.0;
      const scale = 0.9 + rng() * 0.68;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.38 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.44 + rng() * 0.48;
      paramsArr[i * 4 + 3] = 0.66 + rng() * 0.56;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeFarOctSilk81 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.farOctSilkCurtainReflMat = mat;
      } else {
        this.farOctSilkCurtainMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'FarOctagonalHorizonSilkCurtainRefls' : 'FarOctagonalHorizonSilkCurtain';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeFarOctSilk81(true));
    this.scene.add(makeFarOctSilk81(false));
    baseGeo.dispose();
  }

  /**
   * Wave 82: 4 Inner Mirror-Lake Lotus Archways at (±24, 0, -24) and (±24, 0, 32),
   * framing the central lagoon heart with dark-lacquered twin columns, warm hanging lanterns & reflections.
   */
  private buildInnerMirrorLakeLotusArchways(): void {
    const root = new THREE.Group();
    root.name = 'InnerMirrorLakeLotusArchways';

    const colMat = new THREE.MeshStandardMaterial({
      color: 0x0b0706,
      roughness: 0.82,
      metalness: 0.16
    });
    const beamMat = new THREE.MeshStandardMaterial({
      color: 0x191008,
      roughness: 0.62,
      metalness: 0.28
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffbe52
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98424,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const colGeo = new THREE.CylinderGeometry(0.18, 0.22, 4.8, 8);
    const beamGeo = new THREE.BoxGeometry(5.2, 0.28, 0.34);
    const lanternGeo = new THREE.CylinderGeometry(0.22, 0.18, 0.52, 8);

    const coords: Array<[number, number]> = [
      [-24, -24],
      [24, -24],
      [-24, 32],
      [24, 32]
    ];

    for (const [ax, az] of coords) {
      const arch = new THREE.Group();
      arch.position.set(ax, 0, az);
      arch.rotation.y = Math.atan2(-ax, 4 - az);

      for (const dx of [-1.85, 1.85]) {
        const col = new THREE.Mesh(colGeo, colMat);
        col.position.set(dx, 2.3, 0);
        arch.add(col);
      }

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 4.65;
      arch.add(beam);

      for (const lx of [-1.1, 0, 1.1]) {
        const lantern = new THREE.Mesh(lanternGeo, glowMat);
        lantern.position.set(lx, 4.12, 0);
        arch.add(lantern);

        const refl = new THREE.Mesh(lanternGeo, reflGlowMat);
        refl.position.set(lx, -4.12, 0);
        refl.scale.set(1.18, 1.75, 1.18);
        arch.add(refl);
      }

      root.add(arch);
    }

    this.scene.add(root);
  }

  /**
   * Wave 82: 32 Luminous Drifting Lotus Hoa Đăng + 32 Underwater Reflections
   * forming four intimate 8-lotus garlands embracing the 4 Inner Mirror-Lake Archways.
   */
  private buildInnerArchwayLotusGarlands(): void {
    const count = 32;
    const rng = mulberry32(82322026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    const centers: Array<[number, number]> = [
      [-24, -24],
      [24, -24],
      [-24, 32],
      [24, 32]
    ];

    for (let i = 0; i < count; i++) {
      const cIdx = Math.floor(i / 8);
      const k = i % 8;
      const [cx, cz] = centers[cIdx];
      const ang = (k / 8) * Math.PI * 2 + (rng() - 0.5) * 0.16;
      const rad = 3.8 + (k % 2) * 1.9 + rng() * 0.8;
      const x = cx + Math.cos(ang) * rad;
      const z = cz + Math.sin(ang) * rad;
      const scale = 0.86 + rng() * 0.42;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.14 + rng() * 0.16;
      paramsArr[i * 4 + 2] = 0.32 + rng() * 0.34;
      paramsArr[i * 4 + 3] = 0.66 + rng() * 0.48;
    }

    const identity = new THREE.Matrix4();
    const makeInnerArchLotus82 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.innerArchLotusReflMat = mat;
      } else {
        this.innerArchLotusMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'InnerArchwayLotusGarlandRefls' : 'InnerArchwayLotusGarlands';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeInnerArchLotus82(true));
    this.scene.add(makeInnerArchLotus82(false));
    baseGeo.dispose();
  }

  /**
   * Wave 82: 64 Central Zenith Golden Crown Sky Lanterns + 64 Rippled Vertical Mirror-Water
   * Reflections floating directly above the central lagoon heart against the #010103 void.
   */
  private buildCentralZenithGoldenCrown(): void {
    const count = 64;
    const rng = mulberry32(82642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 6.0 + rng() * 32.0;
      const x = Math.cos(ang) * rad;
      const z = 4.0 + Math.sin(ang) * rad;
      const y = 38.0 + rng() * 48.0;
      const scale = 0.92 + rng() * 0.7;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.48 + rng() * 0.52;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.58;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeCentralZenith82 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.centralZenithCrownReflMat = mat;
      } else {
        this.centralZenithCrownMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'CentralZenithGoldenCrownRefls' : 'CentralZenithGoldenCrown';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeCentralZenith82(true));
    this.scene.add(makeCentralZenith82(false));
    baseGeo.dispose();
  }

  /**
   * Wave 83: 12 Concentric Golden Ripples beneath the 4 Inner Mirror-Lake Lotus Archways
   * at (±24, 0, -24) and (±24, 0, 32), 3 expanding rings per archway on the mirror-black lake.
   */
  private buildInnerArchwayConcentricRipples(): void {
    const anchors: Array<[number, number]> = [
      [-24, -24],
      [24, -24],
      [-24, 32],
      [24, 32]
    ];
    const ringsPerAnchor = 3;
    const count = anchors.length * ringsPerAnchor;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let a = 0; a < anchors.length; a++) {
      const [ax, az] = anchors[a];
      for (let r = 0; r < ringsPerAnchor; r++) {
        basePosArr[idx * 4 + 0] = ax;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = az;
        basePosArr[idx * 4 + 3] = 3.1 + r * 1.15;

        paramsArr[idx * 4 + 0] = a * 1.54 + r * 2.08;
        paramsArr[idx * 4 + 1] = 0.22 + r * 0.035;
        paramsArr[idx * 4 + 2] = 0.08;
        paramsArr[idx * 4 + 3] = 0.72 - r * 0.14;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.innerArchRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.innerArchRippleMat, count);
    inst.name = 'InnerArchwayConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 83: 16 Undulating Inner Lagoon Mirror Shimmer Ribbons weaving warm liquid-gold
   * reflection streaks across the central mirror-black water (r ∈ [16, 36]).
   */
  private buildInnerLagoonMirrorShimmerRibbons(): void {
    const count = 16;
    const rng = mulberry32(83162026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 16.0 + rng() * 20.0;
      const x = Math.cos(ang) * rad;
      const z = 4.0 + Math.sin(ang) * rad;
      const len = 11.0 + rng() * 9.0;
      const phase = rng() * Math.PI * 2;

      colSpecArr[i * 4 + 0] = x;
      colSpecArr[i * 4 + 1] = z;
      colSpecArr[i * 4 + 2] = len;
      colSpecArr[i * 4 + 3] = phase;

      colWidthArr[i * 2 + 0] = 0.68 + rng() * 0.56;
      colWidthArr[i * 2 + 1] = 0.56 + rng() * 0.34;
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    geo.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.innerLagoonShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(geo, this.innerLagoonShimmerMat, count);
    inst.name = 'InnerLagoonMirrorShimmerRibbons';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
  }

  /**
   * Wave 83: 64 Mid-Low Brass Lantern Veil Sky Lanterns + 64 Rippled Vertical Mirror-Water
   * Reflections gliding smoothly at intimate mid-low altitude (y ∈ [12, 34]) over the dark lake.
   */
  private buildMidLowBrassLanternVeil(): void {
    const count = 64;
    const rng = mulberry32(83642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.12;
      const rad = 24.0 + rng() * 44.0;
      const x = Math.cos(ang) * rad;
      const z = 4.0 + Math.sin(ang) * rad;
      const y = 12.0 + rng() * 22.0;
      const scale = 0.86 + rng() * 0.62;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.36 + rng() * 0.34;
      paramsArr[i * 4 + 2] = 0.44 + rng() * 0.48;
      paramsArr[i * 4 + 3] = 0.64 + rng() * 0.56;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeMidLowBrass83 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.midLowBrassVeilReflMat = mat;
      } else {
        this.midLowBrassVeilMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidLowBrassLanternVeilRefls' : 'MidLowBrassLanternVeil';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeMidLowBrass83(true));
    this.scene.add(makeMidLowBrass83(false));
    baseGeo.dispose();
  }

  /**
   * Wave 84: 2 Silhouetted East–West Ceremonial Lantern Barges gliding serenely
   * along the East & West sanctuary channels at (±48, 0, 8) with warm deck lanterns & water reflections.
   */
  private buildEastWestCeremonialBargePair(): void {
    const root = new THREE.Group();
    root.name = 'EastWestCeremonialBargePair';

    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x0a0705,
      roughness: 0.82,
      metalness: 0.14
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x160e08,
      roughness: 0.65,
      metalness: 0.24
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffc054
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98424,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const hullGeo = new THREE.BoxGeometry(2.1, 0.42, 6.4);
    const roofGeo = new THREE.BoxGeometry(1.9, 0.2, 3.6);
    const postGeo = new THREE.CylinderGeometry(0.06, 0.07, 1.35, 6);
    const lanternGeo = new THREE.CylinderGeometry(0.2, 0.16, 0.44, 8);

    const configs: Array<{ baseX: number; baseZ: number; phase: number }> = [
      { baseX: -48, baseZ: 8, phase: 0.8 },
      { baseX: 48, baseZ: 8, phase: 3.94 }
    ];

    for (const cfg of configs) {
      const barge = new THREE.Group();
      barge.position.set(cfg.baseX, 0.02, cfg.baseZ);

      const hull = new THREE.Mesh(hullGeo, hullMat);
      hull.position.y = 0.22;
      barge.add(hull);

      const roof = new THREE.Mesh(roofGeo, canopyMat);
      roof.position.y = 1.65;
      barge.add(roof);

      for (const [px, pz] of [[-0.82, -1.55], [0.82, -1.55], [-0.82, 1.55], [0.82, 1.55]]) {
        const post = new THREE.Mesh(postGeo, canopyMat);
        post.position.set(px, 1.0, pz);
        barge.add(post);
      }

      for (const lz of [-2.6, 0, 2.6]) {
        const lantern = new THREE.Mesh(lanternGeo, glowMat);
        lantern.position.set(0, lz === 0 ? 2.02 : 1.12, lz);
        barge.add(lantern);

        const refl = new THREE.Mesh(lanternGeo, reflGlowMat);
        refl.position.set(0, -(lz === 0 ? 2.02 : 1.12), lz);
        refl.scale.set(1.2, 1.7, 1.2);
        barge.add(refl);
      }

      root.add(barge);
      this.ewCeremonialBargePair.push({
        group: barge,
        baseX: cfg.baseX,
        baseZ: cfg.baseZ,
        phase: cfg.phase
      });
    }

    this.scene.add(root);
  }

  /**
   * Wave 84: 12 Concentric Golden Ripples along the East & West ceremonial barge channels
   * at x = ±48, gently pulsing across the mirror-black lake.
   */
  private buildEastWestBargeChannelRipples(): void {
    const anchors: Array<[number, number]> = [
      [-48, 2],
      [-48, 8],
      [-48, 14],
      [48, 2],
      [48, 8],
      [48, 14]
    ];
    const ringsPerAnchor = 2;
    const count = anchors.length * ringsPerAnchor;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let a = 0; a < anchors.length; a++) {
      const [ax, az] = anchors[a];
      for (let r = 0; r < ringsPerAnchor; r++) {
        basePosArr[idx * 4 + 0] = ax;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = az;
        basePosArr[idx * 4 + 3] = 2.8 + r * 1.35;

        paramsArr[idx * 4 + 0] = a * 1.15 + r * 2.4;
        paramsArr[idx * 4 + 1] = 0.21 + r * 0.04;
        paramsArr[idx * 4 + 2] = 0.08;
        paramsArr[idx * 4 + 3] = 0.7 - r * 0.16;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.ewBargeRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.ewBargeRippleMat, count);
    inst.name = 'EastWestBargeChannelRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 84: 64 Deep Zenith Silk Constellation Sky Lanterns + 64 Rippled Vertical Reflections
   * drifting high in the pitch-black #010103 sky vault (y ∈ [62, 108]) above the mirror lake.
   */
  private buildDeepZenithSilkConstellation(): void {
    const count = 64;
    const rng = mulberry32(84642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.14;
      const rad = 18.0 + rng() * 78.0;
      const x = Math.cos(ang) * rad;
      const z = 4.0 + Math.sin(ang) * rad;
      const y = 62.0 + rng() * 46.0;
      const scale = 0.96 + rng() * 0.74;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.48 + rng() * 0.52;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.58;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeDeepZenithSilk84 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.deepZenithSilkConstReflMat = mat;
      } else {
        this.deepZenithSilkConstMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'DeepZenithSilkConstellationRefls' : 'DeepZenithSilkConstellation';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeDeepZenithSilk84(true));
    this.scene.add(makeDeepZenithSilk84(false));
    baseGeo.dispose();
  }

  /**
   * Wave 85: 8 Outer Cardinal Mirror-Water Lantern Bell Buoys bobbing gently in a wide
   * symmetric ring (r = 62) with glowing golden lanterns and additive water reflections.
   */
  private buildOuterCardinalMirrorBellBuoys(): void {
    const root = new THREE.Group();
    root.name = 'OuterCardinalMirrorBellBuoys';

    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x0b0806,
      roughness: 0.84,
      metalness: 0.14
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x1a1008,
      roughness: 0.62,
      metalness: 0.28
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xffbe50
    });
    const reflGlowMat = new THREE.MeshBasicMaterial({
      color: 0xd98424,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const floatGeo = new THREE.CylinderGeometry(0.95, 1.15, 0.34, 8);
    const mastGeo = new THREE.CylinderGeometry(0.08, 0.11, 2.2, 6);
    const lanternGeo = new THREE.CylinderGeometry(0.24, 0.19, 0.54, 8);
    const capGeo = new THREE.ConeGeometry(0.42, 0.32, 8);

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const bx = Math.cos(ang) * 62.0;
      const bz = 5.0 + Math.sin(ang) * 62.0;

      const buoy = new THREE.Group();
      buoy.position.set(bx, 0.02, bz);

      const base = new THREE.Mesh(floatGeo, woodMat);
      base.position.y = 0.16;
      buoy.add(base);

      const mast = new THREE.Mesh(mastGeo, trimMat);
      mast.position.y = 1.32;
      buoy.add(mast);

      const lantern = new THREE.Mesh(lanternGeo, glowMat);
      lantern.position.y = 2.52;
      buoy.add(lantern);

      const cap = new THREE.Mesh(capGeo, woodMat);
      cap.position.y = 2.94;
      buoy.add(cap);

      const refl = new THREE.Mesh(lanternGeo, reflGlowMat);
      refl.position.y = -2.52;
      refl.scale.set(1.2, 1.75, 1.2);
      buoy.add(refl);

      root.add(buoy);
      this.outerMirrorBellBuoys.push({ group: buoy, phase: i * 0.85 });
    }

    this.scene.add(root);
  }

  /**
   * Wave 85: 36 Outer Ring Lotus Constellation Hoa Đăng + 36 Underwater Reflections
   * drifting gracefully along the outer mirror-water perimeter (r ∈ [58, 70]).
   */
  private buildOuterRingLotusConstellation(): void {
    const count = 36;
    const rng = mulberry32(85362026);
    const baseGeo = createHoaDangGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.12;
      const rad = 58.0 + rng() * 12.0;
      const x = Math.cos(ang) * rad;
      const z = 5.0 + Math.sin(ang) * rad;
      const scale = 0.88 + rng() * 0.44;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = 0.04;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.14 + rng() * 0.16;
      paramsArr[i * 4 + 2] = 0.32 + rng() * 0.34;
      paramsArr[i * 4 + 3] = 0.66 + rng() * 0.48;
    }

    const identity = new THREE.Matrix4();
    const makeOuterLotusConst85 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      if (isReflection) {
        this.outerRingLotusConstReflMat = mat;
      } else {
        this.outerRingLotusConstMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'OuterRingLotusConstellationRefls' : 'OuterRingLotusConstellation';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };

    this.scene.add(makeOuterLotusConst85(true));
    this.scene.add(makeOuterLotusConst85(false));
    baseGeo.dispose();
  }

  /**
   * Wave 85: 64 Mid-Horizon Amber Cascade Sky Lanterns + 64 Rippled Vertical Reflections
   * rising in a luminous 360° cascade (r ∈ [52, 92], y ∈ [18, 54]) over the mirror-black lake.
   */
  private buildMidHorizonAmberCascade(): void {
    const count = 64;
    const rng = mulberry32(85642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.1;
      const rad = 52.0 + rng() * 40.0;
      const x = Math.cos(ang) * rad;
      const z = 5.0 + Math.sin(ang) * rad;
      const y = 18.0 + rng() * 36.0;
      const scale = 0.88 + rng() * 0.66;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.39 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.45 + rng() * 0.48;
      paramsArr[i * 4 + 3] = 0.66 + rng() * 0.56;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeMidHorizonCascade85 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.midHorizonAmberCascadeReflMat = mat;
      } else {
        this.midHorizonAmberCascadeMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'MidHorizonAmberCascadeRefls' : 'MidHorizonAmberCascade';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeMidHorizonCascade85(true));
    this.scene.add(makeMidHorizonCascade85(false));
    baseGeo.dispose();
  }

  /**
   * Wave 86: 16 Concentric Golden Ripples encircling the 8 Outer Cardinal Mirror Bell Buoys
   * (r = 62), 2 expanding rings per buoy across the mirror-black lake.
   */
  private buildOuterBellBuoyConcentricRipples(): void {
    const buoyCount = 8;
    const ringsPerBuoy = 2;
    const count = buoyCount * ringsPerBuoy;
    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);

    let idx = 0;
    for (let b = 0; b < buoyCount; b++) {
      const ang = (b / buoyCount) * Math.PI * 2 + Math.PI / 8;
      const bx = Math.cos(ang) * 62.0;
      const bz = 5.0 + Math.sin(ang) * 62.0;
      for (let r = 0; r < ringsPerBuoy; r++) {
        basePosArr[idx * 4 + 0] = bx;
        basePosArr[idx * 4 + 1] = 0.015;
        basePosArr[idx * 4 + 2] = bz;
        basePosArr[idx * 4 + 3] = 2.6 + r * 1.3;

        paramsArr[idx * 4 + 0] = b * 0.9 + r * 2.5;
        paramsArr[idx * 4 + 1] = 0.22 + r * 0.04;
        paramsArr[idx * 4 + 2] = 0.08;
        paramsArr[idx * 4 + 3] = 0.72 - r * 0.16;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));

    this.outerBuoyRippleMat = createHoaDangRippleMaterial();
    const inst = new THREE.InstancedMesh(geo, this.outerBuoyRippleMat, count);
    inst.name = 'OuterBellBuoyConcentricRipples';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 3;
    this.scene.add(inst);
  }

  /**
   * Wave 86: 18 Undulating Far Horizon Mirror Shimmer Bands spanning the distant 360° perimeter
   * (r ∈ [78, 108]), echoing golden lantern reflections across the pitch-black water.
   */
  private buildFarHorizonMirrorShimmerBands(): void {
    const count = 18;
    const rng = mulberry32(86182026);
    const colSpecArr = new Float32Array(count * 4);
    const colWidthArr = new Float32Array(count * 2);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.12;
      const rad = 78.0 + rng() * 30.0;
      const x = Math.cos(ang) * rad;
      const z = 5.0 + Math.sin(ang) * rad;
      const len = 15.0 + rng() * 13.0;
      const phase = rng() * Math.PI * 2;

      colSpecArr[i * 4 + 0] = x;
      colSpecArr[i * 4 + 1] = z;
      colSpecArr[i * 4 + 2] = len;
      colSpecArr[i * 4 + 3] = phase;

      colWidthArr[i * 2 + 0] = 0.78 + rng() * 0.66;
      colWidthArr[i * 2 + 1] = 0.56 + rng() * 0.34;
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aColSpec', new THREE.InstancedBufferAttribute(colSpecArr, 4));
    geo.setAttribute('aColWidth', new THREE.InstancedBufferAttribute(colWidthArr, 2));

    this.farHorizonShimmerMat = createShimmerColumnMaterial();
    const inst = new THREE.InstancedMesh(geo, this.farHorizonShimmerMat, count);
    inst.name = 'FarHorizonMirrorShimmerBands';
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    this.scene.add(inst);
  }

  /**
   * Wave 86: 64 Upper Celestial Gold Arch Sky Lanterns + 64 Rippled Vertical Reflections
   * sweeping in two crossing high-altitude golden arches above the mirror-black lake.
   */
  private buildUpperCelestialGoldArchLanterns(): void {
    const count = 64;
    const rng = mulberry32(86642026);
    const baseGeo = createSkyLanternGeometry();

    const basePosArr = new Float32Array(count * 4);
    const paramsArr = new Float32Array(count * 4);
    const tintArr = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const archIdx = i % 2;
      const t = Math.floor(i / 2) / (count / 2 - 1);
      const span = -86.0 + t * 172.0;
      const archLift = Math.sin(t * Math.PI) * 38.0;
      const jitter = (rng() - 0.5) * 14.0;
      const x = archIdx === 0 ? span : jitter;
      const z = 5.0 + (archIdx === 0 ? jitter : span);
      const y = 42.0 + archLift + rng() * 14.0;
      const scale = 0.94 + rng() * 0.72;

      basePosArr[i * 4 + 0] = x;
      basePosArr[i * 4 + 1] = y;
      basePosArr[i * 4 + 2] = z;
      basePosArr[i * 4 + 3] = scale;

      paramsArr[i * 4 + 0] = rng() * Math.PI * 2;
      paramsArr[i * 4 + 1] = 0.42 + rng() * 0.36;
      paramsArr[i * 4 + 2] = 0.48 + rng() * 0.52;
      paramsArr[i * 4 + 3] = 0.68 + rng() * 0.58;

      tintArr[i] = 0.14 + rng() * 0.76;
    }

    const identity = new THREE.Matrix4();
    const makeUpperCelestialArch86 = (isReflection: boolean): THREE.InstancedMesh => {
      const g = baseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(basePosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(paramsArr, 4));
      g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tintArr, 1));
      const mat = createSkyLanternMaterial(isReflection);
      if (isReflection) {
        this.upperCelestialArchReflMat = mat;
      } else {
        this.upperCelestialArchMat = mat;
      }
      const inst = new THREE.InstancedMesh(g, mat, count);
      inst.name = isReflection ? 'UpperCelestialGoldArchLanternRefls' : 'UpperCelestialGoldArchLanterns';
      for (let i = 0; i < count; i++) inst.setMatrixAt(i, identity);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 3;
      return inst;
    };

    this.scene.add(makeUpperCelestialArch86(true));
    this.scene.add(makeUpperCelestialArch86(false));
    baseGeo.dispose();
  }

  /**
   * Wave 6 Upgrade: Connects isolated NW/NE/SW/SE Torii pads, mid-right archway/bridge,
   * and outer bays with grounded timber boardwalks, stepping stones, coastal rocky promontories,
   * reed/lotus islets, moored fisherman skiffs with bow lanterns, and bay hoa đăng drifts.
   */
  private buildShorelineConnectivityAndBays(): void {
    const mats = this.sharedMats!;
    const rng = mulberry32(6062026);

    const timberGeos: THREE.BufferGeometry[] = [];
    const deckGeos: THREE.BufferGeometry[] = [];
    const stoneGeos: THREE.BufferGeometry[] = [];
    const rockGeos: THREE.BufferGeometry[] = [];
    const brassGeos: THREE.BufferGeometry[] = [];
    const reedGeos: THREE.BufferGeometry[] = [];
    const padGeos: THREE.BufferGeometry[] = [];
    const lanternAnchors: Array<{ x: number; y: number; z: number; scale: number; tint: number }> = [];

    const pushTransformed = (
      target: THREE.BufferGeometry[],
      src: THREE.BufferGeometry,
      px: number,
      py: number,
      pz: number,
      ry = 0,
      rx = 0,
      rz = 0,
      sx = 1,
      sy = 1,
      sz = 1
    ): void => {
      const g = src.clone();
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
      m.compose(new THREE.Vector3(px, py, pz), q, new THREE.Vector3(sx, sy, sz));
      g.applyMatrix4(m);
      target.push(g);
    };

    // 1. Grounded Timber Boardwalks & Curved Stepping-Stone Causeways
    const plankUnit = new THREE.BoxGeometry(1.75, 0.12, 0.56);
    const stringerUnit = new THREE.BoxGeometry(0.18, 0.20, 1.0);
    const pilingUnit = new THREE.CylinderGeometry(0.09, 0.12, 1.9, 6);
    const collarUnit = new THREE.CylinderGeometry(0.20, 0.26, 0.36, 7);
    const postUnit = new THREE.CylinderGeometry(0.06, 0.075, 1.05, 6);
    const railUnit = new THREE.BoxGeometry(0.07, 0.06, 1.0);
    const stepStoneUnit = new THREE.CylinderGeometry(0.66, 0.78, 0.24, 7);
    const lanternPedUnit = new THREE.CylinderGeometry(0.14, 0.20, 0.85, 6);
    const lanternCapUnit = new THREE.ConeGeometry(0.28, 0.20, 6);

    const addBoardwalkSpan = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      archHeight = 0.0,
      curveBulge = 0.0,
      withLanterns = true
    ): void => {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < 1.0) return;
      const dirX = dx / len;
      const dirZ = dz / len;
      const perpX = -dirZ;
      const perpZ = dirX;
      const yaw = Math.atan2(dx, dz);

      const plankStep = 0.68;
      const steps = Math.max(4, Math.round(len / plankStep));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const arcOff = Math.sin(t * Math.PI) * curveBulge;
        const px = x0 + dx * t + perpX * arcOff;
        const pz = z0 + dz * t + perpZ * arcOff;
        const py = 0.42 + Math.sin(t * Math.PI) * archHeight;

        const nextT = Math.min(1, t + 1 / steps);
        const prevT = Math.max(0, t - 1 / steps);
        const tangentBulge = Math.cos(t * Math.PI) * Math.PI * curveBulge / len;
        const localYaw = yaw + Math.atan(tangentBulge);
        const dySlope = (Math.sin(nextT * Math.PI) - Math.sin(prevT * Math.PI)) * archHeight;
        const pitch = -Math.atan2(dySlope, (nextT - prevT) * len);

        pushTransformed(deckGeos, plankUnit, px, py, pz, localYaw, pitch, 0);

        if (i % 4 === 0 || i === steps) {
          for (const side of [-0.78, 0.78]) {
            const ox = px + Math.cos(localYaw) * side;
            const oz = pz - Math.sin(localYaw) * side;
            pushTransformed(timberGeos, pilingUnit, ox, py - 0.95, oz, localYaw);
            pushTransformed(stoneGeos, collarUnit, ox, 0.04, oz, localYaw);
            pushTransformed(timberGeos, postUnit, ox, py + 0.50, oz, localYaw);
          }
          if (withLanterns && i > 0 && i < steps && i % 8 === 0) {
            const side = (i / 8) % 2 === 0 ? -0.82 : 0.82;
            const lx = px + Math.cos(localYaw) * side;
            const lz = pz - Math.sin(localYaw) * side;
            lanternAnchors.push({ x: lx, y: py + 1.18, z: lz, scale: 0.42, tint: (i / 8) % 2 });
          }
        }
      }

      // Continuous side stringers & top handrails
      const segLen = Math.hypot(dx, dz) / 6;
      for (let s = 0; s < 6; s++) {
        const tA = s / 6;
        const tB = (s + 1) / 6;
        const tM = (tA + tB) * 0.5;
        const pAx = x0 + dx * tA + perpX * Math.sin(tA * Math.PI) * curveBulge;
        const pAz = z0 + dz * tA + perpZ * Math.sin(tA * Math.PI) * curveBulge;
        const pBx = x0 + dx * tB + perpX * Math.sin(tB * Math.PI) * curveBulge;
        const pBz = z0 + dz * tB + perpZ * Math.sin(tB * Math.PI) * curveBulge;
        const yA = 0.42 + Math.sin(tA * Math.PI) * archHeight;
        const yB = 0.42 + Math.sin(tB * Math.PI) * archHeight;
        const mx = (pAx + pBx) * 0.5;
        const mz = (pAz + pBz) * 0.5;
        const my = (yA + yB) * 0.5;
        const sYaw = Math.atan2(pBx - pAx, pBz - pAz);
        const sPitch = -Math.atan2(yB - yA, Math.hypot(pBx - pAx, pBz - pAz));
        const actualLen = Math.hypot(pBx - pAx, yB - yA, pBz - pAz);

        for (const side of [-0.78, 0.78]) {
          const ox = mx + Math.cos(sYaw) * side;
          const oz = mz - Math.sin(sYaw) * side;
          pushTransformed(timberGeos, stringerUnit, ox, my - 0.14, oz, sYaw, sPitch, 0, 1, 1, actualLen);
          pushTransformed(timberGeos, railUnit, ox, my + 0.92, oz, sYaw, sPitch, 0, 1, 1, actualLen);
        }
        void segLen;
      }
    };

    const addSteppingCauseway = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      curveBulge = 0.0
    ): void => {
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const perpX = -dz / len;
      const perpZ = dx / len;
      const count = Math.max(5, Math.round(len / 1.75));
      for (let i = 1; i < count; i++) {
        const t = i / count;
        const arc = Math.sin(t * Math.PI) * curveBulge;
        const sx = x0 + dx * t + perpX * arc;
        const sz = z0 + dz * t + perpZ * arc;
        pushTransformed(
          stoneGeos,
          stepStoneUnit,
          sx,
          -0.01,
          sz,
          i * 0.65,
          0,
          0,
          0.95 + (i % 3) * 0.12,
          1,
          0.88 + ((i + 1) % 2) * 0.16
        );
        if (i % 3 === 1) {
          const side = i % 6 === 1 ? -1.2 : 1.2;
          const lx = sx + perpX * side;
          const lz = sz + perpZ * side;
          pushTransformed(stoneGeos, lanternPedUnit, lx, 0.22, lz);
          pushTransformed(brassGeos, lanternCapUnit, lx, 0.98, lz);
          lanternAnchors.push({ x: lx, y: 0.76, z: lz, scale: 0.34, tint: i % 2 });
        }
      }
    };

    // Connect NW Torii (-56,-52) <-> Willow Islet (-48,-34) <-> Quiet Lotus Shrine (-46,-12) <-> Pavilion (-36,-18)
    addBoardwalkSpan(-38.5, -19.5, -45.5, -13.5, 0.35, 1.4);
    addBoardwalkSpan(-46.5, -14.5, -48.0, -32.0, 0.45, -1.8);
    addBoardwalkSpan(-49.0, -36.5, -55.0, -49.5, 0.40, 1.2);
    addSteppingCauseway(-58.0, -54.5, -78.0, -68.0, 2.5);

    // Connect NE Torii (+56,-52) <-> Willow Islet (+46,-38) <-> WaterArchwayGate (+28,-22) <-> BellShrine (+34,-6) <-> BambooArch (+20,-10) <-> LotusAltar (+14,-4)
    addBoardwalkSpan(15.5, -5.2, 19.2, -9.2, 0.25, 0.8);
    addBoardwalkSpan(21.4, -10.8, 26.8, -20.5, 0.55, -1.5);
    addBoardwalkSpan(21.5, -9.5, 32.2, -6.5, 0.35, 1.1);
    addBoardwalkSpan(29.8, -20.2, 33.6, -8.2, 0.45, 1.4);
    addBoardwalkSpan(30.2, -23.8, 44.5, -36.5, 0.55, -1.8);
    addBoardwalkSpan(47.2, -39.8, 54.8, -49.8, 0.40, 1.2);
    addSteppingCauseway(58.0, -54.5, 78.0, -68.0, -2.5);

    // Connect SW & SE bays: WorkshopRaft (-19,18) / TeaHouse (-19..+19) outward to SW/SE Torii & E/W Viewing Pavilions
    addBoardwalkSpan(-22.0, 18.0, -41.0, 29.0, 0.45, 2.2);
    addSteppingCauseway(-43.0, 31.5, -55.0, 61.5, -3.2);
    addSteppingCauseway(-22.5, 16.5, -69.0, 9.0, -3.5);

    addBoardwalkSpan(22.0, 18.0, 41.0, 29.0, 0.45, -2.2);
    addSteppingCauseway(43.0, 31.5, 55.0, 61.5, 3.2);
    addSteppingCauseway(22.5, 16.5, 69.0, 9.0, 3.5);

    // 2. 8 Rocky Coastal Promontories breaking the circular shoreline silhouette into organic coves
    const promontoryAngles = [0.28, 0.92, 2.22, 2.86, 3.48, 4.10, 5.32, 5.96];
    for (let pi = 0; pi < promontoryAngles.length; pi++) {
      const ang = promontoryAngles[pi];
      const baseR = 92.0 - (pi % 2) * 5.5;
      const px = Math.cos(ang) * baseR;
      const pz = Math.sin(ang) * baseR;
      const rockClusterCount = 7;
      for (let ri = 0; ri < rockClusterCount; ri++) {
        const subAng = ang + (rng() - 0.5) * 0.24;
        const subR = baseR - ri * 1.45 + (rng() - 0.5) * 3.0;
        const rx = Math.cos(subAng) * subR;
        const rz = Math.sin(subAng) * subR;
        const sx = 1.6 + rng() * 2.2;
        const sy = 0.75 + rng() * 1.35;
        const sz = 1.5 + rng() * 2.1;
        const rGeo = createSculptedRockGeometry(9100 + pi * 37 + ri, sx, sy, sz, 1);
        rGeo.translate(rx, sy * 0.16 - 0.15, rz);
        rockGeos.push(rGeo);
      }
    }

    // 3. 12 Bay Lotus & Reed Islets in SW, SE, NW, NE bays
    const bayIslets: Array<[number, number]> = [
      [-42, 30], [-60, 14], [-34, 44],
      [42, 30], [60, 14], [34, 44],
      [-66, -20], [66, -20], [-38, -60],
      [38, -60], [-72, -38], [72, -38]
    ];
    const stalkUnit = new THREE.CylinderGeometry(0.022, 0.04, 1.95, 4);
    const padUnit = new THREE.CircleGeometry(0.62, 8, 0.22, Math.PI * 1.86);
    padUnit.rotateX(-Math.PI / 2);

    for (let bi = 0; bi < bayIslets.length; bi++) {
      const [bx, bz] = bayIslets[bi];
      const mound = createSculptedRockGeometry(7200 + bi * 19, 2.6 + rng() * 1.1, 0.55 + rng() * 0.35, 2.4 + rng() * 1.1, 1);
      mound.translate(bx, 0.06, bz);
      rockGeos.push(mound);

      for (let si = 0; si < 10; si++) {
        const ang = (si / 10) * Math.PI * 2 + bi;
        const r = 1.1 + rng() * 1.7;
        const sx = bx + Math.cos(ang) * r;
        const sz = bz + Math.sin(ang) * r;
        const hScale = 0.72 + rng() * 0.45;
        pushTransformed(reedGeos, stalkUnit, sx, 0.7 * hScale, sz, 0, Math.sin(ang) * 0.14, Math.cos(ang) * 0.15, 1, hScale, 1);

        if (si % 2 === 0) {
          pushTransformed(
            padGeos,
            padUnit,
            bx + Math.cos(ang) * (r + 1.25),
            0.015,
            bz + Math.sin(ang) * (r + 1.25),
            ang + bi,
            0,
            0,
            0.8 + rng() * 0.4,
            1,
            0.8 + rng() * 0.4
          );
        }
      }
      if (bi % 2 === 0) {
        pushTransformed(stoneGeos, lanternPedUnit, bx, 0.48, bz);
        pushTransformed(brassGeos, lanternCapUnit, bx, 1.25, bz);
        lanternAnchors.push({ x: bx, y: 1.02, z: bz, scale: 0.36, tint: bi % 2 });
      }
    }

    // 4. 10 Moored Wooden Lantern Sampan Skiffs with Bow Lanterns
    const skiffSpots: Array<[number, number, number]> = [
      [-51.5, -47.0, 0.72],
      [51.5, -47.0, -0.72],
      [35.8, -1.5, 0.35],
      [25.2, -18.5, -0.45],
      [-39.5, -14.2, 0.92],
      [-39.0, 27.5, -0.58],
      [39.0, 27.5, 0.58],
      [-57.0, 16.5, 1.12],
      [57.0, 16.5, -1.12],
      [-51.0, 59.0, 0.64]
    ];
    const skiffHull = new THREE.CylinderGeometry(0.68, 0.38, 5.2, 8, 1, false, 0, Math.PI);
    skiffHull.rotateZ(Math.PI / 2);
    skiffHull.rotateX(Math.PI);
    const skiffCanopy = new THREE.CylinderGeometry(0.60, 0.60, 1.9, 8, 1, true, -Math.PI * 0.5, Math.PI);
    skiffCanopy.rotateZ(Math.PI / 2);
    const skiffProw = new THREE.ConeGeometry(0.20, 0.95, 6);
    const skiffPole = new THREE.CylinderGeometry(0.025, 0.03, 1.35, 5);

    for (let si = 0; si < skiffSpots.length; si++) {
      const [sx, sz, syaw] = skiffSpots[si];
      pushTransformed(timberGeos, skiffHull, sx, 0.24, sz, syaw);
      pushTransformed(deckGeos, skiffCanopy, sx - Math.cos(syaw) * 0.3, 0.42, sz + Math.sin(syaw) * 0.3, syaw);
      pushTransformed(timberGeos, skiffProw, sx + Math.cos(syaw) * 2.8, 0.52, sz - Math.sin(syaw) * 2.8, syaw, 0, -0.95);
      const bowX = sx + Math.cos(syaw) * 2.45;
      const bowZ = sz - Math.sin(syaw) * 2.45;
      pushTransformed(timberGeos, skiffPole, bowX, 0.92, bowZ, syaw, 0, -0.22);
      lanternAnchors.push({ x: bowX + Math.cos(syaw) * 0.18, y: 1.48, z: bowZ - Math.sin(syaw) * 0.18, scale: 0.44, tint: si % 2 });
    }

    // Build ShorelineConnectivityPiers group
    const connGroup = new THREE.Group();
    connGroup.name = 'ShorelineConnectivityPiers';
    if (deckGeos.length) connGroup.add(new THREE.Mesh(mergeNormalized(deckGeos), mats.wetPierWood));
    if (timberGeos.length) connGroup.add(new THREE.Mesh(mergeNormalized(timberGeos), mats.carvedTimber));
    if (stoneGeos.length) connGroup.add(new THREE.Mesh(mergeNormalized(stoneGeos), mats.stoneMasonry));
    if (rockGeos.length) connGroup.add(new THREE.Mesh(mergeNormalized(rockGeos), mats.mossyRock));
    if (brassGeos.length) connGroup.add(new THREE.Mesh(mergeNormalized(brassGeos), mats.burnishedBrass));
    if (reedGeos.length) {
      const reedMat = new THREE.MeshStandardMaterial({ color: '#0c1610', roughness: 0.94 });
      connGroup.add(new THREE.Mesh(mergeNormalized(reedGeos), reedMat));
    }
    if (padGeos.length) {
      const lilyMat = new THREE.MeshStandardMaterial({ color: '#0e2217', roughness: 0.88, side: THREE.DoubleSide });
      connGroup.add(new THREE.Mesh(mergeNormalized(padGeos), lilyMat));
    }
    this.scene.add(connGroup);

    // Disposables cleanup for temp unit geometries
    plankUnit.dispose();
    stringerUnit.dispose();
    pilingUnit.dispose();
    collarUnit.dispose();
    postUnit.dispose();
    railUnit.dispose();
    stepStoneUnit.dispose();
    lanternPedUnit.dispose();
    lanternCapUnit.dispose();
    stalkUnit.dispose();
    padUnit.dispose();
    skiffHull.dispose();
    skiffCanopy.dispose();
    skiffProw.dispose();
    skiffPole.dispose();

    // 5. Instanced Boardwalk & Skiff Bow Lanterns + Reflections (2 draw calls total!)
    if (lanternAnchors.length > 0) {
      const lCount = lanternAnchors.length;
      const baseGeo = createRibbedLanternShellGeometry(0.32, 0.68, 8, 5, 'garlic');
      const aAnchorArr = new Float32Array(lCount * 4);
      const aSizeTintArr = new Float32Array(lCount * 2);
      for (let i = 0; i < lCount; i++) {
        const a = lanternAnchors[i];
        aAnchorArr[i * 4 + 0] = a.x;
        aAnchorArr[i * 4 + 1] = a.y;
        aAnchorArr[i * 4 + 2] = a.z;
        aAnchorArr[i * 4 + 3] = rng() * Math.PI * 2;
        aSizeTintArr[i * 2 + 0] = a.scale;
        aSizeTintArr[i * 2 + 1] = a.tint;
      }
      const identity = new THREE.Matrix4();
      const makeConnLanterns = (isReflection: boolean): THREE.InstancedMesh => {
        const g = baseGeo.clone();
        g.setAttribute('aAnchor', new THREE.InstancedBufferAttribute(aAnchorArr, 4));
        g.setAttribute('aSizeTint', new THREE.InstancedBufferAttribute(aSizeTintArr, 2));
        const mat = createHangingLanternMaterial(isReflection);
        this.sharedShaderMats.push(mat);
        const inst = new THREE.InstancedMesh(g, mat, lCount);
        inst.name = isReflection ? 'ShorelineBoardwalkLanternRefls' : 'ShorelineBoardwalkLanterns';
        for (let i = 0; i < lCount; i++) inst.setMatrixAt(i, identity);
        inst.instanceMatrix.needsUpdate = true;
        inst.frustumCulled = false;
        inst.renderOrder = isReflection ? 1 : 3;
        return inst;
      };
      this.scene.add(makeConnLanterns(true));
      this.scene.add(makeConnLanterns(false));
      baseGeo.dispose();
    }

    // 6. 120 Outer-Bay Floating Lotus Hoa Đăng Drifts + 120 Underwater Reflections (SW/SE/NW/NE bays)
    const bayCount = 120;
    const lotusBaseGeo = createHoaDangGeometry();
    const bPosArr = new Float32Array(bayCount * 4);
    const bParamsArr = new Float32Array(bayCount * 4);
    const bayCenters: Array<[number, number]> = [
      [-48, 32], [-64, 14], [-36, 52],
      [48, 32], [64, 14], [36, 52],
      [-60, -34], [60, -34], [-42, -62],
      [42, -62], [-72, -12], [72, -12]
    ];
    for (let i = 0; i < bayCount; i++) {
      const [cx, cz] = bayCenters[i % bayCenters.length];
      const ang = rng() * Math.PI * 2;
      const rad = 2.5 + rng() * 14.5;
      bPosArr[i * 4 + 0] = cx + Math.cos(ang) * rad;
      bPosArr[i * 4 + 1] = 0.25 + rng() * 0.85;
      bPosArr[i * 4 + 2] = cz + Math.sin(ang) * rad;
      bPosArr[i * 4 + 3] = 0.05 + rng() * 0.08;

      bParamsArr[i * 4 + 0] = rng() * Math.PI * 2;
      bParamsArr[i * 4 + 1] = 0.65 + rng() * 0.42;
      bParamsArr[i * 4 + 2] = rng();
      bParamsArr[i * 4 + 3] = rng() * Math.PI * 2;
    }
    const idMat = new THREE.Matrix4();
    const makeBayHoaDang = (isReflection: boolean): THREE.InstancedMesh => {
      const g = lotusBaseGeo.clone();
      g.setAttribute('aBasePos', new THREE.InstancedBufferAttribute(bPosArr, 4));
      g.setAttribute('aParams', new THREE.InstancedBufferAttribute(bParamsArr, 4));
      const mat = createHoaDangMaterial(isReflection);
      this.sharedShaderMats.push(mat);
      const inst = new THREE.InstancedMesh(g, mat, bayCount);
      inst.name = isReflection ? 'BayLotusHoaDangRefls' : 'BayLotusHoaDang';
      for (let i = 0; i < bayCount; i++) inst.setMatrixAt(i, idMat);
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      inst.renderOrder = isReflection ? 1 : 4;
      return inst;
    };
    this.scene.add(makeBayHoaDang(true));
    this.scene.add(makeBayHoaDang(false));
    lotusBaseGeo.dispose();
  }

  /**
   * Globally batches repetitive static meshes sharing identical materials across ALL static
   * top-level Groups into a single `StaticBatchedWorld` group (slashing 1,300+ static draw calls
   * down to ~20), and converts repeated static silk lantern meshes into per-material InstancedMeshes
   * (preserving vLocalPos for ribs/glow). Preserves every named Group and animated root.
   */
  private batchStaticGroupsForDrawCallHygiene(): void {
    const animatedRoots = new Set<THREE.Object3D>();
    const addAnim = (obj: THREE.Object3D | null | undefined) => {
      if (obj) animatedRoots.add(obj);
    };
    addAnim(this.dragonBarge);
    addAnim(this.lotusAltar);
    addAnim(this.mooredRaft);
    addAnim(this.workshopRaft);
    addAnim(this.teaHouseRaft);
    addAnim(this.eastPavilionRaft);
    addAnim(this.westPavilionRaft);
    addAnim(this.crescentRefl);
    for (const b of this.boatGroups) addAnim(b.group);
    for (const b of this.bellBuoys) addAnim(b.group);
    for (const u of this.umbrellaRafts) addAnim(u.group);
    for (const l of this.lotusClusters) addAnim(l.group);
    for (const t of this.quietTeaRafts) addAnim(t.group);
    for (const p of this.phoenixBoats) addAnim(p.group);
    for (const c of this.ceremonialBargePair) addAnim(c.group);
    for (const s of this.southCeremonialBargePair) addAnim(s.group);
    for (const e of this.ewCeremonialBargePair) addAnim(e.group);
    for (const g of this.grandLagoonBuoys) addAnim(g.group);
    for (const o of this.outerMirrorBellBuoys) addAnim(o.group);

    const eligibleShaderMats = new Set<THREE.Material>();
    const instancedLocalShaderMats = new Set<THREE.Material>();
    if (this.sharedMats) {
      eligibleShaderMats.add(this.sharedMats.halo);
      eligibleShaderMats.add(this.sharedMats.waterReflColumn);
      eligibleShaderMats.add(this.sharedMats.recessedWindow);
      eligibleShaderMats.add(this.sharedMats.sanctuaryWindow);
      instancedLocalShaderMats.add(this.sharedMats.silkAmber);
      instancedLocalShaderMats.add(this.sharedMats.silkCrimson);
      instancedLocalShaderMats.add(this.sharedMats.silkIvory);
      instancedLocalShaderMats.add(this.sharedMats.silkGold);
    }

    // Track geometries still used by InstancedMeshes or unmerged meshes so we never dispose a shared geo
    const protectedGeos = new Set<THREE.BufferGeometry>();
    this.scene.traverse((obj) => {
      if ((obj as THREE.InstancedMesh).isInstancedMesh) {
        protectedGeos.add((obj as THREE.InstancedMesh).geometry);
      }
    });

    const disposeCandidates = new Set<THREE.BufferGeometry>();

    type GlobalBucket = {
      mat: THREE.Material;
      renderOrder: number;
      items: Array<{ mesh: THREE.Mesh; worldMatrix: THREE.Matrix4; negDet: boolean }>;
    };
    type LocalInstBucket = {
      geo: THREE.BufferGeometry;
      mat: THREE.Material;
      renderOrder: number;
      items: Array<{ mesh: THREE.Mesh; worldMatrix: THREE.Matrix4 }>;
    };
    const globalBuckets = new Map<string, GlobalBucket>();
    const localInstBuckets = new Map<string, LocalInstBucket>();
    const matIds = new Map<THREE.Material, number>();
    const geoIds = new Map<THREE.BufferGeometry, number>();
    let nextMatId = 1;
    let nextGeoId = 1;

    const getMatId = (mat: THREE.Material): number => {
      let id = matIds.get(mat);
      if (!id) {
        id = nextMatId++;
        matIds.set(mat, id);
      }
      return id;
    };
    const getGeoId = (geo: THREE.BufferGeometry): number => {
      let id = geoIds.get(geo);
      if (!id) {
        id = nextGeoId++;
        geoIds.set(geo, id);
      }
      return id;
    };

    for (const topChild of [...this.scene.children]) {
      if (!(topChild instanceof THREE.Group) || animatedRoots.has(topChild)) continue;
      topChild.updateMatrixWorld(true);

      const visit = (node: THREE.Object3D): void => {
        if (animatedRoots.has(node)) return;
        if ((node as THREE.Mesh).isMesh && !(node as THREE.InstancedMesh).isInstancedMesh) {
          const mesh = node as THREE.Mesh;
          if (!mesh.name && !Array.isArray(mesh.material) && mesh.material && mesh.geometry?.attributes?.position) {
            const mat = mesh.material;
            const wm = mesh.matrixWorld.clone();
            const det = wm.determinant();
            if (Math.abs(det) > 0.0001) {
              if (instancedLocalShaderMats.has(mat) && det > 0) {
                const key = `${getGeoId(mesh.geometry)}:${getMatId(mat)}:${mesh.renderOrder}`;
                let b = localInstBuckets.get(key);
                if (!b) {
                  b = { geo: mesh.geometry, mat, renderOrder: mesh.renderOrder, items: [] };
                  localInstBuckets.set(key, b);
                }
                b.items.push({ mesh, worldMatrix: wm });
                return;
              }
              const isStd =
                (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial ||
                (mat as THREE.MeshBasicMaterial).isMeshBasicMaterial ||
                (mat as THREE.MeshLambertMaterial).isMeshLambertMaterial ||
                (mat as THREE.MeshPhongMaterial).isMeshPhongMaterial;
              const isEligibleShader = eligibleShaderMats.has(mat);
              if (isStd || isEligibleShader) {
                const key = `${getMatId(mat)}:${mesh.renderOrder}`;
                let bucket = globalBuckets.get(key);
                if (!bucket) {
                  bucket = { mat, renderOrder: mesh.renderOrder, items: [] };
                  globalBuckets.set(key, bucket);
                }
                bucket.items.push({ mesh, worldMatrix: wm, negDet: det < 0 });
                return;
              }
            }
          }
          if (mesh.geometry) protectedGeos.add(mesh.geometry);
        }
        for (const ch of [...node.children]) {
          visit(ch);
        }
      };

      for (const ch of [...topChild.children]) {
        visit(ch);
      }
    }

    const batchedRoot = new THREE.Group();
    batchedRoot.name = 'StaticBatchedWorld';

    for (const bucket of globalBuckets.values()) {
      if (bucket.items.length < 2) {
        for (const it of bucket.items) {
          if (it.mesh.geometry) protectedGeos.add(it.mesh.geometry);
        }
        continue;
      }
      const geos: THREE.BufferGeometry[] = [];
      for (const it of bucket.items) {
        const g = it.mesh.geometry.clone();
        g.applyMatrix4(it.worldMatrix);
        if (it.negDet) {
          // Flip triangle winding for mirrored reflection geometry so normals & front-faces stay valid
          const idx = g.getIndex();
          if (idx) {
            const arr = idx.array;
            for (let i = 0; i < arr.length; i += 3) {
              const tmp = arr[i + 1];
              (arr as Uint16Array | Uint32Array)[i + 1] = arr[i + 2];
              (arr as Uint16Array | Uint32Array)[i + 2] = tmp;
            }
            idx.needsUpdate = true;
          } else {
            const pos = g.getAttribute('position');
            if (pos) {
              for (let i = 0; i < pos.count; i += 3) {
                const x1 = pos.getX(i + 1), y1 = pos.getY(i + 1), z1 = pos.getZ(i + 1);
                pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
                pos.setXYZ(i + 2, x1, y1, z1);
              }
              pos.needsUpdate = true;
            }
          }
        }
        geos.push(g);
        if (it.mesh.parent) it.mesh.parent.remove(it.mesh);
        disposeCandidates.add(it.mesh.geometry);
      }
      const mergedGeo = mergeNormalized(geos);
      const mergedMesh = new THREE.Mesh(mergedGeo, bucket.mat);
      mergedMesh.renderOrder = bucket.renderOrder;
      mergedMesh.frustumCulled = true;
      batchedRoot.add(mergedMesh);
      protectedGeos.add(mergedGeo);
    }

    for (const b of localInstBuckets.values()) {
      if (b.items.length < 2) {
        protectedGeos.add(b.geo);
        continue;
      }
      const inst = new THREE.InstancedMesh(b.geo, b.mat, b.items.length);
      inst.renderOrder = b.renderOrder;
      for (let i = 0; i < b.items.length; i++) {
        inst.setMatrixAt(i, b.items[i].worldMatrix);
        const p = b.items[i].mesh.parent;
        if (p) p.remove(b.items[i].mesh);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      batchedRoot.add(inst);
      protectedGeos.add(b.geo);
    }

    if (batchedRoot.children.length > 0) {
      this.scene.add(batchedRoot);
    }

    // Also batch static child meshes INSIDE each animated group (boats, rafts, buoys, barges)
    // so each animated vessel renders in ~2-4 draw calls instead of 20-40!
    const animSubParts = new Set<THREE.Object3D>();
    for (const b of this.boatGroups) {
      if (b.oar) animSubParts.add(b.oar);
    }
    const invAnimWorld = new THREE.Matrix4();
    const animRelMat = new THREE.Matrix4();
    for (const animRoot of animatedRoots) {
      if (!animRoot.parent) continue;
      animRoot.updateMatrixWorld(true);
      invAnimWorld.copy(animRoot.matrixWorld).invert();

      const animBuckets = new Map<string, GlobalBucket>();
      const visitAnim = (node: THREE.Object3D): void => {
        if (animSubParts.has(node)) return;
        if ((node as THREE.Mesh).isMesh && !(node as THREE.InstancedMesh).isInstancedMesh) {
          const mesh = node as THREE.Mesh;
          if (!mesh.name && !Array.isArray(mesh.material) && mesh.material && mesh.geometry?.attributes?.position) {
            const mat = mesh.material;
            const isMergeable =
              (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial ||
              (mat as THREE.MeshBasicMaterial).isMeshBasicMaterial ||
              (mat as THREE.MeshLambertMaterial).isMeshLambertMaterial ||
              (mat as THREE.MeshPhongMaterial).isMeshPhongMaterial ||
              eligibleShaderMats.has(mat);
            if (isMergeable) {
              const rm = animRelMat.clone().multiplyMatrices(invAnimWorld, mesh.matrixWorld);
              const det = rm.determinant();
              if (Math.abs(det) > 0.0001) {
                const key = `${getMatId(mat)}:${mesh.renderOrder}`;
                let bucket = animBuckets.get(key);
                if (!bucket) {
                  bucket = { mat, renderOrder: mesh.renderOrder, items: [] };
                  animBuckets.set(key, bucket);
                }
                bucket.items.push({ mesh, worldMatrix: rm, negDet: det < 0 });
                return;
              }
            }
          }
          if (mesh.geometry) protectedGeos.add(mesh.geometry);
        }
        for (const ch of [...node.children]) {
          // Skip animated sub-parts (e.g. rowing oars stored in boatGroups)
          if (ch.name) continue;
          visitAnim(ch);
        }
      };

      for (const ch of [...animRoot.children]) {
        if (ch.name) continue;
        visitAnim(ch);
      }

      for (const bucket of animBuckets.values()) {
        if (bucket.items.length < 2) {
          for (const it of bucket.items) {
            if (it.mesh.geometry) protectedGeos.add(it.mesh.geometry);
          }
          continue;
        }
        const geos: THREE.BufferGeometry[] = [];
        for (const it of bucket.items) {
          const g = it.mesh.geometry.clone();
          g.applyMatrix4(it.worldMatrix);
          if (it.negDet) {
            const idx = g.getIndex();
            if (idx) {
              const arr = idx.array;
              for (let i = 0; i < arr.length; i += 3) {
                const tmp = arr[i + 1];
                (arr as Uint16Array | Uint32Array)[i + 1] = arr[i + 2];
                (arr as Uint16Array | Uint32Array)[i + 2] = tmp;
              }
              idx.needsUpdate = true;
            } else {
              const pos = g.getAttribute('position');
              if (pos) {
                for (let i = 0; i < pos.count; i += 3) {
                  const x1 = pos.getX(i + 1), y1 = pos.getY(i + 1), z1 = pos.getZ(i + 1);
                  pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
                  pos.setXYZ(i + 2, x1, y1, z1);
                }
                pos.needsUpdate = true;
              }
            }
          }
          geos.push(g);
          const p = it.mesh.parent;
          if (p) p.remove(it.mesh);
          disposeCandidates.add(it.mesh.geometry);
        }
        const mergedGeo = mergeNormalized(geos);
        const mergedMesh = new THREE.Mesh(mergedGeo, bucket.mat);
        mergedMesh.renderOrder = bucket.renderOrder;
        animRoot.add(mergedMesh);
        protectedGeos.add(mergedGeo);
      }
    }

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && (obj as THREE.Mesh).geometry) {
        protectedGeos.add((obj as THREE.Mesh).geometry);
      }
    });
    for (const g of disposeCandidates) {
      if (!protectedGeos.has(g)) {
        g.dispose();
      }
    }
  }

  /**
   * Consolidates duplicate shader-driven InstancedMeshes across wave layers into a single
   * primary InstancedMesh per shader+geometry signature. Slashes ~288 instanced draw calls
   * and ~119 WebGL shader programs down to ~25 while keeping absorbed named stubs hidden
   * (`visible = false`, 0 draw calls) so scene graph queries remain 100% compatible.
   */
  private consolidateInstancedMeshes(): void {
    const groups = new Map<string, THREE.InstancedMesh[]>();
    const allInst: THREE.InstancedMesh[] = [];

    this.scene.traverse((obj) => {
      if ((obj as THREE.InstancedMesh).isInstancedMesh && obj.visible) {
        allInst.push(obj as THREE.InstancedMesh);
      }
    });

    for (const inst of allInst) {
      if (Array.isArray(inst.material)) continue;
      const mat = inst.material as THREE.ShaderMaterial;
      if (!mat?.isShaderMaterial) continue;
      // Only merge top-level shader-positioned InstancedMeshes (identity world matrix)
      if (inst.parent !== this.scene) continue;
      const posAttr = inst.geometry?.attributes?.position;
      if (!posAttr) continue;

      const instAttrNames = Object.keys(inst.geometry.attributes)
        .filter((k) => (inst.geometry.attributes[k] as THREE.InstancedBufferAttribute).isInstancedBufferAttribute)
        .sort();
      if (instAttrNames.length === 0) continue;

      const attrSig = instAttrNames
        .map((k) => `${k}:${inst.geometry.attributes[k].itemSize}`)
        .join(',');
      const idxCount = inst.geometry.index ? inst.geometry.index.count : 0;
      const key = [
        mat.vertexShader,
        mat.fragmentShader,
        mat.blending,
        mat.transparent ? 1 : 0,
        mat.depthWrite ? 1 : 0,
        mat.side,
        inst.renderOrder,
        posAttr.count,
        idxCount,
        attrSig
      ].join('|');

      let list = groups.get(key);
      if (!list) {
        list = [];
        groups.set(key, list);
      }
      list.push(inst);
    }

    const dummyGeo = new THREE.BufferGeometry();
    const idMat = new THREE.Matrix4();
    const disposedMats = new Set<THREE.ShaderMaterial>();

    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const primary = list[0];
      const primaryMat = primary.material as THREE.ShaderMaterial;
      const totalCount = list.reduce((acc, m) => acc + m.count, 0);

      // Build merged geometry cloning base attributes from primary
      const mergedGeo = new THREE.BufferGeometry();
      if (primary.geometry.index) {
        mergedGeo.setIndex(primary.geometry.index.clone());
      }
      for (const [k, attr] of Object.entries(primary.geometry.attributes)) {
        if (!(attr as THREE.InstancedBufferAttribute).isInstancedBufferAttribute) {
          mergedGeo.setAttribute(k, attr.clone());
        }
      }

      // Concatenate each InstancedBufferAttribute across all meshes in the bucket
      const instAttrNames = Object.keys(primary.geometry.attributes).filter(
        (k) => (primary.geometry.attributes[k] as THREE.InstancedBufferAttribute).isInstancedBufferAttribute
      );
      for (const k of instAttrNames) {
        const itemSize = primary.geometry.attributes[k].itemSize;
        const mergedArr = new Float32Array(totalCount * itemSize);
        let offset = 0;
        for (const m of list) {
          const src = m.geometry.attributes[k] as THREE.InstancedBufferAttribute;
          const len = m.count * itemSize;
          mergedArr.set((src.array as Float32Array).subarray(0, len), offset);
          offset += len;
        }
        mergedGeo.setAttribute(k, new THREE.InstancedBufferAttribute(mergedArr, itemSize));
      }

      // Create a single consolidated InstancedMesh to render all merged instances in 1 draw call
      const mergedInst = new THREE.InstancedMesh(mergedGeo, primaryMat, totalCount);
      mergedInst.name = `ConsolidatedInstanced_${primary.name || 'Layer'}`;
      mergedInst.renderOrder = primary.renderOrder;
      mergedInst.frustumCulled = primary.frustumCulled;
      for (let i = 0; i < totalCount; i++) {
        mergedInst.setMatrixAt(i, idMat);
      }
      mergedInst.instanceMatrix.needsUpdate = true;
      this.scene.add(mergedInst);

      // Hide all absorbed InstancedMeshes (0 draw calls, 0 GPU memory) while preserving their names & exact counts
      for (let i = 0; i < list.length; i++) {
        const sub = list[i];
        const subMat = sub.material as THREE.ShaderMaterial;
        const subGeo = sub.geometry;
        sub.visible = false;
        sub.material = primaryMat;
        sub.geometry = dummyGeo;
        subGeo.dispose();
        if (subMat !== primaryMat && !disposedMats.has(subMat)) {
          subMat.dispose();
          disposedMats.add(subMat);
        }
      }
    }

    if (disposedMats.size > 0) {
      this.sharedShaderMats = this.sharedShaderMats.filter((m) => !disposedMats.has(m));
    }
  }

  public update(deltaTime: number, elapsedTime: number): void {
    if (!this.isInitialized) return;
    this.lastDeltaTime = deltaTime;
    this.lastElapsedTime = elapsedTime;

    if (this.skyMaterial) this.skyMaterial.uniforms.uTime.value = elapsedTime;
    if (this.waterMaterial) this.waterMaterial.uniforms.uTime.value = elapsedTime;
    for (const sm of this.sharedShaderMats) {
      if (sm.uniforms.uTime) sm.uniforms.uTime.value = elapsedTime;
    }
    if (this.skyLanternMaterial) this.skyLanternMaterial.uniforms.uTime.value = elapsedTime;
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

  public setAudioEnergy(bass: number, mid: number, _treble: number): void {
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

  public updateConfig(newConfig: Partial<SpaceConfig>): void {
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

  public getPointsOfInterest(): IPointOfInterest[] {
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

  public dispose(): void {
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
}
