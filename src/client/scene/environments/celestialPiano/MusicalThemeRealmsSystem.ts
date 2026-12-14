import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LiveMoodColors } from './PianoMoods';
import type { MusicEnergySnapshot } from './PianoMusicEngine';
import {
  getMusicalRealmWorldPosition,
  MUSICAL_THEME_REALMS,
  type MusicalRealmId,
  type MusicalRealmSpec,
} from './musicalRealmsCatalog';
import {
  REACTIVE_BRIDGE_FRAGMENT_SHADER,
  REACTIVE_BRIDGE_VERTEX_SHADER,
} from './shaders/AetherSpiritShaders';

/**
 * Custom Spirit-Architecture GLSL Shader for the 8 Musical Theme Realms:
 * - Translucent crystalline/jade Fresnel walls + rising harmonic light veins
 * - Distinct primary/secondary dual-tone coloring driven by vertex `aPartTag`
 * - Strictly 7-bit ASCII & ascending smoothstep(low, high, x) for Metal/ANGLE WebGL compliance
 */
const REALM_MONUMENT_VERTEX_SHADER = /* glsl */ `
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

    vec3 p = position;
    float pulse = 1.0 + uEnergy * 0.028 * sin(uTime * 3.1 + uPhase + position.y * 0.06);
    p.xz *= pulse;

    vec4 worldPos = modelMatrix * vec4(p, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const REALM_MONUMENT_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uEnergy;
  uniform float uClimax;
  uniform float uPhase;
  uniform float uFeastIntensity;
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying float vPartTag;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float NdotV = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - NdotV, 2.5);

    float wave = sin(vLocalPos.y * 0.22 - uTime * (2.2 + uEnergy * 1.8) + uPhase);
    float vein = pow(clamp(0.5 + 0.5 * wave, 0.0, 1.0), 5.0);

    // Sculpted dark obsidian-marble body with jewel-toned Fresnel edges (prevents whiteout!)
    vec3 keyDir = normalize(vec3(0.5, 0.78, 0.36));
    float diff = clamp(dot(N, keyDir) * 0.5 + 0.5, 0.0, 1.0);
    float spec = pow(clamp(dot(reflect(-keyDir, N), V), 0.0, 1.0), 20.0);

    vec3 darkBody = uPrimaryColor * 0.20 + vec3(0.02, 0.035, 0.075);
    float glowBoost = 0.48 + uEnergy * 0.45 + uClimax * 0.25 * uFeastIntensity;

    vec3 bodyCol = darkBody * (0.45 + 0.78 * diff)
      + uPrimaryColor * (0.56 * fresnel * glowBoost + 0.20 * spec);
    vec3 trimCol = uSecondaryColor * (0.42 + 0.40 * diff + 0.42 * fresnel + 0.20 * uEnergy);

    vec3 col = mix(bodyCol, trimCol, vPartTag);
    col += mix(uSecondaryColor, vec3(0.95, 0.98, 1.0), 0.3) * vein * (0.28 + uEnergy * 0.42) * (0.45 + 0.55 * uFeastIntensity);

    // Soft shoulder tone-compression so realm cores stay saturated & sculpted
    col = col / (vec3(1.0) + col * 0.32);

    float camDist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-(uFogDensity * camDist) * (uFogDensity * camDist));
    col = mix(col, uFogColor, clamp(fogF * 0.72, 0.0, 0.88));

    float alpha = clamp(mix(0.84 + 0.14 * fresnel, 0.94 + 0.05 * fresnel, vPartTag), 0.78, 0.98);
    gl_FragColor = vec4(col, alpha);
  }
`;

const REALM_PLAZA_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const REALM_PLAZA_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uEnergy;
  uniform float uFeastIntensity;
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float ang = atan(p.y, p.x);
    float outerRing = exp(-pow((r - 0.94) * 30.0, 2.0));
    float midRing = exp(-pow((r - 0.64) * 26.0, 2.0));
    float innerRing = exp(-pow((r - 0.34) * 24.0, 2.0));
    float spokes = pow(clamp(cos(ang * 12.0 + uTime * 0.16) * 0.5 + 0.5, 0.0, 1.0), 10.0)
      * smoothstep(0.32, 0.38, r) * (1.0 - smoothstep(0.88, 0.95, r));
    float radialPulse = exp(-pow(fract(r * 2.5 - uTime * 0.2) - 0.5, 2.0) * 22.0);
    float edgeSoft = 1.0 - smoothstep(0.90, 1.0, r);

    // Deep obsidian floor plate with crisp inlaid luminous rings (zero center whiteout)
    float pattern = (outerRing * 1.0 + midRing * 0.68 + innerRing * 0.55 + spokes * 0.38 + radialPulse * 0.20) * edgeSoft;
    vec3 darkFloor = uPrimaryColor * 0.12 + vec3(0.02, 0.04, 0.09);
    vec3 lineCol = mix(uPrimaryColor, uSecondaryColor, clamp(outerRing + spokes * 0.45, 0.0, 1.0));
    vec3 col = darkFloor + lineCol * pattern * (0.65 + uEnergy * 0.45);
    col = col / (vec3(1.0) + col * 0.25);

    float camDist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-(uFogDensity * camDist) * (uFogDensity * camDist));
    col = mix(col, uFogColor, clamp(fogF * 0.72, 0.0, 0.88));

    float alpha = clamp((0.68 + pattern * 0.28) * edgeSoft, 0.0, 0.94);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

function prepPart(raw: THREE.BufferGeometry, tag: number): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  // Strip uv so mergeGeometries never fails on mismatched attributes
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  const count = g.getAttribute('position').count;
  const tags = new Float32Array(count);
  tags.fill(tag);
  g.setAttribute('aPartTag', new THREE.BufferAttribute(tags, 1));
  raw.dispose();
  return g;
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge MusicalRealm monument geometry');
  }
  merged.computeBoundingSphere();
  return merged;
}

/** 1. Baroque Clockwork Fugue Cathedral (210m interlocking musical gear-wheels + organ spires) */
function buildBaroqueClockworkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Grand gothic base plinth
  const plinth = new THREE.CylinderGeometry(36, 46, 10, 12);
  plinth.translate(0, 5, 0);
  parts.push(prepPart(plinth, 0));

  // 4 towering cathedral counterpoint pillars
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const pil = new THREE.CylinderGeometry(3.4, 5.2, 165, 8);
    pil.translate(Math.cos(a) * 34, 86, Math.sin(a) * 34);
    parts.push(prepPart(pil, 0));

    const spire = new THREE.ConeGeometry(5.5, 38, 6);
    spire.translate(Math.cos(a) * 34, 186, Math.sin(a) * 34);
    parts.push(prepPart(spire, 1));
  }

  // Central monumental golden fugue gear-wheel (vertical facing center piano)
  const mainRim = new THREE.TorusGeometry(46, 3.6, 10, 36);
  mainRim.translate(0, 106, 0);
  parts.push(prepPart(mainRim, 1));

  const innerRim = new THREE.TorusGeometry(24, 2.4, 8, 24);
  innerRim.translate(0, 106, 0);
  parts.push(prepPart(innerRim, 0));

  // 16 gear teeth & 8 spokes on the colossal clockwork wheel
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const tooth = new THREE.BoxGeometry(5.5, 11, 5.5);
    tooth.rotateZ(a);
    tooth.translate(Math.cos(a) * 52, 106 + Math.sin(a) * 52, 0);
    parts.push(prepPart(tooth, 1));
    if (i % 2 === 0) {
      const spoke = new THREE.CylinderGeometry(1.4, 1.4, 92, 6);
      spoke.rotateZ(a);
      spoke.translate(0, 106, 0);
      parts.push(prepPart(spoke, 1));
    }
  }

  // Secondary 3:2 ratio gear-wheels flanking left and right
  for (const side of [-1, 1]) {
    const subGear = new THREE.TorusGeometry(26, 2.4, 8, 24);
    subGear.translate(side * 58, 64, 12);
    parts.push(prepPart(subGear, 1));
    for (let t = 0; t < 10; t++) {
      const a = (t / 10) * Math.PI * 2;
      const tooth = new THREE.BoxGeometry(4, 7.5, 4);
      tooth.rotateZ(a);
      tooth.translate(side * 58 + Math.cos(a) * 30, 64 + Math.sin(a) * 30, 12);
      parts.push(prepPart(tooth, 0));
    }
  }

  // Crown finial spire at 210m
  const crown = new THREE.OctahedronGeometry(14, 0);
  crown.scale(1, 2.1, 1);
  crown.translate(0, 186, 0);
  parts.push(prepPart(crown, 1));

  return mergeParts(parts);
}

/** 2. Circle of Fifths Polyhedral Citadel (12 tonal obelisks + golden chord arches + icosahedron) */
function buildCircleOfFifthsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const ringR = 72;

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = Math.sin(a) * ringR;
    const z = Math.cos(a) * ringR;
    const h = 68 + (i % 3) * 20;

    const obelisk = new THREE.CylinderGeometry(2.6, 5.2, h, 6);
    obelisk.translate(x, h * 0.5 + 2, z);
    parts.push(prepPart(obelisk, 0));

    const tip = new THREE.ConeGeometry(4.4, 16, 6);
    tip.translate(x, h + 10, z);
    parts.push(prepPart(tip, 1));

    // Harmonic chord arch connecting each obelisk to the next (step of fifth)
    const nextA = ((i + 1) / 12) * Math.PI * 2;
    const nx = Math.sin(nextA) * ringR;
    const nz = Math.cos(nextA) * ringR;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(x, h * 0.85, z),
      new THREE.Vector3((x + nx) * 0.55, h + 28, (z + nz) * 0.55),
      new THREE.Vector3(nx, 68 + ((i + 1) % 3) * 20, nz),
    );
    parts.push(prepPart(new THREE.TubeGeometry(curve, 12, 1.15, 6, false), 1));
  }

  // Central levitating harmonic icosahedron resonator
  const core = new THREE.IcosahedronGeometry(26, 0);
  core.translate(0, 108, 0);
  parts.push(prepPart(core, 1));

  const orbitHalo = new THREE.TorusGeometry(42, 1.8, 8, 36);
  orbitHalo.rotateX(Math.PI * 0.35);
  orbitHalo.translate(0, 108, 0);
  parts.push(prepPart(orbitHalo, 0));

  return mergeParts(parts);
}

/** 3. Pentatonic Spirit Bamboo & Guqin Grove (Luminous jade flute spires + curved moon-gate) */
function buildPentatonicBambooGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // 18 soaring bamboo flute-spires in an organic semicircle grove
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const rad = 28 + (i % 3) * 24;
    const x = Math.sin(a) * rad;
    const z = Math.cos(a) * rad;
    const h = 65 + (i % 5) * 19;

    const stalk = new THREE.CylinderGeometry(2.1, 3.2, h, 8);
    stalk.rotateZ(Math.sin(i * 1.7) * 0.08);
    stalk.translate(x, h * 0.5, z);
    parts.push(prepPart(stalk, 0));

    // Glowing bamboo flute nodes along stalk
    for (let k = 1; k <= 3; k++) {
      const ring = new THREE.TorusGeometry(3.1, 0.75, 6, 12);
      ring.rotateX(Math.PI * 0.5);
      ring.translate(x, (h * k) / 4, z);
      parts.push(prepPart(ring, 1));
    }
  }

  // Grand Eastern Moon-Gate Arch framing the central Guqin resonance altar
  const moonGate = new THREE.TorusGeometry(44, 3.2, 10, 36, Math.PI * 1.35);
  moonGate.rotateZ(-Math.PI * 0.175);
  moonGate.translate(0, 48, 0);
  parts.push(prepPart(moonGate, 1));

  // Sweeping floating Guqin resonance bridge suspended inside the moon gate
  const guqin = new THREE.BoxGeometry(64, 3.2, 14);
  guqin.translate(0, 16, 0);
  parts.push(prepPart(guqin, 0));

  return mergeParts(parts);
}

/** 4. Polyrhythm Drum Crater & Sonic Rings (Concentric pulsing drum rings + levitating gongs) */
function buildPolyrhythmCraterGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // 3 stepped concentric amphitheater drum tiers
  const radii = [82, 56, 32];
  const heights = [12, 22, 34];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.TorusGeometry(radii[i], 3.8, 10, 36);
    ring.rotateX(Math.PI * 0.5);
    ring.translate(0, heights[i], 0);
    parts.push(prepPart(ring, i % 2));
  }

  // 8 soaring percussion totem columns with levitating sonic discs
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = Math.sin(a) * 68;
    const z = Math.cos(a) * 68;
    const col = new THREE.CylinderGeometry(2.8, 4.4, 92 + (i % 2) * 26, 8);
    col.translate(x, 48, z);
    parts.push(prepPart(col, 0));

    const gong = new THREE.CylinderGeometry(13, 13, 2.2, 20);
    gong.rotateX(Math.PI * 0.5);
    gong.rotateY(a);
    gong.translate(x * 0.85, 86 + (i % 2) * 18, z * 0.85);
    parts.push(prepPart(gong, 1));
  }

  // Central levitating colossal cosmic kettle-drum beacon
  const coreDrum = new THREE.SphereGeometry(22, 16, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55);
  coreDrum.translate(0, 56, 0);
  parts.push(prepPart(coreDrum, 1));

  return mergeParts(parts);
}

/** 5. Quantum Synthwave & Cymatics Island (Hexagonal prism terraces + holographic waveform pyramid) */
function buildQuantumCymaticsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Stepped hexagonal prism terraces
  for (let tier = 0; tier < 3; tier++) {
    const hex = new THREE.CylinderGeometry(72 - tier * 18, 76 - tier * 18, 5.5, 6);
    hex.translate(0, tier * 6 + 3, 0);
    parts.push(prepPart(hex, 0));
  }

  // Colossal holographic synthwave pyramid frame
  const pyramid = new THREE.ConeGeometry(46, 118, 4);
  pyramid.rotateY(Math.PI * 0.25);
  pyramid.translate(0, 76, 0);
  parts.push(prepPart(pyramid, 0));

  // Twin orbiting synthwave sun rings slicing the pyramid
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.TorusGeometry(54 - i * 8, 1.8, 8, 32);
    ring.rotateX(Math.PI * 0.5);
    ring.translate(0, 48 + i * 24, 0);
    parts.push(prepPart(ring, 1));
  }

  // 12 surrounding hexagonal equalizer crystal totems
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const h = 34 + (i % 4) * 18;
    const prism = new THREE.CylinderGeometry(3.2, 3.2, h, 6);
    prism.translate(Math.sin(a) * 78, h * 0.5 + 2, Math.cos(a) * 78);
    parts.push(prepPart(prism, i % 2));
  }

  return mergeParts(parts);
}

/** 6. Ethereal Harp & Acoustic Wave Garden (Twin giant curved cathedral harps + optical laser strings) */
function buildEtherealHarpGardenGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    // Sweeping swan-neck harp arch
    const archCurve = new THREE.CubicBezierCurve3(
      new THREE.Vector3(side * 16, 4, 0),
      new THREE.Vector3(side * 68, 52, side * 12),
      new THREE.Vector3(side * 46, 152, -side * 14),
      new THREE.Vector3(side * 4, 166, 0),
    );
    parts.push(prepPart(new THREE.TubeGeometry(archCurve, 24, 3.6, 8, false), 0));

    // Straight luminous pillar
    const pillar = new THREE.CylinderGeometry(2.6, 4.2, 158, 8);
    pillar.translate(side * 18, 80, 0);
    parts.push(prepPart(pillar, 0));

    // 10 glowing optical harp strings
    for (let s = 0; s < 10; s++) {
      const t = (s + 1) / 11;
      const topPt = archCurve.getPoint(t);
      const strH = Math.max(8, topPt.y - 6);
      const str = new THREE.CylinderGeometry(0.42, 0.42, strH, 5);
      str.translate(topPt.x, 6 + strH * 0.5, topPt.z);
      parts.push(prepPart(str, 1));
    }
  }

  // Acoustic sine-wave ribbon floating around the base
  const wavePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    wavePts.push(new THREE.Vector3(Math.sin(a) * 68, 18 + Math.sin(a * 6) * 10, Math.cos(a) * 68));
  }
  const waveCurve = new THREE.CatmullRomCurve3(wavePts, true);
  parts.push(prepPart(new THREE.TubeGeometry(waveCurve, 48, 1.5, 6, true), 1));

  return mergeParts(parts);
}

/** 7. Cosmic Vinyl & Neon Jazz Metropolis (190m rotating vinyl record plaza + glowing tonearm skybridge) */
function buildCosmicVinylJazzGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Colossal floating vinyl record disc (radius = 86m -> 172m wide!)
  const disc = new THREE.CylinderGeometry(86, 88, 3.8, 48);
  disc.translate(0, 6, 0);
  parts.push(prepPart(disc, 0));

  // Grooved concentric neon rings on vinyl surface
  for (const r of [76, 62, 48, 34]) {
    const groove = new THREE.TorusGeometry(r, 0.9, 6, 48);
    groove.rotateX(Math.PI * 0.5);
    groove.translate(0, 8.6, 0);
    parts.push(prepPart(groove, 1));
  }

  // Central spindle lighthouse tower
  const spindle = new THREE.CylinderGeometry(6, 12, 82, 12);
  spindle.translate(0, 44, 0);
  parts.push(prepPart(spindle, 1));

  // Sweeping giant tonearm skybridge arching across the vinyl!
  const tonePivot = new THREE.CylinderGeometry(11, 14, 52, 12);
  tonePivot.translate(76, 28, -42);
  parts.push(prepPart(tonePivot, 0));

  const armCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(76, 54, -42),
    new THREE.Vector3(48, 86, 18),
    new THREE.Vector3(16, 46, 56),
  );
  parts.push(prepPart(new THREE.TubeGeometry(armCurve, 20, 3.2, 8, false), 1));

  // Jazz stylus glowing crystal head
  const head = new THREE.BoxGeometry(14, 9, 22);
  head.translate(16, 44, 58);
  parts.push(prepPart(head, 1));

  return mergeParts(parts);
}

/** 8. Nocturne Moonlit Observatory (180m crescent moon monument + suspended silver chimes) */
function buildNocturneObservatoryGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Giant sculpted Crescent Moon framing the night nebula
  const outerMoon = new THREE.TorusGeometry(62, 7.5, 12, 42, Math.PI * 1.42);
  outerMoon.rotateZ(Math.PI * 0.28);
  outerMoon.translate(0, 96, 0);
  parts.push(prepPart(outerMoon, 1));

  // Observatory dome steps
  const base = new THREE.CylinderGeometry(44, 56, 8, 24);
  base.translate(0, 4, 0);
  parts.push(prepPart(base, 0));

  // Twin astrolabe meridian rings encircling the crescent
  for (let i = 0; i < 2; i++) {
    const ring = new THREE.TorusGeometry(78 + i * 10, 1.9, 8, 42);
    ring.rotateY(i * Math.PI * 0.45);
    ring.rotateX(0.32 * (i === 0 ? 1 : -1));
    ring.translate(0, 96, 0);
    parts.push(prepPart(ring, 0));
  }

  // 7 hanging silver nocturne pendulum chimes
  for (let i = -3; i <= 3; i++) {
    const x = i * 14;
    const h = 42 + (3 - Math.abs(i)) * 12;
    const chime = new THREE.CylinderGeometry(1.1, 1.1, h, 8);
    chime.translate(x, 82 - h * 0.3, 0);
    parts.push(prepPart(chime, 1));

    const bob = new THREE.OctahedronGeometry(3.2, 0);
    bob.translate(x, 82 - h * 0.8, 0);
    parts.push(prepPart(bob, 1));
  }

  return mergeParts(parts);
}

function buildRealmMonumentGeometry(id: MusicalRealmId): THREE.BufferGeometry {
  switch (id) {
    case 'baroque-clockwork':
      return buildBaroqueClockworkGeometry();
    case 'circle-of-fifths':
      return buildCircleOfFifthsGeometry();
    case 'pentatonic-bamboo':
      return buildPentatonicBambooGeometry();
    case 'polyrhythm-crater':
      return buildPolyrhythmCraterGeometry();
    case 'quantum-cymatics':
      return buildQuantumCymaticsGeometry();
    case 'ethereal-harp-garden':
      return buildEtherealHarpGardenGeometry();
    case 'cosmic-vinyl-jazz':
      return buildCosmicVinylJazzGeometry();
    case 'nocturne-observatory':
      return buildNocturneObservatoryGeometry();
  }
}

interface RealmInstance {
  spec: MusicalRealmSpec;
  worldX: number;
  worldZ: number;
  monumentMesh: THREE.Mesh;
  monumentMat: THREE.ShaderMaterial;
  plazaMesh: THREE.Mesh;
  plazaMat: THREE.ShaderMaterial;
  baseRotY: number;
}

/**
 * Builds the 3.6km Grand Musical World:
 * - 8 distinct Creative Musical Theme Realms (145m..210m monuments + 150m+ luminous listening plazas)
 * - 8 Radiant Musical-Staff Skyway Bridges connecting the central piano sanctuary to every realm
 * - 36 Floating Mirror-Lake Listening Pavilions scattered across open waters for 1,200+ explorers
 */
export class MusicalThemeRealmsSystem {
  readonly group = new THREE.Group();
  private readonly realms: RealmInstance[] = [];
  private readonly bridgeMat: THREE.MeshBasicMaterial;
  private readonly pavilionMat: THREE.MeshBasicMaterial;
  private deckMat: THREE.ShaderMaterial | null = null;
  private readonly disposables: Array<{ dispose(): void }> = [];

  constructor(moodColors: LiveMoodColors, initialFogDensity: number) {
    this.group.name = 'MusicalThemeRealms3600m';

    // 1. Build all 8 Creative Musical Theme Realms
    for (const spec of MUSICAL_THEME_REALMS) {
      const { x, z } = getMusicalRealmWorldPosition(spec);
      const baseRotY = Math.atan2(-x, -z); // Face inward toward the central 202m Grand Piano

      const geo = buildRealmMonumentGeometry(spec.id);
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uEnergy: { value: 0.2 },
          uClimax: { value: 0 },
          uPhase: { value: spec.index * 0.91 },
          uFeastIntensity: { value: 1.0 },
          uPrimaryColor: { value: new THREE.Color(spec.primaryHex) },
          uSecondaryColor: { value: new THREE.Color(spec.secondaryHex) },
          uFogColor: { value: moodColors.fog.clone() },
          uFogDensity: { value: initialFogDensity },
        },
        vertexShader: REALM_MONUMENT_VERTEX_SHADER,
        fragmentShader: REALM_MONUMENT_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: true,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
      });

      const monumentMesh = new THREE.Mesh(geo, mat);
      monumentMesh.name = `MusicalRealm_${spec.id}`;
      monumentMesh.position.set(x, 0.5, z);
      monumentMesh.rotation.y = baseRotY;
      monumentMesh.raycast = () => {};
      this.group.add(monumentMesh);

      // Massive sculpted obsidian-and-light Mirror-Lake Plaza disc (radius 150m..165m) beneath each realm
      const plazaGeo = new THREE.CircleGeometry(spec.plazaRadius, 56);
      plazaGeo.rotateX(-Math.PI * 0.5);
      const plazaMat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uEnergy: { value: 0.25 },
          uFeastIntensity: { value: 1.0 },
          uPrimaryColor: { value: new THREE.Color(spec.primaryHex) },
          uSecondaryColor: { value: new THREE.Color(spec.secondaryHex) },
          uFogColor: { value: moodColors.fog.clone() },
          uFogDensity: { value: initialFogDensity },
        },
        vertexShader: REALM_PLAZA_VERTEX_SHADER,
        fragmentShader: REALM_PLAZA_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
      });

      const plazaMesh = new THREE.Mesh(plazaGeo, plazaMat);
      plazaMesh.name = `MusicalRealmPlaza_${spec.id}`;
      plazaMesh.position.set(x, 0.36, z);
      plazaMesh.raycast = () => {};
      this.group.add(plazaMesh);

      this.disposables.push(geo, mat, plazaGeo, plazaMat);
      this.realms.push({
        spec,
        worldX: x,
        worldZ: z,
        monumentMesh,
        monumentMat: mat,
        plazaMesh,
        plazaMat,
        baseRotY,
      });
    }

    // 2. Build Wide Obsidian-Crystal Radial Promenades + 2 Grand 360Â° Ring Boulevards + Arpeggio Arches!
    const deckParts: THREE.BufferGeometry[] = [];
    const glowTrimParts: THREE.BufferGeometry[] = [];

    const pushClean = (list: THREE.BufferGeometry[], raw: THREE.BufferGeometry) => {
      const g = raw.index ? raw.toNonIndexed() : raw;
      if (g.getAttribute('uv')) g.deleteAttribute('uv');
      if (!g.getAttribute('normal')) g.computeVertexNormals();
      list.push(g);
    };

    // 2A. 8 Wide Solid Radial Promenade Bridges (24m wide deck + glowing outer rails + 6 sweeping Arpeggio Arches)
    for (const realm of this.realms) {
      const startR = 520;
      const endR = realm.spec.radius - realm.spec.plazaRadius * 0.88;
      const len = Math.max(80, endR - startR);
      const midR = (startR + endR) * 0.5;
      const mx = Math.sin(realm.spec.angleRad) * midR;
      const mz = Math.cos(realm.spec.angleRad) * midR;

      // Solid dark-obsidian main promenade deck (eliminates thin dashed aliasing!)
      const deck = new THREE.BoxGeometry(24.0, 1.1, len);
      deck.rotateY(realm.spec.angleRad);
      deck.translate(mx, 0.45, mz);
      pushClean(deckParts, deck);

      // Twin crisp luminous edge-trim curbs flanking the 24m boulevard
      for (const side of [-1, 1]) {
        const curb = new THREE.BoxGeometry(1.5, 0.58, len);
        curb.translate(side * 12.2, 1.05, 0);
        curb.rotateY(realm.spec.angleRad);
        curb.translate(mx, 0, mz);
        pushClean(glowTrimParts, curb);
      }

      // 6 Sculpted Arpeggio Arch Gateways spanning over each radial bridge (rising & falling like musical intervals)
      const archCount = 6;
      for (let a = 0; a < archCount; a++) {
        const frac = (a + 0.5) / archCount;
        const rPos = startR + frac * len;
        const ax = Math.sin(realm.spec.angleRad) * rPos;
        const az = Math.cos(realm.spec.angleRad) * rPos;
        const archH = 18 + (a % 2) * 9;
        const arch = new THREE.TorusGeometry(archH, 0.95, 6, 20, Math.PI);
        arch.rotateY(realm.spec.angleRad);
        arch.translate(ax, 1.0, az);
        pushClean(glowTrimParts, arch);
      }
    }

    // 2B. Two Grand 360Â° Concentric Ring Boulevards linking all 8 Realms & 8 Mid-Ground Sanctuaries!
    // Inner Ring (r = 1120m) connects the 8 mid-ground sound sanctuaries; Outer Ring (r = 1920m) links all 8 realms!
    const ringConfigs = [
      { radius: 1120, width: 18, archCount: 24, archH: 18 },
      { radius: 1920, width: 22, archCount: 32, archH: 24 },
    ];
    for (const rc of ringConfigs) {
      const segs = 128;
      const ringDeck = new THREE.RingGeometry(rc.radius - rc.width * 0.5, rc.radius + rc.width * 0.5, segs);
      ringDeck.rotateX(-Math.PI * 0.5);
      ringDeck.translate(0, 0.58, 0);
      pushClean(deckParts, ringDeck);

      // Luminous inner & outer rails along the 360Â° ring boulevard
      for (const edgeOffset of [-rc.width * 0.52, rc.width * 0.52]) {
        const rail = new THREE.TorusGeometry(rc.radius + edgeOffset, 0.72, 6, segs);
        rail.rotateX(Math.PI * 0.5);
        rail.translate(0, 0.95, 0);
        pushClean(glowTrimParts, rail);
      }

      // Rhythmic Arpeggio Gateway Arches distributed evenly around the 360Â° boulevard
      for (let i = 0; i < rc.archCount; i++) {
        const ang = ((i + 0.5) / rc.archCount) * Math.PI * 2;
        const arch = new THREE.TorusGeometry(rc.archH, 0.85, 6, 18, Math.PI);
        // Orient arch perpendicular to the ring tangent so walkers pass directly underneath!
        arch.rotateY(ang + Math.PI * 0.5);
        arch.translate(Math.sin(ang) * rc.radius, 0.9, Math.cos(ang) * rc.radius);
        pushClean(glowTrimParts, arch);
      }
    }

    const mergedDecks = mergeGeometries(deckParts, false);
    for (const d of deckParts) d.dispose();
    const deckMat = new THREE.ShaderMaterial({
      vertexShader: REACTIVE_BRIDGE_VERTEX_SHADER,
      fragmentShader: REACTIVE_BRIDGE_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uFocusPos: { value: new THREE.Vector3(0, 0, 160) },
        uPrimaryColor: { value: moodColors.leftPrimary.clone() },
        uSecondaryColor: { value: moodColors.rightPrimary.clone() },
        uGoldColor: { value: moodColors.accentMetal.clone() },
        uFogColor: { value: moodColors.fog.clone() },
        uFogDensity: { value: initialFogDensity },
      },
      transparent: true,
      depthWrite: true,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    });
    this.deckMat = deckMat;
    if (mergedDecks) {
      mergedDecks.computeBoundingSphere();
      const decksMesh = new THREE.Mesh(mergedDecks, deckMat);
      decksMesh.name = 'GrandObsidianPromenadeDecks';
      decksMesh.raycast = () => {};
      this.group.add(decksMesh);
      this.disposables.push(mergedDecks, deckMat);
    }

    const mergedTrims = mergeGeometries(glowTrimParts, false);
    for (const t of glowTrimParts) t.dispose();
    this.bridgeMat = new THREE.MeshBasicMaterial({
      color: moodColors.ripple.clone(),
      transparent: true,
      opacity: 0.58,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    if (mergedTrims) {
      mergedTrims.computeBoundingSphere();
      const bridgesMesh = new THREE.Mesh(mergedTrims, this.bridgeMat);
      bridgesMesh.name = 'MusicalStaffSkywayBridges';
      bridgesMesh.raycast = () => {};
      this.group.add(bridgesMesh);
      this.disposables.push(mergedTrims, this.bridgeMat);
    }

    // 3. Build 36 Sculpted Floating Listening Pavilions (wider dark-crystal rings + lanterns)
    const pavGeo = new THREE.TorusGeometry(18, 1.6, 8, 28);
    pavGeo.rotateX(Math.PI * 0.5);
    this.pavilionMat = new THREE.MeshBasicMaterial({
      color: moodColors.rightPrimary.clone(),
      transparent: true,
      opacity: 0.52,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    const pavInst = new THREE.InstancedMesh(pavGeo, this.pavilionMat, 36);
    pavInst.name = 'FloatingListeningPavilions36';
    pavInst.raycast = () => {};
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    for (let i = 0; i < 36; i++) {
      const ring = i < 16 ? 0 : 1;
      const countInRing = ring === 0 ? 16 : 20;
      const idx = ring === 0 ? i : i - 16;
      const ang = ((idx + 0.5) / countInRing) * Math.PI * 2;
      const rad = ring === 0 ? 960 + (idx % 2) * 110 : 2280 + (idx % 3) * 120;
      p.set(Math.sin(ang) * rad, 0.55, Math.cos(ang) * rad);
      s.setScalar(0.85 + (i % 4) * 0.28);
      m.compose(p, q, s);
      pavInst.setMatrixAt(i, m);
    }
    pavInst.instanceMatrix.needsUpdate = true;
    pavInst.computeBoundingSphere();
    this.group.add(pavInst);
    this.disposables.push(pavGeo, this.pavilionMat);
  }

  getRealmCount(): number {
    return this.realms.length;
  }

  getCameraPoseForRealm(
    realmId: MusicalRealmId,
  ): { position: [number, number, number]; lookAt: [number, number, number]; moodId: MusicalRealmSpec['moodId'] } | null {
    const r = this.realms.find((item) => item.spec.id === realmId);
    if (!r) return null;

    // Position camera gracefully on the inward-side 3/4 plaza deck looking toward the colossal monument
    const inwardX = -r.worldX;
    const inwardZ = -r.worldZ;
    const len = Math.max(0.001, Math.hypot(inwardX, inwardZ));
    const nx = inwardX / len;
    const nz = inwardZ / len;
    const sideX = -nz;
    const sideZ = nx;

    const camDist = r.spec.plazaRadius * 1.48;
    const camX = r.worldX + nx * camDist * 0.88 + sideX * camDist * 0.38;
    const camZ = r.worldZ + nz * camDist * 0.88 + sideZ * camDist * 0.38;
    const camY = Math.max(46, r.spec.monumentHeight * 0.34);
    const lookY = r.spec.monumentHeight * 0.42;

    return {
      position: [camX, camY, camZ],
      lookAt: [r.worldX, lookY, r.worldZ],
      moodId: r.spec.moodId,
    };
  }

  update(
    elapsed: number,
    moodColors: LiveMoodColors,
    energy: MusicEnergySnapshot,
    fogDensity: number,
    feastIntensity = 1.0,
    focusPos?: THREE.Vector3,
  ): void {
    this.bridgeMat.color.copy(moodColors.ripple);
    this.bridgeMat.opacity = (0.28 + 0.24 * energy.climax) * (0.55 + 0.45 * feastIntensity);
    this.pavilionMat.color.copy(moodColors.rightPrimary);
    this.pavilionMat.opacity = (0.32 + 0.25 * energy.mid) * (0.55 + 0.45 * feastIntensity);

    if (this.deckMat) {
      const du = this.deckMat.uniforms;
      du.uTime.value = elapsed;
      du.uEnergy.value = Math.min(1, energy.bass * 0.4 + energy.mid * 0.35 + energy.climax * 0.35);
      du.uPrimaryColor.value.copy(moodColors.leftPrimary);
      du.uSecondaryColor.value.copy(moodColors.rightPrimary);
      du.uGoldColor.value.copy(moodColors.accentMetal);
      du.uFogColor.value.copy(moodColors.fog);
      du.uFogDensity.value = fogDensity;
      if (focusPos) du.uFocusPos.value.copy(focusPos);
    }

    for (let i = 0; i < this.realms.length; i++) {
      const r = this.realms[i];
      const bandE =
        i % 3 === 0 ? energy.bass : i % 3 === 1 ? energy.mid : energy.treble;
      const e = Math.min(1.2, bandE * 0.85 + energy.climax * 0.4);

      const u = r.monumentMat.uniforms;
      u.uTime.value = elapsed;
      u.uEnergy.value = e;
      u.uClimax.value = energy.climax;
      u.uFeastIntensity.value = feastIntensity;
      u.uFogColor.value.copy(moodColors.fog);
      u.uFogDensity.value = fogDensity;

      const pu = r.plazaMat.uniforms;
      pu.uTime.value = elapsed;
      pu.uEnergy.value = e;
      pu.uFeastIntensity.value = feastIntensity;
      pu.uFogColor.value.copy(moodColors.fog);
      pu.uFogDensity.value = fogDensity;

      // Living architectural motion tailored to each musical theme
      if (r.spec.id === 'cosmic-vinyl-jazz') {
        // Giant vinyl record plaza spins continuously like a 33-RPM cosmic turntable!
        r.monumentMesh.rotation.y = r.baseRotY + elapsed * (0.14 + energy.mid * 0.08);
      } else if (r.spec.id === 'circle-of-fifths' || r.spec.id === 'quantum-cymatics') {
        r.monumentMesh.rotation.y = r.baseRotY + elapsed * 0.045;
      } else {
        r.monumentMesh.rotation.y = r.baseRotY + Math.sin(elapsed * 0.2 + i) * 0.05;
      }
      r.monumentMesh.position.y = 0.5 + Math.sin(elapsed * 0.65 + i * 1.1) * (1.2 + e * 2.2);
    }
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
    this.realms.length = 0;
  }
}
