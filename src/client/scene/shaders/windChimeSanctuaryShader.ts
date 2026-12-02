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

/**
 * Analytical walkable terrain height h(x, z) over the 3000m × 3000m (wanderRadius 1150m)
 * Wind Chime Sanctuary — sized to comfortably host 100,000+ visitors across 5 distinct districts.
 */
export function getWindChimeSanctuaryHeight(x: number, z: number): number {
  // Base rolling pastoral undulation
  const baseHills =
    1.15 * Math.sin(x * 0.0085 + 0.4) * Math.cos(z * 0.009 - 0.3) +
    0.55 * Math.sin(x * 0.021 - z * 0.017) +
    0.25 * Math.cos(x * 0.045 + z * 0.038);

  let h = 1.45 + baseHills;

  // 1. Central Plaza & Lotus Lake at (0, 0)
  const distCenter = Math.hypot(x, z);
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
  const nsAvenueMask =
    (1.0 - smoothstep(12, 26, Math.abs(x))) *
    smoothstep(95, 130, Math.abs(z)) *
    (1.0 - smoothstep(270, 310, Math.abs(z)));
  if (nsAvenueMask > 0.001) {
    const avenueTarget = z < 0 ? mix(0.35, 5.5, smoothstep(-130, -295, z)) : mix(0.35, 1.0, smoothstep(130, 295, z));
    h = mix(h, avenueTarget, nsAvenueMask * 0.85);
  }

  const ewAvenueMask =
    (1.0 - smoothstep(12, 26, Math.abs(z + 40))) *
    smoothstep(105, 145, Math.abs(x)) *
    (1.0 - smoothstep(320, 370, Math.abs(x)));
  if (ewAvenueMask > 0.001) {
    // Keep stream crossing bridged above water rather than filling the stream channel
    const streamBridgeSuppress = streamChannelMask > 0.25 ? 0 : 1;
    const ewTarget = x > 0 ? mix(0.35, 2.2, smoothstep(120, 360, x)) : mix(0.35, 1.5, smoothstep(-120, -360, x));
    h = mix(h, ewTarget, ewAvenueMask * 0.85 * streamBridgeSuppress);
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

        // Crisp azure spring sky matching Reference Image 1 (saturated blue down near horizon, soft horizon haze only at base)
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
        // High-frequency botanical grass blade & moss texture variation (zero smooth smear)
        float nMacro = terrainFbm(xz * 0.085);
        float nMid = terrainFbm(xz * 0.55);
        float nMicro = (smoothNoise(xz * 3.8) - 0.5) * 0.12 + (smoothNoise(xz * 9.5) - 0.5) * 0.06;
        float grassVar = (nMacro - 0.5) * 0.14 + (nMid - 0.5) * 0.10 + nMicro;

        // Pastoral sunlit spring grass base
        vec3 col = vec3(0.22, 0.49, 0.18) + vec3(grassVar * 0.75, grassVar, grassVar * 0.45);

        // Bamboo Forest district (-460, -40): deep lush emerald mossy forest floor
        float bambooDist = length(xz - vec2(-460.0, -40.0));
        float bambooMask = 1.0 - smoothstep(180.0, 290.0, bambooDist);
        vec3 bambooFloor = vec3(0.12, 0.34, 0.14) + vec3(grassVar * 0.55, grassVar * 0.85, grassVar * 0.35);
        col = mix(col, bambooFloor, bambooMask);

        // Cherry Blossom Garden (+460, -40): clean organic velvety spring turf (no grid polka-dots; 3D petals sit on grass)
        float sakuraDist = length(xz - vec2(460.0, -40.0));
        float sakuraMask = 1.0 - smoothstep(160.0, 270.0, sakuraDist);
        float grassBlade = (smoothNoise(xz * 6.5) - 0.5) * 0.08 + (smoothNoise(xz * 17.0) - 0.5) * 0.05;
        vec3 sakuraGrass = vec3(0.18, 0.45, 0.16) + vec3(grassVar * 0.65 + grassBlade, grassVar * 0.9 + grassBlade, grassVar * 0.4);
        col = mix(col, sakuraGrass, sakuraMask);

        // Grand Serenity Park (0, +460): lush vibrant meadow lawn
        float parkDist = length(xz - vec2(0.0, 460.0));
        float parkMask = 1.0 - smoothstep(180.0, 290.0, parkDist);
        col = mix(col, vec3(0.20, 0.53, 0.19) + grassVar * 0.85, parkMask);

        // Temple / Pagoda District (0, -420): warm ashlar sandstone courtyard
        float templeDist = length(xz - vec2(0.0, -420.0));
        float templeFlagstone = 1.0 - smoothstep(75.0, 125.0, templeDist);
        vec2 tileUv = abs(fract(xz * 0.42) - 0.5);
        float tileEdge = smoothstep(0.45, 0.49, max(tileUv.x, tileUv.y));
        float slabTint = (smoothNoise(floor(xz * 0.42)) - 0.5) * 0.07;
        vec3 templeStone = mix(vec3(0.71, 0.65, 0.56) + slabTint + nMicro * 0.35, vec3(0.48, 0.43, 0.37), tileEdge * 0.52);
        col = mix(col, templeStone, templeFlagstone);

        // Central Stone Plaza (0, 0) & ceremonial avenues
        float plazaMask = 1.0 - smoothstep(46.0, 68.0, r);
        float nsRoad = (1.0 - smoothstep(6.5, 11.0, abs(xz.x))) * smoothstep(32.0, 50.0, abs(xz.y)) * (1.0 - smoothstep(370.0, 430.0, abs(xz.y)));
        float ewRoad = (1.0 - smoothstep(6.5, 11.0, abs(xz.y + 40.0))) * smoothstep(45.0, 75.0, abs(xz.x)) * (1.0 - smoothstep(390.0, 445.0, abs(xz.x)));
        float stoneMask = clamp(max(plazaMask, max(nsRoad, ewRoad)), 0.0, 1.0);
        vec3 stoneCol = mix(vec3(0.75, 0.72, 0.66) + slabTint + nMicro * 0.3, vec3(0.54, 0.51, 0.47), tileEdge * 0.45);
        col = mix(col, stoneCol, stoneMask);

        // Outer mountain ridges & rocky steep slopes
        float slope = 1.0 - clamp(vWorldNormal.y, 0.0, 1.0);
        float rockMask = clamp(smoothstep(0.16, 0.42, slope) + smoothstep(14.0, 38.0, vWorldPos.y) * 0.75, 0.0, 1.0);
        col = mix(col, vec3(0.36, 0.42, 0.44), rockMask * 0.72);

        // Smooth natural shoreline: damp mossy emerald-earth along bamboo stream, warm sand around open lakes
        float shoreMask = 1.0 - smoothstep(-0.3, 0.72, vWorldPos.y);
        vec3 shoreTint = mix(vec3(0.56, 0.52, 0.42), vec3(0.14, 0.30, 0.14) + grassVar * 0.4, bambooMask);
        col = mix(col, shoreTint, shoreMask * 0.82);

        // Directional + Hemisphere lighting
        vec3 sunDir = normalize(uSunDir);
        float ndotl = max(dot(normalize(vWorldNormal), sunDir), 0.0);
        vec3 sunLight = mix(vec3(1.0, 0.96, 0.88), vec3(1.0, 0.66, 0.42), uDuskAmount);
        sunLight = mix(sunLight, vec3(0.32, 0.44, 0.68), uNightAmount);

        vec3 ambient = mix(vec3(0.46, 0.54, 0.58), vec3(0.36, 0.28, 0.36), uDuskAmount);
        ambient = mix(ambient, vec3(0.10, 0.14, 0.22), uNightAmount);

        vec3 lit = col * (ambient + sunLight * ndotl * mix(0.85, 0.28, uNightAmount));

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
      uniform float uNightAmount;
      uniform float uDuskAmount;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz;
        float w1 = sin(p.x * 0.55 + uTime * 1.6) * cos(p.y * 0.48 - uTime * 1.25);
        float w2 = sin((p.x - p.y) * 1.15 + uTime * 2.4);
        float w3 = cos(p.x * 1.8 - p.y * 1.5 - uTime * 1.9);
        float shimmer = smoothstep(0.35, 0.95, w1 * 0.45 + w2 * 0.35 + w3 * 0.2);

        // Rich emerald-jade turquoise stream with reflective sunlit sky glints
        vec3 deepWater = mix(vec3(0.03, 0.31, 0.37), vec3(0.14, 0.30, 0.42), uDuskAmount);
        deepWater = mix(deepWater, vec3(0.02, 0.07, 0.14), uNightAmount);

        vec3 skyGlint = mix(vec3(0.40, 0.84, 0.86), vec3(0.95, 0.72, 0.56), uDuskAmount);
        skyGlint = mix(skyGlint, vec3(0.20, 0.35, 0.52), uNightAmount);

        vec3 col = mix(deepWater, skyGlint, shimmer * 0.52);
        float viewDist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * viewDist * viewDist);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 0.92);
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

      void main() {
        float flow = vUv.y * 12.0 + uTime * 4.5;
        float chute1 = pow(0.5 + 0.5 * sin(vUv.x * 136.0 + sin(flow * 1.15) * 0.9), 2.8);
        float chute2 = pow(0.5 + 0.5 * cos(vUv.x * 212.0 - flow * 2.1), 2.4);
        float verticalThreads = clamp(chute1 * 0.85 + chute2 * 0.65, 0.0, 1.0);
        float crestFoam = smoothstep(0.84, 0.98, vUv.y) * 0.68;
        float splashFoam = (1.0 - smoothstep(0.0, 0.28, vUv.y)) * 0.72;
        float foam = clamp(verticalThreads * 0.72 + crestFoam + splashFoam, 0.0, 1.0);

        vec3 wetLipShadow = mix(vec3(0.03, 0.28, 0.32), vec3(0.08, 0.50, 0.54), smoothstep(0.76, 1.0, vUv.y));
        vec3 aqua = mix(wetLipShadow, vec3(0.06, 0.22, 0.30), uNightAmount);
        vec3 whiteFoam = mix(vec3(0.94, 0.99, 1.0), vec3(0.45, 0.62, 0.72), uNightAmount);
        vec3 col = mix(aqua, whiteFoam, foam);
        gl_FragColor = vec4(col, mix(0.88, 0.99, foam));
      }
    `,
  });
}
