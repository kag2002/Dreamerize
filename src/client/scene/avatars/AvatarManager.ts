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
import {
  BOOP_COOLDOWN_MS,
  computeStudyAuraPower,
  computeStudySlot,
  evaluateMicroEventPos,
  MICRO_EVENT_CLAIM_HEIGHT,
  MICRO_EVENT_CLAIM_RADIUS,
  PLAYER_COLLISION_HEIGHT,
  PLAYER_COLLISION_RADIUS,
} from '../../../shared/simulation/RoomSimulation';
import { ISpace } from '../ISpace';
import { CameraController } from '../camera/CameraController';
import {
  computeAdaptiveHeroBudget,
  DEFAULT_MAX_HERO_DISTANCE_M,
  InstancedCrowdRenderer,
  partitionCrowdByDistance,
} from './InstancedCrowdRenderer';
import { readStoredPowerMode } from '../power/BatteryPowerManager';
import { isMobileOrTabletDevice } from '../framework/QualityPreset';
import {
  createSharedShadowGeometry,
  createSharedShadowTexture,
  PixelAvatarEntity,
} from './PixelAvatarEntity';
import { PixelVfxSystem } from './PixelVfxSystem';

const MAX_AVATAR_RENDER_DIST_SQ = 140 * 140;
const FAR_AVATAR_LOD_DIST_SQ = 38 * 38;
const SHADOW_MAX_DIST_SQ = 55 * 55;
const REMOTE_TRAIL_MAX_DIST_SQ = 36 * 36;
const BUBBLE_FAST_CULL_DIST_SQ = 45 * 45;
const BUBBLE_CROWD_THRESHOLD = 36;
const MAX_BOOP_VFX_PER_BATCH = 8;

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

  // Mobile touch input state
  private touchMoveRight = 0;
  private touchMoveForward = 0;
  private touchSprint = false;
  private touchVerticalDir: -1 | 0 | 1 = 0;

  // Reusable math scratch
  private readonly tmpHead = new THREE.Vector3();
  private readonly tmpProjected = new THREE.Vector3();
  private readonly tmpCamForward = new THREE.Vector3();
  private readonly tmpToHead = new THREE.Vector3();
  private readonly tmpEventPos = new THREE.Vector3();
  private readonly tmpFrustum = new THREE.Frustum();
  private readonly tmpProjScreenMatrix = new THREE.Matrix4();
  private readonly tmpCullSphere = new THREE.Sphere();
  private readonly tmpShadowMatrix = new THREE.Matrix4();
  private readonly tmpShadowPos = new THREE.Vector3();
  private readonly tmpShadowQuat = new THREE.Quaternion();
  private readonly tmpShadowScale = new THREE.Vector3();

  // Shared single-draw-call instanced contact shadow mesh for all avatars
  private shadowGeo: THREE.PlaneGeometry | null = null;
  private shadowTex: THREE.CanvasTexture | null = null;
  private shadowMat: THREE.MeshBasicMaterial | null = null;
  private shadowInstancedMesh: THREE.InstancedMesh | null = null;
  private shadowCapacity = 0;
  private crowdRenderer: InstancedCrowdRenderer | null = null;
  private crowdPlayers: SpiritPlayerState[] = [];
  private frameCounter = 0;

  private onKeyDownBound: ((e: KeyboardEvent) => void) | null = null;
  private onKeyUpBound: ((e: KeyboardEvent) => void) | null = null;
  private onBlurBound: (() => void) | null = null;

  public onProjectBubbles?: (bubbles: ProjectedSpiritBubble[]) => void;
  public onLocalAction?: () => void;
  public onLocalInteraction?: (interactionId: InteractionId) => void;
  public onFlightChange?: (flying: boolean) => void;
  public onPetAutoWanderChange?: (enabled: boolean) => void;
  public onLocalBoop?: (partnerId: string) => void;
  public onClaimMicroEvent?: (eventId: string) => void;

  // Pet Bird-Flight Auto-Wander & user-tunable movement speed
  private petAutoWander = false;
  private petSpeedMultiplier = 0.65;
  private petWanderHeading = 0;
  private petWanderHeadingInit = false;
  private petWanderTime = 0;
  private petWanderPoiIndex = 0;
  private petWanderPoiDwell = 0;
  private petWanderOrbitSign: -1 | 1 = 1;

  private readonly localBoopCooldowns = new Map<string, number>();
  private readonly tmpStudyEntities: PixelAvatarEntity[] = [];
  private readonly tmpMicroEventCopy = {
    id: '',
    kind: 'tangerine' as 'tangerine' | 'mystery_box' | 'knife_duck',
    pos: [0, 0, 0] as [number, number, number],
    vel: [0, 0] as [number, number],
    reward: 'aura' as 'giant' | 'aura' | 'speed',
    startedAt: 0,
    expiresAt: 0,
  };

  private disposed = false;
  private cachedViewportWidth = 1280;
  private cachedViewportHeight = 720;
  private onResizeBound: (() => void) | null = null;
  private viewportResizeObserver: ResizeObserver | null = null;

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
      const initialY = this.isFreeFloatWorld() ? Math.max(gy, spawn.position.y) : gy;
      this.localPos.set(spawn.position.x, initialY, spawn.position.z);
    }
    if (this.isFreeFloatWorld()) {
      this.isFlying = true;
    }

    this.refreshViewportSize();
    this.attachViewportResizeListeners();
    this.attachInputListeners();
  }

  private refreshViewportSize(): void {
    const w =
      this.domElement?.clientWidth ||
      (typeof window !== 'undefined' ? window.innerWidth : 1280) ||
      1280;
    const h =
      this.domElement?.clientHeight ||
      (typeof window !== 'undefined' ? window.innerHeight : 720) ||
      720;
    this.cachedViewportWidth = w;
    this.cachedViewportHeight = h;
  }

  private attachViewportResizeListeners(): void {
    if (typeof window !== 'undefined') {
      this.onResizeBound = () => this.refreshViewportSize();
      window.addEventListener('resize', this.onResizeBound, { passive: true });
    }
    if (this.domElement && typeof ResizeObserver !== 'undefined') {
      this.viewportResizeObserver = new ResizeObserver((entries) => {
        const rect = entries[0]?.contentRect;
        if (rect && rect.width > 0 && rect.height > 0) {
          this.cachedViewportWidth = rect.width;
          this.cachedViewportHeight = rect.height;
        }
      });
      this.viewportResizeObserver.observe(this.domElement);
    }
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

  /** Zero-allocation horizontal speed accessor for the 60fps render loop. */
  public getLocalHorizontalSpeed(): number {
    return Math.hypot(this.localVelX, this.localVelZ);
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

  public isPetAutoWander(): boolean {
    return this.petAutoWander;
  }

  public setPetAutoWander(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.petAutoWander === next) return;
    this.petAutoWander = next;
    this.petWanderHeadingInit = false;
    this.petWanderPoiDwell = 0;
    if (next) {
      // Launch seamlessly along current camera direction with gentle bird-flight takeoff
      const camYaw =
        this.cameraController?.mode === 'third_person'
          ? this.cameraController.getThirdPersonYaw()
          : this.camera.rotation.y;
      this.petWanderHeading = Number.isFinite(camYaw) ? camYaw : 0;
      this.petWanderHeadingInit = true;
      this.manualFlightDisabledInAir = false;
      this.setFlight(true);
      this.cameraController?.setThirdPersonAutoYawTarget(this.petWanderHeading);
    } else {
      this.cameraController?.setThirdPersonAutoYawTarget(null);
    }
    this.onPetAutoWanderChange?.(next);
  }

  public togglePetAutoWander(): boolean {
    this.setPetAutoWander(!this.petAutoWander);
    return this.petAutoWander;
  }

  public setPetSpeedMultiplier(mult: number): void {
    if (!Number.isFinite(mult)) return;
    this.petSpeedMultiplier = Math.max(0.4, Math.min(2.5, mult));
  }

  public getPetSpeedMultiplier(): number {
    return this.petSpeedMultiplier;
  }

  /**
   * Computes silky, rate-limited bird-flight horizontal steering:
   * combines smooth harmonic drift, gentle orbital POI sightseeing, and wide soft-perimeter curves
   * with a strict angular velocity cap (<= 0.36 rad/s) so the pet & camera never spin abruptly.
   */
  private stepPetBirdSteering(dt: number): { moveX: number; moveZ: number } {
    this.petWanderTime += dt;
    if (!this.petWanderHeadingInit) {
      const camYaw =
        this.cameraController?.mode === 'third_person'
          ? this.cameraController.getThirdPersonYaw()
          : this.camera.rotation.y;
      this.petWanderHeading = Number.isFinite(camYaw) ? camYaw : 0;
      this.petWanderHeadingInit = true;
    }

    const fwdX = -Math.sin(this.petWanderHeading);
    const fwdZ = -Math.cos(this.petWanderHeading);
    const rightX = Math.cos(this.petWanderHeading);
    const rightZ = -Math.sin(this.petWanderHeading);

    // 1. Smooth continuous bird-glide lateral drift (zero random jitter)
    const driftWave =
      Math.sin(this.petWanderTime * 0.24) * 0.42 + Math.cos(this.petWanderTime * 0.11) * 0.24;
    let steerX = fwdX + rightX * driftWave;
    let steerZ = fwdZ + rightZ * driftWave;

    // 2. Scenic POI attraction with graceful wide orbital linger
    const pois = this.space.getPointsOfInterest?.();
    if (pois && pois.length > 0) {
      this.petWanderPoiDwell += dt;
      const poi = pois[this.petWanderPoiIndex % pois.length];
      const toPoiX = poi.position.x - this.localPos.x;
      const toPoiZ = poi.position.z - this.localPos.z;
      const distToPoi = Math.hypot(toPoiX, toPoiZ);

      if (this.petWanderPoiDwell > 24.0 || (distToPoi < 15.0 && this.petWanderPoiDwell > 12.0)) {
        this.petWanderPoiIndex = (this.petWanderPoiIndex + 1) % pois.length;
        this.petWanderPoiDwell = 0;
        this.petWanderOrbitSign = this.petWanderOrbitSign === 1 ? -1 : 1;
      }

      if (distToPoi > 0.5) {
        const dirX = toPoiX / distToPoi;
        const dirZ = toPoiZ / distToPoi;
        if (distToPoi < 22.0) {
          // Wide circular bird orbit around landmark
          const tangX = -dirZ * this.petWanderOrbitSign;
          const tangZ = dirX * this.petWanderOrbitSign;
          const radialPull = ((distToPoi - 14.0) / 14.0) * 0.85;
          steerX += dirX * radialPull + tangX * 1.35;
          steerZ += dirZ * radialPull + tangZ * 1.35;
        } else {
          steerX += dirX * 1.3;
          steerZ += dirZ * 1.3;
        }
      }
    }

    // 3. Wide soft-perimeter steering so bird curves gracefully well before map edge
    const bounds = this.space.getWanderBounds?.();
    if (bounds) {
      const centerX = bounds.center?.x ?? 0;
      const centerZ = bounds.center?.z ?? 0;
      const maxR = Math.max(10, bounds.radius - 2.0);
      const dx = this.localPos.x - centerX;
      const dz = this.localPos.z - centerZ;
      const dist = Math.hypot(dx, dz);
      const softStart = maxR * 0.68;
      if (dist > softStart && dist > 1e-4) {
        const pen = Math.min(1.5, (dist - softStart) / Math.max(4, maxR - softStart));
        const toCenterX = -dx / dist;
        const toCenterZ = -dz / dist;
        steerX += toCenterX * (1.8 + pen * 3.2);
        steerZ += toCenterZ * (1.8 + pen * 3.2);
      }
    }

    // 4. Rate-limited angular turn clamp (<= 0.18 rad/s ≈ 10°/s -> ultra-slow, zero dizziness)
    const steerMag = Math.hypot(steerX, steerZ);
    if (steerMag > 1e-4) {
      const desiredHeading = Math.atan2(-steerX, -steerZ);
      let diff = desiredHeading - this.petWanderHeading;
      diff = ((diff + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      const smoothTurn = diff * (1 - Math.exp(-0.55 * dt));
      const maxTurn = 0.18 * dt;
      this.petWanderHeading += THREE.MathUtils.clamp(smoothTurn, -maxTurn, maxTurn);
    }

    this.cameraController?.setThirdPersonAutoYawTarget(this.petWanderHeading);

    return {
      moveX: -Math.sin(this.petWanderHeading),
      moveZ: -Math.cos(this.petWanderHeading),
    };
  }

  private isFreeFloatWorld(): boolean {
    return Boolean(this.space.freeFloatWorld);
  }

  private getMaxFlightY(groundY: number): number {
    const vb = this.space.getVerticalBounds?.();
    if (vb && Number.isFinite(vb.maxY)) {
      return Math.max(groundY + 60.0, vb.maxY);
    }
    return groundY + 60.0;
  }

  private setFlight(flying: boolean): void {
    const effective = this.isFreeFloatWorld() ? true : flying;
    if (this.isFlying === effective) return;
    this.isFlying = effective;
    if (!effective) {
      this.spaceHoldDuration = 0;
    }
    this.onFlightChange?.(effective);
  }

  public toggleFlight(): boolean {
    if (this.isFreeFloatWorld()) {
      this.manualFlightDisabledInAir = false;
      this.setFlight(true);
      return true;
    }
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
    this.touchMoveRight = 0;
    this.touchMoveForward = 0;
    this.touchSprint = false;
    this.touchVerticalDir = 0;
  }

  public setTouchMoveVector(right: number, forward: number): void {
    const r = Number.isFinite(right) ? right : 0;
    const f = Number.isFinite(forward) ? forward : 0;
    const mag = Math.hypot(r, f);
    if (mag > 1.0) {
      this.touchMoveRight = r / mag;
      this.touchMoveForward = f / mag;
    } else {
      this.touchMoveRight = r;
      this.touchMoveForward = f;
    }
  }

  public setTouchSprint(active: boolean): void {
    this.touchSprint = Boolean(active);
  }

  public setTouchVertical(dir: -1 | 0 | 1): void {
    this.touchVerticalDir = dir > 0 ? 1 : dir < 0 ? -1 : 0;
  }

  public triggerTouchJump(): void {
    if (this.disposed || this.inputBlocked) return;
    if (this.cameraController?.mode === 'first_person') return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const isDoubleTap = nowMs - this.lastSpaceTapAt <= 340;
    this.lastSpaceTapAt = nowMs;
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

  public triggerTouchFlightToggle(): void {
    if (this.disposed || this.inputBlocked) return;
    if (this.cameraController?.mode === 'first_person') return;
    this.toggleFlight();
  }

  private attachInputListeners(): void {
    if (typeof window === 'undefined') return;

    this.onKeyDownBound = (e: KeyboardEvent) => {
      if (this.disposed || this.inputBlocked) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const isRangeInput = tag === 'INPUT' && (target as HTMLInputElement).type === 'range';
      if (
        (tag === 'INPUT' && !isRangeInput) ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }
      if (isRangeInput) {
        target?.blur();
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

    const adaptiveHeroBudget = computeAdaptiveHeroBudget(
      snapshot.players.length,
      readStoredPowerMode(),
      isMobileOrTabletDevice(),
    );
    const { heroPlayers, crowdPlayers } = partitionCrowdByDistance(
      snapshot.players,
      localPlayerId,
      this.camera.position.x,
      this.camera.position.z,
      adaptiveHeroBudget,
      undefined,
      DEFAULT_MAX_HERO_DISTANCE_M,
      this.camera.position.y,
    );
    this.crowdPlayers = crowdPlayers;

    if (crowdPlayers.length > 0) {
      if (!this.crowdRenderer) {
        this.crowdRenderer = new InstancedCrowdRenderer(this.scene);
      }
      this.crowdRenderer.update(crowdPlayers, nowMs, this.groundHeightGetter);
    } else if (this.crowdRenderer) {
      this.crowdRenderer.update([], nowMs);
    }

    this.activePlayerIds.clear();
    for (let i = 0; i < heroPlayers.length; i++) {
      this.activePlayerIds.add(heroPlayers[i].id);
    }
    for (const [id, entity] of this.entities) {
      if (!this.activePlayerIds.has(id)) {
        entity.dispose();
        this.entities.delete(id);
        this.remoteTrailAt.delete(id);
        this.interactionVfxNextAt.delete(id);
      }
    }

    for (const player of heroPlayers) {
      const isLocal = localPlayerId !== null && player.id === localPlayerId;
      let entity = this.entities.get(player.id);

      if (!entity) {
        entity = new PixelAvatarEntity(this.scene, player, isLocal, snapshot.roleSwapMode, true);
        this.entities.set(player.id, entity);

        if (isLocal && !this.localInitialized) {
          const gy = this.safeGroundHeight(player.pos[0], player.pos[2], player.pos[1]);
          this.localPos.set(player.pos[0], Math.max(gy, player.pos[1]), player.pos[2]);
          this.localVelY = 0;
          if (this.isFreeFloatWorld()) {
            this.setFlight(true);
          }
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
    let boopVfxCount = 0;

    for (const ev of events) {
      switch (ev.type) {
        case 'boop': {
          this.entities.get(ev.playerAId)?.triggerBounceImpulse();
          this.entities.get(ev.playerBId)?.triggerBounceImpulse();
          if (boopVfxCount < MAX_BOOP_VFX_PER_BATCH) {
            boopVfxCount += 1;
            this.tmpEventPos.set(ev.pos[0], ev.pos[1], ev.pos[2]);
            this.vfxSystem.triggerBoopBurst(this.tmpEventPos);
          }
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

    let forwardInput = (this.keyForward ? 1 : 0) - (this.keyBackward ? 1 : 0) + this.touchMoveForward;
    let rightInput = (this.keyRight ? 1 : 0) - (this.keyLeft ? 1 : 0) + this.touchMoveRight;

    if (this.inputBlocked || camMode === 'auto_wander') {
      forwardInput = 0;
      rightInput = 0;
    }

    // Manual WASD/Arrow/Touch movement cancels Pet Auto-Wander seamlessly
    if (this.petAutoWander && (Math.abs(forwardInput) > 0.05 || Math.abs(rightInput) > 0.05)) {
      this.setPetAutoWander(false);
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

    let moveX = fwdX * forwardInput + rightX * rightInput;
    let moveZ = fwdZ * forwardInput + rightZ * rightInput;
    let effectiveInputMag = inputMag;
    let wanderActiveMoving = false;

    // Autonomous Pet Bird-Flight Auto-Wander steering (smooth soaring curves + gentle POI orbits)
    if (this.petAutoWander && !localState?.studying && camMode !== 'auto_wander') {
      const bird = this.stepPetBirdSteering(dt);
      moveX = bird.moveX;
      moveZ = bird.moveZ;
      effectiveInputMag = 1;
      wanderActiveMoving = true;
      const screenRightProj = moveX * rightX + moveZ * rightZ;
      if (Math.abs(screenRightProj) > 0.14) {
        this.localFacing = screenRightProj >= 0 ? 1 : -1;
      }
    }

    const activeMode: LocomotionMode = localState?.locomotion ?? 'walk';
    const mountSpec = getLocomotionMountSpec(activeMode);

    let maxSpeed = wanderActiveMoving ? 5.2 : (this.keySprint || this.touchSprint) ? 14.5 : 9.5;
    if (localState?.powerUp?.type === 'speed') {
      maxSpeed *= 1.45;
    }
    maxSpeed *= mountSpec.speedMultiplier * this.petSpeedMultiplier;
    if (this.isFlying && !wanderActiveMoving) {
      maxSpeed *= 1.28;
    }

    const targetVx = moveX * maxSpeed;
    const targetVz = moveZ * maxSpeed;
    const accelLerp = 1 - Math.exp(-(wanderActiveMoving ? 3.5 : effectiveInputMag > 0.01 ? 16.0 : 12.0) * dt);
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
      if (mountSpec.autoFloat && !this.keyDescend && this.touchVerticalDir >= 0) {
        this.manualFlightDisabledInAir = false;
        this.setFlight(true);
        this.localPos.y = Math.max(this.localPos.y, groundY + mountSpec.autoTakeoffAltitude);
        this.localVelY = Math.max(this.localVelY, 2.4);
      }
    } else if (
      mountSpec.autoFloat &&
      !this.isFlying &&
      !this.keyDescend &&
      this.touchVerticalDir >= 0 &&
      !this.manualFlightDisabledInAir &&
      this.localPos.y > groundY + 0.35
    ) {
      this.setFlight(true);
    }
    this.lastLocomotion = currentLocomotion;

    if (this.isFreeFloatWorld() && !this.isFlying) {
      this.manualFlightDisabledInAir = false;
      this.setFlight(true);
      this.localVelY = 0;
    }

    const maxFlightY = this.getMaxFlightY(groundY);

    if (this.isFlying) {
      this.jumpQueued = false;
      const ascending = !this.inputBlocked && (this.spacePressed || this.keyAscend || this.touchVerticalDir > 0);
      const descending = !this.inputBlocked && (this.keyDescend || this.touchVerticalDir < 0);

      if (wanderActiveMoving && !ascending && !descending) {
        if (this.isFreeFloatWorld()) {
          // 3D free-float soaring between scenic POI altitudes (never plummeting to chasm floor)
          const pois = this.space.getPointsOfInterest?.();
          const activePoi =
            pois && pois.length > 0 ? pois[this.petWanderPoiIndex % pois.length] : null;
          const baseY =
            activePoi?.position?.y ?? this.space.getSpawnPoint?.()?.position?.y ?? this.localPos.y;
          const soarWave =
            Math.sin(this.petWanderTime * 0.26) * 4.5 +
            Math.sin(this.petWanderTime * 0.12 + 1.1) * 2.0;
          const targetY = THREE.MathUtils.clamp(baseY + soarWave, groundY + 2.0, maxFlightY);
          this.localVelY += (targetY - this.localPos.y) * 1.2 * dt;
          this.localVelY *= Math.exp(-2.2 * dt);
          this.localVelY = THREE.MathUtils.clamp(this.localVelY, -14.0, 14.0);
          this.localPos.y = THREE.MathUtils.clamp(
            this.localPos.y + this.localVelY * dt,
            groundY + 2.0,
            maxFlightY
          );
        } else {
          // Silky bird-like soaring: look-ahead terrain clearance + dual-harmonic thermal climb/glide wave
          const probeX = this.localPos.x + this.localVelX * 2.4;
          const probeZ = this.localPos.z + this.localVelZ * 2.4;
          const probeGroundY = this.safeGroundHeight(probeX, probeZ, groundY);
          const effectiveGroundY = Math.max(groundY, probeGroundY);
          const soarClearance =
            6.8 +
            Math.sin(this.petWanderTime * 0.26) * 3.8 +
            Math.sin(this.petWanderTime * 0.12 + 1.1) * 1.6;
          const targetY = effectiveGroundY + Math.max(2.2, soarClearance);

          this.localVelY += (targetY - this.localPos.y) * 1.5 * dt;
          this.localVelY *= Math.exp(-2.2 * dt);
          this.localVelY = THREE.MathUtils.clamp(this.localVelY, -4.2, 4.2);

          this.localPos.y += this.localVelY * dt;
          const minBirdFloor = effectiveGroundY + 2.0;
          if (this.localPos.y < minBirdFloor) {
            this.localPos.y = minBirdFloor;
            if (this.localVelY < 0) this.localVelY = 0;
          }
          this.localPos.y = Math.min(this.localPos.y, maxFlightY);
        }
      } else {
        const vertSpeed = this.isFreeFloatWorld()
          ? (this.keySprint || this.touchSprint ? 42.0 : 24.0)
          : 11.0;
        const targetVy = ascending ? vertSpeed : descending ? -vertSpeed : 0;
        const vertLerp = 1 - Math.exp(-10.0 * dt);
        this.localVelY = THREE.MathUtils.lerp(this.localVelY, targetVy, vertLerp);
        if (targetVy === 0 && Math.abs(this.localVelY) < 0.05) {
          this.localVelY = 0;
        }

        this.localPos.y += this.localVelY * dt;
        this.localPos.y = THREE.MathUtils.clamp(this.localPos.y, groundY, maxFlightY);

        if (this.localPos.y >= maxFlightY && this.localVelY > 0) {
          this.localVelY = 0;
        }

        if (this.localPos.y <= groundY + 0.05 && descending) {
          this.localPos.y = groundY;
          this.localVelY = 0;
          if (!this.isFreeFloatWorld()) {
            this.manualFlightDisabledInAir = false;
            this.setFlight(false);
          }
        }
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

  private ensureInstancedShadows(requiredCount: number): THREE.InstancedMesh | null {
    if (requiredCount <= 0) {
      if (this.shadowInstancedMesh) {
        this.shadowInstancedMesh.count = 0;
        this.shadowInstancedMesh.visible = false;
      }
      return null;
    }

    if (!this.shadowGeo) {
      this.shadowGeo = createSharedShadowGeometry();
    }
    if (!this.shadowTex) {
      this.shadowTex = createSharedShadowTexture();
    }
    if (!this.shadowMat) {
      this.shadowMat = new THREE.MeshBasicMaterial({
        map: this.shadowTex,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      });
    }

    if (!this.shadowInstancedMesh || requiredCount > this.shadowCapacity) {
      let nextCap = Math.max(64, this.shadowCapacity || 64);
      while (nextCap < requiredCount) {
        nextCap *= 2;
      }
      if (this.shadowInstancedMesh) {
        this.scene.remove(this.shadowInstancedMesh);
        this.shadowInstancedMesh.dispose();
      }
      this.shadowInstancedMesh = new THREE.InstancedMesh(this.shadowGeo, this.shadowMat, nextCap);
      this.shadowInstancedMesh.name = 'PixelAvatar_InstancedShadows';
      this.shadowInstancedMesh.frustumCulled = false;
      this.shadowInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.shadowCapacity = nextCap;
      this.scene.add(this.shadowInstancedMesh);
    } else if (this.shadowInstancedMesh.parent !== this.scene) {
      this.scene.add(this.shadowInstancedMesh);
    }

    return this.shadowInstancedMesh;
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
    this.frameCounter = (this.frameCounter + 1) & 0x3fffffff;

    this.updateLocalKinematics(dt, nowMs);
    this.stepClientStudySlots(dt, nowWallMs);
    this.stepClientLocalBoops(nowMs);
    this.stepClientMicroEvent(nowWallMs);

    if (this.crowdRenderer && this.crowdPlayers.length > 0) {
      this.crowdRenderer.tickAnimation(nowMs);
    }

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

    // Build camera frustum once per frame for crowd culling & LOD
    this.camera.updateMatrixWorld();
    this.tmpProjScreenMatrix.multiplyMatrices(
      this.camera.projectionMatrix,
      this.camera.matrixWorldInverse
    );
    this.tmpFrustum.setFromProjectionMatrix(this.tmpProjScreenMatrix);

    const camX = this.camera.position.x;
    const camY = this.camera.position.y;
    const camZ = this.camera.position.z;
    const isCrowd = this.entities.size > 40;
    const shadowMesh = this.ensureInstancedShadows(this.entities.size);
    let shadowIdx = 0;
    let entityIdx = 0;

    for (const entity of this.entities.values()) {
      entityIdx += 1;

      if (entity.isLocal) {
        entity.setCulled(false);
        entity.update(dt, elapsedTime, this.camera, this.groundHeightGetter, nowMs, nowWallMs);
      } else {
        const pos = entity.getPosition();
        const dx = pos.x - camX;
        const dy = pos.y - camY;
        const dz = pos.z - camZ;
        const distSq = dx * dx + dy * dy + dz * dz;

        const scale = entity.getCurrentScale();
        this.tmpCullSphere.center.set(pos.x, pos.y + 1.2 * scale, pos.z);
        this.tmpCullSphere.radius = 2.8 * scale;

        const inRange = distSq <= MAX_AVATAR_RENDER_DIST_SQ;
        const inFrustum = inRange && this.tmpFrustum.intersectsSphere(this.tmpCullSphere);

        if (!inFrustum) {
          entity.setCulled(true);
          // Periodically refresh off-screen position so avatar re-enters frustum smoothly
          if ((this.frameCounter + entityIdx) % 6 === 0) {
            entity.updateRemotePositionOnly(nowMs, this.groundHeightGetter);
          }
          continue;
        }

        entity.setCulled(false);

        // Stagger updates for distant visible avatars in large crowds to cut per-frame CPU
        const isFar = isCrowd && distSq > FAR_AVATAR_LOD_DIST_SQ;
        if (!isFar || (this.frameCounter + entityIdx) % 2 === 0) {
          entity.update(
            isFar ? dt * 2 : dt,
            elapsedTime,
            this.camera,
            this.groundHeightGetter,
            nowMs,
            nowWallMs
          );
        }

        const activeInterId = entity.getActiveInteractionId(nowMs);
        if (activeInterId && distSq <= REMOTE_TRAIL_MAX_DIST_SQ) {
          const nextVfxAt = this.interactionVfxNextAt.get(entity.playerId) ?? nowMs + 820;
          if (!this.interactionVfxNextAt.has(entity.playerId)) {
            this.interactionVfxNextAt.set(entity.playerId, nextVfxAt);
          } else if (nowMs >= nextVfxAt) {
            const interSpec = getInteractionById(activeInterId);
            const rPos = entity.getPosition();
            this.vfxSystem.triggerSignatureVfx(interSpec.defaultVfx, rPos, entity.getPlayerState().facing);
            this.interactionVfxNextAt.set(entity.playerId, nowMs + 820);
          }
        } else if (!activeInterId && this.interactionVfxNextAt.has(entity.playerId)) {
          this.interactionVfxNextAt.delete(entity.playerId);
        }

        if (distSq <= REMOTE_TRAIL_MAX_DIST_SQ) {
          const pState = entity.getPlayerState();
          const rMode = pState.locomotion;
          const rPos = entity.getPosition();
          const rGround = entity.getCachedGroundY();
          const rFlying = rPos.y > (Number.isFinite(rGround) ? rGround : rPos.y) + 0.45;
          const rSpeed = Math.hypot(pState.vel[0], pState.vel[1]);
          if ((rFlying && (rMode !== 'walk' || rSpeed > 0.8)) || (!rFlying && rMode !== 'walk' && rSpeed > 3.2)) {
            const rSpec = getLocomotionMountSpec(rMode);
            const prevAt = this.remoteTrailAt.get(entity.playerId) ?? 0;
            if (nowMs - prevAt >= Math.max(150, rSpec.trailIntervalMs * 1.25)) {
              this.remoteTrailAt.set(entity.playerId, nowMs);
              this.vfxSystem.triggerMountFlightTrail(rMode, rPos, pState.facing, rFlying);
            }
          }
        }

        if (shadowMesh && entity.shadowActive && distSq <= SHADOW_MAX_DIST_SQ) {
          this.tmpShadowPos.set(entity.shadowX, entity.shadowY, entity.shadowZ);
          this.tmpShadowScale.set(entity.shadowScale, entity.shadowScale, entity.shadowScale);
          this.tmpShadowMatrix.compose(this.tmpShadowPos, this.tmpShadowQuat, this.tmpShadowScale);
          shadowMesh.setMatrixAt(shadowIdx, this.tmpShadowMatrix);
          shadowIdx += 1;
        }
        continue;
      }

      // Local player interaction VFX & shadow
      const localInterId = entity.getActiveInteractionId(nowMs);
      if (localInterId) {
        const nextVfxAt = this.interactionVfxNextAt.get(entity.playerId) ?? nowMs + 820;
        if (!this.interactionVfxNextAt.has(entity.playerId)) {
          this.interactionVfxNextAt.set(entity.playerId, nextVfxAt);
        } else if (nowMs >= nextVfxAt) {
          const interSpec = getInteractionById(localInterId);
          this.vfxSystem.triggerSignatureVfx(interSpec.defaultVfx, this.localPos, this.localFacing);
          this.interactionVfxNextAt.set(entity.playerId, nowMs + 820);
        }
      } else if (this.interactionVfxNextAt.has(entity.playerId)) {
        this.interactionVfxNextAt.delete(entity.playerId);
      }

      if (shadowMesh && entity.shadowActive) {
        this.tmpShadowPos.set(entity.shadowX, entity.shadowY, entity.shadowZ);
        this.tmpShadowScale.set(entity.shadowScale, entity.shadowScale, entity.shadowScale);
        this.tmpShadowMatrix.compose(this.tmpShadowPos, this.tmpShadowQuat, this.tmpShadowScale);
        shadowMesh.setMatrixAt(shadowIdx, this.tmpShadowMatrix);
        shadowIdx += 1;
      }
    }

    if (shadowMesh) {
      shadowMesh.count = shadowIdx;
      shadowMesh.visible = shadowIdx > 0;
      if (shadowIdx > 0) {
        shadowMesh.instanceMatrix.needsUpdate = true;
      }
    }

    this.updateStudyAuras(dt, elapsedTime, nowMs, nowWallMs);

    this.vfxSystem.update(dt, elapsedTime, this.camera, nowWallMs);

    if (!options?.skipProjection) {
      this.projectBubbles();
    }
  }

  /**
   * Client-offloaded deterministic golden-angle sky-hub levitation for all studying players.
   * Runs smoothly at 60 FPS on the user's GPU/CPU so the thin Go server emits 0 bytes while studying.
   */
  private stepClientStudySlots(dt: number, nowWallMs: number): void {
    const hub = this.latestSnapshot?.studyHub;
    if (!hub) return;

    const list = this.tmpStudyEntities;
    list.length = 0;
    for (const entity of this.entities.values()) {
      if (entity.getPlayerState().studying) {
        list.push(entity);
      }
    }
    if (list.length === 0) return;

    list.sort((a, b) => {
      const sa = a.getPlayerState();
      const sb = b.getPlayerState();
      const diff = (sa.studyingSince ?? 0) - (sb.studyingSince ?? 0);
      if (diff !== 0) return diff;
      return sa.id < sb.id ? -1 : sa.id > sb.id ? 1 : 0;
    });

    const k = dt > 0 ? 1 - Math.exp(-2.4 * dt) : 1;
    for (let i = 0; i < list.length; i++) {
      const entity = list[i];
      const slot = computeStudySlot(i, hub, nowWallMs);
      const pos = entity.getPosition();
      const nx = pos.x + (slot[0] - pos.x) * k;
      const ny = pos.y + (slot[1] - pos.y) * k;
      const nz = pos.z + (slot[2] - pos.z) * k;
      const st = entity.getPlayerState();
      entity.setLocalPoseXYZ(nx, ny, nz, st.facing, 'idle');
      if (entity.isLocal) {
        this.localPos.set(nx, ny, nz);
        this.localVelX = 0;
        this.localVelZ = 0;
        this.localVelY = 0;
        this.localAnimState = 'idle';
      }
    }
    list.length = 0;
  }

  /**
   * Client-offloaded circle-circle boop detection for the local player against nearby avatars.
   * Eliminates server-side spatial-hash collision loops while giving zero-latency bounce feedback.
   */
  private stepClientLocalBoops(nowMs: number): void {
    if (!this.localPlayerId || !this.localInitialized) return;
    const localEntity = this.entities.get(this.localPlayerId);
    if (!localEntity || localEntity.getPlayerState().studying) return;
    const camMode = this.cameraController?.mode;
    if (camMode === 'focus_window') return;

    const minDist = PLAYER_COLLISION_RADIUS * 2;
    const minDistSq = minDist * minDist;

    for (const other of this.entities.values()) {
      if (other.isLocal || other.getPlayerState().studying) continue;
      const oPos = other.getPosition();
      if (Math.abs(this.localPos.y - oPos.y) >= PLAYER_COLLISION_HEIGHT) continue;
      const dx = this.localPos.x - oPos.x;
      const dz = this.localPos.z - oPos.z;
      const distSq = dx * dx + dz * dz;
      if (distSq >= minDistSq) continue;

      const dist = Math.sqrt(distSq);
      const nx = dist > 1e-4 ? dx / dist : 1;
      const nz = dist > 1e-4 ? dz / dist : 0;
      const overlap = minDist - dist;

      // Soft local positional separation
      this.localPos.x += nx * overlap * 0.45;
      this.localPos.z += nz * overlap * 0.45;

      const cooldownUntil = this.localBoopCooldowns.get(other.playerId) ?? 0;
      if (nowMs >= cooldownUntil) {
        this.localBoopCooldowns.set(other.playerId, nowMs + BOOP_COOLDOWN_MS);
        this.localVelX += nx * 4.2;
        this.localVelZ += nz * 4.2;
        localEntity.triggerBounceImpulse();
        other.triggerBounceImpulse();
        this.tmpEventPos.set(
          (this.localPos.x + oPos.x) * 0.5,
          this.localPos.y,
          (this.localPos.z + oPos.z) * 0.5
        );
        this.vfxSystem.triggerBoopBurst(this.tmpEventPos);
        this.onLocalBoop?.(other.playerId);
      }
      break;
    }

    if (this.localBoopCooldowns.size > 64) {
      for (const [id, exp] of this.localBoopCooldowns) {
        if (exp <= nowMs) this.localBoopCooldowns.delete(id);
      }
    }
  }

  /**
   * Client-offloaded deterministic bouncing trajectory & pickup detection for Micro-Events.
   */
  private stepClientMicroEvent(nowWallMs: number): void {
    const ev = this.latestSnapshot?.microEvent;
    if (!ev || nowWallMs >= ev.expiresAt) return;

    const pos = evaluateMicroEventPos(ev, nowWallMs);
    this.tmpMicroEventCopy.id = ev.id;
    this.tmpMicroEventCopy.kind = ev.kind;
    this.tmpMicroEventCopy.pos[0] = pos[0];
    this.tmpMicroEventCopy.pos[1] = pos[1];
    this.tmpMicroEventCopy.pos[2] = pos[2];
    this.tmpMicroEventCopy.vel[0] = ev.vel[0];
    this.tmpMicroEventCopy.vel[1] = ev.vel[1];
    this.tmpMicroEventCopy.reward = ev.reward;
    this.tmpMicroEventCopy.startedAt = ev.startedAt;
    this.tmpMicroEventCopy.expiresAt = ev.expiresAt;

    this.vfxSystem.syncMicroEvent(this.tmpMicroEventCopy, this.groundHeightGetter);

    if (this.localInitialized && this.localPlayerId) {
      const localEntity = this.entities.get(this.localPlayerId);
      if (localEntity && !localEntity.getPlayerState().studying) {
        const evGroundY = this.groundHeightGetter(pos[0], pos[2]);
        const dy = Math.abs(this.localPos.y - evGroundY);
        const dist = Math.hypot(this.localPos.x - pos[0], this.localPos.z - pos[2]);
        if (dy <= MICRO_EVENT_CLAIM_HEIGHT && dist <= MICRO_EVENT_CLAIM_RADIUS) {
          this.onClaimMicroEvent?.(ev.id);
        }
      }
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

    const width = this.cachedViewportWidth;
    const height = this.cachedViewportHeight;

    this.camera.updateMatrixWorld();
    this.camera.getWorldDirection(this.tmpCamForward);

    const refPos =
      this.cameraController?.mode === 'focus_window' || !this.localInitialized
        ? this.camera.position
        : this.localPos;
    const bubbles = this.projectedBubbles;
    bubbles.length = 0;
    let poolIdx = 0;
    const isCrowd = this.entities.size > BUBBLE_CROWD_THRESHOLD;

    for (const entity of this.entities.values()) {
      const player = entity.getPlayerState();
      const entityPos = entity.getPosition();

      // Fast-skip distant players in large crowds (FloatingSpiritBubbles only mounts nearby/active ones)
      let distSq = 0;
      if (!entity.isLocal) {
        const dx = entityPos.x - refPos.x;
        const dy = entityPos.y - refPos.y;
        const dz = entityPos.z - refPos.z;
        distSq = dx * dx + dy * dy + dz * dz;
        if (
          isCrowd &&
          distSq > BUBBLE_FAST_CULL_DIST_SQ &&
          !player.activeChat &&
          !player.activeEmote &&
          !player.accessories?.statusSign
        ) {
          continue;
        }
      }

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

      if (!inFront) {
        entry.playerId = player.id;
        entry.screenX = -9999;
        entry.screenY = -9999;
        entry.visible = false;
        entry.proximityFactor = 0;
        entry.player = player;
        bubbles.push(entry);
        continue;
      }

      this.tmpProjected.copy(this.tmpHead).project(this.camera);
      const screenX = (this.tmpProjected.x * 0.5 + 0.5) * width;
      const screenY = (-this.tmpProjected.y * 0.5 + 0.5) * height;

      const visible =
        this.tmpProjected.z >= -1 &&
        this.tmpProjected.z <= 1 &&
        screenX >= -140 &&
        screenX <= width + 140 &&
        screenY >= -140 &&
        screenY <= height + 140;

      const dist = entity.isLocal ? 0 : Math.sqrt(distSq);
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
      if (this.onResizeBound) {
        window.removeEventListener('resize', this.onResizeBound);
        this.onResizeBound = null;
      }
    }
    if (this.viewportResizeObserver) {
      this.viewportResizeObserver.disconnect();
      this.viewportResizeObserver = null;
    }

    for (const entity of this.entities.values()) {
      entity.dispose();
    }
    this.entities.clear();
    if (this.crowdRenderer) {
      this.crowdRenderer.dispose();
      this.crowdRenderer = null;
    }
    this.crowdPlayers = [];
    if (this.shadowInstancedMesh) {
      this.scene.remove(this.shadowInstancedMesh);
      this.shadowInstancedMesh.dispose();
      this.shadowInstancedMesh = null;
      this.shadowCapacity = 0;
    }
    if (this.shadowMat) {
      this.shadowMat.dispose();
      this.shadowMat = null;
    }
    if (this.shadowTex) {
      this.shadowTex.dispose();
      this.shadowTex = null;
    }
    if (this.shadowGeo) {
      this.shadowGeo.dispose();
      this.shadowGeo = null;
    }
    this.remoteTrailAt.clear();
    this.interactionVfxNextAt.clear();
    this.localBoopCooldowns.clear();
    this.localSustainedVfx = null;

    this.vfxSystem.dispose();
    this.latestSnapshot = null;
    this.isFlying = false;
    this.petAutoWander = false;
    this.petWanderHeadingInit = false;
    this.cameraController?.setThirdPersonAutoYawTarget(null);
    this.clearMovementKeys();
    this.onProjectBubbles = undefined;
    this.onLocalAction = undefined;
    this.onLocalInteraction = undefined;
    this.onFlightChange = undefined;
    this.onPetAutoWanderChange = undefined;
    this.onLocalBoop = undefined;
    this.onClaimMicroEvent = undefined;
  }
}
