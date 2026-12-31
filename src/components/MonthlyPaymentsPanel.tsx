import { useMemo, useState, type FormEvent } from 'react';
import {
  CalendarCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { MONTHLY_ITEM_DESC_MAX_LEN, MONTHS } from '../constants/validation';
import type { MonthCode, MonthlyPaymentInput, MonthlyPaymentItem } from '../types/finance';
import { formatCOP, formatThousandsInput, parseThousandsInput } from '../utils/format';

interface MonthlyPaymentsPanelProps {
  items: MonthlyPaymentItem[];
  loading: boolean;
  onCreateItem: (input: MonthlyPaymentInput) => Promise<void>;
  onUpdateItem: (itemId: string, input: MonthlyPaymentInput) => Promise<void>;
  onToggleMonth: (item: MonthlyPaymentItem, monthCode: MonthCode) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
  onSeedTemplate: (year: number) => Promise<void>;
}

export function MonthlyPaymentsPanel({
  items,
  loading,
  onCreateItem,
  onUpdateItem,
  onToggleMonth,
  onDeleteItem,
  onSeedTemplate,
}: MonthlyPaymentsPanelProps) {
  const currentYear = new Date().getFullYear();
  const currentMonthCode = String(new Date().getMonth() + 1).padStart(2, '0') as MonthCode;

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [focusMonth, setFocusMonth] = useState<MonthCode>(currentMonthCode);

  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<MonthlyPaymentItem | null>(null);
  const [desc, setDesc] = useState('');
  const [amountDisplay, setAmountDisplay] = useState('');
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyToggleKey, setBusyToggleKey] = useState<string | null>(null);
  const [manageCategoriesOpen, setManageCategoriesOpen] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const yearItems = useMemo(
    () => items.filter((item) => item.year === selectedYear),
    [items, selectedYear]
  );

  const totals = useMemo(() => {
    const totalMonthly = yearItems.reduce((acc, i) => acc + i.monthlyAmount, 0);
    const paidInFocusMonth = yearItems
      .filter((i) => i.paidMonths.includes(focusMonth))
      .reduce((acc, i) => acc + i.monthlyAmount, 0);
    const pendingInFocusMonth = Math.max(0, totalMonthly - paidInFocusMonth);

    const perMonthTotals: Record<MonthCode, number> = {
      '01': 0,
      '02': 0,
      '03': 0,
      '04': 0,
      '05': 0,
      '06': 0,
      '07': 0,
      '08': 0,
      '09': 0,
      '10': 0,
      '11': 0,
      '12': 0,
    };

    for (const item of yearItems) {
      for (const m of item.paidMonths) {
        perMonthTotals[m] += item.monthlyAmount;
      }
    }

    return {
      totalMonthly,
      paidInFocusMonth,
      pendingInFocusMonth,
      perMonthTotals,
    };
  }, [yearItems, focusMonth]);

  const openCreateForm = () => {
    setEditingItem(null);
    setDesc('');
    setAmountDisplay('');
    setErrorMsg(null);
    setShowForm(true);
  };

  const openEditForm = (item: MonthlyPaymentItem) => {
    setEditingItem(item);
    setDesc(item.description);
    setAmountDisplay(formatThousandsInput(String(Math.round(item.monthlyAmount))));
    setErrorMsg(null);
    setShowForm(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanDesc = desc.trim();
    const parsedAmount = parseThousandsInput(amountDisplay);
    if (!cleanDesc) {
      setErrorMsg('Ingresa el nombre o descripción del pago.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      setErrorMsg('Ingresa un valor mensual válido.');
      return;
    }

    setSaving(true);
    try {
      if (editingItem) {
        await onUpdateItem(editingItem.id, {
          year: editingItem.year,
          description: cleanDesc,
          monthlyAmount: parsedAmount,
          paidMonths: editingItem.paidMonths,
          sortOrder: editingItem.sortOrder,
        });
      } else {
        const nextOrder = yearItems.length > 0 ? Math.max(...yearItems.map((i) => i.sortOrder)) + 1 : 1;
        await onCreateItem({
          year: selectedYear,
          description: cleanDesc,
          monthlyAmount: parsedAmount,
          paidMonths: [],
          sortOrder: nextOrder,
        });
      }
      setShowForm(false);
      setEditingItem(null);
      setDesc('');
      setAmountDisplay('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo guardar el registro.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item: MonthlyPaymentItem, monthCode: MonthCode) => {
    const key = `${item.id}_${monthCode}`;
    setBusyToggleKey(key);
    try {
      await onToggleMonth(item, monthCode);
    } finally {
      setBusyToggleKey(null);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    setErrorMsg(null);
    try {
      await onSeedTemplate(selectedYear);
      setStatusNotice(`Se cargaron las 11 categorías base para ${selectedYear}.`);
      setTimeout(() => setStatusNotice(null), 3200);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo cargar la lista base.');
    } finally {
      setSeeding(false);
    }
  };

  const focusMonthLabel = MONTHS.find((m) => m.code === focusMonth)?.name || 'Mes';
  const yearOptions = [currentYear - 1, currentYear, currentYear + 1];

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-28 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl animate-pulse" />
        <div className="h-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Controls & Month Focus */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100">
              Control de Pagos Mensuales ({selectedYear})
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Marca cada mes que vayas pagando y controla el costo mensual de cada categoría en COP.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              aria-label="Seleccionar año"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="min-h-[42px] px-3 py-2 text-xs font-mono font-medium text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  Año {y}
                </option>
              ))}
            </select>

            <select
              aria-label="Mes de resumen"
              value={focusMonth}
              onChange={(e) => setFocusMonth(e.target.value as MonthCode)}
              className="min-h-[42px] px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl"
            >
              {MONTHS.map((m) => (
                <option key={m.code} value={m.code}>
                  Resumen: {m.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={openCreateForm}
              className="min-h-[42px] px-3.5 py-2 bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white text-xs font-semibold rounded-xl transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Agregar categoría</span>
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Total Mensual ({yearItems.length} rubros)
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {formatCOP(totals.totalMonthly)}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50">
            <div className="text-xs text-emerald-800 dark:text-emerald-300">
              Pagado en {focusMonthLabel}
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
              {formatCOP(totals.paidInFocusMonth)}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50">
            <div className="text-xs text-amber-800 dark:text-amber-300">
              Pendiente en {focusMonthLabel}
            </div>
            <div className="text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-1">
              {formatCOP(totals.pendingInFocusMonth)}
            </div>
          </div>
        </div>
      </div>

      {statusNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-xs font-medium text-red-700 dark:text-red-300"
        >
          {errorMsg}
        </div>
      )}

      {/* Add / Edit Modal Dialog (works seamlessly from anywhere on mobile and desktop) */}
      {showForm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="monthly-form-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          onClick={() => {
            setShowForm(false);
            setEditingItem(null);
            setErrorMsg(null);
          }}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3
                id="monthly-form-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                {editingItem ? 'Editar pago mensual' : 'Nuevo pago mensual'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditingItem(null);
                  setErrorMsg(null);
                }}
                aria-label="Cerrar formulario"
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-xs font-medium text-red-700 dark:text-red-300"
              >
                {errorMsg}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="monthly-desc"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Descripción *
                </label>
                <input
                  id="monthly-desc"
                  type="text"
                  required
                  autoFocus
                  maxLength={MONTHLY_ITEM_DESC_MAX_LEN}
                  placeholder="Ej. Apartamento, Mercado, Recibo Emcali"
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl"
                />
              </div>

              <div>
                <label
                  htmlFor="monthly-amount"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Valor mensual (COP) *
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3.5 text-sm font-mono text-slate-400 pointer-events-none">
                    $
                  </span>
                  <input
                    id="monthly-amount"
                    type="text"
                    inputMode="numeric"
                    required
                    placeholder="0"
                    value={amountDisplay}
                    onChange={(e) => setAmountDisplay(formatThousandsInput(e.target.value))}
                    className="w-full min-h-[44px] pl-8 pr-3.5 py-2 text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditingItem(null);
                  setErrorMsg(null);
                }}
                className="min-h-[44px] px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-5 py-2 bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white text-xs font-semibold rounded-xl transition-colors disabled:opacity-60"
              >
                {saving ? 'Guardando...' : editingItem ? 'Guardar cambios' : 'Añadir'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Empty State */}
      {yearItems.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 flex items-center justify-center mx-auto">
            <CalendarCheck className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              No hay categorías configuradas para {selectedYear}
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Puedes cargar automáticamente la lista de tu cuadro mensual (Apartamento, Mercado,
              Seguridad Social, Recibos, etc.) o crear tus propios conceptos desde cero.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeed()}
              className="min-h-[44px] px-4 py-2.5 bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white text-xs sm:text-sm font-semibold rounded-xl transition-colors flex items-center gap-2 disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              <span>{seeding ? 'Cargando...' : 'Cargar plantilla base ($3.876.000)'}</span>
            </button>
            <button
              type="button"
              onClick={openCreateForm}
              className="min-h-[44px] px-4 py-2.5 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium rounded-xl transition-colors"
            >
              Agregar manualmente
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile Touch Cards grouped by Month (< lg) */}
          <div className="space-y-3 lg:hidden">
            {MONTHS.map((m) => {
              const paidCount = yearItems.filter((item) => item.paidMonths.includes(m.code)).length;
              const monthPaid = totals.perMonthTotals[m.code];
              const isFocus = m.code === focusMonth;
              const isComplete = yearItems.length > 0 && paidCount === yearItems.length;

              return (
                <div
                  key={m.code}
                  className={`bg-white dark:bg-slate-900 border rounded-2xl p-4 space-y-3 ${
                    isFocus
                      ? 'border-emerald-600/50 dark:border-emerald-500/50'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {m.name}
                        </h3>
                        {isComplete && (
                          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {paidCount} de {yearItems.length} pagados
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-sm font-bold font-mono tabular-nums ${
                          isComplete
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {formatCOP(monthPaid)}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        de {formatCOP(totals.totalMonthly)}
                      </div>
                    </div>
                  </div>

                  {/* Category Payment Boxes Grid */}
                  <div className="grid grid-cols-2 gap-2">
                    {yearItems.map((item) => {
                      const checked = item.paidMonths.includes(m.code);
                      const busy = busyToggleKey === `${item.id}_${m.code}`;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={busy}
                          onClick={() => void handleToggle(item, m.code)}
                          aria-pressed={checked}
                          aria-label={`${item.description} - ${m.name}: ${
                            checked ? 'Pagado' : 'Pendiente'
                          }`}
                          className={`min-h-[56px] px-2.5 py-2 rounded-xl text-left border transition-colors flex flex-col justify-between gap-1 ${
                            checked
                              ? 'bg-emerald-600/15 dark:bg-emerald-500/20 border-emerald-600/50 dark:border-emerald-500/50 text-emerald-800 dark:text-emerald-200'
                              : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <div className="flex items-start gap-1.5 min-w-0">
                            {checked && (
                              <Check className="w-3.5 h-3.5 mt-0.5 shrink-0 text-emerald-700 dark:text-emerald-300" />
                            )}
                            <span className="text-xs font-medium leading-tight line-clamp-2 break-words">
                              {item.description}
                            </span>
                          </div>
                          <span
                            className={`text-[11px] font-mono tabular-nums ${
                              checked
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {formatCOP(item.monthlyAmount)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Collapsible Category Management for Mobile */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={() => setManageCategoriesOpen((open) => !open)}
                className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-2 text-left text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                <span>Gestionar categorías ({yearItems.length})</span>
                {manageCategoriesOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                )}
              </button>

              {manageCategoriesOpen && (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                  {yearItems.map((item) => {
                    const isDeleting = confirmDeleteId === item.id;
                    return (
                      <div
                        key={item.id}
                        className="px-4 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {item.description}
                          </div>
                          <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {formatCOP(item.monthlyAmount)} / mes
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditForm(item)}
                            aria-label={`Editar ${item.description}`}
                            className="min-h-[38px] min-w-[38px] px-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg flex items-center justify-center gap-1"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>

                          {isDeleting ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  void onDeleteItem(item.id).then(() => setConfirmDeleteId(null))
                                }
                                className="min-h-[38px] px-2.5 text-xs font-medium text-white bg-red-600 rounded-lg"
                              >
                                Sí
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="min-h-[38px] px-2 text-xs text-slate-500 dark:text-slate-400"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              aria-label={`Quitar ${item.description}`}
                              className="min-h-[38px] min-w-[38px] px-2.5 text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50 rounded-lg flex items-center justify-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Desktop 12-Month Matrix Table (>= lg) */}
          <div className="hidden lg:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-emerald-600/15 dark:bg-emerald-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-emerald-200 font-semibold">
                    <th className="py-3 px-4 min-w-[200px] border-r border-slate-200 dark:border-slate-800">
                      Descripción
                    </th>
                    {MONTHS.map((m) => (
                      <th
                        key={m.code}
                        className={`py-3 px-1.5 text-center border-r border-slate-200 dark:border-slate-800 ${
                          m.code === focusMonth ? 'bg-emerald-600/20 dark:bg-emerald-900/50' : ''
                        }`}
                      >
                        {m.short}
                      </th>
                    ))}
                    <th className="py-3 px-4 text-right border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                      Monto
                    </th>
                    <th className="py-3 px-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {yearItems.map((item) => {
                    const isDeleting = confirmDeleteId === item.id;
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100 border-r border-slate-100 dark:border-slate-800">
                          {item.description}
                        </td>

                        {MONTHS.map((m) => {
                          const checked = item.paidMonths.includes(m.code);
                          const busy = busyToggleKey === `${item.id}_${m.code}`;
                          return (
                            <td
                              key={m.code}
                              className={`p-1 text-center border-r border-slate-100 dark:border-slate-800 ${
                                m.code === focusMonth
                                  ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                                  : ''
                              }`}
                            >
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleToggle(item, m.code)}
                                aria-label={`${item.description} - ${m.name}: ${
                                  checked ? 'Pagado' : 'Pendiente'
                                }`}
                                className="w-full min-h-[34px] flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                <span
                                  className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                                    checked
                                      ? 'bg-emerald-600 border-emerald-600 text-white dark:bg-emerald-500 dark:border-emerald-500 dark:text-slate-950'
                                      : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950'
                                  }`}
                                >
                                  {checked && <Check className="w-3.5 h-3.5 stroke-[2.75]" />}
                                </span>
                              </button>
                            </td>
                          );
                        })}

                        <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                          {formatCOP(item.monthlyAmount)}
                        </td>

                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          {isDeleting ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  void onDeleteItem(item.id).then(() => setConfirmDeleteId(null))
                                }
                                className="px-2 py-1 text-[11px] font-medium text-white bg-red-600 rounded"
                              >
                                Sí
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-1.5 py-1 text-[11px] text-slate-500"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => openEditForm(item)}
                                aria-label={`Editar ${item.description}`}
                                className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                aria-label={`Eliminar ${item.description}`}
                                className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/60"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 font-semibold">
                    <td className="py-3 px-4 text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800">
                      Total Pagado / Presupuesto Mensual
                    </td>
                    {MONTHS.map((m) => {
                      const monthPaid = totals.perMonthTotals[m.code];
                      const isComplete =
                        totals.totalMonthly > 0 && monthPaid >= totals.totalMonthly;
                      return (
                        <td
                          key={m.code}
                          title={`${m.name}: ${formatCOP(monthPaid)} pagado`}
                          className={`py-3 px-1 text-center font-mono text-[10px] tabular-nums border-r border-slate-200 dark:border-slate-800 ${
                            isComplete
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {monthPaid > 0
                            ? `${Math.round((monthPaid / Math.max(1, totals.totalMonthly)) * 100)}%`
                            : '0%'}
                        </td>
                      );
                    })}
                    <td className="py-3 px-4 text-right font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                      {formatCOP(totals.totalMonthly)}
                    </td>
                    <td className="py-3 px-3" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
