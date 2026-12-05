import {deleteApp, initializeApp} from 'firebase/app';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  reauthenticateWithCredential,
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
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  firebaseProjectConfig,
  googleProvider,
  handleFirestoreError,
  isPermissionDeniedError,
  isQuotaExceededError,
} from '../firebase';
import {computeStreakStatus, sanitizeDateKeys} from './streak';
import type {
  AdminAuditEntry,
  AdminUserDetail,
  LearningProgress,
  MistakeEntry,
  PlatformSettings,
  UserProfile,
  UserRole,
} from '../types/math';

export const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,24}$/;
export const SLUG_REGEX = /^[a-z0-9-]{1,80}$/;
export const DISPLAY_NAME_MAX_LENGTH = 32;
export const ANNOUNCEMENT_TITLE_MAX = 80;
export const ANNOUNCEMENT_MESSAGE_MAX = 280;
export const SYNTHETIC_EMAIL_DOMAIN = 'konto.mathewerkstatt.invalid';
export const BOOTSTRAPPED_ADMIN_EMAIL = 'mopreuss@outlook.de';

export const FIREBASE_CONSOLE_AUTH_PROVIDERS_URL = `https://console.firebase.google.com/project/${firebaseProjectConfig.projectId}/authentication/providers`;
export const FIREBASE_CONSOLE_AUTH_SETTINGS_URL = `https://console.firebase.google.com/project/${firebaseProjectConfig.projectId}/authentication/settings`;
export const FIREBASE_CONSOLE_USERS_URL = `https://console.firebase.google.com/project/${firebaseProjectConfig.projectId}/authentication/users`;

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

export interface StoredCloudUser {
  uid: string;
  username: string;
  usernameLower: string;
  usernameClaimId: string;
  displayName: string;
  displayNameLower: string;
  displayNameClaimId: string;
  role: UserRole;
  authProvider: 'google' | 'password';
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
  progress: LearningProgress;
}

export type CloudAuthResult<T = void> =
  | (T extends void ? {ok: true} : {ok: true} & T)
  | {ok: false; error: string; code?: 'password-provider-disabled' | 'unauthorized-domain' | 'quota'};

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

function cleanControlChars(raw: string): string {
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

function sanitizeShortText(raw: unknown, maxLen = 80): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = cleanControlChars(raw).slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : null;
}

export function sanitizeDisplayName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback.slice(0, DISPLAY_NAME_MAX_LENGTH);
  const cleaned = cleanControlChars(raw).slice(0, DISPLAY_NAME_MAX_LENGTH);
  return cleaned || fallback.slice(0, DISPLAY_NAME_MAX_LENGTH);
}

function isValidRole(raw: unknown): raw is UserRole {
  return raw === 'admin' || raw === 'lehrer' || raw === 'schueler';
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as {toDate: unknown}).toDate === 'function'
  ) {
    try {
      return (value as {toDate: () => Date}).toDate().toISOString();
    } catch {
      return new Date().toISOString();
    }
  }
  if (typeof value === 'string' && value.length > 0) return value;
  return new Date().toISOString();
}

export function isBootstrappedAdminUser(fbUser: FirebaseUser | null): boolean {
  return Boolean(
    fbUser && fbUser.emailVerified && fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL,
  );
}

export function toSyntheticEmail(usernameLower: string): string {
  return `${usernameLower}@${SYNTHETIC_EMAIL_DOMAIN}`;
}

export async function computeNameClaimId(rawName: string): Promise<string> {
  const normalized = cleanControlChars(rawName).toLowerCase();
  const data = new TextEncoder().encode(normalized);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return `n_${hex}`;
}

export function createDocumentId(prefix: string): string {
  const raw = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID().replace(/-/g, '')
    : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${raw}`.slice(0, 64);
}

export function sanitizeCloudProgress(
  raw: Partial<LearningProgress> | null | undefined,
  fallbackGoal = 5,
): LearningProgress {
  const solved = clampInt(raw?.solved, 0, 100000, 0);
  const points = clampInt(raw?.points, 0, 1000000, 0);
  const weeklyGoal = clampInt(raw?.weeklyGoal, 1, 20, clampInt(fallbackGoal, 1, 20, 5));
  const activeDates = sanitizeDateKeys(raw?.activeDates || []).slice(0, 400);
  const streakDays = clampInt(computeStreakStatus(activeDates).streakDays, 0, 3650, 0);

  const bookmarkSet = new Set<string>();
  if (Array.isArray(raw?.bookmarks)) {
    for (const item of raw.bookmarks) {
      if (typeof item === 'string' && SLUG_REGEX.test(item)) {
        bookmarkSet.add(item);
        if (bookmarkSet.size >= 120) break;
      }
    }
  }
  const bookmarks = Array.from(bookmarkSet);

  const topicProgress: Record<string, number> = {};
  if (raw?.topicProgress && typeof raw.topicProgress === 'object' && !Array.isArray(raw.topicProgress)) {
    const entries = Object.entries(raw.topicProgress).slice(0, 120);
    for (const [key, val] of entries) {
      if (SLUG_REGEX.test(key)) {
        topicProgress[key] = clampInt(val, 0, 500, 0);
      }
    }
  }

  const seenMistakes = new Set<string>();
  const mistakeLog: MistakeEntry[] = [];
  if (Array.isArray(raw?.mistakeLog)) {
    for (const entry of raw.mistakeLog) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const cat = sanitizeShortText(entry.category, 80);
      const itm = sanitizeShortText(entry.item, 80);
      const questionIndex = clampInt(entry.questionIndex, 0, 200, -1);
      if (!cat || !itm || questionIndex < 0) continue;
      const key = `${cat}::${itm}::${questionIndex}`;
      if (seenMistakes.has(key)) continue;
      seenMistakes.add(key);
      mistakeLog.push({category: cat, item: itm, questionIndex});
      if (mistakeLog.length >= 60) break;
    }
  }

  const base: LearningProgress = {
    solved,
    points,
    weeklyGoal,
    streakDays,
    activeDates,
    bookmarks,
    topicProgress,
    mistakeLog,
  };

  if (raw?.lastTopic && typeof raw.lastTopic === 'object' && !Array.isArray(raw.lastTopic)) {
    const cat = sanitizeShortText(raw.lastTopic.category, 80);
    const itm = sanitizeShortText(raw.lastTopic.item, 80);
    if (cat && itm) {
      base.lastTopic = {category: cat, item: itm};
    }
  }

  return base;
}

export function sanitizeCloudSettings(
  raw: unknown,
  current: PlatformSettings = DEFAULT_CLOUD_SETTINGS,
): PlatformSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return current;
  const input = raw as Record<string, unknown>;
  const allowRegistration =
    typeof input.allowRegistration === 'boolean'
      ? input.allowRegistration
      : current.allowRegistration;
  const defaultWeeklyGoal = clampInt(input.defaultWeeklyGoal, 1, 20, current.defaultWeeklyGoal);
  const showGuestNotice =
    typeof input.showGuestNotice === 'boolean' ? input.showGuestNotice : current.showGuestNotice;

  let announcement = current.announcement;
  if (
    input.announcement &&
    typeof input.announcement === 'object' &&
    !Array.isArray(input.announcement)
  ) {
    const a = input.announcement as Record<string, unknown>;
    const tone =
      a.tone === 'info' || a.tone === 'hint' || a.tone === 'important'
        ? a.tone
        : current.announcement.tone;
    const title =
      typeof a.title === 'string'
        ? cleanControlChars(a.title).slice(0, ANNOUNCEMENT_TITLE_MAX)
        : current.announcement.title;
    const message =
      typeof a.message === 'string'
        ? cleanControlChars(a.message).slice(0, ANNOUNCEMENT_MESSAGE_MAX)
        : current.announcement.message;
    const enabled = typeof a.enabled === 'boolean' ? a.enabled : current.announcement.enabled;
    const updatedAt =
      typeof a.updatedAt === 'string'
        ? cleanControlChars(a.updatedAt).slice(0, 40)
        : new Date().toISOString();
    announcement = {
      enabled: Boolean(enabled && (title || message)),
      tone,
      title,
      message,
      updatedAt: updatedAt || new Date().toISOString(),
    };
  }

  return {
    allowRegistration,
    defaultWeeklyGoal,
    showGuestNotice,
    announcement,
  };
}

function resolveRole(raw: StoredCloudUser, fbUser?: FirebaseUser | null): UserRole {
  if (raw.usernameLower === 'admin') return 'admin';
  if (fbUser && isBootstrappedAdminUser(fbUser)) return 'admin';
  return isValidRole(raw.role) ? raw.role : 'schueler';
}

function toUserProfile(raw: StoredCloudUser, fbUser?: FirebaseUser | null): UserProfile {
  const progress = sanitizeCloudProgress(raw.progress, raw.progress?.weeklyGoal || 5);
  return {
    id: raw.uid,
    username: raw.username,
    displayName: raw.displayName,
    role: resolveRole(raw, fbUser),
    authProvider: raw.authProvider === 'google' ? 'google' : 'password',
    createdAt: timestampToIso(raw.createdAt),
    progress,
  };
}

function toAdminUserDetail(raw: StoredCloudUser): AdminUserDetail {
  const progress = sanitizeCloudProgress(raw.progress, raw.progress?.weeklyGoal || 5);
  return {
    id: raw.uid,
    username: raw.username,
    displayName: raw.displayName,
    role: resolveRole(raw),
    createdAt: timestampToIso(raw.createdAt),
    solved: progress.solved,
    points: progress.points,
    weeklyGoal: progress.weeklyGoal,
    streakDays: progress.streakDays,
    activeDatesCount: progress.activeDates.length,
    bookmarksCount: progress.bookmarks.length,
    mistakesCount: progress.mistakeLog.length,
    lastTopic: progress.lastTopic,
    topicProgress: progress.topicProgress,
    mistakeLog: progress.mistakeLog,
  };
}

function mapFirebaseAuthError(error: unknown): CloudAuthResult<never> {
  if (isQuotaExceededError(error)) {
    return {
      ok: false,
      code: 'quota',
      error:
        'Das kostenlose Tageslimit der Cloud-Datenbank wurde erreicht. Es wird morgen automatisch zurückgesetzt.',
    };
  }
  const code =
    error && typeof error === 'object' && 'code' in error ? String((error as {code: unknown}).code) : '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return {
        ok: false,
        code: 'password-provider-disabled',
        error:
          'Die Anmeldung mit Benutzername & Passwort muss einmalig in der Firebase Console aktiviert werden (Anmeldemethode „E-Mail/Passwort“ einschalten). Mit Google kannst du dich sofort anmelden.',
      };
    case 'auth/unauthorized-domain':
      return {
        ok: false,
        code: 'unauthorized-domain',
        error:
          'Diese Webadresse ist in Firebase noch nicht als autorisierte Domain freigegeben. Füge sie in der Firebase Console unter Authentication → Settings → Authorized domains hinzu.',
      };
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return {ok: false, error: 'Anmeldung wurde abgebrochen.'};
    case 'auth/popup-blocked':
      return {
        ok: false,
        error: 'Dein Browser hat das Anmeldefenster blockiert. Bitte erlaube Pop-ups für diese Seite.',
      };
    case 'auth/email-already-in-use':
      return {
        ok: false,
        error: 'Dieser Benutzername ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {ok: false, error: 'Benutzername oder Passwort ist falsch.'};
    case 'auth/weak-password':
      return {ok: false, error: 'Das Passwort muss mindestens 8 Zeichen lang sein.'};
    case 'auth/too-many-requests':
      return {
        ok: false,
        error: 'Zu viele Anmeldeversuche. Bitte warte einen kurzen Moment und versuche es erneut.',
      };
    case 'auth/network-request-failed':
      return {
        ok: false,
        error: 'Keine Verbindung zur Cloud. Bitte prüfe deine Internetverbindung.',
      };
    default:
      if (isPermissionDeniedError(error)) {
        return {
          ok: false,
          error: 'Keine Berechtigung für diese Aktion in der Cloud-Datenbank.',
        };
      }
      return {ok: false, error: 'Aktion in der Cloud fehlgeschlagen. Bitte versuche es erneut.'};
  }
}

async function isClaimAvailable(claimId: string, allowOwnerId?: string): Promise<boolean> {
  const path = `nameClaims/${claimId}`;
  try {
    const snap = await getDoc(doc(db, 'nameClaims', claimId));
    if (!snap.exists()) return true;
    if (allowOwnerId && snap.data()?.ownerId === allowOwnerId) return true;
    return false;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

function buildUsernameBaseFromGoogle(fbUser: FirebaseUser): string {
  const source =
    (fbUser.displayName || '').trim() ||
    (fbUser.email || '').split('@')[0] ||
    `lerner_${fbUser.uid.slice(0, 6)}`;
  const ascii = source
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, '.')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 20);
  if (ascii.length >= 3 && ascii !== 'admin') return ascii;
  return `lerner.${fbUser.uid.slice(0, 6).toLowerCase()}`;
}

export async function loadCloudPlatformSettings(): Promise<PlatformSettings> {
  const path = 'settings/platform';
  try {
    const snap = await getDoc(doc(db, 'settings', 'platform'));
    if (!snap.exists()) return DEFAULT_CLOUD_SETTINGS;
    return sanitizeCloudSettings(snap.data(), DEFAULT_CLOUD_SETTINGS);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.GET, path);
    }
    return DEFAULT_CLOUD_SETTINGS;
  }
}

export async function loadCloudUserProfile(
  fbUser: FirebaseUser,
): Promise<{profile: UserProfile; raw: StoredCloudUser} | null> {
  const path = `users/${fbUser.uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', fbUser.uid));
    if (!snap.exists()) return null;
    const raw = snap.data() as StoredCloudUser;
    return {profile: toUserProfile(raw, fbUser), raw};
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureGoogleCloudProfile(
  fbUser: FirebaseUser,
  guestProgress?: LearningProgress,
): Promise<CloudAuthResult<{user: UserProfile; created: boolean}>> {
  try {
    const existing = await loadCloudUserProfile(fbUser);
    if (existing) {
      return {ok: true, user: existing.profile, created: false};
    }

    const isBootstrap = isBootstrappedAdminUser(fbUser);
    const settings = await loadCloudPlatformSettings();
    if (!isBootstrap && !settings.allowRegistration) {
      await signOut(auth);
      return {
        ok: false,
        error: 'Neue Selbst-Registrierungen sind derzeit vom Admin deaktiviert.',
      };
    }

    // Choose unique username (bootstrapped admin tries 'admin' first if unclaimed)
    let chosenUsername = '';
    let usernameClaimId = '';
    if (isBootstrap) {
      const adminClaim = await computeNameClaimId('admin');
      if (await isClaimAvailable(adminClaim, fbUser.uid)) {
        chosenUsername = 'admin';
        usernameClaimId = adminClaim;
      }
    }

    if (!chosenUsername) {
      const base = buildUsernameBaseFromGoogle(fbUser);
      for (let i = 0; i < 15; i++) {
        const suffix = i === 0 ? '' : `${i + 1}`;
        const candidate = `${base.slice(0, 24 - suffix.length)}${suffix}`;
        if (!USERNAME_REGEX.test(candidate)) continue;
        if (candidate.toLowerCase() === 'admin' && !isBootstrap) continue;
        const claimId = await computeNameClaimId(candidate);
        if (await isClaimAvailable(claimId, fbUser.uid)) {
          chosenUsername = candidate;
          usernameClaimId = claimId;
          break;
        }
      }
    }

    if (!chosenUsername) {
      const fallback = `user_${fbUser.uid.slice(0, 12).toLowerCase()}`;
      chosenUsername = fallback;
      usernameClaimId = await computeNameClaimId(fallback);
    }

    // Choose unique displayName
    const rawDisplayBase = sanitizeDisplayName(
      fbUser.displayName || chosenUsername,
      chosenUsername,
    );
    let chosenDisplay = chosenUsername;
    let displayNameClaimId = usernameClaimId;

    if (
      rawDisplayBase.toLowerCase() !== chosenUsername.toLowerCase() &&
      (rawDisplayBase.toLowerCase() !== 'admin' || chosenUsername.toLowerCase() === 'admin')
    ) {
      for (let i = 0; i < 10; i++) {
        const suffix = i === 0 ? '' : ` ${i + 1}`;
        const candidate = `${rawDisplayBase.slice(0, DISPLAY_NAME_MAX_LENGTH - suffix.length)}${suffix}`.trim();
        const claimId = await computeNameClaimId(candidate);
        if (claimId === usernameClaimId || (await isClaimAvailable(claimId, fbUser.uid))) {
          chosenDisplay = candidate;
          displayNameClaimId = claimId;
          break;
        }
      }
    }

    const cleanProgress = sanitizeCloudProgress(guestProgress, settings.defaultWeeklyGoal);
    const usernameLower = chosenUsername.toLowerCase();
    const displayNameLower = chosenDisplay.trim().toLowerCase();
    const role: UserRole = isBootstrap || usernameLower === 'admin' ? 'admin' : 'schueler';

    const batch = writeBatch(db);
    if (usernameClaimId === displayNameClaimId) {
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
      batch.set(doc(db, 'nameClaims', displayNameClaimId), {
        ownerId: fbUser.uid,
        kind: 'display',
        createdAt: serverTimestamp(),
      });
    }

    if (role === 'admin') {
      batch.set(doc(db, 'admins', fbUser.uid), {
        uid: fbUser.uid,
        grantedBy: fbUser.uid,
        createdAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'users', fbUser.uid), {
      uid: fbUser.uid,
      username: chosenUsername,
      usernameLower,
      usernameClaimId,
      displayName: chosenDisplay,
      displayNameLower,
      displayNameClaimId,
      role,
      authProvider: 'google',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      progress: cleanProgress,
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${fbUser.uid}`);
    }

    const loaded = await loadCloudUserProfile(fbUser);
    if (!loaded) {
      return {ok: false, error: 'Cloud-Profil konnte nicht geladen werden.'};
    }
    return {ok: true, user: loaded.profile, created: true};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function loginWithGoogleCloud(
  guestProgress?: LearningProgress,
): Promise<CloudAuthResult<{user: UserProfile; created: boolean}>> {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    return ensureGoogleCloudProfile(cred.user, guestProgress);
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function registerWithPasswordCloud(payload: {
  username: string;
  password: string;
  displayName?: string;
  initialProgress?: LearningProgress;
}): Promise<CloudAuthResult<{user: UserProfile}>> {
  const cleanUsername = payload.username.trim();
  if (!USERNAME_REGEX.test(cleanUsername)) {
    return {
      ok: false,
      error: 'Der Benutzername muss 3–24 Zeichen lang sein (Buchstaben, Zahlen, _, ., -).',
    };
  }
  if (payload.password.length < 8 || payload.password.length > 128) {
    return {ok: false, error: 'Das Passwort muss mindestens 8 Zeichen lang sein.'};
  }

  const usernameLower = cleanUsername.toLowerCase();
  const cleanDisplayName = sanitizeDisplayName(payload.displayName, cleanUsername);
  const displayNameLower = cleanDisplayName.trim().toLowerCase();

  if (usernameLower === 'admin' || displayNameLower === 'admin') {
    return {
      ok: false,
      error:
        'Der Name „admin“ ist geschützt. Melde dich als Admin zuerst mit Google an, um das Admin-Konto zu verwalten.',
    };
  }

  let settings = DEFAULT_CLOUD_SETTINGS;
  try {
    settings = await loadCloudPlatformSettings();
  } catch {
    settings = DEFAULT_CLOUD_SETTINGS;
  }

  if (!settings.allowRegistration) {
    return {
      ok: false,
      error: 'Neue Selbst-Registrierungen sind derzeit vom Admin deaktiviert.',
    };
  }

  let createdFbUser: FirebaseUser | null = null;
  try {
    const cred = await createUserWithEmailAndPassword(
      auth,
      toSyntheticEmail(usernameLower),
      payload.password,
    );
    createdFbUser = cred.user;

    const usernameClaimId = await computeNameClaimId(usernameLower);
    const displayNameClaimId = await computeNameClaimId(displayNameLower);

    if (!(await isClaimAvailable(usernameClaimId))) {
      await deleteUser(createdFbUser).catch(() => signOut(auth));
      return {
        ok: false,
        error: 'Dieser Benutzername ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
      };
    }

    if (displayNameClaimId !== usernameClaimId && !(await isClaimAvailable(displayNameClaimId))) {
      await deleteUser(createdFbUser).catch(() => signOut(auth));
      return {
        ok: false,
        error: 'Dieser Anzeigename ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
      };
    }

    const cleanProgress = sanitizeCloudProgress(
      payload.initialProgress,
      settings.defaultWeeklyGoal,
    );

    const batch = writeBatch(db);
    if (usernameClaimId === displayNameClaimId) {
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
      batch.set(doc(db, 'nameClaims', displayNameClaimId), {
        ownerId: createdFbUser.uid,
        kind: 'display',
        createdAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'users', createdFbUser.uid), {
      uid: createdFbUser.uid,
      username: cleanUsername,
      usernameLower,
      usernameClaimId,
      displayName: cleanDisplayName,
      displayNameLower,
      displayNameClaimId,
      role: 'schueler',
      authProvider: 'password',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      progress: cleanProgress,
    });

    try {
      await batch.commit();
    } catch (error) {
      await deleteUser(createdFbUser).catch(() => signOut(auth));
      handleFirestoreError(error, OperationType.CREATE, `users/${createdFbUser.uid}`);
    }

    const loaded = await loadCloudUserProfile(createdFbUser);
    if (!loaded) {
      return {ok: false, error: 'Cloud-Konto konnte nicht geladen werden.'};
    }
    return {ok: true, user: loaded.profile};
  } catch (error) {
    if (createdFbUser) {
      await deleteUser(createdFbUser).catch(() => signOut(auth));
    }
    return mapFirebaseAuthError(error);
  }
}

export async function loginWithPasswordCloud(payload: {
  username: string;
  password: string;
}): Promise<CloudAuthResult<{user: UserProfile}>> {
  const cleanUsername = payload.username.trim();
  if (!cleanUsername || !payload.password) {
    return {ok: false, error: 'Bitte gib Benutzername und Passwort ein.'};
  }
  const usernameLower = cleanUsername.toLowerCase();
  try {
    const cred = await signInWithEmailAndPassword(
      auth,
      toSyntheticEmail(usernameLower),
      payload.password,
    );
    const loaded = await loadCloudUserProfile(cred.user);
    if (!loaded) {
      await signOut(auth);
      return {ok: false, error: 'Dieses Konto wurde vom Admin entfernt oder existiert nicht mehr.'};
    }
    return {ok: true, user: loaded.profile};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function logoutCloud(): Promise<void> {
  await signOut(auth);
}

export async function saveCloudProgress(
  uid: string,
  nextProgress: LearningProgress,
): Promise<void> {
  const path = `users/${uid}`;
  const cleanProgress = sanitizeCloudProgress(nextProgress, nextProgress.weeklyGoal || 5);
  try {
    await updateDoc(doc(db, 'users', uid), {
      progress: cleanProgress,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudOwnProfile(
  fbUser: FirebaseUser,
  payload: {displayName?: string; weeklyGoal?: number},
): Promise<CloudAuthResult<{user: UserProfile}>> {
  const path = `users/${fbUser.uid}`;
  try {
    const current = await loadCloudUserProfile(fbUser);
    if (!current) {
      return {ok: false, error: 'Benutzerprofil nicht gefunden.'};
    }
    const {raw} = current;
    const batch = writeBatch(db);
    const updates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };

    if (payload.displayName !== undefined) {
      const nextDisplay = sanitizeDisplayName(payload.displayName, raw.username);
      const nextDisplayLower = nextDisplay.trim().toLowerCase();
      if (raw.usernameLower !== 'admin' && nextDisplayLower === 'admin') {
        return {ok: false, error: 'Der Name „admin“ ist für das Admin-Konto reserviert.'};
      }
      const nextClaimId = await computeNameClaimId(nextDisplayLower);
      if (nextClaimId !== raw.displayNameClaimId) {
        const available = await isClaimAvailable(nextClaimId, raw.uid);
        if (!available) {
          return {
            ok: false,
            error:
              'Dieser Anzeigename ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
          };
        }
        // Release old display claim
        if (raw.displayNameClaimId === raw.usernameClaimId) {
          batch.update(doc(db, 'nameClaims', raw.usernameClaimId), {kind: 'username'});
        } else {
          batch.delete(doc(db, 'nameClaims', raw.displayNameClaimId));
        }
        // Reserve new display claim
        if (nextClaimId === raw.usernameClaimId) {
          batch.update(doc(db, 'nameClaims', raw.usernameClaimId), {kind: 'both'});
        } else {
          batch.set(doc(db, 'nameClaims', nextClaimId), {
            ownerId: raw.uid,
            kind: 'display',
            createdAt: serverTimestamp(),
          });
        }
      }
      updates.displayName = nextDisplay;
      updates.displayNameLower = nextDisplayLower;
      updates.displayNameClaimId = nextClaimId;
    }

    if (payload.weeklyGoal !== undefined) {
      const nextProgress = sanitizeCloudProgress(
        {
          ...raw.progress,
          weeklyGoal: clampInt(payload.weeklyGoal, 1, 20, raw.progress.weeklyGoal || 5),
        },
        raw.progress.weeklyGoal || 5,
      );
      updates.progress = nextProgress;
    }

    batch.update(doc(db, 'users', raw.uid), updates);
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }

    const refreshed = await loadCloudUserProfile(fbUser);
    if (!refreshed) {
      return {ok: false, error: 'Aktualisiertes Profil konnte nicht geladen werden.'};
    }
    return {ok: true, user: refreshed.profile};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function changeCloudOwnPassword(
  currentPassword: string,
  newPassword: string,
): Promise<CloudAuthResult> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.email) {
    return {ok: false, error: 'Bitte melde dich zuerst an.'};
  }
  const hasPasswordProvider = fbUser.providerData.some((p) => p.providerId === 'password');
  if (!hasPasswordProvider) {
    return {
      ok: false,
      error: 'Du bist über Google angemeldet. Dein Passwort verwaltest du direkt in deinem Google-Konto.',
    };
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    return {ok: false, error: 'Das neue Passwort muss mindestens 8 Zeichen lang sein.'};
  }
  try {
    const credential = EmailAuthProvider.credential(fbUser.email, currentPassword);
    await reauthenticateWithCredential(fbUser, credential);
    await updatePassword(fbUser, newPassword);
    return {ok: true};
  } catch (error) {
    const code =
      error && typeof error === 'object' && 'code' in error
        ? String((error as {code: unknown}).code)
        : '';
    if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
      return {ok: false, error: 'Das aktuelle Passwort ist falsch.'};
    }
    return mapFirebaseAuthError(error);
  }
}

// === Admin Cloud Operations ===

export async function cloudAdminListUsers(): Promise<CloudAuthResult<{users: AdminUserDetail[]}>> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(500));
    const snap = await getDocs(q);
    const list = snap.docs
      .map((d) => toAdminUserDetail(d.data() as StoredCloudUser))
      .sort((a, b) => {
        if (a.username.toLowerCase() === 'admin') return -1;
        if (b.username.toLowerCase() === 'admin') return 1;
        return a.username.localeCompare(b.username, 'de');
      });
    return {ok: true, users: list};
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
    return mapFirebaseAuthError(error);
  }
}

export async function cloudAdminCreateUser(
  actorUid: string,
  actorUsername: string,
  payload: {username: string; password: string; displayName?: string; role: UserRole},
): Promise<CloudAuthResult<{account: AdminUserDetail}>> {
  const cleanUsername = payload.username.trim();
  if (!USERNAME_REGEX.test(cleanUsername)) {
    return {
      ok: false,
      error: 'Der Benutzername muss 3–24 Zeichen lang sein (Buchstaben, Zahlen, _, ., -).',
    };
  }
  if (payload.password.length < 8 || payload.password.length > 128) {
    return {ok: false, error: 'Das Passwort muss mindestens 8 Zeichen lang sein.'};
  }

  const usernameLower = cleanUsername.toLowerCase();
  const cleanDisplayName = sanitizeDisplayName(payload.displayName, cleanUsername);
  const displayNameLower = cleanDisplayName.trim().toLowerCase();
  const chosenRole: UserRole =
    usernameLower === 'admin' ? 'admin' : isValidRole(payload.role) ? payload.role : 'schueler';

  if (usernameLower !== 'admin' && displayNameLower === 'admin') {
    return {ok: false, error: 'Der Name „admin“ ist für das Admin-Konto reserviert.'};
  }

  let secondaryApp: ReturnType<typeof initializeApp> | null = null;
  try {
    const usernameClaimId = await computeNameClaimId(usernameLower);
    const displayNameClaimId = await computeNameClaimId(displayNameLower);

    if (!(await isClaimAvailable(usernameClaimId))) {
      return {
        ok: false,
        error: 'Dieser Benutzername ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
      };
    }
    if (displayNameClaimId !== usernameClaimId && !(await isClaimAvailable(displayNameClaimId))) {
      return {
        ok: false,
        error: 'Dieser Anzeigename ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
      };
    }

    const settings = await loadCloudPlatformSettings();

    // Use a secondary Firebase app so creating a new user never signs out the active Admin
    secondaryApp = initializeApp(firebaseProjectConfig, `admin-create-${Date.now()}`);
    const secondaryAuth = getAuth(secondaryApp);
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      toSyntheticEmail(usernameLower),
      payload.password,
    );
    const newUid = cred.user.uid;
    await signOut(secondaryAuth).catch(() => undefined);
    await deleteApp(secondaryApp).catch(() => undefined);
    secondaryApp = null;

    const cleanProgress = sanitizeCloudProgress(undefined, settings.defaultWeeklyGoal);
    const batch = writeBatch(db);

    if (usernameClaimId === displayNameClaimId) {
      batch.set(doc(db, 'nameClaims', usernameClaimId), {
        ownerId: newUid,
        kind: 'both',
        createdAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'nameClaims', usernameClaimId), {
        ownerId: newUid,
        kind: 'username',
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'nameClaims', displayNameClaimId), {
        ownerId: newUid,
        kind: 'display',
        createdAt: serverTimestamp(),
      });
    }

    if (chosenRole === 'admin') {
      batch.set(doc(db, 'admins', newUid), {
        uid: newUid,
        grantedBy: actorUid,
        createdAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'users', newUid), {
      uid: newUid,
      username: cleanUsername,
      usernameLower,
      usernameClaimId,
      displayName: cleanDisplayName,
      displayNameLower,
      displayNameClaimId,
      role: chosenRole,
      authProvider: 'password',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      progress: cleanProgress,
    });

    const auditId = createDocumentId('audit');
    batch.set(doc(db, 'auditLog', auditId), {
      actorUid,
      actorUsername: actorUsername.slice(0, 32),
      action: 'Konto erstellt',
      target: cleanUsername.slice(0, 32),
      details: `Neues Cloud-Konto @${cleanUsername} mit Rang ${chosenRole} angelegt.`.slice(0, 300),
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${newUid}`);
    }

    const createdSnap = await getDoc(doc(db, 'users', newUid));
    if (!createdSnap.exists()) {
      return {ok: false, error: 'Neu angelegtes Konto konnte nicht geladen werden.'};
    }
    return {ok: true, account: toAdminUserDetail(createdSnap.data() as StoredCloudUser)};
  } catch (error) {
    if (secondaryApp) {
      await deleteApp(secondaryApp).catch(() => undefined);
    }
    return mapFirebaseAuthError(error);
  }
}

export async function cloudAdminUpdateUser(
  actorUid: string,
  actorUsername: string,
  targetUid: string,
  payload: {displayName?: string; weeklyGoal?: number; role?: UserRole; resetProgress?: boolean},
): Promise<CloudAuthResult<{account: AdminUserDetail}>> {
  const path = `users/${targetUid}`;
  try {
    const snap = await getDoc(doc(db, 'users', targetUid));
    if (!snap.exists()) {
      return {ok: false, error: 'Zielkonto nicht gefunden.'};
    }
    const target = snap.data() as StoredCloudUser;
    const currentRole = resolveRole(target);
    const changes: string[] = [];
    const batch = writeBatch(db);
    const updates: Record<string, unknown> = {updatedAt: serverTimestamp()};

    if (payload.displayName !== undefined) {
      const nextDisplay = sanitizeDisplayName(payload.displayName, target.username);
      const nextDisplayLower = nextDisplay.trim().toLowerCase();
      if (target.usernameLower !== 'admin' && nextDisplayLower === 'admin') {
        return {ok: false, error: 'Der Name „admin“ ist für das Admin-Konto reserviert.'};
      }
      const nextClaimId = await computeNameClaimId(nextDisplayLower);
      if (nextClaimId !== target.displayNameClaimId) {
        const available = await isClaimAvailable(nextClaimId, target.uid);
        if (!available) {
          return {
            ok: false,
            error:
              'Dieser Anzeigename ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
          };
        }
        if (target.displayNameClaimId === target.usernameClaimId) {
          batch.update(doc(db, 'nameClaims', target.usernameClaimId), {kind: 'username'});
        } else {
          batch.delete(doc(db, 'nameClaims', target.displayNameClaimId));
        }
        if (nextClaimId === target.usernameClaimId) {
          batch.update(doc(db, 'nameClaims', target.usernameClaimId), {kind: 'both'});
        } else {
          batch.set(doc(db, 'nameClaims', nextClaimId), {
            ownerId: target.uid,
            kind: 'display',
            createdAt: serverTimestamp(),
          });
        }
      }
      if (nextDisplay !== target.displayName) {
        updates.displayName = nextDisplay;
        updates.displayNameLower = nextDisplayLower;
        updates.displayNameClaimId = nextClaimId;
        changes.push(`Name -> ${nextDisplay}`);
      }
    }

    let nextProgress = sanitizeCloudProgress(target.progress, target.progress?.weeklyGoal || 5);
    let progressChanged = false;

    if (payload.weeklyGoal !== undefined) {
      const nextGoal = clampInt(payload.weeklyGoal, 1, 20, nextProgress.weeklyGoal);
      if (nextGoal !== nextProgress.weeklyGoal) {
        nextProgress = {...nextProgress, weeklyGoal: nextGoal};
        progressChanged = true;
        changes.push(`Wochenziel -> ${nextGoal}`);
      }
    }

    if (payload.resetProgress === true) {
      nextProgress = sanitizeCloudProgress(undefined, nextProgress.weeklyGoal || 5);
      progressChanged = true;
      changes.push('Lernstand zurückgesetzt');
    }

    if (progressChanged) {
      updates.progress = nextProgress;
    }

    if (payload.role !== undefined) {
      if (!isValidRole(payload.role)) {
        return {ok: false, error: 'Ungültiger Rang. Erlaubt sind Admin, Lehrer oder Schüler.'};
      }
      if (target.usernameLower === 'admin' && payload.role !== 'admin') {
        return {ok: false, error: 'Das Konto „admin“ behält immer Adminrechte.'};
      }
      if (target.uid === actorUid && payload.role !== 'admin') {
        return {ok: false, error: 'Du kannst dir deine eigenen Adminrechte hier nicht entziehen.'};
      }
      if (currentRole !== payload.role) {
        updates.role = payload.role;
        changes.push(`Rang -> ${payload.role}`);
        if (payload.role === 'admin') {
          batch.set(doc(db, 'admins', target.uid), {
            uid: target.uid,
            grantedBy: actorUid,
            createdAt: serverTimestamp(),
          });
        } else if (currentRole === 'admin') {
          batch.delete(doc(db, 'admins', target.uid));
        }
      }
    }

    if (changes.length > 0) {
      batch.update(doc(db, 'users', target.uid), updates);
      const auditId = createDocumentId('audit');
      batch.set(doc(db, 'auditLog', auditId), {
        actorUid,
        actorUsername: actorUsername.slice(0, 32),
        action: payload.resetProgress
          ? 'Fortschritt zurückgesetzt'
          : payload.role !== undefined && changes.length === 1
            ? 'Rang geändert'
            : 'Konto bearbeitet',
        target: target.username.slice(0, 32),
        details: `@${target.username}: ${changes.join(', ')}`.slice(0, 300),
        createdAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }

    const updatedSnap = await getDoc(doc(db, 'users', target.uid));
    if (!updatedSnap.exists()) {
      return {ok: false, error: 'Aktualisiertes Konto nicht gefunden.'};
    }
    return {ok: true, account: toAdminUserDetail(updatedSnap.data() as StoredCloudUser)};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudAdminDeleteUser(
  actorUid: string,
  actorUsername: string,
  targetUid: string,
): Promise<CloudAuthResult> {
  const path = `users/${targetUid}`;
  try {
    if (targetUid === actorUid) {
      return {ok: false, error: 'Du kannst dein eigenes angemeldetes Konto nicht löschen.'};
    }
    const snap = await getDoc(doc(db, 'users', targetUid));
    if (!snap.exists()) {
      return {ok: false, error: 'Zielkonto nicht gefunden.'};
    }
    const target = snap.data() as StoredCloudUser;
    if (target.usernameLower === 'admin') {
      return {ok: false, error: 'Das Hauptkonto „admin“ kann nicht gelöscht werden.'};
    }

    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', target.uid));
    if (target.usernameClaimId) {
      batch.delete(doc(db, 'nameClaims', target.usernameClaimId));
    }
    if (target.displayNameClaimId && target.displayNameClaimId !== target.usernameClaimId) {
      batch.delete(doc(db, 'nameClaims', target.displayNameClaimId));
    }
    if (resolveRole(target) === 'admin') {
      batch.delete(doc(db, 'admins', target.uid));
    }

    const auditId = createDocumentId('audit');
    batch.set(doc(db, 'auditLog', auditId), {
      actorUid,
      actorUsername: actorUsername.slice(0, 32),
      action: 'Konto gelöscht',
      target: target.username.slice(0, 32),
      details: `Cloud-Konto @${target.username} (${target.displayName}) wurde entfernt.`.slice(
        0,
        300,
      ),
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }

    return {ok: true};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudAdminUpdateSettings(
  actorUid: string,
  actorUsername: string,
  nextPartial: Partial<PlatformSettings>,
): Promise<CloudAuthResult<{settings: PlatformSettings}>> {
  const path = 'settings/platform';
  try {
    const current = await loadCloudPlatformSettings();
    const next = sanitizeCloudSettings(nextPartial, current);

    const batch = writeBatch(db);
    batch.set(doc(db, 'settings', 'platform'), {
      allowRegistration: next.allowRegistration,
      defaultWeeklyGoal: next.defaultWeeklyGoal,
      showGuestNotice: next.showGuestNotice,
      announcement: next.announcement,
      updatedAt: serverTimestamp(),
    });

    const auditId = createDocumentId('audit');
    batch.set(doc(db, 'auditLog', auditId), {
      actorUid,
      actorUsername: actorUsername.slice(0, 32),
      action: 'Einstellungen gespeichert',
      details: `Registrierung: ${next.allowRegistration ? 'offen' : 'gesperrt'}, Standard-Ziel: ${next.defaultWeeklyGoal}, Hinweisbanner: ${next.announcement.enabled ? 'aktiv' : 'aus'}.`.slice(
        0,
        300,
      ),
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }

    return {ok: true, settings: next};
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}

export async function cloudAdminListAuditLog(): Promise<
  CloudAuthResult<{entries: AdminAuditEntry[]}>
> {
  const path = 'auditLog';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    const entries: AdminAuditEntry[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        timestamp: timestampToIso(data.createdAt),
        actorUsername: typeof data.actorUsername === 'string' ? data.actorUsername : 'admin',
        action: typeof data.action === 'string' ? data.action : '',
        ...(typeof data.target === 'string' ? {target: data.target} : {}),
        details: typeof data.details === 'string' ? data.details : '',
      };
    });
    return {ok: true, entries};
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
    return mapFirebaseAuthError(error);
  }
}

export async function cloudAdminClearAuditLog(
  actorUid: string,
  actorUsername: string,
): Promise<CloudAuthResult<{entries: AdminAuditEntry[]}>> {
  const path = 'auditLog';
  try {
    const q = query(collection(db, path), limit(250));
    const snap = await getDocs(q);
    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
    const auditId = createDocumentId('audit');
    batch.set(doc(db, 'auditLog', auditId), {
      actorUid,
      actorUsername: actorUsername.slice(0, 32),
      action: 'Protokoll geleert',
      details: 'Ältere Einträge wurden gelöscht.',
      createdAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
    return cloudAdminListAuditLog();
  } catch (error) {
    return mapFirebaseAuthError(error);
  }
}
