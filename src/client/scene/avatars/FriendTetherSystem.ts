import * as THREE from 'three';
import type { SpiritPlayerState } from '../../../shared/types/multiplayer';

export const TETHER_SEGMENTS = 18;
export const TETHER_FAR_LABEL_DIST_M = 18;
export const MAX_SQUAD_TETHERS = 128;
export const MAX_VISIBLE_TETHER_LABELS = 16;

export interface ProjectedTetherLabel {
  friendId: string;
  name: string;
  distanceMeters: number;
  screenX: number;
  screenY: number;
  visible: boolean;
  isStudying: boolean;
}

interface TetherSlot {
  line: THREE.Line;
  geometry: THREE.BufferGeometry;
  positions: Float32Array;
}

/**
 * Renders toggleable glowing curved energy threads connecting the local player
 * to all friends / squadmates in the room so a whole group can walk & find each other.
 *
 * When a friend is farther than `TETHER_FAR_LABEL_DIST_M` (18m), projects a label
 * anchor along the thread so the UI displays their name + distance directly on the line.
 */
export class FriendTetherSystem {
  private readonly scene: THREE.Scene;
  private readonly group = new THREE.Group();
  private readonly material: THREE.LineBasicMaterial;
  private readonly slots: TetherSlot[] = [];
  private readonly tmpMid = new THREE.Vector3();
  private readonly tmpProj = new THREE.Vector3();
  private enabled = false;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'FriendSquadTethers';
    this.material = new THREE.LineBasicMaterial({
      color: 0xffd57e,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.scene.add(this.group);
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    this.group.visible = next;
  }

  public getActiveTetherCount(): number {
    if (!this.enabled) return 0;
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].line.visible) count++;
    }
    return count;
  }

  public update(
    localPos: THREE.Vector3,
    friends: readonly SpiritPlayerState[],
    camera: THREE.Camera,
    viewportWidth: number,
    viewportHeight: number,
    nowMs: number,
  ): ProjectedTetherLabel[] {
    if (this.disposed || !this.enabled) {
      for (let i = 0; i < this.slots.length; i++) {
        this.slots[i].line.visible = false;
      }
      return [];
    }

    const count = Math.min(friends.length, MAX_SQUAD_TETHERS);
    const labels: ProjectedTetherLabel[] = [];
    const tSec = nowMs * 0.002;

    for (let i = 0; i < count; i++) {
      const f = friends[i];
      const slot = this.ensureSlot(i);
      slot.line.visible = true;

      const x0 = localPos.x;
      const y0 = localPos.y + 1.15;
      const z0 = localPos.z;

      const x1 = f.pos[0];
      const y1 = f.pos[1] + 1.15;
      const z1 = f.pos[2];

      const dx = x1 - x0;
      const dy = y1 - y0;
      const dz = z1 - z0;
      const dist = Math.hypot(dx, dy, dz);

      // Gentle upward arc proportional to distance, with subtle breathing wave
      const arcLift = Math.min(14, Math.max(1.2, dist * 0.14)) + Math.sin(tSec + i * 1.1) * 0.25;
      const cx = (x0 + x1) * 0.5;
      const cy = Math.max(y0, y1) + arcLift;
      const cz = (z0 + z1) * 0.5;

      const posArr = slot.positions;
      for (let s = 0; s <= TETHER_SEGMENTS; s++) {
        const u = s / TETHER_SEGMENTS;
        const inv = 1 - u;
        // Quadratic Bezier P(u) = (1-u)^2 P0 + 2(1-u)u C + u^2 P1
        const px = inv * inv * x0 + 2 * inv * u * cx + u * u * x1;
        const py = inv * inv * y0 + 2 * inv * u * cy + u * u * y1;
        const pz = inv * inv * z0 + 2 * inv * u * cz + u * u * z1;
        const base = s * 3;
        posArr[base] = px;
        posArr[base + 1] = py;
        posArr[base + 2] = pz;
      }
      const attr = slot.geometry.getAttribute('position') as THREE.BufferAttribute;
      attr.needsUpdate = true;

      if (dist >= TETHER_FAR_LABEL_DIST_M) {
        // Place the label 35% along the tether toward the friend so it's readable even at 200m+
        const u = 0.35;
        const inv = 1 - u;
        this.tmpMid.set(
          inv * inv * x0 + 2 * inv * u * cx + u * u * x1,
          inv * inv * y0 + 2 * inv * u * cy + u * u * y1,
          inv * inv * z0 + 2 * inv * u * cz + u * u * z1,
        );
        this.tmpProj.copy(this.tmpMid).project(camera);
        const visible = this.tmpProj.z >= -1 && this.tmpProj.z <= 1;
        labels.push({
          friendId: f.id,
          name: f.name,
          distanceMeters: Math.round(dist),
          screenX: (this.tmpProj.x * 0.5 + 0.5) * viewportWidth,
          screenY: (-this.tmpProj.y * 0.5 + 0.5) * viewportHeight,
          visible,
          isStudying: Boolean(f.studying),
        });
      }
    }

    for (let i = count; i < this.slots.length; i++) {
      this.slots[i].line.visible = false;
    }

    if (labels.length > MAX_VISIBLE_TETHER_LABELS) {
      labels.sort((a, b) => a.distanceMeters - b.distanceMeters);
      labels.length = MAX_VISIBLE_TETHER_LABELS;
    }

    return labels;
  }

  private ensureSlot(index: number): TetherSlot {
    while (this.slots.length <= index) {
      const positions = new Float32Array((TETHER_SEGMENTS + 1) * 3);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const line = new THREE.Line(geometry, this.material);
      line.frustumCulled = false;
      this.group.add(line);
      this.slots.push({ line, geometry, positions });
    }
    return this.slots[index];
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].geometry.dispose();
    }
    this.slots.length = 0;
    this.material.dispose();
    this.scene.remove(this.group);
  }
}
