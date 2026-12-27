import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { SessionUser, UserRole } from '../../shared/types/auth';

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  googleEnabled: boolean;
  login: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginWithGoogle: (returnTo?: string) => void;
  register: (
    username: string,
    email: string,
    password: string,
    role?: UserRole
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const AUTH_REQUEST_TIMEOUT_MS = 12_000;

async function fetchAuthWithTimeout(input: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), AUTH_REQUEST_TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    globalThis.clearTimeout(timer);
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [googleEnabled, setGoogleEnabled] = useState<boolean>(false);
  const isMountedRef = useRef<boolean>(true);
  const sessionAbortRef = useRef<AbortController | null>(null);

  const syncRoleGlobal = (u: SessionUser | null) => {
    if (typeof window !== 'undefined') {
      (window as unknown as { __currentUserRole?: UserRole | null }).__currentUserRole = u?.role ?? null;
    }
  };

  const refreshSession = useCallback(async () => {
    sessionAbortRef.current?.abort();
    const controller = new AbortController();
    sessionAbortRef.current = controller;
    const timeoutId = globalThis.setTimeout(() => controller.abort(), AUTH_REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch('/api/auth/session', {
        method: 'GET',
        credentials: 'same-origin',
        signal: controller.signal,
      });
      if (!isMountedRef.current || controller.signal.aborted) return;
      if (res.ok) {
        const data = await res.json();
        if (!isMountedRef.current || controller.signal.aborted) return;
        const foundUser = data?.user ?? null;
        setUser(foundUser);
        syncRoleGlobal(foundUser);
      } else {
        setUser(null);
        syncRoleGlobal(null);
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError' || !isMountedRef.current) return;
      setUser(null);
      syncRoleGlobal(null);
    } finally {
      globalThis.clearTimeout(timeoutId);
      if (isMountedRef.current && sessionAbortRef.current === controller) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    refreshSession();
    fetch('/api/auth/providers', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (isMountedRef.current && typeof data?.providers?.google === 'boolean') {
          setGoogleEnabled(data.providers.google);
        }
      })
      .catch(() => {
        // Ignore provider probe errors
      });
    return () => {
      isMountedRef.current = false;
      sessionAbortRef.current?.abort();
      sessionAbortRef.current = null;
    };
  }, [refreshSession]);

  const loginWithGoogle = useCallback((returnTo?: string) => {
    if (typeof window === 'undefined') return;
    const target = returnTo || `${window.location.pathname}${window.location.search}`;
    const url = `/api/auth/google?returnTo=${encodeURIComponent(target)}`;
    window.location.assign(url);
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    try {
      const res = await fetchAuthWithTimeout('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: data?.message || 'Invalid credentials' };
      }
      if (isMountedRef.current) {
        setUser(data.user);
      }
      syncRoleGlobal(data.user);
      return { ok: true };
    } catch (err: unknown) {
      const msg = (err as { name?: string; message?: string })?.name === 'AbortError'
        ? 'Request timed out'
        : (err as { message?: string })?.message || 'Network error';
      return { ok: false, error: msg };
    }
  }, []);

  const register = useCallback(
    async (username: string, email: string, password: string, role: UserRole = 'visitor') => {
      try {
        const res = await fetchAuthWithTimeout('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ username, email, password, role }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return { ok: false, error: data?.message || 'Registration failed' };
        }
        // Auto-login after registration and propagate any login failure cleanly
        return await login(username, password);
      } catch (err: unknown) {
        const msg = (err as { name?: string; message?: string })?.name === 'AbortError'
          ? 'Request timed out'
          : (err as { message?: string })?.message || 'Network error';
        return { ok: false, error: msg };
      }
    },
    [login]
  );

  const logout = useCallback(async () => {
    try {
      await fetchAuthWithTimeout('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
      });
    } catch {
      // Ignore network errors on logout
    }
    if (isMountedRef.current) {
      setUser(null);
    }
    syncRoleGlobal(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, googleEnabled, login, loginWithGoogle, register, logout, refreshSession }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
