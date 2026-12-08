import * as THREE from 'three';

export const WIND_CHIME_WATER_LEVEL = -0.35;

/** Default Golden Hour sun direction (~13.9 deg elevation, diagonal raking golden-hour shadows). */
export const WIND_CHIME_DEFAULT_SUN_DIR = new THREE.Vector3(-0.56, 0.24, -0.79).normalize();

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
 * Wind Chime Sanctuary — sculpted garden topography with central Hero Sakura island,
 * mirror koi pond, interlocking canals & 5 districts.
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

  // 1. Central Plaza & Mirror Koi Pond with Raised Hero Sakura Island at (0, -24)
  const plazaMask = 1.0 - smoothstep(105, 165, distCenter);
  h = mix(h, 0.35, plazaMask);

  // Mirror Koi Pond Basin centered around (0, -24) (outer radius ~35..41m)
  const distHeroIsland = Math.hypot(x, z + 24);
  const islandAngle = Math.atan2(z + 24, x);
  const islandContour =
    10.4 +
    0.95 * Math.sin(islandAngle * 3.0 + 0.4) +
    0.55 * Math.cos(islandAngle * 5.0 - 1.1);
  const poolMask = 1.0 - smoothstep(32, 41, distHeroIsland);
  h = mix(h, -1.28, poolMask);

  // Dry Raised Hero Sakura Island at (0, -24) with steep bank into deep pond (no flat exposed mud shelf)
  const islandMask = 1.0 - smoothstep(islandContour - 0.8, islandContour + 2.1, distHeroIsland);
  h = mix(h, 0.82, islandMask);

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
      z < 0 ? mix(0.35, 5.5, (1.0 - smoothstep(-295, -130, z))) : mix(0.35, 1.0, smoothstep(130, 295, z));
    h = mix(h, avenueTarget, nsAvenueMask * 0.85 * canalBridgeSuppress);
  }

  const ewAvenueMask =
    (1.0 - smoothstep(12, 26, Math.abs(z + 40))) *
    smoothstep(105, 145, Math.abs(x)) *
    (1.0 - smoothstep(320, 370, Math.abs(x)));
  if (ewAvenueMask > 0.001) {
    const streamBridgeSuppress = streamChannelMask > 0.25 ? 0 : 1;
    const ewTarget =
      x > 0 ? mix(0.35, 2.2, smoothstep(120, 360, x)) : mix(0.35, 1.5, (1.0 - smoothstep(-360, -120, x)));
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

/**
 * Golden Hour / Spring Day / Lantern Night procedural sky dome.
 * uMood: 0.0 = day, 1.0 = golden_sunset (default), 2.0 = lantern_night.
 */
export function createWindChimeSkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: WIND_CHIME_DEFAULT_SUN_DIR.clone() },
      uSunDirection: { value: WIND_CHIME_DEFAULT_SUN_DIR.clone() },
      uMood: { value: 1.0 },
      uNightAmount: { value: 0 },
      uDuskAmount: { value: 0 },
      uCloudCoverage: { value: 0.46 },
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
      uniform vec3 uSunDirection;
      uniform float uMood;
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
        vec3 sunDir = normalize(length(uSunDirection) > 0.01 ? uSunDirection : uSunDir);
        float y = clamp(dir.y, -0.2, 1.0);
        float yPos = clamp(y, 0.0, 1.0);
        float hBand = pow(1.0 - yPos, 3.6);

        // Mood weights: 0.0 = day, 1.0 = golden sunset (default), 2.0 = lantern night
        float nightW = clamp(max(uMood - 1.0, uNightAmount), 0.0, 1.0);
        float sunsetW = clamp(max(1.0 - abs(uMood - 1.0), uDuskAmount) * (1.0 - nightW), 0.0, 1.0);
        float dayW = clamp(1.0 - sunsetW - nightW, 0.0, 1.0);

        // 1. Spring Day sky (crisp azure -> soft misty blue)
        vec3 dayZenith = vec3(0.04, 0.24, 0.72);
        vec3 dayMid = vec3(0.18, 0.48, 0.88);
        vec3 dayHoriz = vec3(0.56, 0.78, 0.94);
        vec3 dayCol = mix(dayZenith, dayMid, (1.0 - smoothstep(0.12, 0.58, yPos)));
        dayCol = mix(dayCol, dayHoriz, hBand);

        // 2. Golden Hour sky (rich sunset apricot -> sakura rose -> deep twilight dusk indigo-azure)
        vec3 goldenZenith = vec3(0.032, 0.115, 0.36);
        vec3 goldenSakura = vec3(0.76, 0.34, 0.48);
        vec3 goldenHoriz = vec3(0.95, 0.42, 0.22);
        vec3 goldenCol = mix(goldenZenith, goldenSakura, (1.0 - smoothstep(0.10, 0.54, yPos)));
        goldenCol = mix(goldenCol, goldenHoriz, pow(1.0 - yPos, 4.2));

        // 3. Lantern Night sky (deep twilight indigo -> soft horizon glow)
        vec3 nightZenith = vec3(0.012, 0.022, 0.075);
        vec3 nightMid = vec3(0.028, 0.048, 0.135);
        vec3 nightHoriz = vec3(0.068, 0.095, 0.215);
        vec3 nightCol = mix(nightZenith, nightMid, (1.0 - smoothstep(0.12, 0.50, yPos)));
        nightCol = mix(nightCol, nightHoriz, pow(1.0 - yPos, 3.2));

        vec3 skyCol = dayCol * dayW + goldenCol * sunsetW + nightCol * nightW;

        // Sun / Moon disc & warm atmospheric scattering halo (tightened so blossoms keep crisp silhouette contrast)
        float sunDot = max(dot(dir, sunDir), 0.0);
        float sunDisc = smoothstep(0.9985, 0.9997, sunDot);
        float innerHalo = pow(sunDot, 40.0) * 0.34;
        float wideGlow = pow(sunDot, 8.5) * (0.10 * dayW + 0.16 * sunsetW + 0.06 * nightW);
        vec3 sunColor =
          vec3(1.0, 0.94, 0.78) * dayW +
          vec3(1.0, 0.56, 0.24) * sunsetW +
          vec3(0.66, 0.78, 1.0) * nightW;
        skyCol += sunColor * (wideGlow + innerHalo * (1.0 - nightW * 0.65) + sunDisc * (1.40 - nightW * 0.4));

        // Soft layered wispy clouds catching golden-pink sunset rim light
        if (y > 0.02) {
          vec2 cloudUv1 = dir.xz / (y + 0.20) * 1.35 + vec2(uTime * 0.010, uTime * 0.004);
          vec2 cloudUv2 = dir.xz / (y + 0.28) * 2.15 - vec2(uTime * 0.007, uTime * 0.003);
          float c1 = fbmClouds(cloudUv1);
          float c2 = fbmClouds(cloudUv2);
          float c = c1 * 0.65 + c2 * 0.35;
          float cloudMask = smoothstep(1.0 - uCloudCoverage * 0.62, 0.94, c) * smoothstep(0.02, 0.18, y);

          vec3 dayCloud = vec3(0.96, 0.98, 1.0);
          vec3 sunsetCloudBase = mix(vec3(0.94, 0.58, 0.62), vec3(1.0, 0.80, 0.56), pow(sunDot, 2.5));
          vec3 nightCloud = vec3(0.09, 0.12, 0.24);
          vec3 cloudCol = dayCloud * dayW + sunsetCloudBase * sunsetW + nightCloud * nightW;
          skyCol = mix(skyCol, cloudCol, cloudMask * mix(0.56, 0.28, nightW));
        }

        // Crisp twinkling starfield in Lantern Night mode
        if (nightW > 0.08 && y > 0.04) {
          vec2 starUv = floor(dir.xz / (y + 0.25) * 195.0);
          float s = hash21(starUv);
          if (s > 0.9925) {
            float twinkle = 0.55 + 0.45 * sin(uTime * 2.6 + s * 130.0);
            vec3 starTint = mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.90, 0.76), fract(s * 71.3));
            skyCol += starTint * twinkle * nightW * smoothstep(0.04, 0.28, y) * 1.15;
          }
        }

        gl_FragColor = vec4(skyCol, 1.0);
      }
    `,
  });
}

/**
 * Rich organic Japanese sanctuary terrain shader:
 * - Zero repeating square brick grids (uses irregular Voronoi tobi-ishi flagstones + mossy crevices)
 * - Concentric raked Zen gravel ripples around stone features
 * - Multi-tone sunlit moss, clover & meadow turf + fallen sakura petal carpets
 * - Mood-aware Golden Hour lighting & warm peach-sakura height + distance fog
 */
export function createWindChimeTerrainMaterial(): THREE.ShaderMaterial {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.lights,
    {
      uSunDir: { value: WIND_CHIME_DEFAULT_SUN_DIR.clone() },
      uSunDirection: { value: WIND_CHIME_DEFAULT_SUN_DIR.clone() },
      uMood: { value: 1.0 },
      uNightAmount: { value: 0 },
      uDuskAmount: { value: 0 },
      uFogColor: { value: new THREE.Color('#e0aca0') },
      uFogDensity: { value: 0.00038 },
    },
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    lights: true,
    vertexShader: /* glsl */ `
      #include <common>
      #include <shadowmap_pars_vertex>
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec3 transformedNormal = normalize(normalMatrix * normal);
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPosition.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
        #include <shadowmap_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <packing>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      uniform vec3 uSunDir;
      uniform vec3 uSunDirection;
      uniform float uMood;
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

      vec2 hash22(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.xx + p3.yz) * p3.zy);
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

      // Organic irregular Voronoi flagstones (tobi-ishi / natural ashlar — ZERO square grid!)
      vec3 voronoiFlagstone(vec2 p) {
        vec2 n = floor(p);
        vec2 f = fract(p);
        float d1 = 8.0;
        float d2 = 8.0;
        float id = 0.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = hash22(n + g);
            vec2 r = g + (0.15 + 0.70 * o) - f;
            float d = dot(r, r);
            if (d < d1) {
              d2 = d1;
              d1 = d;
              id = hash21(n + g);
            } else if (d < d2) {
              d2 = d;
            }
          }
        }
        return vec3(sqrt(d1), sqrt(d2) - sqrt(d1), id);
      }

      void main() {
        vec2 xz = vWorldPos.xz;
        float r = length(xz);

        // Mood weights: 0=day, 1=golden sunset, 2=lantern night
        float nightW = clamp(max(uMood - 1.0, uNightAmount), 0.0, 1.0);
        float sunsetW = clamp(max(1.0 - abs(uMood - 1.0), uDuskAmount) * (1.0 - nightW), 0.0, 1.0);
        float dayW = clamp(1.0 - sunsetW - nightW, 0.0, 1.0);

        // Domain warp for organic soft biome & path boundaries (zero straight polygon cuts)
        vec2 warp = vec2(terrainFbm(xz * 0.045 + 1.7) - 0.5, terrainFbm(xz * 0.045 + 23.4) - 0.5) * 6.0;
        vec2 wxz = xz + warp;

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

        // Multi-scale sunlit Japanese moss, clover & vibrant meadow turf (never dark mud or flat mint)
        float nBiome = terrainFbm(xz * 0.015 + 3.1);
        float nMacro = terrainFbm(xz * 0.072);
        float nMid = terrainFbm(xz * 0.48);
        float nMicro = (smoothNoise(xz * 3.8) - 0.5) * 0.036 + (smoothNoise(xz * 11.2) - 0.5) * 0.020;
        float grassVar = (nMacro - 0.5) * 0.042 + (nMid - 0.5) * 0.030 + nMicro;

        vec3 richMoss = vec3(0.042, 0.118, 0.038) + vec3(grassVar * 0.55, grassVar * 0.90, grassVar * 0.40);
        vec3 cloverTurf = vec3(0.075, 0.168, 0.052) + vec3(grassVar * 0.68, grassVar * 0.95, grassVar * 0.45);
        vec3 sunlitMeadow = vec3(0.115, 0.195, 0.068) + vec3(grassVar * 0.72, grassVar * 0.85, grassVar * 0.40);

        vec3 col = mix(richMoss, cloverTurf, smoothstep(0.22, 0.68, nBiome));
        col = mix(col, sunlitMeadow, smoothstep(0.55, 0.86, nMacro) * 0.55);

        // Warm Momiji autumn maple leaf-litter glints across rolling Tsukiyama mounds
        float districtCoreSuppression =
          smoothstep(130.0, 210.0, length(wxz - vec2(460.0, -40.0))) *
          smoothstep(140.0, 220.0, length(wxz - vec2(-460.0, -40.0))) *
          smoothstep(130.0, 200.0, length(wxz - vec2(0.0, -420.0))) *
          smoothstep(150.0, 230.0, length(wxz - vec2(0.0, 460.0))) *
          smoothstep(120.0, 190.0, length(wxz));
        float maplePatch = smoothstep(0.48, 0.76, terrainFbm(xz * 0.019 + vec2(17.4, -9.2)));
        float hillMask = smoothstep(1.75, 3.9, vWorldPos.y) * districtCoreSuppression;
        vec3 mapleAmber = mix(vec3(0.32, 0.085, 0.032), vec3(0.44, 0.18, 0.045), nMid);
        col = mix(col, mapleAmber + nMicro * 0.5, clamp(maplePatch * hillMask * 0.72, 0.0, 0.72));

        // Bamboo Forest district (-460, -40): serene jade moss & golden-bamboo leaf litter
        float bambooDist = length(wxz - vec2(-460.0, -40.0));
        float bambooMask = 1.0 - smoothstep(175.0, 290.0, bambooDist);
        vec3 bambooFloor = mix(vec3(0.036, 0.112, 0.040), vec3(0.115, 0.142, 0.052), smoothstep(0.55, 0.85, nMid)) + grassVar * 0.65;
        col = mix(col, bambooFloor, bambooMask);

        // Cherry Blossom Garden (+460, -40): mossy spring lawn dusted with rich sakura petal carpets
        float sakuraDist = length(wxz - vec2(460.0, -40.0));
        float sakuraMask = 1.0 - smoothstep(160.0, 285.0, sakuraDist);
        float petalDrift = smoothstep(0.36, 0.76, terrainFbm(xz * 0.068 + vec2(5.2, 11.8))) * smoothstep(0.24, 0.70, nMid);
        vec3 sakuraPetalTint = mix(vec3(0.62, 0.30, 0.38), vec3(0.84, 0.52, 0.60), nMacro);
        vec3 sakuraFloor = mix(cloverTurf, sakuraPetalTint, petalDrift * 0.68);
        col = mix(col, sakuraFloor, sakuraMask);

        // Grand Serenity Park (0, +460): warm sunlit garden moss & maple accents
        float parkDist = length(wxz - vec2(0.0, 460.0));
        float parkMask = 1.0 - smoothstep(180.0, 290.0, parkDist);
        vec3 parkLawn = mix(cloverTurf, sunlitMeadow, nMacro) + grassVar * 0.65;
        col = mix(col, parkLawn, parkMask);

        // Dense fallen sakura petal carpet around Central Hero Sakura Island (0, -24) & Forecourt Cobbles
        float distHeroIsland = length(xz - vec2(0.0, -24.0));
        float heroIslandPetals = (1.0 - smoothstep(4.5, 16.0, distHeroIsland)) * (0.45 + 0.55 * smoothstep(0.25, 0.75, nMid));
        float forecourtPetalFlecks =
          smoothstep(0.78, 0.93, smoothNoise(xz * 4.8 + vec2(1.9, 5.3))) *
          smoothstep(0.56, 0.88, smoothNoise(xz * 12.6 + vec2(7.4, -3.2)));
        float heroPlazaPetals =
          (1.0 - smoothstep(26.0, 74.0, length(wxz - vec2(0.0, 26.0)))) *
          max(smoothstep(0.46, 0.82, terrainFbm(xz * 0.16)) * 0.45, forecourtPetalFlecks * 0.95);
        float eastPathPetals = (1.0 - smoothstep(14.0, 34.0, abs(wxz.y + 40.0))) * smoothstep(60.0, 260.0, xz.x) * (1.0 - smoothstep(420.0, 520.0, xz.x));

        // Multi-scale irregular Voronoi Mikage granite flagstones (human-scale ~0.9-1.2m slabs, deep grout AO & patchy moss!)
        vec2 stoneUv = xz * 0.86;
        vec2 stoneWarp = vec2(smoothNoise(xz * 1.45) - 0.5, smoothNoise(xz * 1.45 + 9.4) - 0.5) * 0.16;
        vec2 stoneSampleP = stoneUv + stoneWarp;
        vec3 vStone = voronoiFlagstone(stoneSampleP);
        vec3 vSubStone = voronoiFlagstone(stoneSampleP * 1.85 + vec2(3.7, 8.1));
        float edgeDist = mix(vStone.y, min(vStone.y, vSubStone.y * 1.35), smoothstep(0.38, 0.78, smoothNoise(xz * 0.28 + 2.3)) * 0.48);

        // Finite-difference bevel height for crisp chiseled flagstone edge normal perturbation
        float eps = 0.036;
        float hC = smoothstep(0.016, 0.068, edgeDist) + (smoothNoise(xz * 11.5) - 0.5) * 0.11;
        float hX = smoothstep(0.016, 0.068, voronoiFlagstone(stoneSampleP + vec2(eps, 0.0)).y) + (smoothNoise((xz + vec2(eps, 0.0)) * 11.5) - 0.5) * 0.11;
        float hZ = smoothstep(0.016, 0.068, voronoiFlagstone(stoneSampleP + vec2(0.0, eps)).y) + (smoothNoise((xz + vec2(0.0, eps)) * 11.5) - 0.5) * 0.11;
        vec2 stoneGrad = vec2(hC - hX, hC - hZ) / eps;

        float creviceMask = 1.0 - smoothstep(0.014, 0.056, edgeDist);
        float bevelAO = pow(smoothstep(0.010, 0.115, edgeDist), 0.72);
        float stoneId = fract(vStone.z + vSubStone.z * 0.25);
        float stoneVar = (stoneId - 0.5) * 0.105;
        float coolWarmShift = (fract(stoneId * 17.3) - 0.5) * 0.035;
        float graniteSpeckle = (smoothNoise(xz * 14.5) - 0.5) * 0.048 + (smoothNoise(xz * 34.0) - 0.5) * 0.034;
        float hairlineCrack = smoothstep(0.91, 0.985, 1.0 - abs(smoothNoise(xz * 2.4 + stoneId * 5.0) - 0.5) * 2.0) * 0.06;
        float biotiteFleck = smoothstep(0.74, 0.92, smoothNoise(xz * 26.0 + 3.1)) * 0.055;
        float dampPatch = smoothstep(0.45, 0.78, terrainFbm(xz * 0.26 + vec2(11.3, -4.7)));
        float mossInJoint = smoothstep(0.42, 0.80, terrainFbm(xz * 0.78 + vec2(4.2, -3.1)));
        vec3 deepGroutCol = vec3(0.034, 0.031, 0.028);
        vec3 patchyMossCol = mix(vec3(0.028, 0.078, 0.028), vec3(0.065, 0.128, 0.042), smoothNoise(xz * 4.2));
        vec3 mossyCreviceCol = mix(deepGroutCol, patchyMossCol, mossInJoint * 0.78);

        // Concentric raked Zen Karesansui gravel around Temple courtyard & Hero Island edge
        float templeDist = length(wxz - vec2(0.0, -420.0));
        float templeZenMask = (1.0 - smoothstep(48.0, 118.0, templeDist)) * smoothstep(22.0, 38.0, templeDist);
        float zenRipple = 0.5 + 0.5 * sin(templeDist * 5.8 + nMacro * 2.4);
        vec3 zenGravel = mix(vec3(0.46, 0.42, 0.36), vec3(0.62, 0.57, 0.50), zenRipple) + graniteSpeckle * 0.7;
        col = mix(col, zenGravel, templeZenMask * 0.85);

        // Temple inner sanctuary irregular warm ashlar stone
        float templeInnerStone = 1.0 - smoothstep(24.0, 42.0, templeDist);
        vec3 templeSlab = vec3(0.28, 0.24, 0.19) + stoneVar + graniteSpeckle;
        col = mix(col, mix(templeSlab, mossyCreviceCol, creviceMask * 0.82), templeInnerStone);

        // Organic Flagstone Promenades, Bridge Approach Flare & Feathered Central Plaza Perimeter
        float radialFeather = (terrainFbm(xz * 0.14 + vec2(6.3, -2.9)) - 0.5) * 14.0;
        float plazaEdgeR = length(wxz) + radialFeather;
        float plazaMask = (1.0 - smoothstep(46.0, 74.0, plazaEdgeR)) * smoothstep(33.0, 41.0, distHeroIsland);
        float bridgeApproach = (1.0 - smoothstep(7.5, 13.5, abs(wxz.x))) * smoothstep(14.5, 19.0, xz.y) * (1.0 - smoothstep(48.0, 56.0, xz.y));
        float nsRoad = (1.0 - smoothstep(4.8, 9.2, abs(wxz.x))) * smoothstep(32.0, 50.0, abs(xz.y)) * (1.0 - smoothstep(930.0, 975.0, abs(xz.y))) * smoothstep(65.0, 100.0, parkDist) * smoothstep(75.0, 110.0, templeDist);
        float ewRoad = (1.0 - smoothstep(4.8, 9.2, abs(wxz.y + 40.0))) * smoothstep(45.0, 75.0, abs(xz.x)) * (1.0 - smoothstep(930.0, 975.0, abs(xz.x))) * smoothstep(50.0, 85.0, sakuraDist) * smoothstep(55.0, 95.0, bambooDist);
        float rInnerProm = length(wxz - vec2(0.0, -20.0));
        float innerRingRoad = (1.0 - smoothstep(3.2, 6.4, abs(rInnerProm - 280.0))) * districtCoreSuppression;
        float midOuterRingRoad = (1.0 - smoothstep(3.8, 7.6, abs(length(wxz) - 635.0))) * districtCoreSuppression;
        float grandOuterRingRoad = (1.0 - smoothstep(3.8, 7.6, abs(length(wxz) - 855.0))) * districtCoreSuppression;

        // Suppress flagstones across ALL analytical canals/streams & low banks
        float dryCanalSuppress = (1.0 - smoothstep(0.02, 0.16, glslCanalBank)) * smoothstep(0.08, 0.40, vWorldPos.y);
        float ringRoads = max(innerRingRoad, max(midOuterRingRoad, grandOuterRingRoad));
        float stoneMask = clamp(max(max(max(plazaMask, bridgeApproach), max(nsRoad, ewRoad)), ringRoads), 0.0, 1.0) * dryCanalSuppress;

        // Crisp weathered Mikage granite slabs with deep recessed crevice AO and selective moss seams
        float tobiIshiEdge = smoothstep(0.22, 0.72, stoneMask);
        vec3 slabHue = vec3(0.305 + coolWarmShift, 0.285, 0.258 - coolWarmShift);
        vec3 mikageSlab = (slabHue + stoneVar + graniteSpeckle - biotiteFleck - hairlineCrack) * (0.68 + 0.32 * bevelAO) * mix(1.0, 0.84, dampPatch * 0.55);
        vec3 naturalStoneCol = mix(mikageSlab, mossyCreviceCol, clamp(creviceMask * 0.92 + (1.0 - tobiIshiEdge) * 0.55, 0.0, 1.0));
        col = mix(col, naturalStoneCol, stoneMask * 0.95);

        // Apply fallen sakura petal carpets & scattered blossom flecks over moss & flagstones alike
        float totalPetals = clamp(heroIslandPetals * 0.82 + heroPlazaPetals * 0.62 + eastPathPetals * petalDrift * 0.36, 0.0, 0.84);
        col = mix(col, sakuraPetalTint, totalPetals);

        // Outer mountain ridges & rocky steep slopes
        float slope = 1.0 - clamp(vWorldNormal.y, 0.0, 1.0);
        float rockMask = clamp(smoothstep(0.18, 0.44, slope) + smoothstep(14.0, 38.0, vWorldPos.y) * 0.72, 0.0, 1.0);
        vec3 graniteCol = vec3(0.12, 0.135, 0.138) + graniteSpeckle;
        col = mix(col, graniteCol, rockMask * 0.74);

        // Pebble riverbanks, damp mossy stones & shoreline wet-stone darkening near water level (-0.35m)
        float pebbleTex = smoothNoise(xz * 3.2) * 0.5 + smoothNoise(xz * 7.6 + 4.3) * 0.5;
        vec3 pebbleBank = mix(vec3(0.10, 0.092, 0.076), vec3(0.20, 0.18, 0.145), pebbleTex);
        vec3 dampMossEdge = vec3(0.028, 0.082, 0.032) + grassVar * 0.45;
        vec3 shoreCol = mix(pebbleBank, dampMossEdge, clamp(bambooMask * 0.65 + smoothstep(0.05, 0.65, vWorldPos.y) * 0.55, 0.0, 1.0));

        float shoreBand = clamp(max(1.0 - smoothstep(-0.15, 0.68, vWorldPos.y), glslCanalBank * (1.0 - smoothstep(0.25, 0.90, vWorldPos.y))), 0.0, 1.0);
        col = mix(col, shoreCol, shoreBand * 0.84);

        // Wet-stone darkening band right along waterline (-0.42m .. +0.18m)
        float wetBand = (1.0 - smoothstep(-0.08, 0.22, vWorldPos.y)) * smoothstep(-0.65, -0.30, vWorldPos.y);
        col *= mix(1.0, 0.56, wetBand * 0.88);

        // Submerged riverbed beneath canals & mirror pond (visible softly through shallow edges)
        float submergedMask = 1.0 - smoothstep(-0.95, -0.25, vWorldPos.y);
        vec3 riverBed = mix(vec3(0.012, 0.044, 0.044), vec3(0.040, 0.082, 0.072), pebbleTex);
        col = mix(col, riverBed, submergedMask * 0.92);

        // Mood-aware Directional + Hemisphere lighting with Voronoi flagstone normal perturbation & real cast shadows
        vec3 baseN = normalize(vWorldNormal);
        float flagstoneWeight = stoneMask * (1.0 - creviceMask * 0.4) * 0.46;
        vec3 surfNormal = normalize(baseN + vec3(stoneGrad.x, 0.0, stoneGrad.y) * flagstoneWeight);
        vec3 sunDir = normalize(length(uSunDirection) > 0.01 ? uSunDirection : uSunDir);
        float ndotl = max(dot(surfNormal, sunDir), 0.0);
        float castShadow = getShadowMask();
        float sunVis = mix(0.28, 1.0, castShadow);

        vec3 sunLight =
          vec3(0.95, 0.92, 0.84) * dayW +
          vec3(1.28, 0.74, 0.38) * sunsetW +
          vec3(0.22, 0.30, 0.54) * nightW;

        vec3 ambient =
          vec3(0.36, 0.42, 0.46) * dayW +
          vec3(0.30, 0.22, 0.27) * sunsetW +
          vec3(0.06, 0.085, 0.16) * nightW;

        vec3 lit = col * (ambient + sunLight * ndotl * sunVis * mix(0.98, 0.32, nightW));

        // Subtle granite specular & wet-stone shoreline glint (modulate by castShadow + dampness!)
        vec3 viewDirSurf = normalize(cameraPosition - vWorldPos);
        vec3 halfSurf = normalize(sunDir + viewDirSurf);
        float stoneSpec = pow(max(dot(surfNormal, halfSurf), 0.0), mix(24.0, 54.0, dampPatch)) * stoneMask * (1.0 - creviceMask) * mix(0.14, 0.28, dampPatch) * castShadow;
        float wetSpec = pow(max(dot(baseN, halfSurf), 0.0), 42.0) * wetBand * 0.32 * castShadow;
        lit += sunLight * (stoneSpec + wetSpec) * (1.0 - nightW * 0.75);

        // Warm golden lantern pool bounce onto flagstones around Forecourt & Pond Tōrō lanterns at dusk & night
        if (sunsetW > 0.05 || nightW > 0.05) {
          float nearLanternPool = 0.0;
          nearLanternPool += 1.0 - smoothstep(0.6, 5.2, length(xz - vec2(-5.2, 39.5)));
          nearLanternPool += 1.0 - smoothstep(0.6, 5.2, length(xz - vec2(5.2, 39.5)));
          nearLanternPool += 1.0 - smoothstep(0.6, 4.6, length(xz - vec2(-4.2, 20.2)));
          nearLanternPool += 1.0 - smoothstep(0.6, 4.6, length(xz - vec2(4.2, 20.2)));
          nearLanternPool += 1.0 - smoothstep(0.6, 4.4, length(xz - vec2(-3.8, 16.8)));
          nearLanternPool += 1.0 - smoothstep(0.6, 4.4, length(xz - vec2(3.8, 16.8)));
          nearLanternPool += 1.0 - smoothstep(0.6, 4.6, length(xz - vec2(-4.6, 30.0)));
          nearLanternPool += 1.0 - smoothstep(0.6, 4.6, length(xz - vec2(4.6, 30.0)));
          nearLanternPool = clamp(nearLanternPool, 0.0, 1.0);
          lit += col * vec3(1.25, 0.68, 0.24) * nearLanternPool * (sunsetW * 0.42 + nightW * 0.95);
        }

        // Subtle warm golden lantern ground bounce around Central Plaza, Hero Island & Temple at Night
        if (nightW > 0.05) {
          float lanternGlow = (1.0 - smoothstep(10.0, 95.0, r)) * 0.45 + (1.0 - smoothstep(15.0, 85.0, templeDist)) * 0.55;
          lit += col * vec3(1.1, 0.62, 0.22) * lanternGlow * nightW * 0.55;
        }

        // Warm pink-gold height + exponential distance fog (calibrated so +220m aerial stays crisp & lush!)
        vec3 viewVec = vWorldPos - cameraPosition;
        float viewDist = length(viewVec);
        vec3 viewDirNorm = viewVec / max(viewDist, 0.0001);
        float horizView = 1.0 - abs(viewDirNorm.y);
        float aerialAtten = mix(0.32, 1.0, smoothstep(0.18, 0.78, horizView));

        float expFog = (1.0 - exp(-uFogDensity * uFogDensity * viewDist * viewDist)) * aerialAtten;
        float heightMist = exp(-max(vWorldPos.y + 0.8, 0.0) * 0.065) * smoothstep(85.0, 440.0, viewDist) * 0.28 * smoothstep(0.28, 0.85, horizView);
        float fogFactor = clamp(max(expFog, heightMist), 0.0, 0.84);

        vec3 moodFog =
          vec3(0.46, 0.66, 0.82) * dayW +
          vec3(0.52, 0.28, 0.26) * sunsetW +
          vec3(0.04, 0.06, 0.14) * nightW;
        vec3 finalFog = mix(moodFog, uFogColor * 0.48, 0.26);
        float sunScatter = pow(max(dot(viewDirNorm, sunDir), 0.0), 6.0);
        finalFog += vec3(0.75, 0.36, 0.16) * sunScatter * sunsetW * 0.22;

        lit = mix(lit, finalFog, fogFactor);

        gl_FragColor = vec4(lit, 1.0);
      }
    `,
  });
}

/**
 * Mirror-like Japanese garden pond & canal water shader:
 * - Fresnel sky, Golden Hour sun-path, sakura & pagoda reflection tints
 * - Depth-based emerald-jade translucency revealing shallow stones near banks
 * - Animated organic ripples, drifting sakura petal shimmer & night lantern reflections
 */
export function createWindChimeWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: WIND_CHIME_DEFAULT_SUN_DIR.clone() },
      uSunDirection: { value: WIND_CHIME_DEFAULT_SUN_DIR.clone() },
      uMood: { value: 1.0 },
      uNightAmount: { value: 0 },
      uDuskAmount: { value: 0 },
      uFogColor: { value: new THREE.Color('#f2c6b6') },
      uFogDensity: { value: 0.00046 },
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
      uniform vec3 uSunDirection;
      uniform float uMood;
      uniform float uNightAmount;
      uniform float uDuskAmount;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;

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

      float capillaryHeight(vec2 p, float t) {
        // Dual-scroll multi-octave capillary wave heightfield
        vec2 s1 = p * 0.72 + vec2(t * 0.28, t * 0.16);
        vec2 s2 = p * 1.65 + vec2(-t * 0.36, t * 0.24);
        vec2 s3 = p * 3.10 + vec2(t * 0.19, -t * 0.42);
        float swell = sin(p.x * 0.38 + p.y * 0.19 + t * 0.95) * cos(p.y * 0.34 - p.x * 0.15 - t * 0.78);
        return swell * 0.28 + (noise2(s1) - 0.5) * 0.42 + (noise2(s2) - 0.5) * 0.26 + (noise2(s3) - 0.5) * 0.14;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float nightW = clamp(max(uMood - 1.0, uNightAmount), 0.0, 1.0);
        float sunsetW = clamp(max(1.0 - abs(uMood - 1.0), uDuskAmount) * (1.0 - nightW), 0.0, 1.0);
        float dayW = clamp(1.0 - sunsetW - nightW, 0.0, 1.0);

        // Dual-scroll capillary wave normals
        float eps = 0.085;
        float hC = capillaryHeight(p, uTime);
        float hX = capillaryHeight(p + vec2(eps, 0.0), uTime);
        float hZ = capillaryHeight(p + vec2(0.0, eps), uTime);
        vec3 n = normalize(vec3((hC - hX) / eps * 0.085, 1.0, (hC - hZ) / eps * 0.085));
        float shimmer = smoothstep(0.05, 0.48, hC);

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndotv = max(dot(viewDir, n), 0.0);
        float fresnel = clamp(0.10 + 0.86 * pow(1.0 - ndotv, 3.6), 0.10, 0.92);

        // Analytical water depth across Mirror Pond, Canals, Koi Streams & South Pond
        float edgeJitter = (noise2(p * 0.44) - 0.5) * 1.8;
        vec2 islandRel = p - vec2(0.0, -24.0);
        float distIsland = length(islandRel) + edgeJitter * 0.65;
        float islandAng = atan(islandRel.y, islandRel.x);
        float islandContour = 10.4 + 0.95 * sin(islandAng * 3.0 + 0.4) + 0.55 * cos(islandAng * 5.0 - 1.1);
        float pondDepth = smoothstep(islandContour - 0.4, islandContour + 3.2, distIsland) * (1.0 - smoothstep(31.5, 39.0, distIsland));

        float thetaInner = atan(p.y + 20.0, p.x);
        float targetInner = 215.0 + 16.0 * sin(4.0 * thetaInner + 0.35) + 8.0 * cos(8.0 * thetaInner - 0.5);
        float innerCanalDepth = 1.0 - smoothstep(9.5, 16.0, abs(length(p - vec2(0.0, -20.0)) - targetInner) + edgeJitter * 0.6);

        float thetaOuter = atan(p.y, p.x);
        float targetOuter = 740.0 + 28.0 * sin(4.0 * thetaOuter - 0.3) + 14.0 * cos(8.0 * thetaOuter + 0.4);
        float outerCanalDepth = 1.0 - smoothstep(12.5, 20.5, abs(length(p) - targetOuter) + edgeJitter * 0.6);

        float diagDepth = 0.0;
        for (int k = 0; k < 4; k++) {
          float phi = 0.78539816 + float(k) * 1.5707963;
          float cosP = cos(phi);
          float sinP = sin(phi);
          float along = p.x * cosP + p.y * sinP;
          float perp = -p.x * sinP + p.y * cosP;
          float meander = 28.0 * sin(along * 0.014 + float(k) * 1.57);
          float lenMask = smoothstep(195.0, 222.0, along) * (1.0 - smoothstep(885.0, 945.0, along));
          float dDiag = abs(perp - meander) + edgeJitter * 0.5;
          diagDepth = max(diagDepth, (1.0 - smoothstep(8.5, 15.0, dDiag)) * lenMask);
        }

        float bambooStreamX = -460.0 + sin(p.y * 0.015) * 28.0;
        float bambooDepth = (1.0 - smoothstep(11.0, 22.0, abs(p.x - bambooStreamX) + edgeJitter * 0.6)) * (1.0 - smoothstep(170.0, 255.0, abs(p.y + 40.0)));
        float southPondDepth = 1.0 - smoothstep(20.0, 31.0, length(p - vec2(0.0, 535.0)) + edgeJitter * 0.6);

        // Keep elevated terraced bamboo waterfall pools opaque enough (y > -0.1)
        float elevatedPool = smoothstep(-0.20, 0.05, vWorldPos.y);
        float waterDepth = clamp(max(max(pondDepth, max(innerCanalDepth, outerCanalDepth)), max(max(diagDepth, bambooDepth), max(southPondDepth, elevatedPool))), 0.0, 1.0);
        float shallowMask = 1.0 - smoothstep(0.08, 0.65, waterDepth);

        // Deep emerald-jade -> translucent turquoise-jade shallows
        vec3 deepJade =
          vec3(0.004, 0.058, 0.054) * dayW +
          vec3(0.005, 0.052, 0.052) * sunsetW +
          vec3(0.003, 0.015, 0.038) * nightW;

        vec3 shallowJade =
          vec3(0.016, 0.165, 0.142) * dayW +
          vec3(0.020, 0.145, 0.125) * sunsetW +
          vec3(0.008, 0.038, 0.062) * nightW;

        float pebbleCaustic = noise2(p * 2.8 + vec2(hC * 0.45));
        vec3 waterBase = mix(deepJade, shallowJade + pebbleCaustic * 0.024, clamp(shallowMask * 0.78 + shimmer * 0.22, 0.0, 1.0));

        // Crisp Reflected Sky Dome + Sun Halo along reflected ray R
        vec3 sunDir = normalize(length(uSunDirection) > 0.01 ? uSunDirection : uSunDir);
        vec3 reflDir = reflect(-viewDir, n);
        reflDir.y = max(abs(reflDir.y), 0.02);
        float ry = clamp(reflDir.y, 0.0, 1.0);
        float rSunDot = max(dot(normalize(reflDir), sunDir), 0.0);

        vec3 reflDay = mix(vec3(0.14, 0.38, 0.68), vec3(0.46, 0.68, 0.86), pow(1.0 - ry, 2.6));
        vec3 reflSunset = mix(vec3(0.065, 0.135, 0.34), vec3(0.56, 0.28, 0.38), (1.0 - smoothstep(0.08, 0.42, ry)));
        reflSunset = mix(reflSunset, vec3(0.72, 0.34, 0.22), pow(1.0 - ry, 4.0));
        vec3 reflNight = mix(vec3(0.02, 0.035, 0.095), vec3(0.075, 0.105, 0.22), pow(1.0 - ry, 2.6));
        vec3 skyReflect = reflDay * dayW + reflSunset * sunsetW + reflNight * nightW;
        skyReflect += mix(vec3(1.0, 0.90, 0.74), vec3(1.0, 0.56, 0.28), sunsetW) * pow(rSunDot, 22.0) * (1.0 - nightW * 0.75) * 0.32;

        // Hero Sakura blossom canopy & Vermilion Taiko-bashi bridge mirror reflections on pond surface
        float sakuraReflBand = (1.0 - smoothstep(10.5, 29.0, length(islandRel + n.xz * 2.5))) * (0.45 + 0.55 * noise2(p * 0.52 + uTime * 0.14));
        vec3 sakuraReflTint = mix(vec3(0.78, 0.44, 0.58), vec3(0.24, 0.12, 0.22), nightW);
        skyReflect = mix(skyReflect, sakuraReflTint, sakuraReflBand * 0.48);

        float bridgeReflMask = (1.0 - smoothstep(2.4, 5.2, abs(p.x + n.x * 2.2))) * smoothstep(-15.0, -9.0, p.y) * (1.0 - smoothstep(12.0, 18.0, p.y));
        vec3 bridgeReflTint = mix(vec3(0.68, 0.16, 0.12), vec3(0.22, 0.06, 0.05), nightW);
        skyReflect = mix(skyReflect, bridgeReflTint, bridgeReflMask * 0.46);

        // Warm golden lantern reflection ribbons dancing on pond ripples (sunset & night)
        float lanternGlowPond = (1.0 - smoothstep(32.0, 44.0, distIsland)) * smoothstep(0.46, 0.86, noise2(p * 0.30 + vec2(0.0, hC * 0.8)));
        skyReflect += vec3(1.0, 0.66, 0.24) * lanternGlowPond * (sunsetW * 0.68 + nightW * 0.98);

        float reflWeight = clamp(0.14 + fresnel * 0.44, 0.14, 0.58);
        vec3 col = mix(waterBase, skyReflect, reflWeight);

        // Crisp sun specular sparkle path across capillary ripples
        vec3 halfVec = normalize(sunDir + viewDir);
        float specTight = pow(max(dot(n, halfVec), 0.0), 180.0);
        float specBroad = pow(max(dot(n, halfVec), 0.0), 28.0);
        vec3 specCol =
          vec3(0.95, 0.92, 0.82) * dayW +
          vec3(1.0, 0.64, 0.30) * sunsetW +
          vec3(0.55, 0.68, 0.95) * nightW;
        col += specCol * (specTight * 0.95 + specBroad * 0.18 * sunsetW);

        // Subtle shoreline & stepping-stone meniscus foam shimmer
        float meniscusBand = smoothstep(0.015, 0.065, waterDepth) * (1.0 - smoothstep(0.065, 0.18, waterDepth));
        float meniscusNoise = smoothstep(0.32, 0.78, noise2(p * 3.8 + vec2(uTime * 0.22, -uTime * 0.16)));
        float stepStoneRing = smoothstep(23.8, 25.2, distIsland) * (1.0 - smoothstep(26.2, 27.6, distIsland)) * smoothstep(0.55, 0.88, sin(islandAng * 24.0)) * 0.5;
        vec3 foamTint = mix(vec3(0.84, 0.90, 0.88), vec3(0.28, 0.34, 0.44), nightW);
        col = mix(col, foamTint, clamp((meniscusBand * meniscusNoise * 0.42 + stepStoneRing * 0.25) * pondDepth, 0.0, 0.48));

        // Subtle drifting sakura petals on water surface near Central Pond
        vec2 petalUv = p * 1.45 + vec2(uTime * 0.18, -uTime * 0.12);
        float petalSpot = smoothstep(0.88, 0.96, noise2(petalUv)) * smoothstep(0.72, 0.94, noise2(petalUv * 2.9 + 4.1));
        float pondZone = 1.0 - smoothstep(32.0, 110.0, distIsland);
        col = mix(col, mix(vec3(0.82, 0.50, 0.58), vec3(0.32, 0.22, 0.32), nightW), petalSpot * pondZone * 0.55);

        // Nighttime golden lantern reflection pools dancing on glassy midnight jade water
        if (nightW > 0.08) {
          float lanternPool = smoothstep(0.56, 0.90, noise2(p * 0.16 + vec2(0.0, hC * 0.65))) * (0.55 + 0.45 * shimmer);
          col += vec3(0.92, 0.48, 0.14) * lanternPool * nightW * 0.52;
        }

        // Gentle distance fog (attenuated from high aerial views so canals stay vivid emerald-jade!)
        vec3 viewVec = vWorldPos - cameraPosition;
        float viewDist = length(viewVec);
        float horizView = 1.0 - abs(viewVec.y / max(viewDist, 0.0001));
        float fogFactor = (1.0 - exp(-uFogDensity * uFogDensity * viewDist * viewDist)) * mix(0.28, 0.9, smoothstep(0.18, 0.78, horizView));
        vec3 waterFog =
          vec3(0.46, 0.66, 0.82) * dayW +
          vec3(0.56, 0.30, 0.25) * sunsetW +
          vec3(0.04, 0.06, 0.14) * nightW;
        col = mix(col, waterFog, clamp(fogFactor, 0.0, 0.78));

        // Depth-feathered alpha: 0 at shore (zero polygon cut!), 0.62..0.88 across pond so mirror sky & Koi both read!
        float shoreFeather = smoothstep(0.0, 0.24, waterDepth);
        float alpha = mix(0.58, 0.88, clamp(waterDepth * 0.65 + fresnel * 0.35, 0.0, 1.0)) * shoreFeather;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Swirling sakura petals GPU particle shader (notched petal alpha cutout + Golden Hour backlighting).
 */
export function createSakuraPetalMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uWindStrength: { value: 1.0 },
      uMood: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWindStrength;
      varying float vShade;
      varying float vTint;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float seed = fract(sin(dot(instPos.xz, vec2(12.9898, 78.233))) * 43758.5453);

        // Gentle falling & swirling breeze loop
        float fallSpan = 18.0;
        float t = uTime * (0.58 + seed * 0.42);
        float yDrop = mod(t * 1.05 + seed * fallSpan, fallSpan);

        // Flutter rotation
        float ang = t * 2.4 + seed * 6.2831;
        vec3 local = position;
        float c = cos(ang);
        float s = sin(ang);
        local.xz = vec2(local.x * c - local.z * s, local.x * s + local.z * c);
        local.xy = vec2(local.x * c - local.y * s * 0.55, local.x * s * 0.55 + local.y * c);

        vec4 worldPos = instanceMatrix * vec4(local, 1.0);
        worldPos.y += (fallSpan * 0.5 - yDrop);
        worldPos.x += sin(t * 1.35 + seed * 12.0) * 3.2 * uWindStrength;
        worldPos.z += cos(t * 1.05 + seed * 8.0) * 2.4 * uWindStrength;

        vShade = 0.76 + 0.24 * sin(ang);
        vTint = seed;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uMood;
      varying float vShade;
      varying float vTint;
      varying vec2 vUv;
      void main() {
        // Carve crisp notched sakura petal silhouette (eliminates white rectangle quads!)
        vec2 p = vUv * 2.0 - 1.0;
        float y = p.y * 1.05;
        float widthCurve = 0.85 * sqrt(max(0.0, 1.0 - y * y)) * smoothstep(-1.02, -0.35, y);
        float notch = 1.0 - 0.36 * exp(-p.x * p.x * 14.0) * smoothstep(0.25, 0.92, y);
        if (abs(p.x) > widthCurve * notch || y > 0.92 || y < -0.95) discard;

        float nightW = clamp(uMood - 1.0, 0.0, 1.0);
        float sunsetW = clamp(1.0 - abs(uMood - 1.0), 0.0, 1.0);
        vec3 paleBlush = vec3(1.0, 0.90, 0.94);
        vec3 sakuraPink = vec3(1.0, 0.66, 0.78);
        vec3 deepRose = vec3(0.95, 0.45, 0.60);
        vec3 baseCol = mix(mix(sakuraPink, paleBlush, vTint), deepRose, smoothstep(0.75, 1.0, vTint));
        // Soft rose gradient at petal base
        baseCol = mix(baseCol * vec3(0.95, 0.72, 0.80), baseCol, smoothstep(-0.85, 0.25, y));
        // Golden hour warm backlight rim
        baseCol = mix(baseCol, baseCol * vec3(1.12, 0.95, 0.88), sunsetW * 0.65);
        baseCol = mix(baseCol, baseCol * vec3(0.55, 0.60, 0.82), nightW);
        gl_FragColor = vec4(baseCol * vShade, 0.88);
      }
    `,
  });
}

/**
 * Volumetric additive God-Ray sunbeam material filtering through Hero Sakura & Bamboo Grove.
 */
export function createGodRayMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uMood: { value: 1.0 },
      uColor: { value: new THREE.Color('#ffd49a') },
      uOpacity: { value: 0.22 },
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
      uniform float uMood;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        float nightFade = 1.0 - smoothstep(1.25, 1.85, uMood);
        float sunsetBoost = 0.68 + 0.52 * clamp(1.0 - abs(uMood - 1.0), 0.0, 1.0);

        // Smooth cylindrical beam falloff + soft vertical fade
        float horizFade = pow(sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265), 2.4);
        float vertFade = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.12, 1.0, vUv.y));
        float streak = 0.72 + 0.28 * sin(vUv.x * 19.0 + uTime * 0.35) * cos(vUv.y * 7.0 - uTime * 0.45);

        float alpha = horizFade * vertFade * streak * uOpacity * sunsetBoost * nightFade;
        vec3 col = mix(vec3(1.0, 0.96, 0.86), uColor, clamp(uMood, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Glowing nighttime & twilight firefly orb shader (GPU instanced drift + asynchronous pulse).
 */
export function createFireflyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uMood: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vPulse;

      void main() {
        vUv = uv;
        vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float seed = fract(sin(dot(instPos.xz, vec2(41.3, 93.7))) * 14321.9);
        float phase = seed * 6.28318;

        // Organic hovering flight path
        vec3 worldCenter = instPos;
        worldCenter.x += sin(uTime * (0.45 + seed * 0.35) + phase) * 2.1;
        worldCenter.y += sin(uTime * (0.85 + seed * 0.5) + phase * 1.7) * 0.75;
        worldCenter.z += cos(uTime * (0.52 + seed * 0.3) + phase * 1.3) * 2.1;

        // Camera-facing billboard quad
        vec4 mvCenter = viewMatrix * vec4(worldCenter, 1.0);
        float size = 0.24 + 0.14 * seed;
        mvCenter.xy += position.xy * size;
        gl_Position = projectionMatrix * mvCenter;

        vPulse = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(uTime * (2.2 + seed * 1.8) + phase * 3.0), 2.2);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uMood;
      varying vec2 vUv;
      varying float vPulse;

      void main() {
        // Subtle warm glow at Golden Hour twilight, radiant in Lantern Night (uMood = 2.0)
        float moodVis = smoothstep(0.65, 1.85, uMood);
        float dist = length(vUv - vec2(0.5)) * 2.0;
        float glow = exp(-dist * dist * 4.5) * (1.0 - smoothstep(0.2, 1.0, dist));
        vec3 col = mix(vec3(1.0, 0.88, 0.42), vec3(0.82, 1.0, 0.52), vPulse);
        gl_FragColor = vec4(col, glow * vPulse * moodVis * 0.95);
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
 * Animated cascading terraced waterfall weir shader
 * (deep emerald-jade cascades with organic silky whitewater chutes & misty splash).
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
