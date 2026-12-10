import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ISpace, IPointOfInterest, ISpawnPoint, IWanderBounds } from '../../ISpace';
import { SpaceConfig } from '../../../../shared/types/space';
import { ThreeResourceDisposer } from '../../ThreeResourceDisposer';
import { CinematicPipeline } from '../../postprocessing/CinematicPipeline';
import { WorldRuntime } from '../../framework/WorldRuntime';
import type { QualityTier, WorldPerfMetrics } from '../../framework/types';
import { isHeadlessRenderer } from '../../textures/hueImperialPbrTextures';
import {
  WORLD_PLAYABLE_RADIUS,
  WORLD_TERRAIN_RADIUS,
  buildSunflowerPointsOfInterest,
  createSeededRng,
  getSunDirection,
  getSunflowerHeight,
} from './sunflowerTerrain';
import {
  SUNFLOWER_QUALITY_PRESETS,
  type SunflowerQualityTier,
  type SunflowerSceneConfig,
} from './types';
import {
  createImpastoTextureBundle,
  type ImpastoTextureBundle,
} from './textures/impastoCanvasTextures';
import { createImpastoSkyMaterial } from './shaders/impastoSkyShader';
import { toVanGoghSunflowerAudioConfig } from './audioConfig';
import {
  createImpastoGroundMaterial,
  type ImpastoGroundUniforms,
} from './shaders/impastoGroundShader';
import type { WindShaderUniforms } from './shaders/sunflowerWindShader';
import {
  buildArlesLandmarks,
  type ArlesLandmarksResult,
} from './arlesLandmarksBuilder';
import {
  buildBotanicalField,
  type BotanicalFieldResult,
} from './botanicalBuilder';

export { getSunflowerHeight };

interface BirdState {
  centerX: number;
  centerZ: number;
  radius: number;
  altitude: number;
  speed: number;
  phase: number;
  flapSpeed: number;
  scale: number;
}

interface AtmosphereStateInput {
  timeOfDay: number;
  weather?: 'clear' | 'mist' | 'rain' | 'fireflies';
}

function toSunflowerQualityTier(tier: QualityTier): SunflowerQualityTier {
  if (tier === 'low' || tier === 'medium') return tier;
  return 'high';
}

/**
 * Smoothly maps Dreamerize's 24-hour atmosphere clock onto the Van Gogh Sunflower
 * shader timeline [0..1] (6h -> 0.12 Morning, 13h -> 0.38 Golden Hour,
 * 17.5h -> 0.68 Sunset, 22h -> 0.96 Starry Twilight).
 */
export function mapHourToSunflowerTimeOfDay(rawHour: number): number {
  const hour = ((rawHour % 24) + 24) % 24;
  if (hour >= 6 && hour <= 13) {
    return 0.12 + ((hour - 6) / 7) * (0.38 - 0.12);
  }
  if (hour > 13 && hour <= 17.5) {
    return 0.38 + ((hour - 13) / 4.5) * (0.68 - 0.38);
  }
  if (hour > 17.5 && hour <= 22) {
    return 0.68 + ((hour - 17.5) / 4.5) * (0.96 - 0.68);
  }
  if (hour > 4 && hour < 6) {
    return 0.96 - ((hour - 4) / 2) * (0.96 - 0.12);
  }
  return 0.96;
}

/**
 * Van Gogh's Sunflower Field — Arles Oil Painting (1888)
 * Dreamerize ISpace environment adapter preserving the full 3D impasto world
 * (swirling sky dome, Provençal terrain, Spire Church, Yellow Farmhouse, Arles Windmill,
 * Painter's Easel Overlook, 11,500 instanced sunflowers, wheat/grass, poppies, pollen motes & birds)
 * while running natively on Dreamerize's SpaceEngine, camera, HUD, audio, and multiplayer stack.
 */
export class VanGoghSunflowerScene implements ISpace {
  public readonly id = 'space-van-gogh-sunflower';
  public readonly name = 'Cánh Đồng Hoa Hướng Dương — Arles 1888';
  public readonly slug = 'van-gogh-sunflower';
  public config: Partial<SpaceConfig> = {
    audio: toVanGoghSunflowerAudioConfig(),
  };

  private scene: THREE.Scene;
  private boundCamera: THREE.PerspectiveCamera | null = null;
  private pipeline: CinematicPipeline | null = null;
  private readonly worldRuntime = new WorldRuntime({
    enableDistanceCulling: false,
    enableShadowTracking: false,
    autoScaleFoliage: false,
  });

  private sunflowerConfig: SunflowerSceneConfig = {
    timeOfDay: 0.38,
    windStrength: 1.0,
    impastoIntensity: 1.0,
    qualityTier: 'high',
  };
  private weatherFogBoost = 0;

  private textures: ImpastoTextureBundle | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private skyMesh: THREE.Mesh | null = null;
  private skyMaterial: THREE.ShaderMaterial | null = null;
  private terrainMesh: THREE.Mesh | null = null;
  private terrainGeo: THREE.BufferGeometry | null = null;
  private terrainMat: THREE.MeshStandardMaterial | null = null;
  private groundUniforms: ImpastoGroundUniforms | null = null;
  private landmarks: ArlesLandmarksResult | null = null;
  private botanical: BotanicalFieldResult | null = null;

  private sunLight: THREE.DirectionalLight | null = null;
  private hemiLight: THREE.HemisphereLight | null = null;
  private rimLight: THREE.DirectionalLight | null = null;
  private fog: THREE.FogExp2 | null = null;

  private pollenPoints: THREE.Points | null = null;
  private pollenGeo: THREE.BufferGeometry | null = null;
  private pollenMat: THREE.ShaderMaterial | null = null;
  private readonly maxPollen = SUNFLOWER_QUALITY_PRESETS.high.pollenCount;

  private birdMesh: THREE.InstancedMesh | null = null;
  private birdGeo: THREE.BufferGeometry | null = null;
  private birdMat: THREE.MeshStandardMaterial | null = null;
  private birds: BirdState[] = [];

  private windUniforms: WindShaderUniforms | null = null;

  // Pre-allocated scratch objects (zero per-frame GC allocations in update())
  private readonly tmpSunDir = new THREE.Vector3();
  private readonly tmpBirdDummy = new THREE.Object3D();
  private readonly tmpColorA = new THREE.Color();
  private readonly tmpColorB = new THREE.Color();
  private readonly tmpColorC = new THREE.Color();

  private isInitialized = false;
  private lastDeltaTime = 0.016;
  private lastElapsedTime = 0;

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
    const sfTier = toSunflowerQualityTier(tier);
    this.sunflowerConfig.qualityTier = sfTier;
    this.applyQualityTierToField(sfTier);
  }

  public getPerfMetrics(): WorldPerfMetrics {
    return this.worldRuntime.getPerfMetrics();
  }

  public setAtmosphereState(state: AtmosphereStateInput): void {
    if (!this.isInitialized) return;
    if (typeof state.timeOfDay === 'number' && Number.isFinite(state.timeOfDay)) {
      this.sunflowerConfig.timeOfDay = mapHourToSunflowerTimeOfDay(state.timeOfDay);
    }
    this.weatherFogBoost = state.weather === 'mist' ? 0.0022 : state.weather === 'rain' ? 0.0014 : 0;
    this.applyAtmosphereFromConfig();
  }

  public async init(
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
    config?: SpaceConfig,
  ): Promise<void> {
    if (this.isInitialized) return;
    this.boundCamera = camera ?? null;
    if (config) {
      this.config = {
        ...config,
        audio: config.audio ?? toVanGoghSunflowerAudioConfig(),
      };
    }

    if (typeof config?.wind?.speed === 'number' && Number.isFinite(config.wind.speed)) {
      this.sunflowerConfig.windStrength = Math.max(0, Math.min(2.0, config.wind.speed));
    }

    const headless = isHeadlessRenderer(renderer);

    const fogColorHex = config?.fog?.color ?? '#e6ad24';
    const fogDensity = config?.fog?.density ?? 0.0017;
    this.fog = new THREE.FogExp2(new THREE.Color(fogColorHex).getHex(), fogDensity);
    this.scene.fog = this.fog;

    if (!headless && renderer && typeof renderer.getContext === 'function') {
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
        this.scene.environment = this.envRenderTarget.texture;
        this.scene.environmentIntensity = 0.25;
        roomEnv.dispose();
        pmrem.dispose();
      } catch {
        this.envRenderTarget = null;
      }
    }

    const maxAniso =
      !headless && renderer?.capabilities?.getMaxAnisotropy
        ? Math.min(8, renderer.capabilities.getMaxAnisotropy())
        : 1;
    const pixelRatio =
      !headless && typeof renderer?.getPixelRatio === 'function'
        ? renderer.getPixelRatio()
        : 1;

    this.textures = createImpastoTextureBundle(maxAniso);

    this.windUniforms = {
      uTime: { value: 0 },
      uWindStrength: { value: this.sunflowerConfig.windStrength },
      uImpastoIntensity: { value: this.sunflowerConfig.impastoIntensity },
      uSunDirection: { value: new THREE.Vector3(-0.34, 0.145, -0.93).normalize() },
      uSunColor: { value: new THREE.Color(0xffe478) },
    };

    this.setupLighting(headless, renderer);
    this.setupSkyDome();
    this.setupTerrain(headless);

    this.landmarks = buildArlesLandmarks(this.textures, this.windUniforms);
    this.scene.add(this.landmarks.group);

    this.botanical = buildBotanicalField(
      this.windUniforms,
      this.sunflowerConfig.qualityTier,
      this.textures,
    );
    this.scene.add(this.botanical.group);

    this.setupPollenMotes(pixelRatio);
    this.setupSoaringBirds();

    this.applyAtmosphereFromConfig();
    this.applyQualityTierToField(this.sunflowerConfig.qualityTier);

    if (!headless && renderer && camera) {
      try {
        this.pipeline = new CinematicPipeline(renderer, this.scene, camera, {
          defaultStyle: 'natural',
          bloomStrength: 0.24,
          bloomRadius: 0.65,
          bloomThreshold: 0.86,
          kuwaharaEnabled: false,
        });
      } catch {
        this.pipeline = null;
      }
    }

    if (camera) {
      const spawn = this.getSpawnPoint();
      this.worldRuntime.attach({
        scene: this.scene,
        renderer: headless ? null : renderer,
        camera,
        directionalLight: this.sunLight,
        pipeline: this.pipeline,
        fallbackFocusPos: spawn.lookAt.clone(),
      });
    }

    this.isInitialized = true;
  }

  private setupLighting(headless: boolean, renderer: THREE.WebGLRenderer): void {
    const canCastShadow = !headless && Boolean(renderer?.shadowMap?.enabled);
    this.sunLight = new THREE.DirectionalLight(0xffe478, 2.85);
    this.sunLight.castShadow = canCastShadow;
    if (canCastShadow) {
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.sunLight.shadow.camera.near = 10;
      this.sunLight.shadow.camera.far = 210;
      const d = 66;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.03;
    }
    this.scene.add(this.sunLight);

    this.hemiLight = new THREE.HemisphereLight(0xf8eb9a, 0x3b4819, 1.15);
    this.scene.add(this.hemiLight);

    this.rimLight = new THREE.DirectionalLight(0xa4d4c6, 0.45);
    this.rimLight.position.set(45, 28, 60);
    this.scene.add(this.rimLight);
  }

  private setupSkyDome(): void {
    const skyGeo = new THREE.SphereGeometry(320, 40, 24);
    this.skyMaterial = createImpastoSkyMaterial();
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    this.skyMesh.name = 'VanGoghSwirlingSkyDome';
    this.skyMesh.frustumCulled = false;
    this.scene.add(this.skyMesh);
  }

  private setupTerrain(headless: boolean): void {
    if (!this.textures) return;
    const extent = WORLD_TERRAIN_RADIUS * 2;
    const segments = headless ? 64 : 168;
    const geo = new THREE.PlaneGeometry(extent, extent, segments, segments);
    geo.rotateX(-Math.PI * 0.5);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, getSunflowerHeight(x, z));
    }
    geo.computeVertexNormals();
    this.terrainGeo = geo;

    const { material, uniforms } = createImpastoGroundMaterial(
      this.textures.terrainBrushAlbedo,
      this.textures.terrainBrushNormal,
      this.textures.terrainBrushRoughness,
      this.textures.pathMask,
    );
    this.terrainMat = material;
    this.groundUniforms = uniforms;

    this.terrainMesh = new THREE.Mesh(this.terrainGeo, this.terrainMat);
    this.terrainMesh.name = 'ProvencalImpastoTerrain';
    this.terrainMesh.receiveShadow = true;
    this.scene.add(this.terrainMesh);
  }

  private setupPollenMotes(pixelRatio: number): void {
    if (!this.textures || !this.windUniforms) return;
    const rng = createSeededRng(188877);
    const count = this.maxPollen;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const x = (rng() - 0.5) * 95;
      const z = (rng() - 0.5) * 95;
      const y = getSunflowerHeight(x, z) + 0.6 + rng() * 9.0;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      seeds[i] = rng() * Math.PI * 2;
      sizes[i] = 10 + rng() * 14;
    }

    this.pollenGeo = new THREE.BufferGeometry();
    this.pollenGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.pollenGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    this.pollenGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    this.pollenMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.windUniforms.uTime,
        uWindStrength: this.windUniforms.uWindStrength,
        uMap: { value: this.textures.pollenGlow },
        uTint: { value: new THREE.Color(0xffe878) },
        uPixelRatio: { value: pixelRatio },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aSeed;
        attribute float aSize;
        uniform float uTime;
        uniform float uWindStrength;
        uniform float uPixelRatio;
        varying float vAlpha;

        void main() {
          vec3 p = position;
          float t = uTime * (0.45 + 0.3 * uWindStrength) + aSeed;
          p.x += sin(t * 0.8 + aSeed) * (1.2 + uWindStrength * 0.9);
          p.y += sin(t * 1.15 + aSeed * 1.7) * 0.65;
          p.z += cos(t * 0.7 + aSeed * 2.1) * (1.1 + uWindStrength * 0.8);

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float dist = max(1.0, -mv.z);
          gl_PointSize = clamp(aSize * uPixelRatio * (18.0 / dist), 2.0, 26.0);
          vAlpha = (0.45 + 0.45 * sin(uTime * 1.8 + aSeed * 3.0)) * (1.0 - smoothstep(18.0, 82.0, dist));
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform vec3 uTint;
        varying float vAlpha;

        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float a = tex.a * vAlpha * 0.72;
          if (a < 0.02) discard;
          gl_FragColor = vec4(tex.rgb * uTint, a);
        }
      `,
    });

    this.pollenPoints = new THREE.Points(this.pollenGeo, this.pollenMat);
    this.pollenPoints.name = 'GoldenPollenMotes';
    this.pollenPoints.frustumCulled = false;
    this.scene.add(this.pollenPoints);
  }

  private setupSoaringBirds(): void {
    const rng = createSeededRng(188866);
    const positions = new Float32Array([
      0, 0, 0.14,
      -0.68, 0.14, -0.06,
      0, 0, -0.14,
      0, 0, 0.14,
      0, 0, -0.14,
      0.68, 0.14, -0.06,
      0, 0, -0.12,
      -0.14, 0.02, -0.4,
      0.14, 0.02, -0.4,
    ]);
    this.birdGeo = new THREE.BufferGeometry();
    this.birdGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.birdGeo.computeVertexNormals();

    this.birdMat = new THREE.MeshStandardMaterial({
      color: 0x261c16,
      roughness: 0.9,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });

    const birdCount = 14;
    this.birdMesh = new THREE.InstancedMesh(this.birdGeo, this.birdMat, birdCount);
    this.birdMesh.name = 'SoaringProvencalBirds';

    this.birds = [];
    for (let i = 0; i < birdCount; i++) {
      this.birds.push({
        centerX: (rng() - 0.5) * 42,
        centerZ: -12 + (rng() - 0.5) * 38,
        radius: 14 + rng() * 24,
        altitude: 19 + rng() * 14,
        speed: (0.14 + rng() * 0.14) * (i % 2 === 0 ? 1 : -1),
        phase: rng() * Math.PI * 2,
        flapSpeed: 4.5 + rng() * 2.5,
        scale: 0.85 + rng() * 0.55,
      });
    }
    this.scene.add(this.birdMesh);
  }

  private applyQualityTierToField(tier: SunflowerQualityTier): void {
    this.botanical?.applyQualityTier(tier);
    this.pollenGeo?.setDrawRange(0, Math.min(this.maxPollen, SUNFLOWER_QUALITY_PRESETS[tier].pollenCount));
  }

  private applyAtmosphereFromConfig(): void {
    if (
      !this.skyMaterial ||
      !this.groundUniforms ||
      !this.terrainMat ||
      !this.windUniforms ||
      !this.sunLight ||
      !this.hemiLight ||
      !this.rimLight ||
      !this.fog ||
      !this.landmarks ||
      !this.pollenMat
    ) {
      return;
    }

    const tod = Math.max(0, Math.min(1, this.sunflowerConfig.timeOfDay));
    const impasto = Math.max(0, Math.min(1.5, this.sunflowerConfig.impastoIntensity));
    const wind = Math.max(0, Math.min(2.0, this.sunflowerConfig.windStrength));

    const sd = getSunDirection(tod);
    this.tmpSunDir.set(sd.x, sd.y, sd.z).normalize();

    this.skyMaterial.uniforms.uTimeOfDay.value = tod;
    this.skyMaterial.uniforms.uWindSpeed.value = wind;
    this.skyMaterial.uniforms.uImpastoIntensity.value = impasto;
    (this.skyMaterial.uniforms.uSunDirection.value as THREE.Vector3).copy(this.tmpSunDir);

    this.groundUniforms.uTimeOfDay.value = tod;
    this.groundUniforms.uImpastoIntensity.value = impasto;
    this.terrainMat.normalScale.set(1.45 * impasto, 1.45 * impasto);

    this.windUniforms.uWindStrength.value = wind;
    this.windUniforms.uImpastoIntensity.value = impasto;
    this.windUniforms.uSunDirection.value.copy(this.tmpSunDir);

    for (const m of this.landmarks.impastoMaterials) {
      m.normalScale.set(1.75 * impasto, 1.75 * impasto);
    }

    const w1 = THREE.MathUtils.smoothstep(tod, 0.0, 0.38);
    const w2 = THREE.MathUtils.smoothstep(tod, 0.38, 0.68);
    const w3 = THREE.MathUtils.smoothstep(tod, 0.68, 1.0);

    // Rich warm-key sun light (avoids milky over-exposure while keeping cadmium yellows blazing)
    this.tmpColorA.setHex(0xfff0b0);
    this.tmpColorB.setHex(0xffd84a);
    this.tmpColorA.lerp(this.tmpColorB, w1);
    this.tmpColorB.setHex(0xff8e36);
    this.tmpColorA.lerp(this.tmpColorB, w2);
    this.tmpColorB.setHex(0x6e98e2);
    this.tmpColorA.lerp(this.tmpColorB, w3);
    this.sunLight.color.copy(this.tmpColorA);
    this.windUniforms.uSunColor.value.copy(this.tmpColorA);

    const dayLight = 1.0 - THREE.MathUtils.smoothstep(tod, 0.64, 0.96);
    this.sunLight.intensity = 0.68 + dayLight * 1.92;
    this.sunLight.position.set(
      this.tmpSunDir.x * 85,
      Math.max(18, this.tmpSunDir.y * 85 + 14),
      this.tmpSunDir.z * 85,
    );

    // Cool-indigo/olive shadow fill vs warm golden zenith (authentic Van Gogh complementary contrast!)
    this.tmpColorA.setHex(0xd6ebca);
    this.tmpColorB.setHex(0xefd978);
    this.tmpColorA.lerp(this.tmpColorB, w1);
    this.tmpColorB.setHex(0xe89852);
    this.tmpColorA.lerp(this.tmpColorB, w2);
    this.tmpColorB.setHex(0x22447c);
    this.tmpColorA.lerp(this.tmpColorB, w3);
    this.hemiLight.color.copy(this.tmpColorA);

    this.tmpColorC.setHex(0x243440);
    this.tmpColorB.setHex(0x101824);
    this.tmpColorC.lerp(this.tmpColorB, w3);
    this.hemiLight.groundColor.copy(this.tmpColorC);
    this.hemiLight.intensity = 0.48 + dayLight * 0.44;

    this.rimLight.intensity = 0.28 + dayLight * 0.30;

    // Subtle atmospheric horizon perspective (low density keeps architecture & impasto brushstrokes razor-crisp!)
    this.tmpColorA.setHex(0xecd06e);
    this.tmpColorB.setHex(0xe6ad24);
    this.tmpColorA.lerp(this.tmpColorB, w1);
    this.tmpColorB.setHex(0xd86c26);
    this.tmpColorA.lerp(this.tmpColorB, w2);
    this.tmpColorB.setHex(0x182c48);
    this.tmpColorA.lerp(this.tmpColorB, w3);
    this.fog.color.copy(this.tmpColorA);
    this.fog.density = 0.0017 + w3 * 0.0012 + this.weatherFogBoost;

    // Glowing church & farmhouse windows warm up brightly at Sunset & Starry Twilight
    this.landmarks.windowGlowMaterial.emissiveIntensity = 0.35 + w2 * 0.7 + w3 * 1.45;

    // Pollen glows warmer gold in day/sunset and starry pale amber at night
    (this.pollenMat.uniforms.uTint.value as THREE.Color)
      .setHex(0xffea7a)
      .lerp(this.tmpColorB.setHex(0xc8e4ff), w3 * 0.45);
  }

  public update(deltaTime: number, elapsedTime: number): void {
    if (!this.isInitialized) return;
    const safeDt = Math.min(Math.max(deltaTime, 0.0001), 0.1);
    this.lastDeltaTime = safeDt;
    this.lastElapsedTime = elapsedTime;

    if (this.windUniforms) {
      this.windUniforms.uTime.value = elapsedTime;
    }
    if (this.skyMaterial) {
      this.skyMaterial.uniforms.uTime.value = elapsedTime;
    }
    if (this.groundUniforms) {
      this.groundUniforms.uTime.value = elapsedTime;
    }

    if (this.landmarks) {
      const windFactor = 0.35 + this.sunflowerConfig.windStrength * 0.65;
      this.landmarks.windmillRotor.rotation.z -= safeDt * 0.48 * windFactor;
    }

    if (this.birdMesh) {
      const dummy = this.tmpBirdDummy;
      for (let i = 0; i < this.birds.length; i++) {
        const b = this.birds[i];
        const ang = b.phase + elapsedTime * b.speed;
        const x = b.centerX + Math.cos(ang) * b.radius;
        const z = b.centerZ + Math.sin(ang) * b.radius;
        const bob = Math.sin(elapsedTime * 1.4 + b.phase * 2.0) * 1.1;
        const y = b.altitude + bob;
        const flap = Math.sin(elapsedTime * b.flapSpeed + b.phase * 4.0);

        dummy.position.set(x, y, z);
        const heading = b.speed > 0 ? -ang : -ang + Math.PI;
        dummy.rotation.set(
          flap * 0.14,
          heading,
          (b.speed > 0 ? -0.22 : 0.22) + flap * 0.18,
          'YXZ',
        );
        dummy.scale.set(b.scale, b.scale * (0.7 + 0.55 * Math.abs(flap)), b.scale);
        dummy.updateMatrix();
        this.birdMesh.setMatrixAt(i, dummy.matrix);
      }
      this.birdMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.boundCamera) {
      if (this.skyMesh) {
        this.skyMesh.position.copy(this.boundCamera.position);
      }
      this.worldRuntime.update(this.boundCamera, elapsedTime);
    }
  }

  public render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    if (!this.isInitialized) return;
    if (this.skyMesh && camera) {
      this.skyMesh.position.copy(camera.position);
    }
    if (this.pipeline) {
      this.pipeline.render(this.lastDeltaTime, this.lastElapsedTime);
      return;
    }
    renderer?.render?.(this.scene, camera);
  }

  public updateConfig(newConfig: Partial<SpaceConfig>): void {
    if (newConfig.wind && typeof newConfig.wind.speed === 'number' && Number.isFinite(newConfig.wind.speed)) {
      this.sunflowerConfig.windStrength = Math.max(0, Math.min(2.0, newConfig.wind.speed));
      this.applyAtmosphereFromConfig();
    }
    if (newConfig.fog && this.fog) {
      if (newConfig.fog.color) {
        this.fog.color.set(newConfig.fog.color);
      }
      if (typeof newConfig.fog.density === 'number' && Number.isFinite(newConfig.fog.density)) {
        this.fog.density = Math.max(0, Math.min(0.05, newConfig.fog.density));
      }
    }
  }

  public getGroundHeight(x: number, z: number): number {
    return getSunflowerHeight(x, z);
  }

  public getSpawnPoint(): ISpawnPoint {
    const hSpawn = getSunflowerHeight(0.0, 32.8);
    const hTarget = getSunflowerHeight(2.6, 8.2);
    return {
      position: new THREE.Vector3(0.0, hSpawn + 2.58, 32.8),
      lookAt: new THREE.Vector3(2.0, hTarget + 5.6, 8.2),
    };
  }

  public getWanderBounds(): IWanderBounds {
    return {
      radius: WORLD_PLAYABLE_RADIUS - 4,
      center: new THREE.Vector3(0, 0, 0),
    };
  }

  public getPointsOfInterest(): IPointOfInterest[] {
    const pois = buildSunflowerPointsOfInterest();
    return pois.map((poi) => ({
      name: poi.name,
      position: new THREE.Vector3(poi.position.x, poi.position.y, poi.position.z),
      lookAt: new THREE.Vector3(poi.target.x, poi.target.y, poi.target.z),
      region: 'Arles · Provence',
      dwellTime: 7,
    }));
  }

  public dispose(): void {
    this.isInitialized = false;
    this.pipeline?.dispose();
    this.pipeline = null;
    this.worldRuntime.dispose();

    this.landmarks?.dispose();
    this.landmarks = null;
    this.botanical?.dispose();
    this.botanical = null;
    this.textures?.dispose();
    this.textures = null;

    this.scene.environment = null;
    this.envRenderTarget?.dispose();
    this.envRenderTarget = null;

    this.skyMesh?.geometry.dispose();
    this.skyMaterial?.dispose();
    this.skyMesh = null;
    this.skyMaterial = null;

    this.terrainGeo?.dispose();
    this.terrainMat?.dispose();
    this.terrainMesh = null;
    this.terrainGeo = null;
    this.terrainMat = null;
    this.groundUniforms = null;

    this.pollenGeo?.dispose();
    this.pollenMat?.dispose();
    this.pollenPoints = null;
    this.pollenGeo = null;
    this.pollenMat = null;

    this.birdGeo?.dispose();
    this.birdMat?.dispose();
    this.birdMesh = null;
    this.birdGeo = null;
    this.birdMat = null;

    this.sunLight = null;
    this.hemiLight = null;
    this.rimLight = null;
    this.fog = null;
    this.windUniforms = null;
    this.boundCamera = null;

    ThreeResourceDisposer.disposeHierarchy(this.scene);
  }
}

