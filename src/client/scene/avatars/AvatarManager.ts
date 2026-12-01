import * as THREE from 'three';
import { getLocomotionMountSpec } from '../../../shared/data/locomotionMounts';
import { getCharacterById } from '../../../shared/data/pixelCharacters';
import { getInteractionById } from '../../../shared/data/spiritInteractions';
import {
  AvatarAnimState,
  CharacterId,
  InteractionId,
  LocomotionMode,
  RoomEvent,
  RoomStateSnapshot,
  SignatureVfxType,
  SpiritPlayerState,
} from '../../../shared/types/multiplayer';
import { computeStudyAuraPower } from '../../../shared/simulation/RoomSimulation';
import { ISpace } from '../ISpace';
import { CameraController } from '../camera/CameraController';
import { PixelAvatarEntity } from './PixelAvatarEntity';
import { PixelVfxSystem } from './PixelVfxSystem';

export interface ProjectedSpiritBubble {
  playerId: string;
  screenX: number;
  screenY: number;
  visible: boolean;
  proximityFactor: number;
  player: SpiritPlayerState;
}

export interface LocalMotionState {
  pos: [number, number, number];
  vel: [number, number];
  facing: -1 | 1;
  animState: AvatarAnimState;
}

export class AvatarManager {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private space: ISpace;
  private cameraController: CameraController | null;
  private readonly domElement: HTMLElement | null;

  private readonly vfxSystem: PixelVfxSystem;
  private readonly entities = new Map<string, PixelAvatarEntity>();
  private readonly activePlayerIds = new Set<string>();
  private readonly projectedBubblePool: ProjectedSpiritBubble[] = [];
  private readonly projectedBubbles: ProjectedSpiritBubble[] = [];
  private readonly groundHeightGetter = (x: number, z: number): number =>
    this.safeGroundHeight(x, z, 0);
  private latestSnapshot: RoomStateSnapshot | null = null;
  private localPlayerId: string | null = null;

  // Local player predicted kinematics
  private readonly localPos = new THREE.Vector3(0, 0, 0);
  private localVelX = 0;
  private localVelZ = 0;
  private localVelY = 0;
  private localFacing: -1 | 1 = 1;
  private localAnimState: AvatarAnimState = 'idle';
  private localInitialized = false;
  private localActionUntil = 0;
  private localLastSignatureVfxAt = 0;

  // Flight state
  private isFlying = false;
  private spaceHoldDuration = 0;
  private spacePressed = false;
  private keyDescend = false;
  private keyAscend = false;
  private lastSpaceTapAt = 0;
  private lastFlightVfxAt = 0;
  private manualFlightDisabledInAir = false;
  private lastLocomotion: LocomotionMode | null = null;
  private readonly remoteTrailAt = new Map<string, number>();
  private readonly interactionVfxNextAt = new Map<string, number>();
  private localSustainedVfx: {
    type: SignatureVfxType;
    expiresAt: number;
    nextPulseAt: number;
  } | null = null;
  private studyAuraAcc = 0;
  private studyRingAt = 0;
  private readonly tmpStudyCenter = new THREE.Vector3();

  // Keyboard state
  private inputBlocked = false;
  private keyForward = false;
  private keyBackward = false;
  private keyLeft = false;
  private keyRight = false;
  private keySprint = false;
  private jumpQueued = false;

  // Reusable math scratch
  private readonly tmpHead = new THREE.Vector3();
  private readonly tmpProjected = new THREE.Vector3();
  private readonly tmpCamForward = new THREE.Vector3();
  private readonly tmpToHead = new THREE.Vector3();
  private readonly tmpEventPos = new THREE.Vector3();

  private onKeyDownBound: ((e: KeyboardEvent) => void) | null = null;
  private onKeyUpBound: ((e: KeyboardEvent) => void) | null = null;
  private onBlurBound: (() => void) | null = null;

  public onProjectBubbles?: (bubbles: ProjectedSpiritBubble[]) => void;
  public onLocalAction?: () => void;
  public onLocalInteraction?: (interactionId: InteractionId) => void;
  public onFlightChange?: (flying: boolean) => void;

  private disposed = false;

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    space: ISpace,
    cameraController: CameraController | null = null,
    domElement: HTMLElement | null = null
  ) {
    this.scene = scene;
    this.camera = camera;
    this.space = space;
    this.cameraController = cameraController;
    this.domElement = domElement;
    this.vfxSystem = new PixelVfxSystem(scene);

    const spawn = space.getSpawnPoint?.();
    if (spawn) {
      const gy = this.safeGroundHeight(spawn.position.x, spawn.position.z, spawn.position.y);
      this.localPos.set(spawn.position.x, gy, spawn.position.z);
    }

    this.attachInputListeners();
  }

  public setSpace(space: ISpace): void {
    this.space = space;
    const gy = this.safeGroundHeight(this.localPos.x, this.localPos.z, this.localPos.y);
    if (this.localPos.y < gy) {
      this.localPos.y = gy;
    }
  }

  public isDisposed(): boolean {
    return this.disposed;
  }

  public getScene(): THREE.Scene {
    return this.scene;
  }

  public setCameraController(controller: CameraController | null): void {
    this.cameraController = controller;
  }

  public setInputBlocked(blocked: boolean): void {
    this.inputBlocked = blocked;
    if (blocked) {
      this.clearMovementKeys();
    }
  }

  public getVfxSystem(): PixelVfxSystem {
    return this.vfxSystem;
  }

  public getLocalPlayerPosition(): THREE.Vector3 | null {
    return this.localInitialized ? this.localPos : null;
  }

  public getLocalMotionState(): LocalMotionState {
    return {
      pos: [this.localPos.x, this.localPos.y, this.localPos.z],
      vel: [this.localVelX, this.localVelZ],
      facing: this.localFacing,
      animState: this.localAnimState,
    };
  }

  public isFlyingNow(): boolean {
    return this.isFlying;
  }

  private setFlight(flying: boolean): void {
    if (this.isFlying === flying) return;
    this.isFlying = flying;
    if (!flying) {
      this.spaceHoldDuration = 0;
    }
    this.onFlightChange?.(flying);
  }

  public toggleFlight(): boolean {
    const next = !this.isFlying;
    const groundY = this.safeGroundHeight(this.localPos.x, this.localPos.z, this.localPos.y);
    if (next) {
      this.manualFlightDisabledInAir = false;
      this.setFlight(true);
      if (this.localPos.y <= groundY + 0.5) {
        this.localPos.y = groundY + 1.5;
      }
      this.localVelY = Math.max(this.localVelY, 5.5);
      const nowMs = performance.now();
      if (nowMs - this.lastFlightVfxAt >= 180) {
        this.lastFlightVfxAt = nowMs;
        this.tmpEventPos.set(this.localPos.x, this.localPos.y - 0.15, this.localPos.z);
        this.vfxSystem.triggerSignatureVfx('dragon_orb', this.tmpEventPos, this.localFacing);
      }
    } else {
      if (this.localPos.y > groundY + 0.1) {
        this.manualFlightDisabledInAir = true;
      }
      this.setFlight(false);
    }
    return this.isFlying;
  }

  private safeGroundHeight(x: number, z: number, fallback = 0): number {
    try {
      const h = this.space.getGroundHeight(x, z);
      return Number.isFinite(h) ? h : fallback;
    } catch {
      return fallback;
    }
  }

  private clearMovementKeys(): void {
    this.keyForward = false;
    this.keyBackward = false;
    this.keyLeft = false;
    this.keyRight = false;
    this.keySprint = false;
    this.jumpQueued = false;
    this.spacePressed = false;
    this.spaceHoldDuration = 0;
    this.keyDescend = false;
    this.keyAscend = false;
  }

  private attachInputListeners(): void {
    if (typeof window === 'undefined') return;

    this.onKeyDownBound = (e: KeyboardEvent) => {
      if (this.disposed || this.inputBlocked) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }

      const hasModifier = e.ctrlKey || e.metaKey || e.altKey;

      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          this.keyForward = true;
          break;
        case 'KeyS':
        case 'ArrowDown':
          this.keyBackward = true;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          this.keyLeft = true;
          break;
        case 'KeyD':
        case 'ArrowRight':
          this.keyRight = true;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          this.keySprint = true;
          break;
        case 'Space':
          if (this.cameraController?.mode !== 'first_person' && !hasModifier) {
            e.preventDefault();
            if (target && (tag === 'BUTTON' || tag === 'A')) {
              target.blur();
            }
            const nowMs = performance.now();
            if (!e.repeat) {
              const isDoubleTap = nowMs - this.lastSpaceTapAt <= 320;
              this.lastSpaceTapAt = nowMs;
              this.spaceHoldDuration = 0;
              if (isDoubleTap && !this.isFlying) {
                this.manualFlightDisabledInAir = false;
                this.setFlight(true);
                const gy = this.safeGroundHeight(this.localPos.x, this.localPos.z, this.localPos.y);
                if (this.localPos.y <= gy + 0.3) {
                  this.localPos.y = gy + 0.6;
                }
                this.localVelY = Math.max(this.localVelY, 8.5);
              } else if (!this.isFlying) {
                this.jumpQueued = true;
              }
            }
            this.spacePressed = true;
          }
          break;
        case 'KeyR':
          if (!e.repeat && !hasModifier && this.cameraController?.mode !== 'first_person') {
            this.toggleFlight();
          }
          break;
        case 'KeyC':
          if (!hasModifier) {
            this.keyDescend = true;
          }
          break;
        case 'ControlLeft':
          if (!e.metaKey && !e.altKey) {
            this.keyDescend = true;
          }
          break;
        case 'PageUp':
          if (!hasModifier) {
            e.preventDefault();
            this.keyAscend = true;
          }
          break;
        case 'KeyE':
          if (!e.repeat && !hasModifier) {
            this.triggerLocalAction();
          }
          break;
      }
    };

    this.onKeyUpBound = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          this.keyForward = false;
          break;
        case 'KeyS':
        case 'ArrowDown':
          this.keyBackward = false;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          this.keyLeft = false;
          break;
        case 'KeyD':
        case 'ArrowRight':
          this.keyRight = false;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          this.keySprint = false;
          break;
        case 'Space':
          this.spacePressed = false;
          this.spaceHoldDuration = 0;
          break;
        case 'KeyC':
        case 'ControlLeft':
          this.keyDescend = false;
          break;
        case 'PageUp':
          this.keyAscend = false;
          break;
      }
    };

    this.onBlurBound = () => {
      this.clearMovementKeys();
    };

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
  }

  public triggerLocalAction(): void {
    if (this.disposed || !this.localPlayerId) return;
    const now = performance.now();
    this.localActionUntil = now + 550;
    this.localLastSignatureVfxAt = now;
    this.localAnimState = 'action';

    const localEntity = this.entities.get(this.localPlayerId);
    if (localEntity) {
      localEntity.triggerBounceImpulse();
      const spec = getCharacterById(localEntity.getPlayerState().characterId);
      this.vfxSystem.triggerSignatureVfx(spec.signatureVfx, this.localPos, this.localFacing);
    }
    this.onLocalAction?.();
  }

  public triggerLocalInteraction(interactionId: InteractionId): void {
    if (this.disposed || !this.localPlayerId) return;
    const now = performance.now();
    const spec = getInteractionById(interactionId);
    this.localActionUntil = now + spec.durationMs;
    this.localLastSignatureVfxAt = now;
    this.localAnimState = 'action';
    this.localSustainedVfx = null;

    const localEntity = this.entities.get(this.localPlayerId);
    if (localEntity) {
      localEntity.triggerBounceImpulse();
      localEntity.startLocalInteraction(interactionId, spec.durationMs, now);
    }
    this.vfxSystem.triggerSignatureVfx(spec.defaultVfx, this.localPos, this.localFacing);
    this.interactionVfxNextAt.set(this.localPlayerId, now + 820);
    this.onLocalInteraction?.(interactionId);
  }

  public triggerLocalVfx(vfxType: SignatureVfxType): void {
    if (this.disposed || !this.localPlayerId) return;
    const now = performance.now();
    const localEntity = this.entities.get(this.localPlayerId);
    if (localEntity) {
      localEntity.triggerBounceImpulse();
    }
    this.vfxSystem.triggerSignatureVfx(vfxType, this.localPos, this.localFacing);
    this.localSustainedVfx = {
      type: vfxType,
      expiresAt: now + 6000,
      nextPulseAt: now + 720,
    };
  }

  /**
   * Plays a snappy bounce + signature VFX burst when the local player swaps characters.
   */
  public triggerCharacterSwapFx(characterId: CharacterId): void {
    if (this.disposed || !this.localPlayerId) return;
    const localEntity = this.entities.get(this.localPlayerId);
    if (localEntity) {
      localEntity.triggerBounceImpulse();
    }
    const spec = getCharacterById(characterId);
    this.vfxSystem.triggerSignatureVfx(spec.signatureVfx, this.localPos, this.localFacing);
  }

  public syncSnapshot(snapshot: RoomStateSnapshot, localPlayerId: string | null): void {
    if (this.disposed) return;
    this.latestSnapshot = snapshot;
    this.localPlayerId = localPlayerId;
    const nowMs = performance.now();

    this.activePlayerIds.clear();
    for (let i = 0; i < snapshot.players.length; i++) {
      this.activePlayerIds.add(snapshot.players[i].id);
    }
    for (const [id, entity] of this.entities) {
      if (!this.activePlayerIds.has(id)) {
        entity.dispose();
        this.entities.delete(id);
        this.remoteTrailAt.delete(id);
        this.interactionVfxNextAt.delete(id);
      }
    }

    for (const player of snapshot.players) {
      const isLocal = localPlayerId !== null && player.id === localPlayerId;
      let entity = this.entities.get(player.id);

      if (!entity) {
        entity = new PixelAvatarEntity(this.scene, player, isLocal, snapshot.roleSwapMode);
        this.entities.set(player.id, entity);

        if (isLocal && !this.localInitialized) {
          const gy = this.safeGroundHeight(player.pos[0], player.pos[2], player.pos[1]);
          this.localPos.set(player.pos[0], Math.max(gy, player.pos[1]), player.pos[2]);
          this.localFacing = player.facing;
          this.localAnimState = player.animState;
          this.localInitialized = true;
          entity.setLocalPoseXYZ(
            this.localPos.x,
            this.localPos.y,
            this.localPos.z,
            this.localFacing,
            this.localAnimState
          );
        }
      } else {
        const prevState = entity.getPlayerState();
        entity.syncState(player, snapshot.roleSwapMode, nowMs);

        // Trigger remote signature VFX on state transition
        if (
          prevState.animState !== 'action' &&
          player.animState === 'action' &&
          (!isLocal || nowMs - this.localLastSignatureVfxAt > 650)
        ) {
          const spec = getCharacterById(player.characterId);
          this.tmpEventPos.copy(entity.getPosition());
          this.vfxSystem.triggerSignatureVfx(spec.signatureVfx, this.tmpEventPos, player.facing);
        }

        // Trigger Cry waterfall flood ring on cry emote onset
        if (player.activeEmote?.id === 'cry' && prevState.activeEmote?.id !== 'cry') {
          const pos = isLocal ? this.localPos : entity.getPosition();
          this.vfxSystem.triggerCryFlood(pos, Boolean(player.activeEmote.magnified));
        }
      }
    }

    this.vfxSystem.syncStickers(snapshot.stickers, this.groundHeightGetter, snapshot.serverTime);
    this.vfxSystem.syncVotingZone(snapshot.votingZone, this.groundHeightGetter);
    this.vfxSystem.syncMicroEvent(snapshot.microEvent, this.groundHeightGetter);
  }

  public handleRoomEvents(events: RoomEvent[]): void {
    if (this.disposed || !events.length) return;
    const nowMs = performance.now();

    for (const ev of events) {
      switch (ev.type) {
        case 'boop': {
          this.tmpEventPos.set(ev.pos[0], ev.pos[1], ev.pos[2]);
          this.vfxSystem.triggerBoopBurst(this.tmpEventPos);
          this.entities.get(ev.playerAId)?.triggerBounceImpulse();
          this.entities.get(ev.playerBId)?.triggerBounceImpulse();
          break;
        }
        case 'map_combo': {
          this.tmpEventPos.set(ev.pos[0], ev.pos[1], ev.pos[2]);
          this.vfxSystem.triggerMapCombo(ev.comboKey, this.tmpEventPos);
          break;
        }
        case 'micro_event_claim': {
          this.tmpEventPos.set(ev.pos[0], ev.pos[1], ev.pos[2]);
          this.vfxSystem.triggerSignatureVfx('gold_coins', this.tmpEventPos, 1);
          break;
        }
        case 'combine_accepted': {
          const entA = this.entities.get(ev.playerAId);
          const entB = this.entities.get(ev.playerBId);
          if (entA) {
            this.vfxSystem.triggerSignatureVfx('rainbow_stars', entA.getPosition(), 1);
            entA.triggerBounceImpulse();
          }
          if (entB) {
            this.vfxSystem.triggerSignatureVfx('rainbow_stars', entB.getPosition(), -1);
            entB.triggerBounceImpulse();
          }
          break;
        }
        case 'domino': {
          const target = this.entities.get(ev.targetId);
          if (target) {
            target.triggerBounceImpulse();
            this.vfxSystem.triggerSignatureVfx('rainbow_stars', target.getPosition(), 1);
          }
          break;
        }
        case 'interaction': {
          const actor = this.entities.get(ev.playerId);
          const isRecentLocal =
            ev.playerId === this.localPlayerId &&
            nowMs - this.localLastSignatureVfxAt < 450;
          if (!isRecentLocal) {
            if (actor) {
              actor.triggerBounceImpulse();
              this.vfxSystem.triggerSignatureVfx(ev.vfx, actor.getPosition(), actor.getPlayerState().facing);
              this.interactionVfxNextAt.set(ev.playerId, nowMs + 820);
            } else {
              this.tmpEventPos.set(ev.pos[0], ev.pos[1], ev.pos[2]);
              this.vfxSystem.triggerSignatureVfx(ev.vfx, this.tmpEventPos, 1);
            }
          }
          if (ev.partnerId) {
            this.entities.get(ev.partnerId)?.triggerBounceImpulse();
          }
          break;
        }
      }
    }
  }

  private updateLocalKinematics(dt: number, nowMs: number): void {
    if (!this.localPlayerId) return;
    const localEntity = this.entities.get(this.localPlayerId);
    const localState = localEntity?.getPlayerState();
    const camMode = this.cameraController?.mode;

    if (camMode === 'focus_window') {
      this.localVelX = 0;
      this.localVelZ = 0;
      this.localVelY = 0;
      this.clearMovementKeys();
      this.localAnimState = 'idle';
      this.localInitialized = true;
      localEntity?.setVisible(false);
      localEntity?.setLocalPoseXYZ(
        this.localPos.x,
        this.localPos.y,
        this.localPos.z,
        this.localFacing,
        this.localAnimState
      );
      return;
    }

    if (camMode === 'first_person') {
      // In FPV, FPVController moves the camera; mirror camera position (preserving altitude) and hide local billboard
      const gy = this.safeGroundHeight(this.camera.position.x, this.camera.position.z, 0);
      const fpvFeetY = Math.max(gy, this.camera.position.y - 1.7);
      this.localPos.set(this.camera.position.x, fpvFeetY, this.camera.position.z);
      this.localVelX = 0;
      this.localVelZ = 0;
      this.localVelY = 0;
      this.localAnimState =
        nowMs < this.localActionUntil ? 'action' : fpvFeetY > gy + 0.12 ? 'jump' : 'idle';
      this.localInitialized = true;
      localEntity?.setVisible(false);
      localEntity?.setLocalPoseXYZ(
        this.localPos.x,
        this.localPos.y,
        this.localPos.z,
        this.localFacing,
        this.localAnimState
      );
      return;
    }

    localEntity?.setVisible(true);

    // Space-hold (> 0.22s) flight activation
    if (this.spacePressed && !this.inputBlocked && camMode !== 'auto_wander') {
      this.spaceHoldDuration += dt;
      if (!this.isFlying && this.spaceHoldDuration > 0.22) {
        this.manualFlightDisabledInAir = false;
        this.setFlight(true);
      }
    } else {
      this.spaceHoldDuration = 0;
    }

    let forwardInput = (this.keyForward ? 1 : 0) - (this.keyBackward ? 1 : 0);
    let rightInput = (this.keyRight ? 1 : 0) - (this.keyLeft ? 1 : 0);

    if (this.inputBlocked || camMode === 'auto_wander') {
      forwardInput = 0;
      rightInput = 0;
    }

    const inputMag = Math.hypot(forwardInput, rightInput);
    if (inputMag > 1) {
      forwardInput /= inputMag;
      rightInput /= inputMag;
    }

    const yaw =
      camMode === 'third_person' && this.cameraController
        ? this.cameraController.getThirdPersonYaw()
        : this.camera.rotation.y;

    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const fwdX = -sinY;
    const fwdZ = -cosY;
    const rightX = cosY;
    const rightZ = -sinY;

    const moveX = fwdX * forwardInput + rightX * rightInput;
    const moveZ = fwdZ * forwardInput + rightZ * rightInput;

    const activeMode: LocomotionMode = localState?.locomotion ?? 'walk';
    const mountSpec = getLocomotionMountSpec(activeMode);

    let maxSpeed = this.keySprint ? 14.5 : 9.5;
    if (localState?.powerUp?.type === 'speed') {
      maxSpeed *= 1.45;
    }
    maxSpeed *= mountSpec.speedMultiplier;
    if (this.isFlying) {
      maxSpeed *= 1.28;
    }

    const targetVx = moveX * maxSpeed;
    const targetVz = moveZ * maxSpeed;
    const accelLerp = 1 - Math.exp(-(inputMag > 0.01 ? 16.0 : 12.0) * dt);
    this.localVelX = THREE.MathUtils.lerp(this.localVelX, targetVx, accelLerp);
    this.localVelZ = THREE.MathUtils.lerp(this.localVelZ, targetVz, accelLerp);

    this.localPos.x += this.localVelX * dt;
    this.localPos.z += this.localVelZ * dt;

    // Clamp to space wander bounds
    const bounds = this.space.getWanderBounds?.();
    if (bounds) {
      const dx = this.localPos.x - bounds.center.x;
      const dz = this.localPos.z - bounds.center.z;
      const maxR = Math.max(2, bounds.radius - 1.5);
      const dist = Math.hypot(dx, dz);
      if (dist > maxR && dist > 1e-5) {
        const s = maxR / dist;
        this.localPos.x = bounds.center.x + dx * s;
        this.localPos.z = bounds.center.z + dz * s;
      }
      if (bounds.minX !== undefined) this.localPos.x = Math.max(bounds.minX, this.localPos.x);
      if (bounds.maxX !== undefined) this.localPos.x = Math.min(bounds.maxX, this.localPos.x);
      if (bounds.minZ !== undefined) this.localPos.z = Math.max(bounds.minZ, this.localPos.z);
      if (bounds.maxZ !== undefined) this.localPos.z = Math.min(bounds.maxZ, this.localPos.z);
    }

    // Grounding, flight mount auto-takeoff/hover & jump physics
    const groundY = this.safeGroundHeight(this.localPos.x, this.localPos.z, this.localPos.y);
    const currentLocomotion: LocomotionMode | null = localState?.locomotion ?? null;
    const locomotionChanged =
      currentLocomotion !== null &&
      this.lastLocomotion !== null &&
      currentLocomotion !== this.lastLocomotion;

    if (locomotionChanged && currentLocomotion) {
      this.tmpEventPos.set(this.localPos.x, this.localPos.y, this.localPos.z);
      this.vfxSystem.triggerMountEquipVfx(currentLocomotion, this.tmpEventPos, this.localFacing);
      localEntity?.triggerBounceImpulse();
      if (mountSpec.autoFloat && !this.keyDescend) {
        this.manualFlightDisabledInAir = false;
        this.setFlight(true);
        this.localPos.y = Math.max(this.localPos.y, groundY + mountSpec.autoTakeoffAltitude);
        this.localVelY = Math.max(this.localVelY, 2.4);
      }
    } else if (
      mountSpec.autoFloat &&
      !this.isFlying &&
      !this.keyDescend &&
      !this.manualFlightDisabledInAir &&
      this.localPos.y > groundY + 0.35
    ) {
      this.setFlight(true);
    }
    this.lastLocomotion = currentLocomotion;

    if (this.isFlying) {
      this.jumpQueued = false;
      const ascending = !this.inputBlocked && (this.spacePressed || this.keyAscend);
      const descending = !this.inputBlocked && this.keyDescend;
      const targetVy = ascending ? 11.0 : descending ? -11.0 : 0;
      const vertLerp = 1 - Math.exp(-10.0 * dt);
      this.localVelY = THREE.MathUtils.lerp(this.localVelY, targetVy, vertLerp);
      if (targetVy === 0 && Math.abs(this.localVelY) < 0.05) {
        this.localVelY = 0;
      }

      this.localPos.y += this.localVelY * dt;
      this.localPos.y = THREE.MathUtils.clamp(this.localPos.y, groundY, groundY + 60.0);

      if (this.localPos.y >= groundY + 60.0 && this.localVelY > 0) {
        this.localVelY = 0;
      }

      if (this.localPos.y <= groundY + 0.05 && descending) {
        this.localPos.y = groundY;
        this.localVelY = 0;
        this.manualFlightDisabledInAir = false;
        this.setFlight(false);
      }
    } else {
      const grounded = this.localPos.y <= groundY + 0.08 && this.localVelY <= 0.1;

      if (this.jumpQueued) {
        this.jumpQueued = false;
        if (grounded) {
          this.localVelY = 11.5;
        }
      }

      if (!grounded || this.localVelY > 0) {
        this.localVelY -= 28.0 * dt;
        this.localPos.y += this.localVelY * dt;
        if (this.localPos.y <= groundY) {
          this.localPos.y = groundY;
          this.localVelY = 0;
          this.manualFlightDisabledInAir = false;
        }
      } else {
        this.localPos.y = groundY;
        this.manualFlightDisabledInAir = false;
      }
    }

    // Horizontal screen-space facing
    if (Math.abs(rightInput) > 0.05) {
      this.localFacing = rightInput >= 0 ? 1 : -1;
    }

    const horizSpeed = Math.hypot(this.localVelX, this.localVelZ);
    if (nowMs < this.localActionUntil) {
      this.localAnimState = 'action';
    } else if (this.isFlying || this.localPos.y > groundY + 0.12) {
      this.localAnimState = 'jump';
    } else if (horizSpeed > 0.65) {
      this.localAnimState = 'walk';
    } else {
      this.localAnimState = 'idle';
    }

    // Emit mount-specific zero-GC pixel flight & turbo drift trails
    const emitFlightTrail =
      this.isFlying && (this.spacePressed || this.keyAscend || horizSpeed > 0.8 || mountSpec.autoFloat);
    const emitGroundTurboTrail =
      !this.isFlying && activeMode !== 'walk' && horizSpeed > 3.2;

    if (
      (emitFlightTrail || emitGroundTurboTrail) &&
      nowMs - this.lastFlightVfxAt >= mountSpec.trailIntervalMs
    ) {
      this.lastFlightVfxAt = nowMs;
      this.tmpEventPos.set(this.localPos.x, this.localPos.y, this.localPos.z);
      this.vfxSystem.triggerMountFlightTrail(
        activeMode,
        this.tmpEventPos,
        this.localFacing,
        this.isFlying
      );
    }

    this.localInitialized = true;
    localEntity?.setLocalPoseXYZ(
      this.localPos.x,
      this.localPos.y,
      this.localPos.z,
      this.localFacing,
      this.localAnimState
    );
  }

  public update(
    deltaTime: number,
    elapsedTime: number,
    options?: { skipProjection?: boolean }
  ): void {
    if (this.disposed) return;
    const dt = Math.min(Math.max(deltaTime, 0), 0.1);
    const nowMs = performance.now();
    const nowWallMs = Date.now();

    this.updateLocalKinematics(dt, nowMs);

    if (this.localSustainedVfx) {
      if (nowMs >= this.localSustainedVfx.expiresAt) {
        this.localSustainedVfx = null;
      } else if (nowMs >= this.localSustainedVfx.nextPulseAt) {
        this.vfxSystem.triggerSignatureVfx(
          this.localSustainedVfx.type,
          this.localPos,
          this.localFacing
        );
        this.localSustainedVfx.nextPulseAt = nowMs + 720;
      }
    }

    for (const entity of this.entities.values()) {
      entity.update(dt, elapsedTime, this.camera, this.groundHeightGetter, nowMs, nowWallMs);

      const activeInterId = entity.getActiveInteractionId(nowMs);
      if (activeInterId) {
        const nextVfxAt = this.interactionVfxNextAt.get(entity.playerId) ?? nowMs + 820;
        if (!this.interactionVfxNextAt.has(entity.playerId)) {
          this.interactionVfxNextAt.set(entity.playerId, nextVfxAt);
        } else if (nowMs >= nextVfxAt) {
          const interSpec = getInteractionById(activeInterId);
          const pos = entity.isLocal ? this.localPos : entity.getPosition();
          const facing = entity.isLocal ? this.localFacing : entity.getPlayerState().facing;
          this.vfxSystem.triggerSignatureVfx(interSpec.defaultVfx, pos, facing);
          this.interactionVfxNextAt.set(entity.playerId, nowMs + 820);
        }
      } else if (this.interactionVfxNextAt.has(entity.playerId)) {
        this.interactionVfxNextAt.delete(entity.playerId);
      }

      if (!entity.isLocal) {
        const pState = entity.getPlayerState();
        const rMode = pState.locomotion;
        const rSpec = getLocomotionMountSpec(rMode);
        const rPos = entity.getPosition();
        const rGround = this.groundHeightGetter(rPos.x, rPos.z);
        const rFlying = rPos.y > (Number.isFinite(rGround) ? rGround : rPos.y) + 0.45;
        const rSpeed = Math.hypot(pState.vel[0], pState.vel[1]);
        if ((rFlying && (rMode !== 'walk' || rSpeed > 0.8)) || (!rFlying && rMode !== 'walk' && rSpeed > 3.2)) {
          const prevAt = this.remoteTrailAt.get(entity.playerId) ?? 0;
          if (nowMs - prevAt >= Math.max(150, rSpec.trailIntervalMs * 1.25)) {
            this.remoteTrailAt.set(entity.playerId, nowMs);
            this.vfxSystem.triggerMountFlightTrail(rMode, rPos, pState.facing, rFlying);
          }
        }
      }
    }

    this.updateStudyAuras(dt, elapsedTime, nowMs, nowWallMs);

    this.vfxSystem.update(dt, elapsedTime, this.camera, nowWallMs);

    if (!options?.skipProjection) {
      this.projectBubbles();
    }
  }

  /** Number of players currently locked in studying (drives the crowd aura power). */
  public getStudierCount(): number {
    let n = 0;
    for (const entity of this.entities.values()) {
      if (entity.getPlayerState().studying) n += 1;
    }
    return n;
  }

  /**
   * Emits ONE single unified Super-Saiyan aura enveloping all floating studiers together:
   * soft cosmic circle + sparkling starfield + jagged lightning + rising flames.
   */
  private updateStudyAuras(
    dt: number,
    elapsedTime: number,
    nowMs: number,
    nowWallMs: number
  ): void {
    let count = 0;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    let maxStudySec = 0;
    for (const entity of this.entities.values()) {
      const st = entity.getPlayerState();
      if (!st.studying) continue;
      const p = entity.getPosition();
      sx += p.x;
      sy += p.y;
      sz += p.z;
      count += 1;
      if (st.studyingSince) {
        const sec = Math.max(0, (nowWallMs - st.studyingSince) / 1000);
        if (sec > maxStudySec) maxStudySec = sec;
      }
    }

    if (count === 0) {
      this.studyAuraAcc = 0;
      this.studyRingAt = 0;
      this.vfxSystem.syncStudyDomain(false, this.tmpStudyCenter, 1.5, 0, 0, elapsedTime, this.camera);
      return;
    }

    // Keep the inside-window view unobstructed while everyone outside sees the unified cosmic domain
    if (this.cameraController?.mode === 'focus_window') {
      this.vfxSystem.syncStudyDomain(false, this.tmpStudyCenter, 1.5, 0, 0, elapsedTime, this.camera);
      return;
    }

    this.tmpStudyCenter.set(sx / count, sy / count, sz / count);

    let maxHorizDist = 0;
    if (count > 1) {
      for (const entity of this.entities.values()) {
        if (!entity.getPlayerState().studying) continue;
        const p = entity.getPosition();
        const d = Math.hypot(p.x - this.tmpStudyCenter.x, p.z - this.tmpStudyCenter.z);
        if (d > maxHorizDist) maxHorizDist = d;
      }
    }
    const groupRadius = Math.max(1.55, maxHorizDist + 1.45);
    // Combine crowd power + study duration escalation
    const timeBonus = Math.min(0.65, maxStudySec / 90);
    const power = Math.min(2.6, computeStudyAuraPower(count) + timeBonus);

    this.vfxSystem.syncStudyDomain(
      true,
      this.tmpStudyCenter,
      groupRadius,
      count,
      maxStudySec,
      elapsedTime,
      this.camera
    );

    const rate = 18 + power * 24 + count * 3;
    this.studyAuraAcc += dt * rate;
    const flames = Math.min(10, Math.floor(this.studyAuraAcc));
    this.studyAuraAcc -= Math.floor(this.studyAuraAcc);

    if (flames > 0) {
      this.vfxSystem.emitStudyAura(this.tmpStudyCenter, power, flames, groupRadius, count);
    }
    const ringGap = Math.max(420, 1150 - power * 320);
    if (nowMs - this.studyRingAt >= ringGap) {
      this.studyRingAt = nowMs;
      this.vfxSystem.pulseStudyRing(this.tmpStudyCenter, power, groupRadius);
    }
  }

  /**
   * Projects every spirit avatar head position into viewport pixels and computes proximityFactor.
   * Reuses pooled bubble records so 60 FPS projection produces zero heap allocations.
   */
  public projectBubbles(): void {
    if (this.disposed || !this.onProjectBubbles) return;

    const width =
      this.domElement?.clientWidth ||
      (typeof window !== 'undefined' ? window.innerWidth : 1280) ||
      1280;
    const height =
      this.domElement?.clientHeight ||
      (typeof window !== 'undefined' ? window.innerHeight : 720) ||
      720;

    this.camera.updateMatrixWorld();
    this.camera.getWorldDirection(this.tmpCamForward);

    const refPos =
      this.cameraController?.mode === 'focus_window' || !this.localInitialized
        ? this.camera.position
        : this.localPos;
    const bubbles = this.projectedBubbles;
    bubbles.length = 0;
    let poolIdx = 0;

    for (const entity of this.entities.values()) {
      const player = entity.getPlayerState();
      const entityPos = entity.getPosition();

      let entry = this.projectedBubblePool[poolIdx];
      if (!entry) {
        entry = {
          playerId: player.id,
          screenX: -9999,
          screenY: -9999,
          visible: false,
          proximityFactor: 1.0,
          player,
        };
        this.projectedBubblePool[poolIdx] = entry;
      }
      poolIdx += 1;

      // Hide local bubble in first-person or focus_window if entity itself is hidden
      if (
        entity.isLocal &&
        (this.cameraController?.mode === 'first_person' ||
          this.cameraController?.mode === 'focus_window')
      ) {
        entry.playerId = player.id;
        entry.screenX = -9999;
        entry.screenY = -9999;
        entry.visible = false;
        entry.proximityFactor = 1.0;
        entry.player = player;
        bubbles.push(entry);
        continue;
      }

      entity.getHeadWorldPosition(this.tmpHead);
      this.tmpToHead.subVectors(this.tmpHead, this.camera.position);
      const inFront = this.tmpToHead.dot(this.tmpCamForward) > 0.05;

      this.tmpProjected.copy(this.tmpHead).project(this.camera);
      const screenX = (this.tmpProjected.x * 0.5 + 0.5) * width;
      const screenY = (-this.tmpProjected.y * 0.5 + 0.5) * height;

      const visible =
        inFront &&
        this.tmpProjected.z >= -1 &&
        this.tmpProjected.z <= 1 &&
        screenX >= -140 &&
        screenX <= width + 140 &&
        screenY >= -140 &&
        screenY <= height + 140;

      const dist = entity.isLocal ? 0 : entityPos.distanceTo(refPos);
      let proximityFactor: number;
      if (dist <= 8) {
        proximityFactor = 1.0;
      } else if (dist <= 24) {
        proximityFactor = 1.0 - ((dist - 8) / 16) * (1.0 - 0.22);
      } else {
        proximityFactor = 0.15;
      }

      entry.playerId = player.id;
      entry.screenX = screenX;
      entry.screenY = screenY;
      entry.visible = visible;
      entry.proximityFactor = proximityFactor;
      entry.player = player;
      bubbles.push(entry);
    }

    this.onProjectBubbles(bubbles);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (typeof window !== 'undefined') {
      if (this.onKeyDownBound) {
        window.removeEventListener('keydown', this.onKeyDownBound);
        this.onKeyDownBound = null;
      }
      if (this.onKeyUpBound) {
        window.removeEventListener('keyup', this.onKeyUpBound);
        this.onKeyUpBound = null;
      }
      if (this.onBlurBound) {
        window.removeEventListener('blur', this.onBlurBound);
        this.onBlurBound = null;
      }
    }

    for (const entity of this.entities.values()) {
      entity.dispose();
    }
    this.entities.clear();
    this.remoteTrailAt.clear();
    this.interactionVfxNextAt.clear();
    this.localSustainedVfx = null;

    this.vfxSystem.dispose();
    this.latestSnapshot = null;
    this.isFlying = false;
    this.clearMovementKeys();
    this.onProjectBubbles = undefined;
    this.onLocalAction = undefined;
    this.onLocalInteraction = undefined;
    this.onFlightChange = undefined;
  }
}
