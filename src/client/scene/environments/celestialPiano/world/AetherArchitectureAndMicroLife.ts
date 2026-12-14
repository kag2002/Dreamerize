import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LiveMoodColors } from '../PianoMoods';
import type { MusicEnergySnapshot } from '../PianoMusicEngine';
import {
  getMusicalRealmWorldPosition,
  MUSICAL_THEME_REALMS,
} from '../musicalRealmsCatalog';
import {
  VOLUMETRIC_BEAM_FRAGMENT_SHADER,
  VOLUMETRIC_BEAM_VERTEX_SHADER,
} from '../shaders/AetherSpiritShaders';

export const SPIRIT_OBELISK_COUNT = 16;
export const BRIDGE_LANTERN_COUNT = 160;
export const JADE_LOTUS_COUNT = 320;
export const LIGHT_REED_COUNT = 420;
export const KONGMING_LANTERN_COUNT = 260;
export const CURL_QI_PARTICLE_COUNT = 3200;

export interface AetherMicroWorldCounts {
  obelisks: number;
  bridgeLanterns: number;
  jadeLotuses: number;
  lightReeds: number;
  kongmingLanterns: number;
  qiParticles: number;
}

// ============================================================================
// SHADERS (Strictly 7-bit ASCII, ascending smoothstep(low, high, x))
// ============================================================================

const SPIRE_HELIX_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  void main() {
    vUv = uv;
    float spin = uTime * 0.55;
    float c = cos(spin);
    float s = sin(spin);
    vec3 p = vec3(position.x * c - position.z * s, position.y, position.x * s + position.z * c);
    vec4 worldPos = modelMatrix * vec4(p, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * vec3(normal.x * c - normal.z * s, normal.y, normal.x * s + normal.z * c));
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SPIRE_HELIX_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uEnergy;
  uniform vec3 uJadeColor;
  uniform vec3 uCyanColor;
  uniform vec3 uGoldColor;
  uniform float uFogDensity;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 1.9);

    float rise = exp(-pow(fract(vUv.x * 4.0 - uTime * 0.55) - 0.5, 2.0) * 30.0);
    float endFade = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.90, 1.0, vUv.x));

    vec3 col = mix(uJadeColor, uCyanColor, vUv.x);
    col = mix(col, uGoldColor, rise * 0.72 + fresnel * 0.35);
    col *= (0.75 + fresnel * 1.15 + rise * 1.25 + uEnergy * 0.65);

    float dist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-pow(dist * uFogDensity * 0.55, 2.0));
    col *= (1.0 - clamp(fogF, 0.0, 0.85));

    float alpha = (0.24 + fresnel * 0.45 + rise * 0.45) * endFade;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
  }
`;

const SHOCKWAVE_RING_VERTEX_SHADER = /* glsl */ `
  attribute float aRingPhase;
  uniform float uTime;

  varying float vLife;
  varying vec3 vWorldPos;

  void main() {
    float life = fract(uTime * 0.24 + aRingPhase);
    vLife = life;
    float radiusScale = 1.0 + life * 11.5;
    vec3 p = vec3(position.x * radiusScale, position.y + 4.0 + life * 135.0, position.z * radiusScale);
    vec4 worldPos = modelMatrix * vec4(p, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SHOCKWAVE_RING_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uEnergy;
  uniform vec3 uCyanColor;
  uniform vec3 uGoldColor;

  varying float vLife;
  varying vec3 vWorldPos;

  void main() {
    float fade = smoothstep(0.0, 0.14, vLife) * (1.0 - smoothstep(0.45, 1.0, vLife));
    vec3 col = mix(uGoldColor, uCyanColor, vLife) * (1.15 + uEnergy * 0.65);
    gl_FragColor = vec4(col, fade * 0.52);
  }
`;

const OBELISK_VERTEX_SHADER = /* glsl */ `
  attribute float aPartTag;
  attribute vec4 aObeliskPose;
  attribute vec3 aObeliskColor;

  uniform float uTime;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying float vPartTag;
  varying vec3 vColor;
  varying float vPhase;

  void main() {
    vPartTag = aPartTag;
    vColor = aObeliskColor;
    float phase = aObeliskPose.w;
    vPhase = phase;

    vec3 lp = position;

    // Rotating crystal core (tag ~0.55) and counter-rotating apex armillary rings (tag >= 0.78)
    float isCore = smoothstep(0.42, 0.52, aPartTag) * (1.0 - smoothstep(0.62, 0.72, aPartTag));
    float isRing = smoothstep(0.74, 0.84, aPartTag);
    float coreSpin = isCore * (uTime * 1.1 + phase);
    float ringSpin = isRing * (uTime * 0.85 * (mod(aPartTag * 20.0, 2.0) > 1.0 ? 1.0 : -1.0) + phase);
    float rot = coreSpin + ringSpin;

    float c = cos(rot);
    float s = sin(rot);
    vec3 rp = vec3(lp.x * c - lp.z * s, lp.y, lp.x * s + lp.z * c);
    rp.y += (isCore + isRing) * sin(uTime * 1.3 + phase) * 2.4;

    vec3 worldPos = rp + vec3(aObeliskPose.x, aObeliskPose.y, aObeliskPose.z);
    vWorldPos = worldPos;
    vNormalWorld = normalize(vec3(normal.x * c - normal.z * s, normal.y, normal.x * s + normal.z * c));
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const OBELISK_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uEnergy;
  uniform vec3 uGoldColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying float vPartTag;
  varying vec3 vColor;
  varying float vPhase;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.3);

    vec3 keyDir = normalize(vec3(0.4, 0.85, 0.35));
    float diff = 0.24 + 0.76 * max(dot(N, keyDir), 0.0);
    float spec = pow(max(dot(reflect(-keyDir, N), V), 0.0), 36.0);

    float isCore = smoothstep(0.42, 0.52, vPartTag) * (1.0 - smoothstep(0.62, 0.72, vPartTag));
    float isRing = smoothstep(0.74, 0.84, vPartTag);

    vec3 stoneCol = mix(vec3(0.025, 0.042, 0.088), vColor * 0.25, 0.36) * diff + vColor * fresnel * 0.58;
    vec3 coreCol = mix(vColor, vec3(0.95, 0.99, 1.0), 0.32) * (1.05 + fresnel * 0.9 + uEnergy * 0.5);
    vec3 ringCol = mix(uGoldColor, vColor, 0.35) * (0.85 + spec * 0.9 + fresnel * 0.65);

    vec3 col = mix(stoneCol, coreCol, isCore);
    col = mix(col, ringCol, isRing);
    col = col / (1.0 + col * 0.22);

    float dist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-pow(dist * uFogDensity * 0.56, 2.0));
    col = mix(col, uFogColor, clamp(fogF, 0.0, 0.84));

    gl_FragColor = vec4(col, 0.96);
  }
`;

const LOTUS_VERTEX_SHADER = /* glsl */ `
  attribute float aPartTag;
  attribute vec4 aLotusPose;
  attribute vec3 aLotusColor;

  uniform float uTime;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying float vPartTag;
  varying vec3 vColor;
  varying float vPhase;

  void main() {
    vPartTag = aPartTag;
    vColor = aLotusColor;
    float phase = aLotusPose.w;
    vPhase = phase;

    float scale = aLotusPose.y;
    float breath = 1.0 + sin(uTime * 1.4 + phase) * 0.06;
    vec3 p = position * scale;
    p.xz *= breath;
    float bobY = 0.22 + sin(uTime * 1.6 + phase) * 0.14;

    vec3 worldPos = vec3(aLotusPose.x + p.x, bobY + p.y, aLotusPose.z + p.z);
    vWorldPos = worldPos;
    vNormalWorld = normalize(normal);
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const LOTUS_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uEnergy;
  uniform vec3 uGoldColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying float vPartTag;
  varying vec3 vColor;
  varying float vPhase;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.1);

    float isCore = smoothstep(0.7, 0.95, vPartTag);
    float pulse = 0.88 + 0.16 * sin(uTime * 2.2 + vPhase);

    vec3 petalCol = mix(vColor * 0.42, vColor * 1.15, fresnel) * pulse;
    vec3 coreCol = mix(uGoldColor, vec3(1.0, 0.96, 0.85), 0.35) * (1.2 + uEnergy * 0.45) * pulse;
    vec3 col = mix(petalCol, coreCol, isCore);

    float dist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-pow(dist * uFogDensity * 0.68, 2.0));
    col = mix(col, uFogColor, clamp(fogF, 0.0, 0.86));

    gl_FragColor = vec4(col, mix(0.84, 0.96, isCore));
  }
`;

const REED_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aReedPose;
  attribute vec3 aReedColor;

  uniform float uTime;

  varying float vTipT;
  varying vec3 vColor;
  varying vec3 vWorldPos;

  void main() {
    float hNorm = clamp(position.y / 6.5, 0.0, 1.0);
    vTipT = hNorm;
    vColor = aReedColor;

    float phase = aReedPose.w;
    float scale = aReedPose.y;
    vec3 p = position * scale;

    // Gentle wind-swaying light reeds along island edges
    float bend = hNorm * hNorm;
    p.x += sin(uTime * 1.9 + phase + aReedPose.x * 0.04) * 1.45 * bend * scale;
    p.z += cos(uTime * 1.5 + phase * 1.3 + aReedPose.z * 0.04) * 1.15 * bend * scale;

    vec3 worldPos = vec3(aReedPose.x + p.x, 0.45 + p.y, aReedPose.z + p.z);
    vWorldPos = worldPos;
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const REED_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uEnergy;
  uniform vec3 uGoldColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying float vTipT;
  varying vec3 vColor;
  varying vec3 vWorldPos;

  void main() {
    vec3 col = mix(vColor * 0.35, mix(vColor, uGoldColor, 0.45), smoothstep(0.25, 0.95, vTipT));
    col *= (0.75 + smoothstep(0.65, 1.0, vTipT) * (0.9 + uEnergy * 0.5));

    float dist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-pow(dist * uFogDensity * 0.68, 2.0));
    col = mix(col, uFogColor, clamp(fogF, 0.0, 0.88));

    gl_FragColor = vec4(col, 0.88);
  }
`;

const KONGMING_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aLanternSeed;
  attribute float aPhase;

  uniform float uTime;

  varying vec3 vWorldPos;
  varying float vHeightT;
  varying float vPhase;
  varying float vLocalY;

  void main() {
    vPhase = aPhase;
    vLocalY = position.y;

    float cycle = fract(uTime * aLanternSeed.w + aPhase * 0.17);
    vHeightT = cycle;

    float wy = 4.0 + cycle * 265.0;
    float driftX = sin(uTime * 0.32 + aPhase) * 16.0;
    float driftZ = cos(uTime * 0.27 + aPhase * 1.4) * 16.0;

    float rot = uTime * 0.45 + aPhase;
    float c = cos(rot);
    float s = sin(rot);
    vec3 rp = vec3(position.x * c - position.z * s, position.y, position.x * s + position.z * c);

    vec3 worldPos = vec3(aLanternSeed.x + driftX, wy, aLanternSeed.z + driftZ) + rp;
    vWorldPos = worldPos;
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const KONGMING_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uEnergy;
  uniform float uFogDensity;

  varying vec3 vWorldPos;
  varying float vHeightT;
  varying float vPhase;
  varying float vLocalY;

  void main() {
    float fadeIn = smoothstep(0.0, 0.08, vHeightT);
    float fadeOut = 1.0 - smoothstep(0.78, 1.0, vHeightT);
    float flicker = 0.88 + 0.14 * sin(uTime * 6.5 + vPhase * 3.0);

    // Warm flame core at bottom of Kongming paper lantern grading to soft amber crown
    float bottomHeat = 1.0 - smoothstep(-1.4, 1.4, vLocalY);
    vec3 amber = vec3(1.0, 0.55, 0.24);
    vec3 gold = vec3(1.0, 0.84, 0.44);
    vec3 col = mix(amber, gold, 0.35 + bottomHeat * 0.65) * (1.25 + bottomHeat * 0.75 + uEnergy * 0.3) * flicker;

    float dist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-pow(dist * uFogDensity * 0.52, 2.0));
    col *= (1.0 - clamp(fogF, 0.0, 0.85));

    gl_FragColor = vec4(col, fadeIn * fadeOut * 0.88);
  }
`;

const CURL_QI_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aBasePos;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uEnergy;

  varying vec3 vColor;
  varying float vTwinkle;
  varying float vWorldDist;

  void main() {
    vColor = aColor;

    // Pseudo-3D divergence-free curl swirl across the entire 3.6km air volume
    vec3 p = aBasePos;
    float t = uTime * 0.38 + aPhase;
    p.x += sin(t + p.y * 0.03) * 14.0 + cos(t * 0.7 + p.z * 0.01) * 9.0;
    p.y += cos(t * 0.85 + p.x * 0.015) * 10.0 + sin(uTime * 0.5 + aPhase) * 4.0;
    p.z += sin(t * 0.92 + p.x * 0.012) * 14.0;

    vTwinkle = 0.55 + 0.45 * sin(uTime * 2.8 + aPhase * 4.3);

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    vWorldDist = length(mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;

    float ptSize = aSize * uPixelRatio * (1.0 + uEnergy * 0.35) * (240.0 / max(18.0, -mvPos.z));
    gl_PointSize = clamp(ptSize, 1.6, 26.0);
  }
`;

const CURL_QI_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uFogDensity;

  varying vec3 vColor;
  varying float vTwinkle;
  varying float vWorldDist;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    // Soft glowing 4-point star + circular aura mote
    float circle = exp(-d * d * 18.0);
    float star = exp(-abs(uv.x) * 26.0) * exp(-abs(uv.y) * 5.0)
      + exp(-abs(uv.y) * 26.0) * exp(-abs(uv.x) * 5.0);
    float shape = clamp(circle + star * 0.45, 0.0, 1.2);

    float fogF = 1.0 - exp(-pow(vWorldDist * uFogDensity * 0.58, 2.0));
    vec3 col = vColor * shape * (0.85 + vTwinkle * 0.55) * (1.0 - clamp(fogF, 0.0, 0.85));
    gl_FragColor = vec4(col, shape * vTwinkle * 0.72);
  }
`;

const FLOATING_DEBRIS_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aDebrisPose;
  attribute vec3 aDebrisColor;

  uniform float uTime;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vColor;

  void main() {
    vColor = aDebrisColor;
    float phase = aDebrisPose.w;

    float spin = uTime * 0.55 + phase;
    float c = cos(spin);
    float s = sin(spin);
    vec3 rp = vec3(position.x * c - position.z * s, position.y, position.x * s + position.z * c);
    float bob = sin(uTime * 0.9 + phase) * 3.8;

    vec3 worldPos = vec3(aDebrisPose.x, aDebrisPose.y + bob, aDebrisPose.z) + rp;
    vWorldPos = worldPos;
    vNormalWorld = normalize(vec3(normal.x * c - normal.z * s, normal.y, normal.x * s + normal.z * c));
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const FLOATING_DEBRIS_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vColor;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.4);
    vec3 keyDir = normalize(vec3(0.4, 0.85, 0.35));
    float diff = 0.25 + 0.75 * max(dot(N, keyDir), 0.0);

    vec3 col = vec3(0.025, 0.04, 0.085) * diff + vColor * (fresnel * 0.72 + 0.16);
    float dist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-pow(dist * uFogDensity * 0.60, 2.0));
    col = mix(col, uFogColor, clamp(fogF, 0.0, 0.85));
    gl_FragColor = vec4(col, 0.94);
  }
`;

// ============================================================================
// GEOMETRY BUILDERS
// ============================================================================

function prepTaggedPart(raw: THREE.BufferGeometry, tag: number): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  raw.dispose();
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  g.computeVertexNormals();
  const count = g.getAttribute('position').count;
  const tags = new Float32Array(count);
  tags.fill(tag);
  g.setAttribute('aPartTag', new THREE.BufferAttribute(tags, 1));
  return g;
}

/**
 * Tiered floating-gap Seven-Color Spirit Obelisk base geometry (~145m tall).
 */
function buildSpiritObeliskGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Grounded terraced stone-jade base pedestal
  const base = new THREE.CylinderGeometry(14, 19, 14, 8);
  base.translate(0, 7, 0);
  parts.push(prepTaggedPart(base, 0.1));

  // Lower floating-gap segmented stone shaft
  const shaft1 = new THREE.CylinderGeometry(7.2, 11.2, 46, 6);
  shaft1.translate(0, 39, 0);
  parts.push(prepTaggedPart(shaft1, 0.2));

  // Upper split floating monolith cap (gap between y=62 and y=88 houses the spinning crystal core!)
  const shaft2 = new THREE.ConeGeometry(7.4, 48, 6);
  shaft2.translate(0, 118, 0);
  parts.push(prepTaggedPart(shaft2, 0.25));

  // Spinning luminous crystal core levitating inside the floating gap
  const core = new THREE.OctahedronGeometry(9.2, 0);
  core.scale(0.85, 1.85, 0.85);
  core.translate(0, 76, 0);
  parts.push(prepTaggedPart(core, 0.55));

  // 3 counter-rotating armillary rune rings orbiting the crown
  const ring1 = new THREE.TorusGeometry(20, 1.25, 8, 32);
  ring1.rotateX(Math.PI * 0.42);
  ring1.translate(0, 118, 0);
  parts.push(prepTaggedPart(ring1, 0.82));

  const ring2 = new THREE.TorusGeometry(26, 1.05, 8, 32);
  ring2.rotateX(Math.PI * 0.55);
  ring2.rotateZ(0.45);
  ring2.translate(0, 118, 0);
  parts.push(prepTaggedPart(ring2, 0.88));

  const ring3 = new THREE.TorusGeometry(15, 0.95, 8, 28);
  ring3.rotateX(Math.PI * 0.5);
  ring3.translate(0, 76, 0);
  parts.push(prepTaggedPart(ring3, 0.94));

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to merge Spirit Obelisk geometry');
  return merged;
}

/**
 * Twin-helix Central Resonance Spire energy tubes rising 165m behind the piano.
 */
function buildResonanceSpireHelixGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let strand = 0; strand < 2; strand++) {
    const pts: THREE.Vector3[] = [];
    const offset = strand * Math.PI;
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const y = 4 + t * 172;
      const r = (1.0 - t * 0.58) * 14.5 + Math.sin(t * Math.PI) * 5.0;
      const a = t * Math.PI * 6.5 + offset;
      pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(curve, 64, 1.15, 6, false);
    const nonIdx = tube.toNonIndexed();
    tube.dispose();
    nonIdx.computeVertexNormals();
    parts.push(nonIdx);
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to merge Resonance Spire Helix geometry');
  return merged;
}

/**
 * Sculpted luminous Jade Lotus Bloom (8 layered petals + glowing stamen pearl).
 */
function buildJadeLotusGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const petal = new THREE.ConeGeometry(1.15, 3.4, 4);
    petal.scale(1.0, 1.0, 0.34);
    petal.rotateX(0.95);
    petal.rotateY(a);
    petal.translate(Math.sin(a) * 1.4, 0.9, Math.cos(a) * 1.4);
    parts.push(prepTaggedPart(petal, 0.25));
  }
  const pearl = new THREE.OctahedronGeometry(0.95, 1);
  pearl.translate(0, 1.35, 0);
  parts.push(prepTaggedPart(pearl, 0.95));

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to merge Jade Lotus geometry');
  return merged;
}

/**
 * Interlocking Gold-Jade Clockwork Gear Wheel geometry (toothed rim + spokes + hub).
 */
function buildClockworkGearGeometry(radius: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rim = new THREE.TorusGeometry(radius, radius * 0.085, 8, 32);
  rim.rotateX(Math.PI * 0.5);
  parts.push(prepTaggedPart(rim, 0.5));

  const hub = new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, radius * 0.16, 12);
  parts.push(prepTaggedPart(hub, 0.8));

  for (let s = 0; s < 6; s++) {
    const a = (s / 6) * Math.PI * 2;
    const spoke = new THREE.BoxGeometry(radius * 0.1, radius * 0.1, radius * 1.85);
    spoke.rotateY(a);
    parts.push(prepTaggedPart(spoke, 0.5));
  }
  const teeth = 18;
  for (let t = 0; t < teeth; t++) {
    const a = (t / teeth) * Math.PI * 2;
    const tooth = new THREE.BoxGeometry(radius * 0.14, radius * 0.14, radius * 0.24);
    tooth.rotateY(a);
    tooth.translate(Math.sin(a) * (radius * 1.12), 0, Math.cos(a) * (radius * 1.12));
    parts.push(prepTaggedPart(tooth, 0.9));
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error('Failed to merge Clockwork Gear geometry');
  return merged;
}

// ============================================================================
// MAIN SYSTEM CLASS
// ============================================================================

/**
 * AetherArchitectureAndMicroLife:
 * Delivers 3-Tier Visual Density across the entire 3.6km Ethereal Spiritual Aether Realm:
 * - Tier 1 (Macro): Central Resonance Spire (twin helix + expanding acoustic shockwaves),
 *   16 Seven-Color Spirit Obelisks with counter-rotating armillary rings & Volumetric Light Beams,
 *   Floating Island Rock Undersides + 192 orbiting crystal shards + rotating Gold-Jade Clockwork Gears.
 * - Tier 2 (Mid): 160 Warm-Amber Bridge Lantern Pillars framing every radial & ring promenade.
 * - Tier 3 (Micro): 320 Jade Lotus Blooms, 420 Wind-Swaying Light Reeds, 260 Rising Kongming
 *   Spirit Lanterns, and 3,200 3D Curl-Noise Qi Particles sparkling from every camera angle!
 */
export class AetherArchitectureAndMicroLife {
  readonly group = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly spireMaterial: THREE.ShaderMaterial;
  private readonly shockwaveMaterial: THREE.ShaderMaterial;
  private readonly obeliskMaterial: THREE.ShaderMaterial;
  private readonly beamMaterial: THREE.ShaderMaterial;
  private readonly debrisMaterial: THREE.ShaderMaterial;
  private readonly lotusMaterial: THREE.ShaderMaterial;
  private readonly reedMaterial: THREE.ShaderMaterial;
  private readonly kongmingMaterial: THREE.ShaderMaterial;
  private readonly qiParticleMaterial: THREE.ShaderMaterial;
  private readonly qiParticleGeom: THREE.BufferGeometry;
  private readonly kongmingGeom: THREE.InstancedBufferGeometry;
  private readonly gears: THREE.Mesh[] = [];
  private readonly gearMaterial: THREE.MeshStandardMaterial;

  constructor(moodColors: LiveMoodColors, fogDensity: number) {
    this.group.name = 'AetherArchitectureAndMicroLife';

    // === TIER 1A: Central Resonance Spire (Twin Helix + Expanding Shockwave Rings) ===
    const spireGeom = buildResonanceSpireHelixGeometry();
    this.geometries.push(spireGeom);
    this.spireMaterial = new THREE.ShaderMaterial({
      vertexShader: SPIRE_HELIX_VERTEX_SHADER,
      fragmentShader: SPIRE_HELIX_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uJadeColor: { value: moodColors.leftPrimary.clone() },
        uCyanColor: { value: moodColors.rightPrimary.clone() },
        uGoldColor: { value: moodColors.accentMetal.clone() },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.materials.push(this.spireMaterial);
    const spireMesh = new THREE.Mesh(spireGeom, this.spireMaterial);
    spireMesh.name = 'CentralResonanceSpireHelix';
    spireMesh.position.set(0, 0, -18);
    spireMesh.frustumCulled = false;
    this.group.add(spireMesh);

    const shockBase = new THREE.TorusGeometry(14, 0.55, 8, 48);
    shockBase.rotateX(Math.PI * 0.5);
    const shockGeom = new THREE.InstancedBufferGeometry();
    shockGeom.setAttribute('position', shockBase.getAttribute('position'));
    if (shockBase.index) shockGeom.setIndex(shockBase.index);
    shockGeom.instanceCount = 5;
    const ringPhases = new Float32Array([0.0, 0.2, 0.4, 0.6, 0.8]);
    shockGeom.setAttribute('aRingPhase', new THREE.InstancedBufferAttribute(ringPhases, 1));
    shockBase.dispose();
    this.geometries.push(shockGeom);

    this.shockwaveMaterial = new THREE.ShaderMaterial({
      vertexShader: SHOCKWAVE_RING_VERTEX_SHADER,
      fragmentShader: SHOCKWAVE_RING_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uCyanColor: { value: moodColors.rightPrimary.clone() },
        uGoldColor: { value: moodColors.accentMetal.clone() },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.materials.push(this.shockwaveMaterial);
    const shockMesh = new THREE.Mesh(shockGeom, this.shockwaveMaterial);
    shockMesh.name = 'ResonanceSpireShockwaves';
    shockMesh.position.set(0, 0, -18);
    shockMesh.frustumCulled = false;
    this.group.add(shockMesh);

    // === TIER 1B: 16 Seven-Color Spirit Obelisks + Soft Volumetric Light Beams ===
    const obeliskBase = buildSpiritObeliskGeometry();
    const obeliskGeom = new THREE.InstancedBufferGeometry();
    obeliskGeom.setAttribute('position', obeliskBase.getAttribute('position'));
    obeliskGeom.setAttribute('normal', obeliskBase.getAttribute('normal'));
    obeliskGeom.setAttribute('aPartTag', obeliskBase.getAttribute('aPartTag'));
    obeliskGeom.instanceCount = SPIRIT_OBELISK_COUNT;

    const obPoses = new Float32Array(SPIRIT_OBELISK_COUNT * 4);
    const obColors = new Float32Array(SPIRIT_OBELISK_COUNT * 3);
    const beamPoses = new Float32Array(SPIRIT_OBELISK_COUNT * 4);
    const sevenColors = [
      '#1de9b6',
      '#38e8ff',
      '#9d6bff',
      '#ffd166',
      '#ff8c42',
      '#f472b6',
      '#60a5fa',
    ];
    const tmpCol = new THREE.Color();

    for (let i = 0; i < SPIRIT_OBELISK_COUNT; i++) {
      const a = (i / SPIRIT_OBELISK_COUNT) * Math.PI * 2;
      const r = 2380;
      const px = Math.cos(a) * r;
      const pz = Math.sin(a) * r;
      const phase = i * 0.77;

      obPoses[i * 4] = px;
      obPoses[i * 4 + 1] = 0;
      obPoses[i * 4 + 2] = pz;
      obPoses[i * 4 + 3] = phase;

      beamPoses[i * 4] = px;
      beamPoses[i * 4 + 1] = 385; // bottom of 580m cone sits right at obelisk apex ~95m
      beamPoses[i * 4 + 2] = pz;
      beamPoses[i * 4 + 3] = phase;

      tmpCol.set(sevenColors[i % sevenColors.length]);
      obColors[i * 3] = tmpCol.r;
      obColors[i * 3 + 1] = tmpCol.g;
      obColors[i * 3 + 2] = tmpCol.b;
    }
    obeliskGeom.setAttribute('aObeliskPose', new THREE.InstancedBufferAttribute(obPoses, 4));
    obeliskGeom.setAttribute('aObeliskColor', new THREE.InstancedBufferAttribute(obColors, 3));
    obeliskBase.dispose();
    this.geometries.push(obeliskGeom);

    this.obeliskMaterial = new THREE.ShaderMaterial({
      vertexShader: OBELISK_VERTEX_SHADER,
      fragmentShader: OBELISK_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uGoldColor: { value: moodColors.accentMetal.clone() },
        uFogColor: { value: moodColors.fog.clone() },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: true,
      blending: THREE.NormalBlending,
    });
    this.materials.push(this.obeliskMaterial);
    const obeliskMesh = new THREE.Mesh(obeliskGeom, this.obeliskMaterial);
    obeliskMesh.name = 'SevenColorSpiritObelisks16';
    obeliskMesh.frustumCulled = false;
    this.group.add(obeliskMesh);

    // 16 Volumetric Light Beams piercing into the aurora sky
    const beamBase = new THREE.CylinderGeometry(36, 10, 580, 14, 1, true);
    const beamGeom = new THREE.InstancedBufferGeometry();
    beamGeom.setAttribute('position', beamBase.getAttribute('position'));
    beamGeom.setAttribute('normal', beamBase.getAttribute('normal'));
    beamGeom.setAttribute('uv', beamBase.getAttribute('uv'));
    if (beamBase.index) beamGeom.setIndex(beamBase.index);
    beamGeom.instanceCount = SPIRIT_OBELISK_COUNT;
    beamGeom.setAttribute('aBeamPose', new THREE.InstancedBufferAttribute(beamPoses, 4));
    beamGeom.setAttribute('aBeamColor', new THREE.InstancedBufferAttribute(obColors.slice(), 3));
    beamBase.dispose();
    this.geometries.push(beamGeom);

    this.beamMaterial = new THREE.ShaderMaterial({
      vertexShader: VOLUMETRIC_BEAM_VERTEX_SHADER,
      fragmentShader: VOLUMETRIC_BEAM_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uFogColor: { value: moodColors.fog.clone() },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.materials.push(this.beamMaterial);
    const beamMesh = new THREE.Mesh(beamGeom, this.beamMaterial);
    beamMesh.name = 'ObeliskVolumetricLightBeams';
    beamMesh.frustumCulled = false;
    this.group.add(beamMesh);

    // === TIER 1C: Orbiting Floating Island Crystal Shards + Interlocking Gold-Jade Clockwork Gears ===
    const debrisCount = 192;
    const debrisBase = new THREE.OctahedronGeometry(4.8, 0);
    debrisBase.scale(0.85, 1.65, 0.85);
    const debrisGeom = new THREE.InstancedBufferGeometry();
    debrisGeom.setAttribute('position', debrisBase.getAttribute('position'));
    debrisGeom.setAttribute('normal', debrisBase.getAttribute('normal'));
    if (debrisBase.index) debrisGeom.setIndex(debrisBase.index);
    debrisGeom.instanceCount = debrisCount;

    const debPoses = new Float32Array(debrisCount * 4);
    const debCols = new Float32Array(debrisCount * 3);
    for (let i = 0; i < debrisCount; i++) {
      const realm = MUSICAL_THEME_REALMS[i % MUSICAL_THEME_REALMS.length];
      const pos = getMusicalRealmWorldPosition(realm);
      const localA = (i / 24) * Math.PI * 2 + (i % 7) * 0.4;
      const localR = realm.plazaRadius * (0.95 + (i % 4) * 0.14);
      debPoses[i * 4] = pos.x + Math.cos(localA) * localR;
      debPoses[i * 4 + 1] = 10 + (i % 6) * 9.5;
      debPoses[i * 4 + 2] = pos.z + Math.sin(localA) * localR;
      debPoses[i * 4 + 3] = i * 0.93;

      tmpCol.set(realm.primaryHex);
      debCols[i * 3] = tmpCol.r;
      debCols[i * 3 + 1] = tmpCol.g;
      debCols[i * 3 + 2] = tmpCol.b;
    }
    debrisGeom.setAttribute('aDebrisPose', new THREE.InstancedBufferAttribute(debPoses, 4));
    debrisGeom.setAttribute('aDebrisColor', new THREE.InstancedBufferAttribute(debCols, 3));
    debrisBase.dispose();
    this.geometries.push(debrisGeom);

    this.debrisMaterial = new THREE.ShaderMaterial({
      vertexShader: FLOATING_DEBRIS_VERTEX_SHADER,
      fragmentShader: FLOATING_DEBRIS_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uFogColor: { value: moodColors.fog.clone() },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: true,
    });
    this.materials.push(this.debrisMaterial);
    const debrisMesh = new THREE.Mesh(debrisGeom, this.debrisMaterial);
    debrisMesh.name = 'FloatingIslandCrystalShards';
    debrisMesh.frustumCulled = false;
    this.group.add(debrisMesh);

    // Interlocking Antique-Gold Clockwork Gears on the Baroque & Cyber islands (high-metalness PBR!)
    this.gearMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ffd166'),
      metalness: 0.9,
      roughness: 0.18,
      emissive: new THREE.Color('#ff8c42'),
      emissiveIntensity: 0.55,
    });
    this.materials.push(this.gearMaterial);
    const gearSpecs = [
      { realmIdx: 0, r: 28, dx: -26, dy: 28, dz: 18, tiltX: 0.25 },
      { realmIdx: 0, r: 19, dx: 22, dy: 34, dz: -12, tiltX: -0.2 },
      { realmIdx: 4, r: 30, dx: 24, dy: 32, dz: 20, tiltX: 0.35 },
      { realmIdx: 4, r: 20, dx: -20, dy: 44, dz: -18, tiltX: -0.3 },
    ];
    for (let gIdx = 0; gIdx < gearSpecs.length; gIdx++) {
      const gs = gearSpecs[gIdx];
      const realm = MUSICAL_THEME_REALMS[gs.realmIdx];
      const pos = getMusicalRealmWorldPosition(realm);
      const gearGeo = buildClockworkGearGeometry(gs.r);
      this.geometries.push(gearGeo);
      const gearMesh = new THREE.Mesh(gearGeo, this.gearMaterial);
      gearMesh.name = `IslandClockworkGear_${gIdx}`;
      gearMesh.position.set(pos.x + gs.dx, gs.dy, pos.z + gs.dz);
      gearMesh.rotation.x = gs.tiltX;
      this.group.add(gearMesh);
      this.gears.push(gearMesh);
    }

    // === TIER 2: 160 Warm-Amber Bridge Lantern Pillars along Radial & Ring Boulevards ===
    const pillarGeo = new THREE.CylinderGeometry(0.45, 0.65, 9.5, 6);
    const lampHead = new THREE.OctahedronGeometry(1.5, 1);
    lampHead.translate(0, 5.4, 0);
    const mergedLamp = mergeGeometries(
      [prepTaggedPart(pillarGeo, 0.1), prepTaggedPart(lampHead, 0.95)],
      false,
    );
    if (!mergedLamp) throw new Error('Failed to merge bridge lantern pillar geometry');
    this.geometries.push(mergedLamp);

    const lampMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1a2238'),
      metalness: 0.85,
      roughness: 0.22,
      emissive: new THREE.Color('#ffaa44'),
      emissiveIntensity: 1.9,
    });
    this.materials.push(lampMat);

    const lampInst = new THREE.InstancedMesh(mergedLamp, lampMat, BRIDGE_LANTERN_COUNT);
    lampInst.name = 'WarmBridgeLanternPillars160';
    lampInst.frustumCulled = false;
    const mat4 = new THREE.Matrix4();
    const posV = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3(1, 1, 1);
    let lampIdx = 0;
    // 8 radial bridges x 12 lamps (6 per side) = 96 lamps
    for (let rIdx = 0; rIdx < 8 && lampIdx < BRIDGE_LANTERN_COUNT; rIdx++) {
      const ang = (rIdx / 8) * Math.PI * 2;
      const dirX = Math.sin(ang);
      const dirZ = Math.cos(ang);
      const perpX = dirZ;
      const perpZ = -dirX;
      for (let step = 0; step < 6; step++) {
        const dist = 560 + step * 215;
        for (const side of [-1, 1]) {
          if (lampIdx >= BRIDGE_LANTERN_COUNT) break;
          posV.set(dirX * dist + perpX * side * 14.2, 5.2, dirZ * dist + perpZ * side * 14.2);
          mat4.compose(posV, quat, scl);
          lampInst.setMatrixAt(lampIdx++, mat4);
        }
      }
    }
    // Remaining 64 lamps evenly along the Inner Ring (r=1120) & Outer Ring (r=1920)
    const remaining = BRIDGE_LANTERN_COUNT - lampIdx;
    for (let k = 0; k < remaining; k++) {
      const ringR = k % 2 === 0 ? 1134 : 1934;
      const ang = (k / remaining) * Math.PI * 2;
      posV.set(Math.sin(ang) * ringR, 5.2, Math.cos(ang) * ringR);
      mat4.compose(posV, quat, scl);
      lampInst.setMatrixAt(lampIdx++, mat4);
    }
    lampInst.instanceMatrix.needsUpdate = true;
    this.group.add(lampInst);

    // === TIER 3A: 320 GPU-Instanced Luminous Jade Lotus Blooms on the Mirror Lake ===
    const lotusBase = buildJadeLotusGeometry();
    const lotusGeom = new THREE.InstancedBufferGeometry();
    lotusGeom.setAttribute('position', lotusBase.getAttribute('position'));
    lotusGeom.setAttribute('normal', lotusBase.getAttribute('normal'));
    lotusGeom.setAttribute('aPartTag', lotusBase.getAttribute('aPartTag'));
    lotusGeom.instanceCount = JADE_LOTUS_COUNT;

    const lotusPoses = new Float32Array(JADE_LOTUS_COUNT * 4);
    const lotusColors = new Float32Array(JADE_LOTUS_COUNT * 3);
    const lotusPalette = ['#1de9b6', '#38e8ff', '#f9a8d4', '#a7f3d0', '#ffd166'];
    for (let i = 0; i < JADE_LOTUS_COUNT; i++) {
      const band = i % 4;
      const r =
        band === 0
          ? 180 + (i % 29) * 8.4
          : band === 1
            ? 580 + (i % 37) * 10.8
            : band === 2
              ? 1180 + (i % 41) * 10.6
              : 1760 + (i % 33) * 15.2;
      const ang = (i / JADE_LOTUS_COUNT) * Math.PI * 2 * 3.0 + (i % 13) * 0.27;
      lotusPoses[i * 4] = Math.cos(ang) * r;
      lotusPoses[i * 4 + 1] = 1.1 + (i % 5) * 0.42; // scale
      lotusPoses[i * 4 + 2] = Math.sin(ang) * r;
      lotusPoses[i * 4 + 3] = i * 1.19;
      tmpCol.set(lotusPalette[i % lotusPalette.length]);
      lotusColors[i * 3] = tmpCol.r;
      lotusColors[i * 3 + 1] = tmpCol.g;
      lotusColors[i * 3 + 2] = tmpCol.b;
    }
    lotusGeom.setAttribute('aLotusPose', new THREE.InstancedBufferAttribute(lotusPoses, 4));
    lotusGeom.setAttribute('aLotusColor', new THREE.InstancedBufferAttribute(lotusColors, 3));
    lotusBase.dispose();
    this.geometries.push(lotusGeom);

    this.lotusMaterial = new THREE.ShaderMaterial({
      vertexShader: LOTUS_VERTEX_SHADER,
      fragmentShader: LOTUS_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uGoldColor: { value: moodColors.accentMetal.clone() },
        uFogColor: { value: moodColors.fog.clone() },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    this.materials.push(this.lotusMaterial);
    const lotusMesh = new THREE.Mesh(lotusGeom, this.lotusMaterial);
    lotusMesh.name = 'LuminousJadeLotusBlooms320';
    lotusMesh.frustumCulled = false;
    this.group.add(lotusMesh);

    // === TIER 3B: 420 GPU-Instanced Wind-Swaying Light Reeds & Crystal Grass ===
    const reedBase = new THREE.ConeGeometry(0.42, 6.5, 4, 4);
    reedBase.translate(0, 3.25, 0);
    const reedGeom = new THREE.InstancedBufferGeometry();
    reedGeom.setAttribute('position', reedBase.getAttribute('position'));
    if (reedBase.index) reedGeom.setIndex(reedBase.index);
    reedGeom.instanceCount = LIGHT_REED_COUNT;

    const reedPoses = new Float32Array(LIGHT_REED_COUNT * 4);
    const reedColors = new Float32Array(LIGHT_REED_COUNT * 3);
    for (let i = 0; i < LIGHT_REED_COUNT; i++) {
      // Cluster reeds organically around the 8 Outer Realms & 8 Mid-Ground Sanctuaries
      const isOuter = i % 2 === 0;
      const idx = Math.floor(i / 2) % 8;
      const angCluster = isOuter ? (idx * Math.PI) / 4 : ((idx + 0.5) * Math.PI) / 4;
      const centerR = isOuter ? 1920 : 1120;
      const cx = Math.cos(angCluster) * centerR;
      const cz = Math.sin(angCluster) * centerR;
      const localA = (i * 2.3999) % (Math.PI * 2);
      const localR = (isOuter ? 88 : 64) + (i % 7) * 3.0;

      reedPoses[i * 4] = cx + Math.cos(localA) * localR;
      reedPoses[i * 4 + 1] = 0.85 + (i % 5) * 0.35;
      reedPoses[i * 4 + 2] = cz + Math.sin(localA) * localR;
      reedPoses[i * 4 + 3] = i * 0.71;

      tmpCol.set(i % 3 === 0 ? '#1de9b6' : i % 3 === 1 ? '#38e8ff' : '#ffd166');
      reedColors[i * 3] = tmpCol.r;
      reedColors[i * 3 + 1] = tmpCol.g;
      reedColors[i * 3 + 2] = tmpCol.b;
    }
    reedGeom.setAttribute('aReedPose', new THREE.InstancedBufferAttribute(reedPoses, 4));
    reedGeom.setAttribute('aReedColor', new THREE.InstancedBufferAttribute(reedColors, 3));
    reedBase.dispose();
    this.geometries.push(reedGeom);

    this.reedMaterial = new THREE.ShaderMaterial({
      vertexShader: REED_VERTEX_SHADER,
      fragmentShader: REED_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uGoldColor: { value: moodColors.accentMetal.clone() },
        uFogColor: { value: moodColors.fog.clone() },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    this.materials.push(this.reedMaterial);
    const reedMesh = new THREE.Mesh(reedGeom, this.reedMaterial);
    reedMesh.name = 'WindSwayingLightReeds420';
    reedMesh.frustumCulled = false;
    this.group.add(reedMesh);

    // === TIER 3C: 260 Warm Gold-Amber Rising Kongming Spirit Lanterns ===
    const kmBase = new THREE.CylinderGeometry(1.4, 0.95, 2.8, 6, 1, false);
    this.kongmingGeom = new THREE.InstancedBufferGeometry();
    this.kongmingGeom.setAttribute('position', kmBase.getAttribute('position'));
    if (kmBase.index) this.kongmingGeom.setIndex(kmBase.index);
    this.kongmingGeom.instanceCount = KONGMING_LANTERN_COUNT;

    const kmSeeds = new Float32Array(KONGMING_LANTERN_COUNT * 4);
    const kmPhases = new Float32Array(KONGMING_LANTERN_COUNT);
    for (let i = 0; i < KONGMING_LANTERN_COUNT; i++) {
      const a = (i / KONGMING_LANTERN_COUNT) * Math.PI * 2 * 5.0 + (i % 7) * 0.42;
      const r = 160 + ((i * 53) % 2120);
      kmSeeds[i * 4] = Math.cos(a) * r;
      kmSeeds[i * 4 + 1] = 0;
      kmSeeds[i * 4 + 2] = Math.sin(a) * r;
      kmSeeds[i * 4 + 3] = 0.014 + (i % 5) * 0.004; // gentle rising speed
      kmPhases[i] = i * 1.43;
    }
    this.kongmingGeom.setAttribute('aLanternSeed', new THREE.InstancedBufferAttribute(kmSeeds, 4));
    this.kongmingGeom.setAttribute('aPhase', new THREE.InstancedBufferAttribute(kmPhases, 1));
    kmBase.dispose();
    this.geometries.push(this.kongmingGeom);

    this.kongmingMaterial = new THREE.ShaderMaterial({
      vertexShader: KONGMING_VERTEX_SHADER,
      fragmentShader: KONGMING_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.materials.push(this.kongmingMaterial);
    const kmMesh = new THREE.Mesh(this.kongmingGeom, this.kongmingMaterial);
    kmMesh.name = 'RisingKongmingSpiritLanterns260';
    kmMesh.frustumCulled = false;
    this.group.add(kmMesh);

    // === TIER 3D: 3,200 3D Curl-Noise Qi Particles Sparkling Across the Entire Volume ===
    this.qiParticleGeom = new THREE.BufferGeometry();
    const qPos = new Float32Array(CURL_QI_PARTICLE_COUNT * 3);
    const qBase = new Float32Array(CURL_QI_PARTICLE_COUNT * 3);
    const qCols = new Float32Array(CURL_QI_PARTICLE_COUNT * 3);
    const qSizes = new Float32Array(CURL_QI_PARTICLE_COUNT);
    const qPhases = new Float32Array(CURL_QI_PARTICLE_COUNT);
    const qiPalette = ['#1de9b6', '#38e8ff', '#9d6bff', '#ffd166', '#ff8c42'];

    for (let i = 0; i < CURL_QI_PARTICLE_COUNT; i++) {
      const a = (i * 2.3999632) % (Math.PI * 2);
      // Square-root radial distribution with dense near-piano focus so close-up views always sparkle
      const u = ((i * 0.6180339) % 1.0);
      const r = i < 900 ? 25 + u * 420 : 220 + Math.sqrt(u) * 2600;
      const y = 3.0 + ((i * 19.7) % 240.0);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;

      qPos[i * 3] = x;
      qPos[i * 3 + 1] = y;
      qPos[i * 3 + 2] = z;
      qBase[i * 3] = x;
      qBase[i * 3 + 1] = y;
      qBase[i * 3 + 2] = z;

      tmpCol.set(qiPalette[i % qiPalette.length]);
      qCols[i * 3] = tmpCol.r;
      qCols[i * 3 + 1] = tmpCol.g;
      qCols[i * 3 + 2] = tmpCol.b;

      qSizes[i] = 2.6 + (i % 7) * 0.95;
      qPhases[i] = i * 0.63;
    }
    this.qiParticleGeom.setAttribute('position', new THREE.BufferAttribute(qPos, 3));
    this.qiParticleGeom.setAttribute('aBasePos', new THREE.BufferAttribute(qBase, 3));
    this.qiParticleGeom.setAttribute('aColor', new THREE.BufferAttribute(qCols, 3));
    this.qiParticleGeom.setAttribute('aSize', new THREE.BufferAttribute(qSizes, 1));
    this.qiParticleGeom.setAttribute('aPhase', new THREE.BufferAttribute(qPhases, 1));
    this.geometries.push(this.qiParticleGeom);

    this.qiParticleMaterial = new THREE.ShaderMaterial({
      vertexShader: CURL_QI_VERTEX_SHADER,
      fragmentShader: CURL_QI_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio, 2) : 1 },
        uEnergy: { value: 0 },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.materials.push(this.qiParticleMaterial);

    const qiPoints = new THREE.Points(this.qiParticleGeom, this.qiParticleMaterial);
    qiPoints.name = 'CurlNoiseQiParticles3200';
    qiPoints.frustumCulled = false;
    this.group.add(qiPoints);
  }

  setReducedParticles(reduced: boolean): void {
    this.qiParticleGeom.setDrawRange(
      0,
      reduced ? Math.floor(CURL_QI_PARTICLE_COUNT * 0.35) : CURL_QI_PARTICLE_COUNT,
    );
    this.kongmingGeom.instanceCount = reduced
      ? Math.floor(KONGMING_LANTERN_COUNT * 0.45)
      : KONGMING_LANTERN_COUNT;
  }

  getSummaryCounts(): AetherMicroWorldCounts {
    return {
      obelisks: SPIRIT_OBELISK_COUNT,
      bridgeLanterns: BRIDGE_LANTERN_COUNT,
      jadeLotuses: JADE_LOTUS_COUNT,
      lightReeds: LIGHT_REED_COUNT,
      kongmingLanterns: KONGMING_LANTERN_COUNT,
      qiParticles: CURL_QI_PARTICLE_COUNT,
    };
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

    this.spireMaterial.uniforms.uTime.value = elapsed;
    this.spireMaterial.uniforms.uEnergy.value = overall;
    this.spireMaterial.uniforms.uJadeColor.value.copy(moodColors.leftPrimary);
    this.spireMaterial.uniforms.uCyanColor.value.copy(moodColors.rightPrimary);
    this.spireMaterial.uniforms.uGoldColor.value.copy(moodColors.accentMetal);
    this.spireMaterial.uniforms.uFogDensity.value = fogDensity;

    this.shockwaveMaterial.uniforms.uTime.value = elapsed;
    this.shockwaveMaterial.uniforms.uEnergy.value = overall;
    this.shockwaveMaterial.uniforms.uCyanColor.value.copy(moodColors.rightPrimary);
    this.shockwaveMaterial.uniforms.uGoldColor.value.copy(moodColors.accentMetal);

    this.obeliskMaterial.uniforms.uTime.value = elapsed;
    this.obeliskMaterial.uniforms.uEnergy.value = overall;
    this.obeliskMaterial.uniforms.uGoldColor.value.copy(moodColors.accentMetal);
    this.obeliskMaterial.uniforms.uFogColor.value.copy(moodColors.fog);
    this.obeliskMaterial.uniforms.uFogDensity.value = fogDensity;

    this.beamMaterial.uniforms.uTime.value = elapsed;
    this.beamMaterial.uniforms.uEnergy.value = overall;
    this.beamMaterial.uniforms.uFogColor.value.copy(moodColors.fog);
    this.beamMaterial.uniforms.uFogDensity.value = fogDensity;

    this.debrisMaterial.uniforms.uTime.value = elapsed;
    this.debrisMaterial.uniforms.uFogColor.value.copy(moodColors.fog);
    this.debrisMaterial.uniforms.uFogDensity.value = fogDensity;

    // Spin interlocking antique-gold clockwork gears on the themed satellite islands
    for (let i = 0; i < this.gears.length; i++) {
      this.gears[i].rotation.y = elapsed * (i % 2 === 0 ? 0.32 : -0.46);
    }

    this.lotusMaterial.uniforms.uTime.value = elapsed;
    this.lotusMaterial.uniforms.uEnergy.value = overall;
    this.lotusMaterial.uniforms.uGoldColor.value.copy(moodColors.accentMetal);
    this.lotusMaterial.uniforms.uFogColor.value.copy(moodColors.fog);
    this.lotusMaterial.uniforms.uFogDensity.value = fogDensity;

    this.reedMaterial.uniforms.uTime.value = elapsed;
    this.reedMaterial.uniforms.uEnergy.value = overall;
    this.reedMaterial.uniforms.uGoldColor.value.copy(moodColors.accentMetal);
    this.reedMaterial.uniforms.uFogColor.value.copy(moodColors.fog);
    this.reedMaterial.uniforms.uFogDensity.value = fogDensity;

    this.kongmingMaterial.uniforms.uTime.value = elapsed;
    this.kongmingMaterial.uniforms.uEnergy.value = overall;
    this.kongmingMaterial.uniforms.uFogDensity.value = fogDensity;

    this.qiParticleMaterial.uniforms.uTime.value = elapsed;
    this.qiParticleMaterial.uniforms.uEnergy.value = overall;
    this.qiParticleMaterial.uniforms.uFogDensity.value = fogDensity;
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.gears.length = 0;
    this.group.clear();
  }
}
