import React, {useState} from 'react';
import {Eye, EyeOff} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';

interface PrivateAmountProps {
  formattedAmount: string;
  label: string;
  loading?: boolean;
  tone?: 'dark-hero' | 'light-credit' | 'light-debit';
  size?: 'hero' | 'kpi';
  dotCount?: number;
  className?: string;
}

/**
 * Privacy-first financial amount display.
 * Masked as crisp dots by default; tapping EITHER the dots or the eye toggle button
 * reveals or masks that specific figure independently.
 */
export const PrivateAmount: React.FC<PrivateAmountProps> = ({
  formattedAmount,
  label,
  loading = false,
  tone = 'dark-hero',
  size = 'hero',
  dotCount = 6,
  className = '',
}) => {
  const [revealed, setRevealed] = useState(false);

  const toggle = () => setRevealed((prev) => !prev);

  const dots = '•'.repeat(dotCount);

  const valueTextClass =
    size === 'hero'
      ? 'font-mono text-3xl font-bold tracking-tight tabular-nums sm:text-4xl'
      : 'font-mono text-lg font-bold tracking-tight tabular-nums sm:text-xl';

  const colorClass =
    tone === 'dark-hero'
      ? 'text-white'
      : tone === 'light-credit'
        ? 'text-emerald-800 dark:text-emerald-400'
        : 'text-rose-700 dark:text-rose-400';

  const dotColorClass =
    tone === 'dark-hero'
      ? 'text-emerald-100/80 tracking-[0.22em]'
      : tone === 'light-credit'
        ? 'text-emerald-800/55 tracking-[0.2em] dark:text-emerald-400/60'
        : 'text-rose-700/55 tracking-[0.2em] dark:text-rose-400/60';

  const eyeBtnClass =
    tone === 'dark-hero'
      ? 'h-10 w-10 rounded-xl bg-white/10 text-emerald-100 hover:bg-white/20 focus-visible:ring-emerald-300'
      : tone === 'light-credit'
        ? 'h-8 w-8 rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 focus-visible:ring-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25'
        : 'h-8 w-8 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 focus-visible:ring-rose-600 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25';

  const iconSizeClass = size === 'hero' ? 'h-4.5 w-4.5' : 'h-4 w-4';

  if (loading) {
    return (
      <div
        className={`animate-pulse rounded-xl ${
          size === 'hero'
            ? 'h-10 w-44 bg-white/10'
            : 'h-7 w-24 bg-slate-100 dark:bg-slate-800'
        }`}
      />
    );
  }

  return (
    <div className={`flex items-center justify-between gap-2 ${className}`}>
      <button
        type="button"
        onClick={toggle}
        aria-label={revealed ? `Hide ${label}` : `Reveal ${label}`}
        aria-pressed={revealed}
        className="group flex min-h-[38px] min-w-0 items-center rounded-lg text-left transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
      >
        <AnimatePresence mode="wait" initial={false}>
          {revealed ? (
            <motion.span
              key="revealed"
              initial={{opacity: 0, y: 2}}
              animate={{opacity: 1, y: 0}}
              exit={{opacity: 0, y: -2}}
              transition={{duration: 0.14}}
              className={`truncate ${valueTextClass} ${colorClass}`}
            >
              {formattedAmount}
            </motion.span>
          ) : (
            <motion.span
              key="masked"
              initial={{opacity: 0, y: 2}}
              animate={{opacity: 1, y: 0}}
              exit={{opacity: 0, y: -2}}
              transition={{duration: 0.14}}
              className={`select-none ${valueTextClass} ${dotColorClass}`}
            >
              {dots}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <button
        type="button"
        onClick={toggle}
        aria-label={revealed ? `Hide ${label}` : `Show ${label}`}
        title={revealed ? `Hide ${label}` : `Show ${label}`}
        aria-pressed={revealed}
        className={`flex shrink-0 items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 ${eyeBtnClass}`}
      >
        {revealed ? <EyeOff className={iconSizeClass} /> : <Eye className={iconSizeClass} />}
      </button>
    </div>
  );
};
