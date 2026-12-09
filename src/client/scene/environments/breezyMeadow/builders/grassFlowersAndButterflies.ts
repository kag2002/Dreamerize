import * as THREE from 'three';
import { SpaceConfig } from '../../../../../shared/types/space';
import {
  createGustWindGrassMaterial
} from '../../../shaders/livingNatureSystem';
import {
  CLOUD_SHADOW_GLSL
} from '../../../shaders/volumetricCloudShader';
import {
  BreezyMeadowScene,
  getBreezyMeadowHeight,
  getMeadowBrookCenterX,
  getMeadowNormal
} from '../BreezyMeadowScene';

export function buildInstancedGrass(this: BreezyMeadowScene, sunDir: THREE.Vector3, windDir2D: THREE.Vector2, config?: SpaceConfig): void {
    const count = 36000;
    // Dual-strata 6-blade radiating tuft: 3 low 0.13m rye/clover base blades + 3 taller 0.36m arching stalks
    // (192,000 blades in 1 draw call!)
    const tPos: number[] = [];
    const tNorm: number[] = [];
    const tUv: number[] = [];
    const tIdx: number[] = [];

    const bladesPerTuft = 6;
    for (let b = 0; b < bladesPerTuft; b++) {
      const isLow = b % 2 === 0;
      const stratumIdx = Math.floor(b / 2);
      const ang = (stratumIdx / 3) * Math.PI * 2 + (isLow ? 0.52 : 0.0) + ((b * 0.37) % 0.45);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const radOff = isLow ? 0.022 + stratumIdx * 0.014 : 0.036 + stratumIdx * 0.012;
      const H = isLow
        ? 0.13 + ((stratumIdx * 0.41) % 1.0) * 0.045
        : 0.34 + ((stratumIdx * 0.53) % 1.0) * 0.08;
      const lean = isLow
        ? 0.09 + ((stratumIdx * 0.33) % 1.0) * 0.04
        : 0.12 + ((stratumIdx * 0.47) % 1.0) * 0.06;
      const W0 = isLow ? 0.056 : 0.044;
      const W1 = isLow ? 0.036 : 0.025;

      const baseV = b * 5;
      const pushV = (lx: number, ly: number, lz: number, u: number, v: number) => {
        const wx = lx * ca - (lz + radOff) * sa + ca * 0.006;
        const wz = lx * sa + (lz + radOff) * ca + sa * 0.006;
        tPos.push(wx, ly, wz);
        const ny = 0.36 + v * 0.46;
        const nLen = Math.hypot(sa, ny, ca) || 1;
        tNorm.push(-sa / nLen, ny / nLen, ca / nLen);
        tUv.push(u, v);
      };

      pushV(-W0 * 0.5, 0.0, 0.0, 0.0, 0.0);
      pushV(W0 * 0.5, 0.0, 0.0, 1.0, 0.0);
      pushV(-W1 * 0.5, 0.46 * H, lean * 0.34, 0.12, 0.46);
      pushV(W1 * 0.5, 0.46 * H, lean * 0.34, 0.88, 0.46);
      pushV(0.0, H, lean, 0.5, 1.0);

      tIdx.push(
        baseV, baseV + 1, baseV + 3,
        baseV, baseV + 3, baseV + 2,
        baseV + 2, baseV + 3, baseV + 4
      );
    }

    const bladeGeo = new THREE.BufferGeometry();
    bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
    bladeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(tNorm, 3));
    bladeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tUv, 2));
    bladeGeo.setIndex(tIdx);

    this.grassMaterial = createGustWindGrassMaterial({
      bladeHeight: 0.42,
      swayStrength: config?.wind?.swayIntensity ?? 0.9,
      coolRoot: '#1d5224',
      warmTip: '#b4ec56',
      sunDir
    });
    this.grassMaterial.uniforms.uWindDir.value.copy(windDir2D).normalize();
    this.grassMaterial.uniforms.uGustSpeed.value = Math.max(0.65, (config?.wind?.speed ?? 2.4) * 0.68);
    this.grassMaterial.uniforms.uCloudCoverage.value = this.currentCloudCoverage;
    this.grassMaterial.uniforms.uCloudShadowStrength.value = 0.56;

    this.grassMesh = new THREE.InstancedMesh(bladeGeo, this.grassMaterial, count);
    this.grassMesh.name = 'InstancedGrass';

    const dummyMatrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const alignQuat = new THREE.Quaternion();
    const yawQuat = new THREE.Quaternion();
    const combinedQuat = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const color = new THREE.Color();

    const coreMaxRadius = 52.0;
    const outerMinRadius = 44.0;
    const outerMaxRadius = 100.0;
    const goldenAngle = 2.399963229728653;

    let placed = 0;
    // Dedicate 3,400 lush bankside tufts right along the extended brook banks, bridge abutments & watermill stone plinth
    const bankTuftTarget = 3400;
    for (let b = 0; placed < bankTuftTarget && b < bankTuftTarget * 3; b++) {
      const j1 = Math.abs(Math.sin(b * 23.719 + 1.3) * 31917.43) % 1.0;
      const j2 = Math.abs(Math.sin(b * 47.311 + 2.7) * 19433.89) % 1.0;
      const z = -90.0 + ((b + j1) / bankTuftTarget) * 176.0;
      const side = b % 2 === 0 ? 1 : -1;
      const halfW = 1.98 + 0.24 * Math.sin(z * 0.18);
      const x = getMeadowBrookCenterX(z) + side * (halfW + 0.08 + Math.pow(j2, 1.35) * 4.5);

      if (this.isExcludedFromFlora(x, z)) continue;

      const y = getBreezyMeadowHeight(x, z);
      position.set(x, y, z);
      getMeadowNormal(x, z, normal);
      alignQuat.setFromUnitVectors(up, normal);
      yawQuat.setFromAxisAngle(normal, j1 * Math.PI * 2);
      combinedQuat.multiplyQuaternions(yawQuat, alignQuat);

      const sy = 0.78 + j2 * 0.62;
      const sx = 0.88 + j1 * 0.36;
      scale.set(sx, sy, sx);
      dummyMatrix.compose(position, combinedQuat, scale);
      this.grassMesh.setMatrixAt(placed, dummyMatrix);

      color.setHSL(0.28 + (j1 - 0.5) * 0.06, 0.58, 0.72 + (j2 - 0.5) * 0.14);
      this.grassMesh.setColorAt(placed, color);
      placed++;
    }

    const coreTarget = 22000;
    for (let i = 0; placed < count && i < count * 2; i++) {
      const j1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1.0;
      const j2 = Math.abs(Math.sin(i * 78.233) * 19341.123) % 1.0;

      const isCore = placed < coreTarget;
      let r: number;
      if (isCore) {
        const coreSpan = coreTarget - bankTuftTarget;
        const rRatio = Math.pow(((i % coreSpan) + j1 * 0.85) / coreSpan, 1.18);
        r = rRatio * coreMaxRadius;
      } else {
        const outerSpan = count - coreTarget;
        const u = ((placed - coreTarget) + j1 * 0.85) / outerSpan;
        r = outerMinRadius + Math.pow(Math.max(0, Math.min(1, u)), 0.82) * (outerMaxRadius - outerMinRadius);
      }
      const theta = i * goldenAngle + (j2 - 0.5) * 0.42;

      const x = r * Math.cos(theta) + (j1 - 0.5) * 0.85;
      const z = r * Math.sin(theta) + (j2 - 0.5) * 0.85 - 2.0;

      if (this.isExcludedFromFlora(x, z)) continue;

      const y = getBreezyMeadowHeight(x, z);
      position.set(x, y, z);
      getMeadowNormal(x, z, normal);

      alignQuat.setFromUnitVectors(up, normal);
      yawQuat.setFromAxisAngle(normal, j1 * Math.PI * 2);
      combinedQuat.multiplyQuaternions(yawQuat, alignQuat);

      const sy = 0.72 + j2 * 0.58;
      const sx = 0.84 + j1 * 0.34;
      scale.set(sx, sy, sx);

      dummyMatrix.compose(position, combinedQuat, scale);
      this.grassMesh.setMatrixAt(placed, dummyMatrix);

      // Olive / emerald / golden-tip botanical hue drift across meadow patches
      const patchWave = Math.sin(x * 0.08 + z * 0.06) * 0.5 + 0.5;
      const hue = 0.22 + patchWave * 0.08 + (j1 - 0.5) * 0.04;
      const sat = 0.48 + patchWave * 0.14;
      const light = 0.72 + (1.0 - patchWave) * 0.12 + (j2 - 0.5) * 0.10;
      color.setHSL(hue, sat, light);
      this.grassMesh.setColorAt(placed, color);
      placed++;
    }

    this.grassMesh.count = placed;
    this.grassMesh.instanceMatrix.needsUpdate = true;
    if (this.grassMesh.instanceColor) {
      this.grassMesh.instanceColor.needsUpdate = true;
    }

    this.scene.add(this.grassMesh);
  }

export function createMultiSpeciesWildflowerMaterial(this: BreezyMeadowScene, sunDir: THREE.Vector3, windDir2D: THREE.Vector2, config?: SpaceConfig): THREE.ShaderMaterial {
    const uniforms = THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0.0 },
        uWindSpeed: { value: config?.wind?.speed ?? 2.4 },
        uWindDirection: { value: windDir2D.clone().normalize() },
        uWindStrength: { value: config?.wind?.swayIntensity ?? 0.9 },
        uGustiness: { value: config?.wind?.gustiness ?? 0.65 },
        uSunDirection: { value: sunDir.clone().normalize() },
        uCloudCoverage: { value: this.currentCloudCoverage },
        uCloudSpeed: { value: this.currentCloudSpeed },
        uCloudShadowStrength: { value: 0.54 },
        uNightFactor: { value: 0.0 }
      }
    ]);

    return new THREE.ShaderMaterial({
      uniforms,
      side: THREE.DoubleSide,
      fog: true,
      vertexColors: true,
      vertexShader: /* glsl */ `
        #include <fog_pars_vertex>

        attribute float aPartSpecies;
        attribute float aSpecies;

        uniform float uTime;
        uniform float uWindSpeed;
        uniform vec2 uWindDirection;
        uniform float uWindStrength;
        uniform float uGustiness;

        varying vec2 vUv;
        varying vec3 vWorldPosition;
        varying vec3 vNormal;
        varying vec3 vInstanceColor;
        varying float vSpecies;

        #ifdef USE_COLOR
        varying vec3 vColor;
        #endif

        void main() {
          // Collapse sub-meshes belonging to other species outside clip space (0 fragment cost)
          if (abs(aPartSpecies - aSpecies) > 0.25) {
            vUv = vec2(0.0);
            vWorldPosition = vec3(0.0);
            vNormal = vec3(0.0, 1.0, 0.0);
            vInstanceColor = vec3(1.0);
            vSpecies = aSpecies;
            #ifdef USE_COLOR
            vColor = vec3(0.0);
            #endif
            vec4 mvPosition = vec4(0.0, 0.0, 100.0, 1.0);
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            #include <fog_vertex>
            return;
          }

          vUv = uv;
          vSpecies = aSpecies;

          #ifdef USE_COLOR
          vColor = color;
          #endif

          vInstanceColor = vec3(1.0);
          #ifdef USE_INSTANCING_COLOR
          vInstanceColor = instanceColor;
          #endif

          vec4 localPos = vec4(position, 1.0);

          #ifdef USE_INSTANCING
          vec4 worldPos = instanceMatrix * localPos;
          vec3 baseWorldPos = vec3(instanceMatrix[3].xyz);
          #else
          vec4 worldPos = modelMatrix * localPos;
          vec3 baseWorldPos = vec3(modelMatrix[3].xyz);
          #endif

          vec2 windDir = normalize(uWindDirection);
          vec2 perpWindDir = vec2(-windDir.y, windDir.x);

          float flex = clamp(uv.y * uv.y, 0.0, 1.0);
          float phase1 = dot(worldPos.xz, windDir) * 0.28 - uTime * uWindSpeed;
          float wave1 = sin(phase1);
          float phase2 = dot(worldPos.xz, windDir) * 0.58 - uTime * (uWindSpeed * 1.7) + 1.25;
          float wave2 = sin(phase2);
          float phaseCross = dot(worldPos.xz, perpWindDir) * 0.45 - uTime * 2.8 + baseWorldPos.x * 0.1;
          float waveCross = sin(phaseCross) * 0.2;

          float gust = (wave1 * 0.65 + 0.35) + uGustiness * wave2 + waveCross;
          float stemStiff = aSpecies > 1.5 && aSpecies < 2.5 ? 0.65 : 0.78;
          vec2 horizontalDisp = (windDir * gust + perpWindDir * waveCross * 0.4) * (uWindStrength * stemStiff) * flex;
          worldPos.xz += horizontalDisp;

          float dispLenSq = dot(horizontalDisp, horizontalDisp);
          worldPos.y -= dispLenSq * 0.30 * flex;

          vWorldPosition = worldPos.xyz;

          #ifdef USE_INSTANCING
          vec3 stemNormal = (instanceMatrix * vec4(normal, 0.0)).xyz;
          #else
          vec3 stemNormal = (modelMatrix * vec4(normal, 0.0)).xyz;
          #endif
          vNormal = normalize(stemNormal);

          vec4 mvPosition = viewMatrix * worldPos;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        #include <fog_pars_fragment>

        uniform float uTime;
        uniform vec3 uSunDirection;
        uniform float uCloudCoverage;
        uniform float uCloudSpeed;
        uniform float uCloudShadowStrength;
        uniform float uNightFactor;

        varying vec2 vUv;
        varying vec3 vWorldPosition;
        varying vec3 vNormal;
        varying vec3 vInstanceColor;
        varying float vSpecies;

        #ifdef USE_COLOR
        varying vec3 vColor;
        #endif

        ${CLOUD_SHADOW_GLSL}

        void main() {
          #ifdef USE_COLOR
          vec3 col = vColor;
          #else
          vec3 col = vec3(0.99, 0.99, 0.96);
          #endif

          // Apply per-instance tint gently on blossoms/petals while keeping stems green
          float instTintMask = smoothstep(0.62, 0.98, vUv.y);
          col *= mix(vec3(1.0), vInstanceColor, instTintMask);

          float rootAO = mix(0.46, 1.0, smoothstep(0.0, 0.38, vUv.y));
          vec3 N = normalize(vNormal);
          if (!gl_FrontFacing) N = -N;
          vec3 L = normalize(uSunDirection);
          vec3 V = normalize(cameraPosition - vWorldPosition);

          float cloudSun = mix(
            1.0,
            sampleCloudShadowAtXZ(vWorldPosition.x, vWorldPosition.z, uTime, uCloudCoverage, uCloudSpeed),
            uCloudShadowStrength
          );

          float NdotL = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
          float diffuse = mix(0.45, 1.06, NdotL) * cloudSun;

          // Backlit translucency: extra airy glow on dandelion pappus puffs & sunlit petals
          float petalMask = smoothstep(0.65, 1.0, vUv.y);
          float backLight = pow(clamp(dot(-V, L), 0.0, 1.0), 2.0);
          float grazing = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 1.6);
          float puffBoost = vSpecies > 2.5 ? 0.42 : 0.26;
          float sss = (backLight * puffBoost + grazing * 0.14) * petalMask * cloudSun * (1.0 - uNightFactor * 0.85);

          col = col * diffuse * rootAO + col * sss;
          float flLuma = dot(col, vec3(0.299, 0.587, 0.114));
          vec3 moonFlower = mix(col, vec3(flLuma * 0.58, flLuma * 0.72, flLuma * 1.24), uNightFactor * 0.65);
          col = moonFlower * mix(vec3(1.0), vec3(0.18, 0.25, 0.52), uNightFactor);
          gl_FragColor = vec4(col, 1.0);
          #include <fog_fragment>
        }
      `
    });
  }

export function buildInstancedFlowers(this: BreezyMeadowScene, sunDir: THREE.Vector3, windDir2D: THREE.Vector2, config?: SpaceConfig): void {
    const count = 3200;
    const flowerGeo = this.createMultiSpeciesWildflowerGeometry();

    this.flowerMaterial = this.createMultiSpeciesWildflowerMaterial(sunDir, windDir2D, config);

    this.flowerMesh = new THREE.InstancedMesh(flowerGeo, this.flowerMaterial, count);
    this.flowerMesh.name = 'InstancedFlowers';

    const dummyMatrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const alignQuat = new THREE.Quaternion();
    const yawQuat = new THREE.Quaternion();
    const combinedQuat = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const color = new THREE.Color();
    const speciesAttr = new Float32Array(count);

    // 0: Chamomile, 1: Buttercup, 2: Lavender Spike, 3: Dandelion Puff
    const clusterCenters: Array<{ x: number; z: number; r: number; count: number; primarySpecies: number }> = [
      { x: 3.0, z: 4.5, r: 4.5, count: 240, primarySpecies: 0 },
      { x: -4.5, z: 1.5, r: 4.5, count: 210, primarySpecies: 1 },
      { x: 6.0, z: -4.0, r: 6.0, count: 220, primarySpecies: 2 },
      { x: 14.0, z: 8.0, r: 5.5, count: 170, primarySpecies: 0 },
      { x: -10.0, z: 12.0, r: 5.0, count: 160, primarySpecies: 3 },
      { x: 18.0, z: -5.0, r: 6.0, count: 160, primarySpecies: 1 },
      { x: -5.0, z: -15.0, r: 5.5, count: 180, primarySpecies: 0 },
      { x: -18.0, z: -8.0, r: 5.0, count: 140, primarySpecies: 2 },
      { x: 25.0, z: 15.0, r: 5.5, count: 130, primarySpecies: 1 },
      { x: 8.0, z: 22.0, r: 5.0, count: 130, primarySpecies: 3 },
      { x: -15.0, z: 25.0, r: 5.5, count: 120, primarySpecies: 0 },
      { x: 2.0, z: -25.0, r: 5.0, count: 130, primarySpecies: 2 },
      { x: -25.0, z: 10.0, r: 6.0, count: 120, primarySpecies: 1 },
      { x: 30.0, z: -10.0, r: 5.0, count: 110, primarySpecies: 0 },
      { x: -28.0, z: -18.0, r: 5.5, count: 110, primarySpecies: 3 },
      // Doubled outer meadow wildflower drifts across [-78..+78]
      { x: -48.0, z: -38.0, r: 7.5, count: 90, primarySpecies: 2 },
      { x: -64.0, z: -12.0, r: 7.0, count: 80, primarySpecies: 0 },
      { x: -56.0, z: 36.0, r: 7.5, count: 90, primarySpecies: 1 },
      { x: -34.0, z: 62.0, r: 7.0, count: 80, primarySpecies: 3 },
      { x: 12.0, z: 68.0, r: 7.5, count: 85, primarySpecies: 0 },
      { x: 48.0, z: 54.0, r: 7.0, count: 80, primarySpecies: 1 },
      { x: 68.0, z: 18.0, r: 7.5, count: 85, primarySpecies: 2 },
      { x: 64.0, z: -28.0, r: 7.0, count: 80, primarySpecies: 0 },
      { x: 44.0, z: -58.0, r: 7.5, count: 85, primarySpecies: 3 },
      { x: -12.0, z: -64.0, r: 7.0, count: 80, primarySpecies: 1 },
      { x: 8.0, z: -78.0, r: 6.5, count: 70, primarySpecies: 0 },
      { x: -72.0, z: 14.0, r: 6.5, count: 70, primarySpecies: 2 }
    ];

    const creamPalette = ['#fffef7', '#fcf9ec', '#faf5e2', '#fff8e6'];
    const buttercupPalette = ['#fffef0', '#fff9d6', '#fff6c2'];
    const lavenderPalette = ['#fcfaff', '#f5efff', '#efe6ff'];
    const dandelionPalette = ['#ffffff', '#f8fafc', '#f5f7f2'];

    const pickSpecies = (idx: number, primary: number): number => {
      const h = (idx * 0.6180339887) % 1.0;
      if (h < 0.58) return primary;
      if (h < 0.78) return 0;
      if (h < 0.88) return 1;
      if (h < 0.94) return 2;
      return 3;
    };

    const pickTint = (species: number, idx: number): string => {
      if (species === 1) return buttercupPalette[idx % buttercupPalette.length];
      if (species === 2) return lavenderPalette[idx % lavenderPalette.length];
      if (species === 3) return dandelionPalette[idx % dandelionPalette.length];
      return creamPalette[idx % creamPalette.length];
    };

    let instanceIdx = 0;

    for (const cluster of clusterCenters) {
      for (let j = 0; j < cluster.count && instanceIdx < count; j++) {
        const u1 = Math.max(0.001, (j + 0.5) / cluster.count);
        const u2 = (j * 1.6180339887) % 1.0;
        const radius = cluster.r * Math.sqrt(-Math.log(1.0 - 0.92 * u1));
        const theta = u2 * Math.PI * 2;

        const x = cluster.x + radius * Math.cos(theta);
        const z = cluster.z + radius * Math.sin(theta);
        if (this.isExcludedFromFlora(x, z)) continue;

        const y = getBreezyMeadowHeight(x, z);
        position.set(x, y, z);
        getMeadowNormal(x, z, normal);

        alignQuat.setFromUnitVectors(up, normal);
        const yaw = ((instanceIdx * 2.39996) % 1.0) * Math.PI * 2;
        yawQuat.setFromAxisAngle(normal, yaw);
        combinedQuat.multiplyQuaternions(yawQuat, alignQuat);

        const species = pickSpecies(instanceIdx, cluster.primarySpecies);
        const baseScale = species === 2 ? 1.12 : species === 3 ? 1.06 : 1.02;
        const s = baseScale + (((instanceIdx * 0.491) % 1.0) - 0.5) * 0.34;
        scale.set(s, s, s);

        dummyMatrix.compose(position, combinedQuat, scale);
        this.flowerMesh.setMatrixAt(instanceIdx, dummyMatrix);

        speciesAttr[instanceIdx] = species;
        color.set(pickTint(species, instanceIdx));
        this.flowerMesh.setColorAt(instanceIdx, color);
        instanceIdx++;
      }
    }

    let fallbackSeed = 0;
    while (instanceIdx < count) {
      fallbackSeed++;
      const angle = fallbackSeed * 2.3999632;
      const dist = 4.0 + ((fallbackSeed * 0.37) % 82.0);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      if (this.isExcludedFromFlora(x, z)) continue;

      const y = getBreezyMeadowHeight(x, z);
      position.set(x, y, z);
      getMeadowNormal(x, z, normal);

      alignQuat.setFromUnitVectors(up, normal);
      const yaw = ((instanceIdx * 2.39996) % 1.0) * Math.PI * 2;
      yawQuat.setFromAxisAngle(normal, yaw);
      combinedQuat.multiplyQuaternions(yawQuat, alignQuat);

      const species = instanceIdx % 4;
      scale.set(0.95, 0.95, 0.95);
      dummyMatrix.compose(position, combinedQuat, scale);
      this.flowerMesh.setMatrixAt(instanceIdx, dummyMatrix);

      speciesAttr[instanceIdx] = species;
      color.set(pickTint(species, instanceIdx));
      this.flowerMesh.setColorAt(instanceIdx, color);
      instanceIdx++;
    }

    flowerGeo.setAttribute('aSpecies', new THREE.InstancedBufferAttribute(speciesAttr, 1));

    this.flowerMesh.instanceMatrix.needsUpdate = true;
    if (this.flowerMesh.instanceColor) {
      this.flowerMesh.instanceColor.needsUpdate = true;
    }

    this.scene.add(this.flowerMesh);
  }

export function createMultiSpeciesWildflowerGeometry(this: BreezyMeadowScene): THREE.BufferGeometry {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const partSpecies: number[] = [];
    const indices: number[] = [];

    let vOff = 0;

    const pushVertex = (
      x: number,
      y: number,
      z: number,
      nx: number,
      ny: number,
      nz: number,
      u: number,
      v: number,
      col: THREE.Color,
      sp: number
    ) => {
      positions.push(x, y, z);
      normals.push(nx, ny, nz);
      uvs.push(u, v);
      colors.push(col.r, col.g, col.b);
      partSpecies.push(sp);
      return vOff++;
    };

    const addCrossedStem = (stemH: number, stemR: number, col: THREE.Color, sp: number) => {
      const a0 = pushVertex(-stemR, 0, 0, 0, 0, 1, 0, 0, col, sp);
      const a1 = pushVertex(stemR, 0, 0, 0, 0, 1, 1, 0, col, sp);
      const a2 = pushVertex(-stemR, stemH, 0, 0, 0, 1, 0, 0.94, col, sp);
      const a3 = pushVertex(stemR, stemH, 0, 0, 0, 1, 1, 0.94, col, sp);
      indices.push(a0, a1, a2, a1, a3, a2);

      const b0 = pushVertex(0, 0, -stemR, 1, 0, 0, 0, 0, col, sp);
      const b1 = pushVertex(0, 0, stemR, 1, 0, 0, 1, 0, col, sp);
      const b2 = pushVertex(0, stemH, -stemR, 1, 0, 0, 0, 0.94, col, sp);
      const b3 = pushVertex(0, stemH, stemR, 1, 0, 0, 1, 0.94, col, sp);
      indices.push(b0, b1, b2, b1, b3, b2);
    };

    // ---- Species 0: Chamomile Daisy ----
    {
      const stemCol = new THREE.Color('#3b8833');
      const centerCol = new THREE.Color('#ffca3a');
      const petalCol = new THREE.Color('#ffffff');
      const stemH = 0.48;
      addCrossedStem(stemH, 0.009, stemCol, 0);

      const cIdx = pushVertex(0, stemH + 0.009, 0, 0, 1, 0, 0.5, 0.96, centerCol, 0);
      const pSegs = 6;
      const pStart = vOff;
      for (let i = 0; i < pSegs; i++) {
        const a = (i / pSegs) * Math.PI * 2;
        pushVertex(Math.cos(a) * 0.02, stemH + 0.004, Math.sin(a) * 0.02, 0, 1, 0, 0.5, 0.96, centerCol, 0);
      }
      for (let i = 0; i < pSegs; i++) {
        indices.push(cIdx, pStart + i, pStart + ((i + 1) % pSegs));
      }

      const petalCount = 8;
      const petalLen = 0.076;
      const cupLift = 0.026;
      for (let i = 0; i < petalCount; i++) {
        const a = (i / petalCount) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const pBase = vOff;
        pushVertex(ca * 0.014, stemH, sa * 0.014, -ca * 0.25, 0.96, -sa * 0.25, 0.5, 1.0, petalCol, 0);
        pushVertex(
          ca * (0.014 + petalLen * 0.55) - sa * 0.017,
          stemH + cupLift * 0.45,
          sa * (0.014 + petalLen * 0.55) + ca * 0.017,
          -ca * 0.25, 0.96, -sa * 0.25, 0.5, 1.0, petalCol, 0
        );
        pushVertex(
          ca * (0.014 + petalLen),
          stemH + cupLift,
          sa * (0.014 + petalLen),
          -ca * 0.25, 0.96, -sa * 0.25, 0.5, 1.0, petalCol, 0
        );
        pushVertex(
          ca * (0.014 + petalLen * 0.55) + sa * 0.017,
          stemH + cupLift * 0.45,
          sa * (0.014 + petalLen * 0.55) - ca * 0.017,
          -ca * 0.25, 0.96, -sa * 0.25, 0.5, 1.0, petalCol, 0
        );
        indices.push(pBase, pBase + 1, pBase + 2, pBase, pBase + 2, pBase + 3);
      }
    }

    // ---- Species 1: Golden Meadow Buttercup ----
    {
      const stemCol = new THREE.Color('#3c8a2e');
      const stamenCol = new THREE.Color('#e08b12');
      const butterCol = new THREE.Color('#ffd624');
      const stemH = 0.44;
      addCrossedStem(stemH, 0.0085, stemCol, 1);

      const cIdx = pushVertex(0, stemH + 0.010, 0, 0, 1, 0, 0.5, 0.96, stamenCol, 1);
      const sSegs = 5;
      const sStart = vOff;
      for (let i = 0; i < sSegs; i++) {
        const a = (i / sSegs) * Math.PI * 2;
        pushVertex(Math.cos(a) * 0.016, stemH + 0.004, Math.sin(a) * 0.016, 0, 1, 0, 0.5, 0.96, stamenCol, 1);
      }
      for (let i = 0; i < sSegs; i++) {
        indices.push(cIdx, sStart + i, sStart + ((i + 1) % sSegs));
      }

      // 5 broad glossy cupped buttercup petals
      const petalCount = 5;
      const petalLen = 0.068;
      const cupLift = 0.036;
      for (let i = 0; i < petalCount; i++) {
        const a = (i / petalCount) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const pBase = vOff;
        pushVertex(ca * 0.010, stemH, sa * 0.010, -ca * 0.4, 0.91, -sa * 0.4, 0.5, 1.0, butterCol, 1);
        pushVertex(
          ca * (0.010 + petalLen * 0.58) - sa * 0.026,
          stemH + cupLift * 0.55,
          sa * (0.010 + petalLen * 0.58) + ca * 0.026,
          -ca * 0.4, 0.91, -sa * 0.4, 0.5, 1.0, butterCol, 1
        );
        pushVertex(
          ca * (0.010 + petalLen),
          stemH + cupLift,
          sa * (0.010 + petalLen),
          -ca * 0.4, 0.91, -sa * 0.4, 0.5, 1.0, butterCol, 1
        );
        pushVertex(
          ca * (0.010 + petalLen * 0.58) + sa * 0.026,
          stemH + cupLift * 0.55,
          sa * (0.010 + petalLen * 0.58) - ca * 0.026,
          -ca * 0.4, 0.91, -sa * 0.4, 0.5, 1.0, butterCol, 1
        );
        indices.push(pBase, pBase + 1, pBase + 2, pBase, pBase + 2, pBase + 3);
      }
    }

    // ---- Species 2: Wild Lavender Spike ----
    {
      const sageStem = new THREE.Color('#4a7c4e');
      const lavDeep = new THREE.Color('#7c4dff');
      const lavLight = new THREE.Color('#c4a7ff');
      const stemH = 0.56;
      addCrossedStem(stemH, 0.008, sageStem, 2);

      const whorls = 4;
      const floretsPerWhorl = 4;
      for (let w = 0; w < whorls; w++) {
        const wy = 0.36 + w * 0.055;
        const rad = 0.032 - w * 0.004;
        const fCol = w < 2 ? lavDeep : lavLight;
        const uvV = Math.min(1.0, wy / stemH);
        for (let f = 0; f < floretsPerWhorl; f++) {
          const a = (f / floretsPerWhorl) * Math.PI * 2 + w * 0.78;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const base = vOff;
          pushVertex(ca * 0.007, wy - 0.012, sa * 0.007, ca, 0.35, sa, 0.5, uvV, fCol, 2);
          pushVertex(ca * rad - sa * 0.016, wy + 0.012, sa * rad + ca * 0.016, ca, 0.4, sa, 0.5, uvV, fCol, 2);
          pushVertex(ca * (rad * 0.85), wy + 0.034, sa * (rad * 0.85), ca, 0.6, sa, 0.5, uvV, fCol, 2);
          pushVertex(ca * rad + sa * 0.016, wy + 0.012, sa * rad - ca * 0.016, ca, 0.4, sa, 0.5, uvV, fCol, 2);
          indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
    }

    // ---- Species 3: Airy Dandelion Seed Puff ----
    {
      const scapeCol = new THREE.Color('#4c7e38');
      const seedCore = new THREE.Color('#6b533b');
      const pappusCol = new THREE.Color('#ffffff');
      const stemH = 0.46;
      addCrossedStem(stemH, 0.0085, scapeCol, 3);

      const centerY = stemH + 0.044;
      // Inner seed receptacle octahedron-like diamond
      const topV = pushVertex(0, centerY + 0.014, 0, 0, 1, 0, 0.5, 0.96, seedCore, 3);
      const botV = pushVertex(0, centerY - 0.014, 0, 0, -1, 0, 0.5, 0.96, seedCore, 3);
      const eqStart = vOff;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        pushVertex(Math.cos(a) * 0.014, centerY, Math.sin(a) * 0.014, Math.cos(a), 0, Math.sin(a), 0.5, 0.96, seedCore, 3);
      }
      for (let i = 0; i < 4; i++) {
        const next = (i + 1) % 4;
        indices.push(topV, eqStart + i, eqStart + next);
        indices.push(botV, eqStart + next, eqStart + i);
      }

      // 3 orthogonal starry pappus discs forming an airy translucent white dandelion sphere
      const puffR = 0.056;
      const planes: Array<[number, number, number, number, number, number]> = [
        [1, 0, 0, 0, 1, 0],
        [0, 0, 1, 0, 1, 0],
        [0.707, 0, 0.707, -0.707, 0, 0.707]
      ];
      for (const [ux, uy, uz, vx, vy, vz] of planes) {
        const nx = uy * vz - uz * vy;
        const ny = uz * vx - ux * vz;
        const nz = ux * vy - uy * vx;
        const cV = pushVertex(0, centerY, 0, nx, ny, nz, 0.5, 1.0, pappusCol, 3);
        const rays = 8;
        const rStart = vOff;
        for (let r = 0; r < rays; r++) {
          const ang = (r / rays) * Math.PI * 2;
          const rad = r % 2 === 0 ? puffR : puffR * 0.62;
          const ca = Math.cos(ang) * rad;
          const sa = Math.sin(ang) * rad;
          pushVertex(ux * ca + vx * sa, centerY + uy * ca + vy * sa, uz * ca + vz * sa, nx, ny, nz, 0.5, 1.0, pappusCol, 3);
        }
        for (let r = 0; r < rays; r++) {
          indices.push(cV, rStart + r, rStart + ((r + 1) % rays));
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('aPartSpecies', new THREE.Float32BufferAttribute(partSpecies, 1));
    geo.setIndex(indices);
    return geo;
  }

export function buildButterflies(this: BreezyMeadowScene): void {
    const count = 96;
    const positions = new Float32Array([
      0.0, 0.0, 0.02, 0.13, 0.04, 0.07, 0.11, 0.02, -0.02,
      0.0, 0.0, -0.01, 0.10, 0.02, -0.02, 0.07, 0.01, -0.09,
      0.0, 0.0, 0.02, -0.11, 0.02, -0.02, -0.13, 0.04, 0.07,
      0.0, 0.0, -0.01, -0.07, 0.01, -0.09, -0.10, 0.02, -0.02
    ]);
    const uvs = new Float32Array([
      0.0, 0.8, 1.0, 1.0, 0.85, 0.5,
      0.0, 0.4, 0.85, 0.5, 0.65, 0.0,
      0.0, 0.8, 0.85, 0.5, 1.0, 1.0,
      0.0, 0.4, 0.65, 0.0, 0.85, 0.5
    ]);

    const butterflyGeo = new THREE.BufferGeometry();
    butterflyGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    butterflyGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    butterflyGeo.computeVertexNormals();

    const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0.0 } }]);

    this.butterflyMaterial = new THREE.ShaderMaterial({
      uniforms,
      side: THREE.DoubleSide,
      fog: true,
      vertexShader: /* glsl */ `
        #include <fog_pars_vertex>
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vInstanceColor;

        void main() {
          vUv = uv;
          vInstanceColor = vec3(1.0, 0.97, 0.86);
          #ifdef USE_INSTANCING_COLOR
          vInstanceColor = instanceColor;
          #endif

          vec3 anchor = vec3(instanceMatrix[3].xyz);
          float phase = fract(sin(dot(anchor.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.28318;
          float flapSpeed = 10.5 + mod(phase * 3.1, 4.0);
          float flap = sin(uTime * flapSpeed + phase * 5.0);
          vec3 p = position;
          p.y += uv.x * flap * 0.11;

          vec4 worldPos = instanceMatrix * vec4(p, 1.0);
          float flightT = uTime * 0.62 + phase;
          worldPos.x += sin(flightT) * 2.2 + cos(flightT * 0.5) * 1.1;
          worldPos.y += sin(flightT * 2.1) * 0.35 + flap * 0.03;
          worldPos.z += cos(flightT * 0.85) * 2.0;

          vec4 mvPosition = viewMatrix * worldPos;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        #include <fog_pars_fragment>
        varying vec2 vUv;
        varying vec3 vInstanceColor;

        void main() {
          vec3 col = vInstanceColor;
          float edgeAccent = smoothstep(0.65, 1.0, vUv.x);
          col = mix(col, col * 0.72, edgeAccent * 0.35);
          gl_FragColor = vec4(col, 1.0);
          #include <fog_fragment>
        }
      `
    });

    this.butterflyMesh = new THREE.InstancedMesh(butterflyGeo, this.butterflyMaterial, count);
    this.butterflyMesh.name = 'InstancedButterflies';

    const dummy = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const col = new THREE.Color();
    const palette = [
      new THREE.Color('#fffdf0'),
      new THREE.Color('#fde68a'),
      new THREE.Color('#bae6fd'),
      new THREE.Color('#fed7aa')
    ];

    for (let i = 0; i < count; i++) {
      const r = 3.0 + ((i * 0.6180339) % 1.0) * 78.0;
      const theta = i * 2.3999632;
      const x = r * Math.cos(theta);
      const z = r * Math.sin(theta);
      const y = getBreezyMeadowHeight(x, z) + 0.95 + ((i * 0.43) % 1.0) * 1.8;

      pos.set(x, y, z);
      quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), theta + Math.PI * 0.5);
      const s = 0.85 + ((i * 0.29) % 1.0) * 0.45;
      scale.set(s, s, s);
      dummy.compose(pos, quat, scale);
      this.butterflyMesh.setMatrixAt(i, dummy);

      col.copy(palette[i % palette.length]);
      this.butterflyMesh.setColorAt(i, col);
    }

    this.butterflyMesh.instanceMatrix.needsUpdate = true;
    if (this.butterflyMesh.instanceColor) {
      this.butterflyMesh.instanceColor.needsUpdate = true;
    }

    this.scene.add(this.butterflyMesh);
  }

export function buildPollenMotes(this: BreezyMeadowScene, windDir2D: THREE.Vector2, config?: SpaceConfig): void {
    const count = 480;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const types = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const r = 2.5 + ((i * 0.6180339) % 1.0) * 84.0;
      const theta = i * 2.39996;
      const x = r * Math.cos(theta);
      const z = r * Math.sin(theta);
      const y = getBreezyMeadowHeight(x, z) + 0.55 + ((i * 0.37) % 1.0) * 4.8;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      phases[i] = i * 0.73;
      types[i] = i % 2 === 0 ? 1.0 : 0.0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aType', new THREE.BufferAttribute(types, 1));

    this.pollenMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uWindSpeed: { value: config?.wind?.speed ?? 2.4 },
        uWindDirection: { value: windDir2D.clone().normalize() },
        uOpacity: { value: 1.0 }
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uWindSpeed;
        uniform vec2 uWindDirection;
        attribute float aPhase;
        attribute float aType;
        varying float vAlpha;
        varying float vType;
        void main() {
          vType = aType;
          vec3 p = position;
          vec2 wDir = normalize(uWindDirection);
          float speed = mix(0.45, 0.85, aType) * max(0.35, uWindSpeed * 0.45);
          float travel = mod(uTime * speed + aPhase * 3.0, 24.0) - 12.0;
          p.x += wDir.x * travel + sin(uTime * 0.55 + aPhase) * 1.6;
          p.z += wDir.y * travel + cos(uTime * 0.48 + aPhase * 1.3) * 1.6;
          p.y += sin(uTime * 0.85 + aPhase * 1.7) * 0.72 + aType * 0.42 * sin(uTime * 0.52 + aPhase);
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          float baseSize = mix(24.0, 44.0, aType);
          gl_PointSize = clamp(baseSize / max(-mvPosition.z, 1.0), 2.5, 11.0);
          vAlpha = 0.54 + 0.42 * sin(uTime * 1.5 + aPhase);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying float vAlpha;
        varying float vType;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          if (d > 0.5) discard;

          if (vType > 0.5) {
            float angle = atan(c.y, c.x);
            float rays = pow(abs(cos(angle * 4.0)), 4.0);
            float pappus = (1.0 - smoothstep(0.12, 0.48, d)) * (0.28 + 0.72 * rays);
            float core = 1.0 - smoothstep(0.02, 0.14, d);
            float alpha = clamp(core + pappus * 0.88, 0.0, 1.0) * vAlpha * 0.92 * uOpacity;
            gl_FragColor = vec4(1.0, 0.995, 0.96, alpha);
          } else {
            float glow = 1.0 - smoothstep(0.05, 0.5, d);
            gl_FragColor = vec4(1.0, 0.98, 0.84, glow * vAlpha * 0.82 * uOpacity);
          }
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending
    });

    this.pollenPoints = new THREE.Points(geo, this.pollenMaterial);
    this.pollenPoints.name = 'SunlitPollenMotes';
    this.scene.add(this.pollenPoints);
  }
