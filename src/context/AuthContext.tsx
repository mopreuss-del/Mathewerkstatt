import {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import type {ReactNode} from 'react';
import {slug} from '../data/catalog';
import {
  changeLocalAccountPassword,
  loginLocalAccount,
  logoutLocalSession,
  registerLocalAccount,
  restoreLocalSession,
  saveLocalAccountProgress,
  updateLocalAccountProfile,
} from '../utils/localAccounts';
import {computeStreakStatus, sanitizeDateKeys, toLocalDateKey} from '../utils/streak';
import type {StreakComputation} from '../utils/streak';
import type {LearningProgress, MistakeEntry, UserProfile} from '../types/math';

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
          const sessionRes = await fetch('./api/auth/session', {credentials: 'include'});
          const sessionData = await parseJsonSafe<{authenticated?: boolean; user?: UserProfile}>(
            sessionRes,
          );
          if (!active) return;
          if (sessionRes.ok && sessionData?.authenticated && sessionData.user) {
            setUser(sessionData.user);
          }
          return;
        }
      } catch {
        // Fall through to static browser-local mode
      }
      if (!active) return;
      setBackendAvailable(false);
      const localUser = restoreLocalSession();
      if (localUser) {
        setUser(localUser);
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
            setUser(data.user);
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
      const seedProgress = keepGuestProgress ? guestProgress : DEFAULT_GUEST_PROGRESS;
      const hasServer = await probeBackend();

      if (!hasServer) {
        const res = await registerLocalAccount({
          username,
          password,
          displayName,
          initialProgress: seedProgress,
        });
        if (!res.ok) return res;
        setUser(res.user);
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
            initialProgress: keepGuestProgress ? guestProgress : undefined,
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
          setUser(localRes.user);
          return {ok: true};
        }
        if (!res.ok || !data.token || !data.user) {
          return {ok: false, error: data.error || 'Registrierung fehlgeschlagen.'};
        }
        setBackendAvailable(true);
        setToken(data.token);
        setUser(data.user);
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
        setUser(res.user);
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
          setUser(localRes.user);
          return {ok: true};
        }
        if (!res.ok || !data.token || !data.user) {
          return {ok: false, error: data.error || 'Anmeldung fehlgeschlagen.'};
        }
        setBackendAvailable(true);
        setToken(data.token);
        setUser(data.user);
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
        setUser(localRes.user);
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
        setUser(data.user);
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
        register,
        login,
        logout,
        updateProfile,
        changePassword,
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
