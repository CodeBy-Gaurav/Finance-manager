import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ReceiptText,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  CurrencyCode,
  Transaction,
  TransactionFilter,
  TransactionsSummary,
} from '../../shared/types';
import type {ThemeMode} from '../hooks/useTheme';
import {
  formatCurrency,
  formatDateFilterLabel,
  groupTransactionsByDate,
  isAnyFilterActive,
} from '../lib/format';
import {PrivateAmount} from './PrivateAmount';
import {ThemeToggle} from './ThemeToggle';
import {TransactionRow} from './TransactionRow';

interface TransactionsTabProps {
  transactions: Transaction[];
  summary: TransactionsSummary;
  currency: CurrencyCode;
  filter: TransactionFilter;
  searchQuery: string;
  loading: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSearchChange: (q: string) => void;
  onOpenFilter: () => void;
  onClearDateFilter: () => void;
  onClearTypeFilter: () => void;
  onResetAllFilters: () => void;
  onSelectTransaction: (tx: Transaction) => void;
  onOpenCredit: () => void;
  onOpenDebit: () => void;
}

export const TransactionsTab: React.FC<TransactionsTabProps> = ({
  transactions,
  summary,
  currency,
  filter,
  searchQuery,
  loading,
  theme,
  onToggleTheme,
  onSearchChange,
  onOpenFilter,
  onClearDateFilter,
  onClearTypeFilter,
  onResetAllFilters,
  onSelectTransaction,
  onOpenCredit,
  onOpenDebit,
}) => {
  const anyFilterActive = isAnyFilterActive(filter, true);
  const dateLabel = formatDateFilterLabel(filter);
  const typeLabel =
    filter.type === 'credit' ? 'Credit Only' : filter.type === 'debit' ? 'Debit Only' : null;
  const groups = groupTransactionsByDate(transactions);

  return (
    <div className="flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200/80 bg-slate-50/90 px-4 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#090E14]/90 md:static md:h-auto md:border-b-0 md:bg-transparent md:px-0 md:pb-6 md:backdrop-blur-none dark:md:bg-transparent">
        <div>
          <h1 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 md:text-2xl">
            Transactions
          </h1>
          <p className="hidden text-sm text-slate-500 dark:text-slate-400 md:block">
            {summary.count === 1 ? '1 entry' : `${summary.count} entries`}
            {dateLabel ? ` · ${dateLabel}` : ' · All Time'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          <button
            type="button"
            onClick={onOpenFilter}
            aria-label="Filter transactions"
            className="relative flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50/80 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-[#111922] dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-[#16202B] dark:hover:text-white"
          >
            <SlidersHorizontal className="h-4 w-4 text-slate-500 dark:text-slate-400" />
            <span>Filter</span>
            {anyFilterActive && (
              <span
                className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400"
                aria-label="Filters active"
              />
            )}
          </button>
        </div>
      </header>

      <div className="space-y-4 px-4 pt-4 pb-6 md:px-0 md:pt-0">
        {/* Active Filter Pills */}
        {(dateLabel || typeLabel) && (
          <div className="flex flex-wrap items-center gap-2">
            {dateLabel && (
              <button
                type="button"
                onClick={onClearDateFilter}
                aria-label={`Remove ${dateLabel} filter`}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-medium text-emerald-900 transition-colors hover:bg-emerald-100 whitespace-nowrap dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
              >
                <span>{dateLabel}</span>
                <X className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300" />
              </button>
            )}
            {typeLabel && (
              <button
                type="button"
                onClick={onClearTypeFilter}
                aria-label={`Remove ${typeLabel} filter`}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-[#111922] dark:text-slate-200 dark:hover:bg-[#16202B]"
              >
                <span>{typeLabel}</span>
                <X className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
              </button>
            )}
          </div>
        )}

        {/* 2 KPI Cards — Privacy Masked by Default with Individual Tap/Eye Toggles */}
        <section aria-label="Period totals" className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-slate-800/90 dark:bg-[#111922]">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-400">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-400">
                <ArrowDownLeft className="h-3.5 w-3.5 shrink-0" />
              </span>
              <span className="truncate">Total Credit</span>
            </div>
            <div className="mt-2.5">
              <PrivateAmount
                formattedAmount={formatCurrency(summary.totalCredit, currency)}
                label="Total Credit"
                loading={loading}
                tone="light-credit"
                size="kpi"
                dotCount={4}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs dark:border-slate-800/90 dark:bg-[#111922]">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-400">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400">
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
              </span>
              <span className="truncate">Total Debit</span>
            </div>
            <div className="mt-2.5">
              <PrivateAmount
                formattedAmount={formatCurrency(summary.totalDebit, currency)}
                label="Total Debit"
                loading={loading}
                tone="light-debit"
                size="kpi"
                dotCount={4}
              />
            </div>
          </div>
        </section>

        {/* Live Search Input */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search party, reason, or note..."
            aria-label="Search transactions"
            className="min-h-[46px] w-full rounded-xl border border-slate-200/90 bg-white pl-10 pr-10 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 dark:border-slate-800 dark:bg-[#111922] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-emerald-500 dark:focus:ring-emerald-500/20"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Grouped Transaction List */}
        {loading ? (
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white divide-y divide-slate-100 dark:border-slate-800/90 dark:bg-[#111922] dark:divide-slate-800/80">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="flex items-center gap-3.5 px-4 py-3.5">
                <div className="h-10 w-10 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-36 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                  <div className="h-3 w-24 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                </div>
                <div className="h-4 w-20 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
              </div>
            ))}
          </div>
        ) : groups.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white px-6 py-12 text-center shadow-2xs dark:border-slate-800/90 dark:bg-[#111922]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800/80 dark:text-slate-400">
              <ReceiptText className="h-6 w-6" />
            </div>
            <h2 className="mt-3.5 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              {searchQuery || anyFilterActive
                ? 'No matching transactions'
                : 'No transactions yet'}
            </h2>
            <p className="mx-auto mt-1 max-w-xs text-sm text-slate-500 dark:text-slate-400">
              {searchQuery || anyFilterActive
                ? 'Adjust your search term or clear active filters to see your records.'
                : 'Add your first credit or debit to build your Finance Manager ledger.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {searchQuery || anyFilterActive ? (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    onResetAllFilters();
                  }}
                  className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#16202B] dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Clear Filters
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onOpenCredit}
                    className="min-h-[42px] rounded-xl bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    + Add Credit
                  </button>
                  <button
                    type="button"
                    onClick={onOpenDebit}
                    className="min-h-[42px] rounded-xl bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 dark:bg-rose-600 dark:hover:bg-rose-500"
                  >
                    − Add Debit
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {groups.map((group) => (
              <section key={group.date} aria-label={group.heading}>
                <div className="mb-2 flex items-center justify-between px-1">
                  <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {group.heading}
                  </h2>
                  <span className="font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500">
                    {group.items.length === 1 ? '1 item' : `${group.items.length} items`}
                  </span>
                </div>
                <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs divide-y divide-slate-100 dark:border-slate-800/90 dark:bg-[#111922] dark:divide-slate-800/80">
                  {group.items.map((tx) => (
                    <TransactionRow
                      key={tx.id}
                      transaction={tx}
                      currency={currency}
                      onSelect={onSelectTransaction}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
