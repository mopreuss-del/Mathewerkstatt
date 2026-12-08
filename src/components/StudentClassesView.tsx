import {useCallback, useEffect, useState} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ClipboardCheck,
  Clock,
  GraduationCap,
  LogOut,
  Mail,
  Megaphone,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import {useAuth} from '../context/AuthContext';
import {
  GRADE_LABELS,
  cloudAcceptClassInvite,
  cloudDeclineClassInvite,
  cloudGetOwnTestSubmission,
  cloudLeaveClassroom,
  cloudListClassTests,
  cloudListStudentClasses,
  cloudListStudentInvites,
} from '../utils/cloudClasses';
import {ClassTestRunner} from './ClassTestRunner';
import type {ClassInvite, ClassTest, ClassTestSubmission, Classroom} from '../types/math';

interface StudentClassesViewProps {
  onBackHome: () => void;
  onOpenAuth: () => void;
  onOpenTeacherClass?: (classId: string) => void;
  onDataChanged: () => void;
  onNotify: (message: string) => void;
}

function gradeBadgeClass(grade: number): string {
  if (grade <= 2) return 'bg-emerald-soft text-emerald-ok border-emerald-200';
  if (grade <= 4) return 'bg-indigo-soft text-indigo-math border-indigo-200';
  return 'bg-coral-soft text-coral-err border-red-200';
}

function formatDateOnly(iso: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('de-DE', {dateStyle: 'medium'}).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function StudentClassesView({
  onBackHome,
  onOpenAuth,
  onOpenTeacherClass,
  onDataChanged,
  onNotify,
}: StudentClassesViewProps) {
  const {user, isAuthenticated} = useAuth();

  const [invites, setInvites] = useState<ClassInvite[]>([]);
  const [classes, setClasses] = useState<Classroom[]>([]);
  const [testsByClass, setTestsByClass] = useState<Record<string, ClassTest[]>>({});
  const [submissionsByTest, setSubmissionsByTest] = useState<
    Record<string, ClassTestSubmission | null>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyInviteId, setBusyInviteId] = useState<string | null>(null);
  const [confirmLeaveId, setConfirmLeaveId] = useState<string | null>(null);
  const [activeTest, setActiveTest] = useState<ClassTest | null>(null);

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);

    const [invRes, clsRes] = await Promise.all([
      cloudListStudentInvites(user.id),
      cloudListStudentClasses(user.id),
    ]);

    if (!invRes.ok) {
      setError(invRes.error);
    } else {
      setInvites(invRes.invites);
    }

    if (!clsRes.ok) {
      setError(clsRes.error);
      setLoading(false);
      return;
    }

    setClasses(clsRes.classes);

    if (clsRes.classes.length > 0) {
      const testPairs = await Promise.all(
        clsRes.classes.map(async (cls) => ({
          classId: cls.id,
          res: await cloudListClassTests(cls.id),
        })),
      );
      const nextTests: Record<string, ClassTest[]> = {};
      const allTests: ClassTest[] = [];
      for (const pair of testPairs) {
        if (pair.res.ok) {
          nextTests[pair.classId] = pair.res.tests;
          allTests.push(...pair.res.tests);
        }
      }
      setTestsByClass(nextTests);

      const subPairs = await Promise.all(
        allTests.map(async (t) => ({
          testId: t.id,
          sub: await cloudGetOwnTestSubmission(t.classId, t.id, user.id),
        })),
      );
      const nextSubs: Record<string, ClassTestSubmission | null> = {};
      for (const sp of subPairs) {
        nextSubs[sp.testId] = sp.sub;
      }
      setSubmissionsByTest(nextSubs);
    } else {
      setTestsByClass({});
      setSubmissionsByTest({});
    }

    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (isAuthenticated && user) {
      void loadAll();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated, user, loadAll]);

  if (!isAuthenticated || !user) {
    return (
      <section className="atelier-card rounded-[22px] p-8 text-center space-y-3">
        <Users className="w-7 h-7 text-indigo-math mx-auto" aria-hidden="true" />
        <h2 className="font-display font-bold text-lg text-ink">Anmeldung erforderlich</h2>
        <p className="text-sm text-ink-muted max-w-md mx-auto">
          Melde dich mit deinem Konto an, um Klasseneinladungen anzunehmen und Klassentests zu
          schreiben.
        </p>
        <div className="flex items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={onOpenAuth}
            className="h-10 px-4 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            Jetzt anmelden
          </button>
          <button
            type="button"
            onClick={onBackHome}
            className="h-10 px-4 rounded-xl glass-control text-xs font-semibold text-ink-muted hover:text-ink transition-colors whitespace-nowrap"
          >
            Zur Übersicht
          </button>
        </div>
      </section>
    );
  }

  if (activeTest) {
    return (
      <ClassTestRunner
        test={activeTest}
        existingSubmission={submissionsByTest[activeTest.id] ?? null}
        onBack={() => setActiveTest(null)}
        onSubmitted={(sub) => {
          setSubmissionsByTest((prev) => ({...prev, [activeTest.id]: sub}));
          onDataChanged();
        }}
        onNotify={onNotify}
      />
    );
  }

  const handleAccept = async (inv: ClassInvite) => {
    setError(null);
    setBusyInviteId(inv.id);
    const res = await cloudAcceptClassInvite(inv, user.id);
    setBusyInviteId(null);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    if (user.role === 'lehrer' || user.role === 'admin') {
      onNotify(
        `Du bist jetzt als Lehrkraft in „${inv.className}“ und kannst sie im Lehrer-Panel verwalten.`,
      );
    } else {
      onNotify(`Du bist jetzt Mitglied in „${inv.className}“.`);
    }
    await loadAll();
    onDataChanged();
  };

  const handleDecline = async (inv: ClassInvite) => {
    setError(null);
    setBusyInviteId(inv.id);
    const res = await cloudDeclineClassInvite(inv.id);
    setBusyInviteId(null);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setInvites((prev) => prev.filter((i) => i.id !== inv.id));
    onNotify(`Einladung für „${inv.className}“ abgelehnt.`);
    onDataChanged();
  };

  const handleLeave = async (cls: Classroom) => {
    setError(null);
    const res = await cloudLeaveClassroom(cls, user.id);
    setConfirmLeaveId(null);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onNotify(`Du hast „${cls.name}“ verlassen.`);
    await loadAll();
    onDataChanged();
  };

  const allTests = classes.flatMap((c) => testsByClass[c.id] ?? []);
  const openUnsubmitted = allTests.filter(
    (t) => t.status === 'open' && !submissionsByTest[t.id],
  );
  const completedTests = allTests.filter((t) => Boolean(submissionsByTest[t.id]));

  return (
    <div className="space-y-6">
      {/* Header */}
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
            <span className="font-medium text-ink-muted">Meine Klassen</span>
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-ink">
            Meine Klassen & Tests
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Dein Benutzername für Einladungen:{' '}
            <span className="font-mono font-semibold text-ink">@{user.username}</span>{' '}
            (Anzeigename: <strong className="font-semibold text-ink">{user.displayName}</strong>)
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void loadAll();
            onDataChanged();
            onNotify('Klassen aktualisiert.');
          }}
          className="h-10 px-3.5 rounded-xl glass-control text-xs font-semibold text-ink inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Aktualisieren</span>
        </button>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-coral-soft px-4 py-3 text-xs text-coral-err flex items-start justify-between gap-3"
        >
          <span className="inline-flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Fehlermeldung schließen"
            className="text-coral-err hover:opacity-75 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Pending Invitations */}
      {invites.length > 0 && (
        <section className="glass-panel-subtle border-accent/25 rounded-[22px] p-5 space-y-3">
          <div className="flex items-center gap-2 text-accent">
            <Mail className="w-4 h-4" aria-hidden="true" />
            <h2 className="font-display font-bold text-base text-ink">
              Offene Klasseneinladungen ({invites.length})
            </h2>
          </div>
          <div className="space-y-2.5">
            {invites.map((inv) => {
              const busy = busyInviteId === inv.id;
              return (
                <div
                  key={inv.id}
                  className="atelier-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <strong className="font-display font-bold text-sm text-ink block">
                      {inv.className}
                    </strong>
                    <span className="text-xs text-ink-muted">
                      Eingeladen von {inv.teacherName} · {formatDateOnly(inv.updatedAt)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleAccept(inv)}
                      className="h-9 px-3.5 rounded-xl bg-ink text-white hover:bg-ink/90 disabled:opacity-60 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{busy ? 'Tritt bei …' : 'Annehmen'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDecline(inv)}
                      className="h-9 px-3 rounded-xl glass-control disabled:opacity-60 text-xs font-medium text-ink-muted hover:text-ink transition-colors whitespace-nowrap"
                    >
                      Ablehnen
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Open Class Tests (Highlighted) */}
      {openUnsubmitted.length > 0 && (
        <section className="atelier-card border-indigo-math/25 rounded-[22px] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-indigo-math" aria-hidden="true" />
            <h2 className="font-display font-bold text-base text-ink">
              Offene Klassentests ({openUnsubmitted.length})
            </h2>
          </div>
          <div className="space-y-2.5">
            {openUnsubmitted.map((t) => (
              <div
                key={t.id}
                className="rounded-xl bg-indigo-soft/50 border border-indigo-math/20 p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <span className="text-[11px] font-semibold text-indigo-math uppercase tracking-wider block">
                    {t.className}
                  </span>
                  <strong className="font-display font-bold text-sm text-ink block mt-0.5">
                    {t.title}
                  </strong>
                  <p className="text-xs text-ink-muted mt-0.5 flex flex-wrap items-center gap-2">
                    <span className="font-mono tabular-nums">{t.questions.length} Aufgaben</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {t.timeLimitMinutes > 0 ? `${t.timeLimitMinutes} Min.` : 'Ohne Zeitlimit'}
                    </span>
                    <span>·</span>
                    <span className="truncate max-w-xs">
                      {t.topics.map((x) => x.item).join(', ')}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTest(t)}
                  className="h-10 px-4 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <span>Test starten</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Enrolled Classes */}
      <section className="space-y-3">
        <h2 className="font-display font-bold text-base text-ink">
          Eingetragene Klassen ({classes.length})
        </h2>

        {loading && classes.length === 0 ? (
          <div className="atelier-card rounded-[22px] p-8 text-center text-xs text-ink-subtle">
            Klassen werden geladen …
          </div>
        ) : classes.length === 0 ? (
          <div className="atelier-card rounded-[22px] p-8 text-center space-y-2">
            <GraduationCap className="w-6 h-6 text-indigo-math mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-ink">Du bist noch in keiner Klasse</p>
            <p className="text-xs text-ink-muted max-w-md mx-auto">
              Nenne deiner Lehrkraft deinen Benutzernamen{' '}
              <span className="font-mono font-semibold text-ink">@{user.username}</span> oder
              Anzeigenamen <strong className="font-semibold text-ink">{user.displayName}</strong>.
              Sobald sie dich einlädt, erscheint die Einladung hier.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {classes.map((cls) => {
              const clsTests = testsByClass[cls.id] ?? [];
              const canManageClass =
                (user.role === 'lehrer' || user.role === 'admin') && Boolean(onOpenTeacherClass);
              return (
                <article
                  key={cls.id}
                  className="atelier-card rounded-[22px] p-4 sm:p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display font-extrabold text-lg text-ink">{cls.name}</h3>
                        {cls.gradeLevel && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-soft text-emerald-ok border border-emerald-200 text-[10px] font-semibold whitespace-nowrap">
                            Jahrgang: Klasse {cls.gradeLevel}
                          </span>
                        )}
                        {canManageClass && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-indigo-soft text-indigo-math border border-indigo-math/25 text-[10px] font-semibold whitespace-nowrap">
                            Lehrkraft · volle Rechte
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-ink-muted mt-0.5">
                        Lehrkraft: {cls.teacherName} · {cls.memberUids.length} Mitglieder
                        {cls.gradeLevel && user.role === 'schueler'
                          ? ` · Themen & Aufgaben passen sich an Klasse ${cls.gradeLevel} an`
                          : ''}
                        {cls.description ? ` · ${cls.description}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {canManageClass && onOpenTeacherClass && (
                        <button
                          type="button"
                          onClick={() => onOpenTeacherClass(cls.id)}
                          className="h-8 px-3 rounded-lg bg-indigo-soft border border-indigo-math/25 text-indigo-math hover:bg-indigo-soft/80 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                        >
                          <span>Verwalten</span>
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                      {confirmLeaveId === cls.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleLeave(cls)}
                            className="h-8 px-3 rounded-lg bg-coral-err text-white text-xs font-semibold whitespace-nowrap"
                          >
                            Wirklich verlassen?
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmLeaveId(null)}
                            className="h-8 px-2.5 rounded-lg border border-border text-xs text-ink-muted whitespace-nowrap"
                          >
                            Abbrechen
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmLeaveId(cls.id)}
                          className="h-8 px-3 rounded-lg glass-control text-xs font-medium text-ink-muted hover:text-coral-err hover:border-red-200 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                        >
                          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Verlassen</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {cls.notice && (
                    <div className="rounded-xl bg-indigo-soft border border-indigo-math/20 px-3.5 py-2.5 text-xs text-ink flex items-start gap-2">
                      <Megaphone
                        className="w-3.5 h-3.5 text-indigo-math shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{cls.notice}</span>
                    </div>
                  )}

                  {clsTests.length === 0 ? (
                    <p className="text-xs text-ink-subtle">
                      In dieser Klasse gibt es aktuell noch keine Klassentests.
                    </p>
                  ) : (
                    <div className="divide-y divide-border/70 border-t border-border pt-2">
                      {clsTests.map((t) => {
                        const sub = submissionsByTest[t.id];
                        return (
                          <div
                            key={t.id}
                            className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <strong className="font-semibold text-ink">{t.title}</strong>
                              <span className="text-ink-subtle ml-2 font-mono tabular-nums">
                                {t.questions.length} Aufg.
                                {t.timeLimitMinutes > 0 ? ` · ${t.timeLimitMinutes} Min.` : ''}
                              </span>
                            </div>

                            {sub ? (
                              <button
                                type="button"
                                onClick={() => setActiveTest(t)}
                                className={`h-8 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${gradeBadgeClass(sub.grade)}`}
                              >
                                <span>
                                  Note {sub.grade} ({sub.scorePercent}%) · Auswertung
                                </span>
                              </button>
                            ) : t.status === 'open' ? (
                              <button
                                type="button"
                                onClick={() => setActiveTest(t)}
                                className="h-8 px-3 rounded-lg bg-ink text-white hover:bg-ink/90 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                <span>Starten</span>
                                <ArrowRight className="w-3 h-3" aria-hidden="true" />
                              </button>
                            ) : (
                              <span className="text-[11px] font-medium text-ink-subtle">
                                Geschlossen
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Summary of completed tests if any */}
      {completedTests.length > 0 && (
        <section className="atelier-card rounded-[22px] p-5 space-y-3">
          <h2 className="font-display font-bold text-base text-ink">
            Deine abgeschlossenen Klassentests ({completedTests.length})
          </h2>
          <div className="divide-y divide-border/70 text-xs">
            {completedTests.map((t) => {
              const sub = submissionsByTest[t.id];
              if (!sub) return null;
              return (
                <div
                  key={t.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <strong className="font-semibold text-ink">{t.title}</strong>{' '}
                    <span className="text-ink-subtle">· {t.className}</span>
                    <div className="text-[11px] text-ink-muted font-mono tabular-nums">
                      {sub.correctCount}/{sub.totalCount} richtig · {sub.scorePercent}% ·{' '}
                      {GRADE_LABELS[sub.grade]}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTest(t)}
                    className="h-8 px-3 rounded-lg glass-control text-xs font-semibold text-ink whitespace-nowrap transition-colors"
                  >
                    Note {sub.grade} · Lösungen ansehen
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
