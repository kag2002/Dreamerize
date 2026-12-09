import * as THREE from 'three';

export type SplashPresetName = 'WATER_INK' | 'IMPACT_MONOCHROME' | 'ENERGY_SPARK';

export interface SplashPresetPalette {
  coreColor: number;
  midColor: number;
  inkColor: number;
  specularColor: number;
  spikeColor: number;
  ringColor: number;
  hdrIntensity: number;
  inkWidth: number;
}

export interface HighSpeedSplashOptions {
  maxParticles?: number;
  preset?: SplashPresetName;
}

export interface SplashTriggerOptions {
  speedScale?: number;
  coneAngleRad?: number;
  scale?: number;
  preset?: SplashPresetName;
}

/**
 * Centralized Sakuga / Ufotable High-Speed Splash VFX tuning table.
 */
export const SPLASH_CONFIG = {
  defaultMaxParticles: 180,
  drag: 7.5,
  gravityY: -12.0,
  stretchFactor: 0.24,
  maxStretch: 11.5,
  baseDropletWidth: 0.42,
  baseDropletLength: 0.72,
  inkWidth: 0.085,
  hollowPopRatio: 0.45,
  spikeCount: 20,
  spikeDuration: 0.1,
  ringDuration: 0.28,
  presets: {
    WATER_INK: {
      coreColor: 0xe6fbff,
      midColor: 0x22b8ff,
      inkColor: 0x0a0b10,
      specularColor: 0xffffff,
      spikeColor: 0xe0f8ff,
      ringColor: 0x38d9ff,
      hdrIntensity: 1.48,
      inkWidth: 0.088,
    },
    IMPACT_MONOCHROME: {
      coreColor: 0xffffff,
      midColor: 0xdbe2f0,
      inkColor: 0x050608,
      specularColor: 0xffffff,
      spikeColor: 0xffffff,
      ringColor: 0xffffff,
      hdrIntensity: 1.75,
      inkWidth: 0.105,
    },
    ENERGY_SPARK: {
      coreColor: 0xfffce0,
      midColor: 0xffb81c,
      inkColor: 0x0a0b10,
      specularColor: 0xffffff,
      spikeColor: 0xfff5b8,
      ringColor: 0x38f2ff,
      hdrIntensity: 1.68,
      inkWidth: 0.072,
    },
  } as Record<SplashPresetName, SplashPresetPalette>,
};

const DROPLET_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aVelocity;
  attribute vec4 aRandom; // x: size, y: lifetime, z: micro-delay, w: popMode (< hollowPopRatio => hollow pop)

  uniform vec3 uOrigin;
  uniform float uTime;
  uniform float uDrag;
  uniform vec3 uGravity;
  uniform float uStretchFactor;
  uniform float uMaxStretch;
  uniform float uBaseWidth;
  uniform float uBaseLength;
  uniform float uScale;
  uniform float uHollowPopRatio;

  varying vec2 vUv;
  varying float vLifeNorm;
  varying float vPopMode;
  varying float vSpeedNorm;

  void main() {
    vUv = uv;
    float t = uTime - aRandom.z;
    float life = max(aRandom.y, 0.05);
    float lifeNorm = t / life;
    vLifeNorm = lifeNorm;
    vPopMode = aRandom.w < uHollowPopRatio ? 1.0 : 0.0;

    if (t < 0.0 || lifeNorm >= 1.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    // 1. Anime Exponential Drag Kinematics (explosive burst -> mid-air hang)
    float safeDrag = max(uDrag, 0.001);
    float expDrag = exp(-safeDrag * t);
    vec3 localCenter = uOrigin
      + aVelocity * ((1.0 - expDrag) / safeDrag)
      + 0.5 * uGravity * t * t;
    vec3 curVel = aVelocity * expDrag + uGravity * t;

    float speed = length(curVel);
    vSpeedNorm = clamp(speed / 35.0, 0.0, 1.0);

    // 2. NaN-Proof Velocity-Aligned Camera Billboard
    vec3 forward = speed > 0.001 ? normalize(curVel) : normalize(aVelocity + vec3(0.0, 0.001, 0.0));
    vec3 worldCenter = (modelMatrix * vec4(localCenter, 1.0)).xyz;
    vec3 toCam = normalize(cameraPosition - worldCenter);

    vec3 side = cross(forward, toCam);
    if (length(side) < 0.001) {
      side = cross(forward, vec3(0.0, 1.0, 0.0));
      if (length(side) < 0.001) {
        side = cross(forward, vec3(1.0, 0.0, 0.0));
      }
    }
    side = normalize(side);

    // 3. Velocity-Driven Elongation + Sharp Anime Disappearance (shrink mode)
    float shrinkScale = 1.0;
    if (vPopMode < 0.5 && lifeNorm > 0.70) {
      float p = (lifeNorm - 0.70) / 0.30;
      shrinkScale = max(0.0, 1.0 - p * p);
    }

    float stretch = clamp(1.0 + speed * uStretchFactor, 1.0, uMaxStretch);
    float w = uBaseWidth * aRandom.x * uScale * shrinkScale;
    float h = uBaseLength * aRandom.x * uScale * stretch * shrinkScale;

    vec3 displaced = localCenter
      + side * (position.x * w)
      + forward * (position.y * h);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const DROPLET_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uCoreColor;
  uniform vec3 uMidColor;
  uniform vec3 uInkColor;
  uniform vec3 uSpecularColor;
  uniform float uInkWidth;
  uniform float uHdrIntensity;

  varying vec2 vUv;
  varying float vLifeNorm;
  varying float vPopMode;
  varying float vSpeedNorm;

  // Uneven Capsule / Teardrop SDF: full rounded head at b, razor-tapered tail at a
  float sdUnevenCapsule(vec2 p, vec2 pa, vec2 pb, float ra, float rb) {
    p -= pa;
    vec2 ba = pb - pa;
    float h = dot(ba, ba);
    vec2 q = vec2(dot(p, vec2(ba.y, -ba.x)), dot(p, ba)) / h;
    q.x = abs(q.x);
    float b = ra - rb;
    vec2 c = vec2(sqrt(max(0.0001, h - b * b)), b);
    float k = c.x * q.x - c.y * q.y;
    float m = dot(c, q);
    float n = dot(q, q);
    if (k < 0.0) return sqrt(h * n) - ra;
    if (k > c.x) return sqrt(h * (n + 1.0 - 2.0 * q.y)) - rb;
    return m - ra;
  }

  void main() {
    if (vLifeNorm < 0.0 || vLifeNorm >= 1.0) discard;

    vec2 p = vUv * 2.0 - 1.0;

    // Main teardrop SDF (head at +Y, sharp tail at -Y)
    float dMain = sdUnevenCapsule(p, vec2(0.0, -0.58), vec2(0.0, 0.44), 0.035, 0.34);
    // Trailing satellite micro-droplet torn off the tail at high velocity
    float dSat = length(p - vec2(0.0, -0.80)) - (0.075 + 0.035 * vSpeedNorm);
    float d = min(dMain, dSat);

    // Hollow Pop disappearance in final 30% of life: carve expanding ring from droplet head
    if (vPopMode > 0.5 && vLifeNorm > 0.70) {
      float popP = (vLifeNorm - 0.70) / 0.30;
      float holeR = mix(0.02, 0.42, pow(popP, 0.75));
      float dHole = length(p - vec2(0.0, 0.32)) - holeR;
      d = max(d, -dHole);
      if (popP > 0.92) discard;
    }

    // Hard anime cel cutout (edge < 0.02)
    if (d > 0.0) discard;

    // Crisp Sumi-e black ink outline at outer SDF boundary
    float inkMask = smoothstep(-uInkWidth - 0.015, -uInkWidth + 0.015, d);
    // Hard 2-tier cel shading inside the droplet
    float coreMask = 1.0 - smoothstep(-0.20, -0.175, dMain);
    // Offset anime specular highlight near rounded head
    float spec = 1.0 - smoothstep(0.06, 0.085, length(p - vec2(-0.10, 0.46)));

    vec3 bodyCol = mix(uMidColor, uCoreColor * uHdrIntensity, coreMask);
    bodyCol = mix(bodyCol, uSpecularColor * (uHdrIntensity * 1.15), spec);
    vec3 finalCol = mix(bodyCol, uInkColor, inkMask);

    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

const SHOCKWAVE_RING_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHOCKWAVE_RING_FRAGMENT = /* glsl */ `
  uniform float uProgress;
  uniform vec3 uRingColor;
  uniform vec3 uInkColor;
  uniform float uHdrIntensity;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    if (uProgress >= 1.0) discard;
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float ang = atan(p.y, p.x);
    float jagged = sin(ang * 10.0) * 0.035 + (hash(vec2(floor(ang * 12.0), 3.0)) - 0.5) * 0.03;

    // easeOutExpo expansion
    float eased = 1.0 - pow(2.0, -10.0 * uProgress);
    float radius = mix(0.14, 0.92, eased) + jagged;
    float thickness = mix(0.15, 0.018, eased);
    float dist = abs(r - radius);

    // Ink-cutout breakup near end of life
    float breakup = step(uProgress * 0.85, hash(vec2(floor(ang * 16.0), 7.0)));
    if (dist > thickness || breakup < 0.5) discard;

    float isInk = smoothstep(thickness * 0.58, thickness * 0.68, dist);
    vec3 col = mix(uRingColor * uHdrIntensity, uInkColor, isInk);
    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * Standalone Sakuga / Ufotable High-Speed Combat Splash VFX module.
 * Single-draw-call GPU stretched droplets + Radial Speed Spikes + EaseOutExpo Shockwave Ring.
 */
export class HighSpeedSplashVFX {
  public readonly group = new THREE.Group();

  private readonly maxParticles: number;
  private presetName: SplashPresetName;
  private active = false;
  private elapsed = 0;
  private maxLifetime = 0.75;
  private activeScale = 1.0;

  // Layer 1 & 2: GPU Velocity-Aligned Stretched Droplets
  private dropletGeo: THREE.PlaneGeometry;
  private dropletMat: THREE.ShaderMaterial;
  private dropletMesh: THREE.InstancedMesh;
  private velAttr: THREE.InstancedBufferAttribute;
  private randAttr: THREE.InstancedBufferAttribute;

  // Layer 3: Impact Anchor (Radial Speed Spikes + Shockwave Pressure Ring)
  private spikeGeo: THREE.BufferGeometry;
  private spikeMat: THREE.MeshBasicMaterial;
  private spikeMesh: THREE.Mesh;

  private ringGeo: THREE.PlaneGeometry;
  private ringMat: THREE.ShaderMaterial;
  private ringMesh: THREE.Mesh;

  // Reusable zero-GC scratch vectors
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpPerp1 = new THREE.Vector3();
  private readonly tmpPerp2 = new THREE.Vector3();
  private readonly tmpVel = new THREE.Vector3();
  private readonly tmpIdentity = new THREE.Matrix4();

  constructor(options: HighSpeedSplashOptions = {}) {
    this.maxParticles = Math.max(16, Math.min(512, options.maxParticles ?? SPLASH_CONFIG.defaultMaxParticles));
    this.presetName = options.preset ?? 'WATER_INK';
    this.group.name = 'HighSpeedSplashVFX';
    this.group.visible = false;

    const pal = SPLASH_CONFIG.presets[this.presetName];

    // --- Layer 1 & 2: GPU Stretched Droplet InstancedMesh (1 draw call) ---
    this.dropletGeo = new THREE.PlaneGeometry(1, 1);
    this.velAttr = new THREE.InstancedBufferAttribute(new Float32Array(this.maxParticles * 3), 3);
    this.randAttr = new THREE.InstancedBufferAttribute(new Float32Array(this.maxParticles * 4), 4);
    this.velAttr.setUsage(THREE.DynamicDrawUsage);
    this.randAttr.setUsage(THREE.DynamicDrawUsage);
    this.dropletGeo.setAttribute('aVelocity', this.velAttr);
    this.dropletGeo.setAttribute('aRandom', this.randAttr);

    this.dropletMat = new THREE.ShaderMaterial({
      vertexShader: DROPLET_VERTEX_SHADER,
      fragmentShader: DROPLET_FRAGMENT_SHADER,
      uniforms: {
        uOrigin: { value: new THREE.Vector3() },
        uTime: { value: 0 },
        uDrag: { value: SPLASH_CONFIG.drag },
        uGravity: { value: new THREE.Vector3(0, SPLASH_CONFIG.gravityY, 0) },
        uStretchFactor: { value: SPLASH_CONFIG.stretchFactor },
        uMaxStretch: { value: SPLASH_CONFIG.maxStretch },
        uBaseWidth: { value: SPLASH_CONFIG.baseDropletWidth },
        uBaseLength: { value: SPLASH_CONFIG.baseDropletLength },
        uScale: { value: 1.0 },
        uHollowPopRatio: { value: SPLASH_CONFIG.hollowPopRatio },
        uCoreColor: { value: new THREE.Color(pal.coreColor) },
        uMidColor: { value: new THREE.Color(pal.midColor) },
        uInkColor: { value: new THREE.Color(pal.inkColor) },
        uSpecularColor: { value: new THREE.Color(pal.specularColor) },
        uInkWidth: { value: pal.inkWidth },
        uHdrIntensity: { value: pal.hdrIntensity },
      },
      transparent: false,
      depthWrite: true,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    });

    this.dropletMesh = new THREE.InstancedMesh(this.dropletGeo, this.dropletMat, this.maxParticles);
    this.dropletMesh.frustumCulled = false;
    this.dropletMesh.renderOrder = 8;
    for (let i = 0; i < this.maxParticles; i++) {
      this.dropletMesh.setMatrixAt(i, this.tmpIdentity);
    }
    this.dropletMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.dropletMesh);

    // --- Layer 3A: Radial Speed Spikes (20 razor-thin triangles in 1 mesh) ---
    this.spikeGeo = this.buildRadialSpikesGeometry(SPLASH_CONFIG.spikeCount);
    this.spikeMat = new THREE.MeshBasicMaterial({
      color: pal.spikeColor,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.spikeMesh = new THREE.Mesh(this.spikeGeo, this.spikeMat);
    this.spikeMesh.frustumCulled = false;
    this.spikeMesh.renderOrder = 9;
    this.group.add(this.spikeMesh);

    // --- Layer 3B: Shockwave Pressure Ring ---
    this.ringGeo = new THREE.PlaneGeometry(1, 1);
    this.ringMat = new THREE.ShaderMaterial({
      vertexShader: SHOCKWAVE_RING_VERTEX,
      fragmentShader: SHOCKWAVE_RING_FRAGMENT,
      uniforms: {
        uProgress: { value: 1.0 },
        uRingColor: { value: new THREE.Color(pal.ringColor) },
        uInkColor: { value: new THREE.Color(pal.inkColor) },
        uHdrIntensity: { value: pal.hdrIntensity },
      },
      transparent: false,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    });
    this.ringMesh = new THREE.Mesh(this.ringGeo, this.ringMat);
    this.ringMesh.frustumCulled = false;
    this.ringMesh.renderOrder = 7;
    this.group.add(this.ringMesh);
  }

  private buildRadialSpikesGeometry(count: number): THREE.BufferGeometry {
    const positions = new Float32Array(count * 3 * 3);
    for (let i = 0; i < count; i++) {
      const theta = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
      const phi = (Math.random() - 0.5) * Math.PI * 0.72;
      const len = 3.2 + Math.random() * 4.6;
      const halfBase = 0.08 + Math.random() * 0.08;

      const dx = Math.cos(theta) * Math.cos(phi);
      const dy = Math.sin(phi);
      const dz = Math.sin(theta) * Math.cos(phi);

      const px = -dz;
      const pz = dx;
      const pLen = Math.hypot(px, pz) || 1;
      const nx = (px / pLen) * halfBase;
      const nz = (pz / pLen) * halfBase;

      const o = i * 9;
      positions[o] = nx;
      positions[o + 1] = 0;
      positions[o + 2] = nz;
      positions[o + 3] = -nx;
      positions[o + 4] = 0;
      positions[o + 5] = -nz;
      positions[o + 6] = dx * len;
      positions[o + 7] = dy * len;
      positions[o + 8] = dz * len;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }

  public addTo(scene: THREE.Object3D): this {
    scene.add(this.group);
    return this;
  }

  public setPreset(presetName: SplashPresetName): this {
    const pal = SPLASH_CONFIG.presets[presetName];
    if (!pal) return this;
    this.presetName = presetName;
    (this.dropletMat.uniforms.uCoreColor.value as THREE.Color).setHex(pal.coreColor);
    (this.dropletMat.uniforms.uMidColor.value as THREE.Color).setHex(pal.midColor);
    (this.dropletMat.uniforms.uInkColor.value as THREE.Color).setHex(pal.inkColor);
    (this.dropletMat.uniforms.uSpecularColor.value as THREE.Color).setHex(pal.specularColor);
    this.dropletMat.uniforms.uInkWidth.value = pal.inkWidth;
    this.dropletMat.uniforms.uHdrIntensity.value = pal.hdrIntensity;

    this.spikeMat.color.setHex(pal.spikeColor);
    (this.ringMat.uniforms.uRingColor.value as THREE.Color).setHex(pal.ringColor);
    (this.ringMat.uniforms.uInkColor.value as THREE.Color).setHex(pal.inkColor);
    this.ringMat.uniforms.uHdrIntensity.value = pal.hdrIntensity;
    return this;
  }

  /**
   * Triggers a 360° Clash Burst (direction === null) or a Directional Cone slash burst.
   */
  public trigger(
    position: THREE.Vector3,
    direction: THREE.Vector3 | null = null,
    options: SplashTriggerOptions = {},
  ): void {
    if (options.preset) {
      this.setPreset(options.preset);
    }

    const speedScale = options.speedScale ?? 1.0;
    const coneAngle = options.coneAngleRad ?? 0.65;
    this.activeScale = options.scale ?? 1.0;

    (this.dropletMat.uniforms.uOrigin.value as THREE.Vector3).copy(position);
    this.dropletMat.uniforms.uScale.value = this.activeScale;
    this.dropletMat.uniforms.uTime.value = 0;

    const hasDir = direction !== null && direction.lengthSq() > 1e-6;
    if (hasDir) {
      this.tmpDir.copy(direction!).normalize();
      this.tmpPerp1.set(0, 1, 0).cross(this.tmpDir);
      if (this.tmpPerp1.lengthSq() < 0.001) this.tmpPerp1.set(1, 0, 0);
      this.tmpPerp1.normalize();
      this.tmpPerp2.crossVectors(this.tmpDir, this.tmpPerp1).normalize();
    }

    const velArr = this.velAttr.array as Float32Array;
    const randArr = this.randAttr.array as Float32Array;
    let maxLife = 0.45;

    for (let i = 0; i < this.maxParticles; i++) {
      // Stratified velocity tiers: 35% hypersonic needles, 65% chunky mid-speed droplets
      const isFastTier = i < this.maxParticles * 0.35;
      const spd = (isFastTier ? 48 + Math.random() * 44 : 16 + Math.random() * 26) * speedScale;

      if (hasDir) {
        const spread = Math.random() * coneAngle;
        const spin = Math.random() * Math.PI * 2;
        const sinS = Math.sin(spread);
        const cosS = Math.cos(spread);
        this.tmpVel
          .copy(this.tmpDir)
          .multiplyScalar(cosS)
          .addScaledVector(this.tmpPerp1, Math.cos(spin) * sinS)
          .addScaledVector(this.tmpPerp2, Math.sin(spin) * sinS)
          .multiplyScalar(spd);
      } else {
        // Uniform 360° spherical clash burst
        const u = Math.random() * 2 - 1;
        const theta = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.max(0, 1 - u * u));
        this.tmpVel.set(r * Math.cos(theta) * spd, u * spd, r * Math.sin(theta) * spd);
      }

      const vo = i * 3;
      velArr[vo] = this.tmpVel.x;
      velArr[vo + 1] = this.tmpVel.y;
      velArr[vo + 2] = this.tmpVel.z;

      const sizeSeed = isFastTier ? 0.55 + Math.random() * 0.65 : 0.8 + Math.random() * 1.1;
      const lifeSeed = 0.38 + Math.random() * 0.42;
      const delaySeed = Math.random() * 0.035;
      const popSeed = Math.random();

      const ro = i * 4;
      randArr[ro] = sizeSeed;
      randArr[ro + 1] = lifeSeed;
      randArr[ro + 2] = delaySeed;
      randArr[ro + 3] = popSeed;

      if (lifeSeed + delaySeed > maxLife) {
        maxLife = lifeSeed + delaySeed;
      }
    }

    this.velAttr.needsUpdate = true;
    this.randAttr.needsUpdate = true;

    this.spikeMesh.position.copy(position);
    this.spikeMesh.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
    this.spikeMesh.scale.setScalar(0.2 * this.activeScale);
    this.spikeMesh.visible = true;
    this.spikeMat.opacity = 1.0;

    this.ringMesh.position.copy(position);
    if (hasDir) {
      this.ringMesh.lookAt(
        position.x + this.tmpDir.x,
        position.y + this.tmpDir.y,
        position.z + this.tmpDir.z,
      );
    } else {
      this.ringMesh.rotation.set(Math.random() * 3.14, Math.random() * 3.14, 0);
    }
    this.ringMesh.scale.setScalar(2.5 * this.activeScale);
    this.ringMesh.visible = true;
    this.ringMat.uniforms.uProgress.value = 0;

    this.maxLifetime = maxLife;
    this.elapsed = 0;
    this.active = true;
    this.group.visible = true;
  }

  public update(deltaTime: number): void {
    if (!this.active) return;
    this.elapsed += deltaTime;
    this.dropletMat.uniforms.uTime.value = this.elapsed;

    // Layer 3A: Radial Speed Spikes (0.06–0.12s explosive flash)
    const spikeP = this.elapsed / SPLASH_CONFIG.spikeDuration;
    if (spikeP < 1.0) {
      const eased = 1.0 - Math.pow(2.0, -10.0 * spikeP);
      this.spikeMesh.scale.setScalar((0.35 + eased * 2.2) * this.activeScale);
      this.spikeMat.opacity = 1.0 - spikeP;
    } else if (this.spikeMesh.visible) {
      this.spikeMesh.visible = false;
    }

    // Layer 3B: Shockwave Pressure Ring (easeOutExpo)
    const ringP = this.elapsed / SPLASH_CONFIG.ringDuration;
    if (ringP < 1.0) {
      this.ringMat.uniforms.uProgress.value = ringP;
      const eased = 1.0 - Math.pow(2.0, -10.0 * ringP);
      this.ringMesh.scale.setScalar((2.0 + eased * 14.0) * this.activeScale);
    } else if (this.ringMesh.visible) {
      this.ringMesh.visible = false;
    }

    if (this.elapsed >= this.maxLifetime) {
      this.active = false;
      this.group.visible = false;
    }
  }

  public dispose(): void {
    this.dropletMesh.dispose();
    this.dropletGeo.dispose();
    this.dropletMat.dispose();
    this.spikeGeo.dispose();
    this.spikeMat.dispose();
    this.ringGeo.dispose();
    this.ringMat.dispose();
  }
}
