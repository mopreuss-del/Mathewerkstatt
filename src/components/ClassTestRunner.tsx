import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Send,
  XCircle,
} from 'lucide-react';
import {getQuestions, questionCount} from '../data/catalog';
import {useAuth} from '../context/AuthContext';
import {GRADE_LABELS, cloudSubmitClassTest} from '../utils/cloudClasses';
import {MathVisual} from './MathVisual';
import type {ClassTest, ClassTestSubmission, MathQuestion} from '../types/math';

interface ClassTestRunnerProps {
  test: ClassTest;
  existingSubmission: ClassTestSubmission | null;
  onBack: () => void;
  onSubmitted: (submission: ClassTestSubmission) => void;
  onNotify: (message: string) => void;
}

interface ResolvedQuestion {
  category: string;
  item: string;
  questionIndex: number;
  question: MathQuestion;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.trunc(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function gradeBadgeClass(grade: number): string {
  if (grade <= 2) return 'bg-emerald-soft text-emerald-ok border-emerald-200';
  if (grade <= 4) return 'bg-indigo-soft text-indigo-math border-indigo-200';
  return 'bg-coral-soft text-coral-err border-red-200';
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function ClassTestRunner({
  test,
  existingSubmission,
  onBack,
  onSubmitted,
  onNotify,
}: ClassTestRunnerProps) {
  const {user, recordSolvedTask, recordWrongTask} = useAuth();

  const resolvedQuestions = useMemo<ResolvedQuestion[]>(() => {
    return test.questions.map((ref) => {
      const list = getQuestions(ref.category, ref.item);
      const q = list[ref.questionIndex] ?? list[0];
      return {
        category: ref.category,
        item: ref.item,
        questionIndex: ref.questionIndex,
        question: q ?? {
          expression: '—',
          prompt: 'Aufgabe konnte nicht geladen werden.',
          answers: ['—'],
          correct: 0,
          hint: '',
          explain: '',
        },
      };
    });
  }, [test.questions]);

  const total = resolvedQuestions.length;
  const [submission, setSubmission] = useState<ClassTestSubmission | null>(existingSubmission);
  const [answers, setAnswers] = useState<number[]>(() =>
    existingSubmission ? [...existingSubmission.answers] : Array(total).fill(-1),
  );
  const [currentIdx, setCurrentIdx] = useState(0);
  const [confirmEarlySubmit, setConfirmEarlySubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const startedAtRef = useRef<number>(Date.now());
  const autoSubmittedRef = useRef(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(() =>
    !existingSubmission && test.timeLimitMinutes > 0 ? test.timeLimitMinutes * 60 : null,
  );

  const answeredCount = useMemo(() => answers.filter((a) => a >= 0).length, [answers]);

  const doSubmit = useCallback(
    async (currentAnswers: number[], isTimeout = false) => {
      if (!user || submitting || submission) return;
      setSubmitting(true);
      setSubmitError(null);

      let correctCount = 0;
      for (let i = 0; i < resolvedQuestions.length; i++) {
        const rq = resolvedQuestions[i];
        const chosen = currentAnswers[i];
        if (chosen === rq.question.correct) {
          correctCount++;
        }
      }

      const elapsed = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const res = await cloudSubmitClassTest({
        test,
        studentUid: user.id,
        studentUsername: user.username,
        studentDisplayName: user.displayName,
        answers: currentAnswers,
        correctCount,
        durationSeconds: elapsed,
      });

      setSubmitting(false);
      if (!res.ok) {
        setSubmitError(res.error);
        autoSubmittedRef.current = false;
        return;
      }

      // Also update personal learning progress for answered questions
      for (let i = 0; i < resolvedQuestions.length; i++) {
        const rq = resolvedQuestions[i];
        const chosen = currentAnswers[i];
        if (chosen === rq.question.correct) {
          recordSolvedTask(
            rq.category,
            rq.item,
            rq.questionIndex,
            questionCount(rq.category, rq.item),
          );
        } else if (chosen >= 0) {
          recordWrongTask(rq.category, rq.item, rq.questionIndex);
        }
      }

      setSubmission(res.submission);
      setConfirmEarlySubmit(false);
      onSubmitted(res.submission);
      onNotify(
        isTimeout
          ? `Zeit abgelaufen – Test automatisch abgegeben (Note ${res.submission.grade}).`
          : `Klassentest abgegeben · Note ${res.submission.grade} (${res.submission.scorePercent}%).`,
      );
      window.scrollTo({top: 0, behavior: 'smooth'});
    },
    [
      user,
      submitting,
      submission,
      resolvedQuestions,
      test,
      recordSolvedTask,
      recordWrongTask,
      onSubmitted,
      onNotify,
    ],
  );

  // Countdown timer when timeLimitMinutes > 0
  useEffect(() => {
    if (submission || remainingSeconds === null) return;
    if (remainingSeconds <= 0) {
      if (!autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        void doSubmit(answers, true);
      }
      return;
    }
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev === null ? null : Math.max(0, prev - 1)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [submission, remainingSeconds, answers, doSubmit]);

  // === REVIEW MODE (submitted) ===
  if (submission) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2 text-xs text-ink-subtle">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 hover:text-ink transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Zurück zu Meine Klassen</span>
          </button>
          <span aria-hidden="true">/</span>
          <span className="font-medium text-ink-muted truncate">{test.title}</span>
        </div>

        {/* Grade Summary Card */}
        <section className="bg-white border border-border rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase block mb-1">
                {test.className} · Auswertung
              </span>
              <h1 className="font-display font-extrabold text-2xl text-ink">{test.title}</h1>
              <p className="text-xs text-ink-muted mt-1">
                Lehrkraft: {test.teacherName} · Bearbeitungszeit:{' '}
                <span className="font-mono tabular-nums">
                  {formatClock(submission.durationSeconds)} min
                </span>
              </p>
            </div>

            <div
              className={`rounded-2xl border px-5 py-3 text-center shrink-0 ${gradeBadgeClass(submission.grade)}`}
            >
              <span className="block text-[11px] font-semibold uppercase tracking-wider opacity-85">
                Note
              </span>
              <strong className="block font-display font-extrabold text-3xl leading-tight tabular-nums">
                {submission.grade}
              </strong>
              <span className="block text-xs font-semibold">
                {GRADE_LABELS[submission.grade] ?? ''}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-canvas border border-border p-3 text-center">
              <span className="text-[11px] text-ink-subtle block">Richtig gelöst</span>
              <strong className="font-display text-lg font-extrabold text-ink tabular-nums">
                {submission.correctCount} / {submission.totalCount}
              </strong>
            </div>
            <div className="rounded-xl bg-canvas border border-border p-3 text-center">
              <span className="text-[11px] text-ink-subtle block">Ergebnis</span>
              <strong className="font-display text-lg font-extrabold text-ink tabular-nums">
                {submission.scorePercent}%
              </strong>
            </div>
            <div className="rounded-xl bg-canvas border border-border p-3 text-center">
              <span className="text-[11px] text-ink-subtle block">Dauer</span>
              <strong className="font-display text-lg font-extrabold text-ink tabular-nums">
                {formatClock(submission.durationSeconds)}
              </strong>
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-surface-muted overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                submission.grade <= 2
                  ? 'bg-emerald-ok'
                  : submission.grade <= 4
                    ? 'bg-indigo-math'
                    : 'bg-coral-err'
              }`}
              style={{width: `${submission.scorePercent}%`}}
            />
          </div>
        </section>

        {/* Detailed Solutions Review */}
        <section className="space-y-3">
          <h2 className="font-display font-bold text-base text-ink">
            Musterlösung & deine Antworten
          </h2>
          {resolvedQuestions.map((rq, idx) => {
            const chosen = submission.answers[idx] ?? -1;
            const isCorrect = chosen === rq.question.correct;
            return (
              <article
                key={idx}
                className="bg-white border border-border rounded-2xl p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-ink-subtle uppercase tracking-wider">
                      Aufgabe {idx + 1} · {rq.category} · {rq.item}
                    </span>
                    {rq.question.expression && (
                      <div className="font-mono font-bold text-base sm:text-lg text-ink mt-1">
                        {rq.question.expression}
                      </div>
                    )}
                    <p className="text-sm text-ink-muted mt-0.5">{rq.question.prompt}</p>
                  </div>
                  {isCorrect ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-ok shrink-0">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>Richtig</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-coral-err shrink-0">
                      <XCircle className="w-4 h-4" aria-hidden="true" />
                      <span>{chosen < 0 ? 'Offen' : 'Falsch'}</span>
                    </span>
                  )}
                </div>

                {rq.question.visual && (
                  <div className="pt-1">
                    <MathVisual spec={rq.question.visual} />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div
                    className={`rounded-xl border px-3 py-2 ${
                      isCorrect
                        ? 'bg-emerald-soft border-emerald-200 text-emerald-ok font-semibold'
                        : 'bg-coral-soft border-red-200 text-coral-err'
                    }`}
                  >
                    <span className="block text-[10px] uppercase tracking-wider opacity-80">
                      Deine Antwort
                    </span>
                    <span className="font-mono">
                      {chosen >= 0 && rq.question.answers[chosen] !== undefined
                        ? rq.question.answers[chosen]
                        : 'Keine Antwort gewählt'}
                    </span>
                  </div>
                  {!isCorrect && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-soft px-3 py-2 text-emerald-ok font-semibold">
                      <span className="block text-[10px] uppercase tracking-wider opacity-80">
                        Richtige Lösung
                      </span>
                      <span className="font-mono">
                        {rq.question.answers[rq.question.correct] ?? '—'}
                      </span>
                    </div>
                  )}
                </div>

                {rq.question.explain && (
                  <p className="text-xs text-ink-muted bg-canvas border border-border rounded-xl px-3.5 py-2.5 leading-relaxed">
                    <strong className="font-semibold text-ink">Erklärung:</strong>{' '}
                    {rq.question.explain}
                  </p>
                )}
              </article>
            );
          })}
        </section>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onBack}
            className="h-10 px-5 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold"
          >
            Zurück zu Meine Klassen
          </button>
        </div>
      </div>
    );
  }

  // === ACTIVE TEST MODE ===
  const current = resolvedQuestions[currentIdx];
  const progressPct = Math.round((answeredCount / Math.max(1, total)) * 100);
  const lowTime = remainingSeconds !== null && remainingSeconds <= 60;

  return (
    <div className="space-y-5">
      {/* Top test bar */}
      <div className="bg-white border border-border rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="text-xs text-ink-subtle hover:text-ink inline-flex items-center gap-1 mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Abbrechen & zurück</span>
          </button>
          <h1 className="font-display font-extrabold text-lg text-ink truncate">{test.title}</h1>
          <p className="text-[11px] text-ink-muted">
            {test.className} · Prüfungsmodus (ohne Tipps · Auswertung nach Abgabe)
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <span className="block text-[10px] uppercase tracking-wider text-ink-subtle font-semibold">
              Beantwortet
            </span>
            <strong className="font-mono tabular-nums text-sm font-bold text-ink">
              {answeredCount} / {total}
            </strong>
          </div>

          {remainingSeconds !== null && (
            <div
              className={`rounded-xl border px-3 py-2 flex items-center gap-1.5 font-mono tabular-nums text-sm font-bold ${
                lowTime
                  ? 'bg-coral-soft border-red-200 text-coral-err'
                  : 'bg-canvas border-border text-ink'
              }`}
            >
              <Clock className="w-4 h-4" aria-hidden="true" />
              <span>{formatClock(remainingSeconds)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
        <div
          className="h-full bg-indigo-math rounded-full transition-all duration-200"
          style={{width: `${progressPct}%`}}
        />
      </div>

      {test.description && (
        <div className="rounded-xl bg-indigo-soft/70 border border-indigo-math/20 px-4 py-2.5 text-xs text-ink">
          <strong className="font-semibold">Hinweis der Lehrkraft:</strong> {test.description}
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-coral-soft px-4 py-3 text-xs text-coral-err flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      {/* Question Card */}
      {current && (
        <section className="bg-white border border-border rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-2 text-xs text-ink-subtle">
            <span className="font-semibold uppercase tracking-wider">
              Aufgabe {currentIdx + 1} von {total}
            </span>
            <span className="truncate">
              {current.category} · {current.item}
            </span>
          </div>

          <div className="space-y-3">
            {current.question.expression && (
              <div className="font-mono font-bold text-2xl sm:text-3xl text-ink tracking-tight">
                {current.question.expression}
              </div>
            )}
            <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
              {current.question.prompt}
            </p>
            {current.question.visual && (
              <div className="pt-2">
                <MathVisual spec={current.question.visual} large examMode autoActivate3D />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {current.question.answers.map((ans, optIdx) => {
              const selected = answers[currentIdx] === optIdx;
              return (
                <button
                  key={optIdx}
                  type="button"
                  onClick={() => {
                    setAnswers((prev) => {
                      const next = [...prev];
                      next[currentIdx] = optIdx;
                      return next;
                    });
                  }}
                  className={`text-left rounded-xl border p-4 flex items-center gap-3 transition-all ${
                    selected
                      ? 'bg-indigo-soft border-indigo-math text-ink shadow-xs'
                      : 'bg-canvas border-border hover:border-border-strong hover:bg-white text-ink'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg text-xs font-mono font-bold grid place-items-center shrink-0 ${
                      selected
                        ? 'bg-indigo-math text-white'
                        : 'bg-white border border-border text-ink-subtle'
                    }`}
                  >
                    {selected ? <Check className="w-3.5 h-3.5" /> : OPTION_LETTERS[optIdx] ?? optIdx + 1}
                  </span>
                  <span className="font-mono text-sm sm:text-base font-semibold break-words">
                    {ans}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Prev / Next navigation */}
          <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="h-10 px-4 rounded-xl border border-border bg-white hover:bg-surface-muted disabled:opacity-40 text-xs font-semibold text-ink inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Zurück</span>
            </button>

            <div className="flex items-center gap-2">
              {currentIdx < total - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => Math.min(total - 1, i + 1))}
                  className="h-10 px-4 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <span>Nächste Aufgabe</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ) : confirmEarlySubmit ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void doSubmit(answers)}
                    className="h-10 px-4 rounded-xl bg-accent text-white hover:bg-accent-hover disabled:opacity-60 text-xs font-semibold"
                  >
                    {submitting ? 'Gibt ab …' : 'Jetzt endgültig abgeben'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmEarlySubmit(false)}
                    className="h-10 px-3 rounded-xl border border-border text-xs text-ink-muted"
                  >
                    Abbrechen
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    if (answeredCount < total) {
                      setConfirmEarlySubmit(true);
                    } else {
                      void doSubmit(answers);
                    }
                  }}
                  className="h-10 px-5 rounded-xl bg-accent text-white hover:bg-accent-hover disabled:opacity-60 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{submitting ? 'Gibt ab …' : 'Test abgeben'}</span>
                </button>
              )}
            </div>
          </div>

          {confirmEarlySubmit && answeredCount < total && (
            <p className="text-xs text-amber-hint bg-amber-soft border border-amber-200 rounded-xl px-3.5 py-2">
              Hinweis: Du hast noch {total - answeredCount}{' '}
              {total - answeredCount === 1 ? 'Aufgabe' : 'Aufgaben'} unbeantwortet gelassen.
              Unbeantwortete Aufgaben zählen als falsch.
            </p>
          )}
        </section>
      )}

      {/* Question Navigator Grid */}
      <section className="bg-white border border-border rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-ink-muted">Aufgabenübersicht</span>
          {currentIdx < total - 1 && (
            confirmEarlySubmit ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void doSubmit(answers)}
                  className="h-8 px-3 rounded-lg bg-accent text-white text-xs font-semibold"
                >
                  {submitting ? 'Gibt ab …' : 'Endgültig abgeben?'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmEarlySubmit(false)}
                  className="h-8 px-2.5 rounded-lg border border-border text-xs text-ink-muted"
                >
                  Abbrechen
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmEarlySubmit(true)}
                className="text-xs font-semibold text-accent hover:text-accent-hover"
              >
                Test vorzeitig abgeben →
              </button>
            )
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {resolvedQuestions.map((_, idx) => {
            const isCurrent = idx === currentIdx;
            const isAnswered = answers[idx] >= 0;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setCurrentIdx(idx)}
                aria-label={`Zu Aufgabe ${idx + 1} springen`}
                className={`w-9 h-9 rounded-lg font-mono text-xs font-semibold border transition-colors ${
                  isCurrent
                    ? 'bg-ink text-white border-ink'
                    : isAnswered
                      ? 'bg-indigo-soft text-indigo-math border-indigo-math/30'
                      : 'bg-canvas text-ink-muted border-border hover:border-border-strong'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
