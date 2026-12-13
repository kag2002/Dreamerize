import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { DB_PATH, DATABASE_URL } from '../src/server/config';
import { closePgPool, getPgPool, runPgMigrations } from '../src/server/db/pgConnection';

/**
 * Idempotent migration script: copies all rows from local SQLite (`data/dreamerize.db`)
 * into PostgreSQL (`DATABASE_URL`) in foreign-key dependency order.
 *
 * Usage:
 *   DATABASE_URL="postgresql://..." pnpm db:migrate-pg
 */
const TABLES_IN_FK_ORDER = [
  'users',
  'spaces',
  'analytics_events',
  'user_profiles',
  'focus_sessions',
  'world_traces',
  'study_squads',
  'squad_members',
  'spatial_hotspots',
  'world_remixes',
  'friendships',
  'moderation_reports',
  'user_landmark_stamps',
  'study_schedules',
  'user_notifications',
  'notification_prefs',
  'push_subscriptions',
] as const;

async function migrate(): Promise<void> {
  if (!DATABASE_URL) {
    throw new Error('DATABASE_URL must be set to migrate into PostgreSQL');
  }
  if (!fs.existsSync(DB_PATH)) {
    console.log(`No SQLite database found at ${DB_PATH}; running PostgreSQL schema migrations only.`);
    const pool = getPgPool(DATABASE_URL);
    await runPgMigrations(pool);
    await closePgPool();
    return;
  }

  const sqlite = new DatabaseSync(DB_PATH, { readOnly: true });
  const pool = getPgPool(DATABASE_URL);
  await runPgMigrations(pool);

  for (const table of TABLES_IN_FK_ORDER) {
    const exists = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?")
      .get(table);
    if (!exists) continue;

    const rows = sqlite.prepare(`SELECT * FROM ${table}`).all() as Record<string, unknown>[];
    if (rows.length === 0) {
      console.log(`  [${table}] 0 rows (skipped)`);
      continue;
    }

    const cols = Object.keys(rows[0]);
    const colList = cols.map((c) => `"${c}"`).join(', ');
    const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(', ');
    const sql = `INSERT INTO "${table}" (${colList}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`;

    let inserted = 0;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const row of rows) {
        const values = cols.map((c) => row[c] ?? null);
        const res = await client.query(sql, values);
        inserted += res.rowCount ?? 0;
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    console.log(`  [${table}] ${inserted}/${rows.length} rows migrated`);
  }

  sqlite.close();
  await closePgPool();
  console.log('SQLite -> PostgreSQL migration completed successfully.');
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
