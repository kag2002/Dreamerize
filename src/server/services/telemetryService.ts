import os from 'node:os';
import crypto from 'node:crypto';
import { monitorEventLoopDelay, IntervalHistogram } from 'node:perf_hooks';
import type { Request, Response, NextFunction } from 'express';
import type { WebSocketServer } from 'ws';
import { getDatabase } from '../db/connection';
import type { RoomManager } from '../realtime/RoomManager';
import type { AnalyticsEventInput } from '../../shared/schemas/analyticsSchema';
import { resolveHttpClientIp } from '../middleware/rateLimit';

interface RouteMetrics {
  route: string;
  count: number;
  errorCount: number;
  totalMs: number;
  maxMs: number;
  latencies: number[];
  latCursor: number;
}

interface MinuteBucket {
  minuteEpoch: number;
  requests: number;
  errors: number;
  totalLatencyMs: number;
  bytesOut: number;
}

export interface MapEffectivenessRow {
  spaceSlug: string;
  views: number;
  uniqueSessions: number;
  avgDwellSec: number;
  avgLoadMs: number;
  p95LoadMs: number;
  avgFps: number;
  p10Fps: number;
  avgDrawCalls: number;
  avgTrianglesK: number;
  avgHeapMb: number;
  bounceRatePct: number;
  featureInteractions: number;
  effectivenessScore: number;
  insight: string;
}

export interface FeatureEffectivenessRow {
  featureName: string;
  uses: number;
  uniqueSessions: number;
  adoptionRatePct: number;
  repeatRatio: number;
  topSpaceSlug: string | null;
  effectivenessScore: number;
}

export interface FunnelStepRow {
  step: string;
  label: string;
  sessions: number;
  conversionFromPrevPct: number;
  conversionFromStartPct: number;
}

export interface DeviceBreakdownRow {
  deviceType: string;
  sessions: number;
  sharePct: number;
  avgFps: number;
}

export interface ClientErrorGroupRow {
  kind: string;
  message: string;
  count: number;
  affectedSpace: string | null;
  lastSeen: string;
}

export interface MapTransitionRow {
  fromSlug: string;
  toSlug: string;
  count: number;
}

export interface ImprovementRecommendation {
  id: string;
  severity: 'high' | 'medium' | 'low';
  category: 'performance' | 'ux' | 'stability' | 'growth';
  title: string;
  detail: string;
  metric: string;
}

export interface AdminOverviewPayload {
  generatedAt: string;
  rangeHours: number;
  healthStatus: 'healthy' | 'degraded' | 'overloaded';
  system: {
    uptimeSec: number;
    nodeVersion: string;
    cpuCores: number;
    loadAvg1m: number;
    loadAvg5m: number;
    cpuLoadPct: number;
    rssMb: number;
    heapUsedMb: number;
    heapTotalMb: number;
    systemMemUsedPct: number;
    eventLoopLagP50Ms: number;
    eventLoopLagP95Ms: number;
    eventLoopLagMaxMs: number;
  };
  traffic: {
    activeRequests: number;
    peakConcurrentRequests: number;
    totalRequests: number;
    status2xx: number;
    status3xx: number;
    status4xx: number;
    status5xx: number;
    errorRatePct: number;
    totalBytesOutMb: number;
    p50LatencyMs: number;
    p95LatencyMs: number;
    p99LatencyMs: number;
    uniqueVisitors15m: number;
    uniqueVisitors24h: number;
    timeline: Array<{
      minuteIso: string;
      requests: number;
      errors: number;
      avgLatencyMs: number;
      kbOut: number;
    }>;
    topEndpoints: Array<{
      route: string;
      count: number;
      errorRatePct: number;
      avgLatencyMs: number;
      p95LatencyMs: number;
      maxLatencyMs: number;
    }>;
  };
  realtime: {
    activeWsConnections: number;
    activeRooms: number;
    onlinePlayers: number;
    rooms: Array<{
      roomCode: string;
      spaceSlug: string;
      playerCount: number;
      maxPlayers: number;
      vibeScore: number;
    }>;
  };
  summary: {
    totalUsers: number;
    totalSpaces: number;
    publishedSpaces: number;
    totalEventsInRange: number;
    activeSessionsInRange: number;
    clientErrorsInRange: number;
  };
  maps: MapEffectivenessRow[];
  features: FeatureEffectivenessRow[];
  funnel: FunnelStepRow[];
  devices: {
    breakdown: DeviceBreakdownRow[];
    topGpus: Array<{ gpu: string; sessions: number }>;
    viewportBuckets: Array<{ bucket: string; sessions: number }>;
    qualityTiers: Array<{ tier: string; samples: number }>;
    webgpuSupportPct: number;
  };
  clientErrors: {
    crashFreeSessionRatePct: number;
    totalErrors: number;
    affectedSessions: number;
    topErrors: ClientErrorGroupRow[];
  };
  transitions: MapTransitionRow[];
  recommendations: ImprovementRecommendation[];
}

const MAX_LATENCY_SAMPLES = 256;
const MAX_GLOBAL_LATENCIES = 512;
const MAX_ROUTE_BUCKETS = 80;
const MAX_ANALYTICS_ROWS = 250_000;
const TIMELINE_MINUTES = 60;
const OVERVIEW_CACHE_TTL_MS = 5_000;
const MAX_OVERVIEW_CACHE_ENTRIES = 16;
const ALLOWED_DEVICE_TYPES = new Set(['desktop', 'mobile', 'tablet', 'vr', 'unknown']);
const ALLOWED_QUALITY_TIERS = new Set(['low', 'medium', 'high', 'ultra']);
const VISITOR_HASH_SALT = crypto.randomBytes(16).toString('hex');

class TelemetryStore {
  private activeRequests = 0;
  private peakConcurrentRequests = 0;
  private totalRequests = 0;
  private status2xx = 0;
  private status3xx = 0;
  private status4xx = 0;
  private status5xx = 0;
  private totalBytesOut = 0;

  private globalLatencies: number[] = [];
  private globalLatCursor = 0;
  private routes = new Map<string, RouteMetrics>();
  private minuteBuckets = new Map<number, MinuteBucket>();
  private visitorLastSeen = new Map<string, number>();

  private eventLoopMonitor: IntervalHistogram | null = null;
  private roomManagerRef: RoomManager | null = null;
  private wssRef: WebSocketServer | null = null;
  private lastPruneAt = 0;
  private overviewCache = new Map<number, { expiresAt: number; payload: AdminOverviewPayload }>();

  constructor() {
    try {
      this.eventLoopMonitor = monitorEventLoopDelay({ resolution: 20 });
      this.eventLoopMonitor.enable();
    } catch {
      this.eventLoopMonitor = null;
    }
  }

  public attachRealtimeSources(roomManager: RoomManager, wss?: WebSocketServer): void {
    this.roomManagerRef = roomManager;
    if (wss) this.wssRef = wss;
  }

  private hashVisitorIp(ip: string): string {
    return crypto
      .createHash('sha256')
      .update(VISITOR_HASH_SALT + ip)
      .digest('hex')
      .slice(0, 12);
  }

  private normalizeRoute(req: Request): string {
    const method = (req.method || 'GET').toUpperCase().slice(0, 12);
    if (!req.route) {
      const rawUrlPath = (req.baseUrl || '') + (req.path || '/');
      if (rawUrlPath.startsWith('/api/')) {
        return `${method} /api/*unmatched`;
      }
      return `${method} /*unmatched`;
    }
    const rawPath = ((req.baseUrl || '') + (req.route?.path || req.path || '/')).slice(0, 160);
    const cleaned = rawPath
      .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:uuid')
      .replace(/\/space-[a-zA-Z0-9_-]+/g, '/:spaceId')
      .replace(/\/[a-zA-Z0-9._-]+\.(splat|ply|glb|mp3|ogg|jpg|png|svg|js|css)$/i, '/:asset')
      .slice(0, 96);
    return `${method} ${cleaned}`;
  }

  public recordHttpRequest(
    req: Request,
    statusCode: number,
    durationMs: number,
    bytesOut: number,
    nowMs = Date.now(),
  ): void {
    this.totalRequests += 1;
    this.totalBytesOut += Math.max(0, bytesOut);

    if (statusCode >= 500) this.status5xx += 1;
    else if (statusCode >= 400) this.status4xx += 1;
    else if (statusCode >= 300) this.status3xx += 1;
    else this.status2xx += 1;

    const safeDur = Math.max(0, Number.isFinite(durationMs) ? durationMs : 0);
    if (this.globalLatencies.length < MAX_GLOBAL_LATENCIES) {
      this.globalLatencies.push(safeDur);
    } else {
      this.globalLatencies[this.globalLatCursor] = safeDur;
      this.globalLatCursor = (this.globalLatCursor + 1) % MAX_GLOBAL_LATENCIES;
    }

    // Per-minute timeline bucket
    const minuteEpoch = Math.floor(nowMs / 60_000);
    let bucket = this.minuteBuckets.get(minuteEpoch);
    if (!bucket) {
      bucket = { minuteEpoch, requests: 0, errors: 0, totalLatencyMs: 0, bytesOut: 0 };
      this.minuteBuckets.set(minuteEpoch, bucket);
      const cutoff = minuteEpoch - TIMELINE_MINUTES - 2;
      for (const k of this.minuteBuckets.keys()) {
        if (k < cutoff) this.minuteBuckets.delete(k);
      }
    }
    bucket.requests += 1;
    if (statusCode >= 500 || statusCode === 429) bucket.errors += 1;
    bucket.totalLatencyMs += safeDur;
    bucket.bytesOut += Math.max(0, bytesOut);

    // Per-route aggregation (skip noisy health/admin polling? keep all API routes)
    const routeKey = this.normalizeRoute(req);
    let rm = this.routes.get(routeKey);
    if (!rm && this.routes.size < MAX_ROUTE_BUCKETS) {
      rm = {
        route: routeKey,
        count: 0,
        errorCount: 0,
        totalMs: 0,
        maxMs: 0,
        latencies: [],
        latCursor: 0,
      };
      this.routes.set(routeKey, rm);
    }
    if (rm) {
      rm.count += 1;
      if (statusCode >= 400) rm.errorCount += 1;
      rm.totalMs += safeDur;
      if (safeDur > rm.maxMs) rm.maxMs = safeDur;
      if (rm.latencies.length < MAX_LATENCY_SAMPLES) {
        rm.latencies.push(safeDur);
      } else {
        rm.latencies[rm.latCursor] = safeDur;
        rm.latCursor = (rm.latCursor + 1) % MAX_LATENCY_SAMPLES;
      }
    }

    // Privacy-preserving unique visitor tracking (LRU recency + O(1) head-pruning & hard cap <= 10,000 entries)
    const ip = resolveHttpClientIp(req);
    const visitorKey = this.hashVisitorIp(ip);
    this.visitorLastSeen.delete(visitorKey);
    this.visitorLastSeen.set(visitorKey, nowMs);
    if (this.visitorLastSeen.size > 5000) {
      const expireAt = nowMs - 24 * 60 * 60 * 1000;
      for (const [k, ts] of this.visitorLastSeen) {
        if (ts >= expireAt) break;
        this.visitorLastSeen.delete(k);
      }
      while (this.visitorLastSeen.size > 10000) {
        const oldestKey = this.visitorLastSeen.keys().next().value;
        if (oldestKey === undefined) break;
        this.visitorLastSeen.delete(oldestKey);
      }
    }
  }

  public middleware(): (req: Request, res: Response, next: NextFunction) => void {
    return (req: Request, res: Response, next: NextFunction): void => {
      // Skip static JS/CSS/font noise so traffic metrics highlight meaningful app & API traffic
      if (
        req.path.startsWith('/assets/') ||
        req.path.startsWith('/@') ||
        req.path.startsWith('/node_modules/')
      ) {
        next();
        return;
      }

      const startNs = process.hrtime.bigint();
      this.activeRequests += 1;
      if (this.activeRequests > this.peakConcurrentRequests) {
        this.peakConcurrentRequests = this.activeRequests;
      }

      let finalized = false;
      const finalize = () => {
        if (finalized) return;
        finalized = true;
        this.activeRequests = Math.max(0, this.activeRequests - 1);
        const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
        const clHeader = res.getHeader('content-length');
        const bytesOut =
          typeof clHeader === 'number'
            ? clHeader
            : typeof clHeader === 'string'
              ? parseInt(clHeader, 10) || 0
              : 0;
        this.recordHttpRequest(req, res.statusCode, durationMs, bytesOut);
      };

      res.on('finish', finalize);
      res.on('close', finalize);
      next();
    };
  }

  public ingestAnalyticsEvents(events: AnalyticsEventInput[]): number {
    if (!events.length) return 0;
    const db = getDatabase();
    const nowIso = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO analytics_events
        (event_type, session_id, space_slug, feature_name, duration_ms, value_num, meta, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    db.exec('BEGIN IMMEDIATE');
    try {
      for (const ev of events) {
        let metaJson: string | null = null;
        if (ev.meta) {
          const serialized = JSON.stringify(ev.meta);
          metaJson = serialized.length <= 512 ? serialized : '{"_truncated":true}';
        }
        stmt.run(
          ev.eventType,
          ev.sessionId,
          ev.spaceSlug ?? null,
          ev.featureName ?? null,
          Math.round(ev.durationMs ?? 0),
          Number.isFinite(ev.valueNum) ? ev.valueNum : 0,
          metaJson,
          nowIso,
        );
      }
      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore rollback error
      }
      throw err;
    }

    // Periodic retention & hard row-count pruning (keep last 30 days & <= MAX_ANALYTICS_ROWS to guard SQLite disk/scan speed)
    const nowMs = Date.now();
    if (nowMs - this.lastPruneAt > 10 * 60 * 1000) {
      this.lastPruneAt = nowMs;
      const cutoffIso = new Date(nowMs - 30 * 24 * 60 * 60 * 1000).toISOString();
      try {
        db.prepare('DELETE FROM analytics_events WHERE created_at < ?').run(cutoffIso);
        const countRow = db.prepare('SELECT COUNT(*) as cnt FROM analytics_events').get() as { cnt?: number } | undefined;
        if ((countRow?.cnt ?? 0) > MAX_ANALYTICS_ROWS) {
          db.prepare(
            `DELETE FROM analytics_events WHERE id NOT IN (SELECT id FROM analytics_events ORDER BY id DESC LIMIT ?)`
          ).run(MAX_ANALYTICS_ROWS);
        }
      } catch {
        // Ignore prune errors
      }
    }

    this.overviewCache.clear();
    return events.length;
  }

  public resetAll(): void {
    this.peakConcurrentRequests = this.activeRequests;
    this.totalRequests = 0;
    this.status2xx = 0;
    this.status3xx = 0;
    this.status4xx = 0;
    this.status5xx = 0;
    this.totalBytesOut = 0;
    this.globalLatencies = [];
    this.globalLatCursor = 0;
    this.routes.clear();
    this.minuteBuckets.clear();
    this.visitorLastSeen.clear();
    this.overviewCache.clear();
    this.eventLoopMonitor?.reset();
    try {
      const db = getDatabase();
      db.exec('DELETE FROM analytics_events;');
    } catch {
      // ignore if db unavailable
    }
  }

  private percentile(values: number[], p: number): number {
    if (values.length === 0) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
    return Math.round(sorted[idx] * 10) / 10;
  }

  public getAdminOverview(rangeHours = 24): AdminOverviewPayload {
    const safeHours = Math.max(1, Math.min(24 * 30, Math.round(rangeHours)));
    const nowMs = Date.now();
    const cached = this.overviewCache.get(safeHours);
    if (cached && cached.expiresAt > nowMs) {
      return cached.payload;
    }
    const cutoffIso = new Date(nowMs - safeHours * 60 * 60 * 1000).toISOString();

    // 1. System load metrics
    const mem = process.memoryUsage();
    const totalSysMem = os.totalmem() || 1;
    const freeSysMem = os.freemem();
    const cpuCores = Math.max(1, os.cpus().length);
    const [load1, load5] = os.loadavg();
    const cpuLoadPct = Math.min(100, Math.round((load1 / cpuCores) * 1000) / 10);

    const elP50 = this.eventLoopMonitor
      ? Math.round((this.eventLoopMonitor.percentile(50) / 1e6) * 10) / 10
      : 0;
    const elP95 = this.eventLoopMonitor
      ? Math.round((this.eventLoopMonitor.percentile(95) / 1e6) * 10) / 10
      : 0;
    const elMax = this.eventLoopMonitor
      ? Math.round((this.eventLoopMonitor.max / 1e6) * 10) / 10
      : 0;

    // 2. Traffic metrics & 60m timeline
    const curMinute = Math.floor(nowMs / 60_000);
    const timeline: AdminOverviewPayload['traffic']['timeline'] = [];
    for (let m = curMinute - TIMELINE_MINUTES + 1; m <= curMinute; m++) {
      const b = this.minuteBuckets.get(m);
      timeline.push({
        minuteIso: new Date(m * 60_000).toISOString(),
        requests: b?.requests ?? 0,
        errors: b?.errors ?? 0,
        avgLatencyMs: b && b.requests > 0 ? Math.round((b.totalLatencyMs / b.requests) * 10) / 10 : 0,
        kbOut: b ? Math.round((b.bytesOut / 1024) * 10) / 10 : 0,
      });
    }

    const topEndpoints = Array.from(this.routes.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 12)
      .map((rm) => ({
        route: rm.route,
        count: rm.count,
        errorRatePct: rm.count > 0 ? Math.round((rm.errorCount / rm.count) * 1000) / 10 : 0,
        avgLatencyMs: rm.count > 0 ? Math.round((rm.totalMs / rm.count) * 10) / 10 : 0,
        p95LatencyMs: this.percentile(rm.latencies, 95),
        maxLatencyMs: Math.round(rm.maxMs * 10) / 10,
      }));

    let unique15m = 0;
    let unique24h = 0;
    const cut15m = nowMs - 15 * 60 * 1000;
    const cut24h = nowMs - 24 * 60 * 60 * 1000;
    for (const ts of this.visitorLastSeen.values()) {
      if (ts >= cut24h) unique24h += 1;
      if (ts >= cut15m) unique15m += 1;
    }

    const errorCount = this.status5xx;
    const errorRatePct =
      this.totalRequests > 0 ? Math.round((errorCount / this.totalRequests) * 1000) / 10 : 0;

    // 3. Realtime WebSocket & Room metrics
    const publicRooms = this.roomManagerRef ? this.roomManagerRef.listPublicRooms() : [];
    const activeRooms = this.roomManagerRef ? this.roomManagerRef.getRoomCount() : 0;
    const onlinePlayers = publicRooms.reduce((acc, r) => acc + r.playerCount, 0);
    const activeWsConnections = this.wssRef ? this.wssRef.clients.size : 0;

    // 4. SQLite DB summary & Effectiveness Analytics
    const db = getDatabase();
    const totalUsers =
      (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number } | undefined)?.c ?? 0;
    const totalSpaces =
      (db.prepare('SELECT COUNT(*) as c FROM spaces').get() as { c: number } | undefined)?.c ?? 0;
    const publishedSpaces =
      (
        db.prepare('SELECT COUNT(*) as c FROM spaces WHERE is_published = 1').get() as
          | { c: number }
          | undefined
      )?.c ?? 0;

    const totalEventsInRange =
      (
        db
          .prepare('SELECT COUNT(*) as c FROM analytics_events WHERE created_at >= ?')
          .get(cutoffIso) as { c: number } | undefined
      )?.c ?? 0;
    const activeSessionsInRange =
      (
        db
          .prepare('SELECT COUNT(DISTINCT session_id) as c FROM analytics_events WHERE created_at >= ?')
          .get(cutoffIso) as { c: number } | undefined
      )?.c ?? 0;
    const clientErrorsInRange =
      (
        db
          .prepare(
            "SELECT COUNT(*) as c FROM analytics_events WHERE event_type = 'client_error' AND created_at >= ?",
          )
          .get(cutoffIso) as { c: number } | undefined
      )?.c ?? 0;

    // Helper to safely parse compact JSON meta
    const parseMeta = (raw: string | null): Record<string, unknown> | null => {
      if (!raw) return null;
      try {
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
      } catch {
        return null;
      }
    };

    // Per-map deep rendering & load percentile samples (bounded to latest 5000 samples)
    const perfRows = db
      .prepare(
        `
        SELECT space_slug AS spaceSlug, value_num AS fps, meta
        FROM analytics_events
        WHERE event_type = 'perf_sample' AND created_at >= ? AND value_num > 0
        ORDER BY id DESC
        LIMIT 5000
      `,
      )
      .all(cutoffIso) as Array<{ spaceSlug: string | null; fps: number; meta: string | null }>;

    const mapPerfSamples = new Map<
      string,
      { fps: number[]; drawCalls: number[]; triangles: number[]; heapMb: number[] }
    >();
    const deviceFpsSamples = new Map<string, number[]>();
    const qualityTierCounts = new Map<string, number>();

    for (const pr of perfRows) {
      const m = parseMeta(pr.meta);
      const rawDev = typeof m?.deviceType === 'string' ? m.deviceType.toLowerCase() : 'desktop';
      const dev = ALLOWED_DEVICE_TYPES.has(rawDev) ? rawDev : 'unknown';
      let devArr = deviceFpsSamples.get(dev);
      if (!devArr) {
        devArr = [];
        deviceFpsSamples.set(dev, devArr);
      }
      devArr.push(pr.fps);

      if (typeof m?.qualityTier === 'string') {
        const tier = m.qualityTier.toLowerCase();
        if (ALLOWED_QUALITY_TIERS.has(tier)) {
          qualityTierCounts.set(tier, (qualityTierCounts.get(tier) ?? 0) + 1);
        }
      }

      if (pr.spaceSlug) {
        let bucket = mapPerfSamples.get(pr.spaceSlug);
        if (!bucket) {
          bucket = { fps: [], drawCalls: [], triangles: [], heapMb: [] };
          mapPerfSamples.set(pr.spaceSlug, bucket);
        }
        bucket.fps.push(pr.fps);
        if (typeof m?.drawCalls === 'number' && Number.isFinite(m.drawCalls) && m.drawCalls >= 0) {
          bucket.drawCalls.push(m.drawCalls);
        }
        if (typeof m?.triangles === 'number' && Number.isFinite(m.triangles) && m.triangles >= 0) {
          bucket.triangles.push(m.triangles);
        }
        if (typeof m?.heapMb === 'number' && Number.isFinite(m.heapMb) && m.heapMb > 0) {
          bucket.heapMb.push(m.heapMb);
        }
      }
    }

    const loadRows = db
      .prepare(
        `
        SELECT space_slug AS spaceSlug, duration_ms AS loadMs
        FROM analytics_events
        WHERE event_type = 'map_load' AND created_at >= ? AND duration_ms > 0 AND space_slug IS NOT NULL
        ORDER BY id DESC
        LIMIT 3000
      `,
      )
      .all(cutoffIso) as Array<{ spaceSlug: string; loadMs: number }>;

    const mapLoadSamples = new Map<string, number[]>();
    for (const lr of loadRows) {
      let arr = mapLoadSamples.get(lr.spaceSlug);
      if (!arr) {
        arr = [];
        mapLoadSamples.set(lr.spaceSlug, arr);
      }
      arr.push(lr.loadMs);
    }

    // Map Effectiveness Aggregation (exclude internal telemetry events from featureInteractions)
    const mapRaw = db
      .prepare(
        `
        SELECT
          space_slug AS spaceSlug,
          SUM(CASE WHEN event_type = 'map_view' THEN 1 ELSE 0 END) AS views,
          COUNT(DISTINCT session_id) AS uniqueSessions,
          AVG(CASE WHEN event_type = 'map_exit' AND duration_ms > 0 THEN duration_ms ELSE NULL END) AS avgDwellMs,
          SUM(CASE WHEN event_type = 'map_exit' THEN 1 ELSE 0 END) AS exitCount,
          SUM(CASE WHEN event_type = 'map_exit' AND duration_ms < 15000 THEN 1 ELSE 0 END) AS bounceCount,
          AVG(CASE WHEN event_type = 'map_load' AND duration_ms > 0 THEN duration_ms ELSE NULL END) AS avgLoadMs,
          AVG(CASE WHEN event_type = 'perf_sample' AND value_num > 0 THEN value_num ELSE NULL END) AS avgFps,
          SUM(CASE WHEN event_type = 'feature_use' AND COALESCE(feature_name, '') NOT IN ('session:device_profile', 'funnel:landing_view', 'map_switch') THEN 1 ELSE 0 END) AS featureInteractions
        FROM analytics_events
        WHERE created_at >= ? AND space_slug IS NOT NULL AND space_slug != ''
        GROUP BY space_slug
        ORDER BY views DESC, uniqueSessions DESC
      `,
      )
      .all(cutoffIso) as Array<{
      spaceSlug: string;
      views: number;
      uniqueSessions: number;
      avgDwellMs: number | null;
      exitCount: number;
      bounceCount: number;
      avgLoadMs: number | null;
      avgFps: number | null;
      featureInteractions: number;
    }>;

    const avgArr = (arr: number[]): number =>
      arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

    const maps: MapEffectivenessRow[] = mapRaw.map((row) => {
      const avgDwellSec = Math.round(((row.avgDwellMs ?? 0) / 1000) * 10) / 10;
      const avgLoadMs = Math.round(row.avgLoadMs ?? 0);
      const avgFps = Math.round((row.avgFps ?? 0) * 10) / 10;
      const bounceRatePct =
        row.exitCount > 0 ? Math.round((row.bounceCount / row.exitCount) * 1000) / 10 : 0;

      const perfBucket = mapPerfSamples.get(row.spaceSlug);
      const p10Fps = perfBucket && perfBucket.fps.length > 0 ? this.percentile(perfBucket.fps, 10) : 0;
      const avgDrawCalls = perfBucket ? Math.round(avgArr(perfBucket.drawCalls)) : 0;
      const avgTrianglesK = perfBucket
        ? Math.round((avgArr(perfBucket.triangles) / 1000) * 10) / 10
        : 0;
      const avgHeapMb = perfBucket ? Math.round(avgArr(perfBucket.heapMb) * 10) / 10 : 0;
      const loadArr = mapLoadSamples.get(row.spaceSlug);
      const p95LoadMs = loadArr && loadArr.length > 0 ? Math.round(this.percentile(loadArr, 95)) : avgLoadMs;

      // Composite Map Effectiveness Score (0..100):
      // Dwell retention (35%) + Feature engagement (25%) + FPS smoothness (25%) + Load speed (15%)
      const dwellScore = Math.min(1, avgDwellSec / 180) * 35;
      const engagementPerSession =
        row.uniqueSessions > 0 ? row.featureInteractions / row.uniqueSessions : 0;
      const engageScore = Math.min(1, engagementPerSession / 5) * 25;
      const fpsScore = avgFps > 0 ? Math.min(1, avgFps / 55) * 25 : 18;
      const loadScore =
        avgLoadMs > 0 ? Math.max(0, 1 - Math.max(0, avgLoadMs - 800) / 4500) * 15 : 12;
      const bouncePenalty = (bounceRatePct / 100) * 12;
      const effectivenessScore = Math.max(
        0,
        Math.min(100, Math.round(dwellScore + engageScore + fpsScore + loadScore - bouncePenalty)),
      );

      let insight = 'Ổn định';
      if (p10Fps > 0 && p10Fps < 26) insight = 'Giật cục bộ (p10 FPS thấp)';
      else if (avgFps > 0 && avgFps < 32) insight = 'Cần tối ưu FPS';
      else if (avgDrawCalls > 250) insight = 'Draw calls cao (>250)';
      else if (p95LoadMs > 3000) insight = 'Tải chậm (p95 >3s)';
      else if (bounceRatePct > 55 && row.exitCount >= 3) insight = 'Tỷ lệ thoát nhanh cao';
      else if (effectivenessScore >= 75) insight = 'Rất hiệu quả & giữ chân tốt';
      else if (avgDwellSec >= 90) insight = 'Giữ chân người dùng tốt';

      return {
        spaceSlug: row.spaceSlug,
        views: row.views || row.uniqueSessions,
        uniqueSessions: row.uniqueSessions,
        avgDwellSec,
        avgLoadMs,
        p95LoadMs,
        avgFps,
        p10Fps,
        avgDrawCalls,
        avgTrianglesK,
        avgHeapMb,
        bounceRatePct,
        featureInteractions: row.featureInteractions,
        effectivenessScore,
        insight,
      };
    });

    // Feature Effectiveness Aggregation (exclude internal telemetry events)
    const featureRaw = db
      .prepare(
        `
        SELECT
          feature_name AS featureName,
          COUNT(*) AS uses,
          COUNT(DISTINCT session_id) AS uniqueSessions
        FROM analytics_events
        WHERE event_type = 'feature_use'
          AND created_at >= ?
          AND feature_name IS NOT NULL
          AND feature_name != ''
          AND feature_name NOT IN ('session:device_profile', 'funnel:landing_view', 'map_switch')
        GROUP BY feature_name
        ORDER BY uses DESC
        LIMIT 30
      `,
      )
      .all(cutoffIso) as Array<{ featureName: string; uses: number; uniqueSessions: number }>;

    // Single aggregated SQLite query replaces N+1 per-feature topMapStmt loop (up to 30 -> 1 query)
    const featureTopMapRows = db
      .prepare(
        `
        SELECT feature_name AS featureName, space_slug AS spaceSlug, COUNT(*) AS c
        FROM analytics_events
        WHERE event_type = 'feature_use'
          AND created_at >= ?
          AND feature_name IS NOT NULL
          AND feature_name != ''
          AND space_slug IS NOT NULL
          AND feature_name NOT IN ('session:device_profile', 'funnel:landing_view', 'map_switch')
        GROUP BY feature_name, space_slug
        ORDER BY feature_name ASC, c DESC
      `,
      )
      .all(cutoffIso) as Array<{ featureName: string; spaceSlug: string; c: number }>;

    const topMapByFeature = new Map<string, string>();
    for (const r of featureTopMapRows) {
      if (!topMapByFeature.has(r.featureName)) {
        topMapByFeature.set(r.featureName, r.spaceSlug);
      }
    }

    const features: FeatureEffectivenessRow[] = featureRaw.map((row) => {
      const adoptionRatePct =
        activeSessionsInRange > 0
          ? Math.round((row.uniqueSessions / activeSessionsInRange) * 1000) / 10
          : 0;
      const repeatRatio =
        row.uniqueSessions > 0 ? Math.round((row.uses / row.uniqueSessions) * 100) / 100 : 0;

      // Composite Feature Effectiveness Score (0..100): Adoption (60%) + Repeat Stickiness (40%)
      const adoptionScore = Math.min(1, adoptionRatePct / 50) * 60;
      const stickinessScore = Math.min(1, repeatRatio / 3.5) * 40;
      const effectivenessScore = Math.max(
        0,
        Math.min(100, Math.round(adoptionScore + stickinessScore)),
      );

      return {
        featureName: row.featureName,
        uses: row.uses,
        uniqueSessions: row.uniqueSessions,
        adoptionRatePct,
        repeatRatio,
        topSpaceSlug: topMapByFeature.get(row.featureName) ?? null,
        effectivenessScore,
      };
    });

    // 5. User Journey & Conversion Funnel
    const entrySessionsCount =
      (
        db
          .prepare(
            `
            SELECT COUNT(DISTINCT session_id) AS c
            FROM analytics_events
            WHERE created_at >= ?
              AND (event_type = 'map_view' OR (event_type = 'feature_use' AND feature_name = 'funnel:landing_view'))
          `,
          )
          .get(cutoffIso) as { c: number } | undefined
      )?.c ?? 0;

    const mapEnterSessionsCount =
      (
        db
          .prepare(
            "SELECT COUNT(DISTINCT session_id) AS c FROM analytics_events WHERE created_at >= ? AND event_type = 'map_view'",
          )
          .get(cutoffIso) as { c: number } | undefined
      )?.c ?? 0;

    const featureActiveSessionsCount =
      (
        db
          .prepare(
            `
            SELECT COUNT(DISTINCT session_id) AS c
            FROM analytics_events
            WHERE created_at >= ?
              AND event_type = 'feature_use'
              AND COALESCE(feature_name, '') NOT IN ('session:device_profile', 'funnel:landing_view', 'map_switch')
          `,
          )
          .get(cutoffIso) as { c: number } | undefined
      )?.c ?? 0;

    const engaged60sSessionsCount =
      (
        db
          .prepare(
            `
            SELECT COUNT(*) AS c FROM (
              SELECT session_id
              FROM analytics_events
              WHERE created_at >= ?
              GROUP BY session_id
              HAVING SUM(CASE WHEN event_type = 'map_exit' THEN duration_ms ELSE 0 END) >= 60000
                  OR SUM(CASE WHEN event_type = 'perf_sample' THEN 1 ELSE 0 END) >= 2
            )
          `,
          )
          .get(cutoffIso) as { c: number } | undefined
      )?.c ?? 0;

    const multiplayerSessionsCount =
      (
        db
          .prepare(
            `
            SELECT COUNT(DISTINCT session_id) AS c
            FROM analytics_events
            WHERE created_at >= ?
              AND event_type = 'feature_use'
              AND feature_name = 'room_join'
          `,
          )
          .get(cutoffIso) as { c: number } | undefined
      )?.c ?? 0;

    const rawFunnel = [
      { step: 'entry', label: 'Truy cập Landing / Web', sessions: entrySessionsCount },
      { step: 'map_enter', label: 'Vào Bản đồ 3D', sessions: mapEnterSessionsCount },
      { step: 'feature_use', label: 'Tương tác Tính năng', sessions: featureActiveSessionsCount },
      { step: 'engaged_60s', label: 'Ở lại > 60 giây', sessions: engaged60sSessionsCount },
      { step: 'multiplayer_join', label: 'Vào Phòng Multiplayer', sessions: multiplayerSessionsCount },
    ];
    const topFunnelSessions = Math.max(0, rawFunnel[0].sessions);
    const funnel: FunnelStepRow[] = rawFunnel.map((item, idx) => {
      const prev = idx === 0 ? item.sessions : rawFunnel[idx - 1].sessions;
      const conversionFromPrevPct =
        prev > 0 ? Math.min(100, Math.round((item.sessions / prev) * 1000) / 10) : 0;
      const conversionFromStartPct =
        topFunnelSessions > 0
          ? Math.min(100, Math.round((item.sessions / topFunnelSessions) * 1000) / 10)
          : 0;
      return {
        ...item,
        conversionFromPrevPct: idx === 0 ? (item.sessions > 0 ? 100 : 0) : conversionFromPrevPct,
        conversionFromStartPct: idx === 0 ? (item.sessions > 0 ? 100 : 0) : conversionFromStartPct,
      };
    });

    // 6. Device, Hardware, GPU & Viewport Profile
    const deviceProfileRows = db
      .prepare(
        `
        SELECT session_id AS sessionId, meta
        FROM analytics_events
        WHERE event_type = 'feature_use'
          AND feature_name = 'session:device_profile'
          AND created_at >= ?
        ORDER BY id DESC
        LIMIT 3000
      `,
      )
      .all(cutoffIso) as Array<{ sessionId: string; meta: string | null }>;

    const seenProfileSessions = new Set<string>();
    const deviceSessionCounts = new Map<string, number>();
    const gpuSessionCounts = new Map<string, number>();
    const viewportCounts = new Map<string, number>();
    let webgpuSupportedCount = 0;

    for (const row of deviceProfileRows) {
      if (seenProfileSessions.has(row.sessionId)) continue;
      seenProfileSessions.add(row.sessionId);
      const m = parseMeta(row.meta);
      const dev = typeof m?.deviceType === 'string' ? m.deviceType : 'desktop';
      deviceSessionCounts.set(dev, (deviceSessionCounts.get(dev) ?? 0) + 1);
      if (typeof m?.gpu === 'string' && m.gpu && m.gpu !== 'unknown') {
        gpuSessionCounts.set(m.gpu, (gpuSessionCounts.get(m.gpu) ?? 0) + 1);
      }
      if (typeof m?.viewport === 'string' && m.viewport) {
        viewportCounts.set(m.viewport, (viewportCounts.get(m.viewport) ?? 0) + 1);
      }
      if (m?.webgpu === true) {
        webgpuSupportedCount += 1;
      }
    }

    const totalProfiledSessions = seenProfileSessions.size;
    const allDeviceKeys = new Set<string>([
      ...deviceSessionCounts.keys(),
      ...deviceFpsSamples.keys(),
    ]);
    const deviceBreakdown: DeviceBreakdownRow[] = Array.from(allDeviceKeys)
      .map((deviceType) => {
        const sessions = deviceSessionCounts.get(deviceType) ?? 0;
        const fpsArr = deviceFpsSamples.get(deviceType) ?? [];
        return {
          deviceType,
          sessions,
          sharePct:
            totalProfiledSessions > 0
              ? Math.round((sessions / totalProfiledSessions) * 1000) / 10
              : 0,
          avgFps: fpsArr.length > 0 ? Math.round(avgArr(fpsArr) * 10) / 10 : 0,
        };
      })
      .sort((a, b) => b.sessions - a.sessions);

    const topGpus = Array.from(gpuSessionCounts.entries())
      .map(([gpu, sessions]) => ({ gpu, sessions }))
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 6);

    const viewportBuckets = Array.from(viewportCounts.entries())
      .map(([bucket, sessions]) => ({ bucket, sessions }))
      .sort((a, b) => b.sessions - a.sessions);

    const qualityTiers = Array.from(qualityTierCounts.entries())
      .map(([tier, samples]) => ({ tier, samples }))
      .sort((a, b) => b.samples - a.samples);

    const webgpuSupportPct =
      totalProfiledSessions > 0
        ? Math.round((webgpuSupportedCount / totalProfiledSessions) * 1000) / 10
        : 0;

    // 7. Client Runtime Errors & Crash-Free Session Rate
    const errorRows = db
      .prepare(
        `
        SELECT session_id AS sessionId, space_slug AS spaceSlug, feature_name AS kind, meta, created_at AS createdAt
        FROM analytics_events
        WHERE event_type = 'client_error' AND created_at >= ?
        ORDER BY id DESC
        LIMIT 2000
      `,
      )
      .all(cutoffIso) as Array<{
      sessionId: string;
      spaceSlug: string | null;
      kind: string | null;
      meta: string | null;
      createdAt: string;
    }>;

    const errorSessionSet = new Set<string>();
    const errorGroups = new Map<
      string,
      { kind: string; message: string; count: number; affectedSpace: string | null; lastSeen: string }
    >();

    for (const er of errorRows) {
      errorSessionSet.add(er.sessionId);
      const m = parseMeta(er.meta);
      const kind = er.kind || 'js_error';
      const message =
        typeof m?.message === 'string' && m.message.trim() ? m.message.trim() : 'Client error';
      const key = `${kind}:${message.slice(0, 80)}`;
      const existing = errorGroups.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        errorGroups.set(key, {
          kind,
          message,
          count: 1,
          affectedSpace: er.spaceSlug,
          lastSeen: er.createdAt,
        });
      }
    }

    const crashFreeSessionRatePct =
      activeSessionsInRange > 0
        ? Math.max(
            0,
            Math.round(((activeSessionsInRange - errorSessionSet.size) / activeSessionsInRange) * 1000) /
              10,
          )
        : 100;

    const topErrors: ClientErrorGroupRow[] = Array.from(errorGroups.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // 8. Map-to-Map Navigation Transitions
    const switchRows = db
      .prepare(
        `
        SELECT space_slug AS spaceSlug, meta
        FROM analytics_events
        WHERE event_type = 'feature_use' AND feature_name = 'map_switch' AND created_at >= ?
        ORDER BY id DESC
        LIMIT 2000
      `,
      )
      .all(cutoffIso) as Array<{ spaceSlug: string | null; meta: string | null }>;

    const transitionCounts = new Map<string, MapTransitionRow>();
    for (const sr of switchRows) {
      const m = parseMeta(sr.meta);
      const fromSlug = typeof m?.from === 'string' ? m.from : sr.spaceSlug || '';
      const toSlug = typeof m?.to === 'string' ? m.to : '';
      if (!fromSlug || !toSlug || fromSlug === toSlug) continue;
      const key = `${fromSlug}->${toSlug}`;
      const existing = transitionCounts.get(key);
      if (existing) existing.count += 1;
      else transitionCounts.set(key, { fromSlug, toSlug, count: 1 });
    }
    const transitions = Array.from(transitionCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // 9. Automated Prioritized Improvement Recommendations Engine
    const recommendations: ImprovementRecommendation[] = [];

    for (const m of maps) {
      if (m.p10Fps > 0 && m.p10Fps < 28) {
        recommendations.push({
          id: `stutter-${m.spaceSlug}`,
          severity: 'high',
          category: 'performance',
          title: `Giảm giật lag (p10 FPS thấp) ở bản đồ ${m.spaceSlug}`,
          detail:
            '10% khung hình tệ nhất đang dưới 28 FPS dù FPS trung bình có thể cao hơn. Nên kiểm tra shadow cascades, particle count hoặc shader fragment complexity.',
          metric: `p10: ${m.p10Fps} fps · TB: ${m.avgFps} fps`,
        });
      }
      if (m.avgDrawCalls > 250) {
        recommendations.push({
          id: `drawcalls-${m.spaceSlug}`,
          severity: 'high',
          category: 'performance',
          title: `Gộp mesh / InstancedMesh cho ${m.spaceSlug}`,
          detail:
            'Số Draw Calls vượt 250 gây nghẽn CPU main-thread ở WebGL. Nên gộp geometry tĩnh hoặc dùng InstancedMesh cho cây/đèn/vật thể lặp lại.',
          metric: `${m.avgDrawCalls} draw calls · ${m.avgTrianglesK}K tris`,
        });
      }
      if (m.p95LoadMs > 3000) {
        recommendations.push({
          id: `load-${m.spaceSlug}`,
          severity: 'medium',
          category: 'performance',
          title: `Tăng tốc thời gian tải ban đầu của ${m.spaceSlug}`,
          detail:
            'p95 thời gian tải vượt 3 giây dễ làm người dùng rời bỏ trước khi vào cảnh. Nên lazy-load vật thể phụ hoặc tối ưu biên dịch shader.',
          metric: `p95: ${m.p95LoadMs} ms · TB: ${m.avgLoadMs} ms`,
        });
      }
      if (m.bounceRatePct > 50 && m.views >= 3) {
        recommendations.push({
          id: `bounce-${m.spaceSlug}`,
          severity: 'medium',
          category: 'ux',
          title: `Cải thiện ấn tượng 15 giây đầu ở ${m.spaceSlug}`,
          detail:
            'Hơn 50% phiên rời map trong chưa đầy 15 giây. Kiểm tra góc camera spawn mặc định, ánh sáng và điểm nhấn thị giác ngay khi vừa vào.',
          metric: `Thoát <15s: ${m.bounceRatePct}%`,
        });
      }
    }

    if (clientErrorsInRange > 0 && (crashFreeSessionRatePct < 98 || clientErrorsInRange >= 3)) {
      const topErr = topErrors[0];
      recommendations.push({
        id: 'client-errors',
        severity: 'high',
        category: 'stability',
        title: `Xử lý lỗi runtime phía trình duyệt (${clientErrorsInRange} lỗi)`,
        detail: topErr
          ? `Lỗi phổ biến nhất (${topErr.kind}): "${topErr.message.slice(0, 90)}"${topErr.affectedSpace ? ` trên map ${topErr.affectedSpace}` : ''}.`
          : 'Phát hiện lỗi JS/WebGL làm giảm tỷ lệ phiên không lỗi.',
        metric: `Crash-free: ${crashFreeSessionRatePct}%`,
      });
    }

    const mobileRow = deviceBreakdown.find((d) => d.deviceType === 'mobile');
    const desktopRow = deviceBreakdown.find((d) => d.deviceType === 'desktop');
    if (mobileRow && mobileRow.avgFps > 0 && mobileRow.avgFps < 35 && (!desktopRow || desktopRow.avgFps >= 45)) {
      recommendations.push({
        id: 'mobile-fps',
        severity: 'medium',
        category: 'performance',
        title: 'Tối ưu mặc định cho thiết bị Mobile',
        detail:
          'FPS trên Mobile thấp hơn đáng kể so với Desktop. Nên tự động hạ DPR tối đa xuống 1.25 và mặc định chất lượng Low/Medium trên điện thoại.',
        metric: `Mobile: ${mobileRow.avgFps} fps${desktopRow?.avgFps ? ` vs Desktop: ${desktopRow.avgFps} fps` : ''}`,
      });
    }

    if (entrySessionsCount >= 5 && funnel[1].conversionFromPrevPct < 45) {
      recommendations.push({
        id: 'funnel-landing-drop',
        severity: 'medium',
        category: 'growth',
        title: 'Tỷ lệ rời bỏ cao ở trang Landing trước khi vào Map',
        detail:
          'Dưới 45% người dùng bấm vào không gian 3D từ trang chủ. Cân nhắc thêm ảnh preview sống động hơn hoặc nút "Vào nhanh" nổi bật ngay màn hình đầu.',
        metric: `Landing → Map: ${funnel[1].conversionFromPrevPct}%`,
      });
    }

    if (mapEnterSessionsCount >= 5 && funnel[4].conversionFromStartPct < 15) {
      recommendations.push({
        id: 'funnel-multiplayer',
        severity: 'low',
        category: 'growth',
        title: 'Tăng khả năng khám phá Phòng Multiplayer',
        detail:
          'Tỷ lệ người vào map tiếp tục tham gia phòng chơi chung còn thấp. Có thể hiển thị badge số người đang online trong phòng để thu hút người chơi tham gia.',
        metric: `Multiplayer: ${funnel[4].sessions}/${mapEnterSessionsCount} phiên`,
      });
    }

    if (activeSessionsInRange >= 5) {
      const lowAdoptionFeature = features.find((f) => f.adoptionRatePct < 12 && f.uses > 0);
      if (lowAdoptionFeature) {
        recommendations.push({
          id: `low-adopt-${lowAdoptionFeature.featureName}`,
          severity: 'low',
          category: 'ux',
          title: `Tính năng "${lowAdoptionFeature.featureName}" ít được khám phá`,
          detail:
            'Tỷ lệ phiên sử dụng dưới 12%. Cân nhắc đưa nút ra vị trí dễ thấy hơn trên HUD hoặc gộp gọn nếu không thực sự cần thiết.',
          metric: `Tiếp cận: ${lowAdoptionFeature.adoptionRatePct}%`,
        });
      }
    }

    const severityRank = { high: 0, medium: 1, low: 2 };
    recommendations.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

    // Overall platform health classification
    let healthStatus: 'healthy' | 'degraded' | 'overloaded' = 'healthy';
    if (elP95 > 120 || errorRatePct >= 5 || cpuLoadPct > 90) {
      healthStatus = 'overloaded';
    } else if (elP95 > 45 || errorRatePct >= 1 || cpuLoadPct > 70) {
      healthStatus = 'degraded';
    }

    const payload: AdminOverviewPayload = {
      generatedAt: new Date(nowMs).toISOString(),
      rangeHours: safeHours,
      healthStatus,
      system: {
        uptimeSec: Math.round(process.uptime()),
        nodeVersion: process.version,
        cpuCores,
        loadAvg1m: Math.round(load1 * 100) / 100,
        loadAvg5m: Math.round(load5 * 100) / 100,
        cpuLoadPct,
        rssMb: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
        heapUsedMb: Math.round((mem.heapUsed / (1024 * 1024)) * 10) / 10,
        heapTotalMb: Math.round((mem.heapTotal / (1024 * 1024)) * 10) / 10,
        systemMemUsedPct: Math.round(((totalSysMem - freeSysMem) / totalSysMem) * 1000) / 10,
        eventLoopLagP50Ms: elP50,
        eventLoopLagP95Ms: elP95,
        eventLoopLagMaxMs: elMax,
      },
      traffic: {
        activeRequests: this.activeRequests,
        peakConcurrentRequests: this.peakConcurrentRequests,
        totalRequests: this.totalRequests,
        status2xx: this.status2xx,
        status3xx: this.status3xx,
        status4xx: this.status4xx,
        status5xx: this.status5xx,
        errorRatePct,
        totalBytesOutMb: Math.round((this.totalBytesOut / (1024 * 1024)) * 100) / 100,
        p50LatencyMs: this.percentile(this.globalLatencies, 50),
        p95LatencyMs: this.percentile(this.globalLatencies, 95),
        p99LatencyMs: this.percentile(this.globalLatencies, 99),
        uniqueVisitors15m: unique15m,
        uniqueVisitors24h: unique24h,
        timeline,
        topEndpoints,
      },
      realtime: {
        activeWsConnections,
        activeRooms,
        onlinePlayers,
        rooms: publicRooms.slice(0, 20),
      },
      summary: {
        totalUsers,
        totalSpaces,
        publishedSpaces,
        totalEventsInRange,
        activeSessionsInRange,
        clientErrorsInRange,
      },
      maps,
      features,
      funnel,
      devices: {
        breakdown: deviceBreakdown,
        topGpus,
        viewportBuckets,
        qualityTiers,
        webgpuSupportPct,
      },
      clientErrors: {
        crashFreeSessionRatePct,
        totalErrors: clientErrorsInRange,
        affectedSessions: errorSessionSet.size,
        topErrors,
      },
      transitions,
      recommendations: recommendations.slice(0, 10),
    };

    if (this.overviewCache.size >= MAX_OVERVIEW_CACHE_ENTRIES) {
      const firstEntry = this.overviewCache.keys().next();
      if (!firstEntry.done) this.overviewCache.delete(firstEntry.value);
    }
    this.overviewCache.set(safeHours, { expiresAt: nowMs + OVERVIEW_CACHE_TTL_MS, payload });
    return payload;
  }
}

export const telemetryService = new TelemetryStore();
