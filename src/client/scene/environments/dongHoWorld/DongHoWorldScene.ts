import * as THREE from 'three';
import type { IPointOfInterest, ISpace, ISpawnPoint, IWanderBounds } from '../../ISpace';
import type { SpaceConfig } from '../../../../shared/types/space';
import type { QualityTier, WorldPerfMetrics } from '../../framework/types';
import { WorldRuntime } from '../../framework/WorldRuntime';
import { ThreeResourceDisposer } from '../../ThreeResourceDisposer';
import { CinematicPipeline } from '../../postprocessing/CinematicPipeline';
import { isHeadlessRenderer } from '../../textures/hueImperialPbrTextures';
import { DONG_HO_BIOMES } from './dongHoWorldBible';
import { createSharedWoodblockUniforms } from './DongHoVisualEngine';
import {
  buildDongHoBiomes,
  type BuiltWorldEnvironment,
  groundHeightAt,
} from './BiomesBuilder';
import {
  buildDongHoArchitecture,
  type BuiltDongHoArchitecture,
} from './DongHoArchitecture';
import {
  buildDongHoLivingCreatures,
  type BuiltLivingCreatures,
} from './DongHoLivingCreatures';
import {
  buildLivingVignettes,
  type BuiltLivingVignettes,
} from './LivingVignettes';
import {
  buildDongHoArtworkScenery,
  type BuiltArtworkScenery,
} from './DongHoArtworkScenery';

export function getDongHoGroundHeight(x: number, z: number): number {
  return groundHeightAt(x, z);
}

export class DongHoWorldScene implements ISpace {
  public readonly id = 'space-dong-ho-world';
  public readonly name = 'Hồn Mộc Bản Đông Hồ — 200 Tranh Dân Gian';
  public readonly slug = 'dong-ho-world';

  private readonly scene = new THREE.Scene();
  private readonly sharedUniforms = createSharedWoodblockUniforms();
  private readonly worldRuntime = new WorldRuntime({
    enableDistanceCulling: false,
    enableShadowTracking: false,
    autoScaleFoliage: false,
  });

  private boundCamera: THREE.PerspectiveCamera | null = null;
  private pipeline: CinematicPipeline | null = null;
  private environment: BuiltWorldEnvironment | null = null;
  private architecture: BuiltDongHoArchitecture | null = null;
  private livingCreatures: BuiltLivingCreatures | null = null;
  private vignettes: BuiltLivingVignettes | null = null;
  private artworkScenery: BuiltArtworkScenery | null = null;

  private initialized = false;
  private lastDeltaTime = 0.016;
  private lastElapsedTime = 0;
  private readonly fallbackCamPos = new THREE.Vector3(0, 5.5, 92);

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

    const headless = isHeadlessRenderer(renderer);
    const fogHex = config?.fog?.color ?? '#F5CE86';
    const fogDensity = config?.fog?.density ?? 0.0022;

    this.scene.background = new THREE.Color(fogHex);
    this.scene.fog = new THREE.FogExp2(fogHex, fogDensity);
    this.sharedUniforms.uFogColor.value.set(fogHex);
    this.sharedUniforms.uFogDensity.value = fogDensity;

    const hemiLight = new THREE.HemisphereLight('#FFF5E0', '#B38E5D', 1.15);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF0D4', 1.25);
    keyLight.position.set(70, 120, 85);
    this.scene.add(keyLight);

    const maxAniso =
      !headless && renderer?.capabilities?.getMaxAnisotropy
        ? renderer.capabilities.getMaxAnisotropy()
        : 4;

    this.environment = buildDongHoBiomes(this.sharedUniforms);
    this.scene.add(this.environment.worldGroup);

    this.architecture = buildDongHoArchitecture(this.sharedUniforms);
    this.scene.add(this.architecture.archGroup);

    this.livingCreatures = buildDongHoLivingCreatures(this.sharedUniforms, maxAniso);
    this.scene.add(this.livingCreatures.creaturesGroup);

    this.vignettes = buildLivingVignettes(this.sharedUniforms, maxAniso);
    this.scene.add(this.vignettes.vignettesGroup);

    this.artworkScenery = buildDongHoArtworkScenery(
      this.sharedUniforms,
      maxAniso,
      Array.from(this.vignettes.artworkLocations.values())
    );
    this.scene.add(this.artworkScenery.sceneryGroup);

    if (!headless && renderer && camera) {
      try {
        this.pipeline = new CinematicPipeline(renderer, this.scene, camera, {
          defaultStyle: 'natural',
          bloomStrength: 0.22,
          bloomRadius: 0.4,
          bloomThreshold: 0.92,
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
        directionalLight: keyLight,
        pipeline: this.pipeline,
        fallbackFocusPos: new THREE.Vector3(0, 5.0, 20),
      });
    }

    this.initialized = true;
  }

  public update(deltaTime: number, elapsedTime: number): void {
    if (!this.initialized) return;
    const delta = Math.min(Math.max(deltaTime, 0), 0.08);
    this.lastDeltaTime = delta;
    this.lastElapsedTime = elapsedTime;
    this.sharedUniforms.uTime.value = elapsedTime;

    const camPos = this.boundCamera ? this.boundCamera.position : this.fallbackCamPos;

    if (this.environment) {
      const posAttr = this.environment.petalsSystem.points.geometry.attributes
        .position as THREE.BufferAttribute;
      const vel = this.environment.petalsSystem.velocities;
      for (let i = 0; i < posAttr.count; i++) {
        let x = posAttr.getX(i) + vel[i * 3] * delta + Math.sin(elapsedTime + i) * 0.015;
        let y = posAttr.getY(i) + vel[i * 3 + 1] * delta;
        let z = posAttr.getZ(i) + vel[i * 3 + 2] * delta;
        if (y < 0.2) {
          y = 22 + (i % 7) * 2.0;
          x = ((i * 73) % 460) - 230;
          z = ((i * 137) % 460) - 230;
        }
        posAttr.setXYZ(i, x, y, z);
      }
      posAttr.needsUpdate = true;
      this.environment.update(elapsedTime, delta);
    }

    this.architecture?.update(elapsedTime, delta);
    this.artworkScenery?.update(elapsedTime, delta, camPos);
    this.livingCreatures?.update(elapsedTime, delta, camPos);
    this.vignettes?.update(elapsedTime, delta, camPos);

    if (this.boundCamera) {
      this.worldRuntime.update(this.boundCamera, elapsedTime);
    }
  }

  public render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    if (!this.initialized) return;
    if (this.pipeline) {
      this.pipeline.render(this.lastDeltaTime, this.lastElapsedTime);
      return;
    }
    renderer?.render?.(this.scene, camera);
  }

  public updateConfig(newConfig: Partial<SpaceConfig>): void {
    if (newConfig.fog && this.scene.fog instanceof THREE.FogExp2) {
      if (typeof newConfig.fog.density === 'number') {
        this.scene.fog.density = newConfig.fog.density;
        this.sharedUniforms.uFogDensity.value = newConfig.fog.density;
      }
      if (newConfig.fog.color) {
        this.scene.fog.color.set(newConfig.fog.color);
        this.sharedUniforms.uFogColor.value.set(newConfig.fog.color);
      }
    }
  }

  public getGroundHeight(x: number, z: number): number {
    return getDongHoGroundHeight(x, z);
  }

  public getSpawnPoint(): ISpawnPoint {
    const sy = getDongHoGroundHeight(0, 92) + 2.5;
    return {
      position: new THREE.Vector3(0, sy, 92),
      lookAt: new THREE.Vector3(0, 5.0, 20),
    };
  }

  public getWanderBounds(): IWanderBounds {
    return {
      radius: 220,
      center: new THREE.Vector3(0, 0, 0),
    };
  }

  public getPointsOfInterest(): IPointOfInterest[] {
    return DONG_HO_BIOMES.slice(0, 6).map((b) => ({
      name: b.name,
      region: 'Làng Tranh Đông Hồ',
      position: new THREE.Vector3(b.center[0], getDongHoGroundHeight(b.center[0], b.center[1]) + 4.5, b.center[1] + 24),
      lookAt: new THREE.Vector3(b.center[0], getDongHoGroundHeight(b.center[0], b.center[1]) + 2.5, b.center[1]),
      dwellTime: 7,
    }));
  }

  public dispose(): void {
    this.initialized = false;
    this.pipeline?.dispose();
    this.pipeline = null;
    this.worldRuntime.dispose();

    this.vignettes?.dispose();
    this.vignettes = null;
    this.artworkScenery?.dispose();
    this.artworkScenery = null;
    this.livingCreatures?.dispose();
    this.livingCreatures = null;
    this.architecture?.dispose();
    this.architecture = null;
    this.environment?.dispose();
    this.environment = null;
    this.boundCamera = null;

    ThreeResourceDisposer.disposeHierarchy(this.scene);
  }
}
