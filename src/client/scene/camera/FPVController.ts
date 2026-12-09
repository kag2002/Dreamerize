import * as THREE from 'three';
import { ISpace } from '../ISpace';

export interface FPVControllerOptions {
  walkSpeed?: number;
  sprintMultiplier?: number;
  acceleration?: number;
  friction?: number;
  mouseSensitivity?: number;
  dragSensitivity?: number;
  touchLookSensitivity?: number;
  keyYawSpeed?: number;
  thumbstickRadius?: number;
  eyeHeight?: number;
  elevationLambda?: number;
  verticalSpeed?: number;
  maxElevationOffset?: number;
  holdBoostDelay?: number;
  holdBoostRampDuration?: number;
  holdBoostMaxMultiplier?: number;
  verticalHoldBoostDelay?: number;
  verticalHoldRampDuration?: number;
  verticalHoldMaxMultiplier?: number;
  minPitch?: number; // radians, default -85 deg
  maxPitch?: number; // radians, default +85 deg
  minFov?: number; // degrees, default 18
  maxFov?: number; // degrees, default 95
}

export type LookInputSource = 'mouse' | 'drag' | 'touch' | 'key';

/**
 * First-Person View (FPV) Camera Controller.
 * Features:
 * - Damped kinematic physics (acceleration, friction, sprint multiplier)
 * - Unbounded 360° click-and-drag panorama look + optional Pointer Lock API + Q/E yaw keys + wheel FOV zoom
 * - Gimbal Lock prevention ('YXZ' Euler rotation)
 * - Dual-zone mobile touch controls (dynamic virtual thumbstick & swipe look)
 * - Dual-tier ground elevation clamping with exponential damping
 * - Soft-spring boundary perimeter constraint
 */
export class FPVController {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement | null;

  // Kinematic parameters
  public readonly walkSpeed: number;
  public readonly sprintMultiplier: number;
  public readonly sprintSpeed: number;
  public readonly acceleration: number;
  public readonly friction: number;
  public readonly eyeHeight: number;
  public readonly elevationLambda: number;
  public readonly verticalSpeed: number;
  public readonly maxElevationOffset: number;
  public readonly holdBoostDelay: number;
  public readonly holdBoostRampDuration: number;
  public readonly holdBoostMaxMultiplier: number;
  public readonly verticalHoldBoostDelay: number;
  public readonly verticalHoldRampDuration: number;
  public readonly verticalHoldMaxMultiplier: number;

  // Sensitivity & limits
  public readonly mouseSensitivity: number;
  public readonly dragSensitivity: number;
  public readonly touchLookSensitivity: number;
  public readonly keyYawSpeed: number;
  public readonly thumbstickRadius: number;
  public readonly minPitch: number;
  public readonly maxPitch: number;
  public readonly minFov: number;
  public readonly maxFov: number;

  // User-tunable runtime multipliers (driven by Viewer Settings)
  private speedScale: number = 1.0;
  private sensitivityScale: number = 1.0;
  private invertY: boolean = false;

  // Integration hooks for CameraController
  public onLookInput?: (
    deltaX: number,
    deltaY: number,
    source: LookInputSource,
    sensitivity: number
  ) => boolean;
  public onManualLookStart?: () => void;
  public onLockChange?: (locked: boolean) => void;
  public onDragChange?: (dragging: boolean) => void;
  public touchFullZoneLook: boolean = false;

  // Internal state
  private velocity: THREE.Vector3 = new THREE.Vector3(0, 0, 0);
  private elevatedPerchY: number | null = null;
  private yaw: number = 0;
  private pitch: number = 0;
  private readonly defaultFov: number = 60;
  private targetFov: number = 60;
  private lastPinchDistance: number | null = null;
  private isLocked: boolean = false;
  private isCanvasEngaged: boolean = false;
  private isDragging: boolean = false;
  private dragMoved: boolean = false;
  private dragStartPos: { x: number; y: number } | null = null;
  private suppressNextClick: boolean = false;
  private suppressClickTimer: ReturnType<typeof setTimeout> | null = null;
  private lastMousePos: { x: number; y: number } | null = null;

  // Keyboard input states
  private moveForward: boolean = false;
  private moveBackward: boolean = false;
  private moveLeft: boolean = false;
  private moveRight: boolean = false;
  private moveUp: boolean = false;
  private moveDown: boolean = false;
  private uiVerticalInput: -1 | 0 | 1 = 0;
  private yawLeft: boolean = false;
  private yawRight: boolean = false;
  private isSprinting: boolean = false;
  private elevationOffset: number = 0;
  private horizontalHoldTime: number = 0;
  private verticalHoldTime: number = 0;
  private currentSpeedMultiplier: number = 1.0;
  private currentVerticalSpeedMultiplier: number = 1.0;

  // Touch states
  private moveTouchId: number | null = null;
  private moveTouchOrigin: { x: number; y: number } | null = null;
  private moveTouchDelta: { x: number; y: number } = { x: 0, y: 0 };
  private touchMoveVector: { right: number; forward: number } = { right: 0, forward: 0 };
  private touchSprinting: boolean = false;
  private externalTouchMoveOnly: boolean = false;

  private lookTouchId: number | null = null;
  private lookTouchPrevious: { x: number; y: number } | null = null;
  private isPinching: boolean = false;
  private pinchTouchIds: [number, number] | null = null;
  private lastTouchTimestamp: number = 0;

  // Bound event listeners for cleanup
  private onKeyDownBound: ((e: KeyboardEvent) => void) | null = null;
  private onKeyUpBound: ((e: KeyboardEvent) => void) | null = null;
  private onMouseDownBound: ((e: MouseEvent) => void) | null = null;
  private onDocMouseDownBound: ((e: MouseEvent) => void) | null = null;
  private onMouseMoveBound: ((e: MouseEvent) => void) | null = null;
  private onMouseUpBound: ((e: MouseEvent) => void) | null = null;
  private onWheelBound: ((e: WheelEvent) => void) | null = null;
  private onWindowBlurBound: (() => void) | null = null;
  private onPointerLockChangeBound: (() => void) | null = null;
  private onPointerLockErrorBound: (() => void) | null = null;
  private onTouchStartBound: ((e: TouchEvent) => void) | null = null;
  private onTouchMoveBound: ((e: TouchEvent) => void) | null = null;
  private onTouchEndBound: ((e: TouchEvent) => void) | null = null;
  private onGesturePreventBound: ((e: Event) => void) | null = null;
  private touchStartTarget: EventTarget | null = null;
  private onDomClickBound: ((e: MouseEvent) => void) | null = null;
  private onDomDblClickBound: ((e: MouseEvent) => void) | null = null;

  constructor(
    camera: THREE.PerspectiveCamera,
    domElement?: HTMLElement | null,
    options: FPVControllerOptions = {}
  ) {
    this.camera = camera;
    this.domElement = domElement ?? null;

    this.walkSpeed = options.walkSpeed ?? 24.0;
    this.sprintMultiplier = options.sprintMultiplier ?? 1.75;
    this.sprintSpeed = this.walkSpeed * this.sprintMultiplier; // 42.0 m/s
    this.acceleration = options.acceleration ?? 150.0; // m/s^2
    this.friction = options.friction ?? 8.0; // s^-1
    this.eyeHeight = options.eyeHeight ?? 1.7; // m
    this.elevationLambda = options.elevationLambda ?? 10.0;
    this.verticalSpeed = options.verticalSpeed ?? 36.0;
    this.maxElevationOffset = options.maxElevationOffset ?? 220.0;
    this.holdBoostDelay = options.holdBoostDelay ?? 1.6;
    this.holdBoostRampDuration = options.holdBoostRampDuration ?? 4.5;
    this.holdBoostMaxMultiplier = options.holdBoostMaxMultiplier ?? 8.0;
    this.verticalHoldBoostDelay = options.verticalHoldBoostDelay ?? 0.75;
    this.verticalHoldRampDuration = options.verticalHoldRampDuration ?? 3.2;
    this.verticalHoldMaxMultiplier = options.verticalHoldMaxMultiplier ?? 7.0;

    this.mouseSensitivity = options.mouseSensitivity ?? 0.002;
    this.dragSensitivity = options.dragSensitivity ?? 0.0045;
    this.touchLookSensitivity = options.touchLookSensitivity ?? 0.006;
    this.keyYawSpeed = options.keyYawSpeed ?? 1.8;
    this.thumbstickRadius = options.thumbstickRadius ?? 45.0; // px

    // Pitch clamped to [-85 deg, +85 deg]
    const deg85Rad = (85 * Math.PI) / 180; // ~1.4835 rad
    this.minPitch = options.minPitch ?? -deg85Rad;
    this.maxPitch = options.maxPitch ?? deg85Rad;
    this.minFov = options.minFov ?? 18;
    this.maxFov = options.maxFov ?? 95;
    const initialFov = Number.isFinite(camera.fov) && camera.fov > 0 ? camera.fov : 60;
    this.defaultFov = Math.max(this.minFov, Math.min(this.maxFov, initialFov));
    this.targetFov = this.defaultFov;

    // Set camera rotation order to 'YXZ' to prevent Gimbal Lock
    this.camera.rotation.order = 'YXZ';
    this.syncFromCamera();

    this.attachEventListeners();
  }

  /**
   * Synchronizes controller internal yaw/pitch from current camera rotation.
   */
  public syncFromCamera(): void {
    this.yaw = this.camera.rotation.y;
    this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.camera.rotation.x));
    this.targetFov = Math.max(this.minFov, Math.min(this.maxFov, this.camera.fov || 60));
  }

  /**
   * Sets the position directly and syncs ground elevation.
   */
  public setPosition(x: number, y: number, z: number): void {
    this.elevatedPerchY = null;
    this.camera.position.set(x, y, z);
  }

  /**
   * Preserves an elevated scenic vantage Y coordinate (e.g. after teleporting to a raised POI)
   * until the user actively moves via WASD/thumbstick or changes position.
   */
  public setElevatedPerch(y: number | null): void {
    this.elevatedPerchY = y;
    if (y !== null) {
      this.velocity.set(0, 0, 0);
    }
  }

  /**
   * Sets orientation angles directly (in radians).
   */
  public setOrientation(yaw: number, pitch: number): void {
    this.yaw = yaw;
    this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, pitch));
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  public getYaw(): number {
    return this.yaw;
  }

  public getPitch(): number {
    return this.pitch;
  }

  public getVelocity(): THREE.Vector3 {
    return this.velocity.clone();
  }

  /** Zero-allocation horizontal speed accessor for the 60fps render loop. */
  public getHorizontalSpeed(): number {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  public isPointerLocked(): boolean {
    return this.isLocked;
  }

  public isDraggingLook(): boolean {
    return this.isDragging;
  }

  public isTouchLooking(): boolean {
    return this.lookTouchId !== null || this.isPinching;
  }

  public isTouchMoving(): boolean {
    return (
      this.moveTouchId !== null ||
      Math.hypot(this.touchMoveVector.right, this.touchMoveVector.forward) > 0.05
    );
  }

  public setTouchMoveVector(right: number, forward: number): void {
    const r = Number.isFinite(right) ? right : 0;
    const f = Number.isFinite(forward) ? forward : 0;
    const mag = Math.hypot(r, f);
    if (mag > 1.0) {
      this.touchMoveVector = { right: r / mag, forward: f / mag };
    } else {
      this.touchMoveVector = { right: r, forward: f };
    }
  }

  public setTouchSprint(active: boolean): void {
    this.touchSprinting = Boolean(active);
  }

  public setExternalTouchMoveOnly(enabled: boolean): void {
    this.externalTouchMoveOnly = Boolean(enabled);
    if (this.externalTouchMoveOnly && this.moveTouchId !== null) {
      this.moveTouchId = null;
      this.moveTouchOrigin = null;
      this.moveTouchDelta = { x: 0, y: 0 };
    }
  }

  public clearTouchState(): void {
    this.moveTouchId = null;
    this.moveTouchOrigin = null;
    this.moveTouchDelta = { x: 0, y: 0 };
    this.touchMoveVector = { right: 0, forward: 0 };
    this.touchSprinting = false;
    this.lookTouchId = null;
    this.lookTouchPrevious = null;
    this.lastPinchDistance = null;
    this.isPinching = false;
    this.pinchTouchIds = null;
  }

  public isEngaged(): boolean {
    return this.isCanvasEngaged;
  }

  public isYawLeftPressed(): boolean {
    return this.yawLeft;
  }

  public isYawRightPressed(): boolean {
    return this.yawRight;
  }

  /**
   * Computes progressive speed multiplier when a movement or elevation key/button is held down,
   * automatically scaling upper range on expansive worlds.
   */
  public computeHoldBoostMultiplier(
    holdTime: number,
    delay: number,
    rampDuration: number,
    maxMultiplier: number,
    space?: ISpace
  ): number {
    if (holdTime <= delay) return 1.0;
    const worldRadius = space?.getWanderBounds?.()?.radius ?? 0;
    const worldScaleBonus =
      worldRadius > 200 ? Math.min(2.5, 1 + (worldRadius - 200) / 800) : 1.0;
    const effectiveMax = Math.max(1.0, maxMultiplier * worldScaleBonus);
    const progress = Math.min(1.0, (holdTime - delay) / Math.max(0.05, rampDuration));
    const curved = Math.pow(progress, 1.4);
    return 1.0 + (effectiveMax - 1.0) * curved;
  }

  public setVerticalInput(direction: -1 | 0 | 1): void {
    this.uiVerticalInput = direction;
  }

  public getVerticalDirection(): -1 | 0 | 1 {
    const raw = (this.moveUp ? 1 : 0) - (this.moveDown ? 1 : 0) + this.uiVerticalInput;
    return raw > 0 ? 1 : raw < 0 ? -1 : 0;
  }

  public getElevationOffset(): number {
    return this.elevationOffset;
  }

  private getEffectiveMaxElevationOffset(space?: ISpace): number {
    const vb = space?.getVerticalBounds?.();
    if (vb && Number.isFinite(vb.minY) && Number.isFinite(vb.maxY) && vb.maxY > vb.minY) {
      return Math.max(this.maxElevationOffset, vb.maxY - vb.minY);
    }
    const worldRadius = space?.getWanderBounds?.()?.radius ?? 0;
    if (worldRadius > 1000) {
      return Math.max(this.maxElevationOffset, 2500.0);
    }
    return this.maxElevationOffset;
  }

  public setElevationOffset(offset: number, space?: ISpace): void {
    this.elevatedPerchY = null;
    const maxOffset = this.getEffectiveMaxElevationOffset(space);
    this.elevationOffset = Math.max(0, Math.min(maxOffset, offset));
  }

  public nudgeElevation(deltaMeters: number, space?: ISpace): void {
    const maxOffset = this.getEffectiveMaxElevationOffset(space);
    if (this.elevatedPerchY !== null) {
      const groundH = space?.getGroundHeight
        ? space.getGroundHeight(this.camera.position.x, this.camera.position.z)
        : 0;
      const base = groundH + this.eyeHeight;
      const adopted = Math.max(0, this.camera.position.y - base);
      this.elevationOffset = Math.max(0, Math.min(maxOffset, adopted));
      this.elevatedPerchY = null;
    }
    this.elevationOffset = Math.max(0, Math.min(maxOffset, this.elevationOffset + deltaMeters));
  }

  public resetElevationOffset(): void {
    this.elevationOffset = 0;
    this.elevatedPerchY = null;
    this.uiVerticalInput = 0;
    this.verticalHoldTime = 0;
    this.currentVerticalSpeedMultiplier = 1.0;
  }

  public getHorizontalSpeedMultiplier(): number {
    return this.currentSpeedMultiplier;
  }

  public getVerticalSpeedMultiplier(): number {
    return this.currentVerticalSpeedMultiplier;
  }

  public getCurrentSpeedMultiplier(): number {
    return Math.max(this.currentSpeedMultiplier, this.currentVerticalSpeedMultiplier);
  }

  public getHorizontalHoldDuration(): number {
    return this.horizontalHoldTime;
  }

  public getVerticalHoldDuration(): number {
    return this.verticalHoldTime;
  }

  /**
   * Programmatic input helper for automated testing or headless control.
   */
  public setInputs(inputs: {
    forward?: boolean;
    backward?: boolean;
    left?: boolean;
    right?: boolean;
    moveUp?: boolean;
    moveDown?: boolean;
    yawLeft?: boolean;
    yawRight?: boolean;
    sprint?: boolean;
  }): void {
    if (inputs.forward !== undefined) this.moveForward = inputs.forward;
    if (inputs.backward !== undefined) this.moveBackward = inputs.backward;
    if (inputs.left !== undefined) this.moveLeft = inputs.left;
    if (inputs.right !== undefined) this.moveRight = inputs.right;
    if (inputs.moveUp !== undefined) this.moveUp = inputs.moveUp;
    if (inputs.moveDown !== undefined) this.moveDown = inputs.moveDown;
    if (inputs.yawLeft !== undefined) this.yawLeft = inputs.yawLeft;
    if (inputs.yawRight !== undefined) this.yawRight = inputs.yawRight;
    if (inputs.sprint !== undefined) this.isSprinting = inputs.sprint;
  }

  public setSpeedScale(scale: number): void {
    if (!Number.isFinite(scale)) return;
    this.speedScale = Math.max(0.25, Math.min(3.0, scale));
  }

  public getSpeedScale(): number {
    return this.speedScale;
  }

  public setSensitivityScale(scale: number): void {
    if (!Number.isFinite(scale)) return;
    this.sensitivityScale = Math.max(0.25, Math.min(3.0, scale));
  }

  public getSensitivityScale(): number {
    return this.sensitivityScale;
  }

  public setInvertY(invert: boolean): void {
    this.invertY = Boolean(invert);
  }

  public isInvertY(): boolean {
    return this.invertY;
  }

  private emitLookDelta(
    deltaX: number,
    deltaY: number,
    source: LookInputSource,
    sensitivity: number
  ): void {
    if (deltaX === 0 && deltaY === 0) return;
    this.onManualLookStart?.();
    const effSens = sensitivity * this.sensitivityScale;
    const effDy = this.invertY ? -deltaY : deltaY;
    if (this.onLookInput && this.onLookInput(deltaX, effDy, source, effSens)) {
      return;
    }
    this.yaw -= deltaX * effSens;
    this.pitch -= effDy * effSens;
    this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch));
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  /**
   * Programmatic mouse delta helper.
   */
  public applyMouseDelta(movementX: number, movementY: number): void {
    const effSens = this.mouseSensitivity * this.sensitivityScale;
    const effDy = this.invertY ? -movementY : movementY;
    this.yaw -= movementX * effSens;
    this.pitch -= effDy * effSens;
    this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch));
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  /**
   * Programmatic drag delta helper (unbounded 360° yaw).
   */
  public applyDragDelta(deltaX: number, deltaY: number): void {
    const effSens = this.dragSensitivity * this.sensitivityScale;
    const effDy = this.invertY ? -deltaY : deltaY;
    this.yaw -= deltaX * effSens;
    this.pitch -= effDy * effSens;
    this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch));
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  /**
   * Direct yaw increment (used by Q/E keys or 360° panorama sweep).
   */
  public applyYawDelta(deltaYaw: number): void {
    if (deltaYaw === 0) return;
    this.yaw += deltaYaw;
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  /**
   * Programmatic virtual thumbstick displacement helper.
   */
  public setTouchThumbstick(deltaX: number, deltaY: number): void {
    const len = Math.hypot(deltaX, deltaY);
    if (len > this.thumbstickRadius) {
      const scale = this.thumbstickRadius / len;
      this.moveTouchDelta = { x: deltaX * scale, y: deltaY * scale };
    } else {
      this.moveTouchDelta = { x: deltaX, y: deltaY };
    }
    if (this.moveTouchId === null) {
      this.moveTouchId = 1;
    }
  }

  /**
   * Programmatic touch swipe look helper.
   */
  public applyTouchSwipe(deltaX: number, deltaY: number): void {
    const effSens = this.touchLookSensitivity * this.sensitivityScale;
    const effDy = this.invertY ? -deltaY : deltaY;
    this.yaw -= deltaX * effSens;
    this.pitch -= effDy * effSens;
    this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch));
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  /**
   * Adjusts target FOV by deltaFov (negative = zoom in, positive = zoom out).
   */
  public zoomBy(deltaFov: number): void {
    if (!Number.isFinite(deltaFov) || deltaFov === 0) return;
    this.targetFov = Math.max(this.minFov, Math.min(this.maxFov, this.targetFov + deltaFov));
  }

  /**
   * Sets target FOV directly (clamped to [minFov, maxFov]).
   */
  public setTargetFov(fov: number): void {
    if (!Number.isFinite(fov)) return;
    this.targetFov = Math.max(this.minFov, Math.min(this.maxFov, fov));
  }

  /**
   * Resets target FOV to default (60°).
   */
  public resetZoom(): void {
    this.targetFov = Math.max(this.minFov, Math.min(this.maxFov, this.defaultFov));
  }

  public getTargetFov(): number {
    return this.targetFov;
  }

  /**
   * Optical zoom percentage relative to 60° baseline (e.g. 60° = 100%, 30° = 200%, 18° = 333%).
   */
  public getZoomPercent(): number {
    return Math.round((60 / Math.max(1, this.targetFov)) * 100);
  }

  /**
   * Clears residual velocity and transient drag/hover-engage state (e.g. on instant POI teleport).
   */
  public clearMotionAndLookState(): void {
    this.velocity.set(0, 0, 0);
    this.horizontalHoldTime = 0;
    this.verticalHoldTime = 0;
    this.currentSpeedMultiplier = 1.0;
    this.currentVerticalSpeedMultiplier = 1.0;
    const wasDragging = this.isDragging;
    this.isDragging = false;
    this.dragMoved = false;
    this.dragStartPos = null;
    this.isCanvasEngaged = false;
    this.lastMousePos = null;
    this.moveTouchId = null;
    this.moveTouchOrigin = null;
    this.moveTouchDelta = { x: 0, y: 0 };
    this.touchMoveVector = { right: 0, forward: 0 };
    this.touchSprinting = false;
    this.lastPinchDistance = null;
    this.isPinching = false;
    this.pinchTouchIds = null;
    if (wasDragging) this.onDragChange?.(false);
  }

  /**
   * Smoothly updates FOV zoom interpolation (works in both FPV and Auto Wander).
   */
  public updateFov(deltaTime: number): void {
    const dt = Math.min(deltaTime, 0.1);
    if (dt <= 0) return;
    const diff = this.targetFov - this.camera.fov;
    if (Math.abs(diff) > 0.02) {
      const fovLerp = 1 - Math.exp(-12.0 * dt);
      this.camera.fov += diff * fovLerp;
      this.camera.updateProjectionMatrix();
    } else if (diff !== 0) {
      this.camera.fov = this.targetFov;
      this.camera.updateProjectionMatrix();
    }
  }

  /**
   * Requests desktop Pointer Lock.
   */
  public lock(): void {
    if (this.domElement && typeof this.domElement.requestPointerLock === 'function') {
      try {
        const result = this.domElement.requestPointerLock() as unknown;
        if (result && typeof (result as Promise<void>).catch === 'function') {
          (result as Promise<void>).catch(() => {});
        }
      } catch (err) {
        console.warn('Pointer lock request error:', err);
      }
    }
  }

  /**
   * Exits desktop Pointer Lock and resets mouse engagement/drag state.
   */
  public unlock(): void {
    const wasLocked = this.isLocked;
    const wasDragging = this.isDragging;
    if (typeof document !== 'undefined' && typeof document.exitPointerLock === 'function') {
      try {
        if (document.pointerLockElement) {
          document.exitPointerLock();
        }
      } catch (err) {
        console.warn('Pointer lock exit error:', err);
      }
    }
    this.isLocked = false;
    this.isCanvasEngaged = false;
    this.isDragging = false;
    this.dragMoved = false;
    this.dragStartPos = null;
    this.lastMousePos = null;
    if (wasLocked) this.onLockChange?.(false);
    if (wasDragging) this.onDragChange?.(false);
  }

  private resetAllInputs(): void {
    this.moveForward = false;
    this.moveBackward = false;
    this.moveLeft = false;
    this.moveRight = false;
    this.moveUp = false;
    this.moveDown = false;
    this.uiVerticalInput = 0;
    this.yawLeft = false;
    this.yawRight = false;
    this.isSprinting = false;
    this.horizontalHoldTime = 0;
    this.verticalHoldTime = 0;
    this.currentSpeedMultiplier = 1.0;
    this.currentVerticalSpeedMultiplier = 1.0;
    this.clearTouchState();
    const wasDragging = this.isDragging;
    this.isDragging = false;
    this.dragMoved = false;
    this.dragStartPos = null;
    this.isCanvasEngaged = false;
    this.lastMousePos = null;
    if (wasDragging) this.onDragChange?.(false);
  }

  private attachEventListeners(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    // 1. Keyboard listeners
    this.onKeyDownBound = (e: KeyboardEvent) => {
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
          this.moveForward = true;
          break;
        case 'KeyS':
        case 'ArrowDown':
          this.moveBackward = true;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          this.moveLeft = true;
          break;
        case 'KeyD':
        case 'ArrowRight':
          this.moveRight = true;
          break;
        case 'Space':
          if (!hasModifier) {
            e.preventDefault();
            if (target && (tag === 'BUTTON' || tag === 'A')) {
              target.blur();
            }
            this.moveUp = true;
          }
          break;
        case 'KeyR':
          if (!hasModifier) {
            this.moveUp = true;
          }
          break;
        case 'PageUp':
          if (!hasModifier) {
            e.preventDefault();
            this.moveUp = true;
          }
          break;
        case 'KeyC':
          if (!hasModifier) {
            this.moveDown = true;
          }
          break;
        case 'PageDown':
          if (!hasModifier) {
            e.preventDefault();
            this.moveDown = true;
          }
          break;
        case 'KeyQ':
          this.yawLeft = true;
          this.onManualLookStart?.();
          break;
        case 'KeyE':
          this.yawRight = true;
          this.onManualLookStart?.();
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          this.isSprinting = true;
          break;
        case 'Equal':
        case 'NumpadAdd':
          if (!hasModifier) {
            e.preventDefault();
            this.zoomBy(-6);
          }
          break;
        case 'Minus':
        case 'NumpadSubtract':
          if (!hasModifier) {
            e.preventDefault();
            this.zoomBy(6);
          }
          break;
        case 'Digit0':
        case 'Numpad0':
          if (!hasModifier) {
            this.resetZoom();
          }
          break;
        case 'Escape':
          this.isCanvasEngaged = false;
          this.lastMousePos = null;
          if (this.isDragging) {
            this.isDragging = false;
            this.dragMoved = false;
            this.dragStartPos = null;
            this.onDragChange?.(false);
          }
          break;
      }
    };

    this.onKeyUpBound = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          this.moveForward = false;
          break;
        case 'KeyS':
        case 'ArrowDown':
          this.moveBackward = false;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          this.moveLeft = false;
          break;
        case 'KeyD':
        case 'ArrowRight':
          this.moveRight = false;
          break;
        case 'Space':
        case 'KeyR':
        case 'PageUp':
          this.moveUp = false;
          break;
        case 'KeyC':
        case 'PageDown':
          this.moveDown = false;
          break;
        case 'KeyQ':
          this.yawLeft = false;
          break;
        case 'KeyE':
          this.yawRight = false;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          this.isSprinting = false;
          break;
      }
    };

    this.onWindowBlurBound = () => {
      this.resetAllInputs();
    };

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onWindowBlurBound);

    // 2. Mouse Drag 360°, Wheel Zoom & Explicit Pointer Lock listeners
    // Camera only rotates on mouse move when actively holding left-click (drag) or explicitly pointer-locked.
    this.onMouseDownBound = (e: MouseEvent) => {
      if (this.isLocked || e.button !== 0) return;
      // Guard against synthetic mouse events emitted after touch gestures on mobile browsers
      if (Date.now() - this.lastTouchTimestamp < 500) return;
      this.isDragging = true;
      this.dragMoved = false;
      this.suppressNextClick = false;
      this.isCanvasEngaged = false;
      this.dragStartPos = { x: e.clientX, y: e.clientY };
      this.lastMousePos = { x: e.clientX, y: e.clientY };
      this.onDragChange?.(true);
    };

    this.onDocMouseDownBound = (e: MouseEvent) => {
      if (!this.domElement) return;
      const target = e.target as Node | null;
      if (target && !this.domElement.contains(target)) {
        this.isCanvasEngaged = false;
        this.lastMousePos = null;
      }
    };

    // Clicking or double-clicking the canvas must NOT stick the camera to free cursor movement
    // or force Pointer Lock; Pointer Lock is activated exclusively via the explicit Lock Mouse control.
    this.onDomClickBound = () => {
      if (this.isLocked) return;
      this.suppressNextClick = false;
      this.isCanvasEngaged = false;
      this.lastMousePos = null;
    };

    this.onDomDblClickBound = null;

    this.onPointerLockChangeBound = () => {
      const nextLocked = document.pointerLockElement === this.domElement;
      const changed = nextLocked !== this.isLocked;
      this.isLocked = nextLocked;
      if (!nextLocked) {
        this.isCanvasEngaged = false;
        this.lastMousePos = null;
      }
      if (changed) {
        this.onLockChange?.(nextLocked);
      }
    };

    this.onPointerLockErrorBound = () => {
      if (this.isLocked) {
        this.isLocked = false;
        this.onLockChange?.(false);
      }
    };

    this.onMouseMoveBound = (e: MouseEvent) => {
      if (this.isLocked) {
        const mvX = e.movementX || 0;
        const mvY = e.movementY || 0;
        if (mvX !== 0 || mvY !== 0) {
          this.emitLookDelta(mvX, mvY, 'mouse', this.mouseSensitivity);
        }
        return;
      }

      if (this.isDragging) {
        // Safety guard: if left button was released outside the window and mouseup was missed, stop dragging immediately.
        if (e.isTrusted && (e.buttons & 1) === 0) {
          this.isDragging = false;
          this.dragMoved = false;
          this.dragStartPos = null;
          this.lastMousePos = null;
          this.onDragChange?.(false);
          return;
        }

        const dx = this.lastMousePos ? e.clientX - this.lastMousePos.x : (e.movementX ?? 0);
        const dy = this.lastMousePos ? e.clientY - this.lastMousePos.y : (e.movementY ?? 0);
        this.lastMousePos = { x: e.clientX, y: e.clientY };

        if (!this.dragMoved && this.dragStartPos) {
          const movedDist = Math.hypot(
            e.clientX - this.dragStartPos.x,
            e.clientY - this.dragStartPos.y
          );
          if (movedDist >= 4) {
            this.dragMoved = true;
            this.suppressNextClick = true;
          }
        }

        if (dx !== 0 || dy !== 0) {
          this.emitLookDelta(dx, dy, 'drag', this.dragSensitivity);
        }
        return;
      }
    };

    this.onMouseUpBound = () => {
      if (!this.isDragging) return;
      this.isDragging = false;
      this.dragStartPos = null;
      this.dragMoved = false;
      this.isCanvasEngaged = false;
      this.lastMousePos = null;
      this.onDragChange?.(false);
    };

    this.onWheelBound = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 0.01) return;
      e.preventDefault();
      this.targetFov = Math.max(
        this.minFov,
        Math.min(this.maxFov, this.targetFov + e.deltaY * 0.03)
      );
    };

    if (this.domElement) {
      this.domElement.addEventListener('mousedown', this.onMouseDownBound);
      this.domElement.addEventListener('click', this.onDomClickBound);
      this.domElement.addEventListener('wheel', this.onWheelBound, { passive: false });
    }
    document.addEventListener('mousedown', this.onDocMouseDownBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
    document.addEventListener('pointerlockerror', this.onPointerLockErrorBound);
    document.addEventListener('mousemove', this.onMouseMoveBound);
    window.addEventListener('mouseup', this.onMouseUpBound);

    // 3. Mobile Touch listeners
    const targetElement = this.domElement || window;
    this.touchStartTarget = targetElement;

    this.onTouchStartBound = (e: TouchEvent) => {
      this.lastTouchTimestamp = Date.now();
      const rect = this.domElement
        ? this.domElement.getBoundingClientRect()
        : { left: 0, width: window.innerWidth };
      const halfWidth = rect.width / 2;
      const isFullZoneLook = this.touchFullZoneLook || this.externalTouchMoveOnly;
      // Use targetTouches when bound to domElement so an active touch on an external joystick
      // overlay never counts toward canvas pinch-zoom. Fall back to e.touches in mock events.
      const surfaceTouches =
        this.domElement && e.targetTouches && e.targetTouches.length > 0
          ? e.targetTouches
          : e.touches;

      // Only enter pinch-zoom when no move thumbstick touch is active and both fingers are in look space
      if (surfaceTouches.length === 2 && this.moveTouchId === null) {
        const t0 = surfaceTouches[0];
        const t1 = surfaceTouches[1];
        const t0LocalX = t0.clientX - rect.left;
        const t1LocalX = t1.clientX - rect.left;
        const bothInLookZone = isFullZoneLook || (t0LocalX >= halfWidth && t1LocalX >= halfWidth);
        if (bothInLookZone) {
          const dx = t0.clientX - t1.clientX;
          const dy = t0.clientY - t1.clientY;
          this.lastPinchDistance = Math.hypot(dx, dy);
          this.isPinching = true;
          this.pinchTouchIds = [t0.identifier, t1.identifier];
          this.lookTouchId = null;
          this.lookTouchPrevious = null;
          if (e.cancelable) e.preventDefault();
          return;
        }
      }

      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        const localX = touch.clientX - rect.left;

        if (!isFullZoneLook && localX < halfWidth) {
          // Left half in FPV (when internal stick is active): movement thumbstick
          if (this.moveTouchId === null) {
            this.moveTouchId = touch.identifier;
            this.moveTouchOrigin = { x: touch.clientX, y: touch.clientY };
            this.moveTouchDelta = { x: 0, y: 0 };
          }
        } else {
          // Right half (or full canvas when Auto Wander / 3P / external joystick): 360° swipe look
          if (this.lookTouchId === null && !this.isPinching) {
            this.lookTouchId = touch.identifier;
            this.lookTouchPrevious = { x: touch.clientX, y: touch.clientY };
          }
        }
      }
    };

    this.onTouchMoveBound = (e: TouchEvent) => {
      if (this.isPinching && e.touches.length >= 2) {
        let t0: Touch | undefined;
        let t1: Touch | undefined;
        if (this.pinchTouchIds) {
          for (let i = 0; i < e.touches.length; i++) {
            const t = e.touches[i];
            if (t.identifier === this.pinchTouchIds[0]) t0 = t;
            else if (t.identifier === this.pinchTouchIds[1]) t1 = t;
          }
        } else {
          t0 = e.touches[0];
          t1 = e.touches[1];
        }
        if (t0 && t1) {
          if (e.cancelable) e.preventDefault();
          const dx = t0.clientX - t1.clientX;
          const dy = t0.clientY - t1.clientY;
          const dist = Math.hypot(dx, dy);
          if (this.lastPinchDistance !== null) {
            const deltaDist = dist - this.lastPinchDistance;
            if (Math.abs(deltaDist) > 0.5) {
              this.zoomBy(-deltaDist * 0.12);
            }
          }
          this.lastPinchDistance = dist;
          return;
        }
      }

      let handled = false;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];

        if (touch.identifier === this.moveTouchId && this.moveTouchOrigin) {
          const dx = touch.clientX - this.moveTouchOrigin.x;
          const dy = touch.clientY - this.moveTouchOrigin.y;
          this.setTouchThumbstick(dx, dy);
          handled = true;
        } else if (touch.identifier === this.lookTouchId && this.lookTouchPrevious) {
          const dx = touch.clientX - this.lookTouchPrevious.x;
          const dy = touch.clientY - this.lookTouchPrevious.y;
          this.emitLookDelta(dx, dy, 'touch', this.touchLookSensitivity);
          this.lookTouchPrevious = { x: touch.clientX, y: touch.clientY };
          handled = true;
        }
      }

      if (handled && e.cancelable) {
        e.preventDefault();
      }
    };

    this.onTouchEndBound = (e: TouchEvent) => {
      this.lastTouchTimestamp = Date.now();
      if (this.isPinching) {
        let p0: Touch | null = null;
        let p1: Touch | null = null;
        if (this.pinchTouchIds) {
          for (let i = 0; i < e.touches.length; i++) {
            const t = e.touches[i];
            if (t.identifier === this.pinchTouchIds[0]) p0 = t;
            else if (t.identifier === this.pinchTouchIds[1]) p1 = t;
          }
        } else if (e.touches.length >= 2) {
          p0 = e.touches[0];
          p1 = e.touches[1];
        } else if (e.touches.length === 1) {
          p0 = e.touches[0];
        }
        if (!p0 || !p1) {
          this.isPinching = false;
          this.lastPinchDistance = null;
          this.pinchTouchIds = null;
          const rem = p0 || p1;
          // Cleanly hand off remaining pinch finger to look without jumping
          if (rem && this.moveTouchId === null) {
            this.lookTouchId = rem.identifier;
            this.lookTouchPrevious = { x: rem.clientX, y: rem.clientY };
          }
        }
      }
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (touch.identifier === this.moveTouchId) {
          this.moveTouchId = null;
          this.moveTouchOrigin = null;
          this.moveTouchDelta = { x: 0, y: 0 };
        } else if (touch.identifier === this.lookTouchId) {
          this.lookTouchId = null;
          this.lookTouchPrevious = null;
        }
      }
    };

    targetElement.addEventListener('touchstart', this.onTouchStartBound as EventListener, { passive: false });
    window.addEventListener('touchmove', this.onTouchMoveBound as EventListener, { passive: false });
    window.addEventListener('touchend', this.onTouchEndBound as EventListener, { passive: true });
    window.addEventListener('touchcancel', this.onTouchEndBound as EventListener, { passive: true });

    // Prevent iOS Safari proprietary page pinch-zoom on the 3D canvas
    if (this.domElement) {
      this.onGesturePreventBound = (e: Event) => {
        if (e.cancelable) e.preventDefault();
      };
      this.domElement.addEventListener('gesturestart', this.onGesturePreventBound, { passive: false });
      this.domElement.addEventListener('gesturechange', this.onGesturePreventBound, { passive: false });
    }
  }

  /**
   * Updates kinematic physics, Q/E yaw rotation, FOV zoom, terrain clamping, and boundary limits.
   * @param deltaTime Elapsed seconds since last frame
   * @param space Active space conforming to ISpace
   */
  public update(deltaTime: number, space?: ISpace): void {
    // Clamp delta time to avoid large jumps on tab switch / lag
    const dt = Math.min(deltaTime, 0.1);
    if (dt <= 0) return;

    // 0. Smooth Q/E keyboard 360° yaw rotation & FOV zoom
    const yawInput = (this.yawLeft ? 1 : 0) - (this.yawRight ? 1 : 0);
    if (yawInput !== 0) {
      this.yaw += yawInput * this.keyYawSpeed * this.sensitivityScale * dt;
    }
    this.updateFov(dt);

    // 1. Gather input vector in local space
    let inputForward = (this.moveForward ? 1 : 0) - (this.moveBackward ? 1 : 0);
    let inputRight = (this.moveRight ? 1 : 0) - (this.moveLeft ? 1 : 0);

    // Merge mobile virtual thumbstick input (internal canvas stick + external MobileTouchControls joystick)
    if (this.moveTouchId !== null && this.thumbstickRadius > 0) {
      inputRight += this.moveTouchDelta.x / this.thumbstickRadius;
      inputForward += -this.moveTouchDelta.y / this.thumbstickRadius; // Negative Y on screen is up (forward)
    }
    if (this.touchMoveVector.right !== 0 || this.touchMoveVector.forward !== 0) {
      inputRight += this.touchMoveVector.right;
      inputForward += this.touchMoveVector.forward;
    }

    // Normalize input vector if magnitude > 1.0
    const inputMagnitude = Math.hypot(inputRight, inputForward);
    if (inputMagnitude > 1.0) {
      inputRight /= inputMagnitude;
      inputForward /= inputMagnitude;
    }

    // 2. Transform local input to world direction based on camera yaw
    // In Three.js with 'YXZ' rotation, looking along -Z when yaw=0:
    // Forward direction in world XZ: (-sin(yaw), 0, -cos(yaw))
    // Right direction in world XZ: (cos(yaw), 0, -sin(yaw))
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);

    const worldForwardX = -sinY;
    const worldForwardZ = -cosY;
    const worldRightX = cosY;
    const worldRightZ = -sinY;

    const moveDirX = worldForwardX * inputForward + worldRightX * inputRight;
    const moveDirZ = worldForwardZ * inputForward + worldRightZ * inputRight;

    // 3. Damped Kinematic Motion Model with progressive long-hold acceleration
    const baseMaxSpeed =
      (this.isSprinting || this.touchSprinting ? this.sprintSpeed : this.walkSpeed) * this.speedScale;

    if (inputMagnitude > 0.05) {
      if (this.elevatedPerchY !== null && space?.freeFloatWorld) {
        const groundAtCurrent = space.getGroundHeight
          ? space.getGroundHeight(this.camera.position.x, this.camera.position.z)
          : 0;
        this.setElevationOffset(this.elevatedPerchY - (groundAtCurrent + this.eyeHeight), space);
      } else {
        this.elevatedPerchY = null;
      }
      this.horizontalHoldTime += dt;
      const boost = this.computeHoldBoostMultiplier(
        this.horizontalHoldTime,
        this.holdBoostDelay,
        this.holdBoostRampDuration,
        this.holdBoostMaxMultiplier,
        space
      );
      this.currentSpeedMultiplier = boost;
      const currentMaxSpeed = baseMaxSpeed * boost;
      const effectiveAcceleration = this.acceleration * Math.max(1.0, boost * 0.85);

      // Accelerate along desired movement direction
      this.velocity.x += moveDirX * effectiveAcceleration * dt;
      this.velocity.z += moveDirZ * effectiveAcceleration * dt;

      // Clamp horizontal velocity to currentMaxSpeed
      const currentSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      if (currentSpeed > currentMaxSpeed) {
        const scale = currentMaxSpeed / currentSpeed;
        this.velocity.x *= scale;
        this.velocity.z *= scale;
      }
    } else {
      this.horizontalHoldTime = 0;
      this.currentSpeedMultiplier = 1.0;

      // Smooth coast-to-stop deceleration via friction coefficient (8.0 s^-1)
      const frictionFactor = Math.exp(-this.friction * dt);
      this.velocity.x *= frictionFactor;
      this.velocity.z *= frictionFactor;

      // Zero out tiny velocity jitter
      if (Math.hypot(this.velocity.x, this.velocity.z) < 0.001) {
        this.velocity.x = 0;
        this.velocity.z = 0;
      }
    }

    // 4. Update horizontal position
    let posX = this.camera.position.x + this.velocity.x * dt;
    let posZ = this.camera.position.z + this.velocity.z * dt;

    // 5. Circular perimeter soft-spring boundary constraint
    if (space?.getWanderBounds) {
      const bounds = space.getWanderBounds();
      const centerX = bounds.center ? bounds.center.x : 0;
      const centerZ = bounds.center ? bounds.center.z : 0;
      const radius = bounds.radius > 0 ? bounds.radius : 50;

      const dx = posX - centerX;
      const dz = posZ - centerZ;
      const dist = Math.hypot(dx, dz);

      if (dist > radius) {
        const overflow = Math.min(dist - radius, 5.0);
        const nx = dx / dist;
        const nz = dz / dist;

        // Apply soft-spring boundary constraint
        posX = centerX + nx * radius + nx * overflow * Math.exp(-10.0 * dt);
        posZ = centerZ + nz * radius + nz * overflow * Math.exp(-10.0 * dt);

        // Cancel outward radial velocity
        const radialVel = this.velocity.x * nx + this.velocity.z * nz;
        if (radialVel > 0) {
          this.velocity.x -= radialVel * nx;
          this.velocity.z -= radialVel * nz;
        }
      }
    }

    // 6. Dual-tier Ground Elevation Clamping + manual vertical camera elevation (Space/R/PageUp & C/PageDown / UI buttons)
    const groundHeight = space?.getGroundHeight ? space.getGroundHeight(posX, posZ) : 0;
    const baseElevation = groundHeight + this.eyeHeight;
    const verticalDir = this.getVerticalDirection();

    if (verticalDir !== 0) {
      const maxOffset = this.getEffectiveMaxElevationOffset(space);
      if (this.elevatedPerchY !== null) {
        this.elevationOffset = Math.max(
          0,
          Math.min(maxOffset, this.camera.position.y - baseElevation)
        );
        this.elevatedPerchY = null;
      }
      this.verticalHoldTime += dt;
      const vBoost = this.computeHoldBoostMultiplier(
        this.verticalHoldTime,
        this.verticalHoldBoostDelay,
        this.verticalHoldRampDuration,
        this.verticalHoldMaxMultiplier,
        space
      );
      this.currentVerticalSpeedMultiplier = vBoost;
      this.elevationOffset = Math.max(
        0,
        Math.min(
          maxOffset,
          this.elevationOffset + verticalDir * this.verticalSpeed * this.speedScale * vBoost * dt
        )
      );
    } else {
      this.verticalHoldTime = 0;
      this.currentVerticalSpeedMultiplier = 1.0;
    }

    const targetElevation =
      this.elevatedPerchY !== null
        ? Math.max(this.elevatedPerchY, baseElevation + this.elevationOffset)
        : baseElevation + this.elevationOffset;
    const minEyeFloor = groundHeight + (this.eyeHeight - 0.1);

    // Exponential vertical smoothing: y(t+dt) = y(t) + (y_target - y(t)) * (1 - exp(-lambda * dt))
    const currentY = this.camera.position.y;
    const activeLambda = verticalDir !== 0 ? Math.max(this.elevationLambda, 14.0) : this.elevationLambda;
    const dampingFactor = 1 - Math.exp(-activeLambda * dt);
    const posY = Math.max(minEyeFloor, currentY + (targetElevation - currentY) * dampingFactor);

    // Apply updated coordinates and rotation to camera
    this.camera.position.set(posX, posY, posZ);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  /**
   * Cleans up all event listeners and resets states.
   */
  public dispose(): void {
    this.unlock();
    this.clearTouchState();
    if (this.suppressClickTimer !== null) {
      clearTimeout(this.suppressClickTimer);
      this.suppressClickTimer = null;
    }

    if (typeof window !== 'undefined') {
      if (this.onKeyDownBound) window.removeEventListener('keydown', this.onKeyDownBound);
      if (this.onKeyUpBound) window.removeEventListener('keyup', this.onKeyUpBound);
      if (this.onWindowBlurBound) window.removeEventListener('blur', this.onWindowBlurBound);
      if (this.onMouseUpBound) window.removeEventListener('mouseup', this.onMouseUpBound);
      if (this.onTouchMoveBound) window.removeEventListener('touchmove', this.onTouchMoveBound as EventListener);
      if (this.onTouchEndBound) window.removeEventListener('touchend', this.onTouchEndBound as EventListener);
      if (this.onTouchEndBound) window.removeEventListener('touchcancel', this.onTouchEndBound as EventListener);
    }

    if (typeof document !== 'undefined') {
      if (this.onDocMouseDownBound) document.removeEventListener('mousedown', this.onDocMouseDownBound);
      if (this.onPointerLockChangeBound) document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
      if (this.onPointerLockErrorBound) document.removeEventListener('pointerlockerror', this.onPointerLockErrorBound);
      if (this.onMouseMoveBound) document.removeEventListener('mousemove', this.onMouseMoveBound);
    }

    if (this.touchStartTarget && this.onTouchStartBound) {
      this.touchStartTarget.removeEventListener('touchstart', this.onTouchStartBound as EventListener);
    }
    this.touchStartTarget = null;

    if (this.domElement) {
      if (this.onMouseDownBound) this.domElement.removeEventListener('mousedown', this.onMouseDownBound);
      if (this.onDomClickBound) this.domElement.removeEventListener('click', this.onDomClickBound);
      if (this.onDomDblClickBound) this.domElement.removeEventListener('dblclick', this.onDomDblClickBound);
      if (this.onWheelBound) this.domElement.removeEventListener('wheel', this.onWheelBound);
      if (this.onGesturePreventBound) {
        this.domElement.removeEventListener('gesturestart', this.onGesturePreventBound);
        this.domElement.removeEventListener('gesturechange', this.onGesturePreventBound);
      }
    }

    this.onKeyDownBound = null;
    this.onKeyUpBound = null;
    this.onWindowBlurBound = null;
    this.onMouseDownBound = null;
    this.onDocMouseDownBound = null;
    this.onMouseMoveBound = null;
    this.onMouseUpBound = null;
    this.onWheelBound = null;
    this.onPointerLockChangeBound = null;
    this.onPointerLockErrorBound = null;
    this.onTouchStartBound = null;
    this.onTouchMoveBound = null;
    this.onTouchEndBound = null;
    this.onGesturePreventBound = null;
    this.onDomClickBound = null;
    this.onDomDblClickBound = null;
    this.touchFullZoneLook = false;
    this.externalTouchMoveOnly = false;
    this.onLookInput = undefined;
    this.onManualLookStart = undefined;
    this.onLockChange = undefined;
    this.onDragChange = undefined;
  }
}
