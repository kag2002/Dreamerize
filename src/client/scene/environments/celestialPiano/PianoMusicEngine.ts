import type { NoteEvent, PianoTrackConfig } from './pianoTracksConfig';
import { MIDI_MAX, MIDI_MIN, midiToFrequency } from './PianoKeyboardLayout';

export interface MusicEnergySnapshot {
  bass: number;
  mid: number;
  treble: number;
  climax: number;
  notesPerSec: number;
}

export interface EngineTickResult {
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  /** Newly struck notes on this frame (trigger synth, water ripples, impact sparks) */
  triggeredNotes: NoteEvent[];
  /** Notes currently held down at currentTime */
  activeNotes: NoteEvent[];
  /** Notes visible in the falling sky window [currentTime - maxDur, currentTime + lookaheadSec] */
  visibleNotes: NoteEvent[];
  energy: MusicEnergySnapshot;
}

/**
 * Lightweight zero-dependency Standard MIDI File (SMF Format 0 & 1) Parser.
 * Accurately converts variable-length MIDI ticks to exact seconds using full SetTempo maps,
 * pairs NoteOn / NoteOff events, and separates Left / Right hands by track or Middle C (MIDI 60).
 */
export function parseStandardMidiFile(buffer: ArrayBuffer): NoteEvent[] {
  const view = new DataView(buffer);
  const len = view.byteLength;
  if (len < 14) return [];

  const readStr = (offset: number, count: number) => {
    let s = '';
    for (let i = 0; i < count && offset + i < len; i++) {
      s += String.fromCharCode(view.getUint8(offset + i));
    }
    return s;
  };

  if (readStr(0, 4) !== 'MThd') return [];
  const headerLen = view.getUint32(4);
  const numTracks = view.getUint16(10);
  const division = view.getUint16(12);
  // SMPTE negative division fallback -> 480 ticks/quarter
  const ticksPerQuarter = (division & 0x8000) === 0 ? Math.max(1, division) : 480;

  interface RawTickEvent {
    tick: number;
    type: 'on' | 'off' | 'tempo';
    midi?: number;
    velocity?: number;
    trackIndex: number;
    tempoUs?: number;
  }

  const rawEvents: RawTickEvent[] = [];
  let pos = 8 + headerLen;

  for (let trackIdx = 0; trackIdx < numTracks && pos + 8 <= len; trackIdx++) {
    const chunkId = readStr(pos, 4);
    const chunkLen = view.getUint32(pos + 4);
    pos += 8;
    const trackEnd = Math.min(len, pos + chunkLen);
    if (chunkId !== 'MTrk') {
      pos = trackEnd;
      continue;
    }

    let absTick = 0;
    let runningStatus = 0;

    const readVLQ = (): number => {
      let value = 0;
      while (pos < trackEnd) {
        const byte = view.getUint8(pos++);
        value = (value << 7) | (byte & 0x7f);
        if ((byte & 0x80) === 0) break;
      }
      return value;
    };

    while (pos < trackEnd) {
      absTick += readVLQ();
      if (pos >= trackEnd) break;

      let status = view.getUint8(pos);
      if (status < 0x80) {
        status = runningStatus;
      } else {
        pos++;
        if (status < 0xf0) runningStatus = status;
      }

      if (status === 0xff) {
        // Meta event
        if (pos >= trackEnd) break;
        const metaType = view.getUint8(pos++);
        const metaLen = readVLQ();
        if (metaType === 0x51 && metaLen === 3 && pos + 3 <= trackEnd) {
          const usPerQuarter =
            (view.getUint8(pos) << 16) |
            (view.getUint8(pos + 1) << 8) |
            view.getUint8(pos + 2);
          rawEvents.push({ tick: absTick, type: 'tempo', trackIndex: trackIdx, tempoUs: usPerQuarter });
        }
        pos = Math.min(trackEnd, pos + metaLen);
      } else if (status === 0xf0 || status === 0xf7) {
        // SysEx
        const sysLen = readVLQ();
        pos = Math.min(trackEnd, pos + sysLen);
      } else {
        const cmd = status & 0xf0;
        if (cmd === 0x80 || cmd === 0x90) {
          if (pos + 2 > trackEnd) break;
          const midi = view.getUint8(pos++);
          const vel = view.getUint8(pos++);
          const isNoteOn = cmd === 0x90 && vel > 0;
          rawEvents.push({
            tick: absTick,
            type: isNoteOn ? 'on' : 'off',
            midi,
            velocity: vel / 127,
            trackIndex: trackIdx,
          });
        } else if (cmd === 0xa0 || cmd === 0xb0 || cmd === 0xe0) {
          pos = Math.min(trackEnd, pos + 2);
        } else if (cmd === 0xc0 || cmd === 0xd0) {
          pos = Math.min(trackEnd, pos + 1);
        } else {
          break;
        }
      }
    }
    pos = trackEnd;
  }

  // Build exact tempo map sorted by tick
  const tempoPoints = rawEvents
    .filter((e) => e.type === 'tempo' && e.tempoUs)
    .sort((a, b) => a.tick - b.tick);

  interface TempoSegment {
    tick: number;
    timeSec: number;
    usPerQuarter: number;
  }

  const segments: TempoSegment[] = [{ tick: 0, timeSec: 0, usPerQuarter: 500000 }]; // 120 BPM default
  for (const tp of tempoPoints) {
    const prev = segments[segments.length - 1];
    const dtSec = ((tp.tick - prev.tick) / ticksPerQuarter) * (prev.usPerQuarter / 1_000_000);
    if (tp.tick === prev.tick) {
      prev.usPerQuarter = tp.tempoUs!;
    } else {
      segments.push({
        tick: tp.tick,
        timeSec: prev.timeSec + dtSec,
        usPerQuarter: tp.tempoUs!,
      });
    }
  }

  const tickToSeconds = (tick: number): number => {
    let seg = segments[0];
    for (let i = 1; i < segments.length; i++) {
      if (segments[i].tick <= tick) seg = segments[i];
      else break;
    }
    return seg.timeSec + ((tick - seg.tick) / ticksPerQuarter) * (seg.usPerQuarter / 1_000_000);
  };

  // Match NoteOn -> NoteOff per (trackIndex, midi)
  const noteEvents: NoteEvent[] = [];
  const activeStacks = new Map<string, Array<{ time: number; velocity: number; trackIndex: number }>>();
  const noteRaw = rawEvents
    .filter((e) => e.type === 'on' || e.type === 'off')
    .sort((a, b) => a.tick - b.tick || (a.type === 'off' ? -1 : 1));

  // Detect if multi-track piano (2+ tracks containing notes) for smart hand split
  const noteTracks = new Set<number>();
  for (const ev of noteRaw) {
    if (ev.type === 'on') noteTracks.add(ev.trackIndex);
  }
  const orderedTracks = [...noteTracks].sort((a, b) => a - b);

  // Add gentle 1.0s lead-in so first falling notes glide down from the sky cleanly
  const leadInSec = 1.0;

  for (const ev of noteRaw) {
    const midi = ev.midi ?? 60;
    if (midi < MIDI_MIN || midi > MIDI_MAX) continue;
    const key = `${ev.trackIndex}:${midi}`;
    const sec = tickToSeconds(ev.tick) + leadInSec;

    if (ev.type === 'on') {
      const stack = activeStacks.get(key) ?? [];
      stack.push({ time: sec, velocity: Math.max(0.15, ev.velocity ?? 0.75), trackIndex: ev.trackIndex });
      activeStacks.set(key, stack);
    } else {
      const stack = activeStacks.get(key);
      if (stack && stack.length > 0) {
        const start = stack.shift()!;
        const dur = Math.max(0.08, Math.min(8.0, sec - start.time));
        let hand: 'left' | 'right' = midi < 60 ? 'left' : 'right';
        if (orderedTracks.length === 2) {
          hand = start.trackIndex === orderedTracks[0] ? 'right' : 'left';
        }
        noteEvents.push({
          midi,
          time: start.time,
          duration: dur,
          velocity: start.velocity,
          hand,
        });
      }
    }
  }

  return noteEvents.sort((a, b) => a.time - b.time || a.midi - b.midi);
}

/**
 * Zero-Drift Piano Music Engine:
 * - Single authoritative clock (`audioElement.currentTime` for MP3 or monotonic play clock for MIDI/embedded)
 * - O(k) Sliding Window Pointer (never scans all notes per frame)
 * - Full SMF Format 0 & 1 MIDI parser + JSON notes loader + MP3 WebAudio FFT Fallback (`fftSize=4096`)
 * - Real-time Bass / Mid / Treble / Climax energy estimator for 360° audio-reactive architecture
 */
export class PianoMusicEngine {
  private track: PianoTrackConfig | null = null;
  private notes: NoteEvent[] = [];
  private duration = 0;

  private isPlaying = false;
  private currentTime = 0;
  private playbackRate = 1.0;
  private lookaheadSec = 4.2;

  // Sliding window pointers for O(k) per-frame performance
  private triggerPtr = 0;
  private visibleStartPtr = 0;

  // Optional external MP3/OGG playback + WebAudio FFT fallback
  private audioEl: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private fftMode = false;
  private fftData: Float32Array<ArrayBuffer> | null = null;
  private prevFftMag: Float32Array | null = null;
  private readonly fftCooldowns = new Float32Array(88);

  // Smoothed audio-visual energy bands
  private energy: MusicEnergySnapshot = {
    bass: 0,
    mid: 0,
    treble: 0,
    climax: 0,
    notesPerSec: 0,
  };
  private recentTriggerTimes: number[] = [];

  // Reusable per-frame arrays (minimizes GC pressure)
  private readonly triggeredBuf: NoteEvent[] = [];
  private readonly activeBuf: NoteEvent[] = [];
  private readonly visibleBuf: NoteEvent[] = [];

  private volume = 0.72;
  private muted = false;

  async loadTrack(track: PianoTrackConfig): Promise<void> {
    this.stopAudioElement();
    this.track = track;
    this.notes = [];
    this.fftMode = false;
    this.currentTime = 0;
    this.triggerPtr = 0;
    this.visibleStartPtr = 0;
    this.isPlaying = false;
    this.recentTriggerTimes = [];

    // 1. Load note events: JSON -> MIDI -> embeddedNotes
    if (track.notesJsonUrl) {
      try {
        const res = await fetch(track.notesJsonUrl);
        if (res.ok) {
          const parsed = (await res.json()) as NoteEvent[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            this.notes = [...parsed].sort((a, b) => a.time - b.time || a.midi - b.midi);
          }
        }
      } catch {
        // Fallback below
      }
    }

    if (this.notes.length === 0 && track.midiUrl) {
      try {
        const res = await fetch(track.midiUrl);
        if (res.ok) {
          const buf = await res.arrayBuffer();
          this.notes = parseStandardMidiFile(buf);
        }
      } catch {
        // Fallback below
      }
    }

    if (this.notes.length === 0 && track.embeddedNotes && track.embeddedNotes.length > 0) {
      this.notes = [...track.embeddedNotes].sort((a, b) => a.time - b.time || a.midi - b.midi);
    }

    // 2. Optional external audioUrl (.mp3/.ogg) - if no note data exists, activate FFT fallback
    if (track.audioUrl && typeof Audio !== 'undefined') {
      this.setupAudioElement(track.audioUrl, this.notes.length === 0);
    }

    // Compute track duration
    let maxEnd = 0;
    for (let i = 0; i < this.notes.length; i++) {
      const end = this.notes[i].time + this.notes[i].duration;
      if (end > maxEnd) maxEnd = end;
    }
    this.duration = maxEnd > 0 ? maxEnd + 2.0 : 30.0;
  }

  /**
   * Loads a user-uploaded local `.mid` or `.mp3`/`.ogg` File directly in the browser.
   */
  async loadLocalFile(file: File): Promise<PianoTrackConfig> {
    const lower = file.name.toLowerCase();
    const baseTitle = file.name.replace(/\.[^/.]+$/, '');

    if (lower.endsWith('.mid') || lower.endsWith('.midi')) {
      const buf = await file.arrayBuffer();
      const parsed = parseStandardMidiFile(buf);
      const customTrack: PianoTrackConfig = {
        id: `local-midi-${Date.now()}`,
        title: baseTitle,
        composer: 'MIDI tải lên',
        subtitleVi: `${parsed.length} nốt nhạc từ file MIDI cục bộ`,
        mood: 'moonlight',
        bpm: 100,
        embeddedNotes: parsed,
      };
      await this.loadTrack(customTrack);
      return customTrack;
    }

    // Audio file (.mp3 / .ogg / .wav) -> FFT fallback mode
    const objectUrl = URL.createObjectURL(file);
    const customTrack: PianoTrackConfig = {
      id: `local-audio-${Date.now()}`,
      title: baseTitle,
      composer: 'Audio FFT Analyzer',
      subtitleVi: 'Tự động phân tích phổ FFT 4096 sang 88 phím đàn',
      mood: 'aurora',
      bpm: 100,
      audioUrl: objectUrl,
    };
    await this.loadTrack(customTrack);
    return customTrack;
  }

  private setupAudioElement(url: string, enableFftFallback: boolean): void {
    const audio = new Audio(url);
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audio.volume = this.muted ? 0 : this.volume;
    audio.playbackRate = this.playbackRate;
    audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        this.duration = Math.max(this.duration, audio.duration);
      }
    });
    this.audioEl = audio;
    this.fftMode = enableFftFallback;

    if (enableFftFallback && typeof window !== 'undefined') {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.audioCtx = new AudioCtx();
          this.analyser = this.audioCtx.createAnalyser();
          this.analyser.fftSize = 4096;
          this.analyser.smoothingTimeConstant = 0.65;
          this.mediaSource = this.audioCtx.createMediaElementSource(audio);
          this.mediaSource.connect(this.analyser);
          this.analyser.connect(this.audioCtx.destination);
          this.fftData = new Float32Array(new ArrayBuffer(this.analyser.frequencyBinCount * 4));
          this.prevFftMag = new Float32Array(88);
          this.fftCooldowns.fill(0);
        }
      } catch {
        this.fftMode = false;
      }
    }
  }

  private stopAudioElement(): void {
    if (this.audioEl) {
      const src = this.audioEl.src;
      this.audioEl.pause();
      this.audioEl.src = '';
      if (src.startsWith('blob:')) {
        URL.revokeObjectURL(src);
      }
      this.audioEl = null;
    }
    if (this.mediaSource) {
      try {
        this.mediaSource.disconnect();
      } catch {
        // Ignore
      }
      this.mediaSource = null;
    }
    if (this.analyser) {
      try {
        this.analyser.disconnect();
      } catch {
        // Ignore
      }
      this.analyser = null;
    }
    if (this.audioCtx) {
      const ctx = this.audioCtx;
      this.audioCtx = null;
      void ctx.close().catch(() => {});
    }
    this.fftData = null;
    this.prevFftMag = null;
  }

  hasExternalAudio(): boolean {
    return this.audioEl !== null;
  }

  play(): void {
    if (this.currentTime >= this.duration - 0.15) {
      this.seek(0);
    }
    this.isPlaying = true;
    if (this.audioEl) {
      if (this.audioCtx?.state === 'suspended') {
        void this.audioCtx.resume().catch(() => {});
      }
      this.audioEl.playbackRate = this.playbackRate;
      void this.audioEl.play().catch(() => {});
    }
  }

  pause(): void {
    this.isPlaying = false;
    if (this.audioEl) {
      this.audioEl.pause();
    }
  }

  togglePlay(): boolean {
    if (this.isPlaying) this.pause();
    else this.play();
    return this.isPlaying;
  }

  seek(timeSec: number): void {
    const clamped = Math.max(0, Math.min(this.duration, timeSec));
    this.currentTime = clamped;
    if (this.audioEl) {
      this.audioEl.currentTime = clamped;
    }
    this.resetPointersForTime(clamped);
    this.recentTriggerTimes = [];
  }

  setPlaybackRate(rate: number): void {
    this.playbackRate = Math.max(0.5, Math.min(1.5, rate));
    if (this.audioEl) {
      this.audioEl.playbackRate = this.playbackRate;
    }
  }

  getPlaybackRate(): number {
    return this.playbackRate;
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.audioEl) {
      this.audioEl.volume = this.muted ? 0 : this.volume;
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.audioEl) {
      this.audioEl.volume = this.muted ? 0 : this.volume;
    }
  }

  setLookaheadSec(sec: number): void {
    this.lookaheadSec = Math.max(1.0, sec);
  }

  getCurrentTime(): number {
    return this.currentTime;
  }

  getDuration(): number {
    return this.duration;
  }

  getIsPlaying(): boolean {
    return this.isPlaying;
  }

  getTrack(): PianoTrackConfig | null {
    return this.track;
  }

  getNoteCount(): number {
    return this.notes.length;
  }

  private resetPointersForTime(t: number): void {
    // Binary search for triggerPtr (first note with time >= t)
    let lo = 0;
    let hi = this.notes.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.notes[mid].time < t) lo = mid + 1;
      else hi = mid;
    }
    this.triggerPtr = lo;

    // Visible window starts slightly earlier to catch long sustained notes (up to 10s duration)
    let vLo = 0;
    let vHi = this.notes.length;
    const minStart = Math.max(0, t - 10.0);
    while (vLo < vHi) {
      const mid = (vLo + vHi) >>> 1;
      if (this.notes[mid].time < minStart) vLo = mid + 1;
      else vHi = mid;
    }
    this.visibleStartPtr = vLo;
  }

  /**
   * Advances the zero-drift clock by dt and returns triggered notes, active held notes,
   * visible sky-window notes (in O(k) via sliding window), and Bass/Mid/Treble/Climax energy.
   */
  update(dt: number): EngineTickResult {
    this.triggeredBuf.length = 0;
    this.activeBuf.length = 0;
    this.visibleBuf.length = 0;

    const safeDt = Math.min(0.08, Math.max(0, dt));

    if (this.isPlaying) {
      if (this.audioEl && !this.audioEl.paused) {
        // Zero-drift lock directly to HTMLAudioElement media clock
        this.currentTime = this.audioEl.currentTime;
      } else {
        this.currentTime += safeDt * this.playbackRate;
      }

      if (this.currentTime >= this.duration) {
        // Seamless loop back to the beginning of the sanctuary piece
        this.seek(0);
        if (this.audioEl) {
          void this.audioEl.play().catch(() => {});
        }
      }
    }

    const nowT = this.currentTime;

    // 1. Optional FFT Fallback note synthesis for MP3-only tracks (4096-bin spectral flux + 120ms cooldown)
    if (this.isPlaying && this.fftMode && this.analyser && this.fftData && this.prevFftMag && this.audioCtx) {
      this.runFftFallback(nowT, safeDt);
    }

    // 2. Advance triggerPtr in O(k) to collect newly struck notes on this frame
    if (this.isPlaying) {
      while (this.triggerPtr < this.notes.length && this.notes[this.triggerPtr].time <= nowT) {
        const ev = this.notes[this.triggerPtr];
        this.triggerPtr++;
        // Ignore stale notes far behind if tab thawed after long sleep
        if (nowT - ev.time <= 0.18) {
          this.triggeredBuf.push(ev);
          this.recentTriggerTimes.push(nowT);
        }
      }
    }

    // 3. Advance visibleStartPtr past finished notes & collect active + visible sky notes in O(k)
    while (
      this.visibleStartPtr < this.notes.length &&
      this.notes[this.visibleStartPtr].time + this.notes[this.visibleStartPtr].duration < nowT - 0.15
    ) {
      this.visibleStartPtr++;
    }

    const maxVisibleTime = nowT + this.lookaheadSec;
    let bassAccum = 0;
    let midAccum = 0;
    let trebleAccum = 0;
    let velSum = 0;

    for (let i = this.visibleStartPtr; i < this.notes.length; i++) {
      const ev = this.notes[i];
      if (ev.time > maxVisibleTime) break;

      const endTime = ev.time + ev.duration;
      if (endTime >= nowT) {
        this.visibleBuf.push(ev);
        if (ev.time <= nowT) {
          this.activeBuf.push(ev);
          const norm = (ev.midi - MIDI_MIN) / 87;
          if (norm < 0.34) bassAccum += ev.velocity;
          else if (norm < 0.68) midAccum += ev.velocity;
          else trebleAccum += ev.velocity;
          velSum += ev.velocity;
        }
      }
    }

    // 4. Smoothly compute Bass / Mid / Treble / Climax energy for 360° architecture & aurora
    while (this.recentTriggerTimes.length > 0 && nowT - this.recentTriggerTimes[0] > 1.6) {
      this.recentTriggerTimes.shift();
    }
    const notesPerSec = this.recentTriggerTimes.length / 1.6;
    const avgVel = this.activeBuf.length > 0 ? velSum / this.activeBuf.length : 0;
    const rawBass = Math.min(1, bassAccum * 0.42);
    const rawMid = Math.min(1, midAccum * 0.36);
    const rawTreble = Math.min(1, trebleAccum * 0.38);
    const rawClimax = Math.min(1, (notesPerSec / 11.0) * 0.65 + avgVel * 0.45);

    const smoothA = 1 - Math.exp(-6.5 * safeDt);
    const climaxA = 1 - Math.exp(-2.2 * safeDt);
    this.energy.bass += (rawBass - this.energy.bass) * smoothA;
    this.energy.mid += (rawMid - this.energy.mid) * smoothA;
    this.energy.treble += (rawTreble - this.energy.treble) * smoothA;
    this.energy.climax += (rawClimax - this.energy.climax) * climaxA;
    this.energy.notesPerSec = notesPerSec;

    return {
      currentTime: nowT,
      duration: this.duration,
      isPlaying: this.isPlaying,
      triggeredNotes: this.triggeredBuf,
      activeNotes: this.activeBuf,
      visibleNotes: this.visibleBuf,
      energy: this.energy,
    };
  }

  private runFftFallback(nowT: number, dt: number): void {
    if (!this.analyser || !this.fftData || !this.prevFftMag || !this.audioCtx) return;
    this.analyser.getFloatFrequencyData(this.fftData);
    const binHz = this.audioCtx.sampleRate / this.analyser.fftSize;
    const maxBin = this.fftData.length - 1;

    for (let k = 0; k < 88; k++) {
      if (this.fftCooldowns[k] > 0) {
        this.fftCooldowns[k] = Math.max(0, this.fftCooldowns[k] - dt);
      }
      const midi = MIDI_MIN + k;
      const freq = midiToFrequency(midi);
      const bin = Math.round(freq / binHz);
      if (bin < 1 || bin > maxBin) continue;

      const db = this.fftData[bin];
      const normMag = Math.max(0, Math.min(1, (db + 78) / 52));
      const flux = normMag - this.prevFftMag[k];
      this.prevFftMag[k] = normMag;

      if (flux > 0.16 && normMag > 0.38 && this.fftCooldowns[k] <= 0) {
        this.fftCooldowns[k] = 0.12; // 120ms per-key cooldown
        const ev: NoteEvent = {
          midi,
          time: nowT,
          duration: 0.45 + normMag * 0.55,
          velocity: Math.min(1, 0.45 + normMag * 0.55),
          hand: midi < 60 ? 'left' : 'right',
        };
        this.notes.push(ev);
        this.triggeredBuf.push(ev);
        this.recentTriggerTimes.push(nowT);
      }
    }
  }

  dispose(): void {
    this.isPlaying = false;
    this.stopAudioElement();
    this.notes = [];
    this.track = null;
  }
}
