import * as THREE from 'three';
import { HighSpeedSplashVFX, type SplashPresetName } from './HighSpeedSplashVFX';

/**
 * Centralized Ufotable / Ukiyo-e / Sumi-e VFX artistic tuning table.
 * Adjust these parameters directly to fine-tune ink outline thickness,
 * domain warping, HDR bloom core punch, and secondary particle density.
 */
export const VFX_CONFIG = {
  inkColor: 0x0a0b10,
  inkWidth: 0.085,
  alphaCutout: 0.24,
  celEdgeSharpness: 0.022,
  flowSpeed: 4.4,
  domainWarpStrength: 0.92,
  vertexWaveAmp: 0.42,
  vertexWaveFreq: 14.0,
  tipJitterAmp: 0.18,
  hdrCoreBoost: 1.55,
  crossedRibbonEnabled: true,
  inertialParticlesCount: 180,
  particleScaleMax: 0.62,
} as const;

const BREATHING_RIBBON_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uOffset;
  uniform float uWaveAmp;
  uniform float uWaveFreq;
  uniform float uTipJitter;
  varying vec2 vUv;

  void main() {
    vUv = uv;

    // Non-linear anime timing pulse along the slash head (explosive ease-out surge)
    float rawCycle = fract(uTime * uSpeed + uOffset);
    float head = pow(rawCycle, 0.62);
    float distBehind = fract(head - uv.x);
    float headProximity = 1.0 - smoothstep(0.0, 0.14, distBehind);

    // Organic swirling wave displacement along ribbon normal + high-frequency tip tremor
    float edgeWeight = sin(uv.y * 3.14159265);
    float wave = sin(uv.x * uWaveFreq - uTime * 5.8 + uv.y * 4.5) * uWaveAmp * (0.45 + 0.55 * edgeWeight);
    float tipTremor = sin(uTime * 54.0 + uv.x * 48.0) * uTipJitter * headProximity;

    vec3 displacedPos = position + normal * (wave + tipTremor);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displacedPos, 1.0);
  }
`;

/**
 * Ufotable / Demon Slayer Ukiyo-e & Sumi-e Hashira Breathing Ribbon Shader.
 * Strict edge0 < edge1 smoothstep ordering for Apple Silicon Metal / GLSL ES compliance.
 *
 * Technical Craft:
 *   - 2-Stage Domain-Warped FBM Noise stretched along uv.x for Ukiyo-e wave fibers & Sumi-e strokes
 *   - Hard Cel-Shading (smoothstep width < 0.025) separating 4 crisp flat color tiers
 *   - Razor-sharp Sumi-e black ink outline (#0A0B10) at Alpha Cutout boundary (NormalBlending)
 *   - HDR Core (> 1.45) so UnrealBloomPass blooms ONLY the blazing inner core while ink stays dark
 *   - Non-linear anime timing & noise-driven Ink-Dissolve tail breakup
 */
const BREATHING_RIBBON_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uOffset;
  uniform float uTrailLen;
  uniform float uTurbulence;
  uniform float uFreq;
  uniform float uIntensity;
  uniform float uStyle;
  uniform float uCutout;
  uniform float uInkWidth;
  uniform float uCelSharp;
  uniform float uWarpStrength;
  uniform float uHdrCoreBoost;
  uniform vec3 uInkColor;
  uniform vec3 uColorOuter;
  uniform vec3 uColorMid;
  uniform vec3 uColorCore;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  // 3-octave FBM for rich Ukiyo-e woodblock & brushstroke fibers
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = rot * p * 2.08 + vec2(17.3, 9.2);
      a *= 0.5;
    }
    return v;
  }

  // Non-linear anime timing: sharp spear-tip head + crisp tail envelope
  float evalAnimeTrail(float distBehind, float len) {
    float headEdge = smoothstep(0.0, 0.022, distBehind);
    float tailEnv = 1.0 - smoothstep(0.015, len, distBehind);
    return headEdge * pow(tailEnv, 0.82);
  }

  void main() {
    // Non-linear surge: fast ease-out burst in first 25%, taut tension at peak, crisp ink-whip tail
    float rawCycle = fract(uTime * uSpeed + uOffset);
    float head = pow(rawCycle, 0.62);
    float dist0 = fract(head - vUv.x);
    float dist1 = fract(head - 0.105 - vUv.x);

    float m0 = evalAnimeTrail(dist0, uTrailLen);
    float m1 = evalAnimeTrail(dist1, uTrailLen * 0.68) * 0.58;
    float trailMask = max(m0, m1);
    if (trailMask < 0.01) discard;

    // 2-Stage Domain Warping stretched along uv.x (Ukiyo-e waves / Sumi-e brush hairs)
    vec2 baseCoord = vec2(vUv.x * uFreq * 0.42 - uTime * 4.4, vUv.y * 4.2);
    float warpA = fbm(baseCoord);
    float warpB = fbm(baseCoord * 1.45 + vec2(warpA * 2.1, -uTime * 1.6));
    float domainNoise = fbm(baseCoord * 1.85 + vec2(warpA, warpB) * uWarpStrength);

    // Taper width sharply at the leading tip & trailing tail
    float tipTaper = smoothstep(0.0, 0.06, dist0) * (1.0 - smoothstep(uTrailLen * 0.45, uTrailLen, dist0));
    float crossPos = abs(vUv.y - 0.5) * 2.0;
    float warpedCross = crossPos + (domainNoise - 0.5) * uTurbulence * 1.35 + (warpB - 0.5) * 0.24;

    // Style-specific Ukiyo-e / Sumi-e procedural accents
    float styleAccent = 0.0;
    vec3 accentColor = uColorCore;
    float flowU = vUv.x * uFreq - uTime * 4.4;

    if (uStyle < 0.5) {
      // 0: Flame / Sun — roaring sharp flame tongues + incandescent sparks
      warpedCross -= sin(flowU * 2.1 + warpA * 5.0) * 0.16;
      styleAccent = step(0.74, warpB) * step(0.35, 1.0 - crossPos);
      accentColor = vec3(1.0, 0.94, 0.62);
    } else if (uStyle < 1.5) {
      // 1: Water — Hokusai Ukiyo-e curling foam claws & spray droplets
      warpedCross += sin(flowU * 1.85 + sin(vUv.y * 10.0) * 1.4) * 0.18;
      styleAccent = step(0.68, domainNoise + sin(flowU * 2.6) * 0.16);
      accentColor = vec3(0.95, 0.99, 1.0);
    } else if (uStyle < 2.5) {
      // 2: Wind — diagonal razor gale slashes
      float claw = 1.0 - smoothstep(0.03, 0.09, abs(fract(vUv.x * uFreq * 0.9 + vUv.y * 2.5 - uTime * 3.8) - 0.5));
      warpedCross -= claw * 0.22;
      styleAccent = step(0.55, claw);
      accentColor = vec3(0.86, 1.0, 0.94);
    } else if (uStyle < 3.5) {
      // 3: Mist — layered sumi-e ink-wash cloud silhouettes
      styleAccent = step(0.66, warpA) * 0.65;
      accentColor = vec3(0.90, 0.99, 0.98);
    } else if (uStyle < 4.5) {
      // 4: Love / Flower — pleated sakura whip folds
      warpedCross += sin(vUv.y * 14.0 + flowU * 1.3) * 0.12;
      styleAccent = step(0.74, warpB);
      accentColor = vec3(1.0, 0.92, 0.96);
    } else if (uStyle < 5.5) {
      // 5: Serpent — coiling diamond scale bands
      vec2 sc = fract(vec2(flowU * 2.2, vUv.y * 8.0)) - 0.5;
      styleAccent = step(0.32, abs(sc.x) + abs(sc.y)) * step(abs(sc.x) + abs(sc.y), 0.42);
      accentColor = vec3(0.94, 0.84, 1.0);
    } else if (uStyle < 6.5) {
      // 6: Moon — crisp golden-violet micro-crescent blades
      vec2 mc = fract(vec2(flowU * 1.1, vUv.y * 4.5)) - 0.5;
      float cMask = (1.0 - step(0.28, length(mc))) * step(0.20, length(mc - vec2(0.11, 0.04)));
      styleAccent = cMask;
      accentColor = vec3(1.0, 0.95, 0.65);
    } else if (uStyle < 7.5) {
      // 7: Insect — piercing needle beam + crisp dust flecks
      styleAccent = step(0.76, domainNoise);
      accentColor = vec3(0.70, 0.96, 1.0);
    } else if (uStyle < 8.5) {
      // 8: Stone — tectonic magma fracture veins
      styleAccent = 1.0 - step(0.08, abs(warpB - 0.5));
      accentColor = vec3(1.0, 0.86, 0.46);
    } else {
      // 9: Sound — flamboyant diamond glints
      styleAccent = step(0.72, warpB);
      accentColor = vec3(1.0, 0.90, 0.52);
    }

    // Ink-Dissolve mask: tail breaks apart into crisp sumi-e droplets/flecks instead of soft fade
    float shapeField = (1.0 - warpedCross) * (0.45 + 0.55 * tipTaper);
    float dissolveMask = shapeField * trailMask + (domainNoise - 0.42) * 0.44 * trailMask;

    // 1) Alpha Cutout — razor sharp Ukiyo-e silhouette
    if (dissolveMask < uCutout) discard;

    // 2) Hard Cel-Shading (4 crisp flat tiers, edge width < 0.025)
    float inkBand = 1.0 - smoothstep(uCutout + uInkWidth - uCelSharp, uCutout + uInkWidth + uCelSharp, dissolveMask);
    float midBand = smoothstep(uCutout + uInkWidth + 0.14 - uCelSharp, uCutout + uInkWidth + 0.14 + uCelSharp, dissolveMask);
    float coreBand = smoothstep(uCutout + uInkWidth + 0.34 - uCelSharp, uCutout + uInkWidth + 0.34 + uCelSharp, dissolveMask);

    vec3 pigment = mix(uColorOuter, uColorMid, midBand);
    // Push ONLY the inner core & crisp style accents into HDR (> 1.45) for selective UnrealBloomPass glow
    vec3 hdrCore = uColorCore * (uHdrCoreBoost * max(1.0, uIntensity * 0.85));
    pigment = mix(pigment, hdrCore, coreBand);
    pigment = mix(pigment, accentColor * uHdrCoreBoost, clamp(styleAccent * 0.85, 0.0, 1.0));

    // Apply jet-black Sumi-e ink outline (#0A0B10) strictly on the outer cutout rim (never bloomed!)
    vec3 finalColor = mix(pigment, uInkColor, inkBand);

    // Solid opaque cutout for crisp Sumi-e ink silhouette under NormalBlending
    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

// Stylized hard-edged Sumi-e ink-rimmed inertial droplet/spark particle shader (1 InstancedMesh draw call)
const INERTIAL_PARTICLE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vColor;
  void main() {
    vUv = uv;
    #ifdef USE_INSTANCING_COLOR
      vColor = instanceColor;
    #else
      vColor = vec3(1.0, 0.92, 0.65);
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;

const INERTIAL_PARTICLE_FRAGMENT = /* glsl */ `
  uniform vec3 uInkColor;
  uniform float uHdrBoost;
  varying vec2 vUv;
  varying vec3 vColor;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    // Crisp stylized anime diamond/droplet silhouette (NO soft circular blur)
    float d = abs(p.x) * 1.15 + abs(p.y) * 0.85;
    if (d > 0.95) discard;
    float isInk = smoothstep(0.68, 0.72, d);
    vec3 col = mix(vColor * uHdrBoost, uInkColor, isInk);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const SOUND_BURST_VERTEX = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  varying vec3 vColor;
  uniform float uPixelRatio;
  uniform float uScale;

  void main() {
    vColor = aColor;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp((aSize * uScale * uPixelRatio * 240.0) / max(-mvPos.z, 1.0), 1.5, 42.0);
  }
`;

const SOUND_BURST_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  uniform float uOpacity;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float r = length(p);
    if (r > 0.5) discard;
    // Four-point diamond starburst flare for Sound Breathing (Âm Trụ)
    float core = 1.0 - smoothstep(0.0, 0.32, r);
    float crossFlare = (1.0 - smoothstep(0.0, 0.09, abs(p.x))) * (1.0 - smoothstep(0.0, 0.48, abs(p.y)))
                     + (1.0 - smoothstep(0.0, 0.09, abs(p.y))) * (1.0 - smoothstep(0.0, 0.48, abs(p.x)));
    float glow = clamp(core + crossFlare * 0.65, 0.0, 1.0);
    float alpha = glow * uOpacity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(vColor * (1.35 + core * 0.9), alpha);
  }
`;

/**
 * Akaza's Blood Demon Art — Destructive Death: Compass Needle (Huyết Quỷ Thuật: La Bàn Phá Hoại).
 * Canon-accurate 12-point crystalline snowflake compass with 60-degree dendritic ice barbs,
 * hexagonal star core, 12 cardinal diamond nodes, and intermittent reveal/dissolve envelope.
 */
const COMPASS_NEEDLE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uAlpha;
  varying vec2 vUv;

  float sdSegment(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h);
  }

  void main() {
    if (uAlpha < 0.005) discard;
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    // 12-fold rotational symmetry (sector half-angle = PI / 12 = 15 deg)
    float sector = 3.14159265 / 6.0; // 30 deg per arm (12 arms total)
    float ang = atan(p.y, p.x);
    float armIdx = floor((ang + 3.14159265) / sector);
    float isPrimary = step(0.5, mod(armIdx, 2.0)); // Alternating 6 long + 6 medium snowflake arms
    float aLocal = mod(ang + sector * 0.5, sector) - sector * 0.5;
    vec2 q = vec2(cos(aLocal), abs(sin(aLocal))) * r;

    float armLen = mix(0.76, 0.94, isPrimary);

    // Main crystalline spine along each of the 12 snowflake arms
    float dSpine = sdSegment(q, vec2(0.08, 0.0), vec2(armLen, 0.0));
    float spine = 1.0 - smoothstep(0.006, 0.022, dSpine);

    // Canon dendritic 60-degree snowflake barbs along each arm (3 pairs on primary, 2 on secondary)
    float dBarb1 = sdSegment(q, vec2(0.32, 0.0), vec2(0.42, 0.085));
    float dBarb2 = sdSegment(q, vec2(0.54, 0.0), vec2(0.66, 0.115));
    float dBarb3 = isPrimary > 0.5
      ? sdSegment(q, vec2(0.74, 0.0), vec2(0.84, 0.08))
      : 1.0;
    float barbs = max(
      1.0 - smoothstep(0.005, 0.019, dBarb1),
      max(1.0 - smoothstep(0.005, 0.019, dBarb2), 1.0 - smoothstep(0.005, 0.018, dBarb3))
    );

    // Sharp diamond crystal tip & cardinal node at each arm tip
    vec2 tipP = q - vec2(armLen, 0.0);
    float dDiamond = abs(tipP.x) * 0.9 + abs(tipP.y) * 1.45;
    float tipGem = 1.0 - smoothstep(0.018, 0.048, dDiamond);

    // Hexagonal/12-gon inner crystal star & delicate inner/outer filigree rings
    float dHex = abs(q.x * 0.965 + q.y * 0.258 - 0.23);
    float innerStar = (1.0 - smoothstep(0.006, 0.020, dHex)) * (1.0 - smoothstep(0.24, 0.30, r));
    float midRing = (1.0 - smoothstep(0.005, 0.018, abs(r - 0.44))) * 0.72;
    float outerRing = (1.0 - smoothstep(0.006, 0.020, abs(r - 0.88))) * 0.45;

    // Traveling shock-pulse wave radiating outward
    float pulseR = fract(uTime * 0.55);
    float pulseRing = (1.0 - smoothstep(0.0, 0.065, abs(r - pulseR))) * (1.0 - pulseR) * 0.85;

    float pattern = clamp(spine + barbs * 0.92 + tipGem * 0.95 + innerStar + midRing + outerRing + pulseRing, 0.0, 1.0);
    float centerCore = (1.0 - smoothstep(0.0, 0.16, r)) * 0.85;
    float alpha = clamp(pattern * 0.94 + centerCore * 0.55, 0.0, 1.0) * (1.0 - smoothstep(0.94, 1.0, r)) * uAlpha;
    if (alpha < 0.008) discard;

    vec3 colOuter = vec3(0.04, 0.46, 0.96);
    vec3 colMid = vec3(0.24, 0.85, 1.0);
    vec3 colCore = vec3(0.92, 0.99, 1.0);
    vec3 col = mix(colOuter, colMid, smoothstep(0.12, 0.65, pattern));
    col = mix(col, colCore, smoothstep(0.62, 1.0, pattern + centerCore * 0.6));

    gl_FragColor = vec4(col * 1.55, alpha);
  }
`;

/**
 * Supersonic Duel Clash Ripple & Spatial Expansion Wave Shader.
 * Renders crisp double-ring air distortion ripples + prismatic water-slice refraction halo
 * + brief impact flash indicating two combatants clashing at untrackable speed in mid-air.
 */
const CLASH_RIPPLE_FRAGMENT = /* glsl */ `
  uniform float uProgress;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    if (uProgress <= 0.001 || uProgress >= 1.0) discard;
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    // Wavy spatial water-slice distortion along the expanding shockwave front
    float ang = atan(p.y, p.x);
    float warp = sin(ang * 8.0 + uProgress * 12.0) * 0.028 * (1.0 - uProgress * 0.5);
    float rw = r + warp;

    // Chromatic-aberration split rings (space bent like sliced water)
    float ringR = 1.0 - smoothstep(0.0, 0.075, abs((rw - 0.032) - uProgress));
    float ring1 = 1.0 - smoothstep(0.0, 0.075, abs(rw - uProgress));
    float ringB = 1.0 - smoothstep(0.0, 0.075, abs((rw + 0.032) - uProgress));
    float ring2 = (1.0 - smoothstep(0.0, 0.11, abs(rw - max(0.0, uProgress - 0.17)))) * 0.58;
    float ring3 = (1.0 - smoothstep(0.0, 0.13, abs(rw - max(0.0, uProgress - 0.31)))) * 0.28;

    // Brief blinding central clash star-cross flash on first 28% of impact
    float flashLife = 1.0 - smoothstep(0.0, 0.30, uProgress);
    float crossSpark = (1.0 - smoothstep(0.0, 0.06, abs(p.x))) * (1.0 - smoothstep(0.0, 0.45, abs(p.y)))
                     + (1.0 - smoothstep(0.0, 0.06, abs(p.y))) * (1.0 - smoothstep(0.0, 0.45, abs(p.x)));
    float impactCore = (1.0 - smoothstep(0.0, 0.28, r)) * flashLife;

    float fade = pow(1.0 - uProgress, 1.32);
    float prismMask = max(ring1, max(ringR, ringB));
    float alpha = clamp((prismMask + ring2 + ring3) * fade + (impactCore + crossSpark * 0.72 * flashLife), 0.0, 1.0);
    if (alpha < 0.008) discard;

    vec3 prismCol = vec3(ringR * 1.15, ring1, ringB * 1.25);
    vec3 col = mix(uColor, vec3(1.0, 0.98, 0.92), clamp(ring1 * 0.55 + impactCore, 0.0, 1.0));
    col = mix(col, col * prismCol + vec3(0.18, 0.32, 0.48) * max(0.0, ringB - ringR), 0.45);
    gl_FragColor = vec4(col * 1.68, alpha * 0.92);
  }
`;

interface PetalState {
  basePos: THREE.Vector3;
  rot: THREE.Euler;
  rotSpeed: THREE.Vector3;
  driftPhase: number;
  driftSpeed: number;
  scale: number;
}

interface ButterflyState {
  orbitRadius: number;
  orbitSpeed: number;
  angle: number;
  baseY: number;
  yAmp: number;
  flapSpeed: number;
  phase: number;
  scale: number;
}

interface StoneShardState {
  angle: number;
  radius: number;
  speed: number;
  baseY: number;
  rot: THREE.Euler;
  rotSpeed: THREE.Vector3;
  scale: THREE.Vector3;
}

interface CrescentBladeState {
  angle: number;
  radius: number;
  speed: number;
  baseY: number;
  yAmp: number;
  spinSpeed: number;
  phase: number;
  scale: number;
}

interface IceLotusState {
  basePos: THREE.Vector3;
  rotSpeed: number;
  phase: number;
  scale: number;
}

interface AkazaBlastProjectile {
  origin: THREE.Vector3;
  dir: THREE.Vector3;
  speed: number;
  age: number;
  maxAge: number;
  scale: number;
  active: boolean;
}

interface ClashRippleInstance {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  age: number;
  duration: number;
  maxScale: number;
  active: boolean;
}

interface ThunderRicochetSegment {
  coreRibbon: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  auraRibbon: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  forkRibbon: THREE.Mesh;
  forkMat: THREE.MeshBasicMaterial;
  sparkLine: THREE.LineSegments;
  sparkMat: THREE.LineBasicMaterial;
  cometHead: THREE.Mesh;
  cometMat: THREE.MeshBasicMaterial;
  impactRing: THREE.Mesh;
  impactMat: THREE.ShaderMaterial;
  pathPoints: Float32Array;
  stepCount: number;
  travelDuration: number;
  impactTriggered: boolean;
  impactPos: THREE.Vector3;
  impactColorHex: number;
  age: number;
  duration: number;
  active: boolean;
}

interface ThunderChainState {
  sequenceTimer: number;
  bouncesRemaining: number;
  bounceCooldown: number;
  lastAnchor: THREE.Vector3;
  lastTheta: number;
  coreColorHex: number;
  auraColorHex: number;
  sparkColorHex: number;
  impactColorHex: number;
  minRadius: number;
  maxRadius: number;
}

const _matP = new THREE.Matrix4();
const _posP = new THREE.Vector3();
const _quatP = new THREE.Quaternion();
const _scaleP = new THREE.Vector3();
const _eulerP = new THREE.Euler();
const _vecTmpA = new THREE.Vector3();
const _vecTmpB = new THREE.Vector3();
const _vecZAxis = new THREE.Vector3(0, 0, 1);

/**
 * Builds a Tapered Crossed-Ribbon BufferGeometry (2 orthogonal crossed blades along a 3D CatmullRomCurve3)
 * so every Hashira slash looks volumetric and bold from all 360° camera angles with normalized uv.x (0..1) and uv.y (0..1).
 */
function buildRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  width: number,
  twistTurns = 2.0,
): THREE.BufferGeometry {
  const planes = VFX_CONFIG.crossedRibbonEnabled ? 2 : 1;
  const frames = curve.computeFrenetFrames(segments, true);
  const vertsPerPlane = (segments + 1) * 2;
  const positions = new Float32Array(vertsPerPlane * planes * 3);
  const uvs = new Float32Array(vertsPerPlane * planes * 2);
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const side = new THREE.Vector3();

  for (let p = 0; p < planes; p++) {
    const planePhase = p * (Math.PI * 0.5);
    const baseVert = p * vertsPerPlane;

    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      curve.getPointAt(u, pt);
      // Smooth tip/tail width taper (full body across middle, gracefully tapered ends)
      const taper = 0.62 + 0.38 * Math.sin(u * Math.PI);
      const twist = u * Math.PI * 2 * twistTurns + planePhase;
      side
        .copy(frames.normals[i])
        .multiplyScalar(Math.cos(twist))
        .addScaledVector(frames.binormals[i], Math.sin(twist))
        .normalize()
        .multiplyScalar(width * 0.5 * taper);

      const vIdx = baseVert + i * 2;
      positions[vIdx * 3] = pt.x - side.x;
      positions[vIdx * 3 + 1] = pt.y - side.y;
      positions[vIdx * 3 + 2] = pt.z - side.z;

      positions[(vIdx + 1) * 3] = pt.x + side.x;
      positions[(vIdx + 1) * 3 + 1] = pt.y + side.y;
      positions[(vIdx + 1) * 3 + 2] = pt.z + side.z;

      uvs[vIdx * 2] = u;
      uvs[vIdx * 2 + 1] = 0;
      uvs[(vIdx + 1) * 2] = u;
      uvs[(vIdx + 1) * 2 + 1] = 1;

      if (i < segments) {
        const a = vIdx;
        const b = vIdx + 1;
        const c = vIdx + 2;
        const d = vIdx + 3;
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted curved Wisteria flower petal geometry
 */
function buildWisteriaPetalGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.26);
  shape.bezierCurveTo(0.22, -0.14, 0.24, 0.14, 0, 0.3);
  shape.bezierCurveTo(-0.24, 0.14, -0.22, -0.14, 0, -0.26);
  const geo = new THREE.ShapeGeometry(shape, 5);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, (x * x + y * y) * 0.45);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a lightweight V-folded twin-wing Butterfly geometry for Insect Breathing (Trùng Trụ)
 */
function buildButterflyGeometry(): THREE.BufferGeometry {
  const positions = new Float32Array([
    // Left upper & lower wing
    0.0, 0.0, 0.14,
    -0.46, 0.18, 0.28,
    -0.36, 0.10, -0.26,
    0.0, 0.0, -0.18,
    // Right upper & lower wing
    0.0, 0.0, 0.14,
    0.36, 0.10, -0.26,
    0.46, 0.18, 0.28,
    0.0, 0.0, -0.18,
  ]);
  const indices = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 7, 5];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sharp crescent moon blade (Nguyệt Nha) geometry for Moon Breathing (Kokushibo)
 */
function buildCrescentMoonGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.72);
  shape.bezierCurveTo(0.48, 0.45, 0.48, -0.45, 0, -0.72);
  shape.bezierCurveTo(0.22, -0.35, 0.22, 0.35, 0, 0.72);
  const geo = new THREE.ShapeGeometry(shape, 7);
  geo.computeVertexNormals();
  return geo;
}

interface HashiraRibbonConfig {
  curve: THREE.CatmullRomCurve3;
  segments: number;
  width: number;
  twistTurns: number;
  speed: number;
  offset: number;
  trailLen: number;
  turbulence: number;
  freq: number;
  intensity: number;
  style: number;
  colorOuter: number;
  colorMid: number;
  colorCore: number;
}

/**
 * Generates a sweeping 3D closed Catmull-Rom loop weaving through mid/outer castle rings
 * so Hashira skills are visible throughout the entire 4,860m Infinity Castle.
 */
function makeRingRibbonCurve(
  radius: number,
  yCenter: number,
  ySpan: number,
  phaseOffset: number,
  radialWobble = 14,
): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [];
  const count = 8;
  for (let i = 0; i < count; i++) {
    const a = phaseOffset + (i / count) * Math.PI * 2;
    const r = radius + Math.sin(i * 2.1 + phaseOffset) * radialWobble;
    const y = yCenter + Math.sin(i * 1.5 + phaseOffset * 1.7) * ySpan;
    pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  return new THREE.CatmullRomCurve3(pts, true);
}

export class BreathingFxSystem {
  public readonly group = new THREE.Group();

  // Unified shader materials for all Hashira calligraphic Breathing ribbons + 1-draw-call inertial splash particles
  private ribbonMats: THREE.ShaderMaterial[] = [];
  private ribbonSplashMesh!: THREE.InstancedMesh;
  private ribbonSplashParticles: Array<{
    curve: THREE.CatmullRomCurve3;
    speed: number;
    offset: number;
    phase: number;
    radialOffset: THREE.Vector3;
    maxScale: number;
  }> = [];

  // Thunder Breathing & High-Voltage Ricochet (Sét phóng nhanh nảy giữa các tòa nhà)
  private thunderSegments: ThunderRicochetSegment[] = [];
  private thunderChains: ThunderChainState[] = [];
  private nextThunderSegIdx = 0;
  private splashPool: HighSpeedSplashVFX[] = [];
  private nextSplashIdx = 0;
  private thunderLight!: THREE.PointLight;
  private thunderLightFlash = 0;
  private readonly thunderTmpNext = new THREE.Vector3();
  private readonly thunderTmpPrev = new THREE.Vector3();
  private readonly thunderTmpCur = new THREE.Vector3();
  private readonly thunderTmpPerp2 = new THREE.Vector3();
  private readonly thunderTmpForkA = new THREE.Vector3();
  private readonly thunderTmpForkB = new THREE.Vector3();
  private readonly thunderTmpHeadA = new THREE.Vector3();
  private readonly thunderTmpHeadB = new THREE.Vector3();

  // Wisteria Petals (Hoa Tử Đằng)
  private petalMesh!: THREE.InstancedMesh;
  private petals: PetalState[] = [];

  // Insect Breathing (Trùng Trụ — Shinobu): glowing morpho butterflies
  private butterflyMesh!: THREE.InstancedMesh;
  private butterflies: ButterflyState[] = [];

  // Stone Breathing (Nham Trụ — Gyomei): orbiting tectonic basalt shards + golden shockwave ring
  private stoneShardMesh!: THREE.InstancedMesh;
  private stoneShards: StoneShardState[] = [];
  private stoneRingMesh!: THREE.Mesh;
  private stoneRingMat!: THREE.MeshBasicMaterial;
  private stonePulseTimer = 1.6;
  private stonePulse = 0;

  // Sound Breathing (Âm Trụ — Tengen): dazzling multi-color starburst fireworks
  private soundBurstPoints!: THREE.Points;
  private soundBurstMat!: THREE.ShaderMaterial;
  private soundBurstDirs: Float32Array = new Float32Array(0);
  private soundBurstOrigin = new THREE.Vector3();
  private soundBurstTimer = 1.9;
  private soundBurstAge = 99;

  // Moon Breathing (Nguyệt Chi Hô Hấp — Kokushibo): spinning crescent moon blades
  private crescentMesh!: THREE.InstancedMesh;
  private crescents: CrescentBladeState[] = [];

  // Destructive Death: Compass Needle (La Bàn Phá Hoại — Akaza): intermittent canon snowflake + radial Air Type blasts
  private compassMesh!: THREE.Mesh;
  private compassMat!: THREE.ShaderMaterial;
  private compassTimer = 3.2;
  private compassActiveAge = 99;
  private compassDuration = 5.4;
  private compassBlastCooldown = 0;
  private akazaBlastMesh!: THREE.InstancedMesh;
  private akazaBlasts: AkazaBlastProjectile[] = [];

  // Supersonic Invisible Duel Clash Ripples (gợn sóng tròn giao chiến tốc độ không thể theo dõi)
  private clashRipples: ClashRippleInstance[] = [];
  private clashNextIdx = 0;
  private clashBurstTimer = 1.8;
  private clashChainRemaining = 0;
  private clashStepTimer = 0;
  private clashCursor = new THREE.Vector3();

  // Cryokinesis Ice Lotuses (Băng Tinh Liên Hoa — Douma): frosted crystalline lotus shards
  private iceLotusMesh!: THREE.InstancedMesh;
  private iceLotuses: IceLotusState[] = [];

  // Camera-anchored local combat focus (clamped inside playable rings) so dynamic bursts follow the player anywhere
  private readonly combatAnchor = new THREE.Vector3(0, 4, 4);

  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  constructor() {
    this.buildHashiraRibbons();
    this.buildThunderBreathing();
    this.buildWisteriaPetals();
    this.buildInsectButterflies();
    this.buildStoneBreathing();
    this.buildSoundBreathing();
    this.buildMoonCrescents();
    this.buildCompassNeedle();
    this.buildClashRipples();
    this.buildIceLotuses();
  }

  private buildHashiraRibbons(): void {
    const configs: HashiraRibbonConfig[] = [
      // === INNER CHASM HERO RIBBONS (All 9 Hashira + Moon/Flower/Beast) ===
      // 1. Flame / Sun Breathing (Viêm / Nhật Trụ — Rengoku / Hinokami Kagura)
      {
        curve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(-26, 26, -16),
            new THREE.Vector3(22, 16, -24),
            new THREE.Vector3(32, -8, 12),
            new THREE.Vector3(6, -24, 30),
            new THREE.Vector3(-28, -10, 18),
            new THREE.Vector3(-34, 12, -4),
          ],
          true,
        ),
        segments: 136,
        width: 2.45,
        twistTurns: 2.0,
        speed: 0.145,
        offset: 0.0,
        trailLen: 0.38,
        turbulence: 0.42,
        freq: 26.0,
        intensity: 1.48,
        style: 0,
        colorOuter: 0xf2290a,
        colorMid: 0xff8c1f,
        colorCore: 0xfff5c7,
      },
      {
        curve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(16, -68, 14),
            new THREE.Vector3(-18, -36, 18),
            new THREE.Vector3(-20, 4, -18),
            new THREE.Vector3(18, 42, -16),
            new THREE.Vector3(24, 10, 22),
            new THREE.Vector3(-12, -26, -22),
          ],
          true,
        ),
        segments: 136,
        width: 2.75,
        twistTurns: 2.0,
        speed: 0.115,
        offset: 0.52,
        trailLen: 0.38,
        turbulence: 0.42,
        freq: 26.0,
        intensity: 1.48,
        style: 0,
        colorOuter: 0xf2290a,
        colorMid: 0xff8c1f,
        colorCore: 0xfff5c7,
      },

      // 2. Water Breathing (Thủy Trụ — Giyu Tomioka: Ukiyo-e Hokusai foam crests & water-slice refraction)
      {
        curve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(-22, 6, 26),
            new THREE.Vector3(-4, 14, 18),
            new THREE.Vector3(20, 4, 20),
            new THREE.Vector3(26, -14, -4),
            new THREE.Vector3(2, -18, -22),
            new THREE.Vector3(-24, -6, -12),
          ],
          true,
        ),
        segments: 136,
        width: 2.55,
        twistTurns: 1.5,
        speed: 0.125,
        offset: 0.18,
        trailLen: 0.44,
        turbulence: 0.48,
        freq: 30.0,
        intensity: 1.52,
        style: 1,
        colorOuter: 0x0b3d91,
        colorMid: 0x18b8e8,
        colorCore: 0xf0fbff,
      },

      // 3. Wind Breathing (Phong Trụ — Sanemi Shinazugawa: ferocious emerald gale & claw streaks)
      {
        curve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(14, -22, 24),
            new THREE.Vector3(30, -2, 6),
            new THREE.Vector3(22, 22, -18),
            new THREE.Vector3(4, 34, 4),
            new THREE.Vector3(26, 14, 24),
            new THREE.Vector3(8, -10, -14),
          ],
          true,
        ),
        segments: 128,
        width: 2.05,
        twistTurns: 3.0,
        speed: 0.195,
        offset: 0.33,
        trailLen: 0.34,
        turbulence: 0.56,
        freq: 36.0,
        intensity: 1.52,
        style: 2,
        colorOuter: 0x059669,
        colorMid: 0x34d399,
        colorCore: 0xecfdf5,
      },

      // 4. Mist Breathing (Hà Trụ — Muichiro Tokito: billowing moonlit silver-mint cloud veil)
      {
        curve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(-28, 22, 12),
            new THREE.Vector3(-12, 30, 26),
            new THREE.Vector3(12, 24, 14),
            new THREE.Vector3(18, 18, -16),
            new THREE.Vector3(-8, 14, -24),
            new THREE.Vector3(-30, 18, -8),
          ],
          true,
        ),
        segments: 120,
        width: 3.2,
        twistTurns: 1.0,
        speed: 0.082,
        offset: 0.67,
        trailLen: 0.52,
        turbulence: 0.36,
        freq: 18.0,
        intensity: 1.28,
        style: 3,
        colorOuter: 0x2dd4bf,
        colorMid: 0x99f6e4,
        colorCore: 0xf0fdfa,
      },

      // 5. Love Breathing (Luyến Trụ — Mitsuri Kanroji: agile silky pleated sakura-rose whip)
      {
        curve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(-18, 12, 22),
            new THREE.Vector3(6, 28, 10),
            new THREE.Vector3(24, 16, 18),
            new THREE.Vector3(8, 2, 28),
            new THREE.Vector3(-14, 24, -6),
            new THREE.Vector3(-24, 8, 8),
          ],
          true,
        ),
        segments: 128,
        width: 1.55,
        twistTurns: 3.5,
        speed: 0.21,
        offset: 0.12,
        trailLen: 0.42,
        turbulence: 0.28,
        freq: 22.0,
        intensity: 1.55,
        style: 4,
        colorOuter: 0xdb2777,
        colorMid: 0xf472b6,
        colorCore: 0xfff1f2,
      },

      // 6. Serpent Breathing (Xà Trụ — Obanai Iguro: coiling indigo-violet snake-scale fang trail)
      {
        curve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(-16, -8, 16),
            new THREE.Vector3(-2, -2, 26),
            new THREE.Vector3(14, -12, 14),
            new THREE.Vector3(6, -24, -6),
            new THREE.Vector3(-14, -16, -14),
            new THREE.Vector3(-22, -4, 2),
          ],
          true,
        ),
        segments: 128,
        width: 1.65,
        twistTurns: 4.0,
        speed: 0.17,
        offset: 0.79,
        trailLen: 0.36,
        turbulence: 0.32,
        freq: 34.0,
        intensity: 1.5,
        style: 5,
        colorOuter: 0x4c1d95,
        colorMid: 0x9333ea,
        colorCore: 0xf3e8ff,
      },

      // 7. Insect Breathing (Trùng Trụ — Shinobu Kocho: piercing needle-thrust stinger + morpho wing dust)
      {
        curve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(-14, 18, -22),
            new THREE.Vector3(12, 8, -14),
            new THREE.Vector3(24, 24, 6),
            new THREE.Vector3(4, 12, 24),
            new THREE.Vector3(-20, 4, 12),
            new THREE.Vector3(-26, 20, -4),
          ],
          true,
        ),
        segments: 120,
        width: 1.35,
        twistTurns: 3.0,
        speed: 0.24,
        offset: 0.58,
        trailLen: 0.35,
        turbulence: 0.26,
        freq: 32.0,
        intensity: 1.58,
        style: 7,
        colorOuter: 0x7e22ce,
        colorMid: 0xc084fc,
        colorCore: 0x67e8f9,
      },

      // 8. Stone Breathing (Nham Trụ — Gyomei Himejima: heavy tectonic magma-vein iron-chain arc)
      {
        curve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(-24, -20, -10),
            new THREE.Vector3(6, -14, -26),
            new THREE.Vector3(28, -24, -4),
            new THREE.Vector3(18, -32, 22),
            new THREE.Vector3(-12, -26, 26),
            new THREE.Vector3(-30, -16, 8),
          ],
          true,
        ),
        segments: 120,
        width: 2.6,
        twistTurns: 1.5,
        speed: 0.11,
        offset: 0.29,
        trailLen: 0.44,
        turbulence: 0.48,
        freq: 22.0,
        intensity: 1.48,
        style: 8,
        colorOuter: 0x92400e,
        colorMid: 0xf59e0b,
        colorCore: 0xfef3c7,
      },

      // 9. Sound Breathing (Âm Trụ — Tengen Uzui: flamboyant musical-score firework slash)
      {
        curve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(-22, 4, -24),
            new THREE.Vector3(8, 20, -22),
            new THREE.Vector3(28, 6, 8),
            new THREE.Vector3(10, -8, 28),
            new THREE.Vector3(-18, 12, 20),
            new THREE.Vector3(-28, -4, -6),
          ],
          true,
        ),
        segments: 120,
        width: 2.1,
        twistTurns: 2.5,
        speed: 0.185,
        offset: 0.71,
        trailLen: 0.36,
        turbulence: 0.36,
        freq: 28.0,
        intensity: 1.58,
        style: 9,
        colorOuter: 0xe11d48,
        colorMid: 0xfbbf24,
        colorCore: 0x67e8f9,
      },

      // 10. Moon Breathing (Nguyệt Chi Hô Hấp — Kokushibo: colossal violet-gold embedded crescent arc)
      {
        curve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(-34, 8, -10),
            new THREE.Vector3(-12, 24, 20),
            new THREE.Vector3(24, 18, 16),
            new THREE.Vector3(36, -6, -12),
            new THREE.Vector3(10, -24, -26),
            new THREE.Vector3(-24, -14, -22),
          ],
          true,
        ),
        segments: 136,
        width: 2.95,
        twistTurns: 2.5,
        speed: 0.155,
        offset: 0.41,
        trailLen: 0.42,
        turbulence: 0.44,
        freq: 32.0,
        intensity: 1.6,
        style: 6,
        colorOuter: 0x581c87,
        colorMid: 0xc084fc,
        colorCore: 0xfef08a,
      },

      // 11. Flower & Beast Breathing (Hoa & Thú — Kanao / Inosuke)
      {
        curve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(-24, 28, 18),
            new THREE.Vector3(-4, 18, 28),
            new THREE.Vector3(20, 26, 12),
            new THREE.Vector3(14, 10, -14),
            new THREE.Vector3(-14, 16, -20),
            new THREE.Vector3(-30, 22, 2),
          ],
          true,
        ),
        segments: 116,
        width: 1.85,
        twistTurns: 2.0,
        speed: 0.135,
        offset: 0.88,
        trailLen: 0.45,
        turbulence: 0.34,
        freq: 24.0,
        intensity: 1.45,
        style: 4,
        colorOuter: 0xe11d48,
        colorMid: 0xfb7185,
        colorCore: 0xffe4e6,
      },
      {
        curve: new THREE.CatmullRomCurve3(
          [
            new THREE.Vector3(-20, -18, 22),
            new THREE.Vector3(4, -6, 14),
            new THREE.Vector3(24, -18, 8),
            new THREE.Vector3(12, -32, -16),
            new THREE.Vector3(-16, -26, -12),
            new THREE.Vector3(-26, -12, 6),
          ],
          true,
        ),
        segments: 116,
        width: 1.65,
        twistTurns: 4.5,
        speed: 0.23,
        offset: 0.26,
        trailLen: 0.30,
        turbulence: 0.62,
        freq: 42.0,
        intensity: 1.55,
        style: 2,
        colorOuter: 0x1e3a8a,
        colorMid: 0x60a5fa,
        colorCore: 0xf8fafc,
      },

      // === MAP-WIDE OUTER RING GRAND RIBBONS (Rings 2–5, r = 82..220 local) ===
      // 12. Ring 2 — Water Breathing (Thủy Trụ) monumental Hokusai wave sweeping outer towers
      {
        curve: makeRingRibbonCurve(84, 16, 28, 0.3, 14),
        segments: 112,
        width: 4.2,
        twistTurns: 2.0,
        speed: 0.088,
        offset: 0.14,
        trailLen: 0.44,
        turbulence: 0.46,
        freq: 38.0,
        intensity: 1.52,
        style: 1,
        colorOuter: 0x0b3d91,
        colorMid: 0x18b8e8,
        colorCore: 0xf0fbff,
      },
      // 13. Ring 2 — Flame / Sun Breathing (Viêm / Nhật Trụ) colossal dragon coil
      {
        curve: makeRingRibbonCurve(96, -22, 32, 2.2, 16),
        segments: 112,
        width: 4.5,
        twistTurns: 2.5,
        speed: 0.095,
        offset: 0.61,
        trailLen: 0.40,
        turbulence: 0.44,
        freq: 36.0,
        intensity: 1.5,
        style: 0,
        colorOuter: 0xf2290a,
        colorMid: 0xff8c1f,
        colorCore: 0xfff5c7,
      },
      // 14. Ring 3 — Wind Breathing (Phong Trụ) sweeping emerald tempest
      {
        curve: makeRingRibbonCurve(134, 26, 36, 1.1, 18),
        segments: 112,
        width: 3.9,
        twistTurns: 3.0,
        speed: 0.115,
        offset: 0.37,
        trailLen: 0.36,
        turbulence: 0.54,
        freq: 44.0,
        intensity: 1.52,
        style: 2,
        colorOuter: 0x059669,
        colorMid: 0x34d399,
        colorCore: 0xecfdf5,
      },
      // 15. Ring 3 — Moon Breathing (Nguyệt — Kokushibo) grand violet-gold crescent sweep
      {
        curve: makeRingRibbonCurve(146, -18, 34, 3.8, 18),
        segments: 112,
        width: 4.8,
        twistTurns: 2.5,
        speed: 0.085,
        offset: 0.78,
        trailLen: 0.42,
        turbulence: 0.44,
        freq: 42.0,
        intensity: 1.58,
        style: 6,
        colorOuter: 0x581c87,
        colorMid: 0xc084fc,
        colorCore: 0xfef08a,
      },
      // 16. Ring 4 — Love & Insect Breathing (Luyến & Trùng Trụ) silky sakura + butterfly whip
      {
        curve: makeRingRibbonCurve(180, 14, 38, 0.7, 20),
        segments: 112,
        width: 3.7,
        twistTurns: 3.5,
        speed: 0.105,
        offset: 0.22,
        trailLen: 0.42,
        turbulence: 0.30,
        freq: 36.0,
        intensity: 1.54,
        style: 4,
        colorOuter: 0xdb2777,
        colorMid: 0xf472b6,
        colorCore: 0xfff1f2,
      },
      // 17. Ring 4 — Stone & Serpent Breathing (Nham & Xà Trụ) tectonic gold-iron & coiling fang arc
      {
        curve: makeRingRibbonCurve(188, -28, 36, 4.4, 20),
        segments: 112,
        width: 4.2,
        twistTurns: 2.0,
        speed: 0.078,
        offset: 0.55,
        trailLen: 0.44,
        turbulence: 0.46,
        freq: 34.0,
        intensity: 1.5,
        style: 8,
        colorOuter: 0x92400e,
        colorMid: 0xf59e0b,
        colorCore: 0xfef3c7,
      },
      // 18. Ring 5 — Mist & Sound Breathing (Hà & Âm Trụ) outer perimeter moonlit mist + starbursts
      {
        curve: makeRingRibbonCurve(222, 20, 42, 2.7, 22),
        segments: 112,
        width: 4.8,
        twistTurns: 2.0,
        speed: 0.072,
        offset: 0.89,
        trailLen: 0.48,
        turbulence: 0.38,
        freq: 38.0,
        intensity: 1.46,
        style: 9,
        colorOuter: 0x0d9488,
        colorMid: 0x67e8f9,
        colorCore: 0xfef08a,
      },
    ];

    for (const cfg of configs) {
      const geo = buildRibbonGeometry(cfg.curve, cfg.segments, cfg.width, cfg.twistTurns);
      this.disposableGeos.push(geo);

      const mat = new THREE.ShaderMaterial({
        vertexShader: BREATHING_RIBBON_VERTEX,
        fragmentShader: BREATHING_RIBBON_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uSpeed: { value: cfg.speed },
          uOffset: { value: cfg.offset },
          uTrailLen: { value: cfg.trailLen },
          uTurbulence: { value: cfg.turbulence },
          uFreq: { value: cfg.freq },
          uIntensity: { value: cfg.intensity },
          uStyle: { value: cfg.style },
          uWaveAmp: { value: VFX_CONFIG.vertexWaveAmp },
          uWaveFreq: { value: VFX_CONFIG.vertexWaveFreq },
          uTipJitter: { value: VFX_CONFIG.tipJitterAmp },
          uCutout: { value: VFX_CONFIG.alphaCutout },
          uInkWidth: { value: VFX_CONFIG.inkWidth },
          uCelSharp: { value: VFX_CONFIG.celEdgeSharpness },
          uWarpStrength: { value: VFX_CONFIG.domainWarpStrength },
          uHdrCoreBoost: { value: VFX_CONFIG.hdrCoreBoost },
          uInkColor: { value: new THREE.Color(VFX_CONFIG.inkColor) },
          uColorOuter: { value: new THREE.Color(cfg.colorOuter) },
          uColorMid: { value: new THREE.Color(cfg.colorMid) },
          uColorCore: { value: new THREE.Color(cfg.colorCore) },
        },
        transparent: false,
        depthWrite: true,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
      });
      this.disposableMats.push(mat);
      this.ribbonMats.push(mat);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 4;
      this.group.add(mesh);
    }

    // 5th Pillar: Secondary Inertial Particles (1 single InstancedMesh draw call with Sumi-e ink rims)
    const pCount = VFX_CONFIG.inertialParticlesCount;
    const splashGeo = new THREE.PlaneGeometry(1.0, 1.0);
    this.disposableGeos.push(splashGeo);
    const splashMat = new THREE.ShaderMaterial({
      vertexShader: INERTIAL_PARTICLE_VERTEX,
      fragmentShader: INERTIAL_PARTICLE_FRAGMENT,
      uniforms: {
        uInkColor: { value: new THREE.Color(VFX_CONFIG.inkColor) },
        uHdrBoost: { value: VFX_CONFIG.hdrCoreBoost },
      },
      transparent: false,
      depthWrite: true,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    });
    this.disposableMats.push(splashMat);

    this.ribbonSplashMesh = new THREE.InstancedMesh(splashGeo, splashMat, pCount);
    this.ribbonSplashMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.ribbonSplashMesh.frustumCulled = false;
    this.ribbonSplashMesh.renderOrder = 5;

    const tmpCol = new THREE.Color();
    for (let i = 0; i < pCount; i++) {
      const cfg = configs[i % configs.length];
      this.ribbonSplashParticles.push({
        curve: cfg.curve,
        speed: cfg.speed,
        offset: cfg.offset,
        phase: (i / pCount) + Math.random() * 0.15,
        radialOffset: new THREE.Vector3(
          (Math.random() - 0.5) * 4.2,
          (Math.random() - 0.5) * 4.2,
          (Math.random() - 0.5) * 4.2,
        ),
        maxScale: (0.28 + Math.random() * 0.72) * VFX_CONFIG.particleScaleMax,
      });
      tmpCol.setHex(i % 2 === 0 ? cfg.colorCore : cfg.colorMid);
      this.ribbonSplashMesh.setColorAt(i, tmpCol);
    }
    if (this.ribbonSplashMesh.instanceColor) {
      this.ribbonSplashMesh.instanceColor.needsUpdate = true;
    }
    this.group.add(this.ribbonSplashMesh);
  }

  private buildThunderBreathing(): void {
    const poolSize = 14;
    const steps = 22;
    const forkCount = 4;
    const forkSteps = 4;
    const maxSparkVerts = 128;

    const ribbonIdx: number[] = [];
    for (let i = 0; i < steps; i++) {
      const a = i * 2;
      ribbonIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }

    const forkIdx: number[] = [];
    for (let f = 0; f < forkCount; f++) {
      const baseV = f * (forkSteps + 1) * 2;
      for (let i = 0; i < forkSteps; i++) {
        const a = baseV + i * 2;
        forkIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }

    const impactRingGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
    const cometGeo = new THREE.OctahedronGeometry(1.0, 1);
    cometGeo.scale(0.85, 0.85, 3.8);
    this.disposableGeos.push(impactRingGeo, cometGeo);

    for (let s = 0; s < poolSize; s++) {
      const coreGeo = new THREE.BufferGeometry();
      coreGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((steps + 1) * 2 * 3), 3));
      coreGeo.setIndex(ribbonIdx);

      const auraGeo = new THREE.BufferGeometry();
      auraGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((steps + 1) * 2 * 3), 3));
      auraGeo.setIndex(ribbonIdx);

      const forkGeo = new THREE.BufferGeometry();
      forkGeo.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array(forkCount * (forkSteps + 1) * 2 * 3), 3),
      );
      forkGeo.setIndex(forkIdx);

      const sparkGeo = new THREE.BufferGeometry();
      sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxSparkVerts * 3), 3));
      this.disposableGeos.push(coreGeo, auraGeo, forkGeo, sparkGeo);

      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const auraMat = new THREE.MeshBasicMaterial({
        color: 0x00e5ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const forkMat = new THREE.MeshBasicMaterial({
        color: 0x9ef7ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const sparkMat = new THREE.LineBasicMaterial({
        color: 0xd8fcff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const cometMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const impactMat = new THREE.ShaderMaterial({
        vertexShader: BREATHING_RIBBON_VERTEX,
        fragmentShader: CLASH_RIPPLE_FRAGMENT,
        uniforms: {
          uProgress: { value: 1.0 },
          uColor: { value: new THREE.Color(0x38f2ff) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      this.disposableMats.push(coreMat, auraMat, forkMat, sparkMat, cometMat, impactMat);

      const coreRibbon = new THREE.Mesh(coreGeo, coreMat);
      coreRibbon.frustumCulled = false;
      coreRibbon.visible = false;
      coreRibbon.renderOrder = 7;

      const auraRibbon = new THREE.Mesh(auraGeo, auraMat);
      auraRibbon.frustumCulled = false;
      auraRibbon.visible = false;
      auraRibbon.renderOrder = 6;

      const forkRibbon = new THREE.Mesh(forkGeo, forkMat);
      forkRibbon.frustumCulled = false;
      forkRibbon.visible = false;
      forkRibbon.renderOrder = 7;

      const sparkLine = new THREE.LineSegments(sparkGeo, sparkMat);
      sparkLine.frustumCulled = false;
      sparkLine.visible = false;
      sparkLine.renderOrder = 7;

      const cometHead = new THREE.Mesh(cometGeo, cometMat);
      cometHead.frustumCulled = false;
      cometHead.visible = false;
      cometHead.renderOrder = 8;

      const impactRing = new THREE.Mesh(impactRingGeo, impactMat);
      impactRing.visible = false;
      impactRing.renderOrder = 7;

      this.group.add(coreRibbon, auraRibbon, forkRibbon, sparkLine, cometHead, impactRing);
      this.thunderSegments.push({
        coreRibbon,
        coreMat,
        auraRibbon,
        auraMat,
        forkRibbon,
        forkMat,
        sparkLine,
        sparkMat,
        cometHead,
        cometMat,
        impactRing,
        impactMat,
        pathPoints: new Float32Array((steps + 1) * 3),
        stepCount: steps,
        travelDuration: 0.065,
        impactTriggered: false,
        impactPos: new THREE.Vector3(),
        impactColorHex: 0x38f2ff,
        age: 99,
        duration: 0.55,
        active: false,
      });
    }

    // Two independent high-speed lightning chains bouncing across surrounding shoji towers:
    // Chain 0: Electric Cyan-White high-voltage plasma arcs (contrasts sharply against warm shoji glow)
    // Chain 1: Golden-White Thunder Breathing arcs (Phích Lịch Nhất Thiểm — Lục Liên / Bát Liên)
    this.thunderChains = [
      {
        sequenceTimer: 0.25,
        bouncesRemaining: 0,
        bounceCooldown: 0,
        lastAnchor: new THREE.Vector3(),
        lastTheta: 0,
        coreColorHex: 0xf4ffff,
        auraColorHex: 0x00e5ff,
        sparkColorHex: 0x8ef9ff,
        impactColorHex: 0x38f2ff,
        minRadius: 16,
        maxRadius: 46,
      },
      {
        sequenceTimer: 0.95,
        bouncesRemaining: 0,
        bounceCooldown: 0,
        lastAnchor: new THREE.Vector3(),
        lastTheta: Math.PI,
        coreColorHex: 0xfffef2,
        auraColorHex: 0xffd026,
        sparkColorHex: 0xfff39e,
        impactColorHex: 0xffe066,
        minRadius: 20,
        maxRadius: 54,
      },
    ];

    this.thunderLight = new THREE.PointLight(0x66f0ff, 0, 220, 1.25);
    this.group.add(this.thunderLight);

    // Pooled GPU HighSpeedSplashVFX bursts triggered on building-to-building ricochet impacts
    this.splashPool = [
      new HighSpeedSplashVFX({ maxParticles: 160, preset: 'ENERGY_SPARK' }).addTo(this.group),
      new HighSpeedSplashVFX({ maxParticles: 160, preset: 'WATER_INK' }).addTo(this.group),
    ];
  }

  private pickCastleBuildingAnchor(
    theta: number,
    minRadius: number,
    maxRadius: number,
    out: THREE.Vector3,
  ): void {
    // Anchor on the surrounding Infinity Castle tower walls, balconies & inverted pagodas
    const r = minRadius + Math.random() * (maxRadius - minRadius);
    const y = this.combatAnchor.y + (Math.random() - 0.5) * 68;
    out.set(
      this.combatAnchor.x + Math.cos(theta) * r,
      THREE.MathUtils.clamp(y, -220, 220),
      this.combatAnchor.z + Math.sin(theta) * r,
    );
  }

  private startThunderRicochetSequence(chain: ThunderChainState): void {
    chain.lastTheta = Math.random() * Math.PI * 2;
    this.pickCastleBuildingAnchor(chain.lastTheta, chain.minRadius, chain.maxRadius, chain.lastAnchor);
    chain.bouncesRemaining = 7 + Math.floor(Math.random() * 5); // 7–11 rapid ricochets between buildings
    chain.bounceCooldown = 0;
  }

  private fireNextThunderBounce(chain: ThunderChainState): void {
    // Ricochet sharply across the open chasm to an opposite/diagonal tower facade (0.45π .. 1.35π sweep)
    chain.lastTheta += Math.PI * (0.45 + Math.random() * 0.9) * (Math.random() < 0.5 ? 1 : -1);
    this.pickCastleBuildingAnchor(chain.lastTheta, chain.minRadius, chain.maxRadius, this.thunderTmpNext);

    const seg = this.thunderSegments[this.nextThunderSegIdx % this.thunderSegments.length];
    this.nextThunderSegIdx++;

    const start = chain.lastAnchor;
    const end = this.thunderTmpNext;
    const steps = seg.stepCount;
    const forkCount = 4;
    const forkSteps = 4;

    const coreArr = (seg.coreRibbon.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
    const auraArr = (seg.auraRibbon.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
    const forkArr = (seg.forkRibbon.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
    const sparkArr = (seg.sparkLine.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
    const pathPts = seg.pathPoints;
    forkArr.fill(0);
    sparkArr.fill(0);

    // Build two orthogonal cross-section axes so the lightning ribbon looks volumetric from ANY 360° angle
    const dist = Math.max(4, start.distanceTo(end));
    const boltDir = _vecTmpA.subVectors(end, start).normalize();
    const perp1 = _vecTmpB.set(0, 1, 0).cross(boltDir);
    if (perp1.lengthSq() < 0.01) perp1.set(1, 0, 0);
    perp1.normalize();
    const perp2 = this.thunderTmpPerp2.crossVectors(boltDir, perp1).normalize();

    let vCursor = 0;
    const pushSpark = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
      if (vCursor + 2 > 128) return;
      const o = vCursor * 3;
      sparkArr[o] = ax;
      sparkArr[o + 1] = ay;
      sparkArr[o + 2] = az;
      sparkArr[o + 3] = bx;
      sparkArr[o + 4] = by;
      sparkArr[o + 5] = bz;
      vCursor += 2;
    };

    const prev = this.thunderTmpPrev.copy(start);
    const cur = this.thunderTmpCur;

    // Seed endpoint 0
    pathPts[0] = start.x;
    pathPts[1] = start.y;
    pathPts[2] = start.z;
    coreArr[0] = start.x;
    coreArr[1] = start.y;
    coreArr[2] = start.z;
    coreArr[3] = start.x;
    coreArr[4] = start.y;
    coreArr[5] = start.z;
    auraArr[0] = start.x;
    auraArr[1] = start.y;
    auraArr[2] = start.z;
    auraArr[3] = start.x;
    auraArr[4] = start.y;
    auraArr[5] = start.z;

    // Sharp multi-frequency jagged lightning spine (macro kink + high-voltage micro crackle)
    let kink1 = 0;
    let kink2 = 0;
    const macroScale = Math.min(8.5, dist * 0.14);
    let usedForks = 0;

    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      cur.lerpVectors(start, end, t);
      if (i < steps) {
        const env = Math.sin(t * Math.PI);
        kink1 = kink1 * 0.42 + (Math.random() - 0.5) * macroScale * env;
        kink2 = kink2 * 0.42 + (Math.random() - 0.5) * macroScale * env;
        // Occasional sharp lightning elbow snap
        if (Math.random() < 0.28) {
          kink1 += (Math.random() < 0.5 ? -1 : 1) * macroScale * 0.55 * env;
        }
        cur.x += perp1.x * kink1 + perp2.x * kink2;
        cur.y += perp1.y * kink1 + perp2.y * kink2;
        cur.z += perp1.z * kink1 + perp2.z * kink2;
      }

      const pOff = i * 3;
      pathPts[pOff] = cur.x;
      pathPts[pOff + 1] = cur.y;
      pathPts[pOff + 2] = cur.z;

      pushSpark(prev.x, prev.y, prev.z, cur.x, cur.y, cur.z);

      const widthEnv = Math.sin(t * Math.PI) * 0.75 + 0.25;
      const coreHalfW = widthEnv * 0.72 + 0.16;
      const auraHalfW = widthEnv * 1.95 + 0.38;
      const rOff = i * 6;
      coreArr[rOff] = cur.x - perp1.x * coreHalfW;
      coreArr[rOff + 1] = cur.y - perp1.y * coreHalfW;
      coreArr[rOff + 2] = cur.z - perp1.z * coreHalfW;
      coreArr[rOff + 3] = cur.x + perp1.x * coreHalfW;
      coreArr[rOff + 4] = cur.y + perp1.y * coreHalfW;
      coreArr[rOff + 5] = cur.z + perp1.z * coreHalfW;

      auraArr[rOff] = cur.x - perp2.x * auraHalfW;
      auraArr[rOff + 1] = cur.y - perp2.y * auraHalfW;
      auraArr[rOff + 2] = cur.z - perp2.z * auraHalfW;
      auraArr[rOff + 3] = cur.x + perp2.x * auraHalfW;
      auraArr[rOff + 4] = cur.y + perp2.y * auraHalfW;
      auraArr[rOff + 5] = cur.z + perp2.z * auraHalfW;

      // Build 3D volumetric jagged lightning forks branching off the main bolt
      if (usedForks < forkCount && i >= 3 && i <= steps - 3 && (Math.random() < 0.34 || i === steps - 4)) {
        const fBase = usedForks * (forkSteps + 1) * 6;
        const forkLen = 8 + Math.random() * 14;
        const sideA = (Math.random() - 0.5) * 2.0;
        const sideB = (Math.random() - 0.5) * 2.0;
        this.thunderTmpForkA.copy(cur);
        this.thunderTmpForkB
          .copy(cur)
          .addScaledVector(boltDir, forkLen * 0.6)
          .addScaledVector(perp1, sideA * forkLen * 0.55)
          .addScaledVector(perp2, sideB * forkLen * 0.55);

        for (let fs = 0; fs <= forkSteps; fs++) {
          const ft = fs / forkSteps;
          const fx = THREE.MathUtils.lerp(this.thunderTmpForkA.x, this.thunderTmpForkB.x, ft) +
            (fs > 0 && fs < forkSteps ? (Math.random() - 0.5) * 2.8 : 0);
          const fy = THREE.MathUtils.lerp(this.thunderTmpForkA.y, this.thunderTmpForkB.y, ft) +
            (fs > 0 && fs < forkSteps ? (Math.random() - 0.5) * 2.8 : 0);
          const fz = THREE.MathUtils.lerp(this.thunderTmpForkA.z, this.thunderTmpForkB.z, ft) +
            (fs > 0 && fs < forkSteps ? (Math.random() - 0.5) * 2.8 : 0);
          const fw = (1.0 - ft * 0.85) * 0.42;
          const fo = fBase + fs * 6;
          forkArr[fo] = fx - perp2.x * fw;
          forkArr[fo + 1] = fy - perp2.y * fw;
          forkArr[fo + 2] = fz - perp2.z * fw;
          forkArr[fo + 3] = fx + perp2.x * fw;
          forkArr[fo + 4] = fy + perp2.y * fw;
          forkArr[fo + 5] = fz + perp2.z * fw;
        }
        usedForks++;
      }

      // Fine high-voltage crackling filaments
      if (i > 1 && i < steps - 1 && Math.random() < 0.42) {
        const fx = (Math.random() - 0.5) * 12;
        const fy = (Math.random() - 0.5) * 12;
        const fz = (Math.random() - 0.5) * 12;
        pushSpark(cur.x, cur.y, cur.z, cur.x + fx * 0.52, cur.y + fy * 0.52, cur.z + fz * 0.52);
        pushSpark(cur.x + fx * 0.52, cur.y + fy * 0.52, cur.z + fz * 0.52, cur.x + fx, cur.y + fy, cur.z + fz);
      }

      prev.copy(cur);
    }

    // Impact starburst electric discharge rays radiating from the hit building wall
    for (let ray = 0; ray < 8; ray++) {
      const ang = (ray / 8) * Math.PI * 2 + Math.random() * 0.45;
      const rLen = 5.5 + Math.random() * 7.5;
      const mx = end.x + (perp1.x * Math.cos(ang) + perp2.x * Math.sin(ang)) * rLen * 0.5 - boltDir.x * 2.0;
      const my = end.y + (perp1.y * Math.cos(ang) + perp2.y * Math.sin(ang)) * rLen * 0.5 - boltDir.y * 2.0;
      const mz = end.z + (perp1.z * Math.cos(ang) + perp2.z * Math.sin(ang)) * rLen * 0.5 - boltDir.z * 2.0;
      const ex = end.x + (perp1.x * Math.cos(ang) + perp2.x * Math.sin(ang)) * rLen - boltDir.x * 3.5;
      const ey = end.y + (perp1.y * Math.cos(ang) + perp2.y * Math.sin(ang)) * rLen - boltDir.y * 3.5;
      const ez = end.z + (perp1.z * Math.cos(ang) + perp2.z * Math.sin(ang)) * rLen - boltDir.z * 3.5;
      pushSpark(end.x, end.y, end.z, mx, my, mz);
      pushSpark(mx, my, mz, ex, ey, ez);
    }

    (seg.coreRibbon.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (seg.auraRibbon.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (seg.forkRibbon.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (seg.sparkLine.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    // Apply this chain's electric color palette
    seg.coreMat.color.setHex(chain.coreColorHex);
    seg.auraMat.color.setHex(chain.auraColorHex);
    seg.forkMat.color.setHex(chain.sparkColorHex);
    seg.sparkMat.color.setHex(chain.sparkColorHex);
    seg.cometMat.color.setHex(chain.coreColorHex);
    (seg.impactMat.uniforms.uColor.value as THREE.Color).setHex(chain.impactColorHex);

    // Start draw range at first segment so the bolt zips visibly across the chasm at blazing speed!
    seg.coreRibbon.geometry.setDrawRange(0, 6);
    seg.auraRibbon.geometry.setDrawRange(0, 6);
    seg.coreRibbon.visible = true;
    seg.auraRibbon.visible = true;
    seg.forkRibbon.visible = false;
    seg.sparkLine.visible = false;

    seg.cometHead.position.copy(start);
    seg.cometHead.lookAt(end);
    seg.cometHead.scale.setScalar(1.35);
    seg.cometHead.visible = true;
    seg.cometMat.opacity = 1.0;

    seg.impactPos.copy(end);
    seg.impactColorHex = chain.impactColorHex;
    seg.impactRing.position.copy(end);
    seg.impactRing.lookAt(start);
    seg.impactRing.scale.setScalar(4.0);
    seg.impactRing.visible = false;
    seg.impactMat.uniforms.uProgress.value = 0;

    seg.travelDuration = 0.052 + Math.random() * 0.028; // 52–80ms blazing lightning zip!
    seg.impactTriggered = false;
    seg.age = 0;
    seg.duration = 0.48 + Math.random() * 0.22;
    seg.active = true;

    // Chain next bounce immediately from this building impact point!
    chain.lastAnchor.copy(end);
  }

  private buildWisteriaPetals(): void {
    const count = 300;
    const petalGeo = buildWisteriaPetalGeometry();
    this.disposableGeos.push(petalGeo);

    const petalMat = new THREE.MeshStandardMaterial({
      color: 0xdcb4ff,
      emissive: new THREE.Color(0x9a56e8),
      emissiveIntensity: 1.55,
      roughness: 0.4,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    this.disposableMats.push(petalMat);

    this.petalMesh = new THREE.InstancedMesh(petalGeo, petalMat, count);
    this.petalMesh.frustumCulled = false;

    for (let i = 0; i < count; i++) {
      const isOuter = i >= Math.floor(count * 0.45);
      const ang = isOuter ? Math.random() * Math.PI * 2 : -0.7 + (Math.random() - 0.5) * 1.9;
      const radius = isOuter ? 50 + Math.random() * 165 : 15 + Math.random() * 28;
      const basePos = new THREE.Vector3(
        Math.cos(ang) * radius,
        isOuter ? -36 + Math.random() * 105 : 6 + Math.random() * 44,
        Math.sin(ang) * radius,
      );
      this.petals.push({
        basePos,
        rot: new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI),
        rotSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * 1.6,
          (Math.random() - 0.5) * 1.6,
          (Math.random() - 0.5) * 1.6,
        ),
        driftPhase: Math.random() * Math.PI * 2,
        driftSpeed: 0.4 + Math.random() * 0.65,
        scale: (isOuter ? 0.9 : 0.55) + Math.random() * 0.85,
      });

      const tint = new THREE.Color().setHSL(0.76 + (Math.random() - 0.5) * 0.06, 0.72, 0.72 + Math.random() * 0.18);
      this.petalMesh.setColorAt(i, tint);
    }
    if (this.petalMesh.instanceColor) this.petalMesh.instanceColor.needsUpdate = true;
    this.group.add(this.petalMesh);
  }

  /**
   * 7. Insect Breathing (Trùng Trụ — Shinobu Kocho):
   *    72 glowing violet-cyan morpho butterflies dancing in helical streams across the chasm
   */
  private buildInsectButterflies(): void {
    const count = 72;
    const geo = buildButterflyGeometry();
    this.disposableGeos.push(geo);

    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.disposableMats.push(mat);

    this.butterflyMesh = new THREE.InstancedMesh(geo, mat, count);
    this.butterflyMesh.frustumCulled = false;
    this.butterflyMesh.renderOrder = 5;

    const palette = [0xc084fc, 0x38bdf8, 0xe879f9, 0xa855f7, 0x67e8f9];
    const tmpCol = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const isOuter = i >= Math.floor(count * 0.4);
      this.butterflies.push({
        orbitRadius: isOuter ? 48 + Math.random() * 158 : 9 + Math.random() * 24,
        orbitSpeed: (Math.random() > 0.5 ? 1 : -1) * (isOuter ? 0.08 + Math.random() * 0.14 : 0.28 + Math.random() * 0.42),
        angle: (i / count) * Math.PI * 2 + Math.random() * 0.4,
        baseY: isOuter ? -34 + Math.random() * 96 : -6 + Math.random() * 34,
        yAmp: 2.2 + Math.random() * 4.5,
        flapSpeed: 10.5 + Math.random() * 5.5,
        phase: Math.random() * Math.PI * 2,
        scale: (isOuter ? 1.1 : 0.7) + Math.random() * 0.95,
      });
      tmpCol.setHex(palette[i % palette.length]);
      this.butterflyMesh.setColorAt(i, tmpCol);
    }
    if (this.butterflyMesh.instanceColor) this.butterflyMesh.instanceColor.needsUpdate = true;
    this.group.add(this.butterflyMesh);
  }

  /**
   * 8. Stone Breathing (Nham Trụ — Gyomei Himejima):
   *    Orbiting fractured basalt monolith shards + periodic golden tectonic shockwave ring
   */
  private buildStoneBreathing(): void {
    const count = 36;
    const shardGeo = new THREE.OctahedronGeometry(0.75, 0);
    this.disposableGeos.push(shardGeo);

    const shardMat = new THREE.MeshStandardMaterial({
      color: 0x5c4a38,
      emissive: new THREE.Color(0xd97706),
      emissiveIntensity: 0.65,
      roughness: 0.84,
      metalness: 0.15,
    });
    this.disposableMats.push(shardMat);

    this.stoneShardMesh = new THREE.InstancedMesh(shardGeo, shardMat, count);
    this.stoneShardMesh.frustumCulled = false;

    for (let i = 0; i < count; i++) {
      const isOuter = i >= Math.floor(count * 0.45);
      const scaleMult = isOuter ? 1.45 : 1.0;
      this.stoneShards.push({
        angle: (i / count) * Math.PI * 2,
        radius: isOuter ? 55 + Math.random() * 140 : 14 + Math.random() * 14,
        speed: isOuter ? 0.07 + Math.random() * 0.09 : 0.22 + Math.random() * 0.25,
        baseY: isOuter ? -36 + Math.random() * 68 : -22 + (Math.random() - 0.5) * 16,
        rot: new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI),
        rotSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * 1.4,
          (Math.random() - 0.5) * 1.4,
          (Math.random() - 0.5) * 1.4,
        ),
        scale: new THREE.Vector3(
          (0.55 + Math.random() * 0.9) * scaleMult,
          (0.45 + Math.random() * 1.2) * scaleMult,
          (0.55 + Math.random() * 0.9) * scaleMult,
        ),
      });
    }
    this.group.add(this.stoneShardMesh);

    const ringGeo = new THREE.RingGeometry(0.82, 1.0, 48);
    ringGeo.rotateX(-Math.PI * 0.5);
    this.disposableGeos.push(ringGeo);

    this.stoneRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.disposableMats.push(this.stoneRingMat);

    this.stoneRingMesh = new THREE.Mesh(ringGeo, this.stoneRingMat);
    this.stoneRingMesh.position.set(0, -16, 4);
    this.stoneRingMesh.renderOrder = 4;
    this.group.add(this.stoneRingMesh);
  }

  /**
   * 9. Sound Breathing (Âm Trụ — Tengen Uzui):
   *    Periodic flamboyant prismatic diamond-sparkle fireworks bursts in mid-air
   */
  private buildSoundBreathing(): void {
    const count = 96;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    this.soundBurstDirs = new Float32Array(count * 3);

    const palette = [
      new THREE.Color(0xf43f5e),
      new THREE.Color(0xfbbf24),
      new THREE.Color(0x22d3ee),
      new THREE.Color(0xf0abfc),
      new THREE.Color(0xffffff),
    ];

    for (let i = 0; i < count; i++) {
      // Uniform spherical burst directions
      const theta = Math.random() * Math.PI * 2;
      const cosPhi = 2 * Math.random() - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      const speed = 7.0 + Math.random() * 14.0;
      this.soundBurstDirs[i * 3] = sinPhi * Math.cos(theta) * speed;
      this.soundBurstDirs[i * 3 + 1] = cosPhi * speed;
      this.soundBurstDirs[i * 3 + 2] = sinPhi * Math.sin(theta) * speed;

      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      sizes[i] = 0.7 + Math.random() * 1.1;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.disposableGeos.push(geo);

    this.soundBurstMat = new THREE.ShaderMaterial({
      vertexShader: SOUND_BURST_VERTEX,
      fragmentShader: SOUND_BURST_FRAGMENT,
      uniforms: {
        uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1 },
        uScale: { value: 1.0 },
        uOpacity: { value: 0.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.disposableMats.push(this.soundBurstMat);

    this.soundBurstPoints = new THREE.Points(geo, this.soundBurstMat);
    this.soundBurstPoints.frustumCulled = false;
    this.soundBurstPoints.renderOrder = 6;
    this.group.add(this.soundBurstPoints);
  }

  private triggerSoundBurst(): void {
    const ang = Math.random() * Math.PI * 2;
    const dist = 12 + Math.random() * 24;
    this.soundBurstOrigin.set(
      this.combatAnchor.x + Math.cos(ang) * dist,
      THREE.MathUtils.clamp(this.combatAnchor.y + (Math.random() - 0.5) * 28, -75, 75),
      this.combatAnchor.z + Math.sin(ang) * dist,
    );
    this.soundBurstAge = 0;
  }

  /**
   * 10. Moon Breathing Crescent Blades (Nguyệt Nha — Kokushibo):
   *     48 spinning razor-sharp golden-violet crescent moon blades orbiting the chasm
   */
  private buildMoonCrescents(): void {
    const count = 48;
    const geo = buildCrescentMoonGeometry();
    this.disposableGeos.push(geo);

    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.disposableMats.push(mat);

    this.crescentMesh = new THREE.InstancedMesh(geo, mat, count);
    this.crescentMesh.frustumCulled = false;
    this.crescentMesh.renderOrder = 5;

    const palette = [0xfef08a, 0xe9d5ff, 0xc084fc, 0xfde047];
    const tmpCol = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const isOuter = i >= Math.floor(count * 0.45);
      this.crescents.push({
        angle: (i / count) * Math.PI * 2,
        radius: isOuter ? 52 + Math.random() * 158 : 12 + Math.random() * 24,
        speed: (Math.random() > 0.5 ? 1 : -1) * (isOuter ? 0.12 + Math.random() * 0.18 : 0.45 + Math.random() * 0.55),
        baseY: isOuter ? -36 + Math.random() * 94 : -12 + Math.random() * 44,
        yAmp: 3.0 + Math.random() * 5.0,
        spinSpeed: 4.5 + Math.random() * 5.0,
        phase: Math.random() * Math.PI * 2,
        scale: (isOuter ? 1.45 : 0.9) + Math.random() * 1.4,
      });
      tmpCol.setHex(palette[i % palette.length]);
      this.crescentMesh.setColorAt(i, tmpCol);
    }
    if (this.crescentMesh.instanceColor) this.crescentMesh.instanceColor.needsUpdate = true;
    this.group.add(this.crescentMesh);
  }

  /**
   * 11. Destructive Death: Compass Needle (Huyết Quỷ Thuật: La Bàn Phá Hoại — Akaza):
   *     Intermittent canon 12-point crystalline snowflake mandala + radial Air Type / Disorder shockwave blasts
   */
  private buildCompassNeedle(): void {
    const geo = new THREE.PlaneGeometry(36, 36, 1, 1);
    geo.rotateX(-Math.PI * 0.5);
    this.disposableGeos.push(geo);

    this.compassMat = new THREE.ShaderMaterial({
      vertexShader: BREATHING_RIBBON_VERTEX,
      fragmentShader: COMPASS_NEEDLE_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uAlpha: { value: 0.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.disposableMats.push(this.compassMat);

    this.compassMesh = new THREE.Mesh(geo, this.compassMat);
    this.compassMesh.position.set(0, 1.4, 4);
    this.compassMesh.visible = false;
    this.compassMesh.renderOrder = 4;
    this.group.add(this.compassMesh);

    // Radial compressed-air shockwave blasts (Không Thức / Loạn Thức) fired in all 3D directions
    const blastCount = 24;
    const blastGeo = new THREE.TorusGeometry(0.95, 0.22, 6, 16);
    this.disposableGeos.push(blastGeo);

    const blastMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposableMats.push(blastMat);

    this.akazaBlastMesh = new THREE.InstancedMesh(blastGeo, blastMat, blastCount);
    this.akazaBlastMesh.frustumCulled = false;
    this.akazaBlastMesh.renderOrder = 5;

    for (let i = 0; i < blastCount; i++) {
      this.akazaBlasts.push({
        origin: new THREE.Vector3(),
        dir: new THREE.Vector3(1, 0, 0),
        speed: 32,
        age: 99,
        maxAge: 1.0,
        scale: 1,
        active: false,
      });
      _matP.makeScale(0, 0, 0);
      this.akazaBlastMesh.setMatrixAt(i, _matP);
    }
    this.akazaBlastMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.akazaBlastMesh);
  }

  private triggerCompassManifest(): void {
    // Manifest Akaza's snowflake compass intermittently near the player's current castle sector
    const ang = Math.random() * Math.PI * 2;
    const dist = 6 + Math.random() * 20;
    this.compassMesh.position.set(
      this.combatAnchor.x + Math.cos(ang) * dist,
      THREE.MathUtils.clamp(this.combatAnchor.y - 6 + Math.random() * 18, -75, 75),
      this.combatAnchor.z + Math.sin(ang) * dist,
    );
    this.compassMesh.visible = true;
    this.compassActiveAge = 0;
    this.compassDuration = 4.6 + Math.random() * 1.8;
    this.compassBlastCooldown = 0.45;
  }

  private fireAkazaShockwaveVolley(): void {
    // Launch 6–8 compressed-air shockwave fists radially in all 3D directions from Compass center
    const origin = this.compassMesh.position;
    let launched = 0;
    const volleySize = 7;
    for (let i = 0; i < this.akazaBlasts.length && launched < volleySize; i++) {
      const b = this.akazaBlasts[i];
      if (b.active) continue;
      const theta = (launched / volleySize) * Math.PI * 2 + Math.random() * 0.45;
      const elev = (Math.random() - 0.35) * 0.95;
      b.origin.copy(origin);
      b.dir.set(
        Math.cos(elev) * Math.cos(theta),
        Math.sin(elev),
        Math.cos(elev) * Math.sin(theta),
      ).normalize();
      b.speed = 28 + Math.random() * 18;
      b.age = 0;
      b.maxAge = 0.78 + Math.random() * 0.32;
      b.scale = 1.0 + Math.random() * 0.9;
      b.active = true;
      launched++;
    }
  }

  /**
   * 12b. Supersonic Invisible Duel Clash Ripples (gợn sóng tròn giao chiến tốc độ không thể theo dõi):
   *      Pool of 8 crisp circular sonic shockwave rings popping in rapid zigzag chains through mid-air
   */
  private buildClashRipples(): void {
    const geo = new THREE.PlaneGeometry(1, 1, 1, 1);
    this.disposableGeos.push(geo);

    const clashColors = [0xfff0c2, 0x7dd3fc, 0xf472b6, 0xc084fc, 0x34d399, 0xfbbf24];
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: BREATHING_RIBBON_VERTEX,
        fragmentShader: CLASH_RIPPLE_FRAGMENT,
        uniforms: {
          uProgress: { value: 1.0 },
          uColor: { value: new THREE.Color(clashColors[i % clashColors.length]) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      this.disposableMats.push(mat);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 6;
      this.group.add(mesh);

      this.clashRipples.push({
        mesh,
        mat,
        age: 99,
        duration: 0.52,
        maxScale: 16,
        active: false,
      });
    }
  }

  private spawnClashRipple(pos: THREE.Vector3): void {
    const slot = this.clashRipples[this.clashNextIdx % this.clashRipples.length];
    this.clashNextIdx += 1;
    slot.mesh.position.copy(pos);
    slot.mesh.rotation.set(
      (Math.random() - 0.5) * Math.PI,
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * Math.PI,
    );
    slot.mesh.visible = true;
    slot.age = 0;
    slot.duration = 0.42 + Math.random() * 0.24;
    slot.maxScale = 12 + Math.random() * 14;
    slot.active = true;
  }

  /**
   * 12. Cryokinesis Ice Lotuses (Băng Tinh Liên Hoa — Douma):
   *     48 glistening frosted diamond ice-lotus shards blooming in the upper-east chasm
   */
  private buildIceLotuses(): void {
    const count = 48;
    const geo = new THREE.OctahedronGeometry(0.68, 0);
    geo.scale(0.72, 1.45, 0.72);
    this.disposableGeos.push(geo);

    const mat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: new THREE.Color(0x0ea5e9),
      emissiveIntensity: 1.35,
      roughness: 0.22,
      metalness: 0.12,
      transparent: true,
      opacity: 0.88,
    });
    this.disposableMats.push(mat);

    this.iceLotusMesh = new THREE.InstancedMesh(geo, mat, count);
    this.iceLotusMesh.frustumCulled = false;

    const palette = [0xbae6fd, 0x38bdf8, 0xe0f2fe, 0x7dd3fc];
    const tmpCol = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const isOuter = i >= Math.floor(count * 0.45);
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const r = isOuter ? 55 + Math.random() * 150 : 10 + Math.random() * 24;
      this.iceLotuses.push({
        basePos: new THREE.Vector3(
          Math.cos(ang) * r + (isOuter ? 0 : 8),
          isOuter ? -28 + Math.random() * 92 : 8 + Math.random() * 34,
          Math.sin(ang) * r + (isOuter ? 0 : 4),
        ),
        rotSpeed: 0.6 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2,
        scale: (isOuter ? 1.15 : 0.65) + Math.random() * 1.15,
      });
      tmpCol.setHex(palette[i % palette.length]);
      this.iceLotusMesh.setColorAt(i, tmpCol);
    }
    if (this.iceLotusMesh.instanceColor) this.iceLotusMesh.instanceColor.needsUpdate = true;
    this.group.add(this.iceLotusMesh);
  }

  public setEnabled(enabled: boolean): void {
    this.group.visible = enabled;
  }

  private ambientFxAccum = 0.05;

  public update(dt: number, elapsed: number, localCamPos?: THREE.Vector3): void {
    if (!this.group.visible) return;

    // Clamp camera-anchored dynamic combat center inside the playable rings (r <= 235, y in [-220, 220])
    if (localCamPos) {
      const rSq = localCamPos.x * localCamPos.x + localCamPos.z * localCamPos.z;
      const maxR = 235;
      if (rSq > maxR * maxR) {
        const s = maxR / Math.sqrt(rSq);
        this.combatAnchor.set(localCamPos.x * s, THREE.MathUtils.clamp(localCamPos.y, -220, 220), localCamPos.z * s);
      } else {
        this.combatAnchor.set(localCamPos.x, THREE.MathUtils.clamp(localCamPos.y, -220, 220), localCamPos.z);
      }
    } else {
      this.combatAnchor.set(0, 12, 0);
    }

    // 1. Update all Hashira Breathing calligraphic slash ribbons + 1-draw-call Sumi-e inertial splash particles
    for (let i = 0; i < this.ribbonMats.length; i++) {
      this.ribbonMats[i].uniforms.uTime.value = elapsed;
    }
    if (this.ribbonSplashMesh && this.ribbonSplashParticles.length > 0) {
      for (let i = 0; i < this.ribbonSplashParticles.length; i++) {
        const sp = this.ribbonSplashParticles[i];
        const life = (elapsed * 1.35 + sp.phase) % 1.0;
        const rawCycle = (elapsed * sp.speed + sp.offset) % 1.0;
        const headU = Math.pow(rawCycle, 0.62);
        const sampleU = ((headU - life * 0.16) % 1.0 + 1.0) % 1.0;
        sp.curve.getPointAt(sampleU, _posP);
        // Inertial outward fling + crisp scale-to-zero decay (zero soft-sprite fade!)
        const fling = Math.pow(life, 0.65);
        _posP.addScaledVector(sp.radialOffset, fling);
        const sc = sp.maxScale * (1.0 - life * life);
        _eulerP.set(elapsed * 2.2 + i, elapsed * 3.1 + i * 0.5, elapsed * 1.8);
        _quatP.setFromEuler(_eulerP);
        _scaleP.setScalar(Math.max(0.0001, sc));
        _matP.compose(_posP, _quatP, _scaleP);
        this.ribbonSplashMesh.setMatrixAt(i, _matP);
      }
      this.ribbonSplashMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. High-Speed Multi-Chain Lightning Ricochet (Sét phóng nhanh nảy giữa các tòa nhà)
    for (let c = 0; c < this.thunderChains.length; c++) {
      const chain = this.thunderChains[c];
      if (chain.bouncesRemaining > 0) {
        chain.bounceCooldown -= dt;
        if (chain.bounceCooldown <= 0) {
          this.fireNextThunderBounce(chain);
          chain.bouncesRemaining--;
          chain.bounceCooldown = 0.052 + Math.random() * 0.032; // Rapid-fire building-to-building bounce!
        }
      } else {
        chain.sequenceTimer -= dt;
        if (chain.sequenceTimer <= 0) {
          this.startThunderRicochetSequence(chain);
          chain.sequenceTimer = 0.75 + Math.random() * 1.45;
        }
      }
    }

    for (let i = 0; i < this.thunderSegments.length; i++) {
      const seg = this.thunderSegments[i];
      if (!seg.active) continue;
      seg.age += dt;
      const p = seg.age / seg.duration;
      if (p >= 1.0) {
        seg.active = false;
        seg.coreRibbon.visible = false;
        seg.auraRibbon.visible = false;
        seg.forkRibbon.visible = false;
        seg.sparkLine.visible = false;
        seg.cometHead.visible = false;
        seg.impactRing.visible = false;
        continue;
      }

      // Progressive blazing-fast zip along the jagged path from building A -> building B
      const travelP = Math.min(1.0, seg.age / seg.travelDuration);
      const activeSteps = Math.max(1, Math.ceil(travelP * seg.stepCount));
      const drawIdxCount = activeSteps * 6;
      seg.coreRibbon.geometry.setDrawRange(0, drawIdxCount);
      seg.auraRibbon.geometry.setDrawRange(0, drawIdxCount);

      if (travelP < 1.0) {
        const fIdx = travelP * seg.stepCount;
        const idx0 = Math.min(seg.stepCount - 1, Math.floor(fIdx));
        const idx1 = Math.min(seg.stepCount, idx0 + 1);
        const frac = fIdx - idx0;
        const o0 = idx0 * 3;
        const o1 = idx1 * 3;
        this.thunderTmpHeadA.set(seg.pathPoints[o0], seg.pathPoints[o0 + 1], seg.pathPoints[o0 + 2]);
        this.thunderTmpHeadB.set(seg.pathPoints[o1], seg.pathPoints[o1 + 1], seg.pathPoints[o1 + 2]);
        seg.cometHead.position.lerpVectors(this.thunderTmpHeadA, this.thunderTmpHeadB, frac);
        seg.cometHead.lookAt(this.thunderTmpHeadB);
        seg.cometHead.scale.setScalar(1.3 + Math.sin(elapsed * 90 + i) * 0.25);
        seg.cometHead.visible = true;
        seg.cometMat.opacity = 1.0;
      } else {
        seg.cometHead.visible = false;
        if (!seg.impactTriggered) {
          seg.impactTriggered = true;
          seg.forkRibbon.visible = true;
          seg.sparkLine.visible = true;
          seg.impactRing.visible = true;
          this.thunderLight.position.copy(seg.impactPos);
          this.thunderLight.color.setHex(seg.impactColorHex);
          this.thunderLightFlash = 1.0;
          if (this.splashPool.length > 0) {
            const splash = this.splashPool[this.nextSplashIdx % this.splashPool.length];
            this.nextSplashIdx++;
            const preset: SplashPresetName =
              seg.impactColorHex === 0x38f2ff ? 'WATER_INK' : 'ENERGY_SPARK';
            splash.trigger(seg.impactPos, null, { speedScale: 1.15, scale: 1.4, preset });
          }
        }
      }

      const afterAge = Math.max(0, seg.age - seg.travelDuration);
      const afterNorm = afterAge / Math.max(0.08, seg.duration - seg.travelDuration);
      const fade = travelP < 1.0 ? 1.0 : Math.pow(1.0 - Math.min(1.0, afterNorm), 1.45);
      const flicker = afterNorm < 0.48 ? (Math.sin(elapsed * 145 + i * 2.7) > -0.3 ? 1.0 : 0.35) : 1.0;
      const op = fade * flicker;
      seg.coreMat.opacity = op;
      seg.auraMat.opacity = op * 0.84;
      seg.forkMat.opacity = op * 0.88;
      seg.sparkMat.opacity = op * 0.95;

      if (seg.impactTriggered) {
        const ringP = Math.min(afterAge / 0.36, 1.0);
        if (ringP < 1.0) {
          seg.impactMat.uniforms.uProgress.value = ringP;
          seg.impactRing.scale.setScalar(4.0 + Math.pow(ringP, 0.58) * 32.0);
        } else if (seg.impactRing.visible) {
          seg.impactRing.visible = false;
        }
      }
    }

    if (this.thunderLightFlash > 0.001) {
      this.thunderLightFlash = Math.max(0, this.thunderLightFlash - dt * 6.5);
      this.thunderLight.intensity = this.thunderLightFlash * 460;
    } else {
      this.thunderLight.intensity = 0;
    }

    for (let i = 0; i < this.splashPool.length; i++) {
      this.splashPool[i].update(dt);
    }

    this.ambientFxAccum += dt;
    const runAmbientTick = this.ambientFxAccum >= 0.033;
    const ambientDt = runAmbientTick ? this.ambientFxAccum : dt;
    if (runAmbientTick) this.ambientFxAccum = 0;

    // 3. Drifting Wisteria Petals (Hoa Tử Đằng — throttled to ~30Hz to halve CPU/GPU instance uploads)
    if (runAmbientTick) {
      for (let i = 0; i < this.petals.length; i++) {
        const p = this.petals[i];
        const t = elapsed * p.driftSpeed + p.driftPhase;
        _posP.set(
          p.basePos.x + Math.sin(t) * 3.2,
          p.basePos.y + Math.cos(t * 0.65) * 2.4 - ((elapsed * 0.65 + p.driftPhase * 3) % 18) + 9,
          p.basePos.z + Math.cos(t * 0.85) * 3.2,
        );
        p.rot.x += p.rotSpeed.x * ambientDt;
        p.rot.y += p.rotSpeed.y * ambientDt;
        p.rot.z += p.rotSpeed.z * ambientDt;
        _quatP.setFromEuler(p.rot);
        _scaleP.setScalar(p.scale);
        _matP.compose(_posP, _quatP, _scaleP);
        this.petalMesh.setMatrixAt(i, _matP);
      }
      this.petalMesh.instanceMatrix.needsUpdate = true;
    }

    // 4. Insect Breathing (Trùng Trụ) glowing morpho butterflies (throttled to ~30Hz with ambient tick)
    if (runAmbientTick) {
      for (let i = 0; i < this.butterflies.length; i++) {
        const b = this.butterflies[i];
        const ang = b.angle + elapsed * b.orbitSpeed;
        const r = b.orbitRadius + Math.sin(elapsed * 0.7 + b.phase) * 2.4;
        _posP.set(
          Math.cos(ang) * r,
          b.baseY + Math.sin(elapsed * 1.1 + b.phase) * b.yAmp,
          Math.sin(ang) * r + 4.0,
        );
        const yaw = -ang + (b.orbitSpeed > 0 ? 0 : Math.PI);
        const flap = 0.55 + 0.45 * Math.abs(Math.sin(elapsed * b.flapSpeed + b.phase));
        _eulerP.set(Math.sin(elapsed * 2.2 + b.phase) * 0.25, yaw, 0);
        _quatP.setFromEuler(_eulerP);
        _scaleP.set(b.scale * flap, b.scale * (0.6 + 0.7 * flap), b.scale);
        _matP.compose(_posP, _quatP, _scaleP);
        this.butterflyMesh.setMatrixAt(i, _matP);
      }
      this.butterflyMesh.instanceMatrix.needsUpdate = true;

      // 5. Stone Breathing (Nham Trụ) orbiting basalt shards
      for (let i = 0; i < this.stoneShards.length; i++) {
        const s = this.stoneShards[i];
        const ang = s.angle + elapsed * s.speed;
        _posP.set(
          Math.cos(ang) * s.radius,
          s.baseY + Math.sin(elapsed * 1.3 + s.angle * 2.0) * 1.8,
          Math.sin(ang) * s.radius + 4.0,
        );
        s.rot.x += s.rotSpeed.x * ambientDt;
        s.rot.y += s.rotSpeed.y * ambientDt;
        s.rot.z += s.rotSpeed.z * ambientDt;
        _quatP.setFromEuler(s.rot);
        _matP.compose(_posP, _quatP, s.scale);
        this.stoneShardMesh.setMatrixAt(i, _matP);
      }
      this.stoneShardMesh.instanceMatrix.needsUpdate = true;
    }

    this.stonePulseTimer -= dt;
    if (this.stonePulseTimer <= 0) {
      this.stonePulse = 0.001;
      this.stonePulseTimer = 4.2 + Math.random() * 2.4;
      this.stoneRingMesh.position.set(
        this.combatAnchor.x + (Math.random() - 0.5) * 18,
        THREE.MathUtils.clamp(this.combatAnchor.y - 12, -80, 75),
        this.combatAnchor.z + (Math.random() - 0.5) * 18,
      );
    }
    if (this.stonePulse > 0) {
      this.stonePulse += dt * 0.75;
      if (this.stonePulse >= 1.0) {
        this.stonePulse = 0;
        this.stoneRingMat.opacity = 0;
      } else {
        const radius = 3.0 + this.stonePulse * 34.0;
        this.stoneRingMesh.scale.setScalar(radius);
        this.stoneRingMat.opacity = (1.0 - this.stonePulse) * 0.65;
      }
    }

    // 6. Sound Breathing (Âm Trụ) flamboyant prismatic starburst fireworks
    this.soundBurstTimer -= dt;
    if (this.soundBurstTimer <= 0) {
      this.triggerSoundBurst();
      this.soundBurstTimer = 2.6 + Math.random() * 2.6;
    }
    const burstDur = 1.45;
    if (this.soundBurstAge < burstDur) {
      this.soundBurstAge += dt;
      const t = Math.min(this.soundBurstAge / burstDur, 1.0);
      const drag = 1.0 - Math.pow(1.0 - t, 2.4);
      const posAttr = this.soundBurstPoints.geometry.attributes.position as THREE.BufferAttribute;
      const posArr = posAttr.array as Float32Array;
      const count = posArr.length / 3;
      const ox = this.soundBurstOrigin.x;
      const oy = this.soundBurstOrigin.y;
      const oz = this.soundBurstOrigin.z;
      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        posArr[i3] = ox + this.soundBurstDirs[i3] * drag;
        posArr[i3 + 1] = oy + this.soundBurstDirs[i3 + 1] * drag - t * t * 3.8;
        posArr[i3 + 2] = oz + this.soundBurstDirs[i3 + 2] * drag;
      }
      posAttr.needsUpdate = true;
      this.soundBurstMat.uniforms.uOpacity.value = Math.sin(t * Math.PI) * (1.0 - t * 0.35);
      this.soundBurstMat.uniforms.uScale.value = 1.15 - t * 0.45;
    } else {
      this.soundBurstMat.uniforms.uOpacity.value = 0;
    }

    // 7. Moon Breathing spinning crescent blades (Nguyệt Nha — throttled to ~30Hz with ambient tick)
    if (runAmbientTick) {
      for (let i = 0; i < this.crescents.length; i++) {
        const c = this.crescents[i];
        const ang = c.angle + elapsed * c.speed;
        _posP.set(
          Math.cos(ang) * c.radius,
          c.baseY + Math.sin(elapsed * 0.9 + c.phase) * c.yAmp,
          Math.sin(ang) * c.radius + 4.0,
        );
        _eulerP.set(elapsed * c.spinSpeed * 0.4 + c.phase, -ang, elapsed * c.spinSpeed);
        _quatP.setFromEuler(_eulerP);
        _scaleP.setScalar(c.scale);
        _matP.compose(_posP, _quatP, _scaleP);
        this.crescentMesh.setMatrixAt(i, _matP);
      }
      this.crescentMesh.instanceMatrix.needsUpdate = true;
    }

    // 8. Intermittent Akaza Compass Needle (La Bàn Phá Hoại) + radial Air Type / Disorder shockwave blasts
    if (this.compassActiveAge < this.compassDuration) {
      this.compassActiveAge += dt;
      const t = this.compassActiveAge / this.compassDuration;
      const fadeIn = Math.min(1, this.compassActiveAge / 0.36);
      const fadeOut = t > 0.8 ? Math.max(0, (1 - t) / 0.2) : 1;
      const scalePop = 0.25 + 0.75 * (1 - Math.pow(1 - fadeIn, 3));
      this.compassMesh.scale.setScalar(scalePop);
      this.compassMesh.rotation.y = elapsed * 0.42;
      this.compassMat.uniforms.uTime.value = elapsed;
      this.compassMat.uniforms.uAlpha.value = fadeIn * fadeOut;

      // Fire radial shockwave blasts intermittently while Compass is active
      this.compassBlastCooldown -= dt;
      if (this.compassBlastCooldown <= 0 && t < 0.78) {
        this.fireAkazaShockwaveVolley();
        this.compassBlastCooldown = 1.15 + Math.random() * 0.65;
      }

      if (this.compassActiveAge >= this.compassDuration) {
        this.compassMesh.visible = false;
        this.compassMat.uniforms.uAlpha.value = 0;
        this.compassTimer = 7.5 + Math.random() * 6.5;
      }
    } else {
      this.compassTimer -= dt;
      if (this.compassTimer <= 0) {
        this.triggerCompassManifest();
      }
    }

    // Update radial Akaza shockwave projectiles
    let anyBlast = false;
    for (let i = 0; i < this.akazaBlasts.length; i++) {
      const b = this.akazaBlasts[i];
      if (!b.active) continue;
      anyBlast = true;
      b.age += dt;
      if (b.age >= b.maxAge) {
        b.active = false;
        _matP.makeScale(0, 0, 0);
        this.akazaBlastMesh.setMatrixAt(i, _matP);
        continue;
      }
      const p = b.age / b.maxAge;
      _posP.copy(b.origin).addScaledVector(b.dir, b.speed * b.age);
      _quatP.setFromUnitVectors(_vecZAxis, b.dir);
      const ringScale = b.scale * (0.65 + p * 2.2) * (1.0 - p * 0.45);
      _scaleP.set(ringScale, ringScale, ringScale * (1.4 - p * 0.6));
      _matP.compose(_posP, _quatP, _scaleP);
      this.akazaBlastMesh.setMatrixAt(i, _matP);
    }
    if (anyBlast) {
      this.akazaBlastMesh.instanceMatrix.needsUpdate = true;
    }

    // 8b. Supersonic Invisible Duel Clash Ripples (rapid zigzag chains of sonic impact rings around player)
    if (this.clashChainRemaining > 0) {
      this.clashStepTimer -= dt;
      if (this.clashStepTimer <= 0) {
        // Jump erratically at untrackable speed around the player's local combat zone
        this.clashCursor.x = THREE.MathUtils.clamp(
          this.clashCursor.x + (Math.random() - 0.5) * 28,
          this.combatAnchor.x - 38,
          this.combatAnchor.x + 38,
        );
        this.clashCursor.y = THREE.MathUtils.clamp(
          this.clashCursor.y + (Math.random() - 0.5) * 24,
          Math.max(-80, this.combatAnchor.y - 28),
          Math.min(80, this.combatAnchor.y + 32),
        );
        this.clashCursor.z = THREE.MathUtils.clamp(
          this.clashCursor.z + (Math.random() - 0.5) * 28,
          this.combatAnchor.z - 38,
          this.combatAnchor.z + 38,
        );
        this.spawnClashRipple(this.clashCursor);
        this.clashChainRemaining -= 1;
        this.clashStepTimer = 0.085 + Math.random() * 0.085;
      }
    } else {
      this.clashBurstTimer -= dt;
      if (this.clashBurstTimer <= 0) {
        this.clashCursor.set(
          this.combatAnchor.x + (Math.random() - 0.5) * 40,
          THREE.MathUtils.clamp(this.combatAnchor.y + (Math.random() - 0.5) * 28, -75, 75),
          this.combatAnchor.z + (Math.random() - 0.5) * 40,
        );
        this.clashChainRemaining = 4 + Math.floor(Math.random() * 4);
        this.clashStepTimer = 0;
        this.clashBurstTimer = 3.0 + Math.random() * 3.4;
      }
    }

    for (let i = 0; i < this.clashRipples.length; i++) {
      const r = this.clashRipples[i];
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.duration) {
        r.active = false;
        r.mesh.visible = false;
        r.mat.uniforms.uProgress.value = 1.0;
        continue;
      }
      const p = r.age / r.duration;
      r.mat.uniforms.uProgress.value = p;
      const sc = 2.0 + Math.pow(p, 0.72) * r.maxScale;
      r.mesh.scale.setScalar(sc);
    }

    // 9. Douma Cryokinesis crystalline ice lotuses (throttled to ~30Hz with ambient tick)
    if (runAmbientTick) {
      for (let i = 0; i < this.iceLotuses.length; i++) {
        const ice = this.iceLotuses[i];
        _posP.set(
          ice.basePos.x + Math.sin(elapsed * 0.6 + ice.phase) * 1.8,
          ice.basePos.y + Math.cos(elapsed * 0.8 + ice.phase) * 2.2,
          ice.basePos.z + Math.cos(elapsed * 0.55 + ice.phase) * 1.8,
        );
        _eulerP.set(Math.sin(elapsed * 0.5 + ice.phase) * 0.35, elapsed * ice.rotSpeed, Math.cos(elapsed * 0.4 + ice.phase) * 0.35);
        _quatP.setFromEuler(_eulerP);
        _scaleP.setScalar(ice.scale);
        _matP.compose(_posP, _quatP, _scaleP);
        this.iceLotusMesh.setMatrixAt(i, _matP);
      }
      this.iceLotusMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    for (let i = 0; i < this.splashPool.length; i++) {
      this.splashPool[i].dispose();
    }
    this.ribbonSplashMesh?.dispose();
    this.petalMesh.dispose();
    this.butterflyMesh.dispose();
    this.stoneShardMesh.dispose();
    this.crescentMesh.dispose();
    this.akazaBlastMesh.dispose();
    this.iceLotusMesh.dispose();
    this.disposableGeos.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
  }
}
