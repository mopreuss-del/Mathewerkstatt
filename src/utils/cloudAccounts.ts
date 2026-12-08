import {deleteApp, initializeApp} from 'firebase/app';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  inMemoryPersistence,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
} from 'firebase/auth';
import type {User as FirebaseUser} from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  firebaseClientConfig,
  firebaseProjectId,
  googleProvider,
  handleFirestoreError,
  isPermissionDeniedError,
  isQuotaExceededError,
} from '../firebase';
import {computeStreakStatus, sanitizeDateKeys} from './streak';
import {normalizeGradeLevel} from '../data/gradeLevels';
import type {
  AdminAuditEntry,
  AdminUserDetail,
  GradeLevel,
  LearningProgress,
  MistakeEntry,
  PlatformSettings,
  UserProfile,
  UserRole,
} from '../types/math';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'mopreuss@outlook.de';

export const FIREBASE_CONSOLE_AUTH_PROVIDERS_URL = `https://console.firebase.google.com/project/${firebaseProjectId}/authentication/providers`;
export const FIREBASE_CONSOLE_AUTH_SETTINGS_URL = `https://console.firebase.google.com/project/${firebaseProjectId}/authentication/settings`;
export const FIREBASE_CONSOLE_USERS_URL = `https://console.firebase.google.com/project/${firebaseProjectId}/authentication/users`;

export type CloudAuthErrorCode =
  | 'password-provider-disabled'
  | 'unauthorized-domain'
  | 'quota'
  | 'permission-denied';

export type CloudErrorContext = 'default' | 'admin-read' | 'admin-write' | 'name-claim';

export type CloudAuthResult<T = void> =
  | (T extends void ? {ok: true} : {ok: true} & T)
  | {ok: false; error: string; code?: CloudAuthErrorCode};

export const DEFAULT_CLOUD_SETTINGS: PlatformSettings = {
  allowRegistration: true,
  defaultWeeklyGoal: 5,
  showGuestNotice: true,
  announcement: {
    enabled: false,
    tone: 'info',
    title: '',
    message: '',
    updatedAt: '',
  },
};

const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]{3,24}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SAFE_LOCAL_PART_PATTERN = /^[a-z0-9](?:[a-z0-9_-]|(?:\.(?!\.)))*[a-z0-9]$/;
export const SYNTHETIC_EMAIL_DOMAIN = 'konto.mathewerkstatt.invalid';

export function isSyntheticEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(`@${SYNTHETIC_EMAIL_DOMAIN}`);
}

async function usernameToSyntheticEmail(usernameLower: string): Promise<string> {
  const clean = usernameLower.trim().toLowerCase();
  if (SAFE_LOCAL_PART_PATTERN.test(clean)) {
    return `${clean}@${SYNTHETIC_EMAIL_DOMAIN}`;
  }
  const bytes = new TextEncoder().encode(clean);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `u_${hex.slice(0, 24)}@${SYNTHETIC_EMAIL_DOMAIN}`;
}

interface FirestoreUserDoc {
  uid: string;
  username: string;
  usernameLower: string;
  usernameClaimId: string;
  displayName: string;
  displayNameLower: string;
  displayNameClaimId: string;
  role: UserRole;
  gradeLevel?: GradeLevel | null;
  authProvider: 'google' | 'password';
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
  progress?: Partial<LearningProgress>;
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as {toDate: () => Date}).toDate === 'function'
  ) {
    try {
      return (value as {toDate: () => Date}).toDate().toISOString();
    } catch {
      return new Date().toISOString();
    }
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return new Date().toISOString();
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : fallback;
  return Math.min(max, Math.max(min, num));
}

export function sanitizeProgressForFirestore(
  raw: Partial<LearningProgress> | null | undefined,
  defaultWeeklyGoal = 5,
): LearningProgress {
  const activeDates = sanitizeDateKeys(raw?.activeDates || []).slice(-400);
  const streakDays = clampInt(computeStreakStatus(activeDates).streakDays, 0, 3650, 0);

  const bookmarks = Array.isArray(raw?.bookmarks)
    ? Array.from(
        new Set(
          raw.bookmarks
            .filter((b): b is string => typeof b === 'string')
            .map((b) => b.trim())
            .filter((b) => b.length >= 1 && b.length <= 80),
        ),
      ).slice(0, 120)
    : [];

  const topicProgress: Record<string, number> = {};
  if (raw?.topicProgress && typeof raw.topicProgress === 'object') {
    const entries = Object.entries(raw.topicProgress).slice(0, 120);
    for (const [key, val] of entries) {
      if (typeof key === 'string' && key.length >= 1 && key.length <= 80) {
        topicProgress[key] = clampInt(val, 0, 500, 0);
      }
    }
  }

  const mistakeLog: MistakeEntry[] = Array.isArray(raw?.mistakeLog)
    ? raw.mistakeLog
        .filter(
          (m): m is MistakeEntry =>
            Boolean(m) &&
            typeof m.category === 'string' &&
            typeof m.item === 'string' &&
            typeof m.questionIndex === 'number',
        )
        .map((m) => ({
          category: m.category.trim().slice(0, 80),
          item: m.item.trim().slice(0, 80),
          questionIndex: clampInt(m.questionIndex, 0, 200, 0),
        }))
        .filter((m) => m.category.length >= 1 && m.item.length >= 1)
        .slice(0, 60)
    : [];

  const lastTopic =
    raw?.lastTopic &&
    typeof raw.lastTopic.category === 'string' &&
    typeof raw.lastTopic.item === 'string' &&
    raw.lastTopic.category.trim().length >= 1 &&
    raw.lastTopic.item.trim().length >= 1
      ? {
          category: raw.lastTopic.category.trim().slice(0, 80),
          item: raw.lastTopic.item.trim().slice(0, 80),
        }
      : undefined;

  return {
    solved: clampInt(raw?.solved, 0, 100000, 0),
    points: clampInt(raw?.points, 0, 1000000, 0),
    weeklyGoal: clampInt(raw?.weeklyGoal, 1, 20, clampInt(defaultWeeklyGoal, 1, 20, 5)),
    streakDays,
    activeDates,
    bookmarks,
    topicProgress,
    mistakeLog,
    ...(lastTopic ? {lastTopic} : {}),
  };
}

export async function computeNameClaimId(normalizedLower: string): Promise<string> {
  const bytes = new TextEncoder().encode(normalizedLower.trim().toLowerCase());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `n_${hex}`;
}

export function isValidEmailFormat(email: string): boolean {
  const trimmed = email.trim().toLowerCase();
  return (
    trimmed.length >= 5 &&
    trimmed.length <= 254 &&
    EMAIL_PATTERN.test(trimmed) &&
    !isSyntheticEmail(trimmed)
  );
}

export function isBootstrappedAdminAccount(fbUser: FirebaseUser | null | undefined): boolean {
  return Boolean(
    fbUser &&
      fbUser.emailVerified &&
      fbUser.email?.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL,
  );
}

export function isPendingBootstrappedAdmin(fbUser: FirebaseUser | null | undefined): boolean {
  return Boolean(
    fbUser &&
      !fbUser.emailVerified &&
      fbUser.email?.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL,
  );
}

function normalizeRole(role: unknown): UserRole {
  if (role === 'admin' || role === 'lehrer' || role === 'schueler') return role;
  return 'schueler';
}

function docToUserProfile(
  data: FirestoreUserDoc,
  fbUser?: FirebaseUser | null,
): UserProfile {
  const progress = sanitizeProgressForFirestore(data.progress);
  const authProvider: 'google' | 'password' =
    data.authProvider === 'google' ? 'google' : 'password';
  const realEmail =
    fbUser?.email && !isSyntheticEmail(fbUser.email) ? fbUser.email : null;
  const gradeLevel = normalizeGradeLevel(data.gradeLevel);
  return {
    id: data.uid,
    username: data.username,
    displayName: data.displayName,
    role: normalizeRole(data.role),
    gradeLevel,
    authProvider,
    email: realEmail,
    emailVerified: Boolean(realEmail && fbUser?.emailVerified),
    createdAt: timestampToIso(data.createdAt),
    progress,
  };
}

function docToAdminDetail(data: FirestoreUserDoc): AdminUserDetail {
  const progress = sanitizeProgressForFirestore(data.progress);
  return {
    id: data.uid,
    username: data.username,
    displayName: data.displayName,
    role: normalizeRole(data.role),
    gradeLevel: normalizeGradeLevel(data.gradeLevel),
    createdAt: timestampToIso(data.createdAt),
    solved: progress.solved,
    points: progress.points,
    weeklyGoal: progress.weeklyGoal,
    streakDays: progress.streakDays,
    activeDatesCount: progress.activeDates.length,
    bookmarksCount: progress.bookmarks.length,
    mistakesCount: progress.mistakeLog.length,
    ...(progress.lastTopic ? {lastTopic: progress.lastTopic} : {}),
    topicProgress: progress.topicProgress,
    mistakeLog: progress.mistakeLog,
  };
}

function normalizeSettingsDoc(raw: unknown): PlatformSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_CLOUD_SETTINGS;
  const r = raw as Record<string, unknown>;
  const annRaw =
    r.announcement && typeof r.announcement === 'object'
      ? (r.announcement as Record<string, unknown>)
      : {};
  const tone =
    annRaw.tone === 'hint' || annRaw.tone === 'important' || annRaw.tone === 'info'
      ? annRaw.tone
      : 'info';
  return {
    allowRegistration:
      typeof r.allowRegistration === 'boolean' ? r.allowRegistration : true,
    defaultWeeklyGoal: clampInt(r.defaultWeeklyGoal, 1, 20, 5),
    showGuestNotice:
      typeof r.showGuestNotice === 'boolean' ? r.showGuestNotice : true,
    announcement: {
      enabled: Boolean(annRaw.enabled),
      tone,
      title: typeof annRaw.title === 'string' ? annRaw.title.slice(0, 80) : '',
      message: typeof annRaw.message === 'string' ? annRaw.message.slice(0, 280) : '',
      updatedAt:
        typeof annRaw.updatedAt === 'string' ? annRaw.updatedAt.slice(0, 40) : '',
    },
  };
}

function buildAuditPayload(
  actorUid: string,
  actorUsername: string,
  action: string,
  details: string,
  target?: string,
) {
  const cleanTarget = target?.trim().slice(0, 32);
  return {
    actorUid,
    actorUsername: actorUsername.trim().slice(0, 32) || 'admin',
    action: action.trim().slice(0, 64),
    ...(cleanTarget ? {target: cleanTarget} : {}),
    details: details.trim().slice(0, 300),
    createdAt: serverTimestamp(),
  };
}

export function mapFirebaseAuthError(
  error: unknown,
  context: CloudErrorContext = 'default',
): {
  ok: false;
  error: string;
  code?: CloudAuthErrorCode;
} {
  if (isQuotaExceededError(error)) {
    return {
      ok: false,
      error:
        'Das tägliche Cloud-Kontingent wurde vorübergehend erreicht. Bitte versuche es später erneut.',
      code: 'quota',
    };
  }
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as {code?: unknown}).code || '')
      : '';
  const message =
    error instanceof Error ? error.message : typeof error === 'string' ? error : '';

  if (code === 'auth/operation-not-allowed') {
    return {
      ok: false,
      error:
        'Die Anmeldemethode „E-Mail/Passwort“ ist in deinem Firebase-Projekt noch nicht eingeschaltet. Aktiviere sie einmalig in der Firebase Console unter Authentication → Sign-in method.',
      code: 'password-provider-disabled',
    };
  }
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'diese Domain';
    return {
      ok: false,
      error: `Die Domain „${host}“ ist in Firebase noch nicht freigegeben. Füge sie in der Firebase Console unter Authentication → Einstellungen → Autorisierte Domains hinzu.`,
      code: 'unauthorized-domain',
    };
  }
  if (code === 'auth/email-already-in-use') {
    return {
      ok: false,
      error: 'Diese E-Mail-Adresse wird bereits für ein Konto verwendet. Melde dich damit an.',
    };
  }
  if (code === 'auth/invalid-email') {
    return {
      ok: false,
      error: 'Bitte gib eine gültige E-Mail-Adresse ein.',
    };
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    code === 'auth/invalid-login-credentials'
  ) {
    return {
      ok: false,
      error: 'E-Mail-Adresse oder Passwort stimmt nicht.',
    };
  }
  if (code === 'auth/weak-password') {
    return {
      ok: false,
      error: 'Das Passwort ist zu schwach. Bitte wähle mindestens 8 Zeichen.',
    };
  }
  if (code === 'auth/too-many-requests') {
    return {
      ok: false,
      error: 'Zu viele Versuche in kurzer Zeit. Bitte warte einen Moment und versuche es erneut.',
    };
  }
  if (code === 'auth/requires-recent-login') {
    return {
      ok: false,
      error: 'Bitte melde dich kurz neu an, um diese Änderung durchzuführen.',
    };
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      ok: false,
      error: 'Die Google-Anmeldung wurde abgebrochen.',
    };
  }
  if (code === 'auth/popup-blocked') {
    return {
      ok: false,
      error:
        'Das Anmeldefenster wurde vom Browser blockiert. Erlaube Pop-ups oder nutze die Anmeldung per E-Mail & Passwort.',
    };
  }
  if (code === 'auth/network-request-failed' || message.includes('offline')) {
    return {
      ok: false,
      error: 'Keine Verbindung zur Cloud. Bitte prüfe deine Internetverbindung.',
    };
  }
  if (isPermissionDeniedError(error)) {
    if (context === 'admin-read') {
      return {
        ok: false,
        code: 'permission-denied',
        error:
          'Zugriff auf die Admin-Daten von den Cloud-Sicherheitsregeln abgelehnt. Bitte lade die Sitzung neu oder prüfe deinen Kontostatus.',
      };
    }
    if (context === 'admin-write') {
      return {
        ok: false,
        code: 'permission-denied',
        error:
          'Diese Admin-Aktion wurde von den Cloud-Sicherheitsregeln abgelehnt. Prüfe deine Admin-Berechtigung oder lade die Sitzung neu.',
      };
    }
    if (context === 'name-claim') {
      return {
        ok: false,
        code: 'permission-denied',
        error:
          'Änderung von den Cloud-Sicherheitsregeln abgelehnt. Prüfe, ob der Benutzer- oder Anzeigename bereits vergeben ist.',
      };
    }
    return {
      ok: false,
      code: 'permission-denied',
      error:
        'Zugriff von den Cloud-Sicherheitsregeln abgelehnt. Bitte prüfe deine Berechtigungen oder lade die Seite kurz neu.',
    };
  }
  return {
    ok: false,
    error: 'Die Cloud-Anfrage ist fehlgeschlagen. Bitte versuche es erneut.',
  };
}

export async function loadCloudPlatformSettings(): Promise<PlatformSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'platform'));
    if (!snap.exists()) return DEFAULT_CLOUD_SETTINGS;
    return normalizeSettingsDoc(snap.data());
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return DEFAULT_CLOUD_SETTINGS;
    }
    throw error;
  }
}

export async function syncBootstrappedAdminIfVerified(
  fbUser: FirebaseUser,
  docData: FirestoreUserDoc,
): Promise<FirestoreUserDoc> {
  const isBootstrap = isBootstrappedAdminAccount(fbUser);
  const hasAdminRole = docData.role === 'admin';
  if (!isBootstrap && !hasAdminRole) {
    return docData;
  }
  try {
    const adminRef = doc(db, 'admins', fbUser.uid);
    const adminSnap = await getDoc(adminRef);
    const needsRoleUpgrade = isBootstrap && !hasAdminRole;
    const needsAdminDoc = !adminSnap.exists();

    if (!needsRoleUpgrade && !needsAdminDoc) {
      return docData;
    }

    if (isBootstrap) {
      // Ensure Firestore receives an ID token with email_verified == true
      await fbUser.getIdToken(true);
    }

    const batch = writeBatch(db);
    if (needsRoleUpgrade) {
      batch.update(doc(db, 'users', fbUser.uid), {
        role: 'admin',
        updatedAt: serverTimestamp(),
      });
    }
    if (needsAdminDoc) {
      batch.set(adminRef, {
        uid: fbUser.uid,
        grantedBy: fbUser.uid,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return needsRoleUpgrade ? {...docData, role: 'admin'} : docData;
  } catch (error) {
    console.error('Admin grant sync failed:', error);
    return docData;
  }
}

async function refreshAdminSessionOnce(): Promise<boolean> {
  const current = auth.currentUser;
  if (!current) return false;
  try {
    await current.reload().catch(() => undefined);
    await current.getIdToken(true);
    const snap = await getDoc(doc(db, 'users', current.uid));
    if (snap.exists()) {
      await syncBootstrappedAdminIfVerified(current, snap.data() as FirestoreUserDoc);
    }
    return true;
  } catch {
    return false;
  }
}

export async function loadCloudUserProfile(
  fbUser: FirebaseUser,
): Promise<{profile: UserProfile; raw: FirestoreUserDoc} | null> {
  const path = `users/${fbUser.uid}`;
  try {
    if (isPendingBootstrappedAdmin(fbUser)) {
      await fbUser.reload().catch(() => undefined);
      if (fbUser.emailVerified) {
        await fbUser.getIdToken(true).catch(() => undefined);
      }
    }
    const snap = await getDoc(doc(db, 'users', fbUser.uid));
    if (!snap.exists()) return null;
    const rawData = snap.data() as FirestoreUserDoc;
    const synced = await syncBootstrappedAdminIfVerified(fbUser, rawData);
    return {
      profile: docToUserProfile(synced, fbUser),
      raw: synced,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

async function isClaimAvailable(claimId: string, allowOwnerId?: string): Promise<boolean> {
  const snap = await getDoc(doc(db, 'nameClaims', claimId));
  if (!snap.exists()) return true;
  if (allowOwnerId && snap.data()?.ownerId === allowOwnerId) return true;
  return false;
}

function buildAutoUsernameBase(fbUser: FirebaseUser): string {
  if (isBootstrappedAdminAccount(fbUser)) {
    return 'admin';
  }
  const fromEmail = (fbUser.email || '').split('@')[0] || '';
  const fromName = fbUser.displayName || '';
  const source = (fromEmail || fromName || 'lerner')
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._-]+|[._-]+$/g, '');
  let base = source.slice(0, 18);
  if (base.length < 3) base = `lerner_${fbUser.uid.slice(0, 4).toLowerCase()}`;
  return base;
}

export async function ensureCloudProfileForAuthUser(
  fbUser: FirebaseUser,
  authProvider: 'google' | 'password',
  guestProgress?: Partial<LearningProgress>,
): Promise<CloudAuthResult<{user: UserProfile; created: boolean}>> {
  try {
    const existing = await loadCloudUserProfile(fbUser);
    if (existing) {
      return {ok: true, user: existing.profile, created: false};
    }

    const isBootstrap = isBootstrappedAdminAccount(fbUser);
    const settings = await loadCloudPlatformSettings();
    if (!settings.allowRegistration && !isBootstrap) {
      await signOut(auth).catch(() => undefined);
      return {
        ok: false,
        error: 'Neue Selbst-Registrierungen sind derzeit vom Admin pausiert.',
      };
    }

    const baseUsername = buildAutoUsernameBase(fbUser);
    let chosenUsername = baseUsername;
    let usernameClaimId = await computeNameClaimId(chosenUsername);
    for (let attempt = 0; attempt < 8; attempt++) {
      if (await isClaimAvailable(usernameClaimId, fbUser.uid)) {
        break;
      }
      const suffix =
        attempt === 0
          ? fbUser.uid.slice(0, 4).toLowerCase()
          : Math.floor(100 + Math.random() * 8900).toString();
      chosenUsername = `${baseUsername.slice(0, 19)}_${suffix}`;
      usernameClaimId = await computeNameClaimId(chosenUsername);
    }

    const rawDisplay = (
      fbUser.displayName || (isBootstrap && chosenUsername === 'admin' ? 'Admin' : chosenUsername)
    )
      .trim()
      .slice(0, 32);
    let chosenDisplay = rawDisplay.length >= 1 ? rawDisplay : chosenUsername;
    let displayLower = chosenDisplay.trim().toLowerCase();
    let displayClaimId = await computeNameClaimId(displayLower);
    if (
      displayClaimId !== usernameClaimId &&
      !(await isClaimAvailable(displayClaimId, fbUser.uid))
    ) {
      chosenDisplay = chosenUsername;
      displayLower = chosenUsername.toLowerCase();
      displayClaimId = usernameClaimId;
    }

    const role: UserRole = isBootstrap ? 'admin' : 'schueler';
    const progress = sanitizeProgressForFirestore(guestProgress, settings.defaultWeeklyGoal);
    const nowIso = new Date().toISOString();

    const batch = writeBatch(db);
    const userPayload: FirestoreUserDoc = {
      uid: fbUser.uid,
      username: chosenUsername,
      usernameLower: chosenUsername.toLowerCase(),
      usernameClaimId,
      displayName: chosenDisplay,
      displayNameLower: displayLower,
      displayNameClaimId: displayClaimId,
      role,
      authProvider,
      progress,
    };

    batch.set(doc(db, 'users', fbUser.uid), {
      ...userPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (usernameClaimId === displayClaimId) {
      batch.set(doc(db, 'nameClaims', usernameClaimId), {
        ownerId: fbUser.uid,
        kind: 'both',
        createdAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'nameClaims', usernameClaimId), {
        ownerId: fbUser.uid,
        kind: 'username',
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'nameClaims', displayClaimId), {
        ownerId: fbUser.uid,
        kind: 'display',
        createdAt: serverTimestamp(),
      });
    }

    if (isBootstrap) {
      batch.set(doc(db, 'admins', fbUser.uid), {
        uid: fbUser.uid,
        grantedBy: fbUser.uid,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();

    return {
      ok: true,
      created: true,
      user: docToUserProfile({...userPayload, createdAt: nowIso, updatedAt: nowIso}, fbUser),
    };
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function ensureGoogleCloudProfile(
  fbUser: FirebaseUser,
  guestProgress?: Partial<LearningProgress>,
): Promise<CloudAuthResult<{user: UserProfile; created: boolean}>> {
  return ensureCloudProfileForAuthUser(fbUser, 'google', guestProgress);
}

export async function loginWithGoogleCloud(
  guestProgress?: Partial<LearningProgress>,
): Promise<CloudAuthResult<{user: UserProfile; created: boolean}>> {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    return await ensureGoogleCloudProfile(cred.user, guestProgress);
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function registerWithEmailCloud(payload: {
  email?: string;
  username: string;
  password: string;
  displayName?: string;
  gradeLevel?: GradeLevel | null;
  initialProgress?: Partial<LearningProgress>;
}): Promise<CloudAuthResult<{user: UserProfile; verificationSent: boolean; hasRealEmail: boolean}>> {
  const rawEmail = (payload.email || '').trim().toLowerCase();
  const hasRealEmail = rawEmail.length > 0;
  const cleanUsername = payload.username.trim();
  const usernameLower = cleanUsername.toLowerCase();
  const cleanDisplay = (payload.displayName?.trim() || cleanUsername).slice(0, 32);
  const displayLower = cleanDisplay.trim().toLowerCase();

  if (hasRealEmail && !isValidEmailFormat(rawEmail)) {
    return {ok: false, error: 'Bitte gib eine gültige E-Mail-Adresse ein oder lasse das Feld leer.'};
  }
  if (!USERNAME_PATTERN.test(cleanUsername)) {
    return {
      ok: false,
      error: 'Benutzername: 3–24 Zeichen (Buchstaben, Zahlen, _, ., -).',
    };
  }
  if (cleanDisplay.length < 1 || cleanDisplay.length > 32) {
    return {ok: false, error: 'Der Anzeigename darf 1 bis 32 Zeichen lang sein.'};
  }
  if (payload.password.length < 8) {
    return {ok: false, error: 'Das Passwort muss mindestens 8 Zeichen lang sein.'};
  }

  // Check platform settings before creating Firebase Auth account
  let settings = DEFAULT_CLOUD_SETTINGS;
  try {
    settings = await loadCloudPlatformSettings();
  } catch {
    // Proceed with default; server-side rule enforces exact state
  }
  if (!settings.allowRegistration) {
    return {
      ok: false,
      error: 'Neue Selbst-Registrierungen sind derzeit vom Admin pausiert.',
    };
  }

  const authEmail = hasRealEmail ? rawEmail : await usernameToSyntheticEmail(usernameLower);

  let createdFbUser: FirebaseUser | null = null;
  try {
    const cred = await createUserWithEmailAndPassword(auth, authEmail, payload.password);
    createdFbUser = cred.user;

    const usernameClaimId = await computeNameClaimId(usernameLower);
    const displayClaimId = await computeNameClaimId(displayLower);

    const [usernameFree, displayFree] = await Promise.all([
      isClaimAvailable(usernameClaimId),
      displayClaimId === usernameClaimId
        ? Promise.resolve(true)
        : isClaimAvailable(displayClaimId),
    ]);

    if (!usernameFree) {
      await deleteUser(createdFbUser).catch(() => signOut(auth));
      return {
        ok: false,
        error: `Der Benutzername „${cleanUsername}“ ist bereits vergeben.`,
      };
    }
    if (!displayFree) {
      await deleteUser(createdFbUser).catch(() => signOut(auth));
      return {
        ok: false,
        error: `Der Anzeigename „${cleanDisplay}“ wird bereits verwendet.`,
      };
    }

    const progress = sanitizeProgressForFirestore(
      payload.initialProgress,
      settings.defaultWeeklyGoal,
    );
    const nowIso = new Date().toISOString();
    const normalizedGrade = normalizeGradeLevel(payload.gradeLevel);
    const userPayload: FirestoreUserDoc = {
      uid: createdFbUser.uid,
      username: cleanUsername,
      usernameLower,
      usernameClaimId,
      displayName: cleanDisplay,
      displayNameLower: displayLower,
      displayNameClaimId: displayClaimId,
      role: 'schueler',
      ...(normalizedGrade !== null ? {gradeLevel: normalizedGrade} : {}),
      authProvider: 'password',
      progress,
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'users', createdFbUser.uid), {
      ...userPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (usernameClaimId === displayClaimId) {
      batch.set(doc(db, 'nameClaims', usernameClaimId), {
        ownerId: createdFbUser.uid,
        kind: 'both',
        createdAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'nameClaims', usernameClaimId), {
        ownerId: createdFbUser.uid,
        kind: 'username',
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'nameClaims', displayClaimId), {
        ownerId: createdFbUser.uid,
        kind: 'display',
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();

    let verificationSent = false;
    if (hasRealEmail) {
      try {
        await sendEmailVerification(createdFbUser);
        verificationSent = true;
      } catch {
        // Verification mail can be re-sent from the profile modal
      }
    }

    return {
      ok: true,
      verificationSent,
      hasRealEmail,
      user: docToUserProfile(
        {...userPayload, createdAt: nowIso, updatedAt: nowIso},
        createdFbUser,
      ),
    };
  } catch (error) {
    if (createdFbUser) {
      await deleteUser(createdFbUser).catch(() => signOut(auth));
    }
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as {code?: unknown}).code || '')
        : '';
    if (!hasRealEmail && code === 'auth/email-already-in-use') {
      return {
        ok: false,
        error: `Der Benutzername „${cleanUsername}“ ist bereits vergeben.`,
      };
    }
    return mapFirebaseAuthError(error);
  }
}

export async function loginWithEmailCloud(payload: {
  identifier: string;
  password: string;
}): Promise<CloudAuthResult<{user: UserProfile}>> {
  const raw = payload.identifier.trim();
  const isEmailInput = raw.includes('@');

  if (!raw) {
    return {ok: false, error: 'Bitte gib deinen Benutzernamen oder deine E-Mail-Adresse ein.'};
  }
  if (!payload.password) {
    return {ok: false, error: 'Bitte gib dein Passwort ein.'};
  }

  let authEmail: string;
  if (isEmailInput) {
    const cleanEmail = raw.toLowerCase();
    if (!isValidEmailFormat(cleanEmail)) {
      return {ok: false, error: 'Bitte gib eine gültige E-Mail-Adresse ein.'};
    }
    authEmail = cleanEmail;
  } else {
    if (!USERNAME_PATTERN.test(raw)) {
      return {
        ok: false,
        error: 'Bitte gib einen gültigen Benutzernamen oder eine E-Mail-Adresse ein.',
      };
    }
    authEmail = await usernameToSyntheticEmail(raw.toLowerCase());
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, authEmail, payload.password);
    const loaded = await loadCloudUserProfile(cred.user);
    if (!loaded) {
      if (isBootstrappedAdminAccount(cred.user)) {
        const created = await ensureCloudProfileForAuthUser(cred.user, 'password');
        if (created.ok) {
          return {ok: true, user: created.user};
        }
      }
      await signOut(auth).catch(() => undefined);
      return {
        ok: false,
        error:
          'Zu diesen Zugangsdaten wurde kein aktives Lernprofil gefunden (möglicherweise vom Admin entfernt).',
      };
    }
    return {ok: true, user: loaded.profile};
  } catch (error) {
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as {code?: unknown}).code || '')
        : '';
    if (
      !isEmailInput &&
      (code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-login-credentials')
    ) {
      return {
        ok: false,
        error:
          'Benutzername oder Passwort stimmt nicht. Falls du eine E-Mail-Adresse hinterlegt hast, melde dich bitte mit deiner E-Mail-Adresse an.',
      };
    }
    return mapFirebaseAuthError(error);
  }
}

export async function sendCloudPasswordReset(email: string): Promise<CloudAuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail.includes('@') || isSyntheticEmail(cleanEmail)) {
    return {
      ok: false,
      error:
        'Ein Passwort-Reset-Link kann nur an Konten mit hinterlegter E-Mail-Adresse gesendet werden.',
    };
  }
  if (!isValidEmailFormat(cleanEmail)) {
    return {ok: false, error: 'Bitte gib eine gültige E-Mail-Adresse ein.'};
  }
  try {
    await sendPasswordResetEmail(auth, cleanEmail);
    return {ok: true};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function resendCloudVerificationEmail(): Promise<CloudAuthResult> {
  const current = auth.currentUser;
  if (!current) {
    return {ok: false, error: 'Bitte melde dich zuerst an.'};
  }
  if (!current.email || isSyntheticEmail(current.email)) {
    return {
      ok: false,
      error: 'Für dieses Konto ist keine E-Mail-Adresse hinterlegt.',
    };
  }
  if (current.emailVerified) {
    return {ok: true};
  }
  try {
    await sendEmailVerification(current);
    return {ok: true};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function refreshCloudVerification(): Promise<
  CloudAuthResult<{user: UserProfile; verified: boolean; upgradedToAdmin: boolean}>
> {
  const current = auth.currentUser;
  if (!current) {
    return {ok: false, error: 'Bitte melde dich zuerst an.'};
  }
  try {
    await current.reload();
    await current.getIdToken(true);
    const snap = await getDoc(doc(db, 'users', current.uid));
    if (!snap.exists()) {
      return {ok: false, error: 'Profil nicht gefunden.'};
    }
    const before = snap.data() as FirestoreUserDoc;
    const after = await syncBootstrappedAdminIfVerified(current, before);
    return {
      ok: true,
      user: docToUserProfile(after, current),
      verified: current.emailVerified,
      upgradedToAdmin: before.role !== 'admin' && after.role === 'admin',
    };
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function logoutCloud(): Promise<void> {
  await signOut(auth);
}

export async function saveCloudProgress(
  uid: string,
  progress: LearningProgress,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const clean = sanitizeProgressForFirestore(progress);
    await updateDoc(doc(db, 'users', uid), {
      progress: clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudOwnProfile(
  fbUser: FirebaseUser,
  payload: {displayName?: string; weeklyGoal?: number; gradeLevel?: GradeLevel | null},
): Promise<CloudAuthResult<{user: UserProfile}>> {
  try {
    const loaded = await loadCloudUserProfile(fbUser);
    if (!loaded) {
      return {ok: false, error: 'Profil konnte nicht geladen werden.'};
    }
    const current = loaded.raw;
    const nextDisplay = (payload.displayName?.trim() || current.displayName).slice(0, 32);
    const nextDisplayLower = nextDisplay.trim().toLowerCase();
    if (nextDisplay.length < 1) {
      return {ok: false, error: 'Bitte gib einen gültigen Anzeigenamen ein.'};
    }

    const nextDisplayClaimId = await computeNameClaimId(nextDisplayLower);
    const claimChanged = nextDisplayClaimId !== current.displayNameClaimId;

    if (
      claimChanged &&
      nextDisplayClaimId !== current.usernameClaimId &&
      !(await isClaimAvailable(nextDisplayClaimId, fbUser.uid))
    ) {
      return {
        ok: false,
        error: `Der Anzeigename „${nextDisplay}“ wird bereits von einem anderen Konto verwendet.`,
      };
    }

    const currentProgress = sanitizeProgressForFirestore(current.progress);
    const nextProgress: LearningProgress = {
      ...currentProgress,
      weeklyGoal:
        typeof payload.weeklyGoal === 'number'
          ? clampInt(payload.weeklyGoal, 1, 20, currentProgress.weeklyGoal)
          : currentProgress.weeklyGoal,
    };

    const hasGradeUpdate = Object.prototype.hasOwnProperty.call(payload, 'gradeLevel');
    const nextGrade = hasGradeUpdate
      ? normalizeGradeLevel(payload.gradeLevel)
      : normalizeGradeLevel(current.gradeLevel);

    const batch = writeBatch(db);
    batch.update(doc(db, 'users', fbUser.uid), {
      displayName: nextDisplay,
      displayNameLower: nextDisplayLower,
      displayNameClaimId: nextDisplayClaimId,
      ...(hasGradeUpdate ? {gradeLevel: nextGrade} : {}),
      progress: nextProgress,
      updatedAt: serverTimestamp(),
    });

    if (claimChanged) {
      if (current.displayNameClaimId === current.usernameClaimId) {
        batch.update(doc(db, 'nameClaims', current.usernameClaimId), {kind: 'username'});
      } else {
        batch.delete(doc(db, 'nameClaims', current.displayNameClaimId));
      }

      if (nextDisplayClaimId === current.usernameClaimId) {
        batch.update(doc(db, 'nameClaims', current.usernameClaimId), {kind: 'both'});
      } else {
        batch.set(doc(db, 'nameClaims', nextDisplayClaimId), {
          ownerId: fbUser.uid,
          kind: 'display',
          createdAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();

    const updated: FirestoreUserDoc = {
      ...current,
      displayName: nextDisplay,
      displayNameLower: nextDisplayLower,
      displayNameClaimId: nextDisplayClaimId,
      gradeLevel: nextGrade,
      progress: nextProgress,
    };
    return {ok: true, user: docToUserProfile(updated, fbUser)};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function changeCloudOwnPassword(
  currentPassword: string,
  newPassword: string,
): Promise<CloudAuthResult> {
  const current = auth.currentUser;
  if (!current || !current.email) {
    return {ok: false, error: 'Bitte melde dich zuerst mit E-Mail & Passwort an.'};
  }
  if (newPassword.length < 8) {
    return {ok: false, error: 'Das neue Passwort muss mindestens 8 Zeichen lang sein.'};
  }
  try {
    const credential = EmailAuthProvider.credential(current.email, currentPassword);
    await reauthenticateWithCredential(current, credential);
    await updatePassword(current, newPassword);
    return {ok: true};
  } catch (error) {
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as {code?: unknown}).code || '')
        : '';
    if (
      code === 'auth/wrong-password' ||
      code === 'auth/invalid-credential' ||
      code === 'auth/invalid-login-credentials'
    ) {
      return {ok: false, error: 'Das aktuelle Passwort ist nicht korrekt.'};
    }
    return mapFirebaseAuthError(error);
  }
}

export async function cloudAdminListUsers(): Promise<
  CloudAuthResult<{users: AdminUserDetail[]}>
> {
  const runQuery = async () => {
    const q = query(collection(db, 'users'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => docToAdminDetail(d.data() as FirestoreUserDoc));
  };
  try {
    return {ok: true, users: await runQuery()};
  } catch (error) {
    if (isPermissionDeniedError(error) && (await refreshAdminSessionOnce())) {
      try {
        return {ok: true, users: await runQuery()};
      } catch (retryError) {
        return mapFirebaseAuthError(retryError, 'admin-read');
      }
    }
    return mapFirebaseAuthError(error, 'admin-read');
  }
}

export async function cloudAdminCreateUser(
  actorUid: string,
  actorUsername: string,
  payload: {
    email?: string;
    username: string;
    password: string;
    displayName?: string;
    role: UserRole;
  },
): Promise<CloudAuthResult<{account: AdminUserDetail; verificationSent: boolean}>> {
  const rawEmail = (payload.email || '').trim().toLowerCase();
  const hasRealEmail = rawEmail.length > 0;
  const cleanUsername = payload.username.trim();
  const usernameLower = cleanUsername.toLowerCase();
  const cleanDisplay = (payload.displayName?.trim() || cleanUsername).slice(0, 32);
  const displayLower = cleanDisplay.trim().toLowerCase();

  if (hasRealEmail && !isValidEmailFormat(rawEmail)) {
    return {ok: false, error: 'Bitte gib eine gültige E-Mail-Adresse ein oder lasse das Feld leer.'};
  }
  if (!USERNAME_PATTERN.test(cleanUsername)) {
    return {
      ok: false,
      error: 'Benutzername: 3–24 Zeichen (Buchstaben, Zahlen, _, ., -).',
    };
  }
  if (payload.password.length < 8) {
    return {ok: false, error: 'Das Start-Passwort muss mindestens 8 Zeichen lang sein.'};
  }

  let secondaryApp: ReturnType<typeof initializeApp> | null = null;
  let secondaryUser: FirebaseUser | null = null;
  try {
    const usernameClaimId = await computeNameClaimId(usernameLower);
    const displayClaimId = await computeNameClaimId(displayLower);
    const [usernameFree, displayFree] = await Promise.all([
      isClaimAvailable(usernameClaimId),
      displayClaimId === usernameClaimId
        ? Promise.resolve(true)
        : isClaimAvailable(displayClaimId),
    ]);

    if (!usernameFree) {
      return {ok: false, error: `Der Benutzername „${cleanUsername}“ ist bereits vergeben.`};
    }
    if (!displayFree) {
      return {ok: false, error: `Der Anzeigename „${cleanDisplay}“ wird bereits verwendet.`};
    }

    const settings = await loadCloudPlatformSettings().catch(() => DEFAULT_CLOUD_SETTINGS);
    const authEmail = hasRealEmail ? rawEmail : await usernameToSyntheticEmail(usernameLower);

    secondaryApp = initializeApp(
      firebaseClientConfig,
      `admin-create-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    );
    const secondaryAuth = getAuth(secondaryApp);
    secondaryAuth.languageCode = 'de';
    await setPersistence(secondaryAuth, inMemoryPersistence);

    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      authEmail,
      payload.password,
    );
    secondaryUser = cred.user;

    const progress = sanitizeProgressForFirestore(undefined, settings.defaultWeeklyGoal);
    const nowIso = new Date().toISOString();
    const userPayload: FirestoreUserDoc = {
      uid: secondaryUser.uid,
      username: cleanUsername,
      usernameLower,
      usernameClaimId,
      displayName: cleanDisplay,
      displayNameLower: displayLower,
      displayNameClaimId: displayClaimId,
      role: payload.role,
      authProvider: 'password',
      progress,
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'users', secondaryUser.uid), {
      ...userPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (usernameClaimId === displayClaimId) {
      batch.set(doc(db, 'nameClaims', usernameClaimId), {
        ownerId: secondaryUser.uid,
        kind: 'both',
        createdAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'nameClaims', usernameClaimId), {
        ownerId: secondaryUser.uid,
        kind: 'username',
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'nameClaims', displayClaimId), {
        ownerId: secondaryUser.uid,
        kind: 'display',
        createdAt: serverTimestamp(),
      });
    }

    if (payload.role === 'admin') {
      batch.set(doc(db, 'admins', secondaryUser.uid), {
        uid: secondaryUser.uid,
        grantedBy: actorUid,
        createdAt: serverTimestamp(),
      });
    } else if (payload.role === 'lehrer') {
      batch.set(doc(db, 'teachers', secondaryUser.uid), {
        uid: secondaryUser.uid,
        grantedBy: actorUid,
        createdAt: serverTimestamp(),
      });
    }

    batch.set(
      doc(collection(db, 'auditLog')),
      buildAuditPayload(
        actorUid,
        actorUsername,
        'Konto angelegt',
        `Neues Konto @${cleanUsername} mit Rang ${payload.role} erstellt.`,
        cleanUsername,
      ),
    );

    await batch.commit();

    let verificationSent = false;
    if (hasRealEmail) {
      try {
        await sendEmailVerification(secondaryUser);
        verificationSent = true;
      } catch {
        // Optional best-effort verification link
      }
    }

    return {
      ok: true,
      verificationSent,
      account: docToAdminDetail({...userPayload, createdAt: nowIso, updatedAt: nowIso}),
    };
  } catch (error) {
    if (secondaryUser) {
      await deleteUser(secondaryUser).catch(() => undefined);
    }
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as {code?: unknown}).code || '')
        : '';
    if (!hasRealEmail && code === 'auth/email-already-in-use') {
      return {
        ok: false,
        error: `Der Benutzername „${cleanUsername}“ ist bereits vergeben.`,
      };
    }
    return mapFirebaseAuthError(error);
  } finally {
    if (secondaryApp) {
      await signOut(getAuth(secondaryApp)).catch(() => undefined);
      await deleteApp(secondaryApp).catch(() => undefined);
    }
  }
}

export async function cloudListAllStudents(): Promise<
  CloudAuthResult<{students: AdminUserDetail[]}>
> {
  try {
    const studentQ = query(
      collection(db, 'users'),
      where('role', '==', 'schueler'),
      limit(300),
    );
    const teacherQ = query(
      collection(db, 'users'),
      where('role', '==', 'lehrer'),
      limit(100),
    );
    const [studentSnap, teacherSnap] = await Promise.all([
      getDocs(studentQ),
      getDocs(teacherQ).catch(() => null),
    ]);
    const byId = new Map<string, AdminUserDetail>();
    for (const d of studentSnap.docs) {
      const detail = docToAdminDetail(d.data() as FirestoreUserDoc);
      byId.set(detail.id, detail);
    }
    if (teacherSnap) {
      for (const d of teacherSnap.docs) {
        const detail = docToAdminDetail(d.data() as FirestoreUserDoc);
        byId.set(detail.id, detail);
      }
    }
    const students = Array.from(byId.values()).sort((a, b) =>
      a.displayName.localeCompare(b.displayName, 'de'),
    );
    return {ok: true, students};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudTeacherCreateStudent(
  actorUid: string,
  actorUsername: string,
  actorRole: UserRole,
  payload: {
    email?: string;
    username: string;
    password: string;
    displayName?: string;
    gradeLevel?: GradeLevel | null;
  },
): Promise<CloudAuthResult<{account: AdminUserDetail; verificationSent: boolean}>> {
  if (actorRole !== 'lehrer' && actorRole !== 'admin') {
    return {
      ok: false,
      error: 'Nur Lehrkräfte und Admins dürfen Schülerkonten anlegen.',
    };
  }

  const rawEmail = (payload.email || '').trim().toLowerCase();
  const hasRealEmail = rawEmail.length > 0;
  const cleanUsername = payload.username.trim();
  const usernameLower = cleanUsername.toLowerCase();
  const cleanDisplay = (payload.displayName?.trim() || cleanUsername).slice(0, 32);
  const displayLower = cleanDisplay.trim().toLowerCase();

  if (hasRealEmail && !isValidEmailFormat(rawEmail)) {
    return {
      ok: false,
      error: 'Bitte gib eine gültige E-Mail-Adresse ein oder lasse das Feld leer.',
    };
  }
  if (!USERNAME_PATTERN.test(cleanUsername)) {
    return {
      ok: false,
      error: 'Benutzername: 3–24 Zeichen (Buchstaben, Zahlen, _, ., -).',
    };
  }
  if (cleanDisplay.length < 1 || cleanDisplay.length > 32) {
    return {ok: false, error: 'Der Anzeigename darf 1 bis 32 Zeichen lang sein.'};
  }
  if (payload.password.length < 8) {
    return {ok: false, error: 'Das Start-Passwort muss mindestens 8 Zeichen lang sein.'};
  }

  let secondaryApp: ReturnType<typeof initializeApp> | null = null;
  let secondaryUser: FirebaseUser | null = null;
  try {
    const usernameClaimId = await computeNameClaimId(usernameLower);
    const displayClaimId = await computeNameClaimId(displayLower);
    const [usernameFree, displayFree] = await Promise.all([
      isClaimAvailable(usernameClaimId),
      displayClaimId === usernameClaimId
        ? Promise.resolve(true)
        : isClaimAvailable(displayClaimId),
    ]);

    if (!usernameFree) {
      return {ok: false, error: `Der Benutzername „${cleanUsername}“ ist bereits vergeben.`};
    }
    if (!displayFree) {
      return {ok: false, error: `Der Anzeigename „${cleanDisplay}“ wird bereits verwendet.`};
    }

    const settings = await loadCloudPlatformSettings().catch(() => DEFAULT_CLOUD_SETTINGS);
    const authEmail = hasRealEmail ? rawEmail : await usernameToSyntheticEmail(usernameLower);

    secondaryApp = initializeApp(
      firebaseClientConfig,
      `teacher-create-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    );
    const secondaryAuth = getAuth(secondaryApp);
    secondaryAuth.languageCode = 'de';
    await setPersistence(secondaryAuth, inMemoryPersistence);

    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      authEmail,
      payload.password,
    );
    secondaryUser = cred.user;

    const progress = sanitizeProgressForFirestore(undefined, settings.defaultWeeklyGoal);
    const nowIso = new Date().toISOString();
    const normalizedGrade = normalizeGradeLevel(payload.gradeLevel);
    const userPayload: FirestoreUserDoc = {
      uid: secondaryUser.uid,
      username: cleanUsername,
      usernameLower,
      usernameClaimId,
      displayName: cleanDisplay,
      displayNameLower: displayLower,
      displayNameClaimId: displayClaimId,
      role: 'schueler',
      ...(normalizedGrade !== null ? {gradeLevel: normalizedGrade} : {}),
      authProvider: 'password',
      progress,
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'users', secondaryUser.uid), {
      ...userPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (usernameClaimId === displayClaimId) {
      batch.set(doc(db, 'nameClaims', usernameClaimId), {
        ownerId: secondaryUser.uid,
        kind: 'both',
        createdAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'nameClaims', usernameClaimId), {
        ownerId: secondaryUser.uid,
        kind: 'username',
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'nameClaims', displayClaimId), {
        ownerId: secondaryUser.uid,
        kind: 'display',
        createdAt: serverTimestamp(),
      });
    }

    if (actorRole === 'admin') {
      batch.set(
        doc(collection(db, 'auditLog')),
        buildAuditPayload(
          actorUid,
          actorUsername,
          'Schülerkonto angelegt',
          `Neues Schülerkonto @${cleanUsername} über den Lehrerbereich erstellt.`,
          cleanUsername,
        ),
      );
    }

    await batch.commit();

    let verificationSent = false;
    if (hasRealEmail) {
      try {
        await sendEmailVerification(secondaryUser);
        verificationSent = true;
      } catch {
        // Optional best-effort verification link
      }
    }

    return {
      ok: true,
      verificationSent,
      account: docToAdminDetail({...userPayload, createdAt: nowIso, updatedAt: nowIso}),
    };
  } catch (error) {
    if (secondaryUser) {
      await deleteUser(secondaryUser).catch(() => undefined);
    }
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as {code?: unknown}).code || '')
        : '';
    if (!hasRealEmail && code === 'auth/email-already-in-use') {
      return {
        ok: false,
        error: `Der Benutzername „${cleanUsername}“ ist bereits vergeben.`,
      };
    }
    return mapFirebaseAuthError(error, 'name-claim');
  } finally {
    if (secondaryApp) {
      await signOut(getAuth(secondaryApp)).catch(() => undefined);
      await deleteApp(secondaryApp).catch(() => undefined);
    }
  }
}

export async function cloudAdminUpdateUser(
  actorUid: string,
  actorUsername: string,
  targetUserId: string,
  payload: {
    displayName?: string;
    weeklyGoal?: number;
    gradeLevel?: GradeLevel | null;
    role?: UserRole;
    resetProgress?: boolean;
  },
): Promise<CloudAuthResult<{account: AdminUserDetail}>> {
  try {
    const userRef = doc(db, 'users', targetUserId);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      return {ok: false, error: 'Konto wurde nicht gefunden.'};
    }
    const current = snap.data() as FirestoreUserDoc;

    const nextRole = payload.role ?? current.role;
    if (current.usernameLower === 'admin' && current.role === 'admin' && nextRole !== 'admin') {
      return {ok: false, error: 'Der Rang des Haupt-Admins kann nicht geändert werden.'};
    }

    const nextDisplay = (payload.displayName?.trim() || current.displayName).slice(0, 32);
    const nextDisplayLower = nextDisplay.trim().toLowerCase();

    const nextDisplayClaimId = await computeNameClaimId(nextDisplayLower);
    const claimChanged = nextDisplayClaimId !== current.displayNameClaimId;
    if (
      claimChanged &&
      nextDisplayClaimId !== current.usernameClaimId &&
      !(await isClaimAvailable(nextDisplayClaimId, targetUserId))
    ) {
      return {
        ok: false,
        error: `Der Anzeigename „${nextDisplay}“ wird bereits verwendet.`,
      };
    }

    const currentProgress = sanitizeProgressForFirestore(current.progress);
    const nextGoal =
      typeof payload.weeklyGoal === 'number'
        ? clampInt(payload.weeklyGoal, 1, 20, currentProgress.weeklyGoal)
        : currentProgress.weeklyGoal;

    const nextProgress: LearningProgress = payload.resetProgress
      ? sanitizeProgressForFirestore({weeklyGoal: nextGoal}, nextGoal)
      : {...currentProgress, weeklyGoal: nextGoal};

    const hasGradeUpdate = Object.prototype.hasOwnProperty.call(payload, 'gradeLevel');
    const currentGrade = normalizeGradeLevel(current.gradeLevel);
    const nextGrade = hasGradeUpdate ? normalizeGradeLevel(payload.gradeLevel) : currentGrade;

    const changes: string[] = [];
    if (nextRole !== current.role) changes.push(`Rang: ${current.role} → ${nextRole}`);
    if (nextDisplay !== current.displayName) {
      changes.push(`Name: „${current.displayName}“ → „${nextDisplay}“`);
    }
    if (hasGradeUpdate && nextGrade !== currentGrade) {
      changes.push(`Jahrgang: ${nextGrade ? `Klasse ${nextGrade}` : 'Alle'}`);
    }
    if (nextGoal !== currentProgress.weeklyGoal) {
      changes.push(`Wochenziel: ${nextGoal}/Woche`);
    }
    if (payload.resetProgress) changes.push('Lernstand zurückgesetzt');

    const batch = writeBatch(db);
    batch.update(userRef, {
      displayName: nextDisplay,
      displayNameLower: nextDisplayLower,
      displayNameClaimId: nextDisplayClaimId,
      ...(hasGradeUpdate ? {gradeLevel: nextGrade} : {}),
      role: nextRole,
      progress: nextProgress,
      updatedAt: serverTimestamp(),
    });

    if (claimChanged) {
      if (current.displayNameClaimId === current.usernameClaimId) {
        batch.update(doc(db, 'nameClaims', current.usernameClaimId), {kind: 'username'});
      } else {
        batch.delete(doc(db, 'nameClaims', current.displayNameClaimId));
      }

      if (nextDisplayClaimId === current.usernameClaimId) {
        batch.update(doc(db, 'nameClaims', current.usernameClaimId), {kind: 'both'});
      } else {
        batch.set(doc(db, 'nameClaims', nextDisplayClaimId), {
          ownerId: targetUserId,
          kind: 'display',
          createdAt: serverTimestamp(),
        });
      }
    }

    if (nextRole !== current.role) {
      const adminRef = doc(db, 'admins', targetUserId);
      if (nextRole === 'admin') {
        const existingGrant = await getDoc(adminRef);
        if (!existingGrant.exists()) {
          batch.set(adminRef, {
            uid: targetUserId,
            grantedBy: actorUid,
            createdAt: serverTimestamp(),
          });
        }
      } else if (targetUserId !== actorUid) {
        const existingGrant = await getDoc(adminRef);
        if (existingGrant.exists()) {
          batch.delete(adminRef);
        }
      }

      const teacherRef = doc(db, 'teachers', targetUserId);
      const existingTeacher = await getDoc(teacherRef);
      if (nextRole === 'lehrer') {
        if (!existingTeacher.exists()) {
          batch.set(teacherRef, {
            uid: targetUserId,
            grantedBy: actorUid,
            createdAt: serverTimestamp(),
          });
        }
      } else if (existingTeacher.exists()) {
        batch.delete(teacherRef);
      }
    }

    if (changes.length > 0) {
      batch.set(
        doc(collection(db, 'auditLog')),
        buildAuditPayload(
          actorUid,
          actorUsername,
          payload.resetProgress ? 'Lernstand zurückgesetzt' : 'Konto bearbeitet',
          changes.join(' · '),
          current.username,
        ),
      );
    }

    await batch.commit();

    return {
      ok: true,
      account: docToAdminDetail({
        ...current,
        displayName: nextDisplay,
        displayNameLower: nextDisplayLower,
        displayNameClaimId: nextDisplayClaimId,
        gradeLevel: nextGrade,
        role: nextRole,
        progress: nextProgress,
      }),
    };
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudAdminDeleteUser(
  actorUid: string,
  actorUsername: string,
  targetUserId: string,
): Promise<CloudAuthResult> {
  if (targetUserId === actorUid) {
    return {ok: false, error: 'Du kannst dein eigenes Konto nicht löschen.'};
  }
  try {
    const userRef = doc(db, 'users', targetUserId);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      return {ok: false, error: 'Konto wurde nicht gefunden.'};
    }
    const target = snap.data() as FirestoreUserDoc;
    if (target.usernameLower === 'admin' && target.role === 'admin') {
      return {ok: false, error: 'Das Haupt-Admin-Konto kann nicht gelöscht werden.'};
    }

    const adminRef = doc(db, 'admins', targetUserId);
    const teacherRef = doc(db, 'teachers', targetUserId);
    const [adminSnap, teacherSnap] = await Promise.all([getDoc(adminRef), getDoc(teacherRef)]);

    const batch = writeBatch(db);
    batch.delete(userRef);
    batch.delete(doc(db, 'nameClaims', target.usernameClaimId));
    if (target.displayNameClaimId !== target.usernameClaimId) {
      batch.delete(doc(db, 'nameClaims', target.displayNameClaimId));
    }
    if (adminSnap.exists()) {
      batch.delete(adminRef);
    }
    if (teacherSnap.exists()) {
      batch.delete(teacherRef);
    }
    batch.set(
      doc(collection(db, 'auditLog')),
      buildAuditPayload(
        actorUid,
        actorUsername,
        'Konto gelöscht',
        `Profil @${target.username} (${target.displayName}) aus der Cloud entfernt.`,
        target.username,
      ),
    );
    await batch.commit();
    return {ok: true};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudAdminUpdateSettings(
  actorUid: string,
  actorUsername: string,
  patch: Partial<PlatformSettings>,
): Promise<CloudAuthResult<{settings: PlatformSettings}>> {
  try {
    const current = await loadCloudPlatformSettings().catch(() => DEFAULT_CLOUD_SETTINGS);
    const merged = normalizeSettingsDoc({
      ...current,
      ...patch,
      announcement: {
        ...current.announcement,
        ...(patch.announcement || {}),
      },
    });

    await setDoc(doc(db, 'settings', 'platform'), {
      ...merged,
      updatedAt: serverTimestamp(),
    });

    await setDoc(
      doc(collection(db, 'auditLog')),
      buildAuditPayload(
        actorUid,
        actorUsername,
        'Einstellungen gespeichert',
        `Registrierung: ${merged.allowRegistration ? 'offen' : 'pausiert'} · Ziel: ${merged.defaultWeeklyGoal}/Woche · Banner: ${merged.announcement.enabled ? 'aktiv' : 'aus'}`,
      ),
    );

    return {ok: true, settings: merged};
  } catch (error) {
    return mapFirebaseAuthError(error, 'admin-write');
  }
}

export async function cloudAdminListAuditLog(): Promise<
  CloudAuthResult<{entries: AdminAuditEntry[]}>
> {
  const runQuery = async () => {
    const q = query(
      collection(db, 'auditLog'),
      orderBy('createdAt', 'desc'),
      limit(200),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        timestamp: timestampToIso(data.createdAt),
        actorUsername:
          typeof data.actorUsername === 'string' ? data.actorUsername : 'admin',
        action: typeof data.action === 'string' ? data.action : '',
        ...(typeof data.target === 'string' && data.target ? {target: data.target} : {}),
        details: typeof data.details === 'string' ? data.details : '',
      };
    });
  };
  try {
    return {ok: true, entries: await runQuery()};
  } catch (error) {
    if (isPermissionDeniedError(error) && (await refreshAdminSessionOnce())) {
      try {
        return {ok: true, entries: await runQuery()};
      } catch (retryError) {
        return mapFirebaseAuthError(retryError, 'admin-read');
      }
    }
    return mapFirebaseAuthError(error, 'admin-read');
  }
}

export async function cloudAdminClearAuditLog(
  actorUid: string,
  actorUsername: string,
): Promise<CloudAuthResult<{entries: AdminAuditEntry[]}>> {
  try {
    const q = query(collection(db, 'auditLog'), limit(400));
    const snap = await getDocs(q);
    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
    const freshRef = doc(collection(db, 'auditLog'));
    batch.set(
      freshRef,
      buildAuditPayload(
        actorUid,
        actorUsername,
        'Protokoll geleert',
        `${snap.size} ältere Einträge entfernt.`,
      ),
    );
    await batch.commit();
    return {
      ok: true,
      entries: [
        {
          id: freshRef.id,
          timestamp: new Date().toISOString(),
          actorUsername,
          action: 'Protokoll geleert',
          details: `${snap.size} ältere Einträge entfernt.`,
        },
      ],
    };
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}
