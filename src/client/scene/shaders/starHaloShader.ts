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
    float safeCoreSigma = max(uCoreSigma * 0.78 * (1.0 + (pulseMod - 1.0) * 0.14), 0.02);
    float safeHaloSigma = max(uHaloSigma * 0.92 * (1.0 + (pulseMod - 1.0) * 0.16), 0.05);

    // Crisp luminous stellar core + delicate rotated 4-point optical diffraction glint
    float core = exp(-(r * r) / (safeCoreSigma * safeCoreSigma));

    float theta = atan(u.y, u.x);
    float rotA = uPhaseOffset * 0.35 + uTime * 0.04;
    float ca = cos(rotA);
    float sa = sin(rotA);
    vec2 ur = vec2(u.x * ca - u.y * sa, u.x * sa + u.y * ca);
    float spikeA = exp(-abs(ur.x) * 34.0) * exp(-abs(ur.y) * 5.2);
    float spikeB = exp(-abs(ur.y) * 34.0) * exp(-abs(ur.x) * 5.2);
    float diffraction = (spikeA + spikeB) * 0.42 * smoothstep(0.52, 0.02, r);

    // Crisp Van Gogh swirling broken impasto brushstroke halo arcs (replaces blurry airbrush!)
    float breathe = 0.92 + 0.08 * sin(uPulseSpeed * uTime * 0.85 + uPhaseOffset);
    float swirlAngle = theta + r * 3.8 - uTime * uPulseSpeed * 0.18 + uPhaseOffset;
    float dabNoise = sNoise(vec2(cos(swirlAngle) * 3.4, sin(swirlAngle) * 3.4) + r * 5.2);
    float arc1 = smoothstep(0.18, 0.88, 0.5 + 0.5 * sin(r * uWaveFreq * 1.15 - uTime * 0.45 + dabNoise * 2.2));
    float arcDabs = smoothstep(0.28, 0.86, sNoise(vec2(swirlAngle * 3.2, r * 9.5 + uPhaseOffset)));
    float haloEnvelope = exp(-(r * r) / (safeHaloSigma * safeHaloSigma * 0.72)) * smoothstep(0.04, 0.24, r);
    float innerWarmGlow = exp(-(r * r) / (safeCoreSigma * safeCoreSigma * 4.2)) * 0.55;
    float haloImpasto = haloEnvelope * mix(0.45, 1.35, arc1 * (0.45 + 0.55 * arcDabs)) * pulseMod * breathe;

    // Outer broken turquoise-cerulean brushstroke corona dabs
    float outerSwirl = smoothstep(0.32, 0.88, sNoise(vec2((theta - r * 2.4) * 4.5 + uPhaseOffset, r * 11.0 - uTime * 0.2)));
    float corona = exp(-r / (safeHaloSigma * 1.15)) * smoothstep(0.18, 0.52, r) * (0.35 + 0.95 * outerSwirl) * trebleMod;

    vec3 color = uCoreColor * (core * 1.55 + diffraction * 0.95 + innerWarmGlow * 0.65) * trebleMod
               + uHaloColor * haloImpasto * 1.05
               + uCoronaColor * corona * 0.52;
    float alpha = clamp((core * 1.35 + innerWarmGlow * 0.55 + diffraction * 0.45 + haloImpasto * 0.82 + corona * 0.36), 0.0, 1.0) * uIntensity;

    float edgeFade = smoothstep(1.0, 0.48, r);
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
