import Redis from 'ioredis';
import { REDIS_URL } from '../config';

let activeRedis: Redis | null = null;

export function getRedisClient(url = REDIS_URL): Redis | null {
  if (!url) return null;
  if (!activeRedis) {
    activeRedis = new Redis(url, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: false,
    });
  }
  return activeRedis;
}

export async function closeRedisClient(): Promise<void> {
  if (activeRedis) {
    await activeRedis.quit();
    activeRedis = null;
  }
}

export interface RoomDirectoryEntry {
  roomCode: string;
  spaceSlug: string;
  nodeId: string;
  wsUrl: string;
  playerCount: number;
  maxPlayers: number;
  updatedAt: number;
}

const ROOM_DIRECTORY_KEY = 'dreamerize:rooms:directory';
const GLOBAL_CCU_KEY = 'dreamerize:metrics:ccu:nodes';

/**
 * Multi-node Room Directory & Global CCU coordinator backed by Redis.
 * Enables horizontal scaling across N realtime WebSocket shards.
 */
export class RedisRoomDirectory {
  constructor(private readonly redis: Redis) {}

  public async upsertRoom(entry: RoomDirectoryEntry): Promise<void> {
    await this.redis.hset(ROOM_DIRECTORY_KEY, entry.roomCode, JSON.stringify(entry));
  }

  public async removeRoom(roomCode: string): Promise<void> {
    await this.redis.hdel(ROOM_DIRECTORY_KEY, roomCode);
  }

  public async listRooms(spaceSlug?: string, maxAgeMs = 30_000): Promise<RoomDirectoryEntry[]> {
    const raw = await this.redis.hgetall(ROOM_DIRECTORY_KEY);
    const cutoff = Date.now() - maxAgeMs;
    const out: RoomDirectoryEntry[] = [];
    for (const val of Object.values(raw)) {
      try {
        const entry = JSON.parse(val) as RoomDirectoryEntry;
        if (entry.updatedAt < cutoff) continue;
        if (spaceSlug && entry.spaceSlug !== spaceSlug) continue;
        out.push(entry);
      } catch {
        // skip malformed entry
      }
    }
    return out;
  }

  public async reportNodeCcu(nodeId: string, ccu: number): Promise<void> {
    await this.redis.hset(GLOBAL_CCU_KEY, nodeId, String(Math.max(0, Math.floor(ccu))));
  }

  public async getGlobalCcu(): Promise<number> {
    const raw = await this.redis.hgetall(GLOBAL_CCU_KEY);
    let total = 0;
    for (const v of Object.values(raw)) {
      const n = Number.parseInt(v, 10);
      if (Number.isFinite(n) && n > 0) total += n;
    }
    return total;
  }
}
