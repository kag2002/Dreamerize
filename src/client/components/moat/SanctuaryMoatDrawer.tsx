import React, { useEffect, useState } from 'react';
import {
  Bell,
  Bookmark,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Flame,
  Heart,
  Link2,
  LogIn,
  MapPin,
  Plus,
  Share2,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  moatClient,
  sanitizeClientActionUrl,
  sanitizeDownloadFilenameSlug,
  type FriendSummary,
  type NotificationPrefs,
  type SanctuaryBookmark,
  type SpatialHotspotItem,
  type StudyScheduleItem,
  type StudySquadItem,
  type UserMoatProfile,
  type UserNotificationItem,
  type WorldRemixItem,
  type WorldTraceItem,
} from '../../services/moatClient';
import { useLocale } from '../../context/LocaleContext';
import {
  HUD_COLORS,
  HUD_FONT_FAMILY,
  HUD_GLASS_POPOVER_STYLE,
  useViewerHudStyles,
} from '../viewer/viewerHudTokens';

export interface SanctuaryMoatDrawerProps {
  isOpen: boolean;
  activeSlug: string;
  activeSpaceName: string;
  onClose: () => void;
  getCurrentCameraSnapshot: () => {
    position: [number, number, number];
    yaw: number;
    pitch: number;
    weather: 'clear' | 'mist' | 'rain' | 'fireflies';
    timeOfDay: number;
  };
  onApplyBookmark: (bookmark: SanctuaryBookmark) => void;
  onTeleportToPosition?: (pos: [number, number, number]) => void;
  onApplyRemix?: (remix: WorldRemixItem) => void;
  /** @deprecated Multi-layer mixer was removed; kept optional for backwards compatibility */
  onApplySoundMix?: (mix: {
    musicVol: number;
    rainVol: number;
    windVol: number;
    chimeVol: number;
    streamVol: number;
  }) => void;
  onSwitchSpace: (slug: string) => void;
  onNavigate?: (path: string) => void;
  onOpenAuth?: () => void;
}

import {
  ACCENT_WARM,
  ACCENT_WARM_BORDER,
  ACCENT_WARM_SOFT,
  buildGoogleCalendarUrl,
  DAY_LABELS,
  formatHours,
  INPUT_STYLE,
  SECTION_LABEL,
  stripLeadingEmoji,
  SUBTLE_BTN,
  SURFACE_CARD,
  TRACE_KIND_LABELS,
  WEATHER_LABELS,
  type DrawerTab,
} from './moatDrawerHelpers';

export const SanctuaryMoatDrawer: React.FC<SanctuaryMoatDrawerProps> = ({
  isOpen,
  activeSlug,
  activeSpaceName,
  onClose,
  getCurrentCameraSnapshot,
  onApplyBookmark,
  onTeleportToPosition,
  onApplyRemix,
  onSwitchSpace,
  onNavigate,
  onOpenAuth,
}) => {
  useViewerHudStyles();
  const { locale, t } = useLocale();
  const isVi = locale === 'vi';

  const [tab, setTab] = useState<DrawerTab>('journey');
  const [profile, setProfile] = useState<UserMoatProfile | null>(null);
  const [traces, setTraces] = useState<WorldTraceItem[]>([]);
  const [hotspots, setHotspots] = useState<SpatialHotspotItem[]>([]);
  const [remixes, setRemixes] = useState<WorldRemixItem[]>([]);
  const [squads, setSquads] = useState<StudySquadItem[]>([]);
  const [friends, setFriends] = useState<FriendSummary[]>([]);
  const [schedules, setSchedules] = useState<StudyScheduleItem[]>([]);
  const [notifications, setNotifications] = useState<UserNotificationItem[]>([]);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs | null>(null);
  const [osNotifPermission, setOsNotifPermission] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );

  // Progressive disclosure toggles - keep surfaces calm until user intends to act
  const [showAllMilestones, setShowAllMilestones] = useState(false);
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const [showBookmarkForm, setShowBookmarkForm] = useState(false);
  const [showRemixForm, setShowRemixForm] = useState(false);
  const [showEmbedTools, setShowEmbedTools] = useState(false);
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [showCreateSquad, setShowCreateSquad] = useState(false);

  // Form states
  const [schedTitle, setSchedTitle] = useState('');
  const [schedTime, setSchedTime] = useState('20:00');
  const [schedDuration, setSchedDuration] = useState(45);
  const [schedDays, setSchedDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [traceText, setTraceText] = useState('');
  const [bookmarkLabel, setBookmarkLabel] = useState('');
  const [remixTitle, setRemixTitle] = useState('');
  const [squadName, setSquadName] = useState('');
  const [squadDesc, setSquadDesc] = useState('');
  const [friendUsername, setFriendUsername] = useState('');

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    Promise.all([
      moatClient.getProfile(),
      moatClient.listTraces(activeSlug),
      moatClient.listSpatialHotspots(activeSlug),
      moatClient.listWorldRemixes(activeSlug),
      moatClient.listSquads(),
    ]).then(([p, t, h, r, s]) => {
      if (cancelled) return;
      if (p) {
        setProfile(p);
        if (p.authenticated) {
          Promise.all([
            moatClient.listFriends(),
            moatClient.listSchedules(),
            moatClient.listNotifications(),
            moatClient.getNotificationPrefs(),
          ]).then(([f, sc, notifData, np]) => {
            if (cancelled) return;
            setFriends(f);
            setSchedules(sc);
            setNotifications(notifData.notifications);
            if (np) setNotifPrefs(np);
          });
        }
      }
      setTraces(t);
      setHotspots(h);
      setRemixes(r);
      setSquads(s);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, activeSlug]);

  if (!isOpen) return null;

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg((cur) => (cur === msg ? null : cur)), 2800);
  };

  const requireAuth = (fallbackMsg: string): boolean => {
    if (profile?.authenticated) return true;
    flashStatus(fallbackMsg);
    return false;
  };

  const handleSaveBookmark = async () => {
    if (!requireAuth('Đăng nhập để lưu góc yêu thích.')) return;
    const label = bookmarkLabel.trim() || activeSpaceName.slice(0, 26);
    setBusy(true);
    const snap = getCurrentCameraSnapshot();
    const updated = await moatClient.addBookmark({ label, spaceSlug: activeSlug, ...snap });
    setBusy(false);
    if (updated) {
      setProfile((prev) => (prev ? { ...prev, bookmarks: updated } : prev));
      setBookmarkLabel('');
      setShowBookmarkForm(false);
      flashStatus('Đã lưu góc nhìn hiện tại.');
    }
  };

  const handleDeleteBookmark = async (id: string) => {
    const updated = await moatClient.removeBookmark(id);
    if (updated) setProfile((prev) => (prev ? { ...prev, bookmarks: updated } : prev));
  };

  const handleLeaveTrace = async () => {
    const msg = traceText.trim();
    if (msg.length < 2) return;
    setBusy(true);
    const snap = getCurrentCameraSnapshot();
    const created = await moatClient.createTrace({
      spaceSlug: activeSlug,
      message: msg,
      position: snap.position,
    });
    setBusy(false);
    if (created) {
      setTraces((prev) => [created, ...prev]);
      setTraceText('');
      flashStatus('Đã gửi dấu ấn tại vị trí này.');
    }
  };

  const handleWarmth = async (traceId: string) => {
    const res = await moatClient.sendWarmth(traceId);
    if (res) {
      setTraces((prev) =>
        prev.map((t) => (t.id === res.id ? { ...t, warmthCount: res.warmthCount } : t)),
      );
    }
  };

  const handleCreateRemix = async () => {
    const title = remixTitle.trim();
    if (title.length < 2) return;
    setBusy(true);
    const snap = getCurrentCameraSnapshot();
    const created = await moatClient.createWorldRemix({
      title,
      spaceSlug: activeSlug,
      ...snap,
      focusMinutes: 25,
    });
    setBusy(false);
    if (created) {
      setRemixes((prev) => [created, ...prev]);
      setRemixTitle('');
      setShowRemixForm(false);
      const url = `${origin}/space/${encodeURIComponent(activeSlug)}?remix=${encodeURIComponent(created.slug)}`;
      copyText(`remix-${created.slug}`, url);
      flashStatus('Đã tạo và sao chép liên kết phối cảnh.');
    }
  };

  const handleCreateSquad = async () => {
    if (!requireAuth('Đăng nhập để tạo nhóm tập trung.')) return;
    const name = squadName.trim();
    if (name.length < 2) return;
    setBusy(true);
    const created = await moatClient.createSquad({
      name,
      description: squadDesc.trim(),
      spaceSlug: activeSlug,
      goalHours: 100,
    });
    setBusy(false);
    if (created) {
      setSquads((prev) => [created, ...prev]);
      setSquadName('');
      setSquadDesc('');
      setShowCreateSquad(false);
      flashStatus(`Đã tạo nhóm "${created.name}".`);
    }
  };

  const handleJoinSquad = async (slug: string) => {
    if (!requireAuth('Đăng nhập để tham gia nhóm.')) return;
    const joined = await moatClient.joinSquad(slug);
    if (joined) {
      setSquads((prev) => prev.map((s) => (s.slug === slug ? joined : s)));
      flashStatus(`Đã tham gia "${joined.name}".`);
    }
  };

  const handleAddFriend = async () => {
    if (!requireAuth('Đăng nhập để kết bạn.')) return;
    const uname = friendUsername.trim().replace(/^@/, '');
    if (uname.length < 2) return;
    setBusy(true);
    const added = await moatClient.addFriend(uname);
    setBusy(false);
    if (added) {
      setFriends((prev) =>
        prev.some((f) => f.username === added.username) ? prev : [added, ...prev],
      );
      setFriendUsername('');
      setShowAddFriend(false);
      flashStatus(`Đã kết bạn với @${added.username}.`);
    } else {
      flashStatus(`Không tìm thấy @${uname}.`);
    }
  };

  const handleCreateSchedule = async () => {
    if (!requireAuth('Đăng nhập để lưu lịch tập trung.')) return;
    const title = schedTitle.trim() || `Tập trung tại ${activeSpaceName.slice(0, 24)}`;
    if (schedDays.length === 0) return;
    setBusy(true);
    const created = await moatClient.createSchedule({
      title,
      spaceSlug: activeSlug,
      daysOfWeek: schedDays,
      timeHHMM: schedTime,
      durationMin: schedDuration,
      timezoneOffsetMin: new Date().getTimezoneOffset(),
    });
    setBusy(false);
    if (created) {
      setSchedules((prev) => [...prev, created]);
      setSchedTitle('');
      setShowScheduleForm(false);
      flashStatus(`Đã lưu lịch lúc ${created.timeHHMM}.`);
    }
  };

  const handleDeleteSchedule = async (id: string) => {
    const updated = await moatClient.deleteSchedule(id);
    setSchedules(updated);
  };

  const handleEnableOsNotifs = async () => {
    await moatClient.registerNotificationWorker();
    const perm = await moatClient.requestOsNotificationPermission();
    setOsNotifPermission(perm);
    if (perm === 'granted') {
      await moatClient.showOsNotification(
        'Dreamerize',
        'Đã bật nhắc lịch tập trung trên thiết bị này.',
        `/space/${encodeURIComponent(activeSlug)}`,
      );
      flashStatus('Đã bật thông báo trên thiết bị.');
    } else {
      flashStatus('Trình duyệt chưa cấp quyền thông báo.');
    }
  };

  const handleTogglePref = async (
    key: 'notifySchedule' | 'notifyFriendJoin' | 'notifyNewMap' | 'emailEnabled',
  ) => {
    if (!notifPrefs) return;
    const updated = await moatClient.updateNotificationPrefs({ [key]: !notifPrefs[key] });
    if (updated) setNotifPrefs(updated);
  };

  const handleExportMyData = async () => {
    const data = await moatClient.exportMyData();
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dreamerize-my-data-${sanitizeDownloadFilenameSlug(profile?.username, 'user')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    flashStatus('Đã tải xuống dữ liệu cá nhân.');
  };

  const handlePurgeMyData = async () => {
    if (
      !window.confirm(
        'Xóa toàn bộ lịch sử tập trung, dấu ấn và góc đã lưu? Hành động này không thể hoàn tác.',
      )
    ) {
      return;
    }
    const ok = await moatClient.purgeMyData();
    if (ok) {
      const refreshed = await moatClient.getProfile();
      if (refreshed) setProfile(refreshed);
      flashStatus('Đã xóa dữ liệu cá nhân.');
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const embedUrl = `${origin}/embed/space/${encodeURIComponent(activeSlug)}`;
  const obsUrl = `${origin}/space/${encodeURIComponent(activeSlug)}?obs=1`;
  const notionIframe = `<iframe src="${embedUrl}" width="100%" height="520" frameborder="0" allow="autoplay; fullscreen"></iframe>`;

  const copyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).then(() => {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800);
    });
  };

  const xpPct = profile
    ? Math.min(100, Math.round((profile.spirit.xp / Math.max(1, profile.spirit.nextLevelXp)) * 100))
    : 0;

  const rewards = profile?.unlockedRewards ?? [];
  const unlockedCount = rewards.filter((r) => r.unlocked).length;
  const nextMilestone = rewards.find((r) => !r.unlocked) ?? null;
  const unreadNotifs = notifications.filter((n) => !n.isRead).length;
  const bookmarks = profile?.bookmarks ?? [];

  return (
    <div
      role="dialog"
      aria-label="Hành trình Dreamerize"
      className="hud-mobile-sheet"
      style={{
        ...HUD_GLASS_POPOVER_STYLE,
        position: 'fixed',
        top: 'max(14px, env(safe-area-inset-top, 14px))',
        right: 'max(14px, env(safe-area-inset-right, 14px))',
        bottom: 'max(14px, env(safe-area-inset-bottom, 14px))',
        width: 'min(396px, calc(100vw - 28px))',
        zIndex: 120,
        display: 'flex',
        flexDirection: 'column',
        borderRadius: '18px',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '15px 16px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontWeight: 600,
              fontSize: '0.96rem',
              letterSpacing: '-0.015em',
              color: HUD_COLORS.textPrimary,
            }}
          >
            Hành Trình
          </div>
          <div
            style={{
              fontSize: '0.73rem',
              color: HUD_COLORS.textSecondary,
              marginTop: '2px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {activeSpaceName}
          </div>
        </div>
        <button
          type="button"
          className="hud-ctrl-btn"
          onClick={onClose}
          aria-label="Đóng"
          style={{
            width: '30px',
            height: '30px',
            borderRadius: '9px',
            border: `1px solid ${HUD_COLORS.hairline}`,
            background: HUD_COLORS.controlSubtle,
            color: HUD_COLORS.textSecondary,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <X size={15} />
        </button>
      </div>

      {/* 3-Tab Segmented Control */}
      <div style={{ padding: '0 16px 12px', borderBottom: `1px solid ${HUD_COLORS.hairline}` }}>
        <div
          role="tablist"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '3px',
            padding: '3px',
            borderRadius: '11px',
            background: 'rgba(255, 255, 255, 0.04)',
            border: `1px solid ${HUD_COLORS.hairline}`,
          }}
        >
          {(
            [
              { id: 'journey', label: t('Overview', 'Tổng quan'), icon: <Flame size={13} /> },
              { id: 'traces', label: t('Relics', 'Dấu ấn'), icon: <Compass size={13} /> },
              { id: 'community', label: t('Community', 'Cộng đồng'), icon: <Users size={13} /> },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                aria-selected={active}
                type="button"
                className="hud-ctrl-btn"
                onClick={() => setTab(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '5px',
                  padding: '7px 6px',
                  borderRadius: '8px',
                  border: active
                    ? `1px solid ${HUD_COLORS.controlActiveBorder}`
                    : '1px solid transparent',
                  background: active ? HUD_COLORS.controlActive : 'transparent',
                  color: active ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
                  fontSize: '0.75rem',
                  fontWeight: active ? 600 : 500,
                  cursor: 'pointer',
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Transient Status Toast */}
      {statusMsg && (
        <div
          role="status"
          style={{
            margin: '10px 16px 0',
            padding: '8px 11px',
            borderRadius: '10px',
            background: 'rgba(255, 255, 255, 0.07)',
            border: `1px solid ${HUD_COLORS.controlActiveBorder}`,
            color: HUD_COLORS.textPrimary,
            fontSize: '0.76rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <span>{statusMsg}</span>
          {!profile?.authenticated && onOpenAuth && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAuth();
              }}
              style={{
                background: 'transparent',
                border: 'none',
                color: ACCENT_WARM,
                fontWeight: 600,
                fontSize: '0.74rem',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                padding: 0,
              }}
            >
              {t('Sign in', 'Đăng nhập')}
            </button>
          )}
        </div>
      )}

      {/* Scrollable Body */}
      <div
        className="hud-scroll"
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '14px 16px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        {/* ==================== TAB 1: TỔNG QUAN ==================== */}
        {tab === 'journey' && (
          <>
            {/* Identity & Progress Card */}
            <div style={SURFACE_CARD}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '10px',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '0.71rem',
                      color: ACCENT_WARM,
                      fontWeight: 600,
                      letterSpacing: '0.02em',
                    }}
                  >
                    {t(`Lv. ${profile?.spirit.level ?? 1}`, `Cấp ${profile?.spirit.level ?? 1}`)} ·{' '}
                    {isVi
                      ? (profile?.spirit.titleVi ?? 'Tinh Linh Sơ Khai')
                      : (profile?.spirit.titleEn ?? 'Novice Spirit')}
                  </div>
                  <div
                    style={{
                      fontSize: '1.02rem',
                      fontWeight: 600,
                      letterSpacing: '-0.015em',
                      marginTop: '3px',
                      color: HUD_COLORS.textPrimary,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {profile?.authenticated ? `@${profile.username}` : t('Guest Explorer', 'Khách tham quan')}
                  </div>
                </div>

                {profile?.authenticated && profile.username && onNavigate ? (
                  <button
                    type="button"
                    className="hud-ctrl-btn"
                    onClick={() => {
                      onClose();
                      onNavigate(`/@${encodeURIComponent(profile.username!)}`);
                    }}
                    style={SUBTLE_BTN}
                  >
                    <span>{t('Profile', 'Hồ sơ')}</span>
                    <ExternalLink size={11} />
                  </button>
                ) : !profile?.authenticated && onOpenAuth ? (
                  <button
                    type="button"
                    className="hud-ctrl-btn"
                    onClick={() => {
                      onClose();
                      onOpenAuth();
                    }}
                    style={SUBTLE_BTN}
                  >
                    <LogIn size={12} />
                    <span>{t('Sign in', 'Đăng nhập')}</span>
                  </button>
                ) : null}
              </div>

              {/* Slim XP Progress */}
              <div style={{ marginTop: '12px' }}>
                <div
                  style={{
                    height: '4px',
                    borderRadius: '999px',
                    background: 'rgba(255, 255, 255, 0.08)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${xpPct}%`,
                      height: '100%',
                      borderRadius: '999px',
                      background: ACCENT_WARM,
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.7rem',
                    color: HUD_COLORS.textMuted,
                    fontVariantNumeric: 'tabular-nums',
                    marginTop: '5px',
                  }}
                >
                  <span>{profile?.spirit.xp ?? 0} XP</span>
                  <span>
                    {t('Next milestone:', 'Mốc tiếp:')} {profile?.spirit.nextLevelXp ?? 45} XP
                  </span>
                </div>
              </div>

              {/* 3 Hairline-Separated Stats */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  marginTop: '14px',
                  paddingTop: '12px',
                  borderTop: `1px solid ${HUD_COLORS.hairline}`,
                }}
              >
                <div style={{ textAlign: 'center', paddingRight: '6px' }}>
                  <div
                    style={{
                      fontSize: '0.98rem',
                      fontWeight: 600,
                      color: HUD_COLORS.textPrimary,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {formatHours(profile?.totalFocusSec ?? 0)}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: HUD_COLORS.textSecondary, marginTop: '2px' }}>
                    Tập trung
                  </div>
                </div>
                <div
                  style={{
                    textAlign: 'center',
                    padding: '0 6px',
                    borderLeft: `1px solid ${HUD_COLORS.hairline}`,
                    borderRight: `1px solid ${HUD_COLORS.hairline}`,
                  }}
                >
                  <div
                    style={{
                      fontSize: '0.98rem',
                      fontWeight: 600,
                      color: HUD_COLORS.textPrimary,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {profile?.currentStreakDays ?? 0} ngày
                  </div>
                  <div style={{ fontSize: '0.68rem', color: HUD_COLORS.textSecondary, marginTop: '2px' }}>
                    {profile?.authenticated &&
                    (profile.currentStreakDays ?? 0) > 0 &&
                    (profile.streakFreezes ?? 0) > 0
                      ? `Chuỗi · ${profile.streakFreezes} bảo vệ`
                      : 'Chuỗi ngày'}
                  </div>
                </div>
                <div style={{ textAlign: 'center', paddingLeft: '6px' }}>
                  <div
                    style={{
                      fontSize: '0.98rem',
                      fontWeight: 600,
                      color: HUD_COLORS.textPrimary,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {profile?.heritagePassportPct ?? 0}%
                  </div>
                  <div style={{ fontSize: '0.68rem', color: HUD_COLORS.textSecondary, marginTop: '2px' }}>
                    {(profile?.landmarkStampsCount ?? 0) > 0
                      ? `Hộ chiếu · ${profile?.landmarkStampsCount} dấu`
                      : 'Hộ chiếu'}
                  </div>
                </div>
              </div>
            </div>

            {/* Milestones - Show next milestone only, expand on demand */}
            {rewards.length > 0 && (
              <div style={SURFACE_CARD}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                  }}
                >
                  <span style={SECTION_LABEL}>Mốc thành tựu</span>
                  <button
                    type="button"
                    onClick={() => setShowAllMilestones((v) => !v)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px',
                      background: 'transparent',
                      border: 'none',
                      color: HUD_COLORS.textSecondary,
                      fontSize: '0.71rem',
                      fontVariantNumeric: 'tabular-nums',
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    <span>
                      {unlockedCount}/{rewards.length}
                    </span>
                    {showAllMilestones ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  </button>
                </div>

                {!showAllMilestones ? (
                  nextMilestone ? (
                    <div
                      style={{
                        marginTop: '9px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'baseline',
                        gap: '10px',
                      }}
                    >
                      <span style={{ fontSize: '0.8rem', fontWeight: 500, color: HUD_COLORS.textPrimary }}>
                        {stripLeadingEmoji(nextMilestone.labelVi)}
                      </span>
                      <span
                        style={{
                          fontSize: '0.71rem',
                          color: HUD_COLORS.textSecondary,
                          textAlign: 'right',
                          flexShrink: 0,
                        }}
                      >
                        {nextMilestone.requirementVi}
                      </span>
                    </div>
                  ) : (
                    <div style={{ marginTop: '8px', fontSize: '0.78rem', color: ACCENT_WARM }}>
                      Đã mở khóa tất cả thành tựu.
                    </div>
                  )
                ) : (
                  <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {rewards.map((rw) => (
                      <div
                        key={rw.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '10px',
                          padding: '6px 0',
                          borderTop: `1px solid ${HUD_COLORS.hairline}`,
                          fontSize: '0.76rem',
                        }}
                      >
                        <span
                          style={{
                            color: rw.unlocked ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
                            fontWeight: rw.unlocked ? 500 : 400,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                          }}
                        >
                          {rw.unlocked && <Check size={12} color={ACCENT_WARM} />}
                          <span>{stripLeadingEmoji(rw.labelVi)}</span>
                        </span>
                        <span
                          style={{
                            fontSize: '0.69rem',
                            color: rw.unlocked ? ACCENT_WARM : HUD_COLORS.textMuted,
                            flexShrink: 0,
                          }}
                        >
                          {rw.unlocked ? 'Đã mở' : rw.requirementVi}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Personalized Flow Recommendation - only renders when real data exists */}
            {profile?.recommendedFlow && (
              <div style={SURFACE_CARD}>
                <div style={SECTION_LABEL}>Không gian hiệu quả nhất</div>
                <div
                  style={{
                    fontSize: '0.79rem',
                    color: HUD_COLORS.textPrimary,
                    marginTop: '6px',
                    lineHeight: 1.45,
                  }}
                >
                  <strong>{profile.recommendedFlow.spaceSlug}</strong> (
                  {WEATHER_LABELS[profile.recommendedFlow.weather] ?? profile.recommendedFlow.weather}) - hoàn
                  thành {profile.recommendedFlow.completionRatePct}%, trung bình{' '}
                  {profile.recommendedFlow.avgMinutes} phút.
                </div>
                {profile.recommendedFlow.spaceSlug !== activeSlug && (
                  <button
                    type="button"
                    className="hud-ctrl-btn"
                    onClick={() => onSwitchSpace(profile.recommendedFlow!.spaceSlug)}
                    style={{ ...SUBTLE_BTN, marginTop: '9px' }}
                  >
                    <span>Chuyển tới không gian này</span>
                    <ChevronRight size={13} />
                  </button>
                )}
              </div>
            )}

            {/* Personal Focus Schedule - belongs in personal Journey, form collapsed by default */}
            <div style={SURFACE_CARD}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <span style={SECTION_LABEL}>
                  <Calendar size={13} />
                  <span>Lịch tập trung</span>
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    type="button"
                    className="hud-ctrl-btn"
                    onClick={() => {
                      if (osNotifPermission !== 'granted') {
                        handleEnableOsNotifs();
                      } else {
                        setShowNotifPanel((v) => !v);
                      }
                    }}
                    title={
                      osNotifPermission === 'granted'
                        ? 'Thông báo & nhắc nhở'
                        : 'Bật thông báo trên thiết bị'
                    }
                    style={{
                      ...SUBTLE_BTN,
                      padding: '5px 8px',
                      position: 'relative',
                      color:
                        osNotifPermission === 'granted'
                          ? ACCENT_WARM
                          : HUD_COLORS.textSecondary,
                    }}
                  >
                    <Bell size={12} />
                    {unreadNotifs > 0 && (
                      <span
                        style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '999px',
                          background: '#ef4444',
                          position: 'absolute',
                          top: '4px',
                          right: '4px',
                        }}
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    className="hud-ctrl-btn"
                    onClick={() => setShowScheduleForm((v) => !v)}
                    style={SUBTLE_BTN}
                  >
                    <Plus size={12} />
                    <span>{showScheduleForm ? 'Đóng' : 'Thêm'}</span>
                  </button>
                </div>
              </div>

              {showScheduleForm && (
                <div
                  style={{
                    marginTop: '11px',
                    paddingTop: '11px',
                    borderTop: `1px solid ${HUD_COLORS.hairline}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px' }}>
                    {DAY_LABELS.map((lbl, idx) => {
                      const active = schedDays.includes(idx);
                      return (
                        <button
                          key={lbl}
                          type="button"
                          onClick={() =>
                            setSchedDays((prev) =>
                              prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx],
                            )
                          }
                          style={{
                            padding: '5px 0',
                            borderRadius: '7px',
                            border: active
                              ? `1px solid ${ACCENT_WARM_BORDER}`
                              : `1px solid ${HUD_COLORS.hairline}`,
                            background: active ? ACCENT_WARM_SOFT : 'transparent',
                            color: active ? ACCENT_WARM : HUD_COLORS.textSecondary,
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          {lbl}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={schedTitle}
                    onChange={(e) => setSchedTitle(e.target.value)}
                    placeholder="Tên phiên (VD: Đọc sách buổi tối)..."
                    maxLength={60}
                    style={INPUT_STYLE}
                  />
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      type="time"
                      value={schedTime}
                      onChange={(e) => setSchedTime(e.target.value)}
                      style={{ ...INPUT_STYLE, flex: 1, fontVariantNumeric: 'tabular-nums' }}
                    />
                    <select
                      value={schedDuration}
                      onChange={(e) => setSchedDuration(Number(e.target.value))}
                      style={{ ...INPUT_STYLE, width: '82px' }}
                    >
                      <option value={25}>25 phút</option>
                      <option value={45}>45 phút</option>
                      <option value={60}>60 phút</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={busy || schedDays.length === 0}
                    onClick={handleCreateSchedule}
                    className="hud-primary-cta"
                    style={{
                      padding: '8px 12px',
                      borderRadius: '10px',
                      fontWeight: 600,
                      fontSize: '0.78rem',
                      cursor: 'pointer',
                    }}
                  >
                    Lưu lịch
                  </button>
                </div>
              )}

              {schedules.length > 0 ? (
                <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {schedules.map((sc) => (
                    <div
                      key={sc.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        padding: '8px 10px',
                        borderRadius: '10px',
                        background: 'rgba(255, 255, 255, 0.03)',
                        border: `1px solid ${HUD_COLORS.hairline}`,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: '0.78rem',
                            fontWeight: 500,
                            color: HUD_COLORS.textPrimary,
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {sc.timeHHMM} · {sc.title} ({sc.durationMin}p)
                        </div>
                        <div style={{ fontSize: '0.68rem', color: HUD_COLORS.textMuted, marginTop: '2px' }}>
                          {sc.daysOfWeek.map((d) => DAY_LABELS[d]).join(', ')}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                        <a
                          href={buildGoogleCalendarUrl(
                            sc.title,
                            `${origin}/space/${encodeURIComponent(sc.spaceSlug)}`,
                            sc.timeHHMM,
                            sc.durationMin,
                          )}
                          target="_blank"
                          rel="noreferrer"
                          title="Thêm vào Google Calendar"
                          style={{
                            color: HUD_COLORS.textSecondary,
                            fontSize: '0.69rem',
                            textDecoration: 'none',
                            padding: '3px 6px',
                            borderRadius: '6px',
                            border: `1px solid ${HUD_COLORS.hairline}`,
                          }}
                        >
                          Lịch GG
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDeleteSchedule(sc.id)}
                          aria-label="Xóa lịch"
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: HUD_COLORS.textMuted,
                            cursor: 'pointer',
                            padding: '4px',
                            display: 'inline-flex',
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                !showScheduleForm && (
                  <div style={{ marginTop: '8px', fontSize: '0.75rem', color: HUD_COLORS.textMuted }}>
                    Chưa có lịch nhắc. Tạo lịch để giữ nhịp tập trung đều đặn.
                  </div>
                )
              )}

              {/* Notification Preferences & Inbox (only when Bell toggled) */}
              {showNotifPanel && (notifPrefs || notifications.length > 0) && (
                <div
                  style={{
                    marginTop: '11px',
                    paddingTop: '11px',
                    borderTop: `1px solid ${HUD_COLORS.hairline}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  {notifPrefs && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '5px' }}>
                      {(
                        [
                          { k: 'notifySchedule', label: 'Nhắc lịch học' },
                          { k: 'notifyFriendJoin', label: 'Bạn bè vào học' },
                          { k: 'notifyNewMap', label: 'Không gian mới' },
                          { k: 'emailEnabled', label: 'Gửi qua email' },
                        ] as const
                      ).map((opt) => {
                        const on = notifPrefs[opt.k];
                        return (
                          <button
                            key={opt.k}
                            type="button"
                            onClick={() => handleTogglePref(opt.k)}
                            style={{
                              padding: '6px 8px',
                              borderRadius: '8px',
                              border: on
                                ? `1px solid ${ACCENT_WARM_BORDER}`
                                : `1px solid ${HUD_COLORS.hairline}`,
                              background: on ? ACCENT_WARM_SOFT : 'transparent',
                              color: on ? HUD_COLORS.textPrimary : HUD_COLORS.textSecondary,
                              fontSize: '0.71rem',
                              textAlign: 'left',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '5px',
                            }}
                          >
                            <Check size={11} style={{ opacity: on ? 1 : 0.2 }} />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {notifications.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: '0.7rem',
                          color: HUD_COLORS.textMuted,
                        }}
                      >
                        <span>Thông báo gần đây</span>
                        <button
                          type="button"
                          onClick={() => {
                            moatClient.markAllNotificationsRead();
                            setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
                          }}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: HUD_COLORS.textSecondary,
                            fontSize: '0.69rem',
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        >
                          Đọc hết
                        </button>
                      </div>
                      {notifications.slice(0, 4).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (n.actionUrl && onNavigate) {
                              onClose();
                              onNavigate(sanitizeClientActionUrl(n.actionUrl));
                            }
                          }}
                          style={{
                            textAlign: 'left',
                            padding: '7px 9px',
                            borderRadius: '8px',
                            border: `1px solid ${n.isRead ? HUD_COLORS.hairline : ACCENT_WARM_BORDER}`,
                            background: n.isRead ? 'transparent' : ACCENT_WARM_SOFT,
                            color: HUD_COLORS.textPrimary,
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ fontSize: '0.74rem', fontWeight: 600 }}>{n.title}</div>
                          <div style={{ fontSize: '0.69rem', color: HUD_COLORS.textSecondary, marginTop: '2px' }}>
                            {n.body}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Quiet Privacy Controls (Authenticated Only) */}
            {profile?.authenticated && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: '14px',
                  paddingTop: '2px',
                  fontSize: '0.71rem',
                }}
              >
                <button
                  type="button"
                  onClick={handleExportMyData}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: HUD_COLORS.textMuted,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '4px',
                  }}
                >
                  <Download size={11} />
                  <span>Xuất dữ liệu</span>
                </button>
                <span style={{ color: HUD_COLORS.hairline }}>·</span>
                <button
                  type="button"
                  onClick={handlePurgeMyData}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: HUD_COLORS.dangerText,
                    opacity: 0.78,
                    cursor: 'pointer',
                    padding: '4px',
                  }}
                >
                  Xóa dữ liệu cá nhân
                </button>
              </div>
            )}
          </>
        )}

        {/* ==================== TAB 2: DẤU ẤN (SPATIAL & SCENE) ==================== */}
        {tab === 'traces' && (
          <>
            {/* Leave a Spatial Trace */}
            <div style={SURFACE_CARD}>
              <div style={SECTION_LABEL}>Để lại dấu ấn tại đây</div>
              <textarea
                value={traceText}
                onChange={(e) => setTraceText(e.target.value)}
                placeholder="Viết một lời chúc, điều ước hoặc mục tiêu cho phiên này..."
                rows={2}
                maxLength={180}
                style={{
                  ...INPUT_STYLE,
                  marginTop: '9px',
                  resize: 'none',
                  lineHeight: 1.45,
                }}
              />
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginTop: '9px',
                  gap: '8px',
                }}
              >
                <span
                  style={{
                    fontSize: '0.69rem',
                    color: HUD_COLORS.textMuted,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {traceText.length}/180
                </span>
                <button
                  type="button"
                  disabled={busy || traceText.trim().length < 2}
                  onClick={handleLeaveTrace}
                  className="hud-primary-cta"
                  style={{
                    padding: '7px 14px',
                    borderRadius: '9px',
                    fontWeight: 600,
                    fontSize: '0.76rem',
                    cursor: busy || traceText.trim().length < 2 ? 'default' : 'pointer',
                    opacity: busy || traceText.trim().length < 2 ? 0.45 : 1,
                  }}
                >
                  Gửi dấu ấn
                </button>
              </div>
            </div>

            {/* Popular Viewpoints (only when hotspots exist) */}
            {hotspots.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                <div style={SECTION_LABEL}>Góc được ghé nhiều</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {hotspots.slice(0, 4).map((hs, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="hud-ctrl-btn"
                      onClick={() => {
                        onTeleportToPosition?.(hs.position);
                        onClose();
                      }}
                      style={{
                        ...SUBTLE_BTN,
                        borderRadius: '999px',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      <MapPin size={11} color={ACCENT_WARM} />
                      <span>
                        Góc {idx + 1} · {Math.max(1, Math.round(hs.dwellSec / 60))}p
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Community Traces List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {traces.length === 0 ? (
                <div
                  style={{
                    fontSize: '0.77rem',
                    color: HUD_COLORS.textMuted,
                    textAlign: 'center',
                    padding: '18px 12px',
                    borderRadius: '12px',
                    border: `1px dashed ${HUD_COLORS.hairline}`,
                  }}
                >
                  Chưa có dấu ấn nào trong không gian này.
                </div>
              ) : (
                traces.map((tr) => (
                  <div
                    key={tr.id}
                    style={{
                      padding: '11px 13px',
                      borderRadius: '12px',
                      background: 'rgba(255, 255, 255, 0.03)',
                      border: `1px solid ${HUD_COLORS.hairline}`,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.69rem',
                        color: HUD_COLORS.textMuted,
                      }}
                    >
                      <span style={{ color: ACCENT_WARM, fontWeight: 500 }}>
                        {TRACE_KIND_LABELS[tr.kind]}
                      </span>
                      <span>{tr.authorName}</span>
                    </div>
                    <div
                      style={{
                        fontSize: '0.81rem',
                        color: HUD_COLORS.textPrimary,
                        marginTop: '5px',
                        lineHeight: 1.5,
                      }}
                    >
                      “{tr.message}”
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginTop: '8px',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onTeleportToPosition?.(tr.position);
                          onClose();
                        }}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: HUD_COLORS.textSecondary,
                          fontSize: '0.71rem',
                          cursor: 'pointer',
                          padding: 0,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                        }}
                      >
                        <MapPin size={11} />
                        <span>Đến vị trí</span>
                      </button>
                      <button
                        type="button"
                        className="hud-ctrl-btn"
                        onClick={() => handleWarmth(tr.id)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '3px 8px',
                          borderRadius: '999px',
                          border: `1px solid ${HUD_COLORS.hairline}`,
                          background: 'transparent',
                          color: HUD_COLORS.textSecondary,
                          fontSize: '0.7rem',
                          fontVariantNumeric: 'tabular-nums',
                          cursor: 'pointer',
                        }}
                      >
                        <Heart size={11} />
                        <span>{tr.warmthCount}</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Saved Viewpoints (Moved from Profile - belongs to Spatial tab) */}
            <div style={SURFACE_CARD}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <span style={SECTION_LABEL}>
                  <Bookmark size={13} />
                  <span>Góc đã lưu{bookmarks.length > 0 ? ` (${bookmarks.length})` : ''}</span>
                </span>
                <button
                  type="button"
                  className="hud-ctrl-btn"
                  onClick={() => setShowBookmarkForm((v) => !v)}
                  style={SUBTLE_BTN}
                >
                  <Plus size={12} />
                  <span>{showBookmarkForm ? 'Đóng' : 'Lưu góc này'}</span>
                </button>
              </div>

              {showBookmarkForm && (
                <div style={{ display: 'flex', gap: '6px', marginTop: '10px' }}>
                  <input
                    type="text"
                    value={bookmarkLabel}
                    onChange={(e) => setBookmarkLabel(e.target.value)}
                    placeholder="Đặt tên góc nhìn..."
                    maxLength={48}
                    style={{ ...INPUT_STYLE, flex: 1 }}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSaveBookmark}
                    className="hud-primary-cta"
                    style={{
                      padding: '0 12px',
                      borderRadius: '10px',
                      fontWeight: 600,
                      fontSize: '0.75rem',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Lưu
                  </button>
                </div>
              )}

              {bookmarks.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '10px' }}>
                  {bookmarks.map((bm) => (
                    <div
                      key={bm.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        padding: '7px 9px',
                        borderRadius: '9px',
                        background: 'rgba(255, 255, 255, 0.03)',
                        border: `1px solid ${HUD_COLORS.hairline}`,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => onApplyBookmark(bm)}
                        style={{
                          flex: 1,
                          textAlign: 'left',
                          background: 'transparent',
                          border: 'none',
                          color: HUD_COLORS.textPrimary,
                          cursor: 'pointer',
                          padding: 0,
                          minWidth: 0,
                        }}
                      >
                        <div
                          style={{
                            fontSize: '0.78rem',
                            fontWeight: 500,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {bm.label}
                        </div>
                        <div style={{ fontSize: '0.67rem', color: HUD_COLORS.textMuted, marginTop: '1px' }}>
                          {WEATHER_LABELS[bm.weather] ?? bm.weather} · {Math.round(bm.timeOfDay)}h
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBookmark(bm.id)}
                        aria-label="Xóa góc"
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: HUD_COLORS.textMuted,
                          cursor: 'pointer',
                          padding: '4px',
                          display: 'inline-flex',
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Share Scene Preset (Replaced "No-Code World Remix") */}
            <div style={SURFACE_CARD}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <span style={SECTION_LABEL}>
                  <Share2 size={13} />
                  <span>Chia sẻ phối cảnh</span>
                </span>
                <button
                  type="button"
                  className="hud-ctrl-btn"
                  onClick={() => setShowRemixForm((v) => !v)}
                  style={SUBTLE_BTN}
                >
                  <Link2 size={12} />
                  <span>{showRemixForm ? 'Đóng' : 'Tạo link'}</span>
                </button>
              </div>

              {showRemixForm && (
                <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
                  <div style={{ fontSize: '0.72rem', color: HUD_COLORS.textSecondary }}>
                    Đóng gói góc nhìn, thời tiết và ánh sáng hiện tại thành liên kết chia sẻ.
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input
                      type="text"
                      value={remixTitle}
                      onChange={(e) => setRemixTitle(e.target.value)}
                      placeholder="Tên phối cảnh..."
                      maxLength={56}
                      style={{ ...INPUT_STYLE, flex: 1 }}
                    />
                    <button
                      type="button"
                      disabled={busy || remixTitle.trim().length < 2}
                      onClick={handleCreateRemix}
                      className="hud-primary-cta"
                      style={{
                        padding: '0 12px',
                        borderRadius: '10px',
                        fontWeight: 600,
                        fontSize: '0.75rem',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        opacity: busy || remixTitle.trim().length < 2 ? 0.45 : 1,
                      }}
                    >
                      Tạo
                    </button>
                  </div>
                </div>
              )}

              {remixes.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '10px' }}>
                  {remixes.map((rm) => (
                    <div
                      key={rm.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        padding: '7px 9px',
                        borderRadius: '9px',
                        background: 'rgba(255, 255, 255, 0.03)',
                        border: `1px solid ${HUD_COLORS.hairline}`,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onApplyRemix?.(rm);
                          onClose();
                        }}
                        style={{
                          flex: 1,
                          textAlign: 'left',
                          background: 'transparent',
                          border: 'none',
                          color: HUD_COLORS.textPrimary,
                          cursor: 'pointer',
                          padding: 0,
                          minWidth: 0,
                        }}
                      >
                        <div style={{ fontSize: '0.78rem', fontWeight: 500 }}>{rm.title}</div>
                        <div style={{ fontSize: '0.67rem', color: HUD_COLORS.textMuted, marginTop: '1px' }}>
                          {rm.authorName} · {WEATHER_LABELS[rm.weather] ?? rm.weather} · {Math.round(rm.timeOfDay)}h
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            `remix-${rm.slug}`,
                            `${origin}/space/${encodeURIComponent(rm.spaceSlug)}?remix=${encodeURIComponent(rm.slug)}`,
                          )
                        }
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: copiedKey === `remix-${rm.slug}` ? ACCENT_WARM : HUD_COLORS.textSecondary,
                          cursor: 'pointer',
                          padding: '4px',
                          display: 'inline-flex',
                        }}
                        title="Sao chép liên kết"
                      >
                        {copiedKey === `remix-${rm.slug}` ? <Check size={14} /> : <Copy size={14} />}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Quiet Collapsible Embed Utilities (Moved out of Community tab) */}
              <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: `1px solid ${HUD_COLORS.hairline}` }}>
                <button
                  type="button"
                  onClick={() => setShowEmbedTools((v) => !v)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: 'transparent',
                    border: 'none',
                    color: HUD_COLORS.textMuted,
                    fontSize: '0.72rem',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  <span>Nhúng Notion & chế độ OBS</span>
                  {showEmbedTools ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                </button>
                {showEmbedTools && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px', marginTop: '8px' }}>
                    <button
                      type="button"
                      className="hud-ctrl-btn"
                      onClick={() => copyText('notion', notionIframe)}
                      style={{ ...SUBTLE_BTN, justifyContent: 'center', padding: '7px 8px' }}
                    >
                      {copiedKey === 'notion' ? <Check size={12} color={ACCENT_WARM} /> : <Copy size={12} />}
                      <span>Mã Notion</span>
                    </button>
                    <button
                      type="button"
                      className="hud-ctrl-btn"
                      onClick={() => copyText('obs', obsUrl)}
                      style={{ ...SUBTLE_BTN, justifyContent: 'center', padding: '7px 8px' }}
                    >
                      {copiedKey === 'obs' ? <Check size={12} color={ACCENT_WARM} /> : <Copy size={12} />}
                      <span>Link OBS</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* ==================== TAB 3: CỘNG ĐỒNG ==================== */}
        {tab === 'community' && (
          <>
            {/* Friends */}
            <div style={SURFACE_CARD}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <span style={SECTION_LABEL}>
                  <UserPlus size={13} />
                  <span>Bạn đồng hành{friends.length > 0 ? ` (${friends.length})` : ''}</span>
                </span>
                <button
                  type="button"
                  className="hud-ctrl-btn"
                  onClick={() => setShowAddFriend((v) => !v)}
                  style={SUBTLE_BTN}
                >
                  <Plus size={12} />
                  <span>{showAddFriend ? 'Đóng' : 'Thêm bạn'}</span>
                </button>
              </div>

              {showAddFriend && (
                <div style={{ display: 'flex', gap: '6px', marginTop: '10px' }}>
                  <input
                    type="text"
                    value={friendUsername}
                    onChange={(e) => setFriendUsername(e.target.value)}
                    placeholder="Nhập @username..."
                    maxLength={48}
                    style={{ ...INPUT_STYLE, flex: 1 }}
                  />
                  <button
                    type="button"
                    disabled={busy || friendUsername.trim().length < 2}
                    onClick={handleAddFriend}
                    className="hud-primary-cta"
                    style={{
                      padding: '0 12px',
                      borderRadius: '10px',
                      fontWeight: 600,
                      fontSize: '0.75rem',
                      cursor: 'pointer',
                      opacity: busy || friendUsername.trim().length < 2 ? 0.45 : 1,
                    }}
                  >
                    Thêm
                  </button>
                </div>
              )}

              {friends.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '10px' }}>
                  {friends.map((fr) => (
                    <div
                      key={fr.username}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        padding: '8px 10px',
                        borderRadius: '10px',
                        background: 'rgba(255, 255, 255, 0.03)',
                        border: `1px solid ${HUD_COLORS.hairline}`,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.79rem', fontWeight: 500, color: HUD_COLORS.textPrimary }}>
                          @{fr.username}
                          <span style={{ color: HUD_COLORS.textMuted, fontWeight: 400 }}> · Cấp {fr.spiritLevel}</span>
                        </div>
                        <div
                          style={{
                            fontSize: '0.68rem',
                            color: HUD_COLORS.textMuted,
                            fontVariantNumeric: 'tabular-nums',
                            marginTop: '2px',
                          }}
                        >
                          {formatHours(fr.totalFocusSec)} · Chuỗi {fr.currentStreakDays} ngày
                        </div>
                      </div>
                      {fr.lastSpaceSlug && (
                        <button
                          type="button"
                          className="hud-ctrl-btn"
                          onClick={() => {
                            onSwitchSpace(fr.lastSpaceSlug!);
                            onClose();
                          }}
                          style={SUBTLE_BTN}
                        >
                          Đến cùng
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                !showAddFriend && (
                  <div style={{ marginTop: '8px', fontSize: '0.75rem', color: HUD_COLORS.textMuted }}>
                    Chưa có bạn đồng hành. Kết bạn để dễ vào học chung không gian.
                  </div>
                )
              )}
            </div>

            {/* Study Squads - Show existing squads first, toggle create form on demand */}
            <div style={SURFACE_CARD}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <span style={SECTION_LABEL}>
                  <Users size={13} />
                  <span>Nhóm tập trung</span>
                </span>
                <button
                  type="button"
                  className="hud-ctrl-btn"
                  onClick={() => setShowCreateSquad((v) => !v)}
                  style={SUBTLE_BTN}
                >
                  <Plus size={12} />
                  <span>{showCreateSquad ? 'Đóng' : 'Tạo nhóm'}</span>
                </button>
              </div>

              {showCreateSquad && (
                <div
                  style={{
                    marginTop: '10px',
                    paddingBottom: '12px',
                    marginBottom: squads.length > 0 ? '10px' : 0,
                    borderBottom: squads.length > 0 ? `1px solid ${HUD_COLORS.hairline}` : 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '7px',
                  }}
                >
                  <input
                    type="text"
                    value={squadName}
                    onChange={(e) => setSquadName(e.target.value)}
                    placeholder="Tên nhóm (VD: Ôn IELTS buổi tối)..."
                    maxLength={48}
                    style={INPUT_STYLE}
                  />
                  <input
                    type="text"
                    value={squadDesc}
                    onChange={(e) => setSquadDesc(e.target.value)}
                    placeholder="Mô tả ngắn hoặc khung giờ chung..."
                    maxLength={120}
                    style={INPUT_STYLE}
                  />
                  <button
                    type="button"
                    disabled={busy || squadName.trim().length < 2}
                    onClick={handleCreateSquad}
                    className="hud-primary-cta"
                    style={{
                      padding: '8px 12px',
                      borderRadius: '10px',
                      fontWeight: 600,
                      fontSize: '0.77rem',
                      cursor: 'pointer',
                      opacity: busy || squadName.trim().length < 2 ? 0.45 : 1,
                    }}
                  >
                    Tạo nhóm
                  </button>
                </div>
              )}

              {squads.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                  {squads.map((sq) => {
                    const pct = Math.min(100, Math.round((sq.totalFocusSec / (sq.goalHours * 3600)) * 100));
                    return (
                      <div
                        key={sq.id}
                        style={{
                          padding: '10px 12px',
                          borderRadius: '11px',
                          background: 'rgba(255, 255, 255, 0.03)',
                          border: `1px solid ${HUD_COLORS.hairline}`,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '8px',
                          }}
                        >
                          <div style={{ fontWeight: 600, fontSize: '0.82rem', color: HUD_COLORS.textPrimary }}>
                            {sq.name}
                          </div>
                          {sq.joined ? (
                            <span
                              style={{
                                fontSize: '0.7rem',
                                color: ACCENT_WARM,
                                fontWeight: 500,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                              }}
                            >
                              <Check size={11} />
                              <span>Đã tham gia</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="hud-ctrl-btn"
                              onClick={() => handleJoinSquad(sq.slug)}
                              style={SUBTLE_BTN}
                            >
                              Tham gia
                            </button>
                          )}
                        </div>
                        {sq.description && (
                          <div style={{ fontSize: '0.73rem', color: HUD_COLORS.textSecondary, marginTop: '3px' }}>
                            {sq.description}
                          </div>
                        )}
                        <div
                          style={{
                            marginTop: '8px',
                            height: '4px',
                            borderRadius: '999px',
                            background: 'rgba(255, 255, 255, 0.08)',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${pct}%`,
                              height: '100%',
                              borderRadius: '999px',
                              background: ACCENT_WARM,
                            }}
                          />
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: '0.68rem',
                            color: HUD_COLORS.textMuted,
                            fontVariantNumeric: 'tabular-nums',
                            marginTop: '4px',
                          }}
                        >
                          <span>
                            {sq.memberCount} thành viên · {formatHours(sq.totalFocusSec)} / {sq.goalHours}h
                          </span>
                          <span>{pct}%</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                !showCreateSquad && (
                  <div style={{ marginTop: '8px', fontSize: '0.75rem', color: HUD_COLORS.textMuted }}>
                    Chưa có nhóm nào. Tạo một nhóm nhỏ để cùng tích lũy giờ tập trung.
                  </div>
                )
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
