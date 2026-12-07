export type TransactionType = 'entrada' | 'salida';
export type TransactionStatus = 'completado' | 'pendiente';
export type CurrencyCode = 'MXN' | 'USD' | 'COP' | 'ARS' | 'EUR' | 'PEN' | 'CLP' | 'BRL';

export type CustomFieldTarget = 'both' | 'entrada' | 'salida';
export type CustomFieldInputType = 'text' | 'number' | 'select' | 'date';

export interface CustomFieldDef {
  id: string;
  userId: string;
  name: string;
  targetType: CustomFieldTarget;
  fieldType: CustomFieldInputType;
  options: string[];
  required: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  currency: CurrencyCode;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPreferences {
  userId: string;
  currency: CurrencyCode;
  expenseCategories: string[];
  incomeCategories: string[];
  accounts: string[];
  paymentMethods: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Transaction {
  id: string;
  userId: string;
  type: TransactionType;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm or ""
  amount: number;
  currency: CurrencyCode;
  description: string;
  category: string;
  subcategory: string;
  counterparty: string;
  paymentMethod: string;
  account: string;
  classification: string;
  status: TransactionStatus;
  reference: string;
  notes: string;
  customValues: Record<string, string | number>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type TransactionInput = Omit<Transaction, 'id' | 'userId' | 'createdAt' | 'updatedAt'>;

export type DatePreset = 'all' | 'today' | 'week' | 'month' | 'quarter' | 'year' | 'custom';

export interface FilterState {
  search: string;
  type: 'all' | TransactionType;
  category: string;
  datePreset: DatePreset;
  dateFrom: string;
  dateTo: string;
}

export type MonthCode =
  | '01'
  | '02'
  | '03'
  | '04'
  | '05'
  | '06'
  | '07'
  | '08'
  | '09'
  | '10'
  | '11'
  | '12';

export interface MonthlyPaymentItem {
  id: string;
  userId: string;
  year: number;
  description: string;
  monthlyAmount: number;
  paidMonths: MonthCode[];
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type MonthlyPaymentInput = Omit<
  MonthlyPaymentItem,
  'id' | 'userId' | 'createdAt' | 'updatedAt'
>;

export type AppTab = 'dashboard' | 'register' | 'ledger' | 'monthly' | 'excel' | 'settings';
