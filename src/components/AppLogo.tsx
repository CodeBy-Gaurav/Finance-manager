import React, {useState} from 'react';

/**
 * Centralized brand & icon asset paths so swapping logos or PWA icons later
 * requires editing only this config and files inside public/icons/.
 */
export const APP_BRAND = {
  name: 'Finance Manager',
  shortName: 'Finance Mgr',
  tagline: 'Personal Wealth Ledger',
  logoSrc: '/src/assets/images/fm_monogram_logo_1796551007747.jpg',
  icons: {
    svg: '/icons/icon.svg',
    icon192: '/icons/icon-192x192.png',
    icon512: '/icons/icon-512x512.png',
    maskable512: '/icons/icon-maskable-512x512.png',
    appleTouch: '/icons/apple-touch-icon.png',
  },
} as const;

interface AppLogoProps {
  variant?: 'compact' | 'hero';
  showWordmark?: boolean;
  className?: string;
}

export const AppLogo: React.FC<AppLogoProps> = ({
  variant = 'compact',
  showWordmark = true,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (variant === 'hero') {
    return (
      <div className={`flex flex-col items-center text-center ${className}`}>
        <div className="h-20 w-20 overflow-hidden rounded-2xl border border-slate-200/80 bg-[#18242E] shadow-md shadow-slate-900/10 ring-1 ring-slate-900/5 dark:border-slate-700/80 dark:shadow-black/40 dark:ring-white/10">
          {!imgFailed ? (
            <img
              src={APP_BRAND.logoSrc}
              alt={`${APP_BRAND.name} monogram`}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#18242E] font-display text-2xl font-bold text-emerald-400">
              FM
            </div>
          )}
        </div>
        {showWordmark && (
          <div className="mt-4">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
              Finance <span className="text-emerald-800 dark:text-emerald-400">Manager</span>
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{APP_BRAND.tagline}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-2.5 shrink-0 ${className}`}>
      <div className="relative h-9 w-9 overflow-hidden rounded-xl border border-slate-200/80 bg-[#18242E] shadow-xs shrink-0 dark:border-slate-700/80">
        {!imgFailed ? (
          <img
            src={APP_BRAND.logoSrc}
            alt={`${APP_BRAND.name} monogram`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#18242E] font-display text-xs font-bold text-emerald-400">
            FM
          </div>
        )}
      </div>
      {showWordmark && (
        <span className="font-display text-base font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-50">
          Finance <span className="text-emerald-800 dark:text-emerald-400">Manager</span>
        </span>
      )}
    </div>
  );
};
