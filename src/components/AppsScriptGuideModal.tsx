import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {Check, Copy, FileSpreadsheet, X} from 'lucide-react';
import {GOOGLE_APPS_SCRIPT_CODE} from '../lib/format';

interface AppsScriptGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  'Open Google Sheets, create a new spreadsheet, and go to Extensions → Apps Script.',
  'Delete any default code in Code.gs and paste the script below, then click Save.',
  'Click Deploy → New deployment → select Web app. Set "Execute as" to Me and "Who has access" to Anyone.',
  'Authorize when prompted, copy the Web App URL (ending in /exec), and paste it into Finance Manager Settings.',
];

export const AppsScriptGuideModal: React.FC<AppsScriptGuideModalProps> = ({open, onClose}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="apps-script-guide-title"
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
            className="relative z-10 flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-white shadow-xl dark:border dark:border-slate-800 dark:bg-[#111922] md:max-w-2xl md:rounded-2xl"
          >
            <div className="pt-3 pb-1 md:hidden">
              <div className="mx-auto h-1.5 w-10 rounded-full bg-slate-200 dark:bg-slate-700" />
            </div>

            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800/90 md:px-6 md:py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-400">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <h2
                  id="apps-script-guide-title"
                  className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  Google Sheet Sync Setup Guide
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close setup guide"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 md:px-6">
              <ol className="space-y-3">
                {STEPS.map((step, index) => (
                  <li key={index} className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-50 font-mono text-xs font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                      {index + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>

              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Apps Script Code (Columns: id, date, type, amount, party_or_reason, note, created_at)
                  </p>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-900 whitespace-nowrap dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy Script'}</span>
                  </button>
                </div>
                <pre className="max-h-72 overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 dark:border-slate-800 dark:bg-[#090E14]">
                  <code>{GOOGLE_APPS_SCRIPT_CODE}</code>
                </pre>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-4 pb-safe dark:border-slate-800/90 md:px-6 md:pb-4">
              <button
                type="button"
                onClick={handleCopy}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-[#16202B] dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-700 dark:text-emerald-400" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? 'Copied!' : 'Copy Code'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 whitespace-nowrap dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                Done
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
