import * as THREE from 'three';
import {
  WeatherMode
} from '../../../shaders/livingNatureSystem';
import {
  ParadiseScene
} from '../ParadiseScene';

export function updateWaterReflection(this: ParadiseScene, renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    if (
      !this.waterReflectRenderTarget ||
      !this.waterMaterial ||
      !this.canalWaterMaterial ||
      !renderer ||
      typeof renderer.render !== 'function' ||
      typeof renderer.setRenderTarget !== 'function'
    ) {
      return;
    }

    const waterY = this.reflPlanePos.y;
    if (camera.position.y <= waterY + 0.05) return;

    camera.updateMatrixWorld();
    this.reflRotMatrix.extractRotation(camera.matrixWorld);

    this.reflEye.copy(camera.position);
    this.reflEye.y = 2.0 * waterY - this.reflEye.y;

    this.reflTarget.set(0, 0, -1).applyMatrix4(this.reflRotMatrix).add(camera.position);
    this.reflTarget.y = 2.0 * waterY - this.reflTarget.y;

    this.reflUp.set(0, 1, 0).applyMatrix4(this.reflRotMatrix);
    this.reflUp.reflect(this.reflNormal);

    this.waterReflectCamera.fov = camera.fov;
    this.waterReflectCamera.aspect = camera.aspect;
    this.waterReflectCamera.near = camera.near;
    this.waterReflectCamera.far = camera.far;
    this.waterReflectCamera.position.copy(this.reflEye);
    this.waterReflectCamera.up.copy(this.reflUp);
    this.waterReflectCamera.lookAt(this.reflTarget);
    this.waterReflectCamera.updateProjectionMatrix();
    this.waterReflectCamera.updateMatrixWorld();
    this.waterReflectCamera.matrixWorldInverse.copy(this.waterReflectCamera.matrixWorld).invert();

    this.waterTextureMatrix.set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0
    );
    this.waterTextureMatrix.multiply(this.waterReflectCamera.projectionMatrix);
    this.waterTextureMatrix.multiply(this.waterReflectCamera.matrixWorldInverse);

    this.waterMaterial.uniforms.uTextureMatrix.value.copy(this.waterTextureMatrix);
    this.canalWaterMaterial.uniforms.uTextureMatrix.value.copy(this.waterTextureMatrix);
    this.waterMaterial.uniforms.tReflection.value = this.waterReflectRenderTarget.texture;
    this.canalWaterMaterial.uniforms.tReflection.value = this.waterReflectRenderTarget.texture;
    this.waterMaterial.uniforms.uHasReflection.value = 1.0;
    this.canalWaterMaterial.uniforms.uHasReflection.value = 1.0;

    for (const m of this.reflectionWaterMeshes) m.visible = false;
    for (const m of this.reflectionHideMeshes) m.visible = false;

    const prevTarget = renderer.getRenderTarget();
    const prevXrEnabled = renderer.xr?.enabled ?? false;
    const prevShadowAuto = renderer.shadowMap ? renderer.shadowMap.autoUpdate : false;
    if (renderer.xr) renderer.xr.enabled = false;
    if (renderer.shadowMap) renderer.shadowMap.autoUpdate = false;

    try {
      renderer.setRenderTarget(this.waterReflectRenderTarget);
      renderer.clear();
      renderer.render(this.scene, this.waterReflectCamera);
    } finally {
      if (renderer.xr) renderer.xr.enabled = prevXrEnabled;
      if (renderer.shadowMap) renderer.shadowMap.autoUpdate = prevShadowAuto;
      renderer.setRenderTarget(prevTarget);
      for (const m of this.reflectionWaterMeshes) m.visible = true;
      for (const m of this.reflectionHideMeshes) m.visible = true;
    }
  }

export function setAtmosphereState(this: ParadiseScene, state: Partial<{ timeOfDay: number; weather: WeatherMode }>): void {
    if (!this.isInitialized || !state) return;

    const hour =
      typeof state.timeOfDay === 'number' && Number.isFinite(state.timeOfDay)
        ? ((state.timeOfDay % 24) + 24) % 24
        : this.atmosphereState.timeOfDay;
    const weather: WeatherMode = state.weather ?? this.atmosphereState.weather;
    this.atmosphereState = { timeOfDay: hour, weather };

    this.weatherSystem?.setMode(weather);

    // Map 24h cycle smoothly: 6=dawn, 12=celestial noon, 16.5=golden hour, 22=starlit sanctuary night
    const sunRad = ((hour - 6) / 12) * Math.PI;
    const elevSin = Math.sin(sunRad);
    const dayFactor = Math.max(0, Math.min(1, (elevSin + 0.15) / 0.85));
    const goldenFactor = Math.exp(-Math.pow((Math.abs(elevSin) - 0.25) * 3.2, 2.0)) * (elevSin > -0.25 ? 1 : 0);
    const nightFactor = 1.0 - dayFactor;

    const sunAzimuth = -Math.PI * 0.42 + ((hour - 12) / 12) * 0.9;
    const sunElev = Math.max(0.14, Math.abs(elevSin) * 0.72 + 0.18);
    const sunDist = 105;
    const sx = Math.cos(sunAzimuth) * Math.cos(sunElev) * sunDist;
    const sy = Math.sin(sunElev) * sunDist;
    const sz = -Math.abs(Math.sin(sunAzimuth)) * Math.cos(sunElev) * sunDist - 24;

    if (this.directionalLight) {
      this.directionalLight.position.set(sx, sy, sz);
      this.tmpSunColor
        .set('#fff1d4')
        .lerp(this.tmpCloudTop.set('#ffe4a8'), goldenFactor * 0.85)
        .lerp(this.tmpCloudShadow.set('#8db4ff'), nightFactor * 0.85);
      this.directionalLight.color.copy(this.tmpSunColor);
      this.directionalLight.intensity = 1.08 + dayFactor * 1.12 - goldenFactor * 0.08;
    }

    if (this.ambientLight) {
      this.ambientLight.intensity = 0.12 + dayFactor * 0.08;
    }
    if (this.hemiLight) {
      this.hemiLight.intensity = 0.30 + dayFactor * 0.16;
    }

    this.tmpSkyTop
      .set('#1a4da8')
      .lerp(this.tmpCloudShadow.set('#27458e'), goldenFactor * 0.40)
      .lerp(this.tmpCloudTop.set('#0c1b44'), nightFactor * 0.92);
    this.tmpSkyBot
      .set('#b78fc2')
      .lerp(this.tmpCloudShadow.set('#cf92aa'), goldenFactor * 0.48)
      .lerp(this.tmpCloudTop.set('#272b58'), nightFactor * 0.88);
    this.tmpSkyHor
      .set('#b8cbe8')
      .lerp(this.tmpCloudShadow.set('#e5c3b8'), goldenFactor * 0.55)
      .lerp(this.tmpCloudTop.set('#5a6a9c'), nightFactor * 0.85);
    this.tmpFogColor
      .set('#c8d8f0')
      .lerp(this.tmpCloudShadow.set('#dcc8c4'), goldenFactor * 0.45)
      .lerp(this.tmpCloudTop.set('#283456'), nightFactor * 0.88);

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.tmpFogColor);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.tmpFogColor);
      const baseFogDensity = this.currentConfig?.fog?.density ?? 0.00050;
      const weatherDensityBoost = weather === 'mist' ? 0.0014 : weather === 'rain' ? 0.0009 : 0;
      this.scene.fog.density = baseFogDensity + weatherDensityBoost;
    }

    const sunDir = this.tmpPos.set(sx, sy, sz).normalize();
    if (this.skyMaterial) {
      this.skyMaterial.uniforms.uTopColor.value.copy(this.tmpSkyTop);
      this.skyMaterial.uniforms.uBottomColor.value.copy(this.tmpSkyBot);
      this.skyMaterial.uniforms.uHorizonColor.value.copy(this.tmpSkyHor);
      this.skyMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.skyMaterial.uniforms.uSunGlow.value = 0.38 + dayFactor * 0.47;
    }

    if (this.cloudSeaMaterial) {
      this.cloudSeaMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.cloudSeaMaterial.uniforms.uHorizonColor.value.copy(this.tmpSkyHor);
      this.cloudSeaMaterial.uniforms.uCloudTopColor.value
        .set('#fffaf0')
        .lerp(this.tmpCloudTop.set('#ffe2b8'), goldenFactor * 0.6)
        .lerp(this.tmpCloudShadow.set('#6e82b4'), nightFactor * 0.85);
      this.cloudSeaMaterial.uniforms.uCloudShadowColor.value
        .set('#6e86bf')
        .lerp(this.tmpCloudShadow.set('#28345c'), nightFactor * 0.85);
    }

    if (this.cloudBillowMaterial) {
      this.cloudBillowMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.cloudBillowMaterial.uniforms.uHorizonColor.value.copy(this.tmpSkyHor);
    }

    if (this.horizonSilhouetteMaterial) {
      this.horizonSilhouetteMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.horizonSilhouetteMaterial.uniforms.uFogColor.value.copy(this.tmpFogColor);
    }

    if (this.volumetricCloudDome) {
      const cov = weather === 'rain' ? 0.78 : weather === 'mist' ? 0.68 : 0.62;
      this.volumetricCloudDome.update(this.lastElapsedTime, sunDir, this.tmpFogColor, cov);
      (this.volumetricCloudDome.uniforms.uTint.value as THREE.Color)
        .set('#fff1e0')
        .lerp(this.tmpCloudTop.set('#ffe0b5'), goldenFactor * 0.55)
        .lerp(this.tmpCloudShadow.set('#6d80b4'), nightFactor * 0.85);
      (this.volumetricCloudDome.uniforms.uShadowColor.value as THREE.Color)
        .set('#687ab0')
        .lerp(this.tmpCloudShadow.set('#28345c'), nightFactor * 0.85);
    }

    if (this.waterMaterial) {
      this.waterMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.waterMaterial.uniforms.uSkyTopColor.value.copy(this.tmpSkyTop);
      this.waterMaterial.uniforms.uHorizonColor.value.copy(this.tmpSkyHor);
    }
    if (this.canalWaterMaterial) {
      this.canalWaterMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.canalWaterMaterial.uniforms.uSkyTopColor.value.copy(this.tmpSkyTop);
      this.canalWaterMaterial.uniforms.uHorizonColor.value.copy(this.tmpSkyHor);
    }
    if (this.waterfallMaterial) this.waterfallMaterial.uniforms.uSunDirection.value.copy(sunDir);
    if (this.sakuraFoliageUniforms) this.sakuraFoliageUniforms.uSunDirection.value.copy(sunDir);
    if (this.oliveFoliageUniforms) this.oliveFoliageUniforms.uSunDirection.value.copy(sunDir);
    if (this.grassMaterial?.uniforms?.uSunDirection) this.grassMaterial.uniforms.uSunDirection.value.copy(sunDir);
    if (this.cloverMaterial?.uniforms?.uSunDirection) this.cloverMaterial.uniforms.uSunDirection.value.copy(sunDir);
    if (this.flowerMaterial?.uniforms?.uSunDirection) this.flowerMaterial.uniforms.uSunDirection.value.copy(sunDir);
    if (this.hangingVineMaterial?.uniforms?.uSunDirection) this.hangingVineMaterial.uniforms.uSunDirection.value.copy(sunDir);
    if (this.celestialHandles?.photorealCloudMat?.uniforms?.uSunDirection) {
      this.celestialHandles.photorealCloudMat.uniforms.uSunDirection.value.copy(sunDir);
    }
    if (this.celestialHandles?.fountainJetMat?.uniforms?.uSunDirection) {
      this.celestialHandles.fountainJetMat.uniforms.uSunDirection.value.copy(sunDir);
    }
    if (this.medallionMaterial) this.medallionMaterial.uniforms.uRadiance.value = 1.0 + nightFactor * 0.55;
    if (this.lanternOrbMaterial) this.lanternOrbMaterial.uniforms.uRadiance.value = 1.0 + nightFactor * 0.65;
  }
