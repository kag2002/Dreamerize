import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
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
  { minutes: 5, en: '5 min', vi: '5 phút', noteEn: 'Calm check-in', noteVi: 'Nhẹ nhàng' },
  { minutes: 10, en: '10 min', vi: '10 phút', noteEn: 'Daily rhythm', noteVi: 'Nhịp đều đặn' },
  { minutes: 20, en: '20 min', vi: '20 phút', noteEn: 'Deep focus', noteVi: 'Tập trung sâu' },
];

export const FirstVisitOnboardingModal: React.FC<FirstVisitOnboardingModalProps> = ({
  disabled = false,
  onComplete,
}) => {
  const { locale, setLocale } = useLocale();
  const [open, setOpen] = useState<boolean>(() => !disabled && !isLocaleChosen());
  const [step, setStep] = useState<'language' | 'goal'>('language');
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
    setStep('goal');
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
      aria-label={
        step === 'language'
          ? 'Chọn ngôn ngữ / Choose language'
          : isVi
            ? 'Chọn mục tiêu hàng ngày'
            : 'Choose your daily goal'
      }
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1150,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        background: 'rgba(2, 6, 18, 0.8)',
        backdropFilter: 'blur(8px)',
        fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 420,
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
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 10,
          }}
        >
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: '#c9a66b',
            }}
          >
            Dreamerize
          </span>
          {step === 'goal' && (
            <button
              type="button"
              onClick={() => setStep('language')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '4px 8px',
                borderRadius: 8,
                border: '1px solid rgba(148, 163, 184, 0.2)',
                background: 'rgba(15, 23, 42, 0.5)',
                color: '#cbd5e1',
                fontSize: 11.5,
                cursor: 'pointer',
              }}
            >
              <ArrowLeft size={12} />
              <span>{isVi ? 'Ngôn ngữ' : 'Language'}</span>
            </button>
          )}
        </div>

        {step === 'language' ? (
          <>
            <h2
              style={{
                margin: '0 0 18px',
                fontFamily: "'Cormorant Garamond', Georgia, serif",
                fontSize: 28,
                fontWeight: 600,
                color: '#f8fafc',
                lineHeight: 1.2,
                textAlign: 'center',
              }}
            >
              Chọn ngôn ngữ / Choose language
            </h2>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {([
                { id: 'vi', label: 'Tiếng Việt', sub: 'Vietnamese' },
                { id: 'en', label: 'English', sub: 'Tiếng Anh' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleLanguagePick(opt.id)}
                  style={{
                    padding: '18px 14px',
                    borderRadius: 12,
                    border: '1px solid rgba(201, 166, 107, 0.35)',
                    background: 'rgba(15, 23, 42, 0.65)',
                    color: '#f8fafc',
                    textAlign: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: 16, fontWeight: 600 }}>{opt.label}</div>
                  <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>{opt.sub}</div>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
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
              {isVi ? 'Mục tiêu mỗi ngày' : 'Your daily goal'}
            </h2>
            <p style={{ margin: '0 0 20px', fontSize: 13.5, color: '#94a3b8', lineHeight: 1.5 }}>
              {isVi
                ? 'Chọn nhịp tập trung mỗi ngày. Bạn có thể thay đổi bất cứ lúc nào.'
                : 'Pick your daily focus rhythm. You can adjust this anytime.'}
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 24 }}>
              {GOAL_OPTIONS.map((opt) => {
                const active = selectedGoal === opt.minutes;
                return (
                  <button
                    key={opt.minutes}
                    type="button"
                    onClick={() => setSelectedGoal(opt.minutes)}
                    style={{
                      padding: '11px 8px',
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
              {isVi ? 'Bắt đầu khám phá' : 'Enter Dreamerize'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
