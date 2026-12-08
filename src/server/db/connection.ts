import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { DB_PATH } from '../config';

let activeDb: DatabaseSync | null = null;

export function configureSqlitePragmas(db: DatabaseSync, isMemory: boolean): void {
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA trusted_schema = OFF;');
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec('PRAGMA temp_store = MEMORY;');
  db.exec('PRAGMA secure_delete = ON;');
  if (!isMemory) {
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA synchronous = NORMAL;');
    db.exec('PRAGMA cache_size = -16000;');
    db.exec('PRAGMA journal_size_limit = 67108864;');
    db.exec('PRAGMA wal_autocheckpoint = 1000;');
  }
}

export function getDatabase(customPath?: string): DatabaseSync {
  if (customPath) {
    const isMemory = customPath === ':memory:';
    if (!isMemory) {
      const dir = path.dirname(customPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
    const db = new DatabaseSync(customPath);
    configureSqlitePragmas(db, isMemory);
    return db;
  }

  if (!activeDb) {
    const targetPath = DB_PATH;
    const isMemory = targetPath === ':memory:';
    if (!isMemory) {
      const dir = path.dirname(targetPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
    activeDb = new DatabaseSync(targetPath);
    configureSqlitePragmas(activeDb, isMemory);
  }

  return activeDb;
}

export function setDatabase(db: DatabaseSync | null): void {
  if (activeDb && activeDb !== db) {
    try {
      activeDb.close();
    } catch {
      // ignore
    }
  }
  activeDb = db;
}

export function closeDatabase(): void {
  if (activeDb) {
    activeDb.close();
    activeDb = null;
  }
}
