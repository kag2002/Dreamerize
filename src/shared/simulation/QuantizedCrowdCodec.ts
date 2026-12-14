import type { SpiritPlayerState } from '../types/multiplayer';

/**
 * Ultra-compact 10-byte quantized binary codec + 3-tier distance-scaled sync.
 *
 * Wire format (little-endian):
 *   Header (6 bytes):
 *     - magic:  uint16 (0x4451 = 'DQ')
 *     - count:  uint32
 *   Per-player record (10 bytes, 2cm precision across [-655m, +655m]):
 *     - slotId: uint16
 *     - qx:     int16  (round(x * 50))
 *     - qy:     int16  (round(y * 50))
 *     - qz:     int16  (round(z * 50))
 *     - flags:  uint16 (bit 0: facing >= 0, bit 1: isStudying)
 */
export const QUANTIZED_CROWD_MAGIC = 0x4451;
export const QUANTIZED_HEADER_BYTES = 6;
export const QUANTIZED_RECORD_BYTES = 10;
export const QUANTIZED_POS_SCALE = 50; // 0.02m (2cm) precision

export const NEAR_TIER_DIST_SQ = 30 * 30;
export const MID_TIER_DIST_SQ = 80 * 80;

export interface QuantizedCrowdRecord {
  slotId: number;
  pos: [number, number, number];
  facing: -1 | 1;
  isStudying: boolean;
}

function clampInt16(v: number): number {
  const n = Math.round(v);
  if (n < -32767) return -32767;
  if (n > 32767) return 32767;
  return n;
}

export function encodeQuantizedCrowdFrame(records: readonly QuantizedCrowdRecord[]): Uint8Array {
  const buf = new ArrayBuffer(QUANTIZED_HEADER_BYTES + records.length * QUANTIZED_RECORD_BYTES);
  const view = new DataView(buf);
  view.setUint16(0, QUANTIZED_CROWD_MAGIC, true);
  view.setUint32(2, records.length, true);

  let offset = QUANTIZED_HEADER_BYTES;
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    view.setUint16(offset, r.slotId & 0xffff, true);
    view.setInt16(offset + 2, clampInt16(r.pos[0] * QUANTIZED_POS_SCALE), true);
    view.setInt16(offset + 4, clampInt16(r.pos[1] * QUANTIZED_POS_SCALE), true);
    view.setInt16(offset + 6, clampInt16(r.pos[2] * QUANTIZED_POS_SCALE), true);
    const flags = (r.facing >= 0 ? 1 : 0) | (r.isStudying ? 2 : 0);
    view.setUint16(offset + 8, flags, true);
    offset += QUANTIZED_RECORD_BYTES;
  }

  return new Uint8Array(buf);
}

export function decodeQuantizedCrowdFrame(bytes: Uint8Array): QuantizedCrowdRecord[] {
  if (bytes.byteLength < QUANTIZED_HEADER_BYTES) {
    throw new Error('Quantized crowd frame too short');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint16(0, true) !== QUANTIZED_CROWD_MAGIC) {
    throw new Error('Invalid quantized crowd magic');
  }
  const count = view.getUint32(2, true);
  const expected = QUANTIZED_HEADER_BYTES + count * QUANTIZED_RECORD_BYTES;
  if (bytes.byteLength < expected) {
    throw new Error('Truncated quantized crowd frame');
  }

  const out: QuantizedCrowdRecord[] = new Array(count);
  let offset = QUANTIZED_HEADER_BYTES;
  for (let i = 0; i < count; i++) {
    const slotId = view.getUint16(offset, true);
    const x = view.getInt16(offset + 2, true) / QUANTIZED_POS_SCALE;
    const y = view.getInt16(offset + 4, true) / QUANTIZED_POS_SCALE;
    const z = view.getInt16(offset + 6, true) / QUANTIZED_POS_SCALE;
    const flags = view.getUint16(offset + 8, true);
    out[i] = {
      slotId,
      pos: [x, y, z],
      facing: (flags & 1) === 1 ? 1 : -1,
      isStudying: (flags & 2) === 2,
    };
    offset += QUANTIZED_RECORD_BYTES;
  }
  return out;
}

/**
 * Selects which players should be included on `tickIndex` using 3-tier distance-scaled sync:
 * - Near (<= 30m): every tick (20Hz)
 * - Mid (30m..80m): every 4th tick (5Hz)
 * - Far (> 80m): every 10th tick (2Hz)
 */
export function selectTieredCrowdUpdates(
  players: readonly SpiritPlayerState[],
  focusX: number,
  focusZ: number,
  tickIndex: number,
): SpiritPlayerState[] {
  const out: SpiritPlayerState[] = [];
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    const dx = p.pos[0] - focusX;
    const dz = p.pos[2] - focusZ;
    const distSq = dx * dx + dz * dz;

    if (distSq <= NEAR_TIER_DIST_SQ) {
      out.push(p);
    } else if (distSq <= MID_TIER_DIST_SQ) {
      if (tickIndex % 4 === 0) out.push(p);
    } else {
      if (tickIndex % 10 === 0) out.push(p);
    }
  }
  return out;
}
