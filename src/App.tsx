import React, {useCallback, useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  Home,
  Loader2,
  LogOut,
  Minus,
  Plus,
  Settings,
} from 'lucide-react';
import {registerSW} from 'virtual:pwa-register';
import type {
  Transaction,
  TransactionFilter,
  TransactionInput,
  TransactionsSummary,
  TransactionType,
  UserSettings,
} from '../shared/types';
import {useTheme} from './hooks/useTheme';
import {clearInMemoryAuthToken, signOut, useSession} from './lib/authClient';
import {
  createTransaction,
  deleteTransaction,
  fetchSettings,
  fetchTransactions,
  updateTransaction,
} from './lib/api';
import {resolveDateFilterRange} from './lib/format';
import {AppLogo} from './components/AppLogo';
import {AuthScreen} from './components/AuthScreen';
import {FilterSheet} from './components/FilterSheet';
import {HomeTab} from './components/HomeTab';
import {OfflineBanner} from './components/OfflineBanner';
import {PWAInstallButton} from './components/PWAInstallButton';
import {SettingsTab} from './components/SettingsTab';
import {TransactionsTab} from './components/TransactionsTab';
import {TransactionSheet} from './components/TransactionSheet';

type TabId = 'home' | 'transactions' | 'settings';

const DEFAULT_FILTER: TransactionFilter = {
  preset: 'all',
  type: 'all',
};

const EMPTY_SUMMARY: TransactionsSummary = {
  totalCredit: 0,
  totalDebit: 0,
  balance: 0,
  count: 0,
};

const DEFAULT_SETTINGS: UserSettings = {
  user_id: '',
  currency: 'INR',
  sheet_provider: 'apps_script',
  sheet_url: null,
  sheet_status: 'not_connected',
  last_synced_at: null,
  last_sync_error: null,
  updated_at: '',
};

export default function App() {
  const {theme, toggleTheme} = useTheme();
  const {data: session, isPending: sessionLoading, refetch: refetchSession} = useSession();

  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [filter, setFilter] = useState<TransactionFilter>(DEFAULT_FILTER);
  const [searchQuery, setSearchQuery] = useState('');

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [summary, setSummary] = useState<TransactionsSummary>(EMPTY_SUMMARY);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [dataLoading, setDataLoading] = useState(false);

  // Sheet / Modal state
  const [txSheetOpen, setTxSheetOpen] = useState(false);
  const [txSheetType, setTxSheetType] = useState<TransactionType>('credit');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  // Toast state
  const [toast, setToast] = useState<{id: number; message: string; tone: 'success' | 'error'} | null>(
    null
  );

  // Register PWA service worker once
  useEffect(() => {
    try {
      registerSW({immediate: true});
    } catch {
      // Service worker registration optional in unsupported contexts
    }
  }, []);

  const showToast = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({id, message, tone});
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3200);
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const {settings: loaded} = await fetchSettings();
      setSettings(loaded);
    } catch {
      // Fall back quietly to defaults if transient
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    setDataLoading(true);
    try {
      const range = resolveDateFilterRange(filter);
      const effectiveType = activeTab === 'transactions' ? filter.type : 'all';
      const effectiveSearch = activeTab === 'transactions' ? searchQuery : '';

      const res = await fetchTransactions({
        fromDate: range.fromDate,
        toDate: range.toDate,
        type: effectiveType,
        search: effectiveSearch,
      });

      setTransactions(res.transactions);
      setSummary(res.summary);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load transactions', 'error');
    } finally {
      setDataLoading(false);
    }
  }, [filter, activeTab, searchQuery, showToast]);

  useEffect(() => {
    if (!session?.user?.id) {
      setTransactions([]);
      setSummary(EMPTY_SUMMARY);
      setSettings(DEFAULT_SETTINGS);
      return;
    }
    void loadSettings();
  }, [session?.user?.id, loadSettings]);

  useEffect(() => {
    if (!session?.user?.id) return;
    const timer = window.setTimeout(() => {
      void loadTransactions();
    }, searchQuery ? 180 : 0);
    return () => window.clearTimeout(timer);
  }, [session?.user?.id, loadTransactions, searchQuery]);

  const handleOpenCredit = () => {
    setEditingTx(null);
    setTxSheetType('credit');
    setTxSheetOpen(true);
  };

  const handleOpenDebit = () => {
    setEditingTx(null);
    setTxSheetType('debit');
    setTxSheetOpen(true);
  };

  const handleSelectTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setTxSheetType(tx.type);
    setTxSheetOpen(true);
  };

  const handleSaveTransaction = async (input: TransactionInput, editingId?: string) => {
    if (editingId) {
      await updateTransaction(editingId, input);
      showToast('Transaction updated', 'success');
    } else {
      await createTransaction(input);
      showToast(input.type === 'credit' ? 'Credit added' : 'Debit recorded', 'success');
    }
    await loadTransactions();
    if (settings.sheet_url) {
      window.setTimeout(() => void loadSettings(), 1500);
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    await deleteTransaction(id);
    showToast('Transaction deleted', 'success');
    await loadTransactions();
    if (settings.sheet_url) {
      window.setTimeout(() => void loadSettings(), 1500);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } finally {
      clearInMemoryAuthToken();
      setActiveTab('home');
      setFilter(DEFAULT_FILTER);
      setSearchQuery('');
      await refetchSession();
    }
  };

  if (sessionLoading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-4 dark:bg-[#090E14]">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-700 dark:text-emerald-400" />
        <p className="mt-3 text-sm font-medium text-slate-500 dark:text-slate-400">
          Loading Finance Manager...
        </p>
      </div>
    );
  }

  if (!session?.user) {
    return (
      <>
        <AuthScreen theme={theme} onToggleTheme={toggleTheme} onSuccess={() => void refetchSession()} />
        <OfflineBanner />
      </>
    );
  }

  const navItems: Array<{id: TabId; label: string; icon: React.ComponentType<{className?: string}>}> = [
    {id: 'home', label: 'Home', icon: Home},
    {id: 'transactions', label: 'Transactions', icon: ArrowLeftRight},
    {id: 'settings', label: 'Settings', icon: Settings},
  ];

  const userInitials =
    session.user.name
      ?.split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'U';

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 dark:bg-[#090E14] dark:text-slate-100 md:flex">
      {/* Desktop Adaptive Left Sidebar Rail */}
      <aside className="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-64 md:shrink-0 md:flex-col md:border-r md:border-slate-200/90 md:bg-white dark:md:border-slate-800/80 dark:md:bg-[#0D141C]">
        <div className="flex h-16 items-center px-5">
          <AppLogo variant="compact" />
        </div>

        <nav aria-label="Main navigation" className="flex-1 space-y-1 px-3 py-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'font-semibold text-emerald-950 dark:text-emerald-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="desktop-nav-pill"
                    transition={{type: 'spring', stiffness: 420, damping: 34}}
                    className="absolute inset-0 rounded-xl bg-emerald-50 ring-1 ring-emerald-200/70 dark:bg-emerald-500/12 dark:ring-emerald-500/25"
                  />
                )}
                <Icon
                  className={`relative z-10 h-4.5 w-4.5 shrink-0 ${
                    active
                      ? 'text-emerald-800 dark:text-emerald-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}

          <div className="pt-5">
            <p className="px-3.5 pb-2 text-xs font-medium text-slate-400 dark:text-slate-500">
              Quick Entry
            </p>
            <div className="grid grid-cols-2 gap-2 px-1">
              <button
                type="button"
                onClick={handleOpenCredit}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-800 px-3 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-emerald-900 active:scale-[0.98] whitespace-nowrap dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Credit</span>
              </button>
              <button
                type="button"
                onClick={handleOpenDebit}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-rose-700 px-3 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-rose-800 active:scale-[0.98] whitespace-nowrap dark:bg-rose-600 dark:hover:bg-rose-500"
              >
                <Minus className="h-3.5 w-3.5" />
                <span>Debit</span>
              </button>
            </div>
          </div>
        </nav>

        <div className="space-y-3 border-t border-slate-100 p-4 dark:border-slate-800/80">
          <PWAInstallButton variant="sidebar" />

          <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-[#131C26]">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#18242E] font-display text-xs font-bold text-emerald-300 ring-1 ring-white/10">
                {userInitials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {session.user.name}
                </p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {session.user.email}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="Sign out"
              title="Sign out"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Centered Content Column */}
      <main className="flex-1 pb-24 md:px-8 md:py-8 md:pb-12">
        <motion.div
          key={activeTab}
          initial={{opacity: 0, y: 6}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.16, ease: [0.16, 1, 0.3, 1]}}
          className="mx-auto w-full max-w-2xl"
        >
          {activeTab === 'home' && (
            <HomeTab
              transactions={transactions}
              summary={summary}
              currency={settings.currency}
              filter={filter}
              loading={dataLoading}
              theme={theme}
              onToggleTheme={toggleTheme}
              onOpenFilter={() => setFilterSheetOpen(true)}
              onClearDateFilter={() => setFilter((prev) => ({...prev, preset: 'all'}))}
              onOpenCredit={handleOpenCredit}
              onOpenDebit={handleOpenDebit}
              onSelectTransaction={handleSelectTransaction}
              onViewAll={() => setActiveTab('transactions')}
            />
          )}

          {activeTab === 'transactions' && (
            <TransactionsTab
              transactions={transactions}
              summary={summary}
              currency={settings.currency}
              filter={filter}
              searchQuery={searchQuery}
              loading={dataLoading}
              theme={theme}
              onToggleTheme={toggleTheme}
              onSearchChange={setSearchQuery}
              onOpenFilter={() => setFilterSheetOpen(true)}
              onClearDateFilter={() => setFilter((prev) => ({...prev, preset: 'all'}))}
              onClearTypeFilter={() => setFilter((prev) => ({...prev, type: 'all'}))}
              onResetAllFilters={() => setFilter(DEFAULT_FILTER)}
              onSelectTransaction={handleSelectTransaction}
              onOpenCredit={handleOpenCredit}
              onOpenDebit={handleOpenDebit}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              user={{
                id: session.user.id,
                name: session.user.name || 'User',
                email: session.user.email,
              }}
              settings={settings}
              theme={theme}
              onToggleTheme={toggleTheme}
              onSettingsUpdated={setSettings}
              onTransactionsSynced={loadTransactions}
              onSignOut={handleSignOut}
              onToast={showToast}
            />
          )}
        </motion.div>
      </main>

      {/* Mobile Floating Modern 3-Tab Bottom Navigation Dock */}
      <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-30 px-3 pb-safe md:hidden">
        <nav
          aria-label="Mobile navigation"
          className="pointer-events-auto mx-auto mb-2 max-w-md rounded-2xl border border-slate-200/90 bg-white/95 p-1.5 shadow-lg shadow-slate-900/10 backdrop-blur-xl dark:border-slate-800/90 dark:bg-[#111922]/95 dark:shadow-black/50"
        >
          <div className="grid grid-cols-3 items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 transition-colors active:scale-95 ${
                    active
                      ? 'text-emerald-900 dark:text-emerald-300'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-nav-pill"
                      transition={{type: 'spring', stiffness: 440, damping: 34}}
                      className="absolute inset-0 rounded-xl bg-emerald-50 ring-1 ring-emerald-200/80 dark:bg-emerald-500/15 dark:ring-emerald-500/30"
                    />
                  )}
                  <Icon
                    className={`relative z-10 h-5 w-5 ${
                      active
                        ? 'stroke-[2.25] text-emerald-800 dark:text-emerald-400'
                        : 'stroke-[1.75]'
                    }`}
                  />
                  <span
                    className={`relative z-10 text-[11px] leading-none whitespace-nowrap ${
                      active
                        ? 'font-semibold text-emerald-950 dark:text-emerald-200'
                        : 'font-medium'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Shared Transaction Add / Edit / Delete Sheet */}
      <TransactionSheet
        open={txSheetOpen}
        initialType={txSheetType}
        editingTransaction={editingTx}
        currency={settings.currency}
        onClose={() => setTxSheetOpen(false)}
        onSave={handleSaveTransaction}
        onDelete={handleDeleteTransaction}
      />

      {/* Shared Filter Sheet (Home & Transactions) */}
      <FilterSheet
        open={filterSheetOpen}
        filter={filter}
        showTypeFilter={activeTab === 'transactions'}
        onClose={() => setFilterSheetOpen(false)}
        onApply={setFilter}
      />

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{opacity: 0, y: 16}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: 16}}
            transition={{duration: 0.16}}
            role="status"
            className={`fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium shadow-md md:bottom-6 ${
              toast.tone === 'success'
                ? 'border-emerald-200 bg-emerald-950 text-white dark:border-emerald-500/30 dark:bg-[#111922] dark:text-emerald-200'
                : 'border-rose-200 bg-rose-700 text-white dark:border-rose-500/40 dark:bg-rose-950 dark:text-rose-200'
            }`}
          >
            {toast.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-200 dark:text-rose-400" />
            )}
            <span className="whitespace-nowrap">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <OfflineBanner />
    </div>
  );
}
