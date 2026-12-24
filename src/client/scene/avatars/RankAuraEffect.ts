import * as THREE from 'three';
import { RANK_TIER_MAP } from '../../../shared/progression/ranks';
import type { RankTierId } from '../../../shared/progression/types';

export const RANK_CHANGED_EVENT = 'dreamerize:rank-changed';

export interface RankChangedDetail {
  rankTier: RankTierId;
  activeTitleId?: string;
}

export function emitRankChanged(detail: RankChangedDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<RankChangedDetail>(RANK_CHANGED_EVENT, { detail }));
}

const TIER_SPARKLE_COUNTS: Readonly<Record<RankTierId, number>> = {
  mist: 0,
  celadon: 2,
  jade: 4,
  amber: 6,
  lapis: 8,
  celestial: 10,
};

let sharedRingGeo: THREE.PlaneGeometry | null = null;
let sharedRingTex: THREE.CanvasTexture | null = null;
let sharedSparkTex: THREE.CanvasTexture | null = null;
let sharedRefCount = 0;

function createPixelRingTexture(): THREE.CanvasTexture {
  const size = 64;
  if (typeof document === 'undefined') {
    return new THREE.CanvasTexture({} as HTMLCanvasElement);
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const half = size / 2;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x + 0.5 - half;
        const dy = y + 0.5 - half;
        const dist = Math.sqrt(dx * dx + dy * dy);
        // Outer dashed pixel ring
        if (dist >= 24.5 && dist <= 28.5) {
          const angle = Math.atan2(dy, dx);
          const notch = Math.sin(angle * 8);
          if (notch > -0.35) {
            ctx.fillStyle = notch > 0.55 ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.68)';
            ctx.fillRect(x, y, 1, 1);
          }
        } else if (dist >= 19.5 && dist <= 21.2) {
          // Subtle inner pixel ring
          ctx.fillStyle = 'rgba(255,255,255,0.42)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createPixelSparkTexture(): THREE.CanvasTexture {
  const size = 8;
  if (typeof document === 'undefined') {
    return new THREE.CanvasTexture({} as HTMLCanvasElement);
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    // Crisp 4-point pixel diamond star
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(3, 1, 2, 6);
    ctx.fillRect(1, 3, 6, 2);
    ctx.fillStyle = 'rgba(255,255,255,1)';
    ctx.fillRect(3, 2, 2, 4);
    ctx.fillRect(2, 3, 4, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function acquireShared(): void {
  if (sharedRefCount === 0) {
    sharedRingGeo = new THREE.PlaneGeometry(2.35, 2.35);
    sharedRingGeo.rotateX(-Math.PI / 2);
    sharedRingTex = createPixelRingTexture();
    sharedSparkTex = createPixelSparkTexture();
  }
  sharedRefCount++;
}

function releaseShared(): void {
  sharedRefCount = Math.max(0, sharedRefCount - 1);
  if (sharedRefCount === 0) {
    sharedRingGeo?.dispose();
    sharedRingTex?.dispose();
    sharedSparkTex?.dispose();
    sharedRingGeo = null;
    sharedRingTex = null;
    sharedSparkTex = null;
  }
}

/**
 * Lightweight pixel-art rank aura rendered under a multiplayer avatar:
 * - Rotating pixelated ground ring tinted by the player's RankTierId
 * - Single-draw-call orbiting pixel diamond motes for celadon and above
 */
export class RankAuraEffect {
  public readonly group = new THREE.Group();
  private readonly ringMesh: THREE.Mesh;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly sparkGeo: THREE.BufferGeometry;
  private readonly sparkMat: THREE.PointsMaterial;
  private readonly sparkPoints: THREE.Points;
  private readonly sparkPositions: Float32Array;
  private readonly maxSparks = 10;
  private tier: RankTierId;
  private activeSparkCount: number;
  private disposed = false;

  constructor(initialTier: RankTierId = 'mist') {
    acquireShared();
    this.tier = initialTier;
    this.activeSparkCount = TIER_SPARKLE_COUNTS[initialTier];

    const tierDef = RANK_TIER_MAP[initialTier];
    this.ringMat = new THREE.MeshBasicMaterial({
      map: sharedRingTex ?? undefined,
      color: new THREE.Color(tierDef.accentHex),
      transparent: true,
      opacity: initialTier === 'mist' ? 0.32 : 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.ringMesh = new THREE.Mesh(
      sharedRingGeo ?? new THREE.PlaneGeometry(2.35, 2.35).rotateX(-Math.PI / 2),
      this.ringMat
    );
    this.ringMesh.frustumCulled = false;

    this.sparkPositions = new Float32Array(this.maxSparks * 3);
    this.sparkGeo = new THREE.BufferGeometry();
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    this.sparkGeo.setDrawRange(0, this.activeSparkCount);

    this.sparkMat = new THREE.PointsMaterial({
      map: sharedSparkTex ?? undefined,
      color: new THREE.Color(tierDef.accentHex),
      size: 0.28,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.sparkPoints = new THREE.Points(this.sparkGeo, this.sparkMat);
    this.sparkPoints.frustumCulled = false;
    this.sparkPoints.visible = this.activeSparkCount > 0;

    this.group.name = 'AvatarRankAura';
    this.group.add(this.ringMesh);
    this.group.add(this.sparkPoints);
  }

  public setRankTier(tier: RankTierId): void {
    if (this.disposed || tier === this.tier) return;
    this.tier = tier;
    this.activeSparkCount = TIER_SPARKLE_COUNTS[tier];
    const tierDef = RANK_TIER_MAP[tier];
    this.ringMat.color.set(tierDef.accentHex);
    this.sparkMat.color.set(tierDef.accentHex);
    this.sparkGeo.setDrawRange(0, this.activeSparkCount);
    this.sparkPoints.visible = this.activeSparkCount > 0;
  }

  public update(x: number, groundY: number, z: number, elapsedTime: number, visible: boolean): void {
    if (this.disposed) return;
    this.group.visible = visible;
    if (!visible) return;

    this.group.position.set(x, groundY + 0.04, z);
    const tierIndex = RANK_TIER_MAP[this.tier].index;
    const rotSpeed = 0.28 + tierIndex * 0.1;
    this.ringMesh.rotation.y = elapsedTime * rotSpeed;
    const pulse = 1 + Math.sin(elapsedTime * (1.8 + tierIndex * 0.25)) * 0.045;
    this.ringMesh.scale.setScalar(pulse);
    const baseOpacity = 0.34 + tierIndex * 0.085;
    this.ringMat.opacity = Math.min(0.88, baseOpacity + Math.sin(elapsedTime * 2.2) * 0.09);

    if (this.activeSparkCount > 0) {
      for (let i = 0; i < this.activeSparkCount; i++) {
        const phase = (i / this.activeSparkCount) * Math.PI * 2;
        const angle = elapsedTime * (0.75 + (i % 2) * 0.25) + phase;
        const radius = 0.88 + Math.sin(elapsedTime * 1.4 + i) * 0.14;
        const height = 0.25 + ((elapsedTime * 0.55 + i * 0.37) % 1.65);
        this.sparkPositions[i * 3] = Math.cos(angle) * radius;
        this.sparkPositions[i * 3 + 1] = height;
        this.sparkPositions[i * 3 + 2] = Math.sin(angle) * radius;
      }
      const attr = this.sparkGeo.getAttribute('position') as THREE.BufferAttribute;
      attr.needsUpdate = true;
      this.sparkMat.size = 0.22 + tierIndex * 0.03;
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.group.parent?.remove(this.group);
    this.ringMat.dispose();
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    releaseShared();
  }
}
