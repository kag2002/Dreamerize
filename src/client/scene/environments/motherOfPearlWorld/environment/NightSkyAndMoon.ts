import * as THREE from 'three';
import type { ResourceScope } from '../../../framework/ResourceScope';
import { mulberry32 } from '../../../framework/math';

export interface NightSkyAndMoonSystem {
  group: THREE.Group;
  moonGroup: THREE.Group;
  moonPosition: THREE.Vector3;
  update: (elapsed: number, camera: THREE.PerspectiveCamera) => void;
}

/**
 * Generates a silky additive radial moonlight mist halo texture.
 */
function createMoonHaloTexture(scope: ResourceScope): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size * 0.5;
    const grad = ctx.createRadialGradient(cx, cx, size * 0.06, cx, cx, size * 0.5);
    grad.addColorStop(0.0, 'rgba(248, 240, 214, 0.72)');
    grad.addColorStop(0.24, 'rgba(210, 224, 248, 0.36)');
    grad.addColorStop(0.55, 'rgba(130, 166, 228, 0.12)');
    grad.addColorStop(1.0, 'rgba(20, 32, 64, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = scope.trackTexture(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a delicate translucent ink-wash night cloud ribbon texture
 * that drifts softly across the Jade-Inlaid Moon silhouette.
 */
function createInkCloudRibbonTexture(scope: ResourceScope, seed: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 28; i++) {
      const px = w * (0.14 + rng() * 0.72);
      const py = h * (0.34 + rng() * 0.32);
      const rx = 44 + rng() * 88;
      const ry = 14 + rng() * 24;
      const grad = ctx.createRadialGradient(px, py, 2, px, py, rx);
      grad.addColorStop(0, 'rgba(155, 178, 218, 0.24)');
      grad.addColorStop(0.55, 'rgba(62, 82, 128, 0.14)');
      grad.addColorStop(1, 'rgba(12, 18, 36, 0.0)');
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1, ry / rx);
      ctx.translate(-px, -py);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = scope.trackTexture(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the overhauled East Asian Night Sky Dome, Multi-Layer Twinkling Starfield,
 * and Jade-Inlaid Mother-of-Pearl Moon ("Vang Trang Kham Ngoc A Dong").
 * Keeps the hero moon named 'Celestial_SilverMoon' to preserve verified catalog mapping.
 */
export function createNightSkyAndMoon(
  scope: ResourceScope,
  parent: THREE.Group,
): NightSkyAndMoonSystem {
  const group = new THREE.Group();
  group.name = 'NightSkyAndMoon_System';

  // Positioned cleanly in the upper-left sky quadrant from the spawn vista (0, 1.7, 51 -> 0, 4.4, 12)
  // with generous sky margin, zero viewport edge clipping, and clear of Tam Quan eaves.
  const moonPosition = new THREE.Vector3(-32.0, 31.5, -24.0);
  const moonDir = moonPosition.clone().normalize();

  const uTime = { value: 0 };

  // =========================================================================
  // 1. CUSTOM GLSL INK-WASH NIGHT SKY DOME (Smooth Gradient + Layered FBM Clouds)
  // =========================================================================
  const skyGeo = scope.trackGeometry(new THREE.SphereGeometry(540, 36, 24));
  const skyMat = scope.trackMaterial(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime,
        uZenithColor: { value: new THREE.Color(0x0c1428) },
        uMidColor: { value: new THREE.Color(0x14203b) },
        uHorizonColor: { value: new THREE.Color(0x1f192c) },
        uWarmMistColor: { value: new THREE.Color(0x261b28) },
        uMoonDir: { value: moonDir },
      },
      vertexShader: `
        varying vec3 vSkyDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vSkyDir = normalize(wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uZenithColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uWarmMistColor;
        uniform vec3 uMoonDir;
        varying vec3 vSkyDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }

        float valueNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        float fbmClouds(vec2 p) {
          float v = 0.0;
          float amp = 0.52;
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < 4; i++) {
            v += amp * valueNoise(p);
            p = rot * p * 2.03 + vec2(17.1, 9.2);
            amp *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vSkyDir);
          float h = clamp(dir.y, 0.0, 1.0);

          // Smooth night sky gradient: misty umber-indigo horizon -> deep night indigo -> cosmic zenith
          vec3 hor = mix(uHorizonColor, uWarmMistColor, smoothstep(-0.3, 0.8, -dir.z) * 0.55);
          vec3 col = mix(hor, uMidColor, smoothstep(0.0, 0.28, h));
          col = mix(col, uZenithColor, smoothstep(0.24, 0.86, h));

          // Layered drifting ink-wash night clouds with soft moonlight silver-blue rim
          if (h > 0.015) {
            vec2 cloudUv = dir.xz / (h + 0.32) * 1.45;
            float drift = uTime * 0.008;
            float c1 = fbmClouds(cloudUv + vec2(drift, -drift * 0.35));
            float c2 = fbmClouds(cloudUv * 2.1 - vec2(drift * 1.4, drift * 0.5));
            float cloudMask = smoothstep(0.46, 0.82, c1 * 0.72 + c2 * 0.28)
                            * smoothstep(0.02, 0.22, h)
                            * (1.0 - smoothstep(0.68, 0.96, h));

            float moonAlign = max(0.0, dot(dir, normalize(uMoonDir)));
            // Lacquerware clouds: deep indigo-ebony core with subtle gilded rim & mother-of-pearl sheen near moon
            vec3 inkCloudCol = mix(vec3(0.04, 0.06, 0.13), vec3(0.20, 0.30, 0.42), pow(moonAlign, 4.0));
            float cloudEdge = smoothstep(0.46, 0.62, c1 * 0.72 + c2 * 0.28) * (1.0 - smoothstep(0.64, 0.80, c1 * 0.72 + c2 * 0.28));
            inkCloudCol += vec3(0.32, 0.24, 0.11) * cloudEdge * (0.35 + 0.65 * pow(moonAlign, 3.0));
            col = mix(col, inkCloudCol, cloudMask * 0.48);

            // Focused pearl-gold atmospheric moon halo (avoids flat grey sky wash)
            float moonScatter = pow(moonAlign, 22.0) * 0.16 + pow(moonAlign, 72.0) * 0.24;
            col += mix(vec3(0.36, 0.48, 0.66), vec3(0.72, 0.64, 0.48), pow(moonAlign, 18.0)) * moonScatter;
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.name = 'InkWashNightSkyDome';
  group.add(skyDome);

  // =========================================================================
  // 2. MULTI-LAYER NATURAL STARFIELD (2,100 stars, exponential size, 4-point sparkle)
  // =========================================================================
  const starCount = 2100;
  const starGeo = scope.trackGeometry(new THREE.BufferGeometry());
  const starPositions = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starPhases = new Float32Array(starCount);
  const starSpeeds = new Float32Array(starCount);
  const starColors = new Float32Array(starCount * 3);

  const rng = mulberry32(202607);
  const starPalette = [
    new THREE.Color(0xfff4e2), // warm ivory white
    new THREE.Color(0xffe7b8), // pale antique gold
    new THREE.Color(0xd8ecff), // ice blue
    new THREE.Color(0xffffff), // pure starlight
  ];

  for (let i = 0; i < starCount; i++) {
    // Distribute uniformly on upper celestial hemisphere (elevation >= 5 deg)
    const theta = rng() * Math.PI * 2;
    const sinElev = 0.08 + rng() * 0.92;
    const cosElev = Math.sqrt(Math.max(0, 1 - sinElev * sinElev));
    const radius = 470 + rng() * 35;

    starPositions[i * 3] = Math.cos(theta) * cosElev * radius;
    starPositions[i * 3 + 1] = sinElev * radius;
    starPositions[i * 3 + 2] = Math.sin(theta) * cosElev * radius;

    // Exponential distribution: most stars are tiny pinpoints, a few are bright beacons
    const expSample = Math.pow(rng(), 4.3);
    starSizes[i] = 1.4 + expSample * 8.6;
    starPhases[i] = rng() * Math.PI * 2;
    starSpeeds[i] = 0.55 + rng() * 1.9;

    const tint = starPalette[Math.floor(rng() * starPalette.length)];
    starColors[i * 3] = tint.r;
    starColors[i * 3 + 1] = tint.g;
    starColors[i * 3 + 2] = tint.b;
  }

  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));
  starGeo.setAttribute('aSpeed', new THREE.BufferAttribute(starSpeeds, 1));
  starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));

  const starMat = scope.trackMaterial(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uTime,
        uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1 },
      },
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        attribute float aSpeed;
        attribute vec3 aColor;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vTwinkle;
        varying float vSize;

        void main() {
          vColor = aColor;
          vSize = aSize;
          float tw = 0.62 + 0.38 * sin(uTime * aSpeed + aPhase);
          vTwinkle = tw;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uPixelRatio * (0.85 + 0.25 * tw), 1.2, 18.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vTwinkle;
        varying float vSize;

        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;

          // Soft luminous circular core
          float core = exp(-d * d * 24.0);
          // Delicate 4-point diffraction sparkle rays on brighter stars
          float sparkleWeight = smoothstep(4.2, 8.2, vSize);
          float rayH = exp(-abs(uv.y) * 30.0) * exp(-abs(uv.x) * 6.5);
          float rayV = exp(-abs(uv.x) * 30.0) * exp(-abs(uv.y) * 6.5);
          float rays = (rayH + rayV) * 0.58 * sparkleWeight;

          float alpha = clamp((core + rays) * vTwinkle, 0.0, 1.0);
          gl_FragColor = vec4(vColor * (0.95 + 0.35 * core), alpha * 0.92);
        }
      `,
    }),
  );

  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.name = 'MultiLayerNightStarfield';
  group.add(starPoints);

  // =========================================================================
  // 3. JADE-INLAID EAST ASIAN MOON ("Vang Trang Kham Ngoc A Dong")
  //    Named 'Celestial_SilverMoon' to keep verified catalog ID #366 intact!
  // =========================================================================
  const moonGroup = new THREE.Group();
  moonGroup.name = 'Celestial_SilverMoon';
  moonGroup.position.copy(moonPosition);

  const moonRadius = 5.4;
  const moonGeo = scope.trackGeometry(new THREE.SphereGeometry(moonRadius, 48, 36));
  const moonMat = scope.trackMaterial(
    new THREE.ShaderMaterial({
      fog: false,
      uniforms: {
        uTime,
        uGoldVeinColor: { value: new THREE.Color(0xf5cf76) },
      },
      vertexShader: `
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vLocalPos = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uGoldVeinColor;
        varying vec3 vLocalPos;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;

        float mHash(vec3 p) {
          p = fract(p * vec3(127.1, 311.7, 74.7));
          p += dot(p, p.yzx + 19.19);
          return fract((p.x + p.y) * p.z);
        }

        float mNoise(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          vec3 u = f * f * (3.0 - 2.0 * f);
          float n000 = mHash(i + vec3(0,0,0));
          float n100 = mHash(i + vec3(1,0,0));
          float n010 = mHash(i + vec3(0,1,0));
          float n110 = mHash(i + vec3(1,1,0));
          float n001 = mHash(i + vec3(0,0,1));
          float n101 = mHash(i + vec3(1,0,1));
          float n011 = mHash(i + vec3(0,1,1));
          float n111 = mHash(i + vec3(1,1,1));
          return mix(
            mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
            mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
            u.z
          );
        }

        float mFbm(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * mNoise(p);
            p = p * 2.05 + vec3(3.1, 1.7, 5.3);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 n = normalize(vWorldNormal);
          vec3 v = normalize(cameraPosition - vWorldPos);
          float ndotv = clamp(dot(n, v), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, 2.2);

          // Milky white jade & mother-of-pearl lunar cloud patina (ZERO dark stained-glass borders)
          vec3 p = vLocalPos * 2.4;
          float swirl = mFbm(p + vec3(0.0, uTime * 0.015, 0.0));
          float cloudJade = mFbm(p * 1.85 + vec3(swirl * 1.35));

          vec3 whiteJade   = vec3(0.95, 0.94, 0.88);
          vec3 paleCeladon = vec3(0.76, 0.86, 0.85);
          vec3 pearlRose   = vec3(0.92, 0.85, 0.88);
          vec3 lunarCol = mix(paleCeladon, whiteJade, smoothstep(0.32, 0.72, cloudJade));
          lunarCol = mix(lunarCol, pearlRose, smoothstep(0.55, 0.85, swirl) * 0.24);

          // Subtle iridescent mother-of-pearl sheen near grazing angles
          vec3 nacreRim = mix(vec3(0.78, 0.92, 0.94), vec3(0.98, 0.90, 0.76), fresnel);
          lunarCol = mix(lunarCol, nacreRim, fresnel * 0.42);

          // Delicate hairline kintsugi-style 24K gold veins woven lightly through white jade
          float veinField = abs(mFbm(vLocalPos * 3.8 + vec3(1.2, 2.4, 0.6)) - 0.5);
          float fineGoldVein = 1.0 - smoothstep(0.008, 0.024, veinField);
          lunarCol = mix(lunarCol, uGoldVeinColor * 1.15, fineGoldVein * 0.72);

          // Soft warm jade inner luminance + Fresnel Rim Glow (kept refined to avoid bloom whiteout)
          float centerLum = 0.84 + 0.18 * ndotv;
          vec3 rimGlow = vec3(1.0, 0.93, 0.76) * fresnel * 0.52;
          vec3 finalCol = lunarCol * centerLum + rimGlow;

          gl_FragColor = vec4(finalCol, 1.0);
        }
      `,
    }),
  );

  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.name = 'JadeInlaidMoonSphere';
  moonGroup.add(moonMesh);

  // Soft additive moonlight mist halo billboard behind the moon
  const haloTex = createMoonHaloTexture(scope);
  const haloGeo = scope.trackGeometry(new THREE.PlaneGeometry(moonRadius * 4.9, moonRadius * 4.9));
  const haloMat = scope.trackMaterial(
    new THREE.MeshBasicMaterial({
      ...(haloTex ? { map: haloTex } : { color: 0xc8dcf8 }),
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  const haloBillboard = new THREE.Mesh(haloGeo, haloMat);
  haloBillboard.name = 'MoonMistHaloBillboard';
  moonGroup.add(haloBillboard);

  // 3 translucent drifting ink-wash cloud ribbons gently crossing the moon face
  const cloudPlanes: Array<{ mesh: THREE.Mesh; baseX: number; baseY: number; speed: number; span: number }> = [];
  const cloudConfigs = [
    { seed: 701, w: 18.5, h: 4.4, x: -3.0, y: -2.6, z: 6.4, speed: 0.22, span: 4.5, opacity: 0.52 },
    { seed: 702, w: 15.0, h: 3.6, x: 4.2, y: 2.8, z: 6.8, speed: 0.16, span: 3.8, opacity: 0.42 },
    { seed: 703, w: 20.0, h: 4.8, x: 0.8, y: -4.4, z: 6.1, speed: 0.12, span: 5.2, opacity: 0.36 },
  ];

  const cloudAnchor = new THREE.Group();
  cloudAnchor.name = 'MoonDriftingCloudAnchor';
  moonGroup.add(cloudAnchor);

  for (const cfg of cloudConfigs) {
    const cTex = createInkCloudRibbonTexture(scope, cfg.seed);
    const cGeo = scope.trackGeometry(new THREE.PlaneGeometry(cfg.w, cfg.h));
    const cMat = scope.trackMaterial(
      new THREE.MeshBasicMaterial({
        ...(cTex ? { map: cTex } : { color: 0x263452 }),
        transparent: true,
        opacity: cfg.opacity,
        depthWrite: false,
        fog: false,
      }),
    );
    const cMesh = new THREE.Mesh(cGeo, cMat);
    cMesh.position.set(cfg.x, cfg.y, cfg.z);
    cloudAnchor.add(cMesh);
    cloudPlanes.push({ mesh: cMesh, baseX: cfg.x, baseY: cfg.y, speed: cfg.speed, span: cfg.span });
  }

  group.add(moonGroup);
  parent.add(group);

  const tmpLook = new THREE.Vector3();

  return {
    group,
    moonGroup,
    moonPosition,
    update(elapsed: number, camera: THREE.PerspectiveCamera) {
      uTime.value = elapsed;
      moonMesh.rotation.y = elapsed * 0.014;

      // Orient halo behind moon & cloud anchor facing camera cleanly
      tmpLook.copy(camera.position);
      haloBillboard.lookAt(tmpLook);
      // Push halo slightly behind moon center along camera ray so it never clips the sphere
      const toCam = tmpLook.sub(moonPosition).normalize();
      haloBillboard.position.copy(toCam).multiplyScalar(-moonRadius * 0.95);

      cloudAnchor.lookAt(camera.position);
      for (let i = 0; i < cloudPlanes.length; i++) {
        const cp = cloudPlanes[i];
        cp.mesh.position.x = cp.baseX + Math.sin(elapsed * cp.speed + i * 2.1) * cp.span;
        cp.mesh.position.y = cp.baseY + Math.cos(elapsed * cp.speed * 0.7 + i) * 0.35;
      }
    },
  };
}
