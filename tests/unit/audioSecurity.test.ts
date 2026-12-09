import { describe, it, expect, vi, afterEach } from 'vitest';
import { AudioManager } from '../../src/client/scene/audio/AudioManager';

describe('AudioManager Security & Resource Bounds (Round 52)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects encoded path traversal, backslashes, control chars, and unsafe schemes in isSafeAudioSourceUrl()', () => {
    const mgr = new AudioManager();

    expect(mgr.isSafeAudioSourceUrl('/audio/vietnam-flute.mp3')).toBe(true);
    expect(mgr.isSafeAudioSourceUrl('https://cdn.dreamerize.app/audio/ambient.ogg')).toBe(true);
    expect(mgr.isSafeAudioSourceUrl('blob:https://dreamerize.app/1234-5678')).toBe(true);

    expect(mgr.isSafeAudioSourceUrl('/audio/../secret.mp3')).toBe(false);
    expect(mgr.isSafeAudioSourceUrl('/audio/%2e%2e/secret.mp3')).toBe(false);
    expect(mgr.isSafeAudioSourceUrl('/audio/%252e%252e/secret.mp3')).toBe(false);
    expect(mgr.isSafeAudioSourceUrl('/audio/%5cetc%5cpasswd')).toBe(false);
    expect(mgr.isSafeAudioSourceUrl('//evil.example/track.mp3')).toBe(false);
    expect(mgr.isSafeAudioSourceUrl('/%2fevil.example/track.mp3')).toBe(false);
    expect(mgr.isSafeAudioSourceUrl('https://user:secret@cdn.dreamerize.app/audio/a.mp3')).toBe(false);
    expect(mgr.isSafeAudioSourceUrl('javascript:alert(1)')).toBe(false);
    expect(mgr.isSafeAudioSourceUrl('data:audio/mp3;base64,AAA')).toBe(false);
    expect(mgr.isSafeAudioSourceUrl('/audio/track.mp3\r\nX-Injected: 1')).toBe(false);

    mgr.dispose();
  });

  it('aborts in-flight audio buffer fetch cleanly when dispose() is called and uses same-origin credentials', async () => {
    let capturedSignal: AbortSignal | undefined;
    let capturedCredentials: RequestCredentials | undefined;
    vi.spyOn(globalThis, 'fetch').mockImplementation((_url, init) => {
      capturedSignal = init?.signal ?? undefined;
      capturedCredentials = init?.credentials;
      return new Promise<Response>(() => {
        // stays pending until aborted
      });
    });

    const mgr = new AudioManager();
    const fakeCtx = {
      state: 'running',
      currentTime: 0,
      createGain: () => ({
        gain: { value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn() },
        connect: vi.fn(),
        disconnect: vi.fn()
      }),
      createAnalyser: () => ({
        fftSize: 64,
        frequencyBinCount: 32,
        connect: vi.fn(),
        disconnect: vi.fn(),
        getByteFrequencyData: vi.fn()
      }),
      close: vi.fn().mockResolvedValue(undefined)
    };
    (mgr as any).ctx = fakeCtx;
    (mgr as any).sourceGain = fakeCtx.createGain();
    (mgr as any).masterGain = fakeCtx.createGain();

    const loadPromise = (mgr as any).loadBufferAndPlay('/audio/test-ambient.ogg', true, 0);
    expect(capturedSignal).toBeDefined();
    expect(capturedCredentials).toBe('same-origin');
    expect(capturedSignal!.aborted).toBe(false);

    mgr.dispose();
    expect(capturedSignal!.aborted).toBe(true);
    void loadPromise;
  });
});
