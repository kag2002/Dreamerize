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
export const CROWD_DELTA_QUANTIZED_RECORD_BYTES = 12;
export const CROWD_DELTA_FLAG_KEYFRAME = 1;
export const CROWD_DELTA_FLAG_QUANTIZED = 2;
const VEL_SCALE = 100;
const POS_QUANT_SCALE = 100;
const POS_QUANT_MAX_ABS = 320;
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

function clampInt16(v: number): number {
  const n = Math.round(v);
  if (n < -32767) return -32767;
  if (n > 32767) return 32767;
  return n;
}

function packRecordFlags(r: DecodedCrowdRecord): number {
  const facingBit = r.facing >= 0 ? 1 : 0;
  const studyBit = r.isStudying ? 2 : 0;
  const qvx = (clampInt14(r.vel[0] * VEL_SCALE) + 8192) & 0x3fff; // 14 bits
  const qvz = (clampInt14(r.vel[1] * VEL_SCALE) + 8192) & 0x3fff; // 14 bits
  return (facingBit | studyBit | (qvx << 2) | (qvz << 16)) >>> 0;
}

export function canQuantizeCrowdRecords(records: readonly DecodedCrowdRecord[]): boolean {
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    if (r.slotId < 0 || r.slotId > 65535) return false;
    const x = r.pos[0];
    const y = r.pos[1];
    const z = r.pos[2];
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(z) ||
      Math.abs(x) > POS_QUANT_MAX_ABS ||
      Math.abs(y) > POS_QUANT_MAX_ABS ||
      Math.abs(z) > POS_QUANT_MAX_ABS
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Filters crowd records to those within `radiusMeters` on the XZ plane of `listenerPos`.
 */
export function filterCrowdRecordsByAoi(
  records: readonly DecodedCrowdRecord[],
  listenerPos: readonly [number, number, number],
  radiusMeters: number,
): DecodedCrowdRecord[] {
  const rSq = radiusMeters * radiusMeters;
  const lx = listenerPos[0];
  const lz = listenerPos[2];
  const out: DecodedCrowdRecord[] = [];
  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    const dx = rec.pos[0] - lx;
    const dz = rec.pos[2] - lz;
    if (dx * dx + dz * dz <= rSq) {
      out.push(rec);
    }
  }
  return out;
}

export function encodeCrowdDeltaFrameQuantized(
  records: readonly DecodedCrowdRecord[],
  isKeyframe: boolean,
): Uint8Array {
  const buf = new ArrayBuffer(
    CROWD_DELTA_HEADER_BYTES + records.length * CROWD_DELTA_QUANTIZED_RECORD_BYTES,
  );
  const view = new DataView(buf);

  const flags = (isKeyframe ? CROWD_DELTA_FLAG_KEYFRAME : 0) | CROWD_DELTA_FLAG_QUANTIZED;
  view.setUint16(0, CROWD_DELTA_MAGIC, true);
  view.setUint8(2, flags);
  view.setUint8(3, 0);
  view.setUint32(4, records.length, true);

  let offset = CROWD_DELTA_HEADER_BYTES;
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    view.setUint16(offset, r.slotId & 0xffff, true);
    view.setInt16(offset + 2, clampInt16(r.pos[0] * POS_QUANT_SCALE), true);
    view.setInt16(offset + 4, clampInt16(r.pos[1] * POS_QUANT_SCALE), true);
    view.setInt16(offset + 6, clampInt16(r.pos[2] * POS_QUANT_SCALE), true);
    view.setUint32(offset + 8, packRecordFlags(r), true);
    offset += CROWD_DELTA_QUANTIZED_RECORD_BYTES;
  }

  return new Uint8Array(buf);
}

export function encodeCrowdDeltaFrame(
  records: readonly DecodedCrowdRecord[],
  isKeyframe: boolean,
): Uint8Array {
  const buf = new ArrayBuffer(CROWD_DELTA_HEADER_BYTES + records.length * CROWD_DELTA_RECORD_BYTES);
  const view = new DataView(buf);

  view.setUint16(0, CROWD_DELTA_MAGIC, true);
  view.setUint8(2, isKeyframe ? CROWD_DELTA_FLAG_KEYFRAME : 0);
  view.setUint8(3, 0);
  view.setUint32(4, records.length, true);

  let offset = CROWD_DELTA_HEADER_BYTES;
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    view.setUint32(offset, r.slotId >>> 0, true);
    view.setFloat32(offset + 4, r.pos[0], true);
    view.setFloat32(offset + 8, r.pos[1], true);
    view.setFloat32(offset + 12, r.pos[2], true);
    view.setUint32(offset + 16, packRecordFlags(r), true);

    offset += CROWD_DELTA_RECORD_BYTES;
  }

  return new Uint8Array(buf);
}

export function encodeCrowdDeltaFrameAuto(
  records: readonly DecodedCrowdRecord[],
  isKeyframe: boolean,
): Uint8Array {
  return canQuantizeCrowdRecords(records)
    ? encodeCrowdDeltaFrameQuantized(records, isKeyframe)
    : encodeCrowdDeltaFrame(records, isKeyframe);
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
  const isKeyframe = (flags & CROWD_DELTA_FLAG_KEYFRAME) !== 0;
  const isQuantized = (flags & CROWD_DELTA_FLAG_QUANTIZED) !== 0;
  const count = view.getUint32(4, true);
  const recordBytes = isQuantized ? CROWD_DELTA_QUANTIZED_RECORD_BYTES : CROWD_DELTA_RECORD_BYTES;
  const expectedBytes = CROWD_DELTA_HEADER_BYTES + count * recordBytes;
  if (bytes.byteLength < expectedBytes) {
    throw new Error(`Truncated crowd delta frame: expected ${expectedBytes} bytes, got ${bytes.byteLength}`);
  }

  const records: DecodedCrowdRecord[] = new Array(count);
  let offset = CROWD_DELTA_HEADER_BYTES;
  for (let i = 0; i < count; i++) {
    let slotId: number;
    let x: number;
    let y: number;
    let z: number;
    let packed: number;

    if (isQuantized) {
      slotId = view.getUint16(offset, true);
      x = view.getInt16(offset + 2, true) / POS_QUANT_SCALE;
      y = view.getInt16(offset + 4, true) / POS_QUANT_SCALE;
      z = view.getInt16(offset + 6, true) / POS_QUANT_SCALE;
      packed = view.getUint32(offset + 8, true);
    } else {
      slotId = view.getUint32(offset, true);
      x = view.getFloat32(offset + 4, true);
      y = view.getFloat32(offset + 8, true);
      z = view.getFloat32(offset + 12, true);
      packed = view.getUint32(offset + 16, true);
    }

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
    offset += recordBytes;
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
  ): {
    frame: Uint8Array;
    records: DecodedCrowdRecord[];
    updatedCount: number;
    skippedCount: number;
  } {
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
      frame: encodeCrowdDeltaFrameAuto(dirty, forceKeyframe),
      records: dirty,
      updatedCount: dirty.length,
      skippedCount,
    };
  }
}
