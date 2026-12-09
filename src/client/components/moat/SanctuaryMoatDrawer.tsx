import React, { useEffect, useState } from 'react';
import {
  Bell,
  Bookmark,
  Calendar,
  Check,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Flame,
  Heart,
  MapPin,
  Music,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  moatClient,
  type FriendSummary,
  type NotificationPrefs,
  type SanctuaryBookmark,
  type SoundscapePreset,
  type SpatialHotspotItem,
  type StudyScheduleItem,
  type StudySquadItem,
  type UserMoatProfile,
  type UserNotificationItem,
  type WorldRemixItem,
  type WorldTraceItem,
} from '../../services/moatClient';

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
  onApplySoundMix?: (mix: { musicVol: number; rainVol: number; windVol: number; chimeVol: number; streamVol: number }) => void;
  onSwitchSpace: (slug: string) => void;
  onNavigate?: (path: string) => void;
}

type DrawerTab = 'profile' | 'traces' | 'remix' | 'squads';

const TRACE_KIND_LABELS: Record<WorldTraceItem['kind'], string> = {
  lantern_wish: '🏮 Hoa Đăng Điều Ước',
  ema_tag: '🎐 Thẻ Chuông Gió',
  heritage_note: '🏛️ Dấu Chân Di Sản',
  star_echo: '✨ Dư Âm Giữa Sao',
};

function formatHours(sec: number): string {
  const hrs = sec / 3600;
  if (hrs >= 10) return `${hrs.toFixed(1)}h`;
  const mins = Math.round(sec / 60);
  if (mins < 60) return `${mins}p`;
  return `${Math.floor(mins / 60)}h ${mins % 60}p`;
}

function buildGoogleCalendarUrl(title: string, spaceUrl: string, timeHHMM: string, durationMin: number): string {
  const [hh, mm] = timeHHMM.split(':').map(Number);
  const start = new Date();
  start.setHours(Number.isFinite(hh) ? hh : 20, Number.isFinite(mm) ? mm : 0, 0, 0);
  if (start.getTime() < Date.now()) start.setDate(start.getDate() + 1);
  const end = new Date(start.getTime() + durationMin * 60_000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Dreamerize — ${title}`,
    dates: `${fmt(start)}/${fmt(end)}`,
    details: `Vào thẳng không gian 3D tập trung tại: ${spaceUrl}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

const DAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export const SanctuaryMoatDrawer: React.FC<SanctuaryMoatDrawerProps> = ({
  isOpen,
  activeSlug,
  activeSpaceName,
  onClose,
  getCurrentCameraSnapshot,
  onApplyBookmark,
  onTeleportToPosition,
  onApplyRemix,
  onApplySoundMix,
  onSwitchSpace,
  onNavigate,
}) => {
  const [tab, setTab] = useState<DrawerTab>('profile');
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
  const [schedTitle, setSchedTitle] = useState('');
  const [schedTime, setSchedTime] = useState('20:00');
  const [schedDuration, setSchedDuration] = useState(45);
  const [schedDays, setSchedDays] = useState<number[]>([1, 2, 3, 4, 5]);

  const [traceText, setTraceText] = useState('');
  const [bookmarkLabel, setBookmarkLabel] = useState('');
  const [remixTitle, setRemixTitle] = useState('');
  const [soundLabel, setSoundLabel] = useState('');
  const [soundMix, setSoundMix] = useState({
    musicVol: 0.65,
    rainVol: 0.2,
    windVol: 0.25,
    chimeVol: 0.2,
    streamVol: 0.15,
  });
  const [squadName, setSquadName] = useState('');
  const [squadDesc, setSquadDesc] = useState('');
  const [friendUsername, setFriendUsername] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
    window.setTimeout(() => setStatusMsg((cur) => (cur === msg ? null : cur)), 3000);
  };

  const handleSaveBookmark = async () => {
    if (!profile?.authenticated) {
      flashStatus('Hãy đăng nhập để lưu Góc Yêu Thích đồng bộ đa thiết bị.');
      return;
    }
    const label = bookmarkLabel.trim() || activeSpaceName.slice(0, 26);
    setBusy(true);
    const snap = getCurrentCameraSnapshot();
    const updated = await moatClient.addBookmark({ label, spaceSlug: activeSlug, ...snap });
    setBusy(false);
    if (updated) {
      setProfile((prev) => (prev ? { ...prev, bookmarks: updated } : prev));
      setBookmarkLabel('');
      flashStatus('Đã lưu Góc Sanctuary của bạn ✨');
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
    const created = await moatClient.createTrace({ spaceSlug: activeSlug, message: msg, position: snap.position });
    setBusy(false);
    if (created) {
      setTraces((prev) => [created, ...prev]);
      setTraceText('');
      flashStatus('Đã gửi dấu ấn vào thế giới 3D (+10 XP) 🏮');
    }
  };

  const handleWarmth = async (traceId: string) => {
    const res = await moatClient.sendWarmth(traceId);
    if (res) {
      setTraces((prev) => prev.map((t) => (t.id === res.id ? { ...t, warmthCount: res.warmthCount } : t)));
    }
  };

  const handleSaveSoundPreset = async () => {
    if (!profile?.authenticated) {
      flashStatus('Hãy đăng nhập để lưu công thức âm thanh lên cloud.');
      return;
    }
    setBusy(true);
    const updated = await moatClient.addSoundPreset({
      label: soundLabel.trim() || `Mix ${activeSpaceName.slice(0, 18)}`,
      ...soundMix,
    });
    setBusy(false);
    if (updated) {
      setProfile((prev) => (prev ? { ...prev, soundPresets: updated } : prev));
      setSoundLabel('');
      flashStatus('Đã lưu công thức âm thanh 🎵');
    }
  };

  const handleApplySoundPreset = (p: SoundscapePreset) => {
    const next = {
      musicVol: p.musicVol,
      rainVol: p.rainVol,
      windVol: p.windVol,
      chimeVol: p.chimeVol,
      streamVol: p.streamVol,
    };
    setSoundMix(next);
    onApplySoundMix?.(next);
    flashStatus(`Đã áp dụng "${p.label}"`);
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
      const url = `${origin}/space/${encodeURIComponent(activeSlug)}?remix=${encodeURIComponent(created.slug)}`;
      copyText(`remix-${created.slug}`, url);
      flashStatus('Đã tạo & copy link World Remix ✨');
    }
  };

  const handleCreateSquad = async () => {
    if (!profile?.authenticated) {
      flashStatus('Hãy đăng nhập để tạo hoặc tham gia Study Squad.');
      return;
    }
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
      flashStatus(`Đã lập nhóm "${created.name}" 🎉`);
    }
  };

  const handleJoinSquad = async (slug: string) => {
    if (!profile?.authenticated) {
      flashStatus('Hãy đăng nhập để tham gia nhóm học.');
      return;
    }
    const joined = await moatClient.joinSquad(slug);
    if (joined) {
      setSquads((prev) => prev.map((s) => (s.slug === slug ? joined : s)));
      flashStatus(`Đã gia nhập "${joined.name}"!`);
    }
  };

  const handleAddFriend = async () => {
    if (!profile?.authenticated) {
      flashStatus('Hãy đăng nhập để kết bạn.');
      return;
    }
    const uname = friendUsername.trim().replace(/^@/, '');
    if (uname.length < 2) return;
    setBusy(true);
    const added = await moatClient.addFriend(uname);
    setBusy(false);
    if (added) {
      setFriends((prev) => (prev.some((f) => f.username === added.username) ? prev : [added, ...prev]));
      setFriendUsername('');
      flashStatus(`Đã thêm bạn @${added.username} 🤝`);
    } else {
      flashStatus(`Không tìm thấy @${uname}`);
    }
  };

  const handleCreateSchedule = async () => {
    if (!profile?.authenticated) {
      flashStatus('Hãy đăng nhập để lưu lịch học định kỳ & nhận nhắc tự động.');
      return;
    }
    const title = schedTitle.trim() || `Học tại ${activeSpaceName.slice(0, 24)}`;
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
      flashStatus(`Đã đặt lịch "${created.title}" lúc ${created.timeHHMM} ⏰`);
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
        '✦ Đã bật thông báo Dreamerize!',
        'Bạn sẽ nhận nhắc lịch học, khi bạn bè vào học hoặc có map 3D mới.',
        `/space/${encodeURIComponent(activeSlug)}`,
      );
      flashStatus('Đã bật thông báo máy tính / điện thoại thành công 🔔');
    } else {
      flashStatus('Trình duyệt chưa cấp quyền thông báo.');
    }
  };

  const handleTogglePref = async (key: 'notifySchedule' | 'notifyFriendJoin' | 'notifyNewMap' | 'emailEnabled') => {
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
    a.download = `dreamerize-my-data-${profile?.username || 'user'}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    flashStatus('Đã tải xuống toàn bộ dữ liệu cá nhân (JSON).');
  };

  const handlePurgeMyData = async () => {
    if (!window.confirm('Xóa toàn bộ lịch sử tập trung, dấu ấn và góc đã lưu? Hành động này không thể hoàn tác.')) {
      return;
    }
    const ok = await moatClient.purgeMyData();
    if (ok) {
      const refreshed = await moatClient.getProfile();
      if (refreshed) setProfile(refreshed);
      flashStatus('Đã xóa sạch dữ liệu cá nhân theo yêu cầu.');
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const spaceUrl = `${origin}/space/${encodeURIComponent(activeSlug)}`;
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

  return (
    <div
      role="dialog"
      aria-label="Hành Trình & Dấu Ấn Dreamerize"
      style={{
        position: 'fixed',
        top: 'max(14px, env(safe-area-inset-top, 14px))',
        right: 'max(14px, env(safe-area-inset-right, 14px))',
        bottom: 'max(14px, env(safe-area-inset-bottom, 14px))',
        width: 'min(430px, calc(100vw - 28px))',
        zIndex: 120,
        display: 'flex',
        flexDirection: 'column',
        borderRadius: '18px',
        background: 'rgba(8, 13, 28, 0.9)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(148, 163, 184, 0.22)',
        boxShadow: '0 24px 64px rgba(0, 0, 0, 0.55)',
        color: '#f8fafc',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '13px 16px',
          borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <Sparkles size={18} color="#fbbf24" />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>Hành Trình & Hệ Sinh Thái</div>
            <div style={{ fontSize: '0.72rem', color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {activeSpaceName}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          style={{
            width: '32px',
            height: '32px',
            borderRadius: '9px',
            border: '1px solid rgba(148, 163, 184, 0.2)',
            background: 'rgba(255,255,255,0.05)',
            color: '#cbd5e1',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <X size={16} />
        </button>
      </div>

      {/* 4 Tabs */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '5px',
          padding: '9px 10px',
          borderBottom: '1px solid rgba(148, 163, 184, 0.12)',
        }}
      >
        {(
          [
            { id: 'profile', label: 'Hồ Sơ', icon: <Flame size={13} /> },
            { id: 'traces', label: `Dấu Ấn`, icon: <Compass size={13} /> },
            { id: 'remix', label: 'Âm & Remix', icon: <Sliders size={13} /> },
            { id: 'squads', label: 'Nhóm & Bạn', icon: <Users size={13} /> },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4px',
              padding: '7px 4px',
              borderRadius: '9px',
              border:
                tab === item.id
                  ? '1px solid rgba(251, 191, 36, 0.55)'
                  : '1px solid rgba(148, 163, 184, 0.14)',
              background:
                tab === item.id ? 'rgba(251, 191, 36, 0.16)' : 'rgba(255, 255, 255, 0.03)',
              color: tab === item.id ? '#fde68a' : '#cbd5e1',
              fontSize: '0.73rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {statusMsg && (
        <div
          style={{
            margin: '10px 14px 0',
            padding: '8px 10px',
            borderRadius: '10px',
            background: 'rgba(16, 185, 129, 0.16)',
            border: '1px solid rgba(52, 211, 153, 0.35)',
            color: '#a7f3d0',
            fontSize: '0.77rem',
          }}
        >
          {statusMsg}
        </div>
      )}

      <div style={{ flex: 1, overflowY: 'auto', padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {tab === 'profile' && (
          <>
            {/* Spirit Rank + Trust Score + Public Profile */}
            <div
              style={{
                padding: '12px',
                borderRadius: '14px',
                background: 'linear-gradient(135deg, rgba(30,41,59,0.72), rgba(15,23,42,0.88))',
                border: '1px solid rgba(251, 191, 36, 0.25)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                <div>
                  <div style={{ fontSize: '0.72rem', color: '#fbbf24', fontWeight: 700 }}>
                    LV.{profile?.spirit.level ?? 1} • {profile?.spirit.titleVi ?? 'Tinh Linh Sơ Khai'}
                  </div>
                  <div style={{ fontSize: '0.96rem', fontWeight: 700, marginTop: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>{profile?.authenticated ? `@${profile.username}` : 'Khách Tham Quan'}</span>
                    {profile?.authenticated && profile.username && onNavigate && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onNavigate(`/@${encodeURIComponent(profile.username!)}`);
                        }}
                        title="Xem Hồ Sơ Công Khai & Thẻ Thành Tích"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          padding: '2px 7px',
                          borderRadius: '999px',
                          border: '1px solid rgba(56, 189, 248, 0.4)',
                          background: 'rgba(56, 189, 248, 0.14)',
                          color: '#7dd3fc',
                          fontSize: '0.66rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        <span>Hồ sơ</span>
                        <ExternalLink size={10} />
                      </button>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '3px 8px',
                      borderRadius: '999px',
                      background: 'rgba(56, 189, 248, 0.15)',
                      color: '#7dd3fc',
                      fontSize: '0.68rem',
                      fontWeight: 600,
                    }}
                  >
                    <Shield size={11} />
                    <span>Uy tín {profile?.trustScore ?? 70}/100</span>
                  </div>
                  <div style={{ fontSize: '0.66rem', color: '#94a3b8' }}>
                    ❄️ {profile?.streakFreezes ?? 1} Streak Freeze
                  </div>
                </div>
              </div>

              <div style={{ marginTop: '8px', height: '6px', borderRadius: '999px', background: 'rgba(148,163,184,0.2)', overflow: 'hidden' }}>
                <div style={{ width: `${xpPct}%`, height: '100%', background: 'linear-gradient(90deg, #fbbf24, #38bdf8)' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.69rem', color: '#94a3b8', marginTop: '4px' }}>
                <span>{profile?.spirit.xp ?? 0} XP</span>
                <span>Mốc tiếp: {profile?.spirit.nextLevelXp ?? 45} XP</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '11px' }}>
                <div style={{ padding: '8px', borderRadius: '10px', background: 'rgba(255,255,255,0.04)', textAlign: 'center' }}>
                  <div style={{ fontSize: '0.96rem', fontWeight: 700, color: '#fde68a' }}>
                    {formatHours(profile?.totalFocusSec ?? 0)}
                  </div>
                  <div style={{ fontSize: '0.67rem', color: '#94a3b8' }}>Giờ tập trung</div>
                </div>
                <div style={{ padding: '8px', borderRadius: '10px', background: 'rgba(255,255,255,0.04)', textAlign: 'center' }}>
                  <div style={{ fontSize: '0.96rem', fontWeight: 700, color: '#fb923c' }}>
                    {profile?.currentStreakDays ?? 0} ngày
                  </div>
                  <div style={{ fontSize: '0.67rem', color: '#94a3b8' }}>Chuỗi hiện tại</div>
                </div>
                <div style={{ padding: '8px', borderRadius: '10px', background: 'rgba(255,255,255,0.04)', textAlign: 'center' }}>
                  <div style={{ fontSize: '0.96rem', fontWeight: 700, color: '#34d399' }}>
                    {profile?.heritagePassportPct ?? 0}%
                  </div>
                  <div style={{ fontSize: '0.67rem', color: '#94a3b8' }}>
                    Hộ chiếu ({profile?.landmarkStampsCount ?? 0} dấu)
                  </div>
                </div>
              </div>
            </div>

            {/* Earned Unlockables */}
            {profile && profile.unlockedRewards.length > 0 && (
              <div
                style={{
                  padding: '11px 12px',
                  borderRadius: '14px',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(148,163,184,0.14)',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: '0.82rem', marginBottom: '7px' }}>
                  🏆 Phần Thưởng Mở Khóa Theo Hành Vi Thực
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  {profile.unlockedRewards.map((rw) => (
                    <div
                      key={rw.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '0.75rem',
                        padding: '5px 8px',
                        borderRadius: '8px',
                        background: rw.unlocked ? 'rgba(52, 211, 153, 0.12)' : 'rgba(15, 23, 42, 0.5)',
                        color: rw.unlocked ? '#a7f3d0' : '#94a3b8',
                      }}
                    >
                      <span>{rw.labelVi}</span>
                      <span style={{ fontSize: '0.67rem' }}>{rw.unlocked ? '✓ Đã mở' : rw.requirementVi}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Environment-to-Flow Smart Recommendation */}
            {profile?.recommendedFlow && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: '12px',
                  background: 'rgba(56, 189, 248, 0.1)',
                  border: '1px solid rgba(56, 189, 248, 0.25)',
                  fontSize: '0.77rem',
                }}
              >
                <div style={{ fontWeight: 700, color: '#7dd3fc', marginBottom: '3px' }}>
                  ✨ Gợi Ý Không Gian Tập Trung Sâu Nhất
                </div>
                <div style={{ color: '#cbd5e1', lineHeight: 1.45 }}>
                  <strong>{profile.recommendedFlow.spaceSlug}</strong> ({profile.recommendedFlow.weather}) đạt tỷ lệ hoàn thành{' '}
                  <strong>{profile.recommendedFlow.completionRatePct}%</strong> (TB {profile.recommendedFlow.avgMinutes}p).
                </div>
                {profile.recommendedFlow.spaceSlug !== activeSlug && (
                  <button
                    type="button"
                    onClick={() => onSwitchSpace(profile.recommendedFlow!.spaceSlug)}
                    style={{
                      marginTop: '6px',
                      padding: '5px 10px',
                      borderRadius: '8px',
                      border: 'none',
                      background: '#38bdf8',
                      color: '#020617',
                      fontWeight: 700,
                      fontSize: '0.73rem',
                      cursor: 'pointer',
                    }}
                  >
                    Bay tới không gian này →
                  </button>
                )}
              </div>
            )}

            {/* My Sanctuary Corner Bookmarks */}
            <div
              style={{
                padding: '12px',
                borderRadius: '14px',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(148,163,184,0.14)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '0.82rem', marginBottom: '8px' }}>
                <Bookmark size={14} color="#fbbf24" />
                <span>Góc Yêu Thích (My Sanctuary Corner)</span>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  value={bookmarkLabel}
                  onChange={(e) => setBookmarkLabel(e.target.value)}
                  placeholder="Tên góc cảnh..."
                  maxLength={48}
                  style={{
                    flex: 1,
                    padding: '7px 10px',
                    borderRadius: '9px',
                    border: '1px solid rgba(148,163,184,0.22)',
                    background: 'rgba(2, 6, 23, 0.6)',
                    color: '#f8fafc',
                    fontSize: '0.78rem',
                  }}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSaveBookmark}
                  style={{
                    padding: '7px 11px',
                    borderRadius: '9px',
                    border: 'none',
                    background: '#fbbf24',
                    color: '#020617',
                    fontWeight: 700,
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                  }}
                >
                  Lưu góc
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '9px' }}>
                {(profile?.bookmarks ?? []).map((bm) => (
                  <div
                    key={bm.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '7px 9px',
                      borderRadius: '10px',
                      background: 'rgba(15, 23, 42, 0.72)',
                      border: '1px solid rgba(148,163,184,0.14)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => onApplyBookmark(bm)}
                      style={{ flex: 1, textAlign: 'left', background: 'transparent', border: 'none', color: '#f8fafc', cursor: 'pointer', padding: 0 }}
                    >
                      <div style={{ fontSize: '0.78rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <MapPin size={12} color="#38bdf8" />
                        <span>{bm.label}</span>
                      </div>
                      <div style={{ fontSize: '0.67rem', color: '#94a3b8' }}>
                        {bm.spaceSlug} • {bm.weather} • {Math.round(bm.timeOfDay)}h
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBookmark(bm.id)}
                      aria-label="Xóa góc"
                      style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Privacy-First Trust Controls */}
            {profile?.authenticated && (
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={handleExportMyData}
                  style={{
                    flex: 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '5px',
                    padding: '7px 8px',
                    borderRadius: '9px',
                    border: '1px solid rgba(148,163,184,0.22)',
                    background: 'rgba(255,255,255,0.03)',
                    color: '#cbd5e1',
                    fontSize: '0.73rem',
                    cursor: 'pointer',
                  }}
                >
                  <Download size={13} />
                  <span>Xuất Dữ Liệu (JSON)</span>
                </button>
                <button
                  type="button"
                  onClick={handlePurgeMyData}
                  style={{
                    padding: '7px 10px',
                    borderRadius: '9px',
                    border: '1px solid rgba(248,113,113,0.35)',
                    background: 'rgba(127,29,29,0.25)',
                    color: '#fca5a5',
                    fontSize: '0.73rem',
                    cursor: 'pointer',
                  }}
                >
                  Xóa dữ liệu
                </button>
              </div>
            )}
          </>
        )}

        {tab === 'traces' && (
          <>
            {/* Top Spatial Hotspots (3D Attention Heatmap) */}
            {hotspots.length > 0 && (
              <div
                style={{
                  padding: '11px 12px',
                  borderRadius: '14px',
                  background: 'rgba(251, 191, 36, 0.08)',
                  border: '1px solid rgba(251, 191, 36, 0.24)',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#fde68a', marginBottom: '7px' }}>
                  🔥 Top Góc Chill & Học Sâu Nhất Tại Map Này
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {hotspots.slice(0, 4).map((hs, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        onTeleportToPosition?.(hs.position);
                        onClose();
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '5px 9px',
                        borderRadius: '999px',
                        border: '1px solid rgba(251, 191, 36, 0.35)',
                        background: 'rgba(2, 6, 23, 0.6)',
                        color: '#fef3c7',
                        fontSize: '0.72rem',
                        cursor: 'pointer',
                      }}
                    >
                      <MapPin size={11} />
                      <span>Góc #{idx + 1} • {Math.max(1, Math.round(hs.dwellSec / 60))}p</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div
              style={{
                padding: '12px',
                borderRadius: '14px',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(148,163,184,0.14)',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '0.82rem', marginBottom: '6px' }}>
                Để Lại Dấu Ấn Bền Vững Trong {activeSpaceName}
              </div>
              <textarea
                value={traceText}
                onChange={(e) => setTraceText(e.target.value)}
                placeholder="Gửi 1 lời chúc, điều ước hoa đăng hoặc mục tiêu học tập..."
                rows={2}
                maxLength={180}
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '8px 10px',
                  borderRadius: '10px',
                  border: '1px solid rgba(148,163,184,0.22)',
                  background: 'rgba(2, 6, 23, 0.6)',
                  color: '#f8fafc',
                  fontSize: '0.8rem',
                  resize: 'none',
                }}
              />
              <button
                type="button"
                disabled={busy || traceText.trim().length < 2}
                onClick={handleLeaveTrace}
                style={{
                  marginTop: '8px',
                  width: '100%',
                  padding: '8px',
                  borderRadius: '10px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #f59e0b, #fbbf24)',
                  color: '#020617',
                  fontWeight: 700,
                  fontSize: '0.79rem',
                  cursor: 'pointer',
                }}
              >
                Thả Dấu Ấn Tại Vị Trí Này (+10 XP)
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {traces.length === 0 ? (
                <div style={{ fontSize: '0.79rem', color: '#94a3b8', textAlign: 'center', padding: '16px 8px' }}>
                  Chưa có dấu ấn nào ở bản đồ này. Hãy là người đầu tiên thắp sáng lời nhắn!
                </div>
              ) : (
                traces.map((tr) => (
                  <div
                    key={tr.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '12px',
                      background: 'rgba(15, 23, 42, 0.72)',
                      border: '1px solid rgba(148,163,184,0.14)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#fbbf24' }}>
                      <span>{TRACE_KIND_LABELS[tr.kind]}</span>
                      <span style={{ color: '#94a3b8' }}>{tr.authorName}</span>
                    </div>
                    <div style={{ fontSize: '0.81rem', color: '#f1f5f9', marginTop: '5px', lineHeight: 1.45 }}>
                      “{tr.message}”
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          onTeleportToPosition?.(tr.position);
                          onClose();
                        }}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#7dd3fc',
                          fontSize: '0.7rem',
                          cursor: 'pointer',
                          padding: 0,
                        }}
                      >
                        Bay tới vị trí này →
                      </button>
                      <button
                        type="button"
                        onClick={() => handleWarmth(tr.id)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '3px 8px',
                          borderRadius: '999px',
                          border: '1px solid rgba(251, 113, 133, 0.35)',
                          background: 'rgba(251, 113, 133, 0.12)',
                          color: '#fda4af',
                          fontSize: '0.71rem',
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
          </>
        )}

        {tab === 'remix' && (
          <>
            {/* Multi-Layer Soundscape Mixer */}
            <div
              style={{
                padding: '12px',
                borderRadius: '14px',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(148,163,184,0.14)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '0.83rem' }}>
                <Music size={14} color="#38bdf8" />
                <span>Soundscape Mixer (Công Thức Âm Thanh Riêng)</span>
              </div>
              {(
                [
                  { key: 'musicVol', label: '🎵 Nhạc nền không gian' },
                  { key: 'rainVol', label: '🌧️ Tiếng mưa rơi' },
                  { key: 'windVol', label: '🍃 Gió thoảng' },
                  { key: 'chimeVol', label: '🎐 Chuông gió' },
                  { key: 'streamVol', label: '💧 Suối chảy' },
                ] as const
              ).map((ch) => (
                <label key={ch.key} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.75rem', color: '#cbd5e1' }}>
                  <span style={{ width: '132px' }}>{ch.label}</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={soundMix[ch.key]}
                    onChange={(e) => {
                      const next = { ...soundMix, [ch.key]: Number(e.target.value) };
                      setSoundMix(next);
                      onApplySoundMix?.(next);
                    }}
                    style={{ flex: 1 }}
                  />
                  <span style={{ width: '32px', textAlign: 'right', fontSize: '0.7rem', color: '#94a3b8' }}>
                    {Math.round(soundMix[ch.key] * 100)}%
                  </span>
                </label>
              ))}
              <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                <input
                  type="text"
                  value={soundLabel}
                  onChange={(e) => setSoundLabel(e.target.value)}
                  placeholder="Tên công thức (VD: Mưa đêm code sâu)..."
                  maxLength={40}
                  style={{
                    flex: 1,
                    padding: '6px 9px',
                    borderRadius: '8px',
                    border: '1px solid rgba(148,163,184,0.22)',
                    background: 'rgba(2, 6, 23, 0.6)',
                    color: '#f8fafc',
                    fontSize: '0.76rem',
                  }}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSaveSoundPreset}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#38bdf8',
                    color: '#020617',
                    fontWeight: 700,
                    fontSize: '0.74rem',
                    cursor: 'pointer',
                  }}
                >
                  Lưu Mix
                </button>
              </div>
              {(profile?.soundPresets ?? []).length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
                  {profile!.soundPresets.map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => handleApplySoundPreset(sp)}
                      style={{
                        padding: '4px 9px',
                        borderRadius: '999px',
                        border: '1px solid rgba(56, 189, 248, 0.35)',
                        background: 'rgba(56, 189, 248, 0.12)',
                        color: '#bae6fd',
                        fontSize: '0.71rem',
                        cursor: 'pointer',
                      }}
                    >
                      🎵 {sp.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* No-Code World Remix UGC */}
            <div
              style={{
                padding: '12px',
                borderRadius: '14px',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(148,163,184,0.14)',
                display: 'flex',
                flexDirection: 'column',
                gap: '7px',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '0.83rem' }}>🎨 Chia Sẻ Phối Cảnh (No-Code World Remix)</div>
              <div style={{ fontSize: '0.73rem', color: '#94a3b8' }}>
                Đóng gói góc nhìn + thời tiết + giờ hiện tại thành 1 link chia sẻ cho cộng đồng.
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  value={remixTitle}
                  onChange={(e) => setRemixTitle(e.target.value)}
                  placeholder="Tên bối cảnh (VD: Đêm mưa Vô Hạn Thành)..."
                  maxLength={56}
                  style={{
                    flex: 1,
                    padding: '7px 9px',
                    borderRadius: '9px',
                    border: '1px solid rgba(148,163,184,0.22)',
                    background: 'rgba(2, 6, 23, 0.6)',
                    color: '#f8fafc',
                    fontSize: '0.77rem',
                  }}
                />
                <button
                  type="button"
                  disabled={busy || remixTitle.trim().length < 2}
                  onClick={handleCreateRemix}
                  style={{
                    padding: '7px 10px',
                    borderRadius: '9px',
                    border: 'none',
                    background: '#fbbf24',
                    color: '#020617',
                    fontWeight: 700,
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                  }}
                >
                  Tạo Link
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '4px' }}>
                {remixes.map((rm) => (
                  <div
                    key={rm.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '8px 10px',
                      borderRadius: '10px',
                      background: 'rgba(15, 23, 42, 0.72)',
                      border: '1px solid rgba(148,163,184,0.14)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onApplyRemix?.(rm);
                        onClose();
                      }}
                      style={{ flex: 1, textAlign: 'left', background: 'transparent', border: 'none', color: '#f8fafc', cursor: 'pointer', padding: 0 }}
                    >
                      <div style={{ fontSize: '0.79rem', fontWeight: 600 }}>{rm.title}</div>
                      <div style={{ fontSize: '0.67rem', color: '#94a3b8' }}>
                        bởi {rm.authorName} • {rm.weather} • {Math.round(rm.timeOfDay)}h • {rm.usesCount} lượt dùng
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
                      style={{ background: 'transparent', border: 'none', color: '#7dd3fc', cursor: 'pointer' }}
                      title="Copy link remix"
                    >
                      {copiedKey === `remix-${rm.slug}` ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'squads' && (
          <>
            {/* Integrated In-App Study Schedule & Free OS / Gmail Notifications */}
            <div
              style={{
                padding: '12px',
                borderRadius: '14px',
                background: 'rgba(251, 191, 36, 0.08)',
                border: '1px solid rgba(251, 191, 36, 0.25)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '0.83rem', color: '#fde68a' }}>
                  <Calendar size={14} />
                  <span>Lịch Học Tích Hợp & Nhắc Tự Động</span>
                </div>
                <button
                  type="button"
                  onClick={handleEnableOsNotifs}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '4px 8px',
                    borderRadius: '999px',
                    border: '1px solid rgba(56, 189, 248, 0.4)',
                    background: osNotifPermission === 'granted' ? 'rgba(52, 211, 153, 0.18)' : 'rgba(56, 189, 248, 0.15)',
                    color: osNotifPermission === 'granted' ? '#a7f3d0' : '#7dd3fc',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Bell size={11} />
                  <span>{osNotifPermission === 'granted' ? 'Đã bật Push' : 'Bật thông báo máy'}</span>
                </button>
              </div>

              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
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
                        padding: '4px 7px',
                        borderRadius: '7px',
                        border: active ? '1px solid #fbbf24' : '1px solid rgba(148,163,184,0.2)',
                        background: active ? 'rgba(251, 191, 36, 0.22)' : 'rgba(2, 6, 23, 0.5)',
                        color: active ? '#fde68a' : '#94a3b8',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  value={schedTitle}
                  onChange={(e) => setSchedTitle(e.target.value)}
                  placeholder="Tên lịch (VD: Ôn IELTS 20h)..."
                  maxLength={60}
                  style={{
                    flex: 1,
                    padding: '6px 9px',
                    borderRadius: '8px',
                    border: '1px solid rgba(148,163,184,0.22)',
                    background: 'rgba(2, 6, 23, 0.6)',
                    color: '#f8fafc',
                    fontSize: '0.76rem',
                  }}
                />
                <input
                  type="time"
                  value={schedTime}
                  onChange={(e) => setSchedTime(e.target.value)}
                  style={{
                    width: '88px',
                    padding: '6px',
                    borderRadius: '8px',
                    border: '1px solid rgba(148,163,184,0.22)',
                    background: 'rgba(2, 6, 23, 0.6)',
                    color: '#f8fafc',
                    fontSize: '0.75rem',
                  }}
                />
                <select
                  value={schedDuration}
                  onChange={(e) => setSchedDuration(Number(e.target.value))}
                  style={{
                    width: '62px',
                    padding: '6px 4px',
                    borderRadius: '8px',
                    border: '1px solid rgba(148,163,184,0.22)',
                    background: 'rgba(2, 6, 23, 0.6)',
                    color: '#f8fafc',
                    fontSize: '0.74rem',
                  }}
                >
                  <option value={25}>25p</option>
                  <option value={45}>45p</option>
                  <option value={60}>60p</option>
                </select>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleCreateSchedule}
                style={{
                  padding: '7px',
                  borderRadius: '9px',
                  border: 'none',
                  background: '#fbbf24',
                  color: '#020617',
                  fontWeight: 700,
                  fontSize: '0.76rem',
                  cursor: 'pointer',
                }}
              >
                + Lưu Lịch Học Ngay Trong App
              </button>

              {schedules.map((sc) => (
                <div
                  key={sc.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '6px',
                    padding: '7px 9px',
                    borderRadius: '10px',
                    background: 'rgba(15, 23, 42, 0.78)',
                    border: '1px solid rgba(148,163,184,0.16)',
                    fontSize: '0.75rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>⏰ {sc.timeHHMM} • {sc.title} ({sc.durationMin}p)</div>
                    <div style={{ fontSize: '0.67rem', color: '#94a3b8' }}>
                      {sc.daysOfWeek.map((d) => DAY_LABELS[d]).join(', ')} • {sc.spaceSlug}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <a
                      href={buildGoogleCalendarUrl(sc.title, `${origin}/space/${encodeURIComponent(sc.spaceSlug)}`, sc.timeHHMM, sc.durationMin)}
                      target="_blank"
                      rel="noreferrer"
                      title="Thêm nhanh vào Google Calendar (không cần tải file)"
                      style={{
                        padding: '3px 7px',
                        borderRadius: '7px',
                        background: 'rgba(56,189,248,0.16)',
                        color: '#7dd3fc',
                        fontSize: '0.67rem',
                        fontWeight: 600,
                        textDecoration: 'none',
                      }}
                    >
                      GCal ↗
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDeleteSchedule(sc.id)}
                      aria-label="Xóa lịch"
                      style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}

              {/* Free Notification Preferences (OS + Gmail) */}
              {notifPrefs && (
                <div style={{ borderTop: '1px solid rgba(148,163,184,0.14)', paddingTop: '7px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <div style={{ fontSize: '0.71rem', fontWeight: 700, color: '#cbd5e1' }}>
                    🔔 Cài Đặt Thông Báo (Máy / Điện thoại & Gmail Free)
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '5px' }}>
                    {(
                      [
                        { k: 'notifySchedule', label: '⏰ Nhắc lịch học' },
                        { k: 'notifyFriendJoin', label: '🤝 Bạn bè vào học' },
                        { k: 'notifyNewMap', label: '✨ Map 3D mới' },
                        { k: 'emailEnabled', label: '📧 Gửi qua Gmail' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.k}
                        type="button"
                        onClick={() => handleTogglePref(opt.k)}
                        style={{
                          padding: '5px 7px',
                          borderRadius: '8px',
                          border: notifPrefs[opt.k] ? '1px solid rgba(52,211,153,0.45)' : '1px solid rgba(148,163,184,0.18)',
                          background: notifPrefs[opt.k] ? 'rgba(52,211,153,0.14)' : 'rgba(2,6,23,0.4)',
                          color: notifPrefs[opt.k] ? '#a7f3d0' : '#94a3b8',
                          fontSize: '0.7rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        {notifPrefs[opt.k] ? '✓ ' : '○ '}
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Recent In-App Notifications */}
              {notifications.length > 0 && (
                <div style={{ borderTop: '1px solid rgba(148,163,184,0.14)', paddingTop: '7px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.71rem', color: '#94a3b8' }}>
                    <span>Thông báo gần đây ({notifications.length})</span>
                    <button
                      type="button"
                      onClick={() => {
                        moatClient.markAllNotificationsRead();
                        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
                      }}
                      style={{ background: 'transparent', border: 'none', color: '#7dd3fc', fontSize: '0.69rem', cursor: 'pointer' }}
                    >
                      Đánh dấu đã đọc
                    </button>
                  </div>
                  {notifications.slice(0, 4).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        if (n.actionUrl && onNavigate) {
                          onClose();
                          onNavigate(n.actionUrl);
                        }
                      }}
                      style={{
                        textAlign: 'left',
                        padding: '6px 8px',
                        borderRadius: '8px',
                        border: n.isRead ? '1px solid rgba(148,163,184,0.12)' : '1px solid rgba(251,191,36,0.35)',
                        background: n.isRead ? 'rgba(15,23,42,0.5)' : 'rgba(251,191,36,0.1)',
                        color: '#f8fafc',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontSize: '0.74rem', fontWeight: 700 }}>{n.title}</div>
                      <div style={{ fontSize: '0.68rem', color: '#cbd5e1', marginTop: '2px' }}>{n.body}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Notion Embed & OBS Study-With-Me */}
            <div
              style={{
                padding: '10px 12px',
                borderRadius: '14px',
                background: 'rgba(56, 189, 248, 0.08)',
                border: '1px solid rgba(56, 189, 248, 0.22)',
                display: 'flex',
                flexDirection: 'column',
                gap: '7px',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '0.8rem', color: '#7dd3fc' }}>
                📺 Nhúng Notion & Chế Độ OBS Study-With-Me
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => copyText('notion', notionIframe)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    padding: '7px 6px',
                    borderRadius: '9px',
                    border: '1px solid rgba(56, 189, 248, 0.35)',
                    background: 'rgba(2, 6, 23, 0.55)',
                    color: '#e0f2fe',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {copiedKey === 'notion' ? <Check size={12} /> : <Copy size={12} />}
                  <span>Copy Notion Embed</span>
                </button>
                <button
                  type="button"
                  onClick={() => copyText('obs', obsUrl)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    padding: '7px 6px',
                    borderRadius: '9px',
                    border: '1px solid rgba(251, 191, 36, 0.35)',
                    background: 'rgba(2, 6, 23, 0.55)',
                    color: '#fef3c7',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {copiedKey === 'obs' ? <Check size={12} /> : <Copy size={12} />}
                  <span>Copy OBS Link</span>
                </button>
              </div>
            </div>

            {/* Friend Graph */}
            <div
              style={{
                padding: '12px',
                borderRadius: '14px',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(148,163,184,0.14)',
                display: 'flex',
                flexDirection: 'column',
                gap: '7px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '0.82rem' }}>
                <UserPlus size={14} color="#34d399" />
                <span>Bạn Đồng Hành ({friends.length})</span>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  value={friendUsername}
                  onChange={(e) => setFriendUsername(e.target.value)}
                  placeholder="Nhập @username để kết bạn..."
                  maxLength={48}
                  style={{
                    flex: 1,
                    padding: '7px 9px',
                    borderRadius: '9px',
                    border: '1px solid rgba(148,163,184,0.22)',
                    background: 'rgba(2, 6, 23, 0.6)',
                    color: '#f8fafc',
                    fontSize: '0.77rem',
                  }}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleAddFriend}
                  style={{
                    padding: '7px 10px',
                    borderRadius: '9px',
                    border: 'none',
                    background: '#34d399',
                    color: '#020617',
                    fontWeight: 700,
                    fontSize: '0.75rem',
                    cursor: 'pointer',
                  }}
                >
                  Thêm
                </button>
              </div>
              {friends.map((fr) => (
                <div
                  key={fr.username}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '7px 9px',
                    borderRadius: '10px',
                    background: 'rgba(15, 23, 42, 0.72)',
                    border: '1px solid rgba(148,163,184,0.14)',
                    fontSize: '0.76rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>@{fr.username} • LV.{fr.spiritLevel}</div>
                    <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                      {formatHours(fr.totalFocusSec)} • 🔥 {fr.currentStreakDays}d
                    </div>
                  </div>
                  {fr.lastSpaceSlug && (
                    <button
                      type="button"
                      onClick={() => {
                        onSwitchSpace(fr.lastSpaceSlug!);
                        onClose();
                      }}
                      style={{
                        padding: '4px 8px',
                        borderRadius: '8px',
                        border: 'none',
                        background: 'rgba(56,189,248,0.2)',
                        color: '#7dd3fc',
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Bay tới map
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Study Squads */}
            <div
              style={{
                padding: '12px',
                borderRadius: '14px',
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(148,163,184,0.14)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>Tạo Nhóm Học Bền Vững (Study Squad)</div>
              <input
                type="text"
                value={squadName}
                onChange={(e) => setSquadName(e.target.value)}
                placeholder="Tên nhóm (VD: CLB Ôn IELTS 8.0)..."
                maxLength={48}
                style={{
                  padding: '7px 10px',
                  borderRadius: '9px',
                  border: '1px solid rgba(148,163,184,0.22)',
                  background: 'rgba(2, 6, 23, 0.6)',
                  color: '#f8fafc',
                  fontSize: '0.77rem',
                }}
              />
              <input
                type="text"
                value={squadDesc}
                onChange={(e) => setSquadDesc(e.target.value)}
                placeholder="Mô tả ngắn / Lịch học chung..."
                maxLength={120}
                style={{
                  padding: '7px 10px',
                  borderRadius: '9px',
                  border: '1px solid rgba(148,163,184,0.22)',
                  background: 'rgba(2, 6, 23, 0.6)',
                  color: '#f8fafc',
                  fontSize: '0.77rem',
                }}
              />
              <button
                type="button"
                disabled={busy || squadName.trim().length < 2}
                onClick={handleCreateSquad}
                style={{
                  padding: '7px',
                  borderRadius: '9px',
                  border: 'none',
                  background: '#fbbf24',
                  color: '#020617',
                  fontWeight: 700,
                  fontSize: '0.77rem',
                  cursor: 'pointer',
                }}
              >
                Lập Nhóm Học (Mục tiêu 100h)
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {squads.map((sq) => {
                const pct = Math.min(100, Math.round((sq.totalFocusSec / (sq.goalHours * 3600)) * 100));
                return (
                  <div
                    key={sq.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '12px',
                      background: 'rgba(15, 23, 42, 0.72)',
                      border: '1px solid rgba(148,163,184,0.14)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <div style={{ fontWeight: 700, fontSize: '0.83rem' }}>{sq.name}</div>
                      {sq.joined ? (
                        <span style={{ fontSize: '0.69rem', color: '#34d399', fontWeight: 700 }}>✓ Đã tham gia</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleJoinSquad(sq.slug)}
                          style={{
                            padding: '4px 9px',
                            borderRadius: '8px',
                            border: 'none',
                            background: '#38bdf8',
                            color: '#020617',
                            fontWeight: 700,
                            fontSize: '0.71rem',
                            cursor: 'pointer',
                          }}
                        >
                          Tham gia
                        </button>
                      )}
                    </div>
                    {sq.description && (
                      <div style={{ fontSize: '0.73rem', color: '#94a3b8', marginTop: '3px' }}>{sq.description}</div>
                    )}
                    <div style={{ marginTop: '7px', height: '5px', borderRadius: '999px', background: 'rgba(148,163,184,0.2)', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: 'linear-gradient(90deg, #34d399, #38bdf8)' }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: '#94a3b8', marginTop: '4px' }}>
                      <span>{sq.memberCount} thành viên • {formatHours(sq.totalFocusSec)} / {sq.goalHours}h</span>
                      <span>{pct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
