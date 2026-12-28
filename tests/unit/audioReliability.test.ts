import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioManager, calculateLogarithmicGain } from '../../src/client/scene/audio/AudioManager';
import {
  resetSharedUnlockedAudioContextForTests,
  unlockGlobalAudio,
} from '../../src/client/scene/audio/audioUnlock';

interface MockAudioEl {
  crossOrigin: string;
  loop: boolean;
  preload: string;
  volume: number;
  muted: boolean;
  src: string;
  currentTime: number;
  duration: number;
  paused: boolean;
  play: ReturnType<typeof vi.fn>;
  pause: ReturnType<typeof vi.fn>;
  removeAttribute: ReturnType<typeof vi.fn>;
  load: ReturnType<typeof vi.fn>;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
  emit: (event: string) => void;
}

function createMockAudioContext(initialState: 'running' | 'suspended' = 'running') {
  const makeGain = () => ({
    gain: {
      value: 1,
      setValueAtTime: vi.fn(function (this: { value: number }, v: number) {
        this.value = v;
      }),
      setTargetAtTime: vi.fn(function (this: { value: number }, v: number) {
        this.value = v;
      }),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
      cancelScheduledValues: vi.fn(),
    },
    connect: vi.fn(),
    disconnect: vi.fn(),
  });

  const ctx = {
    state: initialState as string,
    currentTime: 0,
    destination: { connect: vi.fn(), disconnect: vi.fn() },
    createGain: vi.fn(makeGain),
    createAnalyser: vi.fn(() => ({
      fftSize: 64,
      frequencyBinCount: 32,
      smoothingTimeConstant: 0.8,
      connect: vi.fn(),
      disconnect: vi.fn(),
      getByteFrequencyData: vi.fn(),
    })),
    createBuffer: vi.fn((channels: number, length: number, sampleRate: number) => ({
      numberOfChannels: channels,
      length,
      sampleRate,
      getChannelData: () => new Float32Array(length),
    })),
    createBufferSource: vi.fn(() => ({
      buffer: null,
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    })),
    createMediaElementSource: vi.fn(() => ({
      connect: vi.fn(),
      disconnect: vi.fn(),
    })),
    resume: vi.fn(async () => {
      ctx.state = 'running';
    }),
    suspend: vi.fn(async () => {
      ctx.state = 'suspended';
    }),
    close: vi.fn(async () => {
      ctx.state = 'closed';
    }),
  };
  return ctx;
}

function installMockAudio(playImpl?: () => Promise<void>) {
  const created: MockAudioEl[] = [];
  const AudioCtor = vi.fn(() => {
    const listeners: Record<string, Array<() => void>> = {};
    const el: MockAudioEl = {
      crossOrigin: '',
      loop: false,
      preload: '',
      volume: 1,
      muted: false,
      src: '',
      currentTime: 0,
      duration: 120,
      paused: true,
      play: vi.fn(async () => {
        if (playImpl) {
          await playImpl();
        }
        el.paused = false;
        el.emit('play');
      }),
      pause: vi.fn(() => {
        el.paused = true;
        el.emit('pause');
      }),
      removeAttribute: vi.fn(),
      load: vi.fn(),
      addEventListener: vi.fn((ev: string, fn: () => void) => {
        if (!listeners[ev]) listeners[ev] = [];
        listeners[ev].push(fn);
      }),
      removeEventListener: vi.fn(),
      emit: (ev: string) => {
        for (const fn of listeners[ev] ?? []) fn();
      },
    };
    created.push(el);
    return el;
  });
  vi.stubGlobal('Audio', AudioCtor);
  return created;
}

describe('AudioManager reliability & global unlock', () => {
  afterEach(() => {
    resetSharedUnlockedAudioContextForTests();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('syncs activeMediaElement.muted on mute/unmute, cancels scheduled ramps, clears userPaused, and resumes suspended context', async () => {
    const elements = installMockAudio();
    const ctx = createMockAudioContext('suspended');
    const mgr = new AudioManager(ctx as unknown as AudioContext);

    mgr.setMute(true);
    await mgr.loadAndPlay({
      trackId: 'test-mute',
      name: 'Mute Test',
      sourceUrl: 'https://example.com/audio/calm.mp3',
      defaultVolume: 0.75,
      loop: true,
      ambientType: 'audio_buffer',
    });

    const el = elements[0];
    expect(el.muted).toBe(true);
    expect(el.play).not.toHaveBeenCalled();

    // Unmute should clear mute, cancel ramps, resume context, and start playback
    mgr.setMute(false);
    await Promise.resolve();
    await Promise.resolve();

    expect(mgr.isMuted()).toBe(false);
    expect(el.muted).toBe(false);
    expect(ctx.resume).toHaveBeenCalled();
    expect(el.play).toHaveBeenCalled();
    const gainParam = mgr.masterGainNode?.gain as unknown as {
      cancelScheduledValues: ReturnType<typeof vi.fn>;
      setTargetAtTime: ReturnType<typeof vi.fn>;
    };
    expect(gainParam.cancelScheduledValues).toHaveBeenCalled();
    expect(gainParam.setTargetAtTime).toHaveBeenCalledWith(
      calculateLogarithmicGain(0.75),
      ctx.currentTime,
      0.05
    );

    // Muting again sets element.muted = true and ramps masterGain to 0
    mgr.setMute(true);
    expect(el.muted).toBe(true);
    expect(gainParam.setTargetAtTime).toHaveBeenCalledWith(0, ctx.currentTime, 0.05);

    mgr.dispose();
  });

  it('restores a non-zero volume when unmuting from volume 0', async () => {
    installMockAudio();
    const ctx = createMockAudioContext('running');
    const mgr = new AudioManager(ctx as unknown as AudioContext);

    await mgr.loadAndPlay({
      trackId: 'test-zero-vol',
      name: 'Zero Volume Test',
      sourceUrl: 'https://example.com/audio/calm.mp3',
      defaultVolume: 0.7,
      loop: true,
      ambientType: 'audio_buffer',
    });

    mgr.setVolume(0);
    expect(mgr.getVolume()).toBe(0);
    mgr.setMute(true);
    mgr.setMute(false);

    expect(mgr.getVolume()).toBeCloseTo(0.7, 3);
    mgr.dispose();
  });

  it('attempts immediate playback without 1600ms delay, surfaces NotAllowedError via isSuspended(), and clears it on resume()', async () => {
    let blockNext = true;
    const elements = installMockAudio(async () => {
      if (blockNext) {
        const err = new Error('Autoplay prevented');
        err.name = 'NotAllowedError';
        throw err;
      }
    });
    const ctx = createMockAudioContext('running');
    const mgr = new AudioManager(ctx as unknown as AudioContext);

    await mgr.loadAndPlay({
      trackId: 'test-immediate',
      name: 'Immediate Autoplay Test',
      sourceUrl: 'https://example.com/audio/calm.mp3',
      defaultVolume: 0.65,
      loop: true,
      ambientType: 'audio_buffer',
    });

    // Called immediately (no 1600ms deferred timer)
    expect(elements[0].play).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    await Promise.resolve();
    expect(mgr.isSuspended()).toBe(true);

    // Once allowed, resume() clears suspended flag and plays
    blockNext = false;
    await mgr.resume();
    await Promise.resolve();
    await Promise.resolve();
    expect(elements[0].play).toHaveBeenCalledTimes(2);
    expect(mgr.isSuspended()).toBe(false);

    mgr.dispose();
  });

  it('reuses the shared unlocked AudioContext across AudioManager mounts without closing it on dispose()', () => {
    const sharedCtx = createMockAudioContext('suspended');
    const AudioCtxMock = vi.fn(() => sharedCtx);
    const mockWin = new EventTarget() as Window & typeof globalThis;
    mockWin.AudioContext = AudioCtxMock as unknown as typeof AudioContext;
    vi.stubGlobal('window', mockWin);

    const unlocked = unlockGlobalAudio();
    expect(unlocked).toBe(sharedCtx);
    expect(sharedCtx.resume).toHaveBeenCalledTimes(1);
    expect(sharedCtx.createBuffer).toHaveBeenCalledWith(1, 1, 22050);

    const mgr1 = new AudioManager();
    expect(mgr1.getAudioContext()).toBe(sharedCtx);
    mgr1.dispose();
    expect(sharedCtx.close).not.toHaveBeenCalled();

    const mgr2 = new AudioManager();
    expect(mgr2.getAudioContext()).toBe(sharedCtx);
    mgr2.dispose();
    expect(sharedCtx.close).not.toHaveBeenCalled();
  });
});
