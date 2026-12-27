export type PowerMode = 'performance' | 'eco' | 'ultra-eco';

export interface PowerModeProfile {
  mode: PowerMode;
  activeFps: number;
  idleFps: number;
  idleDelayMs: number;
  dprCap: number | null;
  staticShadows: boolean;
  disablePostProcessing: boolean;
}

export const POWER_MODE_STORAGE_KEY = 'dreamerize_power_mode';
export const LOW_BATTERY_THRESHOLD = 0.25;

export const POWER_MODE_PROFILES: Record<PowerMode, PowerModeProfile> = {
  performance: {
    mode: 'performance',
    activeFps: 60,
    idleFps: 60,
    idleDelayMs: 0,
    dprCap: null,
    staticShadows: false,
    disablePostProcessing: false,
  },
  eco: {
    mode: 'eco',
    activeFps: 24,
    idleFps: 15,
    idleDelayMs: 10_000,
    dprCap: 1.0,
    staticShadows: true,
    disablePostProcessing: true,
  },
  'ultra-eco': {
    mode: 'ultra-eco',
    activeFps: 15,
    idleFps: 10,
    idleDelayMs: 6_000,
    dprCap: 0.85,
    staticShadows: true,
    disablePostProcessing: true,
  },
};

export function readStoredPowerMode(): PowerMode {
  try {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage?.getItem(POWER_MODE_STORAGE_KEY);
      if (saved === 'performance' || saved === 'eco' || saved === 'ultra-eco') {
        return saved;
      }
    }
  } catch {
    // ignore storage errors
  }
  return 'performance';
}

export function savePowerMode(mode: PowerMode): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage?.setItem(POWER_MODE_STORAGE_KEY, mode);
    }
  } catch {
    // ignore storage errors
  }
}

export interface BatterySnapshot {
  level: number;
  charging: boolean;
  isLowBattery: boolean;
}

interface NavigatorWithBattery extends Navigator {
  getBattery?: () => Promise<{
    level: number;
    charging: boolean;
    addEventListener?: (event: string, listener: () => void) => void;
    removeEventListener?: (event: string, listener: () => void) => void;
  }>;
}

/**
 * Watches the Web Battery Status API when available and notifies when unplugged battery
 * drops below `LOW_BATTERY_THRESHOLD` (25%). Returns a cleanup function.
 */
export function watchBatteryStatus(
  onUpdate: (snap: BatterySnapshot) => void,
  nav: NavigatorWithBattery | undefined = typeof navigator !== 'undefined' ? (navigator as NavigatorWithBattery) : undefined,
): () => void {
  if (!nav || typeof nav.getBattery !== 'function') {
    return () => {};
  }

  let disposed = false;
  let cleanupListeners: (() => void) | null = null;

  nav
    .getBattery()
    .then((battery) => {
      if (disposed) return;
      const emit = () => {
        const level = Number.isFinite(battery.level) ? Math.max(0, Math.min(1, battery.level)) : 1;
        const charging = Boolean(battery.charging);
        onUpdate({
          level,
          charging,
          isLowBattery: !charging && level <= LOW_BATTERY_THRESHOLD,
        });
      };
      emit();
      battery.addEventListener?.('levelchange', emit);
      battery.addEventListener?.('chargingchange', emit);
      cleanupListeners = () => {
        battery.removeEventListener?.('levelchange', emit);
        battery.removeEventListener?.('chargingchange', emit);
      };
    })
    .catch(() => {
      // Browser denied or unsupported
    });

  return () => {
    disposed = true;
    cleanupListeners?.();
    cleanupListeners = null;
  };
}

export interface BatteryPowerControllerOptions {
  /** On mobile devices in performance mode, gently pace FPS down while standing idle listening to music. */
  mobileIdleChill?: boolean;
  mobileIdleDelayMs?: number;
  mobileIdleFps?: number;
}

/**
 * Tracks user idle time and enforces adaptive FPS pacing for Options 2, 3, 4, and 6.
 */
export class BatteryPowerController {
  private mode: PowerMode;
  private lastActivityMs: number;
  private lastRenderedMs = 0;
  private readonly mobileIdleChill: boolean;
  private readonly mobileIdleDelayMs: number;
  private readonly mobileIdleFps: number;

  constructor(
    initialMode: PowerMode = 'performance',
    nowMs = Date.now(),
    options: BatteryPowerControllerOptions = {},
  ) {
    this.mode = initialMode;
    this.lastActivityMs = nowMs;
    this.mobileIdleChill = Boolean(options.mobileIdleChill);
    this.mobileIdleDelayMs = options.mobileIdleDelayMs ?? 15_000;
    this.mobileIdleFps = options.mobileIdleFps ?? 30;
  }

  public getMode(): PowerMode {
    return this.mode;
  }

  public getProfile(): PowerModeProfile {
    return POWER_MODE_PROFILES[this.mode];
  }

  public setMode(mode: PowerMode, nowMs = Date.now()): PowerModeProfile {
    this.mode = mode;
    this.lastActivityMs = nowMs;
    this.lastRenderedMs = 0;
    return this.getProfile();
  }

  public recordActivity(nowMs = Date.now()): void {
    this.lastActivityMs = nowMs;
  }

  public getEffectiveTargetFps(nowMs = Date.now()): number {
    const profile = POWER_MODE_PROFILES[this.mode];
    if (this.mode === 'performance') {
      if (this.mobileIdleChill && nowMs - this.lastActivityMs >= this.mobileIdleDelayMs) {
        return this.mobileIdleFps;
      }
      return profile.activeFps;
    }
    if (profile.idleDelayMs > 0 && nowMs - this.lastActivityMs >= profile.idleDelayMs) {
      return profile.idleFps;
    }
    return profile.activeFps;
  }

  /**
   * Returns true if enough time has elapsed since the previous rendered frame for the
   * current active/idle FPS cap. Always returns true in desktop `performance` mode (60 FPS uncapped).
   */
  public shouldRenderFrame(nowMs: number): boolean {
    const targetFps = this.getEffectiveTargetFps(nowMs);
    if (this.mode === 'performance' && (!this.mobileIdleChill || targetFps >= 60)) {
      this.lastRenderedMs = nowMs;
      return true;
    }
    const minIntervalMs = 1000 / Math.max(1, targetFps);
    if (this.lastRenderedMs === 0 || nowMs - this.lastRenderedMs >= minIntervalMs - 1) {
      this.lastRenderedMs = nowMs;
      return true;
    }
    return false;
  }
}
