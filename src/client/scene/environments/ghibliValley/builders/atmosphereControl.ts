import * as THREE from 'three';
import {
  WeatherMode
} from '../../../shaders/livingNatureSystem';
import {
  _gvMistFogTint,
  _gvRainCloudShadow,
  _gvRainCloudTint,
  _gvRainFogTint,
  GhibliValleyScene
} from '../GhibliValleyScene';

export function setAtmosphereState(this: GhibliValleyScene, state: { timeOfDay?: number; weather?: WeatherMode }): void {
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

    // Smoothly map timeOfDay to sun direction, sky palette, fog & window glow
    let topHex = '#197ec4';
    let bottomHex = '#4ebae6';
    let horizonHex = '#d2f1fc';
    let sunTint = new THREE.Color('#ffebc0');
    let sunIntensity = this.currentConfig?.lighting?.directional?.intensity ?? 3.95;
    let ambientIntensity = this.currentConfig?.lighting?.ambient?.intensity ?? 0.06;
    let hemiIntensity = 0.54;
    let fogTint = this.baseFogColor.clone();
    let fogDensity = this.baseFogDensity;
    let cloudTint = new THREE.Color('#fffef9');
    let cloudShadow = new THREE.Color('#92b4d4');
    let cloudCoverage = this.currentConfig?.sky?.cloudCoverage ?? 0.44;
    let windowGlow = 1.65;
    let cottageWindowGlow = 0.92;
    let godRayStrength: number | null = null;

    if (nextHour >= 4.5 && nextHour < 8.5) {
      // Dawn
      this.currentSunDir.set(68, 22, 30).normalize();
      topHex = '#2a569e';
      bottomHex = '#82a7d9';
      horizonHex = '#f7cba4';
      sunTint.set('#ffbe8a');
      sunIntensity *= 0.84;
      fogTint.set('#f4d8c0');
      cloudTint.set('#ffead6');
      cloudShadow.set('#6d7ba8');
      windowGlow = 1.8;
      cottageWindowGlow = 0.85;
      godRayStrength = 0.24;
    } else if (nextHour >= 8.5 && nextHour < 15.5) {
      // Bright sunlit Ghibli summer day (Image 1/2 reference)
      this.currentSunDir.set(42, 62, 30).normalize();
      topHex = '#197ec4';
      bottomHex = '#4ebae6';
      horizonHex = '#d2f1fc';
      sunTint.set('#fff6e0');
      cloudTint.set('#fffef9');
      cloudShadow.set('#96b6d4');
      windowGlow = 1.25;
      cottageWindowGlow = 0.10;
    } else if (nextHour >= 15.5 && nextHour < 17.5) {
      // Radiant Ghibli afternoon sunlight (default hero mood)
      this.currentSunDir.copy(this.baseSunDir);
      topHex = this.currentConfig?.sky?.topColor ?? '#197ec4';
      bottomHex = this.currentConfig?.sky?.bottomColor ?? '#4ebae6';
      horizonHex = this.currentConfig?.sky?.horizonColor ?? '#d2f1fc';
      sunTint.copy(this.baseSunColor);
      windowGlow = 1.75;
      cottageWindowGlow = 0.92;
      godRayStrength = 0.22;
    } else if (nextHour >= 17.5 && nextHour < 19.5) {
      // Golden Sunset
      this.currentSunDir.set(-64, 18, 24).normalize();
      topHex = '#1f3b78';
      bottomHex = '#a86b82';
      horizonHex = '#ffab6e';
      sunTint.set('#ff884d');
      sunIntensity *= 0.82;
      ambientIntensity *= 0.92;
      fogTint.set('#eba075');
      cloudTint.set('#ffd0a6');
      cloudShadow.set('#6b5a82');
      windowGlow = 2.3;
      cottageWindowGlow = 1.35;
      godRayStrength = 0.28;
    } else {
      // Starlit Coastal Night
      this.currentSunDir.set(-28, 52, -32).normalize();
      topHex = '#071026';
      bottomHex = '#13254a';
      horizonHex = '#28406b';
      sunTint.set('#82a8ff');
      sunIntensity *= 0.42;
      ambientIntensity *= 0.70;
      hemiIntensity = 0.48;
      fogTint.set('#14203b');
      cloudTint.set('#96afd9');
      cloudShadow.set('#283654');
      windowGlow = 2.8;
      cottageWindowGlow = 1.85;
      godRayStrength = 0.04;
    }

    if (nextWeather === 'mist') {
      fogDensity *= 1.9;
      fogTint.lerp(_gvMistFogTint, 0.45);
      cloudCoverage = Math.min(0.88, cloudCoverage + 0.14);
    } else if (nextWeather === 'rain') {
      fogDensity *= 1.65;
      sunIntensity *= 0.72;
      fogTint.lerp(_gvRainFogTint, 0.55);
      cloudCoverage = Math.min(0.92, cloudCoverage + 0.22);
      cloudTint.lerp(_gvRainCloudTint, 0.45);
      cloudShadow.lerp(_gvRainCloudShadow, 0.45);
      godRayStrength = 0.04;
    } else if (nextWeather === 'fireflies') {
      fogDensity *= 1.15;
    }

    this.weatherParticles?.setMode(nextWeather);
    const isTwilightOrNight = nextHour < 5.8 || nextHour >= 18.2;
    if (this.lighthouseBeaconRig) {
      this.lighthouseBeaconRig.visible = isTwilightOrNight;
    }
    if (this.lighthouseBeamMat) {
      const isNight = nextHour < 4.5 || nextHour >= 19.5;
      const baseOp = isNight ? 0.24 : isTwilightOrNight ? 0.12 : 0.0;
      this.lighthouseBeamMat.uniforms.uOpacity.value = nextWeather === 'rain' ? baseOp * 0.72 : baseOp;
    }
    if (this.frontBounceLight) {
      this.frontBounceLight.intensity = nextHour < 4.5 || nextHour >= 19.5 ? 0.06 : 0.24;
    }

    if (this.directionalLight) {
      this.directionalLight.position
        .copy(this.directionalLight.target.position)
        .addScaledVector(this.currentSunDir, 135);
      this.directionalLight.color.copy(sunTint);
      this.directionalLight.intensity = sunIntensity;
    }
    if (this.ambientLight) {
      this.ambientLight.color.copy(this.baseAmbientColor).lerp(fogTint, 0.28);
      this.ambientLight.intensity = ambientIntensity;
    }
    if (this.hemiLight) {
      this.hemiLight.color.copy(this.baseHemiSkyColor).lerp(fogTint, 0.35);
      this.hemiLight.groundColor.copy(this.baseHemiGroundColor).lerp(fogTint, 0.25);
      this.hemiLight.intensity = hemiIntensity;
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(fogTint);
      this.scene.fog.density = fogDensity;
    }
    if (this.trainWindowGlowMat) {
      this.trainWindowGlowMat.emissiveIntensity = windowGlow;
    }
    if (this.cottageWindowGlowMat) {
      this.cottageWindowGlowMat.emissiveIntensity = cottageWindowGlow;
    }

    if (this.skyMaterial) {
      this.skyMaterial.uniforms.uTopColor.value.set(topHex);
      this.skyMaterial.uniforms.uBottomColor.value.set(bottomHex);
      this.skyMaterial.uniforms.uHorizonColor.value.set(horizonHex);
      this.skyMaterial.uniforms.uSunDirection.value.copy(this.currentSunDir);
    }
    if (this.volumetricCloudDome) {
      (this.volumetricCloudDome.uniforms.uTint.value as THREE.Color).copy(cloudTint);
      (this.volumetricCloudDome.uniforms.uShadowColor.value as THREE.Color).copy(cloudShadow);
      this.volumetricCloudDome.update(this.sceneElapsedTime, this.currentSunDir, fogTint, cloudCoverage);
    }
    if (this.oceanMaterial) {
      this.oceanMaterial.uniforms.uSunDirection.value.copy(this.currentSunDir);
      this.oceanMaterial.uniforms.uCloudCoverage.value = cloudCoverage;
    }
    if (this.terrainMaterial) {
      this.terrainMaterial.uniforms.uSunDirection.value.copy(this.currentSunDir);
      this.terrainMaterial.uniforms.uCloudCoverage.value = cloudCoverage;
    }
    if (this.grassMaterial) {
      this.grassMaterial.uniforms.uSunDir.value.copy(this.currentSunDir);
      this.grassMaterial.uniforms.uCloudCoverage.value = cloudCoverage;
    }
    if (this.cloverMaterial) {
      this.cloverMaterial.uniforms.uSunDir.value.copy(this.currentSunDir);
      this.cloverMaterial.uniforms.uCloudCoverage.value = cloudCoverage;
    }
    if (this.flowerMaterial) this.flowerMaterial.uniforms.uSunDirection.value.copy(this.currentSunDir);
    if (this.clothMaterial) this.clothMaterial.uniforms.uSunDirection.value.copy(this.currentSunDir);
    for (const hMat of this.hillMaterials) {
      hMat.uniforms.uSunDirection.value.copy(this.currentSunDir);
    }

    this.pipeline?.setAtmosphereOverrides({ godRayStrength });
  }
