import * as THREE from 'three';
import { clamp01, smoothstep } from './math';

export interface BakedAoOptions {
  groundStrength?: number;
  cavityStrength?: number;
  groundHeight?: number;
  minAo?: number;
  excludeNames?: RegExp[];
  excludeUserDataKeys?: string[];
}

export interface BakedAoResult {
  processedGeometries: number;
  darkenedVertices: number;
}

const DEFAULT_EXCLUDE_KEYS = [
  'artworkId',
  'artworkIds',
  'ceramicArtifactId',
  'interactive',
  'clickable',
  'animated',
  'dynamic',
  'noBakedAo',
];


function isExcluded(
  node: THREE.Object3D,
  root: THREE.Object3D,
  excludeNames: RegExp[],
  excludeKeys: string[],
): boolean {
  let cur: THREE.Object3D | null = node;
  while (cur && cur !== root) {
    const curName = cur.name;
    if (curName && excludeNames.some((re) => re.test(curName))) return true;
    const ud = cur.userData as Record<string, unknown> | undefined;
    if (ud) {
      for (let i = 0; i < excludeKeys.length; i++) {
        const v = ud[excludeKeys[i]];
        if (v !== undefined && v !== null && v !== false) return true;
      }
    }
    cur = cur.parent;
  }
  return false;
}

/**
 * Bakes lightweight ground-contact and hemisphere cavity Ambient Occlusion
 * directly into existing `color` vertex attributes at zero runtime GPU cost.
 * Only touches static opaque meshes whose material already enables `vertexColors`
 * so shader permutations and untinted materials remain completely unchanged.
 */
export function applyBakedGroundAndCavityAO(
  root: THREE.Object3D,
  options: BakedAoOptions = {},
): BakedAoResult {
  const groundStrength = options.groundStrength ?? 0.22;
  const cavityStrength = options.cavityStrength ?? 0.14;
  const groundHeight = options.groundHeight ?? 0.85;
  const minAo = options.minAo ?? 0.62;
  const excludeNames = options.excludeNames ?? [];
  const excludeKeys = options.excludeUserDataKeys
    ? [...DEFAULT_EXCLUDE_KEYS, ...options.excludeUserDataKeys]
    : DEFAULT_EXCLUDE_KEYS;

  const processed = new Set<string>();
  let processedGeometries = 0;
  let darkenedVertices = 0;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj instanceof THREE.InstancedMesh) return;
    if (obj instanceof THREE.SkinnedMesh) return;
    if (typeof THREE.BatchedMesh === 'function' && obj instanceof THREE.BatchedMesh) return;
    if (Array.isArray(obj.material)) return;

    const mat = obj.material as THREE.Material & {
      vertexColors?: boolean;
      transparent?: boolean;
      isShaderMaterial?: boolean;
    };
    if (!mat || mat.isShaderMaterial || mat.transparent || !mat.vertexColors) return;
    if (isExcluded(obj, root, excludeNames, excludeKeys)) return;

    const geo = obj.geometry;
    if (!geo || processed.has(geo.uuid)) return;
    const pos = geo.attributes.position;
    const col = geo.attributes.color;
    if (!(pos instanceof THREE.BufferAttribute) || !(col instanceof THREE.BufferAttribute)) return;
    if (pos.count === 0 || pos.count !== col.count) return;
    if (col.usage !== THREE.StaticDrawUsage) return;

    // Avoid baking the same geometry twice if invoked across rebuilds
    if (geo.userData?.bakedGroundAoApplied) return;

    const norm = geo.attributes.normal;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bb = geo.boundingBox;
    if (!bb) return;

    const minY = bb.min.y;
    const heightSpan = Math.max(0.25, bb.max.y - minY);
    const effGroundHeight = Math.min(groundHeight, heightSpan * 0.6);

    for (let i = 0; i < pos.count; i++) {
      const ly = pos.getY(i) - minY;
      const gFactor = smoothstep(0, effGroundHeight, ly);
      const groundAo = 1 - groundStrength * (1 - gFactor);

      let skyAo = 1;
      if (norm instanceof THREE.BufferAttribute) {
        const ny = norm.getY(i);
        const hemi = clamp01(ny * 0.5 + 0.5);
        skyAo = 1 - cavityStrength * (1 - hemi);
      }

      const ao = Math.max(minAo, Math.min(1, groundAo * skyAo));
      if (ao < 0.999) {
        col.setXYZ(i, col.getX(i) * ao, col.getY(i) * ao, col.getZ(i) * ao);
        darkenedVertices += 1;
      }
    }

    col.needsUpdate = true;
    geo.userData = { ...geo.userData, bakedGroundAoApplied: true };
    processed.add(geo.uuid);
    processedGeometries += 1;
  });

  return { processedGeometries, darkenedVertices };
}
