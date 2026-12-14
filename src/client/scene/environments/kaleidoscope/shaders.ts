import * as THREE from 'three';
import { createPaletteColors, type KaleidoscopePalette } from './palettes';

export interface KaleidoscopeSharedUniforms {
  uTime: { value: number };
  uCameraPos: { value: THREE.Vector3 };
  uSymmetryFolds: { value: number };
  uMotionSpeed: { value: number };
  uBgColor: { value: THREE.Color };
  uPrimaryColor: { value: THREE.Color };
  uSecondaryColor: { value: THREE.Color };
  uAccentColor: { value: THREE.Color };
  uFloorTint: { value: THREE.Color };
  uPulseOrigin: { value: THREE.Vector3 };
  uPulseTime: { value: number };
}

export function createKaleidoscopeSharedUniforms(
  palette: KaleidoscopePalette,
): KaleidoscopeSharedUniforms {
  const c = createPaletteColors(palette);
  return {
    uTime: { value: 0 },
    uCameraPos: { value: new THREE.Vector3(0, 4, 34) },
    uSymmetryFolds: { value: 6.0 },
    uMotionSpeed: { value: 1.0 },
    uBgColor: { value: c.bg },
    uPrimaryColor: { value: c.primary },
    uSecondaryColor: { value: c.secondary },
    uAccentColor: { value: c.accent },
    uFloorTint: { value: c.floorTint },
    uPulseOrigin: { value: new THREE.Vector3(0, 0, 0) },
    uPulseTime: { value: -10.0 },
  };
}

export function applyPaletteToSharedUniforms(
  uniforms: KaleidoscopeSharedUniforms,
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
 * Core Shader 1: KIFS 3D Raymarching Core (KifsCoreShader)
 * Renders an infinitely deep Kaleidoscopic Iterated Function System inside a faceted
 * crystal shell using true object-space raymarching (48 steps) for authentic 3D parallax.
 */
export function createKifsCoreMaterial(
  shared: KaleidoscopeSharedUniforms,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uCameraPos: shared.uCameraPos,
      uSymmetryFolds: shared.uSymmetryFolds,
      uMotionSpeed: shared.uMotionSpeed,
      uBgColor: shared.uBgColor,
      uPrimaryColor: shared.uPrimaryColor,
      uSecondaryColor: shared.uSecondaryColor,
      uAccentColor: shared.uAccentColor,
      uInvModel: { value: new THREE.Matrix4() },
      uCoreRadius: { value: 5.2 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;

      void main() {
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform vec3 uCameraPos;
      uniform float uSymmetryFolds;
      uniform float uMotionSpeed;
      uniform vec3 uBgColor;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;
      uniform mat4 uInvModel;
      uniform float uCoreRadius;

      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;

      mat2 rot2(float a) {
        float c = cos(a);
        float s = sin(a);
        return mat2(c, -s, s, c);
      }

      vec2 foldPolar(vec2 p, float folds) {
        float n = max(folds, 3.0);
        float sector = 6.2831853 / n;
        float angle = atan(p.y, p.x);
        angle = mod(angle + sector * 0.5, sector) - sector * 0.5;
        angle = abs(angle);
        return vec2(cos(angle), sin(angle)) * length(p);
      }

      // Returns vec3(distance, orbitTrapMin, edgeTrap)
      vec3 mapKifs(vec3 p, float t) {
        vec3 z = p;
        z.xz = foldPolar(z.xz, uSymmetryFolds);

        float scale = 1.0;
        float trapMin = 100.0;
        float edgeTrap = 100.0;

        float a1 = t * 0.16;
        float a2 = t * 0.11 + 0.42;

        for (int i = 0; i < 6; i++) {
          z = abs(z);
          if (z.x < z.y) z.xy = z.yx;
          if (z.x < z.z) z.xz = z.zx;
          if (z.y < z.z) z.yz = z.zy;

          z.xy *= rot2(a1 + float(i) * 0.08);
          z.yz *= rot2(a2 - float(i) * 0.05);

          float k = 1.72;
          z = z * k - vec3(1.18, 0.84, 0.58) * (k - 1.0);
          scale *= k;

          float r2 = dot(z, z);
          trapMin = min(trapMin, r2);
          edgeTrap = min(edgeTrap, min(abs(z.x - z.y), abs(z.y - z.z)));
        }

        // Faceted architectural strut + jewel octahedral core
        float boxD = (length(max(abs(z) - vec3(0.46, 0.14, 0.46), 0.0)) - 0.03) / scale;
        float octD = (abs(z.x) + abs(z.y) + abs(z.z) - 0.92) * 0.57735 / scale;
        float d = min(boxD, octD);
        return vec3(d, clamp(sqrt(max(trapMin, 0.0001)) * 0.42, 0.0, 1.0), clamp(edgeTrap * 1.4, 0.0, 1.0));
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(uCameraPos - vWorldPos);
        float ndotv = clamp(dot(N, V), 0.0001, 1.0);
        float fresnel = pow(clamp(1.0 - ndotv, 0.0001, 1.0), 3.0);

        // Transform world ray into object space for true 3D view-dependent parallax
        vec3 roLocal = (uInvModel * vec4(uCameraPos, 1.0)).xyz;
        vec3 hitLocal = vLocalPos;
        vec3 rdLocal = normalize(hitLocal - roLocal);

        // Refract ray slightly as it enters the optical crystal shell
        vec3 localN = normalize(vLocalPos);
        vec3 rd = normalize(refract(rdLocal, localN, 0.88));
        if (length(rd) < 0.01) {
          rd = rdLocal;
        }

        float invR = 1.0 / max(uCoreRadius, 0.1);
        vec3 pos = hitLocal * invR * 1.15;
        float tAnim = uTime * max(uMotionSpeed, 0.05);

        vec3 accum = vec3(0.0);
        float transmittance = 1.0;
        float marchDist = 0.06;

        // 48-step volumetric + surface KIFS march
        for (int stepIdx = 0; stepIdx < 48; stepIdx++) {
          vec3 p = pos + rd * marchDist;
          float radial = length(p);
          if (radial > 1.75 && marchDist > 0.45) {
            break;
          }

          vec3 res = mapKifs(p, tAnim);
          float d = res.x;
          float trap = res.y;
          float edge = res.z;

          // Luminous cathedral-like gold/sapphire energy along fractal ridges
          float ridge = exp(-abs(d) * 28.0);
          float filigree = 1.0 - smoothstep(0.02, 0.24, edge);

          vec3 bandColor = mix(uSecondaryColor, uPrimaryColor, smoothstep(0.18, 0.78, trap));
          bandColor = mix(bandColor, uAccentColor, filigree * 0.48);

          float depthAtten = exp(-marchDist * 0.62);
          accum += bandColor * (ridge * 0.115 + filigree * ridge * 0.095) * depthAtten * transmittance;

          if (d < 0.0035) {
            // Crisp jewel facet strike
            float sheen = 0.55 + 0.45 * sin(trap * 9.0 - tAnim * 0.7);
            vec3 coreStrike = mix(uPrimaryColor, uSecondaryColor, sheen);
            accum += coreStrike * 0.72 * depthAtten * transmittance;
            transmittance *= 0.42;
            marchDist += 0.032;
          } else {
            marchDist += clamp(d * 0.78, 0.014, 0.11);
          }

          if (transmittance < 0.05) {
            break;
          }
        }

        // Deep obsidian void backdrop inside the crystal
        vec3 innerColor = mix(uBgColor * 1.35, accum, clamp(1.0 - transmittance * 0.45, 0.0, 1.0));
        innerColor += accum * 0.52;

        // Faceted outer glass sheen + champagne rim catchlight
        vec3 lightDir = normalize(vec3(0.45, 0.82, 0.35));
        vec3 H = normalize(lightDir + V);
        float spec = pow(clamp(dot(N, H), 0.0001, 1.0), 48.0);

        vec3 rimColor = mix(uSecondaryColor, uPrimaryColor, 0.62);
        vec3 finalColor = innerColor + rimColor * fresnel * 0.92 + uPrimaryColor * spec * 0.85;

        // Soft filmic shoulder to prevent whiteout bloom
        finalColor = finalColor / (vec3(1.0) + finalColor * 0.32);

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
    side: THREE.FrontSide,
  });
}

/**
 * Core Shader 2: Dichroic Thin-Film Iridescence Glass (DichroicGlassShader)
 * Simulates physical optical path difference interference constrained to the active
 * luxury palette so crystals gleam like museum dichroic glass rather than RGB neon.
 */
export function createDichroicGlassMaterial(
  shared: KaleidoscopeSharedUniforms,
  options?: { opacity?: number; filmThickness?: number },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uCameraPos: shared.uCameraPos,
      uMotionSpeed: shared.uMotionSpeed,
      uBgColor: shared.uBgColor,
      uPrimaryColor: shared.uPrimaryColor,
      uSecondaryColor: shared.uSecondaryColor,
      uAccentColor: shared.uAccentColor,
      uOpacity: { value: options?.opacity ?? 0.84 },
      uFilmThickness: { value: options?.filmThickness ?? 1.45 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform vec3 uCameraPos;
      uniform float uMotionSpeed;
      uniform vec3 uBgColor;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;
      uniform float uOpacity;
      uniform float uFilmThickness;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;

      void main() {
        vec3 N = normalize(vWorldNormal);
        if (!gl_FrontFacing) {
          N = -N;
        }
        vec3 V = normalize(uCameraPos - vWorldPos);
        float ndotv = clamp(dot(N, V), 0.0001, 1.0);

        // Thin-film optical path difference (cos(2*pi*(opd + phase)))
        float tAnim = uTime * max(uMotionSpeed, 0.05) * 0.25;
        float spatialShift = (vWorldPos.y * 0.14 + (vWorldPos.x + vWorldPos.z) * 0.045);
        float opd = uFilmThickness * sqrt(max(1.0 - 0.55 * (1.0 - ndotv * ndotv), 0.05)) + spatialShift + tAnim * 0.12;
        vec3 thinFilm = 0.5 + 0.5 * cos(6.2831853 * (opd + vec3(0.0, 0.33, 0.67)));

        // Harmonize interference channels strictly with curated museum palette
        vec3 dichroic =
          uPrimaryColor * (0.28 + thinFilm.r * 0.58) +
          uSecondaryColor * (0.24 + thinFilm.g * 0.56) +
          uAccentColor * (0.14 + thinFilm.b * 0.36);
        dichroic *= 0.62;

        // Sharp Fresnel edge luminance
        float fresnel = pow(clamp(1.0 - ndotv, 0.0001, 1.0), 2.8);

        // Internal prism refraction caustics
        float facetWave = sin(vWorldPos.y * 2.8 - tAnim * 1.4 + dot(N, vec3(2.1, 1.4, -1.7))) * 0.5 + 0.5;
        float causticLine = smoothstep(0.72, 0.98, facetWave);

        // Dual museum spotlights
        vec3 L1 = normalize(vec3(0.45, 0.85, 0.32));
        vec3 L2 = normalize(vec3(-0.62, 0.58, -0.45));
        float spec1 = pow(clamp(dot(N, normalize(L1 + V)), 0.0001, 1.0), 64.0);
        float spec2 = pow(clamp(dot(N, normalize(L2 + V)), 0.0001, 1.0), 42.0);

        vec3 baseBody = mix(uBgColor * 1.65, dichroic, 0.42 + fresnel * 0.58);
        vec3 color = baseBody
          + mix(uSecondaryColor, uPrimaryColor, fresnel) * causticLine * 0.28
          + uPrimaryColor * spec1 * 0.95
          + uSecondaryColor * spec2 * 0.55
          + mix(uPrimaryColor, uAccentColor, 0.38) * fresnel * 0.72;

        // Soft filmic compression
        color = color / (vec3(1.0) + color * 0.28);

        float alpha = clamp(uOpacity * (0.58 + fresnel * 0.42 + spec1 * 0.2), 0.35, 0.96);
        gl_FragColor = vec4(color, alpha);
      }
    `,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });
}

/**
 * Core Shader 3: Infinity Mirror Floor & Portal Wall (InfinityMirrorWallShader)
 * Simulates deep receding luminous geometric corridors + physical iron-glass green-cyan
 * depth attenuation + concentric interactive ripple rings.
 */
export function createInfinityMirrorMaterial(
  shared: KaleidoscopeSharedUniforms,
  options?: { isFloor?: boolean; maxRadius?: number; depthLayers?: number },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uCameraPos: shared.uCameraPos,
      uSymmetryFolds: shared.uSymmetryFolds,
      uMotionSpeed: shared.uMotionSpeed,
      uBgColor: shared.uBgColor,
      uPrimaryColor: shared.uPrimaryColor,
      uSecondaryColor: shared.uSecondaryColor,
      uAccentColor: shared.uAccentColor,
      uFloorTint: shared.uFloorTint,
      uPulseOrigin: shared.uPulseOrigin,
      uPulseTime: shared.uPulseTime,
      uIsFloor: { value: options?.isFloor === false ? 0.0 : 1.0 },
      uMaxRadius: { value: options?.maxRadius ?? 240.0 },
      uDepthLayers: { value: options?.depthLayers ?? 9.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform vec3 uCameraPos;
      uniform float uSymmetryFolds;
      uniform float uMotionSpeed;
      uniform vec3 uBgColor;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;
      uniform vec3 uFloorTint;
      uniform vec3 uPulseOrigin;
      uniform float uPulseTime;
      uniform float uIsFloor;
      uniform float uMaxRadius;
      uniform float uDepthLayers;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;

      // Signed distance to regular N-gon boundary
      float sdRegularPolygon(vec2 p, float r, float sides) {
        float n = max(sides, 3.0);
        float an = 3.14159265 / n;
        float he = r * cos(an);
        float angle = atan(p.y, p.x);
        float bn = mod(angle + an, 2.0 * an) - an;
        vec2 q = length(p) * vec2(cos(bn), abs(sin(bn)));
        return q.x - he;
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(uCameraPos - vWorldPos);
        float ndotv = clamp(abs(dot(N, V)), 0.0001, 1.0);
        float fresnel = pow(clamp(1.0 - ndotv, 0.0001, 1.0), 3.4);

        float tAnim = uTime * max(uMotionSpeed, 0.05);
        float folds = max(uSymmetryFolds, 3.0);

        // Compute parallax projection offset into the virtual mirror depth
        vec2 baseCoord = uIsFloor > 0.5 ? vWorldPos.xz : (vUv - 0.5) * 28.0;
        vec2 parallaxDir = uIsFloor > 0.5
          ? (-V.xz / max(abs(V.y), 0.24))
          : (vec2(-V.x, -V.y) / max(abs(V.z), 0.24));
        parallaxDir = clamp(parallaxDir, vec2(-2.2), vec2(2.2));

        float radialDist = length(baseCoord);
        float radialFade = 1.0 - smoothstep(uMaxRadius * 0.58, uMaxRadius * 0.98, radialDist);

        // Obsidian mirror base
        vec3 col = mix(uBgColor, uFloorTint, 0.65);

        // Receding infinity mirror depth rings & polygonal frames
        vec3 mirrorAccum = vec3(0.0);
        float scaleUnit = uIsFloor > 0.5 ? 24.0 : 5.2;

        for (int i = 0; i < 9; i++) {
          float fi = float(i);
          if (fi >= uDepthLayers) {
            break;
          }
          float depth = 1.0 + fi * 1.15;
          float depthFactor = exp(-fi * 0.24);

          // Real physical mirror glass absorption (slight green-cyan tint with each bounce)
          vec3 glassTint = exp(-fi * vec3(0.22, 0.11, 0.13));

          // Parallax-shifted coordinate at virtual depth
          vec2 p = baseCoord + parallaxDir * (depth * (uIsFloor > 0.5 ? 2.1 : 0.48));

          // Subtle rotation per depth plane
          float rotA = tAnim * 0.035 * (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0) + fi * 0.07;
          float ca = cos(rotA);
          float sa = sin(rotA);
          p = mat2(ca, -sa, sa, ca) * p;

          float frameRadius = scaleUnit * (0.48 + fi * 0.56);
          float polyD = abs(sdRegularPolygon(p, frameRadius, folds));
          float ringLine = 1.0 - smoothstep(0.06, 0.34 + fi * 0.06, polyD);

          // Fine concentric orbital arc
          float circleD = abs(length(p) - frameRadius * 1.18);
          float circleLine = (1.0 - smoothstep(0.04, 0.24 + fi * 0.04, circleD)) * 0.62;

          // Radial star spokes aligned to symmetry folds
          float angle = atan(p.y, p.x);
          float sector = 6.2831853 / folds;
          float spokeDist = abs(mod(angle + sector * 0.5, sector) - sector * 0.5) * length(p);
          float spokeLine = (1.0 - smoothstep(0.04, 0.22, spokeDist))
            * smoothstep(4.0, 14.0, length(p))
            * (1.0 - smoothstep(145.0, 215.0, length(p)))
            * 0.36;

          // Subtle luminous pearls at polygon vertices (Kusama-inspired micro points)
          float cornerMask = 1.0 - smoothstep(0.15, 0.95, abs(mod(angle, sector) - sector * 0.5) * length(p));
          float pearl = (1.0 - smoothstep(0.08, 0.55, abs(length(p) - frameRadius))) * cornerMask * 1.35;

          vec3 layerColor = mix(uPrimaryColor, uSecondaryColor, mod(fi, 2.0) * 0.72 + 0.14);
          if (fi > 4.5) {
            layerColor = mix(layerColor, uAccentColor, 0.38);
          }

          mirrorAccum += layerColor * glassTint * (ringLine * 0.72 + circleLine + spokeLine + pearl * 0.65) * depthFactor;
        }

        // Subtle outer museum grid so large 480m expanse always has spatial depth cues
        if (uIsFloor > 0.5) {
          vec2 tile = abs(fract(vWorldPos.xz / 18.0 - 0.5) - 0.5) / 0.055;
          float gridLine = 1.0 - min(min(tile.x, tile.y), 1.0);
          float gridMask = smoothstep(26.0, 72.0, radialDist) * radialFade;
          mirrorAccum += mix(uSecondaryColor, uPrimaryColor, 0.45) * gridLine * 0.095 * gridMask;
        }

        // Gentle breathing wave + interactive ripple from uPulseOrigin
        float dtPulse = uTime - uPulseTime;
        if (dtPulse > 0.0 && dtPulse < 6.5) {
          float dPulse = length(vWorldPos.xz - uPulseOrigin.xz);
          float waveFront = dtPulse * 24.0;
          float waveRing = exp(-abs(dPulse - waveFront) * 0.38) * exp(-dtPulse * 0.55);
          mirrorAccum += mix(uPrimaryColor, uSecondaryColor, 0.5) * waveRing * 0.85;
        }

        // Central sanctuary ambient aura reflection on obsidian mirror
        float coreAura = exp(-radialDist * 0.026) * 0.32;
        vec3 auraColor = mix(uSecondaryColor, uPrimaryColor, 0.55) * coreAura;

        // Grazing angle mirror reflection tint
        vec3 grazingSheen = mix(uSecondaryColor, uPrimaryColor, 0.35) * fresnel * 0.22;

        col += mirrorAccum * (0.42 + radialFade * 0.58) + auraColor + grazingSheen;

        // Soft horizon blend into obsidian fog at the far perimeter
        col = mix(uBgColor, col, clamp(radialFade + 0.14, 0.0, 1.0));
        col = col / (vec3(1.0) + col * 0.22);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.FrontSide,
  });
}

/**
 * Optical Celestial Sky Dome: deep obsidian-sapphire canopy with subtle golden meridian arcs
 * and delicate stardust so the open-air sanctuary feels infinite from eye-level and aerial views.
 */
export function createOpticalSkyDomeMaterial(
  shared: KaleidoscopeSharedUniforms,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uMotionSpeed: shared.uMotionSpeed,
      uBgColor: shared.uBgColor,
      uPrimaryColor: shared.uPrimaryColor,
      uSecondaryColor: shared.uSecondaryColor,
      uAccentColor: shared.uAccentColor,
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform float uMotionSpeed;
      uniform vec3 uBgColor;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uAccentColor;

      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 d = normalize(vDir);
        float elev = clamp(d.y, -1.0, 1.0);
        float tAnim = uTime * max(uMotionSpeed, 0.05);

        // Deep abyssal zenith to subtly luminous horizon mist
        float horizonGlow = exp(-abs(elev) * 4.8);
        vec3 sky = mix(uBgColor * 0.72, uBgColor * 1.45, horizonGlow);
        sky += uSecondaryColor * horizonGlow * 0.065;
        sky += uAccentColor * smoothstep(0.15, 0.85, elev) * 0.035;

        // Delicate celestial meridian arcs overhead
        float az = atan(d.z, d.x);
        float meridian = abs(sin(az * 6.0 + tAnim * 0.02));
        float meridianLine = (1.0 - smoothstep(0.0, 0.012, meridian)) * smoothstep(0.08, 0.65, elev);
        float latRing = 1.0 - smoothstep(0.0, 0.008, abs(sin(elev * 9.424778)));
        sky += uPrimaryColor * (meridianLine * 0.06 + latRing * 0.045 * smoothstep(0.1, 0.9, elev));

        // Subtle stardust field in upper hemisphere
        vec2 starUv = vec2(az * 14.0, elev * 24.0);
        vec2 gv = fract(starUv) - 0.5;
        vec2 id = floor(starUv);
        float rnd = hash21(id);
        if (rnd > 0.92 && elev > 0.04) {
          float starDist = length(gv);
          float twinkle = 0.65 + 0.35 * sin(tAnim * 1.6 + rnd * 42.0);
          float star = (1.0 - smoothstep(0.02, 0.14, starDist)) * twinkle;
          vec3 starCol = mix(uPrimaryColor, uSecondaryColor, fract(rnd * 17.3));
          sky += starCol * star * 0.52 * smoothstep(0.04, 0.25, elev);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

/**
 * Soft Volumetric Gallery Light Cone Shader: additive vertical prism beam with smooth
 * grazing-angle Fresnel fade and height taper so there are zero hard cone edges.
 */
export function createVolumetricConeMaterial(
  shared: KaleidoscopeSharedUniforms,
  options?: { opacity?: number; useSecondary?: boolean },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uCameraPos: shared.uCameraPos,
      uPrimaryColor: shared.uPrimaryColor,
      uSecondaryColor: shared.uSecondaryColor,
      uOpacity: { value: options?.opacity ?? 0.24 },
      uUseSecondary: { value: options?.useSecondary ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform vec3 uCameraPos;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform float uOpacity;
      uniform float uUseSecondary;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(uCameraPos - vWorldPos);
        float ndotv = clamp(abs(dot(N, V)), 0.0001, 1.0);

        // Soft edge falloff so cone silhouette dissolves naturally
        float edgeFade = pow(ndotv, 1.85);
        float heightFade = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float shimmer = 0.88 + 0.12 * sin(uTime * 0.9 + vUv.y * 5.0);

        vec3 beamCol = mix(uPrimaryColor, uSecondaryColor, uUseSecondary);
        float alpha = edgeFade * heightFade * shimmer * uOpacity;

        gl_FragColor = vec4(beamCol * alpha, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}
