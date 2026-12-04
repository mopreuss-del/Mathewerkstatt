import {computeStreakStatus, sanitizeDateKeys} from './streak';
import type {LearningProgress, UserProfile} from '../types/math';

const LOCAL_ACCOUNTS_KEY = 'mathewerkstatt-local-accounts-v1';
const LOCAL_ACTIVE_USER_KEY = 'mathewerkstatt-local-active-user-v1';
const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,24}$/;

interface StoredLocalAccount {
  id: string;
  username: string;
  usernameLower: string;
  displayName: string;
  passwordHash: string;
  createdAt: string;
  progress: LearningProgress;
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
    createdAt: account.createdAt,
    progress: {
      ...account.progress,
      activeDates,
      streakDays,
    },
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
  initialProgress: LearningProgress;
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
  if (accounts.some((a) => a.usernameLower === usernameLower)) {
    return {ok: false, error: 'Dieser Benutzername ist in diesem Browser bereits vergeben.'};
  }

  const cleanDisplayName =
    (payload.displayName || '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 32) ||
    cleanUsername;

  const passwordHash = await hashLocalPassword(payload.password);
  const activeDates = sanitizeDateKeys(payload.initialProgress.activeDates || []);
  const account: StoredLocalAccount = {
    id: globalThis.crypto?.randomUUID
      ? globalThis.crypto.randomUUID()
      : `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    username: cleanUsername,
    usernameLower,
    displayName: cleanDisplayName,
    passwordHash,
    createdAt: new Date().toISOString(),
    progress: {
      ...payload.initialProgress,
      activeDates,
      streakDays: computeStreakStatus(activeDates).streakDays,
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
    if (cleaned) target.displayName = cleaned;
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
