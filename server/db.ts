import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {CurrencyCode, SheetProviderType, SheetStatus, UserSettings} from '../shared/types.ts';

function resolveDatabasePath(): string {
  if (process.env.DATABASE_PATH?.trim()) {
    const customPath = path.resolve(process.env.DATABASE_PATH.trim());
    fs.mkdirSync(path.dirname(customPath), {recursive: true});
    return customPath;
  }

  // Serverless platforms (e.g., Vercel) mount process.cwd() read-only; use OS tmpdir there.
  const preferTmp = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  if (!preferTmp) {
    try {
      const localDataDir = path.resolve(process.cwd(), 'data');
      fs.mkdirSync(localDataDir, {recursive: true});
      fs.accessSync(localDataDir, fs.constants.W_OK);
      return path.join(localDataDir, 'finledger.db');
    } catch {
      // Fall back to writable tmp directory if filesystem is read-only
    }
  }

  const tmpDataDir = path.join(os.tmpdir(), 'finance-manager-data');
  fs.mkdirSync(tmpDataDir, {recursive: true});
  return path.join(tmpDataDir, 'finledger.db');
}

const dbPath = resolveDatabasePath();
export const db = new Database(dbPath);

// Performance and referential integrity pragmas
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

export function initAppTables(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('credit', 'debit')),
      amount REAL NOT NULL CHECK(amount > 0),
      party_or_reason TEXT NOT NULL,
      date TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_user_date
      ON transactions (user_id, date DESC, created_at DESC);

    CREATE TABLE IF NOT EXISTS user_settings (
      user_id TEXT PRIMARY KEY,
      currency TEXT NOT NULL DEFAULT 'INR' CHECK(currency IN ('INR', 'USD', 'EUR', 'GBP')),
      sheet_provider TEXT NOT NULL DEFAULT 'apps_script' CHECK(sheet_provider IN ('apps_script', 'google_oauth')),
      sheet_url TEXT,
      sheet_status TEXT NOT NULL DEFAULT 'not_connected' CHECK(sheet_status IN ('not_connected', 'connected', 'error')),
      last_synced_at TEXT,
      last_sync_error TEXT,
      updated_at TEXT NOT NULL
    );
  `);
}

export function getOrCreateUserSettings(userId: string): UserSettings {
  const existing = db
    .prepare('SELECT * FROM user_settings WHERE user_id = ?')
    .get(userId) as UserSettings | undefined;

  if (existing) {
    return existing;
  }

  const now = new Date().toISOString();
  const defaults: UserSettings = {
    user_id: userId,
    currency: 'INR',
    sheet_provider: 'apps_script',
    sheet_url: null,
    sheet_status: 'not_connected',
    last_synced_at: null,
    last_sync_error: null,
    updated_at: now,
  };

  db.prepare(
    `INSERT OR IGNORE INTO user_settings (
      user_id, currency, sheet_provider, sheet_url, sheet_status, last_synced_at, last_sync_error, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    defaults.user_id,
    defaults.currency,
    defaults.sheet_provider,
    defaults.sheet_url,
    defaults.sheet_status,
    defaults.last_synced_at,
    defaults.last_sync_error,
    defaults.updated_at
  );

  return (
    (db.prepare('SELECT * FROM user_settings WHERE user_id = ?').get(userId) as UserSettings | undefined) ??
    defaults
  );
}

export function updateUserSettingsRecord(
  userId: string,
  patch: Partial<{
    currency: CurrencyCode;
    sheet_provider: SheetProviderType;
    sheet_url: string | null;
    sheet_status: SheetStatus;
    last_synced_at: string | null;
    last_sync_error: string | null;
  }>
): UserSettings {
  const current = getOrCreateUserSettings(userId);
  const now = new Date().toISOString();

  const next: UserSettings = {
    ...current,
    ...patch,
    updated_at: now,
  };

  db.prepare(
    `UPDATE user_settings
     SET currency = ?,
         sheet_provider = ?,
         sheet_url = ?,
         sheet_status = ?,
         last_synced_at = ?,
         last_sync_error = ?,
         updated_at = ?
     WHERE user_id = ?`
  ).run(
    next.currency,
    next.sheet_provider,
    next.sheet_url,
    next.sheet_status,
    next.last_synced_at,
    next.last_sync_error,
    next.updated_at,
    userId
  );

  return next;
}
