import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioManager } from '../../src/client/scene/audio/AudioManager';

interface MockAudioElement {
  crossOrigin: string;
  loop: boolean;
  preload: string;
  volume: number;
  src: string;
  currentTime: number;
  duration: number;
  paused: boolean;
  listeners: Record<string, Array<() => void>>;
  play: ReturnType<typeof vi.fn>;
  pause: ReturnType<typeof vi.fn>;
  removeAttribute: ReturnType<typeof vi.fn>;
  load: ReturnType<typeof vi.fn>;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
  emit: (event: string) => void;
}

function createMockAudioContext() {
  const makeGain = () => ({
    gain: {
      value: 1,
      setValueAtTime: vi.fn(),
      setTargetAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
      cancelScheduledValues: vi.fn(),
    },
    connect: vi.fn(),
    disconnect: vi.fn(),
  });
  return {
    state: 'running',
    currentTime: 0,
    createGain: vi.fn(makeGain),
    createAnalyser: vi.fn(() => ({
      fftSize: 64,
      frequencyBinCount: 32,
      smoothingTimeConstant: 0.8,
      connect: vi.fn(),
      disconnect: vi.fn(),
      getByteFrequencyData: vi.fn(),
    })),
    createMediaElementSource: vi.fn(() => ({
      connect: vi.fn(),
      disconnect: vi.fn(),
    })),
    resume: vi.fn(async () => {}),
    suspend: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
  };
}

function installMockAudioElements() {
  const created: MockAudioElement[] = [];
  const AudioCtor = vi.fn(() => {
    const listeners: Record<string, Array<() => void>> = {};
    const el: MockAudioElement = {
      crossOrigin: '',
      loop: false,
      preload: '',
      volume: 1,
      src: '',
      currentTime: 0,
      duration: 180,
      paused: true,
      listeners,
      play: vi.fn(async () => {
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

describe('AudioManager full music player controls', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const tracks = [
    '/music/world/track_a.m4a',
    '/music/world/track_b.m4a',
    '/music/world/track_c.m4a',
  ];

  it('supports play/pause, seekTo, getPlaybackProgress, playlist listing, and playTrackByIndex', async () => {
    const elements = installMockAudioElements();
    const ctx = createMockAudioContext() as unknown as AudioContext;
    const mgr = new AudioManager(ctx);

    await mgr.loadAndPlay({
      trackId: 'test-playlist',
      name: 'Test',
      sourceUrl: tracks[0],
      playlist: tracks,
      shuffle: false,
      defaultVolume: 0.7,
      loop: true,
      ambientType: 'audio_buffer',
    });

    const el = elements[0];
    expect(mgr.getPlaylist()).toHaveLength(3);
    expect(mgr.getCurrentTrack()?.index).toBe(0);
    expect(mgr.getCurrentTrack()?.total).toBe(3);

    // Pause and resume
    expect(mgr.isPaused()).toBe(false);
    await mgr.togglePlayPause();
    expect(mgr.isPaused()).toBe(true);
    expect(el.pause).toHaveBeenCalledTimes(1);

    await mgr.togglePlayPause();
    expect(mgr.isPaused()).toBe(false);

    // Seek clamped within track duration
    mgr.seekTo(45);
    expect(el.currentTime).toBe(45);
    expect(mgr.getPlaybackProgress().currentTime).toBe(45);
    expect(mgr.getPlaybackProgress().duration).toBe(180);

    mgr.seekTo(999);
    expect(el.currentTime).toBeLessThan(180);

    // Jump directly to index 2
    await mgr.playTrackByIndex(2);
    expect(mgr.getActiveTrackUrl()).toBe(tracks[2]);
    expect(mgr.getCurrentTrack()?.index).toBe(2);

    mgr.dispose();
  });

  it('rewinds on skipToPrevTrack when > 3s and navigates history when <= 3s', async () => {
    const elements = installMockAudioElements();
    const ctx = createMockAudioContext() as unknown as AudioContext;
    const mgr = new AudioManager(ctx);

    await mgr.loadAndPlay({
      trackId: 'test-prev',
      name: 'Prev Test',
      sourceUrl: tracks[0],
      playlist: tracks,
      shuffle: false,
      defaultVolume: 0.7,
      loop: true,
      ambientType: 'audio_buffer',
    });

    await mgr.skipToNextTrack();
    expect(mgr.getActiveTrackUrl()).toBe(tracks[1]);

    // > 3s should rewind current track to 0
    elements[1].currentTime = 12;
    await mgr.skipToPrevTrack();
    expect(mgr.getActiveTrackUrl()).toBe(tracks[1]);
    expect(elements[1].currentTime).toBe(0);

    // <= 3s should step back to track A from history
    elements[1].currentTime = 1;
    await mgr.skipToPrevTrack();
    expect(mgr.getActiveTrackUrl()).toBe(tracks[0]);

    mgr.dispose();
  });

  it('cycles repeat modes (all -> one -> off -> all), toggles shuffle, and repeats active track on one', async () => {
    const elements = installMockAudioElements();
    const ctx = createMockAudioContext() as unknown as AudioContext;
    const mgr = new AudioManager(ctx);

    await mgr.loadAndPlay({
      trackId: 'test-repeat',
      name: 'Repeat Test',
      sourceUrl: tracks[0],
      playlist: tracks,
      shuffle: false,
      defaultVolume: 0.7,
      loop: true,
      ambientType: 'audio_buffer',
    });

    expect(mgr.getRepeatMode()).toBe('all');
    expect(mgr.isShuffleEnabled()).toBe(false);

    mgr.setShuffle(true);
    expect(mgr.isShuffleEnabled()).toBe(true);

    expect(mgr.cycleRepeatMode()).toBe('one');
    expect(elements[0].loop).toBe(true);

    // Ended in repeat=one stays on the same track
    elements[0].currentTime = 180;
    elements[0].paused = true;
    elements[0].emit('ended');
    expect(mgr.getActiveTrackUrl()).toBe(tracks[0]);
    expect(elements[0].currentTime).toBe(0);

    expect(mgr.cycleRepeatMode()).toBe('off');
    expect(mgr.isLooping).toBe(false);
    expect(elements[0].loop).toBe(false);

    expect(mgr.cycleRepeatMode()).toBe('all');
    expect(mgr.isLooping).toBe(true);

    mgr.dispose();
  });
});
