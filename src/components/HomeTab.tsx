import React from 'react';
import {
  ArrowRight,
  Minus,
  Plus,
  SlidersHorizontal,
  Wallet,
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
  isDateFilterActive,
} from '../lib/format';
import {AppLogo} from './AppLogo';
import {PrivateAmount} from './PrivateAmount';
import {ThemeToggle} from './ThemeToggle';
import {TransactionRow} from './TransactionRow';

interface HomeTabProps {
  transactions: Transaction[];
  summary: TransactionsSummary;
  currency: CurrencyCode;
  filter: TransactionFilter;
  loading: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenFilter: () => void;
  onClearDateFilter: () => void;
  onOpenCredit: () => void;
  onOpenDebit: () => void;
  onSelectTransaction: (tx: Transaction) => void;
  onViewAll: () => void;
}

export const HomeTab: React.FC<HomeTabProps> = ({
  transactions,
  summary,
  currency,
  filter,
  loading,
  theme,
  onToggleTheme,
  onOpenFilter,
  onClearDateFilter,
  onOpenCredit,
  onOpenDebit,
  onSelectTransaction,
  onViewAll,
}) => {
  const filterActive = isDateFilterActive(filter);
  const filterLabel = formatDateFilterLabel(filter);
  const recentFive = transactions.slice(0, 5);

  return (
    <div className="flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200/80 bg-slate-50/90 px-4 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#090E14]/90 md:static md:h-auto md:border-b-0 md:bg-transparent md:px-0 md:pb-6 md:backdrop-blur-none dark:md:bg-transparent">
        <div className="md:hidden">
          <AppLogo variant="compact" />
        </div>
        <div className="hidden md:block">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Overview
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {filterLabel ? `Showing ledger activity for ${filterLabel}` : 'Your personal wealth ledger'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          <button
            type="button"
            onClick={onOpenFilter}
            aria-label="Filter by date"
            className="relative flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50/80 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 whitespace-nowrap shrink-0 dark:border-slate-800 dark:bg-[#111922] dark:text-slate-200 dark:hover:border-slate-700 dark:hover:bg-[#16202B] dark:hover:text-white"
          >
            <SlidersHorizontal className="h-4 w-4 text-slate-500 dark:text-slate-400" />
            <span>Filter</span>
            {filterActive && (
              <span
                className="h-2 w-2 rounded-full bg-emerald-600 dark:bg-emerald-400"
                aria-label="Date filter active"
              />
            )}
          </button>
        </div>
      </header>

      <div className="space-y-5 px-4 pt-4 pb-6 md:px-0 md:pt-0">
        {/* Compact Dismissible Active Filter Pill */}
        {filterActive && filterLabel && (
          <div className="flex items-center">
            <button
              type="button"
              onClick={onClearDateFilter}
              aria-label={`Clear ${filterLabel} filter`}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-medium text-emerald-900 transition-colors hover:bg-emerald-100 whitespace-nowrap dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
            >
              <span>{filterLabel}</span>
              <X className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300" />
            </button>
          </div>
        )}

        {/* Clean Hero Balance Card — Total Balance Only (Privacy Masked by Default) */}
        <section
          aria-label="Total balance"
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F2420] via-[#0B4232] to-[#142830] p-6 text-white shadow-lg shadow-emerald-950/15 ring-1 ring-white/10 dark:from-[#0C1D1A] dark:via-[#0A3026] dark:to-[#101E26] dark:shadow-black/40 dark:ring-emerald-400/15"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-emerald-400/15 blur-3xl"
          />

          <div className="relative">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium tracking-wide text-emerald-100/80">
                Total Balance
              </p>
              <span className="text-xs text-emerald-200/75 whitespace-nowrap">
                {filterLabel || 'All Time'}
              </span>
            </div>

            <div className="mt-3">
              <PrivateAmount
                formattedAmount={formatCurrency(summary.balance, currency)}
                label="Total Balance"
                loading={loading}
                tone="dark-hero"
                size="hero"
                dotCount={6}
              />
            </div>

            <p className="mt-3 text-xs text-emerald-200/65">
              Tap dots or the eye icon to reveal balance
            </p>
          </div>
        </section>

        {/* Primary Action Buttons */}
        <section aria-label="Quick actions" className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onOpenCredit}
            className="group flex min-h-[64px] items-center gap-3 rounded-2xl border border-emerald-200/80 bg-white px-4 py-3.5 text-left shadow-2xs transition-all hover:border-emerald-300 hover:bg-emerald-50/40 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 dark:border-emerald-500/25 dark:bg-[#111922] dark:hover:border-emerald-500/45 dark:hover:bg-[#142222]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-800 text-white shadow-xs transition-transform group-hover:scale-105 dark:bg-emerald-600">
              <Plus className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div className="min-w-0">
              <span className="block font-display text-sm font-bold text-slate-900 whitespace-nowrap dark:text-slate-100">
                Credit
              </span>
              <span className="block text-xs text-slate-500 whitespace-nowrap dark:text-slate-400">
                Money in
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenDebit}
            className="group flex min-h-[64px] items-center gap-3 rounded-2xl border border-rose-200/80 bg-white px-4 py-3.5 text-left shadow-2xs transition-all hover:border-rose-300 hover:bg-rose-50/40 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:border-rose-500/25 dark:bg-[#111922] dark:hover:border-rose-500/45 dark:hover:bg-[#22141B]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-700 text-white shadow-xs transition-transform group-hover:scale-105 dark:bg-rose-600">
              <Minus className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <div className="min-w-0">
              <span className="block font-display text-sm font-bold text-slate-900 whitespace-nowrap dark:text-slate-100">
                Debit
              </span>
              <span className="block text-xs text-slate-500 whitespace-nowrap dark:text-slate-400">
                Money out
              </span>
            </div>
          </button>
        </section>

        {/* Recent Activity */}
        <section aria-label="Recent activity" className="pt-1">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Recent Activity
            </h2>
            <button
              type="button"
              onClick={onViewAll}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 py-1 text-sm font-medium text-emerald-800 transition-colors hover:bg-emerald-50 hover:text-emerald-900 whitespace-nowrap dark:text-emerald-400 dark:hover:bg-emerald-500/10 dark:hover:text-emerald-300"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800/90 dark:bg-[#111922]">
            {loading ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {[0, 1, 2].map((idx) => (
                  <div key={idx} className="flex items-center gap-3.5 px-4 py-3.5">
                    <div className="h-10 w-10 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-32 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                      <div className="h-3 w-24 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                    </div>
                    <div className="h-4 w-20 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                  </div>
                ))}
              </div>
            ) : recentFive.length === 0 ? (
              <div className="px-6 py-11 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800/80 dark:text-slate-400">
                  <Wallet className="h-6 w-6" />
                </div>
                <h3 className="mt-3.5 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {filterActive ? 'No transactions in this period' : 'Your ledger is ready'}
                </h3>
                <p className="mx-auto mt-1 max-w-xs text-sm text-slate-500 dark:text-slate-400">
                  {filterActive
                    ? 'Try widening your date filter or log a new transaction.'
                    : 'Tap Credit or Debit above to log your first entry.'}
                </p>
                {filterActive && (
                  <button
                    type="button"
                    onClick={onClearDateFilter}
                    className="mt-4 min-h-[40px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#16202B] dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Show All Time
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {recentFive.map((tx) => (
                  <TransactionRow
                    key={tx.id}
                    transaction={tx}
                    currency={currency}
                    showDate
                    onSelect={onSelectTransaction}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
