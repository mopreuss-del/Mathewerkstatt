import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  ExternalLink,
  GraduationCap,
  KeyRound,
  LogOut,
  Mail,
  MailCheck,
  RefreshCw,
  Shield,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import {catalog, questionCount, slug} from '../data/catalog';
import {useAuth} from '../context/AuthContext';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  FIREBASE_CONSOLE_AUTH_PROVIDERS_URL,
  FIREBASE_CONSOLE_AUTH_SETTINGS_URL,
  isValidEmailFormat,
} from '../utils/cloudAccounts';
import {GlassSegmentedControl} from './GlassSegmentedControl';
import {
  GRADE_LEVELS,
  formatGradeLabel,
  formatGradeShort,
  normalizeGradeLevel,
  type EffectiveGradeInfo,
} from '../data/gradeLevels';
import type {AccountSummary, AuthModalMode, CategoryTint, GradeLevel, UserRole} from '../types/math';

const ROLE_META: Record<UserRole, {label: string; badgeClass: string}> = {
  admin: {
    label: 'Admin',
    badgeClass: 'bg-accent-soft text-accent border border-accent/25',
  },
  lehrer: {
    label: 'Lehrer',
    badgeClass: 'bg-indigo-soft text-indigo-math border border-indigo-math/25',
  },
  schueler: {
    label: 'Schüler',
    badgeClass: 'bg-surface-muted text-ink-muted border border-border',
  },
};

function RoleIcon({role, className}: {role: UserRole; className?: string}) {
  if (role === 'admin') return <Shield className={className} aria-hidden="true" />;
  if (role === 'lehrer') return <GraduationCap className={className} aria-hidden="true" />;
  return <User className={className} aria-hidden="true" />;
}

interface AuthModalProps {
  mode: AuthModalMode;
  onChangeMode: (mode: AuthModalMode) => void;
  onClose: () => void;
  effectiveGradeInfo?: EffectiveGradeInfo;
  onOpenTeacherPanel?: () => void;
  onOpenAdminPanel?: () => void;
  onNotify: (message: string) => void;
}

const STAT_BAR_COLORS: Record<CategoryTint, string> = {
  indigo: 'bg-indigo-math',
  emerald: 'bg-emerald-ok',
  terracotta: 'bg-accent',
  slate: 'bg-ink',
};

export function AuthModal({
  mode,
  onChangeMode,
  onClose,
  effectiveGradeInfo,
  onOpenTeacherPanel,
  onOpenAdminPanel,
  onNotify,
}: AuthModalProps) {
  const {
    user,
    isAuthenticated,
    progress,
    guestGradeLevel,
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
  } = useAuth();

  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [regGradeLevel, setRegGradeLevel] = useState<GradeLevel | null>(null);
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [keepGuestProgress, setKeepGuestProgress] = useState(true);

  const [resetMode, setResetMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState<'check' | 'resend' | null>(null);

  const [editDisplayName, setEditDisplayName] = useState('');
  const [editGoal, setEditGoal] = useState(5);
  const [editGradeLevel, setEditGradeLevel] = useState<GradeLevel | null>(null);

  const [passwordSectionOpen, setPasswordSectionOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirm, setNewPasswordConfirm] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const [managedAccounts, setManagedAccounts] = useState<AccountSummary[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountsError, setAccountsError] = useState<string | null>(null);
  const [accountFilter, setAccountFilter] = useState('');
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const closeRef = useRef<HTMLButtonElement>(null);

  const loadManagedAccounts = useCallback(async () => {
    setAccountsLoading(true);
    setAccountsError(null);
    const res = await listUsers();
    setAccountsLoading(false);
    if (!res.ok) {
      setAccountsError(res.error);
      return;
    }
    setManagedAccounts(res.users);
  }, [listUsers]);

  useEffect(() => {
    if (!mode) return;
    setError(null);
    setErrorCode(null);
    setStatusMessage(null);
    setPasswordSuccess(null);
    setAccountsError(null);
    setResetMode(false);
    if (user) {
      setEditDisplayName(user.displayName);
      setEditGoal(user.progress.weeklyGoal);
      setEditGradeLevel(normalizeGradeLevel(user.gradeLevel));
      if (user.role === 'admin') {
        void loadManagedAccounts();
      } else {
        setManagedAccounts([]);
      }
    } else {
      setRegGradeLevel(normalizeGradeLevel(guestGradeLevel));
      setManagedAccounts([]);
    }
    closeRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mode, user, guestGradeLevel, onClose, loadManagedAccounts]);

  const topicStats = useMemo(() => {
    return catalog.map((group) => {
      const totalTasks = group.items.reduce((sum, itm) => sum + questionCount(group.name, itm), 0);
      const solvedTasks = group.items.reduce(
        (sum, itm) =>
          sum + Math.min(questionCount(group.name, itm), progress.topicProgress[slug(itm)] || 0),
        0,
      );
      const pct = Math.min(100, Math.round((solvedTasks / Math.max(1, totalTasks)) * 100));
      return {
        name: group.name,
        tint: group.tint,
        solvedTasks,
        totalTasks,
        pct,
      };
    });
  }, [progress.topicProgress]);

  const visibleAccounts = useMemo(() => {
    const q = accountFilter.trim().toLowerCase();
    if (!q) return managedAccounts;
    return managedAccounts.filter(
      (acc) =>
        acc.username.toLowerCase().includes(q) ||
        acc.displayName.toLowerCase().includes(q) ||
        ROLE_META[acc.role].label.toLowerCase().includes(q),
    );
  }, [managedAccounts, accountFilter]);

  if (!mode) return null;

  const activeTab: 'login' | 'register' | 'profile' = isAuthenticated
    ? 'profile'
    : mode === 'register'
      ? 'register'
      : 'login';

  const isPendingOwnerAdmin = Boolean(
    user?.email &&
      !user.emailVerified &&
      user.email.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL,
  );

  const handleGoogleSignIn = async () => {
    setError(null);
    setErrorCode(null);
    setStatusMessage(null);
    setSubmitting(true);
    const result = await loginWithGoogle(keepGuestProgress);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error);
      setErrorCode(result.code ?? null);
      return;
    }
    onNotify(
      result.created
        ? 'Cloud-Profil mit Google erstellt und gespeichert.'
        : 'Erfolgreich in der Cloud angemeldet.',
    );
    onClose();
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setErrorCode(null);
    setStatusMessage(null);
    const trimmed = loginIdentifier.trim();
    if (!trimmed) {
      setError('Bitte gib deinen Benutzernamen oder deine E-Mail-Adresse ein.');
      return;
    }
    if (trimmed.includes('@') && !isValidEmailFormat(trimmed)) {
      setError('Bitte gib eine gültige E-Mail-Adresse ein.');
      return;
    }
    if (!password) {
      setError('Bitte gib dein Passwort ein.');
      return;
    }
    setSubmitting(true);
    const result = await login({identifier: trimmed, password});
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error);
      setErrorCode(result.code ?? null);
      return;
    }
    setPassword('');
    setPasswordConfirm('');
    onNotify('Erfolgreich in der Cloud angemeldet.');
    onClose();
  };

  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setErrorCode(null);
    setStatusMessage(null);
    const trimmedEmail = resetEmail.trim();
    if (!isValidEmailFormat(trimmedEmail)) {
      setError('Bitte gib eine gültige E-Mail-Adresse ein.');
      return;
    }
    setSubmitting(true);
    const result = await sendPasswordReset(trimmedEmail);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error);
      setErrorCode(result.code ?? null);
      return;
    }
    setLoginIdentifier(trimmedEmail);
    setResetMode(false);
    setStatusMessage(
      `Falls ein Konto für ${trimmedEmail} existiert, wurde ein Link zum Zurücksetzen des Passworts gesendet (prüfe ggf. den Spam-Ordner).`,
    );
    onNotify('Passwort-Reset-E-Mail gesendet.');
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setErrorCode(null);
    setStatusMessage(null);
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedUser = username.trim();

    if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(trimmedUser)) {
      setError('Benutzername: 3–24 Zeichen (Buchstaben, Zahlen, _, ., -).');
      return;
    }
    if (trimmedEmail && !isValidEmailFormat(trimmedEmail)) {
      setError('Bitte gib eine gültige E-Mail-Adresse ein oder lasse das Feld leer.');
      return;
    }
    if (password.length < 8) {
      setError('Das Passwort muss mindestens 8 Zeichen lang sein.');
      return;
    }
    if (password !== passwordConfirm) {
      setError('Die beiden Passwörter stimmen nicht überein.');
      return;
    }

    setSubmitting(true);
    const result = await register({
      email: trimmedEmail || undefined,
      username: trimmedUser,
      password,
      displayName: displayName.trim() || trimmedUser,
      gradeLevel: regGradeLevel,
      keepGuestProgress,
    });
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error);
      setErrorCode(result.code ?? null);
      return;
    }
    setPassword('');
    setPasswordConfirm('');

    if (trimmedEmail === BOOTSTRAPPED_ADMIN_EMAIL) {
      onNotify(
        result.verificationSent
          ? 'Konto erstellt! Bestätige deine E-Mail für Admin-Rechte.'
          : 'Konto erstellt! Bestätige deine E-Mail im Profil für Admin-Rechte.',
      );
      onChangeMode('profile');
      return;
    }

    onNotify(
      result.hasRealEmail && result.verificationSent
        ? 'Cloud-Profil erstellt. Bestätigungslink wurde an deine E-Mail gesendet.'
        : 'Cloud-Profil erstellt und sicher gespeichert.',
    );
    onClose();
  };

  const handleCheckVerification = async () => {
    setError(null);
    setStatusMessage(null);
    setVerifyBusy('check');
    const result = await refreshVerification();
    setVerifyBusy(null);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (result.upgradedToAdmin) {
      setStatusMessage('E-Mail bestätigt – deine Admin-Rechte wurden automatisch aktiviert!');
      onNotify('Admin-Rechte aktiviert!');
      void loadManagedAccounts();
    } else if (result.verified) {
      setStatusMessage('Deine E-Mail-Adresse ist jetzt bestätigt.');
      onNotify('E-Mail-Adresse bestätigt.');
    } else {
      setStatusMessage(
        'Noch nicht bestätigt. Bitte öffne zuerst den Link in deinem Postfach (ggf. Spam-Ordner) und klicke dann erneut.',
      );
    }
  };

  const handleResendVerification = async () => {
    setError(null);
    setStatusMessage(null);
    setVerifyBusy('resend');
    const result = await resendVerificationEmail();
    setVerifyBusy(null);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setStatusMessage(
      `Ein neuer Bestätigungslink wurde an ${user?.email || 'deine E-Mail-Adresse'} gesendet.`,
    );
    onNotify('Bestätigungslink erneut gesendet.');
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const result = await updateProfile({
      displayName: editDisplayName.trim() || user?.username,
      weeklyGoal: editGoal,
      gradeLevel: editGradeLevel,
    });
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onNotify(
      editGradeLevel
        ? `Profil aktualisiert (${formatGradeLabel(editGradeLevel)}).`
        : 'Profil aktualisiert (alle Jahrgänge).',
    );
    onClose();
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPasswordSuccess(null);

    if (!currentPassword) {
      setError('Bitte gib zuerst dein aktuelles Passwort ein.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Das neue Passwort muss mindestens 8 Zeichen lang sein.');
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      setError('Die neuen Passwörter stimmen nicht überein.');
      return;
    }

    setSubmitting(true);
    const result = await changePassword({currentPassword, newPassword});
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }

    setCurrentPassword('');
    setNewPassword('');
    setNewPasswordConfirm('');
    setPasswordSuccess('Dein Passwort wurde erfolgreich geändert.');
    onNotify('Passwort aktualisiert.');
  };

  const handleRoleChange = async (targetUserId: string, nextRole: UserRole) => {
    setAccountsError(null);
    setUpdatingRoleId(targetUserId);
    const result = await updateUserRole(targetUserId, nextRole);
    setUpdatingRoleId(null);
    if (!result.ok) {
      setAccountsError(result.error);
      return;
    }
    setManagedAccounts((prev) =>
      prev.map((acc) => (acc.id === targetUserId ? result.account : acc)),
    );
    onNotify(`Rang von @${result.account.username} auf ${ROLE_META[nextRole].label} geändert.`);
  };

  const handleLogout = async () => {
    await logout();
    setLoginIdentifier('');
    setEmail('');
    setUsername('');
    setPassword('');
    setPasswordSectionOpen(false);
    setManagedAccounts([]);
    setAccountFilter('');
    onNotify('Du wurdest abgemeldet.');
    onClose();
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 glass-backdrop flex items-center justify-center overflow-y-auto p-3 sm:p-4"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="authModalTitle"
        className="w-full max-w-lg max-h-[90dvh] my-auto overflow-y-auto editorial-scroll glass-modal rounded-[22px] sm:rounded-[24px] p-4 sm:p-6"
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase block mb-1">
              Benutzerprofil
            </span>
            <h2 id="authModalTitle" className="font-display font-extrabold text-xl text-ink">
              {activeTab === 'profile'
                ? 'Dein Lernprofil'
                : activeTab === 'register'
                  ? 'Konto erstellen'
                  : resetMode
                    ? 'Passwort zurücksetzen'
                    : 'Anmelden'}
            </h2>
          </div>

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="w-9 h-9 rounded-xl glass-control grid place-items-center text-ink-muted hover:text-ink transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {activeTab !== 'profile' && (
          <div className="mb-5">
            <GlassSegmentedControl
              ariaLabel="Anmelden oder Konto erstellen"
              size="md"
              tone="light"
              value={activeTab}
              onChange={(next) => {
                setError(null);
                setErrorCode(null);
                setStatusMessage(null);
                setResetMode(false);
                onChangeMode(next);
              }}
              options={[
                {value: 'login', label: 'Anmelden'},
                {value: 'register', label: 'Konto erstellen'},
              ]}
            />
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-coral-soft px-3.5 py-2.5 text-xs text-coral-err space-y-1.5"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
            {errorCode === 'password-provider-disabled' && (
              <a
                href={FIREBASE_CONSOLE_AUTH_PROVIDERS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 pl-6 font-semibold underline hover:opacity-80"
              >
                <span>E-Mail/Passwort in Firebase Console aktivieren</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            )}
            {errorCode === 'unauthorized-domain' && (
              <a
                href={FIREBASE_CONSOLE_AUTH_SETTINGS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 pl-6 font-semibold underline hover:opacity-80"
              >
                <span>Domain in Firebase Console freigeben</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            )}
          </div>
        )}

        {(statusMessage || passwordSuccess) && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-emerald-200 bg-emerald-soft px-3.5 py-2.5 text-xs text-emerald-ok flex items-start gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{statusMessage || passwordSuccess}</span>
          </div>
        )}

        {activeTab === 'login' && !resetMode && (
          <form onSubmit={handleLoginSubmit} className="space-y-3.5">
            <div>
              <label
                htmlFor="loginIdentifier"
                className="block text-xs font-medium text-ink-muted mb-1"
              >
                Benutzername oder E-Mail-Adresse
              </label>
              <div className="relative">
                {loginIdentifier.includes('@') ? (
                  <Mail
                    className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                ) : (
                  <User
                    className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                )}
                <input
                  id="loginIdentifier"
                  type="text"
                  autoComplete="username"
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="z. B. lena.mathe oder name@beispiel.de"
                  className="w-full h-11 rounded-xl border border-border bg-canvas pl-9 pr-3 text-sm text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="loginPassword" className="text-xs font-medium text-ink-muted">
                  Passwort
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setErrorCode(null);
                    setStatusMessage(null);
                    setResetEmail(loginIdentifier.includes('@') ? loginIdentifier.trim() : '');
                    setResetMode(true);
                  }}
                  className="text-[11px] font-medium text-accent hover:text-accent-hover transition-colors"
                >
                  Passwort vergessen?
                </button>
              </div>
              <div className="relative">
                <KeyRound
                  className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="loginPassword"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mindestens 8 Zeichen"
                  className="w-full h-11 rounded-xl border border-border bg-canvas pl-9 pr-3 text-sm text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-xl bg-ink text-white hover:bg-ink/90 disabled:opacity-60 text-xs font-semibold transition-colors"
            >
              {submitting ? 'Wird geprüft …' : 'Anmelden'}
            </button>
          </form>
        )}

        {activeTab === 'login' && resetMode && (
          <form onSubmit={handlePasswordResetSubmit} className="space-y-3.5">
            <p className="text-xs text-ink-muted leading-relaxed">
              Gib die hinterlegte E-Mail-Adresse deines Kontos ein. Wir schicken dir einen Link für
              ein neues Passwort. (Nur möglich, wenn beim Konto eine E-Mail-Adresse angegeben wurde.)
            </p>
            <div>
              <label htmlFor="resetEmail" className="block text-xs font-medium text-ink-muted mb-1">
                E-Mail-Adresse
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="resetEmail"
                  type="email"
                  autoComplete="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="name@beispiel.de"
                  className="w-full h-11 rounded-xl border border-border bg-canvas pl-9 pr-3 text-sm text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 h-11 rounded-xl bg-ink text-white hover:bg-ink/90 disabled:opacity-60 text-xs font-semibold transition-colors"
              >
                {submitting ? 'Wird gesendet …' : 'Reset-Link senden'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setErrorCode(null);
                  setResetMode(false);
                }}
                className="h-11 px-4 rounded-xl border border-border text-xs font-semibold text-ink-muted hover:text-ink hover:bg-surface-muted/70 transition-colors"
              >
                Zurück
              </button>
            </div>
          </form>
        )}

        {activeTab === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            {!platformSettings.allowRegistration && (
              <div className="rounded-xl border border-amber-200 bg-amber-soft px-3.5 py-2.5 text-xs text-amber-hint leading-relaxed">
                Neue Selbst-Registrierungen sind derzeit vom Admin pausiert. Bestehende Konten
                können sich weiterhin anmelden.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="regUsername"
                  className="block text-xs font-medium text-ink-muted mb-1"
                >
                  Benutzername *
                </label>
                <input
                  id="regUsername"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="z. B. max_rechnet"
                  className="w-full h-11 rounded-xl border border-border bg-canvas px-3 text-sm text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="regDisplayName"
                  className="block text-xs font-medium text-ink-muted mb-1"
                >
                  Anzeigename (optional)
                </label>
                <input
                  id="regDisplayName"
                  type="text"
                  maxLength={32}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="z. B. Max"
                  className="w-full h-11 rounded-xl border border-border bg-canvas px-3 text-sm text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                />
              </div>
            </div>
            <p className="text-[11px] text-ink-subtle -mt-2">
              3–24 Zeichen (Buchstaben, Zahlen, _, ., -) · Jeder Benutzer- und Anzeigename ist
              eindeutig.
            </p>
            <p className="text-[11px] text-ink-muted -mt-2">
              Datenschutz-Tipp: Nutze am besten einen Spitznamen oder Vorname + Kürzel statt deines
              vollen Namens — eine E-Mail ist optional.
            </p>

            <div>
              <label htmlFor="regEmail" className="block text-xs font-medium text-ink-muted mb-1">
                E-Mail-Adresse (optional)
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  id="regEmail"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@beispiel.de (kann leer bleiben)"
                  className="w-full h-11 rounded-xl border border-border bg-canvas pl-9 pr-3 text-sm text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                />
              </div>
              <span className="block text-[11px] text-ink-subtle mt-1">
                {email.trim()
                  ? 'Mit E-Mail meldest du dich über diese Adresse an und kannst dein Passwort zurücksetzen.'
                  : 'Ohne E-Mail meldest du dich einfach mit Benutzername & Passwort an.'}
              </span>
            </div>

            <div>
              <label
                htmlFor="regGradeLevel"
                className="block text-xs font-medium text-ink-muted mb-1"
              >
                Klassenstufe / Jahrgang (optional)
              </label>
              <select
                id="regGradeLevel"
                value={regGradeLevel ?? ''}
                onChange={(e) => setRegGradeLevel(normalizeGradeLevel(e.target.value))}
                className="w-full h-11 rounded-xl border border-border bg-canvas px-3 text-sm text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
              >
                <option value="">Alle Jahrgänge (noch nicht festgelegt)</option>
                {GRADE_LEVELS.map((g) => (
                  <option key={g} value={g}>
                    Klasse {g}
                  </option>
                ))}
              </select>
              <span className="block text-[11px] text-ink-subtle mt-1">
                Du kannst deine Klassenstufe jederzeit im Profil ändern.
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="regPassword"
                  className="block text-xs font-medium text-ink-muted mb-1"
                >
                  Passwort
                </label>
                <input
                  id="regPassword"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mind. 8 Zeichen"
                  className="w-full h-11 rounded-xl border border-border bg-canvas px-3 text-sm text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="regPasswordConfirm"
                  className="block text-xs font-medium text-ink-muted mb-1"
                >
                  Passwort wiederholen
                </label>
                <input
                  id="regPasswordConfirm"
                  type="password"
                  autoComplete="new-password"
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  placeholder="Nochmals eingeben"
                  className="w-full h-11 rounded-xl border border-border bg-canvas px-3 text-sm text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-ink-muted pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={keepGuestProgress}
                onChange={(e) => setKeepGuestProgress(e.target.checked)}
                className="mt-0.5 rounded border-border accent-accent"
              />
              <span>
                Bisherigen Lernstand ({progress.solved} gelöste Aufgaben, {progress.points} Punkte)
                in das neue Konto übernehmen
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-xl bg-ink text-white hover:bg-ink/90 disabled:opacity-60 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>{submitting ? 'Konto wird erstellt …' : 'Konto erstellen'}</span>
            </button>
          </form>
        )}

        {activeTab !== 'profile' && !resetMode && (
          <div className="mt-4 space-y-3">
            <div className="flex items-center gap-3 text-[11px] text-ink-subtle">
              <span className="h-px flex-1 bg-border" />
              <span>oder alternativ</span>
              <span className="h-px flex-1 bg-border" />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleGoogleSignIn()}
              className="w-full h-10 rounded-xl border border-border bg-white hover:bg-surface-muted/70 disabled:opacity-60 text-xs font-semibold text-ink inline-flex items-center justify-center gap-2.5 transition-colors"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>{submitting ? 'Verbindet …' : 'Mit Google anmelden'}</span>
            </button>
          </div>
        )}

        {activeTab === 'profile' && user && (
          <div className="space-y-5">
            <div className="bg-canvas border border-border rounded-xl p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display font-bold text-sm text-ink truncate">
                    {user.displayName}
                  </p>
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${ROLE_META[user.role].badgeClass}`}
                  >
                    <RoleIcon role={user.role} className="w-3 h-3" />
                    <span>{ROLE_META[user.role].label}</span>
                  </span>
                  {(effectiveGradeInfo?.grade ?? user.gradeLevel) && (
                    <span
                      className="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold bg-emerald-soft text-emerald-ok border border-emerald-200"
                      title={
                        effectiveGradeInfo?.source === 'class' && effectiveGradeInfo.sourceClassName
                          ? `Übernommen aus ${effectiveGradeInfo.sourceClassName}`
                          : 'Eigene Klassenstufe'
                      }
                    >
                      {formatGradeShort(effectiveGradeInfo?.grade ?? user.gradeLevel)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-ink-subtle font-mono mt-0.5 truncate">@{user.username}</p>
                {user.email && (
                  <p className="text-[11px] text-ink-muted mt-0.5 inline-flex items-center gap-1 truncate max-w-full">
                    {user.emailVerified ? (
                      <MailCheck
                        className="w-3.5 h-3.5 text-emerald-ok shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <Mail className="w-3.5 h-3.5 text-amber-hint shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">{user.email}</span>
                  </p>
                )}
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-ok shrink-0">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Angemeldet</span>
              </span>
            </div>

            {user.email && !user.emailVerified && (
              <div className="rounded-xl border border-amber-200 bg-amber-soft px-4 py-3 text-xs text-amber-hint space-y-2.5">
                <p className="leading-relaxed">
                  <strong className="font-semibold">E-Mail noch nicht bestätigt:</strong> Öffne den
                  Bestätigungslink in deinem Postfach (
                  <span className="font-mono">{user.email}</span>, ggf. Spam-Ordner prüfen).
                  {isPendingOwnerAdmin &&
                    ' Sobald deine E-Mail bestätigt ist, werden deine Admin-Rechte automatisch freigeschaltet.'}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={verifyBusy !== null}
                    onClick={() => void handleCheckVerification()}
                    className="h-8 px-3 rounded-lg bg-ink text-white hover:bg-ink/90 disabled:opacity-60 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${verifyBusy === 'check' ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>
                      {verifyBusy === 'check' ? 'Prüft …' : 'Ich habe bestätigt'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={verifyBusy !== null}
                    onClick={() => void handleResendVerification()}
                    className="h-8 px-3 rounded-lg border border-amber-300 bg-white/80 hover:bg-white disabled:opacity-60 text-[11px] font-semibold text-amber-hint transition-colors"
                  >
                    {verifyBusy === 'resend' ? 'Sendet …' : 'Link erneut senden'}
                  </button>
                </div>
              </div>
            )}

            {user.username.toLowerCase() === 'admin' &&
              user.role !== 'admin' &&
              !isPendingOwnerAdmin && (
                <div className="rounded-xl border border-border bg-canvas px-4 py-3 text-xs text-ink-muted leading-relaxed">
                  Dieses Konto hat aktuell den Rang{' '}
                  <strong className="font-semibold text-ink">
                    {ROLE_META[user.role].label}
                  </strong>
                  . Admin-Rechte werden aus Sicherheitsgründen automatisch nach Bestätigung der
                  Projektinhaber-E-Mail oder durch einen bestehenden Admin freigeschaltet.
                </div>
              )}

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="bg-canvas border border-border rounded-xl p-3">
                <strong className="block font-display text-base font-extrabold text-ink tabular-nums">
                  {user.progress.points}
                </strong>
                <span className="text-[11px] text-ink-muted">Punkte</span>
              </div>
              <div className="bg-canvas border border-border rounded-xl p-3">
                <strong className="block font-display text-base font-extrabold text-ink tabular-nums">
                  {user.progress.solved}
                </strong>
                <span className="text-[11px] text-ink-muted">Gelöst</span>
              </div>
              <div className="bg-canvas border border-border rounded-xl p-3">
                <strong className="block font-display text-base font-extrabold text-ink tabular-nums">
                  {user.progress.bookmarks.length}
                </strong>
                <span className="text-[11px] text-ink-muted">Gemerkt</span>
              </div>
            </div>

            {user.role === 'lehrer' && onOpenTeacherPanel && (
              <div className="bg-indigo-soft/60 border border-indigo-math/25 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-ink">
                  <GraduationCap className="w-4 h-4 text-indigo-math" aria-hidden="true" />
                  <span>Lehrer-Bereich · Klassen, Einladungen & Tests</span>
                </div>
                <button
                  type="button"
                  onClick={onOpenTeacherPanel}
                  className="h-8 px-3 rounded-lg bg-indigo-math text-white hover:opacity-90 text-xs font-semibold whitespace-nowrap transition-opacity"
                >
                  Lehrer-Panel öffnen ↗
                </button>
              </div>
            )}

            {user.role === 'admin' && (
              <div className="bg-canvas border border-accent/25 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                    <Shield className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                    <span>Admin-Bereich · Ränge verwalten</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void loadManagedAccounts()}
                      disabled={accountsLoading}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted hover:text-ink disabled:opacity-50 transition-colors"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${accountsLoading ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>Aktualisieren</span>
                    </button>
                    {onOpenTeacherPanel && (
                      <button
                        type="button"
                        onClick={onOpenTeacherPanel}
                        className="h-7 px-2.5 rounded-lg border border-indigo-math/30 bg-indigo-soft text-indigo-math hover:bg-indigo-soft/80 text-[11px] font-semibold whitespace-nowrap transition-colors"
                      >
                        Lehrer-Panel ↗
                      </button>
                    )}
                    {onOpenAdminPanel && (
                      <button
                        type="button"
                        onClick={onOpenAdminPanel}
                        className="h-7 px-2.5 rounded-lg bg-ink text-white hover:bg-ink/90 text-[11px] font-semibold whitespace-nowrap transition-colors"
                      >
                        Admin-Panel ↗
                      </button>
                    )}
                  </div>
                </div>

                {accountsError && (
                  <p className="text-[11px] text-coral-err bg-coral-soft border border-red-200 rounded-lg px-2.5 py-1.5">
                    {accountsError}
                  </p>
                )}

                {managedAccounts.length > 4 && (
                  <input
                    type="search"
                    value={accountFilter}
                    onChange={(e) => setAccountFilter(e.target.value)}
                    placeholder="Konto oder Rang suchen …"
                    aria-label="Konto oder Rang suchen"
                    className="w-full h-8 rounded-lg border border-border bg-white px-2.5 text-xs text-ink focus:outline-none focus:border-accent"
                  />
                )}

                {accountsLoading && managedAccounts.length === 0 ? (
                  <p className="text-xs text-ink-subtle py-2">Konten werden geladen …</p>
                ) : visibleAccounts.length === 0 ? (
                  <p className="text-xs text-ink-subtle py-2">Keine passenden Konten gefunden.</p>
                ) : (
                  <div className="max-h-56 overflow-y-auto space-y-2 pr-0.5">
                    {visibleAccounts.map((acc) => {
                      const isPrimaryAdmin =
                        acc.username.toLowerCase() === 'admin' && acc.role === 'admin';
                      const isBusy = updatingRoleId === acc.id;
                      return (
                        <div
                          key={acc.id}
                          className="bg-white border border-border rounded-lg px-3 py-2 flex items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-ink truncate">
                                {acc.displayName}
                              </span>
                              <span className="text-[11px] font-mono text-ink-subtle truncate">
                                @{acc.username}
                              </span>
                            </div>
                            <span className="text-[11px] text-ink-muted tabular-nums">
                              {acc.points} Pkt · {acc.solved} gelöst
                            </span>
                          </div>

                          {isPrimaryAdmin ? (
                            <span className="shrink-0 inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold bg-accent-soft text-accent border border-accent/25">
                              <Shield className="w-3 h-3" aria-hidden="true" />
                              <span>Admin (fest)</span>
                            </span>
                          ) : (
                            <select
                              aria-label={`Rang für ${acc.username}`}
                              value={acc.role}
                              disabled={isBusy}
                              onChange={(e) =>
                                void handleRoleChange(acc.id, e.target.value as UserRole)
                              }
                              className="h-8 rounded-lg border border-border bg-canvas px-2 text-xs font-semibold text-ink focus:outline-none focus:border-accent disabled:opacity-50"
                            >
                              <option value="schueler">Schüler</option>
                              <option value="lehrer">Lehrer</option>
                              <option value="admin">Admin</option>
                            </select>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="bg-canvas border border-border rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <BarChart3 className="w-3.5 h-3.5 text-indigo-math" aria-hidden="true" />
                  <span>Themenstatistik</span>
                </span>
                <span className="text-[11px] text-ink-subtle font-mono tabular-nums">
                  {user.progress.activeDates.length}{' '}
                  {user.progress.activeDates.length === 1 ? 'Lerntag' : 'Lerntage'} ·{' '}
                  {user.progress.mistakeLog.length} Fehler
                </span>
              </div>

              <div className="space-y-2.5">
                {topicStats.map((stat) => (
                  <div key={stat.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-ink">{stat.name}</span>
                      <span className="font-mono tabular-nums text-[11px] text-ink-muted">
                        {stat.solvedTasks}/{stat.totalTasks} ({stat.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white border border-border/60 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${STAT_BAR_COLORS[stat.tint]}`}
                        style={{width: `${stat.pct}%`}}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {user.progress.lastTopic && (
                <p className="pt-2 border-t border-border/70 text-[11px] text-ink-muted">
                  Zuletzt geübt:{' '}
                  <strong className="font-semibold text-ink">
                    {user.progress.lastTopic.category} · {user.progress.lastTopic.item}
                  </strong>
                </p>
              )}
            </div>

            <form onSubmit={handleProfileSave} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="profileDisplay"
                    className="block text-xs font-medium text-ink-muted mb-1"
                  >
                    Anzeigename
                  </label>
                  <input
                    id="profileDisplay"
                    type="text"
                    maxLength={32}
                    value={editDisplayName}
                    onChange={(e) => setEditDisplayName(e.target.value)}
                    className="w-full h-10 rounded-xl border border-border bg-canvas px-3 text-sm text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profileGoal"
                    className="block text-xs font-medium text-ink-muted mb-1"
                  >
                    Wochenziel (Einheiten)
                  </label>
                  <input
                    id="profileGoal"
                    type="number"
                    min={1}
                    max={20}
                    value={editGoal}
                    onChange={(e) => setEditGoal(Number(e.target.value) || 5)}
                    className="w-full h-10 rounded-xl border border-border bg-canvas px-3 font-mono text-sm tabular-nums text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profileGradeLevel"
                  className="block text-xs font-medium text-ink-muted"
                >
                  Klassenstufe / Jahrgang
                </label>
                <select
                  id="profileGradeLevel"
                  value={editGradeLevel ?? ''}
                  onChange={(e) => setEditGradeLevel(normalizeGradeLevel(e.target.value))}
                  className="w-full h-10 rounded-xl border border-border bg-canvas px-3 text-sm text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                >
                  <option value="">Alle Jahrgänge (nicht festgelegt)</option>
                  {GRADE_LEVELS.map((g) => (
                    <option key={g} value={g}>
                      Klasse {g}
                    </option>
                  ))}
                </select>
                {effectiveGradeInfo?.source === 'class' &&
                effectiveGradeInfo.grade &&
                effectiveGradeInfo.sourceClassName ? (
                  <p className="text-[11px] text-emerald-ok bg-emerald-soft/70 border border-emerald-200 rounded-lg px-2.5 py-1.5 leading-relaxed">
                    <strong className="font-semibold">
                      Klassen-Jahrgang aktiv ({formatGradeLabel(effectiveGradeInfo.grade)}):
                    </strong>{' '}
                    Deine Lehrkraft hat für „{effectiveGradeInfo.sourceClassName}“{' '}
                    {formatGradeLabel(effectiveGradeInfo.grade)} eingestellt. Deine Aufgaben richten
                    sich automatisch danach; deine eigene Auswahl greift, falls keine Klasse einen
                    Jahrgang vorgibt.
                  </p>
                ) : (
                  <p className="text-[11px] text-ink-subtle leading-relaxed">
                    Themen und Aufgabenschwierigkeit passen sich automatisch an deine Klassenstufe
                    an.
                  </p>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 px-4 rounded-xl bg-ink text-white hover:bg-ink/90 disabled:opacity-60 text-xs font-semibold transition-colors"
                >
                  {submitting ? 'Speichert …' : 'Profil speichern'}
                </button>
              </div>
            </form>

            {user.authProvider !== 'google' && (
              <div className="border-t border-border pt-4 space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    setPasswordSectionOpen((prev) => !prev);
                    setError(null);
                    setPasswordSuccess(null);
                  }}
                  className="w-full flex items-center justify-between text-xs font-semibold text-ink hover:text-accent transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <KeyRound className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
                    <span>Passwort ändern</span>
                  </span>
                  {passwordSectionOpen ? (
                    <ChevronUp className="w-4 h-4 text-ink-muted" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-ink-muted" />
                  )}
                </button>

                {passwordSectionOpen && (
                  <form
                    onSubmit={handleChangePasswordSubmit}
                    className="space-y-2.5 bg-canvas border border-border rounded-xl p-3.5"
                  >
                    <div>
                      <label
                        htmlFor="curPw"
                        className="block text-[11px] font-medium text-ink-muted mb-1"
                      >
                        Aktuelles Passwort
                      </label>
                      <input
                        id="curPw"
                        type="password"
                        autoComplete="current-password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="w-full h-9 rounded-lg border border-border bg-white px-3 text-xs text-ink focus:outline-none focus:border-accent"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor="newPw"
                          className="block text-[11px] font-medium text-ink-muted mb-1"
                        >
                          Neues Passwort
                        </label>
                        <input
                          id="newPw"
                          type="password"
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Mind. 8 Zeichen"
                          className="w-full h-9 rounded-lg border border-border bg-white px-3 text-xs text-ink focus:outline-none focus:border-accent"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="newPwConfirm"
                          className="block text-[11px] font-medium text-ink-muted mb-1"
                        >
                          Wiederholen
                        </label>
                        <input
                          id="newPwConfirm"
                          type="password"
                          autoComplete="new-password"
                          value={newPasswordConfirm}
                          onChange={(e) => setNewPasswordConfirm(e.target.value)}
                          className="w-full h-9 rounded-lg border border-border bg-white px-3 text-xs text-ink focus:outline-none focus:border-accent"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end pt-1">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="h-9 px-3.5 rounded-lg bg-accent text-white hover:bg-accent-hover disabled:opacity-60 text-xs font-semibold transition-colors"
                      >
                        Passwort aktualisieren
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="h-9 px-3.5 rounded-xl border border-border text-xs font-semibold text-coral-err hover:bg-coral-soft transition-colors inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Abmelden</span>
              </button>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-subtle">
                <Cloud className="w-3.5 h-3.5 text-indigo-math" aria-hidden="true" />
                <span>Cloud-Sync aktiv</span>
              </span>
            </div>
          </div>
        )}

        <div className="mt-5 pt-3.5 border-t border-border flex items-center gap-2 text-[11px] text-ink-subtle">
          <ShieldCheck className="w-4 h-4 text-emerald-ok shrink-0" aria-hidden="true" />
          <span>
            Konten, Ränge und Lernstände werden verschlüsselt in der Firebase Cloud gespeichert und
            bleiben auf allen Geräten und nach Updates erhalten.
          </span>
        </div>
      </section>
    </div>
  );
}
