import { describe, expect, it } from 'vitest';
import {
  MAX_FAILED_CODE_GUESSES_PER_MIN,
  MAX_PRIVATE_CREATES_PER_WINDOW,
  PRIVATE_CREATE_WINDOW_MS,
  PrivateRoomGuard,
} from '../../src/server/realtime/PrivateRoomGuard';

describe('PrivateRoomGuard (device/account anti-spam)', () => {
  it('allows up to 3 private room creations per 5 minutes per device/account, then enforces cooldown', () => {
    const guard = new PrivateRoomGuard();
    const t0 = 1_000_000;

    for (let i = 0; i < MAX_PRIVATE_CREATES_PER_WINDOW; i++) {
      expect(guard.checkAndRecordCreate('device-A', t0 + i * 1000).allowed).toBe(true);
    }

    const blocked = guard.checkAndRecordCreate('device-A', t0 + 5000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe('CREATE_COOLDOWN');
    expect(blocked.retryAfterSec).toBeGreaterThan(0);

    // Another device on the same Wi-Fi network is completely unaffected
    expect(guard.checkAndRecordCreate('device-B', t0 + 5000).allowed).toBe(true);

    // After 5 minutes window expires, device-A can create again
    expect(guard.checkAndRecordCreate('device-A', t0 + PRIVATE_CREATE_WINDOW_MS + 10).allowed).toBe(true);
  });

  it('tracks 1 active private room per owner and blocks room-code brute forcing', () => {
    const guard = new PrivateRoomGuard();
    expect(guard.registerActiveRoom('user-1', 'ROOM-A')).toBeNull();
    expect(guard.registerActiveRoom('user-1', 'ROOM-B')).toBe('ROOM-A');

    const t0 = 2_000_000;
    for (let i = 0; i < MAX_FAILED_CODE_GUESSES_PER_MIN; i++) {
      expect(guard.recordFailedCodeJoin('attacker', t0 + i * 100).allowed).toBe(true);
    }
    const brute = guard.recordFailedCodeJoin('attacker', t0 + 2000);
    expect(brute.allowed).toBe(false);
    expect(brute.reason).toBe('CODE_BRUTE_FORCE');
  });
});
