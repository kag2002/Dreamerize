import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LiveMoodColors } from './PianoMoods';
import type { MusicEnergySnapshot } from './PianoMusicEngine';
import {
  getInstrumentWorldPosition,
  SYMPHONY_INSTRUMENTS,
  type SymphonyInstrumentSpec,
} from './symphonyInstrumentsCatalog';

/**
 * Custom Spirit-Infused Instrument GLSL Shader ("Linh KhÃ­ HÃ³a"):
 * - Translucent astral spirit-jade / crystal Fresnel shell
 * - Flowing luminous "linh mach" (spirit meridian energy veins) surging upward with audio energy
 * - Dual-layer material separation via vertex attribute `aPartTag` (0 = spirit body, 1 = celestial trim/strings/bells)
 * - Strictly 7-bit ASCII & ascending smoothstep(low, high, x) for Metal/ANGLE WebGL compliance
 */
const SPIRIT_INSTRUMENT_VERTEX_SHADER = /* glsl */ `
  attribute float aPartTag;

  uniform float uTime;
  uniform float uEnergy;
  uniform float uPhase;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying float vPartTag;

  void main() {
    vPartTag = aPartTag;
    vLocalPos = position;

    // Gentle audio-reactive harmonic breathing & out-of-phase levitation bobbing
    vec3 displaced = position;
    float breath = 1.0 + uEnergy * 0.042 * sin(uTime * 4.0 + uPhase + position.y * 2.4);
    displaced.xz *= breath;
    displaced.y += sin(uTime * 1.15 + uPhase) * 0.036;

    vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SPIRIT_INSTRUMENT_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uEnergy;
  uniform float uClimax;
  uniform float uPhase;
  uniform float uFeastIntensity;
  uniform vec3 uSpiritColor;
  uniform vec3 uTrimColor;
  uniform vec3 uMoodLeft;
  uniform vec3 uMoodRight;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying float vPartTag;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float NdotV = clamp(abs(dot(N, V)), 0.0, 1.0);
    float fresnel = pow(1.0 - NdotV, 2.5);

    // Flowing Spirit Meridian Energy Veins ("Linh Mach") ascending the monument
    float veinWave1 = sin(vLocalPos.y * 18.0 - uTime * (2.6 + uEnergy * 2.4) + vLocalPos.x * 9.0 + uPhase);
    float veinWave2 = cos(vLocalPos.y * 11.0 - uTime * 1.9 - vLocalPos.z * 10.0);
    float meridian = pow(clamp(0.5 + 0.5 * veinWave1 * veinWave2, 0.0, 1.0), 6.0);

    // Rising spirit aura bands pulsing from base to crown
    float pulseBand = exp(-pow(fract(vLocalPos.y * 0.85 - uTime * 0.28 + uPhase * 0.15) - 0.5, 2.0) * 32.0);

    // Translucent Ethereal Jade body vs high-metalness Antique Gold trim (#ffd166)
    vec3 jadeTint = mix(vec3(0.11, 0.91, 0.71), mix(uSpiritColor, uMoodLeft, 0.35), 0.52);
    vec3 deepJadeCore = jadeTint * 0.24 + vec3(0.015, 0.045, 0.085);
    vec3 antiqueGold = mix(vec3(1.0, 0.82, 0.40), uTrimColor, 0.28);

    // Sharp metallic specular + studio rim sculpting
    vec3 keyDir = normalize(vec3(0.55, 0.75, 0.38));
    vec3 rimDir = normalize(vec3(-0.62, 0.48, -0.62));
    float diff = clamp(dot(N, keyDir) * 0.5 + 0.5, 0.0, 1.0);
    float specGold = pow(clamp(dot(reflect(-keyDir, N), V), 0.0, 1.0), 42.0);
    float specRim = pow(clamp(dot(reflect(-rimDir, N), V), 0.0, 1.0), 24.0);

    float energyBoost = 0.55 + uEnergy * 0.55 + uClimax * 0.30 * uFeastIntensity;
    vec3 bodyCol = deepJadeCore * (0.45 + 0.72 * diff)
      + jadeTint * (0.78 * fresnel * energyBoost + 0.28 * specRim);
    vec3 goldCol = antiqueGold * (0.34 + 0.58 * diff + 0.95 * specGold + 0.42 * fresnel + 0.25 * uEnergy);

    vec3 col = mix(bodyCol, goldCol, vPartTag);
    col += antiqueGold * meridian * (0.42 + uEnergy * 0.56) * (0.45 + 0.55 * uFeastIntensity);
    col += mix(jadeTint, antiqueGold, 0.45) * pulseBand * (0.24 + uEnergy * 0.40);

    // Smooth atmospheric horizon fog integration
    float camDist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-(uFogDensity * camDist) * (uFogDensity * camDist));
    col = mix(col, uFogColor, clamp(fogF * 0.76, 0.0, 0.88));

    // Translucent carved jade body & solid metallic gold trim
    float bodyAlpha = 0.76 + 0.20 * fresnel + 0.08 * meridian;
    float trimAlpha = 0.96;
    float alpha = clamp(mix(bodyAlpha, trimAlpha, vPartTag), 0.70, 0.98);

    gl_FragColor = vec4(col, alpha);
  }
`;

const QI_RING_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aRingColor;
  attribute float aRingEnergy;

  varying vec2 vUv;
  varying vec3 vRingColor;
  varying float vRingEnergy;

  void main() {
    vUv = uv;
    vRingColor = aRingColor;
    vRingEnergy = aRingEnergy;
    vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const QI_RING_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uFeastIntensity;

  varying vec2 vUv;
  varying vec3 vRingColor;
  varying float vRingEnergy;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0 || r < 0.25) discard;

    float ang = atan(p.y, p.x);
    float outerRing = exp(-pow((r - 0.90) * 18.0, 2.0));
    float midRing = exp(-pow((r - 0.66) * 20.0, 2.0));
    float runeSpokes = pow(clamp(cos(ang * 12.0 + uTime * 0.7) * 0.5 + 0.5, 0.0, 1.0), 6.0)
      * smoothstep(0.55, 0.70, r) * (1.0 - smoothstep(0.84, 0.94, r));

    float pattern = outerRing + midRing * 0.75 + runeSpokes * 0.85;
    vec3 col = mix(vRingColor, vec3(0.98, 0.99, 1.0), outerRing * 0.45);
    float alpha = clamp(pattern * (0.36 + 0.64 * vRingEnergy) * (0.45 + 0.55 * uFeastIntensity), 0.0, 0.92);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col * (1.0 + vRingEnergy * 0.9), alpha);
  }
`;

interface PartSpec {
  geo: THREE.BufferGeometry;
  tag: number; // 0 = spirit body, 1 = celestial strings / bells / trim
}

/**
 * Normalizes a list of procedural sub-part geometries into 1 single merged BufferGeometry
 * with `aPartTag` attribute, bottom-centered at y = 0, and exact canonical height = 1.0.
 */
function finalizeInstrumentGeometry(parts: PartSpec[]): THREE.BufferGeometry {
  const normalized: THREE.BufferGeometry[] = [];
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    // Strip extra attributes like uv so mergeGeometries never fails across mixed primitives
    for (const attrName of Object.keys(g.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal') {
        g.deleteAttribute(attrName);
      }
    }
    const vertCount = g.getAttribute('position').count;
    const tagArr = new Float32Array(vertCount);
    tagArr.fill(p.tag);
    g.setAttribute('aPartTag', new THREE.BufferAttribute(tagArr, 1));
    normalized.push(g);
    p.geo.dispose();
  }

  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  if (!merged) {
    const fallback = new THREE.OctahedronGeometry(0.5, 1).toNonIndexed();
    fallback.computeVertexNormals();
    const arr = new Float32Array(fallback.getAttribute('position').count);
    fallback.setAttribute('aPartTag', new THREE.BufferAttribute(arr, 1));
    return fallback;
  }

  merged.computeBoundingBox();
  const bb = merged.boundingBox!;
  const sizeY = Math.max(0.001, bb.max.y - bb.min.y);
  const cx = (bb.min.x + bb.max.x) * 0.5;
  const cz = (bb.min.z + bb.max.z) * 0.5;
  merged.translate(-cx, -bb.min.y, -cz);
  const invScale = 1.0 / sizeY;
  merged.scale(invScale, invScale, invScale);
  merged.computeBoundingSphere();
  return merged;
}

function addPart(
  parts: PartSpec[],
  geo: THREE.BufferGeometry,
  tag: number,
  pos?: [number, number, number],
  rot?: [number, number, number],
  scale?: [number, number, number],
): void {
  if (scale) geo.scale(scale[0], scale[1], scale[2]);
  if (rot) {
    if (rot[0]) geo.rotateX(rot[0]);
    if (rot[1]) geo.rotateY(rot[1]);
    if (rot[2]) geo.rotateZ(rot[2]);
  }
  if (pos) geo.translate(pos[0], pos[1], pos[2]);
  parts.push({ geo, tag });
}

/** Creates an authentic hourglass acoustic body shape (violin / viola / cello / bass / guitar). */
function createHourglassBody(
  lowerW: number,
  waistW: number,
  upperW: number,
  height: number,
  depth: number,
): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(lowerW, 0, lowerW * 1.05, height * 0.34, waistW, height * 0.48);
  s.bezierCurveTo(upperW * 1.02, height * 0.64, upperW, height, 0, height);
  s.bezierCurveTo(-upperW, height, -upperW * 1.02, height * 0.64, -waistW, height * 0.48);
  s.bezierCurveTo(-lowerW * 1.05, height * 0.34, -lowerW, 0, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.22,
    bevelSize: depth * 0.18,
    bevelSegments: 2,
    curveSegments: 10,
  });
  g.translate(0, 0, -depth * 0.5);
  return g;
}

/** Creates a pear/teardrop lute/mandolin/pipa body via LatheGeometry flattened slightly along Z. */
function createPearBody(radiusX: number, height: number, flattenZ: number): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const r = Math.sin(Math.pow(t, 0.72) * Math.PI) * radiusX;
    pts.push(new THREE.Vector2(Math.max(0.002, r), t * height));
  }
  const g = new THREE.LatheGeometry(pts, 14);
  g.scale(1, 1, flattenZ);
  return g;
}

/** Creates a flared brass or woodwind horn bell via LatheGeometry. */
function createFlaredBell(baseR: number, mouthR: number, length: number): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const r = baseR + (mouthR - baseR) * Math.pow(t, 2.6);
    pts.push(new THREE.Vector2(r, t * length));
  }
  return new THREE.LatheGeometry(pts, 16);
}

/**
 * Builds a unique, unmistakable 4-to-12-part procedural 3D silhouette for each of the 40 instruments!
 */
function buildInstrumentGeometry(id: string): THREE.BufferGeometry {
  const parts: PartSpec[] = [];

  switch (id) {
    // ======================== A. STRINGS (10) ========================
    case 'violin': {
      addPart(parts, createHourglassBody(0.28, 0.13, 0.22, 0.52, 0.08), 0, [0, 0.04, 0]);
      addPart(parts, new THREE.BoxGeometry(0.055, 0.36, 0.045), 0, [0, 0.72, 0.02]); // neck
      addPart(parts, new THREE.TorusGeometry(0.042, 0.015, 8, 16), 1, [0, 0.94, 0.02]); // scroll
      addPart(parts, new THREE.BoxGeometry(0.11, 0.02, 0.03), 1, [0, 0.24, 0.075]); // bridge
      addPart(parts, new THREE.CylinderGeometry(0.006, 0.006, 0.74, 6), 1, [-0.024, 0.52, 0.07]);
      addPart(parts, new THREE.CylinderGeometry(0.006, 0.006, 0.74, 6), 1, [0.024, 0.52, 0.07]);
      // Hovering spirit bow slashing diagonally across strings
      addPart(parts, new THREE.CylinderGeometry(0.008, 0.008, 0.92, 6), 1, [0.08, 0.34, 0.11], [0, 0, 1.24]);
      break;
    }
    case 'viola': {
      addPart(parts, createHourglassBody(0.32, 0.16, 0.25, 0.56, 0.105), 0, [0, 0.04, 0]);
      addPart(parts, new THREE.BoxGeometry(0.068, 0.35, 0.052), 0, [0, 0.74, 0.02]);
      addPart(parts, new THREE.TorusGeometry(0.05, 0.018, 8, 16), 1, [0, 0.96, 0.02]);
      addPart(parts, new THREE.CylinderGeometry(0.01, 0.01, 0.16, 6), 1, [0, 0.88, 0.02], [0, 0, Math.PI * 0.5]); // tuning pegs
      addPart(parts, new THREE.CylinderGeometry(0.007, 0.007, 0.76, 6), 1, [-0.026, 0.54, 0.085]);
      addPart(parts, new THREE.CylinderGeometry(0.007, 0.007, 0.76, 6), 1, [0.026, 0.54, 0.085]);
      addPart(parts, new THREE.TorusGeometry(0.38, 0.01, 6, 24, Math.PI * 0.65), 1, [0, 0.32, 0.11], [0, 0, -0.35]); // arched spirit bow
      break;
    }
    case 'cello': {
      addPart(parts, new THREE.CylinderGeometry(0.014, 0.008, 0.22, 8), 1, [0, 0.11, 0]); // crystal endpin anchored in lake
      addPart(parts, createHourglassBody(0.33, 0.15, 0.25, 0.56, 0.14), 0, [0, 0.22, 0]);
      addPart(parts, new THREE.BoxGeometry(0.065, 0.30, 0.055), 0, [0, 0.90, 0.03]);
      addPart(parts, new THREE.TorusGeometry(0.048, 0.018, 8, 16), 1, [0, 1.09, 0.03]);
      addPart(parts, new THREE.BoxGeometry(0.14, 0.03, 0.04), 1, [0, 0.44, 0.11]); // bridge
      for (const sx of [-0.03, -0.01, 0.01, 0.03]) {
        addPart(parts, new THREE.CylinderGeometry(0.005, 0.005, 0.72, 5), 1, [sx, 0.70, 0.105]);
      }
      addPart(parts, new THREE.CylinderGeometry(0.01, 0.01, 0.85, 6), 1, [0.06, 0.48, 0.15], [0, 0, 1.38]);
      break;
    }
    case 'double-bass': {
      addPart(parts, new THREE.CylinderGeometry(0.018, 0.01, 0.18, 8), 1, [0, 0.09, 0]);
      addPart(parts, createHourglassBody(0.38, 0.20, 0.24, 0.62, 0.18), 0, [0, 0.18, 0]); // sloping shoulders
      addPart(parts, new THREE.BoxGeometry(0.075, 0.34, 0.065), 0, [0, 0.94, 0.04]);
      addPart(parts, new THREE.TorusGeometry(0.06, 0.022, 8, 16), 1, [0, 1.15, 0.04]);
      addPart(parts, new THREE.BoxGeometry(0.18, 0.035, 0.05), 1, [0, 0.44, 0.14]);
      for (const sx of [-0.038, -0.013, 0.013, 0.038]) {
        addPart(parts, new THREE.CylinderGeometry(0.007, 0.007, 0.78, 5), 1, [sx, 0.74, 0.13]);
      }
      break;
    }
    case 'concert-harp': {
      // Pedestal + vertical pillar + diagonal soundbox + sweeping S-curve harmonic neck + 14 laser strings
      addPart(parts, new THREE.CylinderGeometry(0.24, 0.28, 0.08, 12), 0, [0, 0.04, 0]);
      addPart(parts, new THREE.CylinderGeometry(0.042, 0.052, 0.96, 10), 0, [-0.26, 0.54, 0]); // grand pillar
      addPart(parts, new THREE.SphereGeometry(0.075, 10, 10), 1, [-0.26, 1.04, 0]); // crown capital
      addPart(parts, new THREE.CylinderGeometry(0.04, 0.12, 0.86, 10), 0, [0.06, 0.44, 0], [0, 0, -0.54]); // soundbox
      const neckCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.26, 1.02, 0),
        new THREE.Vector3(-0.08, 0.94, 0),
        new THREE.Vector3(0.14, 0.78, 0),
        new THREE.Vector3(0.32, 0.82, 0),
      ]);
      addPart(parts, new THREE.TubeGeometry(neckCurve, 20, 0.036, 8, false), 1);
      for (let i = 0; i < 12; i++) {
        const u = i / 11;
        const x = -0.20 + u * 0.44;
        const yBot = 0.10 + u * 0.56;
        const yTop = 0.96 - u * 0.16 + Math.sin(u * Math.PI) * 0.04;
        const h = Math.max(0.08, yTop - yBot);
        addPart(parts, new THREE.CylinderGeometry(0.005, 0.005, h, 4), 1, [x, (yBot + yTop) * 0.5, 0]);
      }
      break;
    }
    case 'classical-guitar': {
      addPart(parts, createHourglassBody(0.32, 0.18, 0.25, 0.52, 0.12), 0, [0, 0.02, 0]);
      addPart(parts, new THREE.TorusGeometry(0.095, 0.018, 8, 22), 1, [0, 0.30, 0.085]); // luminous rosette soundhole
      addPart(parts, new THREE.BoxGeometry(0.08, 0.44, 0.04), 0, [0, 0.74, 0.02]);
      addPart(parts, new THREE.BoxGeometry(0.11, 0.14, 0.035), 1, [0, 1.02, 0.015]); // headstock
      addPart(parts, new THREE.BoxGeometry(0.16, 0.035, 0.025), 1, [0, 0.14, 0.085]); // bridge
      for (const sx of [-0.03, -0.01, 0.01, 0.03]) {
        addPart(parts, new THREE.CylinderGeometry(0.004, 0.004, 0.82, 4), 1, [sx, 0.56, 0.085]);
      }
      break;
    }
    case 'renaissance-lute': {
      addPart(parts, createPearBody(0.32, 0.62, 0.68), 0, [0, 0.02, 0]);
      addPart(parts, new THREE.TorusGeometry(0.10, 0.022, 8, 20), 1, [0, 0.30, 0.21]); // ornate rose
      addPart(parts, new THREE.BoxGeometry(0.085, 0.30, 0.045), 0, [0, 0.72, 0.05]);
      // Iconic 75-degree bent-back pegbox of a Renaissance Lute
      addPart(parts, new THREE.BoxGeometry(0.085, 0.24, 0.04), 1, [0, 0.90, -0.08], [-1.25, 0, 0]);
      for (const sx of [-0.025, 0, 0.025]) {
        addPart(parts, new THREE.CylinderGeometry(0.004, 0.004, 0.72, 4), 1, [sx, 0.52, 0.16]);
      }
      break;
    }
    case 'mandolin': {
      addPart(parts, createPearBody(0.28, 0.54, 0.46), 0, [0, 0.04, 0]);
      // F-style Florentine scroll curl on upper treble side
      addPart(parts, new THREE.TorusGeometry(0.085, 0.026, 8, 16, Math.PI * 1.5), 1, [0.22, 0.42, 0.02], [0, 0, 0.4]);
      addPart(parts, new THREE.BoxGeometry(0.068, 0.38, 0.04), 0, [0, 0.72, 0.02]);
      addPart(parts, new THREE.BoxGeometry(0.11, 0.12, 0.03), 1, [0, 0.95, 0.02]);
      for (const sx of [-0.022, 0.022]) {
        addPart(parts, new THREE.CylinderGeometry(0.005, 0.005, 0.78, 4), 1, [sx, 0.54, 0.11]);
      }
      break;
    }
    case 'banjo': {
      // Unmistakable circular drum resonator + long slender neck
      addPart(parts, new THREE.CylinderGeometry(0.30, 0.30, 0.09, 24), 0, [0, 0.30, 0], [Math.PI * 0.5, 0, 0]);
      addPart(parts, new THREE.TorusGeometry(0.30, 0.028, 8, 28), 1, [0, 0.30, 0.04]);
      addPart(parts, new THREE.BoxGeometry(0.06, 0.62, 0.035), 0, [0, 0.86, 0.02]);
      addPart(parts, new THREE.BoxGeometry(0.10, 0.13, 0.035), 1, [0, 1.22, 0.02]);
      for (const sx of [-0.02, 0, 0.02]) {
        addPart(parts, new THREE.CylinderGeometry(0.004, 0.004, 0.96, 4), 1, [sx, 0.70, 0.065]);
      }
      break;
    }
    case 'celestial-pipa': {
      addPart(parts, createPearBody(0.27, 0.66, 0.38), 0, [0, 0.02, 0]);
      addPart(parts, new THREE.BoxGeometry(0.065, 0.24, 0.04), 0, [0, 0.76, 0.02]);
      // Curved phoenix-head crown at top of pipa
      const crown = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.86, 0.02),
        new THREE.Vector3(0, 0.98, -0.02),
        new THREE.Vector3(0, 1.04, -0.12),
      ]);
      addPart(parts, new THREE.TubeGeometry(crown, 12, 0.032, 8, false), 1);
      // 4 side tuning pegs + frets
      addPart(parts, new THREE.CylinderGeometry(0.012, 0.012, 0.26, 6), 1, [0, 0.91, -0.02], [0, 0, Math.PI * 0.5]);
      addPart(parts, new THREE.CylinderGeometry(0.012, 0.012, 0.26, 6), 1, [0, 0.96, -0.05], [0, 0, Math.PI * 0.5]);
      for (let f = 0; f < 6; f++) {
        addPart(parts, new THREE.BoxGeometry(0.10, 0.014, 0.022), 1, [0, 0.28 + f * 0.09, 0.10]);
      }
      break;
    }

    // ======================== B. WOODWINDS (10) ========================
    case 'concert-flute': {
      // Sleek horizontal floating crystal flute with glowing embouchure & key cups
      addPart(parts, new THREE.CylinderGeometry(0.034, 0.034, 1.15, 14), 0, [0, 0.28, 0], [0, 0, Math.PI * 0.5]);
      for (let i = 0; i < 8; i++) {
        const x = -0.36 + i * 0.105;
        addPart(parts, new THREE.TorusGeometry(0.042, 0.01, 6, 14), 1, [x, 0.28, 0], [0, Math.PI * 0.5, 0]);
        addPart(parts, new THREE.CylinderGeometry(0.022, 0.022, 0.02, 8), 1, [x, 0.32, 0]);
      }
      // Subtle floating musical wind-ribbon halo framing the flute
      addPart(parts, new THREE.TorusGeometry(0.24, 0.012, 8, 28), 1, [0, 0.28, 0], [0.45, 0.2, 0]);
      break;
    }
    case 'piccolo': {
      // Compact luminous diagonal star-flute with twin astral wind rings
      addPart(parts, new THREE.CylinderGeometry(0.032, 0.044, 0.82, 12), 0, [0, 0.32, 0], [0, 0, 1.18]);
      for (let i = 0; i < 6; i++) {
        const u = -0.26 + i * 0.10;
        addPart(parts, new THREE.SphereGeometry(0.024, 8, 8), 1, [u, 0.32 - u * 0.42, 0.038]);
      }
      addPart(parts, new THREE.TorusGeometry(0.22, 0.012, 6, 24), 1, [0, 0.34, 0], [0.9, 0.3, 0]);
      addPart(parts, new THREE.TorusGeometry(0.32, 0.009, 6, 24), 1, [0, 0.34, 0], [-0.8, 0.5, 0]);
      break;
    }
    case 'oboe': {
      addPart(parts, new THREE.CylinderGeometry(0.026, 0.056, 0.88, 12), 0, [0, 0.50, 0]);
      addPart(parts, createFlaredBell(0.056, 0.095, 0.12), 1, [0, 0.06, 0], [Math.PI, 0, 0]);
      addPart(parts, new THREE.ConeGeometry(0.022, 0.12, 8), 1, [0, 0.99, 0]); // double reed lotus tip
      for (let i = 0; i < 7; i++) {
        addPart(parts, new THREE.TorusGeometry(0.048, 0.008, 6, 14), 1, [0, 0.20 + i * 0.10, 0], [Math.PI * 0.5, 0, 0]);
      }
      break;
    }
    case 'english-horn': {
      // Iconic bulbous pear-shaped bell ("pavillon d'amour") + curved bocal top
      addPart(parts, new THREE.CylinderGeometry(0.028, 0.052, 0.72, 12), 0, [0, 0.54, 0]);
      addPart(parts, new THREE.SphereGeometry(0.115, 14, 12), 1, [0, 0.12, 0], undefined, [1, 1.25, 1]); // bulbous bell!
      const bocal = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.90, 0),
        new THREE.Vector3(0.04, 1.02, 0.04),
        new THREE.Vector3(0.14, 1.04, 0.10),
      ]);
      addPart(parts, new THREE.TubeGeometry(bocal, 12, 0.015, 6, false), 1);
      for (let i = 0; i < 6; i++) {
        addPart(parts, new THREE.TorusGeometry(0.048, 0.008, 6, 12), 1, [0, 0.26 + i * 0.10, 0], [Math.PI * 0.5, 0, 0]);
      }
      break;
    }
    case 'clarinet': {
      addPart(parts, new THREE.CylinderGeometry(0.044, 0.046, 0.74, 14), 0, [0, 0.55, 0]);
      addPart(parts, createFlaredBell(0.046, 0.125, 0.18), 1, [0, 0.18, 0], [Math.PI, 0, 0]);
      addPart(parts, new THREE.CylinderGeometry(0.024, 0.044, 0.12, 10), 1, [0, 0.98, 0]); // mouthpiece
      for (let i = 0; i < 8; i++) {
        addPart(parts, new THREE.TorusGeometry(0.055, 0.009, 6, 14), 1, [0, 0.24 + i * 0.085, 0], [Math.PI * 0.5, 0, 0]);
      }
      break;
    }
    case 'bass-clarinet': {
      // Dramatic upturned J-bend silver bell + gooseneck top
      addPart(parts, new THREE.CylinderGeometry(0.05, 0.055, 0.72, 12), 0, [-0.08, 0.52, 0]);
      const jBend = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.08, 0.18, 0),
        new THREE.Vector3(-0.04, 0.04, 0),
        new THREE.Vector3(0.12, 0.08, 0),
        new THREE.Vector3(0.18, 0.28, 0),
      ]);
      addPart(parts, new THREE.TubeGeometry(jBend, 16, 0.052, 10, false), 1);
      addPart(parts, createFlaredBell(0.055, 0.16, 0.22), 1, [0.18, 0.26, 0]);
      const neck = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.08, 0.88, 0),
        new THREE.Vector3(-0.06, 1.02, 0),
        new THREE.Vector3(0.08, 1.06, 0),
      ]);
      addPart(parts, new THREE.TubeGeometry(neck, 10, 0.022, 8, false), 1);
      break;
    }
    case 'bassoon': {
      // Twin-bore parallel U-tube column + long sweeping silver bocal
      addPart(parts, new THREE.CylinderGeometry(0.052, 0.058, 0.94, 12), 0, [-0.055, 0.52, 0]); // bass joint
      addPart(parts, new THREE.CylinderGeometry(0.044, 0.052, 0.72, 12), 0, [0.055, 0.42, 0]); // wing joint
      addPart(parts, new THREE.TorusGeometry(0.058, 0.052, 10, 16, Math.PI), 0, [0, 0.08, 0], [0, 0, Math.PI]); // boot U-bend
      addPart(parts, new THREE.TorusGeometry(0.068, 0.018, 8, 16), 1, [-0.055, 1.0, 0], [Math.PI * 0.5, 0, 0]); // ivory bell ring
      const bocal = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.055, 0.78, 0),
        new THREE.Vector3(0.08, 0.94, 0.04),
        new THREE.Vector3(0.24, 0.90, 0.12),
      ]);
      addPart(parts, new THREE.TubeGeometry(bocal, 16, 0.014, 6, false), 1);
      break;
    }
    case 'contrabassoon': {
      // Quadruply folded labyrinthine twin-pair pipe monument
      for (const [px, py, h] of [
        [-0.12, 0.48, 0.86],
        [-0.04, 0.46, 0.82],
        [0.05, 0.50, 0.90],
        [0.13, 0.44, 0.78],
      ]) {
        addPart(parts, new THREE.CylinderGeometry(0.044, 0.048, h, 10), 0, [px, py, 0]);
      }
      addPart(parts, new THREE.TorusGeometry(0.08, 0.044, 8, 14, Math.PI), 1, [-0.08, 0.08, 0], [0, 0, Math.PI]);
      addPart(parts, new THREE.TorusGeometry(0.08, 0.044, 8, 14, Math.PI), 1, [0.09, 0.08, 0], [0, 0, Math.PI]);
      addPart(parts, new THREE.TorusGeometry(0.08, 0.042, 8, 14, Math.PI), 1, [0.005, 0.90, 0]);
      addPart(parts, createFlaredBell(0.046, 0.14, 0.22), 1, [0.13, 0.82, 0]);
      break;
    }
    case 'saxophone': {
      // Iconic sweeping golden S-curve saxophone body + large upturned floral bell
      const saxCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.18, 0.96, 0),
        new THREE.Vector3(-0.08, 0.88, 0),
        new THREE.Vector3(-0.08, 0.24, 0),
        new THREE.Vector3(0.02, 0.06, 0),
        new THREE.Vector3(0.18, 0.14, 0),
        new THREE.Vector3(0.24, 0.42, 0),
      ]);
      addPart(parts, new THREE.TubeGeometry(saxCurve, 28, 0.058, 12, false), 0);
      addPart(parts, createFlaredBell(0.062, 0.20, 0.24), 1, [0.24, 0.40, 0], [0, 0, -0.18]);
      for (let i = 0; i < 6; i++) {
        addPart(parts, new THREE.SphereGeometry(0.026, 8, 8), 1, [-0.14, 0.34 + i * 0.085, 0.02]);
      }
      break;
    }
    case 'pan-flute': {
      // Dramatic sweeping wing of 11 graduated spirit jade pipes bound by celestial gold bands
      const count = 11;
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1);
        const x = (u - 0.5) * 0.72;
        const h = 0.28 + Math.pow(1 - u, 1.25) * 0.72;
        const z = Math.sin(u * Math.PI) * 0.12;
        addPart(parts, new THREE.CylinderGeometry(0.028, 0.028, h, 10), 0, [x, 1.0 - h * 0.5, z]);
        addPart(parts, new THREE.TorusGeometry(0.031, 0.008, 6, 12), 1, [x, 1.0, z], [Math.PI * 0.5, 0, 0]);
      }
      const bandCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.40, 0.78, 0),
        new THREE.Vector3(0, 0.78, 0.15),
        new THREE.Vector3(0.40, 0.78, 0),
      ]);
      addPart(parts, new THREE.TubeGeometry(bandCurve, 16, 0.022, 6, false), 1);
      break;
    }

    // ======================== C. BRASS (8) ========================
    case 'trumpet': {
      // Crisp looped brass horizontal trumpet + 3 vertical piston valves + wide flared bell
      addPart(parts, new THREE.CylinderGeometry(0.026, 0.032, 0.78, 10), 0, [-0.08, 0.30, 0], [0, 0, Math.PI * 0.5]);
      addPart(parts, new THREE.CylinderGeometry(0.024, 0.024, 0.52, 10), 0, [-0.04, 0.20, 0], [0, 0, Math.PI * 0.5]);
      addPart(parts, new THREE.TorusGeometry(0.05, 0.024, 8, 14, Math.PI), 0, [-0.30, 0.25, 0], [0, 0, Math.PI * 0.5]);
      addPart(parts, new THREE.TorusGeometry(0.05, 0.024, 8, 14, Math.PI), 0, [0.22, 0.25, 0], [0, 0, -Math.PI * 0.5]);
      addPart(parts, createFlaredBell(0.032, 0.19, 0.34), 1, [0.30, 0.30, 0], [0, 0, -Math.PI * 0.5]);
      for (const vx of [-0.08, 0.0, 0.08]) {
        addPart(parts, new THREE.CylinderGeometry(0.022, 0.022, 0.22, 8), 1, [vx, 0.29, 0]);
      }
      break;
    }
    case 'french-horn': {
      // Iconic concentric golden spiral coil + grand flared bell
      addPart(parts, new THREE.TorusGeometry(0.34, 0.038, 10, 32), 0, [0, 0.48, 0]);
      addPart(parts, new THREE.TorusGeometry(0.24, 0.028, 8, 28), 1, [0, 0.48, 0.02]);
      addPart(parts, new THREE.TorusGeometry(0.15, 0.022, 8, 22), 0, [0, 0.48, -0.02]);
      addPart(parts, createFlaredBell(0.045, 0.29, 0.44), 1, [0.24, 0.34, 0.06], [0, 0, -2.35]);
      for (const vy of [0.42, 0.48, 0.54]) {
        addPart(parts, new THREE.CylinderGeometry(0.024, 0.024, 0.10, 8), 1, [-0.04, vy, 0.04], [Math.PI * 0.5, 0, 0]);
      }
      break;
    }
    case 'trombone': {
      // Elongated sweeping dual-slide celestial rails + upper bell section
      addPart(parts, new THREE.CylinderGeometry(0.026, 0.026, 1.12, 10), 1, [0.12, 0.42, 0], [0, 0, 1.28]);
      addPart(parts, new THREE.CylinderGeometry(0.026, 0.026, 1.12, 10), 1, [0.16, 0.30, 0], [0, 0, 1.28]);
      addPart(parts, new THREE.TorusGeometry(0.065, 0.026, 8, 14, Math.PI), 1, [0.66, 0.54, 0], [0, 0, -0.28]);
      addPart(parts, new THREE.CylinderGeometry(0.032, 0.036, 0.72, 10), 0, [-0.14, 0.48, 0], [0, 0, 1.28]);
      addPart(parts, createFlaredBell(0.038, 0.22, 0.38), 0, [0.20, 0.58, 0], [0, 0, -0.28]);
      break;
    }
    case 'tuba': {
      // Gargantuan coiled upright bass brass leviathan with massive skyward bell
      addPart(parts, new THREE.TorusGeometry(0.32, 0.085, 12, 26), 0, [0, 0.38, 0], [0, 0, 0], [0.85, 1.15, 0.75]);
      addPart(parts, new THREE.TorusGeometry(0.20, 0.05, 10, 22), 1, [0.04, 0.40, 0.06], [0, 0, 0], [0.82, 1.1, 0.7]);
      addPart(parts, createFlaredBell(0.095, 0.34, 0.46), 1, [-0.08, 0.64, 0.02], [0, 0, 0.14]);
      for (const vx of [-0.04, 0.04, 0.12]) {
        addPart(parts, new THREE.CylinderGeometry(0.026, 0.026, 0.20, 8), 1, [vx, 0.42, 0.14]);
      }
      break;
    }
    case 'euphonium': {
      addPart(parts, new THREE.TorusGeometry(0.24, 0.065, 10, 24), 0, [0, 0.34, 0], [0, 0, 0], [0.78, 1.25, 0.75]);
      addPart(parts, createFlaredBell(0.075, 0.24, 0.42), 1, [0.06, 0.60, 0], [0, 0, -0.10]);
      addPart(parts, new THREE.TorusGeometry(0.14, 0.032, 8, 18), 1, [-0.02, 0.36, 0.08]);
      break;
    }
    case 'cornet': {
      // Tight compact twin-loop shepherd's-crook golden horn
      addPart(parts, new THREE.CylinderGeometry(0.028, 0.035, 0.62, 10), 0, [-0.06, 0.34, 0], [0, 0, Math.PI * 0.5]);
      addPart(parts, new THREE.TorusGeometry(0.11, 0.028, 8, 20), 0, [-0.14, 0.24, 0], [0, 0, 0], [1.4, 0.85, 1]);
      addPart(parts, createFlaredBell(0.038, 0.18, 0.30), 1, [0.24, 0.34, 0], [0, 0, -Math.PI * 0.5]);
      for (const vx of [-0.09, -0.02, 0.05]) {
        addPart(parts, new THREE.CylinderGeometry(0.022, 0.022, 0.22, 8), 1, [vx, 0.34, 0]);
      }
      break;
    }
    case 'flugelhorn': {
      // Wide-conical mellow horn with prominent broad flare & deep wrap
      addPart(parts, new THREE.CylinderGeometry(0.036, 0.065, 0.56, 12), 0, [-0.04, 0.34, 0], [0, 0, Math.PI * 0.5]);
      addPart(parts, new THREE.TorusGeometry(0.14, 0.036, 10, 22), 0, [-0.08, 0.20, 0], [0, 0, 0], [1.25, 0.9, 1]);
      addPart(parts, createFlaredBell(0.065, 0.24, 0.34), 1, [0.22, 0.34, 0], [0, 0, -Math.PI * 0.5]);
      for (const vx of [-0.08, 0, 0.08]) {
        addPart(parts, new THREE.CylinderGeometry(0.024, 0.024, 0.24, 8), 1, [vx, 0.32, 0.02]);
      }
      break;
    }
    case 'sousaphone': {
      // Unmistakable giant circular halo body wrapping around empty center + colossal forward cosmic bell!
      addPart(parts, new THREE.TorusGeometry(0.38, 0.075, 12, 32), 0, [0, 0.44, 0]);
      addPart(parts, new THREE.TorusGeometry(0.28, 0.032, 8, 24), 1, [0, 0.44, 0.04]);
      addPart(parts, createFlaredBell(0.085, 0.38, 0.42), 1, [0, 0.86, 0.08], [Math.PI * 0.36, 0, 0]);
      break;
    }

    // ======================== D. PERCUSSION & CONCERT (12) ========================
    case 'timpani': {
      // Trio of colossal hemispherical copper-crystal kettledrums in an arc
      const drums: Array<[number, number, number]> = [
        [-0.36, 0.26, 0.24],
        [0.0, 0.30, 0.30],
        [0.36, 0.24, 0.22],
      ];
      for (const [dx, r, h] of drums) {
        addPart(parts, new THREE.SphereGeometry(r, 16, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), 0, [dx, h + 0.14, 0]);
        addPart(parts, new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.035, 18), 1, [dx, h + 0.15, 0]); // luminous drumhead
        addPart(parts, new THREE.TorusGeometry(r * 1.05, 0.022, 8, 20), 1, [dx, h + 0.15, 0], [Math.PI * 0.5, 0, 0]);
        addPart(parts, new THREE.CylinderGeometry(0.03, 0.08, 0.18, 8), 0, [dx, 0.09, 0]);
      }
      break;
    }
    case 'concert-bass-drum': {
      // Monumental vertical portal-drum suspended inside a crescent stand
      addPart(parts, new THREE.CylinderGeometry(0.38, 0.38, 0.26, 28), 0, [0, 0.52, 0], [Math.PI * 0.5, 0, 0]);
      addPart(parts, new THREE.TorusGeometry(0.39, 0.032, 8, 30), 1, [0, 0.52, 0.13]);
      addPart(parts, new THREE.TorusGeometry(0.39, 0.032, 8, 30), 1, [0, 0.52, -0.13]);
      addPart(parts, new THREE.TorusGeometry(0.48, 0.032, 8, 26, Math.PI * 1.25), 0, [0, 0.52, 0], [0, 0, Math.PI * 0.875]);
      addPart(parts, new THREE.BoxGeometry(0.68, 0.06, 0.22), 1, [0, 0.04, 0]);
      break;
    }
    case 'snare-drum': {
      addPart(parts, new THREE.CylinderGeometry(0.34, 0.34, 0.24, 24), 0, [0, 0.52, 0]);
      addPart(parts, new THREE.TorusGeometry(0.35, 0.025, 8, 26), 1, [0, 0.64, 0], [Math.PI * 0.5, 0, 0]);
      addPart(parts, new THREE.TorusGeometry(0.35, 0.025, 8, 26), 1, [0, 0.40, 0], [Math.PI * 0.5, 0, 0]);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        addPart(parts, new THREE.CylinderGeometry(0.012, 0.012, 0.26, 6), 1, [Math.cos(a) * 0.36, 0.52, Math.sin(a) * 0.36]);
      }
      // Tripod stand + crossed spirit drumsticks hovering above head
      addPart(parts, new THREE.CylinderGeometry(0.032, 0.038, 0.40, 8), 0, [0, 0.20, 0]);
      addPart(parts, new THREE.CylinderGeometry(0.014, 0.01, 0.54, 6), 1, [-0.14, 0.78, 0.05], [0, 0, -1.15]);
      addPart(parts, new THREE.CylinderGeometry(0.014, 0.01, 0.54, 6), 1, [0.14, 0.78, -0.05], [0, 0, 1.15]);
      break;
    }
    case 'symphonic-gong': {
      // Gigantic Celestial Solar Disc Tam-Tam suspended inside a monumental sacred Torii gate frame
      addPart(parts, new THREE.CylinderGeometry(0.042, 0.05, 0.96, 10), 0, [-0.46, 0.48, 0]);
      addPart(parts, new THREE.CylinderGeometry(0.042, 0.05, 0.96, 10), 0, [0.46, 0.48, 0]);
      addPart(parts, new THREE.BoxGeometry(1.16, 0.075, 0.09), 0, [0, 0.96, 0]);
      addPart(parts, new THREE.BoxGeometry(1.04, 0.045, 0.06), 1, [0, 0.87, 0]);
      // Giant solar gong disc + raised center boss
      addPart(parts, new THREE.CylinderGeometry(0.36, 0.36, 0.045, 32), 1, [0, 0.48, 0], [Math.PI * 0.5, 0, 0]);
      addPart(parts, new THREE.SphereGeometry(0.11, 14, 10), 1, [0, 0.48, 0.02], undefined, [1, 1, 0.5]);
      addPart(parts, new THREE.TorusGeometry(0.24, 0.014, 8, 28), 0, [0, 0.48, 0.025]);
      break;
    }
    case 'orchestral-cymbals': {
      // Twin hovering concave golden shockwave cymbals tilted toward each other
      const makeCymbal = () => {
        const pts = [
          new THREE.Vector2(0.005, 0.09),
          new THREE.Vector2(0.08, 0.085),
          new THREE.Vector2(0.12, 0.03),
          new THREE.Vector2(0.36, 0.0),
        ];
        return new THREE.LatheGeometry(pts, 24);
      };
      addPart(parts, makeCymbal(), 1, [-0.14, 0.46, 0], [0, 0, -1.25]);
      addPart(parts, makeCymbal(), 1, [0.14, 0.46, 0], [0, 0, 1.25]);
      addPart(parts, new THREE.TorusGeometry(0.42, 0.014, 8, 28), 0, [0, 0.46, 0], [Math.PI * 0.5, 0, 0]);
      break;
    }
    case 'orchestral-triangle': {
      // Giant sacred equilateral crystal light prism + hovering striker wand
      const s = 0.42;
      const v0 = new THREE.Vector3(0, 0.92, 0);
      const v1 = new THREE.Vector3(-s, 0.18, 0);
      const v2 = new THREE.Vector3(s, 0.18, 0);
      const v3 = new THREE.Vector3(0.06, 0.85, 0); // authentic open top corner gap
      const triCurve = new THREE.CatmullRomCurve3([v0, v1, v2, v3]);
      addPart(parts, new THREE.TubeGeometry(triCurve, 30, 0.036, 10, false), 1);
      addPart(parts, new THREE.CylinderGeometry(0.018, 0.018, 0.52, 8), 0, [0.22, 0.52, 0.08], [0, 0, 0.88]); // striker
      addPart(parts, new THREE.TorusGeometry(0.46, 0.012, 8, 28), 0, [0, 0.48, 0]);
      break;
    }
    case 'concert-marimba': {
      // Wide winged array of graduated bars + dramatic organ-curved resonator pipes underneath
      const bars = 12;
      for (let i = 0; i < bars; i++) {
        const u = i / (bars - 1);
        const x = (u - 0.5) * 1.15;
        const barL = 0.46 - u * 0.22;
        const pipeH = 0.58 - u * 0.36;
        addPart(parts, new THREE.BoxGeometry(0.072, 0.032, barL), 1, [x, 0.72, 0]);
        addPart(parts, new THREE.CylinderGeometry(0.026, 0.026, pipeH, 8), 0, [x, 0.70 - pipeH * 0.5, 0]);
      }
      addPart(parts, new THREE.BoxGeometry(1.22, 0.045, 0.06), 0, [0, 0.68, 0.18]);
      addPart(parts, new THREE.BoxGeometry(1.22, 0.045, 0.06), 0, [0, 0.68, -0.18]);
      addPart(parts, new THREE.CylinderGeometry(0.035, 0.042, 0.70, 8), 0, [-0.56, 0.35, 0]);
      addPart(parts, new THREE.CylinderGeometry(0.035, 0.042, 0.70, 8), 0, [0.56, 0.35, 0]);
      break;
    }
    case 'xylophone': {
      // Stepped double-tier crystalline percussion bars on an X-frame stand
      const bars = 10;
      for (let i = 0; i < bars; i++) {
        const u = i / (bars - 1);
        const x = (u - 0.5) * 0.96;
        const barL = 0.34 - u * 0.14;
        addPart(parts, new THREE.BoxGeometry(0.072, 0.03, barL), 1, [x, 0.64, 0.06]);
        if (i % 3 !== 2) {
          addPart(parts, new THREE.BoxGeometry(0.064, 0.03, barL * 0.72), 1, [x + 0.03, 0.72, -0.10]);
        }
      }
      addPart(parts, new THREE.CylinderGeometry(0.028, 0.028, 0.88, 8), 0, [0, 0.34, 0], [0, 0, 0.78]);
      addPart(parts, new THREE.CylinderGeometry(0.028, 0.028, 0.88, 8), 0, [0, 0.34, 0], [0, 0, -0.78]);
      break;
    }
    case 'vibraphone': {
      // Shimmering metallic bars + symmetrical twin-arch resonator fans + pedal bar
      const bars = 11;
      for (let i = 0; i < bars; i++) {
        const u = i / (bars - 1);
        const x = (u - 0.5) * 1.04;
        const archH = 0.24 + Math.sin(u * Math.PI) * 0.28;
        addPart(parts, new THREE.BoxGeometry(0.072, 0.028, 0.30), 1, [x, 0.74, 0]);
        addPart(parts, new THREE.CylinderGeometry(0.028, 0.028, archH, 8), 0, [x, 0.72 - archH * 0.5, 0]);
      }
      addPart(parts, new THREE.BoxGeometry(1.12, 0.06, 0.36), 0, [0, 0.71, 0]);
      addPart(parts, new THREE.CylinderGeometry(0.03, 0.03, 0.72, 8), 1, [-0.52, 0.36, 0]);
      addPart(parts, new THREE.CylinderGeometry(0.03, 0.03, 0.72, 8), 1, [0.52, 0.36, 0]);
      addPart(parts, new THREE.BoxGeometry(0.92, 0.04, 0.08), 1, [0, 0.06, 0]);
      break;
    }
    case 'tubular-bells': {
      // Majestic cathedral frame hanging 10 tall graduated spirit chime cylinders
      addPart(parts, new THREE.CylinderGeometry(0.034, 0.04, 0.98, 8), 0, [-0.42, 0.49, 0]);
      addPart(parts, new THREE.CylinderGeometry(0.034, 0.04, 0.98, 8), 0, [0.42, 0.49, 0]);
      addPart(parts, new THREE.BoxGeometry(0.94, 0.065, 0.10), 0, [0, 0.97, 0]);
      addPart(parts, new THREE.BoxGeometry(0.92, 0.05, 0.24), 0, [0, 0.03, 0]);
      for (let i = 0; i < 10; i++) {
        const u = i / 9;
        const x = (u - 0.5) * 0.72;
        const h = 0.78 - u * 0.32;
        addPart(parts, new THREE.CylinderGeometry(0.024, 0.024, h, 8), 1, [x, 0.92 - h * 0.5, 0]);
      }
      break;
    }
    case 'pipe-organ': {
      // Towering 155m Cathedral Pipe Organ Facade â€” Crown Jewel behind the Piano Horizon!
      addPart(parts, new THREE.BoxGeometry(1.26, 0.22, 0.36), 0, [0, 0.11, 0]); // console base
      addPart(parts, new THREE.BoxGeometry(0.46, 0.10, 0.22), 1, [0, 0.22, 0.24]); // tiered manuals
      const pipeCount = 19;
      for (let i = 0; i < pipeCount; i++) {
        const u = i / (pipeCount - 1);
        const x = (u - 0.5) * 1.18;
        // Triple-cathedral crown silhouette (tall center spire + twin wing towers)
        const centerPeak = Math.exp(-Math.pow((u - 0.5) * 4.5, 2.0)) * 0.62;
        const wingPeaks =
          (Math.exp(-Math.pow((u - 0.14) * 7.5, 2.0)) + Math.exp(-Math.pow((u - 0.86) * 7.5, 2.0))) * 0.44;
        const h = 0.28 + centerPeak + wingPeaks;
        const r = 0.024 + (centerPeak + wingPeaks) * 0.022;
        addPart(parts, new THREE.CylinderGeometry(r, r * 0.92, h, 8), i % 2 === 0 ? 1 : 0, [x, 0.22 + h * 0.5, 0]);
        addPart(parts, new THREE.ConeGeometry(r * 1.1, 0.06, 8), 1, [x, 0.22 + h + 0.03, 0]);
      }
      // Grand arched cathedral crown ribbon spanning above pipes
      addPart(parts, new THREE.TorusGeometry(0.62, 0.024, 8, 32, Math.PI), 1, [0, 0.46, -0.06]);
      break;
    }
    case 'celesta':
    default: {
      // Jewel-like translucent upright crystal shrine with glowing internal bell-plates
      addPart(parts, new THREE.BoxGeometry(0.66, 0.72, 0.34), 0, [0, 0.38, 0]);
      addPart(parts, new THREE.BoxGeometry(0.60, 0.08, 0.18), 1, [0, 0.36, 0.24]); // delicate bell keyboard
      addPart(parts, new THREE.TorusGeometry(0.24, 0.022, 8, 24), 1, [0, 0.58, 0.18]); // radiant bell window
      addPart(parts, new THREE.ConeGeometry(0.42, 0.26, 4), 1, [0, 0.87, 0], [0, Math.PI * 0.25, 0]); // crystal roof crown
      break;
    }
  }

  return finalizeInstrumentGeometry(parts);
}

interface LiveInstrumentEntry {
  spec: SymphonyInstrumentSpec;
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  basePos: THREE.Vector3;
  baseRotY: number;
  phase: number;
}

const _instPos = new THREE.Vector3();
const _instQuat = new THREE.Quaternion();
const _instScale = new THREE.Vector3();
const _instMat = new THREE.Matrix4();
const _instEuler = new THREE.Euler();

/**
 * 40-Instrument Colossal Spirit-Infused Symphony Orchestra:
 * - 40 distinct multi-part sculpted monuments (zero duplicates) arranged in a 360Â° Cosmic Amphitheater
 * - Translucent spirit-jade / astral crystal shaders with flowing "linh mach" veins
 * - Single-draw-call GPU InstancedMesh for 40 Sacred Ground Qi Mandalas + 40 Floating Spirit Crowns
 * - Real-time Bass / Mid / Treble / Climax harmonic levitation and resonance breathing at 60 FPS
 */
export class CelestialSymphonyOrchestra {
  readonly group = new THREE.Group();

  private readonly entries: LiveInstrumentEntry[] = [];
  private readonly qiGroundMesh: THREE.InstancedMesh;
  private readonly qiCrownMesh: THREE.InstancedMesh;
  private readonly qiRingGeo: THREE.PlaneGeometry;
  private readonly qiRingMat: THREE.ShaderMaterial;
  private readonly ringColors = new Float32Array(SYMPHONY_INSTRUMENTS.length * 3);
  private readonly ringEnergies = new Float32Array(SYMPHONY_INSTRUMENTS.length);
  private readonly ringColorAttr: THREE.InstancedBufferAttribute;
  private readonly ringEnergyAttr: THREE.InstancedBufferAttribute;

  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(moodColors: LiveMoodColors, initialFogDensity = 0.00095) {
    this.group.name = 'CelestialSpiritSymphonyOrchestra';

    const count = SYMPHONY_INSTRUMENTS.length;
    this.qiRingGeo = new THREE.PlaneGeometry(2.0, 2.0);
    this.qiRingGeo.rotateX(-Math.PI * 0.5);

    this.ringColorAttr = new THREE.InstancedBufferAttribute(this.ringColors, 3);
    this.ringEnergyAttr = new THREE.InstancedBufferAttribute(this.ringEnergies, 1);
    this.ringEnergyAttr.setUsage(THREE.DynamicDrawUsage);

    this.qiRingGeo.setAttribute('aRingColor', this.ringColorAttr);
    this.qiRingGeo.setAttribute('aRingEnergy', this.ringEnergyAttr);

    this.qiRingMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uFeastIntensity: { value: 1.0 },
      },
      vertexShader: QI_RING_VERTEX_SHADER,
      fragmentShader: QI_RING_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.qiGroundMesh = new THREE.InstancedMesh(this.qiRingGeo, this.qiRingMat, count);
    this.qiGroundMesh.name = 'SymphonyGroundQiMandalas';
    this.qiGroundMesh.frustumCulled = false;
    this.qiGroundMesh.raycast = () => {};
    this.qiGroundMesh.renderOrder = 2;

    this.qiCrownMesh = new THREE.InstancedMesh(this.qiRingGeo, this.qiRingMat, count);
    this.qiCrownMesh.name = 'SymphonySpiritCrowns';
    this.qiCrownMesh.frustumCulled = false;
    this.qiCrownMesh.raycast = () => {};
    this.qiCrownMesh.renderOrder = 7;

    this.group.add(this.qiGroundMesh, this.qiCrownMesh);
    this.disposables.push(this.qiRingGeo, this.qiRingMat);

    // Build all 40 unique colossal spirit instruments
    for (let i = 0; i < count; i++) {
      const spec = SYMPHONY_INSTRUMENTS[i];
      const geo = buildInstrumentGeometry(spec.id);
      const spiritCol = new THREE.Color(spec.spiritHex);
      const trimCol = new THREE.Color(spec.trimHex);
      const phase = i * 0.6180339 * Math.PI * 2;

      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uEnergy: { value: 0.2 },
          uClimax: { value: 0 },
          uPhase: { value: phase },
          uFeastIntensity: { value: 1.0 },
          uSpiritColor: { value: spiritCol },
          uTrimColor: { value: trimCol },
          uMoodLeft: { value: moodColors.leftPrimary.clone() },
          uMoodRight: { value: moodColors.rightPrimary.clone() },
          uFogColor: { value: moodColors.fog.clone() },
          uFogDensity: { value: initialFogDensity },
        },
        vertexShader: SPIRIT_INSTRUMENT_VERTEX_SHADER,
        fragmentShader: SPIRIT_INSTRUMENT_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: true,
        side: THREE.DoubleSide,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = `SpiritInstrument_${spec.id}`;
      const [wx, wy, wz] = getInstrumentWorldPosition(spec);
      mesh.position.set(wx, wy, wz);
      mesh.scale.setScalar(spec.monumentScale);
      // Face gracefully inward toward the colossal central liquid-water piano
      const baseRotY = Math.atan2(-wx, -wz);
      mesh.rotation.y = baseRotY;
      mesh.userData.instrumentId = spec.id;
      mesh.renderOrder = 4;

      this.group.add(mesh);
      this.disposables.push(geo, mat);

      this.entries.push({
        spec,
        mesh,
        material: mat,
        basePos: new THREE.Vector3(wx, wy, wz),
        baseRotY,
        phase,
      });

      const c3 = i * 3;
      this.ringColors[c3] = spiritCol.r;
      this.ringColors[c3 + 1] = spiritCol.g;
      this.ringColors[c3 + 2] = spiritCol.b;
      this.ringEnergies[i] = 0.35;
    }

    this.ringColorAttr.needsUpdate = true;
    this.updateMatrices(0, { bass: 0, mid: 0, treble: 0, climax: 0, notesPerSec: 0 }, 1.0);
  }

  private updateMatrices(elapsed: number, energy: MusicEnergySnapshot, feastIntensity: number): void {
    for (let i = 0; i < this.entries.length; i++) {
      const entry = this.entries[i];
      const { spec, mesh, basePos, baseRotY, phase } = entry;

      const bandEnergy =
        spec.band === 'bass'
          ? energy.bass
          : spec.band === 'mid'
            ? energy.mid
            : spec.band === 'treble'
              ? energy.treble
              : energy.climax;
      const e = Math.min(1.2, bandEnergy * 0.85 + energy.climax * 0.35);

      // Ethereal levitation & subtle sway
      const floatAmp = spec.hoverY > 0 ? 2.6 + e * 3.8 : 0.6 + e * 1.4;
      const yOffset = Math.sin(elapsed * 0.85 + phase) * floatAmp + e * (spec.hoverY > 0 ? 3.5 : 1.0);
      mesh.position.set(basePos.x, Math.max(0.1, basePos.y + yOffset), basePos.z);
      mesh.rotation.y = baseRotY + Math.sin(elapsed * 0.32 + phase) * 0.08;
      const pulseScale = spec.monumentScale * (1.0 + e * 0.055 * feastIntensity);
      mesh.scale.setScalar(pulseScale);

      // Update ground Qi Mandala disc right on the mirror water (y = 0.28)
      const groundRadius = spec.monumentScale * (0.42 + e * 0.14);
      _instPos.set(basePos.x, 0.28, basePos.z);
      _instEuler.set(0, elapsed * (0.18 + (i % 2 === 0 ? 0.08 : -0.12)) + phase, 0);
      _instQuat.setFromEuler(_instEuler);
      _instScale.set(groundRadius, 1, groundRadius);
      _instMat.compose(_instPos, _instQuat, _instScale);
      this.qiGroundMesh.setMatrixAt(i, _instMat);

      // Update floating Spirit Halo Crown hovering around the upper spire of the monument
      const crownY = mesh.position.y + pulseScale * 0.96;
      const crownRadius = spec.monumentScale * (0.28 + e * 0.12);
      _instPos.set(basePos.x, crownY, basePos.z);
      _instEuler.set(Math.sin(elapsed * 0.6 + phase) * 0.18, -elapsed * 0.45 + phase, Math.cos(elapsed * 0.5 + phase) * 0.16);
      _instQuat.setFromEuler(_instEuler);
      _instScale.set(crownRadius, 1, crownRadius);
      _instMat.compose(_instPos, _instQuat, _instScale);
      this.qiCrownMesh.setMatrixAt(i, _instMat);

      this.ringEnergies[i] = 0.28 + e * 0.72;
    }

    this.qiGroundMesh.instanceMatrix.needsUpdate = true;
    this.qiCrownMesh.instanceMatrix.needsUpdate = true;
    this.ringEnergyAttr.needsUpdate = true;
  }

  update(
    elapsed: number,
    moodColors: LiveMoodColors,
    energy: MusicEnergySnapshot,
    fogDensity: number,
    feastIntensity = 1.0,
  ): void {
    this.qiRingMat.uniforms.uTime.value = elapsed;
    this.qiRingMat.uniforms.uFeastIntensity.value = feastIntensity;

    for (let i = 0; i < this.entries.length; i++) {
      const entry = this.entries[i];
      const u = entry.material.uniforms;
      const bandEnergy =
        entry.spec.band === 'bass'
          ? energy.bass
          : entry.spec.band === 'mid'
            ? energy.mid
            : entry.spec.band === 'treble'
              ? energy.treble
              : energy.climax;
      u.uTime.value = elapsed;
      u.uEnergy.value = Math.min(1.2, bandEnergy * 0.9 + energy.climax * 0.35);
      u.uClimax.value = energy.climax;
      u.uFeastIntensity.value = feastIntensity;
      u.uMoodLeft.value.copy(moodColors.leftPrimary);
      u.uMoodRight.value.copy(moodColors.rightPrimary);
      u.uFogColor.value.copy(moodColors.fog);
      u.uFogDensity.value = fogDensity;
    }

    this.updateMatrices(elapsed, energy, feastIntensity);
  }

  getInstrumentCount(): number {
    return this.entries.length;
  }

  /** Computes an awe-inspiring close-up camera pose looking directly at any of the 40 monuments. */
  getCameraPoseForInstrument(
    instrumentId: string,
  ): { position: [number, number, number]; lookAt: [number, number, number] } | null {
    const entry = this.entries.find((e) => e.spec.id === instrumentId);
    if (!entry) return null;
    const { basePos, spec } = entry;
    const dist = Math.max(68, spec.monumentScale * 1.35);
    const inwardX = -basePos.x;
    const inwardZ = -basePos.z;
    const len = Math.max(0.001, Math.hypot(inwardX, inwardZ));
    const nx = inwardX / len;
    const nz = inwardZ / len;
    // Slightly offset sideways for a heroic 3/4 sculptural angle with the piano & nebula behind
    const sideX = -nz;
    const sideZ = nx;

    const camX = basePos.x + nx * dist * 0.92 + sideX * dist * 0.34;
    const camZ = basePos.z + nz * dist * 0.92 + sideZ * dist * 0.34;
    const camY = Math.max(12, basePos.y + spec.monumentScale * 0.42);
    const lookY = basePos.y + spec.monumentScale * 0.52;

    return {
      position: [camX, camY, camZ],
      lookAt: [basePos.x, lookY, basePos.z],
    };
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
    this.entries.length = 0;
  }
}
