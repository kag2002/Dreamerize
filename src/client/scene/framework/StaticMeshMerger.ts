import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface StaticMeshMergeOptions {
  excludeNames?: RegExp[];
  excludeUserDataKeys?: string[];
  groupByUserDataKey?: string;
  maxGroupVertices?: number;
  labelPrefix?: string;
  onMergedMeshCreated?: (mesh: THREE.Mesh, groupKeyValue: unknown) => void;
}

export interface StaticMeshMergeResult {
  mergedMeshes: number;
  resultingMeshes: number;
  savedDrawCalls: number;
}

const DEFAULT_EXCLUDE_USER_DATA_KEYS = [
  'artworkId',
  'artworkIds',
  'interactive',
  'interactiveProp',
  'clickable',
  'animated',
  'noMerge',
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

function hasExcludedUserData(
  userData: Record<string, unknown> | undefined,
  keys: string[],
): boolean {
  if (!userData) return false;
  for (let i = 0; i < keys.length; i++) {
    const val = userData[keys[i]];
    if (val !== undefined && val !== null && val !== false) return true;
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
    if (hasExcludedUserData(cur.userData as Record<string, unknown>, excludeKeys)) {
      return true;
    }
    cur = cur.parent;
  }
  return false;
}

function getAttributeSignature(geo: THREE.BufferGeometry): string {
  const keys = Object.keys(geo.attributes).sort();
  return keys
    .map((k) => {
      const attr = geo.attributes[k];
      return `${k}:${attr.itemSize}`;
    })
    .join('|');
}

interface Candidate {
  mesh: THREE.Mesh;
  material: THREE.Material;
  worldRelativeMatrix: THREE.Matrix4;
  attrSig: string;
  indexed: boolean;
  vertexCount: number;
  groupUserDataVal: unknown;
}

/**
 * Losslessly merges static leaf `THREE.Mesh` objects inside `root` grouped by
 * material, shadow/render flags, and compatible vertex attributes.
 * Preserves world transforms, materials, visibility, and skips animated,
 * instanced, skinned, multi-material, or interactive meshes.
 */
export function mergeStaticMeshesByMaterial(
  root: THREE.Object3D,
  options: StaticMeshMergeOptions = {},
): StaticMeshMergeResult {
  const excludeNames = options.excludeNames ?? [];
  const excludeKeys = options.excludeUserDataKeys
    ? [...DEFAULT_EXCLUDE_USER_DATA_KEYS, ...options.excludeUserDataKeys]
    : DEFAULT_EXCLUDE_USER_DATA_KEYS;
  const maxGroupVertices = options.maxGroupVertices ?? 180_000;
  const labelPrefix = options.labelPrefix ?? 'StaticMerged';

  root.updateMatrixWorld(true);
  const invRootWorld = root.matrixWorld.clone().invert();

  const groups = new Map<string, Candidate[]>();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj instanceof THREE.InstancedMesh) return;
    if (obj instanceof THREE.SkinnedMesh) return;
    if (obj.children.length > 0) return;
    if (Array.isArray(obj.material)) return;
    if (!obj.geometry || !obj.geometry.attributes.position) return;
    if (hasExcludedAncestor(obj, root, excludeNames, excludeKeys)) return;
    if (obj.geometry.morphAttributes && Object.keys(obj.geometry.morphAttributes).length > 0) {
      return;
    }

    const mat = obj.material;
    const matAny = mat as THREE.Material & { uuid: string };
    const attrSig = getAttributeSignature(obj.geometry);
    const indexed = obj.geometry.index !== null;
    const posCount = obj.geometry.attributes.position.count;
    const vertexCount = indexed ? obj.geometry.index!.count : posCount;

    const groupByKey = options.groupByUserDataKey;
    const groupUserDataVal = groupByKey ? obj.userData?.[groupByKey] : undefined;
    const groupKey = [
      matAny.uuid,
      obj.castShadow ? 'cs1' : 'cs0',
      obj.receiveShadow ? 'rs1' : 'rs0',
      `ro${obj.renderOrder}`,
      obj.frustumCulled ? 'fc1' : 'fc0',
      indexed ? 'idx' : 'non',
      attrSig,
      groupByKey ? `ud:${String(groupUserDataVal ?? '')}` : '',
    ].join('::');

    const worldRelativeMatrix = invRootWorld.clone().multiply(obj.matrixWorld);
    let list = groups.get(groupKey);
    if (!list) {
      list = [];
      groups.set(groupKey, list);
    }
    list.push({
      mesh: obj,
      material: mat,
      worldRelativeMatrix,
      attrSig,
      indexed,
      vertexCount,
      groupUserDataVal,
    });
  });

  const mergedContainer = new THREE.Group();
  mergedContainer.name = `${labelPrefix}_Group`;

  let mergedMeshes = 0;
  let resultingMeshes = 0;
  const toRemove: THREE.Mesh[] = [];
  const disposableGeos = new Set<THREE.BufferGeometry>();

  for (const [, list] of groups) {
    if (list.length < 2) continue;

    // Split into vertex-bounded batches so GPU index buffers stay safe and cullable
    let batch: Candidate[] = [];
    let batchVerts = 0;

    const flushBatch = () => {
      if (batch.length < 2) {
        batch = [];
        batchVerts = 0;
        return;
      }

      const geos: THREE.BufferGeometry[] = [];
      for (let i = 0; i < batch.length; i++) {
        const c = batch[i];
        const cloned = c.mesh.geometry.clone();
        cloned.applyMatrix4(c.worldRelativeMatrix);
        if (cloned.groups.length > 0) cloned.clearGroups();
        geos.push(cloned);
      }

      const merged = mergeGeometries(geos, false);
      for (let i = 0; i < geos.length; i++) {
        geos[i].dispose();
      }
      if (!merged) {
        batch = [];
        batchVerts = 0;
        return;
      }

      merged.computeBoundingBox();
      merged.computeBoundingSphere();

      const first = batch[0];
      const mergedMesh = new THREE.Mesh(merged, first.material);
      mergedMesh.name = `${labelPrefix}_${resultingMeshes}`;
      mergedMesh.castShadow = first.mesh.castShadow;
      mergedMesh.receiveShadow = first.mesh.receiveShadow;
      mergedMesh.renderOrder = first.mesh.renderOrder;
      mergedMesh.frustumCulled = first.mesh.frustumCulled;
      if (options.groupByUserDataKey && first.groupUserDataVal !== undefined) {
        mergedMesh.userData[options.groupByUserDataKey] = first.groupUserDataVal;
      }
      mergedMesh.matrixAutoUpdate = false;
      mergedMesh.updateMatrix();
      mergedContainer.add(mergedMesh);
      options.onMergedMeshCreated?.(mergedMesh, first.groupUserDataVal);

      for (let i = 0; i < batch.length; i++) {
        toRemove.push(batch[i].mesh);
        disposableGeos.add(batch[i].mesh.geometry);
      }
      mergedMeshes += batch.length;
      resultingMeshes += 1;
      batch = [];
      batchVerts = 0;
    };

    for (let i = 0; i < list.length; i++) {
      const cand = list[i];
      if (batch.length > 0 && batchVerts + cand.vertexCount > maxGroupVertices) {
        flushBatch();
      }
      batch.push(cand);
      batchVerts += cand.vertexCount;
    }
    flushBatch();
  }

  if (resultingMeshes === 0) {
    return { mergedMeshes: 0, resultingMeshes: 0, savedDrawCalls: 0 };
  }

  for (let i = 0; i < toRemove.length; i++) {
    const m = toRemove[i];
    m.parent?.remove(m);
  }
  // Only dispose geometries that are no longer referenced by any remaining mesh
  const stillUsed = new Set<THREE.BufferGeometry>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry) {
      stillUsed.add(obj.geometry);
    }
  });
  for (const geo of disposableGeos) {
    if (!stillUsed.has(geo)) geo.dispose();
  }

  root.add(mergedContainer);
  return {
    mergedMeshes,
    resultingMeshes,
    savedDrawCalls: Math.max(0, mergedMeshes - resultingMeshes),
  };
}
