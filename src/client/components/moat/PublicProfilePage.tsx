import React, { useEffect, useState } from 'react';
import { ArrowLeft, Award, Download, Flame, Map as MapIcon, Sparkles } from 'lucide-react';
import { moatClient, sanitizeDownloadFilenameSlug, type PublicFocusProfile } from '../../services/moatClient';
import { useLocale } from '../../context/LocaleContext';

export interface PublicProfilePageProps {
  username: string;
  onNavigate: (path: string) => void;
}

function buildLast84Days(heatmap: Array<{ date: string; minutes: number }>): Array<{ date: string; minutes: number }> {
  const byDate = new Map(heatmap.map((d) => [d.date, d.minutes]));
  const result: Array<{ date: string; minutes: number }> = [];
  const today = new Date();
  for (let i = 83; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 24 * 3600 * 1000);
    const key = d.toISOString().slice(0, 10);
    result.push({ date: key, minutes: byDate.get(key) ?? 0 });
  }
  return result;
}

function heatColor(minutes: number): string {
  if (minutes <= 0) return 'rgba(148, 163, 184, 0.14)';
  if (minutes < 25) return 'rgba(251, 191, 36, 0.35)';
  if (minutes < 60) return 'rgba(251, 191, 36, 0.65)';
  if (minutes < 120) return 'rgba(56, 189, 248, 0.78)';
  return '#38bdf8';
}

function downloadAchievementCard(profile: PublicFocusProfile): void {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 500;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const grad = ctx.createLinearGradient(0, 0, 960, 500);
  grad.addColorStop(0, '#020617');
  grad.addColorStop(0.55, '#0f172a');
  grad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 960, 500);

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 912, 452);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('✦ DREAMERIZE VERIFIED FOCUS CARD', 60, 82);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(`@${profile.username}`, 60, 155);

  ctx.fillStyle = '#7dd3fc';
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillText(`LV.${profile.spirit.level} • ${profile.spirit.titleVi} (${profile.spirit.xp} XP)`, 60, 198);

  const hrs = (profile.totalFocusSec / 3600).toFixed(1);
  const stats = [
    { label: 'GIỜ TẬP TRUNG', value: `${hrs}h` },
    { label: 'CHUỖI HIỆN TẠI', value: `${profile.currentStreakDays} ngày` },
    { label: 'PHIÊN HOÀN THÀNH', value: `${profile.completedSessions}` },
    { label: 'HỘ CHIẾU 3D', value: `${profile.heritagePassportPct}%` },
  ];
  stats.forEach((st, idx) => {
    const x = 60 + idx * 215;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, 250, 195, 130);
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 38px system-ui, sans-serif';
    ctx.fillText(st.value, x + 20, 315);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(st.label, x + 20, 355);
  });

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 18px system-ui, sans-serif';
  ctx.fillText('dreamerize.app • Proof-of-Focus & 3D Sanctuary', 60, 440);

  const link = document.createElement('a');
  link.download = `dreamerize-${sanitizeDownloadFilenameSlug(profile.username, 'user')}-focus-card.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export const PublicProfilePage: React.FC<PublicProfilePageProps> = ({ username, onNavigate }) => {
  const { locale, t } = useLocale();
  const [profile, setProfile] = useState<PublicFocusProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    moatClient.getPublicProfile(username).then((p) => {
      if (!cancelled) {
        setProfile(p);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [username]);

  const cells = profile ? buildLast84Days(profile.dailyHeatmap) : [];

  return (
    <div
      style={{
        minHeight: '100dvh',
        background: 'radial-gradient(circle at 50% 0%, #0f172a 0%, #020617 75%)',
        color: '#f8fafc',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        padding: '2rem 1.25rem',
      }}
    >
      <div style={{ maxWidth: '820px', margin: '0 auto' }}>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 14px',
            borderRadius: '10px',
            border: '1px solid rgba(148,163,184,0.2)',
            background: 'rgba(255,255,255,0.04)',
            color: '#cbd5e1',
            cursor: 'pointer',
            marginBottom: '1.5rem',
          }}
        >
          <ArrowLeft size={16} />
          <span>{t('Back to Dreamerize', 'Về Dreamerize')}</span>
        </button>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8' }}>
            {t(`Loading focus profile @${username}...`, `Đang tải hồ sơ tập trung @${username}...`)}
          </div>
        ) : !profile ? (
          <div style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8' }}>
            {t('Profile not found: ', 'Không tìm thấy hồ sơ ')}
            <strong>@{username}</strong>.
          </div>
        ) : (
          <div
            style={{
              borderRadius: '20px',
              padding: '1.75rem',
              background: 'rgba(15, 23, 42, 0.78)',
              border: '1px solid rgba(251, 191, 36, 0.25)',
              boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
              <div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#fbbf24', fontSize: '0.8rem', fontWeight: 700 }}>
                  <Sparkles size={15} />
                  <span>VERIFIED FOCUS PROFILE • LV.{profile.spirit.level} {locale === 'vi' ? profile.spirit.titleVi : profile.spirit.titleEn}</span>
                </div>
                <h1 style={{ margin: '0.35rem 0 0', fontSize: '2rem' }}>@{profile.username}</h1>
              </div>

              <button
                type="button"
                onClick={() => downloadAchievementCard(profile)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '10px 16px',
                  borderRadius: '12px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #fbbf24, #38bdf8)',
                  color: '#020617',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Download size={16} />
                <span>{t('Download Achievement Card (PNG)', 'Tải Thẻ Thành Tích (PNG)')}</span>
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px', marginTop: '1.5rem' }}>
              <div style={{ padding: '14px', borderRadius: '14px', background: 'rgba(255,255,255,0.04)' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#fde68a' }}>
                  {(profile.totalFocusSec / 3600).toFixed(1)}h
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{t('Verified focus hours', 'Giờ tập trung xác thực')}</div>
              </div>
              <div style={{ padding: '14px', borderRadius: '14px', background: 'rgba(255,255,255,0.04)' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#fb923c', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Flame size={20} />
                  <span>{t(`${profile.currentStreakDays} days`, `${profile.currentStreakDays} ngày`)}</span>
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                  {t(`Current streak (Best ${profile.longestStreakDays})`, `Chuỗi hiện tại (Kỷ lục ${profile.longestStreakDays})`)}
                </div>
              </div>
              <div style={{ padding: '14px', borderRadius: '14px', background: 'rgba(255,255,255,0.04)' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Award size={20} />
                  <span>{profile.completedSessions}</span>
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{t('Completed sessions', 'Phiên hoàn thành')}</div>
              </div>
              <div style={{ padding: '14px', borderRadius: '14px', background: 'rgba(255,255,255,0.04)' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#34d399', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <MapIcon size={20} />
                  <span>{profile.heritagePassportPct}%</span>
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{t(`3D Passport (${profile.visitedSpaces.length}/10)`, `Hộ chiếu 3D (${profile.visitedSpaces.length}/10)`)}</div>
              </div>
            </div>

            {/* 84-Day Focus Contribution Heatmap */}
            <div style={{ marginTop: '1.75rem' }}>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.65rem' }}>
                {t('Focus Contribution Graph (Last 12 Weeks)', 'Biểu Đồ Đóng Góp Tập Trung (12 Tuần Gần Nhất)')}
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(12, 1fr)',
                  gap: '5px',
                  padding: '14px',
                  borderRadius: '14px',
                  background: 'rgba(2, 6, 23, 0.55)',
                  border: '1px solid rgba(148,163,184,0.14)',
                }}
              >
                {cells.map((c) => (
                  <div
                    key={c.date}
                    title={t(`${c.date}: ${c.minutes} focus mins`, `${c.date}: ${c.minutes} phút tập trung`)}
                    style={{
                      aspectRatio: '1',
                      borderRadius: '4px',
                      background: heatColor(c.minutes),
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
