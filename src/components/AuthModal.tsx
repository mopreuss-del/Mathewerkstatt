import {useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  LogOut,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import {useAuth} from '../context/AuthContext';
import type {AuthModalMode} from '../types/math';

interface AuthModalProps {
  mode: AuthModalMode;
  onChangeMode: (mode: AuthModalMode) => void;
  onClose: () => void;
  onNotify: (message: string) => void;
}

export function AuthModal({mode, onChangeMode, onClose, onNotify}: AuthModalProps) {
  const {user, isAuthenticated, progress, register, login, logout, updateProfile} = useAuth();

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [keepGuestProgress, setKeepGuestProgress] = useState(true);

  const [editDisplayName, setEditDisplayName] = useState('');
  const [editGoal, setEditGoal] = useState(5);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mode) return;
    setError(null);
    if (user) {
      setEditDisplayName(user.displayName);
      setEditGoal(user.progress.weeklyGoal);
    }
    closeRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mode, user, onClose]);

  if (!mode) return null;

  const activeTab: 'login' | 'register' | 'profile' = isAuthenticated
    ? 'profile'
    : mode === 'register'
      ? 'register'
      : 'login';

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError('Bitte gib Benutzername und Passwort ein.');
      return;
    }
    setSubmitting(true);
    const result = await login({username: username.trim(), password});
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setPassword('');
    setPasswordConfirm('');
    onNotify('Erfolgreich angemeldet.');
    onClose();
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedUser = username.trim();
    if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(trimmedUser)) {
      setError('Benutzername: 3–24 Zeichen (Buchstaben, Zahlen, _, ., -).');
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
      username: trimmedUser,
      password,
      displayName: displayName.trim() || trimmedUser,
      keepGuestProgress,
    });
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setPassword('');
    setPasswordConfirm('');
    onNotify('Benutzerprofil erstellt und sicher gespeichert.');
    onClose();
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const result = await updateProfile({
      displayName: editDisplayName.trim() || user?.username,
      weeklyGoal: editGoal,
    });
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onNotify('Profil aktualisiert.');
    onClose();
  };

  const handleLogout = async () => {
    await logout();
    setUsername('');
    setPassword('');
    onNotify('Du wurdest abgemeldet.');
    onClose();
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-xs grid place-items-center p-4"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="authModalTitle"
        className="w-full max-w-md bg-white border border-border rounded-2xl p-6 shadow-xl"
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
                  ? 'Profil erstellen'
                  : 'Anmelden'}
            </h2>
          </div>

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="w-9 h-9 rounded-xl grid place-items-center text-ink-muted hover:bg-surface-muted hover:text-ink transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {activeTab !== 'profile' && (
          <div className="grid grid-cols-2 gap-1 p-1 bg-canvas border border-border rounded-xl mb-5">
            <button
              type="button"
              onClick={() => {
                setError(null);
                onChangeMode('login');
              }}
              className={`h-9 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'login'
                  ? 'bg-white text-ink shadow-xs border border-border/70'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Anmelden
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                onChangeMode('register');
              }}
              className={`h-9 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'register'
                  ? 'bg-white text-ink shadow-xs border border-border/70'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Konto erstellen
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-coral-soft px-3.5 py-2.5 text-xs text-coral-err flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {activeTab === 'login' && (
          <form onSubmit={handleLoginSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="loginUsername" className="block text-xs font-medium text-ink-muted mb-1">
                Benutzername
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="loginUsername"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="z. B. lena.mathe"
                  className="w-full h-11 rounded-xl border border-border bg-canvas pl-9 pr-3 text-sm text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div>
              <label htmlFor="loginPassword" className="block text-xs font-medium text-ink-muted mb-1">
                Passwort
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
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

        {activeTab === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="regUsername" className="block text-xs font-medium text-ink-muted mb-1">
                Benutzername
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
              <span className="block text-[11px] text-ink-subtle mt-1">
                3–24 Zeichen: Buchstaben, Zahlen, _, . oder -
              </span>
            </div>

            <div>
              <label htmlFor="regDisplayName" className="block text-xs font-medium text-ink-muted mb-1">
                Anzeigename (optional)
              </label>
              <input
                id="regDisplayName"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Wie möchtest du begrüßt werden?"
                className="w-full h-11 rounded-xl border border-border bg-canvas px-3 text-sm text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="regPassword" className="block text-xs font-medium text-ink-muted mb-1">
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
                <label htmlFor="regPasswordConfirm" className="block text-xs font-medium text-ink-muted mb-1">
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
              <span>{submitting ? 'Konto wird erstellt …' : 'Profil erstellen'}</span>
            </button>
          </form>
        )}

        {activeTab === 'profile' && user && (
          <div className="space-y-5">
            <div className="bg-canvas border border-border rounded-xl p-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-display font-bold text-sm text-ink">{user.displayName}</p>
                <p className="text-xs text-ink-subtle font-mono">@{user.username}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-ok">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Angemeldet</span>
              </span>
            </div>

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

            <form onSubmit={handleProfileSave} className="space-y-3.5">
              <div>
                <label htmlFor="profileDisplay" className="block text-xs font-medium text-ink-muted mb-1">
                  Anzeigename
                </label>
                <input
                  id="profileDisplay"
                  type="text"
                  maxLength={32}
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  className="w-full h-11 rounded-xl border border-border bg-canvas px-3 text-sm text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label htmlFor="profileGoal" className="block text-xs font-medium text-ink-muted mb-1">
                  Wochenziel (Lerneinheiten)
                </label>
                <input
                  id="profileGoal"
                  type="number"
                  min={1}
                  max={20}
                  value={editGoal}
                  onChange={(e) => setEditGoal(Number(e.target.value) || 5)}
                  className="w-full h-11 rounded-xl border border-border bg-canvas px-3 font-mono text-sm tabular-nums text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="h-10 px-3.5 rounded-xl border border-border text-xs font-semibold text-coral-err hover:bg-coral-soft transition-colors inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Abmelden</span>
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="h-10 px-4 rounded-xl bg-ink text-white hover:bg-ink/90 disabled:opacity-60 text-xs font-semibold transition-colors"
                >
                  {submitting ? 'Speichert …' : 'Änderungen speichern'}
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="mt-5 pt-3.5 border-t border-border flex items-center gap-2 text-[11px] text-ink-subtle">
          <ShieldCheck className="w-4 h-4 text-emerald-ok shrink-0" aria-hidden="true" />
          <span>Passwörter werden ausschließlich verschlüsselt (scrypt) auf dem Server gespeichert.</span>
        </div>
      </section>
    </div>
  );
}
