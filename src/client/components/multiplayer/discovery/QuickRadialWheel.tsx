import React, { useEffect, useRef, useState } from 'react';
import { ROOM_DICTIONARY } from '../../../../shared/i18n/roomI18n';
import { Locale } from '../../../../shared/types/multiplayer';
import { PinnedWheelSlot, startVisibilityAwareInterval } from './discoveryPrefs';
import { PinnedSlotIcon, resolvePinnedSlotMeta } from './PinnedSlotBar';
import { useViewportProfile } from '../../../hooks/useViewportProfile';

export interface QuickRadialWheelProps {
  isOpen: boolean;
  locale: Locale;
  slots: PinnedWheelSlot[];
  selectedIndex: number | null;
  onSelectIndex: (idx: number | null) => void;
  onCommitSlot?: (idx: number) => void;
  onCancel?: () => void;
  touchMode?: boolean;
  onUiHover?: () => void;
}

export const QuickRadialWheel: React.FC<QuickRadialWheelProps> = ({
  isOpen,
  locale,
  slots,
  selectedIndex,
  onSelectIndex,
  onCommitSlot,
  onCancel,
  touchMode = false,
  onUiHover,
}) => {
  const t = ROOM_DICTIONARY[locale];
  const { width, height, isMobile, isMobileLandscape, isCoarsePointer } = useViewportProfile();
  const interactiveTouch = touchMode || isCoarsePointer || isMobile;
  const prevIdxRef = useRef<number | null>(null);
  const [animStep, setAnimStep] = useState<number>(0);

  const paddingBottomPx = isMobileLandscape ? 18 : isMobile ? 48 : 72;

  useEffect(() => {
    if (!isOpen) {
      prevIdxRef.current = null;
      setAnimStep(0);
      return;
    }

    const stopAnimTimer = startVisibilityAwareInterval(() => {
      setAnimStep((prev) => (prev === 0 ? 1 : 0));
    }, 280);

    const handlePointerMove = (e: PointerEvent) => {
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2 - paddingBottomPx / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);

      if (dist < 32) {
        if (prevIdxRef.current !== null) {
          prevIdxRef.current = null;
          onSelectIndex(null);
        }
        return;
      }

      // Angle starting from top (-PI/2) moving clockwise across 8 wedges
      let angle = Math.atan2(dy, dx) + Math.PI / 2;
      if (angle < 0) angle += Math.PI * 2;
      const slice = (Math.PI * 2) / Math.max(1, slots.length);
      const idx = Math.floor((angle + slice / 2) / slice) % slots.length;
      if (prevIdxRef.current !== idx) {
        prevIdxRef.current = idx;
        onSelectIndex(idx);
        onUiHover?.();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '1' && e.key <= '8') {
        const idx = Number(e.key) - 1;
        if (idx < slots.length) {
          prevIdxRef.current = idx;
          onSelectIndex(idx);
          onUiHover?.();
        }
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        if (slots.length === 0) return;
        e.preventDefault();
        const next = prevIdxRef.current === null ? 0 : (prevIdxRef.current + 1) % slots.length;
        prevIdxRef.current = next;
        onSelectIndex(next);
        onUiHover?.();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        if (slots.length === 0) return;
        e.preventDefault();
        const prev =
          prevIdxRef.current === null
            ? slots.length - 1
            : (prevIdxRef.current - 1 + slots.length) % slots.length;
        prevIdxRef.current = prev;
        onSelectIndex(prev);
        onUiHover?.();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        prevIdxRef.current = null;
        onSelectIndex(null);
        onCancel?.();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      stopAnimTimer();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, slots.length, paddingBottomPx, onSelectIndex, onCancel, onUiHover]);

  if (!isOpen) return null;

  const wheelSize = isMobile
    ? Math.max(228, Math.min(312, width - 32, height - (isMobileLandscape ? 78 : 112)))
    : 330;
  const radius = isMobile ? Math.round(wheelSize * 0.365) : 122;
  const hubSize = isMobile ? Math.max(66, Math.round(wheelSize * 0.27)) : 88;
  const wedgeWidth = isMobile ? Math.max(58, Math.round(wheelSize * 0.23)) : 74;
  const iconSize = isMobile ? 22 : 26;

  const activeSlot =
    selectedIndex !== null && selectedIndex >= 0 && selectedIndex < slots.length
      ? slots[selectedIndex]
      : null;
  const activeMeta = activeSlot ? resolvePinnedSlotMeta(activeSlot, locale) : null;
  const activeLabel = activeMeta ? activeMeta.label : t.discovery.wheelTitle;
  const activeAccent = activeMeta ? activeMeta.accent : '#e0f2fe';

  return (
    <div
      data-testid="quick-radial-wheel"
      onPointerDown={(e) => {
        if (interactiveTouch) {
          e.stopPropagation();
        }
      }}
      onTouchStart={(e) => {
        if (interactiveTouch) {
          e.stopPropagation();
        }
      }}
      onClick={(e) => {
        if (interactiveTouch && e.target === e.currentTarget) {
          onCancel?.();
        }
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
        pointerEvents: interactiveTouch ? 'auto' : 'none',
        background: interactiveTouch ? 'rgba(2, 6, 23, 0.36)' : 'transparent',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: `${paddingBottomPx}px`,
      }}
    >
      <div
        style={{
          position: 'relative',
          width: `${wheelSize}px`,
          height: `${wheelSize}px`,
          borderRadius: '999px',
          background: 'radial-gradient(circle, rgba(15, 23, 42, 0.72) 25%, rgba(2, 6, 23, 0.88) 100%)',
          border: '1.5px solid rgba(56, 189, 248, 0.35)',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.65)',
          backdropFilter: 'blur(12px)',
          touchAction: 'none',
        }}
      >
        {/* Center Hub (tap to cancel on touch) */}
        <button
          type="button"
          aria-label={t.discovery.wheelCancel}
          onClick={(e) => {
            e.stopPropagation();
            if (interactiveTouch) {
              onCancel?.();
            }
          }}
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
            width: `${hubSize}px`,
            height: `${hubSize}px`,
            borderRadius: '999px',
            background: 'rgba(10, 15, 29, 0.96)',
            border: activeSlot
              ? `2px solid ${activeAccent}`
              : '2px solid rgba(148, 163, 184, 0.5)',
            boxShadow: activeSlot ? `0 0 22px ${activeAccent}44` : 'none',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '0.28rem',
            gap: '0.1rem',
            cursor: interactiveTouch ? 'pointer' : 'default',
          }}
        >
          {activeSlot && (
            <PinnedSlotIcon slot={activeSlot} locale={locale} size={20} animStep={animStep} />
          )}
          <span
            style={{
              fontSize: activeSlot ? '0.64rem' : '0.7rem',
              fontWeight: 800,
              color: activeAccent,
              maxWidth: `${hubSize - 14}px`,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {activeLabel}
          </span>
          <span style={{ fontSize: '0.54rem', color: '#94a3b8' }}>
            {activeSlot ? `#${(selectedIndex ?? 0) + 1}` : t.discovery.wheelCancel}
          </span>
        </button>

        {/* 8 Radial Wedges */}
        {slots.slice(0, 8).map((slot, idx) => {
          const angle = -Math.PI / 2 + (idx / Math.max(1, Math.min(8, slots.length))) * Math.PI * 2;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;
          const active = selectedIndex === idx;

          const { label, accent } = resolvePinnedSlotMeta(slot, locale);

          return (
            <div
              key={`${slot.kind}-${slot.id}`}
              data-testid={`radial-slot-${idx}`}
              role={interactiveTouch ? 'button' : undefined}
              tabIndex={interactiveTouch ? 0 : undefined}
              onClick={(e) => {
                e.stopPropagation();
                if (interactiveTouch) {
                  onSelectIndex(idx);
                  onCommitSlot?.(idx);
                }
              }}
              style={{
                position: 'absolute',
                left: `calc(50% + ${Math.round(x)}px)`,
                top: `calc(50% + ${Math.round(y)}px)`,
                transform: `translate(-50%, -50%) scale(${active ? 1.1 : 1})`,
                transition: 'transform 90ms ease',
                width: `${wedgeWidth}px`,
                minHeight: interactiveTouch ? '48px' : undefined,
                padding: isMobile ? '0.26rem 0.2rem' : '0.34rem 0.25rem',
                borderRadius: '14px',
                background: active ? 'rgba(56, 189, 248, 0.28)' : 'rgba(15, 23, 42, 0.9)',
                border: active ? `2px solid ${accent}` : '1px solid rgba(148, 163, 184, 0.28)',
                boxShadow: active ? `0 0 18px ${accent}55` : '0 6px 16px rgba(0,0,0,0.4)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.14rem',
                textAlign: 'center',
                cursor: interactiveTouch ? 'pointer' : 'default',
              }}
            >
              <span
                style={{
                  position: 'absolute',
                  top: '2px',
                  left: '5px',
                  fontSize: '0.52rem',
                  fontWeight: 800,
                  color: '#94a3b8',
                }}
              >
                {idx + 1}
              </span>
              <PinnedSlotIcon
                slot={slot}
                locale={locale}
                size={iconSize}
                animStep={active ? animStep : 0}
              />
              <span
                style={{
                  fontSize: isMobile ? '0.56rem' : '0.6rem',
                  fontWeight: 700,
                  color: '#f8fafc',
                  maxWidth: `${wedgeWidth - 8}px`,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {label}
              </span>
            </div>
          );
        })}

        {/* Hint pill below wheel */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: isMobileLandscape ? '-24px' : '-28px',
            transform: 'translateX(-50%)',
            padding: '0.18rem 0.65rem',
            borderRadius: '999px',
            background: 'rgba(10, 15, 29, 0.88)',
            border: '1px solid rgba(148, 163, 184, 0.25)',
            color: '#cbd5e1',
            fontSize: '0.64rem',
            fontWeight: 600,
            maxWidth: 'calc(100vw - 24px)',
            whiteSpace: isMobile ? 'normal' : 'nowrap',
            textAlign: 'center',
          }}
        >
          {interactiveTouch
            ? locale === 'vi'
              ? 'Chạm vào ô để kích hoạt • Chạm tâm để đóng'
              : 'Tap any slot to trigger • Tap center to close'
            : t.discovery.wheelHint}
        </div>
      </div>
    </div>
  );
};
