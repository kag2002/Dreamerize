import * as THREE from 'three';
import { getLocomotionMountSpec } from '../../../shared/data/locomotionMounts';
import {
  AvatarAnimState,
  InteractionId,
  SpiritPlayerState,
} from '../../../shared/types/multiplayer';
import {
  createInteractionPoseDelta,
  evaluateInteractionChoreography,
  resetInteractionPoseDelta,
} from './interactionChoreography';
import {
  createPixelAvatarTexture,
  isPixelTextureDisposed,
  PixelAnimFrame,
} from './PixelSpriteBakery';
import { loadGuestProgressionSnapshot } from '../../state/localPreferences';
import { RANK_CHANGED_EVENT, RankAuraEffect, type RankChangedDetail } from './RankAuraEffect';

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

export function createSharedShadowGeometry(): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(1.55, 1.05);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function createSharedShadowTexture(): THREE.CanvasTexture {
  return createShadowTexture();
}

export class PixelAvatarEntity {
  public readonly playerId: string;
  public readonly isLocal: boolean;

  private readonly scene: THREE.Scene;
  private readonly assets: SharedAvatarAssets;
  private readonly useInstancedShadow: boolean;

  private readonly rootGroup = new THREE.Group();
  private readonly spriteMesh: THREE.Mesh;
  private readonly spriteMat: THREE.MeshBasicMaterial;
  private readonly studyRimMesh: THREE.Mesh;
  private readonly studyRimMat: THREE.MeshBasicMaterial;
  private readonly shadowMesh: THREE.Mesh | null;
  private readonly shadowMat: THREE.MeshBasicMaterial | null;
  private readonly auraMesh: THREE.Mesh;
  private readonly auraMat: THREE.MeshBasicMaterial;
  private readonly rankAura: RankAuraEffect | null;
  private readonly onRankChangedBound: ((e: Event) => void) | null;

  private state: SpiritPlayerState;
  private roleSwapMode = false;

  private readonly worldPos = new THREE.Vector3();
  private facing: -1 | 1 = 1;
  private animState: AvatarAnimState = 'idle';
  private currentScale = 1.0;
  private targetScale = 1.0;

  private userVisible = true;
  private frustumCulledOut = false;

  // Ground height query cache to avoid 3x redundant terrain lookups per frame per avatar
  private cachedGroundX = Number.NaN;
  private cachedGroundZ = Number.NaN;
  private cachedGroundY = 0;

  // Exposed shadow state for AvatarManager's single InstancedMesh
  public shadowActive = false;
  public shadowX = 0;
  public shadowY = 0;
  public shadowZ = 0;
  public shadowScale = 1;

  private spawnProgress = 0;
  private bounceImpulseTimer = 0;
  private currentFrame: PixelAnimFrame = 'idle0';
  private cachedCharId: SpiritPlayerState['characterId'];
  private cachedLocomotion: SpiritPlayerState['locomotion'];
  private cachedHat: SpiritPlayerState['accessories']['hat'];
  private cachedGlasses: SpiritPlayerState['accessories']['glasses'];
  private cachedHeld: SpiritPlayerState['accessories']['held'];
  private cachedCombinedForm: SpiritPlayerState['combinedForm'];
  private readonly remoteSamples: RemoteSample[] = [];
  private readonly choreo = createInteractionPoseDelta();
  private activeInteractionId: InteractionId | null = null;
  private activeInteractionStartedAt = -1;
  private activeInteractionIsLocal = false;
  private activeInteractionStartMs = 0;
  private localInteractionOverride: {
    id: InteractionId;
    startedAt: number;
    expiresAt: number;
  } | null = null;
  private disposed = false;

  constructor(
    scene: THREE.Scene,
    initialState: SpiritPlayerState,
    isLocal: boolean,
    roleSwapMode = false,
    useInstancedShadow = false
  ) {
    this.scene = scene;
    this.playerId = initialState.id;
    this.isLocal = isLocal;
    this.state = initialState;
    this.roleSwapMode = roleSwapMode;
    this.useInstancedShadow = useInstancedShadow;

    this.assets = acquireSharedAssets();

    this.worldPos.set(initialState.pos[0], initialState.pos[1], initialState.pos[2]);
    this.facing = initialState.facing;
    this.animState = initialState.animState;
    this.targetScale = this.computeTargetScale();
    this.currentScale = this.targetScale;

    this.cachedCharId = initialState.characterId;
    this.cachedLocomotion = initialState.locomotion;
    this.cachedHat = initialState.accessories.hat;
    this.cachedGlasses = initialState.accessories.glasses;
    this.cachedHeld = initialState.accessories.held;
    this.cachedCombinedForm = initialState.combinedForm;

    const tex = this.resolveFrameTexture('idle0');
    this.spriteMat = new THREE.MeshBasicMaterial({
      map: tex,
      alphaTest: 0.45,
      transparent: true,
      side: THREE.DoubleSide,
    });
    this.spriteMesh = new THREE.Mesh(this.assets.spriteGeo, this.spriteMat);
    this.spriteMesh.frustumCulled = false;

    // Silhouette-hugging additive rim glow for studying power-up (SSJ God / SSJ2 style)
    this.studyRimMat = new THREE.MeshBasicMaterial({
      map: tex,
      color: 0xfde047,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.studyRimMesh = new THREE.Mesh(this.assets.spriteGeo, this.studyRimMat);
    this.studyRimMesh.position.set(0, -0.02, -0.04);
    this.studyRimMesh.visible = false;
    this.studyRimMesh.frustumCulled = false;
    this.spriteMesh.add(this.studyRimMesh);

    if (!useInstancedShadow) {
      this.shadowMat = new THREE.MeshBasicMaterial({
        map: this.assets.shadowTex,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      });
      this.shadowMesh = new THREE.Mesh(this.assets.shadowGeo, this.shadowMat);
      this.shadowMesh.frustumCulled = false;
    } else {
      this.shadowMat = null;
      this.shadowMesh = null;
    }

    this.auraMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.auraMesh = new THREE.Mesh(this.assets.auraGeo, this.auraMat);
    this.auraMesh.visible = initialState.powerUp?.type === 'aura';
    this.auraMesh.frustumCulled = false;

    this.rootGroup.name = `PixelAvatar_${this.playerId}`;
    this.rootGroup.add(this.spriteMesh);

    this.scene.add(this.rootGroup);
    if (this.shadowMesh) {
      this.scene.add(this.shadowMesh);
    }
    this.scene.add(this.auraMesh);

    if (isLocal) {
      const initialTier = loadGuestProgressionSnapshot('vi').state.rankTier;
      this.rankAura = new RankAuraEffect(initialTier);
      this.scene.add(this.rankAura.group);
      this.onRankChangedBound = (e: Event) => {
        const detail = (e as CustomEvent<RankChangedDetail>).detail;
        if (detail?.rankTier && this.rankAura) {
          this.rankAura.setRankTier(detail.rankTier);
        }
      };
      if (typeof window !== 'undefined') {
        window.addEventListener(RANK_CHANGED_EVENT, this.onRankChangedBound);
      }
    } else {
      this.rankAura = null;
      this.onRankChangedBound = null;
    }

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
    const prevCharId = this.state.characterId;
    const prevLocomotion = this.state.locomotion;
    this.state = nextState;
    this.roleSwapMode = roleSwapMode;
    this.targetScale = this.computeTargetScale();

    if (
      nextState.characterId !== prevCharId ||
      nextState.locomotion !== prevLocomotion ||
      ((nextState.animState === 'action' || nextState.animState === 'boop') &&
        prevAnim !== nextState.animState)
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
    this.userVisible = visible;
    const effective = this.userVisible && !this.frustumCulledOut;
    this.rootGroup.visible = effective;
    if (this.shadowMesh) {
      this.shadowMesh.visible = effective;
    }
    if (!effective) {
      this.auraMesh.visible = false;
      this.shadowActive = false;
    }
  }

  public setCulled(culled: boolean): void {
    if (this.frustumCulledOut === culled) return;
    this.frustumCulledOut = culled;
    const effective = this.userVisible && !this.frustumCulledOut;
    this.rootGroup.visible = effective;
    if (this.shadowMesh) {
      this.shadowMesh.visible = effective;
    }
    if (!effective) {
      this.auraMesh.visible = false;
      this.shadowActive = false;
    }
  }

  public getCachedGroundY(): number {
    return this.cachedGroundY;
  }

  private resolveGroundY(
    x: number,
    z: number,
    getGroundHeight: (x: number, z: number) => number
  ): number {
    const dx = x - this.cachedGroundX;
    const dz = z - this.cachedGroundZ;
    if (dx * dx + dz * dz < 0.04) {
      return this.cachedGroundY;
    }
    const gy = getGroundHeight(x, z);
    if (Number.isFinite(gy)) {
      this.cachedGroundX = x;
      this.cachedGroundZ = z;
      this.cachedGroundY = gy;
      return gy;
    }
    return this.cachedGroundY;
  }

  public updateRemotePositionOnly(
    nowMs: number,
    getGroundHeight: (x: number, z: number) => number
  ): void {
    if (this.disposed || this.isLocal) return;
    this.sampleRemotePose(nowMs, getGroundHeight);
  }

  public triggerBounceImpulse(): void {
    this.bounceImpulseTimer = 0.36;
  }

  /**
   * Starts an immediate local interaction choreography override so local triggers
   * begin at progress=0 with zero network roundtrip lag.
   */
  public startLocalInteraction(
    interactionId: InteractionId,
    durationMs: number,
    nowMs = performance.now()
  ): void {
    this.localInteractionOverride = {
      id: interactionId,
      startedAt: nowMs,
      expiresAt: nowMs + Math.max(400, durationMs),
    };
    this.activeInteractionId = interactionId;
    this.activeInteractionStartedAt = nowMs;
    this.activeInteractionIsLocal = true;
    this.activeInteractionStartMs = nowMs;
  }

  public getActiveInteractionId(nowMs = performance.now()): InteractionId | null {
    if (this.localInteractionOverride && nowMs < this.localInteractionOverride.expiresAt) {
      return this.localInteractionOverride.id;
    }
    return this.state.activeInteraction?.id ?? null;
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
      const gy = this.resolveGroundY(s.x, s.z, getGroundHeight);
      const safeY = Number.isFinite(gy) ? Math.max(gy, s.y) : s.y;
      this.worldPos.set(s.x, safeY, s.z);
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
      const gy = this.resolveGroundY(nextX, nextZ, getGroundHeight);
      if (lastIdx > 0 && extraSec > 0) {
        const prev = samples[lastIdx - 1];
        const dtSample = Math.max(0.016, (s.time - prev.time) / 1000);
        const estVy = THREE.MathUtils.clamp((s.y - prev.y) / dtSample, -14, 14);
        if (Math.abs(estVy) > 0.05) {
          nextY = s.y + estVy * extraSec;
        }
      }
      if (Number.isFinite(gy) && nextY < gy) {
        nextY = gy;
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
        const nextX = THREE.MathUtils.lerp(a.x, b.x, t);
        const nextZ = THREE.MathUtils.lerp(a.z, b.z, t);
        const lerpedY = THREE.MathUtils.lerp(a.y, b.y, t);
        const gy = this.resolveGroundY(nextX, nextZ, getGroundHeight);
        this.worldPos.set(nextX, Number.isFinite(gy) ? Math.max(gy, lerpedY) : lerpedY, nextZ);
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
    nowMs = performance.now(),
    nowWallMs?: number
  ): void {
    if (this.disposed) return;
    if (this.rootGroup.parent !== this.scene) {
      this.scene.add(this.rootGroup);
    }
    if (this.shadowMesh && this.shadowMesh.parent !== this.scene) {
      this.scene.add(this.shadowMesh);
    }
    if (this.auraMesh.parent !== this.scene) {
      this.scene.add(this.auraMesh);
    }
    if (this.rankAura && this.rankAura.group.parent !== this.scene) {
      this.scene.add(this.rankAura.group);
    }
    if (!Number.isFinite(this.worldPos.x) || !Number.isFinite(this.worldPos.y) || !Number.isFinite(this.worldPos.z)) {
      this.worldPos.set(0, 0, 0);
    }
    const dt = Math.min(Math.max(deltaTime, 0), 0.1);

    if (!this.isLocal && !this.state.studying) {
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
      p >= 1 ? 1 : Math.max(0.05, 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2));

    // Squash & stretch + per-interaction choreography state
    let squashX = 1.0;
    let stretchY = 1.0;
    let hopY = 0;
    let extraOffsetX = 0;
    let extraOffsetZ = 0;
    let extraTiltZ = 0;
    let extraTiltX = 0;
    let spinSign: -1 | 1 = 1;
    let pivotCenter = false;

    if (this.bounceImpulseTimer > 0) {
      this.bounceImpulseTimer = Math.max(0, this.bounceImpulseTimer - dt);
      const impulse = Math.sin((this.bounceImpulseTimer / 0.36) * Math.PI);
      stretchY += 0.24 * impulse;
      squashX -= 0.16 * impulse;
    }

    if (this.localInteractionOverride && nowMs >= this.localInteractionOverride.expiresAt) {
      this.localInteractionOverride = null;
    }

    const activeInteraction =
      this.localInteractionOverride ?? this.state.activeInteraction;
    let hasInteractionChoreo = false;

    if (activeInteraction) {
      const isLocalInter = this.localInteractionOverride !== null;
      if (
        activeInteraction.id !== this.activeInteractionId ||
        activeInteraction.startedAt !== this.activeInteractionStartedAt ||
        isLocalInter !== this.activeInteractionIsLocal
      ) {
        this.activeInteractionId = activeInteraction.id;
        this.activeInteractionStartedAt = activeInteraction.startedAt;
        this.activeInteractionIsLocal = isLocalInter;
        this.activeInteractionStartMs = nowMs;
      }

      const span = Math.max(1, activeInteraction.expiresAt - activeInteraction.startedAt);
      const elapsedMs = Math.max(0, nowMs - this.activeInteractionStartMs);
      const progress = THREE.MathUtils.clamp(elapsedMs / span, 0, 1);

      resetInteractionPoseDelta(this.choreo);
      evaluateInteractionChoreography(activeInteraction.id, progress, elapsedMs / 1000, this.choreo);
      hasInteractionChoreo = true;

      extraOffsetX = this.choreo.offsetX;
      extraOffsetZ = this.choreo.offsetZ;
      hopY += this.choreo.offsetY;
      squashX *= this.choreo.squashX;
      stretchY *= this.choreo.stretchY;
      extraTiltZ += this.choreo.tiltZ;
      extraTiltX += this.choreo.tiltX;
      spinSign = this.choreo.spinSign;
      pivotCenter = this.choreo.pivotCenter;
    } else if (this.activeInteractionId !== null) {
      this.activeInteractionId = null;
      this.activeInteractionStartedAt = -1;
      this.activeInteractionIsLocal = false;
    }

    let nextFrame: PixelAnimFrame;
    if (hasInteractionChoreo) {
      const stepPhase = Math.floor(elapsedTime * this.choreo.frameRateHz);
      if (this.choreo.frameMode === 'calm') {
        nextFrame = stepPhase % 2 === 0 ? 'idle0' : 'idle1';
      } else if (this.choreo.frameMode === 'dance') {
        const mod = stepPhase % 4;
        nextFrame = mod === 0 ? 'walk0' : mod === 1 ? 'action0' : mod === 2 ? 'walk1' : 'action1';
      } else if (this.choreo.frameMode === 'hop') {
        nextFrame = this.choreo.offsetY > 0.25 ? 'action1' : stepPhase % 2 === 0 ? 'walk0' : 'action0';
      } else if (this.choreo.frameMode === 'pose') {
        nextFrame = stepPhase % 2 === 0 ? 'action0' : 'action1';
      } else {
        nextFrame = stepPhase % 2 === 0 ? 'action0' : 'action1';
      }
    } else if (this.animState === 'action' || this.animState === 'boop' || this.animState === 'contagion') {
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

    // Refresh sprite texture ONLY when frame, appearance, or disposed WebGL texture changes (0 allocs on steady frames)
    const st = this.state;
    const acc = st.accessories;
    const appearanceChanged =
      st.characterId !== this.cachedCharId ||
      st.locomotion !== this.cachedLocomotion ||
      acc.hat !== this.cachedHat ||
      acc.glasses !== this.cachedGlasses ||
      acc.held !== this.cachedHeld ||
      st.combinedForm !== this.cachedCombinedForm;
    if (
      appearanceChanged ||
      this.currentFrame !== nextFrame ||
      isPixelTextureDisposed(this.spriteMat.map)
    ) {
      const targetTex = this.resolveFrameTexture(nextFrame);
      this.cachedCharId = st.characterId;
      this.cachedLocomotion = st.locomotion;
      this.cachedHat = acc.hat;
      this.cachedGlasses = acc.glasses;
      this.cachedHeld = acc.held;
      this.cachedCombinedForm = st.combinedForm;
      this.currentFrame = nextFrame;
      if (this.spriteMat.map !== targetTex || isPixelTextureDisposed(this.spriteMat.map)) {
        const hadMap = this.spriteMat.map !== null;
        this.spriteMat.map = targetTex;
        if (!hadMap) this.spriteMat.needsUpdate = true;
        const hadRimMap = this.studyRimMat.map !== null;
        this.studyRimMat.map = targetTex;
        if (!hadRimMap) this.studyRimMat.needsUpdate = true;
      }
    }

    // Ground & altitude tracking for aerial bob/tilt and grounded contact shadow
    const gy = this.resolveGroundY(this.worldPos.x, this.worldPos.z, getGroundHeight);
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

    // Progressive study power-up: rim glow (SSJ God) -> intensifying Ki vibration & electric shift (SSJ2)
    let studyVibX = 0;
    let studyVibY = 0;
    if (this.state.studying && this.rootGroup.visible) {
      const studySec = this.state.studyingSince
        ? Math.max(0, ((nowWallMs ?? Date.now()) - this.state.studyingSince) / 1000)
        : 0;
      const charge01 = THREE.MathUtils.clamp(studySec / 90, 0, 1);
      const pulseFreq = 4.5 + charge01 * 18.0;
      const pulseWave = 0.5 + 0.5 * Math.sin(elapsedTime * pulseFreq);

      // Escalating vibration frequency & amplitude as study duration grows
      const vibFreq = 16 + charge01 * 40;
      const vibAmp = 0.008 + charge01 * 0.05;
      studyVibX = Math.sin(elapsedTime * vibFreq) * vibAmp;
      studyVibY = Math.cos(elapsedTime * (vibFreq * 1.27)) * vibAmp * 0.72;

      this.studyRimMesh.visible = true;
      const rimScale = 1.15 + charge01 * 0.1 + pulseWave * (0.04 + charge01 * 0.05);
      this.studyRimMesh.scale.set(rimScale, rimScale, 1);
      this.studyRimMat.opacity = 0.42 + charge01 * 0.42 + pulseWave * 0.16;

      if (studySec < 12) {
        // Stage 1: SSJ God crimson-rose / golden awakening rim
        this.studyRimMat.color.setHex(pulseWave > 0.5 ? 0xfb7185 : 0xfbbf24);
      } else if (studySec < 40) {
        // Stage 2: Super Saiyan blazing golden Ki
        this.studyRimMat.color.setHex(pulseWave > 0.4 ? 0xfde047 : 0xfbbf24);
      } else {
        // Stage 3+: Super Saiyan 2 / Ultra electric cyan-white + blazing gold flash
        this.studyRimMat.color.setHex(pulseWave > 0.55 ? 0x7dd3fc : 0xfde047);
      }
    } else {
      this.studyRimMesh.visible = false;
    }

    // Position root group & billboard around Y axis toward camera
    this.rootGroup.position.set(
      this.worldPos.x + studyVibX,
      this.worldPos.y + hopY + studyVibY,
      this.worldPos.z
    );
    const dx = camera.position.x - this.worldPos.x;
    const dz = camera.position.z - this.worldPos.z;
    this.rootGroup.rotation.set(0, Math.atan2(dx, dz), 0);

    const rollZ = aerialTilt + extraTiltZ * this.facing;
    const scaleY = this.currentScale * stretchY * popScale;
    let pivotOffsetX = 0;
    let pivotOffsetY = 0;
    if (pivotCenter) {
      const halfH = 1.15 * scaleY;
      pivotOffsetX = halfH * Math.sin(rollZ);
      pivotOffsetY = halfH * (1 - Math.cos(rollZ));
    }

    this.spriteMesh.position.set(
      extraOffsetX * this.facing + pivotOffsetX,
      pivotOffsetY,
      extraOffsetZ
    );
    this.spriteMesh.rotation.set(extraTiltX, 0, rollZ, 'YXZ');
    this.spriteMesh.scale.set(
      this.facing * spinSign * this.currentScale * squashX * popScale,
      scaleY,
      1
    );

    // Contact shadow always grounded at groundY + 0.04, scaled smoothly by altitude + visual hop
    if (this.rootGroup.visible) {
      const baseScale = this.currentScale;
      const visualAlt = Math.max(0, altitude + hopY);
      const shadowScale = THREE.MathUtils.clamp(1.0 - visualAlt * 0.04, 0.32, 1.08) * baseScale;
      if (this.shadowMesh && this.shadowMat) {
        this.shadowMesh.visible = true;
        this.shadowMesh.position.set(this.worldPos.x, groundY + 0.04, this.worldPos.z);
        this.shadowMesh.scale.setScalar(shadowScale);
        this.shadowMat.opacity = THREE.MathUtils.clamp(0.36 - visualAlt * 0.014, 0.08, 0.38);
      } else if (this.useInstancedShadow) {
        this.shadowActive = true;
        this.shadowX = this.worldPos.x;
        this.shadowY = groundY + 0.04;
        this.shadowZ = this.worldPos.z;
        this.shadowScale = shadowScale;
      }

      // Aura power-up glow ring
      const hasAura = this.state.powerUp?.type === 'aura';
      this.auraMesh.visible = hasAura;
      if (hasAura) {
        const pulse = 1.0 + 0.15 * Math.sin(elapsedTime * 5.5);
        this.auraMesh.position.set(this.worldPos.x, groundY + 0.05, this.worldPos.z);
        this.auraMesh.scale.setScalar(this.currentScale * pulse);
        this.auraMat.opacity = 0.55 + 0.25 * Math.sin(elapsedTime * 5.5);
      }

      if (this.rankAura) {
        this.rankAura.update(this.worldPos.x, groundY, this.worldPos.z, elapsedTime, this.rootGroup.visible);
      }
    } else {
      this.shadowActive = false;
      if (this.rankAura) {
        this.rankAura.update(this.worldPos.x, 0, this.worldPos.z, elapsedTime, false);
      }
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.scene.remove(this.rootGroup);
    if (this.shadowMesh) {
      this.scene.remove(this.shadowMesh);
    }
    this.scene.remove(this.auraMesh);
    if (this.onRankChangedBound && typeof window !== 'undefined') {
      window.removeEventListener(RANK_CHANGED_EVENT, this.onRankChangedBound);
    }
    this.rankAura?.dispose();
    this.spriteMat.dispose();
    this.studyRimMat.dispose();
    this.shadowMat?.dispose();
    this.auraMat.dispose();
    releaseSharedAssets();
  }
}
