import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { ISpace, IPointOfInterest, ISpawnPoint, IWanderBounds } from '../ISpace';
import { SpaceConfig } from '../../../shared/types/space';
import { ThreeResourceDisposer } from '../ThreeResourceDisposer';
import { CinematicPipeline } from '../postprocessing/CinematicPipeline';
import { createGrassSwayMaterial } from '../shaders/grassSwayShader';
import {
  PbrTextureSet,
  createStoneMasonryPbrTextures,
  createTerracottaRoofPbrTextures,
  createOakBarkPbrTextures,
  createTimberBeamPbrTextures,
  createPlasterWallPbrTextures,
  createGraniteCliffPbrTextures,
  createBotanicalLeafAtlasTexture,
  applyWorldSpaceWeathering,
  disposePbrTextureSet
} from '../textures/pbrTextures';
import {
  createChamRubbedBrickPbrTextures,
  createMarseilleBrickPbrTextures,
  createImperialBrickPbrTextures,
  createLateriteHoneycombPbrTextures,
  createAgedVietnamesePlasterPbrTextures,
  createBatTrangFloorPbrTextures,
  createThatchFiberPbrTextures,
  createBambooWeavePbrTextures,
  createBronzeVerdigrisPbrTextures
} from '../textures/vietnamBrickPbrTextures';
import {
  createHueImperialMaterialPack,
  isHeadlessRenderer,
  HueImperialMaterialPack
} from '../textures/hueImperialPbrTextures';
import {
  VIETNAM_WATER_LEVEL,
  getVietnamHeritageHeight,
  getVietnamHeritageNormal,
  getGoldenBridgeCurveAtX,
  createDongSonBronzeTextures,
  createGoldenBridgeMetalPbrTextures,
  createBatWingSailTexture,
  createVietnamSkyMaterial,
  createVietnamTerrainMaterial,
  createVietnamBayWaterMaterial,
  createEgretMaterial,
  createVietnamGoldenMotesMaterial,
  createRefinedIncenseWispMaterial
} from '../shaders/vietnamHeritageShader';
import {
  buildOnePillarPagodaComplex,
  buildHoanKiemComplex
} from './hanoiIconsBuilder';
import {
  buildGoldenBridgeComplex,
  buildHaLongBayComplex
} from './cauVangHaLongBuilder';
import { buildHanoiCapitalTrioLandmarks } from './hanoiCapitalTrioBuilder';
import { buildBaiDinhYenTuLandmarks } from './baiDinhYenTuBuilder';
import { buildThienMuThanhNhaHoLandmarks } from './thienMuThanhNhaHoBuilder';
import { buildBienDaoSaigonTayNinhLandmarks } from './bienDaoSaigonTayNinhBuilder';

import {
  VietnamBuilderContext,
  VietnamSharedMaterials,
  VietnamSharedShaders,
  VietnamCachedTextures,
  JunkBoatMotion,
  ExclusionCircle,
  IncenseSmokeHandle,
  clamp01,
  mulberry32,
  noise2D,
  mergeNormalized,
  applyWorldBoxUV,
  createArchedWallGeometry,
  createPointedArchedWallGeometry,
  createSculptedRockGeometry,
  createGableRoofGeometry,
  createVietnameseCurvedRoofGeometry,
  createHaLongKarstGeometry,
  createJadeTileMaterial,
  createWhiteMarbleMaterial,
  createOchreSandMaterial,
  createRibbedLanternShellGeometry,
  createLanternCoreGeometry,
  createLanternCapGeometry,
  createWarmLightPoolMaterial,
  createWavingSilkFlagMaterial,
  createIncenseSmokeSystem,
  createLotusFinialParts,
  createBronzeIncenseTripodParts,
  createForegroundLotusFlowerParts,
  createVietnamSharedShaders
} from './vietnamGeometryHelpers';
import {
  SignageAtlas,
  createSignagePlaqueMesh,
  createPiercedBalustradeParts,
  createRoofFinialSetParts,
  createCarvedTurtleSteleParts,
  createSculptedDeityParts,
  createOrthogonalOnePillarTrussParts,
  createBronzeBellParts,
  createBronzeCraneOnTortoiseParts,
  createGuardianBeastParts,
  createSmoothTaperedTubeGeometry,
  createMotifBandParts,
  createShouCharacterParts,
  createLotusPetalRingParts,
  createPhoenixFinialParts,
  createCuaVongParts,
  createSunWindowParts,
  createBasReliefPanelParts,
  createAncientStoneLanternParts,
  tagMotifIds
} from './vietnamMotifHelpers';
import {
  createWeatherParticlesSystem,
  WeatherParticlesHandle,
  WeatherMode
} from '../shaders/livingNatureSystem';
import { buildVietnamNorthLandmarks } from './vietnamNorthBuilder';
import { buildVanMieuQuocTuGiamComplex } from './vanMieuQuocTuGiamBuilder';
import { buildVietnamCentralLandmarks } from './vietnamCentralBuilder';
import { buildVietnamSouthLandmarks } from './vietnamSouthBuilder';
import {
  buildVietnamReferenceShowUpgrades,
  VietnamReferenceShowController
} from './vietnamReferenceShowBuilder';
import {
  buildVietnamWorldCraftUpgrades,
  VietnamWorldCraftResult
} from './vietnamWorldCraftUpgrade';
import { LivingBoidsHandle } from '../shaders/livingNatureSystem';
import { VIETNAM_LANDMARK_REGISTRY } from '../vietnam/core/LandmarkRegistry';
import { MaterialLibrary } from '../framework/MaterialLibrary';
import { ResourceScope } from '../framework/ResourceScope';
import { ZoneStreamer } from '../framework/ZoneStreamer';
import { SpatialHashGrid2D } from '../framework/SpatialHashGrid';
import { PartsBuilder } from '../framework/PartsBuilder';
import { WorldRuntime } from '../framework/WorldRuntime';
import {
  buildChunkedTerrainGroup,
  buildWarpedWaterMesh
} from '../framework/TerrainChunkBuilder';
import type {
  VietnamPerfMetrics,
  VietnamQualityTier,
  VietnamRegionKey,
  VietnamStreamingMode,
  ZoneBuildContext,
  ZoneDescriptor,
  ZoneHandle
} from '../vietnam/core/types';
import {
  VIETNAM_LANDMARK_SPECS,
  VIETNAM_PLAZA_EXCLUSION_HALOS,
  VIETNAM_WANDER_WAYPOINTS
} from '../vietnam/data/landmarks';

export {
  VIETNAM_WATER_LEVEL,
  getVietnamHeritageHeight,
  getVietnamHeritageNormal,
  getGoldenBridgeCurveAtX
};
export type { VietnamPerfMetrics, VietnamQualityTier, VietnamStreamingMode };

export interface VietnamHeritageSceneOptions {
  streamingMode?: VietnamStreamingMode;
  qualityTier?: VietnamQualityTier;
}

interface EgretOrbit {
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  altitude: number;
  angularSpeed: number;
  phase: number;
  scale: number;
}

/**
 * VietnamHeritageScene ("Việt Nam Kỳ Vĩ — Danh Thắng Di Sản")
 *
 * True 1:1 human-scale golden-hour 3-region Vietnamese heritage panorama (4800m × 4800m, wanderRadius: 1450m):
 * - Khuê Văn Các (Văn Miếu — Hà Nội) with 4 open corner pillars, 8 curved roofs, 4 sunburst windows & Trống Đồng plaza
 * - Chùa Một Cột (One Pillar Pagoda) & formal 34m × 34m Hồ Linh Chiểu Lotus Pond
 * - Tháp Rùa (Hoàn Kiếm Turtle Tower) on Gò Rùa mossy rock islet
 * - Cầu Vàng (Golden Bridge — Bà Nà Hills, 150m span) cradled by TWO 26m sculpted stone Giant Hands
 * - Vịnh Hạ Long (42 towering 48–85m limestone karsts + Hòn Trống Mái + 3 sailing 22m *cánh dơi* junk boats)
 * - Ruộng Bậc Thang Mù Cang Chải (sweeping emerald/golden terraced rice slopes)
 * - Living Bamboo Groves, Flame/Banyan Trees, Swaying Grass, Golden Motes & White Egrets
 * - 14 Outer Grand Cultural Sanctuaries reconstructing all 15 Vietnam Reference Cultural Zones at 1:1 macro scale
 */
const _vnAtmosSunDir = new THREE.Vector3();
const _vnZenithDay = new THREE.Color('#0f45a8');
const _vnZenithDusk = new THREE.Color('#0d3278');
const _vnZenithNight = new THREE.Color('#09132e');
const _vnHorizDay = new THREE.Color('#8ac4f6');
const _vnHorizDusk = new THREE.Color('#f5b56c');
const _vnHorizNight = new THREE.Color('#1e2742');
const _vnFogDuskTint = new THREE.Color('#d9ae89');
const _vnSunDay = new THREE.Color('#fff5e0');
const _vnSunDusk = new THREE.Color('#ffb156');
const _vnSunNight = new THREE.Color('#7fa3e8');
const _vnTmpTopCol = new THREE.Color();
const _vnTmpHorizCol = new THREE.Color();
const _vnTmpMidCol = new THREE.Color();
const _vnTmpFogCol = new THREE.Color();
const _vnTmpSunCol = new THREE.Color();

export class VietnamHeritageScene implements ISpace {
  readonly id = 'space-vietnam-heritage';
  readonly name = 'Việt Nam Kỳ Vĩ — Danh Thắng Di Sản';
  readonly slug = 'vietnam-heritage';

  private scene: THREE.Scene;
  private hueMoatUniforms?: { uTime: { value: number }; uNightAmount: { value: number }; uDuskAmount: { value: number } };
  private currentConfig: SpaceConfig | null = null;
  private isInitialized = false;
  private hasUserMutation = false;
  public onConfigUpdate?: (config: SpaceConfig) => void;

  public get config(): SpaceConfig | null {
    return this.currentConfig;
  }

  private pipeline: CinematicPipeline | null = null;
  private lastDeltaTime = 0.016;
  private lastElapsedTime = 0.0;
  private sceneElapsedTime = 0.0;

  private boundRenderer: THREE.WebGLRenderer | null = null;
  private boundCamera: THREE.PerspectiveCamera | null = null;
  private prevCameraFar = 1000;
  private prevShadowEnabled = false;
  private prevShadowAutoUpdate = true;
  private prevShadowType: THREE.ShadowMapType = THREE.PCFSoftShadowMap;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  private readonly streamingMode: VietnamStreamingMode;
  private readonly worldRuntime: WorldRuntime;
  private readonly sunDirection = new THREE.Vector3(68, 34, -76).normalize();
  private lastPerfPublishTime = -1;

  private materialLib: MaterialLibrary<VietnamSharedMaterials> | null = null;
  private signageAtlas: SignageAtlas | null = null;
  private sharedShaders: VietnamSharedShaders | null = null;
  private cachedTextures: VietnamCachedTextures | null = null;
  private zoneStreamer: ZoneStreamer<
    VietnamRegionKey,
    VietnamSharedMaterials,
    JunkBoatMotion
  > | null = null;
  private zoneProtectedMaterials = new Set<THREE.Material>();
  private dedupeProtectedMaterials = new Set<THREE.Material>();
  private canonicalMaterialSeeds: THREE.Material[] = [];
  private corePostProcessReady = false;
  private zoneMeta = new Map<string, { lightIds: string[]; movers?: JunkBoatMotion[] }>();
  private readonly lastZoneStreamPos = new THREE.Vector3(Infinity, Infinity, Infinity);
  private lastZoneStreamTime = -1;

  private ambientLight: THREE.AmbientLight | null = null;
  private hemiLight: THREE.HemisphereLight | null = null;
  private directionalLight: THREE.DirectionalLight | null = null;

  private skyMaterial: THREE.ShaderMaterial | null = null;
  private terrainMaterial: THREE.ShaderMaterial | null = null;
  private waterMaterial: THREE.ShaderMaterial | null = null;
  private grassMaterial: THREE.ShaderMaterial | null = null;
  private egretMaterial: THREE.ShaderMaterial | null = null;
  private motesMaterial: THREE.ShaderMaterial | null = null;
  private lanternSilkMaterial: THREE.MeshStandardMaterial | null = null;
  private lanternCoreMaterial: THREE.MeshStandardMaterial | null = null;
  private canopyLeafMaterial: THREE.MeshStandardMaterial | null = null;
  private weatherParticles: WeatherParticlesHandle | null = null;
  private incenseSmoke: IncenseSmokeHandle | null = null;
  private sharedMaterials: VietnamSharedMaterials | null = null;
  private referenceShowController: VietnamReferenceShowController | null = null;
  private worldCraftResult: VietnamWorldCraftResult | null = null;
  private worldCraftBoids: LivingBoidsHandle[] = [];
  private lanternAnimUniform = { uTime: { value: 0.0 } };
  private baseLanternIntensity = 1.95;

  private pbrSets: PbrTextureSet[] = [];
  private extraTextures: THREE.Texture[] = [];
  private extraMaterials: THREE.Material[] = [];
  private foliageWindUniforms: Array<{ uTime: { value: number }; uWindSpeed: { value: number } }> = [];
  private extraAnimatedUniforms: Array<{ uTime: { value: number }; uWindSpeed?: { value: number } }> = [];
  private incenseSources: Array<{ x: number; y: number; z: number; scale?: number }> = [];

  private junkBoats: JunkBoatMotion[] = [];
  private boatBaseYaws = new Map<THREE.Group, number>();
  private egretsMesh: THREE.InstancedMesh | null = null;
  private egretOrbits: EgretOrbit[] = [];
  private exclusionCircles: ExclusionCircle[] = [];
  private readonly exclusionGrid = new SpatialHashGrid2D<ExclusionCircle>(80);
  private exclusionGridIndexedCount = 0;

  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly tmpSunNdc = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();
  private readonly sunScreenPosBuf: [number, number] = [0.5, 0.5];

  constructor(options?: VietnamHeritageSceneOptions) {
    this.streamingMode = options?.streamingMode ?? 'all';
    this.worldRuntime = new WorldRuntime({
      qualityTier: options?.qualityTier,
      consolidateSolids: true,
      autoScaleFoliage: false,
      reserveLightPoolWhenEmpty: true
    });
    this.scene = new THREE.Scene();
  }

  public getStreamingMode(): VietnamStreamingMode {
    return this.streamingMode;
  }

  public getLoadedMacroZoneIds(): string[] {
    return this.zoneStreamer?.getLoadedZoneIds() ?? [];
  }

  public getScene(): THREE.Scene {
    return this.scene;
  }

  public getPipeline(): CinematicPipeline | null {
    return this.pipeline;
  }

  public async init(
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
    config?: SpaceConfig
  ): Promise<void> {
    if (this.isInitialized) {
      this.dispose();
    }

    this.scene = new THREE.Scene();
    this.sceneElapsedTime = 0.0;
    this.pbrSets = [];
    this.extraTextures = [];
    this.extraMaterials = [];
    this.foliageWindUniforms = [];
    this.extraAnimatedUniforms = [];
    this.incenseSources = [];
    this.lanternAnimUniform = { uTime: { value: 0.0 } };
    this.baseLanternIntensity = 1.95;
    this.junkBoats = [];
    this.boatBaseYaws.clear();
    this.egretOrbits = [];
    this.exclusionCircles = [];
    this.exclusionGrid.clear();
    this.exclusionGridIndexedCount = 0;
    this.worldRuntime.clearScalableFoliage();
    this.zoneMeta.clear();
    this.zoneProtectedMaterials.clear();
    this.dedupeProtectedMaterials.clear();
    this.canonicalMaterialSeeds = [];
    this.corePostProcessReady = false;
    this.lastZoneStreamPos.set(Infinity, Infinity, Infinity);
    this.lastZoneStreamTime = -1;

    this.boundRenderer = renderer;
    this.boundCamera = camera;
    if (camera) {
      this.prevCameraFar = camera.far;
      camera.far = 8500;
      if (typeof camera.updateProjectionMatrix === 'function') {
        camera.updateProjectionMatrix();
      }
    }
    if (renderer && (renderer as unknown as { shadowMap?: THREE.WebGLShadowMap }).shadowMap) {
      this.prevShadowEnabled = Boolean(renderer.shadowMap.enabled);
      this.prevShadowAutoUpdate = Boolean(renderer.shadowMap.autoUpdate);
      this.prevShadowType = renderer.shadowMap.type;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    this.currentConfig = {
      fog: {
        type: 'exp2',
        color: config?.fog?.color ?? '#d49b6c',
        density: config?.fog?.density ?? 0.00016
      },
      sky: {
        type: config?.sky?.type ?? 'vietnam_heritage',
        topColor: config?.sky?.topColor ?? '#0d3278',
        bottomColor: config?.sky?.bottomColor ?? '#d98a4b',
        horizonColor: config?.sky?.horizonColor ?? '#f5b56c',
        swirlSpeed: config?.sky?.swirlSpeed ?? 0.0,
        starDensity: config?.sky?.starDensity ?? 0,
        cloudCoverage: config?.sky?.cloudCoverage ?? 0.62,
        cloudSpeed: config?.sky?.cloudSpeed ?? 0.55
      },
      wind: {
        speed: config?.wind?.speed ?? 2.0,
        direction: config?.wind?.direction ?? [0.85, 0.0, 0.45],
        gustiness: config?.wind?.gustiness ?? 0.52,
        swayIntensity: config?.wind?.swayIntensity ?? 0.85
      },
      lighting: {
        ambient: {
          color: config?.lighting?.ambient?.color ?? '#2f446b',
          intensity: config?.lighting?.ambient?.intensity ?? 0.09
        },
        directional: {
          color: config?.lighting?.directional?.color ?? '#ffb156',
          intensity: config?.lighting?.directional?.intensity ?? 3.85,
          position: config?.lighting?.directional?.position ?? [76, 26, -54],
          castShadow: config?.lighting?.directional?.castShadow ?? true
        },
        pointLights: config?.lighting?.pointLights ?? []
      },
      shaders: config?.shaders ?? {
        grassSway: { stiffness: 0.5, windInfluence: 0.85, noiseScale: 0.24 },
        flowerFlutter: { frequency: 2.2, amplitude: 0.3 }
      },
      audio: {
        trackId: config?.audio?.trackId ?? 'vietnam-heritage-ambient',
        name: config?.audio?.name ?? 'Việt Nam',
        sourceUrl: config?.audio?.sourceUrl ?? '/music/vietnam-1.mp3',
        defaultVolume: config?.audio?.defaultVolume ?? 0.72,
        loop: config?.audio?.loop ?? true,
        ambientType: config?.audio?.ambientType ?? 'audio_buffer',
        reverb: config?.audio?.reverb ?? { decay: 2.4, wet: 0.28 }
      },
      camera: {
        spawnPosition: config?.camera?.spawnPosition ?? [0, 2.2, 58],
        lookAt: config?.camera?.lookAt ?? [0, 6.2, -12],
        fov: config?.camera?.fov ?? 60,
        moveSpeed: config?.camera?.moveSpeed ?? 24.0,
        wanderSpeed: config?.camera?.wanderSpeed ?? 19.2,
        wanderRadius: Math.max(1450, config?.camera?.wanderRadius ?? 1450),
        wanderWaypoints:
          config?.camera?.wanderWaypoints ?? VIETNAM_WANDER_WAYPOINTS.map((wp) => [...wp]),
        heightOffset: config?.camera?.heightOffset ?? 1.7
      }
    };

    // 1. Golden-hour Mist Fog
    this.scene.fog = new THREE.FogExp2(
      this.currentConfig.fog.color,
      this.currentConfig.fog.density
    );

    // 2. Golden-Hour Directional Sun + Hemisphere + Ambient Lighting
    this.ambientLight = new THREE.AmbientLight(
      this.currentConfig.lighting.ambient.color,
      this.currentConfig.lighting.ambient.intensity
    );
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight('#ffb060', '#141e2c', 0.24);
    this.scene.add(this.hemiLight);

    const qualitySettings = this.worldRuntime.getQualitySettings();
    const dirPos = this.currentConfig.lighting.directional.position;
    this.directionalLight = new THREE.DirectionalLight(
      this.currentConfig.lighting.directional.color,
      this.currentConfig.lighting.directional.intensity
    );
    this.directionalLight.position.set(dirPos[0], dirPos[1], dirPos[2]);
    this.directionalLight.castShadow = this.currentConfig.lighting.directional.castShadow ?? true;
    this.directionalLight.shadow.mapSize.set(
      qualitySettings.shadowMapSize,
      qualitySettings.shadowMapSize
    );
    this.directionalLight.shadow.camera.near = 10;
    this.directionalLight.shadow.camera.far = 520;
    const hs = qualitySettings.shadowFrustumHalfSize;
    this.directionalLight.shadow.camera.left = -hs;
    this.directionalLight.shadow.camera.right = hs;
    this.directionalLight.shadow.camera.top = hs;
    this.directionalLight.shadow.camera.bottom = -hs;
    this.directionalLight.shadow.bias = -0.0003;
    this.directionalLight.shadow.normalBias = 0.02;
    this.scene.add(this.directionalLight);

    const sunDir = new THREE.Vector3(dirPos[0], dirPos[1], dirPos[2]).normalize();
    this.sunDirection.copy(sunDir);
    const windArr = this.currentConfig.wind.direction;
    const windDir2D = new THREE.Vector2(windArr[0], windArr[2] ?? windArr[1] ?? 0.45).normalize();

    // 3. PBR Assets + Golden-Hour Sky & PMREM IBL
    const headless = isHeadlessRenderer(renderer);
    const pbrSize = headless
      ? 64
      : qualitySettings.tier === 'low'
        ? 256
        : qualitySettings.tier === 'ultra'
          ? 1024
          : 512;
    const pbr = this.createPbrAssets(renderer, pbrSize);
    const materials = this.createSharedMaterials(pbr);
    this.sharedMaterials = materials;
    const materialLib = new MaterialLibrary(materials);
    this.materialLib = materialLib;
    this.signageAtlas = new SignageAtlas();
    this.sharedShaders = createVietnamSharedShaders();
    const sharedDongSon = createDongSonBronzeTextures(headless ? 64 : pbrSize, renderer);
    this.extraTextures.push(sharedDongSon.map, sharedDongSon.normalMap, sharedDongSon.roughnessMap);
    this.cachedTextures = { dongSon: sharedDongSon };
    const huePack: HueImperialMaterialPack = createHueImperialMaterialPack(renderer, pbr.bronzePatina, headless ? 64 : pbrSize);
    this.extraTextures.push(...huePack.allTextures);
    this.extraMaterials.push(...huePack.allMaterials);
    this.extraAnimatedUniforms.push(huePack.moatWaterUniforms);
    this.hueMoatUniforms = huePack.moatWaterUniforms;
    for (const mat of Object.values(materials)) {
      if (mat) this.zoneProtectedMaterials.add(mat);
    }
    for (const mat of this.sharedShaders.allMaterials) {
      this.zoneProtectedMaterials.add(mat);
    }
    for (const mat of huePack.allMaterials) {
      this.zoneProtectedMaterials.add(mat);
    }
    this.buildSkyAndIBL(renderer, sunDir);

    // 4. Terrain & Fresnel Bay/Lake Water
    this.buildTerrain(sunDir, windDir2D);
    this.buildBayAndLakeWater(sunDir);

    // 5. Iconic Hero Landmarks of Vietnam
    const builderCtx: VietnamBuilderContext = {
      scene: this.scene,
      renderer,
      pbr,
      materials,
      materialLib,
      signageAtlas: this.signageAtlas,
      sharedShaders: this.sharedShaders,
      cachedTextures: this.cachedTextures,
      huePack,
      exclusionCircles: this.exclusionCircles,
      junkBoats: this.junkBoats,
      extraTextures: this.extraTextures,
      extraMaterials: this.extraMaterials,
      foliageWindUniforms: this.foliageWindUniforms,
      animatedUniforms: this.extraAnimatedUniforms,
      getHeight: getVietnamHeritageHeight,
      getNormal: getVietnamHeritageNormal
    };

    this.buildKhueVanCacAndPlaza(pbr, renderer);
    buildOnePillarPagodaComplex(
      builderCtx,
      (mesh, count) => this.worldRuntime.registerScalableFoliage(mesh, count),
      this.worldRuntime.getQualitySettings().foliageDensityScale
    );
    buildHoanKiemComplex(builderCtx);
    buildGoldenBridgeComplex(builderCtx);
    buildHaLongBayComplex(builderCtx, () => this.updateJunkBoats(0));

    // 5b. 3-Region Grand Vietnam Panorama Landmarks (North, Central & Highlands, South & Islands)

    const northResult = buildVietnamNorthLandmarks(builderCtx);
    this.extraAnimatedUniforms.push(...northResult.flagUniforms);

    const centralResult = buildVietnamCentralLandmarks(builderCtx);
    this.extraAnimatedUniforms.push(...centralResult.animatedUniforms);

    const southResult = buildVietnamSouthLandmarks(builderCtx);
    for (const sb of southResult.southernBoats) {
      this.boatBaseYaws.set(sb.group, sb.group.rotation.y);
      this.junkBoats.push(sb);
    }

    // 5c. 8-Landmark Expansion: Ba Đình – Opera – Long Biên, Bái Đính – Hoa Lư – Yên Tử,
    //     Thiên Mụ – Thành Nhà Hồ, Hoàng Sa – Trường Sa – DK1 – Landmark 81 – Tây Ninh
    const capitalTrioResult = buildHanoiCapitalTrioLandmarks(builderCtx);
    this.extraAnimatedUniforms.push(...capitalTrioResult.flagUniforms);

    const baiDinhYenTuResult = buildBaiDinhYenTuLandmarks(builderCtx);
    this.extraAnimatedUniforms.push(...baiDinhYenTuResult.flagUniforms);

    const thienMuThanhNhaHoResult = buildThienMuThanhNhaHoLandmarks(builderCtx);
    this.extraAnimatedUniforms.push(...thienMuThanhNhaHoResult.animatedUniforms);

    const bienDaoSaigonTayNinhResult = buildBienDaoSaigonTayNinhLandmarks(builderCtx);
    this.extraAnimatedUniforms.push(...bienDaoSaigonTayNinhResult.flagUniforms);
    for (const sb of bienDaoSaigonTayNinhResult.southernBoats) {
      this.boatBaseYaws.set(sb.group, sb.group.rotation.y);
      this.junkBoats.push(sb);
    }

    this.referenceShowController = buildVietnamReferenceShowUpgrades(builderCtx, {
      deferMacrosToZones: true
    });
    for (const zone of this.referenceShowController.macroZones ?? []) {
      if (zone.exclusions && zone.exclusions.length > 0) {
        this.exclusionCircles.push(...zone.exclusions);
      }
    }

    // Enlarge plaza/waterfront exclusion halos so grass/rice stalks never clip plazas, beaches, or docks
    this.exclusionCircles.push(...VIETNAM_PLAZA_EXCLUSION_HALOS.map((e) => ({ ...e })));

    // 5d. World-Craft Hero Portal, Hoàn Kiếm Granite Embankment, Willows, Hoa Đăng, Staggered Old Quarter & Living Boids
    this.worldCraftResult = buildVietnamWorldCraftUpgrades(
      builderCtx,
      this.incenseSources,
      this.dedupeProtectedMaterials
    );
    this.worldCraftBoids = this.worldCraftResult.boidsHandles;

    // 6. Sapa Terraced Rice Fields (after regional exclusionCircles), Bamboo Groves, Trees, Grass, Motes, Incense & Egrets
    this.buildSapaRiceTerraces(pbr);
    this.buildBambooGroves(pbr, windDir2D);
    this.buildFlameAndBanyanTrees(pbr);
    this.buildMeadowGrass(sunDir, windDir2D);
    this.buildGoldenMotes();
    this.buildIncenseSmoke(windDir2D);
    this.buildWhiteEgrets(sunDir);

    this.weatherParticles = createWeatherParticlesSystem({ count: 900, radius: 64 });
    this.scene.add(this.weatherParticles.mesh);

    // 7. CinematicPipeline ('natural' AgXToneMapping, exposure 1.02, crisp highlight bloom threshold)
    this.pipeline = new CinematicPipeline(renderer, this.scene, camera, {
      defaultStyle: 'natural',
      bloomStrength: 0.20,
      bloomRadius: 0.34,
      bloomThreshold: 1.65,
      kuwaharaEnabled: false
    });

    // 8. Optimization & Runtime Resource Budgets via WorldRuntime:
    //    AnimationBus + ZoneStreamer + Material Deduplication + Pooled PointLights + Frustum/Distance Culling + Camera-Following Shadows
    this.worldRuntime.animationBus.clear();
    this.worldRuntime.animationBus.registerMany(this.sharedShaders.allUniforms);
    this.worldRuntime.animationBus.registerMany(this.foliageWindUniforms);
    this.worldRuntime.animationBus.registerMany(this.extraAnimatedUniforms);

    this.dedupeProtectedMaterials = new Set<THREE.Material>([
      materials.lanternSilk,
      ...this.sharedShaders.allMaterials,
      ...huePack.allMaterials
    ]);
    if (materials.lanternCore) this.dedupeProtectedMaterials.add(materials.lanternCore);
    if (this.skyMaterial) this.dedupeProtectedMaterials.add(this.skyMaterial);
    if (this.terrainMaterial) this.dedupeProtectedMaterials.add(this.terrainMaterial);
    if (this.waterMaterial) this.dedupeProtectedMaterials.add(this.waterMaterial);
    if (this.grassMaterial) this.dedupeProtectedMaterials.add(this.grassMaterial);
    if (this.egretMaterial) this.dedupeProtectedMaterials.add(this.egretMaterial);
    if (this.motesMaterial) this.dedupeProtectedMaterials.add(this.motesMaterial);
    for (const boid of this.worldCraftBoids) {
      this.dedupeProtectedMaterials.add(boid.mesh.material as THREE.Material);
    }

    this.canonicalMaterialSeeds = Object.values(materials).filter(
      (m): m is THREE.Material => Boolean(m)
    );
    this.canonicalMaterialSeeds.push(...huePack.allMaterials);

    this.corePostProcessReady = false;
    this.zoneStreamer = new ZoneStreamer({
      mode: this.streamingMode,
      loadRadius: 420,
      unloadRadius: 510,
      maxBuildMsPerFrame: 6,
      onZoneLoaded: (handle) => this.handleZoneLoaded(handle),
      onZoneUnloaded: (handle) => this.handleZoneUnloaded(handle)
    });
    this.zoneStreamer.registerAll(this.referenceShowController.macroZones ?? []);

    if (this.streamingMode === 'all') {
      this.zoneStreamer.loadAllSync((d) => this.makeZoneBuildContext(d));
    }

    for (const jb of this.junkBoats) {
      if (!this.boatBaseYaws.has(jb.group)) {
        this.boatBaseYaws.set(jb.group, jb.group.rotation.y);
      }
    }
    this.updateJunkBoats(0);

    const signageReused = this.signageAtlas.getStats().reusedMaterials;
    const shaderReused = this.sharedShaders.getReusedCount();
    const spawnPos = this.getSpawnPoint().position;
    this.worldRuntime.attach({
      scene: this.scene,
      renderer,
      camera,
      directionalLight: this.directionalLight,
      pipeline: this.pipeline,
      zoneStreamer: this.zoneStreamer,
      materialLib,
      sunDirection: this.sunDirection,
      fallbackFocusPos: spawnPos,
      protectedMaterials: this.dedupeProtectedMaterials,
      extraMaterials: this.extraMaterials,
      canonicalMaterialSeeds: this.canonicalMaterialSeeds,
      additionalDedupeSaved: signageReused + shaderReused
    });
    this.corePostProcessReady = true;

    const initialFocus =
      camera && camera.position.lengthSq() >= 1e-6 ? camera.position : spawnPos;
    if (this.streamingMode === 'proximity') {
      this.zoneStreamer.update(initialFocus, (d) => this.makeZoneBuildContext(d));
      this.lastZoneStreamPos.copy(initialFocus);
      this.lastZoneStreamTime = 0;
    }
    this.lastPerfPublishTime = -1;

    this.isInitialized = true;
  }

  private makeZoneBuildContext(_desc: ZoneDescriptor): ZoneBuildContext {
    return {
      scene: this.scene,
      renderer: this.boundRenderer ?? undefined,
      scope: new ResourceScope({ protectedMaterials: this.zoneProtectedMaterials }),
      parts: { create: () => new PartsBuilder() },
      materials: this.materialLib!,
      anim: this.worldRuntime.animationBus,
      terrain: {
        height: getVietnamHeritageHeight,
        normal: getVietnamHeritageNormal
      },
      rng: mulberry32
    };
  }

  private handleZoneLoaded(handle: ZoneHandle): void {
    const movers = handle.output.movers;
    if (movers && movers.length > 0) {
      for (const jb of movers) {
        if (!this.boatBaseYaws.has(jb.group)) {
          this.boatBaseYaws.set(jb.group, jb.group.rotation.y);
        }
        this.junkBoats.push(jb);
      }
      this.updateJunkBoats(this.sceneElapsedTime);
    }

    const lightIds = this.corePostProcessReady
      ? this.worldRuntime.handleZoneLoaded(handle.output.group)
      : [];
    this.zoneMeta.set(handle.descriptor.id, { lightIds, movers });
  }

  private handleZoneUnloaded(handle: ZoneHandle): void {
    const meta = this.zoneMeta.get(handle.descriptor.id);
    this.zoneMeta.delete(handle.descriptor.id);
    const movers = meta?.movers ?? handle.output.movers;
    if (movers && movers.length > 0) {
      const moverGroups = new Set(movers.map((m) => m.group));
      this.junkBoats = this.junkBoats.filter((jb) => !moverGroups.has(jb.group));
      for (const g of moverGroups) {
        this.boatBaseYaws.delete(g);
      }
    }
    if (this.corePostProcessReady) {
      this.worldRuntime.handleZoneUnloaded(handle.output.group, meta?.lightIds);
    }
  }

  private createPbrAssets(renderer?: THREE.WebGLRenderer, texSize = 512) {
    const stone = createStoneMasonryPbrTextures({ size: texSize, seed: 3101, renderer, repeatX: 2, repeatY: 2 });
    const terracotta = createTerracottaRoofPbrTextures({ size: texSize, seed: 4207, variant: 'terracotta', renderer });
    const darkRoof = createTerracottaRoofPbrTextures({ size: texSize, seed: 5311, variant: 'teal', renderer });
    const timber = createTimberBeamPbrTextures({ size: texSize, seed: 6421, renderer });
    const plaster = createPlasterWallPbrTextures({ size: texSize, seed: 7537, renderer, repeatX: 2, repeatY: 2 });
    const granite = createGraniteCliffPbrTextures({ size: texSize, seed: 8641, renderer, repeatX: 3, repeatY: 3 });
    const bark = createOakBarkPbrTextures({ size: texSize, seed: 9743, renderer, repeatX: 4, repeatY: 6 });
    const leafAtlas = createBotanicalLeafAtlasTexture(renderer, texSize);

    // 9 dedicated Vietnamese heritage architectural PBR texture sets (scales to 1024px on ultra, 512px high, 64px headless)
    const archSize = isHeadlessRenderer(renderer) ? 64 : texSize;
    const chamBrick = createChamRubbedBrickPbrTextures({ size: archSize, seed: 1103, renderer, repeatX: 2, repeatY: 2 });
    const marseilleBrick = createMarseilleBrickPbrTextures({ size: archSize, seed: 1207, renderer, repeatX: 2, repeatY: 2 });
    const imperialBrick = createImperialBrickPbrTextures({ size: archSize, seed: 1319, renderer, repeatX: 2, repeatY: 2 });
    const laterite = createLateriteHoneycombPbrTextures({ size: archSize, seed: 1429, renderer, repeatX: 2, repeatY: 2 });
    const agedPlaster = createAgedVietnamesePlasterPbrTextures({ size: archSize, seed: 1543, renderer, repeatX: 2, repeatY: 2 });
    const batTrangFloor = createBatTrangFloorPbrTextures({ size: archSize, seed: 1657, renderer, repeatX: 3, repeatY: 3 });
    const thatch = createThatchFiberPbrTextures({ size: archSize, seed: 1777, renderer, repeatX: 3, repeatY: 3 });
    const bambooWeave = createBambooWeavePbrTextures({ size: archSize, seed: 1889, renderer, repeatX: 3, repeatY: 3 });
    const bronzePatina = createBronzeVerdigrisPbrTextures({ size: archSize, seed: 1997, renderer, repeatX: 2, repeatY: 2 });

    this.pbrSets.push(
      stone,
      terracotta,
      darkRoof,
      timber,
      plaster,
      granite,
      bark,
      chamBrick,
      marseilleBrick,
      imperialBrick,
      laterite,
      agedPlaster,
      batTrangFloor,
      thatch,
      bambooWeave,
      bronzePatina
    );
    this.extraTextures.push(leafAtlas);

    return {
      stone,
      terracotta,
      darkRoof,
      timber,
      plaster,
      granite,
      bark,
      leafAtlas,
      chamBrick,
      marseilleBrick,
      imperialBrick,
      laterite,
      agedPlaster,
      batTrangFloor,
      thatch,
      bambooWeave,
      bronzePatina
    };
  }

  private createSharedMaterials(
    pbr: ReturnType<typeof this.createPbrAssets>
  ): VietnamSharedMaterials {
    const stone = new THREE.MeshStandardMaterial({
      color: '#dfd6c5',
      map: pbr.stone.map,
      normalMap: pbr.stone.normalMap,
      roughnessMap: pbr.stone.roughnessMap,
      aoMap: pbr.stone.aoMap,
      roughness: 0.72,
      metalness: 0.05
    });
    const whitePlaster = new THREE.MeshStandardMaterial({
      color: '#f2eadc',
      map: pbr.plaster.map,
      normalMap: pbr.plaster.normalMap,
      roughnessMap: pbr.plaster.roughnessMap,
      roughness: 0.82
    });
    const yellowOchrePlaster = new THREE.MeshStandardMaterial({
      color: '#e0b14b',
      map: pbr.agedPlaster.map,
      normalMap: pbr.agedPlaster.normalMap,
      roughnessMap: pbr.agedPlaster.roughnessMap,
      roughness: 0.80
    });
    const crimsonLacquer = new THREE.MeshStandardMaterial({
      color: '#8e1b14',
      map: pbr.timber.map,
      normalMap: pbr.timber.normalMap,
      roughnessMap: pbr.timber.roughnessMap,
      roughness: 0.42,
      metalness: 0.08
    });
    const darkWood = new THREE.MeshStandardMaterial({
      color: '#a87c5a',
      map: pbr.timber.map,
      normalMap: pbr.timber.normalMap,
      roughnessMap: pbr.timber.roughnessMap,
      roughness: 0.64,
      metalness: 0.04
    });
    const darkIronwood = new THREE.MeshStandardMaterial({
      color: '#9a7052',
      map: pbr.timber.map,
      normalMap: pbr.timber.normalMap,
      roughnessMap: pbr.timber.roughnessMap,
      roughness: 0.66,
      metalness: 0.04
    });
    const terracottaRoof = new THREE.MeshStandardMaterial({
      color: '#b24c32',
      map: pbr.terracotta.map,
      normalMap: pbr.terracotta.normalMap,
      roughnessMap: pbr.terracotta.roughnessMap,
      roughness: 0.66,
      side: THREE.DoubleSide
    });
    const darkRoof = new THREE.MeshStandardMaterial({
      color: '#384546',
      map: pbr.darkRoof.map,
      normalMap: pbr.darkRoof.normalMap,
      roughnessMap: pbr.darkRoof.roughnessMap,
      roughness: 0.66,
      side: THREE.DoubleSide
    });
    // Fixes S1: authentic mortarless rubbed Chăm brick instead of barrel roof tiles!
    const chamBrick = new THREE.MeshStandardMaterial({
      color: '#e6c8ba',
      map: pbr.chamBrick.map,
      normalMap: pbr.chamBrick.normalMap,
      roughnessMap: pbr.chamBrick.roughnessMap,
      aoMap: pbr.chamBrick.aoMap,
      roughness: 0.82,
      metalness: 0.03
    });
    const marseilleBrick = new THREE.MeshStandardMaterial({
      color: '#f2ded4',
      map: pbr.marseilleBrick.map,
      normalMap: pbr.marseilleBrick.normalMap,
      roughnessMap: pbr.marseilleBrick.roughnessMap,
      aoMap: pbr.marseilleBrick.aoMap,
      roughness: 0.78,
      metalness: 0.03
    });
    // FIX CCHN-04: Warm weathered terracotta-brick tone (#d4a88e) for Hanoi Flag Tower, Đoan Môn & Khuê Văn Các (not cold grey!)
    const weatheredImperialBrick = new THREE.MeshStandardMaterial({
      color: '#d4a88e',
      map: pbr.imperialBrick.map,
      normalMap: pbr.imperialBrick.normalMap,
      roughnessMap: pbr.imperialBrick.roughnessMap,
      aoMap: pbr.imperialBrick.aoMap,
      roughness: 0.86,
      metalness: 0.03
    });
    // FIX DL-05: Authentic rich rust-red honeycomb laterite (*đá ong đỏ nâu rỉ sắt*, #b87354) for Đường Lâm & Đền Hùng!
    const lateriteHoneycomb = new THREE.MeshStandardMaterial({
      color: '#b87354',
      map: pbr.laterite.map,
      normalMap: pbr.laterite.normalMap,
      roughnessMap: pbr.laterite.roughnessMap,
      aoMap: pbr.laterite.aoMap,
      roughness: 0.90,
      metalness: 0.02
    });
    const agedPlaster = new THREE.MeshStandardMaterial({
      color: '#dad7ce',
      map: pbr.agedPlaster.map,
      normalMap: pbr.agedPlaster.normalMap,
      roughnessMap: pbr.agedPlaster.roughnessMap,
      roughness: 0.88
    });
    const agedYellowPlaster = new THREE.MeshStandardMaterial({
      color: '#efe0b4',
      map: pbr.agedPlaster.map,
      normalMap: pbr.agedPlaster.normalMap,
      roughnessMap: pbr.agedPlaster.roughnessMap,
      roughness: 0.84
    });
    const mossyPlaster = new THREE.MeshStandardMaterial({
      color: '#c2c0b6',
      map: pbr.agedPlaster.map,
      normalMap: pbr.agedPlaster.normalMap,
      roughnessMap: pbr.agedPlaster.roughnessMap,
      roughness: 0.92
    });
    const batTrangFloor = new THREE.MeshStandardMaterial({
      color: '#ebd8cf',
      map: pbr.batTrangFloor.map,
      normalMap: pbr.batTrangFloor.normalMap,
      roughnessMap: pbr.batTrangFloor.roughnessMap,
      aoMap: pbr.batTrangFloor.aoMap,
      roughness: 0.80,
      metalness: 0.02
    });
    const thatchFiber = new THREE.MeshStandardMaterial({
      color: '#e8d9be',
      map: pbr.thatch.map,
      normalMap: pbr.thatch.normalMap,
      roughnessMap: pbr.thatch.roughnessMap,
      roughness: 0.94,
      side: THREE.DoubleSide
    });
    const bambooWeave = new THREE.MeshStandardMaterial({
      color: '#ebd9be',
      map: pbr.bambooWeave.map,
      normalMap: pbr.bambooWeave.normalMap,
      roughnessMap: pbr.bambooWeave.roughnessMap,
      roughness: 0.82,
      side: THREE.DoubleSide
    });
    const bronzePatina = new THREE.MeshStandardMaterial({
      color: '#c2924c',
      map: pbr.bronzePatina.map,
      normalMap: pbr.bronzePatina.normalMap,
      roughnessMap: pbr.bronzePatina.roughnessMap,
      roughness: 0.34,
      metalness: 0.82,
      envMapIntensity: 1.85
    });
    const stainedGlass = new THREE.MeshStandardMaterial({
      color: '#f2cf8d',
      emissive: '#d89a42',
      emissiveIntensity: 0.95,
      roughness: 0.24,
      metalness: 0.12
    });
    const granite = new THREE.MeshStandardMaterial({
      color: '#8e8982',
      map: pbr.granite.map,
      normalMap: pbr.granite.normalMap,
      roughnessMap: pbr.granite.roughnessMap,
      roughness: 0.82,
      metalness: 0.05
    });
    const gold = new THREE.MeshStandardMaterial({
      color: '#e8b642',
      normalMap: pbr.bronzePatina.normalMap,
      roughnessMap: pbr.bronzePatina.roughnessMap,
      roughness: 0.28,
      metalness: 0.86
    });
    const bronze = new THREE.MeshStandardMaterial({
      color: '#b07f3e',
      normalMap: pbr.bronzePatina.normalMap,
      roughnessMap: pbr.bronzePatina.roughnessMap,
      roughness: 0.30,
      metalness: 0.86,
      envMapIntensity: 1.90
    });
    const darkVoid = new THREE.MeshStandardMaterial({
      color: '#1b110f',
      roughness: 0.92
    });
    const lanternSilk = new THREE.MeshStandardMaterial({
      color: '#e6301f',
      emissive: '#ff5218',
      emissiveIntensity: 1.75,
      roughness: 0.36
    });
    lanternSilk.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.lanternAnimUniform.uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           varying vec3 vLanternWorld;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vLanternWorld = position;
           float sway = sin(uTime * 1.55 + position.x * 0.42 + position.z * 0.31) * 0.032;
           transformed.x += sway;
           transformed.z += cos(uTime * 1.2 + position.z * 0.38) * 0.022;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vLanternWorld;`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           float ribShade = 0.72 + 0.28 * abs(sin(atan(vLanternWorld.z, vLanternWorld.x) * 8.0));
           float ringShade = 0.78 + 0.22 * pow(abs(sin(vLanternWorld.y * 24.0)), 0.7);
           float viewFacing = pow(clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 1.35);
           vec3 innerFilament = vec3(1.15, 0.76, 0.24) * viewFacing * 0.90;
           totalEmissiveRadiance = totalEmissiveRadiance * ribShade * ringShade + innerFilament;`
        );
    };
    const lanternCore = new THREE.MeshStandardMaterial({
      color: '#fff6cc',
      emissive: '#ffd56b',
      emissiveIntensity: 2.55,
      roughness: 0.25
    });
    lanternSilk.userData.noDedupe = true;
    lanternCore.userData.noDedupe = true;
    this.lanternSilkMaterial = lanternSilk;
    this.lanternCoreMaterial = lanternCore;
    const bark = new THREE.MeshStandardMaterial({
      color: '#6a523e',
      map: pbr.bark.map,
      normalMap: pbr.bark.normalMap,
      normalScale: new THREE.Vector2(2.4, 2.4),
      roughnessMap: pbr.bark.roughnessMap,
      roughness: 0.90
    });
    const jadeRoof = createJadeTileMaterial(darkRoof);
    const whiteMarble = createWhiteMarbleMaterial(pbr.plaster);
    const ochreSand = createOchreSandMaterial(pbr.stone);

    const materials: VietnamSharedMaterials = {
      stone,
      whitePlaster,
      yellowOchrePlaster,
      crimsonLacquer,
      darkWood,
      darkIronwood,
      terracottaRoof,
      darkRoof,
      chamBrick,
      marseilleBrick,
      weatheredImperialBrick,
      lateriteHoneycomb,
      agedPlaster,
      agedYellowPlaster,
      mossyPlaster,
      batTrangFloor,
      thatchFiber,
      bambooWeave,
      bronzePatina,
      stainedGlass,
      granite,
      gold,
      bronze,
      darkVoid,
      lanternSilk,
      lanternCore,
      bark,
      jadeRoof,
      whiteMarble,
      ochreSand
    };

    this.extraMaterials.push(
      stone,
      whitePlaster,
      yellowOchrePlaster,
      crimsonLacquer,
      darkWood,
      darkIronwood,
      terracottaRoof,
      darkRoof,
      chamBrick,
      marseilleBrick,
      weatheredImperialBrick,
      lateriteHoneycomb,
      agedPlaster,
      agedYellowPlaster,
      mossyPlaster,
      batTrangFloor,
      thatchFiber,
      bambooWeave,
      bronzePatina,
      stainedGlass,
      granite,
      gold,
      bronze,
      darkVoid,
      lanternSilk,
      lanternCore,
      bark,
      jadeRoof,
      whiteMarble,
      ochreSand
    );

    for (const mat of Object.values(materials)) {
      if (mat) (mat as THREE.Material).userData.sharedProtected = true;
    }

    return materials;
  }

  private syncExclusionGrid(): void {
    const len = this.exclusionCircles.length;
    if (this.exclusionGridIndexedCount > len) {
      this.exclusionGrid.clear();
      this.exclusionGridIndexedCount = 0;
    }
    for (let i = this.exclusionGridIndexedCount; i < len; i++) {
      const ec = this.exclusionCircles[i];
      this.exclusionGrid.insert(ec, ec.x, ec.z, ec.r);
    }
    this.exclusionGridIndexedCount = len;
  }

  private isInsideExclusionCircle(x: number, z: number, extraPadding = 0): boolean {
    if (this.exclusionCircles.length === 0) return false;
    this.syncExclusionGrid();
    return this.exclusionGrid.containsPoint(x, z, extraPadding);
  }

  private isExcluded(x: number, z: number, extraPadding = 0): boolean {
    // Hanoi Central Causeway & Khuê Văn Các -> Hoàng Thành promenade
    if (Math.abs(x) < 15.0 + extraPadding && z > -98 - extraPadding && z < 72 + extraPadding) {
      return true;
    }
    // Hồ Hoàn Kiếm lakeside stone promenade ring (`dLake` around 0.97..1.15)
    if (x > 12 - extraPadding && x < 112 + extraPadding && z > -28 - extraPadding && z < 72 + extraPadding) {
      const padNorm = extraPadding / 40.0;
      const dxL = Math.abs(x - 62.0) / 40.0;
      const dzL = Math.abs(z - 22.0) / 40.0;
      const dLake = Math.pow(Math.pow(dxL, 3.2) + Math.pow(dzL, 3.2), 1.0 / 3.2);
      if (dLake >= 0.96 - padNorm && dLake <= 1.15 + padNorm) {
        return true;
      }
    }
    // 3 Ceremonial Footpaths connecting Văn Miếu, Chùa Một Cột, Hoàn Kiếm & Spawn
    if (z >= 18 - extraPadding && z <= 26 + extraPadding && x >= -32 - extraPadding && x <= -14 + extraPadding) {
      return true;
    }
    if (z >= 18 - extraPadding && z <= 26 + extraPadding && x >= 14 - extraPadding && x <= 30 + extraPadding) {
      return true;
    }
    if (z >= 54 - extraPadding && z <= 62 + extraPadding && x >= 10 - extraPadding && x <= 48 + extraPadding) {
      return true;
    }
    // Mù Cang Chải rice terraces zone
    if (x < -105 + extraPadding && x > -345 - extraPadding && z > -128 - extraPadding && z < 18 + extraPadding) {
      return true;
    }
    // Saigon Grand Heritage Park front lawn & Mũi Cà Mau south highway
    if (Math.abs(x) < 52 + extraPadding && z > 155 && z < 285) {
      return true;
    }
    if (Math.abs(x) < 16 + extraPadding && z > 320 && z < 508) {
      return true;
    }
    return this.isInsideExclusionCircle(x, z, extraPadding);
  }

  private static readonly ARCH_FOOTPRINT_CIRCLES: ReadonlyArray<{ x: number; z: number; r: number }> =
    VIETNAM_LANDMARK_SPECS.filter(
      (spec) =>
        spec.id !== 'north.ha-long' &&
        spec.id !== 'central.bien-ho' &&
        spec.id !== 'south.tra-su' &&
        spec.id !== 'macro.tam-coc' &&
        spec.id !== 'macro.truong-son'
    ).map((spec) => ({
      x: spec.center[0],
      z: spec.center[1],
      r: spec.exclusionRadius ?? Math.min(spec.radius * 0.72, 56)
    }));

  /**
   * Comprehensive building & roof exclusion check preventing any bamboo culm, banyan/flame tree,
   * or tall grass from spawning inside a landmark footprint or piercing through walls/roofs.
   */
  private isInsideArchitecturalFootprint(x: number, z: number, extraClearance = 0): boolean {
    if (this.isExcluded(x, z, extraClearance)) {
      return true;
    }

    // Explicit palace & temple courtyard roof rectangles
    // Văn Miếu — Quốc Tử Giám & Điện Đại Thành
    if (Math.abs(x) <= 36 + extraClearance && z >= -58 - extraClearance && z <= 38 + extraClearance) {
      return true;
    }
    // Huế Core Điện Thái Hòa Palace
    if (x >= -260 - extraClearance && x <= -216 + extraClearance && z >= 26 - extraClearance && z <= 78 + extraClearance) {
      return true;
    }
    // Huế Macro Grand Imperial Palace
    if (x >= -715 - extraClearance && x <= -655 + extraClearance && z >= 46 - extraClearance && z <= 114 + extraClearance) {
      return true;
    }

    // Landmark catalog architectural footprints (skip pure open water/forest/bay zones)
    const circles = VietnamHeritageScene.ARCH_FOOTPRINT_CIRCLES;
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      const r = c.r + extraClearance;
      const dx = x - c.x;
      const dz = z - c.z;
      if (dx * dx + dz * dz <= r * r) {
        return true;
      }
    }

    return false;
  }

  private buildSkyAndIBL(renderer: THREE.WebGLRenderer | undefined, sunDir: THREE.Vector3): void {
    const skyGeo = new THREE.SphereGeometry(4200, 32, 16);
    this.skyMaterial = createVietnamSkyMaterial({
      topColor: this.currentConfig?.sky?.topColor,
      bottomColor: this.currentConfig?.sky?.bottomColor,
      horizonColor: this.currentConfig?.sky?.horizonColor,
      sunDirection: sunDir,
      cloudSpeed: this.currentConfig?.sky?.cloudSpeed,
      cloudCoverage: this.currentConfig?.sky?.cloudCoverage
    });
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    skyMesh.name = 'SkyDome';
    this.scene.add(skyMesh);

    if (renderer && typeof renderer.getContext === 'function') {
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const envScene = new THREE.Scene();
        const envSky = new Sky();
        envSky.scale.setScalar(10000);
        const u = envSky.material.uniforms;
        u['turbidity'].value = 4.2;
        u['rayleigh'].value = 2.1;
        u['mieCoefficient'].value = 0.008;
        u['mieDirectionalG'].value = 0.86;
        u['sunPosition'].value.copy(sunDir).normalize();
        envScene.add(envSky);

        this.envRenderTarget = pmrem.fromScene(envScene, 0.04);
        this.scene.environment = this.envRenderTarget.texture;
        this.scene.environmentIntensity = 0.42;

        envSky.geometry.dispose();
        envSky.material.dispose();
        pmrem.dispose();
      } catch {
        // Ignore in headless mock test renderers
      }
    }
  }

  private buildTerrain(sunDir: THREE.Vector3, windDir2D: THREE.Vector2): void {
    this.terrainMaterial = createVietnamTerrainMaterial(sunDir);
    this.terrainMaterial.uniforms.uWindDirection.value.copy(windDir2D);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.terrainMaterial.uniforms.fogColor.value.copy(this.scene.fog.color);
      this.terrainMaterial.uniforms.fogDensity.value = this.scene.fog.density;
    }

    const terrainGroup = buildChunkedTerrainGroup({
      groupName: 'VietnamHeritageTerrain',
      halfSpan: 2400,
      chunksPerAxis: 4,
      chunkSegs: 20,
      material: this.terrainMaterial,
      getHeight: getVietnamHeritageHeight,
      warp: true
    });
    this.scene.add(terrainGroup);

    // Shadow-catcher overlay across Thần Đạo & Văn Miếu flagstones so PCFSoftShadowMap directional sun
    // shadows from Tứ Trụ, Đại Trung Môn, Khuê Văn Các, and trees fall crisply onto the terrain pavers
    const shadowCatchGeo = new THREE.PlaneGeometry(54, 114, 24, 48);
    shadowCatchGeo.rotateX(-Math.PI * 0.5);
    shadowCatchGeo.translate(0, 0, 7); // covers x in [-27, +27], z in [-50, +64]
    const scPos = shadowCatchGeo.attributes.position;
    for (let i = 0; i < scPos.count; i++) {
      const sx = scPos.getX(i);
      const sz = scPos.getZ(i);
      scPos.setY(i, getVietnamHeritageHeight(sx, sz) + 0.02);
    }
    shadowCatchGeo.computeVertexNormals();
    shadowCatchGeo.computeBoundingSphere();
    const shadowCatchMat = new THREE.ShadowMaterial({
      color: '#0e1729',
      opacity: 0.56,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    this.extraMaterials.push(shadowCatchMat);
    const shadowCatchMesh = new THREE.Mesh(shadowCatchGeo, shadowCatchMat);
    shadowCatchMesh.name = 'ThanDaoShadowCatcher';
    shadowCatchMesh.receiveShadow = true;
    shadowCatchMesh.castShadow = false;
    this.scene.add(shadowCatchMesh);
  }

  private buildBayAndLakeWater(sunDir: THREE.Vector3): void {
    this.waterMaterial = createVietnamBayWaterMaterial(sunDir);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.waterMaterial.uniforms.fogColor.value.copy(this.scene.fog.color);
      this.waterMaterial.uniforms.fogDensity.value = this.scene.fog.density;
    }

    const waterMesh = buildWarpedWaterMesh({
      name: 'HaLongAndLotusWater',
      halfSpan: 2400,
      segments: 56,
      waterLevel: VIETNAM_WATER_LEVEL,
      material: this.waterMaterial,
      warp: true
    });
    this.scene.add(waterMesh);
  }

  /**
   * Builds Khuê Văn Các (Văn Miếu — Hà Nội) at (0, 0) at true 1:1 proportions (~9.5m tall):
   * 6.8m × 6.8m plinth, 4 OPEN corner square whitewashed brick pillars (1.0m × 1.0m × 3.4m),
   * 8 curved roofs (*lầu vuông 8 mái*), 4 circular golden sunburst windows (1.8m dia),
   * Trống Đồng Đông Sơn plaza medallion (r = 6.5m) at (0, 16), and balustrades to (0, 58).
   */
  private buildKhueVanCacAndPlaza(
    pbr: ReturnType<typeof this.createPbrAssets>,
    renderer?: THREE.WebGLRenderer
  ): void {
    buildVanMieuQuocTuGiamComplex({
      scene: this.scene,
      renderer,
      sharedMaterials: this.sharedMaterials!,
      leafAtlas: pbr.leafAtlas,
      cachedDongSon: this.cachedTextures?.dongSon,
      lanternSilkMaterial: this.lanternSilkMaterial!,
      lanternCoreMaterial: this.lanternCoreMaterial!,
      sharedShaders: this.sharedShaders,
      signageAtlas: this.signageAtlas,
      exclusionCircles: this.exclusionCircles,
      incenseSources: this.incenseSources,
      extraMaterials: this.extraMaterials,
      extraTextures: this.extraTextures,
      extraAnimatedUniforms: this.extraAnimatedUniforms
    });

    // Warm golden courtyard PointLights (harvested automatically by WorldRuntime LightBudgetManager <= 4 active)
    const courtLights: Array<[number, number, number, string, number, number]> = [
      [0, 4.4, 50.2, '#ffb65c', 4.2, 30],
      [0, 4.9, 44.2, '#ffad4c', 4.8, 34],
      [0, 5.4, 0.0, '#ffc46a', 6.8, 42],
      [0, 4.6, -37.2, '#ffae50', 3.8, 32],
      [0, 6.6, 0.0, '#ffaa42', 5.5, 18]
    ];
    for (let i = 0; i < courtLights.length; i++) {
      const [lx, ly, lz, hex, intensity, dist] = courtLights[i];
      const pl = new THREE.PointLight(hex, intensity, dist, 1.45);
      pl.position.set(lx, ly, lz);
      pl.name = `VanMieuCourtyardWarmLight_${i + 1}`;
      this.scene.add(pl);
    }

    // Subtle volumetric sun shafts pouring through Đại Trung Môn archway toward Khuê Văn Các
    const shaftParts: THREE.BufferGeometry[] = [];
    const shaftSpecs = [
      { x: -1.1, y: 4.3, z: 40.5, rx: 1.06, ry: -0.22, w: 3.4, len: 24 },
      { x: 0.2, y: 4.6, z: 39.2, rx: 1.04, ry: -0.18, w: 4.0, len: 26 },
      { x: 1.4, y: 4.2, z: 41.0, rx: 1.08, ry: -0.24, w: 3.2, len: 22 }
    ];
    for (const s of shaftSpecs) {
      const g = new THREE.PlaneGeometry(s.w, s.len);
      const count = g.attributes.position.count;
      const cols = new Float32Array(count * 3);
      for (let vi = 0; vi < count; vi++) {
        // Subtle warm golden tint for additive shaft glow
        cols[vi * 3] = 0.32;
        cols[vi * 3 + 1] = 0.21;
        cols[vi * 3 + 2] = 0.08;
      }
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      g.rotateX(s.rx);
      g.rotateY(s.ry);
      g.translate(s.x, s.y, s.z);
      shaftParts.push(g);
    }
    if (this.sharedShaders?.warmLightPool) {
      const shaftMesh = new THREE.Mesh(mergeNormalized(shaftParts), this.sharedShaders.warmLightPool.material);
      shaftMesh.name = 'DaiTrungMonGoldenSunShafts';
      shaftMesh.renderOrder = 3;
      this.scene.add(shaftMesh);
    }
  }

  /**
   * Builds realistic Mù Cang Chải / Hoàng Su Phì terraced rice fields on the western slopes
   * (x in [-310, -112], z in [-112, -14]): instanced multi-stage ripening rice tufts with
   * 3 crossing arched blades + gracefully drooping golden grain panicles (*bông lúa trĩu hạt*),
   * organic curved mud-brown bund lips (*bờ ruộng*), shallow sky-reflecting flooded terrace strips,
   * stilt watch huts (*chòi gác ruộng*), bamboo waterwheel, ridge pines, farmers & water buffaloes.
   */
  private buildSapaRiceTerraces(pbr: ReturnType<typeof this.createPbrAssets>): void {
    const group = new THREE.Group();
    group.name = 'SapaTerracedRiceFields';

    const riceCount = 26000;
    const stalkParts: THREE.BufferGeometry[] = [];

    // Helper: slender 4-segment arching rice culm + drooping golden grain panicle (*bông lúa trĩu hạt*)
    // Vertex colors are in linear RGB: deep olive-ochre base -> warm golden stalk -> radiant sunlit gold panicle
    const makeCulmWithPanicle = (
      offsetX: number,
      offsetZ: number,
      height: number,
      droopDist: number,
      yaw: number,
      leanRad: number
    ) => {
      // 4 cross-section stations along the arching culm & drooping panicle (5 triangles, saves ~2 tris/culm)
      const w0 = 0.017;
      const w1 = 0.013;
      const w2 = 0.028; // plump golden grain head
      const y1 = height * 0.56;
      const y2 = height * 0.94;
      const y3 = height * 0.66; // heavy panicle drooping downward
      const z1 = droopDist * 0.24;
      const z2 = droopDist * 0.74;
      const z3 = droopDist * 1.04;

      const positions = new Float32Array([
        -w0, 0.0, 0.0,
        w0, 0.0, 0.0,
        -w1, y1, z1,
        w1, y1, z1,
        -w2, y2, z2,
        w2, y2, z2,
        0.0, y3, z3
      ]);
      const uvs = new Float32Array([
        0, 0, 1, 0,
        0, 0.45, 1, 0.45,
        0, 0.85, 1, 0.85,
        0.5, 1.0
      ]);
      // Linear RGB gradient: deep olive-ochre base -> rich golden stalk -> luminous sunlit Mù Cang Chải gold panicle
      const colors = new Float32Array([
        0.08, 0.09, 0.004,
        0.08, 0.09, 0.004,
        0.64, 0.40, 0.003,
        0.64, 0.40, 0.003,
        1.00, 0.74, 0.008,
        1.00, 0.74, 0.008,
        1.00, 0.66, 0.005
      ]);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      g.setIndex([
        0, 1, 2, 1, 3, 2,
        2, 3, 4, 3, 5, 4,
        4, 5, 6
      ]);
      g.rotateX(leanRad);
      g.rotateY(yaw);
      g.translate(offsetX, 0, offsetZ);
      g.computeVertexNormals();
      return g;
    };

    // Helper: slender 3-segment arching rice leaf blade (5 triangles)
    const makeSlenderBlade = (
      offsetX: number,
      offsetZ: number,
      width: number,
      height: number,
      droopZ: number,
      yaw: number,
      leanRad: number
    ) => {
      const hw0 = width * 0.5;
      const hw1 = width * 0.38;
      const hw2 = width * 0.20;
      const y1 = height * 0.42;
      const y2 = height * 0.82;
      const y3 = height * 0.72;
      const z1 = droopZ * 0.20;
      const z2 = droopZ * 0.64;
      const z3 = droopZ;
      const positions = new Float32Array([
        -hw0, 0.0, 0.0,
        hw0, 0.0, 0.0,
        -hw1, y1, z1,
        hw1, y1, z1,
        -hw2, y2, z2,
        hw2, y2, z2,
        0.0, y3, z3
      ]);
      const uvs = new Float32Array([
        0, 0, 1, 0,
        0, 0.42, 1, 0.42,
        0, 0.78, 1, 0.78,
        0.5, 1.0
      ]);
      const colors = new Float32Array([
        0.07, 0.09, 0.004,
        0.07, 0.09, 0.004,
        0.42, 0.32, 0.004,
        0.42, 0.32, 0.004,
        0.78, 0.52, 0.005,
        0.78, 0.52, 0.005,
        0.94, 0.64, 0.008
      ]);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      g.setIndex([
        0, 1, 2, 1, 3, 2,
        2, 3, 4, 3, 5, 4,
        4, 5, 6
      ]);
      g.rotateX(leanRad);
      g.rotateY(yaw);
      g.translate(offsetX, 0, offsetZ);
      g.computeVertexNormals();
      return g;
    };

    // Build a lush, GPU-efficient 2-culm arching rice clump with drooping golden panicles (10 tris/clump)
    const clumpRand = mulberry32(881122);
    for (let c = 0; c < 2; c++) {
      const ang = (c / 2) * Math.PI * 2 + (clumpRand() - 0.5) * 0.55;
      const rad = 0.08 + clumpRand() * 0.24;
      const ox = Math.cos(ang) * rad;
      const oz = Math.sin(ang) * rad;
      const h = 0.80 + clumpRand() * 0.26;
      const droop = 0.34 + clumpRand() * 0.18;
      const lean = 0.12 + clumpRand() * 0.18;
      stalkParts.push(makeCulmWithPanicle(ox, oz, h, droop, ang + (clumpRand() - 0.5) * 0.5, lean));
    }

    const riceGeo = mergeNormalized(stalkParts);
    const riceWindU = { uTime: { value: 0.0 }, uWindSpeed: { value: 2.0 } };
    this.foliageWindUniforms.push(riceWindU);
    const riceMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      roughnessMap: pbr.timber.roughnessMap,
      emissive: '#5e4000',
      emissiveIntensity: 0.24,
      roughness: 0.86,
      side: THREE.DoubleSide
    });
    riceMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = riceWindU.uTime;
      shader.uniforms.uWindSpeed = riceWindU.uWindSpeed;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           uniform float uWindSpeed;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float hTip = clamp(position.y / 0.82, 0.0, 1.0);
           vec3 instP = vec3(0.0);
           #ifdef USE_INSTANCING
           instP = vec3(instanceMatrix[3].xyz);
           #endif
           float wave = sin(instP.x * 0.16 + instP.z * 0.14 - uTime * (1.25 + uWindSpeed * 0.45));
           float gust = cos(instP.x * 0.07 - instP.z * 0.19 - uTime * 1.35);
           transformed.x += (wave * 0.14 + gust * 0.05) * hTip * hTip;
           transformed.z += cos(instP.z * 0.20 - uTime * 1.4) * 0.09 * hTip * hTip;`
        );
    };
    this.extraMaterials.push(riceMat);

    const riceMesh = new THREE.InstancedMesh(riceGeo, riceMat, riceCount);
    riceMesh.name = 'InstancedSapaRiceStalks';

    const rand = mulberry32(445566);
    const dummy = this.tmpMat;
    const pos = this.tmpPos;
    const quat = this.tmpQuat;
    const euler = this.tmpEuler;
    const scale = this.tmpScale;
    const col = new THREE.Color();
    let placed = 0;

    // Stratified dense coverage across the ENTIRE terrace tread between bunds (frac in [0.80, 1.00) U [0.00, 0.64]),
    // leaving only the crisp dark brown bund lip at [0.65, 0.78] bare!
    // Outer loop over rowsPerTread so even lower foliageDensityScale keeps every terrace evenly covered.
    const rowsPerTread = 5;
    const zMin = -112.0;
    const zMax = -14.0;
    const zSteps = 52;
    const zStepSize = (zMax - zMin) / zSteps;
    const rowOrder = [0, 3, 1, 4, 2];

    for (const ri of rowOrder) {
      if (placed >= riceCount) break;
      for (let stepIdx = 0; stepIdx <= 21 && placed < riceCount; stepIdx++) {
        for (let zi = 0; zi < zSteps && placed < riceCount; zi++) {
          const rz = zMin + (zi + rand()) * zStepSize;
          const contour =
            8.0 * Math.sin(rz * 0.024 + 0.4) +
            4.5 * Math.cos(rz * 0.013 - 0.8) +
            1.8 * Math.sin(rz * 0.058 + 1.2);
          const treadT = clamp01((ri + 0.5) / rowsPerTread + (rand() - 0.5) * 0.09);
          const fracUnwrapped = 0.80 + treadT * 0.84; // [0.80, 1.64] -> wraps cleanly around bund [0.65, 0.78]
          const distUp = (stepIdx + fracUnwrapped) * 9.0;
          const rx = -116.0 + contour * 0.65 - distUp;
          if (rx < -310.0 || rx > -112.0) continue;
          if (this.isInsideExclusionCircle(rx, rz, 2.0)) continue;

          const ry = getVietnamHeritageHeight(rx, rz);
          if (ry < 1.8 || ry > 44.0) continue;

          const scXZ = 2.85 + rand() * 0.80;
          const scY = 1.32 + rand() * 0.45;
          pos.set(rx, ry - 0.06, rz);
          euler.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
          quat.setFromEuler(euler);
          scale.set(scXZ, scY, scXZ);
          dummy.compose(pos, quat, scale);
          riceMesh.setMatrixAt(placed, dummy);

          // Rich Mù Cang Chải golden harvest tint modulation (multiplied with linear golden vertex colors)
          const patchNoise = 0.5 + 0.5 * Math.sin(rx * 0.038 + rz * 0.031 + stepIdx * 0.7);
          const ripeness = clamp01(((stepIdx * 0.618 + 0.17) % 1.0) * 0.55 + patchNoise * 0.45);
          const lum = 0.90 + rand() * 0.24;
          if (ripeness < 0.16) {
            // Subtle sunlit chartreuse-gold accent
            col.setRGB(0.84 * lum, 0.96 * lum, 0.38 * lum);
          } else if (ripeness < 0.52) {
            // Warm golden-amber harvest rice
            col.setRGB(1.0 * lum, 0.88 * lum, 0.42 * lum);
          } else {
            // Radiant sunlit Mù Cang Chải golden yellow
            col.setRGB(1.0 * lum, 0.97 * lum, 0.50 * lum);
          }
          riceMesh.setColorAt(placed, col);
          placed++;
        }
      }
    }
    this.worldRuntime.registerScalableFoliage(riceMesh, placed);
    riceMesh.count = Math.max(
      1,
      Math.round(placed * this.worldRuntime.getQualitySettings().foliageDensityScale)
    );
    riceMesh.instanceMatrix.needsUpdate = true;
    if (riceMesh.instanceColor) riceMesh.instanceColor.needsUpdate = true;
    group.add(riceMesh);

    // 1b. Organic 3D Curved Mud-Brown Terrace Bund Lips (*bờ ruộng*) & Shallow Sky-Reflecting Flooded Terrace Water Strips
    const bundParts: THREE.BufferGeometry[] = [];
    const waterStripParts: THREE.BufferGeometry[] = [];
    const buildTerraceRibbon = (
      stepIdx: number,
      fracInner: number,
      fracOuter: number,
      yLift: number,
      zSegs: number,
      zMin: number,
      zMax: number,
      isBund: boolean
    ) => {
      const verts: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      for (let zi = 0; zi <= zSegs; zi++) {
        const tz = zi / zSegs;
        const rz = zMin + tz * (zMax - zMin);
        const contour =
          8.0 * Math.sin(rz * 0.024 + 0.4) +
          4.5 * Math.cos(rz * 0.013 - 0.8) +
          1.8 * Math.sin(rz * 0.058 + 1.2);
        const xInner = -116.0 + contour * 0.65 - (stepIdx + fracInner) * 9.0;
        const xOuter = -116.0 + contour * 0.65 - (stepIdx + fracOuter) * 9.0;
        const rimUndul = isBund ? 0.08 * Math.sin(rz * 0.16 + stepIdx * 2.1) : 0.0;
        const yIn = getVietnamHeritageHeight(xInner, rz) + yLift + rimUndul;
        const yOut = getVietnamHeritageHeight(xOuter, rz) + (isBund ? yLift * 0.45 : yLift) + rimUndul;
        verts.push(xInner, yIn, rz, xOuter, yOut, rz);
        uvs.push(0, tz * 8, 1, tz * 8);
        if (zi < zSegs) {
          const base = zi * 2;
          indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(indices);
      g.computeVertexNormals();
      return g;
    };

    for (let stepIdx = 1; stepIdx <= 14; stepIdx++) {
      // Curved earthy reddish-brown & olive bund lip along terrace rim (no grey canal water cuts)
      bundParts.push(buildTerraceRibbon(stepIdx, 0.65, 0.78, 0.16, 24, -104, -22, true));
    }
    if (bundParts.length > 0) {
      const bundMat = new THREE.MeshStandardMaterial({
        color: '#462d18',
        roughness: 0.94,
        metalness: 0.02
      });
      this.extraMaterials.push(bundMat);
      const bundMesh = new THREE.Mesh(mergeNormalized(bundParts), bundMat);
      bundMesh.name = 'SapaTerraceBundLips';
      bundMesh.receiveShadow = true;
      group.add(bundMesh);
    }

    // 2. FIX MCC-02: Two Authentic Rectangular Stilt Rice-Field Watch Huts (3.4m × 2.2m on 6 slender stilts, 0.75m open veranda, tightly closed weathered silver-grey plank walls & shaggy overhanging thatch roof — ref 76!)
    const shared = this.sharedMaterials!;
    const woodMat = new THREE.MeshStandardMaterial({
      color: '#7b6b58',
      map: pbr.timber.map,
      normalMap: pbr.timber.normalMap,
      roughness: 0.88
    });
    this.extraMaterials.push(woodMat);
    const thatchMat = shared.thatchFiber ?? shared.ochreSand ?? shared.stone;
    const streamRockMat = shared.granite;

    const woodParts: THREE.BufferGeometry[] = [];
    const roofParts: THREE.BufferGeometry[] = [];
    const streamRockParts: THREE.BufferGeometry[] = [];
    for (const [hx, hz] of [
      [-162, -46],
      [-226, -24]
    ]) {
      const hy = getVietnamHeritageHeight(hx, hz);
      this.exclusionCircles.push({ x: hx, z: hz, r: 5.0 });
      // 6 Slender wooden stilts (3 along X × 2 along Z) with under-floor tie beams
      for (const ox of [-1.55, 0.0, 1.55]) {
        for (const oz of [-1.02, 1.02]) {
          const cornerGround = getVietnamHeritageHeight(hx + ox, hz + oz);
          const postBottom = cornerGround - 1.2;
          const postTop = hy + 3.05;
          const postH = postTop - postBottom;
          const post = new THREE.CylinderGeometry(0.072, 0.088, postH, 7);
          post.translate(hx + ox, postBottom + postH * 0.5, hz + oz);
          woodParts.push(post);
        }
        const xBeam = new THREE.BoxGeometry(0.11, 0.13, 2.25);
        xBeam.translate(hx + ox, hy + 1.48, hz);
        woodParts.push(xBeam);
      }
      // Elevated rectangular floor (3.4m × 2.2m) with 0.75m open front veranda at +X
      const floor = new THREE.BoxGeometry(3.45, 0.14, 2.25);
      floor.translate(hx, hy + 1.60, hz);
      woodParts.push(floor);

      // Overhanging shaggy 2-slope thatch gable roof (0.65m eave overhang + ridge bamboo clamp)
      const gableRoof = createGableRoofGeometry(4.65, 3.55, 1.48, 0.28, 'x');
      gableRoof.translate(hx, hy + 2.96, hz);
      roofParts.push(gableRoof);
      const ridgeClamp = new THREE.CylinderGeometry(0.055, 0.055, 4.7, 6);
      ridgeClamp.rotateZ(Math.PI * 0.5);
      ridgeClamp.translate(hx, hy + 4.46, hz);
      woodParts.push(ridgeClamp);

      // Tightly closed 4-sided vertical weathered plank walls (room x in [-1.55 .. +0.85], open 0.75m veranda at +X, single 0.75×1.45m entry door!)
      const roomBack = new THREE.BoxGeometry(0.10, 1.48, 2.12);
      roomBack.translate(hx - 1.55, hy + 2.34, hz);
      const roomNorth = new THREE.BoxGeometry(2.42, 1.48, 0.10);
      roomNorth.translate(hx - 0.35, hy + 2.34, hz - 1.02);
      const roomSouth = new THREE.BoxGeometry(2.42, 1.48, 0.10);
      roomSouth.translate(hx - 0.35, hy + 2.34, hz + 1.02);
      // Front wall flanking the 0.75m doorway opening
      const frontL = new THREE.BoxGeometry(0.10, 1.48, 0.68);
      frontL.translate(hx + 0.85, hy + 2.34, hz - 0.72);
      const frontR = new THREE.BoxGeometry(0.10, 1.48, 0.68);
      frontR.translate(hx + 0.85, hy + 2.34, hz + 0.72);
      woodParts.push(roomBack, roomNorth, roomSouth, frontL, frontR);

      // Triangular plank gable infill closing West & East eaves under the gable roof
      const gableInfillShape = new THREE.Shape();
      gableInfillShape.moveTo(-1.12, 0);
      gableInfillShape.lineTo(1.12, 0);
      gableInfillShape.lineTo(0, 1.18);
      gableInfillShape.closePath();
      for (const sx of [-1.55, 0.85]) {
        const gWall = new THREE.ExtrudeGeometry(gableInfillShape, { depth: 0.10, bevelEnabled: false });
        gWall.rotateY(Math.PI * 0.5);
        gWall.translate(hx + sx - 0.05, hy + 3.04, hz);
        woodParts.push(gWall);
      }

      // FIXED Bamboo Access Ladder: rails rotated +0.52 rad so they align cleanly with all 6 rungs (NO X-bug!)
      for (const lz of [-0.32, 0.32]) {
        const rail = new THREE.CylinderGeometry(0.04, 0.05, 1.88, 6);
        rail.rotateZ(0.52);
        rail.translate(hx + 1.74, hy + 0.62, hz + lz);
        woodParts.push(rail);
      }
      for (let rg = 0; rg < 6; rg++) {
        const tR = rg / 5;
        const rung = new THREE.CylinderGeometry(0.025, 0.025, 0.68, 5);
        rung.rotateX(Math.PI * 0.5);
        rung.translate(hx + 2.05 - tR * 0.62, hy + 0.10 + tR * 1.05, hz);
        woodParts.push(rung);
      }
    }

    // Bamboo irrigation spill-pipes (*Ống tre dẫn nước giữa các bậc ruộng*) & terrace stone bund markers
    for (let step = 1; step <= 8; step++) {
      const sx = -125.0 - step * 18.0;
      const sz = -75.0 + (step % 3) * 24.0;
      const sy = getVietnamHeritageHeight(sx, sz);
      const pipe = new THREE.CylinderGeometry(0.065, 0.075, 2.2, 6);
      pipe.rotateZ(1.22);
      pipe.translate(sx + 0.6, sy + 0.35, sz);
      const stake = new THREE.CylinderGeometry(0.05, 0.06, 1.1, 5);
      stake.translate(sx + 0.2, sy + 0.2, sz);
      woodParts.push(pipe, stake);
    }

    // 3. Bamboo Waterwheel (*Cọn nước Tây Bắc*) + Trestle-Supported 9.5m Aqueduct Trough + Mountain Stream Bed at (-138, -34)
    const wheelX = -138;
    const wheelZ = -34;
    const wheelY = getVietnamHeritageHeight(wheelX, wheelZ);
    this.exclusionCircles.push({ x: wheelX, z: wheelZ, r: 6.5 });
    for (const wzOff of [-0.65, 0.65]) {
      const aLeg1 = new THREE.CylinderGeometry(0.08, 0.10, 4.2, 6);
      aLeg1.rotateZ(0.28);
      aLeg1.translate(wheelX - 0.55, wheelY + 1.8, wheelZ + wzOff);
      const aLeg2 = new THREE.CylinderGeometry(0.08, 0.10, 4.2, 6);
      aLeg2.rotateZ(-0.28);
      aLeg2.translate(wheelX + 0.55, wheelY + 1.8, wheelZ + wzOff);
      woodParts.push(aLeg1, aLeg2);
    }
    const rim = new THREE.TorusGeometry(3.2, 0.065, 6, 20);
    rim.translate(wheelX, wheelY + 3.4, wheelZ);
    woodParts.push(rim);
    for (let sp = 0; sp < 12; sp++) {
      const sa = (sp / 12) * Math.PI * 2;
      const spoke = new THREE.CylinderGeometry(0.035, 0.04, 6.4, 5);
      spoke.rotateZ(sa);
      spoke.translate(wheelX, wheelY + 3.4, wheelZ);
      const tubeCup = new THREE.CylinderGeometry(0.075, 0.075, 0.62, 6);
      tubeCup.rotateX(Math.PI * 0.5);
      tubeCup.translate(wheelX + Math.cos(sa) * 3.15, wheelY + 3.4 + Math.sin(sa) * 3.15, wheelZ);
      woodParts.push(spoke, tubeCup);
    }
    // Elevated 9.5m bamboo aqueduct trough + 4 Grounded Bamboo A-Frame Support Trestles (ZERO floating!)
    const troughY = wheelY + 5.6;
    const troughZ = wheelZ + 0.6;
    const trough = new THREE.BoxGeometry(9.5, 0.18, 0.34);
    trough.translate(wheelX - 4.5, troughY, troughZ);
    woodParts.push(trough);

    for (const xOff of [-1.2, -3.6, -6.2, -8.8]) {
      const tx = wheelX + xOff;
      const tGround = getVietnamHeritageHeight(tx, troughZ);
      const tBot = tGround - 0.55;
      const tTop = troughY - 0.08;
      const tH = Math.max(1.2, tTop - tBot);
      const splayRad = 0.20;
      const legLen = tH / Math.cos(splayRad);
      const zSpread = tH * Math.tan(splayRad) * 0.5;
      for (const side of [-1, 1]) {
        const leg = new THREE.CylinderGeometry(0.055, 0.072, legLen, 6);
        leg.rotateX(-side * splayRad);
        leg.translate(tx, (tTop + tBot) * 0.5, troughZ + side * zSpread);
        woodParts.push(leg);
      }
      // Horizontal cradle peg & mid cross-brace tying each A-frame trestle
      const cradle = new THREE.CylinderGeometry(0.045, 0.045, 0.85, 5);
      cradle.rotateX(Math.PI * 0.5);
      cradle.translate(tx, tTop - 0.06, troughZ);
      const midBrace = new THREE.CylinderGeometry(0.038, 0.038, zSpread * 2.2, 5);
      midBrace.rotateX(Math.PI * 0.5);
      midBrace.translate(tx, (tTop + tBot) * 0.5, troughZ);
      woodParts.push(cradle, midBrace);
    }

    // Winding 20m mountain stream bed & mossy river boulders flowing beneath the bamboo waterwheel
    const streamGeo = new THREE.PlaneGeometry(3.4, 20.0, 4, 22);
    streamGeo.rotateX(-Math.PI * 0.5);
    const sPos = streamGeo.attributes.position;
    for (let vi = 0; vi < sPos.count; vi++) {
      const sx = wheelX + sPos.getX(vi) + Math.sin(sPos.getZ(vi) * 0.28) * 1.15;
      const sz = wheelZ + sPos.getZ(vi);
      sPos.setXYZ(vi, sx, getVietnamHeritageHeight(sx, sz) + 0.14, sz);
    }
    streamGeo.computeVertexNormals();
    const streamMat = new THREE.MeshStandardMaterial({
      color: '#347d85',
      roughness: 0.10,
      metalness: 0.42
    });
    this.extraMaterials.push(streamMat);
    const streamMesh = new THREE.Mesh(streamGeo, streamMat);
    streamMesh.receiveShadow = true;
    group.add(streamMesh);
    if (waterStripParts.length > 0) {
      const floodedWaterMesh = new THREE.Mesh(mergeNormalized(waterStripParts), streamMat);
      floodedWaterMesh.name = 'SapaFloodedTerraceWaterStrips';
      floodedWaterMesh.receiveShadow = true;
      group.add(floodedWaterMesh);
    }

    for (let rb = 0; rb < 26; rb++) {
      const side = rb % 2 === 0 ? -1 : 1;
      const rz = wheelZ - 9.2 + rb * 0.74;
      const rx = wheelX + Math.sin((rz - wheelZ) * 0.28) * 1.15 + side * (1.55 + (rb % 3) * 0.24);
      const rock = createSculptedRockGeometry(920 + rb * 13, 0.58, 0.34, 0.50, 1);
      rock.translate(rx, getVietnamHeritageHeight(rx, rz) + 0.08, rz);
      streamRockParts.push(rock);
    }
    // Mid-ground West Valley sculpted mossy boulders & foothill fern clusters (breaking up smooth plain between Hoàng Thành West, Sapa & Đền Hùng)
    const valleyFoliageParts: THREE.BufferGeometry[] = [];
    const pushLeafTuft = (vx: number, vy: number, vz: number, rad: number, tiltYaw: number, hex: string, isPineCrown = false) => {
      const c = new THREE.Color(hex);
      const cardCount = isPineCrown ? 5 : 3;
      for (let b = 0; b < cardCount; b++) {
        const isCap = isPineCrown && b === 4;
        const card = new THREE.PlaneGeometry(rad * (isCap ? 1.55 : 1.45), rad * (isCap ? 1.55 : 1.15));
        if (isCap) {
          card.rotateX(Math.PI * 0.42);
          card.rotateY(tiltYaw);
        } else {
          card.rotateX((b % 2 === 0 ? 1 : -1) * 0.36);
          card.rotateY(tiltYaw + (b / (isPineCrown ? 4 : 3)) * Math.PI);
        }
        card.translate(vx, vy + rad * (isPineCrown ? 0.12 : 0.38), vz);
        const cnt = card.attributes.position.count;
        const arr = new Float32Array(cnt * 3);
        for (let k = 0; k < cnt; k++) {
          arr[k * 3] = c.r;
          arr[k * 3 + 1] = c.g;
          arr[k * 3 + 2] = c.b;
        }
        card.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
        valleyFoliageParts.push(card);
      }
    };
    const vRand = mulberry32(991177);
    for (let vb = 0; vb < 34; vb++) {
      const vx = -126 + vRand() * 68;
      const vz = -114 + vRand() * 90;
      if (this.isInsideArchitecturalFootprint(vx, vz, 5.0) || this.isInsideExclusionCircle(vx, vz, 3.8)) continue;
      const vy = getVietnamHeritageHeight(vx, vz);
      const sc = 0.65 + vRand() * 0.95;
      const bRock = createSculptedRockGeometry(2400 + vb * 17, 1.15 * sc, 0.62 * sc, 0.92 * sc, 1);
      bRock.translate(vx, vy + 0.10 * sc, vz);
      streamRockParts.push(bRock);
    }
    for (let vf = 0; vf < 120; vf++) {
      const fx = -130 + vRand() * 72;
      const fz = -116 + vRand() * 94;
      if (this.isInsideArchitecturalFootprint(fx, fz, 4.2) || this.isInsideExclusionCircle(fx, fz, 3.2)) continue;
      const fy = getVietnamHeritageHeight(fx, fz);
      pushLeafTuft(fx, fy, fz, 0.85 + vRand() * 0.75, vRand() * Math.PI, vf % 3 === 0 ? '#3d702a' : vf % 2 === 0 ? '#2b5822' : '#4e7c30');
    }
    if (streamRockParts.length > 0) {
      const srMesh = new THREE.Mesh(mergeNormalized(streamRockParts), streamRockMat);
      srMesh.receiveShadow = true;
      group.add(srMesh);
    }

    // Organic Multi-Tier Leaf-Atlas Highland Pines (*Thông Tây Bắc / Sa Mộc*) framing ONLY outer terrace margins (keeping golden rice ribbons 100% unobstructed!)
    const pineSpecs: Array<[number, number, number]> = [
      // North perimeter treeline (z <= -104)
      [-124, -108, 1.05], [-152, -110, 1.18], [-186, -108, 1.24], [-222, -110, 1.15],
      [-262, -108, 1.30], [-294, -104, 1.22], [-138, -114, 1.12], [-204, -115, 1.22],
      // South perimeter treeline (z >= -18)
      [-136, -18, 1.04], [-172, -16, 1.12], [-216, -18, 1.18], [-258, -16, 1.25], [-298, -18, 1.18],
      // Far-west summit ridge framing (x <= -298)
      [-302, -36, 1.22], [-306, -54, 1.24], [-304, -72, 1.28], [-300, -90, 1.24],
      // East foothill margin clusters (x >= -112)
      [-110, -64, 0.98], [-108, -86, 1.10], [-110, -38, 1.06]
    ];
    for (let p = 0; p < pineSpecs.length; p++) {
      let [px, pz, psc] = pineSpecs[p];
      if (this.isInsideExclusionCircle(px, pz, 4.5)) {
        px += (p % 2 === 0 ? 5.5 : -5.5);
      }
      const py = getVietnamHeritageHeight(px, pz);
      const treeH = 7.4 * psc;
      const leanX = ((p % 5) - 2) * 0.035;
      const trunk = new THREE.CylinderGeometry(0.08 * psc, 0.19 * psc, treeH, 6);
      trunk.rotateZ(leanX);
      trunk.translate(px, py + treeH * 0.5 - 0.20, pz);
      woodParts.push(trunk);
      // 6 dense overlapping leaf-atlas bough whorls + spreading lower limbs (lush Thông Tây Bắc silhouette!)
      for (let tier = 0; tier < 6; tier++) {
        const tf = tier / 5;
        const ty = py + treeH * (0.34 + tf * 0.68);
        const rad = THREE.MathUtils.lerp(4.0, 1.75, tf) * psc;
        const hex = tier >= 4 ? '#3b6c2e' : tier % 2 === 0 ? '#234c24' : '#2d5c28';
        pushLeafTuft(px - leanX * tf * 2.0, ty, pz, rad, p * 0.8 + tier * 0.7, hex, true);
        if (tier < 3) {
          for (let b = 0; b < 4; b++) {
            const bAng = p * 1.4 + tier * 1.9 + (b / 4) * Math.PI * 2;
            const bLen = rad * 0.52;
            const br = new THREE.CylinderGeometry(0.045 * psc, 0.08 * psc, bLen, 4);
            br.translate(0, bLen * 0.5, 0);
            br.rotateZ(1.02);
            br.rotateY(bAng);
            br.translate(px, ty - 0.22, pz);
            woodParts.push(br);
            pushLeafTuft(
              px + Math.cos(bAng) * rad * 0.54,
              ty + 0.08,
              pz + Math.sin(bAng) * rad * 0.54,
              rad * 0.72,
              bAng,
              hex,
              true
            );
          }
        }
      }
    }
    const highlandFoliageMat = new THREE.MeshStandardMaterial({
      map: pbr.leafAtlas,
      alphaTest: 0.42,
      vertexColors: true,
      roughness: 0.74,
      side: THREE.DoubleSide
    });
    this.extraMaterials.push(highlandFoliageMat);
    const highlandFoliageMesh = new THREE.Mesh(mergeNormalized(valleyFoliageParts), highlandFoliageMat);
    highlandFoliageMesh.castShadow = true;
    highlandFoliageMesh.receiveShadow = true;
    group.add(highlandFoliageMesh);

    const farmerParts: THREE.BufferGeometry[] = [];
    const paintFarmer = (g: THREE.BufferGeometry, hex: string) => {
      const c = new THREE.Color(hex);
      const n = g.attributes.position.count;
      const arr = new Float32Array(n * 3);
      for (let vi = 0; vi < n; vi++) { arr[vi * 3] = c.r; arr[vi * 3 + 1] = c.g; arr[vi * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      farmerParts.push(g);
    };
    for (const [fx, fz] of [[-148, -32], [-172, -52], [-194, -22], [-216, -46], [-242, -35], [-164, -18]]) {
      const fy = getVietnamHeritageHeight(fx, fz);
      paintFarmer(new THREE.CylinderGeometry(0.14, 0.20, 1.15, 5).translate(fx, fy + 0.58, fz), '#243554');
      paintFarmer(new THREE.SphereGeometry(0.14, 5, 4).translate(fx, fy + 1.28, fz), '#c42828');
      paintFarmer(new THREE.ConeGeometry(0.32, 0.16, 7).translate(fx, fy + 1.44, fz), '#e6d39c');
    }
    const farmerMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughnessMap: pbr.timber.roughnessMap,
      roughness: 0.78
    });
    this.extraMaterials.push(farmerMat);
    group.add(new THREE.Mesh(mergeNormalized(farmerParts), farmerMat));

    // 4. Three Sculpted Highland Water Buffalo Silhouettes grazing on lower terraces
    const buffaloParts: THREE.BufferGeometry[] = [];
    for (const [bx, bz, byaw] of [
      [-144, -52, 0.45],
      [-178, -38, -0.82],
      [-205, -28, 1.15]
    ]) {
      const by = getVietnamHeritageHeight(bx, bz);
      const body = new THREE.SphereGeometry(0.68, 8, 6);
      body.scale(0.85, 0.92, 1.65);
      body.translate(0, 1.05, 0);
      const neck = new THREE.BoxGeometry(0.45, 0.48, 0.68);
      neck.translate(0, 1.18, 0.95);
      const horn = new THREE.TorusGeometry(0.44, 0.055, 5, 10, Math.PI);
      horn.rotateX(Math.PI * 0.45);
      horn.translate(0, 1.38, 1.18);
      const bParts: THREE.BufferGeometry[] = [body, neck, horn];
      for (const sx of [-0.28, 0.28]) {
        for (const sz of [-0.55, 0.55]) {
          const leg = new THREE.CylinderGeometry(0.09, 0.08, 0.95, 6);
          leg.translate(sx, 0.46, sz);
          bParts.push(leg);
        }
      }
      for (const gp of bParts) {
        gp.rotateY(byaw);
        gp.translate(bx, by, bz);
        buffaloParts.push(gp);
      }
    }
    const buffaloMat = new THREE.MeshStandardMaterial({ color: '#38383d', roughness: 0.85 });
    this.extraMaterials.push(buffaloMat);
    const buffaloMesh = new THREE.Mesh(mergeNormalized(buffaloParts), buffaloMat);
    buffaloMesh.castShadow = true;
    group.add(buffaloMesh);

    const hutsWood = new THREE.Mesh(mergeNormalized(woodParts), woodMat);
    hutsWood.castShadow = true;
    group.add(hutsWood);

    const hutsRoof = new THREE.Mesh(mergeNormalized(roofParts), thatchMat);
    hutsRoof.castShadow = true;
    group.add(hutsRoof);

    this.scene.add(group);
  }

  /**
   * Builds swaying Instanced Bamboo Groves (*Lũy tre làng*) scattered across the 2200m map.
   */
  private buildBambooGroves(
    pbr: ReturnType<typeof this.createPbrAssets>,
    windDir2D: THREE.Vector2
  ): void {
    const group = new THREE.Group();
    group.name = 'VietnameseBambooGroves';

    const groveCenters: Array<[number, number, number]> = [
      [98, -16, 24],
      [121, -8, 26],
      [94, 56, 24],
      [135, 10, 26],
      [134, 38, 22],
      [122, 54, 20],
      // Outer NW & NE Văn Miếu park flanks (closing bare lawn voids in top-down)
      [-58, -22, 20],
      [-74, -46, 22],
      [-88, 6, 20],
      [-44, -52, 20],
      [-64, -60, 22],
      [-84, -22, 20],
      [-46, -14, 18],
      [54, -46, 20],
      [76, -54, 22],
      [104, -44, 20],
      [42, -56, 20],
      [62, -24, 20],
      [88, -36, 22],
      [74, -64, 20],
      [-78, 52, 22],
      [-86, 86, 24],
      [48, 84, 24],
      [-105, -72, 22],
      [112, -62, 22],
      [-115, -110, 20],
      [148, -98, 22],
      [-245, 36, 22],
      [235, 42, 22],
      [-168, 140, 22],
      [172, 145, 22],
      [-185, 295, 20],
      [165, 310, 20],
      [-295, 225, 20],
      [310, 205, 20],
      [-132, 392, 18],
      [115, 388, 18],
      [258, -120, 20],
      [-265, -185, 20],
      [265, -175, 20],
      [-480, -85, 22],
      [-495, 240, 22],
      [-460, 380, 20],
      [485, -180, 22],
      [490, 120, 22],
      [510, 320, 20],
      [560, -25, 22],
      [-515, -305, 20],
      [480, 390, 20],
      [880, 220, 22]
    ];

    // Authentic Vietnamese village bamboo culm (*thân tre làng Bắc Bộ*) with realistic internodes & swollen nodal rings
    const culmPoints: THREE.Vector2[] = [new THREE.Vector2(0.082, 0.0)];
    for (let s = 0; s < 2; s++) {
      const yNode = (s + 1) * 3.85;
      const t = (s + 1) / 2;
      const rStem = 0.076 * (1.0 - t * 0.52);
      culmPoints.push(new THREE.Vector2(rStem, yNode - 0.08));
      // Swollen nodal ring (*đốt tre có mấu rõ*)
      culmPoints.push(new THREE.Vector2(rStem + 0.012, yNode));
    }
    culmPoints.push(new THREE.Vector2(0.018, 9.35));
    const culmGeo = new THREE.LatheGeometry(culmPoints, 4);

    // Multi-tier lateral branchlet plumes with fine lanceolate leaf cards (true botanical scale)
    const leafClusterParts: THREE.BufferGeometry[] = [];
    const branchTiers = [
      { y: 3.8, span: 1.05, rot: 0.3 },
      { y: 6.2, span: 1.35, rot: 1.9 },
      { y: 8.6, span: 1.15, rot: 3.4 }
    ];
    for (const tier of branchTiers) {
      for (let b = 0; b < 2; b++) {
        const ang = tier.rot + (b / 2) * Math.PI * 2;
        const bLen = tier.span * (0.85 + (b % 2) * 0.3);
        // Small botanical leaf card (0.55m x 0.38m)
        const card = new THREE.PlaneGeometry(0.55, 0.38);
        card.rotateX(-0.30);
        card.rotateY(ang);
        card.translate(Math.cos(ang) * bLen * 0.62, tier.y, Math.sin(ang) * bLen * 0.62);
        leafClusterParts.push(card);
      }
    }
    const leafGeo = mergeNormalized(leafClusterParts);

    const windUniforms = {
      uTime: { value: 0.0 },
      uWindSpeed: { value: this.currentConfig?.wind?.speed ?? 2.0 },
      uWindDir: { value: windDir2D.clone() }
    };
    this.foliageWindUniforms.push(windUniforms);

    const attachBambooSway = (mat: THREE.MeshStandardMaterial) => {
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = windUniforms.uTime;
        shader.uniforms.uWindSpeed = windUniforms.uWindSpeed;
        shader.uniforms.uWindDir = windUniforms.uWindDir;
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
             uniform float uTime;
             uniform float uWindSpeed;
             uniform vec2 uWindDir;`
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
             float swayH = clamp(position.y / 9.2, 0.0, 1.0);
             vec3 instOrigin = vec3(0.0);
             #ifdef USE_INSTANCING
             instOrigin = vec3(instanceMatrix[3].xyz);
             #endif
             float ph = dot(instOrigin.xz, vec2(0.18, 0.23)) - uTime * (uWindSpeed * 0.85);
             float bend = sin(ph) * 0.34 * swayH * swayH;
             transformed.xz += uWindDir * bend;`
          );
      };
    };

    const bambooCulmMat = new THREE.MeshStandardMaterial({
      color: '#6d9934',
      roughness: 0.52
    });
    attachBambooSway(bambooCulmMat);

    const bambooLeafMat = new THREE.MeshStandardMaterial({
      color: '#467a29',
      map: pbr.leafAtlas,
      alphaTest: 0.42,
      roughness: 0.70,
      side: THREE.DoubleSide
    });
    attachBambooSway(bambooLeafMat);
    this.extraMaterials.push(bambooCulmMat, bambooLeafMat);

    const totalCulms = groveCenters.reduce((acc, g) => acc + g[2], 0);
    const culmMesh = new THREE.InstancedMesh(culmGeo, bambooCulmMat, totalCulms);
    culmMesh.name = 'InstancedBambooCulms';
    culmMesh.castShadow = true;

    const leafMesh = new THREE.InstancedMesh(leafGeo, bambooLeafMat, totalCulms);
    leafMesh.name = 'InstancedBambooLeaves';
    leafMesh.castShadow = true;

    const rand = mulberry32(778899);
    const dummy = this.tmpMat;
    const pos = this.tmpPos;
    const quat = this.tmpQuat;
    const euler = this.tmpEuler;
    const scale = this.tmpScale;
    const col = new THREE.Color();
    let idx = 0;

    for (const [gx, gz, count] of groveCenters) {
      for (let i = 0; i < count; i++) {
        const ang = rand() * Math.PI * 2;
        // Tight authentic village clump radius (0.35m - 2.5m) forming natural groves
        const r = 0.35 + rand() * 2.15;
        const bx = gx + Math.cos(ang) * r;
        const bz = gz + Math.sin(ang) * r;
        if (this.isInsideArchitecturalFootprint(bx, bz, 4.5)) continue;
        const by = getVietnamHeritageHeight(bx, bz);
        if (by < 0.72 || by > 28.0) continue;

        const sc = 0.88 + rand() * 0.52;
        const tiltX = (rand() - 0.5) * 0.14;
        const tiltZ = (rand() - 0.5) * 0.14;
        pos.set(bx, by - 0.15, bz);
        euler.set(tiltX, rand() * Math.PI * 2, tiltZ);
        quat.setFromEuler(euler);
        scale.set(sc, sc * (0.9 + rand() * 0.35), sc);
        dummy.compose(pos, quat, scale);
        culmMesh.setMatrixAt(idx, dummy);
        leafMesh.setMatrixAt(idx, dummy);

        col.setHSL(0.26 + (rand() - 0.5) * 0.04, 0.52, 0.36 + rand() * 0.12);
        culmMesh.setColorAt(idx, col);
        leafMesh.setColorAt(idx, col);
        idx++;
      }
    }
    this.worldRuntime.registerScalableFoliage(culmMesh, idx);
    this.worldRuntime.registerScalableFoliage(leafMesh, idx);
    const bambooCount = Math.max(
      1,
      Math.round(idx * this.worldRuntime.getQualitySettings().foliageDensityScale)
    );
    culmMesh.count = bambooCount;
    leafMesh.count = bambooCount;
    culmMesh.instanceMatrix.needsUpdate = true;
    leafMesh.instanceMatrix.needsUpdate = true;
    if (culmMesh.instanceColor) culmMesh.instanceColor.needsUpdate = true;
    if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;

    group.add(culmMesh, leafMesh);
    this.scene.add(group);
  }

  /**
   * Builds 292 curated multi-species Vietnamese instanced trees (Cây Đa, Phượng Vĩ, Bằng Lăng,
   * Cây Thông highlands pines, Southern Dừa/palms, and Xà Cừ/Hoa Sữa) plus spawn hero-framing canopies.
   */
  private buildFlameAndBanyanTrees(pbr: ReturnType<typeof this.createPbrAssets>): void {
    const group = new THREE.Group();
    group.name = 'VietnameseFlameAndBanyanTrees';

    const barkMat = this.sharedMaterials!.bark;
    const canopyMat = new THREE.MeshStandardMaterial({
      color: '#346a28',
      map: pbr.leafAtlas,
      alphaTest: 0.44,
      roughness: 0.84,
      metalness: 0.01,
      side: THREE.DoubleSide
    });
    this.canopyLeafMaterial = canopyMat;
    const blossomMat = new THREE.MeshStandardMaterial({
      color: '#4d782c',
      map: pbr.leafAtlas,
      alphaTest: 0.45,
      roughness: 0.82,
      metalness: 0.01,
      side: THREE.DoubleSide
    });
    const banglangMat = new THREE.MeshStandardMaterial({
      color: '#6b5096',
      map: pbr.leafAtlas,
      alphaTest: 0.45,
      roughness: 0.82,
      metalness: 0.01,
      side: THREE.DoubleSide
    });
    const pineMat = new THREE.MeshStandardMaterial({
      color: '#244d2a',
      map: pbr.leafAtlas,
      alphaTest: 0.44,
      roughness: 0.86,
      metalness: 0.01,
      side: THREE.DoubleSide
    });
    const palmMat = new THREE.MeshStandardMaterial({
      color: '#3d782b',
      map: pbr.leafAtlas,
      alphaTest: 0.44,
      roughness: 0.82,
      metalness: 0.01,
      side: THREE.DoubleSide
    });
    this.extraMaterials.push(canopyMat, blossomMat, banglangMat, pineMat, palmMat);

    type TreeSpecies = 'banyan' | 'flame' | 'banglang' | 'pine' | 'palm' | 'xacu';
    interface TreePlacement {
      x: number;
      z: number;
      scale: number;
      species: TreeSpecies;
      isHeroFramed?: boolean;
    }

    const baseCoords: TreePlacement[] = [
      // 6 Hero Spawn Framing Trees along Văn Miếu Forecourt (isHeroFramed bypasses broad circle check)
      { x: -14.8, z: 55.2, scale: 1.45, species: 'flame', isHeroFramed: true },
      { x: 14.8, z: 55.2, scale: 1.45, species: 'flame', isHeroFramed: true },
      { x: -18.5, z: 49.0, scale: 1.48, species: 'banglang', isHeroFramed: true },
      { x: 18.5, z: 49.0, scale: 1.48, species: 'banglang', isHeroFramed: true },
      { x: -16.2, z: 41.2, scale: 1.52, species: 'banyan', isHeroFramed: true },
      { x: 16.2, z: 41.2, scale: 1.52, species: 'banyan', isHeroFramed: true },
      // Curated inner & regional landmarks
      { x: -28, z: -26, scale: 1.9, species: 'banyan' },
      { x: 28, z: -26, scale: 1.95, species: 'xacu' },
      { x: -96, z: -58, scale: 1.9, species: 'flame' },
      { x: 64, z: -56, scale: 1.95, species: 'banglang' },
      { x: -26, z: 86, scale: 1.8, species: 'banyan' },
      { x: 28, z: 88, scale: 1.9, species: 'flame' },
      { x: 118, z: -18, scale: 1.9, species: 'xacu' },
      { x: -82, z: -88, scale: 1.85, species: 'banyan' },
      { x: 92, z: -92, scale: 1.95, species: 'banglang' },
      { x: -112, z: 68, scale: 1.9, species: 'flame' },
      { x: -242, z: 42, scale: 1.85, species: 'banyan' },
      { x: 235, z: 45, scale: 1.9, species: 'flame' },
      { x: 215, z: -72, scale: 1.85, species: 'banglang' },
      { x: -255, z: 115, scale: 1.95, species: 'pine' },
      { x: 285, z: 68, scale: 1.85, species: 'flame' },
      { x: -58, z: 122, scale: 1.8, species: 'flame' },
      { x: 58, z: 122, scale: 1.85, species: 'banglang' },
      { x: -175, z: 190, scale: 1.95, species: 'xacu' },
      { x: 175, z: 190, scale: 1.9, species: 'flame' },
      { x: -175, z: 265, scale: 1.85, species: 'palm' },
      { x: 175, z: 265, scale: 1.9, species: 'flame' },
      { x: -72, z: 292, scale: 1.85, species: 'palm' },
      { x: 72, z: 292, scale: 1.9, species: 'flame' },
      { x: -120, z: 330, scale: 1.8, species: 'palm' },
      { x: 92, z: 345, scale: 1.85, species: 'palm' },
      { x: -280, z: 185, scale: 1.9, species: 'banyan' },
      { x: 310, z: 165, scale: 1.85, species: 'flame' },
      { x: -145, z: -135, scale: 1.9, species: 'pine' },
      { x: 145, z: -135, scale: 1.9, species: 'banyan' },
      { x: -275, z: -195, scale: 2.0, species: 'pine' },
      { x: 255, z: -185, scale: 1.9, species: 'banyan' },
      { x: -65, z: -215, scale: 1.95, species: 'flame' },
      { x: 65, z: -215, scale: 1.95, species: 'xacu' },
      { x: 24, z: 365, scale: 1.8, species: 'palm' },
      { x: -32, z: 410, scale: 1.85, species: 'palm' },
      { x: 38, z: 415, scale: 1.8, species: 'palm' },
      { x: -490, z: -20, scale: 1.9, species: 'pine' },
      { x: -505, z: 180, scale: 1.95, species: 'flame' },
      { x: -520, z: 310, scale: 1.9, species: 'palm' },
      { x: 505, z: -85, scale: 1.9, species: 'pine' },
      { x: 525, z: 210, scale: 1.9, species: 'flame' },
      { x: 565, z: 360, scale: 1.85, species: 'palm' },
      { x: -420, z: 295, scale: 1.9, species: 'banglang' },
      { x: 430, z: 295, scale: 1.9, species: 'banyan' },
      { x: 920, z: 140, scale: 1.95, species: 'flame' },
      { x: -910, z: 280, scale: 1.9, species: 'banyan' },
      { x: 895, z: -235, scale: 1.95, species: 'pine' }
    ];

    const randGen = mulberry32(773199);
    const regionClusters: Array<{
      cx: number;
      cz: number;
      rx: number;
      rz: number;
      target: number;
      speciesPool: TreeSpecies[];
    }> = [
        // Hanoi Core parkland framing & avenues
        { cx: 10, cz: 15, rx: 145, rz: 120, target: 42, speciesPool: ['banyan', 'flame', 'banglang', 'xacu'] },
        // North highlands pines & valleys (Fansipan / Sapa / Yên Tử / Đền Hùng)
        { cx: -210, cz: -175, rx: 165, rz: 95, target: 36, speciesPool: ['pine', 'banyan'] },
        { cx: 215, cz: -180, rx: 165, rz: 95, target: 32, speciesPool: ['pine', 'flame', 'banyan'] },
        // Central highlands & heritage belt (Biển Hồ, Đà Lạt, Huế, Hội An)
        { cx: -320, cz: 75, rx: 220, rz: 150, target: 42, speciesPool: ['pine', 'banglang', 'xacu'] },
        { cx: 280, cz: 70, rx: 210, rz: 140, target: 38, speciesPool: ['flame', 'banglang', 'banyan', 'xacu'] },
        // South Mekong, Cần Thơ, Phú Quốc & Côn Đảo palms
        { cx: 0, cz: 325, rx: 260, rz: 135, target: 44, speciesPool: ['palm', 'flame', 'banyan'] },
        // Outer Macro Scenic Corridors
        { cx: 0, cz: 20, rx: 780, rz: 520, target: 48, speciesPool: ['banyan', 'flame', 'banglang', 'pine', 'xacu'] }
      ];

    const trunkParts: THREE.BufferGeometry[] = [];
    const leafAnchors: Array<{ x: number; y: number; z: number; s: number; species: TreeSpecies; castShadow: boolean }> = [];
    const rand = mulberry32(314159);
    const placedPositions: Array<[number, number]> = [];
    let totalPlacedTrees = 0;

    const tryPlaceTree = (tc: TreePlacement): boolean => {
      const canopyClearance = Math.max(8.5, 5.5 * tc.scale);
      if (tc.isHeroFramed) {
        if (Math.abs(tc.x) < 11.5) return false;
      } else {
        if (this.isInsideArchitecturalFootprint(tc.x, tc.z, canopyClearance)) return false;
      }
      const gy = getVietnamHeritageHeight(tc.x, tc.z);
      const minY = tc.isHeroFramed ? 0.40 : 0.72;
      if (gy < minY || gy > 42.0) return false;

      if (!tc.isHeroFramed) {
        const n1 = getVietnamHeritageHeight(tc.x + 3.5, tc.z);
        const n2 = getVietnamHeritageHeight(tc.x - 3.5, tc.z);
        const n3 = getVietnamHeritageHeight(tc.x, tc.z + 3.5);
        const n4 = getVietnamHeritageHeight(tc.x, tc.z - 3.5);
        if (Math.min(n1, n2, n3, n4) < 0.42) return false;
        const maxDiff = Math.max(Math.abs(n1 - gy), Math.abs(n2 - gy), Math.abs(n3 - gy), Math.abs(n4 - gy));
        if (maxDiff > 1.85) return false;
        for (let k = 0; k < placedPositions.length; k++) {
          const dx = tc.x - placedPositions[k][0];
          const dz = tc.z - placedPositions[k][1];
          if (dx * dx + dz * dz < 64.0) return false;
        }
      }

      placedPositions.push([tc.x, tc.z]);
      this.exclusionCircles.push({ x: tc.x, z: tc.z, r: 3.0 });
      totalPlacedTrees++;

      const trunkH = (tc.species === 'palm' ? 5.2 : tc.species === 'pine' ? 5.6 : 3.8) * tc.scale;
      const inHanoiCore = Math.hypot(tc.x, tc.z) < 160;

      if (tc.species === 'banyan') {
        const tCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(tc.x, gy - 0.35, tc.z),
          new THREE.Vector3(tc.x + (rand() - 0.5) * 0.32 * tc.scale, gy + trunkH * 0.45, tc.z + (rand() - 0.5) * 0.32 * tc.scale),
          new THREE.Vector3(tc.x + (rand() - 0.5) * 0.24 * tc.scale, gy + trunkH, tc.z + (rand() - 0.5) * 0.24 * tc.scale)
        ]);
        const fPhase = rand() * Math.PI * 2;
        trunkParts.push(
          createSmoothTaperedTubeGeometry(
            tCurve,
            4,
            5,
            (t) => (0.32 + Math.pow(1.0 - t, 2.5) * 0.44) * tc.scale,
            (t, th) => 1.0 + (1.0 - t * 0.65) * 0.22 * Math.sin((th + t * 0.7 + fPhase) * 5.0)
          )
        );
        const topOrigin = tCurve.getPoint(0.92);
        // Central leader limb so the upper banyan crown is physically anchored to wood
        const banyanLeaderTip = new THREE.Vector3(
          topOrigin.x + (rand() - 0.5) * 0.25 * tc.scale,
          gy + trunkH + 1.25 * tc.scale,
          topOrigin.z + (rand() - 0.5) * 0.25 * tc.scale
        );
        const banyanLeaderCurve = new THREE.CatmullRomCurve3([
          topOrigin.clone(),
          new THREE.Vector3(
            (topOrigin.x + banyanLeaderTip.x) * 0.5,
            topOrigin.y + 0.62 * tc.scale,
            (topOrigin.z + banyanLeaderTip.z) * 0.5
          ),
          banyanLeaderTip
        ]);
        trunkParts.push(
          createSmoothTaperedTubeGeometry(banyanLeaderCurve, 3, 4, (t) => 0.18 * (1.0 - t * 0.78) * tc.scale)
        );
        for (let b = 0; b < 4; b++) {
          const ang = (b / 4) * Math.PI * 2 + rand() * 0.42;
          const reach = (2.3 + rand() * 0.85) * tc.scale;
          const bTip = new THREE.Vector3(
            topOrigin.x + Math.cos(ang) * reach,
            topOrigin.y + (0.95 + rand() * 0.45) * tc.scale,
            topOrigin.z + Math.sin(ang) * reach
          );
          const bMid = new THREE.Vector3(
            topOrigin.x + Math.cos(ang + 0.12) * reach * 0.52,
            topOrigin.y + 0.62 * tc.scale,
            topOrigin.z + Math.sin(ang + 0.12) * reach * 0.52
          );
          const bCurve = new THREE.CatmullRomCurve3([
            topOrigin.clone(),
            bMid,
            bTip
          ]);
          trunkParts.push(createSmoothTaperedTubeGeometry(bCurve, 3, 4, (t) => 0.20 * (1.0 - t * 0.7) * tc.scale));
          if ((tc.isHeroFramed && b % 2 === 0) || totalPlacedTrees % 4 === 0) {
            const rStart = bCurve.getPoint(0.55);
            const rEndX = tc.x + Math.cos(ang + 0.22) * 1.15 * tc.scale;
            const rEndZ = tc.z + Math.sin(ang + 0.22) * 1.15 * tc.scale;
            const rEndY = getVietnamHeritageHeight(rEndX, rEndZ) - 0.35;
            const rMid = new THREE.Vector3(
              rStart.x * 0.65 + tc.x * 0.35 + Math.cos(ang + 0.30) * 0.35 * tc.scale,
              (rStart.y + rEndY) * 0.5,
              rStart.z * 0.65 + tc.z * 0.35 + Math.sin(ang + 0.30) * 0.35 * tc.scale
            );
            const rEnd = new THREE.Vector3(rEndX, rEndY, rEndZ);
            trunkParts.push(
              createSmoothTaperedTubeGeometry(
                new THREE.CatmullRomCurve3([rStart, rMid, rEnd]),
                3,
                3,
                (t) => (0.042 + t * 0.025) * tc.scale
              )
            );
          }
          // Anchor leaf tufts directly onto branch tips and mid-boughs (zero floating twigs)
          const bMidAnchor = bCurve.getPoint(0.58);
          leafAnchors.push({ x: bTip.x, y: bTip.y - 0.05 * tc.scale, z: bTip.z, s: (2.25 + rand() * 0.55) * tc.scale, species: 'banyan', castShadow: inHanoiCore });
          leafAnchors.push({
            x: bMidAnchor.x,
            y: bMidAnchor.y + 0.05 * tc.scale,
            z: bMidAnchor.z,
            s: (1.85 + rand() * 0.4) * tc.scale,
            species: 'banyan',
            castShadow: false
          });
        }
        leafAnchors.push({ x: banyanLeaderTip.x, y: banyanLeaderTip.y - 0.05 * tc.scale, z: banyanLeaderTip.z, s: 2.55 * tc.scale, species: 'banyan', castShadow: inHanoiCore });
      } else if (tc.species === 'pine') {
        const pCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(tc.x, gy - 0.25, tc.z),
          new THREE.Vector3(tc.x + (rand() - 0.5) * 0.22 * tc.scale, gy + trunkH * 0.52, tc.z + (rand() - 0.5) * 0.22 * tc.scale),
          new THREE.Vector3(tc.x + (rand() - 0.5) * 0.16 * tc.scale, gy + trunkH * 0.96, tc.z + (rand() - 0.5) * 0.16 * tc.scale)
        ]);
        trunkParts.push(
          createSmoothTaperedTubeGeometry(pCurve, 4, 5, (t) => (0.04 + Math.pow(1.0 - t, 1.8) * 0.30) * tc.scale)
        );
        for (let tier = 0; tier < 3; tier++) {
          const ty = gy + trunkH * (0.48 + tier * 0.24);
          const ts = (2.2 - tier * 0.45) * tc.scale;
          leafAnchors.push({ x: tc.x, y: ty, z: tc.z, s: ts, species: 'pine', castShadow: inHanoiCore });
        }
      } else if (tc.species === 'palm') {
        const lean = (rand() - 0.5) * 0.9 * tc.scale;
        const pCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(tc.x, gy - 0.2, tc.z),
          new THREE.Vector3(tc.x + lean * 0.5, gy + trunkH * 0.55, tc.z + lean * 0.3),
          new THREE.Vector3(tc.x + lean, gy + trunkH, tc.z + lean * 0.6)
        ]);
        trunkParts.push(createSmoothTaperedTubeGeometry(pCurve, 4, 5, (t) => (0.24 * (1.0 - t * 0.42)) * tc.scale));
        const top = pCurve.getPoint(1.0);
        for (let f = 0; f < 4; f++) {
          const fa = (f / 4) * Math.PI * 2 + rand() * 0.4;
          leafAnchors.push({
            x: top.x + Math.cos(fa) * 1.15 * tc.scale,
            y: top.y + 0.15 * tc.scale,
            z: top.z + Math.sin(fa) * 1.15 * tc.scale,
            s: 2.1 * tc.scale,
            species: 'palm',
            castShadow: inHanoiCore
          });
        }
      } else {
        // Tapered trunk with flared root buttresses & continuous central leader limb through the fork (ZERO flat-cut caps!)
        const leanX = (rand() - 0.5) * 0.28 * tc.scale;
        const leanZ = (rand() - 0.5) * 0.28 * tc.scale;
        const forkY = gy + trunkH * 0.80;
        const tCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(tc.x, gy - 0.30, tc.z),
          new THREE.Vector3(tc.x + leanX * 0.45, gy + trunkH * 0.40, tc.z + leanZ * 0.45),
          new THREE.Vector3(tc.x + leanX, forkY, tc.z + leanZ)
        ]);
        const fPhase = rand() * Math.PI * 2;
        trunkParts.push(
          createSmoothTaperedTubeGeometry(
            tCurve,
            4,
            6,
            (t) => (0.20 + Math.pow(1.0 - t, 2.2) * 0.28) * tc.scale,
            (t, th) => 1.0 + Math.pow(1.0 - t, 2.0) * 0.24 * Math.sin((th + fPhase) * 5.0)
          )
        );

        // Continuous tapered central leader limb extending smoothly through the fork into the upper canopy
        const forkOrigin = tCurve.getPoint(0.88);
        const leaderCurve = new THREE.CatmullRomCurve3([
          forkOrigin.clone(),
          new THREE.Vector3(tc.x + leanX * 1.15, forkY + 0.85 * tc.scale, tc.z + leanZ * 1.15),
          new THREE.Vector3(tc.x + leanX * 1.35, gy + trunkH + 1.55 * tc.scale, tc.z + leanZ * 1.35)
        ]);
        trunkParts.push(
          createSmoothTaperedTubeGeometry(leaderCurve, 3, 5, (t) => (0.19 * (1.0 - t * 0.82)) * tc.scale)
        );

        // 5 organic curved primary limbs emerging seamlessly from the fork into a full layered foliage crown
        for (let b = 0; b < 5; b++) {
          const ang = (b / 5) * Math.PI * 2 + rand() * 0.45;
          const reach = (1.75 + rand() * 0.6) * tc.scale;
          const tipX = tc.x + leanX + Math.cos(ang) * reach;
          const tipZ = tc.z + leanZ + Math.sin(ang) * reach;
          const tipY = gy + trunkH + (0.90 + rand() * 0.45) * tc.scale;
          const bCurve = new THREE.CatmullRomCurve3([
            forkOrigin.clone(),
            new THREE.Vector3(
              tc.x + leanX + Math.cos(ang) * reach * 0.52,
              forkY + 0.65 * tc.scale,
              tc.z + leanZ + Math.sin(ang) * reach * 0.52
            ),
            new THREE.Vector3(tipX, tipY, tipZ)
          ]);
          trunkParts.push(
            createSmoothTaperedTubeGeometry(bCurve, 3, 4, (t) => (0.14 * (1.0 - t * 0.78)) * tc.scale)
          );
          const bMidPt = bCurve.getPoint(0.55);
          leafAnchors.push({
            x: tipX,
            y: tipY - 0.04 * tc.scale,
            z: tipZ,
            s: (2.15 + rand() * 0.55) * tc.scale,
            species: tc.species,
            castShadow: inHanoiCore
          });
          leafAnchors.push({
            x: bMidPt.x,
            y: bMidPt.y + 0.04 * tc.scale,
            z: bMidPt.z,
            s: (1.75 + rand() * 0.4) * tc.scale,
            species: tc.species,
            castShadow: false
          });
        }
        const leaderTip = leaderCurve.getPoint(0.95);
        leafAnchors.push({
          x: leaderTip.x,
          y: leaderTip.y - 0.04 * tc.scale,
          z: leaderTip.z,
          s: 2.45 * tc.scale,
          species: tc.species,
          castShadow: inHanoiCore
        });
      }
      return true;
    };

    for (const tc of baseCoords) {
      tryPlaceTree(tc);
    }

    for (const cluster of regionClusters) {
      let added = 0;
      let attempts = 0;
      while (added < cluster.target && attempts < cluster.target * 24 && totalPlacedTrees < 292) {
        attempts++;
        const tx = cluster.cx + (randGen() * 2 - 1) * cluster.rx;
        const tz = cluster.cz + (randGen() * 2 - 1) * cluster.rz;
        const sp = cluster.speciesPool[attempts % cluster.speciesPool.length];
        const sc = 1.15 + randGen() * 0.75;
        if (tryPlaceTree({ x: tx, z: tz, scale: sc, species: sp })) {
          added++;
        }
      }
    }

    if (trunkParts.length > 0) {
      const trunkMesh = new THREE.Mesh(mergeNormalized(trunkParts), barkMat);
      trunkMesh.castShadow = true;
      trunkMesh.receiveShadow = true;
      group.add(trunkMesh);
    }

    const clusterParts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 8; i++) {
      // Tightly anchored botanical-scale leaf cluster quads (zero detached floating twigs!)
      const p = new THREE.PlaneGeometry(0.96, 0.84);
      p.rotateY((i / 8) * Math.PI * 2);
      p.rotateX((i % 2 === 0 ? 1 : -1) * (0.30 + (i % 3) * 0.14));
      p.translate(Math.cos(i * 2.1) * 0.16, 0.09 * ((i % 3) - 1), Math.sin(i * 2.1) * 0.16);
      clusterParts.push(p);
    }
    const clusterGeo = mergeNormalized(clusterParts);

    const leafTint = new THREE.Color();
    const populateLeaves = (
      anchors: typeof leafAnchors,
      mat: THREE.MeshStandardMaterial,
      name: string,
      allowShadow: boolean,
      paletteHexes: string[]
    ) => {
      if (anchors.length === 0) return;
      const im = new THREE.InstancedMesh(clusterGeo, mat, anchors.length);
      im.name = name;
      im.castShadow = allowShadow;
      const dummy = this.tmpMat;
      const pos = this.tmpPos;
      const quat = this.tmpQuat;
      const scale = this.tmpScale;
      const upAxis = new THREE.Vector3(0, 1, 0);
      anchors.forEach((a, i) => {
        pos.set(a.x, a.y, a.z);
        quat.setFromAxisAngle(upAxis, rand() * Math.PI * 2);
        scale.set(a.s, a.s * 0.78, a.s);
        dummy.compose(pos, quat, scale);
        im.setMatrixAt(i, dummy);
        leafTint.set(paletteHexes[i % paletteHexes.length]);
        im.setColorAt(i, leafTint);
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      group.add(im);
    };

    populateLeaves(
      leafAnchors.filter((a) => a.species === 'banyan' || a.species === 'xacu'),
      canopyMat,
      'BanyanTreeCanopies',
      true,
      ['#789868', '#98b478', '#5e7e52', '#a8bc7a']
    );
    populateLeaves(
      leafAnchors.filter((a) => a.species === 'flame'),
      blossomMat,
      'RoyalPoincianaFlameCanopies',
      true,
      ['#829c64', '#9eb470', '#c86a42', '#708c58']
    );
    populateLeaves(
      leafAnchors.filter((a) => a.species === 'banglang'),
      banglangMat,
      'BangLangVioletCanopies',
      false,
      ['#9888b2', '#7a8a78', '#ad9ac8', '#688068']
    );
    populateLeaves(
      leafAnchors.filter((a) => a.species === 'pine'),
      pineMat,
      'HighlandPineCanopies',
      false,
      ['#7a9678', '#94b08c', '#627c62']
    );
    populateLeaves(
      leafAnchors.filter((a) => a.species === 'palm'),
      palmMat,
      'SouthernPalmCanopies',
      false,
      ['#86a870', '#a4be7c', '#6e905a']
    );
    this.scene.add(group);
  }

  /**
   * Builds 20,000 weighted swaying grass tufts, 1,800 shoreline reeds, and 2,400 meadow wildflowers
   * across Hanoi Core and the 11 regional parklands while excluding walkways and water basins.
   */
  private buildMeadowGrass(sunDir: THREE.Vector3, windDir2D: THREE.Vector2): void {
    const count = 2800;
    // Multi-blade natural grass tuft (2 fuller crossed blades -> 6 tris/tuft)
    // with roots extending to y = -0.22 so blades NEVER float on sloped or tessellated terrain.
    const bladePositions: number[] = [];
    const bladeUvs: number[] = [];
    const bladeIndices: number[] = [];
    const tuftBlades: Array<{ angle: number; ox: number; oz: number; h: number; w: number; lean: number }> = [
      { angle: 0.0, ox: 0.0, oz: 0.0, h: 0.78, w: 0.122, lean: 0.16 },
      { angle: 1.57, ox: -0.04, oz: 0.04, h: 0.68, w: 0.114, lean: 0.17 }
    ];
    for (let b = 0; b < tuftBlades.length; b++) {
      const tb = tuftBlades[b];
      const c = Math.cos(tb.angle);
      const s = Math.sin(tb.angle);
      const baseIdx = b * 5;
      const hw0 = tb.w;
      const hw1 = tb.w * 0.56;
      const yRoot = -0.22;
      const yMid = tb.h * 0.48;
      const yTip = tb.h;
      const lMid = tb.lean * 0.30;
      const lTip = tb.lean;
      // Rotate local blade (x across width, z along lean) around Y by tb.angle
      const pts: Array<[number, number, number]> = [
        [-hw0, yRoot, 0],
        [hw0, yRoot, 0],
        [-hw1, yMid, lMid],
        [hw1, yMid, lMid],
        [0, yTip, lTip]
      ];
      for (const [lx, ly, lz] of pts) {
        bladePositions.push(tb.ox + lx * c - lz * s, ly, tb.oz + lx * s + lz * c);
      }
      bladeUvs.push(0, 0, 1, 0, 0, 0.5, 1, 0.5, 0.5, 1);
      bladeIndices.push(
        baseIdx + 0, baseIdx + 1, baseIdx + 2,
        baseIdx + 1, baseIdx + 3, baseIdx + 2,
        baseIdx + 2, baseIdx + 3, baseIdx + 4
      );
    }
    const bladeGeo = new THREE.BufferGeometry();
    bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(bladePositions, 3));
    bladeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bladeUvs, 2));
    bladeGeo.setIndex(bladeIndices);
    bladeGeo.computeVertexNormals();

    this.grassMaterial = createGrassSwayMaterial({
      windSpeed: this.currentConfig?.wind?.speed ?? 2.0,
      windStrength: this.currentConfig?.wind?.swayIntensity ?? 0.85,
      gustiness: this.currentConfig?.wind?.gustiness ?? 0.52,
      windDirection: windDir2D,
      sunDirection: sunDir,
      baseColor: '#144216',
      tipColor: '#58962e'
    });
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.grassMaterial.uniforms.fogColor.value.copy(this.scene.fog.color);
      this.grassMaterial.uniforms.fogDensity.value = this.scene.fog.density;
    }

    const grassMesh = new THREE.InstancedMesh(bladeGeo, this.grassMaterial, count);
    grassMesh.name = 'InstancedGrass';

    const rand = mulberry32(552211);
    const dummy = this.tmpMat;
    const pos = this.tmpPos;
    const quat = this.tmpQuat;
    const scale = this.tmpScale;
    const upAxis = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();

    const parkCenters: Array<[number, number, number]> = [
      [0, 12, 165],       // Hanoi Core parks & Văn Miếu outer lawns
      [-64, -26, 42],     // NW Văn Miếu outer botanical flank
      [68, -38, 42],      // NE Văn Miếu outer botanical flank
      [130, 22, 36],      // East Hoàn Kiếm / Old Quarter park flank
      [-210, 52, 95],     // Huế Imperial gardens
      [175, 45, 85],      // Hội An outskirts
      [-340, 260, 125],   // Đà Lạt pine meadows
      [0, 240, 130],      // Sài Gòn parklands
      [-185, -55, 85],    // Sapa foothills
      [45, -210, 115],    // Hạ Long green karsts
      [-350, -155, 90],   // Mỹ Sơn jungle glades
      [-455, 42, 110],    // Tây Nguyên highlands
      [-115, 345, 95],    // Cần Thơ riverbanks
      [-185, -195, 90],   // Đền Hùng slopes
      [186, -175, 95]     // Chùa Hương valley
    ];

    let placed = 0;
    const focusQuota = Math.round(count * 0.70);
    for (let i = 0; i < count * 8 && placed < count; i++) {
      let gx: number;
      let gz: number;
      if (placed < focusQuota) {
        const park = parkCenters[i % parkCenters.length];
        const rad = Math.sqrt(rand()) * park[2];
        const ang = rand() * Math.PI * 2;
        gx = park[0] + Math.cos(ang) * rad;
        gz = park[1] + Math.sin(ang) * rad;
      } else {
        gx = (rand() - 0.5) * 2040;
        gz = -660 + rand() * 1420;
      }

      if (this.isInsideArchitecturalFootprint(gx, gz, 2.0)) continue;
      const gy = getVietnamHeritageHeight(gx, gz);
      if (gy <= 0.72 || gy >= 32.0) continue;
      const eps = 1.5;
      const hL = getVietnamHeritageHeight(gx - eps, gz);
      const hR = getVietnamHeritageHeight(gx + eps, gz);
      const hD = getVietnamHeritageHeight(gx, gz - eps);
      const hU = getVietnamHeritageHeight(gx, gz + eps);
      const dHx = (hR - hL) / (2.0 * eps);
      const dHz = (hU - hD) / (2.0 * eps);
      const normalY = 1.0 / Math.sqrt(dHx * dHx + 1.0 + dHz * dHz);
      if (normalY < 0.78) continue;
      if (
        gy < 3.5 &&
        (getVietnamHeritageHeight(gx + 4.5, gz) <= 0.25 ||
          getVietnamHeritageHeight(gx - 4.5, gz) <= 0.25 ||
          getVietnamHeritageHeight(gx, gz + 4.5) <= 0.25 ||
          getVietnamHeritageHeight(gx, gz - 4.5) <= 0.25)
      ) {
        continue;
      }

      const sc = 0.72 + rand() * 0.68;
      // Anchor to the lowest neighbor sample so tufts never float above convex terrain triangles
      const seatedY = Math.min(gy, hL, hR, hD, hU) - 0.04;
      pos.set(gx, seatedY, gz);
      quat.setFromAxisAngle(upAxis, rand() * Math.PI * 2);
      scale.set(sc, sc, sc);
      dummy.compose(pos, quat, scale);
      grassMesh.setMatrixAt(placed, dummy);
      col.setHSL(0.28 + (rand() - 0.5) * 0.05, 0.60, 0.30 + rand() * 0.14);
      grassMesh.setColorAt(placed, col);
      placed++;
    }

    this.worldRuntime.registerScalableFoliage(grassMesh, placed);
    grassMesh.count = Math.max(
      1,
      Math.round(placed * this.worldRuntime.getQualitySettings().foliageDensityScale)
    );
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    this.scene.add(grassMesh);

    // 2,200 Shoreline Reeds along wet/dry transitions & Hoàn Kiếm / Gò Rùa / Đảo Ngọc banks (reusing grassMaterial for 0 extra materials)
    const reedTarget = 2200;
    const reedMesh = new THREE.InstancedMesh(bladeGeo, this.grassMaterial, reedTarget);
    reedMesh.name = 'InstancedShorelineReeds';
    let reedPlaced = 0;
    const randReed = mulberry32(991144);
    for (let i = 0; i < reedTarget * 18 && reedPlaced < reedTarget; i++) {
      let rx: number;
      let rz: number;
      if (i % 4 === 0 && reedPlaced < 450) {
        // Curated shoreline reed clusters ringing Hồ Hoàn Kiếm banks, Gò Rùa & Đảo Ngọc (strictly outside central water)
        const ang = randReed() * Math.PI * 2;
        if (i % 8 === 0) {
          // Gò Rùa shallow rim
          const rad = 10.6 + randReed() * 1.4;
          rx = 52.0 + Math.cos(ang) * rad;
          rz = 22.0 + Math.sin(ang) * rad;
        } else {
          // Hoàn Kiếm superellipse inner bank (strictly in shallow water, inside stone wall)
          const c = Math.cos(ang);
          const s = Math.sin(ang);
          const norm = Math.pow(Math.pow(Math.abs(c), 3.2) + Math.pow(Math.abs(s), 3.2), 1.0 / 3.2);
          const rScale = 0.865 + randReed() * 0.045;
          const rad = (40.0 * rScale) / Math.max(norm, 1e-4);
          rx = 62.0 + c * rad;
          rz = 22.0 + s * rad;
        }
        if (Math.hypot(rx, rz) < 25.5) continue;
        if (rx > 79.0 && Math.abs(rz - 3.0) < 3.6) continue;
        if (rx > 82.0 && rz >= 18.0 && rz <= 24.4) continue;
        const rSc = 1.15 + randReed() * 0.75;
        pos.set(rx, VIETNAM_WATER_LEVEL - 0.24, rz);
        quat.setFromAxisAngle(upAxis, randReed() * Math.PI * 2);
        scale.set(rSc * 0.85, rSc * 1.55, rSc * 0.85);
        dummy.compose(pos, quat, scale);
        reedMesh.setMatrixAt(reedPlaced, dummy);
        col.setHSL(0.25 + randReed() * 0.06, 0.54, 0.26 + randReed() * 0.10);
        reedMesh.setColorAt(reedPlaced, col);
        reedPlaced++;
        continue;
      }
      rx = (randReed() - 0.5) * 900;
      rz = -350 + randReed() * 880;
      if (this.isExcluded(rx, rz, 1.5)) continue;
      const ry = getVietnamHeritageHeight(rx, rz);
      if (ry < 0.04 || ry > 0.58) continue;
      const rSc = 1.35 + randReed() * 0.95;
      pos.set(rx, ry - 0.06, rz);
      quat.setFromAxisAngle(upAxis, randReed() * Math.PI * 2);
      scale.set(rSc * 0.75, rSc * 1.45, rSc * 0.75);
      dummy.compose(pos, quat, scale);
      reedMesh.setMatrixAt(reedPlaced, dummy);
      col.setHSL(0.25 + randReed() * 0.06, 0.52, 0.28 + randReed() * 0.10);
      reedMesh.setColorAt(reedPlaced, col);
      reedPlaced++;
    }
    this.worldRuntime.registerScalableFoliage(reedMesh, reedPlaced);
    reedMesh.count = Math.max(
      1,
      Math.round(reedPlaced * this.worldRuntime.getQualitySettings().foliageDensityScale)
    );
    reedMesh.instanceMatrix.needsUpdate = true;
    if (reedMesh.instanceColor) reedMesh.instanceColor.needsUpdate = true;
    this.scene.add(reedMesh);

    // 2,400 Meadow Wildflowers clustered in Hanoi & highland park meadows
    const flowerCount = 2400;
    const flowerGeo = new THREE.BufferGeometry();
    flowerGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          -0.11, 0.22, 0.0, 0.11, 0.22, 0.0, 0.0, 0.28, 0.11,
          0.0, 0.22, -0.11, 0.0, 0.22, 0.11, 0.11, 0.28, 0.0
        ],
        3
      )
    );
    flowerGeo.setIndex([0, 1, 2, 3, 4, 5]);
    flowerGeo.computeVertexNormals();
    const flowerMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.68,
      metalness: 0.02,
      side: THREE.DoubleSide
    });
    this.extraMaterials.push(flowerMat);

    const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
    flowerMesh.name = 'InstancedMeadowWildflowers';
    flowerMesh.castShadow = false;
    flowerMesh.receiveShadow = false;
    const flowerColors = [
      new THREE.Color('#ffd84d'),
      new THREE.Color('#ff8aa6'),
      new THREE.Color('#ffffff'),
      new THREE.Color('#c28dff'),
      new THREE.Color('#ff9d3b')
    ];
    let flowerPlaced = 0;
    const randFlower = mulberry32(337722);
    for (let i = 0; i < flowerCount * 10 && flowerPlaced < flowerCount; i++) {
      const park = parkCenters[i % parkCenters.length];
      const rad = Math.sqrt(randFlower()) * park[2];
      const ang = randFlower() * Math.PI * 2;
      const fx = park[0] + Math.cos(ang) * rad;
      const fz = park[1] + Math.sin(ang) * rad;
      if (this.isInsideArchitecturalFootprint(fx, fz, 2.5)) continue;
      const fy = getVietnamHeritageHeight(fx, fz);
      if (fy <= 0.72 || fy >= 28.0) continue;
      const fDx = (getVietnamHeritageHeight(fx + 1.5, fz) - getVietnamHeritageHeight(fx - 1.5, fz)) / 3.0;
      const fDz = (getVietnamHeritageHeight(fx, fz + 1.5) - getVietnamHeritageHeight(fx, fz - 1.5)) / 3.0;
      if (1.0 / Math.sqrt(fDx * fDx + 1.0 + fDz * fDz) < 0.78) continue;
      const fSc = 0.75 + randFlower() * 0.75;
      pos.set(fx, fy - 0.05, fz);
      quat.setFromAxisAngle(upAxis, randFlower() * Math.PI * 2);
      scale.set(fSc, fSc, fSc);
      dummy.compose(pos, quat, scale);
      flowerMesh.setMatrixAt(flowerPlaced, dummy);
      flowerMesh.setColorAt(flowerPlaced, flowerColors[flowerPlaced % flowerColors.length]);
      flowerPlaced++;
    }
    this.worldRuntime.registerScalableFoliage(flowerMesh, flowerPlaced);
    flowerMesh.count = Math.max(
      1,
      Math.round(flowerPlaced * this.worldRuntime.getQualitySettings().foliageDensityScale)
    );
    flowerMesh.instanceMatrix.needsUpdate = true;
    if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
    this.scene.add(flowerMesh);

    // 720 Instanced Botanical Fern & Shrub Tufts closing outer NW, NE & E lawn voids (0 extra materials!)
    if (this.canopyLeafMaterial) {
      const shrubParts: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 3; k++) {
        const sp = new THREE.PlaneGeometry(1.15, 0.78);
        sp.rotateX(0.32);
        sp.rotateY((k / 3) * Math.PI);
        sp.translate(0, 0.34, 0);
        shrubParts.push(sp);
      }
      const shrubGeo = mergeNormalized(shrubParts);
      const shrubTarget = 720;
      const shrubMesh = new THREE.InstancedMesh(shrubGeo, this.canopyLeafMaterial, shrubTarget);
      shrubMesh.name = 'InstancedParkShrubs';
      shrubMesh.castShadow = false;
      shrubMesh.receiveShadow = true;
      const shrubZones: Array<[number, number, number]> = [
        [-64, -24, 34],
        [-78, -50, 28],
        [-84, 8, 26],
        [66, -42, 34],
        [94, -36, 28],
        [130, 24, 32],
        [124, 52, 24]
      ];
      let shrubPlaced = 0;
      const randShrub = mulberry32(448822);
      for (let i = 0; i < shrubTarget * 10 && shrubPlaced < shrubTarget; i++) {
        const z = shrubZones[i % shrubZones.length];
        const rad = Math.sqrt(randShrub()) * z[2];
        const ang = randShrub() * Math.PI * 2;
        const sx = z[0] + Math.cos(ang) * rad;
        const sz = z[1] + Math.sin(ang) * rad;
        if (this.isInsideArchitecturalFootprint(sx, sz, 2.5)) continue;
        const sy = getVietnamHeritageHeight(sx, sz);
        if (sy <= 0.72 || sy >= 26.0) continue;
        const sc = 0.65 + randShrub() * 0.68;
        pos.set(sx, sy - 0.05, sz);
        quat.setFromAxisAngle(upAxis, randShrub() * Math.PI * 2);
        scale.set(sc, sc * (0.85 + randShrub() * 0.35), sc);
        dummy.compose(pos, quat, scale);
        shrubMesh.setMatrixAt(shrubPlaced, dummy);
        col.setHSL(0.28 + (randShrub() - 0.5) * 0.05, 0.55, 0.38 + randShrub() * 0.16);
        shrubMesh.setColorAt(shrubPlaced, col);
        shrubPlaced++;
      }
      this.worldRuntime.registerScalableFoliage(shrubMesh, shrubPlaced);
      shrubMesh.count = Math.max(
        1,
        Math.round(shrubPlaced * this.worldRuntime.getQualitySettings().foliageDensityScale)
      );
      shrubMesh.instanceMatrix.needsUpdate = true;
      if (shrubMesh.instanceColor) shrubMesh.instanceColor.needsUpdate = true;
      shrubMesh.computeBoundingSphere();
      this.scene.add(shrubMesh);
    }
  }

  private buildGoldenMotes(): void {
    const count = 680;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const sizes = new Float32Array(count);
    const rand = mulberry32(119933);

    for (let i = 0; i < count; i++) {
      const isHanoiFocus = i < 440;
      const mx = isHanoiFocus ? -65 + rand() * 190 : (rand() - 0.5) * 320;
      const mz = isHanoiFocus ? -65 + rand() * 150 : -180 + rand() * 280;
      const my = Math.max(1.0, getVietnamHeritageHeight(mx, mz)) + 1.4 + rand() * 14.0;
      positions[i * 3] = mx;
      positions[i * 3 + 1] = my;
      positions[i * 3 + 2] = mz;
      phases[i] = rand();
      sizes[i] = 1.05 + rand() * 1.35;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    this.motesMaterial = createVietnamGoldenMotesMaterial();
    const motes = new THREE.Points(geo, this.motesMaterial);
    motes.name = 'GoldenHeritageMotes';
    this.scene.add(motes);
  }

  private buildIncenseSmoke(windDir2D: THREE.Vector2): void {
    const sources: Array<{ x: number; y: number; z: number; scale?: number }> = [
      ...this.incenseSources,
      // Chùa Một Cột approach censer (flanking East entrance path)
      { x: -30.5, y: 1.85, z: 24.8, scale: 0.9 },
      // Hoàng Thành Thăng Long ceremonial censer
      { x: 0.0, y: 3.1, z: -54.0, scale: 1.05 },
      // Đền Hùng Nghĩa Lĩnh temple censer
      { x: -189.0, y: 27.9, z: -206.0, scale: 1.1 },
      // Động Hương Tích cave censer
      { x: 226.0, y: 18.2, z: -201.0, scale: 1.0 },
      // Thánh địa Mỹ Sơn sanctuary censer
      { x: -344.0, y: 3.4, z: -155.0, scale: 1.0 }
    ];

    const refinedSmoke = createRefinedIncenseWispMaterial();
    this.extraMaterials.push(refinedSmoke.material);
    this.incenseSmoke = createIncenseSmokeSystem(sources, refinedSmoke);
    this.incenseSmoke.uniforms.uWindDir.value.copy(windDir2D);
    this.incenseSmoke.uniforms.uWindSpeed.value = this.currentConfig?.wind?.speed ?? 2.0;
    this.scene.add(this.incenseSmoke.mesh);
  }

  private buildWhiteEgrets(sunDir: THREE.Vector3): void {
    const count = 24;
    const positions = new Float32Array([
      // Sleek elongated egret neck/body/tail spine
      0.0, 0.01, 0.44, -0.05, 0.0, 0.08, 0.05, 0.0, 0.08,
      -0.05, 0.0, 0.08, 0.0, 0.0, -0.34, 0.05, 0.0, 0.08,
      // Left inner wing
      -0.04, 0.0, 0.14, -0.44, 0.05, 0.06, -0.42, 0.03, -0.10,
      -0.04, 0.0, 0.14, -0.42, 0.03, -0.10, -0.04, 0.0, -0.18,
      // Left tapered outer wingtip
      -0.44, 0.05, 0.06, -0.92, 0.02, -0.12, -0.42, 0.03, -0.10,
      // Right inner wing
      0.04, 0.0, 0.14, 0.42, 0.03, -0.10, 0.44, 0.05, 0.06,
      0.04, 0.0, 0.14, 0.04, 0.0, -0.18, 0.42, 0.03, -0.10,
      // Right tapered outer wingtip
      0.44, 0.05, 0.06, 0.42, 0.03, -0.10, 0.92, 0.02, -0.12
    ]);
    const uvs = new Float32Array([
      0.5, 0.95, 0.48, 0.6, 0.52, 0.6,
      0.48, 0.6, 0.5, 0.05, 0.52, 0.6,
      0.48, 0.78, 0.25, 0.6, 0.25, 0.2,
      0.48, 0.78, 0.25, 0.2, 0.48, 0.14,
      0.25, 0.6, 0.0, 0.28, 0.25, 0.2,
      0.52, 0.78, 0.75, 0.2, 0.75, 0.6,
      0.52, 0.78, 0.52, 0.14, 0.75, 0.2,
      0.75, 0.6, 0.75, 0.2, 1.0, 0.28
    ]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.computeVertexNormals();

    this.egretMaterial = createEgretMaterial(sunDir);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.egretMaterial.uniforms.fogColor.value.copy(this.scene.fog.color);
      this.egretMaterial.uniforms.fogDensity.value = this.scene.fog.density;
    }

    this.egretsMesh = new THREE.InstancedMesh(geo, this.egretMaterial, count);
    this.egretsMesh.name = 'SoaringWhiteEgrets';

    const rand = mulberry32(808080);
    for (let i = 0; i < count; i++) {
      const isHanoiGlide = i < 8;
      this.egretOrbits.push({
        centerX: isHanoiGlide ? -10 + rand() * 95 : (rand() - 0.5) * 440,
        centerZ: isHanoiGlide ? -10 + rand() * 58 : -120 + (rand() - 0.5) * 460,
        radiusX: isHanoiGlide ? 18 + rand() * 16 : 42 + rand() * 88,
        radiusZ: isHanoiGlide ? 18 + rand() * 16 : 38 + rand() * 78,
        altitude: isHanoiGlide ? 14.5 + rand() * 13.0 : 24 + rand() * 30,
        angularSpeed: (0.06 + rand() * 0.08) * (i % 2 === 0 ? 1 : -1),
        phase: rand() * Math.PI * 2,
        scale: 0.42 + rand() * 0.18
      });
    }

    this.updateEgrets(0);
    this.scene.add(this.egretsMesh);
  }

  private updateEgrets(elapsedTime: number): void {
    if (!this.egretsMesh || this.egretOrbits.length === 0) return;

    for (let i = 0; i < this.egretOrbits.length; i++) {
      const orb = this.egretOrbits[i];
      const ang = orb.phase + elapsedTime * orb.angularSpeed;
      const x = orb.centerX + Math.cos(ang) * orb.radiusX;
      const z = orb.centerZ + Math.sin(ang) * orb.radiusZ;
      const y = orb.altitude + Math.sin(elapsedTime * 0.65 + orb.phase) * 1.1;

      const vx = -Math.sin(ang) * orb.radiusX * orb.angularSpeed;
      const vz = Math.cos(ang) * orb.radiusZ * orb.angularSpeed;
      const heading = Math.atan2(vx, vz);

      this.tmpPos.set(x, y, z);
      this.tmpEuler.set(0, heading, (orb.angularSpeed > 0 ? -1 : 1) * 0.14, 'YXZ');
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.setScalar(orb.scale);
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.egretsMesh.setMatrixAt(i, this.tmpMat);
    }
    this.egretsMesh.instanceMatrix.needsUpdate = true;
  }

  private updateJunkBoats(elapsedTime: number, cameraPos?: THREE.Vector3): void {
    const maxDistSq = 750 * 750;
    for (const jb of this.junkBoats) {
      if (elapsedTime > 0) {
        if (!jb.group.visible || (jb.group.parent && !jb.group.parent.visible)) {
          continue;
        }
        if (cameraPos) {
          const dx = jb.centerX - cameraPos.x;
          const dz = jb.centerZ - cameraPos.z;
          if (dx * dx + dz * dz > maxDistSq) {
            continue;
          }
        }
      }
      const ang = jb.phase + elapsedTime * jb.speed;
      const bob = Math.sin(elapsedTime * 1.45 + jb.phase) * 0.085;
      const roll = Math.sin(elapsedTime * 1.15 + jb.phase * 2.0) * 0.038;
      const pitch = Math.cos(elapsedTime * 0.95 + jb.phase * 1.3) * 0.026;

      if (jb.radiusX > 3.0) {
        // Hạ Long Bay sailing junk boats with graceful orbital tacking & ocean swell pitch/roll
        let x = jb.centerX + Math.cos(ang) * jb.radiusX;
        let z = jb.centerZ + Math.sin(ang) * jb.radiusZ;
        // Runtime shoreline collision guard: if dynamic trajectory ever approaches land (height > -0.35m),
        // gently clamp orbit toward center so the boat remains strictly in navigable water!
        const terrainH = getVietnamHeritageHeight(x, z);
        if (terrainH > -0.35) {
          x = jb.centerX + Math.cos(ang) * (jb.radiusX * 0.5);
          z = jb.centerZ + Math.sin(ang) * (jb.radiusZ * 0.5);
        }
        const vx = -Math.sin(ang) * jb.radiusX * jb.speed;
        const vz = Math.cos(ang) * jb.radiusZ * jb.speed;
        const heading = Math.atan2(-vz, vx);

        jb.group.position.set(x, VIETNAM_WATER_LEVEL + bob, z);
        jb.group.rotation.set(roll, heading, pitch);
      } else {
        // Cái Răng floating market boats & Trà Sư sampans: gentle oar-stroke drift + wave rock
        const oarSurge = Math.sin(elapsedTime * 1.1 + jb.phase) * 0.35;
        const x = jb.centerX + Math.sin(ang) * jb.radiusX * 0.45 + oarSurge * 0.25;
        const z = jb.centerZ + Math.cos(ang * 0.85) * jb.radiusZ * 0.45;
        const baseYaw = this.boatBaseYaws.get(jb.group) ?? 0;
        const yawSway = Math.sin(elapsedTime * 0.65 + jb.phase) * 0.055;

        jb.group.position.set(x, VIETNAM_WATER_LEVEL + bob * 0.78, z);
        jb.group.rotation.set(roll * 0.85, baseYaw + yawSway, pitch * 0.9);
      }
    }
  }

  public setAudioEnergy(bass: number, mid: number, treble: number): void {
    if (!this.isInitialized) return;
    const safeBass = Number.isFinite(bass) ? bass : 0;
    const safeMid = Number.isFinite(mid) ? mid : 0;
    const safeTreble = Number.isFinite(treble) ? treble : 0;
    if (this.skyMaterial?.uniforms?.uBassEnergy) {
      this.skyMaterial.uniforms.uBassEnergy.value = safeBass;
    }
    if (this.terrainMaterial?.uniforms?.uBassEnergy) {
      this.terrainMaterial.uniforms.uBassEnergy.value = safeBass;
    }
    if (this.waterMaterial?.uniforms?.uBassEnergy) {
      this.waterMaterial.uniforms.uBassEnergy.value = safeBass;
    }
    if (this.waterMaterial?.uniforms?.uTrebleEnergy) {
      this.waterMaterial.uniforms.uTrebleEnergy.value = safeTreble;
    }
    if (this.motesMaterial?.uniforms?.uRadiance) {
      this.motesMaterial.uniforms.uRadiance.value = 1.0 + safeTreble * 0.48;
    }
    if (this.lanternSilkMaterial) {
      this.lanternSilkMaterial.emissiveIntensity =
        this.baseLanternIntensity + safeBass * 0.45 + safeMid * 0.25;
    }
    if (this.lanternCoreMaterial) {
      this.lanternCoreMaterial.emissiveIntensity = 2.4 + safeBass * 0.55 + safeTreble * 0.3;
    }
  }

  public setAtmosphereState(state: { timeOfDay: number; weather: WeatherMode }): void {
    if (!this.isInitialized) return;
    const rawHour = Number.isFinite(state?.timeOfDay) ? state.timeOfDay : 17.0;
    const hour = ((rawHour % 24) + 24) % 24;
    const weather: WeatherMode = state?.weather ?? 'clear';

    // Map timeOfDay (0..24) to physical sun elevation & color mood
    const solarAngle = ((hour - 6.0) / 12.0) * Math.PI;
    const sunY = Math.sin(solarAngle);
    const dayAmount = clamp01((sunY + 0.14) / 0.62);
    const duskAmount = clamp01(1.0 - Math.abs(sunY - 0.12) / 0.34);
    const nightAmount = clamp01(1.0 - dayAmount);

    const sunAz = (hour - 12.0) * 0.24;
    const elevY = Math.max(0.12, sunY * 0.85 + 0.18);
    const sunDir = _vnAtmosSunDir.set(Math.sin(sunAz), elevY, -Math.cos(sunAz) * 0.85).normalize();
    if (nightAmount > 0.7) {
      sunDir.set(0.35, 0.58, -0.72).normalize();
    }

    // Colors across night -> golden sunset -> sunlit noon (zero per-call THREE.Color allocations)
    const darkNight = clamp01((nightAmount - 0.60) / 0.40);
    const topCol = _vnTmpTopCol.copy(_vnZenithDay).lerp(_vnZenithDusk, duskAmount).lerp(_vnZenithNight, darkNight);
    const horizCol = _vnTmpHorizCol.copy(_vnHorizDay).lerp(_vnHorizDusk, duskAmount).lerp(_vnHorizNight, darkNight);
    const midCol = _vnTmpMidCol.copy(topCol).lerp(horizCol, 0.55);
    const fogCol = _vnTmpFogCol.copy(horizCol).lerp(_vnFogDuskTint, duskAmount * 0.72);

    if (this.skyMaterial) {
      this.skyMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.skyMaterial.uniforms.uTopColor.value.copy(topCol);
      this.skyMaterial.uniforms.uBottomColor.value.copy(midCol);
      this.skyMaterial.uniforms.uHorizonColor.value.copy(horizCol);
      this.skyMaterial.uniforms.uNightFactor.value = darkNight;
      this.skyMaterial.uniforms.uDuskFactor.value = duskAmount;
      this.skyMaterial.uniforms.uCloudCoverage.value =
        weather === 'rain' ? 0.84 : (this.currentConfig?.sky?.cloudCoverage ?? 0.62);
    }
    if (this.hueMoatUniforms) {
      this.hueMoatUniforms.uNightAmount.value = darkNight;
      this.hueMoatUniforms.uDuskAmount.value = duskAmount;
    }

    if (this.directionalLight) {
      this.sunDirection.copy(sunDir);
      this.worldRuntime.visibilityShadowController.setSunDirection(this.sunDirection);
      const focus =
        this.boundCamera && this.boundCamera.position.lengthSq() >= 1e-6
          ? this.boundCamera.position
          : this.getSpawnPoint().position;
      this.directionalLight.position.copy(focus).addScaledVector(sunDir, 150);
      const sunCol = _vnTmpSunCol
        .copy(_vnSunDay)
        .lerp(_vnSunDusk, duskAmount)
        .lerp(_vnSunNight, nightAmount);
      this.directionalLight.color.copy(sunCol);
      this.directionalLight.intensity = 3.85 * dayAmount + 0.65 * nightAmount;
    }

    if (this.ambientLight) {
      this.ambientLight.color.set('#2f446b');
      this.ambientLight.intensity = 0.09 * dayAmount + 0.10 * nightAmount;
    }
    if (this.hemiLight) {
      this.hemiLight.color.set('#ffb060');
      this.hemiLight.groundColor.set('#141e2c');
      this.hemiLight.intensity = 0.24 * dayAmount + 0.18 * nightAmount;
    }

    const baseMist = weather === 'mist' ? 0.64 : weather === 'rain' ? 0.46 : 0.28;
    const fogDens = weather === 'mist' ? 0.00028 : weather === 'rain' ? 0.00022 : 0.00016;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(fogCol);
      this.scene.fog.density = fogDens;
    }

    if (this.terrainMaterial) {
      this.terrainMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.terrainMaterial.uniforms.uSunColor.value.setRGB(
        1.18 * dayAmount + 0.35 * nightAmount,
        0.90 * dayAmount + 0.42 * nightAmount,
        0.60 * dayAmount + 0.62 * nightAmount
      );
      this.terrainMaterial.uniforms.uAmbientScale.value = 1.0 * dayAmount + 0.55 * nightAmount;
      this.terrainMaterial.uniforms.uMistIntensity.value = baseMist;
      this.terrainMaterial.uniforms.uMistColor.value.copy(fogCol);
      this.terrainMaterial.uniforms.fogColor.value.copy(fogCol);
      this.terrainMaterial.uniforms.fogDensity.value = fogDens;
    }

    if (this.waterMaterial) {
      this.waterMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.waterMaterial.uniforms.uHorizonColor.value.copy(horizCol);
      this.waterMaterial.uniforms.uSkyTopColor.value.copy(topCol);
      this.waterMaterial.uniforms.uMistIntensity.value = baseMist * 0.8;
      this.waterMaterial.uniforms.uMistColor.value.copy(fogCol);
      this.waterMaterial.uniforms.fogColor.value.copy(fogCol);
      this.waterMaterial.uniforms.fogDensity.value = fogDens;
    }

    if (this.grassMaterial) {
      this.grassMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.grassMaterial.uniforms.fogColor.value.copy(fogCol);
      this.grassMaterial.uniforms.fogDensity.value = fogDens;
    }

    if (this.egretMaterial) {
      this.egretMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.egretMaterial.uniforms.fogColor.value.copy(fogCol);
      this.egretMaterial.uniforms.fogDensity.value = fogDens;
    }

    // Boost glowing silk lanterns & inner candle cores at dusk and night
    this.baseLanternIntensity = 1.90 + duskAmount * 0.25 + nightAmount * 0.95;
    if (this.lanternSilkMaterial) {
      this.lanternSilkMaterial.emissiveIntensity = this.baseLanternIntensity;
    }
    if (this.lanternCoreMaterial) {
      this.lanternCoreMaterial.emissiveIntensity = 2.45 + nightAmount * 0.85;
    }

    if (this.sharedMaterials) {
      const wetScale = weather === 'rain' ? 0.52 : 1.0;
      this.sharedMaterials.stone.roughness = 0.72 * wetScale;
      this.sharedMaterials.terracottaRoof.roughness = 0.66 * wetScale;
      this.sharedMaterials.darkRoof.roughness = 0.66 * wetScale;
      this.sharedMaterials.whitePlaster.roughness = 0.82 * wetScale;
    }

    if (this.weatherParticles) {
      this.weatherParticles.setMode(weather);
    }
    this.referenceShowController?.setAtmosphere({
      timeOfDay: hour,
      weather,
      nightAmount,
      duskAmount
    });
  }

  public getQualityTier(): VietnamQualityTier {
    return this.worldRuntime.getQualityTier();
  }

  public setQualityTier(tier: VietnamQualityTier): void {
    this.worldRuntime.setQualityTier(tier);
  }

  public getPerfMetrics(): VietnamPerfMetrics {
    return this.worldRuntime.getPerfMetrics();
  }

  public update(deltaTime: number, elapsedTime: number): void {
    if (!this.isInitialized) return;
    this.lastDeltaTime = deltaTime;
    this.lastElapsedTime = elapsedTime;
    this.sceneElapsedTime = elapsedTime;

    if (this.skyMaterial) this.skyMaterial.uniforms.uTime.value = elapsedTime;
    if (this.terrainMaterial) this.terrainMaterial.uniforms.uTime.value = elapsedTime;
    if (this.waterMaterial) this.waterMaterial.uniforms.uTime.value = elapsedTime;
    if (this.grassMaterial) this.grassMaterial.uniforms.uTime.value = elapsedTime;
    if (this.egretMaterial) this.egretMaterial.uniforms.uTime.value = elapsedTime;
    if (this.motesMaterial) this.motesMaterial.uniforms.uTime.value = elapsedTime;
    this.lanternAnimUniform.uTime.value = elapsedTime;

    if (this.incenseSmoke) {
      this.incenseSmoke.uniforms.uTime.value = elapsedTime;
    }
    if (this.weatherParticles) {
      const focus = this.boundCamera ? this.boundCamera.position : undefined;
      this.weatherParticles.update(deltaTime, elapsedTime, focus);
    }
    for (const boid of this.worldCraftBoids) {
      boid.update(deltaTime, elapsedTime);
    }

    const camPos =
      this.boundCamera && this.boundCamera.position.lengthSq() >= 1e-6
        ? this.boundCamera.position
        : this.getSpawnPoint().position;

    // Physical indoor palace roof occlusion: smoothly dim bright outdoor cool-sky hemi/ambient fill
    // when camera enters inside Điện Thái Hòa (Macro or Core) OR Điện Đại Thành (Văn Miếu) so warm golden museum spotlights & deep ruby lacquer dominate!
    const inMacroPalace =
      camPos.x >= -699 && camPos.x <= -663 && camPos.z >= 56 && camPos.z <= 104 && camPos.y < 14.5;
    const inCorePalace =
      camPos.x >= -252 && camPos.x <= -222 && camPos.z >= 32 && camPos.z <= 72 && camPos.y < 14.5;
    const inDaiThanhHall =
      Math.abs(camPos.x) <= 9.2 && camPos.z >= -50.2 && camPos.z <= -41.2 && camPos.y < 8.5;
    const inPalace = inMacroPalace || inCorePalace || inDaiThanhHall;
    if (this.ambientLight && this.hemiLight && this.directionalLight) {
      if (inPalace) {
        this.ambientLight.color.set('#ffdfb0');
        this.ambientLight.intensity = 0.14;
        this.hemiLight.color.set('#ffdca0');
        this.hemiLight.groundColor.set('#381408');
        this.hemiLight.intensity = 0.14;
        this.directionalLight.intensity = 0.45;
      } else if (this.ambientLight.intensity <= 0.15 && this.hemiLight.intensity <= 0.15) {
        const dayAmount = THREE.MathUtils.clamp((this.sunDirection.y + 0.08) / 0.55, 0, 1);
        const nightAmount = 1.0 - dayAmount;
        this.ambientLight.color.set('#2f446b');
        this.ambientLight.intensity = 0.09 * dayAmount + 0.10 * nightAmount;
        this.hemiLight.color.set('#ffb060');
        this.hemiLight.groundColor.set('#141e2c');
        this.hemiLight.intensity = 0.24 * dayAmount + 0.18 * nightAmount;
        this.directionalLight.intensity = 3.85 * dayAmount + 0.65 * nightAmount;
      }
    }

    if (this.pipeline && this.boundCamera) {
      this.tmpSunNdc
        .copy(camPos)
        .addScaledVector(this.sunDirection, 800.0)
        .project(this.boundCamera);
      this.tmpForward.set(0, 0, -1).applyQuaternion(this.boundCamera.quaternion);
      const sunAlign = Math.max(0, this.tmpForward.dot(this.sunDirection));
      const godRayStrength = inPalace ? 0.0 : Math.round(sunAlign * 220) / 1000;
      const exposureBias = inPalace ? 1.08 : Math.round((0.98 - sunAlign * 0.10) * 1000) / 1000;
      this.sunScreenPosBuf[0] = THREE.MathUtils.clamp(this.tmpSunNdc.x * 0.5 + 0.5, -0.5, 1.5);
      this.sunScreenPosBuf[1] = THREE.MathUtils.clamp(this.tmpSunNdc.y * 0.5 + 0.5, -0.5, 1.5);
      this.pipeline.setAtmosphereOverrides({
        sunScreenPos: this.sunScreenPosBuf,
        godRayStrength,
        exposureBias
      });
    }

    this.updateEgrets(elapsedTime);
    this.updateJunkBoats(elapsedTime, camPos);
    this.referenceShowController?.update(elapsedTime, this.boundCamera?.position);

    if (this.streamingMode === 'proximity' && this.zoneStreamer) {
      if (
        this.lastZoneStreamPos.distanceToSquared(camPos) >= 16.0 ||
        elapsedTime - this.lastZoneStreamTime >= 0.25
      ) {
        const streamDt =
          this.lastZoneStreamTime < 0 ? deltaTime : Math.max(0.016, elapsedTime - this.lastZoneStreamTime);
        this.lastZoneStreamPos.copy(camPos);
        this.lastZoneStreamTime = elapsedTime;
        this.zoneStreamer.update(camPos, (d) => this.makeZoneBuildContext(d), streamDt);
      }
    }
    this.worldRuntime.update(this.boundCamera, elapsedTime);

    if (
      typeof window !== 'undefined' &&
      (this.lastPerfPublishTime < 0 || elapsedTime - this.lastPerfPublishTime >= 1.0)
    ) {
      this.lastPerfPublishTime = elapsedTime;
      const rInfo = (this.boundRenderer as unknown as { info?: THREE.WebGLInfo } | null)?.info;
      const metrics = this.worldRuntime.getPerfMetrics();
      (window as unknown as { __vietnamPerfStats?: Record<string, unknown> }).__vietnamPerfStats = {
        qualityTier: metrics.qualityTier,
        lights: this.worldRuntime.lightBudgetManager.getStats(),
        visibility: this.worldRuntime.visibilityShadowController.getStats(),
        deduplicatedMaterialsSaved: metrics.deduplicatedMaterialsSaved,
        loadedZonesCount: this.zoneStreamer?.getLoadedZoneIds().length ?? 0,
        renderCalls: rInfo?.render?.calls ?? 0,
        renderTriangles: rInfo?.render?.triangles ?? 0
      };
    }
  }

  public render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    if (!this.isInitialized) return;
    if (this.pipeline) {
      this.pipeline.renderFrame(renderer, camera, this.lastDeltaTime, this.lastElapsedTime);
      return;
    }
    const r = renderer as unknown as { render?: (s: THREE.Scene, c: THREE.Camera) => void };
    if (r && typeof r.render === 'function') {
      r.render(this.scene, camera);
    }
  }

  public updateConfig(newConfig: Partial<SpaceConfig>, isInitialHydration = false): void {
    if (!this.isInitialized || !newConfig || typeof newConfig !== 'object') return;
    if (isInitialHydration && this.hasUserMutation) return;
    if (!isInitialHydration) {
      this.hasUserMutation = true;
    }

    if (newConfig.fog && this.scene.fog instanceof THREE.FogExp2) {
      if (newConfig.fog.color && typeof newConfig.fog.color === 'string') {
        this.scene.fog.color.set(newConfig.fog.color);
        this.terrainMaterial?.uniforms.fogColor?.value?.set(newConfig.fog.color);
        this.waterMaterial?.uniforms.fogColor?.value?.set(newConfig.fog.color);
        this.grassMaterial?.uniforms.fogColor?.value?.set(newConfig.fog.color);
        this.egretMaterial?.uniforms.fogColor?.value?.set(newConfig.fog.color);
        if (this.currentConfig?.fog) this.currentConfig.fog.color = newConfig.fog.color;
      }
      if (
        typeof newConfig.fog.density === 'number' &&
        Number.isFinite(newConfig.fog.density) &&
        newConfig.fog.density >= 0
      ) {
        this.scene.fog.density = newConfig.fog.density;
        if (this.terrainMaterial?.uniforms.fogDensity) {
          this.terrainMaterial.uniforms.fogDensity.value = newConfig.fog.density;
        }
        if (this.waterMaterial?.uniforms.fogDensity) {
          this.waterMaterial.uniforms.fogDensity.value = newConfig.fog.density;
        }
        if (this.grassMaterial?.uniforms.fogDensity) {
          this.grassMaterial.uniforms.fogDensity.value = newConfig.fog.density;
        }
        if (this.egretMaterial?.uniforms.fogDensity) {
          this.egretMaterial.uniforms.fogDensity.value = newConfig.fog.density;
        }
        if (this.currentConfig?.fog) this.currentConfig.fog.density = newConfig.fog.density;
      }
    }

    if (newConfig.sky) {
      if (newConfig.sky.topColor) {
        this.skyMaterial?.uniforms.uTopColor.value.set(newConfig.sky.topColor);
        this.waterMaterial?.uniforms.uSkyTopColor.value.set(newConfig.sky.topColor);
        if (this.currentConfig?.sky) this.currentConfig.sky.topColor = newConfig.sky.topColor;
      }
      if (newConfig.sky.bottomColor) {
        this.skyMaterial?.uniforms.uBottomColor.value.set(newConfig.sky.bottomColor);
        if (this.currentConfig?.sky) this.currentConfig.sky.bottomColor = newConfig.sky.bottomColor;
      }
      if (newConfig.sky.horizonColor) {
        this.skyMaterial?.uniforms.uHorizonColor.value.set(newConfig.sky.horizonColor);
        this.waterMaterial?.uniforms.uHorizonColor.value.set(newConfig.sky.horizonColor);
        if (this.currentConfig?.sky) this.currentConfig.sky.horizonColor = newConfig.sky.horizonColor;
      }
      if (typeof newConfig.sky.cloudSpeed === 'number' && Number.isFinite(newConfig.sky.cloudSpeed)) {
        if (this.skyMaterial) this.skyMaterial.uniforms.uCloudSpeed.value = newConfig.sky.cloudSpeed;
        if (this.currentConfig?.sky) this.currentConfig.sky.cloudSpeed = newConfig.sky.cloudSpeed;
      }
      if (typeof newConfig.sky.cloudCoverage === 'number' && Number.isFinite(newConfig.sky.cloudCoverage)) {
        if (this.skyMaterial) this.skyMaterial.uniforms.uCloudCoverage.value = newConfig.sky.cloudCoverage;
        if (this.terrainMaterial?.uniforms.uCloudCoverage) {
          this.terrainMaterial.uniforms.uCloudCoverage.value = newConfig.sky.cloudCoverage;
        }
        if (this.currentConfig?.sky) this.currentConfig.sky.cloudCoverage = newConfig.sky.cloudCoverage;
      }
    }

    if (newConfig.wind) {
      if (typeof newConfig.wind.speed === 'number' && Number.isFinite(newConfig.wind.speed)) {
        if (this.grassMaterial) this.grassMaterial.uniforms.uWindSpeed.value = newConfig.wind.speed;
        if (this.terrainMaterial) this.terrainMaterial.uniforms.uWindSpeed.value = newConfig.wind.speed;
        if (this.incenseSmoke) this.incenseSmoke.uniforms.uWindSpeed.value = newConfig.wind.speed;
        this.worldRuntime.animationBus.setWindSpeed(newConfig.wind.speed);
        for (const fw of this.foliageWindUniforms) fw.uWindSpeed.value = newConfig.wind.speed;
        for (const au of this.extraAnimatedUniforms) {
          if (au.uWindSpeed) au.uWindSpeed.value = newConfig.wind.speed;
        }
        if (this.currentConfig?.wind) this.currentConfig.wind.speed = newConfig.wind.speed;
      }
      if (typeof newConfig.wind.swayIntensity === 'number' && Number.isFinite(newConfig.wind.swayIntensity)) {
        if (this.grassMaterial) this.grassMaterial.uniforms.uWindStrength.value = newConfig.wind.swayIntensity;
        if (this.currentConfig?.wind) this.currentConfig.wind.swayIntensity = newConfig.wind.swayIntensity;
      }
      if (typeof newConfig.wind.gustiness === 'number' && Number.isFinite(newConfig.wind.gustiness)) {
        if (this.grassMaterial) this.grassMaterial.uniforms.uGustiness.value = newConfig.wind.gustiness;
        if (this.currentConfig?.wind) this.currentConfig.wind.gustiness = newConfig.wind.gustiness;
      }
      if (newConfig.wind.direction && Array.isArray(newConfig.wind.direction)) {
        const dx = newConfig.wind.direction[0];
        const dz = newConfig.wind.direction[2] ?? newConfig.wind.direction[1] ?? 0.45;
        this.grassMaterial?.uniforms.uWindDirection.value.set(dx, dz).normalize();
        this.terrainMaterial?.uniforms.uWindDirection.value.set(dx, dz).normalize();
        this.incenseSmoke?.uniforms.uWindDir.value.set(dx, dz).normalize();
        if (this.currentConfig?.wind) {
          this.currentConfig.wind.direction = newConfig.wind.direction as [number, number, number];
        }
      }
    }

    if (newConfig.lighting) {
      if (newConfig.lighting.ambient && this.ambientLight) {
        if (newConfig.lighting.ambient.color) this.ambientLight.color.set(newConfig.lighting.ambient.color);
        if (typeof newConfig.lighting.ambient.intensity === 'number' && Number.isFinite(newConfig.lighting.ambient.intensity)) {
          this.ambientLight.intensity = newConfig.lighting.ambient.intensity;
        }
      }
      if (newConfig.lighting.directional && this.directionalLight) {
        if (newConfig.lighting.directional.color) this.directionalLight.color.set(newConfig.lighting.directional.color);
        if (typeof newConfig.lighting.directional.intensity === 'number' && Number.isFinite(newConfig.lighting.directional.intensity)) {
          this.directionalLight.intensity = newConfig.lighting.directional.intensity;
        }
        if (Array.isArray(newConfig.lighting.directional.position) && newConfig.lighting.directional.position.length >= 3) {
          const [lx, ly, lz] = newConfig.lighting.directional.position;
          const sunDir = _vnAtmosSunDir.set(lx, ly, lz).normalize();
          this.sunDirection.copy(sunDir);
          this.worldRuntime.visibilityShadowController.setSunDirection(this.sunDirection);
          this.directionalLight.position.set(lx, ly, lz);
          this.skyMaterial?.uniforms.uSunDirection.value.copy(sunDir);
          this.terrainMaterial?.uniforms.uSunDirection.value.copy(sunDir);
          this.waterMaterial?.uniforms.uSunDirection.value.copy(sunDir);
          this.grassMaterial?.uniforms.uSunDirection.value.copy(sunDir);
          this.egretMaterial?.uniforms.uSunDirection.value.copy(sunDir);
        }
      }
    }

    if (newConfig.audio && this.currentConfig?.audio) {
      if (typeof newConfig.audio.defaultVolume === 'number' && Number.isFinite(newConfig.audio.defaultVolume)) {
        this.currentConfig.audio.defaultVolume = newConfig.audio.defaultVolume;
      }
      if (newConfig.audio.trackId) {
        this.currentConfig.audio.trackId = newConfig.audio.trackId;
      }
    }

    if (this.currentConfig && this.onConfigUpdate) {
      this.onConfigUpdate(this.currentConfig);
    }

    if (
      !isInitialHydration &&
      this.currentConfig &&
      typeof window !== 'undefined' &&
      (window as any).__currentUserRole === 'creator' &&
      typeof fetch === 'function'
    ) {
      fetch(`/api/spaces/${this.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ config: this.currentConfig })
      }).catch(() => { });
    }
  }

  public getGroundHeight(x: number, z: number): number {
    let h = getVietnamHeritageHeight(x, z);
    // Walkable coral island plateaus rising above the Biển Đông ocean basin (-3.8m seabed)
    if (x > 900.0 && z > 120.0) {
      const hsDist = Math.hypot((x - 1060.0) / 32.0, (z - 160.0) / 26.0);
      if (hsDist < 1.0) {
        const hsDeck = VIETNAM_WATER_LEVEL + 2.26 * (1.0 - Math.max(0, (hsDist - 0.74) / 0.26));
        if (hsDeck > h) h = hsDeck;
      }
      const tsDist = Math.hypot((x - 955.0) / 42.0, (z - 555.0) / 36.0);
      if (tsDist < 1.0) {
        const tsDeck = VIETNAM_WATER_LEVEL + 2.55 * (1.0 - Math.max(0, (tsDist - 0.75) / 0.25));
        if (tsDeck > h) h = tsDeck;
      }
    }
    return h;
  }

  public getSpawnPoint(): ISpawnPoint {
    const x = this.currentConfig?.camera?.spawnPosition?.[0] ?? 0;
    const z = this.currentConfig?.camera?.spawnPosition?.[2] ?? 58;
    const groundY = this.getGroundHeight(x, z);
    const heightOffset = this.currentConfig?.camera?.heightOffset ?? 1.7;

    const lookAt = this.currentConfig?.camera?.lookAt ?? [0, 6.2, -12];
    return {
      position: new THREE.Vector3(x, groundY + heightOffset, z),
      lookAt: new THREE.Vector3(lookAt[0], lookAt[1], lookAt[2])
    };
  }

  public getWanderBounds(): IWanderBounds {
    const radius = Math.max(1450, this.currentConfig?.camera?.wanderRadius ?? 1450);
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
    return VIETNAM_LANDMARK_REGISTRY.buildPointsOfInterest(
      (x, z) => this.getGroundHeight(x, z),
      VIETNAM_WATER_LEVEL
    );
  }

  public dispose(): void {
    if (!this.isInitialized) return;

    this.pipeline?.dispose();
    this.pipeline = null;

    this.zoneStreamer?.disposeAll();
    this.zoneStreamer = null;

    this.worldRuntime.dispose();

    if (this.directionalLight?.shadow) {
      const shadow = this.directionalLight.shadow as THREE.DirectionalLightShadow & {
        mapPass?: THREE.WebGLRenderTarget | null;
      };
      if (shadow.map) {
        shadow.map.dispose();
        shadow.map = null as unknown as THREE.WebGLRenderTarget;
      }
      if (shadow.mapPass) {
        shadow.mapPass.dispose();
        shadow.mapPass = null;
      }
      if (typeof shadow.dispose === 'function') {
        shadow.dispose();
      }
    }

    ThreeResourceDisposer.disposeHierarchy(this.scene);

    this.signageAtlas?.dispose();
    this.signageAtlas = null;
    this.sharedShaders?.dispose();
    this.sharedShaders = null;
    this.materialLib?.dispose();
    this.materialLib = null;
    this.cachedTextures = null;

    for (const set of this.pbrSets) {
      disposePbrTextureSet(set);
    }
    this.pbrSets = [];

    for (const tex of this.extraTextures) {
      tex.dispose();
    }
    this.extraTextures = [];

    for (const mat of this.extraMaterials) {
      mat.dispose();
    }
    this.extraMaterials = [];

    if (this.boundRenderer && (this.boundRenderer as unknown as { shadowMap?: THREE.WebGLShadowMap }).shadowMap) {
      this.boundRenderer.shadowMap.enabled = this.prevShadowEnabled;
      this.boundRenderer.shadowMap.autoUpdate = this.prevShadowAutoUpdate;
      this.boundRenderer.shadowMap.type = this.prevShadowType;
    }
    this.boundRenderer = null;

    if (this.boundCamera) {
      this.boundCamera.far = this.prevCameraFar;
      if (typeof this.boundCamera.updateProjectionMatrix === 'function') {
        this.boundCamera.updateProjectionMatrix();
      }
      this.boundCamera = null;
    }

    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    if (this.scene) {
      this.scene.environment = null;
    }

    this.canopyLeafMaterial = null;
    this.weatherParticles?.dispose();
    this.weatherParticles = null;
    this.incenseSmoke?.dispose();
    this.incenseSmoke = null;
    this.sharedMaterials = null;
    this.referenceShowController = null;
    for (const d of this.worldCraftResult?.extraDisposables ?? []) {
      d.dispose();
    }
    this.worldCraftResult = null;
    this.worldCraftBoids = [];

    this.skyMaterial = null;
    this.terrainMaterial = null;
    this.waterMaterial = null;
    this.grassMaterial = null;
    this.egretMaterial = null;
    this.motesMaterial = null;
    this.lanternSilkMaterial = null;
    this.lanternCoreMaterial = null;
    this.foliageWindUniforms = [];
    this.extraAnimatedUniforms = [];
    this.incenseSources = [];

    this.junkBoats = [];
    this.boatBaseYaws.clear();
    this.egretsMesh = null;
    this.egretOrbits = [];
    this.exclusionCircles = [];
    this.exclusionGrid.clear();
    this.exclusionGridIndexedCount = 0;
    this.worldRuntime.clearScalableFoliage();
    this.zoneMeta.clear();
    this.zoneProtectedMaterials.clear();
    this.dedupeProtectedMaterials.clear();
    this.canonicalMaterialSeeds = [];
    this.corePostProcessReady = false;
    this.lastZoneStreamPos.set(Infinity, Infinity, Infinity);
    this.lastZoneStreamTime = -1;

    this.ambientLight = null;
    this.hemiLight = null;
    this.directionalLight = null;
    this.lastDeltaTime = 0.016;
    this.lastElapsedTime = 0.0;
    this.sceneElapsedTime = 0.0;
    this.lastPerfPublishTime = -1;

    this.isInitialized = false;
  }
}
