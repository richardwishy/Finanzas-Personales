# Security Specification & Hardened Rules Audit

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` and its subcollections (`preferences`, `customFields`, `transactions`) is strictly readable and writable only by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Master Gate**: No subcollection record (`preferences`, `customFields`, `transactions`) can be created or updated unless the parent `/users/{userId}` document exists.
3. **Immutable Identity & Creation Time**: `userId` (or `uid`) and `createdAt` can never be changed after creation.
4. **Server Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
5. **Strict Key & Size Bounds**: Every write enforces `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, and `.size()` limits on all strings, arrays, and maps.
6. **Zero Query Delegation**: `allow list` never uses `get()` or `exists()` and explicitly checks `resource.data.userId == request.auth.uid`.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Identity Spoof on Profile**: Creating `/users/victim_uid` while signed in as `attacker_uid`.
2. **Unverified Email Write**: Creating a transaction with `request.auth.token.email_verified == false`.
3. **Cross-Tenant Transaction Create**: Creating `/users/attacker_uid/transactions/tx1` with `userId: "victim_uid"`.
4. **Shadow Field Injection**: Creating a transaction with an extra `"isAdmin": true` or `"verified": true` key.
5. **Orphaned Subcollection Write**: Creating `/users/uid/transactions/tx1` when `/users/uid` parent document does not exist.
6. **Negative / Zero Amount Poisoning**: Creating a transaction with `amount: -500` or `amount: 0`.
7. **1MB String Resource Poisoning**: Creating a transaction with a 5,000-character `description` or a 1,500-character document ID.
8. **Client Timestamp Forgery**: Creating a transaction with a forged past `createdAt` instead of `request.time`.
9. **Immutable Owner Mutation**: Updating an existing transaction's `userId` or `createdAt` field.
10. **Invalid Date Format**: Creating a transaction with `date: "not-a-date"`.
11. **Unbounded Array Exhaustion**: Creating `preferences` with 100 `expenseCategories` (exceeding max 30).
12. **Blanket User Listing**: Attempting to list `/users` or read `/users/victim_uid/transactions/tx1` as `attacker_uid`.
