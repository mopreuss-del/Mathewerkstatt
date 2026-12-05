# Mathewerkstatt Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Default Deny**: All unmatched paths are rejected for read and write.
2. **Strict Identity Binding**: Every `/users/{userId}` document must have `uid == userId`, immutable after creation.
3. **Zero Self-Assigned Privilege**: Standard users can only self-create accounts with `role == 'schueler'` and can never mutate their own `role` or write to `/admins/{userId}`.
4. **Verified Bootstrapped Admin**: Only the verified email `mopreuss@outlook.de` (`email_verified == true`) or a UID present in `/admins/{uid}` receives Admin privileges.
5. **Global Name Uniqueness (Atomicity)**: Creating `/users/{userId}` requires atomic creation (`existsAfter` + `getAfter`) of both `usernameClaimId` and `displayNameClaimId` in `/nameClaims/{claimId}` owned by `userId`. Changing `displayName` requires an atomic new claim.
6. **Reserved Admin Name**: Non-admins cannot create or rename into username/displayName `admin` or claim SHA-256 hash `n_8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918`.
7. **Registration Lock**: When `/settings/platform.allowRegistration == false`, only Admins may create new `/users/{userId}` documents.
8. **Primary Admin Protection**: The account with `usernameLower == 'admin'` cannot be demoted or deleted, and an Admin cannot delete their own account or own `/admins/{uid}` grant.
9. **No Blanket Reads / No Enumeration**: `/users`, `/admins`, `/auditLog` deny non-admin `list`. `/nameClaims` and `/settings` deny all `list` operations.
10. **Strict Timestamps & Bounds**: All `createdAt` / `updatedAt` timestamps must equal `request.time`. Every string, map, and list has explicit upper bounds.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Target Path | Actor | Attack Class | Malicious Payload / Operation | Expected Result |
|---|---|---|---|---|---|
| 1 | `/users/u2` | `u1` (student) | Self-Escalation | `create` with `{ role: "admin", ... }` | `PERMISSION_DENIED` |
| 2 | `/users/u1` | `u1` (student) | Role Mutation | `update` changing `{ role: "lehrer" }` | `PERMISSION_DENIED` |
| 3 | `/users/u1` | `u1` (student) | Shadow Field | `update` adding `{ isVerified: true }` | `PERMISSION_DENIED` |
| 4 | `/users/u1` | unverified spoof | Email Spoofing | `email: "mopreuss@outlook.de"`, `email_verified: false` reading `/users` | `PERMISSION_DENIED` |
| 5 | `/users/u2` | `u1` (student) | Cross-User Read (PII/Private) | `get` on another user's profile `/users/u2` | `PERMISSION_DENIED` |
| 6 | `/users` | `u1` (student) | Query Scraping | `list` on `/users` collection | `PERMISSION_DENIED` |
| 7 | `/users/u1` | `u1` (student) | Orphaned Name Claim | `create` `/users/u1` without matching batch `/nameClaims/*` | `PERMISSION_DENIED` |
| 8 | `/nameClaims/n_8c69...` | `u1` (student) | Reserved Admin Name | `create` claim for `"admin"` hash | `PERMISSION_DENIED` |
| 9 | `/admins/u1` | `u1` (student) | Admin Table Injection | `create` `/admins/u1` granting self admin | `PERMISSION_DENIED` |
| 10 | `/settings/platform` | `u1` (student) | Settings Tampering | `update` `{ allowRegistration: false }` | `PERMISSION_DENIED` |
| 11 | `/users/u1` | `u1` (student) | Backdated Timestamp | `update` with `updatedAt: "2020-01-01"` instead of `request.time` | `PERMISSION_DENIED` |
| 12 | `/users/u1` | `u1` (student) | Value/Resource Poisoning | `update` with `progress.points: 999999999` or 500-item `bookmarks` list | `PERMISSION_DENIED` |
