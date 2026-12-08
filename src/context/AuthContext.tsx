import {onAuthStateChanged} from 'firebase/auth';
import type {User as FirebaseUser} from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {ReactNode} from 'react';
import {slug} from '../data/catalog';
import {auth, isFirebaseConfigured} from '../firebase';
import {
  DEFAULT_CLOUD_SETTINGS,
  changeCloudOwnPassword,
  cloudAdminClearAuditLog,
  cloudAdminCreateUser,
  cloudAdminDeleteUser,
  cloudAdminListAuditLog,
  cloudAdminListUsers,
  cloudAdminUpdateSettings,
  cloudAdminUpdateUser,
  ensureCloudProfileForAuthUser,
  ensureGoogleCloudProfile,
  isBootstrappedAdminAccount,
  loadCloudPlatformSettings,
  loadCloudUserProfile,
  loginWithEmailCloud,
  loginWithGoogleCloud,
  logoutCloud,
  refreshCloudVerification,
  registerWithEmailCloud,
  resendCloudVerificationEmail,
  saveCloudProgress,
  sendCloudPasswordReset,
  updateCloudOwnProfile,
} from '../utils/cloudAccounts';
import type {CloudAuthResult} from '../utils/cloudAccounts';
import {computeStreakStatus, sanitizeDateKeys, toLocalDateKey} from '../utils/streak';
import type {StreakComputation} from '../utils/streak';
import {normalizeGradeLevel} from '../data/gradeLevels';
import type {
  AccountSummary,
  AdminAuditEntry,
  AdminUserDetail,
  GradeLevel,
  LearningProgress,
  MistakeEntry,
  PlatformSettings,
  UserProfile,
  UserRole,
} from '../types/math';

function normalizeUserRole(role: unknown): UserRole {
  if (role === 'admin' || role === 'lehrer' || role === 'schueler') return role;
  return 'schueler';
}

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
    ...(lastTopic ? {lastTopic} : {}),
    mistakeLog,
  };
}

function normalizeUserProfile(raw: UserProfile): UserProfile {
  return {
    ...raw,
    role: normalizeUserRole(raw.role),
    gradeLevel: normalizeGradeLevel(raw.gradeLevel),
    progress: normalizeProgress(raw.progress),
  };
}

const GUEST_STORAGE_KEY = 'mathewerkstatt-guest-progress-v2';
const GUEST_GRADE_STORAGE_KEY = 'mathewerkstatt-guest-grade-v1';

function loadGuestGradeLevel(): GradeLevel | null {
  try {
    return normalizeGradeLevel(localStorage.getItem(GUEST_GRADE_STORAGE_KEY));
  } catch {
    return null;
  }
}

function saveGuestGradeLevel(grade: GradeLevel | null): void {
  try {
    if (grade === null) {
      localStorage.removeItem(GUEST_GRADE_STORAGE_KEY);
    } else {
      localStorage.setItem(GUEST_GRADE_STORAGE_KEY, String(grade));
    }
  } catch {
    // Ignore storage quota errors
  }
}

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

interface AuthContextValue {
  user: UserProfile | null;
  isAuthenticated: boolean;
  authReady: boolean;
  cloudEnabled: boolean;
  isSyncing: boolean;
  backendAvailable: boolean | null;
  progress: LearningProgress;
  guestGradeLevel: GradeLevel | null;
  setGuestGradeLevel: (grade: GradeLevel | null) => void;
  streakStatus: StreakComputation;
  platformSettings: PlatformSettings;
  loginWithGoogle: (keepGuestProgress?: boolean) => Promise<CloudAuthResult<{created: boolean}>>;
  register: (payload: {
    email?: string;
    username: string;
    password: string;
    displayName?: string;
    gradeLevel?: GradeLevel | null;
    keepGuestProgress?: boolean;
  }) => Promise<CloudAuthResult<{verificationSent: boolean; hasRealEmail: boolean}>>;
  login: (payload: {identifier: string; password: string}) => Promise<CloudAuthResult>;
  sendPasswordReset: (email: string) => Promise<CloudAuthResult>;
  resendVerificationEmail: () => Promise<CloudAuthResult>;
  refreshVerification: () => Promise<
    CloudAuthResult<{verified: boolean; upgradedToAdmin: boolean}>
  >;
  logout: () => Promise<void>;
  updateProfile: (payload: {
    displayName?: string;
    weeklyGoal?: number;
    gradeLevel?: GradeLevel | null;
  }) => Promise<CloudAuthResult>;
  changePassword: (payload: {
    currentPassword: string;
    newPassword: string;
  }) => Promise<CloudAuthResult>;
  listUsers: () => Promise<CloudAuthResult<{users: AccountSummary[]}>>;
  updateUserRole: (
    targetUserId: string,
    role: UserRole,
  ) => Promise<CloudAuthResult<{account: AccountSummary}>>;
  adminListUsers: () => Promise<CloudAuthResult<{users: AdminUserDetail[]}>>;
  adminCreateUser: (payload: {
    email?: string;
    username: string;
    password: string;
    displayName?: string;
    role: UserRole;
  }) => Promise<CloudAuthResult<{account: AdminUserDetail; verificationSent: boolean}>>;
  adminUpdateUser: (
    targetUserId: string,
    payload: {
      displayName?: string;
      weeklyGoal?: number;
      gradeLevel?: GradeLevel | null;
      role?: UserRole;
      resetProgress?: boolean;
    },
  ) => Promise<CloudAuthResult<{account: AdminUserDetail}>>;
  adminDeleteUser: (targetUserId: string) => Promise<CloudAuthResult>;
  updatePlatformSettings: (
    nextSettings: Partial<PlatformSettings>,
  ) => Promise<CloudAuthResult<{settings: PlatformSettings}>>;
  adminGetAuditLog: () => Promise<CloudAuthResult<{entries: AdminAuditEntry[]}>>;
  adminClearAuditLog: () => Promise<CloudAuthResult<{entries: AdminAuditEntry[]}>>;
  recordSolvedTask: (category: string, item: string, questionIndex: number, maxCount: number) => void;
  recordWrongTask: (category: string, item: string, questionIndex: number) => void;
  setLastTopic: (category: string, item: string) => void;
  toggleBookmark: (topicSlug: string) => boolean;
  setWeeklyGoal: (goal: number) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({children}: {children: ReactNode}) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [guestProgress, setGuestProgress] = useState<LearningProgress>(loadGuestProgress);
  const [guestGradeLevel, setGuestGradeLevelState] = useState<GradeLevel | null>(loadGuestGradeLevel);
  const [isSyncing, setIsSyncing] = useState(false);

  const setGuestGradeLevel = useCallback((grade: GradeLevel | null) => {
    const normalized = normalizeGradeLevel(grade);
    setGuestGradeLevelState(normalized);
    saveGuestGradeLevel(normalized);
  }, []);
  const [platformSettings, setPlatformSettings] =
    useState<PlatformSettings>(DEFAULT_CLOUD_SETTINGS);

  const authOpInFlightRef = useRef(false);
  const pendingSaveTimerRef = useRef<number | null>(null);
  const pendingSavePayloadRef = useRef<{uid: string; progress: LearningProgress} | null>(null);

  const progress = useMemo(
    () => normalizeProgress(user ? user.progress : guestProgress),
    [user, guestProgress],
  );

  const streakStatus = useMemo(
    () => computeStreakStatus(progress.activeDates),
    [progress.activeDates],
  );

  const flushPendingProgressSave = useCallback(async () => {
    if (pendingSaveTimerRef.current !== null) {
      window.clearTimeout(pendingSaveTimerRef.current);
      pendingSaveTimerRef.current = null;
    }
    const pending = pendingSavePayloadRef.current;
    if (!pending) return;
    pendingSavePayloadRef.current = null;
    if (!auth.currentUser || auth.currentUser.uid !== pending.uid) return;
    setIsSyncing(true);
    try {
      await saveCloudProgress(pending.uid, pending.progress);
    } catch {
      // Structured Firestore error already logged by handleFirestoreError
    } finally {
      setIsSyncing(false);
    }
  }, []);

  const scheduleProgressSave = useCallback(
    (uid: string, nextProgress: LearningProgress) => {
      pendingSavePayloadRef.current = {uid, progress: nextProgress};
      if (pendingSaveTimerRef.current !== null) {
        window.clearTimeout(pendingSaveTimerRef.current);
      }
      pendingSaveTimerRef.current = window.setTimeout(() => {
        void flushPendingProgressSave();
      }, 1000);
    },
    [flushPendingProgressSave],
  );

  // Flush any buffered progress update when tab goes hidden
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void flushPendingProgressSave();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [flushPendingProgressSave]);

  // Load global platform settings once on boot
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    let active = true;
    (async () => {
      try {
        const settings = await loadCloudPlatformSettings();
        if (active) setPlatformSettings(settings);
      } catch {
        // Keep defaults if offline
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Subscribe to Firebase Auth state changes
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthReady(true);
      return;
    }
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      setFirebaseUser(fbUser);
      if (authOpInFlightRef.current) {
        return;
      }
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }
      try {
        const loaded = await loadCloudUserProfile(fbUser);
        if (!active) return;
        if (loaded) {
          setUser(normalizeUserProfile(loaded.profile));
        } else if (fbUser.providerData.some((p) => p.providerId === 'google.com')) {
          const ensured = await ensureGoogleCloudProfile(fbUser);
          if (!active) return;
          if (ensured.ok) {
            setUser(normalizeUserProfile(ensured.user));
          } else {
            setUser(null);
          }
        } else if (isBootstrappedAdminAccount(fbUser)) {
          const ensured = await ensureCloudProfileForAuthUser(fbUser, 'password');
          if (!active) return;
          if (ensured.ok) {
            setUser(normalizeUserProfile(ensured.user));
          } else {
            setUser(null);
          }
        } else {
          // Account document was deleted by an Admin -> end stale session
          await logoutCloud().catch(() => undefined);
          if (active) setUser(null);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setAuthReady(true);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Auto-detect email verification (and automatic Admin activation) when returning to the tab
  useEffect(() => {
    if (!isFirebaseConfigured || !user?.email || user.emailVerified) return;
    let active = true;
    let lastCheckedAt = 0;
    const checkNow = async () => {
      const now = Date.now();
      if (now - lastCheckedAt < 5000) return;
      lastCheckedAt = now;
      if (!auth.currentUser || authOpInFlightRef.current) return;
      const res = await refreshCloudVerification();
      if (!active || !res.ok) return;
      if (res.verified || res.upgradedToAdmin) {
        setFirebaseUser(auth.currentUser);
        setUser(normalizeUserProfile(res.user));
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkNow();
      }
    };
    const handleFocus = () => {
      void checkNow();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
    };
  }, [user?.email, user?.emailVerified]);

  const loginWithGoogle: AuthContextValue['loginWithGoogle'] = useCallback(
    async (keepGuestProgress = true) => {
      if (!isFirebaseConfigured) {
        return {ok: false, error: 'Die Cloud-Datenbank ist nicht konfiguriert.'};
      }
      authOpInFlightRef.current = true;
      try {
        const seed = keepGuestProgress ? guestProgress : undefined;
        const res = await loginWithGoogleCloud(seed);
        if (!res.ok) return res;
        setFirebaseUser(auth.currentUser);
        setUser(normalizeUserProfile(res.user));
        setAuthReady(true);
        return {ok: true, created: res.created};
      } finally {
        authOpInFlightRef.current = false;
      }
    },
    [guestProgress],
  );

  const register: AuthContextValue['register'] = useCallback(
    async ({email, username, password, displayName, gradeLevel, keepGuestProgress}) => {
      if (!isFirebaseConfigured) {
        return {ok: false, error: 'Die Cloud-Datenbank ist nicht konfiguriert.'};
      }
      authOpInFlightRef.current = true;
      try {
        const res = await registerWithEmailCloud({
          email,
          username,
          password,
          displayName,
          gradeLevel: gradeLevel !== undefined ? gradeLevel : guestGradeLevel,
          initialProgress: keepGuestProgress ? guestProgress : undefined,
        });
        if (!res.ok) return res;
        setFirebaseUser(auth.currentUser);
        setUser(normalizeUserProfile(res.user));
        setAuthReady(true);
        return {
          ok: true,
          verificationSent: res.verificationSent,
          hasRealEmail: res.hasRealEmail,
        };
      } finally {
        authOpInFlightRef.current = false;
      }
    },
    [guestProgress, guestGradeLevel],
  );

  const login: AuthContextValue['login'] = useCallback(async ({identifier, password}) => {
    if (!isFirebaseConfigured) {
      return {ok: false, error: 'Die Cloud-Datenbank ist nicht konfiguriert.'};
    }
    authOpInFlightRef.current = true;
    try {
      const res = await loginWithEmailCloud({identifier, password});
      if (!res.ok) return res;
      setFirebaseUser(auth.currentUser);
      setUser(normalizeUserProfile(res.user));
      setAuthReady(true);
      return {ok: true};
    } finally {
      authOpInFlightRef.current = false;
    }
  }, []);

  const sendPasswordReset: AuthContextValue['sendPasswordReset'] = useCallback(async (email) => {
    if (!isFirebaseConfigured) {
      return {ok: false, error: 'Die Cloud-Datenbank ist nicht konfiguriert.'};
    }
    return sendCloudPasswordReset(email);
  }, []);

  const resendVerificationEmail: AuthContextValue['resendVerificationEmail'] = useCallback(
    async () => {
      if (!isFirebaseConfigured) {
        return {ok: false, error: 'Die Cloud-Datenbank ist nicht konfiguriert.'};
      }
      return resendCloudVerificationEmail();
    },
    [],
  );

  const refreshVerification: AuthContextValue['refreshVerification'] = useCallback(async () => {
    if (!isFirebaseConfigured) {
      return {ok: false, error: 'Die Cloud-Datenbank ist nicht konfiguriert.'};
    }
    const res = await refreshCloudVerification();
    if (!res.ok) return res;
    setFirebaseUser(auth.currentUser);
    setUser(normalizeUserProfile(res.user));
    return {
      ok: true,
      verified: res.verified,
      upgradedToAdmin: res.upgradedToAdmin,
    };
  }, []);

  const logout = useCallback(async () => {
    await flushPendingProgressSave();
    setUser(null);
    setFirebaseUser(null);
    try {
      await logoutCloud();
    } catch {
      // Ignore network errors on sign-out
    }
  }, [flushPendingProgressSave]);

  const updateProfile: AuthContextValue['updateProfile'] = useCallback(
    async (payload) => {
      const fbUser = auth.currentUser || firebaseUser;
      if (!user || !fbUser) {
        return {ok: false, error: 'Bitte melde dich zuerst an.'};
      }
      await flushPendingProgressSave();
      const res = await updateCloudOwnProfile(fbUser, payload);
      if (!res.ok) return res;
      setUser(normalizeUserProfile(res.user));
      return {ok: true};
    },
    [user, firebaseUser, flushPendingProgressSave],
  );

  const changePassword: AuthContextValue['changePassword'] = useCallback(
    async ({currentPassword, newPassword}) => {
      if (!user || !auth.currentUser) {
        return {ok: false, error: 'Bitte melde dich zuerst an.'};
      }
      return changeCloudOwnPassword(currentPassword, newPassword);
    },
    [user],
  );

  const adminListUsers: AuthContextValue['adminListUsers'] = useCallback(async () => {
    if (!user || user.role !== 'admin') {
      return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen die Kontoliste einsehen.'};
    }
    return cloudAdminListUsers();
  }, [user]);

  const listUsers: AuthContextValue['listUsers'] = useCallback(async () => {
    const res = await adminListUsers();
    if (!res.ok) return res;
    const summaries: AccountSummary[] = res.users.map((u) => ({
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      role: u.role,
      gradeLevel: u.gradeLevel ?? null,
      createdAt: u.createdAt,
      solved: u.solved,
      points: u.points,
    }));
    return {ok: true, users: summaries};
  }, [adminListUsers]);

  const adminCreateUser: AuthContextValue['adminCreateUser'] = useCallback(
    async (payload) => {
      if (!user || user.role !== 'admin') {
        return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen Konten anlegen.'};
      }
      return cloudAdminCreateUser(user.id, user.username, payload);
    },
    [user],
  );

  const adminUpdateUser: AuthContextValue['adminUpdateUser'] = useCallback(
    async (targetUserId, payload) => {
      if (!user || user.role !== 'admin') {
        return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen Konten bearbeiten.'};
      }
      if (targetUserId === user.id) {
        await flushPendingProgressSave();
      }
      const res = await cloudAdminUpdateUser(user.id, user.username, targetUserId, payload);
      if (res.ok && targetUserId === user.id && auth.currentUser) {
        const refreshed = await loadCloudUserProfile(auth.currentUser);
        if (refreshed) setUser(normalizeUserProfile(refreshed.profile));
      }
      return res;
    },
    [user, flushPendingProgressSave],
  );

  const updateUserRole: AuthContextValue['updateUserRole'] = useCallback(
    async (targetUserId, role) => {
      const res = await adminUpdateUser(targetUserId, {role});
      if (!res.ok) return res;
      const acc = res.account;
      return {
        ok: true,
        account: {
          id: acc.id,
          username: acc.username,
          displayName: acc.displayName,
          role: acc.role,
          createdAt: acc.createdAt,
          solved: acc.solved,
          points: acc.points,
        },
      };
    },
    [adminUpdateUser],
  );



  const adminDeleteUser: AuthContextValue['adminDeleteUser'] = useCallback(
    async (targetUserId) => {
      if (!user || user.role !== 'admin') {
        return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen Konten löschen.'};
      }
      return cloudAdminDeleteUser(user.id, user.username, targetUserId);
    },
    [user],
  );

  const updatePlatformSettings: AuthContextValue['updatePlatformSettings'] = useCallback(
    async (nextSettings) => {
      if (!user || user.role !== 'admin') {
        return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen Einstellungen ändern.'};
      }
      const res = await cloudAdminUpdateSettings(user.id, user.username, nextSettings);
      if (res.ok) {
        setPlatformSettings(res.settings);
      }
      return res;
    },
    [user],
  );

  const adminGetAuditLog: AuthContextValue['adminGetAuditLog'] = useCallback(async () => {
    if (!user || user.role !== 'admin') {
      return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen das Protokoll einsehen.'};
    }
    return cloudAdminListAuditLog();
  }, [user]);

  const adminClearAuditLog: AuthContextValue['adminClearAuditLog'] = useCallback(async () => {
    if (!user || user.role !== 'admin') {
      return {ok: false, error: 'Nur Konten mit Admin-Rechten dürfen das Protokoll leeren.'};
    }
    return cloudAdminClearAuditLog(user.id, user.username);
  }, [user]);

  const commitProgress = useCallback(
    (updater: (prev: LearningProgress) => LearningProgress) => {
      if (user) {
        setUser((prev) => {
          if (!prev) return prev;
          const base = normalizeProgress(prev.progress);
          const next = normalizeProgress(updater(base));
          if (JSON.stringify(base) === JSON.stringify(next)) {
            return prev;
          }
          scheduleProgressSave(prev.id, next);
          return {...prev, progress: next};
        });
      } else {
        setGuestProgress((prev) => {
          const base = normalizeProgress(prev);
          const next = normalizeProgress(updater(base));
          if (JSON.stringify(base) === JSON.stringify(next)) {
            return prev;
          }
          saveGuestProgress(next);
          return next;
        });
      }
    },
    [user, scheduleProgressSave],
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
        authReady,
        cloudEnabled: isFirebaseConfigured,
        isSyncing,
        backendAvailable: isFirebaseConfigured,
        progress,
        guestGradeLevel,
        setGuestGradeLevel,
        streakStatus,
        platformSettings,
        loginWithGoogle,
        register,
        login,
        sendPasswordReset,
        resendVerificationEmail,
        refreshVerification,
        logout,
        updateProfile,
        changePassword,
        listUsers,
        updateUserRole,
        adminListUsers,
        adminCreateUser,
        adminUpdateUser,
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
