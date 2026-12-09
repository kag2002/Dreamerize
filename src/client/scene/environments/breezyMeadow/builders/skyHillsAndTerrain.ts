import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { SpaceConfig } from '../../../../../shared/types/space';
import {
  CLOUD_SHADOW_GLSL
} from '../../../shaders/volumetricCloudShader';
import {
  createGraniteCliffPbrTextures
} from '../../../textures/pbrTextures';
import {
  BreezyMeadowScene,
  getBreezyMeadowHeight,
  getMeadowBrookCenterX
} from '../BreezyMeadowScene';

export function buildSkyAndIBL(this: BreezyMeadowScene, renderer: THREE.WebGLRenderer | undefined, sunDir: THREE.Vector3, config?: SpaceConfig): void {
    const skyGeo = new THREE.SphereGeometry(460, 64, 32);

    const topColor = new THREE.Color(config?.sky?.topColor ?? '#1a56db');
    const bottomColor = new THREE.Color(config?.sky?.bottomColor ?? '#6eb6f8');
    const horizonColor = new THREE.Color(config?.sky?.horizonColor ?? '#d6ecfe');
    this.baseSkyTopColor.copy(topColor);
    this.baseSkyBottomColor.copy(bottomColor);
    this.baseSkyHorizonColor.copy(horizonColor);

    this.skyMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uTopColor: { value: topColor },
        uBottomColor: { value: bottomColor },
        uHorizonColor: { value: horizonColor },
        uSunDirection: { value: sunDir.clone() },
        uSunColor: { value: new THREE.Color('#fffdf4') },
        uNightFactor: { value: 0.0 },
        uGoldenScatterStrength: { value: 1.0 }
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDirection;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldDirection = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uTopColor;
        uniform vec3 uBottomColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDirection;
        uniform vec3 uSunColor;
        uniform float uNightFactor;
        uniform float uGoldenScatterStrength;
        varying vec3 vWorldDirection;

        float skyHash3(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float skyNoise3(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(skyHash3(i + vec3(0,0,0)), skyHash3(i + vec3(1,0,0)), f.x),
                mix(skyHash3(i + vec3(0,1,0)), skyHash3(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(skyHash3(i + vec3(0,0,1)), skyHash3(i + vec3(1,0,1)), f.x),
                mix(skyHash3(i + vec3(0,1,1)), skyHash3(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }

        float skyFbm3(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * skyNoise3(p);
            p = p * 2.04 + vec3(7.3, 11.1, 5.9);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDirection);
          float h = clamp(dir.y, 0.0, 1.0);

          vec3 sky = mix(uHorizonColor, uBottomColor, smoothstep(0.0, 0.28, h));
          sky = mix(sky, uTopColor, smoothstep(0.20, 0.94, h));

          float sunDot = max(dot(dir, uSunDirection), 0.0);
          float horizonBand = exp(-abs(dir.y) * 5.2);
          float sunAzimuthGlow = pow(max(dot(normalize(vec3(dir.x, 0.0, dir.z) + vec3(0.0001)), normalize(vec3(uSunDirection.x, 0.0, uSunDirection.z) + vec3(0.0001))) * 0.5 + 0.5, 0.0), 2.2);
          vec3 goldenScatter = vec3(1.0, 0.89, 0.68) * horizonBand * (0.14 + 0.28 * sunAzimuthGlow) * uGoldenScatterStrength;
          sky += goldenScatter;

          // Subtle twinkling starfield at night (uNightFactor > 0)
          if (uNightFactor > 0.02 && h > 0.04) {
            vec3 starCell = floor(dir * 190.0);
            float starRnd = skyHash3(starCell);
            if (starRnd > 0.992) {
              vec3 cellCenter = normalize(starCell + 0.5);
              float dist = length(dir - cellCenter) * 190.0;
              float twinkle = 0.65 + 0.35 * sin(uTime * 2.4 + starRnd * 62.8);
              float starDot = (1.0 - smoothstep(0.05, 0.45, dist)) * twinkle * smoothstep(0.04, 0.25, h);
              sky += vec3(0.88, 0.93, 1.0) * starDot * uNightFactor * 1.4;
            }
          }

          // High-altitude wispy diagonal cirrus brush streaks across 360°
          vec3 cirrusCoord = vec3(
            dir.x * 5.6 + dir.y * 2.6 - uTime * 0.006,
            dir.y * 12.0,
            dir.z * 5.6 - dir.x * 1.9 + uTime * 0.003
          );
          float streak1 = skyFbm3(cirrusCoord * vec3(1.0, 2.4, 1.0));
          float streak2 = skyNoise3(cirrusCoord * vec3(3.1, 5.8, 3.1) + vec3(3.1));
          float cirrusBand = smoothstep(0.53, 0.83, streak1 * 0.66 + streak2 * 0.34);
          float altitudeMask = smoothstep(0.09, 0.28, h) * (1.0 - smoothstep(0.34, 0.94, h));
          vec3 dayCirrus = mix(vec3(0.96, 0.985, 1.0), vec3(1.0, 0.96, 0.87), pow(sunDot, 2.0) * 0.45);
          vec3 nightCirrus = vec3(0.16, 0.22, 0.36);
          vec3 cirrusColor = mix(dayCirrus, nightCirrus, uNightFactor);
          sky = mix(sky, cirrusColor, cirrusBand * altitudeMask * 0.34);

          float sunDisc = smoothstep(0.9982, 0.9995, sunDot) * mix(2.2, 0.95, uNightFactor);
          float sunCorona = pow(sunDot, 48.0) * mix(0.62, 0.28, uNightFactor) + pow(sunDot, 7.0) * mix(0.20, 0.08, uNightFactor);
          sky += uSunColor * (sunDisc + sunCorona);

          if (dir.y < 0.0) {
            sky = mix(sky, uHorizonColor * 0.92, 1.0 - smoothstep(-0.22, 0.0, dir.y));
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    });

    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    this.skyMesh.name = 'SkyDome';
    this.scene.add(this.skyMesh);

    // Bake THREE.Sky via PMREMGenerator for realistic PBR IBL reflections on bark, stone, timber & foliage
    if (renderer && typeof renderer.getContext === 'function') {
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const skyScene = new THREE.Scene();
        const envSky = new Sky();
        envSky.scale.setScalar(10000);
        const envU = envSky.material.uniforms;
        envU['turbidity'].value = 2.0;
        envU['rayleigh'].value = 1.3;
        envU['mieCoefficient'].value = 0.004;
        envU['mieDirectionalG'].value = 0.82;
        envU['sunPosition'].value.copy(sunDir).normalize();
        skyScene.add(envSky);

        this.envRenderTarget = pmrem.fromScene(skyScene, 0.04);
        this.scene.environment = this.envRenderTarget.texture;
        this.scene.environmentIntensity = 0.72;

        envSky.geometry.dispose();
        envSky.material.dispose();
        pmrem.dispose();
      } catch {
        // Safe fallback under headless mock renderers
      }
    }
  }

export function buildDistantAlpineHills(this: BreezyMeadowScene, renderer: THREE.WebGLRenderer, sunDir: THREE.Vector3): void {
    const radialSegs = 240;
    const ringSegs = 36;
    const innerR = 128.0;
    const outerR = 256.0;

    const positions: number[] = [];
    const radialTs: number[] = [];
    const elevs: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    // Deterministic 2D hash & value noise in world (wx, wz) space (100% 360-degree seam-free)
    const hash2 = (ix: number, iz: number): number => {
      const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
      return n - Math.floor(n);
    };

    const valueNoise2 = (x: number, z: number): number => {
      const ix = Math.floor(x);
      const iz = Math.floor(z);
      const fx = x - ix;
      const fz = z - iz;
      const ux = fx * fx * (3.0 - 2.0 * fx);
      const uz = fz * fz * (3.0 - 2.0 * fz);
      const a = hash2(ix, iz);
      const b = hash2(ix + 1, iz);
      const c = hash2(ix, iz + 1);
      const d = hash2(ix + 1, iz + 1);
      return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
    };

    const fbmRolling2D = (x: number, z: number): number => {
      let sum = 0.0;
      let amp = 0.55;
      let px = x;
      let pz = z;
      for (let o = 0; o < 4; o++) {
        sum += valueNoise2(px, pz) * amp;
        const nx = px * 1.65 - pz * 1.18 + 9.3;
        const nz = px * 1.18 + pz * 1.65 + 5.7;
        px = nx;
        pz = nz;
        amp *= 0.50;
      }
      return sum;
    };

    // Musgrave ridged multifractal: builds sharp alpine arete spines, faceted peaks & deep V-couloirs
    const ridgedAlpine2D = (x: number, z: number): number => {
      let sum = 0.0;
      let amp = 0.56;
      let weight = 1.0;
      let px = x;
      let pz = z;
      for (let o = 0; o < 5; o++) {
        let sig = 1.0 - Math.abs(valueNoise2(px, pz) * 2.0 - 1.0);
        sig = sig * sig * weight;
        weight = Math.max(0.18, Math.min(1.0, sig * 1.85));
        sum += sig * amp;
        const nx = px * 1.62 - pz * 1.24 + 13.7;
        const nz = px * 1.24 + pz * 1.62 + 7.9;
        px = nx;
        pz = nz;
        amp *= 0.50;
      }
      return sum;
    };

    const smoothstepFn = (e0: number, e1: number, x: number): number => {
      const k = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return k * k * (3 - 2 * k);
    };

    for (let j = 0; j <= ringSegs; j++) {
      const t = j / ringSegs; // 0 at meadow outer skirt (r=84m), 1 at far alpine crest rim (r=232m)
      const baseR = innerR + (outerR - innerR) * t;

      for (let i = 0; i <= radialSegs; i++) {
        const u = i / radialSegs;
        // CRITICAL SEAM FIX: i === radialSegs uses iWrap === 0 so vertex positions are bit-for-bit identical at the seam!
        const iWrap = i % radialSegs;
        const ang = (iWrap / radialSegs) * Math.PI * 2;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);

        // Radial-only spur modulation (strictly monotonic in t so rings never fold/self-intersect!)
        const spurEnv = Math.sin(Math.min(1, t / 0.92) * Math.PI) * Math.min(1, t / 0.18);
        const radialButtress =
          Math.sin(ang * 7.0 + 0.4) * 3.2 +
          Math.cos(ang * 13.0 - 0.8) * 1.8;
        const r = baseR + radialButtress * spurEnv;

        const wx = ca * r;
        const wz = sa * r;

        // Ground height of analytical meadow at inner ring so green foothills emerge seamlessly
        const meadowBaseY = getBreezyMeadowHeight(ca * innerR, sa * innerR);

        // Scenic central-north pass (-Z) dips enough for GhibliCloudBank while framing flanking peaks
        const northSector = Math.max(0, -sa);
        const northCenterPass = Math.pow(Math.max(0, -sa) * Math.max(0, 1.0 - Math.abs(ca) * 1.55), 1.35);
        const northPassScale = 1.0 - 0.28 * Math.pow(northSector, 1.45) - 0.18 * northCenterPass;

        const edgeBlend = Math.min(1, t / 0.08);
        const smoothEdge = edgeBlend * edgeBlend * (3 - 2 * edgeBlend);

        // TIER 1: Lush rolling green-and-pine intermediate foothills (r = 85m..135m -> t = 0.02..0.38, height = 12m..28m)
        const foothillRise = Math.sin(Math.min(1, t / 0.22) * (Math.PI * 0.5));
        const foothillSaddle = 1.0 - 0.36 * Math.exp(-Math.pow((t - 0.37) / 0.065, 2.0));
        const foothillEnv = foothillRise * foothillSaddle * (1.0 - smoothstepFn(0.42, 0.66, t) * 0.45);
        const rollingFoothillNoise = fbmRolling2D(wx * 0.018 + 3.1, wz * 0.018 - 4.7);
        const foothillRidges = ridgedAlpine2D(wx * 0.024 - 1.9, wz * 0.024 + 5.2);
        const foothillLift = foothillEnv * (11.5 + rollingFoothillNoise * 11.0 + foothillRidges * 6.5);

        // TIER 2: Distant snow-and-granite Alpine peaks (r = 140m..230m -> t = 0.38..1.0, height = 45m..85m)
        const alpineStart = Math.max(0, (t - 0.35) / 0.65);
        const alpineEnv = Math.pow(Math.sin(Math.min(1, alpineStart / 0.88) * (Math.PI * 0.5)), 1.35);

        const macroRidges = ridgedAlpine2D(wx * 0.0115 - 4.1, wz * 0.0115 + 6.4);
        const secondaryCrags = ridgedAlpine2D(wx * 0.028 + 11.2, wz * 0.028 - 8.3);
        const fineCrags = ridgedAlpine2D(wx * 0.058 - 3.7, wz * 0.058 + 9.4);

        const couloirWave = Math.max(0, 1.0 - Math.abs(Math.sin(wx * 0.019 + wz * 0.016 + macroRidges * 1.3)));
        const couloirCut = Math.pow(couloirWave, 3.0) * 9.0 * alpineEnv;

        const craggyPeak = 32.0 + macroRidges * 38.0 + secondaryCrags * 15.5 + fineCrags * 5.5;
        const alpineLift = Math.max(0, (alpineEnv * craggyPeak - couloirCut) * northPassScale);

        const mountainLift = Math.max(0, (foothillLift + alpineLift) * smoothEdge);
        const farDrop = Math.max(0, t - 0.94) * 52.0;
        const y = meadowBaseY - 0.08 * (1.0 - smoothEdge) + mountainLift - farDrop;

        positions.push(wx, y, wz);
        radialTs.push(t);
        elevs.push(mountainLift);
        uvs.push(u * 20.0, t * 6.0);
      }
    }

    const stride = radialSegs + 1;
    for (let j = 0; j < ringSegs; j++) {
      for (let i = 0; i < radialSegs; i++) {
        const a = j * stride + i;
        const b = (j + 1) * stride + i;
        const c = (j + 1) * stride + (i + 1);
        const d = j * stride + (i + 1);
        indices.push(a, d, b, b, d, c);
      }
    }

    const hillGeo = new THREE.BufferGeometry();
    hillGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    hillGeo.setAttribute('aRadialT', new THREE.Float32BufferAttribute(radialTs, 1));
    hillGeo.setAttribute('aElev', new THREE.Float32BufferAttribute(elevs, 1));
    hillGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    hillGeo.setIndex(indices);
    hillGeo.computeVertexNormals();

    // Average normals across the 360-degree seam so there is zero seam line
    const normAttr = hillGeo.attributes.normal;
    for (let j = 0; j <= ringSegs; j++) {
      const a = j * stride;
      const b = j * stride + radialSegs;
      const nx = (normAttr.getX(a) + normAttr.getX(b)) * 0.5;
      const ny = (normAttr.getY(a) + normAttr.getY(b)) * 0.5;
      const nz = (normAttr.getZ(a) + normAttr.getZ(b)) * 0.5;
      const len = Math.hypot(nx, ny, nz) || 1;
      normAttr.setXYZ(a, nx / len, ny / len, nz / len);
      normAttr.setXYZ(b, nx / len, ny / len, nz / len);
    }
    normAttr.needsUpdate = true;

    const alpineGranite = createGraniteCliffPbrTextures({ size: 512, seed: 6417, renderer, repeatX: 1, repeatY: 1 });
    for (const tex of [alpineGranite.map, alpineGranite.normalMap, alpineGranite.aoMap]) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    }
    this.pbrSets.push(alpineGranite);

    const uniforms = THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0.0 },
        uCloudCoverage: { value: this.currentCloudCoverage },
        uCloudSpeed: { value: this.currentCloudSpeed },
        uNightFactor: { value: 0.0 },
        uFoothillColor: { value: new THREE.Color('#3b7a26') },
        uPastureColor: { value: new THREE.Color('#66ac3c') },
        uMistColor: { value: new THREE.Color('#cbe7fc') },
        uSunDirection: { value: sunDir.clone() },
        uGraniteMap: { value: alpineGranite.map },
        uGraniteNormalMap: { value: alpineGranite.normalMap },
        uGraniteAoMap: { value: alpineGranite.aoMap }
      }
    ]);

    this.distantHillsMaterial = new THREE.ShaderMaterial({
      uniforms,
      fog: true,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        #include <fog_pars_vertex>
        attribute float aRadialT;
        attribute float aElev;
        varying float vRadialT;
        varying float vElev;
        varying vec3 vWorldPosition;
        varying vec3 vWorldNormal;

        void main() {
          vRadialT = aRadialT;
          vElev = aElev;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPos.xyz;
          vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
          vec4 mvPosition = viewMatrix * worldPos;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        #include <fog_pars_fragment>
        uniform float uTime;
        uniform float uCloudCoverage;
        uniform float uCloudSpeed;
        uniform float uNightFactor;
        uniform vec3 uFoothillColor;
        uniform vec3 uPastureColor;
        uniform vec3 uMistColor;
        uniform vec3 uSunDirection;
        uniform sampler2D uGraniteMap;
        uniform sampler2D uGraniteNormalMap;
        uniform sampler2D uGraniteAoMap;
        varying float vRadialT;
        varying float vElev;
        varying vec3 vWorldPosition;
        varying vec3 vWorldNormal;

        ${CLOUD_SHADOW_GLSL}

        float hHash3(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float hHash2(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        float hNoise3(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hHash3(i + vec3(0,0,0)), hHash3(i + vec3(1,0,0)), f.x),
                mix(hHash3(i + vec3(0,1,0)), hHash3(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hHash3(i + vec3(0,0,1)), hHash3(i + vec3(1,0,1)), f.x),
                mix(hHash3(i + vec3(0,1,1)), hHash3(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }

        float hFbm3(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * hNoise3(p);
            p = p * 2.03 + vec3(9.7, 5.3, 11.1);
            a *= 0.5;
          }
          return v;
        }

        float hRockFractureHeight(vec3 wp) {
          vec3 q = vec3(
            wp.x * 0.22 + wp.y * 0.14 - wp.z * 0.08,
            wp.y * 0.32 - wp.x * 0.15 + wp.z * 0.12,
            wp.z * 0.22 + wp.y * 0.11 + wp.x * 0.09
          );
          float fracA = 1.0 - abs(hNoise3(q * 0.85) * 2.0 - 1.0);
          float fracB = 1.0 - abs(hNoise3(q * 2.15 + vec3(4.3, 1.7, 8.9)) * 2.0 - 1.0);
          float dihedral = 1.0 - abs(hNoise3(vec3(wp.x * 0.38, wp.y * 0.19, wp.z * 0.38)) * 2.0 - 1.0);
          float chip = hNoise3(wp * 2.25);
          return fracA * fracA * 0.38 + dihedral * dihedral * 0.32 + fracB * 0.20 + chip * 0.10;
        }

        vec2 hPineCrownCell(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          float minDist = 1.0;
          float idSeed = 0.0;
          for (int y = -1; y <= 1; y++) {
            for (int x = -1; x <= 1; x++) {
              vec2 nb = vec2(float(x), float(y));
              vec2 rnd = vec2(hHash2(i + nb), hHash2(i + nb + vec2(37.2, 19.8)));
              vec2 diff = nb + 0.18 + 0.64 * rnd - f;
              float d = length(diff);
              if (d < minDist) {
                minDist = d;
                idSeed = rnd.x;
              }
            }
          }
          return vec2(minDist, idSeed);
        }

        void main() {
          vec3 baseN = normalize(vWorldNormal);
          vec3 L = normalize(uSunDirection);
          float camDist = length(cameraPosition - vWorldPosition);
          vec3 wp = vWorldPosition;

          // Tier 1 (vRadialT < 0.38, r=84m..138m) = Lush green & pine foothills;
          // Tier 2 (vRadialT >= 0.38, r=140m..232m) = Distant snow & granite Alpine massif
          float alpineZone = smoothstep(0.34, 0.48, vRadialT);

          // World-space triplanar PBR sampling of fractured granite cliff maps
          vec3 triW = pow(abs(baseN), vec3(4.0));
          triW /= max(triW.x + triW.y + triW.z, 1e-4);

          vec2 uvX = wp.zy * 0.042;
          vec2 uvY = wp.xz * 0.042;
          vec2 uvZ = wp.xy * 0.042;

          vec2 uvX2 = wp.zy * 0.135 + vec2(0.37, 0.61);
          vec2 uvY2 = wp.xz * 0.135 + vec2(0.37, 0.61);
          vec2 uvZ2 = wp.xy * 0.135 + vec2(0.37, 0.61);

          vec3 granAlb1 =
            texture2D(uGraniteMap, uvX).rgb * triW.x +
            texture2D(uGraniteMap, uvY).rgb * triW.y +
            texture2D(uGraniteMap, uvZ).rgb * triW.z;
          vec3 granAlb2 =
            texture2D(uGraniteMap, uvX2).rgb * triW.x +
            texture2D(uGraniteMap, uvY2).rgb * triW.y +
            texture2D(uGraniteMap, uvZ2).rgb * triW.z;
          vec3 granAlbedo = mix(granAlb1, granAlb2, 0.45);

          float granAO =
            (texture2D(uGraniteAoMap, uvX).r * triW.x +
             texture2D(uGraniteAoMap, uvY).r * triW.y +
             texture2D(uGraniteAoMap, uvZ).r * triW.z) * 0.65 +
            (texture2D(uGraniteAoMap, uvX2).r * triW.x +
             texture2D(uGraniteAoMap, uvY2).r * triW.y +
             texture2D(uGraniteAoMap, uvZ2).r * triW.z) * 0.35;

          vec3 tnx = (texture2D(uGraniteNormalMap, uvX).xyz * 2.0 - 1.0) * 0.65 + (texture2D(uGraniteNormalMap, uvX2).xyz * 2.0 - 1.0) * 0.45;
          vec3 tny = (texture2D(uGraniteNormalMap, uvY).xyz * 2.0 - 1.0) * 0.65 + (texture2D(uGraniteNormalMap, uvY2).xyz * 2.0 - 1.0) * 0.45;
          vec3 tnz = (texture2D(uGraniteNormalMap, uvZ).xyz * 2.0 - 1.0) * 0.65 + (texture2D(uGraniteNormalMap, uvZ2).xyz * 2.0 - 1.0) * 0.45;
          vec3 triDelta =
            vec3(0.0, tnx.y, tnx.x) * triW.x +
            vec3(tny.x, 0.0, tny.y) * triW.y +
            vec3(tnz.x, tnz.y, 0.0) * triW.z;
          vec3 triNorm = normalize(baseN + triDelta * 0.85);

          float eps = 0.24;
          float hC = hRockFractureHeight(wp);
          float hX = hRockFractureHeight(wp + vec3(eps, 0.0, 0.0));
          float hY = hRockFractureHeight(wp + vec3(0.0, eps, 0.0));
          float hZ = hRockFractureHeight(wp + vec3(0.0, 0.0, eps));
          vec3 rockGrad = vec3(hC - hX, (hC - hY) * 0.80, hC - hZ) / eps;

          float macro3 = hFbm3(vec3(wp.x * 0.028, wp.y * 0.048, wp.z * 0.028));
          float elevNorm = clamp(vElev / 62.0, 0.0, 1.0);
          float rawSlope = clamp(1.0 - abs(baseN.y), 0.0, 1.0);

          // Bare granite rock is restricted primarily to Tier 2 high Alpine peaks & steepest crags
          float rawRockMask = smoothstep(0.22, 0.46, rawSlope * 1.35 + (macro3 - 0.5) * 0.22 + smoothstep(0.32, 0.68, elevNorm) * 0.55);
          float rockMask = rawRockMask * mix(0.10, 1.0, alpineZone);

          vec3 N = normalize(mix(baseN, triNorm, rockMask * 0.62) + rockGrad * mix(0.14, 1.05, rockMask));
          float NdotL = clamp(dot(N, L), 0.0, 1.0);

          float strataGroove = smoothstep(0.12, 0.45, hC);
          float creviceAO = mix(0.45, 1.06, clamp(granAO * 0.62 + strataGroove * 0.38, 0.0, 1.0));

          // Lush rolling green meadow pasture & deciduous/pine woodland on Tier 1 foothills
          float turfGrain = hNoise3(wp * 0.65);
          vec3 sunlitPasture = mix(uFoothillColor, uPastureColor, smoothstep(0.22, 0.78, macro3 * 0.58 + turfGrain * 0.42));
          vec3 warmOliveMeadow = vec3(0.36, 0.58, 0.19);
          vec3 foothillGrassCol = mix(sunlitPasture, warmOliveMeadow, smoothstep(0.08, 0.34, vRadialT) * 0.55);

          // Crisp evergreen pine & spruce forest crowning the upper foothill ridges & sub-alpine valley
          vec2 crownA = hPineCrownCell(wp.xz * 0.48);
          vec2 crownB = hPineCrownCell(wp.xz * 1.12 + vec2(17.4, 9.1));
          float crownShape = (1.0 - smoothstep(0.14, 0.62, crownA.x)) * 0.62 + (1.0 - smoothstep(0.12, 0.58, crownB.x)) * 0.52;
          float treeClusterEnv = smoothstep(0.20, 0.52, hNoise3(vec3(wp.x * 0.065, wp.y * 0.09, wp.z * 0.065)));
          float forestBand = smoothstep(0.06, 0.20, vRadialT) * (1.0 - smoothstep(0.48, 0.70, elevNorm));
          float pineMask = clamp((0.35 + 0.65 * crownShape) * treeClusterEnv * forestBand * (1.0 - rockMask * 0.85), 0.0, 1.0);

          float crownApex = smoothstep(0.15, 0.75, crownShape);
          vec3 pineShadowBase = vec3(0.045, 0.14, 0.055);
          vec3 pineSunCrown = mix(vec3(0.11, 0.28, 0.09), vec3(0.18, 0.38, 0.12), crownA.y);
          vec3 pineCol = mix(pineShadowBase, pineSunCrown, crownApex);

          // Distant Alpine granite: cool blue-slate shadow facets + warm sunlit granite ribs
          vec3 darkSlate = vec3(0.20, 0.25, 0.33);
          vec3 warmGranite = vec3(0.54, 0.52, 0.49);
          vec3 rockBase = mix(darkSlate, warmGranite, clamp(granAlbedo.r * 0.78 + hC * 0.28, 0.0, 1.0));
          rockBase *= creviceAO;

          // Gleaming Alpine summit snow & glacial cirque ice on Tier 2 peaks
          float snowSlope = smoothstep(0.28, 0.62, N.y + (macro3 - 0.5) * 0.22);
          float snowElev = smoothstep(0.44, 0.74, elevNorm + (macro3 - 0.5) * 0.16) * alpineZone;
          float couloirSnow = smoothstep(0.34, 0.58, elevNorm) * (1.0 - smoothstep(0.22, 0.55, hC)) * alpineZone * 0.55;
          float snowMask = clamp(max(snowElev * snowSlope * 1.25, couloirSnow), 0.0, 0.94);
          vec3 snowShadow = vec3(0.58, 0.74, 0.92);
          vec3 snowSun = vec3(0.98, 0.99, 1.02);
          vec3 snowCol = mix(snowShadow, snowSun, smoothstep(0.18, 0.72, NdotL));

          vec3 hill = mix(foothillGrassCol, pineCol, pineMask * 0.88);
          hill = mix(hill, rockBase, rockMask * 0.94);
          hill = mix(hill, snowCol, snowMask);

          // Synchronized drifting cloud shadows sweeping over rolling foothills while Alpine snow peaks gleam crisply
          float cloudSample = sampleCloudShadowAtXZ(wp.x, wp.z, uTime, uCloudCoverage, uCloudSpeed);
          float cloudWeight = mix(0.62, 0.34, alpineZone) * (1.0 - snowMask * 0.35);
          float cloudMod = mix(1.0, cloudSample, cloudWeight);

          // Natural sunlight & soft cerulean sky-dome ambient fill
          float baseShadow = mix(0.64, 0.38, smoothstep(0.0, 0.45, vRadialT));
          float sunTerm = baseShadow + 0.82 * pow(NdotL, 0.88) * cloudMod;
          hill *= sunTerm;
          hill *= mix(vec3(0.76, 0.85, 0.96), vec3(1.03, 1.01, 0.97), smoothstep(0.34, 1.0, cloudMod));
          hill += vec3(0.06, 0.12, 0.22) * (1.0 - NdotL) * alpineZone * 0.45 * (1.0 - uNightFactor * 0.80);
          float hillLuma = dot(hill, vec3(0.299, 0.587, 0.114));
          hill = mix(hill, vec3(hillLuma * 0.55, hillLuma * 0.72, hillLuma * 1.25), uNightFactor * 0.55);
          hill *= mix(vec3(1.0), vec3(0.14, 0.20, 0.42), uNightFactor);

          // Atmospheric blue-haze aerial perspective so Tier 2 Alpine peaks look miles away yet stay crisp!
          float distFactor = smoothstep(145.0, 265.0, camDist);
          float radialHaze = smoothstep(0.24, 0.90, vRadialT);
          float aerialAmount = clamp((distFactor * 0.50 + radialHaze * 0.42) * mix(0.16, 0.44, alpineZone), 0.0, 0.44);
          aerialAmount *= 1.0 - snowMask * 0.52;
          vec3 aerialColor = mix(uMistColor, vec3(0.68, 0.84, 0.98), 0.48 * (1.0 - uNightFactor));
          hill = mix(hill, aerialColor, aerialAmount);

          gl_FragColor = vec4(hill, 1.0);
          #include <fog_fragment>
        }
      `
    });

    this.distantHillsMesh = new THREE.Mesh(hillGeo, this.distantHillsMaterial);
    this.distantHillsMesh.name = 'DistantAlpineHills';
    this.scene.add(this.distantHillsMesh);
  }

export function buildTerrain(this: BreezyMeadowScene, renderer: THREE.WebGLRenderer | undefined, sunDir: THREE.Vector3, windDir2D: THREE.Vector2, config?: SpaceConfig): void {
    const width = 480.0;
    const depth = 480.0;
    const segments = 160;

    const terrainGeo = new THREE.PlaneGeometry(width, depth, segments, segments);
    terrainGeo.rotateX(-Math.PI / 2);

    const posAttr = terrainGeo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const sunlitCol = new THREE.Color('#5ca838');
    const valleyCol = new THREE.Color('#275b1c');
    const warmGoldCol = new THREE.Color('#70b23c');
    const tmpCol = new THREE.Color();

    const brookBedCol = new THREE.Color('#3a3529');
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      let y = getBreezyMeadowHeight(x, z);
      let brookMix = 0;
      if (z >= -104.0 && z <= 94.0) {
        const bx = getMeadowBrookCenterX(z);
        const bDist = Math.abs(x - bx);
        if (bDist < 3.2) {
          const tChannel = Math.max(0, 1.0 - bDist / 3.2);
          const smoothChan = tChannel * tChannel * (3.0 - 2.0 * tChannel);
          y -= smoothChan * 0.68;
          brookMix = smoothChan;
        }
      }
      posAttr.setY(i, y);

      const patch = Math.sin(x * 0.08 + 0.5) * Math.cos(z * 0.08 - 0.3) * 0.5 + 0.5;
      const warmDapple = Math.sin(x * 0.14 - z * 0.11) * 0.5 + 0.5;
      const elevMix = Math.max(0, Math.min(1, (y + 1.0) / 5.5));
      tmpCol.copy(valleyCol).lerp(sunlitCol, elevMix * 0.7 + patch * 0.3);
      tmpCol.lerp(warmGoldCol, warmDapple * elevMix * 0.28);
      if (brookMix > 0.05) tmpCol.lerp(brookBedCol, brookMix * 0.85);
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    // 256x256 seamless procedural clover/turf grain DataTexture
    const texSize = 256;
    const texData = new Uint8Array(texSize * texSize * 4);
    for (let y = 0; y < texSize; y++) {
      const v = (y / texSize) * Math.PI * 2;
      for (let x = 0; x < texSize; x++) {
        const u = (x / texSize) * Math.PI * 2;
        const idx = (y * texSize + x) * 4;

        const macro = Math.sin(u * 2.0 + v * 1.0) * Math.cos(v * 2.0 - u * 1.0);
        const clover =
          Math.sin(u * 9.0 + Math.cos(v * 7.0)) * Math.cos(v * 9.0 + Math.sin(u * 8.0)) * 0.5 + 0.5;
        const microHash = Math.abs(Math.sin((x * 12.9898 + y * 78.233) * 0.31) * 43758.5453) % 1.0;
        const blade = Math.sin(u * 24.0 + microHash * 1.4) * 0.5 + 0.5;

        const turfTone = 0.8 + 0.1 * macro + 0.12 * (clover - 0.5) + 0.08 * (blade - 0.5) + 0.06 * (microHash - 0.5);
        const cloverLift = clover > 0.72 ? 1.06 : 1.0;

        texData[idx] = Math.round(Math.min(255, Math.max(0, 214 * turfTone)));
        texData[idx + 1] = Math.round(Math.min(255, Math.max(0, 242 * turfTone * cloverLift)));
        texData[idx + 2] = Math.round(Math.min(255, Math.max(0, 184 * turfTone)));
        texData[idx + 3] = 255;
      }
    }
    const detailTex = new THREE.DataTexture(texData, texSize, texSize, THREE.RGBAFormat);
    detailTex.wrapS = THREE.RepeatWrapping;
    detailTex.wrapT = THREE.RepeatWrapping;
    detailTex.magFilter = THREE.LinearFilter;
    detailTex.minFilter = THREE.LinearMipmapLinearFilter;
    detailTex.generateMipmaps = true;
    detailTex.colorSpace = THREE.SRGBColorSpace;
    detailTex.needsUpdate = true;

    if (renderer && typeof (renderer as unknown as { initTexture?: (t: THREE.Texture) => void }).initTexture === 'function') {
      try {
        (renderer as unknown as { initTexture: (t: THREE.Texture) => void }).initTexture(detailTex);
      } catch { }
    }
    this.extraTextures.push(detailTex);

    this.terrainUniforms = {
      uTime: { value: 0.0 },
      uWindSpeed: { value: config?.wind?.speed ?? 2.4 },
      uWindDirection: { value: windDir2D.clone() },
      uGustiness: { value: config?.wind?.gustiness ?? 0.65 },
      uSunDirection: { value: sunDir.clone() },
      uDetailTex: { value: detailTex },
      uCloudCoverage: { value: this.currentCloudCoverage },
      uCloudSpeed: { value: this.currentCloudSpeed },
      uCloudShadowStrength: { value: 0.62 },
      uNightFactor: { value: 0.0 }
    };

    const uniformsRef = this.terrainUniforms;

    this.terrainMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.0
    });

    this.terrainMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniformsRef.uTime;
      shader.uniforms.uWindSpeed = uniformsRef.uWindSpeed;
      shader.uniforms.uWindDirection = uniformsRef.uWindDirection;
      shader.uniforms.uGustiness = uniformsRef.uGustiness;
      shader.uniforms.uSunDirection = uniformsRef.uSunDirection;
      shader.uniforms.uDetailTex = uniformsRef.uDetailTex;
      shader.uniforms.uCloudCoverage = uniformsRef.uCloudCoverage;
      shader.uniforms.uCloudSpeed = uniformsRef.uCloudSpeed;
      shader.uniforms.uCloudShadowStrength = uniformsRef.uCloudShadowStrength;
      shader.uniforms.uNightFactor = uniformsRef.uNightFactor;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vTerrainWorldPos;
          varying float vTerrainNormalY;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vTerrainNormalY = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz).y;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          uniform float uWindSpeed;
          uniform vec2 uWindDirection;
          uniform float uGustiness;
          uniform sampler2D uDetailTex;
          uniform float uCloudCoverage;
          uniform float uCloudSpeed;
          uniform float uCloudShadowStrength;
          uniform float uNightFactor;
          varying vec3 vTerrainWorldPos;
          varying float vTerrainNormalY;

          ${CLOUD_SHADOW_GLSL}

          float mtHash(vec2 p) {
            p = fract(p * vec2(127.1, 311.7));
            p += dot(p, p + 19.31);
            return fract(p.x * p.y);
          }

          float mtNoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(mtHash(i), mtHash(i + vec2(1.0, 0.0)), u.x),
              mix(mtHash(i + vec2(0.0, 1.0)), mtHash(i + vec2(1.0, 1.0)), u.x),
              u.y
            );
          }`
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          vec2 tXZ = vTerrainWorldPos.xz;
          vec3 d1 = texture2D(uDetailTex, tXZ * 0.26).rgb;
          vec3 d2 = texture2D(uDetailTex, tXZ * 0.075 + vec2(0.37, 0.71)).rgb;
          vec3 d3 = texture2D(uDetailTex, tXZ * 1.15 + vec2(0.19, 0.53)).rgb;
          vec3 detailMod = mix(mix(d1, d2, 0.42), d3, 0.30);

          // Rich micro-turf blending: clover cushions, moss beds, warm loam & soil speckles
          float macroMottle = mtNoise(tXZ * 0.13) * 0.55 + mtNoise(tXZ * 0.37) * 0.45;
          float cloverPatch = smoothstep(0.52, 0.84, mtNoise(tXZ * 0.72 + vec2(2.3, 4.1)));
          float mossCushion = smoothstep(0.54, 0.86, mtNoise(tXZ * 0.42 + vec2(8.1, -3.4)));
          float loamPatch = smoothstep(0.60, 0.88, mtNoise(tXZ * 0.24 - vec2(5.2, 7.9)));
          float slopeEarth = smoothstep(0.03, 0.14, 1.0 - clamp(vTerrainNormalY, 0.0, 1.0));
          float thatchMicro = mtNoise(tXZ * 6.5);
          float soilFlecks = smoothstep(0.72, 0.94, mtNoise(tXZ * 9.8));

          vec2 wDir = normalize(uWindDirection);
          vec2 pDir = vec2(-wDir.y, wDir.x);
          float ph1 = dot(tXZ, wDir) * 0.28 - uTime * uWindSpeed;
          float ph2 = dot(tXZ, wDir) * 0.58 - uTime * (uWindSpeed * 1.7) + 1.25;
          float phC = dot(tXZ, pDir) * 0.18 - uTime * (uWindSpeed * 0.5);
          float wWave = sin(ph1) * 0.55 + sin(ph2) * (0.32 * uGustiness) + cos(phC) * 0.22;
          float wShadow = smoothstep(-0.85, 0.9, wWave);

          // Soft ambient occlusion beneath Hero Oak (-16.5, -19.5), Stone Bench (-12.2, -19.8), and Watermill Cottage (24.4, -27.2)
          float oakDist = length(tXZ - vec2(-16.5, -19.5));
          float oakAo = mix(0.64, 1.0, smoothstep(0.6, 5.4, oakDist));
          float benchDist = length(tXZ - vec2(-12.2, -19.8));
          float benchAo = mix(0.76, 1.0, smoothstep(0.5, 2.2, benchDist));
          float millDist = length(tXZ - vec2(24.4, -27.2));
          float millAo = mix(0.72, 1.0, smoothstep(1.8, 5.5, millDist));

          // Soft mossy soil contact shadow along cobbled path border & brook bank
          float pathT = clamp((26.0 - tXZ.y) / 54.0, 0.0, 1.0);
          float pathCx = 4.2 - 13.7 * (pathT * pathT * (3.0 - 2.0 * pathT)) + sin(tXZ.y * 0.14) * 1.15;
          float pathHalfW = 0.92 + 0.14 * sin(tXZ.y * 0.25);
          float distPath = abs(tXZ.x - pathCx);
          float pathActive = (1.0 - smoothstep(26.2, 28.5, tXZ.y)) * smoothstep(-31.5, -28.2, tXZ.y);
          float pathShoulder = smoothstep(pathHalfW - 0.15, pathHalfW + 0.35, distPath) * (1.0 - smoothstep(pathHalfW + 0.35, pathHalfW + 0.95, distPath)) * pathActive;

          float brookCx = 23.6 + sin(tXZ.y * 0.065 + 0.4) * 3.2 + (tXZ.y + 22.0) * 0.07;
          float distBrook = abs(tXZ.x - brookCx);
          float brookBank = (1.0 - smoothstep(1.2, 3.2, distBrook)) * (1.0 - smoothstep(84.0, 94.0, tXZ.y)) * smoothstep(-104.0, -94.0, tXZ.y);

          vec3 turfBase = diffuseColor.rgb * detailMod * (0.82 + 0.34 * macroMottle) * oakAo * benchAo * millAo;
          turfBase = mix(turfBase, turfBase * vec3(0.84, 1.14, 0.72), cloverPatch * 0.36);
          turfBase = mix(turfBase, vec3(0.18, 0.34, 0.12) * (0.85 + 0.3 * thatchMicro), mossCushion * (0.22 + 0.35 * brookBank));
          turfBase = mix(turfBase, vec3(0.32, 0.28, 0.17) * (0.8 + 0.3 * thatchMicro), (loamPatch * 0.22 + slopeEarth * 0.24));
          turfBase = mix(turfBase, vec3(0.24, 0.20, 0.14), soilFlecks * 0.32);
          turfBase *= 0.88 + 0.22 * thatchMicro;
          turfBase = mix(turfBase, turfBase * vec3(0.68, 0.74, 0.58), pathShoulder * 0.45);
          turfBase = mix(turfBase, vec3(0.17, 0.23, 0.15), brookBank * 0.58);

          // Synchronized drifting volumetric cloud shadows alternating sunlit slopes with cool cloud shade
          float cloudSun = mix(1.0, sampleCloudShadowAtXZ(tXZ.x, tXZ.y, uTime, uCloudCoverage, uCloudSpeed), uCloudShadowStrength);
          vec3 cloudTint = mix(vec3(0.54, 0.68, 0.84), vec3(1.06, 1.03, 0.93), smoothstep(0.34, 1.0, cloudSun));
          vec3 windLit = mix(turfBase * vec3(0.85, 0.92, 0.86), turfBase * vec3(1.10, 1.06, 0.90), wShadow);
          vec3 dayTerrainRgb = windLit * cloudTint;
          float turfLuma = dot(dayTerrainRgb, vec3(0.299, 0.587, 0.114));
          vec3 moonTurf = mix(dayTerrainRgb, vec3(turfLuma * 0.50, turfLuma * 0.68, turfLuma * 1.25), uNightFactor * 0.62);
          diffuseColor.rgb = moonTurf * mix(vec3(1.0), vec3(0.16, 0.23, 0.48), uNightFactor);`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          float terrainWetness = clamp(brookBank * 0.65 + mossCushion * 0.25, 0.0, 0.75);
          roughnessFactor = mix(0.95, 0.64, terrainWetness);`
        );
    };
    this.terrainMaterial.customProgramCacheKey = () => 'breezy-meadow-terrain-v5';

    this.terrainMesh = new THREE.Mesh(terrainGeo, this.terrainMaterial);
    this.terrainMesh.name = 'UndulatingMeadowTerrain';
    this.terrainMesh.receiveShadow = true;
    this.scene.add(this.terrainMesh);
  }
