import * as THREE from 'three';

export interface BatchStaticMeshOptions {
  excludeNames?: RegExp[];
  excludeUserDataKeys?: string[];
  maxGroupVertices?: number;
  minGroupSize?: number;
  labelPrefix?: string;
}

export interface BatchStaticMeshResult {
  batchedGroups: number;
  batchedMeshes: number;
  savedDrawCalls: number;
  disposedSourceGeometries: number;
}

const DEFAULT_EXCLUDE_USER_DATA_KEYS = [
  'artworkId',
  'artworkIds',
  'ceramicArtifactId',
  'catalogId',
  'interactive',
  'interactiveProp',
  'clickable',
  'animated',
  'noMerge',
  'noBatch',
  'exhibitId',
  'artifactId',
  'onClick',
  'dynamic',
];

function isExcludedByName(name: string, patterns: RegExp[]): boolean {
  if (!name || patterns.length === 0) return false;
  for (let i = 0; i < patterns.length; i++) {
    if (patterns[i].test(name)) return true;
  }
  return false;
}

function hasExcludedAncestor(
  node: THREE.Object3D,
  root: THREE.Object3D,
  excludeNames: RegExp[],
  excludeKeys: string[],
): boolean {
  let cur: THREE.Object3D | null = node;
  while (cur && cur !== root) {
    if (!cur.visible) return true;
    if (isExcludedByName(cur.name, excludeNames)) return true;
    const ud = cur.userData as Record<string, unknown> | undefined;
    if (ud) {
      for (let i = 0; i < excludeKeys.length; i++) {
        const val = ud[excludeKeys[i]];
        if (val !== undefined && val !== null && val !== false) return true;
      }
    }
    cur = cur.parent;
  }
  return false;
}

function getAttributeSignature(geo: THREE.BufferGeometry): string {
  return Object.keys(geo.attributes)
    .sort()
    .map((k) => `${k}:${geo.attributes[k].itemSize}`)
    .join('|');
}

interface BatchCandidate {
  mesh: THREE.Mesh;
  material: THREE.Material;
  relMatrix: THREE.Matrix4;
  vertexCount: number;
  indexCount: number;
  castShadow: boolean;
  receiveShadow: boolean;
  renderOrder: number;
}

/**
 * Groups eligible static leaf `THREE.Mesh` objects sharing the same opaque
 * material and vertex layout into `THREE.BatchedMesh` instances (Three r173+),
 * preserving per-object frustum culling while collapsing draw calls.
 */
export function batchStaticMeshesByMaterial(
  root: THREE.Object3D,
  options: BatchStaticMeshOptions = {},
): BatchStaticMeshResult {
  if (typeof THREE.BatchedMesh !== 'function') {
    return { batchedGroups: 0, batchedMeshes: 0, savedDrawCalls: 0, disposedSourceGeometries: 0 };
  }

  const excludeNames = options.excludeNames ?? [];
  const excludeKeys = options.excludeUserDataKeys
    ? [...DEFAULT_EXCLUDE_USER_DATA_KEYS, ...options.excludeUserDataKeys]
    : DEFAULT_EXCLUDE_USER_DATA_KEYS;
  const maxGroupVertices = options.maxGroupVertices ?? 250_000;
  // Each BatchedMesh allocates internal matrices/indirect DataTextures, so batch only larger groups (>= 8).
  const minGroupSize = Math.max(2, options.minGroupSize ?? 8);
  const labelPrefix = options.labelPrefix ?? 'BatchedStatic';

  root.updateMatrixWorld(true);
  const invRootWorld = root.matrixWorld.clone().invert();
  const geoRefCounts = new Map<string, number>();
  const groups = new Map<string, BatchCandidate[]>();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.geometry) {
      geoRefCounts.set(obj.geometry.uuid, (geoRefCounts.get(obj.geometry.uuid) ?? 0) + 1);
    }
    if (obj instanceof THREE.InstancedMesh) return;
    if (obj instanceof THREE.SkinnedMesh) return;
    if (obj instanceof THREE.BatchedMesh) return;
    if (obj.children.length > 0) return;
    if (Array.isArray(obj.material)) return;

    const mat = obj.material;
    if (!mat || (mat as THREE.ShaderMaterial).isShaderMaterial) return;
    if (mat.transparent) return;

    const geo = obj.geometry;
    if (!geo || !geo.attributes.position) return;
    if (geo.morphAttributes && Object.keys(geo.morphAttributes).length > 0) return;
    if (hasExcludedAncestor(obj, root, excludeNames, excludeKeys)) return;

    const indexed = geo.index !== null;
    const key = [
      mat.uuid,
      obj.castShadow ? 1 : 0,
      obj.receiveShadow ? 1 : 0,
      obj.renderOrder,
      indexed ? 1 : 0,
      getAttributeSignature(geo),
    ].join('::');

    const relMatrix = new THREE.Matrix4().multiplyMatrices(invRootWorld, obj.matrixWorld);
    const candidate: BatchCandidate = {
      mesh: obj,
      material: mat,
      relMatrix,
      vertexCount: geo.attributes.position.count,
      indexCount: geo.index ? geo.index.count : 0,
      castShadow: obj.castShadow,
      receiveShadow: obj.receiveShadow,
      renderOrder: obj.renderOrder,
    };

    let list = groups.get(key);
    if (!list) {
      list = [];
      groups.set(key, list);
    }
    list.push(candidate);
  });

  let batchedGroups = 0;
  let batchedMeshes = 0;
  let savedDrawCalls = 0;
  let disposedSourceGeometries = 0;
  let groupIdx = 0;

  for (const list of groups.values()) {
    if (list.length < minGroupSize) continue;

    // Partition into vertex-budgeted chunks
    const chunks: BatchCandidate[][] = [];
    let current: BatchCandidate[] = [];
    let curVerts = 0;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (current.length > 0 && curVerts + c.vertexCount > maxGroupVertices) {
        chunks.push(current);
        current = [];
        curVerts = 0;
      }
      current.push(c);
      curVerts += c.vertexCount;
    }
    if (current.length > 0) chunks.push(current);

    for (const chunk of chunks) {
      if (chunk.length < minGroupSize) continue;
      try {
        const uniqueGeos = new Map<string, THREE.BufferGeometry>();
        let maxVerts = 0;
        let maxIndices = 0;
        for (const c of chunk) {
          const g = c.mesh.geometry;
          if (!uniqueGeos.has(g.uuid)) {
            uniqueGeos.set(g.uuid, g);
            maxVerts += c.vertexCount;
            maxIndices += c.indexCount;
          }
        }

        const first = chunk[0];
        const batched = new THREE.BatchedMesh(
          chunk.length,
          Math.max(1, maxVerts),
          Math.max(0, maxIndices),
          first.material,
        );
        batched.name = `${labelPrefix}_${groupIdx++}`;
        batched.perObjectFrustumCulled = true;
        batched.sortObjects = false;
        batched.castShadow = first.castShadow;
        batched.receiveShadow = first.receiveShadow;
        batched.renderOrder = first.renderOrder;

        const geoIdMap = new Map<string, number>();
        for (const [uuid, geo] of uniqueGeos.entries()) {
          geoIdMap.set(uuid, batched.addGeometry(geo));
        }
        for (const c of chunk) {
          const geoId = geoIdMap.get(c.mesh.geometry.uuid);
          if (geoId === undefined) continue;
          const instanceId = batched.addInstance(geoId);
          batched.setMatrixAt(instanceId, c.relMatrix);
        }

        batched.computeBoundingBox();
        batched.computeBoundingSphere();
        root.add(batched);

        for (const c of chunk) {
          c.mesh.parent?.remove(c.mesh);
          const geo = c.mesh.geometry;
          const remaining = (geoRefCounts.get(geo.uuid) ?? 1) - 1;
          geoRefCounts.set(geo.uuid, remaining);
          if (remaining === 0) {
            geo.dispose();
            disposedSourceGeometries += 1;
          }
        }

        batchedGroups += 1;
        batchedMeshes += chunk.length;
        savedDrawCalls += chunk.length - 1;
      } catch {
        // Leave original meshes intact if BatchedMesh rejects a geometry layout
      }
    }
  }

  return { batchedGroups, batchedMeshes, savedDrawCalls, disposedSourceGeometries };
}
