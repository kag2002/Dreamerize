import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LiveMoodColors } from '../PianoMoods';
import type { MusicEnergySnapshot } from '../PianoMusicEngine';
import { SIMPLEX_NOISE_3D_GLSL } from '../shaders/AetherSpiritShaders';

export const SPIRIT_KOI_COUNT = 16;
export const NEBULA_JELLYFISH_COUNT = 28;
export const AETHER_CRANE_COUNT = 14;
export const SPIRIT_BUTTERFLY_COUNT = 480;

export interface SpiritFaunaCounts {
  koi: number;
  jellyfish: number;
  cranes: number;
  butterflies: number;
}

const _posA = new THREE.Vector3();
const _posB = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _side = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _lookMat = new THREE.Matrix4();
const _scaleVec = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _instMat = new THREE.Matrix4();

// ============================================================================
// 1. CELESTIAL SPIRIT KOI SHADERS (Fresnel + 3D Simplex Qi Flow + Silk Tail)
// ============================================================================

const SPIRIT_KOI_VERTEX_SHADER = /* glsl */ `
  attribute float aTailRatio;
  attribute float aFinMask;
  attribute vec2 aLocalUv;

  uniform float uTime;
  uniform float uEnergy;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying float vTailRatio;
  varying float vFinMask;
  varying vec2 vLocalUv;
  varying float vInstPhase;

  void main() {
    vTailRatio = aTailRatio;
    vFinMask = aFinMask;
    vLocalUv = aLocalUv;

    // Extract deterministic phase from instance matrix translation
    vec4 instOrigin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float phase = fract(sin(dot(instOrigin.xz, vec2(0.017, 0.031))) * 437.54) * 6.2831;
    vInstPhase = phase;

    vec3 p = position;
    // Natural sinusoidal swimming undulation increasing smoothly from head (0) to tail (1)
    float amp = pow(clamp(aTailRatio, 0.0, 1.0), 1.6);
    float speed = 3.6 + uEnergy * 1.4;
    float spineWave = sin(p.z * 0.42 - uTime * speed + phase);
    p.x += spineWave * (0.45 + amp * 2.45);
    p.y += cos(p.z * 0.28 - uTime * speed * 0.7 + phase) * amp * 0.55;

    // Silky flutter along translucent veil fins and flowing tail ribbons
    p.y += aFinMask * sin(uTime * 4.8 + p.z * 0.65 + phase) * (0.28 + amp * 0.65);

    vLocalPos = p;
    vec4 worldPos = modelMatrix * instanceMatrix * vec4(p, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SPIRIT_KOI_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uEnergy;
  uniform vec3 uJadeColor;
  uniform vec3 uCyanColor;
  uniform vec3 uGoldColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying float vTailRatio;
  varying float vFinMask;
  varying vec2 vLocalUv;
  varying float vInstPhase;

  ${SIMPLEX_NOISE_3D_GLSL}

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = abs(dot(N, V));
    // Core translucent interior + radiant energy rim (eliminates solid plastic feel)
    float fresnel = pow(clamp(1.0 - ndotv, 0.0, 1.0), 2.5);

    // Internal flowing 3D Simplex Noise Qi streams drifting from head to tail
    vec3 flowCoord = vLocalPos * 0.28 + vec3(0.0, uTime * 0.4, uTime * 1.6 + vInstPhase);
    float qiNoise = snoise3(flowCoord) * 0.5 + 0.5;
    float qiVeins = pow(clamp(qiNoise, 0.0, 1.0), 2.2);

    // Soft silk dissolve toward fin borders and trailing tail tips
    float tailDissolve = 1.0 - smoothstep(0.65, 1.02, vTailRatio + (1.0 - qiNoise) * 0.26);
    float finEdgeFade = mix(1.0, smoothstep(0.08, 0.72, qiNoise) * (1.0 - smoothstep(0.75, 1.0, vLocalUv.y)), vFinMask);

    // Warm golden head accents blending into jade & ice-cyan energy body
    vec3 spiritTint = mix(uJadeColor, uCyanColor, 0.4 + 0.4 * sin(vTailRatio * 4.0 - uTime * 1.5 + vInstPhase));
    vec3 col = mix(spiritTint, uGoldColor, (1.0 - smoothstep(0.0, 0.38, vTailRatio)) * 0.65 + vFinMask * 0.35);

    float intensity = (0.28 + fresnel * 1.45 + qiVeins * 0.75) * (0.85 + uEnergy * 0.45);
    col *= intensity;

    float dist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-pow(dist * uFogDensity * 0.62, 2.0));
    col *= (1.0 - clamp(fogF, 0.0, 0.85));

    float alpha = (0.14 + fresnel * 0.62 + qiVeins * 0.26) * tailDissolve * finEdgeFade;
    if (alpha < 0.015) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
  }
`;

// ============================================================================
// 2. NEBULA JELLYFISH SHADERS (Pulsing Bell + 10 Gradient Tentacle Ribbons)
// ============================================================================

const JELLYFISH_VERTEX_SHADER = /* glsl */ `
  attribute float aPartTag;
  attribute float aTentacleT;
  attribute vec4 aJellyPose;
  attribute float aPhase;

  uniform float uTime;
  uniform float uEnergy;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying float vPartTag;
  varying float vTentacleT;
  varying float vPhase;

  void main() {
    vPartTag = aPartTag;
    vTentacleT = aTentacleT;
    vPhase = aPhase;

    float pulse = sin(uTime * 1.75 + aPhase);
    vec3 p = position;

    // Rhythmic bell contraction & vertical stretch
    float isBell = 1.0 - smoothstep(0.25, 0.55, aPartTag);
    float bellRadial = 1.0 + pulse * 0.18 * isBell;
    float bellVert = 1.0 - pulse * 0.14 * isBell;
    p.xz *= bellRadial;
    p.y *= bellVert;

    // Flowing ribbon tentacle sway below the bell
    float isTentacle = smoothstep(0.45, 0.75, aPartTag);
    float swayAmp = pow(clamp(aTentacleT, 0.0, 1.0), 1.4) * 3.8 * isTentacle;
    p.x += sin(uTime * 1.9 + aPhase - aTentacleT * 4.5) * swayAmp;
    p.z += cos(uTime * 1.5 + aPhase * 1.3 - aTentacleT * 3.8) * swayAmp;

    float scale = aJellyPose.w;
    p *= scale;

    // Gentle ascending/descending harmonic drift
    float driftY = sin(uTime * 0.55 + aPhase) * 9.5 + sin(uTime * 1.75 + aPhase - 0.8) * 1.8;
    float driftX = cos(uTime * 0.24 + aPhase) * 14.0;
    float driftZ = sin(uTime * 0.21 + aPhase * 0.7) * 14.0;

    vLocalPos = p;
    vec3 worldPos = vec3(aJellyPose.x + driftX, aJellyPose.y + driftY, aJellyPose.z + driftZ) + p;
    vWorldPos = worldPos;
    vNormalWorld = normalize(normal);

    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const JELLYFISH_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uEnergy;
  uniform vec3 uVioletColor;
  uniform vec3 uJadeColor;
  uniform vec3 uGoldColor;
  uniform float uFogDensity;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying float vPartTag;
  varying float vTentacleT;
  varying float vPhase;

  ${SIMPLEX_NOISE_3D_GLSL}

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.4);

    float qi = snoise3(vLocalPos * 0.16 + vec3(0.0, -uTime * 0.8, vPhase)) * 0.5 + 0.5;
    float isTentacle = smoothstep(0.45, 0.75, vPartTag);

    // Bell shifts between nebula violet & jade; tentacles shift from violet/jade into bright gold tips
    vec3 bellCol = mix(uVioletColor, uJadeColor, 0.35 + 0.45 * qi);
    vec3 tentacleCol = mix(mix(uVioletColor, uJadeColor, 0.45), uGoldColor, smoothstep(0.25, 0.92, vTentacleT));
    vec3 col = mix(bellCol, tentacleCol, isTentacle);

    float pulseGlow = 0.85 + 0.35 * sin(uTime * 1.75 + vPhase) + uEnergy * 0.35;
    float bellIntensity = (0.24 + fresnel * 1.55 + pow(qi, 2.4) * 0.65) * pulseGlow;
    float tentacleIntensity = (0.55 + 0.85 * smoothstep(0.55, 1.0, vTentacleT) + qi * 0.45) * pulseGlow;
    col *= mix(bellIntensity, tentacleIntensity, isTentacle);

    float tentacleFade = 1.0 - smoothstep(0.86, 1.0, vTentacleT);
    float dist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-pow(dist * uFogDensity * 0.58, 2.0));
    col *= (1.0 - clamp(fogF, 0.0, 0.85));

    float alpha = mix(0.16 + fresnel * 0.62, 0.44 * tentacleFade, isTentacle);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
  }
`;

// ============================================================================
// 3. AETHER CRANES & DYNAMIC RIBBON LIGHT TRAILS
// ============================================================================

const AETHER_CRANE_VERTEX_SHADER = /* glsl */ `
  attribute float aWingMask;
  attribute float aPhase;

  uniform float uTime;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying float vWingMask;

  void main() {
    vWingMask = aWingMask;
    vec3 p = position;

    // Graceful luminous wingbeat in local Y proportional to wingspan distance
    float flap = sin(uTime * 3.8 + aPhase);
    p.y += aWingMask * flap * abs(p.x) * 0.42;
    p.z -= aWingMask * abs(flap) * 0.35;

    vec4 worldPos = modelMatrix * instanceMatrix * vec4(p, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const AETHER_CRANE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uEnergy;
  uniform vec3 uCyanColor;
  uniform vec3 uGoldColor;
  uniform float uFogDensity;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying float vWingMask;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.1);

    vec3 col = mix(vec3(0.92, 0.98, 1.0), uCyanColor, 0.35 + vWingMask * 0.35);
    col = mix(col, uGoldColor, fresnel * 0.55);
    col *= (0.95 + fresnel * 1.15 + uEnergy * 0.45);

    float dist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-pow(dist * uFogDensity * 0.52, 2.0));
    col *= (1.0 - clamp(fogF, 0.0, 0.85));

    float alpha = 0.42 + fresnel * 0.48;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.9));
  }
`;

const CRANE_TRAIL_VERTEX_SHADER = /* glsl */ `
  attribute float aTrailAlpha;

  varying float vTrailAlpha;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vTrailAlpha = aTrailAlpha;
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const CRANE_TRAIL_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform vec3 uCyanColor;
  uniform vec3 uGoldColor;
  uniform float uFogDensity;

  varying float vTrailAlpha;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    float across = 1.0 - abs(vUv.y * 2.0 - 1.0);
    float silk = pow(clamp(across, 0.0, 1.0), 1.8);
    vec3 col = mix(uCyanColor, uGoldColor, smoothstep(0.35, 1.0, vTrailAlpha)) * 1.35;

    float dist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-pow(dist * uFogDensity * 0.52, 2.0));
    col *= (1.0 - clamp(fogF, 0.0, 0.85));

    float alpha = silk * pow(clamp(vTrailAlpha, 0.0, 1.0), 1.7) * 0.58;
    gl_FragColor = vec4(col, alpha);
  }
`;

// ============================================================================
// 4. SPIRIT BUTTERFLY SWARM (480 GPU-Instanced V-Wings with Filigree Pattern)
// ============================================================================

const BUTTERFLY_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aOrbit;
  attribute vec3 aColor;
  attribute float aPhase;

  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vColor;
  varying vec3 vWorldPos;
  varying float vPhase;

  void main() {
    vUv = uv;
    vColor = aColor;
    vPhase = aPhase;

    // Rapid asymmetric GPU wing flap along X sign (left wing x < 0, right wing x > 0)
    float flap = sin(uTime * 11.2 + aPhase) * 0.92 + 0.18;
    float side = sign(position.x);
    float wingSpan = abs(position.x);
    vec3 lp = position;
    lp.x = side * wingSpan * cos(flap);
    lp.y += wingSpan * sin(flap);

    float radius = aOrbit.x;
    float speed = aOrbit.y;
    float baseAngle = aOrbit.z;
    float baseY = aOrbit.w;

    float theta = baseAngle + uTime * speed;
    float spiralR = radius + sin(uTime * 0.65 + aPhase) * 34.0;
    float cx = cos(theta) * spiralR;
    float cz = sin(theta) * spiralR;
    float cy = baseY + sin(uTime * 1.15 + aPhase * 1.7) * 10.5;

    // Orient butterfly along spiral tangent
    float thetaNext = theta + 0.04 * sign(speed + 0.0001);
    vec3 forward = normalize(vec3(cos(thetaNext) * spiralR - cx, 0.0, sin(thetaNext) * spiralR - cz));
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), forward));
    vec3 up = vec3(0.0, 1.0, 0.0);

    vec3 worldPos = vec3(cx, cy, cz) + right * lp.x + up * lp.y + forward * lp.z;
    vWorldPos = worldPos;
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const BUTTERFLY_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uEnergy;
  uniform float uFogDensity;

  varying vec2 vUv;
  varying vec3 vColor;
  varying vec3 vWorldPos;
  varying float vPhase;

  void main() {
    // Procedural luminous butterfly wing silhouette (upper forewing + lower hindwing)
    vec2 p = vUv;
    float upperWing = length((p - vec2(0.55, 0.66)) * vec2(1.45, 1.65));
    float lowerWing = length((p - vec2(0.45, 0.30)) * vec2(1.85, 2.05));
    float wingShape = min(upperWing, lowerWing);
    float mask = 1.0 - smoothstep(0.46, 0.68, wingShape);
    if (mask < 0.03) discard;

    // Delicate glowing wing veins & shimmering rim
    float veins = pow(0.5 + 0.5 * sin(p.x * 26.0 + p.y * 14.0), 5.0);
    float border = smoothstep(0.30, 0.54, wingShape) * mask;
    float shimmer = 0.8 + 0.25 * sin(uTime * 5.0 + vPhase);

    vec3 col = mix(vColor, vec3(1.0, 0.94, 0.78), border * 0.65 + veins * 0.35);
    col *= (1.1 + uEnergy * 0.45) * shimmer;

    float dist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-pow(dist * uFogDensity * 0.58, 2.0));
    col *= (1.0 - clamp(fogF, 0.0, 0.85));

    float alpha = mask * (0.45 + border * 0.45 + veins * 0.2);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
  }
`;

// ============================================================================
// PROCEDURAL GEOMETRY BUILDERS (Pure Energy/Silk Meshes â€” Zero Opaque Blocks)
// ============================================================================

function prepKoiPart(
  raw: THREE.BufferGeometry,
  finMask: number,
  bodyLength: number,
): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  raw.dispose();
  g.computeVertexNormals();
  const pos = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  const count = pos.count;

  const tailRatios = new Float32Array(count);
  const finMasks = new Float32Array(count);
  const localUvs = new Float32Array(count * 2);

  for (let i = 0; i < count; i++) {
    const z = pos.getZ(i);
    // Head sits near +bodyLength*0.42, tail tip sits near -bodyLength*0.58
    const ratio = THREE.MathUtils.clamp((bodyLength * 0.42 - z) / bodyLength, 0, 1);
    tailRatios[i] = ratio;
    finMasks[i] = finMask;
    localUvs[i * 2] = uv ? uv.getX(i) : 0.5;
    localUvs[i * 2 + 1] = uv ? uv.getY(i) : ratio;
  }

  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  g.setAttribute('aTailRatio', new THREE.BufferAttribute(tailRatios, 1));
  g.setAttribute('aFinMask', new THREE.BufferAttribute(finMasks, 1));
  g.setAttribute('aLocalUv', new THREE.BufferAttribute(localUvs, 2));
  return g;
}

/**
 * Builds a sleek, high-segment Celestial Spirit Koi (~24m base length)
 * with tapered Lathe body + translucent flowing silk veil pectoral, dorsal & tail ribbons.
 */
function buildSpiritKoiGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const baseLen = 24.0;

  // 1. Sleek tapered Lathe profile along Z (24 axial segments for silky spine wave)
  const lathePts: THREE.Vector2[] = [];
  const segs = 24;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs; // 0 = tail stalk, 1 = nose tip
    const y = (t - 0.55) * 16.0;
    const r =
      t < 0.08
        ? 0.25 + t * 5.0
        : Math.sin(Math.pow(t, 0.72) * Math.PI) * 2.15 * (0.45 + 0.55 * t);
    lathePts.push(new THREE.Vector2(Math.max(0.08, r), y));
  }
  const body = new THREE.LatheGeometry(lathePts, 16);
  body.rotateX(Math.PI * 0.5);
  body.scale(0.85, 1.12, 1.0);
  parts.push(prepKoiPart(body, 0.0, baseLen));

  // 2. Flowing silk veil pectoral fins (multi-segment curved ribbon planes)
  for (const side of [-1, 1]) {
    const pec = new THREE.PlaneGeometry(6.8, 7.2, 8, 8);
    const pPos = pec.getAttribute('position');
    for (let i = 0; i < pPos.count; i++) {
      const px = pPos.getX(i);
      const py = pPos.getY(i);
      const u = (px + 3.4) / 6.8;
      const v = (py + 3.6) / 7.2;
      const sweepZ = -u * 5.4 + (v - 0.5) * 3.8;
      const sweepX = side * (1.2 + u * 6.4);
      const sweepY = -0.7 - Math.sin(u * Math.PI * 0.7) * 1.1 + (v - 0.5) * 1.2;
      pPos.setXYZ(i, sweepX, sweepY, 2.2 + sweepZ);
    }
    parts.push(prepKoiPart(pec, 1.0, baseLen));
  }

  // 3. Long dorsal spirit veil crest
  const dorsal = new THREE.PlaneGeometry(10.5, 3.6, 12, 4);
  const dPos = dorsal.getAttribute('position');
  for (let i = 0; i < dPos.count; i++) {
    const px = dPos.getX(i);
    const py = dPos.getY(i);
    const u = (px + 5.25) / 10.5;
    const v = (py + 1.8) / 3.6;
    const arch = Math.sin(u * Math.PI) * 2.9 * v;
    dPos.setXYZ(i, Math.sin(u * 4.5) * 0.22, 1.55 + arch, 3.2 - u * 11.2);
  }
  parts.push(prepKoiPart(dorsal, 1.0, baseLen));

  // 4. Twin billowing caudal silk tail ribbons extending gracefully behind the fish
  for (const side of [-1, 1]) {
    const tail = new THREE.PlaneGeometry(12.5, 5.2, 14, 6);
    const tPos = tail.getAttribute('position');
    for (let i = 0; i < tPos.count; i++) {
      const px = tPos.getX(i);
      const py = tPos.getY(i);
      const u = (px + 6.25) / 12.5;
      const v = (py + 2.6) / 5.2;
      const spreadY = side * (0.4 + u * 3.6) + (v - 0.5) * (1.2 + u * 3.4);
      const waveX = Math.sin(u * 5.0 + side) * 0.65 * u;
      tPos.setXYZ(i, waveX, spreadY, -7.2 - u * 13.5);
    }
    parts.push(prepKoiPart(tail, 1.0, baseLen));
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to merge Spirit Koi geometry');
  return merged;
}

/**
 * Builds 1 Nebula Jellyfish base geometry: translucent dome bell + 10 flowing ribbon tentacles.
 */
function buildNebulaJellyfishGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const prepJelly = (raw: THREE.BufferGeometry, tag: number, isTentacle: boolean) => {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    raw.dispose();
    if (g.getAttribute('uv')) g.deleteAttribute('uv');
    g.computeVertexNormals();
    const pos = g.getAttribute('position');
    const count = pos.count;
    const tags = new Float32Array(count);
    const tVals = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      tags[i] = tag;
      tVals[i] = isTentacle ? THREE.MathUtils.clamp(-pos.getY(i) / 16.0, 0, 1) : 0;
    }
    g.setAttribute('aPartTag', new THREE.BufferAttribute(tags, 1));
    g.setAttribute('aTentacleT', new THREE.BufferAttribute(tVals, 1));
    return g;
  };

  // Translucent sculpted umbrella bell
  const bellPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const angle = t * Math.PI * 0.58;
    const r = Math.sin(angle) * 5.4 + (t > 0.85 ? Math.sin((t - 0.85) * 20) * 0.35 : 0);
    const y = Math.cos(angle) * 4.2;
    bellPts.push(new THREE.Vector2(Math.max(0.05, r), y));
  }
  const bell = new THREE.LatheGeometry(bellPts, 20);
  parts.push(prepJelly(bell, 0.1, false));

  // Inner glowing filament crown
  const innerCore = new THREE.SphereGeometry(2.2, 12, 10);
  innerCore.scale(1.0, 0.85, 1.0);
  innerCore.translate(0, 1.6, 0);
  parts.push(prepJelly(innerCore, 0.2, false));

  // 10 slender ribbon tentacles hanging down 16m
  const tentacleCount = 10;
  for (let tIdx = 0; tIdx < tentacleCount; tIdx++) {
    const a = (tIdx / tentacleCount) * Math.PI * 2;
    const rad = tIdx % 2 === 0 ? 3.2 : 1.7;
    const len = 13.5 + (tIdx % 3) * 3.0;
    const ribbon = new THREE.PlaneGeometry(0.42, len, 1, 14);
    ribbon.rotateY(a);
    ribbon.translate(Math.cos(a) * rad, -len * 0.5 + 0.5, Math.sin(a) * rad);
    parts.push(prepJelly(ribbon, 0.9, true));
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to merge Nebula Jellyfish geometry');
  return merged;
}

/**
 * Minimalist brush-stroke light crane geometry (~16m wingspan).
 */
function buildAetherCraneGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const prepCrane = (raw: THREE.BufferGeometry, wingMask: number) => {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    raw.dispose();
    if (g.getAttribute('uv')) g.deleteAttribute('uv');
    g.computeVertexNormals();
    const count = g.getAttribute('position').count;
    const masks = new Float32Array(count);
    masks.fill(wingMask);
    g.setAttribute('aWingMask', new THREE.BufferAttribute(masks, 1));
    return g;
  };

  // Graceful slender body & neck brush-stroke
  const body = new THREE.ConeGeometry(0.95, 11.5, 6);
  body.rotateX(Math.PI * 0.5);
  body.scale(0.8, 0.55, 1.0);
  parts.push(prepCrane(body, 0.0));

  // Long sweeping spirit wings (left & right)
  for (const side of [-1, 1]) {
    const wing = new THREE.PlaneGeometry(8.5, 3.4, 8, 2);
    const p = wing.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const u = (p.getX(i) + 4.25) / 8.5;
      const v = (p.getY(i) + 1.7) / 3.4;
      const wx = side * (0.6 + u * 8.4);
      const wz = (v - 0.5) * (3.2 * (1.0 - u * 0.65)) - u * 2.2;
      const wy = Math.sin(u * Math.PI * 0.8) * 0.55;
      p.setXYZ(i, wx, wy, wz);
    }
    parts.push(prepCrane(wing, 1.0));
  }

  // Flowing tail plume
  const tail = new THREE.PlaneGeometry(1.8, 5.2, 2, 4);
  tail.rotateX(Math.PI * 0.5);
  tail.translate(0, 0.1, -7.2);
  parts.push(prepCrane(tail, 0.2));

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to merge Aether Crane geometry');
  return merged;
}

/**
 * Ultra-lightweight V-shaped 2-wing butterfly geometry (4 triangles total!).
 */
function buildSpiritButterflyGeometry(): THREE.BufferGeometry {
  const positions = new Float32Array([
    // Left wing (2 triangles)
    0, 0, 1.3,
    -2.2, 0.25, 1.4,
    -2.0, 0.15, -1.3,
    0, 0, 1.3,
    -2.0, 0.15, -1.3,
    0, 0, -1.2,
    // Right wing (2 triangles)
    0, 0, 1.3,
    2.0, 0.15, -1.3,
    2.2, 0.25, 1.4,
    0, 0, 1.3,
    0, 0, -1.2,
    2.0, 0.15, -1.3,
  ]);
  const uvs = new Float32Array([
    0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0,
    0, 1, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0,
  ]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

// ============================================================================
// MAIN SYSTEM CLASS
// ============================================================================

interface KoiTrack {
  curve: THREE.CatmullRomCurve3;
  speed: number;
  offset: number;
  scale: number;
}

interface CraneAgent {
  radiusX: number;
  radiusZ: number;
  altitude: number;
  speed: number;
  baseAngle: number;
  phase: number;
  history: THREE.Vector3[];
}

const TRAIL_SEGMENTS = 22;

/**
 * EtherealSpiritFaunaSystem:
 * Populates the entire 3.6km realm with 4 luminous Energy Spirit Fauna species:
 * 1. 16 Celestial Spirit Koi swimming along 3D CatmullRomCurve3 paths with vertex-shader undulation
 * 2. 28 Nebula Jellyfish pulsing gracefully with 10 gradient ribbon tentacles each
 * 3. 14 Aether Cranes gliding overhead with live Dynamic Ribbon Light Trails
 * 4. 480 GPU-Instanced Spirit Butterflies & Qi Motes fluttering across bridges, islands & piano
 */
export class EtherealSpiritFaunaSystem {
  readonly group = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.ShaderMaterial[] = [];

  private readonly koiMesh: THREE.InstancedMesh;
  private readonly koiTracks: KoiTrack[] = [];
  private readonly koiMaterial: THREE.ShaderMaterial;

  private readonly jellyMaterial: THREE.ShaderMaterial;

  private readonly craneMesh: THREE.InstancedMesh;
  private readonly craneAgents: CraneAgent[] = [];
  private readonly craneMaterial: THREE.ShaderMaterial;
  private readonly trailGeometry: THREE.BufferGeometry;
  private readonly trailPositions: Float32Array;
  private readonly trailMaterial: THREE.ShaderMaterial;

  private readonly butterflyMesh: THREE.Mesh;
  private readonly butterflyGeom: THREE.InstancedBufferGeometry;
  private readonly butterflyMaterial: THREE.ShaderMaterial;
  private lastTrailSampleTime = -1;

  constructor(moodColors: LiveMoodColors, fogDensity: number) {
    this.group.name = 'EtherealSpiritFaunaSystem';

    // --- 1. 16 Celestial Spirit Koi along 4 sweeping 3D CatmullRomCurve3 loops ---
    const curves: THREE.CatmullRomCurve3[] = [
      this.createLoopCurve(360, 22, 18, 0.0, 12),
      this.createLoopCurve(780, 36, 26, 0.55, 14),
      this.createLoopCurve(1280, 46, 30, 1.2, 16),
      this.createLoopCurve(1740, 56, 34, 2.1, 16),
    ];

    for (let i = 0; i < SPIRIT_KOI_COUNT; i++) {
      this.koiTracks.push({
        curve: curves[i % curves.length],
        speed: 0.018 + (i % 4) * 0.0055,
        offset: (i / SPIRIT_KOI_COUNT + (i % 3) * 0.13) % 1.0,
        scale: 1.0 + (i % 4) * 0.28, // 24m..44m luminous koi
      });
    }

    const koiGeo = buildSpiritKoiGeometry();
    this.geometries.push(koiGeo);
    this.koiMaterial = new THREE.ShaderMaterial({
      vertexShader: SPIRIT_KOI_VERTEX_SHADER,
      fragmentShader: SPIRIT_KOI_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uJadeColor: { value: new THREE.Color('#1de9b6') },
        uCyanColor: { value: new THREE.Color('#38e8ff') },
        uGoldColor: { value: new THREE.Color('#ffd166') },
        uFogColor: { value: moodColors.fog.clone() },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.materials.push(this.koiMaterial);

    this.koiMesh = new THREE.InstancedMesh(koiGeo, this.koiMaterial, SPIRIT_KOI_COUNT);
    this.koiMesh.name = 'CelestialSpiritKoi';
    this.koiMesh.frustumCulled = false;
    this.group.add(this.koiMesh);

    // --- 2. 28 Nebula Jellyfish (1 GPU instanced draw call) ---
    const jellyBase = buildNebulaJellyfishGeometry();
    const jellyGeom = new THREE.InstancedBufferGeometry();
    jellyGeom.setAttribute('position', jellyBase.getAttribute('position'));
    jellyGeom.setAttribute('normal', jellyBase.getAttribute('normal'));
    jellyGeom.setAttribute('aPartTag', jellyBase.getAttribute('aPartTag'));
    jellyGeom.setAttribute('aTentacleT', jellyBase.getAttribute('aTentacleT'));
    jellyGeom.instanceCount = NEBULA_JELLYFISH_COUNT;

    const jellyPoses = new Float32Array(NEBULA_JELLYFISH_COUNT * 4);
    const jellyPhases = new Float32Array(NEBULA_JELLYFISH_COUNT);
    for (let i = 0; i < NEBULA_JELLYFISH_COUNT; i++) {
      const a = (i / NEBULA_JELLYFISH_COUNT) * Math.PI * 2 + (i % 3) * 0.24;
      const r = 440 + (i % 5) * 410 + Math.sin(i * 1.9) * 85;
      const y = 30 + (i % 6) * 18;
      const scale = 1.6 + (i % 4) * 0.55;
      jellyPoses[i * 4] = Math.cos(a) * r;
      jellyPoses[i * 4 + 1] = y;
      jellyPoses[i * 4 + 2] = Math.sin(a) * r;
      jellyPoses[i * 4 + 3] = scale;
      jellyPhases[i] = i * 1.17;
    }
    jellyGeom.setAttribute('aJellyPose', new THREE.InstancedBufferAttribute(jellyPoses, 4));
    jellyGeom.setAttribute('aPhase', new THREE.InstancedBufferAttribute(jellyPhases, 1));
    jellyBase.dispose();
    this.geometries.push(jellyGeom);

    this.jellyMaterial = new THREE.ShaderMaterial({
      vertexShader: JELLYFISH_VERTEX_SHADER,
      fragmentShader: JELLYFISH_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uVioletColor: { value: new THREE.Color('#9d6bff') },
        uJadeColor: { value: new THREE.Color('#1de9b6') },
        uGoldColor: { value: new THREE.Color('#ffd166') },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.materials.push(this.jellyMaterial);

    const jellyMesh = new THREE.Mesh(jellyGeom, this.jellyMaterial);
    jellyMesh.name = 'NebulaJellyfishSwarm';
    jellyMesh.frustumCulled = false;
    this.group.add(jellyMesh);

    // --- 3. 14 Aether Cranes + Dynamic Ribbon Light Trails ---
    const craneGeo = buildAetherCraneGeometry();
    const cranePhases = new Float32Array(AETHER_CRANE_COUNT);
    for (let i = 0; i < AETHER_CRANE_COUNT; i++) {
      const rX = 380 + (i % 5) * 350;
      const rZ = rX * (0.82 + (i % 3) * 0.14);
      const alt = 92 + (i % 4) * 52;
      const baseAngle = (i / AETHER_CRANE_COUNT) * Math.PI * 2;
      const startPt = new THREE.Vector3(Math.cos(baseAngle) * rX, alt, Math.sin(baseAngle) * rZ);
      const history: THREE.Vector3[] = [];
      for (let s = 0; s < TRAIL_SEGMENTS; s++) {
        history.push(startPt.clone());
      }
      this.craneAgents.push({
        radiusX: rX,
        radiusZ: rZ,
        altitude: alt,
        speed: (i % 2 === 0 ? 1 : -1) * (0.095 + (i % 3) * 0.025),
        baseAngle,
        phase: i * 1.41,
        history,
      });
      cranePhases[i] = i * 1.41;
    }
    craneGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(cranePhases, 1));
    this.geometries.push(craneGeo);

    this.craneMaterial = new THREE.ShaderMaterial({
      vertexShader: AETHER_CRANE_VERTEX_SHADER,
      fragmentShader: AETHER_CRANE_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uCyanColor: { value: new THREE.Color('#38e8ff') },
        uGoldColor: { value: new THREE.Color('#ffd166') },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.materials.push(this.craneMaterial);

    this.craneMesh = new THREE.InstancedMesh(craneGeo, this.craneMaterial, AETHER_CRANE_COUNT);
    this.craneMesh.name = 'AetherCranes';
    this.craneMesh.frustumCulled = false;
    this.group.add(this.craneMesh);

    // Dynamic Ribbon Trail BufferGeometry (1 single mesh for all 14 cranes)
    const vertsPerTrail = TRAIL_SEGMENTS * 2;
    const totalTrailVerts = AETHER_CRANE_COUNT * vertsPerTrail;
    this.trailPositions = new Float32Array(totalTrailVerts * 3);
    const trailUvs = new Float32Array(totalTrailVerts * 2);
    const trailAlphas = new Float32Array(totalTrailVerts);
    const trailIndices: number[] = [];

    for (let c = 0; c < AETHER_CRANE_COUNT; c++) {
      const baseV = c * vertsPerTrail;
      for (let s = 0; s < TRAIL_SEGMENTS; s++) {
        const t = 1.0 - s / (TRAIL_SEGMENTS - 1);
        const v0 = baseV + s * 2;
        const v1 = v0 + 1;
        trailUvs[v0 * 2] = t;
        trailUvs[v0 * 2 + 1] = 0;
        trailUvs[v1 * 2] = t;
        trailUvs[v1 * 2 + 1] = 1;
        trailAlphas[v0] = t;
        trailAlphas[v1] = t;
        if (s < TRAIL_SEGMENTS - 1) {
          trailIndices.push(v0, v1, v0 + 2, v1, v1 + 2, v0 + 2);
        }
      }
    }

    this.trailGeometry = new THREE.BufferGeometry();
    this.trailGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.trailPositions, 3),
    );
    this.trailGeometry.setAttribute('uv', new THREE.BufferAttribute(trailUvs, 2));
    this.trailGeometry.setAttribute(
      'aTrailAlpha',
      new THREE.BufferAttribute(trailAlphas, 1),
    );
    this.trailGeometry.setIndex(trailIndices);
    this.geometries.push(this.trailGeometry);

    this.trailMaterial = new THREE.ShaderMaterial({
      vertexShader: CRANE_TRAIL_VERTEX_SHADER,
      fragmentShader: CRANE_TRAIL_FRAGMENT_SHADER,
      uniforms: {
        uCyanColor: { value: new THREE.Color('#38e8ff') },
        uGoldColor: { value: new THREE.Color('#ffd166') },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.materials.push(this.trailMaterial);

    const trailMesh = new THREE.Mesh(this.trailGeometry, this.trailMaterial);
    trailMesh.name = 'AetherCraneLightTrails';
    trailMesh.frustumCulled = false;
    this.group.add(trailMesh);

    // --- 4. 480 GPU-Instanced Spirit Butterflies & Qi Motes ---
    const bfBase = buildSpiritButterflyGeometry();
    this.butterflyGeom = new THREE.InstancedBufferGeometry();
    this.butterflyGeom.setAttribute('position', bfBase.getAttribute('position'));
    this.butterflyGeom.setAttribute('uv', bfBase.getAttribute('uv'));
    this.butterflyGeom.instanceCount = SPIRIT_BUTTERFLY_COUNT;

    const bfOrbits = new Float32Array(SPIRIT_BUTTERFLY_COUNT * 4);
    const bfColors = new Float32Array(SPIRIT_BUTTERFLY_COUNT * 3);
    const bfPhases = new Float32Array(SPIRIT_BUTTERFLY_COUNT);
    const palette = ['#1de9b6', '#38e8ff', '#9d6bff', '#ffd166', '#ff8c42'];
    const tmpCol = new THREE.Color();

    for (let i = 0; i < SPIRIT_BUTTERFLY_COUNT; i++) {
      const band = i % 5;
      const r =
        band === 0
          ? 65 + (i % 19) * 8.2
          : band === 1
            ? 380 + (i % 23) * 15.0
            : band === 2
              ? 880 + (i % 29) * 12.5
              : band === 3
                ? 1400 + (i % 31) * 11.8
                : 1840 + (i % 27) * 15.5;
      const speed = (i % 2 === 0 ? 1 : -1) * (0.045 + (i % 7) * 0.011);
      const baseAngle = (i / SPIRIT_BUTTERFLY_COUNT) * Math.PI * 2 + (i % 11) * 0.37;
      const baseY = 5.5 + (i % 14) * 3.8;
      bfOrbits[i * 4] = r;
      bfOrbits[i * 4 + 1] = speed;
      bfOrbits[i * 4 + 2] = baseAngle;
      bfOrbits[i * 4 + 3] = baseY;
      bfPhases[i] = i * 1.73;

      tmpCol.set(palette[i % palette.length]);
      bfColors[i * 3] = tmpCol.r;
      bfColors[i * 3 + 1] = tmpCol.g;
      bfColors[i * 3 + 2] = tmpCol.b;
    }
    this.butterflyGeom.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(bfOrbits, 4));
    this.butterflyGeom.setAttribute('aColor', new THREE.InstancedBufferAttribute(bfColors, 3));
    this.butterflyGeom.setAttribute('aPhase', new THREE.InstancedBufferAttribute(bfPhases, 1));
    bfBase.dispose();
    this.geometries.push(this.butterflyGeom);

    this.butterflyMaterial = new THREE.ShaderMaterial({
      vertexShader: BUTTERFLY_VERTEX_SHADER,
      fragmentShader: BUTTERFLY_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.materials.push(this.butterflyMaterial);

    this.butterflyMesh = new THREE.Mesh(this.butterflyGeom, this.butterflyMaterial);
    this.butterflyMesh.name = 'SpiritButterflySwarm';
    this.butterflyMesh.frustumCulled = false;
    this.group.add(this.butterflyMesh);

    // Initialize matrices immediately so frame 0 has valid finite transforms
    this.updateKoiAndCranes(0);
  }

  private createLoopCurve(
    baseRadius: number,
    baseY: number,
    verticalAmp: number,
    phase: number,
    pointsCount: number,
  ): THREE.CatmullRomCurve3 {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < pointsCount; i++) {
      const a = (i / pointsCount) * Math.PI * 2 + phase;
      const r = baseRadius + Math.sin(a * 3.0 + phase) * 65 + Math.cos(a * 5.0) * 28;
      const y = Math.max(8, baseY + Math.sin(a * 2.0 + phase) * verticalAmp);
      pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
  }

  setReducedDensity(reduced: boolean): void {
    this.butterflyGeom.instanceCount = reduced
      ? Math.floor(SPIRIT_BUTTERFLY_COUNT * 0.45)
      : SPIRIT_BUTTERFLY_COUNT;
  }

  getSummaryCounts(): SpiritFaunaCounts {
    return {
      koi: SPIRIT_KOI_COUNT,
      jellyfish: NEBULA_JELLYFISH_COUNT,
      cranes: AETHER_CRANE_COUNT,
      butterflies: SPIRIT_BUTTERFLY_COUNT,
    };
  }

  private updateKoiAndCranes(elapsed: number): void {
    // 1. Advance 16 Spirit Koi along smooth 3D CatmullRomCurve3 paths
    for (let i = 0; i < SPIRIT_KOI_COUNT; i++) {
      const track = this.koiTracks[i];
      const u = (track.offset + elapsed * track.speed) % 1.0;
      track.curve.getPointAt(u, _posA);
      track.curve.getPointAt((u + 0.006) % 1.0, _posB);
      _lookMat.lookAt(_posB, _posA, _up);
      _quat.setFromRotationMatrix(_lookMat);
      _scaleVec.setScalar(track.scale);
      _instMat.compose(_posA, _quat, _scaleVec);
      this.koiMesh.setMatrixAt(i, _instMat);
    }
    this.koiMesh.instanceMatrix.needsUpdate = true;

    // 2. Advance 14 Aether Cranes & update their Dynamic Ribbon Light Trails
    const shouldPushTrail =
      this.lastTrailSampleTime < 0 || Math.abs(elapsed - this.lastTrailSampleTime) >= 0.045;
    if (shouldPushTrail) {
      this.lastTrailSampleTime = elapsed;
    }

    const vertsPerTrail = TRAIL_SEGMENTS * 2;
    for (let c = 0; c < AETHER_CRANE_COUNT; c++) {
      const agent = this.craneAgents[c];
      const theta = agent.baseAngle + elapsed * agent.speed;
      const thetaNext = theta + 0.03 * Math.sign(agent.speed);

      const x = Math.cos(theta) * agent.radiusX;
      const z = Math.sin(theta) * agent.radiusZ;
      const y = agent.altitude + Math.sin(elapsed * 0.65 + agent.phase) * 18.0;
      _posA.set(x, y, z);

      const nx = Math.cos(thetaNext) * agent.radiusX;
      const nz = Math.sin(thetaNext) * agent.radiusZ;
      const ny = agent.altitude + Math.sin((elapsed + 0.04) * 0.65 + agent.phase) * 18.0;
      _posB.set(nx, ny, nz);

      _lookMat.lookAt(_posB, _posA, _up);
      _quat.setFromRotationMatrix(_lookMat);
      _scaleVec.setScalar(1.35 + (c % 3) * 0.25);
      _instMat.compose(_posA, _quat, _scaleVec);
      this.craneMesh.setMatrixAt(c, _instMat);

      // Update ribbon trail history
      if (shouldPushTrail) {
        for (let s = TRAIL_SEGMENTS - 1; s > 0; s--) {
          agent.history[s].copy(agent.history[s - 1]);
        }
      }
      agent.history[0].copy(_posA);

      // Write ribbon vertices into trailPositions
      const baseV = c * vertsPerTrail;
      for (let s = 0; s < TRAIL_SEGMENTS; s++) {
        const cur = agent.history[s];
        const prev = s > 0 ? agent.history[s - 1] : _posB;
        _tangent.subVectors(prev, cur);
        if (_tangent.lengthSq() < 1e-5) _tangent.set(1, 0, 0);
        else _tangent.normalize();
        _side.crossVectors(_tangent, _up);
        if (_side.lengthSq() < 1e-5) _side.set(0, 0, 1);
        else _side.normalize();

        const t = 1.0 - s / (TRAIL_SEGMENTS - 1);
        const halfW = 1.8 * t + 0.25;
        const v0 = (baseV + s * 2) * 3;
        const v1 = v0 + 3;
        this.trailPositions[v0] = cur.x - _side.x * halfW;
        this.trailPositions[v0 + 1] = cur.y - _side.y * halfW;
        this.trailPositions[v0 + 2] = cur.z - _side.z * halfW;
        this.trailPositions[v1] = cur.x + _side.x * halfW;
        this.trailPositions[v1 + 1] = cur.y + _side.y * halfW;
        this.trailPositions[v1 + 2] = cur.z + _side.z * halfW;
      }
    }
    this.craneMesh.instanceMatrix.needsUpdate = true;
    (this.trailGeometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  update(
    elapsed: number,
    moodColors: LiveMoodColors,
    energy: MusicEnergySnapshot,
    fogDensity: number,
  ): void {
    const overall = Math.min(
      1,
      energy.bass * 0.35 + energy.mid * 0.35 + energy.treble * 0.3 + energy.climax * 0.25,
    );

    this.koiMaterial.uniforms.uTime.value = elapsed;
    this.koiMaterial.uniforms.uEnergy.value = overall;
    this.koiMaterial.uniforms.uJadeColor.value.copy(moodColors.leftPrimary);
    this.koiMaterial.uniforms.uCyanColor.value.copy(moodColors.rightPrimary);
    this.koiMaterial.uniforms.uGoldColor.value.copy(moodColors.accentMetal);
    this.koiMaterial.uniforms.uFogColor.value.copy(moodColors.fog);
    this.koiMaterial.uniforms.uFogDensity.value = fogDensity;

    this.jellyMaterial.uniforms.uTime.value = elapsed;
    this.jellyMaterial.uniforms.uEnergy.value = overall;
    this.jellyMaterial.uniforms.uVioletColor.value.copy(moodColors.leftSecondary);
    this.jellyMaterial.uniforms.uJadeColor.value.copy(moodColors.leftPrimary);
    this.jellyMaterial.uniforms.uGoldColor.value.copy(moodColors.accentMetal);
    this.jellyMaterial.uniforms.uFogDensity.value = fogDensity;

    this.craneMaterial.uniforms.uTime.value = elapsed;
    this.craneMaterial.uniforms.uEnergy.value = overall;
    this.craneMaterial.uniforms.uCyanColor.value.copy(moodColors.rightPrimary);
    this.craneMaterial.uniforms.uGoldColor.value.copy(moodColors.accentMetal);
    this.craneMaterial.uniforms.uFogDensity.value = fogDensity;

    this.trailMaterial.uniforms.uCyanColor.value.copy(moodColors.rightPrimary);
    this.trailMaterial.uniforms.uGoldColor.value.copy(moodColors.accentMetal);
    this.trailMaterial.uniforms.uFogDensity.value = fogDensity;

    this.butterflyMaterial.uniforms.uTime.value = elapsed;
    this.butterflyMaterial.uniforms.uEnergy.value = overall;
    this.butterflyMaterial.uniforms.uFogDensity.value = fogDensity;

    this.updateKoiAndCranes(elapsed);
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.group.clear();
  }
}
