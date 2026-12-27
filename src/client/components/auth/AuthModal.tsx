import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLocale } from '../../context/LocaleContext';
import { UserRole } from '../../../shared/types/auth';
import { useViewportProfile } from '../../hooks/useViewportProfile';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  onClose,
}) => {
  const { login, loginWithGoogle, googleEnabled, register } = useAuth();
  const { t } = useLocale();
  const { isMobile, isCoarsePointer, keyboardInsetPx } = useViewportProfile();
  const isTouch = isMobile || isCoarsePointer;
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('visitor');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setPassword('');
      setError(null);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const inputStyle: React.CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    padding: isTouch ? '0.7rem 0.85rem' : '0.65rem 0.85rem',
    minHeight: isTouch ? '44px' : undefined,
    borderRadius: '10px',
    border: '1px solid rgba(148, 163, 184, 0.25)',
    background: 'rgba(15, 23, 42, 0.8)',
    color: '#f8fafc',
    fontSize: isTouch ? '16px' : '0.95rem',
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    const cleanUsername = username.trim().slice(0, mode === 'register' ? 30 : 64);
    const cleanEmail = email.trim().slice(0, 254);
    const cleanPassword = password.slice(0, 128);

    try {
      if (mode === 'login') {
        const res = await login(cleanUsername, cleanPassword);
        if (!isMountedRef.current) return;
        if (!res.ok) {
          setError(res.error || t('Login failed', 'Đăng nhập thất bại'));
        } else {
          setPassword('');
          onClose();
        }
      } else {
        const res = await register(cleanUsername, cleanEmail, cleanPassword, role);
        if (!isMountedRef.current) return;
        if (!res.ok) {
          setError(res.error || t('Registration failed', 'Đăng ký thất bại'));
        } else {
          setPassword('');
          onClose();
        }
      }
    } finally {
      if (isMountedRef.current) {
        setSubmitting(false);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        mode === 'login'
          ? t('Sign In to Dreamerize', 'Đăng nhập Dreamerize')
          : t('Create Account', 'Tạo tài khoản')
      }
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(4, 7, 17, 0.78)',
        backdropFilter: 'blur(12px)',
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        paddingBottom:
          keyboardInsetPx > 0
            ? `${keyboardInsetPx + 12}px`
            : 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '420px',
          maxHeight: keyboardInsetPx > 0 ? `calc(100dvh - ${keyboardInsetPx + 24}px)` : '90dvh',
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          background: 'linear-gradient(145deg, rgba(15, 23, 42, 0.96), rgba(8, 13, 26, 0.98))',
          border: '1px solid rgba(148, 163, 184, 0.2)',
          borderRadius: '18px',
          padding: isMobile ? '1.25rem' : '2rem',
          color: '#f8fafc',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.65)',
          boxSizing: 'border-box',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: isMobile ? '1rem' : '1.25rem' }}>
          <h2 style={{ margin: 0, fontSize: isMobile ? '1.2rem' : '1.4rem', fontWeight: 600, letterSpacing: '-0.02em' }}>
            {mode === 'login'
              ? t('Sign In to Dreamerize', 'Đăng nhập Dreamerize')
              : t('Create Account', 'Tạo tài khoản')}
          </h2>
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
              minWidth: isTouch ? '44px' : undefined,
              minHeight: isTouch ? '44px' : undefined,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '10px',
              flexShrink: 0,
            }}
          >
            ×
          </button>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              color: '#fca5a5',
              padding: '0.65rem 0.85rem',
              borderRadius: '10px',
              fontSize: '0.875rem',
              marginBottom: '1rem',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? '0.85rem' : '1rem' }}>
          <div>
            <label htmlFor="username" style={{ display: 'block', fontSize: '0.82rem', color: '#cbd5e1', marginBottom: '0.35rem' }}>
              {t('Username', 'Tên đăng nhập')}
            </label>
            <input
              id="username"
              name="username"
              data-testid="username-input"
              type="text"
              autoComplete="username"
              maxLength={mode === 'register' ? 30 : 64}
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={t('Enter username', 'Nhập tên đăng nhập')}
              style={inputStyle}
            />
          </div>

          {mode === 'register' && (
            <div>
              <label htmlFor="email" style={{ display: 'block', fontSize: '0.82rem', color: '#cbd5e1', marginBottom: '0.35rem' }}>
                Email
              </label>
              <input
                id="email"
                name="email"
                data-testid="email-input"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@dreamerize.local"
                style={inputStyle}
              />
            </div>
          )}

          <div>
            <label htmlFor="password" style={{ display: 'block', fontSize: '0.82rem', color: '#cbd5e1', marginBottom: '0.35rem' }}>
              {t('Password', 'Mật khẩu')}
            </label>
            <input
              id="password"
              name="password"
              data-testid="password-input"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              maxLength={128}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={inputStyle}
            />
          </div>

          {mode === 'register' && (
            <div>
              <label htmlFor="role" style={{ display: 'block', fontSize: '0.82rem', color: '#cbd5e1', marginBottom: '0.35rem' }}>
                {t('Account Role', 'Vai trò tài khoản')}
              </label>
              <select
                id="role"
                name="role"
                data-testid="role-select"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                style={{
                  ...inputStyle,
                  background: 'rgba(15, 23, 42, 0.9)',
                }}
              >
                <option value="visitor">{t('Visitor (Explore & Relax)', 'Khách tham quan (Khám phá & Thư giãn)')}</option>
                <option value="creator">{t('Creator (Curate & Tune Spaces)', 'Nhà sáng tạo (Tùy biến không gian)')}</option>
              </select>
            </div>
          )}

          <button
            type="submit"
            data-testid="auth-submit"
            disabled={submitting}
            style={{
              marginTop: '0.5rem',
              padding: '0.75rem 1rem',
              minHeight: isTouch ? '44px' : undefined,
              borderRadius: '10px',
              border: 'none',
              background: 'linear-gradient(135deg, #fbbf24, #f59e0b)',
              color: '#0f172a',
              fontWeight: 600,
              fontSize: '0.95rem',
              cursor: submitting ? 'wait' : 'pointer',
            }}
          >
            {mode === 'login' ? t('Log in', 'Đăng nhập') : t('Register', 'Đăng ký')}
          </button>
        </form>

        {googleEnabled && (
          <div style={{ marginTop: '1rem' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                marginBottom: '0.85rem',
                color: '#64748b',
                fontSize: '0.78rem',
              }}
            >
              <span style={{ flex: 1, height: '1px', background: 'rgba(148, 163, 184, 0.2)' }} />
              <span>{t('or', 'hoặc')}</span>
              <span style={{ flex: 1, height: '1px', background: 'rgba(148, 163, 184, 0.2)' }} />
            </div>
            <button
              type="button"
              data-testid="google-auth-button"
              onClick={() => loginWithGoogle()}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.6rem',
                padding: '0.7rem 1rem',
                minHeight: isTouch ? '44px' : undefined,
                borderRadius: '10px',
                border: '1px solid rgba(148, 163, 184, 0.28)',
                background: 'rgba(248, 250, 252, 0.96)',
                color: '#0f172a',
                fontWeight: 600,
                fontSize: '0.92rem',
                cursor: 'pointer',
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.29v3.11A12 12 0 0 0 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.61H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l3.99-3.11z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l3.99 3.11C6.23 6.86 8.88 4.75 12 4.75z"
                />
              </svg>
              <span>{t('Continue with Google', 'Tiếp tục với Google')}</span>
            </button>
          </div>
        )}

        <div style={{ marginTop: '1.1rem', textAlign: 'center', fontSize: '0.85rem', color: '#94a3b8' }}>
          {mode === 'login' ? (
            <>
              {t('New to Dreamerize?', 'Chưa có tài khoản Dreamerize?')}{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#fbbf24',
                  cursor: 'pointer',
                  fontWeight: 500,
                  padding: isTouch ? '0.5rem 0.35rem' : undefined,
                  minHeight: isTouch ? '44px' : undefined,
                }}
              >
                {t('Create an account', 'Tạo tài khoản')}
              </button>
            </>
          ) : (
            <>
              {t('Already have an account?', 'Đã có tài khoản?')}{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#fbbf24',
                  cursor: 'pointer',
                  fontWeight: 500,
                  padding: isTouch ? '0.5rem 0.35rem' : undefined,
                  minHeight: isTouch ? '44px' : undefined,
                }}
              >
                {t('Log in', 'Đăng nhập')}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
