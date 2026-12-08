import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Info,
  LayoutList,
  Lightbulb,
  PenTool,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Sigma,
  Square,
  Star,
  Users,
  XCircle,
} from 'lucide-react';
import {
  getQuestions,
  getSingleRandomQuestion,
  isRichCategory,
  questionCount,
  questionFingerprint,
  slug,
} from '../data/catalog';
import {checkTypedAnswer, createRandomSeed, getTopicConcept} from '../utils/taskEngine';
import {useAuth} from '../context/AuthContext';
import {MathVisual} from './MathVisual';
import {ExamModeView} from './ExamModeView';
import {TeamQuizView} from './TeamQuizView';
import {ScratchpadPanel, type ScratchpadData} from './ScratchpadPanel';
import {GlassSegmentedControl} from './GlassSegmentedControl';
import {
  formatGradeLabel,
  getDefaultDifficultyForGrade,
  getTopicGradeLevel,
} from '../data/gradeLevels';
import type {
  GradeLevel,
  LessonMode,
  MathQuestion,
  QuestionAnswerState,
  TaskDifficulty,
} from '../types/math';

interface LessonViewProps {
  category: string;
  item: string;
  initialMode?: LessonMode;
  effectiveGradeLevel?: GradeLevel | null;
  onBackHome: () => void;
  onOpenFormulas: () => void;
  onNotify: (message: string) => void;
}

const DIFFICULTIES: ReadonlyArray<{id: TaskDifficulty; label: string}> = [
  {id: 'leicht', label: 'Leicht'},
  {id: 'mittel', label: 'Mittel'},
  {id: 'schwer', label: 'Schwer'},
];

const ROUND_SIZE = 8;

function makeEmptyAnswers(count: number): QuestionAnswerState[] {
  return Array.from({length: count}, () => ({
    chosen: null,
    checked: false,
    hint: false,
    correct: false,
    typedInput: '',
    revealedChoices: false,
    softNote: undefined,
    hasRecorded: false,
  }));
}

export function LessonView({
  category,
  item,
  initialMode,
  effectiveGradeLevel = null,
  onBackHome,
  onOpenFormulas,
  onNotify,
}: LessonViewProps) {
  const {progress, recordSolvedTask, recordWrongTask, toggleBookmark} = useAuth();
  const rich = isRichCategory(category);
  const itemSlug = slug(item);
  const isBookmarked = progress.bookmarks.includes(itemSlug);
  const topicGrade = getTopicGradeLevel(category, item);

  const defaultMode: LessonMode =
    initialMode ??
    (item === 'Teamquiz'
      ? 'teamquiz'
      : category === 'Prüfungsgrundlagen'
        ? 'exam'
        : 'practice');

  const [mode, setMode] = useState<LessonMode>(defaultMode);
  const [difficulty, setDifficulty] = useState<TaskDifficulty>(() =>
    getDefaultDifficultyForGrade(category, item, effectiveGradeLevel),
  );
  const [seed, setSeed] = useState<number>(() => createRandomSeed());
  const [taskOverrides, setTaskOverrides] = useState<Record<number, MathQuestion>>({});
  const [slotVersions, setSlotVersions] = useState<Record<number, number>>({});
  const [layoutMode, setLayoutMode] = useState<'focus' | 'list'>('focus');
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [conceptOpen, setConceptOpen] = useState<boolean>(false);

  const baseQuestions = useMemo(
    () => getQuestions(category, item, {difficulty, seed, count: ROUND_SIZE}),
    [category, item, difficulty, seed],
  );
  const questions = useMemo(
    () => baseQuestions.map((q, idx) => taskOverrides[idx] ?? q),
    [baseQuestions, taskOverrides],
  );
  const total = questions.length;
  const concept = useMemo(() => getTopicConcept(category, item), [category, item]);

  const [answers, setAnswers] = useState<QuestionAnswerState[]>(() => makeEmptyAnswers(total));
  const [inputHints, setInputHints] = useState<Record<number, string>>({});
  const [scratchOpen, setScratchOpen] = useState<Record<number, boolean>>({});
  const [scratchData, setScratchData] = useState<Record<number, ScratchpadData>>({});
  const inputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const isFirstTopicRender = useRef(true);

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
    if (isFirstTopicRender.current) {
      isFirstTopicRender.current = false;
      return;
    }
    setSeed((prev) => createRandomSeed(prev));
    setDifficulty(getDefaultDifficultyForGrade(category, item, effectiveGradeLevel));
    setConceptOpen(false);
  }, [category, item, effectiveGradeLevel]);

  useEffect(() => {
    setTaskOverrides({});
    setSlotVersions({});
    setAnswers(makeEmptyAnswers(baseQuestions.length));
    setInputHints({});
    setScratchOpen({});
    setScratchData({});
    setActiveIdx(0);
  }, [category, item, difficulty, seed, baseQuestions.length]);

  const checkedCount = answers.filter((a) => a.checked).length;
  const correctCount = answers.filter((a) => a.checked && a.correct).length;
  const allChecked = total > 0 && checkedCount === total;

  const handleChangeDifficulty = useCallback((next: TaskDifficulty) => {
    setDifficulty(next);
    setSeed((prev) => createRandomSeed(prev));
  }, []);

  const handleNewRound = useCallback(() => {
    setSeed((prev) => createRandomSeed(prev));
    onNotify('Neue Zufallsaufgaben erstellt.');
  }, [onNotify]);

  const handleShuffleSingleTask = useCallback(
    (taskIdx: number) => {
      const excluded = new Set(questions.map(questionFingerprint));
      const fresh = getSingleRandomQuestion(category, item, {difficulty, excludeKeys: excluded});
      setTaskOverrides((prev) => ({...prev, [taskIdx]: fresh}));
      setSlotVersions((prev) => ({...prev, [taskIdx]: (prev[taskIdx] ?? 0) + 1}));
      setAnswers((prev) =>
        prev.map((entry, idx) => (idx === taskIdx ? makeEmptyAnswers(1)[0] : entry)),
      );
      setInputHints((prev) => {
        if (!prev[taskIdx]) return prev;
        const copy = {...prev};
        delete copy[taskIdx];
        return copy;
      });
      setScratchData((prev) => {
        if (!prev[taskIdx]) return prev;
        const copy = {...prev};
        delete copy[taskIdx];
        return copy;
      });
    },
    [category, difficulty, item, questions],
  );

  const handleSelectOption = useCallback((taskIdx: number, answerIdx: number) => {
    setAnswers((prev) =>
      prev.map((state, idx) =>
        idx === taskIdx && !state.checked ? {...state, chosen: answerIdx} : state,
      ),
    );
    setInputHints((prev) => {
      if (!prev[taskIdx]) return prev;
      const copy = {...prev};
      delete copy[taskIdx];
      return copy;
    });
  }, []);

  const handleTypedChange = useCallback((taskIdx: number, value: string) => {
    setAnswers((prev) =>
      prev.map((state, idx) =>
        idx === taskIdx && !state.checked ? {...state, typedInput: value} : state,
      ),
    );
    setInputHints((prev) => {
      if (!prev[taskIdx]) return prev;
      const copy = {...prev};
      delete copy[taskIdx];
      return copy;
    });
  }, []);

  const handleInsertQuickKey = useCallback((taskIdx: number, token: string) => {
    const el = inputRefs.current[taskIdx];
    setAnswers((prev) =>
      prev.map((state, idx) => {
        if (idx !== taskIdx || state.checked) return state;
        const cur = state.typedInput ?? '';
        if (el && el.selectionStart !== null && el.selectionEnd !== null) {
          const start = el.selectionStart;
          const end = el.selectionEnd;
          const next = cur.slice(0, start) + token + cur.slice(end);
          requestAnimationFrame(() => {
            el.focus();
            const pos = start + token.length;
            el.setSelectionRange(pos, pos);
          });
          return {...state, typedInput: next};
        }
        requestAnimationFrame(() => el?.focus());
        return {...state, typedInput: cur + token};
      }),
    );
  }, []);

  const handleRevealChoices = useCallback((taskIdx: number) => {
    setAnswers((prev) =>
      prev.map((state, idx) =>
        idx === taskIdx && !state.checked ? {...state, revealedChoices: true} : state,
      ),
    );
    setInputHints((prev) => {
      if (!prev[taskIdx]) return prev;
      const copy = {...prev};
      delete copy[taskIdx];
      return copy;
    });
  }, []);

  const handleToggleHint = useCallback((taskIdx: number) => {
    setAnswers((prev) =>
      prev.map((state, idx) => (idx === taskIdx ? {...state, hint: !state.hint} : state)),
    );
  }, []);

  const handleRetryTask = useCallback((taskIdx: number) => {
    setAnswers((prev) =>
      prev.map((state, idx) =>
        idx === taskIdx
          ? {...state, checked: false, correct: false, chosen: null, softNote: undefined}
          : state,
      ),
    );
    setInputHints((prev) => {
      if (!prev[taskIdx]) return prev;
      const copy = {...prev};
      delete copy[taskIdx];
      return copy;
    });
  }, []);

  const handleCheckTask = useCallback(
    (taskIdx: number) => {
      const q = questions[taskIdx];
      const state = answers[taskIdx];
      if (!q || !state || state.checked) return;

      const usingInput = q.inputMode === 'input' && Boolean(q.answerSpec) && !state.revealedChoices;
      let isCorrect = false;
      let softNote: string | undefined;

      if (usingInput && q.answerSpec) {
        const res = checkTypedAnswer(state.typedInput ?? '', q.answerSpec);
        if (!res.valid) {
          setInputHints((prev) => ({
            ...prev,
            [taskIdx]: res.errorHint ?? 'Bitte prüfe deine Eingabe.',
          }));
          return;
        }
        isCorrect = res.correct;
        softNote = res.softNote;
      } else {
        if (state.chosen === null) {
          setInputHints((prev) => ({...prev, [taskIdx]: 'Wähle zuerst eine Antwort aus.'}));
          return;
        }
        isCorrect = state.chosen === q.correct;
      }

      setInputHints((prev) => {
        if (!prev[taskIdx]) return prev;
        const copy = {...prev};
        delete copy[taskIdx];
        return copy;
      });

      const alreadyRecorded = Boolean(state.hasRecorded);
      setAnswers((prev) =>
        prev.map((entry, idx) =>
          idx === taskIdx
            ? {...entry, checked: true, correct: isCorrect, softNote, hasRecorded: true}
            : entry,
        ),
      );

      if (!alreadyRecorded) {
        if (isCorrect) {
          recordSolvedTask(category, item, taskIdx, Math.max(total, questionCount(category, item)));
        } else {
          recordWrongTask(category, item, taskIdx);
        }
      }
    },
    [answers, category, item, questions, recordSolvedTask, recordWrongTask, total],
  );

  // Keyboard shortcuts in Focus mode
  useEffect(() => {
    if (mode !== 'practice' || layoutMode !== 'focus') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tagName = target?.tagName;
      const inField = tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT';

      if (e.key === 'ArrowLeft' && !inField) {
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - 1));
        return;
      }
      if (e.key === 'ArrowRight' && !inField) {
        e.preventDefault();
        setActiveIdx((i) => Math.min(total - 1, i + 1));
        return;
      }

      const q = questions[activeIdx];
      const st = answers[activeIdx];
      if (!q || !st) return;

      const usingInput = q.inputMode === 'input' && Boolean(q.answerSpec) && !st.revealedChoices;
      if (!inField && !usingInput && !st.checked && ['1', '2', '3', '4'].includes(e.key)) {
        const optIdx = Number(e.key) - 1;
        if (optIdx < q.answers.length) {
          e.preventDefault();
          handleSelectOption(activeIdx, optIdx);
        }
        return;
      }

      if (e.key === 'Enter' && tagName !== 'TEXTAREA' && tagName !== 'BUTTON') {
        if (!st.checked) {
          e.preventDefault();
          handleCheckTask(activeIdx);
        } else if (!inField && activeIdx < total - 1) {
          e.preventDefault();
          setActiveIdx((i) => Math.min(total - 1, i + 1));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIdx, answers, handleCheckTask, handleSelectOption, layoutMode, mode, questions, total]);

  const handleBookmarkClick = () => {
    const added = toggleBookmark(itemSlug);
    onNotify(added ? 'Thema für später gemerkt.' : 'Aus Merkliste entfernt.');
  };

  const renderTaskCard = (idx: number, auto3D: boolean) => {
    const question = questions[idx];
    if (!question) return null;
    const state = answers[idx] ?? makeEmptyAnswers(1)[0];
    const usingInput =
      question.inputMode === 'input' && Boolean(question.answerSpec) && !state.revealedChoices;
    const pad = scratchData[idx] ?? {strokes: [], text: ''};
    const hasPadContent = pad.strokes.length > 0 || pad.text.trim().length > 0;
    const isPadOpen = Boolean(scratchOpen[idx]);
    const validationHint = inputHints[idx];
    const isFourCols = question.answers.length === 4;

    return (
      <article
        key={`${category}-${item}-${difficulty}-${seed}-${idx}-${slotVersions[idx] ?? 0}`}
        data-task-index={idx}
        className="atelier-card rounded-[22px] overflow-hidden"
      >
        {/* Clean unboxed header (zero static pills) */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-border/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-ink-subtle min-w-0">
            <span className="font-mono tabular-nums font-bold text-accent">
              {String(idx + 1).padStart(2, '0')}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-ink-muted whitespace-nowrap">
              Aufgabe {idx + 1} von {total}
            </span>
            {question.tag && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{question.tag}</span>
              </>
            )}
          </div>

          {state.checked ? (
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 whitespace-nowrap ${
                state.correct ? 'text-emerald-ok' : 'text-coral-err'
              }`}
            >
              {state.correct ? (
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{state.correct ? 'Richtig' : 'Falsch'}</span>
            </span>
          ) : (
            <span className="text-[11px] text-ink-subtle whitespace-nowrap shrink-0">
              {usingInput ? 'Eintippen' : 'Auswahl'}
            </span>
          )}
        </div>

        <div className="p-4 sm:p-5">
          {question.visual && (
            <div className="mb-4">
              <MathVisual spec={question.visual} autoActivate3D={auto3D} />
            </div>
          )}

          {question.story && (
            <p className="text-sm text-ink leading-relaxed mb-3 max-w-2xl">{question.story}</p>
          )}

          <div className="mb-3">
            <span className="inline-block max-w-full break-words font-mono text-base sm:text-lg font-semibold text-indigo-math bg-indigo-soft rounded-xl px-3.5 py-2 leading-snug">
              {question.expression}
            </span>
          </div>

          <p className="text-sm text-ink-muted mb-4">{question.prompt}</p>

          {/* Answer Input OR Clever Multiple Choice */}
          {usingInput && question.answerSpec ? (
            <div className="space-y-2.5 max-w-md">
              <div
                className={`flex items-center rounded-xl border bg-canvas transition-colors ${
                  state.checked
                    ? state.correct
                      ? 'border-emerald-ok bg-emerald-soft/40'
                      : 'border-coral-err bg-coral-soft/40'
                    : validationHint
                      ? 'border-amber-400'
                      : 'border-border focus-within:border-indigo-math focus-within:bg-white'
                }`}
              >
                {question.answerSpec.kind === 'number' && question.answerSpec.prefix && (
                  <span className="pl-3.5 pr-1 font-mono text-sm font-semibold text-ink-muted select-none whitespace-nowrap">
                    {question.answerSpec.prefix}
                  </span>
                )}
                <input
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode={question.answerSpec.kind === 'number' ? 'decimal' : 'text'}
                  autoComplete="off"
                  spellCheck={false}
                  disabled={state.checked}
                  value={state.typedInput ?? ''}
                  onChange={(e) => handleTypedChange(idx, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleCheckTask(idx);
                    }
                  }}
                  placeholder={question.answerSpec.placeholder ?? 'Antwort eingeben …'}
                  aria-label={`Antwort für Aufgabe ${idx + 1}`}
                  className="w-full h-11 px-3.5 bg-transparent font-mono text-base font-medium text-ink placeholder:text-ink-subtle/70 focus:outline-none disabled:cursor-default"
                />
                {question.answerSpec.unit && (
                  <span className="pr-3.5 pl-1 font-mono text-sm text-ink-muted select-none whitespace-nowrap">
                    {question.answerSpec.unit}
                  </span>
                )}
              </div>

              {!state.checked && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {question.answerSpec.quickKeys?.map((keyToken) => (
                      <button
                        key={keyToken}
                        type="button"
                        onClick={() => handleInsertQuickKey(idx, keyToken)}
                        className="h-7 min-w-[28px] px-2 rounded-lg border border-border bg-white hover:bg-surface-muted text-xs font-mono font-semibold text-ink transition-colors"
                      >
                        {keyToken === ' ' ? '␣' : keyToken}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRevealChoices(idx)}
                    className="text-xs font-medium text-indigo-math hover:underline whitespace-nowrap"
                  >
                    Auswahl anzeigen ({question.answers.length} Optionen)
                  </button>
                </div>
              )}

              {state.checked && !state.correct && (
                <p className="text-xs text-ink-muted">
                  Richtige Lösung:{' '}
                  <strong className="font-mono font-semibold text-emerald-ok">
                    {question.answers[question.correct]}
                  </strong>
                </p>
              )}
            </div>
          ) : (
            <div
              role="group"
              aria-label={`Antwortmöglichkeiten für Aufgabe ${idx + 1}`}
              className={`grid grid-cols-1 gap-2.5 ${isFourCols ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}
            >
              {question.answers.map((answer, answerIdx) => {
                const isSelected = state.chosen === answerIdx;
                const isCorrectOption = state.checked && answerIdx === question.correct;
                const isWrongSelected =
                  state.checked && isSelected && answerIdx !== question.correct;

                let optionStyle =
                  'border-border bg-white text-ink hover:border-indigo-math/40 hover:bg-indigo-soft/35';
                if (isCorrectOption) {
                  optionStyle =
                    'border-emerald-ok bg-emerald-soft text-emerald-ok font-semibold';
                } else if (isWrongSelected) {
                  optionStyle = 'border-coral-err bg-coral-soft text-coral-err font-semibold';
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
                    className={`min-h-[46px] rounded-xl border px-3.5 py-2.5 text-sm text-left flex items-center gap-2.5 transition-all duration-150 disabled:cursor-default ${optionStyle}`}
                  >
                    {isCorrectOption ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : isWrongSelected ? (
                      <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <span className="w-5 h-5 rounded-md bg-surface-muted text-[11px] font-mono tabular-nums font-semibold text-ink-subtle grid place-items-center shrink-0">
                        {answerIdx + 1}
                      </span>
                    )}
                    <span className="leading-snug">{answer}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Inline validation hint (no points lost) */}
          {validationHint && !state.checked && (
            <div
              role="alert"
              className="mt-3 rounded-xl border border-amber-200 bg-amber-soft px-3.5 py-2.5 text-xs text-amber-hint flex items-start gap-2"
            >
              <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{validationHint}</span>
            </div>
          )}

          {/* Checked feedback + step-by-step solution */}
          {state.checked && (
            <div
              aria-live="polite"
              className={`mt-4 rounded-xl border px-4 py-3 text-xs leading-relaxed ${
                state.correct
                  ? 'bg-emerald-soft border-emerald-200 text-emerald-ok'
                  : 'bg-coral-soft border-red-200 text-coral-err'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {state.correct ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <XCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div className="space-y-1.5 min-w-0 flex-1">
                  <p>
                    <strong className="font-semibold">
                      {state.correct ? 'Richtig!' : 'Noch nicht ganz.'}
                    </strong>{' '}
                    <span className="text-ink/90">{question.explain}</span>
                  </p>
                  {state.softNote && (
                    <p className="text-ink/80 font-medium">Hinweis: {state.softNote}</p>
                  )}
                  {question.steps && question.steps.length > 0 && (
                    <ol className="mt-2 pt-2 border-t border-black/10 space-y-1 text-ink/90">
                      {question.steps.map((step, sIdx) => (
                        <li key={sIdx} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="font-mono tabular-nums text-[11px] font-semibold text-ink-subtle">
                            {sIdx + 1}.
                          </span>
                          <span className="font-medium text-ink-muted">{step.label}:</span>
                          <span className="font-mono text-[12px] text-ink">{step.math}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Optional Hint */}
          {state.hint && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-soft px-4 py-3 text-xs leading-relaxed flex items-start gap-2.5 text-amber-hint">
              <Lightbulb className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <strong className="font-semibold">Tipp:</strong>{' '}
                <span className="text-ink/85">{question.hint}</span>
              </div>
            </div>
          )}

          {/* Collapsible Digital Karo Scratchpad */}
          {isPadOpen && (
            <ScratchpadPanel
              strokes={pad.strokes}
              text={pad.text}
              onChangeStrokes={(next) =>
                setScratchData((prev) => ({
                  ...prev,
                  [idx]: {text: prev[idx]?.text ?? '', strokes: next},
                }))
              }
              onChangeText={(next) =>
                setScratchData((prev) => ({
                  ...prev,
                  [idx]: {strokes: prev[idx]?.strokes ?? [], text: next},
                }))
              }
            />
          )}

          {/* Task Action Footer */}
          <div className="mt-4 pt-3.5 border-t border-border/70 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <button
                type="button"
                onClick={() => handleToggleHint(idx)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-amber-hint transition-colors py-1 whitespace-nowrap"
              >
                <Lightbulb className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                <span>{state.hint ? 'Tipp ausblenden' : 'Tipp'}</span>
              </button>

              <button
                type="button"
                onClick={() => setScratchOpen((prev) => ({...prev, [idx]: !prev[idx]}))}
                className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors py-1 whitespace-nowrap ${
                  isPadOpen ? 'text-indigo-math' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <PenTool className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isPadOpen ? 'Schmierzettel schließen' : 'Schmierzettel'}</span>
                {hasPadContent && !isPadOpen && (
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-math" aria-label="Notiz vorhanden" />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleShuffleSingleTask(idx)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-accent transition-colors py-1 whitespace-nowrap cursor-pointer"
                title="Diese Aufgabe neu auslosen"
              >
                <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Neue Aufgabe</span>
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 w-full sm:w-auto sm:ml-auto">
              {!state.checked ? (
                <button
                  type="button"
                  onClick={() => handleCheckTask(idx)}
                  className="h-10 sm:h-9 w-full sm:w-auto justify-center px-4 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold transition-all duration-150 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <span>Prüfen</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ) : (
                <>
                  {!state.correct && (
                    <button
                      type="button"
                      onClick={() => handleRetryTask(idx)}
                      className="h-10 sm:h-9 flex-1 sm:flex-initial justify-center px-3 rounded-xl border border-border bg-white hover:bg-surface-muted/60 text-xs font-medium text-ink-muted hover:text-ink transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Nochmal versuchen</span>
                    </button>
                  )}
                  {layoutMode === 'focus' && idx < total - 1 && (
                    <button
                      type="button"
                      onClick={() => setActiveIdx(idx + 1)}
                      className="h-10 sm:h-9 flex-1 sm:flex-initial justify-center px-4 rounded-xl bg-indigo-math text-white hover:bg-indigo-math/90 text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <span>Weiter</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  };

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
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase">
              {category} · Lerneinheit
            </span>
            {topicGrade !== null && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-soft text-emerald-ok border border-emerald-200 text-[10px] font-semibold whitespace-nowrap">
                ab {formatGradeLabel(topicGrade)}
              </span>
            )}
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-ink mb-2">
            {item}
          </h1>
          <p className="text-sm text-ink-muted leading-relaxed max-w-xl">
            Abwechslungsreiche Aufgaben zu {item.toLocaleLowerCase('de')} — mit Skizzen, Schritt-für-Schritt-Lösungen und Schmierzettel.
          </p>
        </div>

        <button
          type="button"
          onClick={handleBookmarkClick}
          aria-label={isBookmarked ? 'Thema aus Merkliste entfernen' : 'Thema merken'}
          className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 transition-all cursor-pointer ${
            isBookmarked
              ? 'glass-nav-accent text-accent'
              : 'glass-control text-ink-muted hover:text-ink'
          }`}
        >
          <Star className={`w-4 h-4 ${isBookmarked ? 'fill-accent' : ''}`} />
        </button>
      </header>

      {/* Unboxed Metadata + Mode Switcher + Formula Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border/80">
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span>ca. {Math.max(5, Math.round(total * 1.2))} min</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums font-medium text-ink">{total} Aufgaben</span>
          {rich && (
            <>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{difficulty}</span>
            </>
          )}
        </div>

        <div className="w-full sm:w-auto min-w-0 flex flex-wrap items-center justify-between sm:justify-end gap-2">
          <GlassSegmentedControl<LessonMode>
            ariaLabel="Lernmodus"
            value={mode}
            onChange={setMode}
            options={[
              {value: 'practice', label: 'Üben'},
              {
                value: 'exam',
                label: 'Prüfung',
                icon: <Clock className="w-3.5 h-3.5 text-indigo-math" aria-hidden="true" />,
              },
              {
                value: 'teamquiz',
                label: 'Teamquiz',
                icon: <Users className="w-3.5 h-3.5 text-accent" aria-hidden="true" />,
              },
            ]}
          />

          <button
            type="button"
            onClick={onOpenFormulas}
            className="inline-flex items-center gap-1.5 rounded-xl glass-nav-indigo text-indigo-math hover:brightness-97 transition-all px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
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
          difficulty={difficulty}
          onNotify={onNotify}
        />
      )}

      {mode === 'teamquiz' && (
        <TeamQuizView
          category={category}
          item={item}
          effectiveGradeLevel={effectiveGradeLevel}
        />
      )}

      {mode === 'practice' && (
        <>
          {/* Compact Frosted Glass Practice Control Bar */}
          <div
            aria-label="Aufgabensteuerung"
            className="glass-panel rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2.5"
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
              {rich && (
                <GlassSegmentedControl<TaskDifficulty>
                  ariaLabel="Schwierigkeitsgrad"
                  size="sm"
                  value={difficulty}
                  onChange={handleChangeDifficulty}
                  options={DIFFICULTIES.map((d) => ({value: d.id, label: d.label}))}
                />
              )}

              <GlassSegmentedControl<'focus' | 'list'>
                ariaLabel="Ansicht"
                size="sm"
                value={layoutMode}
                onChange={setLayoutMode}
                options={[
                  {
                    value: 'focus',
                    label: 'Fokus',
                    icon: <Square className="w-3 h-3" aria-hidden="true" />,
                  },
                  {
                    value: 'list',
                    label: 'Alle',
                    icon: <LayoutList className="w-3 h-3" aria-hidden="true" />,
                  },
                ]}
              />
            </div>

            <div className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-3 sm:ml-auto">
              <span className="font-mono tabular-nums text-xs text-ink-muted whitespace-nowrap">
                <strong className="text-ink font-semibold">{correctCount}</strong>/{total} richtig
              </span>

              <button
                type="button"
                onClick={handleNewRound}
                className="h-8 px-3 rounded-xl glass-control hover:text-accent text-xs font-semibold text-ink inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Neue Aufgaben</span>
              </button>
            </div>
          </div>

          {/* Slim clickable progress bar segments */}
          <div className="flex items-center gap-1.5" role="navigation" aria-label="Aufgabenfortschritt">
            {questions.map((_, idx) => {
              const st = answers[idx];
              const isCurrent = layoutMode === 'focus' && idx === activeIdx;
              const segColor = st?.checked
                ? st.correct
                  ? 'bg-emerald-ok'
                  : 'bg-coral-err'
                : isCurrent
                  ? 'bg-indigo-math'
                  : 'bg-border hover:bg-border-strong';
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    if (layoutMode === 'focus') {
                      setActiveIdx(idx);
                    } else {
                      document
                        .querySelector(`[data-task-index="${idx}"]`)
                        ?.scrollIntoView({behavior: 'smooth', block: 'center'});
                    }
                  }}
                  aria-label={`Zu Aufgabe ${idx + 1}${st?.checked ? (st.correct ? ' (richtig)' : ' (falsch)') : ''}`}
                  className={`h-2 flex-1 rounded-full transition-all ${segColor} ${
                    isCurrent ? 'ring-2 ring-indigo-math/25 ring-offset-1' : ''
                  }`}
                />
              );
            })}
          </div>

          {/* Round finished summary */}
          {allChecked && (
            <div
              role="status"
              className="bg-emerald-soft border border-emerald-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-2.5 text-emerald-ok">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <p>
                  <strong className="font-semibold">Runde abgeschlossen:</strong>{' '}
                  <span className="font-mono tabular-nums font-semibold">
                    {correctCount} von {total}
                  </span>{' '}
                  Aufgaben richtig gelöst.
                </p>
              </div>
              <button
                type="button"
                onClick={handleNewRound}
                className="h-8 px-3 rounded-xl bg-ink text-white hover:bg-ink/90 font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Neue Runde starten</span>
              </button>
            </div>
          )}

          {/* Exercise Area */}
          {layoutMode === 'focus' ? (
            <section aria-label="Aktuelle Aufgabe" className="space-y-3">
              {renderTaskCard(activeIdx, true)}

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  disabled={activeIdx === 0}
                  onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                  className="h-9 px-3.5 rounded-xl glass-control disabled:opacity-40 text-xs font-semibold text-ink inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Zurück</span>
                </button>

                <span className="text-[11px] text-ink-subtle hidden sm:inline">
                  Tasten: 1–4 wählen · Enter prüfen · ← / → wechseln
                </span>

                <button
                  type="button"
                  disabled={activeIdx >= total - 1}
                  onClick={() => setActiveIdx((i) => Math.min(total - 1, i + 1))}
                  className="h-9 px-3.5 rounded-xl glass-control disabled:opacity-40 text-xs font-semibold text-ink inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default"
                >
                  <span>Nächste</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </section>
          ) : (
            <section aria-label="Alle Aufgaben" className="space-y-4">
              {questions.map((_, idx) => renderTaskCard(idx, idx === 0))}
            </section>
          )}

          {/* Spoiler-free Collapsible Concept Card */}
          <article className="glass-panel-subtle rounded-[22px] p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase block">
                  Kurz erklärt
                </span>
                <h3 className="font-display font-bold text-sm text-ink">{concept.title}</h3>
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
              <div className="mt-2.5 space-y-2">
                <p className="text-xs leading-relaxed text-ink-muted">{concept.summary}</p>
                {concept.formula && (
                  <div className="font-mono text-xs font-semibold text-indigo-math bg-white border border-border rounded-lg px-3 py-1.5 inline-block">
                    {concept.formula}
                  </div>
                )}
              </div>
            )}
          </article>
        </>
      )}
    </div>
  );
}
