import http from 'node:http';
import { app } from './app';
import { DATABASE_URL, PORT, REDIS_URL } from './config';
import { runMigrations } from './db/migrations';
import { seedDatabase } from './db/seed';
import { closeDatabase, getDatabase } from './db/connection';
import { closePgPool, getPgPool, runPgMigrations } from './db/pgConnection';
import { closeRedisClient, getRedisClient, RedisRoomDirectory } from './infra/redis';
import { attachRoomWebSocketServer } from './realtime/wsServer';
import { telemetryService } from './services/telemetryService';
import { processDueStudySchedules } from './services/notificationService';

try {
  const db = getDatabase();
  runMigrations(db);

  const userCount = db.prepare('SELECT count(*) as count FROM users').get() as { count: number };
  seedDatabase(db);
  if (userCount.count === 0) {
    console.log('Database seeded with default accounts and spaces.');
  }
} catch (err) {
  console.error('Failed to initialize database:', err);
}

const server = http.createServer(app);
// Mitigate Slowloris / hanging connections & header-count abuse while remaining compatible with reverse-proxy keep-alive
server.headersTimeout = 10_000;
server.requestTimeout = 30_000;
server.keepAliveTimeout = 65_000;
server.maxHeadersCount = 100;
server.maxRequestsPerSocket = 1000;

const wsHandle = attachRoomWebSocketServer(server);
telemetryService.attachRealtimeSources(wsHandle.roomManager, wsHandle.wss);

const allowDevSeedCrowd =
  process.env.NODE_ENV !== 'production' || process.env.ALLOW_ROOM_BOTS === '1';
const devSeedCrowd = allowDevSeedCrowd
  ? Number.parseInt(process.env.DEV_SEED_CROWD || '0', 10)
  : 0;
if (Number.isInteger(devSeedCrowd) && devSeedCrowd > 0) {
  const seedSlug = (process.env.DEV_SEED_SPACE || 'vietnam-heritage').trim();
  const roomCode = wsHandle.roomManager.seedDevCrowd(seedSlug, devSeedCrowd);
  console.log(`Seeded ${devSeedCrowd} live crowd users into ${seedSlug} (room ${roomCode}).`);
}

if (DATABASE_URL) {
  runPgMigrations(getPgPool(DATABASE_URL))
    .then(() => console.log('PostgreSQL connected and migrations verified.'))
    .catch((err) => console.error('PostgreSQL startup initialization failed:', err));
}

let redisHeartbeatTimer: NodeJS.Timeout | null = null;
if (REDIS_URL) {
  const redis = getRedisClient(REDIS_URL);
  if (redis) {
    const directory = new RedisRoomDirectory(redis);
    const nodeId = process.env.NODE_ID || `node-${process.pid}`;
    redisHeartbeatTimer = setInterval(() => {
      directory.reportNodeCcu(nodeId, wsHandle.wss.clients.size).catch(() => {
        // ignore transient redis errors
      });
    }, 10_000);
    redisHeartbeatTimer.unref();
    console.log(`Redis connected (${nodeId} CCU heartbeat enabled).`);
  }
}

const scheduleReminderTimer = setInterval(() => {
  processDueStudySchedules().catch((err) => {
    console.warn('Study schedule reminder tick failed:', err);
  });
}, 60_000);
scheduleReminderTimer.unref();

server.listen(PORT, () => {
  console.log(`Dreamerize server running on http://localhost:${PORT}`);
});

let shuttingDown = false;
const gracefulShutdown = (signal: string) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}; shutting down Dreamerize server...`);
  clearInterval(scheduleReminderTimer);
  if (redisHeartbeatTimer) clearInterval(redisHeartbeatTimer);
  wsHandle.close();
  server.close(() => {
    Promise.allSettled([closePgPool(), closeRedisClient()]).finally(() => {
      try {
        closeDatabase();
      } catch {
        // ignore close errors during exit
      }
      process.exit(0);
    });
  });
  setTimeout(() => process.exit(1), 5_000).unref();
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
