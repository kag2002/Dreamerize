import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  applyWaterfallCliffStrataShader,
  createAlpineRidgeMaterial,
  createValleyMistMaterial,
  createWaterfallMaterial,
  createWaterfallMistParticlesMaterial,
  createWaterfallPlungeFoamMaterial
} from '../../../shaders/mistyForestShader';
import {
  PbrTextureSet,
  applyWorldSpaceWeathering
} from '../../../textures/pbrTextures';
import {
  MistyForestScene,
  fbm2D,
  getMistyForestHeight,
  getRiverIslandCenter,
  getStreamCenterX,
  prepareForMerge,
  pseudoRand,
  ridgedFbm2D
} from '../MistyForestScene';

export function applyWorldMossAndDampness(this: MistyForestScene, mat: THREE.MeshStandardMaterial, options: {
      mossAmount: number;
      dampYScale?: number;
      wetStreamFactor?: number;
      wetSplashZone?: { x: number; z: number; radius: number };
      cacheKey: string;
    }): void {
    const mossAmt = options.mossAmount;
    const dampYScale = options.dampYScale ?? 0.35;
    const wetStreamFactor = options.wetStreamFactor ?? 0.0;
    const splashX = options.wetSplashZone?.x ?? 9999;
    const splashZ = options.wetSplashZone?.z ?? 9999;
    const splashR = options.wetSplashZone?.radius ?? 0.001;

    const prevCompile = Object.prototype.hasOwnProperty.call(mat, 'onBeforeCompile')
      ? mat.onBeforeCompile.bind(mat)
      : null;
    const prevCacheKey = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey')
      ? mat.customProgramCacheKey.bind(mat)
      : null;

    mat.customProgramCacheKey = () =>
      prevCacheKey ? `${prevCacheKey()}|${options.cacheKey}` : options.cacheKey;

    mat.onBeforeCompile = (shader, renderer) => {
      if (prevCompile) {
        prevCompile(shader, renderer);
      }

      shader.uniforms.uMossAmount = { value: mossAmt };
      shader.uniforms.uDampYScale = { value: dampYScale };
      shader.uniforms.uWetStreamFactor = { value: wetStreamFactor };
      shader.uniforms.uWetSplashZone = { value: new THREE.Vector3(splashX, splashZ, splashR) };

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vPbrWorldPos;
          varying vec3 vPbrWorldNormal;
          varying float vPbrLocalY;`
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          #ifdef USE_INSTANCING
            vPbrWorldNormal = normalize((modelMatrix * instanceMatrix * vec4(objectNormal, 0.0)).xyz);
          #else
            vPbrWorldNormal = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz);
          #endif`
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vPbrLocalY = position.y;
          #ifdef USE_INSTANCING
            vPbrWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          #else
            vPbrWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          #endif`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uMossAmount;
          uniform float uDampYScale;
          uniform float uWetStreamFactor;
          uniform vec3 uWetSplashZone;
          varying vec3 vPbrWorldPos;
          varying vec3 vPbrWorldNormal;
          varying float vPbrLocalY;

          float pmHash(vec2 p) {
            p = fract(p * vec2(127.1, 311.7));
            p += dot(p, p + 19.19);
            return fract(p.x * p.y);
          }

          float pmNoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(pmHash(i), pmHash(i + vec2(1.0, 0.0)), u.x),
              mix(pmHash(i + vec2(0.0, 1.0)), pmHash(i + vec2(1.0, 1.0)), u.x),
              u.y
            );
          }

          float pmTriNoise(vec3 wp, vec3 wn, float sc) {
            vec3 w = pow(abs(wn), vec3(4.0));
            w /= max(w.x + w.y + w.z, 1e-4);
            return pmNoise(wp.yz * sc) * w.x + pmNoise(wp.xz * sc) * w.y + pmNoise(wp.xy * sc) * w.z;
          }`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec3 triN = normalize(vPbrWorldNormal);
          float nMossA = pmTriNoise(vPbrWorldPos, triN, 3.8);
          float nMossB = pmTriNoise(vPbrWorldPos + vec3(3.1, 1.7, 5.3), triN, 12.2);
          float nLichen = pmTriNoise(vPbrWorldPos - vec3(2.4, 4.2, 1.1), triN, 21.0);
          float upFacing = smoothstep(0.28, 0.76, triN.y + (nMossA - 0.5) * 0.34);
          float baseProximity = 1.0 - smoothstep(0.0, 2.0, max(vPbrLocalY, 0.0) * uDampYScale);
          float mossMask = clamp((upFacing * 0.76 + baseProximity * 0.24) * smoothstep(0.40, 0.80, nMossA * 0.56 + nMossB * 0.44), 0.0, 1.0) * uMossAmount;
          vec3 mossAlbedo = mix(vec3(0.016, 0.062, 0.016), vec3(0.048, 0.122, 0.026), nMossB);
          diffuseColor.rgb = mix(diffuseColor.rgb, mossAlbedo, mossMask);

          // Crisp triplanar pale sage-gold crustose lichen flecks on weathered rock/bark
          float lichenMask = smoothstep(0.76, 0.92, nLichen * 0.65 + nMossA * 0.35) * (1.0 - mossMask * 0.75) * clamp(uMossAmount, 0.0, 0.80) * 0.36;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.27, 0.19), lichenMask);

          // Subtle basal contact AO grounding boulders and stonework into soil/waterline
          float baseContactAo = mix(0.46, 1.0, smoothstep(-0.22, 0.34, vPbrLocalY));
          diffuseColor.rgb *= baseContactAo;

          float streamCx = sin(vPbrWorldPos.z * 0.055) * 8.0;
          float dStream = abs(vPbrWorldPos.x - streamCx);
          float streamDamp = (1.0 - smoothstep(2.4, 5.2, dStream)) * (1.0 - smoothstep(-0.25, 0.52, vPbrLocalY)) * uWetStreamFactor;
          float splashDist = length(vPbrWorldPos.xz - uWetSplashZone.xy);
          float splashDamp = (1.0 - smoothstep(uWetSplashZone.z * 0.45, uWetSplashZone.z, splashDist)) * (1.0 - smoothstep(16.0, 42.0, vPbrWorldPos.y));
          float dampMask = clamp(max(streamDamp, splashDamp), 0.0, 1.0);
          diffuseColor.rgb *= mix(1.0, 0.40, dampMask);`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          vec3 rTriN = normalize(vPbrWorldNormal);
          float rMossA = pmTriNoise(vPbrWorldPos, rTriN, 3.6);
          float rMossB = pmTriNoise(vPbrWorldPos + vec3(3.1, 1.7, 5.3), rTriN, 11.4);
          float rUpFacing = smoothstep(0.20, 0.70, rTriN.y + (rMossA - 0.5) * 0.36);
          float rMossMask = clamp(rUpFacing * 0.82 * smoothstep(0.28, 0.74, rMossA * 0.58 + rMossB * 0.42) * uMossAmount, 0.0, 1.0);
          float rStreamCx = sin(vPbrWorldPos.z * 0.055) * 8.0;
          float rDStream = abs(vPbrWorldPos.x - rStreamCx);
          float rStreamDamp = (1.0 - smoothstep(2.4, 5.2, rDStream)) * (1.0 - smoothstep(-0.25, 0.52, vPbrLocalY)) * uWetStreamFactor;
          float rSplashDist = length(vPbrWorldPos.xz - uWetSplashZone.xy);
          float rSplashDamp = (1.0 - smoothstep(uWetSplashZone.z * 0.45, uWetSplashZone.z, rSplashDist)) * (1.0 - smoothstep(16.0, 42.0, vPbrWorldPos.y));
          float rDamp = clamp(max(rStreamDamp, rSplashDamp), 0.0, 1.0);
          roughnessFactor = mix(roughnessFactor, 0.94, rMossMask * 0.78);
          roughnessFactor = mix(roughnessFactor, 0.14, rDamp);`
        );
    };
  }

export function buildPhysicalSkyAndIBL(this: MistyForestScene, renderer: THREE.WebGLRenderer | undefined, sunDir: THREE.Vector3): void {
    const geo = new THREE.SphereGeometry(460, 48, 28);

    this.skyMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uSwirlSpeed: { value: this.currentConfig!.sky.swirlSpeed ?? 0.4 },
        uBassEnergy: { value: 0.0 },
        uTopColor: { value: new THREE.Color(this.currentConfig!.sky.topColor) },
        uBottomColor: { value: new THREE.Color(this.currentConfig!.sky.bottomColor) },
        uHorizonColor: { value: new THREE.Color(this.currentConfig!.sky.horizonColor) },
        uSunDirection: { value: sunDir.clone() }
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uSwirlSpeed;
        uniform float uBassEnergy;
        uniform vec3 uTopColor;
        uniform vec3 uBottomColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDirection;
        varying vec3 vDir;

        float skyHash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.12);
          return fract(p.x * p.y);
        }

        float skyNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(skyHash(i), skyHash(i + vec2(1.0, 0.0)), u.x),
            mix(skyHash(i + vec2(0.0, 1.0)), skyHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float skyFbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * skyNoise(p);
            p = p * 2.03 + vec2(7.3, 13.7);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 sunDir = normalize(uSunDirection);
          float sunDot = max(dot(dir, sunDir), 0.0);

          // Crisp alpine morning sky gradient (cool misty teal-slate horizon -> clear alpine cerulean zenith)
          // with warm golden dawn bloom focused around the sun azimuth (zero murky beige washout)
          vec2 dirXZ = normalize(dir.xz + vec2(1e-4));
          vec2 sunXZ = normalize(sunDir.xz + vec2(1e-4));
          float sunAzimuth = pow(max(dot(dirXZ, sunXZ) * 0.5 + 0.5, 0.0), 2.6);
          vec3 coolHorizon = mix(vec3(0.42, 0.62, 0.72), uHorizonColor * 0.92, sunAzimuth * 0.75);
          vec3 col = mix(coolHorizon, uBottomColor * 0.84, smoothstep(0.0, 0.24, h));
          col = mix(col, uTopColor * 0.80, smoothstep(0.20, 0.85, h));

          float horizonBand = exp(-abs(dir.y) * 5.2);
          col += vec3(1.06, 0.70, 0.34) * horizonBand * (0.04 + 0.42 * sunAzimuth);

          // Sunlit golden alpine cirrus & altocumulus wisps
          if (dir.y > 0.03) {
            vec2 skyUv = dir.xz / (dir.y + 0.26);
            float drift = uTime * 0.015 * max(uSwirlSpeed, 0.1);
            float wisp1 = skyFbm(skyUv * 1.15 + vec2(drift, -drift * 0.5));
            float wisp2 = skyFbm(skyUv * 2.35 - vec2(drift * 0.7, drift * 0.2));
            float cirrus = smoothstep(0.46, 0.80, wisp1 * 0.65 + wisp2 * 0.35);
            float altMask = smoothstep(0.03, 0.24, dir.y) * (1.0 - smoothstep(0.68, 0.98, dir.y));
            vec3 cloudCol = mix(vec3(0.84, 0.78, 0.76), vec3(1.28, 0.92, 0.56), pow(sunDot, 1.8));
            col = mix(col, cloudCol, cirrus * altMask * 0.44);
          }

          float sunDisc = smoothstep(0.9968, 0.9995, sunDot) * (1.85 + uBassEnergy * 0.35);
          float sunGlow = exp(-(1.0 - sunDot) * 28.0) * 0.58 + exp(-(1.0 - sunDot) * 6.5) * 0.22;
          col += vec3(1.20, 0.90, 0.54) * (sunDisc + sunGlow);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false
    });

    const mesh = new THREE.Mesh(geo, this.skyMaterial);
    mesh.name = 'SkyDome';
    this.scene.add(mesh);

    // Bake atmospheric golden-hour THREE.Sky into scene.environment via PMREMGenerator
    if (renderer && typeof renderer.getContext === 'function') {
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const skyScene = new THREE.Scene();
        const envSky = new Sky();
        envSky.scale.setScalar(10000);
        const envU = envSky.material.uniforms;
        envU['turbidity'].value = 3.2;
        envU['rayleigh'].value = 2.15;
        envU['mieCoefficient'].value = 0.005;
        envU['mieDirectionalG'].value = 0.88;
        envU['sunPosition'].value.copy(sunDir).normalize();
        skyScene.add(envSky);

        // Deep emerald lower forest hemisphere & dark pine horizon ring for dramatic dark-to-gold PBR contrast
        const groundHemGeo = new THREE.SphereGeometry(40, 16, 8, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52);
        const groundHemMat = new THREE.MeshBasicMaterial({ color: '#0c2218', side: THREE.BackSide });
        skyScene.add(new THREE.Mesh(groundHemGeo, groundHemMat));

        const pineRingGeo = new THREE.CylinderGeometry(36, 36, 6.0, 20, 1, true);
        const pineRingMat = new THREE.MeshBasicMaterial({ color: '#163626', side: THREE.BackSide });
        const pineRing = new THREE.Mesh(pineRingGeo, pineRingMat);
        pineRing.position.y = -1.0;
        skyScene.add(pineRing);

        this.envRenderTarget = pmrem.fromScene(skyScene, 0.04);
        this.scene.environment = this.envRenderTarget.texture;
        this.scene.environmentIntensity = 0.44;

        groundHemGeo.dispose();
        groundHemMat.dispose();
        pineRingGeo.dispose();
        pineRingMat.dispose();
        envSky.geometry.dispose();
        envSky.material.dispose();
        pmrem.dispose();
      } catch {
        // Fallback cleanly in headless/mock renderers
      }
    }
  }

export function buildMountainRanges(this: MistyForestScene, sunDir: THREE.Vector3): void {
    const rings = [
      {
        rFoot: 162,
        rCrest: 244,
        yFoot: 10,
        basePeak: 33,
        peakAmp: 17,
        snowLine: 40,
        treeLine: 23,
        radialSegs: 360,
        heightSegs: 52,
        seed: 101
      },
      {
        rFoot: 222,
        rCrest: 326,
        yFoot: 14,
        basePeak: 44,
        peakAmp: 20,
        snowLine: 46,
        treeLine: 25,
        radialSegs: 360,
        heightSegs: 52,
        seed: 317
      },
      {
        rFoot: 298,
        rCrest: 432,
        yFoot: 16,
        basePeak: 54,
        peakAmp: 22,
        snowLine: 52,
        treeLine: 27,
        radialSegs: 280,
        heightSegs: 36,
        seed: 613
      }
    ];

    const waterfallAngle = Math.atan2(-138.0, getStreamCenterX(-137.5));

    rings.forEach((ring, idx) => {
      const cols = ring.radialSegs + 1;
      const rows = ring.heightSegs + 1;
      const vertCount = cols * rows;
      const positions = new Float32Array(vertCount * 3);
      const uvs = new Float32Array(vertCount * 2);
      const indices: number[] = [];

      for (let i = 0; i < cols; i++) {
        const iWrap = i % ring.radialSegs;
        const angle = (iWrap / ring.radialSegs) * Math.PI * 2;
        const u = i / ring.radialSegs;
        const ca = Math.cos(angle);
        const sa = Math.sin(angle);

        // Multi-octave 2D ridged multifractal alpine skyline with domain warp for sharp glacial horns & arêtes
        const wCx = (fbm2D(ca * 1.6 + idx, sa * 1.6 - idx, 3, ring.seed + 19) - 0.5) * 0.35;
        const wCz = (fbm2D(ca * 1.6 - 2.3, sa * 1.6 + 3.1, 3, ring.seed + 29) - 0.5) * 0.35;
        const nCrestA = ridgedFbm2D((ca + wCx) * 2.5 + idx * 1.7, (sa + wCz) * 2.5 - idx * 1.1, 5, ring.seed);
        const nCrestB = ridgedFbm2D((ca + wCx) * 6.2 - 3.2, (sa + wCz) * 6.2 + 2.1, 4, ring.seed + 41);
        const nSlopeMacro = fbm2D(ca * 1.9, sa * 1.9, 3, ring.seed + 83);

        let peakH =
          ring.basePeak +
          (nCrestA * 0.58 + nCrestB * 0.32 + nSlopeMacro * 0.10 - 0.35) * ring.peakAmp;

        const dAng = Math.atan2(Math.sin(angle - waterfallAngle), Math.cos(angle - waterfallAngle));
        if (idx === 0) {
          const wfInfluence = Math.exp(-(dAng * dAng) / 0.036);
          peakH = peakH * (1.0 - wfInfluence) + 40.0 * wfInfluence;
        } else {
          // Sculpt majestic twin alpine horns flanking the distant waterfall while keeping NW/W ridges low enough for sky depth
          const twinHornL = Math.exp(-Math.pow((dAng + 0.14) / 0.09, 2.0));
          const twinHornR = Math.exp(-Math.pow((dAng - 0.14) / 0.09, 2.0));
          peakH += (twinHornL + twinHornR) * (idx === 1 ? 15.0 : 12.0);
        }

        for (let j = 0; j < rows; j++) {
          const v = j / ring.heightSegs;
          const idxVert = i * rows + j;

          const spurEnv = Math.sin(v * Math.PI * 0.92);
          const spurRidged = ridgedFbm2D((ca + wCx * 0.6) * (4.0 + v * 1.8), (sa + wCz * 0.6) * (4.0 + v * 1.8), 4, ring.seed + 157);
          const gullyCarve = ridgedFbm2D(ca * 8.6 + v * 1.1, sa * 8.6 - v * 1.1, 3, ring.seed + 229);
          const radius =
            ring.rFoot +
            (ring.rCrest - ring.rFoot) * Math.pow(Math.max(0, v), 0.90) +
            (spurRidged - 0.45) * 24.0 * spurEnv;

          const cragMod = ((spurRidged - 0.5) * 8.5 - (gullyCarve - 0.35) * 5.2) * Math.sin(v * Math.PI);

          const y = ring.yFoot + (peakH - ring.yFoot) * Math.pow(Math.max(0, v), 1.06) + cragMod;
          const x = ca * radius;
          const z = sa * radius;

          positions[idxVert * 3] = x;
          positions[idxVert * 3 + 1] = y;
          positions[idxVert * 3 + 2] = z;

          uvs[idxVert * 2] = u;
          uvs[idxVert * 2 + 1] = v;
        }
      }

      for (let i = 0; i < ring.radialSegs; i++) {
        for (let j = 0; j < ring.heightSegs; j++) {
          const v00 = i * rows + j;
          const v10 = (i + 1) * rows + j;
          const v01 = i * rows + (j + 1);
          const v11 = (i + 1) * rows + (j + 1);
          indices.push(v00, v10, v01);
          indices.push(v10, v11, v01);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();

      const normAttr = geo.attributes.normal;
      for (let j = 0; j < rows; j++) {
        const a = j;
        const b = ring.radialSegs * rows + j;
        const nx = (normAttr.getX(a) + normAttr.getX(b)) * 0.5;
        const ny = (normAttr.getY(a) + normAttr.getY(b)) * 0.5;
        const nz = (normAttr.getZ(a) + normAttr.getZ(b)) * 0.5;
        const len = Math.hypot(nx, ny, nz) || 1;
        normAttr.setXYZ(a, nx / len, ny / len, nz / len);
        normAttr.setXYZ(b, nx / len, ny / len, nz / len);
      }
      normAttr.needsUpdate = true;

      const mat = createAlpineRidgeMaterial({
        sunDirection: sunDir,
        mistColor: this.currentConfig!.fog.color,
        horizonColor: this.currentConfig!.sky.horizonColor,
        snowLine: ring.snowLine,
        treeLine: ring.treeLine
      });
      this.alpineMaterials.push(mat);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = `MountainRange_${idx + 1}`;
      this.scene.add(mesh);
    });
  }

export function buildWaterfall(this: MistyForestScene, graniteCliff: PbrTextureSet, sunDir: THREE.Vector3): void {
    const group = new THREE.Group();
    group.name = 'DistantWaterfall';

    const wfX = getStreamCenterX(-137.5);
    const wfZ = -138.5;
    const cliffBaseY = 27.5;
    const cliffBaseZ = wfZ - 1.4;
    const poolY = this.getStreamWaterY(wfZ + 4.5);

    const smoothBlend = (e0: number, e1: number, x: number): number => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };

    // Unified stepped spillway Z profile (cliff-local Z): recessed crest -> 2 cascade ledges -> plunge wall
    const evalSpillwayProfileZ = (worldY: number): number => {
      const s1 = smoothBlend(47.8, 35.5, worldY);
      const s2 = smoothBlend(34.2, 25.0, worldY);
      const s3 = smoothBlend(24.0, poolY, worldY);
      return -3.2 + s1 * 2.4 + s2 * 2.1 + s3 * 1.9;
    };

    const cliffParts: THREE.BufferGeometry[] = [];

    // 1. High-subdivision sculpted organic granite canyon amphitheater massif (U-chute matched to spillway profile)
    const cliffGeo = new THREE.PlaneGeometry(108, 48, 168, 84);
    const cPos = cliffGeo.attributes.position;
    const cUv = cliffGeo.attributes.uv;
    for (let i = 0; i < cPos.count; i++) {
      const vx = cPos.getX(i);
      const vy = cPos.getY(i);
      const uNorm = vx / 54.0;
      const vNorm = Math.max(0, Math.min(1, (vy + 24.0) / 48.0));

      // Natural twin-peak asymmetrical cliff skyline curving smoothly down into outer pine foothills
      const wingDrop = Math.pow(Math.abs(uNorm), 1.38) * 28.0 + Math.max(0, uNorm) * 2.0;
      const notch = Math.exp(-Math.pow(vx / 4.8, 2.0)) * 7.2;
      const upperNotch = Math.exp(-Math.pow((vx + 6.4) / 4.4, 2.0)) * 2.4;
      const skyRidged =
        ridgedFbm2D(vx * 0.048 + 4.2, 1.3, 4, 711) * 9.5 +
        fbm2D(vx * 0.13 - 2.1, 0.7, 3, 819) * 3.8;
      const finalY = vy + (skyRidged - wingDrop - notch - upperNotch) * Math.pow(vNorm, 1.15);
      const worldY = cliffBaseY + finalY;

      // Super-Gaussian U-shaped gorge channel so flanking granite walls never jab across the water stream
      const inChute = Math.exp(-Math.pow(Math.abs(vx) / 4.6, 3.4));
      const canyonWalls =
        Math.exp(-Math.pow((Math.abs(vx) - 13.0) / 7.5, 2.0)) * 7.2 * (1.0 - vNorm * 0.28) * (1.0 - inChute * 0.94);
      const canyonWrap = Math.pow(Math.abs(uNorm), 1.42) * 19.0;

      // Domain-warped multi-octave craggy granite ridges & fractured rock spurs (damped inside spillway chute)
      const warpX = (fbm2D(vx * 0.065, vy * 0.065, 3, 503) - 0.5) * 7.5;
      const warpY = (fbm2D(vx * 0.065 + 7.1, vy * 0.065 - 3.4, 3, 577) - 0.5) * 6.2;
      const cragMacro = ridgedFbm2D((vx + warpX) * 0.055, (vy + warpY) * 0.072, 4, 631) * 7.0;
      const cragMid = ridgedFbm2D((vx - warpX * 0.5) * 0.14, (vy + warpY * 0.5) * 0.16, 4, 673) * 3.2;
      const cragDetail = fbm2D((vx + warpX) * 0.24, (vy + warpY) * 0.28, 3, 709) * 2.0;
      const buttressRib = Math.exp(-Math.pow(((vx + warpX * 0.4) % 14.0) / 5.5, 2.0)) * 2.2;
      const upperLedge = vy > 9.0 ? -2.0 * Math.min(1.0, (vy - 9.0) / 4.0) : 0.0;

      const cragZOuter =
        (cragMacro + cragMid + cragDetail + buttressRib) * (1.0 - inChute * 0.84) +
        canyonWalls +
        canyonWrap +
        upperLedge;
      const spillwayRockZ =
        evalSpillwayProfileZ(worldY) - 0.72 + (fbm2D(vx * 0.32, worldY * 0.28, 2, 911) - 0.5) * 0.32;
      const cragZ = cragZOuter * (1.0 - inChute) + spillwayRockZ * inChute;

      cPos.setXYZ(i, vx, finalY, cragZ);
      cUv.setXY(i, vx / 11.5, finalY / 11.5);
    }
    cliffGeo.computeVertexNormals();
    cliffParts.push(prepareForMerge(cliffGeo));
    cliffGeo.dispose();

    // 2. Outer canyon-foot granite buttresses (well outside the plunge pool so no sharp facet tips enter the basin)
    const shelfSpecs: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number; seed: number }> = [
      { x: -16.5, y: -11.4, z: 2.2, rx: 7.2, ry: 4.0, rz: 4.8, seed: 7.3 },
      { x: 16.8, y: -11.2, z: 2.4, rx: 7.4, ry: 4.2, rz: 5.0, seed: 8.9 },
      { x: -24.5, y: -9.8, z: 5.2, rx: 8.2, ry: 4.8, rz: 5.6, seed: 10.4 },
      { x: 24.8, y: -9.6, z: 5.4, rx: 8.4, ry: 5.0, rz: 5.8, seed: 11.8 }
    ];

    const sMat = new THREE.Matrix4();
    const sPos = new THREE.Vector3();
    const sQuat = new THREE.Quaternion();
    const sScale = new THREE.Vector3();

    for (const sh of shelfSpecs) {
      const outcrop = this.createSculptedBoulderGeometry();
      const oUv = outcrop.attributes.uv;
      const oPos = outcrop.attributes.position;
      for (let k = 0; k < oPos.count; k++) {
        oUv.setXY(k, (oPos.getX(k) * sh.rx) / 11.5, (oPos.getY(k) * sh.ry) / 11.5);
      }
      sPos.set(sh.x, sh.y, sh.z);
      sQuat.setFromEuler(new THREE.Euler(0.08 * Math.sin(sh.seed), sh.seed * 0.4, 0.06 * Math.cos(sh.seed)));
      sScale.set(sh.rx, sh.ry, sh.rz);
      sMat.compose(sPos, sQuat, sScale);
      cliffParts.push(prepareForMerge(outcrop, sMat));
      outcrop.dispose();
    }

    const mergedCliff = mergeGeometries(cliffParts, false)!;
    cliffParts.forEach((g) => g.dispose());

    const cliffMat = new THREE.MeshStandardMaterial({
      map: graniteCliff.map,
      normalMap: graniteCliff.normalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughnessMap: graniteCliff.roughnessMap,
      roughness: 1.0,
      aoMap: graniteCliff.aoMap,
      aoMapIntensity: 0.35
    });
    applyWaterfallCliffStrataShader(cliffMat, {
      waterfallCenterX: wfX,
      waterfallZ: wfZ,
      cascadeHalfWidth: 4.2,
      cacheKey: 'misty-waterfall-strata-cliff-v2'
    });
    applyWorldSpaceWeathering(cliffMat, {
      macroScale: 0.14,
      mossHeight: 22.0,
      mossColor: '#2c5922',
      dampRoughness: 0.22,
      dirtTint: '#322b24'
    });

    const cliffMesh = new THREE.Mesh(mergedCliff, cliffMat);
    cliffMesh.name = 'WaterfallCliff';
    cliffMesh.position.set(wfX, cliffBaseY, cliffBaseZ);
    cliffMesh.receiveShadow = true;
    group.add(cliffMesh);

    // 3. Cliff-hugging continuous curved cascade sheets aligned strictly to evalSpillwayProfileZ(worldY)
    const buildProfiledCascadeSheet = (
      topY: number,
      botY: number,
      topW: number,
      botW: number,
      zOffset: number
    ): THREE.BufferGeometry => {
      const h = topY - botY;
      const geo = new THREE.PlaneGeometry(botW, h, 28, 64);
      const wPos = geo.attributes.position;
      for (let i = 0; i < wPos.count; i++) {
        const uNorm = wPos.getX(i) / (botW * 0.5);
        const t = Math.max(0, Math.min(1, (wPos.getY(i) + h * 0.5) / h)); // 0 at plunge bottom, 1 at crest top
        const worldY = botY + t * h;
        const curHalfW = (topW * t + botW * (1.0 - t)) * 0.5;
        const wxLocal = uNorm * curHalfW;

        // Parabolic outward water arcs leaping off the crest & two stepped rock ledges
        const lipArc = Math.exp(-Math.pow((t - 0.88) * 7.5, 2.0)) * 0.52;
        const bounce1 = Math.exp(-Math.pow((t - 0.62) * 8.2, 2.0)) * 0.78;
        const bounce2 = Math.exp(-Math.pow((t - 0.29) * 7.5, 2.0)) * 0.85;
        const plungeFlare = Math.exp(-Math.pow(t * 7.0, 2.0)) * 0.45;
        const curtainWave = (fbm2D(wxLocal * 0.45 + 1.3, t * 4.2, 3, 211) - 0.5) * 0.28;
        const canyonHug = -Math.pow(Math.abs(uNorm), 2.0) * 0.22;

        const worldZ =
          cliffBaseZ +
          evalSpillwayProfileZ(worldY) +
          zOffset +
          lipArc +
          bounce1 +
          bounce2 +
          plungeFlare +
          curtainWave +
          canyonHug;
        wPos.setXYZ(i, wfX + wxLocal, worldY, worldZ);
      }
      geo.computeVertexNormals();
      return geo;
    };

    this.waterfallMaterial = createWaterfallMaterial({
      sunDirection: sunDir,
      layerMode: 0.0
    });
    this.waterfallSprayMaterial = createWaterfallMaterial({
      sunDirection: sunDir,
      layerMode: 1.0
    });

    const cascadeMesh = new THREE.Mesh(
      buildProfiledCascadeSheet(47.6, poolY - 0.55, 2.8, 7.0, 0.78),
      this.waterfallMaterial
    );
    cascadeMesh.name = 'WaterfallCascade';
    group.add(cascadeMesh);

    // Light aerated outer spray veil hugging the main cascade arc (no oversized side planes)
    const cascadeVeilMesh = new THREE.Mesh(
      buildProfiledCascadeSheet(47.2, poolY - 0.40, 3.2, 7.6, 1.15),
      this.waterfallSprayMaterial
    );
    cascadeVeilMesh.name = 'WaterfallCascadeSprayVeil';
    group.add(cascadeVeilMesh);

    // 3e. Southern Stream Gorge Exit Boulders (plunge-pool shoreline uses dark mossy riverGranite from buildRiverBoulders)
    const rimParts: THREE.BufferGeometry[] = [];
    const rimSpecs: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number; seed: number }> = [
      // Southern stream exit gorge boulders (z = 138..148m) sealing the downstream horizon edge
      { x: getStreamCenterX(138.0) - 5.2, y: getMistyForestHeight(getStreamCenterX(138.0) - 5.2, 138.0) + 0.5, z: 138.0, rx: 4.4, ry: 3.0, rz: 3.8, seed: 41.2 },
      { x: getStreamCenterX(141.0) + 5.4, y: getMistyForestHeight(getStreamCenterX(141.0) + 5.4, 141.0) + 0.6, z: 141.0, rx: 4.6, ry: 3.2, rz: 4.0, seed: 44.5 },
      { x: getStreamCenterX(145.0) - 1.2, y: getMistyForestHeight(getStreamCenterX(145.0) - 1.2, 145.0) + 0.4, z: 145.0, rx: 5.2, ry: 2.8, rz: 4.2, seed: 47.8 },
      { x: getStreamCenterX(149.0) + 2.0, y: getMistyForestHeight(getStreamCenterX(149.0) + 2.0, 149.0) + 0.7, z: 149.0, rx: 5.8, ry: 3.4, rz: 4.6, seed: 51.1 }
    ];
    for (const rs of rimSpecs) {
      const bGeo = this.createSculptedBoulderGeometry();
      const bPos = bGeo.attributes.position;
      const bUv = bGeo.attributes.uv;
      for (let k = 0; k < bPos.count; k++) {
        bUv.setXY(k, (bPos.getX(k) * rs.rx) / 8.5, (bPos.getY(k) * rs.ry) / 8.5);
      }
      sPos.set(rs.x, rs.y, rs.z);
      sQuat.setFromEuler(new THREE.Euler(0.06 * Math.sin(rs.seed), rs.seed * 0.55, 0.05 * Math.cos(rs.seed)));
      sScale.set(rs.rx, rs.ry, rs.rz);
      sMat.compose(sPos, sQuat, sScale);
      rimParts.push(prepareForMerge(bGeo, sMat));
      bGeo.dispose();
    }
    const mergedRim = mergeGeometries(rimParts, false);
    rimParts.forEach((g) => g.dispose());
    if (mergedRim) {
      const rimMesh = new THREE.Mesh(mergedRim, cliffMat);
      rimMesh.name = 'WaterfallPlungeAndGorgeBoulders';
      rimMesh.castShadow = true;
      rimMesh.receiveShadow = true;
      group.add(rimMesh);
    }

    // 4. Grounded Turbulent Plunge-Pool Foam flush with MountainStream surface (zero floating mid-air slabs)
    this.waterfallPlungeFoamMaterial = createWaterfallPlungeFoamMaterial({
      mistColor: '#eef6f8'
    });
    const plungeFoamGeo = new THREE.PlaneGeometry(7.2, 6.0);
    plungeFoamGeo.rotateX(-Math.PI / 2);
    const plungeFoamMesh = new THREE.Mesh(plungeFoamGeo, this.waterfallPlungeFoamMaterial);
    plungeFoamMesh.name = 'WaterfallPlungeFoam';
    plungeFoamMesh.position.set(wfX, poolY + 0.04, wfZ + 3.0);
    group.add(plungeFoamMesh);

    this.waterfallMistMaterial = createValleyMistMaterial({
      mistColor: '#ddeef4'
    });
    const spraySpecs = [
      { x: 0.0, y: poolY + 2.4, z: 4.3, w: 14.0, h: 6.8, rx: 0.0, ry: 0.0 },
      { x: -1.8, y: poolY + 2.6, z: 5.0, w: 11.5, h: 6.0, rx: 0.0, ry: 0.30 },
      { x: 1.9, y: poolY + 2.6, z: 5.0, w: 11.5, h: 6.0, rx: 0.0, ry: -0.30 },
      { x: 0.0, y: poolY + 2.8, z: 5.2, w: 11.0, h: 8.0, rx: -Math.PI * 0.44, ry: 0.0 },
      { x: 0.0, y: 25.0, z: 1.8, w: 8.5, h: 4.6, rx: 0.0, ry: 0.0 }
    ];
    spraySpecs.forEach((sp, idx) => {
      const sprayGeo = new THREE.PlaneGeometry(sp.w, sp.h);
      const sprayMesh = new THREE.Mesh(sprayGeo, this.waterfallMistMaterial!);
      sprayMesh.name = idx === 0 ? 'WaterfallSpray' : `WaterfallSpray_${idx + 1}`;
      sprayMesh.position.set(wfX + sp.x, sp.y, wfZ + sp.z);
      sprayMesh.rotation.set(sp.rx, sp.ry, 0, 'YXZ');
      group.add(sprayMesh);
    });

    // 4b. Rising Waterfall Mist & Spray Particles strictly confined to plunge impact & mid-ledge bounce
    const mistPtCount = 240;
    const mistPos = new Float32Array(mistPtCount * 3);
    const mistData = new Float32Array(mistPtCount * 4);
    for (let i = 0; i < mistPtCount; i++) {
      const isLedge = i >= 180;
      const baseX = wfX + (pseudoRand(i * 1.73) - 0.5) * (isLedge ? 4.8 : 6.8);
      const baseY = isLedge ? 24.3 : poolY + 0.15;
      const baseZ = wfZ + (isLedge ? 1.8 + (pseudoRand(i * 2.91) - 0.5) * 1.4 : 4.2 + (pseudoRand(i * 2.91) - 0.5) * 2.8);
      mistPos[i * 3] = baseX;
      mistPos[i * 3 + 1] = baseY;
      mistPos[i * 3 + 2] = baseZ;
      mistData[i * 4] = pseudoRand(i * 4.17);
      mistData[i * 4 + 1] = 0.16 + pseudoRand(i * 5.33) * 0.14;
      mistData[i * 4 + 2] = (pseudoRand(i * 6.49) - 0.5) * 2.0;
      mistData[i * 4 + 3] = 0.6 + pseudoRand(i * 7.81) * 2.2;
    }
    const mistPtGeo = new THREE.BufferGeometry();
    mistPtGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
    mistPtGeo.setAttribute('aParticleData', new THREE.BufferAttribute(mistData, 4));
    this.waterfallMistParticlesMaterial = createWaterfallMistParticlesMaterial({
      mistColor: '#e2f1f5'
    });
    const mistPts = new THREE.Points(mistPtGeo, this.waterfallMistParticlesMaterial);
    mistPts.name = 'WaterfallMistParticles';
    group.add(mistPts);

    this.waterfallRainbowMaterial = null;

    this.scene.add(group);
  }

export function buildRiverIsland(this: MistyForestScene, graniteCliff: PbrTextureSet, _oakBark: PbrTextureSet): Array<{ x: number; y: number; z: number }> {
    const isl = getRiverIslandCenter();
    const parts: THREE.BufferGeometry[] = [];

    const shelfConfigs = [
      { dx: 0.0, dz: 0.0, rx: 2.55, ry: 1.05, rz: 4.8, yaw: 0.12, seed: 3.1 },
      { dx: -1.1, dz: 1.8, rx: 1.65, ry: 0.72, rz: 2.4, yaw: 0.65, seed: 5.4 },
      { dx: 1.25, dz: -1.6, rx: 1.55, ry: 0.68, rz: 2.2, yaw: -0.48, seed: 7.9 },
      { dx: 0.2, dz: -3.8, rx: 1.45, ry: 0.58, rz: 1.9, yaw: 0.24, seed: 9.6 }
    ];

    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();

    for (const sc of shelfConfigs) {
      const geo = new THREE.IcosahedronGeometry(1.0, 2);
      const p = geo.attributes.position;
      const uv = geo.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        let vx = p.getX(i);
        let vy = p.getY(i);
        let vz = p.getZ(i);
        const ridge = 1.0 - Math.abs(Math.sin(vx * 3.2 + sc.seed) * Math.cos(vz * 2.9 - sc.seed));
        const strataY = Math.round(vy * 3.0) / 3.0;
        const disp = 0.86 + ridge * 0.24 + Math.sin(vy * 4.4 + vx * 2.2) * 0.10;
        vx *= disp;
        vy = vy * 0.68 + strataY * 0.24;
        vz *= disp;
        if (vy < -0.2) vy = -0.2 + (vy + 0.2) * 0.35;
        p.setXYZ(i, vx, vy, vz);
        uv.setXY(i, (vx * sc.rx) / 3.2, (vy * sc.ry) / 3.2);
      }
      geo.computeVertexNormals();

      const wx = isl.x + sc.dx;
      const wz = isl.z + sc.dz;
      const wy = getMistyForestHeight(wx, wz) - 0.12;
      pos.set(wx, wy, wz);
      quat.setFromEuler(new THREE.Euler(0.05 * Math.sin(sc.seed), sc.yaw, 0.04 * Math.cos(sc.seed)));
      scl.set(sc.rx, sc.ry, sc.rz);
      mat4.compose(pos, quat, scl);
      parts.push(prepareForMerge(geo, mat4));
      geo.dispose();
    }

    const merged = mergeGeometries(parts, false)!;
    parts.forEach((g) => g.dispose());

    const islandMat = new THREE.MeshStandardMaterial({
      map: graniteCliff.map,
      normalMap: graniteCliff.normalMap,
      normalScale: new THREE.Vector2(1.75, 1.75),
      roughnessMap: graniteCliff.roughnessMap,
      roughness: 0.92,
      aoMap: graniteCliff.aoMap,
      aoMapIntensity: 0.90
    });
    this.applyWorldMossAndDampness(islandMat, {
      mossAmount: 0.72,
      dampYScale: 1.15,
      wetStreamFactor: 0.95,
      cacheKey: 'misty-river-island-granite-v1'
    });
    applyWorldSpaceWeathering(islandMat, {
      macroScale: 0.32,
      mossHeight: getMistyForestHeight(isl.x, isl.z) + 0.35,
      mossColor: '#2e6022',
      dampRoughness: 0.20,
      dirtTint: '#362e24'
    });

    const islandMesh = new THREE.Mesh(merged, islandMat);
    islandMesh.name = 'RiverRockyIsland';
    islandMesh.castShadow = true;
    islandMesh.receiveShadow = true;
    this.scene.add(islandMesh);

    return [
      { x: isl.x - 0.35, y: getMistyForestHeight(isl.x - 0.35, isl.z - 0.6), z: isl.z - 0.6 },
      { x: isl.x + 0.55, y: getMistyForestHeight(isl.x + 0.55, isl.z + 1.4), z: isl.z + 1.4 }
    ];
  }
