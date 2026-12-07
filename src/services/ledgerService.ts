import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  DEFAULT_ACCOUNTS,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  DEFAULT_PAYMENT_METHODS,
  VALIDATION_LIMITS,
} from '../constants/validation';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  CurrencyCode,
  CustomFieldDef,
  CustomFieldInputType,
  CustomFieldTarget,
  Transaction,
  TransactionInput,
  TransactionStatus,
  UserPreferences,
} from '../types/finance';
import { getTodayISO, sortTransactionsNewestFirst } from '../utils/format';

function sanitizeString(val: unknown, maxLen: number): string {
  return String(val ?? '')
    .trim()
    .slice(0, maxLen);
}

function sanitizeStringArray(arr: string[], maxItems: number): string[] {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of arr) {
    const clean = sanitizeString(item, 60);
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      unique.push(clean);
      if (unique.length >= maxItems) break;
    }
  }
  return unique;
}

function sanitizeCustomValues(
  raw: Record<string, string | number> | undefined
): Record<string, string | number> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, string | number> = {};
  const entries = Object.entries(raw).slice(0, VALIDATION_LIMITS.CUSTOM_VALUES_MAX_KEYS);
  for (const [key, val] of entries) {
    const cleanKey = sanitizeString(key, 60);
    if (!cleanKey) continue;
    if (typeof val === 'number' && Number.isFinite(val)) {
      result[cleanKey] = val;
    } else {
      const strVal = sanitizeString(val, 120);
      if (strVal !== '') {
        result[cleanKey] = strVal;
      }
    }
  }
  return result;
}

function sanitizeTransactionPayload(userId: string, input: TransactionInput) {
  const cleanDate = VALIDATION_LIMITS.DATE_PATTERN.test(input.date)
    ? input.date
    : getTodayISO();
  const numAmount = Number(input.amount);
  if (!Number.isFinite(numAmount) || numAmount <= 0 || numAmount > VALIDATION_LIMITS.MAX_AMOUNT) {
    throw new Error('El monto debe ser un número mayor a 0.');
  }

  const description = sanitizeString(input.description, VALIDATION_LIMITS.DESCRIPTION_MAX_LEN);
  if (!description) {
    throw new Error('El concepto o descripción es obligatorio.');
  }

  const category =
    sanitizeString(input.category, VALIDATION_LIMITS.CATEGORY_MAX_LEN) || 'Otros';

  return {
    userId,
    type: input.type === 'entrada' ? 'entrada' : 'salida',
    date: cleanDate,
    time: '',
    amount: Math.round(numAmount),
    currency: 'COP' as CurrencyCode,
    description,
    category,
    subcategory: '',
    counterparty: '',
    paymentMethod: 'General',
    account: 'Principal',
    classification: '',
    status: 'completado' as const,
    reference: '',
    notes: '',
    customValues: sanitizeCustomValues(input.customValues),
  };
}

export async function ensureUserBootstrap(user: User): Promise<void> {
  const userRef = doc(db, 'users', user.uid);
  const prefRef = doc(db, 'users', user.uid, 'preferences', 'config');

  try {
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName:
          sanitizeString(user.displayName, VALIDATION_LIMITS.DISPLAY_NAME_MAX_LEN) || 'Usuario',
        email: sanitizeString(user.email, VALIDATION_LIMITS.EMAIL_MAX_LEN) || 'usuario@correo.com',
        currency: 'COP',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }

  try {
    const prefSnap = await getDoc(prefRef);
    if (!prefSnap.exists()) {
      await setDoc(prefRef, {
        userId: user.uid,
        currency: 'COP',
        expenseCategories: DEFAULT_EXPENSE_CATEGORIES,
        incomeCategories: DEFAULT_INCOME_CATEGORIES,
        accounts: DEFAULT_ACCOUNTS,
        paymentMethods: DEFAULT_PAYMENT_METHODS,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/preferences/config`);
  }
}

export function subscribeTransactions(
  userId: string,
  onData: (transactions: Transaction[]) => void
): Unsubscribe {
  const path = `users/${userId}/transactions`;
  const q = query(collection(db, 'users', userId, 'transactions'), where('userId', '==', userId));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: Transaction[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          userId: String(d.userId || userId),
          type: d.type === 'entrada' ? 'entrada' : 'salida',
          date: String(d.date || ''),
          time: String(d.time || ''),
          amount: Number(d.amount || 0),
          currency: (d.currency as CurrencyCode) || 'MXN',
          description: String(d.description || ''),
          category: String(d.category || ''),
          subcategory: String(d.subcategory || ''),
          counterparty: String(d.counterparty || ''),
          paymentMethod: String(d.paymentMethod || ''),
          account: String(d.account || ''),
          classification: String(d.classification || ''),
          status: d.status === 'pendiente' ? 'pendiente' : 'completado',
          reference: String(d.reference || ''),
          notes: String(d.notes || ''),
          customValues: (d.customValues as Record<string, string | number>) || {},
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        };
      });
      onData(sortTransactionsNewestFirst(list));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribePreferences(
  userId: string,
  onData: (prefs: UserPreferences) => void
): Unsubscribe {
  const path = `users/${userId}/preferences/config`;
  const prefRef = doc(db, 'users', userId, 'preferences', 'config');

  return onSnapshot(
    prefRef,
    (docSnap) => {
      if (docSnap.exists()) {
        const d = docSnap.data();
        onData({
          userId: String(d.userId || userId),
          currency: (d.currency as CurrencyCode) || 'MXN',
          expenseCategories: Array.isArray(d.expenseCategories)
            ? d.expenseCategories
            : DEFAULT_EXPENSE_CATEGORIES,
          incomeCategories: Array.isArray(d.incomeCategories)
            ? d.incomeCategories
            : DEFAULT_INCOME_CATEGORIES,
          accounts: Array.isArray(d.accounts) ? d.accounts : DEFAULT_ACCOUNTS,
          paymentMethods: Array.isArray(d.paymentMethods)
            ? d.paymentMethods
            : DEFAULT_PAYMENT_METHODS,
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        });
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeCustomFields(
  userId: string,
  onData: (fields: CustomFieldDef[]) => void
): Unsubscribe {
  const path = `users/${userId}/customFields`;
  const q = query(collection(db, 'users', userId, 'customFields'), where('userId', '==', userId));

  return onSnapshot(
    q,
    (snapshot) => {
      const fields: CustomFieldDef[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          userId: String(d.userId || userId),
          name: String(d.name || ''),
          targetType: (d.targetType as CustomFieldTarget) || 'both',
          fieldType: (d.fieldType as CustomFieldInputType) || 'text',
          options: Array.isArray(d.options) ? d.options.map(String) : [],
          required: Boolean(d.required),
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        };
      });
      fields.sort((a, b) => a.name.localeCompare(b.name));
      onData(fields);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createTransaction(userId: string, input: TransactionInput): Promise<string> {
  const txRef = doc(collection(db, 'users', userId, 'transactions'));
  const path = `users/${userId}/transactions/${txRef.id}`;
  const clean = sanitizeTransactionPayload(userId, input);

  try {
    await setDoc(txRef, {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return txRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTransaction(
  userId: string,
  transactionId: string,
  input: TransactionInput
): Promise<void> {
  const txRef = doc(db, 'users', userId, 'transactions', transactionId);
  const path = `users/${userId}/transactions/${transactionId}`;
  const clean = sanitizeTransactionPayload(userId, input);

  try {
    const { userId: _omit, ...updatableFields } = clean;
    await updateDoc(txRef, {
      ...updatableFields,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleTransactionStatus(
  userId: string,
  transactionId: string,
  status: TransactionStatus
): Promise<void> {
  const txRef = doc(db, 'users', userId, 'transactions', transactionId);
  const path = `users/${userId}/transactions/${transactionId}`;
  try {
    await updateDoc(txRef, {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTransaction(userId: string, transactionId: string): Promise<void> {
  const txRef = doc(db, 'users', userId, 'transactions', transactionId);
  const path = `users/${userId}/transactions/${transactionId}`;
  try {
    await deleteDoc(txRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function batchImportTransactions(
  userId: string,
  items: TransactionInput[]
): Promise<number> {
  const path = `users/${userId}/transactions`;
  const chunkSize = 350;
  let imported = 0;

  try {
    for (let i = 0; i < items.length; i += chunkSize) {
      const slice = items.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const item of slice) {
        const txRef = doc(collection(db, 'users', userId, 'transactions'));
        const clean = sanitizeTransactionPayload(userId, item);
        batch.set(txRef, {
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        imported += 1;
      }
      await batch.commit();
    }
    return imported;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  userId: string,
  prefs: Pick<
    UserPreferences,
    'currency' | 'expenseCategories' | 'incomeCategories' | 'accounts' | 'paymentMethods'
  >
): Promise<void> {
  const prefRef = doc(db, 'users', userId, 'preferences', 'config');
  const path = `users/${userId}/preferences/config`;

  const cleanExpense = sanitizeStringArray(
    prefs.expenseCategories,
    VALIDATION_LIMITS.CATEGORIES_MAX_COUNT
  );
  const cleanIncome = sanitizeStringArray(
    prefs.incomeCategories,
    VALIDATION_LIMITS.CATEGORIES_MAX_COUNT
  );
  const cleanAccounts = sanitizeStringArray(prefs.accounts, VALIDATION_LIMITS.ACCOUNTS_MAX_COUNT);
  const cleanMethods = sanitizeStringArray(
    prefs.paymentMethods,
    VALIDATION_LIMITS.PAYMENT_METHODS_MAX_COUNT
  );

  try {
    await updateDoc(prefRef, {
      currency: prefs.currency,
      expenseCategories: cleanExpense.length ? cleanExpense : DEFAULT_EXPENSE_CATEGORIES,
      incomeCategories: cleanIncome.length ? cleanIncome : DEFAULT_INCOME_CATEGORIES,
      accounts: cleanAccounts.length ? cleanAccounts : DEFAULT_ACCOUNTS,
      paymentMethods: cleanMethods.length ? cleanMethods : DEFAULT_PAYMENT_METHODS,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCustomField(
  userId: string,
  field: Omit<CustomFieldDef, 'id' | 'userId' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const fieldRef = doc(collection(db, 'users', userId, 'customFields'));
  const path = `users/${userId}/customFields/${fieldRef.id}`;
  const cleanName = sanitizeString(field.name, VALIDATION_LIMITS.CUSTOM_FIELD_NAME_MAX_LEN);
  if (!cleanName) {
    throw new Error('El nombre del campo es obligatorio.');
  }

  try {
    await setDoc(fieldRef, {
      userId,
      name: cleanName,
      targetType: field.targetType,
      fieldType: field.fieldType,
      options: sanitizeStringArray(field.options || [], VALIDATION_LIMITS.OPTIONS_MAX_COUNT),
      required: Boolean(field.required),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return fieldRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCustomField(userId: string, fieldId: string): Promise<void> {
  const fieldRef = doc(db, 'users', userId, 'customFields', fieldId);
  const path = `users/${userId}/customFields/${fieldId}`;
  try {
    await deleteDoc(fieldRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
