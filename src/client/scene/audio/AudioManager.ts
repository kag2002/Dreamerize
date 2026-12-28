import { IAudioManager, AudioConfig, MusicGenre, MusicTrackId, MusicTrackMeta } from '../../../shared/types/space';
import { resolveMediaUrl } from '../../../shared/media/mediaUrl';
import { ProceduralAmbientSynth, MUSIC_TRACK_CATALOG } from './ProceduralAmbientSynth';
import {
  canUseProtectedAudio,
  fetchProtectedAudioBlobUrl,
  isProtectedAudioRequired,
} from './protectedAudioClient';
import { getSharedUnlockedAudioContext } from './audioUnlock';

export { MUSIC_TRACK_CATALOG };
export type { MusicGenre, MusicTrackId, MusicTrackMeta };

/**
 * Equal-power cosine window seam crossfade function.
 * Blends start and end samples over a 50ms window to eliminate loop seam clicks.
 * PCM[i] = PCM_start[i] * ((1 - cos(pi*t))/2) + PCM_end[i] * ((1 + cos(pi*t))/2)
 */
export function applyCosineSeamCrossfade(buffer: AudioBuffer, seamDurationSec: number = 0.05): void {
  const sampleRate = buffer.sampleRate || 44100;
  const seamSamples = Math.min(
    Math.floor(seamDurationSec * sampleRate),
    Math.floor(buffer.length / 2)
  );

  if (seamSamples <= 0) return;

  const numChannels = buffer.numberOfChannels;
  const totalLength = buffer.length;

  for (let c = 0; c < numChannels; c++) {
    const pcm = buffer.getChannelData(c);

    for (let i = 0; i < seamSamples; i++) {
      const t = i / seamSamples; // 0.0 to 1.0
      const fadeStart = (1 - Math.cos(Math.PI * t)) / 2; // Ramps up from 0 to 1
      const fadeEnd = (1 + Math.cos(Math.PI * t)) / 2; // Ramps down from 1 to 0

      const valStart = pcm[i];
      const valEnd = pcm[totalLength - seamSamples + i];

      const blended = valStart * fadeStart + valEnd * fadeEnd;

      pcm[i] = blended;
      pcm[totalLength - seamSamples + i] = blended;
    }
  }
}

/**
 * Maps linear slider volume [0.0 - 1.0] or [0 - 100] to human-perceived loudness gain:
 * Gain = (slider / 100)^2.2
 */
export function calculateLogarithmicGain(volume: number): number {
  const normalized = volume > 1.0 ? volume / 100.0 : volume;
  const clamped = Math.max(0, Math.min(1.0, normalized));
  return Math.pow(clamped, 2.2);
}

/**
 * Shuffles a playlist using Fisher-Yates so every track plays once per cycle.
 * When starting a new cycle (`lastPlayedUrl` provided), avoids repeating the just-finished track first.
 */
export function createShuffledPlaylistQueue(
  tracks: readonly string[],
  lastPlayedUrl?: string,
  rng: () => number = Math.random
): string[] {
  const unique = Array.from(
    new Set(tracks.map((t) => (typeof t === 'string' ? t.trim() : '')).filter(Boolean))
  );
  for (let i = unique.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = unique[i];
    unique[i] = unique[j];
    unique[j] = tmp;
  }
  if (unique.length > 1 && lastPlayedUrl && unique[0] === lastPlayedUrl) {
    const swapIdx = 1 + Math.floor(rng() * (unique.length - 1));
    const tmp = unique[0];
    unique[0] = unique[swapIdx];
    unique[swapIdx] = tmp;
  }
  return unique;
}

/**
 * Unified Audio Manager conforming to IAudioManager.
 * Features:
 * - Pure Web Audio procedural generative ambient synthesizer (Mode A)
 * - Sampled audio buffer playback with 50ms cosine seam crossfade (Mode B)
 * - Safe Autoplay policy handling with one-time user gesture unlock
 * - Tab visibility management (auto-fade on tab hide, restore on focus)
 * - Click-free mute/unmute with 100ms micro-fade
 * - Logarithmic volume slider mapping: Gain = (vol/100)^2.2
 * - Real-time FFT AnalyserNode hook (bass, mid, treble energy extraction)
 */
export type TrackRating = 'like' | 'dislike';
export type RepeatMode = 'off' | 'all' | 'one';

export interface CurrentTrackInfo {
  url: string;
  title: string;
  rating: TrackRating | null;
  hasPlaylist: boolean;
  index: number;
  total: number;
}

export interface PlaylistTrackItem {
  index: number;
  url: string;
  title: string;
  rating: TrackRating | null;
  isCurrent: boolean;
}

export interface PlaybackProgress {
  currentTime: number;
  duration: number;
  isPaused: boolean;
  isLoading: boolean;
}

const TRACK_RATINGS_STORAGE_KEY = 'dreamerize_track_ratings_v1';
const MAX_TRACK_RATINGS = 256;
const MAX_TRACK_RATING_KEY_LENGTH = 512;
const FORBIDDEN_RATING_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function isSafeTrackRatingKey(key: string): boolean {
  return (
    typeof key === 'string' &&
    key.length > 0 &&
    key.length <= MAX_TRACK_RATING_KEY_LENGTH &&
    !FORBIDDEN_RATING_KEYS.has(key)
  );
}

export function sanitizeTrackRatings(input: unknown): Record<string, TrackRating> {
  const out = Object.create(null) as Record<string, TrackRating>;
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out;
  let count = 0;
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (count >= MAX_TRACK_RATINGS) break;
    if (!isSafeTrackRatingKey(k)) continue;
    if (v === 'like' || v === 'dislike') {
      out[k] = v;
      count++;
    }
  }
  return out;
}

export function formatTrackTitleFromUrl(url: string): string {
  const clean = url.split('?')[0].split('#')[0];
  const fileName = clean.split('/').pop() ?? clean;
  const withoutExt = fileName.replace(/\.(mp3|m4a|wav|ogg|flac)$/i, '');
  return withoutExt.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Ambient Track';
}

function loadTrackRatings(): Record<string, TrackRating> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return Object.create(null);
    const raw = window.localStorage.getItem(TRACK_RATINGS_STORAGE_KEY);
    if (!raw || raw.length > 65536) return Object.create(null);
    return sanitizeTrackRatings(JSON.parse(raw));
  } catch {
    return Object.create(null);
  }
}

function saveTrackRatings(ratings: Record<string, TrackRating>): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(TRACK_RATINGS_STORAGE_KEY, JSON.stringify(ratings));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export class AudioManager implements IAudioManager {
  public static readonly MUSIC_TRACK_CATALOG = MUSIC_TRACK_CATALOG;

  private ctx: AudioContext | null = null;
  private ownsAudioContext: boolean = true;
  private autoplayBlocked: boolean = false;
  private masterGain: GainNode | null = null;
  private sourceGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;

  private synth: ProceduralAmbientSynth | null = null;
  private activeBufferSource: AudioBufferSourceNode | null = null;
  private activeMediaElement: HTMLAudioElement | null = null;
  private activeMediaSourceNode: MediaElementAudioSourceNode | null = null;
  private activeMediaCleanup: (() => void) | null = null;
  private activeBlobRevoke: (() => void) | null = null;
  private activeFetchController: AbortController | null = null;
  private pendingMediaUrl: string | null = null;
  private deferredLoadTimer: ReturnType<typeof setTimeout> | null = null;
  private hasUserGesture: boolean = false;
  private loopEnabled: boolean = true;
  private repeatMode: RepeatMode = 'all';
  private userPaused: boolean = false;
  private isTrackLoading: boolean = false;
  private playbackToken: number = 0;

  private currentVolume: number = 0.8; // 0.0 - 1.0
  private currentWindGain: number = 0.15;
  private muted: boolean = false;
  private currentConfig: AudioConfig | null = null;
  private activePlaylist: string[] = [];
  private playlistQueue: string[] = [];
  private trackHistory: string[] = [];
  private shuffleEnabled: boolean = false;
  private activeTrackUrl: string | null = null;
  private currentMusicTrack: MusicTrackId = 'auto';
  private lastListenerFx = Number.NaN;
  private lastListenerFy = Number.NaN;
  private lastListenerFz = Number.NaN;
  public crossfadeDurationMs: number = 50;
  public onStateChange?: () => void;

  public get audioContext(): AudioContext | null {
    return this.ctx;
  }

  public get masterGainNode(): GainNode | null {
    return this.masterGain;
  }

  public get windGainNode(): GainNode | null {
    return this.windGain;
  }

  public get gain(): number {
    return this.muted ? 0 : calculateLogarithmicGain(this.currentVolume);
  }

  public get isLooping(): boolean {
    return this.loopEnabled;
  }

  public getRepeatMode(): RepeatMode {
    return this.repeatMode;
  }

  public setRepeatMode(mode: RepeatMode): void {
    this.repeatMode = mode;
    this.loopEnabled = mode !== 'off';
    if (this.currentConfig) {
      this.currentConfig = { ...this.currentConfig, loop: this.loopEnabled };
    }
    const isPlaylist = this.activePlaylist.length > 1;
    const elementLoop = mode === 'one' || (!isPlaylist && mode === 'all');
    if (this.activeMediaElement) {
      this.activeMediaElement.loop = elementLoop;
    }
    if (this.activeBufferSource) {
      this.activeBufferSource.loop = elementLoop;
    }
    this.onStateChange?.();
  }

  public cycleRepeatMode(): RepeatMode {
    const next: RepeatMode =
      this.repeatMode === 'all' ? 'one' : this.repeatMode === 'one' ? 'off' : 'all';
    this.setRepeatMode(next);
    return next;
  }

  public setLoop(loop: boolean): void {
    const nextLoop = Boolean(loop);
    this.setRepeatMode(nextLoop ? (this.repeatMode === 'off' ? 'all' : this.repeatMode) : 'off');
  }

  public isShuffleEnabled(): boolean {
    return this.shuffleEnabled;
  }

  public setShuffle(enabled: boolean): void {
    this.shuffleEnabled = Boolean(enabled);
    if (this.activePlaylist.length > 1) {
      const playable = this.getPlayablePlaylist();
      const rest = playable.filter((u) => u !== this.activeTrackUrl);
      if (this.shuffleEnabled) {
        this.playlistQueue = createShuffledPlaylistQueue(rest, this.activeTrackUrl ?? undefined);
      } else {
        const currentIdx = this.activeTrackUrl ? playable.indexOf(this.activeTrackUrl) : -1;
        this.playlistQueue =
          currentIdx >= 0
            ? [...playable.slice(currentIdx + 1), ...playable.slice(0, currentIdx)]
            : [...rest];
      }
    }
    this.onStateChange?.();
  }

  public isPaused(): boolean {
    if (this.userPaused) return true;
    if (this.activeMediaElement) return this.activeMediaElement.paused;
    return false;
  }

  public async togglePlayPause(): Promise<void> {
    this.markUserGesture();
    if (this.activeMediaElement) {
      if (this.activeMediaElement.paused) {
        this.userPaused = false;
        if (this.ctx && this.isContextBlocked()) {
          try {
            await this.ctx.resume();
          } catch {}
        }
        try {
          if (this.pendingMediaUrl && !this.activeMediaElement.src) {
            this.activeMediaElement.src = this.pendingMediaUrl;
          }
          await this.activeMediaElement.play();
        } catch {}
      } else {
        this.userPaused = true;
        this.activeMediaElement.pause();
      }
      this.onStateChange?.();
      return;
    }

    if (this.ctx && typeof this.ctx.suspend === 'function') {
      if (this.isContextBlocked() || this.userPaused) {
        this.userPaused = false;
        try {
          await this.ctx.resume();
        } catch {}
      } else {
        this.userPaused = true;
        try {
          await this.ctx.suspend();
        } catch {}
      }
      this.onStateChange?.();
    }
  }

  public seekTo(seconds: number): void {
    const el = this.activeMediaElement;
    if (!el || !Number.isFinite(seconds)) return;
    const duration = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
    if (duration <= 0) return;
    const clamped = Math.max(0, Math.min(seconds, Math.max(0, duration - 0.05)));
    try {
      el.currentTime = clamped;
    } catch {
      return;
    }
    this.onStateChange?.();
  }

  public getPlaybackProgress(): PlaybackProgress {
    const el = this.activeMediaElement;
    if (!el) {
      return {
        currentTime: 0,
        duration: 0,
        isPaused: this.userPaused,
        isLoading: this.isTrackLoading,
      };
    }
    const currentTime = Number.isFinite(el.currentTime) ? Math.max(0, el.currentTime) : 0;
    const duration = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
    return {
      currentTime,
      duration,
      isPaused: this.userPaused || Boolean(el.paused),
      isLoading: this.isTrackLoading,
    };
  }

  public getPlaylist(): PlaylistTrackItem[] {
    const list =
      this.activePlaylist.length > 0
        ? this.activePlaylist
        : this.activeTrackUrl
          ? [this.activeTrackUrl]
          : [];
    return list.map((url, index) => ({
      index,
      url,
      title: formatTrackTitleFromUrl(url),
      rating: this.trackRatings[url] ?? null,
      isCurrent: url === this.activeTrackUrl,
    }));
  }

  private trackRatings: Record<string, TrackRating> = loadTrackRatings();

  public getActiveTrackUrl(): string | null {
    return this.activeTrackUrl;
  }

  public getCurrentTrack(): CurrentTrackInfo | null {
    if (!this.activeTrackUrl) return null;
    const foundIdx = this.activePlaylist.indexOf(this.activeTrackUrl);
    return {
      url: this.activeTrackUrl,
      title: formatTrackTitleFromUrl(this.activeTrackUrl),
      rating: this.trackRatings[this.activeTrackUrl] ?? null,
      hasPlaylist: this.activePlaylist.length > 1,
      index: foundIdx >= 0 ? foundIdx : 0,
      total: Math.max(1, this.activePlaylist.length),
    };
  }

  public getTrackRating(url: string): TrackRating | null {
    return this.trackRatings[url] ?? null;
  }

  public setTrackRating(url: string, rating: TrackRating | null): void {
    if (!isSafeTrackRatingKey(url)) return;
    if (rating === null) {
      delete this.trackRatings[url];
    } else {
      if (!(url in this.trackRatings)) {
        const keys = Object.keys(this.trackRatings);
        if (keys.length >= MAX_TRACK_RATINGS) {
          delete this.trackRatings[keys[0]];
        }
      }
      this.trackRatings[url] = rating;
    }
    saveTrackRatings(this.trackRatings);
    if (rating === 'dislike') {
      // Remove disliked track from upcoming queue
      this.playlistQueue = this.playlistQueue.filter((u) => u !== url);
      if (this.activeTrackUrl === url && this.activePlaylist.length > 1) {
        void this.skipToNextTrack();
        return;
      }
    }
    this.onStateChange?.();
  }

  public async skipToNextTrack(): Promise<void> {
    if (this.activePlaylist.length <= 1) return;
    this.userPaused = false;
    await this.advancePlaylist(this.playbackToken);
  }

  public async skipToPrevTrack(): Promise<void> {
    if (this.activeMediaElement && Number.isFinite(this.activeMediaElement.currentTime) && this.activeMediaElement.currentTime > 3) {
      this.seekTo(0);
      return;
    }
    if (this.activePlaylist.length <= 1) {
      this.seekTo(0);
      return;
    }
    this.userPaused = false;
    let prevUrl = this.trackHistory.pop();
    while (prevUrl && prevUrl === this.activeTrackUrl) {
      prevUrl = this.trackHistory.pop();
    }
    if (!prevUrl) {
      const currentIdx = this.activeTrackUrl ? this.activePlaylist.indexOf(this.activeTrackUrl) : 0;
      const prevIdx = (currentIdx - 1 + this.activePlaylist.length) % this.activePlaylist.length;
      prevUrl = this.activePlaylist[prevIdx];
    }
    if (!prevUrl) return;
    if (this.activeTrackUrl) {
      this.playlistQueue.unshift(this.activeTrackUrl);
    }
    this.activeTrackUrl = prevUrl;
    if (this.currentConfig) {
      this.currentConfig = { ...this.currentConfig, sourceUrl: prevUrl };
    }
    this.stopCurrentAudio(false);
    this.onStateChange?.();
    await this.loadBufferAndPlay(prevUrl, false, this.playbackToken);
  }

  public async playTrackByIndex(index: number): Promise<void> {
    if (index < 0 || index >= this.activePlaylist.length) return;
    const targetUrl = this.activePlaylist[index];
    if (!targetUrl) return;
    this.userPaused = false;
    if (this.activeTrackUrl && this.activeTrackUrl !== targetUrl) {
      this.pushTrackHistory(this.activeTrackUrl);
    }
    this.activeTrackUrl = targetUrl;
    const playable = this.getPlayablePlaylist().filter((u) => u !== targetUrl);
    if (this.shuffleEnabled) {
      this.playlistQueue = createShuffledPlaylistQueue(playable, targetUrl);
    } else {
      const playableAll = this.getPlayablePlaylist();
      const pos = playableAll.indexOf(targetUrl);
      this.playlistQueue =
        pos >= 0
          ? [...playableAll.slice(pos + 1), ...playableAll.slice(0, pos)]
          : [...playable];
    }
    if (this.currentConfig) {
      this.currentConfig = { ...this.currentConfig, sourceUrl: targetUrl };
    }
    this.stopCurrentAudio(false);
    this.onStateChange?.();
    await this.loadBufferAndPlay(targetUrl, false, this.playbackToken);
  }

  private pushTrackHistory(url: string): void {
    if (!url) return;
    if (this.trackHistory[this.trackHistory.length - 1] !== url) {
      this.trackHistory.push(url);
      if (this.trackHistory.length > 50) {
        this.trackHistory.shift();
      }
    }
  }

  private getPlayablePlaylist(): string[] {
    const nonDisliked = this.activePlaylist.filter((u) => this.trackRatings[u] !== 'dislike');
    return nonDisliked.length > 0 ? nonDisliked : this.activePlaylist;
  }

  public getRemainingPlaylistCount(): number {
    return this.playlistQueue.length;
  }

  public get currentTrackId(): string | null {
    return this.currentConfig?.trackId ?? null;
  }

  public get config(): AudioConfig | null {
    return this.currentConfig;
  }

  public get activeSourceCount(): number {
    return (
      (this.synth?.playing ? 1 : 0) +
      (this.activeBufferSource ? 1 : 0) +
      (this.activeMediaElement ? 1 : 0)
    );
  }

  public get isPlaying(): boolean {
    return Boolean(this.synth?.playing || this.activeBufferSource || this.activeMediaElement);
  }

  // FFT data array & zero-allocation output buffer
  private fftDataArray: Uint8Array<ArrayBuffer> | null = null;
  private readonly fftEnergyOut = { bass: 0, mid: 0, treble: 0 };
  private lastAppliedWindGain: number = -1;

  // Bound listeners for cleanup
  private gestureListeners: Array<{ event: string; handler: () => void }> = [];
  private visibilityHandler: (() => void) | null = null;

  constructor(providedCtx?: AudioContext) {
    if (providedCtx) {
      this.ctx = providedCtx;
      this.ownsAudioContext = true;
    } else if (typeof window !== 'undefined') {
      const shared = getSharedUnlockedAudioContext();
      if (shared) {
        this.ctx = shared;
        this.ownsAudioContext = false;
      } else {
        const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
        if (AudioCtxClass) {
          try {
            this.ctx = new AudioCtxClass();
            this.ownsAudioContext = true;
          } catch (err) {
            console.warn('AudioContext initialization error:', err);
          }
        }
      }
    }

    this.initializeAudioGraph();
    this.setupAutoplayUnlock();
    this.setupVisibilityHandling();
  }

  private initializeAudioGraph(): void {
    if (!this.ctx || typeof this.ctx.createGain !== 'function') return;

    try {
      this.sourceGain = this.ctx.createGain();
      this.masterGain = this.ctx.createGain();
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = this.currentWindGain;
      this.windGain.gain.setValueAtTime(this.currentWindGain, this.ctx.currentTime);

      const initialGain = calculateLogarithmicGain(this.currentVolume);
      this.masterGain.gain.value = initialGain;
      this.masterGain.gain.setValueAtTime(initialGain, this.ctx.currentTime);

      if (typeof this.ctx.createAnalyser === 'function') {
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 64; // 32 frequency bins
        this.analyser.smoothingTimeConstant = 0.8;
        this.fftDataArray = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

        this.sourceGain.connect(this.masterGain);
        this.masterGain.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);
      } else {
        this.sourceGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
      }

      this.synth = new ProceduralAmbientSynth(this.ctx, this.sourceGain);
    } catch (err) {
      console.warn('AudioGraph setup error:', err);
    }
  }

  private isContextBlocked(): boolean {
    if (!this.ctx) return false;
    const state = this.ctx.state as string;
    return state === 'suspended' || state === 'interrupted';
  }

  /**
   * Sets up user gesture listeners to resume suspended or iOS-interrupted AudioContext.
   */
  private setupAutoplayUnlock(): void {
    if (!this.ctx) return;
    const target = typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null);
    if (!target || typeof target.addEventListener !== 'function') return;

    const unlockEvents = ['click', 'keydown', 'touchstart', 'touchend', 'mousedown', 'pointerdown'];
    const resumeAudio = () => {
      const needsResume = this.isContextBlocked() || this.autoplayBlocked;
      const needsMediaActivate = Boolean(
        !this.userPaused &&
          !this.muted &&
          this.activeMediaElement &&
          ((this.pendingMediaUrl && !this.activeMediaElement.src) || this.activeMediaElement.paused)
      );
      this.markUserGesture();
      if (needsResume || needsMediaActivate) {
        void this.resume();
      }
    };

    for (const eventName of unlockEvents) {
      target.addEventListener(eventName, resumeAudio, { passive: true });
      this.gestureListeners.push({ event: eventName, handler: resumeAudio });
    }
  }

  private markUserGesture(): void {
    this.hasUserGesture = true;
    if (typeof window !== 'undefined') {
      window.__dreamerizeUserGesture = true;
    }
  }

  private isGestureUnlocked(): boolean {
    if (this.hasUserGesture) return true;
    if (typeof window === 'undefined') return true;
    return Boolean(window.__dreamerizeUserGesture);
  }

  private activatePendingMediaPlayback(): void {
    if (this.deferredLoadTimer) {
      clearTimeout(this.deferredLoadTimer);
      this.deferredLoadTimer = null;
    }
    if (!this.activeMediaElement) return;
    if (this.ctx && this.isContextBlocked()) {
      void this.ctx.resume().then(() => {
        this.onStateChange?.();
      }).catch(() => {});
    }
    const el = this.activeMediaElement;
    if (this.pendingMediaUrl && !el.src) {
      el.src = this.pendingMediaUrl;
    }
    el.muted = this.muted;
    const isPlaylist = this.activePlaylist.length > 1;
    el.loop = this.repeatMode === 'one' || (!isPlaylist && this.loopEnabled);
    if (el.src && el.paused && !this.isMuted() && !this.userPaused) {
      void el
        .play()
        .then(() => {
          if (this.activeMediaElement === el) {
            this.autoplayBlocked = false;
            this.onStateChange?.();
          }
        })
        .catch((err: unknown) => {
          if (this.activeMediaElement !== el) return;
          const errName = (err as { name?: string } | null)?.name;
          if (errName === 'NotAllowedError') {
            this.autoplayBlocked = true;
            this.onStateChange?.();
            return;
          }
          // If browser blocked play before buffer ready, retry once on `canplay`
          const retryOnCanPlay = () => {
            if (
              this.activeMediaElement === el &&
              el.paused &&
              !this.isMuted() &&
              !this.userPaused
            ) {
              void el
                .play()
                .then(() => {
                  if (this.activeMediaElement === el) {
                    this.autoplayBlocked = false;
                    this.onStateChange?.();
                  }
                })
                .catch((retryErr: unknown) => {
                  if ((retryErr as { name?: string } | null)?.name === 'NotAllowedError') {
                    this.autoplayBlocked = true;
                    this.onStateChange?.();
                  }
                });
            }
          };
          el.addEventListener('canplay', retryOnCanPlay, { once: true });
        });
    }
  }

  public async resume(): Promise<void> {
    this.markUserGesture();
    this.activatePendingMediaPlayback();

    if (!this.ctx || !this.isContextBlocked()) {
      this.onStateChange?.();
      return;
    }

    const wasBlocked = this.isContextBlocked();
    try {
      await this.ctx.resume();
      if (wasBlocked && (this.ctx?.state as string) === 'running' && this.synth?.playing) {
        this.synth.setMusicTrack(this.currentMusicTrack);
      }
      this.activatePendingMediaPlayback();
      this.onStateChange?.();
    } catch {
      // Ignore autoplay unlock errors until next user gesture
    }
  }

  public isSuspended(): boolean {
    return this.isContextBlocked() || (this.autoplayBlocked && !this.muted && !this.userPaused);
  }

  public setSoundscapeMix(musicLevel: number, natureLevel: number): void {
    this.synth?.setMixBalance(musicLevel, natureLevel);
    this.onStateChange?.();
  }

  public getSoundscapeMix(): { musicLevel: number; natureLevel: number } {
    return this.synth?.getMixBalance() ?? { musicLevel: 0.95, natureLevel: 0.58 };
  }

  public getMusicCatalog(): readonly MusicTrackMeta[] {
    return MUSIC_TRACK_CATALOG;
  }

  public getMusicTrack(): MusicTrackId {
    return this.synth?.getMusicTrack() ?? this.currentMusicTrack;
  }

  /**
   * Switches the active procedural music composition live while preserving
   * master volume, mute state, and the space-matched nature ambience.
   */
  public setMusicTrack(trackId: MusicTrackId): void {
    const valid = MUSIC_TRACK_CATALOG.some((t) => t.id === trackId);
    const resolved: MusicTrackId = valid ? trackId : 'auto';
    this.currentMusicTrack = resolved;

    void this.resume();

    if (this.synth) {
      // If a sampled audio buffer was active instead of procedural synth, hand over cleanly when user picks a specific track
      if (this.activeBufferSource && !this.synth.playing && resolved !== 'auto') {
        try {
          this.activeBufferSource.stop();
          this.activeBufferSource.disconnect();
        } catch {}
        this.activeBufferSource = null;
      }

      if (!this.synth.playing && !this.activeBufferSource) {
        this.synth.setMusicTrack(resolved);
        this.synth.start(this.currentConfig?.trackId || 'starry-night');
      } else {
        this.synth.setMusicTrack(resolved);
      }
    }
    this.onStateChange?.();
  }

  /**
   * Sets up tab visibility change handling to auto-fade audio when tab is backgrounded.
   */
  private setupVisibilityHandling(): void {
    if (typeof document === 'undefined') return;

    this.visibilityHandler = () => {
      if (!this.masterGain || !this.ctx) return;

      // Keep music playing smoothly in background when switching tabs for study/focus.
      // When returning to the tab, ensure iOS/browser-suspended AudioContext resumes cleanly.
      if (!document.hidden) {
        const now = this.ctx.currentTime;
        if (this.hasUserGesture && this.isContextBlocked()) {
          void this.resume();
        }
        // Recover HTMLAudioElement chill stream if iOS briefly paused it during app switch
        if (
          this.hasUserGesture &&
          !this.muted &&
          this.activeMediaElement &&
          this.activeMediaElement.paused
        ) {
          void this.activeMediaElement.play().catch(() => {});
        }
        const targetGain = this.muted ? 0 : calculateLogarithmicGain(this.currentVolume);
        try {
          this.masterGain.gain.setTargetAtTime(targetGain, now, 0.08);
        } catch {
          this.masterGain.gain.value = targetGain;
        }
      }
    };

    document.addEventListener('visibilitychange', this.visibilityHandler);
  }

  /**
   * Loads and plays the specified audio configuration.
   * Supports both Mode A (procedural_synth) and Mode B (audio_buffer / streamed MP3 loop).
   */
  public async loadAndPlay(config: AudioConfig): Promise<void> {
    const resolvedLoop = config.loop ?? true;
    this.loopEnabled = resolvedLoop;
    this.repeatMode = resolvedLoop ? 'all' : 'off';
    this.userPaused = false;
    this.currentConfig = { ...config, loop: resolvedLoop };
    const token = ++this.playbackToken;

    // Reset active playlist queue on every new loadAndPlay invocation
    this.activePlaylist = [];
    this.playlistQueue = [];
    this.trackHistory = [];
    this.shuffleEnabled = false;
    this.activeTrackUrl = null;

    // Apply default volume from config if specified
    if (config.defaultVolume !== undefined) {
      this.setVolume(config.defaultVolume);
    }

    // Stop currently playing source
    this.stopCurrentAudio(false);

    if (config.ambientType === 'procedural_synth') {
      // Mode A: Procedural Web Audio Synthesizer
      if (this.synth) {
        const slug = config.trackId || 'starry-night';
        this.synth.start(slug);
      }
    } else if (config.ambientType === 'audio_buffer') {
      const validPlaylist = Array.isArray(config.playlist)
        ? Array.from(
            new Set(
              config.playlist
                .map((u) => (typeof u === 'string' ? u.trim() : ''))
                .filter(Boolean)
            )
          )
        : [];
      if (validPlaylist.length >= 2) {
        this.activePlaylist = validPlaylist;
        const playable = this.getPlayablePlaylist();
        this.shuffleEnabled = config.shuffle !== false;
        this.playlistQueue = this.shuffleEnabled
          ? createShuffledPlaylistQueue(playable)
          : [...playable];
        const firstUrl = this.playlistQueue.shift() ?? playable[0];
        this.activeTrackUrl = firstUrl;
        this.currentConfig = { ...this.currentConfig, sourceUrl: firstUrl };
        this.onStateChange?.();
        await this.loadBufferAndPlay(firstUrl, false, token);
      } else if (config.sourceUrl) {
        this.activeTrackUrl = config.sourceUrl;
        this.onStateChange?.();
        // Mode B: Streamed HTMLAudioElement (for browser HTTP 206 loops) or decoded AudioBuffer fallback
        await this.loadBufferAndPlay(config.sourceUrl, resolvedLoop, token);
      }
    }
  }

  /**
   * Advances to the next unplayed track in the shuffled playlist, reshuffling
   * once every track in the list has finished (if loop is enabled).
   */
  private async advancePlaylist(token: number): Promise<void> {
    if (token !== this.playbackToken || this.activePlaylist.length <= 1) return;

    if (this.playlistQueue.length === 0) {
      if (!this.loopEnabled) {
        this.stopCurrentAudio(false);
        this.onStateChange?.();
        return;
      }
      const playable = this.getPlayablePlaylist();
      this.playlistQueue = this.shuffleEnabled
        ? createShuffledPlaylistQueue(playable, this.activeTrackUrl ?? undefined)
        : [...playable];
    }

    const nextUrl = this.playlistQueue.shift();
    if (!nextUrl) return;

    if (this.activeTrackUrl) {
      this.pushTrackHistory(this.activeTrackUrl);
    }
    this.activeTrackUrl = nextUrl;
    if (this.currentConfig) {
      this.currentConfig = { ...this.currentConfig, sourceUrl: nextUrl };
    }
    this.stopCurrentAudio(false);
    this.onStateChange?.();
    await this.loadBufferAndPlay(nextUrl, false, token);
  }

  /**
   * Plays an audio URL in a seamless loop routed through sourceGain -> masterGain -> analyser.
   * Uses HTMLAudioElement streaming via MediaElementAudioSourceNode in browser environments
   * with explicit ended + timeupdate wraparound guards for continuous gapless looping,
   * falling back to fetch + decodeAudioData when unavailable (e.g. unit tests).
   */
  private static readonly MAX_AUDIO_BUFFER_BYTES = 32 * 1024 * 1024; // 32 MiB client memory cap

  public isSafeAudioSourceUrl(rawUrl: string): boolean {
    const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
    if (!trimmed || trimmed.length > 2048 || /[\u0000-\u001F\u007F\\]/.test(trimmed)) {
      return false;
    }
    // 2-pass decode to reject encoded path traversal (%2e%2e, %252e%252e) & backslashes (%5c)
    let decoded = trimmed;
    for (let pass = 0; pass < 2; pass++) {
      try {
        const next = decodeURIComponent(decoded);
        if (next === decoded) break;
        decoded = next;
      } catch {
        return false;
      }
    }
    if (decoded.includes('..') || /[\u0000-\u001F\u007F\\]/.test(decoded)) {
      return false;
    }
    if (trimmed.startsWith('/')) {
      return !trimmed.startsWith('//') && !decoded.startsWith('//');
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.username || parsed.password) return false;
      return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'blob:';
    } catch {
      return false;
    }
  }

  private async loadBufferAndPlay(
    rawSourceUrl: string,
    loop: boolean,
    token: number = this.playbackToken
  ): Promise<void> {
    const useProtected = canUseProtectedAudio(rawSourceUrl);
    let sourceUrl = resolveMediaUrl(rawSourceUrl);
    let blobRevoke: (() => void) | null = null;

    if (useProtected) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      if (this.activeFetchController) {
        this.activeFetchController.abort();
      }
      this.activeFetchController = controller;
      this.isTrackLoading = true;
      this.onStateChange?.();
      try {
        const protectedResult = await fetchProtectedAudioBlobUrl(rawSourceUrl, controller?.signal);
        if (token !== this.playbackToken || controller?.signal.aborted) {
          protectedResult?.revoke();
          return;
        }
        if (protectedResult) {
          sourceUrl = protectedResult.blobUrl;
          blobRevoke = protectedResult.revoke;
        } else if (isProtectedAudioRequired()) {
          throw new Error('Protected audio ticket unavailable');
        }
      } catch {
        if (token !== this.playbackToken || controller?.signal.aborted) return;
        if (isProtectedAudioRequired()) {
          this.isTrackLoading = false;
          if (this.synth) {
            this.synth.start(this.currentConfig?.trackId || 'starry-night');
          }
          this.onStateChange?.();
          return;
        }
      } finally {
        if (this.activeFetchController === controller) {
          this.activeFetchController = null;
        }
        if (token === this.playbackToken) {
          this.isTrackLoading = false;
        }
      }
    }

    if (!this.ctx || !this.isSafeAudioSourceUrl(sourceUrl)) {
      blobRevoke?.();
      return;
    }

    const isPlaylist = this.activePlaylist.length > 1;
    const elementLoop = this.repeatMode === 'one' || (loop && !isPlaylist);

    const canUseMediaElement =
      typeof Audio !== 'undefined' &&
      typeof this.ctx.createMediaElementSource === 'function' &&
      Boolean(this.sourceGain);

    if (canUseMediaElement) {
      try {
        const audioEl = new Audio();
        audioEl.crossOrigin = 'anonymous';
        audioEl.loop = elementLoop;
        audioEl.preload = 'auto';
        audioEl.volume = 1.0;
        audioEl.muted = this.muted;
        try {
          (audioEl as unknown as { playsInline?: boolean }).playsInline = true;
          audioEl.setAttribute?.('playsinline', '');
          audioEl.setAttribute?.('webkit-playsinline', '');
        } catch {}

        const mediaNode = this.ctx.createMediaElementSource(audioEl);
        mediaNode.connect(this.sourceGain!);

        const handleMediaError = () => {
          if (token !== this.playbackToken || this.activeMediaElement !== audioEl) return;
          this.cleanupMediaElement();
          if (isPlaylist && this.playlistQueue.length > 0) {
            void this.advancePlaylist(token);
            return;
          }
          if (this.synth) {
            const slug = this.currentConfig?.trackId || 'starry-night';
            this.synth.start(slug);
          }
        };

        const handleEnded = () => {
          if (token !== this.playbackToken || this.activeMediaElement !== audioEl) return;
          if (this.repeatMode === 'one') {
            audioEl.currentTime = 0;
            void audioEl.play().catch(() => {});
            return;
          }
          if (isPlaylist) {
            void this.advancePlaylist(token);
            return;
          }
          if (this.loopEnabled) {
            audioEl.currentTime = 0;
            void audioEl.play().catch(() => {});
          }
        };

        const handleTimeUpdate = () => {
          if (token !== this.playbackToken || this.activeMediaElement !== audioEl) return;
          if (
            (this.repeatMode === 'one' || (!isPlaylist && this.loopEnabled)) &&
            Number.isFinite(audioEl.duration) &&
            audioEl.duration > 1 &&
            audioEl.currentTime >= audioEl.duration - 0.08
          ) {
            audioEl.currentTime = 0;
            if (audioEl.paused && !this.userPaused) {
              void audioEl.play().catch(() => {});
            }
          }
        };

        const handleMediaStateChange = () => {
          if (token !== this.playbackToken || this.activeMediaElement !== audioEl) return;
          this.onStateChange?.();
        };

        audioEl.addEventListener('error', handleMediaError);
        audioEl.addEventListener('ended', handleEnded);
        audioEl.addEventListener('timeupdate', handleTimeUpdate);
        audioEl.addEventListener('loadedmetadata', handleMediaStateChange);
        audioEl.addEventListener('play', handleMediaStateChange);
        audioEl.addEventListener('pause', handleMediaStateChange);
        this.activeMediaElement = audioEl;
        this.activeMediaSourceNode = mediaNode;
        this.activeBlobRevoke = blobRevoke;
        this.pendingMediaUrl = sourceUrl;
        this.activeMediaCleanup = () => {
          audioEl.removeEventListener('error', handleMediaError);
          audioEl.removeEventListener('ended', handleEnded);
          audioEl.removeEventListener('timeupdate', handleTimeUpdate);
          audioEl.removeEventListener('loadedmetadata', handleMediaStateChange);
          audioEl.removeEventListener('play', handleMediaStateChange);
          audioEl.removeEventListener('pause', handleMediaStateChange);
        };

        this.activatePendingMediaPlayback();
        this.onStateChange?.();
        return;
      } catch {
        blobRevoke?.();
        blobRevoke = null;
        this.cleanupMediaElement();
      }
    }

    blobRevoke?.();
    if (typeof fetch === 'undefined') return;

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    if (this.activeFetchController) {
      this.activeFetchController.abort();
    }
    this.activeFetchController = controller;
    const fetchTimeout = controller ? setTimeout(() => controller.abort(), 20_000) : null;

    try {
      const response = await fetch(
        sourceUrl,
        controller
          ? { signal: controller.signal, credentials: 'same-origin' }
          : { credentials: 'same-origin' }
      );
      if (token !== this.playbackToken || controller?.signal.aborted) return;
      if (response.ok === false) {
        throw new Error(`HTTP ${response.status}`);
      }
      const contentType = String(response.headers?.get?.('content-type') || '').toLowerCase();
      if (
        contentType.includes('text/html') ||
        contentType.includes('text/plain') ||
        contentType.includes('application/json') ||
        contentType.includes('application/xml') ||
        contentType.startsWith('image/')
      ) {
        throw new Error(`Invalid audio content-type: ${contentType}`);
      }
      const contentLength = Number(response.headers?.get?.('content-length') ?? 0);
      if (Number.isFinite(contentLength) && contentLength > AudioManager.MAX_AUDIO_BUFFER_BYTES) {
        throw new Error(`Audio asset exceeds ${AudioManager.MAX_AUDIO_BUFFER_BYTES} byte client cap`);
      }

      const arrayBuffer = await response.arrayBuffer();
      if (token !== this.playbackToken || controller?.signal.aborted || !this.ctx) return;
      if (arrayBuffer.byteLength > AudioManager.MAX_AUDIO_BUFFER_BYTES) {
        throw new Error(`Audio buffer exceeds ${AudioManager.MAX_AUDIO_BUFFER_BYTES} byte client cap`);
      }
      const decodedBuffer = await this.ctx.decodeAudioData(arrayBuffer);
      if (token !== this.playbackToken || controller?.signal.aborted || !this.ctx) return;

      if (elementLoop) {
        // Apply 50ms equal-power cosine window seam crossfade
        applyCosineSeamCrossfade(decodedBuffer, 0.05);
      }

      const sourceNode = this.ctx.createBufferSource();
      sourceNode.buffer = decodedBuffer;
      sourceNode.loop = elementLoop;

      if (isPlaylist) {
        sourceNode.onended = () => {
          if (token === this.playbackToken && this.activeBufferSource === sourceNode) {
            void this.advancePlaylist(token);
          }
        };
      }

      if (this.sourceGain) {
        sourceNode.connect(this.sourceGain);
      }

      sourceNode.start();
      this.activeBufferSource = sourceNode;
    } catch {
      if (token !== this.playbackToken) return;
      // Fallback to procedural generative ambient synthesizer when audio file is 404 or unavailable
      if (this.synth) {
        const slug = this.currentConfig?.trackId || 'starry-night';
        this.synth.start(slug);
      }
    } finally {
      if (fetchTimeout !== null) {
        clearTimeout(fetchTimeout);
      }
      if (this.activeFetchController === controller) {
        this.activeFetchController = null;
      }
    }
  }

  private cleanupMediaElement(): void {
    if (this.deferredLoadTimer) {
      clearTimeout(this.deferredLoadTimer);
      this.deferredLoadTimer = null;
    }
    this.pendingMediaUrl = null;
    if (this.activeMediaCleanup) {
      try {
        this.activeMediaCleanup();
      } catch {}
      this.activeMediaCleanup = null;
    }
    if (this.activeMediaSourceNode) {
      try {
        this.activeMediaSourceNode.disconnect();
      } catch {}
      this.activeMediaSourceNode = null;
    }
    if (this.activeMediaElement) {
      try {
        this.activeMediaElement.pause();
        this.activeMediaElement.removeAttribute('src');
        this.activeMediaElement.load();
      } catch {}
      this.activeMediaElement = null;
    }
    if (this.activeBlobRevoke) {
      this.activeBlobRevoke();
      this.activeBlobRevoke = null;
    }
    this.isTrackLoading = false;
  }

  private stopCurrentAudio(bumpToken: boolean = true): void {
    if (this.activeFetchController) {
      this.activeFetchController.abort();
      this.activeFetchController = null;
    }
    if (bumpToken) {
      this.playbackToken++;
      this.activePlaylist = [];
      this.playlistQueue = [];
      this.trackHistory = [];
      this.activeTrackUrl = null;
    }
    if (this.synth) {
      this.synth.stop();
    }
    this.cleanupMediaElement();
    if (this.activeBufferSource) {
      try {
        this.activeBufferSource.stop();
        this.activeBufferSource.disconnect();
      } catch {
        // Ignore errors if source already ended
      }
      this.activeBufferSource = null;
    }
  }

  /**
   * Sets volume with logarithmic mapping: Gain = (volume / 100)^2.2
   * @param volume Linear volume in range [0.0 - 1.0] or [0 - 100]
   */
  public setVolume(volume: number): void {
    const normalized = volume > 1.0 ? volume / 100.0 : volume;
    this.currentVolume = Math.max(0, Math.min(1.0, normalized));

    if (!this.muted && this.masterGain && this.ctx) {
      const targetGain = calculateLogarithmicGain(this.currentVolume);
      try {
        if (typeof this.masterGain.gain.cancelScheduledValues === 'function') {
          this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        }
        // Click-free 100ms micro-fade
        this.masterGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.05);
      } catch {
        this.masterGain.gain.value = targetGain;
      }
    }
    this.onStateChange?.();
  }

  /**
   * Toggles or sets mute state with a click-free 100ms micro-fade.
   */
  public setMute(mute: boolean): void {
    this.muted = Boolean(mute);
    if (!this.muted) {
      if (this.currentVolume <= 0.001) {
        this.currentVolume = this.currentConfig?.defaultVolume ?? 0.65;
      }
      this.userPaused = false;
      this.markUserGesture();
    }

    if (this.activeMediaElement) {
      this.activeMediaElement.muted = this.muted;
    }

    if (this.masterGain && this.ctx) {
      const targetGain = this.muted ? 0 : calculateLogarithmicGain(this.currentVolume);
      try {
        if (typeof this.masterGain.gain.cancelScheduledValues === 'function') {
          this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        }
        // Micro-fade using exponential time constant ~0.05s
        this.masterGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.05);
      } catch {
        this.masterGain.gain.value = targetGain;
      }
    }

    if (!this.muted) {
      if (this.isContextBlocked()) {
        void this.resume();
      } else {
        this.activatePendingMediaPlayback();
      }
      if (
        !this.activeMediaElement &&
        !this.activeBufferSource &&
        !this.synth?.playing &&
        this.currentConfig &&
        !this.isTrackLoading
      ) {
        void this.loadAndPlay(this.currentConfig);
      }
    }
    this.onStateChange?.();
  }

  public getVelocityModulatedGain(): number {
    return this.windGain?.gain?.value ?? this.currentWindGain;
  }

  public updateSpatialState(camera: any, speed: number): void {
    const clampedSpeed = Number.isFinite(speed) ? Math.max(0, speed) : 0;
    const targetWind = Math.min(1.0, 0.15 + (clampedSpeed / 7.0) * 0.55);
    this.currentWindGain = targetWind;

    if (this.windGain && this.ctx && Math.abs(targetWind - this.lastAppliedWindGain) >= 0.004) {
      this.lastAppliedWindGain = targetWind;
      try {
        this.windGain.gain.setTargetAtTime(targetWind, this.ctx.currentTime, 0.05);
      } catch {
        this.windGain.gain.value = targetWind;
      }
    }

    if (this.ctx?.listener && camera?.rotation) {
      const listener = this.ctx.listener as any;
      const yaw = Number.isFinite(camera.rotation.y) ? camera.rotation.y : 0;
      const pitch = Number.isFinite(camera.rotation.x) ? camera.rotation.x : 0;
      const fx = -Math.sin(yaw) * Math.cos(pitch);
      const fy = Math.sin(pitch);
      const fz = -Math.cos(yaw) * Math.cos(pitch);
      const delta =
        Math.abs(fx - this.lastListenerFx) +
        Math.abs(fy - this.lastListenerFy) +
        Math.abs(fz - this.lastListenerFz);
      if (!Number.isFinite(delta) || delta >= 0.002) {
        this.lastListenerFx = fx;
        this.lastListenerFy = fy;
        this.lastListenerFz = fz;
        try {
          if (listener.forwardX && typeof listener.forwardX.value === 'number') {
            listener.forwardX.value = fx;
            listener.forwardY.value = fy;
            listener.forwardZ.value = fz;
          } else if (typeof listener.setOrientation === 'function') {
            listener.setOrientation(fx, fy, fz, 0, 1, 0);
          }
        } catch {
          // Ignore spatial listener browser implementation differences
        }
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.currentVolume;
  }

  public getAudioContext(): AudioContext | null {
    return this.ctx;
  }

  public getProceduralSynth(): ProceduralAmbientSynth | null {
    return this.synth;
  }

  /**
   * Extracts real-time FFT energy across low (bass), mid, and high (treble) frequency ranges.
   * Normalized to [0.0 - 1.0].
   */
  public getFFTEnergy(): { bass: number; mid: number; treble: number } {
    const out = this.fftEnergyOut;
    if (!this.analyser || !this.fftDataArray) {
      out.bass = 0;
      out.mid = 0;
      out.treble = 0;
      return out;
    }

    try {
      this.analyser.getByteFrequencyData(this.fftDataArray);

      const totalBins = this.fftDataArray.length; // 32 bins
      if (totalBins === 0) {
        out.bass = 0;
        out.mid = 0;
        out.treble = 0;
        return out;
      }

      // Frequency distribution across 32 bins:
      // Bass: bins 0..3 (~0 to ~250 Hz)
      // Mid: bins 4..15 (~250 to ~2500 Hz)
      // Treble: bins 16..31 (~2500 to ~16000 Hz)
      const bassEnd = Math.min(4, totalBins);
      const midEnd = Math.min(16, totalBins);

      let sumBass = 0;
      let countBass = 0;
      for (let i = 0; i < bassEnd; i++) {
        sumBass += this.fftDataArray[i];
        countBass++;
      }

      let sumMid = 0;
      let countMid = 0;
      for (let i = bassEnd; i < midEnd; i++) {
        sumMid += this.fftDataArray[i];
        countMid++;
      }

      let sumTreble = 0;
      let countTreble = 0;
      for (let i = midEnd; i < totalBins; i++) {
        sumTreble += this.fftDataArray[i];
        countTreble++;
      }

      out.bass = countBass > 0 ? (sumBass / countBass) / 255 : 0;
      out.mid = countMid > 0 ? (sumMid / countMid) / 255 : 0;
      out.treble = countTreble > 0 ? (sumTreble / countTreble) / 255 : 0;

      return out;
    } catch {
      out.bass = 0;
      out.mid = 0;
      out.treble = 0;
      return out;
    }
  }

  /**
   * Completely tears down audio manager, synth, active nodes, and event listeners.
   */
  public dispose(): void {
    this.stopCurrentAudio();

    if (this.synth) {
      this.synth.dispose();
      this.synth = null;
    }

    // Remove gesture unlock listeners
    const target = typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null);
    if (target && typeof target.removeEventListener === 'function') {
      for (const { event, handler } of this.gestureListeners) {
        target.removeEventListener(event, handler);
      }
    }
    this.gestureListeners = [];

    // Remove visibilitychange listener
    if (typeof document !== 'undefined' && this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }

    // Disconnect audio nodes
    if (this.analyser) {
      try {
        this.analyser.disconnect();
      } catch {}
      this.analyser = null;
    }

    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {}
      this.masterGain = null;
    }

    if (this.windGain) {
      try {
        this.windGain.disconnect();
      } catch {}
      this.windGain = null;
    }

    if (this.sourceGain) {
      try {
        this.sourceGain.disconnect();
      } catch {}
      this.sourceGain = null;
    }

    // Close AudioContext if owned and open (shared unlocked context stays alive across map mounts)
    if (this.ownsAudioContext && this.ctx && typeof this.ctx.close === 'function') {
      try {
        this.ctx.close().catch(() => {});
      } catch {}
    }
    this.ctx = null;
  }
}
