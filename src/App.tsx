import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  BarChart3,
  CalendarCheck,
  FileSpreadsheet,
  ListOrdered,
  LogOut,
  Moon,
  PlusCircle,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { AuthGate } from './components/AuthGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExcelPanel } from './components/ExcelPanel';
import { FilterBar } from './components/FilterBar';
import { MonthlyPaymentsPanel } from './components/MonthlyPaymentsPanel';
import { MovementsLedger } from './components/MovementsLedger';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsPanel } from './components/SettingsPanel';
import { TransactionForm } from './components/TransactionForm';
import {
  DEFAULT_ACCOUNTS,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  DEFAULT_PAYMENT_METHODS,
} from './constants/validation';
import { useSwipeTabs } from './hooks/useSwipeTabs';
import { auth } from './lib/firebase';
import {
  batchImportTransactions,
  createCustomField,
  createMonthlyPaymentItem,
  createTransaction,
  deleteCustomField,
  deleteMonthlyPaymentItem,
  deleteTransaction,
  ensureUserBootstrap,
  seedDefaultMonthlyPayments,
  subscribeCustomFields,
  subscribeMonthlyPayments,
  subscribePreferences,
  subscribeTransactions,
  toggleMonthlyPaymentMonth,
  updateMonthlyPaymentItem,
  updateTransaction,
  updateUserPreferences,
} from './services/ledgerService';
import type {
  AppTab,
  CustomFieldDef,
  FilterState,
  MonthlyPaymentItem,
  Transaction,
  TransactionInput,
  UserPreferences,
} from './types/finance';
import { applyTransactionFilters } from './utils/format';

const INITIAL_FILTERS: FilterState = {
  search: '',
  type: 'all',
  category: 'all',
  datePreset: 'all',
  dateFrom: '',
  dateTo: '',
};

function LibroProWorkspace() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark');
    }
    return true;
  });

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [customFields, setCustomFields] = useState<CustomFieldDef[]>([]);
  const [monthlyItems, setMonthlyItems] = useState<MonthlyPaymentItem[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>({
    userId: '',
    currency: 'COP',
    expenseCategories: DEFAULT_EXPENSE_CATEGORIES,
    incomeCategories: DEFAULT_INCOME_CATEGORIES,
    accounts: DEFAULT_ACCOUNTS,
    paymentMethods: DEFAULT_PAYMENT_METHODS,
  });

  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  if (asyncError) {
    throw asyncError;
  }

  useEffect(() => {
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0f172a' : '#ffffff');
    }
  }, [isDark]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [activeTab]);

  const handleTabSelect = useCallback((tab: AppTab) => {
    if (tab !== 'register') setEditingTx(null);
    setActiveTab(tab);
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, []);

  const { swipeHandlers, dragOffset } = useSwipeTabs(activeTab, handleTabSelect);

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      if (next) {
        document.documentElement.classList.add('dark');
        localStorage.setItem('libropro_theme', 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        localStorage.setItem('libropro_theme', 'light');
      }
      return next;
    });
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) {
      setTransactions([]);
      setCustomFields([]);
      setMonthlyItems([]);
      setDataLoading(false);
      return;
    }

    let cancelled = false;
    let unsubTx: (() => void) | undefined;
    let unsubPrefs: (() => void) | undefined;
    let unsubFields: (() => void) | undefined;
    let unsubMonthly: (() => void) | undefined;

    setDataLoading(true);

    ensureUserBootstrap(user)
      .then(() => {
        if (cancelled) return;
        unsubTx = subscribeTransactions(user.uid, (list) => {
          setTransactions(list);
          setDataLoading(false);
        });
        unsubPrefs = subscribePreferences(user.uid, (prefs) => {
          setPreferences(prefs);
        });
        unsubFields = subscribeCustomFields(user.uid, (fields) => {
          setCustomFields(fields);
        });
        unsubMonthly = subscribeMonthlyPayments(user.uid, (list) => {
          setMonthlyItems(list);
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setAsyncError(err instanceof Error ? err : new Error(String(err)));
        }
      });

    return () => {
      cancelled = true;
      if (unsubTx) unsubTx();
      if (unsubPrefs) unsubPrefs();
      if (unsubFields) unsubFields();
      if (unsubMonthly) unsubMonthly();
    };
  }, [user]);

  const filteredTransactions = useMemo(
    () => applyTransactionFilters(transactions, filters),
    [transactions, filters]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
          Cargando Finanzas Personales...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate isDark={isDark} onToggleTheme={toggleTheme} />;
  }

  const handleSaveTransaction = async (input: TransactionInput, stayOnForm: boolean) => {
    if (editingTx) {
      await updateTransaction(user.uid, editingTx.id, input);
      setEditingTx(null);
      setActiveTab('ledger');
    } else {
      await createTransaction(user.uid, input);
      if (!stayOnForm) {
        setActiveTab('dashboard');
      }
    }
  };

  const handleEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setActiveTab('register');
  };

  const handleDeleteTransaction = async (txId: string) => {
    await deleteTransaction(user.uid, txId);
  };

  const navItems: { id: AppTab; label: string; shortLabel: string; icon: typeof BarChart3 }[] = [
    { id: 'dashboard', label: 'Estadísticas', shortLabel: 'Resumen', icon: BarChart3 },
    { id: 'register', label: 'Registrar', shortLabel: 'Registrar', icon: PlusCircle },
    { id: 'ledger', label: 'Movimientos', shortLabel: 'Movs', icon: ListOrdered },
    { id: 'monthly', label: 'Pagos Mensuales', shortLabel: 'Pagos', icon: CalendarCheck },
    { id: 'excel', label: 'Libro Excel', shortLabel: 'Excel', icon: FileSpreadsheet },
    { id: 'settings', label: 'Campos y Categorías', shortLabel: 'Ajustes', icon: SlidersHorizontal },
  ];

  const pageTitleMap: Record<AppTab, string> = {
    dashboard: 'Estadísticas y Tablero (COP)',
    register: editingTx ? 'Editar Movimiento' : 'Registrar Entrada / Salida',
    ledger: 'Historial de Movimientos',
    monthly: 'Control de Pagos Mensuales',
    excel: 'Registro General en Excel',
    settings: 'Campos Personalizados y Categorías',
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Sidebar (>= lg) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="h-14 px-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 font-display whitespace-nowrap">
            Finanzas Personales
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabSelect(item.id)}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {user.displayName || 'Mi Cuenta'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {user.email}
            </div>
          </div>
          <PWAInstallButton variant="sidebar" />
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="w-full min-h-[40px] px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Mobile Top App Bar (48px) & Desktop Top Header (56px) */}
        <header className="sticky top-0 z-20 h-12 lg:h-14 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 font-display whitespace-nowrap shrink-0">
              Finanzas Personales
            </span>
            <h1 className="hidden lg:block text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {pageTitleMap[activeTab]}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="lg:hidden">
              <PWAInstallButton variant="header" />
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              className="lg:hidden min-h-[36px] min-w-[34px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {activeTab !== 'register' && (
              <button
                type="button"
                onClick={() => {
                  setEditingTx(null);
                  handleTabSelect('register');
                }}
                className="min-h-[36px] lg:min-h-[40px] px-3 sm:px-3.5 py-1.5 bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                + Registrar
              </button>
            )}
            <button
              type="button"
              onClick={() => void signOut(auth)}
              aria-label="Cerrar sesión"
              className="lg:hidden min-h-[36px] min-w-[34px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Workspace (supports horizontal swipe between tabs on mobile) */}
        <main
          {...swipeHandlers}
          style={
            dragOffset !== 0
              ? { transform: `translateX(${dragOffset}px)`, transition: 'none' }
              : undefined
          }
          className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-10 space-y-5"
        >
          {(activeTab === 'dashboard' || activeTab === 'ledger' || activeTab === 'excel') && (
            <FilterBar
              filters={filters}
              preferences={preferences}
              totalCount={transactions.length}
              filteredCount={filteredTransactions.length}
              onChange={setFilters}
              onReset={() => setFilters(INITIAL_FILTERS)}
            />
          )}

          {activeTab === 'dashboard' && (
            <AnalyticsDashboard
              transactions={filteredTransactions}
              allTransactionsCount={transactions.length}
              loading={dataLoading}
              onQuickRegister={() => {
                setEditingTx(null);
                handleTabSelect('register');
              }}
            />
          )}

          {activeTab === 'register' && (
            <TransactionForm
              preferences={preferences}
              customFields={customFields}
              editingTransaction={editingTx}
              onSubmit={handleSaveTransaction}
              onCancelEdit={() => {
                setEditingTx(null);
                setActiveTab('ledger');
              }}
              onOpenFieldSettings={() => {
                setEditingTx(null);
                setActiveTab('settings');
              }}
            />
          )}

          {activeTab === 'ledger' && (
            <MovementsLedger
              transactions={filteredTransactions}
              onEdit={handleEditTransaction}
              onDelete={handleDeleteTransaction}
            />
          )}

          {activeTab === 'monthly' && (
            <MonthlyPaymentsPanel
              items={monthlyItems}
              loading={dataLoading}
              onCreateItem={async (input) => {
                await createMonthlyPaymentItem(user.uid, input);
              }}
              onUpdateItem={(itemId, input) => updateMonthlyPaymentItem(user.uid, itemId, input)}
              onToggleMonth={(item, monthCode) => toggleMonthlyPaymentMonth(user.uid, item, monthCode)}
              onDeleteItem={(itemId) => deleteMonthlyPaymentItem(user.uid, itemId)}
              onSeedTemplate={(year) => seedDefaultMonthlyPayments(user.uid, year)}
            />
          )}

          {activeTab === 'excel' && (
            <ExcelPanel
              allTransactions={transactions}
              filteredTransactions={filteredTransactions}
              customFields={customFields}
              onImportTransactions={(items) => batchImportTransactions(user.uid, items)}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsPanel
              preferences={preferences}
              customFields={customFields}
              onSavePreferences={(next) => updateUserPreferences(user.uid, next)}
              onCreateCustomField={async (field) => {
                await createCustomField(user.uid, field);
              }}
              onDeleteCustomField={(fieldId) => deleteCustomField(user.uid, fieldId)}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Thumb-Zone Navigation (56px height) */}
      <nav
        aria-label="Navegación principal móvil"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-6 h-14 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabSelect(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-slate-900 dark:text-slate-100 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                <span className="text-[10px] leading-none tracking-tight whitespace-nowrap">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LibroProWorkspace />
    </ErrorBoundary>
  );
}
