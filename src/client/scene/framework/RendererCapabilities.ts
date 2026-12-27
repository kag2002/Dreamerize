import * as THREE from 'three';

export interface RendererCapabilitiesReport {
  webgpuAvailable: boolean;
  webgl2: boolean;
  batchedMeshSupported: boolean;
  float16Supported: boolean;
  offscreenCanvasSupported: boolean;
  multiDrawSupported: boolean;
  compressedFormats: {
    astc: boolean;
    etc2: boolean;
    bptc: boolean;
    s3tc: boolean;
  };
  maxTextureSize: number;
}

function hasExt(gl: WebGLRenderingContext | WebGL2RenderingContext | null, names: string[]): boolean {
  if (!gl || typeof gl.getExtension !== 'function') return false;
  for (const name of names) {
    try {
      if (gl.getExtension(name)) return true;
    } catch {
      // ignore driver errors
    }
  }
  return false;
}

/**
 * Probes WebGPU, WebGL2, compressed texture, and modern Three.js capabilities
 * to guide staged WebGPU/KTX2/BatchedMesh upgrades without breaking legacy devices.
 */
export function probeRendererCapabilities(
  renderer?: THREE.WebGLRenderer | null,
): RendererCapabilitiesReport {
  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  let webgl2 = false;
  let maxTextureSize = 0;

  if (renderer && typeof renderer.getContext === 'function') {
    try {
      gl = renderer.getContext();
      webgl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
      if (gl && typeof gl.getParameter === 'function') {
        maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0);
      }
    } catch {
      // ignore mock/headless renderer errors
    }
  }

  const webgpuAvailable =
    typeof navigator !== 'undefined' && 'gpu' in navigator && Boolean((navigator as { gpu?: unknown }).gpu);

  const report: RendererCapabilitiesReport = {
    webgpuAvailable,
    webgl2,
    batchedMeshSupported: typeof THREE.BatchedMesh === 'function',
    float16Supported:
      typeof THREE.Float16BufferAttribute === 'function' &&
      typeof THREE.DataUtils?.toHalfFloat === 'function',
    offscreenCanvasSupported: typeof OffscreenCanvas === 'function',
    multiDrawSupported: hasExt(gl, ['WEBGL_multi_draw']),
    compressedFormats: {
      astc: hasExt(gl, ['WEBGL_compressed_texture_astc']),
      etc2: hasExt(gl, ['WEBGL_compressed_texture_etc', 'WEBGL_compressed_texture_etc1']),
      bptc: hasExt(gl, ['EXT_texture_compression_bptc']),
      s3tc: hasExt(gl, ['WEBGL_compressed_texture_s3tc']),
    },
    maxTextureSize,
  };

  if (typeof window !== 'undefined') {
    (window as unknown as Record<string, unknown>).__rendererCapabilities = report;
  }
  return report;
}
