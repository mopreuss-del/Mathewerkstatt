import {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import type {ReactNode} from 'react';
import {slug} from '../data/catalog';
import {
  changeLocalAccountPassword,
  clearLocalAuditLog,
  createLocalAdminUser,
  deleteLocalAdminUser,
  getLocalPlatformSettings,
  listLocalAccounts,
  listLocalAdminUsers,
  listLocalAuditLog,
  loginLocalAccount,
  logoutLocalSession,
  registerLocalAccount,
  resetLocalAdminPassword,
  restoreLocalSession,
  saveLocalAccountProgress,
  setLocalAccountRole,
  updateLocalAccountProfile,
  updateLocalAdminUser,
  updateLocalPlatformSettings,
} from '../utils/localAccounts';
import {computeStreakStatus, sanitizeDateKeys, toLocalDateKey} from '../utils/streak';
import type {StreakComputation} from '../utils/streak';
import type {
  AccountSummary,
  AdminAuditEntry,
  AdminUserDetail,
  LearningProgress,
  MistakeEntry,
  PlatformSettings,
  UserProfile,
  UserRole,
} from '../types/math';

const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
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

function normalizeUserRole(username: string, role: unknown): UserRole {
  if (username.trim().toLowerCase() === 'admin') return 'admin';
  if (role === 'admin' || role === 'lehrer' || role === 'schueler') return role;
  return 'schueler';
}

function normalizeUserProfile(raw: UserProfile): UserProfile {
  return {
    ...raw,
    role: normalizeUserRole(raw.username, raw.role),
    progress: normalizeProgress(raw.progress),
  };
}

const GUEST_STORAGE_KEY = 'mathewerkstatt-guest-progress-v2';

const DEFAULT_GUEST_PROGRESS: LearningProgress = {
  solved: 0,
  points: 0,
  weeklyGoal: 5,
  streakDays: 0,
  activeDates: [],
  bookmarks: [],
  topicProgress: {},
  mistakeLog: [],
};

function normalizeProgress(raw: Partial<LearningProgress> | null | undefined): LearningProgress {
  const activeDates = sanitizeDateKeys(raw?.activeDates || []);
  const streakDays = computeStreakStatus(activeDates).streakDays;
  const mistakeLog: MistakeEntry[] = Array.isArray(raw?.mistakeLog)
    ? raw.mistakeLog
        .filter(
          (m): m is MistakeEntry =>
            Boolean(m) &&
            typeof m.category === 'string' &&
            typeof m.item === 'string' &&
            typeof m.questionIndex === 'number',
        )
        .slice(0, 60)
    : [];
  const lastTopic =
    raw?.lastTopic &&
    typeof raw.lastTopic.category === 'string' &&
    typeof raw.lastTopic.item === 'string'
      ? raw.lastTopic
      : undefined;

  return {
    solved: typeof raw?.solved === 'number' ? raw.solved : 0,
    points: typeof raw?.points === 'number' ? raw.points : 0,
    weeklyGoal: typeof raw?.weeklyGoal === 'number' ? raw.weeklyGoal : 5,
    streakDays,
    activeDates,
    bookmarks: Array.isArray(raw?.bookmarks) ? raw.bookmarks : [],
    topicProgress:
      raw?.topicProgress && typeof raw.topicProgress === 'object' ? raw.topicProgress : {},
    lastTopic,
    mistakeLog,
  };
}

function loadGuestProgress(): LearningProgress {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return DEFAULT_GUEST_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<LearningProgress>;
    return normalizeProgress(parsed);
  } catch {
    return DEFAULT_GUEST_PROGRESS;
  }
}

function saveGuestProgress(progress: LearningProgress): void {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) return null;
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

interface AuthContextValue {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isSyncing: boolean;
  backendAvailable: boolean | null;
  progress: LearningProgress;
  streakStatus: StreakComputation;
  platformSettings: PlatformSettings;
  register: (payload: {
    username: string;
    password: string;
    displayName?: string;
    keepGuestProgress?: boolean;
  }) => Promise<{ok: true} | {ok: false; error: string}>;
  login: (payload: {
    username: string;
    password: string;
  }) => Promise<{ok: true} | {ok: false; error: string}>;
  logout: () => Promise<void>;
  updateProfile: (payload: {
    displayName?: string;
    weeklyGoal?: number;
  }) => Promise<{ok: true} | {ok: false; error: string}>;
  changePassword: (payload: {
    currentPassword: string;
    newPassword: string;
  }) => Promise<{ok: true} | {ok: false; error: string}>;
  listUsers: () => Promise<{ok: true; users: AccountSummary[]} | {ok: false; error: string}>;
  updateUserRole: (
    targetUserId: string,
    role: UserRole,
  ) => Promise<{ok: true; account: AccountSummary} | {ok: false; error: string}>;
  adminListUsers: () => Promise<
    {ok: true; users: AdminUserDetail[]} | {ok: false; error: string}
  >;
  adminCreateUser: (payload: {
    username: string;
    password: string;
    displayName?: string;
    role: UserRole;
  }) => Promise<{ok: true; account: AdminUserDetail} | {ok: false; error: string}>;
  adminUpdateUser: (
    targetUserId: string,
    payload: {
      displayName?: string;
      weeklyGoal?: number;
      role?: UserRole;
      resetProgress?: boolean;
    },
  ) => Promise<{ok: true; account: AdminUserDetail} | {ok: false; error: string}>;
  adminResetUserPassword: (
    targetUserId: string,
    newPassword: string,
  ) => Promise<{ok: true} | {ok: false; error: string}>;
  adminDeleteUser: (targetUserId: string) => Promise<{ok: true} | {ok: false; error: string}>;
  updatePlatformSettings: (
    nextSettings: Partial<PlatformSettings>,
  ) => Promise<{ok: true; settings: PlatformSettings} | {ok: false; error: string}>;
  adminGetAuditLog: () => Promise<
    {ok: true; entries: AdminAuditEntry[]} | {ok: false; error: string}
  >;
  adminClearAuditLog: () => Promise<
    {ok: true; entries: AdminAuditEntry[]} | {ok: false; error: string}
  >;
  recordSolvedTask: (category: string, item: string, questionIndex: number, maxCount: number) => void;
  recordWrongTask: (category: string, item: string, questionIndex: number) => void;
  setLastTopic: (category: string, item: string) => void;
  toggleBookmark: (topicSlug: string) => boolean;
  setWeeklyGoal: (goal: number) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({children}: {children: ReactNode}) {
  // Server token is kept strictly in React memory; HttpOnly cookie persists server reloads
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [guestProgress, setGuestProgress] = useState<LearningProgress>(loadGuestProgress);
  const [isSyncing, setIsSyncing] = useState(false);
  const [backendAvailable, setBackendAvailable] = useState<boolean | null>(null);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(
    DEFAULT_PLATFORM_SETTINGS,
  );

  const progress = useMemo(
    () => normalizeProgress(user ? user.progress : guestProgress),
    [user, guestProgress],
  );

  const streakStatus = useMemo(
    () => computeStreakStatus(progress.activeDates),
    [progress.activeDates],
  );

  const buildAuthHeaders = useCallback(
    (activeToken: string | null, withJson = true): Record<string, string> => {
      const headers: Record<string, string> = {
        'X-Requested-With': 'Mathewerkstatt',
      };
      if (withJson) {
        headers['Content-Type'] = 'application/json';
      }
      if (activeToken) {
        headers.Authorization = `Bearer ${activeToken}`;
      }
      return headers;
    },
    [],
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('./api/health', {credentials: 'include'});
        const data = await parseJsonSafe<{ok?: boolean}>(res);
        if (!active) return;
        if (res.ok && data?.ok) {
          setBackendAvailable(true);
          const [sessionRes, settingsRes] = await Promise.all([
            fetch('./api/auth/session', {credentials: 'include'}),
            fetch('./api/settings', {credentials: 'include'}),
          ]);
          const sessionData = await parseJsonSafe<{authenticated?: boolean; user?: UserProfile}>(
            sessionRes,
          );
          const settingsData = await parseJsonSafe<{settings?: PlatformSettings}>(settingsRes);
          if (!active) return;
          if (settingsRes.ok && settingsData?.settings) {
            setPlatformSettings(settingsData.settings);
          }
          if (sessionRes.ok && sessionData?.authenticated && sessionData.user) {
            setUser(normalizeUserProfile(sessionData.user));
          }
          return;
        }
      } catch {
        // Fall through to static browser-local mode
      }
      if (!active) return;
      setBackendAvailable(false);
      setPlatformSettings(getLocalPlatformSettings());
      const localUser = restoreLocalSession();
      if (localUser) {
        setUser(normalizeUserProfile(localUser));
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const probeBackend = useCallback(async (): Promise<boolean> => {
    if (backendAvailable !== null) {
      return backendAvailable;
    }
    try {
      const res = await fetch('./api/health', {credentials: 'include'});
      const data = await parseJsonSafe<{ok?: boolean}>(res);
      const available = Boolean(res.ok && data?.ok);
      setBackendAvailable(available);
      return available;
    } catch {
      setBackendAvailable(false);
      return false;
    }
  }, [backendAvailable]);

  const syncProgressToServer = useCallback(
    async (nextProgress: LearningProgress, activeToken: string | null) => {
      setIsSyncing(true);
      try {
        const res = await fetch('./api/profile/progress', {
          method: 'PATCH',
          credentials: 'include',
          headers: buildAuthHeaders(activeToken, true),
          body: JSON.stringify(nextProgress),
        });
        if (res.ok) {
          const data = await parseJsonSafe<{user: UserProfile}>(res);
          if (data?.user) {
            setUser(normalizeUserProfile(data.user));
          }
        }
      } catch {
        // Keep optimistic state if offline briefly
      } finally {
        setIsSyncing(false);
      }
    },
    [buildAuthHeaders],
  );

  const register: AuthContextValue['register'] = useCallback(
    async ({username, password, displayName, keepGuestProgress}) => {
      const seedProgress = keepGuestProgress ? guestProgress : undefined;
      const hasServer = await probeBackend();

      if (!hasServer) {
        const res = await registerLocalAccount({
          username,
          password,
          displayName,
          initialProgress: seedProgress,
        });
        if (!res.ok) return res;
        setUser(normalizeUserProfile(res.user));
        return {ok: true};
      }

      try {
        const res = await fetch('./api/auth/register', {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(null, true),
          body: JSON.stringify({
            username,
            password,
            displayName,
            initialProgress: seedProgress,
          }),
        });
        const data = await parseJsonSafe<{token?: string; user?: UserProfile; error?: string}>(res);
        if (!data) {
          setBackendAvailable(false);
          const localRes = await registerLocalAccount({
            username,
            password,
            displayName,
            initialProgress: seedProgress,
          });
          if (!localRes.ok) return localRes;
          setUser(normalizeUserProfile(localRes.user));
          return {ok: true};
        }
        if (!res.ok || !data.token || !data.user) {
          return {ok: false, error: data.error || 'Registrierung fehlgeschlagen.'};
        }
        setBackendAvailable(true);
        setToken(data.token);
        setUser(normalizeUserProfile(data.user));
        return {ok: true};
      } catch {
        return {ok: false, error: 'Verbindung zum Server fehlgeschlagen.'};
      }
    },
    [guestProgress, probeBackend, buildAuthHeaders],
  );

  const login: AuthContextValue['login'] = useCallback(
    async ({username, password}) => {
      const hasServer = await probeBackend();

      if (!hasServer) {
        const res = await loginLocalAccount({username, password});
        if (!res.ok) return res;
        setUser(normalizeUserProfile(res.user));
        return {ok: true};
      }

      try {
        const res = await fetch('./api/auth/login', {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(null, true),
          body: JSON.stringify({username, password}),
        });
        const data = await parseJsonSafe<{token?: string; user?: UserProfile; error?: string}>(res);
        if (!data) {
          setBackendAvailable(false);
          const localRes = await loginLocalAccount({username, password});
          if (!localRes.ok) return localRes;
          setUser(normalizeUserProfile(localRes.user));
          return {ok: true};
        }
        if (!res.ok || !data.token || !data.user) {
          return {ok: false, error: data.error || 'Anmeldung fehlgeschlagen.'};
        }
        setBackendAvailable(true);
        setToken(data.token);
        setUser(normalizeUserProfile(data.user));
        return {ok: true};
      } catch {
        return {ok: false, error: 'Verbindung zum Server fehlgeschlagen.'};
      }
    },
    [probeBackend, buildAuthHeaders],
  );

  const logout = useCallback(async () => {
    const activeToken = token;
    setToken(null);
    setUser(null);
    logoutLocalSession();
    if (backendAvailable !== false) {
      try {
        await fetch('./api/auth/logout', {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(activeToken, false),
        });
      } catch {
        // Ignore network errors on logout
      }
    }
  }, [token, backendAvailable, buildAuthHeaders]);

  const updateProfile: AuthContextValue['updateProfile'] = useCallback(
    async (payload) => {
      if (!user) {
        return {ok: false, error: 'Bitte melde dich zuerst an.'};
      }
      if (backendAvailable === false) {
        const localRes = updateLocalAccountProfile(user.id, payload);
        if (!localRes.ok) return localRes;
        setUser(normalizeUserProfile(localRes.user));
        return {ok: true};
      }
      try {
        const res = await fetch('./api/profile', {
          method: 'PATCH',
          credentials: 'include',
          headers: buildAuthHeaders(token, true),
          body: JSON.stringify(payload),
        });
        const data = await parseJsonSafe<{user?: UserProfile; error?: string}>(res);
        if (!data || !res.ok || !data.user) {
          return {ok: false, error: data?.error || 'Profil konnte nicht aktualisiert werden.'};
        }
        setUser(normalizeUserProfile(data.user));
        return {ok: true};
      } catch {
        return {ok: false, error: 'Verbindung zum Server fehlgeschlagen.'};
      }
    },
    [token, user, backendAvailable, buildAuthHeaders],
  );

  const changePassword: AuthContextValue['changePassword'] = useCallback(
    async ({currentPassword, newPassword}) => {
      if (!user) {
        return {ok: false, error: 'Bitte melde dich zuerst an.'};
      }
      if (backendAvailable === false) {
        return changeLocalAccountPassword(user.id, currentPassword, newPassword);
      }
      try {
        const res = await fetch('./api/profile/password', {
          method: 'PATCH',
          credentials: 'include',
          headers: buildAuthHeaders(token, true),
          body: JSON.stringify({currentPassword, newPassword}),
        });
        const data = await parseJsonSafe<{ok?: boolean; error?: string}>(res);
        if (!data || !res.ok || !data.ok) {
          return {ok: false, error: data?.error || 'Passwort konnte nicht geändert werden.'};
        }
        return {ok: true};
      } catch {
        return {ok: false, error: 'Verbindung zum Server fehlgeschlagen.'};
      }
    },
    [token, user, backendAvailable, buildAuthHeaders],
  );

  const listUsers: AuthContextValue['listUsers'] = useCallback(async () => {
    if (!user || user.role !== 'admin') {
      return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen die Kontoliste einsehen.'};
    }
    if (backendAvailable === false) {
      return listLocalAccounts(user.id);
    }
    try {
      const res = await fetch('./api/admin/users', {
        method: 'GET',
        credentials: 'include',
        headers: buildAuthHeaders(token, false),
      });
      const data = await parseJsonSafe<{users?: AccountSummary[]; error?: string}>(res);
      if (!data || !res.ok || !Array.isArray(data.users)) {
        return {ok: false, error: data?.error || 'Kontenliste konnte nicht geladen werden.'};
      }
      return {ok: true, users: data.users};
    } catch {
      return {ok: false, error: 'Verbindung zum Server fehlgeschlagen.'};
    }
  }, [token, user, backendAvailable, buildAuthHeaders]);

  const updateUserRole: AuthContextValue['updateUserRole'] = useCallback(
    async (targetUserId, role) => {
      if (!user || user.role !== 'admin') {
        return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen Ränge ändern.'};
      }
      if (backendAvailable === false) {
        const localRes = setLocalAccountRole(user.id, targetUserId, role);
        if (localRes.ok && targetUserId === user.id) {
          setUser((prev) => (prev ? {...prev, role: localRes.account.role} : prev));
        }
        return localRes;
      }
      try {
        const res = await fetch(`./api/admin/users/${encodeURIComponent(targetUserId)}/role`, {
          method: 'PATCH',
          credentials: 'include',
          headers: buildAuthHeaders(token, true),
          body: JSON.stringify({role}),
        });
        const data = await parseJsonSafe<{account?: AccountSummary; error?: string}>(res);
        if (!data || !res.ok || !data.account) {
          return {ok: false, error: data?.error || 'Rang konnte nicht geändert werden.'};
        }
        if (targetUserId === user.id) {
          setUser((prev) => (prev ? {...prev, role: data.account!.role} : prev));
        }
        return {ok: true, account: data.account};
      } catch {
        return {ok: false, error: 'Verbindung zum Server fehlgeschlagen.'};
      }
    },
    [token, user, backendAvailable, buildAuthHeaders],
  );

  const adminListUsers: AuthContextValue['adminListUsers'] = useCallback(async () => {
    if (!user || user.role !== 'admin') {
      return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen die Kontoliste einsehen.'};
    }
    if (backendAvailable === false) {
      return listLocalAdminUsers(user.id);
    }
    try {
      const res = await fetch('./api/admin/users', {
        method: 'GET',
        credentials: 'include',
        headers: buildAuthHeaders(token, false),
      });
      const data = await parseJsonSafe<{users?: AdminUserDetail[]; error?: string}>(res);
      if (!data || !res.ok || !Array.isArray(data.users)) {
        return {ok: false, error: data?.error || 'Kontenliste konnte nicht geladen werden.'};
      }
      return {ok: true, users: data.users};
    } catch {
      return {ok: false, error: 'Verbindung zum Server fehlgeschlagen.'};
    }
  }, [token, user, backendAvailable, buildAuthHeaders]);

  const adminCreateUser: AuthContextValue['adminCreateUser'] = useCallback(
    async (payload) => {
      if (!user || user.role !== 'admin') {
        return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen Konten anlegen.'};
      }
      if (backendAvailable === false) {
        return createLocalAdminUser(user.id, payload);
      }
      try {
        const res = await fetch('./api/admin/users', {
          method: 'POST',
          credentials: 'include',
          headers: buildAuthHeaders(token, true),
          body: JSON.stringify(payload),
        });
        const data = await parseJsonSafe<{account?: AdminUserDetail; error?: string}>(res);
        if (!data || !res.ok || !data.account) {
          return {ok: false, error: data?.error || 'Konto konnte nicht angelegt werden.'};
        }
        return {ok: true, account: data.account};
      } catch {
        return {ok: false, error: 'Verbindung zum Server fehlgeschlagen.'};
      }
    },
    [token, user, backendAvailable, buildAuthHeaders],
  );

  const adminUpdateUser: AuthContextValue['adminUpdateUser'] = useCallback(
    async (targetUserId, payload) => {
      if (!user || user.role !== 'admin') {
        return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen Konten bearbeiten.'};
      }
      if (backendAvailable === false) {
        const localRes = updateLocalAdminUser(user.id, targetUserId, payload);
        if (localRes.ok && targetUserId === user.id) {
          const refreshed = restoreLocalSession();
          if (refreshed) setUser(normalizeUserProfile(refreshed));
        }
        return localRes;
      }
      try {
        const res = await fetch(`./api/admin/users/${encodeURIComponent(targetUserId)}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: buildAuthHeaders(token, true),
          body: JSON.stringify(payload),
        });
        const data = await parseJsonSafe<{account?: AdminUserDetail; error?: string}>(res);
        if (!data || !res.ok || !data.account) {
          return {ok: false, error: data?.error || 'Konto konnte nicht aktualisiert werden.'};
        }
        if (targetUserId === user.id) {
          const profRes = await fetch('./api/profile', {
            method: 'GET',
            credentials: 'include',
            headers: buildAuthHeaders(token, false),
          });
          const profData = await parseJsonSafe<{user?: UserProfile}>(profRes);
          if (profRes.ok && profData?.user) {
            setUser(normalizeUserProfile(profData.user));
          }
        }
        return {ok: true, account: data.account};
      } catch {
        return {ok: false, error: 'Verbindung zum Server fehlgeschlagen.'};
      }
    },
    [token, user, backendAvailable, buildAuthHeaders],
  );

  const adminResetUserPassword: AuthContextValue['adminResetUserPassword'] = useCallback(
    async (targetUserId, newPassword) => {
      if (!user || user.role !== 'admin') {
        return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen Passwörter zurücksetzen.'};
      }
      if (backendAvailable === false) {
        return resetLocalAdminPassword(user.id, targetUserId, newPassword);
      }
      try {
        const res = await fetch(
          `./api/admin/users/${encodeURIComponent(targetUserId)}/password`,
          {
            method: 'PATCH',
            credentials: 'include',
            headers: buildAuthHeaders(token, true),
            body: JSON.stringify({newPassword}),
          },
        );
        const data = await parseJsonSafe<{ok?: boolean; error?: string}>(res);
        if (!data || !res.ok || !data.ok) {
          return {ok: false, error: data?.error || 'Passwort konnte nicht zurückgesetzt werden.'};
        }
        return {ok: true};
      } catch {
        return {ok: false, error: 'Verbindung zum Server fehlgeschlagen.'};
      }
    },
    [token, user, backendAvailable, buildAuthHeaders],
  );

  const adminDeleteUser: AuthContextValue['adminDeleteUser'] = useCallback(
    async (targetUserId) => {
      if (!user || user.role !== 'admin') {
        return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen Konten löschen.'};
      }
      if (backendAvailable === false) {
        return deleteLocalAdminUser(user.id, targetUserId);
      }
      try {
        const res = await fetch(`./api/admin/users/${encodeURIComponent(targetUserId)}`, {
          method: 'DELETE',
          credentials: 'include',
          headers: buildAuthHeaders(token, false),
        });
        const data = await parseJsonSafe<{ok?: boolean; error?: string}>(res);
        if (!data || !res.ok || !data.ok) {
          return {ok: false, error: data?.error || 'Konto konnte nicht gelöscht werden.'};
        }
        return {ok: true};
      } catch {
        return {ok: false, error: 'Verbindung zum Server fehlgeschlagen.'};
      }
    },
    [token, user, backendAvailable, buildAuthHeaders],
  );

  const updatePlatformSettings: AuthContextValue['updatePlatformSettings'] = useCallback(
    async (nextSettings) => {
      if (!user || user.role !== 'admin') {
        return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen Einstellungen ändern.'};
      }
      if (backendAvailable === false) {
        const localRes = updateLocalPlatformSettings(user.id, nextSettings);
        if (localRes.ok) {
          setPlatformSettings(localRes.settings);
        }
        return localRes;
      }
      try {
        const res = await fetch('./api/admin/settings', {
          method: 'PATCH',
          credentials: 'include',
          headers: buildAuthHeaders(token, true),
          body: JSON.stringify(nextSettings),
        });
        const data = await parseJsonSafe<{settings?: PlatformSettings; error?: string}>(res);
        if (!data || !res.ok || !data.settings) {
          return {ok: false, error: data?.error || 'Einstellungen konnten nicht gespeichert werden.'};
        }
        setPlatformSettings(data.settings);
        return {ok: true, settings: data.settings};
      } catch {
        return {ok: false, error: 'Verbindung zum Server fehlgeschlagen.'};
      }
    },
    [token, user, backendAvailable, buildAuthHeaders],
  );

  const adminGetAuditLog: AuthContextValue['adminGetAuditLog'] = useCallback(async () => {
    if (!user || user.role !== 'admin') {
      return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen das Protokoll einsehen.'};
    }
    if (backendAvailable === false) {
      return listLocalAuditLog(user.id);
    }
    try {
      const res = await fetch('./api/admin/audit', {
        method: 'GET',
        credentials: 'include',
        headers: buildAuthHeaders(token, false),
      });
      const data = await parseJsonSafe<{entries?: AdminAuditEntry[]; error?: string}>(res);
      if (!data || !res.ok || !Array.isArray(data.entries)) {
        return {ok: false, error: data?.error || 'Protokoll konnte nicht geladen werden.'};
      }
      return {ok: true, entries: data.entries};
    } catch {
      return {ok: false, error: 'Verbindung zum Server fehlgeschlagen.'};
    }
  }, [token, user, backendAvailable, buildAuthHeaders]);

  const adminClearAuditLog: AuthContextValue['adminClearAuditLog'] = useCallback(async () => {
    if (!user || user.role !== 'admin') {
      return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen das Protokoll leeren.'};
    }
    if (backendAvailable === false) {
      return clearLocalAuditLog(user.id);
    }
    try {
      const res = await fetch('./api/admin/audit', {
        method: 'DELETE',
        credentials: 'include',
        headers: buildAuthHeaders(token, false),
      });
      const data = await parseJsonSafe<{entries?: AdminAuditEntry[]; error?: string}>(res);
      if (!data || !res.ok || !Array.isArray(data.entries)) {
        return {ok: false, error: data?.error || 'Protokoll konnte nicht geleert werden.'};
      }
      return {ok: true, entries: data.entries};
    } catch {
      return {ok: false, error: 'Verbindung zum Server fehlgeschlagen.'};
    }
  }, [token, user, backendAvailable, buildAuthHeaders]);

  const commitProgress = useCallback(
    (updater: (prev: LearningProgress) => LearningProgress) => {
      if (user) {
        const next = normalizeProgress(updater(normalizeProgress(user.progress)));
        setUser((prev) => (prev ? {...prev, progress: next} : prev));
        if (backendAvailable === false) {
          saveLocalAccountProgress(user.id, next);
        } else {
          void syncProgressToServer(next, token);
        }
      } else {
        setGuestProgress((prev) => {
          const next = normalizeProgress(updater(normalizeProgress(prev)));
          saveGuestProgress(next);
          return next;
        });
      }
    },
    [user, token, backendAvailable, syncProgressToServer],
  );

  const recordSolvedTask = useCallback(
    (category: string, item: string, questionIndex: number, maxCount: number) => {
      const todayKey = toLocalDateKey();
      const topicKey = slug(item);
      commitProgress((prev) => {
        const activeDates = prev.activeDates.includes(todayKey)
          ? prev.activeDates
          : [...prev.activeDates, todayKey];
        const nextMistakes = prev.mistakeLog.filter(
          (m) => !(m.category === category && m.item === item && m.questionIndex === questionIndex),
        );
        return {
          ...prev,
          solved: prev.solved + 1,
          points: prev.points + 6,
          activeDates,
          streakDays: computeStreakStatus(activeDates).streakDays,
          lastTopic: {category, item},
          topicProgress: {
            ...prev.topicProgress,
            [topicKey]: Math.min(maxCount, (prev.topicProgress[topicKey] || 0) + 1),
          },
          mistakeLog: nextMistakes,
        };
      });
    },
    [commitProgress],
  );

  const recordWrongTask = useCallback(
    (category: string, item: string, questionIndex: number) => {
      commitProgress((prev) => {
        const exists = prev.mistakeLog.some(
          (m) => m.category === category && m.item === item && m.questionIndex === questionIndex,
        );
        const nextMistakes = exists
          ? prev.mistakeLog
          : [{category, item, questionIndex}, ...prev.mistakeLog].slice(0, 60);
        return {
          ...prev,
          lastTopic: {category, item},
          mistakeLog: nextMistakes,
        };
      });
    },
    [commitProgress],
  );

  const setLastTopic = useCallback(
    (category: string, item: string) => {
      commitProgress((prev) => {
        if (prev.lastTopic?.category === category && prev.lastTopic?.item === item) {
          return prev;
        }
        return {
          ...prev,
          lastTopic: {category, item},
        };
      });
    },
    [commitProgress],
  );

  const toggleBookmark = useCallback(
    (topicSlug: string) => {
      const exists = progress.bookmarks.includes(topicSlug);
      commitProgress((prev) => ({
        ...prev,
        bookmarks: exists
          ? prev.bookmarks.filter((item) => item !== topicSlug)
          : [...prev.bookmarks, topicSlug],
      }));
      return !exists;
    },
    [progress.bookmarks, commitProgress],
  );

  const setWeeklyGoal = useCallback(
    async (goal: number) => {
      const bounded = Math.min(20, Math.max(1, Math.trunc(goal)));
      if (user) {
        await updateProfile({weeklyGoal: bounded});
      } else {
        commitProgress((prev) => ({...prev, weeklyGoal: bounded}));
      }
    },
    [user, updateProfile, commitProgress],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isSyncing,
        backendAvailable,
        progress,
        streakStatus,
        platformSettings,
        register,
        login,
        logout,
        updateProfile,
        changePassword,
        listUsers,
        updateUserRole,
        adminListUsers,
        adminCreateUser,
        adminUpdateUser,
        adminResetUserPassword,
        adminDeleteUser,
        updatePlatformSettings,
        adminGetAuditLog,
        adminClearAuditLog,
        recordSolvedTask,
        recordWrongTask,
        setLastTopic,
        toggleBookmark,
        setWeeklyGoal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
