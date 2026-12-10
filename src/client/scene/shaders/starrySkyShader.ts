import * as THREE from 'three';

export interface StarrySkyUniforms {
  [key: string]: THREE.IUniform;
  uTime: { value: number };
  uSwirlSpeed: { value: number };
  uTopColor: { value: THREE.Color };
  uBottomColor: { value: THREE.Color };
  uHorizonColor: { value: THREE.Color };
  uStreamColor: { value: THREE.Color };
  uHighlightColor: { value: THREE.Color };
  uImpastoStrength: { value: number };
  uAudioReactivity: { value: number };
  uBassEnergy: { value: number };
}

export const starrySkyVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPosition;
  varying vec3 vNormal;

  void main() {
    vUv = uv;
    vNormal = normal;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const starrySkyFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uSwirlSpeed;
  uniform vec3 uTopColor;
  uniform vec3 uBottomColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uStreamColor;
  uniform vec3 uHighlightColor;
  uniform float uImpastoStrength;
  uniform float uBassEnergy;

  varying vec2 vUv;
  varying vec3 vWorldPosition;
  varying vec3 vNormal;

  float hash31(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.13, 0.27, 0.19));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  vec3 hash33(vec3 p) {
    p = vec3(
      dot(p, vec3(127.1, 311.7, 74.7)),
      dot(p, vec3(269.5, 183.3, 246.1)),
      dot(p, vec3(113.5, 271.9, 124.6))
    );
    return fract(sin(p) * 43758.5453123);
  }

  float snoise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
          mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
          mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * snoise3(p);
      p = p * 2.02 + vec3(13.7, 29.1, 19.3);
      a *= 0.5;
    }
    return v;
  }

  // Rodrigues rotation around a 3D unit axis: completely seam-free on the full 360° sphere
  vec3 rotateAxis(vec3 v, vec3 k, float a) {
    float c = cos(a);
    float s = sin(a);
    return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
  }

  // Smooth solid-body-core 3D vortex: tight inner curl without pole/zenith pinching
  vec3 applyVortex3D(vec3 p, vec3 axis, float strength, float falloff, float timeShift) {
    vec3 diff = p - axis;
    float d2 = dot(diff, diff);
    float influence = exp(-d2 * falloff);
    float coreZero = 1.0 - exp(-d2 * 14.0);
    float angle = strength * influence * coreZero + timeShift * influence * coreZero;
    return normalize(rotateAxis(p, axis, angle));
  }

  float sampleFlow(vec3 pDir, float t) {
    vec3 q = vec3(
      fbm3(pDir * 2.15 + vec3(0.05 * t, 0.03 * t, -0.04 * t)),
      fbm3(pDir * 2.15 + vec3(4.2, 9.1, 2.7) - 0.03 * t),
      fbm3(pDir * 2.15 + vec3(7.9, 1.4, 6.3) + 0.04 * t)
    );
    vec3 r = vec3(
      fbm3(pDir * 2.55 + 1.75 * q + vec3(0.06 * t, -0.03 * t, 0.04 * t)),
      fbm3(pDir * 2.55 + 1.75 * q + vec3(8.3, 2.8, 5.1) - 0.04 * t),
      fbm3(pDir * 2.55 + 1.75 * q + vec3(3.1, 6.7, 9.4) + 0.03 * t)
    );
    float baseFbm = fbm3(pDir * 2.85 + 1.95 * r);
    // Horizontal wind-stream carrier modulated by organic noise so the two interlocking vortices
    // visibly curl bright/dark sky streams into each other like Van Gogh's twin spiral heads.
    float streamBand = 0.5 + 0.5 * sin(pDir.y * 7.5 + r.x * 2.8 + r.z * 1.8);
    return mix(baseFbm, streamBand, 0.30);
  }

  // Six balanced 3D unit-sphere vortex centers across 360° (Van Gogh interlocking double-spiral)
  vec3 applyVortexField(vec3 dir, float pulse, float swirlShift) {
    // Iconic Van Gogh interlocking pair right above the church spire:
    // v1 (large upper-left clockwise curl) + v2 (paired lower-right counter-clockwise curl tucked right into v1)
    vec3 v1 = normalize(vec3(-0.06, 0.40, -0.91));
    vec3 v2 = normalize(vec3( 0.20, 0.27, -0.94));
    vec3 v3 = normalize(vec3(-0.62, 0.36, -0.69)); // Farther Western Eddy so it doesn't break the main S-wave
    vec3 v4 = normalize(vec3( 0.76, 0.32,  0.56)); // South-Eastern Swirl (+X/+Z)
    vec3 v5 = normalize(vec3(-0.62, 0.34,  0.71)); // Rear Milky Way Vortex (-X/+Z)
    vec3 v6 = normalize(vec3(-0.88, 0.28, -0.38)); // Western Flank Eddy

    // Sweeping horizontal S-wave shear before vortex curling so the stream curls smoothly into both eyes
    vec3 p = dir;
    float sWave = sin(p.x * 2.8 + 0.45) * 0.095;
    p = normalize(p + vec3(0.0, sWave, 0.0));

    // Compact vortex falloff so only the twin eyes curl tightly while outer tails flow openly into the sky
    p = applyVortex3D(p, v1,  5.20 * pulse,  8.5,  0.85 * swirlShift);
    p = applyVortex3D(p, v2, -4.60 * pulse, 10.5, -0.78 * swirlShift);
    p = applyVortex3D(p, v3,  2.10 * pulse,  7.5,  0.45 * swirlShift);
    p = applyVortex3D(p, v4,  2.30 * pulse,  6.5,  0.48 * swirlShift);
    p = applyVortex3D(p, v5, -2.20 * pulse,  6.5, -0.45 * swirlShift);
    p = applyVortex3D(p, v6,  1.95 * pulse,  7.0,  0.40 * swirlShift);
    return p;
  }

  void main() {
    vec3 dir = normalize(vWorldPosition);
    // Bounded time wrap prevents float32 precision drift during multi-hour sessions
    float t = mod(uTime * 0.22 * uSwirlSpeed, 628.31853);
    float pulse = 1.0 + 0.06 * sin(t * 2.2);

    // Perpetual Dual-Phase Flow Advection (2-phase crossfade + spatial phase jitter):
    // Flows continuously in one direction forever without over-winding or squeezing layers together.
    float phaseJitter = snoise3(dir * 1.35) * 0.26;
    float cycle = t * 0.14 + phaseJitter;
    float phase0 = fract(cycle);
    float phase1 = fract(cycle + 0.5);
    // Smooth crossfade weight: 0 when phase0 is near 0.5 (peak clarity), 1 when phase0 nears 0/1 (reset)
    float blendW = smoothstep(0.0, 1.0, abs(2.0 * phase0 - 1.0));

    float shift0 = phase0 * 1.45;
    float shift1 = phase1 * 1.45;
    vec3 pDir0 = applyVortexField(dir, pulse, shift0);
    vec3 pDir1 = applyVortexField(dir, pulse, shift1);

    float flow0 = sampleFlow(pDir0, phase0 * 1.65);
    float flow1 = sampleFlow(pDir1, phase1 * 1.65);
    float flow = mix(flow0, flow1, blendW);

    // Primary active direction for lightweight tangent & ribbon evaluation (keeps GPU cost flat)
    vec3 pDir = normalize(mix(pDir0, pDir1, blendW));

    // Spherical-tangent finite-difference gradient for seam-free curved flow ribbons
    float eps = 0.036;
    float gradT = mix(phase0, phase1, blendW) * 1.65;
    float fx = sampleFlow(normalize(pDir + vec3(eps, 0.0, 0.0)), gradT) - flow;
    float fy = sampleFlow(normalize(pDir + vec3(0.0, eps, 0.0)), gradT) - flow;
    float fz = sampleFlow(normalize(pDir + vec3(0.0, 0.0, eps)), gradT) - flow;
    vec3 grad3 = vec3(fx, fy, fz);
    vec3 surfGrad = grad3 - pDir * dot(grad3, pDir);
    vec3 flowTangent = normalize(cross(pDir, surfGrad + vec3(0.0001, 0.0002, 0.0001)));

    // Smooth continuous painterly flow ribbons (broad, airy bands — never overly dense)
    float ribbonPhase0 = flow0 * 11.5 + snoise3(pDir0 * 6.5) * 2.0 - phase0 * 6.2831853;
    float ribbonPhase1 = flow1 * 11.5 + snoise3(pDir1 * 6.5) * 2.0 - phase1 * 6.2831853;
    float ribbonWave = mix(sin(ribbonPhase0), sin(ribbonPhase1), blendW);
    float dash0 = smoothstep(0.18, 0.85, snoise3(pDir0 * 14.0 - flowTangent * (phase0 * 2.2)));
    float dash1 = smoothstep(0.18, 0.85, snoise3(pDir1 * 14.0 - flowTangent * (phase1 * 2.2)));
    float dashEnvelope = mix(dash0, dash1, blendW);
    float impasto = smoothstep(-0.34, 0.84, ribbonWave) * (0.48 + 0.52 * dashEnvelope) * uImpastoStrength;

    // Rich Van Gogh nocturnal palette (linear RGB for HDR OutputPass ACESFilmic + sRGB)
    float heightFactor = clamp(dir.y * 1.15 + 0.12, 0.0, 1.0);
    vec3 baseSky = mix(uHorizonColor, mix(uBottomColor, uTopColor, heightFactor), smoothstep(0.0, 0.42, heightFactor));

    vec3 deepCobalt = vec3(0.006, 0.032, 0.24);
    baseSky = mix(baseSky, deepCobalt, smoothstep(0.18, 0.68, flow) * 0.78);

    // Interwoven deep-blue and luminous ice-white/cream-blue streams
    float streamMask = smoothstep(0.32, 0.70, flow);
    vec3 skyColor = mix(baseSky, uStreamColor * 0.74, streamMask * 0.80);

    float whiteWeave = smoothstep(0.10, 0.78, ribbonWave) * smoothstep(0.34, 0.72, flow) * (0.45 + 0.55 * dashEnvelope);
    vec3 luminousWhiteBlue = vec3(0.74, 0.82, 0.88);
    skyColor = mix(skyColor, luminousWhiteBlue, whiteWeave * 0.52);

    float blueWeave = smoothstep(0.15, 0.82, -ribbonWave) * smoothstep(0.20, 0.70, flow);
    skyColor = mix(skyColor, vec3(0.008, 0.042, 0.28), blueWeave * 0.44);

    // Warm yellow-ochre luminous wind curls & moonlit cyan ribbons (kept below bloom threshold)
    float safeBass = clamp(uBassEnergy, 0.0, 1.5);
    float goldMask = smoothstep(0.56, 0.86, flow + impasto * 0.34);
    skyColor = mix(skyColor, uHighlightColor * 0.62, goldMask * (0.48 + safeBass * 0.14));

    // Iconic Van Gogh Great Spiral Current arcing across the north hero sky toward the Crescent Moon
    float northArc = (1.0 - smoothstep(-0.65, 0.15, dir.z)) * smoothstep(0.05, 0.22, dir.y) * (1.0 - smoothstep(0.40, 0.84, dir.y));
    float spiralWaveY = 0.26 + 0.12 * sin(dir.x * 3.8 + 0.65) + 0.05 * cos(dir.x * 7.2 - t * 0.6);
    float currentBand = exp(-pow((dir.y - spiralWaveY) * 6.2, 2.0)) * northArc;
    float currentStroke = smoothstep(-0.22, 0.86, ribbonWave) * (0.45 + 0.55 * dashEnvelope);
    vec3 currentTint = mix(vec3(0.24, 0.56, 0.82), vec3(0.86, 0.78, 0.46), smoothstep(0.45, 0.88, flow + currentStroke * 0.25));
    skyColor = mix(skyColor, currentTint, currentBand * (0.36 + 0.46 * currentStroke));

    // Secondary lower northern horizon luminous wind ribbon visible behind the Alpilles in mid-vista & spawn
    float lowerNorthArc = (1.0 - smoothstep(-0.55, 0.25, dir.z)) * smoothstep(0.03, 0.14, dir.y) * (1.0 - smoothstep(0.16, 0.32, dir.y));
    float lowerWave = smoothstep(-0.18, 0.82, ribbonWave) * (0.42 + 0.58 * dashEnvelope);
    skyColor = mix(skyColor, vec3(0.20, 0.48, 0.78), lowerNorthArc * (0.24 + 0.34 * lowerWave));

    // Thick impasto oil ridge sheen & dark Prussian groove contrast between brush strokes
    float grooveMask = 1.0 - smoothstep(-0.78, 0.30, ribbonWave);
    skyColor = mix(skyColor, vec3(0.005, 0.014, 0.068), grooveMask * 0.28 * uImpastoStrength);
    skyColor += (impasto - 0.36) * 0.17 * mix(uStreamColor * 0.82, uHighlightColor * 0.64, goldMask);

    // Seamless atmospheric horizon haze matching distant Alpilles valley mist (zero hard cutoff seam)
    float horizonGlow = exp(-abs(dir.y) * 6.2);
    skyColor += vec3(0.024, 0.058, 0.165) * horizonGlow;
    vec3 valleyMistHorizon = mix(vec3(0.014, 0.036, 0.118), uHorizonColor * 0.25 + vec3(0.012, 0.030, 0.098), 0.35);
    float belowHorizonBlend = 1.0 - smoothstep(-0.06, 0.09, dir.y);
    skyColor = mix(skyColor, valleyMistHorizon, belowHorizonBlend * 0.92);
    skyColor = clamp(skyColor, vec3(0.008), vec3(0.66));

    // 360° Distant Painted Starry Halos & Twinkling Micro-Stars across side/rear/zenith skies
    if (dir.y > 0.03) {
      float elevFade = smoothstep(0.03, 0.16, dir.y);
      float heroZone = (1.0 - smoothstep(-0.72, -0.15, dir.z)) * (1.0 - smoothstep(0.18, 0.66, dir.y));
      float surroundMask = mix(1.0, 0.18, heroZone);

      vec3 g1 = dir * 12.0;
      vec3 cell1 = floor(g1);
      for (int dz = -1; dz <= 1; dz++) {
        for (int dy = -1; dy <= 1; dy++) {
          for (int dx = -1; dx <= 1; dx++) {
            vec3 nCell = cell1 + vec3(float(dx), float(dy), float(dz));
            vec3 rnd1 = hash33(nCell);
            if (rnd1.x > 0.93) {
              vec3 starCenter = nCell + 0.30 + 0.40 * rnd1;
              float angDist = length(g1 - starCenter);
              if (angDist < 0.78) {
                float twinkle = 0.84 + 0.16 * sin(uTime * (1.8 + rnd1.y * 2.2) + rnd1.z * 12.0);
                float edgeSmooth = 1.0 - smoothstep(0.15, 0.78, angDist);
                float starCore = exp(-(angDist * angDist) * 32.0);
                float softHalo = exp(-(angDist * angDist) * 5.4) * edgeSmooth;
                vec3 starTint = mix(vec3(1.0, 0.90, 0.56), vec3(0.76, 0.92, 1.0), rnd1.y * 0.35);
                skyColor += (starCore * 1.15 + softHalo * 0.34) * starTint * twinkle * elevFade * surroundMask;
              }
            }
          }
        }
      }

      vec3 g2 = dir * 34.0;
      vec3 cell2 = floor(g2);
      for (int dz = -1; dz <= 1; dz++) {
        for (int dy = -1; dy <= 1; dy++) {
          for (int dx = -1; dx <= 1; dx++) {
            vec3 nCell2 = cell2 + vec3(float(dx), float(dy), float(dz));
            vec3 rnd2 = hash33(nCell2);
            if (rnd2.x > 0.945) {
              vec3 microCenter = nCell2 + 0.30 + 0.40 * rnd2;
              float dMicro = length(g2 - microCenter);
              if (dMicro < 0.45) {
                float microTwinkle = 0.68 + 0.32 * sin(uTime * (2.4 + rnd2.z * 3.0) + rnd2.y * 20.0);
                float microGlow = exp(-(dMicro * dMicro) * 26.0) * (1.0 - smoothstep(0.10, 0.45, dMicro));
                skyColor += vec3(1.0, 0.96, 0.80) * microGlow * microTwinkle * elevFade * 0.72;
              }
            }
          }
        }
      }
    }

    gl_FragColor = vec4(skyColor, 1.0);
  }
`;

export function createStarrySkyMaterial(customUniforms?: Partial<{
  swirlSpeed: number;
  topColor: string | THREE.Color;
  bottomColor: string | THREE.Color;
  horizonColor: string | THREE.Color;
  streamColor: string | THREE.Color;
  highlightColor: string | THREE.Color;
  impastoStrength: number;
}>): THREE.ShaderMaterial {
  const uniforms: StarrySkyUniforms = {
    uTime: { value: 0.0 },
    uSwirlSpeed: { value: customUniforms?.swirlSpeed ?? 1.2 },
    uTopColor: {
      value: customUniforms?.topColor instanceof THREE.Color
        ? customUniforms.topColor
        : new THREE.Color(customUniforms?.topColor ?? '#081542')
    },
    uBottomColor: {
      value: customUniforms?.bottomColor instanceof THREE.Color
        ? customUniforms.bottomColor
        : new THREE.Color(customUniforms?.bottomColor ?? '#1f3e78')
    },
    uHorizonColor: {
      value: customUniforms?.horizonColor instanceof THREE.Color
        ? customUniforms.horizonColor
        : new THREE.Color(customUniforms?.horizonColor ?? '#285249')
    },
    uStreamColor: {
      value: customUniforms?.streamColor instanceof THREE.Color
        ? customUniforms.streamColor
        : new THREE.Color(customUniforms?.streamColor ?? '#6bc5ea')
    },
    uHighlightColor: {
      value: customUniforms?.highlightColor instanceof THREE.Color
        ? customUniforms.highlightColor
        : new THREE.Color(customUniforms?.highlightColor ?? '#f6db6b')
    },
    uImpastoStrength: { value: customUniforms?.impastoStrength ?? 0.72 },
    uAudioReactivity: { value: 1.0 },
    uBassEnergy: { value: 0.0 }
  };

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: starrySkyVertexShader,
    fragmentShader: starrySkyFragmentShader,
    side: THREE.BackSide,
    depthWrite: false
  });
}
