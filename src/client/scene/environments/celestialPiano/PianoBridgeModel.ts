import * as THREE from 'three';
import {
  KEY_COUNT,
  KEY_LIST,
  KEY_MAP,
  KEYBOARD_BOUNDS,
  MIDI_MIN,
  PIANO_DIMENSIONS,
  type PianoKeyMetrics,
} from './PianoKeyboardLayout';
import type { LiveMoodColors } from './PianoMoods';

export type PianoHand = 'left' | 'right';

interface KeySpringState {
  midi: number;
  metrics: PianoKeyMetrics;
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  haloMesh: THREE.Mesh;
  haloMaterial: THREE.MeshBasicMaterial;
  angle: number;
  angularVelocity: number;
  targetAngle: number;
  glow: number;
  targetGlow: number;
  velocity: number;
  hand: PianoHand;
  held: boolean;
  autoReleaseTimer: number;
}

const MAX_KEY_ANGLE_RAD = THREE.MathUtils.degToRad(4.8);
const _tmpColor = new THREE.Color();

const LIQUID_KEY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

/**
 * Ethereal Liquid-Water Crystal Key Shader:
 * Transforms each piano key into a sculpted translucent water-glass slab hovering on the lake,
 * complete with flowing caustic filaments, iridescent Fresnel edges, and luminous strike ignition.
 */
const LIQUID_KEY_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uGlow;
  uniform float uIsBlack;
  uniform float uKeyLength;
  uniform vec3 uBaseColor;
  uniform vec3 uFresnelColor;
  uniform vec3 uGlowColor;
  uniform vec3 uAccentColor;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  float causticPattern(vec2 p, float t) {
    vec2 a = p * 1.4 + vec2(t * 0.45, -t * 0.32);
    vec2 b = p * 2.1 - vec2(t * 0.38, t * 0.51);
    float c1 = sin(a.x + sin(a.y * 1.3 + t * 0.7));
    float c2 = cos(b.y + cos(b.x * 1.5 - t * 0.6));
    float ridge = 1.0 - abs(c1 + c2) * 0.5;
    return pow(clamp(ridge, 0.0, 1.0), 3.0);
  }

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float NdotV = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - NdotV, mix(2.6, 2.2, uIsBlack));

    // Normalized position along key length (0 at rear hinge, 1 at front water edge)
    float zNorm = clamp(vLocalPos.z / max(0.01, uKeyLength), 0.0, 1.0);

    // Living liquid-water caustics gliding through the titanic crystal slab
    float caustics = causticPattern(vWorldPos.xz * 0.22, uTime);
    float topMask = smoothstep(0.15, 0.85, N.y);

    // Soft glass body: white keys = translucent liquid moonstone; black keys = smoked celestial prism
    vec3 baseCol = uBaseColor;
    float causticStrength = mix(0.26, 0.14, uIsBlack) + uGlow * 0.55;
    baseCol += uFresnelColor * caustics * causticStrength * topMask;

    // Luminous front-edge bevel highlight & gentle lengthwise depth fade toward rear horizon
    float edgeHighlight = smoothstep(0.78, 1.0, zNorm) * 0.32 + (1.0 - smoothstep(0.0, 0.14, zNorm)) * 0.2;
    baseCol += uFresnelColor * (fresnel * mix(0.68, 0.85, uIsBlack) + edgeHighlight * 0.45);

    // Strike ignition: radiant core blooming from the note-impact zone across the entire liquid key
    float hitZone = exp(-pow((zNorm - 0.72) * 2.6, 2.0));
    vec3 strikeCore = mix(uGlowColor, vec3(0.95, 0.99, 1.0), 0.42 * hitZone);
    float strikeIntensity = uGlow * mix(1.05, 1.35, uIsBlack);
    baseCol += strikeCore * strikeIntensity * (0.62 + 0.58 * hitZone + 0.35 * caustics);

    // Subtle iridescent rim whisper
    baseCol += uAccentColor * fresnel * (0.16 + 0.42 * uGlow);

    // Ethereal glass-water translucency (lets the mirror lake breathe through every key!)
    float restAlpha = mix(0.64, 0.82, uIsBlack);
    float alpha = clamp(restAlpha + fresnel * 0.24 + uGlow * 0.34, 0.0, 0.98);

    gl_FragColor = vec4(baseCol, alpha);
  }
`;

function createSoftHaloTexture(): THREE.CanvasTexture | THREE.DataTexture {
  if (typeof document === 'undefined') {
    const data = new Uint8Array([255, 255, 255, 255]);
    const tex = new THREE.DataTexture(data, 1, 1);
    tex.needsUpdate = true;
    return tex;
  }
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.32, 'rgba(255, 255, 255, 0.48)');
  grad.addColorStop(0.72, 'rgba(255, 255, 255, 0.12)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Sleek beveled crystal-water plate geometry anchored at rear hinge z = 0 extending to +length.
 */
function createLiquidWhiteKeyGeometry(width: number, height: number, length: number): THREE.BufferGeometry {
  const bevel = 0.11;
  const innerW = Math.max(0.2, width - bevel * 2);
  const innerH = Math.max(0.1, height - bevel * 2);
  const shape = new THREE.Shape();
  const hw = innerW * 0.5;
  const hh = innerH * 0.5;

  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 1,
  });
  geo.translate(0, 0, bevel);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Faceted crystal prism monolith bar for elevated black keys catching specular & falling-note light.
 */
function createCrystalBlackKeyGeometry(width: number, height: number, length: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const topSlopeZ = length * 0.86;
  const hh = height * 0.5;
  shape.moveTo(0, -hh);
  shape.lineTo(length, -hh);
  shape.lineTo(topSlopeZ, hh);
  shape.lineTo(0, hh);
  shape.closePath();

  const bevel = 0.095;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.2, width - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 1,
  });

  geo.translate(0, 0, -(width - bevel * 2) * 0.5);
  geo.rotateY(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

export interface PianoBridgeOptions {
  envMap: THREE.Texture | null;
  moodColors: LiveMoodColors;
}

/**
 * Monumental 60.65m Ethereal Liquid-Water Piano Interface:
 * - Zero boxy wood/plastic cabinet: 88 sculpted liquid-crystal water keys float razor-close
 *   over the mirror lake surface (y ≈ 0.24m), framed by delicate luminous horizon filaments
 *   and sacred water-resonance rings that dissolve seamlessly into the water!
 * - Rear-hinge spring-damper key physics dims each key smoothly into the water plane
 * - Live 88×1 RGBA DataTexture drives lake reflections & volumetric rising key beams
 */
export class PianoBridgeModel {
  readonly group = new THREE.Group();
  readonly interactiveKeyMeshes: THREE.Mesh[] = [];
  readonly keyGlowData = new Uint8Array(KEY_COUNT * 4);
  readonly keyGlowTexture: THREE.DataTexture;

  private readonly keys: KeySpringState[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly filigreeMaterials: THREE.MeshBasicMaterial[] = [];
  private readonly waterApronMat: THREE.ShaderMaterial | null = null;
  private readonly keyHitMap = new Map<number, KeySpringState>();

  private readonly whiteBaseCol = new THREE.Color('#1B3252');
  private readonly blackBaseCol = new THREE.Color('#091122');

  constructor(options: PianoBridgeOptions) {
    this.group.name = 'MonumentalLiquidWaterPiano';

    this.keyGlowTexture = new THREE.DataTexture(
      this.keyGlowData,
      KEY_COUNT,
      1,
      THREE.RGBAFormat,
      THREE.UnsignedByteType,
    );
    this.keyGlowTexture.minFilter = THREE.LinearFilter;
    this.keyGlowTexture.magFilter = THREE.LinearFilter;
    this.keyGlowTexture.wrapS = THREE.ClampToEdgeWrapping;
    this.keyGlowTexture.wrapT = THREE.ClampToEdgeWrapping;
    this.keyGlowTexture.needsUpdate = true;
    this.disposables.push(this.keyGlowTexture);

    this.waterApronMat = this.buildEtherealWaterInterfaceFraming(options);
    this.buildLiquidCrystalKeys(options);
    this.syncMoodColors(options.moodColors);
  }

  private buildEtherealWaterInterfaceFraming(options: PianoBridgeOptions): THREE.ShaderMaterial {
    const { WHITE_L, PIVOT_Z, BRIDGE_Y } = PIANO_DIMENSIONS;
    const spanX = KEYBOARD_BOUNDS.spanX;
    const totalW = spanX + 14.0;

    // 1. Subtle Luminous Water-Lens Glow Apron floating just above y=0 directly under the 202.2m keys
    const apronGeo = new THREE.PlaneGeometry(totalW + 40.0, WHITE_L + 32.0);
    apronGeo.rotateX(-Math.PI * 0.5);
    const apronMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uLeftColor: { value: options.moodColors.leftPrimary.clone() },
        uRightColor: { value: options.moodColors.rightPrimary.clone() },
        uRippleColor: { value: options.moodColors.ripple.clone() },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform float uTime;
        uniform vec3 uLeftColor;
        uniform vec3 uRightColor;
        uniform vec3 uRippleColor;
        varying vec2 vUv;

        void main() {
          vec2 c = (vUv - 0.5) * 2.0;
          float edgeX = 1.0 - smoothstep(0.76, 1.0, abs(c.x));
          float edgeY = 1.0 - smoothstep(0.45, 1.0, abs(c.y));
          float mask = edgeX * edgeY;

          float borderLineY = exp(-pow((abs(c.y) - 0.44) * 38.0, 2.0)) * (1.0 - smoothstep(0.84, 0.98, abs(c.x)));
          float centerGlow = exp(-c.y * c.y * 5.0) * edgeX;
          float shimmer = 0.84 + 0.16 * sin(vUv.x * 64.0 - uTime * 1.5);

          vec3 tint = mix(uLeftColor, uRightColor, vUv.x);
          vec3 col = tint * (centerGlow * 0.28 + borderLineY * 0.9) + uRippleColor * borderLineY * 0.4;
          float alpha = clamp((centerGlow * 0.30 + borderLineY * 0.78) * mask * shimmer, 0.0, 0.88);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const apronMesh = new THREE.Mesh(apronGeo, apronMat);
    apronMesh.position.set(0, 0.06, 0);
    apronMesh.raycast = () => {};
    this.group.add(apronMesh);
    this.disposables.push(apronGeo, apronMat);

    // 2. Luminous Horizon Light-Filaments along the rear & front of the 202.2m water keyboard
    const filamentMat = new THREE.MeshBasicMaterial({
      color: options.moodColors.rightPrimary.clone(),
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.filigreeMaterials.push(filamentMat);
    this.disposables.push(filamentMat);

    const softRailMat = new THREE.MeshBasicMaterial({
      color: options.moodColors.ripple.clone(),
      transparent: true,
      opacity: 0.54,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.filigreeMaterials.push(softRailMat);
    this.disposables.push(softRailMat);

    const rearBeamGeo = new THREE.BoxGeometry(totalW, 0.16, 0.22);
    this.disposables.push(rearBeamGeo);
    const rearBeam = new THREE.Mesh(rearBeamGeo, filamentMat);
    rearBeam.position.set(0, BRIDGE_Y + 0.42, PIVOT_Z - 0.75);
    rearBeam.raycast = () => {};
    this.group.add(rearBeam);

    const frontBeamGeo = new THREE.BoxGeometry(totalW - 4.0, 0.11, 0.16);
    this.disposables.push(frontBeamGeo);
    const frontBeam = new THREE.Mesh(frontBeamGeo, softRailMat);
    frontBeam.position.set(0, 0.24, PIVOT_Z + WHITE_L + 0.8);
    frontBeam.raycast = () => {};
    this.group.add(frontBeam);

    // Grand concentric sacred-water halo arcs framing the far-left (A0) & far-right (C8) wings
    const wingRingOuterGeo = new THREE.RingGeometry(14.0, 14.5, 56, 1, -Math.PI * 0.46, Math.PI * 0.92);
    wingRingOuterGeo.rotateX(-Math.PI * 0.5);
    const wingRingInnerGeo = new THREE.RingGeometry(8.8, 9.15, 48, 1, -Math.PI * 0.42, Math.PI * 0.84);
    wingRingInnerGeo.rotateX(-Math.PI * 0.5);
    this.disposables.push(wingRingOuterGeo, wingRingInnerGeo);

    for (const side of [-1, 1]) {
      const wingGroup = new THREE.Group();
      wingGroup.position.set(side * (spanX * 0.5 + 3.8), 0.12, 0);
      if (side === -1) wingGroup.rotation.y = Math.PI;

      const outerArc = new THREE.Mesh(wingRingOuterGeo, filamentMat);
      outerArc.raycast = () => {};
      const innerArc = new THREE.Mesh(wingRingInnerGeo, softRailMat);
      innerArc.raycast = () => {};
      wingGroup.add(outerArc, innerArc);
      this.group.add(wingGroup);
    }

    return apronMat;
  }

  private buildLiquidCrystalKeys(options: PianoBridgeOptions): void {
    const {
      BRIDGE_Y,
      WHITE_W,
      WHITE_H,
      WHITE_L,
      BLACK_W,
      BLACK_H,
      BLACK_L,
      BLACK_H_OFFSET,
      PIVOT_Z,
    } = PIANO_DIMENSIONS;

    const haloTex = createSoftHaloTexture();
    this.disposables.push(haloTex);

    const whiteKeyGeo = createLiquidWhiteKeyGeometry(WHITE_W, WHITE_H, WHITE_L);
    const blackKeyGeo = createCrystalBlackKeyGeometry(BLACK_W, BLACK_H, BLACK_L);

    const whiteHaloGeo = new THREE.PlaneGeometry(WHITE_W * 1.9, WHITE_L * 1.12);
    whiteHaloGeo.rotateX(-Math.PI * 0.5);
    const blackHaloGeo = new THREE.PlaneGeometry(BLACK_W * 2.3, BLACK_L * 1.15);
    blackHaloGeo.rotateX(-Math.PI * 0.5);

    this.disposables.push(whiteKeyGeo, blackKeyGeo, whiteHaloGeo, blackHaloGeo);

    for (const metrics of KEY_LIST) {
      const pivot = new THREE.Group();
      pivot.name = `KeyPivot_${metrics.noteName}_${metrics.midi}`;

      const pivotY = metrics.isBlack
        ? BRIDGE_Y + WHITE_H * 0.5 + BLACK_H_OFFSET - BLACK_H * 0.5
        : BRIDGE_Y;
      pivot.position.set(metrics.x, pivotY, PIVOT_Z);

      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uGlow: { value: 0 },
          uIsBlack: { value: metrics.isBlack ? 1.0 : 0.0 },
          uKeyLength: { value: metrics.isBlack ? BLACK_L : WHITE_L },
          uBaseColor: { value: (metrics.isBlack ? this.blackBaseCol : this.whiteBaseCol).clone() },
          uFresnelColor: { value: options.moodColors.rightPrimary.clone() },
          uGlowColor: { value: options.moodColors.rightPrimary.clone() },
          uAccentColor: { value: options.moodColors.ripple.clone() },
        },
        vertexShader: LIQUID_KEY_VERTEX_SHADER,
        fragmentShader: LIQUID_KEY_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: true,
        side: THREE.FrontSide,
      });

      const mesh = new THREE.Mesh(metrics.isBlack ? blackKeyGeo : whiteKeyGeo, mat);
      mesh.userData.midi = metrics.midi;
      mesh.userData.noteName = metrics.noteName;
      mesh.userData.isBlack = metrics.isBlack;
      mesh.renderOrder = metrics.isBlack ? 3 : 2;
      pivot.add(mesh);

      // Luminous additive water-bloom cushion illuminating the key & surrounding mirror water
      const haloMat = new THREE.MeshBasicMaterial({
        map: haloTex,
        color: options.moodColors.rightPrimary.clone(),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const haloMesh = new THREE.Mesh(metrics.isBlack ? blackHaloGeo : whiteHaloGeo, haloMat);
      haloMesh.position.set(
        0,
        (metrics.isBlack ? BLACK_H : WHITE_H) * 0.5 + 0.028,
        (metrics.isBlack ? BLACK_L : WHITE_L) * 0.52,
      );
      haloMesh.raycast = () => {};
      haloMesh.renderOrder = 4;
      pivot.add(haloMesh);

      this.group.add(pivot);
      this.interactiveKeyMeshes.push(mesh);
      this.disposables.push(mat, haloMat);

      const state: KeySpringState = {
        midi: metrics.midi,
        metrics,
        pivot,
        mesh,
        material: mat,
        haloMesh,
        haloMaterial: haloMat,
        angle: 0,
        angularVelocity: 0,
        targetAngle: 0,
        glow: 0,
        targetGlow: 0,
        velocity: 0,
        hand: metrics.midi < 60 ? 'left' : 'right',
        held: false,
        autoReleaseTimer: 0,
      };
      this.keys.push(state);
      this.keyHitMap.set(metrics.midi, state);
    }
  }

  pressKey(midi: number, velocity = 0.8, hand?: PianoHand, autoReleaseSec = 0): void {
    const state = this.keyHitMap.get(midi);
    if (!state) return;

    const clampedVel = Math.min(1, Math.max(0.1, velocity));
    state.velocity = clampedVel;
    state.hand = hand ?? (midi < 60 ? 'left' : 'right');
    state.held = true;
    state.targetAngle = MAX_KEY_ANGLE_RAD * (0.55 + 0.45 * clampedVel);
    state.targetGlow = 0.52 + 0.48 * clampedVel;
    state.autoReleaseTimer = autoReleaseSec > 0 ? autoReleaseSec : 0;
  }

  releaseKey(midi: number): void {
    const state = this.keyHitMap.get(midi);
    if (!state) return;
    state.held = false;
    state.targetAngle = 0;
    state.targetGlow = 0;
    state.autoReleaseTimer = 0;
  }

  releaseAllKeys(): void {
    for (const state of this.keys) {
      state.held = false;
      state.targetAngle = 0;
      state.targetGlow = 0;
      state.autoReleaseTimer = 0;
    }
  }

  syncMoodColors(moodColors: LiveMoodColors): void {
    // Soft liquid moonstone tint derived from sky horizon + ripple highlight
    this.whiteBaseCol.copy(moodColors.skyHorizon).lerp(moodColors.ripple, 0.34);
    this.blackBaseCol.copy(moodColors.skyTop).lerp(moodColors.leftPrimary, 0.16);

    if (this.waterApronMat) {
      this.waterApronMat.uniforms.uLeftColor.value.copy(moodColors.leftPrimary);
      this.waterApronMat.uniforms.uRightColor.value.copy(moodColors.rightPrimary);
      this.waterApronMat.uniforms.uRippleColor.value.copy(moodColors.ripple);
    }

    if (this.filigreeMaterials[0]) {
      this.filigreeMaterials[0].color.copy(moodColors.rightPrimary);
    }
    if (this.filigreeMaterials[1]) {
      this.filigreeMaterials[1].color.copy(moodColors.ripple);
    }

    for (let i = 0; i < this.keys.length; i++) {
      const k = this.keys[i];
      const u = k.material.uniforms;
      u.uBaseColor.value.copy(k.metrics.isBlack ? this.blackBaseCol : this.whiteBaseCol);
      const octaveNorm = i / 87;
      u.uFresnelColor.value
        .copy(moodColors.leftPrimary)
        .lerp(moodColors.rightPrimary, octaveNorm)
        .lerp(moodColors.ripple, 0.35);
      u.uAccentColor.value.copy(moodColors.ripple);
    }
  }

  /**
   * Returns live per-key glow intensities (0..1) for Volumetric Key Beams without allocating.
   */
  copyGlowLevelsTo(outGlows: Float32Array, outColors: Float32Array): void {
    for (let i = 0; i < this.keys.length; i++) {
      const k = this.keys[i];
      outGlows[i] = k.glow;
      const col = k.material.uniforms.uGlowColor.value as THREE.Color;
      const cIdx = i * 3;
      outColors[cIdx] = col.r;
      outColors[cIdx + 1] = col.g;
      outColors[cIdx + 2] = col.b;
    }
  }

  update(dt: number, moodColors: LiveMoodColors, elapsed = 0): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    let anyGlowDirty = false;

    if (this.waterApronMat) {
      this.waterApronMat.uniforms.uTime.value = elapsed;
    }

    for (let i = 0; i < this.keys.length; i++) {
      const k = this.keys[i];
      k.material.uniforms.uTime.value = elapsed;

      if (k.autoReleaseTimer > 0) {
        k.autoReleaseTimer -= safeDt;
        if (k.autoReleaseTimer <= 0) {
          k.held = false;
          k.targetAngle = 0;
          k.targetGlow = 0;
          k.autoReleaseTimer = 0;
        }
      }

      // Second-order spring-damper physics: quick liquid dip (~0.03s), silky buoyant return (~0.14s)
      const stiffness = k.held ? 900 : 195;
      const damping = k.held ? 46 : 20;
      const force = (k.targetAngle - k.angle) * stiffness - k.angularVelocity * damping;
      k.angularVelocity += force * safeDt;
      k.angle += k.angularVelocity * safeDt;

      if (k.angle < 0) {
        k.angle = 0;
        if (k.angularVelocity < 0) k.angularVelocity *= -0.1;
      } else if (k.angle > MAX_KEY_ANGLE_RAD * 1.1) {
        k.angle = MAX_KEY_ANGLE_RAD * 1.1;
        k.angularVelocity = 0;
      }

      k.pivot.rotation.x = k.angle;

      const glowLambda = k.targetGlow > k.glow ? 34.0 : 5.8;
      const prevGlow = k.glow;
      k.glow = THREE.MathUtils.damp(k.glow, k.targetGlow, glowLambda, safeDt);
      if (k.glow < 0.002 && k.targetGlow === 0) k.glow = 0;

      if (k.glow > 0.001 || prevGlow > 0.001) {
        anyGlowDirty = true;
        const octaveNorm = (k.metrics.midi - MIDI_MIN) / 87;
        if (k.hand === 'left') {
          _tmpColor.copy(moodColors.leftPrimary).lerp(moodColors.leftSecondary, octaveNorm * 0.75);
        } else {
          _tmpColor.copy(moodColors.rightPrimary).lerp(moodColors.rightSecondary, octaveNorm * 0.65);
        }

        k.material.uniforms.uGlow.value = k.glow;
        k.material.uniforms.uGlowColor.value.copy(_tmpColor);

        k.haloMaterial.color.copy(_tmpColor);
        k.haloMaterial.opacity = k.glow * (k.metrics.isBlack ? 0.68 : 0.56);

        const base = i * 4;
        this.keyGlowData[base] = Math.min(255, Math.round(_tmpColor.r * 255));
        this.keyGlowData[base + 1] = Math.min(255, Math.round(_tmpColor.g * 255));
        this.keyGlowData[base + 2] = Math.min(255, Math.round(_tmpColor.b * 255));
        this.keyGlowData[base + 3] = Math.min(255, Math.round(k.glow * 255));
      } else {
        k.material.uniforms.uGlow.value = 0;
        k.haloMaterial.opacity = 0;
      }
    }

    if (anyGlowDirty) {
      this.keyGlowTexture.needsUpdate = true;
    }
  }

  getKeyMetrics(midi: number): PianoKeyMetrics | undefined {
    return KEY_MAP[midi];
  }

  dispose(): void {
    this.releaseAllKeys();
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables.length = 0;
    this.interactiveKeyMeshes.length = 0;
    this.keys.length = 0;
    this.keyHitMap.clear();
  }
}
