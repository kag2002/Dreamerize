import * as THREE from 'three';
import { getCharacterById } from '../../../shared/data/pixelCharacters';
import { SpiritPlayerState } from '../../../shared/types/multiplayer';
import type { PowerMode } from '../power/BatteryPowerManager';

export const DEFAULT_MAX_HERO_AVATARS = 64;
export const DEFAULT_MAX_CROWD_INSTANCES = 1500;
export const DEFAULT_MAX_HERO_DISTANCE_M = 75;

/**
 * Dynamically scales the Full-3D Hero avatar cap based on room crowd size and active power mode:
 * - ultra-eco: 20 heroes
 * - eco: 36 heroes
 * - performance: 80 (<100 players), 72 (100..300), or 64 (>300)
 */
export function computeAdaptiveHeroBudget(
  totalPlayers: number,
  powerMode: PowerMode = 'performance',
  isMobile = false,
): number {
  if (powerMode === 'ultra-eco') return isMobile ? 12 : 20;
  if (powerMode === 'eco') return isMobile ? 18 : 36;
  if (isMobile) {
    if (totalPlayers < 100) return 24;
    return 18;
  }
  if (totalPlayers < 100) return 80;
  if (totalPlayers <= 300) return 72;
  return 64;
}

export interface CrowdPartitionResult {
  heroPlayers: SpiritPlayerState[];
  crowdPlayers: SpiritPlayerState[];
}

/**
 * Partitions room players into:
 * - heroPlayers: local player + pinned friends + closest `maxHeroCount` remote players
 * - crowdPlayers: all remaining players (rendered in 2 draw calls via InstancedCrowdRenderer)
 */
export function partitionCrowdByDistance(
  players: readonly SpiritPlayerState[],
  localPlayerId: string | null,
  focusX: number,
  focusZ: number,
  maxHeroCount = DEFAULT_MAX_HERO_AVATARS,
  pinnedFriendIds?: ReadonlySet<string>,
  maxHeroDistanceM?: number,
  focusY?: number,
): CrowdPartitionResult {
  const maxDistSq =
    typeof maxHeroDistanceM === 'number' && maxHeroDistanceM > 0
      ? maxHeroDistanceM * maxHeroDistanceM
      : Number.POSITIVE_INFINITY;

  if (
    !Number.isFinite(maxDistSq) &&
    players.length <= maxHeroCount + (localPlayerId ? 1 : 0)
  ) {
    return {
      heroPlayers: players.slice(),
      crowdPlayers: [],
    };
  }

  const heroPlayers: SpiritPlayerState[] = [];
  const pinnedFriends: SpiritPlayerState[] = [];
  const remotes: Array<{ player: SpiritPlayerState; distSq: number }> = [];
  const use3D = typeof focusY === 'number' && Number.isFinite(focusY);

  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (localPlayerId && p.id === localPlayerId) {
      heroPlayers.push(p);
      continue;
    }
    if (pinnedFriendIds && (pinnedFriendIds.has(p.id) || pinnedFriendIds.has(p.name))) {
      pinnedFriends.push(p);
      continue;
    }
    const dx = p.pos[0] - focusX;
    const dy = use3D ? p.pos[1] - focusY : 0;
    const dz = p.pos[2] - focusZ;
    remotes.push({ player: p, distSq: dx * dx + dy * dy + dz * dz });
  }

  for (let i = 0; i < pinnedFriends.length; i++) {
    heroPlayers.push(pinnedFriends[i]);
  }

  remotes.sort((a, b) => a.distSq - b.distSq);

  const remainingHeroSlots = Math.max(0, maxHeroCount - pinnedFriends.length);
  const crowdPlayers: SpiritPlayerState[] = [];
  let assignedHeroes = 0;
  for (let i = 0; i < remotes.length; i++) {
    if (assignedHeroes < remainingHeroSlots && remotes[i].distSq <= maxDistSq) {
      heroPlayers.push(remotes[i].player);
      assignedHeroes++;
    } else {
      crowdPlayers.push(remotes[i].player);
    }
  }

  return { heroPlayers, crowdPlayers };
}

/**
 * Generates a soft, luminous Sky-style spirit wisp texture (no blocky capsules):
 * - Outer warm radial aura glow
 * - Cute rounded spirit silhouette (cat-ear / kodama wisp contour)
 * - Two subtle expressive dark eyes so distant crowds look alive and charming
 */
function createSpiritWispTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);

  // 1. Soft outer lantern-like aura halo
  const halo = ctx.createRadialGradient(64, 68, 8, 64, 68, 60);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  halo.addColorStop(0.38, 'rgba(255, 248, 232, 0.45)');
  halo.addColorStop(0.72, 'rgba(255, 236, 200, 0.12)');
  halo.addColorStop(1, 'rgba(255, 236, 200, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // 2. Cute floating spirit silhouette (rounded head + tiny ears + soft tapered body)
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.beginPath();
  ctx.ellipse(64, 72, 22, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tiny ears
  ctx.beginPath();
  ctx.moveTo(46, 56);
  ctx.lineTo(42, 40);
  ctx.lineTo(56, 48);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(82, 56);
  ctx.lineTo(86, 40);
  ctx.lineTo(72, 48);
  ctx.closePath();
  ctx.fill();

  // Subtle cute eyes
  ctx.fillStyle = 'rgba(30, 34, 48, 0.78)';
  ctx.beginPath();
  ctx.arc(56, 66, 2.7, 0, Math.PI * 2);
  ctx.arc(72, 66, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Renders up to 1,500+ distant/studying avatars in just 2 WebGL draw calls:
 * 1. Camera-facing glowing spirit-wisp billboards (Sky-style luminous silhouettes, GPU bobbing)
 * 2. Soft golden study aura rings on the ground
 */
export class InstancedCrowdRenderer {
  private readonly scene: THREE.Scene;
  private readonly maxInstances: number;

  private readonly wispTex: THREE.CanvasTexture | null;
  private readonly bodyGeo: THREE.PlaneGeometry;
  private readonly bodyMat: THREE.MeshBasicMaterial;
  private readonly bodyMesh: THREE.InstancedMesh;

  private readonly auraGeo: THREE.RingGeometry;
  private readonly auraMat: THREE.MeshBasicMaterial;
  private readonly auraMesh: THREE.InstancedMesh;

  private readonly tmpMatrix = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpColor = new THREE.Color();
  private readonly warmTint = new THREE.Color('#fff1d6');
  private readonly auraRotQuat = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(-Math.PI / 2, 0, 0),
  );

  private readonly crowdTimeUniform = { value: 0 };
  private readonly phaseAttr: THREE.InstancedBufferAttribute;
  private readonly studyAttr: THREE.InstancedBufferAttribute;

  private activeBodyCount = 0;
  private activeAuraCount = 0;
  private disposed = false;

  constructor(scene: THREE.Scene, maxInstances = DEFAULT_MAX_CROWD_INSTANCES) {
    this.scene = scene;
    this.maxInstances = Math.max(64, maxInstances);

    this.wispTex = createSpiritWispTexture();
    this.bodyGeo = new THREE.PlaneGeometry(1.45, 1.45);
    this.phaseAttr = new THREE.InstancedBufferAttribute(new Float32Array(this.maxInstances), 1);
    this.studyAttr = new THREE.InstancedBufferAttribute(new Float32Array(this.maxInstances), 1);
    this.bodyGeo.setAttribute('aCrowdPhase', this.phaseAttr);
    this.bodyGeo.setAttribute('aCrowdStudy', this.studyAttr);

    this.bodyMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.wispTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const timeUniform = this.crowdTimeUniform;
    this.bodyMat.onBeforeCompile = (shader) => {
      shader.uniforms.uCrowdTime = timeUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform float uCrowdTime;\nattribute float aCrowdPhase;\nattribute float aCrowdStudy;',
        )
        .replace(
          '#include <project_vertex>',
          `
          // Cylindrical camera-facing billboard + GPU study bobbing (0% CPU)
          float bobAmp = mix(0.05, 0.22, aCrowdStudy);
          float bobSpeed = mix(4.0, 2.1, aCrowdStudy);
          float bobY = sin(uCrowdTime * bobSpeed + aCrowdPhase) * bobAmp;
          vec4 worldCenter = modelMatrix * instanceMatrix * vec4(0.0, bobY, 0.0, 1.0);
          vec4 mvPosition = viewMatrix * worldCenter;
          float sx = length(vec3(instanceMatrix[0].xyz));
          float sy = length(vec3(instanceMatrix[1].xyz));
          mvPosition.xy += position.xy * vec2(sx, sy);
          gl_Position = projectionMatrix * mvPosition;
          `,
        );
    };

    this.bodyMesh = new THREE.InstancedMesh(this.bodyGeo, this.bodyMat, this.maxInstances);
    this.bodyMesh.count = 0;
    this.bodyMesh.frustumCulled = false;
    this.bodyMesh.castShadow = false;
    this.bodyMesh.receiveShadow = false;
    this.bodyMesh.name = 'InstancedCrowdBodies';

    this.auraGeo = new THREE.RingGeometry(0.32, 0.56, 16);
    this.auraMat = new THREE.MeshBasicMaterial({
      color: 0xffe49e,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.auraMesh = new THREE.InstancedMesh(this.auraGeo, this.auraMat, this.maxInstances);
    this.auraMesh.count = 0;
    this.auraMesh.frustumCulled = false;
    this.auraMesh.name = 'InstancedCrowdStudyAuras';

    this.scene.add(this.bodyMesh);
    this.scene.add(this.auraMesh);
  }

  public getRenderedCount(): { bodies: number; auras: number } {
    return { bodies: this.activeBodyCount, auras: this.activeAuraCount };
  }

  /**
   * Zero-CPU per-frame animation tick: advances only the GPU `uCrowdTime` uniform.
   */
  public tickAnimation(nowMs: number): void {
    if (this.disposed) return;
    this.crowdTimeUniform.value = nowMs * 0.001;
  }

  public update(
    crowdPlayers: readonly SpiritPlayerState[],
    nowMs: number,
    groundHeightAt?: (x: number, z: number) => number,
  ): void {
    if (this.disposed) return;

    const count = Math.min(crowdPlayers.length, this.maxInstances);
    let bodyIdx = 0;
    let auraIdx = 0;
    const tSec = nowMs * 0.001;
    this.crowdTimeUniform.value = tSec;

    const phaseArr = this.phaseAttr.array as Float32Array;
    const studyArr = this.studyAttr.array as Float32Array;

    for (let i = 0; i < count; i++) {
      const p = crowdPlayers[i];
      const phase = (i * 1.6180339) % (Math.PI * 2);
      const isStudying = Boolean(p.studying);

      const baseY = groundHeightAt
        ? Math.max(p.pos[1], groundHeightAt(p.pos[0], p.pos[2]))
        : p.pos[1];

      const scaleMult = p.powerUp?.type === 'giant' ? 1.55 : 1.0;

      this.tmpPos.set(p.pos[0], baseY + 1.05 * scaleMult, p.pos[2]);
      this.tmpQuat.identity();
      this.tmpScale.set(scaleMult, scaleMult, scaleMult);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.bodyMesh.setMatrixAt(bodyIdx, this.tmpMatrix);

      phaseArr[bodyIdx] = phase;
      studyArr[bodyIdx] = isStudying ? 1 : 0;

      // Soften vivid character colors with warm lantern light so distant spirits blend harmonically
      const charSpec = getCharacterById(p.characterId);
      this.tmpColor.set(charSpec?.accentColor || '#a5e4ff').lerp(this.warmTint, 0.48);
      this.bodyMesh.setColorAt(bodyIdx, this.tmpColor);
      bodyIdx++;

      if (isStudying || p.powerUp?.type === 'aura') {
        const pulse = 1.0 + Math.sin(tSec * 3.1 + phase) * 0.14;
        this.tmpPos.set(p.pos[0], baseY + 0.1, p.pos[2]);
        this.tmpScale.set(pulse * scaleMult, pulse * scaleMult, 1);
        this.tmpMatrix.compose(this.tmpPos, this.auraRotQuat, this.tmpScale);
        this.auraMesh.setMatrixAt(auraIdx, this.tmpMatrix);
        auraIdx++;
      }
    }

    this.activeBodyCount = bodyIdx;
    this.activeAuraCount = auraIdx;
    this.bodyMesh.count = bodyIdx;
    this.auraMesh.count = auraIdx;

    if (bodyIdx > 0) {
      this.bodyMesh.instanceMatrix.needsUpdate = true;
      this.phaseAttr.needsUpdate = true;
      this.studyAttr.needsUpdate = true;
      if (this.bodyMesh.instanceColor) {
        this.bodyMesh.instanceColor.needsUpdate = true;
      }
    }
    if (auraIdx > 0) {
      this.auraMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.scene.remove(this.bodyMesh);
    this.scene.remove(this.auraMesh);
    this.bodyGeo.dispose();
    this.bodyMat.dispose();
    this.wispTex?.dispose();
    this.auraGeo.dispose();
    this.auraMat.dispose();
  }
}
