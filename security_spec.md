# Mathewerkstatt Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Default Deny**: All unmatched paths deny read and write.
2. **PII Isolation**: User email addresses remain strictly inside Firebase Auth and are never copied into `/users/{userId}` or `/nameClaims/{claimId}`.
3. **Strict Identity Binding**: Every `/users/{userId}` document must satisfy `uid == userId` (immutable after create).
4. **Zero Self-Assigned Privilege**: Self-registered accounts are forced to `role == 'schueler'` and cannot modify `role` or write `/admins/{userId}`.
5. **Verified Bootstrapped Admin & Immutable Role Fallback**: `mopreuss@outlook.de` receives automatic Admin bootstrap **only** when `request.auth.token.email_verified == true` (passes Email Spoofing Test). Existing accounts that already hold the server-immutable `/users/{uid}.role == 'admin'` (or an `/admins/{uid}` grant) are also recognized as Admins even when signed in via Email/Password without a verified mail link, because self-registration locks `role == 'schueler'` and non-admins cannot mutate `role`.
6. **Atomic Global Name Uniqueness**: Creating `/users/{userId}` requires atomic `existsAfter`/`getAfter` claims in `/nameClaims/{claimId}` matching `usernameClaimId` and `displayNameClaimId`. Non-admin claim creates/deletes are bound strictly to their own `/users/{uid}` doc via `getAfter` (prevents name-squatting).
7. **Reserved Admin Name**: Non-admins cannot claim or rename to `admin` (hash `n_8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918`).
8. **Registration Lock**: When `/settings/platform.allowRegistration == false`, only Admins may create new `/users/{userId}` documents.
9. **Primary Admin Protection**: The `admin` account cannot be demoted or deleted, and an Admin cannot delete their own account or own `/admins/{uid}` grant.
10. **Strict Timestamps & Bounds**: `createdAt`/`updatedAt` must equal `request.time`. Every string, map, and array is bounded with element validation.
11. **Co-Teacher Classroom Authority (Master Gate)**: Any authenticated account verified via `isTeacher()` (immutable `/users/{uid}.role in ['lehrer', 'admin']` or `/teachers/{uid}` grant) who is either the class creator (`teacherUid`) or enrolled in `memberUids` can fully manage that class (edit details/notice/roster, delete class, manage invitations, create/update/delete tests, view/delete submissions). Students in `memberUids` (`role == 'schueler'`), outsider teachers not in the class, and demoted accounts receive zero class management privileges; removing a teacher from `memberUids` or revoking their `lehrer` role synchronously revokes all access.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Target Path | Actor | Attack Class | Malicious Payload / Operation | Expected Result |
|---|---|---|---|---|---|
| 1 | `/users/u1` | `u1` (email/pw) | Self-Escalation | `create` with `{ role: "admin" }` | `PERMISSION_DENIED` |
| 2 | `/users/u1` | `u1` (email/pw) | Role Mutation | `update` changing `{ role: "lehrer" }` | `PERMISSION_DENIED` |
| 3 | `/users/u1` | `u1` (email/pw) | Shadow Field | `update` adding `{ isVerified: true }` | `PERMISSION_DENIED` |
| 4 | `/users` | unverified spoof | Email Spoofing | `email: "mopreuss@outlook.de"`, `email_verified: false` listing `/users` | `PERMISSION_DENIED` |
| 5 | `/users/u2` | `u1` (student) | Cross-User Read | `get` on another user's `/users/u2` | `PERMISSION_DENIED` |
| 6 | `/users` | `u1` (student) | Collection Scraping | `list` on `/users` | `PERMISSION_DENIED` |
| 7 | `/nameClaims/n_dead...` | `u1` (student) | Name Squatting | `create` unreferenced `/nameClaims/*` | `PERMISSION_DENIED` |
| 8 | `/nameClaims/n_8c69...` | `u1` (student) | Reserved Name | `create` claim for `"admin"` hash | `PERMISSION_DENIED` |
| 9 | `/admins/u1` | `u1` (student) | Admin Injection | `create` `/admins/u1` | `PERMISSION_DENIED` |
| 10 | `/settings/platform` | `u1` (student) | Settings Tampering | `update` `{ allowRegistration: false }` | `PERMISSION_DENIED` |
| 11 | `/users/u1` | `u1` (student) | Forged Timestamp | `update` with client timestamp instead of `request.time` | `PERMISSION_DENIED` |
| 12 | `/users/u1` | `u1` (student) | Value Poisoning | `update` with `progress.points: 999999999` or oversized `bookmarks` | `PERMISSION_DENIED` |
| 13 | `/classes/c1` | `student_member` (`role: schueler` in `memberUids`) | Co-Teacher Spoofing | `update` changing `{ notice: "Kein Test!" }` or `delete` | `PERMISSION_DENIED` |
| 14 | `/classes/c1/tests/t1` | `outsider_teacher` (`role: lehrer`, NOT in `memberUids`) | Cross-Class Escalation | `create` / `delete` test in another teacher's class | `PERMISSION_DENIED` |
| 15 | `/classInvites` | `outsider_teacher` (`role: lehrer`, NOT in `memberUids`) | Cross-Class Invite Scraping | `list` with `where('classId', '==', 'c1')` | `PERMISSION_DENIED` |
| 16 | `/classes/c1` | `co_teacher` (`role: lehrer` in `memberUids`) | Owner Hijacking | `update` changing immutable `teacherUid` to own UID | `PERMISSION_DENIED` |
