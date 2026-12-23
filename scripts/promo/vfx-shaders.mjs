// WebGL2 GLSL Cinema VFX Shader Library V2 for Dreamerize Flagship Product Commercial
// Supports:
// - 6 custom procedural VFX transitions (portal-iris, ink-wash, ember-sweep, prism-flash,
//   seamless 11-tap continuous-strip anamorphic-whip, luminous-dissolve)
// - 4 Motion-Design Display Layouts:
//     0 = Full-Frame Cinema (with transitions)
//     1 = 3-World Animated Triptych (uTexA, uTexB, uTexC simultaneously in staggered panels)
//     2 = Asymmetric Split-Screen (live 3D viewport + blurred ambient backdrop for frosted-glass panel)
//     3 = Mascot Spotlight (live 3D footage with subtle depth-gradient side rail for floating UI cards)
// - ACES filmic grading, horizontal anamorphic streak flare, warm halation, 35mm grain,
//   vignette, audio-synced impact pulses, 2.39:1 scope matte, and crisp 2D overlay blending.

export const TRANSITION_TYPES = {
  cut: 0,
  'portal-iris': 1,
  'ink-wash': 2,
  'ember-sweep': 3,
  'prism-flash': 4,
  'anamorphic-whip': 5,
  'luminous-dissolve': 6,
};

export const LAYOUT_MODES = {
  full: 0,
  triptych: 1,
  split: 2,
  spotlight: 3,
};

export function resolveTransitionId(name) {
  if (!name) return TRANSITION_TYPES['luminous-dissolve'];
  const key = String(name).trim().toLowerCase();
  if (key in TRANSITION_TYPES) return TRANSITION_TYPES[key];
  if (key.includes('portal') || key.includes('iris') || key.includes('gate')) return TRANSITION_TYPES['portal-iris'];
  if (key.includes('ink') || key.includes('brush') || key.includes('wash')) return TRANSITION_TYPES['ink-wash'];
  if (key.includes('ember') || key.includes('lantern') || key.includes('gold') || key.includes('spark')) return TRANSITION_TYPES['ember-sweep'];
  if (key.includes('prism') || key.includes('kaleido') || key.includes('flash') || key.includes('chroma')) return TRANSITION_TYPES['prism-flash'];
  if (key.includes('whip') || key.includes('streak') || key.includes('anamorph') || key.includes('whoosh')) return TRANSITION_TYPES['anamorphic-whip'];
  if (key.includes('cut') || key.includes('hard')) return TRANSITION_TYPES.cut;
  return TRANSITION_TYPES['luminous-dissolve'];
}

export function resolveLayoutMode(name) {
  if (!name) return LAYOUT_MODES.full;
  const key = String(name).trim().toLowerCase();
  if (key in LAYOUT_MODES) return LAYOUT_MODES[key];
  if (key.includes('trip') || key.includes('panel') || key.includes('grid')) return LAYOUT_MODES.triptych;
  if (key.includes('split') || key.includes('card') || key.includes('feature')) return LAYOUT_MODES.split;
  if (key.includes('spot') || key.includes('mascot') || key.includes('callout') || key.includes('hud')) return LAYOUT_MODES.spotlight;
  return LAYOUT_MODES.full;
}

export const VERTEX_SHADER_SRC = `#version 300 es
precision highp float;
uniform float uFlipY;
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  float u = p.x * 0.5 + 0.5;
  float v = p.y * 0.5 + 0.5;
  vUv = vec2(u, uFlipY > 0.5 ? (1.0 - v) : v);
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

export const FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTexA;
uniform sampler2D uTexB;
uniform sampler2D uTexC;
uniform sampler2D uOverlay;

uniform vec2 uResolution;
uniform vec2 uTexASize;
uniform vec2 uTexBSize;
uniform vec2 uTexCSize;
uniform float uTime;
uniform float uFrameIndex;

// Shot framing transform: xy = pan offset, z = zoom scale
uniform vec3 uTransformA;
uniform vec3 uTransformB;
uniform vec3 uTransformC;

// Transition controls
uniform int uTransitionType;
uniform float uProgress;      // 0 = pure A, 1 = pure B
uniform float uHasB;          // 0 or 1
uniform float uHasC;          // 0 or 1

// V2 Motion-Design Display Layout controls
uniform int uLayoutMode;      // 0 = full, 1 = triptych, 2 = split, 3 = spotlight
uniform float uLayoutProgress;// 0..1 entrance/settle progress inside layout beat
uniform float uLayoutSide;    // 0 = footage left/top, 1 = footage right/bottom

// Filmic look & dynamic audio-synced impact controls
uniform float uExposure;
uniform float uContrast;
uniform float uSaturation;
uniform float uWarmth;
uniform float uFlareStrength;
uniform float uHalation;
uniform float uGrainAmount;
uniform float uVignette;
uniform float uChromaAb;
uniform float uImpact;
uniform float uFadeBlack;
uniform float uLetterbox;
uniform float uLetterboxOpen;

// ---------- Noise & Math Helpers ----------
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot * p * 2.03 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

float easeOutCubic(float t) {
  float u = 1.0 - clamp(t, 0.0, 1.0);
  return 1.0 - u * u * u;
}

// Aspect-preserving cover UV with micro Ken-Burns zoom & pan
vec2 coverUvInRect(vec2 localUv, vec2 srcSize, vec2 rectSize, vec3 xform) {
  float srcAspect = max(srcSize.x, 1.0) / max(srcSize.y, 1.0);
  float dstAspect = max(rectSize.x, 1.0) / max(rectSize.y, 1.0);
  vec2 scale = vec2(1.0);
  if (srcAspect > dstAspect) {
    scale.x = dstAspect / srcAspect;
  } else {
    scale.y = srcAspect / dstAspect;
  }
  vec2 centered = (localUv - 0.5) * scale;
  float zoom = max(xform.z, 0.5);
  centered = centered / zoom + xform.xy;
  vec2 outUv = centered + 0.5;
  return clamp(vec2(outUv.x, 1.0 - outUv.y), vec2(0.001), vec2(0.999));
}

vec3 sampleA(vec2 uv) {
  return texture(uTexA, coverUvInRect(uv, uTexASize, uResolution, uTransformA)).rgb;
}

vec3 sampleB(vec2 uv) {
  return texture(uTexB, coverUvInRect(uv, uTexBSize, uResolution, uTransformB)).rgb;
}

vec3 sampleC(vec2 uv) {
  return texture(uTexC, coverUvInRect(uv, uTexCSize, uResolution, uTransformC)).rgb;
}

// Soft blurred atmospheric sample of uTexA for ambient split-screen panel backdrop
vec3 sampleBlurredA(vec2 uv) {
  vec3 acc = vec3(0.0);
  float rad = 0.018;
  for (int ix = -2; ix <= 2; ix++) {
    for (int iy = -2; iy <= 2; iy++) {
      vec2 off = vec2(float(ix), float(iy)) * rad;
      acc += sampleA(clamp(uv + off, 0.01, 0.99));
    }
  }
  return acc / 25.0;
}

// Smooth ACES Filmic Tone Curve
vec3 acesFilmicSoft(vec3 x) {
  vec3 lin = pow(max(x, vec3(0.0)), vec3(2.2));
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  vec3 mapped = clamp((lin * (a * lin + b)) / (lin * (c * lin + d) + e), 0.0, 1.0);
  vec3 srgbMapped = pow(mapped, vec3(1.0 / 2.2));
  return mix(x, srgbMapped * 1.08, 0.42);
}

// ---------- V2 Motion-Design Multi-Panel Layouts ----------

// Layout 1: 3-World Animated Triptych
vec3 renderTriptychLayout(vec2 uv) {
  bool isVertical = uResolution.y > uResolution.x;
  float p = clamp(uLayoutProgress, 0.0, 1.0);

  if (!isVertical) {
    // 16:9: 3 subtly angled editorial cinema columns inside the 2.39:1 active scope
    float skew = (uv.y - 0.5) * 0.055;
    float sx = uv.x + skew;
    float gap = 0.0055;
    float b1 = 0.3333;
    float b2 = 0.6667;

    // Staggered vertical slide-in per panel during opening 0.65s
    float e0 = easeOutCubic(clamp(p * 3.8, 0.0, 1.0));
    float e1 = easeOutCubic(clamp((p - 0.06) * 3.8, 0.0, 1.0));
    float e2 = easeOutCubic(clamp((p - 0.12) * 3.8, 0.0, 1.0));

    vec2 panelSize = vec2(uResolution.x * 0.3333, uResolution.y * 0.744);
    vec3 col = vec3(0.012, 0.018, 0.035);

    if (sx < b1 - gap * 0.5) {
      // Normalize over the full skewed domain [-0.032..b1] so left-edge skew never clamps/streaks Panel 1!
      float p1x = clamp((sx + 0.032) / (b1 + 0.032), 0.0, 1.0);
      vec2 pUv = vec2(p1x, clamp((uv.y - 0.128) / 0.744 + (1.0 - e0) * 0.18, 0.0, 1.0));
      col = texture(uTexA, coverUvInRect(pUv, uTexASize, panelSize, uTransformA)).rgb;
      col *= (0.78 + 0.22 * e0);
      // Subtle edge shading inside panel
      float pv = 1.0 - pow(abs(pUv.x - 0.5) * 2.0, 3.0) * 0.18;
      col *= pv;
    } else if (sx > b1 + gap * 0.5 && sx < b2 - gap * 0.5) {
      vec2 pUv = vec2(clamp((sx - b1) / (b2 - b1), 0.0, 1.0), clamp((uv.y - 0.128) / 0.744 - (1.0 - e1) * 0.18, 0.0, 1.0));
      col = texture(uTexB, coverUvInRect(pUv, uTexBSize, panelSize, uTransformB)).rgb;
      col *= (0.78 + 0.22 * e1);
      float pv = 1.0 - pow(abs(pUv.x - 0.5) * 2.0, 3.0) * 0.18;
      col *= pv;
    } else if (sx > b2 + gap * 0.5) {
      // Normalize over the full skewed domain [b2..1.03] so right-edge skew never clamps/streaks Panel 3!
      float p3x = clamp((sx - b2) / (1.032 - b2), 0.0, 1.0);
      vec2 pUv = vec2(p3x, clamp((uv.y - 0.128) / 0.744 + (1.0 - e2) * 0.18, 0.0, 1.0));
      col = texture(uTexC, coverUvInRect(pUv, uTexCSize, panelSize, uTransformC)).rgb;
      col *= (0.78 + 0.22 * e2);
      float pv = 1.0 - pow(abs(pUv.x - 0.5) * 2.0, 3.0) * 0.18;
      col *= pv;
    } else {
      // Glowing champagne-gold divider seam between worlds
      float d1 = abs(sx - b1);
      float d2 = abs(sx - b2);
      float d = min(d1, d2);
      float core = exp(-d * 950.0);
      col = mix(vec3(0.015, 0.022, 0.042), vec3(0.95, 0.78, 0.42), core * 0.85);
    }
    return col;
  } else {
    // 9:16 Vertical: 3 sleek horizontal stacked bands inside center showcase zone (0.14 .. 0.86)
    float yMin = 0.13;
    float yMax = 0.87;
    float bandH = (yMax - yMin) / 3.0;
    float gap = 0.0045;
    float e0 = easeOutCubic(clamp(p * 3.8, 0.0, 1.0));
    float e1 = easeOutCubic(clamp((p - 0.06) * 3.8, 0.0, 1.0));
    float e2 = easeOutCubic(clamp((p - 0.12) * 3.8, 0.0, 1.0));

    vec2 bandSize = vec2(uResolution.x, uResolution.y * bandH);
    vec3 bg = vec3(0.016, 0.024, 0.052);
    if (uv.y < yMin || uv.y > yMax) return bg;

    float ny = (uv.y - yMin) / (yMax - yMin); // 0 bottom .. 1 top
    if (ny > 0.6667 + gap) {
      vec2 pUv = vec2(clamp(uv.x + (1.0 - e0) * 0.22, 0.0, 1.0), clamp((ny - 0.6667) / 0.3333, 0.0, 1.0));
      return texture(uTexA, coverUvInRect(pUv, uTexASize, bandSize, uTransformA)).rgb * (0.75 + 0.25 * e0);
    } else if (ny > 0.3333 + gap && ny < 0.6667 - gap) {
      vec2 pUv = vec2(clamp(uv.x - (1.0 - e1) * 0.22, 0.0, 1.0), clamp((ny - 0.3333) / 0.3333, 0.0, 1.0));
      return texture(uTexB, coverUvInRect(pUv, uTexBSize, bandSize, uTransformB)).rgb * (0.75 + 0.25 * e1);
    } else if (ny < 0.3333 - gap) {
      vec2 pUv = vec2(clamp(uv.x + (1.0 - e2) * 0.22, 0.0, 1.0), clamp(ny / 0.3333, 0.0, 1.0));
      return texture(uTexC, coverUvInRect(pUv, uTexCSize, bandSize, uTransformC)).rgb * (0.75 + 0.25 * e2);
    } else {
      return vec3(0.88, 0.72, 0.38) * 0.65;
    }
  }
}

// Layout 2: Asymmetric Split-Screen (Live 3D Viewport + Ambient Blurred Backdrop for Frosted Glass Card)
vec3 renderSplitLayout(vec2 uv) {
  bool isVertical = uResolution.y > uResolution.x;
  float settle = easeOutCubic(clamp(uLayoutProgress * 3.2, 0.0, 1.0));

  if (!isVertical) {
    // 16:9: Left 61% live framed 3D cinema viewport (or Right 61% if uLayoutSide > 0.5)
    // Opposite 39% shows deeply darkened blurred echo of live scene so frosted glass feels truly atmospheric
    float splitX = (uLayoutSide > 0.5) ? mix(0.0, 0.39, settle) : mix(1.0, 0.61, settle);
    bool inMedia = (uLayoutSide > 0.5) ? (uv.x >= splitX) : (uv.x <= splitX);

    if (inMedia) {
      float localX = (uLayoutSide > 0.5)
        ? (uv.x - splitX) / max(0.001, 1.0 - splitX)
        : uv.x / max(0.001, splitX);
      vec2 rectSize = vec2(uResolution.x * 0.61, uResolution.y);
      vec3 col = texture(uTexA, coverUvInRect(vec2(localX, uv.y), uTexASize, rectSize, uTransformA)).rgb;
      // Subtle golden rim along split boundary
      float edgeDist = abs(uv.x - splitX);
      col += vec3(0.95, 0.78, 0.42) * exp(-edgeDist * 450.0) * 0.45 * settle;
      return col;
    } else {
      vec3 amb = sampleBlurredA(uv);
      vec3 deepObsidian = vec3(0.018, 0.028, 0.058);
      return mix(deepObsidian, amb * 0.24 + deepObsidian * 0.76, 0.68);
    }
  } else {
    // 9:16 Vertical: Top 58% live 3D viewport (uv.y >= 0.42), Bottom 42% darkened ambient glass backdrop
    float splitY = mix(0.0, 0.42, settle);
    if (uv.y >= splitY) {
      float localY = (uv.y - splitY) / max(0.001, 1.0 - splitY);
      vec2 rectSize = vec2(uResolution.x, uResolution.y * 0.58);
      vec3 col = texture(uTexA, coverUvInRect(vec2(uv.x, localY), uTexASize, rectSize, uTransformA)).rgb;
      float edgeDist = abs(uv.y - splitY);
      col += vec3(0.95, 0.78, 0.42) * exp(-edgeDist * 380.0) * 0.42 * settle;
      return col;
    } else {
      vec3 amb = sampleBlurredA(uv);
      vec3 deepObsidian = vec3(0.016, 0.026, 0.054);
      return mix(deepObsidian, amb * 0.22 + deepObsidian * 0.78, 0.65);
    }
  }
}

// ---------- Custom Procedural VFX Transitions ----------

// 1. Luminous Moon Gate Portal-Iris Bloom Wipe
vec3 transitionPortalIris(vec2 uv, float p) {
  float aspect = uResolution.x / uResolution.y;
  vec2 centered = (uv - 0.5) * vec2(aspect, 1.0);
  float dist = length(centered);
  float angle = atan(centered.y, centered.x);

  float rimNoise = (fbm(vec2(angle * 3.0, p * 4.0 + uTime * 0.5)) - 0.5) * 0.045;
  float maxRadius = length(vec2(0.5 * aspect, 0.5)) * 1.18;
  float easeP = p * p * (3.0 - 2.0 * p);
  float radius = easeP * maxRadius + rimNoise * sin(p * 3.14159);

  float edgeDist = dist - radius;
  float mask = 1.0 - smoothstep(-0.045, 0.045, edgeDist);

  float refractStrength = exp(-abs(edgeDist) * 14.0) * sin(p * 3.14159) * 0.055;
  vec2 dir = normalize(centered + vec2(1e-4));
  vec2 uvA = uv - dir * refractStrength * 0.85;
  vec2 uvB = uv + dir * refractStrength * 0.65;

  vec3 colA = sampleA(uvA);
  vec3 colB = sampleB(uvB);
  vec3 col = mix(colA, colB, mask);

  float envelope = sin(p * 3.14159);
  float ringCore = exp(-abs(edgeDist) * 38.0);
  float ringHalo = exp(-abs(edgeDist) * 9.5);
  float angularShimmer = 0.65 + 0.35 * sin(angle * 8.0 - p * 12.0);
  vec3 rimColor = mix(vec3(1.0, 0.78, 0.34), vec3(0.32, 0.82, 1.0), 0.5 + 0.5 * sin(angle * 2.0 + p * 4.5));
  col += rimColor * (ringCore * 1.25 + ringHalo * 0.42) * envelope * angularShimmer;

  vec2 sparkGrid = vec2(angle * 10.0, dist * 16.0 - p * 6.0);
  vec2 id = floor(sparkGrid);
  vec2 gv = fract(sparkGrid) - 0.5;
  vec2 rnd = hash22(id);
  float spark = smoothstep(0.24, 0.02, length(gv - (rnd - 0.5) * 0.5)) * step(0.62, rnd.x);
  col += vec3(1.0, 0.88, 0.58) * spark * exp(-abs(edgeDist) * 7.5) * envelope * 1.2;

  return col;
}

// 2. Organic Sumi-Ink Wash Bleed Dissolve
vec3 transitionInkWash(vec2 uv, float p) {
  float aspect = uResolution.x / uResolution.y;
  vec2 st = uv * vec2(aspect, 1.0);
  float n1 = fbm(st * 3.4 + vec2(0.0, p * 0.7));
  float n2 = fbm(st * 8.2 - vec2(n1 * 1.4, p * 1.1));
  float field = n1 * 0.65 + n2 * 0.35;

  float sweep = (uv.x * 0.38 + (1.0 - uv.y) * 0.22);
  float inkMap = field * 0.72 + sweep * 0.48;

  float threshold = mix(-0.18, 1.18, p);
  float edge = inkMap - threshold;
  float mask = 1.0 - smoothstep(-0.08, 0.08, edge);

  vec2 flow = vec2(n2 - 0.5, n1 - 0.5) * exp(-abs(edge) * 10.0) * sin(p * 3.14159) * 0.032;
  vec3 colA = sampleA(uv + flow);
  vec3 colB = sampleB(uv - flow * 0.7);

  vec3 col = mix(colA, colB, mask);

  float envelope = sin(p * 3.14159);
  float darkBand = exp(-abs(edge + 0.02) * 22.0) * envelope;
  float goldEdge = exp(-abs(edge - 0.015) * 42.0) * envelope;
  col = mix(col, vec3(0.04, 0.05, 0.07), darkBand * 0.58);
  col += vec3(0.96, 0.78, 0.42) * goldEdge * 0.48;

  return col;
}

// 3. Golden Lantern Ember Particle & Volumetric Light Sweep
vec3 transitionEmberSweep(vec2 uv, float p) {
  float aspect = uResolution.x / uResolution.y;
  float diag = uv.x * 0.82 + (1.0 - uv.y) * 0.32;
  float waveFront = mix(-0.28, 1.38, p * p * (3.0 - 2.0 * p));
  float n = fbm(uv * vec2(aspect, 1.0) * 5.0 - vec2(p * 3.0, p * 1.5));
  float edge = diag - waveFront + (n - 0.5) * 0.16;

  float mask = 1.0 - smoothstep(-0.10, 0.10, edge);
  float envelope = sin(p * 3.14159);

  vec2 heat = vec2(sin(uv.y * 28.0 + uTime * 8.0), cos(uv.x * 22.0 - uTime * 6.0)) * 0.008 * exp(-abs(edge) * 9.0) * envelope;
  vec3 colA = sampleA(uv + heat);
  vec3 colB = sampleB(uv - heat * 0.6);
  vec3 col = mix(colA, colB, mask);

  float beam = exp(-abs(edge) * 8.5) * envelope;
  col += vec3(1.0, 0.68, 0.24) * beam * 0.72;
  col += vec3(1.0, 0.92, 0.68) * exp(-abs(edge) * 26.0) * envelope * 0.55;

  for (int layer = 0; layer < 2; layer++) {
    float scale = (layer == 0) ? 18.0 : 32.0;
    vec2 pUv = uv * vec2(aspect, 1.0) * scale + vec2(-p * (6.0 + float(layer) * 4.0), p * 3.5);
    vec2 id = floor(pUv);
    vec2 gv = fract(pUv) - 0.5;
    vec2 rnd = hash22(id + float(layer) * 41.3);
    float dist = length(gv - (rnd - 0.5) * 0.55);
    float rad = mix(0.05, 0.16, rnd.y);
    float ember = smoothstep(rad, 0.0, dist) * step(0.52, rnd.x);
    float nearFront = exp(-abs(edge) * 4.5);
    vec3 sparkCol = mix(vec3(1.0, 0.52, 0.14), vec3(1.0, 0.92, 0.62), rnd.y);
    col += sparkCol * ember * nearFront * envelope * 1.45;
  }

  return col;
}

// 4. Chromatic Prism / Kaleidoscope Flash Cut
vec3 transitionPrismFlash(vec2 uv, float p) {
  float aspect = uResolution.x / uResolution.y;
  vec2 c = (uv - 0.5) * vec2(aspect, 1.0);
  float envelope = sin(p * 3.14159);
  float sharpPeak = pow(envelope, 2.2);

  float angle = atan(c.y, c.x);
  float radius = length(c);
  float facets = 6.0;
  float facetAngle = floor((angle + 3.14159) / (6.28318 / facets)) * (6.28318 / facets);
  vec2 facetDir = vec2(cos(facetAngle), sin(facetAngle));

  float disp = sharpPeak * 0.048;
  vec2 shiftR = facetDir * disp * 1.25;
  vec2 shiftG = facetDir * disp * 0.55;
  vec2 shiftB = -facetDir * disp * 1.05;

  float swapMask = smoothstep(0.42, 0.58, p);
  vec3 colA = vec3(
    sampleA(uv + shiftR).r,
    sampleA(uv + shiftG).g,
    sampleA(uv + shiftB).b
  );
  vec3 colB = vec3(
    sampleB(uv - shiftR * 0.8).r,
    sampleB(uv - shiftG * 0.8).g,
    sampleB(uv - shiftB * 0.8).b
  );

  vec3 col = mix(colA, colB, swapMask);

  float rays = pow(abs(cos(angle * 3.0 + p * 3.2)), 14.0) * exp(-radius * 2.2);
  vec3 prismTint = mix(vec3(0.45, 0.85, 1.0), vec3(0.88, 0.55, 1.0), 0.5 + 0.5 * sin(angle * 4.0));
  col += prismTint * rays * sharpPeak * 1.15;
  col += vec3(1.0, 0.96, 0.92) * exp(-radius * 3.4) * pow(envelope, 3.2) * 0.68;

  return col;
}

// 5. Seamless Continuous-Strip Anamorphic Horizontal Light-Streak Whip Pan
vec3 sampleWhipStrip(float sx, float y) {
  float uA = clamp(sx, 0.002, 0.998);
  float uB = clamp(sx - 1.0, 0.002, 0.998);
  float blendAB = smoothstep(0.88, 1.12, sx);
  if (blendAB <= 0.001) return sampleA(vec2(uA, y));
  if (blendAB >= 0.999) return sampleB(vec2(uB, y));
  return mix(sampleA(vec2(uA, y)), sampleB(vec2(uB, y)), blendAB);
}

vec3 transitionAnamorphicWhip(vec2 uv, float p) {
  float envelope = sin(p * 3.14159);
  float easeP = p < 0.5 ? 4.0 * p * p * p : 1.0 - pow(-2.0 * p + 2.0, 3.0) * 0.5;
  float blurSpan = pow(envelope, 1.35) * 0.22;

  vec3 acc = vec3(0.0);
  float wSum = 0.0;
  for (int i = -5; i <= 5; i++) {
    float fi = float(i) / 5.0;
    float w = exp(-fi * fi * 2.2);
    float sx = uv.x + easeP + fi * blurSpan;
    float chroma = pow(envelope, 1.6) * 0.012;
    vec3 tap = vec3(
      sampleWhipStrip(sx + chroma, uv.y).r,
      sampleWhipStrip(sx, uv.y).g,
      sampleWhipStrip(sx - chroma, uv.y).b
    );
    acc += tap * w;
    wSum += w;
  }
  vec3 col = acc / max(wSum, 0.001);

  float streak1 = exp(-abs(uv.y - 0.50) * 24.0);
  float streak2 = exp(-abs(uv.y - 0.36) * 38.0) * 0.45;
  float streak3 = exp(-abs(uv.y - 0.64) * 38.0) * 0.45;
  float sweepEnvelope = 0.45 + 0.55 * exp(-abs(uv.x - p) * 1.8);
  vec3 flareCol = mix(vec3(0.32, 0.78, 1.0), vec3(1.0, 0.80, 0.42), uv.x);
  col += flareCol * (streak1 + streak2 + streak3) * sweepEnvelope * pow(envelope, 1.45) * 0.88;

  return col;
}

// 6. Highlight-First Luminous Bloom Dissolve
vec3 transitionLuminousDissolve(vec2 uv, float p) {
  vec3 colA = sampleA(uv);
  vec3 colB = sampleB(uv);
  float lumB = luma(colB);
  float lumA = luma(colA);

  float mask = smoothstep(clamp(1.0 - p * 1.45, -0.2, 1.0), clamp(1.35 - p * 1.45, 0.0, 1.2), lumB * 0.7 + p * 0.55);
  float baseMix = smoothstep(0.0, 1.0, p);
  float finalMix = mix(baseMix, mask, 0.62);

  vec3 col = mix(colA, colB, finalMix);
  float glow = sin(p * 3.14159) * smoothstep(0.45, 0.95, max(lumA, lumB));
  col += vec3(1.0, 0.90, 0.72) * glow * 0.24;
  return col;
}

// ---------- Main Cinema Pipeline ----------
void main() {
  vec2 uv = vUv;
  float punch = uImpact * 0.022;
  vec2 punchedUv = (uv - 0.5) / (1.0 + punch) + 0.5;
  vec2 fromCenter = punchedUv - 0.5;
  float edgeWeight = dot(fromCenter, fromCenter) * 2.2;
  float ca = (uChromaAb + uImpact * 0.0042) * edgeWeight;

  vec3 baseCol;

  if (uLayoutMode == 1 && uHasB > 0.5 && uHasC > 0.5) {
    // 3-World Animated Triptych
    baseCol = renderTriptychLayout(punchedUv);
  } else if (uLayoutMode == 2) {
    // Asymmetric Split-Screen
    baseCol = renderSplitLayout(punchedUv);
  } else if (uHasB < 0.5 || uProgress <= 0.0001) {
    if (ca > 0.0002) {
      baseCol = vec3(
        sampleA(punchedUv + fromCenter * ca).r,
        sampleA(punchedUv).g,
        sampleA(punchedUv - fromCenter * ca).b
      );
    } else {
      baseCol = sampleA(punchedUv);
    }
    // Spotlight mode: leave live 3D world 100% full-bleed luminous; Canvas2D draws soft invisible feathered text scrims where needed
    if (uLayoutMode == 3) {
      baseCol *= 1.0;
    }
  } else if (uProgress >= 0.9999) {
    baseCol = sampleB(punchedUv);
  } else if (uTransitionType == 1) {
    baseCol = transitionPortalIris(punchedUv, uProgress);
  } else if (uTransitionType == 2) {
    baseCol = transitionInkWash(punchedUv, uProgress);
  } else if (uTransitionType == 3) {
    baseCol = transitionEmberSweep(punchedUv, uProgress);
  } else if (uTransitionType == 4) {
    baseCol = transitionPrismFlash(punchedUv, uProgress);
  } else if (uTransitionType == 5) {
    baseCol = transitionAnamorphicWhip(punchedUv, uProgress);
  } else if (uTransitionType == 6) {
    baseCol = transitionLuminousDissolve(punchedUv, uProgress);
  } else {
    baseCol = mix(sampleA(punchedUv), sampleB(punchedUv), step(0.5, uProgress));
  }

  // ---- Optical Anamorphic Horizontal Streak Flare & Warm Halation (full-frame / spotlight only) ----
  if (uLayoutMode != 1 && uLayoutMode != 2 && (uFlareStrength > 0.001 || uHalation > 0.001)) {
    vec3 streakAcc = vec3(0.0);
    vec3 haloAcc = vec3(0.0);
    float aspect = uResolution.x / uResolution.y;

    for (int i = -4; i <= 4; i++) {
      float fi = float(i);
      float w = exp(-abs(fi) * 0.42);
      vec2 suv = clamp(punchedUv + vec2(fi * 0.014, 0.0), 0.002, 0.998);
      vec3 s = (uHasB > 0.5 && uProgress > 0.5) ? sampleB(suv) : sampleA(suv);
      float bright = smoothstep(0.76, 1.0, luma(s));
      streakAcc += s * bright * w;
    }
    streakAcc /= 4.2;

    vec2 hOff = vec2(0.0055 / aspect, 0.0055);
    vec3 hSum = vec3(0.0);
    hSum += ((uHasB > 0.5 && uProgress > 0.5) ? sampleB(punchedUv + hOff) : sampleA(punchedUv + hOff));
    hSum += ((uHasB > 0.5 && uProgress > 0.5) ? sampleB(punchedUv - hOff) : sampleA(punchedUv - hOff));
    hSum += ((uHasB > 0.5 && uProgress > 0.5) ? sampleB(punchedUv + vec2(hOff.x, -hOff.y)) : sampleA(punchedUv + vec2(hOff.x, -hOff.y)));
    hSum += ((uHasB > 0.5 && uProgress > 0.5) ? sampleB(punchedUv + vec2(-hOff.x, hOff.y)) : sampleA(punchedUv + vec2(-hOff.x, hOff.y)));
    hSum *= 0.25;
    float hMask = smoothstep(0.70, 1.0, luma(hSum));
    haloAcc = hSum * hMask * vec3(1.12, 0.86, 0.72);

    vec3 anamorphicTint = mix(vec3(0.78, 0.90, 1.15), vec3(1.12, 0.92, 0.70), 0.45);
    baseCol += streakAcc * anamorphicTint * (uFlareStrength + uImpact * 0.28);
    baseCol += haloAcc * uHalation;
  }

  // ---- Filmic Color Grade ----
  vec3 col = baseCol * uExposure;
  float lum = luma(col);
  vec3 shadowTint = vec3(0.95, 0.97, 1.06);
  vec3 highlightTint = vec3(1.0 + uWarmth, 1.0 + uWarmth * 0.35, 1.0 - uWarmth * 0.75);
  col *= mix(shadowTint, highlightTint, smoothstep(0.08, 0.82, lum));

  col = (col - 0.5) * uContrast + 0.5;
  col = max(col, vec3(0.0));

  float gLum = luma(col);
  col = mix(vec3(gLum), col, uSaturation);
  col = acesFilmicSoft(col);

  // Subtle cinema vignette
  vec2 vCoord = (uv - 0.5) * vec2(1.18, 1.12);
  float vig = 1.0 - smoothstep(0.32, 0.92, dot(vCoord, vCoord)) * uVignette;
  col *= vig;

  // Fine organic 35mm film grain
  if (uGrainAmount > 0.0001) {
    float grainNoise = hash12(gl_FragCoord.xy + vec2(uFrameIndex * 17.31, uFrameIndex * 9.73)) - 0.5;
    float midMask = 4.0 * lum * (1.0 - lum);
    col += grainNoise * uGrainAmount * (0.45 + 0.85 * clamp(midMask, 0.0, 1.0));
  }

  col *= (1.0 - clamp(uFadeBlack, 0.0, 1.0));

  // ---- 2.39:1 Cinema Scope Letterbox (16:9 Master only) ----
  if (uLetterbox > 0.5) {
    float targetBar = 0.12778;
    float barHeight = mix(0.50, targetBar, clamp(uLetterboxOpen, 0.0, 1.0));
    float topBar = step(1.0 - barHeight, uv.y);
    float botBar = step(uv.y, barHeight);
    float inBar = max(topBar, botBar);
    float edgeLine = (exp(-abs(uv.y - barHeight) * 900.0) + exp(-abs(uv.y - (1.0 - barHeight)) * 900.0)) * 0.08 * clamp(uLetterboxOpen, 0.0, 1.0);
    col = mix(col + vec3(0.85, 0.88, 0.95) * edgeLine, vec3(0.008, 0.010, 0.018), inBar);
  }

  // ---- Composite Crisp 2D Motion Graphics, Product UI Layouts & End-Card Overlay ----
  vec2 overlayUv = vec2(uv.x, 1.0 - uv.y);
  vec4 ov = texture(uOverlay, overlayUv);
  vec4 ovBlur = (
    texture(uOverlay, overlayUv + vec2(0.0022, 0.0)) +
    texture(uOverlay, overlayUv - vec2(0.0022, 0.0)) +
    texture(uOverlay, overlayUv + vec2(0.0, 0.0022)) +
    texture(uOverlay, overlayUv - vec2(0.0, 0.0022))
  ) * 0.25;
  col += ovBlur.rgb * ovBlur.a * 0.14;
  col = mix(col, ov.rgb, ov.a);

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
