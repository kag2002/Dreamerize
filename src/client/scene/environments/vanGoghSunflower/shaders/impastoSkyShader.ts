import * as THREE from 'three';

export interface ImpastoSkyUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uWindSpeed: THREE.IUniform<number>;
  uTimeOfDay: THREE.IUniform<number>;
  uImpastoIntensity: THREE.IUniform<number>;
  uSunDirection: THREE.IUniform<THREE.Vector3>;
}

/**
 * Swirling Van Gogh Impasto Sky Dome Shader:
 * Rich, luminous Cadmium Yellow & Chrome Gold horizon rising into dramatic
 * Cobalt-Turquoise, Verdigris Mint, and Ochre spiral vortices overhead.
 * Zero washed-out beige haze; all smoothstep(a, b, x) strictly enforce a < b.
 */
export function createImpastoSkyMaterial(): THREE.ShaderMaterial {
  const uniforms: ImpastoSkyUniforms = {
    uTime: { value: 0 },
    uWindSpeed: { value: 1.0 },
    uTimeOfDay: { value: 0.38 },
    uImpastoIntensity: { value: 1.0 },
    uSunDirection: { value: new THREE.Vector3(-0.34, 0.145, -0.93).normalize() },
  };

  return new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uWindSpeed;
      uniform float uTimeOfDay;
      uniform float uImpastoIntensity;
      uniform vec3 uSunDirection;

      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2D(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float val = 0.0;
        float amp = 0.52;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          val += amp * noise2D(p);
          p = rot * p * 2.04 + vec2(1.7, 9.2);
          amp *= 0.5;
        }
        return val;
      }

      void getSkyPalette(
        float tod,
        out vec3 upperSwirlBase,
        out vec3 midYellow,
        out vec3 horizonGold,
        out vec3 swirlMint,
        out vec3 swirlCobalt,
        out vec3 swirlOchre,
        out vec3 sunCol
      ) {
        // Morning (0.0): Luminous cerulean-teal & fresh lemon-cream swirls
        vec3 mUpper = vec3(0.24, 0.52, 0.68);
        vec3 mMid = vec3(0.92, 0.86, 0.42);
        vec3 mHoriz = vec3(0.96, 0.78, 0.30);
        vec3 mMint = vec3(0.54, 0.80, 0.78);
        vec3 mCobalt = vec3(0.18, 0.42, 0.66);
        vec3 mOchre = vec3(0.82, 0.56, 0.18);
        vec3 mSun = vec3(1.0, 0.96, 0.78);

        // Golden Hour (0.38): Rich Van Gogh Cadmium Yellow sky + Deep Verdigris-Cobalt & Ochre vortices!
        vec3 gUpper = vec3(0.24, 0.50, 0.58);      // Rich Provençal cobalt-verdigris zenith (dramatic Look-Up Awe!)
        vec3 gMid = vec3(0.96, 0.76, 0.16);        // Saturated blazing Cadmium Yellow
        vec3 gHoriz = vec3(0.92, 0.58, 0.10);      // Deep Chrome Gold / Warm Amber horizon
        vec3 gMint = vec3(0.36, 0.70, 0.66);       // Bold Van Gogh Verdigris / Turquoise swirl ribbons
        vec3 gCobalt = vec3(0.14, 0.36, 0.56);     // Deep Prussian-Cobalt vortex eddies
        vec3 gOchre = vec3(0.76, 0.42, 0.08);      // Burnt Ochre brushstroke energy
        vec3 gSun = vec3(1.0, 0.95, 0.70);         // Creamy luminous sun orb

        // Burning Ochre Sunset (0.68): Fiery vermilion-gold & deep indigo-teal swirls
        vec3 sUpper = vec3(0.16, 0.28, 0.46);
        vec3 sMid = vec3(0.94, 0.52, 0.14);
        vec3 sHoriz = vec3(0.88, 0.32, 0.10);
        vec3 sMint = vec3(0.32, 0.54, 0.58);
        vec3 sCobalt = vec3(0.10, 0.22, 0.42);
        vec3 sOchre = vec3(0.76, 0.26, 0.08);
        vec3 sSun = vec3(1.0, 0.84, 0.46);

        // Starry Twilight (1.0): Swirling Prussian cobalt, luminous teal eddies & golden stars
        vec3 nUpper = vec3(0.04, 0.09, 0.24);
        vec3 nMid = vec3(0.09, 0.20, 0.42);
        vec3 nHoriz = vec3(0.18, 0.32, 0.42);
        vec3 nMint = vec3(0.26, 0.54, 0.64);
        vec3 nCobalt = vec3(0.05, 0.14, 0.34);
        vec3 nOchre = vec3(0.68, 0.54, 0.18);
        vec3 nSun = vec3(0.99, 0.88, 0.48);

        float w1 = smoothstep(0.0, 0.38, tod);
        float w2 = smoothstep(0.38, 0.68, tod);
        float w3 = smoothstep(0.68, 1.0, tod);

        upperSwirlBase = mix(mix(mix(mUpper, gUpper, w1), sUpper, w2), nUpper, w3);
        midYellow = mix(mix(mix(mMid, gMid, w1), sMid, w2), nMid, w3);
        horizonGold = mix(mix(mix(mHoriz, gHoriz, w1), sHoriz, w2), nHoriz, w3);
        swirlMint = mix(mix(mix(mMint, gMint, w1), sMint, w2), nMint, w3);
        swirlCobalt = mix(mix(mix(mCobalt, gCobalt, w1), sCobalt, w2), nCobalt, w3);
        swirlOchre = mix(mix(mix(mOchre, gOchre, w1), sOchre, w2), nOchre, w3);
        sunCol = mix(mix(mix(mSun, gSun, w1), sSun, w2), nSun, w3);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float elev = clamp(dir.y, -0.25, 1.0);
        float skyH = clamp(dir.y, 0.0, 1.0);

        vec3 upperSwirlBase, midYellow, horizonGold, swirlMint, swirlCobalt, swirlOchre, sunCol;
        getSkyPalette(uTimeOfDay, upperSwirlBase, midYellow, horizonGold, swirlMint, swirlCobalt, swirlOchre, sunCol);

        // Rich golden horizon -> cadmium mid sky -> dramatic cobalt-verdigris upper dome
        float hMid = smoothstep(0.0, 0.22, skyH);
        float hTop = smoothstep(0.24, 0.66, skyH);
        vec3 sky = mix(horizonGold, midYellow, hMid);
        sky = mix(sky, upperSwirlBase, hTop);

        float azimuth = atan(dir.z, dir.x);
        float drift = uTime * (0.018 + 0.025 * uWindSpeed);
        vec2 domeUV = vec2(azimuth * 2.4 + drift, skyH * 4.8);

        // 1. Bold horizontal sweeping impasto strokes across the golden lower/mid sky
        float horizWave = sin(domeUV.x * 2.4 + fbm(domeUV * 1.4) * 2.8) * 0.14;
        vec2 bandUV = vec2(domeUV.x * 3.8, (domeUV.y + horizWave) * 14.0);
        float bandStroke = noise2D(bandUV);
        float fineStroke = noise2D(vec2(domeUV.x * 11.0, (domeUV.y + horizWave) * 32.0));
        float lowerBandMask = 1.0 - smoothstep(0.22, 0.46, skyH);

        vec3 paleLemon = mix(midYellow, vec3(1.0, 0.94, 0.62), 0.55);
        sky = mix(sky, swirlOchre, smoothstep(0.52, 0.86, bandStroke) * lowerBandMask * 0.42 * uImpastoIntensity);
        sky = mix(sky, paleLemon, smoothstep(0.50, 0.82, fineStroke) * lowerBandMask * 0.46 * uImpastoIntensity);

        // 2. Dramatic Van Gogh Spiral Vortices across the upper sky (5 distributed eddies for 360° Look-Up Awe!)
        vec2 swirlCenter1 = vec2(-1.62 + drift * 0.4, 1.75);
        vec2 swirlCenter2 = vec2(-2.15 + drift * 0.3, 2.25);
        vec2 swirlCenter3 = vec2(1.25 + drift * 0.35, 1.95);
        vec2 swirlCenter4 = vec2(3.85 + drift * 0.28, 2.35);

        vec2 pSwirl = domeUV;
        for (int k = 0; k < 4; k++) {
          vec2 c = k == 0 ? swirlCenter1 : (k == 1 ? swirlCenter2 : (k == 2 ? swirlCenter3 : swirlCenter4));
          vec2 d = pSwirl - c;
          d.x = mod(d.x + 7.5398, 15.0796) - 7.5398;
          float r = length(d);
          float twist = exp(-r * 1.45) * 3.1;
          float cs = cos(twist);
          float sn = sin(twist);
          d = mat2(cs, -sn, sn, cs) * d;
          pSwirl = c + d;
        }

        vec2 warp = vec2(
          fbm(pSwirl * 1.35 + vec2(drift * 0.5, 0.0)),
          fbm(pSwirl * 1.35 + vec2(5.2, -drift * 0.35))
        );
        vec2 q = pSwirl + (warp - 0.5) * 1.75;
        float ribbon = fbm(q * vec2(2.2, 3.8));
        float bristle = noise2D(q * vec2(18.0, 42.0));

        float upperSwirlMask = smoothstep(0.16, 0.38, skyH);
        float mintMask = smoothstep(0.36, 0.68, ribbon + (bristle - 0.5) * 0.28) * upperSwirlMask;
        float cobaltMask = smoothstep(0.56, 0.84, (1.0 - ribbon) * 0.75 + bristle * 0.3) * smoothstep(0.26, 0.56, skyH);
        float creamArc = smoothstep(0.58, 0.86, ribbon * 0.7 + bristle * 0.45) * upperSwirlMask;
        float ochreArc = smoothstep(0.60, 0.88, 1.0 - ribbon + (bristle - 0.5) * 0.28) * smoothstep(0.20, 0.48, skyH);

        sky = mix(sky, swirlMint, mintMask * (0.72 + 0.18 * uImpastoIntensity));
        sky = mix(sky, swirlCobalt, cobaltMask * 0.62 * uImpastoIntensity);
        sky = mix(sky, paleLemon, creamArc * 0.58 * uImpastoIntensity);
        sky = mix(sky, swirlOchre, ochreArc * 0.44 * uImpastoIntensity);

        // Tactile oil-paint brushstroke ridge contrast across entire dome
        float canvasBrush = (noise2D(q * vec2(28.0, 62.0)) - 0.5) * 0.18 * uImpastoIntensity;
        sky += sky * canvasBrush;

        // 3. Iconic Large Creamy Pale-Yellow Sun Orb with Concentric Van Gogh Impasto Rings
        vec3 sunDir = normalize(uSunDirection);
        float sunDot = dot(dir, sunDir);
        float sunAngle = acos(clamp(sunDot, -1.0, 1.0));
        float sunVisible = 1.0 - smoothstep(0.76, 0.94, uTimeOfDay);

        float sunDisc = 1.0 - smoothstep(0.060, 0.076, sunAngle);
        float innerGlow = exp(-sunAngle * 7.2);
        float outerGlow = exp(-sunAngle * 2.6);
        float ringWave = 0.5 + 0.5 * sin(sunAngle * 46.0 - uTime * 0.65);

        sky += sunCol * (outerGlow * 0.30 + innerGlow * (0.48 + 0.18 * ringWave * uImpastoIntensity)) * sunVisible;
        sky = mix(sky, vec3(1.0, 0.98, 0.82), sunDisc * sunVisible);

        // 4. Starry Twilight crescent moon & concentric golden Van Gogh stars
        float nightFactor = smoothstep(0.68, 0.95, uTimeOfDay);
        if (nightFactor > 0.001) {
          vec3 moonDir = normalize(vec3(-0.34, 0.34, -0.88));
          float moonAngle = acos(clamp(dot(dir, moonDir), -1.0, 1.0));
          float moonHalo = exp(-moonAngle * 6.2) * (0.72 + 0.28 * sin(moonAngle * 44.0));
          vec3 moonRight = normalize(cross(vec3(0.0, 1.0, 0.0), moonDir));
          vec3 moonUp = cross(moonDir, moonRight);
          vec2 mLocal = vec2(dot(dir, moonRight), dot(dir, moonUp));
          float mBody = 1.0 - smoothstep(0.044, 0.052, length(mLocal));
          float mCut = 1.0 - smoothstep(0.038, 0.045, length(mLocal - vec2(0.018, 0.01)));
          float crescent = clamp(mBody - mCut, 0.0, 1.0);
          sky += vec3(0.99, 0.88, 0.42) * moonHalo * 0.72 * nightFactor;
          sky = mix(sky, vec3(1.0, 0.96, 0.76), crescent * nightFactor);

          vec2 starGrid = domeUV * vec2(2.6, 2.4);
          vec2 cell = floor(starGrid);
          vec2 local = fract(starGrid) - 0.5;
          float rnd = hash21(cell);
          if (rnd > 0.70 && skyH > 0.12) {
            vec2 offset = vec2(hash21(cell + 13.7), hash21(cell + 29.1)) - 0.5;
            float dStar = length(local - offset * 0.45);
            float twinkle = 0.82 + 0.18 * sin(uTime * 2.2 + rnd * 30.0);
            float starCore = 1.0 - smoothstep(0.02, 0.058, dStar);
            float starRing = (1.0 - smoothstep(0.08, 0.18, dStar)) * (0.55 + 0.45 * sin(dStar * 75.0));
            vec3 starCol = mix(vec3(0.99, 0.88, 0.44), vec3(0.84, 0.94, 1.0), hash21(cell + 5.1));
            sky += starCol * (starCore * 1.15 + starRing * 0.48) * twinkle * nightFactor * smoothstep(0.12, 0.28, skyH);
          }
        }

        // Seamless warm golden horizon band
        float horizonGlow = 1.0 - smoothstep(0.0, 0.10, abs(elev));
        sky = mix(sky, horizonGold * 1.05, horizonGlow * 0.30);

        if (elev < 0.0) {
          float below = smoothstep(-0.22, 0.0, elev);
          sky = mix(horizonGold * 0.44, sky, below);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}
