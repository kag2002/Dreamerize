import { z } from 'zod';

const SAFE_COLOR_RE =
  /^(?:#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)|hsla?\(\s*\d{1,3}\s*,\s*\d{1,3}%\s*,\s*\d{1,3}%(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)|[a-zA-Z]{3,24})$/;

const safeColorSchema = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(SAFE_COLOR_RE, 'Color must be a valid hex, rgb(a), hsl(a), or named CSS color');

export const fogConfigSchema = z.object({
  type: z.enum(['linear', 'exp2']),
  color: safeColorSchema,
  density: z.number().finite().nonnegative().max(10),
  near: z.number().finite().nonnegative().optional(),
  far: z.number().finite().positive().optional()
});

export const skyConfigSchema = z.object({
  type: z.enum([
    'starry_night_flow',
    'procedural_clouds',
    'gradient',
    'cosmic_nebula',
    'misty_mountain',
    'paradise_sky',
    'ghibli_coastal',
    'vietnam_heritage',
    'lantern_ink_night',
    'wind_chime_sky',
    'infinity_castle_abyss',
    'van_gogh_sunflower_sky',
    'custom_asset'
  ]),
  topColor: safeColorSchema,
  bottomColor: safeColorSchema,
  horizonColor: safeColorSchema,
  swirlSpeed: z.number().finite().min(-50).max(50),
  starDensity: z.number().finite().nonnegative().max(50000),
  cloudCoverage: z.number().finite().min(0).max(1).optional(),
  cloudSpeed: z.number().finite().min(-50).max(50).optional(),
  moonGlow: z.number().finite().min(0).max(1).optional()
});

export const vector3Schema = z.tuple([z.number().finite(), z.number().finite(), z.number().finite()]);

export const windConfigSchema = z.object({
  speed: z.number().finite().min(-100).max(100),
  direction: vector3Schema,
  gustiness: z.number().finite().nonnegative().max(100),
  swayIntensity: z.number().finite().nonnegative().max(100)
});

export const pointLightSchema = z.object({
  color: safeColorSchema,
  intensity: z.number().finite().nonnegative().max(50),
  distance: z.number().finite().nonnegative().max(5000),
  position: vector3Schema
});

export const lightingConfigSchema = z.object({
  ambient: z.object({
    color: safeColorSchema,
    intensity: z.number().finite().nonnegative().max(50)
  }),
  directional: z.object({
    color: safeColorSchema,
    intensity: z.number().finite().nonnegative().max(50),
    position: vector3Schema,
    castShadow: z.boolean()
  }),
  pointLights: z.array(pointLightSchema).max(16)
});

export const shaderUniformsConfigSchema = z.object({
  swirlFlow: z
    .object({
      frequency: z.number().finite().min(-100).max(100),
      amplitude: z.number().finite().min(-100).max(100),
      timeScale: z.number().finite().min(-100).max(100)
    })
    .optional(),
  grassSway: z
    .object({
      stiffness: z.number().finite().nonnegative().max(100),
      windInfluence: z.number().finite().min(-100).max(100),
      noiseScale: z.number().finite().nonnegative().max(100).optional()
    })
    .optional(),
  flowerFlutter: z
    .object({
      frequency: z.number().finite().min(-100).max(100),
      amplitude: z.number().finite().min(-100).max(100)
    })
    .optional()
});

function decodeUrlSafely(rawUrl: string): string | null {
  let current = rawUrl;
  for (let i = 0; i < 2; i++) {
    try {
      const next = decodeURIComponent(current);
      if (next === current) break;
      current = next;
    } catch {
      return null;
    }
  }
  return current;
}

export function isSafeMediaUrl(rawUrl: string): boolean {
  if (rawUrl === '') return true;
  const trimmed = rawUrl.trim();
  if (trimmed !== rawUrl || trimmed.length > 1024 || trimmed.includes('\\') || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    return false;
  }

  const decoded = decodeUrlSafely(trimmed);
  if (decoded === null || decoded.includes('\\') || /[\u0000-\u001f\u007f]/.test(decoded)) {
    return false;
  }

  const lower = decoded.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return false;
  }

  if (trimmed.includes('..') || decoded.includes('..')) {
    return false;
  }

  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !decoded.startsWith('//');
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) return false;
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const safeMediaUrlSchema = z.string().refine(isSafeMediaUrl, {
  message: 'URL must be a safe root-relative path or http(s):// URL without traversal or script schemes'
});

export const audioConfigSchema = z.object({
  trackId: z.string().min(1).max(128),
  name: z.string().min(1).max(128),
  sourceUrl: safeMediaUrlSchema.refine((v) => v.length > 0, { message: 'sourceUrl is required' }),
  playlist: z.array(safeMediaUrlSchema).max(64).optional(),
  shuffle: z.boolean().optional(),
  defaultVolume: z.number().finite().min(0).max(1),
  loop: z.boolean(),
  ambientType: z.enum(['audio_buffer', 'procedural_synth']),
  reverb: z
    .object({
      decay: z.number().finite().nonnegative().max(30),
      wet: z.number().finite().min(0).max(1)
    })
    .optional()
});

export const cameraConfigSchema = z.object({
  spawnPosition: vector3Schema,
  lookAt: vector3Schema,
  fov: z.number().finite().min(15).max(120),
  moveSpeed: z.number().finite().positive().max(200),
  wanderSpeed: z.number().finite().positive().max(200),
  wanderRadius: z.number().finite().positive().max(10000),
  wanderWaypoints: z.array(vector3Schema).max(64),
  heightOffset: z.number().finite().min(-500).max(500)
});

export function isSafeAssetUrl(rawUrl: string): boolean {
  if (rawUrl === '') return true;
  const trimmed = rawUrl.trim();
  if (trimmed !== rawUrl || trimmed.length > 1024 || trimmed.includes('\\') || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    return false;
  }

  const decoded = decodeUrlSafely(trimmed);
  if (decoded === null || decoded.includes('\\') || /[\u0000-\u001f\u007f]/.test(decoded)) {
    return false;
  }

  const lower = decoded.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return false;
  }

  if (trimmed.includes('..') || decoded.includes('..')) {
    return false;
  }

  if (trimmed.startsWith('/api/') || trimmed.startsWith('/samples/')) {
    return !trimmed.startsWith('//') && !decoded.startsWith('//');
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) return false;
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const assetUrlSchema = z
  .string()
  .refine(isSafeAssetUrl, {
    message: 'assetUrl must be empty, a safe /api/ or /samples/ path, or an http(s):// URL without path traversal'
  });

export const assetFormatSchema = z.enum(['procedural', 'splat', 'ply', 'glb']);

export const spaceConfigSchema = z.object({
  fog: fogConfigSchema,
  sky: skyConfigSchema,
  wind: windConfigSchema,
  lighting: lightingConfigSchema,
  shaders: shaderUniformsConfigSchema,
  audio: audioConfigSchema,
  camera: cameraConfigSchema,
  assetUrl: assetUrlSchema.optional(),
  assetFormat: assetFormatSchema.optional()
});

export const createSpaceSchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(50)
    .regex(/^[a-z0-9-]+$/, 'Slug must only contain lowercase letters, numbers, and hyphens'),
  name: z.string().min(1).max(100),
  description: z.string().max(1000).optional().default(''),
  thumbnailUrl: safeMediaUrlSchema.optional(),
  isPublished: z.boolean().optional().default(true),
  config: spaceConfigSchema
});

export const updateSpaceSchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(50)
    .regex(/^[a-z0-9-]+$/, 'Slug must only contain lowercase letters, numbers, and hyphens')
    .optional(),
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(1000).optional(),
  thumbnailUrl: safeMediaUrlSchema.optional(),
  isPublished: z.boolean().optional(),
  config: spaceConfigSchema.partial().optional()
});

export type SpaceConfigInput = z.infer<typeof spaceConfigSchema>;
export type CreateSpaceInput = z.infer<typeof createSpaceSchema>;
export type UpdateSpaceInput = z.infer<typeof updateSpaceSchema>;
