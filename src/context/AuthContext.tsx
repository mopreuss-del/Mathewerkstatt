import {createContext, useCallback, useContext, useState} from 'react';
import type {ReactNode} from 'react';
import type {LearningProgress, UserProfile} from '../types/math';

const GUEST_STORAGE_KEY = 'mathewerkstatt-guest-progress-v1';

const DEFAULT_GUEST_PROGRESS: LearningProgress = {
  solved: 18,
  points: 120,
  weeklyGoal: 5,
  streakDays: 3,
  bookmarks: [],
  topicProgress: {
    bruchregeln: 2,
  },
};

function loadGuestProgress(): LearningProgress {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return DEFAULT_GUEST_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<LearningProgress>;
    return {
      solved: typeof parsed.solved === 'number' ? parsed.solved : DEFAULT_GUEST_PROGRESS.solved,
      points: typeof parsed.points === 'number' ? parsed.points : DEFAULT_GUEST_PROGRESS.points,
      weeklyGoal: typeof parsed.weeklyGoal === 'number' ? parsed.weeklyGoal : DEFAULT_GUEST_PROGRESS.weeklyGoal,
      streakDays: typeof parsed.streakDays === 'number' ? parsed.streakDays : DEFAULT_GUEST_PROGRESS.streakDays,
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      topicProgress:
        parsed.topicProgress && typeof parsed.topicProgress === 'object'
          ? parsed.topicProgress
          : DEFAULT_GUEST_PROGRESS.topicProgress,
    };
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

interface AuthContextValue {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isSyncing: boolean;
  progress: LearningProgress;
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
  recordSolvedTask: (topicSlug: string, maxCount: number) => void;
  toggleBookmark: (topicSlug: string) => boolean;
  setWeeklyGoal: (goal: number) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({children}: {children: ReactNode}) {
  // Session token is kept strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [guestProgress, setGuestProgress] = useState<LearningProgress>(loadGuestProgress);
  const [isSyncing, setIsSyncing] = useState(false);

  const progress = user ? user.progress : guestProgress;

  const syncProgressToServer = useCallback(
    async (nextProgress: LearningProgress, activeToken: string) => {
      setIsSyncing(true);
      try {
        const res = await fetch('/api/profile/progress', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${activeToken}`,
          },
          body: JSON.stringify(nextProgress),
        });
        if (res.ok) {
          const data = (await res.json()) as {user: UserProfile};
          setUser(data.user);
        }
      } catch {
        // Keep optimistic state if offline briefly
      } finally {
        setIsSyncing(false);
      }
    },
    [],
  );

  const register: AuthContextValue['register'] = useCallback(
    async ({username, password, displayName, keepGuestProgress}) => {
      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            username,
            password,
            displayName,
            initialProgress: keepGuestProgress ? guestProgress : undefined,
          }),
        });
        const data = (await res.json()) as {token?: string; user?: UserProfile; error?: string};
        if (!res.ok || !data.token || !data.user) {
          return {ok: false, error: data.error || 'Registrierung fehlgeschlagen.'};
        }
        setToken(data.token);
        setUser(data.user);
        return {ok: true};
      } catch {
        return {ok: false, error: 'Verbindung zum Server fehlgeschlagen.'};
      }
    },
    [guestProgress],
  );

  const login: AuthContextValue['login'] = useCallback(async ({username, password}) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({username, password}),
      });
      const data = (await res.json()) as {token?: string; user?: UserProfile; error?: string};
      if (!res.ok || !data.token || !data.user) {
        return {ok: false, error: data.error || 'Anmeldung fehlgeschlagen.'};
      }
      setToken(data.token);
      setUser(data.user);
      return {ok: true};
    } catch {
      return {ok: false, error: 'Verbindung zum Server fehlgeschlagen.'};
    }
  }, []);

  const logout = useCallback(async () => {
    const activeToken = token;
    setToken(null);
    setUser(null);
    if (activeToken) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: {Authorization: `Bearer ${activeToken}`},
        });
      } catch {
        // Ignore network errors on logout
      }
    }
  }, [token]);

  const updateProfile: AuthContextValue['updateProfile'] = useCallback(
    async (payload) => {
      if (!token || !user) {
        return {ok: false, error: 'Bitte melde dich zuerst an.'};
      }
      try {
        const res = await fetch('/api/profile', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as {user?: UserProfile; error?: string};
        if (!res.ok || !data.user) {
          return {ok: false, error: data.error || 'Profil konnte nicht aktualisiert werden.'};
        }
        setUser(data.user);
        return {ok: true};
      } catch {
        return {ok: false, error: 'Verbindung zum Server fehlgeschlagen.'};
      }
    },
    [token, user],
  );

  const commitProgress = useCallback(
    (updater: (prev: LearningProgress) => LearningProgress) => {
      if (user && token) {
        const next = updater(user.progress);
        setUser((prev) => (prev ? {...prev, progress: next} : prev));
        void syncProgressToServer(next, token);
      } else {
        setGuestProgress((prev) => {
          const next = updater(prev);
          saveGuestProgress(next);
          return next;
        });
      }
    },
    [user, token, syncProgressToServer],
  );

  const recordSolvedTask = useCallback(
    (topicSlug: string, maxCount: number) => {
      commitProgress((prev) => ({
        ...prev,
        solved: prev.solved + 1,
        points: prev.points + 6,
        topicProgress: {
          ...prev.topicProgress,
          [topicSlug]: Math.min(maxCount, (prev.topicProgress[topicSlug] || 0) + 1),
        },
      }));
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
      if (user && token) {
        await updateProfile({weeklyGoal: bounded});
      } else {
        commitProgress((prev) => ({...prev, weeklyGoal: bounded}));
      }
    },
    [user, token, updateProfile, commitProgress],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user && token),
        isSyncing,
        progress,
        register,
        login,
        logout,
        updateProfile,
        recordSolvedTask,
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
