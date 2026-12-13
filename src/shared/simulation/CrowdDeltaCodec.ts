import { SpiritPlayerState } from '../types/multiplayer';

/**
 * Compact binary delta codec for large rooms (1,000+ users studying together).
 *
 * Wire format (little-endian):
 *   Header (8 bytes):
 *     - magic:   uint16 (0x4452 = 'DR')
 *     - flags:   uint8  (bit 0: isKeyframe)
 *     - reserved:uint8  (0)
 *     - count:   uint32 (number of player records)
 *   Per-player record (20 bytes):
 *     - slotId:  uint32 (stable numeric index assigned by CrowdDeltaTracker)
 *     - x:       float32
 *     - y:       float32
 *     - z:       float32
 *     - packed:  uint32 (bit 0: facing >= 0, bit 1: isStudying, bits 2..15: vx quantized, bits 16..31: vz quantized)
 *
 * Compared to ~500 bytes/player in JSON, this uses 20 bytes/player (25x smaller)
 * and elides stationary/studying players whose positions are computed deterministically on the client.
 */

export const CROWD_DELTA_MAGIC = 0x4452;
export const CROWD_DELTA_HEADER_BYTES = 8;
export const CROWD_DELTA_RECORD_BYTES = 20;
const VEL_SCALE = 100;
const POS_EPSILON_SQ = 0.02 * 0.02;

export interface DecodedCrowdRecord {
  slotId: number;
  pos: [number, number, number];
  vel: [number, number];
  facing: -1 | 1;
  isStudying: boolean;
}

export interface DecodedCrowdFrame {
  isKeyframe: boolean;
  records: DecodedCrowdRecord[];
}

function clampInt14(v: number): number {
  const n = Math.round(v);
  if (n < -8191) return -8191;
  if (n > 8191) return 8191;
  return n;
}

export function encodeCrowdDeltaFrame(
  records: readonly DecodedCrowdRecord[],
  isKeyframe: boolean,
): Uint8Array {
  const buf = new ArrayBuffer(CROWD_DELTA_HEADER_BYTES + records.length * CROWD_DELTA_RECORD_BYTES);
  const view = new DataView(buf);

  view.setUint16(0, CROWD_DELTA_MAGIC, true);
  view.setUint8(2, isKeyframe ? 1 : 0);
  view.setUint8(3, 0);
  view.setUint32(4, records.length, true);

  let offset = CROWD_DELTA_HEADER_BYTES;
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    view.setUint32(offset, r.slotId >>> 0, true);
    view.setFloat32(offset + 4, r.pos[0], true);
    view.setFloat32(offset + 8, r.pos[1], true);
    view.setFloat32(offset + 12, r.pos[2], true);

    const facingBit = r.facing >= 0 ? 1 : 0;
    const studyBit = r.isStudying ? 2 : 0;
    const qvx = (clampInt14(r.vel[0] * VEL_SCALE) + 8192) & 0x3fff; // 14 bits
    const qvz = (clampInt14(r.vel[1] * VEL_SCALE) + 8192) & 0x3fff; // 14 bits
    const packed = facingBit | studyBit | (qvx << 2) | (qvz << 16);
    view.setUint32(offset + 16, packed >>> 0, true);

    offset += CROWD_DELTA_RECORD_BYTES;
  }

  return new Uint8Array(buf);
}

export function decodeCrowdDeltaFrame(bytes: Uint8Array): DecodedCrowdFrame {
  if (bytes.byteLength < CROWD_DELTA_HEADER_BYTES) {
    throw new Error('Crowd delta frame too short');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = view.getUint16(0, true);
  if (magic !== CROWD_DELTA_MAGIC) {
    throw new Error(`Invalid crowd delta magic: 0x${magic.toString(16)}`);
  }

  const flags = view.getUint8(2);
  const isKeyframe = (flags & 1) === 1;
  const count = view.getUint32(4, true);
  const expectedBytes = CROWD_DELTA_HEADER_BYTES + count * CROWD_DELTA_RECORD_BYTES;
  if (bytes.byteLength < expectedBytes) {
    throw new Error(`Truncated crowd delta frame: expected ${expectedBytes} bytes, got ${bytes.byteLength}`);
  }

  const records: DecodedCrowdRecord[] = new Array(count);
  let offset = CROWD_DELTA_HEADER_BYTES;
  for (let i = 0; i < count; i++) {
    const slotId = view.getUint32(offset, true);
    const x = view.getFloat32(offset + 4, true);
    const y = view.getFloat32(offset + 8, true);
    const z = view.getFloat32(offset + 12, true);
    const packed = view.getUint32(offset + 16, true);

    const facing: -1 | 1 = (packed & 1) === 1 ? 1 : -1;
    const isStudying = (packed & 2) === 2;
    const qvx = ((packed >>> 2) & 0x3fff) - 8192;
    const qvz = ((packed >>> 16) & 0x3fff) - 8192;

    records[i] = {
      slotId,
      pos: [x, y, z],
      vel: [qvx / VEL_SCALE, qvz / VEL_SCALE],
      facing,
      isStudying,
    };
    offset += CROWD_DELTA_RECORD_BYTES;
  }

  return { isKeyframe, records };
}

interface TrackedSlot {
  slotId: number;
  x: number;
  y: number;
  z: number;
  facing: -1 | 1;
  isStudying: boolean;
}

/**
 * Stateful per-room tracker that assigns compact numeric slotIds and emits
 * minimal binary delta frames (skipping stationary & studying players).
 */
export class CrowdDeltaTracker {
  private nextSlotId = 1;
  private readonly slots = new Map<string, TrackedSlot>();

  public getSlotId(playerId: string): number | undefined {
    return this.slots.get(playerId)?.slotId;
  }

  public prune(activePlayerIds: ReadonlySet<string>): void {
    for (const id of this.slots.keys()) {
      if (!activePlayerIds.has(id)) {
        this.slots.delete(id);
      }
    }
  }

  public buildDelta(
    players: readonly SpiritPlayerState[],
    forceKeyframe = false,
  ): { frame: Uint8Array; updatedCount: number; skippedCount: number } {
    const dirty: DecodedCrowdRecord[] = [];
    let skippedCount = 0;

    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      const isStudying = Boolean(p.studying);
      const prev = this.slots.get(p.id);

      if (!prev) {
        const slotId = this.nextSlotId++;
        this.slots.set(p.id, {
          slotId,
          x: p.pos[0],
          y: p.pos[1],
          z: p.pos[2],
          facing: p.facing,
          isStudying,
        });
        dirty.push({
          slotId,
          pos: [p.pos[0], p.pos[1], p.pos[2]],
          vel: [p.vel[0], p.vel[1]],
          facing: p.facing,
          isStudying,
        });
        continue;
      }

      const dx = p.pos[0] - prev.x;
      const dy = p.pos[1] - prev.y;
      const dz = p.pos[2] - prev.z;
      const movedSq = dx * dx + dy * dy + dz * dz;
      const stateChanged = prev.isStudying !== isStudying || prev.facing !== p.facing;

      // Studying players follow deterministic client-side bobbing; skip unless state changed or keyframe forced
      if (!forceKeyframe && !stateChanged && (isStudying || movedSq < POS_EPSILON_SQ)) {
        skippedCount++;
        continue;
      }

      prev.x = p.pos[0];
      prev.y = p.pos[1];
      prev.z = p.pos[2];
      prev.facing = p.facing;
      prev.isStudying = isStudying;

      dirty.push({
        slotId: prev.slotId,
        pos: [p.pos[0], p.pos[1], p.pos[2]],
        vel: [p.vel[0], p.vel[1]],
        facing: p.facing,
        isStudying,
      });
    }

    return {
      frame: encodeCrowdDeltaFrame(dirty, forceKeyframe),
      updatedCount: dirty.length,
      skippedCount,
    };
  }
}
