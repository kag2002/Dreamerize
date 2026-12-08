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

    // Helical rib phase matching the sculpted 3D flame geometry
    float theta = uv.x * 6.2831853;
    float ribSignal = 0.58 * sin(theta * 5.0 + hRatio * 4.8)
                    + 0.28 * cos(theta * 8.0 - hRatio * 7.0)
                    + 0.14 * sin(theta * 11.0 + hRatio * 10.0);
    vLobeCrest = clamp(ribSignal * 0.5 + 0.5, 0.0, 1.0);

    mat4 fullModel = modelMatrix;
    #ifdef USE_INSTANCING
      fullModel = modelMatrix * instanceMatrix;
    #endif

    vec3 worldBase = (fullModel * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vec4 worldPos = fullModel * vec4(position, 1.0);
    vec3 worldNormal = normalize(mat3(fullModel) * normal);

    // Subtle living-flame breathing along worldNormal
    float flameMask = sin(hRatio * 3.14159265);
    float breathe = sin(uTime * 1.45 + hRatio * 8.5 + theta * 3.0 + worldBase.x * 0.22) * 0.036 * flameMask * uWindStrength;
    worldPos.xyz += worldNormal * breathe;

    // Coherent world-space wind sway (anchored at hRatio = 0, scaled in true meters)
    float heightMeters = max(0.0, worldPos.y - worldBase.y);
    float flex = pow(hRatio, 1.55) * clamp(heightMeters / 22.0, 0.28, 1.35);

    vec2 windDir = normalize(uWindDirection);
    float phase = worldBase.x * 0.11 + worldBase.z * 0.09;
    float t = uTime * 1.85 + phase;

    float swayPrimary = sin(t + hRatio * 4.2);
    float flutter1 = sin(t * 1.7 + hRatio * 9.5) * 0.34;
    float flutter2 = cos(t * 2.5 + hRatio * 15.0) * 0.16;

    float totalSway = (swayPrimary + flutter1 + flutter2) * flex * uWindStrength * 0.72;
    worldPos.x += windDir.x * totalSway;
    worldPos.z += windDir.y * totalSway * 0.85;

    vNormal = worldNormal;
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

  // Directional staggered vertical oil-impasto brushstroke cell (seamless in U)
  vec3 impastoDash(vec2 uv, float cols, float rows) {
    float xScaled = uv.x * cols;
    float col = floor(xScaled);
    float colWrap = mod(col, cols);
    float yStagger = uv.y * rows + hash(vec2(colWrap, 1.3)) * 1.7;
    float row = floor(yStagger);
    vec2 cell = vec2(colWrap, row);
    vec2 f = vec2(fract(xScaled), fract(yStagger));
    float cellId = hash(cell);

    float dx = abs(f.x - 0.5) * 2.0;
    float dy = abs(f.y - 0.5) * 2.0;
    float d = length(vec2(dx * 1.15, dy * 0.92));
    float strokeMask = 1.0 - smoothstep(0.42, 0.95, d);
    float bristle = 0.5 + 0.5 * sin(uv.x * cols * 9.5 + cellId * 6.2831853 + uv.y * 6.0);
    return vec3(strokeMask, bristle, cellId);
  }

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPosition);
    vec3 moonDir = normalize(vec3(115.0, 125.0, -165.0));

    // Domain-warp UV into flowing, upward-sweeping Van Gogh flame-contour brushwork
    float swirlWarp = sin(vUv.y * 13.0 + vUv.x * 6.2831853 * 3.0) * 0.042
                    + cos(vUv.y * 24.0 - vUv.x * 6.2831853 * 5.0) * 0.018;
    vec2 flowUv = vec2(vUv.x + swirlWarp + vUv.y * 0.24, vUv.y);

    // 3 layered scales of warped flame-flowing oil impasto brushstrokes
    vec3 sCoarse = impastoDash(flowUv, 18.0, 4.5);
    vec3 sMed = impastoDash(flowUv + vec2(0.017, 0.031), 42.0, 14.0);
    vec3 sFine = impastoDash(flowUv - vec2(0.011, 0.023), 86.0, 26.0);

    float brushField = sCoarse.x * (0.45 + 0.55 * sCoarse.z) * 0.42
                     + sMed.x * (0.40 + 0.60 * sMed.z) * 0.38
                     + sFine.x * (0.35 + 0.65 * sFine.y) * 0.20;
    float strokeRidge = smoothstep(0.24, 0.72, brushField);
    float strokeGap = 1.0 - smoothstep(0.18, 0.56, max(sMed.x * 0.75, sFine.x * 0.55));
    float grooveOutline = max(1.0 - smoothstep(0.14, 0.46, vLobeCrest), strokeGap * 0.85);

    // Deep velvety Van Gogh nocturnal cypress palette (linear RGB)
    vec3 inkCrevice = vec3(0.0012, 0.0028, 0.0045);
    vec3 deepCypress = mix(uBaseColor * 0.45, vec3(0.0045, 0.0135, 0.0070), 0.70);
    vec3 oliveImpasto = mix(
      vec3(0.014, 0.036, 0.012),
      clamp(uMidColor * 0.85, vec3(0.006, 0.018, 0.009), vec3(0.026, 0.052, 0.020)),
      0.40
    );
    vec3 burntUmber = vec3(0.034, 0.017, 0.006);
    vec3 rawSienna = vec3(0.052, 0.029, 0.009);

    float bristleRelief = mix(0.82, 1.24, sFine.y);
    vec3 col = mix(deepCypress, oliveImpasto * bristleRelief, strokeRidge * (0.50 + 0.50 * vLobeCrest));

    // Warm burnt-umber & raw-sienna streaks woven along discrete impasto strokes in lower/mid flames
    float umberCell = smoothstep(0.54, 0.86, sCoarse.z) * sMed.x;
    float umberStroke = umberCell * (1.0 - smoothstep(0.32, 0.84, vHeightRatio));
    vec3 warmUmberMix = mix(burntUmber, rawSienna, sFine.z * 0.65 + sFine.y * 0.35);
    col = mix(col, warmUmberMix, clamp(umberStroke * 0.88, 0.0, 0.92));

    // Bold dark charcoal-indigo Van Gogh stroke outlines & deep rib grooves
    float lobeAO = mix(0.42, 1.18, vLobeCrest);
    col = mix(col, inkCrevice, clamp(grooveOutline * 0.84, 0.0, 0.92));
    col *= lobeAO;

    // Subtle nocturnal hemisphere fill + directional moonlight catchlights on impasto crests
    float hemiMix = N.y * 0.5 + 0.5;
    vec3 hemiLight = mix(vec3(0.003, 0.005, 0.012), vec3(0.009, 0.022, 0.052), hemiMix);
    float moonFace = clamp(dot(N, moonDir) * 0.6 + 0.4, 0.0, 1.0);
    col += hemiLight * (0.10 + 0.18 * strokeRidge) * lobeAO;
    col = mix(col, vec3(0.016, 0.044, 0.062), moonFace * strokeRidge * sFine.y * (0.14 + 0.20 * vHeightRatio) * vLobeCrest);

    // Crisp luminous cobalt-teal Fresnel rim hugging outer flame contour
    float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 3.0);
    float rimAccent = smoothstep(0.24, 0.90, fresnel) * (0.28 + 0.72 * vHeightRatio) * (0.42 + 0.58 * moonFace);
    vec3 moonRimCol = mix(uRimColor * 0.50, vec3(0.042, 0.105, 0.245), 0.55);
    col += moonRimCol * rimAccent * (0.30 + 0.42 * strokeRidge);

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
        : new THREE.Color(customUniforms?.baseColor ?? '#060d0a')
    },
    uMidColor: {
      value: customUniforms?.midColor instanceof THREE.Color
        ? customUniforms.midColor
        : new THREE.Color(customUniforms?.midColor ?? '#152f1b')
    },
    uRimColor: {
      value: customUniforms?.rimColor instanceof THREE.Color
        ? customUniforms.rimColor
        : new THREE.Color(customUniforms?.rimColor ?? '#386aa8')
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
