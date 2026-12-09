import * as THREE from 'three';

export interface TimeDilationFieldOptions {
  scene: THREE.Scene;
  fieldCenter: THREE.Vector3;
  blackHoleCenter: THREE.Vector3;
}

// Reusable scratch objects (Zero GC Allocation in update)
const _dummy = new THREE.Object3D();
const _vec3 = new THREE.Vector3();
const _prevPos = new THREE.Vector3();
const _velDir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();

interface BoulderOrbit {
  radius: number;
  angle: number;
  angularSpeed: number;
  baseY: number;
  bobAmp: number;
  bobFreq: number;
  rotSpeed: THREE.Vector3;
  rotState: THREE.Vector3;
  scale: THREE.Vector3;
  phase: number;
}

interface StreamerParticle {
  t: number;
  speed: number;
  spiralRadius: number;
  spiralTurns: number;
  phase: number;
  scale: number;
}

/**
 * MODULE 4: TimeDilationField
 * - 280 InstancedMesh angular orbital boulders in 3 size tiers around the Gravity Rift
 * - Real-time distance-based timeScale = clamp(smoothstep(dist, 6, 32), 0.06, 1.0)
 * - 200 InstancedMesh velocity-aligned AccretionStreamers spiraling from ground into the Black Hole
 * - Billboarded Gravitational Lensing Halo Fresnel ring around the Black Hole
 */
export class TimeDilationField {
  private readonly scene: THREE.Scene;
  private readonly root = new THREE.Group();
  private readonly fieldCenter: THREE.Vector3;
  private readonly blackHoleCenter: THREE.Vector3;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private boulderMesh: THREE.InstancedMesh | null = null;
  private readonly boulders: BoulderOrbit[] = [];

  private streamerMesh: THREE.InstancedMesh | null = null;
  private readonly streamers: StreamerParticle[] = [];

  private lensingMesh: THREE.Mesh | null = null;
  private lensingMat: THREE.ShaderMaterial | null = null;

  private localTime = 0;
  private nebulaLift = 0;

  constructor(options: TimeDilationFieldOptions) {
    this.scene = options.scene;
    this.fieldCenter = options.fieldCenter.clone();
    this.blackHoleCenter = options.blackHoleCenter.clone();

    this.root.name = 'CosmicUpgrade_TimeDilationField';
    this.scene.add(this.root);

    this.buildOrbitalBoulders();
    this.buildAccretionStreamers();
    this.buildGravitationalLensingHalo();
  }

  private buildOrbitalBoulders(): void {
    // Craggy angular rock geometry
    const geo = new THREE.IcosahedronGeometry(0.85, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n = 0.78 + 0.34 * Math.abs(Math.sin(vx * 4.1 + vy * 3.7 + vz * 2.9));
      pos.setXYZ(i, vx * n, vy * n * 0.85, vz * n);
    }
    geo.computeVertexNormals();
    this.geometries.push(geo);

    const mat = new THREE.MeshStandardMaterial({
      color: 0x1a1e2e,
      roughness: 0.86,
      metalness: 0.16,
      flatShading: true
    });
    this.materials.push(mat);

    const count = 280;
    this.boulderMesh = new THREE.InstancedMesh(geo, mat, count);
    this.boulderMesh.name = 'TimeDilation_OrbitalBoulders';
    this.boulderMesh.frustumCulled = false;
    this.boulderMesh.castShadow = true;
    this.boulderMesh.receiveShadow = true;
    this.root.add(this.boulderMesh);

    for (let i = 0; i < count; i++) {
      const h1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
      const h2 = Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1;
      const h3 = Math.abs(Math.sin(i * 39.425) * 43758.5453) % 1;

      // 3 size tiers: small debris (60%), medium (30%), large boulders (10%)
      let baseScale = 0.28 + h3 * 0.35;
      if (i % 10 === 0) baseScale = 1.35 + h3 * 0.95;
      else if (i % 3 === 0) baseScale = 0.65 + h3 * 0.55;

      this.boulders.push({
        radius: 9.0 + h1 * 29.0,
        angle: h2 * Math.PI * 2,
        angularSpeed: (0.28 + (1.0 - h1) * 0.55) * (i % 2 === 0 ? 1 : -0.7),
        baseY: 1.4 + h3 * 16.5,
        bobAmp: 0.4 + h2 * 1.1,
        bobFreq: 0.8 + h1 * 1.4,
        rotSpeed: new THREE.Vector3(
          (h1 - 0.5) * 2.2,
          (h2 - 0.5) * 2.2,
          (h3 - 0.5) * 2.2
        ),
        rotState: new THREE.Vector3(h1 * 6.28, h2 * 6.28, h3 * 6.28),
        scale: new THREE.Vector3(
          baseScale * (0.8 + h1 * 0.5),
          baseScale * (0.7 + h2 * 0.5),
          baseScale * (0.8 + h3 * 0.5)
        ),
        phase: h1 * Math.PI * 2
      });
    }
  }

  private buildAccretionStreamers(): void {
    // Velocity-aligned elongated streak quad
    const geo = new THREE.PlaneGeometry(0.24, 3.2);
    this.geometries.push(geo);

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColorInner: { value: new THREE.Color(0xffb86c) },
        uColorOuter: { value: new THREE.Color(0x38bdf8) }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColorInner;
        uniform vec3 uColorOuter;
        varying vec2 vUv;
        void main() {
          float along = sin(vUv.y * 3.14159);
          float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
          float core = pow(max(across, 0.0001), 2.0) * pow(max(along, 0.0001), 1.2);
          vec3 col = mix(uColorOuter, uColorInner, smoothstep(0.2, 0.85, vUv.y));
          gl_FragColor = vec4(col * 1.45, core * 0.82);
        }
      `
    });
    this.materials.push(mat);

    const count = 200;
    this.streamerMesh = new THREE.InstancedMesh(geo, mat, count);
    this.streamerMesh.name = 'TimeDilation_AccretionStreamers';
    this.streamerMesh.frustumCulled = false;
    this.root.add(this.streamerMesh);

    for (let i = 0; i < count; i++) {
      const h1 = Math.abs(Math.sin(i * 17.13) * 43758.5453) % 1;
      const h2 = Math.abs(Math.sin(i * 53.71) * 43758.5453) % 1;
      this.streamers.push({
        t: h1,
        speed: 0.06 + h2 * 0.08,
        spiralRadius: 8.0 + h1 * 24.0,
        spiralTurns: 1.5 + h2 * 2.0,
        phase: h2 * Math.PI * 2,
        scale: 0.65 + h1 * 1.15
      });
    }
  }

  private buildGravitationalLensingHalo(): void {
    const geo = new THREE.PlaneGeometry(92, 92);
    this.geometries.push(geo);

    this.lensingMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;

        void main() {
          vec2 c = vUv - 0.5;
          float r = length(c) * 2.0;
          float ang = atan(c.y, c.x);

          // Ultra-thin Fresnel gravitational lensing ring with subtle Einstein-ring ripple
          float ripple = 0.012 * sin(ang * 6.0 + uTime * 1.1) + 0.006 * cos(ang * 11.0 - uTime * 1.7);
          float ringDist = abs(r - (0.76 + ripple));
          float ring = smoothstep(0.055, 0.004, ringDist);

          vec3 col = mix(vec3(0.45, 0.78, 1.1), vec3(1.15, 0.72, 0.35), 0.5 + 0.5 * sin(ang * 2.0 + uTime * 0.4));
          gl_FragColor = vec4(col * 0.85, ring * 0.52);
        }
      `
    });
    this.materials.push(this.lensingMat);

    this.lensingMesh = new THREE.Mesh(geo, this.lensingMat);
    this.lensingMesh.name = 'TimeDilation_GravitationalLensingHalo';
    this.lensingMesh.position.copy(this.blackHoleCenter);
    this.root.add(this.lensingMesh);
  }

  private sampleStreamerPos(s: StreamerParticle, t: number, target: THREE.Vector3): void {
    const clampedT = THREE.MathUtils.clamp(t, 0, 1);
    const invT = 1.0 - clampedT;
    const rad = s.spiralRadius * Math.pow(Math.max(invT, 0.0001), 0.85);
    const ang = s.phase + clampedT * Math.PI * 2 * s.spiralTurns;

    // Interpolate smoothly from fieldCenter ground up into blackHoleCenter
    target.lerpVectors(this.fieldCenter, this.blackHoleCenter, Math.pow(Math.max(clampedT, 0.0001), 1.15));
    target.x += Math.cos(ang) * rad;
    target.z += Math.sin(ang) * rad;
    target.y += Math.sin(clampedT * Math.PI) * 6.5;
  }

  public setNebulaLift(val: number): void {
    this.nebulaLift = THREE.MathUtils.clamp(val, 0, 1);
  }

  public update(
    delta: number,
    elapsedTime: number,
    playerPosition: THREE.Vector3,
    camera: THREE.Camera
  ): void {
    const dt = Math.min(delta, 0.05);

    // Distance-based Relativistic Time Dilation
    const dist = playerPosition.distanceTo(this.fieldCenter);
    const timeScale = THREE.MathUtils.clamp(
      THREE.MathUtils.smoothstep(dist, 6.0, 32.0),
      0.06,
      1.0
    );
    const scaledDt = dt * timeScale;
    this.localTime += scaledDt;

    // 1. Update 280 orbital boulders
    if (this.boulderMesh) {
      const liftY = this.nebulaLift * 2.2;
      for (let i = 0; i < this.boulders.length; i++) {
        const b = this.boulders[i];
        b.angle += b.angularSpeed * scaledDt;
        b.rotState.x += b.rotSpeed.x * scaledDt;
        b.rotState.y += b.rotSpeed.y * scaledDt;
        b.rotState.z += b.rotSpeed.z * scaledDt;

        const x = this.fieldCenter.x + Math.cos(b.angle) * b.radius;
        const z = this.fieldCenter.z + Math.sin(b.angle) * b.radius;
        const y =
          this.fieldCenter.y +
          b.baseY +
          liftY +
          Math.sin(this.localTime * b.bobFreq + b.phase) * b.bobAmp;

        _dummy.position.set(x, y, z);
        _euler.set(b.rotState.x, b.rotState.y, b.rotState.z);
        _dummy.quaternion.setFromEuler(_euler);
        _dummy.scale.copy(b.scale);
        _dummy.updateMatrix();
        this.boulderMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.boulderMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Update 200 velocity-aligned accretion streamers
    if (this.streamerMesh) {
      for (let i = 0; i < this.streamers.length; i++) {
        const s = this.streamers[i];
        s.t = (s.t + s.speed * scaledDt) % 1.0;

        this.sampleStreamerPos(s, s.t, _vec3);
        this.sampleStreamerPos(s, Math.max(0, s.t - 0.015), _prevPos);
        _velDir.subVectors(_vec3, _prevPos);
        if (_velDir.lengthSq() > 1e-8) {
          _velDir.normalize();
          _quat.setFromUnitVectors(_up, _velDir);
        } else {
          _quat.identity();
        }

        const fadeScale = s.scale * Math.sin(s.t * Math.PI);
        _dummy.position.copy(_vec3);
        _dummy.quaternion.copy(_quat);
        _dummy.scale.set(fadeScale, fadeScale * (0.8 + s.t * 1.4), fadeScale);
        _dummy.updateMatrix();
        this.streamerMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.streamerMesh.instanceMatrix.needsUpdate = true;
    }

    // 3. Billboard Gravitational Lensing Halo toward camera
    if (this.lensingMesh && this.lensingMat) {
      this.lensingMesh.quaternion.copy(camera.quaternion);
      this.lensingMat.uniforms.uTime.value = elapsedTime;
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.boulders.length = 0;
    this.streamers.length = 0;
    this.scene.remove(this.root);
  }
}
