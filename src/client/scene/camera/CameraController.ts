import * as THREE from 'three';
import { ICameraController, CameraMode } from '../../../shared/types/space';
import { ISpace } from '../ISpace';
import { FPVController, FPVControllerOptions } from './FPVController';
import { WanderController, WanderControllerOptions } from './WanderController';
import { TransitionCoordinator, CameraPose } from './TransitionCoordinator';

export interface CameraControllerOptions {
  initialMode?: CameraMode;
  transitionDuration?: number;
  fpvOptions?: FPVControllerOptions;
  wanderOptions?: WanderControllerOptions;
}

/**
 * Unified Camera Controller conforming to ICameraController.
 * Coordinates First-Person View and Autonomous Wander modes with seamless
 * 2.0s quintic smootherstep transitions.
 */
export class CameraController implements ICameraController<ISpace> {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement | null;

  private readonly fpvController: FPVController;
  private readonly wanderController: WanderController;
  private readonly transitionCoordinator: TransitionCoordinator;

  private currentMode: CameraMode;
  private targetMode: CameraMode | null = null;
  private autoPanActive: boolean = false;
  private cinematicMode: boolean = false;
  private wanderVerticalHoldTime: number = 0;
  private wanderVerticalBoost: number = 1.0;
  private thirdPersonTarget: THREE.Vector3 | null = null;
  private thirdPersonYaw = 0;
  private thirdPersonPitch = 0.28;
  private thirdPersonDist = 9.5;
  public readonly thirdPersonMinPitch = -0.55; // ~-31.5 deg (looking up from low angle)
  public readonly thirdPersonMaxPitch = 1.52; // ~87.1 deg (full overhead top-down view above head)
  private thirdPersonAutoYawTarget: number | null = null;
  private thirdPersonLookIdleTimer = 10.0;
  private readonly thirdPersonDesiredPos = new THREE.Vector3();
  private readonly tmpThirdPersonPosePos = new THREE.Vector3();
  private focusReady = false;
  private readonly focusAnchor = new THREE.Vector3();
  private readonly focusTarget = new THREE.Vector3();
  private readonly tmpFocusDefaultAnchor = new THREE.Vector3();
  private readonly tmpFocusDefaultTarget = new THREE.Vector3();
  private focusYaw = 0;
  private focusPitch = -0.4;
  private focusRoll = -0.055;
  private focusHomeYaw = 0;
  private focusHomePitch = -0.4;
  private focusElevation = 0;
  public readonly focusMinPitch = -1.25;
  public readonly focusMaxPitch = 0.6;
  public readonly focusMinElevation = -6;
  public readonly focusMaxElevation = 22;
  public readonly autoPanSpeed: number = 0.35;
  private autoPanSpeedScale: number = 1.0;
  public defaultTransitionDuration: number;
  public onModeChange?: (mode: CameraMode) => void;
  public onLockChange?: (locked: boolean) => void;
  public onDragChange?: (dragging: boolean) => void;
  public onAutoPanChange?: (active: boolean) => void;
  public onCinematicModeChange?: (active: boolean) => void;

  constructor(
    camera: THREE.PerspectiveCamera,
    domElement?: HTMLElement | null,
    options: CameraControllerOptions = {}
  ) {
    this.camera = camera;
    this.domElement = domElement ?? null;
    this.currentMode = options.initialMode ?? 'first_person';
    this.defaultTransitionDuration = options.transitionDuration ?? 2.0;

    this.fpvController = new FPVController(camera, domElement, options.fpvOptions);
    this.wanderController = new WanderController(camera, options.wanderOptions);
    this.transitionCoordinator = new TransitionCoordinator();

    // Ensure camera rotation order prevents Gimbal Lock
    this.camera.rotation.order = 'YXZ';
    this.fpvController.touchFullZoneLook =
      this.currentMode === 'auto_wander' || this.currentMode === 'third_person';

    this.fpvController.onLookInput = (dx, dy, _source, sensitivity) => {
      if (this.transitionCoordinator.isActive()) {
        return true;
      }
      if (this.currentMode === 'focus_window') {
        this.applyFocusLook(dx, dy, sensitivity);
        return true;
      }
      if (this.currentMode === 'auto_wander') {
        this.wanderController.applyLookDelta(dx, dy, sensitivity);
        return true;
      }
      if (this.currentMode === 'third_person') {
        this.thirdPersonYaw -= dx * sensitivity;
        this.thirdPersonPitch = Math.max(
          this.thirdPersonMinPitch,
          Math.min(this.thirdPersonMaxPitch, this.thirdPersonPitch + dy * sensitivity)
        );
        this.thirdPersonLookIdleTimer = 0;
        return true;
      }
      return false;
    };

    this.fpvController.onManualLookStart = () => {
      if (this.autoPanActive) {
        this.setAutoPan360(false);
      }
    };

    this.fpvController.onLockChange = (locked) => {
      this.onLockChange?.(locked);
    };

    this.fpvController.onDragChange = (dragging) => {
      this.onDragChange?.(dragging);
    };
  }

  public get mode(): CameraMode {
    return this.currentMode;
  }

  public getFPVController(): FPVController {
    return this.fpvController;
  }

  public getWanderController(): WanderController {
    return this.wanderController;
  }

  public getTransitionCoordinator(): TransitionCoordinator {
    return this.transitionCoordinator;
  }

  public lockPointer(): void {
    this.fpvController.lock();
  }

  public unlockPointer(): void {
    this.fpvController.unlock();
  }

  public isPointerLocked(): boolean {
    return this.fpvController.isPointerLocked();
  }

  public setAutoPan360(enabled: boolean): void {
    if (this.currentMode === 'focus_window' && enabled) return;
    if (this.autoPanActive === enabled) return;
    this.autoPanActive = enabled;
    this.onAutoPanChange?.(enabled);
  }

  public isAutoPan360(): boolean {
    return this.autoPanActive;
  }

  public toggleAutoPan360(): boolean {
    this.setAutoPan360(!this.autoPanActive);
    return this.autoPanActive;
  }

  public setCinematicMode(enabled: boolean): void {
    if (this.cinematicMode === enabled) return;
    this.cinematicMode = enabled;
    this.wanderController.setCinematicMode(enabled);
    this.onCinematicModeChange?.(enabled);
  }

  public isCinematicMode(): boolean {
    return this.cinematicMode;
  }

  public resetWanderLook(): void {
    this.wanderController.resetLookOffset();
  }

  public setVerticalControl(direction: -1 | 0 | 1): void {
    this.fpvController.setVerticalInput(direction);
  }

  public nudgeElevation(deltaMeters: number, space?: ISpace): void {
    if (this.currentMode === 'focus_window') {
      this.focusElevation = Math.max(
        this.focusMinElevation,
        Math.min(this.focusMaxElevation, this.focusElevation + deltaMeters)
      );
      return;
    }
    if (this.currentMode === 'auto_wander') {
      this.wanderController.adjustAltitudeOffset(deltaMeters);
    } else {
      this.fpvController.nudgeElevation(deltaMeters, space);
    }
  }

  public resetElevation(): void {
    this.focusElevation = 0;
    this.fpvController.resetElevationOffset();
    this.wanderController.resetAltitudeOffset();
    this.wanderVerticalHoldTime = 0;
    this.wanderVerticalBoost = 1.0;
  }

  public getElevationOffset(): number {
    if (this.currentMode === 'focus_window') return this.focusElevation;
    return this.currentMode === 'auto_wander'
      ? this.wanderController.getAltitudeOffset()
      : this.fpvController.getElevationOffset();
  }

  public getSpeedMultiplier(): number {
    return this.currentMode === 'auto_wander'
      ? this.wanderVerticalBoost
      : this.fpvController.getCurrentSpeedMultiplier();
  }

  /**
   * Adjusts camera FOV zoom (negative = zoom in, positive = zoom out).
   * Works in both first_person and auto_wander modes.
   */
  public zoomBy(deltaFov: number): void {
    this.fpvController.zoomBy(deltaFov);
  }

  /**
   * Resets camera FOV zoom back to default (60° = 100%).
   */
  public resetZoom(): void {
    this.fpvController.resetZoom();
  }

  /**
   * Returns current optical zoom percentage (100 = default 60° FOV).
   */
  public getZoomPercent(): number {
    return this.fpvController.getZoomPercent();
  }

  public getTargetFov(): number {
    return this.fpvController.getTargetFov();
  }

  public setFollowTarget(target: THREE.Vector3 | null): void {
    if (!target) {
      this.thirdPersonTarget = null;
      return;
    }
    if (!this.thirdPersonTarget) {
      this.thirdPersonTarget = target.clone();
    } else {
      this.thirdPersonTarget.copy(target);
    }
  }

  public getThirdPersonYaw(): number {
    return this.thirdPersonYaw;
  }

  /**
   * Sets a gentle flight-aligned yaw target for third-person Pet Auto-Wander.
   * Pass null to disable automatic camera yaw alignment.
   */
  public setThirdPersonAutoYawTarget(yaw: number | null): void {
    this.thirdPersonAutoYawTarget = yaw !== null && Number.isFinite(yaw) ? yaw : null;
  }

  public setCameraSpeedMultiplier(mult: number): void {
    this.fpvController.setSpeedScale(mult);
    this.wanderController.setSpeedScale(mult);
  }

  public getCameraSpeedMultiplier(): number {
    return this.fpvController.getSpeedScale();
  }

  public setLookSensitivityMultiplier(mult: number): void {
    this.fpvController.setSensitivityScale(mult);
  }

  public getLookSensitivityMultiplier(): number {
    return this.fpvController.getSensitivityScale();
  }

  public setInvertY(invert: boolean): void {
    this.fpvController.setInvertY(invert);
  }

  public isInvertY(): boolean {
    return this.fpvController.isInvertY();
  }

  public setThirdPersonDistance(dist: number): void {
    if (!Number.isFinite(dist)) return;
    this.thirdPersonDist = Math.max(4.5, Math.min(20.0, dist));
  }

  public getThirdPersonDistance(): number {
    return this.thirdPersonDist;
  }

  public setAutoPanSpeedMultiplier(mult: number): void {
    if (!Number.isFinite(mult)) return;
    this.autoPanSpeedScale = Math.max(0.2, Math.min(3.0, mult));
  }

  public getAutoPanSpeedMultiplier(): number {
    return this.autoPanSpeedScale;
  }

  /**
   * Initializes the focus-window perch: anchor position + initial yaw/pitch aimed at `lookAt`
   * plus the meme Dutch-tilt roll. The user may then free-look around the anchor.
   */
  public setFocusWindowPose(
    position: THREE.Vector3,
    lookAt: THREE.Vector3,
    roll: number = -0.055
  ): void {
    const dx = lookAt.x - position.x;
    const dy = lookAt.y - position.y;
    const dz = lookAt.z - position.z;
    const horiz = Math.hypot(dx, dz);
    const yaw = horiz > 1e-4 ? Math.atan2(-dx, -dz) : this.camera.rotation.y;
    const pitch = Math.max(
      this.focusMinPitch,
      Math.min(this.focusMaxPitch, Math.atan2(dy, Math.max(0.001, horiz)))
    );

    this.focusAnchor.copy(position);
    this.focusTarget.copy(position);
    this.focusYaw = yaw;
    this.focusPitch = pitch;
    this.focusHomeYaw = yaw;
    this.focusHomePitch = pitch;
    this.focusRoll = roll;
    this.focusElevation = 0;
    this.focusReady = true;

    if (this.currentMode === 'focus_window' && !this.transitionCoordinator.isActive()) {
      this.applyFocusPose(true, 0);
    }
  }

  /**
   * Moves the perch anchor (e.g. follows the server-driven floating slot of the local studier).
   * Camera glides toward it in update(); pass snap=true to jump immediately.
   */
  public setFocusAnchor(position: THREE.Vector3, snap = false): void {
    this.focusAnchor.copy(position);
    if (!this.focusReady) {
      this.focusReady = true;
      this.focusTarget.copy(position);
    }
    if (snap) {
      this.focusTarget.copy(position);
      if (this.currentMode === 'focus_window' && !this.transitionCoordinator.isActive()) {
        this.applyFocusPose(true, 0);
      }
    }
  }

  public resetFocusView(): void {
    this.focusYaw = this.focusHomeYaw;
    this.focusPitch = this.focusHomePitch;
    this.focusElevation = 0;
  }

  public getFocusWindowPose(): CameraPose | null {
    if (!this.focusReady) return null;
    return this.computeFocusPose();
  }

  private computeFocusPose(): CameraPose {
    return {
      position: new THREE.Vector3(
        this.focusTarget.x,
        this.focusTarget.y + this.focusElevation,
        this.focusTarget.z
      ),
      yaw: this.focusYaw,
      pitch: this.focusPitch,
      roll: this.focusRoll,
    };
  }

  private applyFocusLook(dx: number, dy: number, sensitivity: number): void {
    this.focusYaw -= dx * sensitivity;
    this.focusPitch = Math.max(
      this.focusMinPitch,
      Math.min(this.focusMaxPitch, this.focusPitch - dy * sensitivity)
    );
  }

  private applyFocusPose(snap: boolean, dt: number): void {
    if (snap) {
      this.focusTarget.copy(this.focusAnchor);
    } else {
      const k = 1 - Math.exp(-5.0 * Math.max(0.001, dt));
      this.focusTarget.lerp(this.focusAnchor, k);
    }
    const desiredY = this.focusTarget.y + this.focusElevation;
    if (snap) {
      this.camera.position.set(this.focusTarget.x, desiredY, this.focusTarget.z);
    } else {
      const k = 1 - Math.exp(-9.0 * Math.max(0.001, dt));
      this.camera.position.x += (this.focusTarget.x - this.camera.position.x) * k;
      this.camera.position.y += (desiredY - this.camera.position.y) * k;
      this.camera.position.z += (this.focusTarget.z - this.camera.position.z) * k;
    }
    this.camera.rotation.set(this.focusPitch, this.focusYaw, this.focusRoll, 'YXZ');
  }

  private computeThirdPersonDesiredPosition(
    target: THREE.Vector3,
    out: THREE.Vector3,
    space?: ISpace
  ): THREE.Vector3 {
    const horizDist = this.thirdPersonDist * Math.cos(this.thirdPersonPitch);
    const vertOffset = this.thirdPersonDist * Math.sin(this.thirdPersonPitch);
    const pivotY = target.y + 1.4;

    out.set(
      target.x + Math.sin(this.thirdPersonYaw) * horizDist,
      pivotY + vertOffset,
      target.z + Math.cos(this.thirdPersonYaw) * horizDist
    );

    if (space && typeof space.getGroundHeight === 'function') {
      const groundAtCam = space.getGroundHeight(out.x, out.z);
      if (Number.isFinite(groundAtCam)) {
        out.y = Math.max(out.y, groundAtCam + 0.8);
      }
    }

    return out;
  }

  private computeThirdPersonPose(target: THREE.Vector3, space?: ISpace): CameraPose {
    const pos = this.computeThirdPersonDesiredPosition(target, this.tmpThirdPersonPosePos, space);

    const lookY = target.y + 1.4;
    const dx = target.x - pos.x;
    const dy = lookY - pos.y;
    const dz = target.z - pos.z;
    const h = Math.hypot(dx, dz);
    const yaw = h > 1e-4 ? Math.atan2(-dx, -dz) : this.thirdPersonYaw;
    const pitch = h > 1e-4 ? Math.atan2(dy, h) : 0;

    return { position: pos, yaw, pitch, roll: 0 };
  }

  private updateThirdPersonCamera(dt: number, space?: ISpace, snap = false): void {
    const target = this.thirdPersonTarget;
    if (!target) return;

    this.computeThirdPersonDesiredPosition(target, this.thirdPersonDesiredPos, space);

    if (snap) {
      this.camera.position.copy(this.thirdPersonDesiredPos);
    } else {
      const followRate = this.thirdPersonAutoYawTarget !== null ? 3.2 : 10.0;
      const damp = 1 - Math.exp(-followRate * Math.max(0.001, dt));
      this.camera.position.lerp(this.thirdPersonDesiredPos, damp);
    }

    if (space && typeof space.getGroundHeight === 'function') {
      const groundAtActual = space.getGroundHeight(this.camera.position.x, this.camera.position.z);
      if (Number.isFinite(groundAtActual)) {
        this.camera.position.y = Math.max(this.camera.position.y, groundAtActual + 0.8);
      }
    }

    const lookY = target.y + 1.4;
    const dx = target.x - this.camera.position.x;
    const dy = lookY - this.camera.position.y;
    const dz = target.z - this.camera.position.z;
    const h = Math.hypot(dx, dz);
    const lookYaw = h > 1e-4 ? Math.atan2(-dx, -dz) : this.thirdPersonYaw;
    const maxLookPitch = Math.max(this.fpvController.maxPitch, 1.53);
    const minLookPitch = Math.min(this.fpvController.minPitch, -1.53);
    const lookPitch = Math.max(
      minLookPitch,
      Math.min(maxLookPitch, h > 1e-4 ? Math.atan2(dy, h) : 0)
    );

    this.camera.rotation.set(lookPitch, lookYaw, 0, 'YXZ');
  }

  /**
   * Instantly teleports the camera to `position` oriented dead-center toward `lookAt`
   * using exact YXZ Euler angles (zero roll) and cleanly syncs both FPV and Wander controllers
   * so the very first frame (and all subsequent frames) shows the exact right angle.
   */
  public teleportTo(
    position: THREE.Vector3,
    lookAt?: THREE.Vector3 | null,
    options?: {
      preservePerch?: boolean;
      poiIndex?: number;
      switchToFirstPerson?: boolean;
    }
  ): void {
    this.transitionCoordinator.cancel();
    if (this.autoPanActive) {
      this.setAutoPan360(false);
    }

    if (options?.switchToFirstPerson && this.currentMode !== 'first_person') {
      if (this.cinematicMode) {
        this.setCinematicMode(false);
      }
      this.currentMode = 'first_person';
      this.targetMode = null;
      this.fpvController.touchFullZoneLook = false;
      this.onModeChange?.('first_person');
    }

    this.camera.position.copy(position);
    this.camera.rotation.order = 'YXZ';

    let yaw = this.camera.rotation.y;
    let pitch = 0;

    if (lookAt) {
      const dx = lookAt.x - position.x;
      const dy = lookAt.y - position.y;
      const dz = lookAt.z - position.z;
      const horizDist = Math.hypot(dx, dz);
      if (horizDist > 1e-4) {
        yaw = Math.atan2(-dx, -dz);
        pitch = Math.atan2(dy, horizDist);
      } else if (Math.abs(dy) > 1e-4) {
        pitch = dy > 0 ? this.fpvController.maxPitch : this.fpvController.minPitch;
      }
    }

    const clampedPitch = Math.max(
      this.fpvController.minPitch,
      Math.min(this.fpvController.maxPitch, pitch)
    );

    this.camera.rotation.set(clampedPitch, yaw, 0, 'YXZ');
    this.camera.updateMatrixWorld(true);

    this.thirdPersonYaw = yaw;
    this.fpvController.clearMotionAndLookState();
    this.fpvController.resetElevationOffset();
    this.fpvController.setOrientation(yaw, clampedPitch);
    this.fpvController.setElevatedPerch(options?.preservePerch ? position.y : null);

    this.wanderVerticalHoldTime = 0;
    this.wanderVerticalBoost = 1.0;
    this.wanderController.resetAltitudeOffset();
    this.wanderController.resetLookOffset();
    this.wanderController.setState({
      position: position.clone(),
      yaw,
      pitch: clampedPitch,
      roll: 0
    });
    if (options?.poiIndex !== undefined) {
      this.wanderController.setCurrentPoiIndex(options.poiIndex);
    }
  }

  public onMouseMove(e: { movementX?: number; movementY?: number }): void {
    const dx = e.movementX ?? 0;
    const rawDy = e.movementY ?? 0;
    const dy = this.fpvController.isInvertY() ? -rawDy : rawDy;
    const effSens = this.fpvController.mouseSensitivity * this.fpvController.getSensitivityScale();
    if (this.currentMode === 'focus_window') {
      this.applyFocusLook(dx, dy, effSens);
    } else if (this.currentMode === 'auto_wander') {
      this.wanderController.applyLookDelta(dx, dy, effSens);
    } else if (this.currentMode === 'third_person') {
      this.thirdPersonYaw -= dx * effSens;
      this.thirdPersonPitch = Math.max(
        this.thirdPersonMinPitch,
        Math.min(this.thirdPersonMaxPitch, this.thirdPersonPitch + dy * effSens)
      );
      this.thirdPersonLookIdleTimer = 0;
    } else {
      this.fpvController.applyMouseDelta(dx, rawDy);
    }
  }

  public setPitch(pitch: number): void {
    if (this.currentMode === 'focus_window') {
      this.focusPitch = Math.max(this.focusMinPitch, Math.min(this.focusMaxPitch, pitch));
    } else if (this.currentMode === 'auto_wander') {
      const clamped = Math.max(
        this.wanderController.minPitch,
        Math.min(this.wanderController.maxPitch, pitch)
      );
      this.wanderController.resetLookOffset();
      this.wanderController.setState({ pitch: clamped });
    } else if (this.currentMode === 'third_person') {
      this.thirdPersonPitch = Math.max(
        this.thirdPersonMinPitch,
        Math.min(this.thirdPersonMaxPitch, pitch)
      );
    } else {
      this.fpvController.setOrientation(this.fpvController.getYaw(), pitch);
    }
  }

  /**
   * Switches camera mode with a seamless quintic smootherstep transition.
   * @param targetMode 'first_person' | 'auto_wander' | 'third_person' | 'focus_window'
   * @param duration Transition duration in seconds (default 2.0s)
   */
  public setMode(targetMode: CameraMode, duration: number = this.defaultTransitionDuration): void {
    if (targetMode === 'first_person' && this.cinematicMode) {
      this.setCinematicMode(false);
    }

    if (this.currentMode === targetMode && !this.transitionCoordinator.isActive()) {
      return;
    }

    const previousMode = this.currentMode;
    this.fpvController.setVerticalInput(0);
    this.wanderVerticalHoldTime = 0;
    this.wanderVerticalBoost = 1.0;
    this.fpvController.touchFullZoneLook =
      targetMode === 'auto_wander' || targetMode === 'third_person' || targetMode === 'focus_window';

    if (targetMode === 'focus_window' && this.autoPanActive) {
      this.setAutoPan360(false);
    }

    if (targetMode === 'third_person' && previousMode !== 'third_person') {
      this.thirdPersonYaw = this.camera.rotation.y;
    }

    if (duration <= 0) {
      // Immediate switch without transition
      this.transitionCoordinator.cancel();
      this.currentMode = targetMode;
      this.targetMode = null;
      this.wanderController.resetLookOffset();
      this.fpvController.unlock();
      this.fpvController.clearMotionAndLookState();
      if (targetMode === 'focus_window') {
        if (!this.focusReady) {
          this.tmpFocusDefaultAnchor.set(
            this.camera.position.x,
            this.camera.position.y + 8,
            this.camera.position.z + 10
          );
          this.tmpFocusDefaultTarget.copy(this.camera.position);
          this.setFocusWindowPose(this.tmpFocusDefaultAnchor, this.tmpFocusDefaultTarget, -0.055);
        }
        this.applyFocusPose(true, 0);
      } else if (targetMode === 'first_person') {
        this.camera.rotation.z = 0;
        this.fpvController.syncFromCamera();
      } else if (targetMode === 'third_person') {
        this.camera.rotation.z = 0;
        this.updateThirdPersonCamera(1.0, undefined, true);
      } else {
        this.camera.rotation.z = 0;
        this.wanderController.syncFromCamera();
      }
      this.onModeChange?.(targetMode);
      return;
    }

    this.currentMode = targetMode;
    this.targetMode = targetMode;
    this.onModeChange?.(targetMode);

    const fromPose: CameraPose = {
      position: this.camera.position.clone(),
      yaw: this.camera.rotation.y,
      pitch: this.camera.rotation.x,
      roll: this.camera.rotation.z
    };

    let toPose: CameraPose;

    if (targetMode === 'focus_window') {
      this.fpvController.unlock();
      this.fpvController.clearMotionAndLookState();
      this.wanderController.resetLookOffset();
      if (!this.focusReady) {
        this.tmpFocusDefaultAnchor.set(
          this.camera.position.x,
          this.camera.position.y + 8,
          this.camera.position.z + 10
        );
        this.tmpFocusDefaultTarget.copy(this.camera.position);
        this.setFocusWindowPose(this.tmpFocusDefaultAnchor, this.tmpFocusDefaultTarget, -0.055);
      }
      toPose = this.computeFocusPose();
    } else if (targetMode === 'auto_wander') {
      // Transition -> Auto Wander
      this.fpvController.unlock();
      this.fpvController.clearMotionAndLookState();
      this.wanderController.resetLookOffset();

      // Raise camera to cruising altitude above ground and glide forward smoothly
      const currentX = this.camera.position.x;
      const currentZ = this.camera.position.z;
      const targetX = currentX - Math.sin(fromPose.yaw) * 4.5;
      const targetZ = currentZ - Math.cos(fromPose.yaw) * 4.5;
      const cruiseY = this.camera.position.y + 4.5; // Smooth lift into cruise

      toPose = {
        position: new THREE.Vector3(targetX, cruiseY, targetZ),
        yaw: fromPose.yaw,
        pitch: 0,
        roll: 0
      };

      this.wanderController.setState({
        position: toPose.position,
        yaw: toPose.yaw,
        pitch: 0,
        roll: 0
      });
    } else if (targetMode === 'third_person') {
      // Transition -> Third Person orbit behind target
      this.fpvController.unlock();
      this.fpvController.clearMotionAndLookState();
      this.wanderController.resetLookOffset();

      if (this.thirdPersonTarget) {
        toPose = this.computeThirdPersonPose(this.thirdPersonTarget);
      } else {
        const backX = this.camera.position.x + Math.sin(this.thirdPersonYaw) * this.thirdPersonDist;
        const backZ = this.camera.position.z + Math.cos(this.thirdPersonYaw) * this.thirdPersonDist;
        toPose = {
          position: new THREE.Vector3(backX, this.camera.position.y + 2.2, backZ),
          yaw: this.thirdPersonYaw,
          pitch: -0.2,
          roll: 0
        };
      }
    } else {
      // Transition -> FPV
      this.fpvController.unlock();
      this.fpvController.clearMotionAndLookState();
      this.wanderController.resetLookOffset();
      const currentX = this.camera.position.x;
      const currentZ = this.camera.position.z;

      toPose = {
        position: new THREE.Vector3(currentX, this.camera.position.y, currentZ),
        yaw: fromPose.yaw,
        pitch: 0,
        roll: 0
      };
    }

    this.transitionCoordinator.startTransition(fromPose, toPose, duration, () => {
      this.currentMode = targetMode;
      this.targetMode = null;
      this.wanderController.resetLookOffset();
      this.fpvController.unlock();
      this.fpvController.clearMotionAndLookState();

      if (targetMode === 'first_person') {
        this.fpvController.syncFromCamera();
      } else if (targetMode === 'auto_wander') {
        this.wanderController.syncFromCamera();
      }
    });
  }

  /**
   * Updates camera state for the current frame.
   */
  public update(deltaTime: number, space?: ISpace): void {
    if (this.transitionCoordinator.isActive()) {
      this.fpvController.updateFov(deltaTime);
      const interpolatedPose = this.transitionCoordinator.update(deltaTime);
      if (interpolatedPose) {
        this.camera.position.copy(interpolatedPose.position);
        this.camera.rotation.set(
          interpolatedPose.pitch,
          interpolatedPose.yaw,
          interpolatedPose.roll,
          'YXZ'
        );
      }
      return;
    }

    const dt = Math.min(deltaTime, 0.1);

    if (this.currentMode === 'focus_window') {
      this.fpvController.updateFov(deltaTime);
      this.applyFocusPose(false, dt);
      return;
    }

    const effectiveAutoPanSpeed = this.autoPanSpeed * this.autoPanSpeedScale;

    if (this.currentMode === 'first_person') {
      if (this.autoPanActive && dt > 0) {
        this.fpvController.applyYawDelta(-effectiveAutoPanSpeed * dt);
      }
      this.fpvController.update(deltaTime, space);
    } else if (this.currentMode === 'third_person') {
      this.fpvController.updateFov(deltaTime);
      const userOrbiting =
        this.fpvController.isDraggingLook() ||
        this.fpvController.isPointerLocked() ||
        this.fpvController.isTouchLooking();
      if (userOrbiting) {
        this.thirdPersonLookIdleTimer = 0;
      } else if (dt > 0) {
        this.thirdPersonLookIdleTimer += dt;
      }

      if (this.autoPanActive && dt > 0) {
        this.thirdPersonYaw -= effectiveAutoPanSpeed * dt;
      } else if (
        this.thirdPersonAutoYawTarget !== null &&
        !userOrbiting &&
        this.thirdPersonLookIdleTimer >= 3.0 &&
        dt > 0
      ) {
        // Ultra-calm behind-pet camera alignment with 20-deg deadzone (eliminates dizziness)
        let yawDiff = this.thirdPersonAutoYawTarget - this.thirdPersonYaw;
        yawDiff = ((yawDiff + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        if (Math.abs(yawDiff) > 0.35) {
          const maxYawStep = 0.10 * dt; // <= ~5.7 deg/sec, steady horizon
          const step = yawDiff * (1 - Math.exp(-0.45 * dt));
          this.thirdPersonYaw += Math.max(-maxYawStep, Math.min(maxYawStep, step));
        }

        // Gently settle pitch to a comfortable scenic glide angle (0.20 rad)
        const targetPitch = 0.2;
        const pitchDiff = targetPitch - this.thirdPersonPitch;
        const maxPitchStep = 0.08 * dt;
        const smoothPitchStep = pitchDiff * (1 - Math.exp(-0.5 * dt));
        this.thirdPersonPitch += Math.max(-maxPitchStep, Math.min(maxPitchStep, smoothPitchStep));
      }
      this.updateThirdPersonCamera(dt, space);
    } else {
      this.fpvController.updateFov(deltaTime);
      const verticalDir = this.fpvController.getVerticalDirection();
      if (verticalDir !== 0 && dt > 0) {
        this.wanderVerticalHoldTime += dt;
        const vBoost = this.fpvController.computeHoldBoostMultiplier(
          this.wanderVerticalHoldTime,
          this.fpvController.verticalHoldBoostDelay,
          this.fpvController.verticalHoldRampDuration,
          this.fpvController.verticalHoldMaxMultiplier,
          space
        );
        this.wanderVerticalBoost = vBoost;
        this.wanderController.adjustAltitudeOffset(
          verticalDir * this.fpvController.verticalSpeed * this.fpvController.getSpeedScale() * vBoost * dt
        );
      } else {
        this.wanderVerticalHoldTime = 0;
        this.wanderVerticalBoost = 1.0;
      }

      const yawKeyInput =
        (this.fpvController.isYawLeftPressed() ? 1 : 0) -
        (this.fpvController.isYawRightPressed() ? 1 : 0);

      if (yawKeyInput !== 0 && dt > 0) {
        if (this.autoPanActive) {
          this.setAutoPan360(false);
        }
        this.wanderController.applyYawDelta(
          yawKeyInput * this.fpvController.keyYawSpeed * this.fpvController.getSensitivityScale() * dt
        );
      } else if (this.autoPanActive && dt > 0) {
        this.wanderController.applyYawDelta(-effectiveAutoPanSpeed * dt);
      }

      const userLooking =
        this.fpvController.isDraggingLook() ||
        this.fpvController.isPointerLocked() ||
        this.fpvController.isTouchLooking() ||
        yawKeyInput !== 0 ||
        this.autoPanActive;
      this.wanderController.setUserLooking(userLooking);
      this.wanderController.update(deltaTime, space);
    }
  }

  /**
   * Tears down controllers and event listeners.
   */
  public dispose(): void {
    this.autoPanActive = false;
    this.cinematicMode = false;
    this.wanderVerticalHoldTime = 0;
    this.wanderVerticalBoost = 1.0;
    this.thirdPersonTarget = null;
    this.focusReady = false;
    this.transitionCoordinator.cancel();
    this.onLockChange = undefined;
    this.onDragChange = undefined;
    this.onAutoPanChange = undefined;
    this.onCinematicModeChange = undefined;
    this.fpvController.dispose();
    this.wanderController.dispose();
  }
}
