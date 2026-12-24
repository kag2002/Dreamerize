import { useCallback, useEffect, useRef, useState } from 'react';
import { CURRENT_SEASON_DEFAULT } from '../../shared/progression/ranks';
import type {
  ApplyProgressionEventResult,
  DailyGoalMinutes,
  LeaderboardEntry,
  ProgressionEvent,
  ProgressionLocale,
  ProgressionSnapshot,
  RankTierId,
  TitleId,
} from '../../shared/progression/types';
import {
  leaderboardResponseSchema,
  progressionEventResponseSchema,
  progressionSnapshotSchema,
} from '../../shared/schemas/progressionSchema';
import { useAuth } from '../context/AuthContext';
import { useLocale } from '../context/LocaleContext';
import { emitRankChanged } from '../scene/avatars/RankAuraEffect';
import {
  applyGuestProgressionEvent,
  equipGuestTitle,
  loadGuestProgressionSnapshot,
  saveDailyGoalMinutes,
  updateGuestPreferences,
} from '../state/localPreferences';

export interface PromotionNotice {
  fromTier: RankTierId;
  toTier: RankTierId;
  harmonyDelta: number;
}

export interface UseProgressionResult {
  snapshot: ProgressionSnapshot;
  loading: boolean;
  isGuest: boolean;
  leaderboard: LeaderboardEntry[];
  leaderboardSeasonId: string;
  leaderboardLoading: boolean;
  promotionNotice: PromotionNotice | null;
  dismissPromotion: () => void;
  refresh: () => Promise<void>;
  fetchLeaderboard: () => Promise<void>;
  recordEvent: (event: ProgressionEvent) => Promise<ApplyProgressionEventResult | null>;
  equipTitle: (titleId: TitleId) => Promise<{ ok: boolean; error?: string }>;
  updatePreferences: (prefs: {
    dailyGoalMinutes?: DailyGoalMinutes;
    preferredLocale?: ProgressionLocale;
  }) => Promise<void>;
}

export function useProgression(): UseProgressionResult {
  const { user, loading: authLoading } = useAuth();
  const { locale, setLocale } = useLocale();
  const isGuest = !user;

  const [snapshot, setSnapshot] = useState<ProgressionSnapshot>(() =>
    loadGuestProgressionSnapshot(locale)
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardSeasonId, setLeaderboardSeasonId] = useState<string>(CURRENT_SEASON_DEFAULT);
  const [leaderboardLoading, setLeaderboardLoading] = useState<boolean>(false);
  const [promotionNotice, setPromotionNotice] = useState<PromotionNotice | null>(null);
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    emitRankChanged({
      rankTier: snapshot.state.rankTier,
      activeTitleId: snapshot.state.activeTitleId,
    });
  }, [snapshot.state.rankTier, snapshot.state.activeTitleId]);

  const refresh = useCallback(async () => {
    if (!user) {
      if (mountedRef.current) {
        setSnapshot(loadGuestProgressionSnapshot(locale));
        setLoading(false);
      }
      return;
    }

    if (mountedRef.current) setLoading(true);
    try {
      const res = await fetch('/api/progression/me', {
        method: 'GET',
        credentials: 'same-origin',
      });
      if (!res.ok) {
        return;
      }
      const data: unknown = await res.json();
      const parsed = progressionSnapshotSchema.safeParse(data);
      if (parsed.success && mountedRef.current) {
        setSnapshot(parsed.data);
        saveDailyGoalMinutes(parsed.data.state.dailyGoalMinutes);
      }
    } catch {
      // Keep current snapshot on transient network error
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [user, locale]);

  useEffect(() => {
    if (authLoading) return;
    void refresh();
  }, [authLoading, user, refresh]);

  const fetchLeaderboard = useCallback(async () => {
    if (mountedRef.current) setLeaderboardLoading(true);
    try {
      const res = await fetch('/api/progression/leaderboard', {
        method: 'GET',
        credentials: 'same-origin',
      });
      if (!res.ok) return;
      const data: unknown = await res.json();
      const parsed = leaderboardResponseSchema.safeParse(data);
      if (parsed.success && mountedRef.current) {
        setLeaderboard(parsed.data.entries);
        setLeaderboardSeasonId(parsed.data.seasonId);
      }
    } catch {
      // Ignore transient leaderboard fetch failure
    } finally {
      if (mountedRef.current) setLeaderboardLoading(false);
    }
  }, []);

  const recordEvent = useCallback(
    async (event: ProgressionEvent): Promise<ApplyProgressionEventResult | null> => {
      if (!user) {
        const applied = applyGuestProgressionEvent(event, locale);
        if (mountedRef.current) {
          setSnapshot(applied.snapshot);
          if (applied.result.promoted) {
            setPromotionNotice({
              fromTier: applied.result.fromTier,
              toTier: applied.result.toTier,
              harmonyDelta: applied.result.harmonyDelta,
            });
          }
        }
        return applied.result;
      }

      try {
        const res = await fetch('/api/progression/event', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify(event),
        });
        if (!res.ok) return null;
        const data: unknown = await res.json();
        const parsed = progressionEventResponseSchema.safeParse(data);
        if (!parsed.success) return null;

        const payload = parsed.data;
        if (mountedRef.current) {
          setSnapshot(payload.snapshot);
          if (payload.promoted) {
            setPromotionNotice({
              fromTier: payload.fromTier,
              toTier: payload.toTier,
              harmonyDelta: payload.harmonyDelta,
            });
          }
        }

        return {
          nextState: payload.snapshot.state,
          harmonyDelta: payload.harmonyDelta,
          promoted: payload.promoted,
          fromTier: payload.fromTier,
          toTier: payload.toTier,
          newlyUnlockedAchievements: payload.newlyUnlockedAchievements,
          streakUpdated: payload.harmonyDelta > 0,
          freezeConsumed: payload.freezeConsumed,
        };
      } catch {
        return null;
      }
    },
    [user, locale]
  );

  const equipTitle = useCallback(
    async (titleId: TitleId): Promise<{ ok: boolean; error?: string }> => {
      if (!user) {
        const res = equipGuestTitle(titleId, locale);
        if (mountedRef.current) {
          setSnapshot(res.snapshot);
        }
        return { ok: res.ok, error: res.error };
      }

      try {
        const res = await fetch('/api/progression/title', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ titleId }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          message?: string;
          snapshot?: unknown;
        };
        if (!res.ok) {
          return { ok: false, error: data.message ?? 'Could not equip title' };
        }
        const parsed = progressionSnapshotSchema.safeParse(data.snapshot ?? data);
        if (parsed.success && mountedRef.current) {
          setSnapshot(parsed.data);
        } else {
          await refresh();
        }
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error' };
      }
    },
    [user, locale, refresh]
  );

  const updatePreferences = useCallback(
    async (prefs: {
      dailyGoalMinutes?: DailyGoalMinutes;
      preferredLocale?: ProgressionLocale;
    }): Promise<void> => {
      if (prefs.dailyGoalMinutes !== undefined) {
        saveDailyGoalMinutes(prefs.dailyGoalMinutes);
      }
      if (prefs.preferredLocale !== undefined) {
        setLocale(prefs.preferredLocale);
      }

      if (!user) {
        const nextSnap = updateGuestPreferences(prefs, locale);
        if (mountedRef.current) {
          setSnapshot(nextSnap);
        }
        return;
      }

      try {
        const res = await fetch('/api/progression/preferences', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify(prefs),
        });
        if (!res.ok) return;
        const data = (await res.json().catch(() => ({}))) as { snapshot?: unknown };
        const parsed = progressionSnapshotSchema.safeParse(data.snapshot ?? data);
        if (parsed.success && mountedRef.current) {
          setSnapshot(parsed.data);
        }
      } catch {
        // Local preference already persisted
      }
    },
    [user, locale, setLocale]
  );

  const dismissPromotion = useCallback(() => {
    setPromotionNotice(null);
  }, []);

  return {
    snapshot,
    loading,
    isGuest,
    leaderboard,
    leaderboardSeasonId,
    leaderboardLoading,
    promotionNotice,
    dismissPromotion,
    refresh,
    fetchLeaderboard,
    recordEvent,
    equipTitle,
    updatePreferences,
  };
}
