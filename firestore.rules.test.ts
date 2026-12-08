/**
 * Phase 0 Payload-First Security Test Specification for Mathewerkstatt Firestore Rules.
 * Intended to execute against the Firebase Local Emulator Suite (`@firebase/rules-unit-testing`).
 * Every "Dirty Dozen" payload must return PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: {
    uid: string | null;
    email?: string;
    email_verified?: boolean;
    provider?: 'google.com' | 'password';
  };
  payload?: Record<string, unknown>;
  expected: 'ALLOW' | 'PERMISSION_DENIED';
}

export const ADMIN_NAME_CLAIM_ID =
  'n_8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918';

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Self-assigned admin role on email/password registration',
    collectionPath: '/users/student_a',
    operation: 'create',
    actor: {uid: 'student_a', email: 'a@example.com', email_verified: false, provider: 'password'},
    payload: {uid: 'student_a', role: 'admin', username: 'student_a', usernameLower: 'student_a'},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Student attempting to promote own role to lehrer',
    collectionPath: '/users/student_a',
    operation: 'update',
    actor: {uid: 'student_a', email: 'a@example.com', email_verified: true, provider: 'password'},
    payload: {role: 'lehrer'},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow update injecting unknown ghost field',
    collectionPath: '/users/student_a',
    operation: 'update',
    actor: {uid: 'student_a', email: 'a@example.com', email_verified: true, provider: 'password'},
    payload: {isVerified: true},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Email spoofing attack with unverified admin email',
    collectionPath: '/users',
    operation: 'list',
    actor: {
      uid: 'attacker',
      email: 'mopreuss@outlook.de',
      email_verified: false,
      provider: 'password',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Cross-user profile read by non-admin',
    collectionPath: '/users/student_b',
    operation: 'get',
    actor: {uid: 'student_a', email: 'a@example.com', email_verified: true, provider: 'password'},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Collection list scraping on /users by student',
    collectionPath: '/users',
    operation: 'list',
    actor: {uid: 'student_a', email: 'a@example.com', email_verified: true, provider: 'password'},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Name-squatting by creating unreferenced /nameClaims doc',
    collectionPath: '/nameClaims/n_0000000000000000000000000000000000000000000000000000000000000000',
    operation: 'create',
    actor: {uid: 'student_a', email: 'a@example.com', email_verified: true, provider: 'password'},
    payload: {ownerId: 'student_a', kind: 'display'},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Non-admin reserving protected "admin" name hash',
    collectionPath: `/nameClaims/${ADMIN_NAME_CLAIM_ID}`,
    operation: 'create',
    actor: {uid: 'student_a', email: 'a@example.com', email_verified: true, provider: 'password'},
    payload: {ownerId: 'student_a', kind: 'username'},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Student injecting self into /admins RBAC registry',
    collectionPath: '/admins/student_a',
    operation: 'create',
    actor: {uid: 'student_a', email: 'a@example.com', email_verified: true, provider: 'password'},
    payload: {uid: 'student_a', grantedBy: 'student_a'},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Student modifying global /settings/platform',
    collectionPath: '/settings/platform',
    operation: 'update',
    actor: {uid: 'student_a', email: 'a@example.com', email_verified: true, provider: 'password'},
    payload: {allowRegistration: false},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Client-forged backdated timestamp on profile update',
    collectionPath: '/users/student_a',
    operation: 'update',
    actor: {uid: 'student_a', email: 'a@example.com', email_verified: true, provider: 'password'},
    payload: {updatedAt: '2020-01-01T00:00:00.000Z'},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Value poisoning exceeding max points / bookmarks bounds',
    collectionPath: '/users/student_a',
    operation: 'update',
    actor: {uid: 'student_a', email: 'a@example.com', email_verified: true, provider: 'password'},
    payload: {progress: {points: 999999999, solved: -5}},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Existing admin with server-protected users/{uid}.role == "admin" listing /users via email/password',
    collectionPath: '/users',
    operation: 'list',
    actor: {
      uid: 'primary_admin_doc_with_role_admin',
      email: 'mopreuss@outlook.de',
      email_verified: false,
      provider: 'password',
    },
    expected: 'ALLOW',
  },
  {
    id: 14,
    name: 'Student member attempting to edit class notice or delete class',
    collectionPath: '/classes/c1',
    operation: 'update',
    actor: {uid: 'student_member', email: 's@example.com', email_verified: true, provider: 'password'},
    payload: {notice: 'Kein Test morgen!'},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 15,
    name: 'Outsider teacher not in memberUids creating test in another class',
    collectionPath: '/classes/c1/tests/t1',
    operation: 'create',
    actor: {uid: 'outsider_teacher', email: 't@example.com', email_verified: true, provider: 'password'},
    payload: {id: 't1', classId: 'c1', title: 'Unbefugter Test'},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 16,
    name: 'Enrolled co-teacher attempting to hijack immutable teacherUid',
    collectionPath: '/classes/c1',
    operation: 'update',
    actor: {uid: 'co_teacher', email: 'ct@example.com', email_verified: true, provider: 'password'},
    payload: {teacherUid: 'co_teacher'},
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 17,
    name: 'Enrolled co-teacher updating class notice and roster',
    collectionPath: '/classes/c1',
    operation: 'update',
    actor: {uid: 'co_teacher', email: 'ct@example.com', email_verified: true, provider: 'password'},
    payload: {notice: 'Bitte Geodreieck mitbringen!'},
    expected: 'ALLOW',
  },
];

