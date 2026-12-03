import { useEffect, useState } from 'react';

export interface ViewportProfile {
  width: number;
  height: number;
  isMobilePortrait: boolean;   // width < 640
  isMobileLandscape: boolean;  // height <= 500 && width > height
  isMobile: boolean;           // isMobilePortrait || isMobileLandscape
  isTablet: boolean;           // width >= 640 && width < 1024 && !isMobileLandscape
  isCoarsePointer: boolean;    // matchMedia('(pointer: coarse)') || navigator.maxTouchPoints > 0
  keyboardInsetPx: number;     // Math.max(0, window.innerHeight - (visualViewport?.height ?? window.innerHeight) - (visualViewport?.offsetTop ?? 0))
}

const DEFAULT_DESKTOP_PROFILE: ViewportProfile = {
  width: 1280,
  height: 800,
  isMobilePortrait: false,
  isMobileLandscape: false,
  isMobile: false,
  isTablet: false,
  isCoarsePointer: false,
  keyboardInsetPx: 0,
};

function detectCoarsePointer(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (typeof window.matchMedia === 'function') {
      if (window.matchMedia('(pointer: coarse)').matches) {
        return true;
      }
    }
  } catch {
    // ignore matchMedia errors in headless/legacy environments
  }
  try {
    if (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) {
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export function readViewportProfile(): ViewportProfile {
  if (typeof window === 'undefined') {
    return DEFAULT_DESKTOP_PROFILE;
  }

  const vv = window.visualViewport;
  const width = Math.round(vv?.width ?? window.innerWidth ?? 1280);
  const innerHeight = Math.round(window.innerHeight || 800);
  const height = Math.round(vv?.height ?? innerHeight);
  const offsetTop = vv?.offsetTop ?? 0;

  const isMobilePortrait = width < 640;
  const isMobileLandscape = innerHeight <= 500 && width > innerHeight;
  const isMobile = isMobilePortrait || isMobileLandscape;
  const isTablet = width >= 640 && width < 1024 && !isMobileLandscape;
  const isCoarsePointer = detectCoarsePointer();

  const rawKeyboardInset = vv
    ? window.innerHeight - vv.height - offsetTop
    : 0;
  const keyboardInsetPx = rawKeyboardInset > 2 ? Math.round(rawKeyboardInset) : 0;

  return {
    width,
    height,
    isMobilePortrait,
    isMobileLandscape,
    isMobile,
    isTablet,
    isCoarsePointer,
    keyboardInsetPx,
  };
}

function isSameProfile(a: ViewportProfile, b: ViewportProfile): boolean {
  return (
    a.width === b.width &&
    a.height === b.height &&
    a.isMobilePortrait === b.isMobilePortrait &&
    a.isMobileLandscape === b.isMobileLandscape &&
    a.isMobile === b.isMobile &&
    a.isTablet === b.isTablet &&
    a.isCoarsePointer === b.isCoarsePointer &&
    a.keyboardInsetPx === b.keyboardInsetPx
  );
}

export function useViewportProfile(): ViewportProfile {
  const [profile, setProfile] = useState<ViewportProfile>(() => readViewportProfile());

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let rafId = 0;
    const syncNow = () => {
      rafId = 0;
      const next = readViewportProfile();
      setProfile((prev) => (isSameProfile(prev, next) ? prev : next));
    };

    const scheduleSync = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(syncNow);
    };

    // Immediate sync in case SSR / mount dimensions differ
    syncNow();

    window.addEventListener('resize', scheduleSync, { passive: true });
    window.addEventListener('orientationchange', scheduleSync, { passive: true });

    const vv = window.visualViewport;
    vv?.addEventListener('resize', scheduleSync, { passive: true });
    vv?.addEventListener('scroll', scheduleSync, { passive: true });

    let coarseQuery: MediaQueryList | null = null;
    try {
      if (typeof window.matchMedia === 'function') {
        coarseQuery = window.matchMedia('(pointer: coarse)');
        if (typeof coarseQuery.addEventListener === 'function') {
          coarseQuery.addEventListener('change', scheduleSync);
        } else if (typeof coarseQuery.addListener === 'function') {
          coarseQuery.addListener(scheduleSync);
        }
      }
    } catch {
      coarseQuery = null;
    }

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('resize', scheduleSync);
      window.removeEventListener('orientationchange', scheduleSync);
      vv?.removeEventListener('resize', scheduleSync);
      vv?.removeEventListener('scroll', scheduleSync);
      if (coarseQuery) {
        if (typeof coarseQuery.removeEventListener === 'function') {
          coarseQuery.removeEventListener('change', scheduleSync);
        } else if (typeof coarseQuery.removeListener === 'function') {
          coarseQuery.removeListener(scheduleSync);
        }
      }
    };
  }, []);

  return profile;
}
