import * as THREE from 'three';
import { isHeadlessRenderer } from '../../textures/hueImperialPbrTextures';
import { createPaletteColors, type KaleidoscopePalette } from './palettes';

export type KaleidoscopeViewMode = 'infinity' | 'prism-frame' | 'full-vortex';
export type KaleidoscopeSymmetryFolds = 6 | 8 | 12;

export interface KaleidoscopeUniforms {
  uTime: { value: number };
  uCameraPos: { value: THREE.Vector3 };
  uSymmetryFolds: { value: number };
  uMotionSpeed: { value: number };
  uReflectionIntensity: { value: number };
  uPulseProgress: { value: number }; // 0.0 -> 1.0 during active 1.5s surge
  uPulseIntensity: { value: number }; // smooth envelope 0.0 -> 1.0 -> 0.0
  uFootRipples: { value: THREE.Vector4[] }; // 6 x (x, z, startTime, strength)
  uBgColor: { value: THREE.Color };
  uPrimaryColor: { value: THREE.Color };
  uSecondaryColor: { value: THREE.Color };
  uAccentColor: { value: THREE.Color };
  uFloorTint: { value: THREE.Color };
}

export function createKaleidoscopeUniforms(palette: KaleidoscopePalette): KaleidoscopeUniforms {
  const c = createPaletteColors(palette);
  const footRipples: THREE.Vector4[] = [];
  for (let i = 0; i < 6; i++) {
    footRipples.push(new THREE.Vector4(0, 0, -99.0, 0.0));
  }
  return {
    uTime: { value: 0 },
    uCameraPos: { value: new THREE.Vector3(0, 4.2, 42) },
    uSymmetryFolds: { value: 6.0 },
    uMotionSpeed: { value: 1.0 },
    uReflectionIntensity: { value: 0.85 },
    uPulseProgress: { value: 0.0 },
    uPulseIntensity: { value: 0.0 },
    uFootRipples: { value: footRipples },
    uBgColor: { value: c.bg },
    uPrimaryColor: { value: c.primary },
    uSecondaryColor: { value: c.secondary },
    uAccentColor: { value: c.accent },
    uFloorTint: { value: c.floorTint },
  };
}

export function syncPaletteUniforms(
  uniforms: KaleidoscopeUniforms,
  palette: KaleidoscopePalette,
): void {
  const c = createPaletteColors(palette);
  uniforms.uBgColor.value.copy(c.bg);
  uniforms.uPrimaryColor.value.copy(c.primary);
  uniforms.uSecondaryColor.value.copy(c.secondary);
  uniforms.uAccentColor.value.copy(c.accent);
  uniforms.uFloorTint.value.copy(c.floorTint);
}

/**
 * Dynamic 360-degree CubeCamera environment probe placed inside the central Obsidian Mirror Core.
 * Updates periodically on real GPUs so the core reflects all surrounding crystal branches & walls.
 */
export class DynamicCoreCubeProbe {
  private readonly cubeRT: THREE.WebGLCubeRenderTarget | null;
  private readonly cubeCamera: THREE.CubeCamera | null;
  private frameCounter = 0;

  constructor(renderer: THREE.WebGLRenderer | null, position: THREE.Vector3) {
    if (!renderer || isHeadlessRenderer(renderer)) {
      this.cubeRT = null;
      this.cubeCamera = null;
      return;
    }

    // 128px cube probe saves 4x VRAM & fillrate while keeping smooth metallic reflections on the Obsidian Core
    this.cubeRT = new THREE.WebGLCubeRenderTarget(128, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      type: THREE.HalfFloatType,
    });
    this.cubeCamera = new THREE.CubeCamera(1.4, 480, this.cubeRT);
    this.cubeCamera.position.copy(position);
  }

  getTexture(): THREE.Texture | null {
    return this.cubeRT ? this.cubeRT.texture : null;
  }

  update(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    hiddenObject: THREE.Object3D | null,
    force = false,
  ): void {
    if (!this.cubeCamera || !this.cubeRT) return;
    this.frameCounter++;
    if (!force && this.frameCounter % 45 !== 1) return;

    const prevVis = hiddenObject ? hiddenObject.visible : true;
    if (hiddenObject) hiddenObject.visible = false;
    try {
      this.cubeCamera.update(renderer, scene);
    } catch {
      // Safe guard if context is lost mid-frame
    } finally {
      if (hiddenObject) hiddenObject.visible = prevVis;
    }
  }

  dispose(): void {
    this.cubeRT?.dispose();
  }
}

/**
 * Ultra-reflective 360-degree Obsidian Mirror Core material.
 */
export function createObsidianCoreMaterial(envMap: THREE.Texture | null): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#070d16'),
    metalness: 0.96,
    roughness: 0.025,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    iridescence: 0.92,
    iridescenceIOR: 1.55,
    envMap,
    envMapIntensity: 2.35,
  });
  Object.assign(mat, { iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 520 });
  return mat;
}

/**
 * Hero Optical Teal-Emerald Crystal Material:
 * Uses iridescent clearcoat physical optics WITHOUT triggering Three.js's expensive full-scene
 * `transmissionRenderTarget` duplicate pass on every main frame and every mirror pass!
 */
export function createHeroCrystalPhysicalMaterial(
  envMap: THREE.Texture | null,
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#2ad1c9'),
    emissive: new THREE.Color('#0c434a'),
    emissiveIntensity: 0.56,
    metalness: 0.16,
    roughness: 0.04,
    ior: 2.2,
    specularIntensity: 1.0,
    iridescence: 1.0,
    iridescenceIOR: 1.6,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.88,
    envMap,
    envMapIntensity: 2.55,
  });
  Object.assign(mat, { iridescenceThicknessMinimum: 220, iridescenceThicknessMaximum: 640 });
  return mat;
}

/**
 * High-performance Iridescent Crystal & Mirror Shard Material for InstancedMesh radial branches.
 */
export function createInstancedCrystalPhysicalMaterial(
  envMap: THREE.Texture | null,
): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#27c4be'),
    emissive: new THREE.Color('#0a353e'),
    emissiveIntensity: 0.52,
    metalness: 0.14,
    roughness: 0.05,
    iridescence: 1.0,
    iridescenceIOR: 1.65,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.86,
    envMap,
    envMapIntensity: 2.25,
  });
  Object.assign(mat, { iridescenceThicknessMinimum: 200, iridescenceThicknessMaximum: 620 });
  return mat;
}

/**
 * Brushed Champagne Gold Material for armillary rings, sacred geometry frames, and chamber ribs.
 */
export function createBrushedGoldMaterial(
  palette: KaleidoscopePalette,
  envMap: THREE.Texture | null,
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(palette.metalHex),
    emissive: new THREE.Color('#3b290b'),
    emissiveIntensity: 0.25,
    metalness: 0.94,
    roughness: 0.19,
    clearcoat: 0.72,
    clearcoatRoughness: 0.14,
    iridescence: 0.32,
    iridescenceIOR: 1.4,
    envMap,
    envMapIntensity: 2.15,
  });
}

/**
 * Dark Polished Obsidian Stone Material for walkable bridges, terraces, and mirror plinths.
 */
export function createObsidianStoneMaterial(envMap: THREE.Texture | null): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#09101a'),
    metalness: 0.55,
    roughness: 0.1,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    envMap,
    envMapIntensity: 1.85,
  });
}

/**
 * Prismatic Rim Fresnel Shader: separates grazing light into curated spectral
 * cyan (#2AD1C9) - champagne gold (#F3D08B) - aurora violet (#6D5DF6) highlights.
 */
export function createPrismaticRimMaterial(
  shared: KaleidoscopeUniforms,
  options?: { opacity?: number; power?: number; isCoreShell?: boolean },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uCameraPos: shared.uCameraPos,
      uPrimaryColor: shared.uPrimaryColor,
      uSecondaryColor: shared.uSecondaryColor,
      uAccentColor: shared.uAccentColor,
      uPulseIntensity: shared.uPulseIntensity,
      uOpacity: { value: options?.opacity ?? 0.78 },
      uPower: { value: options?.power ?? 2.6 },
      uIsCoreShell: { value: options?.isCoreShell ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform vec3 uCameraPos;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;
      uniform float uPulseIntensity;
      uniform float uOpacity;
      uniform float uPower;
      uniform float uIsCoreShell;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(uCameraPos - vWorldPos);
        float ndotv = clamp(abs(dot(N, V)), 0.0001, 1.0);
        float fresnel = pow(clamp(1.0 - ndotv, 0.0001, 1.0), uPower);

        float phase = ndotv * 4.2 + vWorldPos.y * 0.14 + uTime * 0.45;
        vec3 spectral = 0.5 + 0.5 * cos(6.2831853 * (phase * 0.25 + vec3(0.0, 0.33, 0.67)));
        vec3 col =
          uSecondaryColor * (0.42 + spectral.r * 0.55) +
          uPrimaryColor * (0.38 + spectral.g * 0.58) +
          uAccentColor * (0.28 + spectral.b * 0.52);
        col *= 0.62;

        float heartGlow = 0.0;
        if (uIsCoreShell > 0.5) {
          float eq = 1.0 - smoothstep(0.0, 0.42, abs(N.y));
          float rib = pow(clamp(abs(sin(atan(N.z, N.x) * 6.0 + uTime * 0.9)), 0.0001, 1.0), 6.0);
          heartGlow = eq * rib * (0.35 + uPulseIntensity * 1.15);
        }

        float surgeBoost = 1.0 + uPulseIntensity * 1.15;
        vec3 outCol = col * (fresnel * 1.35 + heartGlow) * surgeBoost;
        float alpha = clamp((fresnel * uOpacity + heartGlow * 0.55) * surgeBoost, 0.0, 1.0);

        gl_FragColor = vec4(outCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

/**
 * Floating Emissive Sacred Geometry Floor Overlay (sits at y = 0.03 above the mirror plane).
 * Expanded across the full 464m chamber with outer mandala rings, radial avenues,
 * Pulse Surge shockwave, and 6 live interactive footstep ripples trailing the explorer!
 */
export function createSacredGeometryOverlayMaterial(
  shared: KaleidoscopeUniforms,
  options?: { radius?: number },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uSymmetryFolds: shared.uSymmetryFolds,
      uMotionSpeed: shared.uMotionSpeed,
      uReflectionIntensity: shared.uReflectionIntensity,
      uPulseProgress: shared.uPulseProgress,
      uPulseIntensity: shared.uPulseIntensity,
      uFootRipples: shared.uFootRipples,
      uPrimaryColor: shared.uPrimaryColor,
      uSecondaryColor: shared.uSecondaryColor,
      uAccentColor: shared.uAccentColor,
      uMaxRadius: { value: options?.radius ?? 230.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform float uSymmetryFolds;
      uniform float uMotionSpeed;
      uniform float uReflectionIntensity;
      uniform float uPulseProgress;
      uniform float uPulseIntensity;
      uniform vec4 uFootRipples[6];
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;
      uniform float uMaxRadius;

      varying vec3 vWorldPos;

      float sdPolygon(vec2 p, float r, float sides) {
        float n = max(sides, 3.0);
        float an = 3.14159265 / n;
        float he = r * cos(an);
        float angle = atan(p.y, p.x);
        float bn = mod(angle + an, 2.0 * an) - an;
        vec2 q = length(p) * vec2(cos(bn), abs(sin(bn)));
        return q.x - he;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float r = length(p);
        float edgeMask = 1.0 - smoothstep(uMaxRadius * 0.84, uMaxRadius * 0.995, r);
        if (edgeMask <= 0.001) {
          discard;
        }

        float folds = max(uSymmetryFolds, 6.0);
        float t = uTime * max(uMotionSpeed, 0.05);

        float ca1 = cos(t * 0.032);
        float sa1 = sin(t * 0.032);
        vec2 pRotA = mat2(ca1, -sa1, sa1, ca1) * p;

        float ca2 = cos(-t * 0.024);
        float sa2 = sin(-t * 0.024);
        vec2 pRotB = mat2(ca2, -sa2, sa2, ca2) * p;

        // Multi-scale Sacred Geometry rings spanning the entire 464m walkable chamber
        float poly1 = 1.0 - smoothstep(0.05, 0.30, abs(sdPolygon(pRotA, 16.5, folds)));
        float poly2 = 1.0 - smoothstep(0.06, 0.36, abs(sdPolygon(pRotB, 34.0, folds)));
        float poly3 = 1.0 - smoothstep(0.08, 0.48, abs(sdPolygon(pRotA, 64.0, folds)));
        float poly4 = 1.0 - smoothstep(0.10, 0.62, abs(sdPolygon(pRotB, 108.0, folds)));
        float poly5 = 1.0 - smoothstep(0.14, 0.78, abs(sdPolygon(pRotA, 162.0, folds)));
        float poly6 = 1.0 - smoothstep(0.16, 0.92, abs(sdPolygon(pRotB, 212.0, folds)));

        // Flower-of-Life orbital petals
        float sector = 6.2831853 / folds;
        float angle = atan(pRotA.y, pRotA.x);
        float nearestIdx = floor((angle + sector * 0.5) / sector);
        float centerA = nearestIdx * sector;
        vec2 petalCenter = vec2(cos(centerA), sin(centerA)) * 24.0;
        float dPetal = abs(length(pRotA - petalCenter) - 15.0);
        float petalRing = (1.0 - smoothstep(0.05, 0.32, dPetal))
          * smoothstep(8.0, 14.0, r)
          * (1.0 - smoothstep(38.0, 46.0, r));

        // Precision circular compass rings out to 200m
        float circ1 = 1.0 - smoothstep(0.04, 0.24, abs(r - 12.2));
        float circ2 = 1.0 - smoothstep(0.05, 0.32, abs(r - 48.0));
        float circ3 = 1.0 - smoothstep(0.08, 0.44, abs(r - 94.0));
        float circ4 = 1.0 - smoothstep(0.10, 0.58, abs(r - 148.0));
        float circ5 = 1.0 - smoothstep(0.12, 0.72, abs(r - 196.0));

        // Radial symmetry spokes + 4 cardinal avenue guide lines
        float spokeAngle = abs(mod(angle + sector * 0.5, sector) - sector * 0.5);
        float spokes = (1.0 - smoothstep(0.04, 0.26, spokeAngle * r))
          * smoothstep(10.0, 18.0, r)
          * (1.0 - smoothstep(195.0, 224.0, r));

        // Subtle infinite mirror coordinate grid in outer zones (r = 55..220m)
        vec2 gridCell = abs(fract(p / 24.0 - 0.5) - 0.5) / 0.032;
        float gridLine = (1.0 - min(min(gridCell.x, gridCell.y), 1.0))
          * smoothstep(46.0, 82.0, r)
          * 0.22;

        // Central infinity well rim halo
        float wellRim = (1.0 - smoothstep(0.06, 0.48, abs(r - 10.6))) * 1.35;

        // 4 Corner Satellite Infinity Well halos at (+/-108, +/-108)
        vec2 cornerRel = abs(p) - vec2(108.0, 108.0);
        float cornerR = length(cornerRel);
        float cornerRing = (1.0 - smoothstep(0.06, 0.45, abs(cornerR - 11.5))) * 1.15
          + (1.0 - smoothstep(0.08, 0.48, abs(cornerR - 19.0))) * 0.65;

        vec3 goldLines = uPrimaryColor * (poly1 * 0.95 + poly3 * 0.85 + poly5 * 0.78 + circ1 * 0.9 + circ3 * 0.72 + circ5 * 0.65 + wellRim + cornerRing * 0.65);
        vec3 tealLines = uSecondaryColor * (poly2 * 0.95 + poly4 * 0.84 + poly6 * 0.72 + petalRing * 0.95 + circ2 * 0.82 + circ4 * 0.7 + spokes * 0.55 + gridLine + cornerRing * 0.55);

        // Pulse Surge shockwave expanding across all 230m
        float surgeWave = 0.0;
        if (uPulseIntensity > 0.005) {
          float waveRadius = uPulseProgress * (uMaxRadius * 1.08);
          float ring = exp(-abs(r - waveRadius) * 0.16) * uPulseIntensity;
          float harmonicWake = (0.5 + 0.5 * sin((r - waveRadius) * 0.65)) * exp(-abs(r - waveRadius) * 0.05) * uPulseIntensity * 0.42;
          surgeWave = ring * 1.9 + harmonicWake;
        }

        // Live interactive footstep mirror ripples beneath the explorer
        vec3 rippleGlow = vec3(0.0);
        for (int i = 0; i < 6; i++) {
          vec4 rip = uFootRipples[i];
          float age = uTime - rip.z;
          if (rip.w > 0.01 && age > 0.0 && age < 3.6) {
            float d = length(p - rip.xy);
            float front = age * 9.5;
            float decay = exp(-age * 0.92) * rip.w;
            float ringA = exp(-abs(d - front) * 0.95) * decay;
            float ringB = exp(-abs(d - max(0.0, front - 2.4)) * 1.1) * decay * 0.55;
            rippleGlow += mix(uSecondaryColor, uPrimaryColor, clamp(age * 0.35, 0.0, 1.0)) * (ringA * 1.25 + ringB);
          }
        }

        float pulseLit = 1.0 + surgeWave * 1.4;
        vec3 col = (goldLines + tealLines) * pulseLit + rippleGlow;
        col += mix(uSecondaryColor, uAccentColor, 0.42) * surgeWave * 0.95;

        float breath = 0.86 + 0.14 * sin(t * 1.1 - r * 0.035);
        col *= breath * edgeMask * (0.65 + uReflectionIntensity * 0.45);

        float alpha = clamp(max(col.r, max(col.g, col.b)), 0.0, 0.95);
        if (alpha < 0.01) {
          discard;
        }

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

/**
 * Mirror Surface Shader used for the overhead Ceiling Mirror (FrontSide pointing down so
 * Aerial Top-Down 90 deg view sees straight through into the chamber!) and as fallback floor
 * in headless / software WebGL environments.
 */
export function createMirrorPlaneShaderMaterial(
  shared: KaleidoscopeUniforms,
  options?: { isCeiling?: boolean; maxRadius?: number },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uCameraPos: shared.uCameraPos,
      uSymmetryFolds: shared.uSymmetryFolds,
      uMotionSpeed: shared.uMotionSpeed,
      uReflectionIntensity: shared.uReflectionIntensity,
      uPulseProgress: shared.uPulseProgress,
      uPulseIntensity: shared.uPulseIntensity,
      uBgColor: shared.uBgColor,
      uPrimaryColor: shared.uPrimaryColor,
      uSecondaryColor: shared.uSecondaryColor,
      uAccentColor: shared.uAccentColor,
      uFloorTint: shared.uFloorTint,
      uIsCeiling: { value: options?.isCeiling ? 1.0 : 0.0 },
      uMaxRadius: { value: options?.maxRadius ?? 232.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform vec3 uCameraPos;
      uniform float uSymmetryFolds;
      uniform float uMotionSpeed;
      uniform float uReflectionIntensity;
      uniform float uPulseProgress;
      uniform float uPulseIntensity;
      uniform vec3 uBgColor;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;
      uniform vec3 uFloorTint;
      uniform float uIsCeiling;
      uniform float uMaxRadius;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(uCameraPos - vWorldPos);
        float ndotv = clamp(abs(dot(N, V)), 0.0001, 1.0);
        float fresnel = pow(clamp(1.0 - ndotv, 0.0001, 1.0), 3.0);

        float r = length(vWorldPos.xz);
        float folds = max(uSymmetryFolds, 6.0);
        float t = uTime * max(uMotionSpeed, 0.05);

        float holeMask = smoothstep(9.2, 11.2, r);
        if (holeMask < 0.02) {
          discard;
        }

        // Open subtle translucent skylight apertures over the 4 corner satellite wells too
        vec2 cornerRel = abs(vWorldPos.xz) - vec2(108.0, 108.0);
        float cornerHole = smoothstep(9.8, 11.6, length(cornerRel));
        float combinedMask = holeMask * (uIsCeiling > 0.5 ? 1.0 : cornerHole);
        if (combinedMask < 0.02) {
          discard;
        }

        vec2 reflP = vWorldPos.xz + (-V.xz / max(abs(V.y), 0.25)) * 12.0;
        float angle = atan(reflP.y, reflP.x);
        float sector = 6.2831853 / folds;
        float foldedA = abs(mod(angle + sector * 0.5, sector) - sector * 0.5);
        float rayGlow = (1.0 - smoothstep(0.02, 0.14, foldedA)) * exp(-length(reflP) * 0.0085);

        float concentric = 0.5 + 0.5 * sin(length(reflP) * 0.14 - t * 0.8);
        float ringShimmer = smoothstep(0.82, 0.99, concentric) * (1.0 - smoothstep(uMaxRadius * 0.65, uMaxRadius, r));

        vec3 baseGlass = mix(uBgColor, uFloorTint, 0.72);
        vec3 mirrorTint = mix(uSecondaryColor, uPrimaryColor, fresnel * 0.65);
        vec3 col = baseGlass
          + mirrorTint * (rayGlow * 0.36 + ringShimmer * 0.22 + fresnel * 0.28) * uReflectionIntensity;

        if (uPulseIntensity > 0.005) {
          float waveR = uPulseProgress * uMaxRadius;
          float wave = exp(-abs(r - waveR) * 0.14) * uPulseIntensity;
          col += mix(uPrimaryColor, uAccentColor, 0.45) * wave * 0.55;
        }

        float edgeVignette = 1.0 - smoothstep(uMaxRadius * 0.78, uMaxRadius * 1.02, r);
        col = mix(uBgColor * 0.9, col, 0.35 + edgeVignette * 0.65);

        float alpha = uIsCeiling > 0.5
          ? clamp((0.58 + fresnel * 0.32) * combinedMask, 0.0, 0.9)
          : clamp(combinedMask, 0.0, 1.0);

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: options?.isCeiling ? false : true,
    side: THREE.FrontSide,
  });
}

/**
 * Dodecagonal Prism Chamber Mirror Wall Shader: simulates deep 10-layer recursive reflections
 * inside a monumental 464m kaleidoscope tube with iron-glass absorption and aurora light seams.
 */
export function createPrismChamberWallMaterial(
  shared: KaleidoscopeUniforms,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uCameraPos: shared.uCameraPos,
      uSymmetryFolds: shared.uSymmetryFolds,
      uMotionSpeed: shared.uMotionSpeed,
      uReflectionIntensity: shared.uReflectionIntensity,
      uPulseProgress: shared.uPulseProgress,
      uPulseIntensity: shared.uPulseIntensity,
      uBgColor: shared.uBgColor,
      uPrimaryColor: shared.uPrimaryColor,
      uSecondaryColor: shared.uSecondaryColor,
      uAccentColor: shared.uAccentColor,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform vec3 uCameraPos;
      uniform float uSymmetryFolds;
      uniform float uMotionSpeed;
      uniform float uReflectionIntensity;
      uniform float uPulseProgress;
      uniform float uPulseIntensity;
      uniform vec3 uBgColor;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(uCameraPos - vWorldPos);
        float ndotv = clamp(abs(dot(N, V)), 0.0001, 1.0);
        float fresnel = pow(clamp(1.0 - ndotv, 0.0001, 1.0), 2.8);

        float t = uTime * max(uMotionSpeed, 0.05);
        vec2 uvCentered = vUv - 0.5;

        // 10-layer parallax-shifted mirrored light corridors receding endlessly into each wall
        vec3 accum = vec3(0.0);
        for (int i = 0; i < 10; i++) {
          float fi = float(i);
          float depth = 1.0 + fi * 0.85;
          vec3 glassAbsorb = exp(-fi * vec3(0.20, 0.09, 0.12));

          vec2 p = uvCentered * (1.0 + fi * 0.28);
          p.x += (V.x - V.z) * 0.045 * depth;
          p.y += V.y * 0.032 * depth;

          vec2 boxEdge = abs(p) - vec2(0.43, 0.45);
          float frameDist = abs(max(boxEdge.x, boxEdge.y));
          float frameLine = 1.0 - smoothstep(0.003, 0.016 + fi * 0.0025, frameDist);

          float diag = abs(abs(p.x * 1.4) - abs(p.y * 0.9 + sin(t * 0.25 + fi * 0.7) * 0.08));
          float chevron = (1.0 - smoothstep(0.003, 0.020, diag)) * 0.52;

          // Suspended glowing lantern dots mirrored down the virtual horizon
          vec2 dotGrid = fract(p * vec2(8.0, 5.0)) - 0.5;
          float lanternDot = (1.0 - smoothstep(0.02, 0.11, length(dotGrid))) * 0.42;

          vec3 tierCol = mix(uSecondaryColor, uPrimaryColor, mod(fi, 2.0) * 0.72 + 0.14);
          if (fi > 5.5) {
            tierCol = mix(tierCol, uAccentColor, 0.42);
          }
          accum += tierCol * glassAbsorb * (frameLine * 0.65 + chevron + lanternDot) * exp(-fi * 0.20);
        }

        float edgeSeamX = 1.0 - smoothstep(0.0, 0.018, min(vUv.x, 1.0 - vUv.x));
        float edgeSeamY = 1.0 - smoothstep(0.0, 0.016, min(vUv.y, 1.0 - vUv.y));
        vec3 seamLight = uPrimaryColor * edgeSeamX * 0.85 + uSecondaryColor * edgeSeamY * 0.7;

        float wallSurge = 0.0;
        if (uPulseIntensity > 0.005) {
          float waveY = abs(vUv.y - 0.14) - uPulseProgress * 1.15;
          wallSurge = exp(-abs(waveY) * 9.0) * uPulseIntensity;
        }

        vec3 baseDark = uBgColor * 1.15 + vec3(0.008, 0.032, 0.042);
        vec3 col = baseDark
          + accum * (0.50 + uReflectionIntensity * 0.65)
          + seamLight * (0.72 + wallSurge * 1.4)
          + mix(uSecondaryColor, uAccentColor, 0.45) * fresnel * 0.34 * uReflectionIntensity
          + uPrimaryColor * wallSurge * 0.65;

        col = col / (vec3(1.0) + col * 0.25);

        gl_FragColor = vec4(col, 0.96);
      }
    `,
    transparent: true,
    depthWrite: true,
    side: THREE.FrontSide,
  });
}

/**
 * 24-Layer True-Parallax Kusama Infinity Portal Tunnel Shader:
 * Used inside walkable Infinity Mirror Portals & Shrines across the map.
 * Transforms view vector into portal tangent space so walking past or peering into
 * the mirror reveals an endless receding corridor of glowing sacred arches and crystal pearls!
 */
export function createInfinityPortalTunnelMaterial(
  shared: KaleidoscopeUniforms,
  options?: { archSides?: number; accentBias?: number },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uCameraPos: shared.uCameraPos,
      uSymmetryFolds: shared.uSymmetryFolds,
      uMotionSpeed: shared.uMotionSpeed,
      uReflectionIntensity: shared.uReflectionIntensity,
      uPulseProgress: shared.uPulseProgress,
      uPulseIntensity: shared.uPulseIntensity,
      uBgColor: shared.uBgColor,
      uPrimaryColor: shared.uPrimaryColor,
      uSecondaryColor: shared.uSecondaryColor,
      uAccentColor: shared.uAccentColor,
      uArchSides: { value: options?.archSides ?? 6.0 },
      uAccentBias: { value: options?.accentBias ?? 0.35 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vTangentX;
      varying vec3 vTangentY;

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        mat3 m3 = mat3(modelMatrix);
        vWorldNormal = normalize(m3 * normal);
        vTangentX = normalize(m3 * vec3(1.0, 0.0, 0.0));
        vTangentY = normalize(m3 * vec3(0.0, 1.0, 0.0));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform vec3 uCameraPos;
      uniform float uSymmetryFolds;
      uniform float uMotionSpeed;
      uniform float uReflectionIntensity;
      uniform float uPulseProgress;
      uniform float uPulseIntensity;
      uniform vec3 uBgColor;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;
      uniform float uArchSides;
      uniform float uAccentBias;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vTangentX;
      varying vec3 vTangentY;

      float sdPoly2D(vec2 p, float r, float sides) {
        float n = max(sides, 3.0);
        float an = 3.14159265 / n;
        float he = r * cos(an);
        float a = atan(p.y, p.x);
        float bn = mod(a + an, 2.0 * an) - an;
        vec2 q = length(p) * vec2(cos(bn), abs(sin(bn)));
        return q.x - he;
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(uCameraPos - vWorldPos);
        if (dot(N, V) < 0.0) {
          N = -N;
        }

        // Project incoming view ray into local portal tangent plane for authentic 3D parallax!
        float vz = max(abs(dot(V, N)), 0.18);
        vec2 viewShift = vec2(-dot(V, normalize(vTangentX)), -dot(V, normalize(vTangentY))) / vz;
        viewShift = clamp(viewShift, vec2(-1.8), vec2(1.8));

        vec2 uvC = (vUv - 0.5) * 2.0;
        float t = uTime * max(uMotionSpeed, 0.05);
        float sides = max(uArchSides, 4.0);

        vec3 accum = vec3(0.0);
        for (int i = 0; i < 24; i++) {
          float fi = float(i);
          // Smooth animated continuous depth glide into infinity
          float z = 0.55 + fi * 0.42;
          float scale = 1.0 + z * 0.85;
          vec2 p = uvC * scale + viewShift * (z * 0.24);

          // Gentle sacred twist per mirror bounce
          float twist = t * 0.16 + fi * 0.085;
          float cs = cos(twist);
          float sn = sin(twist);
          vec2 pr = mat2(cs, -sn, sn, cs) * p;

          float dFrame = abs(sdPoly2D(pr, 0.72, sides));
          float neonFrame = 1.0 - smoothstep(0.012, 0.052 + fi * 0.002, dFrame);

          // Glowing Kusama-style corner pearls along each receding frame
          float a = atan(pr.y, pr.x);
          float sec = 6.2831853 / sides;
          float corner = 1.0 - smoothstep(0.04, 0.24, abs(mod(a, sec) - sec * 0.5) * length(pr));
          float pearl = (1.0 - smoothstep(0.015, 0.09, abs(length(pr) - 0.76))) * corner * 1.45;

          // Physical iron-glass green-emerald absorption + exponential depth fade
          vec3 glassTint = exp(-fi * vec3(0.11, 0.055, 0.068));
          float depthFade = exp(-fi * 0.095);

          // Sequential Pulse Surge racing deep down the infinity tunnel!
          float tunnelSurge = 0.0;
          if (uPulseIntensity > 0.005) {
            float waveLayer = uPulseProgress * 26.0;
            tunnelSurge = exp(-abs(fi - waveLayer) * 0.45) * uPulseIntensity * 2.2;
          }

          vec3 colLayer = mix(uPrimaryColor, uSecondaryColor, mod(fi, 2.0) * 0.76 + 0.12);
          colLayer = mix(colLayer, uAccentColor, uAccentBias * smoothstep(6.0, 20.0, fi));

          accum += colLayer * glassTint * (neonFrame * 0.62 + pearl * 0.58) * depthFade * (1.0 + tunnelSurge);
        }

        float fresnel = pow(clamp(1.0 - clamp(dot(N, V), 0.0001, 1.0), 0.0001, 1.0), 3.0);
        vec3 col = uBgColor * 0.85 + accum * (0.58 + uReflectionIntensity * 0.52)
          + mix(uSecondaryColor, uPrimaryColor, 0.5) * fresnel * 0.35;

        col = col / (vec3(1.0) + col * 0.28);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide,
  });
}

/**
 * Exponentially Attenuated Vertical Infinity Well Material (used on 48 instanced tiers
 * above & below the chamber + 4 corner satellite wells with sequential Pulse Surge illumination).
 */
export function createInfinityWellLayerMaterial(
  shared: KaleidoscopeUniforms,
  options?: { baseOpacity?: number; isCoreEcho?: boolean; decayRate?: number },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uReflectionIntensity: shared.uReflectionIntensity,
      uPulseProgress: shared.uPulseProgress,
      uPulseIntensity: shared.uPulseIntensity,
      uPrimaryColor: shared.uPrimaryColor,
      uSecondaryColor: shared.uSecondaryColor,
      uAccentColor: shared.uAccentColor,
      uBaseOpacity: { value: options?.baseOpacity ?? 0.9 },
      uIsCoreEcho: { value: options?.isCoreEcho ? 1.0 : 0.0 },
      uDecayRate: { value: options?.decayRate ?? 0.028 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vInstanceCol;
      varying vec3 vWorldNormal;

      void main() {
        #ifdef USE_INSTANCING
          vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        #else
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
        #endif
        #ifdef USE_INSTANCING_COLOR
          vInstanceCol = instanceColor;
        #else
          vInstanceCol = vec3(1.0);
        #endif
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform float uReflectionIntensity;
      uniform float uPulseProgress;
      uniform float uPulseIntensity;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;
      uniform float uBaseOpacity;
      uniform float uIsCoreEcho;
      uniform float uDecayRate;

      varying vec3 vWorldPos;
      varying vec3 vInstanceCol;
      varying vec3 vWorldNormal;

      void main() {
        float distY = abs(vWorldPos.y - 8.2);
        float expFade = exp(-distY * uDecayRate);
        vec3 glassShift = exp(-distY * vec3(0.0095, 0.0035, 0.005));

        float surgeLit = 0.0;
        if (uPulseIntensity > 0.005) {
          float waveY = uPulseProgress * 105.0;
          surgeLit = exp(-abs(distY - waveY) * 0.12) * uPulseIntensity * 2.4;
        }

        float shimmer = 0.86 + 0.14 * sin(uTime * 1.4 - distY * 0.15);
        vec3 baseCol = vInstanceCol * glassShift * (0.88 + surgeLit);
        if (uIsCoreEcho > 0.5) {
          baseCol = mix(uSecondaryColor, uPrimaryColor, 0.55) * glassShift * (0.75 + surgeLit * 1.2);
        } else {
          baseCol += mix(uPrimaryColor, uAccentColor, 0.35) * surgeLit * 0.45;
        }

        float alpha = clamp(expFade * uBaseOpacity * shimmer * (0.55 + uReflectionIntensity * 0.55 + surgeLit * 0.25), 0.0, 0.96);
        gl_FragColor = vec4(baseCol * expFade * shimmer * (1.0 + surgeLit * 0.5), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Volumetric Vertical Light Beam (God Rays) shooting vertically through the core
 * from the bottom of the Vertical Infinity Well (-96m) to the Ceiling Mirror (+92m).
 */
export function createVolumetricGodRayMaterial(
  shared: KaleidoscopeUniforms,
  options?: { opacity?: number; useSecondary?: boolean },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uCameraPos: shared.uCameraPos,
      uPulseIntensity: shared.uPulseIntensity,
      uPrimaryColor: shared.uPrimaryColor,
      uSecondaryColor: shared.uSecondaryColor,
      uAccentColor: shared.uAccentColor,
      uOpacity: { value: options?.opacity ?? 0.26 },
      uUseSecondary: { value: options?.useSecondary ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform vec3 uCameraPos;
      uniform float uPulseIntensity;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;
      uniform float uOpacity;
      uniform float uUseSecondary;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(uCameraPos - vWorldPos);
        float ndotv = clamp(abs(dot(N, V)), 0.0001, 1.0);

        float edgeSoft = pow(ndotv, 2.0);
        float endFade = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y));
        float coreFocus = exp(-abs(vWorldPos.y - 8.2) * 0.018);

        float streak = 0.72 + 0.28 * sin(vUv.x * 37.699 + uTime * 0.7) * sin(vWorldPos.y * 0.25 - uTime * 2.1);

        vec3 baseCol = mix(uPrimaryColor, uSecondaryColor, uUseSecondary);
        baseCol = mix(baseCol, uAccentColor, uPulseIntensity * 0.35);

        float intensity = edgeSoft * endFade * (0.35 + coreFocus * 0.65) * streak * (1.0 + uPulseIntensity * 1.45);
        float alpha = clamp(intensity * uOpacity, 0.0, 0.85);

        gl_FragColor = vec4(baseCol * intensity * 1.15, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Luminous Prismatic Kinetic Fauna Material (used on teamLab-inspired crystal butterflies
 * and luminous manta/koi light-ribbons gliding across the Mirror Sea & Prism Archways).
 */
export function createLuminousSwarmMaterial(
  shared: KaleidoscopeUniforms,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uPulseIntensity: shared.uPulseIntensity,
      uPrimaryColor: shared.uPrimaryColor,
      uSecondaryColor: shared.uSecondaryColor,
      uAccentColor: shared.uAccentColor,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vInstanceCol;
      varying vec3 vLocalPos;

      uniform float uTime;

      void main() {
        vUv = uv;
        vLocalPos = position;
        #ifdef USE_INSTANCING_COLOR
          vInstanceCol = instanceColor;
        #else
          vInstanceCol = vec3(1.0);
        #endif

        // Gentle wing / fin flutter along local X wingspan
        vec3 displaced = position;
        float wingFlap = sin(uTime * 6.2 + float(gl_InstanceID) * 0.9) * abs(position.x) * 0.42;
        displaced.y += wingFlap;

        #ifdef USE_INSTANCING
          vec4 wp = modelMatrix * instanceMatrix * vec4(displaced, 1.0);
        #else
          vec4 wp = modelMatrix * vec4(displaced, 1.0);
        #endif
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform float uPulseIntensity;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;

      varying vec2 vUv;
      varying vec3 vInstanceCol;
      varying vec3 vLocalPos;

      void main() {
        float wingDist = length(vLocalPos.xz);
        float rim = smoothstep(0.18, 0.95, wingDist);
        float shimmer = 0.78 + 0.22 * sin(uTime * 4.0 + vLocalPos.x * 5.0);
        vec3 col = mix(vInstanceCol, uPrimaryColor, rim * 0.45) * shimmer * (1.1 + uPulseIntensity * 1.2);
        float alpha = clamp((0.68 + rim * 0.28) * (1.0 - smoothstep(0.92, 1.25, wingDist)), 0.15, 0.96);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Zero-CPU GPU-Animated Instanced Floating Orb Material for 780+ Kusama hanging light curtains
 * and suspended lanterns. Animates vertical bobbing, breathing scale, and Pulse Surge entirely
 * in the vertex shader with zero per-frame matrix updates or PCIe uploads!
 */
export function createFloatingOrbShaderMaterial(
  shared: KaleidoscopeUniforms,
  options?: { bobAmplitude?: number; pulseScale?: number; opacity?: number },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uMotionSpeed: shared.uMotionSpeed,
      uPulseIntensity: shared.uPulseIntensity,
      uBobAmp: { value: options?.bobAmplitude ?? 0.34 },
      uPulseScale: { value: options?.pulseScale ?? 0.42 },
      uOpacity: { value: options?.opacity ?? 0.94 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uMotionSpeed;
      uniform float uPulseIntensity;
      uniform float uBobAmp;
      uniform float uPulseScale;

      varying vec3 vInstanceCol;
      varying float vShimmer;

      void main() {
        #ifdef USE_INSTANCING_COLOR
          vInstanceCol = instanceColor;
        #else
          vInstanceCol = vec3(1.0);
        #endif

        float t = uTime * max(uMotionSpeed, 0.05);
        float phase = float(gl_InstanceID) * 0.73;
        float breathe = 0.88 + 0.16 * sin(t * 1.4 + phase);
        float scaleBoost = breathe * (1.0 + uPulseIntensity * uPulseScale);
        vShimmer = 0.84 + 0.16 * sin(t * 2.1 + phase * 1.7);

        vec3 localPos = position * scaleBoost;

        #ifdef USE_INSTANCING
          vec4 wp = modelMatrix * instanceMatrix * vec4(localPos, 1.0);
        #else
          vec4 wp = modelMatrix * vec4(localPos, 1.0);
        #endif

        wp.y += sin(t * 0.82 + phase) * uBobAmp;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uPulseIntensity;
      uniform float uOpacity;

      varying vec3 vInstanceCol;
      varying float vShimmer;

      void main() {
        vec3 col = vInstanceCol * vShimmer * (1.05 + uPulseIntensity * 0.85);
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}


