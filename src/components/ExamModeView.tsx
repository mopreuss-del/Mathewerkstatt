import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {useAuth} from '../context/AuthContext';
import {MathVisual} from './MathVisual';
import type {MathQuestion} from '../types/math';

interface ExamModeViewProps {
  category: string;
  item: string;
  questions: MathQuestion[];
  onNotify: (message: string) => void;
}

type ExamStage = 'setup' | 'running' | 'finished';

export function ExamModeView({
  category,
  item,
  questions,
  onNotify,
}: ExamModeViewProps) {
  const {recordSolvedTask, recordWrongTask} = useAuth();
  const totalAvailable = questions.length;
  const countOptions = useMemo(
    () => Array.from(new Set([Math.min(6, totalAvailable), Math.min(10, totalAvailable), totalAvailable])),
    [totalAvailable],
  );

  const [stage, setStage] = useState<ExamStage>('setup');
  const [questionLimit, setQuestionLimit] = useState<number>(() => Math.min(10, totalAvailable));
  const [durationMinutes, setDurationMinutes] = useState<number>(10); // 0 = no limit
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [selectedAnswers, setSelectedAnswers] = useState<(number | null)[]>([]);
  const [secondsLeft, setSecondsLeft] = useState<number>(600);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  const selectedAnswersRef = useRef<(number | null)[]>([]);
  selectedAnswersRef.current = selectedAnswers;

  const isFinishedRef = useRef<boolean>(false);

  useEffect(() => {
    setStage('setup');
    setQuestionLimit(Math.min(10, totalAvailable));
    isFinishedRef.current = false;
  }, [category, item, totalAvailable]);

  const examQuestions = useMemo(
    () => questions.slice(0, questionLimit),
    [questions, questionLimit],
  );

  const finalizeExam = useCallback(
    (currentAnswers: (number | null)[]) => {
      if (isFinishedRef.current) return;
      isFinishedRef.current = true;
      setStage('finished');
      let correctCount = 0;
      examQuestions.forEach((q, idx) => {
        const chosen = currentAnswers[idx];
        if (chosen === q.correct) {
          correctCount += 1;
          recordSolvedTask(category, item, idx, totalAvailable);
        } else {
          recordWrongTask(category, item, idx);
        }
      });
      onNotify(`Prüfung ausgewertet: ${correctCount} von ${examQuestions.length} richtig.`);
    },
    [category, examQuestions, item, onNotify, recordSolvedTask, recordWrongTask, totalAvailable],
  );

  useEffect(() => {
    if (stage !== 'running') return;
    let remaining = durationMinutes * 60;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      if (durationMinutes > 0) {
        remaining -= 1;
        if (remaining <= 0) {
          window.clearInterval(timer);
          setSecondsLeft(0);
          finalizeExam(selectedAnswersRef.current);
        } else {
          setSecondsLeft(remaining);
        }
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage, durationMinutes, finalizeExam]);

  const handleStartExam = () => {
    const initialAnswers = Array.from({length: examQuestions.length}, () => null);
    isFinishedRef.current = false;
    selectedAnswersRef.current = initialAnswers;
    setSelectedAnswers(initialAnswers);
    setActiveIdx(0);
    setSecondsLeft(durationMinutes * 60);
    setElapsedSeconds(0);
    setStage('running');
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (stage === 'setup') {
    return (
      <section className="bg-white border border-border rounded-2xl p-6 space-y-5">
        <div>
          <span className="text-[11px] font-semibold tracking-wider text-indigo-math uppercase block mb-1">
            Prüfungsmodus · {item}
          </span>
          <h2 className="font-display font-extrabold text-xl text-ink mb-1">
            Ohne Tipps, mit Timer & Gesamtauswertung
          </h2>
          <p className="text-sm text-ink-muted">
            Beantworte alle Aufgaben hintereinander und sieh am Ende deine komplette Auswertung mit
            Lösungswegen.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-canvas border border-border rounded-xl p-4 space-y-2">
            <span className="text-xs font-semibold text-ink block">Anzahl der Aufgaben</span>
            <div className="flex flex-wrap gap-2">
              {countOptions.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setQuestionLimit(opt)}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                    questionLimit === opt
                      ? 'bg-ink text-white border-ink'
                      : 'bg-white text-ink-muted border-border hover:text-ink'
                  }`}
                >
                  {opt} Aufgaben
                </button>
              ))}
            </div>
          </div>

          <div className="bg-canvas border border-border rounded-xl p-4 space-y-2">
            <span className="text-xs font-semibold text-ink block">Zeitlimit</span>
            <div className="flex flex-wrap gap-2">
              {[
                {label: '5 min', value: 5},
                {label: '10 min', value: 10},
                {label: '15 min', value: 15},
                {label: 'Ohne Limit', value: 0},
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDurationMinutes(opt.value)}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                    durationMinutes === opt.value
                      ? 'bg-ink text-white border-ink'
                      : 'bg-white text-ink-muted border-border hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleStartExam}
            className="h-10 px-5 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Prüfung starten</span>
          </button>
        </div>
      </section>
    );
  }

  if (stage === 'running') {
    const q = examQuestions[activeIdx];
    const chosen = selectedAnswers[activeIdx];
    const answeredCount = selectedAnswers.filter((a) => a !== null).length;

    return (
      <section className="space-y-4">
        {/* Status strip */}
        <div className="bg-white border border-border rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <Clock
              className={`w-4 h-4 ${
                durationMinutes > 0 && secondsLeft <= 60 ? 'text-coral-err' : 'text-accent'
              }`}
              aria-hidden="true"
            />
            <strong className="font-mono tabular-nums text-sm text-ink">
              {durationMinutes > 0 ? formatTime(secondsLeft) : formatTime(elapsedSeconds)}
            </strong>
            <span>{durationMinutes > 0 ? 'verbleibend' : 'verstrichen'}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {examQuestions.map((_, idx) => {
              const isAnswered = selectedAnswers[idx] !== null;
              const isCurrent = idx === activeIdx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  aria-label={`Aufgabe ${idx + 1}`}
                  className={`w-7 h-7 rounded-lg font-mono tabular-nums text-xs font-semibold border transition-colors ${
                    isCurrent
                      ? 'bg-ink text-white border-ink'
                      : isAnswered
                        ? 'bg-indigo-soft text-indigo-math border-indigo-math/30'
                        : 'bg-canvas text-ink-muted border-border hover:text-ink'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => finalizeExam(selectedAnswers)}
            className="h-9 px-3.5 rounded-xl bg-accent text-white hover:bg-accent-hover text-xs font-semibold transition-colors whitespace-nowrap"
          >
            Abgeben ({answeredCount}/{examQuestions.length})
          </button>
        </div>

        {/* Active Exam Question */}
        <article className="bg-white border border-border rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between text-xs text-ink-subtle">
            <span className="font-semibold uppercase tracking-wider">
              Prüfungsaufgabe {activeIdx + 1} von {examQuestions.length}
            </span>
            <span className="font-mono tabular-nums">
              {chosen !== null ? 'Beantwortet' : 'Noch offen'}
            </span>
          </div>

          {q.visual && <MathVisual spec={q.visual} examMode autoActivate3D />}

          <div>
            <span className="inline-block font-mono text-xl font-semibold text-indigo-math bg-indigo-soft rounded-xl px-4 py-2.5 leading-snug mb-2">
              {q.expression}
            </span>
            <p className="text-sm text-ink-muted">{q.prompt}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {q.answers.map((answer, idx) => {
              const isSelected = chosen === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    setSelectedAnswers((prev) =>
                      prev.map((val, i) => (i === activeIdx ? idx : val)),
                    )
                  }
                  className={`min-h-[50px] rounded-xl border px-4 py-3 text-sm font-medium transition-all ${
                    isSelected
                      ? 'border-indigo-math bg-indigo-soft text-indigo-math font-semibold ring-2 ring-indigo-math/15'
                      : 'border-border bg-white text-ink hover:border-indigo-math/40'
                  }`}
                >
                  {answer}
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-border/70 flex items-center justify-between">
            <button
              type="button"
              disabled={activeIdx === 0}
              onClick={() => setActiveIdx((prev) => Math.max(0, prev - 1))}
              className="h-9 px-3 rounded-xl border border-border text-xs font-medium text-ink-muted hover:text-ink disabled:opacity-40 inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Zurück</span>
            </button>

            {activeIdx < examQuestions.length - 1 ? (
              <button
                type="button"
                onClick={() => setActiveIdx((prev) => prev + 1)}
                className="h-9 px-4 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <span>Nächste</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => finalizeExam(selectedAnswers)}
                className="h-9 px-4 rounded-xl bg-accent text-white hover:bg-accent-hover text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <span>Prüfung auswerten</span>
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </article>
      </section>
    );
  }

  // Finished Summary
  const correctTotal = examQuestions.reduce(
    (sum, q, idx) => sum + (selectedAnswers[idx] === q.correct ? 1 : 0),
    0,
  );
  const scorePct = Math.round((correctTotal / Math.max(1, examQuestions.length)) * 100);

  return (
    <section className="space-y-5">
      <article className="bg-white border border-border rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-semibold tracking-wider text-emerald-ok uppercase block mb-1">
            Gesamtauswertung
          </span>
          <h2 className="font-display font-extrabold text-2xl text-ink mb-1">
            {correctTotal} von {examQuestions.length} Aufgaben richtig ({scorePct}%)
          </h2>
          <p className="text-xs text-ink-muted">
            Benötigte Zeit: <span className="font-mono">{formatTime(elapsedSeconds)}</span> ·
            Falsche Aufgaben wurden automatisch für die Wiederholung vorgemerkt.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setStage('setup')}
          className="h-10 px-4 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold inline-flex items-center gap-2"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Neue Prüfung</span>
        </button>
      </article>

      <div className="space-y-3">
        {examQuestions.map((q, idx) => {
          const chosen = selectedAnswers[idx];
          const ok = chosen === q.correct;
          return (
            <article key={idx} className="bg-white border border-border rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-semibold text-indigo-math">
                  {idx + 1}. {q.expression}
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold ${
                    ok ? 'text-emerald-ok' : 'text-coral-err'
                  }`}
                >
                  {ok ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                  <span>{ok ? 'Richtig' : 'Falsch'}</span>
                </span>
              </div>
              <p className="text-xs text-ink-muted">
                Deine Antwort:{' '}
                <strong className="text-ink">
                  {chosen !== null ? q.answers[chosen] : 'Keine Angabe'}
                </strong>{' '}
                · Richtige Lösung: <strong className="text-emerald-ok">{q.answers[q.correct]}</strong>
              </p>
              <p className="text-xs text-ink-subtle">{q.explain}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
