import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { WebSocket, WebSocketServer } from 'ws';
import { ClientMessageSchema, ServerMessage } from '../../shared/types/multiplayer';
import { RoomManager } from './RoomManager';

export const ROOM_TICK_RATE_HZ = 20;
export const ROOM_TICK_INTERVAL_MS = 1000 / ROOM_TICK_RATE_HZ;
export const WS_MAX_PAYLOAD_BYTES = 16 * 1024;
export const WS_RATE_LIMIT_BURST = 90;
export const WS_RATE_LIMIT_REFILL_PER_SEC = 60;
export const WS_MAX_CONNECTIONS_PER_IP = 200;
export const WS_MAX_TOTAL_CONNECTIONS = 1000;
export const WS_HEARTBEAT_INTERVAL_MS = 30_000;
export const WS_MAX_BUFFERED_BYTES = 512 * 1024;

export interface RoomWebSocketOptions {
  allowedOrigins?: Set<string>;
  maxConnectionsPerIp?: number;
  maxTotalConnections?: number;
  heartbeatIntervalMs?: number;
}

export interface RoomWebSocketHandle {
  wss: WebSocketServer;
  roomManager: RoomManager;
  getDiagnostics: () => Readonly<Record<string, number>>;
  close: () => void;
}

const WS_DIAGNOSTIC_ALLOWLIST: Record<string, string> = {
  RATE_LIMITED: 'Too many WebSocket messages; slow down',
  INVALID_JSON: 'Payload must be valid JSON',
  INVALID_MESSAGE: 'Invalid client message payload',
  ORIGIN_DENIED: 'Origin not allowed',
  IP_LIMIT: 'Too many concurrent WebSocket connections',
  SERVER_FULL: 'WebSocket server at maximum capacity',
  BINARY_NOT_ALLOWED: 'Binary WebSocket frames are not supported',
};

/**
 * Maps internal protocol error codes to strictly allowlisted static messages
 * so untrusted client payloads or internal schema details are never echoed or logged.
 */
export function formatWsDiagnostic(code: string): string {
  return WS_DIAGNOSTIC_ALLOWLIST[code] ?? 'Protocol error';
}

export function normalizeWsOrigin(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.host) return null;
    return `${parsed.protocol.toLowerCase()}//${parsed.host.toLowerCase()}`;
  } catch {
    return null;
  }
}

function parseEnvAllowedOrigins(): Set<string> {
  const raw = process.env.ALLOWED_ORIGINS || '';
  const out = new Set<string>();
  for (const part of raw.split(',')) {
    const normalized = normalizeWsOrigin(part);
    if (normalized) out.add(normalized);
  }
  return out;
}

export function isAllowedWsOrigin(
  origin: string | undefined,
  allowedOrigins: ReadonlySet<string>,
  hostHeader?: string,
  isProduction = process.env.NODE_ENV === 'production',
): boolean {
  if (!origin) return true;
  const normalizedOrigin = normalizeWsOrigin(origin);
  if (!normalizedOrigin) return false;
  if (allowedOrigins.size > 0) {
    if (allowedOrigins.has(normalizedOrigin)) return true;
    // Support callers passing raw un-normalized entries into options.allowedOrigins
    for (const entry of allowedOrigins) {
      if (normalizeWsOrigin(entry) === normalizedOrigin) return true;
    }
    return false;
  }
  if (!isProduction) return true;
  // In production without explicit ALLOWED_ORIGINS, allow only same-host http(s) browser origins
  if (hostHeader) {
    try {
      const parsed = new URL(normalizedOrigin);
      return parsed.host.toLowerCase() === hostHeader.trim().toLowerCase();
    } catch {
      return false;
    }
  }
  return false;
}

function sendError(ws: WebSocket, code: string, message: string): void {
  if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < WS_MAX_BUFFERED_BYTES) {
    const payload: ServerMessage = { type: 'error', code, message };
    ws.send(JSON.stringify(payload));
  }
}

function normalizeIpAddress(raw: string): string {
  const trimmed = raw.trim();
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(trimmed);
  if (mapped && isIP(mapped[1]) === 4) {
    return mapped[1];
  }
  return trimmed;
}

function parseValidIpHeader(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > 45 || isIP(trimmed) === 0) {
    return undefined;
  }
  return normalizeIpAddress(trimmed);
}

export function resolveClientIp(
  req: Pick<http.IncomingMessage, 'headers' | 'socket'>,
  trustProxy = process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true',
): string {
  if (trustProxy) {
    const cfIp = typeof req.headers['cf-connecting-ip'] === 'string'
      ? parseValidIpHeader(req.headers['cf-connecting-ip'])
      : undefined;
    if (cfIp) {
      return cfIp;
    }
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim()) {
      const firstHop = parseValidIpHeader(xff.split(',')[0]);
      if (firstHop) return firstHop;
    }
  }
  const remote = req.socket?.remoteAddress;
  return remote ? normalizeIpAddress(remote) : 'unknown';
}

export function attachRoomWebSocketServer(
  httpServer: http.Server,
  roomManager: RoomManager = new RoomManager(),
  options: RoomWebSocketOptions = {},
): RoomWebSocketHandle {
  const allowedOrigins = options.allowedOrigins ?? parseEnvAllowedOrigins();
  const maxConnectionsPerIp = Math.max(1, options.maxConnectionsPerIp ?? WS_MAX_CONNECTIONS_PER_IP);
  const maxTotalConnections = Math.max(1, options.maxTotalConnections ?? WS_MAX_TOTAL_CONNECTIONS);
  const heartbeatIntervalMs = Math.max(1000, options.heartbeatIntervalMs ?? WS_HEARTBEAT_INTERVAL_MS);

  const ipConnCounts = new Map<string, number>();
  const aliveSockets = new WeakMap<WebSocket, boolean>();
  const diagnosticCounts: Record<string, number> = {
    RATE_LIMITED: 0,
    INVALID_JSON: 0,
    INVALID_MESSAGE: 0,
    ORIGIN_DENIED: 0,
    IP_LIMIT: 0,
    SERVER_FULL: 0,
    BINARY_NOT_ALLOWED: 0,
  };
  const recordDiagnostic = (code: keyof typeof diagnosticCounts) => {
    diagnosticCounts[code] = (diagnosticCounts[code] ?? 0) + 1;
  };

  const getClientIp = (req: http.IncomingMessage): string => resolveClientIp(req);

  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: WS_MAX_PAYLOAD_BYTES,
    perMessageDeflate: false,
    verifyClient: (info, done) => {
      const origin = info.req.headers.origin;
      if (!isAllowedWsOrigin(origin, allowedOrigins, info.req.headers.host)) {
        recordDiagnostic('ORIGIN_DENIED');
        done(false, 403, formatWsDiagnostic('ORIGIN_DENIED'));
        return;
      }
      if (wss.clients.size >= maxTotalConnections) {
        recordDiagnostic('SERVER_FULL');
        done(false, 503, formatWsDiagnostic('SERVER_FULL'));
        return;
      }
      const ip = getClientIp(info.req);
      if ((ipConnCounts.get(ip) ?? 0) >= maxConnectionsPerIp) {
        recordDiagnostic('IP_LIMIT');
        done(false, 429, formatWsDiagnostic('IP_LIMIT'));
        return;
      }
      done(true);
    },
  });

  const tickTimer = setInterval(() => {
    roomManager.tickAll(Date.now());
  }, ROOM_TICK_INTERVAL_MS);
  tickTimer.unref();

  const heartbeatTimer = setInterval(() => {
    for (const client of wss.clients) {
      if (aliveSockets.get(client) === false || client.bufferedAmount > WS_MAX_BUFFERED_BYTES) {
        client.terminate();
        continue;
      }
      aliveSockets.set(client, false);
      try {
        client.ping();
      } catch {
        client.terminate();
      }
    }
  }, heartbeatIntervalMs);
  heartbeatTimer.unref();

  wss.on('connection', (ws, req) => {
    const clientId = `usr_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const ip = getClientIp(req);
    const currentIpCount = ipConnCounts.get(ip) ?? 0;
    if (wss.clients.size > maxTotalConnections) {
      recordDiagnostic('SERVER_FULL');
      ws.close(1013, formatWsDiagnostic('SERVER_FULL'));
      return;
    }
    if (currentIpCount >= maxConnectionsPerIp) {
      recordDiagnostic('IP_LIMIT');
      ws.close(1013, formatWsDiagnostic('IP_LIMIT'));
      return;
    }
    ipConnCounts.set(ip, currentIpCount + 1);
    aliveSockets.set(ws, true);

    let released = false;
    const releaseClient = () => {
      if (released) return;
      released = true;
      roomManager.removeClient(clientId);
      const nextCount = (ipConnCounts.get(ip) ?? 1) - 1;
      if (nextCount <= 0) {
        ipConnCounts.delete(ip);
      } else {
        ipConnCounts.set(ip, nextCount);
      }
    };

    ws.on('pong', () => {
      aliveSockets.set(ws, true);
    });

    let tokens = WS_RATE_LIMIT_BURST;
    let lastRefillAt = Date.now();
    let lastRateErrorAt = 0;
    let invalidFrames = 0;
    let rateViolations = 0;

    ws.on('message', (raw, isBinary) => {
      aliveSockets.set(ws, true);
      if (isBinary) {
        invalidFrames += 1;
        recordDiagnostic('BINARY_NOT_ALLOWED');
        sendError(ws, 'BINARY_NOT_ALLOWED', formatWsDiagnostic('BINARY_NOT_ALLOWED'));
        if (invalidFrames >= 15) ws.close(1003, 'Binary frames not supported');
        return;
      }
      const nowMs = Date.now();
      const elapsedSec = Math.max(0, (nowMs - lastRefillAt) / 1000);
      if (elapsedSec > 0) {
        tokens = Math.min(WS_RATE_LIMIT_BURST, tokens + elapsedSec * WS_RATE_LIMIT_REFILL_PER_SEC);
        lastRefillAt = nowMs;
      }
      if (tokens < 1) {
        rateViolations += 1;
        recordDiagnostic('RATE_LIMITED');
        if (nowMs - lastRateErrorAt >= 1000) {
          lastRateErrorAt = nowMs;
          sendError(ws, 'RATE_LIMITED', formatWsDiagnostic('RATE_LIMITED'));
        }
        if (rateViolations >= 40) {
          ws.close(1008, 'Sustained rate limit exceeded');
        }
        return;
      }
      rateViolations = Math.max(0, rateViolations - 1);
      tokens -= 1;

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw.toString());
      } catch {
        invalidFrames += 1;
        recordDiagnostic('INVALID_JSON');
        tokens = Math.max(0, tokens - 4);
        sendError(ws, 'INVALID_JSON', formatWsDiagnostic('INVALID_JSON'));
        if (invalidFrames >= 15) ws.close(1008, 'Too many malformed frames');
        return;
      }

      const validation = ClientMessageSchema.safeParse(parsed);
      if (!validation.success) {
        invalidFrames += 1;
        recordDiagnostic('INVALID_MESSAGE');
        tokens = Math.max(0, tokens - 4);
        sendError(ws, 'INVALID_MESSAGE', formatWsDiagnostic('INVALID_MESSAGE'));
        if (invalidFrames >= 15) ws.close(1008, 'Too many malformed frames');
        return;
      }

      roomManager.handleMessage(clientId, ws, validation.data, nowMs);
    });

    ws.on('close', releaseClient);
    ws.on('error', releaseClient);
  });

  let closed = false;
  const cleanup = () => {
    if (closed) return;
    closed = true;
    clearInterval(tickTimer);
    clearInterval(heartbeatTimer);
    for (const client of wss.clients) {
      client.terminate();
    }
    wss.close();
  };

  wss.on('close', () => {
    clearInterval(tickTimer);
    clearInterval(heartbeatTimer);
  });

  httpServer.on('close', cleanup);

  return {
    wss,
    roomManager,
    getDiagnostics: () => ({ ...diagnosticCounts }),
    close: cleanup,
  };
}
