import * as THREE from 'three';

export interface CypressUniforms {
  [key: string]: THREE.IUniform;
  uTime: { value: number };
  uWindStrength: { value: number };
  uWindDirection: { value: THREE.Vector2 };
  uTreeHeight: { value: number };
  uBaseColor: { value: THREE.Color };
  uMidColor: { value: THREE.Color };
  uRimColor: { value: THREE.Color };
}

export const cypressVertexShader = /* glsl */ `
  #include <fog_pars_vertex>

  uniform float uTime;
  uniform float uWindStrength;
  uniform vec2 uWindDirection;
  uniform float uTreeHeight;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPosition;
  varying float vHeightRatio;
  varying float vLobeCrest;

  void main() {
    vUv = uv;

    // Height ratio from trunk base (0.0) to flame crown (1.0), normalized cleanly in local space
    float hRatio = clamp(uv.y, 0.0, 1.0);
    vHeightRatio = hRatio;

    // Sculpt sinuous Van Gogh flame-like twisting cypress lobes in local tree space
    float angle = atan(position.z, position.x);
    float flamePinch = sin(hRatio * 3.14159);
    // Taper smoothly above mid-height to a lush flame-shaped crown tip (avoid needle-thin flat strip look)
    float tipTaper = mix(1.0, 0.14, pow(smoothstep(0.42, 1.0, hRatio), 0.95));
    float lobe = max(0.12,
      (1.0 + 0.28 * sin(angle * 5.0 + hRatio * 9.5) * flamePinch
           + 0.16 * cos(angle * 7.0 - hRatio * 12.5) * flamePinch
           + 0.09 * sin(angle * 11.0 + hRatio * 17.0) * flamePinch) * tipTaper
    );
    vLobeCrest = clamp((lobe / max(tipTaper, 0.15) - 0.62) / 0.72, 0.0, 1.0);

    // Perturb cylinder normal analytically by the flame lobe slope for crisp 3D moonlit relief
    float dLobeDA = (
      1.70 * cos(angle * 5.0 + hRatio * 9.5)
      - 1.33 * sin(angle * 7.0 - hRatio * 12.5)
      + 1.10 * cos(angle * 11.0 + hRatio * 17.0)
    ) * flamePinch * tipTaper;
    vec3 tangA = vec3(-sin(angle), 0.0, cos(angle));
    vec3 sculptedNormal = normalize(normal - tangA * (dLobeDA / max(lobe, 0.18)) * 0.36);

    vec3 sculpted = position;
    sculpted.xz *= lobe;
    // Sinuous candle-flame double-S curve bending gracefully toward the tip (scale-safe for instanced & hero trees)
    float localCurveScale = clamp(length(position.xz) * 0.6 + 0.55, 0.45, 1.35);
    sculpted.x += pow(hRatio, 1.38) * 0.95 * localCurveScale * sin(hRatio * 5.1);
    sculpted.z += pow(hRatio, 1.55) * 0.42 * localCurveScale * cos(hRatio * 4.8);

    // Organic flame-shaped displacement undulating with (y / H)^1.5 (uses hRatio so instanced unit-height trees sway identically)
    float flex = pow(hRatio, 1.5);

    vec2 windDir = normalize(uWindDirection);
    float t = uTime * 2.2;

    float swayPrimary = sin(t + hRatio * 8.5);
    float flutter1 = sin(t * 1.8 + hRatio * 16.0 + position.x * 1.2) * 0.45;
    float flutter2 = cos(t * 2.6 + hRatio * 24.0 + position.z * 1.5) * 0.25;

    float totalSway = (swayPrimary + flutter1 + flutter2) * flex * uWindStrength * 0.85;

    vec3 displacedPosition = sculpted;
    displacedPosition.x += windDir.x * totalSway;
    displacedPosition.z += windDir.y * totalSway * 0.8;

    float xzLen = length(position.xz);
    vec2 radialDir = xzLen > 0.001 ? position.xz / xzLen : vec2(0.0);
    float flamePuff = sin(t * 1.5 + position.y * 0.6) * flex * 0.10 * uWindStrength;
    displacedPosition.xz += radialDir * flamePuff;

    mat4 fullModel = modelMatrix;
    #ifdef USE_INSTANCING
      fullModel = modelMatrix * instanceMatrix;
    #endif

    vNormal = normalize((fullModel * vec4(sculptedNormal, 0.0)).xyz);
    vec4 worldPos = fullModel * vec4(displacedPosition, 1.0);
    vWorldPosition = worldPos.xyz;

    vec4 mvPosition = viewMatrix * worldPos;
    gl_Position = projectionMatrix * mvPosition;

    #include <fog_vertex>
  }
`;

export const cypressFragmentShader = /* glsl */ `
  #include <fog_pars_fragment>

  uniform float uTime;
  uniform vec3 uBaseColor;
  uniform vec3 uMidColor;
  uniform vec3 uRimColor;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPosition;
  varying float vHeightRatio;
  varying float vLobeCrest;

  float hash(vec2 p) {
    p = fract(p * vec2(234.34, 435.34));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float strokeNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPosition);
    vec3 moonDir = normalize(vec3(115.0, 125.0, -165.0));

    // High-frequency evergreen conifer needle & bark cluster texture
    vec2 uvFine = vec2(vUv.x * 28.0, vUv.y * 46.0);
    float n1 = strokeNoise(uvFine);
    float n2 = strokeNoise(uvFine * 2.4 + vec2(4.1, 8.7));
    float n3 = strokeNoise(uvFine * 5.2 - vec2(2.3, 6.1));
    float needleTuft = n1 * 0.45 + n2 * 0.35 + n3 * 0.20;
    float deepCrevice = smoothstep(0.54, 0.18, needleTuft);
    float boughHighlight = smoothstep(0.48, 0.86, needleTuft);

    // Rich dark Mediterranean cypress palette in linear RGB
    vec3 indigoCrevice = vec3(0.002, 0.006, 0.016);
    vec3 darkPineCore = vec3(0.005, 0.022, 0.016);
    vec3 evergreenMid = mix(vec3(0.009, 0.036, 0.024), clamp(uMidColor, vec3(0.006, 0.022, 0.015), vec3(0.024, 0.072, 0.048)), 0.50);
    vec3 cobaltMoonTip = vec3(0.016, 0.046, 0.115);

    vec3 col = mix(uBaseColor * 0.75 + darkPineCore * 0.55, evergreenMid, smoothstep(0.05, 0.90, vHeightRatio));
    col = mix(col, indigoCrevice, deepCrevice * 0.78);
    col = mix(col, evergreenMid * 1.30, boughHighlight * 0.58);

    // Subtle dark bark fissure texture near lower trunk
    float barkStreak = smoothstep(0.64, 0.92, strokeNoise(vec2(vUv.x * 40.0, vUv.y * 12.0)));
    col = mix(col, vec3(0.022, 0.014, 0.009), barkStreak * (0.45 - 0.32 * vHeightRatio));

    // Lobe crevice AO + directional moonlight + subtle rim
    float lobeAO = mix(0.52, 1.16, vLobeCrest);
    col *= lobeAO;
    float hemiMix = N.y * 0.5 + 0.5;
    vec3 hemiLight = mix(vec3(0.004, 0.008, 0.022), vec3(0.012, 0.032, 0.086), hemiMix);
    float moonFace = clamp(dot(N, moonDir) * 0.6 + 0.4, 0.0, 1.0);
    col += hemiLight * (0.14 + 0.24 * boughHighlight) * lobeAO;
    col = mix(col, cobaltMoonTip, moonFace * boughHighlight * (0.16 + 0.22 * vHeightRatio) * (0.6 + 0.4 * vLobeCrest));

    float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.0);
    float rimAccent = smoothstep(0.26, 0.92, fresnel) * (0.25 + 0.75 * vHeightRatio) * (0.4 + 0.6 * moonFace);
    vec3 moonRimCol = mix(uRimColor * 0.48, vec3(0.052, 0.118, 0.295), 0.55);
    col += moonRimCol * rimAccent * (0.30 + 0.38 * boughHighlight);

    gl_FragColor = vec4(col, 1.0);

    #include <fog_fragment>
  }
`;

export function createCypressMaterial(customUniforms?: Partial<{
  windStrength: number;
  windDirection: [number, number] | THREE.Vector2;
  treeHeight: number;
  baseColor: string | THREE.Color;
  midColor: string | THREE.Color;
  rimColor: string | THREE.Color;
}>): THREE.ShaderMaterial {
  let windDir: THREE.Vector2;
  if (customUniforms?.windDirection instanceof THREE.Vector2) {
    windDir = customUniforms.windDirection;
  } else if (Array.isArray(customUniforms?.windDirection)) {
    windDir = new THREE.Vector2(customUniforms.windDirection[0], customUniforms.windDirection[1]);
  } else {
    windDir = new THREE.Vector2(0.8, 0.4);
  }

  const custom: CypressUniforms = {
    uTime: { value: 0.0 },
    uWindStrength: { value: customUniforms?.windStrength ?? 0.45 },
    uWindDirection: { value: windDir },
    uTreeHeight: { value: customUniforms?.treeHeight ?? 22.0 },
    uBaseColor: {
      value: customUniforms?.baseColor instanceof THREE.Color
        ? customUniforms.baseColor
        : new THREE.Color(customUniforms?.baseColor ?? '#061214')
    },
    uMidColor: {
      value: customUniforms?.midColor instanceof THREE.Color
        ? customUniforms.midColor
        : new THREE.Color(customUniforms?.midColor ?? '#0f3328')
    },
    uRimColor: {
      value: customUniforms?.rimColor instanceof THREE.Color
        ? customUniforms.rimColor
        : new THREE.Color(customUniforms?.rimColor ?? '#365da8')
    }
  };

  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: cypressVertexShader,
    fragmentShader: cypressFragmentShader,
    side: THREE.DoubleSide,
    fog: true
  });
}
