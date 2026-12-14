import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LiveMoodColors } from './PianoMoods';
import type { MusicEnergySnapshot } from './PianoMusicEngine';
import { SIMPLEX_NOISE_3D_GLSL } from './shaders/AetherSpiritShaders';

export const MIDGROUND_SANCTUARY_COUNT = 8;
export const SKY_WHALE_COUNT = 12;
export const LANTERN_BOAT_COUNT = 48;
export const FLOATING_ISLAND_COUNT = 16;

export interface LandscapeSummaryCounts {
  sanctuaries: number;
  whales: number;
  boats: number;
  islands: number;
}

interface MidgroundSanctuarySpec {
  id: string;
  angleRad: number;
  radius: number;
  primaryHex: string;
  secondaryHex: string;
  phase: number;
}

const MIDGROUND_RING_RADIUS = 1120;

/**
 * 8 Mid-Ground Cross-Genre Sound Sanctuaries placed squarely in the 8 pie-wedge voids
 * (22.5 deg, 67.5 deg, ..., 337.5 deg) right along the Inner 360-degree Grand Ring Boulevard.
 */
const MIDGROUND_SANCTUARIES: MidgroundSanctuarySpec[] = [
  {
    id: 'wind-chime-forest',
    angleRad: (0.5 * Math.PI) / 4,
    radius: MIDGROUND_RING_RADIUS,
    primaryHex: '#38BDF8',
    secondaryHex: '#2DD4BF',
    phase: 0.4,
  },
  {
    id: 'lotus-archipelago',
    angleRad: (1.5 * Math.PI) / 4,
    radius: MIDGROUND_RING_RADIUS,
    primaryHex: '#F472B6',
    secondaryHex: '#34D399',
    phase: 1.2,
  },
  {
    id: 'jam-amphitheater',
    angleRad: (2.5 * Math.PI) / 4,
    radius: MIDGROUND_RING_RADIUS,
    primaryHex: '#F59E0B',
    secondaryHex: '#FDE68A',
    phase: 2.0,
  },
  {
    id: 'singing-basalt',
    angleRad: (3.5 * Math.PI) / 4,
    radius: MIDGROUND_RING_RADIUS,
    primaryHex: '#818CF8',
    secondaryHex: '#C084FC',
    phase: 2.8,
  },
  {
    id: 'lantern-harbor',
    angleRad: (4.5 * Math.PI) / 4,
    radius: MIDGROUND_RING_RADIUS,
    primaryHex: '#FB923C',
    secondaryHex: '#FCD34D',
    phase: 3.6,
  },
  {
    id: 'mirror-labyrinth',
    angleRad: (5.5 * Math.PI) / 4,
    radius: MIDGROUND_RING_RADIUS,
    primaryHex: '#60A5FA',
    secondaryHex: '#A5F3FC',
    phase: 4.4,
  },
  {
    id: 'zither-waterfall',
    angleRad: (6.5 * Math.PI) / 4,
    radius: MIDGROUND_RING_RADIUS,
    primaryHex: '#10B981',
    secondaryHex: '#67E8F9',
    phase: 5.2,
  },
  {
    id: 'harmonic-fountain',
    angleRad: (7.5 * Math.PI) / 4,
    radius: MIDGROUND_RING_RADIUS,
    primaryHex: '#6366F1',
    secondaryHex: '#E879F9',
    phase: 6.0,
  },
];

// ============================================================================
// SHADERS (Strictly 7-bit ASCII, ascending smoothstep(low, high, x), no whiteout)
// ============================================================================

const SANCTUARY_VERTEX_SHADER = /* glsl */ `
  attribute float aPartTag;
  attribute float aPhase;
  attribute vec3 aPrimaryColor;
  attribute vec3 aSecondaryColor;

  uniform float uTime;
  uniform float uEnergy;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying float vPartTag;
  varying float vPhase;
  varying vec3 vPrimary;
  varying vec3 vSecondary;

  void main() {
    vPartTag = aPartTag;
    vPhase = aPhase;
    vPrimary = aPrimaryColor;
    vSecondary = aSecondaryColor;

    vec3 p = position;
    float bob = step(0.85, aPartTag) * sin(uTime * 1.4 + aPhase) * 1.4;
    p.y += bob;

    vec4 worldPos = modelMatrix * vec4(p, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SANCTUARY_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uEnergy;
  uniform float uFeastIntensity;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying float vPartTag;
  varying float vPhase;
  varying vec3 vPrimary;
  varying vec3 vSecondary;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = abs(dot(N, V));
    float fresnel = pow(clamp(1.0 - ndotv, 0.0, 1.0), 2.5);

    vec3 keyDir = normalize(vec3(0.45, 0.78, 0.42));
    float diff = 0.25 + 0.75 * max(dot(N, keyDir), 0.0);
    vec3 H = normalize(keyDir + V);
    float spec = pow(max(dot(N, H), 0.0), 34.0);

    vec3 accent = mix(vPrimary, vSecondary, clamp(vPartTag, 0.0, 1.0));
    vec3 obsidianBase = mix(vec3(0.025, 0.038, 0.075), accent * 0.24, 0.42) * diff;

    float vein = pow(0.5 + 0.5 * sin(vWorldPos.y * 0.22 - uTime * 1.6 + vPhase), 6.0);
    float crownBoost = smoothstep(0.65, 1.0, vPartTag);
    float feast = mix(0.65, 1.0, clamp(uFeastIntensity, 0.0, 1.0));

    vec3 col = obsidianBase;
    col += accent * (fresnel * 0.62 + vein * 0.24 + crownBoost * 0.36) * (0.75 + uEnergy * 0.35) * feast;
    col += vec3(0.75, 0.88, 1.0) * spec * 0.28;

    col = col / (1.0 + col * 0.32);

    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity * 0.72, 2.0));
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.86));

    gl_FragColor = vec4(col, 0.96);
  }
`;

const WHALE_VERTEX_SHADER = /* glsl */ `
  attribute float aPartTag;
  attribute vec4 aOrbit;
  attribute vec3 aColor;
  attribute float aPhase;

  uniform float uTime;
  uniform float uEnergy;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying float vPartTag;
  varying vec3 vColor;
  varying float vPhase;

  void main() {
    vPartTag = aPartTag;
    vColor = aColor;
    vPhase = aPhase;
    vLocalPos = position;

    float radius = aOrbit.x;
    float speed = aOrbit.y;
    float baseAngle = aOrbit.z;
    float scale = aOrbit.w;

    float theta = baseAngle + uTime * speed;
    float rWave = radius + sin(theta * 2.0 + aPhase) * 72.0;

    // Local body swimming undulation along Z (head at +Z, tail at -Z)
    vec3 lp = position * scale;
    float zNorm = clamp((-lp.z / max(22.0 * scale, 1.0) + 0.5), 0.0, 1.0);
    float swimWave = sin(uTime * 2.8 + aPhase - zNorm * 4.2);
    lp.y += swimWave * (1.2 + zNorm * 3.6) * scale * 0.45;
    lp.x += cos(uTime * 1.4 + aPhase - zNorm * 3.0) * zNorm * 1.4 * scale * 0.35;

    // Wing fin flap on mid-body side fins (aPartTag around 0.5)
    float isFin = smoothstep(0.35, 0.55, aPartTag) * (1.0 - smoothstep(0.65, 0.85, aPartTag));
    lp.y += isFin * sin(uTime * 2.4 + aPhase) * abs(lp.x) * 0.24;

    // World center & tangent heading along elliptical path
    float cx = cos(theta) * rWave;
    float cz = sin(theta) * rWave;
    float cy = 22.0 + sin(uTime * 0.45 + aPhase) * 26.0 + cos(theta * 3.0 + aPhase) * 14.0;
    cy = max(cy, 7.5);

    float dt = 0.03;
    float thetaNext = theta + dt * sign(speed + 0.0001);
    float rNext = radius + sin(thetaNext * 2.0 + aPhase) * 72.0;
    float nx = cos(thetaNext) * rNext;
    float nz = sin(thetaNext) * rNext;
    float ny = max(22.0 + sin((uTime + 0.03) * 0.45 + aPhase) * 26.0 + cos(thetaNext * 3.0 + aPhase) * 14.0, 7.5);

    vec3 forward = normalize(vec3(nx - cx, (ny - cy) * 0.35, nz - cz));
    vec3 worldUp = vec3(0.0, 1.0, 0.0);
    vec3 right = normalize(cross(worldUp, forward));
    vec3 up = normalize(cross(forward, right));

    vec3 worldOffset = right * lp.x + up * lp.y + forward * lp.z;
    vec3 worldPos = vec3(cx, cy, cz) + worldOffset;
    vec3 nWorld = normalize(right * normal.x + up * normal.y + forward * normal.z);

    vWorldPos = worldPos;
    vNormalWorld = nWorld;

    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const WHALE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uEnergy;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying float vPartTag;
  varying vec3 vColor;
  varying float vPhase;

  ${SIMPLEX_NOISE_3D_GLSL}

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndotv = abs(dot(N, V));
    // Translucent spirit interior + radiant Fresnel aura rim (zero opaque block look)
    float fresnel = pow(clamp(1.0 - ndotv, 0.0, 1.0), 2.5);

    // 3D Simplex Noise flowing internal Qi streams & soft tail dissolve
    float qiNoise = snoise3(vLocalPos * 0.14 + vec3(0.0, uTime * 0.35, -uTime * 1.4 + vPhase)) * 0.5 + 0.5;
    float qiVeins = pow(clamp(qiNoise, 0.0, 1.0), 2.6);
    float tailGlow = smoothstep(0.62, 1.0, vPartTag);
    float tailDissolve = 1.0 - smoothstep(0.55, 1.0, tailGlow * (1.0 - qiNoise * 0.65));

    vec3 goldAccent = vec3(1.0, 0.82, 0.40);
    vec3 col = mix(vColor, goldAccent, tailGlow * 0.45 + qiVeins * 0.25);
    col *= (0.24 + fresnel * 1.45 + qiVeins * 0.72 + tailGlow * 0.42) * (0.85 + uEnergy * 0.38);

    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity * 0.62, 2.0));
    col *= (1.0 - clamp(fogFactor, 0.0, 0.85));

    float alpha = (0.12 + fresnel * 0.56 + qiVeins * 0.24) * tailDissolve;
    if (alpha < 0.015) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
  }
`;

const BOAT_VERTEX_SHADER = /* glsl */ `
  attribute float aPartTag;
  attribute vec4 aBoatOrbit;
  attribute vec3 aBoatColor;

  uniform float uTime;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying float vPartTag;
  varying vec3 vColor;
  varying float vPhase;

  void main() {
    vPartTag = aPartTag;
    vColor = aBoatColor;

    float radius = aBoatOrbit.x;
    float speed = aBoatOrbit.y;
    float baseAngle = aBoatOrbit.z;
    float phase = aBoatOrbit.w;
    vPhase = phase;

    float theta = baseAngle + uTime * speed;
    float rDrift = radius + sin(theta * 3.0 + phase) * 28.0;

    float cx = cos(theta) * rDrift;
    float cz = sin(theta) * rDrift;
    float bobY = 0.55 + sin(uTime * 1.9 + phase) * 0.26;

    float dt = 0.025;
    float thetaNext = theta + dt * sign(speed + 0.0001);
    float rNext = radius + sin(thetaNext * 3.0 + phase) * 28.0;
    vec3 forward = normalize(vec3(cos(thetaNext) * rNext - cx, 0.0, sin(thetaNext) * rNext - cz));
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), forward));
    vec3 up = vec3(0.0, 1.0, 0.0);

    // Gentle wave rock
    float roll = sin(uTime * 1.6 + phase) * 0.045;
    vec3 lp = position;
    float rx = lp.x * cos(roll) - lp.y * sin(roll);
    float ry = lp.x * sin(roll) + lp.y * cos(roll);
    lp.x = rx;
    lp.y = ry;

    vec3 worldPos = vec3(cx, bobY, cz) + right * lp.x + up * lp.y + forward * lp.z;
    vec3 nWorld = normalize(right * normal.x + up * normal.y + forward * normal.z);

    vWorldPos = worldPos;
    vNormalWorld = nWorld;
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const BOAT_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uEnergy;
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
    float fresnel = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.2);

    float isSail = smoothstep(0.35, 0.6, vPartTag) * (1.0 - smoothstep(0.72, 0.9, vPartTag));
    float isLantern = smoothstep(0.82, 1.0, vPartTag);
    float pulse = 0.85 + 0.15 * sin(uTime * 2.6 + vPhase);

    vec3 hullCol = vec3(0.04, 0.055, 0.10) + vColor * fresnel * 0.38;
    vec3 sailCol = mix(vColor * 0.55, vec3(1.0, 0.92, 0.78), 0.25) * (0.65 + fresnel * 0.45);
    vec3 lanternCol = mix(vColor, vec3(1.0, 0.94, 0.80), 0.45) * (1.15 + uEnergy * 0.3) * pulse;

    vec3 col = mix(hullCol, sailCol, isSail);
    col = mix(col, lanternCol, isLantern);
    col = col / (1.0 + col * 0.28);

    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity * 0.70, 2.0));
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.85));

    gl_FragColor = vec4(col, 0.94);
  }
`;

const MOUNTAIN_VERTEX_SHADER = /* glsl */ `
  attribute float aRidgeHeight;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying float vRidgeNorm;

  void main() {
    vRidgeNorm = aRidgeHeight;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const MOUNTAIN_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uBass;
  uniform float uClimax;
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;
  uniform vec3 uSkyHorizon;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying float vRidgeNorm;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.6);

    vec3 moonDir = normalize(vec3(-0.35, 0.72, -0.58));
    float diff = 0.20 + 0.80 * max(dot(N, moonDir), 0.0);

    // Deep obsidian-indigo faceted cliffs
    vec3 rockDark = mix(vec3(0.018, 0.028, 0.062), uSkyHorizon * 0.42, 0.45) * diff;

    // Subtle horizontal harmonic waveform contour strata reacting softly to bass/climax
    float angle = atan(vWorldPos.z, vWorldPos.x);
    float eqWave = sin(angle * 16.0 + uTime * 0.5) * 14.0;
    float contourLine = pow(0.5 + 0.5 * sin((vWorldPos.y + eqWave) * 0.14), 16.0);
    float midBand = smoothstep(40.0, 220.0, vWorldPos.y) * (1.0 - smoothstep(420.0, 640.0, vWorldPos.y));

    // Luminous starlit alpine ridge crest
    float crest = smoothstep(0.62, 0.98, vRidgeNorm);
    vec3 accent = mix(uPrimaryColor, uSecondaryColor, crest);

    vec3 col = rockDark;
    col += accent * contourLine * midBand * (0.28 + uBass * 0.35 + uClimax * 0.28);
    col += mix(uSecondaryColor, vec3(0.75, 0.88, 1.0), 0.35) * crest * (0.34 + fresnel * 0.48);

    // Atmospheric distance blending keeping silhouettes majestic
    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity * 0.48, 2.0));
    float baseMist = 1.0 - smoothstep(0.0, 75.0, vWorldPos.y);
    vec3 mistColor = mix(uFogColor, uSkyHorizon, 0.5);
    col = mix(col, mistColor, clamp(fogFactor * 0.65 + baseMist * 0.48, 0.0, 0.86));

    gl_FragColor = vec4(col, 1.0);
  }
`;

const ISLAND_VERTEX_SHADER = /* glsl */ `
  attribute float aPartTag;
  attribute vec4 aIslandPose;
  attribute vec3 aIslandColor;

  uniform float uTime;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying float vPartTag;
  varying vec3 vColor;
  varying float vPhase;

  void main() {
    vPartTag = aPartTag;
    vColor = aIslandColor;

    float px = aIslandPose.x;
    float py = aIslandPose.y;
    float pz = aIslandPose.z;
    float phase = aIslandPose.w;
    vPhase = phase;

    float bob = sin(uTime * 0.55 + phase) * 5.5;
    float rot = uTime * 0.04 * (mod(phase * 10.0, 2.0) > 1.0 ? 1.0 : -1.0);
    float c = cos(rot);
    float s = sin(rot);

    vec3 lp = position;
    vec3 rotated = vec3(lp.x * c - lp.z * s, lp.y, lp.x * s + lp.z * c);
    vec3 worldPos = rotated + vec3(px, py + bob, pz);
    vec3 nWorld = normalize(vec3(normal.x * c - normal.z * s, normal.y, normal.x * s + normal.z * c));

    vWorldPos = worldPos;
    vNormalWorld = nWorld;
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const ISLAND_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uEnergy;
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
    float fresnel = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.5);

    vec3 keyDir = normalize(vec3(0.4, 0.85, 0.35));
    float diff = 0.24 + 0.76 * max(dot(N, keyDir), 0.0);

    vec3 rockBase = mix(vec3(0.028, 0.042, 0.08), vColor * 0.22, 0.35) * diff;
    float isSpire = smoothstep(0.6, 1.0, vPartTag);
    float pulse = 0.8 + 0.2 * sin(uTime * 1.8 + vPhase);

    vec3 col = rockBase + vColor * (fresnel * 0.55 + isSpire * 0.52 * pulse) * (0.8 + uEnergy * 0.3);
    col = col / (1.0 + col * 0.30);

    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity * 0.56, 2.0));
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.84));

    gl_FragColor = vec4(col, 0.98);
  }
`;

const WATERFALL_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aFallPose;
  attribute vec3 aFallColor;

  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vColor;
  varying float vPhase;

  void main() {
    vUv = uv;
    vColor = aFallColor;

    float px = aFallPose.x;
    float topY = aFallPose.y;
    float pz = aFallPose.z;
    float phase = aFallPose.w;
    vPhase = phase;

    float bob = sin(uTime * 0.55 + phase) * 5.5;
    float curTopY = topY + bob;

    // Cylinder geometry has height 1.0 centered at y = 0 (y in [-0.5, +0.5])
    float t = clamp(position.y + 0.5, 0.0, 1.0);
    float wy = mix(0.5, curTopY, t);

    // Gentle flare at splash bottom & gentle sway
    float flare = 1.0 + (1.0 - t) * 0.65;
    float sway = sin(uTime * 1.4 + t * 4.0 + phase) * 1.2 * (1.0 - t);

    vec3 worldPos = vec3(px + position.x * flare + sway, wy, pz + position.z * flare);
    vWorldPos = worldPos;
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const WATERFALL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uEnergy;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vColor;
  varying float vPhase;

  void main() {
    // Downward scrolling silk streams of liquid starlight
    float s1 = 0.5 + 0.5 * sin(vUv.x * 25.1327 + sin(vUv.y * 8.0 + uTime * 2.2 + vPhase) * 0.8);
    float s2 = 0.5 + 0.5 * sin(vUv.y * 28.0 + uTime * 7.5 + vPhase * 3.0);
    float streak = pow(s1, 2.2) * (0.55 + 0.45 * s2);

    float bottomMist = 1.0 - smoothstep(0.0, 0.16, vUv.y);
    float topSoft = 1.0 - smoothstep(0.88, 1.0, vUv.y);
    float bodyAlpha = (0.14 + streak * 0.34 + bottomMist * 0.28) * topSoft;

    vec3 col = mix(vColor * 0.72, vec3(0.84, 0.95, 1.0), streak * 0.45 + bottomMist * 0.4);
    col *= (0.78 + uEnergy * 0.25);

    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity * 0.56, 2.0));
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.82));

    gl_FragColor = vec4(col, clamp(bodyAlpha, 0.0, 0.62));
  }
`;

const SPLASH_RING_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aSplashPose;
  attribute vec3 aSplashColor;

  varying vec2 vLocalXZ;
  varying vec3 vWorldPos;
  varying vec3 vColor;
  varying float vPhase;

  void main() {
    vLocalXZ = position.xz;
    vColor = aSplashColor;
    vPhase = aSplashPose.w;

    vec3 worldPos = position + vec3(aSplashPose.x, 0.68, aSplashPose.z);
    vWorldPos = worldPos;
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

const SPLASH_RING_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uEnergy;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec2 vLocalXZ;
  varying vec3 vWorldPos;
  varying vec3 vColor;
  varying float vPhase;

  void main() {
    float r = length(vLocalXZ) / 48.0;
    if (r > 1.0) discard;

    float wave = fract(r * 3.0 - uTime * 0.45 + vPhase);
    float ring = smoothstep(0.15, 0.5, wave) * (1.0 - smoothstep(0.5, 0.88, wave));
    float core = 1.0 - smoothstep(0.0, 0.28, r);
    float edgeFade = 1.0 - smoothstep(0.55, 1.0, r);

    vec3 col = mix(vColor, vec3(0.85, 0.96, 1.0), core * 0.55) * (0.75 + uEnergy * 0.25);
    float alpha = (ring * 0.34 + core * 0.42) * edgeFade;

    float dist = length(cameraPosition - vWorldPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity * 0.58, 2.0));
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 0.85));

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.58));
  }
`;

// ============================================================================
// PROCEDURAL GEOMETRY HELPERS (Zero NaN, uniform non-indexed attributes)
// ============================================================================

function normalizePartForSanctuary(
  raw: THREE.BufferGeometry,
  tag: number,
  phase: number,
  primary: THREE.Color,
  secondary: THREE.Color,
): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  raw.dispose();
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  g.computeVertexNormals();
  const count = g.getAttribute('position').count;

  const tags = new Float32Array(count);
  const phases = new Float32Array(count);
  const primaries = new Float32Array(count * 3);
  const secondaries = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    tags[i] = tag;
    phases[i] = phase;
    primaries[i * 3] = primary.r;
    primaries[i * 3 + 1] = primary.g;
    primaries[i * 3 + 2] = primary.b;
    secondaries[i * 3] = secondary.r;
    secondaries[i * 3 + 1] = secondary.g;
    secondaries[i * 3 + 2] = secondary.b;
  }
  g.setAttribute('aPartTag', new THREE.BufferAttribute(tags, 1));
  g.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  g.setAttribute('aPrimaryColor', new THREE.BufferAttribute(primaries, 3));
  g.setAttribute('aSecondaryColor', new THREE.BufferAttribute(secondaries, 3));
  return g;
}

function normalizeSimplePart(raw: THREE.BufferGeometry, tag: number): THREE.BufferGeometry {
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
 * Builds all 8 unique Mid-Ground Cross-Genre Sound Sanctuaries merged into 1 single draw call.
 */
function buildMidgroundSanctuariesGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  for (let sIdx = 0; sIdx < MIDGROUND_SANCTUARIES.length; sIdx++) {
    const spec = MIDGROUND_SANCTUARIES[sIdx];
    const cx = Math.cos(spec.angleRad) * spec.radius;
    const cz = Math.sin(spec.angleRad) * spec.radius;
    const primary = new THREE.Color(spec.primaryHex);
    const secondary = new THREE.Color(spec.secondaryHex);

    const addPart = (raw: THREE.BufferGeometry, tag: number) => {
      raw.rotateY(-spec.angleRad + Math.PI * 0.5);
      raw.translate(cx, 0, cz);
      parts.push(normalizePartForSanctuary(raw, tag, spec.phase, primary, secondary));
    };

    // 1. Grounded terraced obsidian sanctuary island plaza (r = 56m)
    const lowerPlinth = new THREE.CylinderGeometry(54, 58, 2.2, 24);
    lowerPlinth.translate(0, 1.1, 0);
    addPart(lowerPlinth, 0.08);

    const upperPlinth = new THREE.CylinderGeometry(36, 40, 2.4, 24);
    upperPlinth.translate(0, 2.8, 0);
    addPart(upperPlinth, 0.22);

    const rimTorus = new THREE.TorusGeometry(55, 1.1, 8, 48);
    rimTorus.rotateX(Math.PI * 0.5);
    rimTorus.translate(0, 2.3, 0);
    addPart(rimTorus, 0.65);

    // 2. Theme-specific architectural landmark filling the pie-wedge skyline
    switch (spec.id) {
      case 'wind-chime-forest': {
        // Grand hovering ring canopy + 16 slender crystal wind-chime tubes
        const canopy = new THREE.TorusGeometry(28, 1.8, 10, 36);
        canopy.rotateX(Math.PI * 0.5);
        canopy.translate(0, 62, 0);
        addPart(canopy, 0.72);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          const arch = new THREE.CylinderGeometry(1.4, 2.2, 62, 8);
          arch.translate(Math.cos(a) * 30, 31, Math.sin(a) * 30);
          addPart(arch, 0.25);
        }
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const r = i % 2 === 0 ? 25 : 16;
          const h = 22 + (i % 5) * 6.5;
          const tube = new THREE.CylinderGeometry(0.9, 0.9, h, 8);
          tube.translate(Math.cos(a) * r, 58 - h * 0.5, Math.sin(a) * r);
          addPart(tube, 0.92);
        }
        break;
      }

      case 'lotus-archipelago': {
        // Sculpted 12-petal crystalline lotus blossom + floating luminous pearl
        for (let ring = 0; ring < 2; ring++) {
          const count = ring === 0 ? 12 : 8;
          const tilt = ring === 0 ? 0.78 : 0.42;
          const rOff = ring === 0 ? 22 : 12;
          const h = ring === 0 ? 34 : 28;
          for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2 + ring * 0.25;
            const petal = new THREE.ConeGeometry(7.2, h, 4);
            petal.scale(1.0, 1.0, 0.35);
            petal.rotateX(tilt);
            petal.rotateY(a);
            petal.translate(Math.sin(a) * rOff, 14 + ring * 5, Math.cos(a) * rOff);
            addPart(petal, ring === 0 ? 0.42 : 0.72);
          }
        }
        const pearl = new THREE.OctahedronGeometry(8.5, 1);
        pearl.translate(0, 46, 0);
        addPart(pearl, 0.95);
        break;
      }

      case 'jam-amphitheater': {
        // 3-tier semicircular open-air seating + twin acoustic parabolic shells
        for (let t = 0; t < 3; t++) {
          const tier = new THREE.TorusGeometry(24 + t * 9, 2.6, 8, 28, Math.PI * 1.35);
          tier.rotateX(Math.PI * 0.5);
          tier.rotateY(-Math.PI * 0.18);
          tier.translate(0, 4.5 + t * 4.2, 0);
          addPart(tier, 0.2 + t * 0.1);
        }
        for (let s = 0; s < 3; s++) {
          const arch = new THREE.TorusGeometry(26 + s * 6, 1.6, 10, 32, Math.PI);
          arch.translate(0, 4, -8 - s * 4);
          addPart(arch, 0.55 + s * 0.14);
        }
        const beacon = new THREE.CylinderGeometry(1.8, 3.2, 46, 10);
        beacon.translate(0, 23, 0);
        addPart(beacon, 0.9);
        break;
      }

      case 'singing-basalt': {
        // Dramatic spiral of 15 hexagonal singing basalt organ columns
        for (let i = 0; i < 15; i++) {
          const t = i / 14;
          const a = t * Math.PI * 3.1;
          const r = 10 + t * 28;
          const h = 18 + (1 - t) * 52 + (i % 3) * 6;
          const col = new THREE.CylinderGeometry(3.4, 4.2, h, 6);
          col.translate(Math.cos(a) * r, h * 0.5 + 2, Math.sin(a) * r);
          addPart(col, 0.22 + (1 - t) * 0.55);
        }
        const crystal = new THREE.OctahedronGeometry(7.2, 0);
        crystal.scale(1.0, 2.2, 1.0);
        crystal.translate(0, 74, 0);
        addPart(crystal, 0.95);
        break;
      }

      case 'lantern-harbor': {
        // Crescent Moon Gate + tiered floating Moon Pavilion + harbor lanterns
        const moonGate = new THREE.TorusGeometry(24, 2.4, 10, 36, Math.PI * 1.35);
        moonGate.rotateZ(-Math.PI * 0.175);
        moonGate.translate(0, 26, 0);
        addPart(moonGate, 0.72);

        const roof1 = new THREE.ConeGeometry(24, 9, 8);
        roof1.translate(0, 34, -14);
        addPart(roof1, 0.38);
        const roof2 = new THREE.ConeGeometry(16, 8, 8);
        roof2.translate(0, 44, -14);
        addPart(roof2, 0.65);

        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const lantern = new THREE.OctahedronGeometry(3.4, 1);
          lantern.translate(Math.cos(a) * 32, 16 + (i % 2) * 8, Math.sin(a) * 32);
          addPart(lantern, 0.95);
        }
        break;
      }

      case 'mirror-labyrinth': {
        // Concentric staggered monolithic acoustic mirror walls + central prism spire
        for (let ring = 0; ring < 2; ring++) {
          const segs = ring === 0 ? 5 : 7;
          const r = ring === 0 ? 18 : 34;
          const h = ring === 0 ? 34 : 24;
          for (let i = 0; i < segs; i++) {
            const a = (i / segs) * Math.PI * 2 + ring * 0.4;
            const wall = new THREE.BoxGeometry(14, h, 2.0);
            wall.rotateY(-a + Math.PI * 0.5);
            wall.translate(Math.cos(a) * r, h * 0.5 + 2, Math.sin(a) * r);
            addPart(wall, 0.3 + ring * 0.22);
          }
        }
        const obelisk = new THREE.CylinderGeometry(0.8, 5.8, 68, 4);
        obelisk.translate(0, 36, 0);
        addPart(obelisk, 0.92);
        break;
      }

      case 'zither-waterfall': {
        // Sweeping soaring zither arch spanning twin jade pavilions with vertical light-strings
        const arch = new THREE.TorusGeometry(32, 2.2, 10, 36, Math.PI);
        arch.translate(0, 4, 0);
        addPart(arch, 0.58);
        for (let i = -5; i <= 5; i++) {
          const x = i * 4.8;
          const h = Math.max(8, Math.sqrt(Math.max(1, 32 * 32 - x * x)));
          const str = new THREE.CylinderGeometry(0.42, 0.42, h, 6);
          str.translate(x, 4 + h * 0.5, 0);
          addPart(str, 0.92);
        }
        for (const side of [-1, 1]) {
          const tower = new THREE.CylinderGeometry(4.5, 6.2, 26, 8);
          tower.translate(side * 33, 15, 0);
          addPart(tower, 0.28);
          const cap = new THREE.ConeGeometry(8.5, 9, 8);
          cap.translate(side * 33, 32, 0);
          addPart(cap, 0.68);
        }
        break;
      }

      default: {
        // harmonic-fountain: 3-tier resonance rings + soaring crown spire
        for (let i = 0; i < 4; i++) {
          const ring = new THREE.TorusGeometry(30 - i * 6.5, 1.4, 10, 36);
          ring.rotateX(Math.PI * 0.5);
          ring.translate(0, 12 + i * 14, 0);
          addPart(ring, 0.45 + i * 0.16);
        }
        const spire = new THREE.ConeGeometry(6.5, 72, 8);
        spire.translate(0, 38, 0);
        addPart(spire, 0.85);
        const halo = new THREE.TorusGeometry(14, 1.1, 8, 28);
        halo.translate(0, 68, 0);
        addPart(halo, 0.95);
        break;
      }
    }
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge Mid-Ground Sound Sanctuaries geometry');
  }
  return merged;
}

/**
 * Sculpted streamlined Spirit Sky-Whale / Celestial Koi base geometry (~44m long along Z).
 * Head at +Z, flowing bifurcated tail at -Z, sweeping pectoral wing-fins along +-X.
 */
function buildSpiritWhaleGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 1. Fusiform sculpted whale torso
  const torso = new THREE.SphereGeometry(5.6, 18, 12);
  torso.scale(1.0, 0.72, 3.3);
  torso.translate(0, 0, 2.0);
  parts.push(normalizeSimplePart(torso, 0.1));

  // 2. Tapered caudal peduncle (tail stalk)
  const stalk = new THREE.ConeGeometry(4.2, 20.0, 12);
  stalk.rotateX(-Math.PI * 0.5);
  stalk.scale(0.85, 0.72, 1.0);
  stalk.translate(0, 0, -14.0);
  parts.push(normalizeSimplePart(stalk, 0.35));

  // 3. Sweeping pectoral spirit wing-fins (left & right)
  for (const side of [-1, 1]) {
    const fin = new THREE.ConeGeometry(5.8, 18.0, 4);
    fin.scale(0.4, 1.0, 0.18);
    fin.rotateZ(side * -1.32);
    fin.rotateY(side * 0.35);
    fin.translate(side * 10.2, -1.2, 3.2);
    parts.push(normalizeSimplePart(fin, 0.52));
  }

  // 4. Dorsal luminous fin crest
  const dorsal = new THREE.ConeGeometry(2.8, 8.2, 4);
  dorsal.scale(0.25, 1.0, 1.4);
  dorsal.rotateX(-0.45);
  dorsal.translate(0, 4.4, -3.0);
  parts.push(normalizeSimplePart(dorsal, 0.78));

  // 5. Bifurcated spirit tail flukes
  for (const side of [-1, 1]) {
    const fluke = new THREE.ConeGeometry(4.8, 14.5, 4);
    fluke.scale(0.22, 1.0, 0.52);
    fluke.rotateZ(side * -1.18);
    fluke.rotateY(side * 0.42);
    fluke.translate(side * 6.2, 0.4, -23.5);
    parts.push(normalizeSimplePart(fluke, 0.96));
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge Spirit Sky-Whale geometry');
  }
  return merged;
}

/**
 * 14m crescent glowing spirit lantern boat geometry (hull + curved sail + bow lantern).
 */
function buildLanternBoatGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Crescent hull
  const hull = new THREE.ConeGeometry(2.1, 14.0, 8);
  hull.rotateX(Math.PI * 0.5);
  hull.scale(1.0, 0.52, 1.0);
  hull.translate(0, 0.4, 0);
  parts.push(normalizeSimplePart(hull, 0.1));

  // Tapered stern & upturned prow
  const prow = new THREE.ConeGeometry(1.1, 4.4, 6);
  prow.rotateX(0.45);
  prow.translate(0, 1.8, 6.2);
  parts.push(normalizeSimplePart(prow, 0.18));

  // Mast
  const mast = new THREE.CylinderGeometry(0.18, 0.24, 10.5, 6);
  mast.translate(0, 5.4, 0.6);
  parts.push(normalizeSimplePart(mast, 0.25));

  // Luminous arched spirit sail
  const sail = new THREE.CylinderGeometry(3.4, 4.2, 7.6, 8, 1, true, -0.75, 1.5);
  sail.rotateY(Math.PI * 0.5);
  sail.translate(0, 5.8, -0.2);
  parts.push(normalizeSimplePart(sail, 0.52));

  // Hanging bow & stern spirit lanterns
  const bowLantern = new THREE.OctahedronGeometry(0.95, 1);
  bowLantern.translate(0, 3.6, 7.2);
  parts.push(normalizeSimplePart(bowLantern, 0.96));

  const sternLantern = new THREE.OctahedronGeometry(0.75, 1);
  sternLantern.translate(0, 2.4, -5.8);
  parts.push(normalizeSimplePart(sternLantern, 0.96));

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge Lantern Boat geometry');
  }
  return merged;
}

/**
 * 360-degree Continuous Audio-Waveform Mountain Range framing the entire 6.4km horizon (r = 2950m..3800m).
 */
function buildWaveformMountainRangeGeometry(): THREE.BufferGeometry {
  const segs = 240;
  // 6 profile rings from inner lake-shore foothills -> main waveform crest -> secondary ridge -> outer base
  const ringSpecs = [
    { r: 2950, hScale: 0.0, yOffset: -12 },
    { r: 3120, hScale: 0.36, yOffset: 10 },
    { r: 3300, hScale: 1.0, yOffset: 24 },
    { r: 3460, hScale: 0.78, yOffset: 18 },
    { r: 3620, hScale: 0.32, yOffset: 6 },
    { r: 3800, hScale: 0.0, yOffset: -20 },
  ];
  const ringCount = ringSpecs.length;
  const vertCount = (segs + 1) * ringCount;

  const positions = new Float32Array(vertCount * 3);
  const ridgeHeights = new Float32Array(vertCount);
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const angle = u * Math.PI * 2;

    // Multi-harmonic musical audio-waveform elevation profile (240m..660m)
    const harmonic =
      340 +
      118 * Math.sin(angle * 4.0 + 0.4) +
      94 * Math.abs(Math.sin(angle * 9.0 - 0.3)) +
      72 * Math.cos(angle * 17.0 + 1.1) +
      48 * Math.sin(angle * 29.0 + 0.7) +
      32 * Math.cos(angle * 47.0);
    const peakHeight = Math.max(240, Math.min(660, harmonic));
    const radialJitter = Math.sin(angle * 13.0) * 58 + Math.cos(angle * 23.0) * 38;

    for (let rIdx = 0; rIdx < ringCount; rIdx++) {
      const spec = ringSpecs[rIdx];
      const idx = i * ringCount + rIdx;
      const r = spec.r + radialJitter * (rIdx === 0 || rIdx === ringCount - 1 ? 0.35 : 1.0);
      const secondaryWave =
        rIdx === 3 ? 0.85 + 0.25 * Math.sin(angle * 19.0 + 2.1) : 1.0;
      const y = spec.yOffset + peakHeight * spec.hScale * secondaryWave;

      positions[idx * 3] = Math.cos(angle) * r;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = Math.sin(angle) * r;
      ridgeHeights[idx] = Math.min(1, Math.max(0, y / 620));
    }
  }

  for (let i = 0; i < segs; i++) {
    for (let rIdx = 0; rIdx < ringCount - 1; rIdx++) {
      const a = i * ringCount + rIdx;
      const b = (i + 1) * ringCount + rIdx;
      const c = (i + 1) * ringCount + (rIdx + 1);
      const d = i * ringCount + (rIdx + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('aRidgeHeight', new THREE.BufferAttribute(ridgeHeights, 1));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Floating Sky-Island geometry: inverted faceted crystal peak + terraced upper sanctuary + crown spire.
 */
function buildFloatingIslandGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Inverted faceted rock cliff underside
  const underside = new THREE.ConeGeometry(42, 66, 7);
  underside.rotateX(Math.PI);
  underside.translate(0, -28, 0);
  parts.push(normalizeSimplePart(underside, 0.12));

  // Upper terraced sanctuary plateau
  const plateau = new THREE.CylinderGeometry(44, 38, 9, 10);
  plateau.translate(0, 6, 0);
  parts.push(normalizeSimplePart(plateau, 0.3));

  // Miniature crystal sanctuary crown & hovering ring
  const spire = new THREE.ConeGeometry(8.5, 42, 6);
  spire.translate(0, 30, 0);
  parts.push(normalizeSimplePart(spire, 0.85));

  const ring = new THREE.TorusGeometry(28, 1.8, 8, 28);
  ring.rotateX(Math.PI * 0.5);
  ring.translate(0, 14, 0);
  parts.push(normalizeSimplePart(ring, 0.92));

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge Floating Sky-Island geometry');
  }
  return merged;
}

// ============================================================================
// MAIN SYSTEM CLASS
// ============================================================================

/**
 * WorldSanctuaryLandscapeSystem:
 * Fills every open space and frames the 3.6km Celestial Piano horizon with:
 * - 8 Mid-Ground Cross-Genre Sound Sanctuaries on the Inner Ring Boulevard (r = 685m)
 * - 12 Colossal Spirit Sky-Whales / Celestial Koi swimming through the 8 mirror-lake channels
 * - 48 Glowing Spirit Lantern Boats drifting peacefully across the water channels
 * - 360-degree Continuous Audio-Waveform Mountain Range (r = 1650m..2170m, heights 155m..445m)
 * - 16 Floating Sky-Islands pouring translucent Liquid-Light Waterfalls into glowing splash rings
 */
export class WorldSanctuaryLandscapeSystem {
  readonly group = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.ShaderMaterial[] = [];

  private readonly sanctuaryMaterial: THREE.ShaderMaterial;
  private readonly whaleMaterial: THREE.ShaderMaterial;
  private readonly boatMaterial: THREE.ShaderMaterial;
  private readonly mountainMaterial: THREE.ShaderMaterial;
  private readonly islandMaterial: THREE.ShaderMaterial;
  private readonly waterfallMaterial: THREE.ShaderMaterial;
  private readonly splashMaterial: THREE.ShaderMaterial;

  constructor(moodColors: LiveMoodColors, fogDensity: number) {
    this.group.name = 'WorldSanctuaryLandscapeSystem';

    // 1. 8 Mid-Ground Sound Sanctuaries (1 draw call)
    const sanctuaryGeom = buildMidgroundSanctuariesGeometry();
    this.geometries.push(sanctuaryGeom);
    this.sanctuaryMaterial = new THREE.ShaderMaterial({
      vertexShader: SANCTUARY_VERTEX_SHADER,
      fragmentShader: SANCTUARY_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uFeastIntensity: { value: 1.0 },
        uFogColor: { value: moodColors.fog.clone() },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: true,
      blending: THREE.NormalBlending,
    });
    this.materials.push(this.sanctuaryMaterial);
    const sanctuariesMesh = new THREE.Mesh(sanctuaryGeom, this.sanctuaryMaterial);
    sanctuariesMesh.name = 'MidgroundSoundSanctuaries';
    sanctuariesMesh.frustumCulled = false;
    this.group.add(sanctuariesMesh);

    // 2. 12 Colossal Spirit Sky-Whales / Celestial Koi (1 instanced draw call, 100% GPU-animated)
    const whaleBase = buildSpiritWhaleGeometry();
    const whaleGeom = new THREE.InstancedBufferGeometry();
    whaleGeom.setAttribute('position', whaleBase.getAttribute('position'));
    whaleGeom.setAttribute('normal', whaleBase.getAttribute('normal'));
    whaleGeom.setAttribute('aPartTag', whaleBase.getAttribute('aPartTag'));
    whaleGeom.instanceCount = SKY_WHALE_COUNT;

    const whaleOrbits = new Float32Array(SKY_WHALE_COUNT * 4);
    const whaleColors = new Float32Array(SKY_WHALE_COUNT * 3);
    const whalePhases = new Float32Array(SKY_WHALE_COUNT);
    const whalePalette = [
      '#38BDF8',
      '#2DD4BF',
      '#818CF8',
      '#F59E0B',
      '#F472B6',
      '#67E8F9',
    ];
    const tmpCol = new THREE.Color();
    for (let i = 0; i < SKY_WHALE_COUNT; i++) {
      const r = 680 + (i % 4) * 260 + Math.floor(i / 4) * 70;
      const speed = (i % 2 === 0 ? 1 : -1) * (0.032 + (i % 3) * 0.008);
      const baseAngle = (i / SKY_WHALE_COUNT) * Math.PI * 2 + 0.18;
      const scale = 1.0 + (i % 4) * 0.22; // 44m .. 73m long
      whaleOrbits[i * 4] = r;
      whaleOrbits[i * 4 + 1] = speed;
      whaleOrbits[i * 4 + 2] = baseAngle;
      whaleOrbits[i * 4 + 3] = scale;
      whalePhases[i] = i * 1.37;
      tmpCol.set(whalePalette[i % whalePalette.length]);
      whaleColors[i * 3] = tmpCol.r;
      whaleColors[i * 3 + 1] = tmpCol.g;
      whaleColors[i * 3 + 2] = tmpCol.b;
    }
    whaleGeom.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(whaleOrbits, 4));
    whaleGeom.setAttribute('aColor', new THREE.InstancedBufferAttribute(whaleColors, 3));
    whaleGeom.setAttribute('aPhase', new THREE.InstancedBufferAttribute(whalePhases, 1));
    whaleBase.dispose();
    this.geometries.push(whaleGeom);

    this.whaleMaterial = new THREE.ShaderMaterial({
      vertexShader: WHALE_VERTEX_SHADER,
      fragmentShader: WHALE_FRAGMENT_SHADER,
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
    this.materials.push(this.whaleMaterial);
    const whalesMesh = new THREE.Mesh(whaleGeom, this.whaleMaterial);
    whalesMesh.name = 'SpiritSkyWhales';
    whalesMesh.frustumCulled = false;
    this.group.add(whalesMesh);

    // 3. 48 Glowing Spirit Lantern Boats (1 instanced draw call, 100% GPU-animated)
    const boatBase = buildLanternBoatGeometry();
    const boatGeom = new THREE.InstancedBufferGeometry();
    boatGeom.setAttribute('position', boatBase.getAttribute('position'));
    boatGeom.setAttribute('normal', boatBase.getAttribute('normal'));
    boatGeom.setAttribute('aPartTag', boatBase.getAttribute('aPartTag'));
    boatGeom.instanceCount = LANTERN_BOAT_COUNT;

    const boatOrbits = new Float32Array(LANTERN_BOAT_COUNT * 4);
    const boatColors = new Float32Array(LANTERN_BOAT_COUNT * 3);
    const boatPalette = ['#FDE68A', '#7DD3FC', '#F9A8D4', '#6EE7B7', '#FDBA74', '#C4B5FD'];
    for (let i = 0; i < LANTERN_BOAT_COUNT; i++) {
      const channelRing = 620 + (i % 6) * 210;
      const speed = (i % 2 === 0 ? 1 : -1) * (0.014 + (i % 5) * 0.0035);
      const baseAngle = (i / LANTERN_BOAT_COUNT) * Math.PI * 2 + (i % 3) * 0.14;
      const phase = i * 0.91;
      boatOrbits[i * 4] = channelRing;
      boatOrbits[i * 4 + 1] = speed;
      boatOrbits[i * 4 + 2] = baseAngle;
      boatOrbits[i * 4 + 3] = phase;
      tmpCol.set(boatPalette[i % boatPalette.length]);
      boatColors[i * 3] = tmpCol.r;
      boatColors[i * 3 + 1] = tmpCol.g;
      boatColors[i * 3 + 2] = tmpCol.b;
    }
    boatGeom.setAttribute('aBoatOrbit', new THREE.InstancedBufferAttribute(boatOrbits, 4));
    boatGeom.setAttribute('aBoatColor', new THREE.InstancedBufferAttribute(boatColors, 3));
    boatBase.dispose();
    this.geometries.push(boatGeom);

    this.boatMaterial = new THREE.ShaderMaterial({
      vertexShader: BOAT_VERTEX_SHADER,
      fragmentShader: BOAT_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uFogColor: { value: moodColors.fog.clone() },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: true,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    });
    this.materials.push(this.boatMaterial);
    const boatsMesh = new THREE.Mesh(boatGeom, this.boatMaterial);
    boatsMesh.name = 'SpiritLanternBoats';
    boatsMesh.frustumCulled = false;
    this.group.add(boatsMesh);

    // 4. 360-degree Continuous Audio-Waveform Mountain Range (1 draw call)
    const mountainGeom = buildWaveformMountainRangeGeometry();
    this.geometries.push(mountainGeom);
    this.mountainMaterial = new THREE.ShaderMaterial({
      vertexShader: MOUNTAIN_VERTEX_SHADER,
      fragmentShader: MOUNTAIN_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uClimax: { value: 0 },
        uPrimaryColor: { value: moodColors.leftPrimary.clone() },
        uSecondaryColor: { value: moodColors.rightPrimary.clone() },
        uSkyHorizon: { value: moodColors.skyHorizon.clone() },
        uFogColor: { value: moodColors.fog.clone() },
        uFogDensity: { value: fogDensity },
      },
      transparent: false,
      depthWrite: true,
      side: THREE.FrontSide,
    });
    this.materials.push(this.mountainMaterial);
    const mountainMesh = new THREE.Mesh(mountainGeom, this.mountainMaterial);
    mountainMesh.name = 'AudioWaveformMountainRange';
    mountainMesh.frustumCulled = false;
    this.group.add(mountainMesh);

    // 5. 16 Floating Waterfall Sky-Islands + Liquid-Light Waterfalls + Splash Rings (3 instanced draw calls)
    const islandPoses = new Float32Array(FLOATING_ISLAND_COUNT * 4);
    const fallPoses = new Float32Array(FLOATING_ISLAND_COUNT * 4);
    const splashPoses = new Float32Array(FLOATING_ISLAND_COUNT * 4);
    const islandColors = new Float32Array(FLOATING_ISLAND_COUNT * 3);
    const islandPalette = ['#38BDF8', '#2DD4BF', '#818CF8', '#F472B6', '#F59E0B', '#67E8F9'];

    for (let i = 0; i < FLOATING_ISLAND_COUNT; i++) {
      const angle = (i / FLOATING_ISLAND_COUNT) * Math.PI * 2 + 0.11;
      const dist = 2540 + (i % 3) * 160;
      const px = Math.cos(angle) * dist;
      const pz = Math.sin(angle) * dist;
      const py = 220 + (i % 4) * 52;
      const phase = i * 0.83;

      islandPoses[i * 4] = px;
      islandPoses[i * 4 + 1] = py;
      islandPoses[i * 4 + 2] = pz;
      islandPoses[i * 4 + 3] = phase;

      // Waterfall starts near island crystal tip and pours straight down to mirror lake
      fallPoses[i * 4] = px;
      fallPoses[i * 4 + 1] = py - 24;
      fallPoses[i * 4 + 2] = pz;
      fallPoses[i * 4 + 3] = phase;

      splashPoses[i * 4] = px;
      splashPoses[i * 4 + 1] = 0.68;
      splashPoses[i * 4 + 2] = pz;
      splashPoses[i * 4 + 3] = phase;

      tmpCol.set(islandPalette[i % islandPalette.length]);
      islandColors[i * 3] = tmpCol.r;
      islandColors[i * 3 + 1] = tmpCol.g;
      islandColors[i * 3 + 2] = tmpCol.b;
    }

    // 5a. Floating Sky-Island bodies
    const islandBase = buildFloatingIslandGeometry();
    const islandGeom = new THREE.InstancedBufferGeometry();
    islandGeom.setAttribute('position', islandBase.getAttribute('position'));
    islandGeom.setAttribute('normal', islandBase.getAttribute('normal'));
    islandGeom.setAttribute('aPartTag', islandBase.getAttribute('aPartTag'));
    islandGeom.instanceCount = FLOATING_ISLAND_COUNT;
    islandGeom.setAttribute('aIslandPose', new THREE.InstancedBufferAttribute(islandPoses, 4));
    islandGeom.setAttribute('aIslandColor', new THREE.InstancedBufferAttribute(islandColors, 3));
    islandBase.dispose();
    this.geometries.push(islandGeom);

    this.islandMaterial = new THREE.ShaderMaterial({
      vertexShader: ISLAND_VERTEX_SHADER,
      fragmentShader: ISLAND_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uFogColor: { value: moodColors.fog.clone() },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: true,
      blending: THREE.NormalBlending,
    });
    this.materials.push(this.islandMaterial);
    const islandsMesh = new THREE.Mesh(islandGeom, this.islandMaterial);
    islandsMesh.name = 'FloatingWaterfallSkyIslands';
    islandsMesh.frustumCulled = false;
    this.group.add(islandsMesh);

    // 5b. Liquid-Light Waterfall Curtains
    const fallBase = new THREE.CylinderGeometry(8.5, 13.0, 1.0, 14, 1, true);
    const fallGeom = new THREE.InstancedBufferGeometry();
    fallGeom.setAttribute('position', fallBase.getAttribute('position'));
    fallGeom.setAttribute('uv', fallBase.getAttribute('uv'));
    if (fallBase.index) fallGeom.setIndex(fallBase.index);
    fallGeom.instanceCount = FLOATING_ISLAND_COUNT;
    fallGeom.setAttribute('aFallPose', new THREE.InstancedBufferAttribute(fallPoses, 4));
    fallGeom.setAttribute('aFallColor', new THREE.InstancedBufferAttribute(islandColors.slice(), 3));
    fallBase.dispose();
    this.geometries.push(fallGeom);

    this.waterfallMaterial = new THREE.ShaderMaterial({
      vertexShader: WATERFALL_VERTEX_SHADER,
      fragmentShader: WATERFALL_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uFogColor: { value: moodColors.fog.clone() },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    });
    this.materials.push(this.waterfallMaterial);
    const waterfallMesh = new THREE.Mesh(fallGeom, this.waterfallMaterial);
    waterfallMesh.name = 'SkyIslandWaterfalls';
    waterfallMesh.frustumCulled = false;
    this.group.add(waterfallMesh);

    // 5c. Glowing Lake Splash Mist Rings
    const splashBase = new THREE.PlaneGeometry(96, 96, 1, 1);
    splashBase.rotateX(-Math.PI * 0.5);
    const splashGeom = new THREE.InstancedBufferGeometry();
    splashGeom.setAttribute('position', splashBase.getAttribute('position'));
    if (splashBase.index) splashGeom.setIndex(splashBase.index);
    splashGeom.instanceCount = FLOATING_ISLAND_COUNT;
    splashGeom.setAttribute('aSplashPose', new THREE.InstancedBufferAttribute(splashPoses, 4));
    splashGeom.setAttribute(
      'aSplashColor',
      new THREE.InstancedBufferAttribute(islandColors.slice(), 3),
    );
    splashBase.dispose();
    this.geometries.push(splashGeom);

    this.splashMaterial = new THREE.ShaderMaterial({
      vertexShader: SPLASH_RING_VERTEX_SHADER,
      fragmentShader: SPLASH_RING_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uFogColor: { value: moodColors.fog.clone() },
        uFogDensity: { value: fogDensity },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    });
    this.materials.push(this.splashMaterial);
    const splashMesh = new THREE.Mesh(splashGeom, this.splashMaterial);
    splashMesh.name = 'WaterfallSplashRings';
    splashMesh.frustumCulled = false;
    this.group.add(splashMesh);
  }

  getSummaryCounts(): LandscapeSummaryCounts {
    return {
      sanctuaries: MIDGROUND_SANCTUARY_COUNT,
      whales: SKY_WHALE_COUNT,
      boats: LANTERN_BOAT_COUNT,
      islands: FLOATING_ISLAND_COUNT,
    };
  }

  update(
    elapsed: number,
    moodColors: LiveMoodColors,
    energy: MusicEnergySnapshot,
    fogDensity: number,
    feastIntensity: number,
  ): void {
    const overall = Math.min(
      1,
      energy.bass * 0.35 + energy.mid * 0.35 + energy.treble * 0.3 + energy.climax * 0.25,
    );

    this.sanctuaryMaterial.uniforms.uTime.value = elapsed;
    this.sanctuaryMaterial.uniforms.uEnergy.value = overall;
    this.sanctuaryMaterial.uniforms.uFeastIntensity.value = feastIntensity;
    this.sanctuaryMaterial.uniforms.uFogColor.value.copy(moodColors.fog);
    this.sanctuaryMaterial.uniforms.uFogDensity.value = fogDensity;

    this.whaleMaterial.uniforms.uTime.value = elapsed;
    this.whaleMaterial.uniforms.uEnergy.value = overall;
    this.whaleMaterial.uniforms.uFogColor.value.copy(moodColors.fog);
    this.whaleMaterial.uniforms.uFogDensity.value = fogDensity;

    this.boatMaterial.uniforms.uTime.value = elapsed;
    this.boatMaterial.uniforms.uEnergy.value = overall;
    this.boatMaterial.uniforms.uFogColor.value.copy(moodColors.fog);
    this.boatMaterial.uniforms.uFogDensity.value = fogDensity;

    this.mountainMaterial.uniforms.uTime.value = elapsed;
    this.mountainMaterial.uniforms.uBass.value = energy.bass;
    this.mountainMaterial.uniforms.uClimax.value = energy.climax;
    this.mountainMaterial.uniforms.uPrimaryColor.value.copy(moodColors.leftPrimary);
    this.mountainMaterial.uniforms.uSecondaryColor.value.copy(moodColors.rightPrimary);
    this.mountainMaterial.uniforms.uSkyHorizon.value.copy(moodColors.skyHorizon);
    this.mountainMaterial.uniforms.uFogColor.value.copy(moodColors.fog);
    this.mountainMaterial.uniforms.uFogDensity.value = fogDensity;

    this.islandMaterial.uniforms.uTime.value = elapsed;
    this.islandMaterial.uniforms.uEnergy.value = overall;
    this.islandMaterial.uniforms.uFogColor.value.copy(moodColors.fog);
    this.islandMaterial.uniforms.uFogDensity.value = fogDensity;

    this.waterfallMaterial.uniforms.uTime.value = elapsed;
    this.waterfallMaterial.uniforms.uEnergy.value = overall;
    this.waterfallMaterial.uniforms.uFogColor.value.copy(moodColors.fog);
    this.waterfallMaterial.uniforms.uFogDensity.value = fogDensity;

    this.splashMaterial.uniforms.uTime.value = elapsed;
    this.splashMaterial.uniforms.uEnergy.value = overall;
    this.splashMaterial.uniforms.uFogColor.value.copy(moodColors.fog);
    this.splashMaterial.uniforms.uFogDensity.value = fogDensity;
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.group.clear();
  }
}
