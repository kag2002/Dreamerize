export const MAX_PRIVATE_CREATES_PER_WINDOW = 3;
export const PRIVATE_CREATE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
export const MAX_FAILED_CODE_GUESSES_PER_MIN = 10;
export const FAILED_CODE_WINDOW_MS = 60 * 1000;

export interface PrivateRoomGuardResult {
  allowed: boolean;
  reason?: 'CREATE_COOLDOWN' | 'CODE_BRUTE_FORCE';
  retryAfterSec?: number;
}

/**
 * Anti-spam guard keyed by account/device (`userId` or `deviceId`), NOT shared network IP,
 * so students on shared dorm/cafe/university Wi-Fi are never falsely blocked.
 *
 * Protects against:
 * 1. Private room creation flooding (max 3 creates / 5 min per device/account)
 * 2. One active private room per owner (prevents hoarding rooms)
 * 3. Private room code brute-forcing (max 10 failed joins / min)
 */
export class PrivateRoomGuard {
  private readonly createHistory = new Map<string, number[]>();
  private readonly activeRoomByOwner = new Map<string, string>();
  private readonly failedCodeGuesses = new Map<string, number[]>();

  public checkAndRecordCreate(ownerKey: string, nowMs = Date.now()): PrivateRoomGuardResult {
    const timestamps = this.pruneWindow(this.createHistory.get(ownerKey) ?? [], PRIVATE_CREATE_WINDOW_MS, nowMs);
    if (timestamps.length >= MAX_PRIVATE_CREATES_PER_WINDOW) {
      const oldest = timestamps[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + PRIVATE_CREATE_WINDOW_MS - nowMs) / 1000));
      this.createHistory.set(ownerKey, timestamps);
      return { allowed: false, reason: 'CREATE_COOLDOWN', retryAfterSec };
    }
    timestamps.push(nowMs);
    this.createHistory.set(ownerKey, timestamps);
    return { allowed: true };
  }

  public registerActiveRoom(ownerKey: string, roomCode: string): string | null {
    const previous = this.activeRoomByOwner.get(ownerKey) ?? null;
    this.activeRoomByOwner.set(ownerKey, roomCode);
    return previous && previous !== roomCode ? previous : null;
  }

  public releaseRoom(ownerKey: string, roomCode?: string): void {
    const cur = this.activeRoomByOwner.get(ownerKey);
    if (!cur) return;
    if (!roomCode || cur === roomCode) {
      this.activeRoomByOwner.delete(ownerKey);
    }
  }

  public recordFailedCodeJoin(ownerKey: string, nowMs = Date.now()): PrivateRoomGuardResult {
    const timestamps = this.pruneWindow(this.failedCodeGuesses.get(ownerKey) ?? [], FAILED_CODE_WINDOW_MS, nowMs);
    timestamps.push(nowMs);
    this.failedCodeGuesses.set(ownerKey, timestamps);
    if (timestamps.length > MAX_FAILED_CODE_GUESSES_PER_MIN) {
      const retryAfterSec = Math.max(1, Math.ceil((timestamps[0] + FAILED_CODE_WINDOW_MS - nowMs) / 1000));
      return { allowed: false, reason: 'CODE_BRUTE_FORCE', retryAfterSec };
    }
    return { allowed: true };
  }

  private pruneWindow(list: number[], windowMs: number, nowMs: number): number[] {
    const cutoff = nowMs - windowMs;
    return list.filter((t) => t > cutoff);
  }
}
