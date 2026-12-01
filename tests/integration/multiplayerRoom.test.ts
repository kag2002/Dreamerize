import http from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { attachRoomWebSocketServer, RoomWebSocketHandle } from '../../src/server/realtime/wsServer';
import { ClientMessage, ServerMessage } from '../../src/shared/types/multiplayer';

interface BufferedWsClient {
  ws: WebSocket;
  messages: ServerMessage[];
  waitFor(predicate: (msg: ServerMessage) => boolean, timeoutMs?: number): Promise<ServerMessage>;
  send(msg: ClientMessage): void;
  close(): Promise<void>;
}

async function connectTestClient(url: string): Promise<BufferedWsClient> {
  const ws = new WebSocket(url);
  const messages: ServerMessage[] = [];
  const waiters: Array<{
    predicate: (msg: ServerMessage) => boolean;
    resolve: (msg: ServerMessage) => void;
    reject: (err: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  }> = [];

  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString()) as ServerMessage;
    for (let i = 0; i < waiters.length; i++) {
      if (waiters[i].predicate(msg)) {
        const [matched] = waiters.splice(i, 1);
        clearTimeout(matched.timer);
        matched.resolve(msg);
        return;
      }
    }
    messages.push(msg);
  });

  await new Promise<void>((resolve, reject) => {
    ws.once('open', () => resolve());
    ws.once('error', (err) => reject(err));
  });

  return {
    ws,
    messages,
    waitFor(predicate, timeoutMs = 3000) {
      const existingIdx = messages.findIndex(predicate);
      if (existingIdx !== -1) {
        const [matched] = messages.splice(existingIdx, 1);
        return Promise.resolve(matched);
      }

      return new Promise<ServerMessage>((resolve, reject) => {
        const timer = setTimeout(() => {
          const idx = waiters.findIndex((w) => w.resolve === resolve);
          if (idx !== -1) waiters.splice(idx, 1);
          reject(new Error(`Timed out waiting for WS message after ${timeoutMs}ms`));
        }, timeoutMs);
        waiters.push({ predicate, resolve, reject, timer });
      });
    },
    send(msg) {
      ws.send(JSON.stringify(msg));
    },
    async close() {
      if (ws.readyState === WebSocket.CLOSED) return;
      await new Promise<void>((resolve) => {
        ws.once('close', () => resolve());
        ws.close();
      });
    },
  };
}

describe('Multiplayer Room WebSocket Integration', () => {
  let httpServer: http.Server | null = null;
  let wsHandle: RoomWebSocketHandle | null = null;
  const clients: BufferedWsClient[] = [];

  afterEach(async () => {
    for (const c of clients.splice(0)) {
      await c.close();
    }
    wsHandle?.close();
    wsHandle = null;
    if (httpServer) {
      await new Promise<void>((resolve) => httpServer!.close(() => resolve()));
      httpServer = null;
    }
  });

  it('connects two clients to the same private room, syncs movement, chat quick vote, accessories, and cleans up', async () => {
    httpServer = http.createServer();
    wsHandle = attachRoomWebSocketServer(httpServer);

    await new Promise<void>((resolve) => httpServer!.listen(0, '127.0.0.1', () => resolve()));
    const address = httpServer.address();
    if (!address || typeof address === 'string') {
      throw new Error('Expected ephemeral TCP port');
    }

    const wsUrl = `ws://127.0.0.1:${address.port}/ws`;
    const client1 = await connectTestClient(wsUrl);
    const client2 = await connectTestClient(wsUrl);
    clients.push(client1, client2);

    // Ping/pong health check
    client1.send({ type: 'ping', t: 12345 });
    const pong = await client1.waitFor((m) => m.type === 'pong');
    expect(pong).toMatchObject({ type: 'pong', t: 12345 });

    // Client 1 creates a private room
    client1.send({
      type: 'join_room',
      mode: 'private_create',
      spaceSlug: 'breezy-meadow',
      name: 'Alice_Host',
      role: 'host',
      characterId: 'meo-huh',
    });

    const joined1 = (await client1.waitFor((m) => m.type === 'joined_room')) as Extract<
      ServerMessage,
      { type: 'joined_room' }
    >;
    const roomCode = joined1.snapshot.roomCode;
    expect(roomCode).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(joined1.snapshot.players).toHaveLength(1);

    // Client 2 joins the same private room
    client2.send({
      type: 'join_room',
      mode: 'private_join',
      roomCode,
      spaceSlug: 'breezy-meadow',
      name: 'Bob_Member',
      role: 'member',
      characterId: 'capybara-chill',
    });

    const joined2 = (await client2.waitFor((m) => m.type === 'joined_room')) as Extract<
      ServerMessage,
      { type: 'joined_room' }
    >;
    expect(joined2.snapshot.roomCode).toBe(roomCode);
    expect(joined2.snapshot.players).toHaveLength(2);

    // Client 1 moves -> Client 2 observes updated position in room_snapshot
    client1.send({
      type: 'move_input',
      pos: [6.5, 0, -2.25],
      vel: [2.0, 0],
      facing: 1,
      animState: 'walk',
    });

    const moveSync = (await client2.waitFor(
      (m) =>
        m.type === 'room_snapshot' &&
        m.snapshot.players.some((p) => p.id === joined1.playerId && Math.abs(p.pos[0] - 6.5) < 0.01),
    )) as Extract<ServerMessage, { type: 'room_snapshot' }>;

    const aliceAfterMove = moveSync.snapshot.players.find((p) => p.id === joined1.playerId);
    expect(aliceAfterMove?.pos[2]).toBeCloseTo(-2.25, 2);

    // Client 1 sends quick-vote chat -> Client 2 sees quickVoteAgree = 1 and voteTag = 'agree'
    client1.send({
      type: 'send_chat',
      text: '+1 chốt kèo',
    });

    const chatSync = (await client2.waitFor(
      (m) =>
        m.type === 'room_snapshot' &&
        m.snapshot.votingZone.quickVoteAgree === 1 &&
        m.snapshot.players.some((p) => p.id === joined1.playerId && p.activeChat?.voteTag === 'agree'),
    )) as Extract<ServerMessage, { type: 'room_snapshot' }>;
    expect(chatSync.snapshot.votingZone.quickVoteAgree).toBe(1);

    // Client 2 updates accessories -> Client 1 observes hat and statusSign
    client2.send({
      type: 'update_accessories',
      accessories: {
        hat: 'crown',
        glasses: 'pixel',
        statusSign: 'AFK Boba',
      },
    });

    const accSync = (await client1.waitFor(
      (m) =>
        m.type === 'room_snapshot' &&
        m.snapshot.players.some(
          (p) =>
            p.id === joined2.playerId &&
            p.accessories.hat === 'crown' &&
            p.accessories.statusSign === 'AFK Boba',
        ),
    )) as Extract<ServerMessage, { type: 'room_snapshot' }>;

    const bobAcc = accSync.snapshot.players.find((p) => p.id === joined2.playerId)?.accessories;
    expect(bobAcc).toEqual({
      hat: 'crown',
      glasses: 'pixel',
      held: 'none',
      statusSign: 'AFK Boba',
    });

    // Clean disconnect cleans up empty room
    await client1.close();
    await client2.close();
    clients.length = 0;

    // Wait briefly for server close handlers to fire
    await new Promise((r) => setTimeout(r, 40));
    expect(wsHandle.roomManager.getRoomCount()).toBe(0);
  });
});
