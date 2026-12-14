import * as THREE from 'three';
import type { ResourceScope } from '../../../framework/ResourceScope';
import { mulberry32 } from '../../../framework/math';
import { WATER_LEVEL_Y, getTerrainHeight } from '../inlayTerrain';
import { NIGHT_HORIZON_COLOR } from '../lighting/AtmosphereSetup';
import { createCurvedRoofAssembly, type WorldBuildContext } from '../roofGeometry';

export interface LanternLakeAndVignettesSystem {
  group: THREE.Group;
  update: (delta: number, elapsed: number) => void;
}

/**
 * Procedural Dong Son Bronze Drum top-plate canvas texture (sunburst star,
 * Lac bird flight ring, geometric frets) for the rotating West Islet centerpiece.
 */
function createDongSonDrumTextures(scope: ResourceScope): {
  colorMap: THREE.CanvasTexture | null;
  emissiveMap: THREE.CanvasTexture | null;
} {
  if (typeof document === 'undefined') {
    return { colorMap: null, emissiveMap: null };
  }

  const size = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');

  const eCanvas = document.createElement('canvas');
  eCanvas.width = size;
  eCanvas.height = size;
  const eCtx = eCanvas.getContext('2d');

  const cx = size * 0.5;
  const cy = size * 0.5;

  const drawPatterns = (ctx: CanvasRenderingContext2D, lineColor: string, fillColor: string) => {
    ctx.strokeStyle = lineColor;
    ctx.fillStyle = fillColor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Concentric rings
    for (const [r, lw] of [
      [236, 5],
      [218, 2.5],
      [180, 3],
      [142, 2.5],
      [96, 3],
    ]) {
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 14-point central Dong Son sunburst star
    const points = 14;
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const ang = (i / (points * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? 90 : 34;
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Stylized Lac birds flying counter-clockwise in outer ring
    const birdCount = 12;
    ctx.lineWidth = 3.2;
    for (let i = 0; i < birdCount; i++) {
      const ang = (i / birdCount) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx + Math.cos(ang) * 161, cy + Math.sin(ang) * 161);
      ctx.rotate(ang + Math.PI * 0.5);
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.quadraticCurveTo(-4, -9, 18, 0);
      ctx.moveTo(-4, -3);
      ctx.quadraticCurveTo(-12, -16, -2, -19);
      ctx.moveTo(2, 2);
      ctx.quadraticCurveTo(-8, 14, -2, 17);
      ctx.stroke();
      ctx.restore();
    }

    // Sawtooth geometric border ticks
    const tickCount = 48;
    ctx.lineWidth = 2.0;
    for (let i = 0; i < tickCount; i++) {
      const a0 = (i / tickCount) * Math.PI * 2;
      const aMid = ((i + 0.5) / tickCount) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a0) * 184, cy + Math.sin(a0) * 184);
      ctx.lineTo(cx + Math.cos(aMid) * 214, cy + Math.sin(aMid) * 214);
      ctx.stroke();
    }
  };

  if (cCtx && eCtx) {
    cCtx.fillStyle = '#3c2b18';
    cCtx.fillRect(0, 0, size, size);
    drawPatterns(cCtx, '#e8bc5c', '#f5ce6e');

    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, size, size);
    drawPatterns(eCtx, '#ffb84d', '#ffd26b');
  }

  const colorMap = scope.trackTexture(new THREE.CanvasTexture(cCanvas));
  colorMap.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = scope.trackTexture(new THREE.CanvasTexture(eCanvas));
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  return { colorMap, emissiveMap };
}

/**
 * Procedural Den Keo Quan (Vietnamese Shadow Carousel Lantern) silk panel texture
 * with warm glowing paper backdrop and traditional dragon/crane/lotus silhouettes.
 */
function createDenKeoQuanTexture(scope: ResourceScope): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#ffcb6b');
    grad.addColorStop(0.5, '#ff9c36');
    grad.addColorStop(1, '#d95a1e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle paper frame dividers
    ctx.strokeStyle = '#4a1b0a';
    ctx.lineWidth = 6;
    for (let x = 0; x <= w; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.strokeRect(3, 6, w - 6, h - 12);

    // Traditional festival silhouettes inside each panel (lotus, crane, pagoda, boat)
    ctx.fillStyle = '#331208';
    for (let p = 0; p < 4; p++) {
      const cx = p * 128 + 64;
      const cy = 148;
      if (p % 2 === 0) {
        // Stylized soaring crane & moon silhouette
        ctx.beginPath();
        ctx.ellipse(cx, cy - 12, 26, 10, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx - 8, cy - 16);
        ctx.quadraticCurveTo(cx - 26, cy - 58, cx + 12, cy - 42);
        ctx.quadraticCurveTo(cx + 38, cy - 58, cx + 24, cy - 12);
        ctx.fill();
      } else {
        // Stylized lotus blossom & curved pavilion roof silhouette
        ctx.beginPath();
        ctx.moveTo(cx - 34, cy + 16);
        ctx.quadraticCurveTo(cx, cy - 28, cx + 34, cy + 16);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx - 42, cy - 20);
        ctx.quadraticCurveTo(cx, cy - 48, cx + 42, cy - 20);
        ctx.lineTo(cx + 28, cy - 10);
        ctx.quadraticCurveTo(cx, cy - 26, cx - 28, cy - 10);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  const tex = scope.trackTexture(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/**
 * Procedural Cobalt-Blue & 24K Gold Chu Dau / Bat Trang Ceramic Vase texture.
 */
function createCobaltCeramicTexture(scope: ResourceScope): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Ivory porcelain glaze base
    ctx.fillStyle = '#e8e4d8';
    ctx.fillRect(0, 0, size, size);

    // Royal cobalt-blue neck & foot bands
    ctx.fillStyle = '#1b3f7a';
    ctx.fillRect(0, 0, size, 32);
    ctx.fillRect(0, size - 36, size, 36);

    // 24K gilded accent rims
    ctx.fillStyle = '#d9ae46';
    ctx.fillRect(0, 32, size, 6);
    ctx.fillRect(0, size - 42, size, 6);

    // Cobalt lotus & cloud brushwork across belly
    ctx.strokeStyle = '#1d498f';
    ctx.lineWidth = 4;
    for (let x = 32; x < size; x += 64) {
      ctx.beginPath();
      ctx.arc(x, 128, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 24, 100);
      ctx.quadraticCurveTo(x, 76, x + 24, 100);
      ctx.moveTo(x - 24, 156);
      ctx.quadraticCurveTo(x, 180, x + 24, 156);
      ctx.stroke();
    }
  }
  const tex = scope.trackTexture(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/**
 * Procedural feathery East Asian bamboo leaf spray (la truc) alpha-cutout texture
 * for authentic slender drooping bamboo fronds swaying in the night breeze.
 */
function createBambooFrondTexture(scope: ResourceScope): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const rng = mulberry32(4217);

    // Slender central twigs fanning outward
    ctx.strokeStyle = '#2d5c45';
    ctx.lineWidth = 2.4;
    const branches: Array<[number, number, number, number]> = [
      [128, 240, 62, 72],
      [128, 240, 194, 72],
      [128, 224, 96, 36],
      [128, 224, 162, 38],
      [128, 210, 42, 138],
      [128, 210, 214, 136],
    ];
    for (const [x0, y0, x1, y1] of branches) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x1) * 0.5, (y0 + y1) * 0.5 - 18, x1, y1);
      ctx.stroke();

      // Cluster of sharp lance-shaped bamboo leaves drooping from each twig
      for (let k = 0; k < 7; k++) {
        const t = 0.35 + (k / 6) * 0.65;
        const bx = x0 + (x1 - x0) * t;
        const by = y0 + (y1 - y0) * t;
        const angle = Math.atan2(y1 - y0, x1 - x0) + (rng() - 0.5) * 1.45 + 0.35;
        const leafLen = 28 + rng() * 28;
        const leafW = 4.2 + rng() * 2.4;

        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(angle);
        const shade = Math.floor(rng() * 3);
        ctx.fillStyle = shade === 0 ? '#2f725b' : shade === 1 ? '#1f5443' : '#4a8d74';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(leafLen * 0.45, -leafW, leafLen, 0);
        ctx.quadraticCurveTo(leafLen * 0.45, leafW, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  const tex = scope.trackTexture(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the flanking Night Lantern Lakes ("Ho Dem Hoa Dang"),
 * 210 GPU-animated floating Hoa Dang & Lotus Blooms (InstancedMesh),
 * two illuminated lakeside Cultural Exploration Vignettes connected by curved bridges
 * (West: Ben Thuy Dinh & Rotating Dong Son Bronze Drum; East: Vuon Tre Dem & Den Keo Quan / Ceramics),
 * and 3-layer Ink-Wash Mountain Silhouettes with drifting valley mist.
 */
export function buildLanternLakeAndVignettes(
  ctx: WorldBuildContext,
  parent: THREE.Group,
  moonPosition: THREE.Vector3,
): LanternLakeAndVignettesSystem {
  const group = new THREE.Group();
  group.name = 'LanternLakeAndVignettes_System';

  const uTime = { value: 0 };

  // =========================================================================
  // 1. CUSTOM GLSL MIRROR NIGHT WATER SHADER ON FLANKING LANTERN LAKES
  // =========================================================================
  const lakeMat = ctx.scope.trackMaterial(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      uniforms: {
        uTime,
        uMoonDir: { value: moonPosition.clone().normalize() },
        uFogColor: { value: new THREE.Color(NIGHT_HORIZON_COLOR) },
        uFogDensity: { value: 0.0046 },
        uWestIslet: { value: new THREE.Vector2(-18.5, 27.0) },
        uEastIslet: { value: new THREE.Vector2(18.5, 27.0) },
        uGatePos: { value: new THREE.Vector2(0.0, 33.5) },
      },
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          // Subtle dual-wave vertex ripple
          float w1 = sin(wp.x * 0.55 + uTime * 0.9) * cos(wp.z * 0.48 - uTime * 0.7);
          float w2 = sin((wp.x + wp.z) * 0.35 - uTime * 0.65);
          wp.y += (w1 * 0.018 + w2 * 0.012);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uMoonDir;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform vec2 uWestIslet;
        uniform vec2 uEastIslet;
        uniform vec2 uGatePos;
        varying vec3 vWorldPos;
        varying vec2 vUv;

        void main() {
          vec2 p = vWorldPos.xz;
          // Dual scrolling ripple normal perturbation
          float nx = cos(p.x * 0.85 + uTime * 0.85) * 0.045 + sin(p.y * 1.15 - uTime * 0.65) * 0.032;
          float nz = sin(p.y * 0.92 + uTime * 0.72) * 0.045 + cos(p.x * 1.10 + uTime * 0.58) * 0.032;
          vec3 N = normalize(vec3(nx, 1.0, nz));
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.4);

          // Deep midnight indigo-lacquer mirror base
          vec3 deepWater = vec3(0.025, 0.035, 0.068);
          vec3 nightSkyRefl = vec3(0.09, 0.16, 0.30);
          vec3 col = mix(deepWater, nightSkyRefl, 0.18 + fresnel * 0.72);

          // Shimmering silver-blue moonlight reflection ripples
          vec3 R = reflect(-V, N);
          float moonSpec = pow(max(0.0, dot(R, normalize(uMoonDir))), 36.0);
          float moonRipple = 0.55 + 0.45 * sin(p.y * 3.8 + sin(p.x * 0.7 + uTime * 0.8) * 1.2 - uTime * 0.5);
          col += vec3(0.54, 0.70, 0.96) * moonSpec * moonRipple * 0.92;

          // Warm golden reflection spill from Tam Quan Gate & both flanking cultural islets
          float dWest = length(p - uWestIslet);
          float dEast = length(p - uEastIslet);
          float dGate = length(p - uGatePos);
          float warmIsletGlow = exp(-dWest * dWest * 0.011) + exp(-dEast * dEast * 0.011);
          float warmGateGlow = exp(-dGate * dGate * 0.0042) * (0.45 + 0.55 * fresnel);

          // Shimmering lantern scatter pockets along the water surface
          float lanternBand = sin(p.x * 0.42 + uTime * 0.25) * cos(p.y * 0.36 - uTime * 0.22);
          float lanternPool = smoothstep(0.35, 0.95, lanternBand) * 0.22;

          vec3 amberRefl = vec3(1.0, 0.66, 0.24);
          col += amberRefl * (warmIsletGlow * 0.52 + warmGateGlow * 0.42 + lanternPool) * (0.65 + 0.35 * moonRipple);

          // Subtle edge feathering on the elliptical lake disc
          float radial = length((vUv - 0.5) * 2.0);
          float alpha = smoothstep(1.0, 0.82, radial) * 0.94;

          // Exponential night fog integration
          float distCam = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * distCam * distCam);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(col, alpha);
        }
      `,
    }),
  );

  // Two broad elliptical flanking mirror lakes on West & East of the Rosewood Avenue
  const lakeGeo = ctx.scope.trackGeometry(new THREE.CircleGeometry(1.0, 44));
  lakeGeo.rotateX(-Math.PI / 2);

  const westLake = new THREE.Mesh(lakeGeo, lakeMat);
  westLake.name = 'WestLanternLake_Water';
  westLake.scale.set(14.5, 1, 16.5);
  westLake.position.set(-24.5, WATER_LEVEL_Y, 37.0);
  group.add(westLake);

  const eastLake = new THREE.Mesh(lakeGeo, lakeMat);
  eastLake.name = 'EastLanternLake_Water';
  eastLake.scale.set(14.5, 1, 16.5);
  eastLake.position.set(24.5, WATER_LEVEL_Y, 37.0);
  group.add(eastLake);

  // =========================================================================
  // 2. FLOATING PAPER LANTERNS (HOA DANG, 130) & JADE LOTUS BLOOMS (80)
  //    100% Vertex-Shader wave bobbing & curved stream drift via InstancedMesh
  // =========================================================================
  const rngLantern = mulberry32(314159);
  const hoaDangCount = 130;
  const lotusCount = 80;

  // Paper Hoa Dang geometry (flared octagonal floating paper lantern)
  const hoaDangGeo = ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.24, 0.14, 0.24, 8, 1, false));
  const hoaDangSeeds = new Float32Array(hoaDangCount * 4); // x: phase, y: driftAmp, z: speed, w: scale

  const hoaDangMat = ctx.scope.trackMaterial(
    new THREE.ShaderMaterial({
      uniforms: { uTime },
      vertexShader: `
        attribute vec4 aInstanceSeed;
        uniform float uTime;
        varying float vLocalY;
        varying float vFlicker;
        void main() {
          vLocalY = position.y;
          float phase = aInstanceSeed.x;
          float driftAmp = aInstanceSeed.y;
          float spd = aInstanceSeed.z;
          vFlicker = 0.86 + 0.14 * sin(uTime * (2.6 + spd) + phase * 3.0);

          vec3 pos = position;
          // Gentle wave tilt
          float tilt = sin(uTime * 1.5 + phase) * 0.08;
          pos.x += pos.y * tilt;
          pos.z += pos.y * cos(uTime * 1.3 + phase) * 0.07;

          vec4 worldPos = instanceMatrix * vec4(pos, 1.0);
          // Smooth curved stream drift + vertical wave bobbing in Vertex Shader
          worldPos.x += sin(uTime * 0.22 * spd + phase) * driftAmp;
          worldPos.z += cos(uTime * 0.18 * spd + phase * 1.3) * driftAmp * 1.25;
          worldPos.y += sin(uTime * 1.65 + phase) * 0.032;

          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        varying float vLocalY;
        varying float vFlicker;
        void main() {
          float h = clamp((vLocalY + 0.12) / 0.24, 0.0, 1.0);
          // Warm glowing candle core at base/center fading to translucent saffron-crimson rim
          vec3 coreGlow = vec3(1.55, 1.08, 0.42);
          vec3 paperRim = vec3(1.18, 0.44, 0.16);
          vec3 col = mix(coreGlow, paperRim, smoothstep(0.15, 0.95, h)) * vFlicker;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );

  const hoaDangMesh = new THREE.InstancedMesh(hoaDangGeo, hoaDangMat, hoaDangCount);
  hoaDangMesh.name = 'Instanced_HoaDang_Lanterns';

  const dummy = new THREE.Object3D();
  const sampleWaterSpot = (i: number, total: number): [number, number] => {
    const bucket = i % 3;
    if (bucket === 0 || bucket === 1) {
      // West or East Lantern Lake surrounding the islets & flanking the bridge
      const side = bucket === 0 ? -1 : 1;
      for (let attempt = 0; attempt < 10; attempt++) {
        const ang = rngLantern() * Math.PI * 2;
        const rad = 0.2 + Math.sqrt(rngLantern()) * 0.78;
        const wx = side * 24.5 + Math.cos(ang) * rad * 12.2;
        const wz = 37.0 + Math.sin(ang) * rad * 14.2;
        // Keep strictly in water outside the avenue embankment & outside the islet core
        const distIslet = Math.hypot(wx - side * 18.5, wz - 27.0);
        if (Math.abs(wx) > 11.4 && distIslet > 5.4) {
          return [wx, wz];
        }
      }
      return [side * (16.5 + (i / total) * 14.0), 38.0 + (rngLantern() - 0.5) * 16.0];
    }
    // Zone 2 Mirror Pond outer ring (avoiding central pavilion & bridge |x| < 3.2)
    for (let attempt = 0; attempt < 10; attempt++) {
      const ang = rngLantern() * Math.PI * 2;
      const rad = 7.2 + rngLantern() * 8.2;
      const wx = Math.cos(ang) * rad;
      const wz = 6.0 + Math.sin(ang) * rad;
      if (Math.abs(wx) > 3.4) {
        return [wx, wz];
      }
    }
    return [9.5, 6.0];
  };

  for (let i = 0; i < hoaDangCount; i++) {
    const [wx, wz] = sampleWaterSpot(i, hoaDangCount);
    const sc = 0.78 + rngLantern() * 0.55;
    dummy.position.set(wx, WATER_LEVEL_Y + 0.11 * sc, wz);
    dummy.rotation.set(0, rngLantern() * Math.PI * 2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    hoaDangMesh.setMatrixAt(i, dummy.matrix);

    hoaDangSeeds[i * 4 + 0] = rngLantern() * Math.PI * 2;
    hoaDangSeeds[i * 4 + 1] = 0.22 + rngLantern() * 0.42;
    hoaDangSeeds[i * 4 + 2] = 0.65 + rngLantern() * 0.75;
    hoaDangSeeds[i * 4 + 3] = sc;
  }
  hoaDangGeo.setAttribute('aInstanceSeed', new THREE.InstancedBufferAttribute(hoaDangSeeds, 4));
  hoaDangMesh.instanceMatrix.needsUpdate = true;
  group.add(hoaDangMesh);

  // Luminous Jade-Pink Floating Lotus Blooms (80 instances)
  const lotusGeo = ctx.scope.trackGeometry(new THREE.ConeGeometry(0.28, 0.16, 7, 1, true));
  lotusGeo.rotateX(Math.PI); // open cup facing upward
  const lotusSeeds = new Float32Array(lotusCount * 4);
  const lotusMat = ctx.scope.trackMaterial(
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uTime },
      vertexShader: `
        attribute vec4 aInstanceSeed;
        uniform float uTime;
        varying float vCupH;
        varying float vPulse;
        void main() {
          vCupH = clamp((position.y + 0.08) / 0.16, 0.0, 1.0);
          float phase = aInstanceSeed.x;
          vPulse = 0.85 + 0.15 * sin(uTime * 1.4 + phase);
          vec4 wp = instanceMatrix * vec4(position, 1.0);
          wp.x += sin(uTime * 0.18 + phase) * aInstanceSeed.y;
          wp.z += cos(uTime * 0.16 + phase * 1.2) * aInstanceSeed.y;
          wp.y += sin(uTime * 1.45 + phase) * 0.028;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying float vCupH;
        varying float vPulse;
        void main() {
          vec3 jadeBase = vec3(0.24, 0.74, 0.64);
          vec3 rosePetal = vec3(1.18, 0.68, 0.82);
          vec3 goldStamen = vec3(1.35, 1.06, 0.44);
          vec3 col = mix(goldStamen, mix(jadeBase, rosePetal, 0.62), smoothstep(0.1, 0.9, vCupH));
          gl_FragColor = vec4(col * vPulse, 1.0);
        }
      `,
    }),
  );

  const lotusMesh = new THREE.InstancedMesh(lotusGeo, lotusMat, lotusCount);
  lotusMesh.name = 'Instanced_JadeLotus_Blooms';
  for (let i = 0; i < lotusCount; i++) {
    const [wx, wz] = sampleWaterSpot(i + 17, lotusCount);
    const sc = 0.85 + rngLantern() * 0.65;
    dummy.position.set(wx, WATER_LEVEL_Y + 0.09 * sc, wz);
    dummy.rotation.set(0, rngLantern() * Math.PI * 2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    lotusMesh.setMatrixAt(i, dummy.matrix);

    lotusSeeds[i * 4 + 0] = rngLantern() * Math.PI * 2;
    lotusSeeds[i * 4 + 1] = 0.18 + rngLantern() * 0.35;
    lotusSeeds[i * 4 + 2] = 0.5 + rngLantern() * 0.6;
    lotusSeeds[i * 4 + 3] = sc;
  }
  lotusGeo.setAttribute('aInstanceSeed', new THREE.InstancedBufferAttribute(lotusSeeds, 4));
  lotusMesh.instanceMatrix.needsUpdate = true;
  group.add(lotusMesh);

  // =========================================================================
  // 3. EXPLORATION HOOK 1 (WEST ISLET: -18.5, 27.0)
  //    Ben Thuy Dinh & Rotating Glowing Dong Son Bronze Drum
  // =========================================================================
  const westIsletX = -18.5;
  const westIsletZ = 27.0;
  const westGroup = new THREE.Group();
  westGroup.name = 'WestIslet_BenThuyDinh_TrongDong';
  westGroup.position.set(westIsletX, 0.0, westIsletZ);

  // Grounded stone & rosewood octagonal islet deck extending deep into the lakebed (-1.96m)
  const isletBaseGeo = ctx.scope.trackGeometry(new THREE.CylinderGeometry(4.5, 5.3, 2.4, 8));
  const westDeck = new THREE.Mesh(isletBaseGeo, ctx.materials.darkStonePlinth);
  westDeck.position.y = -0.76; // top at +0.44, bottom deeply embedded at -1.96
  westDeck.receiveShadow = true;
  westGroup.add(westDeck);

  const westRim = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(4.62, 4.62, 0.12, 8)),
    ctx.materials.goldLeaf24K,
  );
  westRim.position.y = 0.42;
  westGroup.add(westRim);

  // Four lacquered corner columns supporting miniature waterfront pavilion roof
  const pavColGeo = ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.16, 0.2, 3.6, 10));
  const westLanterns: THREE.Group[] = [];
  const pavColOffset = 2.65;
  for (const [cx, cz] of [
    [-pavColOffset, -pavColOffset],
    [pavColOffset, -pavColOffset],
    [-pavColOffset, pavColOffset],
    [pavColOffset, pavColOffset],
  ]) {
    const col = new THREE.Mesh(pavColGeo, ctx.materials.vermilionLacquer);
    col.position.set(cx, 0.42 + 1.8, cz);
    col.castShadow = true;
    westGroup.add(col);

    // Suspended swaying red silk palace lantern hanging from each eave corner
    const lPivot = new THREE.Group();
    lPivot.position.set(cx * 1.12, 3.92, cz * 1.12);

    const cord = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.015, 0.015, 0.42, 6)),
      ctx.materials.goldLeaf24K,
    );
    cord.position.y = -0.21;
    lPivot.add(cord);

    const lanternBody = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.SphereGeometry(0.24, 12, 10)),
      ctx.materials.lanternAmberGlow,
    );
    lanternBody.scale.set(0.88, 1.25, 0.88);
    lanternBody.position.y = -0.62;
    lPivot.add(lanternBody);

    const cap = new THREE.Mesh(
      ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.14, 0.16, 0.08, 8)),
      ctx.materials.vermilionLacquer,
    );
    cap.position.y = -0.36;
    lPivot.add(cap);

    westGroup.add(lPivot);
    westLanterns.push(lPivot);
  }

  // Curved traditional roof crowning Ben Thuy Dinh
  const westPavRoof = createCurvedRoofAssembly(ctx, {
    id: 'west_islet_thuy_dinh_roof',
    width: 5.8,
    depth: 5.8,
    height: 1.95,
    eaveBaseY: 3.95,
    eaveCurveLift: 0.62,
    overhang: 0.85,
    roofMaterial: ctx.materials.rosewoodPolished,
    ridgeMaterial: ctx.materials.goldLeaf24K,
    trimMaterial: ctx.materials.nacreIridescent,
    includeFinials: true,
  });
  westGroup.add(westPavRoof);

  // Centerpiece: Carved pedestal + Rotating Luminous Dong Son Bronze Drum (prominently elevated)
  const drumPedestal = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(1.25, 1.56, 1.22, 8)),
    ctx.materials.darkStonePlinth,
  );
  drumPedestal.position.y = 1.03;
  westGroup.add(drumPedestal);

  const drumGlowRing = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.TorusGeometry(1.32, 0.065, 8, 28)),
    ctx.materials.lanternAmberGlow,
  );
  drumGlowRing.rotation.x = Math.PI / 2;
  drumGlowRing.position.y = 1.66;
  westGroup.add(drumGlowRing);

  const drumTextures = createDongSonDrumTextures(ctx.scope);
  const drumMat = ctx.scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: drumTextures.colorMap ? 0xffffff : 0x8f6b2e,
      ...(drumTextures.colorMap ? { map: drumTextures.colorMap } : {}),
      ...(drumTextures.emissiveMap ? { emissiveMap: drumTextures.emissiveMap } : {}),
      emissive: new THREE.Color(0xffbd4a),
      emissiveIntensity: 1.15,
      metalness: 0.82,
      roughness: 0.26,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    }),
  );

  // Authentic waisted bronze drum silhouette (LatheGeometry + engraved top plate)
  const drumProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.98, 0.0),
    new THREE.Vector2(0.88, 0.34),
    new THREE.Vector2(0.78, 0.68),
    new THREE.Vector2(1.12, 1.04),
    new THREE.Vector2(1.24, 1.24),
    new THREE.Vector2(0.0, 1.24),
  ];
  const bronzeDrumGroup = new THREE.Group();
  bronzeDrumGroup.name = 'Rotating_DongSon_BronzeDrum';
  bronzeDrumGroup.position.y = 1.66;

  const drumBody = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.LatheGeometry(drumProfile, 28)),
    ctx.materials.ancientBronze,
  );
  bronzeDrumGroup.add(drumBody);

  const drumTopFace = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(1.23, 1.23, 0.06, 28)),
    drumMat,
  );
  drumTopFace.position.y = 1.25;
  // Display tilt angled toward the main avenue so viewers immediately admire the glowing sunburst face
  bronzeDrumGroup.rotation.z = -0.34;
  bronzeDrumGroup.rotation.x = 0.28;
  bronzeDrumGroup.add(drumTopFace);
  westGroup.add(bronzeDrumGroup);

  group.add(westGroup);
  ctx.registry.registerCircle(westIsletX, westIsletZ, 4.8, 'building', 'west_islet_thuy_dinh');
  ctx.recordAnchor('west_islet_deck', 'WestIsletThuyDinh', getTerrainHeight(westIsletX, westIsletZ), -1.96, 'downward');

  // Curved lacquered wooden bridge & stepping stones connecting Rosewood Avenue -> West Islet
  const buildCurvedConnectingWalkway = (side: -1 | 1, label: string) => {
    const startX = side * 9.8;
    const startZ = 33.4;
    const midX = side * 13.6;
    const midZ = 29.8;
    const endX = side * 14.6;
    const endZ = 28.0;
    const steps = 6;
    const stepGeo = ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.66, 0.78, 1.95, 8));
    const glowRimGeo = ctx.scope.trackGeometry(new THREE.TorusGeometry(0.64, 0.035, 6, 16));

    for (let s = 0; s < steps; s++) {
      const t = s / (steps - 1);
      const inv = 1 - t;
      const sx = inv * inv * startX + 2 * inv * t * midX + t * t * endX;
      const sz = inv * inv * startZ + 2 * inv * t * midZ + t * t * endZ;
      const archY = Math.sin(t * Math.PI) * 0.24 + 0.08;

      const stone = new THREE.Mesh(stepGeo, ctx.materials.rosewoodPolished);
      stone.position.set(sx, archY - 0.87, sz);
      stone.receiveShadow = true;
      group.add(stone);

      const rim = new THREE.Mesh(glowRimGeo, ctx.materials.goldLeaf24K);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(sx, archY + 0.11, sz);
      group.add(rim);
    }
    ctx.recordAnchor(`walkway_${label}`, 'ConnectingWalkway', WATER_LEVEL_Y, -1.78, 'downward');
  };
  buildCurvedConnectingWalkway(-1, 'west');

  // =========================================================================
  // 4. EXPLORATION HOOK 2 (EAST ISLET: +18.5, 27.0)
  //    Vuon Tre Dem (Vertex-Shader Wind Bamboo) + Den Keo Quan & Cobalt Ceramics
  // =========================================================================
  const eastIsletX = 18.5;
  const eastIsletZ = 27.0;
  const eastGroup = new THREE.Group();
  eastGroup.name = 'EastIslet_VuonTreDem_GomSu';
  eastGroup.position.set(eastIsletX, 0.0, eastIsletZ);

  const eastDeck = new THREE.Mesh(isletBaseGeo, ctx.materials.darkStonePlinth);
  eastDeck.position.y = -0.76;
  eastDeck.receiveShadow = true;
  eastGroup.add(eastDeck);

  const eastRim = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(4.62, 4.62, 0.12, 8)),
    ctx.materials.nacreJadeEmerald,
  );
  eastRim.position.y = 0.42;
  eastGroup.add(eastRim);

  // Stylized Night Bamboo Grove (76 slender culms + crossed feathery bamboo frond cards with Vertex Shader wind)
  const bambooCount = 76;
  const bambooStalkGeo = ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.042, 0.068, 5.4, 6, 8));
  bambooStalkGeo.translate(0, 2.7, 0); // pivot at ground base

  const bambooSeeds = new Float32Array(bambooCount * 3); // phase, bendAmp, tint
  const bambooStalkMat = ctx.scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0x265c4b,
      roughness: 0.34,
      metalness: 0.08,
      clearcoat: 0.65,
      clearcoatRoughness: 0.22,
      emissive: new THREE.Color(0x0b221a),
      emissiveIntensity: 0.35,
    }),
  );
  bambooStalkMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 aBambooSeed;
        uniform float uTime;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float hNorm = clamp(transformed.y / 5.4, 0.0, 1.0);
        float sway = pow(hNorm, 1.85) * aBambooSeed.y * sin(uTime * 1.35 + aBambooSeed.x);
        float swayZ = pow(hNorm, 1.85) * aBambooSeed.y * 0.65 * cos(uTime * 1.1 + aBambooSeed.x * 1.4);
        transformed.x += sway;
        transformed.z += swayZ;`,
      );
  };
  bambooStalkMat.customProgramCacheKey = () => 'night_bamboo_wind_v2';

  const bambooMesh = new THREE.InstancedMesh(bambooStalkGeo, bambooStalkMat, bambooCount);
  bambooMesh.name = 'Instanced_NightBamboo_Stalks';

  // Feathery East Asian bamboo leaf fronds (crossed curved planes with alpha-cutout leaf texture)
  const frondTex = createBambooFrondTexture(ctx.scope);
  const frondPlaneA = new THREE.PlaneGeometry(1.75, 1.75, 2, 2);
  frondPlaneA.translate(0, 4.75, 0);
  const frondPlaneB = new THREE.PlaneGeometry(1.75, 1.75, 2, 2);
  frondPlaneB.rotateY(Math.PI * 0.5);
  frondPlaneB.translate(0, 4.75, 0);

  // Merge the two crossed planes into one lean BufferGeometry for InstancedMesh
  const posA = frondPlaneA.attributes.position.array as Float32Array;
  const posB = frondPlaneB.attributes.position.array as Float32Array;
  const uvA = frondPlaneA.attributes.uv.array as Float32Array;
  const uvB = frondPlaneB.attributes.uv.array as Float32Array;
  const idxA = frondPlaneA.index!.array;
  const idxB = frondPlaneB.index!.array;

  const mergedPos = new Float32Array(posA.length + posB.length);
  mergedPos.set(posA, 0);
  mergedPos.set(posB, posA.length);

  const mergedUv = new Float32Array(uvA.length + uvB.length);
  mergedUv.set(uvA, 0);
  mergedUv.set(uvB, uvA.length);

  const vertOffset = posA.length / 3;
  const mergedIdx = new Uint16Array(idxA.length + idxB.length);
  mergedIdx.set(idxA, 0);
  for (let i = 0; i < idxB.length; i++) {
    mergedIdx[idxA.length + i] = idxB[i] + vertOffset;
  }

  const leafClusterGeo = ctx.scope.trackGeometry(new THREE.BufferGeometry());
  leafClusterGeo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
  leafClusterGeo.setAttribute('uv', new THREE.BufferAttribute(mergedUv, 2));
  leafClusterGeo.setIndex(new THREE.BufferAttribute(mergedIdx, 1));
  leafClusterGeo.computeVertexNormals();
  frondPlaneA.dispose();
  frondPlaneB.dispose();

  const bambooLeafMat = ctx.scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      ...(frondTex ? { map: frondTex } : { color: 0x2a6955 }),
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.52,
      metalness: 0.04,
      emissive: new THREE.Color(0x133028),
      emissiveIntensity: 0.45,
    }),
  );
  bambooLeafMat.onBeforeCompile = bambooStalkMat.onBeforeCompile;
  bambooLeafMat.customProgramCacheKey = () => 'night_bamboo_fronds_v2';

  const bambooLeavesMesh = new THREE.InstancedMesh(leafClusterGeo, bambooLeafMat, bambooCount);
  bambooLeavesMesh.name = 'Instanced_NightBamboo_Canopy';

  const rngBamboo = mulberry32(99081);
  for (let i = 0; i < bambooCount; i++) {
    // Frame the rear/outer East crescent cleanly so the illuminated Den Keo Quan shines unblocked toward the bridge
    const arcAng = -Math.PI * 0.55 + rngBamboo() * Math.PI * 1.15;
    const rad = 2.85 + rngBamboo() * 1.55;
    const bx = Math.cos(arcAng) * rad;
    const bz = Math.sin(arcAng) * rad;
    const hScale = 0.72 + rngBamboo() * 0.62;

    dummy.position.set(bx, 0.36, bz);
    dummy.rotation.set((rngBamboo() - 0.5) * 0.08, rngBamboo() * Math.PI * 2, (rngBamboo() - 0.5) * 0.08);
    dummy.scale.set(0.85 + rngBamboo() * 0.3, hScale, 0.85 + rngBamboo() * 0.3);
    dummy.updateMatrix();

    bambooMesh.setMatrixAt(i, dummy.matrix);
    bambooLeavesMesh.setMatrixAt(i, dummy.matrix);

    bambooSeeds[i * 3 + 0] = rngBamboo() * Math.PI * 2;
    bambooSeeds[i * 3 + 1] = 0.16 + rngBamboo() * 0.24;
    bambooSeeds[i * 3 + 2] = rngBamboo();
  }
  const bambooAttr = new THREE.InstancedBufferAttribute(bambooSeeds, 3);
  bambooStalkGeo.setAttribute('aBambooSeed', bambooAttr);
  leafClusterGeo.setAttribute('aBambooSeed', bambooAttr);
  bambooMesh.instanceMatrix.needsUpdate = true;
  bambooLeavesMesh.instanceMatrix.needsUpdate = true;
  eastGroup.add(bambooMesh);
  eastGroup.add(bambooLeavesMesh);

  // Centerpiece Showcase: Elevated Rotating Hexagonal Den Keo Quan + Cobalt/Gold Ceramics
  const showcasePlinth = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(1.55, 1.84, 1.05, 8)),
    ctx.materials.rosewoodPolished,
  );
  showcasePlinth.position.y = 0.94;
  eastGroup.add(showcasePlinth);

  const denKeoQuanGroup = new THREE.Group();
  denKeoQuanGroup.name = 'Rotating_DenKeoQuan_Lantern';
  denKeoQuanGroup.position.y = 3.25;

  // Support tripod pillar under Den Keo Quan
  const lanternPole = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(0.1, 0.16, 1.85, 8)),
    ctx.materials.goldLeaf24K,
  );
  lanternPole.position.y = 2.25;
  eastGroup.add(lanternPole);

  const dkqTex = createDenKeoQuanTexture(ctx.scope);
  const dkqMat = ctx.scope.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      ...(dkqTex ? { map: dkqTex, emissiveMap: dkqTex } : {}),
      emissive: new THREE.Color(0xffad3c),
      emissiveIntensity: 1.55,
      roughness: 0.32,
      metalness: 0.05,
    }),
  );

  const dkqDrum = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(1.04, 1.04, 1.72, 6)),
    dkqMat,
  );
  denKeoQuanGroup.add(dkqDrum);

  const dkqRoof = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.ConeGeometry(1.38, 0.64, 6)),
    ctx.materials.vermilionLacquer,
  );
  dkqRoof.position.y = 1.18;
  denKeoQuanGroup.add(dkqRoof);

  const dkqBaseRing = new THREE.Mesh(
    ctx.scope.trackGeometry(new THREE.CylinderGeometry(1.12, 0.82, 0.28, 6)),
    ctx.materials.goldLeaf24K,
  );
  dkqBaseRing.position.y = -0.96;
  denKeoQuanGroup.add(dkqBaseRing);
  eastGroup.add(denKeoQuanGroup);

  // Pair of Glossy Cobalt-Blue & 24K Gold Porcelain Vases flanking the Den Keo Quan
  const vaseTex = createCobaltCeramicTexture(ctx.scope);
  const vaseMat = ctx.scope.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: vaseTex ? 0xffffff : 0x224a8c,
      ...(vaseTex ? { map: vaseTex } : {}),
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
  );
  const vaseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.28, 0.0),
    new THREE.Vector2(0.24, 0.14),
    new THREE.Vector2(0.46, 0.54),
    new THREE.Vector2(0.42, 0.92),
    new THREE.Vector2(0.18, 1.18),
    new THREE.Vector2(0.26, 1.42),
    new THREE.Vector2(0.22, 1.44),
  ];
  const vaseGeo = ctx.scope.trackGeometry(new THREE.LatheGeometry(vaseProfile, 20));
  for (const [vx, vz, vs] of [
    [-1.28, 0.78, 1.15],
    [1.28, 0.78, 1.05],
  ]) {
    const vase = new THREE.Mesh(vaseGeo, vaseMat);
    vase.position.set(vx, 0.44, vz);
    vase.scale.setScalar(vs);
    eastGroup.add(vase);
  }

  group.add(eastGroup);
  ctx.registry.registerCircle(eastIsletX, eastIsletZ, 4.8, 'building', 'east_islet_vuon_tre');
  ctx.recordAnchor('east_islet_deck', 'EastIsletVuonTre', getTerrainHeight(eastIsletX, eastIsletZ), -1.96, 'downward');
  buildCurvedConnectingWalkway(1, 'east');

  // =========================================================================
  // 5. MULTI-LAYER INK-WASH MOUNTAIN SILHOUETTES & VALLEY MIST BACKDROP
  // =========================================================================
  const mountainLayers = [
    { radius: 245, height: 42, baseColor: 0x0c1326, topColor: 0x1a2846, seed: 11.2, freq: 7 },
    { radius: 295, height: 64, baseColor: 0x090e1c, topColor: 0x15223c, seed: 23.7, freq: 5 },
    { radius: 348, height: 86, baseColor: 0x060a14, topColor: 0x101a30, seed: 39.4, freq: 4 },
  ];

  for (let layerIdx = 0; layerIdx < mountainLayers.length; layerIdx++) {
    const cfg = mountainLayers[layerIdx];
    const segs = 96;
    const mGeo = ctx.scope.trackGeometry(
      new THREE.CylinderGeometry(cfg.radius, cfg.radius, cfg.height, segs, 6, true),
    );
    const pos = mGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const hNorm = (vy + cfg.height * 0.5) / cfg.height;
      // Sculpt undulating layered mountain peaks (trung diep son thuy)
      const peak =
        0.52 +
        0.26 * Math.sin(ang * cfg.freq + cfg.seed) +
        0.14 * Math.sin(ang * (cfg.freq * 2 + 1) - cfg.seed * 0.6) +
        0.08 * Math.cos(ang * (cfg.freq * 3 + 2) + cfg.seed * 1.4);
      pos.setY(i, -6.0 + hNorm * cfg.height * peak);
    }
    mGeo.computeVertexNormals();

    const mMat = ctx.scope.trackMaterial(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        fog: false,
        uniforms: {
          uBaseColor: { value: new THREE.Color(cfg.baseColor) },
          uTopColor: { value: new THREE.Color(cfg.topColor) },
          uMistColor: { value: new THREE.Color(NIGHT_HORIZON_COLOR) },
          uMaxHeight: { value: cfg.height },
          uAlpha: { value: 0.92 - layerIdx * 0.14 },
        },
        vertexShader: `
          varying float vWorldY;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldY = wp.y;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uBaseColor;
          uniform vec3 uTopColor;
          uniform vec3 uMistColor;
          uniform float uMaxHeight;
          uniform float uAlpha;
          varying float vWorldY;
          void main() {
            float h = clamp((vWorldY + 6.0) / uMaxHeight, 0.0, 1.0);
            vec3 col = mix(uMistColor, mix(uBaseColor, uTopColor, smoothstep(0.18, 0.92, h)), smoothstep(0.0, 0.32, h));
            // Subtle silvery ink-wash ridge mist near summit outline
            float rim = smoothstep(0.65, 0.98, h) * 0.16;
            col += vec3(0.32, 0.44, 0.64) * rim;
            gl_FragColor = vec4(col, uAlpha);
          }
        `,
      }),
    );

    const ring = new THREE.Mesh(mGeo, mMat);
    ring.name = `InkWashMountainRing_${layerIdx + 1}`;
    group.add(ring);
  }

  // Drifting valley mist ribbon hovering gently along the distant mountain foot
  const mistGeo = ctx.scope.trackGeometry(new THREE.CylinderGeometry(228, 228, 18, 64, 1, true));
  const mistMat = ctx.scope.trackMaterial(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: { uTime },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float wave = 0.5 + 0.5 * sin(vUv.x * 31.415 + uTime * 0.08 + sin(vUv.x * 12.5 - uTime * 0.05) * 1.4);
          float vertFade = sin(vUv.y * 3.14159);
          float alpha = wave * vertFade * 0.24;
          gl_FragColor = vec4(0.16, 0.22, 0.36, alpha);
        }
      `,
    }),
  );
  const valleyMist = new THREE.Mesh(mistGeo, mistMat);
  valleyMist.name = 'ValleyNightMistRibbon';
  valleyMist.position.y = 5.5;
  group.add(valleyMist);

  parent.add(group);

  return {
    group,
    update(delta: number, elapsed: number) {
      uTime.value = elapsed;
      // Rotate Dong Son Bronze Drum & Den Keo Quan carousel smoothly
      bronzeDrumGroup.rotation.y += delta * 0.34;
      denKeoQuanGroup.rotation.y += delta * 0.42;

      // Gentle breeze sway on the 4 suspended Ben Thuy Dinh lanterns
      for (let i = 0; i < westLanterns.length; i++) {
        westLanterns[i].rotation.z = Math.sin(elapsed * 1.35 + i * 1.4) * 0.085;
        westLanterns[i].rotation.x = Math.cos(elapsed * 1.1 + i * 1.1) * 0.06;
      }
    },
  };
}
