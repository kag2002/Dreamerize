import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  getInitialRoomLocale,
  ROOM_LOCALE_STORAGE_KEY,
  saveRoomLocale,
} from '../../shared/i18n/roomI18n';
import type { Locale } from '../../shared/types/multiplayer';

export interface LocaleContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  /** Ergonomic inline bilingual helper: returns `en` when locale is `'en'`, otherwise `vi`. */
  t: (en: string, vi: string) => string;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export const LocaleProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<Locale>(() => getInitialRoomLocale());

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    saveRoomLocale(next);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const next: Locale = prev === 'en' ? 'vi' : 'en';
      saveRoomLocale(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === ROOM_LOCALE_STORAGE_KEY && (e.newValue === 'en' || e.newValue === 'vi')) {
        setLocaleState(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const t = useCallback(
    (en: string, vi: string) => (locale === 'vi' ? vi : en),
    [locale]
  );

  const value = useMemo<LocaleContextValue>(
    () => ({ locale, setLocale, toggleLocale, t }),
    [locale, setLocale, toggleLocale, t]
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
};

/**
 * Returns the unified app-wide locale context.
 * Safe fallback to `'en'` if used outside `LocaleProvider` (e.g. isolated unit tests).
 */
export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (ctx) return ctx;
  const fallbackLocale: Locale = getInitialRoomLocale();
  return {
    locale: fallbackLocale,
    setLocale: saveRoomLocale,
    toggleLocale: () => saveRoomLocale(fallbackLocale === 'en' ? 'vi' : 'en'),
    t: (en: string, vi: string) => (fallbackLocale === 'vi' ? vi : en),
  };
}
