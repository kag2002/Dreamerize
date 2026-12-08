import * as THREE from 'three';

const FLAME_BREATHING_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Hinokami Kagura / Sun & Flame Breathing sinuous glowing ribbon slash shader.
 * Produces an animated blazing stroke racing gracefully along a 3D curved arc
 * with white-gold core, rolling flame tongues, and burning crimson edges.
 */
const FLAME_BREATHING_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uOffset;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    // Traveling slash head along the closed curve (0..1)
    float head = fract(uTime * uSpeed + uOffset);
    float distBehind = fract(head - vUv.x);

    // Tapered arc length (active slash occupies ~36% of the closed loop)
    float trailMask = smoothstep(0.38, 0.02, distBehind) * smoothstep(0.0, 0.035, distBehind);
    if (trailMask < 0.005) discard;

    // Cross-section across ribbon width with flame licking turbulence
    float n1 = noise(vec2(vUv.x * 26.0 - uTime * 3.8, vUv.y * 5.0));
    float n2 = noise(vec2(vUv.x * 52.0 - uTime * 6.5, vUv.y * 10.0));
    float flameEdge = abs(vUv.y - 0.5) * 2.0;
    float displaced = flameEdge + (n1 - 0.5) * 0.42 + (n2 - 0.5) * 0.2;

    float core = smoothstep(0.45, 0.0, displaced);
    float body = smoothstep(0.95, 0.12, displaced);

    // Hinokami Kagura solar palette: blazing white-gold -> fiery amber -> deep vermilion crimson
    vec3 colOuter = vec3(0.95, 0.16, 0.04);
    vec3 colMid = vec3(1.0, 0.55, 0.12);
    vec3 colCore = vec3(1.0, 0.96, 0.78);

    vec3 color = mix(colOuter, colMid, smoothstep(0.1, 0.75, body));
    color = mix(color, colCore, core * (0.7 + 0.3 * n2));

    float alpha = body * trailMask * (0.75 + 0.25 * n1);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(color * 1.45, alpha);
  }
`;

interface PetalState {
  basePos: THREE.Vector3;
  rot: THREE.Euler;
  rotSpeed: THREE.Vector3;
  driftPhase: number;
  driftSpeed: number;
  scale: number;
}

const _matP = new THREE.Matrix4();
const _posP = new THREE.Vector3();
const _quatP = new THREE.Quaternion();
const _scaleP = new THREE.Vector3();

/**
 * Builds a flat twisted ribbon BufferGeometry along a 3D CatmullRomCurve3
 */
function buildRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  width: number,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(segments, true);
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const side = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    curve.getPointAt(u, pt);
    // Gentle calligraphic ribbon twist along the sweep
    const twist = u * Math.PI * 4;
    side
      .copy(frames.normals[i])
      .multiplyScalar(Math.cos(twist))
      .addScaledVector(frames.binormals[i], Math.sin(twist))
      .normalize()
      .multiplyScalar(width * 0.5);

    const vIdx = i * 2;
    positions[vIdx * 3] = pt.x - side.x;
    positions[vIdx * 3 + 1] = pt.y - side.y;
    positions[vIdx * 3 + 2] = pt.z - side.z;

    positions[(vIdx + 1) * 3] = pt.x + side.x;
    positions[(vIdx + 1) * 3 + 1] = pt.y + side.y;
    positions[(vIdx + 1) * 3 + 2] = pt.z + side.z;

    uvs[vIdx * 2] = u;
    uvs[vIdx * 2 + 1] = 0;
    uvs[(vIdx + 1) * 2] = u;
    uvs[(vIdx + 1) * 2 + 1] = 1;

    if (i < segments) {
      const a = vIdx;
      const b = vIdx + 1;
      const c = vIdx + 2;
      const d = vIdx + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted curved Wisteria flower petal geometry
 */
function buildWisteriaPetalGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.26);
  shape.bezierCurveTo(0.22, -0.14, 0.24, 0.14, 0, 0.3);
  shape.bezierCurveTo(-0.24, 0.14, -0.22, -0.14, 0, -0.26);
  const geo = new THREE.ShapeGeometry(shape, 5);
  // Subtle organic cup bend
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, (x * x + y * y) * 0.45);
  }
  geo.computeVertexNormals();
  return geo;
}

export class BreathingFxSystem {
  public readonly group = new THREE.Group();

  private flameMats: THREE.ShaderMaterial[] = [];

  // Thunder Breathing lightning arc pool
  private thunderLine!: THREE.LineSegments;
  private thunderGlowLine!: THREE.LineSegments;
  private thunderMat!: THREE.LineBasicMaterial;
  private thunderGlowMat!: THREE.LineBasicMaterial;
  private thunderLight!: THREE.PointLight;
  private thunderTimer = 2.4;
  private thunderFlash = 0;

  // Wisteria Petals (Hoa Tử Đằng)
  private petalMesh!: THREE.InstancedMesh;
  private petals: PetalState[] = [];

  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  constructor() {
    this.buildFlameRibbons();
    this.buildThunderBreathing();
    this.buildWisteriaPetals();
  }

  private buildFlameRibbons(): void {
    // Ribbon 1: Sweeping gracefully around the central chasm mid-depth
    const curve1 = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-26, 26, -16),
        new THREE.Vector3(22, 16, -24),
        new THREE.Vector3(32, -8, 12),
        new THREE.Vector3(6, -24, 30),
        new THREE.Vector3(-28, -10, 18),
        new THREE.Vector3(-34, 12, -4),
      ],
      true,
    );

    // Ribbon 2: Deep abyss spiral slash rising through the vertical firelight chasm
    const curve2 = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(16, -68, 14),
        new THREE.Vector3(-18, -36, 18),
        new THREE.Vector3(-20, 4, -18),
        new THREE.Vector3(18, 42, -16),
        new THREE.Vector3(24, 10, 22),
        new THREE.Vector3(-12, -26, -22),
      ],
      true,
    );

    const configs = [
      { curve: curve1, width: 2.35, speed: 0.145, offset: 0.0 },
      { curve: curve2, width: 2.75, speed: 0.115, offset: 0.52 },
    ];

    for (const cfg of configs) {
      const geo = buildRibbonGeometry(cfg.curve, 160, cfg.width);
      this.disposableGeos.push(geo);

      const mat = new THREE.ShaderMaterial({
        vertexShader: FLAME_BREATHING_VERTEX,
        fragmentShader: FLAME_BREATHING_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uSpeed: { value: cfg.speed },
          uOffset: { value: cfg.offset },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      this.disposableMats.push(mat);
      this.flameMats.push(mat);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 4;
      this.group.add(mesh);
    }
  }

  private buildThunderBreathing(): void {
    // Allocate 64 line segments (128 vertices) for crisp jagged lightning + forks
    const maxVerts = 128;
    const geo1 = new THREE.BufferGeometry();
    geo1.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxVerts * 3), 3));
    const geo2 = new THREE.BufferGeometry();
    geo2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxVerts * 3), 3));
    this.disposableGeos.push(geo1, geo2);

    this.thunderMat = new THREE.LineBasicMaterial({
      color: 0xfff4a8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.thunderGlowMat = new THREE.LineBasicMaterial({
      color: 0xffb824,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposableMats.push(this.thunderMat, this.thunderGlowMat);

    this.thunderLine = new THREE.LineSegments(geo1, this.thunderMat);
    this.thunderLine.frustumCulled = false;
    this.thunderLine.renderOrder = 5;

    this.thunderGlowLine = new THREE.LineSegments(geo2, this.thunderGlowMat);
    this.thunderGlowLine.frustumCulled = false;
    this.thunderGlowLine.renderOrder = 4;

    this.thunderLight = new THREE.PointLight(0xffe066, 0, 85, 1.4);

    this.group.add(this.thunderLine, this.thunderGlowLine, this.thunderLight);
  }

  private fireThunderArc(): void {
    // Pick a dramatic slash trajectory across the mid/deep chasm
    const angleA = Math.random() * Math.PI * 2;
    const angleB = angleA + Math.PI * (0.65 + Math.random() * 0.7);
    const rA = 20 + Math.random() * 34;
    const rB = 22 + Math.random() * 38;
    const yA = (Math.random() - 0.5) * 90;
    const yB = yA + (Math.random() - 0.5) * 48;

    const start = new THREE.Vector3(Math.cos(angleA) * rA, yA, Math.sin(angleA) * rA);
    const end = new THREE.Vector3(Math.cos(angleB) * rB, yB, Math.sin(angleB) * rB);

    const mainSteps = 28;
    const arr1 = (this.thunderLine.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
    const arr2 = (this.thunderGlowLine.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
    arr1.fill(0);
    arr2.fill(0);

    let vCursor = 0;
    const pushSeg = (a: THREE.Vector3, b: THREE.Vector3, jitter: number) => {
      if (vCursor + 2 > 128) return;
      arr1[vCursor * 3] = a.x;
      arr1[vCursor * 3 + 1] = a.y;
      arr1[vCursor * 3 + 2] = a.z;
      arr1[(vCursor + 1) * 3] = b.x;
      arr1[(vCursor + 1) * 3 + 1] = b.y;
      arr1[(vCursor + 1) * 3 + 2] = b.z;

      // Secondary golden aura offset slightly for crisp thickness
      arr2[vCursor * 3] = a.x + jitter;
      arr2[vCursor * 3 + 1] = a.y - jitter * 0.6;
      arr2[vCursor * 3 + 2] = a.z + jitter;
      arr2[(vCursor + 1) * 3] = b.x - jitter;
      arr2[(vCursor + 1) * 3 + 1] = b.y + jitter * 0.6;
      arr2[(vCursor + 1) * 3 + 2] = b.z - jitter;
      vCursor += 2;
    };

    const prev = start.clone();
    const cur = new THREE.Vector3();
    for (let i = 1; i <= mainSteps; i++) {
      const t = i / mainSteps;
      cur.lerpVectors(start, end, t);
      if (i < mainSteps) {
        const amp = Math.sin(t * Math.PI) * 5.2;
        cur.x += (Math.random() - 0.5) * amp;
        cur.y += (Math.random() - 0.5) * amp;
        cur.z += (Math.random() - 0.5) * amp;
      }
      pushSeg(prev, cur, 0.35);

      // Forked jagged branches off the main Thunderclap arc
      if (i > 3 && i < mainSteps - 3 && Math.random() < 0.38) {
        const forkStart = cur.clone();
        const forkDir = new THREE.Vector3(
          (Math.random() - 0.5) * 12,
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 12,
        );
        const forkMid = forkStart.clone().addScaledVector(forkDir, 0.55);
        const forkEnd = forkStart.clone().add(forkDir);
        pushSeg(forkStart, forkMid, 0.22);
        pushSeg(forkMid, forkEnd, 0.22);
      }

      prev.copy(cur);
    }

    (this.thunderLine.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.thunderGlowLine.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    this.thunderLight.position.lerpVectors(start, end, 0.5);
    this.thunderFlash = 1.0;
  }

  private buildWisteriaPetals(): void {
    const count = 300;
    const petalGeo = buildWisteriaPetalGeometry();
    this.disposableGeos.push(petalGeo);

    const petalMat = new THREE.MeshStandardMaterial({
      color: 0xdcb4ff,
      emissive: new THREE.Color(0x9a56e8),
      emissiveIntensity: 1.55,
      roughness: 0.4,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    this.disposableMats.push(petalMat);

    this.petalMesh = new THREE.InstancedMesh(petalGeo, petalMat, count);
    this.petalMesh.frustumCulled = false;

    for (let i = 0; i < count; i++) {
      // Drifting pocket along a serene upper-mid corridor zone so it reads as an ethereal Easter egg
      const ang = -0.7 + (Math.random() - 0.5) * 1.9;
      const radius = 15 + Math.random() * 28;
      const basePos = new THREE.Vector3(
        Math.cos(ang) * radius,
        6 + Math.random() * 44,
        Math.sin(ang) * radius,
      );
      this.petals.push({
        basePos,
        rot: new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI),
        rotSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * 1.6,
          (Math.random() - 0.5) * 1.6,
          (Math.random() - 0.5) * 1.6,
        ),
        driftPhase: Math.random() * Math.PI * 2,
        driftSpeed: 0.4 + Math.random() * 0.65,
        scale: 0.55 + Math.random() * 0.85,
      });

      const tint = new THREE.Color().setHSL(0.76 + (Math.random() - 0.5) * 0.06, 0.72, 0.72 + Math.random() * 0.18);
      this.petalMesh.setColorAt(i, tint);
    }
    if (this.petalMesh.instanceColor) this.petalMesh.instanceColor.needsUpdate = true;
    this.group.add(this.petalMesh);
  }

  public setEnabled(enabled: boolean): void {
    this.group.visible = enabled;
  }

  public update(dt: number, elapsed: number): void {
    if (!this.group.visible) return;

    // 1. Update Sun/Flame Breathing ribbons
    for (let i = 0; i < this.flameMats.length; i++) {
      this.flameMats[i].uniforms.uTime.value = elapsed;
    }

    // 2. Periodic Thunder Breathing flashes
    this.thunderTimer -= dt;
    if (this.thunderTimer <= 0) {
      this.fireThunderArc();
      this.thunderTimer = 3.2 + Math.random() * 3.8;
    }

    if (this.thunderFlash > 0.001) {
      this.thunderFlash = Math.max(0, this.thunderFlash - dt * 3.6);
      // High-frequency crisp electric stutter flicker
      const flicker = this.thunderFlash > 0.45 ? (Math.sin(elapsed * 95) > -0.25 ? 1.0 : 0.35) : 1.0;
      const op = this.thunderFlash * flicker;
      this.thunderMat.opacity = op;
      this.thunderGlowMat.opacity = op * 0.78;
      this.thunderLight.intensity = op * 210;
    } else {
      this.thunderMat.opacity = 0;
      this.thunderGlowMat.opacity = 0;
      this.thunderLight.intensity = 0;
    }

    // 3. Drifting Wisteria Petals
    for (let i = 0; i < this.petals.length; i++) {
      const p = this.petals[i];
      const t = elapsed * p.driftSpeed + p.driftPhase;
      _posP.set(
        p.basePos.x + Math.sin(t) * 3.2,
        p.basePos.y + Math.cos(t * 0.65) * 2.4 - ((elapsed * 0.65 + p.driftPhase * 3) % 18) + 9,
        p.basePos.z + Math.cos(t * 0.85) * 3.2,
      );
      p.rot.x += p.rotSpeed.x * dt;
      p.rot.y += p.rotSpeed.y * dt;
      p.rot.z += p.rotSpeed.z * dt;
      _quatP.setFromEuler(p.rot);
      _scaleP.setScalar(p.scale);
      _matP.compose(_posP, _quatP, _scaleP);
      this.petalMesh.setMatrixAt(i, _matP);
    }
    this.petalMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.petalMesh.dispose();
    this.disposableGeos.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
  }
}
