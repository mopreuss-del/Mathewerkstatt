import {useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  RotateCcw,
  Shuffle,
  XCircle,
} from 'lucide-react';
import {getSingleRandomQuestion, questionFingerprint} from '../data/catalog';
import {useAuth} from '../context/AuthContext';
import {MathVisual} from './MathVisual';
import type {MathQuestion, MistakeEntry, QuestionAnswerState} from '../types/math';

interface MistakeReviewViewProps {
  onBackHome: () => void;
  onNotify: (message: string) => void;
}

export function MistakeReviewView({onBackHome, onNotify}: MistakeReviewViewProps) {
  const {progress, recordSolvedTask} = useAuth();
  const [snapshot] = useState<MistakeEntry[]>(() => progress.mistakeLog);
  const [answers, setAnswers] = useState<Record<string, QuestionAnswerState>>({});

  const keyFor = (entry: MistakeEntry) =>
    `${entry.category}::${entry.item}::${entry.questionIndex}`;

  const [questionMap, setQuestionMap] = useState<Record<string, MathQuestion>>(() => {
    const map: Record<string, MathQuestion> = {};
    const seen = new Set<string>();
    for (const entry of snapshot) {
      const q = getSingleRandomQuestion(entry.category, entry.item, {excludeKeys: seen});
      seen.add(questionFingerprint(q));
      map[`${entry.category}::${entry.item}::${entry.questionIndex}`] = q;
    }
    return map;
  });

  const handleShuffle = (entry: MistakeEntry) => {
    const key = keyFor(entry);
    const current = questionMap[key];
    const next = getSingleRandomQuestion(entry.category, entry.item, {
      excludeKeys: current ? [questionFingerprint(current)] : [],
    });
    setQuestionMap((prev) => ({...prev, [key]: next}));
    setAnswers((prev) => ({
      ...prev,
      [key]: {chosen: null, checked: false, hint: false, correct: false},
    }));
  };

  const handleSelect = (key: string, idx: number) => {
    setAnswers((prev) => {
      const current = prev[key];
      if (current?.checked) return prev;
      return {
        ...prev,
        [key]: {chosen: idx, checked: false, hint: current?.hint ?? false, correct: false},
      };
    });
  };

  const handleToggleHint = (key: string) => {
    setAnswers((prev) => {
      const current = prev[key] ?? {chosen: null, checked: false, hint: false, correct: false};
      return {...prev, [key]: {...current, hint: !current.hint}};
    });
  };

  const handleReset = (key: string) => {
    setAnswers((prev) => ({
      ...prev,
      [key]: {chosen: null, checked: false, hint: prev[key]?.hint ?? false, correct: false},
    }));
  };

  const handleCheck = (entry: MistakeEntry, correctIdx: number) => {
    const key = keyFor(entry);
    const current = answers[key];
    if (!current || current.chosen === null) {
      onNotify('Wähle zuerst eine Antwort aus.');
      return;
    }
    const isCorrect = current.chosen === correctIdx;
    setAnswers((prev) => ({
      ...prev,
      [key]: {...current, checked: true, correct: isCorrect},
    }));
    if (isCorrect) {
      recordSolvedTask(entry.category, entry.item, entry.questionIndex, 200);
      onNotify('Super! Aufgabe korrigiert und aus der Fehlerliste entfernt.');
    }
  };

  return (
    <div className="space-y-6">
      <nav aria-label="Brotkrümelnavigation" className="flex flex-wrap items-center gap-2 text-xs text-ink-subtle">
        <button
          type="button"
          onClick={onBackHome}
          className="hover:text-ink transition-colors font-medium inline-flex items-center gap-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Zurück zur Übersicht</span>
        </button>
        <span aria-hidden="true">›</span>
        <strong className="font-semibold text-ink">Fehler wiederholen</strong>
      </nav>

      <header className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-border">
        <div>
          <span className="text-[11px] font-semibold tracking-wider text-accent uppercase block mb-1.5">
            Gezieltes Training
          </span>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-ink mb-1.5">
            Fehler wiederholen
          </h1>
          <p className="text-sm text-ink-muted">
            Hier sammelt die Mathewerkstatt alle Aufgaben, die beim ersten Versuch daneben lagen.
          </p>
        </div>

        <span className="text-xs font-mono tabular-nums text-ink-muted">
          Offen: <strong className="text-ink">{progress.mistakeLog.length}</strong>
        </span>
      </header>

      {snapshot.length === 0 ? (
        <div className="atelier-card rounded-[22px] p-10 text-center space-y-3">
          <CheckCircle2 className="w-8 h-8 text-emerald-ok mx-auto" aria-hidden="true" />
          <h2 className="font-display font-bold text-lg text-ink">
            Keine offenen Fehleraufgaben
          </h2>
          <p className="text-sm text-ink-muted max-w-md mx-auto">
            Alle Aufgaben sitzen! Sobald du beim Üben oder in einer Prüfung eine Aufgabe verfehlst,
            erscheint sie automatisch hier.
          </p>
          <button
            type="button"
            onClick={onBackHome}
            className="mt-2 h-10 px-4 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold transition-colors"
          >
            Themen entdecken
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {snapshot.map((entry, idx) => {
            const key = keyFor(entry);
            const question =
              questionMap[key] ?? getSingleRandomQuestion(entry.category, entry.item);
            const state = answers[key] ?? {
              chosen: null,
              checked: false,
              hint: false,
              correct: false,
            };

            return (
              <article key={key} className="atelier-card rounded-[22px] overflow-hidden">
                <div className="px-4 sm:px-5 py-3.5 border-b border-border/70 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted min-w-0">
                    <span className="font-mono tabular-nums font-bold text-accent">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-ink">{entry.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.item}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">Nr. {entry.questionIndex + 1}</span>
                  </div>

                  {state.checked && (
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
                      <span>{state.correct ? 'Gelöst & abgehakt' : 'Nochmal versuchen'}</span>
                    </span>
                  )}
                </div>

                <div className="p-4 sm:p-5 space-y-4">
                  {question.visual && <MathVisual spec={question.visual} />}

                  <div>
                    {question.story && (
                      <p className="text-sm text-ink leading-relaxed mb-2.5 max-w-2xl">
                        {question.story}
                      </p>
                    )}
                    <span className="inline-block max-w-full break-words font-mono text-lg sm:text-xl font-semibold text-indigo-math bg-indigo-soft rounded-xl px-3.5 py-2 leading-snug mb-2">
                      {question.expression}
                    </span>
                    <p className="text-sm text-ink-muted">{question.prompt}</p>
                  </div>

                  <div
                    className={`grid grid-cols-1 gap-2.5 ${
                      question.answers.length === 4 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
                    }`}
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
                          key={answerIdx}
                          type="button"
                          disabled={state.checked && state.correct}
                          onClick={() => handleSelect(key, answerIdx)}
                          className={`min-h-[46px] rounded-xl border px-3.5 py-2.5 text-sm text-center flex items-center justify-center gap-2 transition-all duration-150 ${optionStyle}`}
                        >
                          {answer}
                        </button>
                      );
                    })}
                  </div>

                  {state.checked && (
                    <div
                      aria-live="polite"
                      className={`rounded-xl border px-4 py-3 text-xs leading-relaxed flex items-start gap-2.5 ${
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
                          {state.correct ? 'Richtig gelöst!' : 'Noch nicht ganz.'}
                        </strong>{' '}
                        <span className="text-ink/85">{question.explain}</span>
                      </div>
                    </div>
                  )}

                  {state.hint && (
                    <div className="rounded-xl border border-amber-200 bg-amber-soft px-4 py-3 text-xs leading-relaxed flex items-start gap-2.5 text-amber-hint">
                      <Lightbulb className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <strong className="font-semibold">Tipp:</strong>{' '}
                        <span className="text-ink/85">{question.hint}</span>
                      </div>
                    </div>
                  )}

                  <div className="pt-3 border-t border-border/70 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => handleToggleHint(key)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-amber-hint transition-colors py-1.5 cursor-pointer"
                      >
                        <Lightbulb className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                        <span>{state.hint ? 'Tipp ausblenden' : 'Tipp ansehen'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleShuffle(entry)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-accent transition-colors py-1.5 cursor-pointer"
                      >
                        <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Neue Aufgabe</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2.5 ml-auto">
                      {state.checked && !state.correct && (
                        <button
                          type="button"
                          onClick={() => handleReset(key)}
                          className="h-9 px-3 rounded-xl border border-border bg-white hover:bg-surface-muted/60 text-xs font-medium text-ink transition-colors inline-flex items-center gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Nochmal</span>
                        </button>
                      )}
                      {(!state.checked || !state.correct) && (
                        <button
                          type="button"
                          onClick={() => handleCheck(entry, question.correct)}
                          className="h-9 px-4 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold transition-colors inline-flex items-center gap-2"
                        >
                          <span>Antwort prüfen</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
