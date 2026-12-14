import type {
  CharacterId,
  ComboKeywordType,
  InteractionId,
  LocomotionMode,
  SignatureVfxType,
} from '../../shared/types/multiplayer';

/**
 * Procedural 8-bit / chiptune WebAudio SFX synthesizer with proximity attenuation,
 * silent-meeting mode support, and autoplay-safe initialization.
 */
export class ProximityAudioEngine {
  private static readonly MAX_ACTIVE_VOICES = 24;

  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private silentMode = false;
  private volume = 0.55;
  private lastUiHoverAt = 0;
  private activeVoices = 0;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncMasterGain();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setSilentMode(silentMode: boolean): void {
    this.silentMode = silentMode;
    this.syncMasterGain();
  }

  public isSilentMode(): boolean {
    return this.silentMode;
  }

  public setMasterVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.55));
    this.syncMasterGain();
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  public dispose(): void {
    this.activeVoices = 0;
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {}
      this.masterGain = null;
    }
    if (this.ctx) {
      try {
        this.ctx.close().catch(() => {});
      } catch {}
      this.ctx = null;
    }
  }

  private lastBoopAudioAt = 0;

  public playBoop(proximityGain = 1): void {
    const gain = this.resolveGain(proximityGain);
    if (gain <= 0.005) return;

    // Prevent harsh overlapping sound spam in dense 1,000-user crowds
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastBoopAudioAt < 280) return;
    this.lastBoopAudioAt = now;

    // Soft, pleasant water-drop / warm kalimba chime (pure sine, zero harsh square wave)
    this.playSequence([
      { freq: 523.25, dur: 0.09, delay: 0, type: 'sine', gain: gain * 0.16, slideTo: 587.33 },
      { freq: 783.99, dur: 0.12, delay: 0.045, type: 'sine', gain: gain * 0.09, slideTo: 783.99 },
    ]);
  }

  public playDomino(proximityGain = 1): void {
    const gain = this.resolveGain(proximityGain);
    if (gain <= 0.005) return;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    this.playSequence(
      notes.map((freq, idx) => ({
        freq,
        dur: 0.08,
        delay: idx * 0.05,
        type: 'square' as OscillatorType,
        gain: gain * (0.24 - idx * 0.03),
      }))
    );
  }

  public playComboFanfare(kind: ComboKeywordType): void {
    const gain = this.resolveGain(1);
    if (gain <= 0.005) return;

    if (kind === 'deal') {
      // Crisp coin + major victory fanfare
      this.playSequence([
        { freq: 523.25, dur: 0.08, delay: 0, type: 'square', gain: gain * 0.26 },
        { freq: 659.25, dur: 0.08, delay: 0.07, type: 'square', gain: gain * 0.26 },
        { freq: 783.99, dur: 0.09, delay: 0.14, type: 'square', gain: gain * 0.28 },
        { freq: 1046.5, dur: 0.26, delay: 0.22, type: 'triangle', gain: gain * 0.42 },
      ]);
      return;
    }

    if (kind === 'fire') {
      // Energetic rising power arpeggio
      this.playSequence([
        { freq: 440, dur: 0.07, delay: 0, type: 'sawtooth', gain: gain * 0.22 },
        { freq: 554.37, dur: 0.07, delay: 0.06, type: 'sawtooth', gain: gain * 0.22 },
        { freq: 659.25, dur: 0.07, delay: 0.12, type: 'square', gain: gain * 0.26 },
        { freq: 880, dur: 0.12, delay: 0.18, type: 'square', gain: gain * 0.28 },
        { freq: 1174.66, dur: 0.24, delay: 0.27, type: 'triangle', gain: gain * 0.38 },
      ]);
      return;
    }

    if (kind === 'rip') {
      // Comedic retro descending wah-wah
      this.playSequence([
        { freq: 392, dur: 0.12, delay: 0, type: 'sawtooth', gain: gain * 0.24, slideTo: 369.99 },
        { freq: 349.23, dur: 0.12, delay: 0.13, type: 'sawtooth', gain: gain * 0.24, slideTo: 329.63 },
        { freq: 311.13, dur: 0.14, delay: 0.26, type: 'sawtooth', gain: gain * 0.24, slideTo: 293.66 },
        { freq: 261.63, dur: 0.3, delay: 0.4, type: 'triangle', gain: gain * 0.35, slideTo: 196 },
      ]);
      return;
    }

    // Community Emote Sync fanfare
    this.playSequence([
      { freq: 587.33, dur: 0.075, delay: 0, type: 'triangle', gain: gain * 0.32 },
      { freq: 739.99, dur: 0.075, delay: 0.07, type: 'triangle', gain: gain * 0.32 },
      { freq: 880, dur: 0.085, delay: 0.14, type: 'square', gain: gain * 0.22 },
      { freq: 1174.66, dur: 0.22, delay: 0.22, type: 'triangle', gain: gain * 0.36 },
    ]);
  }

  public playMicroEventClaim(): void {
    const gain = this.resolveGain(1);
    if (gain <= 0.005) return;

    const arp = [659.25, 783.99, 987.77, 1318.51, 1567.98];
    this.playSequence(
      arp.map((freq, i) => ({
        freq,
        dur: i === arp.length - 1 ? 0.24 : 0.065,
        delay: i * 0.055,
        type: (i % 2 === 0 ? 'square' : 'triangle') as OscillatorType,
        gain: gain * (i === arp.length - 1 ? 0.34 : 0.22),
      }))
    );
  }

  public playChatBlip(proximityGain = 1): void {
    const gain = this.resolveGain(proximityGain);
    if (gain <= 0.005) return;

    this.playSequence([
      { freq: 680, dur: 0.038, delay: 0, type: 'triangle', gain: gain * 0.22, slideTo: 820 },
    ]);
  }

  public playUiHover(): void {
    const gain = this.resolveGain(0.45);
    if (gain <= 0.005) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastUiHoverAt < 45) return;
    this.lastUiHoverAt = nowMs;
    this.playSequence([
      { freq: 740, dur: 0.025, delay: 0, type: 'sine', gain: gain * 0.16, slideTo: 860 },
    ], false);
  }

  public playUiSelect(): void {
    const gain = this.resolveGain(0.7);
    if (gain <= 0.005) return;
    this.playSequence([
      { freq: 587.33, dur: 0.04, delay: 0, type: 'triangle', gain: gain * 0.26, slideTo: 880 },
      { freq: 880, dur: 0.055, delay: 0.035, type: 'sine', gain: gain * 0.22 },
    ]);
  }

  public playInteractionSfx(interactionId: InteractionId, proximityGain = 1): void {
    const gain = this.resolveGain(proximityGain);
    if (gain <= 0.005) return;

    switch (interactionId) {
      case 'bonk-tap':
        this.playSequence([
          { freq: 220, dur: 0.09, delay: 0, type: 'triangle', gain: gain * 0.44, slideTo: 98 },
          { freq: 523.25, dur: 0.06, delay: 0.04, type: 'square', gain: gain * 0.18 },
        ]);
        break;
      case 'high-five':
      case 'group-cheer':
      case 'confetti-pop':
      case 'fist-bump':
      case 'victory-jump':
      case 'party-popper':
        this.playSequence([
          { freq: 523.25, dur: 0.055, delay: 0, type: 'triangle', gain: gain * 0.3 },
          { freq: 659.25, dur: 0.055, delay: 0.05, type: 'triangle', gain: gain * 0.3 },
          { freq: 1046.5, dur: 0.14, delay: 0.1, type: 'sine', gain: gain * 0.32 },
        ]);
        break;
      case 'stonks-pump':
        this.playSequence([
          { freq: 523.25, dur: 0.05, delay: 0, type: 'square', gain: gain * 0.2 },
          { freq: 783.99, dur: 0.055, delay: 0.05, type: 'square', gain: gain * 0.22 },
          { freq: 1046.5, dur: 0.15, delay: 0.1, type: 'triangle', gain: gain * 0.3, slideTo: 1567.98 },
        ]);
        break;
      case 'slime-bounce':
        this.playSequence([
          { freq: 196, dur: 0.11, delay: 0, type: 'sine', gain: gain * 0.36, slideTo: 622.25 },
          { freq: 329.63, dur: 0.09, delay: 0.09, type: 'sine', gain: gain * 0.26, slideTo: 523.25 },
        ]);
        break;
      case 'zen-meditate':
      case 'sit-chill':
      case 'tea-zen':
      case 'ocean-float':
      case 'moon-gaze':
      case 'forest-nap':
      case 'star-wish':
      case 'coffee-break':
      case 'this-is-fine':
      case 'aqua-blush':
        this.playSequence([
          { freq: 392, dur: 0.14, delay: 0, type: 'sine', gain: gain * 0.28, slideTo: 523.25 },
          { freq: 587.33, dur: 0.22, delay: 0.1, type: 'sine', gain: gain * 0.22 },
        ]);
        break;
      case 'rocket-launch':
        this.playSequence([
          { freq: 220, dur: 0.14, delay: 0, type: 'sawtooth', gain: gain * 0.24, slideTo: 659.25 },
          { freq: 659.25, dur: 0.18, delay: 0.12, type: 'triangle', gain: gain * 0.28, slideTo: 1174.66 },
        ]);
        break;
      case 'rock-out':
      case 'bongo-jam':
      case 'pedro-spin':
      case 'maxwell-loop':
      case 'uiia-spin':
      case 'cow-boogie':
      case 'keyboard-jam':
        this.playSequence([
          { freq: 329.63, dur: 0.06, delay: 0, type: 'square', gain: gain * 0.2 },
          { freq: 440, dur: 0.06, delay: 0.06, type: 'square', gain: gain * 0.2 },
          { freq: 659.25, dur: 0.1, delay: 0.12, type: 'triangle', gain: gain * 0.28 },
        ]);
        break;
      case 'goose-honk':
        this.playSequence([
          { freq: 311.13, dur: 0.08, delay: 0, type: 'sawtooth', gain: gain * 0.24, slideTo: 277.18 },
          { freq: 349.23, dur: 0.11, delay: 0.09, type: 'sawtooth', gain: gain * 0.26, slideTo: 293.66 },
        ]);
        break;
      case 'noot-noot':
        this.playSequence([
          { freq: 466.16, dur: 0.075, delay: 0, type: 'triangle', gain: gain * 0.34, slideTo: 493.88 },
          { freq: 466.16, dur: 0.11, delay: 0.085, type: 'triangle', gain: gain * 0.36, slideTo: 440 },
        ]);
        break;
      case 'marmot-scream':
        this.playSequence([
          { freq: 392, dur: 0.09, delay: 0, type: 'sawtooth', gain: gain * 0.22, slideTo: 783.99 },
          { freq: 783.99, dur: 0.16, delay: 0.08, type: 'sawtooth', gain: gain * 0.24, slideTo: 880 },
        ]);
        break;
      case 'borzoi-reach':
        this.playSequence([
          { freq: 261.63, dur: 0.24, delay: 0, type: 'triangle', gain: gain * 0.28, slideTo: 987.77 },
        ]);
        break;
      case 'grumpy-nope':
        this.playSequence([
          { freq: 246.94, dur: 0.09, delay: 0, type: 'sawtooth', gain: gain * 0.22, slideTo: 164.81 },
          { freq: 185, dur: 0.11, delay: 0.085, type: 'triangle', gain: gain * 0.24, slideTo: 146.83 },
        ]);
        break;
      case 'tea-toast':
      case 'pizza-party':
      case 'crown-bow':
      case 'eureka-idea':
      case 'moo-chomp':
      case 'im-fine-like':
      case 'corgi-shake':
      case 'red-panda-boo':
        this.playSequence([
          { freq: 587.33, dur: 0.07, delay: 0, type: 'sine', gain: gain * 0.28 },
          { freq: 783.99, dur: 0.07, delay: 0.06, type: 'sine', gain: gain * 0.28 },
          { freq: 1174.66, dur: 0.14, delay: 0.12, type: 'triangle', gain: gain * 0.26 },
        ]);
        break;
      case 'spin-twirl':
      case 'backflip':
      case 'dab-pose':
      case 'deal-shades':
      case 'side-eye':
        this.playSequence([
          { freq: 440, dur: 0.055, delay: 0, type: 'triangle', gain: gain * 0.28, slideTo: 783.99 },
          { freq: 987.77, dur: 0.08, delay: 0.05, type: 'sine', gain: gain * 0.24 },
        ]);
        break;
      case 'ghost-boo':
      case 'violin-cry':
        this.playSequence([
          { freq: 587.33, dur: 0.09, delay: 0, type: 'sine', gain: gain * 0.26, slideTo: 440 },
          { freq: 493.88, dur: 0.13, delay: 0.085, type: 'sine', gain: gain * 0.22, slideTo: 392 },
        ]);
        break;
      case 'wave-hi':
      case 'gg-salute':
      case 'salad-nope':
        this.playSequence([
          { freq: 523.25, dur: 0.06, delay: 0, type: 'triangle', gain: gain * 0.28, slideTo: 783.99 },
          { freq: 783.99, dur: 0.09, delay: 0.055, type: 'sine', gain: gain * 0.24 },
        ]);
        break;
      default: {
        const _exhaustive: never = interactionId;
        void _exhaustive;
        this.playSequence([
          { freq: 523.25, dur: 0.06, delay: 0, type: 'triangle', gain: gain * 0.28, slideTo: 783.99 },
          { freq: 783.99, dur: 0.09, delay: 0.055, type: 'sine', gain: gain * 0.24 },
        ]);
        break;
      }
    }
  }

  public playActionSfx(characterId: CharacterId, proximityGain = 1): void {
    const gain = this.resolveGain(proximityGain);
    if (gain <= 0.005) return;

    switch (characterId) {
      case 'meo-huh':
        // Confused upward "huh?" chirp
        this.playSequence([
          { freq: 440, dur: 0.07, delay: 0, type: 'triangle', gain: gain * 0.34, slideTo: 698.46 },
          { freq: 698.46, dur: 0.09, delay: 0.08, type: 'sine', gain: gain * 0.28, slideTo: 880 },
        ]);
        break;
      case 'shiba-wheelchair':
        // Turbo exhaust rev
        this.playSequence([
          { freq: 130.81, dur: 0.14, delay: 0, type: 'sawtooth', gain: gain * 0.25, slideTo: 329.63 },
          { freq: 329.63, dur: 0.14, delay: 0.12, type: 'square', gain: gain * 0.2, slideTo: 523.25 },
        ]);
        break;
      case 'vit-cam-dao':
        // Sharp metallic slash
        this.playSequence([
          { freq: 987.77, dur: 0.05, delay: 0, type: 'sawtooth', gain: gain * 0.24, slideTo: 392 },
          { freq: 1318.51, dur: 0.06, delay: 0.055, type: 'square', gain: gain * 0.2, slideTo: 523.25 },
        ]);
        break;
      case 'capybara-chill':
        // Cozy water plink
        this.playSequence([
          { freq: 392, dur: 0.09, delay: 0, type: 'sine', gain: gain * 0.38, slideTo: 523.25 },
          { freq: 587.33, dur: 0.14, delay: 0.09, type: 'sine', gain: gain * 0.32 },
        ]);
        break;
      case 'cheems-buff':
        // Heavy BONK thud + ring
        this.playSequence([
          { freq: 196, dur: 0.11, delay: 0, type: 'triangle', gain: gain * 0.48, slideTo: 82.41 },
          { freq: 440, dur: 0.08, delay: 0.03, type: 'square', gain: gain * 0.22, slideTo: 220 },
        ]);
        break;
      case 'meo-bongo':
        // Rapid double bongo tap
        this.playSequence([
          { freq: 246.94, dur: 0.06, delay: 0, type: 'triangle', gain: gain * 0.42, slideTo: 185 },
          { freq: 329.63, dur: 0.06, delay: 0.085, type: 'triangle', gain: gain * 0.42, slideTo: 246.94 },
          { freq: 293.66, dur: 0.07, delay: 0.17, type: 'triangle', gain: gain * 0.4, slideTo: 220 },
        ]);
        break;
      case 'tieu-ky-lan':
        // Rainbow star chime
        this.playSequence([
          { freq: 659.25, dur: 0.06, delay: 0, type: 'triangle', gain: gain * 0.3 },
          { freq: 880, dur: 0.06, delay: 0.05, type: 'triangle', gain: gain * 0.3 },
          { freq: 1046.5, dur: 0.06, delay: 0.1, type: 'triangle', gain: gain * 0.3 },
          { freq: 1318.51, dur: 0.14, delay: 0.15, type: 'sine', gain: gain * 0.32 },
        ]);
        break;
      case 'tieu-thanh-long':
        // Mystic jade shimmer
        this.playSequence([
          { freq: 523.25, dur: 0.1, delay: 0, type: 'sine', gain: gain * 0.34, slideTo: 783.99 },
          { freq: 1046.5, dur: 0.16, delay: 0.08, type: 'triangle', gain: gain * 0.26 },
        ]);
        break;
      case 'ho-ly-chin-duoi':
        // Delicate pentatonic sakura pluck
        this.playSequence([
          { freq: 587.33, dur: 0.07, delay: 0, type: 'sine', gain: gain * 0.32 },
          { freq: 659.25, dur: 0.07, delay: 0.06, type: 'sine', gain: gain * 0.3 },
          { freq: 880, dur: 0.13, delay: 0.12, type: 'triangle', gain: gain * 0.28 },
        ]);
        break;
      case 'tieu-phuong-hoang':
        // Solar flare whoosh chirp
        this.playSequence([
          { freq: 440, dur: 0.09, delay: 0, type: 'sawtooth', gain: gain * 0.2, slideTo: 880 },
          { freq: 880, dur: 0.14, delay: 0.07, type: 'triangle', gain: gain * 0.3, slideTo: 1318.51 },
        ]);
        break;
      case 'meo-than-tai':
        // Double coin jingle
        this.playSequence([
          { freq: 987.77, dur: 0.055, delay: 0, type: 'square', gain: gain * 0.22 },
          { freq: 1318.51, dur: 0.14, delay: 0.055, type: 'square', gain: gain * 0.24 },
          { freq: 1567.98, dur: 0.14, delay: 0.13, type: 'triangle', gain: gain * 0.28 },
        ]);
        break;
      case 'robot-thu-cung':
        // 8-bit holo scan beep-boop
        this.playSequence([
          { freq: 880, dur: 0.045, delay: 0, type: 'square', gain: gain * 0.2 },
          { freq: 1174.66, dur: 0.045, delay: 0.055, type: 'square', gain: gain * 0.2 },
          { freq: 659.25, dur: 0.07, delay: 0.11, type: 'square', gain: gain * 0.2 },
          { freq: 1318.51, dur: 0.1, delay: 0.18, type: 'square', gain: gain * 0.2 },
        ]);
        break;
      case 'pepe-sadge':
      case 'meo-khoc-chuoi':
        this.playSequence([
          { freq: 493.88, dur: 0.09, delay: 0, type: 'sine', gain: gain * 0.28, slideTo: 392 },
          { freq: 392, dur: 0.13, delay: 0.09, type: 'sine', gain: gain * 0.24, slideTo: 329.63 },
        ]);
        break;
      case 'doge-classic':
        this.playSequence([
          { freq: 523.25, dur: 0.06, delay: 0, type: 'triangle', gain: gain * 0.34, slideTo: 659.25 },
          { freq: 783.99, dur: 0.1, delay: 0.06, type: 'triangle', gain: gain * 0.3 },
        ]);
        break;
      case 'nyan-pop':
        this.playSequence([
          { freq: 659.25, dur: 0.05, delay: 0, type: 'square', gain: gain * 0.2 },
          { freq: 783.99, dur: 0.05, delay: 0.05, type: 'square', gain: gain * 0.2 },
          { freq: 987.77, dur: 0.05, delay: 0.1, type: 'square', gain: gain * 0.2 },
          { freq: 1046.5, dur: 0.09, delay: 0.15, type: 'triangle', gain: gain * 0.26 },
        ]);
        break;
      case 'hac-long-nhi':
        this.playSequence([
          { freq: 196, dur: 0.1, delay: 0, type: 'sawtooth', gain: gain * 0.22, slideTo: 329.63 },
          { freq: 587.33, dur: 0.14, delay: 0.08, type: 'triangle', gain: gain * 0.28 },
        ]);
        break;
      case 'meo-popcat':
        this.playSequence([
          { freq: 392, dur: 0.045, delay: 0, type: 'sine', gain: gain * 0.34, slideTo: 783.99 },
        ]);
        break;
      case 'ech-uong-tra':
      case 'gau-truc-tre':
        this.playSequence([
          { freq: 349.23, dur: 0.08, delay: 0, type: 'sine', gain: gain * 0.3, slideTo: 440 },
          { freq: 523.25, dur: 0.12, delay: 0.07, type: 'sine', gain: gain * 0.26 },
        ]);
        break;
      case 'kim-quy-than':
        this.playSequence([
          { freq: 440, dur: 0.09, delay: 0, type: 'triangle', gain: gain * 0.3 },
          { freq: 659.25, dur: 0.14, delay: 0.08, type: 'sine', gain: gain * 0.3 },
        ]);
        break;
      case 'meo-bong-ma':
        this.playSequence([
          { freq: 659.25, dur: 0.09, delay: 0, type: 'sine', gain: gain * 0.28, slideTo: 987.77 },
          { freq: 880, dur: 0.12, delay: 0.08, type: 'sine', gain: gain * 0.22, slideTo: 659.25 },
        ]);
        break;
      case 'chuot-hamster-khoc':
        this.playSequence([
          { freq: 587.33, dur: 0.09, delay: 0, type: 'sine', gain: gain * 0.26, slideTo: 493.88 },
          { freq: 440, dur: 0.14, delay: 0.09, type: 'sine', gain: gain * 0.24, slideTo: 392 },
        ]);
        break;
      case 'canh-cut-dab':
        this.playSequence([
          { freq: 783.99, dur: 0.05, delay: 0, type: 'square', gain: gain * 0.2 },
          { freq: 1174.66, dur: 0.09, delay: 0.05, type: 'triangle', gain: gain * 0.28 },
        ]);
        break;
      case 'bach-tuoc-vui':
        this.playSequence([
          { freq: 440, dur: 0.06, delay: 0, type: 'sine', gain: gain * 0.3, slideTo: 659.25 },
          { freq: 659.25, dur: 0.08, delay: 0.06, type: 'sine', gain: gain * 0.28, slideTo: 880 },
        ]);
        break;
      case 'bach-ho-than':
        this.playSequence([
          { freq: 261.63, dur: 0.08, delay: 0, type: 'sawtooth', gain: gain * 0.22, slideTo: 523.25 },
          { freq: 880, dur: 0.12, delay: 0.07, type: 'square', gain: gain * 0.22 },
        ]);
        break;
      case 'ech-pepe-deal':
        this.playSequence([
          { freq: 523.25, dur: 0.055, delay: 0, type: 'square', gain: gain * 0.2 },
          { freq: 783.99, dur: 0.08, delay: 0.055, type: 'square', gain: gain * 0.2 },
          { freq: 1046.5, dur: 0.1, delay: 0.11, type: 'triangle', gain: gain * 0.26 },
        ]);
        break;
      case 'cho-shiba-hat':
        this.playSequence([
          { freq: 587.33, dur: 0.07, delay: 0, type: 'sine', gain: gain * 0.3, slideTo: 783.99 },
          { freq: 987.77, dur: 0.1, delay: 0.065, type: 'sine', gain: gain * 0.28 },
        ]);
        break;
      case 'tho-ngoc-trang':
        this.playSequence([
          { freq: 659.25, dur: 0.09, delay: 0, type: 'sine', gain: gain * 0.28 },
          { freq: 987.77, dur: 0.11, delay: 0.07, type: 'sine', gain: gain * 0.26 },
          { freq: 1318.51, dur: 0.14, delay: 0.14, type: 'triangle', gain: gain * 0.22 },
        ]);
        break;
      case 'tinh-linh-cay':
        this.playSequence([
          { freq: 493.88, dur: 0.07, delay: 0, type: 'triangle', gain: gain * 0.28 },
          { freq: 659.25, dur: 0.08, delay: 0.06, type: 'sine', gain: gain * 0.28 },
          { freq: 880, dur: 0.12, delay: 0.12, type: 'sine', gain: gain * 0.24 },
        ]);
        break;
      case 'gau-meo-pedro':
        this.playSequence([
          { freq: 523.25, dur: 0.06, delay: 0, type: 'square', gain: gain * 0.2 },
          { freq: 659.25, dur: 0.06, delay: 0.06, type: 'square', gain: gain * 0.22 },
          { freq: 783.99, dur: 0.06, delay: 0.12, type: 'triangle', gain: gain * 0.26 },
          { freq: 1046.5, dur: 0.12, delay: 0.18, type: 'triangle', gain: gain * 0.28 },
        ]);
        break;
      case 'ha-ma-moo-deng':
        this.playSequence([
          { freq: 293.66, dur: 0.06, delay: 0, type: 'sine', gain: gain * 0.34, slideTo: 523.25 },
          { freq: 659.25, dur: 0.08, delay: 0.06, type: 'triangle', gain: gain * 0.28 },
        ]);
        break;
      case 'cho-this-is-fine':
        this.playSequence([
          { freq: 392, dur: 0.11, delay: 0, type: 'sine', gain: gain * 0.28 },
          { freq: 493.88, dur: 0.14, delay: 0.1, type: 'sine', gain: gain * 0.24 },
        ]);
        break;
      case 'meo-an-rau':
        this.playSequence([
          { freq: 440, dur: 0.07, delay: 0, type: 'triangle', gain: gain * 0.28, slideTo: 349.23 },
          { freq: 587.33, dur: 0.09, delay: 0.07, type: 'square', gain: gain * 0.18 },
        ]);
        break;
      case 'meo-xoay-maxwell':
        this.playSequence([
          { freq: 587.33, dur: 0.055, delay: 0, type: 'triangle', gain: gain * 0.26 },
          { freq: 783.99, dur: 0.055, delay: 0.055, type: 'triangle', gain: gain * 0.26 },
          { freq: 880, dur: 0.09, delay: 0.11, type: 'sine', gain: gain * 0.28 },
        ]);
        break;
      case 'meo-khoc-like':
        this.playSequence([
          { freq: 523.25, dur: 0.07, delay: 0, type: 'sine', gain: gain * 0.28, slideTo: 440 },
          { freq: 659.25, dur: 0.09, delay: 0.075, type: 'triangle', gain: gain * 0.26 },
        ]);
        break;
      case 'meo-xoay-uiia':
        this.playSequence([
          { freq: 659.25, dur: 0.05, delay: 0, type: 'square', gain: gain * 0.18 },
          { freq: 880, dur: 0.05, delay: 0.05, type: 'square', gain: gain * 0.2 },
          { freq: 1174.66, dur: 0.08, delay: 0.1, type: 'triangle', gain: gain * 0.24 },
        ]);
        break;
      case 'cho-liec-mat':
        this.playSequence([
          { freq: 349.23, dur: 0.08, delay: 0, type: 'sawtooth', gain: gain * 0.18, slideTo: 523.25 },
          { freq: 783.99, dur: 0.07, delay: 0.08, type: 'triangle', gain: gain * 0.24 },
        ]);
        break;
      case 'ky-giong-hong':
        this.playSequence([
          { freq: 587.33, dur: 0.08, delay: 0, type: 'sine', gain: gain * 0.28, slideTo: 880 },
          { freq: 1046.5, dur: 0.11, delay: 0.07, type: 'sine', gain: gain * 0.24 },
        ]);
        break;
      case 'ngong-troll':
        this.playSequence([
          { freq: 329.63, dur: 0.06, delay: 0, type: 'sawtooth', gain: gain * 0.2, slideTo: 493.88 },
          { freq: 1318.51, dur: 0.12, delay: 0.065, type: 'triangle', gain: gain * 0.28 },
        ]);
        break;
      case 'corgi-lac-mong':
        this.playSequence([
          { freq: 523.25, dur: 0.05, delay: 0, type: 'triangle', gain: gain * 0.3, slideTo: 783.99 },
          { freq: 783.99, dur: 0.06, delay: 0.055, type: 'sine', gain: gain * 0.28, slideTo: 1046.5 },
        ]);
        break;
      case 'bo-sua-nhay':
        this.playSequence([
          { freq: 246.94, dur: 0.07, delay: 0, type: 'sawtooth', gain: gain * 0.2, slideTo: 196 },
          { freq: 587.33, dur: 0.06, delay: 0.07, type: 'square', gain: gain * 0.18 },
          { freq: 783.99, dur: 0.08, delay: 0.13, type: 'triangle', gain: gain * 0.24 },
        ]);
        break;
      case 'soc-het-to':
        this.playSequence([
          { freq: 440, dur: 0.09, delay: 0, type: 'sawtooth', gain: gain * 0.24, slideTo: 1174.66 },
          { freq: 1318.51, dur: 0.12, delay: 0.08, type: 'triangle', gain: gain * 0.28 },
        ]);
        break;
      case 'gau-truc-do':
        this.playSequence([
          { freq: 392, dur: 0.055, delay: 0, type: 'triangle', gain: gain * 0.3, slideTo: 659.25 },
          { freq: 880, dur: 0.08, delay: 0.06, type: 'sine', gain: gain * 0.26 },
        ]);
        break;
      case 'meo-ban-phim':
        this.playSequence([
          { freq: 523.25, dur: 0.045, delay: 0, type: 'square', gain: gain * 0.2 },
          { freq: 659.25, dur: 0.045, delay: 0.05, type: 'square', gain: gain * 0.2 },
          { freq: 783.99, dur: 0.045, delay: 0.1, type: 'square', gain: gain * 0.2 },
          { freq: 1046.5, dur: 0.09, delay: 0.15, type: 'triangle', gain: gain * 0.26 },
        ]);
        break;
      case 'dom-lua-be':
        this.playSequence([
          { freq: 523.25, dur: 0.06, delay: 0, type: 'triangle', gain: gain * 0.28, slideTo: 783.99 },
          { freq: 987.77, dur: 0.1, delay: 0.06, type: 'sine', gain: gain * 0.24 },
        ]);
        break;
      case 'khuc-go-mam':
        this.playSequence([
          { freq: 392, dur: 0.07, delay: 0, type: 'triangle', gain: gain * 0.3 },
          { freq: 523.25, dur: 0.08, delay: 0.06, type: 'sine', gain: gain * 0.28 },
          { freq: 659.25, dur: 0.11, delay: 0.12, type: 'sine', gain: gain * 0.24 },
        ]);
        break;
      case 'rai-ca-cute':
        this.playSequence([
          { freq: 587.33, dur: 0.06, delay: 0, type: 'sine', gain: gain * 0.3, slideTo: 880 },
          { freq: 1046.5, dur: 0.09, delay: 0.07, type: 'triangle', gain: gain * 0.24 },
        ]);
        break;
      case 'tinh-linh-may':
        this.playSequence([
          { freq: 659.25, dur: 0.08, delay: 0, type: 'sine', gain: gain * 0.25 },
          { freq: 880, dur: 0.09, delay: 0.07, type: 'sine', gain: gain * 0.25 },
          { freq: 1174.66, dur: 0.12, delay: 0.14, type: 'sine', gain: gain * 0.2 },
        ]);
        break;
      case 'nam-phat-sang':
        this.playSequence([
          { freq: 783.99, dur: 0.07, delay: 0, type: 'sine', gain: gain * 0.26 },
          { freq: 1046.5, dur: 0.1, delay: 0.065, type: 'sine', gain: gain * 0.26 },
          { freq: 1318.51, dur: 0.12, delay: 0.13, type: 'triangle', gain: gain * 0.2 },
        ]);
        break;
      case 'den-long-nho':
        this.playSequence([
          { freq: 523.25, dur: 0.08, delay: 0, type: 'sine', gain: gain * 0.28 },
          { freq: 659.25, dur: 0.09, delay: 0.07, type: 'sine', gain: gain * 0.26 },
          { freq: 783.99, dur: 0.14, delay: 0.14, type: 'triangle', gain: gain * 0.22 },
        ]);
        break;
      case 'hai-cau-mochi':
        this.playSequence([
          { freq: 440, dur: 0.05, delay: 0, type: 'sine', gain: gain * 0.3, slideTo: 659.25 },
          { freq: 659.25, dur: 0.05, delay: 0.06, type: 'sine', gain: gain * 0.3, slideTo: 880 },
        ]);
        break;
      case 'axolotl-hong':
        this.playSequence([
          { freq: 659.25, dur: 0.06, delay: 0, type: 'sine', gain: gain * 0.28, slideTo: 987.77 },
          { freq: 1174.66, dur: 0.1, delay: 0.065, type: 'sine', gain: gain * 0.22 },
        ]);
        break;
      case 'cho-mui-dai':
        this.playSequence([
          { freq: 392, dur: 0.11, delay: 0, type: 'sine', gain: gain * 0.3, slideTo: 783.99 },
          { freq: 987.77, dur: 0.12, delay: 0.1, type: 'triangle', gain: gain * 0.24 },
        ]);
        break;
      case 'meo-cau-co':
        this.playSequence([
          { freq: 349.23, dur: 0.08, delay: 0, type: 'sawtooth', gain: gain * 0.2, slideTo: 246.94 },
          { freq: 220, dur: 0.12, delay: 0.08, type: 'triangle', gain: gain * 0.28 },
        ]);
        break;
      case 'chim-noot-noot':
        this.playSequence([
          { freq: 587.33, dur: 0.06, delay: 0, type: 'square', gain: gain * 0.24 },
          { freq: 783.99, dur: 0.14, delay: 0.075, type: 'square', gain: gain * 0.26, slideTo: 698.46 },
        ]);
        break;
      case 'vua-slime':
        this.playSequence([
          { freq: 329.63, dur: 0.06, delay: 0, type: 'sine', gain: gain * 0.34, slideTo: 659.25 },
          { freq: 880, dur: 0.09, delay: 0.06, type: 'triangle', gain: gain * 0.28 },
        ]);
        break;
      case 'nguoi-stonks':
        this.playSequence([
          { freq: 523.25, dur: 0.05, delay: 0, type: 'triangle', gain: gain * 0.28 },
          { freq: 659.25, dur: 0.05, delay: 0.05, type: 'triangle', gain: gain * 0.28 },
          { freq: 1046.5, dur: 0.13, delay: 0.1, type: 'sine', gain: gain * 0.3, slideTo: 1318.51 },
        ]);
        break;
      default:
        this.playSequence([
          { freq: 523.25, dur: 0.07, delay: 0, type: 'triangle', gain: gain * 0.3, slideTo: 659.25 },
        ]);
        break;
    }
  }

  public playMountSfx(locomotion: LocomotionMode, proximityGain = 1): void {
    const gain = this.resolveGain(proximityGain);
    if (gain <= 0.005) return;

    switch (locomotion) {
      case 'superman':
        // Heroic supersonic fanfare
        this.playSequence([
          { freq: 392, dur: 0.07, delay: 0, type: 'triangle', gain: gain * 0.34 },
          { freq: 523.25, dur: 0.07, delay: 0.065, type: 'triangle', gain: gain * 0.36 },
          { freq: 783.99, dur: 0.14, delay: 0.13, type: 'square', gain: gain * 0.24, slideTo: 1046.5 },
        ]);
        break;
      case 'rocket-wheelchair':
        // Twin booster ignition + turbo whoosh
        this.playSequence([
          { freq: 110, dur: 0.15, delay: 0, type: 'sawtooth', gain: gain * 0.3, slideTo: 293.66 },
          { freq: 293.66, dur: 0.14, delay: 0.1, type: 'square', gain: gain * 0.24, slideTo: 587.33 },
        ]);
        break;
      case 'ufo-abduct':
        // Sci-fi tractor beam wobble
        this.playSequence([
          { freq: 587.33, dur: 0.09, delay: 0, type: 'sine', gain: gain * 0.3, slideTo: 783.99 },
          { freq: 783.99, dur: 0.09, delay: 0.08, type: 'sine', gain: gain * 0.28, slideTo: 523.25 },
          { freq: 659.25, dur: 0.12, delay: 0.16, type: 'triangle', gain: gain * 0.26, slideTo: 987.77 },
        ]);
        break;
      case 'plastic-chair':
        // Storm lightning crack + heroic chord
        this.playSequence([
          { freq: 987.77, dur: 0.04, delay: 0, type: 'sawtooth', gain: gain * 0.28, slideTo: 246.94 },
          { freq: 440, dur: 0.12, delay: 0.05, type: 'triangle', gain: gain * 0.32, slideTo: 659.25 },
        ]);
        break;
      case 'flying-slipper':
        // Zippy sandal wind whip
        this.playSequence([
          { freq: 493.88, dur: 0.055, delay: 0, type: 'triangle', gain: gain * 0.32, slideTo: 987.77 },
          { freq: 880, dur: 0.08, delay: 0.05, type: 'sine', gain: gain * 0.28, slideTo: 1318.51 },
        ]);
        break;
      case 'toilet-jet':
        // Pressurized hydro bubble rush
        this.playSequence([
          { freq: 329.63, dur: 0.07, delay: 0, type: 'sine', gain: gain * 0.32, slideTo: 587.33 },
          { freq: 440, dur: 0.07, delay: 0.06, type: 'sine', gain: gain * 0.3, slideTo: 783.99 },
          { freq: 659.25, dur: 0.1, delay: 0.12, type: 'triangle', gain: gain * 0.26, slideTo: 1046.5 },
        ]);
        break;
      case 'shopping-cart':
        // Clattering cart drift chime
        this.playSequence([
          { freq: 523.25, dur: 0.045, delay: 0, type: 'square', gain: gain * 0.2 },
          { freq: 659.25, dur: 0.045, delay: 0.05, type: 'square', gain: gain * 0.2 },
          { freq: 783.99, dur: 0.08, delay: 0.1, type: 'triangle', gain: gain * 0.28 },
        ]);
        break;
      case 'rainbow-nyan':
        // Sparkling rainbow arpeggio
        this.playSequence([
          { freq: 523.25, dur: 0.05, delay: 0, type: 'triangle', gain: gain * 0.28 },
          { freq: 659.25, dur: 0.05, delay: 0.05, type: 'triangle', gain: gain * 0.28 },
          { freq: 783.99, dur: 0.05, delay: 0.1, type: 'triangle', gain: gain * 0.28 },
          { freq: 1046.5, dur: 0.1, delay: 0.15, type: 'sine', gain: gain * 0.26 },
        ]);
        break;
      case 'cloud':
        this.playSequence([
          { freq: 587.33, dur: 0.08, delay: 0, type: 'sine', gain: gain * 0.28, slideTo: 880 },
          { freq: 1046.5, dur: 0.11, delay: 0.07, type: 'sine', gain: gain * 0.24 },
        ]);
        break;
      case 'wheelchair':
        this.playSequence([
          { freq: 146.83, dur: 0.11, delay: 0, type: 'sawtooth', gain: gain * 0.24, slideTo: 349.23 },
          { freq: 392, dur: 0.1, delay: 0.09, type: 'square', gain: gain * 0.2 },
        ]);
        break;
      case 'skateboard':
        this.playSequence([
          { freq: 440, dur: 0.05, delay: 0, type: 'triangle', gain: gain * 0.28, slideTo: 659.25 },
          { freq: 783.99, dur: 0.08, delay: 0.05, type: 'sine', gain: gain * 0.24 },
        ]);
        break;
      case 'walk':
      default:
        this.playSequence([
          { freq: 440, dur: 0.05, delay: 0, type: 'sine', gain: gain * 0.22 },
        ]);
        break;
    }
  }

  /**
   * Plays responsive 8-bit chiptune audio feedback for any of the 58 standalone Signature VFX.
   */
  public playVfxSfx(vfxType: SignatureVfxType, proximityGain = 1): void {
    const gain = this.resolveGain(proximityGain);
    if (gain <= 0.005) return;

    switch (vfxType) {
      case 'fire_wheelie':
      case 'phoenix_flame':
      case 'void_ember_vortex':
      case 'fine_fire_ring':
      case 'ember_wisp_dance':
      case 'lantern_wisp_glow':
        this.playSequence([
          { freq: 220, dur: 0.08, delay: 0, type: 'sawtooth', gain: gain * 0.18, slideTo: 523.25 },
          { freq: 659.25, dur: 0.1, delay: 0.06, type: 'triangle', gain: gain * 0.24, slideTo: 987.77 },
        ]);
        break;
      case 'tangerine_onsen':
      case 'sadge_rain':
      case 'banana_tear_splash':
      case 'popcat_bubbles':
      case 'tea_steam_chill':
      case 'ocean_bubble_pop':
      case 'moo_deng_splash':
      case 'pink_gill_bubbles':
      case 'otter_pearl_splash':
      case 'cloud_puff_rainbow':
      case 'mochi_seal_bubbles':
      case 'axolotl_gill_sparkle':
      case 'slime_king_bounce':
        this.playSequence([
          { freq: 440, dur: 0.055, delay: 0, type: 'sine', gain: gain * 0.26, slideTo: 698.46 },
          { freq: 880, dur: 0.08, delay: 0.05, type: 'sine', gain: gain * 0.22, slideTo: 1174.66 },
        ]);
        break;
      case 'bongo_notes':
      case 'hamster_violin_notes':
      case 'pedro_disco_spin':
      case 'maxwell_synth_spin':
      case 'uiia_vortex':
      case 'cow_disco_moo':
      case 'keyboard_synth_wave':
        this.playSequence([
          { freq: 523.25, dur: 0.045, delay: 0, type: 'square', gain: gain * 0.18 },
          { freq: 659.25, dur: 0.045, delay: 0.05, type: 'square', gain: gain * 0.18 },
          { freq: 987.77, dur: 0.085, delay: 0.1, type: 'triangle', gain: gain * 0.24 },
        ]);
        break;
      case 'knife_rage':
      case 'bonk_wave':
      case 'frost_ice_shards':
      case 'thunder_tiger_claw':
      case 'laser_glare':
      case 'golden_honk_bell':
      case 'marmot_sonic_scream':
      case 'red_panda_pounce':
      case 'grumpy_nope_cloud':
      case 'noot_trumpet_wave':
        this.playSequence([
          { freq: 392, dur: 0.06, delay: 0, type: 'sawtooth', gain: gain * 0.2, slideTo: 783.99 },
          { freq: 1046.5, dur: 0.09, delay: 0.055, type: 'triangle', gain: gain * 0.24 },
        ]);
        break;
      case 'gold_coins':
      case 'stonks_arrow_boom':
      case 'doge_wow_burst':
      case 'sad_thumbs_spark':
        this.playSequence([
          { freq: 987.77, dur: 0.05, delay: 0, type: 'square', gain: gain * 0.2 },
          { freq: 1318.51, dur: 0.12, delay: 0.05, type: 'triangle', gain: gain * 0.26 },
        ]);
        break;
      case 'rainbow_stars':
      case 'nyan_rainbow_trail':
      case 'heart_blush_burst':
      case 'corgi_heart_shake':
      case 'deal_shades_flash':
      case 'question':
        this.playSequence([
          { freq: 587.33, dur: 0.045, delay: 0, type: 'triangle', gain: gain * 0.22 },
          { freq: 783.99, dur: 0.05, delay: 0.04, type: 'sine', gain: gain * 0.22 },
          { freq: 1046.5, dur: 0.095, delay: 0.085, type: 'triangle', gain: gain * 0.24 },
        ]);
        break;
      case 'bamboo_leaves':
      case 'sprout_log_bloom':
      case 'forest_firefly_swirl':
      case 'jade_lotus_ripple':
      case 'moon_crescent_glow':
      case 'glow_shroom_spores':
      case 'sakura_tails':
      case 'dragon_orb':
      case 'ecto_spirit_wisps':
        this.playSequence([
          { freq: 440, dur: 0.065, delay: 0, type: 'sine', gain: gain * 0.2, slideTo: 587.33 },
          { freq: 659.25, dur: 0.075, delay: 0.055, type: 'triangle', gain: gain * 0.22, slideTo: 880 },
          { freq: 1174.66, dur: 0.11, delay: 0.11, type: 'sine', gain: gain * 0.18 },
        ]);
        break;
      case 'holo_scan':
      case 'salad_nope_wave':
      case 'borzoi_nose_extend':
        this.playSequence([
          { freq: 329.63, dur: 0.06, delay: 0, type: 'square', gain: gain * 0.14, slideTo: 659.25 },
          { freq: 880, dur: 0.09, delay: 0.055, type: 'triangle', gain: gain * 0.22, slideTo: 1318.51 },
        ]);
        break;
      default: {
        const _exhaustive: never = vfxType;
        void _exhaustive;
        this.playSequence([
          { freq: 587.33, dur: 0.06, delay: 0, type: 'triangle', gain: gain * 0.24, slideTo: 880 },
          { freq: 1174.66, dur: 0.1, delay: 0.055, type: 'sine', gain: gain * 0.22 },
        ]);
        break;
      }
    }
  }

  private resolveGain(proximityGain: number): number {
    if (this.muted || this.silentMode) return 0;
    const clampedProx = Math.max(0, Math.min(1, Number.isFinite(proximityGain) ? proximityGain : 1));
    return clampedProx * this.volume;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.connect(this.ctx.destination);
        this.syncMasterGain();
      } catch {
        return null;
      }
    }
    return this.ctx;
  }

  private syncMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    try {
      const target = this.muted || this.silentMode ? 0 : this.volume;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
    } catch {}
  }

  private playSequence(
    notes: Array<{
      freq: number;
      dur: number;
      delay: number;
      type: OscillatorType;
      gain: number;
      slideTo?: number;
    }>,
    replayOnResume = true
  ): void {
    // Passive hover cues must never spawn/resume AudioContext before an active user click/key unlock.
    if (!replayOnResume && (!this.ctx || this.ctx.state !== 'running')) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          if (replayOnResume && !this.muted && !this.silentMode && this.ctx === ctx && ctx.state === 'running') {
            this.scheduleNotes(ctx, notes);
          }
        })
        .catch(() => {});
      return;
    }

    this.scheduleNotes(ctx, notes);
  }

  private scheduleNotes(
    ctx: AudioContext,
    notes: Array<{
      freq: number;
      dur: number;
      delay: number;
      type: OscillatorType;
      gain: number;
      slideTo?: number;
    }>
  ): void {
    if (!this.masterGain) return;
    const now = ctx.currentTime;
    for (const note of notes) {
      if (this.activeVoices >= ProximityAudioEngine.MAX_ACTIVE_VOICES) {
        break;
      }
      if (
        !Number.isFinite(note.freq) ||
        !Number.isFinite(note.dur) ||
        note.dur <= 0 ||
        !Number.isFinite(note.delay) ||
        note.delay < 0 ||
        !Number.isFinite(note.gain)
      ) {
        continue;
      }
      let released = false;
      let started = false;
      let osc: OscillatorNode | null = null;
      let amp: GainNode | null = null;
      try {
        osc = ctx.createOscillator();
        amp = ctx.createGain();
        const start = now + note.delay;
        const end = start + note.dur;

        osc.type = note.type;
        osc.frequency.setValueAtTime(Math.max(40, note.freq), start);
        if (note.slideTo && Number.isFinite(note.slideTo)) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, note.slideTo), end);
        }

        amp.gain.setValueAtTime(0.0001, start);
        amp.gain.linearRampToValueAtTime(Math.max(0.001, Math.min(0.8, note.gain)), start + 0.008);
        amp.gain.exponentialRampToValueAtTime(0.0001, end);

        osc.connect(amp);
        amp.connect(this.masterGain);
        const boundOsc = osc;
        const boundAmp = amp;
        osc.onended = () => {
          if (!released) {
            released = true;
            this.activeVoices = Math.max(0, this.activeVoices - 1);
          }
          try {
            boundOsc.disconnect();
            boundAmp.disconnect();
          } catch {}
        };
        osc.start(start);
        started = true;
        this.activeVoices += 1;
        osc.stop(end + 0.015);
      } catch {
        if (started && !released) {
          released = true;
          this.activeVoices = Math.max(0, this.activeVoices - 1);
        }
        try {
          osc?.disconnect();
          amp?.disconnect();
        } catch {}
      }
    }
  }
}
