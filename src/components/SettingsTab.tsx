import React, {useEffect, useState} from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  CloudOff,
  FileSpreadsheet,
  Loader2,
  LogOut,
  RefreshCw,
  Unlink,
  Wifi,
} from 'lucide-react';
import type {CurrencyCode, UserSettings} from '../../shared/types';
import type {ThemeMode} from '../hooks/useTheme';
import {CURRENCIES, formatRelativeSyncTime} from '../lib/format';
import {syncSheetNow, testSheetConnection, updateSettings} from '../lib/api';
import {AppsScriptGuideModal} from './AppsScriptGuideModal';
import {PWAInstallButton} from './PWAInstallButton';
import {ThemeToggle} from './ThemeToggle';

interface SettingsTabProps {
  user: {
    id: string;
    name: string;
    email: string;
  };
  settings: UserSettings;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSettingsUpdated: (next: UserSettings) => void;
  onTransactionsSynced: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onToast: (message: string, tone?: 'success' | 'error') => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  user,
  settings,
  theme,
  onToggleTheme,
  onSettingsUpdated,
  onTransactionsSynced,
  onSignOut,
  onToast,
}) => {
  const [sheetUrlInput, setSheetUrlInput] = useState(settings.sheet_url ?? '');
  const [savingUrl, setSavingUrl] = useState(false);
  const [testing, setTesting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [savingCurrency, setSavingCurrency] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    setSheetUrlInput(settings.sheet_url ?? '');
  }, [settings.sheet_url]);

  const userInitials =
    user.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'U';

  const handleSaveSheetUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setSyncFeedback(null);
    setSavingUrl(true);
    try {
      const trimmed = sheetUrlInput.trim();
      const {settings: updated} = await updateSettings({
        sheet_url: trimmed || null,
      });
      onSettingsUpdated(updated);
      setSyncFeedback({
        tone: 'success',
        message: trimmed
          ? 'Google Sheet URL saved. Click Test Connection to verify.'
          : 'Google Sheet disconnected.',
      });
      onToast(trimmed ? 'Sheet URL saved' : 'Sheet disconnected', 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to save Google Sheet URL.';
      setSyncFeedback({tone: 'error', message});
    } finally {
      setSavingUrl(false);
    }
  };

  const handleDisconnect = async () => {
    setSyncFeedback(null);
    setSavingUrl(true);
    try {
      const {settings: updated} = await updateSettings({sheet_url: null});
      onSettingsUpdated(updated);
      setSheetUrlInput('');
      onToast('Google Sheet disconnected', 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to disconnect sheet.';
      setSyncFeedback({tone: 'error', message});
    } finally {
      setSavingUrl(false);
    }
  };

  const handleTestConnection = async () => {
    setSyncFeedback(null);
    setTesting(true);
    try {
      const {result, settings: updated} = await testSheetConnection(
        sheetUrlInput.trim() || undefined
      );
      onSettingsUpdated(updated);
      setSyncFeedback({
        tone: result.ok ? 'success' : 'error',
        message: result.message,
      });
      if (result.ok) {
        onToast('Google Sheet connection verified', 'success');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Connection test failed.';
      setSyncFeedback({tone: 'error', message});
    } finally {
      setTesting(false);
    }
  };

  const handleSyncNow = async () => {
    setSyncFeedback(null);
    setSyncing(true);
    try {
      const trimmed = sheetUrlInput.trim();
      if (trimmed && trimmed !== (settings.sheet_url ?? '')) {
        const {settings: saved} = await updateSettings({sheet_url: trimmed});
        onSettingsUpdated(saved);
      }

      const {result, settings: updated} = await syncSheetNow();
      onSettingsUpdated(updated);
      setSyncFeedback({
        tone: result.ok ? 'success' : 'error',
        message: result.message,
      });
      if (result.ok) {
        await onTransactionsSynced();
        onToast(result.message, 'success');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sync failed.';
      setSyncFeedback({tone: 'error', message});
    } finally {
      setSyncing(false);
    }
  };

  const handleCurrencyChange = async (code: CurrencyCode) => {
    if (code === settings.currency || savingCurrency) return;
    setSavingCurrency(true);
    try {
      const {settings: updated} = await updateSettings({currency: code});
      onSettingsUpdated(updated);
      onToast(`Currency set to ${code}`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to update currency', 'error');
    } finally {
      setSavingCurrency(false);
    }
  };

  const handleSignOutClick = async () => {
    setSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200/80 bg-slate-50/90 px-4 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#090E14]/90 md:static md:h-auto md:border-b-0 md:bg-transparent md:px-0 md:pb-6 md:backdrop-blur-none dark:md:bg-transparent">
        <div>
          <h1 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 md:text-2xl">
            Settings
          </h1>
          <p className="hidden text-sm text-slate-500 dark:text-slate-400 md:block">
            Account details, Google Sheet sync, and preferences
          </p>
        </div>

        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </header>

      <div className="space-y-5 px-4 pt-4 pb-8 md:px-0 md:pt-0">
        {/* Account Section */}
        <section
          aria-label="Account"
          className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800/90 dark:bg-[#111922]"
        >
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Account
          </h2>
          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-900 font-display text-sm font-bold text-white dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-1 dark:ring-emerald-500/30">
                {userInitials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {user.name}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{user.email}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSignOutClick}
              disabled={signingOut}
              className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-[#16202B] dark:text-slate-200 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
            >
              {signingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
              <span>Sign Out</span>
            </button>
          </div>
        </section>

        {/* Contextual PWA Install Card */}
        <PWAInstallButton variant="card" />

        {/* Google Sheet Sync (Bring Your Own DB) */}
        <section
          aria-label="Google Sheet Sync"
          className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800/90 dark:bg-[#111922]"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-400">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Google Sheet Sync
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Attach your personal Google Sheet for automatic background backup and two-way sync.
                </p>
              </div>
            </div>
          </div>

          {/* Explicit Status Row */}
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-slate-100 py-3 text-xs dark:border-slate-800/80">
            {settings.sheet_status === 'connected' ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Connected</span>
              </span>
            ) : settings.sheet_status === 'error' ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Connection Issue</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-400">
                <CloudOff className="h-4 w-4 shrink-0" />
                <span>Not Connected</span>
              </span>
            )}

            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
              ·
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              Last Synced:{' '}
              <span className="font-mono text-slate-700 dark:text-slate-200">
                {formatRelativeSyncTime(settings.last_synced_at)}
              </span>
            </span>
          </div>

          {settings.last_sync_error && !syncFeedback && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/12 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{settings.last_sync_error}</span>
            </div>
          )}

          {syncFeedback && (
            <div
              role="status"
              className={`mt-3 flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                syncFeedback.tone === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/12 dark:text-emerald-300'
                  : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/12 dark:text-rose-300'
              }`}
            >
              {syncFeedback.tone === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              )}
              <span>{syncFeedback.message}</span>
            </div>
          )}

          {/* Setup Guide Trigger */}
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2 text-sm font-medium text-emerald-900 transition-colors hover:bg-emerald-100/80 whitespace-nowrap dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              <span>View Setup Guide &amp; Copy Apps Script</span>
            </button>
          </div>

          {/* URL Form */}
          <form onSubmit={handleSaveSheetUrl} className="mt-4 space-y-3">
            <div>
              <label
                htmlFor="sheet-url"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Google Apps Script Web App URL
              </label>
              <input
                id="sheet-url"
                type="url"
                value={sheetUrlInput}
                onChange={(e) => setSheetUrlInput(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 dark:border-slate-700 dark:bg-[#0C1219] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-emerald-500 dark:focus:ring-emerald-500/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={savingUrl}
                className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                {savingUrl && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Save URL</span>
              </button>

              {settings.sheet_url && (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  disabled={savingUrl}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 whitespace-nowrap dark:border-slate-700 dark:bg-[#16202B] dark:text-slate-300 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                >
                  <Unlink className="h-4 w-4" />
                  <span>Disconnect</span>
                </button>
              )}
            </div>
          </form>

          {/* Test Connection & Sync Now */}
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testing || syncing || !sheetUrlInput.trim()}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap dark:border-slate-700 dark:bg-[#16202B] dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {testing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Wifi className="h-4 w-4 text-slate-500 dark:text-slate-400" />
              )}
              <span>Test Connection</span>
            </button>

            <button
              type="button"
              onClick={handleSyncNow}
              disabled={syncing || testing || !sheetUrlInput.trim()}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-800 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
            </button>
          </div>
        </section>

        {/* Preferences (Currency Selector) */}
        <section
          aria-label="Preferences"
          className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800/90 dark:bg-[#111922]"
        >
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Preferences
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Choose the display currency for your balances and transaction totals.
          </p>

          <div
            role="radiogroup"
            aria-label="Display currency"
            className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4"
          >
            {CURRENCIES.map((curr) => {
              const selected = settings.currency === curr.code;
              return (
                <button
                  key={curr.code}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={savingCurrency}
                  onClick={() => handleCurrencyChange(curr.code)}
                  className={`flex min-h-[46px] items-center justify-center rounded-xl border px-3 py-2 font-mono text-sm font-semibold transition-colors whitespace-nowrap ${
                    selected
                      ? 'border-emerald-800 bg-emerald-50 text-emerald-900 dark:border-emerald-500/60 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-[#0C1219] dark:text-slate-300 dark:hover:border-slate-700 dark:hover:text-white'
                  }`}
                >
                  {curr.label}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <AppsScriptGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
};
