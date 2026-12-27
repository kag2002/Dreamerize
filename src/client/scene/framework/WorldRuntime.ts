import * as THREE from 'three';
import type { CinematicPipeline } from '../postprocessing/CinematicPipeline';
import { AnimationBus } from './AnimationBus';
import { LightBudgetManager } from './LightBudgetManager';
import {
  MaterialLibrary,
  consolidateSolidMaterialsToVertexColors,
  dedupeSceneMaterials
} from './MaterialLibrary';
import { QUALITY_PRESETS, detectDefaultQualityTier, isMobileOrTabletDevice } from './QualityPreset';
import { applyBakedGroundAndCavityAO } from './BakedVertexAO';
import { batchStaticMeshesByMaterial } from './BatchedStaticMeshBuilder';
import { FoliageImpostorLodController } from './FoliageImpostorLod';
import {
  attachFallbackPmremEnvironment,
  type FallbackPmremHandle,
} from './ProceduralIblFallback';
import {
  quantizeStaticAttributesToFloat16,
  releaseStaticCpuGeometryBuffers,
} from './GpuMemoryOptimizer';
import {
  VisibilityAndShadowController,
  type VisibilityControllerOptions
} from './VisibilityAndShadowController';
import type { QualitySettings, QualityTier, WorldPerfMetrics } from './types';

const DEFAULT_FOLIAGE_PATTERN =
  /Grass|Flower|Clover|Fern|Wheat|Lavender|Rice|Lotus|Bamboo|Turf|Weed|Reed|Petal|Foliage|Canopy|Leaves|Twig|Blossom/i;
const DEFAULT_FOLIAGE_EXCLUDE_PATTERN =
  /Stone|Rock|Trunk|Pillar|Post|Spire|Basalt|Outcrop|Boid|Bird|Seagull|Butterfly|Dove|Egret|Trout|Smoke|Mote|Particle|Weather|Cloud|Star|Halo/i;

export interface ZoneStreamerControllable {
  setRadii(loadRadius: number, unloadRadius: number): void;
  setMaxLoadedZones(cap: number): void;
  getMaxLoadedZones?(): number;
  getLoadedZoneIds(): string[];
}

export interface WorldRuntimeOptions extends VisibilityControllerOptions {
  qualityTier?: QualityTier;
  enableMaterialDedupe?: boolean;
  consolidateSolids?: boolean;
  reserveLightPoolWhenEmpty?: boolean;
  autoScaleFoliage?: boolean;
  autoFoliageDistanceFade?: boolean;
  foliageFadeDistanceScale?: number;
  autoScaleZoneStreamer?: boolean;
  zoneRadiusScale?: number;
  minFoliageInstanceCount?: number;
  foliageNamePattern?: RegExp;
  foliageExcludePattern?: RegExp;
}

export interface WorldRuntimeAttachParams {
  scene: THREE.Scene;
  renderer?: THREE.WebGLRenderer | null;
  camera?: THREE.PerspectiveCamera | null;
  directionalLight?: THREE.DirectionalLight | null;
  pipeline?: CinematicPipeline | null;
  zoneStreamer?: ZoneStreamerControllable | null;
  materialLib?: MaterialLibrary<any> | null;
  sunDirection?: THREE.Vector3;
  fallbackFocusPos?: THREE.Vector3;
  protectedMaterials?: Iterable<THREE.Material | null | undefined>;
  extraMaterials?: THREE.Material[];
  canonicalMaterialSeeds?: Iterable<THREE.Material | null | undefined>;
  additionalDedupeSaved?: number;
}

/**
 * Universal runtime optimization and telemetry controller for any Dreamerize 3D world.
 * Plugs into existing and future maps to provide:
 * - QualityTier presets ('low' | 'medium' | 'high' | 'ultra') + dynamic InstancedMesh foliage density scaling
 * - Static material deduplication + optional solid-to-vertex-color consolidation
 * - Fixed-pool PointLight budget management (eliminates per-frame shader recompilations)
 * - Frustum culling restoration + distance group culling + camera-following dynamic shadow casters & cadence
 * - Standardized `getPerfMetrics()` across every world
 */
export class WorldRuntime {
  public readonly animationBus = new AnimationBus();
  public readonly lightBudgetManager = new LightBudgetManager();
  public readonly visibilityShadowController: VisibilityAndShadowController;
  public readonly foliageImpostorLod = new FoliageImpostorLodController({
    lodDistance: 65,
    maxDistance: 460,
  });
  public readonly materialLib = new MaterialLibrary();

  private qualitySettings: QualitySettings;
  private readonly options: WorldRuntimeOptions;
  private scene: THREE.Scene | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private directionalLight: THREE.DirectionalLight | null = null;
  private pipeline: CinematicPipeline | null = null;
  private readonly sunDirection = new THREE.Vector3(62, 34, -85).normalize();
  private readonly fallbackFocusPos = new THREE.Vector3(0, 2, 16);

  private scalableFoliage: Array<{ mesh: THREE.InstancedMesh; baseCount: number }> = [];
  private readonly foliageFadeMaterials = new Set<THREE.ShaderMaterial>();
  private zoneStreamer: ZoneStreamerControllable | null = null;
  private protectedMaterialsSet = new Set<THREE.Material>();
  private canonicalSeeds: THREE.Material[] = [];
  private activeMaterialLib: MaterialLibrary<any> = this.materialLib;
  private lastDedupeSaved = 0;
  private loadedZonesProvider?: () => number;
  private fallbackIbl: FallbackPmremHandle | null = null;

  constructor(options: WorldRuntimeOptions = {}) {
    this.options = options;
    const initialTier =
      options.qualityTier && QUALITY_PRESETS[options.qualityTier]
        ? options.qualityTier
        : detectDefaultQualityTier();
    this.qualitySettings = QUALITY_PRESETS[initialTier];
    if (options.fallbackFocusPos) {
      this.fallbackFocusPos.copy(options.fallbackFocusPos);
    }
    this.visibilityShadowController = new VisibilityAndShadowController(options);
  }

  public getQualityTier(): QualityTier {
    return this.qualitySettings.tier;
  }

  public getQualitySettings(): QualitySettings {
    return this.qualitySettings;
  }

  public setLoadedZonesProvider(fn: () => number): void {
    this.loadedZonesProvider = fn;
  }

  public setZoneStreamer(streamer: ZoneStreamerControllable | null): void {
    this.zoneStreamer = streamer;
    this.applyScaleQualitySettings();
  }

  public registerFoliageFadeMaterial(mat: THREE.Material | null | undefined): void {
    if (!mat) return;
    const sm = mat as THREE.ShaderMaterial;
    if (sm.isShaderMaterial && sm.uniforms?.uFadeStart && sm.uniforms?.uFadeEnd) {
      this.foliageFadeMaterials.add(sm);
    }
  }

  public registerScalableFoliage(mesh: THREE.InstancedMesh, baseCount = mesh.count): void {
    if (!mesh || !mesh.isInstancedMesh || baseCount <= 0) return;
    const existing = this.scalableFoliage.find((e) => e.mesh === mesh);
    if (existing) {
      existing.baseCount = baseCount;
    } else {
      this.scalableFoliage.push({ mesh, baseCount });
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      this.registerFoliageFadeMaterial(m);
    }
  }

  public clearScalableFoliage(): void {
    this.scalableFoliage = [];
    this.foliageFadeMaterials.clear();
  }

  public addDedupeSaved(count: number): void {
    if (count > 0) {
      this.lastDedupeSaved += count;
    }
  }

  private applyFoliageQualityScaling(): void {
    const scale = this.qualitySettings.foliageDensityScale;
    for (const entry of this.scalableFoliage) {
      entry.mesh.count = Math.max(1, Math.round(entry.baseCount * scale));
    }
  }

  private applyScaleQualitySettings(): void {
    if (this.options.autoFoliageDistanceFade !== false) {
      const fadeScale = this.options.foliageFadeDistanceScale ?? 1.0;
      const fadeStart = this.qualitySettings.foliageFadeStart * fadeScale;
      const fadeEnd = this.qualitySettings.foliageFadeEnd * fadeScale;
      for (const mat of this.foliageFadeMaterials) {
        if (mat.uniforms?.uFadeStart && mat.uniforms?.uFadeEnd) {
          mat.uniforms.uFadeStart.value = fadeStart;
          mat.uniforms.uFadeEnd.value = fadeEnd;
        }
      }
    }

    if (this.zoneStreamer && this.options.autoScaleZoneStreamer !== false) {
      const rScale = this.options.zoneRadiusScale ?? 1.0;
      const mobileScale = isMobileOrTabletDevice() ? Math.min(rScale, 0.72) : rScale;
      this.zoneStreamer.setRadii(
        Math.round(this.qualitySettings.zoneLoadRadius * mobileScale),
        Math.round(this.qualitySettings.zoneUnloadRadius * mobileScale)
      );
      const currentCap = this.zoneStreamer.getMaxLoadedZones?.() ?? Infinity;
      const targetCap = isMobileOrTabletDevice()
        ? Math.min(this.qualitySettings.maxLoadedZones, 3, currentCap)
        : this.qualitySettings.maxLoadedZones;
      this.zoneStreamer.setMaxLoadedZones(targetCap);
    }
  }

  private resolvePrimaryDirectionalLight(
    scene: THREE.Scene,
    explicit?: THREE.DirectionalLight | null
  ): THREE.DirectionalLight | null {
    if (explicit && explicit.castShadow) return explicit;
    let bestShadow: THREE.DirectionalLight | null = null;
    let bestAny: THREE.DirectionalLight | null = explicit ?? null;
    scene.traverse((obj) => {
      const dl = obj as THREE.DirectionalLight;
      if (!dl.isDirectionalLight) return;
      if (dl.castShadow && (!bestShadow || dl.intensity > bestShadow.intensity)) {
        bestShadow = dl;
      }
      if (!bestAny || dl.intensity > bestAny.intensity) {
        bestAny = dl;
      }
    });
    return bestShadow ?? bestAny;
  }

  public attach(params: WorldRuntimeAttachParams): void {
    this.scene = params.scene;
    this.renderer = params.renderer ?? null;
    this.camera = params.camera ?? null;
    this.pipeline = params.pipeline ?? null;
    if (params.zoneStreamer !== undefined) {
      this.zoneStreamer = params.zoneStreamer;
    }
    this.activeMaterialLib = params.materialLib ?? this.materialLib;

    if (params.fallbackFocusPos) {
      this.fallbackFocusPos.copy(params.fallbackFocusPos);
      this.visibilityShadowController.configure({ fallbackFocusPos: this.fallbackFocusPos });
    }

    this.directionalLight = this.resolvePrimaryDirectionalLight(
      params.scene,
      params.directionalLight
    );

    if (params.sunDirection && params.sunDirection.lengthSq() > 1e-6) {
      this.sunDirection.copy(params.sunDirection).normalize();
    } else if (this.directionalLight && this.directionalLight.position.lengthSq() > 1e-6) {
      this.sunDirection.copy(this.directionalLight.position).normalize();
    }

    // 1. Auto-discover scalable foliage InstancedMeshes if enabled
    if (this.options.autoScaleFoliage !== false) {
      const minCount = this.options.minFoliageInstanceCount ?? 400;
      const includePat = this.options.foliageNamePattern ?? DEFAULT_FOLIAGE_PATTERN;
      const excludePat = this.options.foliageExcludePattern ?? DEFAULT_FOLIAGE_EXCLUDE_PATTERN;
      params.scene.traverse((obj) => {
        const inst = obj as THREE.InstancedMesh;
        if (!inst.isInstancedMesh || inst.count < minCount) return;
        const label = `${inst.name || ''} ${inst.parent?.name || ''}`;
        if (includePat.test(label) && !excludePat.test(label)) {
          this.registerScalableFoliage(inst, inst.count);
        }
      });
    }
    this.applyFoliageQualityScaling();
    this.applyScaleQualitySettings();

    // 2. Material deduplication & optional solid vertex-color consolidation
    const protectedSet = new Set<THREE.Material>();
    if (params.protectedMaterials) {
      for (const m of params.protectedMaterials) {
        if (m) protectedSet.add(m);
      }
    }
    params.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of list) {
        if (m && (m as THREE.ShaderMaterial).isShaderMaterial) {
          protectedSet.add(m);
        }
      }
    });
    this.protectedMaterialsSet = protectedSet;

    const seeds: THREE.Material[] = [];
    if (params.canonicalMaterialSeeds) {
      for (const s of params.canonicalMaterialSeeds) {
        if (s) seeds.push(s);
      }
    }
    this.canonicalSeeds = seeds;

    let saved = params.additionalDedupeSaved ?? 0;
    if (this.options.enableMaterialDedupe !== false) {
      const dedupeRes = dedupeSceneMaterials(
        params.scene,
        protectedSet,
        params.extraMaterials,
        seeds
      );
      saved += dedupeRes.savedCount;

      if (this.options.consolidateSolids) {
        const solidRes = consolidateSolidMaterialsToVertexColors(
          params.scene,
          protectedSet,
          this.activeMaterialLib,
          params.extraMaterials
        );
        saved += solidRes.savedCount;
      }
    }
    this.lastDedupeSaved = saved;

    // 3. Pooled PointLight budget
    const reserveEmpty = this.options.reserveLightPoolWhenEmpty ?? false;
    this.lightBudgetManager.harvestFromScene(
      params.scene,
      this.qualitySettings.maxActivePointLights,
      reserveEmpty
    );

    // 4. Frustum culling restoration + distance culling + dynamic shadow caster controller
    this.visibilityShadowController.initialize(
      params.scene,
      this.directionalLight,
      this.renderer ?? undefined,
      this.qualitySettings,
      this.sunDirection
    );

    // 4b. On mobile/tablet, apply zero-cost baked AO, batch static meshes, cap anisotropy, quantize normals/UVs to Float16, and release CPU buffers
    if (isMobileOrTabletDevice()) {
      const mobileGeoOpts = {
        excludeNames: [/InteractiveHeritageCutouts|Terrain|Water|Sky|Clickable|HitMesh/i],
      };
      this.capTextureAnisotropy(params.scene, 4);
      applyBakedGroundAndCavityAO(params.scene, mobileGeoOpts);
      batchStaticMeshesByMaterial(params.scene, mobileGeoOpts);
      this.foliageImpostorLod.registerFromRoot(params.scene);
      quantizeStaticAttributesToFloat16(params.scene, mobileGeoOpts);
      releaseStaticCpuGeometryBuffers(params.scene, mobileGeoOpts);
    }

    // 4c. Attach lightweight one-shot sky-ground PMREM IBL fallback if world lacks custom scene.environment
    if (!params.scene.environment && this.renderer) {
      this.fallbackIbl?.dispose();
      this.fallbackIbl = attachFallbackPmremEnvironment(params.scene, this.renderer);
    }

    // 5. Pipeline & initial focus update
    this.pipeline?.setQualityTier(this.qualitySettings.tier);
    const initialFocus =
      this.camera && this.camera.position.lengthSq() >= 1e-6
        ? this.camera.position
        : this.fallbackFocusPos;
    this.foliageImpostorLod.update(initialFocus, true);
    this.lightBudgetManager.update(initialFocus, true);
    this.visibilityShadowController.update(this.camera, 0, true);
  }

  /**
   * Optimizes and registers a dynamically streamed zone group when loaded after `attach()`.
   * Deduplicates & consolidates static materials, harvests PointLights into the pool, and registers
   * distance-culling & dynamic shadow casters.
   */
  public handleZoneLoaded(group: THREE.Object3D): string[] {
    if (!this.scene) return [];
    if (this.options.enableMaterialDedupe !== false) {
      const zDedupe = dedupeSceneMaterials(
        group,
        this.protectedMaterialsSet,
        undefined,
        this.canonicalSeeds
      );
      let zSolidSaved = 0;
      if (this.options.consolidateSolids) {
        const zSolid = consolidateSolidMaterialsToVertexColors(
          group,
          this.protectedMaterialsSet,
          this.activeMaterialLib
        );
        zSolidSaved = zSolid.savedCount;
      }
      this.lastDedupeSaved += zDedupe.savedCount + zSolidSaved;
    }
    const lightIds = this.lightBudgetManager.harvestFromGroup(group);
    this.visibilityShadowController.registerGroup(group);
    if (isMobileOrTabletDevice()) {
      const mobileGeoOpts = {
        excludeNames: [/InteractiveHeritageCutouts|Terrain|Water|Sky|Clickable|HitMesh/i],
      };
      this.capTextureAnisotropy(group, 4);
      applyBakedGroundAndCavityAO(group, mobileGeoOpts);
      batchStaticMeshesByMaterial(group, mobileGeoOpts);
      this.foliageImpostorLod.registerFromRoot(group);
      quantizeStaticAttributesToFloat16(group, mobileGeoOpts);
      releaseStaticCpuGeometryBuffers(group, mobileGeoOpts);
    }
    return lightIds;
  }

  private capTextureAnisotropy(root: THREE.Object3D, maxAniso: number): void {
    const visited = new Set<string>();
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of list) {
        if (!m) continue;
        const rec = m as unknown as Record<string, unknown>;
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'bumpMap', 'emissiveMap']) {
          const tex = rec[k] as THREE.Texture | undefined;
          if (tex && tex.isTexture && !visited.has(tex.uuid)) {
            visited.add(tex.uuid);
            if (tex.anisotropy > maxAniso) {
              tex.anisotropy = maxAniso;
              tex.needsUpdate = true;
            }
          }
        }
      }
    });
  }

  /**
   * Unregisters a dynamically streamed zone group and removes its harvested PointLights on unload.
   */
  public handleZoneUnloaded(group: THREE.Object3D, lightIds?: readonly string[]): void {
    if (!this.scene) return;
    if (lightIds && lightIds.length > 0) {
      this.lightBudgetManager.removeByIds(lightIds);
    }
    this.foliageImpostorLod.unregisterGroup(group);
    this.visibilityShadowController.unregisterGroup(group);
  }

  public setQualityTier(tier: QualityTier): void {
    const preset = QUALITY_PRESETS[tier];
    if (!preset) return;
    this.qualitySettings = preset;
    this.applyScaleQualitySettings();
    if (!this.scene) return;

    this.applyFoliageQualityScaling();
    this.pipeline?.setQualityTier(tier);
    this.visibilityShadowController.applyQuality(preset);
    this.lightBudgetManager.setPoolSize(preset.maxActivePointLights, this.scene);

    const rAny = this.renderer as unknown as {
      setPixelRatio?: (v: number) => void;
    } | null;
    if (rAny && typeof rAny.setPixelRatio === 'function' && typeof window !== 'undefined') {
      rAny.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.dprCap));
    }

    const camPos =
      this.camera && this.camera.position.lengthSq() >= 1e-6
        ? this.camera.position
        : this.fallbackFocusPos;
    this.visibilityShadowController.update(this.camera, 0, true);
    this.lightBudgetManager.update(camPos, true);
  }

  public update(camera: THREE.PerspectiveCamera | null | undefined, elapsedTime: number): void {
    if (!this.scene) return;
    if (camera) {
      this.camera = camera;
    }
    this.animationBus.update(elapsedTime);
    const camPos =
      this.camera && this.camera.position.lengthSq() >= 1e-6
        ? this.camera.position
        : this.fallbackFocusPos;
    this.foliageImpostorLod.update(camPos);
    this.visibilityShadowController.update(this.camera, elapsedTime);
    this.lightBudgetManager.update(camPos);
  }

  public getPerfMetrics(): WorldPerfMetrics {
    let totalMeshes = 0;
    let instancedMeshes = 0;
    let totalInstances = 0;
    let totalTriangles = 0;
    let visibleTriangles = 0;
    let frustumCulledOffCount = 0;
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    const texs = new Set<THREE.Texture>();

    if (this.scene) {
      this.scene.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (!m.isMesh) return;
        totalMeshes++;
        if (!m.frustumCulled) frustumCulledOffCount++;

        const g = m.geometry;
        if (g) geos.add(g);
        const idx = g?.index;
        const pos = g?.attributes?.position;
        const baseTris = idx ? idx.count / 3 : pos ? pos.count / 3 : 0;
        const inst = (m as THREE.InstancedMesh).isInstancedMesh
          ? (m as THREE.InstancedMesh).count
          : 1;
        if ((m as THREE.InstancedMesh).isInstancedMesh) {
          instancedMeshes++;
          totalInstances += inst;
        }
        const meshTris = baseTris * inst;
        totalTriangles += meshTris;

        let chainVis = true;
        let cur: THREE.Object3D | null = m;
        while (cur) {
          if (!cur.visible) {
            chainVis = false;
            break;
          }
          cur = cur.parent;
        }
        if (chainVis) visibleTriangles += meshTris;

        const matList = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of matList) {
          if (!mat || mats.has(mat)) continue;
          mats.add(mat);
          for (const v of Object.values(mat)) {
            if (v && (v as THREE.Texture).isTexture) {
              texs.add(v as THREE.Texture);
            }
          }
          const uniforms = (mat as THREE.ShaderMaterial).uniforms;
          if (uniforms) {
            for (const u of Object.values(uniforms)) {
              if (u?.value && (u.value as THREE.Texture).isTexture) {
                texs.add(u.value as THREE.Texture);
              }
            }
          }
        }
      });
    }

    const lightStats = this.lightBudgetManager.getStats();
    const visStats = this.visibilityShadowController.getStats();
    return {
      qualityTier: this.qualitySettings.tier,
      totalMeshes,
      instancedMeshes,
      totalInstances,
      totalTriangles: Math.round(totalTriangles),
      visibleTriangles: Math.round(visibleTriangles),
      uniqueGeometries: geos.size,
      uniqueMaterials: mats.size,
      uniqueTextures: texs.size,
      frustumCulledOffCount,
      managedPointLightsTotal: lightStats.managedTotal,
      pooledPointLightsCount: lightStats.poolSize,
      activePointLightsCount: lightStats.activeCount,
      activeShadowCasters: visStats.activeShadowCasters,
      activeShadowCasterTriangles: visStats.activeShadowCasterTriangles,
      totalLandmarkGroups: visStats.totalLandmarkGroups,
      visibleLandmarkGroups: visStats.visibleLandmarkGroups,
      deduplicatedMaterialsSaved: this.lastDedupeSaved,
      loadedZonesCount: this.loadedZonesProvider
        ? this.loadedZonesProvider()
        : this.zoneStreamer
          ? this.zoneStreamer.getLoadedZoneIds().length
          : undefined
    };
  }

  public dispose(): void {
    this.fallbackIbl?.dispose();
    this.fallbackIbl = null;
    this.foliageImpostorLod.dispose();
    this.lightBudgetManager.dispose();
    this.visibilityShadowController.dispose();
    this.materialLib.dispose();
    this.animationBus.clear();
    this.scalableFoliage = [];
    this.foliageFadeMaterials.clear();
    this.zoneStreamer = null;
    this.protectedMaterialsSet.clear();
    this.canonicalSeeds = [];
    this.scene = null;
    this.renderer = null;
    this.camera = null;
    this.directionalLight = null;
    this.pipeline = null;
    this.lastDedupeSaved = 0;
  }
}
