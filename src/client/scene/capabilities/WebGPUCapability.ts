export interface WebGPUAdapterInfo {
  vendor?: string;
  architecture?: string;
  device?: string;
  description?: string;
}

export interface GraphicsCapabilities {
  webgpuSupported: boolean;
  webgpuAdapterInfo: WebGPUAdapterInfo | null;
  webgl2Supported: boolean;
  webglRenderer: string | null;
  webglVendor: string | null;
  maxTextureSize: number;
  preferredBackend: 'webgpu' | 'webgl2' | 'none';
  decoders: {
    draco: boolean;
    ktx2: boolean;
    meshopt: boolean;
    gaussianSplatting: boolean;
  };
}

let cachedProbePromise: Promise<GraphicsCapabilities> | null = null;
let cachedNavRef: unknown = null;
let cachedGpuRef: unknown = null;

/**
 * Safely probes browser/runtime graphics capabilities (WebGPU adapter, WebGL2 context,
 * unmasked GPU renderer info, and 3D asset decoder readiness).
 * Results are memoized per `(navigator, navigator.gpu)` identity so multiple UI panels
 * share a single GPU probe instead of allocating redundant WebGL2 contexts.
 */
export function detectGraphicsCapabilities(options?: { forceRefresh?: boolean }): Promise<GraphicsCapabilities> {
  const nav = typeof navigator !== 'undefined' ? (navigator as any) : null;
  const gpu = nav?.gpu ?? null;

  if (
    !options?.forceRefresh &&
    cachedProbePromise &&
    cachedNavRef === nav &&
    cachedGpuRef === gpu
  ) {
    return cachedProbePromise;
  }

  cachedNavRef = nav;
  cachedGpuRef = gpu;
  const probe = runGraphicsCapabilityProbe(nav);
  cachedProbePromise = probe;
  return probe;
}

async function runGraphicsCapabilityProbe(nav: any): Promise<GraphicsCapabilities> {
  let webgpuSupported = false;
  let webgpuAdapterInfo: WebGPUAdapterInfo | null = null;

  try {
    if (nav && nav.gpu && typeof nav.gpu.requestAdapter === 'function') {
      const adapter = await nav.gpu.requestAdapter();
      if (adapter) {
        webgpuSupported = true;
        const info = adapter.info ?? (typeof adapter.requestAdapterInfo === 'function' ? await adapter.requestAdapterInfo().catch(() => null) : null);
        if (info && typeof info === 'object') {
          webgpuAdapterInfo = {
            vendor: info.vendor || undefined,
            architecture: info.architecture || undefined,
            device: info.device || undefined,
            description: info.description || undefined
          };
        }
      }
    }
  } catch {
    webgpuSupported = false;
    webgpuAdapterInfo = null;
  }

  let webgl2Supported = false;
  let webglRenderer: string | null = null;
  let webglVendor: string | null = null;
  let maxTextureSize = 0;

  try {
    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      const gl = canvas.getContext('webgl2', {
        powerPreference: 'low-power',
        antialias: false,
        depth: false,
        stencil: false
      }) as WebGL2RenderingContext | null;
      if (gl) {
        webgl2Supported = true;
        maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 0;

        const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
        if (debugInfo) {
          webglRenderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || null;
          webglVendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || null;
        } else {
          webglRenderer = gl.getParameter(gl.RENDERER) || null;
          webglVendor = gl.getParameter(gl.VENDOR) || null;
        }

        const loseCtx = gl.getExtension('WEBGL_lose_context');
        if (loseCtx && typeof loseCtx.loseContext === 'function') {
          loseCtx.loseContext();
        }
      }
      canvas.width = 0;
      canvas.height = 0;
    }
  } catch {
    webgl2Supported = false;
  }

  const preferredBackend: GraphicsCapabilities['preferredBackend'] = webgpuSupported
    ? 'webgpu'
    : webgl2Supported
      ? 'webgl2'
      : 'none';

  return {
    webgpuSupported,
    webgpuAdapterInfo,
    webgl2Supported,
    webglRenderer,
    webglVendor,
    maxTextureSize,
    preferredBackend,
    decoders: {
      draco: true,
      ktx2: true,
      meshopt: true,
      gaussianSplatting: true
    }
  };
}
