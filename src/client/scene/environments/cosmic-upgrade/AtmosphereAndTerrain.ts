import * as THREE from 'three';

export interface AtmosphereAndTerrainOptions {
  scene: THREE.Scene;
  renderer?: THREE.WebGLRenderer;
  directionalLight?: THREE.DirectionalLight | null;
  blackHoleDir?: THREE.Vector3;
  getGroundHeight: (x: number, z: number) => number;
  horizonRadius?: number;
}

// Reusable scratch objects (Zero GC Allocation in update)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _targetFogColor = new THREE.Color();
const _targetLightColor = new THREE.Color();

const FOG_DEEP_VOID = new THREE.Color(0x0c101c);
const FOG_TWILIGHT = new THREE.Color(0x3a1c4a);
const FOG_NEBULA = new THREE.Color(0x0d2138);

const LIGHT_DEEP_VOID = new THREE.Color(0xff9c59);
const LIGHT_TWILIGHT = new THREE.Color(0xff7aa8);
const LIGHT_NEBULA = new THREE.Color(0x5eead4);

/**
 * MODULE 1: AtmosphereAndTerrain
 * - ACESFilmic tone mapping + SRGBColorSpace setup
 * - Chiaroscuro relighting (strict <= 3 dynamic lights budget)
 * - FogExp2 synced dynamically with sky state
 * - Outer Horizon Ridge (InstancedMesh low-poly jagged cliffs) + horizon dust skirt
 * - Macro Simplex Noise terrain breakup overlay to eliminate repetitive crater tiling
 */
export class AtmosphereAndTerrain {
  private readonly scene: THREE.Scene;
  private readonly root = new THREE.Group();
  private readonly fog: THREE.FogExp2;

  private directionalLight: THREE.DirectionalLight | null = null;
  private hemisphereLight: THREE.HemisphereLight | null = null;
  private ownsDirLight = false;
  private ownsHemiLight = false;

  private horizonRidgeMesh: THREE.InstancedMesh | null = null;
  private horizonDustMesh: THREE.Mesh | null = null;
  private horizonDustMat: THREE.ShaderMaterial | null = null;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private baseFogDensity = 0.0042;
  private baseDirIntensity = 2.1;

  constructor(options: AtmosphereAndTerrainOptions) {
    this.scene = options.scene;
    this.root.name = 'CosmicUpgrade_AtmosphereAndTerrain';
    this.scene.add(this.root);

    // 1. Renderer Tone Mapping & Color Space (safe for headless mock renderers)
    if (options.renderer) {
      if ('outputColorSpace' in options.renderer) {
        options.renderer.outputColorSpace = THREE.SRGBColorSpace;
      }
      if ('toneMapping' in options.renderer) {
        options.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        options.renderer.toneMappingExposure = 1.0;
      }
      if (options.renderer.shadowMap) {
        options.renderer.shadowMap.enabled = true;
        options.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }
    }

    // 2. Exponential Fog synced to horizon
    this.fog = new THREE.FogExp2(0x0c101c, this.baseFogDensity);
    this.scene.fog = this.fog;

    // 3. Chiaroscuro Relighting (respecting <= 3 dynamic lights budget)
    this.setupLighting(options.directionalLight ?? null, options.blackHoleDir);

    // 4. Outer Horizon Ridge (InstancedMesh) + Horizon Dust Skirt
    const radius = options.horizonRadius ?? 245;
    this.buildOuterHorizonRidge(radius, options.getGroundHeight);
    this.buildHorizonDustBand(radius);

    // 5. Enhance existing terrain material with macro Simplex Noise breakup if found
    this.enhanceExistingTerrainMaterial();
  }

  private setupLighting(
    existingDir: THREE.DirectionalLight | null,
    blackHoleDir?: THREE.Vector3
  ): void {
    // Find existing HemisphereLight if present, else create one
    const existingHemi = this.scene.getObjectByName('LunarHemisphereLight') as
      | THREE.HemisphereLight
      | undefined;

    if (existingHemi && existingHemi.isHemisphereLight) {
      this.hemisphereLight = existingHemi;
      this.hemisphereLight.color.set('#232d4b');
      this.hemisphereLight.groundColor.set('#0b0c12');
      this.hemisphereLight.intensity = 0.45;
    } else {
      this.hemisphereLight = new THREE.HemisphereLight('#232d4b', '#0b0c12', 0.45);
      this.hemisphereLight.name = 'CosmicUpgrade_HemisphereLight';
      this.root.add(this.hemisphereLight);
      this.ownsHemiLight = true;
    }

    // Configure primary DirectionalLight from Black Hole direction at ~20 deg elevation
    const bhDir = (blackHoleDir ?? new THREE.Vector3(-46, 50, -182)).clone().normalize();
    const lightDist = 160;
    const elevAngle = THREE.MathUtils.degToRad(20);
    const horizLen = Math.cos(elevAngle) * lightDist;
    const hAngle = Math.atan2(bhDir.z, bhDir.x);

    if (existingDir) {
      this.directionalLight = existingDir;
      this.directionalLight.color.copy(LIGHT_DEEP_VOID);
      this.directionalLight.intensity = this.baseDirIntensity;
      this.directionalLight.position.set(
        Math.cos(hAngle) * horizLen,
        Math.sin(elevAngle) * lightDist,
        Math.sin(hAngle) * horizLen
      );
      this.directionalLight.castShadow = true;
      this.directionalLight.shadow.bias = -0.0003;
      this.directionalLight.shadow.normalBias = 0.025;
    } else {
      this.directionalLight = new THREE.DirectionalLight(0xff934f, this.baseDirIntensity);
      this.directionalLight.name = 'CosmicUpgrade_KeyDirectionalLight';
      this.directionalLight.position.set(
        Math.cos(hAngle) * horizLen,
        Math.sin(elevAngle) * lightDist,
        Math.sin(hAngle) * horizLen
      );
      this.directionalLight.castShadow = true;
      this.directionalLight.shadow.mapSize.set(2048, 2048);
      this.directionalLight.shadow.bias = -0.0003;
      this.directionalLight.shadow.normalBias = 0.025;
      this.root.add(this.directionalLight);
      this.ownsDirLight = true;
    }
  }

  private buildOuterHorizonRidge(
    radius: number,
    getGroundHeight: (x: number, z: number) => number
  ): void {
    // Low-poly jagged basalt cliff spire geometry
    const geo = new THREE.ConeGeometry(16, 48, 6, 3);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const hNorm = (vy + 24) / 48;
      const jag = 1.0 + 0.28 * Math.sin(ang * 3.0 + hNorm * 4.5) + 0.16 * Math.cos(ang * 5.0);
      pos.setXYZ(i, vx * jag, vy, vz * jag);
    }
    geo.computeVertexNormals();
    this.geometries.push(geo);

    // Basalt mountain shader with #1a2030 matte base + warm amber Fresnel rim light from Black Hole
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uLightDir: { value: new THREE.Vector3(-0.35, 0.36, -0.86).normalize() },
        uBaseColor: { value: new THREE.Color(0x1a2030) },
        uRimColor: { value: new THREE.Color(0xff9c59) }
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        varying vec3 vInstColor;
        void main() {
          #ifdef USE_INSTANCING_COLOR
            vInstColor = instanceColor;
          #else
            vInstColor = vec3(1.0);
          #endif
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal + vec3(1e-6));
          vViewDirW = normalize((cameraPosition - wp.xyz) + vec3(1e-6));
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uLightDir;
        uniform vec3 uBaseColor;
        uniform vec3 uRimColor;
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        varying vec3 vInstColor;
        void main() {
          vec3 N = normalize(vNormalW + vec3(1e-6));
          vec3 V = normalize(vViewDirW + vec3(1e-6));
          vec3 L = normalize(uLightDir + vec3(1e-6));
          float ndotl = max(dot(N, L), 0.0);
          float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 2.8);
          // Catch warm amber rim light on ridges facing the Black Hole
          float bhRimMask = smoothstep(-0.15, 0.75, dot(N, L));
          vec3 base = uBaseColor * (0.55 + 0.45 * vInstColor.b) * (0.45 + 0.55 * max(N.y, 0.0));
          vec3 keyLight = uRimColor * ndotl * 0.28;
          vec3 rimGlow = uRimColor * fresnel * (0.18 + 0.52 * bhRimMask);
          gl_FragColor = vec4(base + keyLight + rimGlow, 1.0);
        }
      `
    });
    this.materials.push(mat);

    const count = 96;
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.name = 'CosmicUpgrade_OuterHorizonRidge';
    mesh.frustumCulled = false;

    for (let i = 0; i < count; i++) {
      const t = i / count;
      const angle = t * Math.PI * 2;
      // Leave subtle viewing saddle directly toward Black Hole (-Z, angle ~ -1.82)
      const bhDelta = Math.atan2(Math.sin(angle + 1.82), Math.cos(angle + 1.82));
      const saddle = 1.0 - 0.55 * Math.exp(-(bhDelta * bhDelta) / 0.16);

      const radialJitter = radius + Math.sin(i * 7.3) * 18 + Math.cos(i * 3.1) * 12;
      const x = Math.cos(angle) * radialJitter;
      const z = Math.sin(angle) * radialJitter;
      const y = getGroundHeight(x, z);

      // Non-linear scale variation for organic silhouette
      const hash = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
      const scaleXZ = 1.1 + Math.pow(hash, 1.6) * 2.4;
      const scaleY = (0.75 + Math.pow((hash * 1.7) % 1, 1.4) * 1.8) * saddle;

      _dummy.position.set(x, y + 10 * scaleY - 8, z);
      _dummy.rotation.set(
        (hash - 0.5) * 0.18,
        angle + hash * Math.PI,
        ((hash * 3.7) % 1 - 0.5) * 0.16
      );
      _dummy.scale.set(scaleXZ, scaleY, scaleXZ * (0.7 + hash * 0.5));
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);

      _color.setRGB(
        0.045 + hash * 0.03,
        0.055 + hash * 0.035,
        0.095 + hash * 0.05
      );
      mesh.setColorAt(i, _color);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    this.horizonRidgeMesh = mesh;
    this.root.add(mesh);
  }

  private buildHorizonDustBand(radius: number): void {
    const geo = new THREE.CylinderGeometry(radius + 22, radius + 22, 42, 64, 1, true);
    this.geometries.push(geo);

    this.horizonDustMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0x161b33) },
        uOpacity: { value: 0.42 }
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
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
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

        void main() {
          float vFade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
          float n1 = noise(vec2(vUv.x * 14.0 + uTime * 0.015, vUv.y * 3.0));
          float n2 = noise(vec2(vUv.x * 28.0 - uTime * 0.025, vUv.y * 6.0));
          float wisps = 0.55 + 0.45 * (n1 * 0.65 + n2 * 0.35);
          float alpha = vFade * wisps * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `
    });
    this.materials.push(this.horizonDustMat);

    this.horizonDustMesh = new THREE.Mesh(geo, this.horizonDustMat);
    this.horizonDustMesh.name = 'CosmicUpgrade_HorizonDustBand';
    this.horizonDustMesh.position.y = 6;
    this.root.add(this.horizonDustMesh);
  }

  /**
   * Injects 2-octave macro Simplex-style noise breakup into standard terrain materials
   * via onBeforeCompile to break up repeating crater textures.
   */
  private enhanceExistingTerrainMaterial(): void {
    this.scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const name = obj.name.toLowerCase();
      if (!name.includes('terrain') && !name.includes('ground') && !name.includes('regolith')) {
        return;
      }
      const mat = obj.material;
      if (mat instanceof THREE.MeshStandardMaterial && !mat.userData.__cosmicMacroBreakup) {
        mat.userData.__cosmicMacroBreakup = true;
        const prevCompile = mat.onBeforeCompile;
        mat.onBeforeCompile = (shader, renderer) => {
          if (typeof prevCompile === 'function') {
            prevCompile(shader, renderer);
          }
          shader.vertexShader = shader.vertexShader
            .replace(
              '#include <common>',
              `#include <common>
               varying vec3 vCosmicWorldPos;`
            )
            .replace(
              '#include <worldpos_vertex>',
              `#include <worldpos_vertex>
               vCosmicWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
            );

          shader.fragmentShader = shader.fragmentShader
            .replace(
              '#include <common>',
              `#include <common>
               varying vec3 vCosmicWorldPos;
               float cosmicHash(vec2 p) {
                 return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
               }
               float cosmicNoise(vec2 p) {
                 vec2 i = floor(p);
                 vec2 f = fract(p);
                 f = f * f * (3.0 - 2.0 * f);
                 return mix(
                   mix(cosmicHash(i), cosmicHash(i + vec2(1.0, 0.0)), f.x),
                   mix(cosmicHash(i + vec2(0.0, 1.0)), cosmicHash(i + vec2(1.0, 1.0)), f.x),
                   f.y
                 );
               }`
            )
            .replace(
              '#include <color_fragment>',
              `#include <color_fragment>
               float macroN1 = cosmicNoise(vCosmicWorldPos.xz * 0.022);
               float macroN2 = cosmicNoise(vCosmicWorldPos.xz * 0.075 + vec2(17.3, 9.1));
               float macroTint = 0.74 + 0.38 * (macroN1 * 0.65 + macroN2 * 0.35);
               // Desaturate muddy brown regolith toward cool cosmic grey-taupe
               float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
               diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum * 0.94, lum * 0.96, lum * 1.04), 0.52) * macroTint;`
            )
            .replace(
              '#include <roughnessmap_fragment>',
              `#include <roughnessmap_fragment>
               float roughVar = cosmicNoise(vCosmicWorldPos.xz * 0.055 + vec2(4.2, 13.7));
               roughnessFactor = clamp(roughnessFactor * (0.82 + 0.32 * roughVar), 0.15, 0.98);`
            );
        };
        mat.needsUpdate = true;
      }
    });
  }

  public setFogDensity(density: number): void {
    this.baseFogDensity = THREE.MathUtils.clamp(density, 0.0005, 0.02);
    this.fog.density = this.baseFogDensity;
  }

  public getFogDensity(): number {
    return this.fog.density;
  }

  /**
   * Synchronizes fog, directional light, and horizon dust with KatawareSkyEvent & CosmicStateManager.
   */
  public syncAtmosphere(twilightMix: number, nebulaMix: number): void {
    // Fog color & density
    _targetFogColor.copy(FOG_DEEP_VOID);
    if (twilightMix > 0.001) {
      _targetFogColor.lerp(FOG_TWILIGHT, twilightMix);
    }
    if (nebulaMix > 0.001) {
      _targetFogColor.lerp(FOG_NEBULA, nebulaMix);
    }
    this.fog.color.copy(_targetFogColor);
    this.fog.density = this.baseFogDensity * (1.0 + nebulaMix * 0.45 - twilightMix * 0.15);

    // Directional light color & intensity
    if (this.directionalLight) {
      _targetLightColor.copy(LIGHT_DEEP_VOID);
      if (twilightMix > 0.001) {
        _targetLightColor.lerp(LIGHT_TWILIGHT, twilightMix * 0.85);
      }
      if (nebulaMix > 0.001) {
        _targetLightColor.lerp(LIGHT_NEBULA, nebulaMix * 0.55);
      }
      this.directionalLight.color.copy(_targetLightColor);
      this.directionalLight.intensity =
        this.baseDirIntensity * (1.0 + twilightMix * 0.18 - nebulaMix * 0.12);
    }

    // Horizon dust tint
    if (this.horizonDustMat) {
      this.horizonDustMat.uniforms.uColor.value.copy(_targetFogColor).multiplyScalar(1.35);
      this.horizonDustMat.uniforms.uOpacity.value = 0.38 + nebulaMix * 0.25 + twilightMix * 0.12;
    }
  }

  public update(
    delta: number,
    elapsedTime: number,
    _playerPosition: THREE.Vector3,
    _camera: THREE.Camera
  ): void {
    const dt = Math.min(delta, 0.05);
    void dt;
    if (this.horizonDustMat) {
      this.horizonDustMat.uniforms.uTime.value = elapsedTime;
    }
  }

  public dispose(): void {
    if (this.ownsDirLight && this.directionalLight) {
      this.root.remove(this.directionalLight);
      this.directionalLight.dispose();
    }
    if (this.ownsHemiLight && this.hemisphereLight) {
      this.root.remove(this.hemisphereLight);
      this.hemisphereLight.dispose();
    }
    for (const geo of this.geometries) geo.dispose();
    for (const mat of this.materials) mat.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.horizonRidgeMesh = null;
    this.horizonDustMesh = null;
    this.horizonDustMat = null;
    this.scene.remove(this.root);
  }
}
