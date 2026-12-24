import { describe, expect, it } from 'vitest';
import {
  applyProgressionEvent,
  buildProgressionSnapshot,
  computeMapMasteryLevel,
  computeRankTier,
  createInitialProgressionState,
  getCurrentSeasonId,
  getRankProgress,
  getUnlockedTitleIds,
  isTitleUnlocked,
  isValidSeasonId,
} from '../../src/shared/progression/progressionEngine';
import {
  ACHIEVEMENT_DEFS,
  DAILY_QUEST_DEFS,
  RANK_TIERS,
  STREAK_FREEZE_MAX,
  TITLE_DEFS,
} from '../../src/shared/progression/ranks';
import {
  equipTitleRequestSchema,
  progressionEventRequestSchema,
  progressionSnapshotSchema,
  updatePreferencesRequestSchema,
} from '../../src/shared/schemas/progressionSchema';

describe('ranks and static definitions', () => {
  it('defines 6 ordered rank tiers with exact thresholds and art icon paths', () => {
    expect(RANK_TIERS).toHaveLength(6);
    expect(RANK_TIERS.map((t) => [t.id, t.minHarmony, t.iconPath])).toEqual([
      ['mist', 0, '/assets/ranks/mist-pixel.png'],
      ['celadon', 150, '/assets/ranks/celadon-pixel.png'],
      ['jade', 450, '/assets/ranks/jade-pixel.png'],
      ['amber', 1000, '/assets/ranks/amber-pixel.png'],
      ['lapis', 2000, '/assets/ranks/lapis-pixel.png'],
      ['celestial', 3600, '/assets/ranks/celestial-pixel.png'],
    ]);
  });

  it('defines bilingual labels for ranks, achievements, titles, and 3 daily quests', () => {
    for (const tier of RANK_TIERS) {
      expect(tier.label.en.length).toBeGreaterThan(0);
      expect(tier.label.vi.length).toBeGreaterThan(0);
    }
    expect(ACHIEVEMENT_DEFS.length).toBe(6);
    expect(TITLE_DEFS.length).toBeGreaterThanOrEqual(7);
    expect(DAILY_QUEST_DEFS.length).toBe(3);
  });
});

describe('computeRankTier and getRankProgress', () => {
  it('maps harmony thresholds accurately and never returns below mist', () => {
    expect(computeRankTier(-50)).toBe('mist');
    expect(computeRankTier(0)).toBe('mist');
    expect(computeRankTier(149)).toBe('mist');
    expect(computeRankTier(150)).toBe('celadon');
    expect(computeRankTier(449)).toBe('celadon');
    expect(computeRankTier(450)).toBe('jade');
    expect(computeRankTier(999)).toBe('jade');
    expect(computeRankTier(1000)).toBe('amber');
    expect(computeRankTier(1999)).toBe('amber');
    expect(computeRankTier(2000)).toBe('lapis');
    expect(computeRankTier(3599)).toBe('lapis');
    expect(computeRankTier(3600)).toBe('celestial');
    expect(computeRankTier(99999)).toBe('celestial');
  });

  it('computes progress percent and max tier cleanly', () => {
    const midCeladon = getRankProgress(300);
    expect(midCeladon.tier).toBe('celadon');
    expect(midCeladon.nextTier).toBe('jade');
    expect(midCeladon.harmonyIntoTier).toBe(150);
    expect(midCeladon.harmonyToNextTier).toBe(150);
    expect(midCeladon.progressPercent).toBe(50);
    expect(midCeladon.isMaxTier).toBe(false);

    const maxTier = getRankProgress(4200);
    expect(maxTier.tier).toBe('celestial');
    expect(maxTier.nextTier).toBeNull();
    expect(maxTier.nextTierMinHarmony).toBeNull();
    expect(maxTier.harmonyToNextTier).toBe(0);
    expect(maxTier.progressPercent).toBe(100);
    expect(maxTier.isMaxTier).toBe(true);
  });
});

describe('season helpers', () => {
  it('validates season ids and derives current season from ISO timestamps', () => {
    expect(isValidSeasonId('2026-S1')).toBe(true);
    expect(isValidSeasonId('2026-S4')).toBe(true);
    expect(isValidSeasonId('2026-S0')).toBe(false);
    expect(isValidSeasonId('2026-S5')).toBe(false);
    expect(isValidSeasonId('invalid')).toBe(false);

    expect(getCurrentSeasonId('2026-01-15T10:00:00.000Z')).toBe('2026-S1');
    expect(getCurrentSeasonId('2026-04-01T00:00:00.000Z')).toBe('2026-S2');
    expect(getCurrentSeasonId('2026-08-20T12:00:00.000Z')).toBe('2026-S3');
    expect(getCurrentSeasonId('2026-12-24T12:00:00.000Z')).toBe('2026-S4');
  });
});

describe('applyProgressionEvent', () => {
  it('is pure and does not mutate input state', () => {
    const initial = createInitialProgressionState('u1', '2026-01-01T10:00:00.000Z');
    const snapshotBefore = JSON.stringify(initial);

    const res = applyProgressionEvent(
      initial,
      { eventType: 'map_visit', idempotencyKey: 'visit-1', spaceSlug: 'hue-imperial' },
      '2026-01-01T10:05:00.000Z'
    );

    expect(JSON.stringify(initial)).toBe(snapshotBefore);
    expect(res.nextState.harmonyTotal).toBeGreaterThan(0);
    expect(res.nextState.mapMastery['hue-imperial']?.visits).toBe(1);
    expect(res.streakUpdated).toBe(true);
    expect(res.nextState.streakCurrent).toBe(1);
  });

  it('tracks consecutive day streaks, grants 1 freeze per 7-day milestone, and caps at 2', () => {
    let state = createInitialProgressionState('u2', '2026-04-01T10:00:00.000Z');
    for (let day = 1; day <= 21; day += 1) {
      const iso = `2026-04-${String(day).padStart(2, '0')}T10:00:00.000Z`;
      const res = applyProgressionEvent(
        state,
        { eventType: 'daily_checkin', idempotencyKey: `checkin-${day}` },
        iso
      );
      state = res.nextState;
      if (day === 7) {
        expect(state.streakCurrent).toBe(7);
        expect(state.streakFreezes).toBe(1);
      }
      if (day === 14) {
        expect(state.streakCurrent).toBe(14);
        expect(state.streakFreezes).toBe(2);
      }
      if (day === 21) {
        expect(state.streakCurrent).toBe(21);
        expect(state.streakFreezes).toBe(STREAK_FREEZE_MAX);
      }
    }
  });

  it('automatically consumes 1 streak freeze when missing exactly 1 day', () => {
    let state = createInitialProgressionState('u3', '2026-05-01T10:00:00.000Z');
    state = {
      ...state,
      streakCurrent: 5,
      streakBest: 5,
      streakFreezes: 1,
      lastActiveDate: '2026-05-01',
    };

    const res = applyProgressionEvent(
      state,
      { eventType: 'daily_checkin', idempotencyKey: 'checkin-after-gap' },
      '2026-05-03T10:00:00.000Z'
    );

    expect(res.freezeConsumed).toBe(true);
    expect(res.streakUpdated).toBe(true);
    expect(res.nextState.streakFreezes).toBe(0);
    expect(res.nextState.streakCurrent).toBe(6);
    expect(res.nextState.streakBest).toBe(6);
  });

  it('resets streak when missing 1 day with 0 freezes or missing 2+ days', () => {
    const base = {
      ...createInitialProgressionState('u4', '2026-05-01T10:00:00.000Z'),
      streakCurrent: 8,
      streakBest: 8,
      streakFreezes: 0,
      lastActiveDate: '2026-05-01',
    };

    const noFreeze = applyProgressionEvent(
      base,
      { eventType: 'daily_checkin', idempotencyKey: 'gap-no-freeze' },
      '2026-05-03T10:00:00.000Z'
    );
    expect(noFreeze.freezeConsumed).toBe(false);
    expect(noFreeze.nextState.streakCurrent).toBe(1);
    expect(noFreeze.nextState.streakBest).toBe(8);

    const twoDayGap = applyProgressionEvent(
      { ...base, streakFreezes: 2 },
      { eventType: 'daily_checkin', idempotencyKey: 'gap-two-days' },
      '2026-05-04T10:00:00.000Z'
    );
    expect(twoDayGap.freezeConsumed).toBe(false);
    expect(twoDayGap.nextState.streakFreezes).toBe(2);
    expect(twoDayGap.nextState.streakCurrent).toBe(1);
  });

  it('does not regress streak on past timestamps', () => {
    const state = {
      ...createInitialProgressionState('u5', '2026-05-10T10:00:00.000Z'),
      streakCurrent: 4,
      streakBest: 4,
      lastActiveDate: '2026-05-10',
    };

    const res = applyProgressionEvent(
      state,
      { eventType: 'daily_checkin', idempotencyKey: 'past-event' },
      '2026-05-09T10:00:00.000Z'
    );
    expect(res.streakUpdated).toBe(false);
    expect(res.nextState.streakCurrent).toBe(4);
    expect(res.nextState.lastActiveDate).toBe('2026-05-10');
  });

  it('never demotes rank tier even if stored tier exceeds current harmony', () => {
    const state = {
      ...createInitialProgressionState('u6', '2026-05-10T10:00:00.000Z'),
      harmonyTotal: 100,
      rankTier: 'jade' as const,
    };

    const res = applyProgressionEvent(
      state,
      { eventType: 'daily_checkin', idempotencyKey: 'keep-tier' },
      '2026-05-10T11:00:00.000Z'
    );
    expect(res.fromTier).toBe('jade');
    expect(res.toTier).toBe('jade');
    expect(res.promoted).toBe(false);
  });

  it('detects promotion when harmony crosses a tier threshold', () => {
    const state = {
      ...createInitialProgressionState('u7', '2026-06-01T10:00:00.000Z'),
      harmonyTotal: 140,
      rankTier: 'mist' as const,
      seasonId: '2026-S2',
    };

    const res = applyProgressionEvent(
      state,
      { eventType: 'daily_checkin', idempotencyKey: 'promote-celadon' },
      '2026-06-01T12:00:00.000Z'
    );
    expect(res.promoted).toBe(true);
    expect(res.fromTier).toBe('mist');
    expect(res.toTier).toBe('celadon');
  });

  it('unlocks all 6 achievements and corresponding titles', () => {
    let state = createInitialProgressionState('u8', '2026-01-10T23:00:00.000Z');
    const visitSpaces = ['hue-imperial', 'dong-ho', 'breezy-meadow'];
    for (let i = 0; i < visitSpaces.length; i += 1) {
      const res = applyProgressionEvent(
        state,
        {
          eventType: 'map_visit',
          idempotencyKey: `visit-${i}`,
          spaceSlug: visitSpaces[i],
          localHour: 23,
        },
        '2026-01-10T23:00:00.000Z'
      );
      state = res.nextState;
    }

    state = applyProgressionEvent(
      state,
      {
        eventType: 'focus_session',
        idempotencyKey: 'focus-1',
        spaceSlug: 'hue-imperial',
        durationSeconds: 300,
        localHour: 10,
      },
      '2026-01-10T10:00:00.000Z'
    ).nextState;

    state = applyProgressionEvent(
      state,
      { eventType: 'invite_friend', idempotencyKey: 'invite-1', localHour: 10 },
      '2026-01-10T10:05:00.000Z'
    ).nextState;

    for (let i = 0; i < 3; i += 1) {
      state = applyProgressionEvent(
        state,
        { eventType: 'community_vibe', idempotencyKey: `vibe-${i}`, localHour: 10 },
        '2026-01-10T10:10:00.000Z'
      ).nextState;
    }

    expect(state.unlockedAchievements.sort()).toEqual(
      [
        'community_vibe',
        'early_pioneer_s1',
        'heritage_explorer',
        'invite_friend',
        'night_owl',
        'quiet_focus',
      ].sort()
    );
    expect(isTitleUnlocked(state, 'heritage_keeper')).toBe(true);
    expect(isTitleUnlocked(state, 'lantern_host')).toBe(true);
    expect(isTitleUnlocked(state, 'first_season_pioneer')).toBe(true);
    expect(getUnlockedTitleIds(state)).toContain('wanderer');
  });

  it('resets daily quests on a new day and resets seasonHarmony on season rollover', () => {
    let state = createInitialProgressionState('u9', '2026-03-31T10:00:00.000Z');
    state = applyProgressionEvent(
      state,
      { eventType: 'map_visit', idempotencyKey: 'q-visit-1', spaceSlug: 'hue-imperial' },
      '2026-03-31T10:00:00.000Z'
    ).nextState;

    expect(state.dailyQuests.daily_visit_space.completed).toBe(true);
    expect(state.seasonId).toBe('2026-S1');
    const prevTotal = state.harmonyTotal;

    const nextSeasonRes = applyProgressionEvent(
      state,
      { eventType: 'daily_checkin', idempotencyKey: 'q-checkin-s2' },
      '2026-04-01T10:00:00.000Z'
    );
    expect(nextSeasonRes.nextState.seasonId).toBe('2026-S2');
    expect(nextSeasonRes.nextState.harmonyTotal).toBe(prevTotal + nextSeasonRes.harmonyDelta);
    expect(nextSeasonRes.nextState.seasonHarmony).toBe(nextSeasonRes.harmonyDelta);
    expect(nextSeasonRes.nextState.dailyQuests.daily_visit_space.completed).toBe(false);
  });

  it('computes map mastery levels 1 through 5', () => {
    expect(computeMapMasteryLevel(0, 0)).toBe(1);
    expect(computeMapMasteryLevel(300, 1)).toBe(2);
    expect(computeMapMasteryLevel(1200, 1)).toBe(3);
    expect(computeMapMasteryLevel(100, 8)).toBe(4);
    expect(computeMapMasteryLevel(7200, 1)).toBe(5);
  });
});

describe('progression Zod schemas', () => {
  it('validates requests and snapshot payloads', () => {
    const validEvent = progressionEventRequestSchema.safeParse({
      eventType: 'focus_session',
      idempotencyKey: 'focus_2026-12-24_abc123',
      spaceSlug: 'hue-imperial',
      durationSeconds: 300,
    });
    expect(validEvent.success).toBe(true);

    const invalidEvent = progressionEventRequestSchema.safeParse({
      eventType: 'focus_session',
      idempotencyKey: 'x',
    });
    expect(invalidEvent.success).toBe(false);

    expect(equipTitleRequestSchema.safeParse({ titleId: 'wanderer' }).success).toBe(true);
    expect(updatePreferencesRequestSchema.safeParse({ dailyGoalMinutes: 10 }).success).toBe(true);
    expect(updatePreferencesRequestSchema.safeParse({}).success).toBe(false);

    const state = createInitialProgressionState('u10', '2026-12-24T10:00:00.000Z');
    const snapshot = buildProgressionSnapshot(state, '2026-12-24T10:00:00.000Z');
    expect(progressionSnapshotSchema.safeParse(snapshot).success).toBe(true);
  });
});
