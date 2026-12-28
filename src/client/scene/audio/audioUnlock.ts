let sharedAudioCtx: AudioContext | null = null;
let unlockedCtxRef: WeakSet<AudioContext> = new WeakSet();

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return typeof ctor === 'function' ? ctor : null;
}

function isContextBlockedState(ctx: AudioContext): boolean {
  const state = ctx.state as string;
  return state === 'suspended' || state === 'interrupted';
}

export function getSharedUnlockedAudioContext(): AudioContext | null {
  if (sharedAudioCtx && (sharedAudioCtx.state as string) !== 'closed') {
    return sharedAudioCtx;
  }
  if (typeof window !== 'undefined') {
    const existing = window.__dreamerizeSharedAudioCtx;
    if (existing && (existing.state as string) !== 'closed') {
      sharedAudioCtx = existing;
      return sharedAudioCtx;
    }
  }
  return null;
}

/**
 * Unlocks Web Audio synchronously inside a user gesture so subsequent mounts
 * (e.g., entering a 3D map after clicking on LandingPage) start playing immediately.
 */
export function unlockGlobalAudio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  window.__dreamerizeUserGesture = true;

  let ctx = getSharedUnlockedAudioContext();
  if (!ctx) {
    const AudioCtxClass = getAudioContextCtor();
    if (!AudioCtxClass) return null;
    try {
      ctx = new AudioCtxClass();
      sharedAudioCtx = ctx;
      window.__dreamerizeSharedAudioCtx = ctx;
    } catch {
      return null;
    }
  }

  if (isContextBlockedState(ctx) && typeof ctx.resume === 'function') {
    try {
      void ctx.resume().catch(() => {});
    } catch {
      // Ignore resume rejection until next user gesture
    }
  }

  // Play a 1-sample silent buffer once per context to satisfy iOS Safari / WebKit unlock rules.
  if (
    !unlockedCtxRef.has(ctx) &&
    typeof ctx.createBuffer === 'function' &&
    typeof ctx.createBufferSource === 'function' &&
    ctx.destination
  ) {
    try {
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
      unlockedCtxRef.add(ctx);
    } catch {
      // Ignore headless / mock AudioContext limitations
    }
  }

  return ctx;
}

/**
 * Installs one-shot passive capture listeners across the whole app to unlock Web Audio
 * on the very first interaction and keep it alive across tab visibility transitions.
 */
export function installGlobalAudioUnlockListeners(): () => void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => {};
  }

  const unlockEvents = ['pointerdown', 'touchstart', 'touchend', 'click', 'keydown'] as const;
  let listenersRemoved = false;

  const removeUnlockListeners = () => {
    if (listenersRemoved) return;
    listenersRemoved = true;
    for (const eventName of unlockEvents) {
      window.removeEventListener(eventName, handleGesture, { capture: true });
    }
  };

  const handleGesture = () => {
    const ctx = unlockGlobalAudio();
    if (ctx && (ctx.state as string) === 'running') {
      removeUnlockListeners();
    }
  };

  for (const eventName of unlockEvents) {
    window.addEventListener(eventName, handleGesture, { passive: true, capture: true });
  }

  const handleVisibilityChange = () => {
    if (typeof document === 'undefined' || document.hidden) return;
    if (!window.__dreamerizeUserGesture) return;
    const ctx = getSharedUnlockedAudioContext();
    if (ctx && isContextBlockedState(ctx) && typeof ctx.resume === 'function') {
      try {
        void ctx.resume().catch(() => {});
      } catch {
        // Ignore resume errors on background return
      }
    }
  };

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  return () => {
    removeUnlockListeners();
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
  };
}

export function resetSharedUnlockedAudioContextForTests(): void {
  sharedAudioCtx = null;
  unlockedCtxRef = new WeakSet();
  if (typeof window !== 'undefined') {
    window.__dreamerizeSharedAudioCtx = null;
    window.__dreamerizeUserGesture = false;
  }
}
