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

  float mHash(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 37.91);
    return fract(p.x * p.y);
  }

  float mNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mHash(i), mHash(i + vec2(1.0, 0.0)), u.x),
      mix(mHash(i + vec2(0.0, 1.0)), mHash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec2 u = (vUv - 0.5) * 2.0;
    float r = length(u);

    if (r > 1.0) {
      discard;
    }

    // Procedural 2D circle-difference Signed Distance Field (SDF)
    float r1 = 0.46;
    vec2 delta = vec2(0.19, 0.13);
    float r2 = 0.42;

    float d1 = r - r1;
    float d2 = length(u - delta) - r2;
    float distCrescent = max(d1, -d2);

    // Crisp antialiased crescent silhouette
    float crescent = 1.0 - smoothstep(-0.015, 0.015, distCrescent);

    // Swirling painterly Van Gogh lunar aureole centered on the illuminated crescent limb (no dark-notch pinwheel!)
    vec2 litCenter = vec2(-0.16, -0.09);
    float rLit = length(u - litCenter);
    float theta = atan(u.y - litCenter.y, u.x - litCenter.x);
    float surfaceNoise = mNoise(u * 12.0 + vec2(3.1, 7.4));
    float crescentStroke = 0.90 + 0.10 * sin(theta * 12.0 + rLit * 18.0 + surfaceNoise * 2.0);
    float crescentGradient = clamp((u.x + 0.32) * 1.45, 0.0, 1.0);
    vec3 crescentBody = mix(uRimColor, uMoonColor, crescentGradient) * crescentStroke;

    // Broken golden impasto brushstroke dabs radiating outside the crescent silhouette
    float outDist = max(distCrescent, 0.0);
    float shadowCut = smoothstep(-0.04, 0.12, d2);
    float swirlAngle = theta + rLit * 2.2 - uTime * uAureoleSpeed * 0.12;
    float brushDab = smoothstep(0.28, 0.84, mNoise(vec2(cos(swirlAngle) * 3.8, sin(swirlAngle) * 3.8) + outDist * 8.5));
    float ringWave = 0.55 + 0.45 * sin(outDist * 22.0 - uTime * uAureoleSpeed * 0.32 + brushDab * 1.8);
    float innerCorona = exp(-(outDist * outDist) / 0.045) * 0.72 * mix(0.75, 1.20, brushDab) * shadowCut;
    float diffuseAureole = exp(-outDist / 0.24) * 0.52 * mix(0.50, 1.22, ringWave * brushDab) * shadowCut;

    float edgeFade = 1.0 - smoothstep(0.44, 1.0, r);

    float audioBreath = 1.0 + clamp(uBassEnergy, 0.0, 1.5) * 0.16;
    float aureoleTotal = (innerCorona + diffuseAureole) * edgeFade * uGlowIntensity * audioBreath;
    vec3 aureoleTint = mix(uAureoleColor, uMoonColor, exp(-outDist * 5.2) * 0.55);
    vec3 finalColor = crescentBody * crescent * 1.28 + aureoleTint * aureoleTotal;

    float finalAlpha = clamp(crescent + aureoleTotal * 0.82, 0.0, 1.0);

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
