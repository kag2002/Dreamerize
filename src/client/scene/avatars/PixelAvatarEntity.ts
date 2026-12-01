import * as THREE from 'three';
import { getLocomotionMountSpec } from '../../../shared/data/locomotionMounts';
import {
  AvatarAnimState,
  SpiritPlayerState,
} from '../../../shared/types/multiplayer';
import { createPixelAvatarTexture, PixelAnimFrame } from './PixelSpriteBakery';

interface RemoteSample {
  time: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  facing: -1 | 1;
  animState: AvatarAnimState;
}

const INTERP_BUFFER_MS = 100;

interface SharedAvatarAssets {
  spriteGeo: THREE.PlaneGeometry;
  shadowGeo: THREE.PlaneGeometry;
  auraGeo: THREE.RingGeometry;
  shadowTex: THREE.CanvasTexture;
  refCount: number;
}

let sharedAssets: SharedAvatarAssets | null = null;

function createShadowTexture(): THREE.CanvasTexture {
  if (typeof document === 'undefined') {
    return new THREE.CanvasTexture(new Uint8Array([0, 0, 0, 128]) as unknown as HTMLCanvasElement);
  }
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(16, 16, 2, 16, 16, 15);
    grad.addColorStop(0, 'rgba(8, 10, 20, 0.62)');
    grad.addColorStop(0.65, 'rgba(8, 10, 20, 0.28)');
    grad.addColorStop(1, 'rgba(8, 10, 20, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function acquireSharedAssets(): SharedAvatarAssets {
  if (!sharedAssets) {
    const spriteGeo = new THREE.PlaneGeometry(2.3, 2.3);
    spriteGeo.translate(0, 1.15, 0); // Pivot at feet

    const shadowGeo = new THREE.PlaneGeometry(1.55, 1.05);
    shadowGeo.rotateX(-Math.PI / 2);

    const auraGeo = new THREE.RingGeometry(0.95, 1.35, 28);
    auraGeo.rotateX(-Math.PI / 2);

    sharedAssets = {
      spriteGeo,
      shadowGeo,
      auraGeo,
      shadowTex: createShadowTexture(),
      refCount: 0,
    };
  }
  sharedAssets.refCount++;
  return sharedAssets;
}

function releaseSharedAssets(): void {
  if (!sharedAssets) return;
  sharedAssets.refCount--;
  if (sharedAssets.refCount <= 0) {
    sharedAssets.spriteGeo.dispose();
    sharedAssets.shadowGeo.dispose();
    sharedAssets.auraGeo.dispose();
    sharedAssets.shadowTex.dispose();
    sharedAssets = null;
  }
}

export class PixelAvatarEntity {
  public readonly playerId: string;
  public readonly isLocal: boolean;

  private readonly scene: THREE.Scene;
  private readonly assets: SharedAvatarAssets;

  private readonly rootGroup = new THREE.Group();
  private readonly spriteMesh: THREE.Mesh;
  private readonly spriteMat: THREE.MeshBasicMaterial;
  private readonly shadowMesh: THREE.Mesh;
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly auraMesh: THREE.Mesh;
  private readonly auraMat: THREE.MeshBasicMaterial;

  private state: SpiritPlayerState;
  private roleSwapMode = false;

  private readonly worldPos = new THREE.Vector3();
  private facing: -1 | 1 = 1;
  private animState: AvatarAnimState = 'idle';
  private currentScale = 1.0;
  private targetScale = 1.0;

  private spawnProgress = 0;
  private bounceImpulseTimer = 0;
  private currentFrame: PixelAnimFrame = 'idle0';
  private readonly remoteSamples: RemoteSample[] = [];
  private disposed = false;

  constructor(
    scene: THREE.Scene,
    initialState: SpiritPlayerState,
    isLocal: boolean,
    roleSwapMode = false
  ) {
    this.scene = scene;
    this.playerId = initialState.id;
    this.isLocal = isLocal;
    this.state = initialState;
    this.roleSwapMode = roleSwapMode;

    this.assets = acquireSharedAssets();

    this.worldPos.set(initialState.pos[0], initialState.pos[1], initialState.pos[2]);
    this.facing = initialState.facing;
    this.animState = initialState.animState;
    this.targetScale = this.computeTargetScale();
    this.currentScale = this.targetScale;

    const tex = this.resolveFrameTexture('idle0');
    this.spriteMat = new THREE.MeshBasicMaterial({
      map: tex,
      alphaTest: 0.45,
      transparent: true,
      side: THREE.DoubleSide,
    });
    this.spriteMesh = new THREE.Mesh(this.assets.spriteGeo, this.spriteMat);

    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.assets.shadowTex,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.shadowMesh = new THREE.Mesh(this.assets.shadowGeo, this.shadowMat);

    this.auraMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.auraMesh = new THREE.Mesh(this.assets.auraGeo, this.auraMat);
    this.auraMesh.visible = initialState.powerUp?.type === 'aura';

    this.rootGroup.name = `PixelAvatar_${this.playerId}`;
    this.rootGroup.add(this.spriteMesh);

    this.scene.add(this.rootGroup);
    this.scene.add(this.shadowMesh);
    this.scene.add(this.auraMesh);

    if (!isLocal) {
      this.pushRemoteSample(initialState, performance.now());
    }
  }

  private computeTargetScale(): number {
    let scale = 1.0;
    if (this.roleSwapMode) {
      if (this.state.role === 'host') {
        scale *= 0.55;
      } else if (this.state.role === 'intern') {
        scale *= 1.85;
      }
    }
    if (this.state.powerUp?.type === 'giant') {
      scale *= 1.9;
    }
    if (this.state.combinedForm) {
      scale *= 1.15;
    }
    return scale;
  }

  private resolveFrameTexture(frame: PixelAnimFrame): THREE.CanvasTexture {
    return createPixelAvatarTexture({
      characterId: this.state.characterId,
      frame,
      locomotion: this.state.locomotion,
      hat: this.state.accessories.hat,
      glasses: this.state.accessories.glasses,
      held: this.state.accessories.held,
      combinedForm: this.state.combinedForm,
    });
  }

  public syncState(nextState: SpiritPlayerState, roleSwapMode: boolean, nowMs: number): void {
    const prevAnim = this.state.animState;
    this.state = nextState;
    this.roleSwapMode = roleSwapMode;
    this.targetScale = this.computeTargetScale();

    if (
      (nextState.animState === 'action' || nextState.animState === 'boop') &&
      prevAnim !== nextState.animState
    ) {
      this.triggerBounceImpulse();
    }

    if (!this.isLocal) {
      this.pushRemoteSample(nextState, nowMs);
    }
  }

  private pushRemoteSample(state: SpiritPlayerState, nowMs: number): void {
    this.remoteSamples.push({
      time: nowMs,
      x: state.pos[0],
      y: state.pos[1],
      z: state.pos[2],
      vx: state.vel[0],
      vz: state.vel[1],
      facing: state.facing,
      animState: state.animState,
    });
    if (this.remoteSamples.length > 14) {
      this.remoteSamples.splice(0, this.remoteSamples.length - 14);
    }
  }

  /**
   * Direct immediate pose setter for the local player (zero buffer lag & zero tuple allocation).
   */
  public setLocalPoseXYZ(
    x: number,
    y: number,
    z: number,
    facing: -1 | 1,
    animState: AvatarAnimState
  ): void {
    this.worldPos.set(x, y, z);
    this.facing = facing;
    this.animState = animState;
  }

  public setLocalPose(
    pos: [number, number, number],
    facing: -1 | 1,
    animState: AvatarAnimState
  ): void {
    this.setLocalPoseXYZ(pos[0], pos[1], pos[2], facing, animState);
  }

  public setVisible(visible: boolean): void {
    this.rootGroup.visible = visible;
    this.shadowMesh.visible = visible;
    if (!visible) {
      this.auraMesh.visible = false;
    }
  }

  public triggerBounceImpulse(): void {
    this.bounceImpulseTimer = 0.36;
  }

  public getPosition(): THREE.Vector3 {
    return this.worldPos;
  }

  public getCurrentScale(): number {
    return this.currentScale;
  }

  public getPlayerState(): SpiritPlayerState {
    return this.state;
  }

  public getHeadWorldPosition(target: THREE.Vector3): THREE.Vector3 {
    return target.set(
      this.worldPos.x,
      this.worldPos.y + 2.45 * this.currentScale,
      this.worldPos.z
    );
  }

  private sampleRemotePose(
    nowMs: number,
    getGroundHeight: (x: number, z: number) => number
  ): void {
    if (this.remoteSamples.length === 0) return;

    const renderTime = nowMs - INTERP_BUFFER_MS;
    const samples = this.remoteSamples;

    if (renderTime <= samples[0].time) {
      const s = samples[0];
      this.worldPos.set(s.x, s.y, s.z);
      this.facing = s.facing;
      this.animState = s.animState;
      return;
    }

    const lastIdx = samples.length - 1;
    if (renderTime >= samples[lastIdx].time) {
      const s = samples[lastIdx];
      const extraSec = Math.min(0.08, (renderTime - s.time) / 1000);
      const nextX = s.x + s.vx * extraSec;
      const nextZ = s.z + s.vz * extraSec;
      let nextY = s.y;
      if (lastIdx > 0 && extraSec > 0) {
        const prev = samples[lastIdx - 1];
        const dtSample = Math.max(0.016, (s.time - prev.time) / 1000);
        const estVy = THREE.MathUtils.clamp((s.y - prev.y) / dtSample, -14, 14);
        if (Math.abs(estVy) > 0.05) {
          const gy = getGroundHeight(nextX, nextZ);
          const candidateY = s.y + estVy * extraSec;
          nextY = Number.isFinite(gy) ? Math.max(gy, candidateY) : candidateY;
        }
      }
      this.worldPos.set(nextX, nextY, nextZ);
      this.facing = s.facing;
      this.animState = s.animState;
      return;
    }

    for (let i = 0; i < lastIdx; i++) {
      const a = samples[i];
      const b = samples[i + 1];
      if (renderTime >= a.time && renderTime <= b.time) {
        const span = Math.max(1, b.time - a.time);
        const t = (renderTime - a.time) / span;
        this.worldPos.set(
          THREE.MathUtils.lerp(a.x, b.x, t),
          THREE.MathUtils.lerp(a.y, b.y, t),
          THREE.MathUtils.lerp(a.z, b.z, t)
        );
        this.facing = t < 0.5 ? a.facing : b.facing;
        this.animState = t < 0.5 ? a.animState : b.animState;
        return;
      }
    }
  }

  public update(
    deltaTime: number,
    elapsedTime: number,
    camera: THREE.Camera,
    getGroundHeight: (x: number, z: number) => number,
    nowMs = performance.now()
  ): void {
    if (this.disposed) return;
    const dt = Math.min(Math.max(deltaTime, 0), 0.1);

    if (!this.isLocal) {
      this.sampleRemotePose(nowMs, getGroundHeight);
    }

    // Smooth scale damping (for roleSwapMode & giant power-up)
    const scaleDamp = 1 - Math.exp(-10.0 * dt);
    this.currentScale = THREE.MathUtils.lerp(this.currentScale, this.targetScale, scaleDamp);

    // Pop-in animation on first appearance
    if (this.spawnProgress < 1) {
      this.spawnProgress = Math.min(1, this.spawnProgress + dt / 0.36);
    }
    const p = this.spawnProgress;
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const popScale =
      p >= 1 ? 1 : 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);

    // Squash & stretch animation state
    let squashX = 1.0;
    let stretchY = 1.0;
    let hopY = 0;
    let extraTiltZ = 0;
    let spinSign = 1;

    if (this.bounceImpulseTimer > 0) {
      this.bounceImpulseTimer = Math.max(0, this.bounceImpulseTimer - dt);
      const impulse = Math.sin((this.bounceImpulseTimer / 0.36) * Math.PI);
      stretchY += 0.24 * impulse;
      squashX -= 0.16 * impulse;
    }

    const activeInteraction = this.state.activeInteraction;
    if (activeInteraction) {
      const span = Math.max(1, activeInteraction.expiresAt - activeInteraction.startedAt);
      const progress = Math.max(0, Math.min(1, (elapsedTime * 1000) % span / span));
      switch (activeInteraction.id) {
        case 'spin-twirl':
        case 'pedro-spin':
        case 'maxwell-loop':
        case 'uiia-spin':
        case 'corgi-shake': {
          const spinWave = Math.cos(elapsedTime * 16.0);
          spinSign = spinWave >= 0 ? 1 : -1;
          squashX *= Math.max(0.28, Math.abs(spinWave));
          hopY += Math.abs(Math.sin(elapsedTime * 8.0)) * 0.22;
          break;
        }
        case 'backflip': {
          hopY += Math.sin(progress * Math.PI) * 0.95;
          extraTiltZ = -this.facing * progress * Math.PI * 2;
          stretchY *= 1.08;
          break;
        }
        case 'sit-chill':
        case 'tea-zen':
        case 'forest-nap':
        case 'this-is-fine':
        case 'grumpy-nope': {
          stretchY *= 0.78;
          squashX *= 1.14;
          hopY -= 0.12;
          break;
        }
        case 'rocket-launch':
        case 'victory-jump':
        case 'moo-chomp':
        case 'goose-honk':
        case 'marmot-scream':
        case 'red-panda-boo':
        case 'noot-noot':
        case 'slime-bounce': {
          hopY += Math.sin(progress * Math.PI) * 1.45;
          stretchY *= 1.16;
          squashX *= 0.88;
          break;
        }
        case 'zen-meditate':
        case 'ocean-float':
        case 'moon-gaze':
        case 'star-wish':
        case 'aqua-blush': {
          hopY += 0.42 + Math.sin(elapsedTime * 3.2) * 0.14;
          stretchY *= 1.03;
          break;
        }
        case 'bonk-tap': {
          extraTiltZ = this.facing * Math.sin(elapsedTime * 22.0) * 0.22;
          stretchY *= 0.92;
          squashX *= 1.12;
          break;
        }
        default: {
          hopY += Math.abs(Math.sin(elapsedTime * 10.0)) * 0.18;
          extraTiltZ = Math.sin(elapsedTime * 12.0) * 0.08;
          break;
        }
      }
    }

    let nextFrame: PixelAnimFrame;
    if (this.animState === 'action' || this.animState === 'boop' || this.animState === 'contagion') {
      nextFrame = Math.floor(elapsedTime * 7.5) % 2 === 0 ? 'action0' : 'action1';
      hopY = Math.abs(Math.sin(elapsedTime * 12)) * 0.16;
    } else if (this.animState === 'jump') {
      nextFrame = 'action0';
      squashX *= 0.9;
      stretchY *= 1.12;
    } else if (this.animState === 'walk') {
      const phase = elapsedTime * 11.0;
      nextFrame = Math.floor(elapsedTime * 5.5) % 2 === 0 ? 'walk0' : 'walk1';
      hopY = Math.abs(Math.sin(phase)) * 0.14;
      squashX *= 1 + 0.06 * Math.sin(phase * 2);
      stretchY *= 1 - 0.05 * Math.sin(phase * 2);
    } else {
      nextFrame = Math.floor(elapsedTime * 1.8) % 2 === 0 ? 'idle0' : 'idle1';
      stretchY *= 1 + 0.03 * Math.sin(elapsedTime * 3.2);
    }

    // Refresh sprite texture when frame or customization changes
    const targetTex = this.resolveFrameTexture(nextFrame);
    if (this.currentFrame !== nextFrame || this.spriteMat.map !== targetTex) {
      this.currentFrame = nextFrame;
      this.spriteMat.map = targetTex;
      this.spriteMat.needsUpdate = true;
    }

    // Ground & altitude tracking for aerial bob/tilt and grounded contact shadow
    const gy = getGroundHeight(this.worldPos.x, this.worldPos.z);
    const groundY = Number.isFinite(gy) ? gy : this.worldPos.y;
    const altitude = Math.max(0, this.worldPos.y - groundY);
    const mountSpec = getLocomotionMountSpec(this.state.locomotion);

    let aerialTilt = 0;
    if (altitude > 0.35) {
      const aerialWeight = THREE.MathUtils.clamp((altitude - 0.35) / 0.8, 0, 1);
      hopY += aerialWeight * Math.sin(elapsedTime * mountSpec.flightBobFreq) * mountSpec.flightBobAmp;
      aerialTilt =
        aerialWeight *
        (this.facing * mountSpec.flightTiltBase +
          Math.sin(elapsedTime * (mountSpec.flightBobFreq * 0.85)) * mountSpec.flightTiltOsc);
    } else if (
      this.animState === 'walk' &&
      (this.state.locomotion === 'shopping-cart' ||
        this.state.locomotion === 'rocket-wheelchair' ||
        this.state.locomotion === 'wheelchair' ||
        this.state.locomotion === 'skateboard')
    ) {
      extraTiltZ +=
        this.facing * mountSpec.flightTiltBase * 0.35 +
        Math.sin(elapsedTime * mountSpec.flightBobFreq) * 0.03;
    }

    // Position root group & billboard around Y axis toward camera
    this.rootGroup.position.set(this.worldPos.x, this.worldPos.y + hopY, this.worldPos.z);
    const dx = camera.position.x - this.worldPos.x;
    const dz = camera.position.z - this.worldPos.z;
    this.spriteMesh.rotation.set(0, Math.atan2(dx, dz), aerialTilt + extraTiltZ, 'YXZ');
    this.spriteMesh.scale.set(
      this.facing * spinSign * this.currentScale * squashX * popScale,
      this.currentScale * stretchY * popScale,
      1
    );

    // Contact shadow always grounded at groundY + 0.04, scaled smoothly by altitude
    if (this.rootGroup.visible) {
      const baseScale = this.currentScale;
      const shadowScale = THREE.MathUtils.clamp(1.0 - altitude * 0.035, 0.32, 1.0) * baseScale;
      this.shadowMesh.visible = true;
      this.shadowMesh.position.set(this.worldPos.x, groundY + 0.04, this.worldPos.z);
      this.shadowMesh.scale.setScalar(shadowScale);
      this.shadowMat.opacity = THREE.MathUtils.clamp(0.36 - altitude * 0.012, 0.08, 0.36);

      // Aura power-up glow ring
      const hasAura = this.state.powerUp?.type === 'aura';
      this.auraMesh.visible = hasAura;
      if (hasAura) {
        const pulse = 1.0 + 0.15 * Math.sin(elapsedTime * 5.5);
        this.auraMesh.position.set(this.worldPos.x, groundY + 0.05, this.worldPos.z);
        this.auraMesh.scale.setScalar(this.currentScale * pulse);
        this.auraMat.opacity = 0.55 + 0.25 * Math.sin(elapsedTime * 5.5);
      }
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.scene.remove(this.rootGroup);
    this.scene.remove(this.shadowMesh);
    this.scene.remove(this.auraMesh);
    this.spriteMat.dispose();
    this.shadowMat.dispose();
    this.auraMat.dispose();
    releaseSharedAssets();
  }
}
