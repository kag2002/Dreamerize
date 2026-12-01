import * as THREE from 'three';
import {
  ActiveMicroEvent,
  ComboKeywordType,
  FloorSticker,
  LocomotionMode,
  SignatureVfxType,
  VotingZoneState,
} from '../../../shared/types/multiplayer';
import { createMicroEventTexture, createStickerTexture } from './PixelSpriteBakery';
import { ParticleGlyph, VfxEmitterApi } from './vfxTypes';
import { emitMountEquipBurst, emitMountFlightTrail } from './packs/mountVfxPack';
import { triggerVfxBatch1 } from './packs/vfxBatch1';
import { triggerVfxBatch2 } from './packs/vfxBatch2';
import { triggerVfxBatch3 } from './packs/vfxBatch3';
import { triggerVfxBatch4 } from './packs/vfxBatch4';
import { triggerVfxBatch5 } from './packs/vfxBatch5';
import { triggerVfxBatch6 } from './packs/vfxBatch6';
import { triggerVfxBatch7 } from './packs/vfxBatch7';
import { triggerVfxBatch8 } from './packs/vfxBatch8';
import { triggerVfxBatch9 } from './packs/vfxBatch9';

const BONGO_NOTE_COLORS = [0xf43f5e, 0x38bdf8, 0xfde047, 0x4ade80] as const;
const RAINBOW_STAR_COLORS = [0xf43f5e, 0xf97316, 0xfde047, 0x22c55e, 0x38bdf8, 0xa855f7] as const;

interface PooledParticle {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  drag: number;
  age: number;
  ttl: number;
  startScale: number;
  endScale: number;
  spin: number;
  angle: number;
  billboard: boolean;
}

interface PooledRing {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  ttl: number;
  startRadius: number;
  endRadius: number;
  baseOpacity: number;
}

interface StickerMeshEntry {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  material: THREE.MeshBasicMaterial;
  expiresAt: number;
  spawnAge: number;
}

const PARTICLE_POOL_SIZE = 240;
const RING_POOL_SIZE = 24;

function buildTerrainHalfDiscGeometry(
  cx: number,
  cz: number,
  baseGroundY: number,
  radius: number,
  isLeftAgree: boolean,
  getGroundHeight: (x: number, z: number) => number,
  radialSegs = 12,
  angularSegs = 28
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const safeY = (x: number, z: number) => {
    const gy = getGroundHeight(x, z);
    return (Number.isFinite(gy) ? gy : baseGroundY) - baseGroundY + 0.14;
  };

  // Left half = x <= cx (angles from +PI/2 to +3*PI/2 in XZ), Right half = x >= cx (-PI/2 to +PI/2)
  const startAngle = isLeftAgree ? Math.PI * 0.5 : -Math.PI * 0.5;
  const endAngle = isLeftAgree ? Math.PI * 1.5 : Math.PI * 0.5;

  for (let ir = 0; ir <= radialSegs; ir++) {
    const r = (ir / radialSegs) * radius;
    for (let ia = 0; ia <= angularSegs; ia++) {
      const a = THREE.MathUtils.lerp(startAngle, endAngle, ia / angularSegs);
      const dx = Math.cos(a) * r;
      const dz = Math.sin(a) * r;
      positions.push(dx, safeY(cx + dx, cz + dz), dz);
    }
  }

  const stride = angularSegs + 1;
  for (let ir = 0; ir < radialSegs; ir++) {
    for (let ia = 0; ia < angularSegs; ia++) {
      const a = ir * stride + ia;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildTerrainRingGeometry(
  cx: number,
  cz: number,
  baseGroundY: number,
  innerR: number,
  outerR: number,
  getGroundHeight: (x: number, z: number) => number,
  segs = 56
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const safeY = (x: number, z: number) => {
    const gy = getGroundHeight(x, z);
    return (Number.isFinite(gy) ? gy : baseGroundY) - baseGroundY + 0.17;
  };

  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const ix = cosA * innerR;
    const iz = sinA * innerR;
    const ox = cosA * outerR;
    const oz = sinA * outerR;
    positions.push(ix, safeY(cx + ix, cz + iz), iz);
    positions.push(ox, safeY(cx + ox, cz + oz), oz);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildTerrainStripGeometry(
  cx: number,
  cz: number,
  baseGroundY: number,
  halfWidth: number,
  radius: number,
  getGroundHeight: (x: number, z: number) => number,
  zSegs = 28
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const safeY = (x: number, z: number) => {
    const gy = getGroundHeight(x, z);
    return (Number.isFinite(gy) ? gy : baseGroundY) - baseGroundY + 0.18;
  };

  for (let iz = 0; iz <= zSegs; iz++) {
    const dz = THREE.MathUtils.lerp(-radius, radius, iz / zSegs);
    positions.push(-halfWidth, safeY(cx - halfWidth, cz + dz), dz);
    positions.push(halfWidth, safeY(cx + halfWidth, cz + dz), dz);
  }

  for (let iz = 0; iz < zSegs; iz++) {
    const a = iz * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export class PixelVfxSystem implements VfxEmitterApi {
  private readonly scene: THREE.Scene;
  private readonly rootGroup = new THREE.Group();

  private readonly sharedQuadGeo = new THREE.PlaneGeometry(1, 1);
  private readonly sharedRingGeo = new THREE.RingGeometry(0.72, 1.0, 28);

  private readonly glyphTextures = new Map<ParticleGlyph, THREE.CanvasTexture>();
  private readonly particles: PooledParticle[] = [];
  private readonly rings: PooledRing[] = [];
  private readonly stickerMeshes = new Map<string, StickerMeshEntry>();
  private readonly activeStickerIds = new Set<string>();

  // Spatial Voting Floor Arena (terrain-conforming) + Floating 3D Poll Signboard
  private readonly votingGroup = new THREE.Group();
  private readonly votingAgreeMesh: THREE.Mesh;
  private readonly votingDisagreeMesh: THREE.Mesh;
  private readonly votingOutlineMesh: THREE.Mesh;
  private readonly votingDividerMesh: THREE.Mesh;
  private readonly votingSignMesh: THREE.Mesh;
  private readonly votingSignMat: THREE.MeshBasicMaterial;
  private votingSignTex: THREE.CanvasTexture | null = null;
  private readonly votingDisposables: Array<{ dispose: () => void }> = [];
  private lastVotingKey = '';
  private lastVotingSignKey = '';

  // Micro-Event Entity
  private readonly microGroup = new THREE.Group();
  private readonly microSpriteMesh: THREE.Mesh;
  private readonly microSpriteMat: THREE.MeshBasicMaterial;
  private readonly microHaloMesh: THREE.Mesh;
  private readonly microHaloMat: THREE.MeshBasicMaterial;
  private activeMicroKind: ActiveMicroEvent['kind'] | null = null;
  private microGroundY = 0;

  private serverClockOffsetMs = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.rootGroup.name = 'PixelVfxRoot';
    this.scene.add(this.rootGroup);

    this.sharedRingGeo.rotateX(-Math.PI / 2);

    this.initGlyphTextures();
    this.initPools();

    // Build Spatial Voting Floor Arena (Left = Agree Green, Right = Disagree Red)
    const leftGeo = new THREE.BufferGeometry();
    const leftMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.DoubleSide,
    });
    this.votingAgreeMesh = new THREE.Mesh(leftGeo, leftMat);
    this.votingAgreeMesh.renderOrder = 4;

    const rightGeo = new THREE.BufferGeometry();
    const rightMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.DoubleSide,
    });
    this.votingDisagreeMesh = new THREE.Mesh(rightGeo, rightMat);
    this.votingDisagreeMesh.renderOrder = 4;

    const outlineGeo = new THREE.BufferGeometry();
    const outlineMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      side: THREE.DoubleSide,
    });
    this.votingOutlineMesh = new THREE.Mesh(outlineGeo, outlineMat);
    this.votingOutlineMesh.renderOrder = 5;

    const divGeo = new THREE.BufferGeometry();
    const divMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      side: THREE.DoubleSide,
    });
    this.votingDividerMesh = new THREE.Mesh(divGeo, divMat);
    this.votingDividerMesh.renderOrder = 5;

    const signGeo = new THREE.PlaneGeometry(6.8, 2.35);
    this.votingSignMat = new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.votingSignMesh = new THREE.Mesh(signGeo, this.votingSignMat);
    this.votingSignMesh.position.set(0, 3.85, 0);
    this.votingSignMesh.renderOrder = 8;

    this.votingGroup.add(
      this.votingAgreeMesh,
      this.votingDisagreeMesh,
      this.votingOutlineMesh,
      this.votingDividerMesh,
      this.votingSignMesh
    );
    this.votingGroup.visible = false;
    this.rootGroup.add(this.votingGroup);
    this.votingDisposables.push(leftMat, rightMat, outlineMat, divMat, signGeo, this.votingSignMat);

    // Build Micro-Event Entity
    const microGeo = new THREE.PlaneGeometry(1.9, 1.9);
    microGeo.translate(0, 0.95, 0);
    this.microSpriteMat = new THREE.MeshBasicMaterial({
      transparent: true,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
    });
    this.microSpriteMesh = new THREE.Mesh(microGeo, this.microSpriteMat);

    this.microHaloMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.microHaloMesh = new THREE.Mesh(this.sharedRingGeo, this.microHaloMat);
    this.microHaloMesh.position.y = 0.04;
    this.microHaloMesh.scale.setScalar(1.05);

    this.microGroup.add(this.microHaloMesh, this.microSpriteMesh);
    this.microGroup.visible = false;
    this.rootGroup.add(this.microGroup);
    this.votingDisposables.push(microGeo);
  }

  private initGlyphTextures(): void {
    const glyphs: ParticleGlyph[] = [
      'pixel',
      'star',
      'question',
      'note',
      'coin',
      'flame',
      'petal',
      'drop',
      'slash',
      'heart',
      'bubble',
      'spark',
    ];
    for (const g of glyphs) {
      this.glyphTextures.set(g, this.buildGlyphTexture(g));
    }
  }

  private buildGlyphTexture(glyph: ParticleGlyph): THREE.CanvasTexture {
    if (typeof document === 'undefined') {
      return new THREE.CanvasTexture(new Uint8Array([255, 255, 255, 255]) as unknown as HTMLCanvasElement);
    }
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#ffffff';
      if (glyph === 'pixel') {
        ctx.fillRect(3, 3, 10, 10);
      } else if (glyph === 'star') {
        ctx.fillRect(7, 1, 2, 14);
        ctx.fillRect(1, 7, 14, 2);
        ctx.fillRect(4, 4, 8, 8);
      } else if (glyph === 'question') {
        ctx.fillRect(4, 2, 8, 3);
        ctx.fillRect(9, 4, 3, 4);
        ctx.fillRect(6, 7, 4, 3);
        ctx.fillRect(6, 12, 4, 3);
      } else if (glyph === 'note') {
        ctx.fillRect(7, 2, 2, 10);
        ctx.fillRect(9, 2, 4, 3);
        ctx.fillRect(3, 10, 6, 4);
      } else if (glyph === 'coin') {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(4, 2, 8, 12);
        ctx.fillRect(2, 4, 12, 8);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(6, 5, 4, 6);
      } else if (glyph === 'flame') {
        ctx.fillRect(6, 1, 4, 4);
        ctx.fillRect(4, 4, 8, 6);
        ctx.fillRect(3, 7, 10, 6);
        ctx.fillRect(5, 13, 6, 2);
      } else if (glyph === 'petal') {
        ctx.fillRect(4, 3, 8, 5);
        ctx.fillRect(2, 6, 9, 5);
        ctx.fillRect(5, 10, 6, 3);
      } else if (glyph === 'drop') {
        ctx.fillRect(7, 1, 2, 3);
        ctx.fillRect(5, 4, 6, 4);
        ctx.fillRect(4, 8, 8, 5);
        ctx.fillRect(5, 13, 6, 2);
      } else if (glyph === 'slash') {
        ctx.fillRect(1, 11, 4, 3);
        ctx.fillRect(4, 8, 4, 3);
        ctx.fillRect(7, 5, 4, 3);
        ctx.fillRect(10, 2, 5, 3);
      } else if (glyph === 'heart') {
        ctx.fillRect(3, 4, 4, 4);
        ctx.fillRect(9, 4, 4, 4);
        ctx.fillRect(2, 6, 12, 4);
        ctx.fillRect(4, 10, 8, 2);
        ctx.fillRect(6, 12, 4, 2);
      } else if (glyph === 'bubble') {
        ctx.fillRect(5, 2, 6, 2);
        ctx.fillRect(3, 4, 2, 8);
        ctx.fillRect(11, 4, 2, 8);
        ctx.fillRect(5, 12, 6, 2);
        ctx.fillRect(5, 5, 2, 2);
      } else if (glyph === 'spark') {
        ctx.fillRect(7, 1, 2, 14);
        ctx.fillRect(1, 7, 14, 2);
        ctx.fillRect(5, 5, 6, 6);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private initPools(): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.sharedQuadGeo, material);
      mesh.visible = false;
      this.rootGroup.add(mesh);
      this.particles.push({
        mesh,
        material,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 0,
        drag: 0,
        age: 0,
        ttl: 1,
        startScale: 0.4,
        endScale: 0.1,
        spin: 0,
        angle: 0,
        billboard: true,
      });
    }

    for (let i = 0; i < RING_POOL_SIZE; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.sharedRingGeo, material);
      mesh.visible = false;
      this.rootGroup.add(mesh);
      this.rings.push({
        mesh,
        material,
        active: false,
        age: 0,
        ttl: 0.8,
        startRadius: 0.5,
        endRadius: 3.5,
        baseOpacity: 0.85,
      });
    }
  }

  public spawnParticleFlat(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: number,
    glyph: ParticleGlyph,
    gravity: number,
    drag: number,
    ttl: number,
    startScale: number,
    endScale: number,
    spin: number,
    billboard: boolean
  ): void {
    if (this.disposed || this.particles.length === 0) return;
    let slot: PooledParticle | null = null;
    let oldest = this.particles[0];
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) {
        slot = p;
        break;
      }
      if (p.age > oldest.age) {
        oldest = p;
      }
    }
    if (!slot) slot = oldest;

    slot.active = true;
    slot.age = 0;
    slot.ttl = ttl;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.gravity = gravity;
    slot.drag = drag;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.spin = spin;
    slot.angle = 0;
    slot.billboard = billboard;

    slot.material.color.setHex(color);
    const nextMap = this.glyphTextures.get(glyph) ?? null;
    if (slot.material.map !== nextMap) {
      slot.material.map = nextMap;
      slot.material.needsUpdate = true;
    }
    slot.material.opacity = 1;

    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.setScalar(startScale);
    slot.mesh.visible = true;
  }

  public spawnRingFlat(
    x: number,
    y: number,
    z: number,
    color: number,
    ttl: number,
    startRadius: number,
    endRadius: number,
    baseOpacity: number
  ): void {
    if (this.disposed || this.rings.length === 0) return;
    let slot: PooledRing | null = null;
    let oldest = this.rings[0];
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) {
        slot = r;
        break;
      }
      if (r.age > oldest.age) {
        oldest = r;
      }
    }
    if (!slot) slot = oldest;

    slot.active = true;
    slot.age = 0;
    slot.ttl = ttl;
    slot.startRadius = startRadius;
    slot.endRadius = endRadius;
    slot.baseOpacity = baseOpacity;

    slot.material.color.setHex(color);
    slot.material.opacity = baseOpacity;
    slot.mesh.position.set(x, y + 0.08, z);
    slot.mesh.scale.setScalar(startRadius);
    slot.mesh.visible = true;
  }

  private spawnParticle(opts: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    color: number;
    glyph?: ParticleGlyph;
    gravity?: number;
    drag?: number;
    ttl?: number;
    startScale?: number;
    endScale?: number;
    spin?: number;
    billboard?: boolean;
  }): void {
    this.spawnParticleFlat(
      opts.x,
      opts.y,
      opts.z,
      opts.vx,
      opts.vy,
      opts.vz,
      opts.color,
      opts.glyph ?? 'pixel',
      opts.gravity ?? -8.0,
      opts.drag ?? 1.2,
      opts.ttl ?? 0.9,
      opts.startScale ?? 0.45,
      opts.endScale ?? 0.12,
      opts.spin ?? 0,
      opts.billboard ?? true
    );
  }

  private spawnRing(opts: {
    x: number;
    y: number;
    z: number;
    color: number;
    ttl?: number;
    startRadius?: number;
    endRadius?: number;
    baseOpacity?: number;
  }): void {
    this.spawnRingFlat(
      opts.x,
      opts.y,
      opts.z,
      opts.color,
      opts.ttl ?? 0.65,
      opts.startRadius ?? 0.6,
      opts.endRadius ?? 3.8,
      opts.baseOpacity ?? 0.85
    );
  }

  /**
   * Spawns one of the 58 character Signature VFX bursts.
   */
  public triggerSignatureVfx(
    type: SignatureVfxType,
    pos: THREE.Vector3,
    facing: -1 | 1 = 1
  ): void {
    const x = pos.x;
    const y = pos.y + 1.2;
    const z = pos.z;

    if (triggerVfxBatch1(type, x, y, z, pos.y, facing, this)) {
      return;
    }
    if (triggerVfxBatch2(type, x, y, z, pos.y, facing, this)) {
      return;
    }
    if (triggerVfxBatch3(type, x, y, z, pos.y, facing, this)) {
      return;
    }
    if (triggerVfxBatch4(type, x, y, z, pos.y, facing, this)) {
      return;
    }
    if (triggerVfxBatch5(type, x, y, z, pos.y, facing, this)) {
      return;
    }
    if (triggerVfxBatch6(type, x, y, z, pos.y, facing, this)) {
      return;
    }
    if (triggerVfxBatch7(type, x, y, z, pos.y, facing, this)) {
      return;
    }
    if (triggerVfxBatch8(type, x, y, z, pos.y, facing, this)) {
      return;
    }
    if (triggerVfxBatch9(type, x, y, z, pos.y, facing, this)) {
      return;
    }

    switch (type) {
      case 'question': {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          this.spawnParticle({
            x: x + Math.cos(a) * 0.4,
            y: y + 0.9,
            z: z + Math.sin(a) * 0.4,
            vx: Math.cos(a) * 1.4,
            vy: 2.6 + Math.random() * 1.2,
            vz: Math.sin(a) * 1.4,
            color: i % 2 === 0 ? 0xf8fafc : 0x94a3b8,
            glyph: 'question',
            gravity: -1.5,
            ttl: 1.05,
            startScale: 0.55,
            endScale: 0.25,
          });
        }
        break;
      }
      case 'fire_wheelie': {
        this.spawnRing({ x, y: pos.y, z, color: 0xf97316, startRadius: 0.5, endRadius: 3.0, ttl: 0.5 });
        for (let i = 0; i < 14; i++) {
          this.spawnParticle({
            x: x - facing * 0.4,
            y: pos.y + 0.4,
            z,
            vx: -facing * (2.0 + Math.random() * 3.5) + (Math.random() - 0.5) * 1.5,
            vy: 1.8 + Math.random() * 3.0,
            vz: (Math.random() - 0.5) * 2.5,
            color: i % 3 === 0 ? 0xfde047 : i % 2 === 0 ? 0xf97316 : 0xef4444,
            glyph: 'flame',
            gravity: -3.5,
            ttl: 0.65,
            startScale: 0.55,
            endScale: 0.1,
          });
        }
        break;
      }
      case 'knife_rage': {
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          this.spawnParticle({
            x: x + facing * 0.5,
            y,
            z,
            vx: Math.cos(a) * 4.5 + facing * 2.0,
            vy: 1.5 + Math.random() * 2.5,
            vz: Math.sin(a) * 4.5,
            color: i % 2 === 0 ? 0xf8fafc : 0xef4444,
            glyph: 'slash',
            gravity: -2.0,
            ttl: 0.5,
            startScale: 0.65,
            endScale: 0.2,
            spin: 8,
          });
        }
        break;
      }
      case 'tangerine_onsen': {
        this.spawnRing({ x, y: pos.y, z, color: 0x38bdf8, startRadius: 0.7, endRadius: 3.4, ttl: 0.85 });
        for (let i = 0; i < 12; i++) {
          const a = Math.random() * Math.PI * 2;
          this.spawnParticle({
            x: x + Math.cos(a) * 0.9,
            y: pos.y + 0.5,
            z: z + Math.sin(a) * 0.9,
            vx: Math.cos(a) * 0.8,
            vy: 2.2 + Math.random() * 1.8,
            vz: Math.sin(a) * 0.8,
            color: i % 3 === 0 ? 0xf97316 : 0xe0f2fe,
            glyph: i % 3 === 0 ? 'pixel' : 'drop',
            gravity: -0.6,
            ttl: 1.15,
            startScale: 0.45,
            endScale: 0.15,
          });
        }
        break;
      }
      case 'bonk_wave': {
        this.spawnRing({ x, y: pos.y, z, color: 0xfacc15, startRadius: 0.6, endRadius: 5.2, ttl: 0.55 });
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          this.spawnParticle({
            x,
            y: y + 0.2,
            z,
            vx: Math.cos(a) * 5.0,
            vy: 3.2 + Math.random() * 1.5,
            vz: Math.sin(a) * 5.0,
            color: i % 2 === 0 ? 0xfacc15 : 0xf97316,
            glyph: 'star',
            gravity: -10,
            ttl: 0.65,
            startScale: 0.55,
            endScale: 0.1,
          });
        }
        break;
      }
      case 'bongo_notes': {
        for (let i = 0; i < 10; i++) {
          this.spawnParticle({
            x: x + (Math.random() - 0.5) * 1.2,
            y: y + 0.4,
            z: z + (Math.random() - 0.5) * 1.2,
            vx: (Math.random() - 0.5) * 2.2,
            vy: 2.8 + Math.random() * 2.0,
            vz: (Math.random() - 0.5) * 2.2,
            color: BONGO_NOTE_COLORS[i % BONGO_NOTE_COLORS.length],
            glyph: 'note',
            gravity: -1.2,
            ttl: 1.0,
            startScale: 0.5,
            endScale: 0.2,
          });
        }
        break;
      }
      case 'rainbow_stars': {
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          this.spawnParticle({
            x,
            y: y + 0.3,
            z,
            vx: Math.cos(a) * (2.5 + Math.random() * 2.0),
            vy: 3.0 + Math.random() * 2.5,
            vz: Math.sin(a) * (2.5 + Math.random() * 2.0),
            color: RAINBOW_STAR_COLORS[i % RAINBOW_STAR_COLORS.length],
            glyph: 'star',
            gravity: -5.5,
            ttl: 0.95,
            startScale: 0.52,
            endScale: 0.08,
          });
        }
        break;
      }
      case 'dragon_orb': {
        this.spawnRing({ x, y: pos.y, z, color: 0x38bdf8, startRadius: 0.5, endRadius: 4.0, ttl: 0.7 });
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          this.spawnParticle({
            x: x + Math.cos(a) * 0.6,
            y: y + 0.2,
            z: z + Math.sin(a) * 0.6,
            vx: Math.cos(a + 0.8) * 3.5,
            vy: 2.5 + Math.random() * 2.0,
            vz: Math.sin(a + 0.8) * 3.5,
            color: i % 2 === 0 ? 0x38bdf8 : 0xfef08a,
            glyph: 'pixel',
            gravity: -2.0,
            ttl: 0.85,
            startScale: 0.45,
            endScale: 0.1,
          });
        }
        break;
      }
      case 'sakura_tails': {
        for (let i = 0; i < 16; i++) {
          const a = Math.random() * Math.PI * 2;
          this.spawnParticle({
            x: x + Math.cos(a) * 0.8,
            y: y + 0.5 + Math.random() * 0.8,
            z: z + Math.sin(a) * 0.8,
            vx: Math.cos(a) * 1.8,
            vy: 1.6 + Math.random() * 1.6,
            vz: Math.sin(a) * 1.8,
            color: i % 2 === 0 ? 0xf472b6 : 0xfbcfe8,
            glyph: 'petal',
            gravity: -1.4,
            ttl: 1.25,
            startScale: 0.48,
            endScale: 0.18,
            spin: 3.5,
          });
        }
        break;
      }
      case 'phoenix_flame': {
        this.spawnRing({ x, y: pos.y, z, color: 0xfb7185, startRadius: 0.5, endRadius: 4.2, ttl: 0.65 });
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          this.spawnParticle({
            x,
            y: pos.y + 0.6,
            z,
            vx: Math.cos(a) * 2.8,
            vy: 4.2 + Math.random() * 3.0,
            vz: Math.sin(a) * 2.8,
            color: i % 3 === 0 ? 0xfde047 : i % 2 === 0 ? 0xf97316 : 0xef4444,
            glyph: 'flame',
            gravity: -3.2,
            ttl: 0.85,
            startScale: 0.58,
            endScale: 0.1,
          });
        }
        break;
      }
      case 'gold_coins': {
        for (let i = 0; i < 14; i++) {
          const a = Math.random() * Math.PI * 2;
          this.spawnParticle({
            x,
            y: y + 0.6,
            z,
            vx: Math.cos(a) * (1.5 + Math.random() * 2.5),
            vy: 4.5 + Math.random() * 2.5,
            vz: Math.sin(a) * (1.5 + Math.random() * 2.5),
            color: 0xfbbf24,
            glyph: 'coin',
            gravity: -11.0,
            ttl: 0.95,
            startScale: 0.48,
            endScale: 0.25,
            spin: 6.0,
          });
        }
        break;
      }
      case 'holo_scan': {
        this.spawnRing({ x, y: pos.y, z, color: 0x22d3ee, startRadius: 0.4, endRadius: 4.5, ttl: 0.6 });
        this.spawnRing({ x, y: pos.y + 0.5, z, color: 0xa855f7, startRadius: 0.6, endRadius: 3.2, ttl: 0.55 });
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          this.spawnParticle({
            x: x + Math.cos(a) * 1.1,
            y: pos.y + 0.2,
            z: z + Math.sin(a) * 1.1,
            vx: 0,
            vy: 3.6 + Math.random() * 1.5,
            vz: 0,
            color: i % 2 === 0 ? 0x22d3ee : 0xa855f7,
            glyph: 'pixel',
            gravity: 0,
            ttl: 0.75,
            startScale: 0.35,
            endScale: 0.08,
          });
        }
        break;
      }
    }
  }

  public triggerMountFlightTrail(
    locomotion: LocomotionMode,
    pos: THREE.Vector3,
    facing: -1 | 1,
    isFlying: boolean
  ): void {
    emitMountFlightTrail(locomotion, pos.x, pos.y, pos.z, facing, isFlying, this);
  }

  public triggerMountEquipVfx(
    locomotion: LocomotionMode,
    pos: THREE.Vector3,
    facing: -1 | 1
  ): void {
    emitMountEquipBurst(locomotion, pos.x, pos.y, pos.z, pos.y, facing, this);
  }

  /**
   * Triggers Bump/Boop collision impact star burst + shockwave ring.
   */
  public triggerBoopBurst(pos: THREE.Vector3): void {
    this.spawnRing({ x: pos.x, y: pos.y, z: pos.z, color: 0xfde047, startRadius: 0.35, endRadius: 2.9, ttl: 0.45 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this.spawnParticle({
        x: pos.x,
        y: pos.y + 1.1,
        z: pos.z,
        vx: Math.cos(a) * 3.8,
        vy: 2.8 + Math.random() * 2.0,
        vz: Math.sin(a) * 3.8,
        color: i % 2 === 0 ? 0xfde047 : 0xffffff,
        glyph: 'star',
        gravity: -9.5,
        ttl: 0.55,
        startScale: 0.48,
        endScale: 0.08,
      });
    }
  }

  /**
   * Triggers Cry emote waterfall flood ring under player's feet (larger & double ring when magnified).
   */
  public triggerCryFlood(pos: THREE.Vector3, magnified = false): void {
    const maxR = magnified ? 5.6 : 3.2;
    this.spawnRing({
      x: pos.x,
      y: pos.y,
      z: pos.z,
      color: 0x38bdf8,
      startRadius: 0.5,
      endRadius: maxR,
      ttl: magnified ? 1.1 : 0.75,
      baseOpacity: 0.9,
    });
    if (magnified) {
      this.spawnRing({
        x: pos.x,
        y: pos.y,
        z: pos.z,
        color: 0xbae6fd,
        startRadius: 0.3,
        endRadius: maxR * 0.72,
        ttl: 0.9,
        baseOpacity: 0.8,
      });
    }
    const count = magnified ? 18 : 10;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      this.spawnParticle({
        x: pos.x + Math.cos(a) * 0.35,
        y: pos.y + 1.4,
        z: pos.z + Math.sin(a) * 0.35,
        vx: Math.cos(a) * (magnified ? 3.2 : 1.8),
        vy: 2.0 + Math.random() * 2.0,
        vz: Math.sin(a) * (magnified ? 3.2 : 1.8),
        color: i % 2 === 0 ? 0x38bdf8 : 0xbae6fd,
        glyph: 'drop',
        gravity: -11.0,
        ttl: 0.85,
        startScale: magnified ? 0.55 : 0.38,
        endScale: 0.14,
      });
    }
  }

  /**
   * Triggers map-wide chat/emote Combo effects.
   */
  public triggerMapCombo(comboKey: ComboKeywordType, pos: THREE.Vector3): void {
    const x = pos.x;
    const y = pos.y;
    const z = pos.z;

    if (comboKey === 'deal') {
      // Rainbow confetti shower
      const colors = [0xf43f5e, 0xf97316, 0xfde047, 0x22c55e, 0x38bdf8, 0xa855f7];
      for (let i = 0; i < 42; i++) {
        this.spawnParticle({
          x: x + (Math.random() - 0.5) * 14,
          y: y + 6 + Math.random() * 5,
          z: z + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 2.5,
          vy: -1.5 - Math.random() * 2.0,
          vz: (Math.random() - 0.5) * 2.5,
          color: colors[i % colors.length],
          glyph: i % 3 === 0 ? 'star' : 'pixel',
          gravity: -1.8,
          drag: 0.6,
          ttl: 2.2,
          startScale: 0.55,
          endScale: 0.25,
          spin: 5,
        });
      }
    } else if (comboKey === 'fire') {
      // Golden pillar fireworks
      for (let p = 0; p < 3; p++) {
        const px = x + (p - 1) * 4.5;
        const pz = z + (Math.random() - 0.5) * 4.0;
        this.spawnRing({ x: px, y, z: pz, color: 0xfbbf24, startRadius: 0.6, endRadius: 5.0, ttl: 0.9 });
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          this.spawnParticle({
            x: px,
            y: y + 0.5,
            z: pz,
            vx: Math.cos(a) * (1.2 + Math.random() * 2.4),
            vy: 6.5 + Math.random() * 5.0,
            vz: Math.sin(a) * (1.2 + Math.random() * 2.4),
            color: i % 2 === 0 ? 0xfde047 : 0xf97316,
            glyph: 'flame',
            gravity: -5.5,
            ttl: 1.5,
            startScale: 0.68,
            endScale: 0.12,
          });
        }
      }
    } else if (comboKey === 'rip') {
      // Pixel meteor shower streaking diagonally
      for (let i = 0; i < 24; i++) {
        const mx = x + (Math.random() - 0.5) * 18;
        const mz = z + (Math.random() - 0.5) * 18;
        this.spawnParticle({
          x: mx + 5,
          y: y + 10 + Math.random() * 5,
          z: mz - 3,
          vx: -5.5 - Math.random() * 2.5,
          vy: -7.0 - Math.random() * 2.5,
          vz: 2.5 + Math.random() * 1.5,
          color: i % 2 === 0 ? 0xa855f7 : 0xf43f5e,
          glyph: i % 2 === 0 ? 'slash' : 'star',
          gravity: -1.0,
          drag: 0.2,
          ttl: 1.4,
          startScale: 0.72,
          endScale: 0.15,
        });
      }
    } else {
      // Emote star ring combo
      this.spawnRing({ x, y, z, color: 0xf472b6, startRadius: 0.8, endRadius: 7.5, ttl: 1.0 });
      this.spawnRing({ x, y, z, color: 0xfde047, startRadius: 0.4, endRadius: 5.5, ttl: 0.85 });
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        this.spawnParticle({
          x: x + Math.cos(a) * 1.5,
          y: y + 1.0,
          z: z + Math.sin(a) * 1.5,
          vx: Math.cos(a) * 4.2,
          vy: 3.4 + Math.random() * 2.0,
          vz: Math.sin(a) * 4.2,
          color: i % 2 === 0 ? 0xfde047 : 0x38bdf8,
          glyph: 'star',
          gravity: -4.5,
          ttl: 1.2,
          startScale: 0.58,
          endScale: 0.14,
        });
      }
    }
  }

  /**
   * Reconciles active Floor Stickers conformed vertex-by-vertex to terrain elevation.
   */
  public syncStickers(
    stickers: FloorSticker[],
    getGroundHeight: (x: number, z: number) => number,
    serverTimeMs: number
  ): void {
    if (this.disposed) return;
    if (serverTimeMs > 0) {
      this.serverClockOffsetMs = Date.now() - serverTimeMs;
    }

    this.activeStickerIds.clear();
    for (let i = 0; i < stickers.length; i++) {
      this.activeStickerIds.add(stickers[i].id);
    }
    for (const [id, entry] of this.stickerMeshes) {
      if (!this.activeStickerIds.has(id)) {
        this.rootGroup.remove(entry.mesh);
        entry.geometry.dispose();
        entry.material.dispose();
        this.stickerMeshes.delete(id);
      }
    }

    for (const sticker of stickers) {
      let entry = this.stickerMeshes.get(sticker.id);
      if (!entry) {
        const sx = sticker.pos[0];
        const sz = sticker.pos[2];
        const centerGy = getGroundHeight(sx, sz);
        const baseGroundY = Number.isFinite(centerGy) ? centerGy : sticker.pos[1];

        const geometry = new THREE.PlaneGeometry(2.75, 2.75, 4, 4);
        geometry.rotateX(-Math.PI / 2);
        if (typeof sticker.yaw === 'number' && Number.isFinite(sticker.yaw) && sticker.yaw !== 0) {
          geometry.rotateY(sticker.yaw);
        }
        const posAttr = geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < posAttr.count; i++) {
          const vx = posAttr.getX(i);
          const vz = posAttr.getZ(i);
          const gy = getGroundHeight(sx + vx, sz + vz);
          const sampleY = Number.isFinite(gy) ? gy : baseGroundY;
          posAttr.setY(i, sampleY - baseGroundY + 0.18);
        }
        posAttr.needsUpdate = true;
        geometry.computeVertexNormals();

        const material = new THREE.MeshBasicMaterial({
          map: createStickerTexture(sticker.stickerId),
          transparent: true,
          opacity: 0.98,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(sx, baseGroundY, sz);
        mesh.scale.setScalar(0.2);
        mesh.renderOrder = 6;
        this.rootGroup.add(mesh);
        entry = { mesh, geometry, material, expiresAt: sticker.expiresAt, spawnAge: 0 };
        this.stickerMeshes.set(sticker.id, entry);
      } else {
        entry.expiresAt = sticker.expiresAt;
      }
    }
  }

  /**
   * Updates the terrain-conforming Spatial Voting Floor Arena (Green left = Agree, Red right = Disagree).
   */
  public syncVotingZone(
    votingZone: VotingZoneState,
    getGroundHeight: (x: number, z: number) => number
  ): void {
    if (this.disposed) return;
    this.votingGroup.visible = votingZone.active;
    if (!votingZone.active) return;

    const [cx, cy, cz] = votingZone.center;
    const r = Math.max(1.5, votingZone.radius);
    const key = `${cx.toFixed(2)},${cz.toFixed(2)},${r.toFixed(2)}`;

    if (this.lastVotingKey !== key) {
      this.lastVotingKey = key;
      const gy = getGroundHeight(cx, cz);
      const baseGroundY = Number.isFinite(gy) ? gy : cy;

      this.votingAgreeMesh.geometry.dispose();
      this.votingDisagreeMesh.geometry.dispose();
      this.votingOutlineMesh.geometry.dispose();
      this.votingDividerMesh.geometry.dispose();

      this.votingAgreeMesh.geometry = buildTerrainHalfDiscGeometry(cx, cz, baseGroundY, r, true, getGroundHeight);
      this.votingDisagreeMesh.geometry = buildTerrainHalfDiscGeometry(cx, cz, baseGroundY, r, false, getGroundHeight);
      this.votingOutlineMesh.geometry = buildTerrainRingGeometry(cx, cz, baseGroundY, r * 0.955, r * 1.02, getGroundHeight);
      this.votingDividerMesh.geometry = buildTerrainStripGeometry(cx, cz, baseGroundY, 0.14, r, getGroundHeight);

      this.votingGroup.position.set(cx, baseGroundY, cz);
      this.votingGroup.scale.set(1, 1, 1);
    }

    const agreeTotal = votingZone.agreeCount + votingZone.quickVoteAgree;
    const disagreeTotal = votingZone.disagreeCount + votingZone.quickVoteDisagree;
    const questionText = (votingZone.question || '').trim();
    const agreeText = (votingZone.agreeLabel || '').trim() || 'AGREE';
    const disagreeText = (votingZone.disagreeLabel || '').trim() || 'DISAGREE';
    const signKey = `${questionText}|${agreeText}|${disagreeText}|${agreeTotal}|${disagreeTotal}`;

    if (this.lastVotingSignKey !== signKey) {
      this.lastVotingSignKey = signKey;
      const nextTex = this.renderVotingSignTexture(
        questionText || 'LIVE VOTE',
        agreeText,
        disagreeText,
        agreeTotal,
        disagreeTotal
      );
      if (this.votingSignTex && this.votingSignTex !== nextTex) {
        this.votingSignTex.dispose();
      }
      this.votingSignTex = nextTex;
      this.votingSignMat.map = nextTex;
      this.votingSignMat.needsUpdate = true;
    }
  }

  private renderVotingSignTexture(
    question: string,
    agreeLabel: string,
    disagreeLabel: string,
    agreeCount: number,
    disagreeCount: number
  ): THREE.CanvasTexture {
    if (typeof document === 'undefined') {
      return new THREE.CanvasTexture(new Uint8Array([15, 23, 42, 220]) as unknown as HTMLCanvasElement);
    }
    const w = 512;
    const h = 176;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, w, h);

      // Sleek dark translucent rounded panel with glowing cyan border
      const rx = 10;
      const ry = 10;
      const rw = w - 20;
      const rh = h - 20;
      const r = 24;
      ctx.beginPath();
      ctx.moveTo(rx + r, ry);
      ctx.lineTo(rx + rw - r, ry);
      ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + r);
      ctx.lineTo(rx + rw, ry + rh - r);
      ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - r, ry + rh);
      ctx.lineTo(rx + r, ry + rh);
      ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - r);
      ctx.lineTo(rx, ry + r);
      ctx.quadraticCurveTo(rx, ry, rx + r, ry);
      ctx.closePath();

      ctx.fillStyle = 'rgba(10, 15, 29, 0.9)';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
      ctx.stroke();

      // Poll question header
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 24px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const displayQ = question.length > 36 ? `${question.slice(0, 34)}…` : question;
      ctx.fillText(displayQ, w / 2, 54, w - 56);

      // Green Left & Red Right Option Labels + Live Counts
      const total = agreeCount + disagreeCount;
      const agreePct = total === 0 ? 50 : Math.round((agreeCount / total) * 100);
      const disagreePct = total === 0 ? 50 : 100 - agreePct;

      ctx.font = '800 18px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#4ade80';
      ctx.fillText(`◀ ${agreeLabel} · ${agreeCount} (${agreePct}%)`, 30, 102, 215);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#f87171';
      ctx.fillText(`(${disagreePct}%) ${disagreeCount} · ${disagreeLabel} ▶`, w - 30, 102, 215);

      // Ratio progress bar
      const barX = 30;
      const barY = 128;
      const barW = w - 60;
      const barH = 16;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(barX, barY, Math.round((barW * agreePct) / 100), barH);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(barX, barY, barW, barH);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  /**
   * Updates the bouncing glowing Micro-Event entity sprite dashing across the ground.
   */
  public syncMicroEvent(
    microEvent: ActiveMicroEvent | null,
    getGroundHeight: (x: number, z: number) => number
  ): void {
    if (this.disposed) return;
    if (!microEvent) {
      this.microGroup.visible = false;
      this.activeMicroKind = null;
      return;
    }

    this.microGroup.visible = true;
    this.activeMicroKind = microEvent.kind;
    const [mx, my, mz] = microEvent.pos;
    const gy = getGroundHeight(mx, mz);
    this.microGroundY = Number.isFinite(gy) ? gy : my;
    this.microGroup.position.set(mx, this.microGroundY, mz);
  }

  public update(deltaTime: number, elapsedTime: number, camera: THREE.Camera): void {
    if (this.disposed) return;
    const dt = Math.min(Math.max(deltaTime, 0), 0.1);

    // 1. Update pooled particles
    for (const p of this.particles) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.ttl) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const t = p.age / p.ttl;
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vz *= damp;
      p.vy += p.gravity * dt;

      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;

      const s = THREE.MathUtils.lerp(p.startScale, p.endScale, t);
      p.mesh.scale.setScalar(s);
      p.material.opacity = t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1;

      if (p.billboard) {
        p.mesh.quaternion.copy(camera.quaternion);
      }
      if (p.spin !== 0) {
        p.angle += p.spin * dt;
        p.mesh.rotateZ(p.angle);
      }
    }

    // 2. Update pooled shockwave rings
    for (const r of this.rings) {
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.ttl) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = r.age / r.ttl;
      const eased = 1 - Math.pow(1 - t, 2);
      const radius = THREE.MathUtils.lerp(r.startRadius, r.endRadius, eased);
      r.mesh.scale.setScalar(radius);
      r.material.opacity = r.baseOpacity * (1 - t);
    }

    // 3. Elastic pop-in & smooth fade in last 3s of Floor Stickers
    const estServerNow = Date.now() - this.serverClockOffsetMs;
    for (const entry of this.stickerMeshes.values()) {
      if (entry.spawnAge < 0.24) {
        entry.spawnAge = Math.min(0.24, entry.spawnAge + dt);
        const t = entry.spawnAge / 0.24;
        const c1 = 1.70158;
        const c3 = c1 + 1;
        const pop = t >= 1 ? 1 : 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
        entry.mesh.scale.setScalar(THREE.MathUtils.lerp(0.2, 1.0, pop));
      } else {
        entry.mesh.scale.setScalar(1.0);
      }

      const remainingMs = entry.expiresAt - estServerNow;
      if (remainingMs <= 0) {
        entry.material.opacity = 0;
      } else if (remainingMs < 3000) {
        entry.material.opacity = 0.98 * (remainingMs / 3000);
      } else {
        entry.material.opacity = 0.98;
      }
    }

    // 4. Pulse Voting Zone & float/billboard the 3D Poll Signboard
    if (this.votingGroup.visible) {
      const pulse = 0.3 + 0.07 * Math.sin(elapsedTime * 2.8);
      (this.votingAgreeMesh.material as THREE.MeshBasicMaterial).opacity = pulse;
      (this.votingDisagreeMesh.material as THREE.MeshBasicMaterial).opacity = pulse;

      this.votingSignMesh.position.y = 3.85 + Math.sin(elapsedTime * 2.2) * 0.14;
      const dx = camera.position.x - this.votingGroup.position.x;
      const dz = camera.position.z - this.votingGroup.position.z;
      this.votingSignMesh.rotation.y = Math.atan2(dx, dz);
    }

    // 5. Animate Micro-Event bounce + billboard + frame swap
    if (this.microGroup.visible && this.activeMicroKind) {
      const bounce = Math.abs(Math.sin(elapsedTime * 6.5)) * 0.55;
      this.microSpriteMesh.position.y = bounce;

      const dx = camera.position.x - this.microGroup.position.x;
      const dz = camera.position.z - this.microGroup.position.z;
      this.microSpriteMesh.rotation.y = Math.atan2(dx, dz);

      const frameIdx: 0 | 1 = Math.floor(elapsedTime * 4.5) % 2 === 0 ? 0 : 1;
      const tex = createMicroEventTexture(this.activeMicroKind, frameIdx);
      if (this.microSpriteMat.map !== tex) {
        this.microSpriteMat.map = tex;
        this.microSpriteMat.needsUpdate = true;
      }

      const haloPulse = 1.0 + 0.18 * Math.sin(elapsedTime * 5.0);
      this.microHaloMesh.scale.setScalar(haloPulse);
      this.microHaloMat.opacity = 0.5 + 0.25 * Math.sin(elapsedTime * 5.0);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.scene.remove(this.rootGroup);

    this.sharedQuadGeo.dispose();
    this.sharedRingGeo.dispose();

    for (const tex of this.glyphTextures.values()) {
      tex.dispose();
    }
    this.glyphTextures.clear();

    for (const p of this.particles) {
      p.material.dispose();
    }
    this.particles.length = 0;

    for (const r of this.rings) {
      r.material.dispose();
    }
    this.rings.length = 0;

    for (const entry of this.stickerMeshes.values()) {
      entry.geometry.dispose();
      entry.material.dispose();
    }
    this.stickerMeshes.clear();

    this.votingAgreeMesh.geometry.dispose();
    this.votingDisagreeMesh.geometry.dispose();
    this.votingOutlineMesh.geometry.dispose();
    this.votingDividerMesh.geometry.dispose();
    this.votingSignTex?.dispose();
    this.votingSignTex = null;
    for (const d of this.votingDisposables) {
      d.dispose();
    }
    this.votingDisposables.length = 0;

    this.microSpriteMat.dispose();
    this.microHaloMat.dispose();
  }
}
