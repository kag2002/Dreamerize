import crypto from 'node:crypto';
import { getDatabase } from '../db/connection';
import { SpaceEntity, SpaceConfig } from '../../shared/types/space';
import { CreateSpaceInput, UpdateSpaceInput } from '../../shared/schemas/spaceSchema';

interface RawSpaceRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  thumbnail_url: string | null;
  creator_id: string;
  is_published: number;
  config: string;
  created_at: string;
  updated_at: string;
}

function mapRowToEntity(row: RawSpaceRow): SpaceEntity {
  let parsedConfig: SpaceConfig;
  try {
    parsedConfig = JSON.parse(row.config);
  } catch {
    parsedConfig = {} as SpaceConfig;
  }

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description || '',
    thumbnailUrl: row.thumbnail_url || undefined,
    creatorId: row.creator_id,
    isPublished: row.is_published === 1,
    config: parsedConfig,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function listSpaces(isCreator = false, creatorId?: string): SpaceEntity[] {
  const db = getDatabase();

  let rows: RawSpaceRow[];
  if (isCreator) {
    if (creatorId) {
      rows = db
        .prepare('SELECT * FROM spaces WHERE is_published = 1 OR creator_id = ? ORDER BY created_at DESC LIMIT 200')
        .all(creatorId) as unknown as RawSpaceRow[];
    } else {
      rows = db
        .prepare('SELECT * FROM spaces ORDER BY created_at DESC LIMIT 200')
        .all() as unknown as RawSpaceRow[];
    }
  } else {
    rows = db
      .prepare('SELECT * FROM spaces WHERE is_published = 1 ORDER BY created_at DESC LIMIT 200')
      .all() as unknown as RawSpaceRow[];
  }

  return rows.map(mapRowToEntity);
}

const LEGACY_SPACE_ALIASES = new Map<string, string>([
  ['breezy-meadow', 'ghibli-valley'],
  ['space-breezy-meadow', 'space-ghibli-valley']
]);

export function getSpaceByIdOrSlug(
  idOrSlug: string,
  isCreator = false,
  creatorId?: string
): SpaceEntity | null {
  const db = getDatabase();
  const resolvedKey = normalizeLookupKey(idOrSlug);
  if (!resolvedKey) {
    return null;
  }

  const row = db
    .prepare('SELECT * FROM spaces WHERE id = ? OR slug = ?')
    .get(resolvedKey, resolvedKey) as unknown as RawSpaceRow | undefined;

  if (!row) {
    return null;
  }

  // If unpublished, only the owning creator or admin can view (prevents cross-creator IDOR)
  const isAdmin = isCreator && (!creatorId || creatorId === 'user-creator-admin');
  if (row.is_published === 0 && !isAdmin && row.creator_id !== creatorId) {
    return null;
  }

  return mapRowToEntity(row);
}

const MAX_SPACE_CONFIG_BYTES = 64 * 1024;
const MAX_SPACE_CONFIG_DEPTH = 10;
const MAX_SPACE_CONFIG_NODES = 1_500;
const MAX_SPACE_CONFIG_ARRAY_LEN = 256;
const MAX_SPACE_CONFIG_KEY_LEN = 128;
const MAX_SPACE_ID_OR_SLUG_LEN = 128;
const FORBIDDEN_CONFIG_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function normalizeLookupKey(idOrSlug: string): string {
  const trimmed = idOrSlug.trim();
  if (!trimmed || trimmed.length > MAX_SPACE_ID_OR_SLUG_LEN) {
    return '';
  }
  return LEGACY_SPACE_ALIASES.get(trimmed) ?? trimmed;
}

function assertSafeConfigObject(value: unknown, depth: number, state: { nodes: number }): void {
  if (depth > MAX_SPACE_CONFIG_DEPTH) {
    throw new Error('Space config exceeds maximum nesting depth');
  }
  state.nodes += 1;
  if (state.nodes > MAX_SPACE_CONFIG_NODES) {
    throw new Error('Space config exceeds maximum node count');
  }
  if (!value || typeof value !== 'object') {
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_SPACE_CONFIG_ARRAY_LEN) {
      throw new Error('Space config array exceeds maximum length');
    }
    for (const item of value) {
      assertSafeConfigObject(item, depth + 1, state);
    }
    return;
  }
  const obj = value as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (key.length > MAX_SPACE_CONFIG_KEY_LEN) {
      throw new Error('Space config property key exceeds maximum length');
    }
    if (FORBIDDEN_CONFIG_KEYS.has(key)) {
      throw new Error('Space config contains forbidden property key');
    }
    assertSafeConfigObject(obj[key], depth + 1, state);
  }
}

export function validateSpaceConfigPayload(config: unknown): string {
  assertSafeConfigObject(config, 0, { nodes: 0 });
  const configJson = JSON.stringify(config);
  if (Buffer.byteLength(configJson, 'utf8') > MAX_SPACE_CONFIG_BYTES) {
    throw new Error('Space config payload exceeds 64 KiB limit');
  }
  return configJson;
}

export function createSpace(input: CreateSpaceInput, creatorId: string): SpaceEntity {
  const db = getDatabase();

  const existing = db
    .prepare('SELECT id FROM spaces WHERE slug = ?')
    .get(input.slug) as { id: string } | undefined;

  if (existing) {
    throw new Error(`Space with slug "${input.slug}" already exists`);
  }

  const spaceId = `space-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const isPublished = input.isPublished !== false ? 1 : 0;
  const configJson = validateSpaceConfigPayload(input.config);

  db.prepare(`
    INSERT INTO spaces (id, slug, name, description, thumbnail_url, creator_id, is_published, config, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    spaceId,
    input.slug,
    input.name,
    input.description || '',
    input.thumbnailUrl || null,
    creatorId,
    isPublished,
    configJson,
    now,
    now
  );

  return {
    id: spaceId,
    slug: input.slug,
    name: input.name,
    description: input.description || '',
    thumbnailUrl: input.thumbnailUrl,
    creatorId,
    isPublished: isPublished === 1,
    config: input.config,
    createdAt: now,
    updatedAt: now
  };
}

export class ForbiddenSpaceError extends Error {
  public readonly statusCode = 403;
  constructor(message = 'You do not have permission to modify this space') {
    super(message);
    this.name = 'Forbidden';
  }
}

export function updateSpace(
  idOrSlug: string,
  input: UpdateSpaceInput,
  creatorId: string
): SpaceEntity | null {
  const db = getDatabase();
  const resolvedKey = normalizeLookupKey(idOrSlug);
  if (!resolvedKey) {
    return null;
  }

  const existingRow = db
    .prepare('SELECT * FROM spaces WHERE id = ? OR slug = ?')
    .get(resolvedKey, resolvedKey) as RawSpaceRow | undefined;

  if (!existingRow) {
    return null;
  }

  if (existingRow.creator_id !== creatorId && creatorId !== 'user-creator-admin') {
    throw new ForbiddenSpaceError('You do not own this space');
  }

  // Check slug uniqueness if changing slug
  if (input.slug && input.slug !== existingRow.slug) {
    const slugTaken = db
      .prepare('SELECT id FROM spaces WHERE slug = ? AND id != ?')
      .get(input.slug, existingRow.id);
    if (slugTaken) {
      throw new Error(`Slug "${input.slug}" is already taken by another space`);
    }
  }

  const existingEntity = mapRowToEntity(existingRow);
  const now = new Date().toISOString();

  const updatedSlug = input.slug ?? existingRow.slug;
  const updatedName = input.name ?? existingRow.name;
  const updatedDescription = input.description ?? existingRow.description ?? '';
  const updatedThumbnail = input.thumbnailUrl !== undefined ? input.thumbnailUrl : existingRow.thumbnail_url;
  const updatedIsPublished = input.isPublished !== undefined ? (input.isPublished ? 1 : 0) : existingRow.is_published;

  let mergedConfig: SpaceConfig = existingEntity.config;
  if (input.config) {
    mergedConfig = {
      ...existingEntity.config,
      ...input.config
    };
  }

  const configJson = validateSpaceConfigPayload(mergedConfig);

  db.prepare(`
    UPDATE spaces
    SET slug = ?, name = ?, description = ?, thumbnail_url = ?, is_published = ?, config = ?, updated_at = ?
    WHERE id = ?
  `).run(
    updatedSlug,
    updatedName,
    updatedDescription,
    updatedThumbnail,
    updatedIsPublished,
    configJson,
    now,
    existingRow.id
  );

  return {
    id: existingRow.id,
    slug: updatedSlug,
    name: updatedName,
    description: updatedDescription,
    thumbnailUrl: updatedThumbnail || undefined,
    creatorId: existingRow.creator_id,
    isPublished: updatedIsPublished === 1,
    config: mergedConfig,
    createdAt: existingRow.created_at,
    updatedAt: now
  };
}

export function deleteSpace(idOrSlug: string, creatorId?: string): boolean {
  const db = getDatabase();
  const resolvedKey = normalizeLookupKey(idOrSlug);
  if (!resolvedKey) {
    return false;
  }

  const existing = db
    .prepare('SELECT id, creator_id FROM spaces WHERE id = ? OR slug = ?')
    .get(resolvedKey, resolvedKey) as { id: string; creator_id: string } | undefined;

  if (!existing) {
    return false;
  }

  if (creatorId && existing.creator_id !== creatorId && creatorId !== 'user-creator-admin') {
    throw new ForbiddenSpaceError('You do not own this space');
  }

  db.prepare('DELETE FROM spaces WHERE id = ?').run(existing.id);
  return true;
}
