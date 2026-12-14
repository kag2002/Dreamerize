import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import type { AdminOverviewPayload } from '../../../server/services/telemetryService';
import type { SpaceEntity } from '../../../shared/types/space';
import { useViewportProfile } from '../../hooks/useViewportProfile';

interface AdminDashboardProps {
  onNavigate: (path: string) => void;
  onOpenLogin: () => void;
}

type AdminTab = 'overview' | 'insights' | 'maps' | 'features' | 'spaces';
type TimeRange = '1h' | '6h' | '24h' | '7d' | '30d';

const BUILTIN_SPACE_SLUGS = new Set([
  'starry-night',
  'cosmic-blackhole',
  'misty-forest',
  'paradise-sanctuary',
  'ghibli-valley',
  'vietnam-heritage',
  'lantern-night',
  'wind-chime-sanctuary',
  'infinity-castle',
  'van-gogh-sunflower',
  'ink-wash-sanctuary',
  'kaleidoscope-sanctuary',
  'celestial-piano-sanctuary',
  'infinity-sea',
  'ceramic-world',
  'mother-of-pearl-world',
  'dong-ho-world',
]);

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function scoreColor(score: number): string {
  if (score >= 70) return '#34d399';
  if (score >= 45) return '#fbbf24';
  return '#fb7185';
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onNavigate, onOpenLogin }) => {
  const { user, logout } = useAuth();
  const { isMobile, isCoarsePointer } = useViewportProfile();
  const isTouch = isMobile || isCoarsePointer;
  const [tab, setTab] = useState<AdminTab>('overview');
  const [range, setRange] = useState<TimeRange>('24h');
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [spaces, setSpaces] = useState<SpaceEntity[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const isAdmin = user?.role === 'creator';
  const abortRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, []);

  const fetchDashboard = useCallback(async () => {
    if (!isAdmin) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 10_000);
    try {
      const [ovRes, spRes] = await Promise.all([
        fetch(`/api/admin/overview?range=${encodeURIComponent(range)}`, {
          credentials: 'same-origin',
          signal: controller.signal,
        }),
        fetch('/api/admin/spaces', {
          credentials: 'same-origin',
          signal: controller.signal,
        }),
      ]);
      if (!ovRes.ok) {
        const errBody = await ovRes.json().catch(() => null);
        throw new Error(errBody?.message || `HTTP ${ovRes.status}`);
      }
      const ovData = await ovRes.json();
      if (!isMountedRef.current || controller.signal.aborted) return;
      setOverview(ovData.overview ?? null);
      if (spRes.ok) {
        const spData = await spRes.json();
        if (isMountedRef.current && !controller.signal.aborted && Array.isArray(spData.spaces)) {
          setSpaces(spData.spaces);
        }
      }
      setError(null);
    } catch (err: any) {
      if (err?.name === 'AbortError' || !isMountedRef.current) return;
      setError(err?.message || 'Không thể tải dữ liệu giám sát.');
    } finally {
      window.clearTimeout(timeoutId);
      if (isMountedRef.current && abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [isAdmin, range]);

  useEffect(() => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchDashboard();
    return () => {
      abortRef.current?.abort();
    };
  }, [isAdmin, fetchDashboard]);

  useEffect(() => {
    if (!isAdmin || !autoRefresh) return;
    const id = window.setInterval(() => {
      if (!document.hidden) {
        fetchDashboard();
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [isAdmin, autoRefresh, fetchDashboard]);

  const handleTogglePublish = async (sp: SpaceEntity) => {
    if (busyAction) return;
    setBusyAction(sp.id);
    try {
      const res = await fetch(`/api/admin/spaces/${encodeURIComponent(sp.id)}/publish`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ isPublished: !sp.isPublished }),
      });
      if (!res.ok && isMountedRef.current) {
        const errBody = await res.json().catch(() => null);
        setError(errBody?.message || `Không thể cập nhật trạng thái (HTTP ${res.status}).`);
      } else if (res.ok) {
        await fetchDashboard();
      }
    } finally {
      if (isMountedRef.current) setBusyAction(null);
    }
  };

  const handleDeleteSpace = async (sp: SpaceEntity) => {
    if (busyAction) return;
    if (!window.confirm(`Xóa không gian "${sp.name}" (${sp.slug})?`)) return;
    setBusyAction(sp.id);
    try {
      const res = await fetch(`/api/admin/spaces/${encodeURIComponent(sp.id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (!res.ok && isMountedRef.current) {
        const errBody = await res.json().catch(() => null);
        setError(errBody?.message || `Không thể xóa không gian (HTTP ${res.status}).`);
      } else if (res.ok) {
        await fetchDashboard();
      }
    } finally {
      if (isMountedRef.current) setBusyAction(null);
    }
  };

  const handleResetAnalytics = async () => {
    if (busyAction) return;
    if (!window.confirm('Xóa toàn bộ sự kiện analytics và bộ đếm lưu lượng tạm thời?')) return;
    setBusyAction('reset');
    try {
      const res = await fetch('/api/admin/analytics/reset', {
        method: 'POST',
        credentials: 'same-origin',
      });
      if (!res.ok && isMountedRef.current) {
        const errBody = await res.json().catch(() => null);
        setError(errBody?.message || `Không thể reset analytics (HTTP ${res.status}).`);
      } else if (res.ok) {
        await fetchDashboard();
      }
    } finally {
      if (isMountedRef.current) setBusyAction(null);
    }
  };

  if (!isAdmin) {
    return (
      <div
        data-testid="admin-access-gate"
        style={{
          minHeight: '100dvh',
          background: 'radial-gradient(circle at 50% 0%, #0f172a 0%, #020617 75%)',
          color: '#f8fafc',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: isMobile ? '1rem' : '2rem',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: '440px',
            width: '100%',
            padding: isMobile ? '1.35rem' : '2rem',
            borderRadius: '18px',
            background: 'rgba(15, 23, 42, 0.9)',
            border: '1px solid rgba(148, 163, 184, 0.2)',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>🔐</div>
          <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.35rem' }}>Khu vực Quản trị Admin</h2>
          <p style={{ margin: '0 0 1.5rem', fontSize: '0.9rem', color: '#94a3b8', lineHeight: 1.5 }}>
            Vui lòng đăng nhập bằng tài khoản <strong>Creator / Admin</strong> để xem bảng giám sát
            tải hệ thống, lưu lượng truy cập và hiệu quả bản đồ / tính năng.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={onOpenLogin}
              style={{
                padding: '0.6rem 1.25rem',
                minHeight: isTouch ? '44px' : undefined,
                borderRadius: '10px',
                border: 'none',
                background: 'linear-gradient(135deg, #38bdf8, #818cf8)',
                color: '#020617',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Đăng nhập Admin
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              style={{
                padding: '0.6rem 1.15rem',
                minHeight: isTouch ? '44px' : undefined,
                borderRadius: '10px',
                border: '1px solid rgba(148, 163, 184, 0.3)',
                background: 'transparent',
                color: '#e2e8f0',
                cursor: 'pointer',
              }}
            >
              Về trang chủ
            </button>
          </div>
        </div>
      </div>
    );
  }

  const healthMeta =
    overview?.healthStatus === 'overloaded'
      ? { label: 'Quá tải', color: '#fb7185', bg: 'rgba(244, 63, 94, 0.16)' }
      : overview?.healthStatus === 'degraded'
        ? { label: 'Cảnh báo tải', color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.16)' }
        : { label: 'Hệ thống ổn định', color: '#34d399', bg: 'rgba(52, 211, 153, 0.16)' };

  const timeline = overview?.traffic.timeline ?? [];
  const maxReqs = Math.max(1, ...timeline.map((t) => t.requests));

  return (
    <div
      data-testid="admin-dashboard"
      style={{
        minHeight: '100dvh',
        background: 'radial-gradient(circle at 20% 0%, #0f172a 0%, #020617 75%)',
        color: '#f8fafc',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'max(3rem, env(safe-area-inset-bottom))',
        overflowX: 'hidden',
      }}
    >
      {/* Top Header */}
      <header
        style={{
          maxWidth: '1240px',
          margin: '0 auto',
          padding: isMobile ? '0.9rem 0.9rem' : '1.25rem 1.75rem',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: isMobile ? '0.75rem' : '1rem',
          borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '0.6rem' : '0.85rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            style={{
              padding: '0.45rem 0.8rem',
              minHeight: isTouch ? '44px' : undefined,
              borderRadius: '10px',
              border: '1px solid rgba(148, 163, 184, 0.25)',
              background: 'rgba(15, 23, 42, 0.7)',
              color: '#e2e8f0',
              fontSize: '0.82rem',
              cursor: 'pointer',
            }}
          >
            ← Trang chủ
          </button>
          <div>
            <h1 style={{ margin: 0, fontSize: isMobile ? '1.05rem' : '1.25rem', fontWeight: 700 }}>
              📊 Dreamerize Admin & Observability
            </h1>
            <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
              Giám sát tải server · Lưu lượng truy cập · Hiệu quả Bản đồ & Tính năng
            </div>
          </div>
          {overview && (
            <span
              style={{
                padding: '0.28rem 0.7rem',
                borderRadius: '999px',
                background: healthMeta.bg,
                color: healthMeta.color,
                border: `1px solid ${healthMeta.color}44`,
                fontSize: '0.75rem',
                fontWeight: 700,
              }}
            >
              ● {healthMeta.label}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <select
            aria-label="Khoảng thời gian thống kê"
            value={range}
            onChange={(e) => setRange(e.target.value as TimeRange)}
            style={{
              padding: '0.42rem 0.65rem',
              minHeight: isTouch ? '44px' : undefined,
              borderRadius: '8px',
              border: '1px solid rgba(148, 163, 184, 0.25)',
              background: '#0f172a',
              color: '#f8fafc',
              fontSize: isTouch ? '16px' : '0.8rem',
            }}
          >
            <option value="1h">1 giờ qua</option>
            <option value="6h">6 giờ qua</option>
            <option value="24h">24 giờ qua</option>
            <option value="7d">7 ngày qua</option>
            <option value="30d">30 ngày qua</option>
          </select>

          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            style={{
              padding: '0.42rem 0.75rem',
              minHeight: isTouch ? '44px' : undefined,
              borderRadius: '8px',
              border: autoRefresh
                ? '1px solid rgba(52, 211, 153, 0.5)'
                : '1px solid rgba(148, 163, 184, 0.25)',
              background: autoRefresh ? 'rgba(52, 211, 153, 0.14)' : 'rgba(15, 23, 42, 0.7)',
              color: autoRefresh ? '#6ee7b7' : '#cbd5e1',
              fontSize: '0.78rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {autoRefresh ? '● Tự động 5s' : '○ Tạm dừng'}
          </button>

          <button
            type="button"
            onClick={() => fetchDashboard()}
            style={{
              padding: '0.42rem 0.75rem',
              minHeight: isTouch ? '44px' : undefined,
              borderRadius: '8px',
              border: '1px solid rgba(56, 189, 248, 0.35)',
              background: 'rgba(56, 189, 248, 0.14)',
              color: '#bae6fd',
              fontSize: '0.78rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            ↻ Làm mới
          </button>

          <button
            type="button"
            onClick={() => logout()}
            style={{
              padding: '0.42rem 0.75rem',
              minHeight: isTouch ? '44px' : undefined,
              borderRadius: '8px',
              border: '1px solid rgba(148, 163, 184, 0.22)',
              background: 'transparent',
              color: '#94a3b8',
              fontSize: '0.78rem',
              cursor: 'pointer',
            }}
          >
            Đăng xuất
          </button>
        </div>
      </header>

      <main style={{ maxWidth: '1240px', margin: '0 auto', padding: isMobile ? '1rem 0.9rem' : '1.5rem 1.75rem' }}>
        {/* Navigation Tabs */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
          {(
            [
              { id: 'overview', label: '⚡ Tải & Lưu lượng' },
              {
                id: 'insights',
                label: `🎯 Cải thiện & Phân tích sâu (${overview?.recommendations.length ?? 0})`,
              },
              { id: 'maps', label: `🗺️ Hiệu quả Bản đồ (${overview?.maps.length ?? 0})` },
              { id: 'features', label: `✨ Hiệu quả Tính năng (${overview?.features.length ?? 0})` },
              { id: 'spaces', label: `🛠️ Quản lý Không gian (${spaces.length})` },
            ] as Array<{ id: AdminTab; label: string }>
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`admin-tab-${item.id}`}
                onClick={() => setTab(item.id)}
                style={{
                  padding: isMobile ? '0.55rem 0.85rem' : '0.55rem 1rem',
                  minHeight: isTouch ? '44px' : undefined,
                  borderRadius: '10px',
                  border: active
                    ? '1px solid rgba(56, 189, 248, 0.65)'
                    : '1px solid rgba(148, 163, 184, 0.18)',
                  background: active ? 'rgba(56, 189, 248, 0.18)' : 'rgba(15, 23, 42, 0.65)',
                  color: active ? '#e0f2fe' : '#94a3b8',
                  fontSize: isMobile ? '0.8rem' : '0.85rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {error && (
          <div
            style={{
              padding: '0.85rem 1rem',
              borderRadius: '12px',
              background: 'rgba(244, 63, 94, 0.14)',
              border: '1px solid rgba(244, 63, 94, 0.35)',
              color: '#fecdd3',
              marginBottom: '1.25rem',
              fontSize: '0.88rem',
            }}
          >
            Lỗi tải dữ liệu: {error}
          </div>
        )}

        {loading && !overview ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
            Đang tải dữ liệu giám sát hệ thống...
          </div>
        ) : null}

        {/* TAB 1: SYSTEM LOAD & TRAFFIC */}
        {overview && tab === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* KPI Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: '0.9rem',
              }}
            >
              {[
                {
                  title: 'Tải CPU & Event Loop',
                  value: `${overview.system.cpuLoadPct}%`,
                  sub: `EL p95: ${overview.system.eventLoopLagP95Ms}ms · ${overview.system.cpuCores} cores · Uptime ${formatUptime(overview.system.uptimeSec)}`,
                  accent: overview.system.cpuLoadPct > 80 ? '#fb7185' : '#38bdf8',
                },
                {
                  title: 'Bộ nhớ Server (RAM)',
                  value: `${overview.system.rssMb} MB`,
                  sub: `Heap ${overview.system.heapUsedMb}/${overview.system.heapTotalMb} MB · OS ${overview.system.systemMemUsedPct}%`,
                  accent: '#a78bfa',
                },
                {
                  title: 'Lưu lượng HTTP',
                  value: `${overview.traffic.totalRequests.toLocaleString()} req`,
                  sub: `Đang xử lý: ${overview.traffic.activeRequests} (Peak ${overview.traffic.peakConcurrentRequests}) · ${overview.traffic.totalBytesOutMb} MB`,
                  accent: '#34d399',
                },
                {
                  title: 'Độ trễ & Tỷ lệ lỗi 5xx',
                  value: `${overview.traffic.p95LatencyMs} ms`,
                  sub: `p50: ${overview.traffic.p50LatencyMs}ms · p99: ${overview.traffic.p99LatencyMs}ms · Lỗi 5xx: ${overview.traffic.errorRatePct}%`,
                  accent: overview.traffic.errorRatePct >= 1 ? '#fb7185' : '#fbbf24',
                },
                {
                  title: 'Realtime WS & Phòng',
                  value: `${overview.realtime.activeWsConnections} WS`,
                  sub: `${overview.realtime.activeRooms} phòng · ${overview.realtime.onlinePlayers} người chơi online`,
                  accent: '#2dd4bf',
                },
                {
                  title: 'Khách truy cập & Phiên',
                  value: `${overview.traffic.uniqueVisitors15m} (15p)`,
                  sub: `24h: ${overview.traffic.uniqueVisitors24h} IP · ${overview.summary.activeSessionsInRange} phiên · ${overview.summary.totalEventsInRange} events`,
                  accent: '#f472b6',
                },
              ].map((card) => (
                <div
                  key={card.title}
                  style={{
                    padding: '1.1rem',
                    borderRadius: '14px',
                    background: 'rgba(15, 23, 42, 0.78)',
                    border: '1px solid rgba(148, 163, 184, 0.16)',
                  }}
                >
                  <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginBottom: '0.4rem' }}>
                    {card.title}
                  </div>
                  <div style={{ fontSize: '1.55rem', fontWeight: 800, color: card.accent }}>
                    {card.value}
                  </div>
                  <div style={{ fontSize: '0.73rem', color: '#cbd5e1', marginTop: '0.35rem' }}>
                    {card.sub}
                  </div>
                </div>
              ))}
            </div>

            {/* 60-Minute Traffic SVG Chart */}
            <div
              style={{
                padding: '1.25rem',
                borderRadius: '14px',
                background: 'rgba(15, 23, 42, 0.78)',
                border: '1px solid rgba(148, 163, 184, 0.16)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  marginBottom: '0.85rem',
                }}
              >
                <div>
                  <h3 style={{ margin: 0, fontSize: '1rem' }}>Lưu lượng truy cập 60 phút gần nhất</h3>
                  <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                    Requests / phút (xanh lam) & Lỗi 5xx/429 (đỏ) · Peak {maxReqs} req/phút
                  </span>
                </div>
                <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                  2xx: <strong style={{ color: '#34d399' }}>{overview.traffic.status2xx}</strong> ·
                  4xx: <strong style={{ color: '#fbbf24' }}>{overview.traffic.status4xx}</strong> ·
                  5xx: <strong style={{ color: '#fb7185' }}>{overview.traffic.status5xx}</strong>
                </div>
              </div>

              <svg
                viewBox="0 0 600 130"
                style={{ width: '100%', height: '140px', display: 'block' }}
                role="img"
                aria-label="Biểu đồ lưu lượng 60 phút"
              >
                <line x1="0" y1="110" x2="600" y2="110" stroke="rgba(148,163,184,0.2)" />
                <line
                  x1="0"
                  y1="55"
                  x2="600"
                  y2="55"
                  stroke="rgba(148,163,184,0.1)"
                  strokeDasharray="4 4"
                />
                {timeline.map((pt, idx) => {
                  const barH = Math.max(pt.requests > 0 ? 3 : 0, (pt.requests / maxReqs) * 98);
                  const errH = pt.errors > 0 ? Math.max(3, (pt.errors / maxReqs) * 98) : 0;
                  const x = idx * 10 + 1;
                  return (
                    <g key={pt.minuteIso}>
                      <title>
                        {new Date(pt.minuteIso).toLocaleTimeString()} - {pt.requests} req, {pt.errors}{' '}
                        err, TB {pt.avgLatencyMs}ms
                      </title>
                      <rect
                        x={x}
                        y={110 - barH}
                        width="7"
                        height={barH}
                        rx="2"
                        fill="#38bdf8"
                        fillOpacity="0.82"
                      />
                      {errH > 0 && (
                        <rect
                          x={x}
                          y={110 - errH}
                          width="7"
                          height={errH}
                          rx="2"
                          fill="#fb7185"
                        />
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Top Endpoints Table */}
            <div
              style={{
                padding: isMobile ? '1rem' : '1.25rem',
                borderRadius: '14px',
                background: 'rgba(15, 23, 42, 0.78)',
                border: '1px solid rgba(148, 163, 184, 0.16)',
                overflowX: 'auto',
                WebkitOverflowScrolling: 'touch',
              }}
            >
              <h3 style={{ margin: '0 0 0.85rem', fontSize: '1rem' }}>
                Top Endpoints theo lưu lượng & độ trễ
              </h3>
              <table
                style={{
                  width: '100%',
                  minWidth: isMobile ? '540px' : undefined,
                  borderCollapse: 'collapse',
                  fontSize: '0.83rem',
                }}
              >
                <thead>
                  <tr style={{ textAlign: 'left', color: '#94a3b8', borderBottom: '1px solid rgba(148,163,184,0.18)' }}>
                    <th style={{ padding: '0.55rem' }}>Endpoint</th>
                    <th style={{ padding: '0.55rem' }}>Requests</th>
                    <th style={{ padding: '0.55rem' }}>Lỗi %</th>
                    <th style={{ padding: '0.55rem' }}>TB (ms)</th>
                    <th style={{ padding: '0.55rem' }}>p95 (ms)</th>
                    <th style={{ padding: '0.55rem' }}>Max (ms)</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.traffic.topEndpoints.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ padding: '1rem', color: '#64748b', textAlign: 'center' }}>
                        Chưa có dữ liệu request.
                      </td>
                    </tr>
                  ) : (
                    overview.traffic.topEndpoints.map((ep) => (
                      <tr key={ep.route} style={{ borderBottom: '1px solid rgba(148,163,184,0.08)' }}>
                        <td style={{ padding: '0.55rem', fontFamily: 'monospace', color: '#e2e8f0' }}>
                          {ep.route}
                        </td>
                        <td style={{ padding: '0.55rem', fontWeight: 700 }}>{ep.count}</td>
                        <td
                          style={{
                            padding: '0.55rem',
                            color: ep.errorRatePct > 2 ? '#fb7185' : '#94a3b8',
                          }}
                        >
                          {ep.errorRatePct}%
                        </td>
                        <td style={{ padding: '0.55rem' }}>{ep.avgLatencyMs}</td>
                        <td style={{ padding: '0.55rem', color: '#fbbf24' }}>{ep.p95LatencyMs}</td>
                        <td style={{ padding: '0.55rem', color: '#94a3b8' }}>{ep.maxLatencyMs}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 1.5: DEEP INSIGHTS, FUNNEL, DEVICES, ERRORS & RECOMMENDATIONS */}
        {overview && tab === 'insights' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {/* Automated Improvement Recommendations */}
            <div
              style={{
                padding: '1.25rem',
                borderRadius: '14px',
                background: 'rgba(15, 23, 42, 0.78)',
                border: '1px solid rgba(148, 163, 184, 0.16)',
              }}
            >
              <div style={{ marginBottom: '0.9rem' }}>
                <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.05rem' }}>
                  🎯 Đề xuất cải thiện tự động ({overview.recommendations.length})
                </h3>
                <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                  Phân tích tự động từ p10 FPS, Draw Calls, thời gian tải p95, lỗi trình duyệt và tỷ lệ rời bỏ trên phễu.
                </span>
              </div>

              {overview.recommendations.length === 0 ? (
                <div
                  style={{
                    padding: '1rem',
                    borderRadius: '10px',
                    background: 'rgba(52, 211, 153, 0.1)',
                    border: '1px solid rgba(52, 211, 153, 0.28)',
                    color: '#6ee7b7',
                    fontSize: '0.86rem',
                  }}
                >
                  ✅ Chưa phát hiện điểm nghẽn nghiêm trọng nào trong khoảng thời gian đã chọn. Tiếp tục thu thập thêm phiên thực tế!
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                  {overview.recommendations.map((rec) => {
                    const sev =
                      rec.severity === 'high'
                        ? { label: 'ƯU TIÊN CAO', color: '#fb7185', bg: 'rgba(244, 63, 94, 0.14)' }
                        : rec.severity === 'medium'
                          ? { label: 'TRUNG BÌNH', color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.14)' }
                          : { label: 'GỢI Ý', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.14)' };
                    return (
                      <div
                        key={rec.id}
                        style={{
                          padding: '0.9rem 1rem',
                          borderRadius: '12px',
                          background: 'rgba(2, 6, 23, 0.55)',
                          border: `1px solid ${sev.color}44`,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.35rem',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <span
                              style={{
                                padding: '0.18rem 0.5rem',
                                borderRadius: '999px',
                                fontSize: '0.68rem',
                                fontWeight: 800,
                                background: sev.bg,
                                color: sev.color,
                              }}
                            >
                              {sev.label}
                            </span>
                            <strong style={{ fontSize: '0.9rem', color: '#f8fafc' }}>{rec.title}</strong>
                          </div>
                          <span
                            style={{
                              fontFamily: 'monospace',
                              fontSize: '0.76rem',
                              color: sev.color,
                              background: 'rgba(15, 23, 42, 0.9)',
                              padding: '0.2rem 0.55rem',
                              borderRadius: '6px',
                            }}
                          >
                            {rec.metric}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.82rem', color: '#cbd5e1', lineHeight: 1.5 }}>
                          {rec.detail}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Funnel + Crash-Free & Stability Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
                gap: '1.1rem',
              }}
            >
              {/* Conversion Funnel */}
              <div
                style={{
                  padding: isMobile ? '1rem' : '1.25rem',
                  borderRadius: '14px',
                  background: 'rgba(15, 23, 42, 0.78)',
                  border: '1px solid rgba(148, 163, 184, 0.16)',
                }}
              >
                <h3 style={{ margin: '0 0 0.3rem', fontSize: '1rem' }}>
                  🔻 Phễu hành trình người dùng (Conversion Funnel)
                </h3>
                <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginBottom: '1rem' }}>
                  Tỷ lệ chuyển đổi qua từng bước để biết người dùng rơi rụng ở đâu.
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                  {overview.funnel.map((step, idx) => (
                    <div key={step.step}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '0.25rem 0.5rem',
                          fontSize: '0.8rem',
                          marginBottom: '0.25rem',
                        }}
                      >
                        <span style={{ color: '#e2e8f0', fontWeight: 600 }}>
                          {idx + 1}. {step.label}
                        </span>
                        <span style={{ color: '#94a3b8' }}>
                          <strong style={{ color: '#38bdf8' }}>{step.sessions}</strong> phiên ·{' '}
                          {step.conversionFromStartPct}% tổng
                          {idx > 0 ? ` (${step.conversionFromPrevPct}% từ bước trước)` : ''}
                        </span>
                      </div>
                      <div
                        style={{
                          height: '9px',
                          borderRadius: '999px',
                          background: 'rgba(148, 163, 184, 0.14)',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.max(step.sessions > 0 ? 4 : 0, step.conversionFromStartPct)}%`,
                            height: '100%',
                            borderRadius: '999px',
                            background: 'linear-gradient(90deg, #38bdf8, #818cf8)',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Client Stability & Runtime Errors */}
              <div
                style={{
                  padding: '1.25rem',
                  borderRadius: '14px',
                  background: 'rgba(15, 23, 42, 0.78)',
                  border: '1px solid rgba(148, 163, 184, 0.16)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1rem' }}>🛡️ Độ ổn định Client & Lỗi WebGL/JS</h3>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                      {overview.clientErrors.totalErrors} lỗi · {overview.clientErrors.affectedSessions} phiên bị ảnh hưởng
                    </div>
                  </div>
                  <div
                    style={{
                      fontSize: '1.35rem',
                      fontWeight: 800,
                      color:
                        overview.clientErrors.crashFreeSessionRatePct >= 98
                          ? '#34d399'
                          : overview.clientErrors.crashFreeSessionRatePct >= 90
                            ? '#fbbf24'
                            : '#fb7185',
                    }}
                  >
                    {overview.clientErrors.crashFreeSessionRatePct}%
                    <div style={{ fontSize: '0.68rem', fontWeight: 500, color: '#94a3b8', textAlign: 'right' }}>
                      Crash-free
                    </div>
                  </div>
                </div>

                {overview.clientErrors.topErrors.length === 0 ? (
                  <div style={{ padding: '1rem 0', fontSize: '0.83rem', color: '#6ee7b7' }}>
                    Không có lỗi JS hoặc WebGL context lost nào được ghi nhận.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '220px', overflowY: 'auto' }}>
                    {overview.clientErrors.topErrors.map((er, i) => (
                      <div
                        key={`${er.kind}-${i}`}
                        style={{
                          padding: '0.55rem 0.7rem',
                          borderRadius: '8px',
                          background: 'rgba(244, 63, 94, 0.08)',
                          border: '1px solid rgba(244, 63, 94, 0.22)',
                          fontSize: '0.78rem',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#fda4af', fontWeight: 700 }}>
                          <span>{er.kind}</span>
                          <span>×{er.count}{er.affectedSpace ? ` · ${er.affectedSpace}` : ''}</span>
                        </div>
                        <div style={{ color: '#e2e8f0', fontFamily: 'monospace', marginTop: '0.2rem', wordBreak: 'break-word' }}>
                          {er.message}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Devices / GPU + Map Transitions Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
                gap: '1.1rem',
              }}
            >
              {/* Devices & GPU Profile */}
              <div
                style={{
                  padding: isMobile ? '1rem' : '1.25rem',
                  borderRadius: '14px',
                  background: 'rgba(15, 23, 42, 0.78)',
                  border: '1px solid rgba(148, 163, 184, 0.16)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.8rem' }}>
                  <h3 style={{ margin: 0, fontSize: '1rem' }}>💻 Thiết bị, GPU & Chất lượng WebGL</h3>
                  <span style={{ fontSize: '0.76rem', color: '#38bdf8', fontWeight: 600 }}>
                    WebGPU: {overview.devices.webgpuSupportPct}%
                  </span>
                </div>

                {overview.devices.breakdown.length === 0 ? (
                  <div style={{ fontSize: '0.83rem', color: '#64748b' }}>
                    Chưa có hồ sơ thiết bị trong khoảng thời gian đã chọn.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                      {overview.devices.breakdown.map((d) => (
                        <div
                          key={d.deviceType}
                          style={{
                            flex: '1 1 100px',
                            padding: '0.65rem 0.75rem',
                            borderRadius: '10px',
                            background: 'rgba(2, 6, 23, 0.55)',
                            border: '1px solid rgba(148, 163, 184, 0.14)',
                          }}
                        >
                          <div style={{ fontSize: '0.73rem', color: '#94a3b8', textTransform: 'uppercase' }}>
                            {d.deviceType}
                          </div>
                          <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#e0f2fe' }}>
                            {d.sharePct}% <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>({d.sessions})</span>
                          </div>
                          <div style={{ fontSize: '0.74rem', color: d.avgFps > 0 && d.avgFps < 35 ? '#fb7185' : '#34d399' }}>
                            {d.avgFps > 0 ? `TB ${d.avgFps} fps` : 'Chưa có mẫu FPS'}
                          </div>
                        </div>
                      ))}
                    </div>

                    {overview.devices.topGpus.length > 0 && (
                      <div>
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginBottom: '0.35rem' }}>
                          Top GPU của người dùng:
                        </div>
                        {overview.devices.topGpus.map((g) => (
                          <div
                            key={g.gpu}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: '0.76rem',
                              padding: '0.25rem 0',
                              borderBottom: '1px solid rgba(148,163,184,0.08)',
                            }}
                          >
                            <span style={{ color: '#cbd5e1', fontFamily: 'monospace' }}>{g.gpu}</span>
                            <strong style={{ color: '#bae6fd' }}>{g.sessions}</strong>
                          </div>
                        ))}
                      </div>
                    )}

                    {overview.devices.qualityTiers.length > 0 && (
                      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                        {overview.devices.qualityTiers.map((q) => (
                          <span
                            key={q.tier}
                            style={{
                              padding: '0.2rem 0.55rem',
                              borderRadius: '999px',
                              background: 'rgba(129, 140, 248, 0.16)',
                              color: '#c7d2fe',
                              fontSize: '0.73rem',
                            }}
                          >
                            Quality {q.tier}: {q.samples} mẫu
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Map-to-Map Navigation Flows */}
              <div
                style={{
                  padding: '1.25rem',
                  borderRadius: '14px',
                  background: 'rgba(15, 23, 42, 0.78)',
                  border: '1px solid rgba(148, 163, 184, 0.16)',
                }}
              >
                <h3 style={{ margin: '0 0 0.3rem', fontSize: '1rem' }}>
                  🔀 Luồng chuyển đổi giữa các Bản đồ
                </h3>
                <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginBottom: '0.85rem' }}>
                  Cho biết người dùng thường rời map nào để sang map nào.
                </div>
                {overview.transitions.length === 0 ? (
                  <div style={{ fontSize: '0.83rem', color: '#64748b' }}>
                    Chưa có lượt chuyển đổi map trong khoảng thời gian đã chọn.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {overview.transitions.map((tr) => (
                      <div
                        key={`${tr.fromSlug}->${tr.toSlug}`}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '0.45rem 0.7rem',
                          borderRadius: '8px',
                          background: 'rgba(2, 6, 23, 0.5)',
                          fontSize: '0.8rem',
                        }}
                      >
                        <span style={{ color: '#e2e8f0' }}>
                          <strong style={{ color: '#fbbf24' }}>{tr.fromSlug}</strong> →{' '}
                          <strong style={{ color: '#34d399' }}>{tr.toSlug}</strong>
                        </span>
                        <span style={{ fontWeight: 700, color: '#38bdf8' }}>{tr.count} lượt</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MAP EFFECTIVENESS */}
        {overview && tab === 'maps' && (
          <div
            style={{
              padding: '1.25rem',
              borderRadius: '14px',
              background: 'rgba(15, 23, 42, 0.78)',
              border: '1px solid rgba(148, 163, 184, 0.16)',
              overflowX: 'auto',
            }}
          >
            <div style={{ marginBottom: '1rem' }}>
              <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.05rem' }}>
                Đo độ hiệu quả từng Bản đồ (Map Effectiveness)
              </h3>
              <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                Điểm hiệu quả (0–100) tổng hợp từ: Thời gian ở lại (35%) · Tương tác tính năng (25%) ·
                Độ mượt FPS (25%) · Tốc độ tải (15%) − Tỷ lệ thoát nhanh.
              </span>
            </div>
            <table
              style={{
                width: '100%',
                minWidth: isMobile ? '780px' : undefined,
                borderCollapse: 'collapse',
                fontSize: '0.84rem',
              }}
            >
              <thead>
                <tr style={{ textAlign: 'left', color: '#94a3b8', borderBottom: '1px solid rgba(148,163,184,0.18)' }}>
                  <th style={{ padding: '0.6rem' }}>Bản đồ</th>
                  <th style={{ padding: '0.6rem' }}>Lượt vào</th>
                  <th style={{ padding: '0.6rem' }}>Phiên</th>
                  <th style={{ padding: '0.6rem' }}>Ở lại TB</th>
                  <th style={{ padding: '0.6rem' }}>Tải TB / p95</th>
                  <th style={{ padding: '0.6rem' }}>FPS TB / p10</th>
                  <th style={{ padding: '0.6rem' }}>Draw / Tris</th>
                  <th style={{ padding: '0.6rem' }}>Thoát &lt;15s</th>
                  <th style={{ padding: '0.6rem' }}>Điểm hiệu quả</th>
                  <th style={{ padding: '0.6rem' }}>Nhận định</th>
                </tr>
              </thead>
              <tbody>
                {overview.maps.length === 0 ? (
                  <tr>
                    <td colSpan={10} style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                      Chưa có sự kiện bản đồ trong khoảng thời gian đã chọn. Hãy mở một map để hệ thống bắt đầu ghi nhận!
                    </td>
                  </tr>
                ) : (
                  overview.maps.map((m) => (
                    <tr key={m.spaceSlug} style={{ borderBottom: '1px solid rgba(148,163,184,0.08)' }}>
                      <td style={{ padding: '0.6rem', fontWeight: 700, color: '#e0f2fe' }}>
                        {m.spaceSlug}
                      </td>
                      <td style={{ padding: '0.6rem' }}>{m.views}</td>
                      <td style={{ padding: '0.6rem' }}>{m.uniqueSessions}</td>
                      <td style={{ padding: '0.6rem' }}>{m.avgDwellSec}s</td>
                      <td style={{ padding: '0.6rem' }}>
                        {m.avgLoadMs > 0 ? (
                          <span>
                            {m.avgLoadMs}ms{' '}
                            <span style={{ color: m.p95LoadMs > 3000 ? '#fb7185' : '#94a3b8', fontSize: '0.75rem' }}>
                              (p95 {m.p95LoadMs}ms)
                            </span>
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td style={{ padding: '0.6rem', color: m.avgFps > 0 && m.avgFps < 35 ? '#fb7185' : '#34d399' }}>
                        {m.avgFps > 0 ? (
                          <span>
                            {m.avgFps}{' '}
                            {m.p10Fps > 0 && (
                              <span style={{ color: m.p10Fps < 28 ? '#fb7185' : '#94a3b8', fontSize: '0.75rem' }}>
                                (p10 {m.p10Fps})
                              </span>
                            )}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td style={{ padding: '0.6rem', fontSize: '0.78rem', color: m.avgDrawCalls > 250 ? '#fbbf24' : '#cbd5e1' }}>
                        {m.avgDrawCalls > 0 ? `${m.avgDrawCalls} dc` : '-'}
                        {m.avgTrianglesK > 0 ? ` · ${m.avgTrianglesK}K` : ''}
                      </td>
                      <td style={{ padding: '0.6rem' }}>{m.bounceRatePct}%</td>
                      <td style={{ padding: '0.6rem', minWidth: '130px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <div
                            style={{
                              flex: 1,
                              height: '7px',
                              borderRadius: '999px',
                              background: 'rgba(148,163,184,0.18)',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${m.effectivenessScore}%`,
                                height: '100%',
                                background: scoreColor(m.effectivenessScore),
                              }}
                            />
                          </div>
                          <strong style={{ color: scoreColor(m.effectivenessScore) }}>
                            {m.effectivenessScore}
                          </strong>
                        </div>
                      </td>
                      <td style={{ padding: '0.6rem', fontSize: '0.78rem', color: '#cbd5e1' }}>
                        {m.insight}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 3: FEATURE EFFECTIVENESS */}
        {overview && tab === 'features' && (
          <div
            style={{
              padding: '1.25rem',
              borderRadius: '14px',
              background: 'rgba(15, 23, 42, 0.78)',
              border: '1px solid rgba(148, 163, 184, 0.16)',
              overflowX: 'auto',
            }}
          >
            <div style={{ marginBottom: '1rem' }}>
              <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.05rem' }}>
                Đo độ hiệu quả Tính năng (Feature Adoption & Stickiness)
              </h3>
              <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                Điểm hiệu quả (0–100) tính theo Tỷ lệ tiếp cận phiên (60%) và Tần suất dùng lặp lại
                trên mỗi phiên (40%).
              </span>
            </div>
            <table
              style={{
                width: '100%',
                minWidth: isMobile ? '780px' : undefined,
                borderCollapse: 'collapse',
                fontSize: '0.84rem',
              }}
            >
              <thead>
                <tr style={{ textAlign: 'left', color: '#94a3b8', borderBottom: '1px solid rgba(148,163,184,0.18)' }}>
                  <th style={{ padding: '0.6rem' }}>Tính năng</th>
                  <th style={{ padding: '0.6rem' }}>Tổng lượt dùng</th>
                  <th style={{ padding: '0.6rem' }}>Phiên sử dụng</th>
                  <th style={{ padding: '0.6rem' }}>Tỷ lệ tiếp cận</th>
                  <th style={{ padding: '0.6rem' }}>Lặp lại / phiên</th>
                  <th style={{ padding: '0.6rem' }}>Map phổ biến nhất</th>
                  <th style={{ padding: '0.6rem' }}>Điểm hiệu quả</th>
                </tr>
              </thead>
              <tbody>
                {overview.features.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                      Chưa ghi nhận lượt sử dụng tính năng trong khoảng thời gian đã chọn.
                    </td>
                  </tr>
                ) : (
                  overview.features.map((f) => (
                    <tr key={f.featureName} style={{ borderBottom: '1px solid rgba(148,163,184,0.08)' }}>
                      <td style={{ padding: '0.6rem', fontFamily: 'monospace', color: '#bae6fd' }}>
                        {f.featureName}
                      </td>
                      <td style={{ padding: '0.6rem', fontWeight: 700 }}>{f.uses}</td>
                      <td style={{ padding: '0.6rem' }}>{f.uniqueSessions}</td>
                      <td style={{ padding: '0.6rem' }}>{f.adoptionRatePct}%</td>
                      <td style={{ padding: '0.6rem' }}>{f.repeatRatio}×</td>
                      <td style={{ padding: '0.6rem', color: '#cbd5e1' }}>
                        {f.topSpaceSlug || '-'}
                      </td>
                      <td style={{ padding: '0.6rem', minWidth: '130px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <div
                            style={{
                              flex: 1,
                              height: '7px',
                              borderRadius: '999px',
                              background: 'rgba(148,163,184,0.18)',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${f.effectivenessScore}%`,
                                height: '100%',
                                background: scoreColor(f.effectivenessScore),
                              }}
                            />
                          </div>
                          <strong style={{ color: scoreColor(f.effectivenessScore) }}>
                            {f.effectivenessScore}
                          </strong>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 4: SPACE MANAGEMENT & CONTROLS */}
        {tab === 'spaces' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div
              style={{
                padding: '1.25rem',
                borderRadius: '14px',
                background: 'rgba(15, 23, 42, 0.78)',
                border: '1px solid rgba(148, 163, 184, 0.16)',
                overflowX: 'auto',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '1rem',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                }}
              >
                <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
                  Danh sách Không gian 3D ({spaces.length})
                </h3>
                <button
                  type="button"
                  disabled={busyAction === 'reset'}
                  onClick={handleResetAnalytics}
                  style={{
                    padding: '0.45rem 0.85rem',
                    minHeight: isTouch ? '44px' : undefined,
                    borderRadius: '8px',
                    border: '1px solid rgba(244, 63, 94, 0.45)',
                    background: 'rgba(244, 63, 94, 0.12)',
                    color: '#fda4af',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  🧹 Reset dữ liệu đo
                </button>
              </div>

              <table
              style={{
                width: '100%',
                minWidth: isMobile ? '780px' : undefined,
                borderCollapse: 'collapse',
                fontSize: '0.84rem',
              }}
            >
                <thead>
                  <tr style={{ textAlign: 'left', color: '#94a3b8', borderBottom: '1px solid rgba(148,163,184,0.18)' }}>
                    <th style={{ padding: '0.6rem' }}>Tên không gian</th>
                    <th style={{ padding: '0.6rem' }}>Slug</th>
                    <th style={{ padding: '0.6rem' }}>Trạng thái</th>
                    <th style={{ padding: '0.6rem' }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {spaces.map((sp) => {
                    const isBuiltIn = BUILTIN_SPACE_SLUGS.has(sp.slug);
                    return (
                      <tr key={sp.id} style={{ borderBottom: '1px solid rgba(148,163,184,0.08)' }}>
                        <td style={{ padding: '0.6rem', fontWeight: 600 }}>{sp.name}</td>
                        <td style={{ padding: '0.6rem', fontFamily: 'monospace', color: '#94a3b8' }}>
                          {sp.slug}
                        </td>
                        <td style={{ padding: '0.6rem' }}>
                          <span
                            style={{
                              padding: '0.2rem 0.55rem',
                              borderRadius: '999px',
                              fontSize: '0.73rem',
                              fontWeight: 700,
                              background: sp.isPublished
                                ? 'rgba(52, 211, 153, 0.16)'
                                : 'rgba(148, 163, 184, 0.18)',
                              color: sp.isPublished ? '#6ee7b7' : '#cbd5e1',
                            }}
                          >
                            {sp.isPublished ? 'Đang hiển thị' : 'Đang ẩn'}
                          </span>
                        </td>
                        <td style={{ padding: '0.6rem', display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => onNavigate(`/space/${sp.slug}`)}
                            style={{
                              padding: '0.32rem 0.65rem',
                              minHeight: isTouch ? '40px' : undefined,
                              borderRadius: '7px',
                              border: '1px solid rgba(56, 189, 248, 0.35)',
                              background: 'rgba(56, 189, 248, 0.12)',
                              color: '#bae6fd',
                              fontSize: '0.76rem',
                              cursor: 'pointer',
                            }}
                          >
                            Mở map
                          </button>
                          <button
                            type="button"
                            disabled={busyAction === sp.id}
                            onClick={() => handleTogglePublish(sp)}
                            style={{
                              padding: '0.32rem 0.65rem',
                              minHeight: isTouch ? '40px' : undefined,
                              borderRadius: '7px',
                              border: '1px solid rgba(251, 191, 36, 0.35)',
                              background: 'rgba(251, 191, 36, 0.12)',
                              color: '#fde68a',
                              fontSize: '0.76rem',
                              cursor: 'pointer',
                            }}
                          >
                            {sp.isPublished ? 'Ẩn map' : 'Hiển thị'}
                          </button>
                          {!isBuiltIn && (
                            <button
                              type="button"
                              disabled={busyAction === sp.id}
                              onClick={() => handleDeleteSpace(sp)}
                              style={{
                                padding: '0.32rem 0.65rem',
                                minHeight: isTouch ? '40px' : undefined,
                                borderRadius: '7px',
                                border: '1px solid rgba(244, 63, 94, 0.4)',
                                background: 'rgba(244, 63, 94, 0.12)',
                                color: '#fda4af',
                                fontSize: '0.76rem',
                                cursor: 'pointer',
                              }}
                            >
                              Xóa
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
