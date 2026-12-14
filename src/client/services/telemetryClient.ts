import type { AnalyticsEventInput } from '../../shared/schemas/analyticsSchema';

const SESSION_KEY = 'dreamerize_telemetry_sid_v1';
const PROFILED_KEY = 'dreamerize_telemetry_profiled_v1';
const FLUSH_INTERVAL_MS = 8_000;
const FLUSH_BATCH_SIZE = 10;
const MAX_QUEUE_SIZE = 50;
const MAX_FLUSH_PAYLOAD_BYTES = 24 * 1024;
const FLUSH_FETCH_TIMEOUT_MS = 10_000;
const MAX_BACKOFF_MS = 60_000;
const MAX_CLIENT_ERRORS_PER_SESSION = 5;

const SECRET_BEARER_RE = /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const SECRET_JWT_RE = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
const SECRET_QUERY_RE = /([?&](?:token|access_token|auth|key|api_key|apikey|secret|password|session)=)[^&\s#]+/gi;
const CONTROL_AND_BIDI_RE = /[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]+/g;

export function utf8ByteLength(input: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(input).length;
  }
  let bytes = 0;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

export function scrubTelemetryErrorMessage(rawMessage: string): string {
  return (rawMessage || 'Unknown error')
    .replace(SECRET_BEARER_RE, 'Bearer [REDACTED]')
    .replace(SECRET_JWT_RE, '[REDACTED_JWT]')
    .replace(SECRET_QUERY_RE, '$1[REDACTED]')
    .replace(CONTROL_AND_BIDI_RE, ' ')
    .trim()
    .slice(0, 118);
}

export type TelemetryDeviceType = 'desktop' | 'mobile' | 'tablet';

export interface PerfSampleStats {
  drawCalls?: number;
  triangles?: number;
  geometries?: number;
  textures?: number;
  qualityTier?: string;
}

function detectDeviceType(): TelemetryDeviceType {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  const width = window.innerWidth || 1280;
  const isTouch = navigator.maxTouchPoints > 0;
  if (/iPad|Tablet/i.test(ua) || (isTouch && width >= 768 && width <= 1180)) {
    return 'tablet';
  }
  if (/Mobi|Android|iPhone|iPod/i.test(ua) || width < 768) {
    return 'mobile';
  }
  return 'desktop';
}

function getViewportBucket(): string {
  if (typeof window === 'undefined') return '1280-1919';
  const w = window.innerWidth || 1280;
  if (w < 768) return '<768';
  if (w < 1280) return '768-1279';
  if (w < 1920) return '1280-1919';
  return '>=1920';
}

let cachedWebGlRendererName: string | null = null;

function detectWebGlRendererName(): string {
  if (cachedWebGlRendererName !== null) return cachedWebGlRendererName;
  if (typeof document === 'undefined') return 'unknown';
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const ctxOpts: WebGLContextAttributes = {
      powerPreference: 'low-power',
      antialias: false,
      depth: false,
      stencil: false
    };
    const gl =
      (canvas.getContext('webgl2', ctxOpts) as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl', ctxOpts) as WebGLRenderingContext | null);
    if (!gl) {
      canvas.width = 0;
      canvas.height = 0;
      cachedWebGlRendererName = 'no-webgl';
      return cachedWebGlRendererName;
    }
    let renderer = 'webgl';
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugExt) {
      const raw = gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL);
      if (typeof raw === 'string' && raw.trim()) {
        renderer = raw.trim();
      }
    }
    const loseExt = gl.getExtension('WEBGL_lose_context');
    loseExt?.loseContext();
    canvas.width = 0;
    canvas.height = 0;
    cachedWebGlRendererName = renderer.replace(/[\r\n\t]+/g, ' ').slice(0, 72);
    return cachedWebGlRendererName;
  } catch {
    return 'unknown';
  }
}

function readJsHeapMb(): number | undefined {
  if (typeof performance === 'undefined') return undefined;
  const mem = (performance as unknown as { memory?: { usedJSHeapSize?: number } }).memory;
  if (mem && typeof mem.usedJSHeapSize === 'number' && mem.usedJSHeapSize > 0) {
    return Math.round((mem.usedJSHeapSize / (1024 * 1024)) * 10) / 10;
  }
  return undefined;
}

function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return 'ssr_session';
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_-]{4,64}$/.test(existing)) {
      return existing;
    }
    const rand =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
        : Math.random().toString(36).slice(2, 14) + Date.now().toString(36);
    const sid = `ses_${rand}`;
    window.sessionStorage.setItem(SESSION_KEY, sid);
    return sid;
  } catch {
    return `ses_${Date.now().toString(36)}`;
  }
}

class ClientTelemetry {
  private queue: AnalyticsEventInput[] = [];
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private activeMapSlug: string | null = null;
  private activeMapEnteredAt = 0;
  private lifecycleBound = false;
  private errorHandlersBound = false;
  private deviceProfileSent = false;
  private cachedDeviceType: TelemetryDeviceType | null = null;
  private sentErrorCount = 0;
  private seenErrors = new Set<string>();
  private consecutiveFlushFailures = 0;
  private backoffUntilMs = 0;

  private getDeviceType(): TelemetryDeviceType {
    if (!this.cachedDeviceType) {
      this.cachedDeviceType = detectDeviceType();
    }
    return this.cachedDeviceType;
  }

  private ensureLifecycle(): void {
    if (this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = true;
    window.addEventListener('pagehide', () => {
      this.recordActiveMapExit();
      this.flush(true);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.flush(true);
      }
    });
  }

  private sanitizeMeta(
    raw?: Record<string, string | number | boolean>
  ): Record<string, string | number | boolean> | undefined {
    if (!raw) return undefined;
    const clean: Record<string, string | number | boolean> = {};
    let count = 0;
    for (const [k, v] of Object.entries(raw)) {
      if (count >= 12) break;
      if (
        !/^[a-zA-Z0-9_.:-]{1,48}$/.test(k) ||
        k === '__proto__' ||
        k === 'constructor' ||
        k === 'prototype'
      ) {
        continue;
      }
      if (typeof v === 'string') {
        clean[k] = v.replace(/[\u0000-\u001F\u007F]+/g, ' ').slice(0, 120);
        count++;
      } else if (typeof v === 'number' && Number.isFinite(v)) {
        clean[k] = v;
        count++;
      } else if (typeof v === 'boolean') {
        clean[k] = v;
        count++;
      }
    }
    return count > 0 ? clean : undefined;
  }

  private scheduleFlush(delayMs = FLUSH_INTERVAL_MS): void {
    if (this.flushTimer !== null) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      this.flush(false);
    }, delayMs);
  }

  private sliceBatchWithinByteBudget(maxItems: number, maxBytes: number): { batch: AnalyticsEventInput[]; payload: string } {
    const batch: AnalyticsEventInput[] = [];
    // Account for wrapper {"events":[...]}
    let totalBytes = 13;
    while (this.queue.length > 0 && batch.length < maxItems) {
      const nextItem = this.queue[0];
      const serialized = JSON.stringify(nextItem);
      const itemBytes = utf8ByteLength(serialized) + (batch.length > 0 ? 1 : 0);
      if (batch.length > 0 && totalBytes + itemBytes > maxBytes) {
        break;
      }
      this.queue.shift();
      batch.push(nextItem);
      totalBytes += itemBytes;
    }
    return { batch, payload: JSON.stringify({ events: batch }) };
  }

  private enqueue(event: Omit<AnalyticsEventInput, 'sessionId'>): void {
    if (typeof window === 'undefined') return;
    this.ensureLifecycle();
    if (this.queue.length >= MAX_QUEUE_SIZE) {
      this.queue.shift();
    }
    this.queue.push({
      ...event,
      meta: this.sanitizeMeta(event.meta),
      sessionId: getOrCreateSessionId(),
    });
    if (this.queue.length >= FLUSH_BATCH_SIZE) {
      this.flush(false);
    } else {
      this.scheduleFlush(FLUSH_INTERVAL_MS);
    }
  }

  public flush(useBeacon = false): void {
    if (this.flushTimer !== null) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    if (this.queue.length === 0 || typeof window === 'undefined') return;

    const now = Date.now();
    if (!useBeacon && now < this.backoffUntilMs) {
      this.scheduleFlush(Math.max(1000, this.backoffUntilMs - now));
      return;
    }

    const { batch, payload } = this.sliceBatchWithinByteBudget(25, MAX_FLUSH_PAYLOAD_BYTES);
    if (batch.length === 0) return;

    if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        const blob = new Blob([payload], { type: 'text/plain;charset=UTF-8' });
        if (navigator.sendBeacon('/api/analytics/events', blob)) {
          return;
        }
      } catch {
        // Fallback to keepalive fetch
      }
    }

    if (typeof fetch === 'function') {
      const controller = !useBeacon && typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutId = controller ? setTimeout(() => controller.abort(), FLUSH_FETCH_TIMEOUT_MS) : null;
      fetch('/api/analytics/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        credentials: 'same-origin',
        keepalive: true,
        ...(controller ? { signal: controller.signal } : {}),
      })
        .then((res) => {
          if (res.ok) {
            this.consecutiveFlushFailures = 0;
            this.backoffUntilMs = 0;
          } else if (res.status === 429 || res.status >= 500) {
            this.consecutiveFlushFailures = Math.min(this.consecutiveFlushFailures + 1, 6);
            const delay = Math.min(MAX_BACKOFF_MS, FLUSH_INTERVAL_MS * 2 ** (this.consecutiveFlushFailures - 1));
            this.backoffUntilMs = Date.now() + delay;
          }
        })
        .catch(() => {
          this.consecutiveFlushFailures = Math.min(this.consecutiveFlushFailures + 1, 6);
          const delay = Math.min(MAX_BACKOFF_MS, FLUSH_INTERVAL_MS * 2 ** (this.consecutiveFlushFailures - 1));
          this.backoffUntilMs = Date.now() + delay;
        })
        .finally(() => {
          if (timeoutId !== null) clearTimeout(timeoutId);
        });
    }

    if (!useBeacon && this.queue.length > 0) {
      this.scheduleFlush(FLUSH_INTERVAL_MS);
    }
  }

  public trackMapEnter(spaceSlug: string): void {
    if (!spaceSlug) return;
    if (this.activeMapSlug && this.activeMapSlug !== spaceSlug) {
      this.recordActiveMapExit();
    }
    this.activeMapSlug = spaceSlug;
    this.activeMapEnteredAt = Date.now();
    this.enqueue({
      eventType: 'map_view',
      spaceSlug,
      durationMs: 0,
      valueNum: 1,
    });
  }

  public recordActiveMapExit(): void {
    if (!this.activeMapSlug || !this.activeMapEnteredAt) return;
    const dwellMs = Math.max(0, Date.now() - this.activeMapEnteredAt);
    const slug = this.activeMapSlug;
    this.activeMapSlug = null;
    this.activeMapEnteredAt = 0;
    this.enqueue({
      eventType: 'map_exit',
      spaceSlug: slug,
      durationMs: dwellMs,
      valueNum: Math.round(dwellMs / 1000),
    });
  }

  public trackMapLoad(spaceSlug: string, loadMs: number): void {
    if (!spaceSlug || !Number.isFinite(loadMs) || loadMs <= 0) return;
    this.enqueue({
      eventType: 'map_load',
      spaceSlug,
      durationMs: Math.round(loadMs),
      valueNum: Math.round(loadMs),
    });
  }

  public trackPerfSample(
    spaceSlug: string,
    fps: number,
    stats?: number | PerfSampleStats,
  ): void {
    if (!spaceSlug || !Number.isFinite(fps) || fps <= 0) return;
    const normalized: PerfSampleStats =
      typeof stats === 'number' ? { drawCalls: stats } : stats ?? {};
    const meta: Record<string, string | number | boolean> = {
      deviceType: this.getDeviceType(),
    };
    if (typeof normalized.drawCalls === 'number' && Number.isFinite(normalized.drawCalls)) {
      meta.drawCalls = Math.round(normalized.drawCalls);
    }
    if (typeof normalized.triangles === 'number' && Number.isFinite(normalized.triangles)) {
      meta.triangles = Math.round(normalized.triangles);
    }
    if (typeof normalized.geometries === 'number' && Number.isFinite(normalized.geometries)) {
      meta.geometries = Math.round(normalized.geometries);
    }
    if (typeof normalized.textures === 'number' && Number.isFinite(normalized.textures)) {
      meta.textures = Math.round(normalized.textures);
    }
    if (normalized.qualityTier) {
      meta.qualityTier = normalized.qualityTier;
    }
    const heapMb = readJsHeapMb();
    if (typeof heapMb === 'number') {
      meta.heapMb = heapMb;
    }
    this.enqueue({
      eventType: 'perf_sample',
      spaceSlug,
      durationMs: 0,
      valueNum: Math.round(fps * 10) / 10,
      meta,
    });
  }

  public trackFeatureUse(
    featureName: string,
    spaceSlug?: string,
    meta?: Record<string, string | number | boolean>,
  ): void {
    if (!featureName) return;
    this.enqueue({
      eventType: 'feature_use',
      spaceSlug: spaceSlug || this.activeMapSlug || undefined,
      featureName,
      durationMs: 0,
      valueNum: 1,
      meta,
    });
  }

  public trackLandingView(): void {
    this.enqueue({
      eventType: 'feature_use',
      featureName: 'funnel:landing_view',
      durationMs: 0,
      valueNum: 1,
      meta: { deviceType: this.getDeviceType() },
    });
  }

  public trackMapTransition(fromSlug: string, toSlug: string): void {
    if (!fromSlug || !toSlug || fromSlug === toSlug) return;
    this.enqueue({
      eventType: 'feature_use',
      spaceSlug: fromSlug,
      featureName: 'map_switch',
      durationMs: 0,
      valueNum: 1,
      meta: { from: fromSlug, to: toSlug },
    });
  }

  public trackDeviceProfile(): void {
    if (this.deviceProfileSent || typeof window === 'undefined') return;
    this.deviceProfileSent = true;
    try {
      if (window.sessionStorage.getItem(PROFILED_KEY) === '1') {
        return;
      }
      window.sessionStorage.setItem(PROFILED_KEY, '1');
    } catch {
      // ignore storage errors
    }

    const nav = navigator as unknown as {
      hardwareConcurrency?: number;
      deviceMemory?: number;
      gpu?: unknown;
    };
    const meta: Record<string, string | number | boolean> = {
      deviceType: this.getDeviceType(),
      viewport: getViewportBucket(),
      dpr: Math.round((window.devicePixelRatio || 1) * 100) / 100,
      cores: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 0,
      memoryGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 0,
      gpu: detectWebGlRendererName(),
      webgpu: Boolean(nav.gpu),
    };

    this.enqueue({
      eventType: 'feature_use',
      featureName: 'session:device_profile',
      durationMs: 0,
      valueNum: 1,
      meta,
    });
  }

  public trackClientError(
    kind: 'js_error' | 'unhandled_rejection' | 'webgl_context_lost',
    rawMessage: string,
    spaceSlug?: string,
  ): void {
    if (typeof window === 'undefined') return;
    if (this.sentErrorCount >= MAX_CLIENT_ERRORS_PER_SESSION) return;
    const message = scrubTelemetryErrorMessage(rawMessage);
    const dedupeKey = `${kind}:${message.slice(0, 60)}`;
    if (this.seenErrors.has(dedupeKey)) return;
    this.seenErrors.add(dedupeKey);
    this.sentErrorCount += 1;

    this.enqueue({
      eventType: 'client_error',
      spaceSlug: spaceSlug || this.activeMapSlug || undefined,
      featureName: kind,
      durationMs: 0,
      valueNum: 1,
      meta: {
        message,
        deviceType: this.getDeviceType(),
      },
    });
  }

  public installGlobalErrorTracking(): void {
    if (this.errorHandlersBound || typeof window === 'undefined') return;
    this.errorHandlersBound = true;

    window.addEventListener('error', (event) => {
      const msg = event.message || event.error?.message || 'Script error';
      this.trackClientError('js_error', String(msg));
    });

    window.addEventListener('unhandledrejection', (event) => {
      const reason = event.reason;
      const msg =
        typeof reason === 'string'
          ? reason
          : reason && typeof reason.message === 'string'
            ? reason.message
            : 'Unhandled promise rejection';
      this.trackClientError('unhandled_rejection', msg);
    });
  }
}

export const telemetryClient = new ClientTelemetry();
