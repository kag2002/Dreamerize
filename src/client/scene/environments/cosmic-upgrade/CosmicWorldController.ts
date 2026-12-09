import * as THREE from 'three';
import { AtmosphereAndTerrain } from './AtmosphereAndTerrain';
import { DimensionalRift } from './DimensionalRift';
import { KatawareSkyEvent } from './KatawareSkyEvent';
import { TimeDilationField } from './TimeDilationField';
import { ResonantWayfinding, WayfindingStationSpec } from './ResonantWayfinding';
import { ChronoEchoWreck } from './ChronoEchoWreck';
import { CosmicStateManager } from './CosmicStateManager';

export interface CosmicWorldControllerOptions {
  scene: THREE.Scene;
  renderer?: THREE.WebGLRenderer;
  camera?: THREE.Camera;
  directionalLight?: THREE.DirectionalLight | null;
  blackHoleCenter?: THREE.Vector3;
  getGroundHeight: (x: number, z: number) => number;
  /** Set true only if the active render target supports stencilBuffer */
  useStencilPortal?: boolean;
}

// Scratch objects (Zero GC Allocation in update)
const _fallbackPlayerPos = new THREE.Vector3();
const _fallbackCam = new THREE.PerspectiveCamera();

/**
 * CosmicWorldController
 * Single integration entry point orchestrating all 7 cosmic upgrade modules:
 * 1. AtmosphereAndTerrain
 * 2. DimensionalRift
 * 3. KatawareSkyEvent
 * 4. TimeDilationField
 * 5. ResonantWayfinding
 * 6. ChronoEchoWreck
 * 7. CosmicStateManager
 */
export class CosmicWorldController {
  private readonly atmosphere: AtmosphereAndTerrain;
  private readonly rift: DimensionalRift;
  private readonly skyEvent: KatawareSkyEvent;
  private readonly timeDilation: TimeDilationField;
  private readonly wayfinding: ResonantWayfinding;
  private readonly chronoWreck: ChronoEchoWreck;
  private readonly stateManager: CosmicStateManager;

  constructor(options: CosmicWorldControllerOptions) {
    const bhCenter = (options.blackHoleCenter ?? new THREE.Vector3(-46, 50, -182)).clone();
    const bhDir = bhCenter.clone().normalize();
    const getH = options.getGroundHeight;

    // 1. Atmosphere, Relighting & Horizon Ridge
    this.atmosphere = new AtmosphereAndTerrain({
      scene: options.scene,
      renderer: options.renderer,
      directionalLight: options.directionalLight,
      blackHoleDir: bhDir,
      getGroundHeight: getH,
      horizonRadius: 245
    });

    // 2. Dimensional Rift (framing the Gravity Rift valley behind Quantum Stargate)
    const riftPos = new THREE.Vector3(-4.0, getH(-4.0, -34.0) + 8.5, -34.0);
    this.rift = new DimensionalRift({
      scene: options.scene,
      renderer: options.renderer,
      position: riftPos,
      rotationY: 0.12,
      height: 16.0,
      useStencilPortal: options.useStencilPortal ?? false
    });

    // 3. Kataware Sky Event ("Your Name" Twilight + Dual Comet + Starlight Ash)
    this.skyEvent = new KatawareSkyEvent({
      scene: options.scene,
      blackHoleDir: bhDir
    });

    // 4. Relativistic Time Dilation Field around Gravity Rift approach
    const dilationCenter = new THREE.Vector3(-24.0, getH(-24.0, -68.0) + 1.5, -68.0);
    this.timeDilation = new TimeDilationField({
      scene: options.scene,
      fieldCenter: dilationCenter,
      blackHoleCenter: bhCenter
    });

    // 5. Resonant Wayfinding Obsidian Pillars & Overhead Constellations
    const stations: WayfindingStationSpec[] = [
      { id: 1, position: new THREE.Vector3(-9.5, getH(-9.5, 2.0), 2.0) },
      { id: 2, position: new THREE.Vector3(24.0, getH(24.0, 6.0), 6.0) },
      { id: 3, position: new THREE.Vector3(-34.0, getH(-34.0, -14.0), -14.0) },
      { id: 4, position: new THREE.Vector3(58.0, getH(58.0, -18.0), -18.0) },
      { id: 5, position: new THREE.Vector3(-72.0, getH(-72.0, 48.0), 48.0) }
    ];
    this.wayfinding = new ResonantWayfinding({
      scene: options.scene,
      stations,
      riftPosition: riftPos
    });

    // 6. Chrono Echo Wreck at Derelict Starship Graveyard
    const wreckPos = new THREE.Vector3(-92.0, getH(-92.0, 68.0), 68.0);
    this.chronoWreck = new ChronoEchoWreck({
      scene: options.scene,
      wreckPosition: wreckPos,
      getGroundHeight: getH
    });

    // 7. Cosmic State Manager (Weather Cycle + LightBridges + Progression + Debug Hook)
    this.stateManager = new CosmicStateManager({
      scene: options.scene,
      getGroundHeight: getH,
      totalStations: stations.length,
      onSyncWeights: (twilightMix, nebulaMix) => {
        this.atmosphere.syncAtmosphere(twilightMix, nebulaMix);
        this.skyEvent.setSkyWeights(twilightMix, nebulaMix);
        this.rift.setTwilightBoost(twilightMix);
        this.timeDilation.setNebulaLift(nebulaMix);
      },
      onTriggerComet: () => {
        this.skyEvent.triggerComet();
      },
      onUnlockStationEffect: (stationId, allUnlocked) => {
        this.wayfinding.unlockStation(stationId);
        if (stationId === 2) {
          this.rift.upgradeCore();
        }
        if (allUnlocked) {
          this.wayfinding.activateCosmicHarmony();
        }
      }
    });
  }

  public unlockStation(stationId: number): void {
    this.stateManager.unlockStation(stationId);
  }

  public getWalkableMeshes(): THREE.Mesh[] {
    return this.stateManager.walkableMeshes;
  }

  public update(
    delta: number,
    elapsedTime: number,
    playerPosition?: THREE.Vector3,
    camera?: THREE.Camera
  ): void {
    const dt = Math.min(delta, 0.05);
    const pPos = playerPosition ?? _fallbackPlayerPos.set(0, 0, 0);
    const cam = camera ?? _fallbackCam;

    this.stateManager.update(dt, elapsedTime, pPos, cam);
    this.atmosphere.update(dt, elapsedTime, pPos, cam);
    this.rift.update(dt, elapsedTime, pPos, cam);
    this.skyEvent.update(dt, elapsedTime, pPos, cam);
    this.timeDilation.update(dt, elapsedTime, pPos, cam);
    this.wayfinding.update(dt, elapsedTime, pPos, cam);
    this.chronoWreck.update(dt, elapsedTime, pPos, cam);
  }

  public dispose(): void {
    this.stateManager.dispose();
    this.chronoWreck.dispose();
    this.wayfinding.dispose();
    this.timeDilation.dispose();
    this.skyEvent.dispose();
    this.rift.dispose();
    this.atmosphere.dispose();
  }
}
