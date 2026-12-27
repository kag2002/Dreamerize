import * as THREE from 'three';
import { ISpace, IPointOfInterest, ISpawnPoint, IWanderBounds } from '../../ISpace';
import { SpaceConfig } from '../../../../shared/types/space';
import { ThreeResourceDisposer } from '../../ThreeResourceDisposer';
import { CinematicPipeline } from '../../postprocessing/CinematicPipeline';
import { WorldRuntime } from '../../framework/WorldRuntime';
import type { QualityTier, WorldPerfMetrics } from '../../framework/types';
import { createCosmicNebulaSkyMaterial } from '../../shaders/cosmicBlackHoleShader';
import { buildSurrealSunSystem, SurrealSunHandle } from './builders/sunBuilder';
import { buildAsteroidFieldSystem, AsteroidFieldHandle } from './builders/asteroidFieldBuilder';
import { buildDeepStarfieldSystem, StarfieldHandle } from './builders/starfieldBuilder';
import { buildCometSystem, CometSystemHandle } from './builders/cometBuilder';
import { buildSurrealNebulaSystem, SurrealNebulaHandle } from './builders/nebulaBuilder';
import { buildSpiralGalaxySystem, SpiralGalaxyHandle } from './builders/spiralGalaxyBuilder';
import { buildBlackHoleAndMoonSystem, BlackHoleAndMoonHandle } from './builders/blackHoleAndMoonBuilder';
import { buildStarSpritesSystem, StarSpritesHandle } from './builders/starSpritesBuilder';
import { mulberry32 } from '../../framework/math';

export interface LunarCraterSpec {
  x: number;
  z: number;
  radius: number;
  depth: number;
}

/**
 * Pure zero-gravity deep-space environment has no terrain or craters.
 * Retained as an empty list for backward compatibility with legacy imports.
 */
export const LUNAR_CRATERS: readonly LunarCraterSpec[] = [];

/**
 * Pure deep-space reference plane height (0) - no ground or terrain exists.
 */
export function getCosmicBlackHoleHeight(_x: number, _z: number): number {
  return 0;
}

/**
 * CosmicBlackHoleScene implements ISpace for the pure deep-space surreal cosmos:
 * No ground, no terrain, no artificial structures - only the boiling Sun,
 * asteroid fields, deep multi-layer starfields, orbiting comets, monumental nebulae,
 * and a distant active spiral galaxy with relativistic jets.
 */
export class CosmicBlackHoleScene implements ISpace {
  readonly id = 'space-cosmic-blackhole';
  readonly name = 'Vũ trụ Siêu thực & Tinh vân';
  readonly slug = 'cosmic-blackhole';

  /** @internal */ scene: THREE.Scene;
  /** @internal */ currentConfig: SpaceConfig | null = null;
  /** @internal */ isInitialized = false;
  /** @internal */ hasUserMutation = false;
  public onConfigUpdate?: (config: SpaceConfig) => void;

  public get config(): SpaceConfig | null {
    return this.currentConfig;
  }

  /** @internal */ skyMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ meteorMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ sunHandle: SurrealSunHandle | null = null;
  /** @internal */ asteroidHandle: AsteroidFieldHandle | null = null;
  /** @internal */ starfieldHandle: StarfieldHandle | null = null;
  /** @internal */ cometHandle: CometSystemHandle | null = null;
  /** @internal */ nebulaHandle: SurrealNebulaHandle | null = null;
  /** @internal */ galaxyHandle: SpiralGalaxyHandle | null = null;
  /** @internal */ blackHoleMoonHandle: BlackHoleAndMoonHandle | null = null;
  /** @internal */ starSpritesHandle: StarSpritesHandle | null = null;

  /** @internal */ ambientLight: THREE.AmbientLight | null = null;
  /** @internal */ directionalLight: THREE.DirectionalLight | null = null;
  /** @internal */ pipeline: CinematicPipeline | null = null;
  /** @internal */ camera: THREE.PerspectiveCamera | null = null;
  /** @internal */ boundCamera: THREE.PerspectiveCamera | null = null;
  /** @internal */ boundRenderer: THREE.WebGLRenderer | null = null;
  /** @internal */ envRenderTarget: THREE.WebGLRenderTarget | null = null;
  /** @internal */ readonly worldRuntime = new WorldRuntime({ enableDistanceCulling: false });

  /** @internal */ readonly sunPosition = new THREE.Vector3(68, 36, -155);
  /** @internal */ lastElapsedTime = 0;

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
    const scaleFactor = tier === 'low' ? 0.42 : tier === 'medium' ? 0.72 : 1.0;
    this.asteroidHandle?.setQualityScale(scaleFactor);
    this.worldRuntime.setQualityTier(tier);
  }

  public getPerfMetrics(): WorldPerfMetrics {
    return this.worldRuntime.getPerfMetrics();
  }

  public async init(
    _renderer: THREE.WebGLRenderer,
    _camera: THREE.PerspectiveCamera,
    config?: SpaceConfig
  ): Promise<void> {
    if (this.isInitialized) {
      this.dispose();
    }

    this.scene = new THREE.Scene();
    this.boundRenderer = _renderer ?? null;
    this.boundCamera = _camera ?? null;
    this.camera = _camera ?? null;
    this.lastElapsedTime = 0;

    const resolvedSpawn: [number, number, number] = config?.camera?.spawnPosition ?? [0, 8, 52];
    const resolvedLookAt: [number, number, number] = config?.camera?.lookAt ?? [12, 26, -150];

    this.currentConfig = {
      fog: {
        type: 'exp2',
        color: config?.fog?.color ?? '#02040c',
        density: config?.fog?.density ?? 0.00045
      },
      sky: {
        type: config?.sky?.type ?? 'cosmic_nebula',
        topColor: config?.sky?.topColor ?? '#02040d',
        bottomColor: config?.sky?.bottomColor ?? '#030614',
        horizonColor: config?.sky?.horizonColor ?? '#081028',
        swirlSpeed: config?.sky?.swirlSpeed ?? 1.0,
        starDensity: config?.sky?.starDensity ?? 18000
      },
      wind: {
        speed: config?.wind?.speed ?? 1.0,
        direction: config?.wind?.direction ?? [1.0, 0.2, 0.4],
        gustiness: config?.wind?.gustiness ?? 0.2,
        swayIntensity: config?.wind?.swayIntensity ?? 0.3
      },
      lighting: {
        ambient: {
          color: config?.lighting?.ambient?.color ?? '#1e2c54',
          intensity: config?.lighting?.ambient?.intensity ?? 0.38
        },
        directional: {
          color: config?.lighting?.directional?.color ?? '#ffc580',
          intensity: config?.lighting?.directional?.intensity ?? 2.6,
          position: config?.lighting?.directional?.position ?? [
            this.sunPosition.x,
            this.sunPosition.y,
            this.sunPosition.z
          ],
          castShadow: false
        },
        pointLights: config?.lighting?.pointLights ?? []
      },
      shaders: config?.shaders ?? {
        swirlFlow: { frequency: 1.4, amplitude: 0.75, timeScale: 1.0 }
      },
      audio: {
        trackId: config?.audio?.trackId ?? 'cosmic-blackhole-ambient',
        name: config?.audio?.name ?? "Gravity's Edge",
        sourceUrl: config?.audio?.sourceUrl ?? '/music/cosmic-blackhole/across_the_amber_rim.m4a',
        playlist: config?.audio?.playlist?.length
          ? config.audio.playlist
          : [
              '/music/cosmic-blackhole/accretion_disk_glow.m4a',
              '/music/cosmic-blackhole/across_the_amber_rim.m4a',
              '/music/cosmic-blackhole/amber_cosmos_whisper.m4a',
              '/music/cosmic-blackhole/between_two_suns.m4a',
              '/music/cosmic-blackhole/celestial_ring_reverie.m4a',
              '/music/cosmic-blackhole/curved_starlight_drift.m4a',
              '/music/cosmic-blackhole/deep_orbit_meditation.m4a',
              '/music/cosmic-blackhole/event_horizon_drift.m4a',
              '/music/cosmic-blackhole/event_horizon_finale.m4a',
              '/music/cosmic-blackhole/gravitational_lullaby.m4a',
              '/music/cosmic-blackhole/gravity_at_rest.m4a',
              '/music/cosmic-blackhole/gravity_of_a_distant_sun.m4a',
              '/music/cosmic-blackhole/gravitys_slow_breath.m4a',
              '/music/cosmic-blackhole/indigo_expanse.m4a',
              '/music/cosmic-blackhole/luminous_meridian.m4a',
              '/music/cosmic-blackhole/nebula_veil_drift.m4a',
              '/music/cosmic-blackhole/orbiting_a_quiet_sun.m4a',
              '/music/cosmic-blackhole/orbits_at_midnight.m4a',
              '/music/cosmic-blackhole/output.m4a',
              '/music/cosmic-blackhole/passing_the_glowing_core.m4a',
              '/music/cosmic-blackhole/photon_ring_stillness.m4a',
              '/music/cosmic-blackhole/singularity_amber_halo.m4a',
              '/music/cosmic-blackhole/sleeping_among_the_giants.m4a',
              '/music/cosmic-blackhole/stellar_solace.m4a',
              '/music/cosmic-blackhole/the_longest_watch.m4a',
              '/music/cosmic-blackhole/the_velvet_horizon.m4a',
              '/music/cosmic-blackhole/the_weight_of_starlight.m4a',
              '/music/cosmic-blackhole/the_weightless_shore.m4a',
              '/music/cosmic-blackhole/weightless_ascent.m4a',
              '/music/cosmic-blackhole/weightless_morning.m4a',
              '/music/cosmic-blackhole/weightless_passage.m4a',
              '/music/cosmic-blackhole/where_gravity_softens.m4a',
              '/music/cosmic-blackhole/where_light_bends.m4a',
              '/music/cosmic-blackhole/where_planets_lean.m4a',
              '/music/cosmic-blackhole/where_stars_go_still.m4a',
              '/music/gravitys-edge.mp3'
            ],
        shuffle: config?.audio?.shuffle ?? true,
        defaultVolume: config?.audio?.defaultVolume ?? 0.7,
        loop: config?.audio?.loop ?? true,
        ambientType: config?.audio?.ambientType ?? 'audio_buffer',
        reverb: config?.audio?.reverb ?? { decay: 4.0, wet: 0.45 }
      },
      camera: {
        spawnPosition: resolvedSpawn,
        lookAt: resolvedLookAt,
        fov: config?.camera?.fov ?? 62,
        moveSpeed: config?.camera?.moveSpeed ?? 8.0,
        wanderSpeed: config?.camera?.wanderSpeed ?? 2.4,
        wanderRadius: Math.max(config?.camera?.wanderRadius ?? 220, 220),
        wanderWaypoints: config?.camera?.wanderWaypoints ?? [
          [0, 8, 52],
          [38, 20, -28],
          [-45, 24, -40],
          [-70, 18, 48],
          [62, -14, 60]
        ],
        heightOffset: config?.camera?.heightOffset ?? 8.0
      }
    };

    this.scene.background = new THREE.Color('#02030a');
    this.scene.fog = new THREE.FogExp2(this.currentConfig.fog.color, this.currentConfig.fog.density);

    // Space lighting: warm solar key + cool deep-nebula ambient & rim
    this.ambientLight = new THREE.AmbientLight(
      this.currentConfig.lighting.ambient.color,
      this.currentConfig.lighting.ambient.intensity
    );
    this.scene.add(this.ambientLight);

    const nebulaHemi = new THREE.HemisphereLight('#4c74d6', '#1a112c', 0.46);
    nebulaHemi.name = 'NebulaHemisphereLight';
    this.scene.add(nebulaHemi);

    const dirPos = this.currentConfig.lighting.directional.position;
    this.directionalLight = new THREE.DirectionalLight(
      this.currentConfig.lighting.directional.color,
      this.currentConfig.lighting.directional.intensity
    );
    this.directionalLight.position.set(dirPos[0], dirPos[1], dirPos[2]);
    this.scene.add(this.directionalLight);

    const galaxyRimLight = new THREE.DirectionalLight('#60a5fa', 0.65);
    galaxyRimLight.position.set(-125, 42, 290);
    galaxyRimLight.name = 'SpiralGalaxyRimLight';
    this.scene.add(galaxyRimLight);

    // 1. 360° Deep Cosmic Nebula Sky Dome & PMREM IBL
    this.buildSkyDome(this.currentConfig);
    this.bakeCosmicEnvironment(_renderer, this.currentConfig);

    // 2. Deep Multi-Layer Starfield, Star Clusters & Diffraction-Spike Stars
    this.starfieldHandle = buildDeepStarfieldSystem(this.scene);

    // 3. Monumental Volumetric Surreal Nebulae (cobalt, violet, gold-orange, H-alpha crimson)
    this.nebulaHandle = buildSurrealNebulaSystem(this.scene);

    // 4. Multiple Distant Galaxies (Active Spiral with Jets, Golden Andromeda, Violet-Sapphire)
    this.galaxyHandle = buildSpiralGalaxySystem(this.scene, new THREE.Vector3(-125, 42, 290));

    // 4b. Relativistic Gargantua Black Hole & Photorealistic Cratered Moon
    this.blackHoleMoonHandle = buildBlackHoleAndMoonSystem(
      this.scene,
      new THREE.Vector3(-82, 44, -185),
      new THREE.Vector3(115, -24, 95)
    );

    // 5. Surreal Boiling Sun (plasma core, corona, prominence arcs, HDR lens flare)
    this.sunHandle = buildSurrealSunSystem(this.scene, this.sunPosition);

    // 6. Multi-Tier Asteroid Belt (3D texture-wrapped rock + refractive glass crystals) & Cosmic Dust
    this.asteroidHandle = buildAsteroidFieldSystem(this.scene, new THREE.Vector3(0, 0, -35));

    // 7. Orbiting Surreal Comets (icy nucleus, coma, cyan ion tail + warm curved dust tail)
    this.cometHandle = buildCometSystem(this.scene, this.sunPosition);

    // 7b. Playful Tiny Star Sprites ("tinh linh sao") dancing in pairs around the map
    this.starSpritesHandle = buildStarSpritesSystem(this.scene);

    // 8. Shooting Meteors streaking across deep space
    this.buildShootingMeteors();

    // 9. HDR Cinematic Post-Processing Pipeline (ACESFilmic + Selective Bloom)
    this.pipeline = new CinematicPipeline(_renderer, this.scene, _camera, {
      defaultStyle: 'natural',
      bloomStrength: 0.48,
      bloomRadius: 0.45,
      bloomThreshold: 0.82
    });
    this.pipeline.setAtmosphereOverrides({
      godRayStrength: 0.0,
      exposureBias: 0.94
    });

    this.worldRuntime.attach({
      scene: this.scene,
      renderer: _renderer,
      camera: _camera,
      directionalLight: this.directionalLight,
      pipeline: this.pipeline,
      fallbackFocusPos: this.getSpawnPoint().position
    });

    this.isInitialized = true;
  }

  private buildSkyDome(_config: SpaceConfig): void {
    this.skyMaterial = createCosmicNebulaSkyMaterial();
    const skyGeo = new THREE.SphereGeometry(920, 48, 32);
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    skyMesh.name = 'CosmicNebulaSkyDome';
    this.scene.add(skyMesh);
  }

  private bakeCosmicEnvironment(renderer?: THREE.WebGLRenderer, _config?: SpaceConfig): void {
    if (!renderer || typeof renderer.getContext !== 'function') return;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const envScene = new THREE.Scene();
      const envSkyMat = createCosmicNebulaSkyMaterial();
      const envGeo = new THREE.SphereGeometry(60, 24, 16);
      const envMesh = new THREE.Mesh(envGeo, envSkyMat);
      envScene.add(envMesh);
      this.envRenderTarget = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      envGeo.dispose();
      envSkyMat.dispose();
      pmrem.dispose();
    } catch {
      // Headless / test environments without WebGL context
    }
  }

  private buildShootingMeteors(): void {
    const rand = mulberry32(314159);
    const count = 48;
    const positions = new Float32Array(count * 3);
    const directions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    const col = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const r = 180 + rand() * 340;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const d = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
      directions[i * 3] = d.x;
      directions[i * 3 + 1] = d.y;
      directions[i * 3 + 2] = d.z;

      phases[i] = rand() * 100.0;
      speeds[i] = 0.25 + rand() * 0.65;

      if (rand() < 0.55) {
        col.set('#a8e0ff');
      } else {
        col.set('#ffd49e');
      }
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aDirection', new THREE.BufferAttribute(directions, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    this.meteorMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio, 2) : 1 }
      },
      vertexShader: `
        attribute vec3 aDirection;
        attribute float aPhase;
        attribute float aSpeed;
        attribute vec3 aColor;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float cycle = fract(uTime * aSpeed * 0.14 + aPhase * 0.01);
          vec3 p = position + aDirection * (cycle * 140.0 - 70.0);
          vColor = aColor;
          vAlpha = smoothstep(0.0, 0.12, cycle) * smoothstep(1.0, 0.65, cycle);
          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          float dist = max(25.0, -mvPos.z);
          gl_PointSize = clamp(4.2 * uPixelRatio * (180.0 / dist), 1.2, 6.5);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          float edgeMask = smoothstep(0.5, 0.3, d);
          float glow = exp(-d * d * 22.0) * edgeMask;
          if (glow < 0.02) discard;
          gl_FragColor = vec4(vColor * glow, glow * vAlpha * 0.9);
        }
      `
    });
    const meteors = new THREE.Points(geo, this.meteorMaterial);
    meteors.name = 'ShootingMeteors';
    this.scene.add(meteors);
  }

  public update(deltaTime: number, elapsedTime: number): void {
    if (!this.isInitialized) return;
    this.lastElapsedTime = elapsedTime;

    if (this.skyMaterial?.uniforms.uTime) {
      this.skyMaterial.uniforms.uTime.value = elapsedTime;
    }
    if (this.meteorMaterial?.uniforms.uTime) {
      this.meteorMaterial.uniforms.uTime.value = elapsedTime;
    }

    this.starfieldHandle?.update(elapsedTime);
    this.nebulaHandle?.update(elapsedTime);
    this.galaxyHandle?.update(elapsedTime);
    this.blackHoleMoonHandle?.update(elapsedTime);
    this.sunHandle?.update(elapsedTime, this.boundCamera?.position);
    this.asteroidHandle?.update(elapsedTime);
    this.cometHandle?.update(elapsedTime);
    this.starSpritesHandle?.update(elapsedTime);

    if (this.boundCamera) {
      this.worldRuntime.update(this.boundCamera, deltaTime);
    }
  }

  public render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    if (!this.isInitialized) return;
    this.boundCamera = camera;
    this.blackHoleMoonHandle?.syncCamera(camera);
    if (this.pipeline) {
      this.pipeline.renderFrame(renderer, camera, 0.016, this.lastElapsedTime);
    } else {
      renderer.render(this.scene, camera);
    }
  }

  public setAtmosphereState(_state: Record<string, unknown>): void {
    // Pure deep-space environment maintains consistent HDR cosmic atmosphere
  }

  public updateConfig(newConfig: Partial<SpaceConfig>, isInitialHydration = false): void {
    if (!this.isInitialized) return;
    if (!isInitialHydration) {
      this.hasUserMutation = true;
    }

    if (newConfig.fog && this.scene.fog instanceof THREE.FogExp2) {
      if (newConfig.fog.color) {
        this.scene.fog.color.set(newConfig.fog.color);
        if (this.currentConfig?.fog) this.currentConfig.fog.color = newConfig.fog.color;
      }
      if (typeof newConfig.fog.density === 'number' && Number.isFinite(newConfig.fog.density)) {
        this.scene.fog.density = newConfig.fog.density;
        if (this.currentConfig?.fog) this.currentConfig.fog.density = newConfig.fog.density;
      }
    }

    if (newConfig.lighting?.ambient && this.ambientLight) {
      if (newConfig.lighting.ambient.color) {
        this.ambientLight.color.set(newConfig.lighting.ambient.color);
      }
      if (typeof newConfig.lighting.ambient.intensity === 'number') {
        this.ambientLight.intensity = newConfig.lighting.ambient.intensity;
      }
    }

    if (newConfig.lighting?.directional && this.directionalLight) {
      if (newConfig.lighting.directional.color) {
        this.directionalLight.color.set(newConfig.lighting.directional.color);
      }
      if (typeof newConfig.lighting.directional.intensity === 'number') {
        this.directionalLight.intensity = newConfig.lighting.directional.intensity;
      }
    }

    if (this.currentConfig && this.onConfigUpdate) {
      this.onConfigUpdate(this.currentConfig);
    }
  }

  public getGroundHeight(x: number, z: number): number {
    return getCosmicBlackHoleHeight(x, z);
  }

  public getSpawnPoint(): ISpawnPoint {
    const pos = this.currentConfig?.camera?.spawnPosition ?? [0, 8, 52];
    const lookAt = this.currentConfig?.camera?.lookAt ?? [12, 26, -150];
    return {
      position: new THREE.Vector3(pos[0], pos[1], pos[2]),
      lookAt: new THREE.Vector3(lookAt[0], lookAt[1], lookAt[2])
    };
  }

  public getWanderBounds(): IWanderBounds {
    const radius = Math.max(this.currentConfig?.camera?.wanderRadius ?? 220, 220);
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
        name: 'Surreal Boiling Sun',
        position: new THREE.Vector3(32, 18, -78),
        dwellTime: 11.0
      },
      {
        name: 'Rosette & Carina Nebula Vista',
        position: new THREE.Vector3(-42, 24, -64),
        dwellTime: 12.0
      },
      {
        name: 'Distant Spiral Galaxy & Jets',
        position: new THREE.Vector3(-36, 16, 72),
        dwellTime: 12.0
      },
      {
        name: 'Drifting Asteroid Belt',
        position: new THREE.Vector3(48, 4, -12),
        dwellTime: 10.0
      },
      {
        name: 'Orbiting Comet Crossing',
        position: new THREE.Vector3(-18, -10, 26),
        dwellTime: 10.0
      }
    ];
  }

  public getScene(): THREE.Scene {
    return this.scene;
  }

  public dispose(): void {
    if (!this.isInitialized) return;

    this.pipeline?.dispose();
    this.pipeline = null;

    this.worldRuntime.dispose();

    ThreeResourceDisposer.disposeHierarchy(this.scene);

    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    if (this.scene) {
      this.scene.environment = null;
    }

    this.boundRenderer = null;
    this.boundCamera = null;
    this.camera = null;

    this.skyMaterial = null;
    this.meteorMaterial = null;
    this.sunHandle = null;
    this.asteroidHandle = null;
    this.starfieldHandle = null;
    this.cometHandle = null;
    this.nebulaHandle = null;
    this.galaxyHandle = null;
    this.blackHoleMoonHandle = null;
    this.starSpritesHandle = null;
    this.ambientLight = null;
    this.directionalLight = null;
    this.lastElapsedTime = 0;

    this.isInitialized = false;
  }
}
