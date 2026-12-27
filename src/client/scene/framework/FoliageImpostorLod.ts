import * as THREE from 'three';

export interface FoliageImpostorLodOptions {
  lodDistance?: number;
  maxDistance?: number;
  minTotalTriangles?: number;
  minBaseTriangles?: number;
  minInstanceCount?: number;
  moveThreshold?: number;
  namePattern?: RegExp;
  excludePattern?: RegExp;
}

interface LodEntry {
  source: THREE.InstancedMesh;
  impostor: THREE.InstancedMesh;
  impostorGeo: THREE.BufferGeometry;
  impostorMat: THREE.MeshLambertMaterial;
  totalCount: number;
  origMatrices: Float32Array;
  origColors: Float32Array | null;
  lastNearCount: number;
  lastFarCount: number;
}

const DEFAULT_NAME_PAT = /Tree|Pine|Sugi|Bamboo|Grove|Canopy|Leaf|Leaves|Bush|Shrub|Palm|Cherry|Sakura|Cedar|Cypress|Foliage|Clump/i;
const DEFAULT_EXCLUDE_PAT = /Boid|Bird|Butterfly|Lantern|Mote|Particle|Ripple|Fish|Trout|Cloud|Star|Avatar/i;

function createCrossedQuadImpostorGeometry(
  width: number,
  height: number,
  centerY: number,
): THREE.BufferGeometry {
  const hw = Math.max(0.35, width * 0.48);
  const y0 = centerY - height * 0.5;
  const y1 = centerY + height * 0.5;

  // Two crossed vertical quads = 8 vertices, 4 triangles (12 indices)
  const positions = new Float32Array([
    // Quad 1 (XY plane)
    -hw, y0, 0,
     hw, y0, 0,
     hw, y1, 0,
    -hw, y1, 0,
    // Quad 2 (ZY plane)
    0, y0, -hw,
    0, y0,  hw,
    0, y1,  hw,
    0, y1, -hw,
  ]);
  const normals = new Float32Array([
    0, 0.35, 0.93,
    0, 0.35, 0.93,
    0, 0.7,  0.71,
    0, 0.7,  0.71,
    0.93, 0.35, 0,
    0.93, 0.35, 0,
    0.71, 0.7,  0,
    0.71, 0.7,  0,
  ]);
  const indices = new Uint16Array([
    0, 1, 2, 0, 2, 3,
    4, 5, 6, 4, 6, 7,
  ]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function hasCustomInstancedAttribute(geo: THREE.BufferGeometry): boolean {
  const attrs = geo.attributes;
  for (const key of Object.keys(attrs)) {
    if (attrs[key] instanceof THREE.InstancedBufferAttribute) {
      return true;
    }
  }
  return false;
}

function sampleTintColor(source: THREE.InstancedMesh): THREE.Color {
  const mat = Array.isArray(source.material) ? source.material[0] : source.material;
  const stdColor = (mat as THREE.MeshStandardMaterial | undefined)?.color;
  if (stdColor instanceof THREE.Color) {
    return stdColor.clone().multiplyScalar(0.92);
  }
  return new THREE.Color(0x3a5a3c);
}

/**
 * Dynamically partitions heavy static `InstancedMesh` foliage/trees into:
 * - Near full-detail instances (`dist <= lodDistance`)
 * - Far 4-triangle crossed-quad impostor instances (`lodDistance < dist <= maxDistance`)
 * Slashes triangle throughput by 5x-10x on mobile while keeping distant forests dense.
 */
export class FoliageImpostorLodController {
  private readonly lodDistance: number;
  private readonly maxDistance: number;
  private readonly minTotalTriangles: number;
  private readonly minBaseTriangles: number;
  private readonly minInstanceCount: number;
  private readonly moveThresholdSq: number;
  private readonly namePattern: RegExp;
  private readonly excludePattern: RegExp;

  private readonly entries: LodEntry[] = [];
  private readonly registered = new WeakSet<THREE.InstancedMesh>();
  private readonly lastCamPos = new THREE.Vector3(Infinity, Infinity, Infinity);
  private readonly localCam = new THREE.Vector3();
  private readonly invMat = new THREE.Matrix4();

  constructor(options: FoliageImpostorLodOptions = {}) {
    this.lodDistance = options.lodDistance ?? 85;
    this.maxDistance = options.maxDistance ?? 420;
    this.minTotalTriangles = options.minTotalTriangles ?? 120_000;
    this.minBaseTriangles = options.minBaseTriangles ?? 60;
    this.minInstanceCount = options.minInstanceCount ?? 40;
    const moveThreshold = options.moveThreshold ?? 10;
    this.moveThresholdSq = moveThreshold * moveThreshold;
    this.namePattern = options.namePattern ?? DEFAULT_NAME_PAT;
    this.excludePattern = options.excludePattern ?? DEFAULT_EXCLUDE_PAT;
  }

  public registerFromRoot(root: THREE.Object3D): number {
    let added = 0;
    root.traverse((obj) => {
      if (!(obj instanceof THREE.InstancedMesh)) return;
      if (this.registered.has(obj)) return;
      if (obj.count < this.minInstanceCount) return;

      const geo = obj.geometry;
      if (!geo || !geo.attributes.position) return;
      if (hasCustomInstancedAttribute(geo)) return;
      if (obj.userData?.animated || obj.userData?.dynamic || obj.userData?.noImpostorLod) return;

      const idx = geo.index;
      const baseTris = idx ? idx.count / 3 : geo.attributes.position.count / 3;
      const totalTris = baseTris * obj.count;
      if (baseTris < this.minBaseTriangles || totalTris < this.minTotalTriangles) return;

      const label = `${obj.name || ''} ${obj.parent?.name || ''}`;
      if (this.excludePattern.test(label)) return;
      if (!this.namePattern.test(label) && totalTris < 250_000) return;

      if (!geo.boundingBox) geo.computeBoundingBox();
      const bb = geo.boundingBox;
      if (!bb) return;
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      bb.getSize(size);
      bb.getCenter(center);
      const width = Math.max(size.x, size.z);
      const height = Math.max(0.5, size.y);

      const impostorGeo = createCrossedQuadImpostorGeometry(width, height, center.y);
      const impostorMat = new THREE.MeshLambertMaterial({
        color: sampleTintColor(obj),
        side: THREE.DoubleSide,
        fog: true,
      });

      const impostor = new THREE.InstancedMesh(impostorGeo, impostorMat, obj.count);
      impostor.name = `${obj.name || 'Foliage'}_ImpostorLOD`;
      impostor.castShadow = false;
      impostor.receiveShadow = false;
      impostor.frustumCulled = false;
      impostor.position.copy(obj.position);
      impostor.quaternion.copy(obj.quaternion);
      impostor.scale.copy(obj.scale);
      impostor.userData.isImpostorLod = true;

      if (obj.instanceColor) {
        impostor.instanceColor = new THREE.InstancedBufferAttribute(
          new Float32Array(obj.instanceColor.array.length),
          3,
        );
      }

      const parent = obj.parent ?? root;
      parent.add(impostor);

      const origMatrices = new Float32Array(obj.instanceMatrix.array as Float32Array);
      const origColors = obj.instanceColor
        ? new Float32Array(obj.instanceColor.array as Float32Array)
        : null;

      this.registered.add(obj);
      this.registered.add(impostor);
      this.entries.push({
        source: obj,
        impostor,
        impostorGeo,
        impostorMat,
        totalCount: obj.count,
        origMatrices,
        origColors,
        lastNearCount: obj.count,
        lastFarCount: 0,
      });
      added += 1;
    });

    if (added > 0) {
      this.lastCamPos.set(Infinity, Infinity, Infinity);
    }
    return added;
  }

  public update(cameraPos: THREE.Vector3, force = false): void {
    if (this.entries.length === 0) return;
    const dxCam = cameraPos.x - this.lastCamPos.x;
    const dzCam = cameraPos.z - this.lastCamPos.z;
    if (!force && dxCam * dxCam + dzCam * dzCam < this.moveThresholdSq) {
      return;
    }
    this.lastCamPos.copy(cameraPos);

    const lodSq = this.lodDistance * this.lodDistance;
    const maxSq = this.maxDistance * this.maxDistance;

    for (let e = 0; e < this.entries.length; e++) {
      const entry = this.entries[e];
      if (!entry.source.parent) continue;

      entry.source.updateWorldMatrix(true, false);
      this.invMat.copy(entry.source.matrixWorld).invert();
      this.localCam.copy(cameraPos).applyMatrix4(this.invMat);

      const cx = this.localCam.x;
      const cz = this.localCam.z;
      const origM = entry.origMatrices;
      const origC = entry.origColors;
      const srcM = entry.source.instanceMatrix.array as Float32Array;
      const impM = entry.impostor.instanceMatrix.array as Float32Array;
      const srcC = entry.source.instanceColor?.array as Float32Array | undefined;
      const impC = entry.impostor.instanceColor?.array as Float32Array | undefined;

      let nearIdx = 0;
      let farIdx = 0;

      for (let i = 0; i < entry.totalCount; i++) {
        const mOff = i * 16;
        const ix = origM[mOff + 12];
        const iz = origM[mOff + 14];
        const distSq = (ix - cx) * (ix - cx) + (iz - cz) * (iz - cz);

        if (distSq <= lodSq) {
          const dstOff = nearIdx * 16;
          for (let k = 0; k < 16; k++) srcM[dstOff + k] = origM[mOff + k];
          if (origC && srcC) {
            const cSrc = i * 3;
            const cDst = nearIdx * 3;
            srcC[cDst] = origC[cSrc];
            srcC[cDst + 1] = origC[cSrc + 1];
            srcC[cDst + 2] = origC[cSrc + 2];
          }
          nearIdx += 1;
        } else if (distSq <= maxSq) {
          const dstOff = farIdx * 16;
          for (let k = 0; k < 16; k++) impM[dstOff + k] = origM[mOff + k];
          if (origC && impC) {
            const cSrc = i * 3;
            const cDst = farIdx * 3;
            impC[cDst] = origC[cSrc];
            impC[cDst + 1] = origC[cSrc + 1];
            impC[cDst + 2] = origC[cSrc + 2];
          }
          farIdx += 1;
        }
      }

      entry.source.count = nearIdx;
      entry.source.instanceMatrix.needsUpdate = true;
      if (entry.source.instanceColor) entry.source.instanceColor.needsUpdate = true;

      entry.impostor.count = farIdx;
      entry.impostor.visible = farIdx > 0;
      entry.impostor.instanceMatrix.needsUpdate = true;
      if (entry.impostor.instanceColor) entry.impostor.instanceColor.needsUpdate = true;

      entry.lastNearCount = nearIdx;
      entry.lastFarCount = farIdx;
    }
  }

  public getEntryCount(): number {
    return this.entries.length;
  }

  public getStats(): { registeredMeshes: number; nearInstances: number; farImpostors: number } {
    let nearInstances = 0;
    let farImpostors = 0;
    for (const e of this.entries) {
      nearInstances += e.lastNearCount;
      farImpostors += e.lastFarCount;
    }
    return {
      registeredMeshes: this.entries.length,
      nearInstances,
      farImpostors,
    };
  }

  public unregisterGroup(group: THREE.Object3D): void {
    const owned = new Set<THREE.Object3D>();
    group.traverse((o) => owned.add(o));
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const entry = this.entries[i];
      if (owned.has(entry.source)) {
        entry.impostor.parent?.remove(entry.impostor);
        entry.impostorGeo.dispose();
        entry.impostorMat.dispose();
        this.entries.splice(i, 1);
      }
    }
  }

  public dispose(): void {
    for (const entry of this.entries) {
      entry.source.instanceMatrix.array.set(entry.origMatrices);
      entry.source.count = entry.totalCount;
      entry.source.instanceMatrix.needsUpdate = true;
      if (entry.origColors && entry.source.instanceColor) {
        entry.source.instanceColor.array.set(entry.origColors);
        entry.source.instanceColor.needsUpdate = true;
      }
      entry.impostor.parent?.remove(entry.impostor);
      entry.impostorGeo.dispose();
      entry.impostorMat.dispose();
    }
    this.entries.length = 0;
    this.lastCamPos.set(Infinity, Infinity, Infinity);
  }
}
