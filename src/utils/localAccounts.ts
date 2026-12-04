import {computeStreakStatus, sanitizeDateKeys} from './streak';
import type {
  AccountSummary,
  AdminAuditEntry,
  AdminUserDetail,
  LearningProgress,
  PlatformSettings,
  UserProfile,
  UserRole,
} from '../types/math';

const LOCAL_ACCOUNTS_KEY = 'mathewerkstatt-local-accounts-v1';
const LOCAL_ACTIVE_USER_KEY = 'mathewerkstatt-local-active-user-v1';
const LOCAL_SETTINGS_KEY = 'mathewerkstatt-local-settings-v1';
const LOCAL_AUDIT_KEY = 'mathewerkstatt-local-audit-v1';
const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,24}$/;

function defaultLocalSettings(): PlatformSettings {
  return {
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
}

function sanitizeLocalSettings(raw: unknown, current: PlatformSettings): PlatformSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return current;
  const input = raw as Record<string, unknown>;
  const allowRegistration =
    typeof input.allowRegistration === 'boolean'
      ? input.allowRegistration
      : current.allowRegistration;
  const defaultWeeklyGoal =
    typeof input.defaultWeeklyGoal === 'number' && Number.isFinite(input.defaultWeeklyGoal)
      ? Math.min(20, Math.max(1, Math.trunc(input.defaultWeeklyGoal)))
      : current.defaultWeeklyGoal;
  const showGuestNotice =
    typeof input.showGuestNotice === 'boolean' ? input.showGuestNotice : current.showGuestNotice;
  let announcement = current.announcement;
  if (input.announcement && typeof input.announcement === 'object' && !Array.isArray(input.announcement)) {
    const a = input.announcement as Record<string, unknown>;
    const tone =
      a.tone === 'info' || a.tone === 'hint' || a.tone === 'important'
        ? a.tone
        : current.announcement.tone;
    const title =
      typeof a.title === 'string'
        ? a.title.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 80)
        : current.announcement.title;
    const message =
      typeof a.message === 'string'
        ? a.message.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 280)
        : current.announcement.message;
    const enabled = typeof a.enabled === 'boolean' ? a.enabled : current.announcement.enabled;
    announcement = {
      enabled: Boolean(enabled && (title || message)),
      tone,
      title,
      message,
      updatedAt: new Date().toISOString(),
    };
  }
  return {allowRegistration, defaultWeeklyGoal, showGuestNotice, announcement};
}

export function getLocalPlatformSettings(): PlatformSettings {
  try {
    const raw = localStorage.getItem(LOCAL_SETTINGS_KEY);
    if (!raw) return defaultLocalSettings();
    return sanitizeLocalSettings(JSON.parse(raw), defaultLocalSettings());
  } catch {
    return defaultLocalSettings();
  }
}

function appendLocalAudit(
  actorUsername: string,
  action: string,
  details: string,
  target?: string,
): void {
  try {
    const raw = localStorage.getItem(LOCAL_AUDIT_KEY);
    const parsed = raw ? (JSON.parse(raw) as AdminAuditEntry[]) : [];
    const list = Array.isArray(parsed) ? parsed : [];
    const entry: AdminAuditEntry = {
      id: globalThis.crypto?.randomUUID
        ? globalThis.crypto.randomUUID()
        : `audit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      actorUsername,
      action,
      ...(target ? {target} : {}),
      details,
    };
    localStorage.setItem(LOCAL_AUDIT_KEY, JSON.stringify([entry, ...list].slice(0, 200)));
  } catch {
    // Ignore storage errors
  }
}

interface StoredLocalAccount {
  id: string;
  username: string;
  usernameLower: string;
  displayName: string;
  role?: UserRole;
  passwordHash: string;
  createdAt: string;
  progress: LearningProgress;
}

function isValidRole(raw: unknown): raw is UserRole {
  return raw === 'admin' || raw === 'lehrer' || raw === 'schueler';
}

function resolveLocalUserRole(account: Pick<StoredLocalAccount, 'usernameLower' | 'role'>): UserRole {
  if (account.usernameLower === 'admin') {
    return 'admin';
  }
  return isValidRole(account.role) ? account.role : 'schueler';
}

function hasLocalNameConflict(
  accounts: StoredLocalAccount[],
  candidateLower: string,
  excludeUserId?: string,
): boolean {
  return accounts.some((a) => {
    if (excludeUserId && a.id === excludeUserId) return false;
    const displayLower = (a.displayName || a.username).trim().toLowerCase();
    return a.usernameLower === candidateLower || displayLower === candidateLower;
  });
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(Math.floor(hex.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function hashLocalPassword(password: string, existingSaltHex?: string): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Browser-Verschlüsselung ist in diesem Kontext nicht verfügbar.');
  }
  const saltBytes = existingSaltHex
    ? hexToBytes(existingSaltHex)
    : globalThis.crypto.getRandomValues(new Uint8Array(16));
  const saltHex = existingSaltHex || bytesToHex(saltBytes);
  const enc = new TextEncoder().encode(password);
  const keyMaterial = await globalThis.crypto.subtle.importKey('raw', enc, 'PBKDF2', false, [
    'deriveBits',
  ]);
  const derived = await globalThis.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes as BufferSource,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return `${saltHex}:${bytesToHex(new Uint8Array(derived))}`;
}

async function verifyLocalPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [saltHex, expectedHex] = parts;
  const candidate = await hashLocalPassword(password, saltHex);
  const candidateHex = candidate.split(':')[1] || '';
  if (candidateHex.length !== expectedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < expectedHex.length; i++) {
    diff |= candidateHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
  }
  return diff === 0;
}

function readLocalAccounts(): StoredLocalAccount[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredLocalAccount[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalAccounts(accounts: StoredLocalAccount[]): void {
  try {
    localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors
  }
}

function toPublicLocalUser(account: StoredLocalAccount): UserProfile {
  const activeDates = sanitizeDateKeys(account.progress.activeDates || []);
  const streakDays = computeStreakStatus(activeDates).streakDays;
  return {
    id: account.id,
    username: account.username,
    displayName: account.displayName,
    role: resolveLocalUserRole(account),
    createdAt: account.createdAt,
    progress: {
      ...account.progress,
      activeDates,
      streakDays,
    },
  };
}

function toLocalAdminUserDetail(account: StoredLocalAccount): AdminUserDetail {
  const activeDates = sanitizeDateKeys(account.progress.activeDates || []);
  const streakDays = computeStreakStatus(activeDates).streakDays;
  return {
    id: account.id,
    username: account.username,
    displayName: account.displayName,
    role: resolveLocalUserRole(account),
    createdAt: account.createdAt,
    solved: account.progress.solved || 0,
    points: account.progress.points || 0,
    weeklyGoal: account.progress.weeklyGoal || 5,
    streakDays,
    activeDatesCount: activeDates.length,
    bookmarksCount: (account.progress.bookmarks || []).length,
    mistakesCount: (account.progress.mistakeLog || []).length,
    lastTopic: account.progress.lastTopic,
    topicProgress: account.progress.topicProgress || {},
    mistakeLog: account.progress.mistakeLog || [],
  };
}

function toLocalAccountSummary(account: StoredLocalAccount): AccountSummary {
  return {
    id: account.id,
    username: account.username,
    displayName: account.displayName,
    role: resolveLocalUserRole(account),
    createdAt: account.createdAt,
    solved: account.progress.solved || 0,
    points: account.progress.points || 0,
  };
}

export function restoreLocalSession(): UserProfile | null {
  try {
    const activeId = localStorage.getItem(LOCAL_ACTIVE_USER_KEY);
    if (!activeId) return null;
    const match = readLocalAccounts().find((a) => a.id === activeId);
    return match ? toPublicLocalUser(match) : null;
  } catch {
    return null;
  }
}

export function logoutLocalSession(): void {
  try {
    localStorage.removeItem(LOCAL_ACTIVE_USER_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function registerLocalAccount(payload: {
  username: string;
  password: string;
  displayName?: string;
  initialProgress?: LearningProgress;
}): Promise<{ok: true; user: UserProfile} | {ok: false; error: string}> {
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

  const accounts = readLocalAccounts();
  const usernameLower = cleanUsername.toLowerCase();
  const settings = getLocalPlatformSettings();
  const hasAdmin = accounts.some((a) => a.usernameLower === 'admin');
  if (!settings.allowRegistration && !(usernameLower === 'admin' && !hasAdmin)) {
    return {
      ok: false,
      error: 'Neue Selbst-Registrierungen sind derzeit vom Admin deaktiviert.',
    };
  }
  const cleanDisplayName =
    (payload.displayName || '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 32) ||
    cleanUsername;
  const displayLower = cleanDisplayName.toLowerCase();

  if (usernameLower !== 'admin' && displayLower === 'admin') {
    return {ok: false, error: 'Der Name „admin“ ist für das Admin-Konto reserviert.'};
  }
  if (hasLocalNameConflict(accounts, usernameLower)) {
    return {
      ok: false,
      error: 'Dieser Benutzername ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
    };
  }
  if (hasLocalNameConflict(accounts, displayLower)) {
    return {
      ok: false,
      error: 'Dieser Anzeigename ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
    };
  }

  const passwordHash = await hashLocalPassword(payload.password);
  const seed = payload.initialProgress;
  const activeDates = sanitizeDateKeys(seed?.activeDates || []);
  const account: StoredLocalAccount = {
    id: globalThis.crypto?.randomUUID
      ? globalThis.crypto.randomUUID()
      : `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    username: cleanUsername,
    usernameLower,
    displayName: cleanDisplayName,
    role: usernameLower === 'admin' ? 'admin' : 'schueler',
    passwordHash,
    createdAt: new Date().toISOString(),
    progress: seed
      ? {
          ...seed,
          weeklyGoal: seed.weeklyGoal || settings.defaultWeeklyGoal,
          activeDates,
          streakDays: computeStreakStatus(activeDates).streakDays,
        }
      : {
          solved: 0,
          points: 0,
          weeklyGoal: settings.defaultWeeklyGoal,
          streakDays: 0,
          activeDates: [],
          bookmarks: [],
          topicProgress: {},
          mistakeLog: [],
        },
  };

  accounts.push(account);
  writeLocalAccounts(accounts);
  try {
    localStorage.setItem(LOCAL_ACTIVE_USER_KEY, account.id);
  } catch {
    // Ignore storage errors
  }
  return {ok: true, user: toPublicLocalUser(account)};
}

export async function loginLocalAccount(payload: {
  username: string;
  password: string;
}): Promise<{ok: true; user: UserProfile} | {ok: false; error: string}> {
  const usernameLower = payload.username.trim().toLowerCase();
  const accounts = readLocalAccounts();
  const account = accounts.find((a) => a.usernameLower === usernameLower);
  if (!account) {
    return {ok: false, error: 'Benutzername oder Passwort ist falsch.'};
  }
  const valid = await verifyLocalPassword(payload.password, account.passwordHash);
  if (!valid) {
    return {ok: false, error: 'Benutzername oder Passwort ist falsch.'};
  }
  try {
    localStorage.setItem(LOCAL_ACTIVE_USER_KEY, account.id);
  } catch {
    // Ignore storage errors
  }
  return {ok: true, user: toPublicLocalUser(account)};
}

export function updateLocalAccountProfile(
  userId: string,
  payload: {displayName?: string; weeklyGoal?: number},
): {ok: true; user: UserProfile} | {ok: false; error: string} {
  const accounts = readLocalAccounts();
  const idx = accounts.findIndex((a) => a.id === userId);
  if (idx === -1) {
    return {ok: false, error: 'Benutzerprofil nicht gefunden.'};
  }
  const target = accounts[idx];
  if (payload.displayName !== undefined) {
    const cleaned = payload.displayName.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 32);
    const nextDisplay = cleaned || target.username;
    const nextDisplayLower = nextDisplay.toLowerCase();
    if (target.usernameLower !== 'admin' && nextDisplayLower === 'admin') {
      return {ok: false, error: 'Der Name „admin“ ist für das Admin-Konto reserviert.'};
    }
    if (hasLocalNameConflict(accounts, nextDisplayLower, target.id)) {
      return {
        ok: false,
        error: 'Dieser Anzeigename ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
      };
    }
    target.displayName = nextDisplay;
  }
  if (payload.weeklyGoal !== undefined && Number.isFinite(payload.weeklyGoal)) {
    target.progress.weeklyGoal = Math.min(20, Math.max(1, Math.trunc(payload.weeklyGoal)));
  }
  accounts[idx] = target;
  writeLocalAccounts(accounts);
  return {ok: true, user: toPublicLocalUser(target)};
}

export function saveLocalAccountProgress(userId: string, nextProgress: LearningProgress): void {
  const accounts = readLocalAccounts();
  const idx = accounts.findIndex((a) => a.id === userId);
  if (idx === -1) return;
  const activeDates = sanitizeDateKeys(nextProgress.activeDates || []);
  accounts[idx].progress = {
    ...nextProgress,
    activeDates,
    streakDays: computeStreakStatus(activeDates).streakDays,
  };
  writeLocalAccounts(accounts);
}

export async function changeLocalAccountPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ok: true} | {ok: false; error: string}> {
  if (newPassword.length < 8 || newPassword.length > 128) {
    return {ok: false, error: 'Das neue Passwort muss mindestens 8 Zeichen lang sein.'};
  }
  const accounts = readLocalAccounts();
  const idx = accounts.findIndex((a) => a.id === userId);
  if (idx === -1) {
    return {ok: false, error: 'Benutzerprofil nicht gefunden.'};
  }
  const ok = await verifyLocalPassword(currentPassword, accounts[idx].passwordHash);
  if (!ok) {
    return {ok: false, error: 'Das aktuelle Passwort ist falsch.'};
  }
  accounts[idx].passwordHash = await hashLocalPassword(newPassword);
  writeLocalAccounts(accounts);
  return {ok: true};
}

export function listLocalAccounts(
  actingUserId: string,
): {ok: true; users: AccountSummary[]} | {ok: false; error: string} {
  const accounts = readLocalAccounts();
  const actor = accounts.find((a) => a.id === actingUserId);
  if (!actor || resolveLocalUserRole(actor) !== 'admin') {
    return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen die Kontoliste einsehen.'};
  }
  const summaries = accounts
    .map(toLocalAccountSummary)
    .sort((a, b) => {
      if (a.username.toLowerCase() === 'admin') return -1;
      if (b.username.toLowerCase() === 'admin') return 1;
      return a.username.localeCompare(b.username, 'de');
    });
  return {ok: true, users: summaries};
}

export function setLocalAccountRole(
  actingUserId: string,
  targetUserId: string,
  nextRole: UserRole,
): {ok: true; account: AccountSummary} | {ok: false; error: string} {
  if (!isValidRole(nextRole)) {
    return {ok: false, error: 'Ungültiger Rang. Erlaubt sind Admin, Lehrer oder Schüler.'};
  }
  const accounts = readLocalAccounts();
  const actor = accounts.find((a) => a.id === actingUserId);
  if (!actor || resolveLocalUserRole(actor) !== 'admin') {
    return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen Ränge ändern.'};
  }
  const idx = accounts.findIndex((a) => a.id === targetUserId);
  if (idx === -1) {
    return {ok: false, error: 'Zielkonto nicht gefunden.'};
  }
  const target = accounts[idx];
  if (target.usernameLower === 'admin' && nextRole !== 'admin') {
    return {ok: false, error: 'Das Konto „admin“ behält immer Adminrechte.'};
  }
  if (target.id === actor.id && nextRole !== 'admin') {
    const otherAdmins = accounts.filter(
      (a) => a.id !== target.id && resolveLocalUserRole(a) === 'admin',
    );
    if (otherAdmins.length === 0) {
      return {ok: false, error: 'Mindestens ein Admin-Konto muss bestehen bleiben.'};
    }
  }
  const oldRole = resolveLocalUserRole(target);
  target.role = nextRole;
  accounts[idx] = target;
  writeLocalAccounts(accounts);
  if (oldRole !== nextRole) {
    appendLocalAudit(
      actor.username,
      'Rang geändert',
      `Rang von @${target.username} von ${oldRole} auf ${nextRole} gesetzt.`,
      target.username,
    );
  }
  return {ok: true, account: toLocalAccountSummary(target)};
}

export function listLocalAdminUsers(
  actingUserId: string,
): {ok: true; users: AdminUserDetail[]} | {ok: false; error: string} {
  const accounts = readLocalAccounts();
  const actor = accounts.find((a) => a.id === actingUserId);
  if (!actor || resolveLocalUserRole(actor) !== 'admin') {
    return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen die Kontoliste einsehen.'};
  }
  const users = accounts
    .map(toLocalAdminUserDetail)
    .sort((a, b) => {
      if (a.username.toLowerCase() === 'admin') return -1;
      if (b.username.toLowerCase() === 'admin') return 1;
      return a.username.localeCompare(b.username, 'de');
    });
  return {ok: true, users};
}

export async function createLocalAdminUser(
  actingUserId: string,
  payload: {username: string; password: string; displayName?: string; role: UserRole},
): Promise<{ok: true; account: AdminUserDetail} | {ok: false; error: string}> {
  const accounts = readLocalAccounts();
  const actor = accounts.find((a) => a.id === actingUserId);
  if (!actor || resolveLocalUserRole(actor) !== 'admin') {
    return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen Konten anlegen.'};
  }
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
  const cleanDisplayName =
    (payload.displayName || '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 32) ||
    cleanUsername;
  const displayLower = cleanDisplayName.toLowerCase();
  if (usernameLower !== 'admin' && displayLower === 'admin') {
    return {ok: false, error: 'Der Name „admin“ ist für das Admin-Konto reserviert.'};
  }
  if (hasLocalNameConflict(accounts, usernameLower)) {
    return {
      ok: false,
      error: 'Dieser Benutzername ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
    };
  }
  if (hasLocalNameConflict(accounts, displayLower)) {
    return {
      ok: false,
      error: 'Dieser Anzeigename ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
    };
  }
  const chosenRole: UserRole =
    usernameLower === 'admin' ? 'admin' : isValidRole(payload.role) ? payload.role : 'schueler';
  const settings = getLocalPlatformSettings();
  const passwordHash = await hashLocalPassword(payload.password);
  const account: StoredLocalAccount = {
    id: globalThis.crypto?.randomUUID
      ? globalThis.crypto.randomUUID()
      : `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    username: cleanUsername,
    usernameLower,
    displayName: cleanDisplayName,
    role: chosenRole,
    passwordHash,
    createdAt: new Date().toISOString(),
    progress: {
      solved: 0,
      points: 0,
      weeklyGoal: settings.defaultWeeklyGoal,
      streakDays: 0,
      activeDates: [],
      bookmarks: [],
      topicProgress: {},
      mistakeLog: [],
    },
  };
  accounts.push(account);
  writeLocalAccounts(accounts);
  appendLocalAudit(
    actor.username,
    'Konto erstellt',
    `Neues Konto @${account.username} mit Rang ${chosenRole} angelegt.`,
    account.username,
  );
  return {ok: true, account: toLocalAdminUserDetail(account)};
}

export function updateLocalAdminUser(
  actingUserId: string,
  targetUserId: string,
  payload: {displayName?: string; weeklyGoal?: number; role?: UserRole; resetProgress?: boolean},
): {ok: true; account: AdminUserDetail} | {ok: false; error: string} {
  const accounts = readLocalAccounts();
  const actor = accounts.find((a) => a.id === actingUserId);
  if (!actor || resolveLocalUserRole(actor) !== 'admin') {
    return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen Konten bearbeiten.'};
  }
  const idx = accounts.findIndex((a) => a.id === targetUserId);
  if (idx === -1) {
    return {ok: false, error: 'Zielkonto nicht gefunden.'};
  }
  const target = accounts[idx];
  const changes: string[] = [];

  if (payload.displayName !== undefined) {
    const cleaned = payload.displayName.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 32);
    const nextDisplay = cleaned || target.username;
    const nextDisplayLower = nextDisplay.toLowerCase();
    if (target.usernameLower !== 'admin' && nextDisplayLower === 'admin') {
      return {ok: false, error: 'Der Name „admin“ ist für das Admin-Konto reserviert.'};
    }
    if (hasLocalNameConflict(accounts, nextDisplayLower, target.id)) {
      return {
        ok: false,
        error: 'Dieser Anzeigename ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
      };
    }
    if (nextDisplay !== target.displayName) {
      target.displayName = nextDisplay;
      changes.push(`Name -> ${nextDisplay}`);
    }
  }

  if (payload.weeklyGoal !== undefined && Number.isFinite(payload.weeklyGoal)) {
    const nextGoal = Math.min(20, Math.max(1, Math.trunc(payload.weeklyGoal)));
    if (nextGoal !== target.progress.weeklyGoal) {
      target.progress.weeklyGoal = nextGoal;
      changes.push(`Wochenziel -> ${nextGoal}`);
    }
  }

  if (payload.role !== undefined) {
    if (!isValidRole(payload.role)) {
      return {ok: false, error: 'Ungültiger Rang.'};
    }
    if (target.usernameLower === 'admin' && payload.role !== 'admin') {
      return {ok: false, error: 'Das Konto „admin“ behält immer Adminrechte.'};
    }
    if (target.id === actor.id && payload.role !== 'admin') {
      const otherAdmins = accounts.filter(
        (a) => a.id !== target.id && resolveLocalUserRole(a) === 'admin',
      );
      if (otherAdmins.length === 0) {
        return {ok: false, error: 'Mindestens ein Admin-Konto muss bestehen bleiben.'};
      }
    }
    if (resolveLocalUserRole(target) !== payload.role) {
      target.role = payload.role;
      changes.push(`Rang -> ${payload.role}`);
    }
  }

  if (payload.resetProgress === true) {
    target.progress = {
      solved: 0,
      points: 0,
      weeklyGoal: target.progress.weeklyGoal || 5,
      streakDays: 0,
      activeDates: [],
      bookmarks: [],
      topicProgress: {},
      mistakeLog: [],
    };
    changes.push('Lernstand zurückgesetzt');
  }

  accounts[idx] = target;
  writeLocalAccounts(accounts);
  if (changes.length > 0) {
    appendLocalAudit(
      actor.username,
      payload.resetProgress ? 'Fortschritt zurückgesetzt' : 'Konto bearbeitet',
      `@${target.username}: ${changes.join(', ')}`,
      target.username,
    );
  }
  return {ok: true, account: toLocalAdminUserDetail(target)};
}

export async function resetLocalAdminPassword(
  actingUserId: string,
  targetUserId: string,
  newPassword: string,
): Promise<{ok: true} | {ok: false; error: string}> {
  if (newPassword.length < 8 || newPassword.length > 128) {
    return {ok: false, error: 'Das neue Passwort muss mindestens 8 Zeichen lang sein.'};
  }
  const accounts = readLocalAccounts();
  const actor = accounts.find((a) => a.id === actingUserId);
  if (!actor || resolveLocalUserRole(actor) !== 'admin') {
    return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen Passwörter zurücksetzen.'};
  }
  const idx = accounts.findIndex((a) => a.id === targetUserId);
  if (idx === -1) {
    return {ok: false, error: 'Zielkonto nicht gefunden.'};
  }
  accounts[idx].passwordHash = await hashLocalPassword(newPassword);
  writeLocalAccounts(accounts);
  appendLocalAudit(
    actor.username,
    'Passwort zurückgesetzt',
    `Admin-Passwort-Reset für @${accounts[idx].username}.`,
    accounts[idx].username,
  );
  return {ok: true};
}

export function deleteLocalAdminUser(
  actingUserId: string,
  targetUserId: string,
): {ok: true} | {ok: false; error: string} {
  const accounts = readLocalAccounts();
  const actor = accounts.find((a) => a.id === actingUserId);
  if (!actor || resolveLocalUserRole(actor) !== 'admin') {
    return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen Konten löschen.'};
  }
  const idx = accounts.findIndex((a) => a.id === targetUserId);
  if (idx === -1) {
    return {ok: false, error: 'Zielkonto nicht gefunden.'};
  }
  const target = accounts[idx];
  if (target.usernameLower === 'admin') {
    return {ok: false, error: 'Das Hauptkonto „admin“ kann nicht gelöscht werden.'};
  }
  if (target.id === actor.id) {
    return {ok: false, error: 'Du kannst dein eigenes angemeldetes Konto nicht löschen.'};
  }
  accounts.splice(idx, 1);
  writeLocalAccounts(accounts);
  appendLocalAudit(
    actor.username,
    'Konto gelöscht',
    `Konto @${target.username} (${target.displayName}) wurde entfernt.`,
    target.username,
  );
  return {ok: true};
}

export function updateLocalPlatformSettings(
  actingUserId: string,
  nextPartial: Partial<PlatformSettings>,
): {ok: true; settings: PlatformSettings} | {ok: false; error: string} {
  const accounts = readLocalAccounts();
  const actor = accounts.find((a) => a.id === actingUserId);
  if (!actor || resolveLocalUserRole(actor) !== 'admin') {
    return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen Einstellungen ändern.'};
  }
  const current = getLocalPlatformSettings();
  const next = sanitizeLocalSettings(nextPartial, current);
  try {
    localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  appendLocalAudit(
    actor.username,
    'Einstellungen gespeichert',
    `Registrierung: ${next.allowRegistration ? 'offen' : 'gesperrt'}, Standard-Ziel: ${next.defaultWeeklyGoal}, Hinweisbanner: ${next.announcement.enabled ? 'aktiv' : 'aus'}.`,
  );
  return {ok: true, settings: next};
}

export function listLocalAuditLog(
  actingUserId: string,
): {ok: true; entries: AdminAuditEntry[]} | {ok: false; error: string} {
  const accounts = readLocalAccounts();
  const actor = accounts.find((a) => a.id === actingUserId);
  if (!actor || resolveLocalUserRole(actor) !== 'admin') {
    return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen das Protokoll einsehen.'};
  }
  try {
    const raw = localStorage.getItem(LOCAL_AUDIT_KEY);
    const parsed = raw ? (JSON.parse(raw) as AdminAuditEntry[]) : [];
    return {ok: true, entries: Array.isArray(parsed) ? parsed : []};
  } catch {
    return {ok: true, entries: []};
  }
}

export function clearLocalAuditLog(
  actingUserId: string,
): {ok: true; entries: AdminAuditEntry[]} | {ok: false; error: string} {
  const accounts = readLocalAccounts();
  const actor = accounts.find((a) => a.id === actingUserId);
  if (!actor || resolveLocalUserRole(actor) !== 'admin') {
    return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen das Protokoll leeren.'};
  }
  try {
    localStorage.setItem(LOCAL_AUDIT_KEY, JSON.stringify([]));
  } catch {
    // Ignore
  }
  appendLocalAudit(actor.username, 'Protokoll geleert', 'Ältere Einträge wurden gelöscht.');
  return listLocalAuditLog(actingUserId);
}
