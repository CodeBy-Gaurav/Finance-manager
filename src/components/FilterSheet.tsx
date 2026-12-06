import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {RotateCcw, SlidersHorizontal, X} from 'lucide-react';
import type {DateFilterPreset, TransactionFilter, TransactionType} from '../../shared/types';
import {getTodayIso, MONTH_NAMES} from '../lib/format';

interface FilterSheetProps {
  open: boolean;
  filter: TransactionFilter;
  showTypeFilter: boolean;
  onClose: () => void;
  onApply: (nextFilter: TransactionFilter) => void;
}

const QUICK_PRESETS: Array<{value: DateFilterPreset; label: string}> = [
  {value: 'all', label: 'All Time'},
  {value: 'this_month', label: 'This Month'},
  {value: 'last_30_days', label: 'Last 30 Days'},
  {value: 'last_90_days', label: 'Last 90 Days'},
];

const TYPE_OPTIONS: Array<{value: 'all' | TransactionType; label: string}> = [
  {value: 'all', label: 'All'},
  {value: 'credit', label: 'Credit Only'},
  {value: 'debit', label: 'Debit Only'},
];

export const FilterSheet: React.FC<FilterSheetProps> = ({
  open,
  filter,
  showTypeFilter,
  onClose,
  onApply,
}) => {
  const now = new Date();
  const defaultMonth = String(now.getMonth() + 1).padStart(2, '0');
  const defaultYear = String(now.getFullYear());
  const currentYear = now.getFullYear();
  const years = Array.from({length: 7}, (_, idx) => String(currentYear - idx));

  const [draft, setDraft] = useState<TransactionFilter>(filter);

  useEffect(() => {
    if (open) {
      setDraft({
        ...filter,
        month: filter.month || defaultMonth,
        year: filter.year || defaultYear,
        fromDate: filter.fromDate || '',
        toDate: filter.toDate || getTodayIso(),
      });
    }
  }, [open, filter, defaultMonth, defaultYear]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const handleReset = () => {
    const resetFilter: TransactionFilter = {
      preset: 'all',
      type: 'all',
    };
    onApply(resetFilter);
    onClose();
  };

  const handleApply = () => {
    onApply(draft);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="filter-sheet-title"
        >
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.16}}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onClose}
          />

          <motion.div
            initial={{opacity: 0, y: 36}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: 36}}
            transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
            className="relative z-10 flex max-h-[90dvh] w-full flex-col rounded-t-3xl bg-white shadow-xl dark:border dark:border-slate-800 dark:bg-[#111922] md:max-w-md md:rounded-2xl"
          >
            <div className="pt-3 pb-1 md:hidden">
              <div className="mx-auto h-1.5 w-10 rounded-full bg-slate-200 dark:bg-slate-700" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800/90 md:px-6 md:py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <SlidersHorizontal className="h-4 w-4" />
                </div>
                <h2
                  id="filter-sheet-title"
                  className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  Filter Transactions
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close filters"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 md:px-6">
              {/* Quick Presets */}
              <div>
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Quick Presets
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {QUICK_PRESETS.map((preset) => {
                    const active = draft.preset === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setDraft((prev) => ({...prev, preset: preset.value}))}
                        className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'border-emerald-800 bg-emerald-50 text-emerald-900 dark:border-emerald-500/60 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-[#0C1219] dark:text-slate-300 dark:hover:border-slate-700 dark:hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Specific Month */}
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Specific Month
                  </p>
                  {draft.preset === 'specific_month' && (
                    <span className="text-xs font-medium text-emerald-800 dark:text-emerald-400">
                      Selected
                    </span>
                  )}
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <select
                    aria-label="Select month"
                    value={draft.month || defaultMonth}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        preset: 'specific_month',
                        month: e.target.value,
                        year: prev.year || defaultYear,
                      }))
                    }
                    className={`min-h-[44px] rounded-xl border bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 dark:bg-[#0C1219] dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500/20 ${
                      draft.preset === 'specific_month'
                        ? 'border-emerald-800 dark:border-emerald-500/60'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {MONTH_NAMES.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Select year"
                    value={draft.year || defaultYear}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        preset: 'specific_month',
                        year: e.target.value,
                        month: prev.month || defaultMonth,
                      }))
                    }
                    className={`min-h-[44px] rounded-xl border bg-white px-3 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 dark:bg-[#0C1219] dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500/20 ${
                      draft.preset === 'specific_month'
                        ? 'border-emerald-800 dark:border-emerald-500/60'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {years.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Custom Date Range */}
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Custom Date Range
                  </p>
                  {draft.preset === 'custom' && (
                    <span className="text-xs font-medium text-emerald-800 dark:text-emerald-400">
                      Selected
                    </span>
                  )}
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="filter-from-date"
                      className="block text-xs text-slate-500 dark:text-slate-400"
                    >
                      From Date
                    </label>
                    <input
                      id="filter-from-date"
                      type="date"
                      value={draft.fromDate || ''}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          preset: 'custom',
                          fromDate: e.target.value,
                        }))
                      }
                      className={`mt-1 min-h-[44px] w-full rounded-xl border bg-white px-3 font-mono text-xs text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 dark:bg-[#0C1219] dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500/20 ${
                        draft.preset === 'custom'
                          ? 'border-emerald-800 dark:border-emerald-500/60'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="filter-to-date"
                      className="block text-xs text-slate-500 dark:text-slate-400"
                    >
                      To Date
                    </label>
                    <input
                      id="filter-to-date"
                      type="date"
                      value={draft.toDate || ''}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          preset: 'custom',
                          toDate: e.target.value,
                        }))
                      }
                      className={`mt-1 min-h-[44px] w-full rounded-xl border bg-white px-3 font-mono text-xs text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 dark:bg-[#0C1219] dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500/20 ${
                        draft.preset === 'custom'
                          ? 'border-emerald-800 dark:border-emerald-500/60'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    />
                  </div>
                </div>
              </div>

              {/* Type Filter (Transactions Tab) */}
              {showTypeFilter && (
                <div>
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Transaction Type
                  </p>
                  <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-[#090E14]">
                    {TYPE_OPTIONS.map((opt) => {
                      const active = draft.type === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setDraft((prev) => ({...prev, type: opt.value}))}
                          className={`min-h-[40px] rounded-lg px-2 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-white text-slate-900 shadow-xs dark:bg-[#182430] dark:text-slate-100'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="grid grid-cols-2 gap-3 border-t border-slate-100 px-5 py-4 pb-safe dark:border-slate-800/90 md:px-6 md:pb-4">
              <button
                type="button"
                onClick={handleReset}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-[#16202B] dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="min-h-[46px] rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-900 whitespace-nowrap dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                Apply Filter
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
