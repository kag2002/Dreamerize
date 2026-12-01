import React, { useEffect, useRef, useState } from 'react';
import { ROOM_DICTIONARY } from '../../../../shared/i18n/roomI18n';
import { Locale } from '../../../../shared/types/multiplayer';
import { PinnedWheelSlot, startVisibilityAwareInterval } from './discoveryPrefs';
import { PinnedSlotIcon, resolvePinnedSlotMeta } from './PinnedSlotBar';

export interface QuickRadialWheelProps {
  isOpen: boolean;
  locale: Locale;
  slots: PinnedWheelSlot[];
  selectedIndex: number | null;
  onSelectIndex: (idx: number | null) => void;
  onUiHover?: () => void;
}

export const QuickRadialWheel: React.FC<QuickRadialWheelProps> = ({
  isOpen,
  locale,
  slots,
  selectedIndex,
  onSelectIndex,
  onUiHover,
}) => {
  const t = ROOM_DICTIONARY[locale];
  const prevIdxRef = useRef<number | null>(null);
  const [animStep, setAnimStep] = useState<number>(0);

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
      const cy = window.innerHeight / 2 - 36;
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
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      stopAnimTimer();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, slots.length, onSelectIndex, onUiHover]);

  if (!isOpen) return null;

  const radius = 122;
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
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
        pointerEvents: 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: '72px',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: '330px',
          height: '330px',
          borderRadius: '999px',
          background: 'radial-gradient(circle, rgba(15, 23, 42, 0.72) 25%, rgba(2, 6, 23, 0.88) 100%)',
          border: '1.5px solid rgba(56, 189, 248, 0.35)',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.65)',
          backdropFilter: 'blur(12px)',
        }}
      >
        {/* Center Hub */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
            width: '88px',
            height: '88px',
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
          }}
        >
          {activeSlot && (
            <PinnedSlotIcon slot={activeSlot} locale={locale} size={20} animStep={animStep} />
          )}
          <span
            style={{
              fontSize: activeSlot ? '0.66rem' : '0.72rem',
              fontWeight: 800,
              color: activeAccent,
              maxWidth: '76px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {activeLabel}
          </span>
          <span style={{ fontSize: '0.55rem', color: '#94a3b8' }}>
            {activeSlot ? `#${(selectedIndex ?? 0) + 1}` : t.discovery.wheelCancel}
          </span>
        </div>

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
              style={{
                position: 'absolute',
                left: `calc(50% + ${Math.round(x)}px)`,
                top: `calc(50% + ${Math.round(y)}px)`,
                transform: `translate(-50%, -50%) scale(${active ? 1.12 : 1})`,
                transition: 'transform 90ms ease',
                width: '74px',
                padding: '0.34rem 0.25rem',
                borderRadius: '14px',
                background: active ? 'rgba(56, 189, 248, 0.28)' : 'rgba(15, 23, 42, 0.9)',
                border: active ? `2px solid ${accent}` : '1px solid rgba(148, 163, 184, 0.28)',
                boxShadow: active ? `0 0 18px ${accent}55` : '0 6px 16px rgba(0,0,0,0.4)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.16rem',
                textAlign: 'center',
              }}
            >
              <span
                style={{
                  position: 'absolute',
                  top: '2px',
                  left: '5px',
                  fontSize: '0.55rem',
                  fontWeight: 800,
                  color: '#94a3b8',
                }}
              >
                {idx + 1}
              </span>
              <PinnedSlotIcon
                slot={slot}
                locale={locale}
                size={26}
                animStep={active ? animStep : 0}
              />
              <span
                style={{
                  fontSize: '0.6rem',
                  fontWeight: 700,
                  color: '#f8fafc',
                  maxWidth: '66px',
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
            bottom: '-28px',
            transform: 'translateX(-50%)',
            padding: '0.18rem 0.65rem',
            borderRadius: '999px',
            background: 'rgba(10, 15, 29, 0.88)',
            border: '1px solid rgba(148, 163, 184, 0.25)',
            color: '#cbd5e1',
            fontSize: '0.64rem',
            fontWeight: 600,
            whiteSpace: 'nowrap',
          }}
        >
          {t.discovery.wheelHint}
        </div>
      </div>
    </div>
  );
};
