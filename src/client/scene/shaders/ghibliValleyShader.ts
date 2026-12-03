import * as THREE from 'three';
import { CLOUD_SHADOW_GLSL } from './volumetricCloudShader';

export const GHIBLI_SEA_LEVEL = -1.85;

/**
 * Analytical coastline curve z = coastZ(x) separating the walkable hillside from the turquoise bay.
 */
export function getCoastlineZ(x: number): number {
  return -31.0 + Math.sin(x * 0.028) * 3.2;
}

/**
 * Winding cobblestone village road centerline x = roadX(z).
 */
export function getGhibliRoadCenterX(z: number): number {
  return Math.sin(z * 0.068 + 0.5) * 4.2;
}

/**
 * Terraced hillside rill stream centerline x = rillX(z).
 * Routed cleanly east of the Windmill Bakery (12.5, -10.5) and west of eastern cottages (>= 5.9m clearance).
 */
export function getGhibliRillCenterX(z: number): number {
  return 19.2 - 6.8 * Math.tanh((z + 3.0) * 0.085) + Math.sin(z * 0.12) * 0.7;
}

/**
 * Continuous analytical terrain height function h(x, z) for Space 6 "Thế giới Ghibli".
 * Evaluates a sunlit walkable coastal hillside, terraced town knoll, Spirit Camphor hillock,
 * western lighthouse headland cape, hillside rill channel, and coastal shelf in O(1) time.
 */
export function getGhibliValleyHeight(x: number, z: number): number {
  const coastZ = getCoastlineZ(x);
  const distInland = z - coastZ;

  // Drop beneath sea level only offshore beyond the stone seawall (distInland < -1.2)
  const shelfDrop = -5.1 / (1.0 + Math.exp((distInland + 2.8) * 0.92));

  // Gentle coastal hill rising southward (+Z) from seaside promenade (~1.7m) up to scenic ridge (~7.8m)
  const hillRise = 3.85 * Math.tanh((z + 6.0) * 0.028) + 3.15;

  // Rolling sunlit meadow undulations across the expanded 440m valley
  const roll =
    0.85 * Math.cos(0.036 * x) * Math.cos(0.032 * z) +
    0.42 * Math.sin(0.055 * x + 0.35) +
    0.28 * Math.cos(0.048 * z - 0.45);

  // Spirit Camphor Knoll crowning the left hillside overlooking the village & bay
  const dxT = x + 16.5;
  const dzT = z + 10.5;
  const camphorKnoll = 1.85 * Math.exp(-(dxT * dxT + dzT * dzT) / 145.0);

  // Western Headland Cape Promontory at (-62, -26) supporting the Headland Lighthouse & Cliff Overlook
  const dxCape = x + 62.0;
  const dzCape = z + 26.0;
  const westernCape = 2.45 * Math.exp(-(dxCape * dxCape + dzCape * dzCape) / 260.0);

  // Gentle headland drop far beyond |x| > 79 on the coastal half so bay wraps cleanly around the cape
  const sideExcess = Math.max(0, x * x - 6241);
  const northCoastMask = z < 18 ? Math.min(1, (18 - z) / 28) : 0;
  const capeDrop = -0.00045 * sideExcess * northCoastMask;

  // Sculpted brook valley channel & uphill rocky spring pond for the terraced hillside rill
  let rillCarve = 0.0;
  if (z >= -30.5 && z <= 32.0) {
    const rx = getGhibliRillCenterX(z);
    const dr = Math.abs(x - rx);
    if (dr < 5.6) {
      const spanFade =
        Math.min(1.0, Math.max(0.0, (z + 30.5) / 2.2)) *
        Math.min(1.0, Math.max(0.0, (31.5 - z) / 3.8));
      rillCarve = -0.92 * Math.exp(-(dr * dr) / 6.2) * spanFade;
    }
  }
  // Natural spring-head pond basin at the upper end of the east creek (z ≈ 27.5)
  const springX = getGhibliRillCenterX(27.5);
  const dxS = x - springX;
  const dzS = z - 27.5;
  const springDistSq = dxS * dxS + dzS * dzS * 1.15;
  if (springDistSq < 36.0) {
    rillCarve = Math.min(rillCarve, -1.08 * Math.exp(-springDistSq / 12.5));
  }

  return Math.max(-5.5, hillRise + roll + camphorKnoll + westernCape + shelfDrop + capeDrop + rillCarve);
}

/**
 * Evaluates analytical terrain surface normal via central finite differences in O(1) time.
 */
export function getGhibliValleyNormal(
  x: number,
  z: number,
  target = new THREE.Vector3()
): THREE.Vector3 {
  const eps = 0.08;
  const dhdx = (getGhibliValleyHeight(x + eps, z) - getGhibliValleyHeight(x - eps, z)) / (2 * eps);
  const dhdz = (getGhibliValleyHeight(x, z + eps) - getGhibliValleyHeight(x, z - eps)) / (2 * eps);
  return target.set(-dhdx, 1.0, -dhdz).normalize();
}

/**
 * Sky dome shader for "Thế giới Ghibli" (calibrated in linear RGB for CinematicPipeline + OutputPass).
 */
export function createGhibliSkyMaterial(customUniforms?: Partial<{
  topColor: string | THREE.Color;
  bottomColor: string | THREE.Color;
  horizonColor: string | THREE.Color;
  sunDirection: [number, number, number] | THREE.Vector3;
}>): THREE.ShaderMaterial {
  let sunDir: THREE.Vector3;
  if (customUniforms?.sunDirection instanceof THREE.Vector3) {
    sunDir = customUniforms.sunDirection.clone().normalize();
  } else if (Array.isArray(customUniforms?.sunDirection)) {
    sunDir = new THREE.Vector3(
      customUniforms.sunDirection[0],
      customUniforms.sunDirection[1],
      customUniforms.sunDirection[2]
    ).normalize();
  } else {
    sunDir = new THREE.Vector3(54, 38, 30).normalize();
  }

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uTopColor: {
        value: customUniforms?.topColor instanceof THREE.Color
          ? customUniforms.topColor
          : new THREE.Color(customUniforms?.topColor ?? '#083b96')
      },
      uBottomColor: {
        value: customUniforms?.bottomColor instanceof THREE.Color
          ? customUniforms.bottomColor
          : new THREE.Color(customUniforms?.bottomColor ?? '#1e6fd6')
      },
      uHorizonColor: {
        value: customUniforms?.horizonColor instanceof THREE.Color
          ? customUniforms.horizonColor
          : new THREE.Color(customUniforms?.horizonColor ?? '#f4cfa0')
      },
      uSunDirection: { value: sunDir }
    },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDirection;
      void main() {
        vWorldDirection = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uBottomColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDirection;

      varying vec3 vWorldDirection;

      float sHash3(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float sNoise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(sHash3(i + vec3(0,0,0)), sHash3(i + vec3(1,0,0)), f.x),
              mix(sHash3(i + vec3(0,1,0)), sHash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(sHash3(i + vec3(0,0,1)), sHash3(i + vec3(1,0,1)), f.x),
              mix(sHash3(i + vec3(0,1,1)), sHash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float sFbm3(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * sNoise3(p);
          p = p * 2.03 + vec3(6.7, 10.3, 5.1);
          a *= 0.5;
        }
        return v;
      }

      // Towering horizon Ghibli cumulus density field along view azimuth & elevation (crisp volumetric edges, zero outer halo ring)
      float evalHorizonCumulus(float az, float elev, float t) {
        // Distinct giant sculpted cumulus tower clusters separated by deep cerulean sky windows
        float drift = t * 0.0045;
        float towerBank = sin(az * 3.0 + 0.85 - drift * 0.4) * 0.46
                        + cos(az * 4.0 - 1.15 - drift * 0.6) * 0.38
                        + sin(az * 7.0 + 2.35 - drift * 0.9) * 0.26;
        // Sharp tower tops with deep clear-sky valleys between clusters (no monotonous flat wall)
        float clusterMask = smoothstep(-0.14, 0.54, towerBank);
        float topProfile = 0.042 + 0.28 * clusterMask;
        float baseProfile = 0.020 + 0.012 * sin(az * 5.0 + 0.4);

        vec3 p = vec3(az * 3.1 - drift, elev * 7.8, cos(az) * 2.2);
        float warp = sFbm3(p * 1.35 + vec3(0.0, 1.3, 0.0));
        float billows = sFbm3(p * 2.85 + vec3(warp * 1.55, warp * 1.15, -warp * 0.85));
        float cauliRidge = 1.0 - abs(sNoise3(p * 5.4 + vec3(warp * 0.8)) * 2.0 - 1.0);
        float microPuff = sFbm3(p * 7.6 - vec3(drift * 1.5, 0.0, 0.0));

        float domeShape = billows * 0.56 + cauliRidge * 0.28 + microPuff * 0.16;
        float envTop = 1.0 - smoothstep(topProfile - 0.075, topProfile + 0.015, elev + (domeShape - 0.5) * 0.14);
        float envBot = smoothstep(baseProfile - 0.008, baseProfile + 0.028, elev);
        float shape = domeShape * envTop * envBot;
        return smoothstep(0.24, 0.38, shape);
      }

      void main() {
        vec3 dir = normalize(vWorldDirection);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 sunDir = normalize(uSunDirection);
        float sunDot = max(dot(dir, sunDir), 0.0);

        // Smooth C2-continuous cerulean zenith -> cobalt azure -> warm golden-hour horizon (zero concentric banding)
        vec3 zenithBlue = uTopColor;
        vec3 midAzure = uBottomColor;
        vec3 horizonGold = uHorizonColor;
        float skyMixLow = smoothstep(0.0, 0.30, pow(h, 0.72));
        float skyMixHigh = smoothstep(0.12, 0.86, h);
        vec3 sky = mix(horizonGold, midAzure, skyMixLow);
        sky = mix(sky, zenithBlue, skyMixHigh);

        // Warm golden-hour Rayleigh/Mie horizon glow tight to the sun azimuth
        float horizonBand = exp(-abs(dir.y) * 8.5);
        vec2 dirXZ = normalize(vec2(dir.x, dir.z) + vec2(1e-4));
        vec2 sunXZ = normalize(vec2(sunDir.x, sunDir.z) + vec2(1e-4));
        float sunAzimuth = pow(max(dot(dirXZ, sunXZ) * 0.5 + 0.5, 0.0), 2.4);
        sky += vec3(1.0, 0.72, 0.34) * horizonBand * (0.05 + 0.28 * sunAzimuth);

        // Towering sunlit Ghibli cumulus banks rising along the distant coastal horizon (warm gold-cream tops, soft azure depth)
        if (h > 0.015 && h < 0.44) {
          float az = atan(dir.x, -dir.z);
          float cDensity = evalHorizonCumulus(az, h, uTime);
          if (cDensity > 0.005) {
            float sunAz = atan(sunDir.x, -sunDir.z);
            float dAz = clamp(sin(sunAz - az), -1.0, 1.0) * 0.055;
            float dEl = clamp(sunDir.y, 0.1, 0.8) * 0.036;
            float cShadowTap = evalHorizonCumulus(az + dAz, h + dEl, uTime);
            float billowTex = sFbm3(vec3(az * 6.5, h * 18.0, cos(az) * 3.0));
            // Keep outer cloud edges luminous (no dark-blue outer ring artifact) while shading dense lower bellies
            float interiorWeight = smoothstep(0.18, 0.78, cDensity);
            float selfOcclusion = max(0.0, cShadowTap - cDensity) * interiorWeight;
            float billowShade = clamp(
              0.38 + 0.58 * smoothstep(0.03, 0.23, h) + (billowTex - 0.5) * 0.34 - selfOcclusion * 1.25,
              0.0,
              1.0
            );
            float sunForward = pow(clamp(sunDot, 0.0, 1.0), 3.0);

            vec3 cloudBelly = mix(vec3(0.40, 0.56, 0.80), vec3(0.54, 0.64, 0.82), sunAzimuth * 0.5);
            vec3 cloudMid = mix(vec3(0.74, 0.84, 0.94), vec3(0.92, 0.88, 0.84), sunAzimuth * 0.45);
            vec3 cloudLit = mix(vec3(1.04, 0.95, 0.80), vec3(1.12, 0.94, 0.70), sunAzimuth * 0.55);
            vec3 cloudCol = mix(cloudBelly, cloudMid, smoothstep(0.18, 0.54, billowShade));
            cloudCol = mix(cloudCol, cloudLit, smoothstep(0.50, 0.84, billowShade));
            cloudCol += vec3(1.0, 0.84, 0.52) * sunForward * (1.0 - cDensity * 0.45) * 0.38;

            float distHorizonBlend = smoothstep(0.015, 0.058, h);
            float cleanAlpha = smoothstep(0.08, 0.72, cDensity) * distHorizonBlend;
            sky = mix(sky, cloudCol, cleanAlpha * 0.96);
          }
        }

        // Crisp high-altitude sunlit cirrus wisps
        if (h > 0.14) {
          float planeT = 1.0 / max(h, 0.14);
          vec2 skyXZ = dir.xz * min(planeT, 7.5);
          vec2 cloudUv = skyXZ * 0.62 + vec2(uTime * 0.005, -uTime * 0.003);

          float nBase = sFbm3(vec3(cloudUv * 0.95, 1.3));
          float nWisp = sNoise3(vec3(cloudUv * 4.2 - vec2(uTime * 0.009, 0.0), 4.1));
          float wispDensity = nBase * 0.62 + nWisp * 0.38;
          float horizonFade = smoothstep(0.14, 0.30, h) * (1.0 - smoothstep(0.68, 0.96, h));
          float wispAlpha = smoothstep(0.62, 0.86, wispDensity) * horizonFade * 0.18;
          vec3 wispCol = mix(vec3(0.92, 0.90, 0.86), vec3(1.06, 0.96, 0.82), 0.65 + 0.35 * pow(sunDot, 2.0));
          sky = mix(sky, wispCol, wispAlpha);
        }

        // Crisp golden solar disc & warm atmospheric corona
        float sunDisc = smoothstep(0.9982, 0.9994, sunDot) * 1.85;
        float sunCorona = pow(sunDot, 48.0) * 0.48 + pow(sunDot, 8.0) * 0.14;
        sky += vec3(1.0, 0.84, 0.56) * (sunDisc + sunCorona);

        if (dir.y < 0.0) {
          sky = mix(sky, horizonGold * 0.78, smoothstep(0.0, -0.24, dir.y));
        }

        // Subtle high-frequency dithering eliminates 8-bit concentric sky-dome banding
        float dither = (sHash3(dir * 317.0) - 0.5) * (1.5 / 255.0);
        sky = max(sky + dither, vec3(0.0));

        gl_FragColor = vec4(sky, 1.0);
      }
    `
  });
}

/**
 * Linear-calibrated 3-tone Ghibli cumulus tower shader (fog-safe & seam-free).
 */
export function createGhibliValleyCloudMaterial(customUniforms?: Partial<{
  sunDirection: [number, number, number] | THREE.Vector3;
  cloudSpeed: number;
}>): THREE.ShaderMaterial {
  let sunDir: THREE.Vector3;
  if (customUniforms?.sunDirection instanceof THREE.Vector3) {
    sunDir = customUniforms.sunDirection.clone().normalize();
  } else if (Array.isArray(customUniforms?.sunDirection)) {
    sunDir = new THREE.Vector3(
      customUniforms.sunDirection[0],
      customUniforms.sunDirection[1],
      customUniforms.sunDirection[2]
    ).normalize();
  } else {
    sunDir = new THREE.Vector3(48, 66, 36).normalize();
  }

  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0.0 },
      uSunDirection: { value: sunDir },
      uCloudSpeed: { value: customUniforms?.cloudSpeed ?? 0.65 },
      uTopColor: { value: new THREE.Color('#fbfbfa') },
      uMidColor: { value: new THREE.Color('#cde0f5') },
      uShadowColor: { value: new THREE.Color('#82a3cf') },
      uRimColor: { value: new THREE.Color('#fffdf6') }
    }
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    side: THREE.FrontSide,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>

      uniform float uTime;
      uniform float uCloudSpeed;

      varying vec3 vNormal;
      varying vec3 vWorldPosition;

      void main() {
        vNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);

        float t = uTime * uCloudSpeed;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        // Continuous world-space billowing displacement (never along raw normal so intersecting puffs stay seam-free!)
        float puffWave =
          sin(worldPos.x * 0.065 + worldPos.y * 0.075 + t * 0.25) * 1.35 +
          cos(worldPos.z * 0.072 - worldPos.x * 0.045 - t * 0.20) * 1.15;
        worldPos.y += puffWave;
        worldPos.x += sin(t * 0.045) * 4.5 + cos(worldPos.y * 0.09) * 0.65;
        worldPos.z += cos(t * 0.035) * 2.2;
        vWorldPosition = worldPos.xyz;

        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>

      uniform float uTime;
      uniform vec3 uSunDirection;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uShadowColor;
      uniform vec3 uRimColor;

      varying vec3 vNormal;
      varying vec3 vWorldPosition;

      float cHash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float cNoise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(cHash(i + vec3(0,0,0)), cHash(i + vec3(1,0,0)), f.x),
              mix(cHash(i + vec3(0,1,0)), cHash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(cHash(i + vec3(0,0,1)), cHash(i + vec3(1,0,1)), f.x),
              mix(cHash(i + vec3(0,1,1)), cHash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float cFbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * cNoise(p);
          p = p * 2.05 + vec3(11.3, 7.1, 5.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 rawN = normalize(vNormal);
        vec3 L = normalize(uSunDirection);
        vec3 V = normalize(cameraPosition - vWorldPosition);
        // Pure continuous upward/sunward volumetric normal eliminates all sphere-intersection seams
        vec3 baseN = normalize(mix(rawN, normalize(vec3(0.08, 0.90, 0.22)), 0.92));

        vec3 samplePos = vWorldPosition * 0.022 + vec3(uTime * 0.007, 0.0, -uTime * 0.005);
        float warp = cFbm(samplePos * 0.78);
        vec3 warpedPos = samplePos + vec3(warp * 1.65, warp * 0.85, -warp * 1.1);
        float puffMacro = cFbm(warpedPos);
        float puffMid = cFbm(vWorldPosition * 0.052 + vec3(warp * 0.8, -uTime * 0.006, 0.0));
        float puffMicro = cFbm(vWorldPosition * 0.11 - vec3(uTime * 0.014, 0.0, 0.0));
        float puffDetail = (puffMacro - 0.48) * 0.56 + (puffMid - 0.50) * 0.30 + (puffMicro - 0.50) * 0.14;

        // Continuous 3D FBM normal perturbation sculpts fluffy cumulus billows without mesh seams
        float eps = 1.6;
        float nDx = cFbm(warpedPos + vec3(eps * 0.022, 0.0, 0.0)) - puffMacro;
        float nDy = cFbm(warpedPos + vec3(0.0, eps * 0.022, 0.0)) - puffMacro;
        float nDz = cFbm(warpedPos + vec3(0.0, 0.0, eps * 0.022)) - puffMacro;
        vec3 N = normalize(baseN + vec3(-nDx, -nDy, -nDz) * 2.25);

        float altitudeLight = clamp((vWorldPosition.y - 16.0) / 68.0, 0.0, 1.0);
        float NdotL = dot(N, L) * 0.5 + 0.5;
        float shade = mix(NdotL, 0.28 + altitudeLight * 0.72, 0.56) + puffDetail * 0.85;

        float band1 = smoothstep(0.16, 0.52, shade);
        float band2 = smoothstep(0.46, 0.82, shade);

        vec3 col = mix(uShadowColor, uMidColor, band1);
        col = mix(col, uTopColor, band2);

        // Soft cool cerulean bounce on shaded undersides
        col = mix(col, vec3(0.44, 0.62, 0.86), (1.0 - band1) * (1.0 - altitudeLight) * 0.30);

        // Anisotropic forward Mie scattering ("silver lining")
        float NdotV = max(dot(N, V), 0.0);
        float cosTheta = dot(-V, L);
        float mie = pow(clamp(cosTheta * 0.5 + 0.5, 0.0, 1.0), 3.6);
        float rim = pow(1.0 - NdotV, 2.6) * (0.28 + 0.52 * mie);
        col = mix(col, uRimColor, clamp(rim * 0.44 + mie * 0.14 * band2, 0.0, 0.44));

        // Soft base horizon atmosphere blend
        float baseHaze = smoothstep(26.0, 6.0, vWorldPosition.y);
        col = mix(col, vec3(0.60, 0.80, 0.95), baseHaze * 0.25);

        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `
  });
}

/**
 * Analytical CPU-side twin of the Gerstner swell field used by `createGhibliOceanWaterMaterial`
 * so sailboats heave, pitch, and roll synchronously on the coastal bay swells.
 */
export function getGhibliOceanWaveState(
  x: number,
  z: number,
  time: number
): { y: number; slopeX: number; slopeZ: number } {
  const safeX = Number.isFinite(x) ? x : 0;
  const safeZ = Number.isFinite(z) ? z : 0;
  const safeT = Number.isFinite(time) ? time : 0;

  const coastZ = getCoastlineZ(safeX);
  const distOffshore = Math.max(0, coastZ - safeZ);
  const shoreT = Math.max(0, Math.min(1, distOffshore / 4.5));
  const shoreMask = shoreT * shoreT * (3 - 2 * shoreT);
  const distR = Math.hypot(safeX, safeZ);
  const farT = Math.max(0, Math.min(1, (distR - 140) / 180));
  const farMask = 1 - farT * farT * (3 - 2 * farT);
  const env = shoreMask * farMask;

  // 4 directional Gerstner waves matching vertexShader
  const waves: ReadonlyArray<[number, number, number, number, number]> = [
    [0.14, 0.99, 0.24, 0.24, 1.75],
    [-0.36, 0.93, 0.38, 0.14, 2.15],
    [0.52, 0.85, 0.56, 0.08, 2.55],
    [-0.18, 0.98, 0.88, 0.045, 3.1]
  ];

  let y = 0;
  let slopeX = 0;
  let slopeZ = 0;
  for (let i = 0; i < waves.length; i++) {
    const [dx, dz, k, amp, spd] = waves[i];
    const len = Math.hypot(dx, dz) || 1;
    const nx = dx / len;
    const nz = dz / len;
    const phase = (safeX * nx + safeZ * nz) * k - safeT * spd;
    const a = amp * env;
    y += a * Math.sin(phase);
    const dCos = a * k * Math.cos(phase);
    slopeX += nx * dCos;
    slopeZ += nz * dCos;
  }

  return { y, slopeX, slopeZ };
}

/**
 * Sparkling Turquoise Coastal Bay shader (`GhibliOceanWater`) with rolling 3D Gerstner swells,
 * rhythmic white shoreline surf foam, backlit emerald SSS, and sunlit diamond sparkles.
 */
export function createGhibliOceanWaterMaterial(customUniforms?: Partial<{
  sunDirection: [number, number, number] | THREE.Vector3;
  cloudCoverage: number;
}>): THREE.ShaderMaterial {
  let sunDir: THREE.Vector3;
  if (customUniforms?.sunDirection instanceof THREE.Vector3) {
    sunDir = customUniforms.sunDirection.clone().normalize();
  } else if (Array.isArray(customUniforms?.sunDirection)) {
    sunDir = new THREE.Vector3(
      customUniforms.sunDirection[0],
      customUniforms.sunDirection[1],
      customUniforms.sunDirection[2]
    ).normalize();
  } else {
    sunDir = new THREE.Vector3(48, 66, 36).normalize();
  }

  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0.0 },
      uSunDirection: { value: sunDir },
      uCloudCoverage: { value: customUniforms?.cloudCoverage ?? 0.62 },
      uAudioTreble: { value: 0.0 }
    }
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    side: THREE.FrontSide,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;

      varying vec3 vWorldPosition;
      varying float vWaveElevation;
      varying float vCrestFactor;

      vec3 evalGerstnerWave(vec2 pos, vec2 dir, float k, float amp, float spd, float steepness, inout float crestAccum) {
        vec2 d = normalize(dir);
        float phase = dot(pos, d) * k - uTime * spd;
        float s = sin(phase);
        float c = cos(phase);
        float q = steepness / max(k * amp, 0.001);
        crestAccum += max(0.0, s) * amp;
        return vec3(d.x * q * amp * c, amp * s, d.y * q * amp * c);
      }

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vec2 p = worldPos.xz;

        float coastZ = -31.0 + sin(p.x * 0.028) * 3.2;
        float distOffshore = max(0.0, coastZ - p.y);
        float shoreAtten = smoothstep(0.0, 4.5, distOffshore);
        float farAtten = 1.0 - smoothstep(140.0, 320.0, length(p));
        float env = shoreAtten * farAtten;

        float crestAccum = 0.0;
        vec3 disp = vec3(0.0);
        disp += evalGerstnerWave(p, vec2(0.14, 0.99), 0.24, 0.24 * env, 1.75, 0.42, crestAccum);
        disp += evalGerstnerWave(p, vec2(-0.36, 0.93), 0.38, 0.14 * env, 2.15, 0.36, crestAccum);
        disp += evalGerstnerWave(p, vec2(0.52, 0.85), 0.56, 0.08 * env, 2.55, 0.30, crestAccum);
        disp += evalGerstnerWave(p, vec2(-0.18, 0.98), 0.88, 0.045 * env, 3.10, 0.25, crestAccum);

        worldPos.xyz += disp;

        vWorldPosition = worldPos.xyz;
        vWaveElevation = disp.y;
        vCrestFactor = clamp(crestAccum * 2.4, 0.0, 1.0);

        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>

      uniform float uTime;
      uniform vec3 uSunDirection;
      uniform float uCloudCoverage;
      uniform float uAudioTreble;

      varying vec3 vWorldPosition;
      varying float vWaveElevation;
      varying float vCrestFactor;

      ${CLOUD_SHADOW_GLSL}

      float wHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 41.23);
        return fract(p.x * p.y);
      }

      float wNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(wHash(i), wHash(i + vec2(1.0, 0.0)), u.x),
          mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float wFbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * wNoise(p);
          p = rot * p * 2.07 + vec2(13.7, 29.1);
          a *= 0.5;
        }
        return v;
      }

      float waveHeight(vec2 p, float t, float detailAtten) {
        // Multi-scale non-aligned rotated octaves + wind-streak slicks (eliminates repetitive ocean tiling)
        float warpA = (wFbm(p * 0.014 + vec2(t * 0.02, -t * 0.015)) - 0.5) * 7.5;
        float warpB = (wFbm(p * 0.043 + vec2(-t * 0.03, t * 0.025)) - 0.5) * 3.8;
        vec2 wp = p + vec2(warpA + warpB * 0.6, warpA * 0.78 - warpB * 0.5);
        float swellA = sin(dot(wp, normalize(vec2(0.14, 0.99))) * 0.20 - t * 1.75) * 0.21;
        float swellB = sin(dot(wp, normalize(vec2(-0.46, 0.89))) * 0.33 - t * 2.15) * 0.13;
        float swellC = sin(dot(wp, normalize(vec2(0.61, 0.79))) * 0.47 - t * 2.55) * 0.08;
        vec2 rotP1 = mat2(0.866, 0.5, -0.5, 0.866) * p;
        vec2 rotP2 = mat2(0.6, -0.8, 0.8, 0.6) * p;
        float chop1 = (wFbm(rotP1 * 0.13 + vec2(t * 0.22, t * 0.34)) - 0.5) * 0.74;
        float chop2 = (wFbm(rotP2 * 0.39 + vec2(-t * 0.30, t * 0.44)) - 0.5) * 0.38 * (0.22 + 0.78 * detailAtten);
        float cap = (wNoise(p * 1.55 + vec2(t * 0.52, -t * 0.40)) - 0.5) * 0.18 * detailAtten;
        return swellA + swellB + swellC + chop1 + chop2 + cap;
      }

      // Real-time reflected sky, cumulus cloud, and golden sun evaluation along R = reflect(-V, waveN)
      vec3 sampleReflectedSky(vec3 rDir, vec3 sunDir, float t) {
        vec3 d = normalize(vec3(rDir.x, max(rDir.y, 0.008), rDir.z));
        float h = clamp(d.y, 0.0, 1.0);
        vec3 zenith = vec3(0.045, 0.22, 0.56);
        vec3 midSky = vec3(0.16, 0.48, 0.82);
        vec3 horGlow = vec3(0.94, 0.78, 0.58);
        vec3 col = mix(horGlow, midSky, smoothstep(0.0, 0.22, h));
        col = mix(col, zenith, smoothstep(0.18, 0.84, h));

        float sunAz = pow(max(dot(normalize(d.xz + 1e-4), normalize(sunDir.xz + 1e-4)) * 0.5 + 0.5, 0.0), 2.4);
        col += vec3(0.95, 0.68, 0.38) * exp(-h * 5.2) * (0.04 + 0.18 * sunAz);

        // Reflected sunlit cumulus towers & drifting overhead clouds
        vec2 reflUv = d.xz / max(h + 0.12, 0.12) * 0.62 + vec2(-t * 0.005, t * 0.003);
        float cMask = smoothstep(0.46, 0.72, wFbm(reflUv * 1.15));
        float cShade = smoothstep(0.28, 0.74, wFbm(reflUv * 1.15 + normalize(sunDir.xz + 1e-4) * 0.08));
        vec3 cloudCol = mix(vec3(0.36, 0.52, 0.76), vec3(1.0, 0.94, 0.82), cShade);
        float cloudVis = smoothstep(0.02, 0.12, h) * (1.0 - smoothstep(0.42, 0.78, h));
        col = mix(col, cloudCol, cMask * cloudVis * 0.82);
        return col;
      }

      void main() {
        vec2 p = vWorldPosition.xz;
        vec3 L = normalize(uSunDirection);
        vec3 V = normalize(cameraPosition - vWorldPosition);
        float camDist = length(cameraPosition - vWorldPosition);

        // Analytical coastline, viaduct, and distant bay island coordinates
        float coastZ = -31.0 + sin(p.x * 0.028) * 3.2;
        float distOffshore = max(0.0, coastZ - p.y);
        float viaductZ = coastZ - 7.2;
        float distToViaduct = abs(p.y - viaductZ);

        // Smooth distance attenuation prevents horizon shimmer/aliasing
        float nearAtten = 1.0 - smoothstep(32.0, 210.0, camDist);
        float microAtten = 1.0 - smoothstep(18.0, 115.0, camDist);

        // Finite-difference multi-octave normal-mapped ocean surface
        float eps = mix(0.54, 0.18, nearAtten);
        float hC = waveHeight(p, uTime, microAtten);
        float hX = waveHeight(p + vec2(eps, 0.0), uTime, microAtten);
        float hZ = waveHeight(p + vec2(0.0, eps), uTime, microAtten);
        float normalStrength = mix(0.36, 0.92, nearAtten);
        vec3 waveN = normalize(vec3((hC - hX) / eps * normalStrength, 1.0, (hC - hZ) / eps * normalStrength));

        // Overhead drifting cloud shadow factor synced with VolumetricCloudDome
        float cloudSun = mix(1.0, sampleCloudShadowAtXZ(p.x, p.y, uTime, uCloudCoverage, 0.65), 0.36);

        // Rich coastal turquoise-emerald shallow absorption -> deep sapphire bay with broad organic current bands
        float currentPatch = wFbm(p * 0.011 + vec2(2.4, -1.7)) * 0.65 + wFbm(vec2(p.x * 0.024, p.y * 0.008) - vec2(1.2, 3.1)) * 0.35;
        vec3 shallowEmerald = vec3(0.024, 0.39, 0.40);
        vec3 midTurquoise = mix(vec3(0.010, 0.23, 0.38), vec3(0.018, 0.30, 0.45), currentPatch);
        vec3 deepOceanTeal = mix(vec3(0.007, 0.11, 0.26), vec3(0.013, 0.17, 0.35), currentPatch);

        float depthMix1 = smoothstep(0.0, 24.0, distOffshore);
        float depthMix2 = smoothstep(24.0, 105.0, distOffshore);
        vec3 waterBody = mix(shallowEmerald, midTurquoise, depthMix1);
        waterBody = mix(waterBody, deepOceanTeal, depthMix2);

        // Emerald-turquoise subsurface scattering (SSS) glowing through backlit wave crests
        float crestLift = smoothstep(-0.04, 0.68, hC * 0.55 + vWaveElevation * 2.4 + vCrestFactor * 0.42);
        vec3 sssDir = normalize(L - waveN * 0.55);
        float sssView = pow(max(dot(V, -sssDir), 0.0), 2.2);
        float sssGlow = crestLift * (0.32 + 0.68 * sssView) * (1.0 - depthMix2 * 0.45);
        waterBody += vec3(0.032, 0.46, 0.42) * sssGlow * 0.72 * cloudSun;

        // Shallow seabed caustic shimmer near the seawall
        float caustic = smoothstep(0.52, 0.84, wNoise(p * 0.58 + vec2(uTime * 0.26, -uTime * 0.20)));
        waterBody += vec3(0.03, 0.20, 0.17) * caustic * (1.0 - depthMix1) * nearAtten * cloudSun;

        // Real-time Schlick Fresnel reflection of sky, clouds, and coastal island silhouettes
        float NdotV = max(dot(waveN, V), 0.0);
        float fresnel = 0.02 + 0.98 * pow(1.0 - NdotV, 5.0);
        vec3 R = reflect(-V, waveN);
        vec3 skyReflect = sampleReflectedSky(R, L, uTime);

        // Subtle island & viaduct reflection shadow cues on grazing water
        float dIsl1 = length((p - vec2(-165.0, -225.0)) / vec2(74.0, 36.0));
        float dIsl2 = length((p - vec2(-24.0, -260.0)) / vec2(66.0, 32.0));
        float dIsl3 = length((p - vec2(158.0, -232.0)) / vec2(78.0, 38.0));
        float minIsl = min(dIsl1, min(dIsl2, dIsl3));
        float islandReflShadow = (1.0 - smoothstep(0.95, 1.85, minIsl)) * smoothstep(0.82, 1.0, minIsl);
        skyReflect = mix(skyReflect, vec3(0.06, 0.14, 0.20), islandReflShadow * 0.52);

        vec3 waterCol = mix(waterBody * mix(0.76, 1.04, cloudSun), skyReflect, clamp(fresnel * 0.78, 0.04, 0.72));

        // Organic domain-warped shoreline surf foam & island reef spray (NO horizontal stripe bars!)
        float foamWarp = (wFbm(p * 0.16 + vec2(uTime * 0.08, -uTime * 0.06)) - 0.5) * 3.4;
        float foamTex = wFbm(p * 0.72 + vec2(uTime * 0.22, uTime * 0.30));
        float foamFine = wNoise(p * 2.6 - vec2(uTime * 0.42, -uTime * 0.34));
        float lacyFoam = smoothstep(0.32, 0.68, foamTex * 0.68 + foamFine * 0.32);

        float seawallMask = 1.0 - smoothstep(58.0, 84.0, abs(p.x));
        float warpedOffshore = max(0.0, distOffshore + foamWarp * 0.55);
        float surfWave1 = sin(warpedOffshore * 1.15 + uTime * 2.2 + foamTex * 2.6);
        float surfBand = smoothstep(6.2, 0.35, warpedOffshore) * smoothstep(0.34, 0.88, surfWave1 * 0.5 + 0.5 + lacyFoam * 0.26);
        float boulderWake = smoothstep(4.2, 0.35, warpedOffshore) * smoothstep(0.42, 0.78, wNoise(p * 0.68 + vec2(0.0, uTime * 0.28)));
        float shoreFoam = max(surfBand * 0.85, boulderWake * (0.48 + 0.52 * lacyFoam)) * seawallMask;
        float baseFoamEdge = smoothstep(1.65, 0.10, distOffshore) * (0.72 + 0.28 * lacyFoam) * seawallMask;

        // Viaduct pier wake & distant island reef surf lines
        float viaductFoam = smoothstep(2.1, 0.35, distToViaduct + foamWarp * 0.22) * smoothstep(0.38, 0.78, foamTex + 0.18) * 0.72;
        float islandSurf = (1.0 - smoothstep(0.88, 1.32, minIsl)) * smoothstep(0.66, 0.95, minIsl)
                         * (0.58 + 0.42 * sin(minIsl * 22.0 - uTime * 2.0 + foamTex * 3.2))
                         * smoothstep(0.24, 0.68, lacyFoam + 0.28);

        // Subtle organic crest whitecaps only on genuinely steep swell peaks
        float waveBreak = smoothstep(0.48, 0.88, vCrestFactor + (hC - 0.28) * 0.55)
                        * smoothstep(0.44, 0.78, lacyFoam) * smoothstep(2.5, 16.0, distOffshore) * nearAtten * 0.42;

        float totalFoam = clamp(
          max(
            max(shoreFoam, baseFoamEdge),
            max(max(viaductFoam, islandSurf * 0.90), waveBreak)
          ),
          0.0,
          1.0
        );
        vec3 foamColor = mix(vec3(0.84, 0.90, 0.95), vec3(1.0, 0.95, 0.86), max(dot(waveN, L), 0.0)) * mix(0.84, 1.0, cloudSun);
        waterCol = mix(waterCol, foamColor, totalFoam * 0.88);

        // Crisp golden-hour sun specular glitter path & shimmering capillary diamond facets
        vec3 H = normalize(L + V);
        float NdotH = max(dot(waveN, H), 0.0);
        float sunSpec = pow(NdotH, 220.0) * 2.4 + pow(NdotH, 36.0) * 0.24;
        float g1 = wNoise(p * 1.55 + vec2(uTime * 0.88, -uTime * 0.58));
        float g2 = wNoise(p * 2.55 - vec2(uTime * 0.68, uTime * 0.50));
        float sparkle = smoothstep(0.78, 0.95, g1) * smoothstep(0.75, 0.94, g2) * nearAtten;
        float sunCone = pow(clamp(dot(vec3(0.0, 1.0, 0.0), H), 0.0, 1.0), 3.4);
        float glintBoost = 1.0 + clamp(uAudioTreble, 0.0, 1.5) * 0.25;
        waterCol += vec3(1.32, 1.08, 0.76) * (sunSpec + sparkle * (0.30 + 1.45 * sunCone)) * glintBoost * cloudSun * (1.0 - totalFoam * 0.78);

        gl_FragColor = vec4(waterCol, 1.0);
        #include <fog_fragment>
      }
    `
  });
}

/**
 * Crystal-clear refractive/Fresnel hillside brook & mountain hot-spring water shader
 * (transparent over 3D stony riverbed & submerged cobbles, with sunlit caustics & sky reflection).
 */
export function createGhibliHillsideBrookMaterial(
  sunDirection: THREE.Vector3
): THREE.ShaderMaterial {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0.0 },
      uSunDirection: { value: sunDirection.clone().normalize() }
    }
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vWorldPosition;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>

      uniform float uTime;
      uniform vec3 uSunDirection;

      varying vec3 vWorldPosition;
      varying vec2 vUv;

      float bHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 41.23);
        return fract(p.x * p.y);
      }

      float bNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(bHash(i), bHash(i + vec2(1.0, 0.0)), u.x),
          mix(bHash(i + vec2(0.0, 1.0)), bHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 p = vWorldPosition.xz;
        vec3 L = normalize(uSunDirection);
        vec3 V = normalize(cameraPosition - vWorldPosition);

        float flow = uTime * 1.15;
        float r1 = bNoise(vec2(p.x * 2.6 + sin(p.y * 0.7) * 0.4, p.y * 2.1 + flow));
        float r2 = bNoise(vec2(p.x * 5.4 - flow * 0.18, p.y * 4.6 + flow * 1.25));
        float ripple = r1 * 0.58 + r2 * 0.42;

        float eps = 0.07;
        float rx = bNoise(vec2((p.x + eps) * 3.2, p.y * 2.4 + flow)) - r1;
        float rz = bNoise(vec2(p.x * 3.2, (p.y + eps) * 2.4 + flow)) - r1;
        vec3 N = normalize(vec3(-rx * 2.6, 1.0, -rz * 2.6));

        // Mineral jade-emerald depth tint (crystal-clear & translucent so 3D stony riverbed & cobbles shine through)
        vec3 shallowClear = vec3(0.055, 0.22, 0.20);
        vec3 mineralJade = vec3(0.022, 0.16, 0.18);
        vec3 col = mix(shallowClear, mineralJade, 0.30 + ripple * 0.55);

        // Animated underwater caustic web shimmer dancing over submerged riverbed stones
        float caustic1 = bNoise(p * 4.2 + vec2(uTime * 0.55, -uTime * 0.42));
        float caustic2 = bNoise(p * 5.8 - vec2(uTime * 0.45, uTime * 0.62));
        float caustic = smoothstep(0.58, 0.90, 1.0 - abs(caustic1 - caustic2) * 2.3);
        col += vec3(0.32, 0.40, 0.26) * caustic * 0.62;

        // Realistic Schlick Fresnel sky + warm golden-hour cloud reflection at grazing angles
        float NdotV = max(dot(N, V), 0.0);
        float fresnel = 0.04 + 0.96 * pow(1.0 - NdotV, 4.0);
        vec3 R = reflect(-V, N);
        vec3 skyRefl = mix(vec3(0.18, 0.46, 0.80), vec3(0.98, 0.90, 0.74), clamp(R.y * 0.45 + 0.35, 0.0, 1.0));
        col = mix(col, skyRefl, fresnel * 0.74);

        // Crisp riffle foam wisps & sunlit diamond sparkles
        float riffle = smoothstep(0.78, 0.93, ripple) * 0.24;
        col = mix(col, vec3(0.94, 0.97, 0.98), riffle);

        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 160.0) * 2.1;
        col += vec3(1.0, 0.92, 0.74) * spec;

        // Crystal clarity looking down onto submerged cobbles; crisp sky reflection at grazing angles
        float alpha = clamp(0.18 + fresnel * 0.56 + riffle * 0.4 + clamp(spec * 0.35, 0.0, 0.35), 0.16, 0.84);
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `
  });
}

/**
 * Hillside meadow, cobblestone village road & seawall promenade shader (linear RGB calibrated).
 */
export function createGhibliValleyTerrainMaterial(
  sunDirection: THREE.Vector3,
  windDirection: THREE.Vector2,
  windSpeed: number,
  gustiness: number,
  detailTex: THREE.DataTexture
): THREE.ShaderMaterial {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    THREE.UniformsLib.lights,
    {
      uTime: { value: 0.0 },
      uSunDirection: { value: sunDirection.clone().normalize() },
      uWindDirection: { value: windDirection.clone().normalize() },
      uWindSpeed: { value: windSpeed },
      uGustiness: { value: gustiness },
      uCloudCoverage: { value: 0.44 }
    }
  ]);
  uniforms.uDetailTex = { value: detailTex };

  return new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    lights: true,
    vertexColors: true,
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      #include <shadowmap_pars_vertex>
      varying vec3 vWorldPosition;
      varying vec3 vWorldNormal;
      varying vec3 vVertexColor;

      void main() {
        #ifdef USE_COLOR
        vVertexColor = color;
        #else
        vVertexColor = vec3(0.14, 0.42, 0.08);
        #endif

        vec3 transformedNormal = normalize(normalMatrix * normal);
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);

        vec4 mvPosition = viewMatrix * worldPosition;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
        #include <shadowmap_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <packing>
      #include <fog_pars_fragment>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>

      uniform float uTime;
      uniform vec3 uSunDirection;
      uniform vec2 uWindDirection;
      uniform float uWindSpeed;
      uniform float uGustiness;
      uniform float uCloudCoverage;
      uniform sampler2D uDetailTex;

      varying vec3 vWorldPosition;
      varying vec3 vWorldNormal;
      varying vec3 vVertexColor;

      ${CLOUD_SHADOW_GLSL}

      float tHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 41.23);
        return fract(p.x * p.y);
      }

      float tNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(tHash(i), tHash(i + vec2(1.0, 0.0)), u.x),
          mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      // Multi-octave organic FBM for natural gravel, sandy loam & clover verge blending (zero Voronoi cells)
      float tFbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * tNoise(p);
          p = rot * p * 2.04 + vec2(11.3, 23.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 p = vWorldPosition.xz;
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunDirection);
        vec2 windDir = normalize(uWindDirection);
        vec2 perpDir = vec2(-windDir.y, windDir.x);

        float camDist = length(cameraPosition - vWorldPosition);
        float nearDetail = 1.0 - smoothstep(28.0, 96.0, camDist);

        // Decode procedural sRGB DataTexture into linear RGB modulation + high-frequency micro-turf fibers
        vec3 texA = pow(max(texture2D(uDetailTex, p * 0.42).rgb, vec3(0.0)), vec3(2.2));
        vec3 texB = pow(max(texture2D(uDetailTex, p * 0.11 + vec2(0.31, 0.67)).rgb, vec3(0.0)), vec3(2.2));
        float fiberMed = tNoise(p * 14.0);
        float fiberFine = tNoise(p * 42.0 + vec2(3.1, 7.7));
        float thatchAO = smoothstep(0.18, 0.82, fiberMed * 0.6 + fiberFine * 0.4);
        vec3 detailMod = mix(vec3(0.88), mix(texA, texB, 0.45), 0.50 + 0.50 * nearDetail);
        detailMod *= mix(vec3(0.84, 0.82, 0.72), vec3(1.12, 1.15, 0.96), mix(0.5, thatchAO, nearDetail));

        // Synchronized gust-front wind wave matching createGustWindGrassMaterial across the coastal slopes
        float gustSpeed = max(0.4, uWindSpeed * 0.70);
        float frontNoise = tNoise(p * 0.045 - windDir * (uTime * gustSpeed * 0.18));
        float gustPhase = dot(p, windDir) * 0.075 - uTime * gustSpeed + frontNoise * 2.4;
        float gustFront = smoothstep(0.12, 0.88, sin(gustPhase) * 0.5 + 0.5);
        float crossRipple = cos(dot(p, perpDir) * 0.16 - uTime * (gustSpeed * 0.55));
        float windShadow = clamp(gustFront * 0.78 + (crossRipple * 0.5 + 0.5) * 0.22 * uGustiness, 0.0, 1.0);

        float NdotL = clamp(dot(N, L), 0.0, 1.0);
        float cloudSun = mix(1.0, sampleCloudShadowAtXZ(p.x, p.y, uTime, uCloudCoverage, 0.65), 0.36);
        float castShadow = getShadowMask();
        float sunVis = cloudSun * mix(0.22, 1.0, castShadow);
        float diffuse = NdotL * 0.92 * sunVis + 0.22;

        // Natural olive-sage varied meadow carpets, wild-thyme hollows, and organic earth/loam mottling (no neon-lime)
        vec3 baseMeadow = vVertexColor * detailMod;
        float farMottle = tFbm(p * 0.075 + vec2(3.7, 1.9));
        float cloverMacro = tFbm(p * 0.20 + vec2(5.1, 11.3));
        float cloverMicro = tNoise(p * 18.5 + vec2(2.4, 9.8));
        float earthMottle = smoothstep(0.64, 0.88, tFbm(p * 0.16 + vec2(19.7, 3.4)));
        float wheatPatch = smoothstep(0.54, 0.82, tNoise(p * 0.12 + vec2(8.3, 4.1)));

        vec3 cloverDark = vec3(0.036, 0.115, 0.032);
        vec3 cloverLush = vec3(0.088, 0.195, 0.052);
        vec3 cloverCol = mix(cloverDark, cloverLush, smoothstep(0.25, 0.78, cloverMicro));
        vec3 wheatOlive = vec3(0.28, 0.27, 0.088);
        vec3 organicLoam = mix(vec3(0.14, 0.11, 0.068), vec3(0.22, 0.17, 0.105), fiberMed);

        vec3 naturalMeadow = mix(
          baseMeadow * vec3(0.72, 0.82, 0.66),
          baseMeadow * vec3(1.06, 0.98, 0.74),
          smoothstep(0.20, 0.80, farMottle)
        );
        naturalMeadow = mix(naturalMeadow, cloverCol, smoothstep(0.38, 0.76, cloverMacro) * 0.48);
        naturalMeadow = mix(naturalMeadow, wheatOlive, wheatPatch * 0.26);
        naturalMeadow = mix(naturalMeadow, organicLoam, earthMottle * (0.26 + 0.18 * (1.0 - N.y)));

        // Subtle rocky scree / hillside texture on steeper outer slopes so distant plateaus look rich & natural
        float slopeMask = smoothstep(0.12, 0.36, 1.0 - N.y);
        float screeNoise = tFbm(p * 0.42 + vec2(7.1, 2.3));
        vec3 slopeStone = mix(vec3(0.16, 0.17, 0.13), vec3(0.28, 0.26, 0.21), screeNoise);
        naturalMeadow = mix(naturalMeadow, slopeStone, slopeMask * 0.48);

        vec3 shadedMeadow = mix(naturalMeadow * vec3(0.76, 0.85, 0.82), naturalMeadow * vec3(1.18, 1.04, 0.76), windShadow);
        vec3 goldenSun = mix(vec3(0.78, 0.90, 1.08), vec3(1.30, 0.95, 0.58), clamp(NdotL * 1.25 * mix(0.20, 1.0, castShadow), 0.0, 1.0));
        vec3 skyBounce = vec3(0.034, 0.082, 0.172) * (1.0 - NdotL * mix(0.18, 1.0, castShadow)) * 0.74;
        vec3 V = normalize(cameraPosition - vWorldPosition);
        float grassRim = pow(1.0 - max(dot(N, V), 0.0), 2.2) * windShadow * clamp(NdotL + 0.35, 0.0, 1.0) * sunVis;
        vec3 grassCol = shadedMeadow * diffuse * goldenSun + skyBounce + vec3(0.32, 0.23, 0.06) * grassRim;

        // Organic domain-warped road, plaza, curved overlook pad, promenade & hillside rill verges
        float coastZ = -31.0 + sin(p.x * 0.028) * 3.2;
        float roadCenterX = sin(p.y * 0.068 + 0.5) * 4.2;
        float edgeWarp = (tFbm(p * 0.92) - 0.5) * 0.68 + (tNoise(p * 3.4) - 0.5) * 0.24;
        float distToRoad = abs(p.x - roadCenterX) + edgeWarp * 0.45;
        float roadHalfW = mix(1.95, 2.35, smoothstep(-10.0, 22.0, p.y));
        float roadSpan = smoothstep(coastZ + 0.8, coastZ + 2.4, p.y) * (1.0 - smoothstep(42.0, 50.0, p.y));
        float roadMask = (1.0 - smoothstep(roadHalfW - 0.55, roadHalfW + 0.35, distToRoad)) * roadSpan;

        // Bakery cobblestone terrace plaza around (-4.5..9.5, -19..-8)
        float plazaX = smoothstep(-6.2, -3.6, p.x + edgeWarp * 0.35) * (1.0 - smoothstep(8.2, 10.6, p.x + edgeWarp * 0.35));
        float plazaZ = smoothstep(-19.8, -17.4, p.y + edgeWarp * 0.35) * (1.0 - smoothstep(-8.8, -6.8, p.y + edgeWarp * 0.35));
        float plazaMask = plazaX * plazaZ;

        // Curved organic Spawn Overlook paved patio strictly inside its natural stone curb (no protruding tan dirt rectangle)
        vec2 ovRel = vec2((p.x - 1.55) / 2.65, (p.y - 13.85) / 2.35);
        float ovDist = length(ovRel) + edgeWarp * 0.04;
        float overlookMask = 1.0 - smoothstep(0.84, 0.98, ovDist);

        // Seaside stone promenade hugging the seawall (coastZ + 1.0 .. coastZ + 4.4) out to ±108m
        float promMask = smoothstep(coastZ + 0.7, coastZ + 1.5, p.y)
                       * (1.0 - smoothstep(coastZ + 3.5, coastZ + 5.0, p.y + edgeWarp * 0.35))
                       * (1.0 - smoothstep(100.0, 112.0, abs(p.x)));

        float pathMask = clamp(max(max(roadMask, plazaMask), max(promMask, overlookMask)), 0.0, 1.0);

        // Crushed river-gravel & sandy-loam bedding under the 3D cobblestone mesh
        float gravelMacro = tFbm(p * 2.2);
        float pebbleGrain = tNoise(p * 18.0) * 0.6 + tNoise(p * 52.0) * 0.4;
        float pebbleSpeck = smoothstep(0.66, 0.90, tNoise(p * 34.0 + vec2(1.7, 5.3)));
        vec3 loamBase = mix(vec3(0.20, 0.17, 0.13), vec3(0.31, 0.27, 0.22), gravelMacro);
        vec3 crushedGravel = mix(loamBase, vec3(0.38, 0.35, 0.30), smoothstep(0.35, 0.78, pebbleGrain));
        crushedGravel = mix(crushedGravel, vec3(0.46, 0.43, 0.38), pebbleSpeck * 0.35);
        float pathShadow = mix(0.38, 1.0, castShadow);
        vec3 roadBedCol = crushedGravel * (0.36 + 0.68 * NdotL * pathShadow);

        // Wide, irregular gravel / clover / fallen oak-leaf / sandy-loam road-verge transition
        float innerVerge = smoothstep(roadHalfW - 0.95, roadHalfW - 0.12, distToRoad)
                         * (1.0 - smoothstep(roadHalfW - 0.12, roadHalfW + 0.72, distToRoad))
                         * roadSpan;
        float outerVerge = smoothstep(roadHalfW - 0.35, roadHalfW + 0.38, distToRoad)
                         * (1.0 - smoothstep(roadHalfW + 0.38, roadHalfW + 1.85, distToRoad))
                         * roadSpan;
        float vergeCloverMask = smoothstep(0.26, 0.66, tFbm(p * 1.95 + vec2(4.2, 9.1)));
        float cloverLeafCluster = smoothstep(0.54, 0.82, tNoise(p * 14.5 + vec2(2.1, 6.7)));
        float oakLeafFleck = smoothstep(0.74, 0.92, tNoise(p * 19.0 + vec2(8.4, 3.3))) * nearDetail;
        vec3 sandyLoamCol = mix(vec3(0.20, 0.17, 0.12), vec3(0.32, 0.28, 0.21), pebbleGrain) * (0.38 + 0.66 * NdotL * pathShadow);
        sandyLoamCol = mix(sandyLoamCol, vec3(0.40, 0.38, 0.33), pebbleSpeck * 0.42 * (0.38 + 0.66 * NdotL * pathShadow));
        vec3 vergeCloverCol = mix(vec3(0.055, 0.165, 0.042), vec3(0.145, 0.30, 0.078), mix(fiberFine, cloverLeafCluster, 0.55)) * (0.42 + 0.64 * NdotL * pathShadow);
        vec3 vergeBlendCol = mix(sandyLoamCol, vergeCloverCol, vergeCloverMask * 0.82);
        vec3 oakLeafCol = mix(vec3(0.32, 0.19, 0.08), vec3(0.46, 0.28, 0.11), tNoise(p * 37.0)) * (0.40 + 0.64 * NdotL * pathShadow);
        vergeBlendCol = mix(vergeBlendCol, oakLeafCol, oakLeafFleck * 0.72);

        vec3 finalCol = mix(grassCol, roadBedCol, pathMask * 0.88);
        finalCol = mix(finalCol, mix(sandyLoamCol, vergeCloverCol, 0.45), innerVerge * 0.72);
        finalCol = mix(finalCol, vergeBlendCol, outerVerge * 0.74);

        // Terraced hillside rill stream-bank & uphill spring pond mossy pebble shading synced with getGhibliRillCenterX(z)
        float rillCenterX = 19.2 - 6.8 * tanh((p.y + 3.0) * 0.085) + sin(p.y * 0.12) * 0.7;
        float rillSpan = smoothstep(-30.5, -26.0, p.y) * (1.0 - smoothstep(25.5, 31.0, p.y));
        float distRill = abs(p.x - rillCenterX) + edgeWarp * 0.28;
        float rillBank = (1.0 - smoothstep(0.65, 2.25, distRill)) * rillSpan;
        float springX = 19.2 - 6.8 * tanh((27.5 + 3.0) * 0.085) + sin(27.5 * 0.12) * 0.7;
        float distSpring = length(vec2(p.x - springX, (p.y - 27.5) * 1.1)) + edgeWarp * 0.35;
        float springBank = 1.0 - smoothstep(2.6, 5.2, distSpring);
        vec3 bankMossStone = mix(vec3(0.10, 0.14, 0.08), vec3(0.21, 0.19, 0.15), pebbleGrain) * (0.58 + 0.44 * NdotL);
        finalCol = mix(finalCol, bankMossStone, max(rillBank, springBank) * 0.82);

        // Coastal rocky sandstone/granite cliff face near seawall dropoff & western cape
        float cliffBand = smoothstep(coastZ + 1.4, coastZ - 2.0, p.y);
        float capeBand = smoothstep(52.0, 66.0, -p.x) * smoothstep(-14.0, -28.0, p.y);
        float cliffStrata = tNoise(vec2(p.x * 0.65, vWorldPosition.y * 2.4 + tNoise(p * 0.4) * 1.5));
        vec3 cliffStone = mix(vec3(0.18, 0.17, 0.15), vec3(0.32, 0.29, 0.25), cliffStrata) * (0.68 + 0.42 * NdotL);
        finalCol = mix(finalCol, cliffStone, clamp(max(cliffBand * 0.90, capeBand * 0.55), 0.0, 0.92));

        gl_FragColor = vec4(finalCol, 1.0);
        #include <fog_fragment>
      }
    `
  });
}

/**
 * Layered pastel distant coastal islands & inland hillside ridges (linear RGB calibrated).
 */
export function createGhibliDistantHillMaterial(
  baseColorHex: string,
  crestColorHex: string,
  mistColorHex: string,
  sunDirection: THREE.Vector3,
  seed: number,
  isCoastalIsland = false
): THREE.ShaderMaterial {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0.0 },
      uBaseColor: { value: new THREE.Color(baseColorHex) },
      uCrestColor: { value: new THREE.Color(crestColorHex) },
      uMistColor: { value: new THREE.Color(mistColorHex) },
      uSunDirection: { value: sunDirection.clone().normalize() },
      uSeed: { value: seed },
      uIsCoastalIsland: { value: isCoastalIsland ? 1.0 : 0.0 }
    }
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      attribute float aYRatio;
      varying float vYRatio;
      varying vec3 vWorldPosition;
      varying vec3 vWorldNormal;

      void main() {
        vYRatio = aYRatio;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>

      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uCrestColor;
      uniform vec3 uMistColor;
      uniform vec3 uSunDirection;
      uniform float uSeed;
      uniform float uIsCoastalIsland;

      varying float vYRatio;
      varying vec3 vWorldPosition;
      varying vec3 vWorldNormal;

      float hHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.12);
        return fract(p.x * p.y);
      }

      float hNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hHash(i), hHash(i + vec2(1.0, 0.0)), u.x),
          mix(hHash(i + vec2(0.0, 1.0)), hHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float hFbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * hNoise(p);
          p = p * 2.04 + vec2(13.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      float hRidged(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          float n = 1.0 - abs(hNoise(p) * 2.0 - 1.0);
          v += a * (n * n);
          p = rot * p * 2.12 + vec2(19.3, 7.7);
          a *= 0.5;
        }
        return v;
      }

      float cliffRelief(vec3 wp, float seed) {
        float bigRidge = hRidged(wp.xz * 0.09 + vec2(seed * 2.3, wp.y * 0.06));
        float medCrag = hRidged(wp.xz * 0.28 + vec2(wp.y * 0.32, seed * 5.1));
        float fineLedge = hNoise(vec2(wp.x * 0.45 + wp.z * 0.35, wp.y * 1.15));
        return bigRidge * 0.52 + medCrag * 0.34 + fineLedge * 0.14;
      }

      void main() {
        vec3 baseN = normalize(vWorldNormal);
        vec3 L = normalize(uSunDirection);
        float camDist = length(cameraPosition - vWorldPosition);

        // 3D finite-difference rock crag normal perturbation for razor-sharp sunlit facets & couloirs
        float eps = 0.42;
        float rC = cliffRelief(vWorldPosition, uSeed);
        float rX = cliffRelief(vWorldPosition + vec3(eps, 0.0, 0.0), uSeed);
        float rY = cliffRelief(vWorldPosition + vec3(0.0, eps, 0.0), uSeed);
        float rZ = cliffRelief(vWorldPosition + vec3(0.0, 0.0, eps), uSeed);
        vec3 grad = vec3(rC - rX, rC - rY, rC - rZ) / eps;

        float macroFbm = hFbm(vWorldPosition.xz * 0.055 + vec2(uSeed * 3.1));
        float dipTilt = vWorldPosition.x * 0.045 - vWorldPosition.z * 0.038;
        float strataWave = hNoise(vec2(vWorldPosition.x * 0.07 + vWorldPosition.z * 0.06, vWorldPosition.y * 0.24 + dipTilt + macroFbm * 4.2));
        float terraceStep = hFbm(vec2(vWorldPosition.x * 0.05 + macroFbm * 1.5, vWorldPosition.y * 0.14 + dipTilt * 0.8));
        float ledgeFace = smoothstep(0.42, 0.78, terraceStep);
        float strataCrack = smoothstep(0.74, 0.96, 1.0 - abs(strataWave * 2.0 - 1.0));
        float crossFissure = smoothstep(0.76, 0.96, 1.0 - abs(hNoise(vWorldPosition.xz * 0.44 + vec2(vWorldPosition.y * 0.58, uSeed)) * 2.0 - 1.0));
        float creviceAO = clamp(1.0 - (strataCrack * 0.44 + crossFissure * 0.34 + (1.0 - rC) * 0.22), 0.28, 1.0);

        float slopeSteepness = clamp(1.0 - abs(baseN.y), 0.0, 1.0);
        // Lush conifer-forested lower/mid slopes with exposed terraced granite cliff strata & scree gullies on steep ridges
        float screeGully = smoothstep(0.42, 0.72, (1.0 - rC) * 0.65 + slopeSteepness * 0.55);
        float mountainRock = smoothstep(0.42, 0.76, vYRatio + (rC - 0.48) * 0.46 + (slopeSteepness - 0.38) * 0.62 + screeGully * 0.24);
        float islandRock = smoothstep(0.32, 0.62, slopeSteepness * 0.55 + (rC - 0.45) * 0.40 + smoothstep(0.58, 0.92, vYRatio) * 0.32);
        float seaCliffBand = uIsCoastalIsland > 0.5 ? (1.0 - smoothstep(0.05, 0.34, vYRatio)) : 0.0;
        float rockMask = uIsCoastalIsland > 0.5
          ? clamp(max(islandRock, seaCliffBand * 0.94), 0.0, 1.0)
          : clamp(mountainRock, 0.0, 1.0);

        // Apply crisp crag normal perturbation on rocky cliffs & terraced strata
        vec3 strataNorm = vec3(0.0, (ledgeFace - 0.5) * 0.72, 0.0);
        vec3 pertN = normalize(baseN + grad * mix(1.05, 2.05, rockMask) + strataNorm * rockMask);
        float NdotL = clamp(dot(pertN, L), 0.0, 1.0);

        // Dense evergreen conifer tree-line climbing lower & mid mountain slopes & couloirs
        float pineCanopyMacro = hFbm(vWorldPosition.xz * 0.12 + vec2(uSeed * 7.3, vYRatio * 1.6));
        float pineCluster = hNoise(vWorldPosition.xz * 0.85 + vec2(vYRatio * 2.5, uSeed));
        float pineCrown = hNoise(vWorldPosition.xz * 2.6 + vec2(vYRatio * 4.2));
        float treeLineFade = 1.0 - smoothstep(0.54, 0.84, vYRatio + (macroFbm - 0.5) * 0.30);
        float pineMask = smoothstep(0.14, 0.42, pineCanopyMacro + (pineCluster - 0.5) * 0.36)
                       * treeLineFade
                       * (1.0 - rockMask * 0.72);
        float pineCrownShade = smoothstep(0.12, 0.86, pineCluster * 0.50 + pineCrown * 0.50);
        vec3 pineDark = vec3(0.012, 0.038, 0.016);
        vec3 pineLit = vec3(0.088, 0.168, 0.052);
        vec3 pineCol = mix(pineDark, pineLit, pineCrownShade);

        float detailNoise = hNoise(vWorldPosition.xz * 1.65 + vec2(vYRatio * 8.0));
        vec3 pastureCol = mix(uBaseColor * 0.76, uCrestColor, smoothstep(0.20, 0.82, macroFbm * 0.55 + detailNoise * 0.45));

        // Warm sunlit granite/sandstone terraced cliff rock strata with deep crevice contrast
        float strataLedge = smoothstep(0.20, 0.78, strataWave * 0.65 + ledgeFace * 0.35);
        float quartzGrain = hNoise(vWorldPosition.xz * 2.4 + vec2(vYRatio * 6.5));
        vec3 rockDark = vec3(0.12, 0.12, 0.13);
        vec3 rockLit = vec3(0.52, 0.44, 0.33);
        vec3 rockCol = mix(rockDark, rockLit, clamp(strataLedge * 0.55 + rC * 0.35 + quartzGrain * 0.18, 0.0, 1.0));
        if (uIsCoastalIsland > 0.5) {
          float wetBase = 1.0 - smoothstep(0.0, 0.14, vYRatio);
          rockCol *= mix(1.0, 0.46, wetBase);
        }

        vec3 hill = mix(pastureCol, pineCol, pineMask * 0.95);
        hill = mix(hill, rockCol, rockMask * 0.95);
        hill *= creviceAO;

        // Golden late-afternoon sunlight & cool cerulean sky shadow contrast
        vec3 sunLit = vec3(1.28, 0.96, 0.64) * (0.20 + 1.06 * NdotL);
        vec3 skyShadow = vec3(0.038, 0.088, 0.175) * (1.0 - NdotL);
        hill = hill * sunLit + skyShadow * (0.42 + 0.58 * rockMask);

        // Breaking whitewater surf spray along the coastal island cliff waterline
        if (uIsCoastalIsland > 0.5) {
          float sprayNoise = hFbm(vWorldPosition.xz * 0.48 + vec2(uTime * 0.25, -uTime * 0.18));
          float splashPulse = 0.68 + 0.32 * sin(uTime * 2.1 + vWorldPosition.x * 0.28 + sprayNoise * 3.0);
          float surfLine = (1.0 - smoothstep(0.015, 0.12, vYRatio)) * smoothstep(0.18, 0.62, sprayNoise + 0.24) * splashPulse;
          vec3 sprayWhite = vec3(0.95, 0.98, 1.0);
          hill = mix(hill, sprayWhite, clamp(surfLine * 0.96, 0.0, 0.96));
        }

        // Restrained crisp aerial perspective so mountains show sharp sunlit rock strata & forest texture
        float distHaze = smoothstep(190.0, 380.0, camDist) * (uIsCoastalIsland > 0.5 ? 0.10 : 0.11);
        float baseMist = (1.0 - smoothstep(0.0, 0.12, vYRatio)) * (uIsCoastalIsland > 0.5 ? 0.10 : 0.16);
        vec3 aerialColor = mix(uMistColor, vec3(0.56, 0.78, 0.96), 0.52);
        hill = mix(hill, aerialColor, clamp(baseMist * 0.18 + distHaze, 0.0, 0.16));

        gl_FragColor = vec4(hill, 1.0);
        #include <fog_fragment>
      }
    `
  });
}

/**
 * Animated fluttering coastal laundry clothesline shader (fog-safe).
 */
export function createGhibliClothMaterial(): THREE.ShaderMaterial {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0.0 },
      uWindSpeed: { value: 2.2 },
      uSunDirection: { value: new THREE.Vector3(48, 66, 36).normalize() }
    }
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    side: THREE.DoubleSide,
    vertexColors: true,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      uniform float uWindSpeed;

      varying vec3 vColor;
      varying vec3 vNormal;

      void main() {
        #ifdef USE_COLOR
        vColor = color;
        #else
        vColor = vec3(0.92, 0.88, 0.80);
        #endif

        // uv.y = 1.0 at top edge pinned to rope, 0.0 at bottom hem
        float flutterWeight = 1.0 - uv.y;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);

        float wave1 = sin(uTime * (uWindSpeed * 1.8) + worldPos.x * 1.4 + uv.x * 4.5);
        float wave2 = cos(uTime * (uWindSpeed * 2.7) + worldPos.z * 1.7 + uv.y * 3.0);
        float gust = 0.65 + 0.35 * sin(uTime * 0.9 + worldPos.x * 0.4);

        worldPos.z += (wave1 * 0.22 + wave2 * 0.11) * flutterWeight * gust;
        worldPos.x += wave2 * 0.08 * flutterWeight * gust;
        worldPos.y += abs(wave1) * 0.06 * flutterWeight;

        vNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform vec3 uSunDirection;

      varying vec3 vColor;
      varying vec3 vNormal;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 L = normalize(uSunDirection);
        float light = clamp(abs(dot(N, L)), 0.0, 1.0) * 0.38 + 0.72;
        gl_FragColor = vec4(vColor * light, 1.0);
        #include <fog_fragment>
      }
    `
  });
}

/**
 * Instanced soaring white seagulls shader (fog-safe, wing-flap driven by uv.x).
 */
export function createGhibliSeagullMaterial(): THREE.ShaderMaterial {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0.0 },
      uSunDirection: { value: new THREE.Vector3(48, 66, 36).normalize() }
    }
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;

      varying float vWingSpan;
      varying vec3 vNormal;

      void main() {
        vWingSpan = abs(uv.x - 0.5) * 2.0;

        vec3 anchor = vec3(0.0);
        #ifdef USE_INSTANCING
        anchor = vec3(instanceMatrix[3].xyz);
        #endif
        float phase = fract(sin(dot(anchor.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.28318;

        // Smooth natural gull wingbeats interspersed with brief gliding pauses
        float glideMask = smoothstep(-0.35, 0.35, sin(uTime * 0.55 + phase * 2.0));
        float flap = sin(uTime * 6.2 + phase * 4.0) * (0.35 + 0.65 * glideMask);

        vec3 p = position;
        p.y += vWingSpan * flap * 0.28;

        #ifdef USE_INSTANCING
        vec4 worldPos = instanceMatrix * vec4(p, 1.0);
        vNormal = normalize((instanceMatrix * vec4(normal, 0.0)).xyz);
        #else
        vec4 worldPos = modelMatrix * vec4(p, 1.0);
        vNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        #endif

        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform vec3 uSunDirection;

      varying float vWingSpan;
      varying vec3 vNormal;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 L = normalize(uSunDirection);
        float diffuse = clamp(dot(N, L) * 0.5 + 0.5, 0.45, 1.0);

        // Crisp sunlit white gulls with soft slate-grey wingtips (linear RGB)
        vec3 gullWhite = vec3(0.92, 0.91, 0.88);
        vec3 gullTip = vec3(0.24, 0.28, 0.34);
        vec3 col = mix(gullWhite, gullTip, smoothstep(0.76, 1.0, vWingSpan)) * diffuse;

        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `
  });
}

/**
 * Soft depth-faded, noise-animated volumetric smoke plume shader for bakery & cottage chimneys.
 * Expects an InstancedMesh of PlaneGeometry(1, 1) with `aOrigin` (vec4: x, y, z, scale)
 * and `aSeed` (vec2: phaseOffset, curlSeed).
 */
export function createGhibliChimneySmokeMaterial(windDir: THREE.Vector2): THREE.ShaderMaterial {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0.0 },
      uWindDirection: { value: windDir.clone().normalize() },
      uSunDirection: { value: new THREE.Vector3(-76, 28, -36).normalize() }
    }
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      uniform vec2 uWindDirection;
      attribute vec4 aOrigin;
      attribute vec2 aSeed;
      varying vec2 vUv;
      varying float vLife;
      varying float vSeed;
      varying float vCamDist;

      void main() {
        vUv = uv;
        vSeed = aSeed.y;
        float life = fract(uTime * 0.095 + aSeed.x);
        vLife = life;

        vec2 wind = normalize(uWindDirection);
        float rise = life * 9.5 * aOrigin.w;
        float drift = pow(life, 1.25) * 6.2 * aOrigin.w;
        float curlX = sin(uTime * 0.85 - life * 5.2 + aSeed.y) * (0.16 + life * 0.85);
        float curlZ = cos(uTime * 0.72 - life * 4.6 + aSeed.y * 1.4) * (0.16 + life * 0.75);

        vec3 center = vec3(
          aOrigin.x + wind.x * drift + curlX,
          aOrigin.y + rise,
          aOrigin.z + wind.y * drift + curlZ
        );

        float puffSize = (0.20 + life * 0.78) * aOrigin.w;
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

        float rot = aSeed.y + life * 1.6;
        float cr = cos(rot);
        float sr = sin(rot);
        vec2 rotPos = vec2(position.x * cr - position.y * sr, position.x * sr + position.y * cr);
        vec3 worldPos = center + (camRight * rotPos.x + camUp * rotPos.y) * puffSize;

        vec4 mvPosition = viewMatrix * vec4(worldPos, 1.0);
        vCamDist = -mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      varying vec2 vUv;
      varying float vLife;
      varying float vSeed;
      varying float vCamDist;

      float smHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 37.21);
        return fract(p.x * p.y);
      }

      float smNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(smHash(i), smHash(i + vec2(1.0, 0.0)), u.x),
          mix(smHash(i + vec2(0.0, 1.0)), smHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float smFbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * smNoise(p);
          p = p * 2.06 + vec2(11.3, 17.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;

        vec2 nUv = c * 2.1 + vec2(vSeed, vLife * 2.2 - uTime * 0.24);
        float wisp = smFbm(nUv);
        float wispFine = smFbm(nUv * 2.65 - vec2(uTime * 0.16, vLife * 1.3));
        float field = wisp * 0.60 + wispFine * 0.40;
        // Sharp noise-eroded tendrils so smoke never reads as blurry circular blobs
        float edgeMask = 1.0 - smoothstep(0.08, 0.86, r2);
        float eroded = smoothstep(0.46 + vLife * 0.24, 0.88, field * edgeMask * 1.48);

        float lifeFade = smoothstep(0.0, 0.14, vLife) * (1.0 - smoothstep(0.38, 1.0, vLife));
        float distFade = smoothstep(2.5, 6.5, vCamDist) * (1.0 - smoothstep(110.0, 220.0, vCamDist));
        float alpha = eroded * lifeFade * distFade * 0.11;
        if (alpha <= 0.002) discard;

        // Warm golden-hour backlit crown & soft atmospheric ivory belly
        float topRim = smoothstep(-0.35, 0.65, c.y + (field - 0.5) * 0.55);
        vec3 shadowCol = vec3(0.76, 0.80, 0.86);
        vec3 litCol = vec3(1.0, 0.96, 0.88);
        vec3 col = mix(shadowCol, litCol, topRim);

        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `
  });
}

/**
 * Soft depth-faded, noise-animated volumetric steam plume shader for the Sea Train locomotive.
 * Expects an InstancedMesh of PlaneGeometry(1, 1) with `aPuffLife` (float in [0, 1]) and
 * world position + scale encoded in `instanceMatrix` (translation + uniform scale).
 */
export function createGhibliTrainSteamMaterial(): THREE.ShaderMaterial {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0.0 }
    }
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      attribute float aPuffLife;
      attribute float aPuffSeed;
      varying vec2 vUv;
      varying float vLife;
      varying float vSeed;
      varying float vCamDist;

      void main() {
        vUv = uv;
        vLife = aPuffLife;
        vSeed = aPuffSeed;

        #ifdef USE_INSTANCING
          vec3 center = vec3(instanceMatrix[3].xyz);
          float puffScale = length(vec3(instanceMatrix[0].xyz));
        #else
          vec3 center = vec3(modelMatrix[3].xyz);
          float puffScale = 1.0;
        #endif

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float rot = aPuffSeed + aPuffLife * 1.4;
        float cr = cos(rot);
        float sr = sin(rot);
        vec2 rotPos = vec2(position.x * cr - position.y * sr, position.x * sr + position.y * cr);
        vec3 worldPos = center + (camRight * rotPos.x + camUp * rotPos.y) * puffScale;

        vec4 mvPosition = viewMatrix * vec4(worldPos, 1.0);
        vCamDist = -mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      varying vec2 vUv;
      varying float vLife;
      varying float vSeed;
      varying float vCamDist;

      float stHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 41.23);
        return fract(p.x * p.y);
      }

      float stNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(stHash(i), stHash(i + vec2(1.0, 0.0)), u.x),
          mix(stHash(i + vec2(0.0, 1.0)), stHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float stFbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * stNoise(p);
          p = p * 2.04 + vec2(9.1, 15.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        if (vLife >= 0.999) discard;
        vec2 c = (vUv - 0.5) * 2.0;
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;

        float wisp = stFbm(c * 2.25 + vec2(vSeed, vLife * 2.3 - uTime * 0.25));
        float wispFine = stFbm(c * 4.8 - vec2(uTime * 0.18, vSeed));
        float field = wisp * 0.58 + wispFine * 0.42;
        float edgeMask = 1.0 - smoothstep(0.08, 0.86, r2);
        float density = smoothstep(0.42 + vLife * 0.22, 0.86, field * edgeMask * 1.46);

        float fade = smoothstep(0.0, 0.12, vLife) * (1.0 - smoothstep(0.38, 1.0, vLife));
        float distFade = smoothstep(2.0, 6.0, vCamDist);
        float alpha = density * fade * distFade * 0.22;
        if (alpha <= 0.003) discard;

        float rim = smoothstep(-0.35, 0.65, c.y + (field - 0.5) * 0.55);
        vec3 col = mix(vec3(0.64, 0.70, 0.80), vec3(1.0, 0.95, 0.86), rim);

        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `
  });
}

/**
 * Soft axial & grazing-edge faded volumetric Fresnel lighthouse beam (active only at dusk/night).
 */
export function createGhibliLighthouseBeamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 0.0 },
      uColor: { value: new THREE.Color('#ffebb0') }
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        if (uOpacity <= 0.002) discard;
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        float edgeSoft = pow(abs(dot(N, V)), 1.75);
        float axialFade = smoothstep(0.0, 0.25, vUv.y) * pow(1.0 - vUv.y, 1.6);
        float a = uOpacity * edgeSoft * axialFade;
        if (a <= 0.001) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `
  });
}

/**
 * Rising wispy mineral steam shader for the Mountain Hot-Spring Pool.
 * Expects an InstancedMesh of PlaneGeometry(1, 1) with `aOrigin` (vec4: x, y, z, scale)
 * and `aSeed` (vec2: phaseOffset, curlSeed).
 */
export function createGhibliHotSpringSteamMaterial(windDir: THREE.Vector2): THREE.ShaderMaterial {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0.0 },
      uWindDirection: { value: windDir.clone().normalize() }
    }
  ]);

  return new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      uniform vec2 uWindDirection;
      attribute vec4 aOrigin;
      attribute vec2 aSeed;
      varying vec2 vUv;
      varying float vLife;
      varying float vSeed;
      varying float vCamDist;

      void main() {
        vUv = uv;
        vSeed = aSeed.y;
        float life = fract(uTime * 0.14 + aSeed.x);
        vLife = life;

        vec2 wind = normalize(uWindDirection);
        float rise = life * 3.1 * aOrigin.w;
        float drift = pow(life, 1.35) * 1.65 * aOrigin.w;
        float curlX = sin(uTime * 1.15 - life * 4.8 + aSeed.y) * (0.12 + life * 0.45);
        float curlZ = cos(uTime * 0.95 - life * 4.2 + aSeed.y * 1.3) * (0.12 + life * 0.42);

        vec3 center = vec3(
          aOrigin.x + wind.x * drift + curlX,
          aOrigin.y + rise,
          aOrigin.z + wind.y * drift + curlZ
        );

        float puffSize = (0.45 + life * 1.15) * aOrigin.w;
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float rot = aSeed.y + life * 0.9;
        float cr = cos(rot);
        float sr = sin(rot);
        vec2 rotPos = vec2(position.x * cr - position.y * sr, position.x * sr + position.y * cr);
        vec3 worldPos = center + (camRight * rotPos.x + camUp * rotPos.y) * puffSize;

        vec4 mvPosition = viewMatrix * vec4(worldPos, 1.0);
        vCamDist = -mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      varying vec2 vUv;
      varying float vLife;
      varying float vSeed;
      varying float vCamDist;

      float hsHash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 39.17);
        return fract(p.x * p.y);
      }

      float hsNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hsHash(i), hsHash(i + vec2(1.0, 0.0)), u.x),
          mix(hsHash(i + vec2(0.0, 1.0)), hsHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float hsFbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * hsNoise(p);
          p = p * 2.05 + vec2(7.3, 13.9);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;

        vec2 nUv = c * 2.15 + vec2(vSeed, vLife * 2.1 - uTime * 0.30);
        float wisp = hsFbm(nUv) * 0.58 + hsFbm(nUv * 2.6 - vec2(uTime * 0.18, 0.0)) * 0.42;
        float edgeMask = 1.0 - smoothstep(0.08, 0.86, r2);
        float eroded = smoothstep(0.40 + vLife * 0.22, 0.86, wisp * edgeMask * 1.45);

        float lifeFade = smoothstep(0.0, 0.16, vLife) * (1.0 - smoothstep(0.42, 1.0, vLife));
        float distFade = smoothstep(1.5, 4.5, vCamDist) * (1.0 - smoothstep(90.0, 190.0, vCamDist));
        float alpha = eroded * lifeFade * distFade * 0.20;
        if (alpha <= 0.002) discard;

        vec3 col = mix(vec3(0.84, 0.90, 0.94), vec3(1.0, 0.96, 0.88), smoothstep(-0.3, 0.6, c.y + (wisp - 0.5) * 0.4));
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `
  });
}
