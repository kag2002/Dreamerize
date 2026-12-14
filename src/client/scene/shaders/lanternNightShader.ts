import * as THREE from 'three';

/**
 * GLSL Shaders for "Đêm Hoa Đăng & Đèn Trời" (LanternNightScene)
 * - Photorealistic midnight-indigo to warm amber horizon sky dome with Milky Way mist,
 *   pinpoint stars, wispy moonlit night clouds & luminous misty Full Moon
 * - Midnight-indigo mirror water with multi-scale capillary ripples, Fresnel sky reflection,
 *   silvery moon glitter path & broken golden reflection columns
 * - 3D Hoi An silk/paper lantern subsurface candle-core glow shader + volumetric halos
 * - Recessed shoji/wooden lattice interior glow shader (zero flat pasted rectangles)
 * - Wave-sliced vertical water reflection shader & delicate capillary ripple arcs
 * - Ascending S-curve river sky lanterns & translucent subsurface lotus hoa đăng
 */

export const LANTERN_MOON_DIR = new THREE.Vector3(0.04, 0.185, -0.982).normalize();

export function createLanternInkSkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uHorizonGlow: { value: 0.42 },
      uMoonDir: { value: LANTERN_MOON_DIR.clone() }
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
      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uHorizonGlow;
      uniform vec3 uMoonDir;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 45.32);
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

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = rot * p * 2.04 + vec2(11.3, 7.1);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        vec3 moonDir = normalize(uMoonDir);
        float y = clamp(d.y, -0.25, 1.0);
        float yPos = max(y, 0.0);

        // 1. Pitch-Black Velvet Night Sky (maximum Yi Peng contrast against fiery orange lanterns)
        vec3 zenithCol = vec3(0.0002, 0.0001, 0.0001);
        vec3 midSkyCol = vec3(0.0012, 0.0004, 0.0001);
        vec3 lowerWarm = vec3(0.012, 0.0025, 0.0002);
        vec3 col = mix(lowerWarm, midSkyCol, smoothstep(0.02, 0.26, yPos));
        col = mix(col, zenithCol, smoothstep(0.22, 0.72, yPos));

        // 2. Subtle Warm Golden Stardust high overhead
        float galacticPlane = abs(dot(d, normalize(vec3(0.58, 0.36, -0.73))));
        float bandMask = exp(-galacticPlane * galacticPlane * 18.0) * smoothstep(0.16, 0.44, yPos);
        vec2 mwUv = vec2(d.x * 2.8 + d.z * 1.9, d.y * 4.6 - d.z * 1.4);
        float mwCloud = fbm(mwUv + vec2(1.7, -2.3));
        float mwDetail = fbm(mwUv * 2.4 - vec2(4.1, 3.2));
        float mwRift = smoothstep(0.38, 0.78, mwCloud) * (1.0 - smoothstep(0.55, 0.85, mwDetail) * 0.45);
        col += vec3(0.004, 0.0018, 0.0006) * bandMask * mwRift * 0.45;

        // 3. Tight Fiery Orange Yi Peng Horizon Glow (stays low so upper sky remains pitch-black!)
        float forwardBias = 0.55 + 0.45 * smoothstep(-0.3, 0.9, -d.z);
        float hBand = exp(-max(y + 0.006, 0.0) * 14.0) * smoothstep(-0.08, 0.015, y);
        float hCore = exp(-max(y + 0.003, 0.0) * 32.0) * smoothstep(-0.06, 0.01, y);
        float pulse = 0.95 + 0.05 * sin(uTime * 0.65 + d.x * 2.4) + uBassEnergy * 0.06;
        vec3 amberHorizon = mix(vec3(0.10, 0.018, 0.001), vec3(0.26, 0.048, 0.002), forwardBias);
        vec3 coreHorizon = mix(vec3(0.18, 0.042, 0.002), vec3(0.42, 0.10, 0.004), forwardBias);
        col += (amberHorizon * hBand + coreHorizon * hCore * 0.55) * (0.45 + uHorizonGlow * 0.75) * pulse;

        // 4. Golden Harvest Full Moon with Warm Halo
        float moonDot = max(dot(d, moonDir), 0.0);
        float moonCoronaWide = pow(moonDot, 14.0) * 0.035;
        float moonCoronaMid = pow(moonDot, 56.0) * 0.085;
        float moonCoronaInner = pow(moonDot, 220.0) * 0.22;
        float moonDisc = smoothstep(0.99862, 0.99904, moonDot);
        // Subtle procedural lunar maria & cratered highland texture across the moon disc
        vec3 moonRight = normalize(cross(vec3(0.0, 1.0, 0.0), moonDir));
        vec3 moonUp = cross(moonDir, moonRight);
        vec2 mCoord = vec2(dot(d, moonRight), dot(d, moonUp)) / 0.048;
        float rDisc = clamp(length(mCoord), 0.0, 1.0);
        float maria = fbm(mCoord * 2.2 + vec2(3.4, 1.9));
        float mariaFine = fbm(mCoord * 6.5 - vec2(1.8, 4.2));
        // Subtle procedural crater rings & rim highlights
        vec2 cUv1 = mCoord * 7.5 + vec2(2.1, -1.4);
        vec2 cCell1 = fract(cUv1) - 0.5;
        vec2 cId1 = floor(cUv1);
        vec2 cOff1 = (vec2(hash21(cId1 + 3.1), hash21(cId1 + 19.7)) - 0.5) * 0.48;
        float crDist1 = length(cCell1 - cOff1);
        float crRad1 = 0.16 + 0.18 * hash21(cId1 + 41.3);
        float crBowl1 = smoothstep(crRad1, crRad1 * 0.35, crDist1) * 0.10;
        float crRim1 = exp(-pow((crDist1 - crRad1) * 18.0, 2.0)) * 0.09;
        vec2 cUv2 = mCoord * 15.0 - vec2(4.3, 2.7);
        vec2 cCell2 = fract(cUv2) - 0.5;
        vec2 cId2 = floor(cUv2);
        float crDist2 = length(cCell2 - (vec2(hash21(cId2 + 7.9), hash21(cId2 + 29.3)) - 0.5) * 0.45);
        float crRim2 = exp(-pow((crDist2 - 0.19) * 22.0, 2.0)) * 0.06;
        float craterShade = clamp(0.92 - crBowl1 + crRim1 + crRim2 + (mariaFine - 0.5) * 0.14, 0.72, 1.14);
        float limb = 0.78 + 0.22 * sqrt(max(0.0, 1.0 - rDisc * rDisc * 0.85));
        vec3 moonMariaCol = vec3(0.82, 0.62, 0.38);
        vec3 moonHighlandCol = vec3(1.55, 1.18, 0.68);
        vec3 moonSurface = mix(moonMariaCol, moonHighlandCol, smoothstep(0.32, 0.72, maria)) * craterShade * limb;
        col += vec3(0.38, 0.16, 0.03) * moonCoronaWide;
        col += vec3(0.68, 0.34, 0.08) * moonCoronaMid;
        col += vec3(1.15, 0.72, 0.28) * moonCoronaInner;
        col = mix(col, moonSurface, moonDisc);

        // 5. Thin Drifting Nocturnal Clouds catching warm fiery lantern underglow
        if (y > 0.01) {
          vec2 cUv1 = d.xz / (y + 0.24) * 1.35 + vec2(uTime * 0.007, uTime * 0.003);
          vec2 cUv2 = d.xz / (y + 0.32) * 2.25 - vec2(uTime * 0.005, uTime * 0.002);
          float c1 = fbm(cUv1);
          float c2 = fbm(cUv2);
          float cloudVal = c1 * 0.65 + c2 * 0.35;
          float cloudMask = smoothstep(0.56, 0.88, cloudVal) * smoothstep(0.02, 0.18, y) * (1.0 - smoothstep(0.65, 0.95, y) * 0.5);
          vec3 darkCloudTint = vec3(0.018, 0.007, 0.002);
          vec3 warmUnderRim = vec3(0.36, 0.10, 0.008) * exp(-y * 6.5);
          col = mix(col, darkCloudTint + warmUnderRim, cloudMask * 0.42);
        }

        // 6. Crisp Pinpoint Twinkling Stars (soft circular points, zero rigid cross sprites)
        if (y > 0.04) {
          float starVis = smoothstep(0.04, 0.22, y) * (1.0 - smoothstep(0.9965, 0.9990, moonDot));
          // Layer 1: bright primary stars
          vec2 uvA = d.xz / (y + 0.35) * 140.0;
          vec2 idA = floor(uvA);
          vec2 fA = fract(uvA) - 0.5;
          float rA = hash21(idA);
          if (rA > 0.986) {
            vec2 off = (vec2(hash21(idA + 17.3), hash21(idA + 53.7)) - 0.5) * 0.62;
            float dist = length(fA - off);
            float pt = exp(-dist * dist * 46.0);
            float tw = 0.65 + 0.35 * sin(uTime * 2.4 + rA * 180.0);
            vec3 tint = mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.88, 0.72), fract(rA * 93.1));
            col += tint * pt * tw * starVis * 0.92;
          }
          // Layer 2: faint background star dust
          vec2 uvB = d.xz / (y + 0.42) * 260.0;
          vec2 idB = floor(uvB);
          vec2 fB = fract(uvB) - 0.5;
          float rB = hash21(idB + 91.7);
          if (rB > 0.982) {
            float dist = length(fB);
            float pt = exp(-dist * dist * 34.0);
            float tw = 0.60 + 0.40 * sin(uTime * 1.9 + rB * 210.0);
            col += vec3(0.68, 0.78, 0.96) * pt * tw * starVis * 0.42;
          }
        }

        // Below horizon blends smoothly into deep nocturnal alpine ink abyss
        if (y < 0.0) {
          col = mix(col, vec3(0.002, 0.005, 0.014), (1.0 - smoothstep(-0.15, 0.0, y)));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false
  });
}

export function createLanternMirrorWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uMidEnergy: { value: 0 },
      uRippleStrength: { value: 1.0 },
      uMoonDir: { value: LANTERN_MOON_DIR.clone() }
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
      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uMidEnergy;
      uniform float uRippleStrength;
      uniform vec3 uMoonDir;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 45.32);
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

      float fbmWater(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = rot * p * 2.07 + vec2(13.1, 7.7);
          a *= 0.5;
        }
        return v;
      }

      // Rotated 5-octave domain-warped capillary wave height field (precomputed domain warp q for 3x faster ALU)
      float waterHeightWarped(vec2 p, vec2 q, float t, float capAtten) {
        vec2 pw = p + (q - 0.5) * 4.4;

        // 5 non-collinear rotated directional wave octaves
        float h = 0.0;
        h += sin(dot(pw, vec2(0.92, 0.39)) * 0.34 + t * 0.82) * 0.042;
        h += sin(dot(pw, vec2(-0.48, 0.88)) * 0.58 - t * 0.71) * 0.032;
        h += sin(dot(pw, vec2(0.76, -0.65)) * 1.12 + t * 1.08 + q.x * 2.1) * 0.020 * (0.45 + 0.55 * capAtten);
        h += sin(dot(pw, vec2(-0.85, -0.53)) * 2.25 - t * 1.42 + q.y * 2.6) * 0.011 * capAtten;
        h += sin(dot(pw, vec2(0.32, 0.95)) * 4.10 + t * 1.85) * 0.0055 * capAtten;
        h += (noise2(pw * 1.85 + vec2(t * 0.38, -t * 0.32)) - 0.5) * 0.018 * (0.4 + 0.6 * capAtten);
        return h;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float dist = length(p - cameraPosition.xz);
        vec3 moonDir = normalize(uMoonDir);
        float capAtten = exp(-dist * 0.0115);

        // Compute slow domain-warp once per pixel instead of 3x
        vec2 q = vec2(
          fbmWater(p * 0.068 + vec2(uTime * 0.036, -uTime * 0.024)),
          fbmWater(p * 0.068 + vec2(5.3, 9.7) + vec2(-uTime * 0.028, uTime * 0.031))
        );

        // Domain-warped multi-octave finite-difference capillary normal
        float eps = 0.11;
        float hC = waterHeightWarped(p, q, uTime, capAtten);
        float hX = waterHeightWarped(p + vec2(eps, 0.0), q, uTime, capAtten);
        float hZ = waterHeightWarped(p + vec2(0.0, eps), q, uTime, capAtten);
        float dHx = ((hX - hC) / eps) * uRippleStrength * 1.05;
        float dHz = ((hZ - hC) / eps) * uRippleStrength * 1.05;

        vec3 N = normalize(vec3(-dHx, 1.0, -dHz));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = max(dot(N, V), 0.0);
        float fresnel = 0.04 + 0.96 * pow(1.0 - ndotv, 4.2);

        // Glass-still obsidian mirror water reflecting blazing Yi Peng liquid-gold lantern reflections
        vec3 deepWater = vec3(0.0005, 0.0002, 0.0001);
        vec3 skyWarm = vec3(0.008, 0.0022, 0.0004);
        vec3 horizonAmber = vec3(0.16, 0.038, 0.002);
        float forwardBias = (1.0 - smoothstep(-78.0, 24.0, p.y));
        vec3 reflSky = mix(skyWarm, horizonAmber, clamp(fresnel * 0.62 * (0.40 + 0.60 * forwardBias), 0.0, 0.72));
        vec3 col = mix(deepWater, reflSky, fresnel * 0.58);

        // Damp wet-stone & shoreline darkening near piers, islets & outer rocky perimeter
        float rShore = length(p);
        float shoreDamp = smoothstep(89.0, 102.0, rShore);
        float pierDamp = exp(-pow(max(0.0, abs(p.x) - 3.8), 2.0) * 0.85) * exp(-pow(max(0.0, max(13.8 - p.y, p.y - 29.8)), 2.0) * 0.85);
        float isletDamp =
          exp(-dot(p - vec2(-36.0, -18.0), p - vec2(-36.0, -18.0)) * 0.032) +
          exp(-dot(p - vec2(28.0, -22.0), p - vec2(28.0, -22.0)) * 0.038) +
          exp(-dot(p - vec2(14.0, -4.0), p - vec2(14.0, -4.0)) * 0.065) +
          exp(-dot(p - vec2(0.0, -56.0), p - vec2(0.0, -56.0)) * 0.016) +
          exp(-dot(p - vec2(0.0, -78.0), p - vec2(0.0, -78.0)) * 0.008) +
          exp(-dot(p - vec2(-56.0, -52.0), p - vec2(-56.0, -52.0)) * 0.032) +
          exp(-dot(p - vec2(56.0, -52.0), p - vec2(56.0, -52.0)) * 0.032);
        float wetEdge = clamp(shoreDamp * 0.65 + pierDamp * 0.55 + isletDamp * 0.50, 0.0, 0.72);
        col *= (1.0 - wetEdge * 0.48);

        // Mirror-crisp silvery-blue Moon Glitter Path broken across capillary facets (no milky grey wash)
        vec3 R = reflect(-V, N);
        float moonSpecTight = pow(max(dot(R, moonDir), 0.0), 320.0);
        float moonSpecSoft = pow(max(dot(R, moonDir), 0.0), 80.0);
        col += vec3(0.65, 0.78, 1.0) * (moonSpecTight * 0.85 + moonSpecSoft * 0.020);

        // Rich molten-gold & fiery amber shimmering reflection columns from Pagoda, Sky Lanterns, Gates & Hoa Dang
        float capSparkle = pow(clamp(0.5 + 0.5 * (N.x * 13.5 - N.z * 11.0 + (hC * 14.0)), 0.0, 1.0), 3.0);
        float glintTight = pow(max(dot(R, normalize(vec3(0.0, 0.14, -0.99))), 0.0), 58.0);
        float glintSkyL = pow(max(dot(R, normalize(vec3(-0.24, 0.20, -0.95))), 0.0), 34.0);
        float glintSkyR = pow(max(dot(R, normalize(vec3(0.24, 0.20, -0.95))), 0.0), 34.0);
        float rippleBreak = 0.14 + 0.86 * capSparkle;

        float colPagoda = exp(-p.x * p.x * 0.024) * (1.0 - smoothstep(-78.0, 16.0, p.y));
        float colBridge = exp(-(p.x + 24.0) * (p.x + 24.0) * 0.028) * (1.0 - smoothstep(-32.0, 14.0, p.y));
        float colGate = exp(-(p.x - 28.0) * (p.x - 28.0) * 0.028) * (1.0 - smoothstep(-32.0, 14.0, p.y));
        float colToriiNW = exp(-(p.x + 56.0) * (p.x + 56.0) * 0.036) * (1.0 - smoothstep(-56.0, -24.0, p.y));
        float colToriiNE = exp(-(p.x - 56.0) * (p.x - 56.0) * 0.036) * (1.0 - smoothstep(-56.0, -24.0, p.y));
        float colFlanks = (exp(-(p.x + 48.0) * (p.x + 48.0) * 0.012) + exp(-(p.x - 48.0) * (p.x - 48.0) * 0.012)) * (1.0 - smoothstep(-56.0, 28.0, p.y)) * 0.34;
        float colShore = (1.0 - smoothstep(-92.0, -28.0, p.y)) * 0.32;
        float fgLanternGlow = exp(-pow(p.y - 6.0, 2.0) * 0.010) * (0.30 + 0.70 * exp(-p.x * p.x * 0.008)) * 0.22;

        // Pinpoint warm lantern capillary micro-glints across dark water
        float capGlint = pow(clamp(0.5 + 0.5 * (N.x * 18.0 + N.z * 16.0), 0.0, 1.0), 11.0) * (0.35 + 0.65 * forwardBias);

        float audioPulse = 1.0 + uBassEnergy * 0.14 + uMidEnergy * 0.10;
        float warmRefl = (colPagoda * 1.10 + colBridge * 0.70 + colGate * 0.70 + colToriiNW * 0.52 + colToriiNE * 0.52 + colFlanks * 0.85 + colShore * 0.90 + fgLanternGlow * 0.75) * rippleBreak;
        float skyLanternShimmer = (glintTight * 0.82 + glintSkyL * 0.48 + glintSkyR * 0.48) * (0.22 + 0.78 * capSparkle);
        col += vec3(2.40, 0.56, 0.018) * warmRefl * (0.045 + 0.24 * fresnel) * audioPulse;
        col += vec3(2.90, 0.88, 0.032) * (skyLanternShimmer + capGlint * 0.28) * (0.055 + 0.28 * fresnel) * audioPulse;

        // Warm amber-obsidian edge fade into fiery horizon mist
        float farFade = smoothstep(90.0, 290.0, dist);
        col = mix(col, vec3(0.022, 0.006, 0.001), farFade * 0.68);

        // Keep water glass-clear so renderOrder=1 mirrored sky lanterns reflect crisply at Yi Peng brightness!
        float alpha = mix(0.28, 0.62, clamp(fresnel * 0.65 + farFade * 0.35, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false
  });
}

/**
 * Photorealistic 3D Hoi An Silk/Paper Lantern Material for foreground piers, gateways,
 * arches, pavilions, towers, and bridges.
 * Features blazing warm #fff2c2 internal candle core fading gracefully through saturated
 * #ff8a2b amber / crimson / ivory silk paper, subtle dark bamboo rib rings, vertical pleats,
 * silk weave micro-grain, and live candle flicker (eliminating flat beige ovals!).
 */
export function createSilkLanternGlowMaterial(options?: {
  hue?: 'amber' | 'crimson' | 'ivory' | 'gold';
  ribCount?: number;
}): THREE.ShaderMaterial {
  const hue = options?.hue ?? 'amber';
  const ribCount = options?.ribCount ?? 10.0;
  const bodyColor =
    hue === 'crimson'
      ? new THREE.Color(1.95, 0.14, 0.002)
      : hue === 'ivory'
        ? new THREE.Color(2.15, 0.88, 0.015)
        : hue === 'gold'
          ? new THREE.Color(2.25, 0.80, 0.004)
          : new THREE.Color(2.10, 0.64, 0.002);
  const edgeColor =
    hue === 'crimson'
      ? new THREE.Color(0.50, 0.025, 0.001)
      : hue === 'ivory'
        ? new THREE.Color(0.75, 0.22, 0.003)
        : new THREE.Color(0.72, 0.16, 0.001);

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uCoreColor: { value: new THREE.Color(3.10, 1.58, 0.08) },
      uBodyColor: { value: bodyColor },
      uEdgeColor: { value: edgeColor },
      uRibCount: { value: ribCount }
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vLocalPos = position;
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      uniform vec3 uCoreColor;
      uniform vec3 uBodyColor;
      uniform vec3 uEdgeColor;
      uniform float uRibCount;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = abs(dot(N, V));

        // Normalized vertical profile across lantern belly (works for any radius/height scale)
        float hNorm = clamp(vUv.y, 0.0, 1.0);
        float belly = exp(-pow((hNorm - 0.37) * 3.15, 2.0));

        // Subsurface internal candle transmission peaks toward viewer-facing candle heart
        float centerTrans = pow(clamp(ndotv, 0.04, 1.0), 1.15);
        float coreMask = clamp(belly * (0.28 + 0.82 * centerTrans), 0.0, 1.0);

        // Bamboo horizontal rib hoops & vertical silk-frame splines (crisp dark silhouette contrast)
        float horizRib = smoothstep(0.84, 0.96, abs(sin(hNorm * 3.14159 * uRibCount)));
        float az = atan(vLocalPos.z, vLocalPos.x);
        float vertRib = smoothstep(0.90, 0.98, abs(cos(az * 6.0)));
        float ribDarken = max(horizRib * 0.85, vertRib * 0.65);

        // Translucent handmade washi / silk mulberry paper fiber & fine weave mottling
        float fiberA = sin(hNorm * 78.0 + sin(az * 9.0) * 1.4) * cos(az * 34.0 + hNorm * 14.0);
        float fiberB = sin(hNorm * 142.0 - az * 22.0) * cos(hNorm * 43.0 + az * 17.0);
        float paperMottle = 0.88 + 0.08 * fiberA + 0.04 * fiberB;

        // Live subtle candle flicker keyed subtly to world position
        float phase = vWorldPos.x * 0.7 + vWorldPos.z * 0.5;
        float flicker = 0.92 + 0.08 * sin(uTime * 5.4 + phase) + 0.04 * sin(uTime * 11.7 + phase * 1.9) + uBassEnergy * 0.12;

        // Silhouette edge warmth (grazing edges drop into rich tangerine-amber/crimson instead of uniform plastic)
        vec3 silkCol = mix(uEdgeColor, uBodyColor, smoothstep(0.08, 0.84, ndotv));
        vec3 col = mix(silkCol, uCoreColor, pow(coreMask, 2.05) * 0.84);
        col *= (1.0 - ribDarken * 0.76) * paperMottle * flicker;

        // Subtle top/bottom bamboo collar darkening
        float collarShade = (1.0 - smoothstep(0.0, 0.10, hNorm)) + smoothstep(0.90, 1.0, hNorm);
        col = mix(col, vec3(0.06, 0.025, 0.012), clamp(collarShade * 0.82, 0.0, 0.90));

        float dist = length(vWorldPos - cameraPosition);
        float distFade = exp(-dist * 0.0045);
        vec3 dimSkyHaze = vec3(0.014, 0.025, 0.062);
        gl_FragColor = vec4(mix(dimSkyHaze, col, distFade), 1.0);
      }
    `,
    side: THREE.DoubleSide
  });
}

/**
 * Soft Volumetric Air-Glow Halo around key 3D silk lanterns so lanterns emit warm ambient
 * atmospheric bloom without hard geometry edges.
 */
export function createSoftLanternHaloMaterial(options?: {
  color?: string;
  intensity?: number;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(options?.color ?? '#ff8c2e') },
      uIntensity: { value: options?.intensity ?? 0.22 }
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
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 n = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = abs(dot(n, V));
        float glow = pow(ndotv, 4.8);
        float pulse = 0.92 + 0.08 * sin(uTime * 4.6 + vWorldPos.x * 0.9 + vWorldPos.z * 0.7);
        float dist = length(vWorldPos - cameraPosition);
        float distFade = exp(-dist * 0.0095);
        float a = glow * uIntensity * pulse * distFade * 0.62;
        if (a < 0.004) discard;
        gl_FragColor = vec4(uColor * a * 1.5, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide
  });
}

/**
 * Recessed Rice-Paper / Shoji Lattice Interior Window Glow Material.
 * Replaces pasted flat orange rectangles on huts, teahouses, and pagodas with a warm
 * candlelit interior gradient (bright warm hearth center fading softly toward shadowed timber frame).
 */
export function createRecessedLatticeWindowMaterial(options?: {
  warmth?: number;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWarmth: { value: options?.warmth ?? 1.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uWarmth;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        // Warm interior candle glow strongest in lower-center, fading smoothly into dark frame shadows
        vec2 c = vUv - vec2(0.5, 0.42);
        float rad = length(c * vec2(1.45, 1.65));
        float hearth = exp(-rad * rad * 3.4);
        float frameAO = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x)) *
                        smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.84, 1.0, vUv.y));

        // Fine translucent rice-paper texture grain
        float grain = 0.94 + 0.06 * sin(vUv.x * 65.0) * cos(vUv.y * 45.0);
        float flicker = 0.93 + 0.07 * sin(uTime * 4.1 + vWorldPos.x * 0.4 + vWorldPos.z * 0.3);

        vec3 outerPaper = vec3(0.55, 0.10, 0.010);
        vec3 midPaper = vec3(1.85, 0.52, 0.032);
        vec3 innerHearth = vec3(3.40, 1.65, 0.26);

        vec3 col = mix(outerPaper, midPaper, smoothstep(0.0, 0.72, hearth));
        col = mix(col, innerHearth, pow(hearth, 1.8) * 0.78);
        col *= (0.35 + 0.65 * frameAO) * grain * flicker * uWarmth;

        float dist = length(vWorldPos - cameraPosition);
        float distFade = exp(-dist * 0.0055);
        vec3 dimSkyHaze = vec3(0.014, 0.025, 0.062);
        gl_FragColor = vec4(mix(dimSkyHaze, col, distFade), 1.0);
      }
    `,
    side: THREE.DoubleSide
  });
}

/**
 * Rippled Broken-Wave Vertical Water Reflection Material for illuminated lanterns, windows,
 * and pagodas (replacing flat opaque orange reflection blocks).
 */
export function createWaterColumnReflectionMaterial(options?: {
  color?: string;
  opacity?: number;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(options?.color ?? '#ff8822') },
      uOpacity: { value: options?.opacity ?? 0.38 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        float depth = max(0.0, -vWorldPos.y);
        // Horizontal + cross-wave slicing so reflections break into organic liquid shimmer bands
        float w1 = 0.5 + 0.5 * sin(depth * 9.5 + uTime * 2.4 + vWorldPos.x * 1.65);
        float w2 = 0.5 + 0.5 * cos(depth * 14.5 - uTime * 1.85 - vWorldPos.x * 1.35 + vWorldPos.z * 1.4);
        float slice = smoothstep(0.24, 0.86, w1 * 0.62 + w2 * 0.38);

        // Soft lateral & vertical edge feathering (never hard box edges)
        float latFade = smoothstep(0.0, 0.25, vUv.x) * (1.0 - smoothstep(0.75, 1.0, vUv.x));
        float vertFade = exp(-depth * 0.36) * smoothstep(0.0, 0.16, vUv.y) * (1.0 - smoothstep(0.82, 1.0, vUv.y));
        float dist = length(vWorldPos.xz - cameraPosition.xz);
        float distFade = exp(-dist * 0.011);

        float a = slice * latFade * vertFade * distFade * uOpacity;
        if (a < 0.005) discard;
        vec3 col = mix(uColor, vec3(1.35, 0.88, 0.35), slice * 0.42);
        gl_FragColor = vec4(col * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Soft Wave-Broken Water Bounce Glow Material for LandmarkWaterGlowPools.
 * Completely eliminates solid flat orange circular pads with zero hard borders.
 */
export function createWaterLightBounceMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 > 0.98) discard;

        // Smooth Gaussian core + zero circular border + broken water-ripple shimmer
        float radial = exp(-r2 * 5.8) * (1.0 - smoothstep(0.35, 0.96, sqrt(r2)));
        float w1 = 0.5 + 0.5 * sin(vWorldPos.z * 2.8 + uTime * 1.9 + vWorldPos.x * 0.9);
        float w2 = 0.5 + 0.5 * cos(vWorldPos.x * 2.2 - uTime * 1.45 + vWorldPos.z * 1.1);
        float waveMod = 0.25 + 0.75 * pow(w1 * 0.6 + w2 * 0.4, 2.2);

        float dist = length(vWorldPos.xz - cameraPosition.xz);
        float distFade = exp(-dist * 0.014);
        float a = radial * waveMod * distFade * (0.16 + uBassEnergy * 0.05);
        if (a < 0.003) discard;

        vec3 col = mix(vec3(1.55, 0.44, 0.025), vec3(2.65, 1.18, 0.16), radial);
        gl_FragColor = vec4(col * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Silvery-Gold Broken Moon Reflection Shimmer on Mirror Water (SubmergedCrescentReflection).
 */
export function createMoonWaterShimmerMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 > 0.98) discard;

        float lat = exp(-p.x * p.x * 8.0);
        float lon = exp(-p.y * p.y * 2.2) * (1.0 - smoothstep(0.55, 0.98, abs(p.y)));
        float bars = pow(0.5 + 0.5 * sin(vWorldPos.z * 4.4 + uTime * 2.2 + p.x * 3.0), 3.0);
        float sparkle = pow(0.5 + 0.5 * cos(vWorldPos.x * 5.2 - uTime * 1.7 + vWorldPos.z * 2.1), 4.0);

        float a = lat * lon * (0.28 * bars + 0.42 * bars * sparkle);
        if (a < 0.004) discard;
        vec3 col = mix(vec3(0.52, 0.68, 0.95), vec3(1.15, 1.05, 0.85), sparkle);
        gl_FragColor = vec4(col * a * 0.28, a * 0.28);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Ribbed Oiled-Paper Parasol Material for PaperUmbrellaRafts (eliminates flat orange cones).
 */
export function createOiledPaperParasolMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        float r = length(vLocalPos.xz);
        float ang = atan(vLocalPos.z, vLocalPos.x);
        float ribs = smoothstep(0.90, 0.985, abs(cos(ang * 12.0)));
        float rimBand = smoothstep(0.95, 1.15, r);
        float centerGlow = exp(-r * r * 2.4);
        float flicker = 0.93 + 0.07 * sin(uTime * 4.8 + vWorldPos.x);

        vec3 outerCol = vec3(0.42, 0.12, 0.03);
        vec3 innerCol = vec3(1.18, 0.56, 0.14);
        vec3 col = mix(outerCol, innerCol, centerGlow) * flicker;
        col = mix(col, vec3(0.14, 0.06, 0.02), max(ribs * 0.65, rimBand * 0.82));

        gl_FragColor = vec4(col, 0.94);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide
  });
}

/**
 * 360° Layered Mountain & Wooded Riverbank Backdrop Shader.
 * Renders dark nocturnal indigo-slate forested ridges catching cool silver-blue moonlight rims
 * on peaks, subtle warm festival amber glow along the inner lakeside edge, and low lake mist.
 */
export function createHorizonMountainMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMoonDir: { value: LANTERN_MOON_DIR.clone() }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vRidgeHeight;
      varying float vRingRadius;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vRidgeHeight = uv.y;
        vRingRadius = length(wp.xz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uMoonDir;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vRidgeHeight;
      varying float vRingRadius;

      float hashM(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noiseM(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hashM(i), hashM(i + vec2(1.0, 0.0)), f.x),
          mix(hashM(i + vec2(0.0, 1.0)), hashM(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float fbmM(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * noiseM(p);
          p = rot * p * 2.08 + vec2(9.2, 5.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 n = normalize(vWorldNormal);
        vec3 moonDir = normalize(uMoonDir);
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Multi-scale FBM rocky crag & forested mountain slope relief
        vec2 mUv = vWorldPos.xz * 0.045;
        float crag = fbmM(mUv + vec2(vWorldPos.y * 0.08, 0.0));
        float ridgeRock = 1.0 - abs(noiseM(mUv * 2.3 + vec2(3.1, -2.4)) * 2.0 - 1.0);
        float forestCanopy = fbmM(vWorldPos.xz * 0.24 + vec2(11.4, 7.2));

        // Perturb mountain normal subtly for crisp limestone/granite rock facets
        float gx = fbmM(mUv + vec2(0.18, 0.0)) - crag;
        float gz = fbmM(mUv + vec2(0.0, 0.18)) - crag;
        vec3 pertN = normalize(n + vec3(-gx * 1.85, 0.35 * (ridgeRock - 0.5), -gz * 1.85));

        float ndl = max(dot(pertN, moonDir), 0.0);
        float rim = pow(1.0 - max(dot(pertN, V), 0.0), 3.2);

        // Dark warm espresso-obsidian silhouettes catching rich fiery orange festival glow at foothills
        vec3 forestSlope = mix(vec3(0.0010, 0.0006, 0.0004), vec3(0.0028, 0.0014, 0.0008), forestCanopy);
        vec3 rockFace = mix(vec3(0.0025, 0.0012, 0.0008), vec3(0.0065, 0.0028, 0.0014), ridgeRock * 0.65 + crag * 0.35);
        float rockExposure = smoothstep(0.35, 0.88, vRidgeHeight + (crag - 0.5) * 0.30);
        vec3 col = mix(forestSlope, rockFace, rockExposure);

        // Subtle warm golden rim on upper ridge crests
        col += vec3(0.022, 0.009, 0.002) * (ndl * 0.36 + rim * 0.28) * smoothstep(0.45, 0.96, vRidgeHeight);

        // Fiery orange-amber festival glow kissing lower foothills
        float forwardShore = (1.0 - smoothstep(-130.0, -10.0, vWorldPos.z));
        float warmBounce = exp(-max(vWorldPos.y, 0.0) * 0.14) * forwardShore;
        col += vec3(0.14, 0.032, 0.002) * warmBounce * (0.45 + 0.55 * crag);

        // Warm amber-black nocturnal valley haze separating the 3 mountain rings
        float ringSep = smoothstep(140.0, 200.0, vRingRadius) * 0.22 + smoothstep(235.0, 325.0, vRingRadius) * 0.28;
        float valleyMist = exp(-max(vWorldPos.y + 0.8, 0.0) * 0.16) * (0.58 + 0.42 * crag);
        vec3 mistCol = mix(vec3(0.016, 0.0045, 0.0008), vec3(0.085, 0.022, 0.002), forwardShore * 0.62);
        col = mix(col, mistCol, clamp(valleyMist * 0.58 + ringSep, 0.0, 0.78));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide
  });
}

/**
 * Sky Lantern Material (used for rising 3D sky lanterns AND their rippled water reflections).
 * Choreographs an organic S-curve / diagonal river flow toward the Moon, rich tangerine-gold
 * translucent silk lighting, atmospheric perspective haze, and clean wave-broken reflections.
 */
export function createSkyLanternMaterial(isReflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uMidEnergy: { value: 0 },
      uWindStrength: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aBasePos;   // xyz = base anchor, w = vertical travel range
      attribute vec4 aParams;    // x = phase, y = riseSpeed, z = swayRadius, w = scale
      attribute float aTint;     // 0..1 warm palette variation (tangerine -> amber -> gold)

      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uWindStrength;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vNormalDir;
      varying float vFlicker;
      varying float vTint;
      varying float vAltitude;
      varying float vDist;
      varying float vRiverWeight;
      varying float vBirthT;

      void main() {
        float phase = aParams.x;
        float speed = aParams.y;
        float swayR = aParams.z * uWindStrength;
        float sc = aParams.w;
        float travelH = max(18.0, aBasePos.w);

        // Seamless vertical cycling starting low near the lake with buoyant hot-air launch
        float rawY = aBasePos.y + uTime * speed;
        float cyclePos = mod(rawY, travelH);
        float birthT = smoothstep(0.0, 8.5, cyclePos);
        // Gentle buoyant acceleration curve emerging from beneath the water/ground
        float cycY = cyclePos - 1.1;

        // Gentle helical breeze sway + warm thermal lift-off spiral during birth
        float tSway = uTime * 0.42 + phase;
        float launchSpin = (1.0 - birthT) * 1.4;
        float dx = sin(tSway + launchSpin) * swayR + cos(tSway * 0.61 + phase) * swayR * 0.45;
        float dz = cos(tSway * 0.83 + phase * 1.3 + launchSpin) * swayR;

        // S-curve diagonal sky-river centerline rising gracefully from far waterfront toward Moon
        float riverCenterX = -16.0 + sin(cycY * 0.048) * 18.0 + cycY * 0.34;
        float distFromRiver = abs(aBasePos.x - riverCenterX);
        float inForwardHalf = (1.0 - smoothstep(-35.0, 10.0, aBasePos.z));
        float riverMask = exp(-(distFromRiver * distFromRiver) / (680.0 + cycY * 14.0)) * inForwardHalf;
        vRiverWeight = clamp(0.28 + 0.72 * riverMask, 0.25, 1.0);

        // Subtle pier-spawn clearance & near-lens push without carving a visible hole in the sky
        vec3 centerWorld = vec3(aBasePos.x + dx, cycY, aBasePos.z + dz);
        float camClear = length(centerWorld.xz - vec2(0.0, 22.0));
        if (camClear < 7.5 && centerWorld.y < 7.0) {
          centerWorld.y += (7.5 - camClear) * 0.55;
          cycY = centerWorld.y;
        }
        ${!isReflection ? `
        vec3 camDiff = centerWorld - cameraPosition;
        float camDist = length(camDiff);
        if (camDist < 3.6) {
          vec3 pushDir = camDist > 0.01 ? normalize(vec3(camDiff.x, max(camDiff.y, 0.45), camDiff.z)) : vec3(0.0, 1.0, 0.0);
          centerWorld += pushDir * (3.6 - camDist) * 1.05;
          cycY = centerWorld.y;
        }
        ` : ''}

        // Hot-air paper inflation + subtle elastic puff as the lantern ignites and unfurls
        float inflate = mix(0.24, 1.0, pow(birthT, 0.52)) * (1.0 + 0.14 * sin(birthT * 3.14159) * (1.0 - birthT));
        float topShrink = 1.0 - smoothstep(travelH - 12.0, travelH, cyclePos) * 0.45;
        float effScale = sc * mix(0.86, 1.42, vRiverWeight) * inflate * topShrink;

        // Gentle tilt with breeze
        float tiltX = sin(tSway * 1.15) * 0.11 * uWindStrength;
        float tiltZ = cos(tSway * 0.95) * 0.11 * uWindStrength;
        vec3 lp = position * effScale;
        float cx = cos(tiltX); float sx = sin(tiltX);
        float cz = cos(tiltZ); float sz = sin(tiltZ);
        vec3 tilted = vec3(
          lp.x * cz - lp.y * sz,
          lp.x * sz + lp.y * cz,
          lp.z
        );
        tilted = vec3(
          tilted.x,
          tilted.y * cx - tilted.z * sx,
          tilted.y * sx + tilted.z * cx
        );

        vec3 tiltedNormal = vec3(
          normal.x * cz - normal.y * sz,
          normal.x * sz + normal.y * cz,
          normal.z
        );
        tiltedNormal = vec3(
          tiltedNormal.x,
          tiltedNormal.y * cx - tiltedNormal.z * sx,
          tiltedNormal.y * sx + tiltedNormal.z * cx
        );

        vec3 worldPos = centerWorld + tilted;

        ${isReflection ? `
        // Mirror across water surface y = 0 with gentle vertical stretch & water ripple wobble
        worldPos.y = -worldPos.y;
        float depthBelow = abs(worldPos.y);
        float waveA = sin(worldPos.z * 0.55 + uTime * 2.1 + phase * 3.0);
        float waveB = cos(worldPos.x * 0.48 - uTime * 1.65 + depthBelow * 0.25);
        float wobble = (waveA * 0.6 + waveB * 0.4) * (0.14 + min(depthBelow * 0.042, 1.45));
        worldPos.x += wobble;
        worldPos.z += waveB * (0.09 + min(depthBelow * 0.025, 0.72));
        worldPos.y *= 1.12 + 0.05 * sin(uTime * 1.9 + phase);
        ` : ''}

        vLocalPos = position;
        vWorldPos = worldPos;
        vNormalDir = normalize(tiltedNormal);
        vFlicker = 0.88 + 0.12 * sin(uTime * 4.8 + phase * 9.0) + 0.05 * sin(uTime * 11.3 + phase * 17.0) + uBassEnergy * 0.15;
        vTint = aTint;
        vAltitude = cycY;
        vDist = length(worldPos - cameraPosition);
        vBirthT = birthT;

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uMidEnergy;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vNormalDir;
      varying float vFlicker;
      varying float vTint;
      varying float vAltitude;
      varying float vDist;
      varying float vRiverWeight;
      varying float vBirthT;

      void main() {
        float h = clamp((vLocalPos.y + 0.55) / 1.1, 0.0, 1.0);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = abs(dot(normalize(vNormalDir), V));

        // Internal flame sits tightly at the lower burner opening (h ~ 0.15) so upper 75% glows pure fiery orange!
        float coreDelta = (h - 0.15) * 4.2;
        float coreGlow = exp(-(coreDelta * coreDelta)) * (0.48 + 0.52 * pow(ndotv, 0.65));
        float upperShade = (1.0 - smoothstep(0.28, 0.98, h));

        // Bamboo pleats, horizontal washi ribs & subtle paper-fiber grain
        float angle = atan(vLocalPos.z, vLocalPos.x);
        float ribs = 0.88 + 0.12 * cos(angle * 8.0);
        float hHoops = 1.0 - 0.20 * smoothstep(0.88, 0.98, abs(sin(h * 3.14159 * 7.0)));
        float fiber = 0.94 + 0.06 * sin(h * 64.0 + angle * 5.0) * cos(angle * 24.0);
        float rimBand = (1.0 - smoothstep(0.015, 0.06, h));

        // Pure molten Yi Peng golden-orange fire (Hue 30-38° through ACES, zero salmon-pink!)
        vec3 coreCol = vec3(3.15, 1.62, 0.08);
        vec3 midCol = mix(vec3(1.92, 0.56, 0.001), vec3(2.28, 0.86, 0.003), vTint);
        vec3 topCol = mix(vec3(0.85, 0.18, 0.0005), vec3(1.18, 0.32, 0.001), vTint);

        // Bottom-to-top candle ignition sweep + warm golden lift-off flare
        float igniteWave = smoothstep(0.0, 1.0, vBirthT * 1.55 - h * 0.48);
        float igniteFlash = exp(-pow((vBirthT - 0.30) * 5.0, 2.0));
        vec3 flashCol = vec3(3.8, 2.35, 0.48) * igniteFlash * (0.45 + 0.55 * (1.0 - h));

        vec3 paperCol = mix(topCol, midCol, upperShade * (0.50 + 0.50 * ndotv));
        paperCol = mix(paperCol, coreCol, coreGlow * 0.84);
        paperCol *= ribs * hHoops * fiber * (vFlicker + uMidEnergy * 0.08) * (0.28 + 0.72 * igniteWave);
        paperCol += flashCol;
        paperCol = mix(paperCol, vec3(0.12, 0.02, 0.002), rimBand * 0.65);

        // Warm deep-orange atmospheric attenuation
        float distFade = exp(-vDist * 0.0036);
        float hazeAmt = clamp(1.0 - exp(-vDist * 0.0038), 0.0, 0.36);
        vec3 hazeTint = vec3(0.45, 0.08, 0.002);
        paperCol = mix(paperCol, hazeTint, hazeAmt * 0.32);

        ${isReflection ? `
        // Mirror-bright Yi Peng upside-down lantern reflections shimmering cleanly on glass-still water!
        float altFade = exp(-vAltitude * 0.026);
        float reflDistFade = exp(-vDist * 0.0085);
        float waveSlice = smoothstep(0.06, 0.72, 0.5 + 0.5 * sin(vWorldPos.z * 2.6 + vWorldPos.x * 1.2 + uTime * 1.8));
        float reflIntensity = 0.88 * altFade * reflDistFade * (0.45 + 0.55 * waveSlice) * (0.65 + 0.35 * vRiverWeight);
        vec3 finalCol = paperCol * reflIntensity;
        float alpha = clamp(reflIntensity * 1.12, 0.0, 0.92);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(finalCol, alpha);
        ` : `
        float spawnFade = smoothstep(-0.6, 1.2, vAltitude);
        float topFade = (1.0 - smoothstep(72.0, 104.0, vAltitude));
        float lifeVis = spawnFade * topFade;
        if (lifeVis < 0.02) discard;
        vec3 baseLantern = paperCol * (0.80 + 0.20 * vRiverWeight);
        vec3 finalLantern = mix(vec3(0.42, 0.07, 0.002), baseLantern, clamp(distFade * smoothstep(0.06, 0.38, lifeVis), 0.52, 1.0));
        gl_FragColor = vec4(finalLantern, 1.0);
        `}
      }
    `,
    transparent: isReflection,
    depthWrite: !isReflection,
    blending: isReflection ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide,
    userData: isReflection ? {} : { lanternRootKind: 0 }
  });
}

/**
 * Floating Lotus Water Lantern ("Đèn Hoa Đăng") Material.
 * Translucent glowing petals illuminated by an inner candle flame, with curated clear
 * center mirror-water channels and liquid-rippled underwater reflections.
 */
export function createHoaDangMaterial(isReflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uMidEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aBasePos;   // x, z anchor, y = orbit radius, w = drift speed
      attribute vec4 aParams;    // x = phase, y = scale, z = petalTint (0=gold,0.5=lotus-pink,1=ivory), w = rotY

      uniform float uTime;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying float vTint;
      varying float vFlicker;
      varying float vDist;
      varying float vChannelFade;

      void main() {
        float phase = aParams.x;
        // Restrain oversized scales so foreground lotuses read as refined hand-crafted flowers
        float sc = min(aParams.y, 0.88);
        float orbitR = aBasePos.y;
        float driftSpd = aBasePos.w;

        // Gentle circular & meandering water current drift
        float ang = uTime * driftSpd + phase;
        float wx = aBasePos.x + cos(ang) * orbitR;
        float wz = aBasePos.z + sin(ang * 0.82 + phase) * orbitR;

        // Keep clear dark mirror-water lane down the center lagoon (|wx| < 5.0, wz in [-42..12])
        float inCenterLane = (1.0 - smoothstep(3.2, 6.2, abs(wx))) * smoothstep(-44.0, -34.0, wz) * (1.0 - smoothstep(8.0, 14.0, wz));
        float pushSide = wx >= 0.0 ? 1.0 : -1.0;
        wx += pushSide * inCenterLane * 4.8;
        vChannelFade = 1.0 - inCenterLane * 0.35;

        // Gentle bobbing & rocking on micro-waves
        float bob = sin(uTime * 1.55 + phase * 5.0 + wx * 0.25) * 0.018;
        float rockX = sin(uTime * 1.25 + phase * 3.1) * 0.055;
        float rockZ = cos(uTime * 1.10 + phase * 2.7) * 0.055;

        float ry = aParams.w + uTime * 0.08 * (mod(phase * 10.0, 2.0) - 1.0);
        vec3 lp = position * sc;
        if (position.y > 0.14 && length(position.xz) < 0.09) {
          float tipF = clamp((position.y - 0.14) / 0.16, 0.0, 1.0);
          lp.x += sin(uTime * 9.5 + phase * 17.0) * 0.012 * tipF * sc;
          lp.z += cos(uTime * 8.2 + phase * 13.0) * 0.010 * tipF * sc;
          lp.y += sin(uTime * 11.4 + phase * 19.0) * 0.014 * tipF * sc;
        }
        float cry = cos(ry); float sry = sin(ry);
        vec3 rot = vec3(lp.x * cry - lp.z * sry, lp.y, lp.x * sry + lp.z * cry);
        rot.y += rot.x * rockX + rot.z * rockZ;

        vec3 worldPos = vec3(wx, 0.025 + bob, wz) + rot;

        ${isReflection ? `
        worldPos.y = -worldPos.y - 0.025;
        float rip = sin(uTime * 2.4 + phase * 6.0 + worldPos.x * 1.2) * 0.065;
        worldPos.x += rip;
        worldPos.z += cos(uTime * 2.1 + phase * 5.0) * 0.045;
        worldPos.y *= 1.22;
        ` : ''}

        vLocalPos = position;
        vWorldPos = worldPos;
        vTint = aParams.z;
        vFlicker = 0.90 + 0.10 * sin(uTime * 6.2 + phase * 11.0);
        vDist = length(worldPos - cameraPosition);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uMidEnergy;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying float vTint;
      varying float vFlicker;
      varying float vDist;
      varying float vChannelFade;

      void main() {
        float r = length(vLocalPos.xz);
        float h = vLocalPos.y;

        // Central candle flame
        float isFlame = (1.0 - smoothstep(0.028, 0.10, r)) * smoothstep(0.11, 0.21, h);
        // Strong warm candle subsurface transmission near center, softening gracefully to outer petal tips
        float coreGlow = exp(-r * 6.2);

        // Radiant Yi Peng molten golden-orange & warm coral lotus petals
        vec3 lotusGold = vec3(2.20, 0.82, 0.004);
        vec3 lotusCoral = vec3(2.10, 0.34, 0.04);
        vec3 lotusAmberIvory = vec3(2.30, 1.02, 0.015);
        vec3 petalCol = vTint < 0.5
          ? mix(lotusGold, lotusCoral, vTint * 2.0)
          : mix(lotusCoral, lotusAmberIvory, (vTint - 0.5) * 2.0);

        // Warm subsurface glow strongest near center candle, rich darker edge at petal tips
        vec3 col = petalCol * (0.36 + 1.05 * coreGlow) * vFlicker;
        // Dark lotus leaf base at y < 0.03
        float isBase = (1.0 - smoothstep(0.005, 0.038, h));
        col = mix(col, vec3(0.010, 0.012, 0.006), isBase * 0.88);

        // Blazing HDR candle flame core
        vec3 flameCol = vec3(3.30, 1.72, 0.10) * (1.0 + uBassEnergy * 0.22 + uMidEnergy * 0.14);
        col = mix(col, flameCol, isFlame);

        float distFade = exp(-vDist * 0.009) * vChannelFade;

        ${isReflection ? `
        float waveSlice = smoothstep(0.10, 0.78, 0.5 + 0.5 * sin(vWorldPos.z * 4.2 + vWorldPos.x * 1.8 + uTime * 2.0));
        vec3 reflCol = col * 0.82 * distFade * (0.45 + 0.55 * waveSlice);
        float a = clamp(0.76 * distFade * (0.45 + 0.55 * waveSlice), 0.0, 0.85);
        if (a < 0.008) discard;
        gl_FragColor = vec4(reflCol, a);
        ` : `
        vec3 dimSkyHaze = vec3(0.020, 0.005, 0.001);
        gl_FragColor = vec4(mix(dimSkyHaze, col, distFade), 1.0);
        `}
      }
    `,
    transparent: isReflection,
    depthWrite: !isReflection,
    blending: isReflection ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Delicate Photorealistic Capillary Water Ripples around Floating Hoa Đăng.
 * Broken azimuthally by wave interference (ZERO solid cartoon grey/tan circle rings!).
 */
export function createHoaDangRippleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aBasePos;   // x, z anchor, y = orbit radius, w = drift speed
      attribute vec4 aParams;    // x = phase, y = scale, z = petalTint, w = rotY

      uniform float uTime;

      varying vec2 vUv;
      varying float vPhase;
      varying float vDist;

      void main() {
        float phase = aParams.x;
        float orbitR = aBasePos.y;
        float driftSpd = aBasePos.w;

        float ang = uTime * driftSpd + phase;
        float wx = aBasePos.x + cos(ang) * orbitR;
        float wz = aBasePos.z + sin(ang * 0.82 + phase) * orbitR;

        float inCenterLane = (1.0 - smoothstep(3.2, 6.2, abs(wx))) * smoothstep(-44.0, -34.0, wz) * (1.0 - smoothstep(8.0, 14.0, wz));
        wx += (wx >= 0.0 ? 1.0 : -1.0) * inCenterLane * 4.8;

        float discScale = 1.45 + min(aParams.y, 0.88) * 1.15;
        vec3 worldPos = vec3(wx + position.x * discScale, 0.011, wz + position.z * discScale);

        vUv = uv;
        vPhase = phase;
        vDist = length(worldPos - cameraPosition);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;

      varying vec2 vUv;
      varying float vPhase;
      varying float vDist;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float ang = atan(p.y, p.x);
        // Broken capillary wave crest modulation so rings never read as uniform cartoon lines
        float waveBreak = 0.22 + 0.78 * pow(max(0.0, 0.5 + 0.5 * sin(ang * 4.0 + uTime * 1.85 + vPhase * 3.0) * cos(ang * 3.0 - uTime * 1.25)), 1.5);

        float t1 = fract(uTime * 0.28 + vPhase);
        float t2 = fract(uTime * 0.28 + vPhase + 0.5);

        float d1 = (r - t1) * 20.0;
        float d2 = (r - t2) * 20.0;
        float ring1 = exp(-(d1 * d1)) * (1.0 - t1) * smoothstep(0.08, 0.26, t1);
        float ring2 = exp(-(d2 * d2)) * (1.0 - t2) * smoothstep(0.08, 0.26, t2);

        // Warm golden candlelight glow pool immediately beneath each lotus on dark water
        float corePool = exp(-r * r * 8.5) * 0.58;

        float ringInt = (ring1 * 0.24 + ring2 * 0.16) * waveBreak;
        float intensity = (ringInt + corePool) * (1.0 + uBassEnergy * 0.18);
        float distFade = exp(-vDist * 0.0135);

        vec3 warmAmber = vec3(1.85, 0.58, 0.05);
        vec3 moonCrest = vec3(0.32, 0.44, 0.72);
        vec3 col = mix(moonCrest, warmAmber, clamp(corePool * 2.8 + (1.0 - r) * 0.72, 0.0, 1.0)) * intensity * distFade;
        float alpha = clamp(intensity * distFade * 0.65, 0.0, 0.42);
        if (alpha < 0.006) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}

/**
 * Rising warm golden ember sparks drifting gently between the sky lanterns.
 */
export function createLanternEmberMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uPixelRatio: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aSize;

      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uPixelRatio;

      varying float vAlpha;

      void main() {
        vec3 pos = position;
        float travelH = 68.0;
        pos.y = mod(pos.y + uTime * aSpeed, travelH) + 0.8;
        pos.x += sin(uTime * 0.55 + aPhase) * 1.4;
        pos.z += cos(uTime * 0.48 + aPhase * 1.7) * 1.4;

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        float dist = max(1.0, -mv.z);
        gl_PointSize = clamp((aSize * uPixelRatio * 68.0) / dist, 1.2, 5.5);

        float twinkle = 0.52 + 0.48 * sin(uTime * 4.5 + aPhase * 13.0);
        float fadeH = smoothstep(0.8, 4.0, pos.y) * (1.0 - smoothstep(52.0, 68.0, pos.y));
        float distFade = exp(-dist * 0.012);
        vAlpha = twinkle * fadeH * distFade * (0.65 + uBassEnergy * 0.22);

        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float glow = exp(-d * d * 20.0);
        vec3 col = mix(vec3(1.85, 0.52, 0.025), vec3(3.40, 1.85, 0.35), glow);
        gl_FragColor = vec4(col * glow, glow * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}

/**
 * Ornate Brass-Framed Palace Lantern ("Đèn Đồng Khung Chạm & Tua Rua") Material.
 */
export function createBrassLanternMaterial(isReflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uMidEnergy: { value: 0 },
      uWindStrength: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aBasePos;   // xyz = anchor, w = vertical travel range
      attribute vec4 aParams;    // x = phase, y = riseSpeed, z = swayRadius, w = scale
      attribute float aTint;     // 0..1 warm bronze-gold variation

      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uWindStrength;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying float vFlicker;
      varying float vTint;
      varying float vAltitude;
      varying float vDist;

      void main() {
        float phase = aParams.x;
        float speed = aParams.y;
        float swayR = aParams.z * uWindStrength;
        float sc = aParams.w * 1.24;
        float travelH = max(16.0, aBasePos.w);
        float cyclePos = mod(aBasePos.y + uTime * speed, travelH);
        float birthT = smoothstep(0.0, 7.5, cyclePos);
        float inflate = mix(0.25, 1.0, pow(birthT, 0.52)) * (1.0 + 0.15 * sin(birthT * 3.14159) * (1.0 - birthT));
        float cycY = cyclePos - 1.0;
        float tSway = uTime * 0.38 + phase;
        float dx = sin(tSway + (1.0 - birthT) * 1.2) * swayR;
        float dz = cos(tSway * 0.78 + phase * 1.4 + (1.0 - birthT) * 1.2) * swayR;

        vec3 lp = position * (sc * inflate);
        if (position.y < -0.46) {
          float tasselFactor = (-0.46 - position.y) / 0.42;
          lp.x += sin(uTime * 2.1 + phase * 5.0) * 0.10 * tasselFactor * sc * uWindStrength;
          lp.z += cos(uTime * 1.7 + phase * 4.0) * 0.08 * tasselFactor * sc * uWindStrength;
        }

        float ry = uTime * 0.18 + phase;
        float cry = cos(ry); float sry = sin(ry);
        vec3 rot = vec3(lp.x * cry - lp.z * sry, lp.y, lp.x * sry + lp.z * cry);

        vec3 center = vec3(aBasePos.x + dx, cycY, aBasePos.z + dz);
        float camClear = length(center.xz - vec2(0.0, 22.0));
        if (camClear < 7.5 && center.y < 7.0) {
          center.y += (7.5 - camClear) * 0.55;
          cycY = center.y;
        }
        ${!isReflection ? `
        vec3 camDiffB = center - cameraPosition;
        float camDistB = length(camDiffB);
        if (camDistB < 3.6) {
          vec3 pushDirB = camDistB > 0.01 ? normalize(vec3(camDiffB.x, max(camDiffB.y, 0.45), camDiffB.z)) : vec3(0.0, 1.0, 0.0);
          center += pushDirB * (3.6 - camDistB) * 1.05;
          cycY = center.y;
        }
        ` : ''}

        vec3 worldPos = center + rot;

        ${isReflection ? `
        worldPos.y = -worldPos.y;
        float depthBelow = abs(worldPos.y);
        float waveA = sin(worldPos.z * 0.58 + uTime * 2.25 + phase * 2.5);
        float waveB = cos(worldPos.x * 0.50 - uTime * 1.75 + depthBelow * 0.24);
        worldPos.x += (waveA * 0.62 + waveB * 0.38) * (0.14 + min(depthBelow * 0.04, 1.4));
        worldPos.z += waveB * (0.09 + min(depthBelow * 0.022, 0.7));
        worldPos.y *= 1.10 + 0.05 * sin(uTime * 2.0 + phase);
        ` : ''}

        vLocalPos = position;
        vWorldPos = worldPos;
        vFlicker = 0.90 + 0.10 * sin(uTime * 5.2 + phase * 8.0) + uBassEnergy * 0.14;
        vTint = aTint;
        vAltitude = cycY;
        vDist = length(worldPos - cameraPosition);
        vBirthT = birthT;

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uMidEnergy;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying float vFlicker;
      varying float vTint;
      varying float vAltitude;
      varying float vDist;

      void main() {
        float y = vLocalPos.y;
        float ang = atan(vLocalPos.z, vLocalPos.x);

        float isTopCap = smoothstep(0.42, 0.47, y);
        float isBotCap = (1.0 - smoothstep(-0.39, -0.34, y)) * smoothstep(-0.50, -0.45, y);
        float isTassel = (1.0 - smoothstep(-0.52, -0.46, y));
        float ribLine = smoothstep(0.92, 0.985, abs(cos(ang * 3.0)));
        float isBrass = clamp(isTopCap + isBotCap + ribLine * (1.0 - isTassel) * 0.85, 0.0, 1.0);

        float h = clamp((y + 0.38) / 0.82, 0.0, 1.0);
        float coreDelta = (h - 0.38) * 2.5;
        float core = exp(-(coreDelta * coreDelta));
        vec3 coreCol = vec3(3.15, 1.62, 0.08);
        vec3 silkCol = mix(vec3(1.92, 0.58, 0.001), vec3(2.28, 0.88, 0.003), vTint);
        vec3 glowCol = mix(silkCol, coreCol, core * 0.80) * (vFlicker + uMidEnergy * 0.10);

        vec3 brassCol = vec3(0.42, 0.24, 0.08) * (0.75 + 0.65 * core);
        vec3 tasselCol = vec3(0.55, 0.12, 0.06) * (0.65 + 0.35 * vFlicker);

        vec3 col = mix(glowCol, brassCol, isBrass);
        col = mix(col, tasselCol, isTassel);

        float distFade = exp(-vDist * 0.0095);

        ${isReflection ? `
        float altFade = exp(-vAltitude * 0.028);
        float waveSlice = smoothstep(0.08, 0.74, 0.5 + 0.5 * sin(vWorldPos.z * 2.8 + vWorldPos.x * 1.2 + uTime * 1.9));
        float reflIntensity = 0.88 * altFade * distFade * (0.45 + 0.55 * waveSlice);
        float alpha = clamp(reflIntensity * 1.15, 0.0, 0.92);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col * reflIntensity, alpha);
        ` : `
        float spawnFade = smoothstep(-0.5, 1.4, vAltitude);
        float topFade = (1.0 - smoothstep(62.0, 86.0, vAltitude));
        float lifeVis = spawnFade * topFade;
        if (lifeVis < 0.02) discard;
        vec3 dimSkyHaze = vec3(0.22, 0.11, 0.05);
        gl_FragColor = vec4(mix(dimSkyHaze, col, clamp(distFade * smoothstep(0.12, 0.45, lifeVis), 0.36, 1.0)), 1.0);
        `}
      }
    `,
    transparent: isReflection,
    depthWrite: !isReflection,
    blending: isReflection ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide,
    userData: isReflection ? {} : { lanternRootKind: 1 }
  });
}

/**
 * Swaying Hanging Brass-and-Silk Lantern Material for the Moon Bridge, Water Pavilion & Pier.
 */
export function createHangingLanternMaterial(isReflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uMidEnergy: { value: 0 },
      uWindStrength: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aAnchor;   // xyz = suspension point, w = phase
      attribute vec2 aSizeTint; // x = scale, y = warm tint (0=amber, 1=crimson-gold)

      uniform float uTime;
      uniform float uWindStrength;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vNormalDir;
      varying float vFlicker;
      varying float vTint;
      varying float vDist;
      varying float vHeight;

      void main() {
        float phase = aAnchor.w;
        float sc = aSizeTint.x;

        float swayA = sin(uTime * 1.45 + phase * 3.7) * 0.11 * uWindStrength;
        float swayB = cos(uTime * 1.15 + phase * 2.9) * 0.07 * uWindStrength;

        vec3 p = position * sc;
        float pivotY = 0.45 * sc;
        vec3 rel = vec3(p.x, p.y - pivotY, p.z);
        float ca = cos(swayA); float sa = sin(swayA);
        float cb = cos(swayB); float sb = sin(swayB);
        vec3 swung = vec3(rel.x * ca - rel.y * sa, rel.x * sa + rel.y * ca, rel.z);
        swung = vec3(swung.x, swung.y * cb - swung.z * sb, swung.y * sb + swung.z * cb);
        vec3 worldPos = aAnchor.xyz + vec3(swung.x, swung.y, swung.z);

        ${isReflection ? `
        worldPos.y = -worldPos.y;
        float depth = abs(worldPos.y);
        float ripX = sin(worldPos.z * 0.72 + uTime * 2.3 + phase * 4.0);
        float ripZ = cos(worldPos.x * 0.65 - uTime * 1.85 + depth * 0.35);
        worldPos.x += ripX * (0.09 + min(depth * 0.035, 0.75));
        worldPos.z += ripZ * (0.06 + min(depth * 0.02, 0.45));
        worldPos.y *= 1.12 + 0.04 * sin(uTime * 2.1 + phase);
        ` : ''}

        vLocalPos = position;
        vWorldPos = worldPos;
        vNormalDir = normalize(normal);
        vFlicker = 0.90 + 0.10 * sin(uTime * 5.6 + phase * 11.0);
        vTint = aSizeTint.y;
        vDist = length(worldPos - cameraPosition);
        vHeight = max(0.2, aAnchor.y);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uMidEnergy;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vNormalDir;
      varying float vFlicker;
      varying float vTint;
      varying float vDist;
      varying float vHeight;

      void main() {
        float y = vLocalPos.y;
        float isCap = smoothstep(0.32, 0.38, abs(y));
        float isTassel = (1.0 - smoothstep(-0.46, -0.38, y));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = abs(dot(normalize(vNormalDir), V));

        float az = atan(vLocalPos.z, vLocalPos.x);
        float hNormH = clamp((y + 0.38) / 0.76, 0.0, 1.0);
        float horizRib = smoothstep(0.84, 0.96, abs(sin(hNormH * 3.14159 * 9.0)));
        float ribLine = smoothstep(0.90, 0.98, abs(cos(az * 6.0)));
        float ribDark = max(horizRib * 0.78, ribLine * 0.58);
        float washiGrain = 0.90 + 0.06 * sin(hNormH * 82.0 + sin(az * 7.0)) * cos(az * 28.0) + 0.04 * sin(hNormH * 130.0 - az * 19.0);
        float core = exp(-y * y * 13.5) * (0.32 + 0.68 * pow(ndotv, 1.05));

        vec3 coreCol = vec3(3.10, 1.58, 0.08);
        vec3 bodyCol = mix(vec3(2.05, 0.62, 0.002), vec3(1.95, 0.16, 0.002), vTint);
        vec3 edgeCol = mix(vec3(0.68, 0.15, 0.001), vec3(0.48, 0.025, 0.001), vTint);
        vec3 silkCol = mix(edgeCol, bodyCol, smoothstep(0.08, 0.82, ndotv));
        vec3 col = mix(silkCol, coreCol, core * 0.78) * (vFlicker + uBassEnergy * 0.12 + uMidEnergy * 0.08);
        col *= (1.0 - ribDark * 0.72) * washiGrain;

        col = mix(col, vec3(0.22, 0.12, 0.04), isCap * 0.88);
        col = mix(col, vec3(0.55, 0.10, 0.05), isTassel * 0.92);

        float distFade = exp(-vDist * 0.0075);

        ${isReflection ? `
        float altFade = exp(-vHeight * 0.065);
        float waveSlice = smoothstep(0.20, 0.85, 0.5 + 0.5 * sin(vWorldPos.z * 3.8 + uTime * 2.3));
        float alpha = clamp(0.48 * altFade * distFade * waveSlice, 0.0, 0.65);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * 0.45 * altFade * distFade * waveSlice, alpha);
        ` : `
        vec3 dimSkyHaze = vec3(0.014, 0.025, 0.062);
        gl_FragColor = vec4(mix(dimSkyHaze, col, distFade), 1.0);
        `}
      }
    `,
    transparent: isReflection,
    depthWrite: !isReflection,
    blending: isReflection ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Dynamic V-Shaped Water Ripple Wake trailing behind gliding night sampan boats.
 */
export function createBoatWakeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vDist;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDist = length(wp.xyz - cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      varying vec2 vUv;
      varying float vDist;

      void main() {
        float along = 1.0 - vUv.x;
        float lateral = abs(vUv.y - 0.5) * 2.0;

        float armPos = 0.08 + along * 0.72;
        float d1 = (lateral - armPos) * 11.5;
        float d2 = (lateral - armPos * 0.62) * 12.0;
        float arm1 = exp(-(d1 * d1));
        float arm2 = exp(-(d2 * d2)) * 0.55;

        float waveRipple = 0.48 + 0.52 * sin(along * 28.0 - uTime * 3.2 + lateral * 8.0);
        float longitudinalFade = smoothstep(0.0, 0.14, along) * (1.0 - smoothstep(0.25, 1.0, along));

        float intensity = (arm1 + arm2) * waveRipple * longitudinalFade * (0.34 + uBassEnergy * 0.10);
        float distFade = exp(-vDist * 0.011);

        vec3 col = mix(vec3(0.45, 0.62, 0.92), vec3(1.08, 0.58, 0.16), exp(-along * 1.8)) * intensity * distFade;
        float alpha = clamp(intensity * distFade * 0.68, 0.0, 0.48);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Drifting Glowing Lotus Petals floating gently in the night breeze above the mirror water.
 */
export function createDriftingPetalMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uWindStrength: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aBasePos;
      attribute vec4 aParams;

      uniform float uTime;
      uniform float uWindStrength;

      varying float vTint;
      varying float vAlpha;

      void main() {
        float phase = aParams.x;
        float spd = aParams.y;
        float sc = aParams.z;
        float r = aBasePos.w;

        float t = uTime * spd + phase;
        vec3 center = vec3(
          aBasePos.x + sin(t * 0.7) * r * uWindStrength,
          0.18 + mod(aBasePos.y + sin(t * 0.45 + phase) * 1.4, 5.8),
          aBasePos.z + cos(t * 0.62 + phase) * r * uWindStrength
        );

        float rx = t * 1.3;
        float ry = t * 1.7 + phase;
        vec3 p = position * sc;
        float cx = cos(rx); float sx = sin(rx);
        float cy = cos(ry); float sy = sin(ry);
        vec3 rot = vec3(p.x * cy - p.z * sy, p.y, p.x * sy + p.z * cy);
        rot = vec3(rot.x, rot.y * cx - rot.z * sx, rot.y * sx + rot.z * cx);

        vec3 worldPos = center + rot;
        float dist = length(worldPos - cameraPosition);

        vTint = aParams.w;
        vAlpha = (0.45 + 0.45 * sin(t * 2.4 + phase * 5.0)) * exp(-dist * 0.015);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBassEnergy;
      varying float vTint;
      varying float vAlpha;

      void main() {
        vec3 roseGold = vec3(1.08, 0.44, 0.30);
        vec3 amberGold = vec3(1.16, 0.68, 0.22);
        vec3 col = mix(roseGold, amberGold, vTint) * (0.78 + uBassEnergy * 0.14);
        if (vAlpha < 0.01) discard;
        gl_FragColor = vec4(col * vAlpha, vAlpha * 0.64);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Live Animated Horizon Release Lanterns & Rippled Water Reflections.
 */
export function createHorizonLanternMaterial(isReflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uMidEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aBasePos;
      attribute vec2 aScaleTint;

      uniform float uTime;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying float vFlicker;
      varying float vTint;
      varying float vDist;

      void main() {
        float phase = aBasePos.w;
        float sc = aScaleTint.x * 1.28;

        float bobY = sin(uTime * 0.95 + phase * 3.1) * 0.24 + sin(uTime * 0.42 + phase) * 0.30;
        float swayX = cos(uTime * 0.65 + phase * 2.3) * 0.16;

        vec3 lp = position * sc;
        vec3 worldPos = vec3(aBasePos.x + swayX, aBasePos.y + bobY, aBasePos.z) + lp;

        ${isReflection ? `
        worldPos.y = -worldPos.y * 1.28 - 0.18;
        float depth = abs(worldPos.y);
        float rip = sin(uTime * 2.4 + phase * 5.0 + depth * 0.65) * (0.14 + min(depth * 0.055, 0.85));
        worldPos.x += rip;
        ` : ''}

        vLocalPos = position;
        vWorldPos = worldPos;
        vFlicker = 0.86 + 0.14 * sin(uTime * 5.4 + phase * 11.0);
        vTint = aScaleTint.y;
        vDist = length(worldPos - cameraPosition);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uMidEnergy;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying float vFlicker;
      varying float vTint;
      varying float vDist;

      void main() {
        float h = clamp((vLocalPos.y + 0.48) / 0.96, 0.0, 1.0);
        float coreDelta = (h - 0.28) * 2.7;
        float core = exp(-(coreDelta * coreDelta));
        vec3 coreCol = vec3(3.10, 1.58, 0.08);
        vec3 outerCol = mix(vec3(1.92, 0.58, 0.001), vec3(2.25, 0.86, 0.003), vTint);
        vec3 col = mix(outerCol, coreCol, core * 0.74) * (vFlicker + uBassEnergy * 0.14 + uMidEnergy * 0.08);

        float distFade = exp(-vDist * 0.0072);

        ${isReflection ? `
        float waveSlice = smoothstep(0.08, 0.74, 0.5 + 0.5 * sin(vWorldPos.z * 2.6 + vWorldPos.x * 1.2 + uTime * 1.8));
        float alpha = clamp(0.86 * distFade * (0.45 + 0.55 * waveSlice), 0.0, 0.90);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * 0.84 * distFade * (0.45 + 0.55 * waveSlice), alpha);
        ` : `
        gl_FragColor = vec4(col * distFade, 0.92);
        `}
      }
    `,
    transparent: true,
    depthWrite: !isReflection,
    blending: isReflection ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Low-altitude warm golden fireflies weaving gently just above the floating hoa đăng.
 */
export function createWaterFireflyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uPixelRatio: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aRadius;
      attribute float aSpeed;

      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uPixelRatio;

      varying float vPulse;

      void main() {
        float t = uTime * aSpeed + aPhase;
        vec3 pos = position;
        pos.x += sin(t) * aRadius;
        pos.z += cos(t * 0.87 + aPhase) * aRadius;
        pos.y += sin(t * 1.45 + aPhase * 2.0) * 0.55;

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        float dist = max(1.0, -mv.z);
        gl_PointSize = clamp((2.1 * uPixelRatio * 75.0) / dist, 1.2, 6.5);

        float blink = pow(max(0.0, 0.5 + 0.5 * sin(uTime * 2.6 + aPhase * 7.0)), 2.4);
        vPulse = blink * (0.75 + uBassEnergy * 0.22) * exp(-dist * 0.016);

        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vPulse;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float glow = exp(-d * d * 22.0);
        vec3 col = mix(vec3(1.85, 0.78, 0.06), vec3(3.60, 2.20, 0.48), glow);
        gl_FragColor = vec4(col * glow * vPulse, glow * vPulse);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}

/**
 * Soft Volumetric Golden-Amber Atmospheric Aura for Hero Brass Sky Lanterns.
 */
export function createLanternAuraMaterial(isReflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uWindStrength: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aBasePos;
      attribute vec4 aParams;

      uniform float uTime;
      uniform float uWindStrength;

      varying vec2 vUv;
      varying float vFlicker;
      varying float vAlt;
      varying float vDist;

      void main() {
        float phase = aParams.x;
        float speed = aParams.y;
        float swayR = aParams.z * uWindStrength;
        float sc = aParams.w * 1.24;
        float travelH = max(16.0, aBasePos.w);
        float cyclePos = mod(aBasePos.y + uTime * speed, travelH);
        float birthT = smoothstep(0.0, 7.5, cyclePos);
        float igniteFlash = exp(-pow((birthT - 0.28) * 4.8, 2.0));
        float cycY = cyclePos - 1.0;
        float tSway = uTime * 0.38 + phase;
        vec3 center = vec3(
          aBasePos.x + sin(tSway + (1.0 - birthT) * 1.2) * swayR,
          cycY,
          aBasePos.z + cos(tSway * 0.78 + phase * 1.4 + (1.0 - birthT) * 1.2) * swayR
        );

        float camClear = length(center.xz - vec2(0.0, 22.0));
        if (camClear < 7.5 && center.y < 7.0) {
          center.y += (7.5 - camClear) * 0.55;
          cycY = center.y;
        }
        ${!isReflection ? `
        vec3 camDiffA = center - cameraPosition;
        float camDistA = length(camDiffA);
        if (camDistA < 3.6) {
          vec3 pushDirA = camDistA > 0.01 ? normalize(vec3(camDiffA.x, max(camDiffA.y, 0.45), camDiffA.z)) : vec3(0.0, 1.0, 0.0);
          center += pushDirA * (3.6 - camDistA) * 1.05;
          cycY = center.y;
        }
        ` : ''}

        ${isReflection ? `
        center.y = -center.y * 1.06;
        center.x += sin(center.z * 0.58 + uTime * 2.25 + phase * 2.5) * (0.14 + min(abs(center.y) * 0.038, 1.3));
        ` : ''}

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float haloBoost = (0.35 + 0.65 * birthT) + igniteFlash * 1.25;
        float haloW = sc * ${isReflection ? '2.2' : '2.6'} * haloBoost;
        float haloH = sc * ${isReflection ? '4.4' : '2.6'} * haloBoost;
        vec3 worldPos = center + camRight * (position.x * haloW) + camUp * (position.y * haloH);

        vUv = uv;
        vFlicker = (0.88 + 0.12 * sin(uTime * 4.9 + phase * 8.0)) * (1.0 + igniteFlash * 0.95);
        vAlt = cycY;
        vDist = length(center - cameraPosition);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBassEnergy;
      varying vec2 vUv;
      varying float vFlicker;
      varying float vAlt;
      varying float vDist;

      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;

        float halo = exp(-r2 * 4.8) * (1.0 - r2);
        vec3 col = mix(vec3(1.65, 0.44, 0.025), vec3(2.85, 1.25, 0.18), exp(-r2 * 6.0));
        float distFade = exp(-vDist * 0.0085);

        ${isReflection ? `
        float altFade = exp(-vAlt * 0.058);
        float a = halo * 0.24 * altFade * distFade * (vFlicker + uBassEnergy * 0.14);
        if (a < 0.004) discard;
        gl_FragColor = vec4(col * a, a);
        ` : `
        float spawnFade = smoothstep(-0.2, 1.8, vAlt);
        float topFade = (1.0 - smoothstep(60.0, 82.0, vAlt));
        float a = halo * 0.28 * spawnFade * topFade * distFade * (vFlicker + uBassEnergy * 0.14);
        if (a < 0.004) discard;
        gl_FragColor = vec4(col * a, a);
        `}
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Graceful Underwater Golden Koi Silhouettes gliding just beneath the mirror water.
 */
export function createGoldenKoiMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aOrbit;
      attribute vec4 aParams;

      uniform float uTime;

      varying vec3 vLocalPos;
      varying float vTint;
      varying float vDist;

      void main() {
        float phase = aParams.x;
        float sc = aParams.y;
        float depthY = aParams.z;
        float r = aOrbit.y;
        float spd = aOrbit.w;

        float ang = uTime * spd + phase;
        float cx = aOrbit.x + cos(ang) * r;
        float cz = aOrbit.z + sin(ang * 0.85 + phase * 0.5) * r * 0.78;
        float vx = -sin(ang) * r * spd;
        float vz = cos(ang * 0.85 + phase * 0.5) * r * 0.78 * 0.85 * spd;
        float heading = atan(-vz, vx);

        vec3 p = position * sc;
        float tailWeight = clamp((0.35 - position.x) / 0.85, 0.0, 1.0);
        p.z += sin(uTime * 5.8 + phase * 9.0 - position.x * 5.5) * 0.095 * tailWeight * tailWeight * sc;

        float ch = cos(heading); float sh = sin(heading);
        vec3 rot = vec3(p.x * ch - p.z * sh, p.y, p.x * sh + p.z * ch);
        vec3 worldPos = vec3(cx, depthY, cz) + rot;

        vLocalPos = position;
        vTint = aParams.w;
        vDist = length(worldPos - cameraPosition);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBassEnergy;
      varying vec3 vLocalPos;
      varying float vTint;
      varying float vDist;

      void main() {
        float dorsal = smoothstep(-0.35, 0.35, vLocalPos.x);
        vec3 koiGold = vec3(0.82, 0.40, 0.08);
        vec3 koiIvory = vec3(0.92, 0.54, 0.22);
        vec3 col = mix(koiGold, koiIvory, vTint) * (0.45 + 0.55 * dorsal) * (0.85 + uBassEnergy * 0.14);

        float distFade = exp(-vDist * 0.024);
        float alpha = clamp(0.42 * distFade, 0.0, 0.48);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Sporadic Broken Capillary Water-Drop Ripples blooming organically across open mirror water.
 */
export function createAmbientDropRippleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aDrop;

      varying vec2 vUv;
      varying float vPhase;
      varying float vDist;

      void main() {
        float rad = aDrop.y * 0.78;
        vec3 worldPos = vec3(aDrop.x + position.x * rad, 0.012, aDrop.z + position.z * rad);
        vUv = uv;
        vPhase = aDrop.w;
        vDist = length(worldPos - cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      varying vec2 vUv;
      varying float vPhase;
      varying float vDist;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float ang = atan(p.y, p.x);
        float waveBreak = 0.2 + 0.8 * pow(max(0.0, 0.5 + 0.5 * sin(ang * 5.0 + uTime * 2.1 + vPhase * 4.0)), 1.6);

        float cycle = fract(uTime * 0.20 + vPhase);
        float pulseEnv = smoothstep(0.0, 0.08, cycle) * (1.0 - smoothstep(0.55, 0.78, cycle));
        float expandR = clamp(cycle / 0.75, 0.0, 1.0);

        float d1 = (r - expandR) * 26.0;
        float d2 = (r - max(0.0, expandR - 0.16)) * 28.0;
        float ring1 = exp(-(d1 * d1));
        float ring2 = exp(-(d2 * d2)) * 0.45;
        float intensity = (ring1 + ring2) * waveBreak * pulseEnv * (1.0 - expandR * 0.75) * (0.24 + uBassEnergy * 0.08);

        float distFade = exp(-vDist * 0.016);
        vec3 col = mix(vec3(0.42, 0.54, 0.82), vec3(1.05, 0.62, 0.22), 0.45) * intensity * distFade;
        float alpha = clamp(intensity * distFade * 0.55, 0.0, 0.24);
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}

/**
 * High-Altitude Distant Sky Lantern Bokeh River & Deep Mirror Water Reflections.
 */
export function createDeepSkyLanternMaterial(isReflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uPixelRatio: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aSize;
      attribute float aTravelH;

      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uPixelRatio;

      varying float vAlpha;
      varying float vTint;

      void main() {
        vec3 pos = position;
        float cycY = mod(pos.y + uTime * aSpeed, max(45.0, aTravelH)) + 26.0;
        pos.y = cycY;
        pos.x += sin(uTime * 0.28 + aPhase) * 3.5;
        pos.z += cos(uTime * 0.24 + aPhase * 1.4) * 3.5;

        // S-curve sky river emphasis
        float riverCenterX = -16.0 + sin(cycY * 0.045) * 18.0 + cycY * 0.34;
        float distRiver = abs(pos.x - riverCenterX);
        float riverWeight = 0.25 + 0.75 * exp(-(distRiver * distRiver) / 1400.0) * (1.0 - smoothstep(-40.0, 20.0, pos.z));

        ${isReflection ? `
        pos.y = -pos.y * 1.08;
        pos.x += sin(uTime * 1.9 + aPhase * 4.0 + abs(pos.y) * 0.08) * 1.85;
        ` : `
        vec3 deepDiff = pos - cameraPosition;
        float deepDist = length(deepDiff);
        if (deepDist < 4.0) {
          pos += normalize(vec3(deepDiff.x, max(deepDiff.y, 0.4), deepDiff.z)) * (4.0 - deepDist);
        }
        `}

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        float dist = max(1.0, -mv.z);
        gl_PointSize = clamp((aSize * uPixelRatio * 125.0) / dist, 1.4, 6.5);

        float flicker = 0.74 + 0.26 * sin(uTime * 3.8 + aPhase * 9.0) + uBassEnergy * 0.14;
        float topFade = (1.0 - smoothstep(108.0, 155.0, cycY)) * smoothstep(26.0, 38.0, cycY);
        float distFade = exp(-dist * 0.0085);
        vAlpha = flicker * topFade * distFade * riverWeight * ${isReflection ? '0.16' : '0.72'};
        vTint = fract(aPhase * 3.17);

        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vTint;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r2 = dot(c, c);
        if (r2 > 0.25) discard;
        float core = exp(-r2 * 26.0);
        float halo = exp(-r2 * 10.0) * 0.45;
        vec3 col = mix(vec3(1.85, 0.56, 0.002), vec3(2.90, 1.45, 0.05), core * 0.55 + vTint * 0.45);
        float a = (core + halo) * vAlpha;
        if (a < 0.006) discard;
        gl_FragColor = vec4(col * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}

/**
 * Delicate Warm-and-Indigo Nocturnal Lake Mist Ribbons hovering gently over the water.
 */
export function createSurfaceMistMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aMistPos;
      attribute vec2 aMistSize;

      uniform float uTime;

      varying vec2 vUv;
      varying float vPhase;
      varying float vDist;
      varying float vForward;

      void main() {
        float phase = aMistPos.w;
        float w = aMistSize.x * 1.25;
        float spd = aMistSize.y;

        vec3 center = vec3(
          aMistPos.x + sin(uTime * spd + phase) * 3.2,
          aMistPos.y + sin(uTime * 0.35 + phase * 2.0) * 0.08,
          aMistPos.z + cos(uTime * spd * 0.8 + phase) * 2.4
        );

        vec3 worldPos = center + vec3(position.x * w, 0.0, position.z * w * 0.65);
        vUv = uv;
        vPhase = phase;
        vDist = length(worldPos - cameraPosition);
        vForward = (1.0 - smoothstep(-70.0, 10.0, worldPos.z));

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      varying vec2 vUv;
      varying float vPhase;
      varying float vDist;
      varying float vForward;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 > 1.0) discard;

        float wisp = 0.55 + 0.45 * sin(p.x * 3.5 + uTime * 0.35 + vPhase * 5.0) * cos(p.y * 2.8 - uTime * 0.25);
        float soft = exp(-r2 * 3.2) * (1.0 - r2) * wisp;
        float distFade = exp(-vDist * 0.0065);

        vec3 coolMist = vec3(0.16, 0.24, 0.48);
        vec3 warmMist = vec3(0.68, 0.34, 0.10);
        vec3 mistCol = mix(coolMist, warmMist, vForward * 0.55) * (1.0 + uBassEnergy * 0.10);
        float alpha = clamp(soft * 0.085 * distFade, 0.0, 0.095);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(mistCol * alpha, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Nocturnal Silhouetted Lotus Lily Pads ("Lá Sen Đêm").
 */
export function createNightLotusPadMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aPadPos;
      attribute float aRotY;

      uniform float uTime;

      varying vec2 vUv;
      varying float vDist;
      varying float vPhase;

      void main() {
        float sc = aPadPos.y;
        float phase = aPadPos.w;
        float bob = sin(uTime * 1.15 + phase * 5.0) * 0.012;
        float ry = aRotY + sin(uTime * 0.25 + phase) * 0.14;

        vec3 p = position * sc;
        float c = cos(ry); float s = sin(ry);
        vec3 rot = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
        vec3 worldPos = vec3(
          aPadPos.x + sin(uTime * 0.12 + phase) * 0.25,
          0.011 + bob,
          aPadPos.z + cos(uTime * 0.11 + phase) * 0.25
        ) + rot;

        vUv = uv;
        vPhase = phase;
        vDist = length(worldPos - cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      varying vec2 vUv;
      varying float vDist;
      varying float vPhase;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ang = atan(p.y, p.x);

        float notch = smoothstep(0.18, 0.34, abs(ang));
        if (r > 0.96 || (r > 0.12 && notch < 0.5)) discard;

        float veins = 0.85 + 0.15 * sin(ang * 14.0);
        float rim = smoothstep(0.72, 0.95, r);
        float shimmer = 0.82 + 0.18 * sin(uTime * 2.4 + vPhase * 7.0) + uBassEnergy * 0.12;

        vec3 leafDark = vec3(0.018, 0.036, 0.024) * veins;
        vec3 amberRim = vec3(0.32, 0.18, 0.05) * rim * shimmer;
        float distFade = exp(-vDist * 0.014);

        vec3 col = (leafDark + amberRim) * distFade;
        gl_FragColor = vec4(col, 0.90 * distFade);
      }
    `,
    transparent: true,
    depthWrite: false
  });
}

/**
 * Delicate Curling Warm-Backlit Incense Smoke Plumes.
 */
export function createIncenseSmokeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWindStrength: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aOrigin;
      attribute vec2 aSmoke;

      uniform float uTime;
      uniform float uWindStrength;

      varying vec2 vUv;
      varying float vLife;

      void main() {
        float phase = aOrigin.w;
        float spd = aSmoke.x;
        float sz = aSmoke.y;

        float life = fract(uTime * spd + phase);
        float h = life * 4.2;
        float curlX = sin(life * 5.2 + uTime * 0.9 + phase * 6.0) * (0.18 + life * 0.65) * uWindStrength;
        float curlZ = cos(life * 4.4 + uTime * 0.7 + phase * 5.0) * (0.15 + life * 0.52) * uWindStrength;

        vec3 center = aOrigin.xyz + vec3(curlX, h, curlZ);
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float puff = sz * (0.45 + life * 1.65);
        vec3 worldPos = center + camRight * (position.x * puff) + camUp * (position.y * puff);

        vUv = uv;
        vLife = life;
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying float vLife;

      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        float soft = exp(-r2 * 4.0) * (1.0 - r2);
        float fade = smoothstep(0.0, 0.18, vLife) * (1.0 - smoothstep(0.35, 1.0, vLife));
        vec3 col = mix(vec3(0.85, 0.48, 0.18), vec3(0.35, 0.22, 0.12), vLife);
        float a = soft * fade * 0.22;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Tall Cylindrical Wish-Ribbon Sky Lanterns Material.
 */
export function createWishRibbonLanternMaterial(isReflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uMidEnergy: { value: 0 },
      uWindStrength: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aBasePos;
      attribute vec4 aParams;
      attribute float aTint;

      uniform float uTime;
      uniform float uWindStrength;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying float vFlicker;
      varying float vTint;
      varying float vAlt;
      varying float vDist;

      void main() {
        float phase = aParams.x;
        float speed = aParams.y;
        float swayR = aParams.z * uWindStrength;
        float sc = aParams.w * 1.22;
        float travelH = max(20.0, aBasePos.w);

        float cycY = mod(aBasePos.y + uTime * speed, travelH) - 1.0;
        float tSway = uTime * 0.36 + phase;
        vec3 center = vec3(
          aBasePos.x + sin(tSway) * swayR,
          cycY,
          aBasePos.z + cos(tSway * 0.8 + phase) * swayR
        );

        float camClear = length(center.xz - vec2(0.0, 22.0));
        if (camClear < 7.5 && center.y < 7.0) {
          center.y += (7.5 - camClear) * 0.55;
          cycY = center.y;
        }
        ${!isReflection ? `
        vec3 camDiffW = center - cameraPosition;
        float camDistW = length(camDiffW);
        if (camDistW < 3.6) {
          vec3 pushDirW = camDistW > 0.01 ? normalize(vec3(camDiffW.x, max(camDiffW.y, 0.45), camDiffW.z)) : vec3(0.0, 1.0, 0.0);
          center += pushDirW * (3.6 - camDistW) * 1.05;
          cycY = center.y;
        }
        ` : ''}

        vec3 lp = position * sc;
        if (position.y < -0.52) {
          float ribT = clamp((-0.52 - position.y) / 0.85, 0.0, 1.0);
          lp.x += sin(uTime * 3.4 + phase * 6.0 - ribT * 3.2) * 0.22 * ribT * sc * uWindStrength;
          lp.z += cos(uTime * 2.8 + phase * 5.0 - ribT * 2.8) * 0.14 * ribT * sc * uWindStrength;
        }

        vec3 worldPos = center + lp;

        ${isReflection ? `
        worldPos.y = -worldPos.y;
        float d = abs(worldPos.y);
        worldPos.x += sin(worldPos.z * 0.56 + uTime * 2.2 + phase * 3.0) * (0.14 + min(d * 0.04, 1.35));
        worldPos.y *= 1.10 + 0.04 * sin(uTime * 1.9 + phase);
        ` : ''}

        vLocalPos = position;
        vWorldPos = worldPos;
        vFlicker = 0.89 + 0.11 * sin(uTime * 5.1 + phase * 9.0);
        vTint = aTint;
        vAlt = cycY;
        vDist = length(worldPos - cameraPosition);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uMidEnergy;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying float vFlicker;
      varying float vTint;
      varying float vAlt;
      varying float vDist;

      void main() {
        float y = vLocalPos.y;
        float isRibbon = (1.0 - smoothstep(-0.56, -0.50, y));

        float h = clamp((y + 0.52) / 1.16, 0.0, 1.0);
        float coreDelta = (h - 0.24) * 2.6;
        float core = exp(-(coreDelta * coreDelta));
        vec3 coreCol = vec3(3.05, 1.55, 0.08);
        vec3 paperCol = mix(vec3(1.92, 0.58, 0.001), vec3(2.22, 0.84, 0.003), vTint);
        vec3 lanternCol = mix(paperCol, coreCol, core * 0.74) * (vFlicker + uBassEnergy * 0.14 + uMidEnergy * 0.08);

        vec3 ribbonCol = mix(vec3(0.85, 0.09, 0.018), vec3(1.15, 0.32, 0.03), vTint) * (0.7 + 0.3 * vFlicker);
        vec3 col = mix(lanternCol, ribbonCol, isRibbon);

        float distFade = exp(-vDist * 0.0095);

        ${isReflection ? `
        float altFade = exp(-vAlt * 0.028);
        float waveSlice = smoothstep(0.08, 0.74, 0.5 + 0.5 * sin(vWorldPos.z * 2.8 + vWorldPos.x * 1.2 + uTime * 1.9));
        float alpha = clamp(0.86 * altFade * distFade * (0.45 + 0.55 * waveSlice), 0.0, 0.90);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * 0.84 * altFade * distFade * (0.45 + 0.55 * waveSlice), alpha);
        ` : `
        float spawnFade = smoothstep(-0.3, 1.6, vAlt);
        float topFade = (1.0 - smoothstep(62.0, 88.0, vAlt));
        float lifeVis = spawnFade * topFade;
        if (lifeVis < 0.02) discard;
        vec3 dimSkyHaze = vec3(0.22, 0.11, 0.05);
        gl_FragColor = vec4(mix(dimSkyHaze, col, clamp(distFade * smoothstep(0.12, 0.45, lifeVis), 0.36, 1.0)), 1.0);
        `}
      }
    `,
    transparent: isReflection,
    depthWrite: !isReflection,
    blending: isReflection ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide,
    userData: isReflection ? {} : { lanternRootKind: 2 }
  });
}

/**
 * Undulating Vertical Golden Shimmer Columns across the mirror water.
 */
export function createShimmerColumnMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aColSpec;
      attribute vec2 aColWidth;

      varying vec2 vUv;
      varying float vPhase;
      varying float vInt;
      varying float vDist;

      void main() {
        float len = aColSpec.y;
        float w = aColWidth.x;
        vec3 worldPos = vec3(aColSpec.x + position.x * w, 0.013, aColSpec.z + position.z * len);
        vUv = uv;
        vPhase = aColSpec.w;
        vInt = aColWidth.y;
        vDist = length(worldPos - cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      varying vec2 vUv;
      varying float vPhase;
      varying float vInt;
      varying float vDist;

      void main() {
        float lat = abs(vUv.x - 0.5) * 2.0;
        float along = vUv.y;

        float bars = 0.5 + 0.5 * sin(along * 46.0 + uTime * 2.2 + vPhase * 7.0);
        float bars2 = 0.5 + 0.5 * sin(along * 74.0 - uTime * 1.7 + lat * 6.0);
        float sparkle = pow(max(0.0, bars * 0.6 + bars2 * 0.4), 3.6);

        float widthMask = exp(-lat * lat * 6.0);
        float endFade = smoothstep(0.0, 0.22, along) * (1.0 - smoothstep(0.18, 1.0, along));
        float distFade = exp(-vDist * 0.0085);

        float a = sparkle * widthMask * endFade * vInt * (0.24 + uBassEnergy * 0.08) * distFade;
        if (a < 0.004) discard;
        vec3 col = mix(vec3(1.65, 0.48, 0.03), vec3(2.85, 1.35, 0.18), sparkle);
        gl_FragColor = vec4(col * a, clamp(a, 0.0, 0.28));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}

/**
 * Miniature Folded Paper Candle Boats Material.
 */
export function createPaperBoatMaterial(isReflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aLaunch;
      attribute vec2 aSpeedScale;

      uniform float uTime;

      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying float vLife;
      varying float vFlicker;

      void main() {
        float phase = aLaunch.w;
        float life = fract(uTime * aSpeedScale.x + phase);
        float dist = life * aLaunch.y;
        float sc = min(aSpeedScale.y, 0.85);

        float wx = aLaunch.x + sin(life * 4.2 + phase * 6.0) * 2.0;
        float wz = aLaunch.z - dist;
        float bob = sin(uTime * 1.8 + phase * 8.0) * 0.016;

        vec3 p = position * sc;
        vec3 worldPos = vec3(wx, 0.028 + bob, wz) + p;

        ${isReflection ? `
        worldPos.y = -worldPos.y - 0.02;
        worldPos.x += sin(uTime * 2.5 + phase * 5.0) * 0.04;
        ` : ''}

        vLocalPos = position;
        vWorldPos = worldPos;
        vLife = life;
        vFlicker = 0.88 + 0.12 * sin(uTime * 6.4 + phase * 11.0);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying float vLife;
      varying float vFlicker;

      void main() {
        float core = exp(-length(vLocalPos.xz) * 5.8);
        vec3 paper = vec3(1.75, 0.62, 0.07);
        vec3 flame = vec3(3.80, 1.95, 0.34);
        vec3 col = mix(paper, flame, core * 0.80) * (vFlicker + uBassEnergy * 0.14);
        float fade = smoothstep(0.0, 0.12, vLife) * (1.0 - smoothstep(0.78, 1.0, vLife));

        ${isReflection ? `
        float waveSlice = smoothstep(0.22, 0.86, 0.5 + 0.5 * sin(vWorldPos.z * 5.0 + uTime * 2.3));
        float a = 0.34 * fade * waveSlice;
        if (a < 0.01) discard;
        gl_FragColor = vec4(col * 0.36 * fade * waveSlice, a);
        ` : `
        if (fade < 0.01) discard;
        gl_FragColor = vec4(col * fade, fade);
        `}
      }
    `,
    transparent: true,
    depthWrite: !isReflection,
    blending: isReflection ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide
  });
}


/**
 * Intertwined Spirit-Energy Root Emergence ("Linh Khi Bo Re Hut Tinh Hoa & Thu Re") Material.
 * Attached universally to EVERY rising sky lantern (aKind: 0 = sky paper, 1 = hero brass, 2 = wish ribbon).
 * - While emerging from beneath the water/ground (cyclePos 0.0..1.1), twisted gnarled roots flare wide
 *   and draw luminous golden-amber + jade-cyan spirit veins & essence droplets upward into the lantern base.
 * - Right as the lantern lifts off the water/ground (cyclePos 0.85..3.05), the roots rapidly gather,
 *   braid inward, and retract cleanly into the lantern tail, leaving the classic lantern silhouette above ~2m.
 */
export function createSpiritRootAscensionMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWindStrength: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aBasePos; // xyz = lantern anchor, w = travelH
      attribute vec4 aParams;  // x = phase, y = riseSpeed, z = swayRadius, w = scale
      attribute float aKind;   // 0 = sky, 1 = brass, 2 = wish

      uniform float uTime;
      uniform float uWindStrength;

      varying float vRootNorm;  // 0 = attached to lantern rim, 1 = fine root tip
      varying float vTubeAngle; // circumferential angle for glowing bark/sap veins
      varying float vIsDroplet; // 1 = rising essence pearl, 0 = root tendril
      varying float vRetract;   // 0 = extended in water/earth, 1 = fully retracted into tail
      varying float vCyclePos;
      varying float vWorldY;

      void main() {
        float phase = aParams.x;
        float speed = aParams.y;
        float swayR = aParams.z * uWindStrength;
        float minH = aKind < 0.5 ? 18.0 : (aKind < 1.5 ? 16.0 : 20.0);
        float travelH = max(minH, aBasePos.w);
        float cyclePos = mod(aBasePos.y + uTime * speed, travelH);

        // Fast GPU clip for all lanterns outside the tight surface-emergence window (zero fragment cost)
        if (cyclePos > 2.05 || cyclePos < 0.30) {
          vRootNorm = 1.0;
          vTubeAngle = 0.0;
          vIsDroplet = 0.0;
          vRetract = 1.0;
          vCyclePos = cyclePos;
          vWorldY = 10.0;
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }

        float sc;
        float cycY;
        float dx;
        float dz;
        float attachY;

        if (aKind < 0.5) {
          // Sky paper lantern trajectory match
          float birthT = smoothstep(0.0, 8.5, cyclePos);
          cycY = cyclePos - 1.1;
          float tSway = uTime * 0.42 + phase;
          float launchSpin = (1.0 - birthT) * 1.4;
          dx = sin(tSway + launchSpin) * swayR + cos(tSway * 0.61 + phase) * swayR * 0.45;
          dz = cos(tSway * 0.83 + phase * 1.3 + launchSpin) * swayR;
          float riverCenterX = -16.0 + sin(cycY * 0.048) * 18.0 + cycY * 0.34;
          float distFromRiver = abs(aBasePos.x - riverCenterX);
          float inForwardHalf = (1.0 - smoothstep(-35.0, 10.0, aBasePos.z));
          float riverMask = exp(-(distFromRiver * distFromRiver) / (680.0 + cycY * 14.0)) * inForwardHalf;
          float riverWeight = clamp(0.28 + 0.72 * riverMask, 0.25, 1.0);
          float inflate = mix(0.24, 1.0, pow(birthT, 0.52)) * (1.0 + 0.14 * sin(birthT * 3.14159) * (1.0 - birthT));
          sc = aParams.w * mix(0.86, 1.42, riverWeight) * inflate;
          attachY = -0.38;
        } else if (aKind < 1.5) {
          // Hero brass lantern trajectory match
          float birthT = smoothstep(0.0, 7.5, cyclePos);
          cycY = cyclePos - 1.0;
          float tSway = uTime * 0.38 + phase;
          dx = sin(tSway + (1.0 - birthT) * 1.2) * swayR;
          dz = cos(tSway * 0.78 + phase * 1.4 + (1.0 - birthT) * 1.2) * swayR;
          float inflate = mix(0.25, 1.0, pow(birthT, 0.52)) * (1.0 + 0.15 * sin(birthT * 3.14159) * (1.0 - birthT));
          sc = aParams.w * 1.24 * inflate;
          attachY = -0.44;
        } else {
          // Wish-ribbon lantern trajectory match
          cycY = cyclePos - 1.0;
          float tSway = uTime * 0.36 + phase;
          dx = sin(tSway) * swayR;
          dz = cos(tSway * 0.8 + phase) * swayR;
          sc = aParams.w * 1.22;
          attachY = -0.52;
        }

        vec3 center = vec3(aBasePos.x + dx, cycY, aBasePos.z + dz);
        float camClear = length(center.xz - vec2(0.0, 22.0));
        if (camClear < 7.5 && center.y < 7.0) {
          center.y += (7.5 - camClear) * 0.55;
        }
        vec3 camDiff = center - cameraPosition;
        float camDist = length(camDiff);
        if (camDist < 3.6) {
          vec3 pushDir = camDist > 0.01 ? normalize(vec3(camDiff.x, max(camDiff.y, 0.45), camDiff.z)) : vec3(0.0, 1.0, 0.0);
          center += pushDir * (3.6 - camDist) * 1.05;
        }

        // Short, crisp retraction tightly synced to when the lantern lifts off the surface (finishes by ~0.95m)
        float retract = smoothstep(0.95, 1.95, cyclePos);
        float isDroplet = step(1.5, uv.x);
        float rootDepth = isDroplet > 0.5 ? fract(uv.x - 2.0) : clamp(uv.x, 0.0, 1.0);

        // Compact proportional root scale right beneath the lantern tail
        float rootScale = max(sc, 0.42) * (0.62 + 0.12 * (1.0 - retract));
        vec3 lp = position * rootScale;
        lp.y = mix(attachY * rootScale, lp.y, 0.72);

        // Per-instance random Y twist so adjacent lanterns have unique root silhouettes
        float baseRot = phase * 3.7;
        float brC = cos(baseRot);
        float brS = sin(baseRot);
        lp.xz = vec2(lp.x * brC - lp.z * brS, lp.x * brS + lp.z * brC);

        if (isDroplet > 0.5) {
          // Rising essence droplets sucked upward from earth/water into the lantern belly
          float dropCycle = fract(rootDepth + uTime * 0.95 + phase * 0.31);
          float riseY = mix(-1.35, attachY, dropCycle) * rootScale;
          float inward = mix(1.0, 0.16, smoothstep(0.0, 1.0, dropCycle));
          lp.y = riseY + (position.y - (-1.4)) * 0.06;
          lp.xz *= inward * (1.0 - retract * 0.85);
        } else {
          // Living sinuous drift while anchored in water/ground
          float undul = (1.0 - retract) * rootDepth * 0.10 * rootScale;
          lp.x += sin(uTime * 2.8 + phase * 4.0 - rootDepth * 5.0) * undul;
          lp.z += cos(uTime * 2.4 + phase * 3.3 - rootDepth * 4.5) * undul;

          // Pull roots upward & braid tightly inward into the lantern base as it clears the surface
          float pullUp = 1.0 - smoothstep(0.0, 1.0, retract);
          lp.y = mix(attachY * sc, lp.y, pow(pullUp, 0.75));
          lp.xz *= mix(0.04, 1.0, pow(pullUp, 0.65));

          // Braiding helical curl as roots retract cleanly into the lantern tail
          float curl = retract * rootDepth * 4.2;
          float cc = cos(curl);
          float cs = sin(curl);
          lp.xz = vec2(lp.x * cc - lp.z * cs, lp.x * cs + lp.z * cc);
        }

        vec3 worldPos = center + lp;
        vRootNorm = rootDepth;
        vTubeAngle = uv.y;
        vIsDroplet = isDroplet;
        vRetract = retract;
        vCyclePos = cyclePos;
        vWorldY = worldPos.y;

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;

      varying float vRootNorm;
      varying float vTubeAngle;
      varying float vIsDroplet;
      varying float vRetract;
      varying float vCyclePos;
      varying float vWorldY;

      void main() {
        if (vRetract > 0.97 || vCyclePos < 0.32) discard;

        float fadeIn = smoothstep(0.32, 0.72, vCyclePos);
        float fadeOut = 1.0 - smoothstep(0.68, 0.97, vRetract);

        if (vIsDroplet > 0.5) {
          // Molten golden-amber spirit essence pearls rising into the lantern
          vec3 dropCol = mix(vec3(0.55, 1.85, 1.45), vec3(3.6, 2.05, 0.48), 1.0 - vRootNorm);
          float alpha = fadeIn * fadeOut * 0.92;
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(dropCol * alpha, alpha);
          return;
        }

        // Gnarled golden-amber spirit bark with glowing longitudinal sap veins
        float veinWave = sin(vTubeAngle * 6.28318 * 2.0 + vRootNorm * 10.0);
        float sapVein = smoothstep(0.35, 0.96, veinWave);

        // Upward-flowing spirit absorption pulses (travels from tips vRootNorm=1 UP to lantern vRootNorm=0)
        float suckPulse = 0.5 + 0.5 * sin(vRootNorm * 16.0 + uTime * 7.8);
        float brightStream = pow(suckPulse, 2.2);

        // Color palette: warm bronze-gold gnarled core -> blazing molten-gold veins -> ethereal jade-cyan absorption tips
        vec3 coreAmber = vec3(1.45, 0.68, 0.14);
        vec3 moltenVein = vec3(3.4, 1.92, 0.44);
        vec3 earthEssence = vec3(0.42, 1.55, 1.32);

        vec3 col = mix(coreAmber, moltenVein, sapVein * (0.65 + 0.55 * brightStream));
        // Subtle jade-gold aura near the submerged tips drawing energy from water/earth
        col = mix(col, earthEssence, smoothstep(0.58, 0.98, vRootNorm) * 0.52);

        // Luminous meniscus ring right where roots break the water/ground plane (y ~ 0)
        float surfaceGlow = exp(-abs(vWorldY) * 4.5) * (1.0 - vRetract);
        col += vec3(1.8, 1.45, 0.55) * surfaceGlow * 0.95;

        col *= (0.78 + 0.42 * brightStream) * (1.0 + (1.0 - vRetract) * 0.35);

        float tipFade = 1.0 - smoothstep(0.72, 1.0, vRootNorm);
        float alpha = fadeIn * fadeOut * (0.26 + 0.74 * tipFade) * 0.90;
        if (alpha < 0.015) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}
