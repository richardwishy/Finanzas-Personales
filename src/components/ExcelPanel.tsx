import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Check, Download, FileSpreadsheet, Upload } from 'lucide-react';
import type { CustomFieldDef, Transaction, TransactionInput } from '../types/finance';
import {
  buildLedgerWithRunningBalance,
  exportTransactionsToExcel,
  parseExcelImport,
} from '../utils/excel';
import { formatCOP, formatDateDMY } from '../utils/format';

interface ExcelPanelProps {
  allTransactions: Transaction[];
  filteredTransactions: Transaction[];
  customFields: CustomFieldDef[];
  onImportTransactions: (items: TransactionInput[]) => Promise<number>;
}

export function ExcelPanel({
  allTransactions,
  filteredTransactions,
  customFields,
  onImportTransactions,
}: ExcelPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<TransactionInput[] | null>(null);
  const [importing, setImporting] = useState(false);

  const ledgerWithBalance = useMemo(
    () => buildLedgerWithRunningBalance(filteredTransactions),
    [filteredTransactions]
  );

  const handleExportAll = () => {
    setErrorMessage(null);
    const filename = exportTransactionsToExcel(
      allTransactions,
      customFields,
      'Finanzas_Personales_General_Completo'
    );
    setStatusMessage(`Archivo generado: ${filename} (${allTransactions.length} movimientos).`);
  };

  const handleExportFiltered = () => {
    setErrorMessage(null);
    const filename = exportTransactionsToExcel(
      filteredTransactions,
      customFields,
      'Finanzas_Personales_Filtrado'
    );
    setStatusMessage(
      `Archivo filtrado generado: ${filename} (${filteredTransactions.length} movimientos).`
    );
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const rows = await parseExcelImport(file);
      if (rows.length === 0) {
        setErrorMessage(
          'No se detectaron filas válidas. Asegúrate de incluir columnas como Fecha, Concepto y Monto (o Entrada / Salida).'
        );
        setPendingImport(null);
      } else {
        setPendingImport(rows);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'No se pudo leer el archivo Excel.');
      setPendingImport(null);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport || pendingImport.length === 0) return;
    setImporting(true);
    setErrorMessage(null);
    try {
      const count = await onImportTransactions(pendingImport);
      setPendingImport(null);
      setStatusMessage(`Se guardaron ${count} movimientos desde Excel en tu registro permanente.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Error al guardar los datos.');
    } finally {
      setImporting(false);
    }
  };

  const isFiltered = filteredTransactions.length !== allTransactions.length;

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-slate-100">
              Registro General en Excel (.xlsx)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
              Todos tus movimientos permanecen guardados en la nube en COP y puedes generar un
              archivo Excel con cuatro hojas (<span className="font-mono">Registro General</span>,{' '}
              <span className="font-mono">Entradas</span>,{' '}
              <span className="font-mono">Salidas</span> y{' '}
              <span className="font-mono">Estadísticas</span>) incluyendo saldo acumulado.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportAll}
              disabled={allTransactions.length === 0}
              className="min-h-[44px] px-4 py-2.5 bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white text-xs sm:text-sm font-medium rounded-xl transition-colors flex items-center gap-2 disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Exportar Completo ({allTransactions.length})</span>
            </button>

            {isFiltered && (
              <button
                type="button"
                onClick={handleExportFiltered}
                disabled={filteredTransactions.length === 0}
                className="min-h-[44px] px-4 py-2.5 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-2 disabled:opacity-50 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Exportar Filtrado ({filteredTransactions.length})</span>
              </button>
            )}
          </div>
        </div>

        {statusMessage && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-xs font-medium text-red-700 dark:text-red-300"
          >
            {errorMessage}
          </div>
        )}

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Importar desde archivo Excel o CSV
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sube un libro previo con columnas Fecha, Concepto, Categoría y Monto (o
              Entrada/Salida) para integrarlo.
            </p>
          </div>
          <div className="shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
              id="excel-import-input"
            />
            <label
              htmlFor="excel-import-input"
              className="min-h-[44px] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl cursor-pointer transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Upload className="w-4 h-4" />
              <span>Seleccionar archivo .xlsx / .csv</span>
            </label>
          </div>
        </div>

        {pendingImport && (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-700 dark:text-slate-300">
                Se detectaron{' '}
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {pendingImport.length}
                </span>{' '}
                movimientos listos para importar.
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPendingImport(null)}
                  className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => void handleConfirmImport()}
                  className="min-h-[40px] px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white rounded-xl disabled:opacity-60"
                >
                  {importing ? 'Importando...' : `Guardar ${pendingImport.length} registros`}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live Spreadsheet Preview */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Vista previa: Hoja &ldquo;Registro General&rdquo;
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Orden cronológico con cálculo automático de saldo acumulado (COP)
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {ledgerWithBalance.length} filas
          </span>
        </div>

        {ledgerWithBalance.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Aún no hay filas para mostrar en la vista previa de Excel.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-mono">
                  <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800">#</th>
                  <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800">
                    Fecha
                  </th>
                  <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800">
                    Tipo
                  </th>
                  <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800">
                    Concepto
                  </th>
                  <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800">
                    Categoría
                  </th>
                  <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-right">
                    Entrada (COP)
                  </th>
                  <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-right">
                    Salida (COP)
                  </th>
                  <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-right">
                    Saldo Acumulado
                  </th>
                  {customFields.map((cf) => (
                    <th
                      key={cf.id}
                      className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800"
                    >
                      {cf.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {ledgerWithBalance.map((row, idx) => (
                  <tr
                    key={row.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800/70 font-mono tabular-nums text-slate-400 dark:text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800/70 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {formatDateDMY(row.date)}
                    </td>
                    <td
                      className={`py-2.5 px-3 border-r border-slate-100 dark:border-slate-800/70 font-medium whitespace-nowrap ${
                        row.type === 'entrada'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {row.type === 'entrada' ? 'Entrada' : 'Salida'}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800/70 text-slate-900 dark:text-slate-100 max-w-[240px] truncate">
                      {row.description}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800/70 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {row.category}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800/70 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                      {row.type === 'entrada' ? formatCOP(row.amount) : '—'}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800/70 text-right font-mono tabular-nums text-red-700 dark:text-red-400 whitespace-nowrap">
                      {row.type === 'salida' ? formatCOP(row.amount) : '—'}
                    </td>
                    <td
                      className={`py-2.5 px-3 border-r border-slate-100 dark:border-slate-800/70 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        row.runningBalance >= 0
                          ? 'text-slate-900 dark:text-slate-100'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {formatCOP(row.runningBalance)}
                    </td>
                    {customFields.map((cf) => {
                      const rawVal = row.customValues?.[cf.id];
                      const displayVal =
                        cf.fieldType === 'date' && typeof rawVal === 'string'
                          ? formatDateDMY(rawVal)
                          : (rawVal ?? '');
                      return (
                        <td
                          key={cf.id}
                          className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800/70 text-slate-600 dark:text-slate-300 whitespace-nowrap"
                        >
                          {displayVal}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
