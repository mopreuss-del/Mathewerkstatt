import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import type {NextFunction, Request, Response} from 'express';
import {computeStreakStatus, sanitizeDateKeys} from './src/utils/streak.ts';

interface TopicReference {
  category: string;
  item: string;
}

interface MistakeEntry {
  category: string;
  item: string;
  questionIndex: number;
}

interface LearningProgress {
  solved: number;
  points: number;
  weeklyGoal: number;
  streakDays: number;
  activeDates: string[];
  bookmarks: string[];
  topicProgress: Record<string, number>;
  lastTopic?: TopicReference;
  mistakeLog: MistakeEntry[];
}

type UserRole = 'admin' | 'lehrer' | 'schueler';

interface StoredUser {
  id: string;
  username: string;
  usernameLower: string;
  displayName: string;
  role?: UserRole;
  passwordHash: string;
  createdAt: string;
  progress: LearningProgress;
}

interface PlatformAnnouncement {
  enabled: boolean;
  tone: 'info' | 'hint' | 'important';
  title: string;
  message: string;
  updatedAt: string;
}

interface PlatformSettings {
  allowRegistration: boolean;
  defaultWeeklyGoal: number;
  showGuestNotice: boolean;
  announcement: PlatformAnnouncement;
}

interface AdminAuditEntry {
  id: string;
  timestamp: string;
  actorUsername: string;
  action: string;
  target?: string;
  details: string;
}

interface UserStore {
  users: StoredUser[];
  settings?: PlatformSettings;
  auditLog?: AdminAuditEntry[];
}

interface TokenPayload {
  jti: string;
  sub: string;
  username: string;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  auth?: TokenPayload;
}

function resolvePort(): number {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--port' && args[i + 1]) {
      const n = Number(args[i + 1]);
      if (Number.isInteger(n) && n > 0 && n <= 65535) return n;
    } else if (arg.startsWith('--port=')) {
      const n = Number(arg.slice('--port='.length));
      if (Number.isInteger(n) && n > 0 && n <= 65535) return n;
    }
  }
  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  if (
    Number.isInteger(envPort) &&
    envPort > 0 &&
    envPort <= 65535 &&
    !(process.env.NODE_ENV !== 'production' && envPort === nginxPort)
  ) {
    return envPort;
  }
  return 3000;
}

const PORT = resolvePort();
const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'users.json');
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,24}$/;
const SLUG_REGEX = /^[a-z0-9-]{1,80}$/;

// Read SESSION_SECRET from env or generate an ephemeral strong key in memory
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const revokedTokens = new Map<string, number>();
const authAttempts = new Map<string, number[]>();
let writeChain: Promise<void> = Promise.resolve();

function defaultProgress(weeklyGoal = 5): LearningProgress {
  return {
    solved: 0,
    points: 0,
    weeklyGoal: clampInt(weeklyGoal, 1, 20, 5),
    streakDays: 0,
    activeDates: [],
    bookmarks: [],
    topicProgress: {},
    mistakeLog: [],
  };
}

function defaultPlatformSettings(): PlatformSettings {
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

function sanitizePlatformSettings(raw: unknown, current: PlatformSettings): PlatformSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return current;
  }
  const input = raw as Record<string, unknown>;
  const allowRegistration =
    typeof input.allowRegistration === 'boolean'
      ? input.allowRegistration
      : current.allowRegistration;
  const defaultWeeklyGoal = clampInt(input.defaultWeeklyGoal, 1, 20, current.defaultWeeklyGoal);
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

  return {
    allowRegistration,
    defaultWeeklyGoal,
    showGuestNotice,
    announcement,
  };
}

function appendAuditEntry(
  store: UserStore,
  actorUsername: string,
  action: string,
  details: string,
  target?: string,
): void {
  const existing = Array.isArray(store.auditLog) ? store.auditLog : [];
  const entry: AdminAuditEntry = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    actorUsername,
    action,
    ...(target ? {target} : {}),
    details,
  };
  store.auditLog = [entry, ...existing].slice(0, 200);
}

function sanitizeDisplayName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') {
    return fallback;
  }
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 32);
  return cleaned || fallback;
}

function isValidRole(raw: unknown): raw is UserRole {
  return raw === 'admin' || raw === 'lehrer' || raw === 'schueler';
}

function resolveUserRole(user: Pick<StoredUser, 'usernameLower' | 'role'>): UserRole {
  if (user.usernameLower === 'admin') {
    return 'admin';
  }
  return isValidRole(user.role) ? user.role : 'schueler';
}

function findNameConflict(
  users: StoredUser[],
  candidateLower: string,
  excludeUserId?: string,
): 'username' | 'displayName' | null {
  for (const u of users) {
    if (excludeUserId && u.id === excludeUserId) continue;
    if (u.usernameLower === candidateLower) return 'username';
    const existingDisplayLower = (u.displayName || u.username).trim().toLowerCase();
    if (existingDisplayLower === candidateLower) return 'displayName';
  }
  return null;
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

function sanitizeShortText(raw: unknown, maxLen = 80): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!cleaned || cleaned.length > maxLen) return null;
  return cleaned;
}

function sanitizeProgress(raw: unknown, current: LearningProgress): LearningProgress {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return current;
  }
  const input = raw as Record<string, unknown>;
  const solved = clampInt(input.solved, 0, 100000, current.solved);
  const points = clampInt(input.points, 0, 1000000, current.points);
  const weeklyGoal = clampInt(input.weeklyGoal, 1, 20, current.weeklyGoal);

  const activeDates =
    input.activeDates !== undefined
      ? sanitizeDateKeys(input.activeDates)
      : sanitizeDateKeys(current.activeDates || []);

  // Always derive streakDays on the server from validated activeDates
  const streakDays = computeStreakStatus(activeDates).streakDays;

  let bookmarks = current.bookmarks;
  if (Array.isArray(input.bookmarks)) {
    const valid = new Set<string>();
    for (const item of input.bookmarks) {
      if (typeof item === 'string' && SLUG_REGEX.test(item)) {
        valid.add(item);
        if (valid.size >= 120) break;
      }
    }
    bookmarks = Array.from(valid);
  }

  let topicProgress = current.topicProgress;
  if (input.topicProgress && typeof input.topicProgress === 'object' && !Array.isArray(input.topicProgress)) {
    const nextTopics: Record<string, number> = {};
    const entries = Object.entries(input.topicProgress as Record<string, unknown>).slice(0, 120);
    for (const [key, val] of entries) {
      if (SLUG_REGEX.test(key)) {
        nextTopics[key] = clampInt(val, 0, 500, 0);
      }
    }
    topicProgress = nextTopics;
  }

  let lastTopic = current.lastTopic;
  if (input.lastTopic && typeof input.lastTopic === 'object' && !Array.isArray(input.lastTopic)) {
    const lt = input.lastTopic as Record<string, unknown>;
    const cat = sanitizeShortText(lt.category);
    const itm = sanitizeShortText(lt.item);
    if (cat && itm) {
      lastTopic = {category: cat, item: itm};
    }
  }

  let mistakeLog = current.mistakeLog || [];
  if (Array.isArray(input.mistakeLog)) {
    const seen = new Set<string>();
    const cleanMistakes: MistakeEntry[] = [];
    for (const entry of input.mistakeLog) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const m = entry as Record<string, unknown>;
      const cat = sanitizeShortText(m.category);
      const itm = sanitizeShortText(m.item);
      if (!cat || !itm) continue;
      const questionIndex = clampInt(m.questionIndex, 0, 200, -1);
      if (questionIndex < 0) continue;
      const key = `${cat}::${itm}::${questionIndex}`;
      if (seen.has(key)) continue;
      seen.add(key);
      cleanMistakes.push({category: cat, item: itm, questionIndex});
      if (cleanMistakes.length >= 60) break;
    }
    mistakeLog = cleanMistakes;
  }

  return {
    solved,
    points,
    weeklyGoal,
    streakDays,
    activeDates,
    bookmarks,
    topicProgress,
    lastTopic,
    mistakeLog,
  };
}

async function ensureStoreFile(): Promise<void> {
  await fs.mkdir(DATA_DIR, {recursive: true, mode: 0o700});
  try {
    await fs.access(STORE_PATH);
  } catch {
    const initial: UserStore = {users: []};
    await fs.writeFile(STORE_PATH, JSON.stringify(initial, null, 2), {encoding: 'utf8', mode: 0o600});
  }
}

async function readStore(): Promise<UserStore> {
  await ensureStoreFile();
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as UserStore;
    if (!parsed || !Array.isArray(parsed.users)) {
      return {users: []};
    }
    return parsed;
  } catch {
    return {users: []};
  }
}

function mutateStore<T>(mutator: (store: UserStore) => Promise<T> | T): Promise<T> {
  const next = writeChain.then(async () => {
    const store = await readStore();
    const result = await mutator(store);
    const tmpPath = path.resolve(DATA_DIR, `users.${crypto.randomUUID()}.tmp`);
    if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
      throw new Error('Invalid store path');
    }
    await fs.writeFile(tmpPath, JSON.stringify(store, null, 2), {encoding: 'utf8', mode: 0o600});
    await fs.rename(tmpPath, STORE_PATH);
    return result;
  });
  writeChain = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function hashPassword(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, {N: 16384, r: 8, p: 1}, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(`${salt}:${derivedKey.toString('hex')}`);
    });
  });
}

function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const parts = storedHash.split(':');
    if (parts.length !== 2) {
      resolve(false);
      return;
    }
    const [salt, keyHex] = parts;
    const expected = Buffer.from(keyHex, 'hex');
    crypto.scrypt(password, salt, 64, {N: 16384, r: 8, p: 1}, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      if (derivedKey.length !== expected.length) {
        resolve(false);
        return;
      }
      resolve(crypto.timingSafeEqual(derivedKey, expected));
    });
  });
}

function signToken(user: StoredUser): string {
  const payload: TokenPayload = {
    jti: crypto.randomUUID(),
    sub: user.id,
    username: user.username,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function pruneRevokedTokens(): void {
  const now = Date.now();
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp <= now) {
      revokedTokens.delete(jti);
    }
  }
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) {
    return null;
  }
  const [encodedPayload, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const sigA = Buffer.from(providedSig, 'utf8');
  const sigB = Buffer.from(expectedSig, 'utf8');
  if (sigA.length !== sigB.length || !crypto.timingSafeEqual(sigA, sigB)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as TokenPayload;
    if (!payload.sub || !payload.jti || typeof payload.exp !== 'number' || payload.exp <= Date.now()) {
      return null;
    }
    pruneRevokedTokens();
    if (revokedTokens.has(payload.jti)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function rateLimitAuth(req: Request, res: Response, next: NextFunction): void {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const recent = (authAttempts.get(key) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 25) {
    res.status(429).json({error: 'Zu viele Versuche. Bitte warte einen Moment und versuche es erneut.'});
    return;
  }
  recent.push(now);
  authAttempts.set(key, recent);
  next();
}

function isHttpsRequest(req: Request): boolean {
  return req.secure || req.headers['x-forwarded-proto'] === 'https';
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const https = isHttpsRequest(req);
  res.cookie('mw_session', token, {
    httpOnly: true,
    path: '/',
    maxAge: SESSION_TTL_MS,
    sameSite: https ? 'none' : 'lax',
    secure: https,
  });
}

function clearSessionCookie(req: Request, res: Response): void {
  const https = isHttpsRequest(req);
  res.clearCookie('mw_session', {
    httpOnly: true,
    path: '/',
    sameSite: https ? 'none' : 'lax',
    secure: https,
  });
}

function extractToken(req: Request): {token: string; fromCookie: boolean} | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    return token ? {token, fromCookie: false} : null;
  }
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    if (name === 'mw_session') {
      try {
        const value = decodeURIComponent(part.slice(idx + 1).trim());
        return value ? {token: value, fromCookie: true} : null;
      } catch {
        return null;
      }
    }
  }
  return null;
}

async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const extracted = extractToken(req);
  if (!extracted) {
    res.status(401).json({error: 'Anmeldung erforderlich.'});
    return;
  }
  // Protect cookie-authenticated state-changing requests against cross-site form/fetch CSRF
  if (
    extracted.fromCookie &&
    req.method !== 'GET' &&
    req.method !== 'HEAD' &&
    req.headers['x-requested-with'] !== 'Mathewerkstatt'
  ) {
    res.status(403).json({error: 'Ungültige Anfragequelle.'});
    return;
  }
  const payload = verifyToken(extracted.token);
  if (!payload) {
    res.status(401).json({error: 'Sitzung abgelaufen oder ungültig. Bitte melde dich erneut an.'});
    return;
  }
  try {
    const store = await readStore();
    const exists = store.users.some((u) => u.id === payload.sub);
    if (!exists) {
      clearSessionCookie(req, res);
      res.status(401).json({error: 'Konto existiert nicht mehr. Bitte melde dich erneut an.'});
      return;
    }
    req.auth = payload;
    next();
  } catch {
    res.status(500).json({error: 'Sitzungsprüfung fehlgeschlagen.'});
  }
}

function toPublicUser(user: StoredUser) {
  const activeDates = sanitizeDateKeys(user.progress.activeDates || []);
  const streakDays = computeStreakStatus(activeDates).streakDays;
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: resolveUserRole(user),
    createdAt: user.createdAt,
    progress: {
      ...user.progress,
      activeDates,
      streakDays,
      mistakeLog: user.progress.mistakeLog || [],
    },
  };
}

function toAdminUserDetail(user: StoredUser) {
  const activeDates = sanitizeDateKeys(user.progress.activeDates || []);
  const streakDays = computeStreakStatus(activeDates).streakDays;
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: resolveUserRole(user),
    createdAt: user.createdAt,
    solved: user.progress.solved || 0,
    points: user.progress.points || 0,
    weeklyGoal: user.progress.weeklyGoal || 5,
    streakDays,
    activeDatesCount: activeDates.length,
    bookmarksCount: (user.progress.bookmarks || []).length,
    mistakesCount: (user.progress.mistakeLog || []).length,
    lastTopic: user.progress.lastTopic,
    topicProgress: user.progress.topicProgress || {},
    mistakeLog: user.progress.mistakeLog || [],
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({limit: '32kb'}));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ok: true});
  });

  app.get('/api/settings', async (_req: Request, res: Response) => {
    try {
      const store = await readStore();
      const settings = sanitizePlatformSettings(store.settings, defaultPlatformSettings());
      res.json({settings});
    } catch {
      res.json({settings: defaultPlatformSettings()});
    }
  });

  app.get('/api/auth/session', async (req: Request, res: Response) => {
    try {
      const extracted = extractToken(req);
      if (!extracted) {
        res.json({authenticated: false, user: null});
        return;
      }
      const payload = verifyToken(extracted.token);
      if (!payload) {
        clearSessionCookie(req, res);
        res.json({authenticated: false, user: null});
        return;
      }
      const store = await readStore();
      const user = store.users.find((u) => u.id === payload.sub);
      if (!user) {
        clearSessionCookie(req, res);
        res.json({authenticated: false, user: null});
        return;
      }
      res.json({authenticated: true, user: toPublicUser(user)});
    } catch {
      res.json({authenticated: false, user: null});
    }
  });

  app.post('/api/auth/register', rateLimitAuth, async (req: Request, res: Response) => {
    try {
      const {username, password, displayName, initialProgress} = req.body ?? {};
      if (typeof username !== 'string' || !USERNAME_REGEX.test(username.trim())) {
        res.status(400).json({
          error: 'Der Benutzername muss 3–24 Zeichen lang sein (Buchstaben, Zahlen, _, ., -).',
        });
        return;
      }
      if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
        res.status(400).json({
          error: 'Das Passwort muss mindestens 8 Zeichen lang sein.',
        });
        return;
      }

      const cleanUsername = username.trim();
      const usernameLower = cleanUsername.toLowerCase();
      const cleanDisplayName = sanitizeDisplayName(displayName, cleanUsername);
      const displayLower = cleanDisplayName.toLowerCase();

      if (usernameLower !== 'admin' && displayLower === 'admin') {
        res.status(409).json({
          error: 'Der Name „admin“ ist für das Admin-Konto reserviert.',
        });
        return;
      }

      const passwordHash = await hashPassword(password);

      const outcome = await mutateStore(
        (
          store,
        ):
          | {ok: false; status: 403 | 409; error: string}
          | {ok: true; user: StoredUser} => {
          const settings = sanitizePlatformSettings(store.settings, defaultPlatformSettings());
          const hasAdmin = store.users.some((u) => u.usernameLower === 'admin');
          if (!settings.allowRegistration && !(usernameLower === 'admin' && !hasAdmin)) {
            return {
              ok: false,
              status: 403,
              error: 'Neue Selbst-Registrierungen sind derzeit vom Admin deaktiviert.',
            };
          }
          if (findNameConflict(store.users, usernameLower)) {
            return {
              ok: false,
              status: 409,
              error:
                'Dieser Benutzername ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
            };
          }
          if (findNameConflict(store.users, displayLower)) {
            return {
              ok: false,
              status: 409,
              error:
                'Dieser Anzeigename ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
            };
          }
          const baseProgress = defaultProgress(settings.defaultWeeklyGoal);
          const mergedProgress = sanitizeProgress(initialProgress, baseProgress);
          const user: StoredUser = {
            id: crypto.randomUUID(),
            username: cleanUsername,
            usernameLower,
            displayName: cleanDisplayName,
            role: usernameLower === 'admin' ? 'admin' : 'schueler',
            passwordHash,
            createdAt: new Date().toISOString(),
            progress: mergedProgress,
          };
          store.users.push(user);
          return {ok: true, user};
        },
      );

      if (!outcome.ok) {
        res.status(outcome.status).json({error: outcome.error});
        return;
      }

      const token = signToken(outcome.user);
      setSessionCookie(req, res, token);
      res.status(201).json({token, user: toPublicUser(outcome.user)});
    } catch {
      res.status(500).json({error: 'Konto konnte nicht erstellt werden. Bitte versuche es erneut.'});
    }
  });

  app.post('/api/auth/login', rateLimitAuth, async (req: Request, res: Response) => {
    try {
      const {username, password} = req.body ?? {};
      if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
        res.status(400).json({error: 'Bitte gib Benutzername und Passwort ein.'});
        return;
      }
      const usernameLower = username.trim().toLowerCase();
      const store = await readStore();
      const user = store.users.find((u) => u.usernameLower === usernameLower);

      if (!user) {
        // Perform dummy scrypt check to equalize response timing
        await hashPassword(password);
        res.status(401).json({error: 'Benutzername oder Passwort ist falsch.'});
        return;
      }

      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) {
        res.status(401).json({error: 'Benutzername oder Passwort ist falsch.'});
        return;
      }

      const token = signToken(user);
      setSessionCookie(req, res, token);
      res.json({token, user: toPublicUser(user)});
    } catch {
      res.status(500).json({error: 'Anmeldung fehlgeschlagen. Bitte versuche es erneut.'});
    }
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.auth) {
      revokedTokens.set(req.auth.jti, req.auth.exp);
    }
    clearSessionCookie(req, res);
    res.json({ok: true});
  });

  app.get('/api/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const store = await readStore();
      const user = store.users.find((u) => u.id === req.auth?.sub);
      if (!user) {
        res.status(404).json({error: 'Benutzerprofil nicht gefunden.'});
        return;
      }
      res.json({user: toPublicUser(user)});
    } catch {
      res.status(500).json({error: 'Profil konnte nicht geladen werden.'});
    }
  });

  app.patch('/api/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const {displayName, weeklyGoal} = req.body ?? {};
      const outcome = await mutateStore((store) => {
        const user = store.users.find((u) => u.id === req.auth?.sub);
        if (!user) return {status: 'not_found'} as const;
        if (displayName !== undefined) {
          const nextDisplay = sanitizeDisplayName(displayName, user.username);
          const nextDisplayLower = nextDisplay.toLowerCase();
          if (user.usernameLower !== 'admin' && nextDisplayLower === 'admin') {
            return {
              status: 'conflict',
              error: 'Der Name „admin“ ist für das Admin-Konto reserviert.',
            } as const;
          }
          if (findNameConflict(store.users, nextDisplayLower, user.id)) {
            return {
              status: 'conflict',
              error: 'Dieser Anzeigename ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
            } as const;
          }
          user.displayName = nextDisplay;
        }
        if (weeklyGoal !== undefined) {
          user.progress.weeklyGoal = clampInt(weeklyGoal, 1, 20, user.progress.weeklyGoal);
        }
        return {status: 'ok', user} as const;
      });
      if (outcome.status === 'not_found') {
        res.status(404).json({error: 'Benutzerprofil nicht gefunden.'});
        return;
      }
      if (outcome.status === 'conflict') {
        res.status(409).json({error: outcome.error});
        return;
      }
      res.json({user: toPublicUser(outcome.user)});
    } catch {
      res.status(500).json({error: 'Profil konnte nicht aktualisiert werden.'});
    }
  });

  app.patch('/api/profile/progress', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const updated = await mutateStore((store) => {
        const user = store.users.find((u) => u.id === req.auth?.sub);
        if (!user) return null;
        user.progress = sanitizeProgress(req.body, user.progress);
        return user;
      });
      if (!updated) {
        res.status(404).json({error: 'Benutzerprofil nicht gefunden.'});
        return;
      }
      res.json({user: toPublicUser(updated)});
    } catch {
      res.status(500).json({error: 'Lernfortschritt konnte nicht gespeichert werden.'});
    }
  });

  app.patch(
    '/api/profile/password',
    rateLimitAuth,
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const {currentPassword, newPassword} = req.body ?? {};
        if (typeof currentPassword !== 'string' || !currentPassword) {
          res.status(400).json({error: 'Bitte gib dein aktuelles Passwort ein.'});
          return;
        }
        if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) {
          res.status(400).json({error: 'Das neue Passwort muss mindestens 8 Zeichen lang sein.'});
          return;
        }

        const nextHash = await hashPassword(newPassword);
        const outcome = await mutateStore(async (store) => {
          const user = store.users.find((u) => u.id === req.auth?.sub);
          if (!user) return 'not_found' as const;
          const ok = await verifyPassword(currentPassword, user.passwordHash);
          if (!ok) return 'wrong_password' as const;
          user.passwordHash = nextHash;
          return 'updated' as const;
        });

        if (outcome === 'not_found') {
          res.status(404).json({error: 'Benutzerprofil nicht gefunden.'});
          return;
        }
        if (outcome === 'wrong_password') {
          res.status(401).json({error: 'Das aktuelle Passwort ist falsch.'});
          return;
        }
        res.json({ok: true});
      } catch {
        res.status(500).json({error: 'Passwort konnte nicht geändert werden.'});
      }
    },
  );

  app.get('/api/admin/users', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const store = await readStore();
      const actor = store.users.find((u) => u.id === req.auth?.sub);
      if (!actor || resolveUserRole(actor) !== 'admin') {
        res.status(403).json({error: 'Nur Konten mit Admin-Rechten dürfen die Kontoliste einsehen.'});
        return;
      }
      const accounts = store.users
        .map(toAdminUserDetail)
        .sort((a, b) => {
          if (a.username.toLowerCase() === 'admin') return -1;
          if (b.username.toLowerCase() === 'admin') return 1;
          return a.username.localeCompare(b.username, 'de');
        });
      res.json({users: accounts});
    } catch {
      res.status(500).json({error: 'Kontenliste konnte nicht geladen werden.'});
    }
  });

  app.post('/api/admin/users', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const {username, password, displayName, role} = req.body ?? {};
      if (typeof username !== 'string' || !USERNAME_REGEX.test(username.trim())) {
        res.status(400).json({
          error: 'Der Benutzername muss 3–24 Zeichen lang sein (Buchstaben, Zahlen, _, ., -).',
        });
        return;
      }
      if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
        res.status(400).json({error: 'Das Passwort muss mindestens 8 Zeichen lang sein.'});
        return;
      }

      const cleanUsername = username.trim();
      const usernameLower = cleanUsername.toLowerCase();
      const cleanDisplayName = sanitizeDisplayName(displayName, cleanUsername);
      const displayLower = cleanDisplayName.toLowerCase();
      const chosenRole: UserRole =
        usernameLower === 'admin' ? 'admin' : isValidRole(role) ? role : 'schueler';

      if (usernameLower !== 'admin' && displayLower === 'admin') {
        res.status(409).json({error: 'Der Name „admin“ ist für das Admin-Konto reserviert.'});
        return;
      }

      const passwordHash = await hashPassword(password);
      const outcome = await mutateStore((store) => {
        const actor = store.users.find((u) => u.id === req.auth?.sub);
        if (!actor || resolveUserRole(actor) !== 'admin') {
          return {status: 'forbidden'} as const;
        }
        if (findNameConflict(store.users, usernameLower)) {
          return {
            status: 'conflict',
            error: 'Dieser Benutzername ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
          } as const;
        }
        if (findNameConflict(store.users, displayLower)) {
          return {
            status: 'conflict',
            error: 'Dieser Anzeigename ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
          } as const;
        }
        const settings = sanitizePlatformSettings(store.settings, defaultPlatformSettings());
        const user: StoredUser = {
          id: crypto.randomUUID(),
          username: cleanUsername,
          usernameLower,
          displayName: cleanDisplayName,
          role: chosenRole,
          passwordHash,
          createdAt: new Date().toISOString(),
          progress: defaultProgress(settings.defaultWeeklyGoal),
        };
        store.users.push(user);
        appendAuditEntry(
          store,
          actor.username,
          'Konto erstellt',
          `Neues Konto @${user.username} mit Rang ${chosenRole} angelegt.`,
          user.username,
        );
        return {status: 'ok', account: toAdminUserDetail(user)} as const;
      });

      if (outcome.status === 'forbidden') {
        res.status(403).json({error: 'Nur Konten mit Admin-Rechten dürfen Konten anlegen.'});
        return;
      }
      if (outcome.status === 'conflict') {
        res.status(409).json({error: outcome.error});
        return;
      }
      res.status(201).json({account: outcome.account});
    } catch {
      res.status(500).json({error: 'Konto konnte nicht angelegt werden.'});
    }
  });

  app.patch('/api/admin/users/:id/role', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const targetId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
      const nextRole = req.body?.role;
      if (!targetId || !isValidRole(nextRole)) {
        res.status(400).json({error: 'Ungültiger Rang. Erlaubt sind Admin, Lehrer oder Schüler.'});
        return;
      }

      const outcome = await mutateStore((store) => {
        const actor = store.users.find((u) => u.id === req.auth?.sub);
        if (!actor || resolveUserRole(actor) !== 'admin') {
          return {status: 'forbidden'} as const;
        }
        const target = store.users.find((u) => u.id === targetId);
        if (!target) {
          return {status: 'not_found'} as const;
        }
        if (target.usernameLower === 'admin' && nextRole !== 'admin') {
          return {
            status: 'bad_request',
            error: 'Das Konto „admin“ behält immer Adminrechte.',
          } as const;
        }
        if (target.id === actor.id && nextRole !== 'admin') {
          const otherAdmins = store.users.filter(
            (u) => u.id !== target.id && resolveUserRole(u) === 'admin',
          );
          if (otherAdmins.length === 0) {
            return {
              status: 'bad_request',
              error: 'Mindestens ein Admin-Konto muss bestehen bleiben.',
            } as const;
          }
        }
        const oldRole = resolveUserRole(target);
        target.role = nextRole;
        if (oldRole !== nextRole) {
          appendAuditEntry(
            store,
            actor.username,
            'Rang geändert',
            `Rang von @${target.username} von ${oldRole} auf ${nextRole} gesetzt.`,
            target.username,
          );
        }
        return {status: 'ok', account: toAdminUserDetail(target)} as const;
      });

      if (outcome.status === 'forbidden') {
        res.status(403).json({error: 'Nur Konten mit Admin-Rechten dürfen Ränge ändern.'});
        return;
      }
      if (outcome.status === 'not_found') {
        res.status(404).json({error: 'Zielkonto nicht gefunden.'});
        return;
      }
      if (outcome.status === 'bad_request') {
        res.status(400).json({error: outcome.error});
        return;
      }
      res.json({account: outcome.account});
    } catch {
      res.status(500).json({error: 'Rang konnte nicht aktualisiert werden.'});
    }
  });

  app.patch('/api/admin/users/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const targetId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
      const {displayName, weeklyGoal, role, resetProgress} = req.body ?? {};
      if (!targetId) {
        res.status(400).json({error: 'Ungültige Konto-ID.'});
        return;
      }

      const outcome = await mutateStore((store) => {
        const actor = store.users.find((u) => u.id === req.auth?.sub);
        if (!actor || resolveUserRole(actor) !== 'admin') {
          return {status: 'forbidden'} as const;
        }
        const target = store.users.find((u) => u.id === targetId);
        if (!target) {
          return {status: 'not_found'} as const;
        }

        const changes: string[] = [];

        if (displayName !== undefined) {
          const nextDisplay = sanitizeDisplayName(displayName, target.username);
          const nextDisplayLower = nextDisplay.toLowerCase();
          if (target.usernameLower !== 'admin' && nextDisplayLower === 'admin') {
            return {
              status: 'conflict',
              error: 'Der Name „admin“ ist für das Admin-Konto reserviert.',
            } as const;
          }
          if (findNameConflict(store.users, nextDisplayLower, target.id)) {
            return {
              status: 'conflict',
              error: 'Dieser Anzeigename ist bereits vergeben. Jeder Name darf nur einmal verwendet werden.',
            } as const;
          }
          if (nextDisplay !== target.displayName) {
            target.displayName = nextDisplay;
            changes.push(`Name -> ${nextDisplay}`);
          }
        }

        if (weeklyGoal !== undefined) {
          const nextGoal = clampInt(weeklyGoal, 1, 20, target.progress.weeklyGoal);
          if (nextGoal !== target.progress.weeklyGoal) {
            target.progress.weeklyGoal = nextGoal;
            changes.push(`Wochenziel -> ${nextGoal}`);
          }
        }

        if (role !== undefined) {
          if (!isValidRole(role)) {
            return {status: 'bad_request', error: 'Ungültiger Rang.'} as const;
          }
          if (target.usernameLower === 'admin' && role !== 'admin') {
            return {
              status: 'bad_request',
              error: 'Das Konto „admin“ behält immer Adminrechte.',
            } as const;
          }
          if (target.id === actor.id && role !== 'admin') {
            const otherAdmins = store.users.filter(
              (u) => u.id !== target.id && resolveUserRole(u) === 'admin',
            );
            if (otherAdmins.length === 0) {
              return {
                status: 'bad_request',
                error: 'Mindestens ein Admin-Konto muss bestehen bleiben.',
              } as const;
            }
          }
          if (resolveUserRole(target) !== role) {
            target.role = role;
            changes.push(`Rang -> ${role}`);
          }
        }

        if (resetProgress === true) {
          const preservedGoal = target.progress.weeklyGoal || 5;
          target.progress = defaultProgress(preservedGoal);
          changes.push('Lernstand zurückgesetzt');
        }

        if (changes.length > 0) {
          appendAuditEntry(
            store,
            actor.username,
            resetProgress ? 'Fortschritt zurückgesetzt' : 'Konto bearbeitet',
            `@${target.username}: ${changes.join(', ')}`,
            target.username,
          );
        }

        return {status: 'ok', account: toAdminUserDetail(target)} as const;
      });

      if (outcome.status === 'forbidden') {
        res.status(403).json({error: 'Nur Konten mit Admin-Rechten dürfen Konten bearbeiten.'});
        return;
      }
      if (outcome.status === 'not_found') {
        res.status(404).json({error: 'Zielkonto nicht gefunden.'});
        return;
      }
      if (outcome.status === 'conflict') {
        res.status(409).json({error: outcome.error});
        return;
      }
      if (outcome.status === 'bad_request') {
        res.status(400).json({error: outcome.error});
        return;
      }
      res.json({account: outcome.account});
    } catch {
      res.status(500).json({error: 'Konto konnte nicht aktualisiert werden.'});
    }
  });

  app.patch(
    '/api/admin/users/:id/password',
    rateLimitAuth,
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const targetId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
        const {newPassword} = req.body ?? {};
        if (!targetId || typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) {
          res.status(400).json({error: 'Das neue Passwort muss mindestens 8 Zeichen lang sein.'});
          return;
        }
        const nextHash = await hashPassword(newPassword);
        const outcome = await mutateStore((store) => {
          const actor = store.users.find((u) => u.id === req.auth?.sub);
          if (!actor || resolveUserRole(actor) !== 'admin') {
            return {status: 'forbidden'} as const;
          }
          const target = store.users.find((u) => u.id === targetId);
          if (!target) {
            return {status: 'not_found'} as const;
          }
          target.passwordHash = nextHash;
          appendAuditEntry(
            store,
            actor.username,
            'Passwort zurückgesetzt',
            `Admin-Passwort-Reset für @${target.username}.`,
            target.username,
          );
          return {status: 'ok'} as const;
        });

        if (outcome.status === 'forbidden') {
          res.status(403).json({error: 'Nur Konten mit Admin-Rechten dürfen Passwörter zurücksetzen.'});
          return;
        }
        if (outcome.status === 'not_found') {
          res.status(404).json({error: 'Zielkonto nicht gefunden.'});
          return;
        }
        res.json({ok: true});
      } catch {
        res.status(500).json({error: 'Passwort konnte nicht zurückgesetzt werden.'});
      }
    },
  );

  app.delete('/api/admin/users/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const targetId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
      if (!targetId) {
        res.status(400).json({error: 'Ungültige Konto-ID.'});
        return;
      }

      const outcome = await mutateStore((store) => {
        const actor = store.users.find((u) => u.id === req.auth?.sub);
        if (!actor || resolveUserRole(actor) !== 'admin') {
          return {status: 'forbidden'} as const;
        }
        const idx = store.users.findIndex((u) => u.id === targetId);
        if (idx === -1) {
          return {status: 'not_found'} as const;
        }
        const target = store.users[idx];
        if (target.usernameLower === 'admin') {
          return {status: 'bad_request', error: 'Das Hauptkonto „admin“ kann nicht gelöscht werden.'} as const;
        }
        if (target.id === actor.id) {
          return {status: 'bad_request', error: 'Du kannst dein eigenes angemeldetes Konto nicht löschen.'} as const;
        }
        store.users.splice(idx, 1);
        appendAuditEntry(
          store,
          actor.username,
          'Konto gelöscht',
          `Konto @${target.username} (${target.displayName}) wurde entfernt.`,
          target.username,
        );
        return {status: 'ok'} as const;
      });

      if (outcome.status === 'forbidden') {
        res.status(403).json({error: 'Nur Konten mit Admin-Rechten dürfen Konten löschen.'});
        return;
      }
      if (outcome.status === 'not_found') {
        res.status(404).json({error: 'Zielkonto nicht gefunden.'});
        return;
      }
      if (outcome.status === 'bad_request') {
        res.status(400).json({error: outcome.error});
        return;
      }
      res.json({ok: true});
    } catch {
      res.status(500).json({error: 'Konto konnte nicht gelöscht werden.'});
    }
  });

  app.patch('/api/admin/settings', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const outcome = await mutateStore((store) => {
        const actor = store.users.find((u) => u.id === req.auth?.sub);
        if (!actor || resolveUserRole(actor) !== 'admin') {
          return {status: 'forbidden'} as const;
        }
        const current = sanitizePlatformSettings(store.settings, defaultPlatformSettings());
        const next = sanitizePlatformSettings(req.body, current);
        store.settings = next;
        appendAuditEntry(
          store,
          actor.username,
          'Einstellungen gespeichert',
          `Registrierung: ${next.allowRegistration ? 'offen' : 'gesperrt'}, Standard-Ziel: ${next.defaultWeeklyGoal}, Hinweisbanner: ${next.announcement.enabled ? 'aktiv' : 'aus'}.`,
        );
        return {status: 'ok', settings: next} as const;
      });

      if (outcome.status === 'forbidden') {
        res.status(403).json({error: 'Nur Konten mit Admin-Rechten dürfen Einstellungen ändern.'});
        return;
      }
      res.json({settings: outcome.settings});
    } catch {
      res.status(500).json({error: 'Einstellungen konnten nicht gespeichert werden.'});
    }
  });

  app.get('/api/admin/audit', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const store = await readStore();
      const actor = store.users.find((u) => u.id === req.auth?.sub);
      if (!actor || resolveUserRole(actor) !== 'admin') {
        res.status(403).json({error: 'Nur Konten mit Admin-Rechten dürfen das Protokoll einsehen.'});
        return;
      }
      res.json({entries: Array.isArray(store.auditLog) ? store.auditLog : []});
    } catch {
      res.status(500).json({error: 'Protokoll konnte nicht geladen werden.'});
    }
  });

  app.delete('/api/admin/audit', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const outcome = await mutateStore((store) => {
        const actor = store.users.find((u) => u.id === req.auth?.sub);
        if (!actor || resolveUserRole(actor) !== 'admin') {
          return {status: 'forbidden'} as const;
        }
        store.auditLog = [];
        appendAuditEntry(store, actor.username, 'Protokoll geleert', 'Ältere Einträge wurden gelöscht.');
        return {status: 'ok', entries: store.auditLog} as const;
      });
      if (outcome.status === 'forbidden') {
        res.status(403).json({error: 'Nur Konten mit Admin-Rechten dürfen das Protokoll leeren.'});
        return;
      }
      res.json({entries: outcome.entries});
    } catch {
      res.status(500).json({error: 'Protokoll konnte nicht geleert werden.'});
    }
  });

  const httpServer = http.createServer(app);
  let viteInstance: {close: () => Promise<void>} | null = null;

  if (process.env.NODE_ENV !== 'production') {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const viteReady = import('vite').then(({createServer: createViteServer}) =>
      createViteServer({
        server: {
          middlewareMode: true,
          allowedHosts: true,
          hmr: !disableHmr,
          ws: disableHmr ? false : {server: httpServer},
          watch: disableHmr ? null : {},
        },
        appType: 'spa',
      }),
    );

    viteReady
      .then((vite) => {
        viteInstance = vite;
      })
      .catch((err) => {
        console.error('Failed to initialize Vite dev middleware:', err);
        process.exit(1);
      });

    app.use((req, res, next) => {
      viteReady
        .then((vite) => {
          vite.middlewares(req, res, next);
        })
        .catch(next);
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    setTimeout(() => process.exit(0), 2000).unref();
    const closeHttp = new Promise<void>((resolve) => {
      httpServer.close(() => resolve());
      httpServer.closeIdleConnections?.();
      httpServer.closeAllConnections?.();
    });
    const closeVite = viteInstance ? viteInstance.close().catch(() => undefined) : Promise.resolve();
    void Promise.all([closeHttp, closeVite]).finally(() => process.exit(0));
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);

  httpServer.on('error', (err) => {
    console.error('HTTP server failed to start:', err);
    process.exit(1);
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Mathewerkstatt running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
