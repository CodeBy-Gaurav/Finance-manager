import React from 'react';
import {ArrowDownLeft, ArrowUpRight} from 'lucide-react';
import type {CurrencyCode, Transaction} from '../../shared/types';
import {
  formatShortDate,
  formatSignedTransactionAmount,
  formatTimeFromIso,
} from '../lib/format';

interface TransactionRowProps {
  transaction: Transaction;
  currency: CurrencyCode;
  showDate?: boolean;
  onSelect: (tx: Transaction) => void;
}

export const TransactionRow: React.FC<TransactionRowProps> = ({
  transaction,
  currency,
  showDate = false,
  onSelect,
}) => {
  const isCredit = transaction.type === 'credit';
  const timeLabel = formatTimeFromIso(transaction.created_at);

  return (
    <button
      type="button"
      onClick={() => onSelect(transaction)}
      className="group flex min-h-[64px] w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-slate-50 active:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600 dark:hover:bg-white/[0.03] dark:active:bg-white/[0.06]"
    >
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
          isCredit
            ? 'bg-emerald-50 text-emerald-800 group-hover:bg-emerald-100/80 dark:bg-emerald-500/12 dark:text-emerald-400 dark:group-hover:bg-emerald-500/20'
            : 'bg-rose-50 text-rose-700 group-hover:bg-rose-100/80 dark:bg-rose-500/12 dark:text-rose-400 dark:group-hover:bg-rose-500/20'
        }`}
        aria-hidden="true"
      >
        {isCredit ? <ArrowDownLeft className="h-4.5 w-4.5" /> : <ArrowUpRight className="h-4.5 w-4.5" />}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
          {transaction.party_or_reason}
        </p>
        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <span
            className={
              isCredit
                ? 'font-medium text-emerald-800 dark:text-emerald-400'
                : 'font-medium text-rose-700 dark:text-rose-400'
            }
          >
            {isCredit ? 'Credit' : 'Debit'}
          </span>
          {showDate && (
            <>
              <span aria-hidden="true">·</span>
              <span className="shrink-0 font-mono tabular-nums">{formatShortDate(transaction.date)}</span>
            </>
          )}
          {!showDate && timeLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span className="shrink-0 font-mono tabular-nums">{timeLabel}</span>
            </>
          )}
          {transaction.note && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{transaction.note}</span>
            </>
          )}
        </div>
      </div>

      <div className="shrink-0 text-right">
        <p
          className={`font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${
            isCredit
              ? 'text-emerald-800 dark:text-emerald-400'
              : 'text-rose-700 dark:text-rose-400'
          }`}
        >
          {formatSignedTransactionAmount(transaction.amount, transaction.type, currency)}
        </p>
      </div>
    </button>
  );
};
