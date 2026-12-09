import * as THREE from 'three';
import type { InkWashTextureBundle } from './textures';

export interface InkWashSharedUniforms {
  uTime: { value: number };
  uCameraPos: { value: THREE.Vector3 };
  uRevealRadius: { value: number };
  uRevealEnabled: { value: number };
  uPaperColor: { value: THREE.Color };
  uPaperWarmColor: { value: THREE.Color };
  uInkDeep: { value: THREE.Color };
  uInkDark: { value: THREE.Color };
  uInkMid: { value: THREE.Color };
  uInkMist: { value: THREE.Color };
  uVermilion: { value: THREE.Color };
  uJadeGreen: { value: THREE.Color };
  uOchreGold: { value: THREE.Color };
  uSunDir: { value: THREE.Vector3 };
  uMistDensity: { value: number };
  uWindStrength: { value: number };
  uPaperMap: { value: THREE.Texture };
  uStrokeMap: { value: THREE.Texture };
  uKoiPositions: { value: THREE.Vector4[] };
}

export function createInkWashSharedUniforms(textures: InkWashTextureBundle): InkWashSharedUniforms {
  const koiPositions: THREE.Vector4[] = [];
  for (let i = 0; i < 8; i++) {
    koiPositions.push(new THREE.Vector4(0, 0, 0, i * 0.85));
  }

  return {
    uTime: { value: 0 },
    uCameraPos: { value: new THREE.Vector3(28, 4.5, 88) },
    uRevealRadius: { value: 135.0 },
    uRevealEnabled: { value: 1.0 },
    // Traditional Xuan Paper & Thủy Mặc Đạm Thái Mineral Palette
    uPaperColor: { value: new THREE.Color('#f4efe6') },
    uPaperWarmColor: { value: new THREE.Color('#eae3d2') },
    uInkDeep: { value: new THREE.Color('#111111') }, // Tiêu mặc
    uInkDark: { value: new THREE.Color('#3a3a3a') }, // Nồng mặc
    uInkMid: { value: new THREE.Color('#6f7276') }, // Đạm mặc
    uInkMist: { value: new THREE.Color('#9e9e9e') }, // Thanh mặc
    uVermilion: { value: new THREE.Color('#c83e2b') }, // Đỏ chu sa / Đỏ son
    uJadeGreen: { value: new THREE.Color('#2e6b62') }, // Xanh ngọc bích / Thạch thanh
    uOchreGold: { value: new THREE.Color('#c99a45') }, // Vàng đất / Vàng thư
    uSunDir: { value: new THREE.Vector3(0.08, 0.36, -0.92).normalize() },
    uMistDensity: { value: 1.0 },
    uWindStrength: { value: 1.0 },
    uPaperMap: { value: textures.paperGrain },
    uStrokeMap: { value: textures.inkStrokes },
    uKoiPositions: { value: koiPositions },
  };
}

/**
 * Shared GLSL noise, 4-tone sumi ink quantization & organic ink-bleed reveal utilities.
 * STRICT METAL / GLSL ES RULE: Every smoothstep(low, high, x) strictly enforces low < high!
 */
const INK_COMMON_GLSL = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float valueNoise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm2D(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    value += amp * valueNoise2D(p);
    p = rot * p * 2.03 + vec2(17.1, 31.7);
    amp *= 0.5;
  }
  return value;
}

// Soft 4-tone cel-shaded ink wash ramp (tieu - nong - dam - thanh)
float inkToneSteps(float v) {
  float s1 = smoothstep(0.18, 0.28, v) * 0.33;
  float s2 = smoothstep(0.46, 0.58, v) * 0.33;
  float s3 = smoothstep(0.74, 0.86, v) * 0.34;
  return mix(v, s1 + s2 + s3, 0.52);
}

vec2 computeInkReveal(vec3 worldPos, vec3 camPos, float revealRadius, float revealEnabled, float time) {
  if (revealEnabled < 0.5) {
    return vec2(1.0, 0.0);
  }
  float dist = length(worldPos.xz - camPos.xz);
  float organicNoise = fbm2D(worldPos.xz * 0.028 + vec2(time * 0.018, -time * 0.014));
  float perturbedDist = dist + (organicNoise - 0.5) * 26.0;
  float innerEdge = max(8.0, revealRadius - 22.0);
  float outerEdge = max(innerEdge + 12.0, revealRadius + 18.0);
  float reveal = 1.0 - smoothstep(innerEdge, outerEdge, perturbedDist);

  float rimRise = smoothstep(0.12, 0.48, reveal);
  float rimFall = 1.0 - smoothstep(0.52, 0.90, reveal);
  float wetRim = rimRise * rimFall;
  return vec2(reveal, wetRim);
}
`;

export function createInkWashTerrainMaterial(uniforms: InkWashSharedUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: uniforms.uTime,
      uCameraPos: uniforms.uCameraPos,
      uRevealRadius: uniforms.uRevealRadius,
      uRevealEnabled: uniforms.uRevealEnabled,
      uPaperColor: uniforms.uPaperColor,
      uPaperWarmColor: uniforms.uPaperWarmColor,
      uInkDeep: uniforms.uInkDeep,
      uInkDark: uniforms.uInkDark,
      uInkMid: uniforms.uInkMid,
      uInkMist: uniforms.uInkMist,
      uJadeGreen: uniforms.uJadeGreen,
      uOchreGold: uniforms.uOchreGold,
      uSunDir: uniforms.uSunDir,
      uMistDensity: uniforms.uMistDensity,
      uPaperMap: uniforms.uPaperMap,
      uStrokeMap: uniforms.uStrokeMap,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vElevation;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vElevation = worldPos.y;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCameraPos;
      uniform float uRevealRadius;
      uniform float uRevealEnabled;
      uniform vec3 uPaperColor;
      uniform vec3 uPaperWarmColor;
      uniform vec3 uInkDeep;
      uniform vec3 uInkDark;
      uniform vec3 uInkMid;
      uniform vec3 uInkMist;
      uniform vec3 uJadeGreen;
      uniform vec3 uOchreGold;
      uniform vec3 uSunDir;
      uniform float uMistDensity;
      uniform sampler2D uPaperMap;
      uniform sampler2D uStrokeMap;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vElevation;

      ${INK_COMMON_GLSL}

      void main() {
        vec3 N = normalize(vWorldNormal + vec3(0.0, 0.00001, 0.0));
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(0.0, 0.00001, 0.0));
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float slope = 1.0 - clamp(N.y, 0.0, 1.0);

        vec3 paperSample = texture2D(uPaperMap, vWorldPos.xz * 0.042).rgb;
        vec2 cliffUv = vec2((vWorldPos.x + vWorldPos.z) * 0.025, vWorldPos.y * 0.042);
        float cunfa = texture2D(uStrokeMap, cliffUv).r;
        float broadWash = fbm2D(vWorldPos.xz * 0.014);
        float detailWash = fbm2D(vWorldPos.xz * 0.052 + vec2(vElevation * 0.04));
        float dryBrushTex = texture2D(uStrokeMap, vWorldPos.xz * 0.018).r;

        float lightTerm = clamp(dot(N, normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0);
        float steppedLight = inkToneSteps(lightTerm);

        // Rich Thanh Luc Son Thuy (Mineral Jade + Warm Ochre + Sumi Wash) painted directly onto the valley floor
        vec3 basePaper = mix(uPaperColor, uPaperWarmColor, 0.32 + 0.48 * broadWash);
        float jadeField = broadWash * 0.68 + detailWash * 0.36;
        float jadePatch = smoothstep(0.34, 0.68, jadeField);
        // Watercolor backrun pigment pooling rim where mineral jade wash meets bare Xuan paper
        float jadeBackrun = smoothstep(0.30, 0.44, jadeField) * (1.0 - smoothstep(0.46, 0.64, jadeField));
        float hillMask = smoothstep(1.8, 9.2, vElevation);
        vec3 jadeWashTint = mix(basePaper, uJadeGreen, 0.16 + jadePatch * 0.26 + hillMask * 0.24);
        jadeWashTint = mix(jadeWashTint, mix(uInkDark, uJadeGreen, 0.45), jadeBackrun * 0.24);

        // Warm Ochre-Gold earth & autumn meadow washes (Vang thu #C99A45)
        float ochreField = fbm2D(vWorldPos.xz * 0.019 + vec2(9.2, -4.7));
        float ochrePatch = smoothstep(0.54, 0.80, ochreField);
        vec3 valleyColor = mix(jadeWashTint, mix(basePaper, uOchreGold, 0.38), ochrePatch * 0.40);

        // Calligraphic hand-inked contour strokes & dry-brush hemp-fiber (Phi Ma Thon) ground shading
        float contourPhase = fract(vElevation * 0.24 + detailWash * 0.42);
        float contourLine = 1.0 - smoothstep(0.018, 0.085, abs(contourPhase - 0.5));
        float dryStrokeBreak = smoothstep(0.24, 0.76, dryBrushTex * 0.65 + detailWash * 0.45);
        float contourInk = contourLine * smoothstep(1.4, 4.2, vElevation) * (0.45 + 0.55 * dryStrokeBreak);
        valleyColor = mix(valleyColor, uInkDark, contourInk * 0.44 + (1.0 - dryBrushTex) * 0.18);

        // Steep cliff & karst mountain ink shading (Phu Phach Thon axe-cut strokes + Thanh Luc mineral ridge)
        float rockMask = smoothstep(0.09, 0.40, slope + smoothstep(4.5, 16.5, vElevation) * 0.36);
        float peakInk = smoothstep(7.5, 58.0, vElevation);
        float hempFibers = texture2D(uStrokeMap, vec2(vWorldPos.x * 0.022 - vWorldPos.z * 0.018, vWorldPos.y * 0.068)).r;
        float cunfaCombined = mix(cunfa, hempFibers, 0.38);
        float rawWash = clamp(
          (1.0 - cunfaCombined) * 0.68 + (1.0 - steppedLight) * 0.52 + peakInk * 0.30,
          0.0,
          1.0
        );
        float inkWashAmount = inkToneSteps(rawWash);
        vec3 cliffColor = mix(mix(uInkMist, uJadeGreen, 0.36), uInkMid, smoothstep(0.14, 0.44, inkWashAmount));
        cliffColor = mix(cliffColor, uInkDark, smoothstep(0.40, 0.72, inkWashAmount));
        cliffColor = mix(cliffColor, uInkDeep, smoothstep(0.70, 0.92, inkWashAmount));

        // Calligraphic ridge-crest ink stroke accentuating mountain shoulders & stepped karsts
        float ridgeBand = smoothstep(0.16, 0.32, slope) * (1.0 - smoothstep(0.36, 0.62, slope));
        float ridgeBrush = ridgeBand * (1.0 - smoothstep(0.22, 0.68, cunfaCombined)) * smoothstep(5.0, 14.0, vElevation);
        cliffColor = mix(cliffColor, uInkDeep, ridgeBrush * 0.62);

        // Subtle jade-green mineral patina on mid-elevations of karst peaks (Thien Ly Giang Son style)
        float mineralRidge = smoothstep(5.5, 22.0, vElevation) * (1.0 - smoothstep(26.0, 56.0, vElevation));
        cliffColor = mix(cliffColor, uJadeGreen * 0.80, mineralRidge * 0.34 * steppedLight);

        // Iconic Shan Shui Dian-tai (Ink Moss Dots) dabbed along rocky ridges & foothill crests
        vec2 dotGrid = vWorldPos.xz * 0.22;
        vec2 dotCell = floor(dotGrid);
        vec2 dotLocal = fract(dotGrid) - 0.5;
        vec2 dotJitter = vec2(hash21(dotCell) - 0.5, hash21(dotCell + vec2(13.7, 29.3)) - 0.5) * 0.46;
        vec2 dotDelta = (dotLocal - dotJitter) * vec2(1.0, 1.55);
        float dotShape = 1.0 - smoothstep(0.10, 0.24, length(dotDelta));
        float dotSelect = step(0.68, hash21(dotCell + vec2(41.2, 7.9)));
        float dotZone = smoothstep(4.0, 11.0, vElevation) * smoothstep(0.10, 0.30, slope) * (1.0 - smoothstep(0.55, 0.80, slope));
        float dianTai = dotShape * dotSelect * dotZone;

        vec3 fullInkColor = mix(valleyColor, cliffColor, rockMask);
        fullInkColor = mix(fullInkColor, mix(uInkDeep, uJadeGreen, 0.22), dianTai * 0.72);

        // Calligraphic dark wet-ink + mossy jade shoreline edge along all rivers & lotus lakes
        float shoreBand = (1.0 - smoothstep(0.0, 2.2, abs(vElevation - 0.20))) * (1.0 - rockMask * 0.25);
        float shoreInkLine = (1.0 - smoothstep(0.0, 0.55, abs(vElevation - 0.14))) * (0.55 + 0.45 * dryStrokeBreak);
        fullInkColor = mix(fullInkColor, mix(uInkDark, uJadeGreen, 0.38), shoreBand * 0.56);
        fullInkColor = mix(fullInkColor, uInkDeep, shoreInkLine * 0.65);

        // Noise-modulated dry-brush Fresnel silhouette edge (lech but / phi bach)
        float fresnel = pow(max(1.0 - ndotv, 0.0001), 2.15);
        float dryBreak = smoothstep(0.22, 0.74, detailWash * 0.58 + (1.0 - cunfaCombined) * 0.58);
        float brushEdge = smoothstep(0.28, 0.76, fresnel + (1.0 - cunfaCombined) * 0.20) * (0.28 + 0.72 * rockMask) * dryBreak;
        fullInkColor = mix(fullInkColor, uInkDeep, brushEdge * 0.86);

        // Height & Distance Atmospheric Mist (Luu bach) dissolving mountain bases cleanly into Xuan paper
        float distFromCenter = length(vWorldPos.xz);
        float outerWaistMist = smoothstep(175.0, 340.0, distFromCenter) * (1.0 - smoothstep(4.0, 38.0, vElevation));
        float valleyFloorDrift = smoothstep(260.0, 540.0, distFromCenter) * 0.62;
        float mistFactor = clamp((outerWaistMist * 0.74 + valleyFloorDrift) * uMistDensity, 0.0, 0.88);

        // Absorb into Xuan paper fibers
        fullInkColor *= mix(vec3(1.0), paperSample * 1.05, 0.48);

        vec2 revealData = computeInkReveal(vWorldPos, uCameraPos, uRevealRadius, uRevealEnabled, uTime);
        float reveal = revealData.x;
        float wetRim = revealData.y;

        float sketchLine = smoothstep(0.32, 0.74, fresnel + (1.0 - cunfa) * 0.26 * rockMask + contourInk * 0.5);
        vec3 sketchColor = mix(
          paperSample * uPaperColor * 1.01,
          mix(uInkMist, uInkMid, peakInk * 0.6 + jadePatch * 0.25),
          sketchLine * 0.62 + rockMask * 0.22
        );

        vec3 finalColor = mix(sketchColor, fullInkColor, reveal);
        finalColor = mix(finalColor, uInkDark, wetRim * 0.24 * (0.35 + 0.65 * rockMask));

        // 3-tier Atmospheric Perspective fading distant ranges into paper white
        vec3 mistColor = mix(uPaperColor, uPaperWarmColor, 0.25);
        float camDist = length(vWorldPos - cameraPosition);
        float farFade = smoothstep(280.0, 700.0, camDist) * 0.86 * uMistDensity;
        finalColor = mix(finalColor, mistColor, clamp(max(mistFactor, farFade), 0.0, 0.92));

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
  });
}

export interface InkObjectMaterialOptions {
  baseColor?: string;
  accentColor?: string;
  accentMix?: number;
  outlineStrength?: number;
  emissiveColor?: string;
  emissiveStrength?: number;
  useWoodMap?: boolean;
  customMap?: THREE.Texture;
  mapWeight?: number;
  doubleSide?: boolean;
  transparent?: boolean;
  opacity?: number;
  edgeBleed?: number;
  uvRepeat?: [number, number];
  hatchStrength?: number;
}

export function createInkWashObjectMaterial(
  uniforms: InkWashSharedUniforms,
  options: InkObjectMaterialOptions = {},
): THREE.ShaderMaterial {
  const hasMap = Boolean(options.customMap || options.useWoodMap);
  const mapTex = options.customMap ?? uniforms.uStrokeMap.value;
  const uvRep = options.uvRepeat ?? [1, 1];

  return new THREE.ShaderMaterial({
    transparent: options.transparent ?? false,
    side: options.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: {
      uTime: uniforms.uTime,
      uCameraPos: uniforms.uCameraPos,
      uRevealRadius: uniforms.uRevealRadius,
      uRevealEnabled: uniforms.uRevealEnabled,
      uPaperColor: uniforms.uPaperColor,
      uPaperWarmColor: uniforms.uPaperWarmColor,
      uInkDeep: uniforms.uInkDeep,
      uInkDark: uniforms.uInkDark,
      uInkMid: uniforms.uInkMid,
      uInkMist: uniforms.uInkMist,
      uSunDir: uniforms.uSunDir,
      uMistDensity: uniforms.uMistDensity,
      uPaperMap: uniforms.uPaperMap,
      uStrokeMap: uniforms.uStrokeMap,
      uMap: { value: mapTex },
      uUseMap: { value: hasMap ? 1.0 : 0.0 },
      uMapWeight: { value: options.mapWeight ?? 0.68 },
      uUvRepeat: { value: new THREE.Vector2(uvRep[0], uvRep[1]) },
      uHatchStrength: { value: options.hatchStrength ?? 0.34 },
      uBaseColor: { value: new THREE.Color(options.baseColor ?? '#3a3a3a') },
      uAccentColor: { value: new THREE.Color(options.accentColor ?? '#c83e2b') },
      uAccentMix: { value: options.accentMix ?? 0.0 },
      uOutlineStrength: { value: options.outlineStrength ?? 0.74 },
      uEmissiveColor: { value: new THREE.Color(options.emissiveColor ?? '#000000') },
      uEmissiveStrength: { value: options.emissiveStrength ?? 0.0 },
      uOpacity: { value: options.opacity ?? 1.0 },
      uEdgeBleed: { value: options.edgeBleed ?? 0.24 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      varying vec3 vInstanceTint;

      void main() {
        vUv = uv;
        vInstanceTint = vec3(1.0);
        vec4 localPos = vec4(position, 1.0);
        vec3 localNormal = normal;

        #ifdef USE_INSTANCING
          localPos = instanceMatrix * localPos;
          localNormal = mat3(instanceMatrix) * localNormal;
          #ifdef USE_INSTANCING_COLOR
            vInstanceTint = instanceColor;
          #endif
        #endif

        vec4 worldPos = modelMatrix * localPos;
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * localNormal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCameraPos;
      uniform float uRevealRadius;
      uniform float uRevealEnabled;
      uniform vec3 uPaperColor;
      uniform vec3 uPaperWarmColor;
      uniform vec3 uInkDeep;
      uniform vec3 uInkDark;
      uniform vec3 uInkMid;
      uniform vec3 uInkMist;
      uniform vec3 uSunDir;
      uniform float uMistDensity;
      uniform sampler2D uPaperMap;
      uniform sampler2D uStrokeMap;
      uniform sampler2D uMap;
      uniform float uUseMap;
      uniform float uMapWeight;
      uniform vec2 uUvRepeat;
      uniform float uHatchStrength;
      uniform vec3 uBaseColor;
      uniform vec3 uAccentColor;
      uniform float uAccentMix;
      uniform float uOutlineStrength;
      uniform vec3 uEmissiveColor;
      uniform float uEmissiveStrength;
      uniform float uOpacity;
      uniform float uEdgeBleed;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      varying vec3 vInstanceTint;

      ${INK_COMMON_GLSL}

      void main() {
        vec3 N = normalize(vWorldNormal + vec3(0.0, 0.00001, 0.0));
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(0.0, 0.00001, 0.0));
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);

        // Matte Toon/Ink shading (ZERO metallic, ZERO specular reflection)
        float ndotl = dot(N, normalize(uSunDir)) * 0.5 + 0.5;
        float celLit = inkToneSteps(ndotl);

        vec3 base = mix(uBaseColor, uAccentColor, uAccentMix) * vInstanceTint;
        if (uUseMap > 0.5) {
          vec4 tex = texture2D(uMap, vUv * uUvRepeat);
          base *= mix(vec3(1.0), tex.rgb * 1.08, uMapWeight);
        }

        // Paper grain absorption + triplanar-like world-space dry-brush hatching (net gach bong)
        vec3 paper = texture2D(uPaperMap, vWorldPos.xz * 0.08 + vec2(vWorldPos.y * 0.05)).rgb;
        float brushXZ = texture2D(uStrokeMap, vWorldPos.xz * 0.09).r;
        float brushSide = texture2D(uStrokeMap, vec2((vWorldPos.x + vWorldPos.z) * 0.09, vWorldPos.y * 0.14)).r;
        float brushNoise = mix(brushSide, brushXZ, abs(N.y));

        // 4-tone wash shading with watercolor backrun pigment rim at the mid-tone boundary
        vec3 shaded = mix(base * 0.62, base * 1.14, celLit);
        float washRim = smoothstep(0.36, 0.48, ndotl) * (1.0 - smoothstep(0.50, 0.62, ndotl));
        shaded = mix(shaded, shaded * 0.78, washRim * 0.36 * (1.0 - uEmissiveStrength));

        // Hand-inked brush hatching strokes concentrated on shaded faces
        float shadowFactor = clamp(1.0 - celLit, 0.0, 1.0);
        float hatchInk = (1.0 - smoothstep(0.24, 0.76, brushNoise)) * shadowFactor * uHatchStrength * (1.0 - uEmissiveStrength);
        shaded = mix(shaded, uInkDeep, hatchInk);

        // Subtle grounded ink-pooling darkening near the ground/water plane
        float groundPool = (1.0 - smoothstep(0.0, 1.65, max(vWorldPos.y, 0.0))) * 0.14 * (1.0 - uEmissiveStrength);
        shaded = mix(shaded, uInkDark, groundPool);

        // Absorb into Xuan paper fibers
        shaded *= mix(vec3(1.0), paper * 1.05, 0.38);

        // Dry-brush noise-modulated Fresnel Rim Ink + Soft Watercolor Edge Bleeding
        float fresnel = pow(max(1.0 - ndotv, 0.0001), 2.15);
        float dryBreak = smoothstep(0.16, 0.70, brushNoise * 0.68 + fbm2D(vWorldPos.xz * 0.16) * 0.45);
        float inkEdge = smoothstep(0.26, 0.76, fresnel) * (0.48 + 0.52 * dryBreak);
        shaded = mix(shaded, uInkDeep, inkEdge * uOutlineStrength);

        // Subtle paper-edge bleed halo at grazing angle so borders feel absorbed, not razor-sharp
        float softBleed = smoothstep(0.64, 0.96, fresnel) * uEdgeBleed * (1.0 - uEmissiveStrength);
        shaded = mix(shaded, uPaperColor, softBleed * 0.42);

        shaded += uEmissiveColor * uEmissiveStrength;

        vec2 revealData = computeInkReveal(vWorldPos, uCameraPos, uRevealRadius, uRevealEnabled, uTime);
        float reveal = revealData.x;
        float wetRim = revealData.y;

        vec3 sketchColor = mix(uPaperColor, uInkMid, smoothstep(0.28, 0.76, fresnel) * 0.72 + 0.14);
        sketchColor = mix(sketchColor, shaded, clamp(uAccentMix * 0.72 + uEmissiveStrength * 0.8, 0.0, 0.85));

        vec3 finalColor = mix(sketchColor, shaded, reveal);
        finalColor = mix(finalColor, uInkDark, wetRim * 0.22);

        // 3-tier Atmospheric Perspective (Foreground dark/crisp -> Midground muted -> Background mist)
        float camDist = length(vWorldPos - cameraPosition);
        float midSoften = smoothstep(95.0, 260.0, camDist) * 0.26 * uMistDensity;
        float farMist = smoothstep(230.0, 620.0, camDist) * 0.82 * uMistDensity;
        vec3 mistColor = mix(uPaperColor, uPaperWarmColor, 0.28);
        finalColor = mix(finalColor, mix(uInkMid, mistColor, 0.55), midSoften);
        finalColor = mix(finalColor, mistColor, clamp(farMist, 0.0, 0.88));

        gl_FragColor = vec4(finalColor, uOpacity);
      }
    `,
  });
}

export function createInkFoliageMaterial(
  uniforms: InkWashSharedUniforms,
  atlasTexture: THREE.Texture,
  isMaple: boolean,
  tintHex?: string,
  tintStrength = 0.0,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: uniforms.uTime,
      uCameraPos: uniforms.uCameraPos,
      uRevealRadius: uniforms.uRevealRadius,
      uRevealEnabled: uniforms.uRevealEnabled,
      uPaperColor: uniforms.uPaperColor,
      uPaperWarmColor: uniforms.uPaperWarmColor,
      uInkDeep: uniforms.uInkDeep,
      uInkMist: uniforms.uInkMist,
      uVermilion: uniforms.uVermilion,
      uSunDir: uniforms.uSunDir,
      uMistDensity: uniforms.uMistDensity,
      uWindStrength: uniforms.uWindStrength,
      uPaperMap: uniforms.uPaperMap,
      uAtlas: { value: atlasTexture },
      uIsMaple: { value: isMaple ? 1.0 : 0.0 },
      uCustomTint: { value: new THREE.Color(tintHex ?? '#ffffff') },
      uTintStrength: { value: tintStrength },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWindStrength;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vInstanceTint;

      void main() {
        vUv = uv;
        vInstanceTint = vec3(1.0);
        vec4 localPos = vec4(position, 1.0);

        #ifdef USE_INSTANCING
          vec4 worldOrigin = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float sway = sin(uTime * 1.25 + worldOrigin.x * 0.14 + worldOrigin.z * 0.12) * 0.18 * uWindStrength;
          localPos.x += sway * uv.y;
          localPos.z += cos(uTime * 0.95 + worldOrigin.z * 0.18) * 0.11 * uWindStrength * uv.y;
          localPos = instanceMatrix * localPos;
          #ifdef USE_INSTANCING_COLOR
            vInstanceTint = instanceColor;
          #endif
        #else
          float sway = sin(uTime * 1.3 + position.x) * 0.1 * uWindStrength;
          localPos.x += sway * uv.y;
        #endif

        vec4 worldPos = modelMatrix * localPos;
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCameraPos;
      uniform float uRevealRadius;
      uniform float uRevealEnabled;
      uniform vec3 uPaperColor;
      uniform vec3 uPaperWarmColor;
      uniform vec3 uInkDeep;
      uniform vec3 uInkMist;
      uniform vec3 uVermilion;
      uniform float uMistDensity;
      uniform sampler2D uPaperMap;
      uniform sampler2D uAtlas;
      uniform float uIsMaple;
      uniform vec3 uCustomTint;
      uniform float uTintStrength;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vInstanceTint;

      ${INK_COMMON_GLSL}

      void main() {
        vec4 tex = texture2D(uAtlas, vUv);
        // Organic noise-eroded alpha cutoff (phi bach / watercolor bleed edges!)
        float erosion = (fbm2D(vUv * 12.0 + vWorldPos.xz * 0.12) - 0.5) * 0.22;
        if (tex.a + erosion < 0.30) discard;

        vec3 color = tex.rgb * vInstanceTint;
        if (uIsMaple > 0.5) {
          color = mix(color, uVermilion, 0.28);
        }
        if (uTintStrength > 0.01) {
          color = mix(color, uCustomTint * (0.65 + 0.45 * tex.r), uTintStrength);
        }

        // Paper absorption & subtle edge-bleed brightening on semi-transparent brush rims
        vec3 paper = texture2D(uPaperMap, vWorldPos.xz * 0.07).rgb;
        color *= mix(vec3(1.0), paper * 1.04, 0.25);
        float edgeBleed = 1.0 - smoothstep(0.32, 0.72, tex.a);
        color = mix(color, mix(uPaperColor, color, 0.55), edgeBleed * 0.48);

        vec2 revealData = computeInkReveal(vWorldPos, uCameraPos, uRevealRadius, uRevealEnabled, uTime);
        float reveal = revealData.x;

        vec3 sketchTone = uIsMaple > 0.5
          ? mix(uPaperColor, uVermilion, 0.48)
          : mix(uPaperColor, mix(uInkMist, uCustomTint, uTintStrength * 0.4), 0.62);

        vec3 finalColor = mix(sketchTone, color, reveal);

        float camDist = length(vWorldPos - cameraPosition);
        float farMist = smoothstep(230.0, 620.0, camDist) * 0.80 * uMistDensity;
        vec3 mistColor = mix(uPaperColor, uPaperWarmColor, 0.28);
        finalColor = mix(finalColor, mistColor, clamp(farMist, 0.0, 0.88));

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
  });
}

export function createMirrorInkRiverMaterial(uniforms: InkWashSharedUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: uniforms.uTime,
      uCameraPos: uniforms.uCameraPos,
      uRevealRadius: uniforms.uRevealRadius,
      uRevealEnabled: uniforms.uRevealEnabled,
      uPaperColor: uniforms.uPaperColor,
      uPaperWarmColor: uniforms.uPaperWarmColor,
      uInkDeep: uniforms.uInkDeep,
      uInkDark: uniforms.uInkDark,
      uInkMid: uniforms.uInkMid,
      uInkMist: uniforms.uInkMist,
      uVermilion: uniforms.uVermilion,
      uJadeGreen: uniforms.uJadeGreen,
      uOchreGold: uniforms.uOchreGold,
      uSunDir: uniforms.uSunDir,
      uMistDensity: uniforms.uMistDensity,
      uPaperMap: uniforms.uPaperMap,
      uKoiPositions: uniforms.uKoiPositions,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCameraPos;
      uniform float uRevealRadius;
      uniform float uRevealEnabled;
      uniform vec3 uPaperColor;
      uniform vec3 uPaperWarmColor;
      uniform vec3 uInkDeep;
      uniform vec3 uInkDark;
      uniform vec3 uInkMid;
      uniform vec3 uInkMist;
      uniform vec3 uVermilion;
      uniform vec3 uJadeGreen;
      uniform vec3 uOchreGold;
      uniform vec3 uSunDir;
      uniform float uMistDensity;
      uniform sampler2D uPaperMap;
      uniform vec4 uKoiPositions[8];

      varying vec3 vWorldPos;
      varying vec2 vUv;

      ${INK_COMMON_GLSL}

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos + vec3(0.0, 0.00001, 0.0));
        float fresnel = pow(max(1.0 - clamp(V.y, 0.0, 1.0), 0.0001), 2.0);

        vec2 flowUv = vWorldPos.xz * vec2(0.028, 0.018) + vec2(0.0, uTime * 0.022);
        float waveNoise = fbm2D(flowUv * 2.2);
        float flowStreaks = fbm2D(vec2(vWorldPos.x * 0.065, vWorldPos.z * 0.016 - uTime * 0.04));
        vec3 paperSample = texture2D(uPaperMap, vWorldPos.xz * 0.038).rgb;

        // Distinct celadon-jade & diluted ink-wash river water so waterways read clearly from BOTH ground & top-down!
        vec3 celadonShallow = mix(uPaperColor, uJadeGreen, 0.24);
        vec3 celadonDeep = mix(uInkMid, uJadeGreen, 0.48);
        vec3 waterBase = mix(celadonShallow, celadonDeep, 0.36 + waveNoise * 0.42);

        // Calligraphic flowing current brush lines & traditional Thuy Van (ink wave lines)
        float currentLine = smoothstep(0.54, 0.76, flowStreaks);
        waterBase = mix(waterBase, uPaperColor, currentLine * 0.36);

        float waveCrest = sin(vWorldPos.z * 0.42 + waveNoise * 7.5 - uTime * 0.65) * 0.5 + 0.5;
        float thuyVanStroke = smoothstep(0.86, 0.97, waveCrest) * smoothstep(0.34, 0.72, flowStreaks);
        waterBase = mix(waterBase, mix(uInkDark, uJadeGreen, 0.35), thuyVanStroke * 0.42);

        // Soft ink-wash mountain shadow reflection
        float mountainRefl = smoothstep(0.40, 0.76, fbm2D(vec2(vWorldPos.x * 0.032, vWorldPos.z * 0.016 + waveNoise * 0.35)));
        vec3 mirrorColor = mix(waterBase, mix(uInkDark, uJadeGreen, 0.35), mountainRefl * 0.30);
        mirrorColor = mix(mirrorColor, uPaperColor, fresnel * 0.36);

        // Warm ochre-gold & subtle vermilion sun shimmer
        vec3 R = reflect(-V, normalize(vec3((waveNoise - 0.5) * 0.08, 1.0, (waveNoise - 0.5) * 0.08)));
        float sunAlign = clamp(dot(R, normalize(uSunDir)), 0.0001, 1.0);
        float sunShimmer = pow(sunAlign, 28.0) * 0.4 + pow(sunAlign, 7.0) * 0.1;
        mirrorColor = mix(mirrorColor, mix(uOchreGold, uVermilion, 0.45), clamp(sunShimmer, 0.0, 0.36));

        // Concentric wet-ink ripples + trailing ink bleed around swimming Koi
        float koiRippleSum = 0.0;
        for (int i = 0; i < 8; i++) {
          vec4 koi = uKoiPositions[i];
          float d = length(vWorldPos.xz - koi.xz);
          float phase = fract(uTime * 0.34 + koi.w);
          float ringRadius = 0.55 + phase * 6.2;
          float ringDist = abs(d - ringRadius);
          float ring = (1.0 - smoothstep(0.05, 0.46, ringDist)) * (1.0 - smoothstep(0.15, 0.98, phase));

          float phase2 = fract(uTime * 0.34 + koi.w + 0.5);
          float ringRadius2 = 0.45 + phase2 * 5.6;
          float ring2 = (1.0 - smoothstep(0.05, 0.40, abs(d - ringRadius2))) * (1.0 - smoothstep(0.15, 0.98, phase2));

          float softInkPool = (1.0 - smoothstep(0.2, 2.6, d)) * 0.35;
          koiRippleSum += (ring + ring2 * 0.72 + softInkPool);
        }
        koiRippleSum = clamp(koiRippleSum, 0.0, 1.0);
        mirrorColor = mix(mirrorColor, uInkDeep, koiRippleSum * 0.52);

        mirrorColor *= mix(vec3(1.0), paperSample * 1.04, 0.32);

        vec2 revealData = computeInkReveal(vWorldPos, uCameraPos, uRevealRadius, uRevealEnabled, uTime);
        float reveal = revealData.x;
        vec3 paleWashWater = mix(uPaperColor, celadonShallow, 0.55) * paperSample * 1.02;
        vec3 finalColor = mix(paleWashWater, mirrorColor, 0.45 + reveal * 0.55);

        float camDist = length(vWorldPos - cameraPosition);
        float farFade = smoothstep(260.0, 680.0, camDist) * 0.82 * uMistDensity;
        finalColor = mix(finalColor, mix(uPaperColor, uPaperWarmColor, 0.25), clamp(farFade, 0.0, 0.90));

        gl_FragColor = vec4(finalColor, 0.94);
      }
    `,
  });
}

/**
 * Dynamic flowing wet-ink wake ribbon shader ("Vết cọ động / Ink Trail") trailing behind
 * swimming Koi fish, Qi Baishi Shrimp, Sampan Boats, and soaring Dragon/Phoenix.
 */
export function createInkTrailMaterial(
  uniforms: InkWashSharedUniforms,
  tintHex = '#2a3036',
  maxOpacity = 0.48,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: uniforms.uTime,
      uTint: { value: new THREE.Color(tintHex) },
      uOpacity: { value: maxOpacity },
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
      uniform vec3 uTint;
      uniform float uOpacity;
      varying vec2 vUv;

      ${INK_COMMON_GLSL}

      void main() {
        // vUv.y = 0 at tail head (fresh ink), 1 at wake tip (dissolved into water/air)
        float alongFade = (1.0 - smoothstep(0.05, 0.98, vUv.y)) * smoothstep(0.0, 0.08, vUv.y);
        float centerDist = abs(vUv.x - 0.5) * 2.0;
        float noise = fbm2D(vec2(vUv.x * 4.0, vUv.y * 5.0 - uTime * 0.65));
        float widthMask = 1.0 - smoothstep(0.18, 0.95, centerDist + (noise - 0.5) * 0.45);
        float alpha = alongFade * widthMask * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(uTint, alpha);
      }
    `,
  });
}

/**
 * Animated cascading ink-wash waterfall shader for Thác Mực Trắng.
 */
export function createInkWaterfallMaterial(
  uniforms: InkWashSharedUniforms,
  flowTexture: THREE.Texture,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: uniforms.uTime,
      uPaperColor: uniforms.uPaperColor,
      uInkMid: uniforms.uInkMid,
      uInkMist: uniforms.uInkMist,
      uMistDensity: uniforms.uMistDensity,
      uFlowMap: { value: flowTexture },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uPaperColor;
      uniform vec3 uInkMid;
      uniform vec3 uInkMist;
      uniform float uMistDensity;
      uniform sampler2D uFlowMap;

      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vec2 uv1 = vec2(vUv.x * 1.5, vUv.y * 2.2 + uTime * 0.42);
        vec2 uv2 = vec2(vUv.x * 2.4 + 0.3, vUv.y * 1.6 + uTime * 0.28);
        vec3 s1 = texture2D(uFlowMap, uv1).rgb;
        vec3 s2 = texture2D(uFlowMap, uv2).rgb;
        vec3 col = mix(s1, s2, 0.45);

        float edgeFade = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
        float baseMist = 1.0 - smoothstep(0.0, 0.26, vUv.y);
        col = mix(col, uPaperColor, baseMist * 0.72);

        float alpha = clamp(edgeFade * 0.92, 0.0, 0.95);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export function createPaperSkyDomeMaterial(uniforms: InkWashSharedUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uPaperColor: uniforms.uPaperColor,
      uPaperWarmColor: uniforms.uPaperWarmColor,
      uVermilion: uniforms.uVermilion,
      uOchreGold: uniforms.uOchreGold,
      uSunDir: uniforms.uSunDir,
      uPaperMap: uniforms.uPaperMap,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uPaperColor;
      uniform vec3 uPaperWarmColor;
      uniform vec3 uVermilion;
      uniform vec3 uOchreGold;
      uniform vec3 uSunDir;
      uniform sampler2D uPaperMap;

      varying vec3 vWorldDir;
      varying vec2 vUv;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float elev = clamp(dir.y, 0.0, 1.0);

        vec3 sky = mix(uPaperWarmColor, uPaperColor, smoothstep(0.02, 0.56, elev));
        vec3 grain = texture2D(uPaperMap, vec2(vUv.x * 10.0, vUv.y * 5.0)).rgb;
        sky *= mix(vec3(1.0), grain * 1.04, 0.44);

        float sunDot = clamp(dot(dir, normalize(uSunDir)), 0.0001, 1.0);
        float halo = pow(sunDot, 12.0) * 0.16;
        sky = mix(sky, mix(uOchreGold, uVermilion, 0.55), halo);

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

export function createInkCloudRibbonMaterial(
  uniforms: InkWashSharedUniforms,
  cloudTexture: THREE.Texture,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: uniforms.uTime,
      uPaperColor: uniforms.uPaperColor,
      uInkMist: uniforms.uInkMist,
      uMistDensity: uniforms.uMistDensity,
      uCloudMap: { value: cloudTexture },
      uOpacity: { value: 0.48 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWorldY;

      void main() {
        vUv = uv;
        vec3 pos = position;
        pos.y += sin(pos.x * 0.05 + uTime * 0.35) * 1.2;
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldY = worldPos.y;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uPaperColor;
      uniform vec3 uInkMist;
      uniform float uMistDensity;
      uniform sampler2D uCloudMap;
      uniform float uOpacity;

      varying vec2 vUv;
      varying float vWorldY;

      void main() {
        vec4 tex = texture2D(uCloudMap, vUv);
        float alpha = tex.a * uOpacity * uMistDensity;
        if (alpha < 0.01) discard;
        vec3 col = mix(uInkMist, uPaperColor, 0.72 + 0.18 * vUv.y);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Inverted-Hull Calligraphic Brush Outline shader (net vien but long / lech but / phi bach).
 * Expands back-facing shells along vertex normals with organic world-space brush wobble
 * and distance-compensated stroke weight so architecture & sculptures read as hand-inked
 * linework from both walking eye-level and Top-Down Aerial view.
 */
export function createInkBrushOutlineMaterial(
  uniforms: InkWashSharedUniforms,
  thickness = 1.0,
  inkHex = '#141518',
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uTime: uniforms.uTime,
      uCameraPos: uniforms.uCameraPos,
      uRevealRadius: uniforms.uRevealRadius,
      uRevealEnabled: uniforms.uRevealEnabled,
      uPaperColor: uniforms.uPaperColor,
      uPaperWarmColor: uniforms.uPaperWarmColor,
      uMistDensity: uniforms.uMistDensity,
      uInkColor: { value: new THREE.Color(inkHex) },
      uThickness: { value: thickness },
    },
    vertexShader: /* glsl */ `
      uniform float uThickness;
      varying vec3 vWorldPos;
      varying float vStrokeVar;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vec3 worldNormal = normalize(mat3(modelMatrix) * normal + vec3(0.0, 0.00001, 0.0));
        float camDist = length(cameraPosition - worldPos.xyz);

        // Organic calligraphic brush thickness wobble along surface position
        float wobble = 0.65 + 0.70 * sin(worldPos.x * 1.9 + worldPos.y * 2.3 + worldPos.z * 1.7) * 0.5 + 0.35 * hash31(floor(worldPos.xyz * 2.5));
        vStrokeVar = wobble;

        // Distance-adaptive stroke width: crisp hairline up close, bold contour from afar
        float distScale = clamp(camDist * 0.0038, 0.016, 0.22);
        vec3 extruded = worldPos.xyz + worldNormal * (distScale * uThickness * wobble);
        vWorldPos = extruded;
        gl_Position = projectionMatrix * viewMatrix * vec4(extruded, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCameraPos;
      uniform float uRevealRadius;
      uniform float uRevealEnabled;
      uniform vec3 uPaperColor;
      uniform vec3 uPaperWarmColor;
      uniform float uMistDensity;
      uniform vec3 uInkColor;

      varying vec3 vWorldPos;
      varying float vStrokeVar;

      ${INK_COMMON_GLSL}

      void main() {
        // Subtle dry-brush flying-white breaks (phi bach) so strokes feel hand-brushed
        float dryNoise = fbm2D(vWorldPos.xz * 0.45 + vec2(vWorldPos.y * 0.35));
        if (dryNoise < 0.16 && vStrokeVar < 0.85) discard;

        vec2 revealData = computeInkReveal(vWorldPos, uCameraPos, uRevealRadius, uRevealEnabled, uTime);
        float reveal = revealData.x;
        vec3 strokeCol = mix(mix(uPaperColor, uInkColor, 0.52), uInkColor, reveal);

        float camDist = length(vWorldPos - cameraPosition);
        float farMist = smoothstep(230.0, 620.0, camDist) * 0.82 * uMistDensity;
        vec3 mistColor = mix(uPaperColor, uPaperWarmColor, 0.28);
        strokeCol = mix(strokeCol, mistColor, clamp(farMist, 0.0, 0.88));

        gl_FragColor = vec4(strokeCol, 1.0);
      }
    `,
  });
}

/**
 * Attaches shared Inverted-Hull Calligraphic Brush Outlines onto eligible solid 3D meshes
 * inside a hero group (buildings, pagodas, bridges, boats, gates, sculptures, creatures).
 * Shares BufferGeometry references (zero extra vertex memory) and skips transparent/flat planes.
 */
export function attachInkBrushOutlines(
  root: THREE.Object3D,
  uniforms: InkWashSharedUniforms,
  options: { thickness?: number; inkHex?: string; maxMeshes?: number } = {},
): void {
  const outlineMat = createInkBrushOutlineMaterial(
    uniforms,
    options.thickness ?? 1.0,
    options.inkHex ?? '#141518',
  );
  const targets: THREE.Mesh[] = [];
  const limit = options.maxMeshes ?? 450;

  root.traverse((obj) => {
    if (targets.length >= limit) return;
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj instanceof THREE.InstancedMesh) return;
    if (obj.userData?.isInkOutline || obj.userData?.skipInkOutline) return;

    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    if (!mat || mat.transparent) return;
    if (mat.side === THREE.DoubleSide) return;

    const geoType = obj.geometry?.type ?? '';
    if (geoType === 'PlaneGeometry' || geoType === 'CircleGeometry' || geoType === 'RingGeometry') {
      return;
    }
    if (!obj.geometry?.attributes?.normal) return;

    targets.push(obj);
  });

  for (const mesh of targets) {
    const shell = new THREE.Mesh(mesh.geometry, outlineMat);
    shell.name = `${mesh.name || 'InkForm'}_BrushOutline`;
    shell.userData.isInkOutline = true;
    shell.frustumCulled = mesh.frustumCulled;
    mesh.add(shell);
  }
}
