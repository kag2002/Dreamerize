import * as THREE from 'three';

/**
 * GLSL Shaders for "Đêm Hoa Đăng & Đèn Trời" (LanternNightScene)
 * - Pitch-black ink night sky dome with ultra-subtle distant horizon lantern glow
 * - Colorless ink-black mirror water with multi-scale wind ripples & golden lantern shimmer
 * - GPU-animated instanced Sky Lanterns (đèn trời / đèn lồng bay) with internal candle core glow
 * - GPU-mirrored Sky Lantern Water Reflections with ripple distortion & vertical elongation
 * - GPU-animated Floating Lotus Water Lanterns (đèn hoa đăng) with subsurface petal translucency
 * - Concentric expanding water ripple rings catching warm candlelight around each hoa đăng
 * - Drifting warm ember sparks rising through the dark night
 */

export function createLanternInkSkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uHorizonGlow: { value: 0.24 }
    },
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
      uniform float uBassEnergy;
      uniform float uHorizonGlow;
      varying vec3 vWorldDir;

      void main() {
        vec3 d = normalize(vWorldDir);
        // Pitch-black ink void everywhere above and below
        vec3 inkBlack = vec3(0.002, 0.002, 0.004);

        // Extremely subtle, narrow warm amber haze right along the distant lantern-release horizon
        // (keeps upper sky 100% pitch-black like ink while echoing the reference photo's distant glow)
        float h = abs(d.y);
        float horizonBand = exp(-h * 26.0) * smoothstep(0.0, 0.04, d.y + 0.02);
        float pulse = 0.92 + 0.08 * sin(uTime * 0.7 + d.x * 3.0) + uBassEnergy * 0.08;
        vec3 warmHaze = vec3(0.28, 0.10, 0.02) * horizonBand * uHorizonGlow * pulse;

        vec3 col = inkBlack + warmHaze;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false
  });
}

export function createLanternMirrorWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uMidEnergy: { value: 0 },
      uRippleStrength: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uMidEnergy;
      uniform float uRippleStrength;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float dist = length(p - cameraPosition.xz);

        // Multi-directional gentle night water ripples + fine capillary micro-waves
        float w1 = sin(p.x * 0.48 + uTime * 0.85 + noise2(p * 0.14) * 3.0);
        float w2 = sin(p.y * 0.62 - uTime * 0.68 + p.x * 0.22);
        float w3 = sin((p.x - p.y) * 0.85 + uTime * 1.12);
        float cap = sin(p.x * 2.1 - uTime * 1.65 + p.y * 1.3) * 0.5 + sin(p.y * 2.6 + uTime * 1.35) * 0.5;
        float ripple = (w1 * 0.40 + w2 * 0.30 + w3 * 0.18 + cap * 0.12) * uRippleStrength;

        // Water normal perturbed by subtle ripples
        vec3 N = normalize(vec3(
          (cos(p.x * 0.48 + uTime * 0.85) * 0.042 + cos(p.x * 2.1 - uTime * 1.65) * 0.014) * uRippleStrength,
          1.0,
          (cos(p.y * 0.62 - uTime * 0.68) * 0.042 + cos(p.y * 2.6 + uTime * 1.35) * 0.014) * uRippleStrength
        ));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(max(0.0, 1.0 - max(dot(N, V), 0.0)), 4.0);

        // Colorless pitch-black water matching the ink-black sky
        vec3 baseCol = vec3(0.002, 0.002, 0.004);

        // Soft warm ambient reflection shimmer from the sea of sky lanterns overhead
        float shimmerWave = pow(max(0.0, ripple * 0.5 + 0.5), 4.2);
        float capGlint = pow(max(0.0, cap * 0.5 + 0.5), 8.0) * 0.45;
        float horizonBoost = smoothstep(8.0, 110.0, dist);
        // Forward festival shore reflection band (-z direction) echoing reference photo's glowing horizon water
        float forwardBand = smoothstep(10.0, -58.0, p.y) * exp(-abs(p.x) * 0.016);
        float audioPulse = 1.0 + uBassEnergy * 0.18 + uMidEnergy * 0.12;
        vec3 lanternGlint = vec3(1.0, 0.54, 0.14) * (shimmerWave + capGlint) * (0.048 + 0.12 * fresnel + 0.08 * forwardBand) * (0.45 + 0.55 * horizonBoost) * audioPulse;

        // Gentle radial falloff so outer edge dissolves invisibly into pitch-black fog
        float fade = exp(-dist * 0.0055);
        vec3 col = mix(baseCol, baseCol + lanternGlint, fade);

        // Semi-transparent so the crisp rippled 3D mirrored lantern reflections underneath shine through!
        float alpha = mix(0.32, 0.70, fresnel * 0.62 + (1.0 - fade) * 0.38);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false
  });
}

/**
 * Sky Lantern Material (used for both rising 3D sky lanterns AND their rippled water reflections).
 * When `isReflection = true`, flips Y below the water plane and applies organic water-ripple
 * horizontal shimmer + vertical stretch + distance attenuation.
 */
export function createSkyLanternMaterial(isReflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uMidEnergy: { value: 0 },
      uWindStrength: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aBasePos;   // xyz = base anchor, w = vertical travel range
      attribute vec4 aParams;    // x = phase, y = riseSpeed, z = swayRadius, w = scale
      attribute float aTint;     // 0..1 warm palette variation (gold -> amber -> copper)

      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uWindStrength;

      varying vec3 vLocalPos;
      varying vec3 vNormalDir;
      varying float vFlicker;
      varying float vTint;
      varying float vAltitude;
      varying float vDist;

      void main() {
        float phase = aParams.x;
        float speed = aParams.y;
        float swayR = aParams.z * uWindStrength;
        float sc = aParams.w;
        float travelH = max(18.0, aBasePos.w);

        // Seamless vertical cycling from near-horizon up into the pitch-black sky
        float rawY = aBasePos.y + uTime * speed;
        float cycY = mod(rawY, travelH) + 2.4;

        // Gentle helical breeze sway
        float tSway = uTime * 0.42 + phase;
        float dx = sin(tSway) * swayR + cos(tSway * 0.61 + phase) * swayR * 0.45;
        float dz = cos(tSway * 0.83 + phase * 1.3) * swayR;

        vec3 centerWorld = vec3(aBasePos.x + dx, cycY, aBasePos.z + dz);

        // Gentle tilt with breeze
        float tiltX = sin(tSway * 1.15) * 0.11 * uWindStrength;
        float tiltZ = cos(tSway * 0.95) * 0.11 * uWindStrength;
        vec3 lp = position * sc;
        float cx = cos(tiltX); float sx = sin(tiltX);
        float cz = cos(tiltZ); float sz = sin(tiltZ);
        vec3 tilted = vec3(
          lp.x * cz - lp.y * sz,
          lp.x * sz + lp.y * cz,
          lp.z
        );
        tilted = vec3(
          tilted.x,
          tilted.y * cx - tilted.z * sx,
          tilted.y * sx + tilted.z * cx
        );

        vec3 worldPos = centerWorld + tilted;

        ${isReflection ? `
        // Mirror across water surface y = 0 with gentle vertical stretch & water ripple wobble
        worldPos.y = -worldPos.y;
        float depthBelow = abs(worldPos.y);
        float waveA = sin(worldPos.z * 0.55 + uTime * 2.1 + phase * 3.0);
        float waveB = cos(worldPos.x * 0.48 - uTime * 1.65 + depthBelow * 0.25);
        float wobble = (waveA * 0.6 + waveB * 0.4) * (0.12 + min(depthBelow * 0.038, 1.35));
        worldPos.x += wobble;
        worldPos.z += waveB * (0.08 + min(depthBelow * 0.02, 0.65));
        // Slight vertical elongation of reflected light on rippled water
        worldPos.y *= 1.06 + 0.05 * sin(uTime * 1.9 + phase);
        ` : ''}

        vLocalPos = position;
        vNormalDir = normalize(normal);
        vFlicker = 0.88 + 0.12 * sin(uTime * 4.8 + phase * 9.0) + 0.06 * sin(uTime * 11.3 + phase * 17.0) + uBassEnergy * 0.18;
        vTint = aTint;
        vAltitude = cycY;
        vDist = length(worldPos - cameraPosition);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uMidEnergy;
      varying vec3 vLocalPos;
      varying vec3 vNormalDir;
      varying float vFlicker;
      varying float vTint;
      varying float vAltitude;
      varying float vDist;

      void main() {
        // Normalize vertical coordinate of lantern body (-0.55 bottom mouth .. +0.55 top dome)
        float h = clamp((vLocalPos.y + 0.55) / 1.1, 0.0, 1.0);

        // Internal flame sits near lower third (h ~ 0.18) -> blazing incandescent white-gold core
        float coreDelta = (h - 0.16) * 2.9;
        float coreGlow = exp(-(coreDelta * coreDelta));
        float upperShade = smoothstep(0.95, 0.25, h);

        // Subtle vertical paper-rib pleats
        float angle = atan(vLocalPos.z, vLocalPos.x);
        float ribs = 0.92 + 0.08 * cos(angle * 8.0);

        // Dark copper-brass rim right at the bottom mouth opening
        float rimBand = smoothstep(0.055, 0.015, h);

        // Rich warm palette: incandescent ivory-gold core -> honey amber -> deep tangerine-copper
        vec3 coreCol = vec3(1.55, 1.18, 0.62);
        vec3 midCol = mix(vec3(1.18, 0.58, 0.12), vec3(1.28, 0.72, 0.18), vTint);
        vec3 topCol = mix(vec3(0.58, 0.16, 0.03), vec3(0.75, 0.26, 0.05), vTint);

        vec3 paperCol = mix(topCol, midCol, upperShade);
        paperCol = mix(paperCol, coreCol, coreGlow * 0.85);
        paperCol *= ribs * (vFlicker + uMidEnergy * 0.10);

        // Darken bottom brass burner ring slightly for authentic silhouette contrast
        paperCol = mix(paperCol, vec3(0.18, 0.08, 0.03), rimBand * 0.72);

        // Gentle atmospheric distance attenuation in the ink void
        float distFade = exp(-vDist * 0.0048);

        ${isReflection ? `
        // Reflected lanterns fade naturally with altitude above water and ripple dispersion
        float altFade = exp(-vAltitude * 0.028);
        float reflIntensity = 0.62 * altFade * distFade;
        vec3 finalCol = paperCol * reflIntensity;
        float alpha = clamp(reflIntensity * 1.15, 0.0, 0.85);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(finalCol, alpha);
        ` : `
        // Smooth fade-in right at spawn altitude and fade-out high in the ink sky
        float spawnFade = smoothstep(2.4, 5.5, vAltitude);
        float topFade = smoothstep(98.0, 74.0, vAltitude);
        float vis = spawnFade * topFade * distFade;
        gl_FragColor = vec4(paperCol * vis, 1.0);
        `}
      }
    `,
    transparent: isReflection,
    depthWrite: !isReflection,
    blending: isReflection ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Floating Lotus Water Lantern ("Đèn Hoa Đăng") Material.
 * Renders glowing multi-petal lotus lanterns drifting smoothly on the pitch-black water,
 * plus an optional mirrored underwater glow pass (`isReflection = true`).
 */
export function createHoaDangMaterial(isReflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uMidEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aBasePos;   // x, z anchor, y = orbit radius, w = drift speed
      attribute vec4 aParams;    // x = phase, y = scale, z = petalTint (0=gold,0.5=lotus-pink,1=ivory), w = rotY

      uniform float uTime;

      varying vec3 vLocalPos;
      varying float vTint;
      varying float vFlicker;
      varying float vDist;

      void main() {
        float phase = aParams.x;
        float sc = aParams.y;
        float orbitR = aBasePos.y;
        float driftSpd = aBasePos.w;

        // Gentle circular & meandering water current drift
        float ang = uTime * driftSpd + phase;
        float wx = aBasePos.x + cos(ang) * orbitR;
        float wz = aBasePos.z + sin(ang * 0.82 + phase) * orbitR;

        // Gentle bobbing & rocking on micro-waves
        float bob = sin(uTime * 1.55 + phase * 5.0 + wx * 0.25) * 0.025;
        float rockX = sin(uTime * 1.25 + phase * 3.1) * 0.065;
        float rockZ = cos(uTime * 1.10 + phase * 2.7) * 0.065;

        // Rotate lantern around Y + wave rock
        float ry = aParams.w + uTime * 0.08 * (mod(phase * 10.0, 2.0) - 1.0);
        vec3 lp = position * sc;
        // Live candle flame tongue dance for the central flame tip (r < 0.09, y > 0.16)
        if (position.y > 0.16 && length(position.xz) < 0.09) {
          float tipF = clamp((position.y - 0.16) / 0.16, 0.0, 1.0);
          lp.x += sin(uTime * 9.5 + phase * 17.0) * 0.014 * tipF * sc;
          lp.z += cos(uTime * 8.2 + phase * 13.0) * 0.012 * tipF * sc;
          lp.y += sin(uTime * 11.4 + phase * 19.0) * 0.016 * tipF * sc;
        }
        float cry = cos(ry); float sry = sin(ry);
        vec3 rot = vec3(lp.x * cry - lp.z * sry, lp.y, lp.x * sry + lp.z * cry);
        rot.y += rot.x * rockX + rot.z * rockZ;

        vec3 worldPos = vec3(wx, 0.03 + bob, wz) + rot;

        ${isReflection ? `
        worldPos.y = -worldPos.y - 0.03;
        float rip = sin(uTime * 2.4 + phase * 6.0 + worldPos.x * 1.2) * 0.055;
        worldPos.x += rip;
        worldPos.z += cos(uTime * 2.1 + phase * 5.0) * 0.04;
        ` : ''}

        vLocalPos = position;
        vTint = aParams.z;
        vFlicker = 0.90 + 0.10 * sin(uTime * 6.2 + phase * 11.0);
        vDist = length(worldPos - cameraPosition);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBassEnergy;
      uniform float uMidEnergy;

      varying vec3 vLocalPos;
      varying float vTint;
      varying float vFlicker;
      varying float vDist;

      void main() {
        float r = length(vLocalPos.xz);
        float h = vLocalPos.y;

        // Central candle flame (r < 0.08, h > 0.16)
        float isFlame = smoothstep(0.11, 0.03, r) * smoothstep(0.12, 0.24, h);
        // Inner glowing candle cup
        float coreGlow = exp(-r * 3.6);

        // Lotus petal palette: warm amber-gold / lotus rose-gold / warm ivory-saffron
        vec3 lotusGold = vec3(1.15, 0.68, 0.18);
        vec3 lotusRose = vec3(1.18, 0.42, 0.36);
        vec3 lotusIvory = vec3(1.22, 0.88, 0.46);
        vec3 petalCol = vTint < 0.5
          ? mix(lotusGold, lotusRose, vTint * 2.0)
          : mix(lotusRose, lotusIvory, (vTint - 0.5) * 2.0);

        // Subsurface glow strongest near center candle, softer at petal tips
        vec3 col = petalCol * (0.38 + 0.88 * coreGlow) * vFlicker;
        // Dark floating leaf base right at bottom (h < 0.03)
        float isBase = smoothstep(0.04, 0.005, h);
        col = mix(col, vec3(0.04, 0.03, 0.02), isBase * 0.82);

        // Blazing candle flame core
        vec3 flameCol = vec3(1.85, 1.48, 0.78) * (1.0 + uBassEnergy * 0.22 + uMidEnergy * 0.14);
        col = mix(col, flameCol, isFlame);

        float distFade = exp(-vDist * 0.0062);

        ${isReflection ? `
        vec3 reflCol = col * 0.48 * distFade;
        gl_FragColor = vec4(reflCol, 0.52 * distFade);
        ` : `
        gl_FragColor = vec4(col * distFade, 1.0);
        `}
      }
    `,
    transparent: isReflection,
    depthWrite: !isReflection,
    blending: isReflection ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Concentric expanding water ripple rings glowing softly around every floating Hoa Đăng.
 */
export function createHoaDangRippleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aBasePos;   // x, z anchor, y = orbit radius, w = drift speed
      attribute vec4 aParams;    // x = phase, y = scale, z = petalTint, w = rotY

      uniform float uTime;

      varying vec2 vUv;
      varying float vPhase;
      varying float vDist;

      void main() {
        float phase = aParams.x;
        float orbitR = aBasePos.y;
        float driftSpd = aBasePos.w;

        float ang = uTime * driftSpd + phase;
        float wx = aBasePos.x + cos(ang) * orbitR;
        float wz = aBasePos.z + sin(ang * 0.82 + phase) * orbitR;

        // Scale ripple disc proportionally to lantern size
        float discScale = 1.9 + aParams.y * 1.4;
        vec3 worldPos = vec3(wx + position.x * discScale, 0.012, wz + position.z * discScale);

        vUv = uv;
        vPhase = phase;
        vDist = length(worldPos - cameraPosition);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;

      varying vec2 vUv;
      varying float vPhase;
      varying float vDist;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        // 2 concentric expanding ripple rings moving outward from the lantern
        float t1 = fract(uTime * 0.34 + vPhase);
        float t2 = fract(uTime * 0.34 + vPhase + 0.5);

        float d1 = (r - t1) * 18.0;
        float d2 = (r - t2) * 18.0;
        float ring1 = exp(-(d1 * d1)) * (1.0 - t1) * smoothstep(0.06, 0.20, t1);
        float ring2 = exp(-(d2 * d2)) * (1.0 - t2) * smoothstep(0.06, 0.20, t2);

        // Soft warm candlelight pool right under the lotus lantern
        float corePool = exp(-r * r * 11.0) * 0.42;

        float intensity = (ring1 * 0.52 + ring2 * 0.44 + corePool) * (1.0 + uBassEnergy * 0.22);
        float distFade = exp(-vDist * 0.0075);

        vec3 col = vec3(1.15, 0.64, 0.18) * intensity * distFade;
        float alpha = clamp(intensity * distFade * 0.85, 0.0, 0.85);
        if (alpha < 0.008) discard;

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}

/**
 * Rising warm golden ember sparks drifting gently between the sky lanterns.
 */
export function createLanternEmberMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uPixelRatio: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aSize;

      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uPixelRatio;

      varying float vAlpha;

      void main() {
        vec3 pos = position;
        float travelH = 68.0;
        pos.y = mod(pos.y + uTime * aSpeed, travelH) + 0.8;
        pos.x += sin(uTime * 0.55 + aPhase) * 1.4;
        pos.z += cos(uTime * 0.48 + aPhase * 1.7) * 1.4;

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        float dist = max(1.0, -mv.z);
        gl_PointSize = clamp((aSize * uPixelRatio * 95.0) / dist, 1.5, 9.0);

        float twinkle = 0.55 + 0.45 * sin(uTime * 4.5 + aPhase * 13.0);
        float fadeH = smoothstep(0.8, 4.0, pos.y) * smoothstep(68.0, 52.0, pos.y);
        vAlpha = twinkle * fadeH * (0.75 + uBassEnergy * 0.25);

        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float glow = exp(-d * d * 18.0);
        vec3 col = mix(vec3(1.1, 0.48, 0.08), vec3(1.5, 1.15, 0.55), glow);
        gl_FragColor = vec4(col * glow, glow * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}

/**
 * Ornate Brass-Framed Palace Lantern ("Đèn Đồng Khung Chạm & Tua Rua") Material.
 * Distinct metallic bronze-gold crown/ribs with luminous warm amber lantern glass/silk core
 * and a gently swaying silk tassel hanging underneath — plus mirrored rippled water reflection.
 */
export function createBrassLanternMaterial(isReflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uMidEnergy: { value: 0 },
      uWindStrength: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aBasePos;   // xyz = anchor, w = vertical travel range
      attribute vec4 aParams;    // x = phase, y = riseSpeed, z = swayRadius, w = scale
      attribute float aTint;     // 0..1 warm bronze-gold variation

      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uWindStrength;

      varying vec3 vLocalPos;
      varying float vFlicker;
      varying float vTint;
      varying float vAltitude;
      varying float vDist;

      void main() {
        float phase = aParams.x;
        float speed = aParams.y;
        float swayR = aParams.z * uWindStrength;
        float sc = aParams.w;
        float travelH = max(16.0, aBasePos.w);

        float cycY = mod(aBasePos.y + uTime * speed, travelH) + 3.0;
        float tSway = uTime * 0.38 + phase;
        float dx = sin(tSway) * swayR;
        float dz = cos(tSway * 0.78 + phase * 1.4) * swayR;

        // Gentle tassel pendulum swing for vertices below y = -0.46
        vec3 lp = position * sc;
        if (position.y < -0.46) {
          float tasselFactor = (-0.46 - position.y) / 0.42;
          lp.x += sin(uTime * 2.1 + phase * 5.0) * 0.10 * tasselFactor * sc * uWindStrength;
          lp.z += cos(uTime * 1.7 + phase * 4.0) * 0.08 * tasselFactor * sc * uWindStrength;
        }

        // Subtle rotation around Y so brass frame facets catch the eye
        float ry = uTime * 0.18 + phase;
        float cry = cos(ry); float sry = sin(ry);
        vec3 rot = vec3(lp.x * cry - lp.z * sry, lp.y, lp.x * sry + lp.z * cry);

        vec3 worldPos = vec3(aBasePos.x + dx, cycY, aBasePos.z + dz) + rot;

        ${isReflection ? `
        worldPos.y = -worldPos.y;
        float depthBelow = abs(worldPos.y);
        float waveA = sin(worldPos.z * 0.58 + uTime * 2.25 + phase * 2.5);
        float waveB = cos(worldPos.x * 0.50 - uTime * 1.75 + depthBelow * 0.24);
        worldPos.x += (waveA * 0.62 + waveB * 0.38) * (0.14 + min(depthBelow * 0.04, 1.4));
        worldPos.z += waveB * (0.09 + min(depthBelow * 0.022, 0.7));
        worldPos.y *= 1.07 + 0.05 * sin(uTime * 2.0 + phase);
        ` : ''}

        vLocalPos = position;
        vFlicker = 0.90 + 0.10 * sin(uTime * 5.2 + phase * 8.0) + uBassEnergy * 0.16;
        vTint = aTint;
        vAltitude = cycY;
        vDist = length(worldPos - cameraPosition);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uMidEnergy;
      varying vec3 vLocalPos;
      varying float vFlicker;
      varying float vTint;
      varying float vAltitude;
      varying float vDist;

      void main() {
        float y = vLocalPos.y;
        float ang = atan(vLocalPos.z, vLocalPos.x);

        // Identify ornate brass crown caps (y > 0.44 or y in [-0.46..-0.36]) & 6 vertical brass ribs
        float isTopCap = smoothstep(0.42, 0.47, y);
        float isBotCap = smoothstep(-0.34, -0.39, y) * smoothstep(-0.50, -0.45, y);
        float isTassel = smoothstep(-0.46, -0.52, y);
        float ribLine = smoothstep(0.92, 0.985, abs(cos(ang * 3.0)));
        float isBrass = clamp(isTopCap + isBotCap + ribLine * (1.0 - isTassel) * 0.85, 0.0, 1.0);

        // Luminous warm amber-gold core inside the brass lattice
        float h = clamp((y + 0.38) / 0.82, 0.0, 1.0);
        float coreDelta = (h - 0.38) * 2.5;
        float core = exp(-(coreDelta * coreDelta));
        vec3 coreCol = vec3(1.65, 1.25, 0.65);
        vec3 silkCol = mix(vec3(1.25, 0.56, 0.10), vec3(1.38, 0.78, 0.22), vTint);
        vec3 glowCol = mix(silkCol, coreCol, core * 0.82) * (vFlicker + uMidEnergy * 0.12);

        // Burnished antique bronze/brass metallic frame catching inner candlelight
        vec3 brassCol = vec3(0.42, 0.24, 0.08) * (0.75 + 0.65 * core);
        // Deep crimson-gold silk tassel hanging below
        vec3 tasselCol = vec3(0.55, 0.12, 0.06) * (0.65 + 0.35 * vFlicker);

        vec3 col = mix(glowCol, brassCol, isBrass);
        col = mix(col, tasselCol, isTassel);

        float distFade = exp(-vDist * 0.0046);

        ${isReflection ? `
        float altFade = exp(-vAltitude * 0.026);
        float reflIntensity = 0.64 * altFade * distFade;
        float alpha = clamp(reflIntensity * 1.15, 0.0, 0.86);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * reflIntensity, alpha);
        ` : `
        float spawnFade = smoothstep(3.0, 6.0, vAltitude);
        float topFade = smoothstep(82.0, 60.0, vAltitude);
        gl_FragColor = vec4(col * spawnFade * topFade * distFade, 1.0);
        `}
      }
    `,
    transparent: isReflection,
    depthWrite: !isReflection,
    blending: isReflection ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Swaying Hanging Brass-and-Silk Lantern Material for the Moon Bridge, Water Pavilion & Pier.
 * Supports both direct lanterns and mirrored rippled water reflections (`isReflection = true`).
 */
export function createHangingLanternMaterial(isReflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uMidEnergy: { value: 0 },
      uWindStrength: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aAnchor;   // xyz = suspension point, w = phase
      attribute vec2 aSizeTint; // x = scale, y = warm tint (0=amber, 1=crimson-gold)

      uniform float uTime;
      uniform float uWindStrength;

      varying vec3 vLocalPos;
      varying float vFlicker;
      varying float vTint;
      varying float vDist;
      varying float vHeight;

      void main() {
        float phase = aAnchor.w;
        float sc = aSizeTint.x;

        // Pendulum sway around top suspension point (local y = +0.45)
        float swayA = sin(uTime * 1.45 + phase * 3.7) * 0.12 * uWindStrength;
        float swayB = cos(uTime * 1.15 + phase * 2.9) * 0.08 * uWindStrength;

        vec3 p = position * sc;
        float pivotY = 0.45 * sc;
        vec3 rel = vec3(p.x, p.y - pivotY, p.z);
        float ca = cos(swayA); float sa = sin(swayA);
        float cb = cos(swayB); float sb = sin(swayB);
        vec3 swung = vec3(
          rel.x * ca - rel.y * sa,
          rel.x * sa + rel.y * ca,
          rel.z
        );
        swung = vec3(
          swung.x,
          swung.y * cb - swung.z * sb,
          swung.y * sb + swung.z * cb
        );
        vec3 worldPos = aAnchor.xyz + vec3(swung.x, swung.y, swung.z);

        ${isReflection ? `
        worldPos.y = -worldPos.y;
        float depth = abs(worldPos.y);
        float ripX = sin(worldPos.z * 0.72 + uTime * 2.3 + phase * 4.0);
        float ripZ = cos(worldPos.x * 0.65 - uTime * 1.85 + depth * 0.35);
        worldPos.x += ripX * (0.09 + min(depth * 0.035, 0.75));
        worldPos.z += ripZ * (0.06 + min(depth * 0.02, 0.45));
        worldPos.y *= 1.08 + 0.04 * sin(uTime * 2.1 + phase);
        ` : ''}

        vLocalPos = position;
        vFlicker = 0.90 + 0.10 * sin(uTime * 5.6 + phase * 11.0);
        vTint = aSizeTint.y;
        vDist = length(worldPos - cameraPosition);
        vHeight = max(0.2, aAnchor.y);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBassEnergy;
      uniform float uMidEnergy;

      varying vec3 vLocalPos;
      varying float vFlicker;
      varying float vTint;
      varying float vDist;
      varying float vHeight;

      void main() {
        float y = vLocalPos.y;
        float isCap = smoothstep(0.32, 0.38, abs(y));
        float isTassel = smoothstep(-0.38, -0.46, y);

        float core = exp(-y * y * 9.0);
        vec3 coreCol = vec3(1.65, 1.24, 0.62);
        vec3 bodyCol = mix(vec3(1.22, 0.54, 0.10), vec3(1.18, 0.28, 0.10), vTint);
        vec3 col = mix(bodyCol, coreCol, core * 0.75) * (vFlicker + uBassEnergy * 0.16 + uMidEnergy * 0.10);

        // Dark bronze end-caps & crimson-gold tassel
        col = mix(col, vec3(0.26, 0.15, 0.05), isCap * 0.85);
        col = mix(col, vec3(0.55, 0.12, 0.06), isTassel * 0.90);

        float distFade = exp(-vDist * 0.0052);

        ${isReflection ? `
        float altFade = exp(-vHeight * 0.055);
        float alpha = clamp(0.62 * altFade * distFade, 0.0, 0.82);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * 0.56 * altFade * distFade, alpha);
        ` : `
        gl_FragColor = vec4(col * distFade, 1.0);
        `}
      }
    `,
    transparent: isReflection,
    depthWrite: !isReflection,
    blending: isReflection ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Dynamic V-Shaped Water Ripple Wake trailing behind gliding night sampan boats,
 * catching warm golden lantern light on the colorless pitch-black water.
 */
export function createBoatWakeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vDist;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDist = length(wp.xyz - cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      varying vec2 vUv;
      varying float vDist;

      void main() {
        // vUv.x: 0 = stern trail end, 1 = bow front; vUv.y: 0..1 across wake width
        float along = 1.0 - vUv.x; // 0 at bow, 1 at trailing end
        float lateral = abs(vUv.y - 0.5) * 2.0; // 0 center .. 1 outer edge

        // Classic V-shaped Kelvin wake arms widening from bow toward stern
        float armPos = 0.08 + along * 0.72;
        float d1 = (lateral - armPos) * 10.5;
        float d2 = (lateral - armPos * 0.62) * 11.0;
        float arm1 = exp(-(d1 * d1));
        float arm2 = exp(-(d2 * d2)) * 0.65;

        // Animated ripples scrolling backward along the wake
        float waveRipple = 0.55 + 0.45 * sin(along * 26.0 - uTime * 3.2 + lateral * 8.0);
        float longitudinalFade = smoothstep(0.0, 0.14, along) * smoothstep(1.0, 0.25, along);

        float intensity = (arm1 + arm2) * waveRipple * longitudinalFade * (0.48 + uBassEnergy * 0.14);
        float distFade = exp(-vDist * 0.008);

        vec3 col = vec3(1.15, 0.64, 0.18) * intensity * distFade;
        float alpha = clamp(intensity * distFade * 0.85, 0.0, 0.80);
        if (alpha < 0.008) discard;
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
 * Drifting Glowing Lotus Petals floating gently in the night breeze above the mirror-black water.
 */
export function createDriftingPetalMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uWindStrength: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aBasePos;  // xyz = base anchor, w = drift radius
      attribute vec4 aParams;   // x = phase, y = speed, z = scale, w = tint

      uniform float uTime;
      uniform float uWindStrength;

      varying float vTint;
      varying float vAlpha;

      void main() {
        float phase = aParams.x;
        float spd = aParams.y;
        float sc = aParams.z;
        float r = aBasePos.w;

        float t = uTime * spd + phase;
        vec3 center = vec3(
          aBasePos.x + sin(t * 0.7) * r * uWindStrength,
          0.18 + mod(aBasePos.y + sin(t * 0.45 + phase) * 1.4, 5.8),
          aBasePos.z + cos(t * 0.62 + phase) * r * uWindStrength
        );

        // Delicate fluttering tumble
        float rx = t * 1.3;
        float ry = t * 1.7 + phase;
        vec3 p = position * sc;
        float cx = cos(rx); float sx = sin(rx);
        float cy = cos(ry); float sy = sin(ry);
        vec3 rot = vec3(p.x * cy - p.z * sy, p.y, p.x * sy + p.z * cy);
        rot = vec3(rot.x, rot.y * cx - rot.z * sx, rot.y * sx + rot.z * cx);

        vec3 worldPos = center + rot;
        float dist = length(worldPos - cameraPosition);

        vTint = aParams.w;
        vAlpha = (0.55 + 0.45 * sin(t * 2.4 + phase * 5.0)) * exp(-dist * 0.011);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBassEnergy;
      varying float vTint;
      varying float vAlpha;

      void main() {
        vec3 roseGold = vec3(1.18, 0.52, 0.34);
        vec3 amberGold = vec3(1.25, 0.78, 0.28);
        vec3 col = mix(roseGold, amberGold, vTint) * (0.85 + uBassEnergy * 0.18);
        if (vAlpha < 0.01) discard;
        gl_FragColor = vec4(col * vAlpha, vAlpha * 0.78);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Live Animated Horizon Release Lanterns & Rippled Water Reflections (Wave 5).
 * Replaces static horizon meshes with flickering incandescent gold-amber lanterns
 * gently bobbing and lifting along the distant festival bank, plus shimmering water reflections.
 */
export function createHorizonLanternMaterial(isReflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uMidEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aBasePos; // xyz = base world pos, w = phase
      attribute vec2 aScaleTint; // x = scale, y = tint

      uniform float uTime;

      varying vec3 vLocalPos;
      varying float vFlicker;
      varying float vTint;
      varying float vDist;

      void main() {
        float phase = aBasePos.w;
        float sc = aScaleTint.x;

        // Gentle pre-release bobbing and subtle breeze sway
        float bobY = sin(uTime * 0.95 + phase * 3.1) * 0.28 + sin(uTime * 0.42 + phase) * 0.35;
        float swayX = cos(uTime * 0.65 + phase * 2.3) * 0.18;

        vec3 lp = position * sc;
        vec3 worldPos = vec3(aBasePos.x + swayX, aBasePos.y + bobY, aBasePos.z) + lp;

        ${isReflection ? `
        worldPos.y = -worldPos.y * 1.28 - 0.18;
        float depth = abs(worldPos.y);
        float rip = sin(uTime * 2.4 + phase * 5.0 + depth * 0.65) * (0.14 + min(depth * 0.055, 0.85));
        worldPos.x += rip;
        ` : ''}

        vLocalPos = position;
        vFlicker = 0.86 + 0.14 * sin(uTime * 5.4 + phase * 11.0);
        vTint = aScaleTint.y;
        vDist = length(worldPos - cameraPosition);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBassEnergy;
      uniform float uMidEnergy;
      varying vec3 vLocalPos;
      varying float vFlicker;
      varying float vTint;
      varying float vDist;

      void main() {
        float h = clamp((vLocalPos.y + 0.48) / 0.96, 0.0, 1.0);
        float coreDelta = (h - 0.28) * 2.7;
        float core = exp(-(coreDelta * coreDelta));
        vec3 coreCol = vec3(1.65, 1.22, 0.58);
        vec3 outerCol = mix(vec3(1.18, 0.50, 0.08), vec3(1.28, 0.68, 0.16), vTint);
        vec3 col = mix(outerCol, coreCol, core * 0.78) * (vFlicker + uBassEnergy * 0.16 + uMidEnergy * 0.10);

        float distFade = exp(-vDist * 0.0042);

        ${isReflection ? `
        float alpha = clamp(0.56 * distFade, 0.0, 0.75);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * 0.52 * distFade, alpha);
        ` : `
        gl_FragColor = vec4(col * distFade, 0.94);
        `}
      }
    `,
    transparent: true,
    depthWrite: !isReflection,
    blending: isReflection ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Low-altitude warm golden fireflies weaving gently just above the floating hoa đăng.
 */
export function createWaterFireflyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uPixelRatio: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aRadius;
      attribute float aSpeed;

      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uPixelRatio;

      varying float vPulse;

      void main() {
        float t = uTime * aSpeed + aPhase;
        vec3 pos = position;
        pos.x += sin(t) * aRadius;
        pos.z += cos(t * 0.87 + aPhase) * aRadius;
        pos.y += sin(t * 1.45 + aPhase * 2.0) * 0.55;

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        float dist = max(1.0, -mv.z);
        gl_PointSize = clamp((2.4 * uPixelRatio * 85.0) / dist, 1.5, 8.0);

        float blink = pow(max(0.0, 0.5 + 0.5 * sin(uTime * 2.6 + aPhase * 7.0)), 2.2);
        vPulse = blink * (0.8 + uBassEnergy * 0.25) * exp(-dist * 0.012);

        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vPulse;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float glow = exp(-d * d * 20.0);
        vec3 col = mix(vec3(1.05, 0.65, 0.14), vec3(1.6, 1.38, 0.72), glow);
        gl_FragColor = vec4(col * glow * vPulse, glow * vPulse);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}

/**
 * Soft Volumetric Golden-Amber Atmospheric Aura for Hero Brass Sky Lanterns (Wave 6).
 * Renders camera-facing soft Gaussian glow halos around rising lanterns, and when
 * `isReflection = true`, renders vertically elongated shimmering light columns on the mirror water.
 */
export function createLanternAuraMaterial(isReflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uWindStrength: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aBasePos;   // xyz = anchor, w = travelH
      attribute vec4 aParams;    // x = phase, y = riseSpeed, z = swayR, w = scale

      uniform float uTime;
      uniform float uWindStrength;

      varying vec2 vUv;
      varying float vFlicker;
      varying float vAlt;
      varying float vDist;

      void main() {
        float phase = aParams.x;
        float speed = aParams.y;
        float swayR = aParams.z * uWindStrength;
        float sc = aParams.w;
        float travelH = max(16.0, aBasePos.w);

        float cycY = mod(aBasePos.y + uTime * speed, travelH) + 3.0;
        float tSway = uTime * 0.38 + phase;
        vec3 center = vec3(
          aBasePos.x + sin(tSway) * swayR,
          cycY,
          aBasePos.z + cos(tSway * 0.78 + phase * 1.4) * swayR
        );

        ${isReflection ? `
        center.y = -center.y * 1.06;
        center.x += sin(center.z * 0.58 + uTime * 2.25 + phase * 2.5) * (0.14 + min(abs(center.y) * 0.038, 1.3));
        ` : ''}

        // Camera-facing billboard expansion
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float haloW = sc * ${isReflection ? '2.4' : '2.6'};
        float haloH = sc * ${isReflection ? '4.8' : '2.6'};
        vec3 worldPos = center + camRight * (position.x * haloW) + camUp * (position.y * haloH);

        vUv = uv;
        vFlicker = 0.88 + 0.12 * sin(uTime * 4.9 + phase * 8.0);
        vAlt = cycY;
        vDist = length(center - cameraPosition);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBassEnergy;
      varying vec2 vUv;
      varying float vFlicker;
      varying float vAlt;
      varying float vDist;

      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;

        float halo = exp(-r2 * 4.5) * (1.0 - r2);
        vec3 col = mix(vec3(0.95, 0.38, 0.06), vec3(1.35, 0.88, 0.35), exp(-r2 * 6.0));
        float distFade = exp(-vDist * 0.005);

        ${isReflection ? `
        float altFade = exp(-vAlt * 0.032);
        float a = halo * 0.24 * altFade * distFade * (vFlicker + uBassEnergy * 0.16);
        if (a < 0.004) discard;
        gl_FragColor = vec4(col * a, a);
        ` : `
        float spawnFade = smoothstep(3.0, 6.0, vAlt);
        float topFade = smoothstep(82.0, 60.0, vAlt);
        float a = halo * 0.28 * spawnFade * topFade * distFade * (vFlicker + uBassEnergy * 0.16);
        if (a < 0.004) discard;
        gl_FragColor = vec4(col * a, a);
        `}
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Graceful Underwater Golden Koi Silhouettes gliding just beneath the pitch-black mirror water (Wave 7).
 * Features GPU sinusoidal body/tail swim undulation and soft lantern-lit warm dorsal glow.
 */
export function createGoldenKoiMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aOrbit;   // x, z = center, y = radius, w = angular speed
      attribute vec4 aParams;  // x = phase, y = scale, z = depth (-0.18..-0.38), w = tint (0=gold, 1=ivory-orange)

      uniform float uTime;

      varying vec3 vLocalPos;
      varying float vTint;
      varying float vDist;

      void main() {
        float phase = aParams.x;
        float sc = aParams.y;
        float depthY = aParams.z;
        float r = aOrbit.y;
        float spd = aOrbit.w;

        float ang = uTime * spd + phase;
        // Smooth figure-8 / elliptical swim path
        float cx = aOrbit.x + cos(ang) * r;
        float cz = aOrbit.z + sin(ang * 0.85 + phase * 0.5) * r * 0.78;
        float vx = -sin(ang) * r * spd;
        float vz = cos(ang * 0.85 + phase * 0.5) * r * 0.78 * 0.85 * spd;
        float heading = atan(-vz, vx);

        // Sinusoidal fish body & tail wiggle along local -X (head at +X, tail at -X)
        vec3 p = position * sc;
        float tailWeight = clamp((0.35 - position.x) / 0.85, 0.0, 1.0);
        p.z += sin(uTime * 5.8 + phase * 9.0 - position.x * 5.5) * 0.095 * tailWeight * tailWeight * sc;

        float ch = cos(heading); float sh = sin(heading);
        vec3 rot = vec3(p.x * ch - p.z * sh, p.y, p.x * sh + p.z * ch);
        vec3 worldPos = vec3(cx, depthY, cz) + rot;

        vLocalPos = position;
        vTint = aParams.w;
        vDist = length(worldPos - cameraPosition);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBassEnergy;
      varying vec3 vLocalPos;
      varying float vTint;
      varying float vDist;

      void main() {
        // Subtle warm koi sheen catching candlelight from hoa đăng above
        float dorsal = smoothstep(-0.35, 0.35, vLocalPos.x);
        vec3 koiGold = vec3(0.82, 0.42, 0.08);
        vec3 koiIvory = vec3(0.92, 0.58, 0.24);
        vec3 col = mix(koiGold, koiIvory, vTint) * (0.45 + 0.55 * dorsal) * (0.85 + uBassEnergy * 0.16);

        float distFade = exp(-vDist * 0.022);
        float alpha = clamp(0.46 * distFade, 0.0, 0.52);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Sporadic Hairline Water-Drop Ripples blooming organically across open black mirror water (Wave 7).
 */
export function createAmbientDropRippleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aDrop; // x, z = world pos, y = maxRadius, w = phase

      varying vec2 vUv;
      varying float vPhase;
      varying float vDist;

      void main() {
        float rad = aDrop.y;
        vec3 worldPos = vec3(aDrop.x + position.x * rad, 0.014, aDrop.z + position.z * rad);
        vUv = uv;
        vPhase = aDrop.w;
        vDist = length(worldPos - cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      varying vec2 vUv;
      varying float vPhase;
      varying float vDist;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        // Intermittent life cycle (blooms smoothly then pauses silently)
        float cycle = fract(uTime * 0.22 + vPhase);
        float active = smoothstep(0.0, 0.08, cycle) * (1.0 - smoothstep(0.55, 0.78, cycle));
        float expandR = clamp(cycle / 0.75, 0.0, 1.0);

        float d1 = (r - expandR) * 24.0;
        float d2 = (r - max(0.0, expandR - 0.16)) * 26.0;
        float ring1 = exp(-(d1 * d1));
        float ring2 = exp(-(d2 * d2)) * 0.55;
        float intensity = (ring1 + ring2) * active * (1.0 - expandR * 0.75) * (0.42 + uBassEnergy * 0.14);

        float distFade = exp(-vDist * 0.010);
        vec3 col = vec3(1.15, 0.68, 0.22) * intensity * distFade;
        float alpha = clamp(intensity * distFade * 0.8, 0.0, 0.72);
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}

/**
 * High-Altitude Distant Sky Lantern Bokeh River & Deep Mirror Water Reflections (Wave 8).
 * Creates infinite vertical depth of tiny rising golden lanterns vanishing into the ink-black zenith,
 * matching the upper sky and deep reflection river of real night lantern festivals.
 */
export function createDeepSkyLanternMaterial(isReflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uPixelRatio: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSpeed;
      attribute float aSize;
      attribute float aTravelH;

      uniform float uTime;
      uniform float uBassEnergy;
      uniform float uPixelRatio;

      varying float vAlpha;
      varying float vTint;

      void main() {
        vec3 pos = position;
        float cycY = mod(pos.y + uTime * aSpeed, max(45.0, aTravelH)) + 28.0;
        pos.y = cycY;
        pos.x += sin(uTime * 0.28 + aPhase) * 3.5;
        pos.z += cos(uTime * 0.24 + aPhase * 1.4) * 3.5;

        ${isReflection ? `
        pos.y = -pos.y * 1.08;
        pos.x += sin(uTime * 1.9 + aPhase * 4.0 + abs(pos.y) * 0.08) * 1.65;
        ` : ''}

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        float dist = max(1.0, -mv.z);
        gl_PointSize = clamp((aSize * uPixelRatio * 180.0) / dist, 1.8, 10.0);

        float flicker = 0.78 + 0.22 * sin(uTime * 3.8 + aPhase * 9.0) + uBassEnergy * 0.16;
        float topFade = smoothstep(160.0, 115.0, cycY) * smoothstep(28.0, 40.0, cycY);
        vAlpha = flicker * topFade * ${isReflection ? '0.36' : '0.88'};
        vTint = fract(aPhase * 3.17);

        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vTint;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r2 = dot(c, c);
        if (r2 > 0.25) discard;
        // Soft warm bokeh lantern disc with bright core
        float core = exp(-r2 * 24.0);
        float halo = exp(-r2 * 9.0) * 0.55;
        vec3 col = mix(vec3(1.22, 0.54, 0.10), vec3(1.48, 0.92, 0.34), vTint * 0.5 + core * 0.5);
        float a = (core + halo) * vAlpha;
        if (a < 0.008) discard;
        gl_FragColor = vec4(col * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}

/**
 * Ultra-Delicate Warm-Lit Night Surface Mist Ribbons hovering just above the pitch-black water (Wave 8).
 * Purely warm amber-gold backlit wisps (alpha <= 0.14) so the ink-black sky and water remain pristine.
 */
export function createSurfaceMistMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aMistPos; // xyz = center, w = phase
      attribute vec2 aMistSize; // x = width, y = driftSpeed

      uniform float uTime;

      varying vec2 vUv;
      varying float vPhase;
      varying float vDist;

      void main() {
        float phase = aMistPos.w;
        float w = aMistSize.x;
        float spd = aMistSize.y;

        vec3 center = vec3(
          aMistPos.x + sin(uTime * spd + phase) * 3.2,
          aMistPos.y + sin(uTime * 0.35 + phase * 2.0) * 0.08,
          aMistPos.z + cos(uTime * spd * 0.8 + phase) * 2.4
        );

        vec3 worldPos = center + vec3(position.x * w, 0.0, position.z * w * 0.65);
        vUv = uv;
        vPhase = phase;
        vDist = length(worldPos - cameraPosition);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      varying vec2 vUv;
      varying float vPhase;
      varying float vDist;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 > 1.0) discard;

        float wisp = 0.55 + 0.45 * sin(p.x * 3.5 + uTime * 0.35 + vPhase * 5.0) * cos(p.y * 2.8 - uTime * 0.25);
        float soft = exp(-r2 * 3.4) * (1.0 - r2) * wisp;
        float distFade = exp(-vDist * 0.0085);

        vec3 warmMist = vec3(0.75, 0.36, 0.08) * (1.0 + uBassEnergy * 0.14);
        float alpha = clamp(soft * 0.13 * distFade, 0.0, 0.14);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(warmMist * alpha, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Nocturnal Silhouetted Lotus Lily Pads ("Lá Sen Đêm") floating quietly on the mirror-black water (Wave 9).
 * Deep ink-charcoal leaf body with a hairline warm amber candlelight rim along the outer notch edge.
 */
export function createNightLotusPadMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aPadPos;   // x, z = anchor, y = scale, w = phase
      attribute float aRotY;

      uniform float uTime;

      varying vec2 vUv;
      varying float vDist;
      varying float vPhase;

      void main() {
        float sc = aPadPos.y;
        float phase = aPadPos.w;
        float bob = sin(uTime * 1.15 + phase * 5.0) * 0.012;
        float ry = aRotY + sin(uTime * 0.25 + phase) * 0.14;

        vec3 p = position * sc;
        float c = cos(ry); float s = sin(ry);
        vec3 rot = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
        vec3 worldPos = vec3(
          aPadPos.x + sin(uTime * 0.12 + phase) * 0.25,
          0.011 + bob,
          aPadPos.z + cos(uTime * 0.11 + phase) * 0.25
        ) + rot;

        vUv = uv;
        vPhase = phase;
        vDist = length(worldPos - cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      varying vec2 vUv;
      varying float vDist;
      varying float vPhase;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ang = atan(p.y, p.x);

        // Classic circular lotus leaf with a V-shaped notch on one side
        float notch = smoothstep(0.18, 0.34, abs(ang));
        if (r > 0.96 || (r > 0.12 && notch < 0.5)) discard;

        // Subtle dark veins & warm golden candlelight rim catching hoa đăng glow
        float veins = 0.85 + 0.15 * sin(ang * 14.0);
        float rim = smoothstep(0.72, 0.95, r);
        float shimmer = 0.82 + 0.18 * sin(uTime * 2.4 + vPhase * 7.0) + uBassEnergy * 0.14;

        vec3 leafDark = vec3(0.012, 0.016, 0.012) * veins;
        vec3 amberRim = vec3(0.45, 0.22, 0.05) * rim * shimmer;
        float distFade = exp(-vDist * 0.012);

        vec3 col = (leafDark + amberRim) * distFade;
        gl_FragColor = vec4(col, 0.92 * distFade);
      }
    `,
    transparent: true,
    depthWrite: false
  });
}

/**
 * Delicate Curling Warm-Backlit Incense Smoke Plumes rising from the Grand Lotus Altar & Pier (Wave 9).
 */
export function createIncenseSmokeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWindStrength: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aOrigin; // xyz = base emitter pos, w = phase
      attribute vec2 aSmoke;  // x = riseSpeed, y = size

      uniform float uTime;
      uniform float uWindStrength;

      varying vec2 vUv;
      varying float vLife;

      void main() {
        float phase = aOrigin.w;
        float spd = aSmoke.x;
        float sz = aSmoke.y;

        float life = fract(uTime * spd + phase);
        float h = life * 4.2;
        float curlX = sin(life * 5.2 + uTime * 0.9 + phase * 6.0) * (0.18 + life * 0.65) * uWindStrength;
        float curlZ = cos(life * 4.4 + uTime * 0.7 + phase * 5.0) * (0.15 + life * 0.52) * uWindStrength;

        vec3 center = aOrigin.xyz + vec3(curlX, h, curlZ);
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float puff = sz * (0.45 + life * 1.65);
        vec3 worldPos = center + camRight * (position.x * puff) + camUp * (position.y * puff);

        vUv = uv;
        vLife = life;
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying float vLife;

      void main() {
        vec2 c = vUv * 2.0 - 1.0;
        float r2 = dot(c, c);
        if (r2 > 1.0) discard;
        float soft = exp(-r2 * 4.0) * (1.0 - r2);
        float fade = smoothstep(0.0, 0.18, vLife) * smoothstep(1.0, 0.35, vLife);
        vec3 col = mix(vec3(0.85, 0.48, 0.18), vec3(0.35, 0.20, 0.08), vLife);
        float a = soft * fade * 0.22;
        if (a < 0.004) discard;
        gl_FragColor = vec4(col * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Tall Cylindrical Wish-Ribbon Sky Lanterns ("Đèn Trời Kèm Dải Ước Nguyện") Material (Wave 10).
 * Features a glowing calligraphy-paper cylinder with a fluttering golden-crimson wish streamer
 * below y = -0.52, plus rippled vertical water reflection when `isReflection = true`.
 */
export function createWishRibbonLanternMaterial(isReflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 },
      uMidEnergy: { value: 0 },
      uWindStrength: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aBasePos;   // xyz = anchor, w = travelH
      attribute vec4 aParams;    // x = phase, y = riseSpeed, z = swayR, w = scale
      attribute float aTint;

      uniform float uTime;
      uniform float uWindStrength;

      varying vec3 vLocalPos;
      varying float vFlicker;
      varying float vTint;
      varying float vAlt;
      varying float vDist;

      void main() {
        float phase = aParams.x;
        float speed = aParams.y;
        float swayR = aParams.z * uWindStrength;
        float sc = aParams.w;
        float travelH = max(20.0, aBasePos.w);

        float cycY = mod(aBasePos.y + uTime * speed, travelH) + 3.2;
        float tSway = uTime * 0.36 + phase;
        vec3 center = vec3(
          aBasePos.x + sin(tSway) * swayR,
          cycY,
          aBasePos.z + cos(tSway * 0.8 + phase) * swayR
        );

        vec3 lp = position * sc;
        // Fluttering wish-ribbon streamer hanging below y = -0.52
        if (position.y < -0.52) {
          float ribT = clamp((-0.52 - position.y) / 0.85, 0.0, 1.0);
          lp.x += sin(uTime * 3.4 + phase * 6.0 - ribT * 3.2) * 0.22 * ribT * sc * uWindStrength;
          lp.z += cos(uTime * 2.8 + phase * 5.0 - ribT * 2.8) * 0.14 * ribT * sc * uWindStrength;
        }

        vec3 worldPos = center + lp;

        ${isReflection ? `
        worldPos.y = -worldPos.y;
        float d = abs(worldPos.y);
        worldPos.x += sin(worldPos.z * 0.56 + uTime * 2.2 + phase * 3.0) * (0.14 + min(d * 0.04, 1.35));
        worldPos.y *= 1.07 + 0.04 * sin(uTime * 1.9 + phase);
        ` : ''}

        vLocalPos = position;
        vFlicker = 0.89 + 0.11 * sin(uTime * 5.1 + phase * 9.0);
        vTint = aTint;
        vAlt = cycY;
        vDist = length(worldPos - cameraPosition);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBassEnergy;
      uniform float uMidEnergy;
      varying vec3 vLocalPos;
      varying float vFlicker;
      varying float vTint;
      varying float vAlt;
      varying float vDist;

      void main() {
        float y = vLocalPos.y;
        float isRibbon = smoothstep(-0.50, -0.56, y);

        // Tall luminous lantern paper gradient
        float h = clamp((y + 0.52) / 1.16, 0.0, 1.0);
        float coreDelta = (h - 0.24) * 2.6;
        float core = exp(-(coreDelta * coreDelta));
        vec3 coreCol = vec3(1.62, 1.24, 0.64);
        vec3 paperCol = mix(vec3(1.22, 0.55, 0.12), vec3(1.32, 0.72, 0.22), vTint);
        vec3 lanternCol = mix(paperCol, coreCol, core * 0.80) * (vFlicker + uBassEnergy * 0.16 + uMidEnergy * 0.10);

        // Warm crimson-gold wish ribbon streamer catching inner lantern light
        vec3 ribbonCol = mix(vec3(0.72, 0.16, 0.06), vec3(0.95, 0.45, 0.12), vTint) * (0.7 + 0.3 * vFlicker);
        vec3 col = mix(lanternCol, ribbonCol, isRibbon);

        float distFade = exp(-vDist * 0.0046);

        ${isReflection ? `
        float altFade = exp(-vAlt * 0.026);
        float alpha = clamp(0.60 * altFade * distFade, 0.0, 0.82);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * 0.58 * altFade * distFade, alpha);
        ` : `
        float spawnFade = smoothstep(3.2, 6.2, vAlt);
        float topFade = smoothstep(86.0, 62.0, vAlt);
        gl_FragColor = vec4(col * spawnFade * topFade * distFade, 1.0);
        `}
      }
    `,
    transparent: isReflection,
    depthWrite: !isReflection,
    blending: isReflection ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Undulating Vertical Golden Shimmer Columns across the Colorless Mirror-Black Water (Wave 11).
 * Recreates the broken liquid-gold reflection bands seen in real night lantern festival photos.
 */
export function createShimmerColumnMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aColSpec; // x, z = center, y = length, w = phase
      attribute vec2 aColWidth; // x = width, y = intensity

      varying vec2 vUv;
      varying float vPhase;
      varying float vInt;
      varying float vDist;

      void main() {
        float len = aColSpec.y;
        float w = aColWidth.x;
        vec3 worldPos = vec3(aColSpec.x + position.x * w, 0.014, aColSpec.z + position.z * len);
        vUv = uv;
        vPhase = aColSpec.w;
        vInt = aColWidth.y;
        vDist = length(worldPos - cameraPosition);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBassEnergy;
      varying vec2 vUv;
      varying float vPhase;
      varying float vInt;
      varying float vDist;

      void main() {
        float lat = abs(vUv.x - 0.5) * 2.0; // 0 center .. 1 edge
        float along = vUv.y; // 0..1 along reflection column

        // Broken horizontal water-ripple bars glittering along the reflection streak
        float bars = 0.5 + 0.5 * sin(along * 46.0 + uTime * 2.2 + vPhase * 7.0);
        float bars2 = 0.5 + 0.5 * sin(along * 74.0 - uTime * 1.7 + lat * 6.0);
        float sparkle = pow(max(0.0, bars * 0.6 + bars2 * 0.4), 3.2);

        float widthMask = exp(-lat * lat * 5.2);
        float endFade = smoothstep(0.0, 0.2, along) * smoothstep(1.0, 0.15, along);
        float distFade = exp(-vDist * 0.0065);

        float a = sparkle * widthMask * endFade * vInt * (0.20 + uBassEnergy * 0.08) * distFade;
        if (a < 0.004) discard;
        vec3 col = mix(vec3(1.1, 0.48, 0.08), vec3(1.45, 0.92, 0.35), sparkle);
        gl_FragColor = vec4(col * a, clamp(a, 0.0, 0.24));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}

/**
 * Miniature Folded Paper Candle Boats ("Thuyền Giấy Hoa Đăng Nhỏ") drifting outward from the Pier (Wave 11).
 */
export function createPaperBoatMaterial(isReflection = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBassEnergy: { value: 0 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aLaunch; // x = startX, z = startZ, y = driftDist, w = phase
      attribute vec2 aSpeedScale; // x = speed, y = scale

      uniform float uTime;

      varying vec3 vLocalPos;
      varying float vLife;
      varying float vFlicker;

      void main() {
        float phase = aLaunch.w;
        float life = fract(uTime * aSpeedScale.x + phase);
        float dist = life * aLaunch.y;
        float sc = aSpeedScale.y;

        float wx = aLaunch.x + sin(life * 4.2 + phase * 6.0) * 2.2;
        float wz = aLaunch.z - dist;
        float bob = sin(uTime * 1.8 + phase * 8.0) * 0.018;

        vec3 p = position * sc;
        vec3 worldPos = vec3(wx, 0.03 + bob, wz) + p;

        ${isReflection ? `
        worldPos.y = -worldPos.y - 0.02;
        worldPos.x += sin(uTime * 2.5 + phase * 5.0) * 0.04;
        ` : ''}

        vLocalPos = position;
        vLife = life;
        vFlicker = 0.88 + 0.12 * sin(uTime * 6.4 + phase * 11.0);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBassEnergy;
      varying vec3 vLocalPos;
      varying float vLife;
      varying float vFlicker;

      void main() {
        float core = exp(-length(vLocalPos.xz) * 5.2);
        vec3 paper = vec3(1.18, 0.72, 0.28);
        vec3 flame = vec3(1.75, 1.38, 0.70);
        vec3 col = mix(paper, flame, core * 0.82) * (vFlicker + uBassEnergy * 0.16);
        float fade = smoothstep(0.0, 0.12, vLife) * smoothstep(1.0, 0.78, vLife);

        ${isReflection ? `
        float a = 0.44 * fade;
        if (a < 0.01) discard;
        gl_FragColor = vec4(col * 0.45 * fade, a);
        ` : `
        if (fade < 0.01) discard;
        gl_FragColor = vec4(col * fade, fade);
        `}
      }
    `,
    transparent: true,
    depthWrite: !isReflection,
    blending: isReflection ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide
  });
}

