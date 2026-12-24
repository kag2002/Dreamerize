import React, { useEffect, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { RANK_TIER_MAP } from '../../../shared/progression/ranks';
import type { RankTierId } from '../../../shared/progression/types';
import { useLocale } from '../../context/LocaleContext';

export interface RankUpOverlayProps {
  open: boolean;
  fromTier: RankTierId;
  toTier: RankTierId;
  harmonyDelta?: number;
  onDismiss: () => void;
}

function playPromotionChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.055, now + idx * 0.11 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 1.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 1.15);
    });
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1800);
  } catch {
    // Fail-safe when Web Audio is blocked or unavailable
  }
}

export const RankUpOverlay: React.FC<RankUpOverlayProps> = ({
  open,
  fromTier,
  toTier,
  harmonyDelta,
  onDismiss,
}) => {
  const { locale, t } = useLocale();
  const [revealed, setRevealed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    if (!open) {
      setRevealed(false);
      return;
    }
    playPromotionChime();
    if (reducedMotion) {
      setRevealed(true);
    } else {
      const raf = window.requestAnimationFrame(() => setRevealed(true));
      return () => window.cancelAnimationFrame(raf);
    }
  }, [open, reducedMotion]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onDismiss]);

  if (!open) return null;

  const fromDef = RANK_TIER_MAP[fromTier];
  const toDef = RANK_TIER_MAP[toTier];
  const fromLabel = locale === 'vi' ? fromDef.label.vi : fromDef.label.en;
  const toLabel = locale === 'vi' ? toDef.label.vi : toDef.label.en;
  const transition = reducedMotion ? 'none' : 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1), opacity 360ms ease';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Rank Promotion', 'Thăng Bậc')}
      onClick={onDismiss}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        background: 'rgba(2, 6, 18, 0.80)',
        backdropFilter: 'blur(8px)',
        opacity: revealed ? 1 : 0,
        transition: reducedMotion ? 'none' : 'opacity 260ms ease',
        fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: 420,
          padding: '32px 28px 28px',
          borderRadius: 20,
          background:
            'radial-gradient(circle at 50% 24%, rgba(224, 199, 134, 0.16) 0%, rgba(11, 18, 30, 0.96) 62%)',
          border: `1px solid ${toDef.accentHex}70`,
          boxShadow: `0 24px 64px rgba(0, 0, 0, 0.65), 0 0 40px ${toDef.glowColor}`,
          textAlign: 'center',
          color: '#f8fafc',
          transform: revealed ? 'scale(1) translateY(0)' : 'scale(0.92) translateY(12px)',
          transition,
        }}
      >
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t('Close', 'Đóng')}
          style={{
            position: 'absolute',
            top: 14,
            right: 14,
            width: 32,
            height: 32,
            borderRadius: 8,
            border: '1px solid rgba(148, 163, 184, 0.25)',
            background: 'rgba(15, 23, 42, 0.65)',
            color: '#cbd5e1',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <X size={16} />
        </button>

        <style>{`
          @keyframes dreamzRankRing {
            0% { transform: scale(0.85); opacity: 0.72; }
            100% { transform: scale(1.75); opacity: 0; }
          }
          @keyframes dreamzRankMote {
            0% { transform: translate(-50%, -50%) scale(0.4); opacity: 0; }
            22% { opacity: 0.9; }
            100% { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1); opacity: 0; }
          }
        `}</style>

        <div
          style={{
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: '#e0c786',
            marginBottom: 14,
          }}
        >
          {t('Rank Ascending', 'Thăng Bậc')}
        </div>

        <div
          style={{
            position: 'relative',
            width: 140,
            height: 140,
            margin: '0 auto 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {!reducedMotion && (
            <>
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 6,
                  borderRadius: '50%',
                  border: `1.5px solid ${toDef.accentHex}`,
                  animation: 'dreamzRankRing 1600ms cubic-bezier(0.22, 1, 0.36, 1) infinite',
                  pointerEvents: 'none',
                }}
              />
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 6,
                  borderRadius: '50%',
                  border: `1px solid ${toDef.accentHex}88`,
                  animation: 'dreamzRankRing 1600ms cubic-bezier(0.22, 1, 0.36, 1) 480ms infinite',
                  pointerEvents: 'none',
                }}
              />
              {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg, idx) => {
                const rad = (deg * Math.PI) / 180;
                const dist = idx % 2 === 0 ? 96 : 78;
                const dx = `${Math.round(Math.cos(rad) * dist)}px`;
                const dy = `${Math.round(Math.sin(rad) * dist)}px`;
                return (
                  <span
                    key={deg}
                    aria-hidden="true"
                    style={
                      {
                        position: 'absolute',
                        left: '50%',
                        top: '50%',
                        width: idx % 2 === 0 ? 5 : 3.5,
                        height: idx % 2 === 0 ? 5 : 3.5,
                        borderRadius: '50%',
                        background: idx % 3 === 0 ? '#fff4cf' : toDef.accentHex,
                        boxShadow: `0 0 8px ${toDef.accentHex}`,
                        ['--dx']: dx,
                        ['--dy']: dy,
                        animation: `dreamzRankMote 1350ms cubic-bezier(0.16, 1, 0.3, 1) ${idx * 45}ms forwards`,
                        pointerEvents: 'none',
                      } as React.CSSProperties
                    }
                  />
                );
              })}
            </>
          )}
          <div
            style={{
              position: 'relative',
              zIndex: 1,
              width: 124,
              height: 124,
              borderRadius: '50%',
              overflow: 'hidden',
              background: '#0f141c',
              border: `2px solid ${toDef.accentHex}cc`,
              boxShadow: `0 0 28px ${toDef.glowColor}, inset 0 0 14px rgba(0, 0, 0, 0.55)`,
              transform: revealed ? 'scale(1)' : 'scale(0.72)',
              transition,
            }}
          >
            <img
              src={toDef.iconPath}
              alt={toLabel}
              width={124}
              height={124}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                imageRendering: 'pixelated',
                display: 'block',
              }}
            />
          </div>
        </div>

        <h2
          style={{
            margin: '0 0 8px',
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            fontSize: 32,
            fontWeight: 600,
            letterSpacing: '0.01em',
            color: toDef.accentHex,
          }}
        >
          {toLabel}
        </h2>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '5px 12px',
            borderRadius: 999,
            background: 'rgba(15, 23, 42, 0.72)',
            border: '1px solid rgba(148, 163, 184, 0.22)',
            fontSize: 12,
            color: '#cbd5e1',
            marginBottom: 16,
          }}
        >
          <span style={{ color: fromDef.accentHex }}>{fromLabel}</span>
          <ArrowRight size={13} color="#94a3b8" />
          <span style={{ color: toDef.accentHex, fontWeight: 600 }}>{toLabel}</span>
        </div>

        {harmonyDelta !== undefined && harmonyDelta > 0 && (
          <p style={{ margin: '0 0 22px', fontSize: 13, color: '#94a3b8' }}>
            {t(`+${harmonyDelta} Harmony earned`, `+${harmonyDelta} Hòa Khí đạt được`)}
          </p>
        )}

        <button
          type="button"
          onClick={onDismiss}
          style={{
            width: '100%',
            padding: '11px 18px',
            borderRadius: 10,
            border: `1px solid ${toDef.accentHex}88`,
            background: 'rgba(201, 147, 59, 0.16)',
            color: '#f8fafc',
            fontSize: 14,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {t('Continue', 'Tiếp tục')}
        </button>
      </div>
    </div>
  );
};
