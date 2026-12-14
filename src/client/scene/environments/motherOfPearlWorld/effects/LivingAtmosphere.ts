import * as THREE from 'three';
import type { ResourceScope } from '../../../framework/ResourceScope';
import { mulberry32 } from '../../../framework/math';
import { WATER_LEVEL_Y } from '../inlayTerrain';

export interface LivingAtmosphereSystem {
  group: THREE.Group;
  update: (elapsed: number) => void;
}

/**
 * Builds the living cultural atmosphere ("Nhip Tho Khi Quyen") entirely GPU-driven
 * via InstancedMesh + custom GLSL Vertex/Fragment shaders for 60 FPS performance:
 * 1. Curling Incense Smoke Wisps (Khoi Tram Huong)
 * 2. Ascending Khong Minh Sky Lanterns (Den Troi, 64 instances)
 * 3. Curl-Drifting Golden Spirit Dust (Bui Vang Linh Quang, 1,500 particles)
 * 4. Falling Apricot & Lotus Petals (Canh Hoa Mai / Sen, 220 instances)
 */
export function createLivingAtmosphere(
  scope: ResourceScope,
  parent: THREE.Group,
): LivingAtmosphereSystem {
  const group = new THREE.Group();
  group.name = 'LivingAtmosphere_System';

  const uTime = { value: 0 };

  // =========================================================================
  // 1. INCENSE SMOKE WISPS (KHOI TRAM HUONG) - Curling GLSL Shader
  // =========================================================================
  const incenseGeo = scope.trackGeometry(new THREE.PlaneGeometry(1.55, 4.8, 8, 28));
  incenseGeo.translate(0, 2.4, 0);

  const incenseMat = scope.trackMaterial(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: { uTime },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 pos = position;
          // Gentle sinuous rising ribbon curl in vertex space
          float h = uv.y;
          pos.x += sin(h * 6.8 - uTime * 0.95) * 0.42 * h;
          pos.z += cos(h * 5.2 - uTime * 0.78) * 0.34 * h;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;

        float iHash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }

        float iNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(iHash(i), iHash(i + vec2(1.0, 0.0)), u.x),
            mix(iHash(i + vec2(0.0, 1.0)), iHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          vec2 uv = vUv;
          float curlX = (uv.x - 0.5) * 2.0 + sin(uv.y * 7.2 - uTime * 0.9) * 0.44;
          float coreMask = exp(-curlX * curlX * 3.8);
          float n1 = iNoise(vec2(uv.x * 3.8, uv.y * 4.5 - uTime * 0.38));
          float n2 = iNoise(vec2(uv.x * 7.4 + 2.1, uv.y * 9.0 - uTime * 0.65));
          float wisp = smoothstep(0.42, 0.86, n1 * 0.62 + n2 * 0.38);

          // Smooth bottom & top UV fade + side edge feathering
          float fadeY = smoothstep(0.0, 0.22, uv.y) * smoothstep(1.0, 0.25, uv.y);
          float fadeX = smoothstep(0.0, 0.25, uv.x) * smoothstep(1.0, 0.75, uv.x);
          float alpha = coreMask * wisp * fadeY * fadeX * 0.24;
          if (alpha < 0.005) discard;

          vec3 warmIncense = mix(vec3(0.76, 0.68, 0.58), vec3(0.54, 0.62, 0.78), uv.y * 0.7);
          gl_FragColor = vec4(warmIncense, alpha);
        }
      `,
    }),
  );

  // Place crossed incense wisps near Tam Quan columns, Palace bronze cauldron, and Palace steps
  const incenseSpots: Array<[number, number, number, number]> = [
    [-3.85, 0.32, 34.45, 0.95], // Tam Quan West column censor
    [3.85, 0.32, 34.45, 0.95],  // Tam Quan East column censor
    [0.0, 2.35, -21.2, 1.25],   // Zone 3 Dinh Huong bronze cauldron
    [-3.1, 2.0, -27.2, 0.88],   // Palace altar west
    [3.1, 2.0, -27.2, 0.88],    // Palace altar east
  ];
  for (let i = 0; i < incenseSpots.length; i++) {
    const [ix, iy, iz, sc] = incenseSpots[i];
    const wispGroup = new THREE.Group();
    wispGroup.name = `IncenseSmokeWisp_${i + 1}`;
    wispGroup.position.set(ix, iy, iz);
    wispGroup.scale.setScalar(sc);

    const p1 = new THREE.Mesh(incenseGeo, incenseMat);
    const p2 = new THREE.Mesh(incenseGeo, incenseMat);
    p2.rotation.y = Math.PI * 0.5;
    wispGroup.add(p1, p2);
    group.add(wispGroup);
  }

  // =========================================================================
  // 2. KHONG MINH SKY LANTERNS (DEN TROI, 64 INSTANCES) - Vertex Shader Loop
  // =========================================================================
  const skyLanternCount = 64;
  const skyLanternGeo = scope.trackGeometry(new THREE.CylinderGeometry(0.46, 0.32, 0.84, 8, 1, false));
  const slData = new Float32Array(skyLanternCount * 4); // x: startY, y: maxHeight, z: speed, w: phase

  const skyLanternMat = scope.trackMaterial(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: true,
      uniforms: { uTime },
      vertexShader: `
        attribute vec4 aLanternMotion;
        uniform float uTime;
        varying float vLocalY;
        varying float vAlpha;
        varying float vFlicker;
        void main() {
          vLocalY = clamp((position.y + 0.42) / 0.84, 0.0, 1.0);
          float startY = aLanternMotion.x;
          float spanY = aLanternMotion.y;
          float spd = aLanternMotion.z;
          float phase = aLanternMotion.w;

          // Seamless vertical loop using mod()
          float cycleY = mod(startY + uTime * spd, spanY);
          float normH = cycleY / spanY;
          vAlpha = smoothstep(0.0, 0.14, normH) * smoothstep(1.0, 0.82, normH);
          vFlicker = 0.88 + 0.12 * sin(uTime * 3.1 + phase * 5.0);

          vec4 wp = instanceMatrix * vec4(position, 1.0);
          wp.y += cycleY;
          wp.x += sin(uTime * 0.24 + phase + normH * 3.2) * 2.4;
          wp.z += cos(uTime * 0.20 + phase * 1.4 + normH * 2.5) * 2.0;

          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying float vLocalY;
        varying float vAlpha;
        varying float vFlicker;
        void main() {
          if (vAlpha < 0.02) discard;
          // Bright golden-amber flame core at bottom fading to warm vermilion silk at crown
          vec3 flameCore = vec3(1.62, 1.14, 0.46);
          vec3 silkTop = vec3(1.08, 0.42, 0.14);
          vec3 col = mix(flameCore, silkTop, smoothstep(0.08, 0.92, vLocalY)) * vFlicker;
          gl_FragColor = vec4(col, vAlpha * 0.94);
        }
      `,
    }),
  );

  const skyLanternMesh = new THREE.InstancedMesh(skyLanternGeo, skyLanternMat, skyLanternCount);
  skyLanternMesh.name = 'Instanced_KhongMinh_SkyLanterns';

  const rngSky = mulberry32(40491);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < skyLanternCount; i++) {
    // Distribute around midground & background sky (with ~45% visible in the forward -Z vista!)
    const forwardBias = i < 30;
    const ang = forwardBias
      ? -Math.PI * 0.88 + rngSky() * Math.PI * 0.76 // northern/western/eastern horizon behind Tam Quan
      : rngSky() * Math.PI * 2;
    const dist = forwardBias ? 26 + rngSky() * 64 : 34 + rngSky() * 88;
    const lx = Math.cos(ang) * dist;
    const lz = 28 + Math.sin(ang) * dist;
    const baseHeight = 5.0 + rngSky() * 6.0;
    const sc = 0.72 + rngSky() * 0.65;

    dummy.position.set(lx, baseHeight, lz);
    dummy.rotation.set(0, rngSky() * Math.PI * 2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    skyLanternMesh.setMatrixAt(i, dummy.matrix);

    const span = 32.0 + rngSky() * 26.0;
    slData[i * 4 + 0] = rngSky() * span;
    slData[i * 4 + 1] = span;
    slData[i * 4 + 2] = 0.42 + rngSky() * 0.55;
    slData[i * 4 + 3] = rngSky() * Math.PI * 2;
  }
  skyLanternGeo.setAttribute('aLanternMotion', new THREE.InstancedBufferAttribute(slData, 4));
  skyLanternMesh.instanceMatrix.needsUpdate = true;
  group.add(skyLanternMesh);

  // =========================================================================
  // 3. GOLDEN SPIRIT DUST (BUI VANG LINH QUANG, 1,500 PARTICLES)
  //    Curl-like trigonometric turbulence around lantern pools & bridge
  // =========================================================================
  const dustCount = 1500;
  const dustGeo = scope.trackGeometry(new THREE.BufferGeometry());
  const dustPos = new Float32Array(dustCount * 3);
  const dustSeed = new Float32Array(dustCount * 3); // phase, size, speed

  const rngDust = mulberry32(88012);
  for (let i = 0; i < dustCount; i++) {
    // Concentrate 65% around Avenue, Tam Quan, Flanking Lakes & Water Pavilion
    const isCore = i < dustCount * 0.65;
    const dx = isCore ? (rngDust() - 0.5) * 62 : (rngDust() - 0.5) * 140;
    const dy = 0.4 + Math.pow(rngDust(), 1.45) * 16.0;
    const dz = isCore ? -18 + rngDust() * 76 : -56 + rngDust() * 124;

    dustPos[i * 3 + 0] = dx;
    dustPos[i * 3 + 1] = dy;
    dustPos[i * 3 + 2] = dz;

    dustSeed[i * 3 + 0] = rngDust() * Math.PI * 2;
    dustSeed[i * 3 + 1] = 1.6 + Math.pow(rngDust(), 2.2) * 5.2;
    dustSeed[i * 3 + 2] = 0.35 + rngDust() * 0.85;
  }

  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('aDustSeed', new THREE.BufferAttribute(dustSeed, 3));

  const dustMat = scope.trackMaterial(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime,
        uPixelRatio: { value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1 },
      },
      vertexShader: `
        attribute vec3 aDustSeed;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vGlow;

        void main() {
          float phase = aDustSeed.x;
          float sz = aDustSeed.y;
          float spd = aDustSeed.z;

          vec3 p = position;
          // Smooth curl-like trigonometric drift
          float t = uTime * spd + phase;
          p.x += sin(t * 0.8 + p.y * 0.35) * 0.95 + cos(t * 0.45 + p.z * 0.12) * 0.45;
          p.y += sin(t * 0.65 + p.x * 0.22) * 0.55;
          p.z += cos(t * 0.72 + p.x * 0.30) * 0.95;

          vGlow = 0.45 + 0.55 * sin(uTime * (1.8 + spd) + phase * 3.0);

          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          float distAtten = clamp(42.0 / max(4.0, -mvPosition.z), 0.35, 2.2);
          gl_PointSize = clamp(sz * uPixelRatio * distAtten, 1.2, 13.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying float vGlow;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;
          float soft = exp(-d * d * 18.0);
          vec3 goldDust = vec3(1.45, 1.12, 0.48);
          gl_FragColor = vec4(goldDust, soft * vGlow * 0.78);
        }
      `,
    }),
  );

  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.name = 'GoldenSpiritDust_Points';
  group.add(dustPoints);

  // =========================================================================
  // 4. FALLING APRICOT & LOTUS PETALS (220 INSTANCES) - Vertex Shader Tumbling
  // =========================================================================
  const petalCount = 220;
  // Slightly cupped organic petal shape
  const petalGeo = scope.trackGeometry(new THREE.PlaneGeometry(0.14, 0.22, 2, 2));
  const pPos = petalGeo.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    const x = pPos.getX(i);
    const y = pPos.getY(i);
    // Taper tip & gentle concave cup
    const widthTaper = 1.0 - Math.abs(y / 0.11) * 0.55;
    pPos.setX(i, x * widthTaper);
    pPos.setZ(i, (x * x + y * y) * 1.8);
  }
  petalGeo.computeVertexNormals();

  const petalData = new Float32Array(petalCount * 4); // startY, fallSpan, speed, phase
  const petalTint = new Float32Array(petalCount); // 0 = golden apricot (hoa mai), 1 = pink lotus (hoa sen)

  const petalMat = scope.trackMaterial(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime,
        uWaterY: { value: WATER_LEVEL_Y },
      },
      vertexShader: `
        attribute vec4 aPetalMotion;
        attribute float aPetalTint;
        uniform float uTime;
        uniform float uWaterY;
        varying float vTint;
        varying float vAlpha;

        void main() {
          vTint = aPetalTint;
          float startY = aPetalMotion.x;
          float span = aPetalMotion.y;
          float spd = aPetalMotion.z;
          float phase = aPetalMotion.w;

          // Continuous falling loop from top down to water surface
          float drop = mod(startY + uTime * spd, span);
          float worldY = (uWaterY + span) - drop;

          // Smooth fade-in aloft and dissolve gently as petal touches lake surface
          float normDown = drop / span;
          vAlpha = smoothstep(0.0, 0.10, normDown) * smoothstep(uWaterY + 0.05, uWaterY + 1.15, worldY);

          // Tumbling spin around local axes
          float a = uTime * (1.8 + spd * 0.6) + phase;
          float b = uTime * (1.3 + spd * 0.4) + phase * 1.7;
          float ca = cos(a), sa = sin(a);
          float cb = cos(b), sb = sin(b);
          vec3 p = position;
          // Rotate X then Y
          p = vec3(p.x, p.y * ca - p.z * sa, p.y * sa + p.z * ca);
          p = vec3(p.x * cb + p.z * sb, p.y, -p.x * sb + p.z * cb);

          vec4 wp = instanceMatrix * vec4(p, 1.0);
          wp.y = worldY;
          wp.x += sin(uTime * 0.7 + phase + normDown * 6.0) * 1.15;
          wp.z += cos(uTime * 0.55 + phase * 1.3 + normDown * 5.0) * 0.85;

          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying float vTint;
        varying float vAlpha;
        void main() {
          if (vAlpha < 0.02) discard;
          vec3 goldenMai = vec3(1.12, 0.86, 0.30);
          vec3 lotusPink = vec3(1.08, 0.64, 0.78);
          vec3 col = mix(goldenMai, lotusPink, vTint);
          gl_FragColor = vec4(col, vAlpha * 0.88);
        }
      `,
    }),
  );

  const petalMesh = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
  petalMesh.name = 'Instanced_Falling_MaiLotus_Petals';

  const rngPetal = mulberry32(77331);
  for (let i = 0; i < petalCount; i++) {
    const px = (rngPetal() - 0.5) * 56.0;
    const pz = 12.0 + rngPetal() * 44.0;
    const sc = 0.75 + rngPetal() * 0.75;

    dummy.position.set(px, 0, pz);
    dummy.rotation.set(0, rngPetal() * Math.PI * 2, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    petalMesh.setMatrixAt(i, dummy.matrix);

    const span = 12.0 + rngPetal() * 7.0;
    petalData[i * 4 + 0] = rngPetal() * span;
    petalData[i * 4 + 1] = span;
    petalData[i * 4 + 2] = 0.55 + rngPetal() * 0.55;
    petalData[i * 4 + 3] = rngPetal() * Math.PI * 2;
    petalTint[i] = rngPetal() > 0.45 ? 0.0 : 1.0;
  }
  petalGeo.setAttribute('aPetalMotion', new THREE.InstancedBufferAttribute(petalData, 4));
  petalGeo.setAttribute('aPetalTint', new THREE.InstancedBufferAttribute(petalTint, 1));
  petalMesh.instanceMatrix.needsUpdate = true;
  group.add(petalMesh);

  parent.add(group);

  return {
    group,
    update(elapsed: number) {
      uTime.value = elapsed;
    },
  };
}
