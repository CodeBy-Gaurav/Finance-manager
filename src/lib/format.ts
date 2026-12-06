import type {CurrencyCode, Transaction, TransactionFilter} from '../../shared/types';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
  locale: string;
}

export const CURRENCIES: CurrencyConfig[] = [
  {code: 'INR', symbol: '₹', label: '₹ INR', locale: 'en-IN'},
  {code: 'USD', symbol: '$', label: '$ USD', locale: 'en-US'},
  {code: 'EUR', symbol: '€', label: '€ EUR', locale: 'de-DE'},
  {code: 'GBP', symbol: '£', label: '£ GBP', locale: 'en-GB'},
];

export function getCurrencyConfig(code: CurrencyCode): CurrencyConfig {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

export function formatCurrency(amount: number, currency: CurrencyCode, showSign = false): string {
  const cfg = getCurrencyConfig(currency);
  const absAmount = Math.abs(amount);
  const formattedNumber = new Intl.NumberFormat(cfg.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(absAmount);

  if (amount < 0) {
    return `-${cfg.symbol}${formattedNumber}`;
  }
  if (showSign && amount > 0) {
    return `+${cfg.symbol}${formattedNumber}`;
  }
  return `${cfg.symbol}${formattedNumber}`;
}

export function formatSignedTransactionAmount(
  amount: number,
  type: 'credit' | 'debit',
  currency: CurrencyCode
): string {
  const cfg = getCurrencyConfig(currency);
  const formattedNumber = new Intl.NumberFormat(cfg.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(amount));
  return `${type === 'credit' ? '+' : '-'}${cfg.symbol}${formattedNumber}`;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function resolveDateFilterRange(filter: TransactionFilter): {
  fromDate?: string;
  toDate?: string;
} {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  switch (filter.preset) {
    case 'all':
      return {};
    case 'this_month': {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      return {fromDate: toIsoDate(start), toDate: toIsoDate(end)};
    }
    case 'last_30_days': {
      const start = new Date(today);
      start.setDate(start.getDate() - 29);
      return {fromDate: toIsoDate(start), toDate: toIsoDate(today)};
    }
    case 'last_90_days': {
      const start = new Date(today);
      start.setDate(start.getDate() - 89);
      return {fromDate: toIsoDate(start), toDate: toIsoDate(today)};
    }
    case 'specific_month': {
      const y = Number(filter.year) || today.getFullYear();
      const m = Number(filter.month) || today.getMonth() + 1;
      const start = new Date(y, m - 1, 1);
      const end = new Date(y, m, 0);
      return {fromDate: toIsoDate(start), toDate: toIsoDate(end)};
    }
    case 'custom':
      return {
        fromDate: filter.fromDate || undefined,
        toDate: filter.toDate || undefined,
      };
    default:
      return {};
  }
}

export const MONTH_NAMES = [
  {value: '01', label: 'January'},
  {value: '02', label: 'February'},
  {value: '03', label: 'March'},
  {value: '04', label: 'April'},
  {value: '05', label: 'May'},
  {value: '06', label: 'June'},
  {value: '07', label: 'July'},
  {value: '08', label: 'August'},
  {value: '09', label: 'September'},
  {value: '10', label: 'October'},
  {value: '11', label: 'November'},
  {value: '12', label: 'December'},
];

export function formatShortDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateFilterLabel(filter: TransactionFilter): string | null {
  switch (filter.preset) {
    case 'all':
      return null;
    case 'this_month':
      return 'This Month';
    case 'last_30_days':
      return 'Last 30 Days';
    case 'last_90_days':
      return 'Last 90 Days';
    case 'specific_month': {
      const monthName =
        MONTH_NAMES.find((m) => m.value === filter.month)?.label.slice(0, 3) ?? filter.month ?? '';
      return `${monthName} ${filter.year ?? ''}`.trim();
    }
    case 'custom': {
      if (filter.fromDate && filter.toDate) {
        return `${formatShortDate(filter.fromDate)} – ${formatShortDate(filter.toDate)}`;
      }
      if (filter.fromDate) return `From ${formatShortDate(filter.fromDate)}`;
      if (filter.toDate) return `Until ${formatShortDate(filter.toDate)}`;
      return 'Custom Range';
    }
    default:
      return null;
  }
}

export function isDateFilterActive(filter: TransactionFilter): boolean {
  return filter.preset !== 'all';
}

export function isAnyFilterActive(filter: TransactionFilter, includeType: boolean): boolean {
  return filter.preset !== 'all' || (includeType && filter.type !== 'all');
}

export function formatGroupDateHeading(isoDate: string): string {
  const todayIso = getTodayIso();
  if (isoDate === todayIso) return 'Today';

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (isoDate === toIsoDate(yesterday)) return 'Yesterday';

  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimeFromIso(isoTimestamp: string): string {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatRelativeSyncTime(isoTimestamp: string | null): string {
  if (!isoTimestamp) return 'Never';
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return 'Recently';
  return parsed.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function groupTransactionsByDate(
  transactions: Transaction[]
): Array<{date: string; heading: string; items: Transaction[]}> {
  const map = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    const existing = map.get(tx.date);
    if (existing) {
      existing.push(tx);
    } else {
      map.set(tx.date, [tx]);
    }
  }

  return Array.from(map.entries()).map(([date, items]) => ({
    date,
    heading: formatGroupDateHeading(date),
    items,
  }));
}

export const DEBIT_QUICK_REASONS = ['Food', 'Travel', 'Bills', 'Office', 'Shopping'];

export const GOOGLE_APPS_SCRIPT_CODE = `// Finance Manager — Google Sheets Sync Web App
// Columns: id | date | type | amount | party_or_reason | note | created_at

const SHEET_NAME = 'Transactions';
const HEADERS = ['id', 'date', 'type', 'amount', 'party_or_reason', 'note', 'created_at'];

function getLedgerSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'list';
    const sheet = getLedgerSheet();

    if (action === 'ping') {
      return jsonResponse({
        ok: true,
        sheetName: SpreadsheetApp.getActiveSpreadsheet().getName(),
        tab: sheet.getName(),
      });
    }

    const values = sheet.getDataRange().getValues();
    const rows = [];
    for (let i = 1; i < values.length; i++) {
      const r = values[i];
      if (!r[0] && !r[3] && !r[4]) continue;
      rows.push({
        id: String(r[0] || ''),
        date: r[1] instanceof Date ? Utilities.formatDate(r[1], Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(r[1] || ''),
        type: String(r[2] || '').toLowerCase(),
        amount: Number(r[3] || 0),
        party_or_reason: String(r[4] || ''),
        note: String(r[5] || ''),
        created_at: r[6] instanceof Date ? r[6].toISOString() : String(r[6] || ''),
      });
    }

    return jsonResponse({ ok: true, rows: rows });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');
    const sheet = getLedgerSheet();
    const action = body.action || 'upsert';

    if (action === 'delete') {
      const targetId = String(body.id || '');
      const values = sheet.getDataRange().getValues();
      for (let i = values.length - 1; i >= 1; i--) {
        if (String(values[i][0]) === targetId) {
          sheet.deleteRow(i + 1);
          break;
        }
      }
      return jsonResponse({ ok: true, deleted: targetId });
    }

    const incomingRows = action === 'bulk_upsert' && Array.isArray(body.rows)
      ? body.rows
      : (body.row ? [body.row] : []);

    const values = sheet.getDataRange().getValues();
    const rowIndexById = {};
    for (let i = 1; i < values.length; i++) {
      const existingId = String(values[i][0] || '');
      if (existingId) {
        rowIndexById[existingId] = i + 1;
      }
    }

    const rowsToAppend = [];
    for (let j = 0; j < incomingRows.length; j++) {
      const item = incomingRows[j];
      const rowValues = [
        String(item.id || ''),
        String(item.date || ''),
        String(item.type || ''),
        Number(item.amount || 0),
        String(item.party_or_reason || ''),
        String(item.note || ''),
        String(item.created_at || new Date().toISOString()),
      ];
      const existingRowNum = rowIndexById[rowValues[0]];
      if (existingRowNum) {
        sheet.getRange(existingRowNum, 1, 1, HEADERS.length).setValues([rowValues]);
      } else {
        rowsToAppend.push(rowValues);
      }
    }

    if (rowsToAppend.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, rowsToAppend.length, HEADERS.length).setValues(rowsToAppend);
    }

    return jsonResponse({ ok: true, count: incomingRows.length });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}`;
