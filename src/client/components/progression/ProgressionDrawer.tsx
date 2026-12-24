import React, { useEffect, useState } from 'react';
import { Award, Check, Compass, Lock, Trophy, X } from 'lucide-react';
import {
  ACHIEVEMENT_DEFS,
  DAILY_QUEST_MAP,
  RANK_TIER_MAP,
  TITLE_DEFS,
  TITLE_MAP,
} from '../../../shared/progression/ranks';
import type {
  DailyGoalMinutes,
  LeaderboardEntry,
  ProgressionSnapshot,
  TitleId,
} from '../../../shared/progression/types';
import { useLocale } from '../../context/LocaleContext';
import { RankBadge } from './RankBadge';

export interface ProgressionDrawerProps {
  open: boolean;
  onClose: () => void;
  snapshot: ProgressionSnapshot;
  isGuest: boolean;
  leaderboard: LeaderboardEntry[];
  leaderboardSeasonId: string;
  leaderboardLoading: boolean;
  onFetchLeaderboard: () => Promise<void>;
  onEquipTitle: (titleId: TitleId) => Promise<{ ok: boolean; error?: string }>;
  onUpdateDailyGoal: (minutes: DailyGoalMinutes) => Promise<void>;
  onOpenLogin: () => void;
}

type DrawerTab = 'overview' | 'titles' | 'league';

const DAILY_GOALS: readonly DailyGoalMinutes[] = [5, 10, 20];

export const ProgressionDrawer: React.FC<ProgressionDrawerProps> = ({
  open,
  onClose,
  snapshot,
  isGuest,
  leaderboard,
  leaderboardSeasonId,
  leaderboardLoading,
  onFetchLeaderboard,
  onEquipTitle,
  onUpdateDailyGoal,
  onOpenLogin,
}) => {
  const { locale, t } = useLocale();
  const [tab, setTab] = useState<DrawerTab>('overview');
  const [equipError, setEquipError] = useState<string | null>(null);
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
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (open && tab === 'league') {
      void onFetchLeaderboard();
    }
  }, [open, tab, onFetchLeaderboard]);

  if (!open) return null;

  const { state, rankProgress, unlockedTitleIds, dailyQuests, mapMasteryList } = snapshot;
  const tierDef = RANK_TIER_MAP[state.rankTier];
  const nextTierDef = rankProgress.nextTier ? RANK_TIER_MAP[rankProgress.nextTier] : null;
  const activeTitleDef = TITLE_MAP[state.activeTitleId];

  const handleEquip = async (titleId: TitleId) => {
    setEquipError(null);
    const res = await onEquipTitle(titleId);
    if (!res.ok) {
      setEquipError(res.error ?? t('Unable to equip title', 'Khong the trang bi danh hieu'));
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Progression', 'Tien trinh')}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        background: 'rgba(2, 6, 18, 0.65)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        justifyContent: 'flex-end',
        fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
      }}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 420,
          height: '100dvh',
          background: '#0b121e',
          borderLeft: '1px solid rgba(148, 163, 184, 0.2)',
          boxShadow: '-16px 0 48px rgba(0, 0, 0, 0.55)',
          display: 'flex',
          flexDirection: 'column',
          color: '#f1f5f9',
          transition: reducedMotion ? 'none' : 'transform 220ms ease',
        }}
      >
        <div
          style={{
            padding: '18px 20px 14px',
            borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <h2
              style={{
                margin: 0,
                fontFamily: "'Cormorant Garamond', Georgia, serif",
                fontSize: 24,
                fontWeight: 600,
                color: '#f8fafc',
              }}
            >
              {t('Rank & Sanctuary', 'Bac & Hanh Trinh')}
            </h2>
            <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>
              {t(`Season ${state.seasonId}`, `Mua ${state.seasonId}`)}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close progression drawer', 'Dong bang tien trinh')}
            style={{
              width: 34,
              height: 34,
              borderRadius: 8,
              border: '1px solid rgba(148, 163, 184, 0.22)',
              background: 'rgba(15, 23, 42, 0.7)',
              color: '#cbd5e1',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(148, 163, 184, 0.12)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <RankBadge
              tier={state.rankTier}
              titleId={state.activeTitleId}
              size="lg"
              showLabel
              showTitle
              style={{ flex: 1, minWidth: 0 }}
            />
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#f8fafc' }}>
                {state.harmonyTotal}
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>
                {t('Harmony', 'Hoa Khich')}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#94a3b8', marginBottom: 6 }}>
              <span>{locale === 'vi' ? tierDef.label.vi : tierDef.label.en}</span>
              <span>
                {nextTierDef
                  ? t(
                      `${rankProgress.harmonyToNextTier} to ${nextTierDef.label.en}`,
                      `Con ${rankProgress.harmonyToNextTier} len ${nextTierDef.label.vi}`
                    )
                  : t('Peak tier reached', 'Da dat bac cao nhat')}
              </span>
            </div>
            <div
              style={{
                height: 7,
                borderRadius: 999,
                background: 'rgba(148, 163, 184, 0.16)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.max(2, rankProgress.progressPercent)}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: tierDef.borderGradient,
                  transition: reducedMotion ? 'none' : 'width 320ms ease',
                }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 14 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 12,
                background: 'rgba(15, 23, 42, 0.72)',
                border: '1px solid rgba(201, 147, 59, 0.28)',
              }}
            >
              <img
                src="/assets/ranks/streak-pixel.png"
                alt={t('Daily streak', 'Chuoi ngay')}
                width={28}
                height={28}
                style={{ width: 28, height: 28, flexShrink: 0 }}
              />
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#f8fafc', lineHeight: 1.1 }}>
                  {state.streakCurrent}
                </div>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>
                  {t(`Best ${state.streakBest}`, `Ky luc ${state.streakBest}`)}
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 12,
                background: 'rgba(15, 23, 42, 0.72)',
                border: '1px solid rgba(127, 168, 155, 0.28)',
              }}
            >
              <img
                src="/assets/ranks/streak-freeze-pixel.png"
                alt={t('Streak freeze', 'La chan chuoi')}
                width={28}
                height={28}
                style={{ width: 28, height: 28, flexShrink: 0 }}
              />
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#f8fafc', lineHeight: 1.1 }}>
                  {state.streakFreezes}/2
                </div>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>
                  {t('Freeze shields', 'La chan bao ve')}
                </div>
              </div>
            </div>
          </div>

          {isGuest && (
            <div
              style={{
                marginTop: 12,
                padding: '10px 12px',
                borderRadius: 10,
                background: 'rgba(201, 166, 107, 0.1)',
                border: '1px solid rgba(201, 166, 107, 0.28)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <span style={{ fontSize: 12, color: '#e2e8f0', lineHeight: 1.35 }}>
                {t(
                  'Sign in to save your streak & titles.',
                  'Dang nhap de luu chuoi ngay va danh hieu.'
                )}
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLogin();
                }}
                style={{
                  padding: '6px 10px',
                  borderRadius: 8,
                  border: '1px solid rgba(201, 166, 107, 0.6)',
                  background: 'rgba(201, 166, 107, 0.2)',
                  color: '#f8fafc',
                  fontSize: 11.5,
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                }}
              >
                {t('Sign in', 'Dang nhap')}
              </button>
            </div>
          )}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
          }}
        >
          {([
            { id: 'overview', labelEn: 'Daily', labelVi: 'Hom nay', icon: Compass },
            { id: 'titles', labelEn: 'Titles', labelVi: 'Danh hieu', icon: Award },
            { id: 'league', labelEn: 'League', labelVi: 'Bang hang', icon: Trophy },
          ] as const).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                style={{
                  padding: '11px 8px',
                  border: 'none',
                  borderBottom: active ? '2px solid #c9a66b' : '2px solid transparent',
                  background: active ? 'rgba(201, 166, 107, 0.08)' : 'transparent',
                  color: active ? '#f8fafc' : '#94a3b8',
                  fontSize: 12.5,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer',
                }}
              >
                <Icon size={14} />
                <span>{locale === 'vi' ? item.labelVi : item.labelEn}</span>
              </button>
            );
          })}
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px 24px' }}>
          {tab === 'overview' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <section>
                <h3 style={{ margin: '0 0 10px', fontSize: 12, fontWeight: 600, color: '#cbd5e1', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {t('Daily Quests', 'Nhiem vu hom nay')}
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {dailyQuests.map((quest) => {
                    const def = DAILY_QUEST_MAP[quest.id];
                    const pct = Math.min(100, Math.round((quest.progress / quest.target) * 100));
                    return (
                      <div
                        key={quest.id}
                        style={{
                          padding: '11px 12px',
                          borderRadius: 12,
                          background: 'rgba(15, 23, 42, 0.68)',
                          border: quest.completed
                            ? '1px solid rgba(127, 168, 155, 0.45)'
                            : '1px solid rgba(148, 163, 184, 0.16)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 13, fontWeight: 600, color: '#f8fafc' }}>
                            {locale === 'vi' ? def.title.vi : def.title.en}
                          </span>
                          <span style={{ fontSize: 11.5, color: quest.completed ? '#7fa89b' : '#c9a66b', fontWeight: 600 }}>
                            {quest.completed ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <Check size={13} /> {t('Done', 'Xong')}
                              </span>
                            ) : (
                              `+${quest.harmonyReward}`
                            )}
                          </span>
                        </div>
                        <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 3 }}>
                          {locale === 'vi' ? def.description.vi : def.description.en}
                        </div>
                        <div
                          style={{
                            marginTop: 8,
                            height: 5,
                            borderRadius: 999,
                            background: 'rgba(148, 163, 184, 0.14)',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${pct}%`,
                              height: '100%',
                              background: quest.completed ? '#7fa89b' : '#c9a66b',
                              transition: reducedMotion ? 'none' : 'width 260ms ease',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section>
                <h3 style={{ margin: '0 0 10px', fontSize: 12, fontWeight: 600, color: '#cbd5e1', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {t('Daily Goal', 'Muc tieu hang ngay')}
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  {DAILY_GOALS.map((m) => {
                    const active = state.dailyGoalMinutes === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => void onUpdateDailyGoal(m)}
                        style={{
                          padding: '9px 8px',
                          borderRadius: 10,
                          border: active
                            ? '1px solid #7fa89b'
                            : '1px solid rgba(148, 163, 184, 0.2)',
                          background: active ? 'rgba(127, 168, 155, 0.16)' : 'rgba(15, 23, 42, 0.55)',
                          color: '#f8fafc',
                          fontSize: 12.5,
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {t(`${m} min`, `${m} phut`)}
                      </button>
                    );
                  })}
                </div>
              </section>

              <section>
                <h3 style={{ margin: '0 0 10px', fontSize: 12, fontWeight: 600, color: '#cbd5e1', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {t('Map Mastery', 'Thong thao ban do')}
                </h3>
                {mapMasteryList.length === 0 ? (
                  <div
                    style={{
                      padding: '14px 12px',
                      borderRadius: 12,
                      background: 'rgba(15, 23, 42, 0.5)',
                      border: '1px dashed rgba(148, 163, 184, 0.22)',
                      fontSize: 12.5,
                      color: '#94a3b8',
                    }}
                  >
                    {t(
                      'Visit any 3D world to start building Map Mastery.',
                      'Ghe tham mot the gioi 3D de bat dau tich luy thong thao.'
                    )}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {mapMasteryList.slice(0, 5).map((entry) => (
                      <div
                        key={entry.spaceSlug}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '10px 12px',
                          borderRadius: 10,
                          background: 'rgba(15, 23, 42, 0.65)',
                          border: '1px solid rgba(148, 163, 184, 0.16)',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: '#f8fafc' }}>
                            {entry.spaceSlug}
                          </div>
                          <div style={{ fontSize: 11, color: '#94a3b8' }}>
                            {t(
                              `${entry.visits} visits, ${Math.floor(entry.secondsSpent / 60)} min`,
                              `${entry.visits} luot ghe, ${Math.floor(entry.secondsSpent / 60)} phut`
                            )}
                          </div>
                        </div>
                        <span
                          style={{
                            fontSize: 11.5,
                            fontWeight: 700,
                            color: '#7fa89b',
                            padding: '4px 8px',
                            borderRadius: 8,
                            background: 'rgba(127, 168, 155, 0.14)',
                            border: '1px solid rgba(127, 168, 155, 0.3)',
                          }}
                        >
                          Lv.{entry.masteryLevel}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === 'titles' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <section>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <h3 style={{ margin: 0, fontSize: 12, fontWeight: 600, color: '#cbd5e1', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    {t('Titles', 'Danh hieu')}
                  </h3>
                  <span style={{ fontSize: 11.5, color: '#c9a66b' }}>
                    {locale === 'vi' ? activeTitleDef.label.vi : activeTitleDef.label.en}
                  </span>
                </div>
                {equipError && (
                  <div style={{ fontSize: 12, color: '#fca5a5', marginBottom: 8 }}>{equipError}</div>
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {TITLE_DEFS.map((title) => {
                    const unlocked = unlockedTitleIds.includes(title.id);
                    const equipped = state.activeTitleId === title.id;
                    return (
                      <button
                        key={title.id}
                        type="button"
                        disabled={!unlocked || equipped}
                        onClick={() => void handleEquip(title.id)}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: 10,
                          border: equipped
                            ? '1px solid #c9a66b'
                            : unlocked
                              ? '1px solid rgba(148, 163, 184, 0.22)'
                              : '1px solid rgba(148, 163, 184, 0.1)',
                          background: equipped
                            ? 'rgba(201, 166, 107, 0.14)'
                            : unlocked
                              ? 'rgba(15, 23, 42, 0.7)'
                              : 'rgba(15, 23, 42, 0.35)',
                          color: unlocked ? '#f8fafc' : '#64748b',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          cursor: unlocked && !equipped ? 'pointer' : 'default',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600 }}>
                            {locale === 'vi' ? title.label.vi : title.label.en}
                          </div>
                          <div style={{ fontSize: 11, color: unlocked ? '#94a3b8' : '#64748b', marginTop: 2 }}>
                            {locale === 'vi' ? title.description.vi : title.description.en}
                          </div>
                        </div>
                        {equipped ? (
                          <span style={{ fontSize: 11, fontWeight: 600, color: '#c9a66b', flexShrink: 0 }}>
                            {t('Active', 'Dang dung')}
                          </span>
                        ) : !unlocked ? (
                          <Lock size={14} color="#64748b" />
                        ) : (
                          <span style={{ fontSize: 11, color: '#cbd5e1', flexShrink: 0 }}>
                            {t('Equip', 'Trang bi')}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>

              <section>
                <h3 style={{ margin: '0 0 10px', fontSize: 12, fontWeight: 600, color: '#cbd5e1', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {t('Achievements', 'Thanh tuu')}
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {ACHIEVEMENT_DEFS.map((ach) => {
                    const unlocked = state.unlockedAchievements.includes(ach.id);
                    return (
                      <div
                        key={ach.id}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 10,
                          background: unlocked ? 'rgba(127, 168, 155, 0.1)' : 'rgba(15, 23, 42, 0.5)',
                          border: unlocked
                            ? '1px solid rgba(127, 168, 155, 0.36)'
                            : '1px solid rgba(148, 163, 184, 0.14)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 10,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600, color: unlocked ? '#f8fafc' : '#94a3b8' }}>
                            {locale === 'vi' ? ach.title.vi : ach.title.en}
                          </div>
                          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                            {locale === 'vi' ? ach.description.vi : ach.description.en}
                          </div>
                        </div>
                        <span style={{ fontSize: 11.5, fontWeight: 600, color: unlocked ? '#7fa89b' : '#64748b', flexShrink: 0 }}>
                          {unlocked ? <Check size={15} /> : `+${ach.harmonyBonus}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {tab === 'league' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 style={{ margin: 0, fontSize: 12, fontWeight: 600, color: '#cbd5e1', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  {t('Weekly League', 'Bang xep hang tuan')}
                </h3>
                <span style={{ fontSize: 11, color: '#94a3b8' }}>{leaderboardSeasonId}</span>
              </div>

              {leaderboardLoading ? (
                <div style={{ padding: 20, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
                  {t('Loading league...', 'Dang tai bang xep hang...')}
                </div>
              ) : leaderboard.length === 0 ? (
                <div
                  style={{
                    padding: '16px 14px',
                    borderRadius: 12,
                    background: 'rgba(15, 23, 42, 0.55)',
                    border: '1px dashed rgba(148, 163, 184, 0.22)',
                    fontSize: 12.5,
                    color: '#94a3b8',
                  }}
                >
                  {t(
                    'No ranked entries yet for this season. Earn Harmony to appear here.',
                    'Chua co du lieu xep hang mua nay. Tich luy Hoa Khich de gop mat.'
                  )}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {leaderboard.map((entry) => {
                    const entryTitle = TITLE_MAP[entry.activeTitleId];
                    return (
                      <div
                        key={entry.userId}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          padding: '9px 11px',
                          borderRadius: 10,
                          background: 'rgba(15, 23, 42, 0.68)',
                          border: '1px solid rgba(148, 163, 184, 0.16)',
                        }}
                      >
                        <div
                          style={{
                            width: 24,
                            fontSize: 12,
                            fontWeight: 700,
                            color: entry.rank <= 3 ? '#e0c786' : '#94a3b8',
                            textAlign: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {entry.rank}
                        </div>
                        <RankBadge tier={entry.rankTier} size="sm" showLabel={false} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 13,
                              fontWeight: 600,
                              color: '#f8fafc',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {entry.displayName}
                          </div>
                          <div style={{ fontSize: 11, color: '#94a3b8' }}>
                            {locale === 'vi' ? entryTitle.label.vi : entryTitle.label.en}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: '#f8fafc' }}>
                            {entry.seasonHarmony}
                          </div>
                          <div style={{ fontSize: 10.5, color: '#94a3b8' }}>
                            {entry.streakCurrent}d
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
