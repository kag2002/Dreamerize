import * as THREE from 'three';
import { KEY_MAP, PIANO_DIMENSIONS } from './PianoKeyboardLayout';
import type { LiveMoodColors } from './PianoMoods';
import type { MusicEnergySnapshot } from './PianoMusicEngine';

const EQ_PETAL_COUNT = 128;
const BUTTERFLY_COUNT = 64;
const METATRON_COUNT = 24;
const PILLAR_COUNT = 24;
const GLYPH_COUNT = 48;
const GODRAY_COUNT = 16;
const SHOCKWAVE_COUNT = 10;
const LOTUS_COUNT = 36;
const METEOR_COUNT = 14;
const STARDUST_COUNT = 1800;

const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat = new THREE.Matrix4();
const _euler = new THREE.Euler();
const _col = new THREE.Color();

// ===================== SHADER 1: 360° ASTROLABE & CHLADNI SACRED GEOMETRY =====================
const CHLADNI_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CHLADNI_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uBass;
  uniform float uMid;
  uniform float uTreble;
  uniform float uClimax;
  uniform float uFeastIntensity;
  uniform vec3 uLeftColor;
  uniform vec3 uRightColor;
  uniform vec3 uRippleColor;

  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float ang = atan(p.y, p.x);
    float m = 4.0 + floor(uBass * 3.0);
    float n = 7.0 + floor(uTreble * 4.0);
    // Resonant Chladni harmonic standing-wave pattern
    float chladni = cos(n * ang + uTime * 0.35) * sin(r * 12.566 + uTime * 0.45)
      - cos(m * ang - uTime * 0.28) * sin(r * 6.283 - uTime * 0.3);
    float lines = exp(-abs(chladni) * 7.5);

    // Concentric astrolabe zodiac rings
    float ring1 = exp(-pow((r - 0.94) * 32.0, 2.0));
    float ring2 = exp(-pow((r - 0.68) * 28.0, 2.0));
    float ring3 = exp(-pow((r - 0.38) * 24.0, 2.0));
    float ticks = pow(clamp(cos(ang * 24.0 + uTime * 0.25) * 0.5 + 0.5, 0.0, 1.0), 8.0)
      * smoothstep(0.66, 0.72, r) * (1.0 - smoothstep(0.90, 0.96, r));

    float edgeMask = 1.0 - smoothstep(0.88, 1.0, r);
    float pattern = (lines * (0.45 + 0.55 * uMid) + ring1 + ring2 * 0.7 + ring3 * 0.6 + ticks * 0.85) * edgeMask;

    vec3 col = mix(uLeftColor, uRightColor, 0.5 + 0.5 * sin(ang * 2.0 + r * 4.0 - uTime * 0.5));
    col = mix(col, uRippleColor, clamp(ring1 + lines * 0.5, 0.0, 1.0));
    float alpha = clamp(pattern * (0.16 + 0.32 * uClimax) * uFeastIntensity, 0.0, 0.52);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(col * (0.85 + uClimax * 0.45), alpha);
  }
`;

// ===================== SHADER 2: FLOWING QI DRAGON & HARMONIC RIBBONS =====================
const QI_RIBBON_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const QI_RIBBON_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uClimax;
  uniform float uFeastIntensity;
  uniform float uSpeed;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  varying vec2 vUv;

  void main() {
    float flow = fract(vUv.x * 2.0 - uTime * uSpeed);
    float head = exp(-pow((flow - 0.5) * 4.2, 2.0));
    float shimmer = 0.65 + 0.35 * sin(vUv.x * 48.0 - uTime * 5.0);
    float endFade = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));

    vec3 col = mix(uColorA, uColorB, 0.5 + 0.5 * sin(vUv.x * 6.283 - uTime));
    col = mix(col, vec3(0.98, 0.99, 1.0), head * 0.6);
    float alpha = clamp((0.12 + 0.48 * head) * shimmer * endFade * (0.45 + 0.42 * uClimax) * uFeastIntensity, 0.0, 0.65);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col * (0.88 + head * 0.65 + uClimax * 0.35), alpha);
  }
`;

// ===================== SHADER 3: GPU VERTEX-ANIMATED SPIRIT BUTTERFLIES =====================
const BUTTERFLY_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aColor;
  attribute float aPhase;

  uniform float uTime;
  uniform float uClimax;

  varying vec3 vColor;
  varying vec2 vUv;

  void main() {
    vColor = aColor;
    vUv = uv;
    vec3 p = position;
    // Expressive GPU wing-flap driven by abs(x) + musical excitement
    float flap = sin(uTime * (7.5 + uClimax * 5.5) + aPhase) * 0.85;
    p.y += abs(p.x) * flap;

    vec4 worldPos = modelMatrix * instanceMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const BUTTERFLY_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uFeastIntensity;

  varying vec3 vColor;
  varying vec2 vUv;

  void main() {
    vec2 c = vUv - 0.5;
    // Sculpted double-wing butterfly silhouette in fragment space
    float ax = abs(c.x) * 2.0;
    float wing = exp(-pow((ax - 0.48) * 3.2, 2.0) - pow((c.y * 2.0 - 0.14 * ax) * 2.8, 2.0))
      + exp(-pow((ax - 0.34) * 3.8, 2.0) - pow((c.y * 2.0 + 0.34) * 3.4, 2.0)) * 0.75;
    float body = exp(-pow(ax * 14.0, 2.0) - pow(c.y * 3.2, 2.0));
    float mask = clamp(wing + body, 0.0, 1.0);
    if (mask < 0.08) discard;

    vec3 col = mix(vColor, vec3(1.0, 0.99, 0.95), body * 0.7 + wing * 0.25);
    gl_FragColor = vec4(col * 1.35, mask * (0.45 + 0.55 * uFeastIntensity));
  }
`;

// ===================== SHADER 4: SPIRAL DNA / FIREFLY / PETAL STARDUST POOL =====================
const STARDUST_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aKind; // 0 = DNA spiral, 1 = lake firefly, 2 = falling stardust petal
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uClimax;
  uniform float uFeastIntensity;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    vec3 p = position;

    if (aKind < 0.5) {
      // Twin Spiral DNA Harmonic Helices rising beside the piano
      float ang = p.y * 0.048 + uTime * (0.65 + uClimax * 0.55) + aPhase;
      float r = 18.0 + sin(p.y * 0.02 + uTime) * 4.0;
      p.x += cos(ang) * r;
      p.z += sin(ang) * r;
      p.y = mod(p.y + uTime * 11.0, 220.0) + 4.0;
    } else if (aKind < 1.5) {
      // Drifting Bioluminescent Spirit Fireflies over the mirror lake
      p.x += sin(uTime * 0.45 + aPhase) * 14.0;
      p.y += sin(uTime * 1.15 + aPhase * 1.7) * 5.0;
      p.z += cos(uTime * 0.38 + aPhase * 1.3) * 14.0;
    } else {
      // Descending Snow-Light Stardust Petals drifting gently from sky vault
      p.y = 240.0 - mod(p.y + uTime * (8.5 + uClimax * 5.0), 236.0);
      p.x += sin(uTime * 0.8 + aPhase + p.y * 0.03) * 10.0;
      p.z += cos(uTime * 0.7 + aPhase * 1.2 + p.y * 0.025) * 10.0;
    }

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    float dist = max(1.0, -mvPos.z);
    float twinkle = 0.55 + 0.45 * sin(uTime * 3.4 + aPhase * 9.0);
    vAlpha = twinkle * (0.45 + 0.55 * uFeastIntensity);
    gl_PointSize = clamp(aSize * (360.0 / dist) * (0.75 + 0.45 * uClimax), 1.5, 34.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STARDUST_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c) * 2.0;
    if (r > 1.0) discard;
    float core = exp(-r * r * 5.0);
    float halo = (1.0 - smoothstep(0.0, 1.0, r)) * 0.5;
    vec3 col = mix(vColor, vec3(1.0), core * 0.55);
    gl_FragColor = vec4(col * (core * 1.35 + halo), (core + halo) * vAlpha);
  }
`;

// ===================== SHADER 5: VOLUMETRIC GOD-RAY & EQUALIZER PETALS =====================
const GODRAY_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const GODRAY_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uClimax;
  uniform float uFeastIntensity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  varying vec2 vUv;

  void main() {
    float horiz = exp(-pow((vUv.x - 0.5) * 3.4, 2.0));
    float vert = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y));
    float shimmer = 0.72 + 0.28 * sin(uTime * 1.6 + vUv.y * 8.0);
    vec3 col = mix(uColorA, uColorB, vUv.y);
    float alpha = horiz * vert * shimmer * (0.07 + 0.14 * uClimax) * uFeastIntensity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col * 0.92, alpha);
  }
`;

/** Generates a crisp glowing musical note glyph sprite texture (treble clef / beamed eighth note). */
function createMusicGlyphTexture(): THREE.CanvasTexture | THREE.DataTexture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    tex.needsUpdate = true;
    return tex;
  }
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Soft outer luminous halo
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.65)');
  grad.addColorStop(0.55, 'rgba(180,230,255,0.22)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Crisp beamed eighth-note glyph drawn procedurally (no external font dependency)
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  // Left & right tilted noteheads
  ctx.save();
  ctx.translate(42, 92);
  ctx.rotate(-0.35);
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(86, 82);
  ctx.rotate(-0.35);
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Vertical stems + glowing top beam
  ctx.beginPath();
  ctx.moveTo(53, 88);
  ctx.lineTo(53, 30);
  ctx.lineTo(97, 20);
  ctx.lineTo(97, 78);
  ctx.stroke();

  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(53, 32);
  ctx.lineTo(97, 22);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface ShockwaveSlot {
  active: boolean;
  age: number;
  maxAge: number;
  x: number;
  y: number;
  z: number;
  maxRadius: number;
}

interface MeteorSlot {
  startX: number;
  startY: number;
  startZ: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  period: number;
  offset: number;
}

/**
 * 100-Effect GPU Audio-Visual Feast Engine + Wandering Black-Key-Scale Spirit Explorer:
 * Renders Chapters 6-10 in high-efficiency GPU InstancedMesh + ShaderMaterial batches (~18 draw calls)
 * plus a luminous 1.68m strolling Spirit Explorer walking along the colossal 202.2m piano keys
 * (exact same height as a single black key!) for awe-inspiring megastructure scale contrast.
 */
export class VisualFeast100System {
  readonly group = new THREE.Group();

  // Wandering Spirit Explorer (1.68m tall = exact height of 1 black key!)
  readonly wandererGroup = new THREE.Group();
  private readonly wandererCapeMesh: THREE.Mesh;
  private readonly wandererOrbMesh: THREE.Mesh;
  private readonly wandererPos = new THREE.Vector3(0, PIANO_DIMENSIONS.IMPACT_Y, 4.5);

  // Ch 7: Astrolabe, Chladni Sky Disc, Metatron Chandeliers, Cathedral Pillars, Lissajous Crown, Shockwaves
  private readonly chladniMesh: THREE.Mesh;
  private readonly chladniMat: THREE.ShaderMaterial;
  private readonly astrolabeRings: THREE.Mesh[] = [];
  private readonly astrolabeMat: THREE.MeshBasicMaterial;
  private readonly metatronMesh: THREE.InstancedMesh;
  private readonly metatronMat: THREE.MeshBasicMaterial;
  private readonly pillarMesh: THREE.InstancedMesh;
  private readonly godrayMat: THREE.ShaderMaterial;
  private readonly godrayMesh: THREE.InstancedMesh;
  private readonly shockwaveMesh: THREE.InstancedMesh;
  private readonly shockwaveMat: THREE.MeshBasicMaterial;
  private readonly shockwaves: ShockwaveSlot[] = [];
  private nextShockwave = 0;

  // Ch 8: 128-Petal 360° Horizon Equalizer + Twin Sine-Wave Ribbons + Overtone Bridge Arches
  private readonly eqMesh: THREE.InstancedMesh;
  private readonly eqMat: THREE.MeshBasicMaterial;
  private readonly qiRibbonMat: THREE.ShaderMaterial;
  private readonly vortexMesh: THREE.Mesh;
  private readonly vortexMat: THREE.ShaderMaterial;

  // Ch 9: 64 GPU Spirit Butterflies + 48 Rising Musical Note Glyphs + Twin Qi Dragon Ribbons + Lotus Lanterns
  private readonly butterflyMesh: THREE.InstancedMesh;
  private readonly butterflyMat: THREE.ShaderMaterial;
  private readonly glyphMesh: THREE.InstancedMesh;
  private readonly glyphMat: THREE.MeshBasicMaterial;
  private readonly lotusMesh: THREE.InstancedMesh;
  private readonly lotusMat: THREE.MeshBasicMaterial;
  private readonly dragonRibbons: THREE.Mesh[] = [];

  // Ch 1/6/10: 1800 Spiral DNA / Fireflies / Falling Stardust Petals + 14 Shooting Meteors
  private readonly stardustMat: THREE.ShaderMaterial;
  private readonly meteorMesh: THREE.InstancedMesh;
  private readonly meteorMat: THREE.MeshBasicMaterial;
  private readonly meteors: MeteorSlot[] = [];

  private readonly disposables: Array<{ dispose: () => void }> = [];
  private feastIntensity = 1.0;

  constructor(moodColors: LiveMoodColors) {
    this.group.name = 'VisualFeast100System';

    // ==================== 0. BLACK-KEY-SCALE WANDERING SPIRIT EXPLORER (1.68m) ====================
    // Built as a multi-part luminous Sky-inspired traveler standing right beside the 1.65m black keys!
    this.wandererGroup.name = 'BlackKeyScaleSpiritWanderer';
    const bodyMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#F8FAFC'),
      transparent: true,
      opacity: 0.94,
    });
    const capeMat = new THREE.MeshBasicMaterial({
      color: moodColors.rightPrimary.clone(),
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const orbMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FEF08A'),
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(bodyMat, capeMat, orbMat);

    // Total height = ~1.68m (robe cone 1.15m + torso + luminous head + spirit halo ring)
    const robeGeo = new THREE.ConeGeometry(0.32, 1.18, 12);
    robeGeo.translate(0, 0.59, 0);
    const robeMesh = new THREE.Mesh(robeGeo, bodyMat);
    const headGeo = new THREE.SphereGeometry(0.19, 14, 12);
    const headMesh = new THREE.Mesh(headGeo, bodyMat);
    headMesh.position.set(0, 1.36, 0);
    const haloGeo = new THREE.TorusGeometry(0.28, 0.025, 8, 24);
    haloGeo.rotateX(Math.PI * 0.5);
    const haloMesh = new THREE.Mesh(haloGeo, orbMat);
    haloMesh.position.set(0, 1.62, 0);

    const capeGeo = new THREE.ConeGeometry(0.56, 1.12, 14, 1, true);
    capeGeo.translate(0, -0.56, 0);
    this.wandererCapeMesh = new THREE.Mesh(capeGeo, capeMat);
    this.wandererCapeMesh.position.set(0, 1.24, -0.06);
    this.wandererCapeMesh.rotation.x = 0.28;

    const orbGeo = new THREE.SphereGeometry(0.11, 10, 10);
    this.wandererOrbMesh = new THREE.Mesh(orbGeo, orbMat);
    this.wandererOrbMesh.position.set(0.55, 1.48, 0.2);

    const footprintGeo = new THREE.RingGeometry(0.32, 0.58, 24);
    footprintGeo.rotateX(-Math.PI * 0.5);
    const footprintMesh = new THREE.Mesh(footprintGeo, capeMat);
    footprintMesh.position.set(0, 0.04, 0);

    this.wandererGroup.add(
      robeMesh,
      headMesh,
      haloMesh,
      this.wandererCapeMesh,
      this.wandererOrbMesh,
      footprintMesh,
    );
    this.wandererGroup.position.copy(this.wandererPos);
    this.group.add(this.wandererGroup);
    this.disposables.push(robeGeo, headGeo, haloGeo, capeGeo, orbGeo, footprintGeo);

    // ==================== 1. CHLADNI SKY VAULT & CELESTIAL ASTROLABE RINGS ====================
    const chladniGeo = new THREE.PlaneGeometry(360, 360);
    chladniGeo.rotateX(Math.PI * 0.5);
    this.chladniMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uClimax: { value: 0 },
        uFeastIntensity: { value: 1.0 },
        uLeftColor: { value: moodColors.leftPrimary.clone() },
        uRightColor: { value: moodColors.rightPrimary.clone() },
        uRippleColor: { value: moodColors.ripple.clone() },
      },
      vertexShader: CHLADNI_VERTEX_SHADER,
      fragmentShader: CHLADNI_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.chladniMesh = new THREE.Mesh(chladniGeo, this.chladniMat);
    this.chladniMesh.position.set(0, 248, -25);
    this.chladniMesh.raycast = () => {};
    this.group.add(this.chladniMesh);
    this.disposables.push(chladniGeo, this.chladniMat);

    this.astrolabeMat = new THREE.MeshBasicMaterial({
      color: moodColors.ripple.clone(),
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(this.astrolabeMat);

    for (const [radius, tube, tiltX, tiltZ] of [
      [148, 0.55, 0.22, 0.14],
      [174, 0.42, -0.35, 0.25],
      [204, 0.34, 0.18, -0.28],
    ]) {
      const rGeo = new THREE.TorusGeometry(radius, tube, 8, 96);
      const rMesh = new THREE.Mesh(rGeo, this.astrolabeMat);
      rMesh.position.set(0, 212, -32);
      rMesh.rotation.set(tiltX, 0, tiltZ);
      rMesh.raycast = () => {};
      this.astrolabeRings.push(rMesh);
      this.group.add(rMesh);
      this.disposables.push(rGeo);
    }

    // ==================== 2. 128-PETAL 360° HORIZON EQUALIZER RING ====================
    const eqGeo = new THREE.BoxGeometry(1.6, 1.0, 4.2);
    eqGeo.translate(0, 0.5, 0);
    this.eqMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FFFFFF'),
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.eqMesh = new THREE.InstancedMesh(eqGeo, this.eqMat, EQ_PETAL_COUNT);
    this.eqMesh.frustumCulled = false;
    this.eqMesh.raycast = () => {};
    this.group.add(this.eqMesh);
    this.disposables.push(eqGeo, this.eqMat);

    // ==================== 3. QI DRAGON RIBBONS, LISSAJOUS CROWN & BRIDGE ARCHES ====================
    this.qiRibbonMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uClimax: { value: 0 },
        uFeastIntensity: { value: 1.0 },
        uSpeed: { value: 0.22 },
        uColorA: { value: moodColors.leftPrimary.clone() },
        uColorB: { value: moodColors.rightPrimary.clone() },
      },
      vertexShader: QI_RIBBON_VERTEX_SHADER,
      fragmentShader: QI_RIBBON_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.disposables.push(this.qiRibbonMat);

    // Twin Flowing Qi Spirit Dragon-Light Ribbons weaving 360° around the orchestra
    for (const dir of [-1, 1]) {
      const pts: THREE.Vector3[] = [];
      const steps = 48;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const a = u * Math.PI * 2 * dir;
        const rad = 258 + Math.sin(u * Math.PI * 6) * 42;
        const y = 78 + Math.sin(u * Math.PI * 4 + (dir > 0 ? 0 : Math.PI)) * 38;
        pts.push(new THREE.Vector3(Math.sin(a) * rad, y, Math.cos(a) * rad));
      }
      const curve = new THREE.CatmullRomCurve3(pts, true);
      const geo = new THREE.TubeGeometry(curve, 120, 1.35, 6, true);
      const mesh = new THREE.Mesh(geo, this.qiRibbonMat);
      mesh.raycast = () => {};
      this.dragonRibbons.push(mesh);
      this.group.add(mesh);
      this.disposables.push(geo);
    }

    // 8 Harmonic Overtone Bridge Arches linking the 202m Piano to the Symphony Orchestra Wings
    for (let i = 0; i < 8; i++) {
      const u = (i / 7) * 2 - 1; // -1..+1
      const startX = u * 92;
      const targetAngle = Math.PI + u * 1.15;
      const endX = Math.sin(targetAngle) * 265;
      const endZ = Math.cos(targetAngle) * 265;
      const midX = (startX + endX) * 0.5;
      const midZ = (-12 + endZ) * 0.5;
      const archH = 74 + (1 - Math.abs(u)) * 55;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(startX, 1.5, -12),
        new THREE.Vector3(midX, archH, midZ),
        new THREE.Vector3(endX, 42, endZ),
      ]);
      const geo = new THREE.TubeGeometry(curve, 36, 0.42, 5, false);
      const mesh = new THREE.Mesh(geo, this.qiRibbonMat);
      mesh.raycast = () => {};
      this.group.add(mesh);
      this.disposables.push(geo);
    }

    // 3D Harmonic Lissajous Sculpture crowning high above Middle C
    const lissPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 72; i++) {
      const t = (i / 72) * Math.PI * 2;
      lissPts.push(
        new THREE.Vector3(
          Math.sin(t * 3) * 62,
          178 + Math.sin(t * 2) * 24,
          -24 + Math.cos(t * 4) * 34,
        ),
      );
    }
    const lissGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lissPts, true), 110, 0.55, 5, true);
    const lissMesh = new THREE.Mesh(lissGeo, this.qiRibbonMat);
    lissMesh.raycast = () => {};
    this.group.add(lissMesh);
    this.disposables.push(lissGeo);

    // Spiraling Ascension Vortex above Middle C
    const vortexGeo = new THREE.CylinderGeometry(42, 6, 195, 24, 1, true);
    vortexGeo.translate(0, 97.5, 0);
    this.vortexMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uClimax: { value: 0 },
        uFeastIntensity: { value: 1.0 },
        uSpeed: { value: 0.35 },
        uColorA: { value: moodColors.leftPrimary.clone() },
        uColorB: { value: moodColors.ripple.clone() },
      },
      vertexShader: QI_RIBBON_VERTEX_SHADER,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform float uTime;
        uniform float uClimax;
        uniform float uFeastIntensity;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying vec2 vUv;
        void main() {
          float spiral = sin(vUv.x * 25.132 + vUv.y * 16.0 - uTime * 3.2);
          float streak = pow(clamp(spiral * 0.5 + 0.5, 0.0, 1.0), 6.0);
          float vFade = smoothstep(0.0, 0.15, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
          vec3 col = mix(uColorA, uColorB, vUv.y);
          float alpha = streak * vFade * (0.14 + 0.32 * uClimax) * uFeastIntensity;
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(col * 1.4, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.vortexMesh = new THREE.Mesh(vortexGeo, this.vortexMat);
    this.vortexMesh.position.set(0, 2.0, -14);
    this.vortexMesh.raycast = () => {};
    this.group.add(this.vortexMesh);
    this.disposables.push(vortexGeo, this.vortexMat);

    // ==================== 4. 24 METATRON CRYSTAL CHANDELIERS & 24 CATHEDRAL PILLARS ====================
    const metatronGeo = new THREE.OctahedronGeometry(4.2, 0);
    this.metatronMat = new THREE.MeshBasicMaterial({
      color: moodColors.ripple.clone(),
      wireframe: true,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.metatronMesh = new THREE.InstancedMesh(metatronGeo, this.metatronMat, METATRON_COUNT);
    this.metatronMesh.frustumCulled = false;
    this.metatronMesh.raycast = () => {};
    this.group.add(this.metatronMesh);
    this.disposables.push(metatronGeo, this.metatronMat);

    const godrayGeo = new THREE.PlaneGeometry(18, 280);
    godrayGeo.translate(0, 140, 0);
    this.godrayMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uClimax: { value: 0 },
        uFeastIntensity: { value: 1.0 },
        uColorA: { value: moodColors.rightPrimary.clone() },
        uColorB: { value: moodColors.ripple.clone() },
      },
      vertexShader: GODRAY_VERTEX_SHADER,
      fragmentShader: GODRAY_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.pillarMesh = new THREE.InstancedMesh(godrayGeo, this.godrayMat, PILLAR_COUNT);
    this.pillarMesh.frustumCulled = false;
    this.pillarMesh.raycast = () => {};
    this.group.add(this.pillarMesh);

    this.godrayMesh = new THREE.InstancedMesh(godrayGeo, this.godrayMat, GODRAY_COUNT);
    this.godrayMesh.frustumCulled = false;
    this.godrayMesh.raycast = () => {};
    this.group.add(this.godrayMesh);
    this.disposables.push(godrayGeo, this.godrayMat);

    // ==================== 5. 10 EXPANDING BASS SHOCKWAVE TORUS RINGS ====================
    const shockGeo = new THREE.TorusGeometry(1.0, 0.032, 6, 48);
    shockGeo.rotateX(Math.PI * 0.5);
    this.shockwaveMat = new THREE.MeshBasicMaterial({
      color: moodColors.ripple.clone(),
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.shockwaveMesh = new THREE.InstancedMesh(shockGeo, this.shockwaveMat, SHOCKWAVE_COUNT);
    this.shockwaveMesh.frustumCulled = false;
    this.shockwaveMesh.raycast = () => {};
    this.group.add(this.shockwaveMesh);
    this.disposables.push(shockGeo, this.shockwaveMat);
    for (let i = 0; i < SHOCKWAVE_COUNT; i++) {
      this.shockwaves.push({ active: false, age: 0, maxAge: 2.6, x: 0, y: 2, z: 0, maxRadius: 150 });
    }

    // ==================== 6. 64 GPU-ANIMATED SPIRIT BUTTERFLIES / ORIGAMI BIRDS ====================
    const bfGeo = new THREE.PlaneGeometry(4.2, 3.2, 2, 1);
    const bfColors = new Float32Array(BUTTERFLY_COUNT * 3);
    const bfPhases = new Float32Array(BUTTERFLY_COUNT);
    for (let i = 0; i < BUTTERFLY_COUNT; i++) {
      _col.copy(i % 2 === 0 ? moodColors.rightPrimary : moodColors.leftPrimary).lerp(moodColors.ripple, (i % 5) * 0.14);
      bfColors[i * 3] = _col.r;
      bfColors[i * 3 + 1] = _col.g;
      bfColors[i * 3 + 2] = _col.b;
      bfPhases[i] = i * 1.13;
    }
    bfGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(bfColors, 3));
    bfGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(bfPhases, 1));

    this.butterflyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uClimax: { value: 0 },
        uFeastIntensity: { value: 1.0 },
      },
      vertexShader: BUTTERFLY_VERTEX_SHADER,
      fragmentShader: BUTTERFLY_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.butterflyMesh = new THREE.InstancedMesh(bfGeo, this.butterflyMat, BUTTERFLY_COUNT);
    this.butterflyMesh.frustumCulled = false;
    this.butterflyMesh.raycast = () => {};
    this.group.add(this.butterflyMesh);
    this.disposables.push(bfGeo, this.butterflyMat);

    // ==================== 7. 48 FLOATING MUSICAL GLYPHS & 36 LAKE LOTUS LANTERNS ====================
    const glyphTex = createMusicGlyphTexture();
    const glyphGeo = new THREE.PlaneGeometry(7.5, 7.5);
    this.glyphMat = new THREE.MeshBasicMaterial({
      map: glyphTex,
      color: moodColors.ripple.clone(),
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.glyphMesh = new THREE.InstancedMesh(glyphGeo, this.glyphMat, GLYPH_COUNT);
    this.glyphMesh.frustumCulled = false;
    this.glyphMesh.raycast = () => {};
    this.group.add(this.glyphMesh);
    this.disposables.push(glyphTex, glyphGeo, this.glyphMat);

    const lotusGeo = new THREE.ConeGeometry(2.4, 1.8, 7, 1, true);
    lotusGeo.rotateX(Math.PI); // Blooming upward cup silhouette on water
    lotusGeo.translate(0, 0.9, 0);
    this.lotusMat = new THREE.MeshBasicMaterial({
      color: moodColors.rightPrimary.clone(),
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.lotusMesh = new THREE.InstancedMesh(lotusGeo, this.lotusMat, LOTUS_COUNT);
    this.lotusMesh.frustumCulled = false;
    this.lotusMesh.raycast = () => {};
    this.group.add(this.lotusMesh);
    this.disposables.push(lotusGeo, this.lotusMat);

    // ==================== 8. 1800 SPIRAL DNA / FIREFLY / PETAL STARDUST POOL ====================
    const sdGeo = new THREE.BufferGeometry();
    const sdPos = new Float32Array(STARDUST_COUNT * 3);
    const sdCols = new Float32Array(STARDUST_COUNT * 3);
    const sdSizes = new Float32Array(STARDUST_COUNT);
    const sdPhases = new Float32Array(STARDUST_COUNT);
    const sdKinds = new Float32Array(STARDUST_COUNT);
    let seed = 998123;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    for (let i = 0; i < STARDUST_COUNT; i++) {
      const i3 = i * 3;
      const kind = i < 450 ? 0 : i < 1100 ? 1 : 2;
      sdKinds[i] = kind;
      sdPhases[i] = rand() * Math.PI * 2;
      sdSizes[i] = kind === 0 ? 1.8 + rand() * 1.6 : 1.1 + rand() * 1.9;

      if (kind === 0) {
        // Two flanking DNA spiral columns at the left & right piano wings
        const side = i % 2 === 0 ? -1 : 1;
        sdPos[i3] = side * 124;
        sdPos[i3 + 1] = rand() * 220;
        sdPos[i3 + 2] = -28;
      } else if (kind === 1) {
        // Fireflies hovering gracefully over the 360° mirror lake
        const a = rand() * Math.PI * 2;
        const r = 45 + rand() * 340;
        sdPos[i3] = Math.sin(a) * r;
        sdPos[i3 + 1] = 2.5 + rand() * 48;
        sdPos[i3 + 2] = Math.cos(a) * r;
      } else {
        // Descending sky stardust petals
        const a = rand() * Math.PI * 2;
        const r = 20 + rand() * 380;
        sdPos[i3] = Math.sin(a) * r;
        sdPos[i3 + 1] = rand() * 240;
        sdPos[i3 + 2] = Math.cos(a) * r;
      }

      _col.copy(i % 3 === 0 ? moodColors.leftPrimary : i % 3 === 1 ? moodColors.rightPrimary : moodColors.ripple);
      sdCols[i3] = _col.r;
      sdCols[i3 + 1] = _col.g;
      sdCols[i3 + 2] = _col.b;
    }

    sdGeo.setAttribute('position', new THREE.BufferAttribute(sdPos, 3));
    sdGeo.setAttribute('aColor', new THREE.BufferAttribute(sdCols, 3));
    sdGeo.setAttribute('aSize', new THREE.BufferAttribute(sdSizes, 1));
    sdGeo.setAttribute('aPhase', new THREE.BufferAttribute(sdPhases, 1));
    sdGeo.setAttribute('aKind', new THREE.BufferAttribute(sdKinds, 1));

    this.stardustMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uClimax: { value: 0 },
        uFeastIntensity: { value: 1.0 },
      },
      vertexShader: STARDUST_VERTEX_SHADER,
      fragmentShader: STARDUST_FRAGMENT_SHADER,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sdPoints = new THREE.Points(sdGeo, this.stardustMat);
    sdPoints.frustumCulled = false;
    sdPoints.raycast = () => {};
    this.group.add(sdPoints);
    this.disposables.push(sdGeo, this.stardustMat);

    // ==================== 9. 14 SHOOTING METEOR STREAKS ACROSS HIGH NEBULA ====================
    const meteorGeo = new THREE.CylinderGeometry(0.12, 0.75, 42, 5);
    meteorGeo.rotateX(Math.PI * 0.5);
    this.meteorMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#E0F2FE'),
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.meteorMesh = new THREE.InstancedMesh(meteorGeo, this.meteorMat, METEOR_COUNT);
    this.meteorMesh.frustumCulled = false;
    this.meteorMesh.raycast = () => {};
    this.group.add(this.meteorMesh);
    this.disposables.push(meteorGeo, this.meteorMat);

    for (let i = 0; i < METEOR_COUNT; i++) {
      const ang = (i / METEOR_COUNT) * Math.PI * 2;
      this.meteors.push({
        startX: Math.sin(ang) * 780,
        startY: 320 + (i % 4) * 55,
        startZ: Math.cos(ang) * 780 - 140,
        dirX: -Math.cos(ang) * 0.75 - Math.sin(ang) * 0.35,
        dirY: -0.32 - (i % 3) * 0.08,
        dirZ: Math.sin(ang) * 0.75 - Math.cos(ang) * 0.35,
        period: 6.5 + (i % 5) * 2.1,
        offset: i * 1.47,
      });
    }
  }

  setFeastIntensity(intensity: number): void {
    this.feastIntensity = THREE.MathUtils.clamp(intensity, 0.25, 1.0);
  }

  getFeastIntensity(): number {
    return this.feastIntensity;
  }

  /** Emits a colossal expanding bass/forte shockwave ring over the water-piano! */
  emitShockwave(midi: number, velocity: number): void {
    if (velocity < 0.58) return;
    const key = KEY_MAP[midi];
    if (!key) return;
    const slot = this.shockwaves[this.nextShockwave];
    this.nextShockwave = (this.nextShockwave + 1) % SHOCKWAVE_COUNT;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = 2.0 + velocity * 1.2;
    slot.x = key.x;
    slot.y = key.surfaceY + 0.5;
    slot.z = key.zHit;
    slot.maxRadius = 48 + velocity * 135;
  }

  /** Returns live world coordinates of the strolling 1.68m black-key-scale Spirit Explorer. */
  getWandererPosition(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.wandererPos);
  }

  update(
    dt: number,
    elapsed: number,
    moodColors: LiveMoodColors,
    energy: MusicEnergySnapshot,
  ): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const fi = this.feastIntensity;

    // 1. Animate strolling 1.68m Spirit Explorer gliding gently along the titanic 202.2m piano keys
    const walkX = Math.sin(elapsed * 0.095) * 44.0;
    const walkZ = 5.4 + Math.cos(elapsed * 0.19) * 3.6;
    const hopY = Math.abs(Math.sin(elapsed * 2.4)) * 0.24 + energy.climax * 0.4;
    const dirX = Math.cos(elapsed * 0.095) * 44.0 * 0.095;
    const dirZ = -Math.sin(elapsed * 0.19) * 3.6 * 0.19;
    this.wandererPos.set(walkX, PIANO_DIMENSIONS.IMPACT_Y + hopY, walkZ);
    this.wandererGroup.position.copy(this.wandererPos);
    this.wandererGroup.rotation.y = Math.atan2(dirX, dirZ);
    this.wandererCapeMesh.rotation.x = 0.26 + Math.sin(elapsed * 4.5) * 0.12 + energy.climax * 0.14;
    this.wandererOrbMesh.position.set(
      Math.cos(elapsed * 1.9) * 0.62,
      1.45 + Math.sin(elapsed * 3.1) * 0.16,
      Math.sin(elapsed * 1.9) * 0.62,
    );

    // 2. Update Chladni Sky Vault & Counter-Rotating Astrolabe Rings
    this.chladniMat.uniforms.uTime.value = elapsed;
    this.chladniMat.uniforms.uBass.value = energy.bass;
    this.chladniMat.uniforms.uMid.value = energy.mid;
    this.chladniMat.uniforms.uTreble.value = energy.treble;
    this.chladniMat.uniforms.uClimax.value = energy.climax;
    this.chladniMat.uniforms.uFeastIntensity.value = fi;
    this.chladniMat.uniforms.uLeftColor.value.copy(moodColors.leftPrimary);
    this.chladniMat.uniforms.uRightColor.value.copy(moodColors.rightPrimary);
    this.chladniMat.uniforms.uRippleColor.value.copy(moodColors.ripple);

    this.astrolabeMat.color.copy(moodColors.ripple);
    this.astrolabeMat.opacity = (0.18 + 0.36 * energy.climax) * fi;
    for (let i = 0; i < this.astrolabeRings.length; i++) {
      const r = this.astrolabeRings[i];
      r.rotation.y = elapsed * (i % 2 === 0 ? 0.12 : -0.09) * (1 + energy.climax * 0.6);
      r.rotation.x += safeDt * (i === 1 ? -0.05 : 0.04);
    }

    // 3. Update 128-Petal 360° Horizon Equalizer Ring (radius = 152m encircling the piano)
    this.eqMat.opacity = (0.32 + 0.45 * energy.climax) * fi;
    for (let i = 0; i < EQ_PETAL_COUNT; i++) {
      const u = i / EQ_PETAL_COUNT;
      const ang = u * Math.PI * 2 + elapsed * 0.03;
      const rad = 154;
      const wave =
        Math.sin(u * Math.PI * 16 + elapsed * 3.2) * 0.5 + 0.5;
      const bandE = i % 3 === 0 ? energy.bass : i % 3 === 1 ? energy.mid : energy.treble;
      const h = (3.5 + (wave * 12 + bandE * 34 + energy.climax * 18)) * (0.4 + 0.6 * fi);

      _pos.set(Math.sin(ang) * rad, 0.3, Math.cos(ang) * rad);
      _euler.set(0, ang, 0);
      _quat.setFromEuler(_euler);
      _scale.set(1.0, h, 1.0);
      _mat.compose(_pos, _quat, _scale);
      this.eqMesh.setMatrixAt(i, _mat);

      _col.copy(moodColors.leftPrimary).lerp(moodColors.rightPrimary, 0.5 + 0.5 * Math.sin(ang * 2.0 + elapsed * 0.5));
      this.eqMesh.setColorAt(i, _col);
    }
    this.eqMesh.instanceMatrix.needsUpdate = true;
    if (this.eqMesh.instanceColor) this.eqMesh.instanceColor.needsUpdate = true;

    // 4. Update Flowing Qi Ribbons, Dragon Streams & Ascension Vortex
    this.qiRibbonMat.uniforms.uTime.value = elapsed;
    this.qiRibbonMat.uniforms.uClimax.value = energy.climax;
    this.qiRibbonMat.uniforms.uFeastIntensity.value = fi;
    this.qiRibbonMat.uniforms.uColorA.value.copy(moodColors.leftPrimary);
    this.qiRibbonMat.uniforms.uColorB.value.copy(moodColors.rightPrimary);

    this.dragonRibbons[0].rotation.y = elapsed * 0.06;
    this.dragonRibbons[1].rotation.y = -elapsed * 0.05;

    this.vortexMat.uniforms.uTime.value = elapsed;
    this.vortexMat.uniforms.uClimax.value = energy.climax;
    this.vortexMat.uniforms.uFeastIntensity.value = fi;
    this.vortexMat.uniforms.uColorA.value.copy(moodColors.leftPrimary);
    this.vortexMat.uniforms.uColorB.value.copy(moodColors.ripple);

    // 5. Update 24 Metatron Crystal Chandeliers
    this.metatronMat.color.copy(moodColors.ripple);
    this.metatronMat.opacity = (0.28 + 0.45 * energy.treble) * fi;
    for (let i = 0; i < METATRON_COUNT; i++) {
      const a = (i / METATRON_COUNT) * Math.PI * 2 + elapsed * 0.04;
      const rad = 188 + (i % 2) * 58;
      const y = 96 + Math.sin(elapsed * 0.8 + i * 0.9) * 18 + energy.mid * 16;
      _pos.set(Math.sin(a) * rad, y, Math.cos(a) * rad);
      _euler.set(elapsed * 0.5 + i, elapsed * 0.7 + i * 0.4, elapsed * 0.3);
      _quat.setFromEuler(_euler);
      const s = (0.9 + energy.treble * 0.65) * (0.5 + 0.5 * fi);
      _scale.setScalar(s);
      _mat.compose(_pos, _quat, _scale);
      this.metatronMesh.setMatrixAt(i, _mat);
    }
    this.metatronMesh.instanceMatrix.needsUpdate = true;

    // 6. Update 24 Horizon Cathedral Light Pillars & 16 Eclipse God-Ray Fan Beams
    this.godrayMat.uniforms.uTime.value = elapsed;
    this.godrayMat.uniforms.uClimax.value = energy.climax;
    this.godrayMat.uniforms.uFeastIntensity.value = fi;
    this.godrayMat.uniforms.uColorA.value.copy(moodColors.rightPrimary);
    this.godrayMat.uniforms.uColorB.value.copy(moodColors.ripple);

    for (let i = 0; i < PILLAR_COUNT; i++) {
      const a = (i / PILLAR_COUNT) * Math.PI * 2;
      const rad = 460;
      _pos.set(Math.sin(a) * rad, 0, Math.cos(a) * rad);
      _euler.set(0, a, 0);
      _quat.setFromEuler(_euler);
      const hScale = 0.7 + 0.55 * energy.bass + 0.35 * Math.sin(elapsed + i);
      _scale.set(1.2, hScale, 1.0);
      _mat.compose(_pos, _quat, _scale);
      this.pillarMesh.setMatrixAt(i, _mat);
    }
    this.pillarMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < GODRAY_COUNT; i++) {
      const u = (i / (GODRAY_COUNT - 1)) * 2 - 1;
      const fanAngle = u * 1.12 + Math.sin(elapsed * 0.25 + i) * 0.05;
      _pos.set(0, 140, -345);
      _euler.set(0.28, 0, fanAngle);
      _quat.setFromEuler(_euler);
      _scale.set(1.4 + energy.climax * 0.9, 1.15 + energy.climax * 0.5, 1.0);
      _mat.compose(_pos, _quat, _scale);
      this.godrayMesh.setMatrixAt(i, _mat);
    }
    this.godrayMesh.instanceMatrix.needsUpdate = true;

    // 7. Update 10 Expanding Bass Shockwave Rings
    this.shockwaveMat.color.copy(moodColors.ripple);
    for (let i = 0; i < SHOCKWAVE_COUNT; i++) {
      const s = this.shockwaves[i];
      if (!s.active) {
        _scale.setScalar(0.001);
        _pos.set(0, -100, 0);
        _quat.identity();
        _mat.compose(_pos, _quat, _scale);
        this.shockwaveMesh.setMatrixAt(i, _mat);
        continue;
      }
      s.age += safeDt;
      const t = s.age / s.maxAge;
      if (t >= 1.0) {
        s.active = false;
        _scale.setScalar(0.001);
        _pos.set(0, -100, 0);
      } else {
        const radius = (4.0 + Math.pow(t, 0.72) * s.maxRadius) * (0.5 + 0.5 * fi);
        _pos.set(s.x, s.y + t * 24.0, s.z);
        _quat.identity();
        _scale.set(radius, (1 - t) * 1.6, radius);
      }
      _mat.compose(_pos, _quat, _scale);
      this.shockwaveMesh.setMatrixAt(i, _mat);
    }
    this.shockwaveMesh.instanceMatrix.needsUpdate = true;

    // 8. Update 64 GPU Spirit Butterflies flocking gracefully around piano & instruments
    this.butterflyMat.uniforms.uTime.value = elapsed;
    this.butterflyMat.uniforms.uClimax.value = energy.climax;
    this.butterflyMat.uniforms.uFeastIntensity.value = fi;
    for (let i = 0; i < BUTTERFLY_COUNT; i++) {
      const a = elapsed * (0.14 + (i % 5) * 0.025) * (i % 2 === 0 ? 1 : -1) + i * 0.71;
      const rad = 36 + (i % 8) * 32 + Math.sin(elapsed * 0.6 + i) * 18;
      const y = 14 + (i % 7) * 14 + Math.sin(elapsed * 1.5 + i * 1.3) * 8;
      _pos.set(Math.sin(a) * rad, y, Math.cos(a) * rad);
      _euler.set(0.25, a + (i % 2 === 0 ? Math.PI * 0.5 : -Math.PI * 0.5), 0);
      _quat.setFromEuler(_euler);
      _scale.setScalar(0.75 + (i % 4) * 0.25);
      _mat.compose(_pos, _quat, _scale);
      this.butterflyMesh.setMatrixAt(i, _mat);
    }
    this.butterflyMesh.instanceMatrix.needsUpdate = true;

    // 9. Update 48 Floating Musical Note Glyphs & 36 Lake Lotus Lanterns
    this.glyphMat.color.copy(moodColors.ripple);
    this.glyphMat.opacity = (0.32 + 0.45 * energy.mid) * fi;
    for (let i = 0; i < GLYPH_COUNT; i++) {
      const a = (i / GLYPH_COUNT) * Math.PI * 2 + elapsed * 0.05;
      const rad = 128 + (i % 5) * 46;
      const y = ((elapsed * (6.5 + (i % 4) * 2.2) + i * 17.3) % 165) + 12;
      _pos.set(Math.sin(a) * rad, y, Math.cos(a) * rad);
      _euler.set(0, a + Math.PI, Math.sin(elapsed * 1.4 + i) * 0.16);
      _quat.setFromEuler(_euler);
      const fadeS = Math.sin(((y - 12) / 165) * Math.PI) * (0.85 + energy.treble * 0.55);
      _scale.setScalar(Math.max(0.01, fadeS));
      _mat.compose(_pos, _quat, _scale);
      this.glyphMesh.setMatrixAt(i, _mat);
    }
    this.glyphMesh.instanceMatrix.needsUpdate = true;

    this.lotusMat.color.copy(moodColors.rightPrimary);
    this.lotusMat.opacity = (0.35 + 0.35 * energy.climax) * fi;
    for (let i = 0; i < LOTUS_COUNT; i++) {
      const a = (i / LOTUS_COUNT) * Math.PI * 2 + elapsed * 0.018;
      const rad = 64 + (i % 4) * 34;
      const bob = Math.sin(elapsed * 1.4 + i * 1.1) * 0.25;
      _pos.set(Math.sin(a) * rad, 0.22 + bob, Math.cos(a) * rad + 26);
      _euler.set(0, elapsed * 0.35 + i, 0);
      _quat.setFromEuler(_euler);
      _scale.setScalar(0.85 + (i % 3) * 0.35 + energy.bass * 0.25);
      _mat.compose(_pos, _quat, _scale);
      this.lotusMesh.setMatrixAt(i, _mat);
    }
    this.lotusMesh.instanceMatrix.needsUpdate = true;

    // 10. Update 1800 Spiral DNA / Firefly / Petal Stardust + 14 Shooting Meteors
    this.stardustMat.uniforms.uTime.value = elapsed;
    this.stardustMat.uniforms.uClimax.value = energy.climax;
    this.stardustMat.uniforms.uFeastIntensity.value = fi;

    this.meteorMat.color.copy(moodColors.ripple);
    this.meteorMat.opacity = (0.45 + 0.45 * energy.climax) * fi;
    for (let i = 0; i < METEOR_COUNT; i++) {
      const m = this.meteors[i];
      const cycle = ((elapsed + m.offset) % m.period) / m.period;
      if (cycle > 0.28) {
        _scale.setScalar(0.001);
        _pos.set(0, -1000, 0);
        _quat.identity();
      } else {
        const u = cycle / 0.28;
        const dist = u * 520;
        _pos.set(m.startX + m.dirX * dist, m.startY + m.dirY * dist, m.startZ + m.dirZ * dist);
        _euler.set(0, Math.atan2(m.dirX, m.dirZ), 0.35);
        _quat.setFromEuler(_euler);
        const s = Math.sin(u * Math.PI);
        _scale.set(s, s, s * 1.4);
      }
      _mat.compose(_pos, _quat, _scale);
      this.meteorMesh.setMatrixAt(i, _mat);
    }
    this.meteorMesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables.length = 0;
  }
}
