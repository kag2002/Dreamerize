import * as THREE from 'three';
import {
  ActiveMicroEvent,
  ComboKeywordType,
  FloorSticker,
  LocomotionMode,
  SignatureVfxType,
  VotingZoneState,
} from '../../../shared/types/multiplayer';
import {
  createMicroEventTexture,
  createStickerTexture,
  isPixelTextureDisposed,
} from './PixelSpriteBakery';
import { ParticleGlyph, VfxEmitterApi } from './vfxTypes';
import { emitMountEquipBurst, emitMountFlightTrail } from './packs/mountVfxPack';
import { emitSignatureVfx } from './packs/signatureVfxDispatcher';

const COMBO_DEAL_COLORS = [
  0xf43f5e,
  0xf97316,
  0xfde047,
  0x22c55e,
  0x38bdf8,
  0xa855f7,
] as const;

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

const PARTICLE_POOL_SIZE = 384;
const RING_POOL_SIZE = 40;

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
  private readonly activeParticles: PooledParticle[] = [];
  private particleCursor = 0;
  private activeParticleCount = 0;
  private readonly rings: PooledRing[] = [];
  private readonly activeRings: PooledRing[] = [];
  private ringCursor = 0;
  private activeRingCount = 0;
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
  private lastVotingX100 = Number.NaN;
  private lastVotingZ100 = Number.NaN;
  private lastVotingR100 = Number.NaN;
  private lastVotingQuestion = '';
  private lastVotingAgreeLabel = '';
  private lastVotingDisagreeLabel = '';
  private lastVotingAgreeTotal = -1;
  private lastVotingDisagreeTotal = -1;

  // Micro-Event Entity
  private readonly microGroup = new THREE.Group();
  private readonly microSpriteMesh: THREE.Mesh;
  private readonly microSpriteMat: THREE.MeshBasicMaterial;
  private readonly microHaloMesh: THREE.Mesh;
  private readonly microHaloMat: THREE.MeshBasicMaterial;
  private activeMicroKind: ActiveMicroEvent['kind'] | null = null;
  private lastMicroKind: ActiveMicroEvent['kind'] | null = null;
  private lastMicroFrame: -1 | 0 | 1 = -1;
  private microGroundY = 0;

  // Unified Sky Study Domain (soft blurred cosmic aura circle + interior starlight + SSJ2 lightning bolts)
  private readonly studyDomainGroup = new THREE.Group();
  private readonly studyHaloMesh: THREE.Mesh;
  private readonly studyHaloMat: THREE.MeshBasicMaterial;
  private readonly studyHaloTex: THREE.CanvasTexture;
  private readonly studyStarPoints: THREE.Points;
  private readonly studyStarGeo: THREE.BufferGeometry;
  private readonly studyStarMat: THREE.PointsMaterial;
  private readonly studyBolts: Array<{
    line: THREE.Line;
    geo: THREE.BufferGeometry;
    mat: THREE.LineBasicMaterial;
    positions: Float32Array;
    nextFlashAt: number;
    flashUntil: number;
  }> = [];
  private readonly studyDomainDisposables: Array<{ dispose: () => void }> = [];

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

    // Build Unified Sky Study Domain (soft misty halo + sparkling interior starfield + SSJ2 lightning bolts)
    this.studyHaloTex = this.createStudyHaloTexture();
    const studyHaloGeo = new THREE.PlaneGeometry(2.5, 2.5);
    this.studyHaloMat = new THREE.MeshBasicMaterial({
      map: this.studyHaloTex,
      color: 0xfde68a,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.studyHaloMesh = new THREE.Mesh(studyHaloGeo, this.studyHaloMat);
    this.studyHaloMesh.renderOrder = 3;
    this.studyHaloMesh.frustumCulled = false;
    this.studyDomainGroup.add(this.studyHaloMesh);
    this.studyDomainDisposables.push(studyHaloGeo, this.studyHaloMat, this.studyHaloTex);

    // Pre-allocated interior sparkling starfield (110 stars inside unit sphere)
    const starCount = 110;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const starPalette = [
      new THREE.Color(0xfff7ae), // warm starlight gold
      new THREE.Color(0xbae6fd), // electric cyan
      new THREE.Color(0xe9d5ff), // cosmic violet
      new THREE.Color(0xffffff), // pure white twinkle
    ];
    for (let i = 0; i < starCount; i++) {
      // Golden-spiral distribution inside unit sphere
      const u = (i + 0.5) / starCount;
      const phi = Math.acos(1 - 2 * u);
      const theta = i * 2.39996323;
      const r = 0.22 + 0.74 * Math.cbrt(((i * 37) % 100) / 100);
      starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPositions[i * 3 + 1] = Math.cos(phi) * r * 0.78;
      starPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
      const c = starPalette[i % starPalette.length];
      starColors[i * 3] = c.r;
      starColors[i * 3 + 1] = c.g;
      starColors[i * 3 + 2] = c.b;
    }
    this.studyStarGeo = new THREE.BufferGeometry();
    this.studyStarGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.studyStarGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    this.studyStarMat = new THREE.PointsMaterial({
      size: 0.72,
      map: this.glyphTextures.get('star') ?? null,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.studyStarPoints = new THREE.Points(this.studyStarGeo, this.studyStarMat);
    this.studyStarPoints.renderOrder = 4;
    this.studyStarPoints.frustumCulled = false;
    this.studyDomainGroup.add(this.studyStarPoints);
    this.studyDomainDisposables.push(this.studyStarGeo, this.studyStarMat);

    // 6 pre-allocated jagged SSJ2 lightning bolts around the group perimeter
    const boltVerts = 7;
    for (let b = 0; b < 6; b++) {
      const positions = new Float32Array(boltVerts * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.LineBasicMaterial({
        color: b % 2 === 0 ? 0x7dd3fc : 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      line.renderOrder = 5;
      line.frustumCulled = false;
      this.studyDomainGroup.add(line);
      this.studyBolts.push({
        line,
        geo,
        mat,
        positions,
        nextFlashAt: 0,
        flashUntil: 0,
      });
      this.studyDomainDisposables.push(geo, mat);
    }

    this.studyDomainGroup.visible = false;
    this.rootGroup.add(this.studyDomainGroup);
  }

  private createStudyHaloTexture(): THREE.CanvasTexture {
    if (typeof document === 'undefined') {
      return new THREE.CanvasTexture(new Uint8Array([253, 224, 71, 64]) as unknown as HTMLCanvasElement);
    }
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const half = size / 2;
      const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
      grad.addColorStop(0.0, 'rgba(139, 92, 246, 0.22)');
      grad.addColorStop(0.45, 'rgba(96, 165, 250, 0.28)');
      grad.addColorStop(0.72, 'rgba(253, 224, 71, 0.38)');
      grad.addColorStop(0.84, 'rgba(255, 255, 255, 0.56)');
      grad.addColorStop(0.93, 'rgba(125, 211, 252, 0.22)');
      grad.addColorStop(1.0, 'rgba(125, 211, 252, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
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
    const len = this.particles.length;
    let slot: PooledParticle | null = null;
    if (this.activeParticleCount === 0) {
      slot = this.particles[0];
      this.particleCursor = 1 % len;
      this.activeParticleCount = 1;
      this.activeParticles.push(slot);
    } else {
      let oldest = this.particles[0];
      for (let step = 0; step < len; step++) {
        const idx = (this.particleCursor + step) % len;
        const p = this.particles[idx];
        if (!p.active) {
          slot = p;
          this.particleCursor = (idx + 1) % len;
          break;
        }
        if (p.age > oldest.age) {
          oldest = p;
        }
      }
      if (!slot) {
        slot = oldest;
      } else {
        this.activeParticleCount += 1;
        this.activeParticles.push(slot);
      }
    }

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
      const hadMap = slot.material.map !== null;
      slot.material.map = nextMap;
      if (hadMap !== (nextMap !== null)) {
        slot.material.needsUpdate = true;
      }
    }
    slot.material.opacity = 1;

    slot.mesh.position.set(x, y, z);
    slot.mesh.quaternion.identity();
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
    const len = this.rings.length;
    let slot: PooledRing | null = null;
    if (this.activeRingCount === 0) {
      slot = this.rings[0];
      this.ringCursor = 1 % len;
      this.activeRingCount = 1;
      this.activeRings.push(slot);
    } else {
      let oldest = this.rings[0];
      for (let step = 0; step < len; step++) {
        const idx = (this.ringCursor + step) % len;
        const r = this.rings[idx];
        if (!r.active) {
          slot = r;
          this.ringCursor = (idx + 1) % len;
          break;
        }
        if (r.age > oldest.age) {
          oldest = r;
        }
      }
      if (!slot) {
        slot = oldest;
      } else {
        this.activeRingCount += 1;
        this.activeRings.push(slot);
      }
    }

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

  /**
   * Spawns one of the 58 character Signature VFX bursts using the shared 1:1 zero-GC dispatcher.
   */
  public triggerSignatureVfx(
    type: SignatureVfxType,
    pos: THREE.Vector3,
    facing: -1 | 1 = 1
  ): void {
    emitSignatureVfx(type, pos.x, pos.y + 1.2, pos.z, pos.y, facing, this);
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
   * Updates the single unified Sky Study Domain enveloping all floating studiers:
   * soft blurred circular aura halo + twinkling interior starlight + SSJ2 jagged lightning bolts.
   */
  public syncStudyDomain(
    visible: boolean,
    center: THREE.Vector3,
    groupRadius: number,
    studierCount: number,
    maxStudySec: number,
    elapsedTime: number,
    camera: THREE.Camera
  ): void {
    if (this.disposed) return;
    if (!visible || studierCount <= 0) {
      this.studyDomainGroup.visible = false;
      return;
    }

    const baseRadius = Math.max(1.5, groupRadius);
    const crowd01 = THREE.MathUtils.clamp((studierCount - 1) / 6, 0, 1);
    const time01 = THREE.MathUtils.clamp(maxStudySec / 75, 0, 1);
    const intensity = Math.min(1, crowd01 * 0.6 + time01 * 0.65 + 0.18);

    this.studyDomainGroup.visible = true;
    this.studyDomainGroup.position.set(center.x, center.y + 0.6, center.z);

    // 1. Soft blurred glowing circle enveloping the whole group
    this.studyHaloMesh.quaternion.copy(camera.quaternion);
    const haloPulse = 1.0 + Math.sin(elapsedTime * (2.6 + intensity * 4.5)) * (0.04 + intensity * 0.04);
    this.studyHaloMesh.scale.setScalar(baseRadius * 1.18 * haloPulse);
    this.studyHaloMat.opacity = 0.44 + crowd01 * 0.28 + time01 * 0.16;
    if (intensity >= 0.72) {
      this.studyHaloMat.color.setHex(0x93c5fd); // cosmic cyan-gold
    } else if (intensity >= 0.38) {
      this.studyHaloMat.color.setHex(0xfde68a); // blazing SSJ gold
    } else {
      this.studyHaloMat.color.setHex(0xfbcfe8); // luminous rose-gold rim
    }

    // 2. Sparkling interior starfield — scales count, size, twinkle & rotation with studierCount
    const activeStars = Math.min(110, 26 + studierCount * 16);
    this.studyStarGeo.setDrawRange(0, activeStars);
    this.studyStarPoints.scale.setScalar(baseRadius * 1.08);
    this.studyStarPoints.rotation.y = elapsedTime * (0.28 + crowd01 * 0.45);
    this.studyStarPoints.rotation.x = Math.sin(elapsedTime * 0.4) * 0.15;
    const twinkle = 0.75 + 0.25 * Math.sin(elapsedTime * (6.5 + crowd01 * 8.0));
    this.studyStarMat.size = (0.55 + crowd01 * 0.55 + time01 * 0.22) * twinkle;
    this.studyStarMat.opacity = Math.min(1.0, (0.55 + crowd01 * 0.35 + time01 * 0.12) * twinkle);

    // 3. SSJ2 Jagged Lightning Bolts around perimeter (appear as study time or crowd grows)
    const activeBoltCount =
      studierCount >= 3 || maxStudySec >= 20
        ? Math.min(this.studyBolts.length, 2 + Math.floor(crowd01 * 3 + time01 * 2))
        : maxStudySec >= 8
          ? 1
          : 0;

    for (let i = 0; i < this.studyBolts.length; i++) {
      const bolt = this.studyBolts[i];
      if (i >= activeBoltCount) {
        bolt.line.visible = false;
        continue;
      }
      if (elapsedTime >= bolt.nextFlashAt) {
        // Regenerate jagged vertical/diagonal bolt along perimeter
        const angle = Math.random() * Math.PI * 2;
        const rBase = baseRadius * (0.78 + Math.random() * 0.36);
        const cx = Math.cos(angle) * rBase;
        const cz = Math.sin(angle) * rBase;
        const height = baseRadius * (1.35 + Math.random() * 0.8);
        const verts = bolt.positions.length / 3;
        for (let v = 0; v < verts; v++) {
          const frac = v / (verts - 1);
          const jag = v === 0 || v === verts - 1 ? 0 : (Math.random() - 0.5) * (0.55 + baseRadius * 0.14);
          const jagZ = v === 0 || v === verts - 1 ? 0 : (Math.random() - 0.5) * (0.55 + baseRadius * 0.14);
          bolt.positions[v * 3] = cx + jag;
          bolt.positions[v * 3 + 1] = -height * 0.45 + frac * height;
          bolt.positions[v * 3 + 2] = cz + jagZ;
        }
        (bolt.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        bolt.flashUntil = elapsedTime + 0.08 + Math.random() * 0.1;
        const gap = Math.max(0.14, 0.72 - intensity * 0.48) + Math.random() * 0.35;
        bolt.nextFlashAt = bolt.flashUntil + gap;
      }

      const isFlashing = elapsedTime < bolt.flashUntil;
      bolt.line.visible = isFlashing;
      if (isFlashing) {
        bolt.mat.opacity = 0.85 + Math.random() * 0.15;
      }
    }
  }

  /**
   * Single unified Super-Saiyan style study aura enveloping the entire studying group.
   * `groupRadius` wraps all floating studiers; `power` scales with crowd size (see computeStudyAuraPower),
   * adding crackling perimeter sparks, interior starlight and shifting flames toward electric blue-white.
   */
  public emitStudyAura(
    center: THREE.Vector3,
    power: number,
    flameCount: number,
    groupRadius: number = 1.6,
    studierCount: number = 1
  ): void {
    if (this.disposed || power <= 0) return;
    const electric = power >= 1.3;
    const baseRadius = Math.max(1.2, groupRadius);
    for (let i = 0; i < flameCount; i++) {
      const a = Math.random() * Math.PI * 2;
      // Concentrate flames along the outer ring enveloping the whole studying group
      const r = baseRadius * (0.74 + Math.random() * 0.34);
      const roll = Math.random();
      const color = electric
        ? roll < 0.35
          ? 0xffffff
          : roll < 0.7
            ? 0x7dd3fc
            : 0xfde047
        : roll < 0.4
          ? 0xfde047
          : roll < 0.75
            ? 0xfbbf24
            : 0xfff7ae;
      this.spawnParticleFlat(
        center.x + Math.cos(a) * r,
        center.y - 0.35 + Math.random() * 1.4,
        center.z + Math.sin(a) * r,
        -Math.cos(a) * 0.3,
        2.2 + power * 2.2 + Math.random() * 1.3,
        -Math.sin(a) * 0.3,
        color,
        'flame',
        0,
        0.55,
        0.6 + Math.random() * 0.45,
        0.55 + power * 0.42 + Math.min(0.45, baseRadius * 0.08),
        0.06,
        0,
        true
      );
    }

    // Interior shimmering starlight sparkles inside the misty circle (scales with studierCount)
    const sparkleCount = Math.min(6, 1 + Math.floor(studierCount * 0.85));
    for (let i = 0; i < sparkleCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * baseRadius * 0.88;
      const sColor = i % 3 === 0 ? 0xffffff : i % 3 === 1 ? 0xbae6fd : 0xfff7ae;
      this.spawnParticleFlat(
        center.x + Math.cos(a) * r,
        center.y - 0.2 + Math.random() * 2.0,
        center.z + Math.sin(a) * r,
        (Math.random() - 0.5) * 0.4,
        0.45 + Math.random() * 0.85,
        (Math.random() - 0.5) * 0.4,
        sColor,
        'star',
        0,
        1.1,
        0.65 + Math.random() * 0.55,
        0.3 + Math.min(0.45, studierCount * 0.06),
        0.04,
        2.4,
        true
      );
    }

    if (power >= 0.9) {
      const sparkCount = Math.max(1, Math.round(power * 1.8));
      for (let i = 0; i < sparkCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = baseRadius * (0.85 + Math.random() * 0.3);
        const speed = 2.6 + power * 1.6 + Math.random() * 1.4;
        this.spawnParticleFlat(
          center.x + Math.cos(a) * r,
          center.y + 0.2 + Math.random() * 1.2,
          center.z + Math.sin(a) * r,
          Math.cos(a) * speed,
          1.1 + Math.random() * 2.2,
          Math.sin(a) * speed,
          electric ? 0xe0f2fe : 0xfef08a,
          'spark',
          -1.2,
          1.5,
          0.35 + Math.random() * 0.28,
          0.38 + power * 0.12,
          0.05,
          0,
          true
        );
      }
    }
  }

  /** Single unified expanding aura shockwave ring wrapping the entire studying crowd. */
  public pulseStudyRing(center: THREE.Vector3, power: number, groupRadius: number = 1.6): void {
    if (this.disposed || power <= 0) return;
    const electric = power >= 1.3;
    const baseRadius = Math.max(1.2, groupRadius);
    this.spawnRingFlat(
      center.x,
      center.y - 0.55,
      center.z,
      electric ? 0x7dd3fc : 0xfbbf24,
      0.78 + power * 0.14,
      Math.max(0.85, baseRadius * 0.74),
      baseRadius * 1.46 + power * 0.9,
      0.62
    );
  }

  /**
   * Triggers Bump/Boop collision impact star burst + shockwave ring (zero-GC).
   */
  public triggerBoopBurst(pos: THREE.Vector3): void {
    this.spawnRingFlat(pos.x, pos.y, pos.z, 0xfde047, 0.45, 0.35, 2.9, 0.85);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this.spawnParticleFlat(
        pos.x,
        pos.y + 1.1,
        pos.z,
        Math.cos(a) * 3.8,
        2.8 + Math.random() * 2.0,
        Math.sin(a) * 3.8,
        i % 2 === 0 ? 0xfde047 : 0xffffff,
        'star',
        -9.5,
        1.2,
        0.55,
        0.48,
        0.08,
        0,
        true
      );
    }
  }

  /**
   * Triggers Cry emote waterfall flood ring under player's feet (larger & double ring when magnified).
   */
  public triggerCryFlood(pos: THREE.Vector3, magnified = false): void {
    const maxR = magnified ? 5.6 : 3.2;
    this.spawnRingFlat(pos.x, pos.y, pos.z, 0x38bdf8, magnified ? 1.1 : 0.75, 0.5, maxR, 0.9);
    if (magnified) {
      this.spawnRingFlat(pos.x, pos.y, pos.z, 0xbae6fd, 0.9, 0.3, maxR * 0.72, 0.8);
    }
    const count = magnified ? 18 : 10;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      this.spawnParticleFlat(
        pos.x + Math.cos(a) * 0.35,
        pos.y + 1.4,
        pos.z + Math.sin(a) * 0.35,
        Math.cos(a) * (magnified ? 3.2 : 1.8),
        2.0 + Math.random() * 2.0,
        Math.sin(a) * (magnified ? 3.2 : 1.8),
        i % 2 === 0 ? 0x38bdf8 : 0xbae6fd,
        'drop',
        -11.0,
        1.2,
        0.85,
        magnified ? 0.55 : 0.38,
        0.14,
        0,
        true
      );
    }
  }

  /**
   * Triggers map-wide chat/emote Combo effects using strictly zero-GC flat pool calls.
   */
  public triggerMapCombo(comboKey: ComboKeywordType, pos: THREE.Vector3): void {
    const x = pos.x;
    const y = pos.y;
    const z = pos.z;

    if (comboKey === 'deal') {
      for (let i = 0; i < 42; i++) {
        this.spawnParticleFlat(
          x + (Math.random() - 0.5) * 14,
          y + 6 + Math.random() * 5,
          z + (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 2.5,
          -1.5 - Math.random() * 2.0,
          (Math.random() - 0.5) * 2.5,
          COMBO_DEAL_COLORS[i % COMBO_DEAL_COLORS.length],
          i % 3 === 0 ? 'star' : 'pixel',
          -1.8,
          0.6,
          2.2,
          0.55,
          0.25,
          5,
          true
        );
      }
    } else if (comboKey === 'fire') {
      for (let p = 0; p < 3; p++) {
        const px = x + (p - 1) * 4.5;
        const pz = z + (Math.random() - 0.5) * 4.0;
        this.spawnRingFlat(px, y, pz, 0xfbbf24, 0.9, 0.6, 5.0, 0.85);
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          this.spawnParticleFlat(
            px,
            y + 0.5,
            pz,
            Math.cos(a) * (1.2 + Math.random() * 2.4),
            6.5 + Math.random() * 5.0,
            Math.sin(a) * (1.2 + Math.random() * 2.4),
            i % 2 === 0 ? 0xfde047 : 0xf97316,
            'flame',
            -5.5,
            1.2,
            1.5,
            0.68,
            0.12,
            0,
            true
          );
        }
      }
    } else if (comboKey === 'rip') {
      for (let i = 0; i < 24; i++) {
        const mx = x + (Math.random() - 0.5) * 18;
        const mz = z + (Math.random() - 0.5) * 18;
        this.spawnParticleFlat(
          mx + 5,
          y + 10 + Math.random() * 5,
          mz - 3,
          -5.5 - Math.random() * 2.5,
          -7.0 - Math.random() * 2.5,
          2.5 + Math.random() * 1.5,
          i % 2 === 0 ? 0xa855f7 : 0xf43f5e,
          i % 2 === 0 ? 'slash' : 'star',
          -1.0,
          0.2,
          1.4,
          0.72,
          0.15,
          0,
          true
        );
      }
    } else {
      this.spawnRingFlat(x, y, z, 0xf472b6, 1.0, 0.8, 7.5, 0.85);
      this.spawnRingFlat(x, y, z, 0xfde047, 0.85, 0.4, 5.5, 0.85);
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        this.spawnParticleFlat(
          x + Math.cos(a) * 1.5,
          y + 1.0,
          z + Math.sin(a) * 1.5,
          Math.cos(a) * 4.2,
          3.4 + Math.random() * 2.0,
          Math.sin(a) * 4.2,
          i % 2 === 0 ? 0xfde047 : 0x38bdf8,
          'star',
          -4.5,
          1.2,
          1.2,
          0.58,
          0.14,
          0,
          true
        );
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
    if (stickers.length === 0 && this.stickerMeshes.size === 0) return;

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
        if (isPixelTextureDisposed(entry.material.map)) {
          entry.material.map = createStickerTexture(sticker.stickerId);
          entry.material.needsUpdate = true;
        }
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
    const cx100 = Math.round(cx * 100);
    const cz100 = Math.round(cz * 100);
    const r100 = Math.round(r * 100);

    if (
      cx100 !== this.lastVotingX100 ||
      cz100 !== this.lastVotingZ100 ||
      r100 !== this.lastVotingR100
    ) {
      this.lastVotingX100 = cx100;
      this.lastVotingZ100 = cz100;
      this.lastVotingR100 = r100;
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

    if (
      questionText !== this.lastVotingQuestion ||
      agreeText !== this.lastVotingAgreeLabel ||
      disagreeText !== this.lastVotingDisagreeLabel ||
      agreeTotal !== this.lastVotingAgreeTotal ||
      disagreeTotal !== this.lastVotingDisagreeTotal
    ) {
      this.lastVotingQuestion = questionText;
      this.lastVotingAgreeLabel = agreeText;
      this.lastVotingDisagreeLabel = disagreeText;
      this.lastVotingAgreeTotal = agreeTotal;
      this.lastVotingDisagreeTotal = disagreeTotal;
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

  public update(
    deltaTime: number,
    elapsedTime: number,
    camera: THREE.Camera,
    nowWallMs?: number
  ): void {
    if (this.disposed) return;
    const dt = Math.min(Math.max(deltaTime, 0), 0.1);

    // 1. Update only active pooled particles (O(active) via swap-remove)
    const activeParticles = this.activeParticles;
    for (let i = activeParticles.length - 1; i >= 0; i--) {
      const p = activeParticles[i];
      p.age += dt;
      if (p.age >= p.ttl) {
        p.active = false;
        p.mesh.visible = false;
        const lastIdx = activeParticles.length - 1;
        if (i !== lastIdx) {
          activeParticles[i] = activeParticles[lastIdx];
        }
        activeParticles.pop();
        this.activeParticleCount = activeParticles.length;
        continue;
      }
      const t = p.age / p.ttl;
      const damp = p.drag > 0 ? Math.exp(-p.drag * dt) : 1;
      p.vx *= damp;
      p.vz *= damp;
      p.vy += p.gravity * dt;

      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;

      const s = THREE.MathUtils.lerp(p.startScale, p.endScale, t);
      p.mesh.scale.setScalar(s);
      p.material.opacity = t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1;

      if (p.spin !== 0) {
        p.angle += p.spin * dt;
      }
      if (p.billboard) {
        p.mesh.quaternion.copy(camera.quaternion);
        if (p.angle !== 0) {
          p.mesh.rotateZ(p.angle);
        }
      } else if (p.spin !== 0) {
        p.mesh.rotation.set(0, 0, p.angle);
      }
    }

    // 2. Update only active pooled shockwave rings (O(active) via swap-remove)
    const activeRings = this.activeRings;
    for (let i = activeRings.length - 1; i >= 0; i--) {
      const r = activeRings[i];
      r.age += dt;
      if (r.age >= r.ttl) {
        r.active = false;
        r.mesh.visible = false;
        const lastIdx = activeRings.length - 1;
        if (i !== lastIdx) {
          activeRings[i] = activeRings[lastIdx];
        }
        activeRings.pop();
        this.activeRingCount = activeRings.length;
        continue;
      }
      const t = r.age / r.ttl;
      const eased = 1 - Math.pow(1 - t, 2);
      const radius = THREE.MathUtils.lerp(r.startRadius, r.endRadius, eased);
      r.mesh.scale.setScalar(radius);
      r.material.opacity = r.baseOpacity * (1 - t);
    }

    // 3. Elastic pop-in & smooth fade in last 3s of Floor Stickers
    if (this.stickerMeshes.size > 0) {
      const estServerNow = (nowWallMs ?? Date.now()) - this.serverClockOffsetMs;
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

    // 5. Animate Micro-Event bounce + billboard + cached frame swap
    if (this.microGroup.visible && this.activeMicroKind) {
      const bounce = Math.abs(Math.sin(elapsedTime * 6.5)) * 0.55;
      this.microSpriteMesh.position.y = bounce;

      const dx = camera.position.x - this.microGroup.position.x;
      const dz = camera.position.z - this.microGroup.position.z;
      this.microSpriteMesh.rotation.y = Math.atan2(dx, dz);

      const frameIdx: 0 | 1 = Math.floor(elapsedTime * 4.5) % 2 === 0 ? 0 : 1;
      if (
        this.activeMicroKind !== this.lastMicroKind ||
        frameIdx !== this.lastMicroFrame ||
        isPixelTextureDisposed(this.microSpriteMat.map)
      ) {
        const tex = createMicroEventTexture(this.activeMicroKind, frameIdx);
        this.lastMicroKind = this.activeMicroKind;
        this.lastMicroFrame = frameIdx;
        if (this.microSpriteMat.map !== tex || isPixelTextureDisposed(this.microSpriteMat.map)) {
          const hadMap = this.microSpriteMat.map !== null;
          this.microSpriteMat.map = tex;
          if (!hadMap) this.microSpriteMat.needsUpdate = true;
        }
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
    this.activeParticles.length = 0;
    this.activeParticleCount = 0;
    this.particleCursor = 0;

    for (const r of this.rings) {
      r.material.dispose();
    }
    this.rings.length = 0;
    this.activeRings.length = 0;
    this.activeRingCount = 0;
    this.ringCursor = 0;
    this.lastMicroKind = null;
    this.lastMicroFrame = -1;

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
    this.lastVotingX100 = Number.NaN;
    this.lastVotingZ100 = Number.NaN;
    this.lastVotingR100 = Number.NaN;
    this.lastVotingAgreeTotal = -1;
    this.lastVotingDisagreeTotal = -1;

    this.microSpriteMat.dispose();
    this.microHaloMat.dispose();
    for (const d of this.studyDomainDisposables) {
      d.dispose();
    }
    this.studyDomainDisposables.length = 0;
    this.studyBolts.length = 0;
  }
}
