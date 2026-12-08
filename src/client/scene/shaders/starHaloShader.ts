import * as THREE from 'three';

export interface StarHaloUniforms {
  [key: string]: THREE.IUniform;
  uTime: { value: number };
  uIntensity: { value: number };
  uPulseSpeed: { value: number };
  uPulseIntensity: { value: number };
  uTrebleEnergy: { value: number };
  uCoreSigma: { value: number };
  uHaloSigma: { value: number };
  uWaveFreq: { value: number };
  uPhaseOffset: { value: number };
  uCoreColor: { value: THREE.Color };
  uHaloColor: { value: THREE.Color };
  uCoronaColor: { value: THREE.Color };
}

export const starHaloVertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const starHaloFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uPulseSpeed;
  uniform float uPulseIntensity;
  uniform float uTrebleEnergy;
  uniform float uCoreSigma;
  uniform float uHaloSigma;
  uniform float uWaveFreq;
  uniform float uPhaseOffset;
  uniform vec3 uCoreColor;
  uniform vec3 uHaloColor;
  uniform vec3 uCoronaColor;

  varying vec2 vUv;

  float sHash(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 41.23);
    return fract(p.x * p.y);
  }

  float sNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(sHash(i), sHash(i + vec2(1.0, 0.0)), u.x),
      mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec2 u = (vUv - 0.5) * 2.0;
    float r = length(u);

    if (r > 1.0) {
      discard;
    }

    float pulseMod = clamp(uPulseIntensity, 0.5, 2.2);
    float trebleMod = 1.0 + clamp(uTrebleEnergy, 0.0, 1.5) * 0.28;
    float safeCoreSigma = max(uCoreSigma * 0.56 * (1.0 + (pulseMod - 1.0) * 0.10), 0.018);
    float safeHaloSigma = max(uHaloSigma * 0.94 * (1.0 + (pulseMod - 1.0) * 0.12), 0.05);

    // Crisp jewel-like stellar nucleus + delicate 4-point optical diffraction glint
    float core = exp(-(r * r) / (safeCoreSigma * safeCoreSigma));

    float theta = atan(u.y, u.x);
    float rotA = uPhaseOffset * 0.35 + uTime * 0.04;
    float ca = cos(rotA);
    float sa = sin(rotA);
    vec2 ur = vec2(u.x * ca - u.y * sa, u.x * sa + u.y * ca);
    float spikeA = exp(-abs(ur.x) * 42.0) * exp(-abs(ur.y) * 6.5);
    float spikeB = exp(-abs(ur.y) * 42.0) * exp(-abs(ur.x) * 6.5);
    float diffraction = (spikeA + spikeB) * 0.36 * (1.0 - smoothstep(0.02, 0.42, r));

    // Crisp concentric broken Van Gogh impasto brushstroke rings (individual curved oil dabs, zero blurry airbrush!)
    float breathe = 0.92 + 0.08 * sin(uPulseSpeed * uTime * 0.85 + uPhaseOffset);
    float swirlAngle = theta + r * 3.4 - uTime * uPulseSpeed * 0.18 + uPhaseOffset;
    float dabWarp = (sNoise(vec2(cos(swirlAngle) * 3.2, sin(swirlAngle) * 3.2) + r * 5.0) - 0.5) * 0.06;
    float rWarped = r + dabWarp;

    // Distinct broken ring bands at r ~ 0.24, 0.44, 0.66
    float ring1 = exp(-pow((rWarped - 0.24) / 0.065, 2.0));
    float ring2 = exp(-pow((rWarped - 0.45) / 0.075, 2.0));
    float ring3 = exp(-pow((rWarped - 0.67) / 0.085, 2.0));

    float dabSeg1 = smoothstep(0.32, 0.72, sNoise(vec2(swirlAngle * 2.8 + uPhaseOffset, r * 14.0)));
    float dabSeg2 = smoothstep(0.30, 0.70, sNoise(vec2((theta - r * 2.2) * 3.8 + uPhaseOffset * 1.7, r * 12.0)));
    float dabSeg3 = smoothstep(0.34, 0.74, sNoise(vec2((theta + r * 1.8) * 4.6 - uTime * 0.16, r * 10.0)));

    float warmRings = (ring1 * (0.42 + 0.85 * dabSeg1) + ring2 * 0.72 * (0.35 + 0.85 * dabSeg2)) * pulseMod * breathe;
    float outerCorona = ring3 * (0.28 + 0.92 * dabSeg3) * 0.58 * trebleMod;

    vec3 color = uCoreColor * (core * 1.65 + diffraction * 0.95) * trebleMod
               + uHaloColor * (warmRings * 1.15 + core * 0.25)
               + uCoronaColor * outerCorona * 0.75;
    float alpha = clamp((core * 1.35 + diffraction * 0.42 + warmRings * 0.88 + outerCorona * 0.52), 0.0, 1.0) * uIntensity;

    float edgeFade = 1.0 - smoothstep(0.55, 1.0, r);
    alpha *= edgeFade;

    if (alpha < 0.004) {
      discard;
    }

    gl_FragColor = vec4(color * edgeFade * uIntensity, alpha);
  }
`;

export function createStarHaloMaterial(customUniforms?: Partial<{
  intensity: number;
  pulseSpeed: number;
  coreSigma: number;
  haloSigma: number;
  waveFreq: number;
  phaseOffset: number;
  coreColor: string | THREE.Color;
  haloColor: string | THREE.Color;
  coronaColor: string | THREE.Color;
}>): THREE.ShaderMaterial {
  const uniforms: StarHaloUniforms = {
    uTime: { value: 0.0 },
    uIntensity: { value: customUniforms?.intensity ?? 1.0 },
    uPulseSpeed: { value: customUniforms?.pulseSpeed ?? 1.5 },
    uPulseIntensity: { value: 1.0 },
    uTrebleEnergy: { value: 0.0 },
    uCoreSigma: { value: customUniforms?.coreSigma ?? 0.12 },
    uHaloSigma: { value: customUniforms?.haloSigma ?? 0.38 },
    uWaveFreq: { value: customUniforms?.waveFreq ?? 16.0 },
    uPhaseOffset: { value: customUniforms?.phaseOffset ?? 0.0 },
    uCoreColor: {
      value: customUniforms?.coreColor instanceof THREE.Color
        ? customUniforms.coreColor
        : new THREE.Color(customUniforms?.coreColor ?? '#fffff4')
    },
    uHaloColor: {
      value: customUniforms?.haloColor instanceof THREE.Color
        ? customUniforms.haloColor
        : new THREE.Color(customUniforms?.haloColor ?? '#fbc02d')
    },
    uCoronaColor: {
      value: customUniforms?.coronaColor instanceof THREE.Color
        ? customUniforms.coronaColor
        : new THREE.Color(customUniforms?.coronaColor ?? '#26a69a')
    }
  };

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: starHaloVertexShader,
    fragmentShader: starHaloFragmentShader,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}
