import * as THREE from 'three';
import {
  WeatherMode
} from '../../../shaders/livingNatureSystem';
import {
  BreezyMeadowScene
} from '../BreezyMeadowScene';

export function setAtmosphereState(this: BreezyMeadowScene, nextState: Partial<{ timeOfDay: number; weather: WeatherMode }>): void {
    if (!this.isInitialized) return;

    const rawTime = nextState.timeOfDay;
    const timeOfDay =
      typeof rawTime === 'number' && Number.isFinite(rawTime)
        ? ((rawTime % 24) + 24) % 24
        : this.atmosphereState.timeOfDay;
    const weather: WeatherMode = nextState.weather ?? this.atmosphereState.weather;
    this.atmosphereState = { timeOfDay, weather };

    // Continuous smooth time-of-day weights
    const dayArc = Math.sin(Math.max(0, Math.min(Math.PI, ((timeOfDay - 5.5) / 13.5) * Math.PI)));
    const dawnWeight = Math.exp(-Math.pow((timeOfDay - 6.3) / 1.45, 2.0));
    const sunsetWeight = Math.exp(-Math.pow((timeOfDay - 17.8) / 1.55, 2.0));
    const goldenWeight = Math.min(1, dawnWeight + sunsetWeight);
    const nightWeight =
      timeOfDay >= 19.5 || timeOfDay <= 4.5
        ? 1.0
        : timeOfDay > 17.5
          ? (timeOfDay - 17.5) / 2.0
          : timeOfDay < 6.5
            ? (6.5 - timeOfDay) / 2.0
            : 0.0;
    const clampedNight = Math.max(0, Math.min(1, nightWeight));

    // Sun / moon directional arc
    const azimuthAngle = ((timeOfDay - 6.0) / 12.0) * Math.PI - Math.PI * 0.15;
    const sunY = clampedNight > 0.7 ? 42 : 12 + dayArc * 54;
    const sunX = clampedNight > 0.7 ? -32 : Math.cos(azimuthAngle) * 52;
    const sunZ = clampedNight > 0.7 ? -28 : 28 - Math.sin(azimuthAngle) * 14;
    const sunDir = new THREE.Vector3(sunX, sunY, sunZ).normalize();

    if (this.directionalLight) {
      this.directionalLight.position.set(sunX, sunY, sunZ);
      const dayColor = this.baseDirectionalColor.clone();
      const goldenColor = new THREE.Color('#ff9d5c');
      const nightColor = new THREE.Color('#7a9de8');
      dayColor.lerp(goldenColor, goldenWeight * 0.72);
      dayColor.lerp(nightColor, clampedNight * 0.85);
      this.directionalLight.color.copy(dayColor);
    }

    // Weather modulation
    let weatherSunMul = 1.0;
    let weatherAmbientMul = 1.0;
    let weatherFogMul = 1.0;
    let targetCoverage = this.hasUserMutation
      ? this.currentCloudCoverage
      : Math.max(this.currentConfig?.sky?.cloudCoverage ?? 0.64, 0.64);
    const weatherFogTint = new THREE.Color();
    let weatherFogBlend = 0.0;
    let godRayStrength: number | null = goldenWeight > 0.25 ? 0.24 * goldenWeight : null;
    let exposureBias = 1.0;

    if (weather === 'mist') {
      weatherSunMul = 0.80;
      weatherAmbientMul = 0.96;
      weatherFogMul = 4.2;
      targetCoverage = Math.max(targetCoverage, 0.72);
      weatherFogTint.set('#d2e0ee');
      weatherFogBlend = 0.45;
      if (godRayStrength !== null) godRayStrength *= 1.15;
    } else if (weather === 'rain') {
      weatherSunMul = 0.58;
      weatherAmbientMul = 0.78;
      weatherFogMul = 3.6;
      targetCoverage = Math.max(targetCoverage, 0.86);
      weatherFogTint.set('#74879d');
      weatherFogBlend = 0.62;
      godRayStrength = 0.04;
    } else if (weather === 'fireflies') {
      weatherSunMul = 0.85;
      weatherAmbientMul = 0.92;
      weatherFogMul = 1.5;
      weatherFogTint.set('#1f2f54');
      weatherFogBlend = 0.24;
    }

    this.currentCloudCoverage = targetCoverage;

    const timeSunMul = 1.0 - clampedNight * 0.78 - goldenWeight * 0.14;
    if (this.directionalLight) {
      this.directionalLight.intensity = this.baseDirectionalIntensity * timeSunMul * weatherSunMul;
    }
    if (this.ambientLight) {
      this.ambientLight.color
        .copy(this.baseAmbientColor)
        .lerp(new THREE.Color('#ffd9ba'), goldenWeight * 0.35)
        .lerp(new THREE.Color('#18264d'), clampedNight * 0.90);
      this.ambientLight.intensity = this.baseAmbientIntensity * (1.0 - clampedNight * 0.62) * weatherAmbientMul;
    }
    if (this.hemiLight) {
      this.hemiLight.color
        .set('#bde3ff')
        .lerp(new THREE.Color('#ffb884'), goldenWeight * 0.45)
        .lerp(new THREE.Color('#1a2c5c'), clampedNight * 0.92);
      this.hemiLight.groundColor
        .set('#4b7034')
        .lerp(new THREE.Color('#0b1328'), clampedNight * 0.92);
      this.hemiLight.intensity = this.baseHemiIntensity * (1.0 - clampedNight * 0.68) * weatherAmbientMul;
    }
    this.scene.environmentIntensity = 0.72 * (1.0 - clampedNight * 0.86) * weatherAmbientMul;

    // Sky colors
    if (this.skyMaterial) {
      const top = this.baseSkyTopColor
        .clone()
        .lerp(new THREE.Color('#2b417a'), goldenWeight * 0.55)
        .lerp(new THREE.Color('#071026'), clampedNight * 0.92);
      const bottom = this.baseSkyBottomColor
        .clone()
        .lerp(new THREE.Color('#df8b6c'), goldenWeight * 0.65)
        .lerp(new THREE.Color('#132245'), clampedNight * 0.88);
      const horizon = this.baseSkyHorizonColor
        .clone()
        .lerp(new THREE.Color('#ffbe88'), goldenWeight * 0.78)
        .lerp(new THREE.Color('#1f3259'), clampedNight * 0.88);

      if (weather === 'rain') {
        top.lerp(new THREE.Color('#47586b'), 0.58);
        bottom.lerp(new THREE.Color('#64778c'), 0.62);
        horizon.lerp(new THREE.Color('#8092a6'), 0.64);
      } else if (weather === 'mist') {
        bottom.lerp(new THREE.Color('#c8d8e8'), 0.35);
        horizon.lerp(new THREE.Color('#dbe7f2'), 0.48);
      }

      this.skyMaterial.uniforms.uTopColor.value.copy(top);
      this.skyMaterial.uniforms.uBottomColor.value.copy(bottom);
      this.skyMaterial.uniforms.uHorizonColor.value.copy(horizon);
      this.skyMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.skyMaterial.uniforms.uSunColor.value
        .set('#fffdf4')
        .lerp(new THREE.Color('#ff9d5c'), goldenWeight * 0.75)
        .lerp(new THREE.Color('#a4bdf5'), clampedNight * 0.85);
      this.skyMaterial.uniforms.uNightFactor.value = clampedNight;
      this.skyMaterial.uniforms.uGoldenScatterStrength.value =
        (1.0 - clampedNight * 0.85) * (weather === 'rain' ? 0.35 : 1.0);

      if (this.brookMaterial) {
        this.brookMaterial.uniforms.uSkyTopColor.value.copy(top);
        this.brookMaterial.uniforms.uHorizonColor.value.copy(horizon);
        this.brookMaterial.uniforms.uSunDirection.value.copy(sunDir);
      }
    }

    // Fog
    if (this.scene.fog instanceof THREE.FogExp2) {
      const fogCol = this.baseFogColor
        .clone()
        .lerp(new THREE.Color('#f7b585'), goldenWeight * 0.62)
        .lerp(new THREE.Color('#101d3b'), clampedNight * 0.88);
      if (weatherFogBlend > 0) {
        fogCol.lerp(weatherFogTint, weatherFogBlend);
      }
      this.scene.fog.color.copy(fogCol);
      this.scene.fog.density = this.baseFogDensity * weatherFogMul * (1.0 + clampedNight * 0.35);
    }

    // Volumetric cloud tint & synchronization
    if (this.volumetricCloudDome) {
      const cloudTint = new THREE.Color('#f8f5ee')
        .lerp(new THREE.Color('#ffbfa0'), goldenWeight * 0.72)
        .lerp(new THREE.Color('#24345c'), clampedNight * 0.90);
      const cloudShadow = new THREE.Color('#6b7b99')
        .lerp(new THREE.Color('#695373'), goldenWeight * 0.6)
        .lerp(new THREE.Color('#0e162b'), clampedNight * 0.92);
      if (weather === 'rain') {
        cloudTint.lerp(new THREE.Color('#6c7c8e'), 0.62);
        cloudShadow.lerp(new THREE.Color('#3b4859'), 0.65);
      }
      (this.volumetricCloudDome.uniforms.uTint.value as THREE.Color).copy(cloudTint);
      (this.volumetricCloudDome.uniforms.uShadowColor.value as THREE.Color).copy(cloudShadow);
      const fogColor = this.scene.fog instanceof THREE.FogExp2 ? this.scene.fog.color : undefined;
      this.volumetricCloudDome.update(this.lastElapsedTime, sunDir, fogColor, targetCoverage);
    }

    // Propagate sunDir, coverage & night factor across terrain, hills, grass, flowers, foliage & landmarks
    if (this.distantHillsMaterial) {
      this.distantHillsMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.distantHillsMaterial.uniforms.uCloudCoverage.value = targetCoverage;
      this.distantHillsMaterial.uniforms.uNightFactor.value = clampedNight;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.distantHillsMaterial.uniforms.uMistColor.value.copy(this.scene.fog.color);
      }
    }
    if (this.terrainUniforms) {
      this.terrainUniforms.uSunDirection.value.copy(sunDir);
      this.terrainUniforms.uCloudCoverage.value = targetCoverage;
      this.terrainUniforms.uCloudShadowStrength.value = weather === 'rain' ? 0.28 : 0.62 * (1.0 - clampedNight * 0.5);
      this.terrainUniforms.uNightFactor.value = clampedNight;
    }
    if (this.grassMaterial) {
      const coolNight = new THREE.Color('#060c1f');
      const warmNight = new THREE.Color('#213678');
      const warmGolden = new THREE.Color('#d8c958');
      const coolCol = this.baseGrassCoolRoot.clone().lerp(coolNight, clampedNight);
      const warmCol = this.baseGrassWarmTip
        .clone()
        .lerp(warmGolden, goldenWeight * 0.40 * (1.0 - clampedNight))
        .lerp(warmNight, clampedNight);
      if (weather === 'rain') {
        coolCol.multiplyScalar(0.82);
        warmCol.multiplyScalar(0.78);
      }
      (this.grassMaterial.uniforms.uCoolRoot.value as THREE.Color).copy(coolCol);
      (this.grassMaterial.uniforms.uWarmTip.value as THREE.Color).copy(warmCol);
      this.grassMaterial.uniforms.uSunDir.value.copy(sunDir);
      this.grassMaterial.uniforms.uCloudCoverage.value = targetCoverage;
      this.grassMaterial.uniforms.uCloudShadowStrength.value = weather === 'rain' ? 0.25 : 0.56 * (1.0 - clampedNight * 0.5);
    }
    if (this.flowerMaterial) {
      this.flowerMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.flowerMaterial.uniforms.uCloudCoverage.value = targetCoverage;
      this.flowerMaterial.uniforms.uCloudShadowStrength.value = weather === 'rain' ? 0.25 : 0.54 * (1.0 - clampedNight * 0.5);
      this.flowerMaterial.uniforms.uNightFactor.value = clampedNight;
    }
    if (this.foliageWindUniform) {
      this.foliageWindUniform.uSunDirection.value.copy(sunDir);
      this.foliageWindUniform.uNightFactor.value = clampedNight;
    }
    if (this.brookMaterial) {
      this.brookMaterial.uniforms.uSunDirection.value.copy(sunDir);
      this.brookMaterial.uniforms.uNightFactor.value = clampedNight;
    }
    if (this.landmarkTintMaterials.length > 0) {
      const nightTint = new THREE.Color('#425a9c');
      for (const entry of this.landmarkTintMaterials) {
        const targetNight = entry.baseColor.clone().multiply(nightTint);
        entry.mat.color.copy(entry.baseColor).lerp(targetNight, clampedNight);
      }
    }
    if (this.cottageWindowMat) {
      this.cottageWindowMat.emissiveIntensity = 1.25 + clampedNight * 1.85;
    }

    // Biological day/weather visibility
    const isCalmDay = weather !== 'rain' && clampedNight < 0.72;
    if (this.butterflyMesh) {
      this.butterflyMesh.visible = isCalmDay;
    }
    if (this.swallowBoids) {
      this.swallowBoids.mesh.visible = isCalmDay;
    }
    if (this.pollenMaterial) {
      this.pollenMaterial.uniforms.uOpacity.value = weather === 'rain' ? 0.15 : 1.0 - clampedNight * 0.65;
    }

    // Weather particles attachment & crossfade
    if (this.weatherSystem) {
      this.weatherSystem.setMode(weather);
      if (weather !== 'clear' && !this.weatherAttached) {
        this.scene.add(this.weatherSystem.mesh);
        this.weatherAttached = true;
      }
    }

    if (clampedNight > 0.4) {
      exposureBias = 1.0 - clampedNight * 0.18;
    }
    this.pipeline?.setAtmosphereOverrides({ godRayStrength, exposureBias });
  }
