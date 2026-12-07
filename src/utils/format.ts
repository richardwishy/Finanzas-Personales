import type { DatePreset, FilterState, Transaction } from '../types/finance';

export function formatCOP(amount: number): string {
  try {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(Math.round(amount));
  } catch {
    return `$ ${Math.round(amount).toLocaleString('es-CO')}`;
  }
}

export function formatThousandsInput(rawDigits: string): string {
  const digits = rawDigits.replace(/\D/g, '');
  if (!digits) return '';
  const num = Number(digits);
  if (!Number.isFinite(num)) return '';
  return new Intl.NumberFormat('es-CO', {
    maximumFractionDigits: 0,
  }).format(num);
}

export function parseThousandsInput(formatted: string): number {
  const digits = formatted.replace(/\D/g, '');
  if (!digits) return 0;
  return Number(digits);
}

export function formatDateDMY(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function formatShortDate(dateStr: string): string {
  return formatDateDMY(dateStr);
}

export function parseDMYToISO(dmyStr: string): string | null {
  const match = dmyStr.trim().match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDateRangeForPreset(preset: DatePreset): { from: string; to: string } {
  const now = new Date();
  const to = getTodayISO();

  if (preset === 'all' || preset === 'custom') {
    return { from: '', to: '' };
  }
  if (preset === 'today') {
    return { from: to, to };
  }
  if (preset === 'week') {
    const start = new Date(now);
    const day = start.getDay();
    const diff = day === 0 ? 6 : day - 1;
    start.setDate(start.getDate() - diff);
    return { from: toISODate(start), to };
  }
  if (preset === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from: toISODate(start), to };
  }
  if (preset === 'quarter') {
    const start = new Date(now);
    start.setMonth(start.getMonth() - 3);
    return { from: toISODate(start), to };
  }
  if (preset === 'year') {
    const start = new Date(now.getFullYear(), 0, 1);
    return { from: toISODate(start), to };
  }
  return { from: '', to: '' };
}

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function applyTransactionFilters(
  transactions: Transaction[],
  filters: FilterState
): Transaction[] {
  const q = filters.search.trim().toLowerCase();
  const presetRange =
    filters.datePreset !== 'custom' ? getDateRangeForPreset(filters.datePreset) : null;
  const fromDate = filters.datePreset === 'custom' ? filters.dateFrom : presetRange?.from || '';
  const toDate = filters.datePreset === 'custom' ? filters.dateTo : presetRange?.to || '';

  return transactions.filter((tx) => {
    if (filters.type !== 'all' && tx.type !== filters.type) return false;
    if (filters.category !== 'all' && tx.category !== filters.category) return false;
    if (fromDate && tx.date < fromDate) return false;
    if (toDate && tx.date > toDate) return false;

    if (q) {
      const customText = Object.values(tx.customValues || {})
        .map((v) => String(v))
        .join(' ')
        .toLowerCase();
      const haystack = [tx.description, tx.category, customText].join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function sortTransactionsNewestFirst(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.id.localeCompare(a.id);
  });
}

export function sortTransactionsOldestFirst(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.id.localeCompare(b.id);
  });
}
