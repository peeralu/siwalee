import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

export type GuestRow = {
  id: number;
  name: string;
  count: number;
  is_coming: 0 | 1;
  created_at: string;
  updated_at: string;
};

export function rowToGuest(row: GuestRow) {
  return {
    id: row.id,
    name: row.name,
    count: row.count,
    isComing: !!row.is_coming,
  };
}

// Cache on globalThis so dev-server hot reloads reuse one connection.
const globalForDb = globalThis as unknown as { __guestDb?: Database.Database };

export function getDb(): Database.Database {
  if (!globalForDb.__guestDb) {
    const dataDir = path.join(process.cwd(), 'data');
    fs.mkdirSync(dataDir, { recursive: true });
    const db = new Database(path.join(dataDir, 'guests.db'));
    db.pragma('journal_mode = WAL');
    db.exec(`
      CREATE TABLE IF NOT EXISTS guests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        count INTEGER NOT NULL DEFAULT 1,
        is_coming INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `);
    globalForDb.__guestDb = db;
  }
  return globalForDb.__guestDb;
}

export function clampCount(value: unknown): number {
  const n = Math.trunc(Number(value));
  if (!Number.isFinite(n)) return 1;
  return Math.min(Math.max(n, 1), 30);
}
