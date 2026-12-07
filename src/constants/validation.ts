import type { CurrencyCode } from '../types/finance';

// Synchronized verbatim with firebase-blueprint.json and firestore.rules
export const VALIDATION_LIMITS = {
  ID_MAX_LEN: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  TIME_PATTERN: /^(\d{2}:\d{2})?$/,
  DISPLAY_NAME_MAX_LEN: 120,
  EMAIL_MAX_LEN: 200,
  DESCRIPTION_MAX_LEN: 180,
  CATEGORY_MAX_LEN: 60,
  SUBCATEGORY_MAX_LEN: 60,
  COUNTERPARTY_MAX_LEN: 100,
  PAYMENT_METHOD_MAX_LEN: 60,
  ACCOUNT_MAX_LEN: 60,
  CLASSIFICATION_MAX_LEN: 40,
  REFERENCE_MAX_LEN: 80,
  NOTES_MAX_LEN: 500,
  CUSTOM_FIELD_NAME_MAX_LEN: 60,
  CUSTOM_VALUES_MAX_KEYS: 20,
  CATEGORIES_MAX_COUNT: 30,
  ACCOUNTS_MAX_COUNT: 20,
  PAYMENT_METHODS_MAX_COUNT: 20,
  OPTIONS_MAX_COUNT: 20,
  MAX_AMOUNT: 1_000_000_000,
} as const;

export const CURRENCIES: { code: CurrencyCode; label: string; symbol: string }[] = [
  { code: 'MXN', label: 'Peso Mexicano (MXN)', symbol: '$' },
  { code: 'USD', label: 'Dólar Estadounidense (USD)', symbol: 'US$' },
  { code: 'COP', label: 'Peso Colombiano (COP)', symbol: '$' },
  { code: 'ARS', label: 'Peso Argentino (ARS)', symbol: '$' },
  { code: 'EUR', label: 'Euro (EUR)', symbol: '€' },
  { code: 'PEN', label: 'Sol Peruano (PEN)', symbol: 'S/' },
  { code: 'CLP', label: 'Peso Chileno (CLP)', symbol: '$' },
  { code: 'BRL', label: 'Real Brasileño (BRL)', symbol: 'R$' },
];

export const DEFAULT_EXPENSE_CATEGORIES: string[] = [
  'Alimentación',
  'Vivienda y Renta',
  'Transporte y Gasolina',
  'Servicios y Hogar',
  'Salud y Farmacia',
  'Educación',
  'Entretenimiento',
  'Compras y Ropa',
  'Impuestos y Comisiones',
  'Suscripciones',
  'Otros Gastos',
];

export const DEFAULT_INCOME_CATEGORIES: string[] = [
  'Salario / Nómina',
  'Ventas',
  'Servicios / Freelance',
  'Honorarios',
  'Inversiones y Rendimientos',
  'Reembolsos',
  'Bonos y Comisiones',
  'Alquiler / Renta',
  'Otros Ingresos',
];

export const DEFAULT_ACCOUNTS: string[] = [
  'Efectivo / Caja',
  'Cuenta Bancaria Principal',
  'Tarjeta de Crédito',
  'Billetera Digital',
  'Cuenta de Ahorros',
];

export const DEFAULT_PAYMENT_METHODS: string[] = [
  'Tarjeta de Débito',
  'Efectivo',
  'Transferencia',
  'Tarjeta de Crédito',
  'Billetera Digital',
  'Depósito',
];

export const EXPENSE_CLASSIFICATIONS: string[] = [
  'Variable',
  'Fijo Mensual',
  'Gasto Hormiga',
  'Urgente / Imprevisto',
  'Inversión / Negocio',
];

export const INCOME_CLASSIFICATIONS: string[] = [
  'Ingreso Fijo',
  'Ingreso Variable',
  'Extraordinario',
  'Pasivo / Rendimiento',
  'Recuperación',
];

export const MONTHLY_ITEM_DESC_MAX_LEN = 120;

export const MONTHS: {
  code: '01' | '02' | '03' | '04' | '05' | '06' | '07' | '08' | '09' | '10' | '11' | '12';
  name: string;
  short: string;
}[] = [
  { code: '01', name: 'Enero', short: 'Ene' },
  { code: '02', name: 'Febrero', short: 'Feb' },
  { code: '03', name: 'Marzo', short: 'Mar' },
  { code: '04', name: 'Abril', short: 'Abr' },
  { code: '05', name: 'Mayo', short: 'May' },
  { code: '06', name: 'Junio', short: 'Jun' },
  { code: '07', name: 'Julio', short: 'Jul' },
  { code: '08', name: 'Agosto', short: 'Ago' },
  { code: '09', name: 'Septiembre', short: 'Sep' },
  { code: '10', name: 'Octubre', short: 'Oct' },
  { code: '11', name: 'Noviembre', short: 'Nov' },
  { code: '12', name: 'Diciembre', short: 'Dic' },
];

export const DEFAULT_MONTHLY_PAYMENT_TEMPLATE: {
  description: string;
  monthlyAmount: number;
}[] = [
  { description: 'Apartamento', monthlyAmount: 897000 },
  { description: 'Mercado', monthlyAmount: 800000 },
  { description: 'Seguridad Social', monthlyAmount: 581000 },
  { description: 'Ofrendas', monthlyAmount: 400000 },
  { description: 'Administración', monthlyAmount: 280000 },
  { description: 'Transporte Isabella', monthlyAmount: 270000 },
  { description: 'Cooperativa', monthlyAmount: 64000 },
  { description: 'Recibo Emcali', monthlyAmount: 115000 },
  { description: 'Recibo Movistar', monthlyAmount: 90000 },
  { description: 'Recibo Gas', monthlyAmount: 15000 },
  { description: 'Gasolina, almuerzos y transporte', monthlyAmount: 364000 },
];
