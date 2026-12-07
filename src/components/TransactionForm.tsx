import { useEffect, useState, type FormEvent } from 'react';
import { ArrowDownLeft, ArrowUpRight, Check, SlidersHorizontal } from 'lucide-react';
import { VALIDATION_LIMITS } from '../constants/validation';
import type {
  CustomFieldDef,
  Transaction,
  TransactionInput,
  TransactionType,
  UserPreferences,
} from '../types/finance';
import {
  formatThousandsInput,
  getTodayISO,
  parseThousandsInput,
} from '../utils/format';

interface TransactionFormProps {
  preferences: UserPreferences;
  customFields: CustomFieldDef[];
  editingTransaction?: Transaction | null;
  onSubmit: (data: TransactionInput, stayOnForm: boolean) => Promise<void>;
  onCancelEdit?: () => void;
  onOpenFieldSettings: () => void;
}

export function TransactionForm({
  preferences,
  customFields,
  editingTransaction,
  onSubmit,
  onCancelEdit,
  onOpenFieldSettings,
}: TransactionFormProps) {
  const [type, setType] = useState<TransactionType>('salida');
  const [amountDisplay, setAmountDisplay] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(preferences.expenseCategories[0] || 'Otros Gastos');
  const [customValues, setCustomValues] = useState<Record<string, string | number>>({});
  const [stayOnForm, setStayOnForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  useEffect(() => {
    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmountDisplay(formatThousandsInput(String(Math.round(editingTransaction.amount))));
      setDate(editingTransaction.date);
      setDescription(editingTransaction.description);
      setCategory(editingTransaction.category);
      setCustomValues(editingTransaction.customValues || {});
      setErrorMsg(null);
    }
  }, [editingTransaction]);

  const activeCategories =
    type === 'entrada' ? preferences.incomeCategories : preferences.expenseCategories;

  const relevantCustomFields = customFields.filter(
    (cf) => cf.targetType === 'both' || cf.targetType === type
  );

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType);
    const nextCats =
      nextType === 'entrada' ? preferences.incomeCategories : preferences.expenseCategories;
    if (!nextCats.includes(category)) {
      setCategory(nextCats[0] || (nextType === 'entrada' ? 'Otros Ingresos' : 'Otros Gastos'));
    }
  };

  const handleAmountChange = (raw: string) => {
    setAmountDisplay(formatThousandsInput(raw));
  };

  const handleQuickAddAmount = (delta: number) => {
    const current = parseThousandsInput(amountDisplay);
    const next = Math.min(VALIDATION_LIMITS.MAX_AMOUNT, current + delta);
    setAmountDisplay(formatThousandsInput(String(next)));
  };

  const resetFormFields = () => {
    setAmountDisplay('');
    setDescription('');
    setCustomValues({});
    setDate(getTodayISO());
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedToast(null);

    const parsedAmount = parseThousandsInput(amountDisplay);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('Ingresa un monto válido mayor a 0.');
      return;
    }
    if (parsedAmount > VALIDATION_LIMITS.MAX_AMOUNT) {
      setErrorMsg('El monto excede el límite permitido.');
      return;
    }
    if (!description.trim()) {
      setErrorMsg('Ingresa un concepto o descripción.');
      return;
    }
    for (const cf of relevantCustomFields) {
      if (cf.required && (customValues[cf.id] === undefined || customValues[cf.id] === '')) {
        setErrorMsg(`El campo personalizado "${cf.name}" es obligatorio.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          type,
          date,
          time: '',
          amount: parsedAmount,
          currency: 'COP',
          description: description.trim().slice(0, VALIDATION_LIMITS.DESCRIPTION_MAX_LEN),
          category: category || activeCategories[0] || 'Otros',
          subcategory: '',
          counterparty: '',
          paymentMethod: 'General',
          account: 'Principal',
          classification: '',
          status: 'completado',
          reference: '',
          notes: '',
          customValues,
        },
        Boolean(!editingTransaction && stayOnForm)
      );

      if (!editingTransaction) {
        resetFormFields();
        setSavedToast(
          type === 'entrada'
            ? 'Entrada registrada y guardada en tu libro.'
            : 'Salida registrada y guardada en tu libro.'
        );
        setTimeout(() => setSavedToast(null), 3200);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo guardar el registro.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100">
            {editingTransaction ? 'Editar movimiento' : 'Registrar movimiento'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Valores en pesos colombianos (COP) · Sincronizado para exportar a Excel
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenFieldSettings}
          className="min-h-[40px] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Personalizar campos</span>
        </button>
      </div>

      {/* Type Segmented Switch */}
      <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-xl">
        <button
          type="button"
          onClick={() => handleTypeSwitch('salida')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
            type === 'salida'
              ? 'bg-white dark:bg-slate-900 text-red-600 dark:text-red-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <ArrowUpRight className="w-4 h-4" />
          <span>Salida (Gasto)</span>
        </button>
        <button
          type="button"
          onClick={() => handleTypeSwitch('entrada')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
            type === 'entrada'
              ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          <ArrowDownLeft className="w-4 h-4" />
          <span>Entrada (Ingreso)</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-xs font-medium text-red-700 dark:text-red-300"
        >
          {errorMsg}
        </div>
      )}

      {savedToast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{savedToast}</span>
        </div>
      )}

      {/* Main Amount & Core Fields Panel */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5">
        <div>
          <label
            htmlFor="tx-amount"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
          >
            Monto en COP ({type === 'entrada' ? 'Ingreso recibido' : 'Gasto realizado'}) *
          </label>
          <div className="relative flex items-center">
            <span className="absolute left-4 text-xl font-bold font-mono text-slate-400 dark:text-slate-500 pointer-events-none">
              $
            </span>
            <input
              id="tx-amount"
              type="text"
              inputMode="numeric"
              required
              placeholder="0"
              value={amountDisplay}
              onChange={(e) => handleAmountChange(e.target.value)}
              className={`w-full min-h-[56px] pl-10 pr-16 py-2.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:bg-white dark:focus:bg-slate-950 transition-colors ${
                type === 'entrada'
                  ? 'text-emerald-700 dark:text-emerald-400 focus:ring-emerald-600/20 focus:border-emerald-600'
                  : 'text-red-700 dark:text-red-400 focus:ring-red-600/20 focus:border-red-600'
              }`}
            />
            <span className="absolute right-4 text-xs font-mono font-semibold text-slate-400 dark:text-slate-500 pointer-events-none">
              COP
            </span>
          </div>
        </div>

        {/* Quick-add amount chips formatted in COP thousands */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">Suma rápida:</span>
          {[5000, 10000, 50000, 100000, 500000].map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => handleQuickAddAmount(val)}
              className="min-h-[36px] px-3 py-1 text-xs font-mono font-medium tabular-nums text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              +{formatThousandsInput(String(val))}
            </button>
          ))}
        </div>

        {/* Concept, Date & Category */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
          <div className="sm:col-span-5">
            <label
              htmlFor="tx-description"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              Concepto / Descripción *
            </label>
            <input
              id="tx-description"
              type="text"
              required
              maxLength={VALIDATION_LIMITS.DESCRIPTION_MAX_LEN}
              placeholder={
                type === 'entrada'
                  ? 'Ej. Pago de cliente, Venta del día, Nómina'
                  : 'Ej. Mercado, Gasolina, Arriendo, Servicios'
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-slate-100/10 focus:border-slate-900 dark:focus:border-slate-400"
            />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="tx-date"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              Fecha *
            </label>
            <input
              id="tx-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-slate-100/10 focus:border-slate-900 dark:focus:border-slate-400"
            />
          </div>

          <div className="sm:col-span-4">
            <label
              htmlFor="tx-category"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
            >
              {type === 'entrada' ? 'Categoría de entrada *' : 'Categoría de salida *'}
            </label>
            <select
              id="tx-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-slate-100/10 focus:border-slate-900 dark:focus:border-slate-400"
            >
              {activeCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Custom User Fields */}
        {relevantCustomFields.length > 0 && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Campos personalizados de tu plantilla
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {relevantCustomFields.map((cf) => {
                const val = customValues[cf.id] ?? '';
                return (
                  <div key={cf.id}>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      {cf.name} {cf.required ? '*' : ''}
                    </label>
                    {cf.fieldType === 'select' ? (
                      <select
                        required={cf.required}
                        value={String(val)}
                        onChange={(e) =>
                          setCustomValues((prev) => ({ ...prev, [cf.id]: e.target.value }))
                        }
                        className="w-full min-h-[44px] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl"
                      >
                        <option value="">Seleccionar...</option>
                        {cf.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={
                          cf.fieldType === 'number'
                            ? 'number'
                            : cf.fieldType === 'date'
                              ? 'date'
                              : 'text'
                        }
                        inputMode={cf.fieldType === 'number' ? 'decimal' : undefined}
                        required={cf.required}
                        value={String(val)}
                        onChange={(e) =>
                          setCustomValues((prev) => ({
                            ...prev,
                            [cf.id]:
                              cf.fieldType === 'number' && e.target.value !== ''
                                ? Number(e.target.value)
                                : e.target.value,
                          }))
                        }
                        className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Submit Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        {!editingTransaction ? (
          <label className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={stayOnForm}
              onChange={(e) => setStayOnForm(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:ring-slate-900"
            />
            <span>Permanecer aquí para seguir agregando movimientos</span>
          </label>
        ) : (
          <button
            type="button"
            onClick={onCancelEdit}
            className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Cancelar edición
          </button>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="min-h-[48px] px-6 py-3 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white rounded-xl active:scale-[0.99] transition-all disabled:opacity-60 whitespace-nowrap"
        >
          {submitting
            ? 'Guardando...'
            : editingTransaction
              ? 'Guardar cambios'
              : type === 'entrada'
                ? 'Guardar Entrada'
                : 'Guardar Salida'}
        </button>
      </div>
    </form>
  );
}
