import React, { useState } from 'react';
import { Clock, Compass, Minimize2, Maximize2, RefreshCw, Sparkles, Users, WifiOff, X } from 'lucide-react';
import type { Locale, QueueStatusPayload } from '../../../shared/types/multiplayer';
import type { RoomConnectionStatus } from '../../network/RoomClient';
import {
  pickPlayfulLine,
  QUEUE_WITTY_LINES,
  RECONNECT_WITTY_LINES,
} from '../../../shared/i18n/playfulUxCopy';

export type CrowdDensityMode = 'all' | 'balanced' | 'focus';

export interface CrowdQueueOverlayProps {
  locale: Locale;
  connectionStatus: RoomConnectionStatus;
  queueStatus: QueueStatusPayload | null;
  reconnectAttempt?: number;
  maxReconnectAttempts?: number;
  densityMode?: CrowdDensityMode;
  onDensityModeChange?: (mode: CrowdDensityMode) => void;
  onLeaveQueue?: () => void;
  onSwitchQuieterMap?: () => void;
  onRetryConnect?: () => void;
  onContinueOffline?: () => void;
}

export function formatWaitEta(sec: number, locale: Locale): string {
  const s = Math.max(1, Math.round(sec));
  if (s < 60) {
    return locale === 'vi' ? `~${s} giây` : `~${s}s`;
  }
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  if (locale === 'vi') {
    return rem > 0 ? `~${mins} phút ${rem} giây` : `~${mins} phút`;
  }
  return rem > 0 ? `~${mins}m ${rem}s` : `~${mins}m`;
}

export function formatFriendlyRoomError(code: string, fallbackMessage: string, locale: Locale): string {
  const isVi = locale === 'vi';
  switch (code) {
    case 'RATE_LIMITED':
      return isVi
        ? 'Tay nhanh hơn não rồi đạo hữu ơi, hít thở 1 giây nhé.'
        : 'Speedy fingers, take a 1-second breather.';
    case 'SERVER_FULL':
      return isVi
        ? 'Đạo tràng đang rất đông, bạn đã được đưa vào hàng chờ tự động.'
        : 'Sanctuary is at peak capacity, you have been placed in the auto-queue.';
    case 'ROOM_FULL':
      return isVi
        ? 'Phòng này vừa kín chỗ, đang tìm phòng trống gần nhất cho bạn...'
        : 'This room just filled up, finding an open sanctuary for you...';
    default:
      return fallbackMessage;
  }
}

/**
 * Self-contained UX/UI overlay handling:
 * 1. Matchmaking / searching for an open room
 * 2. Admission Queue card with live position, active meditators count, ETA, and minimize-to-pill
 *    so users can keep studying/exploring solo while waiting
 * 3. Graceful reconnect banner that preserves Pomodoro/music flow
 */
export const CrowdQueueOverlay: React.FC<CrowdQueueOverlayProps> = ({
  locale,
  connectionStatus,
  queueStatus,
  reconnectAttempt = 1,
  maxReconnectAttempts = 12,
  onLeaveQueue,
  onSwitchQuieterMap,
  onRetryConnect,
  onContinueOffline,
}) => {
  const [minimized, setMinimized] = useState(false);
  const isVi = locale === 'vi';

  // 1. Graceful Reconnect Banner
  if (connectionStatus === 'reconnecting') {
    return (
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-full border border-amber-300/30 bg-slate-950/80 px-4 py-2 text-xs text-amber-100 shadow-lg backdrop-blur-md">
        <WifiOff className="h-3.5 w-3.5 animate-pulse text-amber-300" />
        <span>
          {pickPlayfulLine(RECONNECT_WITTY_LINES, reconnectAttempt, locale)}{' '}
          ({reconnectAttempt}/{maxReconnectAttempts})
        </span>
        {onRetryConnect && (
          <button
            type="button"
            onClick={onRetryConnect}
            className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-400/30 transition"
          >
            <RefreshCw className="h-3 w-3" />
            {isVi ? 'Thử lại' : 'Retry'}
          </button>
        )}
        {onContinueOffline && (
          <button
            type="button"
            onClick={onContinueOffline}
            className="rounded-full border border-white/15 px-2.5 py-1 text-[11px] text-white/80 hover:bg-white/10 transition"
          >
            {isVi ? 'Học Offline' : 'Study Offline'}
          </button>
        )}
      </div>
    );
  }

  if (!queueStatus) return null;

  const isSearching = queueStatus.reason === 'searching_room';
  const progressPct =
    queueStatus.queueLength > 0
      ? Math.max(8, Math.min(98, Math.round(((queueStatus.queueLength - queueStatus.position + 1) / queueStatus.queueLength) * 100)))
      : 50;

  // 2. Minimized Floating Queue Pill (lets user explore/study solo while waiting!)
  if (minimized && !isSearching) {
    return (
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 rounded-full border border-sky-300/30 bg-slate-950/85 px-4 py-2 text-xs text-sky-100 shadow-xl backdrop-blur-md">
        <Sparkles className="h-3.5 w-3.5 animate-pulse text-sky-300" />
        <span className="font-medium">
          {isVi
            ? `Hàng chờ #${queueStatus.position} · ${formatWaitEta(queueStatus.estimatedWaitSec, locale)}`
            : `Queue #${queueStatus.position} · ${formatWaitEta(queueStatus.estimatedWaitSec, locale)}`}
        </span>
        <span className="text-white/50">·</span>
        <span className="text-white/75">
          {queueStatus.activeUsers.toLocaleString()} {isVi ? 'đang tu luyện' : 'studying'}
        </span>
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="ml-1 rounded-full p-1 text-white/70 hover:bg-white/10 hover:text-white transition"
          title={isVi ? 'Mở rộng' : 'Expand'}
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
        {onLeaveQueue && (
          <button
            type="button"
            onClick={onLeaveQueue}
            className="rounded-full p-1 text-white/60 hover:bg-rose-500/20 hover:text-rose-200 transition"
            title={isVi ? 'Rời hàng chờ' : 'Leave queue'}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  }

  // 3. Full Matchmaking / Admission Queue Card
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,420px)] rounded-2xl border border-white/15 bg-slate-950/85 p-4 text-white shadow-2xl backdrop-blur-xl">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-400/15 text-sky-300">
            <Users className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight">
              {isSearching
                ? isVi
                  ? 'Đang tìm đạo tràng trống...'
                  : 'Finding an open sanctuary...'
                : isVi
                  ? `Đang có ${queueStatus.activeUsers.toLocaleString()} người đang tu luyện`
                  : `${queueStatus.activeUsers.toLocaleString()} learners studying right now`}
            </p>
            <p className="text-xs text-white/65">
              {isSearching
                ? pickPlayfulLine(QUEUE_WITTY_LINES, queueStatus.activeUsers, locale)
                : pickPlayfulLine(QUEUE_WITTY_LINES, queueStatus.position, locale)}
            </p>
          </div>
        </div>

        {!isSearching && (
          <button
            type="button"
            onClick={() => setMinimized(true)}
            className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white transition"
            title={isVi ? 'Thu gọn để học solo trong lúc chờ' : 'Minimize to study solo while waiting'}
          >
            <Minimize2 className="h-4 w-4" />
          </button>
        )}
      </div>

      {!isSearching && (
        <>
          <div className="mt-3.5 flex items-center justify-between text-xs text-white/80">
            <span>
              {isVi ? 'Vị trí hàng chờ:' : 'Queue position:'}{' '}
              <strong className="text-sky-300">#{queueStatus.position}</strong>
              <span className="text-white/50"> / {queueStatus.queueLength}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-white/75">
              <Clock className="h-3.5 w-3.5 text-sky-300" />
              {formatWaitEta(queueStatus.estimatedWaitSec, locale)}
            </span>
          </div>

          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-300 transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMinimized(true)}
              className="flex-1 rounded-xl bg-sky-400/20 px-3 py-1.5 text-xs font-medium text-sky-100 hover:bg-sky-400/30 transition"
            >
              {isVi ? 'Học solo trong lúc chờ' : 'Study solo while waiting'}
            </button>
            {onSwitchQuieterMap && (
              <button
                type="button"
                onClick={onSwitchQuieterMap}
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 px-3 py-1.5 text-xs text-white/85 hover:bg-white/10 transition"
              >
                <Compass className="h-3.5 w-3.5" />
                {isVi ? 'Đổi map vắng hơn' : 'Quieter map'}
              </button>
            )}
            {onLeaveQueue && (
              <button
                type="button"
                onClick={onLeaveQueue}
                className="rounded-xl px-2.5 py-1.5 text-xs text-white/60 hover:bg-rose-500/20 hover:text-rose-200 transition"
              >
                {isVi ? 'Hủy' : 'Leave'}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
};
