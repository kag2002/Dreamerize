import * as THREE from 'three';
import type { InterpolatedSkyState } from './infinitySeaPresets';

const SKY_RADIUS = 560;
const RIBBON_SEGMENTS = 44;
const SPARKLE_POOL = 340;
const AMBIENT_GLINT_COUNT = 84;
const METEOR_COUNT = 4;

interface CometTrackConfig {
  startAz: number;
  startElev: number;
  endAz: number;
  endElev: number;
  arcLift: number;
  width: number;
  period: number;
  phaseOffset: number;
  headSize: number;
  tailSpan: number;
  spawnRate: number;
  brightness: number;
}

const COMET_CONFIGS: CometTrackConfig[] = [
  // Hero Comet #0 — Grand Makoto Shinkai / Kimi no Na wa sweeping cyan-to-rose arc
  {
    startAz: 0.72,
    startElev: 0.34,
    endAz: -0.68,
    endElev: 0.068,
    arcLift: 0.088,
    width: 58.0,
    period: 19.0,
    phaseOffset: 0.28,
    headSize: 44.0,
    tailSpan: 0.44,
    spawnRate: 34,
    brightness: 1.0,
  },
  // Companion Split-Core Twin Shard — parallels hero comet slightly lower & trailing
  {
    startAz: 0.67,
    startElev: 0.295,
    endAz: -0.62,
    endElev: 0.045,
    arcLift: 0.072,
    width: 28.0,
    period: 19.0,
    phaseOffset: 0.23,
    headSize: 22.0,
    tailSpan: 0.34,
    spawnRate: 14,
    brightness: 0.76,
  },
  // Counter-Arc Comet — graceful diagonal sweep from upper-left to lower-right
  {
    startAz: -0.78,
    startElev: 0.36,
    endAz: 0.54,
    endElev: 0.095,
    arcLift: 0.064,
    width: 44.0,
    period: 25.0,
    phaseOffset: 0.64,
    headSize: 34.0,
    tailSpan: 0.40,
    spawnRate: 22,
    brightness: 0.88,
  },
];

interface MeteorTrackConfig {
  startAz: number;
  startElev: number;
  endAz: number;
  endElev: number;
  period: number;
  phaseOffset: number;
  activeFrac: number;
  width: number;
}

const METEOR_CONFIGS: MeteorTrackConfig[] = [
  { startAz: -0.58, startElev: 0.42, endAz: -0.18, endElev: 0.24, period: 7.4, phaseOffset: 0.12, activeFrac: 0.24, width: 2.2 },
  { startAz: 0.48, startElev: 0.46, endAz: 0.08, endElev: 0.28, period: 9.2, phaseOffset: 0.48, activeFrac: 0.22, width: 2.0 },
  { startAz: -0.12, startElev: 0.48, endAz: -0.52, endElev: 0.30, period: 11.0, phaseOffset: 0.76, activeFrac: 0.20, width: 1.9 },
  { startAz: 0.86, startElev: 0.38, endAz: 0.42, endElev: 0.20, period: 8.6, phaseOffset: 0.33, activeFrac: 0.22, width: 2.1 },
];

function evalSkyArc(
  startAz: number,
  startElev: number,
  endAz: number,
  endElev: number,
  arcLift: number,
  u: number,
  radius: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const az = THREE.MathUtils.lerp(startAz, endAz, u);
  const elev = THREE.MathUtils.lerp(startElev, endElev, u) + Math.sin(u * Math.PI) * arcLift;
  const cosE = Math.cos(elev);
  out.set(Math.sin(az) * cosE * radius, Math.sin(elev) * radius, -Math.cos(az) * cosE * radius);
  return out;
}

function createCometRibbonMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uVisibility: { value: 1.0 },
      uCoreColor: { value: new THREE.Color('#FFFDF8') },
      uAuraColor: { value: new THREE.Color('#7CE0FF') },
      uAccentColor: { value: new THREE.Color('#F692C8') },
      uBrightness: { value: 1.0 },
      uApplyOutput: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uVisibility;
      uniform vec3 uCoreColor;
      uniform vec3 uAuraColor;
      uniform vec3 uAccentColor;
      uniform float uBrightness;
      uniform float uApplyOutput;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.3);
        return fract(p.x * p.y);
      }

      void main() {
        // vUv.x: 0 = tail tip, 1 = comet head
        // vUv.y: 0..1 across ribbon width (0.5 = center spine)
        float along = clamp(vUv.x, 0.0, 1.0);
        float y = vUv.y * 2.0 - 1.0; // -1..1
        float absY = abs(y);

        // Taper width softly toward the bright head and fan smoothly into the tail
        float headPinch = mix(1.0, 0.24, pow(along, 2.4));
        float d = absY / max(headPinch, 0.12);

        // 1. Blazing white-hot plasma spine
        float coreMask = exp(-d * d * 42.0) * smoothstep(0.06, 0.94, along);

        // 2. Electric cyan inner plasma sheath
        float innerSheath = exp(-d * d * 9.5) * smoothstep(0.02, 0.85, along);

        // 3. Silky asymmetric Makoto Shinkai rose-magenta / violet outer aurora plume
        float yShift = (y + 0.14 * (1.0 - along)) / max(mix(1.0, 0.42, along), 0.25);
        float wispWave = 0.78 + 0.22 * sin(along * 26.0 - uTime * 3.8 + y * 5.0);
        float outerPlume = exp(-yShift * yShift * 2.6) * smoothstep(0.0, 0.55, along) * wispWave;

        // 4. Embedded sparkling stardust glints inside the plasma trail
        vec2 gUv = vec2(along * 46.0 - uTime * 0.65, y * 7.5);
        vec2 gCell = floor(gUv);
        vec2 gLoc = fract(gUv) - 0.5;
        float gRnd = hash21(gCell);
        float gTw = 0.55 + 0.45 * sin(uTime * (4.0 + gRnd * 5.0) + gRnd * 38.0);
        float glint = step(0.86, gRnd) * smoothstep(0.26, 0.02, length(gLoc)) * gTw
                    * exp(-d * d * 3.2) * smoothstep(0.06, 0.75, along);

        // Soft fade at both head tip and tail end
        float endFade = smoothstep(0.0, 0.22, along) * (1.0 - smoothstep(0.955, 1.0, along));

        vec3 col = uAccentColor * outerPlume * 0.58
                 + uAuraColor * innerSheath * 1.15
                 + uCoreColor * (coreMask * 2.15 + glint * 1.35);

        float alpha = clamp((outerPlume * 0.42 + innerSheath * 0.78 + coreMask * 1.1 + glint * 0.75) * endFade, 0.0, 1.0);
        alpha *= uVisibility * uBrightness;

        if (alpha < 0.003) discard;
        gl_FragColor = vec4(col * alpha, alpha);
        if (uApplyOutput > 0.5) {
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function createHeadFlareMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uVisibility: { value: 1.0 },
      uCoreColor: { value: new THREE.Color('#FFFDF8') },
      uAuraColor: { value: new THREE.Color('#80E2FF') },
      uAccentColor: { value: new THREE.Color('#F696CA') },
      uSize: { value: 44.0 },
      uPixelRatio: { value: 1.0 },
      uApplyOutput: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uSize;
      uniform float uPixelRatio;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(uSize * uPixelRatio * (560.0 / max(-mvPos.z, 60.0)), 6.0, 150.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uVisibility;
      uniform vec3 uCoreColor;
      uniform vec3 uAuraColor;
      uniform vec3 uAccentColor;
      uniform float uApplyOutput;
      void main() {
        vec2 p = (gl_PointCoord - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        // Soft pulsing star-cross diffraction spikes + velvety aura halo
        float pulse = 0.90 + 0.10 * sin(uTime * 5.2);
        float core = exp(-r * r * 26.0) * 1.85;
        float innerHalo = exp(-r * r * 5.2) * 0.72;
        float outerHalo = exp(-r * r * 2.1) * 0.28;

        // 4-point primary star-cross + subtle 45-degree secondary rays
        float sx = exp(-abs(p.y) * 22.0) * exp(-abs(p.x) * 2.8);
        float sy = exp(-abs(p.x) * 22.0) * exp(-abs(p.y) * 2.8);
        vec2 d45 = vec2(p.x + p.y, p.x - p.y) * 0.7071;
        float dSpikes = (exp(-abs(d45.y) * 28.0) * exp(-abs(d45.x) * 5.0)
                      +  exp(-abs(d45.x) * 28.0) * exp(-abs(d45.y) * 5.0)) * 0.42;
        float crossRays = (sx + sy + dSpikes) * pulse;

        vec3 col = uCoreColor * (core + crossRays * 1.35)
                 + uAuraColor * (innerHalo + crossRays * 0.45)
                 + uAccentColor * outerHalo;

        float alpha = clamp((core + innerHalo + outerHalo + crossRays) * uVisibility, 0.0, 1.0);
        if (alpha < 0.004) discard;

        gl_FragColor = vec4(col * uVisibility, alpha);
        if (uApplyOutput > 0.5) {
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

function createSparkleFieldMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uVisibility: { value: 1.0 },
      uCoreColor: { value: new THREE.Color('#FFFDF8') },
      uAuraColor: { value: new THREE.Color('#80E2FF') },
      uAccentColor: { value: new THREE.Color('#F595C8') },
      uPixelRatio: { value: 1.0 },
      uApplyOutput: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      attribute float aKind;
      attribute float aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vKind;
      varying float vSeed;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float tw = 0.62 + 0.38 * sin(uTime * (2.8 + aSeed * 4.2) + aSeed * 41.0);
        vAlpha = aAlpha * tw;
        vKind = aKind;
        vSeed = aSeed;
        float distScale = 560.0 / max(-mvPos.z, 80.0);
        gl_PointSize = clamp(aSize * uPixelRatio * distScale, 1.5, 42.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCoreColor;
      uniform vec3 uAuraColor;
      uniform vec3 uAccentColor;
      uniform float uVisibility;
      uniform float uApplyOutput;
      varying float vAlpha;
      varying float vKind;
      varying float vSeed;

      void main() {
        if (vAlpha <= 0.004) discard;
        vec2 p = (gl_PointCoord - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        vec3 tint = mix(uAuraColor, uAccentColor, fract(vSeed * 7.31));
        vec3 col = vec3(0.0);
        float mask = 0.0;

        if (vKind < 0.35) {
          // Kind 0 (24%): Velvety diffused Gaussian aura mist cloud (ZERO hard bubble rims!)
          float mist = exp(-r * r * 3.4);
          float softCenter = exp(-r * r * 11.0);
          col = mix(tint, uCoreColor, 0.32) * mist * 0.42 + uCoreColor * softCenter * 0.35;
          mask = mist * 0.52;
        } else if (vKind < 0.72) {
          // Kind 1 (40%): Crisp 4-point twinkling diamond star-cross sparkle
          float core = exp(-r * r * 24.0);
          float sx = exp(-abs(p.y) * 18.0) * exp(-abs(p.x) * 2.9);
          float sy = exp(-abs(p.x) * 18.0) * exp(-abs(p.y) * 2.9);
          float glow = exp(-r * r * 4.5) * 0.42;
          float star = core * 1.45 + (sx + sy) * 0.95 + glow;
          col = uCoreColor * (core * 1.5 + (sx + sy) * 0.85) + tint * (glow + (sx + sy) * 0.35);
          mask = clamp(star, 0.0, 1.0);
        } else {
          // Kind 2 (36%): Fine diamond stardust pinpoint
          float pin = exp(-r * r * 16.0);
          float halo = exp(-r * r * 4.8) * 0.32;
          col = mix(uCoreColor, tint, 0.35) * (pin * 1.35 + halo);
          mask = clamp(pin + halo, 0.0, 1.0);
        }

        float a = clamp(mask * vAlpha * uVisibility, 0.0, 1.0);
        if (a < 0.004) discard;

        gl_FragColor = vec4(col * vAlpha * uVisibility, a);
        if (uApplyOutput > 0.5) {
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

function createMeteorMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uVisibility: { value: 1.0 },
      uCoreColor: { value: new THREE.Color('#FFFFFF') },
      uAuraColor: { value: new THREE.Color('#92E6FF') },
      uApplyOutput: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uVisibility;
      uniform vec3 uCoreColor;
      uniform vec3 uAuraColor;
      uniform float uApplyOutput;
      varying vec2 vUv;
      void main() {
        float along = clamp(vUv.x, 0.0, 1.0);
        float d = abs(vUv.y * 2.0 - 1.0);
        float core = exp(-d * d * 14.0) * pow(along, 1.65) * (1.0 - smoothstep(0.92, 1.0, along));
        float halo = exp(-d * d * 3.2) * pow(along, 1.15) * 0.55;
        float alpha = clamp((core + halo) * uVisibility, 0.0, 1.0);
        if (alpha < 0.004) discard;
        vec3 col = uCoreColor * core * 1.9 + uAuraColor * halo * 1.1;
        gl_FragColor = vec4(col * alpha, alpha);
        if (uApplyOutput > 0.5) {
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

interface CometRuntime {
  cfg: CometTrackConfig;
  geo: THREE.BufferGeometry;
  mat: THREE.ShaderMaterial;
  mesh: THREE.Mesh;
  headGeo: THREE.BufferGeometry;
  headMat: THREE.ShaderMaterial;
  headPoint: THREE.Points;
  spawnAccum: number;
}

interface MeteorRuntime {
  cfg: MeteorTrackConfig;
  geo: THREE.BufferGeometry;
  mat: THREE.ShaderMaterial;
  mesh: THREE.Mesh;
}

export class InfinitySeaCelestial {
  public readonly root = new THREE.Group();

  private readonly comets: CometRuntime[] = [];
  private readonly meteors: MeteorRuntime[] = [];

  // Dynamic lingering sparkle wake pool + static ambient star-cross glints
  private readonly sparkleGeo: THREE.BufferGeometry;
  private readonly sparkleMat: THREE.ShaderMaterial;
  private readonly sparklePoints: THREE.Points;
  private readonly totalSparkles = SPARKLE_POOL + AMBIENT_GLINT_COUNT;
  private readonly spPos: Float32Array;
  private readonly spVel: Float32Array;
  private readonly spSize: Float32Array;
  private readonly spAlpha: Float32Array;
  private readonly spKind: Float32Array;
  private readonly spSeed: Float32Array;
  private readonly spAge: Float32Array;
  private readonly spLife: Float32Array;
  private sparkleCursor = 0;

  // Scratch vectors (zero GC per frame)
  private readonly _p0 = new THREE.Vector3();
  private readonly _p1 = new THREE.Vector3();
  private readonly _tan = new THREE.Vector3();
  private readonly _side = new THREE.Vector3();
  private readonly _head = new THREE.Vector3();

  constructor() {
    this.root.name = 'InfinitySeaCelestial';

    // 1. Build 3 sweeping curved Makoto Shinkai comet ribbons + crisp head star-flares
    for (const cfg of COMET_CONFIGS) {
      const vertCount = (RIBBON_SEGMENTS + 1) * 2;
      const positions = new Float32Array(vertCount * 3);
      const uvs = new Float32Array(vertCount * 2);
      const indices: number[] = [];

      for (let i = 0; i <= RIBBON_SEGMENTS; i++) {
        const u = i / RIBBON_SEGMENTS;
        uvs[i * 4 + 0] = u;
        uvs[i * 4 + 1] = 0;
        uvs[i * 4 + 2] = u;
        uvs[i * 4 + 3] = 1;
        if (i < RIBBON_SEGMENTS) {
          const a = i * 2;
          indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);

      const mat = createCometRibbonMaterial();
      mat.uniforms.uBrightness.value = cfg.brightness;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      this.root.add(mesh);

      const headGeo = new THREE.BufferGeometry();
      headGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
      const headMat = createHeadFlareMaterial();
      headMat.uniforms.uSize.value = cfg.headSize;
      const headPoint = new THREE.Points(headGeo, headMat);
      headPoint.frustumCulled = false;
      headPoint.renderOrder = 3;
      this.root.add(headPoint);

      this.comets.push({ cfg, geo, mat, mesh, headGeo, headMat, headPoint, spawnAccum: 0 });
    }

    // 2. Build 4 fast diagonal shooting star streaks
    for (const cfg of METEOR_CONFIGS) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 1, 0, 1, 1]), 2));
      geo.setIndex([0, 1, 2, 1, 3, 2]);
      const mat = createMeteorMaterial();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      this.root.add(mesh);
      this.meteors.push({ cfg, geo, mat, mesh });
    }

    // 3. Build lingering sparkling stardust & velvety aura wake + ambient sky diamond glints
    this.spPos = new Float32Array(this.totalSparkles * 3);
    this.spVel = new Float32Array(SPARKLE_POOL * 3);
    this.spSize = new Float32Array(this.totalSparkles);
    this.spAlpha = new Float32Array(this.totalSparkles);
    this.spKind = new Float32Array(this.totalSparkles);
    this.spSeed = new Float32Array(this.totalSparkles);
    this.spAge = new Float32Array(SPARKLE_POOL);
    this.spLife = new Float32Array(SPARKLE_POOL);

    for (let i = 0; i < SPARKLE_POOL; i++) {
      this.spPos[i * 3 + 1] = -9999;
      this.spAlpha[i] = 0;
      this.spLife[i] = 0;
      this.spSeed[i] = Math.random();
    }

    // Seed delicate ambient 4-point star-cross glints high across the sky dome (NO bubble rings!)
    for (let i = 0; i < AMBIENT_GLINT_COUNT; i++) {
      const idx = SPARKLE_POOL + i;
      const az = (Math.random() - 0.5) * Math.PI * 1.9;
      const elev = 0.085 + Math.pow(Math.random(), 0.85) * 0.44;
      const cosE = Math.cos(elev);
      const r = SKY_RADIUS * 0.96;
      this.spPos[idx * 3 + 0] = Math.sin(az) * cosE * r;
      this.spPos[idx * 3 + 1] = Math.sin(elev) * r;
      this.spPos[idx * 3 + 2] = -Math.cos(az) * cosE * r;
      const isCross = Math.random() < 0.62;
      this.spKind[idx] = isCross ? 0.52 : 0.88;
      this.spSize[idx] = isCross ? 5.5 + Math.random() * 8.5 : 2.6 + Math.random() * 4.0;
      this.spAlpha[idx] = isCross ? 0.34 + Math.random() * 0.42 : 0.28 + Math.random() * 0.36;
      this.spSeed[idx] = Math.random();
    }

    this.sparkleGeo = new THREE.BufferGeometry();
    this.sparkleGeo.setAttribute('position', new THREE.BufferAttribute(this.spPos, 3));
    this.sparkleGeo.setAttribute('aSize', new THREE.BufferAttribute(this.spSize, 1));
    this.sparkleGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.spAlpha, 1));
    this.sparkleGeo.setAttribute('aKind', new THREE.BufferAttribute(this.spKind, 1));
    this.sparkleGeo.setAttribute('aSeed', new THREE.BufferAttribute(this.spSeed, 1));

    this.sparkleMat = createSparkleFieldMaterial();
    this.sparklePoints = new THREE.Points(this.sparkleGeo, this.sparkleMat);
    this.sparklePoints.frustumCulled = false;
    this.sparklePoints.renderOrder = 3;
    this.root.add(this.sparklePoints);

    this.prewarmSparkleWakes();
  }

  private spawnWakeSparkle(origin: THREE.Vector3, side: THREE.Vector3, spread: number, initialAgeFrac = 0): void {
    const idx = this.sparkleCursor;
    this.sparkleCursor = (this.sparkleCursor + 1) % SPARKLE_POOL;

    const lateral = (Math.random() - 0.5) * 2.0 * spread;
    const vertical = (Math.random() - 0.45) * spread * 0.72;
    this.spPos[idx * 3 + 0] = origin.x + side.x * lateral;
    this.spPos[idx * 3 + 1] = Math.max(12.0, origin.y + side.y * lateral + vertical);
    this.spPos[idx * 3 + 2] = origin.z + side.z * lateral;

    // Slow gentle stardust drift
    this.spVel[idx * 3 + 0] = side.x * (Math.random() - 0.5) * 5.2;
    this.spVel[idx * 3 + 1] = -1.6 + Math.random() * 4.0;
    this.spVel[idx * 3 + 2] = side.z * (Math.random() - 0.5) * 5.2;

    const roll = Math.random();
    if (roll < 0.24) {
      // 24% velvety diffused Gaussian aura mist cloud
      this.spKind[idx] = 0.12;
      this.spSize[idx] = 16.0 + Math.random() * 20.0;
    } else if (roll < 0.64) {
      // 40% crisp 4-point diamond star-cross sparkle
      this.spKind[idx] = 0.54;
      this.spSize[idx] = 7.5 + Math.random() * 12.5;
    } else {
      // 36% diamond stardust pinpoint
      this.spKind[idx] = 0.88;
      this.spSize[idx] = 3.0 + Math.random() * 5.5;
    }

    const life = 2.6 + Math.random() * 3.8;
    this.spLife[idx] = life;
    this.spAge[idx] = life * initialAgeFrac;
    this.spSeed[idx] = Math.random();
  }

  private prewarmSparkleWakes(): void {
    // Seed rich sparkling wakes along Comet #0 and Companion Twin Shard immediately at t = 0
    for (let cIdx = 0; cIdx < 2; cIdx++) {
      const cfg = COMET_CONFIGS[cIdx];
      const headT = cfg.phaseOffset;
      const tailStart = Math.max(0, headT - cfg.tailSpan * 1.15);
      const count = cIdx === 0 ? 78 : 34;
      for (let i = 0; i < count; i++) {
        const frac = i / Math.max(1, count - 1);
        const u = THREE.MathUtils.lerp(tailStart, headT, frac);
        evalSkyArc(cfg.startAz, cfg.startElev, cfg.endAz, cfg.endElev, cfg.arcLift, u, SKY_RADIUS, this._p0);
        evalSkyArc(cfg.startAz, cfg.startElev, cfg.endAz, cfg.endElev, cfg.arcLift, Math.min(1, u + 0.015), SKY_RADIUS, this._p1);
        this._tan.subVectors(this._p1, this._p0).normalize();
        this._side.crossVectors(this._tan, this._p0).normalize();
        this.spawnWakeSparkle(this._p0, this._side, cfg.width * (0.28 + (1 - frac) * 0.65), (1 - frac) * 0.72);
      }
    }
  }

  public setPixelRatio(dpr: number): void {
    this.sparkleMat.uniforms.uPixelRatio.value = dpr;
    for (const c of this.comets) {
      c.headMat.uniforms.uPixelRatio.value = dpr;
    }
  }

  public setApplyOutput(value: number): void {
    this.sparkleMat.uniforms.uApplyOutput.value = value;
    for (const c of this.comets) {
      c.mat.uniforms.uApplyOutput.value = value;
      c.headMat.uniforms.uApplyOutput.value = value;
    }
    for (const m of this.meteors) {
      m.mat.uniforms.uApplyOutput.value = value;
    }
  }

  public update(delta: number, elapsed: number, sky: InterpolatedSkyState): void {
    const vis = sky.cometVisibility;

    // 1. Update sweeping curved Makoto Shinkai comets
    for (const c of this.comets) {
      const cfg = c.cfg;
      const cycle = ((elapsed / cfg.period) + cfg.phaseOffset) % 1.0;
      // Visible pass spans cycle 0.0..0.76, then gentle fade-out & reset
      const passU = cycle / 0.78;
      const headT = Math.min(1.06, passU);
      const tailT = Math.max(-0.08, headT - cfg.tailSpan);

      const envelope =
        THREE.MathUtils.smoothstep(passU, 0.0, 0.09) *
        (1.0 - THREE.MathUtils.smoothstep(passU, 0.88, 1.04));

      c.mat.uniforms.uTime.value = elapsed;
      c.mat.uniforms.uVisibility.value = vis * envelope;
      c.mat.uniforms.uCoreColor.value.copy(sky.cometCore);
      c.mat.uniforms.uAuraColor.value.copy(sky.cometAura);
      c.mat.uniforms.uAccentColor.value.copy(sky.cometAccent);

      c.headMat.uniforms.uTime.value = elapsed;
      c.headMat.uniforms.uVisibility.value = vis * envelope * cfg.brightness;
      c.headMat.uniforms.uCoreColor.value.copy(sky.cometCore);
      c.headMat.uniforms.uAuraColor.value.copy(sky.cometAura);
      c.headMat.uniforms.uAccentColor.value.copy(sky.cometAccent);

      const visible = envelope > 0.005 && vis > 0.01;
      c.mesh.visible = visible;
      c.headPoint.visible = visible;

      if (!visible) continue;

      const posAttr = c.geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i <= RIBBON_SEGMENTS; i++) {
        const frac = i / RIBBON_SEGMENTS;
        const u = THREE.MathUtils.lerp(tailT, headT, frac);
        const uNext = u + 0.012;
        evalSkyArc(cfg.startAz, cfg.startElev, cfg.endAz, cfg.endElev, cfg.arcLift, u, SKY_RADIUS, this._p0);
        evalSkyArc(cfg.startAz, cfg.startElev, cfg.endAz, cfg.endElev, cfg.arcLift, uNext, SKY_RADIUS, this._p1);
        this._tan.subVectors(this._p1, this._p0).normalize();
        // Perpendicular to both tangent & radial view vector so ribbon always faces camera squarely
        this._side.crossVectors(this._tan, this._p0).normalize();

        const halfW = cfg.width * 0.5 * (0.35 + 0.65 * (1.0 - Math.pow(frac, 2.0)));
        posAttr.setXYZ(
          i * 2,
          this._p0.x - this._side.x * halfW,
          this._p0.y - this._side.y * halfW,
          this._p0.z - this._side.z * halfW,
        );
        posAttr.setXYZ(
          i * 2 + 1,
          this._p0.x + this._side.x * halfW,
          this._p0.y + this._side.y * halfW,
          this._p0.z + this._side.z * halfW,
        );
      }
      posAttr.needsUpdate = true;

      // Update head star-flare position
      evalSkyArc(cfg.startAz, cfg.startElev, cfg.endAz, cfg.endElev, cfg.arcLift, headT, SKY_RADIUS * 0.992, this._head);
      const headPos = c.headGeo.attributes.position as THREE.BufferAttribute;
      headPos.setXYZ(0, this._head.x, this._head.y, this._head.z);
      headPos.needsUpdate = true;

      // Emit lingering sparkling stardust & velvety aura halos along the moving wake
      c.spawnAccum += delta * cfg.spawnRate * envelope;
      while (c.spawnAccum >= 1.0) {
        c.spawnAccum -= 1.0;
        const backOffset = Math.random() * cfg.tailSpan * 0.58;
        const su = Math.max(0.0, headT - backOffset);
        evalSkyArc(cfg.startAz, cfg.startElev, cfg.endAz, cfg.endElev, cfg.arcLift, su, SKY_RADIUS * 0.99, this._p0);
        evalSkyArc(cfg.startAz, cfg.startElev, cfg.endAz, cfg.endElev, cfg.arcLift, su + 0.012, SKY_RADIUS * 0.99, this._p1);
        this._tan.subVectors(this._p1, this._p0).normalize();
        this._side.crossVectors(this._tan, this._p0).normalize();
        this.spawnWakeSparkle(this._p0, this._side, cfg.width * 0.42, 0);
      }
    }

    // 2. Update 4 fast diagonal shooting star streaks
    for (const m of this.meteors) {
      const cfg = m.cfg;
      const cycle = ((elapsed / cfg.period) + cfg.phaseOffset) % 1.0;
      const active = cycle < cfg.activeFrac;
      m.mesh.visible = active && vis > 0.01;
      if (!m.mesh.visible) continue;

      const u = cycle / cfg.activeFrac;
      const env = THREE.MathUtils.smoothstep(u, 0.0, 0.14) * (1.0 - THREE.MathUtils.smoothstep(u, 0.72, 1.0));
      const headU = u;
      const tailU = Math.max(0, u - 0.34);

      evalSkyArc(cfg.startAz, cfg.startElev, cfg.endAz, cfg.endElev, 0.018, tailU, SKY_RADIUS * 0.97, this._p0);
      evalSkyArc(cfg.startAz, cfg.startElev, cfg.endAz, cfg.endElev, 0.018, headU, SKY_RADIUS * 0.97, this._p1);
      this._tan.subVectors(this._p1, this._p0).normalize();
      this._side.crossVectors(this._tan, this._p1).normalize();

      const hw = cfg.width * 0.5;
      const pos = m.geo.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, this._p0.x - this._side.x * hw, this._p0.y - this._side.y * hw, this._p0.z - this._side.z * hw);
      pos.setXYZ(1, this._p0.x + this._side.x * hw, this._p0.y + this._side.y * hw, this._p0.z + this._side.z * hw);
      pos.setXYZ(2, this._p1.x - this._side.x * hw, this._p1.y - this._side.y * hw, this._p1.z - this._side.z * hw);
      pos.setXYZ(3, this._p1.x + this._side.x * hw, this._p1.y + this._side.y * hw, this._p1.z + this._side.z * hw);
      pos.needsUpdate = true;

      m.mat.uniforms.uVisibility.value = vis * env * 0.92;
      m.mat.uniforms.uCoreColor.value.copy(sky.cometCore);
      m.mat.uniforms.uAuraColor.value.copy(sky.cometAura);
    }

    // 3. Update lingering sparkle particles + ambient sky glints
    for (let i = 0; i < SPARKLE_POOL; i++) {
      const life = this.spLife[i];
      if (life <= 0) {
        this.spAlpha[i] = 0;
        continue;
      }
      this.spAge[i] += delta;
      const frac = this.spAge[i] / life;
      if (frac >= 1.0) {
        this.spLife[i] = 0;
        this.spAlpha[i] = 0;
        this.spPos[i * 3 + 1] = -9999;
      } else {
        this.spPos[i * 3 + 0] += this.spVel[i * 3 + 0] * delta;
        this.spPos[i * 3 + 1] += this.spVel[i * 3 + 1] * delta;
        this.spPos[i * 3 + 2] += this.spVel[i * 3 + 2] * delta;
        const fadeIn = THREE.MathUtils.smoothstep(frac, 0.0, 0.12);
        const fadeOut = 1.0 - THREE.MathUtils.smoothstep(frac, 0.35, 1.0);
        this.spAlpha[i] = fadeIn * fadeOut * 0.92;
      }
    }

    (this.sparkleGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.sparkleGeo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (this.sparkleGeo.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    (this.sparkleGeo.attributes.aKind as THREE.BufferAttribute).needsUpdate = true;
    (this.sparkleGeo.attributes.aSeed as THREE.BufferAttribute).needsUpdate = true;

    this.sparkleMat.uniforms.uTime.value = elapsed;
    this.sparkleMat.uniforms.uVisibility.value = vis;
    this.sparkleMat.uniforms.uCoreColor.value.copy(sky.cometCore);
    this.sparkleMat.uniforms.uAuraColor.value.copy(sky.cometAura);
    this.sparkleMat.uniforms.uAccentColor.value.copy(sky.cometAccent);
  }

  public dispose(): void {
    for (const c of this.comets) {
      c.geo.dispose();
      c.mat.dispose();
      c.headGeo.dispose();
      c.headMat.dispose();
    }
    for (const m of this.meteors) {
      m.geo.dispose();
      m.mat.dispose();
    }
    this.sparkleGeo.dispose();
    this.sparkleMat.dispose();
  }
}
