import * as XLSX from 'xlsx';
import { MONTHS } from '../constants/validation';
import type {
  CustomFieldDef,
  MonthlyPaymentItem,
  Transaction,
  TransactionInput,
} from '../types/finance';
import { formatDateDMY, getTodayISO, sortTransactionsOldestFirst } from './format';

export interface LedgerRowWithBalance extends Transaction {
  runningBalance: number;
}

export function buildLedgerWithRunningBalance(
  transactions: Transaction[]
): LedgerRowWithBalance[] {
  const chronological = sortTransactionsOldestFirst(transactions);
  let balance = 0;
  return chronological.map((tx) => {
    const delta = tx.type === 'entrada' ? tx.amount : -tx.amount;
    balance = Math.round(balance + delta);
    return {
      ...tx,
      runningBalance: balance,
    };
  });
}

function autoFitColumns(rows: Record<string, unknown>[]): { wch: number }[] {
  if (!rows.length) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    let maxLen = key.length;
    for (const row of rows) {
      const val = row[key];
      const len = val === null || val === undefined ? 0 : String(val).length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(Math.max(maxLen + 3, 12), 42) };
  });
}

export function exportTransactionsToExcel(
  transactions: Transaction[],
  customFields: CustomFieldDef[],
  filePrefix = 'Finanzas_Personales_Registro_General'
): string {
  const workbook = XLSX.utils.book_new();
  const ledgerRows = buildLedgerWithRunningBalance(transactions);

  // Sheet 1: Registro General
  const generalData = ledgerRows.map((tx, idx) => {
    const base: Record<string, string | number> = {
      '#': idx + 1,
      Fecha: formatDateDMY(tx.date),
      Tipo: tx.type === 'entrada' ? 'Entrada' : 'Salida',
      Concepto: tx.description,
      Categoría: tx.category,
      'Entrada (COP)': tx.type === 'entrada' ? tx.amount : 0,
      'Salida (COP)': tx.type === 'salida' ? tx.amount : 0,
      'Flujo Neto (COP)': tx.type === 'entrada' ? tx.amount : -tx.amount,
      'Saldo Acumulado (COP)': tx.runningBalance,
    };

    for (const cf of customFields) {
      const raw = tx.customValues?.[cf.id];
      base[cf.name] =
        raw !== undefined
          ? cf.fieldType === 'date' && typeof raw === 'string'
            ? formatDateDMY(raw)
            : raw
          : '';
    }
    return base;
  });

  const generalSheet = XLSX.utils.json_to_sheet(
    generalData.length
      ? generalData
      : [
          {
            '#': '',
            Fecha: '',
            Tipo: '',
            Concepto: 'Sin movimientos registrados',
          },
        ]
  );
  generalSheet['!cols'] = autoFitColumns(generalData);
  XLSX.utils.book_append_sheet(workbook, generalSheet, 'Registro General');

  // Sheet 2: Entradas
  const incomeRows = ledgerRows
    .filter((tx) => tx.type === 'entrada')
    .map((tx, idx) => {
      const row: Record<string, string | number> = {
        '#': idx + 1,
        Fecha: formatDateDMY(tx.date),
        Concepto: tx.description,
        Categoría: tx.category,
        'Monto (COP)': tx.amount,
      };
      for (const cf of customFields.filter((f) => f.targetType !== 'salida')) {
        const raw = tx.customValues?.[cf.id];
        row[cf.name] =
          raw !== undefined
            ? cf.fieldType === 'date' && typeof raw === 'string'
              ? formatDateDMY(raw)
              : raw
            : '';
      }
      return row;
    });

  const incomeSheet = XLSX.utils.json_to_sheet(
    incomeRows.length ? incomeRows : [{ Fecha: '', Concepto: 'Sin entradas registradas', 'Monto (COP)': 0 }]
  );
  incomeSheet['!cols'] = autoFitColumns(incomeRows);
  XLSX.utils.book_append_sheet(workbook, incomeSheet, 'Entradas');

  // Sheet 3: Salidas
  const expenseRows = ledgerRows
    .filter((tx) => tx.type === 'salida')
    .map((tx, idx) => {
      const row: Record<string, string | number> = {
        '#': idx + 1,
        Fecha: formatDateDMY(tx.date),
        Concepto: tx.description,
        Categoría: tx.category,
        'Monto (COP)': tx.amount,
      };
      for (const cf of customFields.filter((f) => f.targetType !== 'entrada')) {
        const raw = tx.customValues?.[cf.id];
        row[cf.name] =
          raw !== undefined
            ? cf.fieldType === 'date' && typeof raw === 'string'
              ? formatDateDMY(raw)
              : raw
            : '';
      }
      return row;
    });

  const expenseSheet = XLSX.utils.json_to_sheet(
    expenseRows.length ? expenseRows : [{ Fecha: '', Concepto: 'Sin salidas registradas', 'Monto (COP)': 0 }]
  );
  expenseSheet['!cols'] = autoFitColumns(expenseRows);
  XLSX.utils.book_append_sheet(workbook, expenseSheet, 'Salidas');

  // Sheet 4: Estadísticas
  const totalIn = ledgerRows
    .filter((t) => t.type === 'entrada')
    .reduce((acc, t) => acc + t.amount, 0);
  const totalOut = ledgerRows
    .filter((t) => t.type === 'salida')
    .reduce((acc, t) => acc + t.amount, 0);
  const net = totalIn - totalOut;

  const byCategoryMap = new Map<string, { type: string; total: number; count: number }>();
  for (const tx of ledgerRows) {
    const key = `${tx.type}::${tx.category}`;
    const prev = byCategoryMap.get(key) || {
      type: tx.type === 'entrada' ? 'Entrada' : 'Salida',
      total: 0,
      count: 0,
    };
    prev.total = Math.round(prev.total + tx.amount);
    prev.count += 1;
    byCategoryMap.set(key, prev);
  }

  const statsRows: Record<string, string | number>[] = [
    { Indicador: 'Fecha de exportación', Valor: formatDateDMY(getTodayISO()), Detalle: '' },
    { Indicador: 'Moneda', Valor: 'COP', Detalle: 'Pesos Colombianos' },
    { Indicador: 'Total Entradas', Valor: totalIn, Detalle: `${incomeRows.length} registros` },
    { Indicador: 'Total Salidas', Valor: totalOut, Detalle: `${expenseRows.length} registros` },
    { Indicador: 'Balance Neto', Valor: net, Detalle: net >= 0 ? 'Superávit' : 'Déficit' },
    { Indicador: '', Valor: '', Detalle: '' },
    { Indicador: '--- Desglose por Categoría ---', Valor: 'Total (COP)', Detalle: 'Movimientos' },
    ...Array.from(byCategoryMap.entries())
      .sort((a, b) => b[1].total - a[1].total)
      .map(([key, info]) => ({
        Indicador: `${info.type}: ${key.split('::')[1]}`,
        Valor: info.total,
        Detalle: `${info.count} movs`,
      })),
  ];

  const statsSheet = XLSX.utils.json_to_sheet(statsRows);
  statsSheet['!cols'] = [{ wch: 36 }, { wch: 18 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(workbook, statsSheet, 'Estadísticas');

  const filename = `${filePrefix}_${getTodayISO()}.xlsx`;
  XLSX.writeFile(workbook, filename);
  return filename;
}

function normalizeImportedDate(val: unknown): string {
  if (typeof val === 'number' && val > 20000 && val < 80000) {
    const utcDays = Math.floor(val - 25569);
    const utcValue = utcDays * 86400;
    const dateInfo = new Date(utcValue * 1000);
    const y = dateInfo.getUTCFullYear();
    const m = String(dateInfo.getUTCMonth() + 1).padStart(2, '0');
    const d = String(dateInfo.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const str = String(val ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const slashMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (slashMatch) {
    const d = slashMatch[1].padStart(2, '0');
    const m = slashMatch[2].padStart(2, '0');
    const y = slashMatch[3].length === 2 ? `20${slashMatch[3]}` : slashMatch[3];
    return `${y}-${m}-${d}`;
  }
  return getTodayISO();
}

export async function parseExcelImport(file: File): Promise<TransactionInput[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('El archivo Excel no contiene hojas válidas.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  const parsed: TransactionInput[] = [];

  for (const row of rawRows) {
    const lowerMap = new Map<string, unknown>();
    for (const [k, v] of Object.entries(row)) {
      lowerMap.set(k.trim().toLowerCase(), v);
    }

    const pick = (...names: string[]): unknown => {
      for (const n of names) {
        if (lowerMap.has(n)) return lowerMap.get(n);
      }
      return '';
    };

    const entradaAmt = Number(
      String(pick('entrada (cop)', 'entrada (+)', 'entrada', 'ingreso', 'ingresos') || '0').replace(
        /[^0-9-]/g,
        ''
      )
    );
    const salidaAmt = Number(
      String(pick('salida (cop)', 'salida (-)', 'salida', 'gasto', 'egreso', 'salidas') || '0').replace(
        /[^0-9-]/g,
        ''
      )
    );
    const singleAmt = Number(
      String(pick('monto (cop)', 'monto', 'importe', 'valor', 'total', 'cantidad') || '0').replace(
        /[^0-9-]/g,
        ''
      )
    );

    const rawType = String(pick('tipo', 'movimiento', 'naturaleza') || '')
      .trim()
      .toLowerCase();

    let type: 'entrada' | 'salida' = 'salida';
    let amount = 0;

    if (entradaAmt > 0 && salidaAmt === 0) {
      type = 'entrada';
      amount = entradaAmt;
    } else if (salidaAmt > 0 && entradaAmt === 0) {
      type = 'salida';
      amount = salidaAmt;
    } else if (singleAmt !== 0) {
      if (
        rawType.includes('entrad') ||
        rawType.includes('ingres') ||
        rawType.includes('income') ||
        rawType === '+'
      ) {
        type = 'entrada';
        amount = Math.abs(singleAmt);
      } else {
        type = 'salida';
        amount = Math.abs(singleAmt);
      }
    }

    const description = String(
      pick('concepto', 'descripción', 'descripcion', 'detalle', 'titulo') || ''
    ).trim();

    if (!description || !Number.isFinite(amount) || amount <= 0) {
      continue;
    }

    parsed.push({
      type,
      date: normalizeImportedDate(pick('fecha', 'date', 'dia')),
      time: '',
      amount: Math.round(amount),
      currency: 'COP',
      description: description.slice(0, 180),
      category:
        String(pick('categoría', 'categoria', 'category', 'rubro') || '').trim().slice(0, 60) ||
        (type === 'entrada' ? 'Otros Ingresos' : 'Otros Gastos'),
      subcategory: '',
      counterparty: '',
      paymentMethod: 'General',
      account: 'Principal',
      classification: '',
      status: 'completado',
      reference: '',
      notes: '',
      customValues: {},
    });
  }

  return parsed;
}

export function exportMonthlyPaymentsToExcel(items: MonthlyPaymentItem[], year: number): string {
  const workbook = XLSX.utils.book_new();

  const rows: Record<string, string | number>[] = items.map((item) => {
    const row: Record<string, string | number> = {
      Descripción: item.description,
    };
    for (const m of MONTHS) {
      row[m.name] = item.paidMonths.includes(m.code) ? 'Pagado' : 'Pendiente';
    }
    row['Monto Mensual (COP)'] = item.monthlyAmount;
    row['Meses Pagados'] = item.paidMonths.length;
    row['Total Pagado Año (COP)'] = item.monthlyAmount * item.paidMonths.length;
    return row;
  });

  const totalMonthly = items.reduce((acc, i) => acc + i.monthlyAmount, 0);
  const totalRow: Record<string, string | number> = {
    Descripción: 'TOTAL MENSUAL',
  };
  for (const m of MONTHS) {
    const monthPaid = items
      .filter((i) => i.paidMonths.includes(m.code))
      .reduce((acc, i) => acc + i.monthlyAmount, 0);
    totalRow[m.name] = monthPaid;
  }
  totalRow['Monto Mensual (COP)'] = totalMonthly;
  totalRow['Meses Pagados'] = '';
  totalRow['Total Pagado Año (COP)'] = items.reduce(
    (acc, i) => acc + i.monthlyAmount * i.paidMonths.length,
    0
  );
  rows.push(totalRow);

  const sheet = XLSX.utils.json_to_sheet(rows);
  sheet['!cols'] = autoFitColumns(rows);
  XLSX.utils.book_append_sheet(workbook, sheet, `Pagos ${year}`);

  const filename = `Finanzas_Personales_Pagos_Mensuales_${year}_${getTodayISO()}.xlsx`;
  XLSX.writeFile(workbook, filename);
  return filename;
}
