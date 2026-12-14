import * as THREE from 'three';

/**
 * Shared GLSL analytic atmosphere + sculpted 2-layer procedural clouds (Towering Ghibli
 * Horizon Cumulus Banks + Feathery Diagonal Makoto Shinkai Cirrus Silk) + Sun/Moon Disc
 * + Anamorphic Cross-Flare + 3-Layer Star-Cross Starfield & Dual-Tone Milky Way Veil.
 *
 * CRITICAL ARCHITECTURAL INVARIANT:
 * Both Sky Dome AND Mirror Water include this exact `evalInfinitySky` function so distant water
 * fuses seamlessly into the horizon at 360° with ZERO visible seam or flat FogExp2 band.
 */
export const SHARED_ANALYTIC_SKY_GLSL = /* glsl */ `
uniform float uTime;
uniform float uCloudSpeed;
uniform vec3 uSunDir;
uniform vec3 uSunCore;
uniform vec3 uSunHalo;
uniform vec3 uHorizonWarm;
uniform vec3 uHorizonScatter;
uniform vec3 uSkyMid;
uniform vec3 uSkyZenith;
uniform vec3 uCloudLit;
uniform vec3 uCloudShadow;
uniform vec3 uCloudSilver;
uniform float uSunDiscSize;
uniform float uStarIntensity;

float skyHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float skyNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = skyHash(i);
  float b = skyHash(i + vec2(1.0, 0.0));
  float c = skyHash(i + vec2(0.0, 1.0));
  float d = skyHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float skyFbm4(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * skyNoise(p);
    p = rot * p * 2.05 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

float skyHash3(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

float skyNoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = skyHash3(i + vec3(0.0, 0.0, 0.0));
  float n100 = skyHash3(i + vec3(1.0, 0.0, 0.0));
  float n010 = skyHash3(i + vec3(0.0, 1.0, 0.0));
  float n110 = skyHash3(i + vec3(1.0, 1.0, 0.0));
  float n001 = skyHash3(i + vec3(0.0, 0.0, 1.0));
  float n101 = skyHash3(i + vec3(1.0, 0.0, 1.0));
  float n011 = skyHash3(i + vec3(0.0, 1.0, 1.0));
  float n111 = skyHash3(i + vec3(1.0, 1.0, 1.0));
  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);
  return mix(mix(nx00, nx10, f.y), mix(nx01, nx11, f.y), f.z);
}

float skyFbm3(vec3 p) {
  float v = 0.0;
  float a = 0.52;
  for (int i = 0; i < 4; i++) {
    v += a * skyNoise3(p);
    p = p * 2.03 + vec3(13.7, 29.1, 7.3);
    a *= 0.5;
  }
  return v;
}

// Evaluates the Makoto Shinkai / Ghibli sky dome + sculpted 2-layer clouds in LINEAR HDR
vec3 evalInfinitySky(vec3 dir, bool includeClouds) {
  vec3 d = normalize(dir);
  vec3 sunD = normalize(uSunDir);
  float elev = clamp(d.y, 0.0, 1.0);
  float sunCos = max(0.0, dot(d, sunD));

  // 1. Rich Multi-Band Makoto Shinkai Atmospheric Gradient (crisp cobalt/indigo depth)
  vec3 col = mix(uHorizonScatter, uSkyMid, smoothstep(0.015, 0.14, elev));
  col = mix(col, uSkyZenith, smoothstep(0.12, 0.42, elev));

  // Warm coral-amber horizon belt concentrated toward solar azimuth (continuous 360° via unit xz)
  vec2 dHoriz = normalize(d.xz + vec2(0.0001));
  vec2 sHoriz = normalize(sunD.xz + vec2(0.0001));
  float azimWarmth = pow(max(0.0, dot(dHoriz, sHoriz)), 1.55);
  float horizBand = exp(-elev * 14.5);
  col = mix(col, uHorizonWarm, horizBand * (0.34 + 0.50 * azimWarmth));

  // Tightened pearlescent atmospheric veil hugging only the immediate horizon line (y ~ 0)
  float seamHaze = exp(-abs(d.y) * 34.0);
  col = mix(col, mix(uHorizonScatter, uSunHalo, azimWarmth * 0.36), seamHaze * 0.34);

  // 2. Crisp Mie Forward Scattering Halo, Subtle God-Rays & Anamorphic Cross-Flare
  float mieBroad = pow(sunCos, 10.5) * 0.16;
  float mieTight = pow(sunCos, 54.0) * 0.46;
  float mieCore = pow(sunCos, 260.0) * 0.88;
  col += uSunHalo * mieBroad + mix(uSunHalo, uSunCore, 0.62) * mieTight + uSunCore * mieCore;

  // Delicate radial god-rays around the low sun/moon
  float sunRightProj = dot(d, normalize(vec3(-sunD.z, 0.0, sunD.x) + vec3(0.0001)));
  float sunUpProj = d.y - sunD.y;
  float rayAngle = atan(sunUpProj, sunRightProj);
  float rays = (sin(rayAngle * 13.0 + uTime * 0.12) * 0.5 + 0.5) * 0.55
             + (sin(rayAngle * 23.0 - uTime * 0.08) * 0.5 + 0.5) * 0.45;
  col += uSunCore * pow(sunCos, 18.0) * rays * 0.10 * smoothstep(0.0, 0.04, elev);

  // Makoto Shinkai vertical + horizontal anamorphic sun/moon cross-flare & subtle corona ring
  float vFlare = exp(-abs(sunRightProj) * 68.0) * exp(-abs(sunUpProj) * 3.8) * smoothstep(0.35, 0.85, sunCos);
  float hFlare = exp(-abs(sunUpProj) * 52.0) * exp(-abs(sunRightProj) * 5.4) * smoothstep(0.35, 0.85, sunCos);
  float sunAng = acos(clamp(dot(d, sunD), -1.0, 1.0));
  float coronaRing = exp(-pow((sunAng - uSunDiscSize * 3.4) / 0.022, 2.0)) * 0.09;
  col += mix(uSunCore, uSunHalo, 0.35) * (vFlare * 0.42 + hFlare * 0.24 + coronaRing);

  // 3. Crisp Luminous Sun / Silver Moon Disc
  float discMask = 1.0 - smoothstep(uSunDiscSize * 0.78, uSunDiscSize * 1.12, sunAng);
  col = mix(col, uSunCore * 1.85, discMask);

  // 4. 3-Layer Shimmering Starfield (4-Point Hero Star-Crosses + Medium Twinkle + Stardust) & Dual-Tone Milky Way
  if (uStarIntensity > 0.01 && elev > 0.018) {
    vec2 starUv = d.xz / (elev + 0.38);

    // Layer 1: Hero 4-point twinkling diamond star-crosses
    vec2 cellH = floor(starUv * 38.0);
    vec2 locH = fract(starUv * 38.0) - 0.5;
    float rndH = skyHash(cellH);
    float maskH = step(0.968, rndH);
    float twH = 0.62 + 0.38 * sin(uTime * (2.2 + rndH * 4.2) + rndH * 62.0);
    float coreH = smoothstep(0.14, 0.01, length(locH));
    float crossH = (exp(-abs(locH.y) * 36.0) * exp(-abs(locH.x) * 7.5)
                 +  exp(-abs(locH.x) * 36.0) * exp(-abs(locH.y) * 7.5)) * 0.75;
    float heroStar = (coreH * 1.5 + crossH) * maskH * twH;

    // Layer 2: Medium crisp stars
    vec2 cellA = floor(starUv * 72.0 + 7.1);
    vec2 locA = fract(starUv * 72.0 + 7.1) - 0.5;
    float rndA = skyHash(cellA);
    float maskA = step(0.966, rndA);
    float twA = 0.65 + 0.35 * sin(uTime * (1.8 + rndA * 3.8) + rndA * 54.0);
    float dotA = smoothstep(0.20, 0.015, length(locA)) * maskA * twA;

    // Layer 3: Fine stardust carpet
    vec2 cellB = floor(starUv * 138.0 + 19.3);
    vec2 locB = fract(starUv * 138.0 + 19.3) - 0.5;
    float rndB = skyHash(cellB);
    float maskB = step(0.976, rndB);
    float dotB = smoothstep(0.18, 0.02, length(locB)) * maskB * 0.68;

    vec3 starTintH = mix(vec3(0.76, 0.90, 1.0), vec3(1.0, 0.88, 0.94), fract(rndH * 31.0));
    vec3 starTintA = mix(vec3(0.78, 0.88, 1.0), vec3(1.0, 0.90, 0.78), fract(rndA * 41.0));

    // Dual-tone sapphire & soft rose-violet Milky Way veil
    float mwCoord = dot(d, normalize(vec3(0.54, 0.44, -0.71)));
    float mwBand = exp(-mwCoord * mwCoord * 13.5);
    float mwDustA = skyFbm4(starUv * 2.2 + vec2(3.1, 1.7));
    float mwDustB = skyFbm4(starUv * 4.0 - vec2(1.9, 4.3));
    vec3 mwColor = mix(vec3(0.18, 0.32, 0.64), vec3(0.46, 0.24, 0.52), mwDustB) * mwBand * mwDustA * 0.52;

    float elevFade = smoothstep(0.02, 0.14, elev);
    col += (starTintH * heroStar * 1.45 + starTintA * (dotA * 1.55 + dotB) + mwColor) * uStarIntensity * elevFade;
  }

  if (includeClouds && d.y > -0.005) {
    float tFlow = uTime * uCloudSpeed;

    // --- LAYER A: Feathery Wind-Swept Makoto Shinkai Diagonal Cirrus Silk Streaks ---
    if (elev > 0.035) {
      vec2 baseUv = d.xz / (elev + 0.19);
      // Diagonal wind rotation so cirrus sweeps dramatically like anime sky ribbons
      mat2 diagRot = mat2(0.84, -0.54, 0.54, 0.84);
      vec2 cirrusUv = (diagRot * baseUv) * vec2(0.55, 2.15) + vec2(tFlow * 0.028, -tFlow * 0.011);
      float warp = skyFbm4(cirrusUv * 0.62 + vec2(4.2, -2.1));
      float silk = skyFbm4(cirrusUv * vec2(1.05, 2.8) + vec2(warp * 1.55, -warp * 0.45));
      float fineFeather = skyNoise(cirrusUv * vec2(2.6, 7.2) + vec2(warp * 2.0, 0.0));
      float cirrusD = smoothstep(0.52, 0.82, silk * 0.84 + fineFeather * 0.22)
                    * smoothstep(0.04, 0.16, elev)
                    * smoothstep(0.86, 0.22, elev);
      vec3 cirrusCol = mix(uCloudLit, uCloudSilver, pow(sunCos, 2.0) * 0.72 + 0.28);
      col = mix(col, cirrusCol, cirrusD * 0.54);
    }

    // --- LAYER B: 360° Mathematically Seamless Ghibli Horizon Cumulus Banks ("Dãy núi mây") ---
    // Samples continuous 3D noise on the wind-rotated horizontal unit ring (NO atan() branch cuts!)
    float windAng = tFlow * 0.008;
    float cW = cos(windAng);
    float sW = sin(windAng);
    vec2 ring = vec2(dHoriz.x * cW - dHoriz.y * sW, dHoriz.x * sW + dHoriz.y * cW);

    vec3 bankPos = vec3(ring * 4.2, elev * 7.8);
    vec3 domeWarp = vec3(
      skyFbm3(bankPos * 0.72 + vec3(2.3, 1.1, 4.7)),
      skyFbm3(bankPos * 0.72 + vec3(7.8, 4.4, 1.9)),
      skyFbm3(bankPos * 0.72 + vec3(3.5, 8.2, 6.1))
    ) - 0.5;
    float billow = skyFbm3(bankPos * 1.22 + domeWarp * 0.88);
    float finePuff = skyNoise3(bankPos * 3.6 + vec3(0.0, 0.0, -tFlow * 0.015));

    // Seamless 360° ridge profile + continuous dot-product valley around sun/moon
    float ridgeNoise = skyFbm3(vec3(ring * 2.6, 1.4));
    float azDelta = acos(clamp(dot(dHoriz, sHoriz), -1.0, 1.0));
    float sunClearance = 1.0 - (1.0 - smoothstep(0.08, 0.36, azDelta)) * 0.72;
    float towerHeight = (0.045 + 0.195 * pow(ridgeNoise, 1.25)) * sunClearance;

    float baseCut = smoothstep(0.002, 0.022, elev);
    float topCut = 1.0 - smoothstep(towerHeight * 0.42, towerHeight + 0.04, elev);
    float cloudField = billow * 0.72 + finePuff * 0.28 + topCut * 0.44;
    float density = smoothstep(0.59, 0.72, cloudField) * baseCut * smoothstep(towerHeight + 0.048, towerHeight * 0.52, elev);

    if (density > 0.002) {
      // Seamless 3D self-shadowing offset toward sun direction (zero ±π jump)
      vec2 sunRing = vec2(sHoriz.x * cW - sHoriz.y * sW, sHoriz.x * sW + sHoriz.y * cW);
      vec3 occStep = normalize(vec3(sunRing - ring, max(0.35, sunD.y - elev) * 2.2) + vec3(0.0001));
      float occ = skyFbm3(bankPos * 1.22 + occStep * 0.36);
      float heightFrac = clamp((elev - 0.008) / max(0.04, towerHeight), 0.0, 1.0);

      float litFactor = clamp(heightFrac * 0.86 + (1.0 - occ) * 0.52 - 0.22, 0.0, 1.0);
      vec3 cColor = mix(uCloudShadow, uCloudLit, smoothstep(0.14, 0.84, litFactor));

      float rimEdge = (1.0 - density) * smoothstep(0.06, 0.48, density);
      float silver = pow(sunCos, 4.5) * (0.42 + rimEdge * 1.7) + pow(sunCos, 18.0) * 0.75;
      cColor += uCloudSilver * silver * 0.72;

      float baseMist = 1.0 - smoothstep(0.004, 0.045, elev);
      cColor = mix(cColor, mix(uHorizonScatter, uHorizonWarm, azimWarmth * 0.48), baseMist * 0.52);

      col = mix(col, cColor, clamp(density * 0.96, 0.0, 0.97));
    }
  }

  return col;
}
`;

export function createSkyDomeMaterial(
  sharedUniforms: Record<string, THREE.IUniform>,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...sharedUniforms,
      uApplyOutput: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${SHARED_ANALYTIC_SKY_GLSL}
      uniform float uApplyOutput;
      varying vec3 vWorldDir;

      void main() {
        vec3 col = evalInfinitySky(vWorldDir, true);
        gl_FragColor = vec4(col, 1.0);
        if (uApplyOutput > 0.5) {
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

/**
 * Pass 1: Player-Centered 2D Wave Equation Ping-Pong FBO Simulation Shader.
 */
export function createWaveSimMaterial(useFloatRt: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      tPrev: { value: null },
      uTexel: { value: new THREE.Vector2(1 / 256, 1 / 256) },
      uUvOffset: { value: new THREE.Vector2(0, 0) },
      uDamping: { value: 0.978 },
      uDropPosA: { value: new THREE.Vector2(0.5, 0.5) },
      uDropStrengthA: { value: 0.0 },
      uDropRadiusA: { value: 0.018 },
      uDropPosB: { value: new THREE.Vector2(0.5, 0.5) },
      uDropStrengthB: { value: 0.0 },
      uDropRadiusB: { value: 0.015 },
      uBiasMode: { value: useFloatRt ? 0.0 : 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tPrev;
      uniform vec2 uTexel;
      uniform vec2 uUvOffset;
      uniform float uDamping;
      uniform vec2 uDropPosA;
      uniform float uDropStrengthA;
      uniform float uDropRadiusA;
      uniform vec2 uDropPosB;
      uniform float uDropStrengthB;
      uniform float uDropRadiusB;
      uniform float uBiasMode;
      varying vec2 vUv;

      vec2 decodeState(vec2 rg) {
        return mix(rg, (rg - 0.5) * 2.0, uBiasMode);
      }
      vec2 encodeState(vec2 st) {
        return mix(st, clamp(st * 0.5 + 0.5, 0.0, 1.0), uBiasMode);
      }

      vec2 sampleWave(vec2 uv) {
        if (uv.x < 0.004 || uv.x > 0.996 || uv.y < 0.004 || uv.y > 0.996) {
          return vec2(0.0);
        }
        return decodeState(texture2D(tPrev, uv).rg);
      }

      void main() {
        vec2 shiftedUv = vUv + uUvOffset;
        vec2 center = sampleWave(shiftedUv);
        float hCurr = center.r;
        float hPrev = center.g;

        float hL = sampleWave(shiftedUv + vec2(-uTexel.x, 0.0)).r;
        float hR = sampleWave(shiftedUv + vec2(uTexel.x, 0.0)).r;
        float hD = sampleWave(shiftedUv + vec2(0.0, -uTexel.y)).r;
        float hU = sampleWave(shiftedUv + vec2(0.0, uTexel.y)).r;

        float avg = (hL + hR + hD + hU) * 0.25;
        float laplacian = avg - hCurr;
        float hNext = (hCurr + (hCurr - hPrev) * 0.968 + laplacian * 0.90) * uDamping;

        float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float sponge = smoothstep(0.0, 0.11, edgeDist);
        hNext *= mix(0.62, 1.0, sponge);

        if (abs(uDropStrengthA) > 0.0001) {
          float dA = length(vUv - uDropPosA);
          float dropA = exp(-(dA * dA) / max(0.00001, uDropRadiusA * uDropRadiusA));
          hNext += dropA * uDropStrengthA;
        }
        if (abs(uDropStrengthB) > 0.0001) {
          float dB = length(vUv - uDropPosB);
          float dropB = exp(-(dB * dB) / max(0.00001, uDropRadiusB * uDropRadiusB));
          hNext += dropB * uDropStrengthB;
        }

        hNext = clamp(hNext, -0.85, 0.85);
        gl_FragColor = vec4(encodeState(vec2(hNext, hCurr)), 0.0, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });
}

/**
 * Pass 3: Infinite Mirror Water Shader
 * True 1:1 Linear HDR Planar Reflection (mirrors Sky, Comets, Shooting Stars & Sparkle Halos)
 * + Dynamic FBO Ripples + Schlick Fresnel + Diamond Surface Micro-Glints
 * + Exact Sky-Matched Horizon Blending (ZERO horizon seam & ZERO double-tonemapping).
 */
export function createInfinityWaterMaterial(
  sharedSkyUniforms: Record<string, THREE.IUniform>,
  useFloatRt: boolean,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...sharedSkyUniforms,
      tReflection: { value: null },
      tWave: { value: null },
      uWaveCenter: { value: new THREE.Vector2(0, 0) },
      uWaveWorldSize: { value: 24.0 },
      uWaveTexel: { value: 1 / 256 },
      uWaveBiasMode: { value: useFloatRt ? 0.0 : 1.0 },
      uWaterShallow: { value: new THREE.Color('#5C8EB8') },
      uWaterFloor: { value: new THREE.Color('#C9C0B6') },
      uMirrorSharpness: { value: 0.88 },
      uReflectionMatrix: { value: new THREE.Matrix4() },
      uApplyOutput: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform mat4 uReflectionMatrix;
      varying vec3 vWorldPos;
      varying vec4 vReflCoord;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vReflCoord = uReflectionMatrix * worldPos;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      ${SHARED_ANALYTIC_SKY_GLSL}

      uniform sampler2D tReflection;
      uniform sampler2D tWave;
      uniform vec2 uWaveCenter;
      uniform float uWaveWorldSize;
      uniform float uWaveTexel;
      uniform float uWaveBiasMode;
      uniform vec3 uWaterShallow;
      uniform vec3 uWaterFloor;
      uniform float uMirrorSharpness;
      uniform float uApplyOutput;

      varying vec3 vWorldPos;
      varying vec4 vReflCoord;

      float decodeWave(float r) {
        return mix(r, (r - 0.5) * 2.0, uWaveBiasMode);
      }

      float sampleWaveH(vec2 uv) {
        if (uv.x <= 0.015 || uv.x >= 0.985 || uv.y <= 0.015 || uv.y >= 0.985) return 0.0;
        float edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
        float fade = smoothstep(0.015, 0.13, edge);
        return decodeWave(texture2D(tWave, uv).r) * fade;
      }

      // Subtle hexagonal / crystalline Salar de Uyuni salt-flat ridge texture
      float saltCrustPattern(vec2 p) {
        float a = skyNoise(p * 1.5);
        float b = skyNoise(p * 3.4 + vec2(5.2, 8.7));
        float ridge = 1.0 - abs(a * 2.0 - 1.0);
        return mix(b, pow(ridge, 3.2), 0.52);
      }

      float shallowCaustics(vec2 p, float t) {
        float n1 = skyNoise(p * 2.3 + vec2(t * 0.22, -t * 0.16));
        float n2 = skyNoise(p * 3.1 + vec2(-t * 0.18, t * 0.26) + n1 * 1.05);
        float c = 1.0 - abs(n2 * 2.0 - 1.0);
        return pow(clamp(c, 0.0, 1.0), 4.5);
      }

      void main() {
        vec3 toCam = cameraPosition - vWorldPos;
        float dist = length(toCam);
        vec3 V = toCam / max(dist, 0.0001);

        // 1. Sample Viewpoint-Centered Wave FBO & derive smooth Normal Map
        vec2 waveUv = (vWorldPos.xz - uWaveCenter) / uWaveWorldSize + 0.5;
        float hC = sampleWaveH(waveUv);
        float hL = sampleWaveH(waveUv + vec2(-uWaveTexel, 0.0));
        float hR = sampleWaveH(waveUv + vec2(uWaveTexel, 0.0));
        float hD = sampleWaveH(waveUv + vec2(0.0, -uWaveTexel));
        float hU = sampleWaveH(waveUv + vec2(0.0, uWaveTexel));

        // Ultra-subtle ambient capillary breeze (near-zero when uMirrorSharpness is high!)
        float windAmp = mix(0.020, 0.0018, uMirrorSharpness) * (1.0 - smoothstep(14.0, 140.0, dist));
        float w1 = sin(vWorldPos.x * 1.35 + vWorldPos.z * 0.92 + uTime * 1.05) * windAmp;
        float w2 = cos(vWorldPos.x * 0.85 - vWorldPos.z * 1.52 + uTime * 0.82) * windAmp;

        float waveSlopeScale = 2.35;
        vec3 N = normalize(vec3(
          (hL - hR) * waveSlopeScale + w1,
          1.0,
          (hD - hU) * waveSlopeScale + w2
        ));
        float waveGrad = length(vec2(hL - hR, hD - hU)) * waveSlopeScale;
        float rippleEnergy = clamp(waveGrad * 3.2 + abs(hC) * 2.2, 0.0, 1.0);

        // 2. Sample Linear HDR Planar Reflection RenderTarget (preserves 3D comets & sparkle halos 1:1 far toward horizon!)
        vec2 projUv = (vReflCoord.xy / max(vReflCoord.w, 0.0001)) * 0.5 + 0.5;
        vec2 rawDistort = N.xz * mix(0.052, 0.022, uMirrorSharpness) * clamp(12.0 / (dist + 4.0), 0.15, 1.1);
        vec2 distort = clamp(rawDistort, vec2(-0.025), vec2(0.025));
        vec2 reflUv = clamp(projUv + distort, vec2(0.002), vec2(0.998));
        vec3 planarRefl = texture2D(tReflection, reflUv).rgb;

        // Analytic far sky fallback only very near the horizon edge so reflected 3D comets remain crystal clear
        vec3 R = reflect(-V, N);
        R.y = max(R.y, 0.001);
        vec3 analyticRefl = evalInfinitySky(R, true);
        float rtFade = smoothstep(180.0, 480.0, dist) * 0.28;
        vec3 reflectionColor = mix(planarRefl, analyticRefl, rtFade);

        // 3. Shallow 2-5cm Salar de Uyuni Crystalline Salt-Flat Floor & Soft Caustics
        vec2 floorPos = vWorldPos.xz + N.xz * 0.05;
        float crust = saltCrustPattern(floorPos * 0.9);
        float microSpark = skyNoise(floorPos * 8.0);
        float caust = shallowCaustics(floorPos * 0.95, uTime);

        vec3 floorCol = uWaterFloor * (0.84 + crust * 0.18 + microSpark * 0.04);
        floorCol += uSunCore * caust * (0.16 + rippleEnergy * 0.20) * (1.0 - uStarIntensity * 0.65);
        vec3 shallowBody = mix(floorCol, uWaterShallow, 0.46);

        // 4. Physical Schlick's Fresnel calibrated for Salar de Uyuni mirror sea
        float NdotV = clamp(dot(N, V), 0.0, 1.0);
        float F0 = mix(0.18, 0.30, uMirrorSharpness);
        float fresnel = F0 + (1.0 - F0) * pow(1.0 - NdotV, 2.05);
        fresnel = clamp(fresnel, 0.20, 0.988);

        vec3 waterCol = mix(shallowBody, reflectionColor, fresnel);

        // 5. Specular Sun Path Glitter, Diamond Micro-Glints & Luminous Wave Crest Highlights
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);
        float NdotH = max(0.0, dot(N, H));
        float specTight = pow(NdotH, mix(260.0, 680.0, uMirrorSharpness)) * (0.82 + rippleEnergy * 2.2);
        float specPath = pow(NdotH, 38.0) * (0.08 + rippleEnergy * 0.32);

        // Shimmering Makoto Shinkai diamond water micro-glints catching starlight & low sunlight
        float g1 = skyNoise(vWorldPos.xz * 2.6 + vec2(uTime * 0.35, -uTime * 0.24) + N.xz * 5.0);
        float g2 = skyNoise(vWorldPos.xz * 4.4 - vec2(uTime * 0.28, uTime * 0.31) - N.xz * 4.0);
        float diamondGlint = pow(clamp(g1 * g2 * 1.25, 0.0, 1.0), 11.5)
                           * (0.45 + pow(NdotH, 10.0) * 1.85 + rippleEnergy * 1.4)
                           * (1.0 - smoothstep(28.0, 145.0, dist));

        float crestCatch = smoothstep(0.015, 0.15, waveGrad) * (0.30 + 0.55 * max(0.0, dot(normalize(vec3(N.x, 0.25, N.z)), L)));
        waterCol += uSunCore * (specTight + crestCatch * 0.44 + diamondGlint * 1.35)
                  + uSunHalo * (specPath + crestCatch * 0.18 + diamondGlint * 0.45);

        // 6. ZERO-SEAM SKY-MATCHED HORIZON BLENDING (NO flat FogExp2!)
        vec3 horizDir = normalize(vec3(-V.x, max(0.001, abs(V.y) * 0.03), -V.z));
        vec3 horizonSky = evalInfinitySky(horizDir, true);
        float horizonFade = 1.0 - exp(-pow(dist / 300.0, 2.5));
        horizonFade = clamp(max(horizonFade, smoothstep(320.0, 580.0, dist)), 0.0, 1.0);

        vec3 finalCol = mix(waterCol, horizonSky, horizonFade);

        gl_FragColor = vec4(finalCol, 1.0);
        if (uApplyOutput > 0.5) {
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      }
    `,
  });
}

/**
 * Delicate backlit atmospheric speed motes shader with distance-clamped point size
 */
export function createAtmosphericMotesMaterial(color: THREE.Color): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: color.clone() },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying float vAlpha;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = -mvPos.z;
        float nearFade = smoothstep(2.6, 5.2, dist);
        float farFade = 1.0 - smoothstep(14.0, 24.0, dist);
        float twinkle = 0.55 + 0.45 * sin(uTime * 1.8 + position.x * 3.1 + position.z * 2.7);
        vAlpha = nearFade * farFade * twinkle * 0.58;
        gl_PointSize = clamp(24.0 / max(dist, 1.0), 1.4, 4.2);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c);
        if (r > 0.5) discard;
        float glow = smoothstep(0.5, 0.05, r);
        gl_FragColor = vec4(uColor, glow * vAlpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}
