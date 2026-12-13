import * as THREE from 'three';
import { getCharacterById } from '../../../shared/data/pixelCharacters';
import { SpiritPlayerState } from '../../../shared/types/multiplayer';

export const DEFAULT_MAX_HERO_AVATARS = 32;
export const DEFAULT_MAX_CROWD_INSTANCES = 1500;

export interface CrowdPartitionResult {
  heroPlayers: SpiritPlayerState[];
  crowdPlayers: SpiritPlayerState[];
}

/**
 * Partitions room players into:
 * - heroPlayers: local player + closest `maxHeroCount` remote players (rendered as full PixelAvatarEntity)
 * - crowdPlayers: all remaining players (rendered in 2 draw calls via InstancedCrowdRenderer so 1,000+
 *   users remain visibly swarming/studying together without hiding anyone via AOI culling).
 */
export function partitionCrowdByDistance(
  players: readonly SpiritPlayerState[],
  localPlayerId: string | null,
  focusX: number,
  focusZ: number,
  maxHeroCount = DEFAULT_MAX_HERO_AVATARS,
  pinnedFriendIds?: ReadonlySet<string>,
): CrowdPartitionResult {
  if (players.length <= maxHeroCount + (localPlayerId ? 1 : 0)) {
    return {
      heroPlayers: players.slice(),
      crowdPlayers: [],
    };
  }

  const heroPlayers: SpiritPlayerState[] = [];
  const pinnedFriends: SpiritPlayerState[] = [];
  const remotes: Array<{ player: SpiritPlayerState; distSq: number }> = [];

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
    const dz = p.pos[2] - focusZ;
    remotes.push({ player: p, distSq: dx * dx + dz * dz });
  }

  // Always keep friends/squadmates in full 3D Hero Tier
  for (let i = 0; i < pinnedFriends.length; i++) {
    heroPlayers.push(pinnedFriends[i]);
  }

  remotes.sort((a, b) => a.distSq - b.distSq);

  const remainingHeroSlots = Math.max(0, maxHeroCount - pinnedFriends.length);
  const crowdPlayers: SpiritPlayerState[] = [];
  for (let i = 0; i < remotes.length; i++) {
    if (i < remainingHeroSlots) {
      heroPlayers.push(remotes[i].player);
    } else {
      crowdPlayers.push(remotes[i].player);
    }
  }

  return { heroPlayers, crowdPlayers };
}

/**
 * Renders up to 1,500+ distant/studying avatars in just 2 WebGL draw calls:
 * 1. InstancedMesh for stylized spirit bodies (colored per character)
 * 2. InstancedMesh for glowing study aura halos (visible on studying users)
 *
 * Uses deterministic per-instance bobbing so 1,000+ users studying together
 * appear lively and swarming at 60 FPS with minimal CPU/GPU cost.
 */
export class InstancedCrowdRenderer {
  private readonly scene: THREE.Scene;
  private readonly maxInstances: number;

  private readonly bodyGeo: THREE.CapsuleGeometry;
  private readonly bodyMat: THREE.MeshLambertMaterial;
  private readonly bodyMesh: THREE.InstancedMesh;

  private readonly auraGeo: THREE.RingGeometry;
  private readonly auraMat: THREE.MeshBasicMaterial;
  private readonly auraMesh: THREE.InstancedMesh;

  private readonly tmpMatrix = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpColor = new THREE.Color();
  private readonly auraRotQuat = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(-Math.PI / 2, 0, 0),
  );

  private activeBodyCount = 0;
  private activeAuraCount = 0;
  private disposed = false;

  constructor(scene: THREE.Scene, maxInstances = DEFAULT_MAX_CROWD_INSTANCES) {
    this.scene = scene;
    this.maxInstances = Math.max(64, maxInstances);

    this.bodyGeo = new THREE.CapsuleGeometry(0.38, 0.72, 4, 8);
    this.bodyMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      emissive: 0x1a1e2e,
      emissiveIntensity: 0.35,
    });
    this.bodyMesh = new THREE.InstancedMesh(this.bodyGeo, this.bodyMat, this.maxInstances);
    this.bodyMesh.count = 0;
    this.bodyMesh.frustumCulled = false;
    this.bodyMesh.castShadow = false;
    this.bodyMesh.receiveShadow = false;
    this.bodyMesh.name = 'InstancedCrowdBodies';

    this.auraGeo = new THREE.RingGeometry(0.45, 0.72, 16);
    this.auraMat = new THREE.MeshBasicMaterial({
      color: 0xffe082,
      transparent: true,
      opacity: 0.72,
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

    for (let i = 0; i < count; i++) {
      const p = crowdPlayers[i];
      const phase = (i * 1.6180339) % (Math.PI * 2);
      const isStudying = Boolean(p.studying);
      const bob = isStudying
        ? Math.sin(tSec * 2.2 + phase) * 0.18
        : Math.abs(Math.sin(tSec * 4.5 + phase)) * (Math.hypot(p.vel[0], p.vel[1]) > 0.2 ? 0.12 : 0.03);

      const baseY =
        isStudying || !groundHeightAt
          ? p.pos[1]
          : Math.max(p.pos[1], groundHeightAt(p.pos[0], p.pos[2]));

      const scaleMult = p.powerUp?.type === 'giant' ? 1.55 : 1.0;

      this.tmpPos.set(p.pos[0], baseY + 0.75 * scaleMult + bob, p.pos[2]);
      this.tmpQuat.identity();
      this.tmpScale.set(scaleMult, scaleMult, scaleMult);
      this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.bodyMesh.setMatrixAt(bodyIdx, this.tmpMatrix);

      const charSpec = getCharacterById(p.characterId);
      this.tmpColor.set(charSpec?.accentColor || '#7dd3fc');
      this.bodyMesh.setColorAt(bodyIdx, this.tmpColor);
      bodyIdx++;

      if (isStudying || p.powerUp?.type === 'aura') {
        const pulse = 1.0 + Math.sin(tSec * 3.1 + phase) * 0.14;
        this.tmpPos.set(p.pos[0], baseY + 0.12 + bob * 0.5, p.pos[2]);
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
    this.auraGeo.dispose();
    this.auraMat.dispose();
  }
}
