import * as THREE from 'three';

export interface BasaltPbrTextureSet {
  map: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : (v + 0.5) | 0;
}

function smoothstepJS(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function lerpJS(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function hash2i(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function tileNoiseJS(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const px0 = ((x0 % period) + period) % period;
  const py0 = ((y0 % period) + period) % period;
  const px1 = (px0 + 1) % period;
  const py1 = (py0 + 1) % period;

  const n00 = hash2i(px0, py0, seed);
  const n10 = hash2i(px1, py0, seed);
  const n01 = hash2i(px0, py1, seed);
  const n11 = hash2i(px1, py1, seed);

  return lerpJS(lerpJS(n00, n10, sx), lerpJS(n01, n11, sx), sy);
}

function tileFbmJS(u: number, v: number, basePeriod: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let period = basePeriod;
  for (let o = 0; o < octaves; o++) {
    sum += amp * tileNoiseJS(u, v, period, seed + o * 97);
    norm += amp;
    amp *= 0.5;
    period *= 2;
  }
  return sum / norm;
}

function tileVoronoiEdge(u: number, v: number, cells: number, seed: number): { edge: number; cellId: number } {
  const gx = u * cells;
  const gy = v * cells;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;

  let d1 = 999;
  let d2 = 999;
  let cellId = 0;

  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const cx = ((ix + ox) % cells + cells) % cells;
      const cy = ((iy + oy) % cells + cells) % cells;
      const jx = 0.14 + 0.72 * hash2i(cx, cy, seed);
      const jy = 0.14 + 0.72 * hash2i(cx, cy, seed + 173);
      const dx = ox + jx - fx;
      const dy = oy + jy - fy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < d1) {
        d2 = d1;
        d1 = dist;
        cellId = hash2i(cx, cy, seed + 311);
      } else if (dist < d2) {
        d2 = dist;
      }
    }
  }
  return { edge: d2 - d1, cellId };
}

/**
 * Generates a seamless 512x512 volcanic basalt & conchoidal obsidian PBR texture set
 * (`map`, `normalMap`, `roughnessMap`, `aoMap`) using continuous multi-scale ridged multifractal
 * cooling fissures and wind-rippled volcanic mineral grain (zero regular Voronoi polygon grids!).
 */
export function createBasaltObsidianPbrTextures(
  renderer?: THREE.WebGLRenderer,
  size = 512,
  repeatX = 1,
  repeatY = 1
): BasaltPbrTextureSet {
  const albedo = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const ao = new Float32Array(size * size);

  let anisotropy = 4;
  try {
    const cap = (renderer as unknown as { capabilities?: { getMaxAnisotropy?: () => number } })?.capabilities;
    if (cap?.getMaxAnisotropy) {
      anisotropy = Math.min(8, Math.max(1, cap.getMaxAnisotropy()));
    }
  } catch {
    // Headless mock safe
  }

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;

      // Multi-octave domain warp so cooling fractures branch organically without grids
      const warpU = (tileFbmJS(u, v, 5, 4, 701) - 0.5) * 0.16;
      const warpV = (tileFbmJS(u + 0.41, v + 0.23, 5, 4, 811) - 0.5) * 0.16;
      const wu = (u + warpU + 1.0) % 1.0;
      const wv = (v + warpV + 1.0) % 1.0;

      // Crisp angular cleavage cracks & micro-fractures
      const fA = tileFbmJS(wu, wv, 4, 3, 907) * 2.0 - 1.0;
      const fB = tileFbmJS((wu + 0.29) % 1.0, (wv + 0.57) % 1.0, 9, 3, 1201) * 2.0 - 1.0;
      const fC = tileNoiseJS(wu, wv, 24, 1373) * 2.0 - 1.0;
      const primaryCrack = Math.pow(Math.max(0.0, 1.0 - Math.abs(fA) * 5.8), 2.6);
      const secondaryCrack = Math.pow(Math.max(0.0, 1.0 - Math.abs(fB) * 7.2), 2.8);
      const hairCrack = Math.pow(Math.max(0.0, 1.0 - Math.abs(fC) * 9.5), 3.0);
      const crackMask = clamp01(primaryCrack * 0.78 + secondaryCrack * 0.52 + hairCrack * 0.30);

      // Dry vesicular volcanic basalt pitting (gas vesicles & micro-pumice pores)
      const flowBand = tileFbmJS(u, v, 6, 4, 1409);
      const ripple = tileFbmJS((u + flowBand * 0.10) % 1.0, v, 18, 3, 1523);
      const vesicleMacro = tileVoronoiEdge(u, v, 14, 1699);
      const vesicleMicro = tileVoronoiEdge(u, v, 32, 1847);
      const porePit = clamp01(
        smoothstepJS(0.18, 0.0, vesicleMacro.edge) * 0.45 +
        smoothstepJS(0.16, 0.0, vesicleMicro.edge) * 0.38
      );
      const microGrain = tileNoiseJS(u, v, 64, 1613);
      const fineSpeck = tileNoiseJS(u, v, 128, 1777);

      const plateHeight =
        0.60 +
        (flowBand - 0.5) * 0.24 +
        (ripple - 0.5) * 0.16 +
        (microGrain - 0.5) * 0.10 -
        porePit * 0.16;
      const h = clamp01(lerpJS(plateHeight, 0.12 + microGrain * 0.08, crackMask));

      // Dry matte charcoal volcanic basalt with crisp mineral grain + settled pale-cool lunar dust in crevices
      // Calibrated for sRGB->linear conversion so rocks read with rich sculptural facets (zero crushed #000000!)
      const tone = 0.82 + flowBand * 0.30 + (ripple - 0.5) * 0.20 + (fineSpeck - 0.5) * 0.14;
      let rCol = 88 * tone;
      let gCol = 94 * tone;
      let bCol = 108 * tone;

      const fractureEdge = smoothstepJS(0.56, 0.90, flowBand * 0.55 + ripple * 0.45) * (1.0 - porePit);
      rCol = lerpJS(rCol, 126 + ripple * 24, fractureEdge * 0.42);
      gCol = lerpJS(gCol, 132 + ripple * 24, fractureEdge * 0.42);
      bCol = lerpJS(bCol, 148 + ripple * 26, fractureEdge * 0.44);

      // Settled fine pale-cool lunar dust inside cracks & vesicular pits
      const dustPocket = clamp01(crackMask * 0.85 + porePit * 0.55);
      rCol = lerpJS(rCol, 144 + microGrain * 20, dustPocket * 0.50);
      gCol = lerpJS(gCol, 150 + microGrain * 20, dustPocket * 0.50);
      bCol = lerpJS(bCol, 164 + microGrain * 22, dustPocket * 0.52);

      const pIdx = y * size + x;
      const cIdx = pIdx * 4;
      albedo[cIdx] = clampByte(rCol);
      albedo[cIdx + 1] = clampByte(gCol);
      albedo[cIdx + 2] = clampByte(bCol);
      albedo[cIdx + 3] = 255;

      height[pIdx] = h;
      // Strictly dry matte mineral roughness (0.78 - 0.96) to eliminate plastic/trash-bag shine
      rough[pIdx] = clamp01(lerpJS(0.78 + ripple * 0.12 + porePit * 0.06 + (1.0 - fractureEdge) * 0.04, 0.96, dustPocket));
      ao[pIdx] = clamp01(lerpJS(0.92 + (ripple - 0.5) * 0.08 - porePit * 0.16, 0.42, crackMask));
    }
  }

  const initTex = (tex: THREE.DataTexture, isColor: boolean) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = anisotropy;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    if (renderer && typeof (renderer as unknown as { initTexture?: (t: THREE.Texture) => void }).initTexture === 'function') {
      try {
        (renderer as unknown as { initTexture: (t: THREE.Texture) => void }).initTexture(tex);
      } catch {
        // Ignore in headless mock
      }
    }
    return tex;
  };

  // Sobel normal map with crisp fracture relief
  const normalData = new Uint8Array(size * size * 4);
  const mask = size - 1;
  const isPow2 = (size & mask) === 0;
  const sampleH = (sx: number, sy: number) => {
    const wx = isPow2 ? sx & mask : ((sx % size) + size) % size;
    const wy = isPow2 ? sy & mask : ((sy % size) + size) % size;
    return height[wy * size + wx];
  };
  const strength = 3.1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);
      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;
      const idx = (y * size + x) * 4;
      normalData[idx] = clampByte((nx * 0.5 + 0.5) * 255);
      normalData[idx + 1] = clampByte((ny * 0.5 + 0.5) * 255);
      normalData[idx + 2] = clampByte((nz * 0.5 + 0.5) * 255);
      normalData[idx + 3] = 255;
    }
  }

  const toGrayTex = (arr: Float32Array) => {
    const d = new Uint8Array(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      const val = clampByte(arr[i] * 255);
      const idx = i * 4;
      d[idx] = val;
      d[idx + 1] = val;
      d[idx + 2] = val;
      d[idx + 3] = 255;
    }
    return initTex(new THREE.DataTexture(d, size, size, THREE.RGBAFormat), false);
  };

  return {
    map: initTex(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat), true),
    normalMap: initTex(new THREE.DataTexture(normalData, size, size, THREE.RGBAFormat), false),
    roughnessMap: toGrayTex(rough),
    aoMap: toGrayTex(ao)
  };
}

export function disposeBasaltPbrTextures(set: BasaltPbrTextureSet): void {
  set.map.dispose();
  set.normalMap.dispose();
  set.roughnessMap.dispose();
  set.aoMap.dispose();
}

const GLSL_NOISE_3D = /* glsl */ `
  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash3(i + vec3(0.0, 0.0, 0.0)), hash3(i + vec3(1.0, 0.0, 0.0)), f.x),
          mix(hash3(i + vec3(0.0, 1.0, 0.0)), hash3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
      mix(mix(hash3(i + vec3(0.0, 0.0, 1.0)), hash3(i + vec3(1.0, 0.0, 1.0)), f.x),
          mix(hash3(i + vec3(0.0, 1.0, 1.0)), hash3(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
      f.z
    );
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = p * 2.04 + vec3(4.3, 9.1, 2.7);
      a *= 0.5;
    }
    return v;
  }
`;

const GLSL_NOISE_2D = /* glsl */ `
  float hash2(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 23.41);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
      mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm2(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = p * 2.03 + vec2(13.7, 7.9);
      a *= 0.5;
    }
    return v;
  }
`;

/**
 * Creates a full 360-degree deep cosmic nebula sky dome material featuring
 * subtle domain-warped Milky Way dust lanes, layered volumetric horizon nebula clouds,
 * and crisp pinpoint background stars (zero straight-line diagonal streaks).
 */
export function createCosmicNebulaSkyMaterial(customUniforms?: Partial<{
  swirlSpeed: number;
  topColor: string | THREE.Color;
  bottomColor: string | THREE.Color;
  horizonColor: string | THREE.Color;
}>): THREE.ShaderMaterial {
  const uniforms = {
    uTime: { value: 0.0 },
    uSwirlSpeed: { value: customUniforms?.swirlSpeed ?? 1.0 },
    uTopColor: {
      value: customUniforms?.topColor instanceof THREE.Color
        ? customUniforms.topColor
        : new THREE.Color(customUniforms?.topColor ?? '#03040b')
    },
    uBottomColor: {
      value: customUniforms?.bottomColor instanceof THREE.Color
        ? customUniforms.bottomColor
        : new THREE.Color(customUniforms?.bottomColor ?? '#050713')
    },
    uHorizonColor: {
      value: customUniforms?.horizonColor instanceof THREE.Color
        ? customUniforms.horizonColor
        : new THREE.Color(customUniforms?.horizonColor ?? '#0b1026')
    },
    uBassEnergy: { value: 0.0 },
    uNebulaIntensity: { value: 1.0 },
    uStarBrightness: { value: 1.0 }
  };

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDirection;
      void main() {
        vWorldDirection = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSwirlSpeed;
      uniform vec3 uTopColor;
      uniform vec3 uBottomColor;
      uniform vec3 uHorizonColor;
      uniform float uBassEnergy;
      uniform float uNebulaIntensity;
      uniform float uStarBrightness;
      varying vec3 vWorldDirection;

      ${GLSL_NOISE_3D}

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      vec2 cubeSphereUv(vec3 d, out float faceId) {
        vec3 ad = abs(d);
        if (ad.x >= ad.y && ad.x >= ad.z) {
          faceId = d.x > 0.0 ? 0.0 : 1.0;
          return d.yz / max(ad.x, 1e-4);
        } else if (ad.y >= ad.x && ad.y >= ad.z) {
          faceId = d.y > 0.0 ? 2.0 : 3.0;
          return d.xz / max(ad.y, 1e-4);
        }
        faceId = d.z > 0.0 ? 4.0 : 5.0;
        return d.xy / max(ad.z, 1e-4);
      }

      vec3 pinpointStarLayer(vec2 uv, float faceId, float scale, float density, float time, float sizeMax) {
        vec2 gv = uv * scale + vec2(faceId * 37.0, faceId * 19.0);
        vec2 id = floor(gv);
        vec2 f = fract(gv);
        float rnd = hash21(id);
        if (rnd < density) return vec3(0.0);

        vec2 starPos = vec2(
          0.20 + 0.60 * hash21(id + vec2(11.3, 4.7)),
          0.20 + 0.60 * hash21(id + vec2(27.9, 13.1))
        );
        float dist = length(f - starPos);
        float mag = pow(fract(rnd * 31.7), 2.1);
        float size = mix(0.014, sizeMax, mag);
        // Razor-crisp diamond pinpoint stars (no blurred cloudy halos)
        float core = pow(smoothstep(size, 0.0, dist), 2.5);
        float twinkle = 0.72 + 0.28 * sin(time * (1.1 + fract(rnd * 17.3) * 2.4) + rnd * 62.8);

        float temp = fract(rnd * 73.1);
        vec3 starCol = mix(vec3(0.65, 0.84, 1.0), vec3(1.0, 0.98, 0.94), smoothstep(0.18, 0.62, temp));
        starCol = mix(starCol, vec3(1.0, 0.78, 0.52), smoothstep(0.72, 0.98, temp));
        return starCol * core * twinkle * (0.45 + 1.15 * mag);
      }

      void main() {
        vec3 dir = normalize(vWorldDirection);
        float t = uTime * 0.012 * uSwirlSpeed;

        // Deep abyssal space gradient (#03040b zenith -> #0b1026 cosmic horizon)
        // Clamp excess legacy purple/blue brightness so background stays true space vacuum
        vec3 deepTop = min(uTopColor, vec3(0.0025, 0.0035, 0.009));
        vec3 deepBot = min(uBottomColor, vec3(0.004, 0.006, 0.015));
        vec3 deepHoriz = min(uHorizonColor, vec3(0.008, 0.012, 0.032));

        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
        float horizonBand = exp(-pow(dir.y * 4.5, 2.0));
        vec3 base = mix(deepBot, deepTop, smoothstep(0.28, 0.85, h));
        base = mix(base, deepHoriz, horizonBand * 0.68);

        // Multi-layered Milky Way & interstellar nebula dust lanes with sharp dark absorption rifts
        vec3 galNormal = normalize(vec3(-0.34, 0.62, 0.70));
        float warpField = fbm3(dir * 2.4 + vec3(0.4, -0.3, 0.2));
        float galDist = dot(dir, galNormal) + (warpField - 0.5) * 0.30;
        float galBroad = exp(-galDist * galDist * 3.8);
        float galSpine = exp(-galDist * galDist * 11.5);

        vec3 pCloud = dir * 3.2 + vec3(t, -t * 0.45, t * 0.30);
        float n1 = fbm3(pCloud);
        float n2 = fbm3(pCloud * 2.15 + vec3(n1 * 2.1, -n1 * 1.4, n1 * 0.8));
        float n3 = fbm3(dir * 5.6 - vec3(t * 0.35, t * 0.25, -t * 0.18));

        // Sharp dark Bok-globule & cosmic dust absorption rifts carving deep silhouettes
        float riftFine = fbm3(dir * 4.8 + vec3(n1 * 1.8));
        float riftFilament = 1.0 - abs(fbm3(dir * 6.5 + vec3(n2 * 1.4)) * 2.0 - 1.0);
        float dustLane = smoothstep(0.34, 0.64, riftFine * 0.7 + (1.0 - riftFilament) * 0.3);
        float milkyWay = (galSpine * (1.0 - 0.88 * dustLane) * 0.68 + galBroad * 0.22) * smoothstep(0.28, 0.85, n1);

        // Calibrated volumetric cosmic hues (teal, deep royal indigo, amethyst & accretion amber)
        // so deep space shows rich structured nebula dust alongside dark absorption rifts
        vec3 cosmicSapphire = vec3(0.022, 0.062, 0.185);
        vec3 deepAmethyst = vec3(0.085, 0.026, 0.165);
        vec3 stellarTeal = vec3(0.014, 0.115, 0.155);
        vec3 accretionEmber = vec3(0.210, 0.072, 0.022);

        vec3 mwCol = mix(cosmicSapphire, deepAmethyst, smoothstep(0.26, 0.74, n1));
        mwCol = mix(mwCol, stellarTeal, smoothstep(0.42, 0.84, n3) * 0.68);
        mwCol = mix(mwCol, accretionEmber, smoothstep(0.50, 0.88, n2) * 0.72 * galSpine);

        // Volumetric horizon nebula clouds providing subtle cool atmospheric separation behind mountain ridges
        float horizMask = smoothstep(-0.14, 0.02, dir.y) * (1.0 - smoothstep(0.05, 0.48, dir.y));
        float azimAngle = atan(dir.z, dir.x);
        vec3 hCoord1 = vec3(dir.x * 3.1 + t * 0.7, dir.y * 7.8, dir.z * 3.1 - t * 0.5);
        vec3 hCoord2 = vec3(dir.x * 6.2 - t * 1.1, dir.y * 12.5 + 1.3, dir.z * 6.2 + t * 0.8);
        float hWarp = fbm3(hCoord1 * 0.85);
        float nebLayerA = smoothstep(0.38, 0.84, fbm3(hCoord1 + vec3(hWarp * 1.6)));
        float nebLayerB = smoothstep(0.42, 0.88, fbm3(hCoord2 - vec3(hWarp * 1.2)));
        float nebEdge = pow(max(1.0 - abs(nebLayerA - 0.5) * 2.0, 0.0), 1.7);

        float cloudDensity = clamp(nebLayerA * 0.52 + nebLayerB * 0.36 + nebEdge * 0.26, 0.0, 1.0) * horizMask;
        float selfShadow = 1.0 - 0.58 * nebLayerB;
        float bhAzimWarmth = pow(max(0.5 + 0.5 * cos(azimAngle + 1.82), 0.0), 2.2);
        vec3 hNebCool = mix(vec3(0.018, 0.052, 0.145), vec3(0.014, 0.105, 0.140), nebLayerA);
        vec3 hNebWarm = mix(vec3(0.145, 0.050, 0.020), vec3(0.220, 0.092, 0.028), nebEdge);
        vec3 horizonNebula = mix(hNebCool, hNebWarm, bhAzimWarmth * smoothstep(0.28, 0.82, nebLayerB) * 0.78) * selfShadow;

        float energyBoost = (1.0 + uBassEnergy * 0.24) * uNebulaIntensity;
        vec3 col = base;
        col += mwCol * milkyWay * 0.92 * energyBoost;
        col += horizonNebula * cloudDensity * 0.74 * energyBoost;
        // Darken absorption dust lanes cleanly to vacuum black for rich contrast
        col *= 1.0 - 0.68 * dustLane * galSpine * (1.0 - horizMask * 0.45);

        // Crisp 360-degree pinch-free pinpoint background stars (4 magnitude strata)
        float faceId = 0.0;
        vec2 cUv = cubeSphereUv(dir, faceId);
        float bandBoost = 0.065 * galBroad;
        vec3 starsBright = pinpointStarLayer(cUv, faceId, 64.0, 0.940 - bandBoost * 0.35, uTime, 0.048);
        vec3 starsMed = pinpointStarLayer(cUv + vec2(0.41, 0.17), faceId, 136.0, 0.912 - bandBoost * 0.55, uTime * 0.85, 0.042);
        vec3 starsFine = pinpointStarLayer(cUv + vec2(0.19, 0.63), faceId, 250.0, 0.888 - bandBoost, uTime * 0.72, 0.036);
        vec3 starsDust = pinpointStarLayer(cUv + vec2(0.73, 0.29), faceId, 340.0, 0.880 - bandBoost * 1.2, uTime * 0.6, 0.028);
        float starOcclude = 1.0 - 0.55 * dustLane * galSpine - 0.30 * cloudDensity;
        col += (starsBright * 1.55 + starsMed * 0.95 + starsFine * (0.48 + 0.65 * galBroad) + starsDust * 0.42 * galBroad) * max(starOcclude, 0.22) * uStarBrightness;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false
  });
}

/**
 * Creates an authentic 3D Schwarzschild geodesic raymarched Black Hole material.
 * Integrates the exact null geodesic equation (light bending proportional to b^2 / r^4,
 * weak-field deflection ~ b_crit^2 / r^2) around the pure #000000 Schwarzschild event horizon
 * (zero gray sphere lighting), producing:
 * - Pure #000000 shadow core inside the critical impact parameter b_crit = 3*sqrt(3)/2 * r_s
 * - Razor-bright thin Einstein Photon Ring hugging the shadow boundary
 * - Warped secondary image of the back accretion disk arching smoothly OVER the top and
 *   UNDER the bottom of the black hole (classic Interstellar Gargantua silhouette)
 * - Asymmetric Relativistic Doppler Beaming (approaching left/front side incandescent blue-white,
 *   receding right side deep amber-crimson).
 */
export function createSchwarzschildBlackHoleMaterial(bhScale = 6.8): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uSwirlSpeed: { value: 1.0 },
      uBassEnergy: { value: 0.0 },
      uEventFlash: { value: 0.0 },
      uBhScale: { value: bhScale },
      uCamLocalPos: { value: new THREE.Vector3(7.6, -7.6, 26.2) },
      uDiskNormal: { value: new THREE.Vector3(-0.22, 0.92, 0.32).normalize() },
      uDiskTangent: { value: new THREE.Vector3(0.936, 0.0, 0.351).normalize() },
      uDiskBitangent: { value: new THREE.Vector3(0.302, -0.510, -0.805).normalize() }
    },
    vertexShader: /* glsl */ `
      uniform float uBhScale;
      varying vec3 vLocalUnitPos;
      varying vec3 vCamLocalUnitPos;
      void main() {
        float invScale = 1.0 / max(uBhScale, 1e-4);
        vec3 bhWorldCenter = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vLocalUnitPos = position * invScale;
        vCamLocalUnitPos = (cameraPosition - bhWorldCenter) * invScale;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSwirlSpeed;
      uniform float uBassEnergy;
      uniform float uEventFlash;
      uniform vec3 uDiskNormal;
      uniform vec3 uDiskTangent;
      uniform vec3 uDiskBitangent;
      varying vec3 vLocalUnitPos;
      varying vec3 vCamLocalUnitPos;

      ${GLSL_NOISE_3D}

      const float R_BOUND = 12.2;
      const float R_DISK_IN = 2.10;
      const float R_DISK_OUT = 11.2;
      const float B_CRIT = 2.5980762;

      vec4 sampleAccretionDisk(vec3 pHit, vec3 vRay, vec3 camPos) {
        float u = dot(pHit, uDiskTangent);
        float v = dot(pHit, uDiskBitangent);
        float r = length(vec2(u, v));
        float angle = atan(v, u);
        float safeR = max(r, 1.5);

        // Keplerian differential orbital shear (inner plasma orbits significantly faster)
        float omega = uTime * (0.48 + 3.4 / pow(safeR, 1.35)) * uSwirlSpeed;
        float spiral = angle - omega + 10.8 / safeR;

        // Domain-warped 3D cylindrical turbulence breaking up concentric zebra stripes into sheared plasma filaments
        vec3 cylWarp = vec3(cos(spiral * 0.5) * r * 0.72, sin(spiral * 0.5) * r * 0.72, r * 1.15 - uTime * 0.14 * uSwirlSpeed);
        float warpVal = (fbm3(cylWarp) - 0.5) * 2.4;
        float wSpiral = spiral + warpVal * 0.55;

        vec3 cylA = vec3(cos(wSpiral) * r * 0.95, sin(wSpiral) * r * 0.95, r * 1.85 - uTime * 0.22 * uSwirlSpeed);
        vec3 cylB = vec3(cos(wSpiral * 2.0 + 0.8) * r * 1.85, sin(wSpiral * 2.0 + 0.8) * r * 1.85, r * 3.8 + uTime * 0.28 * uSwirlSpeed);
        vec3 cylC = vec3(cos(wSpiral * 3.0 - 1.3) * r * 3.1, sin(wSpiral * 3.0 - 1.3) * r * 3.1, r * 6.2 - uTime * 0.34 * uSwirlSpeed);

        float nA = fbm3(cylA);
        float nB = fbm3(cylB + vec3(nA * 1.35));
        float nC = noise3(cylC - vec3(nB * 1.1));

        // Ridge-carved turbulent plasma threads & dark magnetic dust lanes (no uniform concentric sin(r) rings)
        float ridgeA = 1.0 - abs(nA * 2.0 - 1.0);
        float ridgeB = 1.0 - abs(nB * 2.0 - 1.0);
        float shearThread = smoothstep(0.22, 0.92, pow(ridgeA, 1.35) * 0.48 + pow(ridgeB, 1.6) * 0.34 + nC * 0.18);
        float clumpyArc = smoothstep(0.26, 0.82, fbm3(vec3(cos(spiral) * 2.4, sin(spiral) * 2.4, r * 0.65 + nA)));
        float filament = clamp(shearThread * (0.55 + 0.65 * clumpyArc), 0.0, 1.0);
        float dustGap = smoothstep(0.16, 0.84, nB * 0.58 + nC * 0.42);

        float innerFade = smoothstep(R_DISK_IN, R_DISK_IN + 0.42, r);
        float outerFade = smoothstep(R_DISK_OUT, 4.6, r);
        float radialEnv = innerFade * outerFade;

        // Crisp ISCO (Innermost Stable Circular Orbit) plasma crest
        float iscoDist = (r - 2.68) * 2.35;
        float iscoCrest = exp(-iscoDist * iscoDist) * 1.15;

        // Asymmetric Relativistic Doppler Beaming:
        // Approaching left/front side is incandescent blue-white & gold;
        // Receding right side is rich fiery amber -> burnt crimson & dimmer.
        vec3 vOrb = normalize(cross(uDiskNormal, pHit));
        vec3 toCam = normalize(camPos - pHit);
        float muPhoton = dot(vOrb, -normalize(vRay));
        float muCam = dot(vOrb, toCam);
        float approach = clamp(mix(muPhoton, muCam, 0.48), -1.0, 1.0);

        float beta = 0.58;
        float relFactor = 1.0 / (0.815 * (1.0 - beta * approach));
        float doppler = clamp(pow(relFactor, 2.35), 0.16, 2.15);

        float blueShift = smoothstep(0.04, 0.86, approach);
        float redShift = smoothstep(0.02, 0.84, -approach);

        vec3 hotBlueWhite = vec3(0.78, 0.92, 1.32);
        vec3 hotGoldWhite = vec3(1.18, 0.82, 0.42);
        vec3 solarAmber = vec3(1.08, 0.40, 0.06);
        vec3 deepCrimson = vec3(0.62, 0.09, 0.02);
        vec3 burntRuby = vec3(0.22, 0.02, 0.015);

        vec3 innerCol = mix(hotGoldWhite, hotBlueWhite, blueShift * 0.82);
        vec3 midCol = mix(solarAmber, vec3(1.02, 0.68, 0.38), blueShift * 0.52);
        midCol = mix(midCol, deepCrimson, redShift * 0.84);
        vec3 outerCol = mix(deepCrimson, burntRuby, smoothstep(5.4, R_DISK_OUT, r));

        float rNorm = clamp((r - R_DISK_IN) / (R_DISK_OUT - R_DISK_IN), 0.0, 1.0);
        vec3 col = mix(innerCol, midCol, smoothstep(0.02, 0.34, rNorm));
        col = mix(col, outerCol, smoothstep(0.34, 0.90, rNorm));

        float flashBoost = 1.0 + uEventFlash * 1.25;
        float brightness = (0.18 + pow(filament, 1.3) * 0.82 + iscoCrest * 0.85) * doppler * (1.0 + uBassEnergy * 0.22) * flashBoost;
        vec3 rgb = col * brightness * (0.20 + 0.84 * dustGap);
        float alpha = clamp(radialEnv * mix(0.38, 0.94, filament) + iscoCrest * 0.42 * radialEnv, 0.0, 0.96);
        return vec4(rgb, alpha);
      }

      void main() {
        vec3 ro = vCamLocalUnitPos;
        vec3 rd = normalize(vLocalUnitPos - ro);

        // Intersect ray with bounding sphere R_BOUND (works whether camera is outside or inside)
        float bSph = dot(ro, rd);
        float cSph = dot(ro, ro) - R_BOUND * R_BOUND;
        float disc = bSph * bSph - cSph;
        if (disc < 0.0) discard;
        float sqrtDisc = sqrt(disc);
        float tNear = max(0.0, -bSph - sqrtDisc);
        float tFar = -bSph + sqrtDisc;
        if (tFar <= 0.001) discard;

        vec3 p = ro + rd * tNear;
        vec3 v = rd;

        // Conserved angular momentum h = p x v (|h| = impact parameter b)
        // Schwarzschild bending force: a = -1.5 * r_s * b^2 / r^5 * p (deflection ~ b_crit^2 / r^2)
        vec3 hVec = cross(p, v);
        float h2 = dot(hVec, hVec);
        float bImpact = sqrt(h2);

        float minR = length(p);
        bool hitHorizon = false;
        vec3 accumCol = vec3(0.0);
        float accumAlpha = 0.0;

        for (int i = 0; i < 96; i++) {
          float r = length(p);
          minR = min(minR, r);

          if (r <= 1.04) {
            hitHorizon = true;
            break;
          }
          if (i > 3 && r > R_BOUND + 0.15 && dot(p, v) > 0.0) {
            break;
          }
          if (accumAlpha >= 0.985) {
            break;
          }

          float distToPlane = abs(dot(p, uDiskNormal));
          float dt = clamp(r * 0.072, 0.030, 0.46);
          if (distToPlane < 0.75 && r < 11.4) {
            dt = min(dt, 0.22);
          }

          // RK2 midpoint integration of the exact Schwarzschild null geodesic
          float rSafe = max(r, 0.55);
          float rInv5 = 1.0 / (rSafe * rSafe * rSafe * rSafe * rSafe);
          vec3 a0 = p * (-1.5 * h2 * rInv5);

          vec3 pMid = p + v * (0.5 * dt);
          vec3 vMid = v + a0 * (0.5 * dt);
          float rMid = max(length(pMid), 0.55);
          float rMidInv5 = 1.0 / (rMid * rMid * rMid * rMid * rMid);
          vec3 aMid = pMid * (-1.5 * h2 * rMidInv5);

          vec3 pNext = p + vMid * dt;
          vec3 vNext = v + aMid * dt;

          // Exact analytic segment-plane crossing against the equatorial accretion disk
          float d0 = dot(p, uDiskNormal);
          float d1 = dot(pNext, uDiskNormal);
          if (d0 * d1 <= 0.0) {
            float denom = abs(d0) + abs(d1);
            float frac = denom > 1e-6 ? abs(d0) / denom : 0.5;
            vec3 pHit = mix(p, pNext, frac);
            float rHit = length(pHit);
            if (rHit >= R_DISK_IN && rHit <= R_DISK_OUT) {
              vec4 diskSample = sampleAccretionDisk(pHit, vMid, ro);
              accumCol += (1.0 - accumAlpha) * diskSample.rgb * diskSample.a;
              accumAlpha += (1.0 - accumAlpha) * diskSample.a;
            }
          }

          p = pNext;
          v = vNext;
        }

        // Capture rays inside critical impact parameter that spiraled near photon sphere at step limit
        if (!hitHorizon && bImpact < B_CRIT * 0.998 && minR < 2.35) {
          hitHorizon = true;
        }

        // Razor-bright thin Einstein Photon Ring strictly outside the critical shadow boundary (b_crit)
        if (!hitHorizon && minR < 3.15 && bImpact >= B_CRIT * 0.996) {
          float bExcess = max(bImpact - B_CRIT, 0.0);
          float photonProximity = 1.0 - smoothstep(1.50, 3.15, minR);
          float razorRing = exp(-pow(bExcess / 0.028, 2.0)) * 1.48 * photonProximity;
          float innerGlow = exp(-pow(bExcess / 0.11, 2.0)) * 0.24 * photonProximity;

          // Smooth 360-degree relativistic Doppler beaming around the photon ring
          vec3 impactVec = ro - dot(ro, rd) * rd;
          float impLen = length(impactVec);
          vec3 orbDirRaw = impLen > 1e-4 ? cross(uDiskNormal, impactVec / impLen) : vec3(0.0);
          float ringApproach = clamp(dot(orbDirRaw, normalize(ro)), -1.0, 1.0);
          float ringRel = 1.0 / (0.84 * (1.0 - 0.52 * ringApproach));
          float ringDoppler = clamp(pow(ringRel, 2.1), 0.28, 2.05);

          vec3 ringCol = mix(vec3(1.08, 0.68, 0.30), vec3(0.84, 0.96, 1.38), smoothstep(-0.08, 0.82, ringApproach));
          ringCol = mix(ringCol, vec3(0.88, 0.18, 0.04), smoothstep(0.10, 0.86, -ringApproach) * 0.82);

          float ringIntensity = (razorRing + innerGlow) * ringDoppler * (1.0 + uBassEnergy * 0.22 + uEventFlash * 1.25);
          float ringAlpha = clamp(razorRing * 0.88 + innerGlow * 0.36, 0.0, 0.98);
          accumCol += (1.0 - accumAlpha) * ringCol * ringIntensity;
          accumAlpha = clamp(accumAlpha + (1.0 - accumAlpha) * ringAlpha, 0.0, 1.0);
        }

        if (hitHorizon) {
          // Pure #000000 event horizon core (only front disk crossing in front remains visible; zero grey fill)
          accumAlpha = 1.0;
        }

        if (accumAlpha < 0.004) discard;
        gl_FragColor = vec4(accumCol / max(accumAlpha, 1e-4), accumAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.FrontSide
  });
}

/**
 * Creates the Gargantua-style relativistic accretion disk material with
 * seam-free Keplerian spiral plasma filaments, dark dust gaps, inner ISCO
 * hot white-gold rim, and relativistic Doppler beaming.
 */
export function createAccretionDiskMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uSwirlSpeed: { value: 1.0 },
      uBassEnergy: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPosition;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSwirlSpeed;
      uniform float uBassEnergy;
      varying vec2 vUv;
      varying vec3 vWorldPosition;

      ${GLSL_NOISE_3D}

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        // Inner gap around the event horizon core + outer disk boundary
        if (r > 0.99 || r < 0.183) discard;

        float angle = atan(p.y, p.x);
        float safeR = max(r, 0.185);
        // Keplerian differential rotation (inner plasma orbits significantly faster)
        float omega = uTime * (0.64 + 1.25 / pow(safeR, 1.15)) * uSwirlSpeed;
        float spiral = angle + omega - 6.8 / safeR;

        // Seam-free 3D cylindrical noise sampling around multi-octave sheared spiral plasma arms
        vec3 cylA = vec3(cos(spiral) * r * 11.5, sin(spiral) * r * 11.5, r * 18.0 - uTime * 0.22 * uSwirlSpeed);
        vec3 cylB = vec3(cos(spiral * 2.0) * r * 20.0, sin(spiral * 2.0) * r * 20.0, r * 32.0 + uTime * 0.28 * uSwirlSpeed);
        vec3 cylC = vec3(cos(spiral * 3.0 + 1.2) * r * 32.0, sin(spiral * 3.0 + 1.2) * r * 32.0, r * 48.0 - uTime * 0.34 * uSwirlSpeed);
        vec3 cylD = vec3(cos(spiral * 5.0 - 0.7) * r * 48.0, sin(spiral * 5.0 - 0.7) * r * 48.0, r * 72.0 + uTime * 0.42 * uSwirlSpeed);
        float nA = fbm3(cylA);
        float nB = noise3(cylB);
        float nC = noise3(cylC);
        float nD = noise3(cylD);

        // Fine spiral plasma filaments, crisp sheared threads & magnetic Cassini-like dust gaps
        float ringPattern = 0.5 + 0.5 * sin(r * 48.0 + nA * 4.0);
        float fineRings = 0.5 + 0.5 * sin(r * 92.0 - nB * 3.2 + nC * 1.6);
        float microStreaks = 0.5 + 0.5 * sin(r * 164.0 + nC * 3.6 - nD * 2.4);
        float ultraFineThreads = pow(0.5 + 0.5 * sin(r * 240.0 + spiral * 4.0 + nD * 4.2), 1.8);
        float filament = smoothstep(0.14, 0.88, nA * 0.38 + ringPattern * 0.22 + fineRings * 0.18 + microStreaks * 0.12 + ultraFineThreads * 0.10);
        float dustLane = smoothstep(0.10, 0.80, ringPattern * 0.46 + nB * 0.28 + nC * 0.16 + nD * 0.10);

        float innerFade = smoothstep(0.183, 0.200, r);
        float outerFade = 1.0 - smoothstep(0.40, 0.99, r);
        float radialProfile = innerFade * outerFade;

        // Intense ISCO (Innermost Stable Circular Orbit) razor-hot plasma crest
        float iscoDist = (r - 0.202) * 48.0;
        float iscoCrest = exp(-iscoDist * iscoDist) * 1.75;

        // Relativistic Doppler beaming: approaching left limb blue-shifted & brighter,
        // receding right limb red-shifted to deep amber-crimson
        float approach = clamp(-p.x / safeR, -1.0, 1.0);
        float beta = 0.44;
        float relFactor = 1.0 / (0.898 * (1.0 - beta * approach));
        float doppler = clamp(pow(relFactor, 2.2), 0.34, 2.15);

        vec3 hotWhiteBlue = vec3(0.88, 0.96, 1.12);
        vec3 hotIscoGold = vec3(1.06, 0.95, 0.82);
        vec3 solarAmber = vec3(1.0, 0.62, 0.16);
        vec3 crimsonRecede = vec3(0.76, 0.16, 0.06);
        vec3 burntRubyEdge = vec3(0.32, 0.06, 0.08);

        // Temperature shift from approaching white-blue -> neutral gold -> receding amber-crimson
        float blueShift = smoothstep(0.05, 0.92, approach);
        float redShift = smoothstep(0.05, 0.92, -approach);

        vec3 innerCol = mix(hotIscoGold, hotWhiteBlue, blueShift * 0.88);
        vec3 midCol = mix(solarAmber, vec3(1.0, 0.82, 0.58), blueShift * 0.58);
        midCol = mix(midCol, crimsonRecede, redShift * 0.62);
        vec3 outerCol = mix(crimsonRecede, burntRubyEdge, smoothstep(0.62, 0.96, r));

        vec3 col = mix(innerCol, midCol, smoothstep(0.20, 0.46, r));
        col = mix(col, outerCol, smoothstep(0.46, 0.84, r));

        // Clean HDR core emission calibrated for AgXToneMapping + crisp bloom threshold (0.9)
        float coreBoost = 1.0 + iscoCrest * 0.85;
        float brightness = (0.28 + filament * 0.78 + iscoCrest * 0.82) * doppler * (1.0 + uBassEnergy * 0.22);
        vec3 finalRgb = col * brightness * (0.38 + 0.72 * dustLane) * mix(0.80, 1.08, coreBoost * 0.40);

        float density = radialProfile * mix(0.76, 0.99, filament) + iscoCrest * 0.62;
        float alpha = clamp(density, 0.0, 0.99);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(finalRgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Creates the Gargantua gravitational lensing halo material featuring a razor-sharp
 * Einstein Photon Ring hugging the event horizon shadow and symmetric upper & lower
 * light-bent accretion arches aligned dynamically to the 3D disk plane.
 */
export function createLensingHaloMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uSwirlSpeed: { value: 1.0 },
      uBassEnergy: { value: 0.0 },
      uDiskUp2D: { value: new THREE.Vector2(0.0, 1.0) },
      uDiskInclination: { value: 0.2 },
      uShadowRadiusUv: { value: 10.0 / 43.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSwirlSpeed;
      uniform float uBassEnergy;
      uniform vec2 uDiskUp2D;
      uniform float uDiskInclination;
      uniform float uShadowRadiusUv;
      varying vec2 vUv;

      ${GLSL_NOISE_3D}

      float archFilaments(float archT, float phi, float speedDir, float timeScale) {
        float omega = uTime * timeScale * speedDir * (0.50 + 1.05 / pow(archT + 0.22, 0.88));
        float phase = phi * 3.0 + omega - archT * 5.2;
        vec3 samplePos = vec3(cos(phase) * 4.2, sin(phase) * 4.2, archT * 20.0);
        float n = fbm3(samplePos);
        float nFine = noise3(samplePos * 2.6 + vec3(1.7, 3.1, 0.9));
        float nUltra = noise3(samplePos * 5.4 - vec3(2.3, 0.8, 4.1));
        float rings = 0.5 + 0.5 * sin(archT * 54.0 + n * 4.6);
        float fineRings = 0.5 + 0.5 * sin(archT * 106.0 - nFine * 3.6 + nUltra * 1.8);
        return smoothstep(0.14, 0.90, n * 0.42 + rings * 0.34 + fineRings * 0.24);
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float rPhoton = uShadowRadiusUv + 0.005;
        if (r > 0.99 || r < uShadowRadiusUv) discard;
        float eventHorizonClip = smoothstep(uShadowRadiusUv, uShadowRadiusUv + 0.006, r);

        float upLen = length(uDiskUp2D);
        vec2 upAxis = upLen > 1e-4 ? uDiskUp2D / upLen : vec2(0.0, 1.0);
        vec2 rightAxis = vec2(upAxis.y, -upAxis.x);

        float diskV = dot(p, upAxis);
        float diskU = dot(p, rightAxis);
        float safeR = max(r, 1e-4);

        // Relativistic Doppler beaming (left approaching limb brighter & blue-white, right receding amber-crimson)
        float approach = clamp(-diskU / safeR, -1.0, 1.0);
        float beta = 0.44;
        float relFactor = 1.0 / (0.898 * (1.0 - beta * approach));
        float doppler = clamp(pow(relFactor, 2.1), 0.36, 2.10);

        // 1. Razor-sharp Einstein Photon Ring & secondary lensed photon sub-ring hugging the shadow
        float dPhot1 = (r - rPhoton) * 225.0;
        float dPhot2 = (r - (rPhoton + 0.011)) * 124.0;
        float primaryPhoton = exp(-dPhot1 * dPhot1) * 1.82;
        float secondaryPhoton = exp(-dPhot2 * dPhot2) * 0.72;
        float photonAura = exp(-max(r - rPhoton, 0.0) * 28.0) * 0.18;

        // 2. Warped upper & lower lensed accretion arches (far side of disk bent by gravity)
        float vertFrac = clamp(abs(diskV) / safeR, 0.0001, 1.0);
        float inclFactor = clamp(1.0 - 0.42 * uDiskInclination, 0.48, 1.0);
        float upperWidth = mix(0.10, 0.36, pow(vertFrac, 0.78)) * inclFactor;
        float lowerWidth = mix(0.08, 0.24, pow(vertFrac, 0.85)) * inclFactor;

        float phi = atan(diskV, diskU);

        // Upper lensed arch (sweeps symmetrically over top of black hole shadow)
        float upperMask = smoothstep(-0.14, 0.22, diskV);
        float upperT = clamp((r - rPhoton) / max(upperWidth, 0.01), 0.0, 1.0);
        float upperInBounds = step(rPhoton - 0.004, r) * step(r, rPhoton + upperWidth);
        float upperStream = archFilaments(upperT, phi, 1.0, uSwirlSpeed);
        float upperEnv = smoothstep(0.0, 0.08, upperT) * pow(max(1.0 - upperT, 0.0001), 1.35);
        float upperArch = upperMask * upperInBounds * upperEnv * (0.42 + 0.96 * upperStream);

        // Lower lensed arch (underside of back disk bent around bottom of shadow)
        float lowerMask = 1.0 - smoothstep(-0.20, 0.12, diskV);
        float lowerT = clamp((r - rPhoton) / max(lowerWidth, 0.01), 0.0, 1.0);
        float lowerInBounds = step(rPhoton - 0.004, r) * step(r, rPhoton + lowerWidth);
        float lowerStream = archFilaments(lowerT, -phi, 1.0, uSwirlSpeed);
        float lowerEnv = smoothstep(0.0, 0.08, lowerT) * pow(max(1.0 - lowerT, 0.0001), 1.45);
        float lowerArch = lowerMask * lowerInBounds * lowerEnv * (0.34 + 0.84 * lowerStream) * 0.74;

        // Soft outer gravitational bloom (zero polygon banding)
        float outerGlow = exp(-max(r - rPhoton, 0.0) * 7.2) * (0.14 + 0.22 * vertFrac) * (1.0 - smoothstep(0.62, 0.99, r));

        float blueShift = smoothstep(0.05, 0.90, approach);
        float redShift = smoothstep(0.05, 0.90, -approach);

        vec3 photonColor = mix(vec3(1.04, 0.92, 0.76), vec3(0.88, 0.96, 1.15), blueShift * 0.80);
        photonColor = mix(photonColor, vec3(1.02, 0.56, 0.24), redShift * 0.55);

        vec3 archInnerColor = mix(vec3(1.05, 0.84, 0.48), vec3(0.86, 0.94, 1.08), blueShift * 0.65);
        vec3 archMidColor = mix(vec3(1.0, 0.52, 0.14), vec3(0.82, 0.22, 0.08), redShift * 0.65);
        vec3 archOuterColor = vec3(0.56, 0.14, 0.28);

        float archRadialT = clamp((r - rPhoton) / max(max(upperWidth, lowerWidth), 0.01), 0.0, 1.0);
        vec3 archCol = mix(archInnerColor, archMidColor, smoothstep(0.06, 0.52, archRadialT));
        archCol = mix(archCol, archOuterColor, smoothstep(0.52, 0.98, archRadialT));

        float bassBoost = 1.0 + uBassEnergy * 0.22;
        vec3 col = photonColor * (primaryPhoton + secondaryPhoton) * doppler * bassBoost;
        col += archCol * (upperArch + lowerArch) * doppler * 0.88 * bassBoost;
        col += mix(archMidColor, vec3(0.45, 0.20, 0.65), 0.42) * (photonAura + outerGlow) * doppler * 0.68;

        float alpha = clamp((primaryPhoton * 0.96 + secondaryPhoton * 0.72 + upperArch + lowerArch + outerGlow + photonAura * 0.55) * (1.0 - smoothstep(0.72, 0.99, r)) * eventHorizonClip, 0.0, 1.0);
        if (alpha < 0.008) discard;

        gl_FragColor = vec4(col * eventHorizonClip, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Creates the boiling surreal sun sphere material with animated multi-scale
 * churning solar granulation, erupting magnetic flare hotspots, realistic solar limb darkening,
 * and incandescent HDR core so it reads as a 3D burning star rather than a flat sticker.
 */
export function createSurrealSunMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uBassEnergy: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vLocalPos = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      varying vec3 vNormal;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;

      ${GLSL_NOISE_3D}

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = max(dot(N, V), 0.0);

        // Churning multi-scale convective solar granulation (advecting & boiling photosphere cells)
        vec3 driftA = vec3(uTime * 0.14, -uTime * 0.11, uTime * 0.12);
        vec3 driftB = vec3(-uTime * 0.19, uTime * 0.15, -uTime * 0.13);
        vec3 pMacro = vLocalPos * 5.8 + driftA;
        vec3 pMicro = vLocalPos * 15.2 + driftB;
        float warp = fbm3(pMacro * 0.85 + vec3(0.0, uTime * 0.08, 0.0));
        float cellsMacro = fbm3(pMacro + vec3(warp * 2.35));
        float cellsBoil = fbm3(vLocalPos * 9.6 - driftA * 1.4 + vec3(cellsMacro * 1.6));
        float ridgeMacro = 1.0 - abs(noise3(pMacro * 3.1 + vec3(warp * 2.5)) * 2.0 - 1.0);
        float ridgeMicro = 1.0 - abs(noise3(pMicro + vec3(cellsMacro * 1.7)) * 2.0 - 1.0);
        float granules = smoothstep(0.14, 0.86, cellsMacro * 0.34 + cellsBoil * 0.24 + ridgeMacro * 0.24 + ridgeMicro * 0.18);

        // Active magnetic sunspot clusters surrounded by churning white-hot flare faculae
        float spotField = fbm3(vLocalPos * 3.4 - driftA * 0.72);
        float sunspotMask = 1.0 - smoothstep(0.12, 0.25, spotField);
        float faculaeField = fbm3(vLocalPos * 4.2 + driftB * 1.15);
        float flarePulse = 0.75 + 0.25 * sin(uTime * 2.4 + spotField * 14.0);
        float faculaeMask = smoothstep(0.62, 0.90, faculaeField) * flarePulse;

        vec3 umbraCol = vec3(0.14, 0.015, 0.002);
        vec3 darkLane = vec3(0.62, 0.11, 0.014);
        vec3 moltenOrange = vec3(1.24, 0.44, 0.05);
        vec3 goldenDome = vec3(1.65, 1.04, 0.32);
        vec3 whiteHot = vec3(2.25, 1.78, 1.18);
        vec3 chromoRed = vec3(1.18, 0.20, 0.04);

        vec3 col = mix(darkLane, moltenOrange, smoothstep(0.14, 0.44, granules));
        col = mix(col, goldenDome, smoothstep(0.42, 0.74, granules));
        col = mix(col, whiteHot, smoothstep(0.72, 0.96, granules));
        col = mix(col, umbraCol, sunspotMask * 0.88);
        col += vec3(1.65, 1.12, 0.52) * faculaeMask * (0.72 + uBassEnergy * 0.36);

        // Strong physical Eddington limb darkening so center blazes white-gold while limb drops to deep crimson-amber
        float limbDark = mix(0.22, 1.42, pow(max(ndv, 0.0001), 0.78));
        float coreIncandescence = pow(max(ndv, 0.0001), 2.4) * 0.55;
        float chromoRim = pow(max(1.0 - ndv, 0.0001), 4.2);
        col = col * limbDark + vec3(1.8, 1.35, 0.85) * coreIncandescence + chromoRed * chromoRim * (0.85 + uBassEnergy * 0.25);

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

/**
 * Creates the volumetric solar corona & erupting CME magnetic prominence arc material.
 */
export function createSolarCoronaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uBassEnergy: { value: 0.0 },
      uSunLimbUv: { value: 13.0 / 44.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uSunLimbUv;
      varying vec2 vUv;

      ${GLSL_NOISE_2D}

      // Organic turbulent plasma prominence plume (zero geometric circular daisy-petal loops)
      float organicProminenceWisp(vec2 p, float r, float angle, float limbR, float centerAngle, float spread, float reach, float phase) {
        float da = mod(angle - centerAngle + 3.14159265, 6.2831853) - 3.14159265;
        if (abs(da) > spread * 1.35) return 0.0;
        float warp = fbm2(p * 8.5 + vec2(uTime * 0.28, -uTime * 0.22) + vec2(phase)) - 0.5;
        float daWarped = da + warp * 0.26;
        float radialNorm = clamp((r - limbR) / max(reach, 0.01), 0.0, 1.0);
        float ridgeAngle = daWarped * (1.0 + radialNorm * 0.85) + sin(radialNorm * 4.5 + phase) * 0.14;
        float wispBody = exp(-pow(ridgeAngle / (spread * 0.34), 2.0));
        float filamentNoise = smoothstep(0.28, 0.86, fbm2(vec2(radialNorm * 4.2 - uTime * 0.45 + phase, ridgeAngle * 9.0)));
        float radialEnv = smoothstep(0.0, 0.12, radialNorm) * pow(max(1.0 - radialNorm, 0.0001), 1.85);
        return wispBody * filamentNoise * radialEnv;
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float limbR = uSunLimbUv;
        if (r > 0.99 || r < limbR - 0.015) discard;

        float angle = atan(p.y, p.x);
        float radialDist = max(r - limbR, 0.0);

        // Broad atmospheric solar corona + asymmetric helmet streamers blending the star smoothly into deep space
        float polarWarp = fbm2(p * 3.4 + vec2(uTime * 0.10, -uTime * 0.08)) * 0.48;
        vec2 dir = vec2(cos(angle + polarWarp), sin(angle + polarWarp));
        float rayNoise1 = fbm2(dir * 3.4 + vec2(r * 1.6 - uTime * 0.16, uTime * 0.07));
        float rayNoise2 = fbm2(p * 6.8 - vec2(uTime * 0.12, -uTime * 0.09));
        float smoothCoronaMod = mix(0.68, 1.24, rayNoise1 * 0.62 + rayNoise2 * 0.38);
        float equatorialStreamer = 0.65 + 0.55 * pow(max(abs(cos(angle + 0.25)), 0.0), 1.6);

        float innerCorona = exp(-radialDist * 13.5) * 1.28;
        float midCorona = exp(-radialDist * 4.2) * smoothCoronaMod * equatorialStreamer * 0.52;
        float outerAura = exp(-radialDist * 1.9) * smoothCoronaMod * 0.24;

        // Subtle asymmetric organic magnetic prominence wisps hugging the chromosphere
        float wisps = 0.0;
        wisps += organicProminenceWisp(p, r, angle, limbR, 0.62, 0.34, 0.12, 0.4);
        wisps += organicProminenceWisp(p, r, angle, limbR, -1.94, 0.38, 0.13, 2.7);
        wisps += organicProminenceWisp(p, r, angle, limbR, 2.48, 0.30, 0.10, 4.9);

        float edgeFade = (1.0 - smoothstep(0.42, 0.99, r)) * smoothstep(limbR - 0.012, limbR + 0.010, r);
        float bassBoost = 1.0 + uBassEnergy * 0.24;

        vec3 whiteGold = vec3(1.65, 1.22, 0.68);
        vec3 fieryAmber = vec3(1.18, 0.48, 0.10);
        vec3 chromoRose = vec3(1.06, 0.24, 0.06);
        vec3 outerEmber = vec3(0.42, 0.12, 0.06);

        vec3 coronaCol = mix(whiteGold, fieryAmber, smoothstep(0.0, 0.16, radialDist));
        coronaCol = mix(coronaCol, outerEmber, smoothstep(0.18, 0.58, radialDist) * 0.72);

        vec3 col = coronaCol * (innerCorona + midCorona + outerAura) * bassBoost;
        col += mix(chromoRose, vec3(1.38, 0.82, 0.28), clamp(wisps * 0.85, 0.0, 1.0)) * wisps * 1.05 * bassBoost;

        float alpha = clamp(((innerCorona + midCorona + outerAura) * 0.78 + wisps * 0.72) * edgeFade, 0.0, 1.0);
        if (alpha < 0.005) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Creates a 3D animated magnetic coronal prominence loop material for curved
 * plasma tubes anchored directly into the solar photosphere.
 */
export function createSolarProminenceArcMaterial(phaseOffset = 0.0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uBassEnergy: { value: 0.0 },
      uPhase: { value: phaseOffset }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uPhase;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      ${GLSL_NOISE_2D}

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float core = pow(max(abs(dot(N, V)), 0.001), 0.75);
        float arcEnv = sin(vUv.x * 3.14159265);
        float cycle = 0.55 + 0.45 * sin(uTime * 0.85 + uPhase * 6.2831853);
        float flow = fbm2(vec2(vUv.x * 6.0 - uTime * 1.45 + uPhase * 3.1, vUv.y * 2.5));
        float plasma = smoothstep(0.18, 0.86, flow) * (0.65 + 0.35 * sin(vUv.x * 18.0 - uTime * 3.4 + uPhase));

        vec3 crimson = vec3(1.15, 0.22, 0.06);
        vec3 amber = vec3(1.38, 0.68, 0.16);
        vec3 whiteHot = vec3(1.55, 1.28, 0.76);
        vec3 col = mix(crimson, amber, smoothstep(0.2, 0.7, plasma));
        col = mix(col, whiteHot, smoothstep(0.72, 0.98, plasma));

        float alpha = clamp(core * arcEnv * (0.28 + 0.92 * plasma) * cycle, 0.0, 0.95);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * (1.15 + uBassEnergy * 0.35), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Creates the ringed iridescent gas giant planet material featuring turbulent
 * atmospheric jet bands, an iridescent eye storm, twilight Fresnel scatter,
 * and sculptural crescent-to-gibbous illumination.
 */
export function createGasGiantMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uSwirlSpeed: { value: 1.0 },
      uLightDir: { value: new THREE.Vector3(0.65, 0.30, -0.69).normalize() },
      uBassEnergy: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vLocalPos = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSwirlSpeed;
      uniform vec3 uLightDir;
      uniform float uBassEnergy;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      ${GLSL_NOISE_3D}

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uLightDir);

        float t = uTime * 0.045 * uSwirlSpeed;
        // Counter-flowing zonal atmospheric jet bands warped by Kelvin-Helmholtz chevron eddies
        vec3 bandCoord = vec3(vLocalPos.x * 2.8 + t, vLocalPos.y * 7.2, vLocalPos.z * 2.8 - t * 0.65);
        float turb = fbm3(bandCoord * 1.6);
        float shearDir = sin(vLocalPos.y * 18.0) * 0.32 * t;
        float fineTurb = fbm3(vec3(vLocalPos.x * 6.5 + shearDir, vLocalPos.y * 14.0, vLocalPos.z * 6.5 - shearDir));
        float chevron = sin((vLocalPos.x * 12.0 + vLocalPos.z * 12.0) * 1.1 + sin(vLocalPos.y * 34.0) * 2.2) * 0.018;
        float lat = vLocalPos.y + (turb - 0.5) * 0.15 + (fineTurb - 0.5) * 0.055 + chevron;
        float jet = 0.5 + 0.5 * sin(lat * 28.0 + turb * 4.8);
        float fineJet = 0.5 + 0.5 * cos(lat * 64.0 - fineTurb * 6.5);
        float microStreaks = 0.5 + 0.5 * sin(lat * 116.0 + fineTurb * 8.0);

        // Iridescent Great Storm Eye + anticyclonic collar vortex on the sunlit hemisphere
        vec3 stormDir = normalize(vec3(0.35, -0.18, -0.92));
        float stormDist = length(vLocalPos - stormDir);
        float stormMask = 1.0 - smoothstep(0.04, 0.34, stormDist);
        float stormCollar = exp(-pow((stormDist - 0.24) * 14.0, 2.0));
        float stormSwirl = fbm3(vLocalPos * 13.0 + vec3(uTime * 0.16, 0.0, 0.0));

        vec3 deepIndigo = vec3(0.07, 0.11, 0.32);
        vec3 tealBand = vec3(0.08, 0.56, 0.64);
        vec3 pearlOpal = vec3(0.78, 0.90, 0.98);
        vec3 orchidViolet = vec3(0.54, 0.24, 0.72);
        vec3 amberWisp = vec3(0.94, 0.70, 0.44);

        vec3 albedo = mix(deepIndigo, tealBand, smoothstep(0.18, 0.78, jet));
        albedo = mix(albedo, pearlOpal, smoothstep(0.58, 0.94, fineJet * 0.65 + microStreaks * 0.35));
        albedo = mix(albedo, orchidViolet, smoothstep(0.34, 0.78, turb) * 0.58);
        albedo = mix(albedo, vec3(0.62, 0.86, 0.96), stormCollar * 0.42);
        albedo = mix(albedo, mix(amberWisp, vec3(0.96, 0.56, 0.88), stormSwirl), stormMask * 0.86);

        // Sculptural day-night terminator + atmospheric wrap + Mie forward-scatter rim lighting
        float ndl = dot(N, L);
        float diffuse = smoothstep(-0.16, 0.78, ndl);
        float termDist = (ndl + 0.02) * 6.2;
        float terminatorGlow = exp(-termDist * termDist);
        float ndv = max(dot(N, V), 0.0);
        float fresnel = pow(max(1.0 - ndv, 0.0001), 3.0);
        float backScatter = pow(max(dot(-V, L), 0.0), 3.0) * fresnel;

        vec3 dayLight = albedo * (0.14 + 1.08 * diffuse) * vec3(1.0, 0.96, 0.90);
        // Subtle bioluminescent night-side atmospheric shimmer
        vec3 nightGlow = mix(vec3(0.03, 0.05, 0.13), vec3(0.10, 0.38, 0.48), stormMask + turb * 0.25) * (1.0 - diffuse) * 0.56;
        vec3 atmosRim = mix(vec3(0.22, 0.88, 0.98), vec3(0.76, 0.38, 1.02), 0.45 + 0.35 * sin(lat * 8.0)) * fresnel * (0.72 + 0.65 * diffuse + uBassEnergy * 0.25);
        atmosRim += vec3(0.45, 0.92, 1.15) * backScatter * 0.65;
        vec3 twilight = vec3(0.98, 0.52, 0.34) * terminatorGlow * 0.26;

        gl_FragColor = vec4(dayLight + nightGlow + atmosRim + twilight, 1.0);
      }
    `
  });
}

/**
 * Creates the translucent iridescent planetary ring material with Cassini-style
 * divisions, fine ice ringlets, diffraction shimmer, and planetary shadow casting.
 */
export function createPlanetaryRingMaterial(
  innerRadius: number,
  outerRadius: number,
  planetRadius: number,
  planetCenter: THREE.Vector3
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uInnerRadius: { value: innerRadius },
      uOuterRadius: { value: outerRadius },
      uPlanetRadius: { value: planetRadius },
      uPlanetCenter: { value: planetCenter.clone() },
      uLightDir: { value: new THREE.Vector3(0.65, 0.30, -0.69).normalize() }
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      void main() {
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uInnerRadius;
      uniform float uOuterRadius;
      uniform float uPlanetRadius;
      uniform vec3 uPlanetCenter;
      uniform vec3 uLightDir;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;

      void main() {
        float r = length(vLocalPos.xy);
        float t = clamp((r - uInnerRadius) / max(uOuterRadius - uInnerRadius, 0.01), 0.0, 1.0);

        float edgeFade = smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.91, 1.0, t));
        // Razor-sharp Cassini, Encke & Maxwell radial ring divisions + bright B-ring shoulder
        float dCassini = (t - 0.58) * 50.0;
        float dEncke = (t - 0.84) * 68.0;
        float dMaxwell = (t - 0.31) * 58.0;
        float cassiniGap = 1.0 - 0.97 * exp(-dCassini * dCassini);
        float enckeGap = 1.0 - 0.88 * exp(-dEncke * dEncke);
        float maxwellGap = 1.0 - 0.74 * exp(-dMaxwell * dMaxwell);
        float bRingEdgeBoost = exp(-pow((t - 0.52) * 26.0, 2.0)) * 0.35;

        float ringlets = 0.52 + 0.18 * sin(t * 86.0) + 0.14 * cos(t * 168.0 + 1.2) + 0.10 * sin(t * 260.0) + bRingEdgeBoost;
        float angle = atan(vLocalPos.y, vLocalPos.x);
        float shimmer = 0.86 + 0.14 * sin(angle * 4.0 + uTime * 0.45 + t * 12.0);

        // Ray-sphere shadow cast by the planet onto the back side of the rings
        vec3 rel = vWorldPos - uPlanetCenter;
        vec3 L = normalize(uLightDir);
        float proj = dot(rel, L);
        float shadowFactor = 1.0;
        if (proj < 0.0) {
          float perpDist = length(rel - L * proj);
          shadowFactor = smoothstep(uPlanetRadius * 0.96, uPlanetRadius * 1.06, perpDist);
        }

        // Mother-of-pearl iridescent ring palette
        vec3 opalCyan = vec3(0.42, 0.86, 0.98);
        vec3 pearlGold = vec3(0.98, 0.86, 0.66);
        vec3 roseViolet = vec3(0.76, 0.44, 0.88);
        vec3 emeraldMint = vec3(0.28, 0.84, 0.68);

        vec3 ringCol = mix(opalCyan, pearlGold, smoothstep(0.15, 0.52, t));
        ringCol = mix(ringCol, roseViolet, smoothstep(0.55, 0.85, t));
        ringCol = mix(ringCol, emeraldMint, 0.25 * (0.5 + 0.5 * sin(t * 24.0 + angle * 2.0)));

        float density = edgeFade * cassiniGap * enckeGap * maxwellGap * ringlets;
        vec3 litCol = ringCol * shimmer * mix(0.10, 1.12, shadowFactor);
        float alpha = clamp(density * 0.82, 0.0, 0.88);
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(litCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Creates the icy cratered aurora moon material with polar aurora illumination.
 */
export function createAuroraMoonMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uLightDir: { value: new THREE.Vector3(0.65, 0.30, -0.69).normalize() }
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vLocalPos = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uLightDir;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      ${GLSL_NOISE_3D}

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uLightDir);

        float rock = fbm3(vLocalPos * 6.5);
        float craters = smoothstep(0.32, 0.72, noise3(vLocalPos * 14.0));
        float crystalVeins = exp(-abs(noise3(vLocalPos * 9.0) - 0.5) * 18.0);

        vec3 icySlate = vec3(0.24, 0.30, 0.44);
        vec3 frostSilver = vec3(0.78, 0.86, 0.96);
        vec3 albedo = mix(icySlate, frostSilver, rock * 0.75 + craters * 0.25);

        float ndl = smoothstep(-0.12, 0.80, dot(N, L));
        float polarMask = smoothstep(0.45, 0.88, abs(vLocalPos.y));
        float auroraPulse = 0.65 + 0.35 * sin(uTime * 1.4 + vLocalPos.x * 5.0 + vLocalPos.z * 5.0);
        vec3 auroraTint = mix(vec3(0.10, 0.92, 0.65), vec3(0.62, 0.32, 0.98), 0.5 + 0.5 * sin(vLocalPos.x * 4.0));

        float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 2.8);
        vec3 col = albedo * (0.14 + 0.95 * ndl);
        col += vec3(0.28, 0.85, 0.92) * crystalVeins * 0.28;
        col += auroraTint * (polarMask * 0.48 + fresnel * 0.55) * auroraPulse;

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

/**
 * Creates the shimmering additive aurora borealis corona shell wrapping the moon.
 */
export function createAuroraShellMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uSwirlSpeed: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vLocalPos = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSwirlSpeed;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      ${GLSL_NOISE_3D}

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = abs(dot(N, V));
        // Fade smoothly to zero before outer shell silhouette (ndv = 0), peaking near moon limb (ndv ~ 0.53)
        float outerSoftFade = smoothstep(0.08, 0.54, ndv);
        float rim = outerSoftFade * pow(max(1.0 - ndv * 0.75, 0.0001), 1.4);

        float t = uTime * 0.35 * uSwirlSpeed;
        float ribbon = fbm3(vec3(vLocalPos.x * 4.5 + t, vLocalPos.y * 2.6, vLocalPos.z * 4.5 - t));
        float waves = 0.55 + 0.45 * sin(vLocalPos.x * 8.0 + vLocalPos.z * 8.0 + ribbon * 5.0 - t * 2.0);
        float curtain = smoothstep(0.28, 0.76, ribbon) * waves * (0.42 + 0.58 * smoothstep(0.18, 0.85, abs(vLocalPos.y)));

        vec3 emerald = vec3(0.08, 0.96, 0.66);
        vec3 violet = vec3(0.68, 0.28, 1.0);
        vec3 col = mix(emerald, violet, smoothstep(0.35, 0.75, ribbon));

        float alpha = clamp(rim * (0.28 + curtain * 1.15), 0.0, 0.85);
        if (alpha < 0.008) discard;

        gl_FragColor = vec4(col * 1.18, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide
  });
}

/**
 * Creates a fog-aware glowing orbital stardust ribbon ring material.
 */
export function createStardustRibbonMaterial(colorHex: string): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 },
    uSwirlSpeed: { value: 1.0 },
    uColor: { value: new THREE.Color(colorHex) }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform float uSwirlSpeed;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float core = 0.45 + 0.55 * pow(max(abs(dot(N, V)), 0.0001), 0.7);
        float pulseA = 0.55 + 0.45 * sin(vUv.x * 18.84955 - uTime * 0.9 * uSwirlSpeed);
        float pulseB = 0.65 + 0.35 * cos(vUv.x * 43.98229 + uTime * 0.55 * uSwirlSpeed);
        float alpha = clamp(core * pulseA * pulseB * 0.30, 0.0, 0.62);
        gl_FragColor = vec4(uColor * (0.85 + 0.45 * pulseA), alpha);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true
  });
}

/**
 * Creates a fog-aware orbital stardust particle shader whose particles revolve
 * smoothly around the sanctuary in the vertex shader with zero CPU updates.
 */
export function createOrbitalMotesMaterial(): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 },
    uSwirlSpeed: { value: 1.0 },
    uBassEnergy: { value: 0.0 }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float uTime;
      uniform float uSwirlSpeed;
      uniform float uBassEnergy;
      attribute float aOrbitSpeed;
      attribute float aPhase;
      attribute vec3 aColor;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vColor = aColor;
        float theta = uTime * aOrbitSpeed * uSwirlSpeed;
        float c = cos(theta);
        float s = sin(theta);
        vec3 rotated = vec3(
          position.x * c - position.z * s,
          position.y + 0.38 * sin(uTime * 0.85 + aPhase),
          position.x * s + position.z * c
        );

        vTwinkle = (0.52 + 0.48 * sin(uTime * 2.2 + aPhase)) * (1.0 + uBassEnergy * 0.28);
        vec4 worldPos = modelMatrix * vec4(rotated, 1.0);
        vec4 mvPosition = viewMatrix * worldPos;
        float elevFade = smoothstep(38.0, 64.0, worldPos.y);
        float nearFade = smoothstep(26.0, 58.0, -mvPosition.z);
        vTwinkle *= elevFade * nearFade;
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp((24.0 / max(-mvPosition.z, 1.0)) * (1.0 + vTwinkle), 1.0, 3.2);
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        if (vTwinkle <= 0.01) discard;
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float core = pow(1.0 - smoothstep(0.04, 0.5, d), 2.0);
        gl_FragColor = vec4(vColor * 0.72, core * vTwinkle * 0.65);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true
  });
}

/**
 * Creates a GPU-animated shooting meteor streak material.
 * Each meteor ribbon stretches along its instantaneous velocity vector, faces the camera,
 * and cycles cleanly across the celestial vault with an incandescent head and ionized tail.
 */
export function createShootingMeteorsMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uSwirlSpeed: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSwirlSpeed;
      attribute vec3 aOrigin;
      attribute vec3 aVelocity;
      attribute vec4 aTiming; // x: phase, y: period, z: activeFrac, w: lengthScale
      attribute vec3 aColor;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vLifeAlpha;

      void main() {
        vUv = uv;
        vColor = aColor;

        float phase = aTiming.x;
        float period = max(aTiming.y, 1.0);
        float activeFrac = clamp(aTiming.z, 0.05, 0.95);
        float lenScale = aTiming.w;

        float cycle = fract((uTime * (0.65 + 0.35 * uSwirlSpeed) + phase) / period);
        if (cycle > activeFrac) {
          vLifeAlpha = 0.0;
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }

        float normT = cycle / activeFrac;
        float travelT = normT * period * activeFrac;
        vLifeAlpha = sin(normT * 3.14159265);

        vec3 headPos = aOrigin + aVelocity * travelT + vec3(0.0, -1.8 * travelT * travelT, 0.0);
        vec3 instVel = aVelocity + vec3(0.0, -3.6 * travelT, 0.0);
        float vLen = length(instVel);
        vec3 fwd = vLen > 1e-4 ? instVel / vLen : vec3(1.0, 0.0, 0.0);

        vec3 toCam = normalize(cameraPosition - headPos);
        vec3 side = cross(fwd, toCam);
        float sLen = length(side);
        side = sLen > 1e-4 ? side / sLen : vec3(0.0, 1.0, 0.0);

        float tailLength = (11.0 + 14.0 * lenScale) * (0.35 + 0.65 * vLifeAlpha);
        float halfWidth = 0.09 + 0.08 * lenScale;
        // uv.x = 0 at tail end, 1 at bright meteor head; uv.y in [0, 1] across width
        vec3 worldPos = headPos - fwd * ((1.0 - uv.x) * tailLength) + side * ((uv.y - 0.5) * 2.0 * halfWidth);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vLifeAlpha;

      void main() {
        if (vLifeAlpha <= 0.005) discard;
        float crossDist = abs(vUv.y - 0.5) * 2.0;
        float coreProfile = exp(-crossDist * crossDist * 6.5);
        float tailGrad = pow(clamp(vUv.x, 0.0, 1.0), 2.1);
        float headFlare = exp(-pow((1.0 - vUv.x) * 16.0, 2.0)) * 1.45;

        vec3 col = mix(vColor, vec3(1.15, 1.20, 1.35), clamp(headFlare * 0.75 + pow(vUv.x, 4.0) * 0.6, 0.0, 1.0));
        float alpha = clamp((tailGrad + headFlare) * coreProfile * vLifeAlpha * 0.68, 0.0, 1.0);
        if (alpha < 0.006) discard;
        gl_FragColor = vec4(col * (1.25 + headFlare), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Creates the photoreal Lunar Regolith terrain material featuring silver-grey highlands,
 * cooler lunar maria plains, multi-scale procedural Voronoi impact craters with raised rims,
 * fine mineral dust opposition shimmer, and balanced 3-celestial lighting from the Sun,
 * Gargantua Black Hole, and Ringed Gas Giant.
 */
export function createObsidianTerrainMaterial(pbrSet?: BasaltPbrTextureSet): THREE.ShaderMaterial {
  const custom: Record<string, THREE.IUniform> = {
    uTime: { value: 0.0 },
    uSunDirection: { value: new THREE.Vector3(132, 42, -210).normalize() },
    uBlackHoleDirection: { value: new THREE.Vector3(-42, 34, -148).normalize() },
    uPlanetDirection: { value: new THREE.Vector3(-58, 56, 194).normalize() },
    uBassEnergy: { value: 0.0 },
    uShockwavePhase: { value: 0.0 }
  };
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    THREE.UniformsLib.lights,
    custom
  ]);
  // Attach DataTextures AFTER UniformsUtils.merge so Texture references stay identical to renderer.initTexture()
  if (pbrSet) {
    uniforms.uBasaltMap = { value: pbrSet.map };
    uniforms.uBasaltNormalMap = { value: pbrSet.normalMap };
    uniforms.uBasaltRoughnessMap = { value: pbrSet.roughnessMap };
  }

  return new THREE.ShaderMaterial({
    uniforms,
    defines: pbrSet ? { USE_BASALT_PBR: 1 } : undefined,
    lights: true,
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      #include <shadowmap_pars_vertex>
      varying vec3 vWorldPosition;
      varying vec3 vWorldNormal;
      void main() {
        vec3 transformedNormal = normalize(normalMatrix * normal);
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        vec4 mvPosition = viewMatrix * worldPosition;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
        #include <shadowmap_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <packing>
      #include <fog_pars_fragment>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      uniform float uTime;
      uniform vec3 uSunDirection;
      uniform vec3 uBlackHoleDirection;
      uniform vec3 uPlanetDirection;
      uniform float uBassEnergy;
      uniform float uShockwavePhase;
      #ifdef USE_BASALT_PBR
      uniform sampler2D uBasaltMap;
      uniform sampler2D uBasaltNormalMap;
      uniform sampler2D uBasaltRoughnessMap;
      #endif
      varying vec3 vWorldPosition;
      varying vec3 vWorldNormal;

      ${GLSL_NOISE_2D}

      vec2 lunarHash2(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453123);
      }

      // Evaluates a layer of procedural Voronoi impact craters: returns (heightOffset, gradX, gradZ, rimMask)
      vec4 lunarCraterLayer(vec2 p, float scale, float seedShift) {
        vec2 gp = p * scale + vec2(seedShift, seedShift * 1.37);
        vec2 ip = floor(gp);
        vec2 fp = fract(gp);

        float heightAcc = 0.0;
        vec2 gradAcc = vec2(0.0);
        float rimAcc = 0.0;

        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 neighbor = vec2(float(i), float(j));
            vec2 rnd = lunarHash2(ip + neighbor);
            // Skip ~38% of cells so craters cluster organically instead of repeating like a grid
            if (rnd.x < 0.38) continue;
            vec2 center = neighbor + 0.16 + 0.68 * rnd;
            vec2 diff = fp - center;
            float d = length(diff);
            float rad = 0.20 + 0.25 * fract(rnd.y * 7.13);
            float u = d / max(rad, 0.001);
            if (u < 1.55) {
              float bowl = -exp(-u * u * 2.6);
              float rim = 0.42 * exp(-pow((u - 1.02) * 3.3, 2.0));
              float h = bowl + rim;
              float dhdu = (5.2 * u * exp(-u * u * 2.6)) - (0.42 * 2.0 * 10.89 * (u - 1.02) * exp(-pow((u - 1.02) * 3.3, 2.0)));
              vec2 dir = d > 1e-4 ? diff / d : vec2(0.0);
              heightAcc += h;
              gradAcc += dir * (dhdu / max(rad, 0.001));
              rimAcc = max(rimAcc, rim * 2.2);
            }
          }
        }
        return vec4(heightAcc, gradAcc.x, gradAcc.y, clamp(rimAcc, 0.0, 1.0));
      }

      float contactShadowBlob(vec2 p, vec2 center, float radius) {
        float d = length(p - center);
        return 1.0 - 0.52 * exp(-(d * d) / max(radius * radius, 0.1));
      }

      float roverTrackSegment(vec2 p, vec2 a, vec2 b, float padBefore, float padAfter) {
        vec2 ab = b - a;
        float abLen = length(ab);
        vec2 abDir = ab / max(abLen, 0.001);
        vec2 abPerp = vec2(-abDir.y, abDir.x);
        float proj = dot(p - a, abDir);
        float perp = dot(p - a, abPerp) + sin(proj * 0.14) * 1.1;
        float endMask = smoothstep(-padBefore, 1.5, proj) * smoothstep(abLen + padAfter, abLen - 1.5, proj);
        float ruts = exp(-pow((perp - 0.82) * 5.8, 2.0)) + exp(-pow((perp + 0.82) * 5.8, 2.0));
        return clamp(endMask * ruts, 0.0, 1.0);
      }

      void main() {
        vec3 baseN = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPosition);
        vec2 p = vWorldPosition.xz;
        float dist = length(p);
        float camDist = length(vWorldPosition - cameraPosition);
        float nearDetail = 1.0 - smoothstep(28.0, 110.0, camDist);

        // 1. Dark basalt lunar maria vs cool slate highland anorthosite & windblown dust drifts
        float mariaFbm = fbm2(p * 0.015 + vec2(4.2, -2.7)) * 0.65 + fbm2(p * 0.044 - vec2(1.8, 5.1)) * 0.35;
        float mariaMask = smoothstep(0.36, 0.68, mariaFbm);
        float dustFbm = fbm2(p * 0.16 + vec2(9.1, 3.4));
        float dustDrift = smoothstep(0.45, 0.85, fbm2(p * vec2(0.08, 0.22) + vec2(dustFbm * 1.4)));
        float microGrain = noise2(p * 3.4) * 0.55 + noise2(p * 10.2 + vec2(2.7, 6.1)) * 0.45;
        float fineDust = noise2(p * 26.0 + vec2(1.3, 4.9)) * nearDetail;

        // 2. Three layers of procedural impact craters (macro, medium, fine pockmarks)
        vec4 cMacro = lunarCraterLayer(p, 0.046, 1.7);
        vec4 cMed = lunarCraterLayer(p, 0.145, 11.3);
        vec4 cFine = lunarCraterLayer(p, 0.42, 27.9) * nearDetail;

        float craterRelief = cMacro.x * 0.58 + cMed.x * 0.32 + cFine.x * 0.18;
        vec2 craterGrad = cMacro.yz * 0.14 + cMed.yz * 0.11 + cFine.yz * 0.065;
        float craterRimBright = clamp(cMacro.w * 0.65 + cMed.w * 0.48 + cFine.w * 0.30, 0.0, 1.0);

        float dustRipple = sin(p.x * 0.55 + p.y * 0.42 + dustFbm * 4.2) * 0.032 * nearDetail;
        float regolithSparkle = pow(max(noise2(p * 21.0 + vec2(3.1, 1.7)), 0.0001), 18.0) * nearDetail;

        vec3 pbrNormalOffset = vec3(-craterGrad.x + dustRipple, 0.0, -craterGrad.y + dustRipple * 0.6);
        float texDustMod = 1.0;
        #ifdef USE_BASALT_PBR
        vec2 pbrUv = p * 0.072;
        vec2 pbrUvRot = vec2(p.x * 0.866 - p.y * 0.5, p.x * 0.5 + p.y * 0.866) * 0.155 + vec2(0.37, 0.61);
        vec2 pbrUvMacro = p * 0.024 + vec2(0.31, 0.17);
        vec3 texN1 = texture2D(uBasaltNormalMap, pbrUv).xyz * 2.0 - 1.0;
        vec3 texN2 = texture2D(uBasaltNormalMap, pbrUvRot).xyz * 2.0 - 1.0;
        vec3 texN = normalize(mix(texN1, texN2, 0.48 * nearDetail));
        vec3 texCol = mix(texture2D(uBasaltMap, pbrUv).rgb, texture2D(uBasaltMap, pbrUvRot).rgb, 0.45);
        float texR = mix(texture2D(uBasaltRoughnessMap, pbrUv).r, texture2D(uBasaltRoughnessMap, pbrUvMacro).r, 0.5);
        float gritStrength = 0.36 * (0.35 + 0.65 * nearDetail);
        pbrNormalOffset += vec3(texN.x * gritStrength, 0.0, texN.y * gritStrength);
        float texLuma = dot(texCol, vec3(0.333));
        texDustMod = (0.84 + 0.20 * texR) * (0.76 + 1.15 * texLuma);
        #endif

        vec3 N = normalize(baseN + pbrNormalOffset);

        // 3. Photoreal ultra-matte lunar regolith & dark basalt maria palette (calibrated so craters & ridges sculpt cleanly without crushing to black void)
        vec3 highlandCol = vec3(0.118, 0.124, 0.142);
        vec3 mariaCol = vec3(0.062, 0.068, 0.086);
        vec3 craterFloorCol = vec3(0.036, 0.042, 0.056);
        vec3 ejectaRimCol = vec3(0.188, 0.194, 0.214);
        vec3 calderaWallCol = vec3(0.068, 0.076, 0.096);

        float ejectaRays = 0.5 + 0.5 * sin(atan(cMacro.z, cMacro.y) * 9.0 + fbm2(p * 0.25) * 3.0);
        float ejectaMask = clamp(craterRimBright * (0.62 + 0.38 * ejectaRays), 0.0, 1.0);
        float ridgeStrata = fbm2(p * 0.032 + vec2(3.1, -4.4));

        vec3 moonAlbedo = mix(highlandCol, mariaCol, mariaMask * 0.74);
        moonAlbedo *= mix(0.84, 1.18, dustFbm) * mix(0.88, 1.12, microGrain) * mix(0.86, 1.14, ridgeStrata) * texDustMod;
        moonAlbedo = mix(moonAlbedo, craterFloorCol, (1.0 - smoothstep(-0.85, -0.10, craterRelief)) * 0.72);
        moonAlbedo = mix(moonAlbedo, ejectaRimCol, ejectaMask * 0.48);
        moonAlbedo = mix(moonAlbedo, calderaWallCol, smoothstep(138.0, 235.0, dist) * 0.62);
        moonAlbedo *= 0.92 + 0.14 * fineDust + 0.10 * dustDrift;

        // Ground contact AO beneath landmarks, rigs & talus bases
        float contactAo = 1.0;
        contactAo *= contactShadowBlob(p, vec2(1.5, -17.5), 11.5);
        contactAo *= contactShadowBlob(p, vec2(24.0, 14.0), 10.5);
        contactAo *= contactShadowBlob(p, vec2(34.0, 24.0), 8.2);
        contactAo *= contactShadowBlob(p, vec2(-46.0, -24.0), 11.0);
        contactAo *= contactShadowBlob(p, vec2(-15.5, 23.5), 7.8);
        contactAo *= contactShadowBlob(p, vec2(54.0, -40.0), 9.0);
        contactAo *= contactShadowBlob(p, vec2(58.0, 56.0), 8.5);
        contactAo *= contactShadowBlob(p, vec2(-56.0, 54.0), 8.5);
        contactAo *= contactShadowBlob(p, vec2(62.0, -6.0), 7.5);
        contactAo *= contactShadowBlob(p, vec2(-10.0, 11.0), 2.4);
        contactAo *= contactShadowBlob(p, vec2(14.0, 10.0), 3.0);
        moonAlbedo *= contactAo;

        // Storytelling Rover twin tire ruts spanning Outpost, Spawn, East, NE, SE, NW/W/SW cratered plains
        float trackMask = 0.0;
        trackMask = max(trackMask, roverTrackSegment(p, vec2(24.0, 14.0), vec2(14.0, 10.0), 2.0, 8.5));
        trackMask = max(trackMask, roverTrackSegment(p, vec2(26.0, 11.0), vec2(44.0, -22.0), 1.5, 3.0));
        trackMask = max(trackMask, roverTrackSegment(p, vec2(44.0, -22.0), vec2(54.0, -40.0), 1.5, 3.5));
        trackMask = max(trackMask, roverTrackSegment(p, vec2(44.0, -22.0), vec2(62.0, -6.0), 1.5, 3.0));
        trackMask = max(trackMask, roverTrackSegment(p, vec2(34.0, 24.0), vec2(58.0, 56.0), 2.0, 4.0));
        trackMask = max(trackMask, roverTrackSegment(p, vec2(-46.0, -24.0), vec2(-68.0, -52.0), 2.0, 4.0));
        trackMask = max(trackMask, roverTrackSegment(p, vec2(-52.0, -22.0), vec2(-88.0, -4.0), 2.0, 4.0));
        trackMask = max(trackMask, roverTrackSegment(p, vec2(-19.0, 26.0), vec2(-56.0, 54.0), 2.0, 4.0));
        moonAlbedo = mix(moonAlbedo, craterFloorCol * 0.65, clamp(trackMask, 0.0, 1.0) * 0.82);

        // Subtle recessed tectonic fault glow ONLY deep inside the Gravity Rift canyon (z < -34)
        vec2 riftStart = vec2(-10.0, -34.0);
        vec2 riftEnd = vec2(-44.0, -145.0);
        vec2 rDir = normalize(riftEnd - riftStart);
        vec2 rPerp = vec2(-rDir.y, rDir.x);
        float rAlong = dot(p - riftStart, rDir);
        float rCross = dot(p - riftStart, rPerp) + fbm2(p * 0.07) * 5.2;
        float riftBand = (1.0 - smoothstep(0.0, 8.0, abs(rCross))) * smoothstep(0.0, 16.0, rAlong) * (1.0 - smoothstep(88.0, 130.0, rAlong));
        float fissureNoise = 1.0 - abs(noise2(p * 0.48 + vec2(fbm2(p * 0.14) * 2.2)) * 2.0 - 1.0);
        float fissureVein = pow(clamp(fissureNoise, 0.0, 1.0), 38.0) * riftBand;

        // 4. Matte Oren-Nayar / Lommel-Seeliger Regolith Lighting (roughness 0.88-0.96, zero glossy blue sheen!)
        vec3 sunDir = normalize(uSunDirection);
        vec3 bhDir = normalize(uBlackHoleDirection);
        vec3 plDir = normalize(uPlanetDirection);

        float castShadow = getShadowMask();
        // Crater rim self-shadowing from low-angle accretion key
        vec3 craterN = normalize(vec3(-craterGrad.x * 2.4, 1.0, -craterGrad.y * 2.4));
        float craterSelfShadow = smoothstep(-0.08, 0.34, dot(craterN, bhDir));
        float keyVisibility = mix(0.28, 1.0, castShadow * craterSelfShadow);

        float bhDiff = max(dot(N, bhDir), 0.0);
        float sunDiff = max(dot(N, sunDir), 0.0);
        float plDiff = max(dot(N, plDir), 0.0);
        float ndv = max(dot(N, V), 0.0);

        // True lunar regolith roughness (0.90-0.96): Lommel-Seeliger backscatter + matte diffuse (NO glossy Fresnel)
        float regolithRough = 0.90 + 0.06 * dustFbm;
        float lommelSeeliger = (bhDiff / max(bhDiff + ndv * 0.55, 0.22)) * smoothstep(0.0, 0.15, bhDiff);
        float matteBhTerm = mix(bhDiff, lommelSeeliger * 0.85, regolithRough * 0.45);
        float oppositionSurge = pow(max(dot(V, bhDir), 0.0), 4.0) * 0.12 * keyVisibility;

        // Cool slate-indigo starlight fill in shadow craters + warm golden-amber accretion key (zero glossy cyan chrome!)
        vec3 ambientStarlight = vec3(0.068, 0.078, 0.112) * (0.58 + 0.42 * clamp(N.y, 0.0, 1.0));
        vec3 bhKeyLight = vec3(1.36, 0.76, 0.32) * matteBhTerm * 0.94 * keyVisibility;
        vec3 sunFillLight = vec3(0.96, 0.70, 0.38) * sunDiff * 0.30 * mix(0.28, 1.0, castShadow);
        vec3 spaceBounceFill = vec3(0.072, 0.098, 0.148) * (plDiff * 0.30 + 0.15);

        vec3 col = moonAlbedo * (ambientStarlight + bhKeyLight + sunFillLight + spaceBounceFill + oppositionSurge);

        // Subtle dry mineral grain glint strictly on sunlit slopes
        col += vec3(0.86, 0.78, 0.68) * regolithSparkle * (0.04 + 0.14 * bhDiff * keyVisibility);

        // Atmospheric cosmic dust & nebula haze over distant caldera mountain slopes (r > 135m)
        float calderaAtmos = smoothstep(135.0, 290.0, dist);
        float bhHazeWarm = pow(max(dot(normalize(p), normalize(vec2(-46.0, -182.0))), 0.0), 2.5);
        vec3 atmosHazeCol = mix(vec3(0.018, 0.028, 0.058), vec3(0.055, 0.036, 0.045), bhHazeWarm * 0.55);
        col = mix(col, atmosHazeCol, calderaAtmos * 0.56);

        // Subtle molten hairline glow strictly in deep Gravity Rift canyon
        vec3 riftCol = mix(vec3(0.95, 0.30, 0.05), vec3(1.25, 0.65, 0.18), smoothstep(0.65, 0.96, fissureNoise));
        col += riftCol * fissureVein * (0.38 + uBassEnergy * 0.45);

        // Subtle localized quantum ground tint immediately around Stargate plinth (1.5, -17.5)
        float gateDist = length(p - vec2(1.5, -17.5));
        float gateAura = exp(-pow(max(gateDist - 6.2, 0.0) * 0.28, 2.0)) * smoothstep(3.5, 6.0, gateDist);
        col += vec3(0.08, 0.42, 0.68) * gateAura * (0.12 + uBassEnergy * 0.12);

        // Signature Event: Expanding luminous shockwave ring sweeping from beneath the Black Hole (-46, -182)
        if (uShockwavePhase > 0.001 && uShockwavePhase < 0.999) {
          float swRadius = uShockwavePhase * 340.0;
          float bhGroundDist = length(p - vec2(-46.0, -182.0));
          float swBand = exp(-pow((bhGroundDist - swRadius) * 0.16, 2.0));
          float swFade = (1.0 - uShockwavePhase) * smoothstep(0.0, 0.06, uShockwavePhase);
          vec3 swCol = mix(vec3(1.45, 0.62, 0.16), vec3(0.45, 0.88, 1.35), smoothstep(0.0, 0.8, uShockwavePhase));
          col += swCol * swBand * swFade * 1.65;
        }

        // Seamless 360-degree horizon dust/nebula fade behind the outer caldera mountain rim
        float horizonBlend = smoothstep(295.0, 420.0, dist);
        col = mix(col, vec3(0.010, 0.020, 0.052), horizonBlend);

        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }
    `,
    fog: true
  });
}

/**
 * Creates a fog-aware translucent iridescent crystalline monolith material
 * with multi-celestial specular highlights, sky reflections, and glowing edges.
 */
export function createCrystalMonolithMaterial(): THREE.ShaderMaterial {
  const custom = {
    uTime: { value: 0.0 },
    uSunDirection: { value: new THREE.Vector3(48, 34, -95).normalize() },
    uBlackHoleDirection: { value: new THREE.Vector3(-28, 30, -88).normalize() },
    uPlanetDirection: { value: new THREE.Vector3(-32, 31, 106).normalize() },
    uBassEnergy: { value: 0.0 }
  };
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, custom]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vLocalY;
      #ifdef USE_INSTANCING_COLOR
      varying vec3 vInstanceColor;
      #endif

      void main() {
        vLocalY = position.y;
        #ifdef USE_INSTANCING_COLOR
        vInstanceColor = instanceColor;
        #endif

        vec4 localPos = vec4(position, 1.0);
        #ifdef USE_INSTANCING
        vec4 worldPos = instanceMatrix * localPos;
        vWorldNormal = normalize((instanceMatrix * vec4(normal, 0.0)).xyz);
        #else
        vec4 worldPos = modelMatrix * localPos;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        #endif

        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uSunDirection;
      uniform vec3 uBlackHoleDirection;
      uniform vec3 uPlanetDirection;
      uniform float uBassEnergy;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vLocalY;
      #ifdef USE_INSTANCING_COLOR
      varying vec3 vInstanceColor;
      #endif

      ${GLSL_NOISE_3D}

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 R = reflect(-V, N);

        #ifdef USE_INSTANCING_COLOR
        vec3 tint = vInstanceColor;
        #else
        vec3 tint = vec3(0.24, 0.68, 0.88);
        #endif

        float ndv = max(dot(N, V), 0.0);
        float fresnel = pow(max(1.0 - ndv, 0.0001), 3.2);

        // Multi-celestial subtle basalt specular glints
        vec3 sunH = normalize(normalize(uSunDirection) + V);
        vec3 bhH = normalize(normalize(uBlackHoleDirection) + V);
        vec3 plH = normalize(normalize(uPlanetDirection) + V);

        float sunSpec = pow(max(dot(N, sunH), 0.0001), 28.0);
        float bhSpec = pow(max(dot(N, bhH), 0.0001), 24.0);
        float plSpec = pow(max(dot(N, plH), 0.0001), 24.0);

        float sunDiff = max(dot(N, normalize(uSunDirection)), 0.0);
        float bhDiff = max(dot(N, normalize(uBlackHoleDirection)), 0.0);
        float plDiff = max(dot(N, normalize(uPlanetDirection)), 0.0);

        // Weathered dark charcoal basalt columns with subtle recessed glowing mineral seams (zero chalk-white cones!)
        float grain = fbm3(vWorldPos * 1.8);
        vec3 basaltBase = vec3(0.026, 0.030, 0.042) * (0.76 + 0.48 * grain);
        float seamWave = 1.0 - abs(noise3(vWorldPos * vec3(1.4, 2.8, 1.4)) * 2.0 - 1.0);
        float jointRing = 1.0 - abs(sin(vLocalY * 3.8 + grain * 1.6));
        float recessedSeam = pow(clamp(seamWave, 0.0, 1.0), 28.0) * (1.0 - smoothstep(-0.4, 2.2, vLocalY))
                           + pow(clamp(jointRing, 0.0, 1.0), 22.0) * 0.45;
        float pulse = 0.78 + 0.22 * sin(uTime * 1.4 + vWorldPos.x * 0.3 + vWorldPos.z * 0.3);

        vec3 coreColor = basaltBase * (0.55 + sunDiff * 0.85 + bhDiff * 1.15 + plDiff * 0.65);
        coreColor += vec3(0.06, 0.09, 0.16) * fresnel * 0.42;
        coreColor += vec3(0.95, 0.56, 0.24) * sunSpec * 0.22;
        coreColor += vec3(0.85, 0.46, 0.18) * bhSpec * 0.24;
        coreColor += vec3(0.18, 0.58, 0.84) * plSpec * 0.20;
        coreColor += tint * recessedSeam * pulse * (0.48 + uBassEnergy * 0.28);

        gl_FragColor = vec4(coreColor, 1.0);
        #include <fog_fragment>
      }
    `,
    transparent: false,
    depthWrite: true,
    fog: true
  });
}

/**
 * Creates a rich iridescent swirling deep teal-violet wormhole shader for the Quantum Stargate
 * aperture, filling the portal interior with depth, vortex curtains, and luminescent energy arcs.
 */
export function createPortalAbyssalVortexMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uBassEnergy: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      ${GLSL_NOISE_2D}

      void main() {
        // Crisp multi-layered gravitational distortion & liquid-caustic event horizon vortex
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndv = abs(dot(N, V));

        float ang = atan(p.y, p.x);
        float flow = uTime * 1.15;
        float safeR = max(r, 0.025);
        float logR = log(safeR);

        // 1. Ray-bent cosmic throat: gravitational distortion bending background starlight & nebula streaks
        float bend = 0.24 / (safeR + 0.16);
        vec2 lensedUv = p * (1.0 + bend * 0.85) + vec2(cos(ang + bend * 2.4), sin(ang + bend * 2.4)) * (0.04 * (1.0 - r));
        float starCell = floor(lensedUv.x * 26.0) * 19.7 + floor(lensedUv.y * 26.0) * 43.3;
        vec2 starGrid = fract(lensedUv * 26.0) - 0.5;
        float starRnd = fract(sin(starCell) * 43758.5453);
        float warpedStar = step(0.935, starRnd) * pow(1.0 - smoothstep(0.02, 0.24, length(starGrid)), 3.2);

        // 2. Crisp concentric liquid-quicksilver caustic ripples + sharp sheared plasma filaments (zero blurry blobs!)
        float fbmWarp = fbm2(vec2(r * 4.2 - flow * 0.32, ang * 2.0 + logR * 1.4));
        float wave1 = 1.0 - abs(sin(r * 34.0 - flow * 3.1 + fbmWarp * 2.8));
        float wave2 = 1.0 - abs(cos(r * 58.0 + flow * 2.4 - fbmWarp * 3.4));
        float causticSharp = pow(clamp(wave1, 0.0, 1.0), 5.0) * 0.68 + pow(clamp(wave2, 0.0, 1.0), 7.0) * 0.52;

        float filamentNoise = fbm2(vec2(cos(ang * 2.0 + logR * 3.2 - flow * 0.45) * (2.6 + r * 3.0),
                                        sin(ang * 2.0 + logR * 3.2 - flow * 0.45) * (2.6 + r * 3.0)));
        float arcRidge = 1.0 - abs(fbm2(vec2(ang * 3.0 + logR * 5.2 + flow * 0.9, r * 6.5 - flow * 0.7)) * 2.0 - 1.0);
        float energyArc = pow(clamp(arcRidge, 0.0, 1.0), 4.2);

        // Deep obsidian-sapphire singularity throat -> electric cyan-teal caustic rings -> warm accretion rim glint
        float coreThroat = smoothstep(0.08, 0.72, r);
        float innerEinstein = exp(-pow((r - 0.30 + (fbmWarp - 0.5) * 0.03) * 18.0, 2.0));
        float outerContainment = exp(-pow((r - 0.92) * 20.0, 2.0));
        float rimBand = smoothstep(0.68, 0.96, r) * (1.0 - smoothstep(0.97, 1.0, r));

        vec3 deepVoid = vec3(0.005, 0.010, 0.028);
        vec3 abyssIndigo = vec3(0.035, 0.085, 0.240);
        vec3 deepTeal = vec3(0.025, 0.340, 0.480);
        vec3 electricCyan = vec3(0.24, 0.88, 1.08);
        vec3 quicksilverWhite = vec3(0.84, 0.96, 1.18);
        vec3 amberLensing = vec3(1.05, 0.62, 0.24);

        vec3 bodyCol = mix(deepVoid, abyssIndigo, coreThroat * (0.45 + 0.55 * filamentNoise));
        bodyCol = mix(bodyCol, deepTeal, smoothstep(0.32, 0.88, r) * (0.35 + 0.65 * filamentNoise));
        bodyCol += electricCyan * (causticSharp * (0.38 + 0.62 * coreThroat) + energyArc * 0.52);
        bodyCol += quicksilverWhite * (innerEinstein * 0.55 + pow(causticSharp, 2.0) * 0.45 + warpedStar * 0.85 * (1.0 - r * 0.5));
        bodyCol += mix(electricCyan, amberLensing, 0.35 + 0.35 * sin(ang * 2.0 + flow)) * (outerContainment * 0.85 + rimBand * 0.38);

        // Subtle Fresnel grazing shimmer across the liquid event horizon surface
        float fresnel = pow(max(1.0 - ndv, 0.0001), 2.4);
        bodyCol += vec3(0.18, 0.68, 0.95) * fresnel * 0.28;

        float alpha = clamp(0.88 + 0.10 * causticSharp + outerContainment * 0.10, 0.0, 0.98) * (1.0 - smoothstep(0.97, 1.0, r));
        gl_FragColor = vec4(bodyCol * (1.0 + uBassEnergy * 0.28), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending
  });
}

/**
 * Creates a soft Fresnel-faded, edge-dissolved volumetric light shaft shader so
 * beams never show hard cylinder or cone outlines against dark space.
 */
export function createSoftVolumetricShaftMaterial(
  coreColorHex = '#38bdf8',
  tipColorHex = '#fde68a',
  baseOpacity = 0.22
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uBassEnergy: { value: 0.0 },
      uCoreColor: { value: new THREE.Color(coreColorHex) },
      uTipColor: { value: new THREE.Color(tipColorHex) },
      uOpacity: { value: baseOpacity }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      uniform vec3 uCoreColor;
      uniform vec3 uTipColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;

      ${GLSL_NOISE_2D}

      void main() {
        float h = vUv.y;
        float baseFade = smoothstep(0.0, 0.24, h);
        float tipFade = pow(max(1.0 - smoothstep(0.12, 1.0, h), 0.0001), 2.5);
        // High-exponent silhouette feathering eliminates all hard geometric cone edges
        float ndv = abs(dot(normalize(vWorldNormal), normalize(vViewDir)));
        float edgeDissolve = pow(smoothstep(0.18, 0.94, ndv), 2.8);

        float wisp = 0.62 + 0.38 * fbm2(vec2(vUv.x * 6.0, h * 4.5 - uTime * 0.45));
        float dPulse = fract(h * 2.2 - uTime * 0.32) - 0.5;
        float pulse = 0.74 + 0.26 * exp(-(dPulse * dPulse) * 24.0);

        vec3 col = mix(uCoreColor, uTipColor, smoothstep(0.15, 0.85, h) * 0.42);
        float alpha = baseFade * tipFade * edgeDissolve * wisp * pulse * uOpacity * (1.0 + uBassEnergy * 0.20);
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide
  });
}

/**
 * Generates brushed aerospace titanium/panel seam PBR maps for lunar outpost,
 * stargate armor hull, and spawn observation deck walkways.
 */
export function createAerospaceTitaniumPbrTextures(
  renderer?: THREE.WebGLRenderer,
  size = 256
): BasaltPbrTextureSet {
  const albedo = new Uint8Array(size * size * 4);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const ao = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Brushed horizontal metal streaks + machined panel seam grid
      const brush = tileFbmJS(u, v * 4.0, 16, 3, 2111);
      const grain = tileNoiseJS(u, v, 64, 2237);
      const seamX = Math.min(Math.abs((u * 4) % 1), 1 - Math.abs((u * 4) % 1));
      const seamY = Math.min(Math.abs((v * 4) % 1), 1 - Math.abs((v * 4) % 1));
      const seam = Math.max(smoothstepJS(0.032, 0.0, seamX), smoothstepJS(0.032, 0.0, seamY));

      const baseTone = 178 + (brush - 0.5) * 32 + (grain - 0.5) * 14;
      const colVal = clampByte(lerpJS(baseTone, 78, seam * 0.82));
      const pIdx = y * size + x;
      const cIdx = pIdx * 4;
      albedo[cIdx] = colVal;
      albedo[cIdx + 1] = clampByte(colVal * 1.02);
      albedo[cIdx + 2] = clampByte(colVal * 1.06);
      albedo[cIdx + 3] = 255;

      height[pIdx] = clamp01(lerpJS(0.58 + (brush - 0.5) * 0.14, 0.15, seam));
      rough[pIdx] = clamp01(lerpJS(0.38 + brush * 0.14, 0.78, seam));
      ao[pIdx] = clamp01(lerpJS(0.94, 0.36, seam));
    }
  }

  const initTex = (tex: THREE.DataTexture, isColor: boolean) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    if (renderer && typeof (renderer as unknown as { initTexture?: (t: THREE.Texture) => void }).initTexture === 'function') {
      try {
        (renderer as unknown as { initTexture: (t: THREE.Texture) => void }).initTexture(tex);
      } catch {
        // Ignore in headless mock
      }
    }
    return tex;
  };

  const normalData = new Uint8Array(size * size * 4);
  const mask = size - 1;
  const sampleH = (sx: number, sy: number) => height[(sy & mask) * size + (sx & mask)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dX = (sampleH(x + 1, y - 1) + 2 * sampleH(x + 1, y) + sampleH(x + 1, y + 1)) -
                 (sampleH(x - 1, y - 1) + 2 * sampleH(x - 1, y) + sampleH(x - 1, y + 1));
      const dY = (sampleH(x - 1, y + 1) + 2 * sampleH(x, y + 1) + sampleH(x + 1, y + 1)) -
                 (sampleH(x - 1, y - 1) + 2 * sampleH(x, y - 1) + sampleH(x + 1, y - 1));
      let nx = -dX * 2.4;
      let ny = -dY * 2.4;
      let nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;
      const idx = (y * size + x) * 4;
      normalData[idx] = clampByte((nx * 0.5 + 0.5) * 255);
      normalData[idx + 1] = clampByte((ny * 0.5 + 0.5) * 255);
      normalData[idx + 2] = clampByte((nz * 0.5 + 0.5) * 255);
      normalData[idx + 3] = 255;
    }
  }

  const toGray = (arr: Float32Array) => {
    const d = new Uint8Array(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      const b = clampByte(arr[i] * 255);
      d[i * 4] = b;
      d[i * 4 + 1] = b;
      d[i * 4 + 2] = b;
      d[i * 4 + 3] = 255;
    }
    return initTex(new THREE.DataTexture(d, size, size, THREE.RGBAFormat), false);
  };

  return {
    map: initTex(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat), true),
    normalMap: initTex(new THREE.DataTexture(normalData, size, size, THREE.RGBAFormat), false),
    roughnessMap: toGray(rough),
    aoMap: toGray(ao)
  };
}

/**
 * Creates a woven ripstop fabric banner material with a procedural mission emblem
 * (Gargantua horizon ring + orbital chevron) and vertex-animated cloth ripple pinned at uv.x = 0.
 */
export function createRipplingMissionBannerMaterial(renderer?: THREE.WebGLRenderer): {
  material: THREE.ShaderMaterial;
  texture: THREE.DataTexture;
} {
  const w = 256;
  const h = 160;
  const data = new Uint8Array(w * h * 4);

  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1);

      // Woven ripstop crosshatch micro-texture
      const weave = ((x % 4 === 0) || (y % 4 === 0)) ? 0.88 : 1.04;
      const weft = 0.95 + 0.10 * Math.sin(x * 1.57 + y * 0.78);

      // Base ballistic slate-navy cloth with stitched silver hem & gold mission stripes
      let r = 24;
      let g = 42;
      let b = 78;

      // Subtle horizon stripes
      const stripe = Math.abs(v - 0.24) < 0.032 || Math.abs(v - 0.76) < 0.032;
      if (stripe) {
        r = 168;
        g = 184;
        b = 212;
      }
      if (Math.abs(v - 0.5) < 0.015 && u > 0.14 && u < 0.86) {
        r = 216;
        g = 152;
        b = 58;
      }

      // Stitched border trim
      const isBorder = u < 0.045 || u > 0.965 || v < 0.06 || v > 0.94;
      if (isBorder) {
        r = 148;
        g = 164;
        b = 188;
      }

      // Center Gargantua mission insignia (gold accretion ellipse + dark singularity core)
      const dx = (u - 0.50) * 1.6;
      const dy = v - 0.50;
      const rad = Math.hypot(dx, dy);
      const ring = Math.exp(-Math.pow((rad - 0.18) * 32.0, 2.0));
      const core = smoothstepJS(0.12, 0.09, rad);
      const slash = Math.exp(-Math.pow((dy - dx * 0.25) * 42.0, 2.0)) * smoothstepJS(0.34, 0.16, rad);
      if (core > 0.05) {
        r = lerpJS(r, 8, core);
        g = lerpJS(g, 12, core);
        b = lerpJS(b, 24, core);
      }
      const emblemGold = clamp01(ring + slash * 0.9);
      if (emblemGold > 0.02) {
        r = lerpJS(r, 238, emblemGold);
        g = lerpJS(g, 174, emblemGold);
        b = lerpJS(b, 72, emblemGold);
      }

      const idx = (y * w + x) * 4;
      data[idx] = clampByte(r * weave * weft);
      data[idx + 1] = clampByte(g * weave * weft);
      data[idx + 2] = clampByte(b * weave * weft);
      data[idx + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  if (renderer && typeof (renderer as unknown as { initTexture?: (t: THREE.Texture) => void }).initTexture === 'function') {
    try {
      (renderer as unknown as { initTexture: (t: THREE.Texture) => void }).initTexture(texture);
    } catch {
      // Ignore in headless mock
    }
  }

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uBannerMap: { value: texture },
      uLightDir: { value: new THREE.Vector3(-0.32, 0.22, -0.92).normalize() }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        float pin = smoothstep(0.02, 0.95, uv.x);
        float w1 = sin(uv.x * 8.6 - uTime * 2.9 + uv.y * 2.2);
        float w2 = cos(uv.x * 14.2 - uTime * 4.1 - uv.y * 3.5);
        float disp = (w1 * 0.11 + w2 * 0.036) * pin;
        float dDispDx = (cos(uv.x * 8.6 - uTime * 2.9 + uv.y * 2.2) * 0.95 -
                         sin(uv.x * 14.2 - uTime * 4.1 - uv.y * 3.5) * 0.51) * pin;

        vec3 pos = position;
        pos.z += disp;
        // Slight gravity drape along outer tip
        pos.y -= 0.042 * pin * pin;

        vec3 bentNormal = normalize(vec3(-dDispDx * 0.45, 0.0, 1.0));
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * bentNormal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uBannerMap;
      uniform vec3 uLightDir;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vec3 tex = texture2D(uBannerMap, vUv).rgb;
        vec3 N = normalize(vWorldNormal);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uLightDir);

        float diff = max(dot(N, L), 0.0);
        float wrap = max(0.0, (dot(N, L) + 0.35) / 1.35);
        // Subtle woven nylon fabric backlit translucency from Gargantua accretion glow
        float backTranslucency = pow(max(dot(-V, L), 0.0), 2.5) * 0.36;
        float edgeRim = pow(max(1.0 - abs(dot(N, V)), 0.0001), 3.0) * 0.16;

        vec3 keyCol = vec3(1.25, 0.74, 0.32) * (diff * 0.72 + wrap * 0.28 + backTranslucency);
        vec3 skyFill = vec3(0.14, 0.24, 0.46) * 0.42;
        vec3 col = tex * (keyCol + skyFill) + tex * vec3(0.42, 0.72, 1.0) * edgeRim;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide
  });

  return { material, texture };
}

/**
 * Creates a physically plausible dark volcanic obsidian glass & frozen dark liquid basalt
 * crater-mirror material reflecting the warm Gargantua accretion disk and cool cyan Stargate/nebula,
 * supporting both standard Meshes and InstancedMeshes (zero bright white flower-ripple decals!).
 */
export function createObsidianCraterMirrorMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uBassEnergy: { value: 0.0 },
      uBlackHoleCenter: { value: new THREE.Vector3(-46, 50, -182) },
      uPortalCenter: { value: new THREE.Vector3(1.5, 8.6, -17.5) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 localPos = vec4(position, 1.0);
        #ifdef USE_INSTANCING
        vec4 wp = modelMatrix * instanceMatrix * localPos;
        #else
        vec4 wp = modelMatrix * localPos;
        #endif
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      uniform vec3 uBlackHoleCenter;
      uniform vec3 uPortalCenter;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      ${GLSL_NOISE_2D}

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        // Organic shoreline feathering so obsidian glass pools blend naturally into crater dust
        float shoreNoise = fbm2(vWorldPos.xz * 0.42) * 0.22;
        float edgeMask = 1.0 - smoothstep(0.62 - shoreNoise, 0.98, r);
        if (edgeMask < 0.01) discard;

        // Subtle conchoidal obsidian ripple & wind-micro-wave normal perturbation
        vec2 np = vWorldPos.xz * 0.72;
        float h0 = fbm2(np + vec2(uTime * 0.03, -uTime * 0.02));
        float hx = fbm2(np + vec2(0.08, 0.0) + vec2(uTime * 0.03, -uTime * 0.02));
        float hz = fbm2(np + vec2(0.0, 0.08) + vec2(uTime * 0.03, -uTime * 0.02));
        vec3 N = normalize(vec3((h0 - hx) * 1.4, 1.0, (h0 - hz) * 1.4));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 R = reflect(-V, N);

        float ndv = max(dot(N, V), 0.0);
        float fresnel = 0.06 + 0.94 * pow(max(1.0 - ndv, 0.0001), 4.0);

        // Specular reflection of the warm amber Gargantua accretion disk & cool cyan Stargate aperture
        vec3 toBh = normalize(uBlackHoleCenter - vWorldPos);
        vec3 toPortal = normalize(uPortalCenter - vWorldPos);
        float bhSpec = pow(max(dot(R, toBh), 0.0), 18.0);
        float bhBroad = pow(max(dot(R, toBh), 0.0), 4.5);
        float portalDist = length(uPortalCenter.xz - vWorldPos.xz);
        float portalProx = exp(-portalDist * 0.042);
        float portalSpec = pow(max(dot(R, toPortal), 0.0), 14.0) * portalProx;

        // Deep volcanic obsidian glass base + subtle nebula sky bounce
        vec3 obsidianBase = vec3(0.012, 0.015, 0.024);
        vec3 skyRefl = vec3(0.028, 0.044, 0.088) * fresnel;
        vec3 accretionRefl = vec3(1.08, 0.50, 0.16) * (bhSpec * 0.65 + bhBroad * 0.18) * (0.55 + 0.45 * fresnel);
        vec3 portalRefl = vec3(0.18, 0.72, 0.98) * (portalSpec * 0.58 + 0.08 * portalProx) * (1.0 + uBassEnergy * 0.18);

        vec3 col = obsidianBase + skyRefl + accretionRefl + portalRefl;
        float alpha = clamp(edgeMask * (0.82 + 0.16 * fresnel), 0.0, 0.96);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending
  });
}

