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
import { toInfinityCastleAudioConfig } from './infinityCastle/audioConfig';

/**
 * Linear scale multiplier for Infinity Castle (3x in X, Y, Z = 27x total cubic volume!).
 */
export const INFINITY_CASTLE_SCALE = 3;

/**
 * Analytical floor height for "Vô Hạn Thành — Infinity Castle" (27x volume scale).
 * Returns 1.5m on Nakime's central tatami stage and flanking walkways, and 0.0m elsewhere.
 */
export function getInfinityCastleHeight(x: number, z: number): number {
  if (Math.abs(x) <= 18 * INFINITY_CASTLE_SCALE && z >= -20 * INFINITY_CASTLE_SCALE && z <= 32 * INFINITY_CASTLE_SCALE) {
    return 0.5 * INFINITY_CASTLE_SCALE;
  }
  return 0.0;
}

export class InfinityCastleScene implements ISpace {
  public readonly id = 'space-infinity-castle';
  public readonly name = 'Vô Hạn Thành — Infinity Castle';
  public readonly slug = 'infinity-castle';
  public config: Partial<SpaceConfig> = {
    audio: toInfinityCastleAudioConfig(),
  };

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
  private autoShiftTimer = 4.6;
  private lastDeltaTime = 0.016;
  private lastElapsedTime = 0;
  private readonly fallbackCameraPos = new THREE.Vector3(
    -11 * INFINITY_CASTLE_SCALE,
    5 * INFINITY_CASTLE_SCALE,
    4 * INFINITY_CASTLE_SCALE,
  );
  private readonly tmpLocalCamPos = new THREE.Vector3();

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
    const fogColorHex = config?.fog?.color ?? '#110407';
    // Scale fog density inversely by INFINITY_CASTLE_SCALE so visibility spans the 27x colossal chasm crisply
    const rawFogDensity = config?.fog?.density ?? 0.0062;
    const fogDensity = rawFogDensity / INFINITY_CASTLE_SCALE;
    const fogColor = new THREE.Color(fogColorHex);
    this.scene.background = fogColor;
    this.scene.fog = new THREE.FogExp2(fogColor.getHex(), fogDensity);

    if (!headless && renderer && typeof renderer.getContext === 'function') {
      let pmrem: THREE.PMREMGenerator | null = null;
      let roomEnv: RoomEnvironment | null = null;
      try {
        pmrem = new THREE.PMREMGenerator(renderer);
        roomEnv = new RoomEnvironment();
        this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
        this.scene.environment = this.envRenderTarget.texture;
        this.scene.environmentIntensity = 0.28;
      } catch {
        this.envRenderTarget = null;
      } finally {
        roomEnv?.dispose();
        pmrem?.dispose();
      }
    }

    // High-Contrast Vibrant Anime Lighting Rig (Radiant Honey-Gold & Fiery Vermilion vs Deep Obsidian-Indigo Shadows)
    const hemiLight = new THREE.HemisphereLight(0xffcf78, 0x2c0b22, 1.15);
    this.scene.add(hemiLight);

    const keyDir = new THREE.DirectionalLight(0xffc966, 2.05);
    keyDir.position.set(35, 68, 42);
    this.scene.add(keyDir);
    this.keyDirectionalLight = keyDir;

    const rimDir = new THREE.DirectionalLight(0xff3d14, 1.75);
    rimDir.position.set(-48, -32, -55);
    this.scene.add(rimDir);

    // Abyssal vertical firelight illumination points lining the 27x-volume central chasm
    const S = INFINITY_CASTLE_SCALE;
    const lightBoost = Math.pow(S, 1.35);
    const chasmLights: Array<[number, number, number, number, number, number]> = [
      [0, 52 * S, -4 * S, 0xffaa38, 310 * lightBoost, 125 * S],
      [0, 4 * S, -4 * S, 0xffc65c, 340 * lightBoost, 135 * S],
      [0, -48 * S, -4 * S, 0xff5214, 320 * lightBoost, 135 * S],
      [0, -96 * S, -4 * S, 0xe62410, 275 * lightBoost, 128 * S],
      [-28 * S, 22 * S, 16 * S, 0x9b4dff, 95 * lightBoost, 64 * S],
      [28 * S, 14 * S, -14 * S, 0x22e3ff, 105 * lightBoost, 68 * S],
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
    this.architecture.group.scale.setScalar(S);
    this.scene.add(this.architecture.group);

    this.atmosphere = new CastleAtmosphere(pixelRatio);
    this.atmosphere.group.scale.setScalar(S);
    this.scene.add(this.atmosphere.group);

    this.breathingFx = new BreathingFxSystem();
    this.breathingFx.group.scale.setScalar(S);
    this.scene.add(this.breathingFx.group);

    if (!headless && renderer && camera) {
      try {
        this.pipeline = new CinematicPipeline(renderer, this.scene, camera, {
          defaultStyle: 'natural',
          bloomStrength: 0.74,
          bloomRadius: 0.56,
          bloomThreshold: 0.54,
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
        fallbackFocusPos: new THREE.Vector3(0, 1 * INFINITY_CASTLE_SCALE, 24 * INFINITY_CASTLE_SCALE),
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
    this.tmpLocalCamPos.copy(cameraPos).divideScalar(INFINITY_CASTLE_SCALE);

    // Periodic 5-Mode Nakime Biwa non-Euclidean architectural shift (every 5.2s)
    this.autoShiftTimer -= dt;
    if (this.autoShiftTimer <= 0) {
      this.autoShiftTimer = 5.2;
      if (this.architecture && this.atmosphere) {
        const epicenters = this.architecture.triggerBiwaShift();
        this.atmosphere.spawnShockwaves(epicenters, this.tmpLocalCamPos);
      }
    }

    this.architecture?.update(dt, elapsedTime);
    this.atmosphere?.update(dt, elapsedTime, this.tmpLocalCamPos);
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
    if (!this.isInitialized || !newConfig || typeof newConfig !== 'object') return;
    if (newConfig.fog && this.scene.fog instanceof THREE.FogExp2) {
      if (typeof newConfig.fog.color === 'string' && newConfig.fog.color.length > 0 && newConfig.fog.color.length <= 32) {
        this.scene.fog.color.set(newConfig.fog.color);
        if (this.scene.background instanceof THREE.Color) {
          this.scene.background.copy(this.scene.fog.color);
        } else {
          this.scene.background = this.scene.fog.color.clone();
        }
      }
      if (typeof newConfig.fog.density === 'number' && Number.isFinite(newConfig.fog.density) && newConfig.fog.density >= 0) {
        this.scene.fog.density = Math.min(newConfig.fog.density, 0.1);
      }
    }
  }

  public getGroundHeight(x: number, z: number): number {
    return getInfinityCastleHeight(x, z);
  }

  public getSpawnPoint(): ISpawnPoint {
    const S = INFINITY_CASTLE_SCALE;
    return {
      position: new THREE.Vector3(-11 * S, 5 * S, 4 * S),
      lookAt: new THREE.Vector3(0, 1 * S, 24 * S),
    };
  }

  public getWanderBounds(): IWanderBounds {
    const S = INFINITY_CASTLE_SCALE;
    return {
      radius: 36 * S, // 108m radius (27x cubic volume!)
      center: new THREE.Vector3(0, 4 * S, 2 * S),
    };
  }

  public getPointsOfInterest(): IPointOfInterest[] {
    const S = INFINITY_CASTLE_SCALE;
    return [
      {
        name: 'Sân Khấu Tỳ Bà Nakime',
        position: new THREE.Vector3(-11 * S, 5 * S, 4 * S),
        lookAt: new THREE.Vector3(0, 1 * S, 24 * S),
        region: 'Tầng Trung Tâm',
        dwellTime: 7,
      },
      {
        name: 'Khe Nứt Hỏa Quang Vực Sâu',
        position: new THREE.Vector3(3 * S, 28 * S, -14 * S),
        lookAt: new THREE.Vector3(0, -18 * S, -4 * S),
        region: 'Thượng Tầng',
        dwellTime: 7,
      },
      {
        name: 'Hành Lang Hoa Tử Đằng & Bướm Trùng Trụ',
        position: new THREE.Vector3(-15 * S, 24 * S, -6 * S),
        lookAt: new THREE.Vector3(14 * S, 24 * S, 10 * S),
        region: 'Cánh Tây',
        dwellTime: 6,
      },
      {
        name: 'Đấu Trường La Bàn Tuyết & Nguyệt Nha',
        position: new THREE.Vector3(16 * S, 12 * S, 18 * S),
        lookAt: new THREE.Vector3(0, 2 * S, 4 * S),
        region: 'Giao Chiến Trụ Cột',
        dwellTime: 7,
      },
      {
        name: 'Hẻm Núi Shoji Đảo Ngược',
        position: new THREE.Vector3(-13 * S, 4 * S, -15 * S),
        lookAt: new THREE.Vector3(0, -4 * S, 4 * S),
        region: 'Vực Trung Tâm',
        dwellTime: 6,
      },
      {
        name: 'Huyết Uyên Thẳm Vô Tận',
        position: new THREE.Vector3(10 * S, -14 * S, 10 * S),
        lookAt: new THREE.Vector3(0, 0, 22 * S),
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
    this.scene.environment = null;
    this.envRenderTarget?.dispose();
    this.envRenderTarget = null;
    this.keyDirectionalLight = null;
    this.boundCamera = null;

    ThreeResourceDisposer.disposeHierarchy(this.scene);
  }
}
