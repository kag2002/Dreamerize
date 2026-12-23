import * as THREE from 'three';

export type VietnamPhotoTextureKey =
  | 'karstLimestone'
  | 'caveStalactite'
  | 'highlandGranite'
  | 'highlandTerrain'
  | 'mossyAncientStone'
  | 'agedBrick'
  | 'terracottaRoof'
  | 'treeBark'
  | 'agedPlaster'
  | 'darkIronwood'
  | 'heritagePaver';

const PHOTO_TEXTURE_URLS: Record<VietnamPhotoTextureKey, string> = {
  karstLimestone: '/textures/vietnam/karst-limestone.jpg',
  caveStalactite: '/textures/vietnam/cave-stalactite.jpg',
  highlandGranite: '/textures/vietnam/highland-granite.jpg',
  highlandTerrain: '/textures/vietnam/highland-terrain.jpg',
  mossyAncientStone: '/textures/vietnam/mossy-ancient-stone.jpg',
  agedBrick: '/textures/vietnam/aged-brick.jpg',
  terracottaRoof: '/textures/vietnam/terracotta-roof.jpg',
  treeBark: '/textures/vietnam/tree-bark.jpg',
  agedPlaster: '/textures/vietnam/aged-plaster.jpg',
  darkIronwood: '/textures/vietnam/dark-ironwood.jpg',
  heritagePaver: '/textures/vietnam/heritage-paver.jpg',
};

const baseTextureCache = new Map<VietnamPhotoTextureKey, THREE.Texture>();
let sharedLoader: THREE.TextureLoader | null = null;

function getLoader(): THREE.TextureLoader {
  if (!sharedLoader) {
    sharedLoader = new THREE.TextureLoader();
  }
  return sharedLoader;
}

/**
 * Returns a cached seamless photo texture configured for tiling.
 * Pass `repeatX` / `repeatY` to get a lightweight cloned UV-repeat handle sharing the same GPU image.
 */
export function getVietnamPhotoTexture(
  key: VietnamPhotoTextureKey,
  repeatX = 1,
  repeatY = 1
): THREE.Texture {
  let base = baseTextureCache.get(key);
  if (!base) {
    base = getLoader().load(PHOTO_TEXTURE_URLS[key]);
    base.wrapS = THREE.RepeatWrapping;
    base.wrapT = THREE.RepeatWrapping;
    base.colorSpace = THREE.SRGBColorSpace;
    base.anisotropy = 4;
    baseTextureCache.set(key, base);
  }

  if (repeatX === 1 && repeatY === 1) {
    return base;
  }

  const clone = base.clone();
  clone.wrapS = THREE.RepeatWrapping;
  clone.wrapT = THREE.RepeatWrapping;
  clone.colorSpace = THREE.SRGBColorSpace;
  clone.anisotropy = 4;
  clone.repeat.set(repeatX, repeatY);
  clone.needsUpdate = true;
  return clone;
}

export interface ApplyVietnamPhotoOptions {
  repeatX?: number;
  repeatY?: number;
  bumpScale?: number;
  roughness?: number;
  tintHex?: number;
}

/**
 * Wraps a MeshStandardMaterial with a seamless photorealistic Vietnam surface texture + bump depth.
 * Keeps vertexColors / existing material flags intact and shares the underlying GPU image.
 */
export function applyVietnamPhotoTexture(
  mat: THREE.MeshStandardMaterial,
  key: VietnamPhotoTextureKey,
  options: ApplyVietnamPhotoOptions = {}
): THREE.MeshStandardMaterial {
  const { repeatX = 2, repeatY = 2, bumpScale = 0.28, roughness, tintHex } = options;
  const tex = getVietnamPhotoTexture(key, repeatX, repeatY);
  mat.map = tex;
  mat.bumpMap = tex;
  mat.bumpScale = bumpScale;
  if (roughness !== undefined) {
    mat.roughness = roughness;
  }
  if (tintHex !== undefined) {
    mat.color.setHex(tintHex);
  }
  mat.needsUpdate = true;
  return mat;
}
