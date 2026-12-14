import * as THREE from 'three';
import { KEY_COUNT, KEY_LIST, KEY_MAP, PIANO_DIMENSIONS } from './PianoKeyboardLayout';
import type { LiveMoodColors } from './PianoMoods';
import type { MusicEnergySnapshot } from './PianoMusicEngine';

const MAX_SPARK_PARTICLES = 2400;
const MONOLITH_COUNT = 36;

const SPARK_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aLife;
  attribute vec3 aColor;

  varying float vLife;
  varying vec3 vColor;

  void main() {
    vLife = aLife;
    vColor = aColor;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float dist = max(1.0, -mvPos.z);
    gl_PointSize = clamp(aSize * (280.0 / dist) * smoothstep(0.0, 0.14, aLife) * (1.0 - smoothstep(0.65, 1.0, aLife)), 0.0, 42.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SPARK_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying float vLife;
  varying vec3 vColor;

  void main() {
    if (vLife <= 0.001 || vLife >= 1.0) discard;
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c) * 2.0;
    if (r > 1.0) discard;

    float core = exp(-r * r * 5.2);
    float halo = (1.0 - smoothstep(0.0, 1.0, r)) * 0.55;
    float fade = smoothstep(0.0, 0.08, vLife) * (1.0 - smoothstep(0.35, 1.0, vLife));

    // Born pure pearl-white, cooling gracefully into mood color as it ascends
    vec3 col = mix(vec3(0.98, 0.99, 1.0), vColor, smoothstep(0.05, 0.55, vLife));
    gl_FragColor = vec4(col * (core * 1.45 + halo), (core + halo) * fade);
  }
`;

const BEAM_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aBeamColor;
  attribute float aBeamIntensity;

  varying vec2 vUv;
  varying vec3 vBeamColor;
  varying float vIntensity;

  void main() {
    vUv = uv;
    vBeamColor = aBeamColor;
    vIntensity = aBeamIntensity;
    vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const BEAM_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  varying vec3 vBeamColor;
  varying float vIntensity;

  void main() {
    if (vIntensity <= 0.005) discard;
    float horiz = exp(-pow((vUv.x - 0.5) * 3.8, 2.0));
    float vert = smoothstep(0.0, 0.08, vUv.y) * pow(1.0 - vUv.y, 1.85);
    float alpha = horiz * vert * vIntensity * 0.52;
    vec3 col = mix(vBeamColor, vec3(0.95, 0.99, 1.0), (1.0 - smoothstep(0.0, 0.25, vUv.y)) * 0.45);
    gl_FragColor = vec4(col * (0.9 + 0.55 * vIntensity), alpha);
  }
`;

const STAVE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const STAVE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uClimax;
  uniform vec3 uLeftColor;
  uniform vec3 uRightColor;
  uniform vec3 uRippleColor;

  varying vec2 vUv;

  void main() {
    float endFade = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
    float pulse = 0.55 + 0.45 * sin(vUv.x * 26.0 - uTime * 2.2);
    float travelingSpark = pow(clamp(sin(vUv.x * 9.0 - uTime * 1.35) * 0.5 + 0.5, 0.0, 1.0), 6.0);
    vec3 col = mix(uLeftColor, uRightColor, vUv.x);
    col = mix(col, uRippleColor, travelingSpark * 0.72);
    float alpha = endFade * (0.14 + 0.18 * pulse + 0.32 * travelingSpark) * (0.55 + uClimax * 0.55);
    gl_FragColor = vec4(col * (0.85 + uClimax * 0.42 + travelingSpark * 0.5), alpha);
  }
`;

const MONOLITH_VERTEX_SHADER = /* glsl */ `
  attribute float aBandType;
  attribute float aBaseHeight;

  varying vec2 vUv;
  varying float vBandType;
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying float vLocalY;

  void main() {
    vUv = uv;
    vBandType = aBandType;
    vLocalY = position.y + 0.5;
    mat4 instModel = modelMatrix * instanceMatrix;
    vec4 worldPos = instModel * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(instModel) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const MONOLITH_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uBass;
  uniform float uMid;
  uniform float uTreble;
  uniform float uClimax;
  uniform vec3 uLeftColor;
  uniform vec3 uRightColor;
  uniform vec3 uRippleColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec2 vUv;
  varying float vBandType;
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying float vLocalY;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.4);

    // Select Bass / Mid / Treble energy channel
    float energy = vBandType < 0.5 ? uBass : (vBandType < 1.5 ? uMid : uTreble);
    vec3 bandCol = mix(uLeftColor, uRightColor, vBandType * 0.5);

    // Vertical organ-pipe inner luminance breathing from water base upward
    float innerPulse = exp(-pow((vLocalY - (0.25 + energy * 0.55)) * 2.6, 2.0));
    float tipFade = 1.0 - smoothstep(0.75, 1.0, vLocalY);
    float baseGlow = 1.0 - smoothstep(0.0, 0.22, vLocalY);

    vec3 col = bandCol * (0.14 + 0.32 * fresnel + 0.62 * innerPulse * (0.35 + energy + uClimax * 0.3));
    col += uRippleColor * (baseGlow * 0.28 + fresnel * 0.24 * (0.4 + energy));

    float camDist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-(uFogDensity * camDist) * (uFogDensity * camDist));
    col = mix(col, uFogColor, clamp(fogF * 0.82, 0.0, 0.9));

    float alpha = clamp((0.28 + 0.40 * fresnel + 0.26 * innerPulse) * (0.35 + 0.65 * tipFade), 0.0, 0.78);
    gl_FragColor = vec4(col, alpha);
  }
`;

interface MonolithDesc {
  x: number;
  z: number;
  baseHeight: number;
  radius: number;
  bandType: number; // 0 = bass, 1 = mid, 2 = treble
  phase: number;
}

const _mPos = new THREE.Vector3();
const _mQuat = new THREE.Quaternion();
const _mScale = new THREE.Vector3();
const _mMat = new THREE.Matrix4();

/**
 * 360° Living Audio-Visual Resonance Architecture:
 * 1. 1600-particle GPU Impact Sparks & Rising Water Droplets (zero-GC ring buffer)
 * 2. 88 Volumetric Rising Key Light Beams directly linked to each key's live glow
 * 3. 36 Audio-Reactive Celestial Crystal Organ Monolith Wings framing the distant mirror lake
 * 4. 3 Sweeping Glowing 5-Line Celestial Musical Staves curving across the night sky dome
 */
export class CelestialAtmosphereEffects {
  readonly group = new THREE.Group();

  // 1. GPU Impact Sparks pool
  private readonly sparkGeo: THREE.BufferGeometry;
  private readonly sparkMat: THREE.ShaderMaterial;
  private readonly sparkPositions = new Float32Array(MAX_SPARK_PARTICLES * 3);
  private readonly sparkVelocities = new Float32Array(MAX_SPARK_PARTICLES * 3);
  private readonly sparkColors = new Float32Array(MAX_SPARK_PARTICLES * 3);
  private readonly sparkSizes = new Float32Array(MAX_SPARK_PARTICLES);
  private readonly sparkAges = new Float32Array(MAX_SPARK_PARTICLES);
  private readonly sparkMaxAges = new Float32Array(MAX_SPARK_PARTICLES);
  private readonly sparkLifeNorm = new Float32Array(MAX_SPARK_PARTICLES);
  private nextSparkIdx = 0;

  // 2. 88 Volumetric Key Light Beams
  private readonly beamMesh: THREE.InstancedMesh;
  private readonly beamGeo: THREE.PlaneGeometry;
  private readonly beamMat: THREE.ShaderMaterial;
  private readonly beamColors = new Float32Array(KEY_COUNT * 3);
  private readonly beamIntensities = new Float32Array(KEY_COUNT);
  private readonly beamColorAttr: THREE.InstancedBufferAttribute;
  private readonly beamIntensityAttr: THREE.InstancedBufferAttribute;
  private readonly scratchGlows = new Float32Array(KEY_COUNT);
  private readonly scratchColors = new Float32Array(KEY_COUNT * 3);

  // 3. 360° Celestial Organ Monolith Wings
  private readonly monolithMesh: THREE.InstancedMesh;
  private readonly monolithGeo: THREE.CylinderGeometry;
  private readonly monolithMat: THREE.ShaderMaterial;
  private readonly monoliths: MonolithDesc[] = [];

  // 4. Glowing 5-Line Musical Staves in the Celestial Sky
  private readonly staveMat: THREE.ShaderMaterial;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  private rngSeed = 7712345;

  constructor(moodColors: LiveMoodColors, initialFogDensity = 0.0034) {
    this.group.name = 'CelestialAtmosphereEffects';

    // --- 1. GPU Impact Sparks Pool ---
    this.sparkLifeNorm.fill(1.0);
    this.sparkAges.fill(10.0);
    this.sparkMaxAges.fill(1.0);

    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    this.sparkGeo.setAttribute('aColor', new THREE.BufferAttribute(this.sparkColors, 3));
    this.sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(this.sparkSizes, 1));
    this.sparkGeo.setAttribute('aLife', new THREE.BufferAttribute(this.sparkLifeNorm, 1));

    this.sparkMat = new THREE.ShaderMaterial({
      vertexShader: SPARK_VERTEX_SHADER,
      fragmentShader: SPARK_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sparkPoints = new THREE.Points(this.sparkGeo, this.sparkMat);
    sparkPoints.name = 'GPUImpactSparks';
    sparkPoints.frustumCulled = false;
    sparkPoints.renderOrder = 7;
    this.group.add(sparkPoints);
    this.disposables.push(this.sparkGeo, this.sparkMat);

    // --- 2. 88 Volumetric Rising Key Light Beams ---
    this.beamGeo = new THREE.PlaneGeometry(1.0, 1.0);
    this.beamGeo.translate(0, 0.5, 0); // Base rests at y=0, rises upward to +1

    this.beamColorAttr = new THREE.InstancedBufferAttribute(this.beamColors, 3);
    this.beamIntensityAttr = new THREE.InstancedBufferAttribute(this.beamIntensities, 1);
    this.beamColorAttr.setUsage(THREE.DynamicDrawUsage);
    this.beamIntensityAttr.setUsage(THREE.DynamicDrawUsage);
    this.beamGeo.setAttribute('aBeamColor', this.beamColorAttr);
    this.beamGeo.setAttribute('aBeamIntensity', this.beamIntensityAttr);

    this.beamMat = new THREE.ShaderMaterial({
      vertexShader: BEAM_VERTEX_SHADER,
      fragmentShader: BEAM_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.beamMesh = new THREE.InstancedMesh(this.beamGeo, this.beamMat, KEY_COUNT);
    this.beamMesh.name = 'VolumetricKeyBeams';
    this.beamMesh.frustumCulled = false;
    this.beamMesh.renderOrder = 5;
    this.group.add(this.beamMesh);
    this.disposables.push(this.beamGeo, this.beamMat);

    // --- 3. 360° Celestial Organ Monolith Wings ---
    this.monolithGeo = new THREE.CylinderGeometry(0.62, 1.05, 1.0, 6);
    this.monolithGeo.translate(0, 0.5, 0); // Bottom-center pivot grounded flush on y = 0 lake!

    const bandTypes = new Float32Array(MONOLITH_COUNT);
    const baseHeights = new Float32Array(MONOLITH_COUNT);

    // Build two symmetrical colossal cathedral wing arcs framing the 360° Symphony Amphitheater
    for (let i = 0; i < MONOLITH_COUNT; i++) {
      const side = i < MONOLITH_COUNT / 2 ? -1 : 1;
      const idx = i % (MONOLITH_COUNT / 2);
      const t = idx / (MONOLITH_COUNT / 2 - 1);

      const angle = side * (0.16 + t * 1.52);
      const radius = 375 + Math.sin(t * Math.PI) * 58 + (idx % 2) * 22;
      const x = Math.sin(angle) * radius;
      const z = -Math.cos(angle) * radius - 35;

      const wingProfile = Math.sin(t * Math.PI * 0.92 + 0.18);
      const baseHeight = 46 + wingProfile * 118 + (idx % 3) * 14;
      const pipeRadius = 2.6 + (1 - t) * 1.9;
      const bandType = idx % 3;

      this.monoliths.push({
        x,
        z,
        baseHeight,
        radius: pipeRadius,
        bandType,
        phase: idx * 0.45 + (side > 0 ? 0 : 1.2),
      });
      bandTypes[i] = bandType;
      baseHeights[i] = baseHeight;
    }

    this.monolithGeo.setAttribute('aBandType', new THREE.InstancedBufferAttribute(bandTypes, 1));
    this.monolithGeo.setAttribute('aBaseHeight', new THREE.InstancedBufferAttribute(baseHeights, 1));

    this.monolithMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uClimax: { value: 0 },
        uLeftColor: { value: moodColors.leftPrimary.clone() },
        uRightColor: { value: moodColors.rightPrimary.clone() },
        uRippleColor: { value: moodColors.ripple.clone() },
        uFogColor: { value: moodColors.fog.clone() },
        uFogDensity: { value: initialFogDensity },
      },
      vertexShader: MONOLITH_VERTEX_SHADER,
      fragmentShader: MONOLITH_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    });

    this.monolithMesh = new THREE.InstancedMesh(this.monolithGeo, this.monolithMat, MONOLITH_COUNT);
    this.monolithMesh.name = 'CelestialOrganMonoliths';
    this.monolithMesh.frustumCulled = false;
    this.monolithMesh.renderOrder = 1;
    this.group.add(this.monolithMesh);
    this.disposables.push(this.monolithGeo, this.monolithMat);

    // --- 4. Glowing 5-Line Celestial Musical Staves curving across the 360° sky ---
    this.staveMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uClimax: { value: 0 },
        uLeftColor: { value: moodColors.leftPrimary.clone() },
        uRightColor: { value: moodColors.rightPrimary.clone() },
        uRippleColor: { value: moodColors.ripple.clone() },
      },
      vertexShader: STAVE_VERTEX_SHADER,
      fragmentShader: STAVE_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(this.staveMat);
    this.buildGlowingMusicalStaves();

    // Initialize beam & monolith matrices once
    this.updateMonolithTransforms(0, { bass: 0, mid: 0, treble: 0, climax: 0, notesPerSec: 0 });
  }

  private buildGlowingMusicalStaves(): void {
    const staveArcs: Array<{ radius: number; baseY: number; waveAmp: number; yawOffset: number; span: number }> = [
      { radius: 385, baseY: 145, waveAmp: 34, yawOffset: 0.0, span: Math.PI * 1.4 },
      { radius: 445, baseY: 198, waveAmp: 44, yawOffset: 0.95, span: Math.PI * 1.5 },
      { radius: 345, baseY: 108, waveAmp: 26, yawOffset: -1.15, span: Math.PI * 1.15 },
    ];

    for (const arc of staveArcs) {
      for (let lineIdx = 0; lineIdx < 5; lineIdx++) {
        const yOffset = (lineIdx - 2) * 3.8;
        const pts: THREE.Vector3[] = [];
        const steps = 28;
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const theta = arc.yawOffset - arc.span * 0.5 + u * arc.span;
          const r = arc.radius + Math.sin(u * Math.PI * 2.0 + lineIdx * 0.12) * 22.0;
          const x = Math.sin(theta) * r;
          const z = -Math.cos(theta) * r;
          const y = arc.baseY + Math.sin(u * Math.PI * 2.5) * arc.waveAmp + yOffset;
          pts.push(new THREE.Vector3(x, y, z));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const tubeGeo = new THREE.TubeGeometry(curve, 56, 0.36, 4, false);
        const mesh = new THREE.Mesh(tubeGeo, this.staveMat);
        mesh.raycast = () => {};
        this.group.add(mesh);
        this.disposables.push(tubeGeo);
      }
    }
  }

  private nextRand(): number {
    this.rngSeed = (this.rngSeed * 1664525 + 1013904223) >>> 0;
    return this.rngSeed / 0xffffffff;
  }

  /**
   * Emits a burst of luminous rising crystal sparks / water droplets when a note strikes a colossal key.
   */
  emitImpactSparks(midi: number, velocity: number, color: THREE.Color): void {
    const key = KEY_MAP[midi];
    if (!key) return;

    const count = Math.round(9 + velocity * 14);
    for (let i = 0; i < count; i++) {
      const idx = this.nextSparkIdx;
      this.nextSparkIdx = (this.nextSparkIdx + 1) % MAX_SPARK_PARTICLES;

      const i3 = idx * 3;
      this.sparkPositions[i3] = key.x + (this.nextRand() - 0.5) * key.width * 0.92;
      this.sparkPositions[i3 + 1] = key.surfaceY + 0.25 + this.nextRand() * 0.8;
      this.sparkPositions[i3 + 2] = key.zHit + (this.nextRand() - 0.5) * 4.5;

      const spread = 5.0 + velocity * 7.5;
      this.sparkVelocities[i3] = (this.nextRand() - 0.5) * spread;
      this.sparkVelocities[i3 + 1] = 11.5 + this.nextRand() * (18.0 + velocity * 16.0);
      this.sparkVelocities[i3 + 2] = (this.nextRand() - 0.5) * spread;

      this.sparkColors[i3] = color.r;
      this.sparkColors[i3 + 1] = color.g;
      this.sparkColors[i3 + 2] = color.b;

      this.sparkSizes[idx] = 0.85 + this.nextRand() * 1.45 * (0.7 + velocity * 0.5);
      this.sparkAges[idx] = 0;
      this.sparkMaxAges[idx] = 1.2 + this.nextRand() * 1.65;
      this.sparkLifeNorm[idx] = 0.001;
    }
  }

  private updateMonolithTransforms(elapsed: number, energy: MusicEnergySnapshot): void {
    for (let i = 0; i < MONOLITH_COUNT; i++) {
      const m = this.monoliths[i];
      const ch = m.bandType === 0 ? energy.bass : m.bandType === 1 ? energy.mid : energy.treble;
      const breath = 1.0 + Math.sin(elapsed * 0.9 + m.phase) * 0.04 + ch * 0.42 + energy.climax * 0.18;
      const h = m.baseHeight * breath;

      _mPos.set(m.x, 0, m.z);
      _mScale.set(m.radius, h, m.radius);
      _mMat.compose(_mPos, _mQuat, _mScale);
      this.monolithMesh.setMatrixAt(i, _mMat);
    }
    this.monolithMesh.instanceMatrix.needsUpdate = true;
  }

  update(
    dt: number,
    elapsed: number,
    moodColors: LiveMoodColors,
    energy: MusicEnergySnapshot,
    fogDensity: number,
    readKeyGlows: (outGlows: Float32Array, outColors: Float32Array) => void,
  ): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    // 1. Advance GPU Impact Sparks with graceful curl drift
    let anySparkAlive = false;
    for (let i = 0; i < MAX_SPARK_PARTICLES; i++) {
      if (this.sparkLifeNorm[i] >= 1.0) continue;
      anySparkAlive = true;

      this.sparkAges[i] += safeDt;
      const norm = this.sparkAges[i] / this.sparkMaxAges[i];
      if (norm >= 1.0) {
        this.sparkLifeNorm[i] = 1.0;
        continue;
      }
      this.sparkLifeNorm[i] = norm;

      const i3 = i * 3;
      const px = this.sparkPositions[i3];
      const py = this.sparkPositions[i3 + 1];

      // Gentle buoyant swirl curl
      const curlX = Math.sin(py * 0.45 + elapsed * 2.2 + i * 0.3) * 1.15;
      const curlZ = Math.cos(px * 0.35 + elapsed * 1.9 + i * 0.5) * 1.15;

      this.sparkPositions[i3] += (this.sparkVelocities[i3] + curlX) * safeDt;
      this.sparkPositions[i3 + 1] += this.sparkVelocities[i3 + 1] * safeDt;
      this.sparkPositions[i3 + 2] += (this.sparkVelocities[i3 + 2] + curlZ) * safeDt;

      // Gentle air drag on vertical velocity
      this.sparkVelocities[i3 + 1] *= Math.exp(-0.95 * safeDt);
    }

    if (anySparkAlive) {
      (this.sparkGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.sparkGeo.attributes.aLife as THREE.BufferAttribute).needsUpdate = true;
      (this.sparkGeo.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
      (this.sparkGeo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    }

    // 2. Update 88 Volumetric Rising Key Beams directly from live key glow
    readKeyGlows(this.scratchGlows, this.scratchColors);
    for (let i = 0; i < KEY_COUNT; i++) {
      const key = KEY_LIST[i];
      const glow = this.scratchGlows[i];
      this.beamIntensities[i] = glow;

      const c3 = i * 3;
      this.beamColors[c3] = this.scratchColors[c3];
      this.beamColors[c3 + 1] = this.scratchColors[c3 + 1];
      this.beamColors[c3 + 2] = this.scratchColors[c3 + 2];

      const beamW = key.width * (1.35 + glow * 0.9);
      const beamH = glow > 0.005 ? 14.0 + glow * (68.0 + energy.climax * 36.0) : 0.01;
      _mPos.set(key.x, key.surfaceY, PIANO_DIMENSIONS.PIVOT_Z + 1.2);
      _mScale.set(beamW, beamH, 1.0);
      _mMat.compose(_mPos, _mQuat, _mScale);
      this.beamMesh.setMatrixAt(i, _mMat);
    }
    this.beamMesh.instanceMatrix.needsUpdate = true;
    this.beamColorAttr.needsUpdate = true;
    this.beamIntensityAttr.needsUpdate = true;

    // 3. Update Audio-Reactive Organ Monoliths & Celestial Staves
    this.updateMonolithTransforms(elapsed, energy);

    this.monolithMat.uniforms.uTime.value = elapsed;
    this.monolithMat.uniforms.uBass.value = energy.bass;
    this.monolithMat.uniforms.uMid.value = energy.mid;
    this.monolithMat.uniforms.uTreble.value = energy.treble;
    this.monolithMat.uniforms.uClimax.value = energy.climax;
    this.monolithMat.uniforms.uLeftColor.value.copy(moodColors.leftPrimary);
    this.monolithMat.uniforms.uRightColor.value.copy(moodColors.rightPrimary);
    this.monolithMat.uniforms.uRippleColor.value.copy(moodColors.ripple);
    this.monolithMat.uniforms.uFogColor.value.copy(moodColors.fog);
    this.monolithMat.uniforms.uFogDensity.value = fogDensity;

    this.staveMat.uniforms.uTime.value = elapsed;
    this.staveMat.uniforms.uClimax.value = energy.climax;
    this.staveMat.uniforms.uLeftColor.value.copy(moodColors.leftPrimary);
    this.staveMat.uniforms.uRightColor.value.copy(moodColors.rightPrimary);
    this.staveMat.uniforms.uRippleColor.value.copy(moodColors.ripple);
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}
