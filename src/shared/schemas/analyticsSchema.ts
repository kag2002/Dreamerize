import { z } from 'zod';

export const ANALYTICS_EVENT_TYPES = [
  'map_view',
  'map_exit',
  'map_load',
  'feature_use',
  'perf_sample',
  'client_error',
] as const;

export type AnalyticsEventType = (typeof ANALYTICS_EVENT_TYPES)[number];

const META_KEY_REGEX = /^[a-zA-Z0-9_.:-]{1,48}$/;
const FORBIDDEN_META_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const analyticsEventSchema = z.object({
  eventType: z.enum(ANALYTICS_EVENT_TYPES),
  sessionId: z
    .string()
    .min(4)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid sessionId'),
  spaceSlug: z
    .string()
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/)
    .optional(),
  featureName: z
    .string()
    .max(64)
    .regex(/^[a-zA-Z0-9_.:-]+$/)
    .optional(),
  durationMs: z.number().finite().min(0).max(86_400_000).optional().default(0),
  valueNum: z.number().finite().min(-10000).max(1_000_000).optional().default(0),
  meta: z
    .record(z.union([z.string().max(120), z.number().finite(), z.boolean()]))
    .refine(
      (obj) => {
        const keys = Object.keys(obj);
        if (keys.length > 12) return false;
        return keys.every((k) => META_KEY_REGEX.test(k) && !FORBIDDEN_META_KEYS.has(k));
      },
      { message: 'Meta must have at most 12 safe keys (max 48 chars each)' }
    )
    .optional(),
});

export const analyticsBatchSchema = z.object({
  events: z.array(analyticsEventSchema).min(1).max(25),
});

export type AnalyticsEventInput = z.infer<typeof analyticsEventSchema>;
export type AnalyticsBatchInput = z.infer<typeof analyticsBatchSchema>;
