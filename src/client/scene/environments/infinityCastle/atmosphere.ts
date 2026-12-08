import * as THREE from 'three';

interface ShockwaveInstance {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  age: number;
  duration: number;
  active: boolean;
}

const ABYSS_RIFT_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalDir;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalDir = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

/**
 * Inspired by Reference Image 3: A searing, infinite vertical river of molten
 * gold-orange-crimson firelight slicing straight down the central abyss.
 */
const ABYSS_RIFT_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSurge;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p *= 2.05;
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    // Horizontal distance from center line of the vertical rift
    float cx = (vUv.x - 0.5) * 2.0;

    // Animated organic wavering of the firelight filament along Y
    float n1 = fbm(vec2(vUv.y * 14.0 - uTime * 0.42, vUv.x * 3.0 + uTime * 0.12));
    float n2 = fbm(vec2(vUv.y * 28.0 + uTime * 0.65, vUv.x * 5.0 - uTime * 0.18));
    float wobble = (n1 - 0.5) * 0.32 + (n2 - 0.5) * 0.14;
    float d = abs(cx + wobble);

    // Three layered light profiles: white-hot core, molten amber flame, crimson volumetric mist
    float core = exp(-d * 18.0);
    float flame = exp(-d * 5.2) * (0.65 + 0.55 * n2);
    float haze = exp(-d * 2.1) * (0.5 + 0.5 * n1);

    // Fade smoothly at extreme top/bottom ends
    float vFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);

    // Soften grazing angles on crossed planes so planes never pop harshly
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float facing = pow(abs(dot(viewDir, vNormalDir)), 0.45);

    vec3 colCore = vec3(1.0, 0.96, 0.84);
    vec3 colAmber = vec3(1.0, 0.52, 0.14);
    vec3 colCrimson = vec3(0.88, 0.18, 0.08);

    vec3 color = colCrimson * haze * 0.72 + colAmber * flame * 1.15 + colCore * core * 1.55;
    color *= (1.0 + uSurge * 0.55);

    float alpha = clamp((haze * 0.32 + flame * 0.58 + core * 0.92) * vFade * facing, 0.0, 0.92);
    if (alpha < 0.005) discard;
    gl_FragColor = vec4(color, alpha);
  }
`;

const EMBER_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSurge;

  attribute float aSize;
  attribute float aSpeed;
  attribute float aPhase;
  attribute float aKind; // 0 = fiery ember, 1 = soft golden bokeh dust

  varying float vKind;
  varying float vAlpha;
  varying float vTwinkle;

  void main() {
    vec3 pos = position;

    // Continuous upward thermal convection with wrapping across Y = [-140, 140]
    float travel = uTime * (1.8 + aSpeed * 2.6) + uSurge * 6.0;
    pos.y = mod(pos.y + travel + 140.0, 280.0) - 140.0;

    // Gentle swirling updraft drift
    float swirlAngle = uTime * (0.2 + aSpeed * 0.25) + aPhase;
    float swirlRadius = (aKind > 0.5 ? 2.4 : 1.5);
    pos.x += cos(swirlAngle + pos.y * 0.025) * swirlRadius;
    pos.z += sin(swirlAngle + pos.y * 0.025) * swirlRadius;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(4.0, -mvPosition.z);

    vKind = aKind;
    vTwinkle = 0.65 + 0.35 * sin(uTime * (2.5 + aSpeed * 3.5) + aPhase * 5.0);
    // Distance atmospheric fade
    vAlpha = smoothstep(185.0, 24.0, dist) * smoothstep(2.0, 9.0, dist);

    float basePx = aKind > 0.5 ? aSize * 1.65 : aSize;
    gl_PointSize = clamp((basePx * 195.0 * uPixelRatio) / dist, 1.5, 42.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const EMBER_FRAGMENT = /* glsl */ `
  varying float vKind;
  varying float vAlpha;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    // Soft circular bokeh orb vs crisp hot ember spark
    float orb = smoothstep(0.5, 0.08, d);
    float core = exp(-d * 7.5);

    vec3 emberCol = mix(vec3(1.0, 0.34, 0.08), vec3(1.0, 0.88, 0.52), core);
    vec3 bokehCol = mix(vec3(1.0, 0.62, 0.22), vec3(1.0, 0.92, 0.68), orb);

    vec3 col = mix(emberCol, bokehCol, vKind);
    float alpha = mix(core * 0.95 + orb * 0.28, orb * 0.42, vKind) * vAlpha * vTwinkle;
    gl_FragColor = vec4(col, alpha);
  }
`;

const GODRAY_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const GODRAY_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    // Soft Fresnel attenuation so cylindrical edges vanish seamlessly
    float fresnel = pow(abs(dot(viewDir, vNormalWorld)), 1.9);

    // Smooth longitudinal fade from source to tip
    float along = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.12, vUv.y);

    // Subtle drifting dust shaft striations
    float shimmer = 0.78 + 0.22 * sin(vUv.x * 18.0 + uTime * 0.45 + vUv.y * 5.0);

    float alpha = fresnel * along * shimmer * uOpacity;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const SHOCKWAVE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHOCKWAVE_FRAGMENT = /* glsl */ `
  uniform float uProgress;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    // Expanding double-ring shockwave wave front
    float front1 = smoothstep(0.08, 0.0, abs(r - uProgress));
    float front2 = smoothstep(0.14, 0.0, abs(r - (uProgress - 0.13))) * 0.55;
    float fade = pow(1.0 - uProgress, 1.5);

    vec3 col = mix(vec3(1.0, 0.38, 0.12), vec3(1.0, 0.92, 0.68), front1);
    float alpha = (front1 + front2) * fade * 0.85;
    if (alpha < 0.005) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

export class CastleAtmosphere {
  public readonly group = new THREE.Group();
  private riftMaterial!: THREE.ShaderMaterial;
  private emberMaterial!: THREE.ShaderMaterial;
  private godRayMaterials: THREE.ShaderMaterial[] = [];
  private shockwaves: ShockwaveInstance[] = [];
  private nextShockwaveIdx = 0;
  private surgeIntensity = 0;

  private disposableGeos: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  constructor(pixelRatio: number) {
    this.buildCentralAbyssRift();
    this.buildEmbersAndDust(pixelRatio);
    this.buildVolumetricGodRays();
    this.buildShockwavePool();
  }

  private buildCentralAbyssRift(): void {
    // Three intersecting vertical planes forming a volumetric 360-degree blazing rift down the abyss (Image 3)
    const riftGeo = new THREE.PlaneGeometry(24, 380, 1, 1);
    this.disposableGeos.push(riftGeo);

    this.riftMaterial = new THREE.ShaderMaterial({
      vertexShader: ABYSS_RIFT_VERTEX,
      fragmentShader: ABYSS_RIFT_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uSurge: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.disposableMats.push(this.riftMaterial);

    for (let i = 0; i < 3; i++) {
      const plane = new THREE.Mesh(riftGeo, this.riftMaterial);
      plane.rotation.y = (i / 3) * Math.PI;
      plane.position.set(0, 0, -4);
      plane.renderOrder = 2;
      this.group.add(plane);
    }
  }

  private buildEmbersAndDust(pixelRatio: number): void {
    const count = 3400;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const speeds = new Float32Array(count);
    const phases = new Float32Array(count);
    const kinds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Concentrate embers near the central rift & mid corridors for dramatic parallax
      const radius = 3 + Math.pow(Math.random(), 0.72) * 98;
      const theta = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(theta) * radius;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 280;
      positions[i * 3 + 2] = Math.sin(theta) * radius;

      const isBokeh = Math.random() < 0.24 ? 1.0 : 0.0;
      kinds[i] = isBokeh;
      sizes[i] = isBokeh > 0.5 ? 0.65 + Math.random() * 1.15 : 0.22 + Math.random() * 0.45;
      speeds[i] = 0.4 + Math.random() * 1.2;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));
    this.disposableGeos.push(geo);

    this.emberMaterial = new THREE.ShaderMaterial({
      vertexShader: EMBER_VERTEX,
      fragmentShader: EMBER_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uSurge: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.disposableMats.push(this.emberMaterial);

    const points = new THREE.Points(geo, this.emberMaterial);
    points.frustumCulled = false;
    points.renderOrder = 3;
    this.group.add(points);
  }

  private buildVolumetricGodRays(): void {
    const rayGeo = new THREE.CylinderGeometry(1.1, 6.4, 54, 16, 1, true);
    this.disposableGeos.push(rayGeo);

    const raySpecs = [
      // Focused golden beams raking across Nakime's Stage & central chasm
      { pos: [14, 18, 22], rot: [0.32, 0.2, 0.58], col: 0xffc66e, op: 0.11, scale: [1.1, 1.0, 1.1] },
      { pos: [-16, 22, 18], rot: [-0.28, -0.4, -0.62], col: 0xff9a3c, op: 0.1, scale: [1.0, 1.05, 1.0] },
      { pos: [18, -14, -18], rot: [0.42, 0.8, 0.55], col: 0xff7024, op: 0.095, scale: [1.2, 1.15, 1.2] },
      { pos: [-22, -26, 10], rot: [0.35, -0.7, -0.5], col: 0xffb14e, op: 0.095, scale: [1.1, 1.0, 1.1] },
    ];

    // Add 20 more procedural shafts piercing diagonally through upper and lower tiers
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2;
      const r = 16 + (i % 4) * 14;
      const y = ((i % 7) - 3) * 32;
      raySpecs.push({
        pos: [Math.cos(ang) * r, y, Math.sin(ang) * r],
        rot: [(Math.sin(i * 1.9) * 0.45), ang, 0.48 + (i % 3) * 0.16],
        col: i % 3 === 0 ? 0xffc468 : i % 3 === 1 ? 0xff7e26 : 0xe84818,
        op: 0.07 + (i % 3) * 0.015,
        scale: [0.9 + (i % 3) * 0.25, 0.9 + (i % 4) * 0.22, 0.9 + (i % 3) * 0.25],
      });
    }

    for (const spec of raySpecs) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: GODRAY_VERTEX,
        fragmentShader: GODRAY_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(spec.col) },
          uOpacity: { value: spec.op },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      this.disposableMats.push(mat);
      this.godRayMaterials.push(mat);

      const mesh = new THREE.Mesh(rayGeo, mat);
      mesh.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      mesh.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);
      mesh.scale.set(spec.scale[0], spec.scale[1], spec.scale[2]);
      mesh.renderOrder = 2;
      this.group.add(mesh);
    }
  }

  private buildShockwavePool(): void {
    const planeGeo = new THREE.PlaneGeometry(58, 58, 1, 1);
    this.disposableGeos.push(planeGeo);

    for (let i = 0; i < 4; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: SHOCKWAVE_VERTEX,
        fragmentShader: SHOCKWAVE_FRAGMENT,
        uniforms: {
          uProgress: { value: 1.0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      this.disposableMats.push(mat);

      const mesh = new THREE.Mesh(planeGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 5;
      this.group.add(mesh);

      this.shockwaves.push({
        mesh,
        material: mat,
        age: 1,
        duration: 1.05,
        active: false,
      });
    }
  }

  public spawnShockwaves(positions: THREE.Vector3[], cameraPos: THREE.Vector3): void {
    this.surgeIntensity = 1.0;
    const count = Math.min(2, positions.length);
    for (let i = 0; i < count; i++) {
      const sw = this.shockwaves[this.nextShockwaveIdx % this.shockwaves.length];
      this.nextShockwaveIdx++;
      sw.mesh.position.copy(positions[i]);
      sw.mesh.lookAt(cameraPos);
      sw.mesh.visible = true;
      sw.age = 0;
      sw.duration = 0.95 + i * 0.2;
      sw.active = true;
      sw.material.uniforms.uProgress.value = 0;
    }
  }

  public setPixelRatio(pr: number): void {
    this.emberMaterial.uniforms.uPixelRatio.value = pr;
  }

  public update(dt: number, elapsed: number, cameraPos: THREE.Vector3): void {
    this.surgeIntensity = THREE.MathUtils.damp(this.surgeIntensity, 0, 3.2, dt);

    this.riftMaterial.uniforms.uTime.value = elapsed;
    this.riftMaterial.uniforms.uSurge.value = this.surgeIntensity;

    this.emberMaterial.uniforms.uTime.value = elapsed;
    this.emberMaterial.uniforms.uSurge.value = this.surgeIntensity;

    for (let i = 0; i < this.godRayMaterials.length; i++) {
      this.godRayMaterials[i].uniforms.uTime.value = elapsed;
    }

    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      if (!sw.active) continue;
      sw.age += dt;
      const p = Math.min(1, sw.age / sw.duration);
      sw.material.uniforms.uProgress.value = 1 - Math.pow(1 - p, 2.4);
      sw.mesh.lookAt(cameraPos);
      if (p >= 1) {
        sw.active = false;
        sw.mesh.visible = false;
      }
    }
  }

  public dispose(): void {
    this.disposableGeos.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
  }
}
