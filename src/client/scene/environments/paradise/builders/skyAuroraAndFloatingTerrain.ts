import * as THREE from 'three';
import {
  createCloudBillowMaterial,
  createCloudSeaMaterial,
  createDistantHorizonSilhouetteMaterial,
  createHangingVineMaterial,
  createParadiseGroundPbrMaterial,
  createParadiseSkyMaterial,
  createRainbowAuroraMaterial
} from '../../../shaders/paradiseShader';
import {
  createVolumetricCloudDome
} from '../../../shaders/volumetricCloudShader';
import {
  PbrTextureSet
} from '../../../textures/pbrTextures';
import {
  applyBoxPlanarUVs,
  createTaperedBranchGeometry,
  getParadiseHeight,
  getParadiseNormal,
  mergeNormalizedParts,
  normalizeForMerge,
  ParadiseScene,
  pseudoRand,
  scaleUVs
} from '../ParadiseScene';
import { OUTER_ANGEL_ISLAND_CENTERS } from '../paradiseAngelBuilder';

export function buildSkyDomeAndIBL(this: ParadiseScene, renderer?: THREE.WebGLRenderer): void {
    const geo = new THREE.SphereGeometry(480, 64, 32);
    this.skyMaterial = createParadiseSkyMaterial({
      topColor: this.currentConfig!.sky.topColor,
      bottomColor: this.currentConfig!.sky.bottomColor,
      horizonColor: this.currentConfig!.sky.horizonColor,
      sunDirection: this.currentConfig!.lighting.directional.position,
      sunGlow: this.currentConfig!.sky.moonGlow ?? 0.85,
      cloudSpeed: this.currentConfig!.sky.cloudSpeed ?? 0.45,
      swirlSpeed: this.currentConfig!.sky.swirlSpeed ?? 0.5
    });
    const skyMesh = new THREE.Mesh(geo, this.skyMaterial);
    skyMesh.name = 'SkyDome';
    skyMesh.renderOrder = -10;
    this.scene.add(skyMesh);

    // Raymarched Perlin-Worley Volumetric Cloud Dome framing the golden rainbow horizon
    const sunDir = new THREE.Vector3(...this.currentConfig!.lighting.directional.position).normalize();
    const cloudCoverage = Math.max(0.62, this.currentConfig!.sky.cloudCoverage ?? 0.65);
    this.volumetricCloudDome = createVolumetricCloudDome({
      radius: 360,
      baseY: 20,
      topY: 118,
      coverage: cloudCoverage,
      tint: '#fff1e0',
      sunDirection: sunDir,
      ghibliToon: true,
      speed: this.currentConfig!.sky.cloudSpeed ?? 0.45
    });
    this.volumetricCloudDome.uniforms.uShadowColor.value.set('#5a72a8');
    const initFogColor = new THREE.Color(this.currentConfig!.fog.color);
    this.volumetricCloudDome.uniforms.uFogColor.value.copy(initFogColor);
    this.volumetricCloudDome.mesh.renderOrder = -5;
    this.volumetricCloudDome.update(0, sunDir, initFogColor, cloudCoverage);
    this.scene.add(this.volumetricCloudDome.mesh);

    // Bake golden-hour celestial SkyDome into PMREMGenerator IBL for vivid metallic gold & honed Carrara reflections
    if (renderer && typeof renderer.getContext === 'function') {
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();

        const envScene = new THREE.Scene();
        const envGeo = new THREE.SphereGeometry(80, 32, 16);
        const envMat = createParadiseSkyMaterial({
          topColor: this.currentConfig!.sky.topColor,
          bottomColor: this.currentConfig!.sky.bottomColor,
          horizonColor: this.currentConfig!.sky.horizonColor,
          sunDirection: this.currentConfig!.lighting.directional.position,
          sunGlow: (this.currentConfig!.sky.moonGlow ?? 0.85) * 0.85,
          cloudSpeed: 0.0,
          swirlSpeed: 0.0
        });
        const envSkyMesh = new THREE.Mesh(envGeo, envMat);
        envScene.add(envSkyMesh);

        // Warm sunlit cloud-sea bounce dome underneath so gold underside catches warm pearl reflections
        const bounceGeo = new THREE.SphereGeometry(40, 24, 12, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48);
        const bounceMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color('#edd2b6'),
          side: THREE.BackSide
        });
        const bounceMesh = new THREE.Mesh(bounceGeo, bounceMat);
        envScene.add(bounceMesh);

        // Calibrated HDR celestial sun disc proxy so polished gold glints without blowing out marble pavement
        const sunProxyGeo = new THREE.SphereGeometry(6.5, 16, 12);
        const sunProxyMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.95, 1.45, 0.85) });
        const sunProxy = new THREE.Mesh(sunProxyGeo, sunProxyMat);
        const sunPos = this.currentConfig!.lighting.directional.position;
        sunProxy.position.set(sunPos[0], sunPos[1], sunPos[2]).normalize().multiplyScalar(62);
        envScene.add(sunProxy);

        this.envRenderTarget = pmrem.fromScene(envScene, 0.036);
        this.scene.environment = this.envRenderTarget.texture;
        this.scene.environmentIntensity = 0.58;

        envGeo.dispose();
        envMat.dispose();
        bounceGeo.dispose();
        bounceMat.dispose();
        sunProxyGeo.dispose();
        sunProxyMat.dispose();
        pmrem.dispose();
      } catch {
        // Safe fallback in headless mock renderers
      }
    }
  }

export function buildRainbowAuroraArches(this: ParadiseScene): void {
    this.rainbowMaterials = [];
    const radiance = this.currentConfig!.sky.moonGlow ?? 0.85;
    const swirlSpeed = this.currentConfig!.sky.swirlSpeed ?? 0.5;

    const createArchRibbon = (
      radius: number,
      width: number,
      arcSpan: number,
      tiltX: number,
      rotY: number,
      centerOffset: THREE.Vector3,
      name: string,
      radScale: number
    ) => {
      const segsU = 96;
      const segsV = 12;
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      for (let i = 0; i <= segsU; i++) {
        const u = i / segsU;
        const theta = (u - 0.5) * arcSpan;
        for (let j = 0; j <= segsV; j++) {
          const v = j / segsV;
          const rOffset = (v - 0.5) * width;
          const x = Math.sin(theta) * (radius + rOffset);
          const y = Math.cos(theta) * (radius + rOffset);
          const z = Math.sin(u * Math.PI * 2.0) * 4.5 + (v - 0.5) * 1.4;
          positions.push(x, y, z);
          uvs.push(u, v);
        }
      }

      for (let i = 0; i < segsU; i++) {
        for (let j = 0; j < segsV; j++) {
          const a = i * (segsV + 1) + j;
          const b = (i + 1) * (segsV + 1) + j;
          const c = (i + 1) * (segsV + 1) + (j + 1);
          const d = i * (segsV + 1) + (j + 1);
          indices.push(a, b, d, b, c, d);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();

      const mat = createRainbowAuroraMaterial({
        radiance: radiance * radScale,
        swirlSpeed
      });
      this.rainbowMaterials.push(mat);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = name;
      mesh.renderOrder = -2;
      mesh.position.copy(centerOffset);
      mesh.rotation.set(tiltX, rotY, 0);
      this.scene.add(mesh);
    };

    createArchRibbon(156, 28.0, Math.PI * 1.06, -0.22, 0.06, new THREE.Vector3(0, -34, -158), 'CelestialRainbowArch', 1.0);
    createArchRibbon(158, 25.0, Math.PI * 0.98, 0.22, Math.PI - 0.1, new THREE.Vector3(0, -32, 158), 'CelestialAuroraHalo', 0.72);
  }

export function buildCloudSea(this: ParadiseScene): void {
    // 1. Continuous 360° Undulating Sea of Sunlit Multi-Octave FBM Clouds beneath the floating sanctuary
    const radialSegs = 92;
    const angularSegs = 128;
    const maxR = 620;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let ir = 0; ir <= radialSegs; ir++) {
      const t = ir / radialSegs;
      const r = Math.pow(t, 1.35) * maxR;
      for (let ia = 0; ia <= angularSegs; ia++) {
        const a = (ia / angularSegs) * Math.PI * 2;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        positions.push(x, -11.5, z);
        uvs.push(ia / angularSegs, t);
      }
    }

    for (let ir = 0; ir < radialSegs; ir++) {
      for (let ia = 0; ia < angularSegs; ia++) {
        const a = ir * (angularSegs + 1) + ia;
        const b = (ir + 1) * (angularSegs + 1) + ia;
        const c = (ir + 1) * (angularSegs + 1) + (ia + 1);
        const d = ir * (angularSegs + 1) + (ia + 1);
        indices.push(a, d, b, b, d, c);
      }
    }

    const seaGeo = new THREE.BufferGeometry();
    seaGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    seaGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    seaGeo.setIndex(indices);
    seaGeo.computeVertexNormals();

    this.cloudSeaMaterial = createCloudSeaMaterial({
      sunDirection: this.currentConfig!.lighting.directional.position,
      cloudSpeed: this.currentConfig!.sky.cloudSpeed ?? 0.45,
      horizonColor: this.currentConfig!.sky.horizonColor
    });
    const seaMesh = new THREE.Mesh(seaGeo, this.cloudSeaMaterial);
    seaMesh.name = 'CloudSea';
    this.scene.add(seaMesh);

    const deepSeaGeo = seaGeo.clone();
    deepSeaGeo.translate(0, -8.5, 0);
    const deepSeaMesh = new THREE.Mesh(deepSeaGeo, this.cloudSeaMaterial);
    deepSeaMesh.name = 'CloudSeaDeep';
    this.scene.add(deepSeaMesh);

    // 2. FBM/Worley-Dissolved Volumetric Cloud Billow Mounds encircling the floating islands (strictly clear of walkable islands!)
    const puffParts: THREE.BufferGeometry[] = [];
    const lobes = [
      { x: 0, y: 0.1, z: 0, r: 1.0 },
      { x: -0.78, y: -0.18, z: 0.25, r: 0.72 },
      { x: 0.82, y: -0.15, z: -0.22, r: 0.75 },
      { x: 0.18, y: 0.55, z: 0.15, r: 0.62 },
      { x: -0.24, y: -0.20, z: -0.68, r: 0.64 }
    ];
    for (const lobe of lobes) {
      const s = new THREE.SphereGeometry(lobe.r, 14, 10);
      s.scale(1.38, 0.72, 1.28);
      s.translate(lobe.x, lobe.y, lobe.z);
      puffParts.push(normalizeForMerge(s));
    }
    const puffGeo = mergeNormalizedParts(puffParts);

    this.cloudBillowMaterial = createCloudBillowMaterial({
      sunDirection: this.currentConfig!.lighting.directional.position,
      cloudSpeed: this.currentConfig!.sky.cloudSpeed ?? 0.45,
      horizonColor: this.currentConfig!.sky.horizonColor
    });

    const billowCount = 152;
    const billows = new THREE.InstancedMesh(puffGeo, this.cloudBillowMaterial, billowCount);
    billows.name = 'CloudSeaBillows';
    const col = new THREE.Color();

    const isWalkableExclusion = (wx: number, wz: number, pad = 10) => {
      const ax = Math.abs(wx);
      if (Math.hypot(wx, wz) < 48 + pad) return true;
      if (Math.hypot(ax - 48, wz + 10) < 16 + pad) return true;
      if (Math.hypot(ax - 84, wz + 10) < 22 + pad) return true;
      if (Math.hypot(wx, wz - 74) < 23 + pad) return true;
      if (Math.hypot(wx, wz + 76) < 22 + pad) return true;
      if (Math.abs(wz + 10) < 8 + pad && ax < 74 + pad) return true;
      if (ax < 8 + pad && wz > -72 - pad && wz < 68 + pad) return true;
      const isletCenters: ReadonlyArray<[number, number, number]> = [
        [64, -36, 13], [-64, -34, 14], [52, 44, 12], [-54, 38, 12],
        [-46, -74, 14], [48, -70, 13], [0, -118, 16], [0, 114, 13],
        [126, 24, 15], [-128, 22, 15], [114, -78, 15], [-116, -76, 14],
        [-64, -58, 11], [-34, -94, 11], [32, -96, 11], [68, -56, 11], [-98, 16, 11], [96, 22, 11]
      ];
      for (let k = 0; k < isletCenters.length; k++) {
        const [ix, iz, ir] = isletCenters[k];
        if (Math.hypot(wx - ix, wz - iz) < ir + pad) return true;
      }
      return false;
    };

    for (let i = 0; i < billowCount; i++) {
      const r1 = pseudoRand(i * 3.1 + 1.0);
      const r2 = pseudoRand(i * 5.7 + 2.0);
      const scaleXZ = 13.5 + r2 * 18.0;
      const scaleY = 3.4 + r1 * 3.4;
      let angle = (i / billowCount) * Math.PI * 2.0 + (r1 - 0.5) * 0.22;
      let dist = 58.0 + r2 * 215.0;
      let px = Math.cos(angle) * dist;
      let pz = Math.sin(angle) * dist;
      let tries = 0;
      while (isWalkableExclusion(px, pz, scaleXZ * 0.55) && tries < 10) {
        angle += 0.26;
        dist += 18.0;
        px = Math.cos(angle) * dist;
        pz = Math.sin(angle) * dist;
        tries++;
      }
      const py = isWalkableExclusion(px, pz, scaleXZ * 0.55)
        ? -14.8
        : -13.2 + r1 * 2.8 + (dist > 160 ? 4.2 + r2 * 5.0 : 0);

      this.tmpPos.set(px, py, pz);
      this.tmpEuler.set(0, r1 * Math.PI * 2, 0);
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.set(scaleXZ, scaleY, scaleXZ * (0.8 + r1 * 0.35));
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      billows.setMatrixAt(i, this.tmpMatrix);

      col.setRGB(0.95 + r1 * 0.05, 0.92 + r2 * 0.06, 0.94 + (1 - r1) * 0.06);
      billows.setColorAt(i, col);
    }
    billows.instanceMatrix.needsUpdate = true;
    if (billows.instanceColor) billows.instanceColor.needsUpdate = true;
    this.scene.add(billows);
  }

export function buildDistantAlpineHorizon(this: ParadiseScene): void {
    // 360° Layered Aerial-Perspective Alpine Mountain Ranges & Floating Citadel Silhouettes (r = 320..425m)
    const horizonParts: THREE.BufferGeometry[] = [];
    const layers = [
      { radius: 335, baseElev: -12.0, peakAmp: 26.0, segs: 160, seed: 1.7, templeCount: 8 },
      { radius: 395, baseElev: -10.0, peakAmp: 42.0, segs: 180, seed: 4.3, templeCount: 10 }
    ];

    for (let li = 0; li < layers.length; li++) {
      const layer = layers[li];
      const pos: number[] = [];
      const idx: number[] = [];

      for (let i = 0; i <= layer.segs; i++) {
        const a = (i / layer.segs) * Math.PI * 2;
        const rJitter = Math.sin(a * 7.0 + layer.seed) * 14.0 + Math.cos(a * 13.0 - layer.seed) * 8.0;
        const rr = layer.radius + rJitter;
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;

        const ridge =
          Math.pow(0.5 + 0.5 * Math.sin(a * 6.0 + layer.seed), 1.6) * 0.50 +
          Math.pow(0.5 + 0.5 * Math.cos(a * 14.0 - layer.seed * 1.4), 1.8) * 0.32 +
          Math.sin(a * 29.0 + layer.seed * 2.1) * 0.12 +
          0.16;
        const topY = layer.baseElev + ridge * layer.peakAmp;

        pos.push(x, layer.baseElev - 6.0, z);
        pos.push(x, topY, z);
      }

      for (let i = 0; i < layer.segs; i++) {
        const b0 = i * 2;
        const t0 = i * 2 + 1;
        const b1 = (i + 1) * 2;
        const t1 = (i + 1) * 2 + 1;
        idx.push(b0, t0, b1, t0, t1, b1);
      }

      const ridgeGeo = new THREE.BufferGeometry();
      ridgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      ridgeGeo.setIndex(idx);
      ridgeGeo.computeVertexNormals();
      horizonParts.push(normalizeForMerge(ridgeGeo));

      // Subtle distant sanctuary temple spire silhouettes perched on alpine ridges
      for (let ti = 0; ti < layer.templeCount; ti++) {
        const ta = ((ti + 0.5) / layer.templeCount) * Math.PI * 2 + li * 0.35;
        const rr = layer.radius - 12.0;
        const tx = Math.cos(ta) * rr;
        const tz = Math.sin(ta) * rr;
        const ridge =
          Math.pow(0.5 + 0.5 * Math.sin(ta * 6.0 + layer.seed), 1.6) * 0.50 +
          Math.pow(0.5 + 0.5 * Math.cos(ta * 14.0 - layer.seed * 1.4), 1.8) * 0.32 +
          0.16;
        const baseT = layer.baseElev + ridge * layer.peakAmp * 0.85;

        const tower = new THREE.CylinderGeometry(4.2, 6.2, 12.0, 12);
        tower.translate(tx, baseT + 5.0, tz);
        horizonParts.push(normalizeForMerge(tower));

        const cupola = new THREE.SphereGeometry(4.4, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
        cupola.translate(tx, baseT + 10.8, tz);
        horizonParts.push(normalizeForMerge(cupola));

        const needle = new THREE.ConeGeometry(0.6, 5.5, 8);
        needle.translate(tx, baseT + 16.5, tz);
        horizonParts.push(normalizeForMerge(needle));
      }
    }

    this.horizonSilhouetteMaterial = createDistantHorizonSilhouetteMaterial({
      sunDirection: this.currentConfig!.lighting.directional.position,
      fogColor: this.currentConfig!.fog.color
    });
    const horizonMesh = new THREE.Mesh(mergeNormalizedParts(horizonParts), this.horizonSilhouetteMaterial);
    horizonMesh.name = 'DistantAlpineHorizonSilhouettes';
    this.scene.add(horizonMesh);
  }

export function buildFloatingSanctuaryTerrain(this: ParadiseScene, marbleSet: PbrTextureSet, turfSet: PbrTextureSet): void {
    const terrainParts: THREE.BufferGeometry[] = [];
    const tmpN = new THREE.Vector3();

    const buildDisc = (cx: number, cz: number, maxR: number, radialSegs: number, angularSegs: number) => {
      const positions: number[] = [];
      const normals: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      for (let ir = 0; ir <= radialSegs; ir++) {
        const t = ir / radialSegs;
        const r = t * maxR;
        for (let ia = 0; ia <= angularSegs; ia++) {
          const a = (ia / angularSegs) * Math.PI * 2;
          const x = cx + Math.cos(a) * r;
          const z = cz + Math.sin(a) * r;

          let y = getParadiseHeight(x, z, false);
          if (r > maxR - 0.85) {
            const lip = (r - (maxR - 0.85)) / 0.85;
            y -= lip * lip * 0.14;
          }
          positions.push(x, y, z);

          getParadiseNormal(x, z, tmpN);
          normals.push(tmpN.x, tmpN.y, tmpN.z);
          uvs.push(x * 0.05 + 0.5, z * 0.05 + 0.5);
        }
      }

      for (let ir = 0; ir < radialSegs; ir++) {
        for (let ia = 0; ia < angularSegs; ia++) {
          const a = ir * (angularSegs + 1) + ia;
          const b = (ir + 1) * (angularSegs + 1) + ia;
          const c = (ir + 1) * (angularSegs + 1) + (ia + 1);
          const d = ir * (angularSegs + 1) + (ia + 1);
          indices.push(a, d, b, b, d, c);
        }
      }

      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(indices);
      g.computeVertexNormals();
      terrainParts.push(normalizeForMerge(g));
    };

    // Main floating sanctuary island disc + East & West Walkable Outer Celestial Terraces
    // + Far East/West Cherry-Blossom Sanctuaries & South/North Lotus Sanctuaries
    buildDisc(0, 0, 42.1, 64, 128);
    buildDisc(48.0, -10.0, 11.4, 24, 56);
    buildDisc(-48.0, -10.0, 11.4, 24, 56);
    buildDisc(84.0, -10.0, 16.5, 32, 72);
    buildDisc(-84.0, -10.0, 16.5, 32, 72);
    buildDisc(0.0, 74.0, 17.5, 34, 72);
    buildDisc(0.0, -76.0, 16.5, 32, 72);

    const terrainGeo = mergeNormalizedParts(terrainParts);
    const { material, uniforms } = createParadiseGroundPbrMaterial(marbleSet, turfSet);
    this.groundMaterial = material;
    this.groundUniforms = uniforms;

    const mesh = new THREE.Mesh(terrainGeo, this.groundMaterial);
    mesh.name = 'FloatingSanctuaryTerrain';
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

export function buildCliffUndersideAndIslets(this: ParadiseScene): void {
    const cliffMat = this.graniteCliffMaterial!;
    const turfCapMat = this.isletTurfCapMaterial!;
    const marbleMat = this.carraraMarbleMaterial!;
    const goldMat = this.polishedGoldMaterial!;
    const spillwayAngles = [-0.44, -2.65, 0.85];

    // 1. Main Floating Island Sculpted Tiered Limestone Canyon Cliff Underside (with recessed spillway weir notches!)
    const buildCanyonSkirt = (
      cx: number,
      cz: number,
      topRadius: number,
      dropDepth: number,
      radialSegs: number,
      heightSegs: number,
      uScale: number,
      vScale: number,
      carveSpillways = false
    ): THREE.BufferGeometry => {
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      for (let ih = 0; ih <= heightSegs; ih++) {
        const v = ih / heightSegs;
        const tierPhase = v * 6.5;
        const tierSaw = Math.sin(tierPhase * Math.PI * 2.0) * 0.45 + Math.sin(tierPhase * Math.PI * 4.0) * 0.16;
        const strataRipple = Math.sin(v * Math.PI * 14.0) * 0.36;

        for (let ia = 0; ia <= radialSegs; ia++) {
          const u = ia / radialSegs;
          const a = u * Math.PI * 2;
          const buttressRib = Math.pow(0.5 + 0.5 * Math.sin(a * 11.0 + tierPhase * 0.45), 1.4) * 1.85 * (topRadius / 42.2);
          const crag =
            (Math.sin(a * 13.0 + v * 4.5) * 1.15 +
              Math.cos(a * 23.0 - v * 7.0) * 0.65 +
              Math.sin(a * 37.0 + v * 12.0) * 0.32 +
              tierSaw * 1.25 +
              strataRipple +
              buttressRib) *
            (topRadius / 42.2);

          // Recessed stone weir notch carving at the 3 waterfall spillway channels
          let notchMask = 0.0;
          if (carveSpillways) {
            for (const sa of spillwayAngles) {
              let diff = Math.abs(a - sa);
              while (diff > Math.PI) diff = Math.abs(diff - Math.PI * 2);
              if (diff < 0.14) {
                const nt = 1.0 - diff / 0.14;
                notchMask = Math.max(notchMask, nt * nt * (3.0 - 2.0 * nt));
              }
            }
          }
          const notchDepthEnv = Math.exp(-v * 4.5);

          // At ih=0 (v=0), lock strictly to terrain rim radius + 0.15m cornice overhang
          const corniceBulge = Math.sin(Math.min(1.0, v / 0.10) * Math.PI) * 0.65 * (topRadius / 42.2);
          const baseR = topRadius * Math.pow(Math.max(1.0 - v * 0.94, 0.03), 0.66) + corniceBulge - notchMask * notchDepthEnv * 1.55;
          const cragEnv = Math.sin(Math.min(1.0, v * 1.05) * Math.PI) * 0.92;
          const r = Math.max(0.9, baseR + crag * cragEnv);
          const x = cx + Math.cos(a) * r;
          const z = cz + Math.sin(a) * r;
          const rimX = cx + Math.cos(a) * (topRadius - 0.15);
          const rimZ = cz + Math.sin(a) * (topRadius - 0.15);
          const rimY = getParadiseHeight(rimX, rimZ, false) + 0.04 - notchMask * notchDepthEnv * 0.42;
          const y =
            rimY -
            Math.pow(Math.max(0, v), 1.06) * dropDepth +
            Math.sin(a * 7.0 + v * 5.0) * 0.48 * v +
            tierSaw * 0.45 * v;

          positions.push(x, y, z);
          uvs.push(u * uScale, v * vScale);
        }
      }

      for (let ih = 0; ih < heightSegs; ih++) {
        for (let ia = 0; ia < radialSegs; ia++) {
          const a = ih * (radialSegs + 1) + ia;
          const b = (ih + 1) * (radialSegs + 1) + ia;
          const c = (ih + 1) * (radialSegs + 1) + (ia + 1);
          const d = ih * (radialSegs + 1) + (ia + 1);
          indices.push(a, b, d, b, c, d);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    const skirtParts: THREE.BufferGeometry[] = [
      normalizeForMerge(buildCanyonSkirt(0, 0, 42.15, 17.6, 192, 36, 1.8, 0.35, true)),
      normalizeForMerge(buildCanyonSkirt(48.0, -10.0, 11.45, 11.8, 64, 20, 0.55, 0.28, false)),
      normalizeForMerge(buildCanyonSkirt(-48.0, -10.0, 11.45, 11.8, 64, 20, 0.55, 0.28, false)),
      normalizeForMerge(buildCanyonSkirt(84.0, -10.0, 16.55, 14.8, 84, 24, 0.78, 0.30, false)),
      normalizeForMerge(buildCanyonSkirt(-84.0, -10.0, 16.55, 14.8, 84, 24, 0.78, 0.30, false)),
      normalizeForMerge(buildCanyonSkirt(0.0, 74.0, 17.55, 14.6, 88, 24, 0.82, 0.30, false)),
      normalizeForMerge(buildCanyonSkirt(0.0, -76.0, 16.55, 15.2, 84, 24, 0.78, 0.30, false))
    ];

    const skirtMesh = new THREE.Mesh(mergeNormalizedParts(skirtParts), cliffMat);
    skirtMesh.name = 'IslandCliffBody';
    skirtMesh.castShadow = true;
    skirtMesh.receiveShadow = true;
    this.scene.add(skirtMesh);

    // 1b. Sculpted Fractured Limestone Waterfall Lip Boulders, Recessed Stone Weir Channels & Canyon Rim Buttresses
    const spillwayParts: THREE.BufferGeometry[] = [];
    for (let wi = 0; wi < spillwayAngles.length; wi++) {
      const a = spillwayAngles[wi];
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const tangX = -sinA;
      const tangZ = cosA;
      const rimY = getParadiseHeight(cosA * 40.5, sinA * 40.5);

      // Recessed stone weir channel cheek-boulders flanking the waterfall throat from r=35.8 out to r=42.2
      for (const side of [-1, 1]) {
        for (let ci = 0; ci < 3; ci++) {
          const chR = 36.4 + ci * 2.15;
          const chLat = side * (2.65 + ci * 0.22);
          const chX = cosA * chR + tangX * chLat;
          const chZ = sinA * chR + tangZ * chLat;
          const chY = getParadiseHeight(chX, chZ) - 0.15 - ci * 0.24;
          const cheekBoulder = this.createCraggyRockGeometry(
            1.45 + (ci % 2) * 0.35,
            1.15 + ci * 0.25,
            1.55 + ci * 0.22,
            3,
            wi * 17.3 + side * 5.7 + ci * 2.9,
            0.35
          );
          cheekBoulder.rotateY(-a + side * 0.28);
          cheekBoulder.translate(chX, chY, chZ);
          spillwayParts.push(normalizeForMerge(cheekBoulder));
        }

        // Stepped cliffside spillway framing buttresses descending underneath
        for (let tier = 0; tier < 3; tier++) {
          const rockR = 39.2 + tier * 1.15;
          const lateral = side * (3.1 + tier * 0.55);
          const rx = cosA * rockR + tangX * lateral;
          const rz = sinA * rockR + tangZ * lateral;
          const ry = rimY - 1.35 - tier * 3.4;

          const cliffBlock = this.createCraggyRockGeometry(
            2.45 + tier * 0.45,
            2.7 + tier * 0.85,
            2.35 + tier * 0.4,
            3,
            wi * 7.3 + side * 3.1 + tier * 1.9,
            0.35
          );
          cliffBlock.rotateY(-a + side * 0.35);
          cliffBlock.translate(rx, ry, rz);
          spillwayParts.push(normalizeForMerge(cliffBlock));
        }
      }

      // Sculpted fractured limestone lip boulders seated directly under & splitting the waterfall crest
      for (let li = -1; li <= 1; li++) {
        const lipR = 40.3 + Math.abs(li) * 0.65;
        const lipLat = li * 1.55;
        const lx = cosA * lipR + tangX * lipLat;
        const lz = sinA * lipR + tangZ * lipLat;
        const ly = rimY - 0.85 - Math.abs(li) * 0.28;
        const lipRock = this.createCraggyRockGeometry(
          1.35 + (li === 0 ? 0.25 : 0.1),
          0.95,
          1.25,
          3,
          wi * 23.1 + li * 4.3,
          0.42
        );
        lipRock.rotateY(-a + li * 0.45);
        lipRock.translate(lx, ly, lz);
        spillwayParts.push(normalizeForMerge(lipRock));
      }

      // Stepped cascade rock ledges beneath the plunge
      for (let step = 0; step < 3; step++) {
        const sR = 40.2 + step * 0.75;
        const sx = cosA * sR + tangX * ((step - 1) * 0.65);
        const sz = sinA * sR + tangZ * ((step - 1) * 0.65);
        const sy = rimY - 2.3 - step * 3.8;
        const ledge = this.createCraggyRockGeometry(2.6, 1.85, 1.85, 3, wi * 11.1 + step * 4.7, 0.45);
        ledge.rotateY(-a + Math.PI * 0.5 + step * 0.22);
        ledge.translate(sx, sy, sz);
        spillwayParts.push(normalizeForMerge(ledge));
      }
    }

    // Continuous overlapping perimeter of 54 fractured limestone rim-lip boulders & 30 lower canyon buttresses
    for (let bi = 0; bi < 54; bi++) {
      const a = (bi / 54) * Math.PI * 2 + 0.06;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const rimY = getParadiseHeight(cosA * 41.4, sinA * 41.4);

      // Skip directly inside the central throat of the 3 waterfall spillways so water plunges cleanly over the lip boulders
      let inWeirThroat = false;
      for (const sa of spillwayAngles) {
        let diff = Math.abs(a - sa);
        while (diff > Math.PI) diff = Math.abs(diff - Math.PI * 2);
        if (diff < 0.075) inWeirThroat = true;
      }

      if (!inWeirThroat) {
        const lipR = 40.6 + ((bi * 7) % 5) * 0.35;
        const lipOverhang = this.createCraggyRockGeometry(
          2.8 + (bi % 3) * 0.45,
          1.75 + (bi % 4) * 0.35,
          2.55 + ((bi + 1) % 3) * 0.35,
          3,
          bi * 3.7 + 0.9,
          0.42
        );
        lipOverhang.rotateY(-a + (bi % 2 === 0 ? 0.18 : -0.22));
        lipOverhang.translate(cosA * lipR, rimY - 0.65 - (bi % 3) * 0.45, sinA * lipR);
        spillwayParts.push(normalizeForMerge(lipOverhang));
      }

      if (bi % 2 === 0) {
        const lowerR = 32.8 + ((bi * 3) % 5) * 0.95;
        const lowerButtress = this.createCraggyRockGeometry(
          3.4 + (bi % 3) * 0.4,
          4.2 + (bi % 2) * 0.9,
          3.0,
          3,
          bi * 6.7 + 2.9,
          0.46
        );
        lowerButtress.rotateY(-a + 0.25);
        lowerButtress.translate(cosA * lowerR, rimY - 6.2 - (bi % 3) * 1.15, sinA * lowerR);
        spillwayParts.push(normalizeForMerge(lowerButtress));
      }
    }

    // Sculpted fractured limestone rim-lip boulders encircling the East & West Outer Celestial Terraces
    for (const outerCenter of [
      { cx: 48.0, cz: -10.0, r: 11.15, segs: 18, skipAngles: [Math.PI, 0.0] },
      { cx: -48.0, cz: -10.0, r: 11.15, segs: 18, skipAngles: [0.0, Math.PI] },
      { cx: 84.0, cz: -10.0, r: 16.25, segs: 26, skipAngles: [Math.PI, 0.35] },
      { cx: -84.0, cz: -10.0, r: 16.25, segs: 26, skipAngles: [0.0, Math.PI - 0.35] },
      { cx: 0.0, cz: 74.0, r: 17.25, segs: 28, skipAngles: [-Math.PI * 0.5, 0.55] },
      { cx: 0.0, cz: -76.0, r: 16.25, segs: 26, skipAngles: [Math.PI * 0.5, -Math.PI * 0.5] }
    ]) {
      for (let oi = 0; oi < outerCenter.segs; oi++) {
        const oa = (oi / outerCenter.segs) * Math.PI * 2 + 0.12;
        const ocos = Math.cos(oa);
        const osin = Math.sin(oa);
        const ox = outerCenter.cx + ocos * outerCenter.r;
        const oz = outerCenter.cz + osin * outerCenter.r;
        // Keep arched bridge landings & outer waterfall spillways clear
        let skip = false;
        for (const sa of outerCenter.skipAngles) {
          let diff = Math.abs(oa - sa);
          while (diff > Math.PI) diff = Math.abs(diff - Math.PI * 2);
          if (diff < 0.24) skip = true;
        }
        if (skip) continue;
        const oy = getParadiseHeight(ox, oz);
        const outerLipRock = this.createCraggyRockGeometry(
          2.05 + (oi % 3) * 0.38,
          1.40 + (oi % 2) * 0.45,
          1.95,
          3,
          oi * 5.3 + outerCenter.cx * 0.1 + outerCenter.cz * 0.07,
          0.44
        );
        outerLipRock.rotateY(-oa + 0.2);
        outerLipRock.translate(ox, oy - 0.65 - (oi % 2) * 0.35, oz);
        spillwayParts.push(normalizeForMerge(outerLipRock));
      }
    }

    const spillwayMesh = new THREE.Mesh(mergeNormalizedParts(spillwayParts), cliffMat);
    spillwayMesh.name = 'WaterfallSpillwayCliffs';
    spillwayMesh.castShadow = true;
    spillwayMesh.receiveShadow = true;
    this.scene.add(spillwayMesh);

    // 2. Twelve Sculpted Floating Sanctuary Islets with Layered Limestone Undersides, Mossy Turf Caps & Miniature Temples
    this.isletConfigs = [
      { x: 64, y: 3.2, z: -36, r: 8.8, h: 9.4 },
      { x: -64, y: 4.2, z: -34, r: 9.2, h: 10.4 },
      { x: 52, y: 1.8, z: 44, r: 7.6, h: 8.4 },
      { x: -54, y: 3.2, z: 38, r: 8.2, h: 9.0 },
      { x: -46, y: 3.8, z: -74, r: 9.4, h: 10.8 },
      { x: 48, y: 4.4, z: -70, r: 8.6, h: 9.8 },
      { x: 0, y: 6.2, z: -118, r: 11.4, h: 12.8 },
      { x: 0, y: 3.4, z: 114, r: 9.2, h: 9.8 },
      { x: 126, y: 5.4, z: 24, r: 10.6, h: 11.8 },
      { x: -128, y: 5.8, z: 22, r: 10.4, h: 11.6 },
      { x: 114, y: 6.6, z: -78, r: 10.8, h: 12.2 },
      { x: -116, y: 6.4, z: -76, r: 10.2, h: 11.6 }
    ];

    const isletRockParts: THREE.BufferGeometry[] = [];
    const isletCapParts: THREE.BufferGeometry[] = [];
    const isletTempleMarbleParts: THREE.BufferGeometry[] = [];
    const isletTempleGoldParts: THREE.BufferGeometry[] = [];

    for (let ii = 0; ii < this.isletConfigs.length; ii++) {
      const cfg = this.isletConfigs[ii];

      const keel = this.createCraggyRockGeometry(cfg.r * 0.96, cfg.h * 0.62, cfg.r * 0.92, 3, ii * 5.3 + 1.1, 0.45);
      const kPos = keel.attributes.position;
      for (let i = 0; i < kPos.count; i++) {
        const vx = kPos.getX(i);
        const vy = kPos.getY(i);
        const vz = kPos.getZ(i);
        if (vy < 0) {
          const depthT = Math.min(1, Math.abs(vy) / (cfg.h * 0.62));
          const pinch = Math.max(0.24, 1.0 - Math.pow(depthT, 1.25) * 0.72);
          const ang = Math.atan2(vz, vx);
          const spireOffset = Math.sin(ang * 3.0 + ii * 2.1) * depthT * 1.4;
          kPos.setXYZ(i, vx * pinch + spireOffset, vy - depthT * cfg.h * 0.32, vz * pinch);
        }
      }
      keel.computeVertexNormals();
      applyBoxPlanarUVs(keel, 0.014);
      keel.translate(cfg.x, cfg.y - cfg.h * 0.14, cfg.z);
      isletRockParts.push(normalizeForMerge(keel));

      for (let sp = 0; sp < 2; sp++) {
        const spAng = ii * 1.9 + sp * 2.7;
        const spDist = cfg.r * 0.56;
        const spire = this.createCraggyRockGeometry(
          cfg.r * 0.42,
          cfg.h * (0.48 + sp * 0.12),
          cfg.r * 0.38,
          3,
          ii * 9.7 + sp * 4.3,
          0.2
        );
        spire.rotateZ((sp === 0 ? 1 : -1) * 0.14);
        spire.translate(
          cfg.x + Math.cos(spAng) * spDist,
          cfg.y - cfg.h * (0.34 + sp * 0.08),
          cfg.z + Math.sin(spAng) * spDist
        );
        isletRockParts.push(normalizeForMerge(spire));
      }

      for (let sh = 0; sh < 2; sh++) {
        const shAng = ii * 2.4 + sh * 3.1 + 0.8;
        const shard = this.createCraggyRockGeometry(1.1 + sh * 0.4, 1.5 + sh * 0.5, 0.95, 2, ii * 13 + sh * 5, 0.0);
        shard.translate(
          cfg.x + Math.cos(shAng) * (cfg.r * 0.78),
          cfg.y - cfg.h * 0.88 - sh * 1.6,
          cfg.z + Math.sin(shAng) * (cfg.r * 0.78)
        );
        isletRockParts.push(normalizeForMerge(shard));
      }

      // Sculpted craggy underside cliff root fangs plunging deep beneath each floating island
      for (let rt = 0; rt < 3; rt++) {
        const rtAng = ii * 1.7 + rt * 2.15 + 0.4;
        const rtDist = rt === 0 ? cfg.r * 0.14 : cfg.r * (0.38 + rt * 0.08);
        const rootLen = cfg.h * (0.85 - rt * 0.14);
        const rootFang = this.createCraggyRockGeometry(
          cfg.r * (0.24 - rt * 0.03),
          rootLen * 0.55,
          cfg.r * (0.22 - rt * 0.03),
          3,
          ii * 19.3 + rt * 7.1,
          0.0
        );
        const rPos = rootFang.attributes.position;
        for (let vi = 0; vi < rPos.count; vi++) {
          const rx = rPos.getX(vi);
          const ry = rPos.getY(vi);
          const rz = rPos.getZ(vi);
          const tDown = Math.max(0, Math.min(1, (rootLen * 0.55 - ry) / (rootLen * 1.1)));
          const taper = Math.max(0.10, 1.0 - Math.pow(tDown, 0.85) * 0.88);
          const twist = tDown * 1.15;
          const crx = rx * Math.cos(twist) - rz * Math.sin(twist);
          const crz = rx * Math.sin(twist) + rz * Math.cos(twist);
          rPos.setXYZ(vi, crx * taper, ry - tDown * rootLen * 0.35, crz * taper);
        }
        rootFang.computeVertexNormals();
        applyBoxPlanarUVs(rootFang, 0.016);
        rootFang.translate(
          cfg.x + Math.cos(rtAng) * rtDist,
          cfg.y - cfg.h * 0.62 - rt * 0.8,
          cfg.z + Math.sin(rtAng) * rtDist
        );
        isletRockParts.push(normalizeForMerge(rootFang));
      }

      const cap = new THREE.SphereGeometry(cfg.r * 1.03, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.50);
      const capPos = cap.attributes.position;
      for (let i = 0; i < capPos.count; i++) {
        const vx = capPos.getX(i);
        const vy = capPos.getY(i);
        const vz = capPos.getZ(i);
        const ang = Math.atan2(vz, vx);
        const rimCrag = 1.0 + 0.14 * Math.sin(ang * 5.0 + ii * 1.7) + 0.07 * Math.cos(ang * 9.0 + ii * 0.9);
        capPos.setXYZ(i, vx * rimCrag, vy * (0.94 + 0.12 * Math.sin(vx * 0.45 + vz * 0.4)), vz * rimCrag);
      }
      cap.scale(1.0, 0.24, 1.0);
      cap.computeVertexNormals();
      applyBoxPlanarUVs(cap, 0.35);
      cap.translate(cfg.x, cfg.y - 0.12, cfg.z);
      isletCapParts.push(normalizeForMerge(cap));

      // Miniature Classical Tholos Temple / Celestial Shrine crowning each floating islet
      const topY = cfg.y + cfg.r * 1.03 * 0.22;
      const tholosR = Math.min(2.6, cfg.r * 0.28);
      const colH = tholosR * 1.35;

      const plinth = scaleUVs(new THREE.CylinderGeometry(tholosR * 1.12, tholosR * 1.22, 0.34, 20), 2.5, 0.4);
      plinth.translate(cfg.x, topY + 0.12, cfg.z);
      isletTempleMarbleParts.push(normalizeForMerge(plinth));

      for (let ci = 0; ci < 6; ci++) {
        const ca = (ci / 6) * Math.PI * 2;
        const colX = cfg.x + Math.cos(ca) * tholosR * 0.92;
        const colZ = cfg.z + Math.sin(ca) * tholosR * 0.92;
        const col = scaleUVs(new THREE.CylinderGeometry(0.14, 0.17, colH, 10), 0.8, 1.4);
        col.translate(colX, topY + 0.28 + colH * 0.5, colZ);
        isletTempleMarbleParts.push(normalizeForMerge(col));

        const capGold = new THREE.CylinderGeometry(0.22, 0.15, 0.18, 10);
        capGold.translate(colX, topY + 0.28 + colH + 0.08, colZ);
        isletTempleGoldParts.push(normalizeForMerge(capGold));
      }

      const ringY = topY + 0.28 + colH + 0.22;
      const entab = scaleUVs(new THREE.TorusGeometry(tholosR * 0.94, 0.16, 8, 24), 4.0, 0.6);
      entab.rotateX(Math.PI / 2);
      entab.translate(cfg.x, ringY, cfg.z);
      isletTempleMarbleParts.push(normalizeForMerge(entab));

      const dome = new THREE.SphereGeometry(tholosR * 0.92, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.46);
      dome.translate(cfg.x, ringY + 0.06, cfg.z);
      isletTempleGoldParts.push(normalizeForMerge(dome));

      const spire = new THREE.ConeGeometry(0.10, 0.95, 8);
      spire.translate(cfg.x, ringY + tholosR * 0.92 + 0.42, cfg.z);
      isletTempleGoldParts.push(normalizeForMerge(spire));
    }

    // Monumental craggy underside cliff roots descending under the main sanctuary island
    for (let mr = 0; mr < 8; mr++) {
      const mAng = (mr / 8) * Math.PI * 2 + 0.28;
      const mDist = 14.0 + (mr % 3) * 6.5;
      const rootFang = this.createCraggyRockGeometry(3.6, 7.2, 3.3, 3, mr * 11.7 + 3.3, 0.0);
      const rPos = rootFang.attributes.position;
      for (let vi = 0; vi < rPos.count; vi++) {
        const rx = rPos.getX(vi);
        const ry = rPos.getY(vi);
        const rz = rPos.getZ(vi);
        const tDown = Math.max(0, Math.min(1, (7.2 - ry) / 14.4));
        const taper = Math.max(0.12, 1.0 - Math.pow(tDown, 0.9) * 0.86);
        rPos.setXYZ(vi, rx * taper, ry - tDown * 3.2, rz * taper);
      }
      rootFang.computeVertexNormals();
      applyBoxPlanarUVs(rootFang, 0.014);
      rootFang.translate(Math.cos(mAng) * mDist, -10.5 - (mr % 2) * 1.6, Math.sin(mAng) * mDist);
      isletRockParts.push(normalizeForMerge(rootFang));
    }

    const isletsMesh = new THREE.Mesh(mergeNormalizedParts(isletRockParts), cliffMat);
    isletsMesh.name = 'FloatingSatelliteIslets';
    isletsMesh.castShadow = true;
    isletsMesh.receiveShadow = true;
    this.scene.add(isletsMesh);

    const isletCapsMesh = new THREE.Mesh(mergeNormalizedParts(isletCapParts), turfCapMat);
    isletCapsMesh.name = 'FloatingIsletTurfCaps';
    isletCapsMesh.receiveShadow = true;
    this.scene.add(isletCapsMesh);

    // Hanging trailing vines & blossom tendrils draping from all distant floating islands & main rim overhangs
    const vineParts: THREE.BufferGeometry[] = [];
    for (let st = 0; st < 3; st++) {
      const ox = (st - 1) * 0.16;
      const oz = (st % 2 === 0 ? 1 : -1) * 0.10;
      const len = 0.82 + (st % 2) * 0.18;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ox, 0.0, oz),
        new THREE.Vector3(ox * 1.2 + 0.04, -len * 0.35, oz - 0.03),
        new THREE.Vector3(ox * 0.8 - 0.04, -len * 0.72, oz + 0.04),
        new THREE.Vector3(ox * 0.5, -len, oz)
      ]);
      const stem = createTaperedBranchGeometry(curve, 0.026, 0.008, 7, 4, 0.2, 1.0);
      const sUv = stem.attributes.uv;
      if (sUv) {
        for (let k = 0; k < sUv.count; k++) sUv.setX(k, 0.18);
      }
      vineParts.push(normalizeForMerge(stem));

      for (let lf = 1; lf <= 6; lf++) {
        const tf = lf / 7;
        const pt = curve.getPointAt(tf);
        const leaf = new THREE.PlaneGeometry(0.15, 0.22);
        leaf.rotateX(0.32);
        leaf.rotateY(lf * 1.65 + st * 1.1);
        leaf.translate(pt.x, pt.y, pt.z);
        const lUv = leaf.attributes.uv;
        if (lUv) {
          const isBud = lf >= 5 ? 0.88 : 0.28;
          for (let k = 0; k < lUv.count; k++) lUv.setX(k, isBud);
        }
        vineParts.push(normalizeForMerge(leaf));
      }
    }
    const vineGeo = mergeNormalizedParts(vineParts);
    this.hangingVineMaterial = createHangingVineMaterial(
      this.currentConfig!.wind.speed,
      this.currentConfig!.wind.swayIntensity,
      this.currentConfig!.lighting.directional.position
    );

    const vinePlacements: Array<{ x: number; y: number; z: number; yaw: number; sx: number; sy: number }> = [];
    for (let ii = 0; ii < this.isletConfigs.length; ii++) {
      const cfg = this.isletConfigs[ii];
      const perIsletVines = 12;
      for (let vi = 0; vi < perIsletVines; vi++) {
        const ang = (vi / perIsletVines) * Math.PI * 2 + pseudoRand(ii * 29 + vi) * 0.35;
        const rimR = cfg.r * (0.86 + pseudoRand(ii * 37 + vi) * 0.14);
        vinePlacements.push({
          x: cfg.x + Math.cos(ang) * rimR,
          y: cfg.y - 0.15,
          z: cfg.z + Math.sin(ang) * rimR,
          yaw: ang + Math.PI * 0.5,
          sx: 1.0 + pseudoRand(vi * 7.1 + ii) * 0.55,
          sy: 3.4 + pseudoRand(vi * 3.9 + ii) * 3.8
        });
      }
    }
    // Trailing ivy & wisteria blossom vines hanging underneath all 6 outer floating angel islands
    for (let ai = 0; ai < OUTER_ANGEL_ISLAND_CENTERS.length; ai++) {
      const ac = OUTER_ANGEL_ISLAND_CENTERS[ai];
      const perAngelVines = 14;
      for (let vi = 0; vi < perAngelVines; vi++) {
        const ang = (vi / perAngelVines) * Math.PI * 2 + pseudoRand(ai * 41 + vi) * 0.35;
        const rimR = 4.6 + pseudoRand(ai * 53 + vi) * 0.9;
        vinePlacements.push({
          x: ac.x + Math.cos(ang) * rimR,
          y: ac.y - 0.15,
          z: ac.z + Math.sin(ang) * rimR,
          yaw: ang + Math.PI * 0.5,
          sx: 1.05 + pseudoRand(vi * 6.3 + ai) * 0.5,
          sy: 3.6 + pseudoRand(vi * 4.1 + ai) * 4.0
        });
      }
    }
    for (let mi = 0; mi < 68; mi++) {
      const ang = (mi / 68) * Math.PI * 2 + 0.04;
      let skip = false;
      for (const sa of spillwayAngles) {
        let diff = Math.abs(ang - sa);
        while (diff > Math.PI) diff = Math.abs(diff - Math.PI * 2);
        if (diff < 0.16) skip = true;
      }
      if (skip) continue;
      const vx = Math.cos(ang) * 41.3;
      const vz = Math.sin(ang) * 41.3;
      vinePlacements.push({
        x: vx,
        y: getParadiseHeight(vx, vz) - 0.25,
        z: vz,
        yaw: ang,
        sx: 1.1 + pseudoRand(mi * 4.7) * 0.6,
        sy: 3.2 + pseudoRand(mi * 8.3) * 4.2
      });
    }

    const vinesMesh = new THREE.InstancedMesh(vineGeo, this.hangingVineMaterial, vinePlacements.length);
    vinesMesh.name = 'HangingIslandVines';
    const vCol = new THREE.Color();
    for (let i = 0; i < vinePlacements.length; i++) {
      const vp = vinePlacements[i];
      this.tmpPos.set(vp.x, vp.y, vp.z);
      this.tmpEuler.set(0, vp.yaw, 0);
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.set(vp.sx, vp.sy, vp.sx);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      vinesMesh.setMatrixAt(i, this.tmpMatrix);
      const shade = 0.85 + pseudoRand(i * 5.3) * 0.30;
      vCol.setRGB(shade, shade * 1.02, shade * 0.96);
      vinesMesh.setColorAt(i, vCol);
    }
    vinesMesh.instanceMatrix.needsUpdate = true;
    if (vinesMesh.instanceColor) vinesMesh.instanceColor.needsUpdate = true;
    this.scene.add(vinesMesh);

    if (isletTempleMarbleParts.length > 0) {
      const isletMarbleMesh = new THREE.Mesh(mergeNormalizedParts(isletTempleMarbleParts), marbleMat);
      isletMarbleMesh.name = 'FloatingIsletTemples';
      isletMarbleMesh.castShadow = true;
      isletMarbleMesh.receiveShadow = true;
      this.scene.add(isletMarbleMesh);
    }
    if (isletTempleGoldParts.length > 0) {
      const isletGoldMesh = new THREE.Mesh(mergeNormalizedParts(isletTempleGoldParts), goldMat);
      isletGoldMesh.name = 'FloatingIsletGoldenDomes';
      isletGoldMesh.castShadow = true;
      isletGoldMesh.receiveShadow = true;
      this.scene.add(isletGoldMesh);
    }
  }
