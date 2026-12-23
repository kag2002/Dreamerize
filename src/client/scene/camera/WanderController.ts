import * as THREE from 'three';
import { ISpace, IPointOfInterest } from '../ISpace';

export interface WanderControllerOptions {
  cruiseSpeed?: number; // 3.5 ~ 5.0 m/s
  wanderDistance?: number; // distance to projected circle, default 8.0m
  wanderRadius?: number; // radius of projected circle, default 3.5m
  wanderJitterRate?: number; // radians/s jitter rate, default 2.0
  lookAheadTime?: number; // seconds ahead for terrain probe, default 2.5s
  minClearance?: number; // minimum safe terrain clearance, default 3.0m
  cruiseClearance?: number; // desired flight altitude above terrain, default 7.0m
  maxRoll?: number; // max banking angle, default 0.12 rad
  rollFactor?: number; // roll multiplier, default 0.35
  minPitch?: number; // radians, default -85 deg
  maxPitch?: number; // radians, default +85 deg
  maxAltitudeOffset?: number;
  lookReturnDelay?: number; // seconds after user stops looking before gently recentering
  lookReturnRate?: number; // exponential return rate (s^-1) after lookReturnDelay
}

export interface WanderCameraState {
  position: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
}

/**
 * Autonomous Random Wander Camera Controller.
 * Features:
 * - Autonomous Reynolds wander steering
 * - Scenic Points of Interest (POIs) attraction sequencer with dwell cycles (20-40s)
 * - Forward look-ahead elevation probe (t_ahead = 2.5s) guaranteeing clearance >= 3.0m
 * - Quadratic lift repulsion impulse preventing any ground clipping
 * - Natural aerodynamic banking roll (-0.12 to +0.12 rad) proportional to yaw rate
 * - Additive 360° user free-look offset (drag/swipe/Q-E) while gliding
 */
export class WanderController {
  private readonly camera: THREE.PerspectiveCamera;

  // Flight parameters
  public readonly cruiseSpeed: number;
  public readonly wanderDistance: number;
  public readonly wanderRadius: number;
  public readonly wanderJitterRate: number;
  public readonly lookAheadTime: number;
  public readonly minClearance: number;
  public readonly cruiseClearance: number;
  public readonly maxRoll: number;
  public readonly rollFactor: number;
  public readonly minPitch: number;
  public readonly maxPitch: number;
  public readonly maxAltitudeOffset: number;
  public readonly lookReturnDelay: number;
  public readonly lookReturnRate: number;

  // Glider state
  private velocity: THREE.Vector3 = new THREE.Vector3(0, 0, -9.0);
  private yaw: number = 0;
  private pitch: number = 0;
  private roll: number = 0;
  private previousYaw: number = 0;

  // Additive 360° free-look offset while wandering
  private lookYawOffset: number = 0;
  private lookPitchOffset: number = 0;
  private lookIdleTimer: number = 0;
  private isUserLooking: boolean = false;

  private wanderAngle: number = 0;
  private currentPoiIndex: number = 0;
  private poiDwellTimer: number = 0;
  private currentDwellDuration: number = 25.0; // 20 - 40s
  private totalElapsedTime: number = 0;
  private orbitPhase: number = 0;
  private altitudeOffset: number = 0;
  private cinematicMode: boolean = false;
  private cinematicLateralPhase: number = 0;
  private speedScale: number = 1.0;

  // Reusable zero-allocation quaternion/vector scratchpad for 60fps slerp
  private readonly orientationQuat: THREE.Quaternion = new THREE.Quaternion();
  private readonly targetQuat: THREE.Quaternion = new THREE.Quaternion();
  private readonly forwardQuat: THREE.Quaternion = new THREE.Quaternion();
  private readonly centerQuat: THREE.Quaternion = new THREE.Quaternion();
  private readonly lookMatrix: THREE.Matrix4 = new THREE.Matrix4();
  private readonly tmpOrigin: THREE.Vector3 = new THREE.Vector3(0, 0, 0);
  private readonly tmpUp: THREE.Vector3 = new THREE.Vector3(0, 1, 0);
  private readonly tmpLookTarget: THREE.Vector3 = new THREE.Vector3();
  private readonly tmpEuler: THREE.Euler = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(
    camera: THREE.PerspectiveCamera,
    options: WanderControllerOptions = {}
  ) {
    this.camera = camera;

    this.cruiseSpeed = options.cruiseSpeed ?? 4.6; // Forward-dominant graceful bird glide speed
    this.wanderDistance = options.wanderDistance ?? 11.0;
    this.wanderRadius = options.wanderRadius ?? 1.6;
    this.wanderJitterRate = options.wanderJitterRate ?? 0.25;
    this.lookAheadTime = options.lookAheadTime ?? 2.5; // 2.5s lookahead
    this.minClearance = options.minClearance ?? 3.0; // >= 3.0m safety clearance
    this.cruiseClearance = options.cruiseClearance ?? 7.5;
    this.maxRoll = options.maxRoll ?? 0; // Horizon locked (roll = 0)
    this.rollFactor = options.rollFactor ?? 0;

    const deg85Rad = (85 * Math.PI) / 180;
    this.minPitch = options.minPitch ?? -deg85Rad;
    this.maxPitch = options.maxPitch ?? deg85Rad;
    this.maxAltitudeOffset = options.maxAltitudeOffset ?? 180.0;
    this.lookReturnDelay = options.lookReturnDelay ?? 7.0;
    this.lookReturnRate = options.lookReturnRate ?? 0.35;

    this.syncFromCamera();
  }

  private getEffectiveCruiseSpeed(): number {
    const base = this.cinematicMode ? this.cruiseSpeed * 0.55 : this.cruiseSpeed;
    return base * this.speedScale;
  }

  public setSpeedScale(scale: number): void {
    if (!Number.isFinite(scale)) return;
    this.speedScale = Math.max(0.25, Math.min(3.0, scale));
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    const targetSpeed = this.getEffectiveCruiseSpeed();
    if (speed > 0.001) {
      this.velocity.x = (this.velocity.x / speed) * targetSpeed;
      this.velocity.z = (this.velocity.z / speed) * targetSpeed;
    }
  }

  public getSpeedScale(): number {
    return this.speedScale;
  }

  public setCinematicMode(enabled: boolean): void {
    if (this.cinematicMode === enabled) return;
    this.cinematicMode = enabled;
    this.cinematicLateralPhase = 0;
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    const targetSpeed = this.getEffectiveCruiseSpeed();
    if (speed > 0.001) {
      this.velocity.x = (this.velocity.x / speed) * targetSpeed;
      this.velocity.z = (this.velocity.z / speed) * targetSpeed;
    }
  }

  public isCinematicMode(): boolean {
    return this.cinematicMode;
  }

  /**
   * Synchronizes controller internal state from current camera position and rotation.
   */
  public syncFromCamera(): void {
    this.camera.rotation.order = 'YXZ';
    this.yaw = this.camera.rotation.y;
    this.pitch = this.camera.rotation.x;
    this.roll = 0;
    this.previousYaw = this.yaw;
    this.tmpEuler.set(this.pitch, this.yaw, 0, 'YXZ');
    this.orientationQuat.setFromEuler(this.tmpEuler);
    this.resetLookOffset();

    // Derive initial horizontal velocity from camera yaw
    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const speed = this.getEffectiveCruiseSpeed();
    this.velocity.set(forwardX * speed, 0, forwardZ * speed);
  }

  public getState(): WanderCameraState {
    return {
      position: this.camera.position.clone(),
      yaw: this.yaw,
      pitch: this.pitch,
      roll: this.roll
    };
  }

  public setState(state: {
    position?: THREE.Vector3;
    yaw?: number;
    pitch?: number;
    roll?: number;
    velocity?: THREE.Vector3;
  }): void {
    if (state.position) this.camera.position.copy(state.position);
    if (state.yaw !== undefined) {
      this.yaw = state.yaw;
      this.previousYaw = state.yaw;
    }
    if (state.pitch !== undefined) this.pitch = state.pitch;
    if (state.roll !== undefined) this.roll = state.roll;

    if (state.velocity) {
      this.velocity.copy(state.velocity);
    } else {
      const forwardX = -Math.sin(this.yaw);
      const forwardZ = -Math.cos(this.yaw);
      const speed = this.getEffectiveCruiseSpeed();
      this.velocity.set(forwardX * speed, 0, forwardZ * speed);
    }

    this.resetLookOffset();
    this.applyCameraOrientation();
  }

  public getLookOffset(): { yaw: number; pitch: number } {
    return { yaw: this.lookYawOffset, pitch: this.lookPitchOffset };
  }

  public resetLookOffset(): void {
    this.lookYawOffset = 0;
    this.lookPitchOffset = 0;
    this.lookIdleTimer = 0;
    this.isUserLooking = false;
  }

  public setUserLooking(looking: boolean): void {
    this.isUserLooking = looking;
    if (looking) {
      this.lookIdleTimer = 0;
    }
  }

  /**
   * Applies an additive 360° free-look offset while gliding in Auto Wander.
   */
  public applyLookDelta(
    deltaX: number,
    deltaY: number,
    sensitivity: number = 0.0045
  ): void {
    if (deltaX === 0 && deltaY === 0) return;
    this.lookYawOffset -= deltaX * sensitivity;
    this.lookPitchOffset -= deltaY * sensitivity;
    this.lookPitchOffset = Math.max(
      this.minPitch,
      Math.min(this.maxPitch, this.lookPitchOffset)
    );
    this.lookIdleTimer = 0;
    this.applyCameraOrientation();
  }

  /**
   * Applies a direct yaw offset increment (e.g., Q/E keys or 360° auto-pan).
   */
  public applyYawDelta(deltaYaw: number): void {
    if (deltaYaw === 0) return;
    this.lookYawOffset += deltaYaw;
    this.lookIdleTimer = 0;
    this.applyCameraOrientation();
  }

  private applyCameraOrientation(): void {
    const effectiveYaw = this.yaw + this.lookYawOffset;
    const effectivePitch = Math.max(
      this.minPitch,
      Math.min(this.maxPitch, this.pitch + this.lookPitchOffset)
    );
    this.camera.rotation.set(effectivePitch, effectiveYaw, this.roll, 'YXZ');
  }

  public getVelocity(): THREE.Vector3 {
    return this.velocity.clone();
  }

  /** Zero-allocation horizontal speed accessor for the 60fps render loop. */
  public getHorizontalSpeed(): number {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  public getYaw(): number {
    return this.yaw;
  }

  public getPitch(): number {
    return this.pitch;
  }

  public getRoll(): number {
    return this.roll;
  }

  public getCurrentPoiIndex(): number {
    return this.currentPoiIndex;
  }

  public setCurrentPoiIndex(index: number): void {
    if (!Number.isFinite(index) || index < 0) return;
    this.currentPoiIndex = Math.floor(index);
    this.poiDwellTimer = 0;
  }

  public getAltitudeOffset(): number {
    return this.altitudeOffset;
  }

  public setAltitudeOffset(offset: number): void {
    const minOffset = -(this.cruiseClearance - this.minClearance);
    this.altitudeOffset = Math.max(minOffset, Math.min(this.maxAltitudeOffset, offset));
  }

  public adjustAltitudeOffset(deltaMeters: number): void {
    this.setAltitudeOffset(this.altitudeOffset + deltaMeters);
  }

  public resetAltitudeOffset(): void {
    this.altitudeOffset = 0;
  }

  /**
   * Updates First-Person Orbit-Figure-8 camera trajectory:
   * - Position: smooth Figure-8 orbit around map center with safe boundary clamping & low-amplitude Y sine wave
   * - Orientation: horizon-locked (roll = 0), forward-dominant slow quaternion slerp with gentle wing-only center glance
   * - Anti-repetition: slow incommensurate phase drift on Y wave, Figure-8 expansion, rotation, and center-glance timing
   */
  public update(deltaTime: number, space?: ISpace): void {
    const dt = Math.min(deltaTime, 0.1);
    if (dt <= 0) return;

    this.totalElapsedTime += dt;

    const effectiveCruiseSpeed = this.getEffectiveCruiseSpeed();
    const posX = this.camera.position.x;
    let posY = this.camera.position.y;
    const posZ = this.camera.position.z;

    // 1. Safe map bounds & center
    let centerX = 0;
    let centerZ = 0;
    let boundRadius = 48;
    if (space?.getWanderBounds) {
      const bounds = space.getWanderBounds();
      centerX = bounds.center ? bounds.center.x : 0;
      centerZ = bounds.center ? bounds.center.z : 0;
      boundRadius = bounds.radius > 0 ? bounds.radius : 48;
    }
    const safeRadius = Math.max(8, boundRadius * 0.86);

    // 2. Advance Orbit-Figure-8 phase & slow incommensurate phase drifts (anti-repetition)
    const angularSpeed = effectiveCruiseSpeed / Math.max(14, safeRadius * 0.9);
    this.orbitPhase += angularSpeed * dt;
    const u = this.orbitPhase;

    const phaseDriftAmp = u * 0.137; // Slowly breathes Figure-8 wing expansion/contraction
    const phaseDriftRot = u * 0.089; // Slowly precesses Figure-8 orientation across the map
    const phaseDriftY = u * 0.173; // Slowly shifts vertical sine wave phase
    const phaseDriftGlance = u * 0.119; // Slowly shifts center-glance timing each loop

    // Figure-8 local coordinates: pinches near center, expands gracefully out to both wings
    const wingAmpX = safeRadius * (0.72 + 0.14 * Math.sin(phaseDriftAmp));
    const wingAmpZ = safeRadius * (0.44 + 0.12 * Math.cos(phaseDriftAmp * 0.83));
    const localX = wingAmpX * Math.sin(u);
    const localZ = wingAmpZ * Math.sin(2 * u + 0.25 * Math.sin(phaseDriftAmp));

    // Rotate Figure-8 slowly over loops so no two passes trace the exact same path
    const cosRot = Math.cos(phaseDriftRot);
    const sinRot = Math.sin(phaseDriftRot);
    const targetX = centerX + (localX * cosRot - localZ * sinRot);
    const targetZ = centerZ + (localX * sinRot + localZ * cosRot);

    // Smoothly steer horizontal velocity toward the Figure-8 trajectory (zero sudden snaps)
    const toTargetX = targetX - posX;
    const toTargetZ = targetZ - posZ;
    const distToTarget = Math.hypot(toTargetX, toTargetZ);

    let vx = this.velocity.x;
    let vz = this.velocity.z;
    if (distToTarget > 0.01) {
      const desiredVx = (toTargetX / distToTarget) * Math.min(effectiveCruiseSpeed, distToTarget * 0.95);
      const desiredVz = (toTargetZ / distToTarget) * Math.min(effectiveCruiseSpeed, distToTarget * 0.95);
      const steerAlpha = 1 - Math.exp(-1.45 * dt);
      vx += (desiredVx - vx) * steerAlpha;
      vz += (desiredVz - vz) * steerAlpha;
    }

    // Clamp horizontal speed smoothly to effectiveCruiseSpeed
    const horizSpeed = Math.hypot(vx, vz);
    if (horizSpeed > effectiveCruiseSpeed && horizSpeed > 0.001) {
      vx = (vx / horizSpeed) * effectiveCruiseSpeed;
      vz = (vz / horizSpeed) * effectiveCruiseSpeed;
    }
    this.velocity.x = vx;
    this.velocity.z = vz;

    // 3. Forward Look-Ahead Terrain Probe & Low-Amplitude Y Sine Wave
    const probeX = posX + vx * this.lookAheadTime;
    const probeZ = posZ + vz * this.lookAheadTime;
    const currentGroundHeight = space?.getGroundHeight ? space.getGroundHeight(posX, posZ) : 0;
    const probeGroundHeight = space?.getGroundHeight ? space.getGroundHeight(probeX, probeZ) : 0;
    const effectiveGroundHeight = Math.max(currentGroundHeight, probeGroundHeight);

    const waveY =
      Math.sin(u * 1.5 + phaseDriftY) * (this.cinematicMode ? 0.9 : 1.25) +
      Math.cos(u * 0.65 + phaseDriftY * 0.7) * 0.4;

    let targetY: number;
    if (space?.freeFloatWorld) {
      const pois = space.getPointsOfInterest?.();
      const activePoi =
        pois && pois.length > 0 ? pois[this.currentPoiIndex % pois.length] : null;
      const baseFloatY = activePoi?.position?.y ?? space.getSpawnPoint?.()?.position?.y ?? posY;
      targetY = baseFloatY + this.altitudeOffset + waveY;
    } else {
      targetY = effectiveGroundHeight + this.cruiseClearance + this.altitudeOffset + waveY;
    }

    const heightDiff = targetY - posY;
    this.velocity.y += heightDiff * 1.8 * dt;
    this.velocity.y *= Math.exp(-2.6 * dt);

    // Quadratic lift safety floor: guarantee clearance >= minSafeClearance (zero ground clipping)
    const minSafeClearance = Math.max(this.minClearance, 1.6);
    const currentClearance = posY - currentGroundHeight;
    if (currentClearance < minSafeClearance) {
      const penetration = minSafeClearance - currentClearance;
      this.velocity.y += (25.0 * penetration * penetration + 15.0 * penetration) * dt;
      if (this.velocity.y < 0) this.velocity.y = 0;
      if (posY < currentGroundHeight + minSafeClearance) {
        posY = currentGroundHeight + minSafeClearance;
      }
    }

    posY += this.velocity.y * dt;
    if (posY < currentGroundHeight + minSafeClearance) {
      posY = currentGroundHeight + minSafeClearance;
    }

    // 4. Advance XZ position & clamp strictly within safe boundary
    let newPosX = posX + vx * dt;
    let newPosZ = posZ + vz * dt;
    const dxCenter = newPosX - centerX;
    const dzCenter = newPosZ - centerZ;
    const distFromCenter = Math.hypot(dxCenter, dzCenter);
    if (distFromCenter > safeRadius) {
      newPosX = centerX + (dxCenter / distFromCenter) * safeRadius;
      newPosZ = centerZ + (dzCenter / distFromCenter) * safeRadius;
    }

    // 5. Horizon-Locked (roll = 0) Forward-Dominant Orientation with Gentle Wing-Only Center Glance
    const activeSpeed = Math.hypot(vx, vz);
    const fwdX = activeSpeed > 0.05 ? vx / activeSpeed : -Math.sin(this.yaw);
    const fwdZ = activeSpeed > 0.05 ? vz / activeSpeed : -Math.cos(this.yaw);
    const fwdY = Math.max(-0.22, Math.min(0.22, (this.velocity.y / Math.max(effectiveCruiseSpeed, 0.5)) * 0.28));

    // Forward look quaternion (horizon locked)
    this.tmpLookTarget.set(fwdX, fwdY, fwdZ);
    this.lookMatrix.lookAt(this.tmpOrigin, this.tmpLookTarget, this.tmpUp);
    this.forwardQuat.setFromRotationMatrix(this.lookMatrix);
    this.targetQuat.copy(this.forwardQuat);

    // Gentle center glance ONLY on expanded wings, smoothly released back to forward
    const normRadius = Math.min(1, distFromCenter / Math.max(1, safeRadius));
    const wingExpansion = Math.max(0, Math.min(1, (normRadius - 0.52) / 0.36));
    const rawGate = 0.5 + 0.5 * Math.sin(u * 2.0 + phaseDriftGlance);
    const smoothGate = rawGate * rawGate * (3 - 2 * rawGate);
    const glanceWeight = wingExpansion * smoothGate * (this.cinematicMode ? 0.3 : 0.24);

    if (glanceWeight > 0.01 && distFromCenter > 2.0) {
      const toCenterX = (centerX - newPosX) / distFromCenter;
      const toCenterZ = (centerZ - newPosZ) / distFromCenter;
      const centerGroundY = space?.getGroundHeight ? space.getGroundHeight(centerX, centerZ) : 0;
      const lookY = Math.max(-0.24, Math.min(0.18, (centerGroundY + 3.5 - posY) / Math.max(6, distFromCenter)));
      this.tmpLookTarget.set(toCenterX, lookY, toCenterZ);
      this.lookMatrix.lookAt(this.tmpOrigin, this.tmpLookTarget, this.tmpUp);
      this.centerQuat.setFromRotationMatrix(this.lookMatrix);
      this.targetQuat.slerp(this.centerQuat, glanceWeight);
    }

    // Slow quaternion slerp for calm, anti-motion-sickness gaze tracking
    const slerpAlpha = 1 - Math.exp(-(this.cinematicMode ? 0.85 : 1.15) * dt);
    this.orientationQuat.slerp(this.targetQuat, slerpAlpha);

    // Extract yaw/pitch and strictly lock roll = 0 (horizon locked)
    this.tmpEuler.setFromQuaternion(this.orientationQuat, 'YXZ');
    this.yaw = this.tmpEuler.y;
    this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.tmpEuler.x));
    this.roll = 0;
    this.previousYaw = this.yaw;

    // 6. Gently decay additive 360° free-look offset only after idle pause
    if (this.isUserLooking) {
      this.lookIdleTimer = 0;
    } else if (this.lookYawOffset !== 0 || this.lookPitchOffset !== 0) {
      this.lookIdleTimer += dt;
      if (this.lookIdleTimer > this.lookReturnDelay) {
        const twoPi = Math.PI * 2;
        this.lookYawOffset =
          (((this.lookYawOffset % twoPi) + 3 * Math.PI) % twoPi) - Math.PI;
        const decay = Math.exp(-this.lookReturnRate * dt);
        this.lookYawOffset *= decay;
        this.lookPitchOffset *= decay;
        if (Math.abs(this.lookYawOffset) < 0.0005) this.lookYawOffset = 0;
        if (Math.abs(this.lookPitchOffset) < 0.0005) this.lookPitchOffset = 0;
      }
    }

    // Apply to camera (with additive 360° user free-look offset)
    this.camera.position.set(newPosX, posY, newPosZ);
    this.applyCameraOrientation();
  }

  public dispose(): void {
    // Reset velocities and states
    this.cinematicMode = false;
    this.cinematicLateralPhase = 0;
    this.altitudeOffset = 0;
    this.velocity.set(0, 0, 0);
    this.resetLookOffset();
  }
}
