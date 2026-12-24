import { describe, expect, it } from 'vitest';
import {
  BINARY_DELTA_MAGIC,
  BINARY_DELTA_VERSION,
  decodeBinaryDelta,
} from '../../src/shared/simulation/BinaryDeltaDecoder';

describe('BinaryDeltaDecoder', () => {
  it('decodes compact server-go binary movement delta frames accurately', () => {
    const id = new TextEncoder().encode('usr_abc123');
    const rem = new TextEncoder().encode('usr_old999');
    const buf = new Uint8Array(10 + 1 + id.length + 15 + 1 + rem.length);
    const view = new DataView(buf.buffer);
    buf[0] = BINARY_DELTA_MAGIC;
    buf[1] = BINARY_DELTA_VERSION;
    view.setUint32(2, 77, true);
    view.setUint16(6, 1, true);
    view.setUint16(8, 1, true);

    let off = 10;
    buf[off++] = id.length;
    buf.set(id, off);
    off += id.length;
    view.setFloat32(off, 12.5, true);
    view.setFloat32(off + 4, 1.25, true);
    view.setFloat32(off + 8, -8.75, true);
    view.setInt16(off + 12, 1570, true);
    buf[off + 14] = 1;
    off += 15;
    buf[off++] = rem.length;
    buf.set(rem, off);

    const decoded = decodeBinaryDelta(buf);
    expect(decoded).not.toBeNull();
    expect(decoded?.seq).toBe(77);
    expect(decoded?.moves).toEqual([
      { id: 'usr_abc123', x: 12.5, y: 1.25, z: -8.75, yaw: 1.57, moving: true },
    ]);
    expect(decoded?.removed).toEqual(['usr_old999']);
  });

  it('rejects malformed magic or truncated buffers safely', () => {
    expect(decodeBinaryDelta(new Uint8Array([0, 1, 2]))).toBeNull();
    const bad = new Uint8Array(12);
    bad[0] = 0xff;
    expect(decodeBinaryDelta(bad)).toBeNull();
  });
});
