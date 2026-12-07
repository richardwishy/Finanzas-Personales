import { useState, type FormEvent } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { VALIDATION_LIMITS } from '../constants/validation';
import type {
  CustomFieldDef,
  CustomFieldInputType,
  CustomFieldTarget,
  UserPreferences,
} from '../types/finance';

interface SettingsPanelProps {
  preferences: UserPreferences;
  customFields: CustomFieldDef[];
  onSavePreferences: (
    next: Pick<
      UserPreferences,
      'currency' | 'expenseCategories' | 'incomeCategories' | 'accounts' | 'paymentMethods'
    >
  ) => Promise<void>;
  onCreateCustomField: (
    field: Omit<CustomFieldDef, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onDeleteCustomField: (fieldId: string) => Promise<void>;
}

export function SettingsPanel({
  preferences,
  customFields,
  onSavePreferences,
  onCreateCustomField,
  onDeleteCustomField,
}: SettingsPanelProps) {
  const [expenseCats, setExpenseCats] = useState<string[]>(preferences.expenseCategories);
  const [incomeCats, setIncomeCats] = useState<string[]>(preferences.incomeCategories);

  const [newExpCat, setNewExpCat] = useState('');
  const [newIncCat, setNewIncCat] = useState('');
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [cfName, setCfName] = useState('');
  const [cfTarget, setCfTarget] = useState<CustomFieldTarget>('both');
  const [cfType, setCfType] = useState<CustomFieldInputType>('text');
  const [cfOptionsText, setCfOptionsText] = useState('');
  const [cfRequired, setCfRequired] = useState(false);
  const [savingField, setSavingField] = useState(false);

  const addItem = (
    value: string,
    list: string[],
    setter: (next: string[]) => void,
    clearInput: () => void,
    max: number
  ) => {
    const clean = value.trim().slice(0, 60);
    if (!clean || list.length >= max) return;
    if (!list.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      setter([...list, clean]);
    }
    clearInput();
  };

  const handleSavePrefs = async () => {
    setSavingPrefs(true);
    setSavedNotice(null);
    try {
      await onSavePreferences({
        currency: 'COP',
        expenseCategories: expenseCats,
        incomeCategories: incomeCats,
        accounts: preferences.accounts,
        paymentMethods: preferences.paymentMethods,
      });
      setSavedNotice('Categorías guardadas correctamente.');
      setTimeout(() => setSavedNotice(null), 3000);
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleAddCustomField = async (e: FormEvent) => {
    e.preventDefault();
    if (!cfName.trim()) return;
    setSavingField(true);
    try {
      const options =
        cfType === 'select'
          ? cfOptionsText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, VALIDATION_LIMITS.OPTIONS_MAX_COUNT)
          : [];
      await onCreateCustomField({
        name: cfName.trim().slice(0, VALIDATION_LIMITS.CUSTOM_FIELD_NAME_MAX_LEN),
        targetType: cfTarget,
        fieldType: cfType,
        options,
        required: cfRequired,
      });
      setCfName('');
      setCfOptionsText('');
      setCfRequired(false);
    } finally {
      setSavingField(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Custom Fields Builder */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Campos personalizados del formulario y Excel
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
            Agrega columnas específicas que necesites capturar en tus entradas o salidas.
            Aparecerán automáticamente en el formulario móvil y en el Excel exportado.
          </p>
        </div>

        <form
          onSubmit={handleAddCustomField}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end pt-2 border-t border-slate-100 dark:border-slate-800"
        >
          <div className="lg:col-span-4">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Nombre del campo *
            </label>
            <input
              type="text"
              required
              maxLength={VALIDATION_LIMITS.CUSTOM_FIELD_NAME_MAX_LEN}
              placeholder="Ej. Sucursal, Cliente, Responsable"
              value={cfName}
              onChange={(e) => setCfName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Aplica para
            </label>
            <select
              value={cfTarget}
              onChange={(e) => setCfTarget(e.target.value as CustomFieldTarget)}
              className="w-full min-h-[44px] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl"
            >
              <option value="both">Entradas y Salidas</option>
              <option value="salida">Solo Salidas</option>
              <option value="entrada">Solo Entradas</option>
            </select>
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Tipo de dato
            </label>
            <select
              value={cfType}
              onChange={(e) => setCfType(e.target.value as CustomFieldInputType)}
              className="w-full min-h-[44px] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl"
            >
              <option value="text">Texto libre</option>
              <option value="number">Número</option>
              <option value="date">Fecha</option>
              <option value="select">Lista de opciones</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={savingField}
              className="w-full min-h-[44px] px-4 py-2 bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Agregar</span>
            </button>
          </div>

          {cfType === 'select' && (
            <div className="sm:col-span-2 lg:col-span-8">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Opciones separadas por coma
              </label>
              <input
                type="text"
                placeholder="Ej. Norte, Centro, Sur"
                value={cfOptionsText}
                onChange={(e) => setCfOptionsText(e.target.value)}
                className="w-full min-h-[42px] px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl"
              />
            </div>
          )}

          <div className="sm:col-span-2 lg:col-span-4 flex items-center">
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer min-h-[40px]">
              <input
                type="checkbox"
                checked={cfRequired}
                onChange={(e) => setCfRequired(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-slate-900"
              />
              <span>Campo obligatorio al registrar</span>
            </label>
          </div>
        </form>

        {customFields.length > 0 && (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800 pt-2">
            {customFields.map((cf) => (
              <div key={cf.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {cf.name} {cf.required ? '(Obligatorio)' : ''}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Aplica:{' '}
                    {cf.targetType === 'both'
                      ? 'Entradas y Salidas'
                      : cf.targetType === 'entrada'
                        ? 'Solo Entradas'
                        : 'Solo Salidas'}{' '}
                    · Tipo: {cf.fieldType}
                    {cf.options.length > 0 ? ` · Opciones: ${cf.options.join(', ')}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void onDeleteCustomField(cf.id)}
                  aria-label={`Eliminar campo ${cf.name}`}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 rounded-xl transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Categories only (currency locked to COP, payment/accounts removed) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Categorías de Entradas y Salidas
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Moneda configurada exclusivamente en Pesos Colombianos (COP).
            </p>
          </div>

          <button
            type="button"
            disabled={savingPrefs}
            onClick={() => void handleSavePrefs()}
            className="min-h-[44px] px-5 py-2.5 bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white text-xs sm:text-sm font-semibold rounded-xl transition-colors disabled:opacity-60"
          >
            {savingPrefs ? 'Guardando...' : 'Guardar categorías'}
          </button>
        </div>

        {savedNotice && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <Check className="w-4 h-4" />
            <span>{savedNotice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-100 dark:border-slate-800">
          <EditableListBlock
            title="Categorías de Salidas (Gastos)"
            items={expenseCats}
            inputValue={newExpCat}
            placeholder="Nueva categoría de gasto..."
            onInputChange={setNewExpCat}
            onAdd={() =>
              addItem(
                newExpCat,
                expenseCats,
                setExpenseCats,
                () => setNewExpCat(''),
                VALIDATION_LIMITS.CATEGORIES_MAX_COUNT
              )
            }
            onRemove={(item) => setExpenseCats(expenseCats.filter((i) => i !== item))}
          />

          <EditableListBlock
            title="Categorías de Entradas (Ingresos)"
            items={incomeCats}
            inputValue={newIncCat}
            placeholder="Nueva categoría de ingreso..."
            onInputChange={setNewIncCat}
            onAdd={() =>
              addItem(
                newIncCat,
                incomeCats,
                setIncomeCats,
                () => setNewIncCat(''),
                VALIDATION_LIMITS.CATEGORIES_MAX_COUNT
              )
            }
            onRemove={(item) => setIncomeCats(incomeCats.filter((i) => i !== item))}
          />
        </div>
      </div>
    </div>
  );
}

interface EditableListBlockProps {
  title: string;
  items: string[];
  inputValue: string;
  placeholder: string;
  onInputChange: (val: string) => void;
  onAdd: () => void;
  onRemove: (item: string) => void;
}

function EditableListBlock({
  title,
  items,
  inputValue,
  placeholder,
  onInputChange,
  onAdd,
  onRemove,
}: EditableListBlockProps) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <div className="flex gap-2">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onAdd();
            }
          }}
          placeholder={placeholder}
          className="flex-1 min-h-[42px] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl"
        />
        <button
          type="button"
          onClick={onAdd}
          className="min-h-[42px] px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
        >
          Añadir
        </button>
      </div>
      <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl max-h-48 overflow-y-auto">
        {items.map((item) => (
          <div
            key={item}
            className="px-3 py-2 flex items-center justify-between text-xs text-slate-700 dark:text-slate-300"
          >
            <span className="truncate">{item}</span>
            <button
              type="button"
              onClick={() => onRemove(item)}
              disabled={items.length <= 1}
              aria-label={`Quitar ${item}`}
              className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-30"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
