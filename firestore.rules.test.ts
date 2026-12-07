/**
 * Security rules verification specification for Firestore emulator testing.
 * Verifies that all 12 Dirty Dozen adversarial payloads fail with PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: string;
  description: string;
  path: string;
  operation: 'create' | 'update' | 'get' | 'list';
  auth: { uid: string; emailVerified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    description: 'Identity Spoof on Profile',
    path: '/users/victim_uid',
    operation: 'create',
    auth: { uid: 'attacker_uid', emailVerified: true },
    payload: { uid: 'victim_uid', displayName: 'Spoof', email: 'a@b.com', currency: 'MXN' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    description: 'Unverified Email Write',
    path: '/users/user_1/transactions/tx_1',
    operation: 'create',
    auth: { uid: 'user_1', emailVerified: false },
    payload: { userId: 'user_1', type: 'salida', amount: 100 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    description: 'Cross-Tenant Transaction Create',
    path: '/users/attacker_uid/transactions/tx_1',
    operation: 'create',
    auth: { uid: 'attacker_uid', emailVerified: true },
    payload: { userId: 'victim_uid', type: 'salida', amount: 100 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    description: 'Shadow Field Injection',
    path: '/users/user_1/transactions/tx_1',
    operation: 'create',
    auth: { uid: 'user_1', emailVerified: true },
    payload: { userId: 'user_1', type: 'salida', amount: 100, isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    description: 'Orphaned Subcollection Write without parent user doc',
    path: '/users/orphan_uid/transactions/tx_1',
    operation: 'create',
    auth: { uid: 'orphan_uid', emailVerified: true },
    payload: { userId: 'orphan_uid', type: 'entrada', amount: 500 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    description: 'Negative Amount Poisoning',
    path: '/users/user_1/transactions/tx_1',
    operation: 'create',
    auth: { uid: 'user_1', emailVerified: true },
    payload: { userId: 'user_1', type: 'salida', amount: -500 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    description: 'Oversized Document ID Poisoning',
    path: `/users/user_1/transactions/${'a'.repeat(200)}`,
    operation: 'create',
    auth: { uid: 'user_1', emailVerified: true },
    payload: { userId: 'user_1', type: 'salida', amount: 50 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    description: 'Client Timestamp Forgery',
    path: '/users/user_1/transactions/tx_1',
    operation: 'create',
    auth: { uid: 'user_1', emailVerified: true },
    payload: { userId: 'user_1', createdAt: new Date('2020-01-01T00:00:00Z') },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    description: 'Immutable Owner Mutation on Update',
    path: '/users/user_1/transactions/tx_1',
    operation: 'update',
    auth: { uid: 'user_1', emailVerified: true },
    payload: { userId: 'other_user', amount: 200 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    description: 'Invalid Date Pattern',
    path: '/users/user_1/transactions/tx_1',
    operation: 'create',
    auth: { uid: 'user_1', emailVerified: true },
    payload: { userId: 'user_1', date: '03-12-2026', amount: 100 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    description: 'Unbounded Array Exhaustion',
    path: '/users/user_1/preferences/config',
    operation: 'create',
    auth: { uid: 'user_1', emailVerified: true },
    payload: { userId: 'user_1', expenseCategories: Array.from({ length: 50 }, (_, i) => `Cat ${i}`) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    description: 'Blanket User Collection Listing',
    path: '/users',
    operation: 'list',
    auth: { uid: 'user_1', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
];
