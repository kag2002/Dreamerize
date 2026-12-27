import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { KTX2_AVAILABLE_URLS } from './ktx2Manifest';

export interface Ktx2TextureOptions {
  wrapS?: THREE.Wrapping;
  wrapT?: THREE.Wrapping;
  colorSpace?: THREE.ColorSpace;
  anisotropy?: number;
  repeatX?: number;
  repeatY?: number;
}

const TRANSCODER_PATH = '/libs/basis/';
let sharedKtx2Loader: KTX2Loader | null = null;
let sharedTextureLoader: THREE.TextureLoader | null = null;
let ktx2Supported = false;
const availableKtx2Urls = new Set<string>(KTX2_AVAILABLE_URLS);

/**
 * Registers known pre-compressed `.ktx2` asset URLs (e.g. from `/textures/ktx2-manifest.json`).
 */
export function registerKtx2Manifest(urls: Iterable<string>): void {
  for (const u of urls) {
    if (typeof u === 'string' && u.endsWith('.ktx2')) {
      availableKtx2Urls.add(u);
    }
  }
}

export function resolveKtx2Url(originalUrl: string): string | null {
  const candidate = originalUrl.replace(/\.(png|jpe?g|webp)$/i, '.ktx2');
  return candidate !== originalUrl && availableKtx2Urls.has(candidate) ? candidate : null;
}

export function initKtx2Loader(renderer: THREE.WebGLRenderer): boolean {
  if (typeof document === 'undefined' || !renderer || typeof renderer.getContext !== 'function') {
    ktx2Supported = false;
    return false;
  }
  try {
    if (!sharedKtx2Loader) {
      sharedKtx2Loader = new KTX2Loader();
      sharedKtx2Loader.setTranscoderPath(TRANSCODER_PATH);
    }
    sharedKtx2Loader.detectSupport(renderer);
    ktx2Supported = true;
    return true;
  } catch {
    ktx2Supported = false;
    return false;
  }
}

export function disposeKtx2Loader(): void {
  if (sharedKtx2Loader) {
    sharedKtx2Loader.dispose();
    sharedKtx2Loader = null;
  }
  ktx2Supported = false;
}

function applyTexOptions(tex: THREE.Texture, opts: Ktx2TextureOptions): THREE.Texture {
  tex.wrapS = opts.wrapS ?? THREE.RepeatWrapping;
  tex.wrapT = opts.wrapT ?? THREE.RepeatWrapping;
  tex.colorSpace = opts.colorSpace ?? THREE.SRGBColorSpace;
  tex.anisotropy = opts.anisotropy ?? 4;
  if (opts.repeatX !== undefined || opts.repeatY !== undefined) {
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Loads a texture synchronously via `TextureLoader` so the returned handle is
 * always a valid GPU texture (`THREE.Texture`, never a mutated `DataTexture`
 * proxy carrying `CompressedTexture` internals, which corrupts WebGL uploads).
 * Use `loadKtx2TextureAsync` when callers can await a genuine `.ktx2`
 * `CompressedTexture` with fallback to `TextureLoader`.
 * In headless/Node environments without `document`, returns a 1x1 `DataTexture`
 * placeholder so unit tests run cleanly without DOM crashes.
 */
export function loadTextureWithKtx2Fallback(
  url: string,
  opts: Ktx2TextureOptions = {},
): THREE.Texture {
  if (typeof document === 'undefined') {
    const placeholder = new THREE.DataTexture(
      new Uint8Array([128, 128, 128, 255]),
      1,
      1,
      THREE.RGBAFormat,
    );
    return applyTexOptions(placeholder, opts);
  }

  if (!sharedTextureLoader) {
    sharedTextureLoader = new THREE.TextureLoader();
  }
  const tex = sharedTextureLoader.load(url);
  return applyTexOptions(tex, opts);
}

/**
 * Asynchronously loads a genuine GPU-compressed `.ktx2` `CompressedTexture`
 * when registered and supported, falling back to `TextureLoader.loadAsync(url)`
 * on error or when `.ktx2` is unavailable.
 */
export async function loadKtx2TextureAsync(
  url: string,
  opts: Ktx2TextureOptions = {},
): Promise<THREE.Texture> {
  if (typeof document === 'undefined') {
    const placeholder = new THREE.DataTexture(
      new Uint8Array([128, 128, 128, 255]),
      1,
      1,
      THREE.RGBAFormat,
    );
    return applyTexOptions(placeholder, opts);
  }

  const ktx2Url = resolveKtx2Url(url);
  if (ktx2Url && ktx2Supported && sharedKtx2Loader) {
    try {
      const compressed = await sharedKtx2Loader.loadAsync(ktx2Url);
      return applyTexOptions(compressed, opts);
    } catch {
      // Fall back to standard TextureLoader below.
    }
  }

  if (!sharedTextureLoader) {
    sharedTextureLoader = new THREE.TextureLoader();
  }
  const tex = await sharedTextureLoader.loadAsync(url);
  return applyTexOptions(tex, opts);
}
