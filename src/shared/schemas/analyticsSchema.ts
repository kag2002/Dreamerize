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
  durationMs: z.number().min(0).max(86_400_000).optional().default(0),
  valueNum: z.number().min(-10000).max(1_000_000).optional().default(0),
  meta: z.record(z.union([z.string().max(120), z.number(), z.boolean()])).optional(),
});

export const analyticsBatchSchema = z.object({
  events: z.array(analyticsEventSchema).min(1).max(25),
});

export type AnalyticsEventInput = z.infer<typeof analyticsEventSchema>;
export type AnalyticsBatchInput = z.infer<typeof analyticsBatchSchema>;
