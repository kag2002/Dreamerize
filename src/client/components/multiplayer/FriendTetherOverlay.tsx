import React from 'react';
import { Link2 } from 'lucide-react';
import type { Locale } from '../../../shared/types/multiplayer';
import type { ProjectedTetherLabel } from '../../scene/avatars/FriendTetherSystem';

export interface FriendTetherOverlayProps {
  locale: Locale;
  enabled: boolean;
  friendCountInRoom: number;
  labels: readonly ProjectedTetherLabel[];
  onToggle: () => void;
}

/**
 * Renders:
 * 1. Floating friend/squad name + distance badges directly along the 3D tether threads
 *    when friends are far away (> 18m).
 * 2. Compact toggle pill to enable/disable the glowing squad connection threads.
 */
export const FriendTetherOverlay: React.FC<FriendTetherOverlayProps> = ({
  locale,
  enabled,
  friendCountInRoom,
  labels,
  onToggle,
}) => {
  const isVi = locale === 'vi';

  return (
    <>
      {enabled &&
        labels.map((label) =>
          label.visible ? (
            <div
              key={label.friendId}
              style={{
                transform: `translate3d(${Math.round(label.screenX)}px, ${Math.round(label.screenY)}px, 0) translate(-50%, -50%)`,
              }}
              className="pointer-events-none fixed top-0 left-0 z-30 flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-slate-950/80 px-2.5 py-0.5 text-[11px] font-medium text-amber-100 shadow-lg backdrop-blur-md"
            >
              <span>{label.name}</span>
              <span className="text-amber-300/80">· {label.distanceMeters}m</span>
            </div>
          ) : null,
        )}

      {friendCountInRoom > 0 && (
        <button
          type="button"
          onClick={onToggle}
          className={`fixed bottom-20 right-4 z-40 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-lg backdrop-blur-md transition ${
            enabled
              ? 'border-amber-300/50 bg-amber-400/20 text-amber-100 hover:bg-amber-400/30'
              : 'border-white/15 bg-slate-950/75 text-white/80 hover:bg-white/10'
          }`}
          title={
            isVi
              ? 'Bật/tắt sợi dây kết nối tìm bạn bè & hội nhóm trong phòng'
              : 'Toggle glowing tether threads to find friends & squadmates'
          }
        >
          <Link2 className="h-3.5 w-3.5" />
          <span>
            {isVi
              ? `Dây hội bạn (${friendCountInRoom})`
              : `Squad Tether (${friendCountInRoom})`}
          </span>
        </button>
      )}
    </>
  );
};
