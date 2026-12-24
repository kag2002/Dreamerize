export const BINARY_DELTA_MAGIC = 0xd2;
export const BINARY_DELTA_VERSION = 1;

export interface BinaryMoveSample {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  moving: boolean;
}

export interface DecodedBinaryDelta {
  seq: number;
  moves: BinaryMoveSample[];
  removed: string[];
}

const textDecoder = new TextDecoder();

/**
 * Decodes compact binary movement delta frames emitted by `server-go` (`/ws?format=bin`).
 * Returns null if the buffer is too short or does not match magic/version.
 */
export function decodeBinaryDelta(buffer: ArrayBuffer | Uint8Array): DecodedBinaryDelta | null {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.byteLength < 10) return null;
  if (bytes[0] !== BINARY_DELTA_MAGIC || bytes[1] !== BINARY_DELTA_VERSION) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const seq = view.getUint32(2, true);
  const moveCount = view.getUint16(6, true);
  const remCount = view.getUint16(8, true);

  let off = 10;
  const moves: BinaryMoveSample[] = new Array(moveCount);
  for (let i = 0; i < moveCount; i++) {
    if (off >= bytes.byteLength) return null;
    const idLen = bytes[off++];
    if (off + idLen + 15 > bytes.byteLength) return null;
    const id = textDecoder.decode(bytes.subarray(off, off + idLen));
    off += idLen;
    const x = view.getFloat32(off, true);
    const y = view.getFloat32(off + 4, true);
    const z = view.getFloat32(off + 8, true);
    const yaw = view.getInt16(off + 12, true) / 1000;
    const flags = bytes[off + 14];
    off += 15;
    moves[i] = { id, x, y, z, yaw, moving: (flags & 1) !== 0 };
  }

  const removed: string[] = new Array(remCount);
  for (let i = 0; i < remCount; i++) {
    if (off >= bytes.byteLength) return null;
    const idLen = bytes[off++];
    if (off + idLen > bytes.byteLength) return null;
    removed[i] = textDecoder.decode(bytes.subarray(off, off + idLen));
    off += idLen;
  }

  return { seq, moves, removed };
}
