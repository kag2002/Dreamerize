import * as THREE from 'three';
import {
  createStreamFogRibbonMaterial,
  createValleyMistMaterial
} from '../../../shaders/mistyForestShader';
import {
  MistyAtmosphereState,
  MistyForestScene,
  getMistyForestHeight,
  getStreamCenterX
} from '../MistyForestScene';

export function buildValleyMist(this: MistyForestScene, sunDir: THREE.Vector3): void {
    // Multi-layered low-lying cool silver-teal valley mist blankets drifting softly over river, bridge, ferns & hollows
    this.mistMaterial = createValleyMistMaterial({
      mistColor: '#9ec4d0'
    });
    const mistBlankets = [
      { x: -1.5, z: -7.0, w: 34, d: 30, yOff: 0.75 },
      { x: -15.0, z: -13.0, w: 28, d: 26, yOff: 0.85 },
      { x: 16.0, z: 6.0, w: 34, d: 32, yOff: 0.95 },
      { x: -24, z: -46, w: 68, d: 58, yOff: 1.4 },
      { x: 26, z: -56, w: 74, d: 62, yOff: 1.6 },
      { x: 2, z: -88, w: 96, d: 68, yOff: 2.2 },
      { x: 52, z: 10, w: 68, d: 72, yOff: 1.5 },
      { x: -50, z: 14, w: 68, d: 72, yOff: 1.5 },
      { x: 6, z: -116, w: 112, d: 66, yOff: 2.6 },
      { x: -78, z: -36, w: 84, d: 78, yOff: 2.0 },
      { x: 80, z: -30, w: 84, d: 78, yOff: 2.0 },
      { x: -4, z: 92, w: 108, d: 72, yOff: 2.1 }
    ];

    mistBlankets.forEach((cfg, idx) => {
      const geo = new THREE.PlaneGeometry(cfg.w, cfg.d, 10, 10);
      geo.rotateX(-Math.PI / 2);
      const p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const wx = cfg.x + p.getX(k);
        const wz = cfg.z + p.getZ(k);
        p.setY(k, getMistyForestHeight(wx, wz) + cfg.yOff);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, this.mistMaterial!);
      mesh.name = `ValleyMist_${idx + 1}`;
      mesh.position.set(cfg.x, 0, cfg.z);
      this.scene.add(mesh);
    });

    // Drifting animated low-lying cool silver-teal stream fog ribbons hugging the mountain brook
    this.streamFogMaterial = createStreamFogRibbonMaterial({
      mistColor: '#a6ccd8',
      sunDirection: sunDir
    });
    const buildStreamRibbon = (width: number, yOffset: number, zMin: number, zMax: number): THREE.BufferGeometry => {
      const zSegs = 96;
      const xSegs = 4;
      const cols = xSegs + 1;
      const rows = zSegs + 1;
      const positions = new Float32Array(cols * rows * 3);
      const uvs = new Float32Array(cols * rows * 2);
      const indices: number[] = [];

      for (let j = 0; j < rows; j++) {
        const v = j / zSegs;
        const z = zMin + v * (zMax - zMin);
        const cx = getStreamCenterX(z);
        const wy = this.getStreamWaterY(z) + yOffset;
        for (let i = 0; i < cols; i++) {
          const u = i / xSegs;
          const idx = j * cols + i;
          positions[idx * 3] = cx + (u - 0.5) * width;
          positions[idx * 3 + 1] = wy;
          positions[idx * 3 + 2] = z;
          uvs[idx * 2] = u;
          uvs[idx * 2 + 1] = v;
        }
      }
      for (let j = 0; j < zSegs; j++) {
        for (let i = 0; i < xSegs; i++) {
          const a = j * cols + i;
          const b = a + 1;
          const c = (j + 1) * cols + i;
          const d = c + 1;
          indices.push(a, c, b, b, c, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };

    const streamFogRibbonLow = new THREE.Mesh(buildStreamRibbon(8.0, 0.25, -128, 136), this.streamFogMaterial);
    streamFogRibbonLow.name = 'StreamFogRibbon_Low';
    this.scene.add(streamFogRibbonLow);

    const streamFogRibbonHigh = new THREE.Mesh(buildStreamRibbon(9.8, 0.58, -128, 136), this.streamFogMaterial);
    streamFogRibbonHigh.name = 'StreamFogRibbon_High';
    this.scene.add(streamFogRibbonHigh);

    // Ground-hugging clearing mist wisps & broad terrain-draped valley blankets for top-down volumetric depth
    const clearingWisps = [
      { x: -16.0, z: -6.0, w: 22, d: 20, yOff: 0.48 },
      { x: 16.0, z: -12.0, w: 22, d: 20, yOff: 0.50 },
      { x: -38.0, z: 48.0, w: 28, d: 26, yOff: 0.65 },
      { x: 38.0, z: 44.0, w: 28, d: 26, yOff: 0.65 },
      { x: getStreamCenterX(-96.0), z: -96.0, w: 54, d: 44, yOff: 1.15 },
      { x: -38.0, z: -22.0, w: 46, d: 40, yOff: 0.90 },
      { x: 40.0, z: -24.0, w: 46, d: 40, yOff: 0.95 },
      { x: 0.0, z: 86.0, w: 58, d: 46, yOff: 1.05 }
    ];
    clearingWisps.forEach((cw, idx) => {
      const geo = new THREE.PlaneGeometry(cw.w, cw.d, 10, 10);
      geo.rotateX(-Math.PI / 2);
      const p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const wx = cw.x + p.getX(k);
        const wz = cw.z + p.getZ(k);
        p.setY(k, getMistyForestHeight(wx, wz) + cw.yOff);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, this.streamFogMaterial!);
      mesh.name = `ClearingMistRibbon_${idx + 1}`;
      mesh.position.set(cw.x, 0, cw.z);
      this.scene.add(mesh);
    });
  }

export function setAtmosphereState(this: MistyForestScene, state: MistyAtmosphereState): void {
    if (!this.isInitialized || !state || typeof state !== 'object') return;

    if (typeof state.weather === 'string') {
      const w = state.weather.toLowerCase();
      if (w === 'mist' || w === 'fog') {
        this.mistBaseIntensity = 1.35;
        if (this.scene.fog instanceof THREE.FogExp2) this.scene.fog.density = 0.00145;
      } else if (w === 'clear') {
        this.mistBaseIntensity = 0.75;
        if (this.scene.fog instanceof THREE.FogExp2) this.scene.fog.density = 0.00095;
      } else if (w === 'rain' || w === 'storm') {
        this.mistBaseIntensity = 1.55;
        if (this.scene.fog instanceof THREE.FogExp2) this.scene.fog.density = 0.00185;
      }
      if (this.mistMaterial?.uniforms?.uIntensity) {
        this.mistMaterial.uniforms.uIntensity.value = this.mistBaseIntensity;
      }
      if (this.streamFogMaterial?.uniforms?.uIntensity) {
        this.streamFogMaterial.uniforms.uIntensity.value = this.mistBaseIntensity * (1.0 + this.audioMid * 0.22);
      }
      if (this.waterfallRainbowMaterial?.uniforms?.uOpacity) {
        this.waterfallRainbowMaterial.uniforms.uOpacity.value =
          w === 'rain' || w === 'storm' ? 0.03 : w === 'mist' || w === 'fog' ? 0.16 : 0.24;
      }
    }

    const fogDensityVal =
      typeof state.fogDensity === 'number' && Number.isFinite(state.fogDensity)
        ? Math.max(0, Math.min(0.02, state.fogDensity))
        : undefined;
    if (fogDensityVal !== undefined && this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = fogDensityVal;
      if (this.currentConfig?.fog) this.currentConfig.fog.density = fogDensityVal;
    }

    if (typeof state.mistDensity === 'number' && Number.isFinite(state.mistDensity)) {
      this.mistBaseIntensity = Math.max(0, Math.min(2.5, state.mistDensity));
      if (this.mistMaterial?.uniforms?.uIntensity) {
        this.mistMaterial.uniforms.uIntensity.value = this.mistBaseIntensity;
      }
      if (this.streamFogMaterial?.uniforms?.uIntensity) {
        this.streamFogMaterial.uniforms.uIntensity.value = this.mistBaseIntensity * (1.0 + this.audioMid * 0.22);
      }
    }

    if (typeof state.godRayIntensity === 'number' && Number.isFinite(state.godRayIntensity)) {
      this.godRayBaseIntensity = Math.max(0, Math.min(3.0, state.godRayIntensity));
      if (this.sunbeamMaterial?.uniforms?.uIntensity) {
        this.sunbeamMaterial.uniforms.uIntensity.value = this.godRayBaseIntensity;
      }
    }

    if (typeof state.fogColor === 'string' && state.fogColor.length > 0 && state.fogColor.length <= 32 && this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.set(state.fogColor);
      if (this.currentConfig?.fog) this.currentConfig.fog.color = state.fogColor;
      this.mistMaterial?.uniforms?.uMistColor?.value.set(state.fogColor);
      this.streamFogMaterial?.uniforms?.uMistColor?.value.set(state.fogColor);
      for (const mat of this.alpineMaterials) {
        mat.uniforms.uMistColor.value.set(state.fogColor);
      }
    }

    if (this.skyMaterial) {
      if (typeof state.skyTopColor === 'string' && state.skyTopColor.length > 0 && state.skyTopColor.length <= 32) {
        this.skyMaterial.uniforms.uTopColor.value.set(state.skyTopColor);
        this.waterMaterial?.uniforms?.uSkyTopColor?.value.set(state.skyTopColor);
      }
      if (typeof state.skyBottomColor === 'string' && state.skyBottomColor.length > 0 && state.skyBottomColor.length <= 32) {
        this.skyMaterial.uniforms.uBottomColor.value.set(state.skyBottomColor);
      }
      if (typeof state.skyHorizonColor === 'string' && state.skyHorizonColor.length > 0 && state.skyHorizonColor.length <= 32) {
        this.skyMaterial.uniforms.uHorizonColor.value.set(state.skyHorizonColor);
        this.waterMaterial?.uniforms?.uHorizonColor?.value.set(state.skyHorizonColor);
        for (const mat of this.alpineMaterials) {
          mat.uniforms.uHorizonColor.value.set(state.skyHorizonColor);
        }
      }
    }

    if (typeof state.windSpeed === 'number' && Number.isFinite(state.windSpeed)) {
      const ws = Math.max(0, Math.min(12, state.windSpeed));
      if (this.grassMaterial) this.grassMaterial.uniforms.uWindSpeed.value = ws;
      if (this.coniferBoughHandle) this.coniferBoughHandle.uniforms.uWindSpeed.value = ws;
      if (this.pineTrunkWindUniforms) this.pineTrunkWindUniforms.uWindSpeed.value = ws;
      if (this.fernHandle) this.fernHandle.uniforms.uWindSpeed.value = ws;
      if (this.shrubHandle) this.shrubHandle.uniforms.uWindSpeed.value = ws;
      if (this.terrainHandle) this.terrainHandle.uniforms.uWindSpeed.value = ws;
      if (this.wildflowerMaterial) this.wildflowerMaterial.uniforms.uWindSpeed.value = ws;
    }

    if (typeof state.windIntensity === 'number' && Number.isFinite(state.windIntensity)) {
      const wi = Math.max(0, Math.min(3, state.windIntensity));
      if (this.grassMaterial) this.grassMaterial.uniforms.uWindStrength.value = wi;
      if (this.coniferBoughHandle) this.coniferBoughHandle.uniforms.uWindStrength.value = wi;
      if (this.pineTrunkWindUniforms) this.pineTrunkWindUniforms.uWindStrength.value = wi;
      if (this.fernHandle) this.fernHandle.uniforms.uWindStrength.value = wi;
      if (this.shrubHandle) this.shrubHandle.uniforms.uWindStrength.value = wi * 0.65;
      if (this.wildflowerMaterial) this.wildflowerMaterial.uniforms.uWindStrength.value = wi;
    }

    const hasSunElev = typeof state.sunElevation === 'number' && Number.isFinite(state.sunElevation);
    const hasSunAz = typeof state.sunAzimuth === 'number' && Number.isFinite(state.sunAzimuth);
    const hasTod = typeof state.timeOfDay === 'number' && Number.isFinite(state.timeOfDay);
    if ((hasSunElev || hasSunAz || hasTod) && this.directionalLight) {
      const elev = hasSunElev
        ? Math.max(0.05, Math.min(1.45, state.sunElevation!))
        : hasTod
          ? Math.max(0.08, Math.sin(Math.max(0.05, Math.min(0.95, state.timeOfDay!)) * Math.PI) * 1.15)
          : 0.42;
      const az = hasSunAz ? state.sunAzimuth! : -0.63;
      const r = 70.0;
      const lx = Math.cos(elev) * Math.cos(az) * r;
      const ly = Math.sin(elev) * r;
      const lz = Math.cos(elev) * Math.sin(az) * r;
      this.directionalLight.position.set(lx, ly, lz);
      this.applySunDirectionUniforms(this.tmpSunDir.copy(this.directionalLight.position).normalize());
    }
  }
