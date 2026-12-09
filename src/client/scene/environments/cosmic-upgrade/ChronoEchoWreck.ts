import * as THREE from 'three';

export interface ChronoEchoWreckOptions {
  scene: THREE.Scene;
  wreckPosition: THREE.Vector3;
  getGroundHeight: (x: number, z: number) => number;
}

// Reusable scratch objects (Zero GC Allocation in update)
const _dummy = new THREE.Object3D();
const _euler = new THREE.Euler();

interface DebrisPiece {
  basePos: THREE.Vector3;
  liftHeight: number;
  rotSpeed: THREE.Vector3;
  phase: number;
  scale: THREE.Vector3;
}

// Morse code SOS timing pattern (... --- ...)
const MORSE_CYCLE_DURATION = 4.8;

/**
 * MODULE 6: ChronoEchoWreck
 * - Ground integration: scorch decal beneath hull + InstancedMesh furrow debris trail
 * - Emissive Morse-code distress beacon (0 PointLights)
 * - 6-second expanding hexagonal ScanPulseShader sphere when player enters 20m radius
 * - 40 zero-G levitating debris pieces + glowing dashed wireframe impact trajectory hologram
 */
export class ChronoEchoWreck {
  private readonly scene: THREE.Scene;
  private readonly root = new THREE.Group();
  private readonly wreckPos: THREE.Vector3;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private beaconMat: THREE.MeshBasicMaterial | null = null;
  private pulseMesh: THREE.Mesh | null = null;
  private pulseMat: THREE.ShaderMaterial | null = null;
  private trajectoryMat: THREE.ShaderMaterial | null = null;
  private debrisMesh: THREE.InstancedMesh | null = null;
  private readonly debris: DebrisPiece[] = [];

  private pulseTimer = 6.0;
  private pulseActive = false;
  private echoStrength = 0;
  private wasInRange = false;

  constructor(options: ChronoEchoWreckOptions) {
    this.scene = options.scene;
    this.wreckPos = options.wreckPosition.clone();
    this.root.name = 'CosmicUpgrade_ChronoEchoWreck';
    this.scene.add(this.root);

    this.buildScorchDecal();
    this.buildFurrowDebris(options.getGroundHeight);
    this.buildDistressBeacon();
    this.buildScanPulseSphere();
    this.buildZeroGDebris(options.getGroundHeight);
    this.buildTrajectoryHologram();
  }

  private buildScorchDecal(): void {
    const geo = new THREE.CircleGeometry(14.0, 32);
    geo.rotateX(-Math.PI / 2);
    this.geometries.push(geo);

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vec2 c = vUv - 0.5;
          float r = length(c) * 2.0;
          float core = 1.0 - smoothstep(0.15, 0.98, r);
          float emberRing = smoothstep(0.45, 0.62, r) * (1.0 - smoothstep(0.62, 0.78, r));
          vec3 col = mix(vec3(0.02, 0.02, 0.03), vec3(0.45, 0.16, 0.05), emberRing * 0.45);
          gl_FragColor = vec4(col, core * 0.78);
        }
      `
    });
    this.materials.push(mat);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'ChronoEcho_ScorchDecal';
    mesh.position.set(this.wreckPos.x, this.wreckPos.y + 0.08, this.wreckPos.z);
    this.root.add(mesh);
  }

  private buildFurrowDebris(getGroundHeight: (x: number, z: number) => number): void {
    const geo = new THREE.DodecahedronGeometry(0.55, 0);
    this.geometries.push(geo);

    const mat = new THREE.MeshStandardMaterial({
      color: 0x181b24,
      roughness: 0.88,
      metalness: 0.25,
      flatShading: true
    });
    this.materials.push(mat);

    const count = 36;
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.name = 'ChronoEcho_FurrowDebris';
    mesh.frustumCulled = false;

    for (let i = 0; i < count; i++) {
      const t = i / count;
      const side = i % 2 === 0 ? 1 : -1;
      // Trail extending behind the wreck toward (+X, +Z)
      const along = 4.0 + t * 22.0;
      const spread = side * (2.2 + (1.0 - t) * 3.5 + Math.sin(i * 3.7) * 0.8);
      const x = this.wreckPos.x - along * 0.65 + spread * 0.75;
      const z = this.wreckPos.z + along * 0.75 + spread * 0.65;
      const y = getGroundHeight(x, z);

      _dummy.position.set(x, y + 0.15, z);
      _dummy.rotation.set(i * 0.7, i * 1.3, i * 0.4);
      const s = 0.55 + ((i * 0.31) % 1.1);
      _dummy.scale.set(s * 1.2, s * 0.65, s);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.root.add(mesh);
  }

  private buildDistressBeacon(): void {
    const geo = new THREE.SphereGeometry(0.32, 12, 12);
    this.geometries.push(geo);

    this.beaconMat = new THREE.MeshBasicMaterial({
      color: 0xff3b30,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.materials.push(this.beaconMat);

    const mesh = new THREE.Mesh(geo, this.beaconMat);
    mesh.name = 'ChronoEcho_MorseBeacon';
    mesh.position.set(this.wreckPos.x + 1.2, this.wreckPos.y + 3.4, this.wreckPos.z - 0.8);
    this.root.add(mesh);
  }

  private buildScanPulseSphere(): void {
    const geo = new THREE.SphereGeometry(1.0, 32, 24);
    this.geometries.push(geo);

    this.pulseMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 }
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        varying vec3 vLocalPos;

        void main() {
          vLocalPos = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal + vec3(1e-6));
          vViewDirW = normalize((cameraPosition - wp.xyz) + vec3(1e-6));
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uProgress;
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        varying vec3 vLocalPos;

        // Compact hexagonal grid pattern
        float hexGrid(vec2 p) {
          p *= 16.0;
          vec2 r = vec2(1.0, 1.73205);
          vec2 h = r * 0.5;
          vec2 a = mod(p, r) - h;
          vec2 b = mod(p - h, r) - h;
          vec2 gv = dot(a, a) < dot(b, b) ? a : b;
          float d = max(abs(gv.x), dot(abs(gv), normalize(r)));
          return smoothstep(0.42, 0.49, d);
        }

        void main() {
          vec3 N = normalize(vNormalW + vec3(1e-6));
          vec3 V = normalize(vViewDirW + vec3(1e-6));
          float fresnel = pow(max(1.0 - abs(dot(N, V)), 0.0001), 2.2);

          vec2 sphUv = vec2(atan(vLocalPos.z, vLocalPos.x) / 6.2831853, acos(clamp(vLocalPos.y, -1.0, 1.0)) / 3.14159);
          float hex = hexGrid(sphUv);

          float fade = sin(uProgress * 3.14159);
          vec3 col = mix(vec3(0.15, 0.82, 1.0), vec3(0.68, 0.95, 1.2), hex);
          float alpha = (fresnel * 0.72 + hex * fresnel * 0.85) * fade * 0.78;
          gl_FragColor = vec4(col * 1.4, alpha);
        }
      `
    });
    this.materials.push(this.pulseMat);

    this.pulseMesh = new THREE.Mesh(geo, this.pulseMat);
    this.pulseMesh.name = 'ChronoEcho_ScanPulse';
    this.pulseMesh.position.set(this.wreckPos.x, this.wreckPos.y + 1.2, this.wreckPos.z);
    this.pulseMesh.visible = false;
    this.root.add(this.pulseMesh);
  }

  private buildZeroGDebris(getGroundHeight: (x: number, z: number) => number): void {
    const geo = new THREE.BoxGeometry(0.65, 0.22, 0.48);
    this.geometries.push(geo);

    const mat = new THREE.MeshStandardMaterial({
      color: 0x2a3142,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.25,
      roughness: 0.42,
      metalness: 0.72
    });
    this.materials.push(mat);

    const count = 40;
    this.debrisMesh = new THREE.InstancedMesh(geo, mat, count);
    this.debrisMesh.name = 'ChronoEcho_ZeroGDebris';
    this.debrisMesh.frustumCulled = false;
    this.root.add(this.debrisMesh);

    for (let i = 0; i < count; i++) {
      const h1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
      const h2 = Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1;
      const ang = (i / count) * Math.PI * 2 + h1 * 0.5;
      const rad = 3.8 + h2 * 11.5;
      const x = this.wreckPos.x + Math.cos(ang) * rad;
      const z = this.wreckPos.z + Math.sin(ang) * rad;
      const y = getGroundHeight(x, z) + 0.12;

      this.debris.push({
        basePos: new THREE.Vector3(x, y, z),
        liftHeight: 0.5 + h1 * 2.3,
        rotSpeed: new THREE.Vector3((h1 - 0.5) * 1.4, (h2 - 0.5) * 1.4, (h1 - 0.5) * 1.1),
        phase: h2 * Math.PI * 2,
        scale: new THREE.Vector3(0.5 + h1 * 0.9, 0.4 + h2 * 0.7, 0.5 + h2 * 0.8)
      });
    }
  }

  private buildTrajectoryHologram(): void {
    const start = new THREE.Vector3(
      this.wreckPos.x - 48,
      this.wreckPos.y + 46,
      this.wreckPos.z + 44
    );
    const mid = new THREE.Vector3(
      this.wreckPos.x - 20,
      this.wreckPos.y + 18,
      this.wreckPos.z + 18
    );
    const end = new THREE.Vector3(
      this.wreckPos.x,
      this.wreckPos.y + 1.6,
      this.wreckPos.z
    );

    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const geo = new THREE.TubeGeometry(curve, 48, 0.32, 8, false);
    this.geometries.push(geo);

    this.trajectoryMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      wireframe: true,
      uniforms: {
        uTime: { value: 0 },
        uEcho: { value: 0 }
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
        uniform float uEcho;
        varying vec2 vUv;
        void main() {
          float dash = step(0.45, fract(vUv.x * 16.0 - uTime * 1.6));
          float fade = smoothstep(0.0, 0.15, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
          vec3 col = mix(vec3(0.22, 0.85, 1.0), vec3(1.0, 0.55, 0.25), vUv.x);
          gl_FragColor = vec4(col * 1.4, dash * fade * uEcho * 0.85);
        }
      `
    });
    this.materials.push(this.trajectoryMat);

    const mesh = new THREE.Mesh(geo, this.trajectoryMat);
    mesh.name = 'ChronoEcho_TrajectoryHologram';
    this.root.add(mesh);
  }

  private sampleMorseSOS(elapsedTime: number): number {
    const t = elapsedTime % MORSE_CYCLE_DURATION;
    // 3 short dots (0..1.0), 3 long dashes (1.4..3.2), 3 short dots (3.5..4.5)
    if (t < 0.18 || (t > 0.34 && t < 0.52) || (t > 0.68 && t < 0.86)) return 1.0;
    if ((t > 1.3 && t < 1.75) || (t > 1.95 && t < 2.4) || (t > 2.6 && t < 3.05)) return 1.0;
    if ((t > 3.4 && t < 3.58) || (t > 3.74 && t < 3.92) || (t > 4.08 && t < 4.26)) return 1.0;
    return 0.08;
  }

  public update(
    delta: number,
    elapsedTime: number,
    playerPosition: THREE.Vector3,
    _camera: THREE.Camera
  ): void {
    const dt = Math.min(delta, 0.05);

    // 1. Morse-code distress beacon
    if (this.beaconMat) {
      this.beaconMat.opacity = this.sampleMorseSOS(elapsedTime);
    }

    // 2. Proximity check (< 20m) triggers 6s ScanPulse cycle immediately on entry
    const dist = playerPosition.distanceTo(this.wreckPos);
    const inRange = dist < 20.0;

    if (inRange) {
      if (!this.wasInRange) {
        this.pulseTimer = 0;
        this.pulseActive = true;
      } else {
        this.pulseTimer += dt;
        if (this.pulseTimer >= 6.0) {
          this.pulseTimer = 0;
          this.pulseActive = true;
        }
      }
    }
    this.wasInRange = inRange;

    // Update expanding scan pulse sphere (2.4s expansion)
    if (this.pulseMesh && this.pulseMat) {
      if (this.pulseActive) {
        const progress = this.pulseTimer / 2.4;
        if (progress >= 1.0) {
          this.pulseActive = false;
          this.pulseMesh.visible = false;
        } else {
          this.pulseMesh.visible = true;
          const radius = 1.5 + progress * 22.0;
          this.pulseMesh.scale.setScalar(radius);
          this.pulseMat.uniforms.uTime.value = elapsedTime;
          this.pulseMat.uniforms.uProgress.value = progress;
        }
      }
    }

    // Smooth echo strength for zero-G levitation & trajectory hologram
    const targetEcho = inRange ? 1.0 : 0.0;
    this.echoStrength += (targetEcho - this.echoStrength) * Math.min(1.0, dt * 1.8);

    if (this.trajectoryMat) {
      this.trajectoryMat.uniforms.uTime.value = elapsedTime;
      this.trajectoryMat.uniforms.uEcho.value = this.echoStrength;
    }

    // 3. Update 40 zero-G debris pieces
    if (this.debrisMesh) {
      for (let i = 0; i < this.debris.length; i++) {
        const d = this.debris[i];
        const bob = Math.sin(elapsedTime * 1.3 + d.phase) * 0.25 * this.echoStrength;
        const y = d.basePos.y + d.liftHeight * this.echoStrength + bob;

        _dummy.position.set(d.basePos.x, y, d.basePos.z);
        _euler.set(
          d.phase + elapsedTime * d.rotSpeed.x * this.echoStrength,
          d.phase + elapsedTime * d.rotSpeed.y * this.echoStrength,
          d.phase + elapsedTime * d.rotSpeed.z * this.echoStrength
        );
        _dummy.quaternion.setFromEuler(_euler);
        _dummy.scale.copy(d.scale);
        _dummy.updateMatrix();
        this.debrisMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.debrisMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.debris.length = 0;
    this.scene.remove(this.root);
  }
}
