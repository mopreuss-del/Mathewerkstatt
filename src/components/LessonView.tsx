import {useEffect, useMemo, useState} from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Lightbulb,
  RotateCcw,
  Sigma,
  Star,
  Users,
  XCircle,
} from 'lucide-react';
import {getQuestions, slug} from '../data/catalog';
import {useAuth} from '../context/AuthContext';
import {MathVisual} from './MathVisual';
import {ExamModeView} from './ExamModeView';
import {TeamQuizView} from './TeamQuizView';
import type {LessonMode, QuestionAnswerState} from '../types/math';

interface LessonViewProps {
  category: string;
  item: string;
  initialMode?: LessonMode;
  onBackHome: () => void;
  onOpenFormulas: () => void;
  onNotify: (message: string) => void;
}

export function LessonView({
  category,
  item,
  initialMode,
  onBackHome,
  onOpenFormulas,
  onNotify,
}: LessonViewProps) {
  const {progress, recordSolvedTask, recordWrongTask, toggleBookmark} = useAuth();
  const questions = useMemo(() => getQuestions(category, item), [category, item]);
  const total = questions.length;
  const itemSlug = slug(item);
  const isBookmarked = progress.bookmarks.includes(itemSlug);

  const defaultMode: LessonMode =
    initialMode ??
    (item === 'Teamquiz'
      ? 'teamquiz'
      : category === 'Prüfungsgrundlagen'
        ? 'exam'
        : 'practice');

  const [mode, setMode] = useState<LessonMode>(defaultMode);
  const [answers, setAnswers] = useState<QuestionAnswerState[]>(() =>
    Array.from({length: total}, () => ({
      chosen: null,
      checked: false,
      hint: false,
      correct: false,
    })),
  );
  const [taskLimit, setTaskLimit] = useState<number>(total);
  const [jumpInput, setJumpInput] = useState<string>('1');
  const [showEvaluation, setShowEvaluation] = useState<boolean>(false);
  const [conceptOpen, setConceptOpen] = useState<boolean>(true);

  useEffect(() => {
    setMode(
      initialMode ??
        (item === 'Teamquiz'
          ? 'teamquiz'
          : category === 'Prüfungsgrundlagen'
            ? 'exam'
            : 'practice'),
    );
  }, [category, item, initialMode]);

  useEffect(() => {
    setAnswers(
      Array.from({length: total}, () => ({
        chosen: null,
        checked: false,
        hint: false,
        correct: false,
      })),
    );
    setTaskLimit(total);
    setJumpInput('1');
    setShowEvaluation(false);
  }, [category, item, total]);

  const checkedCount = answers.filter((a) => a.checked).length;
  const correctCount = answers.filter((a) => a.checked && a.correct).length;
  const showAll = taskLimit >= total;

  const handleSelectOption = (taskIdx: number, answerIdx: number) => {
    setAnswers((prev) =>
      prev.map((state, idx) =>
        idx === taskIdx && !state.checked ? {...state, chosen: answerIdx} : state,
      ),
    );
  };

  const handleToggleHint = (taskIdx: number) => {
    setAnswers((prev) =>
      prev.map((state, idx) => (idx === taskIdx ? {...state, hint: !state.hint} : state)),
    );
  };

  const handleResetTask = (taskIdx: number) => {
    setAnswers((prev) =>
      prev.map((state, idx) =>
        idx === taskIdx && !state.checked ? {...state, chosen: null} : state,
      ),
    );
  };

  const handleCheckTask = (taskIdx: number) => {
    const state = answers[taskIdx];
    if (!state || state.checked) return;
    if (state.chosen === null) {
      onNotify('Wähle zuerst eine Antwort aus.');
      return;
    }
    const isCorrect = state.chosen === questions[taskIdx].correct;
    setAnswers((prev) =>
      prev.map((entry, idx) =>
        idx === taskIdx ? {...entry, checked: true, correct: isCorrect} : entry,
      ),
    );
    if (isCorrect) {
      recordSolvedTask(category, item, taskIdx, total);
    } else {
      recordWrongTask(category, item, taskIdx);
    }
  };

  const handleToggleLimitAll = () => {
    if (showAll) {
      setTaskLimit(Math.min(3, total));
    } else {
      setTaskLimit(total);
    }
  };

  const handleJumpToTask = () => {
    const parsed = Number(jumpInput || 1);
    const target = Math.min(total, Math.max(1, Number.isFinite(parsed) ? Math.trunc(parsed) : 1));
    setJumpInput(String(target));
    if (target > taskLimit) {
      setTaskLimit(total);
    }
    requestAnimationFrame(() => {
      document
        .querySelector(`[data-task-index="${target - 1}"]`)
        ?.scrollIntoView({behavior: 'smooth', block: 'center'});
    });
  };

  const handleBookmarkClick = () => {
    const added = toggleBookmark(itemSlug);
    onNotify(added ? 'Thema für später gemerkt.' : 'Aus Merkliste entfernt.');
  };

  const limitOptions = Array.from(new Set([total, 3, 1].filter((n) => n <= total)));

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <nav aria-label="Brotkrümelnavigation" className="flex items-center gap-2 text-xs text-ink-subtle flex-wrap">
        <button
          type="button"
          onClick={onBackHome}
          className="hover:text-ink transition-colors font-medium"
        >
          Mathematik
        </button>
        <span aria-hidden="true">›</span>
        <span>{category}</span>
        <span aria-hidden="true">›</span>
        <strong className="font-semibold text-ink">{item}</strong>
      </nav>

      {/* Lesson Header */}
      <header className="flex items-start justify-between gap-4">
        <div>
          <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase block mb-1.5">
            {category} · Lerneinheit
          </span>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-ink mb-2">
            {item}
          </h1>
          <p className="text-sm text-ink-muted leading-relaxed max-w-xl">
            Verstehe {item.toLocaleLowerCase('de')} mit Skizzen, direktem Feedback oder im Klassen-Teamquiz.
          </p>
        </div>

        <button
          type="button"
          onClick={handleBookmarkClick}
          aria-label={isBookmarked ? 'Thema aus Merkliste entfernen' : 'Thema merken'}
          className={`w-10 h-10 rounded-xl border grid place-items-center shrink-0 transition-colors ${
            isBookmarked
              ? 'bg-accent-soft border-accent/30 text-accent'
              : 'bg-white border-border text-ink-muted hover:text-ink hover:border-border-strong'
          }`}
        >
          <Star className={`w-4 h-4 ${isBookmarked ? 'fill-accent' : ''}`} />
        </button>
      </header>

      {/* Unboxed Metadata + Mode Switcher + Formula Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span>ca. {Math.max(5, Math.round(total * 1.2))} min</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums font-medium text-ink">{total} Aufgaben</span>
          <span aria-hidden="true">·</span>
          <span>Grundlagen</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-surface-muted border border-border rounded-xl">
            <button
              type="button"
              onClick={() => setMode('practice')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'practice'
                  ? 'bg-white text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Üben
            </button>
            <button
              type="button"
              onClick={() => setMode('exam')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                mode === 'exam'
                  ? 'bg-white text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-indigo-math" aria-hidden="true" />
              <span>Prüfung</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('teamquiz')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                mode === 'teamquiz'
                  ? 'bg-white text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
              <span>Teamquiz</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenFormulas}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-soft text-indigo-math hover:bg-indigo-math/15 transition-colors px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
          >
            <Sigma className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Formeln</span>
          </button>
        </div>
      </div>

      {mode === 'exam' && (
        <ExamModeView
          category={category}
          item={item}
          questions={questions}
          onNotify={onNotify}
        />
      )}

      {mode === 'teamquiz' && <TeamQuizView category={category} item={item} />}

      {mode === 'practice' && (
        <>
          {/* Topic Controls Toolbar */}
          <div
            aria-label="Aufgabensteuerung"
            className="bg-white border border-border rounded-2xl p-3 flex flex-wrap items-center gap-3 text-xs text-ink-muted"
          >
            <label className="inline-flex items-center gap-2 whitespace-nowrap">
              <span>Aufgaben</span>
              <select
                value={taskLimit}
                onChange={(e) => setTaskLimit(Number(e.target.value))}
                className="h-8 rounded-lg border border-border bg-canvas px-2 text-xs font-medium text-ink focus:outline-none focus:border-accent"
              >
                {limitOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt === total
                      ? `Alle ${total}`
                      : `${opt} ${opt === 1 ? 'Aufgabe' : 'Aufgaben'}`}
                  </option>
                ))}
              </select>
            </label>

            <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span>Nr.</span>
              <input
                type="number"
                min={1}
                max={total}
                value={jumpInput}
                onChange={(e) => setJumpInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleJumpToTask();
                }}
                aria-label="Aufgabennummer"
                className="w-14 h-8 rounded-lg border border-border bg-canvas px-2 text-xs font-mono tabular-nums text-ink focus:outline-none focus:border-accent"
              />
              <button
                type="button"
                onClick={handleJumpToTask}
                className="h-8 px-2.5 rounded-lg bg-indigo-soft text-indigo-math hover:bg-indigo-math/15 font-semibold transition-colors"
              >
                Los
              </button>
            </div>

            {total > 3 && (
              <button
                type="button"
                onClick={handleToggleLimitAll}
                className="text-xs font-semibold text-accent hover:underline whitespace-nowrap px-1 py-1"
              >
                {showAll ? 'Weniger Aufgaben anzeigen' : 'Alle Aufgaben einblenden'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowEvaluation((prev) => !prev)}
              className="text-xs font-semibold text-accent hover:underline whitespace-nowrap px-1 py-1"
            >
              {showEvaluation ? 'Auswertung ausblenden' : 'Auswertung einblenden'}
            </button>

            <span className="ml-auto font-mono tabular-nums text-[11px] text-ink-subtle whitespace-nowrap">
              {checkedCount} von {total} ausgewertet
            </span>
          </div>

          {showEvaluation && (
            <div
              role="status"
              className="bg-emerald-soft border border-emerald-200 rounded-2xl p-4 flex items-center gap-3 text-xs text-emerald-ok"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <p>
                <strong className="font-semibold">Deine Auswertung:</strong>{' '}
                <span className="tabular-nums font-semibold">
                  {correctCount} von {checkedCount}
                </span>{' '}
                ausgewerteten Aufgaben richtig.{' '}
                {checkedCount < total
                  ? `Noch ${total - checkedCount} Aufgaben offen.`
                  : 'Alle Aufgaben sind ausgewertet.'}
              </p>
            </div>
          )}

          {/* Exercise Cards */}
          <section aria-label="Aufgaben" className="space-y-4">
            {questions.slice(0, taskLimit).map((question, idx) => {
              const state = answers[idx] ?? {
                chosen: null,
                checked: false,
                hint: false,
                correct: false,
              };

              return (
                <article
                  key={`${category}-${item}-${idx}`}
                  data-task-index={idx}
                  className="bg-white border border-border rounded-2xl overflow-hidden"
                >
                  <div className="px-5 py-3.5 border-b border-border/70 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-accent-soft text-accent font-mono tabular-nums text-xs font-semibold grid place-items-center">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase">
                        Aufgabe
                      </span>
                    </div>

                    {state.checked ? (
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          state.correct ? 'text-emerald-ok' : 'text-coral-err'
                        }`}
                      >
                        {state.correct ? (
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{state.correct ? 'Richtig' : 'Ausgewertet'}</span>
                      </span>
                    ) : (
                      <span className="text-xs font-mono tabular-nums text-ink-subtle">
                        {idx + 1} von {total}
                      </span>
                    )}
                  </div>

                  <div className="p-5">
                    {question.visual && (
                      <div className="mb-4">
                        <MathVisual spec={question.visual} autoActivate3D={idx === 0} />
                      </div>
                    )}

                    <div className="mb-3">
                      <span className="inline-block font-mono text-lg sm:text-xl font-semibold text-indigo-math bg-indigo-soft rounded-xl px-3.5 py-2 leading-snug">
                        {question.expression}
                      </span>
                    </div>

                    <p className="text-sm text-ink-muted mb-4">{question.prompt}</p>

                    <div
                      role="group"
                      aria-label={`Antwortmöglichkeiten für Aufgabe ${idx + 1}`}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                    >
                      {question.answers.map((answer, answerIdx) => {
                        const isSelected = state.chosen === answerIdx;
                        const isCorrectOption = state.checked && answerIdx === question.correct;
                        const isWrongSelected =
                          state.checked && isSelected && answerIdx !== question.correct;

                        let optionStyle =
                          'border-border bg-white text-ink hover:border-indigo-math/40 hover:bg-indigo-soft/40';
                        if (isCorrectOption) {
                          optionStyle =
                            'border-emerald-ok bg-emerald-soft text-emerald-ok font-semibold';
                        } else if (isWrongSelected) {
                          optionStyle =
                            'border-coral-err bg-coral-soft text-coral-err font-semibold';
                        } else if (isSelected) {
                          optionStyle =
                            'border-indigo-math bg-indigo-soft text-indigo-math font-semibold ring-2 ring-indigo-math/15';
                        }

                        return (
                          <button
                            key={`${idx}-${answerIdx}`}
                            type="button"
                            disabled={state.checked}
                            onClick={() => handleSelectOption(idx, answerIdx)}
                            aria-pressed={isSelected}
                            className={`min-h-[46px] rounded-xl border px-3.5 py-2.5 text-sm text-left sm:text-center flex items-center sm:justify-center gap-2 transition-all duration-150 disabled:cursor-default ${optionStyle}`}
                          >
                            {isCorrectOption && (
                              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                            )}
                            {isWrongSelected && (
                              <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                            )}
                            <span>{answer}</span>
                          </button>
                        );
                      })}
                    </div>

                    {state.checked && (
                      <div
                        aria-live="polite"
                        className={`mt-4 rounded-xl border px-4 py-3 text-xs leading-relaxed flex items-start gap-2.5 ${
                          state.correct
                            ? 'bg-emerald-soft border-emerald-200 text-emerald-ok'
                            : 'bg-coral-soft border-red-200 text-coral-err'
                        }`}
                      >
                        {state.correct ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        ) : (
                          <XCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        )}
                        <div>
                          <strong className="font-semibold">
                            {state.correct ? 'Richtig!' : 'Noch nicht ganz.'}
                          </strong>{' '}
                          <span className="text-ink/85">{question.explain}</span>
                        </div>
                      </div>
                    )}

                    {state.hint && (
                      <div className="mt-3 rounded-xl border border-amber-200 bg-amber-soft px-4 py-3 text-xs leading-relaxed flex items-start gap-2.5 text-amber-hint">
                        <Lightbulb className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                          <strong className="font-semibold">Tipp:</strong>{' '}
                          <span className="text-ink/85">{question.hint}</span>
                        </div>
                      </div>
                    )}

                    <div className="mt-4 pt-3.5 border-t border-border/70 flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => handleToggleHint(idx)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-amber-hint transition-colors py-1.5"
                      >
                        <Lightbulb className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                        <span>{state.hint ? 'Tipp ausblenden' : 'Tipp ansehen'}</span>
                      </button>

                      <div className="flex items-center gap-2.5 ml-auto">
                        {!state.checked && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleResetTask(idx)}
                              className="h-9 px-3 rounded-xl border border-border bg-white hover:bg-surface-muted/60 text-xs font-medium text-ink-muted hover:text-ink transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                              <span className="hidden sm:inline">Zurücksetzen</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleCheckTask(idx)}
                              className="h-9 px-4 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold transition-all duration-150 inline-flex items-center gap-2 whitespace-nowrap"
                            >
                              <span>Antwort prüfen</span>
                              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          {/* Collapsible Concept Card */}
          <article className="bg-surface-muted/60 border border-border rounded-2xl p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase block">
                  Kurz erklärt
                </span>
                <h3 className="font-display font-bold text-sm text-ink">
                  {item === 'Bruchregeln' ? 'Brüche gleichnamig machen' : `Das Prinzip: ${item}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConceptOpen((prev) => !prev)}
                aria-label={conceptOpen ? 'Erklärung ausblenden' : 'Erklärung einblenden'}
                className="w-8 h-8 rounded-lg hover:bg-white grid place-items-center text-ink-muted transition-colors shrink-0"
              >
                {conceptOpen ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
            </div>

            {conceptOpen && (
              <p className="mt-2.5 text-xs leading-relaxed text-ink-muted">
                {questions[0]?.explain}
              </p>
            )}
          </article>
        </>
      )}
    </div>
  );
}
