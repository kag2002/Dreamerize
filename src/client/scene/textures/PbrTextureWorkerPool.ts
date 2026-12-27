import * as THREE from 'three';

export type PbrWorkerRecipe = 'stoneNoise' | 'agedPlaster' | 'terracottaGrain';

export interface PbrWorkerRequest {
  recipe: PbrWorkerRecipe;
  width: number;
  height: number;
  seed: number;
  baseHex: number;
  contrast?: number;
}

const WORKER_SCRIPT = /* js */ `
// Inlined PRNG for the self-contained Blob Worker
function createWorkerPrng(a) {
  return function() {
    let t = a += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawRecipe(ctx, req) {
  const { recipe, width, height, seed, baseHex, contrast = 0.16 } = req;
  const r0 = (baseHex >> 16) & 255;
  const g0 = (baseHex >> 8) & 255;
  const b0 = baseHex & 255;
  const rng = createWorkerPrng(seed >>> 0);
  const img = ctx.createImageData(width, height);
  const data = img.data;

  for (let y = 0; y < height; y++) {
    const band = recipe === 'terracottaGrain' ? Math.sin(y * 0.24) * 14 : 0;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const n = (rng() - 0.5) * 2 * contrast * 255;
      const wave = recipe === 'agedPlaster'
        ? (Math.sin(x * 0.09 + y * 0.04) * 8)
        : recipe === 'stoneNoise'
          ? (Math.sin(x * 0.17) * Math.cos(y * 0.13) * 12)
          : 0;
      const delta = n + wave + band;
      data[idx] = Math.max(0, Math.min(255, r0 + delta));
      data[idx + 1] = Math.max(0, Math.min(255, g0 + delta * 0.96));
      data[idx + 2] = Math.max(0, Math.min(255, b0 + delta * 0.92));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

self.onmessage = async (ev) => {
  const { id, req } = ev.data;
  try {
    const canvas = new OffscreenCanvas(req.width, req.height);
    const ctx = canvas.getContext('2d');
    drawRecipe(ctx, req);
    const bitmap = canvas.transferToImageBitmap();
    self.postMessage({ id, bitmap }, [bitmap]);
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};
`;

function buildFallbackTexture(req: PbrWorkerRequest): THREE.Texture {
  const size = Math.max(2, Math.min(req.width, req.height));
  const data = new Uint8Array(size * size * 4);
  const r0 = (req.baseHex >> 16) & 255;
  const g0 = (req.baseHex >> 8) & 255;
  const b0 = req.baseHex & 255;
  const contrast = req.contrast ?? 0.16;

  let a = req.seed >>> 0;
  for (let i = 0; i < size * size; i++) {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const rnd = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    const d = (rnd - 0.5) * 2 * contrast * 255;
    const off = i * 4;
    data[off] = Math.max(0, Math.min(255, Math.round(r0 + d)));
    data[off + 1] = Math.max(0, Math.min(255, Math.round(g0 + d * 0.96)));
    data[off + 2] = Math.max(0, Math.min(255, Math.round(b0 + d * 0.92)));
    data[off + 3] = 255;
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface PendingJob {
  resolve: (tex: THREE.Texture) => void;
  reject: (err: Error) => void;
}

/**
 * Generates procedural PBR textures off the main thread using `OffscreenCanvas`
 * inside a tiny Web Worker pool, transferring zero-copy `ImageBitmap`s back.
 * Safely falls back to deterministic `DataTexture` generation in Node/Vitest or
 * browsers lacking `OffscreenCanvas`.
 */
export class PbrTextureWorkerPool {
  private readonly workers: Worker[] = [];
  private readonly pending = new Map<number, PendingJob>();
  private nextId = 1;
  private rrIdx = 0;
  private blobUrl: string | null = null;
  private readonly workerSupported: boolean;

  constructor(maxWorkers?: number) {
    this.workerSupported =
      typeof Worker === 'function' &&
      typeof OffscreenCanvas === 'function' &&
      typeof Blob === 'function' &&
      typeof URL?.createObjectURL === 'function';

    if (this.workerSupported) {
      const cores =
        typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
          ? navigator.hardwareConcurrency
          : 2;
      const count = Math.max(1, Math.min(maxWorkers ?? 2, Math.max(1, cores - 1)));
      try {
        const blob = new Blob([WORKER_SCRIPT], { type: 'application/javascript' });
        this.blobUrl = URL.createObjectURL(blob);
        for (let i = 0; i < count; i++) {
          const worker = new Worker(this.blobUrl);
          worker.onmessage = (ev: MessageEvent<{ id: number; bitmap?: ImageBitmap; error?: string }>) => {
            const { id, bitmap, error } = ev.data;
            const job = this.pending.get(id);
            if (!job) return;
            this.pending.delete(id);
            if (error || !bitmap) {
              job.reject(new Error(error ?? 'Worker returned no bitmap'));
              return;
            }
            const tex = new THREE.Texture(bitmap);
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.needsUpdate = true;
            job.resolve(tex);
          };
          this.workers.push(worker);
        }
      } catch {
        this.dispose();
      }
    }
  }

  public isWorkerActive(): boolean {
    return this.workers.length > 0;
  }

  public generate(req: PbrWorkerRequest): Promise<THREE.Texture> {
    if (this.workers.length === 0) {
      return Promise.resolve(buildFallbackTexture(req));
    }

    const id = this.nextId++;
    const worker = this.workers[this.rrIdx % this.workers.length];
    this.rrIdx += 1;

    return new Promise<THREE.Texture>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      worker.postMessage({ id, req });
    }).catch(() => buildFallbackTexture(req));
  }

  public dispose(): void {
    for (const w of this.workers) {
      w.terminate();
    }
    this.workers.length = 0;
    if (this.blobUrl) {
      URL.revokeObjectURL(this.blobUrl);
      this.blobUrl = null;
    }
    for (const job of this.pending.values()) {
      job.reject(new Error('PbrTextureWorkerPool disposed'));
    }
    this.pending.clear();
  }
}
