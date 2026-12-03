import React, { useEffect, useRef, useState } from 'react';
import { Compass } from 'lucide-react';
import type { SpaceLoadPhase, SpaceLoadProgress } from '../../scene/SpaceEngine';
import type { Locale } from '../../../shared/types/multiplayer';

export interface MapTransitionOverlayProps {
  progress: SpaceLoadProgress | null;
  locale: Locale;
}

const STAGE_LABELS: Record<Locale, Record<SpaceLoadPhase, string>> = {
  en: {
    fetching: 'Loading world modules...',
    cleaning: 'Releasing previous 3D memory...',
    building: 'Building terrain, shaders & lighting...',
    warming: 'Pre-compiling GPU shaders...',
    audio: 'Syncing spatial ambient audio...',
    ready: 'Ready to explore!',
  },
  vi: {
    fetching: 'Đang tải dữ liệu không gian...',
    cleaning: 'Đang dọn tài nguyên 3D cũ...',
    building: 'Đang dựng địa hình & ánh sáng...',
    warming: 'Đang biên dịch shader GPU...',
    audio: 'Đang đồng bộ âm thanh không gian...',
    ready: 'Sẵn sàng khám phá!',
  },
};

const STAGE_CEILINGS: Record<SpaceLoadPhase, number> = {
  fetching: 28,
  cleaning: 46,
  building: 74,
  warming: 91,
  audio: 98,
  ready: 100,
};

const OVERLAY_STYLES = `
@keyframes mapSpinnerRotate {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
@keyframes mapBarShimmer {
  0% { background-position: 0% 50%; }
  100% { background-position: 200% 50%; }
}
`;

export const MapTransitionOverlay: React.FC<MapTransitionOverlayProps> = ({ progress, locale }) => {
  const [rendered, setRendered] = useState<boolean>(false);
  const [fadingOut, setFadingOut] = useState<boolean>(false);
  const [displayPercent, setDisplayPercent] = useState<number>(0);

  const lastProgressRef = useRef<SpaceLoadProgress | null>(null);
  const displayPercentRef = useRef<number>(0);
  const lastRequestIdRef = useRef<number>(-1);
  const lastSlugRef = useRef<string>('');
  const lastPhaseRef = useRef<SpaceLoadPhase | null>(null);

  if (progress) {
    lastProgressRef.current = progress;
  }

  useEffect(() => {
    if (!progress) {
      setRendered(false);
      setFadingOut(false);
      displayPercentRef.current = 0;
      lastPhaseRef.current = null;
      setDisplayPercent(0);
      return;
    }

    if (!progress.active) {
      lastPhaseRef.current = progress.phase;
      setFadingOut(true);
      const t = window.setTimeout(() => setRendered(false), 260);
      return () => window.clearTimeout(t);
    }

    if (progress.phase !== 'ready') {
      const isNewTransition =
        progress.requestId !== lastRequestIdRef.current ||
        progress.slug !== lastSlugRef.current ||
        lastPhaseRef.current === 'ready';
      lastRequestIdRef.current = progress.requestId;
      lastSlugRef.current = progress.slug;
      lastPhaseRef.current = progress.phase;

      if (isNewTransition) {
        displayPercentRef.current = progress.percent;
        setDisplayPercent(progress.percent);
      } else if (progress.percent > displayPercentRef.current) {
        displayPercentRef.current = progress.percent;
        setDisplayPercent(progress.percent);
      }
      setRendered(true);
      setFadingOut(false);
      return;
    }

    lastPhaseRef.current = 'ready';
    // Complete cleanly at 100%, linger briefly so user sees completion, then fade out smoothly
    displayPercentRef.current = 100;
    setDisplayPercent(100);
    setRendered(true);
    setFadingOut(false);

    const fadeTimer = window.setTimeout(() => setFadingOut(true), 220);
    const hideTimer = window.setTimeout(() => setRendered(false), 500);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [progress]);

  // Gently creep percentage within active stage ceiling so progress never looks stalled
  useEffect(() => {
    if (!rendered || fadingOut || !progress?.active || progress.phase === 'ready') {
      return;
    }

    const ceiling = STAGE_CEILINGS[progress.phase] ?? 95;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      const cur = displayPercentRef.current;
      const targetFloor = progress.percent;
      let next = cur;
      if (cur < targetFloor) {
        next = Math.min(targetFloor, cur + Math.max(12, (targetFloor - cur) * 8) * dt);
      } else if (cur < ceiling) {
        next = Math.min(ceiling, cur + Math.max(1.8, (ceiling - cur) * 1.4) * dt);
      }

      if (Math.abs(next - cur) >= 0.15) {
        displayPercentRef.current = next;
        setDisplayPercent(next);
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [rendered, fadingOut, progress?.active, progress?.phase, progress?.percent]);

  if (!rendered || !lastProgressRef.current) return null;

  const activeProg = lastProgressRef.current;
  const accent = activeProg.accentColor || '#38bdf8';
  const roundedPct = Math.max(0, Math.min(100, Math.round(displayPercent)));
  const stageLabel = STAGE_LABELS[locale][activeProg.phase];

  return (
    <div
      data-testid="map-transition-overlay"
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 55,
        pointerEvents: 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding:
          'max(1rem, env(safe-area-inset-top, 0px)) max(1rem, env(safe-area-inset-right, 0px)) max(1rem, env(safe-area-inset-bottom, 0px)) max(1rem, env(safe-area-inset-left, 0px))',
        background: `radial-gradient(circle at 50% 45%, ${accent}24 0%, rgba(4, 8, 20, 0.94) 72%)`,
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        opacity: fadingOut ? 0 : 1,
        transition: 'opacity 300ms ease',
      }}
    >
      <style>{OVERLAY_STYLES}</style>
      <div
        style={{
          width: 'min(440px, 92vw)',
          borderRadius: '20px',
          background: 'rgba(10, 15, 29, 0.9)',
          border: `1px solid ${accent}55`,
          boxShadow: `0 24px 64px rgba(0, 0, 0, 0.58), 0 0 36px ${accent}24`,
          padding: '1.2rem 1.35rem',
          color: '#f8fafc',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.85rem',
        }}
      >
        {/* Header: Spinning Compass + Destination Name */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '13px',
              background: activeProg.gradient || `${accent}24`,
              border: `1.5px solid ${accent}88`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              boxShadow: `0 0 18px ${accent}33`,
            }}
          >
            <Compass
              size={22}
              color="#f8fafc"
              style={{
                animation:
                  activeProg.phase === 'ready'
                    ? 'none'
                    : 'mapSpinnerRotate 2.1s linear infinite',
              }}
            />
          </div>

          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontSize: '0.98rem',
                fontWeight: 800,
                color: '#f8fafc',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {activeProg.name}
            </div>
            {activeProg.subtitle && (
              <div
                style={{
                  fontSize: '0.7rem',
                  color: '#94a3b8',
                  marginTop: '0.12rem',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {activeProg.subtitle}
              </div>
            )}
          </div>

          <div
            style={{
              fontSize: '0.92rem',
              fontWeight: 800,
              color: accent,
              fontVariantNumeric: 'tabular-nums',
              minWidth: '3.1rem',
              textAlign: 'right',
            }}
          >
            {roundedPct}%
          </div>
        </div>

        {/* Animated Gradient Progress Track */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '8px',
            borderRadius: '999px',
            background: 'rgba(148, 163, 184, 0.16)',
            overflow: 'hidden',
          }}
        >
          <div
            data-testid="map-transition-progress-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={roundedPct}
            style={{
              height: '100%',
              width: `${roundedPct}%`,
              borderRadius: '999px',
              background: `linear-gradient(90deg, ${accent}, #f8fafc, ${accent})`,
              backgroundSize: '200% 100%',
              animation: 'mapBarShimmer 1.6s linear infinite',
              boxShadow: `0 0 12px ${accent}88`,
              transition: 'width 110ms linear',
            }}
          />
        </div>

        {/* Current Stage Description */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
            fontSize: '0.73rem',
            color: '#cbd5e1',
          }}
        >
          <span style={{ minWidth: 0 }}>{stageLabel}</span>
          <span
            style={{
              color: '#64748b',
              fontSize: '0.66rem',
              textTransform: 'uppercase',
              flexShrink: 0,
            }}
          >
            {activeProg.phase}
          </span>
        </div>
      </div>
    </div>
  );
};
