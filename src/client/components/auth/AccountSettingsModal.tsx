import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLocale } from '../../context/LocaleContext';
import { useViewportProfile } from '../../hooks/useViewportProfile';

interface AccountSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenProgression?: () => void;
}

type SettingsTab = 'profile' | 'security' | 'data';

interface AccountProfile {
  id: string;
  username: string;
  email: string;
  role: 'creator' | 'visitor';
  displayName: string;
  bio: string;
  avatarUrl: string;
  createdAt: string;
}

export const AccountSettingsModal: React.FC<AccountSettingsModalProps> = ({
  isOpen,
  onClose,
  onOpenProgression,
}) => {
  const { user, logout, refreshSession } = useAuth();
  const { t } = useLocale();
  const { isMobile, isCoarsePointer } = useViewportProfile();
  const isTouch = isMobile || isCoarsePointer;

  const [tab, setTab] = useState<SettingsTab>('profile');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [account, setAccount] = useState<AccountProfile | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmUsername, setConfirmUsername] = useState('');

  useEffect(() => {
    if (!isOpen || !user) return;
    let cancelled = false;
    setLoading(true);
    setFeedback(null);
    fetch('/api/auth/account', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.account) return;
        const acc = data.account as AccountProfile;
        setAccount(acc);
        setDisplayName(acc.displayName || '');
        setBio(acc.bio || '');
        setAvatarUrl(acc.avatarUrl || '');
      })
      .catch(() => {
        if (!cancelled) {
          setFeedback({ kind: 'err', text: t('Failed to load account info', 'Không tải được thông tin tài khoản') });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, user, onClose, t]);

  if (!isOpen || !user) return null;

  const inputStyle: React.CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    padding: isTouch ? '0.68rem 0.85rem' : '0.6rem 0.8rem',
    minHeight: isTouch ? '44px' : undefined,
    borderRadius: '10px',
    border: '1px solid rgba(148, 163, 184, 0.24)',
    background: 'rgba(15, 23, 42, 0.85)',
    color: '#f8fafc',
    fontSize: isTouch ? '16px' : '0.9rem',
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/auth/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          displayName: displayName.trim(),
          bio: bio.trim(),
          avatarUrl: avatarUrl.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ kind: 'err', text: data?.message || t('Could not save profile', 'Không lưu được hồ sơ') });
        return;
      }
      if (data.account) setAccount(data.account);
      setFeedback({ kind: 'ok', text: t('Profile updated', 'Đã cập nhật hồ sơ cá nhân') });
    } catch {
      setFeedback({ kind: 'err', text: t('Network error', 'Lỗi kết nối mạng') });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ kind: 'err', text: data?.message || t('Password update failed', 'Đổi mật khẩu thất bại') });
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setFeedback({ kind: 'ok', text: t('Password changed successfully', 'Đã đổi mật khẩu thành công') });
    } catch {
      setFeedback({ kind: 'err', text: t('Network error', 'Lỗi kết nối mạng') });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/auth/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ confirmUsername: confirmUsername.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ kind: 'err', text: data?.message || t('Could not delete account', 'Không xóa được tài khoản') });
        return;
      }
      await logout();
      await refreshSession();
      onClose();
    } catch {
      setFeedback({ kind: 'err', text: t('Network error', 'Lỗi kết nối mạng') });
    } finally {
      setSaving(false);
    }
  };

  const tabBtnStyle = (active: boolean): React.CSSProperties => ({
    flex: 1,
    padding: '0.52rem 0.65rem',
    borderRadius: '9px',
    border: active ? '1px solid rgba(251, 191, 36, 0.45)' : '1px solid transparent',
    background: active ? 'rgba(251, 191, 36, 0.14)' : 'transparent',
    color: active ? '#fde68a' : '#94a3b8',
    fontSize: '0.82rem',
    fontWeight: active ? 600 : 500,
    cursor: 'pointer',
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Account Settings', 'Cài đặt tài khoản')}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 110,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(4, 7, 17, 0.78)',
        backdropFilter: 'blur(12px)',
        padding: '0.75rem',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '480px',
          maxHeight: '90dvh',
          overflowY: 'auto',
          background: 'linear-gradient(145deg, rgba(15, 23, 42, 0.97), rgba(8, 13, 26, 0.99))',
          border: '1px solid rgba(148, 163, 184, 0.2)',
          borderRadius: '18px',
          padding: isMobile ? '1.15rem' : '1.6rem',
          color: '#f8fafc',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.65)',
          boxSizing: 'border-box',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 600 }}>
              {t('Account & Profile', 'Hồ sơ & Cài đặt')}
            </h2>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: '#94a3b8' }}>
              @{user.username} · {account?.email || user.email || ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close', 'Đóng')}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              fontSize: '1.35rem',
              cursor: 'pointer',
              padding: '0.25rem 0.5rem',
            }}
          >
            ×
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            gap: '0.35rem',
            padding: '0.25rem',
            borderRadius: '11px',
            background: 'rgba(15, 23, 42, 0.7)',
            border: '1px solid rgba(148, 163, 184, 0.14)',
            marginBottom: '1rem',
          }}
        >
          <button type="button" style={tabBtnStyle(tab === 'profile')} onClick={() => { setTab('profile'); setFeedback(null); }}>
            {t('Profile', 'Hồ sơ')}
          </button>
          <button type="button" style={tabBtnStyle(tab === 'security')} onClick={() => { setTab('security'); setFeedback(null); }}>
            {t('Security', 'Bảo mật')}
          </button>
          <button type="button" style={tabBtnStyle(tab === 'data')} onClick={() => { setTab('data'); setFeedback(null); }}>
            {t('Data', 'Dữ liệu')}
          </button>
        </div>

        {feedback && (
          <div
            role="alert"
            style={{
              marginBottom: '0.9rem',
              padding: '0.6rem 0.8rem',
              borderRadius: '10px',
              fontSize: '0.84rem',
              background: feedback.kind === 'ok' ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.15)',
              border: feedback.kind === 'ok' ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid rgba(239, 68, 68, 0.4)',
              color: feedback.kind === 'ok' ? '#6ee7b7' : '#fca5a5',
            }}
          >
            {feedback.text}
          </div>
        )}

        {loading ? (
          <div style={{ padding: '2rem 0', textAlign: 'center', color: '#94a3b8', fontSize: '0.9rem' }}>
            {t('Loading account...', 'Đang tải thông tin...')}
          </div>
        ) : tab === 'profile' ? (
          <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '0.3rem' }}>
                {t('Display Name', 'Tên hiển thị')}
              </label>
              <input
                type="text"
                maxLength={50}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={user.username}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '0.3rem' }}>
                {t('Bio', 'Giới thiệu ngắn')}
              </label>
              <textarea
                rows={3}
                maxLength={240}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder={t('A few words about you...', 'Đôi dòng giới thiệu về bạn...')}
                style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '0.3rem' }}>
                {t('Avatar URL', 'Đường dẫn ảnh đại diện')}
              </label>
              <input
                type="text"
                maxLength={500}
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://... or /assets/..."
                style={inputStyle}
              />
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
              <button
                type="submit"
                disabled={saving}
                style={{
                  flex: 1,
                  padding: '0.68rem 1rem',
                  borderRadius: '10px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #fbbf24, #f59e0b)',
                  color: '#0f172a',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  cursor: saving ? 'wait' : 'pointer',
                }}
              >
                {t('Save Profile', 'Lưu hồ sơ')}
              </button>
              {onOpenProgression && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenProgression();
                  }}
                  style={{
                    padding: '0.68rem 0.9rem',
                    borderRadius: '10px',
                    border: '1px solid rgba(148, 163, 184, 0.25)',
                    background: 'rgba(15, 23, 42, 0.75)',
                    color: '#e2e8f0',
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                  }}
                >
                  {t('Rank & Achievements', 'Thành tích & Rank')}
                </button>
              )}
            </div>
          </form>
        ) : tab === 'security' ? (
          <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '0.3rem' }}>
                {t('Current Password', 'Mật khẩu hiện tại')}
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                style={inputStyle}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: '#cbd5e1', marginBottom: '0.3rem' }}>
                {t('New Password (min 6 chars)', 'Mật khẩu mới (tối thiểu 6 ký tự)')}
              </label>
              <input
                type="password"
                required
                minLength={6}
                maxLength={128}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                style={inputStyle}
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              style={{
                padding: '0.68rem 1rem',
                borderRadius: '10px',
                border: 'none',
                background: 'linear-gradient(135deg, #fbbf24, #f59e0b)',
                color: '#0f172a',
                fontWeight: 600,
                fontSize: '0.9rem',
                cursor: saving ? 'wait' : 'pointer',
              }}
            >
              {t('Update Password', 'Đổi mật khẩu')}
            </button>
          </form>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div
              style={{
                padding: '0.85rem',
                borderRadius: '12px',
                border: '1px solid rgba(148, 163, 184, 0.2)',
                background: 'rgba(15, 23, 42, 0.55)',
              }}
            >
              <div style={{ fontSize: '0.88rem', fontWeight: 600, marginBottom: '0.3rem' }}>
                {t('Export Personal Data', 'Xuất dữ liệu cá nhân')}
              </div>
              <p style={{ margin: '0 0 0.65rem', fontSize: '0.8rem', color: '#94a3b8' }}>
                {t(
                  'Download your bookmarks, schedules, and activity history as JSON.',
                  'Tải về toàn bộ bookmarks, lịch học và lịch sử hoạt động dưới dạng JSON.'
                )}
              </p>
              <a
                href="/api/moat/export-my-data"
                download="dreamerize-my-data.json"
                style={{
                  display: 'inline-block',
                  padding: '0.5rem 0.9rem',
                  borderRadius: '8px',
                  border: '1px solid rgba(251, 191, 36, 0.4)',
                  color: '#fde68a',
                  fontSize: '0.82rem',
                  textDecoration: 'none',
                }}
              >
                {t('Download JSON', 'Tải file JSON')}
              </a>
            </div>

            <form
              onSubmit={handleDeleteAccount}
              style={{
                padding: '0.85rem',
                borderRadius: '12px',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                background: 'rgba(127, 29, 29, 0.16)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.6rem',
              }}
            >
              <div style={{ fontSize: '0.88rem', fontWeight: 600, color: '#fca5a5' }}>
                {t('Delete Account Permanently', 'Xóa vĩnh viễn tài khoản')}
              </div>
              <p style={{ margin: 0, fontSize: '0.79rem', color: '#cbd5e1' }}>
                {t(
                  `Type "${user.username}" to confirm permanent deletion.`,
                  `Nhập "${user.username}" để xác nhận xóa vĩnh viễn tài khoản.`
                )}
              </p>
              <input
                type="text"
                required
                value={confirmUsername}
                onChange={(e) => setConfirmUsername(e.target.value)}
                placeholder={user.username}
                style={inputStyle}
              />
              <button
                type="submit"
                disabled={saving || confirmUsername.trim() !== user.username}
                style={{
                  padding: '0.6rem 0.9rem',
                  borderRadius: '9px',
                  border: '1px solid rgba(239, 68, 68, 0.5)',
                  background: confirmUsername.trim() === user.username ? '#dc2626' : 'rgba(220, 38, 38, 0.25)',
                  color: '#fff',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: confirmUsername.trim() === user.username ? 'pointer' : 'not-allowed',
                }}
              >
                {t('Delete My Account', 'Xóa tài khoản')}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
