import React, { useEffect, useRef, useState } from 'react';
import { GripVertical, Sparkles, Wand2, X, Zap } from 'lucide-react';
import { getInteractionById } from '../../../../shared/data/spiritInteractions';
import { ROOM_DICTIONARY } from '../../../../shared/i18n/roomI18n';
import type {
  EmoteId,
  InteractionId,
  Locale,
  SignatureVfxType,
} from '../../../../shared/types/multiplayer';
import { createPixelEmoteDataUrl } from '../../../scene/avatars/PixelSpriteBakery';
import { PinnedWheelSlot } from './discoveryPrefs';
import { VFX_ACCENTS } from './LiveVfxInteractionPreview';
import { useViewportProfile } from '../../../hooks/useViewportProfile';

export function resolvePinnedSlotMeta(
  slot: PinnedWheelSlot,
  locale: Locale
): { label: string; accent: string } {
  const t = ROOM_DICTIONARY[locale];
  if (slot.kind === 'emote') {
    return {
      label: t.options.emotes[slot.id as EmoteId],
      accent: '#38bdf8',
    };
  }
  if (slot.kind === 'vfx') {
    const vfxId = slot.id as SignatureVfxType;
    return {
      label: t.vfx[vfxId]?.name ?? vfxId,
      accent: VFX_ACCENTS[vfxId] ?? '#38bdf8',
    };
  }
  const interId = slot.id as InteractionId;
  return {
    label: t.interactions[interId]?.name ?? interId,
    accent: getInteractionById(interId).accentColor,
  };
}

export const PinnedSlotIcon = React.memo<{
  slot: PinnedWheelSlot;
  locale: Locale;
  size?: number;
  animStep?: number;
}>(({ slot, locale, size = 22, animStep = 0 }) => {
  const { label, accent } = resolvePinnedSlotMeta(slot, locale);

  if (slot.kind === 'emote') {
    return (
      <img
        src={createPixelEmoteDataUrl(slot.id as EmoteId, animStep)}
        alt={label}
        width={size}
        height={size}
        style={{
          width: size,
          height: size,
          imageRendering: 'pixelated',
          objectFit: 'contain',
          display: 'block',
          pointerEvents: 'none',
        }}
      />
    );
  }

  if (slot.kind === 'vfx') {
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: Math.max(6, Math.round(size * 0.28)),
          background: `radial-gradient(circle, ${accent}44, ${accent}16)`,
          border: `1px solid ${accent}88`,
          color: accent,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          pointerEvents: 'none',
        }}
      >
        <Wand2 size={Math.max(11, Math.round(size * 0.56))} />
        <Sparkles
          size={Math.max(7, Math.round(size * 0.32))}
          style={{ position: 'absolute', top: 1, right: 1 }}
        />
      </div>
    );
  }

  const interSpec = getInteractionById(slot.id as InteractionId);
  if (interSpec.autoEmote) {
    return (
      <div
        style={{
          width: size,
          height: size,
          position: 'relative',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}
      >
        <img
          src={createPixelEmoteDataUrl(interSpec.autoEmote, animStep)}
          alt={label}
          width={size}
          height={size}
          style={{
            width: size,
            height: size,
            imageRendering: 'pixelated',
            objectFit: 'contain',
            display: 'block',
          }}
        />
        <span
          style={{
            position: 'absolute',
            right: -2,
            bottom: -2,
            width: 10,
            height: 10,
            borderRadius: '999px',
            background: '#0f172a',
            border: `1px solid ${accent}`,
            color: accent,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Zap size={7} />
        </span>
      </div>
    );
  }

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: Math.max(6, Math.round(size * 0.28)),
        background: `${accent}28`,
        color: accent,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
      }}
    >
      <Zap size={Math.max(12, Math.round(size * 0.58))} />
    </div>
  );
});

export interface PinnedSlotBarProps {
  slots: PinnedWheelSlot[];
  locale: Locale;
  compact?: boolean;
  onTriggerSlot: (slot: PinnedWheelSlot) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onUnpin?: (index: number) => void;
  onUiHover?: () => void;
  onReturnFocus?: () => void;
}

const PIN_DND_STYLES = `
@keyframes pinSlotWiggle {
  0%, 100% { transform: rotate(-1.6deg) scale(0.98); }
  50% { transform: rotate(1.6deg) scale(1.01); }
}
`;

export const PinnedSlotBar = React.memo<PinnedSlotBarProps>(({
  slots,
  locale,
  compact = false,
  onTriggerSlot,
  onReorder,
  onUnpin,
  onUiHover,
  onReturnFocus,
}) => {
  const t = ROOM_DICTIONARY[locale];
  const { isMobile, isCoarsePointer } = useViewportProfile();
  const isTouch = isMobile || isCoarsePointer;
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [isPointerActive, setIsPointerActive] = useState<boolean>(false);
  const [touchEditMode, setTouchEditMode] = useState<boolean>(false);

  const slotRefs = useRef<Array<HTMLDivElement | null>>([]);
  const dragStateRef = useRef<{
    active: boolean;
    idx: number;
    startX: number;
    startY: number;
    moved: boolean;
    allowDrag: boolean;
  } | null>(null);
  const slotsRef = useRef(slots);
  slotsRef.current = slots;

  useEffect(() => {
    if (!isPointerActive) return;

    const dragThreshold = isTouch ? 12 : 5;

    const handlePointerMove = (e: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds) return;

      const dist = Math.hypot(e.clientX - ds.startX, e.clientY - ds.startY);
      if (!ds.allowDrag) {
        if (dist > dragThreshold) {
          // On touch outside edit mode, treat movement as a scroll gesture rather than tap
          ds.moved = true;
        }
        return;
      }

      if (!ds.moved && dist > dragThreshold) {
        ds.moved = true;
        ds.active = true;
        setDragIdx(ds.idx);
        onUiHover?.();
      }

      if (!ds.moved) return;
      setDragPos({ x: e.clientX, y: e.clientY });

      // Mobile-app spring reorder: check which slot bounding box the pointer is hovering
      for (let i = 0; i < slotRefs.current.length; i++) {
        if (i === ds.idx) continue;
        const el = slotRefs.current[i];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (
          e.clientX >= rect.left - 3 &&
          e.clientX <= rect.right + 3 &&
          e.clientY >= rect.top - 4 &&
          e.clientY <= rect.bottom + 4
        ) {
          const from = ds.idx;
          ds.idx = i;
          setDragIdx(i);
          onReorder(from, i);
          onUiHover?.();
          break;
        }
      }
    };

    const handlePointerUp = () => {
      const ds = dragStateRef.current;
      dragStateRef.current = null;
      setIsPointerActive(false);
      setDragIdx(null);
      if (!ds) return;
      const wasMoved = ds.moved;
      const clickedSlot = slotsRef.current[ds.idx];

      if (!wasMoved && clickedSlot) {
        onTriggerSlot(clickedSlot);
      }
      (document.activeElement as HTMLElement | null)?.blur();
      onReturnFocus?.();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isPointerActive, isTouch, onReorder, onReturnFocus, onTriggerSlot, onUiHover]);

  const draggedSlot = dragIdx !== null ? slots[dragIdx] : null;
  const draggedMeta = draggedSlot ? resolvePinnedSlotMeta(draggedSlot, locale) : null;

  return (
    <div
      data-testid="pinned-slot-bar"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.35rem',
        padding: compact ? '0.45rem 0.6rem' : '0.55rem 0.72rem',
        borderRadius: '13px',
        background: 'rgba(2, 6, 23, 0.56)',
        border: '1px solid rgba(148, 163, 184, 0.18)',
      }}
    >
      <style>{PIN_DND_STYLES}</style>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.35rem 0.5rem',
          fontSize: '0.67rem',
        }}
      >
        <span style={{ fontWeight: 700, color: '#bae6fd', display: 'inline-flex', alignItems: 'center', gap: '0.28rem' }}>
          <GripVertical size={12} color="#38bdf8" />
          {t.discovery.pinnedBarTitle}
        </span>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          {!isTouch && <span style={{ color: '#94a3b8' }}>{t.discovery.dragReorderHint}</span>}
          {isTouch && (
            <button
              type="button"
              data-testid="pinned-slot-edit-toggle"
              onClick={(e) => {
                e.stopPropagation();
                setTouchEditMode((prev) => !prev);
              }}
              style={{
                padding: '0.2rem 0.6rem',
                minHeight: '30px',
                borderRadius: '999px',
                border: touchEditMode
                  ? '1px solid rgba(56, 189, 248, 0.7)'
                  : '1px solid rgba(148, 163, 184, 0.3)',
                background: touchEditMode ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255, 255, 255, 0.06)',
                color: touchEditMode ? '#e0f2fe' : '#cbd5e1',
                fontSize: '0.68rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {touchEditMode
                ? locale === 'vi'
                  ? 'Xong'
                  : 'Done'
                : locale === 'vi'
                  ? 'Sửa / Gỡ'
                  : 'Edit / Unpin'}
            </button>
          )}
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            compact || isMobile ? 'repeat(4, minmax(0, 1fr))' : 'repeat(8, minmax(0, 1fr))',
          gap: '0.32rem',
        }}
      >
        {slots.slice(0, 8).map((slot, idx) => {
          const meta = resolvePinnedSlotMeta(slot, locale);
          const isBeingDragged = dragIdx === idx;
          const isOtherDuringDrag = dragIdx !== null && dragIdx !== idx;
          const isDockSlot = idx < 6;
          const canDragNow = !isTouch || touchEditMode;
          const showUnpin = Boolean(
            onUnpin && dragIdx === null && (isTouch ? touchEditMode : hoveredIdx === idx)
          );

          return (
            <div
              key={`${slot.kind}-${slot.id}`}
              ref={(el) => {
                slotRefs.current[idx] = el;
              }}
              data-testid={`pinned-slot-${idx}`}
              data-slot-key={`${slot.kind}:${slot.id}`}
              title={`${idx + 1}. ${meta.label}`}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                // Ignore unpin button click
                if ((e.target as HTMLElement | null)?.closest('[data-unpin-btn="true"]')) return;
                if (canDragNow) {
                  e.preventDefault();
                }
                dragStateRef.current = {
                  active: false,
                  idx,
                  startX: e.clientX,
                  startY: e.clientY,
                  moved: false,
                  allowDrag: canDragNow,
                };
                setIsPointerActive(true);
                setDragPos({ x: e.clientX, y: e.clientY });
              }}
              onMouseEnter={() => {
                if (!isTouch) {
                  setHoveredIdx(idx);
                  onUiHover?.();
                }
              }}
              onMouseLeave={() => setHoveredIdx((prev) => (prev === idx ? null : prev))}
              style={{
                position: 'relative',
                height: compact ? '46px' : '52px',
                borderRadius: '11px',
                border: isBeingDragged
                  ? `1.5px dashed ${meta.accent}`
                  : isDockSlot
                    ? `1px solid ${meta.accent}55`
                    : '1px solid rgba(148, 163, 184, 0.24)',
                background: isBeingDragged
                  ? `${meta.accent}18`
                  : isDockSlot
                    ? 'rgba(15, 23, 42, 0.85)'
                    : 'rgba(15, 23, 42, 0.52)',
                opacity: isBeingDragged ? 0.35 : 1,
                cursor: dragIdx !== null ? 'grabbing' : canDragNow ? 'grab' : 'pointer',
                userSelect: 'none',
                touchAction: canDragNow ? 'none' : 'pan-y',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.12rem',
                padding: '0.18rem',
                animation: isOtherDuringDrag ? 'pinSlotWiggle 0.28s ease-in-out infinite' : 'none',
              }}
            >
              <span
                style={{
                  position: 'absolute',
                  top: 2,
                  left: 4,
                  fontSize: '0.52rem',
                  fontWeight: 800,
                  color: isDockSlot ? '#38bdf8' : '#64748b',
                }}
              >
                {idx + 1}
              </span>

              {showUnpin && (
                <button
                  type="button"
                  data-unpin-btn="true"
                  aria-label={t.discovery.unpinBtn}
                  title={t.discovery.unpinBtn}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.currentTarget.blur();
                    onUnpin?.(idx);
                  }}
                  style={{
                    position: 'absolute',
                    top: isTouch ? -6 : -4,
                    right: isTouch ? -6 : -4,
                    width: isTouch ? '24px' : '15px',
                    height: isTouch ? '24px' : '15px',
                    borderRadius: '999px',
                    border: '1px solid rgba(148, 163, 184, 0.45)',
                    background: '#0f172a',
                    color: '#f8fafc',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 0,
                    cursor: 'pointer',
                    zIndex: 3,
                  }}
                >
                  <X size={isTouch ? 12 : 9} />
                </button>
              )}

              <PinnedSlotIcon slot={slot} locale={locale} size={22} />

              <span
                style={{
                  fontSize: '0.54rem',
                  fontWeight: 600,
                  color: '#cbd5e1',
                  maxWidth: '100%',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {meta.label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Floating Mobile-Style Dragged Icon Following Pointer */}
      {dragIdx !== null && draggedSlot && draggedMeta && (
        <div
          style={{
            position: 'fixed',
            left: dragPos.x,
            top: dragPos.y,
            transform: isTouch
              ? 'translate(-50%, -125%) scale(1.16)'
              : 'translate(-50%, -50%) scale(1.16)',
            zIndex: 120,
            pointerEvents: 'none',
            width: '54px',
            height: '54px',
            borderRadius: '14px',
            background: 'rgba(15, 23, 42, 0.95)',
            border: `2px solid ${draggedMeta.accent}`,
            boxShadow: `0 12px 30px rgba(0,0,0,0.65), 0 0 18px ${draggedMeta.accent}66`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.12rem',
          }}
        >
          <PinnedSlotIcon slot={draggedSlot} locale={locale} size={26} />
        </div>
      )}
    </div>
  );
});
