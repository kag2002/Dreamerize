import { midiToFrequency } from './PianoKeyboardLayout';

interface ActiveVoice {
  midi: number;
  stopAt: (when: number) => void;
  forceStop: () => void;
  gainNode: GainNode;
}

/**
 * Warm Felt-Piano WebAudio Synthesizer:
 * - Multi-partial harmonic voice (warm fundamental triangle + gently detuned 2nd & 3rd sine harmonics)
 * - Subtle bandpass-filtered felt-hammer attack transient scaled by velocity
 * - Dynamic lowpass BiquadFilter that blooms on attack and warms into soft felt decay
 * - Clean non-overlapping ADSR envelope (9ms attack, natural pitch-scaled decay, 0.48s release)
 * - Procedural stereo concert-hall Convolution Reverb + DynamicsCompressor safety limiter
 * - Strict autoplay-safe AudioContext lifecycle (never stacks dead oscillators while suspended)
 */
export class WarmPianoSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private hammerNoiseBuffer: AudioBuffer | null = null;

  private readonly activeVoices = new Map<number, ActiveVoice[]>();
  private volume = 0.78;
  private muted = false;
  private disposed = false;

  /**
   * Synchronously creates and resumes AudioContext inside a user gesture (click / tap / keydown).
   * Plays a 1-sample silent warmup buffer so Safari / iframe autoplay gates unlock reliably.
   */
  unlock(): boolean {
    const ctx = this.ensureContext(true);
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    try {
      const silentBuf = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = silentBuf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Ignore if AudioContext is restricted
    }
    return ctx.state === 'running';
  }

  /** Returns true when WebAudio is actively running and audible. */
  isRunning(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  private ensureContext(fromUserGesture = false): AudioContext | null {
    if (this.disposed || typeof window === 'undefined') return null;
    if (this.ctx) {
      if (fromUserGesture && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-10, ctx.currentTime);
      compressor.knee.setValueAtTime(16, ctx.currentTime);
      compressor.ratio.setValueAtTime(4.0, ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, ctx.currentTime);
      compressor.release.setValueAtTime(0.16, ctx.currentTime);

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(this.muted ? 0 : this.volume * 1.45, ctx.currentTime);

      const dryGain = ctx.createGain();
      dryGain.gain.setValueAtTime(0.95, ctx.currentTime);

      const wetGain = ctx.createGain();
      wetGain.gain.setValueAtTime(0.42, ctx.currentTime);

      const convolver = ctx.createConvolver();
      convolver.buffer = this.createConcertHallImpulse(ctx, 2.3, 2.7);

      // Routing: voices -> dryGain + convolver -> wetGain -> compressor -> masterGain -> destination
      dryGain.connect(compressor);
      convolver.connect(wetGain);
      wetGain.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      this.compressor = compressor;
      this.masterGain = masterGain;
      this.dryGain = dryGain;
      this.wetGain = wetGain;
      this.convolver = convolver;
      this.hammerNoiseBuffer = this.createHammerNoiseBuffer(ctx);

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      return ctx;
    } catch {
      return null;
    }
  }

  /**
   * Procedurally synthesizes a warm, lush concert-hall stereo impulse response
   * with subtle early reflections and exponentially decaying low-passed diffuse tail.
   */
  private createConcertHallImpulse(
    ctx: AudioContext,
    durationSec: number,
    decayPower: number,
  ): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lpState = 0;
      let seed = ch === 0 ? 133791 : 982451;

      for (let i = 0; i < length; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const white = (seed / 0xffffffff) * 2 - 1;

        const t = i / length;
        const env = Math.pow(1 - t, decayPower);
        const cutoffAlpha = 0.26 * (1 - t * 0.65) + 0.04;
        lpState += cutoffAlpha * (white - lpState);

        let early = 0;
        const ms = (i / sampleRate) * 1000;
        if (Math.abs(ms - 18) < 0.35) early += 0.35 * (ch === 0 ? 1 : -0.7);
        if (Math.abs(ms - 34) < 0.35) early += 0.24 * (ch === 1 ? 1 : -0.8);
        if (Math.abs(ms - 56) < 0.35) early += 0.16;

        data[i] = (lpState * env * 0.72 + early) * 0.68;
      }
    }
    return buffer;
  }

  private createHammerNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * 0.04));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 424242;
    for (let i = 0; i < length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const white = (seed / 0xffffffff) * 2 - 1;
      const env = Math.pow(1 - i / length, 2.5);
      data[i] = white * env;
    }
    return buffer;
  }

  /**
   * Triggers a warm felt-piano note.
   * @param midi MIDI note 21..108
   * @param velocity 0.1..1.0
   * @param durationSec Optional automatic release duration (for sequenced playback)
   * @param retryOnResume When true (explicit user gesture), fires once AudioContext finishes resuming
   */
  noteOn(midi: number, velocity = 0.78, durationSec?: number, retryOnResume = false): void {
    if (this.disposed || this.muted) return;
    const ctx = this.ensureContext(retryOnResume);
    if (!ctx || !this.dryGain || !this.convolver) return;

    // CRITICAL: Never schedule oscillators while AudioContext is suspended (ctx.currentTime stays frozen at 0)
    if (ctx.state !== 'running') {
      if (retryOnResume && ctx.state === 'suspended') {
        void ctx
          .resume()
          .then(() => {
            if (!this.disposed && !this.muted && this.ctx === ctx && ctx.state === 'running') {
              this.noteOn(midi, velocity, durationSec, false);
            }
          })
          .catch(() => {});
      }
      return;
    }

    const now = ctx.currentTime;
    const clampedVel = Math.min(1, Math.max(0.08, velocity));
    const freq = midiToFrequency(midi);

    // Keep voice count per key bounded so rapid arpeggios stay crystal clear
    const existing = this.activeVoices.get(midi);
    if (existing && existing.length >= 2) {
      const oldest = existing.shift();
      oldest?.stopAt(now + 0.02);
    }

    // Pitch-dependent natural string decay: bass rings warmly, treble sparkles & fades faster
    const pitchNorm = Math.min(1, Math.max(0, (midi - 21) / 87));
    const naturalDecay = 4.2 - pitchNorm * 2.4;
    const peakGain = (0.28 + 0.36 * Math.pow(clampedVel, 1.15)) * (1.12 - pitchNorm * 0.24);

    // Subtle stereo panning from bass (left) to treble (right)
    const pan = (pitchNorm - 0.5) * 0.68;
    const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime(pan, now);
    }

    // Dynamic warm felt lowpass filter
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const openCutoff = Math.min(9600, Math.max(950, freq * (3.2 + clampedVel * 5.6)));
    const warmCutoff = Math.min(3400, Math.max(520, freq * 2.35));
    filter.frequency.setValueAtTime(openCutoff, now);
    filter.frequency.exponentialRampToValueAtTime(warmCutoff, now + 0.42 + (1 - pitchNorm) * 0.65);
    filter.Q.setValueAtTime(0.8, now);

    // Main ADSR envelope gain (clean non-overlapping ramps for both sequenced & live notes)
    const envGain = ctx.createGain();
    const attackEnd = now + 0.009;
    envGain.gain.setValueAtTime(0.0001, now);
    envGain.gain.linearRampToValueAtTime(peakGain, attackEnd);

    let scheduledEndTime: number;
    const releaseSec = 0.48;

    if (durationSec !== undefined && Number.isFinite(durationSec)) {
      const holdDur = Math.max(0.08, durationSec);
      const decayTargetTime = now + holdDur;
      const decayRatio = Math.exp(-holdDur / Math.max(0.7, naturalDecay * 0.65));
      const sustainLevel = Math.max(0.002, peakGain * Math.max(0.22, decayRatio));
      envGain.gain.exponentialRampToValueAtTime(sustainLevel, decayTargetTime);
      envGain.gain.exponentialRampToValueAtTime(0.0001, decayTargetTime + releaseSec);
      scheduledEndTime = decayTargetTime + releaseSec + 0.04;
    } else {
      envGain.gain.exponentialRampToValueAtTime(
        Math.max(0.001, peakGain * 0.46),
        now + Math.min(0.75, naturalDecay * 0.35),
      );
      envGain.gain.exponentialRampToValueAtTime(0.0001, now + naturalDecay);
      scheduledEndTime = now + naturalDecay + 0.08;
    }

    // 3 Harmonic Partials (warm fundamental + subtly detuned 2nd & 3rd overtones)
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);
    osc2.detune.setValueAtTime(1.6, now);

    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, now);
    osc3.detune.setValueAtTime(-2.0, now);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.74, now);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.28 * (0.65 + 0.35 * clampedVel), now);

    const g3 = ctx.createGain();
    g3.gain.setValueAtTime(0.11 * clampedVel * (1 - pitchNorm * 0.4), now);

    osc1.connect(g1).connect(filter);
    osc2.connect(g2).connect(filter);
    osc3.connect(g3).connect(filter);

    // Subtle felt hammer thump transient
    let hammerSource: AudioBufferSourceNode | null = null;
    if (this.hammerNoiseBuffer) {
      hammerSource = ctx.createBufferSource();
      hammerSource.buffer = this.hammerNoiseBuffer;
      const hammerFilter = ctx.createBiquadFilter();
      hammerFilter.type = 'bandpass';
      hammerFilter.frequency.setValueAtTime(Math.min(3600, 720 + freq * 1.15), now);
      hammerFilter.Q.setValueAtTime(1.3, now);
      const hammerGain = ctx.createGain();
      hammerGain.gain.setValueAtTime(0.055 * clampedVel, now);
      hammerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
      hammerSource.connect(hammerFilter).connect(hammerGain).connect(filter);
      hammerSource.start(now);
    }

    filter.connect(envGain);
    if (panner) {
      envGain.connect(panner);
      panner.connect(this.dryGain);
      panner.connect(this.convolver);
    } else {
      envGain.connect(this.dryGain);
      envGain.connect(this.convolver);
    }

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);

    let stopped = false;
    const cleanup = () => {
      try {
        osc1.disconnect();
        osc2.disconnect();
        osc3.disconnect();
        filter.disconnect();
        envGain.disconnect();
        panner?.disconnect();
      } catch {
        // Already disconnected
      }
      const list = this.activeVoices.get(midi);
      if (list) {
        const idx = list.indexOf(voice);
        if (idx !== -1) list.splice(idx, 1);
        if (list.length === 0) this.activeVoices.delete(midi);
      }
    };

    const stopAt = (when: number) => {
      if (stopped || !this.ctx) return;
      stopped = true;
      const startTime = Math.max(this.ctx.currentTime, when);
      try {
        const param = envGain.gain as AudioParam & {
          cancelAndHoldAtTime?: (cancelTime: number) => AudioParam;
        };
        if (typeof param.cancelAndHoldAtTime === 'function') {
          param.cancelAndHoldAtTime(startTime);
        } else {
          param.cancelScheduledValues(startTime);
          param.setValueAtTime(Math.max(0.0002, param.value), startTime);
        }
        param.exponentialRampToValueAtTime(0.0001, startTime + releaseSec);
        const endTime = startTime + releaseSec + 0.04;
        osc1.stop(endTime);
        osc2.stop(endTime);
        osc3.stop(endTime);
        osc1.onended = cleanup;
      } catch {
        cleanup();
      }
    };

    const forceStop = () => {
      if (stopped) return;
      stopped = true;
      try {
        osc1.stop();
        osc2.stop();
        osc3.stop();
        hammerSource?.stop();
      } catch {
        // Ignore already stopped
      }
      cleanup();
    };

    const voice: ActiveVoice = {
      midi,
      stopAt,
      forceStop,
      gainNode: envGain,
    };

    const list = this.activeVoices.get(midi) ?? [];
    list.push(voice);
    this.activeVoices.set(midi, list);

    osc1.stop(scheduledEndTime);
    osc2.stop(scheduledEndTime);
    osc3.stop(scheduledEndTime);
    osc1.onended = cleanup;
  }

  noteOff(midi: number): void {
    const list = this.activeVoices.get(midi);
    if (!list || !this.ctx) return;
    const now = this.ctx.currentTime;
    for (const voice of [...list]) {
      voice.stopAt(now);
    }
  }

  setVolume(vol: number): void {
    this.volume = Math.min(1, Math.max(0, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume * 1.45,
        this.ctx.currentTime,
        0.025,
      );
    }
  }

  getVolume(): number {
    return this.volume;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume * 1.45,
        this.ctx.currentTime,
        0.02,
      );
    }
    if (muted) {
      this.stopAll();
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  stopAll(): void {
    const now = this.ctx?.currentTime ?? 0;
    for (const list of this.activeVoices.values()) {
      for (const voice of [...list]) {
        if (this.ctx && this.ctx.state === 'running') {
          voice.stopAt(now);
        } else {
          voice.forceStop();
        }
      }
    }
    this.activeVoices.clear();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const list of this.activeVoices.values()) {
      for (const voice of [...list]) {
        voice.forceStop();
      }
    }
    this.activeVoices.clear();
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      this.masterGain = null;
      this.dryGain = null;
      this.wetGain = null;
      this.convolver = null;
      this.compressor = null;
      this.hammerNoiseBuffer = null;
      void ctx.close().catch(() => {});
    }
  }
}
