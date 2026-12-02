import * as THREE from 'three';

export interface CrescentMoonUniforms {
  [key: string]: THREE.IUniform;
  uTime: { value: number };
  uGlowIntensity: { value: number };
  uAureoleSpeed: { value: number };
  uBassEnergy: { value: number };
  uMoonColor: { value: THREE.Color };
  uAureoleColor: { value: THREE.Color };
  uRimColor: { value: THREE.Color };
}

export const crescentMoonVertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const crescentMoonFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uGlowIntensity;
  uniform float uAureoleSpeed;
  uniform float uBassEnergy;
  uniform vec3 uMoonColor;
  uniform vec3 uAureoleColor;
  uniform vec3 uRimColor;

  varying vec2 vUv;

  void main() {
    // Center UV coordinates to [-1.0, 1.0]
    vec2 u = (vUv - 0.5) * 2.0;
    float r = length(u);

    if (r > 1.0) {
      discard;
    }

    // Procedural 2D circle-difference Signed Distance Field (SDF)
    // dist_crescent(u) = max(||u|| - R1, -(||u - delta|| - R2))
    float r1 = 0.48;
    vec2 delta = vec2(0.20, 0.14);
    float r2 = 0.44;

    float d1 = r - r1;
    float d2 = length(u - delta) - r2;
    float distCrescent = max(d1, -d2);

    // Sharp antialiased crescent silhouette
    float crescent = 1.0 - smoothstep(-0.02, 0.02, distCrescent);

    // Subtle painterly impasto surface gradient across the crescent
    float theta = atan(u.y, u.x);
    float crescentStroke = 0.92 + 0.08 * sin(theta * 14.0 + r * 22.0);
    float crescentGradient = clamp((u.x + 0.3) * 1.5, 0.0, 1.0);
    vec3 crescentBody = mix(uRimColor, uMoonColor, crescentGradient) * crescentStroke;

    // Concentric radiating Van Gogh impasto aureole brushwork waves
    // aureole(r, t) = cos^2(k * r - omega * t) * brushDash * exp(-r / sigma)
    float ringIdx = floor(r * 7.0);
    float spinDir = mod(ringIdx, 2.0) < 0.5 ? 1.0 : -1.0;
    float dashPhase = theta * (7.0 + ringIdx * 2.0) + uTime * uAureoleSpeed * 0.22 * spinDir;
    float moonBrushDash = 0.58 + 0.42 * smoothstep(-0.28, 0.78, sin(dashPhase) * 0.72 + cos(dashPhase * 0.5 - r * 10.0) * 0.28);

    float waveArg = 14.5 * r - uTime * uAureoleSpeed;
    float aureoleCos = cos(waveArg);
    float aureoleWave = (aureoleCos * aureoleCos) * moonBrushDash * exp(-r / 0.44);

    // Soft spherical aureole corona + warm saffron outer glow
    float diffuseAureole = exp(-r / 0.36) * 0.78;

    // Edge falloff at quad boundary
    float edgeFade = smoothstep(1.0, 0.70, r);

    // Composite aureole with subtle audio breath
    float audioBreath = 1.0 + clamp(uBassEnergy, 0.0, 1.5) * 0.16;
    float aureoleTotal = (aureoleWave * 0.76 + diffuseAureole) * edgeFade * uGlowIntensity * audioBreath;
    vec3 aureoleTint = mix(uAureoleColor, uMoonColor, exp(-r * 3.8) * 0.42);
    vec3 finalColor = crescentBody * crescent * 1.22 + aureoleTint * aureoleTotal;

    float finalAlpha = clamp(crescent + aureoleTotal * 0.85, 0.0, 1.0);

    if (finalAlpha < 0.005) {
      discard;
    }

    gl_FragColor = vec4(finalColor, finalAlpha);
  }
`;

export function createCrescentMoonMaterial(customUniforms?: Partial<{
  glowIntensity: number;
  aureoleSpeed: number;
  moonColor: string | THREE.Color;
  aureoleColor: string | THREE.Color;
  rimColor: string | THREE.Color;
}>): THREE.ShaderMaterial {
  const uniforms: CrescentMoonUniforms = {
    uTime: { value: 0.0 },
    uGlowIntensity: { value: customUniforms?.glowIntensity ?? 1.1 },
    uAureoleSpeed: { value: customUniforms?.aureoleSpeed ?? 1.2 },
    uBassEnergy: { value: 0.0 },
    uMoonColor: {
      value: customUniforms?.moonColor instanceof THREE.Color
        ? customUniforms.moonColor
        : new THREE.Color(customUniforms?.moonColor ?? '#fff9d2')
    },
    uAureoleColor: {
      value: customUniforms?.aureoleColor instanceof THREE.Color
        ? customUniforms.aureoleColor
        : new THREE.Color(customUniforms?.aureoleColor ?? '#fca311')
    },
    uRimColor: {
      value: customUniforms?.rimColor instanceof THREE.Color
        ? customUniforms.rimColor
        : new THREE.Color(customUniforms?.rimColor ?? '#ffb703')
    }
  };

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: crescentMoonVertexShader,
    fragmentShader: crescentMoonFragmentShader,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}
