import * as THREE from 'three';
import {
  WeatherMode
} from '../../../shaders/livingNatureSystem';
import { createAlpillesRidgeMaterial } from '../../../shaders/starryGroundShader';
import {
  SN_FIREFLIES_FOG_TINT,
  SN_MIST_FOG_TINT,
  SN_MIST_HORIZON_TINT,
  SN_RAIN_FOG_TINT,
  SN_RAIN_HORIZON_TINT,
  SN_RAIN_SKY_BOTTOM_TINT,
  SN_RAIN_SKY_TOP_TINT,
  StarryNightScene,
  getStarryNightHeight,
  getStarryNightLandscapeHeight
} from '../StarryNightScene';
import {
  getStreamCenterX,
  getTownRoadCenterX
} from '../starryNightTownBuilder';

export function buildSwirlFireflies(this: StarryNightScene): void {
    const ambientCount = 280;
    const focalAnchors: Array<[number, number, number, number]> = [
      [1.2, -24.5, 4.6, 16], // Central Village Fountain
      [-9.2, -21.2, 4.8, 16], // Café Terrace Plaza
      [-16.5, -10.5, 5.2, 12], // Monumental Cypress Foot
      [getStreamCenterX(4.0), 4.0, 4.4, 12], // Rhone Stream Footbridge
      [getTownRoadCenterX(8.0), 8.0, 4.5, 12], // Foreground Spawn Road Bend
      [9.0, -43.5, 5.0, 12] // Saint-Rémy Church Forecourt
    ];
    const focalTotal = focalAnchors.reduce((acc, a) => acc + a[3], 0);
    const count = ambientCount + focalTotal;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const seeds = new Float32Array(count);

    for (let i = 0; i < ambientCount; i++) {
      const r1 = Math.abs(Math.sin(i * 12.9898 + 1.1) * 43758.5453) % 1.0;
      const r2 = Math.abs(Math.sin(i * 78.233 + 2.3) * 19341.123) % 1.0;
      const r3 = Math.abs(Math.cos(i * 37.719 + 0.5) * 28411.713) % 1.0;

      const angle = r1 * Math.PI * 2;
      const radius = 5.0 + Math.sqrt(r2) * 52.0;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius - 10.0;
      const groundY = getStarryNightHeight(x, z);
      const y = groundY + 0.6 + r3 * 3.8;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      phases[i] = r1;
      seeds[i] = r2;
    }

    let fi = ambientCount;
    for (let a = 0; a < focalAnchors.length; a++) {
      const [ax, az, rad, n] = focalAnchors[a];
      for (let k = 0; k < n; k++) {
        const idx = fi;
        const r1 = Math.abs(Math.sin(idx * 17.31 + a * 3.7) * 43758.5453) % 1.0;
        const r2 = Math.abs(Math.cos(idx * 53.19 + k * 1.9) * 19341.123) % 1.0;
        const r3 = Math.abs(Math.sin(idx * 29.43 + a * 5.1) * 28411.713) % 1.0;
        const ang = r1 * Math.PI * 2;
        const dist = 0.6 + Math.sqrt(r2) * rad;
        const x = ax + Math.cos(ang) * dist;
        const z = az + Math.sin(ang) * dist;
        const y = getStarryNightHeight(x, z) + 0.75 + r3 * 2.6;
        positions[idx * 3] = x;
        positions[idx * 3 + 1] = y;
        positions[idx * 3 + 2] = z;
        phases[idx] = r1;
        seeds[idx] = r2;
        fi++;
      }
    }

    const fireflyGeo = new THREE.BufferGeometry();
    fireflyGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    fireflyGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    fireflyGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    fireflyGeo.computeBoundingSphere();

    this.fireflyMaterial = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0.0 },
          uAudioEnergy: { value: 0.0 }
        }
      ]),
      fog: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        #include <fog_pars_vertex>
        uniform float uTime;
        uniform float uAudioEnergy;
        attribute float aPhase;
        attribute float aSeed;
        varying float vPulse;
        varying float vSeed;

        void main() {
          vSeed = aSeed;
          float t = uTime * (0.45 + 0.35 * aSeed) + aPhase * 6.28318;

          // Curl-swirl elliptical hover path matching Van Gogh eddies
          vec3 p = position;
          p.x += sin(t * 0.85 + p.z * 0.08) * 1.45 + cos(t * 0.35) * 0.65;
          p.z += cos(t * 0.78 + p.x * 0.08) * 1.45 + sin(t * 0.32) * 0.65;
          p.y += sin(t * 1.35 + aPhase * 12.0) * 0.55;

          float audioBoost = 1.0 + clamp(uAudioEnergy, 0.0, 1.5) * 0.45;
          vPulse = (0.42 + 0.58 * (0.5 + 0.5 * sin(uTime * (2.4 + aSeed * 2.2) + aPhase * 19.0))) * audioBoost;

          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = clamp((210.0 * (0.75 + 0.5 * vPulse)) / max(-mvPosition.z, 1.0), 4.0, 22.0);
          #include <fog_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        #include <fog_pars_fragment>
        varying float vPulse;
        varying float vSeed;

        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          if (d > 0.5) discard;

          float core = exp(-d * d * 26.0);
          float halo = (1.0 - smoothstep(0.05, 0.5, d)) * 0.48;
          vec3 warmGold = vec3(1.15, 0.86, 0.24);
          vec3 chartreuse = vec3(0.74, 1.05, 0.32);
          vec3 col = mix(warmGold, chartreuse, vSeed * 0.45);
          gl_FragColor = vec4(col * (core + halo) * vPulse, (core + halo * 0.7) * vPulse);
          #include <fog_fragment>
        }
      `
    });

    const fireflyPoints = new THREE.Points(fireflyGeo, this.fireflyMaterial);
    fireflyPoints.name = 'SwirlFireflies';
    fireflyPoints.frustumCulled = false;
    this.scene.add(fireflyPoints);
  }

export function buildAlpillesRidges(this: StarryNightScene): void {
    this.ridgeMaterials = [];
    const moonDir = new THREE.Vector3(115, 125, -165);

    // 3 true 3D subdivided craggy Provençal Alpilles limestone mountain rings outside r=114m
    const ridgeConfigs = [
      { rInner: 117, rCrest: 148, rOuter: 184, basePeak: 27.5, amp: 17.5, seed: 0.9 },
      { rInner: 160, rCrest: 200, rOuter: 240, basePeak: 39.5, amp: 22.0, seed: 2.3 },
      { rInner: 210, rCrest: 252, rOuter: 294, basePeak: 52.0, amp: 26.0, seed: 4.1 }
    ];

    ridgeConfigs.forEach((cfg, idx) => {
      const angSegs = 384;
      const rows = 21; // dense serrated limestone crags, rocky buttresses & forested foothill spurs
      const cols = angSegs + 1;
      const positions = new Float32Array(cols * rows * 3);
      const uvs = new Float32Array(cols * rows * 2);
      const indices: number[] = [];

      for (let i = 0; i < cols; i++) {
        const theta = ((i % angSegs) / angSegs) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        // theta=0 corresponds to North (-Z)
        const northMask = 0.36 + 0.64 * (0.5 + 0.5 * cosT);
        // Multi-octave ridged multifractal skyline for jagged Provençal Alpilles limestone peaks (Les Baux / Mont Gaussier)
        const h1 = Math.sin(theta * 2.0 + cfg.seed) * 0.34;
        const h2 = Math.cos(theta * 3.0 - cfg.seed * 0.7) * 0.28;
        const ridge1 = Math.pow(1.0 - Math.abs(Math.sin(theta * 5.0 + cfg.seed * 1.4)), 1.7) * 0.44;
        const ridge2 = Math.pow(1.0 - Math.abs(Math.cos(theta * 11.0 - idx * 1.2 + cfg.seed)), 1.9) * 0.30;
        const ridge3 = (1.0 - Math.abs(Math.sin(theta * 19.0 + idx * 2.1))) * 0.18;
        const cragDetail =
          Math.sin(theta * 31.0 + idx * 2.7) * 0.10 +
          Math.cos(theta * 47.0 - cfg.seed) * 0.07 +
          Math.sin(theta * 71.0 + idx * 1.3) * 0.04;
        const peakY =
          (cfg.basePeak + (h1 + h2 + ridge1 + ridge2 + ridge3 + cragDetail) * cfg.amp) * northMask +
          (1.0 - northMask) * (13.0 + idx * 5.0);

        const spur =
          Math.sin(theta * 8.0 + cfg.seed * 2.1) * 7.2 +
          Math.cos(theta * 17.0 - idx) * 4.4 +
          Math.sin(theta * 29.0 + cfg.seed) * 2.2;
        const benchStep = (j: number) =>
          Math.sin(theta * 14.0 + j * 1.9) * 1.85 +
          (1.0 - Math.abs(Math.cos(theta * 24.0 - j))) * 1.35 +
          Math.sin(theta * 38.0 + j * 0.8) * 0.65;
        const profile: Array<[number, number, number]> = [
          [cfg.rInner, -8.0, 0.0],
          [THREE.MathUtils.lerp(cfg.rInner, cfg.rCrest, 0.08) + spur * 0.32, peakY * 0.07 + benchStep(1) * 0.35, 0.07],
          [THREE.MathUtils.lerp(cfg.rInner, cfg.rCrest, 0.16) + spur * 0.48, peakY * 0.14 + benchStep(2) * 0.50, 0.14],
          [THREE.MathUtils.lerp(cfg.rInner, cfg.rCrest, 0.24) + spur * 0.65, peakY * 0.22 + benchStep(3) * 0.65, 0.22],
          [THREE.MathUtils.lerp(cfg.rInner, cfg.rCrest, 0.33) + spur * 0.78, peakY * 0.32 + benchStep(4) * 0.85, 0.32],
          [THREE.MathUtils.lerp(cfg.rInner, cfg.rCrest, 0.42) + spur * 0.72, peakY * 0.42 + benchStep(5) * 0.95, 0.42],
          [THREE.MathUtils.lerp(cfg.rInner, cfg.rCrest, 0.52) + spur * 0.62, peakY * 0.54 + benchStep(6) * 1.00, 0.54],
          [THREE.MathUtils.lerp(cfg.rInner, cfg.rCrest, 0.64) + spur * 0.50, peakY * 0.66 + benchStep(7) * 0.85, 0.66],
          [THREE.MathUtils.lerp(cfg.rInner, cfg.rCrest, 0.76) + spur * 0.38, peakY * 0.78 + benchStep(8) * 0.65, 0.78],
          [THREE.MathUtils.lerp(cfg.rInner, cfg.rCrest, 0.88) + spur * 0.26, peakY * 0.90 + benchStep(9) * 0.45, 0.90],
          [cfg.rCrest + spur * 0.18, peakY, 1.0],
          [THREE.MathUtils.lerp(cfg.rCrest, cfg.rOuter, 0.12) + spur * 0.24, peakY * 0.88 + benchStep(11) * 0.45, 0.88],
          [THREE.MathUtils.lerp(cfg.rCrest, cfg.rOuter, 0.24) + spur * 0.34, peakY * 0.74 + benchStep(12) * 0.65, 0.74],
          [THREE.MathUtils.lerp(cfg.rCrest, cfg.rOuter, 0.36) + spur * 0.42, peakY * 0.60 + benchStep(13) * 0.75, 0.60],
          [THREE.MathUtils.lerp(cfg.rCrest, cfg.rOuter, 0.48) + spur * 0.46, peakY * 0.46 + benchStep(14) * 0.70, 0.46],
          [THREE.MathUtils.lerp(cfg.rCrest, cfg.rOuter, 0.60) + spur * 0.40, peakY * 0.32 + benchStep(15) * 0.55, 0.32],
          [THREE.MathUtils.lerp(cfg.rCrest, cfg.rOuter, 0.72) + spur * 0.32, peakY * 0.20 + benchStep(16) * 0.40, 0.20],
          [THREE.MathUtils.lerp(cfg.rCrest, cfg.rOuter, 0.82), peakY * 0.12, 0.12],
          [THREE.MathUtils.lerp(cfg.rCrest, cfg.rOuter, 0.90), peakY * 0.06, 0.06],
          [THREE.MathUtils.lerp(cfg.rCrest, cfg.rOuter, 0.96), peakY * 0.02, 0.02],
          [cfg.rOuter, -12.0, 0.0]
        ];

        for (let j = 0; j < rows; j++) {
          const [rad, yVal, vNorm] = profile[j];
          const vIdx = i * rows + j;
          positions[vIdx * 3] = sinT * rad;
          positions[vIdx * 3 + 1] = yVal;
          positions[vIdx * 3 + 2] = -cosT * rad;
          uvs[vIdx * 2] = i / angSegs;
          uvs[vIdx * 2 + 1] = vNorm;
        }
      }

      for (let i = 0; i < angSegs; i++) {
        for (let j = 0; j < rows - 1; j++) {
          const a = i * rows + j;
          const b = (i + 1) * rows + j;
          const c = i * rows + (j + 1);
          const d = (i + 1) * rows + (j + 1);
          indices.push(a, b, c, b, d, c);
        }
      }

      const ridgeGeo = new THREE.BufferGeometry();
      ridgeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      ridgeGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      ridgeGeo.setIndex(indices);
      ridgeGeo.computeVertexNormals();
      ridgeGeo.computeBoundingSphere();

      const ridgeMat = createAlpillesRidgeMaterial(moonDir, idx);
      this.ridgeMaterials.push(ridgeMat);

      const ridgeMesh = new THREE.Mesh(ridgeGeo, ridgeMat);
      ridgeMesh.name = `AlpillesRidge_${idx + 1}`;
      ridgeMesh.receiveShadow = true;
      this.scene.add(ridgeMesh);
    });

    // Distant Provençal Foothill Cypress & Pine Silhouette Groves dotting the lower Alpilles slopes
    if (this.cypressMaterial) {
      const groveGeo = new THREE.CylinderGeometry(0.05, 0.95, 1.0, 7, 4, true);
      groveGeo.translate(0, 0.5, 0);
      groveGeo.computeBoundingSphere();
      const groveCount = 68;
      const groveMesh = new THREE.InstancedMesh(groveGeo, this.cypressMaterial, groveCount);
      groveMesh.name = 'AlpillesFoothillCypressGroves';
      const gDummy = new THREE.Matrix4();
      const gPos = new THREE.Vector3();
      const gQuat = new THREE.Quaternion();
      const gScale = new THREE.Vector3();
      const upVec = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < groveCount; i++) {
        const j1 = Math.abs(Math.sin(i * 23.17 + 0.5) * 43758.5453) % 1.0;
        const j2 = Math.abs(Math.cos(i * 41.89 + 1.1) * 19341.123) % 1.0;
        const az = (i / groveCount) * Math.PI * 2 + (j1 - 0.5) * 0.14;
        const r = 104.0 + j2 * 26.0;
        const gx = Math.sin(az) * r;
        let gz = -Math.cos(az) * r;
        const viaductZ = -66.5 - 3.5 * Math.cos(gx * 0.025);
        if (Math.abs(gz - viaductZ) < 6.5) {
          gz -= 7.5;
        }
        const gy = getStarryNightLandscapeHeight(gx, gz) - 0.4;
        const h = 8.5 + j1 * 7.5;
        const w = 1.1 + j2 * 1.25;
        gPos.set(gx, gy, gz);
        gQuat.setFromAxisAngle(upVec, j1 * Math.PI * 2);
        gScale.set(w, h, w);
        gDummy.compose(gPos, gQuat, gScale);
        groveMesh.setMatrixAt(i, gDummy);
      }
      groveMesh.instanceMatrix.needsUpdate = true;
      this.scene.add(groveMesh);
    }
  }

export function buildValleyMist(this: StarryNightScene): void {
    this.valleyMistMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 }
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        float mHash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 31.4);
          return fract(p.x * p.y);
        }

        float mNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mHash(i), mHash(i + vec2(1.0, 0.0)), u.x),
            mix(mHash(i + vec2(0.0, 1.0)), mHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          vec2 uvFlow = vec2(vUv.x * 6.0 - uTime * 0.025, vUv.y * 2.5);
          float n1 = mNoise(uvFlow);
          float n2 = mNoise(uvFlow * 2.3 + vec2(uTime * 0.015, 2.7));
          float wisps = smoothstep(0.28, 0.86, n1 * 0.65 + n2 * 0.35);

          float edgeX = smoothstep(0.0, 0.34, vUv.x) * (1.0 - smoothstep(0.66, 1.0, vUv.x));
          float edgeY = smoothstep(0.0, 0.42, vUv.y) * (1.0 - smoothstep(0.40, 0.92, vUv.y));
          float alpha = wisps * edgeX * edgeY * 0.075;
          if (alpha < 0.004) discard;

          vec3 mistCol = mix(vec3(0.012, 0.032, 0.110), vec3(0.026, 0.064, 0.195), n2 * 0.65 + vUv.y * 0.35);
          gl_FragColor = vec4(mistCol, alpha);
        }
      `
    });

    const mistGroup = new THREE.Group();
    mistGroup.name = 'ValleyMistBand';

    const mistBands: Array<{ z: number; y: number; w: number; h: number; curveDepth: number }> = [
      { z: -68, y: 1.8, w: 185, h: 11, curveDepth: 22 },
      { z: -85, y: 3.2, w: 220, h: 13, curveDepth: 28 }
    ];

    mistBands.forEach((cfg, idx) => {
      const geo = new THREE.PlaneGeometry(cfg.w, cfg.h, 36, 4);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const nx = x / (cfg.w * 0.5);
        pos.setZ(i, nx * nx * cfg.curveDepth);
      }
      geo.computeBoundingSphere();

      const mesh = new THREE.Mesh(geo, this.valleyMistMaterial!);
      mesh.name = `ValleyMistRibbon_${idx + 1}`;
      mesh.position.set(0, cfg.y, cfg.z);
      mesh.renderOrder = 2;
      mistGroup.add(mesh);
    });

    // Horizontal contoured valley-floor mist blanket so high-elevation (+17m..+40m) views see lush volumetric mist
    const blanketGeo = new THREE.PlaneGeometry(210, 62, 40, 14);
    blanketGeo.rotateX(-Math.PI / 2);
    const bPos = blanketGeo.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
      const wx = bPos.getX(i);
      const wz = bPos.getZ(i) - 82.0;
      const wy = getStarryNightLandscapeHeight(wx, wz) + 2.4 + Math.sin(wx * 0.06) * 0.55;
      bPos.setXYZ(i, wx, wy, wz);
    }
    blanketGeo.computeVertexNormals();
    blanketGeo.computeBoundingSphere();
    const blanketMesh = new THREE.Mesh(blanketGeo, this.valleyMistMaterial!);
    blanketMesh.name = 'ValleyMistFloorBlanket';
    blanketMesh.renderOrder = 2;
    mistGroup.add(blanketMesh);

    this.scene.add(mistGroup);
  }

export function setAtmosphereState(this: StarryNightScene, state: Partial<{ timeOfDay: number; weather: WeatherMode }>): void {
    if (!this.isInitialized || !state || typeof state !== 'object') return;

    const nextHour =
      typeof state.timeOfDay === 'number' && Number.isFinite(state.timeOfDay)
        ? ((state.timeOfDay % 24) + 24) % 24
        : this.atmosphereState.timeOfDay;

    const nextWeather: WeatherMode =
      state.weather === 'clear' ||
      state.weather === 'mist' ||
      state.weather === 'rain' ||
      state.weather === 'fireflies'
        ? state.weather
        : this.atmosphereState.weather;

    this.atmosphereState = { timeOfDay: nextHour, weather: nextWeather };

    // Start from authentic Van Gogh nocturnal baseline
    const skyTop = this.baseSkyTop.clone();
    const skyBottom = this.baseSkyBottom.clone();
    const skyHorizon = this.baseSkyHorizon.clone();
    const fogColor = this.baseFogColor.clone();
    let fogDensity = this.baseFogDensity;
    let swirlSpeed = this.baseSwirlSpeed;
    let moonGlow = this.baseMoonGlow;
    let starMul = 1.0;

    const dirColor = this.baseDirColor.clone();
    let dirIntensity = this.baseDirIntensity;
    const moonDirColor = this.baseMoonDirColor.clone();
    let moonDirIntensity = this.baseMoonDirIntensity;
    const ambientColor = this.baseAmbientColor.clone();
    let ambientIntensity = this.baseAmbientIntensity;
    const hemiSky = this.baseHemiSkyColor.clone();
    const hemiGround = this.baseHemiGroundColor.clone();
    let hemiIntensity = this.baseHemiIntensity;
    let rimIntensity = this.baseRimDirIntensity;
    let godRayStrength: number | null = null;
    let exposureBias = 1.0;

    if (nextHour >= 4.5 && nextHour < 8.5) {
      // Painterly Provence Dawn (Indigo zenith -> golden-rose horizon)
      skyTop.set('#14255c');
      skyBottom.set('#3d5a94');
      skyHorizon.set('#8c6b58');
      fogColor.set('#222a4a');
      dirColor.set('#ffd199');
      dirIntensity = this.baseDirIntensity * 1.15;
      moonDirColor.set('#ffb880');
      moonDirIntensity = this.baseMoonDirIntensity * 0.95;
      ambientColor.set('#3f4d7a');
      ambientIntensity = this.baseAmbientIntensity * 1.12;
      hemiSky.set('#6d86bd');
      hemiIntensity = this.baseHemiIntensity * 1.08;
      moonGlow = this.baseMoonGlow * 0.72;
      starMul = 0.65;
      godRayStrength = 0.16;
    } else if (nextHour >= 8.5 && nextHour < 15.5) {
      // Sunlit Van Gogh Provence Daytime (vivid cobalt-cerulean sky)
      skyTop.set('#18489c');
      skyBottom.set('#3c78c8');
      skyHorizon.set('#6aa0a8');
      fogColor.set('#355684');
      fogDensity = this.baseFogDensity * 0.78;
      dirColor.set('#fff3d1');
      dirIntensity = this.baseDirIntensity * 1.42;
      moonDirColor.set('#b7d5ff');
      moonDirIntensity = this.baseMoonDirIntensity * 1.12;
      ambientColor.set('#5c7bb0');
      ambientIntensity = this.baseAmbientIntensity * 1.32;
      hemiSky.set('#7fa8e0');
      hemiGround.set('#2c3c54');
      hemiIntensity = this.baseHemiIntensity * 1.2;
      moonGlow = this.baseMoonGlow * 0.45;
      starMul = 0.35;
    } else if (nextHour >= 15.5 && nextHour < 19.5) {
      // Golden-Violet Saint-Rémy Twilight
      skyTop.set('#111b4f');
      skyBottom.set('#443875');
      skyHorizon.set('#965c44');
      fogColor.set('#262040');
      dirColor.set('#ff9b63');
      dirIntensity = this.baseDirIntensity * 1.08;
      moonDirColor.set('#f5a673');
      moonDirIntensity = this.baseMoonDirIntensity * 0.92;
      ambientColor.set('#44396b');
      ambientIntensity = this.baseAmbientIntensity * 1.05;
      hemiSky.set('#78639e');
      moonGlow = this.baseMoonGlow * 0.88;
      starMul = 0.82;
      godRayStrength = 0.18;
    }

    // Apply Weather modulation cleanly on top of chosen time-of-day
    let windMul = 1.0;
    let swayMul = 1.0;
    this.weatherFireflyBoost = 0.0;

    if (nextWeather === 'mist') {
      fogDensity *= 1.85;
      fogColor.lerp(SN_MIST_FOG_TINT, 0.48);
      skyHorizon.lerp(SN_MIST_HORIZON_TINT, 0.42);
      moonGlow *= 0.88;
      windMul = 0.72;
      swayMul = 0.80;
    } else if (nextWeather === 'rain') {
      fogDensity *= 1.55;
      fogColor.lerp(SN_RAIN_FOG_TINT, 0.58);
      skyTop.lerp(SN_RAIN_SKY_TOP_TINT, 0.45);
      skyBottom.lerp(SN_RAIN_SKY_BOTTOM_TINT, 0.50);
      skyHorizon.lerp(SN_RAIN_HORIZON_TINT, 0.50);
      dirIntensity *= 0.74;
      moonDirIntensity *= 0.78;
      ambientIntensity *= 0.88;
      rimIntensity *= 0.75;
      moonGlow *= 0.65;
      starMul *= 0.62;
      swirlSpeed *= 1.38;
      windMul = 1.65;
      swayMul = 1.55;
      godRayStrength = 0.04;
      exposureBias = 0.98;
    } else if (nextWeather === 'fireflies') {
      fogDensity *= 1.12;
      fogColor.lerp(SN_FIREFLIES_FOG_TINT, 0.35);
      starMul *= 1.18;
      moonGlow *= 1.06;
      windMul = 0.75;
      swayMul = 0.82;
      this.weatherFireflyBoost = 1.25;
      exposureBias = 1.03;
    }

    this.starBasePulseMul = starMul;
    this.weatherParticles?.setMode(nextWeather);

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(fogColor);
      this.scene.fog.density = fogDensity;
    }
    if (this.skyMaterial) {
      this.skyMaterial.uniforms.uTopColor.value.copy(skyTop);
      this.skyMaterial.uniforms.uBottomColor.value.copy(skyBottom);
      this.skyMaterial.uniforms.uHorizonColor.value.copy(skyHorizon);
      this.skyMaterial.uniforms.uSwirlSpeed.value = swirlSpeed;
    }
    if (this.moonMaterial?.uniforms?.uGlowIntensity) {
      this.moonMaterial.uniforms.uGlowIntensity.value = moonGlow;
    }
    for (const mat of this.starMaterials) {
      if (mat.uniforms?.uPulseIntensity) {
        mat.uniforms.uPulseIntensity.value = starMul;
      }
    }
    if (this.fireflyMaterial?.uniforms?.uAudioEnergy) {
      this.fireflyMaterial.uniforms.uAudioEnergy.value = Math.min(
        2.0,
        this.lastAudioMidTreble + this.weatherFireflyBoost
      );
    }

    if (this.directionalLight) {
      this.directionalLight.color.copy(dirColor);
      this.directionalLight.intensity = dirIntensity;
    }
    if (this.moonDirectionalLight) {
      this.moonDirectionalLight.color.copy(moonDirColor);
      this.moonDirectionalLight.intensity = moonDirIntensity;
    }
    if (this.ambientLight) {
      this.ambientLight.color.copy(ambientColor);
      this.ambientLight.intensity = ambientIntensity;
    }
    if (this.hemiLight) {
      this.hemiLight.color.copy(hemiSky);
      this.hemiLight.groundColor.copy(hemiGround);
      this.hemiLight.intensity = hemiIntensity;
    }
    if (this.rimDirectionalLight) {
      this.rimDirectionalLight.color.copy(this.baseRimDirColor);
      this.rimDirectionalLight.intensity = rimIntensity;
    }

    const baseWindSpeed = this.currentConfig?.wind?.speed ?? 1.5;
    const baseSway = this.currentConfig?.wind?.swayIntensity ?? 0.4;
    if (this.cypressMaterial?.uniforms?.uWindStrength) {
      this.cypressMaterial.uniforms.uWindStrength.value = baseSway * swayMul;
    }
    this.cypressWindStrength.value = baseSway * swayMul;
    if (this.nightGrassMaterial?.uniforms) {
      if (this.nightGrassMaterial.uniforms.uWindStrength) {
        this.nightGrassMaterial.uniforms.uWindStrength.value = baseSway * 0.9 * swayMul;
      }
      if (this.nightGrassMaterial.uniforms.uWindSpeed) {
        this.nightGrassMaterial.uniforms.uWindSpeed.value = baseWindSpeed * windMul;
      }
    }
    if (this.leafDriftMaterial?.uniforms?.uWindSpeed) {
      this.leafDriftMaterial.uniforms.uWindSpeed.value = baseWindSpeed * windMul;
    }

    this.pipeline?.setAtmosphereOverrides({ godRayStrength, exposureBias });
  }
