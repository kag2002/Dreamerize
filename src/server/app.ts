import express, { Express } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import authRoutes from './routes/authRoutes';
import spaceRoutes from './routes/spaceRoutes';
import healthRoutes from './routes/healthRoutes';
import { analyticsRouter, adminRouter } from './routes/analyticsRoutes';
import moatRoutes from './routes/moatRoutes';
import progressionRoutes from './routes/progressionRoutes';
import mediaRoutes from './routes/mediaRoutes';
import { telemetryService } from './services/telemetryService';
import { errorHandler } from './middleware/errorHandler';
import { createMusicStreamMiddleware } from './middleware/musicStream';
import { createGzipMiddleware } from './middleware/compression';
import {
  createCsrfOriginGuard,
  createPrototypePollutionGuard,
} from './middleware/securityHardening';

import { MEDIA_CDN_URL, MEDIA_WORKER_URL, MUSIC_PROTECT_DIRECT, NODE_ENV } from './config';

export function normalizeCorsOrigin(raw: string): string | null {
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

export function buildCorsOriginOption(
  rawOrigins: string = process.env.ALLOWED_ORIGINS || '',
  env: string = NODE_ENV
): cors.CorsOptions['origin'] {
  const raw = rawOrigins.trim();
  if (!raw) {
    // Allow same-origin / dev tools in dev & test; in production without ALLOWED_ORIGINS, block cross-origin credential reflection.
    return env === 'production' ? false : true;
  }
  const allowSet = new Set(
    raw
      .split(',')
      .map((s) => normalizeCorsOrigin(s))
      .filter((s): s is string => s !== null)
  );
  return (origin, callback) => {
    if (!origin) {
      callback(null, true);
      return;
    }
    const normalized = normalizeCorsOrigin(origin);
    if (normalized && allowSet.has(normalized)) {
      callback(null, true);
      return;
    }
    callback(null, false);
  };
}

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
  }

  const mediaCdnOrigin = MEDIA_CDN_URL ? normalizeCorsOrigin(MEDIA_CDN_URL) : null;
  const mediaWorkerOrigin = MEDIA_WORKER_URL ? normalizeCorsOrigin(MEDIA_WORKER_URL) : null;
  const roomWsOrigin = process.env.VITE_ROOM_WS_URL
    ? normalizeCorsOrigin(
        process.env.VITE_ROOM_WS_URL.replace(/^wss:/i, 'https:').replace(/^ws:/i, 'http:')
      )
    : null;
  const mediaSrc = mediaCdnOrigin ? `'self' data: blob: ${mediaCdnOrigin}` : `'self' data: blob:`;
  const connectSrcParts = ["'self'", 'ws:', 'wss:'];
  if (mediaCdnOrigin) connectSrcParts.push(mediaCdnOrigin);
  if (mediaWorkerOrigin && mediaWorkerOrigin !== mediaCdnOrigin) {
    connectSrcParts.push(mediaWorkerOrigin);
  }
  if (roomWsOrigin && roomWsOrigin !== mediaCdnOrigin && roomWsOrigin !== mediaWorkerOrigin) {
    connectSrcParts.push(roomWsOrigin);
  }
  const connectSrc = connectSrcParts.join(' ');
  const cspHeader =
    `default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob:; media-src ${mediaSrc}; font-src 'self' data: https://fonts.gstatic.com; connect-src ${connectSrc}; worker-src 'self' blob:; base-uri 'self'; form-action 'self'; frame-ancestors 'self'; object-src 'none'`;

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', cspHeader);
    if (NODE_ENV === 'production') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use(
    cors({
      origin: buildCorsOriginOption(),
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Filename', 'Range', 'X-Dreamerize-Audio'],
      maxAge: 86400
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));
  app.use(createPrototypePollutionGuard());
  app.use('/api', createCsrfOriginGuard());
  app.use(createGzipMiddleware());
  app.use(telemetryService.middleware());

  // Block direct raw /music/* downloads when protection mode is enabled
  if (MUSIC_PROTECT_DIRECT) {
    app.use('/music', (_req, res) => {
      res.status(403).json({
        error: 'Forbidden',
        message: 'Direct music downloads are disabled',
      });
    });
  }

  // Bounded HTTP 206 streaming for /music/* loops before generic static serving
  app.use(createMusicStreamMiddleware());

  // Static assets with tuned cache headers (immutable for Vite hashed bundles, no-cache for HTML, dotfiles denied)
  const publicDir = path.resolve(process.cwd(), 'public');
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir, { maxAge: '1h', etag: true, dotfiles: 'deny' }));
  }

  const clientDistDir = path.resolve(process.cwd(), 'dist/client');
  if (fs.existsSync(clientDistDir)) {
    app.use(
      express.static(clientDistDir, {
        etag: true,
        dotfiles: 'deny',
        setHeaders(res, filePath) {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          }
        },
      })
    );
  }

  // Prevent caching of sensitive auth & admin endpoints
  const noStoreMiddleware: express.RequestHandler = (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  };

  // API Routes
  app.use('/api/auth', noStoreMiddleware, authRoutes);
  app.use('/api/spaces', spaceRoutes);
  app.use('/api/health', healthRoutes);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/moat', moatRoutes);
  app.use('/api/progression', progressionRoutes);
  app.use('/api/media', noStoreMiddleware, mediaRoutes);
  app.use('/api/admin', noStoreMiddleware, adminRouter);

  // Client SPA fallback if in production client build exists
  if (fs.existsSync(clientDistDir)) {
    app.get('*', (_req, res, next) => {
      if (_req.path.startsWith('/api')) {
        return next();
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  // Error Handler
  app.use(errorHandler);

  return app;
}

export const app = createApp();
