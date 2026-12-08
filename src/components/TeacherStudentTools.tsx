import {useEffect, useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  KeyRound,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {GlassSegmentedControl} from './GlassSegmentedControl';
import {GRADE_LEVELS, normalizeGradeLevel} from '../data/gradeLevels';
import type {AdminUserDetail, ClassInvite, Classroom, GradeLevel} from '../types/math';

export interface PendingNewStudentDraft {
  localId: string;
  displayName: string;
  username: string;
  password: string;
  email: string;
  enrollDirectly: boolean;
}

export interface CreatedStudentCredential {
  className: string;
  displayName: string;
  username: string;
  loginIdentifier: string;
  password: string;
  enrollmentMode: 'direct' | 'invited';
}

const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]{3,24}$/;
const PASSWORD_ALPHABET = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateSecurePassword(length = 10): string {
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  let result = '';
  for (let i = 0; i < length; i++) {
    result += PASSWORD_ALPHABET[bytes[i] % PASSWORD_ALPHABET.length];
  }
  return result;
}

export function suggestUsernameFromDisplay(displayName: string): string {
  const mapped = displayName
    .trim()
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9_.-]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^[._-]+|[._-]+$/g, '');
  return mapped.slice(0, 24);
}

function escapeCsvCell(value: string): string {
  const neutralized = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function downloadCredentialsCsv(rows: CreatedStudentCredential[], filenameBase: string) {
  const header = ['Klasse', 'Anzeigename', 'Benutzername', 'Anmeldung mit', 'Start-Passwort', 'Status'];
  const body = rows.map((r) => [
    r.className,
    r.displayName,
    `@${r.username}`,
    r.loginIdentifier,
    r.password,
    r.enrollmentMode === 'direct' ? 'Direkt in Klasse' : 'Eingeladen',
  ]);
  const csv = [header, ...body].map((row) => row.map(escapeCsvCell).join(';')).join('\n');
  const blob = new Blob(['\uFEFF' + csv], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenameBase.replace(/[^a-zA-Z0-9_-]/g, '_') || 'zugangsdaten'}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

interface CreatedCredentialsBannerProps {
  credentials: CreatedStudentCredential[];
  onDismiss: () => void;
  onNotify: (msg: string) => void;
}

export function CreatedCredentialsBanner({
  credentials,
  onDismiss,
  onNotify,
}: CreatedCredentialsBannerProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showPrintPreview, setShowPrintPreview] = useState(false);

  useEffect(() => {
    if (!showPrintPreview) return;
    document.body.classList.add('printing-login-cards');
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowPrintPreview(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.classList.remove('printing-login-cards');
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showPrintPreview]);

  if (credentials.length === 0) return null;

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const copySingle = async (item: CreatedStudentCredential) => {
    const text = `Mathewerkstatt-Zugang (${item.className})\nName: ${item.displayName}\nAnmeldung: ${item.loginIdentifier}\nPasswort: ${item.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(item.username);
      onNotify(`Zugangsdaten für ${item.displayName} kopiert.`);
      window.setTimeout(() => setCopiedKey((cur) => (cur === item.username ? null : cur)), 2000);
    } catch {
      onNotify('Kopieren fehlgeschlagen — bitte nutze den CSV-Download.');
    }
  };

  return (
    <section
      aria-label="Neu erstellte Schüler-Zugangsdaten"
      className="glass-panel-subtle border-emerald-300/70 rounded-[22px] p-5 space-y-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-emerald-soft text-emerald-ok grid place-items-center shrink-0 mt-0.5">
            <KeyRound className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display font-bold text-sm text-ink">
              {credentials.length === 1
                ? 'Neues Schülerkonto erstellt — Zugangsdaten jetzt sichern'
                : `${credentials.length} neue Schülerkonten erstellt — Zugangsdaten jetzt sichern`}
            </h3>
            <p className="text-[11px] text-ink-muted mt-0.5">
              Start-Passwörter werden aus Sicherheitsgründen nicht gespeichert und sind nach dem
              Schließen nicht mehr einsehbar.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowPrintPreview(true)}
            className="h-8 px-3 rounded-lg glass-control text-xs font-semibold text-ink inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kärtchen drucken</span>
          </button>
          <button
            type="button"
            onClick={() => {
              downloadCredentialsCsv(
                credentials,
                `zugangsdaten_${credentials[0]?.className ?? 'klasse'}`,
              );
              onNotify('Zugangsdaten als CSV heruntergeladen.');
            }}
            className="h-8 px-3 rounded-lg glass-control text-xs font-semibold text-ink inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>CSV speichern</span>
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Zugangsdaten-Übersicht schließen"
            className="w-8 h-8 rounded-lg glass-control grid place-items-center text-ink-muted hover:text-ink"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="atelier-card rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-border text-[11px] font-semibold text-ink-subtle">
              <th className="py-2 px-3">Name</th>
              <th className="py-2 px-3">Anmeldung</th>
              <th className="py-2 px-3">Start-Passwort</th>
              <th className="py-2 px-3">Status</th>
              <th className="py-2 px-3 text-right">Kopieren</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {credentials.map((item) => (
              <tr key={`${item.className}-${item.username}`}>
                <td className="py-2 px-3 font-semibold text-ink whitespace-nowrap">
                  {item.displayName}
                  <span className="font-normal text-[11px] text-ink-subtle ml-1.5">
                    · {item.className}
                  </span>
                </td>
                <td className="py-2 px-3 font-mono text-ink whitespace-nowrap">
                  {item.loginIdentifier}
                </td>
                <td className="py-2 px-3 font-mono font-semibold text-indigo-math whitespace-nowrap select-all">
                  {item.password}
                </td>
                <td className="py-2 px-3 text-[11px] text-emerald-ok whitespace-nowrap">
                  {item.enrollmentMode === 'direct' ? 'Direkt in Klasse' : 'Einladung gesendet'}
                </td>
                <td className="py-2 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => void copySingle(item)}
                    className="h-7 px-2.5 rounded-lg border border-border bg-canvas hover:bg-white text-[11px] font-semibold text-ink inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    {copiedKey === item.username ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-ok" aria-hidden="true" />
                        <span>Kopiert</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        <span>Kopieren</span>
                      </>
                    )}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showPrintPreview &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Zugangs-Kärtchen Druckvorschau"
            className="print-cards-root fixed inset-0 z-50 glass-backdrop overflow-y-auto p-4 sm:p-6"
          >
            <div className="max-w-4xl mx-auto bg-white rounded-2xl border border-border shadow-xl p-5 sm:p-7 space-y-5 print:max-w-none print:rounded-none print:border-0 print:shadow-none print:p-0">
              <div className="no-print flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
                <div>
                  <h2 className="font-display font-extrabold text-lg text-ink">
                    Zugangs-Kärtchen drucken
                  </h2>
                  <p className="text-xs text-ink-muted mt-0.5">
                    {credentials.length}{' '}
                    {credentials.length === 1 ? 'Kärtchen' : 'Kärtchen'} zum Ausschneiden ·
                    Passwörter werden nicht dauerhaft gespeichert.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="h-9 px-4 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Jetzt drucken</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPrintPreview(false)}
                    className="h-9 px-3.5 rounded-xl border border-border bg-canvas hover:bg-white text-xs font-semibold text-ink inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Schließen</span>
                  </button>
                </div>
              </div>

              <div className="print-cards-grid grid grid-cols-1 sm:grid-cols-2 gap-4">
                {credentials.map((item) => (
                  <article
                    key={`card-${item.className}-${item.username}`}
                    className="print-login-card rounded-xl border-2 border-dashed border-border-strong bg-white p-4 space-y-3 text-ink"
                  >
                    <div className="flex items-baseline justify-between gap-2 border-b border-border pb-2">
                      <span className="font-display font-extrabold text-sm tracking-tight text-ink">
                        mathe<span className="font-semibold text-ink-muted">werkstatt</span>
                      </span>
                      <span className="text-[11px] font-semibold text-ink-muted truncate">
                        Klasse: {item.className}
                      </span>
                    </div>

                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-ink-subtle font-semibold">
                        Name
                      </span>
                      <strong className="font-display font-bold text-base text-ink block truncate">
                        {item.displayName}
                      </strong>
                    </div>

                    <div className="grid grid-cols-1 gap-2">
                      <div className="rounded-lg border border-border bg-canvas/70 px-3 py-2">
                        <span className="block text-[10px] uppercase tracking-wider text-ink-subtle font-semibold">
                          Anmeldung
                        </span>
                        <span className="font-mono text-sm font-semibold text-ink break-all">
                          {item.loginIdentifier}
                        </span>
                      </div>
                      <div className="rounded-lg border border-indigo-math/30 bg-indigo-soft/40 px-3 py-2">
                        <span className="block text-[10px] uppercase tracking-wider text-ink-subtle font-semibold">
                          Start-Passwort
                        </span>
                        <span className="font-mono text-base font-bold tracking-wide text-ink select-all break-all">
                          {item.password}
                        </span>
                      </div>
                    </div>

                    <div className="pt-1 border-t border-border/70 space-y-0.5 text-[10px] text-ink-subtle">
                      {appUrl && (
                        <p className="font-mono text-ink-muted break-all">Seite: {appUrl}</p>
                      )}
                      <p>Bitte gut aufbewahren und geheim halten.</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </section>
  );
}

interface CreateClassWizardProps {
  currentUserId?: string;
  allStudents: AdminUserDetail[];
  loadingStudents: boolean;
  studentsError: string | null;
  onReloadStudents: () => void;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (payload: {
    name: string;
    description: string;
    gradeLevel: GradeLevel | null;
    inviteStudentIds: string[];
    newStudents: PendingNewStudentDraft[];
  }) => Promise<void>;
}

export function CreateClassWizard({
  currentUserId,
  allStudents,
  loadingStudents,
  studentsError,
  onReloadStudents,
  busy,
  onCancel,
  onSubmit,
}: CreateClassWizardProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [gradeLevel, setGradeLevel] = useState<GradeLevel | null>(null);
  const [setupMode, setSetupMode] = useState<'invite' | 'create'>('invite');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Draft list + live form for new student accounts
  const [queuedAccounts, setQueuedAccounts] = useState<PendingNewStudentDraft[]>([]);
  const [draftDisplayName, setDraftDisplayName] = useState('');
  const [draftUsername, setDraftUsername] = useState('');
  const [usernameEditedManually, setUsernameEditedManually] = useState(false);
  const [draftPassword, setDraftPassword] = useState(() => generateSecurePassword(10));
  const [draftEmail, setDraftEmail] = useState('');
  const [draftEnrollDirectly, setDraftEnrollDirectly] = useState(true);
  const [localError, setLocalError] = useState<string | null>(null);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const selectableAccounts = useMemo(
    () =>
      currentUserId ? allStudents.filter((s) => s.id !== currentUserId) : allStudents,
    [allStudents, currentUserId],
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('de').replace(/^@+/, '');
    if (!q) return selectableAccounts;
    return selectableAccounts.filter(
      (s) =>
        s.displayName.toLocaleLowerCase('de').includes(q) ||
        s.username.toLocaleLowerCase('de').includes(q),
    );
  }, [selectableAccounts, search]);

  const toggleStudent = (uid: string) => {
    setSelectedIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid],
    );
  };

  const selectAllVisible = () => {
    setSelectedIds((prev) => {
      const merged = new Set(prev);
      for (const s of filteredStudents) merged.add(s.id);
      return Array.from(merged).slice(0, 80);
    });
  };

  const validateCurrentDraft = (): PendingNewStudentDraft | null => {
    const cleanDisplay = (draftDisplayName.trim() || draftUsername.trim()).slice(0, 32);
    const cleanUsername = draftUsername.trim();
    const cleanEmail = draftEmail.trim().toLowerCase();

    if (!cleanDisplay && !cleanUsername) {
      return null;
    }
    if (!USERNAME_PATTERN.test(cleanUsername)) {
      setLocalError('Benutzername: 3–24 Zeichen (Buchstaben, Zahlen, _, ., -).');
      return null;
    }
    if (draftPassword.length < 8) {
      setLocalError('Das Start-Passwort muss mindestens 8 Zeichen lang sein.');
      return null;
    }
    const lowerU = cleanUsername.toLowerCase();
    const lowerD = cleanDisplay.toLowerCase();
    if (
      queuedAccounts.some(
        (q) => q.username.toLowerCase() === lowerU || q.displayName.toLowerCase() === lowerD,
      )
    ) {
      setLocalError(
        `„${cleanDisplay}“ (@${cleanUsername}) steht bereits in deiner Liste neuer Konten.`,
      );
      return null;
    }
    if (
      allStudents.some(
        (s) => s.username.toLowerCase() === lowerU || s.displayName.toLowerCase() === lowerD,
      )
    ) {
      setLocalError(
        `Ein Schülerkonto mit diesem Namen oder Benutzernamen existiert bereits — lade es im Tab „Schüler einladen“ ein.`,
      );
      return null;
    }
    return {
      localId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      displayName: cleanDisplay,
      username: cleanUsername,
      password: draftPassword,
      email: cleanEmail,
      enrollDirectly: draftEnrollDirectly,
    };
  };

  const handleAddDraftToQueue = () => {
    setLocalError(null);
    if (!draftDisplayName.trim() && !draftUsername.trim()) {
      setLocalError('Bitte gib mindestens einen Namen oder Benutzernamen ein.');
      return;
    }
    const valid = validateCurrentDraft();
    if (!valid) return;
    setQueuedAccounts((prev) => [...prev, valid]);
    setDraftDisplayName('');
    setDraftUsername('');
    setUsernameEditedManually(false);
    setDraftPassword(generateSecurePassword(10));
    setDraftEmail('');
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!name.trim()) {
      setLocalError('Bitte gib einen Klassennamen ein (z. B. Klasse 7a).');
      return;
    }

    let finalQueue = [...queuedAccounts];
    // If teacher typed a new student draft without clicking "+ Zur Liste", include it seamlessly
    if (draftDisplayName.trim() || draftUsername.trim()) {
      const pending = validateCurrentDraft();
      if (!pending) return;
      finalQueue = [...finalQueue, pending];
    }

    await onSubmit({
      name: name.trim(),
      description: description.trim(),
      gradeLevel,
      inviteStudentIds: selectedIds,
      newStudents: finalQueue,
    });
  };

  const totalAdded = selectedIds.length + queuedAccounts.length;

  return (
    <form
      onSubmit={(e) => void handleFormSubmit(e)}
      className="bg-canvas/85 border border-border rounded-2xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display font-bold text-sm text-ink">Neue Klasse anlegen</h3>
          <p className="text-[11px] text-ink-muted">
            Du kannst direkt beim Erstellen bestehende Schüler &amp; Lehrkräfte einladen oder neue
            Schülerkonten anlegen.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="h-8 px-2.5 rounded-lg glass-control text-xs text-ink-muted hover:text-ink whitespace-nowrap shrink-0"
        >
          Abbrechen
        </button>
      </div>

      {/* Step 1: Class basics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label
            htmlFor="newClassName"
            className="block text-[11px] font-medium text-ink-muted mb-1"
          >
            Klassenname *
          </label>
          <input
            id="newClassName"
            type="text"
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="z. B. Klasse 7a · Mathematik"
            className="w-full h-10 rounded-xl glass-well px-3 text-xs text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
          />
        </div>
        <div>
          <label
            htmlFor="newClassGrade"
            className="block text-[11px] font-medium text-ink-muted mb-1"
          >
            Jahrgang / Klassenstufe
          </label>
          <select
            id="newClassGrade"
            value={gradeLevel ?? ''}
            onChange={(e) => setGradeLevel(normalizeGradeLevel(e.target.value))}
            className="w-full h-10 rounded-xl glass-well px-3 text-xs font-medium text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
          >
            <option value="">Kein fester Jahrgang</option>
            {GRADE_LEVELS.map((g) => (
              <option key={g} value={g}>
                Klasse {g}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="newClassDesc"
            className="block text-[11px] font-medium text-ink-muted mb-1"
          >
            Beschreibung (optional)
          </label>
          <input
            id="newClassDesc"
            type="text"
            maxLength={200}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="z. B. Schuljahr 2026/27 · Bruchrechnung"
            className="w-full h-10 rounded-xl glass-well px-3 text-xs text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
          />
        </div>
      </div>

      {/* Step 2: Optional students (Invite existing vs Create new accounts) */}
      <div className="pt-3 border-t border-border/80 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <GlassSegmentedControl
            ariaLabel="Schüler beim Erstellen hinzufügen"
            size="sm"
            tone="light"
            value={setupMode}
            onChange={setSetupMode}
            options={[
              {
                value: 'invite',
                label: 'Bestehende einladen',
                icon: <Users className="w-3.5 h-3.5" aria-hidden="true" />,
                badge: selectedIds.length || undefined,
              },
              {
                value: 'create',
                label: 'Neue Konten anlegen',
                icon: <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />,
                badge: queuedAccounts.length || undefined,
              },
            ]}
          />
          <span className="text-[11px] text-ink-subtle font-mono tabular-nums">
            {totalAdded === 0
              ? 'Optional — auch später möglich'
              : `${selectedIds.length} Einl. · ${queuedAccounts.length} neu`}
          </span>
        </div>

        {setupMode === 'invite' ? (
          <div className="atelier-card rounded-xl p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative flex-1 min-w-0 w-full sm:w-auto sm:min-w-[180px]">
                <Search
                  className="w-3.5 h-3.5 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Schüler oder Lehrkraft suchen (Name / @Benutzername) …"
                  className="w-full h-9 rounded-lg glass-well pl-8 pr-3 text-xs text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                />
              </label>
              <div className="flex items-center gap-1.5 text-[11px]">
                {filteredStudents.length > 0 && (
                  <button
                    type="button"
                    onClick={selectAllVisible}
                    className="h-9 px-2.5 rounded-lg glass-control font-medium text-ink-muted hover:text-ink whitespace-nowrap"
                  >
                    Alle wählen
                  </button>
                )}
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="h-9 px-2.5 rounded-lg glass-control font-medium text-ink-muted hover:text-coral-err whitespace-nowrap"
                  >
                    Leeren ({selectedIds.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={onReloadStudents}
                  title="Schülerliste neu laden"
                  aria-label="Schülerliste neu laden"
                  className="w-9 h-9 rounded-lg glass-control grid place-items-center text-ink-muted hover:text-ink"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${loadingStudents ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>

            {studentsError ? (
              <p className="text-xs text-coral-err bg-coral-soft border border-red-200 rounded-lg px-3 py-2">
                {studentsError}
              </p>
            ) : loadingStudents && selectableAccounts.length === 0 ? (
              <p className="text-xs text-ink-subtle py-4 text-center">
                Kontenliste wird geladen …
              </p>
            ) : selectableAccounts.length === 0 ? (
              <div className="py-4 text-center space-y-1">
                <p className="text-xs font-medium text-ink-muted">
                  Es gibt noch keine weiteren registrierten Konten.
                </p>
                <button
                  type="button"
                  onClick={() => setSetupMode('create')}
                  className="text-xs font-semibold text-accent hover:text-accent-hover"
                >
                  Jetzt direkt neue Schülerkonten anlegen →
                </button>
              </div>
            ) : filteredStudents.length === 0 ? (
              <p className="text-xs text-ink-subtle py-4 text-center">
                Kein Konto passt zu „{search}“.
              </p>
            ) : (
              <div className="max-h-52 overflow-y-auto editorial-scroll divide-y divide-border/70 border border-border/80 rounded-lg bg-canvas/50">
                {filteredStudents.map((student) => {
                  const checked = selectedSet.has(student.id);
                  return (
                    <label
                      key={student.id}
                      className={`px-3 py-2 flex items-center justify-between gap-3 text-xs cursor-pointer transition-colors ${
                        checked ? 'bg-accent-soft/60' : 'hover:bg-white/80'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleStudent(student.id)}
                          className="w-4 h-4 rounded border-border accent-accent shrink-0"
                        />
                        <span className="min-w-0 truncate flex items-center gap-1.5">
                          <strong className="font-semibold text-ink truncate">
                            {student.displayName}
                          </strong>
                          {student.role === 'lehrer' && (
                            <span className="px-1.5 py-0.5 rounded-md bg-indigo-soft text-indigo-math border border-indigo-math/25 text-[10px] font-semibold shrink-0">
                              Lehrer
                            </span>
                          )}
                          <span className="font-mono text-[11px] text-ink-subtle truncate">
                            @{student.username}
                          </span>
                        </span>
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-ink-subtle whitespace-nowrap shrink-0">
                        {student.solved} gel. · {student.points} Pkt
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="atelier-card rounded-xl p-3.5 space-y-3">
            <p className="text-[11px] text-ink-muted">
              Datenschutz-Tipp (DSGVO): Empfohlen sind Spitznamen oder Kürzel (z. B. „Lena M.“)
              ohne echte E-Mail-Adresse.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div>
                <label
                  htmlFor="wizardStudentDisplay"
                  className="block text-[11px] font-medium text-ink-muted mb-1"
                >
                  Anzeigename *
                </label>
                <input
                  id="wizardStudentDisplay"
                  type="text"
                  maxLength={32}
                  value={draftDisplayName}
                  onChange={(e) => {
                    const next = e.target.value;
                    setDraftDisplayName(next);
                    if (!usernameEditedManually) {
                      setDraftUsername(suggestUsernameFromDisplay(next));
                    }
                  }}
                  placeholder="z. B. Lena M."
                  className="w-full h-9 rounded-lg glass-well px-2.5 text-xs text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                />
              </div>
              <div>
                <label
                  htmlFor="wizardStudentUsername"
                  className="block text-[11px] font-medium text-ink-muted mb-1"
                >
                  Benutzername *
                </label>
                <input
                  id="wizardStudentUsername"
                  type="text"
                  maxLength={24}
                  value={draftUsername}
                  onChange={(e) => {
                    setUsernameEditedManually(true);
                    setDraftUsername(e.target.value);
                  }}
                  placeholder="z. B. lena.m"
                  className="w-full h-9 rounded-lg glass-well px-2.5 font-mono text-xs text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                />
              </div>
              <div>
                <label
                  htmlFor="wizardStudentPassword"
                  className="block text-[11px] font-medium text-ink-muted mb-1"
                >
                  Start-Passwort (min. 8) *
                </label>
                <div className="flex gap-1">
                  <input
                    id="wizardStudentPassword"
                    type="text"
                    value={draftPassword}
                    onChange={(e) => setDraftPassword(e.target.value)}
                    placeholder="Mind. 8 Zeichen"
                    className="flex-1 min-w-0 h-9 rounded-lg glass-well px-2.5 font-mono text-xs text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setDraftPassword(generateSecurePassword(10))}
                    title="Neues Zufallspasswort erzeugen"
                    aria-label="Neues Zufallspasswort erzeugen"
                    className="w-9 h-9 rounded-lg glass-control grid place-items-center text-ink-muted hover:text-accent shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div>
                <label
                  htmlFor="wizardStudentEmail"
                  className="block text-[11px] font-medium text-ink-muted mb-1"
                >
                  E-Mail (optional)
                </label>
                <input
                  id="wizardStudentEmail"
                  type="email"
                  value={draftEmail}
                  onChange={(e) => setDraftEmail(e.target.value)}
                  placeholder="Leer = Login per Name"
                  className="w-full h-9 rounded-lg glass-well px-2.5 text-xs text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <label className="inline-flex items-center gap-2 text-xs text-ink-muted cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={draftEnrollDirectly}
                  onChange={(e) => setDraftEnrollDirectly(e.target.checked)}
                  className="w-4 h-4 rounded border-border accent-accent"
                />
                <span>Direkt in die Klasse aufnehmen (sonst als Einladung senden)</span>
              </label>
              <button
                type="button"
                onClick={handleAddDraftToQueue}
                className="h-8 px-3 rounded-lg glass-control text-xs font-semibold text-ink hover:text-accent inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Weiteres Konto vormerken</span>
              </button>
            </div>

            {queuedAccounts.length > 0 && (
              <div className="divide-y divide-border/70 border border-border rounded-lg bg-canvas/60 px-3">
                {queuedAccounts.map((draft) => (
                  <div
                    key={draft.localId}
                    className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <strong className="font-semibold text-ink">{draft.displayName}</strong>{' '}
                      <span className="font-mono text-[11px] text-ink-subtle">
                        @{draft.username}
                      </span>
                      <span className="text-[11px] text-ink-subtle ml-2">
                        · {draft.enrollDirectly ? 'Direkt in Klasse' : 'Einladung'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono text-[11px] text-indigo-math">
                        {draft.password}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setQueuedAccounts((prev) =>
                            prev.filter((q) => q.localId !== draft.localId),
                          )
                        }
                        aria-label={`${draft.displayName} aus Liste entfernen`}
                        className="text-ink-subtle hover:text-coral-err"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {localError && (
        <p
          role="alert"
          className="text-xs text-coral-err bg-coral-soft border border-red-200 rounded-xl px-3 py-2"
        >
          {localError}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="text-[11px] text-ink-subtle">
          Eingeladene Lehrkräfte erhalten automatisch volle Verwaltungsrechte in der Klasse. Neue
          Konten erhalten immer die Rolle „Schüler“.
        </span>
        <button
          type="submit"
          disabled={busy}
          className="h-10 px-4 rounded-xl bg-accent text-white hover:bg-accent-hover disabled:opacity-60 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          {busy
            ? 'Erstellt Klasse & Konten …'
            : totalAdded > 0 || draftDisplayName.trim() || draftUsername.trim()
              ? 'Klasse erstellen & hinzufügen'
              : 'Klasse erstellen'}
        </button>
      </div>
    </form>
  );
}

interface ClassStudentInvitePanelProps {
  currentUserId?: string;
  classroom: Classroom;
  classInvites: ClassInvite[];
  allStudents: AdminUserDetail[];
  loadingStudents: boolean;
  studentsError: string | null;
  onReloadStudents: () => void;
  busyStudentIds: Record<string, boolean>;
  onInviteAccount: (student: AdminUserDetail) => Promise<void>;
  onDirectAddAccount?: (account: AdminUserDetail) => Promise<void>;
  onInviteByExactName: (rawName: string) => Promise<void>;
  onCancelInvite: (inv: ClassInvite) => Promise<void>;
  onCreateStudent: (payload: {
    displayName: string;
    username: string;
    password: string;
    email: string;
    enrollDirectly: boolean;
  }) => Promise<boolean>;
}

export function ClassStudentInvitePanel({
  currentUserId,
  classroom,
  classInvites,
  allStudents,
  loadingStudents,
  studentsError,
  onReloadStudents,
  busyStudentIds,
  onInviteAccount,
  onDirectAddAccount,
  onInviteByExactName,
  onCancelInvite,
  onCreateStudent,
}: ClassStudentInvitePanelProps) {
  const [mode, setMode] = useState<'directory' | 'create'>('directory');
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'available' | 'teachers'>('all');
  const [exactBusy, setExactBusy] = useState(false);

  // Create student state
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameEdited, setUsernameEdited] = useState(false);
  const [password, setPassword] = useState(() => generateSecurePassword(10));
  const [email, setEmail] = useState('');
  const [enrollDirectly, setEnrollDirectly] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const memberSet = useMemo(() => new Set(classroom.memberUids), [classroom.memberUids]);
  const inviteByUid = useMemo(() => {
    const map = new Map<string, ClassInvite>();
    for (const inv of classInvites) {
      map.set(inv.studentUid, inv);
    }
    return map;
  }, [classInvites]);

  const visibleDirectory = useMemo(
    () =>
      allStudents.filter(
        (s) => s.id !== classroom.teacherUid && (!currentUserId || s.id !== currentUserId),
      ),
    [allStudents, classroom.teacherUid, currentUserId],
  );

  const teacherCount = useMemo(
    () => visibleDirectory.filter((s) => s.role === 'lehrer').length,
    [visibleDirectory],
  );

  const effectiveFilter = filterMode === 'teachers' && teacherCount === 0 ? 'all' : filterMode;

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('de').replace(/^@+/, '');
    return visibleDirectory.filter((s) => {
      if (effectiveFilter === 'available') {
        const inv = inviteByUid.get(s.id);
        if (memberSet.has(s.id) || inv?.status === 'pending') return false;
      } else if (effectiveFilter === 'teachers') {
        if (s.role !== 'lehrer') return false;
      }
      if (!q) return true;
      return (
        s.displayName.toLocaleLowerCase('de').includes(q) ||
        s.username.toLocaleLowerCase('de').includes(q)
      );
    });
  }, [visibleDirectory, inviteByUid, memberSet, effectiveFilter, search]);

  const availableCount = useMemo(
    () =>
      visibleDirectory.filter((s) => {
        if (memberSet.has(s.id)) return false;
        return inviteByUid.get(s.id)?.status !== 'pending';
      }).length,
    [visibleDirectory, inviteByUid, memberSet],
  );

  const handleExactInvite = async () => {
    const cleaned = search.trim();
    if (!cleaned) return;
    setExactBusy(true);
    await onInviteByExactName(cleaned);
    setExactBusy(false);
    setSearch('');
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    const cleanUsername = username.trim();
    const cleanDisplay = (displayName.trim() || cleanUsername).slice(0, 32);
    if (!USERNAME_PATTERN.test(cleanUsername)) {
      setCreateError('Benutzername: 3–24 Zeichen (Buchstaben, Zahlen, _, ., -).');
      return;
    }
    if (password.length < 8) {
      setCreateError('Das Start-Passwort muss mindestens 8 Zeichen lang sein.');
      return;
    }
    setCreating(true);
    const ok = await onCreateStudent({
      displayName: cleanDisplay,
      username: cleanUsername,
      password,
      email: email.trim().toLowerCase(),
      enrollDirectly,
    });
    setCreating(false);
    if (ok) {
      setDisplayName('');
      setUsername('');
      setUsernameEdited(false);
      setPassword(generateSecurePassword(10));
      setEmail('');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
          <h4 className="font-display font-bold text-sm text-ink">
            Schüler &amp; Lehrkräfte zu „{classroom.name}“ hinzufügen
          </h4>
        </div>

        <GlassSegmentedControl
          ariaLabel="Mitglieder hinzufügen"
          size="xs"
          tone="light"
          value={mode}
          onChange={setMode}
          options={[
            {
              value: 'directory',
              label: 'Alle einladen',
              icon: <Users className="w-3 h-3" aria-hidden="true" />,
              badge: visibleDirectory.length || undefined,
            },
            {
              value: 'create',
              label: 'Neues Konto anlegen',
              icon: <UserPlus className="w-3 h-3" aria-hidden="true" />,
            },
          ]}
        />
      </div>

      {mode === 'directory' ? (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative flex-1 min-w-0 w-full sm:w-auto sm:min-w-[200px]">
              <Search
                className="w-3.5 h-3.5 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="inviteStudentInput"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && search.trim() && filteredStudents.length === 0) {
                    e.preventDefault();
                    void handleExactInvite();
                  }
                }}
                placeholder="Schüler oder Lehrkraft suchen (Name / @Benutzername) …"
                className="w-full h-10 rounded-xl glass-well pl-9 pr-3.5 text-xs text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
              />
            </label>

            <GlassSegmentedControl
              ariaLabel="Kontenfilter"
              size="xs"
              tone="ink"
              value={effectiveFilter}
              onChange={(val) => setFilterMode(val)}
              options={[
                {value: 'all', label: `Alle (${visibleDirectory.length})`},
                {value: 'available', label: `Einladbar (${availableCount})`},
                ...(teacherCount > 0
                  ? [{value: 'teachers' as const, label: `Lehrer (${teacherCount})`}]
                  : []),
              ]}
            />

            <button
              type="button"
              onClick={onReloadStudents}
              title="Schülerliste aktualisieren"
              aria-label="Schülerliste aktualisieren"
              className="w-10 h-10 rounded-xl glass-control grid place-items-center text-ink-muted hover:text-ink shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingStudents ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          {studentsError ? (
            <div className="rounded-xl border border-red-200 bg-coral-soft px-3.5 py-2.5 text-xs text-coral-err flex flex-wrap items-center justify-between gap-2">
              <span>{studentsError}</span>
              <button
                type="button"
                onClick={onReloadStudents}
                className="font-semibold underline hover:no-underline"
              >
                Erneut versuchen
              </button>
            </div>
          ) : loadingStudents && visibleDirectory.length === 0 ? (
            <p className="text-xs text-ink-subtle py-5 text-center rounded-xl border border-border bg-canvas/60">
              Alle Konten werden geladen …
            </p>
          ) : visibleDirectory.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-strong bg-canvas/60 px-4 py-5 text-center space-y-1.5">
              <p className="text-xs font-semibold text-ink">
                Noch keine weiteren Konten vorhanden
              </p>
              <p className="text-[11px] text-ink-muted">
                Lege direkt ein neues Schülerkonto für „{classroom.name}“ an.
              </p>
              <button
                type="button"
                onClick={() => setMode('create')}
                className="mt-1 h-8 px-3 rounded-lg bg-accent text-white hover:bg-accent-hover text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Neues Schülerkonto anlegen</span>
              </button>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="rounded-xl border border-border bg-canvas/60 px-4 py-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-ink-muted">
                {search.trim()
                  ? `Kein Konto passt zu „${search.trim()}“.`
                  : 'Alle registrierten Konten sind bereits in dieser Klasse oder eingeladen.'}
              </span>
              {search.trim() && (
                <button
                  type="button"
                  disabled={exactBusy}
                  onClick={() => void handleExactInvite()}
                  className="h-8 px-3 rounded-lg glass-control font-semibold text-accent inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Send className="w-3 h-3" aria-hidden="true" />
                  <span>{exactBusy ? 'Sucht …' : `Exakt „${search.trim()}“ einladen`}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="max-h-64 overflow-y-auto editorial-scroll divide-y divide-border/70 rounded-xl border border-border bg-canvas/60">
              {filteredStudents.map((student) => {
                const isMember = memberSet.has(student.id);
                const invite = inviteByUid.get(student.id);
                const isPending = !isMember && invite?.status === 'pending';
                const isDeclined = !isMember && invite?.status === 'declined';
                const isBusy = Boolean(busyStudentIds[student.id]);

                return (
                  <div
                    key={student.id}
                    className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs hover:bg-white/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <strong className="font-semibold text-ink">{student.displayName}</strong>
                        {student.role === 'lehrer' && (
                          <span className="px-1.5 py-0.5 rounded-md bg-indigo-soft text-indigo-math border border-indigo-math/25 text-[10px] font-semibold">
                            Lehrer
                          </span>
                        )}
                        <span className="font-mono text-[11px] text-ink-subtle">
                          @{student.username}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-ink-subtle">
                        {student.role === 'lehrer'
                          ? 'Erhält volle Verwaltungsrechte in der Klasse'
                          : `${student.solved} gelöst · ${student.points} Pkt · ${student.streakDays}d Streak`}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {isMember ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-ok whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Mitglied</span>
                        </span>
                      ) : isPending && invite ? (
                        <>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-hint whitespace-nowrap">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Eingeladen</span>
                          </span>
                          {onDirectAddAccount && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void onDirectAddAccount(student)}
                              title="Ohne Warten direkt in die Klasse aufnehmen"
                              className="h-7 px-2 rounded-lg glass-control text-[11px] font-semibold text-indigo-math hover:text-ink disabled:opacity-50 whitespace-nowrap"
                            >
                              Direkt
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void onCancelInvite(invite)}
                            className="h-7 px-2 rounded-lg glass-control text-[11px] font-medium text-ink-muted hover:text-coral-err disabled:opacity-50 whitespace-nowrap"
                          >
                            Zurückziehen
                          </button>
                        </>
                      ) : (
                        <>
                          {isDeclined && (
                            <span className="text-[11px] text-ink-subtle whitespace-nowrap">
                              Abgelehnt
                            </span>
                          )}
                          {onDirectAddAccount && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void onDirectAddAccount(student)}
                              title="Ohne Warten direkt in die Klasse aufnehmen"
                              className="h-8 px-2.5 rounded-lg glass-control disabled:opacity-60 text-[11px] font-semibold text-ink hover:text-indigo-math inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                            >
                              <Plus className="w-3 h-3" aria-hidden="true" />
                              <span>Direkt</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void onInviteAccount(student)}
                            className="h-8 px-3 rounded-lg bg-accent text-white hover:bg-accent-hover disabled:opacity-60 text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                          >
                            <Send className="w-3 h-3" aria-hidden="true" />
                            <span>
                              {isBusy
                                ? 'Lädt …'
                                : isDeclined
                                  ? 'Erneut einladen'
                                  : 'Einladen'}
                            </span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <p className="text-[11px] text-ink-subtle">
            Eingeladene Konten sehen die Einladung auf ihrer Startseite und unter „Meine Klassen“.
            Über „Direkt“ werden sie sofort aufgenommen. Eingeladene Lehrkräfte erhalten
            automatisch volle Verwaltungsrechte in der Klasse.
          </p>
        </div>
      ) : (
        <form
          onSubmit={(e) => void handleCreateSubmit(e)}
          className="rounded-xl border border-border bg-canvas/75 p-4 space-y-3"
        >
          <p className="text-[11px] text-ink-muted">
            Datenschutz-Tipp (DSGVO): Empfohlen sind Spitznamen oder Kürzel (z. B. „Max K.“)
            ohne echte E-Mail-Adresse.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div>
              <label
                htmlFor="inlineStudentDisplay"
                className="block text-[11px] font-medium text-ink-muted mb-1"
              >
                Anzeigename *
              </label>
              <input
                id="inlineStudentDisplay"
                type="text"
                maxLength={32}
                value={displayName}
                onChange={(e) => {
                  const next = e.target.value;
                  setDisplayName(next);
                  if (!usernameEdited) {
                    setUsername(suggestUsernameFromDisplay(next));
                  }
                }}
                placeholder="z. B. Max K."
                className="w-full h-9 rounded-lg glass-well px-2.5 text-xs text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="inlineStudentUsername"
                className="block text-[11px] font-medium text-ink-muted mb-1"
              >
                Benutzername *
              </label>
              <input
                id="inlineStudentUsername"
                type="text"
                maxLength={24}
                value={username}
                onChange={(e) => {
                  setUsernameEdited(true);
                  setUsername(e.target.value);
                }}
                placeholder="z. B. max.k"
                className="w-full h-9 rounded-lg glass-well px-2.5 font-mono text-xs text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="inlineStudentPassword"
                className="block text-[11px] font-medium text-ink-muted mb-1"
              >
                Start-Passwort (min. 8) *
              </label>
              <div className="flex gap-1">
                <input
                  id="inlineStudentPassword"
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="flex-1 min-w-0 h-9 rounded-lg glass-well px-2.5 font-mono text-xs text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setPassword(generateSecurePassword(10))}
                  title="Neues Zufallspasswort erzeugen"
                  aria-label="Neues Zufallspasswort erzeugen"
                  className="w-9 h-9 rounded-lg glass-control grid place-items-center text-ink-muted hover:text-accent shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="inlineStudentEmail"
                className="block text-[11px] font-medium text-ink-muted mb-1"
              >
                E-Mail (optional)
              </label>
              <input
                id="inlineStudentEmail"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Leer = Login per Name"
                className="w-full h-9 rounded-lg glass-well px-2.5 text-xs text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
              />
            </div>
          </div>

          {createError && (
            <p
              role="alert"
              className="text-xs text-coral-err bg-coral-soft border border-red-200 rounded-lg px-3 py-2"
            >
              {createError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <label className="inline-flex items-center gap-2 text-xs text-ink-muted cursor-pointer select-none">
              <input
                type="checkbox"
                checked={enrollDirectly}
                onChange={(e) => setEnrollDirectly(e.target.checked)}
                className="w-4 h-4 rounded border-border accent-accent"
              />
              <span>
                Direkt in „{classroom.name}“ aufnehmen (sonst als Einladung senden)
              </span>
            </label>

            <button
              type="submit"
              disabled={creating}
              className="h-9 px-4 rounded-xl bg-accent text-white hover:bg-accent-hover disabled:opacity-60 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{creating ? 'Erstellt Konto …' : 'Schülerkonto anlegen'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
