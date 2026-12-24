import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { AudioManager } from '../scene/audio/AudioManager';
import type { AtmosphereWeather, SpaceEngine } from '../scene/SpaceEngine';
import type { QualityTier } from '../scene/framework/types';
import { isMobileOrTabletDevice } from '../scene/framework/QualityPreset';
import { telemetryClient } from '../services/telemetryClient';
import {
  getDefaultAtmosphereHour,
  QUALITY_TIER_STORAGE_KEY,
  readStoredQualityTier,
} from '../components/viewer/spaceViewerHelpers';

export interface UseAtmosphereControlsOptions {
  initialSlug: string;
  activeSlug: string;
  audioMgrRef: MutableRefObject<AudioManager | null>;
  engineRef: MutableRefObject<SpaceEngine | null>;
}

const QUALITY_BOOT_GUARD_KEY = 'dreamerize_quality_boot_guard';
const QUALITY_BOOT_GUARD_CLEAR_MS = 6000;

export function useAtmosphereControls({
  initialSlug,
  activeSlug,
  audioMgrRef,
  engineRef,
}: UseAtmosphereControlsOptions) {
  const [atmosphereTime, setAtmosphereTime] = useState<number>(() =>
    getDefaultAtmosphereHour(initialSlug)
  );
  const [atmosphereWeather, setAtmosphereWeather] = useState<AtmosphereWeather>('clear');
  const [qualityTier, setQualityTier] = useState<QualityTier>(() => {
    const stored = readStoredQualityTier();
    const isMobile = isMobileOrTabletDevice();
    if (isMobile) {
      let crashedPreviously = false;
      try {
        crashedPreviously = window.localStorage?.getItem(QUALITY_BOOT_GUARD_KEY) === '1';
      } catch {
        // ignore storage errors
      }
      // Recover to 'low' if a previous mobile session crashed before clearing the boot guard, or persisted 'ultra'.
      if (crashedPreviously || stored === 'ultra') {
        try {
          window.localStorage?.removeItem(QUALITY_BOOT_GUARD_KEY);
          window.localStorage?.setItem(QUALITY_TIER_STORAGE_KEY, 'low');
        } catch {
          // ignore storage errors
        }
        return 'low';
      }
    }
    return stored ?? (isMobile ? 'low' : 'high');
  });

  const bootGuardTimerRef = useRef<number | null>(null);

  const armBootGuard = () => {
    if (!isMobileOrTabletDevice()) return;
    try {
      window.localStorage?.setItem(QUALITY_BOOT_GUARD_KEY, '1');
    } catch {
      // ignore storage errors
    }
    if (bootGuardTimerRef.current !== null) {
      window.clearTimeout(bootGuardTimerRef.current);
    }
    bootGuardTimerRef.current = window.setTimeout(() => {
      bootGuardTimerRef.current = null;
      try {
        window.localStorage?.removeItem(QUALITY_BOOT_GUARD_KEY);
      } catch {
        // ignore storage errors
      }
    }, QUALITY_BOOT_GUARD_CLEAR_MS);
  };

  useEffect(() => {
    if (isMobileOrTabletDevice() && qualityTier !== 'low') {
      armBootGuard();
    }
    return () => {
      if (bootGuardTimerRef.current !== null) {
        window.clearTimeout(bootGuardTimerRef.current);
        bootGuardTimerRef.current = null;
      }
    };
  }, []);

  const handleSelectTimePreset = (hour: number) => {
    audioMgrRef.current?.resume();
    setAtmosphereTime(hour);
    engineRef.current?.setAtmosphereState({ timeOfDay: hour, weather: atmosphereWeather });
    telemetryClient.trackFeatureUse('atmosphere_time', activeSlug, { hour });
  };

  const handleSelectWeatherPreset = (nextWeather: AtmosphereWeather) => {
    audioMgrRef.current?.resume();
    setAtmosphereWeather(nextWeather);
    engineRef.current?.setAtmosphereState({ timeOfDay: atmosphereTime, weather: nextWeather });
    telemetryClient.trackFeatureUse(`weather_${nextWeather}`, activeSlug);
  };

  const handleSelectQualityTier = (tier: QualityTier) => {
    audioMgrRef.current?.resume();
    setQualityTier(tier);
    if (tier !== 'low') {
      armBootGuard();
    } else if (bootGuardTimerRef.current !== null) {
      window.clearTimeout(bootGuardTimerRef.current);
      bootGuardTimerRef.current = null;
      try {
        window.localStorage?.removeItem(QUALITY_BOOT_GUARD_KEY);
      } catch {
        // ignore storage errors
      }
    }
    try {
      // Do not persist 'ultra' on mobile/tablet so a WebKit OOM reload always recovers safely instead of looping.
      if (!(tier === 'ultra' && isMobileOrTabletDevice())) {
        window.localStorage?.setItem(QUALITY_TIER_STORAGE_KEY, tier);
      }
    } catch {
      // ignore storage errors
    }
    engineRef.current?.setQualityTier(tier);
    telemetryClient.trackFeatureUse(`quality_${tier}`, activeSlug);
  };

  return {
    atmosphereTime,
    setAtmosphereTime,
    atmosphereWeather,
    setAtmosphereWeather,
    qualityTier,
    setQualityTier,
    handleSelectTimePreset,
    handleSelectWeatherPreset,
    handleSelectQualityTier,
  };
}
