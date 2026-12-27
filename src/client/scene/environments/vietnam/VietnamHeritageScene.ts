import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { ISpace, IPointOfInterest, ISpawnPoint, IWanderBounds } from '../../ISpace';
import { SpaceConfig } from '../../../../shared/types/space';
import { ThreeResourceDisposer } from '../../ThreeResourceDisposer';
import { CinematicPipeline } from '../../postprocessing/CinematicPipeline';
import { createGrassSwayMaterial } from '../../shaders/grassSwayShader';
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
} from '../../textures/pbrTextures';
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
} from '../../textures/vietnamBrickPbrTextures';
import {
  createHueImperialMaterialPack,
  isHeadlessRenderer,
  HueImperialMaterialPack
} from '../../textures/hueImperialPbrTextures';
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
} from '../../shaders/vietnamHeritageShader';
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
} from '../../shaders/livingNatureSystem';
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
import { LivingBoidsHandle } from '../../shaders/livingNatureSystem';
import { VIETNAM_LANDMARK_REGISTRY } from '../../vietnam/core/LandmarkRegistry';
import { MaterialLibrary } from '../../framework/MaterialLibrary';
import { ResourceScope } from '../../framework/ResourceScope';
import { ZoneStreamer } from '../../framework/ZoneStreamer';
import { SpatialHashGrid2D } from '../../framework/SpatialHashGrid';
import { PartsBuilder } from '../../framework/PartsBuilder';
import { WorldRuntime } from '../../framework/WorldRuntime';
import { isMobileOrTabletDevice } from '../../framework/QualityPreset';
import {
  buildChunkedTerrainGroup,
  buildWarpedWaterMesh
} from '../../framework/TerrainChunkBuilder';
import {
  buildOrganicBotanicalTree,
  createBranchLeafSprayGeometry,
  BranchLeafAnchor
} from '../../framework/BotanicalTreeBuilder';
import { SpatialPlacementRegistry } from '../../framework/SpatialPlacementRegistry';
import type {
  VietnamPerfMetrics,
  VietnamQualityTier,
  VietnamRegionKey,
  VietnamStreamingMode,
  ZoneBuildContext,
  ZoneDescriptor,
  ZoneHandle
} from '../../vietnam/core/types';
import {
  VIETNAM_LANDMARK_SPECS,
  VIETNAM_PLAZA_EXCLUSION_HALOS,
  VIETNAM_WANDER_WAYPOINTS
} from '../../vietnam/data/landmarks';
import { toVietnamAudioConfig } from './audioConfig';
import {
  createPbrAssets as createPbrAssetsImpl,
  createSharedMaterials as createSharedMaterialsImpl,
  buildTerrain as buildTerrainImpl,
  buildKhueVanCacAndPlaza as buildKhueVanCacAndPlazaImpl
} from './builders/pbrTerrainAndKhueVanCac';
import {
  buildSapaRiceTerraces as buildSapaRiceTerracesImpl,
  buildBambooGroves as buildBambooGrovesImpl
} from './builders/sapaTerracesAndBamboo';
import {
  buildFlameAndBanyanTrees as buildFlameAndBanyanTreesImpl,
  buildMeadowGrass as buildMeadowGrassImpl,
  buildWhiteEgrets as buildWhiteEgretsImpl,
  updateJunkBoats as updateJunkBoatsImpl,
  setAtmosphereState as setAtmosphereStateImpl
} from './builders/treesGrassEgretsAndAtmosphere';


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

export interface EgretOrbit {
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
 * VietnamHeritageScene ("Việt Nam Kỳ Vĩ - Danh Thắng Di Sản")
 *
 * True 1:1 human-scale golden-hour 3-region Vietnamese heritage panorama (4800m × 4800m, wanderRadius: 1450m):
 * - Khuê Văn Các (Văn Miếu - Hà Nội) with 4 open corner pillars, 8 curved roofs, 4 sunburst windows & Trống Đồng plaza
 * - Chùa Một Cột (One Pillar Pagoda) & formal 34m × 34m Hồ Linh Chiểu Lotus Pond
 * - Tháp Rùa (Hoàn Kiếm Turtle Tower) on Gò Rùa mossy rock islet
 * - Cầu Vàng (Golden Bridge - Bà Nà Hills, 150m span) cradled by TWO 26m sculpted stone Giant Hands
 * - Vịnh Hạ Long (42 towering 48–85m limestone karsts + Hòn Trống Mái + 3 sailing 22m *cánh dơi* junk boats)
 * - Ruộng Bậc Thang Mù Cang Chải (sweeping emerald/golden terraced rice slopes)
 * - Living Bamboo Groves, Flame/Banyan Trees, Swaying Grass, Golden Motes & White Egrets
 * - 14 Outer Grand Cultural Sanctuaries reconstructing all 15 Vietnam Reference Cultural Zones at 1:1 macro scale
 */
export const _vnAtmosSunDir = new THREE.Vector3();
export const _vnZenithDay = new THREE.Color('#0f45a8');
export const _vnZenithDusk = new THREE.Color('#0d3278');
export const _vnZenithNight = new THREE.Color('#09132e');
export const _vnHorizDay = new THREE.Color('#8ac4f6');
export const _vnHorizDusk = new THREE.Color('#f5b56c');
export const _vnHorizNight = new THREE.Color('#1e2742');
export const _vnFogDuskTint = new THREE.Color('#d9ae89');
export const _vnSunDay = new THREE.Color('#fff5e0');
export const _vnSunDusk = new THREE.Color('#ffb156');
export const _vnSunNight = new THREE.Color('#7fa3e8');
export const _vnTmpTopCol = new THREE.Color();
export const _vnTmpHorizCol = new THREE.Color();
export const _vnTmpMidCol = new THREE.Color();
export const _vnTmpFogCol = new THREE.Color();
export const _vnTmpSunCol = new THREE.Color();

export class VietnamHeritageScene implements ISpace {
  readonly id = 'space-vietnam-heritage';
  readonly name = 'Việt Nam Kỳ Vĩ - Danh Thắng Di Sản';
  readonly slug = 'vietnam-heritage';

  /** @internal */ scene: THREE.Scene;
  /** @internal */ hueMoatUniforms?: { uTime: { value: number }; uNightAmount: { value: number }; uDuskAmount: { value: number } };
  /** @internal */ currentConfig: SpaceConfig | null = null;
  /** @internal */ isInitialized = false;
  /** @internal */ hasUserMutation = false;
  public onConfigUpdate?: (config: SpaceConfig) => void;

  public get config(): SpaceConfig | null {
    return this.currentConfig;
  }

  /** @internal */ pipeline: CinematicPipeline | null = null;
  /** @internal */ lastDeltaTime = 0.016;
  /** @internal */ lastElapsedTime = 0.0;
  /** @internal */ sceneElapsedTime = 0.0;

  /** @internal */ boundRenderer: THREE.WebGLRenderer | null = null;
  /** @internal */ boundCamera: THREE.PerspectiveCamera | null = null;
  /** @internal */ prevCameraNear = 0.1;
  /** @internal */ prevCameraFar = 1000;
  /** @internal */ prevShadowEnabled = false;
  /** @internal */ prevShadowAutoUpdate = true;
  /** @internal */ prevShadowType: THREE.ShadowMapType = THREE.PCFSoftShadowMap;
  /** @internal */ envRenderTarget: THREE.WebGLRenderTarget | null = null;

  /** @internal */ readonly streamingMode: VietnamStreamingMode;
  /** @internal */ readonly worldRuntime: WorldRuntime;
  /** @internal */ readonly sunDirection = new THREE.Vector3(68, 34, -76).normalize();
  /** @internal */ lastPerfPublishTime = -1;

  /** @internal */ materialLib: MaterialLibrary<VietnamSharedMaterials> | null = null;
  /** @internal */ signageAtlas: SignageAtlas | null = null;
  /** @internal */ sharedShaders: VietnamSharedShaders | null = null;
  /** @internal */ cachedTextures: VietnamCachedTextures | null = null;
  /** @internal */ zoneStreamer: ZoneStreamer<
    VietnamRegionKey,
    VietnamSharedMaterials,
    JunkBoatMotion
  > | null = null;
  /** @internal */ zoneProtectedMaterials = new Set<THREE.Material>();
  /** @internal */ dedupeProtectedMaterials = new Set<THREE.Material>();
  /** @internal */ canonicalMaterialSeeds: THREE.Material[] = [];
  /** @internal */ corePostProcessReady = false;
  /** @internal */ zoneMeta = new Map<string, { lightIds: string[]; movers?: JunkBoatMotion[] }>();
  /** @internal */ readonly lastZoneStreamPos = new THREE.Vector3(Infinity, Infinity, Infinity);
  /** @internal */ lastZoneStreamTime = -1;

  /** @internal */ ambientLight: THREE.AmbientLight | null = null;
  /** @internal */ hemiLight: THREE.HemisphereLight | null = null;
  /** @internal */ directionalLight: THREE.DirectionalLight | null = null;

  /** @internal */ skyMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ terrainMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ waterMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ grassMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ egretMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ motesMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ lanternSilkMaterial: THREE.MeshStandardMaterial | null = null;
  /** @internal */ lanternCoreMaterial: THREE.MeshStandardMaterial | null = null;
  /** @internal */ canopyLeafMaterial: THREE.MeshStandardMaterial | null = null;
  /** @internal */ weatherParticles: WeatherParticlesHandle | null = null;
  /** @internal */ incenseSmoke: IncenseSmokeHandle | null = null;
  /** @internal */ sharedMaterials: VietnamSharedMaterials | null = null;
  /** @internal */ referenceShowController: VietnamReferenceShowController | null = null;
  /** @internal */ worldCraftResult: VietnamWorldCraftResult | null = null;
  /** @internal */ worldCraftBoids: LivingBoidsHandle[] = [];
  /** @internal */ lanternAnimUniform = { uTime: { value: 0.0 } };
  /** @internal */ baseLanternIntensity = 1.95;

  /** @internal */ pbrSets: PbrTextureSet[] = [];
  /** @internal */ extraTextures: THREE.Texture[] = [];
  /** @internal */ extraMaterials: THREE.Material[] = [];
  /** @internal */ foliageWindUniforms: Array<{ uTime: { value: number }; uWindSpeed: { value: number } }> = [];
  /** @internal */ extraAnimatedUniforms: Array<{ uTime: { value: number }; uWindSpeed?: { value: number } }> = [];
  /** @internal */ incenseSources: Array<{ x: number; y: number; z: number; scale?: number }> = [];

  /** @internal */ junkBoats: JunkBoatMotion[] = [];
  /** @internal */ boatBaseYaws = new Map<THREE.Group, number>();
  /** @internal */ egretsMesh: THREE.InstancedMesh | null = null;
  /** @internal */ egretOrbits: EgretOrbit[] = [];
  /** @internal */ exclusionCircles: ExclusionCircle[] = [];
  /** @internal */ readonly exclusionGrid = new SpatialHashGrid2D<ExclusionCircle>(80);
  /** @internal */ readonly placementRegistry = new SpatialPlacementRegistry(24);
  /** @internal */ exclusionGridIndexedCount = 0;

  /** @internal */ readonly tmpMat = new THREE.Matrix4();
  /** @internal */ readonly tmpPos = new THREE.Vector3();
  /** @internal */ readonly tmpQuat = new THREE.Quaternion();
  /** @internal */ readonly tmpScale = new THREE.Vector3();
  /** @internal */ readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  /** @internal */ readonly tmpSunNdc = new THREE.Vector3();
  /** @internal */ readonly tmpForward = new THREE.Vector3();
  /** @internal */ readonly sunScreenPosBuf: [number, number] = [0.5, 0.5];

  constructor(options?: VietnamHeritageSceneOptions) {
    this.streamingMode =
      options?.streamingMode ?? (isMobileOrTabletDevice() ? 'proximity' : 'all');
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
      this.prevCameraNear = camera.near;
      this.prevCameraFar = camera.far;
      const isLowTier = this.worldRuntime.getQualitySettings().tier === 'low';
      // Keep camera.far beyond SkyDome radius (4200) so the sky never clips black; raise near on low tier for depth precision.
      camera.near = Math.max(camera.near, isLowTier ? 0.9 : 0.6);
      camera.far = 4500;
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
        color: config?.fog?.color ?? '#e6c49e',
        density: config?.fog?.density ?? 0.000072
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
          color: config?.lighting?.ambient?.color ?? '#6a82a4',
          intensity: config?.lighting?.ambient?.intensity ?? 0.28
        },
        directional: {
          color: config?.lighting?.directional?.color ?? '#ffbe6b',
          intensity: config?.lighting?.directional?.intensity ?? 4.15,
          position: config?.lighting?.directional?.position ?? [76, 32, -54],
          castShadow: config?.lighting?.directional?.castShadow ?? true
        },
        pointLights: config?.lighting?.pointLights ?? []
      },
      shaders: config?.shaders ?? {
        grassSway: { stiffness: 0.5, windInfluence: 0.85, noiseScale: 0.24 },
        flowerFlutter: { frequency: 2.2, amplitude: 0.3 }
      },
      audio: (() => {
        const defaultAudio = toVietnamAudioConfig();
        const rawUrl = config?.audio?.sourceUrl;
        const isLegacyDefault = !rawUrl || rawUrl === '/music/vietnam-1.mp3';
        return {
          ...defaultAudio,
          trackId: config?.audio?.trackId ?? defaultAudio.trackId,
          name: isLegacyDefault ? defaultAudio.name : (config?.audio?.name ?? defaultAudio.name),
          sourceUrl: isLegacyDefault ? defaultAudio.sourceUrl : rawUrl,
          playlist: config?.audio?.playlist?.length ? config.audio.playlist : defaultAudio.playlist,
          shuffle: config?.audio?.shuffle ?? defaultAudio.shuffle,
          defaultVolume: config?.audio?.defaultVolume ?? defaultAudio.defaultVolume,
          loop: config?.audio?.loop ?? defaultAudio.loop,
          ambientType: 'audio_buffer' as const,
          reverb: config?.audio?.reverb ?? defaultAudio.reverb
        };
      })(),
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

    this.hemiLight = new THREE.HemisphereLight('#ffd296', '#2a3a26', 0.42);
    this.scene.add(this.hemiLight);

    const qualitySettings = this.worldRuntime.getQualitySettings();
    const dirPos = this.currentConfig.lighting.directional.position;
    this.directionalLight = new THREE.DirectionalLight(
      this.currentConfig.lighting.directional.color,
      this.currentConfig.lighting.directional.intensity
    );
    this.directionalLight.position.set(dirPos[0], dirPos[1], dirPos[2]);
    this.directionalLight.castShadow =
      qualitySettings.tier !== 'low' && (this.currentConfig.lighting.directional.castShadow ?? true);
    this.directionalLight.shadow.mapSize.set(
      qualitySettings.shadowMapSize,
      qualitySettings.shadowMapSize
    );
    this.directionalLight.shadow.camera.near = 10;
    this.directionalLight.shadow.camera.far = 720;
    const hs = Math.max(qualitySettings.shadowFrustumHalfSize, 180);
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
    // Pass target-shifted getHeight wrappers so relocated clusters sample their exact new terrain (zero floating).
    const capitalTrioCtx = {
      ...builderCtx,
      getHeight: (x: number, z: number) =>
        x < 0 ? getVietnamHeritageHeight(x + 600, z + 680) : getVietnamHeritageHeight(x, z),
    };
    const capitalTrioResult = buildHanoiCapitalTrioLandmarks(capitalTrioCtx);
    this.extraAnimatedUniforms.push(...capitalTrioResult.flagUniforms);

    const baiDinhYenTuResult = buildBaiDinhYenTuLandmarks(builderCtx);
    this.extraAnimatedUniforms.push(...baiDinhYenTuResult.flagUniforms);

    const thienMuThanhNhaHoCtx = {
      ...builderCtx,
      getHeight: (x: number, z: number) =>
        z < 0 ? getVietnamHeritageHeight(x + 520, z - 120) : getVietnamHeritageHeight(x + 1720, z - 780),
    };
    const thienMuThanhNhaHoResult = buildThienMuThanhNhaHoLandmarks(thienMuThanhNhaHoCtx);
    this.extraAnimatedUniforms.push(...thienMuThanhNhaHoResult.animatedUniforms);

    const bienDaoSaigonTayNinhResult = buildBienDaoSaigonTayNinhLandmarks(builderCtx);
    this.extraAnimatedUniforms.push(...bienDaoSaigonTayNinhResult.flagUniforms);
    for (const sb of bienDaoSaigonTayNinhResult.southernBoats) {
      this.boatBaseYaws.set(sb.group, sb.group.rotation.y);
      this.junkBoats.push(sb);
    }

    // Apply exact collision-free target offsets matching the shifted heightfield terraces & landmarks.ts:
    const baDinhGrp = this.scene.getObjectByName('BaDinhMausoleumComplex');
    if (baDinhGrp) {
      baDinhGrp.position.x += 600;
      baDinhGrp.position.z += 680;
    }
    const thienMuGrp = this.scene.getObjectByName('ThienMuPagodaHueComplex');
    if (thienMuGrp) {
      thienMuGrp.position.x += 1720;
      thienMuGrp.position.z -= 780;
    }
    const thanhNhaHoGrp = this.scene.getObjectByName('ThanhNhaHoCitadelComplex');
    if (thanhNhaHoGrp) {
      thanhNhaHoGrp.position.x += 520;
      thanhNhaHoGrp.position.z -= 120;
    }
    const hoangSaGrp = this.scene.getObjectByName('HoangSaArchipelagoGroup');
    if (hoangSaGrp) hoangSaGrp.position.x -= 300;
    const truongSaGrp = this.scene.getObjectByName('TruongSaAndDK1Complex');
    if (truongSaGrp) {
      truongSaGrp.position.x -= 280;
      truongSaGrp.position.z -= 120;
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

    this.weatherParticles = createWeatherParticlesSystem({
      count: qualitySettings.tier === 'low' ? 250 : 900,
      radius: 64
    });
    this.scene.add(this.weatherParticles.mesh);

    // 7. CinematicPipeline ('natural' AgXToneMapping, exposure 1.02, crisp highlight bloom threshold)
    // Skip heavy HalfFloat HDR + Bloom render targets on low tier (e.g. iOS Safari) to stay under Jetsam RAM limits.
    if (qualitySettings.tier !== 'low') {
      this.pipeline = new CinematicPipeline(renderer, this.scene, camera, {
        defaultStyle: 'natural',
        bloomStrength: 0.20,
        bloomRadius: 0.34,
        bloomThreshold: 1.65,
        kuwaharaEnabled: false
      });
    } else if (renderer && (renderer as unknown as { toneMapping?: THREE.ToneMapping }).toneMapping !== undefined) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;
    }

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
    const isMobile = isMobileOrTabletDevice();
    this.zoneStreamer = new ZoneStreamer({
      mode: this.streamingMode,
      loadRadius: isMobile ? 260 : 420,
      unloadRadius: isMobile ? 330 : 510,
      maxLoadedZones: isMobile ? 3 : Infinity,
      maxHeapMB: isMobile ? 220 : Infinity,
      // Smaller per-frame build budget on low tier (phones) avoids multi-frame hitches while zones stream in.
      maxBuildMsPerFrame: qualitySettings.tier === 'low' ? 4 : 12,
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

  /** @internal */ makeZoneBuildContext(_desc: ZoneDescriptor): ZoneBuildContext {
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

  /** @internal */ handleZoneLoaded(handle: ZoneHandle): void {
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

  /** @internal */ handleZoneUnloaded(handle: ZoneHandle): void {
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

  /** @internal */ createPbrAssets(renderer?: THREE.WebGLRenderer, texSize = 512) { return createPbrAssetsImpl.call(this, renderer, texSize); }

  /** @internal */ createSharedMaterials(
    pbr: ReturnType<typeof this.createPbrAssets>
  ): VietnamSharedMaterials { return createSharedMaterialsImpl.call(this, pbr); }

  /** @internal */ syncExclusionGrid(): void {
    const len = this.exclusionCircles.length;
    if (this.exclusionGridIndexedCount > len) {
      this.exclusionGrid.clear();
      this.exclusionGridIndexedCount = 0;
    }
    for (let i = this.exclusionGridIndexedCount; i < len; i++) {
      const ec = this.exclusionCircles[i];
      this.exclusionGrid.insert(ec, ec.x, ec.z, ec.r);
      this.placementRegistry.registerCircle(ec.x, ec.z, ec.r, 'building');
    }
    this.exclusionGridIndexedCount = len;
  }

  /** @internal */ isInsideExclusionCircle(x: number, z: number, extraPadding = 0): boolean {
    if (this.exclusionCircles.length === 0) return false;
    this.syncExclusionGrid();
    return this.exclusionGrid.containsPoint(x, z, extraPadding);
  }

  /** @internal */ isExcluded(x: number, z: number, extraPadding = 0): boolean {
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

  /** @internal */ static readonly ARCH_FOOTPRINT_CIRCLES: ReadonlyArray<{ x: number; z: number; r: number }> =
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
  /** @internal */ isInsideArchitecturalFootprint(x: number, z: number, extraClearance = 0): boolean {
    if (this.isExcluded(x, z, extraClearance)) {
      return true;
    }
    if (this.placementRegistry.hasOverlap(x, z, Math.max(0.5, extraClearance), ['building', 'mountain'])) {
      return true;
    }

    // Explicit palace & temple courtyard roof rectangles
    // Văn Miếu - Quốc Tử Giám & Điện Đại Thành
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

  /** @internal */ buildSkyAndIBL(renderer: THREE.WebGLRenderer | undefined, sunDir: THREE.Vector3): void {
    // Keep SkyDome radius (2600) well inside camera.far (4500) from any point in the 1400m map so it never clips a black hole.
    const skyGeo = new THREE.SphereGeometry(2600, 32, 16);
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
        this.scene.environmentIntensity = 0.56;

        envSky.geometry.dispose();
        envSky.material.dispose();
        pmrem.dispose();
      } catch {
        // Ignore in headless mock test renderers
      }
    }
  }

  /** @internal */ buildTerrain(sunDir: THREE.Vector3, windDir2D: THREE.Vector2): void { return buildTerrainImpl.call(this, sunDir, windDir2D); }

  /** @internal */ buildBayAndLakeWater(sunDir: THREE.Vector3): void {
    this.waterMaterial = createVietnamBayWaterMaterial(sunDir);
    // Slightly bias water back in depth buffer so shallow land never flips between water and ground at distance.
    this.waterMaterial.polygonOffset = true;
    this.waterMaterial.polygonOffsetFactor = 1;
    this.waterMaterial.polygonOffsetUnits = 2;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.waterMaterial.uniforms.fogColor.value.copy(this.scene.fog.color);
      this.waterMaterial.uniforms.fogDensity.value = this.scene.fog.density;
    }

    const waterMesh = buildWarpedWaterMesh({
      name: 'HaLongAndLotusWater',
      // Extend open ocean well past terrain edge so sea merges seamlessly into horizon fog (no exposed box border).
      halfSpan: 2400,
      segments: 56,
      waterLevel: VIETNAM_WATER_LEVEL,
      material: this.waterMaterial,
      warp: true
    });
    this.scene.add(waterMesh);
  }

  /**
   * Builds Khuê Văn Các (Văn Miếu - Hà Nội) at (0, 0) at true 1:1 proportions (~9.5m tall):
   * 6.8m × 6.8m plinth, 4 OPEN corner square whitewashed brick pillars (1.0m × 1.0m × 3.4m),
   * 8 curved roofs (*lầu vuông 8 mái*), 4 circular golden sunburst windows (1.8m dia),
   * Trống Đồng Đông Sơn plaza medallion (r = 6.5m) at (0, 16), and balustrades to (0, 58).
   */
  /** @internal */ buildKhueVanCacAndPlaza(
    pbr: ReturnType<typeof this.createPbrAssets>,
    renderer?: THREE.WebGLRenderer
  ): void { return buildKhueVanCacAndPlazaImpl.call(this, pbr, renderer); }

  /**
   * Builds realistic Mù Cang Chải / Hoàng Su Phì terraced rice fields on the western slopes
   * (x in [-310, -112], z in [-112, -14]): instanced multi-stage ripening rice tufts with
   * 3 crossing arched blades + gracefully drooping golden grain panicles (*bông lúa trĩu hạt*),
   * organic curved mud-brown bund lips (*bờ ruộng*), shallow sky-reflecting flooded terrace strips,
   * stilt watch huts (*chòi gác ruộng*), bamboo waterwheel, ridge pines, farmers & water buffaloes.
   */
  /** @internal */ buildSapaRiceTerraces(pbr: ReturnType<typeof this.createPbrAssets>): void { return buildSapaRiceTerracesImpl.call(this, pbr); }

  /**
   * Builds swaying Instanced Bamboo Groves (*Lũy tre làng*) scattered across the 2200m map.
   */
  /** @internal */ buildBambooGroves(
    pbr: ReturnType<typeof this.createPbrAssets>,
    windDir2D: THREE.Vector2
  ): void { return buildBambooGrovesImpl.call(this, pbr, windDir2D); }

  /**
   * Builds 292 curated multi-species Vietnamese instanced trees (Cây Đa, Phượng Vĩ, Bằng Lăng,
   * Cây Thông highlands pines, Southern Dừa/palms, and Xà Cừ/Hoa Sữa) plus spawn hero-framing canopies.
   */
  /** @internal */ buildFlameAndBanyanTrees(pbr: ReturnType<typeof this.createPbrAssets>): void { return buildFlameAndBanyanTreesImpl.call(this, pbr); }

  /**
   * Builds 20,000 weighted swaying grass tufts, 1,800 shoreline reeds, and 2,400 meadow wildflowers
   * across Hanoi Core and the 11 regional parklands while excluding walkways and water basins.
   */
  /** @internal */ buildMeadowGrass(sunDir: THREE.Vector3, windDir2D: THREE.Vector2): void { return buildMeadowGrassImpl.call(this, sunDir, windDir2D); }

  /** @internal */ buildGoldenMotes(): void {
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

  /** @internal */ buildIncenseSmoke(windDir2D: THREE.Vector2): void {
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

  /** @internal */ buildWhiteEgrets(sunDir: THREE.Vector3): void { return buildWhiteEgretsImpl.call(this, sunDir); }

  /** @internal */ updateEgrets(elapsedTime: number): void {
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

  /** @internal */ updateJunkBoats(elapsedTime: number, cameraPos?: THREE.Vector3): void { return updateJunkBoatsImpl.call(this, elapsedTime, cameraPos); }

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

  public setAtmosphereState(state: { timeOfDay: number; weather: WeatherMode }): void { return setAtmosphereStateImpl.call(this, state); }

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

    if (this.boundCamera) {
      const targetNear = Math.min(8.0, Math.max(0.4, (this.boundCamera.position.y - 10.0) * 0.04));
      if (Math.abs(this.boundCamera.near - targetNear) > 0.08) {
        this.boundCamera.near = targetNear;
        if (typeof this.boundCamera.updateProjectionMatrix === 'function') {
          this.boundCamera.updateProjectionMatrix();
        }
      }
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
      window.__currentUserRole === 'creator' &&
      typeof fetch === 'function'
    ) {
      fetch(`/api/spaces/${encodeURIComponent(this.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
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
    const radius = Math.min(1120, this.currentConfig?.camera?.wanderRadius ?? 1120);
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
      this.boundCamera.near = this.prevCameraNear;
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
