import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ISpace, IPointOfInterest, ISpawnPoint, IWanderBounds } from '../../ISpace';
import { SpaceConfig } from '../../../../shared/types/space';
import { ThreeResourceDisposer } from '../../ThreeResourceDisposer';
import { CinematicPipeline } from '../../postprocessing/CinematicPipeline';
import { WorldRuntime } from '../../framework/WorldRuntime';
import type { QualityTier, WorldPerfMetrics } from '../../framework/types';
import { createStarrySkyMaterial } from '../../shaders/starrySkyShader';
import { createStarHaloMaterial } from '../../shaders/starHaloShader';
import { createCrescentMoonMaterial } from '../../shaders/crescentMoonShader';
import { createCypressMaterial } from '../../shaders/cypressShader';
import { createStarryGroundMaterial, createAlpillesRidgeMaterial } from '../../shaders/starryGroundShader';
import { createGrassSwayMaterial } from '../../shaders/grassSwayShader';
import {
  createWeatherParticlesSystem,
  WeatherMode,
  WeatherParticlesHandle
} from '../../shaders/livingNatureSystem';
import {
  PbrTextureSet,
  createCobblestonePbrTextures,
  disposePbrTextureSet
} from '../../textures/pbrTextures';
import {
  buildStarryNightTown,
  StarryNightTownHandle,
  getTownRoadCenterX,
  getDistanceToCarriageLane,
  getDistanceToMoulinPath,
  getDistanceToDryStoneWalls,
  getStreamCenterX
} from './starryNightTownBuilder';
import {
  buildTerrain as buildTerrainImpl,
  buildNightGrass as buildNightGrassImpl
} from './builders/terrainAndNightGrass';
import {
  buildCypressTree as buildCypressTreeImpl,
  buildDriftingCypressLeaves as buildDriftingCypressLeavesImpl
} from './builders/cypressTreeAndLeaves';
import {
  buildSwirlFireflies as buildSwirlFirefliesImpl,
  buildAlpillesRidges as buildAlpillesRidgesImpl,
  buildValleyMist as buildValleyMistImpl,
  setAtmosphereState as setAtmosphereStateImpl
} from './builders/firefliesRidgesAndAtmosphere';


// Pre-allocated weather tint constants to avoid per-transition THREE.Color heap allocations
export const SN_MIST_FOG_TINT = new THREE.Color('#2c4368');
export const SN_MIST_HORIZON_TINT = new THREE.Color('#3e5a78');
export const SN_RAIN_FOG_TINT = new THREE.Color('#13223b');
export const SN_RAIN_SKY_TOP_TINT = new THREE.Color('#060c1f');
export const SN_RAIN_SKY_BOTTOM_TINT = new THREE.Color('#142540');
export const SN_RAIN_HORIZON_TINT = new THREE.Color('#1c3048');
export const SN_FIREFLIES_FOG_TINT = new THREE.Color('#091329');

/**
 * Analytical height function for "The Starry Night" terrain.
 * h(x, z) = 1.8 * cos(0.03*x) * cos(0.03*z) - 0.0005*(x^2 + z^2) + 0.5 * sin(0.06*x)
 * Evaluates continuous terrain elevation in O(1) time without mesh raycasting.
 */
export function getStarryNightHeight(x: number, z: number): number {
  return 1.8 * Math.cos(0.03 * x) * Math.cos(0.03 * z) - 0.0005 * (x * x + z * z) + 0.5 * Math.sin(0.06 * x);
}

/**
 * Exact analytical surface normal for "The Starry Night" terrain in O(1) time.
 */
export function getStarryNightNormal(x: number, z: number, target = new THREE.Vector3()): THREE.Vector3 {
  const dhdx = -0.054 * Math.sin(0.03 * x) * Math.cos(0.03 * z) - 0.001 * x + 0.03 * Math.cos(0.06 * x);
  const dhdz = -0.054 * Math.cos(0.03 * x) * Math.sin(0.03 * z) - 0.001 * z;
  return target.set(-dhdx, 1.0, -dhdz).normalize();
}

/**
 * Seamless outer-valley continuous height field: identical to getStarryNightHeight inside r <= 88m,
 * then smoothly rises into rolling Provençal Alpilles foothills toward the 360° horizon skirt.
 */
export function getStarryNightLandscapeHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const baseH = getStarryNightHeight(x, z);
  if (r <= 88) return baseH;
  const t = Math.min(1, (r - 88) / (122 - 88));
  const st = t * t * (3 - 2 * t);
  const theta = Math.atan2(x, -z);
  const northWeight = 0.52 + 0.48 * Math.cos(theta);
  const foothillWave =
    1.8 +
    2.4 * Math.sin(x * 0.026 + 0.4) * Math.cos(z * 0.024 - 0.3) +
    1.5 * Math.cos(r * 0.042) +
    northWeight * 4.8 * Math.pow(Math.max(0, (r - 88) / 34), 1.2) +
    3.6 * Math.pow(Math.abs(x) / 114, 1.7);
  return THREE.MathUtils.lerp(baseH, foothillWave, st);
}

export function getStarryNightLandscapeNormal(x: number, z: number, target = new THREE.Vector3()): THREE.Vector3 {
  if (Math.hypot(x, z) <= 87.5) {
    return getStarryNightNormal(x, z, target);
  }
  const eps = 0.5;
  const hL = getStarryNightLandscapeHeight(x - eps, z);
  const hR = getStarryNightLandscapeHeight(x + eps, z);
  const hD = getStarryNightLandscapeHeight(x, z - eps);
  const hU = getStarryNightLandscapeHeight(x, z + eps);
  return target.set(hL - hR, 2.0 * eps, hD - hU).normalize();
}

export interface FlameTongueSpec {
  height: number;
  baseRadius: number;
  radialSegs: number;
  heightSegs: number;
  baseOffsetX?: number;
  baseOffsetZ?: number;
  bellyOutX?: number;
  bellyOutZ?: number;
  sCurveX: number;
  sCurveZ: number;
  sFreq: number;
  sPhase: number;
  tipWhipX?: number;
  tipWhipZ?: number;
  ribCount?: number;
  ribDepth?: number;
  twistTurns?: number;
  bellyScale?: number;
  ovalRatio?: number;
  ovalAngle?: number;
}

export function evaluateFlameSpine(
  spec: FlameTongueSpec,
  t: number
): { x: number; y: number; z: number; radius: number } {
  const clampedT = Math.max(0, Math.min(1, t));
  const env = Math.pow(clampedT, 1.12);
  const bellyArc = Math.sin(Math.pow(clampedT, 0.82) * Math.PI);
  const whipMask = clampedT > 0.60 ? Math.pow((clampedT - 0.60) / 0.40, 1.65) : 0.0;

  const x =
    (spec.baseOffsetX ?? 0) +
    (spec.bellyOutX ?? 0) * bellyArc +
    spec.sCurveX * env * Math.sin(clampedT * Math.PI * 2 * spec.sFreq + spec.sPhase) +
    (spec.tipWhipX ?? 0) * whipMask * Math.sin((clampedT - 0.60) * 9.5 + spec.sPhase);
  const z =
    (spec.baseOffsetZ ?? 0) +
    (spec.bellyOutZ ?? 0) * bellyArc +
    spec.sCurveZ * env * Math.cos(clampedT * Math.PI * 2 * spec.sFreq + spec.sPhase * 0.7) +
    (spec.tipWhipZ ?? 0) * whipMask * Math.cos((clampedT - 0.60) * 8.5 + spec.sPhase);
  const y = clampedT * spec.height;

  const bellyScale = spec.bellyScale ?? 1.32;
  const rootGround = Math.pow(Math.max(0, 1.0 - clampedT / 0.16), 2.0);
  const flameBelly = Math.pow(Math.sin(Math.pow(clampedT, 0.68) * Math.PI * 0.94), 0.76);
  const upperTaper = Math.pow(Math.max(0, 1.0 - clampedT), 0.62);
  const whipPinch = clampedT > 0.48 ? 1.0 - 0.76 * Math.pow((clampedT - 0.48) / 0.52, 1.38) : 1.0;
  const waveRipple = 1.0 + 0.075 * Math.sin(clampedT * Math.PI * 6.0 + spec.sPhase);

  let rBase =
    spec.baseRadius *
    (0.24 * rootGround + bellyScale * flameBelly * upperTaper * whipPinch) *
    waveRipple;
  if (clampedT < 0.07) {
    const blend = clampedT / 0.07;
    const smooth = blend * blend * (3 - 2 * blend);
    rBase = THREE.MathUtils.lerp(spec.baseRadius * 0.94, rBase, smooth);
  }
  const tipClose = clampedT > 0.90 ? Math.pow(Math.max(0, (1.0 - clampedT) / 0.10), 0.72) : 1.0;
  const radius = Math.max(clampedT >= 0.999 ? 0.008 : 0.018, rBase * tipClose);

  return { x, y, z, radius };
}

export function createVanGoghFlameTongueGeometry(spec: FlameTongueSpec): THREE.BufferGeometry {
  const radialSegs = Math.max(8, spec.radialSegs);
  const heightSegs = Math.max(12, spec.heightSegs);
  const cols = radialSegs + 1;
  const rows = heightSegs + 1;

  const ribCount = spec.ribCount ?? 5;
  const ribDepth = spec.ribDepth ?? 0.25;
  const twistTurns = spec.twistTurns ?? 4.8;
  const ovalRatio = spec.ovalRatio ?? 0.16;
  const ovalAngle = spec.ovalAngle ?? 0.0;

  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices: number[] = [];

  for (let iy = 0; iy <= heightSegs; iy++) {
    const t = iy / heightSegs;
    const spine = evaluateFlameSpine(spec, t);
    const ribMask = Math.sin(t * Math.PI);

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const theta = u * Math.PI * 2;
      const ribSignal =
        0.58 * Math.sin(theta * ribCount + t * twistTurns) +
        0.28 * Math.cos(theta * (ribCount + 3) - t * (twistTurns * 1.45)) +
        0.14 * Math.sin(theta * (ribCount + 6) + t * (twistTurns * 2.08));
      const rib = 1.0 + ribDepth * ribMask * ribSignal;
      const oval = 1.0 + ovalRatio * Math.cos(2.0 * (theta - ovalAngle));
      const r = spine.radius * Math.max(0.45, rib) * oval;

      const vIdx = iy * cols + ix;
      positions[vIdx * 3] = spine.x + Math.cos(theta) * r;
      positions[vIdx * 3 + 1] = spine.y;
      positions[vIdx * 3 + 2] = spine.z + Math.sin(theta) * r;
      uvs[vIdx * 2] = u;
      uvs[vIdx * 2 + 1] = t;
    }
  }

  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = (iy + 1) * cols + ix;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Average seam normals between ix = 0 and ix = radialSegs for seamless rim shading
  const normAttr = geo.attributes.normal;
  for (let iy = 0; iy <= heightSegs; iy++) {
    const i0 = iy * cols;
    const i1 = iy * cols + radialSegs;
    const nx = normAttr.getX(i0) + normAttr.getX(i1);
    const ny = normAttr.getY(i0) + normAttr.getY(i1);
    const nz = normAttr.getZ(i0) + normAttr.getZ(i1);
    const len = Math.hypot(nx, ny, nz) || 1.0;
    normAttr.setXYZ(i0, nx / len, ny / len, nz / len);
    normAttr.setXYZ(i1, nx / len, ny / len, nz / len);
  }
  normAttr.needsUpdate = true;
  geo.computeBoundingSphere();
  return geo;
}

export function createCypressNeedleAtlasTexture(renderer?: THREE.WebGLRenderer): THREE.Texture {
  if (typeof document === 'undefined') {
    const sz = 64;
    const data = new Uint8Array(sz * sz * 4);
    for (let y = 0; y < sz; y++) {
      for (let x = 0; x < sz; x++) {
        const v = y / sz;
        const center = Math.sin(v * Math.PI * 1.4) * 0.14;
        const u = (x / sz - 0.5) * 2.0 - center;
        const wisp = Math.abs(u) < (1.0 - v * 0.78) * (0.42 + 0.18 * Math.sin(v * 14.0));
        const idx = (y * sz + x) * 4;
        data[idx] = 110;
        data[idx + 1] = 140;
        data[idx + 2] = 95;
        data[idx + 3] = wisp && v > 0.04 && v < 0.96 ? 255 : 0;
      }
    }
    const tex = new THREE.DataTexture(data, sz, sz, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  }

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  let s = 4291;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  // Mid-to-bright luminance feathery upward-sweeping Van Gogh bristle wisps (no dark opaque blobs)
  const palette = ['#6b8a5c', '#82a06b', '#967144', '#567b72', '#486342'];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < 40; i++) {
    const tNorm = i / 39;
    const baseX = size * (0.28 + tNorm * 0.44 + (rand() - 0.5) * 0.14);
    const baseY = size * (0.88 + rand() * 0.08);
    const tipY = size * (0.04 + rand() * 0.28);
    const h = baseY - tipY;
    const bend1 = (rand() - 0.5) * size * 0.28 + Math.sin(tNorm * Math.PI * 2) * size * 0.07;
    const bend2 = -bend1 * (0.45 + rand() * 0.5) + (rand() - 0.5) * size * 0.16;
    const tipX = size * 0.5 + (baseX - size * 0.5) * 0.30 + (rand() - 0.5) * size * 0.22;

    const col = palette[i % palette.length];
    const strokeW = 1.6 + (1.0 - Math.abs(tNorm - 0.5) * 1.2) * 1.9 + rand() * 1.2;

    const steps = 18;
    for (let k = 0; k < steps; k++) {
      const p0 = k / steps;
      const p1 = (k + 1) / steps;
      const evalBezier = (p: number) => {
        const inv = 1 - p;
        const c1x = baseX + bend1;
        const c1y = baseY - h * 0.36;
        const c2x = baseX + bend2;
        const c2y = baseY - h * 0.72;
        const px = inv * inv * inv * baseX + 3 * inv * inv * p * c1x + 3 * inv * p * p * c2x + p * p * p * tipX;
        const py = inv * inv * inv * baseY + 3 * inv * inv * p * c1y + 3 * inv * p * p * c2y + p * p * p * tipY;
        return [px, py];
      };
      const [x0, y0] = evalBezier(p0);
      const [x1, y1] = evalBezier(p1);
      const taper = Math.sin(Math.pow(p0, 0.7) * Math.PI * 0.92);
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.68 + 0.28 * taper;
      ctx.lineWidth = Math.max(0.75, strokeW * (0.25 + 0.85 * taper) * (1.0 - p0 * 0.65));
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1.0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  if (renderer && typeof renderer.initTexture === 'function') {
    try {
      renderer.initTexture(tex);
    } catch { }
  }
  return tex;
}

/**
 * StarryNightScene implements ISpace for Vincent van Gogh's "The Starry Night".
 * 100% procedural WebGL assets:
 * - Dynamic dual-vortex celestial sky dome + baked PMREM nocturnal sky IBL
 * - 11 pulsating golden star halos with audio FFT reactivity
 * - Procedural circle-difference SDF crescent moon with radiating aureole
 * - Organic flame-shaped wind-swaying cypress tree with curl-flow brushwork & drifting cypress leaves
 * - Distant Alpilles mountain ridges with Van Gogh curl-flow brushwork & moonlit rim illumination
 * - Detailed Saint-Rémy Provençal village, Gothic church steeple, 16-segment streetlamps & reflective Rhone stream
 * - Swirl-following fireflies & continuous analytical hill terrain
 */
export class StarryNightScene implements ISpace {
  readonly id = 'space-starry-night';
  readonly name = 'The Starry Night';
  readonly slug = 'starry-night';

  /** @internal */ scene: THREE.Scene;
  /** @internal */ currentConfig: SpaceConfig | null = null;
  /** @internal */ isInitialized = false;
  /** @internal */ hasUserMutation = false;
  public onConfigUpdate?: (config: SpaceConfig) => void;

  public get config(): SpaceConfig | null {
    return this.currentConfig;
  }

  // Rendering & IBL Pipeline
  /** @internal */ pipeline: CinematicPipeline | null = null;
  /** @internal */ boundCamera: THREE.PerspectiveCamera | null = null;
  /** @internal */ readonly worldRuntime = new WorldRuntime({
    enableDistanceCulling: false,
    enableShadowTracking: false
  });
  /** @internal */ envRenderTarget: THREE.WebGLRenderTarget | null = null;
  /** @internal */ sharedCobblePbr: PbrTextureSet | null = null;
  /** @internal */ townHandle: StarryNightTownHandle | null = null;
  /** @internal */ lastDeltaTime = 0.016;
  /** @internal */ lastElapsedTime = 0;

  // Shader Materials & Animated Meshes
  /** @internal */ skyMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ groundMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ nightGrassMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ moonMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ cypressMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ cypressFoliageMaterial: THREE.MeshStandardMaterial | null = null;
  /** @internal */ cypressDepthMaterial: THREE.MeshDepthMaterial | null = null;
  /** @internal */ cypressLeafTex: THREE.Texture | null = null;
  /** @internal */ cypressWindTime = { value: 0.0 };
  /** @internal */ cypressWindStrength = { value: 0.45 };
  /** @internal */ ridgeMaterials: THREE.ShaderMaterial[] = [];
  /** @internal */ starMaterials: THREE.ShaderMaterial[] = [];
  /** @internal */ fireflyMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ leafDriftMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ valleyMistMaterial: THREE.ShaderMaterial | null = null;
  /** @internal */ shootingStarMesh: THREE.Mesh | null = null;
  /** @internal */ shootingStarMaterial: THREE.ShaderMaterial | null = null;

  // Scene Lights
  /** @internal */ ambientLight: THREE.AmbientLight | null = null;
  /** @internal */ hemiLight: THREE.HemisphereLight | null = null;
  /** @internal */ directionalLight: THREE.DirectionalLight | null = null;
  /** @internal */ moonDirectionalLight: THREE.DirectionalLight | null = null;
  /** @internal */ rimDirectionalLight: THREE.DirectionalLight | null = null;

  // Camera-following Weather & Atmosphere Sync
  /** @internal */ weatherParticles: WeatherParticlesHandle | null = null;
  /** @internal */ readonly weatherFocusCenter = new THREE.Vector3(0, 4, 0);
  /** @internal */ atmosphereState: { timeOfDay: number; weather: WeatherMode } = {
    timeOfDay: 22,
    weather: 'clear'
  };
  /** @internal */ baseFogColor = new THREE.Color('#1d325c');
  /** @internal */ baseFogDensity = 0.0052;
  /** @internal */ baseSkyTop = new THREE.Color('#081542');
  /** @internal */ baseSkyBottom = new THREE.Color('#1f3e78');
  /** @internal */ baseSkyHorizon = new THREE.Color('#285249');
  /** @internal */ baseSwirlSpeed = 1.2;
  /** @internal */ baseMoonGlow = 1.05;
  /** @internal */ baseAmbientColor = new THREE.Color('#243c70');
  /** @internal */ baseAmbientIntensity = 0.65;
  /** @internal */ baseHemiSkyColor = new THREE.Color('#3b5fa8');
  /** @internal */ baseHemiGroundColor = new THREE.Color('#1b2240');
  /** @internal */ baseHemiIntensity = 1.25;
  /** @internal */ baseDirColor = new THREE.Color('#fefcd7');
  /** @internal */ baseDirIntensity = 0.85;
  /** @internal */ baseMoonDirColor = new THREE.Color('#7da4f8');
  /** @internal */ baseMoonDirIntensity = 1.15;
  /** @internal */ baseRimDirColor = new THREE.Color('#6b8fd8');
  /** @internal */ baseRimDirIntensity = 0.55;
  /** @internal */ starBasePulseMul = 1.0;
  /** @internal */ weatherFireflyBoost = 0.0;
  /** @internal */ lastAudioMidTreble = 0.0;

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
        color: config?.fog?.color ?? '#0b142d',
        density: config?.fog?.density ?? 0.0095
      },
      sky: {
        type: 'starry_night_flow',
        topColor: config?.sky?.topColor ?? '#081542',
        bottomColor: config?.sky?.bottomColor ?? '#1f3e78',
        horizonColor: config?.sky?.horizonColor ?? '#285249',
        swirlSpeed: config?.sky?.swirlSpeed ?? 1.2,
        starDensity: config?.sky?.starDensity ?? 500,
        moonGlow: config?.sky?.moonGlow ?? 0.95
      },
      wind: {
        speed: config?.wind?.speed ?? 1.5,
        direction: config?.wind?.direction ?? [0.8, 0.1, 0.5],
        gustiness: config?.wind?.gustiness ?? 0.35,
        swayIntensity: config?.wind?.swayIntensity ?? 0.4
      },
      lighting: {
        ambient: {
          color: config?.lighting?.ambient?.color ?? '#243c70',
          intensity: config?.lighting?.ambient?.intensity ?? 0.65
        },
        directional: {
          color: config?.lighting?.directional?.color ?? '#fefcd7',
          intensity: config?.lighting?.directional?.intensity ?? 0.85,
          position: config?.lighting?.directional?.position ?? [30, 45, -25],
          castShadow: config?.lighting?.directional?.castShadow ?? true
        },
        pointLights: config?.lighting?.pointLights ?? [
          { color: '#ffb703', intensity: 1.5, distance: 20, position: [0, 3, 0] },
          { color: '#fb8500', intensity: 1.0, distance: 15, position: [15, 2, -10] }
        ]
      },
      shaders: config?.shaders ?? {
        swirlFlow: { frequency: 2.2, amplitude: 0.75, timeScale: 1.1 }
      },
      audio: {
        trackId: config?.audio?.trackId ?? 'starry-night-ambient',
        name: config?.audio?.name ?? 'StarryNight Horizon',
        sourceUrl: config?.audio?.sourceUrl ?? '/music/starry-night/ink_on_dark_paper.m4a',
        playlist: config?.audio?.playlist?.length
          ? config.audio.playlist
          : [
              '/music/starry-night/beneath_a_velvet_sky.m4a',
              '/music/starry-night/beneath_the_indigo_canopy.m4a',
              '/music/starry-night/beneath_the_sleeping_gable.m4a',
              '/music/starry-night/beneath_the_sleeping_village.m4a',
              '/music/starry-night/cobalt_swirl_overture.m4a',
              '/music/starry-night/crescent_swirl_reflection.m4a',
              '/music/starry-night/cypress_silhouette_breeze.m4a',
              '/music/starry-night/eleven_stars_lullaby.m4a',
              '/music/starry-night/hours_before_the_dawn.m4a',
              '/music/starry-night/indigo_cypress_hills.m4a',
              '/music/starry-night/indigo_hillside.m4a',
              '/music/starry-night/ink_on_dark_paper.m4a',
              '/music/starry-night/lanterns_in_the_orchard.m4a',
              '/music/starry-night/midnight_at_the_cypress_gate.m4a',
              '/music/starry-night/midnight_in_the_cypress_forest.m4a',
              '/music/starry-night/midnight_over_the_slate_roof.m4a',
              '/music/starry-night/output.m4a',
              '/music/starry-night/saint_remy_moonlight.m4a',
              '/music/starry-night/silver_hills_at_midnight.m4a',
              '/music/starry-night/starlight_over_olive_hills.m4a',
              '/music/starry-night/starry_night_finale.m4a',
              '/music/starry-night/swirling_cobalt_nocturne.m4a',
              '/music/starry-night/the_hillside_after_dark.m4a',
              '/music/starry-night/the_impressionists_window.m4a',
              '/music/starry-night/the_midnight_steeple.m4a',
              '/music/starry-night/the_sleeping_lane.m4a',
              '/music/starry-night/the_sleeping_village.m4a',
              '/music/starry-night/the_steady_heart_of_night.m4a',
              '/music/starry-night/the_velvety_hour.m4a',
              '/music/starry-night/twilight_rhone_reflections.m4a',
              '/music/starry-night/ultramarine_sky_drift.m4a',
              '/music/starry-night/under_the_sleeping_hills.m4a',
              '/music/starry-night/village_steeple_nocturne.m4a',
              '/music/starry-night/where_the_cypress_bends.m4a',
              '/music/starry-night/where_the_village_sleeps.m4a',
              '/music/starry-night-horizon.mp3',
            ],
        shuffle: config?.audio?.shuffle ?? true,
        defaultVolume: config?.audio?.defaultVolume ?? 0.7,
        loop: config?.audio?.loop ?? true,
        ambientType: config?.audio?.ambientType ?? 'audio_buffer',
        reverb: config?.audio?.reverb ?? { decay: 2.5, wet: 0.3 }
      },
      camera: {
        spawnPosition:
          !config?.camera?.spawnPosition ||
          (config.camera.spawnPosition[0] === 0 && config.camera.spawnPosition[2] === 12)
            ? [4.2, 1.7, 12.0]
            : config.camera.spawnPosition,
        lookAt:
          !config?.camera?.lookAt ||
          (config.camera.lookAt[0] === 0 && config.camera.lookAt[1] === 12.5 && config.camera.lookAt[2] === -26)
            ? [0.8, 10.4, -26.0]
            : config.camera.lookAt,
        fov: config?.camera?.fov ?? 60,
        moveSpeed: config?.camera?.moveSpeed ?? 3.8,
        wanderSpeed: config?.camera?.wanderSpeed ?? 1.0,
        wanderRadius: config?.camera?.wanderRadius ?? 70,
        wanderWaypoints: config?.camera?.wanderWaypoints ?? [
          [0, 2.5, 12],
          [10, 4.0, -5],
          [-8, 3.5, -15],
          [2, 6.0, 0]
        ],
        heightOffset: config?.camera?.heightOffset ?? 1.7
      }
    };

    // 1. Configure Atmospheric Nocturnal Fog (harmonized luminous indigo matching distant horizon mist)
    const rawFogColor = config?.fog?.color;
    const isLegacyDarkFog = !rawFogColor || rawFogColor === '#070b19' || rawFogColor === '#0b142d';
    const fogColor = isLegacyDarkFog ? '#1d325c' : rawFogColor;
    const rawFogDensity = config?.fog?.density;
    const fogDensity =
      typeof rawFogDensity === 'number' && Number.isFinite(rawFogDensity)
        ? isLegacyDarkFog
          ? Math.min(rawFogDensity, 0.0052)
          : rawFogDensity
        : 0.0052;
    this.scene.fog = new THREE.FogExp2(fogColor, fogDensity);

    // 2. Setup Nocturnal Moonlight, Sky-to-Ground Hemisphere Fill & Rim Lighting (fixes crushed dark lower half)
    this.setupLighting(renderer, config);

    // 3. Celestial Inverted Sky Dome & PMREM Night-Sky IBL
    this.buildSkyDome(config);
    this.bakeNightEnvironment(renderer, config);

    // 4. Crescent Moon
    this.buildCrescentMoon(config);

    // 5. 11 Van Gogh Star Halos
    this.buildStars(config);

    // 6. Shared 512x512 Cobblestone PBR + Undulating Terrain Hill with Van Gogh Curl-Flow Ground Shader
    const hasWebGLContext = Boolean(renderer && typeof renderer.getContext === 'function');
    const cobbleSize = hasWebGLContext ? 512 : 256;
    this.sharedCobblePbr = createCobblestonePbrTextures({
      size: cobbleSize,
      seed: 101,
      renderer,
      normalStrength: 3.4
    });
    this.buildTerrain(renderer);

    // 6b. Moonlit Painted Grass Brushstrokes
    this.buildNightGrass(config);

    // 7. Monumental Flame-Shaped Cypress Tree + Botanical Needle Foliage + Drifting Cypress Leaves
    this.buildCypressTree(config, renderer);
    this.buildDriftingCypressLeaves(config);

    // 8. Distant Alpilles Mountain Ridges with Curl-Flow Brushstrokes & Moonlit Rim + Valley Mist
    this.buildAlpillesRidges();
    this.buildValleyMist();
    this.buildShootingStar();

    // 9. Detailed Saint-Rémy Provençal Village, Church Steeple, 16-Segment Lamps & Reflective Stream
    this.townHandle = buildStarryNightTown(
      this.scene,
      getStarryNightLandscapeHeight,
      getStarryNightLandscapeNormal,
      renderer,
      this.sharedCobblePbr
    );

    // 10. Swirl-Following Nocturnal Fireflies & Camera-Tracking Full-Map Weather System
    this.buildSwirlFireflies();
    this.weatherParticles = createWeatherParticlesSystem({ count: 1400, radius: 74 });
    this.weatherParticles.mesh.name = 'StarryNightWeatherParticles';
    this.weatherParticles.mesh.renderOrder = 4;
    this.scene.add(this.weatherParticles.mesh);

    // Snapshot exact nocturnal baseline for reversible weather/time-of-day modulation
    this.baseFogColor.set(fogColor);
    this.baseFogDensity = fogDensity;
    this.baseSkyTop.set(this.currentConfig.sky.topColor);
    this.baseSkyBottom.set(this.currentConfig.sky.bottomColor);
    this.baseSkyHorizon.set(this.currentConfig.sky.horizonColor);
    this.baseSwirlSpeed = this.currentConfig.sky.swirlSpeed;
    this.baseMoonGlow = config?.sky?.moonGlow ?? 1.05;
    if (this.ambientLight) {
      this.baseAmbientColor.copy(this.ambientLight.color);
      this.baseAmbientIntensity = this.ambientLight.intensity;
    }
    if (this.hemiLight) {
      this.baseHemiSkyColor.copy(this.hemiLight.color);
      this.baseHemiGroundColor.copy(this.hemiLight.groundColor);
      this.baseHemiIntensity = this.hemiLight.intensity;
    }
    if (this.directionalLight) {
      this.baseDirColor.copy(this.directionalLight.color);
      this.baseDirIntensity = this.directionalLight.intensity;
    }
    if (this.moonDirectionalLight) {
      this.baseMoonDirColor.copy(this.moonDirectionalLight.color);
      this.baseMoonDirIntensity = this.moonDirectionalLight.intensity;
    }
    if (this.rimDirectionalLight) {
      this.baseRimDirColor.copy(this.rimDirectionalLight.color);
      this.baseRimDirIntensity = this.rimDirectionalLight.intensity;
    }
    this.atmosphereState = { timeOfDay: 22, weather: 'clear' };
    this.starBasePulseMul = 1.0;
    this.weatherFireflyBoost = 0.0;

    // 11. HDR Cinematic Post-Processing Pipeline (AgX Tone Mapping + Crisp Bloom)
    this.pipeline = new CinematicPipeline(renderer, this.scene, camera, {
      defaultStyle: 'natural',
      bloomStrength: 0.34,
      bloomRadius: 0.45,
      bloomThreshold: 0.86
    });

    this.worldRuntime.attach({
      scene: this.scene,
      renderer,
      camera,
      directionalLight: this.moonDirectionalLight ?? this.directionalLight,
      pipeline: this.pipeline,
      fallbackFocusPos: this.getSpawnPoint().position,
      protectedMaterials: this.townHandle?.windowMaterials
    });

    this.isInitialized = true;
  }

  /** @internal */ setupLighting(renderer: THREE.WebGLRenderer, config?: SpaceConfig): void {
    const ambientColor = config?.lighting?.ambient?.color ?? '#243c70';
    const ambientIntensity = Math.max(config?.lighting?.ambient?.intensity ?? 0.65, 0.55);
    this.ambientLight = new THREE.AmbientLight(ambientColor, ambientIntensity);
    this.scene.add(this.ambientLight);

    // Sky-to-ground hemisphere light (#3b5fa8 -> #1b2240) so shadows remain luminous cobalt-indigo
    this.hemiLight = new THREE.HemisphereLight('#3b5fa8', '#1b2240', 1.25);
    this.scene.add(this.hemiLight);

    // Config-compatible primary directional key light
    const dirColor = config?.lighting?.directional?.color ?? '#fefcd7';
    const dirIntensity = config?.lighting?.directional?.intensity ?? 0.85;
    const dirPos = config?.lighting?.directional?.position ?? [30, 45, -25];
    this.directionalLight = new THREE.DirectionalLight(dirColor, dirIntensity);
    this.directionalLight.position.set(dirPos[0], dirPos[1], dirPos[2]);
    this.scene.add(this.directionalLight);

    // Dedicated Moonlight Directional Fill (#7da4f8 intensity ~1.15) from Crescent Moon direction (115, 125, -165)
    this.moonDirectionalLight = new THREE.DirectionalLight('#7da4f8', 1.15);
    this.moonDirectionalLight.position.set(62, 68, -90);
    if (renderer && typeof renderer.getContext === 'function') {
      try {
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.moonDirectionalLight.castShadow = true;
        this.moonDirectionalLight.shadow.mapSize.set(2048, 2048);
        this.moonDirectionalLight.shadow.camera.near = 10;
        this.moonDirectionalLight.shadow.camera.far = 260;
        const d = 68;
        this.moonDirectionalLight.shadow.camera.left = -d;
        this.moonDirectionalLight.shadow.camera.right = d;
        this.moonDirectionalLight.shadow.camera.top = d;
        this.moonDirectionalLight.shadow.camera.bottom = -d;
        this.moonDirectionalLight.shadow.bias = -0.0003;
        this.moonDirectionalLight.shadow.normalBias = 0.04;
      } catch {
        // Safe no-op in headless test environments
      }
    }
    this.scene.add(this.moonDirectionalLight);

    // Opposite sky-bounce rim light for vivid village facades, cypress lobes & hill contours
    this.rimDirectionalLight = new THREE.DirectionalLight('#6b8fd8', 0.55);
    this.rimDirectionalLight.position.set(-55, 28, 60);
    this.scene.add(this.rimDirectionalLight);
  }

  /** @internal */ bakeNightEnvironment(renderer?: THREE.WebGLRenderer, config?: SpaceConfig): void {
    if (!renderer || typeof renderer.getContext !== 'function') return;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();

      const envScene = new THREE.Scene();
      const envSkyGeo = new THREE.SphereGeometry(120, 32, 16);
      const envSkyMat = createStarrySkyMaterial({
        swirlSpeed: config?.sky?.swirlSpeed ?? 1.2,
        topColor: config?.sky?.topColor ?? '#081542',
        bottomColor: config?.sky?.bottomColor ?? '#1f3e78',
        horizonColor: config?.sky?.horizonColor ?? '#285249'
      });
      const envSkyMesh = new THREE.Mesh(envSkyGeo, envSkyMat);
      envScene.add(envSkyMesh);

      // Luminous moon & warm village horizon bounce proxies for PBR reflections
      const proxyGeo = new THREE.SphereGeometry(10, 12, 10);
      const moonProxyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.3, 0.95) });
      const moonProxy = new THREE.Mesh(proxyGeo, moonProxyMat);
      moonProxy.position.set(60, 65, -86);
      envScene.add(moonProxy);

      const villageProxyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.34, 0.10) });
      const villageProxy = new THREE.Mesh(proxyGeo, villageProxyMat);
      villageProxy.position.set(0, 6, -65);
      envScene.add(villageProxy);

      this.envRenderTarget = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = 0.95;

      envSkyGeo.dispose();
      envSkyMat.dispose();
      proxyGeo.dispose();
      moonProxyMat.dispose();
      villageProxyMat.dispose();
      pmrem.dispose();
    } catch {
      // Safe fallback on headless mock renderers
    }
  }

  /** @internal */ buildSkyDome(config?: SpaceConfig): void {
    const skyGeo = new THREE.SphereGeometry(300, 64, 32);
    this.skyMaterial = createStarrySkyMaterial({
      swirlSpeed: config?.sky?.swirlSpeed ?? 1.2,
      topColor: config?.sky?.topColor ?? '#050a30',
      bottomColor: config?.sky?.bottomColor ?? '#1f305e',
      horizonColor: config?.sky?.horizonColor ?? '#1e3c38'
    });
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    skyMesh.name = 'SkyDome';
    this.scene.add(skyMesh);
  }

  /** @internal */ buildCrescentMoon(config?: SpaceConfig): void {
    const moonGeo = new THREE.PlaneGeometry(54, 54);
    this.moonMaterial = createCrescentMoonMaterial({
      glowIntensity: config?.sky?.moonGlow ?? 1.05,
      aureoleSpeed: 1.25
    });
    const moonMesh = new THREE.Mesh(moonGeo, this.moonMaterial);
    moonMesh.name = 'CrescentMoon';
    moonMesh.position.set(100, 102, -165);
    moonMesh.lookAt(0, 0, 0);
    this.scene.add(moonMesh);
  }

  /** @internal */ buildStars(config?: SpaceConfig): void {
    this.starMaterials = [];

    // 11 Calibrated Star Positions across the swirling night sky with clear size/intensity hierarchy
    const starConfigs = [
      { pos: new THREE.Vector3(-45, 90, -165), size: 30, pulseSpeed: 1.7, intensity: 1.45 }, // Morning Star (Venus)
      { pos: new THREE.Vector3(24, 102, -170), size: 24, pulseSpeed: 1.4, intensity: 1.22 },
      { pos: new THREE.Vector3(0, 84, -155), size: 23, pulseSpeed: 1.9, intensity: 1.25 },
      { pos: new THREE.Vector3(70, 104, -148), size: 17, pulseSpeed: 1.3, intensity: 1.02 },
      { pos: new THREE.Vector3(52, 78, -165), size: 22, pulseSpeed: 1.6, intensity: 1.18 },
      { pos: new THREE.Vector3(-76, 76, -155), size: 16, pulseSpeed: 1.5, intensity: 0.96 },
      { pos: new THREE.Vector3(-15, 98, -180), size: 19, pulseSpeed: 1.6, intensity: 1.10 },
      { pos: new THREE.Vector3(-35, 60, -175), size: 15, pulseSpeed: 1.2, intensity: 0.92 },
      { pos: new THREE.Vector3(16, 120, -142), size: 20, pulseSpeed: 1.8, intensity: 1.14 },
      { pos: new THREE.Vector3(92, 86, -150), size: 18, pulseSpeed: 1.4, intensity: 1.00 },
      { pos: new THREE.Vector3(-90, 56, -145), size: 16, pulseSpeed: 1.5, intensity: 0.94 }
    ];

    const starDensityScale = (config?.sky?.starDensity ?? 500) / 500;

    starConfigs.forEach((cfg, index) => {
      const geo = new THREE.PlaneGeometry(cfg.size, cfg.size);
      const mat = createStarHaloMaterial({
        intensity: cfg.intensity * starDensityScale,
        pulseSpeed: cfg.pulseSpeed,
        coreSigma: 0.095,
        haloSigma: 0.42,
        waveFreq: 15.0 + index * 0.5,
        phaseOffset: index * 1.37
      });
      this.starMaterials.push(mat);

      const starMesh = new THREE.Mesh(geo, mat);
      starMesh.name = `StarHalo_${index + 1}`;
      starMesh.position.copy(cfg.pos);
      starMesh.lookAt(0, 0, 0);
      this.scene.add(starMesh);
    });
  }

  /** @internal */ buildTerrain(renderer?: THREE.WebGLRenderer): void { return buildTerrainImpl.call(this, renderer); }

  /** @internal */ buildNightGrass(config?: SpaceConfig): void { return buildNightGrassImpl.call(this, config); }

  /** @internal */ buildCypressTree(config?: SpaceConfig, renderer?: THREE.WebGLRenderer): void { return buildCypressTreeImpl.call(this, config, renderer); }

  /** @internal */ buildDriftingCypressLeaves(config?: SpaceConfig): void { return buildDriftingCypressLeavesImpl.call(this, config); }

  /** @internal */ buildSwirlFireflies(): void { return buildSwirlFirefliesImpl.call(this); }

  /** @internal */ buildAlpillesRidges(): void { return buildAlpillesRidgesImpl.call(this); }

  /** @internal */ buildValleyMist(): void { return buildValleyMistImpl.call(this); }

  /** @internal */ buildShootingStar(): void {
    const streakGeo = new THREE.PlaneGeometry(14, 0.55);
    this.shootingStarMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 0.0 }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float head = smoothstep(0.0, 0.92, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
          float crossDist = abs(vUv.y - 0.5) * 2.0;
          float core = exp(-crossDist * crossDist * 9.0);
          float alpha = head * core * uOpacity;
          if (alpha < 0.004) discard;
          vec3 col = mix(vec3(0.35, 0.78, 1.0), vec3(1.25, 1.10, 0.65), smoothstep(0.5, 0.95, vUv.x));
          gl_FragColor = vec4(col * alpha * 1.4, alpha);
        }
      `
    });

    this.shootingStarMesh = new THREE.Mesh(streakGeo, this.shootingStarMaterial);
    this.shootingStarMesh.name = 'ShootingStar';
    this.shootingStarMesh.visible = false;
    this.shootingStarMesh.position.set(-20, 105, -165);
    this.scene.add(this.shootingStarMesh);
  }

  public update(deltaTime: number, elapsedTime: number): void {
    if (!this.isInitialized) return;
    this.lastDeltaTime = deltaTime;
    this.lastElapsedTime = elapsedTime;

    // 1. Advance Sky Swirl Shader & Impasto Ground Shader
    if (this.skyMaterial) {
      this.skyMaterial.uniforms.uTime.value = elapsedTime;
    }
    if (this.groundMaterial) {
      this.groundMaterial.uniforms.uTime.value = elapsedTime;
    }
    if (this.nightGrassMaterial) {
      this.nightGrassMaterial.uniforms.uTime.value = elapsedTime;
    }

    // 2. Advance Crescent Moon Aureole
    if (this.moonMaterial) {
      this.moonMaterial.uniforms.uTime.value = elapsedTime;
    }

    // 3. Advance Cypress Flame Wind Sway & Drifting Cypress Leaves
    if (this.cypressMaterial) {
      this.cypressMaterial.uniforms.uTime.value = elapsedTime;
    }
    this.cypressWindTime.value = elapsedTime;
    if (this.leafDriftMaterial) {
      this.leafDriftMaterial.uniforms.uTime.value = elapsedTime;
    }

    // 4. Advance Alpilles Ridges, Valley Mist, Swirl Fireflies & Rare Shooting Star
    for (const rMat of this.ridgeMaterials) {
      rMat.uniforms.uTime.value = elapsedTime;
    }
    if (this.valleyMistMaterial) {
      this.valleyMistMaterial.uniforms.uTime.value = elapsedTime;
    }
    if (this.fireflyMaterial) {
      this.fireflyMaterial.uniforms.uTime.value = elapsedTime;
    }
    if (this.shootingStarMesh && this.shootingStarMaterial) {
      const cycle = elapsedTime % 28.0;
      if (cycle >= 4.0 && cycle < 5.5) {
        const p = (cycle - 4.0) / 1.5;
        this.shootingStarMesh.visible = true;
        this.shootingStarMesh.position.set(
          THREE.MathUtils.lerp(-58, 42, p),
          THREE.MathUtils.lerp(116, 74, p),
          -164
        );
        this.shootingStarMesh.lookAt(0, 0, 0);
        this.shootingStarMesh.rotateZ(-0.42);
        this.shootingStarMaterial.uniforms.uOpacity.value = Math.sin(p * Math.PI);
      } else {
        this.shootingStarMesh.visible = false;
        this.shootingStarMaterial.uniforms.uOpacity.value = 0.0;
      }
    }

    // 5. Advance Star Halos Pulsation
    for (const mat of this.starMaterials) {
      mat.uniforms.uTime.value = elapsedTime;
    }

    // 6. Advance Detailed Saint-Rémy Village, Church, Stream, Train, Carriage & Chimney Smoke
    if (this.townHandle) {
      const weatherWindBoost = this.atmosphereState.weather === 'rain' ? 1.55 : 1.0;
      const windSpeed = (this.currentConfig?.wind?.speed ?? 1.5) * weatherWindBoost;
      const wd = this.currentConfig?.wind?.direction ?? [0.85, 0.1, 0.45];
      this.townHandle.update(deltaTime, elapsedTime, windSpeed, [wd[0], wd[2] ?? wd[1] ?? 0.45]);
    }

    // 7. Keep Weather Volume centered on active camera so rain/mist/fireflies cover 100% of the map at any elevation
    if (this.weatherParticles) {
      if (this.boundCamera) {
        const cx = this.boundCamera.position.x;
        const cz = this.boundCamera.position.z;
        const groundY = getStarryNightHeight(cx, cz);
        const cy = Math.max(this.boundCamera.position.y, groundY + 4.5);
        this.weatherFocusCenter.set(cx, cy, cz);
      }
      this.weatherParticles.update(deltaTime, elapsedTime, this.weatherFocusCenter);
    }

    this.worldRuntime.update(this.boundCamera, elapsedTime);
  }

  public render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    if (!this.isInitialized) return;
    if (this.pipeline) {
      this.pipeline.renderFrame(renderer, camera, this.lastDeltaTime, this.lastElapsedTime);
    } else {
      renderer.render(this.scene, camera);
    }
  }

  public setAudioEnergy(bass: number, mid: number, treble: number): void {
    if (!this.isInitialized) return;
    const safeBass = Number.isFinite(bass) ? Math.max(0, Math.min(2, bass)) : 0;
    const safeMid = Number.isFinite(mid) ? Math.max(0, Math.min(2, mid)) : 0;
    const safeTreble = Number.isFinite(treble) ? Math.max(0, Math.min(2, treble)) : 0;

    if (this.skyMaterial?.uniforms?.uBassEnergy) {
      this.skyMaterial.uniforms.uBassEnergy.value = safeBass;
    }
    if (this.moonMaterial?.uniforms?.uBassEnergy) {
      this.moonMaterial.uniforms.uBassEnergy.value = safeBass;
    }
    for (const mat of this.starMaterials) {
      if (mat.uniforms?.uPulseIntensity) {
        mat.uniforms.uPulseIntensity.value = (1.0 + safeBass * 0.35 + safeTreble * 0.18) * this.starBasePulseMul;
      }
      if (mat.uniforms?.uTrebleEnergy) {
        mat.uniforms.uTrebleEnergy.value = safeTreble;
      }
    }
    this.lastAudioMidTreble = safeMid * 0.5 + safeTreble * 0.5;
    if (this.fireflyMaterial?.uniforms?.uAudioEnergy) {
      this.fireflyMaterial.uniforms.uAudioEnergy.value = Math.min(
        2.0,
        this.lastAudioMidTreble + this.weatherFireflyBoost
      );
    }
    if (this.townHandle?.setAudioEnergy) {
      this.townHandle.setAudioEnergy(safeBass, safeMid, safeTreble);
    }
  }

  /**
   * Synchronized atmosphere & weather hook for SpaceEngine (`{ timeOfDay, weather }`).
   * Keeps custom shaders (sky dome, moon, stars, cypress, grass, ground fog), lights,
   * and camera-tracking 3D weather particles (rain, mist, fireflies) completely cohesive.
   */
  public setAtmosphereState(state: Partial<{ timeOfDay: number; weather: WeatherMode }>): void { return setAtmosphereStateImpl.call(this, state); }

  public updateConfig(newConfig: Partial<SpaceConfig>, isInitialHydration = false): void {
    if (!this.isInitialized || !newConfig || typeof newConfig !== 'object') return;
    if (isInitialHydration && this.hasUserMutation) return;
    if (!isInitialHydration) {
      this.hasUserMutation = true;
    }

    if (newConfig.fog && this.scene.fog instanceof THREE.FogExp2) {
      if (newConfig.fog.color && typeof newConfig.fog.color === 'string') {
        this.scene.fog.color.set(newConfig.fog.color);
        if (this.currentConfig?.fog) this.currentConfig.fog.color = newConfig.fog.color;
      }
      if (typeof newConfig.fog.density === 'number' && Number.isFinite(newConfig.fog.density) && newConfig.fog.density >= 0) {
        this.scene.fog.density = newConfig.fog.density;
        if (this.currentConfig?.fog) this.currentConfig.fog.density = newConfig.fog.density;
      }
    }

    if (newConfig.sky && this.skyMaterial) {
      if (typeof newConfig.sky.swirlSpeed === 'number' && Number.isFinite(newConfig.sky.swirlSpeed) && newConfig.sky.swirlSpeed >= 0) {
        this.skyMaterial.uniforms.uSwirlSpeed.value = newConfig.sky.swirlSpeed;
        if (this.currentConfig?.sky) this.currentConfig.sky.swirlSpeed = newConfig.sky.swirlSpeed;
      }
      if (typeof newConfig.sky.starDensity === 'number' && Number.isFinite(newConfig.sky.starDensity) && newConfig.sky.starDensity >= 0) {
        if (this.currentConfig?.sky) this.currentConfig.sky.starDensity = newConfig.sky.starDensity;
      }
      if (newConfig.sky.topColor && typeof newConfig.sky.topColor === 'string') {
        this.skyMaterial.uniforms.uTopColor.value.set(newConfig.sky.topColor);
        if (this.currentConfig?.sky) this.currentConfig.sky.topColor = newConfig.sky.topColor;
      }
      if (newConfig.sky.bottomColor && typeof newConfig.sky.bottomColor === 'string') {
        this.skyMaterial.uniforms.uBottomColor.value.set(newConfig.sky.bottomColor);
        if (this.currentConfig?.sky) this.currentConfig.sky.bottomColor = newConfig.sky.bottomColor;
      }
      if (newConfig.sky.horizonColor && typeof newConfig.sky.horizonColor === 'string') {
        this.skyMaterial.uniforms.uHorizonColor.value.set(newConfig.sky.horizonColor);
        if (this.currentConfig?.sky) this.currentConfig.sky.horizonColor = newConfig.sky.horizonColor;
      }
    }

    if (newConfig.sky && this.moonMaterial && typeof newConfig.sky.moonGlow === 'number' && Number.isFinite(newConfig.sky.moonGlow)) {
      this.moonMaterial.uniforms.uGlowIntensity.value = newConfig.sky.moonGlow;
      if (this.currentConfig?.sky) this.currentConfig.sky.moonGlow = newConfig.sky.moonGlow;
    }

    if (newConfig.wind) {
      if (this.cypressMaterial) {
        if (typeof newConfig.wind.swayIntensity === 'number' && Number.isFinite(newConfig.wind.swayIntensity)) {
          this.cypressMaterial.uniforms.uWindStrength.value = newConfig.wind.swayIntensity;
          this.cypressWindStrength.value = newConfig.wind.swayIntensity;
          if (this.currentConfig?.wind) this.currentConfig.wind.swayIntensity = newConfig.wind.swayIntensity;
        }
        if (typeof newConfig.wind.speed === 'number' && Number.isFinite(newConfig.wind.speed)) {
          if (this.currentConfig?.wind) this.currentConfig.wind.speed = newConfig.wind.speed;
        }
        if (typeof newConfig.wind.gustiness === 'number' && Number.isFinite(newConfig.wind.gustiness)) {
          if (this.currentConfig?.wind) this.currentConfig.wind.gustiness = newConfig.wind.gustiness;
        }
        if (newConfig.wind.direction && Array.isArray(newConfig.wind.direction)) {
          this.cypressMaterial.uniforms.uWindDirection.value.set(
            newConfig.wind.direction[0],
            newConfig.wind.direction[1]
          );
          if (this.currentConfig?.wind) this.currentConfig.wind.direction = newConfig.wind.direction as [number, number, number];
        }
      }
      if (this.nightGrassMaterial) {
        if (typeof newConfig.wind.swayIntensity === 'number' && Number.isFinite(newConfig.wind.swayIntensity)) {
          this.nightGrassMaterial.uniforms.uWindStrength.value = newConfig.wind.swayIntensity * 0.9;
        }
        if (typeof newConfig.wind.speed === 'number' && Number.isFinite(newConfig.wind.speed)) {
          this.nightGrassMaterial.uniforms.uWindSpeed.value = newConfig.wind.speed;
        }
      }
      if (this.leafDriftMaterial) {
        if (typeof newConfig.wind.speed === 'number' && Number.isFinite(newConfig.wind.speed)) {
          this.leafDriftMaterial.uniforms.uWindSpeed.value = newConfig.wind.speed;
        }
        if (newConfig.wind.direction && Array.isArray(newConfig.wind.direction)) {
          const wx = newConfig.wind.direction[0] ?? 0.8;
          const wz = newConfig.wind.direction[2] ?? newConfig.wind.direction[1] ?? 0.5;
          const wLen = Math.hypot(wx, wz) || 1.0;
          this.leafDriftMaterial.uniforms.uWindDirection.value.set(wx / wLen, wz / wLen);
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
    return getStarryNightHeight(x, z);
  }

  public getSpawnPoint(): ISpawnPoint {
    const x = this.currentConfig?.camera?.spawnPosition?.[0] ?? 0;
    const z = this.currentConfig?.camera?.spawnPosition?.[2] ?? 12;
    const groundY = this.getGroundHeight(x, z);
    const heightOffset = this.currentConfig?.camera?.heightOffset ?? 1.7;

    const lookAtX = this.currentConfig?.camera?.lookAt?.[0] ?? 0;
    const lookAtY = this.currentConfig?.camera?.lookAt?.[1] ?? 12.5;
    const lookAtZ = this.currentConfig?.camera?.lookAt?.[2] ?? -26;

    return {
      position: new THREE.Vector3(x, groundY + heightOffset, z),
      lookAt: new THREE.Vector3(lookAtX, lookAtY, lookAtZ)
    };
  }

  public getWanderBounds(): IWanderBounds {
    const radius = this.currentConfig?.camera?.wanderRadius ?? 70;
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
        name: 'Village Overlook',
        position: new THREE.Vector3(10.0, this.getGroundHeight(10.0, -15.0) + 2.5, -15.0),
        lookAt: new THREE.Vector3(2.0, this.getGroundHeight(2.0, -45.0) + 4.5, -45.0),
        dwellTime: 8.0
      },
      {
        name: 'Cypress Foot',
        position: new THREE.Vector3(-15.0, this.getGroundHeight(-15.0, -10.5) + 2.0, -10.5),
        lookAt: new THREE.Vector3(-19.0, this.getGroundHeight(-19.0, -14.5) + 8.0, -14.5),
        dwellTime: 10.0
      },
      {
        name: 'Moon Gazer',
        position: new THREE.Vector3(4.0, this.getGroundHeight(4.0, 5.0) + 3.0, 5.0),
        lookAt: new THREE.Vector3(45.0, 48.0, -90.0),
        dwellTime: 12.0
      },
      {
        name: 'Starry Ridge',
        position: new THREE.Vector3(0.0, this.getGroundHeight(0.0, 15.0) + 2.0, 15.0),
        lookAt: new THREE.Vector3(0.0, 10.0, -50.0),
        dwellTime: 8.0
      },
      {
        name: 'Moulin Hilltop',
        position: new THREE.Vector3(24.0, this.getGroundHeight(24.0, -4.0) + 2.8, -4.0),
        lookAt: new THREE.Vector3(32.5, this.getGroundHeight(32.5, -10.5) + 5.5, -10.5),
        dwellTime: 8.0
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

    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    this.scene.environment = null;

    if (this.moonDirectionalLight?.shadow?.map) {
      this.moonDirectionalLight.shadow.map.dispose();
    }

    if (this.townHandle) {
      this.townHandle.pbrSets.forEach((set) => disposePbrTextureSet(set));
      this.townHandle.extraTextures.forEach((tex) => tex.dispose());
      this.townHandle.extraMaterials.forEach((mat) => mat.dispose());
      this.townHandle = null;
    }

    if (this.sharedCobblePbr) {
      disposePbrTextureSet(this.sharedCobblePbr);
      this.sharedCobblePbr = null;
    }

    if (this.cypressDepthMaterial) {
      this.cypressDepthMaterial.dispose();
      this.cypressDepthMaterial = null;
    }
    if (this.cypressLeafTex) {
      this.cypressLeafTex.dispose();
      this.cypressLeafTex = null;
    }

    this.weatherParticles?.dispose();
    this.weatherParticles = null;

    this.worldRuntime.dispose();

    ThreeResourceDisposer.disposeHierarchy(this.scene);
    this.scene.clear();

    this.boundCamera = null;

    this.skyMaterial = null;
    this.groundMaterial = null;
    this.nightGrassMaterial = null;
    this.moonMaterial = null;
    this.cypressMaterial = null;
    this.cypressFoliageMaterial = null;
    this.ridgeMaterials = [];
    this.starMaterials = [];
    this.fireflyMaterial = null;
    this.leafDriftMaterial = null;
    this.valleyMistMaterial = null;
    this.shootingStarMesh = null;
    this.shootingStarMaterial = null;
    this.ambientLight = null;
    this.hemiLight = null;
    this.directionalLight = null;
    this.moonDirectionalLight = null;
    this.rimDirectionalLight = null;

    this.isInitialized = false;
  }
}
