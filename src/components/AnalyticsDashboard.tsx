import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Download, Layers, Plus, Wallet } from 'lucide-react';
import type { Transaction, TransactionType } from '../types/finance';
import { formatCOP, formatDateDMY } from '../utils/format';

interface AnalyticsDashboardProps {
  transactions: Transaction[];
  allTransactionsCount: number;
  loading: boolean;
  onQuickRegister: () => void;
  onExportExcel: () => void;
}

const CHART_PALETTE = [
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#8B5CF6',
  '#06B6D4',
  '#64748B',
  '#EC4899',
];

export function AnalyticsDashboard({
  transactions,
  allTransactionsCount,
  loading,
  onQuickRegister,
  onExportExcel,
}: AnalyticsDashboardProps) {
  const [breakdownType, setBreakdownType] = useState<TransactionType>('salida');
  const [activeBucketIdx, setActiveBucketIdx] = useState<number | null>(null);

  const metrics = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    let countIn = 0;
    let countOut = 0;

    for (const tx of transactions) {
      if (tx.type === 'entrada') {
        totalIn += tx.amount;
        countIn += 1;
      } else {
        totalOut += tx.amount;
        countOut += 1;
      }
    }

    const net = totalIn - totalOut;
    const savingsRate = totalIn > 0 ? Math.round(((totalIn - totalOut) / totalIn) * 100) : 0;
    const totalCount = countIn + countOut;
    const avgOut = countOut > 0 ? Math.round(totalOut / countOut) : 0;

    return {
      totalIn,
      totalOut,
      countIn,
      countOut,
      net,
      savingsRate,
      totalCount,
      avgOut,
    };
  }, [transactions]);

  const cashflowSeries = useMemo(() => {
    if (!transactions.length) return { mode: 'day' as const, buckets: [] };

    const dates = transactions.map((t) => t.date).sort();
    const minDate = dates[0];
    const maxDate = dates[dates.length - 1];
    const diffDays =
      (new Date(maxDate).getTime() - new Date(minDate).getTime()) / (1000 * 60 * 60 * 24);
    const useMonth = diffDays > 45;

    const map = new Map<string, { label: string; displayKey: string; entrada: number; salida: number }>();
    for (const tx of transactions) {
      const key = useMonth ? tx.date.slice(0, 7) : tx.date;
      const existing = map.get(key) || {
        label: useMonth
          ? `${key.slice(5, 7)}/${key.slice(2, 4)}`
          : `${key.slice(8, 10)}/${key.slice(5, 7)}`,
        displayKey: useMonth
          ? `${key.slice(5, 7)}/${key.slice(0, 4)}`
          : formatDateDMY(key),
        entrada: 0,
        salida: 0,
      };
      if (tx.type === 'entrada') existing.entrada += tx.amount;
      else existing.salida += tx.amount;
      map.set(key, existing);
    }

    const sortedKeys = Array.from(map.keys()).sort();
    const trimmed = sortedKeys.slice(-14);
    return {
      mode: useMonth ? ('month' as const) : ('day' as const),
      buckets: trimmed.map((k) => ({ key: k, ...map.get(k)! })),
    };
  }, [transactions]);

  const categoryBreakdown = useMemo(() => {
    const filtered = transactions.filter((t) => t.type === breakdownType);
    const total = filtered.reduce((acc, t) => acc + t.amount, 0);
    const map = new Map<string, { amount: number; count: number }>();

    for (const tx of filtered) {
      const cur = map.get(tx.category) || { amount: 0, count: 0 };
      cur.amount += tx.amount;
      cur.count += 1;
      map.set(tx.category, cur);
    }

    const items = Array.from(map.entries())
      .map(([name, info], idx) => ({
        name,
        amount: info.amount,
        count: info.count,
        pct: total > 0 ? Math.round((info.amount / total) * 1000) / 10 : 0,
        color: CHART_PALETTE[idx % CHART_PALETTE.length],
      }))
      .sort((a, b) => b.amount - a.amount);

    return { total, items };
  }, [transactions, breakdownType]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-28 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 animate-pulse"
            />
          ))}
        </div>
        <div className="h-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (allTransactionsCount === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 sm:p-12 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 flex items-center justify-center mx-auto">
          <Wallet className="w-6 h-6" />
        </div>
        <div className="max-w-md mx-auto space-y-1.5">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Tu tablero de estadísticas está listo
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Registra tu primera entrada o salida en COP desde el celular o importa un Excel
            existente para ver gráficos, balances y el libro general acumulado.
          </p>
        </div>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onQuickRegister}
            className="min-h-[44px] px-5 py-2.5 bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white text-sm font-medium rounded-xl transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar primer movimiento</span>
          </button>
        </div>
      </div>
    );
  }

  const maxBucketValue = Math.max(
    1,
    ...cashflowSeries.buckets.flatMap((b) => [b.entrada, b.salida])
  );

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Balance Neto (COP)</span>
            <span>{metrics.net >= 0 ? 'Superávit' : 'Déficit'}</span>
          </div>
          <div
            className={`text-2xl font-bold font-mono tabular-nums ${
              metrics.net >= 0
                ? 'text-slate-900 dark:text-slate-100'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatCOP(metrics.net)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-2 tabular-nums">
            Margen neto: {metrics.savingsRate}%
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Total Entradas</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            +{formatCOP(metrics.totalIn)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-2 tabular-nums">
            {metrics.countIn} {metrics.countIn === 1 ? 'ingreso' : 'ingresos'} en la vista
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Total Salidas</span>
            <ArrowUpRight className="w-4 h-4 text-red-600 dark:text-red-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-red-700 dark:text-red-400">
            -{formatCOP(metrics.totalOut)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-2 tabular-nums">
            {metrics.countOut} {metrics.countOut === 1 ? 'gasto' : 'gastos'} en la vista
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Gasto Promedio</span>
            <Layers className="w-4 h-4 text-slate-500 dark:text-slate-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatCOP(metrics.avgOut)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-2 tabular-nums">
            {metrics.totalCount} movimientos totales
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Cashflow Bar Chart */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Flujo de Entradas vs Salidas
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Agrupado por {cashflowSeries.mode === 'month' ? 'mes' : 'día'} · Toca o pasa el
                cursor por una barra
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 dark:bg-emerald-500 inline-block" />
                Entradas
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-red-500 inline-block" />
                Salidas
              </span>
            </div>
          </div>

          {cashflowSeries.buckets.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              No hay datos en el rango seleccionado.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="h-56 w-full flex items-end gap-2 sm:gap-3 pt-4 pb-1 border-b border-slate-100 dark:border-slate-800 overflow-x-auto">
                {cashflowSeries.buckets.map((bucket, idx) => {
                  const inPct = Math.max(2, Math.round((bucket.entrada / maxBucketValue) * 100));
                  const outPct = Math.max(2, Math.round((bucket.salida / maxBucketValue) * 100));
                  const isActive = activeBucketIdx === idx;
                  return (
                    <button
                      key={bucket.key}
                      type="button"
                      onClick={() => setActiveBucketIdx(isActive ? null : idx)}
                      onMouseEnter={() => setActiveBucketIdx(idx)}
                      className={`flex-1 min-w-[34px] h-full flex flex-col justify-end items-center group rounded-lg px-1 transition-colors ${
                        isActive ? 'bg-slate-50 dark:bg-slate-800/70' : ''
                      }`}
                    >
                      <div className="w-full h-[170px] flex items-end justify-center gap-1">
                        <div
                          style={{ height: `${bucket.entrada > 0 ? inPct : 0}%` }}
                          className="w-2.5 sm:w-3.5 bg-emerald-600 dark:bg-emerald-500 rounded-t-sm transition-all"
                        />
                        <div
                          style={{ height: `${bucket.salida > 0 ? outPct : 0}%` }}
                          className="w-2.5 sm:w-3.5 bg-red-500 rounded-t-sm transition-all"
                        />
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-2 truncate max-w-full">
                        {bucket.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="min-h-[28px] flex flex-wrap items-center justify-between gap-2 text-xs">
                {activeBucketIdx !== null && cashflowSeries.buckets[activeBucketIdx] ? (
                  <>
                    <span className="font-medium text-slate-700 dark:text-slate-300 font-mono">
                      Período {cashflowSeries.buckets[activeBucketIdx].displayKey}
                    </span>
                    <div className="flex items-center gap-4 font-mono tabular-nums">
                      <span className="text-emerald-700 dark:text-emerald-400">
                        Entradas: {formatCOP(cashflowSeries.buckets[activeBucketIdx].entrada)}
                      </span>
                      <span className="text-red-700 dark:text-red-400">
                        Salidas: {formatCOP(cashflowSeries.buckets[activeBucketIdx].salida)}
                      </span>
                    </div>
                  </>
                ) : (
                  <span className="text-slate-400 dark:text-slate-500">
                    Selecciona una columna para ver el detalle exacto del período.
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Category Breakdown Donut + List */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Por Categoría
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Distribución porcentual</p>
            </div>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setBreakdownType('salida')}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                  breakdownType === 'salida'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Salidas
              </button>
              <button
                type="button"
                onClick={() => setBreakdownType('entrada')}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                  breakdownType === 'entrada'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Entradas
              </button>
            </div>
          </div>

          {categoryBreakdown.items.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              No hay {breakdownType === 'salida' ? 'salidas' : 'entradas'} con los filtros actuales.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-5">
                <svg viewBox="0 0 140 140" className="w-32 h-32 shrink-0 -rotate-90">
                  <circle
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="transparent"
                    className="stroke-slate-100 dark:stroke-slate-800"
                    strokeWidth="16"
                  />
                  {categoryBreakdown.items.map((item) => {
                    const segLength =
                      categoryBreakdown.total > 0
                        ? (item.amount / categoryBreakdown.total) * circumference
                        : 0;
                    const dashArray = `${segLength} ${circumference}`;
                    const dashOffset = -cumulativeOffset;
                    cumulativeOffset += segLength;
                    return (
                      <circle
                        key={item.name}
                        cx="70"
                        cy="70"
                        r={radius}
                        fill="transparent"
                        stroke={item.color}
                        strokeWidth="16"
                        strokeDasharray={dashArray}
                        strokeDashoffset={dashOffset}
                      />
                    );
                  })}
                </svg>

                <div className="min-w-0">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Total {breakdownType === 'salida' ? 'Salidas' : 'Entradas'}
                  </div>
                  <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 truncate">
                    {formatCOP(categoryBreakdown.total)}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {categoryBreakdown.items.length}{' '}
                    {categoryBreakdown.items.length === 1 ? 'categoría' : 'categorías'}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 max-h-44 overflow-y-auto pr-1">
                {categoryBreakdown.items.map((item) => (
                  <div key={item.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                          {item.name}
                        </span>
                      </div>
                      <div className="font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0">
                        {formatCOP(item.amount)} · {item.pct}%
                      </div>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Direct Excel Export Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Respaldo general en Excel
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Descarga tu registro general en formato <span className="font-mono">.xlsx</span> en COP
            con hojas separadas de entradas, salidas, estadísticas y saldo acumulado.
          </p>
        </div>
        <button
          type="button"
          onClick={onExportExcel}
          className="min-h-[44px] px-5 py-2.5 bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white text-sm font-medium rounded-xl transition-colors flex items-center justify-center gap-2 shrink-0 whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          <span>Descargar Excel ahora</span>
        </button>
      </div>
    </div>
  );
}
