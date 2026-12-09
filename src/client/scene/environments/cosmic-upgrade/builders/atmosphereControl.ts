import * as THREE from 'three';
import {
  CosmicBlackHoleScene
} from '../CosmicBlackHoleScene';

export function setAtmosphereState(this: CosmicBlackHoleScene, state: Record<string, unknown>): void {
    if (!this.isInitialized || !state || typeof state !== 'object') return;

    const baseFogDensity = this.currentConfig?.fog?.density ?? 0.0032;
    const baseFogColor = this.currentConfig?.fog?.color ?? '#08051a';
    const baseSwirl = this.currentConfig?.sky?.swirlSpeed ?? 1.0;

    if (typeof state.timeOfDay === 'number' && Number.isFinite(state.timeOfDay)) {
      const hour = ((state.timeOfDay % 24) + 24) % 24;
      // 0..24 cosmic cycle: midnight (0/24) = crisp deep-space stars; noon (12) = luminous solar/nebula bloom
      const dayCycle = 0.5 - 0.5 * Math.cos((hour / 24) * Math.PI * 2);
      const starBoost = 1.25 - 0.30 * dayCycle;
      const nebBoost = 0.92 + 0.32 * dayCycle;
      if (this.skyMaterial?.uniforms?.uStarBrightness) {
        this.skyMaterial.uniforms.uStarBrightness.value = starBoost;
      }
      if (this.starPointsMaterial?.uniforms?.uStarBrightness) {
        this.starPointsMaterial.uniforms.uStarBrightness.value = starBoost;
      }
      if (this.skyMaterial?.uniforms?.uNebulaIntensity) {
        this.skyMaterial.uniforms.uNebulaIntensity.value = nebBoost;
      }
      if (this.directionalLight) {
        const baseDirInt = this.currentConfig?.lighting?.directional?.intensity ?? 1.55;
        this.directionalLight.intensity = baseDirInt * (0.85 + 0.30 * dayCycle);
      }
    }

    if (typeof state.weather === 'string') {
      const weather = state.weather;
      if (this.scene.fog instanceof THREE.FogExp2) {
        if (weather === 'mist') {
          this.scene.fog.density = Math.max(baseFogDensity, 0.0046);
          this.scene.fog.color.set('#0e0b28');
        } else if (weather === 'rain') {
          this.scene.fog.density = Math.max(baseFogDensity, 0.0040);
          this.scene.fog.color.set('#071226');
          this.applySwirlSpeed(baseSwirl * 1.25);
        } else if (weather === 'fireflies') {
          this.scene.fog.density = baseFogDensity * 0.92;
          this.scene.fog.color.set(baseFogColor);
          if (this.skyMaterial?.uniforms?.uStarBrightness) {
            this.skyMaterial.uniforms.uStarBrightness.value = 1.32;
          }
          if (this.starPointsMaterial?.uniforms?.uStarBrightness) {
            this.starPointsMaterial.uniforms.uStarBrightness.value = 1.32;
          }
        } else {
          this.scene.fog.density = baseFogDensity;
          this.scene.fog.color.set(baseFogColor);
          this.applySwirlSpeed(baseSwirl);
        }
      }
    }

    const swirlSpeed = state.swirlSpeed;
    if (typeof swirlSpeed === 'number' && Number.isFinite(swirlSpeed)) {
      this.applySwirlSpeed(swirlSpeed);
    }

    const fogDensity = state.fogDensity;
    if (typeof fogDensity === 'number' && Number.isFinite(fogDensity) && this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = Math.max(0, Math.min(0.05, fogDensity));
    }

    const fogColor = state.fogColor;
    if (typeof fogColor === 'string' && this.scene.fog instanceof THREE.FogExp2) {
      try {
        this.scene.fog.color.set(fogColor);
      } catch {
        // Ignore malformed color string
      }
    }

    const nebulaIntensity = state.nebulaIntensity;
    if (typeof nebulaIntensity === 'number' && Number.isFinite(nebulaIntensity) && this.skyMaterial?.uniforms?.uNebulaIntensity) {
      this.skyMaterial.uniforms.uNebulaIntensity.value = Math.max(0, Math.min(3, nebulaIntensity));
    }

    const starBrightness = state.starBrightness;
    if (typeof starBrightness === 'number' && Number.isFinite(starBrightness)) {
      const clamped = Math.max(0, Math.min(3, starBrightness));
      if (this.skyMaterial?.uniforms?.uStarBrightness) {
        this.skyMaterial.uniforms.uStarBrightness.value = clamped;
      }
      if (this.starPointsMaterial?.uniforms?.uStarBrightness) {
        this.starPointsMaterial.uniforms.uStarBrightness.value = clamped;
      }
    }

    const bassEnergy = state.bassEnergy;
    if (typeof bassEnergy === 'number' && Number.isFinite(bassEnergy)) {
      this.setAudioEnergy(bassEnergy, 0, 0);
    }
  }
