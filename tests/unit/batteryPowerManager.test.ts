import { describe, expect, it, vi } from 'vitest';
import {
  BatteryPowerController,
  POWER_MODE_PROFILES,
  watchBatteryStatus,
} from '../../src/client/scene/power/BatteryPowerManager';

describe('BatteryPowerManager (Options 2, 3, 4, 6)', () => {
  it('enforces adaptive active and idle FPS pacing for eco and ultra-eco modes', () => {
    const t0 = 10_000;
    const ctrl = new BatteryPowerController('eco', t0);

    // Active eco: 24 FPS (~41.7ms/frame)
    expect(ctrl.getEffectiveTargetFps(t0 + 1000)).toBe(24);
    expect(ctrl.shouldRenderFrame(t0)).toBe(true);
    expect(ctrl.shouldRenderFrame(t0 + 16)).toBe(false); // 60Hz tick skipped
    expect(ctrl.shouldRenderFrame(t0 + 42)).toBe(true);

    // Idle after 10s: drops to 15 FPS (~66.7ms/frame)
    expect(ctrl.getEffectiveTargetFps(t0 + 11_000)).toBe(15);

    // User moves again: instantly wakes back to 24 FPS
    ctrl.recordActivity(t0 + 11_050);
    expect(ctrl.getEffectiveTargetFps(t0 + 11_100)).toBe(24);
  });

  it('caps DPR and enables static shadows + disables post-processing in eco / ultra-eco', () => {
    expect(POWER_MODE_PROFILES.performance.dprCap).toBeNull();
    expect(POWER_MODE_PROFILES.performance.staticShadows).toBe(false);

    expect(POWER_MODE_PROFILES.eco.dprCap).toBe(1.0);
    expect(POWER_MODE_PROFILES.eco.staticShadows).toBe(true);
    expect(POWER_MODE_PROFILES.eco.disablePostProcessing).toBe(true);

    expect(POWER_MODE_PROFILES['ultra-eco'].dprCap).toBe(0.85);
    expect(POWER_MODE_PROFILES['ultra-eco'].activeFps).toBe(15);
    expect(POWER_MODE_PROFILES['ultra-eco'].idleFps).toBe(10);
  });

  it('detects low battery (<25% unplugged) via navigator.getBattery()', async () => {
    const onUpdate = vi.fn();
    const fakeNav = {
      getBattery: vi.fn().mockResolvedValue({
        level: 0.2,
        charging: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    };

    const cleanup = watchBatteryStatus(onUpdate, fakeNav as unknown as Navigator);
    await Promise.resolve();
    await Promise.resolve();

    expect(onUpdate).toHaveBeenCalledWith({
      level: 0.2,
      charging: false,
      isLowBattery: true,
    });
    cleanup();
  });
});
