/**
 * Shared GLSL Shader Library for the Ethereal Spiritual Aether Realm:
 * - 3D Simplex Noise for flowing internal Qi energy veins & soft dissolves
 * - Core SpiritEntityMaterial shaders (Fresnel rim + internal Qi flow + tail dissolve)
 * - Sky Ley Line Ribbon shaders (UV-scrolling rivers of spirit energy + pulses)
 * - Volumetric Light Beam shaders (soft Fresnel + vertical height attenuation)
 * - Aurora Silk Ribbon shaders (3D flowing celestial curtains)
 * - Reactive Spirit Bridge shaders (camera-proximity glowing sunken runes)
 *
 * All GLSL chunks are strictly 7-bit ASCII and enforce ascending smoothstep(low, high, x).
 */

export const SIMPLEX_NOISE_3D_GLSL = /* glsl */ `
  vec4 permute4(vec4 x) {
    return mod(((x * 34.0) + 1.0) * x, 289.0);
  }
  vec4 taylorInvSqrt4(vec4 r) {
    return 1.79284291400159 - 0.85373472095314 * r;
  }
  float snoise3(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod(i, 289.0);
    vec4 p = permute4(permute4(permute4(
      i.z + vec4(0.0, i1.z, i2.z, 1.0))
      + i.y + vec4(0.0, i1.y, i2.y, 1.0))
      + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 1.0 / 7.0;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt4(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }
`;

export const LEY_LINE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const LEY_LINE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uEnergy;
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;
  uniform vec3 uGoldColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 1.8);

    // Flowing twin energy streams + traveling golden Qi pulses converging inward
    float streamA = 0.5 + 0.5 * sin(vUv.x * 36.0 - uTime * 3.8 + sin(vUv.y * 12.566) * 1.4);
    float streamB = 0.5 + 0.5 * sin(vUv.x * 18.0 - uTime * 2.1 - vUv.y * 6.283);
    float pulseWave = exp(-pow(fract(vUv.x * 2.5 - uTime * 0.42) - 0.5, 2.0) * 44.0);
    float fineSpark = pow(streamA * streamB, 3.0);

    float endFade = smoothstep(0.0, 0.06, vUv.x) * (1.0 - smoothstep(0.94, 1.0, vUv.x));
    vec3 baseCol = mix(uPrimaryColor, uSecondaryColor, 0.5 + 0.5 * sin(vUv.x * 6.283 - uTime * 0.5));
    vec3 col = baseCol * (0.45 + fresnel * 0.95 + fineSpark * 0.9);
    col += uGoldColor * pulseWave * (1.35 + uEnergy * 0.85);

    float dist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-pow(dist * uFogDensity * 0.62, 2.0));
    col = mix(col, uFogColor, clamp(fogF, 0.0, 0.85));

    float alpha = (0.16 + fresnel * 0.34 + pulseWave * 0.45 + fineSpark * 0.25) * endFade;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
  }
`;

export const VOLUMETRIC_BEAM_VERTEX_SHADER = /* glsl */ `
  attribute vec4 aBeamPose;
  attribute vec3 aBeamColor;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;
  varying vec3 vColor;
  varying float vPhase;

  void main() {
    vUv = uv;
    vColor = aBeamColor;
    vPhase = aBeamPose.w;

    vec3 worldPos = position + vec3(aBeamPose.x, aBeamPose.y, aBeamPose.z);
    vWorldPos = worldPos;
    vNormalWorld = normalize(normal);
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
  }
`;

export const VOLUMETRIC_BEAM_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uEnergy;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;
  varying vec3 vColor;
  varying float vPhase;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    // Soft center-weighted volumetric falloff so cone edges never look hard
    float edgeSoft = pow(clamp(abs(dot(N, V)), 0.0, 1.0), 1.65);

    float bottomFade = smoothstep(0.0, 0.14, vUv.y);
    float topFade = 1.0 - smoothstep(0.35, 1.0, vUv.y);
    float verticalRibbons = 0.72 + 0.28 * sin(vUv.x * 18.849 + uTime * 0.7 + vPhase);
    float risingQi = 0.75 + 0.25 * sin(vUv.y * 14.0 - uTime * 2.4 + vPhase);

    vec3 col = mix(vColor, vec3(0.95, 0.98, 1.0), 0.24) * (0.9 + uEnergy * 0.55) * risingQi;
    float alpha = edgeSoft * bottomFade * topFade * verticalRibbons * (0.14 + uEnergy * 0.10);

    float dist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-pow(dist * uFogDensity * 0.45, 2.0));
    col = mix(col, uFogColor, clamp(fogF, 0.0, 0.78));

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.42));
  }
`;

export const AURORA_RIBBON_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uClimax;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec3 p = position;
    float waveA = sin(uv.x * 12.566 + uTime * 0.34) * 28.0;
    float waveB = cos(uv.x * 21.0 - uTime * 0.22) * 14.0;
    p.y += (waveA + waveB) * (0.4 + uv.y * 0.6);
    p.z += sin(uv.x * 9.0 + uTime * 0.26) * 22.0;

    vec4 worldPos = modelMatrix * vec4(p, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const AURORA_RIBBON_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uClimax;
  uniform vec3 uJadeColor;
  uniform vec3 uCyanColor;
  uniform vec3 uVioletColor;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    float vFade = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
    float hFade = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));

    float fold1 = 0.5 + 0.5 * sin(vUv.x * 38.0 + uTime * 0.55 + sin(vUv.x * 9.0 - uTime * 0.3) * 2.5);
    float fold2 = 0.5 + 0.5 * cos(vUv.x * 62.0 - uTime * 0.42 + vUv.y * 3.2);
    float curtain = pow(fold1, 2.2) * (0.55 + 0.45 * fold2);

    vec3 lowCol = mix(uJadeColor, uCyanColor, 0.5 + 0.5 * sin(vUv.x * 6.283 + uTime * 0.2));
    vec3 col = mix(lowCol, uVioletColor, smoothstep(0.25, 0.85, vUv.y));
    col *= (0.75 + curtain * 0.85 + uClimax * 0.45);

    float alpha = vFade * hFade * (0.06 + curtain * 0.22) * (0.85 + uClimax * 0.35);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.42));
  }
`;

export const REACTIVE_BRIDGE_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const REACTIVE_BRIDGE_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uEnergy;
  uniform vec3 uFocusPos;
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;
  uniform vec3 uGoldColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.5);

    vec3 keyDir = normalize(vec3(0.45, 0.85, 0.35));
    float diff = 0.28 + 0.72 * max(dot(N, keyDir), 0.0);

    // Translucent dark-jade glass deck with sunken sacred runes
    vec3 jadeDeck = vec3(0.024, 0.048, 0.088) * diff + uPrimaryColor * fresnel * 0.32;

    float radial = length(vWorldPos.xz);
    float angle = atan(vWorldPos.z, vWorldPos.x);
    float tileX = fract(radial * 0.085);
    float tileY = fract(angle * 32.0);
    float runeCross = exp(-pow(tileX - 0.5, 2.0) * 60.0) + exp(-pow(tileY - 0.5, 2.0) * 60.0);
    float runeCircle = exp(-pow(length(vec2(tileX, tileY) - 0.5) - 0.28, 2.0) * 140.0);
    float runePattern = clamp(runeCross * 0.45 + runeCircle * 0.9, 0.0, 1.0);

    // Camera/explorer proximity activation (ascending smoothstep inverted)
    float focusDist = length(vWorldPos.xz - uFocusPos.xz);
    float proximity = 1.0 - smoothstep(12.0, 145.0, focusDist);
    float waveRipple = 0.5 + 0.5 * sin(focusDist * 0.16 - uTime * 3.2);

    float flowPulse = 0.5 + 0.5 * sin(radial * 0.045 - uTime * 2.2);
    vec3 idleRuneCol = mix(uPrimaryColor, uSecondaryColor, flowPulse) * runePattern * (0.28 + uEnergy * 0.28);
    vec3 reactiveRuneCol = mix(uGoldColor, uSecondaryColor, 0.35) * (runePattern * 1.4 + waveRipple * 0.42) * proximity * 1.35;

    vec3 col = jadeDeck + idleRuneCol + reactiveRuneCol;
    col = col / (1.0 + col * 0.22);

    float dist = length(cameraPosition - vWorldPos);
    float fogF = 1.0 - exp(-pow(dist * uFogDensity * 0.65, 2.0));
    col = mix(col, uFogColor, clamp(fogF, 0.0, 0.88));

    gl_FragColor = vec4(col, 0.90);
  }
`;
