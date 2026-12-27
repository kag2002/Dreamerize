import * as THREE from 'three';

export interface ReleaseCpuBuffersOptions {
  excludeMeshes?: ReadonlySet<THREE.Object3D>;
  excludeNames?: RegExp[];
  excludeUserDataKeys?: string[];
}

export interface ReleaseCpuBuffersResult {
  scheduledGeometries: number;
  estimatedFreedBytes: number;
  estimatedFreedMB: number;
}

const DEFAULT_EXCLUDE_KEYS = [
  'artworkId',
  'artworkIds',
  'ceramicArtifactId',
  'catalogId',
  'interactive',
  'interactiveProp',
  'clickable',
  'animated',
  'dynamic',
  'keepCpuBuffer',
];

function hasExcludedFlag(
  node: THREE.Object3D,
  root: THREE.Object3D,
  excludeMeshes: ReadonlySet<THREE.Object3D> | undefined,
  excludeNames: RegExp[],
  excludeKeys: string[],
): boolean {
  let cur: THREE.Object3D | null = node;
  while (cur && cur !== root) {
    if (excludeMeshes?.has(cur)) return true;
    const curName = cur.name;
    if (curName && excludeNames.some((re) => re.test(curName))) return true;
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

const SAFE_STATIC_ATTR_NAMES = new Set([
  'position',
  'normal',
  'uv',
  'uv1',
  'color',
  'tangent',
]);

function clearStaticAttributeArray(attr: THREE.BufferAttribute): void {
  const ctor = attr.array.constructor as new (len: number) => THREE.TypedArray;
  attr.array = new ctor(0);
}

export interface QuantizeFloat16Result {
  quantizedGeometries: number;
  quantizedAttributes: number;
  savedGpuBytes: number;
  savedGpuMB: number;
}

const DEFAULT_FLOAT16_UV_MAX = 32;

function canQuantizeUvToHalfFloat(arr: Float32Array, limit = DEFAULT_FLOAT16_UV_MAX): boolean {
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    if (!Number.isFinite(v) || Math.abs(v) > limit) {
      return false;
    }
  }
  return true;
}

function collectSafeStaticGeometries(
  root: THREE.Object3D,
  options: ReleaseCpuBuffersOptions,
): THREE.BufferGeometry[] {
  const excludeNames = options.excludeNames ?? [];
  const excludeKeys = options.excludeUserDataKeys
    ? [...DEFAULT_EXCLUDE_KEYS, ...options.excludeUserDataKeys]
    : DEFAULT_EXCLUDE_KEYS;

  const protectedGeoUuids = new Set<string>();
  const candidates = new Set<THREE.BufferGeometry>();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (typeof THREE.BatchedMesh === 'function' && obj instanceof THREE.BatchedMesh) return;
    const geo = obj.geometry;
    if (!geo) return;

    const posAttr = geo.attributes.position;
    const isUnsafeMesh =
      obj instanceof THREE.SkinnedMesh ||
      (geo.morphAttributes && Object.keys(geo.morphAttributes).length > 0) ||
      (posAttr instanceof THREE.BufferAttribute && posAttr.usage !== THREE.StaticDrawUsage) ||
      hasExcludedFlag(obj, root, options.excludeMeshes, excludeNames, excludeKeys);

    if (isUnsafeMesh) {
      protectedGeoUuids.add(geo.uuid);
      return;
    }
    candidates.add(geo);
  });

  const safe: THREE.BufferGeometry[] = [];
  for (const geo of candidates) {
    if (!protectedGeoUuids.has(geo.uuid)) {
      safe.push(geo);
    }
  }
  return safe;
}

/**
 * Converts eligible static `normal` and in-range `uv` Float32 attributes to
 * `Float16BufferAttribute`, halving their GPU VRAM footprint on mobile/tablet.
 * Skips tiled UVs outside [-32, 32], dynamic buffers, instanced/interleaved
 * attributes, skinned/morph geometries, and interactive/shared geometries.
 */
export function quantizeStaticAttributesToFloat16(
  root: THREE.Object3D,
  options: ReleaseCpuBuffersOptions = {},
): QuantizeFloat16Result {
  if (
    typeof THREE.Float16BufferAttribute !== 'function' ||
    typeof THREE.DataUtils?.toHalfFloat !== 'function'
  ) {
    return {
      quantizedGeometries: 0,
      quantizedAttributes: 0,
      savedGpuBytes: 0,
      savedGpuMB: 0,
    };
  }

  const safeGeometries = collectSafeStaticGeometries(root, options);
  let quantizedGeometries = 0;
  let quantizedAttributes = 0;
  let savedGpuBytes = 0;

  for (const geo of safeGeometries) {
    let geoChanged = false;

    const normalAttr = geo.attributes.normal;
    if (
      normalAttr instanceof THREE.BufferAttribute &&
      !(normalAttr instanceof THREE.InstancedBufferAttribute) &&
      !(normalAttr instanceof THREE.InterleavedBufferAttribute) &&
      !(normalAttr instanceof THREE.Float16BufferAttribute) &&
      normalAttr.usage === THREE.StaticDrawUsage &&
      normalAttr.itemSize === 3 &&
      normalAttr.array instanceof Float32Array &&
      normalAttr.array.length > 0
    ) {
      const src = normalAttr.array;
      const dst = new Uint16Array(src.length);
      for (let i = 0; i < src.length; i++) {
        dst[i] = THREE.DataUtils.toHalfFloat(src[i]);
      }
      const halfAttr = new THREE.Float16BufferAttribute(dst, 3, normalAttr.normalized);
      halfAttr.setUsage(THREE.StaticDrawUsage);
      geo.setAttribute('normal', halfAttr);
      savedGpuBytes += src.byteLength - dst.byteLength;
      quantizedAttributes += 1;
      geoChanged = true;
    }

    const uvAttr = geo.attributes.uv;
    if (
      uvAttr instanceof THREE.BufferAttribute &&
      !(uvAttr instanceof THREE.InstancedBufferAttribute) &&
      !(uvAttr instanceof THREE.InterleavedBufferAttribute) &&
      !(uvAttr instanceof THREE.Float16BufferAttribute) &&
      uvAttr.usage === THREE.StaticDrawUsage &&
      uvAttr.itemSize === 2 &&
      uvAttr.array instanceof Float32Array &&
      uvAttr.array.length > 0 &&
      canQuantizeUvToHalfFloat(uvAttr.array)
    ) {
      const src = uvAttr.array;
      const dst = new Uint16Array(src.length);
      for (let i = 0; i < src.length; i++) {
        dst[i] = THREE.DataUtils.toHalfFloat(src[i]);
      }
      const halfAttr = new THREE.Float16BufferAttribute(dst, 2, uvAttr.normalized);
      halfAttr.setUsage(THREE.StaticDrawUsage);
      geo.setAttribute('uv', halfAttr);
      savedGpuBytes += src.byteLength - dst.byteLength;
      quantizedAttributes += 1;
      geoChanged = true;
    }

    if (geoChanged) {
      quantizedGeometries += 1;
    }
  }

  return {
    quantizedGeometries,
    quantizedAttributes,
    savedGpuBytes,
    savedGpuMB: Number((savedGpuBytes / (1024 * 1024)).toFixed(2)),
  };
}

/**
 * Uses Three.js `BufferAttribute.onUpload` to release CPU-side TypedArrays
 * immediately after `gl.bufferData` uploads them to GPU VRAM.
 *
 * Skips dynamic attributes, interleaved buffers, morph/skinned geometries,
 * and interactive/raycastable objects. Always precomputes bounding volumes
 * before scheduling cleanup so frustum culling stays accurate.
 */
export function releaseStaticCpuGeometryBuffers(
  root: THREE.Object3D,
  options: ReleaseCpuBuffersOptions = {},
): ReleaseCpuBuffersResult {
  const safeGeometries = collectSafeStaticGeometries(root, options);

  let scheduledGeometries = 0;
  let estimatedFreedBytes = 0;

  for (const geo of safeGeometries) {
    // Ensure CPU frustum culling bounds exist before vertex arrays are released.
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (!geo.boundingSphere) geo.computeBoundingSphere();

    let geoBytes = 0;
    let touched = false;

    const attrNames = Object.keys(geo.attributes);
    for (let i = 0; i < attrNames.length; i++) {
      const attrName = attrNames[i];
      if (!SAFE_STATIC_ATTR_NAMES.has(attrName)) continue;
      const raw = geo.attributes[attrName];
      if (!(raw instanceof THREE.BufferAttribute)) continue;
      if (raw instanceof THREE.InstancedBufferAttribute) continue;
      if (raw instanceof THREE.InterleavedBufferAttribute) continue;
      if (raw.usage !== THREE.StaticDrawUsage) continue;
      if (!raw.array || raw.array.byteLength === 0) continue;

      geoBytes += raw.array.byteLength;
      raw.onUpload(function onStaticAttrUpload(this: THREE.BufferAttribute) {
        clearStaticAttributeArray(this);
      });
      touched = true;
    }

    const idx = geo.index;
    if (
      idx instanceof THREE.BufferAttribute &&
      idx.usage === THREE.StaticDrawUsage &&
      idx.array &&
      idx.array.byteLength > 0
    ) {
      geoBytes += idx.array.byteLength;
      idx.onUpload(function onStaticIndexUpload(this: THREE.BufferAttribute) {
        clearStaticAttributeArray(this);
      });
      touched = true;
    }

    if (touched) {
      scheduledGeometries += 1;
      estimatedFreedBytes += geoBytes;
    }
  }

  return {
    scheduledGeometries,
    estimatedFreedBytes,
    estimatedFreedMB: Number((estimatedFreedBytes / (1024 * 1024)).toFixed(2)),
  };
}
