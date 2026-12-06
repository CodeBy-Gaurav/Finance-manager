export type TransactionType = 'credit' | 'debit';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export type SheetStatus = 'not_connected' | 'connected' | 'error';

export type SheetProviderType = 'apps_script' | 'google_oauth';

export interface Transaction {
  id: string;
  user_id: string;
  type: TransactionType;
  amount: number;
  party_or_reason: string;
  date: string; // YYYY-MM-DD
  note: string;
  created_at: string;
  updated_at: string;
}

export interface TransactionInput {
  type: TransactionType;
  amount: number;
  party_or_reason: string;
  date: string;
  note?: string;
}

export interface UserSettings {
  user_id: string;
  currency: CurrencyCode;
  sheet_provider: SheetProviderType;
  sheet_url: string | null;
  sheet_status: SheetStatus;
  last_synced_at: string | null;
  last_sync_error: string | null;
  updated_at: string;
}

export type DateFilterPreset =
  | 'all'
  | 'this_month'
  | 'last_30_days'
  | 'last_90_days'
  | 'specific_month'
  | 'custom';

export interface TransactionFilter {
  preset: DateFilterPreset;
  month?: string; // '01'..'12'
  year?: string; // '2026'
  fromDate?: string; // YYYY-MM-DD
  toDate?: string; // YYYY-MM-DD
  type: 'all' | TransactionType;
}

export interface TransactionsSummary {
  totalCredit: number;
  totalDebit: number;
  balance: number;
  count: number;
}

export interface TransactionsResponse {
  transactions: Transaction[];
  summary: TransactionsSummary;
}

export interface SyncResult {
  ok: boolean;
  pushed: number;
  imported: number;
  updated: number;
  message: string;
  syncedAt: string | null;
}

export interface TestConnectionResult {
  ok: boolean;
  message: string;
  sheetName?: string;
}
