import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';
import { ClientMessageSchema, ServerMessage } from '../../shared/types/multiplayer';
import { RoomManager } from './RoomManager';

export const ROOM_TICK_RATE_HZ = 20;
export const ROOM_TICK_INTERVAL_MS = 1000 / ROOM_TICK_RATE_HZ;

export interface RoomWebSocketHandle {
  wss: WebSocketServer;
  roomManager: RoomManager;
  close: () => void;
}

function sendError(ws: WebSocket, code: string, message: string): void {
  if (ws.readyState === WebSocket.OPEN) {
    const payload: ServerMessage = { type: 'error', code, message };
    ws.send(JSON.stringify(payload));
  }
}

export function attachRoomWebSocketServer(
  httpServer: http.Server,
  roomManager: RoomManager = new RoomManager(),
): RoomWebSocketHandle {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  const tickTimer = setInterval(() => {
    roomManager.tickAll(Date.now());
  }, ROOM_TICK_INTERVAL_MS);
  tickTimer.unref();

  wss.on('connection', (ws) => {
    const clientId = `usr_${randomUUID().slice(0, 8)}`;

    ws.on('message', (raw) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw.toString());
      } catch {
        sendError(ws, 'INVALID_JSON', 'Payload must be valid JSON');
        return;
      }

      const validation = ClientMessageSchema.safeParse(parsed);
      if (!validation.success) {
        sendError(
          ws,
          'INVALID_MESSAGE',
          validation.error.issues[0]?.message ?? 'Invalid client message schema',
        );
        return;
      }

      roomManager.handleMessage(clientId, ws, validation.data, Date.now());
    });

    ws.on('close', () => {
      roomManager.removeClient(clientId);
    });

    ws.on('error', () => {
      roomManager.removeClient(clientId);
    });
  });

  let closed = false;
  const cleanup = () => {
    if (closed) return;
    closed = true;
    clearInterval(tickTimer);
    for (const client of wss.clients) {
      client.terminate();
    }
    wss.close();
  };

  wss.on('close', () => {
    clearInterval(tickTimer);
  });

  httpServer.on('close', cleanup);

  return {
    wss,
    roomManager,
    close: cleanup,
  };
}
