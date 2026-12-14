import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../framework/math';
import { PIANO_DIMENSIONS } from './PianoKeyboardLayout';
import type { LiveMoodColors } from './PianoMoods';
import type { MusicEnergySnapshot } from './PianoMusicEngine';
import {
  ACTIVE_SPIRIT_CROWD_COUNT,
  getMusicalRealmWorldPosition,
  MUSICAL_THEME_REALMS,
} from './musicalRealmsCatalog';
import {
  getInstrumentWorldPosition,
  SYMPHONY_INSTRUMENTS,
} from './symphonyInstrumentsCatalog';

/**
 * Pure GPU-animated Instanced Shader for 1,280 human-scale (1.68m) Spirit Festival Participants:
 * - Zero CPU per-frame matrix updates -> locked 60 FPS across the entire 3.6km musical world
 * - Smooth organic wandering + directional facing + musical beat bounce + climax levitation
 * - Strictly 7-bit ASCII & ascending smoothstep(low, high, x) for Metal/ANGLE compliance
 */
const SPIRIT_CROWD_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aHomePos;
  attribute vec4 aWanderParams; // x = radius, y = speed, z = phase, w = scale
  attribute vec3 aSpiritColor;

  uniform float uTime;
  uniform float uBass;
  uniform float uClimax;

  varying vec3 vColor;
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying float vLocalY;

  void main() {
    vColor = aSpiritColor;
    vLocalY = position.y;

    float rad = aWanderParams.x;
    float spd = aWanderParams.y;
    float ph = aWanderParams.z;
    float sc = aWanderParams.w;

    // Organic Lissajous strolling path + velocity tangent for natural facing direction
    float t = uTime * spd + ph;
    float ox = sin(t) * rad;
    float oz = cos(t * 0.78 + ph * 0.5) * rad;
    float vx = cos(t) * rad * spd;
    float vz = -sin(t * 0.78 + ph * 0.5) * rad * spd * 0.78;
    float yaw = atan(vx, vz);

    // Gentle rhythmic footstep hop + joyful climax hover
    float stepHop = abs(sin(uTime * (2.6 + spd * 3.0) + ph)) * (0.14 + uBass * 0.16);
    float climaxFloat = uClimax * 0.45 * (0.5 + 0.5 * sin(uTime * 1.8 + ph));

    // Subtle cape sway driven by local height
    vec3 localP = position * sc;
    localP.z += sin(uTime * 4.2 + ph + position.y * 2.0) * 0.06 * (1.0 - clamp(position.y / 1.7, 0.0, 1.0));

    float cy = cos(yaw);
    float sy = sin(yaw);
    vec3 rotatedP = vec3(
      localP.x * cy + localP.z * sy,
      localP.y,
      -localP.x * sy + localP.z * cy
    );
    vec3 rotatedN = normalize(vec3(
      normal.x * cy + normal.z * sy,
      normal.y,
      -normal.x * sy + normal.z * cy
    ));

    vec3 worldCenter = aHomePos + vec3(ox, stepHop + climaxFloat, oz);
    vec3 worldP = worldCenter + rotatedP;
    vWorldPos = worldP;
    vNormalWorld = rotatedN;

    gl_Position = projectionMatrix * viewMatrix * vec4(worldP, 1.0);
  }
`;

const SPIRIT_CROWD_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uClimax;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vColor;
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying float vLocalY;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float NdotV = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - NdotV, 2.0);

    // Bright crown/head aura transitioning softly down the spirit cloak
    float crownGlow = smoothstep(0.95, 1.65, vLocalY);
    vec3 col = mix(vColor, vec3(0.98, 0.99, 1.0), crownGlow * 0.62 + fresnel * 0.35);
    col *= 0.85 + 0.75 * fresnel + uClimax * 0.45;

    float camDist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-(uFogDensity * camDist) * (uFogDensity * camDist));
    col = mix(col, uFogColor, clamp(fogF * 0.76, 0.0, 0.90));

    float alpha = clamp(0.66 + 0.30 * fresnel + crownGlow * 0.2, 0.35, 0.98);
    gl_FragColor = vec4(col, alpha);
  }
`;

const SPIRIT_LANTERN_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aHomePos;
  attribute vec4 aWanderParams;
  attribute vec3 aSpiritColor;

  uniform float uTime;
  uniform float uBass;
  uniform float uClimax;
  uniform float uFeastIntensity;

  varying vec3 vColor;
  varying vec3 vWorldPos;

  void main() {
    vColor = aSpiritColor;

    float rad = aWanderParams.x;
    float spd = aWanderParams.y;
    float ph = aWanderParams.z;
    float sc = aWanderParams.w;

    float t = uTime * spd + ph;
    float ox = sin(t) * rad;
    float oz = cos(t * 0.78 + ph * 0.5) * rad;
    float stepHop = abs(sin(uTime * (2.6 + spd * 3.0) + ph)) * (0.14 + uBass * 0.16);
    float climaxFloat = uClimax * 0.45 * (0.5 + 0.5 * sin(uTime * 1.8 + ph));

    // Orbiting spirit-lantern floating gently above each participant's shoulder
    vec3 orbitOffset = vec3(
      cos(uTime * 2.1 + ph) * 0.68,
      2.15 + sin(uTime * 3.2 + ph) * 0.22 + uClimax * 0.65,
      sin(uTime * 2.1 + ph) * 0.68
    );

    vec3 worldCenter = aHomePos + vec3(ox, stepHop + climaxFloat, oz) + orbitOffset;
    float camDist = length(cameraPosition - worldCenter);
    // Subtle perspective distance boost so 1,280 spirit lanterns glow like starry pilgrims from high aerial views!
    float aerialBoost = 1.0 + smoothstep(140.0, 1200.0, camDist) * 3.2;
    vec3 worldP = worldCenter + position * sc * (0.85 + uClimax * 0.45) * aerialBoost * (0.6 + 0.4 * uFeastIntensity);
    vWorldPos = worldP;

    gl_Position = projectionMatrix * viewMatrix * vec4(worldP, 1.0);
  }
`;

const SPIRIT_LANTERN_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uClimax;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vColor;
  varying vec3 vWorldPos;

  void main() {
    vec3 col = mix(vColor, vec3(1.0, 0.99, 0.95), 0.58) * (1.25 + uClimax * 0.85);
    float camDist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-(uFogDensity * camDist) * (uFogDensity * camDist));
    col = mix(col, uFogColor, clamp(fogF * 0.55, 0.0, 0.82));
    gl_FragColor = vec4(col, 0.88);
  }
`;

/** Composite 3-part 1.68m robed Spirit Attendee geometry (cloak + head + spirit halo collar). */
function buildSpiritAttendeeGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // 1. Flowing flared spirit cloak (grounded at y = 0..1.28m)
  const cloak = new THREE.ConeGeometry(0.36, 1.28, 7);
  cloak.translate(0, 0.64, 0);
  parts.push(cloak.index ? cloak.toNonIndexed() : cloak);

  // 2. Sculpted glowing head (y = 1.44m -> total height ~1.68m = height of 1 black key!)
  const head = new THREE.SphereGeometry(0.18, 8, 6);
  head.translate(0, 1.46, 0);
  parts.push(head.index ? head.toNonIndexed() : head);

  // 3. Delicate floating spirit shoulder ring
  const collar = new THREE.TorusGeometry(0.28, 0.035, 5, 10);
  collar.rotateX(Math.PI * 0.5);
  collar.translate(0, 1.18, 0);
  parts.push(collar.index ? collar.toNonIndexed() : collar);

  for (const p of parts) {
    if (p.getAttribute('uv')) p.deleteAttribute('uv');
    if (!p.getAttribute('normal')) p.computeVertexNormals();
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge SpiritAttendee geometry');
  }
  return merged;
}

/**
 * Renders 1,280 simultaneous human-scale (1.68m) Spirit Festival Participants & Glowing Lanterns
 * across the 3.6km Grand Musical World in just 2 GPU draw calls.
 */
export class SpiritFestivalCrowdSystem {
  readonly group = new THREE.Group();
  readonly participantCount = ACTIVE_SPIRIT_CROWD_COUNT;

  private readonly crowdMat: THREE.ShaderMaterial;
  private readonly lanternMat: THREE.ShaderMaterial;
  private readonly disposables: Array<{ dispose(): void }> = [];

  constructor(moodColors: LiveMoodColors, initialFogDensity: number) {
    this.group.name = 'SpiritFestivalCrowd1280';

    const rand = mulberry32(20261213);
    const count = this.participantCount;

    const homePositions = new Float32Array(count * 3);
    const wanderParams = new Float32Array(count * 4);
    const spiritColors = new Float32Array(count * 3);
    const tmpCol = new THREE.Color();

    const paletteHexes = [
      '#7DD3FC',
      '#BAE6FD',
      '#FDE68A',
      '#5EEAD4',
      '#C4B5FD',
      '#F9A8D4',
      '#A7F3D0',
      '#FCD34D',
    ];

    let cursor = 0;
    const writeAttendee = (
      x: number,
      y: number,
      z: number,
      wanderR: number,
      speed: number,
      hex: string,
    ) => {
      if (cursor >= count) return;
      const i3 = cursor * 3;
      const i4 = cursor * 4;
      homePositions[i3] = x;
      homePositions[i3 + 1] = y;
      homePositions[i3 + 2] = z;

      wanderParams[i4] = wanderR;
      wanderParams[i4 + 1] = speed;
      wanderParams[i4 + 2] = rand() * Math.PI * 2;
      wanderParams[i4 + 3] = 0.9 + rand() * 0.22; // Natural human height variety (~1.52m..1.88m)

      tmpCol.set(hex);
      spiritColors[i3] = tmpCol.r;
      spiritColors[i3 + 1] = tmpCol.g;
      spiritColors[i3 + 2] = tmpCol.b;
      cursor++;
    };

    // Zone A: 260 participants strolling along the titanic 202.2m piano keys & surrounding mirror apron
    for (let i = 0; i < 260; i++) {
      const onKeys = i < 150;
      const x = (rand() - 0.5) * (onKeys ? 188 : 260);
      const z = onKeys ? (rand() - 0.5) * 18 : 18 + rand() * 78;
      const y = onKeys ? PIANO_DIMENSIONS.IMPACT_Y : 0.22;
      writeAttendee(
        x,
        y,
        z,
        onKeys ? 2.5 + rand() * 4.5 : 4.0 + rand() * 9.0,
        0.14 + rand() * 0.16,
        paletteHexes[i % paletteHexes.length],
      );
    }

    // Zone B: 220 participants gathered in spacious listening arcs beneath the 40 colossal symphony instruments
    for (let i = 0; i < 220; i++) {
      const inst = SYMPHONY_INSTRUMENTS[i % SYMPHONY_INSTRUMENTS.length];
      const base = getInstrumentWorldPosition(inst);
      const ang = rand() * Math.PI * 2;
      const dist = 16 + rand() * 38;
      writeAttendee(
        base[0] + Math.sin(ang) * dist,
        0.25,
        base[2] + Math.cos(ang) * dist,
        4.0 + rand() * 10.0,
        0.11 + rand() * 0.14,
        inst.spiritHex,
      );
    }

    // Zone C: 160 pilgrims streaming gracefully along the 8 Radiant Musical-Staff Skyway Bridges & 36 Pavilions
    for (let i = 0; i < 160; i++) {
      const realm = MUSICAL_THEME_REALMS[i % MUSICAL_THEME_REALMS.length];
      if (i < 112) {
        // Walking along the 8 radial musical-staff bridges
        const r = 540 + rand() * Math.max(120, realm.radius - realm.plazaRadius - 560);
        const lateral = (rand() - 0.5) * 16;
        const bx = Math.sin(realm.angleRad) * r - Math.cos(realm.angleRad) * lateral;
        const bz = Math.cos(realm.angleRad) * r + Math.sin(realm.angleRad) * lateral;
        writeAttendee(bx, 0.75, bz, 3.0 + rand() * 6.0, 0.16 + rand() * 0.16, realm.secondaryHex);
      } else {
        // Relaxing on the 36 floating mirror-lake listening pavilions
        const pavIdx = i - 112;
        const ang = ((pavIdx + 0.5) / 24) * Math.PI * 2;
        const rad = pavIdx % 2 === 0 ? 960 + (pavIdx % 4) * 36 : 2280 + (pavIdx % 3) * 115;
        writeAttendee(
          Math.sin(ang) * rad + (rand() - 0.5) * 12,
          0.55,
          Math.cos(ang) * rad + (rand() - 0.5) * 12,
          3.5 + rand() * 7.5,
          0.1 + rand() * 0.12,
          paletteHexes[pavIdx % paletteHexes.length],
        );
      }
    }

    // Zone D: Remaining 640 participants exploring across all 8 Creative Musical Theme Realms (~80 per massive plaza!)
    while (cursor < count) {
      const realm = MUSICAL_THEME_REALMS[cursor % MUSICAL_THEME_REALMS.length];
      const pos = getMusicalRealmWorldPosition(realm);
      const ang = rand() * Math.PI * 2;
      // Spread evenly from inner gathering circle out to the 160m scenic rim
      const dist = 24 + Math.sqrt(rand()) * (realm.plazaRadius * 0.88);
      writeAttendee(
        pos.x + Math.sin(ang) * dist,
        0.42,
        pos.z + Math.cos(ang) * dist,
        6.0 + rand() * 14.0,
        0.12 + rand() * 0.16,
        cursor % 2 === 0 ? realm.primaryHex : realm.secondaryHex,
      );
    }

    const homeAttr = new THREE.InstancedBufferAttribute(homePositions, 3);
    const wanderAttr = new THREE.InstancedBufferAttribute(wanderParams, 4);
    const colorAttr = new THREE.InstancedBufferAttribute(spiritColors, 3);

    // Draw Call 1: 1,280 Sculpted Spirit Participants
    const attendeeGeo = buildSpiritAttendeeGeometry();
    attendeeGeo.setAttribute('aHomePos', homeAttr);
    attendeeGeo.setAttribute('aWanderParams', wanderAttr);
    attendeeGeo.setAttribute('aSpiritColor', colorAttr);

    this.crowdMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uClimax: { value: 0 },
        uFogColor: { value: moodColors.fog.clone() },
        uFogDensity: { value: initialFogDensity },
      },
      vertexShader: SPIRIT_CROWD_VERTEX_SHADER,
      fragmentShader: SPIRIT_CROWD_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const crowdMesh = new THREE.InstancedMesh(attendeeGeo, this.crowdMat, count);
    crowdMesh.name = 'SpiritAttendeesInstanced1280';
    crowdMesh.frustumCulled = false;
    crowdMesh.raycast = () => {};
    const identity = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      crowdMesh.setMatrixAt(i, identity);
    }
    crowdMesh.instanceMatrix.needsUpdate = true;
    this.group.add(crowdMesh);

    // Draw Call 2: 1,280 Orbiting Spirit Lantern Orbs
    const lanternGeo = new THREE.OctahedronGeometry(0.18, 0);
    lanternGeo.setAttribute('aHomePos', homeAttr);
    lanternGeo.setAttribute('aWanderParams', wanderAttr);
    lanternGeo.setAttribute('aSpiritColor', colorAttr);

    this.lanternMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uClimax: { value: 0 },
        uFeastIntensity: { value: 1.0 },
        uFogColor: { value: moodColors.fog.clone() },
        uFogDensity: { value: initialFogDensity },
      },
      vertexShader: SPIRIT_LANTERN_VERTEX_SHADER,
      fragmentShader: SPIRIT_LANTERN_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const lanternMesh = new THREE.InstancedMesh(lanternGeo, this.lanternMat, count);
    lanternMesh.name = 'SpiritLanternsInstanced1280';
    lanternMesh.frustumCulled = false;
    lanternMesh.raycast = () => {};
    for (let i = 0; i < count; i++) {
      lanternMesh.setMatrixAt(i, identity);
    }
    lanternMesh.instanceMatrix.needsUpdate = true;
    this.group.add(lanternMesh);

    this.disposables.push(attendeeGeo, this.crowdMat, lanternGeo, this.lanternMat);
  }

  getParticipantCount(): number {
    return this.participantCount;
  }

  update(
    elapsed: number,
    moodColors: LiveMoodColors,
    energy: MusicEnergySnapshot,
    fogDensity: number,
    feastIntensity = 1.0,
  ): void {
    this.crowdMat.uniforms.uTime.value = elapsed;
    this.crowdMat.uniforms.uBass.value = energy.bass;
    this.crowdMat.uniforms.uClimax.value = energy.climax;
    this.crowdMat.uniforms.uFogColor.value.copy(moodColors.fog);
    this.crowdMat.uniforms.uFogDensity.value = fogDensity;

    this.lanternMat.uniforms.uTime.value = elapsed;
    this.lanternMat.uniforms.uBass.value = energy.bass;
    this.lanternMat.uniforms.uClimax.value = energy.climax;
    this.lanternMat.uniforms.uFeastIntensity.value = feastIntensity;
    this.lanternMat.uniforms.uFogColor.value.copy(moodColors.fog);
    this.lanternMat.uniforms.uFogDensity.value = fogDensity;
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}
