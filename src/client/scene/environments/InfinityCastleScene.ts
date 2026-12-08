import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ISpace, IPointOfInterest, ISpawnPoint, IWanderBounds } from '../ISpace';
import { SpaceConfig } from '../../../shared/types/space';
import { ThreeResourceDisposer } from '../ThreeResourceDisposer';
import { CinematicPipeline } from '../postprocessing/CinematicPipeline';
import { WorldRuntime } from '../framework/WorldRuntime';
import type { QualityTier, WorldPerfMetrics } from '../framework/types';
import { isHeadlessRenderer } from '../textures/hueImperialPbrTextures';
import { createCastleTextures, type CastleTextureSet } from './infinityCastle/textures';
import { InfinityCastleArchitecture } from './infinityCastle/architecture';
import { CastleAtmosphere } from './infinityCastle/atmosphere';
import { BreathingFxSystem } from './infinityCastle/breathingFx';

/**
 * Analytical floor height for "Vô Hạn Thành — Infinity Castle".
 * Returns 0.5m on Nakime's central tatami stage and flanking walkways, and 0.0m elsewhere.
 */
export function getInfinityCastleHeight(x: number, z: number): number {
  if (Math.abs(x) <= 18 && z >= -20 && z <= 32) {
    return 0.5;
  }
  return 0.0;
}

export class InfinityCastleScene implements ISpace {
  public readonly id = 'space-infinity-castle';
  public readonly name = 'Vô Hạn Thành — Infinity Castle';
  public readonly slug = 'infinity-castle';

  private scene: THREE.Scene;
  private boundCamera: THREE.PerspectiveCamera | null = null;
  private pipeline: CinematicPipeline | null = null;
  private readonly worldRuntime = new WorldRuntime({
    enableDistanceCulling: false,
    enableShadowTracking: false,
    autoScaleFoliage: false,
  });

  private textures: CastleTextureSet | null = null;
  private architecture: InfinityCastleArchitecture | null = null;
  private atmosphere: CastleAtmosphere | null = null;
  private breathingFx: BreathingFxSystem | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private keyDirectionalLight: THREE.DirectionalLight | null = null;

  private isInitialized = false;
  private autoShiftTimer = 7.8;
  private lastDeltaTime = 0.016;
  private lastElapsedTime = 0;
  private readonly fallbackCameraPos = new THREE.Vector3(-11, 5, 4);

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
    if (this.isInitialized) return;
    this.boundCamera = camera ?? null;

    const headless = isHeadlessRenderer(renderer);
    const fogColorHex = config?.fog?.color ?? '#160607';
    const fogDensity = config?.fog?.density ?? 0.0082;
    const fogColor = new THREE.Color(fogColorHex);
    this.scene.background = fogColor;
    this.scene.fog = new THREE.FogExp2(fogColor.getHex(), fogDensity);

    if (!headless && renderer && typeof renderer.getContext === 'function') {
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
        this.scene.environment = this.envRenderTarget.texture;
        this.scene.environmentIntensity = 0.28;
        pmrem.dispose();
      } catch {
        this.envRenderTarget = null;
      }
    }

    // High-Contrast Cinematic Lighting Rig (Amber/Gold vs Deep Crimson-Indigo Shadows)
    const hemiLight = new THREE.HemisphereLight(0xffb56b, 0x260d18, 0.95);
    this.scene.add(hemiLight);

    const keyDir = new THREE.DirectionalLight(0xffba66, 1.65);
    keyDir.position.set(35, 68, 42);
    this.scene.add(keyDir);
    this.keyDirectionalLight = keyDir;

    const rimDir = new THREE.DirectionalLight(0xd93a14, 1.35);
    rimDir.position.set(-48, -32, -55);
    this.scene.add(rimDir);

    // Abyssal vertical firelight illumination points lining the central chasm
    const chasmLights: Array<[number, number, number, number, number, number]> = [
      [0, 52, -4, 0xff9a3d, 260, 115],
      [0, 4, -4, 0xffb85c, 290, 125],
      [0, -48, -4, 0xff5a1f, 280, 125],
      [0, -96, -4, 0xd42610, 240, 120],
      [-28, 22, 16, 0x8b46d9, 75, 58],
    ];
    for (const [lx, ly, lz, color, intensity, dist] of chasmLights) {
      const pt = new THREE.PointLight(color, intensity, dist, 1.45);
      pt.position.set(lx, ly, lz);
      this.scene.add(pt);
    }

    const maxAniso =
      !headless && renderer?.capabilities?.getMaxAnisotropy
        ? renderer.capabilities.getMaxAnisotropy()
        : 1;
    const pixelRatio =
      !headless && typeof window !== 'undefined'
        ? Math.min(window.devicePixelRatio || 1, 2)
        : 1;

    this.textures = createCastleTextures(maxAniso);
    this.architecture = new InfinityCastleArchitecture(this.textures);
    this.scene.add(this.architecture.group);

    this.atmosphere = new CastleAtmosphere(pixelRatio);
    this.scene.add(this.atmosphere.group);

    this.breathingFx = new BreathingFxSystem();
    this.scene.add(this.breathingFx.group);

    if (!headless && renderer && camera) {
      try {
        this.pipeline = new CinematicPipeline(renderer, this.scene, camera, {
          defaultStyle: 'natural',
          bloomStrength: 0.62,
          bloomRadius: 0.52,
          bloomThreshold: 0.62,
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
        fallbackFocusPos: new THREE.Vector3(0, 1, 24),
      });
    }

    this.isInitialized = true;
  }

  public update(deltaTime: number, elapsedTime: number): void {
    if (!this.isInitialized) return;
    const dt = Math.min(Math.max(deltaTime, 0), 0.08);
    this.lastDeltaTime = dt;
    this.lastElapsedTime = elapsedTime;

    const cameraPos = this.boundCamera ? this.boundCamera.position : this.fallbackCameraPos;

    // Periodic Nakime Biwa non-Euclidean architectural shift
    this.autoShiftTimer -= dt;
    if (this.autoShiftTimer <= 0) {
      this.autoShiftTimer = 8.4;
      if (this.architecture && this.atmosphere) {
        const epicenters = this.architecture.triggerBiwaShift();
        this.atmosphere.spawnShockwaves(epicenters, cameraPos);
      }
    }

    this.architecture?.update(dt, elapsedTime);
    this.atmosphere?.update(dt, elapsedTime, cameraPos);
    this.breathingFx?.update(dt, elapsedTime);

    if (this.boundCamera) {
      this.worldRuntime.update(this.boundCamera, elapsedTime);
    }
  }

  public render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    if (!this.isInitialized) return;
    if (this.pipeline) {
      this.pipeline.render(this.lastDeltaTime, this.lastElapsedTime);
      return;
    }
    renderer?.render?.(this.scene, camera);
  }

  public updateConfig(newConfig: Partial<SpaceConfig>): void {
    if (newConfig.fog && this.scene.fog instanceof THREE.FogExp2) {
      if (newConfig.fog.color) {
        const c = new THREE.Color(newConfig.fog.color);
        this.scene.fog.color.copy(c);
        this.scene.background = c.clone();
      }
      if (typeof newConfig.fog.density === 'number') {
        this.scene.fog.density = newConfig.fog.density;
      }
    }
  }

  public getGroundHeight(x: number, z: number): number {
    return getInfinityCastleHeight(x, z);
  }

  public getSpawnPoint(): ISpawnPoint {
    return {
      position: new THREE.Vector3(-11, 5, 4),
      lookAt: new THREE.Vector3(0, 1, 24),
    };
  }

  public getWanderBounds(): IWanderBounds {
    return {
      radius: 36,
      center: new THREE.Vector3(0, 4, 2),
    };
  }

  public getPointsOfInterest(): IPointOfInterest[] {
    return [
      {
        name: 'Sân Khấu Tỳ Bà Nakime',
        position: new THREE.Vector3(-11, 5, 4),
        lookAt: new THREE.Vector3(0, 1, 24),
        region: 'Tầng Trung Tâm',
        dwellTime: 7,
      },
      {
        name: 'Khe Nứt Hỏa Quang Vực Sâu',
        position: new THREE.Vector3(3, 28, -14),
        lookAt: new THREE.Vector3(0, -18, -4),
        region: 'Thượng Tầng',
        dwellTime: 7,
      },
      {
        name: 'Hành Lang Hoa Tử Đằng',
        position: new THREE.Vector3(-15, 24, -6),
        lookAt: new THREE.Vector3(14, 24, 10),
        region: 'Cánh Tây',
        dwellTime: 6,
      },
      {
        name: 'Hẻm Núi Shoji Đảo Ngược',
        position: new THREE.Vector3(-13, 4, -15),
        lookAt: new THREE.Vector3(0, -4, 4),
        region: 'Vực Trung Tâm',
        dwellTime: 6,
      },
      {
        name: 'Huyết Uyên Thẳm Vô Tận',
        position: new THREE.Vector3(10, -14, 10),
        lookAt: new THREE.Vector3(0, 0, 22),
        region: 'Hạ Tầng',
        dwellTime: 7,
      },
    ];
  }

  public dispose(): void {
    this.isInitialized = false;
    this.pipeline?.dispose();
    this.pipeline = null;
    this.worldRuntime.dispose();

    this.architecture?.dispose();
    this.architecture = null;
    this.atmosphere?.dispose();
    this.atmosphere = null;
    this.breathingFx?.dispose();
    this.breathingFx = null;
    this.textures?.dispose();
    this.textures = null;
    this.envRenderTarget?.dispose();
    this.envRenderTarget = null;
    this.keyDirectionalLight = null;
    this.boundCamera = null;

    ThreeResourceDisposer.disposeHierarchy(this.scene);
  }
}
