import crypto from 'node:crypto';
import type {
  SheetProviderType,
  SyncResult,
  TestConnectionResult,
  Transaction,
  TransactionType,
} from '../shared/types.ts';
import {db, getOrCreateUserSettings, updateUserSettingsRecord} from './db.ts';

export interface SheetSyncConfig {
  provider: SheetProviderType;
  sheetUrl: string;
}

export interface SheetRowPayload {
  id: string;
  date: string;
  type: TransactionType;
  amount: number;
  party_or_reason: string;
  note: string;
  created_at: string;
}

/**
 * Provider interface designed so native Google OAuth + Sheets API v4
 * can be registered alongside AppsScriptSyncProvider without changing routes.
 */
export interface SheetSyncProvider {
  readonly type: SheetProviderType;
  testConnection(config: SheetSyncConfig): Promise<TestConnectionResult>;
  upsertTransaction(config: SheetSyncConfig, tx: Transaction): Promise<void>;
  deleteTransaction(config: SheetSyncConfig, txId: string): Promise<void>;
  pullAllTransactions(config: SheetSyncConfig): Promise<SheetRowPayload[]>;
  pushBulkTransactions(config: SheetSyncConfig, txs: Transaction[]): Promise<{pushed: number}>;
}

const ALLOWED_APPS_SCRIPT_HOSTS = new Set([
  'script.google.com',
  'script.googleusercontent.com',
]);

export function validateAppsScriptUrl(rawUrl: string): {valid: true; normalizedUrl: string} | {valid: false; error: string} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {valid: false, error: 'Please provide a Google Apps Script Web App URL.'};
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {valid: false, error: 'The provided URL is not a valid URL.'};
  }

  if (parsed.protocol !== 'https:') {
    return {valid: false, error: 'Google Apps Script URL must use HTTPS.'};
  }

  if (parsed.username || parsed.password) {
    return {valid: false, error: 'URL must not contain embedded credentials.'};
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_APPS_SCRIPT_HOSTS.has(host)) {
    return {
      valid: false,
      error: 'URL must point to a Google Apps Script Web App (https://script.google.com/macros/s/.../exec).',
    };
  }

  if (host === 'script.google.com' && !parsed.pathname.startsWith('/macros/')) {
    return {
      valid: false,
      error: 'Apps Script Web App URLs should start with https://script.google.com/macros/.',
    };
  }

  return {valid: true, normalizedUrl: parsed.toString()};
}

function isAllowedRedirectTarget(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' &&
      !parsed.username &&
      !parsed.password &&
      ALLOWED_APPS_SCRIPT_HOSTS.has(parsed.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

async function fetchAppsScriptJson(
  url: string,
  init: {method: 'GET' | 'POST'; body?: string}
): Promise<Record<string, unknown>> {
  let currentUrl = url;
  let method: 'GET' | 'POST' = init.method;
  let body = init.body;

  for (let hops = 0; hops < 6; hops += 1) {
    if (!isAllowedRedirectTarget(currentUrl)) {
      throw new Error('Blocked outbound request to untrusted host.');
    }

    const response = await fetch(currentUrl, {
      method,
      headers:
        method === 'POST'
          ? {'Content-Type': 'application/json', Accept: 'application/json'}
          : {Accept: 'application/json'},
      body: method === 'POST' ? body : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(12000),
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        throw new Error('Google Apps Script returned a redirect without a destination.');
      }
      const nextUrl = new URL(location, currentUrl).toString();
      if (!isAllowedRedirectTarget(nextUrl)) {
        throw new Error('Redirect target is outside Google Apps Script domains.');
      }
      currentUrl = nextUrl;
      // Google Apps Script responds to POST with 302 to an echo URL fetched via GET
      if (response.status === 301 || response.status === 302 || response.status === 303) {
        method = 'GET';
        body = undefined;
      }
      continue;
    }

    const text = await response.text();
    if (!response.ok) {
      throw new Error(`Google Sheet responded with HTTP ${response.status}.`);
    }

    try {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      if (parsed && parsed.ok === false) {
        throw new Error(typeof parsed.error === 'string' ? parsed.error : 'Google Sheet script returned an error.');
      }
      return parsed;
    } catch (err) {
      if (err instanceof Error && !err.message.includes('JSON')) {
        throw err;
      }
      throw new Error(
        'Unexpected non-JSON response from Apps Script. Make sure Web App access is set to "Anyone" and the latest deployment URL is pasted.'
      );
    }
  }

  throw new Error('Too many redirects from Google Apps Script.');
}

function normalizeDateString(raw: unknown): string | null {
  if (typeof raw !== 'string' && !(raw instanceof Date)) {
    return null;
  }
  const str = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed.toISOString().slice(0, 10);
}

class AppsScriptSyncProvider implements SheetSyncProvider {
  readonly type: SheetProviderType = 'apps_script';

  async testConnection(config: SheetSyncConfig): Promise<TestConnectionResult> {
    const validation = validateAppsScriptUrl(config.sheetUrl);
    if (!validation.valid) {
      return {ok: false, message: validation.error};
    }

    const target = new URL(validation.normalizedUrl);
    target.searchParams.set('action', 'ping');

    const data = await fetchAppsScriptJson(target.toString(), {method: 'GET'});
    const sheetName = typeof data.sheetName === 'string' ? data.sheetName : undefined;
    return {
      ok: true,
      sheetName,
      message: sheetName ? `Connected to "${sheetName}" successfully.` : 'Connected to Google Sheet successfully.',
    };
  }

  async upsertTransaction(config: SheetSyncConfig, tx: Transaction): Promise<void> {
    const validation = validateAppsScriptUrl(config.sheetUrl);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    await fetchAppsScriptJson(validation.normalizedUrl, {
      method: 'POST',
      body: JSON.stringify({
        action: 'upsert',
        row: {
          id: tx.id,
          date: tx.date,
          type: tx.type,
          amount: tx.amount,
          party_or_reason: tx.party_or_reason,
          note: tx.note,
          created_at: tx.created_at,
        },
      }),
    });
  }

  async deleteTransaction(config: SheetSyncConfig, txId: string): Promise<void> {
    const validation = validateAppsScriptUrl(config.sheetUrl);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    await fetchAppsScriptJson(validation.normalizedUrl, {
      method: 'POST',
      body: JSON.stringify({
        action: 'delete',
        id: txId,
      }),
    });
  }

  async pullAllTransactions(config: SheetSyncConfig): Promise<SheetRowPayload[]> {
    const validation = validateAppsScriptUrl(config.sheetUrl);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const target = new URL(validation.normalizedUrl);
    target.searchParams.set('action', 'list');

    const data = await fetchAppsScriptJson(target.toString(), {method: 'GET'});
    const rawRows = Array.isArray(data.rows) ? data.rows : [];
    const results: SheetRowPayload[] = [];

    for (const item of rawRows) {
      if (!item || typeof item !== 'object') {
        continue;
      }
      const record = item as Record<string, unknown>;
      const rawType = String(record.type ?? '').trim().toLowerCase();
      if (rawType !== 'credit' && rawType !== 'debit') {
        continue;
      }

      const amountNum = Number(record.amount);
      if (!Number.isFinite(amountNum) || amountNum <= 0) {
        continue;
      }

      const partyOrReason = String(record.party_or_reason ?? '').trim();
      if (!partyOrReason) {
        continue;
      }

      const dateStr = normalizeDateString(record.date);
      if (!dateStr) {
        continue;
      }

      const idStr = String(record.id ?? '').trim() || crypto.randomUUID();
      const noteStr = String(record.note ?? '').trim();
      const createdAtStr =
        typeof record.created_at === 'string' && record.created_at.trim()
          ? record.created_at.trim()
          : new Date().toISOString();

      results.push({
        id: idStr,
        date: dateStr,
        type: rawType,
        amount: Math.round(amountNum * 100) / 100,
        party_or_reason: partyOrReason.slice(0, 140),
        note: noteStr.slice(0, 500),
        created_at: createdAtStr,
      });
    }

    return results;
  }

  async pushBulkTransactions(config: SheetSyncConfig, txs: Transaction[]): Promise<{pushed: number}> {
    const validation = validateAppsScriptUrl(config.sheetUrl);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    if (txs.length === 0) {
      return {pushed: 0};
    }

    const rows = txs.map((tx) => ({
      id: tx.id,
      date: tx.date,
      type: tx.type,
      amount: tx.amount,
      party_or_reason: tx.party_or_reason,
      note: tx.note,
      created_at: tx.created_at,
    }));

    await fetchAppsScriptJson(validation.normalizedUrl, {
      method: 'POST',
      body: JSON.stringify({
        action: 'bulk_upsert',
        rows,
      }),
    });

    return {pushed: rows.length};
  }
}

class SheetSyncService {
  private readonly providers = new Map<SheetProviderType, SheetSyncProvider>();

  constructor() {
    this.registerProvider(new AppsScriptSyncProvider());
    // Future: this.registerProvider(new GoogleOAuthSheetsProvider());
  }

  registerProvider(provider: SheetSyncProvider): void {
    this.providers.set(provider.type, provider);
  }

  private getProvider(type: SheetProviderType): SheetSyncProvider {
    const provider = this.providers.get(type);
    if (!provider) {
      throw new Error(`Unsupported sheet sync provider: ${type}`);
    }
    return provider;
  }

  async testConnectionForUser(userId: string, overrideUrl?: string): Promise<TestConnectionResult> {
    const settings = getOrCreateUserSettings(userId);
    const sheetUrl = (overrideUrl ?? settings.sheet_url ?? '').trim();
    if (!sheetUrl) {
      return {ok: false, message: 'No Google Sheet Web App URL is configured.'};
    }

    const validation = validateAppsScriptUrl(sheetUrl);
    if (!validation.valid) {
      return {ok: false, message: validation.error};
    }

    const provider = this.getProvider(settings.sheet_provider);
    try {
      const result = await provider.testConnection({
        provider: settings.sheet_provider,
        sheetUrl: validation.normalizedUrl,
      });

      if (result.ok) {
        updateUserSettingsRecord(userId, {
          sheet_url: validation.normalizedUrl,
          sheet_status: 'connected',
          last_sync_error: null,
        });
      } else {
        updateUserSettingsRecord(userId, {
          sheet_status: 'error',
          last_sync_error: result.message,
        });
      }
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to connect to Google Sheet.';
      updateUserSettingsRecord(userId, {
        sheet_status: 'error',
        last_sync_error: message,
      });
      return {ok: false, message};
    }
  }

  /**
   * Full two-way sync:
   * 1. Pulls all rows from the user's Google Sheet.
   * 2. Imports rows not present in SQLite (scoped strictly to userId).
   * 3. Pushes local SQLite transactions back to the sheet so both sides stay aligned.
   */
  async syncNowForUser(userId: string): Promise<SyncResult> {
    const settings = getOrCreateUserSettings(userId);
    if (!settings.sheet_url) {
      return {
        ok: false,
        pushed: 0,
        imported: 0,
        updated: 0,
        message: 'Connect a Google Apps Script Web App URL first.',
        syncedAt: null,
      };
    }

    const validation = validateAppsScriptUrl(settings.sheet_url);
    if (!validation.valid) {
      return {
        ok: false,
        pushed: 0,
        imported: 0,
        updated: 0,
        message: validation.error,
        syncedAt: null,
      };
    }

    const config: SheetSyncConfig = {
      provider: settings.sheet_provider,
      sheetUrl: validation.normalizedUrl,
    };
    const provider = this.getProvider(config.provider);

    try {
      // 1. Pull remote rows from Google Sheet
      const remoteRows = await provider.pullAllTransactions(config);

      // 2. Fetch current local transactions for this user
      const localTxs = db
        .prepare('SELECT * FROM transactions WHERE user_id = ?')
        .all(userId) as Transaction[];
      const localMap = new Map<string, Transaction>(localTxs.map((tx) => [tx.id, tx]));

      let imported = 0;
      const now = new Date().toISOString();

      const insertStmt = db.prepare(
        `INSERT OR IGNORE INTO transactions (
          id, user_id, type, amount, party_or_reason, date, note, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      const importBatch = db.transaction((rows: SheetRowPayload[]) => {
        for (const row of rows) {
          if (!localMap.has(row.id)) {
            const info = insertStmt.run(
              row.id,
              userId,
              row.type,
              row.amount,
              row.party_or_reason,
              row.date,
              row.note,
              row.created_at,
              now
            );
            if (info.changes > 0) {
              imported += 1;
            }
          }
        }
      });

      importBatch(remoteRows);

      // 3. Re-read complete local ledger for user and push missing/all rows to sheet
      const allLocalAfterImport = db
        .prepare('SELECT * FROM transactions WHERE user_id = ? ORDER BY date ASC, created_at ASC')
        .all(userId) as Transaction[];

      const remoteIds = new Set(remoteRows.map((r) => r.id));
      const newLocalCount = allLocalAfterImport.filter((tx) => !remoteIds.has(tx.id)).length;

      let pushed = 0;
      if (allLocalAfterImport.length > 0) {
        await provider.pushBulkTransactions(config, allLocalAfterImport);
        pushed = newLocalCount;
      }

      const syncedAt = new Date().toISOString();
      updateUserSettingsRecord(userId, {
        sheet_status: 'connected',
        last_synced_at: syncedAt,
        last_sync_error: null,
      });

      const summaryParts: string[] = [];
      if (imported > 0) summaryParts.push(`${imported} imported from Sheet`);
      if (pushed > 0) summaryParts.push(`${pushed} pushed to Sheet`);
      const detail =
        summaryParts.length > 0
          ? `Two-way sync complete: ${summaryParts.join(', ')}.`
          : 'Two-way sync complete: everything is up to date.';

      return {
        ok: true,
        pushed,
        imported,
        updated: allLocalAfterImport.length - pushed,
        message: detail,
        syncedAt,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Google Sheet sync failed.';
      updateUserSettingsRecord(userId, {
        sheet_status: 'error',
        last_sync_error: message,
      });
      return {
        ok: false,
        pushed: 0,
        imported: 0,
        updated: 0,
        message,
        syncedAt: null,
      };
    }
  }

  syncUpsertInBackground(userId: string, tx: Transaction): void {
    const settings = getOrCreateUserSettings(userId);
    if (!settings.sheet_url) {
      return;
    }
    const validation = validateAppsScriptUrl(settings.sheet_url);
    if (!validation.valid) {
      return;
    }

    const provider = this.getProvider(settings.sheet_provider);
    void provider
      .upsertTransaction({provider: settings.sheet_provider, sheetUrl: validation.normalizedUrl}, tx)
      .then(() => {
        updateUserSettingsRecord(userId, {
          sheet_status: 'connected',
          last_synced_at: new Date().toISOString(),
          last_sync_error: null,
        });
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : 'Background sync failed.';
        updateUserSettingsRecord(userId, {
          sheet_status: 'error',
          last_sync_error: message,
        });
      });
  }

  syncDeleteInBackground(userId: string, txId: string): void {
    const settings = getOrCreateUserSettings(userId);
    if (!settings.sheet_url) {
      return;
    }
    const validation = validateAppsScriptUrl(settings.sheet_url);
    if (!validation.valid) {
      return;
    }

    const provider = this.getProvider(settings.sheet_provider);
    void provider
      .deleteTransaction({provider: settings.sheet_provider, sheetUrl: validation.normalizedUrl}, txId)
      .then(() => {
        updateUserSettingsRecord(userId, {
          sheet_status: 'connected',
          last_synced_at: new Date().toISOString(),
          last_sync_error: null,
        });
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : 'Background delete sync failed.';
        updateUserSettingsRecord(userId, {
          sheet_status: 'error',
          last_sync_error: message,
        });
      });
  }
}

export const sheetSyncService = new SheetSyncService();
