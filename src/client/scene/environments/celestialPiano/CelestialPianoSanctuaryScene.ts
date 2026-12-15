import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PIANO_TRACKS, type PianoTrackConfig } from './pianoTracksConfig';
import type {
  IPointOfInterest,
  ISpace,
  ISpawnPoint,
  IWanderBounds,
  WorldThemeOption,
} from '../../ISpace';
import type { SpaceConfig } from '../../../../shared/types/space';
import type { QualityTier, WorldPerfMetrics } from '../../framework/types';
import { WorldRuntime } from '../../framework/WorldRuntime';
import { ThreeResourceDisposer } from '../../ThreeResourceDisposer';
import type { CinematicPipeline } from '../../postprocessing/CinematicPipeline';
import { isHeadlessRenderer } from '../../textures/hueImperialPbrTextures';
import { CelestialAtmosphereEffects } from './CelestialAtmosphereEffects';
import { CelestialPianoPipeline } from './CelestialPianoPipeline';
import { CelestialSymphonyOrchestra } from './CelestialSymphonyOrchestra';
import { FallingNotesSystem, NOTE_LOOKAHEAD_SEC } from './FallingNotesSystem';
import { PianoBridgeModel, type PianoHand } from './PianoBridgeModel';
import {
  getKeyNoteName,
  KEY_MAP,
  MIDI_MAX,
  MIDI_MIN,
  PIANO_DIMENSIONS,
} from './PianoKeyboardLayout';
import {
  createLiveMoodColors,
  DEFAULT_PIANO_MOOD,
  lerpLiveMoodColors,
  PIANO_MOODS,
  type LiveMoodColors,
  type PianoMoodId,
} from './PianoMoods';
import { PianoMusicEngine } from './PianoMusicEngine';
import {
  createResonanceLakeAndSky,
  type ResonanceLakeSystem,
} from './ResonanceLakeShader';
import {
  WORLD_EXPLORATION_RADIUS,
  type MusicalRealmId,
} from './musicalRealmsCatalog';
import { MusicalThemeRealmsSystem } from './MusicalThemeRealmsSystem';
import { SpiritFestivalCrowdSystem } from './SpiritFestivalCrowdSystem';
import {
  VISUAL_FEAST_PRESETS,
  type VisualFeastPresetId,
} from './visualFeastCatalog';
import { VisualFeast100System } from './VisualFeast100System';
import { WarmPianoSynth } from './WarmPianoSynth';
import {
  WorldSanctuaryLandscapeSystem,
  type LandscapeSummaryCounts,
} from './WorldSanctuaryLandscapeSystem';
import {
  EtherealSpiritFaunaSystem,
  type SpiritFaunaCounts,
} from './entities/EtherealSpiritFaunaSystem';
import { AetherAtmosphereAndLeyLines } from './world/AetherAtmosphereAndLeyLines';
import {
  AetherArchitectureAndMicroLife,
  type AetherMicroWorldCounts,
} from './world/AetherArchitectureAndMicroLife';

export type PianoCameraPresetId =
  | 'grand-horizon'
  | 'black-key-stroll'
  | 'rousseau-macro'
  | 'grand-world-3600'
  | 'celestial-topdown'
  | 'cinematic-drift';

export interface PianoCameraPreset {
  id: PianoCameraPresetId;
  nameVi: string;
  nameEn: string;
  position: [number, number, number];
  lookAt: [number, number, number];
}

export interface PianoPlaybackState {
  trackId: string;
  trackTitle: string;
  trackComposer: string;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  /** True when the browser autoplay policy still holds WebAudio suspended awaiting a user gesture */
  audioLocked: boolean;
}

/**
 * Calibrated for the 6.4km Grand Musical World (202.2m liquid-water keyboard where 1 human = 1 black key,
 * 40 colossal orchestral monuments spread across 4 wide rings r=320m..1,660m, 8 outer Musical Theme Realms
 * at r=1,820m..2,080m, and 1,280+ spirit attendees).
 */
export const PIANO_CAMERA_PRESETS: PianoCameraPreset[] = [
  {
    id: 'grand-horizon',
    nameVi: 'Trung Tâm Đàn',
    nameEn: 'Grand Piano Center',
    position: [0.0, 88.0, 285.0],
    lookAt: [0.0, 48.0, -60.0],
  },
  {
    id: 'black-key-stroll',
    nameVi: 'Dạo Phím Tí Hon',
    nameEn: 'Black-Key Human Stroll',
    position: [-14.0, 2.55, 12.2],
    lookAt: [16.0, 28.0, -56.0],
  },
  {
    id: 'grand-world-3600',
    nameVi: 'Toàn Cảnh 6,4km',
    nameEn: '6.4km World Vista',
    position: [0.0, 860.0, 2450.0],
    lookAt: [0.0, 65.0, -180.0],
  },
  {
    id: 'rousseau-macro',
    nameVi: 'Áp Sát Phím Nước',
    nameEn: 'Liquid Keys Macro',
    position: [-96.0, 18.0, 48.0],
    lookAt: [34.0, 14.0, -10.0],
  },
  {
    id: 'celestial-topdown',
    nameVi: 'Trên Cao 360°',
    nameEn: 'Celestial Top-Down',
    position: [0.0, 2350.0, 620.0],
    lookAt: [0.0, 10.0, -40.0],
  },
  {
    id: 'cinematic-drift',
    nameVi: 'Bay Tự Do 360°',
    nameEn: 'Cinematic 360° Drift',
    position: [210.0, 95.0, 290.0],
    lookAt: [0.0, 42.0, -32.0],
  },
];

interface PrevHostState {
  toneMapping: THREE.ToneMapping;
  toneMappingExposure: number;
  pixelRatio: number;
}

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _fxColor = new THREE.Color();
const _wandererScratch = new THREE.Vector3();

/**
 * Celestial Piano & Falling Notes Sanctuary - Grand Symphonic Spirit Feast:
 * - Titanic 202.2m liquid-water crystal keyboard where a strolling explorer equals a single 1.65m black key
 * - 40 distinct colossal spirit-infused symphony orchestra instruments (44m..155m) spread across 4 wide rings
 * - 100-effect GPU audio-reactive Visual Feast (10 chapters x 10 effects) + strolling 1.68m Spirit Explorer
 * - 5 iconic famous piano masterpieces + SMF MIDI Parser + MP3 WebAudio FFT Fallback + Zero-Drift Clock
 * - Strictly honors Dreamerize ISpace host contract with state snapshot & clean dispose
 */
export class CelestialPianoSanctuaryScene implements ISpace {
  readonly id = 'space-celestial-piano-sanctuary';
  readonly name = 'Đại Dương Cầm & Dàn Giao Hưởng Linh Khí - Celestial Piano Sanctuary';
  readonly slug = 'celestial-piano-sanctuary';

  private readonly pianoState = {
    moodId: DEFAULT_PIANO_MOOD as PianoMoodId,
    fogDensity: 0.00024,
    bloomStrength: 0.34,
  };

  private readonly scene = new THREE.Scene();
  private readonly runtime = new WorldRuntime({
    enableDistanceCulling: false,
    enableShadowTracking: false,
    autoScaleFoliage: false,
  });
  private boundCamera: THREE.PerspectiveCamera | null = null;
  private readonly synth = new WarmPianoSynth();
  private readonly musicEngine = new PianoMusicEngine();

  private rendererRef: THREE.WebGLRenderer | null = null;
  private prevHostState: PrevHostState | null = null;
  private pipeline: CelestialPianoPipeline | null = null;
  private pmremTarget: THREE.WebGLRenderTarget | null = null;

  private activeMoodId: PianoMoodId = DEFAULT_PIANO_MOOD;
  private liveColors: LiveMoodColors = createLiveMoodColors(DEFAULT_PIANO_MOOD);
  private targetColors: LiveMoodColors = createLiveMoodColors(DEFAULT_PIANO_MOOD);
  private moodTransitionRemaining = 0;
  private feastPresetId: VisualFeastPresetId = 'grand-feast';

  private pianoBridge: PianoBridgeModel | null = null;
  private lakeAndSky: ResonanceLakeSystem | null = null;
  private fallingNotes: FallingNotesSystem | null = null;
  private atmosphere: CelestialAtmosphereEffects | null = null;
  private orchestra: CelestialSymphonyOrchestra | null = null;
  private visualFeast: VisualFeast100System | null = null;
  private musicalRealms: MusicalThemeRealmsSystem | null = null;
  private festivalCrowd: SpiritFestivalCrowdSystem | null = null;
  private landscape: WorldSanctuaryLandscapeSystem | null = null;
  private spiritFauna: EtherealSpiritFaunaSystem | null = null;
  private aetherSkyAndLeyLines: AetherAtmosphereAndLeyLines | null = null;
  private aetherArchitecture: AetherArchitectureAndMicroLife | null = null;
  private aetherQualityMode: 'high' | 'lite' = 'high';

  private hemiLight: THREE.HemisphereLight | null = null;
  private keyLight: THREE.DirectionalLight | null = null;
  private rimLight: THREE.DirectionalLight | null = null;
  private backLight: THREE.DirectionalLight | null = null;

  private isSoftwareGl = false;
  private elapsedTime = 0;
  private initialized = false;
  private disposed = false;

  /** Tracks which keys are currently held by the music sequencer vs manual player input */
  private readonly sequencedHeldKeys = new Set<number>();
  private readonly manualHeldKeys = new Set<number>();
  private readonly nextSequencedHeldScratch = new Set<number>();

  private activeTrack: PianoTrackConfig = PIANO_TRACKS[0];
  private readonly customTracks = new Map<string, PianoTrackConfig>();
  private readonly scheduledTimeouts = new Set<number>();

  private readonly pointsOfInterest: IPointOfInterest[] = PIANO_CAMERA_PRESETS.map((preset) => ({
    name: preset.nameVi,
    region: 'Góc máy',
    position: new THREE.Vector3(...preset.position),
    lookAt: new THREE.Vector3(...preset.lookAt),
    dwellTime: 7,
  }));

  async init(
    renderer: THREE.WebGLRenderer,
    camera: THREE.PerspectiveCamera,
    config?: SpaceConfig
  ): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    this.disposed = false;
    this.boundCamera = camera ?? null;
    if (typeof config?.fog?.density === 'number') {
      this.pianoState.fogDensity = config.fog.density;
    }

    const headless = isHeadlessRenderer(renderer);
    this.isSoftwareGl = false;

    if (renderer && !headless) {
      this.rendererRef = renderer;
      this.prevHostState = {
        toneMapping: renderer.toneMapping,
        toneMappingExposure: renderer.toneMappingExposure,
        pixelRatio: typeof renderer.getPixelRatio === 'function' ? renderer.getPixelRatio() : 1,
      };
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
    }

    const initialFogDensity = this.pianoState.fogDensity;
    this.scene.background = this.liveColors.skyTop.clone();
    this.scene.fog = new THREE.FogExp2(this.liveColors.fog.getHex(), initialFogDensity);

    // 2. Studio PMREM environment (deferred by 1 frame so initial scene entry never hitches)
    const envTexture: THREE.Texture | null = null;
    if (renderer && !isHeadlessRenderer(renderer) && typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        if (this.disposed) return;
        try {
          const pmrem = new THREE.PMREMGenerator(renderer);
          const roomEnv = new RoomEnvironment();
          this.pmremTarget = pmrem.fromScene(roomEnv, 0.04);
          this.scene.environment = this.pmremTarget.texture;
          roomEnv.dispose();
          pmrem.dispose();
        } catch {
          // Non-fatal in restricted WebGL contexts
        }
      });
    }

    // 3. Balanced warm/cool lighting rig scaled for the 3.6km musical world
    this.buildLighting();

    // 4. Titanic 202.2m Liquid-Water Piano Interface (1.65m tall black keys = human scale)
    this.pianoBridge = new PianoBridgeModel({
      envMap: envTexture,
      moodColors: this.liveColors,
    });
    this.scene.add(this.pianoBridge.group);

    // 5. Infinite Mirror Lake (4400m radius) & 5800m Sky Dome
    this.lakeAndSky = createResonanceLakeAndSky(
      this.pianoBridge.keyGlowTexture,
      this.liveColors,
      initialFogDensity,
    );
    this.scene.add(this.lakeAndSky.lakeMesh);
    this.scene.add(this.lakeAndSky.skyMesh);

    // 6. GPU InstancedMesh Falling Crystal Note Ribbons (1024 notes descending 236m)
    this.fallingNotes = new FallingNotesSystem();
    this.scene.add(this.fallingNotes.mesh);

    // 7. 360° Celestial Atmosphere (2400 sparks, 88 soaring beams, 36 monolith wings, 3 staves)
    this.atmosphere = new CelestialAtmosphereEffects(this.liveColors, initialFogDensity);
    this.scene.add(this.atmosphere.group);

    // 8. 40 Colossal Spirit-Infused Symphony Orchestra Monuments (42m..155m)
    this.orchestra = new CelestialSymphonyOrchestra(this.liveColors, initialFogDensity);
    this.scene.add(this.orchestra.group);

    // 9. 100-Effect GPU Audio-Reactive Visual Feast + 1.68m Strolling Black-Key-Scale Spirit Explorer
    this.visualFeast = new VisualFeast100System(this.liveColors);
    this.visualFeast.setFeastIntensity(this.resolveFeastIntensity(this.feastPresetId));
    this.scene.add(this.visualFeast.group);

    // 10. 3.6km Outer Ring: 8 Creative Musical Theme Realms + 8 Staff Bridges + 36 Lake Pavilions
    this.musicalRealms = new MusicalThemeRealmsSystem(this.liveColors, initialFogDensity);
    this.scene.add(this.musicalRealms.group);

    // 11. 1,280 GPU-Instanced Spirit Festival Participants & Glowing Lanterns across the 3.6km world
    this.festivalCrowd = new SpiritFestivalCrowdSystem(this.liveColors, initialFogDensity);
    this.scene.add(this.festivalCrowd.group);

    // 12. 8 Mid-Ground Sound Sanctuaries, 12 Spirit Sky-Whales, 48 Lantern Boats, 360° Waveform Mountains & 16 Floating Waterfall Islands
    this.landscape = new WorldSanctuaryLandscapeSystem(this.liveColors, initialFogDensity);
    this.scene.add(this.landscape.group);

    // 13. 4 Luminous Energy Spirit Fauna Species (16 Koi, 28 Nebula Jellyfish, 14 Aether Cranes + Trails, 480 Butterflies)
    this.spiritFauna = new EtherealSpiritFaunaSystem(this.liveColors, initialFogDensity);
    this.scene.add(this.spiritFauna.group);

    // 14. Overhead 3D Aurora Silk Ribbons, 64 Ink-Jade Mountain Clouds & 16 Sky Ley Line Energy Rivers
    this.aetherSkyAndLeyLines = new AetherAtmosphereAndLeyLines(this.liveColors, initialFogDensity);
    this.scene.add(this.aetherSkyAndLeyLines.group);

    // 15. 3-Tier Visual Density: Central Resonance Spire, 16 Seven-Color Spirit Obelisks + Beams, Clockwork Gears, 160 Bridge Lamps, 320 Lotuses, 420 Reeds, 260 Kongming Lanterns & 3200 Qi Particles
    this.aetherArchitecture = new AetherArchitectureAndMicroLife(this.liveColors, initialFogDensity);
    this.scene.add(this.aetherArchitecture.group);

    if (camera) {
      this.runtime.attach({
        scene: this.scene,
        renderer: headless ? null : renderer,
        camera,
        directionalLight: this.keyLight,
        fallbackFocusPos: new THREE.Vector3(0, 48, -60),
      });
    }

    // 16. HDR Selective Bloom + Cinematic Vignette/CA/Vibrance Pipeline (hardware GPU only)
    if (renderer && !headless && !this.isSoftwareGl) {
      try {
        const initCam = camera ?? new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 18000);
        this.pipeline = new CelestialPianoPipeline(renderer, this.scene, initCam, {
          bloomStrength: this.pianoState.bloomStrength,
          bloomRadius: 0.42,
          bloomThreshold: 0.90,
          vignetteStrength: 0.32,
          chromaticAberration: 0.0016,
          vibrance: 0.16,
        });
      } catch {
        this.pipeline = null;
      }
    }

    // Visual falling-notes sequencer synced without overriding Dreamerize's AudioManager
    this.synth.setMuted(true);
    this.musicEngine.setMuted(true);
    this.musicEngine.setLookaheadSec(NOTE_LOOKAHEAD_SEC);
    void this.selectTrack(PIANO_TRACKS[0].id, false);
    this.musicEngine.play();
  }

  private buildLighting(): void {
    this.hemiLight = new THREE.HemisphereLight('#C6E2FF', '#050B18', 0.9);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(this.liveColors.keyLight, 1.55);
    this.keyLight.position.set(110, 180, 140);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(this.liveColors.rimLight, 1.2);
    this.rimLight.position.set(-140, 110, -120);
    this.scene.add(this.rimLight);

    this.backLight = new THREE.DirectionalLight(this.liveColors.leftPrimary, 0.9);
    this.backLight.position.set(0, 130, -210);
    this.scene.add(this.backLight);
  }

  // --- Music Engine & Track Management ---

  /**
   * Synchronously unlocks WebAudio inside any user gesture (pointerdown / click / keydown).
   */
  unlockAudio(): boolean {
    const running = this.synth.unlock();
    if (this.musicEngine.hasExternalAudio() && this.musicEngine.getIsPlaying()) {
      this.musicEngine.play();
    }
    return running;
  }

  async selectTrack(trackId: string, autoPlay = true): Promise<PianoTrackConfig | null> {
    const found =
      this.customTracks.get(trackId) ??
      PIANO_TRACKS.find((t) => t.id === trackId) ??
      PIANO_TRACKS[0];
    if (!found) return null;

    // Unlock synchronously BEFORE any await so browser user-activation token is preserved
    if (autoPlay) {
      this.synth.unlock();
    }

    this.releaseAllSequencedKeys();
    this.synth.stopAll();
    this.activeTrack = found;

    await this.musicEngine.loadTrack(found);
    if (this.disposed) return null;

    // Smoothly transition atmosphere mood to match the piece's emotional palette
    this.setMood(found.mood);

    if (autoPlay) {
      this.musicEngine.play();
    }
    return found;
  }

  async loadLocalMusicFile(file: File): Promise<PianoTrackConfig | null> {
    this.synth.unlock();
    this.releaseAllSequencedKeys();
    this.synth.stopAll();
    const customTrack = await this.musicEngine.loadLocalFile(file);
    if (this.disposed) return null;
    this.customTracks.set(customTrack.id, customTrack);
    this.activeTrack = customTrack;
    this.setMood(customTrack.mood);
    this.musicEngine.play();
    return customTrack;
  }

  playMusic(): void {
    this.synth.unlock();
    this.musicEngine.play();
  }

  pauseMusic(): void {
    this.musicEngine.pause();
    this.releaseAllSequencedKeys();
    this.synth.stopAll();
  }

  togglePlayMusic(): boolean {
    this.synth.unlock();
    const playing = this.musicEngine.togglePlay();
    if (!playing) {
      this.releaseAllSequencedKeys();
      this.synth.stopAll();
    }
    return playing;
  }

  seekMusic(timeSec: number): void {
    this.synth.unlock();
    this.releaseAllSequencedKeys();
    this.synth.stopAll();
    this.musicEngine.seek(timeSec);
  }

  setPlaybackRate(rate: number): void {
    this.synth.unlock();
    this.musicEngine.setPlaybackRate(rate);
  }

  getPlaybackState(): PianoPlaybackState {
    const needsInternalSynth = !this.musicEngine.hasExternalAudio();
    return {
      trackId: this.activeTrack.id,
      trackTitle: this.activeTrack.title,
      trackComposer: this.activeTrack.composer,
      isPlaying: this.musicEngine.getIsPlaying(),
      currentTime: this.musicEngine.getCurrentTime(),
      duration: this.musicEngine.getDuration(),
      playbackRate: this.musicEngine.getPlaybackRate(),
      audioLocked: needsInternalSynth && !this.synth.isRunning(),
    };
  }

  getFallingNotesCount(): number {
    return this.fallingNotes?.getActiveInstanceCount() ?? 0;
  }

  private releaseAllSequencedKeys(): void {
    for (const midi of this.sequencedHeldKeys) {
      if (!this.manualHeldKeys.has(midi)) {
        this.pianoBridge?.releaseKey(midi);
      }
    }
    this.sequencedHeldKeys.clear();
  }

  // --- Mood, Visual Feast 100 & 40-Instrument Orchestra Controls ---

  private resolveFeastIntensity(presetId: VisualFeastPresetId): number {
    return VISUAL_FEAST_PRESETS.find((p) => p.id === presetId)?.intensity ?? 1.0;
  }

  setFeastPreset(presetId: VisualFeastPresetId): void {
    this.feastPresetId = presetId;
    this.visualFeast?.setFeastIntensity(this.resolveFeastIntensity(presetId));
  }

  getFeastPreset(): VisualFeastPresetId {
    return this.feastPresetId;
  }

  getOrchestraCount(): number {
    return this.orchestra?.getInstrumentCount() ?? 0;
  }

  getMusicalRealmCount(): number {
    return this.musicalRealms?.getRealmCount() ?? 0;
  }

  getParticipantCount(): number {
    return this.festivalCrowd?.getParticipantCount() ?? 0;
  }

  getLandscapeCounts(): LandscapeSummaryCounts {
    return (
      this.landscape?.getSummaryCounts() ?? {
        sanctuaries: 0,
        whales: 0,
        boats: 0,
        islands: 0,
      }
    );
  }

  getSpiritFaunaCounts(): SpiritFaunaCounts {
    return (
      this.spiritFauna?.getSummaryCounts() ?? {
        koi: 0,
        jellyfish: 0,
        cranes: 0,
        butterflies: 0,
      }
    );
  }

  getAetherMicroCounts(): AetherMicroWorldCounts {
    return (
      this.aetherArchitecture?.getSummaryCounts() ?? {
        obelisks: 0,
        bridgeLanterns: 0,
        jadeLotuses: 0,
        lightReeds: 0,
        kongmingLanterns: 0,
        qiParticles: 0,
      }
    );
  }

  setAetherQualityMode(mode: 'high' | 'lite'): void {
    this.aetherQualityMode = mode;
    const isLite = mode === 'lite';
    this.pipeline?.setBloomEnabled(!isLite);
    this.spiritFauna?.setReducedDensity(isLite);
    this.aetherArchitecture?.setReducedParticles(isLite);
  }

  getAetherQualityMode(): 'high' | 'lite' {
    return this.aetherQualityMode;
  }

  getInstrumentCameraPose(
    instrumentId: string,
  ): { position: [number, number, number]; lookAt: [number, number, number] } | null {
    return this.orchestra?.getCameraPoseForInstrument(instrumentId) ?? null;
  }

  getRealmCameraPose(
    realmId: MusicalRealmId,
  ): { position: [number, number, number]; lookAt: [number, number, number]; moodId: PianoMoodId } | null {
    return this.musicalRealms?.getCameraPoseForRealm(realmId) ?? null;
  }

  /**
   * Computes a human eye-level camera pose right beside the strolling 1.68m Spirit Explorer
   * and 1.65m tall black piano keys, gazing up across the 202m keyboard toward the 155m Pipe Organ.
   */
  getBlackKeyStrollPose(
    outPos: THREE.Vector3,
    outLook: THREE.Vector3,
  ): void {
    if (this.visualFeast) {
      this.visualFeast.getWandererPosition(_wandererScratch);
      outPos.set(
        _wandererScratch.x - 5.2,
        PIANO_DIMENSIONS.IMPACT_Y + 1.58,
        _wandererScratch.z + 6.4,
      );
      outLook.set(_wandererScratch.x + 14.0, 24.0, -58.0);
    } else {
      outPos.set(-14.0, 2.55, 12.2);
      outLook.set(16.0, 28.0, -56.0);
    }
  }

  setMood(moodId: PianoMoodId): void {
    if (!PIANO_MOODS[moodId]) return;
    this.activeMoodId = moodId;
    this.pianoState.moodId = moodId;
    this.targetColors = createLiveMoodColors(moodId);
    this.moodTransitionRemaining = 1.2;
  }

  getActiveMood(): PianoMoodId {
    return this.activeMoodId;
  }

  setVolume(volume: number): void {
    this.synth.setVolume(volume);
    this.musicEngine.setVolume(volume);
  }

  setAudioMuted(muted: boolean): void {
    this.synth.setMuted(muted);
    this.musicEngine.setMuted(muted);
  }

  isAudioMuted(): boolean {
    return this.synth.isMuted();
  }

  // --- Manual & Sequenced Key Triggering ---

  private resolveHandColor(midi: number, hand: PianoHand, out: THREE.Color): THREE.Color {
    const octaveNorm = (midi - MIDI_MIN) / 87;
    if (hand === 'left') {
      return out.copy(this.liveColors.leftPrimary).lerp(this.liveColors.leftSecondary, octaveNorm * 0.75);
    }
    return out.copy(this.liveColors.rightPrimary).lerp(this.liveColors.rightSecondary, octaveNorm * 0.65);
  }

  triggerKeyPress(
    midi: number,
    velocity = 0.82,
    hand?: PianoHand,
    autoReleaseSec = 0,
  ): { midi: number; noteName: string } | null {
    if (this.disposed || midi < MIDI_MIN || midi > MIDI_MAX) return null;
    const metrics = KEY_MAP[midi];
    if (!metrics) return null;

    const resolvedHand: PianoHand = hand ?? (midi < 60 ? 'left' : 'right');
    const clampedVel = THREE.MathUtils.clamp(velocity, 0.1, 1.0);

    if (autoReleaseSec <= 0) {
      this.manualHeldKeys.add(midi);
    }

    this.pianoBridge?.pressKey(midi, clampedVel, resolvedHand, autoReleaseSec);
    this.synth.unlock();
    this.synth.noteOn(midi, clampedVel, autoReleaseSec > 0 ? autoReleaseSec : undefined, true);

    this.resolveHandColor(midi, resolvedHand, _fxColor);
    this.lakeAndSky?.emitRipple(metrics.x, metrics.zHit, this.elapsedTime, clampedVel, _fxColor);
    this.atmosphere?.emitImpactSparks(midi, clampedVel, _fxColor);
    this.visualFeast?.emitShockwave(midi, clampedVel);

    return { midi, noteName: getKeyNoteName(midi) };
  }

  releaseKey(midi: number): void {
    if (this.disposed) return;
    this.manualHeldKeys.delete(midi);
    if (!this.sequencedHeldKeys.has(midi)) {
      this.pianoBridge?.releaseKey(midi);
    }
    this.synth.noteOff(midi);
  }

  raycastKeyAtNdc(ndcX: number, ndcY: number, camera: THREE.Camera): number | null {
    if (!this.pianoBridge) return null;
    _ndc.set(ndcX, ndcY);
    _raycaster.setFromCamera(_ndc, camera);
    const hits = _raycaster.intersectObjects(this.pianoBridge.interactiveKeyMeshes, false);
    if (hits.length === 0) return null;
    const midi = hits[0].object.userData.midi;
    return typeof midi === 'number' ? midi : null;
  }

  /**
   * Grand sweeping 360° orbit drifting through the 202m piano & 40-instrument Spirit Amphitheater.
   */
  evaluateCinematicDriftPose(elapsed: number, outPos: THREE.Vector3, outLook: THREE.Vector3): void {
    const t = elapsed * 0.12;
    const radius = 295.0 + Math.sin(t * 1.7) * 95.0;
    const x = Math.sin(t) * radius;
    const z = Math.cos(t) * radius + 36.0;
    const y = 74.0 + Math.cos(t * 1.3) * 38.0;
    outPos.set(x, y, z);
    outLook.set(Math.sin(t * 0.7) * 36.0, 38.0 + Math.sin(t * 0.5) * 16.0, -36.0);
  }

  update(dt: number, elapsed: number): void {
    if (this.disposed) return;
    this.elapsedTime = elapsed;
    const _camera = this.boundCamera;

    // 1. Smooth 1.2s mood color transition
    if (this.moodTransitionRemaining > 0) {
      this.moodTransitionRemaining = Math.max(0, this.moodTransitionRemaining - dt);
      const alpha = 1 - Math.exp(-3.6 * dt);
      lerpLiveMoodColors(this.liveColors, this.targetColors, alpha);
      if (this.moodTransitionRemaining <= 0.001) {
        lerpLiveMoodColors(this.liveColors, this.targetColors, 1);
      }
      this.syncSceneMoodColors();
    }

    // 2. Advance Zero-Drift Music Engine (O(k) sliding window)
    const tick = this.musicEngine.update(dt);

    // 3. Fire newly struck notes (warm piano synth + water ripples + GPU impact sparks + shockwaves)
    const useInternalSynth = !this.musicEngine.hasExternalAudio();
    for (let i = 0; i < tick.triggeredNotes.length; i++) {
      const ev = tick.triggeredNotes[i];
      const metrics = KEY_MAP[ev.midi];
      if (!metrics) continue;

      if (useInternalSynth) {
        this.synth.noteOn(ev.midi, ev.velocity, ev.duration / this.musicEngine.getPlaybackRate());
      }
      this.resolveHandColor(ev.midi, ev.hand, _fxColor);
      this.lakeAndSky?.emitRipple(metrics.x, metrics.zHit, elapsed, ev.velocity, _fxColor);
      this.atmosphere?.emitImpactSparks(ev.midi, ev.velocity, _fxColor);
      this.visualFeast?.emitShockwave(ev.midi, ev.velocity);
    }

    // 4. Sync held keys between sequencer and 88-key physical spring-damper model
    this.nextSequencedHeldScratch.clear();
    if (tick.isPlaying) {
      for (let i = 0; i < tick.activeNotes.length; i++) {
        const ev = tick.activeNotes[i];
        this.nextSequencedHeldScratch.add(ev.midi);
        this.pianoBridge?.pressKey(ev.midi, ev.velocity, ev.hand);
      }
    }
    for (const prevMidi of this.sequencedHeldKeys) {
      if (!this.nextSequencedHeldScratch.has(prevMidi) && !this.manualHeldKeys.has(prevMidi)) {
        this.pianoBridge?.releaseKey(prevMidi);
      }
    }
    this.sequencedHeldKeys.clear();
    for (const m of this.nextSequencedHeldScratch) {
      this.sequencedHeldKeys.add(m);
    }

    // 5. Update 88-key spring-damper liquid-water piano & keyGlowTexture
    this.pianoBridge?.update(dt, this.liveColors, elapsed);

    // 6. Update GPU InstancedMesh Falling Crystal Note Ribbons
    this.fallingNotes?.update(tick.visibleNotes, tick.currentTime, elapsed, this.liveColors);

    // 7. Update Parallax Abyssal Mirror Lake & 360° Celestial Sky Dome (with Interactive Camera Ripples)
    const fogDensity = this.pianoState.fogDensity;
    const feastIntensity = this.resolveFeastIntensity(this.feastPresetId);
    const focusPos = _camera ? _camera.position : undefined;
    this.lakeAndSky?.update(
      elapsed,
      this.liveColors,
      fogDensity,
      tick.energy.climax,
      tick.energy.bass,
      feastIntensity,
      focusPos,
    );

    // 8. Update GPU Impact Sparks, 88 Volumetric Key Beams, 36 Organ Monoliths & 3 Glowing Staves
    if (this.atmosphere && this.pianoBridge) {
      this.atmosphere.update(
        dt,
        elapsed,
        this.liveColors,
        tick.energy,
        fogDensity,
        (glows, cols) => this.pianoBridge!.copyGlowLevelsTo(glows, cols),
      );
    }

    // 9. Update 40 Colossal Spirit-Infused Symphony Orchestra Instruments
    this.orchestra?.update(elapsed, this.liveColors, tick.energy, fogDensity, feastIntensity);

    // 10. Update 100-Effect GPU Visual Feast & 1.68m Strolling Spirit Explorer
    this.visualFeast?.update(dt, elapsed, this.liveColors, tick.energy);

    // 11. Update 8 Creative Musical Theme Realms (with Reactive Bridges), 1,280 Spirit Participants & 360° Living Landscape
    this.musicalRealms?.update(
      elapsed,
      this.liveColors,
      tick.energy,
      fogDensity,
      feastIntensity,
      focusPos,
    );
    this.festivalCrowd?.update(elapsed, this.liveColors, tick.energy, fogDensity, feastIntensity);
    this.landscape?.update(elapsed, this.liveColors, tick.energy, fogDensity, feastIntensity);

    // 12. Update 4 Energy Spirit Fauna Species, Aurora/Ley Lines & 3-Tier Macro/Micro Aether World
    this.spiritFauna?.update(elapsed, this.liveColors, tick.energy, fogDensity);
    this.aetherSkyAndLeyLines?.update(elapsed, this.liveColors, tick.energy, fogDensity);
    this.aetherArchitecture?.update(elapsed, this.liveColors, tick.energy, fogDensity);

    if (this.boundCamera) {
      this.runtime.update(this.boundCamera, elapsed);
    }
  }

  private syncSceneMoodColors(): void {
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.liveColors.skyTop);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.liveColors.fog);
    }
    if (this.keyLight) this.keyLight.color.copy(this.liveColors.keyLight);
    if (this.rimLight) this.rimLight.color.copy(this.liveColors.rimLight);
    if (this.backLight) this.backLight.color.copy(this.liveColors.leftPrimary);
    this.pianoBridge?.syncMoodColors(this.liveColors);
  }

  render(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void {
    if (this.disposed) return;
    if (camera instanceof THREE.PerspectiveCamera) {
      let projDirty = false;
      if (camera.near < 0.8) {
        camera.near = 0.8;
        projDirty = true;
      }
      if (camera.far < 14000) {
        camera.far = 14000;
        projDirty = true;
      }
      if (projDirty) camera.updateProjectionMatrix();
    }
    if (this.pipeline) {
      this.pipeline.updateCamera(camera);
      this.pipeline.render();
    } else {
      renderer.setRenderTarget(null);
      renderer.render(this.scene, camera);
    }
  }

  public getThemeOptions(): readonly WorldThemeOption[] {
    return Object.values(PIANO_MOODS).map((m) => ({
      id: m.id,
      labelVi: m.nameVi,
      labelEn: m.nameEn,
      swatches: [...m.swatches],
    }));
  }

  public getActiveThemeId(): string {
    return this.activeMoodId;
  }

  public setThemeId(themeId: string): void {
    const mood = themeId as PianoMoodId;
    if (PIANO_MOODS[mood]) {
      this.setMood(mood);
    }
  }

  updateConfig(partial: Partial<SpaceConfig>): void {
    if (typeof partial.fog?.density === 'number' && this.scene.fog instanceof THREE.FogExp2) {
      this.pianoState.fogDensity = partial.fog.density;
      this.scene.fog.density = partial.fog.density;
    }
  }

  getScene(): THREE.Scene {
    return this.scene;
  }

  getGroundHeight(_x: number, _z: number): number {
    return PIANO_DIMENSIONS.BRIDGE_Y;
  }

  getSpawnPoint(): ISpawnPoint {
    return {
      position: new THREE.Vector3(0.0, 88.0, 285.0),
      lookAt: new THREE.Vector3(0.0, 48.0, -60.0),
    };
  }

  getWanderBounds(): IWanderBounds {
    return {
      radius: WORLD_EXPLORATION_RADIUS,
      center: new THREE.Vector3(0, 0, 0),
      minX: -WORLD_EXPLORATION_RADIUS,
      maxX: WORLD_EXPLORATION_RADIUS,
      minZ: -WORLD_EXPLORATION_RADIUS,
      maxZ: WORLD_EXPLORATION_RADIUS,
    };
  }

  getPointsOfInterest(): IPointOfInterest[] {
    return this.pointsOfInterest;
  }

  getPipeline(): CinematicPipeline | null {
    return null;
  }

  getQualityTier(): QualityTier {
    return this.runtime.getQualityTier();
  }

  setQualityTier(tier: QualityTier): void {
    this.runtime.setQualityTier(tier);
    this.setAetherQualityMode(tier === 'low' ? 'lite' : 'high');
  }

  getPerfMetrics(): WorldPerfMetrics {
    return this.runtime.getPerfMetrics();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.initialized = false;
    this.boundCamera = null;

    for (const id of this.scheduledTimeouts) {
      window.clearTimeout(id);
    }
    this.scheduledTimeouts.clear();
    this.sequencedHeldKeys.clear();
    this.manualHeldKeys.clear();

    this.musicEngine.dispose();
    this.synth.dispose();

    this.pipeline?.dispose();
    this.pipeline = null;

    this.pmremTarget?.dispose();
    this.pmremTarget = null;

    this.fallingNotes?.dispose();
    this.fallingNotes = null;

    this.atmosphere?.dispose();
    this.atmosphere = null;

    this.orchestra?.dispose();
    this.orchestra = null;

    this.visualFeast?.dispose();
    this.visualFeast = null;

    this.musicalRealms?.dispose();
    this.musicalRealms = null;

    this.festivalCrowd?.dispose();
    this.festivalCrowd = null;

    this.landscape?.dispose();
    this.landscape = null;

    this.spiritFauna?.dispose();
    this.spiritFauna = null;

    this.aetherSkyAndLeyLines?.dispose();
    this.aetherSkyAndLeyLines = null;

    this.aetherArchitecture?.dispose();
    this.aetherArchitecture = null;

    this.pianoBridge?.dispose();
    this.pianoBridge = null;

    this.lakeAndSky?.dispose();
    this.lakeAndSky = null;

    this.runtime.dispose();
    ThreeResourceDisposer.disposeHierarchy(this.scene);

    this.scene.environment = null;
    this.scene.background = null;
    this.scene.fog = null;
    this.scene.clear();

    if (this.rendererRef && this.prevHostState) {
      this.rendererRef.toneMapping = this.prevHostState.toneMapping;
      this.rendererRef.toneMappingExposure = this.prevHostState.toneMappingExposure;
      if (typeof this.rendererRef.setPixelRatio === 'function') {
        this.rendererRef.setPixelRatio(this.prevHostState.pixelRatio);
      }
    }
    this.rendererRef = null;
    this.prevHostState = null;
    this.hemiLight = null;
    this.keyLight = null;
    this.rimLight = null;
    this.backLight = null;
  }
}
