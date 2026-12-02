import * as THREE from 'three';

export const WIND_CHIME_WATER_LEVEL = -0.35;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function getWindChimeInnerRingRadius(theta: number): number {
  return 215 + 16 * Math.sin(4 * theta + 0.35) + 8 * Math.cos(8 * theta - 0.5);
}

export function getWindChimeOuterRingRadius(theta: number): number {
  return 740 + 28 * Math.sin(4 * theta - 0.3) + 14 * Math.cos(8 * theta + 0.4);
}

export function getWindChimeDiagonalStreamOffset(along: number, k: number): number {
  return 28 * Math.sin(along * 0.014 + k * 1.57);
}

export interface WindChimeCanalInfo {
  canalMask: number;
  bankMask: number;
  innerCanalMask: number;
  outerCanalMask: number;
  diagStreamMask: number;
}

/**
 * Evaluates the analytical canal & meandering koi-stream network shared by the
 * terrain heightmap, GLSL pebble-bank/moss shader, bridges, and Furin arbors.
 */
export function getWindChimeCanalInfo(x: number, z: number): WindChimeCanalInfo {
  // 1. Inner Ring Canal centered around (0, -20)
  const thetaInner = Math.atan2(z + 20, x);
  const rInner = Math.hypot(x, z + 20);
  const targetInner = getWindChimeInnerRingRadius(thetaInner);
  const dInner = Math.abs(rInner - targetInner);
  const innerCanalMask = 1.0 - smoothstep(10.5, 16.5, dInner);
  const innerBankMask = 1.0 - smoothstep(14.0, 27.0, dInner);

  // 2. Outer Scenic Ring Canal centered around (0, 0)
  const thetaOuter = Math.atan2(z, x);
  const rOuter = Math.hypot(x, z);
  const targetOuter = getWindChimeOuterRingRadius(thetaOuter);
  const dOuter = Math.abs(rOuter - targetOuter);
  const outerCanalMask = 1.0 - smoothstep(13.5, 21.0, dOuter);
  const outerBankMask = 1.0 - smoothstep(18.0, 34.0, dOuter);

  // 3. Four Diagonal Koi Streams linking Inner Ring Canal -> Outer Ring Canal -> Misty Rim
  let diagStreamMask = 0;
  let diagBankMask = 0;
  for (let k = 0; k < 4; k++) {
    const phi = Math.PI * 0.25 + k * Math.PI * 0.5;
    const cosP = Math.cos(phi);
    const sinP = Math.sin(phi);
    const along = x * cosP + z * sinP;
    if (along < 185 || along > 965) continue;
    const perp = -x * sinP + z * cosP;
    const meander = getWindChimeDiagonalStreamOffset(along, k);
    const dDiag = Math.abs(perp - meander);
    const lenMask = smoothstep(195, 222, along) * (1.0 - smoothstep(885, 945, along));
    const cMask = (1.0 - smoothstep(9.5, 15.5, dDiag)) * lenMask;
    const bMask = (1.0 - smoothstep(13.0, 26.0, dDiag)) * lenMask;
    if (cMask > diagStreamMask) diagStreamMask = cMask;
    if (bMask > diagBankMask) diagBankMask = bMask;
  }

  const canalMask = Math.max(innerCanalMask, outerCanalMask, diagStreamMask);
  const bankMask = Math.max(innerBankMask, outerBankMask, diagBankMask);
  return {
    canalMask,
    bankMask,
    innerCanalMask,
    outerCanalMask,
    diagStreamMask,
  };
}

export function getWindChimeCanalMask(x: number, z: number): number {
  return getWindChimeCanalInfo(x, z).canalMask;
}

/**
 * Analytical walkable terrain height h(x, z) over the 3000m × 3000m (wanderRadius 1150m)
 * Wind Chime Sanctuary — sculpted garden topography with interlocking canals & 5 districts.
 */
export function getWindChimeSanctuaryHeight(x: number, z: number): number {
  const distCenter = Math.hypot(x, z);

  // Base rolling pastoral undulation + gentle Tsukiyama garden hills across outer quadrants
  const baseHills =
    1.15 * Math.sin(x * 0.0085 + 0.4) * Math.cos(z * 0.009 - 0.3) +
    0.55 * Math.sin(x * 0.021 - z * 0.017) +
    0.25 * Math.cos(x * 0.045 + z * 0.038);

  const outerGardenBand = smoothstep(270, 440, distCenter) * (1.0 - smoothstep(1040, 1220, distCenter));
  const tsukiyamaMounds =
    outerGardenBand *
    (1.45 +
      1.35 * Math.sin(x * 0.0062 + 0.8) * Math.cos(z * 0.0062 - 0.5) +
      0.75 * Math.sin((x - z) * 0.0095));

  let h = 1.45 + baseHills + tsukiyamaMounds;

  // 1. Central Plaza & Lotus Lake at (0, 0)
  const plazaMask = 1.0 - smoothstep(105, 165, distCenter);
  h = mix(h, 0.35, plazaMask);

  // Sunken Lotus Lake Basin centered at (0, -18)
  const distLotusPool = Math.hypot(x, z + 18);
  const poolMask = 1.0 - smoothstep(26, 38, distLotusPool);
  h = mix(h, -1.15, poolMask);

  // 2. Temple / Pagoda District (Chùa Cổ) at (0, -420)
  const distTemple = Math.hypot(x, z + 420);
  const templeTerraceMask = 1.0 - smoothstep(125, 195, distTemple);
  h = mix(h, 5.5, templeTerraceMask);

  // 3. Cherry Blossom Garden (Vườn Hoa Anh Đào) at (+460, -40)
  const dxSakura = x - 460;
  const dzSakura = z + 40;
  const distSakura = Math.hypot(dxSakura, dzSakura);
  const sakuraHillMask = 1.0 - smoothstep(160, 270, distSakura);
  const sakuraRolling =
    3.6 +
    2.2 * Math.sin(dxSakura * 0.014) * Math.cos(dzSakura * 0.013) +
    0.8 * Math.sin((dxSakura + dzSakura) * 0.025);
  h = mix(h, sakuraRolling, sakuraHillMask);
  // Flat central tea garden clearing
  const sakuraClearingMask = 1.0 - smoothstep(68, 105, distSakura);
  h = mix(h, 2.2, sakuraClearingMask);

  // 4. Bamboo Forest & Terraced Lotus Stream (Rừng Tre & Suối Sen) at (-460, -40)
  const dxBamboo = x + 460;
  const dzBamboo = z + 40;
  const distBamboo = Math.hypot(dxBamboo, dzBamboo);
  const bambooMask = 1.0 - smoothstep(180, 290, distBamboo);
  const bambooBanks =
    1.8 +
    1.9 * Math.abs(Math.sin(dxBamboo * 0.015)) +
    0.75 * Math.cos(dzBamboo * 0.022 + 0.6);
  h = mix(h, bambooBanks, bambooMask);

  // Carved winding north-south stream channel through the Bamboo Forest
  const streamCenterX = -460 + Math.sin(z * 0.015) * 28;
  const distStreamX = Math.abs(x - streamCenterX);
  const streamLengthMask = 1.0 - smoothstep(170, 260, Math.abs(z + 40));
  const streamChannelMask = (1.0 - smoothstep(14, 28, distStreamX)) * streamLengthMask;
  h = mix(h, -1.05, streamChannelMask);

  // 5. Grand Serenity Park (Công Viên Đại Cảnh) at (0, +460)
  const dxPark = x;
  const dzPark = z - 460;
  const distPark = Math.hypot(dxPark, dzPark);
  const parkMask = 1.0 - smoothstep(180, 290, distPark);
  const parkUndulation = 1.65 + 1.15 * Math.sin(dxPark * 0.012) * Math.cos(dzPark * 0.012);
  h = mix(h, parkUndulation, parkMask);
  // Broad flat circular amphitheater lawn for massive crowd gatherings
  const amphitheaterMask = 1.0 - smoothstep(140, 195, distPark);
  h = mix(h, 1.0, amphitheaterMask);
  // South reflection pond at (0, +535)
  const distSouthPond = Math.hypot(x, z - 535);
  const southPondMask = 1.0 - smoothstep(22, 34, distSouthPond);
  h = mix(h, -0.95, southPondMask);

  // Gentle connecting ceremonial avenues along X=0 (-300..+300) and Z=-40 (-360..+360)
  const canalInfo = getWindChimeCanalInfo(x, z);
  const canalBridgeSuppress = canalInfo.bankMask > 0.2 ? 0 : 1;

  const nsAvenueMask =
    (1.0 - smoothstep(12, 26, Math.abs(x))) *
    smoothstep(95, 130, Math.abs(z)) *
    (1.0 - smoothstep(270, 310, Math.abs(z)));
  if (nsAvenueMask > 0.001) {
    const avenueTarget =
      z < 0 ? mix(0.35, 5.5, smoothstep(-130, -295, z)) : mix(0.35, 1.0, smoothstep(130, 295, z));
    h = mix(h, avenueTarget, nsAvenueMask * 0.85 * canalBridgeSuppress);
  }

  const ewAvenueMask =
    (1.0 - smoothstep(12, 26, Math.abs(z + 40))) *
    smoothstep(105, 145, Math.abs(x)) *
    (1.0 - smoothstep(320, 370, Math.abs(x)));
  if (ewAvenueMask > 0.001) {
    const streamBridgeSuppress = streamChannelMask > 0.25 ? 0 : 1;
    const ewTarget =
      x > 0 ? mix(0.35, 2.2, smoothstep(120, 360, x)) : mix(0.35, 1.5, smoothstep(-120, -360, x));
    h = mix(h, ewTarget, ewAvenueMask * 0.85 * streamBridgeSuppress * canalBridgeSuppress);
  }

  // Outer Circular Ring Promenades matching Furin Komichi layout (r=280 around (0,-20), r=635, r=855)
  const rInnerRingProm = Math.hypot(x, z + 20);
  const innerPromMask = (1.0 - smoothstep(6, 15, Math.abs(rInnerRingProm - 280))) * canalBridgeSuppress;
  if (innerPromMask > 0.001) {
    h = mix(h, 1.4, innerPromMask * 0.65);
  }
  const ringPromMask = (1.0 - smoothstep(7, 18, Math.abs(distCenter - 635))) * canalBridgeSuppress;
  if (ringPromMask > 0.001) {
    h = mix(h, 1.65, ringPromMask * 0.72);
  }
  const grandPromMask = (1.0 - smoothstep(7, 18, Math.abs(distCenter - 855))) * canalBridgeSuppress;
  if (grandPromMask > 0.001) {
    h = mix(h, 1.85, grandPromMask * 0.72);
  }

  // Carve analytical ring canals & 4 diagonal koi streams cleanly below WIND_CHIME_WATER_LEVEL
  if (canalInfo.bankMask > 0.001) {
    h = mix(h, 0.55, canalInfo.bankMask * 0.65);
  }
  if (canalInfo.canalMask > 0.001) {
    h = mix(h, -1.28, canalInfo.canalMask);
  }

  // 6. Outer horizon rim (r > 1220m .. 1500m): serene misty mountain backdrop
  const rimT = smoothstep(1200, 1500, distCenter);
  if (rimT > 0) {
    const angle = Math.atan2(z, x);
    const ridgeWave =
      38 +
      22 * Math.sin(angle * 5.0 + 0.8) +
      14 * Math.cos(angle * 9.0 - 1.2) +
      8 * Math.sin(x * 0.006 + z * 0.006);
    h += rimT * ridgeWave;
  }

  return h;
}

export function createWindChimeSkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.45, 0.58, -0.68).normalize() },
      uNightAmount: { value: 0 },
      uDuskAmount: { value: 0 },
      uCloudCoverage: { value: 0.48 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uNightAmount;
      uniform float uDuskAmount;
      uniform float uCloudCoverage;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbmClouds(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = p * 2.07 + vec2(13.1, 7.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float y = clamp(dir.y, -0.2, 1.0);
        float hBand = pow(1.0 - clamp(y, 0.0, 1.0), 4.2);

        // Crisp azure spring sky matching Reference Image 1
        vec3 dayZenith = vec3(0.08, 0.35, 0.82);
        vec3 dayMid = vec3(0.24, 0.59, 0.93);
        vec3 dayHoriz = vec3(0.58, 0.81, 0.96);
        vec3 dayCol = mix(dayZenith, dayMid, smoothstep(0.55, 0.08, y));
        dayCol = mix(dayCol, dayHoriz, hBand);

        // Dusk palette: warm amber-rose twilight
        vec3 duskZenith = vec3(0.14, 0.16, 0.42);
        vec3 duskHoriz = vec3(0.95, 0.56, 0.36);
        vec3 duskCol = mix(duskZenith, duskHoriz, pow(1.0 - clamp(y, 0.0, 1.0), 2.2));

        // Night palette: deep indigo sanctuary night
        vec3 nightZenith = vec3(0.02, 0.04, 0.12);
        vec3 nightHoriz = vec3(0.07, 0.12, 0.24);
        vec3 nightCol = mix(nightZenith, nightHoriz, hBand);

        vec3 skyCol = mix(dayCol, duskCol, uDuskAmount);
        skyCol = mix(skyCol, nightCol, uNightAmount);

        // Soft wispy spring clouds
        if (y > 0.03) {
          vec2 cloudUv = dir.xz / (y + 0.22) * 1.45 + vec2(uTime * 0.012, uTime * 0.005);
          float c = fbmClouds(cloudUv);
          float cloudMask = smoothstep(1.0 - uCloudCoverage * 0.62, 0.96, c) * smoothstep(0.03, 0.22, y);
          vec3 cloudCol = mix(vec3(0.98, 0.99, 1.0), vec3(1.0, 0.76, 0.62), uDuskAmount);
          cloudCol = mix(cloudCol, vec3(0.14, 0.19, 0.32), uNightAmount);
          skyCol = mix(skyCol, cloudCol, cloudMask * 0.52);
        }

        // Sun / Moon disc & warm glow
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float sunDisc = smoothstep(0.9985, 0.9996, sunDot);
        float sunHalo = pow(sunDot, 18.0) * 0.45 + pow(sunDot, 4.0) * 0.14;
        vec3 sunColor = mix(vec3(1.0, 0.95, 0.82), vec3(1.0, 0.64, 0.32), uDuskAmount);
        sunColor = mix(sunColor, vec3(0.75, 0.86, 1.0), uNightAmount);
        skyCol += sunColor * (sunHalo * (1.0 - uNightAmount * 0.5) + sunDisc * 1.4);

        // Soft starfield at night
        if (uNightAmount > 0.05 && y > 0.04) {
          vec2 starUv = floor(dir.xz / (y + 0.25) * 180.0);
          float s = hash21(starUv);
          if (s > 0.994) {
            float twinkle = 0.6 + 0.4 * sin(uTime * 2.3 + s * 100.0);
            skyCol += vec3(0.88, 0.93, 1.0) * twinkle * uNightAmount * smoothstep(0.04, 0.3, y);
          }
        }

        gl_FragColor = vec4(skyCol, 1.0);
      }
    `,
  });
}

export function createWindChimeTerrainMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.45, 0.58, -0.68).normalize() },
      uNightAmount: { value: 0 },
      uDuskAmount: { value: 0 },
      uFogColor: { value: new THREE.Color('#d8eef8') },
      uFogDensity: { value: 0.00042 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform float uNightAmount;
      uniform float uDuskAmount;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }

      float smoothNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float terrainFbm(vec2 p) {
        return smoothNoise(p) * 0.55 + smoothNoise(p * 2.13 + 7.1) * 0.30 + smoothNoise(p * 4.71 + 19.3) * 0.15;
      }

      void main() {
        vec2 xz = vWorldPos.xz;
        float r = length(xz);

        // Analytical canal & koi-stream bank mask evaluated per-pixel (prevents road bleed across streams)
        float thetaInner = atan(xz.y + 20.0, xz.x);
        float rInner = length(xz - vec2(0.0, -20.0));
        float targetInner = 215.0 + 16.0 * sin(4.0 * thetaInner + 0.35) + 8.0 * cos(8.0 * thetaInner - 0.5);
        float innerBankMask = 1.0 - smoothstep(14.0, 27.5, abs(rInner - targetInner));

        float thetaOuter = atan(xz.y, xz.x);
        float targetOuter = 740.0 + 28.0 * sin(4.0 * thetaOuter - 0.3) + 14.0 * cos(8.0 * thetaOuter + 0.4);
        float outerBankMask = 1.0 - smoothstep(18.0, 34.5, abs(r - targetOuter));

        float diagBankMask = 0.0;
        for (int k = 0; k < 4; k++) {
          float phi = 0.78539816 + float(k) * 1.5707963;
          float cosP = cos(phi);
          float sinP = sin(phi);
          float along = xz.x * cosP + xz.y * sinP;
          float perp = -xz.x * sinP + xz.y * cosP;
          float meander = 28.0 * sin(along * 0.014 + float(k) * 1.57);
          float lenMask = smoothstep(195.0, 222.0, along) * (1.0 - smoothstep(885.0, 945.0, along));
          float dDiag = abs(perp - meander);
          diagBankMask = max(diagBankMask, (1.0 - smoothstep(13.0, 27.0, dDiag)) * lenMask);
        }

        float bambooStreamX = -460.0 + sin(xz.y * 0.015) * 28.0;
        float bambooStreamBank = (1.0 - smoothstep(14.0, 30.0, abs(xz.x - bambooStreamX))) * (1.0 - smoothstep(170.0, 260.0, abs(xz.y + 40.0)));
        float glslCanalBank = max(max(innerBankMask, outerBankMask), max(diagBankMask, bambooStreamBank));

        // Multi-scale botanical moss, cedar humus, and olive-sage meadow (calibrated linear values for rich Saiho-ji greens)
        float nBiome = terrainFbm(xz * 0.014 + 3.1);
        float nMacro = terrainFbm(xz * 0.068);
        float nMid = terrainFbm(xz * 0.45);
        float nMicro = (smoothNoise(xz * 3.8) - 0.5) * 0.032 + (smoothNoise(xz * 10.5) - 0.5) * 0.018;
        float grassVar = (nMacro - 0.5) * 0.038 + (nMid - 0.5) * 0.026 + nMicro;

        // Deep Saiho-ji Kyoto moss (#2c4a30 -> #466842) + olive-sage meadow (#4e6e46)
        vec3 deepMoss = vec3(0.021, 0.066, 0.025) + vec3(grassVar * 0.45, grassVar * 0.85, grassVar * 0.38);
        vec3 kyotoMoss = vec3(0.048, 0.118, 0.044) + vec3(grassVar * 0.60, grassVar * 0.95, grassVar * 0.45);
        vec3 oliveMeadow = vec3(0.074, 0.148, 0.056) + vec3(grassVar * 0.65, grassVar * 0.90, grassVar * 0.42);

        vec3 col = mix(deepMoss, kyotoMoss, smoothstep(0.22, 0.64, nBiome));
        col = mix(col, oliveMeadow, smoothstep(0.56, 0.86, nMacro) * 0.52);

        // Serene autumn maple (Momiji) russet-amber leaf litter across elevated Tsukiyama garden hills
        float districtCoreSuppression =
          smoothstep(130.0, 210.0, length(xz - vec2(460.0, -40.0))) *
          smoothstep(140.0, 220.0, length(xz - vec2(-460.0, -40.0))) *
          smoothstep(130.0, 200.0, length(xz - vec2(0.0, -420.0))) *
          smoothstep(150.0, 230.0, length(xz - vec2(0.0, 460.0))) *
          smoothstep(120.0, 190.0, r);
        float maplePatch = smoothstep(0.52, 0.78, terrainFbm(xz * 0.020 + vec2(17.4, -9.2)));
        float hillMask = smoothstep(1.85, 4.1, vWorldPos.y) * districtCoreSuppression;
        vec3 mapleAmber = mix(vec3(0.22, 0.055, 0.024), vec3(0.32, 0.12, 0.032), nMid);
        col = mix(col, mapleAmber + nMicro * 0.5, clamp(maplePatch * hillMask * 0.72, 0.0, 0.72));

        // Bamboo Forest district (-460, -40): deep emerald moss & bamboo-sheath earth
        float bambooDist = length(xz - vec2(-460.0, -40.0));
        float bambooMask = 1.0 - smoothstep(180.0, 290.0, bambooDist);
        vec3 bambooFloor = vec3(0.020, 0.068, 0.026) + vec3(grassVar * 0.45, grassVar * 0.85, grassVar * 0.35);
        col = mix(col, bambooFloor, bambooMask);

        // Cherry Blossom Garden (+460, -40): deep mossy spring lawn dusted with organic sakura petal drifts
        float sakuraDist = length(xz - vec2(460.0, -40.0));
        float sakuraMask = 1.0 - smoothstep(160.0, 285.0, sakuraDist);
        float grassBlade = (smoothNoise(xz * 6.5) - 0.5) * 0.022 + (smoothNoise(xz * 17.0) - 0.5) * 0.014;
        vec3 sakuraGrass = vec3(0.038, 0.105, 0.038) + vec3(grassVar * 0.55 + grassBlade, grassVar * 0.90 + grassBlade, grassVar * 0.40);
        float petalDrift = smoothstep(0.42, 0.78, terrainFbm(xz * 0.065 + vec2(5.2, 11.8))) * smoothstep(0.30, 0.72, nMid);
        vec3 sakuraPetalTint = mix(vec3(0.46, 0.24, 0.30), vec3(0.62, 0.38, 0.46), nMacro);
        vec3 sakuraPetalFloor = mix(sakuraGrass, sakuraPetalTint, petalDrift * 0.58);
        col = mix(col, sakuraPetalFloor, sakuraMask);

        // Soft sakura petal scatter along East Avenue & Central Hero Tree approach
        float eastPathPetals = (1.0 - smoothstep(14.0, 34.0, abs(xz.y + 40.0))) * smoothstep(60.0, 260.0, xz.x) * (1.0 - smoothstep(420.0, 520.0, xz.x));
        float heroPetalScatter = (1.0 - smoothstep(10.0, 24.0, length(xz - vec2(-3.0, 45.0)))) * smoothstep(0.46, 0.76, nMid);
        col = mix(col, sakuraPetalTint, clamp(eastPathPetals * petalDrift * 0.38 + heroPetalScatter * 0.42, 0.0, 0.55));

        // Grand Serenity Park (0, +460): lush deep Kyoto moss & garden lawn
        float parkDist = length(xz - vec2(0.0, 460.0));
        float parkMask = 1.0 - smoothstep(180.0, 290.0, parkDist);
        vec3 parkLawn = mix(vec3(0.036, 0.098, 0.036), vec3(0.058, 0.135, 0.050), nMacro) + grassVar * 0.75;
        col = mix(col, parkLawn, parkMask);

        // Staggered running-bond Mikage-ishi granite flagstones with warm granite speckle & mossy joints
        float rowIdx = floor(xz.y * 0.52);
        vec2 paverCoord = vec2(xz.x * 0.28 + mod(rowIdx, 2.0) * 0.5, xz.y * 0.52);
        vec2 paverId = floor(paverCoord);
        vec2 tileUv = abs(fract(paverCoord) - 0.5);
        float tileEdge = smoothstep(0.42, 0.485, max(tileUv.x, tileUv.y));
        float slabTint = (hash21(paverId) - 0.5) * 0.045;
        float graniteSpeckle = (smoothNoise(xz * 13.0) - 0.5) * 0.036 + (smoothNoise(xz * 29.0) - 0.5) * 0.022;
        vec3 mossyJointCol = vec3(0.024, 0.058, 0.022);

        // Temple / Pagoda District (0, -420): warm weathered sandstone & granite ashlar courtyard
        float templeDist = length(xz - vec2(0.0, -420.0));
        float templeFlagstone = 1.0 - smoothstep(75.0, 125.0, templeDist);
        vec3 templeSlab = vec3(0.22, 0.19, 0.15) + slabTint + graniteSpeckle;
        vec3 templeStone = mix(templeSlab, mossyJointCol, tileEdge * 0.72);
        col = mix(col, templeStone, templeFlagstone);

        // Flagstone Promenades: Central Plaza, 4 Cardinal Furin Avenues (to r=960m), Ring Promenades (280m, 635m, 855m)
        float plazaMask = 1.0 - smoothstep(46.0, 68.0, r);
        float nsRoad = (1.0 - smoothstep(5.5, 9.5, abs(xz.x))) * smoothstep(32.0, 50.0, abs(xz.y)) * (1.0 - smoothstep(930.0, 975.0, abs(xz.y))) * smoothstep(65.0, 100.0, parkDist) * smoothstep(75.0, 110.0, templeDist);
        float ewRoad = (1.0 - smoothstep(5.5, 9.5, abs(xz.y + 40.0))) * smoothstep(45.0, 75.0, abs(xz.x)) * (1.0 - smoothstep(930.0, 975.0, abs(xz.x))) * smoothstep(50.0, 85.0, sakuraDist) * smoothstep(55.0, 95.0, bambooDist);
        float rInnerProm = length(xz - vec2(0.0, -20.0));
        float innerRingRoad = (1.0 - smoothstep(3.4, 6.4, abs(rInnerProm - 280.0))) * districtCoreSuppression;
        float midOuterRingRoad = (1.0 - smoothstep(4.0, 7.8, abs(r - 635.0))) * districtCoreSuppression;
        float grandOuterRingRoad = (1.0 - smoothstep(4.0, 7.8, abs(r - 855.0))) * districtCoreSuppression;

        // Suppress flagstones cleanly across ALL analytical canals/streams & low water banks
        float dryCanalSuppress = (1.0 - smoothstep(0.02, 0.16, glslCanalBank)) * smoothstep(0.10, 0.45, vWorldPos.y);
        float ringRoads = max(innerRingRoad, max(midOuterRingRoad, grandOuterRingRoad));
        float stoneMask = clamp(max(max(plazaMask, max(nsRoad, ewRoad)), ringRoads), 0.0, 1.0) * dryCanalSuppress;

        vec3 mikageSlab = vec3(0.185, 0.168, 0.145) + slabTint + graniteSpeckle;
        // Subtle radial stone bands in Central Plaza for courtyard prestige
        float radialBand = smoothstep(0.86, 0.96, abs(sin(r * 0.26))) * plazaMask * 0.35;
        mikageSlab = mix(mikageSlab, vec3(0.125, 0.112, 0.098), radialBand);
        vec3 stoneCol = mix(mikageSlab, mossyJointCol, tileEdge * 0.68);
        // Dust plaza & avenue flagstones with light scattered sakura petals near plaza & east avenue
        stoneCol = mix(stoneCol, sakuraPetalTint * 0.85, clamp((heroPetalScatter * 0.45 + eastPathPetals * petalDrift * 0.35), 0.0, 0.42));
        col = mix(col, stoneCol, stoneMask);

        // Outer mountain ridges & rocky steep slopes
        float slope = 1.0 - clamp(vWorldNormal.y, 0.0, 1.0);
        float rockMask = clamp(smoothstep(0.16, 0.42, slope) + smoothstep(14.0, 38.0, vWorldPos.y) * 0.72, 0.0, 1.0);
        vec3 graniteCol = vec3(0.09, 0.105, 0.108) + graniteSpeckle;
        col = mix(col, graniteCol, rockMask * 0.76);

        // Pebble riverbanks, damp mossy stones & deep jade-slate canal bed around water level (-0.35m)
        float pebbleTex = smoothNoise(xz * 3.2) * 0.5 + smoothNoise(xz * 7.6 + 4.3) * 0.5;
        vec3 pebbleBank = mix(vec3(0.095, 0.088, 0.072), vec3(0.185, 0.168, 0.135), pebbleTex);
        vec3 dampMossEdge = vec3(0.022, 0.068, 0.030) + grassVar * 0.45;
        vec3 shoreCol = mix(pebbleBank, dampMossEdge, clamp(bambooMask * 0.72 + smoothstep(0.08, 0.65, vWorldPos.y) * 0.58, 0.0, 1.0));

        float shoreBand = clamp(max(1.0 - smoothstep(-0.15, 0.72, vWorldPos.y), glslCanalBank * (1.0 - smoothstep(0.3, 0.95, vWorldPos.y))), 0.0, 1.0);
        col = mix(col, shoreCol, shoreBand * 0.86);

        // Submerged riverbed beneath canals & ponds
        float submergedMask = 1.0 - smoothstep(-0.95, -0.25, vWorldPos.y);
        vec3 riverBed = mix(vec3(0.008, 0.038, 0.042), vec3(0.024, 0.068, 0.065), pebbleTex);
        col = mix(col, riverBed, submergedMask * 0.94);

        // Directional + Hemisphere lighting (balanced so linear albedo maps cleanly to rich sRGB)
        vec3 sunDir = normalize(uSunDir);
        float ndotl = max(dot(normalize(vWorldNormal), sunDir), 0.0);
        vec3 sunLight = mix(vec3(0.82, 0.78, 0.70), vec3(0.90, 0.56, 0.34), uDuskAmount);
        sunLight = mix(sunLight, vec3(0.24, 0.34, 0.56), uNightAmount);

        vec3 ambient = mix(vec3(0.32, 0.38, 0.42), vec3(0.26, 0.20, 0.28), uDuskAmount);
        ambient = mix(ambient, vec3(0.07, 0.10, 0.17), uNightAmount);

        vec3 lit = col * (ambient + sunLight * ndotl * mix(0.84, 0.28, uNightAmount));

        // Exponential squared fog matching scene.fog
        float viewDist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * viewDist * viewDist);
        lit = mix(lit, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(lit, 1.0);
      }
    `,
  });
}

export function createWindChimeWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.45, 0.58, -0.68).normalize() },
      uNightAmount: { value: 0 },
      uDuskAmount: { value: 0 },
      uFogColor: { value: new THREE.Color('#d8eef8') },
      uFogDensity: { value: 0.00042 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uNightAmount;
      uniform float uDuskAmount;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz;
        // Organic non-aligned wave interference (zero diagonal stripe artifacts)
        float w1 = sin(p.x * 0.42 + p.y * 0.19 + uTime * 1.15) * cos(p.y * 0.38 - p.x * 0.16 - uTime * 0.95);
        float w2 = sin(p.x * 0.85 - p.y * 0.62 + uTime * 1.65) * 0.6 + cos(p.x * 0.55 + p.y * 0.92 - uTime * 1.40) * 0.4;
        float w3 = cos(p.x * 1.35 + p.y * 1.15 - uTime * 1.85) * sin(p.y * 1.25 - p.x * 0.88 + uTime * 1.3);
        float ripple = w1 * 0.45 + w2 * 0.35 + w3 * 0.20;
        float shimmer = smoothstep(0.25, 0.88, ripple);

        // Analytical surface normal from organic multi-wave derivatives
        float dHx = 0.42 * cos(p.x * 0.42 + p.y * 0.19 + uTime * 1.15) * 0.45
                  + 0.85 * cos(p.x * 0.85 - p.y * 0.62 + uTime * 1.65) * 0.21
                  - 1.35 * sin(p.x * 1.35 + p.y * 1.15 - uTime * 1.85) * 0.12;
        float dHz = -0.38 * sin(p.y * 0.38 - p.x * 0.16 - uTime * 0.95) * 0.45
                  - 0.62 * cos(p.x * 0.85 - p.y * 0.62 + uTime * 1.65) * 0.21
                  + 1.25 * cos(p.y * 1.25 - p.x * 0.88 + uTime * 1.3) * 0.12;
        vec3 n = normalize(vec3(-dHx * 0.11, 1.0, -dHz * 0.11));
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.2);

        // Deep emerald-jade water (#185450 -> #2c7c73 in sRGB, calibrated in linear space)
        vec3 deepJade = mix(vec3(0.009, 0.082, 0.074), vec3(0.045, 0.092, 0.138), uDuskAmount);
        deepJade = mix(deepJade, vec3(0.006, 0.022, 0.048), uNightAmount);

        vec3 jadeSheen = mix(vec3(0.024, 0.190, 0.162), vec3(0.18, 0.20, 0.24), uDuskAmount);
        jadeSheen = mix(jadeSheen, vec3(0.018, 0.055, 0.095), uNightAmount);

        vec3 skyReflect = mix(vec3(0.12, 0.36, 0.48), vec3(0.52, 0.26, 0.16), uDuskAmount);
        skyReflect = mix(skyReflect, vec3(0.035, 0.068, 0.14), uNightAmount);

        vec3 col = mix(deepJade, jadeSheen, shimmer * 0.56);
        col = mix(col, skyReflect, clamp(fresnel * 0.58, 0.0, 0.58));

        // Soft sun specular sparkle across jade ripples
        vec3 sunDir = normalize(uSunDir);
        vec3 halfVec = normalize(sunDir + viewDir);
        float spec = pow(max(dot(n, halfVec), 0.0), 110.0);
        vec3 specCol = mix(vec3(0.85, 0.80, 0.65), vec3(0.90, 0.50, 0.26), uDuskAmount);
        col += specCol * spec * mix(0.45, 0.12, uNightAmount);

        float viewDist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * viewDist * viewDist);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 0.90);
      }
    `,
  });
}

export function createSakuraPetalMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uWindStrength: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWindStrength;
      varying float vShade;

      void main() {
        vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float seed = fract(sin(dot(instPos.xz, vec2(12.9898, 78.233))) * 43758.5453);

        // Gentle falling loop inside Sakura district
        float fallSpan = 16.0;
        float t = uTime * (0.65 + seed * 0.45);
        float yDrop = mod(t * 1.15 + seed * fallSpan, fallSpan);

        // Flutter rotation
        float ang = t * 2.2 + seed * 6.2831;
        vec3 local = position;
        float c = cos(ang);
        float s = sin(ang);
        local.xz = vec2(local.x * c - local.z * s, local.x * s + local.z * c);
        local.xy = vec2(local.x * c - local.y * s * 0.5, local.x * s * 0.5 + local.y * c);

        vec4 worldPos = instanceMatrix * vec4(local, 1.0);
        worldPos.y += (fallSpan * 0.5 - yDrop);
        worldPos.x += sin(t * 1.4 + seed * 12.0) * 2.4 * uWindStrength;
        worldPos.z += cos(t * 1.1 + seed * 8.0) * 1.8 * uWindStrength;

        vShade = 0.78 + 0.22 * sin(ang);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vShade;
      void main() {
        vec3 col = mix(vec3(1.0, 0.72, 0.82), vec3(1.0, 0.91, 0.95), vShade);
        gl_FragColor = vec4(col, 0.88);
      }
    `,
  });
}

export function createWhiteDoveMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uNightAmount: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying float vLit;

      void main() {
        vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float phase = fract(sin(dot(instPos.xz, vec2(27.1, 61.7))) * 9143.2) * 6.2831;
        vec3 p = position;

        // Wing tip flap proportional to |p.x|
        float wingSpan = abs(p.x);
        if (wingSpan > 0.08) {
          p.y += sin(uTime * 7.5 + phase) * wingSpan * 0.55;
        }

        vec4 worldPos = instanceMatrix * vec4(p, 1.0);
        // Gentle circular soar
        float orbitAng = uTime * 0.28 + phase;
        worldPos.x += cos(orbitAng) * 18.0;
        worldPos.z += sin(orbitAng) * 14.0;
        worldPos.y += sin(uTime * 1.2 + phase) * 1.1;

        vLit = 0.85 + 0.15 * sin(uTime * 7.5 + phase);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uNightAmount;
      varying float vLit;
      void main() {
        vec3 col = mix(vec3(0.97, 0.98, 1.0), vec3(0.45, 0.52, 0.65), uNightAmount) * vLit;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Animated cascading terraced waterfall weir shader matching Reference Image 4
 * (jade-turquoise water with vertical white frothy ribbons & aerated splash).
 */
export function createWaterfallCascadeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uNightAmount: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uNightAmount;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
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
        // Organic vertical flowing water chutes (zero harsh diagonal zig-zag sine bars)
        float flowA = noise2(vec2(vUv.x * 24.0, vUv.y * 4.5 + uTime * 2.2));
        float flowB = noise2(vec2(vUv.x * 58.0 + 3.7, vUv.y * 8.5 + uTime * 3.6));
        float flowC = noise2(vec2(vUv.x * 110.0, vUv.y * 14.0 + uTime * 5.0));
        float verticalThreads = smoothstep(0.36, 0.84, flowA * 0.50 + flowB * 0.34 + flowC * 0.16);
        float crestFoam = smoothstep(0.80, 0.98, vUv.y) * 0.58;
        float splashFoam = (1.0 - smoothstep(0.0, 0.34, vUv.y)) * 0.64;
        float foam = clamp(verticalThreads * 0.64 + crestFoam + splashFoam, 0.0, 1.0);

        // Deep emerald-jade cascade base fading smoothly at side edges into mossy rock
        vec3 deepJade = mix(vec3(0.008, 0.078, 0.070), vec3(0.020, 0.155, 0.135), smoothstep(0.65, 1.0, vUv.y));
        vec3 aqua = mix(deepJade, vec3(0.014, 0.052, 0.088), uNightAmount);
        vec3 whiteFoam = mix(vec3(0.68, 0.78, 0.76), vec3(0.18, 0.28, 0.38), uNightAmount);
        vec3 col = mix(aqua, whiteFoam, foam);
        float edgeFade = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.92, 1.0, vUv.x));
        gl_FragColor = vec4(col, mix(0.84, 0.97, foam) * edgeFade);
      }
    `,
  });
}
