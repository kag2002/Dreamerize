import * as THREE from 'three';
import { DONG_HO_PALETTE } from './dongHoWorldBible';

/**
 * Detect software WebGL renderers (SwiftShader, llvmpipe, WARP) purely for
 * rendering cost adaptations (pixel ratio, antialias, frame pacing) without
 * altering scene objects, layout, or artistic look.
 */
export function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

/**
 * Software-WebGL-safe frame pacing helper: waits for CPU WebGL draw completion
 * via fenceSync before scheduling the next tick so the main thread stays responsive.
 */
export function scheduleAfterDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  setTimerId: (id: number) => void,
): void {
  const gl = renderer.getContext();
  if ('fenceSync' in gl && typeof gl.fenceSync === 'function') {
    const gl2 = gl as WebGL2RenderingContext;
    const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl2.flush();
    const poll = () => {
      if (!sync) {
        setTimerId(window.setTimeout(cb, 80));
        return;
      }
      const state = gl2.getSyncParameter(sync, gl2.SYNC_STATUS);
      if (state === gl2.UNSIGNALED) {
        setTimerId(window.setTimeout(poll, 5));
      } else {
        gl2.deleteSync(sync);
        setTimerId(window.setTimeout(cb, 80));
      }
    };
    setTimerId(window.setTimeout(poll, 5));
  } else {
    setTimerId(window.setTimeout(cb, 80));
  }
}

export interface SharedWoodblockUniforms {
  uTime: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uFogColor: { value: THREE.Color };
  uFogDensity: { value: number };
  uPaperColor: { value: THREE.Color };
  uInkColor: { value: THREE.Color };
}

export function createSharedWoodblockUniforms(): SharedWoodblockUniforms {
  return {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.32, 0.42, -0.85).normalize() },
    uFogColor: { value: new THREE.Color('#D4DFDE') },
    uFogDensity: { value: 0.00145 },
    uPaperColor: { value: new THREE.Color(DONG_HO_PALETTE.paperLight) },
    uInkColor: { value: new THREE.Color(DONG_HO_PALETTE.ink) },
  };
}

/**
 * Shared GLSL snippet: organic Do paper fiber grain, iridescent Diep oyster-shell
 * shimmer, woodblock carving hatching, and warm paper Exp2 distance fog.
 */
const DONG_HO_COMMON_GLSL = /* glsl */ `
float dhHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float dhNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(dhHash(i + vec2(0.0, 0.0)), dhHash(i + vec2(1.0, 0.0)), u.x),
    mix(dhHash(i + vec2(0.0, 1.0)), dhHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

// Organic fibrous Do paper grain unified across screen space (smooth, zero blocky squares)
float doPaperFiber(vec2 screenPos) {
  float fine = dhNoise(screenPos * 0.14);
  float fiberH = dhNoise(vec2(screenPos.x * 0.032, screenPos.y * 0.22));
  float fiberV = dhNoise(vec2(screenPos.x * 0.20, screenPos.y * 0.035));
  return (fine * 0.48 + fiberH * 0.28 + fiberV * 0.24) - 0.5;
}

// Subtle iridescent oyster-shell (vo diep) micro-sparkle based on view angle
vec3 diepShellShimmer(vec2 screenPos, vec3 worldNormal, vec3 viewDir, float baseLuminance) {
  float ndv = clamp(dot(normalize(worldNormal), normalize(viewDir)), 0.0, 1.0);
  vec2 cell = floor(screenPos * 0.42);
  float sparkleSeed = dhHash(cell + floor(viewDir.xz * 7.0) * 0.07);
  float sparkle = smoothstep(0.965, 0.998, sparkleSeed);
  float sheen = pow(1.0 - ndv, 2.2) * 0.09 + sparkle * 0.16;
  vec3 pearlTint = mix(vec3(1.0, 0.96, 0.85), vec3(0.89, 0.97, 0.93), sin(ndv * 6.2831 + screenPos.x * 0.02) * 0.5 + 0.5);
  return pearlTint * sheen * smoothstep(0.35, 0.88, baseLuminance);
}

// Clean continuous diagonal carved woodblock shadow lines (no moire blocks)
float woodblockHatch(vec2 screenPos, float density) {
  float diag = (screenPos.x + screenPos.y * 0.65) * density;
  float jitter = dhNoise(screenPos * 0.025) * 0.6;
  return smoothstep(0.45, 0.78, sin(diag + jitter) * 0.5 + 0.5);
}

// Warm Do-paper Exp2 atmospheric fog
vec3 applyPaperFog(vec3 color, float fogDepth, vec3 fogColor, float fogDensity) {
  float fogFactor = 1.0 - exp(-fogDensity * fogDensity * fogDepth * fogDepth);
  return mix(color, fogColor, clamp(fogFactor, 0.0, 0.96));
}
`;

export interface WoodblockMaterialOptions {
  color?: string | number;
  shadowTint?: string | number;
  vertexColors?: boolean;
  instanced?: boolean;
  windStrength?: number;
  windHeightScale?: number;
  hatchStrength?: number;
  shimmerStrength?: number;
  side?: THREE.Side;
  polygonOffset?: boolean;
  paperGrainStrength?: number;
}

/**
 * Custom Woodblock 3D ShaderMaterial - replaces PBR entirely.
 * Produces flat 2-3 tone hard woodblock steps, shadow carving hatching,
 * unified Do paper fiber grain, subtle Diep oyster-shell shimmer, and paper fog.
 */
export function createWoodblockMaterial(
  shared: SharedWoodblockUniforms,
  opts: WoodblockMaterialOptions = {},
): THREE.ShaderMaterial {
  const baseColor = new THREE.Color(opts.color ?? DONG_HO_PALETTE.paperWarm);
  const shadowColor = new THREE.Color(opts.shadowTint ?? DONG_HO_PALETTE.ink);
  const useVertexColors = Boolean(opts.vertexColors);

  const vertexShader = /* glsl */ `
    uniform float uTime;
    uniform float uWindStrength;
    uniform float uWindHeightScale;

    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;
    varying float vFogDepth;
    varying vec3 vColor;

    void main() {
      vec3 pos = position;
      vec3 norm = normal;

      #ifdef USE_COLOR
        vec3 baseVCol = color;
      #else
        vec3 baseVCol = vec3(1.0);
      #endif

      #ifdef USE_INSTANCING
        #ifdef USE_INSTANCING_COLOR
          baseVCol *= instanceColor;
        #endif
        vec4 worldBase = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        if (uWindStrength > 0.001) {
          float bend = clamp(pos.y * uWindHeightScale, 0.0, 1.5);
          float phase = worldBase.x * 0.25 + worldBase.z * 0.21 + uTime * 1.9;
          pos.x += sin(phase) * uWindStrength * bend * bend;
          pos.z += cos(phase * 0.8) * uWindStrength * 0.65 * bend * bend;
        }
        vec4 worldPos = modelMatrix * instanceMatrix * vec4(pos, 1.0);
        mat3 instNormalMat = mat3(modelMatrix * instanceMatrix);
        vWorldNormal = normalize(instNormalMat * norm);
      #else
        if (uWindStrength > 0.001) {
          float bend = clamp(pos.y * uWindHeightScale, 0.0, 1.5);
          float phase = position.x * 0.35 + uTime * 1.6;
          pos.x += sin(phase) * uWindStrength * bend;
        }
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * norm);
      #endif

      vColor = baseVCol;
      vWorldPos = worldPos.xyz;
      vec4 mvPos = viewMatrix * worldPos;
      vFogDepth = -mvPos.z;
      gl_Position = projectionMatrix * mvPos;
    }
  `;

  const fragmentShader = /* glsl */ `
    uniform vec3 uBaseColor;
    uniform vec3 uShadowTint;
    uniform vec3 uSunDir;
    uniform vec3 uFogColor;
    uniform float uFogDensity;
    uniform vec3 uPaperColor;
    uniform vec3 uInkColor;
    uniform float uHatchStrength;
    uniform float uShimmerStrength;
    uniform float uPaperGrainStrength;

    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;
    varying float vFogDepth;
    varying vec3 vColor;

    ${DONG_HO_COMMON_GLSL}

    void main() {
      vec3 N = normalize(vWorldNormal);
      vec3 V = normalize(cameraPosition - vWorldPos);
      vec2 screenPos = gl_FragCoord.xy;

      // Subtle woodblock edge misregistration shift via world position hash
      float regNoise = (dhNoise(vWorldPos.xz * 0.35) - 0.5) * 0.05;
      float ndl = dot(N, normalize(uSunDir)) + regNoise;

      // Hard 3-band flat woodblock tonal steps (zero smooth plastic PBR falloff)
      float litBand = step(0.18, ndl);
      float hiBand = step(0.68, ndl);

      vec3 pigment = uBaseColor * vColor;
      vec3 midTone = mix(pigment * 0.72, uShadowTint, 0.18);
      vec3 darkTone = mix(pigment * 0.56, uInkColor, 0.28);
      vec3 brightTone = mix(pigment, uPaperColor, 0.11);

      vec3 col = mix(darkTone, pigment, litBand);
      col = mix(col, brightTone, hiBand * 0.65);

      // Parallel woodblock carving hatching in shadowed bands (crisp, non-noisy)
      if (litBand < 0.5 && uHatchStrength > 0.01) {
        float hatch = woodblockHatch(screenPos, 0.42);
        col = mix(col, mix(midTone, uInkColor, 0.42), (1.0 - hatch) * uHatchStrength * 0.65);
      }

      // Subtle grazing charcoal ink edge accent (crisp woodcut contour)
      float rim = 1.0 - max(0.0, dot(N, V));
      float inkRim = smoothstep(0.78, 0.95, rim);
      col = mix(col, uInkColor, inkRim * 0.32);

      // Unified Do paper fiber grain
      float grain = doPaperFiber(screenPos) * uPaperGrainStrength;
      col += vec3(grain * 0.95, grain * 0.90, grain * 0.78);

      // Iridescent Diep shell shimmer on bright areas
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col += diepShellShimmer(screenPos, N, V, lum) * uShimmerStrength;

      // Blend distant geometry smoothly into Do paper horizon fog
      col = applyPaperFog(col, vFogDepth, uFogColor, uFogDensity);

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uSunDir: shared.uSunDir,
      uFogColor: shared.uFogColor,
      uFogDensity: shared.uFogDensity,
      uPaperColor: shared.uPaperColor,
      uInkColor: shared.uInkColor,
      uBaseColor: { value: baseColor },
      uShadowTint: { value: shadowColor },
      uWindStrength: { value: opts.windStrength ?? 0 },
      uWindHeightScale: { value: opts.windHeightScale ?? 0.45 },
      uHatchStrength: { value: opts.hatchStrength ?? 0.34 },
      uShimmerStrength: { value: opts.shimmerStrength ?? 0.85 },
      uPaperGrainStrength: { value: opts.paperGrainStrength ?? 0.085 },
    },
    vertexShader,
    fragmentShader,
    vertexColors: useVertexColors,
    side: opts.side ?? THREE.FrontSide,
    polygonOffset: opts.polygonOffset ?? false,
    polygonOffsetFactor: opts.polygonOffset ? -1 : 0,
    polygonOffsetUnits: opts.polygonOffset ? -1 : 0,
  });
}

const _smoothOutlineGeoCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();

/**
 * Returns a geometry copy with position-averaged smooth normals so inverted-hull
 * ink outlines stay continuous around hard box/bevel corners with zero spikes or gaps.
 */
function getSmoothOutlineGeometry(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const cached = _smoothOutlineGeoCache.get(src);
  if (cached) return cached;
  const pos = src.attributes.position;
  if (!pos) return src;
  const norm = src.attributes.normal;
  if (!norm) return src;

  const clone = src.clone();
  const cPos = clone.attributes.position;
  const acc = new Map<string, THREE.Vector3>();
  const tmp = new THREE.Vector3();

  for (let i = 0; i < cPos.count; i++) {
    const key = `${Math.round(cPos.getX(i) * 1000)}_${Math.round(cPos.getY(i) * 1000)}_${Math.round(cPos.getZ(i) * 1000)}`;
    tmp.set(norm.getX(i), norm.getY(i), norm.getZ(i));
    const prev = acc.get(key);
    if (prev) prev.add(tmp);
    else acc.set(key, tmp.clone());
  }

  const smoothNorm = new Float32Array(cPos.count * 3);
  for (let i = 0; i < cPos.count; i++) {
    const key = `${Math.round(cPos.getX(i) * 1000)}_${Math.round(cPos.getY(i) * 1000)}_${Math.round(cPos.getZ(i) * 1000)}`;
    const avg = acc.get(key);
    if (avg && avg.lengthSq() > 1e-6) {
      avg.normalize();
      smoothNorm[i * 3] = avg.x;
      smoothNorm[i * 3 + 1] = avg.y;
      smoothNorm[i * 3 + 2] = avg.z;
    } else {
      smoothNorm[i * 3] = norm.getX(i);
      smoothNorm[i * 3 + 1] = norm.getY(i);
      smoothNorm[i * 3 + 2] = norm.getZ(i);
    }
  }
  clone.setAttribute('normal', new THREE.BufferAttribute(smoothNorm, 3));
  _smoothOutlineGeoCache.set(src, clone);
  return clone;
}

/**
 * Hand-carved woodblock ink outline material (Inverted Hull with smooth averaged normals).
 */
export function createInkOutlineMaterial(
  shared: SharedWoodblockUniforms,
  thickness = 0.045,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uInkColor: shared.uInkColor,
      uFogColor: shared.uFogColor,
      uFogDensity: shared.uFogDensity,
      uThickness: { value: thickness },
    },
    vertexShader: /* glsl */ `
      uniform float uThickness;
      varying float vFogDepth;

      void main() {
        vec3 displaced = position + normalize(normal) * uThickness;
        vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
        vFogDepth = -mvPos.z;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uInkColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying float vFogDepth;

      ${DONG_HO_COMMON_GLSL}

      void main() {
        vec3 col = applyPaperFog(uInkColor, vFogDepth, uFogColor, uFogDensity);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
  });
}

/**
 * Helper to attach a hand-carved inverted-hull ink outline to any stylized 3D mesh.
 */
export function attachInkOutline(
  mesh: THREE.Mesh,
  outlineMat: THREE.ShaderMaterial,
): THREE.Mesh {
  const outline = new THREE.Mesh(getSmoothOutlineGeometry(mesh.geometry), outlineMat);
  outline.name = `${mesh.name || 'mesh'}_ink_outline`;
  outline.renderOrder = -1;
  mesh.add(outline);
  return outline;
}

export interface PopUpMaterialOptions {
  waveAmp?: number;
  waveFreq?: number;
  wavePhase?: number;
  misregPx?: number;
  tint?: string | number;
  isShadowLayer?: boolean;
  doubleSided?: boolean;
  side?: THREE.Side;
}

/**
 * 2.5D Layered Paper Pop-Up Actor ShaderMaterial.
 * Renders Dong Ho woodblock painting cutouts on BOTH front and back faces with:
 * - Subtle color/ink woodblock print misregistration offset
 * - Unified Do paper fiber grain + Diep shell shimmer (properly lit on both faces)
 * - Vertex wave puppetry (for swimming carp tails, waving kites, dancing silk)
 * - Warm paper Exp2 fog
 */
export function createPopUpShaderMaterial(
  shared: SharedWoodblockUniforms,
  texture: THREE.Texture,
  opts: PopUpMaterialOptions = {},
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uTime: shared.uTime,
      uFogColor: shared.uFogColor,
      uFogDensity: shared.uFogDensity,
      uInkColor: shared.uInkColor,
      uTint: { value: new THREE.Color(opts.tint ?? '#FFFFFF') },
      uWaveAmp: { value: opts.waveAmp ?? 0.0 },
      uWaveFreq: { value: opts.waveFreq ?? 2.2 },
      uWavePhase: { value: opts.wavePhase ?? 0.0 },
      uMisreg: { value: opts.misregPx ?? 0.0016 },
      uIsBacking: { value: opts.isShadowLayer ? 1.0 : 0.0 },
      uHighlight: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWaveAmp;
      uniform float uWaveFreq;
      uniform float uWavePhase;

      varying vec2 vUv;
      varying float vFogDepth;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vUv = uv;
        vec3 pos = position;

        if (uWaveAmp > 0.0001) {
          float weight = smoothstep(0.05, 0.95, uv.y) * 0.65 + abs(uv.x - 0.5) * 0.85;
          pos.z += sin(uv.x * 5.2 + uTime * uWaveFreq + uWavePhase) * uWaveAmp * weight;
          pos.x += cos(uv.y * 3.1 + uTime * uWaveFreq * 0.8 + uWavePhase) * uWaveAmp * 0.25 * uv.y;
        }

        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 mvPos = viewMatrix * worldPos;
        vFogDepth = -mvPos.z;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uInkColor;
      uniform vec3 uTint;
      uniform float uMisreg;
      uniform float uIsBacking;
      uniform float uHighlight;

      varying vec2 vUv;
      varying float vFogDepth;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      ${DONG_HO_COMMON_GLSL}

      void main() {
        vec4 baseSample = texture2D(uMap, vUv);
        if (baseSample.a < 0.35) discard;

        vec2 screenPos = gl_FragCoord.xy;
        vec3 col;

        if (uIsBacking > 0.5) {
          col = mix(vec3(0.84, 0.76, 0.61), uInkColor, 0.32);
        } else {
          vec4 shifted = texture2D(uMap, clamp(vUv + vec2(uMisreg, -uMisreg * 0.7), 0.0, 1.0));
          float inkMask = 1.0 - smoothstep(0.14, 0.32, dot(baseSample.rgb, vec3(0.3, 0.59, 0.11)));
          // Only blend misregistration where shifted sample is opaque (prevents faint edge bleed)
          vec3 pigment = shifted.a > 0.5 ? mix(shifted.rgb, baseSample.rgb, 0.72) : baseSample.rgb;
          col = mix(pigment, baseSample.rgb, inkMask) * uTint;

          // Subtle woodblock pigment vibrance & ink crispness so faint scans stay vivid
          float baseLum = dot(col, vec3(0.299, 0.587, 0.114));
          col = mix(vec3(baseLum), col, 1.18);
          col = clamp((col - 0.5) * 1.08 + 0.5, 0.0, 1.0);

          col = mix(col, vec3(0.99, 0.92, 0.74), uHighlight * 0.24);

          float grain = doPaperFiber(screenPos) * 0.045;
          col += vec3(grain * 0.95, grain * 0.9, grain * 0.76);

          vec3 N = gl_FrontFacing ? normalize(vWorldNormal) : -normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float lum = dot(col, vec3(0.299, 0.587, 0.114));
          col += diepShellShimmer(screenPos, N, V, lum) * 0.45;
        }

        col = applyPaperFog(col, vFogDepth, uFogColor, uFogDensity * 0.62);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side:
      opts.side !== undefined
        ? opts.side
        : opts.doubleSided === false
          ? THREE.FrontSide
          : THREE.DoubleSide,
  });
}

/**
 * Woodblock-hatched contact shadow material that dissolves cleanly into Do paper fog.
 */
export function createWoodblockShadowMaterial(
  shared: SharedWoodblockUniforms,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uInkColor: shared.uInkColor,
      uFogColor: shared.uFogColor,
      uFogDensity: shared.uFogDensity,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vFogDepth;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vFogDepth = -mvPos.z;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uInkColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying float vFogDepth;

      ${DONG_HO_COMMON_GLSL}

      void main() {
        float dist = length(vUv - vec2(0.5)) * 2.0;
        if (dist > 1.0) discard;
        float fogFade = exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
        float alpha = (1.0 - smoothstep(0.18, 1.0, dist)) * 0.30 * fogFade;
        gl_FragColor = vec4(uInkColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Woodblock-outlined paper-cutout petal / bamboo leaf / Diep shell glint shader
 * so even floating atmospheric particles obey strict Dong Ho woodblock aesthetics.
 */
export function createWoodblockPetalMaterial(
  shared: SharedWoodblockUniforms,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uFogColor: shared.uFogColor,
      uFogDensity: shared.uFogDensity,
      uInkColor: shared.uInkColor,
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      varying vec3 vColor;
      varying float vFogDepth;
      varying float vAngle;
      uniform float uTime;

      void main() {
        vColor = color;
        vAngle = aSeed * 6.2831 + uTime * (1.2 + fract(aSeed * 7.13));
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vFogDepth = -mvPos.z;
        float sizeScale = 140.0 / max(10.0, -mvPos.z);
        gl_PointSize = clamp(sizeScale * (0.7 + fract(aSeed * 3.7) * 0.65), 3.0, 14.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uInkColor;
      varying vec3 vColor;
      varying float vFogDepth;
      varying float vAngle;

      ${DONG_HO_COMMON_GLSL}

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float c = cos(vAngle);
        float s = sin(vAngle);
        vec2 p = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y);

        // Pointed lotus petal / bamboo leaf diamond silhouette
        float shape = abs(p.x) * 1.9 + abs(p.y) * 1.05;
        if (shape > 0.48) discard;

        // Crisp charcoal ink woodblock rim around each paper petal
        float inkRim = smoothstep(0.32, 0.45, shape);
        vec3 col = mix(vColor, uInkColor, inkRim);
        col = applyPaperFog(col, vFogDepth, uFogColor, uFogDensity);
        gl_FragColor = vec4(col, 0.92);
      }
    `,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Woodblock carved ink sound-wave ripple ring for Bo To Nu & musical motifs.
 */
export function createWoodblockRingMaterial(
  shared: SharedWoodblockUniforms,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uInkColor: shared.uInkColor,
      uFogColor: shared.uFogColor,
      uFogDensity: shared.uFogDensity,
      uOpacity: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying float vFogDepth;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vFogDepth = -mvPos.z;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uInkColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uOpacity;
      varying float vFogDepth;

      ${DONG_HO_COMMON_GLSL}

      void main() {
        float fogFade = exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
        float dash = step(0.15, sin(gl_FragCoord.x * 0.25 + gl_FragCoord.y * 0.25) * 0.5 + 0.5);
        gl_FragColor = vec4(uInkColor, uOpacity * fogFade * mix(0.65, 1.0, dash));
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

/**
 * Custom Woodblock Lotus Lake Water ShaderMaterial.
 */
export function createWoodblockWaterMaterial(
  shared: SharedWoodblockUniforms,
  moonCenterWorld: THREE.Vector2,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uFogColor: shared.uFogColor,
      uFogDensity: shared.uFogDensity,
      uInkColor: shared.uInkColor,
      uPaperColor: shared.uPaperColor,
      uMoonCenter: { value: moonCenterWorld.clone() },
      uWaterDeep: { value: new THREE.Color(DONG_HO_PALETTE.indigoBlue) },
      uWaterMid: { value: new THREE.Color(DONG_HO_PALETTE.indigoGreen) },
      uMoonGold: { value: new THREE.Color(DONG_HO_PALETTE.marigold) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vFogDepth;

      void main() {
        vec3 pos = position;
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        worldPos.y += sin(worldPos.x * 0.35 + uTime * 1.4) * 0.04 + cos(worldPos.z * 0.32 - uTime * 1.1) * 0.04;
        vWorldPos = worldPos.xyz;
        vec4 mvPos = viewMatrix * worldPos;
        vFogDepth = -mvPos.z;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uInkColor;
      uniform vec3 uPaperColor;
      uniform vec2 uMoonCenter;
      uniform vec3 uWaterDeep;
      uniform vec3 uWaterMid;
      uniform vec3 uMoonGold;

      varying vec3 vWorldPos;
      varying float vFogDepth;

      ${DONG_HO_COMMON_GLSL}

      void main() {
        vec2 p = vWorldPos.xz;
        vec2 screenPos = gl_FragCoord.xy;

        float distMoon = length(p - uMoonCenter);

        float ringWave = sin(distMoon * 2.15 - uTime * 1.65);
        float ringLine = smoothstep(0.84, 0.94, ringWave);

        vec2 tile = fract(p * 0.18 + vec2(uTime * 0.015, 0.0)) - 0.5;
        float arc = abs(length(tile) - 0.38);
        float woodWave = 1.0 - smoothstep(0.025, 0.055, arc);

        float depthBand = step(0.42, dhNoise(p * 0.08 + uTime * 0.02));
        vec3 col = mix(uWaterDeep, uWaterMid, depthBand * 0.65);

        col = mix(col, uInkColor, woodWave * 0.28);
        col = mix(col, uPaperColor, ringLine * 0.36 * (1.0 - smoothstep(2.0, 26.0, distMoon)));

        float moonRipple = sin(p.y * 2.8 + uTime * 2.4) * 0.32;
        float moonRadius = 3.8 + moonRipple;
        float moonDisk = 1.0 - smoothstep(moonRadius - 0.18, moonRadius + 0.12, distMoon);
        float moonRim = smoothstep(moonRadius - 0.55, moonRadius - 0.15, distMoon) * moonDisk;
        float moonHalo = (1.0 - smoothstep(moonRadius, moonRadius + 2.4, distMoon)) * 0.25;

        col = mix(col, uMoonGold, moonHalo);
        col = mix(col, mix(uMoonGold, uPaperColor, 0.25), moonDisk);
        col = mix(col, uInkColor, moonRim * 0.55);

        float grain = doPaperFiber(screenPos) * 0.045;
        col += vec3(grain * 0.9, grain * 0.88, grain * 0.78);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float shimmerFade = 1.0 - smoothstep(14.0, 62.0, vFogDepth);
        col += diepShellShimmer(screenPos, vec3(0.0, 1.0, 0.0), V, 0.62) * 0.32 * shimmerFade;

        col = applyPaperFog(col, vFogDepth, uFogColor, uFogDensity);
        gl_FragColor = vec4(col, 0.96);
      }
    `,
    transparent: true,
    depthWrite: true,
  });
}

/**
 * Luminous Vietnamese Spring-Dawn Golden-Apricot & Pastel Rose-Lavender Sky Dome:
 * Transitions from warm golden-apricot sunrise mist through dusty rose-peach into
 * pastel lavender-blue zenith, with painterly golden-lit cumulus clouds, soft
 * layered lavender-rose distant mountain silhouettes, and a radiant cream-gold sun.
 */
export function createPaperSkyMaterial(
  shared: SharedWoodblockUniforms,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uPaperHorizon: { value: new THREE.Color('#E0D2BA') },
      uSkyMid: { value: new THREE.Color('#8E98BC') },
      uPaperZenith: { value: new THREE.Color('#385A9C') },
      uSunColor: { value: new THREE.Color('#FFFCE8') },
      uSunGold: { value: new THREE.Color('#FFD266') },
      uCloudLight: { value: new THREE.Color('#F5EFE4') },
      uCloudShadow: { value: new THREE.Color('#5A749A') },
      uMtnNear: { value: new THREE.Color('#2B495C') },
      uMtnFar: { value: new THREE.Color('#4E6C84') },
      uInkColor: shared.uInkColor,
      uSunPos: { value: new THREE.Vector3(0.28, 0.21, -0.94).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uPaperHorizon;
      uniform vec3 uSkyMid;
      uniform vec3 uPaperZenith;
      uniform vec3 uSunColor;
      uniform vec3 uSunGold;
      uniform vec3 uCloudLight;
      uniform vec3 uCloudShadow;
      uniform vec3 uMtnNear;
      uniform vec3 uMtnFar;
      uniform vec3 uInkColor;
      uniform vec3 uSunPos;

      varying vec3 vDir;

      ${DONG_HO_COMMON_GLSL}

      void main() {
        vec3 d = normalize(vDir);
        vec2 screenPos = gl_FragCoord.xy;
        vec3 sunDir = normalize(uSunPos);

        float h = clamp(d.y * 1.18, 0.0, 1.0);
        // Luminous Spring-Dawn gradient: golden-apricot horizon -> peach-rose mid -> pastel lavender zenith
        vec3 col = mix(uPaperHorizon, uSkyMid, smoothstep(0.03, 0.36, h));
        col = mix(col, uPaperZenith, smoothstep(0.28, 0.88, h));

        // Broad warm golden-peach sunrise glow radiating across the lower sky
        float sunDot = dot(d, sunDir);
        float sunGlowWide = pow(clamp(sunDot * 0.5 + 0.5, 0.0, 1.0), 3.2) * (1.0 - smoothstep(0.18, 0.78, h));
        float sunHalo = pow(clamp(sunDot, 0.0, 1.0), 14.0);
        col = mix(col, uSunGold, sunGlowWide * 0.56);
        col += uSunColor * sunHalo * 0.34;

        // Soft painterly golden sunrise rays
        float ang = atan(d.y - sunDir.y, d.x - sunDir.x);
        float rays = pow(sin(ang * 10.0 + uTime * 0.05) * 0.5 + 0.5, 3.0);
        float rayFade = smoothstep(0.72, 0.99, sunDot) * smoothstep(0.0, 0.16, d.y);
        col += uSunGold * rays * rayFade * 0.16;

        // Seamless 360-degree painterly cumulus clouds (warm cream-gold lit edges + rose-lavender shadows)
        float driftAng = uTime * 0.0055;
        float dc = cos(driftAng);
        float ds = sin(driftAng);
        vec2 rotXZ = vec2(d.x * dc - d.z * ds, d.x * ds + d.z * dc);
        vec2 skyPlane = rotXZ / (max(d.y, 0.055) + 0.36);
        float c1 = dhNoise(skyPlane * 1.25 + vec2(uTime * 0.005, 0.0));
        float c2 = dhNoise(skyPlane * 2.65 + vec2(-uTime * 0.003 + 4.1, 1.7));
        float c3 = dhNoise(skyPlane * 5.4 + vec2(2.3, -3.1));
        float cloudField = c1 * 0.54 + c2 * 0.31 + c3 * 0.15;
        float cloudBand = smoothstep(0.06, 0.24, h) * (1.0 - smoothstep(0.56, 0.90, h));
        float cloudMask = smoothstep(0.49, 0.68, cloudField) * cloudBand;
        float cloudLitEdge = smoothstep(0.48, 0.60, cloudField) * (1.0 - smoothstep(0.62, 0.74, cloudField)) * cloudBand;
        vec3 cloudBase = mix(uCloudShadow, uCloudLight, 0.42 + sunGlowWide * 0.52);
        vec3 cloudHighlight = mix(uCloudLight, uSunColor, 0.38 + sunHalo * 0.45);
        col = mix(col, cloudBase, cloudMask * 0.72);
        col = mix(col, cloudHighlight, cloudLitEdge * 0.42);

        // Soft sunrise corona glow without a hard disk (the woodblock sun cutout is the sole sun)
        float sunCorona = smoothstep(0.955, 0.996, sunDot);
        col = mix(col, uSunGold, sunCorona * 0.34);

        // Layered cool slate-teal distant mountain silhouettes veiled in valley mist
        float az = atan(d.z, d.x);
        float farRidge = 0.065 + 0.036 * sin(az * 3.0 + 0.7) + 0.022 * sin(az * 7.0 - 1.2) + 0.012 * cos(az * 13.0 + 0.4);
        float nearRidge = 0.042 + 0.028 * sin(az * 4.0 - 0.9) + 0.018 * cos(az * 9.0 + 1.8) + 0.008 * sin(az * 17.0);
        // Carve a gentle valley pass right under the sunrise glow
        float sunPass = pow(clamp(dot(normalize(vec2(d.x, d.z)), normalize(vec2(sunDir.x, sunDir.z))), 0.0, 1.0), 6.0);
        farRidge *= (1.0 - sunPass * 0.48);
        nearRidge *= (1.0 - sunPass * 0.55);

        float farMask = (1.0 - smoothstep(farRidge - 0.006, farRidge + 0.008, d.y)) * step(-0.02, d.y);
        float nearMask = (1.0 - smoothstep(nearRidge - 0.005, nearRidge + 0.006, d.y)) * step(-0.02, d.y);
        float valleyMistFar = 1.0 - smoothstep(0.0, max(0.001, farRidge), d.y);
        float valleyMistNear = 1.0 - smoothstep(0.0, max(0.001, nearRidge), d.y);
        vec3 farMtnCol = mix(uMtnFar, uPaperHorizon, 0.36 + valleyMistFar * 0.48 + sunGlowWide * 0.22);
        vec3 nearMtnCol = mix(uMtnNear, uPaperHorizon, 0.22 + valleyMistNear * 0.56 + sunGlowWide * 0.18);
        col = mix(col, farMtnCol, farMask * 0.82);
        col = mix(col, nearMtnCol, nearMask * 0.90);

        // Soft celadon-paper horizon haze blending smoothly into scene fog
        float horizonMist = 1.0 - smoothstep(-0.02, 0.10, d.y);
        col = mix(col, uPaperHorizon, horizonMist * 0.62);

        // Subtle Do-paper fiber texture & warm Diep sheen
        float grain = doPaperFiber(screenPos) * 0.038;
        col += vec3(grain * 0.95, grain * 0.9, grain * 0.82);
        col += diepShellShimmer(screenPos, -d, d, 0.85) * 0.30;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

/**
 * Texture-Wrapped 3D Woodblock ShaderMaterial:
 * Wraps authentic gilded lacquer, silk brocade, or woodblock artwork imagery seamlessly
 * onto curved 3D volumetric columns, lanterns, drums, and pagodas with 3-tone woodcut
 * lighting, unified Do-paper fiber grain, and warm horizon fog.
 */
export function createWoodblockWrappedMaterial(
  shared: SharedWoodblockUniforms,
  texture: THREE.Texture,
  opts: {
    tint?: string | number;
    emissiveBoost?: number;
    repeatX?: number;
    repeatY?: number;
    side?: THREE.Side;
  } = {},
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uSunDir: shared.uSunDir,
      uFogColor: shared.uFogColor,
      uFogDensity: shared.uFogDensity,
      uInkColor: shared.uInkColor,
      uTint: { value: new THREE.Color(opts.tint ?? '#FFFFFF') },
      uEmissiveBoost: { value: opts.emissiveBoost ?? 0.14 },
      uRepeat: { value: new THREE.Vector2(opts.repeatX ?? 1, opts.repeatY ?? 1) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying float vFogDepth;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 mvPos = viewMatrix * worldPos;
        vFogDepth = -mvPos.z;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uInkColor;
      uniform vec3 uTint;
      uniform float uEmissiveBoost;
      uniform vec2 uRepeat;

      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying float vFogDepth;

      ${DONG_HO_COMMON_GLSL}

      void main() {
        vec2 tiledUv = fract(vUv * uRepeat);
        vec3 texCol = texture2D(uMap, tiledUv).rgb * uTint;
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = dot(N, normalize(uSunDir));
        float lit = mix(0.72, 1.12, smoothstep(-0.15, 0.65, ndl));
        vec3 col = texCol * lit + texCol * uEmissiveBoost;

        float rim = pow(1.0 - max(0.0, dot(N, V)), 2.6);
        col += vec3(1.0, 0.86, 0.48) * rim * 0.22;

        float grain = doPaperFiber(gl_FragCoord.xy) * 0.045;
        col += vec3(grain);
        col = applyPaperFog(col, vFogDepth, uFogColor, uFogDensity);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: opts.side ?? THREE.FrontSide,
  });
}

