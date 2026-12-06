import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  FileText,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CurrencyCode,
  Transaction,
  TransactionInput,
  TransactionType,
} from '../../shared/types';
import {DEBIT_QUICK_REASONS, getCurrencyConfig, getTodayIso} from '../lib/format';

interface TransactionSheetProps {
  open: boolean;
  initialType: TransactionType;
  editingTransaction: Transaction | null;
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (input: TransactionInput, editingId?: string) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export const TransactionSheet: React.FC<TransactionSheetProps> = ({
  open,
  initialType,
  editingTransaction,
  currency,
  onClose,
  onSave,
  onDelete,
}) => {
  const [type, setType] = useState<TransactionType>(initialType);
  const [amountStr, setAmountStr] = useState('');
  const [partyOrReason, setPartyOrReason] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currencyCfg = getCurrencyConfig(currency);

  useEffect(() => {
    if (!open) return;
    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmountStr(String(editingTransaction.amount));
      setPartyOrReason(editingTransaction.party_or_reason);
      setDate(editingTransaction.date);
      setNote(editingTransaction.note || '');
    } else {
      setType(initialType);
      setAmountStr('');
      setPartyOrReason('');
      setDate(getTodayIso());
      setNote('');
    }
    setConfirmingDelete(false);
    setError(null);
  }, [open, initialType, editingTransaction]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting && !deleting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, submitting, deleting, onClose]);

  const handleAmountChange = (raw: string) => {
    const cleaned = raw.replace(/,/g, '.').replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    if (parts.length > 2) return;
    if (parts[1] && parts[1].length > 2) return;
    setAmountStr(cleaned);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = Number(amountStr);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter an amount greater than 0.');
      return;
    }

    const trimmedParty = partyOrReason.trim();
    if (!trimmedParty) {
      setError(
        type === 'credit'
          ? 'Please enter who this credit is from or for.'
          : 'Please enter a reason or purpose for this debit.'
      );
      return;
    }

    if (!date) {
      setError('Please pick a date.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave(
        {
          type,
          amount: Math.round(parsedAmount * 100) / 100,
          party_or_reason: trimmedParty,
          date,
          note: note.trim(),
        },
        editingTransaction?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save transaction.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!editingTransaction || !onDelete) return;
    setError(null);
    setDeleting(true);
    try {
      await onDelete(editingTransaction.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete transaction.');
      setConfirmingDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  const isCredit = type === 'credit';

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tx-sheet-title"
        >
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.16}}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => !submitting && !deleting && onClose()}
          />

          <motion.div
            initial={{opacity: 0, y: 36}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: 36}}
            transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
            className="relative z-10 flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-white shadow-xl dark:border dark:border-slate-800 dark:bg-[#111922] md:max-w-md md:rounded-2xl"
          >
            {/* Mobile Drag Handle */}
            <div className="pt-3 pb-1 md:hidden">
              <div className="mx-auto h-1.5 w-10 rounded-full bg-slate-200 dark:bg-slate-700" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800/90 md:px-6 md:py-4">
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                    isCredit
                      ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-400'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400'
                  }`}
                >
                  {isCredit ? (
                    <ArrowDownLeft className="h-5 w-5" />
                  ) : (
                    <ArrowUpRight className="h-5 w-5" />
                  )}
                </div>
                <h2
                  id="tx-sheet-title"
                  className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  {editingTransaction
                    ? 'Edit Transaction'
                    : isCredit
                      ? 'Add Credit'
                      : 'Add Debit'}
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                disabled={submitting || deleting}
                aria-label="Close"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-y-auto px-5 py-5 md:px-6">
              {editingTransaction && (
                <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#090E14]">
                  <button
                    type="button"
                    onClick={() => setType('credit')}
                    className={`min-h-[40px] rounded-lg px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      isCredit
                        ? 'bg-white text-emerald-800 shadow-xs dark:bg-[#182430] dark:text-emerald-400'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    Credit (+)
                  </button>
                  <button
                    type="button"
                    onClick={() => setType('debit')}
                    className={`min-h-[40px] rounded-lg px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      !isCredit
                        ? 'bg-white text-rose-700 shadow-xs dark:bg-[#182430] dark:text-rose-400'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    Debit (−)
                  </button>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/12 dark:text-rose-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-4">
                {/* Amount */}
                <div>
                  <label
                    htmlFor="tx-amount"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Amount
                  </label>
                  <div className="relative mt-1.5">
                    <span
                      className={`pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-mono text-xl font-semibold ${
                        isCredit
                          ? 'text-emerald-800 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {currencyCfg.symbol}
                    </span>
                    <input
                      id="tx-amount"
                      type="text"
                      inputMode="decimal"
                      autoFocus={!editingTransaction}
                      value={amountStr}
                      onChange={(e) => handleAmountChange(e.target.value)}
                      placeholder="0.00"
                      required
                      className="min-h-[56px] w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-11 pr-4 font-mono text-2xl font-semibold tabular-nums text-slate-900 placeholder:text-slate-300 focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/20 dark:border-slate-800 dark:bg-[#0C1219] dark:text-slate-100 dark:placeholder:text-slate-600 dark:focus:border-emerald-500 dark:focus:bg-[#0C1219] dark:focus:ring-emerald-500/20"
                    />
                  </div>
                </div>

                {/* Party / Reason */}
                <div>
                  <label
                    htmlFor="tx-party"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    {isCredit ? 'From / For Whom' : 'Reason / Purpose'}
                  </label>
                  <input
                    id="tx-party"
                    type="text"
                    value={partyOrReason}
                    onChange={(e) => setPartyOrReason(e.target.value)}
                    placeholder={
                      isCredit
                        ? 'e.g., Salary, Client Invoice, Refund, Rahul'
                        : 'e.g., Groceries, Metro Pass, Electricity Bill'
                    }
                    maxLength={140}
                    required
                    className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 dark:border-slate-800 dark:bg-[#0C1219] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-emerald-500 dark:focus:ring-emerald-500/20"
                  />

                  {!isCredit && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Quick debit reasons">
                      {DEBIT_QUICK_REASONS.map((suggestion) => {
                        const selected = partyOrReason.trim().toLowerCase() === suggestion.toLowerCase();
                        return (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => setPartyOrReason(suggestion)}
                            className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                              selected
                                ? 'border-rose-700 bg-rose-50 text-rose-800 dark:border-rose-500/60 dark:bg-rose-500/15 dark:text-rose-300'
                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-[#0C1219] dark:text-slate-300 dark:hover:border-slate-700 dark:hover:text-white'
                            }`}
                          >
                            {suggestion}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Date */}
                <div>
                  <label
                    htmlFor="tx-date"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Date
                  </label>
                  <div className="relative mt-1.5">
                    <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                    <input
                      id="tx-date"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      required
                      className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 font-mono text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 dark:border-slate-800 dark:bg-[#0C1219] dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-500/20"
                    />
                  </div>
                </div>

                {/* Optional Note */}
                <div>
                  <label
                    htmlFor="tx-note"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Note <span className="font-normal text-slate-400 dark:text-slate-500">(optional)</span>
                  </label>
                  <div className="relative mt-1.5">
                    <FileText className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400 dark:text-slate-500" />
                    <textarea
                      id="tx-note"
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Add reference number, payment method, or context..."
                      maxLength={500}
                      className="w-full resize-none rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 dark:border-slate-800 dark:bg-[#0C1219] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-emerald-500 dark:focus:ring-emerald-500/20"
                    />
                  </div>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="mt-6 space-y-2.5 pb-safe md:pb-0">
                <button
                  type="submit"
                  disabled={submitting || deleting}
                  className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-60 dark:focus-visible:ring-offset-[#111922] ${
                    isCredit
                      ? 'bg-emerald-800 hover:bg-emerald-900 focus-visible:ring-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500'
                      : 'bg-rose-700 hover:bg-rose-800 focus-visible:ring-rose-500 dark:bg-rose-600 dark:hover:bg-rose-500'
                  }`}
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {editingTransaction
                      ? 'Save Changes'
                      : isCredit
                        ? 'Save Credit'
                        : 'Save Debit'}
                  </span>
                </button>

                {editingTransaction && onDelete && (
                  <div className="pt-1">
                    {!confirmingDelete ? (
                      <button
                        type="button"
                        onClick={() => setConfirmingDelete(true)}
                        disabled={submitting || deleting}
                        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-rose-700 transition-colors hover:border-rose-200 hover:bg-rose-50 dark:border-slate-800 dark:bg-[#0C1219] dark:text-rose-400 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/12"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span>Delete Transaction</span>
                      </button>
                    ) : (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 dark:border-rose-500/30 dark:bg-rose-500/12">
                        <p className="text-center text-xs font-medium text-rose-900 dark:text-rose-200">
                          Permanently delete this transaction?
                        </p>
                        <div className="mt-2.5 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmingDelete(false)}
                            disabled={deleting}
                            className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#16202B] dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleConfirmDelete}
                            disabled={deleting}
                            className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-rose-700 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-60 dark:bg-rose-600 dark:hover:bg-rose-500"
                          >
                            {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            <span>Confirm Delete</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
