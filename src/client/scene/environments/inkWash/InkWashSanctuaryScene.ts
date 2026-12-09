import * as THREE from 'three';
import { ISpace, IPointOfInterest, ISpawnPoint, IWanderBounds } from '../../ISpace';
import { SpaceConfig } from '../../../../shared/types/space';
import { ThreeResourceDisposer } from '../../ThreeResourceDisposer';
import { CinematicPipeline } from '../../postprocessing/CinematicPipeline';
import { WorldRuntime } from '../../framework/WorldRuntime';
import type { QualityTier, WorldPerfMetrics } from '../../framework/types';
import { isHeadlessRenderer } from '../../textures/hueImperialPbrTextures';
import { buildInkWashArchitecture, type InkWashArchitectureResult } from './architecture';
import { buildInkWashArtworks, type InkWashArtworksResult } from './artworks';
import { buildCulturalCreatures, type CulturalCreaturesResult } from './culturalCreatures';
import { buildCulturalLandmarks, type CulturalLandmarksResult } from './culturalLandmarks';
import { buildInkWashNatureFx, type InkWashNatureResult } from './natureFx';
import {
  createInkWashSharedUniforms,
  createPaperSkyDomeMaterial,
  type InkWashSharedUniforms,
} from './shaders';
import {
  BRIDGE_ARCH_HEIGHT,
  BRIDGE_Z,
  buildInkWashTerrain,
  getBridgeCenterX,
  getInkWashGroundHeight,
  getRiverCenterX,
  type InkWashTerrainResult,
} from './terrain';
import { createInkWashTextures, type InkWashTextureBundle } from './textures';
import { toInkWashAudioConfig } from './audioConfig';

export { getInkWashGroundHeight };

const _scratchCamPos = new THREE.Vector3();

export const INK_WASH_SANCTUARY_ID = 'space-ink-wash-sanctuary';
export const INK_WASH_SANCTUARY_SLUG = 'ink-wash-sanctuary';
export const INK_WASH_SANCTUARY_NAME = 'Sơn Thủy Mặc — Living Ink-Wash World';

export class InkWashSanctuaryScene implements ISpace {
  public readonly id = INK_WASH_SANCTUARY_ID;
  public readonly name = INK_WASH_SANCTUARY_NAME;
  public readonly slug = INK_WASH_SANCTUARY_SLUG;
  public config: Partial<SpaceConfig> = {
    audio: toInkWashAudioConfig(),
  };

  private scene: THREE.Scene;
  private boundCamera: THREE.PerspectiveCamera | null = null;
  private pipeline: CinematicPipeline | null = null;
  private readonly worldRuntime = new WorldRuntime({
    enableDistanceCulling: false,
    enableShadowTracking: false,
    autoScaleFoliage: false,
  });

  private textures: InkWashTextureBundle | null = null;
  private uniforms: InkWashSharedUniforms | null = null;
  private terrain: InkWashTerrainResult | null = null;
  private architecture: InkWashArchitectureResult | null = null;
  private artworks: InkWashArtworksResult | null = null;
  private natureFx: InkWashNatureResult | null = null;
  private culturalLandmarks: CulturalLandmarksResult | null = null;
  private culturalCreatures: CulturalCreaturesResult | null = null;
  private keyDirectionalLight: THREE.DirectionalLight | null = null;

  private baseFogDensity = 0.00145;
  private readonly baseRevealRadius = 135;
  private readonly baseMistOpacity = 1.0;
  private lastDeltaTime = 0.016;
  private lastElapsedTime = 0;
  private initialized = false;

  constructor() {
    this.scene = new THREE.Scene();
  }

  public getScene(): THREE.Scene {
    return this.scene;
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

  public async init(
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
    config?: SpaceConfig
  ): Promise<void> {
    if (this.initialized) return;
    this.boundCamera = camera ?? null;
    if (config) {
      this.config = {
        ...config,
        audio: config.audio ?? toInkWashAudioConfig(),
      };
    }

    this.baseFogDensity = config?.fog?.density ?? 0.00145;
    const bgHex = config?.sky?.topColor ?? '#f4efe6';
    const fogHex = config?.fog?.color ?? '#efe8da';

    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.FogExp2(fogHex, this.baseFogDensity);
    // Pure matte NPR ink-wash: intentionally no PBR specular environment map
    this.scene.environment = null;

    const headless = isHeadlessRenderer(renderer);

    const hemiLight = new THREE.HemisphereLight('#f9f4ea', '#cdc6b6', 1.12);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff5e4', 1.28);
    keyLight.position.set(65, 140, -180);
    this.scene.add(keyLight);
    this.keyDirectionalLight = keyLight;

    const rimLight = new THREE.DirectionalLight('#e2e5ea', 0.5);
    rimLight.position.set(-90, 68, 120);
    this.scene.add(rimLight);

    this.textures = createInkWashTextures(headless ? undefined : renderer);
    this.uniforms = createInkWashSharedUniforms(this.textures);
    this.uniforms.uRevealRadius.value = this.baseRevealRadius;
    this.uniforms.uRevealEnabled.value = 1.0;
    this.uniforms.uWindStrength.value = config?.wind?.speed ? Math.max(0.2, config.wind.speed) : 1.0;
    this.uniforms.uMistDensity.value = this.baseMistOpacity;

    const skyGeo = new THREE.SphereGeometry(1200, 32, 20);
    const skyMat = createPaperSkyDomeMaterial(this.uniforms);
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    skyDome.name = 'XuanPaperSkyDome';
    skyDome.frustumCulled = false;
    this.scene.add(skyDome);

    this.terrain = buildInkWashTerrain(this.uniforms);
    this.scene.add(this.terrain.group);

    this.architecture = buildInkWashArchitecture(this.uniforms, this.textures);
    this.scene.add(this.architecture.group);

    this.artworks = buildInkWashArtworks(this.uniforms, this.textures);
    this.scene.add(this.artworks.group);

    this.culturalLandmarks = buildCulturalLandmarks(this.uniforms, this.textures);
    this.scene.add(this.culturalLandmarks.group);

    this.natureFx = buildInkWashNatureFx(this.uniforms, this.textures);
    this.scene.add(this.natureFx.group);

    this.culturalCreatures = buildCulturalCreatures(this.uniforms);
    this.scene.add(this.culturalCreatures.group);

    if (!headless && renderer && camera) {
      try {
        this.pipeline = new CinematicPipeline(renderer, this.scene, camera, {
          defaultStyle: 'natural',
          bloomStrength: 0.0,
          bloomRadius: 0.35,
          bloomThreshold: 1.15,
          kuwaharaEnabled: false,
        });
      } catch {
        this.pipeline = null;
      }
    }

    if (camera) {
      this.worldRuntime.attach({
        scene: this.scene,
        renderer: headless ? null : renderer,
        camera,
        directionalLight: this.keyDirectionalLight,
        pipeline: this.pipeline,
        fallbackFocusPos: new THREE.Vector3(4.0, 9.5, -24.0),
      });
    }

    this.initialized = true;
    this.update(0.016, 0);
  }

  private applyAerialClarity(camY: number): void {
    if (!this.uniforms) return;
    const aerialBoost = THREE.MathUtils.clamp((camY - 30) / 90, 0, 1);
    this.uniforms.uRevealRadius.value = this.baseRevealRadius + aerialBoost * 520;
    this.uniforms.uMistDensity.value = this.baseMistOpacity * (1.0 - aerialBoost * 0.94);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = this.baseFogDensity * (1.0 - aerialBoost * 0.94);
    }
  }

  public update(deltaTime: number, elapsedTime: number): void {
    if (!this.initialized || !this.uniforms) return;
    const safeDt = Number.isFinite(deltaTime) ? Math.min(Math.max(deltaTime, 0), 0.1) : 0.016;
    const safeElapsed = Number.isFinite(elapsedTime) ? elapsedTime : 0;
    this.lastDeltaTime = safeDt;
    this.lastElapsedTime = safeElapsed;

    this.uniforms.uTime.value = safeElapsed;

    if (this.boundCamera) {
      this.boundCamera.getWorldPosition(_scratchCamPos);
      this.uniforms.uCameraPos.value.copy(_scratchCamPos);
      this.applyAerialClarity(_scratchCamPos.y);
    }

    this.architecture?.update(safeDt, safeElapsed);
    this.artworks?.update(safeDt, safeElapsed);
    this.culturalLandmarks?.update(safeDt, safeElapsed);
    this.natureFx?.update(safeDt, safeElapsed);
    this.culturalCreatures?.update(safeDt, safeElapsed);

    if (this.boundCamera) {
      this.worldRuntime.update(this.boundCamera, safeElapsed);
    }
  }

  public render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    if (!this.initialized) return;
    if (this.uniforms) {
      camera.getWorldPosition(_scratchCamPos);
      this.uniforms.uCameraPos.value.copy(_scratchCamPos);
      this.applyAerialClarity(_scratchCamPos.y);
    }

    if (this.pipeline && this.worldRuntime.getQualityTier() !== 'low') {
      this.pipeline.render(this.lastDeltaTime, this.lastElapsedTime);
      return;
    }
    renderer?.render?.(this.scene, camera);
  }

  public updateConfig(newConfig: Partial<SpaceConfig>): void {
    if (newConfig.fog) {
      if (typeof newConfig.fog.density === 'number') {
        this.baseFogDensity = newConfig.fog.density;
        if (this.scene.fog instanceof THREE.FogExp2) {
          this.scene.fog.density = newConfig.fog.density;
        }
      }
      if (newConfig.fog.color && this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.set(newConfig.fog.color);
      }
    }
    if (newConfig.wind && this.uniforms && typeof newConfig.wind.speed === 'number') {
      this.uniforms.uWindStrength.value = Math.max(0.2, newConfig.wind.speed);
    }
  }

  public getGroundHeight(x: number, z: number): number {
    return getInkWashGroundHeight(x, z);
  }

  public getSpawnPoint(): ISpawnPoint {
    const sx = 28.0;
    const sz = 88.0;
    const sy = getInkWashGroundHeight(sx, sz) + 1.85;
    return {
      position: new THREE.Vector3(sx, sy, sz),
      lookAt: new THREE.Vector3(4.0, 9.5, -24.0),
    };
  }

  public getWanderBounds(): IWanderBounds {
    return {
      radius: 240,
      center: new THREE.Vector3(0, 0, 0),
      minX: -240,
      maxX: 240,
      minZ: -240,
      maxZ: 240,
    };
  }

  public getPointsOfInterest(): IPointOfInterest[] {
    const bx = getBridgeCenterX();
    const dgX = getRiverCenterX(-48);
    return [
      {
        name: 'Lầu Thủy Tạ',
        position: new THREE.Vector3(-12.5, 4.8, -9.0),
        lookAt: new THREE.Vector3(-26.0, 5.4, -18.0),
        region: 'Trung tâm',
        dwellTime: 7,
      },
      {
        name: 'Cầu Mực Vòm Cong',
        position: new THREE.Vector3(bx + 18.5, 5.2, BRIDGE_Z + 16.0),
        lookAt: new THREE.Vector3(bx, BRIDGE_ARCH_HEIGHT + 0.8, BRIDGE_Z),
        region: 'Trung tâm',
        dwellTime: 7,
      },
      {
        name: 'Long Môn Hóa Rồng',
        position: new THREE.Vector3(dgX + 22.0, 9.5, -26.0),
        lookAt: new THREE.Vector3(dgX, 7.5, -48.0),
        region: 'Trung tâm',
        dwellTime: 7,
      },
      {
        name: 'Vách Tùng Huyền',
        position: new THREE.Vector3(-42.0, 12.8, 28.5),
        lookAt: new THREE.Vector3(-55.0, 11.8, 18.0),
        region: 'Trung tâm',
        dwellTime: 6,
      },
      {
        name: 'Bến Thuyền Độc Mộc',
        position: new THREE.Vector3(26.5, 3.8, -28.0),
        lookAt: new THREE.Vector3(14.5, 1.0, -36.0),
        region: 'Trung tâm',
        dwellTime: 6,
      },
    ];
  }

  public dispose(): void {
    this.initialized = false;
    this.scene.environment = null;
    this.pipeline?.dispose();
    this.pipeline = null;
    this.worldRuntime.dispose();

    this.textures?.dispose();
    this.textures = null;
    this.uniforms = null;
    this.terrain = null;
    this.architecture = null;
    this.artworks = null;
    this.culturalLandmarks = null;
    this.natureFx = null;
    this.culturalCreatures = null;
    this.keyDirectionalLight = null;
    this.boundCamera = null;

    ThreeResourceDisposer.disposeHierarchy(this.scene);
  }
}
