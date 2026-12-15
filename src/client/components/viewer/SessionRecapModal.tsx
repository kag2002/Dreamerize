import React from 'react';
import { useLocale } from '../../context/LocaleContext';

export interface SessionRecapData {
  durationMin: number;
  earnedXp: number;
  streakDays: number;
  streakFreezeUsed?: boolean;
  coStudiers: number;
}

export interface SessionRecapModalProps {
  title: string;
  recap: SessionRecapData;
  onOpenMoatDrawer: () => void;
  onClose: () => void;
}

export const SessionRecapModal: React.FC<SessionRecapModalProps> = ({
  title,
  recap,
  onOpenMoatDrawer,
  onClose,
}) => {
  const { t } = useLocale();
  return (
  <div
    role="dialog"
    aria-label={t('Focus session recap', 'Tổng kết phiên tập trung')}
    style={{
      position: 'fixed',
      inset: 0,
      zIndex: 140,
      background: 'rgba(2, 6, 23, 0.72)',
      backdropFilter: 'blur(10px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '16px',
    }}
    onClick={onClose}
  >
    <div
      onClick={(e) => e.stopPropagation()}
      style={{
        width: 'min(390px, 100%)',
        borderRadius: '20px',
        padding: '22px',
        background: 'linear-gradient(145deg, rgba(15,23,42,0.96), rgba(30,27,75,0.94))',
        border: '1px solid rgba(251, 191, 36, 0.45)',
        boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
        color: '#f8fafc',
        textAlign: 'center',
      }}
    >
      <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#fbbf24', letterSpacing: '0.08em' }}>
        {t('FOCUS SESSION COMPLETE', 'HOÀN THÀNH PHIÊN TẬP TRUNG')}
      </div>
      <h3 style={{ margin: '8px 0 4px', fontSize: '1.35rem' }}>{title}</h3>
      <div style={{ fontSize: '0.84rem', color: '#94a3b8' }}>
        {t(
          `${recap.durationMin} min deep focus · +${recap.earnedXp} XP`,
          `${recap.durationMin} phút tập trung sâu · +${recap.earnedXp} XP`
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', marginTop: '14px' }}>
        <div style={{ padding: '10px', borderRadius: '12px', background: 'rgba(255,255,255,0.05)' }}>
          <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fb923c' }}>
            {t(`${recap.streakDays} days`, `${recap.streakDays} ngày`)}
          </div>
          <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
            {recap.streakFreezeUsed
              ? t('Protected by Freeze', 'Đã bảo vệ bằng Freeze')
              : t('Focus streak', 'Chuỗi tập trung')}
          </div>
        </div>
        <div style={{ padding: '10px', borderRadius: '12px', background: 'rgba(255,255,255,0.05)' }}>
          <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#38bdf8' }}>
            {t(`${recap.coStudiers} peers`, `${recap.coStudiers} bạn`)}
          </div>
          <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
            {t('Studied together', 'Đồng hành cùng phiên')}
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
        <button
          type="button"
          onClick={onOpenMoatDrawer}
          style={{
            flex: 1,
            padding: '10px',
            borderRadius: '11px',
            border: 'none',
            background: 'linear-gradient(135deg, #f59e0b, #fbbf24)',
            color: '#020617',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {t('Leave a Memory Relic', 'Thả Dấu Ấn Kỷ Niệm')}
        </button>
        <button
          type="button"
          onClick={onClose}
          style={{
            padding: '10px 14px',
            borderRadius: '11px',
            border: '1px solid rgba(148,163,184,0.25)',
            background: 'rgba(255,255,255,0.05)',
            color: '#cbd5e1',
            cursor: 'pointer',
          }}
        >
          {t('Close', 'Đóng')}
        </button>
      </div>
    </div>
  </div>
  );
};
