import React, { useEffect, useState } from 'react';
import type { DailyGoalMinutes, ProgressionLocale } from '../../../shared/progression/types';
import { useLocale } from '../../context/LocaleContext';
import {
  getSavedDailyGoalMinutes,
  isLocaleChosen,
  markLocaleChosen,
  saveDailyGoalMinutes,
} from '../../state/localPreferences';

export interface FirstVisitOnboardingModalProps {
  disabled?: boolean;
  onComplete: (prefs: {
    preferredLocale: ProgressionLocale;
    dailyGoalMinutes: DailyGoalMinutes;
  }) => void | Promise<void>;
}

const GOAL_OPTIONS: ReadonlyArray<{
  minutes: DailyGoalMinutes;
  en: string;
  vi: string;
  noteEn: string;
  noteVi: string;
}> = [
  { minutes: 5, en: '5 min', vi: '5 phut', noteEn: 'Calm check-in', noteVi: 'Nhe nhang' },
  { minutes: 10, en: '10 min', vi: '10 phut', noteEn: 'Daily rhythm', noteVi: 'Nhip deu dan' },
  { minutes: 20, en: '20 min', vi: '20 phut', noteEn: 'Deep focus', noteVi: 'Tap trung sau' },
];

export const FirstVisitOnboardingModal: React.FC<FirstVisitOnboardingModalProps> = ({
  disabled = false,
  onComplete,
}) => {
  const { locale, setLocale } = useLocale();
  const [open, setOpen] = useState<boolean>(() => !disabled && !isLocaleChosen());
  const [selectedLocale, setSelectedLocale] = useState<ProgressionLocale>(locale);
  const [selectedGoal, setSelectedGoal] = useState<DailyGoalMinutes>(() =>
    getSavedDailyGoalMinutes()
  );
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (disabled) {
      setOpen(false);
    }
  }, [disabled]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  if (!open) return null;

  const isVi = selectedLocale === 'vi';

  const handleLanguagePick = (next: ProgressionLocale) => {
    setSelectedLocale(next);
    setLocale(next);
  };

  const handleConfirm = () => {
    markLocaleChosen();
    saveDailyGoalMinutes(selectedGoal);
    setLocale(selectedLocale);
    setOpen(false);
    void onComplete({
      preferredLocale: selectedLocale,
      dailyGoalMinutes: selectedGoal,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isVi ? 'Chon ngon ngu va muc tieu hang ngay' : 'Choose language and daily goal'}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1150,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        background: 'rgba(2, 6, 18, 0.78)',
        backdropFilter: 'blur(8px)',
        fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 440,
          padding: '28px 26px',
          borderRadius: 18,
          background: 'rgba(11, 18, 30, 0.96)',
          border: '1px solid rgba(201, 147, 59, 0.34)',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.6)',
          color: '#f8fafc',
          transition: reducedMotion ? 'none' : 'opacity 220ms ease, transform 220ms ease',
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            color: '#c9a66b',
            marginBottom: 8,
          }}
        >
          Dreamerize
        </div>

        <h2
          style={{
            margin: '0 0 8px',
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            fontSize: 30,
            fontWeight: 600,
            color: '#f8fafc',
            lineHeight: 1.15,
          }}
        >
          {isVi ? 'Chao mung ban den voi khong gian' : 'Welcome to your sanctuary'}
        </h2>
        <p style={{ margin: '0 0 22px', fontSize: 13.5, color: '#94a3b8', lineHeight: 1.5 }}>
          {isVi
            ? 'Chon ngon ngu va nhip tap trung moi ngay. Ban co the doi bat cu luc nao.'
            : 'Pick your language and daily focus rhythm. You can adjust this anytime.'}
        </p>

        <div style={{ marginBottom: 20 }}>
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: '#cbd5e1',
              marginBottom: 10,
            }}
          >
            {isVi ? 'Ngon ngu' : 'Language'}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {([
              { id: 'vi', label: 'Tiếng Việt', sub: 'Vietnamese' },
              { id: 'en', label: 'English', sub: 'Tieng Anh' },
            ] as const).map((opt) => {
              const active = selectedLocale === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleLanguagePick(opt.id)}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 12,
                    border: active
                      ? '1px solid #c9a66b'
                      : '1px solid rgba(148, 163, 184, 0.22)',
                    background: active ? 'rgba(201, 166, 107, 0.14)' : 'rgba(15, 23, 42, 0.55)',
                    color: '#f8fafc',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{opt.label}</div>
                  <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>{opt.sub}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ marginBottom: 24 }}>
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: '#cbd5e1',
              marginBottom: 10,
            }}
          >
            {isVi ? 'Muc tieu moi ngay' : 'Daily goal'}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            {GOAL_OPTIONS.map((opt) => {
              const active = selectedGoal === opt.minutes;
              return (
                <button
                  key={opt.minutes}
                  type="button"
                  onClick={() => setSelectedGoal(opt.minutes)}
                  style={{
                    padding: '10px 8px',
                    borderRadius: 12,
                    border: active
                      ? '1px solid #7fa89b'
                      : '1px solid rgba(148, 163, 184, 0.22)',
                    background: active ? 'rgba(127, 168, 155, 0.16)' : 'rgba(15, 23, 42, 0.55)',
                    color: '#f8fafc',
                    textAlign: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: 14, fontWeight: 600 }}>
                    {isVi ? opt.vi : opt.en}
                  </div>
                  <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                    {isVi ? opt.noteVi : opt.noteEn}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={handleConfirm}
          style={{
            width: '100%',
            padding: '12px 18px',
            borderRadius: 10,
            border: '1px solid rgba(201, 166, 107, 0.72)',
            background: 'rgba(201, 166, 107, 0.22)',
            color: '#f8fafc',
            fontSize: 14,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {isVi ? 'Bat dau kham pha' : 'Enter Dreamerize'}
        </button>
      </div>
    </div>
  );
};
