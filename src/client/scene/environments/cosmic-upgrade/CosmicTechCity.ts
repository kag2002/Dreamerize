import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface CosmicTechCityOptions {
  scene: THREE.Scene;
  center?: THREE.Vector3;
  getGroundHeight: (x: number, z: number) => number;
}

// Reusable scratch objects (Zero GC Allocation in update)
const _dummy = new THREE.Object3D();
const _vec3 = new THREE.Vector3();
const _nextPos = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _fwd = new THREE.Vector3(0, 0, 1);
const _quat = new THREE.Quaternion();
const _color = new THREE.Color();

interface BuildingPlacement {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  variant: number;
  isHero: boolean;
}

interface TrafficShuttle {
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  angle: number;
  speed: number;
  altitude: number;
  bobPhase: number;
  scale: number;
}

function mergeArchitecturalParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const prepared: THREE.BufferGeometry[] = [];
  for (const part of parts) {
    const g = part.index ? part.toNonIndexed() : part.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const nx = Math.abs(norm.getX(i));
      const ny = Math.abs(norm.getY(i));
      const nz = Math.abs(norm.getZ(i));
      if (ny >= nx && ny >= nz) {
        uvs[i * 2] = px;
        uvs[i * 2 + 1] = pz;
      } else if (nx >= nz) {
        uvs[i * 2] = pz;
        uvs[i * 2 + 1] = py;
      } else {
        uvs[i * 2] = px;
        uvs[i * 2 + 1] = py;
      }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    if (g.attributes.color) g.deleteAttribute('color');
    prepared.push(g);
    part.dispose();
  }
  const merged = mergeGeometries(prepared, false) ?? new THREE.BufferGeometry();
  for (const p of prepared) p.dispose();
  merged.computeVertexNormals();
  return merged;
}

/**
 * MODULE 8: CosmicTechCity — Restrained Cinematic Sci-Fi Brutalist Architecture
 * Reference aesthetic: Interstellar, Dune, Blade Runner 2049, Mass Effect.
 * Strict 60-30-10 palette:
 * - 65% Matte dark basalt/titanium (#10141e - #242a38)
 * - 25% Dusty warm-grey cosmic midtones (#3c3638 - #574842)
 * - 10% Restrained Accents: Warm Amber (#ffaa55) primary + Ice Blue (#66d9ff) Hero wayfinding only
 * Zero magenta/neon-violet/wireframe spam.
 */
export class CosmicTechCity {
  private readonly scene: THREE.Scene;
  private readonly root = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private facadeMat: THREE.ShaderMaterial | null = null;
  private beaconMat: THREE.ShaderMaterial | null = null;
  private highwayMat: THREE.ShaderMaterial | null = null;
  private landmarkBeamMat: THREE.ShaderMaterial | null = null;
  private shuttleMat: THREE.ShaderMaterial | null = null;

  private trafficMesh: THREE.InstancedMesh | null = null;
  private readonly shuttles: TrafficShuttle[] = [];

  constructor(options: CosmicTechCityOptions) {
    this.scene = options.scene;
    this.root.name = 'CosmicUpgrade_CinematicBrutalistCity';
    this.scene.add(this.root);

    this.facadeMat = this.createBrutalistFacadeMaterial();
    this.materials.push(this.facadeMat);

    const placements = this.generateDistrictPlacements(options.getGroundHeight);

    this.buildBrutalistStructures(placements);
    this.buildFoundationPlinths(placements);
    this.buildFakeBounceLightDecals(placements, options.getGroundHeight);
    this.buildHeroGlassDomes(placements);
    this.buildSingleLandmarkBeam(placements);
    this.buildFineAntennaMasts(placements);
    this.buildElevatedConduits(options.getGroundHeight);
    this.buildRestrainedShuttleTraffic(options.getGroundHeight);
  }

  private createVariantSteppedMonolith(): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    const base = new THREE.BoxGeometry(1.24, 0.24, 1.24);
    base.translate(0, 0.12, 0);
    parts.push(base);

    const shaft = new THREE.BoxGeometry(0.86, 0.56, 0.86);
    shaft.translate(0, 0.50, 0);
    parts.push(shaft);

    for (const sx of [-0.46, 0.46]) {
      for (const sz of [-0.46, 0.46]) {
        const rib = new THREE.BoxGeometry(0.13, 0.70, 0.13);
        rib.translate(sx, 0.35, sz);
        parts.push(rib);
      }
    }

    const crown = new THREE.BoxGeometry(0.62, 0.18, 0.62);
    crown.translate(0, 0.87, 0);
    parts.push(crown);

    return mergeArchitecturalParts(parts);
  }

  private createVariantBrutalistZiggurat(): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    const tiers: Array<[number, number, number]> = [
      [1.36, 0.26, 0.13],
      [1.06, 0.26, 0.39],
      [0.78, 0.25, 0.645],
      [0.54, 0.21, 0.875]
    ];
    for (const [w, h, y] of tiers) {
      const tier = new THREE.BoxGeometry(w, h, w);
      tier.translate(0, y, 0);
      parts.push(tier);
    }
    return mergeArchitecturalParts(parts);
  }

  private createVariantCantileverBlock(): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    const core = new THREE.BoxGeometry(0.76, 0.54, 0.92);
    core.translate(-0.08, 0.27, 0);
    parts.push(core);

    const upper = new THREE.BoxGeometry(1.12, 0.32, 0.82);
    upper.translate(0.14, 0.70, 0);
    parts.push(upper);

    const top = new THREE.BoxGeometry(0.58, 0.12, 0.54);
    top.translate(0.12, 0.92, 0);
    parts.push(top);

    return mergeArchitecturalParts(parts);
  }

  private createVariantTwinSlab(): THREE.BufferGeometry {
    const parts: THREE.BufferGeometry[] = [];
    const left = new THREE.BoxGeometry(0.42, 0.92, 0.96);
    left.translate(-0.34, 0.46, 0);
    parts.push(left);

    const right = new THREE.BoxGeometry(0.42, 0.92, 0.96);
    right.translate(0.34, 0.46, 0);
    parts.push(right);

    const bridge = new THREE.BoxGeometry(0.38, 0.16, 0.64);
    bridge.translate(0, 0.54, 0);
    parts.push(bridge);

    return mergeArchitecturalParts(parts);
  }

  /**
   * Anti-Toy Brutalist Material + Anti-Aliasing Architectural Emissive Window Pattern:
   * - Matte titanium/basalt (#10141e - #242a38) with Black-Hole directional amber chiaroscuro
   * - Only 15-25% of windows lit (controlled by uWindowGlowRatio) in natural office clusters
   * - Distance-aware anti-aliasing to prevent shimmering/sparkling from aerial camera angles
   * - Warm amber/white windows ONLY; subtle ice-blue trim reserved strictly for Hero Landmarks
   */
  private createBrutalistFacadeMaterial(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uWindowGlowRatio: { value: 0.20 },
        uLightDir: { value: new THREE.Vector3(-0.35, 0.36, -0.86).normalize() }
      },
      vertexShader: /* glsl */ `
        varying vec2 vArchUv;
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        varying vec3 vInstColor;
        varying float vLocalY;
        varying float vSeed;
        varying float vCamDist;

        void main() {
          vLocalY = clamp(position.y, 0.0, 1.0);
          float sx = length(vec3(instanceMatrix[0][0], instanceMatrix[0][1], instanceMatrix[0][2]));
          float sy = length(vec3(instanceMatrix[1][0], instanceMatrix[1][1], instanceMatrix[1][2]));
          vArchUv = vec2(uv.x * max(sx, 1.0), uv.y * max(sy, 1.0));
          vSeed = fract(instanceMatrix[3][0] * 0.137 + instanceMatrix[3][2] * 0.291);

          #ifdef USE_INSTANCING_COLOR
            vInstColor = instanceColor;
          #else
            vInstColor = vec3(1.0, 0.667, 0.333);
          #endif

          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal + vec3(1e-6));
          vec3 toCam = cameraPosition - wp.xyz;
          vCamDist = length(toCam);
          vViewDirW = normalize(toCam + vec3(1e-6));
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uWindowGlowRatio;
        uniform vec3 uLightDir;

        varying vec2 vArchUv;
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        varying vec3 vInstColor;
        varying float vLocalY;
        varying float vSeed;
        varying float vCamDist;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.5);
          return fract(p.x * p.y);
        }

        void main() {
          vec3 N = normalize(vNormalW + vec3(1e-6));
          vec3 V = normalize(vViewDirW + vec3(1e-6));
          vec3 L = normalize(uLightDir + vec3(1e-6));

          float ndotl = max(dot(N, L), 0.0);
          float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.6);
          float isRoof = step(0.82, abs(N.y));
          float isWall = 1.0 - isRoof;

          // Heavy matte dark basalt/titanium base (#10141e to #242a38) with grounded base AO
          float baseAO = smoothstep(0.0, 0.28, vLocalY);
          vec3 matteBase = mix(vec3(0.032, 0.040, 0.062), vec3(0.075, 0.090, 0.125), baseAO * 0.65);
          // Warm amber directional key light from the Black Hole
          vec3 keyBounce = vec3(0.34, 0.22, 0.14) * ndotl * 0.72;
          // Subtle cool sky fill on shadow faces so silhouettes never crush to flat black
          vec3 skyFill = vec3(0.055, 0.075, 0.12) * (0.45 + 0.55 * max(N.y, 0.0));
          vec3 surfaceCol = matteBase + keyBounce + skyFill;

          // Architectural window grid with generous horizontal structural spandrels
          vec2 cellGrid = vec2(vArchUv.x * 0.65, vArchUv.y * 0.38);
          vec2 cellId = floor(cellGrid);
          vec2 cellUv = fract(cellGrid);

          // Anti-aliased soft window box edges (zero high-frequency aliasing shimmer at distance)
          float aa = clamp(vCamDist * 0.0018, 0.02, 0.18);
          float winX = smoothstep(0.18 - aa, 0.18 + aa, cellUv.x) * (1.0 - smoothstep(0.82 - aa, 0.82 + aa, cellUv.x));
          float winY = smoothstep(0.36 - aa, 0.36 + aa, cellUv.y) * (1.0 - smoothstep(0.82 - aa, 0.82 + aa, cellUv.y));

          // Structural dark bands every ~6 floors + heavier dark base below 16% height
          float floorBand = step(0.18, fract(cellId.y * 0.167));
          float heightEnv = smoothstep(0.14, 0.32, vLocalY);

          // Natural clustered occupancy: only ~15-25% of windows lit
          float clusterHash = hash21(vec2(floor(cellId.x * 0.5), cellId.y) + floor(vSeed * 80.0));
          float cellHash = hash21(cellId + floor(vSeed * 53.0));
          float threshold = clamp(1.0 - uWindowGlowRatio, 0.55, 0.96);
          float isLit = step(threshold, clusterHash * 0.65 + cellHash * 0.35);

          // Warm amber (#ffaa55) / soft warm white (#ffe4c4) ONLY
          vec3 warmWin = mix(vec3(1.0, 0.667, 0.333), vec3(1.0, 0.89, 0.76), step(0.55, cellHash));
          float distFade = 1.0 - smoothstep(140.0, 290.0, vCamDist) * 0.45;
          vec3 windows = warmWin * winX * winY * floorBand * heightEnv * isLit * distFade * isWall * 0.95;

          // Restrained architectural crown rim (only on Hero Landmarks via vInstColor intensity)
          float crownBand = smoothstep(0.962, 0.985, vLocalY) * (1.0 - smoothstep(0.985, 0.998, vLocalY));
          vec3 heroTrim = vInstColor * crownBand * isWall * 0.92;

          // Subtle matte-metallic rim reflection
          vec3 rimCol = vec3(0.16, 0.14, 0.18) * fresnel * isWall * 0.45;
          vec3 roofCol = vec3(0.036, 0.044, 0.064) + keyBounce * 0.4;

          vec3 finalCol = mix(surfaceCol + windows + heroTrim + rimCol, roofCol, isRoof);
          gl_FragColor = vec4(finalCol, 1.0);
        }
      `
    });
  }

  private generateDistrictPlacements(getGroundHeight: (x: number, z: number) => number): BuildingPlacement[] {
    const placements: BuildingPlacement[] = [];
    const districts = [
      { cx: 94, cz: 36, radius: 46, count: 34, minH: 14, maxH: 48 },
      { cx: 24, cz: 92, radius: 42, count: 26, minH: 12, maxH: 34 },
      { cx: -98, cz: -38, radius: 46, count: 28, minH: 14, maxH: 42 },
      { cx: 88, cz: -66, radius: 40, count: 22, minH: 13, maxH: 38 },
      { cx: -56, cz: 98, radius: 38, count: 18, minH: 11, maxH: 30 }
    ];

    let seedIdx = 1;
    for (const d of districts) {
      for (let i = 0; i < d.count; i++) {
        seedIdx++;
        const h1 = Math.abs(Math.sin(seedIdx * 12.9898) * 43758.5453) % 1;
        const h2 = Math.abs(Math.sin(seedIdx * 78.233) * 43758.5453) % 1;
        const h3 = Math.abs(Math.sin(seedIdx * 39.425) * 43758.5453) % 1;

        const r = Math.sqrt((i + 0.5) / d.count) * d.radius;
        const ang = i * 2.39996 + d.cx * 0.1;
        const x = d.cx + Math.cos(ang) * r;
        const z = d.cz + Math.sin(ang) * r;

        // Preserve central Spawn -> Stargate -> BlackHole corridor & Wreck
        if (Math.hypot(x, z) < 42) continue;
        if (x > -34 && x < 24 && z > -75 && z < 36) continue;
        if (Math.hypot(x + 92, z - 68) < 22) continue;

        const gy = getGroundHeight(x, z) - 2.6;
        // Visual Hierarchy: 25% Hero Landmarks (taller, clearer silhouette), 75% Background Structures
        const isHero = seedIdx % 4 === 0;
        const coreBoost = 1.0 - (r / d.radius) * 0.45;
        const baseH = THREE.MathUtils.lerp(d.minH, d.maxH, h3 * coreBoost);
        const h = isHero ? baseH * 1.18 : baseH * 0.78;
        const w = (isHero ? 6.8 : 5.4) + h1 * 5.2;
        const depth = (isHero ? 6.8 : 5.4) + h2 * 5.2;
        const rotY = Math.floor(h1 * 4) * (Math.PI * 0.5) + (d.cx > 0 ? 0.18 : -0.22);

        placements.push({
          x,
          y: gy,
          z,
          w,
          h,
          d: depth,
          rotY,
          variant: seedIdx % 4,
          isHero
        });
      }
    }
    return placements;
  }

  private buildBrutalistStructures(placements: BuildingPlacement[]): void {
    const variantGeos = [
      this.createVariantSteppedMonolith(),
      this.createVariantBrutalistZiggurat(),
      this.createVariantCantileverBlock(),
      this.createVariantTwinSlab()
    ];
    for (const g of variantGeos) this.geometries.push(g);

    const amberAccent = new THREE.Color(0xffaa55);
    const iceBlueAccent = new THREE.Color(0x66d9ff);
    const bgMuted = new THREE.Color(0x3a2d22); // Very restrained dark warm trim for 75% background blocks

    const buckets: BuildingPlacement[][] = [[], [], [], []];
    for (const p of placements) buckets[p.variant].push(p);

    for (let v = 0; v < 4; v++) {
      const list = buckets[v];
      if (list.length === 0) continue;

      const mesh = new THREE.InstancedMesh(variantGeos[v], this.facadeMat!, list.length);
      mesh.name = `CinematicCity_Structures_V${v}`;
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        _dummy.position.set(b.x, b.y, b.z);
        _dummy.rotation.set(0, b.rotY, 0);
        _dummy.scale.set(b.w, b.h, b.d);
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);

        if (b.isHero) {
          _color.copy(i % 3 === 0 ? iceBlueAccent : amberAccent);
        } else {
          _color.copy(bgMuted);
        }
        mesh.setColorAt(i, _color);
      }

      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      this.root.add(mesh);
    }
  }

  /**
   * PHASE 3.1: Chamfered dark metallic/concrete FoundationPlinths sunk deep below y=0
   * to ground every structure firmly into the cratered regolith.
   */
  private buildFoundationPlinths(placements: BuildingPlacement[]): void {
    const geo = new THREE.CylinderGeometry(0.88, 1.08, 1.0, 8);
    geo.translate(0, 0.5, 0);
    this.geometries.push(geo);

    const mat = new THREE.MeshStandardMaterial({
      color: 0x161b26,
      roughness: 0.82,
      metalness: 0.25
    });
    this.materials.push(mat);

    const mesh = new THREE.InstancedMesh(geo, mat, placements.length);
    mesh.name = 'CinematicCity_FoundationPlinths';
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;

    for (let i = 0; i < placements.length; i++) {
      const b = placements[i];
      _dummy.position.set(b.x, b.y - 3.5, b.z);
      _dummy.rotation.set(0, b.rotY + Math.PI / 8, 0);
      _dummy.scale.set(b.w * 0.92, 6.8, b.d * 0.92);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.root.add(mesh);
  }

  /**
   * PHASE 3.2: Fake Bounce Light Decals under Hero Landmarks
   * Soft radial gradient on terrain (AdditiveBlending, depthWrite: false, y + 0.03)
   */
  private buildFakeBounceLightDecals(
    placements: BuildingPlacement[],
    getGroundHeight: (x: number, z: number) => number
  ): void {
    const heroes = placements.filter((p) => p.isHero);
    if (heroes.length === 0) return;

    const geo = new THREE.PlaneGeometry(1.0, 1.0);
    geo.rotateX(-Math.PI / 2);
    this.geometries.push(geo);

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vInstColor;
        void main() {
          vUv = uv;
          #ifdef USE_INSTANCING_COLOR
            vInstColor = instanceColor;
          #else
            vInstColor = vec3(1.0, 0.667, 0.333);
          #endif
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vInstColor;
        void main() {
          float r = length(vUv - 0.5) * 2.0;
          float glow = pow(max(1.0 - smoothstep(0.0, 1.0, r), 0.0001), 2.2);
          gl_FragColor = vec4(vInstColor * 0.55, glow * 0.32);
        }
      `
    });
    this.materials.push(mat);

    const mesh = new THREE.InstancedMesh(geo, mat, heroes.length);
    mesh.name = 'CinematicCity_FakeBounceDecals';
    mesh.frustumCulled = false;

    const amber = new THREE.Color(0xffaa55);
    const ice = new THREE.Color(0x66d9ff);

    for (let i = 0; i < heroes.length; i++) {
      const b = heroes[i];
      const gy = getGroundHeight(b.x, b.z);
      _dummy.position.set(b.x, gy + 0.05, b.z);
      _dummy.rotation.set(0, 0, 0);
      const rad = Math.max(b.w, b.d) * 3.2;
      _dummy.scale.set(rad, 1, rad);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);

      _color.copy(i % 3 === 0 ? ice : amber);
      mesh.setColorAt(i, _color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.root.add(mesh);
  }

  /**
   * PHASE 1.2: Maximum 2 architectural dark-glass Fresnel domes on top 2 Hero Buildings
   * (Replaces all 24 colorful wireframe spheres)
   */
  private buildHeroGlassDomes(placements: BuildingPlacement[]): void {
    const sorted = [...placements].filter((p) => p.isHero).sort((a, b) => b.h - a.h);
    const count = Math.min(2, sorted.length);
    if (count === 0) return;

    const geo = new THREE.SphereGeometry(3.4, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
    this.geometries.push(geo);

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {},
      vertexShader: /* glsl */ `
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        void main() {
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal + vec3(1e-6));
          vViewDirW = normalize((cameraPosition - wp.xyz) + vec3(1e-6));
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        void main() {
          vec3 N = normalize(vNormalW + vec3(1e-6));
          vec3 V = normalize(vViewDirW + vec3(1e-6));
          float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.0);
          vec3 darkGlass = vec3(0.03, 0.05, 0.09);
          vec3 amberRim = vec3(1.0, 0.667, 0.333) * fresnel * 0.95;
          gl_FragColor = vec4(darkGlass + amberRim, 0.55 + fresnel * 0.35);
        }
      `
    });
    this.materials.push(mat);

    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.name = 'CinematicCity_HeroGlassDomes';
    mesh.frustumCulled = false;

    for (let i = 0; i < count; i++) {
      const b = sorted[i];
      _dummy.position.set(b.x, b.y + b.h - 0.4, b.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1.0);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.root.add(mesh);
  }

  /**
   * PHASE 1.1: Maximum 1 vertical landmark orientation beam with Fresnel Edge Fade,
   * vertical gradient falloff, scrolling dust noise, and opacity <= 0.22.
   */
  private buildSingleLandmarkBeam(placements: BuildingPlacement[]): void {
    const tallest = [...placements].sort((a, b) => b.h - a.h)[0];
    if (!tallest) return;

    const geo = new THREE.CylinderGeometry(2.6, 1.4, 90.0, 24, 1, true);
    geo.translate(0, 45.0, 0);
    this.geometries.push(geo);

    this.landmarkBeamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 }
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal + vec3(1e-6));
          vViewDirW = normalize((cameraPosition - wp.xyz) + vec3(1e-6));
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vViewDirW;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.5);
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

        void main() {
          vec3 N = normalize(vNormalW + vec3(1e-6));
          vec3 V = normalize(vViewDirW + vec3(1e-6));
          // Fresnel Edge Fade: completely dissolves cylinder silhouette edges
          float edgeFade = pow(max(abs(dot(N, V)), 0.0001), 2.4);
          float heightFade = smoothstep(0.0, 0.12, vUv.y) * pow(max(1.0 - vUv.y, 0.0001), 2.1);
          float dust = 0.72 + 0.28 * noise(vec2(vUv.x * 6.0, vUv.y * 10.0 - uTime * 0.25));
          vec3 col = vec3(0.40, 0.85, 1.0); // Restrained ice-blue (#66d9ff)
          float alpha = min(edgeFade * heightFade * dust * 0.22, 0.22);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    this.materials.push(this.landmarkBeamMat);

    const mesh = new THREE.Mesh(geo, this.landmarkBeamMat);
    mesh.name = 'CinematicCity_HeroLandmarkBeam';
    mesh.position.set(tallest.x, tallest.y + tallest.h, tallest.z);
    this.root.add(mesh);
  }

  private buildFineAntennaMasts(placements: BuildingPlacement[]): void {
    const heroes = placements.filter((p) => p.isHero);
    if (heroes.length === 0) return;

    const mast = new THREE.CylinderGeometry(0.04, 0.12, 9.5, 5);
    mast.translate(0, 4.75, 0);
    const tip = new THREE.OctahedronGeometry(0.28, 0);
    tip.translate(0, 9.6, 0);
    const geo = mergeArchitecturalParts([mast, tip]);
    this.geometries.push(geo);

    this.beaconMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying float vY;
        varying float vSeed;
        void main() {
          vY = position.y;
          vSeed = fract(instanceMatrix[3][0] * 0.17 + instanceMatrix[3][2] * 0.23);
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying float vY;
        varying float vSeed;
        void main() {
          float isTip = step(9.1, vY);
          float blink = smoothstep(0.3, 0.9, sin(uTime * 2.2 + vSeed * 6.283));
          vec3 mastCol = vec3(0.08, 0.10, 0.14);
          vec3 beaconCol = vec3(1.15, 0.65, 0.28) * (0.25 + 1.1 * blink); // Warm amber aviation beacon
          gl_FragColor = vec4(mix(mastCol, beaconCol, isTip), 1.0);
        }
      `
    });
    this.materials.push(this.beaconMat);

    const mesh = new THREE.InstancedMesh(geo, this.beaconMat, heroes.length);
    mesh.name = 'CinematicCity_HeroAntennas';
    mesh.frustumCulled = false;

    for (let i = 0; i < heroes.length; i++) {
      const b = heroes[i];
      _dummy.position.set(b.x, b.y + b.h, b.z);
      _dummy.rotation.set(0, b.rotY, 0);
      _dummy.scale.set(1, 0.85 + (b.h / 55.0) * 0.6, 1);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.root.add(mesh);
  }

  private buildElevatedConduits(getGroundHeight: (x: number, z: number) => number): void {
    const geo = new THREE.BoxGeometry(3.2, 0.55, 13.5);
    this.geometries.push(geo);

    this.highwayMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float rail = step(vUv.x, 0.06) + step(0.94, vUv.x);
          float pulse = 0.72 + 0.28 * sin(vUv.y * 8.0 - uTime * 2.5);
          vec3 deck = vec3(0.055, 0.065, 0.095);
          vec3 amberRail = vec3(1.0, 0.667, 0.333) * clamp(rail, 0.0, 1.0) * pulse * 0.85;
          gl_FragColor = vec4(deck + amberRail, 1.0);
        }
      `
    });
    this.materials.push(this.highwayMat);

    const count = 48;
    const mesh = new THREE.InstancedMesh(geo, this.highwayMat, count);
    mesh.name = 'CinematicCity_ElevatedConduits';
    mesh.frustumCulled = false;

    const ringRadius = 92.0;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const x = Math.cos(ang) * ringRadius;
      const z = Math.sin(ang) * ringRadius;
      const gy = getGroundHeight(x, z);

      _dummy.position.set(x, gy + 13.5, z);
      _dummy.rotation.set(0, -ang, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    this.root.add(mesh);
  }

  private buildRestrainedShuttleTraffic(getGroundHeight: (x: number, z: number) => number): void {
    const hull = new THREE.BoxGeometry(0.75, 0.32, 2.0);
    const wings = new THREE.BoxGeometry(1.8, 0.10, 0.75);
    wings.translate(0, -0.04, 0.1);
    const thruster = new THREE.ConeGeometry(0.22, 1.1, 6);
    thruster.rotateX(Math.PI * 0.5);
    thruster.translate(0, 0.0, -1.45);

    const geo = mergeArchitecturalParts([hull, wings, thruster]);
    this.geometries.push(geo);

    this.shuttleMat = new THREE.ShaderMaterial({
      uniforms: {},
      vertexShader: /* glsl */ `
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vLocalPos;
        void main() {
          if (vLocalPos.z < -0.95) {
            // Subtle warm amber engine glow (no magenta!)
            gl_FragColor = vec4(vec3(1.15, 0.68, 0.32), 1.0);
            return;
          }
          gl_FragColor = vec4(vec3(0.08, 0.10, 0.14), 1.0);
        }
      `
    });
    this.materials.push(this.shuttleMat);

    const count = 90;
    this.trafficMesh = new THREE.InstancedMesh(geo, this.shuttleMat, count);
    this.trafficMesh.name = 'CinematicCity_Shuttles';
    this.trafficMesh.frustumCulled = false;

    const baseY = getGroundHeight(0, 0);
    for (let i = 0; i < count; i++) {
      const h1 = Math.abs(Math.sin(i * 19.31) * 43758.5453) % 1;
      const h2 = Math.abs(Math.sin(i * 61.73) * 43758.5453) % 1;
      const lane = i % 2;

      this.shuttles.push({
        centerX: (h1 - 0.5) * 28,
        centerZ: (h2 - 0.5) * 28,
        radiusX: 54.0 + h1 * 68.0,
        radiusZ: 54.0 + h2 * 68.0,
        angle: h2 * Math.PI * 2,
        speed: (0.09 + h1 * 0.14) * (lane === 1 ? -1 : 1),
        altitude: baseY + 16.0 + lane * 10.0 + h2 * 14.0,
        bobPhase: h1 * Math.PI * 2,
        scale: 0.72 + h2 * 0.65
      });
    }
    this.root.add(this.trafficMesh);
  }

  public setWindowGlowRatio(ratio: number): void {
    if (this.facadeMat) {
      this.facadeMat.uniforms.uWindowGlowRatio.value = THREE.MathUtils.clamp(ratio, 0.05, 0.6);
    }
  }

  public setTwilightBoost(_val: number): void {
    // Kept for API compatibility; restrained palette stays cohesive
  }

  public update(
    delta: number,
    elapsedTime: number,
    _playerPosition: THREE.Vector3,
    _camera: THREE.Camera
  ): void {
    const dt = Math.min(delta, 0.05);

    if (this.facadeMat) this.facadeMat.uniforms.uTime.value = elapsedTime;
    if (this.beaconMat) this.beaconMat.uniforms.uTime.value = elapsedTime;
    if (this.highwayMat) this.highwayMat.uniforms.uTime.value = elapsedTime;
    if (this.landmarkBeamMat) this.landmarkBeamMat.uniforms.uTime.value = elapsedTime;

    if (this.trafficMesh) {
      for (let i = 0; i < this.shuttles.length; i++) {
        const sp = this.shuttles[i];
        sp.angle += sp.speed * dt;

        const x = sp.centerX + Math.cos(sp.angle) * sp.radiusX;
        const z = sp.centerZ + Math.sin(sp.angle) * sp.radiusZ;
        const y = sp.altitude + Math.sin(elapsedTime * 1.0 + sp.bobPhase) * 0.5;

        const nextAng = sp.angle + (sp.speed >= 0 ? 0.04 : -0.04);
        _vec3.set(x, y, z);
        _nextPos.set(
          sp.centerX + Math.cos(nextAng) * sp.radiusX,
          y,
          sp.centerZ + Math.sin(nextAng) * sp.radiusZ
        );
        _dir.subVectors(_nextPos, _vec3);
        if (_dir.lengthSq() > 1e-8) {
          _dir.normalize();
          _quat.setFromUnitVectors(_fwd, _dir);
        } else {
          _quat.identity();
        }

        _dummy.position.copy(_vec3);
        _dummy.quaternion.copy(_quat);
        _dummy.scale.setScalar(sp.scale);
        _dummy.updateMatrix();
        this.trafficMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.trafficMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.shuttles.length = 0;
    this.scene.remove(this.root);
  }
}
