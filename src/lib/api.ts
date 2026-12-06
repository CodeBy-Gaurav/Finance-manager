import type {
  CurrencyCode,
  SyncResult,
  TestConnectionResult,
  Transaction,
  TransactionInput,
  TransactionsResponse,
  TransactionType,
  UserSettings,
} from '../../shared/types';
import {getInMemoryAuthToken} from './authClient';

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'FinanceManager');
  const bearerToken = getInMemoryAuthToken();
  if (bearerToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${bearerToken}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  });

  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const message =
      typeof data.error === 'string'
        ? data.error
        : typeof (data.result as Record<string, unknown> | undefined)?.message === 'string'
          ? String((data.result as Record<string, unknown>).message)
          : `Request failed (${response.status})`;
    throw new Error(message);
  }

  return data as T;
}

export interface FetchTransactionsParams {
  fromDate?: string;
  toDate?: string;
  type?: 'all' | TransactionType;
  search?: string;
  limit?: number;
}

export function fetchTransactions(params: FetchTransactionsParams = {}): Promise<TransactionsResponse> {
  const query = new URLSearchParams();
  if (params.fromDate) query.set('fromDate', params.fromDate);
  if (params.toDate) query.set('toDate', params.toDate);
  if (params.type && params.type !== 'all') query.set('type', params.type);
  if (params.search?.trim()) query.set('search', params.search.trim());
  if (params.limit) query.set('limit', String(params.limit));

  const qs = query.toString();
  return apiRequest<TransactionsResponse>(`/api/transactions${qs ? `?${qs}` : ''}`);
}

export function createTransaction(input: TransactionInput): Promise<{transaction: Transaction}> {
  return apiRequest<{transaction: Transaction}>('/api/transactions', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateTransaction(
  id: string,
  input: TransactionInput
): Promise<{transaction: Transaction}> {
  return apiRequest<{transaction: Transaction}>(`/api/transactions/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export function deleteTransaction(id: string): Promise<{deleted: boolean; id: string}> {
  return apiRequest<{deleted: boolean; id: string}>(`/api/transactions/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function fetchSettings(): Promise<{settings: UserSettings}> {
  return apiRequest<{settings: UserSettings}>('/api/settings');
}

export function updateSettings(patch: {
  currency?: CurrencyCode;
  sheet_url?: string | null;
}): Promise<{settings: UserSettings}> {
  return apiRequest<{settings: UserSettings}>('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(patch),
  });
}

export function testSheetConnection(
  sheetUrl?: string
): Promise<{result: TestConnectionResult; settings: UserSettings}> {
  return apiRequest<{result: TestConnectionResult; settings: UserSettings}>('/api/sync/test', {
    method: 'POST',
    body: JSON.stringify(sheetUrl ? {sheet_url: sheetUrl} : {}),
  });
}

export function syncSheetNow(): Promise<{result: SyncResult; settings: UserSettings}> {
  return apiRequest<{result: SyncResult; settings: UserSettings}>('/api/sync/now', {
    method: 'POST',
  });
}
