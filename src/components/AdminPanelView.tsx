import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  KeyRound,
  Mail,
  Megaphone,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {catalog, questionCount, slug} from '../data/catalog';
import {useAuth} from '../context/AuthContext';
import {
  FIREBASE_CONSOLE_AUTH_PROVIDERS_URL,
  FIREBASE_CONSOLE_USERS_URL,
  isValidEmailFormat,
} from '../utils/cloudAccounts';
import type {
  AdminAuditEntry,
  AdminUserDetail,
  PlatformAnnouncement,
  UserRole,
} from '../types/math';

interface AdminPanelViewProps {
  onBackHome: () => void;
  onOpenTeacherPanel?: () => void;
  onNotify: (message: string) => void;
}

type AdminTab = 'accounts' | 'platform' | 'audit';
type RoleFilter = 'all' | UserRole;
type SortKey = 'username' | 'points' | 'solved' | 'newest';

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  lehrer: 'Lehrer',
  schueler: 'Schüler',
};

const ROLE_TEXT_STYLES: Record<UserRole, string> = {
  admin: 'text-accent font-semibold',
  lehrer: 'text-indigo-math font-semibold',
  schueler: 'text-ink-muted font-medium',
};

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function formatDateTime(iso: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('de-DE', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatDateOnly(iso: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('de-DE', {dateStyle: 'medium'}).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function AdminPanelView({
  onBackHome,
  onOpenTeacherPanel,
  onNotify,
}: AdminPanelViewProps) {
  const {
    user,
    platformSettings,
    adminListUsers,
    adminCreateUser,
    adminUpdateUser,
    adminDeleteUser,
    sendPasswordReset,
    updatePlatformSettings,
    adminGetAuditLog,
    adminClearAuditLog,
    resendVerificationEmail,
    refreshVerification,
  } = useAuth();

  const [tab, setTab] = useState<AdminTab>('accounts');
  const [accounts, setAccounts] = useState<AdminUserDetail[]>([]);
  const [auditEntries, setAuditEntries] = useState<AdminAuditEntry[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [panelError, setPanelError] = useState<string | null>(null);
  const [panelErrorCode, setPanelErrorCode] = useState<string | null>(null);
  const [busyRoleId, setBusyRoleId] = useState<string | null>(null);
  const [recoveryBusy, setRecoveryBusy] = useState<'refresh' | 'resend' | null>(null);

  // Accounts filter & create form
  const [searchText, setSearchText] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [sortBy, setSortBy] = useState<SortKey>('username');
  const [createOpen, setCreateOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('schueler');
  const [createBusy, setCreateBusy] = useState(false);

  // Inline quick delete & inspector
  const [rowDeleteConfirmId, setRowDeleteConfirmId] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editWeeklyGoal, setEditWeeklyGoal] = useState(5);
  const [editBusy, setEditBusy] = useState(false);
  const [resetEmailInput, setResetEmailInput] = useState('');
  const [resetEmailBusy, setResetEmailBusy] = useState(false);
  const [confirmResetProgressId, setConfirmResetProgressId] = useState<string | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  // Platform settings form
  const [allowRegistration, setAllowRegistration] = useState(platformSettings.allowRegistration);
  const [defaultWeeklyGoal, setDefaultWeeklyGoal] = useState(platformSettings.defaultWeeklyGoal);
  const [showGuestNotice, setShowGuestNotice] = useState(platformSettings.showGuestNotice);
  const [annEnabled, setAnnEnabled] = useState(platformSettings.announcement.enabled);
  const [annTone, setAnnTone] = useState<PlatformAnnouncement['tone']>(
    platformSettings.announcement.tone,
  );
  const [annTitle, setAnnTitle] = useState(platformSettings.announcement.title);
  const [annMessage, setAnnMessage] = useState(platformSettings.announcement.message);
  const [settingsBusy, setSettingsBusy] = useState(false);

  // Audit filter & confirm clear
  const [auditFilter, setAuditFilter] = useState('');
  const [confirmClearAudit, setConfirmClearAudit] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoadingAccounts(true);
    setPanelError(null);
    setPanelErrorCode(null);
    const res = await adminListUsers();
    setLoadingAccounts(false);
    if (!res.ok) {
      setPanelError(res.error);
      setPanelErrorCode(res.code ?? null);
      return;
    }
    setAccounts(res.users);
  }, [adminListUsers]);

  const loadAudit = useCallback(async () => {
    setLoadingAudit(true);
    const res = await adminGetAuditLog();
    setLoadingAudit(false);
    if (res.ok) {
      setAuditEntries(res.entries);
    }
  }, [adminGetAuditLog]);

  useEffect(() => {
    void loadUsers();
    void loadAudit();
  }, [loadUsers, loadAudit]);

  useEffect(() => {
    setAllowRegistration(platformSettings.allowRegistration);
    setDefaultWeeklyGoal(platformSettings.defaultWeeklyGoal);
    setShowGuestNotice(platformSettings.showGuestNotice);
    setAnnEnabled(platformSettings.announcement.enabled);
    setAnnTone(platformSettings.announcement.tone);
    setAnnTitle(platformSettings.announcement.title);
    setAnnMessage(platformSettings.announcement.message);
  }, [platformSettings]);

  const selectedUser = useMemo(
    () => accounts.find((a) => a.id === selectedUserId) ?? null,
    [accounts, selectedUserId],
  );

  useEffect(() => {
    if (selectedUser) {
      setEditDisplayName(selectedUser.displayName);
      setEditWeeklyGoal(selectedUser.weeklyGoal);
      setResetEmailInput('');
      setConfirmResetProgressId(null);
      setConfirmDeleteUserId(null);
    }
  }, [selectedUser]);

  const summary = useMemo(() => {
    let admins = 0;
    let teachers = 0;
    let students = 0;
    for (const acc of accounts) {
      if (acc.role === 'admin') admins++;
      else if (acc.role === 'lehrer') teachers++;
      else students++;
    }
    return {
      totalAccounts: accounts.length,
      admins,
      teachers,
      students,
    };
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = accounts.filter((acc) => {
      if (roleFilter !== 'all' && acc.role !== roleFilter) return false;
      if (!q) return true;
      return (
        acc.username.toLowerCase().includes(q) ||
        acc.displayName.toLowerCase().includes(q) ||
        ROLE_LABELS[acc.role].toLowerCase().includes(q)
      );
    });
    return list.sort((a, b) => {
      if (sortBy === 'points')
        return b.points - a.points || a.username.localeCompare(b.username, 'de');
      if (sortBy === 'solved')
        return b.solved - a.solved || a.username.localeCompare(b.username, 'de');
      if (sortBy === 'newest') return b.createdAt.localeCompare(a.createdAt);
      if (a.username.toLowerCase() === 'admin') return -1;
      if (b.username.toLowerCase() === 'admin') return 1;
      return a.username.localeCompare(b.username, 'de');
    });
  }, [accounts, searchText, roleFilter, sortBy]);

  const filteredAudit = useMemo(() => {
    const q = auditFilter.trim().toLowerCase();
    if (!q) return auditEntries;
    return auditEntries.filter(
      (e) =>
        e.action.toLowerCase().includes(q) ||
        e.details.toLowerCase().includes(q) ||
        e.actorUsername.toLowerCase().includes(q) ||
        (e.target || '').toLowerCase().includes(q),
    );
  }, [auditEntries, auditFilter]);

  if (!user || user.role !== 'admin') {
    return (
      <section className="bg-white border border-border rounded-2xl p-8 text-center space-y-3">
        <Shield className="w-7 h-7 text-accent mx-auto" aria-hidden="true" />
        <h2 className="font-display font-bold text-lg text-ink">Admin-Zugriff erforderlich</h2>
        <p className="text-sm text-ink-muted">
          Dieser Bereich steht nur Konten mit Admin-Rechten zur Verfügung.
        </p>
        <button
          type="button"
          onClick={onBackHome}
          className="h-10 px-4 rounded-xl bg-ink text-white text-xs font-semibold"
        >
          Zurück zur Übersicht
        </button>
      </section>
    );
  }

  const handleQuickRoleChange = async (acc: AdminUserDetail, nextRole: UserRole) => {
    setPanelError(null);
    setBusyRoleId(acc.id);
    const res = await adminUpdateUser(acc.id, {role: nextRole});
    setBusyRoleId(null);
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    setAccounts((prev) => prev.map((a) => (a.id === acc.id ? res.account : a)));
    void loadAudit();
    onNotify(`${acc.displayName} (@${acc.username}) ist jetzt ${ROLE_LABELS[nextRole]}.`);
  };

  const handleCreateUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPanelError(null);
    setPanelErrorCode(null);
    const cleanEmail = newEmail.trim().toLowerCase();
    const cleanUser = newUsername.trim();
    if (cleanEmail && !isValidEmailFormat(cleanEmail)) {
      setPanelError('Bitte gib eine gültige E-Mail-Adresse ein oder lasse das Feld leer.');
      return;
    }
    if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(cleanUser)) {
      setPanelError('Benutzername: 3–24 Zeichen (Buchstaben, Zahlen, _, ., -).');
      return;
    }
    if (newPassword.length < 8) {
      setPanelError('Das Passwort muss mindestens 8 Zeichen lang sein.');
      return;
    }
    setCreateBusy(true);
    const res = await adminCreateUser({
      email: cleanEmail || undefined,
      username: cleanUser,
      password: newPassword,
      displayName: newDisplayName.trim() || cleanUser,
      role: newRole,
    });
    setCreateBusy(false);
    if (!res.ok) {
      setPanelError(res.error);
      setPanelErrorCode(res.code ?? null);
      return;
    }
    setAccounts((prev) => [...prev, res.account]);
    setNewEmail('');
    setNewUsername('');
    setNewDisplayName('');
    setNewPassword('');
    setNewRole('schueler');
    setCreateOpen(false);
    void loadAudit();
    onNotify(
      res.verificationSent
        ? `Konto @${res.account.username} angelegt und Bestätigungslink gesendet.`
        : `Konto @${res.account.username} angelegt.`,
    );
  };

  const handleSendResetEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setPanelError(null);
    setPanelErrorCode(null);
    const cleanEmail = resetEmailInput.trim().toLowerCase();
    if (!isValidEmailFormat(cleanEmail)) {
      setPanelError('Bitte gib eine gültige E-Mail-Adresse für den Reset-Link ein.');
      return;
    }
    setResetEmailBusy(true);
    const res = await sendPasswordReset(cleanEmail);
    setResetEmailBusy(false);
    if (!res.ok) {
      setPanelError(res.error);
      setPanelErrorCode(res.code ?? null);
      return;
    }
    setResetEmailInput('');
    onNotify(`Passwort-Reset-Link an ${cleanEmail} gesendet.`);
  };

  const handleSaveSelectedProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setPanelError(null);
    setEditBusy(true);
    const res = await adminUpdateUser(selectedUser.id, {
      displayName: editDisplayName.trim() || selectedUser.username,
      weeklyGoal: editWeeklyGoal,
    });
    setEditBusy(false);
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    setAccounts((prev) => prev.map((a) => (a.id === selectedUser.id ? res.account : a)));
    void loadAudit();
    onNotify(`Konto @${selectedUser.username} aktualisiert.`);
  };

  const handleResetProgress = async (target: AdminUserDetail) => {
    setPanelError(null);
    const res = await adminUpdateUser(target.id, {resetProgress: true});
    setConfirmResetProgressId(null);
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    setAccounts((prev) => prev.map((a) => (a.id === target.id ? res.account : a)));
    void loadAudit();
    onNotify(`Lernstand von @${target.username} zurückgesetzt.`);
  };

  const handleDeleteUser = async (target: AdminUserDetail) => {
    setPanelError(null);
    const res = await adminDeleteUser(target.id);
    setConfirmDeleteUserId(null);
    setRowDeleteConfirmId(null);
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    setAccounts((prev) => prev.filter((a) => a.id !== target.id));
    if (selectedUserId === target.id) setSelectedUserId(null);
    void loadAudit();
    onNotify(`Konto @${target.username} gelöscht.`);
  };

  const handleExportCsv = () => {
    const header = [
      'Benutzername',
      'Anzeigename',
      'Rang',
      'Punkte',
      'Geloeste Aufgaben',
      'Streak (Tage)',
      'Lerntage',
      'Wochenziel',
      'Gemerkt',
      'Offene Fehler',
      'Erstellt am',
    ];
    const rows = filteredAccounts.map((a) => [
      escapeCsvCell(a.username),
      escapeCsvCell(a.displayName),
      escapeCsvCell(ROLE_LABELS[a.role]),
      escapeCsvCell(a.points),
      escapeCsvCell(a.solved),
      escapeCsvCell(a.streakDays),
      escapeCsvCell(a.activeDatesCount),
      escapeCsvCell(a.weeklyGoal),
      escapeCsvCell(a.bookmarksCount),
      escapeCsvCell(a.mistakesCount),
      escapeCsvCell(formatDateOnly(a.createdAt)),
    ]);
    const csv = [header.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob([`\uFEFF${csv}`], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mathewerkstatt-konten-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify('Kontenliste als CSV exportiert.');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setPanelError(null);
    setSettingsBusy(true);
    const res = await updatePlatformSettings({
      allowRegistration,
      defaultWeeklyGoal,
      showGuestNotice,
      announcement: {
        enabled: annEnabled,
        tone: annTone,
        title: annTitle,
        message: annMessage,
        updatedAt: new Date().toISOString(),
      },
    });
    setSettingsBusy(false);
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    void loadAudit();
    onNotify('Plattform-Einstellungen gespeichert.');
  };

  const handleClearAudit = async () => {
    const res = await adminClearAuditLog();
    setConfirmClearAudit(false);
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    setAuditEntries(res.entries);
    onNotify('Aktivitätsprotokoll geleert.');
  };

  return (
    <div className="space-y-6">
      {/* Header & Breadcrumb */}
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-ink-subtle mb-2">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1 hover:text-ink transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Übersicht</span>
            </button>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-ink-muted">Admin-Panel</span>
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-ink">
            Admin-Panel · Konten & Rollen
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Nutzer als Lehrer oder Admin ernennen, Konten löschen und globale Hinweise verwalten.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenTeacherPanel && (
            <button
              type="button"
              onClick={onOpenTeacherPanel}
              className="h-10 px-3.5 rounded-xl border border-indigo-math/30 bg-indigo-soft hover:bg-indigo-soft/80 text-xs font-semibold text-indigo-math inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Zum Lehrer-Panel ↗</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              void loadUsers();
              void loadAudit();
              onNotify('Daten aktualisiert.');
            }}
            className="h-10 px-3.5 rounded-xl border border-border bg-white hover:bg-surface-muted/60 text-xs font-semibold text-ink inline-flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loadingAccounts ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Aktualisieren</span>
          </button>
        </div>
      </section>

      {/* 4 Overview KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <article className="bg-white border border-border rounded-2xl p-4">
          <span className="text-[11px] font-medium text-ink-subtle block mb-1">Konten gesamt</span>
          <strong className="block font-display text-2xl font-extrabold text-ink tabular-nums">
            {summary.totalAccounts}
          </strong>
          <span className="text-[11px] text-ink-muted mt-1 block">In der Cloud gespeichert</span>
        </article>

        <article className="bg-white border border-border rounded-2xl p-4">
          <span className="text-[11px] font-medium text-ink-subtle block mb-1">Admins</span>
          <strong className="block font-display text-2xl font-extrabold text-accent tabular-nums">
            {summary.admins}
          </strong>
          <span className="text-[11px] text-ink-muted mt-1 block">Vollzugriff</span>
        </article>

        <article className="bg-white border border-border rounded-2xl p-4">
          <span className="text-[11px] font-medium text-ink-subtle block mb-1">Lehrer</span>
          <strong className="block font-display text-2xl font-extrabold text-indigo-math tabular-nums">
            {summary.teachers}
          </strong>
          <span className="text-[11px] text-ink-muted mt-1 block">Klassen & Tests</span>
        </article>

        <article className="bg-white border border-border rounded-2xl p-4">
          <span className="text-[11px] font-medium text-ink-subtle block mb-1">Schüler</span>
          <strong className="block font-display text-2xl font-extrabold text-ink tabular-nums">
            {summary.students}
          </strong>
          <span className="text-[11px] text-ink-muted mt-1 block">Lernkonten</span>
        </article>
      </div>

      {/* Main Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-surface-muted border border-border rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setTab('accounts')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
            tab === 'accounts'
              ? 'bg-white text-ink shadow-xs'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Users className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Konten & Lehrer</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('platform')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
            tab === 'platform'
              ? 'bg-white text-ink shadow-xs'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Plattform & Hinweise</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
            tab === 'audit'
              ? 'bg-white text-ink shadow-xs'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Protokoll</span>
        </button>
      </div>

      {panelError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-coral-soft px-4 py-3 text-xs text-coral-err flex items-start justify-between gap-3"
        >
          <div className="space-y-1">
            <span className="inline-flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{panelError}</span>
            </span>
            {panelErrorCode === 'password-provider-disabled' && (
              <a
                href={FIREBASE_CONSOLE_AUTH_PROVIDERS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 pl-6 font-semibold underline hover:opacity-80"
              >
                <span>In Firebase Console aktivieren</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            )}
            {panelErrorCode === 'permission-denied' && (
              <div className="flex flex-wrap items-center gap-2 pl-6 pt-1">
                <button
                  type="button"
                  disabled={recoveryBusy !== null}
                  onClick={async () => {
                    setRecoveryBusy('refresh');
                    await refreshVerification();
                    await Promise.all([loadUsers(), loadAudit()]);
                    setRecoveryBusy(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-red-200 text-ink font-semibold hover:bg-surface-muted disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <RefreshCw
                    className={`w-3 h-3 ${recoveryBusy === 'refresh' ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Sitzung &amp; Daten neu laden</span>
                </button>
                {user.email && !user.emailVerified && (
                  <button
                    type="button"
                    disabled={recoveryBusy !== null}
                    onClick={async () => {
                      setRecoveryBusy('resend');
                      const res = await resendVerificationEmail();
                      setRecoveryBusy(null);
                      if (res.ok) {
                        onNotify(`Bestätigungs-E-Mail an ${user.email} gesendet.`);
                      } else {
                        setPanelError(res.error);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-red-200 text-ink font-semibold hover:bg-surface-muted disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Mail className="w-3 h-3" aria-hidden="true" />
                    <span>Bestätigungs-E-Mail senden</span>
                  </button>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setPanelError(null);
              setPanelErrorCode(null);
            }}
            aria-label="Fehlermeldung schließen"
            className="text-coral-err hover:opacity-75 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: ACCOUNTS, TEACHERS & DELETE */}
      {tab === 'accounts' && (
        <div className="space-y-4">
          <section className="bg-white border border-border rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
                <label className="relative flex-1 min-w-[200px] max-w-xs">
                  <Search
                    className="w-3.5 h-3.5 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Konto suchen …"
                    aria-label="Konto suchen"
                    className="w-full h-10 rounded-xl border border-border bg-canvas pl-8 pr-3 text-xs text-ink focus:outline-none focus:border-accent focus:bg-white"
                  />
                </label>

                <div className="inline-flex items-center gap-1 p-1 bg-canvas border border-border rounded-xl">
                  {(['all', 'admin', 'lehrer', 'schueler'] as RoleFilter[]).map((rf) => (
                    <button
                      key={rf}
                      type="button"
                      onClick={() => setRoleFilter(rf)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        roleFilter === rf
                          ? 'bg-white text-ink shadow-xs font-semibold'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {rf === 'all' ? 'Alle' : ROLE_LABELS[rf]}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Sortierung"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortKey)}
                  className="h-10 rounded-xl border border-border bg-canvas px-3 text-xs font-medium text-ink focus:outline-none focus:border-accent"
                >
                  <option value="username">Sortieren: Name</option>
                  <option value="newest">Sortieren: Neueste</option>
                  <option value="points">Sortieren: Punkte</option>
                  <option value="solved">Sortieren: Gelöst</option>
                </select>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="h-10 px-3.5 rounded-xl border border-border bg-white hover:bg-surface-muted/60 text-xs font-semibold text-ink inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCreateOpen((v) => !v)}
                  className="h-10 px-3.5 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Konto anlegen</span>
                </button>
              </div>
            </div>

            {createOpen && (
              <form
                onSubmit={handleCreateUserSubmit}
                className="bg-canvas border border-border rounded-xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-sm text-ink">
                    Neues Benutzerkonto direkt anlegen
                  </h3>
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="text-xs text-ink-muted hover:text-ink"
                  >
                    Schließen
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label
                      htmlFor="adminNewUsername"
                      className="block text-[11px] font-medium text-ink-muted mb-1"
                    >
                      Benutzername *
                    </label>
                    <input
                      id="adminNewUsername"
                      type="text"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      placeholder="z. B. frau.weber"
                      className="w-full h-10 rounded-lg border border-border bg-white px-3 text-xs text-ink focus:outline-none focus:border-accent"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="adminNewDisplay"
                      className="block text-[11px] font-medium text-ink-muted mb-1"
                    >
                      Anzeigename (eindeutig)
                    </label>
                    <input
                      id="adminNewDisplay"
                      type="text"
                      maxLength={32}
                      value={newDisplayName}
                      onChange={(e) => setNewDisplayName(e.target.value)}
                      placeholder="z. B. Frau Weber"
                      className="w-full h-10 rounded-lg border border-border bg-white px-3 text-xs text-ink focus:outline-none focus:border-accent"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="adminNewEmail"
                      className="block text-[11px] font-medium text-ink-muted mb-1"
                    >
                      E-Mail (optional)
                    </label>
                    <input
                      id="adminNewEmail"
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="optional"
                      className="w-full h-10 rounded-lg border border-border bg-white px-3 text-xs text-ink focus:outline-none focus:border-accent"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="adminNewPw"
                      className="block text-[11px] font-medium text-ink-muted mb-1"
                    >
                      Start-Passwort *
                    </label>
                    <input
                      id="adminNewPw"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Mind. 8 Zeichen"
                      className="w-full h-10 rounded-lg border border-border bg-white px-3 text-xs text-ink focus:outline-none focus:border-accent"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="adminNewRole"
                      className="block text-[11px] font-medium text-ink-muted mb-1"
                    >
                      Rang
                    </label>
                    <select
                      id="adminNewRole"
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as UserRole)}
                      className="w-full h-10 rounded-lg border border-border bg-white px-3 text-xs font-semibold text-ink focus:outline-none focus:border-accent"
                    >
                      <option value="schueler">Schüler</option>
                      <option value="lehrer">Lehrer</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-ink-subtle">
                    Ohne E-Mail erfolgt die Anmeldung per Benutzername & Passwort, mit E-Mail über
                    die E-Mail-Adresse.
                  </span>
                  <button
                    type="submit"
                    disabled={createBusy}
                    className="h-9 px-4 rounded-lg bg-accent text-white hover:bg-accent-hover disabled:opacity-60 text-xs font-semibold whitespace-nowrap"
                  >
                    {createBusy ? 'Speichert …' : 'Konto erstellen'}
                  </button>
                </div>
              </form>
            )}

            {/* Accounts Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border text-[11px] font-semibold text-ink-subtle">
                    <th className="py-2.5 pr-4">Konto</th>
                    <th className="py-2.5 px-3">Rang</th>
                    <th className="py-2.5 px-3 text-right">Punkte</th>
                    <th className="py-2.5 px-3 text-right">Gelöst</th>
                    <th className="py-2.5 pl-3 text-right">Schnellaktionen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70 text-xs">
                  {loadingAccounts && accounts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-ink-subtle">
                        Konten werden geladen …
                      </td>
                    </tr>
                  ) : filteredAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-ink-subtle">
                        Keine Konten für diesen Filter gefunden.
                      </td>
                    </tr>
                  ) : (
                    filteredAccounts.map((acc) => {
                      const isPrimaryAdmin =
                        acc.username.toLowerCase() === 'admin' && acc.role === 'admin';
                      const isSelf = acc.id === user.id;
                      const isSelected = acc.id === selectedUserId;
                      const isBusy = busyRoleId === acc.id;
                      const canDelete = !isPrimaryAdmin && !isSelf;

                      return (
                        <tr
                          key={acc.id}
                          className={`transition-colors ${
                            isSelected ? 'bg-accent-soft/50' : 'hover:bg-canvas'
                          }`}
                        >
                          <td className="py-2.5 pr-4">
                            <div className="font-semibold text-ink">
                              {acc.displayName}
                              {isSelf && (
                                <span className="ml-1.5 text-[10px] font-medium text-ink-subtle">
                                  (Du)
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-ink-subtle font-mono">
                              @{acc.username} · seit {formatDateOnly(acc.createdAt)}
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            {isPrimaryAdmin ? (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
                                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Admin (fest)</span>
                              </span>
                            ) : (
                              <select
                                aria-label={`Rang für ${acc.username}`}
                                value={acc.role}
                                disabled={isBusy}
                                onChange={(e) =>
                                  void handleQuickRoleChange(acc, e.target.value as UserRole)
                                }
                                className="h-8 rounded-lg border border-border bg-white px-2 text-xs font-semibold text-ink focus:outline-none focus:border-accent disabled:opacity-60"
                              >
                                <option value="schueler">Schüler</option>
                                <option value="lehrer">Lehrer</option>
                                <option value="admin">Admin</option>
                              </select>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-ink">
                            {acc.points}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-ink-muted">
                            {acc.solved}
                          </td>
                          <td className="py-2.5 pl-3 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              {!isPrimaryAdmin && acc.role === 'schueler' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleQuickRoleChange(acc, 'lehrer')}
                                  className="h-8 px-2.5 rounded-lg border border-indigo-math/30 bg-indigo-soft text-indigo-math hover:bg-indigo-soft/80 disabled:opacity-60 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                                >
                                  <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Als Lehrer</span>
                                </button>
                              )}
                              {!isPrimaryAdmin && acc.role === 'lehrer' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleQuickRoleChange(acc, 'schueler')}
                                  className="h-8 px-2.5 rounded-lg border border-border bg-white hover:bg-surface-muted disabled:opacity-60 text-[11px] font-medium text-ink-muted whitespace-nowrap"
                                >
                                  Zu Schüler
                                </button>
                              )}

                              {canDelete &&
                                (rowDeleteConfirmId === acc.id ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteUser(acc)}
                                      className="h-8 px-2.5 rounded-lg bg-coral-err text-white text-[11px] font-semibold whitespace-nowrap"
                                    >
                                      Löschen?
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setRowDeleteConfirmId(null)}
                                      className="h-8 px-2 rounded-lg border border-border text-[11px] text-ink-muted"
                                    >
                                      Nein
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setRowDeleteConfirmId(acc.id)}
                                    title={`Konto @${acc.username} löschen`}
                                    className="h-8 px-2.5 rounded-lg border border-red-200 text-coral-err hover:bg-coral-soft text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Löschen</span>
                                  </button>
                                ))}

                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedUserId(isSelected ? null : acc.id)
                                }
                                className={`h-8 px-2.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                                  isSelected
                                    ? 'bg-ink text-white border-ink'
                                    : 'bg-white border-border text-ink hover:bg-surface-muted/70'
                                }`}
                              >
                                {isSelected ? 'Schließen' : 'Details'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* User Inspector Panel */}
          {selectedUser && (
            <section className="bg-white border border-border rounded-2xl p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
                <div>
                  <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase block mb-1">
                    Konto-Inspektor
                  </span>
                  <h3 className="font-display font-bold text-lg text-ink">
                    {selectedUser.displayName}{' '}
                    <span className="font-mono text-sm font-normal text-ink-subtle">
                      @{selectedUser.username}
                    </span>
                  </h3>
                  <p className="text-xs text-ink-muted mt-1 tabular-nums">
                    <span className={ROLE_TEXT_STYLES[selectedUser.role]}>
                      {ROLE_LABELS[selectedUser.role]}
                    </span>{' '}
                    · {selectedUser.activeDatesCount} Lerntage · {selectedUser.bookmarksCount}{' '}
                    gemerkte Themen · Ziel: {selectedUser.weeklyGoal}/Woche
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedUserId(null)}
                  className="h-9 px-3 rounded-xl border border-border text-xs font-medium text-ink-muted hover:text-ink"
                >
                  Inspektor schließen
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <form onSubmit={handleSaveSelectedProfile} className="space-y-3">
                    <h4 className="font-display font-bold text-sm text-ink">
                      Name & Wochenziel anpassen
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="inspDisplayName"
                          className="block text-[11px] font-medium text-ink-muted mb-1"
                        >
                          Anzeigename (eindeutig)
                        </label>
                        <input
                          id="inspDisplayName"
                          type="text"
                          maxLength={32}
                          value={editDisplayName}
                          onChange={(e) => setEditDisplayName(e.target.value)}
                          className="w-full h-10 rounded-xl border border-border bg-canvas px-3 text-xs text-ink focus:outline-none focus:border-accent focus:bg-white"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="inspGoal"
                          className="block text-[11px] font-medium text-ink-muted mb-1"
                        >
                          Wochenziel (1–20)
                        </label>
                        <input
                          id="inspGoal"
                          type="number"
                          min={1}
                          max={20}
                          value={editWeeklyGoal}
                          onChange={(e) => setEditWeeklyGoal(Number(e.target.value) || 5)}
                          className="w-full h-10 rounded-xl border border-border bg-canvas px-3 font-mono tabular-nums text-xs text-ink focus:outline-none focus:border-accent focus:bg-white"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={editBusy}
                      className="h-9 px-4 rounded-xl bg-ink text-white hover:bg-ink/90 disabled:opacity-60 text-xs font-semibold"
                    >
                      {editBusy ? 'Speichert …' : 'Änderungen speichern'}
                    </button>
                  </form>

                  <form
                    onSubmit={handleSendResetEmail}
                    className="pt-4 border-t border-border space-y-2.5"
                  >
                    <h4 className="font-display font-bold text-sm text-ink inline-flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
                      <span>Passwort-Reset-E-Mail senden</span>
                    </h4>
                    <p className="text-xs text-ink-muted leading-relaxed">
                      E-Mail-Adressen bleiben aus Datenschutzgründen in Firebase Authentication. Gib
                      die Adresse ein oder öffne die{' '}
                      <a
                        href={FIREBASE_CONSOLE_USERS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-accent hover:text-accent-hover inline-flex items-center gap-0.5 underline"
                      >
                        <span>Firebase Console</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                      .
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1">
                        <Mail
                          className="w-3.5 h-3.5 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                        <input
                          type="email"
                          value={resetEmailInput}
                          onChange={(e) => setResetEmailInput(e.target.value)}
                          placeholder="E-Mail-Adresse des Kontos …"
                          aria-label="E-Mail-Adresse für Passwort-Reset"
                          className="w-full h-9 rounded-xl border border-border bg-canvas pl-8 pr-3 text-xs text-ink focus:outline-none focus:border-accent focus:bg-white"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={resetEmailBusy}
                        className="h-9 px-3.5 rounded-xl border border-border bg-white hover:bg-surface-muted disabled:opacity-60 text-xs font-semibold text-ink whitespace-nowrap"
                      >
                        {resetEmailBusy ? 'Sendet …' : 'Reset-Link senden'}
                      </button>
                    </div>
                  </form>

                  <div className="pt-4 border-t border-border flex flex-wrap items-center gap-2.5">
                    {confirmResetProgressId === selectedUser.id ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleResetProgress(selectedUser)}
                          className="h-9 px-3 rounded-xl bg-amber-hint text-white text-xs font-semibold"
                        >
                          Lernstand wirklich auf 0 setzen?
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmResetProgressId(null)}
                          className="h-9 px-3 rounded-xl border border-border text-xs font-medium text-ink-muted"
                        >
                          Abbrechen
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmResetProgressId(selectedUser.id)}
                        className="h-9 px-3.5 rounded-xl border border-border text-xs font-semibold text-ink hover:bg-surface-muted inline-flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Lernstand zurücksetzen</span>
                      </button>
                    )}

                    {!(
                      selectedUser.username.toLowerCase() === 'admin' &&
                      selectedUser.role === 'admin'
                    ) &&
                      selectedUser.id !== user.id &&
                      (confirmDeleteUserId === selectedUser.id ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleDeleteUser(selectedUser)}
                            className="h-9 px-3 rounded-xl bg-coral-err text-white text-xs font-semibold"
                          >
                            Konto endgültig löschen?
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteUserId(null)}
                            className="h-9 px-3 rounded-xl border border-border text-xs font-medium text-ink-muted"
                          >
                            Abbrechen
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteUserId(selectedUser.id)}
                          className="h-9 px-3.5 rounded-xl border border-red-200 text-xs font-semibold text-coral-err hover:bg-coral-soft inline-flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Konto löschen</span>
                        </button>
                      ))}
                  </div>
                </div>

                {/* User's category breakdown */}
                <div className="space-y-3">
                  <h4 className="font-display font-bold text-sm text-ink">
                    Themenfortschritt von {selectedUser.displayName}
                  </h4>
                  {selectedUser.lastTopic && (
                    <p className="text-xs text-ink-muted">
                      Zuletzt geübt:{' '}
                      <strong className="font-semibold text-ink">
                        {selectedUser.lastTopic.category} · {selectedUser.lastTopic.item}
                      </strong>
                    </p>
                  )}
                  <div className="max-h-64 overflow-y-auto pr-1 space-y-2">
                    {catalog.map((group) => {
                      const total = group.items.reduce(
                        (s, it) => s + questionCount(group.name, it),
                        0,
                      );
                      const done = group.items.reduce(
                        (s, it) =>
                          s +
                          Math.min(
                            questionCount(group.name, it),
                            selectedUser.topicProgress[slug(it)] || 0,
                          ),
                        0,
                      );
                      const pct = Math.min(100, Math.round((done / Math.max(1, total)) * 100));
                      return (
                        <div key={group.name} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-ink font-medium">{group.name}</span>
                            <span className="font-mono tabular-nums text-[11px] text-ink-muted">
                              {done}/{total} ({pct}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
                            <div
                              className="h-full bg-indigo-math rounded-full"
                              style={{width: `${pct}%`}}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 2: PLATFORM SETTINGS & ANNOUNCEMENTS */}
      {tab === 'platform' && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-white border border-border rounded-2xl p-5 space-y-5 max-w-2xl"
        >
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-accent" aria-hidden="true" />
            <h2 className="font-display font-bold text-base text-ink">
              Globale Ankündigung & Plattformregeln
            </h2>
          </div>

          <div className="space-y-3">
            <label className="flex items-center justify-between gap-3 text-xs font-semibold text-ink cursor-pointer">
              <span>Ankündigungsbanner auf der Startseite anzeigen</span>
              <input
                type="checkbox"
                checked={annEnabled}
                onChange={(e) => setAnnEnabled(e.target.checked)}
                className="w-4 h-4 rounded border-border accent-accent"
              />
            </label>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setAnnEnabled(true);
                  setAnnTone('important');
                  setAnnTitle('Klassenarbeit nächste Woche');
                  setAnnMessage(
                    'Bitte übt diese Woche besonders Bruchregeln, Prozentwert und Pythagoras.',
                  );
                }}
                className="px-2.5 py-1.5 rounded-lg border border-border bg-canvas hover:bg-surface-muted text-[11px] font-medium text-ink"
              >
                Vorlage: Klassenarbeit
              </button>
              <button
                type="button"
                onClick={() => {
                  setAnnEnabled(true);
                  setAnnTone('info');
                  setAnnTitle('Teamquiz-Runde am Freitag');
                  setAnnMessage(
                    'Macht euch in Zweierteams bereit für das große Mathe-Teamquiz.',
                  );
                }}
                className="px-2.5 py-1.5 rounded-lg border border-border bg-canvas hover:bg-surface-muted text-[11px] font-medium text-ink"
              >
                Vorlage: Teamquiz
              </button>
              <button
                type="button"
                onClick={() => {
                  setAnnEnabled(false);
                  setAnnTitle('');
                  setAnnMessage('');
                }}
                className="px-2.5 py-1.5 rounded-lg border border-border bg-canvas hover:bg-surface-muted text-[11px] font-medium text-ink-muted"
              >
                Leeren
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="annTitle"
                  className="block text-[11px] font-medium text-ink-muted mb-1"
                >
                  Überschrift
                </label>
                <input
                  id="annTitle"
                  type="text"
                  maxLength={80}
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="z. B. Wochenaufgabe"
                  className="w-full h-10 rounded-xl border border-border bg-canvas px-3 text-xs text-ink focus:outline-none focus:border-accent focus:bg-white"
                />
              </div>
              <div>
                <label
                  htmlFor="annTone"
                  className="block text-[11px] font-medium text-ink-muted mb-1"
                >
                  Dringlichkeit
                </label>
                <select
                  id="annTone"
                  value={annTone}
                  onChange={(e) => setAnnTone(e.target.value as PlatformAnnouncement['tone'])}
                  className="w-full h-10 rounded-xl border border-border bg-canvas px-2.5 text-xs font-semibold text-ink focus:outline-none focus:border-accent"
                >
                  <option value="info">Info</option>
                  <option value="hint">Hinweis</option>
                  <option value="important">Wichtig</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="annMsg"
                className="block text-[11px] font-medium text-ink-muted mb-1"
              >
                Nachricht an alle Lernenden
              </label>
              <textarea
                id="annMsg"
                rows={3}
                maxLength={280}
                value={annMessage}
                onChange={(e) => setAnnMessage(e.target.value)}
                placeholder="Kurze Mitteilung für die Startseite …"
                className="w-full rounded-xl border border-border bg-canvas p-3 text-xs text-ink focus:outline-none focus:border-accent focus:bg-white resize-none"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-border space-y-3">
            <h3 className="font-display font-bold text-sm text-ink inline-flex items-center gap-1.5">
              <Settings className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
              <span>Zugang & Standardwerte</span>
            </h3>

            <label className="flex items-start justify-between gap-3 text-xs cursor-pointer">
              <span>
                <strong className="block font-semibold text-ink">
                  Selbst-Registrierung erlauben
                </strong>
                <span className="text-[11px] text-ink-muted">
                  Wenn deaktiviert, können nur noch Admins neue Benutzer anlegen.
                </span>
              </span>
              <input
                type="checkbox"
                checked={allowRegistration}
                onChange={(e) => setAllowRegistration(e.target.checked)}
                className="mt-1 w-4 h-4 rounded border-border accent-accent"
              />
            </label>

            <label className="flex items-start justify-between gap-3 text-xs cursor-pointer">
              <span>
                <strong className="block font-semibold text-ink">
                  Gastmodus-Hinweis auf Startseite zeigen
                </strong>
                <span className="text-[11px] text-ink-muted">
                  Erinnert unangemeldete Lernende dezent an das Erstellen eines Profils.
                </span>
              </span>
              <input
                type="checkbox"
                checked={showGuestNotice}
                onChange={(e) => setShowGuestNotice(e.target.checked)}
                className="mt-1 w-4 h-4 rounded border-border accent-accent"
              />
            </label>

            <div className="flex items-center justify-between gap-3">
              <label htmlFor="defWeeklyGoal" className="text-xs font-semibold text-ink">
                Standard-Wochenziel für neue Konten
              </label>
              <input
                id="defWeeklyGoal"
                type="number"
                min={1}
                max={20}
                value={defaultWeeklyGoal}
                onChange={(e) => setDefaultWeeklyGoal(Number(e.target.value) || 5)}
                className="w-20 h-9 rounded-xl border border-border bg-canvas px-3 font-mono tabular-nums text-xs text-ink text-right focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={settingsBusy}
              className="h-10 px-5 rounded-xl bg-ink text-white hover:bg-ink/90 disabled:opacity-60 text-xs font-semibold"
            >
              {settingsBusy ? 'Speichert …' : 'Einstellungen speichern'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: AUDIT LOG */}
      {tab === 'audit' && (
        <section className="bg-white border border-border rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-1 min-w-[220px]">
              <input
                type="search"
                value={auditFilter}
                onChange={(e) => setAuditFilter(e.target.value)}
                placeholder="Protokoll filtern (Aktion, Konto, Details) …"
                aria-label="Protokoll filtern"
                className="w-full max-w-sm h-10 rounded-xl border border-border bg-canvas px-3 text-xs text-ink focus:outline-none focus:border-accent focus:bg-white"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadAudit()}
                disabled={loadingAudit}
                className="h-9 px-3 rounded-xl border border-border bg-white hover:bg-surface-muted text-xs font-semibold text-ink inline-flex items-center gap-1.5"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loadingAudit ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Laden</span>
              </button>

              {confirmClearAudit ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleClearAudit()}
                    className="h-9 px-3 rounded-xl bg-coral-err text-white text-xs font-semibold"
                  >
                    Wirklich leeren?
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAudit(false)}
                    className="h-9 px-3 rounded-xl border border-border text-xs font-medium text-ink-muted"
                  >
                    Abbrechen
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearAudit(true)}
                  className="h-9 px-3 rounded-xl border border-border text-xs font-semibold text-ink-muted hover:text-coral-err hover:border-red-200"
                >
                  Protokoll leeren
                </button>
              )}
            </div>
          </div>

          {filteredAudit.length === 0 ? (
            <p className="text-xs text-ink-subtle py-8 text-center">
              Keine Protokolleinträge vorhanden.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border text-[11px] font-semibold text-ink-subtle">
                    <th className="py-2 pr-4">Zeitpunkt</th>
                    <th className="py-2 px-3">Admin</th>
                    <th className="py-2 px-3">Aktion</th>
                    <th className="py-2 pl-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {filteredAudit.map((entry) => (
                    <tr key={entry.id} className="hover:bg-canvas">
                      <td className="py-2.5 pr-4 font-mono tabular-nums text-[11px] text-ink-subtle whitespace-nowrap">
                        {formatDateTime(entry.timestamp)}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-ink whitespace-nowrap">
                        @{entry.actorUsername}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-ink whitespace-nowrap">
                        {entry.action}
                      </td>
                      <td className="py-2.5 pl-3 text-ink-muted">{entry.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
