import * as THREE from 'three';

export interface DimensionalRiftOptions {
  scene: THREE.Scene;
  renderer?: THREE.WebGLRenderer;
  position: THREE.Vector3;
  rotationY?: number;
  height?: number;
  /** Set true only if the active render target (e.g. EffectComposer) also has stencilBuffer: true */
  useStencilPortal?: boolean;
}

// Scratch objects (Zero GC Allocation in update)
const _dummy = new THREE.Object3D();
const _vec3 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();

interface ShardData {
  basePos: THREE.Vector3;
  velDir: THREE.Vector3;
  rotSpeed: THREE.Vector3;
  phase: number;
  scale: number;
}

/**
 * MODULE 2: DimensionalRift
 * Asymmetric 16m vertical reality tear with:
 * - Dual-Mode Interior: Mode A (Stencil Buffer 3D Pocket Dimension) or Mode B (Auto-Fallback 4-Layer Tangent-Space Parallax Nebula Shader)
 * - HDR Dual-FBM Plasma Edge (AdditiveBlending)
 * - 100 InstancedMesh shattered reality glass shards
 * - Proximity reaction (< 22m): increased plasma vibration, energy pulse, and inward dust suction
 * - Upgradeable astrolabe detail via `upgradeCore()` (called by Station 2 unlock)
 */
export class DimensionalRift {
  private readonly scene: THREE.Scene;
  private readonly root = new THREE.Group();
  private readonly position: THREE.Vector3;
  private readonly isStencilMode: boolean;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private plasmaMat: THREE.ShaderMaterial | null = null;
  private parallaxMat: THREE.ShaderMaterial | null = null;
  private pocketGroup: THREE.Group | null = null;
  private astrolabeRings: THREE.Mesh[] = [];
  private extraAstrolabeRing: THREE.Mesh | null = null;

  private shardsMesh: THREE.InstancedMesh | null = null;
  private readonly shardData: ShardData[] = [];

  private suctionPoints: THREE.Points | null = null;
  private suctionMat: THREE.ShaderMaterial | null = null;

  private proximityFactor = 0;
  private twilightBoost = 0;
  private coreUpgraded = false;

  constructor(options: DimensionalRiftOptions) {
    this.scene = options.scene;
    this.position = options.position.clone();
    this.root.name = 'CosmicUpgrade_DimensionalRift';
    this.root.position.copy(this.position);
    this.root.rotation.y = options.rotationY ?? 0.12;
    this.scene.add(this.root);

    const height = options.height ?? 16.0;

    // Detect whether Stencil Buffer is truly available on both WebGL context and render target
    let contextStencil = false;
    try {
      contextStencil = Boolean(options.renderer?.getContextAttributes?.()?.stencil);
    } catch {
      contextStencil = false;
    }
    this.isStencilMode = Boolean(options.useStencilPortal && contextStencil);

    // 1. Asymmetric jagged tear geometry
    const tearGeo = this.createAsymmetricTearGeometry(height, height * 0.34);
    this.geometries.push(tearGeo);

    // 2. Interior Depth: Mode A (Stencil Portal) or Mode B (4-Layer Parallax Nebula Shader)
    if (this.isStencilMode) {
      this.buildStencilPortal(tearGeo, height);
    } else {
      this.buildParallaxPortal(tearGeo);
    }

    // 3. HDR Dual-FBM Plasma Edge
    this.buildPlasmaBorder(height);

    // 4. 100 InstancedMesh reality shards
    this.buildRealityShards(height);

    // 5. Proximity-reactive inward suction particles
    this.buildSuctionParticles(height);
  }

  private createAsymmetricTearGeometry(height: number, maxWidth: number): THREE.BufferGeometry {
    const shape = new THREE.Shape();
    const segs = 32;
    const rightPts: THREE.Vector2[] = [];
    const leftPts: THREE.Vector2[] = [];

    for (let i = 0; i <= segs; i++) {
      const t = i / segs; // 0 (bottom) to 1 (top)
      const y = (t - 0.5) * height;
      // Taper to sharp lightning tips at top and bottom
      const env = Math.sin(t * Math.PI);
      const sharpEnv = Math.pow(Math.max(env, 0.0001), 0.72);
      // Asymmetric centerline bend
      const centerBend = Math.sin(t * Math.PI * 2.2 + 0.4) * maxWidth * 0.24;
      // Jagged lightning teeth along edges
      const jagR =
        Math.sin(t * 23.0 + 0.7) * 0.16 + Math.cos(t * 41.0) * 0.08;
      const jagL =
        Math.sin(t * 19.0 + 2.1) * 0.18 + Math.cos(t * 37.0) * 0.09;

      const halfW = maxWidth * 0.5 * sharpEnv;
      rightPts.push(new THREE.Vector2(centerBend + halfW * (1.0 + jagR), y));
      leftPts.push(new THREE.Vector2(centerBend - halfW * (1.0 + jagL), y));
    }

    shape.moveTo(rightPts[0].x, rightPts[0].y);
    for (let i = 1; i < rightPts.length; i++) {
      shape.lineTo(rightPts[i].x, rightPts[i].y);
    }
    for (let i = leftPts.length - 1; i >= 0; i--) {
      shape.lineTo(leftPts[i].x, leftPts[i].y);
    }
    shape.closePath();

    const geo = new THREE.ShapeGeometry(shape, 4);
    // Normalize UVs to [0..1]
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const spanX = Math.max(bb.max.x - bb.min.x, 0.001);
    const spanY = Math.max(bb.max.y - bb.min.y, 0.001);
    const pos = geo.attributes.position;
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = (pos.getX(i) - bb.min.x) / spanX;
      uvs[i * 2 + 1] = (pos.getY(i) - bb.min.y) / spanY;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    return geo;
  }

  private buildStencilPortal(tearGeo: THREE.BufferGeometry, height: number): void {
    // Stencil Mask (renderOrder = 10)
    const maskMat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.AlwaysStencilFunc,
      stencilZPass: THREE.ReplaceStencilOp,
      side: THREE.DoubleSide
    });
    this.materials.push(maskMat);

    const maskMesh = new THREE.Mesh(tearGeo, maskMat);
    maskMesh.name = 'DimensionalRift_StencilMask';
    maskMesh.renderOrder = 10;
    this.root.add(maskMesh);

    // Pocket Dimension Group (renderOrder = 11)
    this.pocketGroup = new THREE.Group();
    this.pocketGroup.name = 'DimensionalRift_PocketDimension';
    this.pocketGroup.position.set(0, 0, -4.5);
    this.root.add(this.pocketGroup);

    const stencilMatProps = {
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.EqualStencilFunc
    };

    // Deep nebula interior sphere
    const sphereGeo = new THREE.SphereGeometry(height * 0.95, 24, 16);
    this.geometries.push(sphereGeo);
    const sphereMat = new THREE.MeshBasicMaterial({
      color: 0x09061a,
      side: THREE.BackSide,
      ...stencilMatProps
    });
    this.materials.push(sphereMat);
    const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
    sphereMesh.renderOrder = 11;
    this.pocketGroup.add(sphereMesh);

    // Golden astronomical astrolabe rings inside pocket dimension
    const ringRadii = [height * 0.24, height * 0.34, height * 0.44];
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      ...stencilMatProps
    });
    this.materials.push(ringMat);

    for (let i = 0; i < ringRadii.length; i++) {
      const rGeo = new THREE.TorusGeometry(ringRadii[i], 0.08, 8, 48);
      this.geometries.push(rGeo);
      const rMesh = new THREE.Mesh(rGeo, ringMat);
      rMesh.rotation.set(i * 0.7, i * 1.1, 0);
      rMesh.renderOrder = 11;
      this.pocketGroup.add(rMesh);
      this.astrolabeRings.push(rMesh);
    }

    // Extra upgradeable astrolabe ring (unlocked at Station 2)
    const extraGeo = new THREE.TorusGeometry(height * 0.52, 0.1, 8, 64);
    this.geometries.push(extraGeo);
    this.extraAstrolabeRing = new THREE.Mesh(extraGeo, ringMat);
    this.extraAstrolabeRing.visible = false;
    this.extraAstrolabeRing.renderOrder = 11;
    this.pocketGroup.add(this.extraAstrolabeRing);
  }

  private buildParallaxPortal(tearGeo: THREE.BufferGeometry): void {
    this.parallaxMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uProximity: { value: 0 },
        uUpgrade: { value: 0 }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vLocalPos;
        varying vec3 vViewDirLocal;

        void main() {
          vUv = uv;
          vLocalPos = position;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vec3 camLocal = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
          vViewDirLocal = normalize((position - camLocal) + vec3(1e-6));
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uProximity;
        uniform float uUpgrade;

        varying vec2 vUv;
        varying vec3 vLocalPos;
        varying vec3 vViewDirLocal;

        float hash21(vec2 p) {
          p = fract(p * vec2(234.34, 435.345));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = p * 2.03 + vec2(13.1, 7.7);
            a *= 0.5;
          }
          return v;
        }

        float starLayer(vec2 uv, float scale, float density) {
          vec2 gv = fract(uv * scale) - 0.5;
          vec2 id = floor(uv * scale);
          float n = hash21(id);
          if (n < density) return 0.0;
          vec2 offset = vec2(fract(n * 17.3) - 0.5, fract(n * 31.7) - 0.5) * 0.65;
          float d = length(gv - offset);
          float twinkle = 0.65 + 0.35 * sin(uTime * (2.0 + n * 4.0) + n * 62.8);
          return smoothstep(0.12, 0.01, d) * twinkle;
        }

        void main() {
          vec2 centeredUv = vUv - 0.5;
          // Tangent-space parallax ray step across 4 depth layers
          vec3 vd = normalize(vViewDirLocal + vec3(1e-6));
          vec2 parallaxBase = vd.xy / max(abs(vd.z), 0.35);

          // Layer 1: Near stars
          vec2 uv1 = centeredUv + parallaxBase * 0.14;
          float stars1 = starLayer(uv1 + vec2(0.0, uTime * 0.01), 16.0, 0.86);

          // Layer 2: Mid nebula dust with FBM UV warp
          vec2 uv2 = centeredUv + parallaxBase * 0.32;
          float warp = fbm(uv2 * 3.5 + vec2(uTime * 0.08, -uTime * 0.05));
          float neb = fbm(uv2 * 4.2 + vec2(warp * 1.4, -warp * 1.1));
          vec3 nebCol = mix(vec3(0.05, 0.03, 0.16), vec3(0.42, 0.14, 0.78), smoothstep(0.28, 0.78, neb));
          nebCol = mix(nebCol, vec3(0.10, 0.68, 0.92), smoothstep(0.55, 0.92, warp) * 0.55);

          // Layer 3: Astronomical geometric rings (astrolabe)
          vec2 uv3 = centeredUv + parallaxBase * 0.55;
          float r3 = length(uv3);
          float ang3 = atan(uv3.y, uv3.x);
          float ring1 = smoothstep(0.012, 0.002, abs(r3 - 0.26));
          float ring2 = smoothstep(0.010, 0.002, abs(r3 - 0.38)) * (0.5 + 0.5 * sin(ang3 * 12.0 + uTime * 1.2));
          float ring3 = uUpgrade * smoothstep(0.012, 0.002, abs(r3 - 0.18)) * (0.6 + 0.4 * cos(ang3 * 8.0 - uTime * 1.8));
          vec3 goldAstrolabe = vec3(1.15, 0.82, 0.28) * (ring1 * 0.75 + ring2 * 0.65 + ring3 * 0.95);

          // Layer 4: Deep galaxy core
          vec2 uv4 = centeredUv + parallaxBase * 0.85;
          float coreDist = length(uv4 * vec2(1.0, 1.35));
          float coreGlow = exp(-coreDist * 5.2) * (1.1 + 0.35 * uProximity);
          vec3 coreCol = vec3(0.95, 0.72, 1.35) * coreGlow;
          float deepStars = starLayer(uv4, 28.0, 0.82) * 0.65;

          vec3 col = nebCol + goldAstrolabe + coreCol + vec3(0.85, 0.94, 1.0) * (stars1 + deepStars);

          // Soft edge fade into plasma border
          float edgeMask = 1.0 - smoothstep(0.36, 0.5, max(abs(centeredUv.x) * 1.15, abs(centeredUv.y)));
          gl_FragColor = vec4(col, clamp(edgeMask * 0.96, 0.0, 1.0));
        }
      `
    });
    this.materials.push(this.parallaxMat);

    const mesh = new THREE.Mesh(tearGeo, this.parallaxMat);
    mesh.name = 'DimensionalRift_ParallaxCore';
    mesh.renderOrder = 11;
    this.root.add(mesh);
  }

  private buildPlasmaBorder(height: number): void {
    const borderGeo = this.createAsymmetricTearGeometry(height * 1.08, height * 0.42);
    this.geometries.push(borderGeo);

    this.plasmaMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uProximity: { value: 0 },
        uTwilightBoost: { value: 0 }
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uProximity;
        varying vec2 vUv;

        void main() {
          vUv = uv;
          vec3 pos = position;
          float vibAmp = 0.08 + uProximity * 0.22;
          float freq = 3.5 + uProximity * 5.5;
          pos.x += sin(pos.y * 0.9 + uTime * freq) * vibAmp;
          pos.z += cos(pos.y * 1.1 - uTime * freq * 0.8) * vibAmp * 0.5;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uProximity;
        uniform float uTwilightBoost;
        varying vec2 vUv;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 41.3);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.05;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 c = vUv - 0.5;
          float r = length(vec2(c.x * 2.1, c.y * 1.05));
          // Ring mask concentrated at the jagged tear rim
          float rimBand = smoothstep(0.24, 0.44, r) * (1.0 - smoothstep(0.45, 0.55, r));

          float speed = 0.55 + uProximity * 0.85;
          float f1 = fbm(vec2(vUv.x * 5.0 + uTime * speed * 0.4, vUv.y * 6.0 - uTime * speed));
          float f2 = fbm(vec2(vUv.x * 8.0 - uTime * speed * 0.6, vUv.y * 9.0 + uTime * speed * 0.7));
          float plasma = f1 * 0.55 + f2 * 0.45;

          // Color ramp: white-cyan core (#e6fbff) -> electric violet (#7c3aed) -> magenta (#f43f5e)
          vec3 cCore = vec3(0.902, 0.984, 1.0);
          vec3 cViolet = vec3(0.486, 0.227, 0.929);
          vec3 cMagenta = vec3(0.957, 0.247, 0.369);

          vec3 col = mix(cMagenta, cViolet, smoothstep(0.25, 0.62, plasma));
          col = mix(col, cCore, smoothstep(0.62, 0.88, plasma));

          float pulse = 1.0 + 0.22 * sin(uTime * (2.6 + uProximity * 4.0)) + uTwilightBoost * 0.3;
          float hdr = 1.8 * pulse;
          float alpha = rimBand * smoothstep(0.22, 0.75, plasma);
          gl_FragColor = vec4(col * hdr, alpha);
        }
      `
    });
    this.materials.push(this.plasmaMat);

    const borderMesh = new THREE.Mesh(borderGeo, this.plasmaMat);
    borderMesh.name = 'DimensionalRift_PlasmaBorder';
    borderMesh.position.z = 0.08;
    borderMesh.renderOrder = 12;
    this.root.add(borderMesh);
  }

  private buildRealityShards(height: number): void {
    // Flat jagged glass-like shard geometry
    const shardGeo = new THREE.ConeGeometry(0.28, 1.15, 3);
    shardGeo.scale(1.0, 1.0, 0.22);
    this.geometries.push(shardGeo);

    const shardMat = new THREE.MeshStandardMaterial({
      color: 0x1a1438,
      emissive: 0x7c3aed,
      emissiveIntensity: 0.75,
      roughness: 0.12,
      metalness: 0.85,
      transparent: true,
      opacity: 0.88
    });
    this.materials.push(shardMat);

    const count = 100;
    this.shardsMesh = new THREE.InstancedMesh(shardGeo, shardMat, count);
    this.shardsMesh.name = 'DimensionalRift_RealityShards';
    this.shardsMesh.frustumCulled = false;
    this.root.add(this.shardsMesh);

    for (let i = 0; i < count; i++) {
      const t = (i / count) * 2.0 - 1.0; // -1..1
      const side = i % 2 === 0 ? 1 : -1;
      const hash = Math.abs(Math.sin(i * 19.19) * 43758.5453) % 1;
      const y = t * height * 0.48;
      const env = Math.max(0.15, Math.cos(t * Math.PI * 0.5));
      const x = side * (1.8 * env + 0.6 + hash * 2.4);
      const z = (hash - 0.5) * 2.2;

      this.shardData.push({
        basePos: new THREE.Vector3(x, y, z),
        velDir: new THREE.Vector3(side * (0.4 + hash), (hash - 0.5) * 0.4, (hash - 0.5) * 0.5).normalize(),
        rotSpeed: new THREE.Vector3(0.4 + hash * 1.2, 0.3 + hash * 0.9, 0.2 + hash * 0.7),
        phase: hash * Math.PI * 2,
        scale: 0.45 + hash * 1.15
      });
    }
  }

  private buildSuctionParticles(height: number): void {
    const count = 120;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (i % 7) * 0.3;
      const rad = 4.0 + ((i * 13.7) % 10.0);
      positions[i * 3] = Math.cos(ang) * rad;
      positions[i * 3 + 1] = (((i * 7.3) % 10.0) / 10.0 - 0.5) * height * 0.9;
      positions[i * 3 + 2] = Math.sin(ang) * rad;
      seeds[i] = (i * 0.6180339) % 1;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    this.geometries.push(geo);

    this.suctionMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uProximity: { value: 0 }
      },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        uniform float uProximity;
        varying float vAlpha;

        void main() {
          float cycle = fract(uTime * (0.22 + uProximity * 0.45) + aSeed);
          // Pull inward toward rift center (0, 0, 0) as cycle -> 1
          float pull = pow(max(cycle, 0.0001), 1.4);
          vec3 pos = mix(position, vec3(0.0, position.y * 0.15, 0.0), pull);
          // Slight spiral swirl
          float ang = pull * 2.6;
          float s = sin(ang);
          float c = cos(ang);
          pos.xz = mat2(c, -s, s, c) * pos.xz;

          vAlpha = sin(cycle * 3.14159) * (0.22 + uProximity * 0.78);
          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
          gl_PointSize = clamp((18.0 + uProximity * 14.0) / max(-mvPos.z, 1.0), 2.0, 14.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float glow = smoothstep(0.5, 0.05, d);
          gl_FragColor = vec4(vec3(0.72, 0.92, 1.25), glow * vAlpha);
        }
      `
    });
    this.materials.push(this.suctionMat);

    this.suctionPoints = new THREE.Points(geo, this.suctionMat);
    this.suctionPoints.name = 'DimensionalRift_SuctionDust';
    this.root.add(this.suctionPoints);
  }

  public setTwilightBoost(val: number): void {
    this.twilightBoost = THREE.MathUtils.clamp(val, 0, 1);
  }

  public upgradeCore(): void {
    this.coreUpgraded = true;
    if (this.extraAstrolabeRing) {
      this.extraAstrolabeRing.visible = true;
    }
    if (this.parallaxMat) {
      this.parallaxMat.uniforms.uUpgrade.value = 1.0;
    }
  }

  public getPosition(): THREE.Vector3 {
    return this.position;
  }

  public update(
    delta: number,
    elapsedTime: number,
    playerPosition: THREE.Vector3,
    _camera: THREE.Camera
  ): void {
    const dt = Math.min(delta, 0.05);

    // Proximity reaction (< 22m)
    const dist = playerPosition.distanceTo(this.position);
    const targetProx = 1.0 - THREE.MathUtils.smoothstep(dist, 4.0, 22.0);
    this.proximityFactor += (targetProx - this.proximityFactor) * Math.min(1.0, dt * 4.0);

    if (this.plasmaMat) {
      this.plasmaMat.uniforms.uTime.value = elapsedTime;
      this.plasmaMat.uniforms.uProximity.value = this.proximityFactor;
      this.plasmaMat.uniforms.uTwilightBoost.value = this.twilightBoost;
    }

    if (this.parallaxMat) {
      this.parallaxMat.uniforms.uTime.value = elapsedTime;
      this.parallaxMat.uniforms.uProximity.value = this.proximityFactor;
    }

    if (this.suctionMat) {
      this.suctionMat.uniforms.uTime.value = elapsedTime;
      this.suctionMat.uniforms.uProximity.value = this.proximityFactor;
    }

    // Rotate stencil pocket dimension astrolabe rings
    for (let i = 0; i < this.astrolabeRings.length; i++) {
      const r = this.astrolabeRings[i];
      const speed = (0.25 + i * 0.12) * (1.0 + this.proximityFactor * 0.8);
      r.rotation.x += dt * speed;
      r.rotation.y += dt * speed * 0.7;
    }
    if (this.extraAstrolabeRing && this.coreUpgraded) {
      this.extraAstrolabeRing.rotation.z -= dt * 0.55;
      this.extraAstrolabeRing.rotation.x += dt * 0.35;
    }

    // Update 100 instanced reality shards
    if (this.shardsMesh) {
      for (let i = 0; i < this.shardData.length; i++) {
        const s = this.shardData[i];
        const drift = (Math.sin(elapsedTime * 0.65 + s.phase) * 0.5 + 0.5) * 1.4;
        _vec3.copy(s.basePos).addScaledVector(s.velDir, drift);
        const fadeScale = s.scale * (1.0 - drift * 0.32);

        _euler.set(
          elapsedTime * s.rotSpeed.x + s.phase,
          elapsedTime * s.rotSpeed.y,
          elapsedTime * s.rotSpeed.z
        );
        _quat.setFromEuler(_euler);
        _dummy.position.copy(_vec3);
        _dummy.quaternion.copy(_quat);
        _dummy.scale.setScalar(Math.max(0.05, fadeScale));
        _dummy.updateMatrix();
        this.shardsMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.shardsMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.astrolabeRings.length = 0;
    this.shardData.length = 0;
    this.scene.remove(this.root);
  }
}
