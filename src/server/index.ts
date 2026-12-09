import http from 'node:http';
import { app } from './app';
import { PORT } from './config';
import { runMigrations } from './db/migrations';
import { seedDatabase } from './db/seed';
import { closeDatabase, getDatabase } from './db/connection';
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
  wsHandle.close();
  server.close(() => {
    try {
      closeDatabase();
    } catch {
      // ignore close errors during exit
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5_000).unref();
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
