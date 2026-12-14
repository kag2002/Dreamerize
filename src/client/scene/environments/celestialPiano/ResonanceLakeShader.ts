import * as THREE from 'three';
import { KEYBOARD_BOUNDS } from './PianoKeyboardLayout';
import type { LiveMoodColors } from './PianoMoods';

export const MAX_LAKE_RIPPLES = 32;

const LAKE_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

/**
 * Infinite Resonance Mirror Lake Shader (Visual Feast Chapter 2: Effects #11-#20):
 * 32-slot concentric interference ripples + secondary echo rings + 88-key reflections
 * + aurora water silk + starlight glint + liquid gold caustics + bass standing-wave grid
 * + bioluminescent plankton + sub-surface sacred mandala geometry + seamless infinity fade.
 */
const LAKE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  #define MAX_RIPPLES 32

  uniform float uTime;
  uniform float uClimax;
  uniform float uBass;
  uniform float uFeastIntensity;
  uniform vec3 uSkyTop;
  uniform vec3 uSkyHorizon;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform vec3 uRippleDefaultColor;
  uniform vec3 uLeftColor;
  uniform vec3 uRightColor;
  uniform vec3 uGoldColor;
  uniform vec3 uFocusPos;
  uniform vec2 uKeyboardBoundsX;
  uniform sampler2D uKeyGlowTex;

  // vec4(worldX, worldZ, startTime, velocity)
  uniform vec4 uRipples[MAX_RIPPLES];
  uniform vec3 uRippleColors[MAX_RIPPLES];

  varying vec3 vWorldPos;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec3 viewVec = cameraPosition - vWorldPos;
    float camDist = length(viewVec);
    vec3 viewDir = viewVec / max(camDist, 0.0001);

    // Serene liquid-mirror micro-waves + subtle caustic shimmer
    float w1 = valueNoise(vWorldPos.xz * 0.065 + vec2(uTime * 0.14, -uTime * 0.11));
    float w2 = valueNoise(vWorldPos.xz * 0.16 + vec2(-uTime * 0.18, uTime * 0.10));
    float microSlopeX = (w1 - 0.5) * 0.032 + (w2 - 0.5) * 0.016;
    float microSlopeZ = (w2 - 0.5) * 0.032 - (w1 - 0.5) * 0.016;

    // 32-slot GPU concentric interference ripples scaled for the titanic 202.2m water-piano
    vec3 rippleLight = vec3(0.0);
    float rippleWaveHeight = 0.0;
    vec2 rippleGrad = vec2(0.0);

    for (int i = 0; i < MAX_RIPPLES; i++) {
      vec4 rp = uRipples[i];
      float vel = rp.w;
      if (vel <= 0.001) continue;

      float age = uTime - rp.z;
      if (age < 0.0 || age > 5.4) continue;

      vec2 diff = vWorldPos.xz - rp.xy;
      float d = length(diff);

      float radius = 2.2 + age * (25.0 + vel * 11.0);
      float ringDelta = d - radius;
      float ringWidth = 0.85 + age * 0.52;
      float primaryRing = exp(-(ringDelta * ringDelta) / max(0.04, ringWidth * ringWidth));

      float secondRadius = max(0.8, radius - 5.2);
      float secondDelta = d - secondRadius;
      float secondWidth = 0.95 + age * 0.58;
      float secondaryRing = exp(-(secondDelta * secondDelta) / max(0.05, secondWidth * secondWidth)) * 0.5;

      float harmonic = 0.5 + 0.5 * cos(ringDelta * 2.4);
      float env = exp(-age * 0.85) * smoothstep(0.0, 0.06, age) * vel;
      float crest = (primaryRing * (0.72 + 0.28 * harmonic) + secondaryRing) * env;

      vec3 col = mix(uRippleDefaultColor, uRippleColors[i], 0.72);
      rippleLight += col * crest * 1.75;
      rippleWaveHeight += crest;

      if (d > 0.02) {
        rippleGrad += (diff / d) * (-ringDelta / max(0.3, ringWidth)) * primaryRing * env * 0.2;
      }
    }

    vec3 N = normalize(vec3(microSlopeX + rippleGrad.x, 1.0, microSlopeZ + rippleGrad.y));
    float NdotV = clamp(dot(N, viewDir), 0.0, 1.0);
    float fresnel = pow(1.0 - NdotV, 3.3);

    // Sky & climax aurora reflection in the mirror lake
    vec3 reflDir = reflect(-viewDir, N);
    float skyElev = clamp(reflDir.y * 1.4, 0.0, 1.0);
    vec3 skyReflection = mix(uSkyHorizon * 1.24, uSkyTop * 0.88, pow(skyElev, 0.65));

    // Aurora silk reflection across mirror water reacting to musical climax
    float auroraWave = sin(vWorldPos.x * 0.015 + uTime * 0.35 + w1 * 2.6) * cos(vWorldPos.z * 0.012 - uTime * 0.22);
    float auroraBand = smoothstep(0.15, 0.95, auroraWave * 0.5 + 0.5) * exp(-abs(vWorldPos.z + 90.0) * 0.004);
    vec3 auroraTint = mix(uLeftColor, uRightColor, smoothstep(-160.0, 160.0, vWorldPos.x));
    skyReflection += auroraTint * auroraBand * (0.16 + uClimax * 0.42) * (0.4 + 0.6 * uFeastIntensity);

    // Starlight sparkle + bioluminescent plankton shimmer on calm mirror water
    vec2 starCell = floor((vWorldPos.xz + N.xz * 48.0) * 0.14);
    float starHash = hash21(starCell);
    float starSparkle = smoothstep(0.988, 0.999, starHash) * (0.45 + 0.55 * sin(uTime * 2.4 + starHash * 42.0));
    skyReflection += uRippleDefaultColor * starSparkle * (0.38 + 0.65 * fresnel) * (1.0 - smoothstep(60.0, 620.0, camDist));

    // Sub-surface Sacred Symphonic Mandala & Outer Realm Resonance Ring (6.4km world scale)
    float radialDist = length(vWorldPos.xz);
    float ang = atan(vWorldPos.z, vWorldPos.x);
    float mandalaPetal = pow(clamp(cos(ang * 12.0 + uTime * 0.18) * 0.5 + 0.5, 0.0, 1.0), 4.0);
    float mandalaRings = exp(-pow(sin(radialDist * 0.026 - uTime * 0.45) * 4.5, 2.0));
    float mandalaZone = smoothstep(30.0, 110.0, radialDist) * (1.0 - smoothstep(950.0, 2600.0, radialDist));
    float outerHighwayRing = exp(-pow((radialDist - 1920.0) * 0.012, 2.0)) * (0.45 + 0.55 * cos(ang * 8.0));
    vec3 mandalaCol = mix(uLeftColor, uRightColor, 0.5 + 0.5 * sin(ang * 2.0 + uTime * 0.3));
    vec3 sacredFloorGlow = mandalaCol * (mandalaRings * (0.35 + 0.65 * mandalaPetal) * mandalaZone + outerHighwayRing * 0.55)
      * (0.12 + 0.28 * uBass + 0.24 * uClimax) * uFeastIntensity;

    // Liquid Gold Caustic Mesh shimmering subtly around the piano, orchestra & outer musical realms
    float causticRidge = 1.0 - abs(sin(vWorldPos.x * 0.055 + w1 * 3.2 + uTime * 0.4) + cos(vWorldPos.z * 0.055 + w2 * 3.2 - uTime * 0.35)) * 0.5;
    float causticGlow = pow(clamp(causticRidge, 0.0, 1.0), 6.0) * (1.0 - smoothstep(260.0, 2750.0, radialDist));
    sacredFloorGlow += mix(uRippleDefaultColor, uRightColor, 0.45) * causticGlow * (0.13 + 0.22 * uClimax) * uFeastIntensity;

    // Real-time 88-key luminous reflection curtains stretching across the mirror lake
    float keyU = (vWorldPos.x - uKeyboardBoundsX.x) / max(0.001, uKeyboardBoundsX.y - uKeyboardBoundsX.x);
    vec3 keyReflection = vec3(0.0);
    if (keyU >= -0.05 && keyU <= 1.05) {
      float uClamped = clamp(keyU, 0.0, 1.0);
      float perturbU = clamp(uClamped + N.x * 0.015, 0.0, 1.0);
      vec4 kCenter = texture2D(uKeyGlowTex, vec2(perturbU, 0.5));
      vec4 kLeft = texture2D(uKeyGlowTex, vec2(clamp(perturbU - 0.012, 0.0, 1.0), 0.5));
      vec4 kRight = texture2D(uKeyGlowTex, vec2(clamp(perturbU + 0.012, 0.0, 1.0), 0.5));
      vec3 glowRGB = kCenter.rgb * kCenter.a * 0.64 + (kLeft.rgb * kLeft.a + kRight.rgb * kRight.a) * 0.26;

      float distFromBridgeZ = abs(vWorldPos.z);
      float zStreak = exp(-distFromBridgeZ * 0.0095) * smoothstep(0.0, 4.2, distFromBridgeZ + 2.4);
      float shimmer = 0.76 + 0.24 * sin(vWorldPos.z * 0.55 - uTime * 3.2 + w1 * 6.28);
      float xEdgeMask = smoothstep(-0.05, 0.01, keyU) * (1.0 - smoothstep(0.99, 1.05, keyU));
      keyReflection = glowRGB * zStreak * shimmer * xEdgeMask * (1.4 + 1.05 * fresnel);

      // Permanent soft liquid-light aura right under the 202.2m floating water-keyboard
      float ambientAura = exp(-distFromBridgeZ * 0.032) * xEdgeMask;
      vec3 bridgeTint = mix(uLeftColor, uRightColor, uClamped);
      keyReflection += bridgeTint * ambientAura * (0.20 + uClimax * 0.16);
    }

    // Parallax Abyssal Floor beneath y = 0 (optical ray refraction offset to depth y = -5.2)
    vec2 refractShift = -viewDir.xz / max(viewDir.y, 0.22) * 5.2;
    vec2 abyssXZ = vWorldPos.xz + refractShift + N.xz * 12.0;
    float abyssR = length(abyssXZ);
    float abyssAng = atan(abyssXZ.y, abyssXZ.x);

    // Sunken starfield clusters gleaming deep beneath the glass lake
    vec2 deepStarCell = floor(abyssXZ * 0.22);
    float deepStarH = hash21(deepStarCell);
    float deepStar = smoothstep(0.982, 0.998, deepStarH)
      * (0.45 + 0.55 * sin(uTime * 1.9 + deepStarH * 50.0))
      * (1.0 - smoothstep(140.0, 1280.0, camDist));

    // Ancient rotating golden-jade formation runes & abyssal light shafts rising from the deep
    float runeRingA = exp(-pow(sin(abyssR * 0.038 - uTime * 0.22) * 5.2, 2.0));
    float runeSpokes = pow(clamp(cos(abyssAng * 16.0 - uTime * 0.14) * 0.5 + 0.5, 0.0, 1.0), 6.0);
    float abyssShaft = exp(-pow(sin(abyssAng * 8.0 + abyssR * 0.008) * 3.8, 2.0))
      * (1.0 - smoothstep(320.0, 2500.0, abyssR));
    vec3 abyssFloor = mix(uLeftColor, uGoldColor, 0.42) * (runeRingA * (0.35 + 0.65 * runeSpokes) * 0.26)
      + mix(uRightColor, uLeftColor, 0.5) * abyssShaft * 0.14
      + mix(uGoldColor, vec3(0.85, 0.96, 1.0), 0.55) * deepStar * 0.85;
    abyssFloor *= (1.0 - fresnel * 0.68) * (0.65 + 0.35 * uFeastIntensity);

    // Interactive Camera / Explorer Ripples radiating gently wherever the user glides
    float focusDist = length(vWorldPos.xz - uFocusPos.xz);
    float focusWave = fract(focusDist * 0.045 - uTime * 0.65);
    float focusRing = smoothstep(0.18, 0.48, focusWave) * (1.0 - smoothstep(0.48, 0.82, focusWave));
    float focusMask = (1.0 - smoothstep(4.0, 115.0, focusDist)) * smoothstep(0.5, 5.0, focusDist);
    vec3 focusRippleLight = mix(uRightColor, uGoldColor, 0.45) * focusRing * focusMask * 0.42;

    vec3 deepWater = uSkyTop * 0.52 + abyssFloor;
    vec3 waterColor = mix(deepWater, skyReflection, 0.34 + 0.62 * fresnel);
    waterColor += keyReflection + sacredFloorGlow + focusRippleLight;
    waterColor += rippleLight * (0.92 + 0.48 * fresnel);
    waterColor += uRippleDefaultColor * pow(clamp(rippleWaveHeight, 0.0, 1.5), 2.0) * 0.25;

    // Seamless exponential horizon fog (zero visible edge across 7600m mirror lake)
    float fogFactor = 1.0 - exp(-(uFogDensity * camDist) * (uFogDensity * camDist));
    float edgeFade = smoothstep(4800.0, 7400.0, radialDist);
    float totalFog = clamp(max(fogFactor, edgeFade), 0.0, 1.0);

    vec3 finalColor = mix(waterColor, uFogColor, totalFog);

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

/**
 * 360° Celestial Symphony Sky Dome (Visual Feast Chapter 1: Effects #01-#10):
 * Twin-spiral nebula clouds + Climax aurora silk curtains + Twinkling 3D starfield
 * + Quasar zenith beacon + Milky Way river band + Supernova horizon bloom
 * + Eclipse corona halo + Constellation sacred grid.
 */
const SKY_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uClimax;
  uniform float uFeastIntensity;
  uniform vec3 uSkyTop;
  uniform vec3 uSkyHorizon;
  uniform vec3 uFogColor;
  uniform vec3 uLeftColor;
  uniform vec3 uRightColor;
  uniform vec3 uRippleColor;

  varying vec3 vWorldDir;

  float hash31(vec3 p) {
    p = fract(p * vec3(443.897, 441.423, 437.195));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
    float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
    float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
    float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.2, 1.0);

    float skyT = smoothstep(0.0, 0.74, max(0.0, h));
    vec3 col = mix(uFogColor, uSkyTop, pow(skyT, 0.72));

    // Supernova Horizon Bloom
    float horizonGlow = exp(-abs(h) * 7.8);
    col = mix(col, uSkyHorizon * (1.28 + uClimax * 0.34 * uFeastIntensity), horizonGlow * 0.68);

    if (h > 0.015) {
      vec2 skyUv = dir.xz / (h + 0.42);
      float n1 = noise2(skyUv * 1.45 + vec2(uTime * 0.015, -uTime * 0.01));
      float n2 = noise2(skyUv * 3.3 - vec2(uTime * 0.022, uTime * 0.014));
      float nebula = smoothstep(0.28, 0.84, n1 * 0.62 + n2 * 0.38)
        * smoothstep(0.02, 0.32, h) * (1.0 - smoothstep(0.42, 0.98, h));
      vec3 nebulaTint = mix(uLeftColor, uRightColor, smoothstep(-0.65, 0.65, dir.x));
      col += nebulaTint * nebula * (0.28 + uClimax * 0.36) * (0.55 + 0.45 * uFeastIntensity);

      // Sweeping Milky Way Celestial River arching diagonally overhead
      float riverCoord = dir.x * 0.68 + dir.z * 0.42 - (h - 0.45) * 0.72;
      float milkyWay = exp(-riverCoord * riverCoord * 14.0) * smoothstep(0.08, 0.38, h)
        * (0.55 + 0.45 * n2);
      col += mix(uRightColor, uRippleColor, 0.55) * milkyWay * (0.22 + uClimax * 0.22) * uFeastIntensity;

      // Sweeping Celestial Aurora Silk Curtains reacting to musical climax
      float auroraSweep = sin(dir.x * 5.6 + dir.z * 3.1 + uTime * 0.32 + n1 * 3.2);
      float auroraCurtain = pow(clamp(auroraSweep * 0.5 + 0.5, 0.0, 1.0), 3.6)
        * smoothstep(0.05, 0.24, h) * (1.0 - smoothstep(0.38, 0.82, h));
      col += mix(uRightColor, uLeftColor, 0.45 + 0.45 * sin(dir.x * 2.8 - uTime * 0.2))
        * auroraCurtain * (0.22 + uClimax * 0.58) * (0.45 + 0.55 * uFeastIntensity);

      // Eclipse Celestial Corona Halo floating above the grand Pipe Organ (-Z horizon)
      vec3 moonDir = normalize(vec3(0.0, 0.38, -0.925));
      float moonCos = clamp(dot(dir, moonDir), 0.0, 1.0);
      float moonAng = acos(moonCos);
      float eclipseRing = exp(-pow((moonAng - 0.068) * 68.0, 2.0));
      float coronaRays = exp(-abs(moonAng - 0.068) * 14.0)
        * (0.65 + 0.35 * sin(atan(dir.y - 0.38, dir.x) * 16.0 + uTime * 0.6));
      float moonCore = 1.0 - smoothstep(0.052, 0.066, moonAng);
      col = mix(col, uSkyTop * 0.35, moonCore * 0.72 * uFeastIntensity);
      col += mix(uRippleColor, uRightColor, 0.35) * (eclipseRing * 1.45 + coronaRays * (0.35 + uClimax * 0.45)) * uFeastIntensity;

      // Quasar Zenith Starburst Beacon directly above Middle C
      float zenithHalo = pow(clamp(h, 0.0, 1.0), 14.0);
      float zenithSpin = 0.65 + 0.35 * sin(atan(dir.z, dir.x) * 8.0 - uTime * 0.9);
      col += mix(uRippleColor, uLeftColor, 0.4) * zenithHalo * zenithSpin * (0.32 + uClimax * 0.55) * uFeastIntensity;

      // Crisp twinkling procedural stars
      vec3 starGrid = floor(dir * 235.0);
      float sHash = hash31(starGrid);
      if (sHash > 0.984) {
        float twinkle = 0.55 + 0.45 * sin(uTime * (1.8 + fract(sHash * 71.0) * 2.5) + sHash * 90.0);
        float intensity = smoothstep(0.984, 0.999, sHash) * twinkle * smoothstep(0.03, 0.22, h);
        col += mix(vec3(1.0), uRippleColor, 0.42) * intensity * (1.0 + uClimax * 0.35);
      }
    }

    if (h < 0.0) {
      col = mix(col, uFogColor, 1.0 - smoothstep(-0.15, 0.0, h));
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

export interface ResonanceLakeSystem {
  lakeMesh: THREE.Mesh;
  skyMesh: THREE.Mesh;
  emitRipple: (worldX: number, worldZ: number, elapsed: number, velocity: number, color: THREE.Color) => void;
  update: (
    elapsed: number,
    moodColors: LiveMoodColors,
    fogDensity: number,
    climax?: number,
    bass?: number,
    feastIntensity?: number,
    focusPos?: THREE.Vector3,
  ) => void;
  dispose: () => void;
}

export function createResonanceLakeAndSky(
  keyGlowTexture: THREE.DataTexture,
  moodColors: LiveMoodColors,
  initialFogDensity = 0.00095,
): ResonanceLakeSystem {
  const rippleSlots: THREE.Vector4[] = [];
  const rippleColors: THREE.Color[] = [];
  for (let i = 0; i < MAX_LAKE_RIPPLES; i++) {
    rippleSlots.push(new THREE.Vector4(0, 0, -100, 0));
    rippleColors.push(moodColors.ripple.clone());
  }

  let nextSlot = 0;

  const lakeUniforms = {
    uTime: { value: 0 },
    uClimax: { value: 0 },
    uBass: { value: 0 },
    uFeastIntensity: { value: 1.0 },
    uSkyTop: { value: moodColors.skyTop.clone() },
    uSkyHorizon: { value: moodColors.skyHorizon.clone() },
    uFogColor: { value: moodColors.fog.clone() },
    uFogDensity: { value: initialFogDensity },
    uRippleDefaultColor: { value: moodColors.ripple.clone() },
    uLeftColor: { value: moodColors.leftPrimary.clone() },
    uRightColor: { value: moodColors.rightPrimary.clone() },
    uGoldColor: { value: moodColors.accentMetal.clone() },
    uFocusPos: { value: new THREE.Vector3(0, 0, 120) },
    uKeyboardBoundsX: { value: new THREE.Vector2(KEYBOARD_BOUNDS.minX, KEYBOARD_BOUNDS.maxX) },
    uKeyGlowTex: { value: keyGlowTexture },
    uRipples: { value: rippleSlots },
    uRippleColors: { value: rippleColors },
  };

  const lakeGeo = new THREE.CircleGeometry(7600, 128);
  lakeGeo.rotateX(-Math.PI * 0.5);
  const lakeMat = new THREE.ShaderMaterial({
    uniforms: lakeUniforms,
    vertexShader: LAKE_VERTEX_SHADER,
    fragmentShader: LAKE_FRAGMENT_SHADER,
    depthWrite: true,
  });

  const lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
  lakeMesh.name = 'ResonanceMirrorLake';
  lakeMesh.position.y = 0;
  lakeMesh.raycast = () => {};

  const skyUniforms = {
    uTime: { value: 0 },
    uClimax: { value: 0 },
    uFeastIntensity: { value: 1.0 },
    uSkyTop: { value: moodColors.skyTop.clone() },
    uSkyHorizon: { value: moodColors.skyHorizon.clone() },
    uFogColor: { value: moodColors.fog.clone() },
    uLeftColor: { value: moodColors.leftPrimary.clone() },
    uRightColor: { value: moodColors.rightPrimary.clone() },
    uRippleColor: { value: moodColors.ripple.clone() },
  };

  const skyGeo = new THREE.SphereGeometry(9800, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
    side: THREE.BackSide,
    depthWrite: false,
  });

  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.name = 'CelestialNebulaSkyDome';
  skyMesh.frustumCulled = false;
  skyMesh.raycast = () => {};

  const emitRipple = (
    worldX: number,
    worldZ: number,
    elapsed: number,
    velocity: number,
    color: THREE.Color,
  ) => {
    const slot = nextSlot;
    nextSlot = (nextSlot + 1) % MAX_LAKE_RIPPLES;
    rippleSlots[slot].set(worldX, worldZ, elapsed, THREE.MathUtils.clamp(velocity, 0.15, 1.0));
    rippleColors[slot].copy(color);
  };

  const update = (
    elapsed: number,
    colors: LiveMoodColors,
    fogDensity: number,
    climax = 0,
    bass = 0,
    feastIntensity = 1.0,
    focusPos?: THREE.Vector3,
  ) => {
    lakeUniforms.uTime.value = elapsed;
    lakeUniforms.uClimax.value = climax;
    lakeUniforms.uBass.value = bass;
    lakeUniforms.uFeastIntensity.value = feastIntensity;
    lakeUniforms.uSkyTop.value.copy(colors.skyTop);
    lakeUniforms.uSkyHorizon.value.copy(colors.skyHorizon);
    lakeUniforms.uFogColor.value.copy(colors.fog);
    lakeUniforms.uFogDensity.value = fogDensity;
    lakeUniforms.uRippleDefaultColor.value.copy(colors.ripple);
    lakeUniforms.uLeftColor.value.copy(colors.leftPrimary);
    lakeUniforms.uRightColor.value.copy(colors.rightPrimary);
    lakeUniforms.uGoldColor.value.copy(colors.accentMetal);
    if (focusPos) {
      lakeUniforms.uFocusPos.value.copy(focusPos);
    }

    skyUniforms.uTime.value = elapsed;
    skyUniforms.uClimax.value = climax;
    skyUniforms.uFeastIntensity.value = feastIntensity;
    skyUniforms.uSkyTop.value.copy(colors.skyTop);
    skyUniforms.uSkyHorizon.value.copy(colors.skyHorizon);
    skyUniforms.uFogColor.value.copy(colors.fog);
    skyUniforms.uLeftColor.value.copy(colors.leftPrimary);
    skyUniforms.uRightColor.value.copy(colors.rightPrimary);
    skyUniforms.uRippleColor.value.copy(colors.ripple);
  };

  const dispose = () => {
    lakeGeo.dispose();
    lakeMat.dispose();
    skyGeo.dispose();
    skyMat.dispose();
  };

  return { lakeMesh, skyMesh, emitRipple, update, dispose };
}
