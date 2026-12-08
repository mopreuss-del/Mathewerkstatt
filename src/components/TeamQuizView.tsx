import {useMemo, useState} from 'react';
import {ArrowRight, CheckCircle2, Play, RotateCcw, Trophy, Users, XCircle} from 'lucide-react';
import {catalog, getQuestions, getSingleRandomQuestion, questionFingerprint} from '../data/catalog';
import {createRandomSeed, createRng} from '../utils/taskEngine';
import {MathVisual} from './MathVisual';
import {GlassSegmentedControl} from './GlassSegmentedControl';
import {
  getDefaultDifficultyForGrade,
  isTopicInGradeScope,
} from '../data/gradeLevels';
import type {GradeLevel, MathQuestion} from '../types/math';

interface TeamQuizViewProps {
  category: string;
  item: string;
  effectiveGradeLevel?: GradeLevel | null;
}

interface TeamState {
  name: string;
  score: number;
  colorClass: string;
}

const TEAM_DEFAULTS: TeamState[] = [
  {name: 'Team Blau', score: 0, colorClass: 'bg-indigo-soft text-indigo-math border-indigo-math/30'},
  {name: 'Team Terrakotta', score: 0, colorClass: 'bg-accent-soft text-accent border-accent/30'},
  {name: 'Team Smaragd', score: 0, colorClass: 'bg-emerald-soft text-emerald-ok border-emerald-200'},
  {name: 'Team Schiefer', score: 0, colorClass: 'bg-surface-muted text-ink border-border-strong'},
];

export function TeamQuizView({category, item, effectiveGradeLevel = null}: TeamQuizViewProps) {
  const [stage, setStage] = useState<'setup' | 'playing' | 'podium'>('setup');
  const [teamCount, setTeamCount] = useState<number>(2);
  const [roundsPerTeam, setRoundsPerTeam] = useState<number>(3);
  const [poolMode, setPoolMode] = useState<'topic' | 'mixed'>(
    category === 'Prüfungsgrundlagen' ? 'mixed' : 'topic',
  );
  const [teamNames, setTeamNames] = useState<string[]>(TEAM_DEFAULTS.map((t) => t.name));

  const [teams, setTeams] = useState<TeamState[]>([]);
  const [quizQuestions, setQuizQuestions] = useState<
    {category: string; item: string; question: MathQuestion}[]
  >([]);
  const [turnIndex, setTurnIndex] = useState<number>(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [revealed, setRevealed] = useState<boolean>(false);

  const buildMixedPool = useMemo(() => {
    const eligible = catalog
      .filter((c) => !['Formelsammlung', 'Rechner', 'Prüfungsgrundlagen'].includes(c.name))
      .map((c) => ({
        ...c,
        items: c.items.filter((sub) =>
          isTopicInGradeScope(c.name, sub, effectiveGradeLevel, 'upTo'),
        ),
      }))
      .filter((c) => c.items.length > 0);
    return eligible;
  }, [effectiveGradeLevel]);

  const handleStartQuiz = () => {
    const activeTeams = Array.from({length: teamCount}, (_, idx) => ({
      ...TEAM_DEFAULTS[idx],
      name: teamNames[idx].trim() || TEAM_DEFAULTS[idx].name,
      score: 0,
    }));
    const totalTurns = teamCount * roundsPerTeam;

    const generated: {category: string; item: string; question: MathQuestion}[] = [];
    if (poolMode === 'topic' && category !== 'Prüfungsgrundlagen') {
      const round = getQuestions(category, item, {
        difficulty: getDefaultDifficultyForGrade(category, item, effectiveGradeLevel),
        seed: createRandomSeed(),
        count: totalTurns,
      });
      for (const question of round) {
        generated.push({category, item, question});
      }
    } else {
      const rng = createRng(`teamquiz::${createRandomSeed()}`);
      const seen = new Set<string>();
      let catPool = rng.shuffle(buildMixedPool);
      for (let i = 0; i < totalTurns; i += 1) {
        if (catPool.length === 0) {
          catPool = rng.shuffle(buildMixedPool);
        }
        const cat = catPool.pop()!;
        const sub = rng.pick(cat.items);
        const question = getSingleRandomQuestion(cat.name, sub, {
          difficulty: getDefaultDifficultyForGrade(cat.name, sub, effectiveGradeLevel),
          excludeKeys: seen,
        });
        seen.add(questionFingerprint(question));
        generated.push({category: cat.name, item: sub, question});
      }
    }

    setTeams(activeTeams);
    setQuizQuestions(generated);
    setTurnIndex(0);
    setSelectedAnswer(null);
    setRevealed(false);
    setStage('playing');
  };

  if (stage === 'setup') {
    return (
      <section className="atelier-card rounded-[22px] p-4 sm:p-6 space-y-5">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-accent-soft text-accent grid place-items-center shrink-0">
            <Users className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="text-[11px] font-semibold tracking-wider text-accent uppercase block mb-0.5">
              Unterricht & Beamer
            </span>
            <h2 className="font-display font-extrabold text-xl text-ink">
              Teamquiz für die Klasse einrichten
            </h2>
            <p className="text-sm text-ink-muted mt-0.5">
              2 bis 4 Gruppen treten abwechselnd an — ideal am Smartboard oder Beamer.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="min-w-0 bg-canvas/75 border border-border rounded-xl p-3.5 space-y-2.5">
            <span className="text-xs font-semibold text-ink block">Anzahl Teams</span>
            <GlassSegmentedControl
              ariaLabel="Anzahl der Teams"
              size="xs"
              tone="ink"
              value={String(teamCount)}
              onChange={(val) => setTeamCount(Number(val))}
              options={[
                {value: '2', label: '2 Teams'},
                {value: '3', label: '3 Teams'},
                {value: '4', label: '4 Teams'},
              ]}
            />
          </div>

          <div className="min-w-0 bg-canvas/75 border border-border rounded-xl p-3.5 space-y-2.5">
            <span className="text-xs font-semibold text-ink block">Runden je Team</span>
            <GlassSegmentedControl
              ariaLabel="Runden je Team"
              size="xs"
              tone="ink"
              value={String(roundsPerTeam)}
              onChange={(val) => setRoundsPerTeam(Number(val))}
              options={[
                {value: '3', label: '3 Runden'},
                {value: '4', label: '4 Runden'},
                {value: '5', label: '5 Runden'},
              ]}
            />
          </div>

          <div className="min-w-0 bg-canvas/75 border border-border rounded-xl p-3.5 space-y-2.5">
            <span className="text-xs font-semibold text-ink block">Aufgaben-Mix</span>
            <GlassSegmentedControl
              ariaLabel="Aufgaben-Mix"
              size="xs"
              tone="ink"
              value={poolMode}
              onChange={(val) => setPoolMode(val)}
              options={
                category !== 'Prüfungsgrundlagen'
                  ? [
                      {value: 'mixed' as const, label: 'Klassen-Mix'},
                      {value: 'topic' as const, label: 'Dieses Thema'},
                    ]
                  : [{value: 'mixed' as const, label: 'Klassen-Mix'}]
              }
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {Array.from({length: teamCount}, (_, idx) => (
            <div key={idx}>
              <label
                htmlFor={`team-name-${idx}`}
                className="block text-xs font-medium text-ink-muted mb-1"
              >
                Name Team {idx + 1}
              </label>
              <input
                id={`team-name-${idx}`}
                type="text"
                maxLength={24}
                value={teamNames[idx]}
                onChange={(e) =>
                  setTeamNames((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                }
                className="w-full h-10 rounded-xl glass-well px-3 text-sm text-ink focus:outline-none focus:border-accent focus:bg-white transition-colors"
              />
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleStartQuiz}
            className="h-11 w-full sm:w-auto justify-center px-5 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>Teamquiz starten</span>
          </button>
        </div>
      </section>
    );
  }

  if (stage === 'playing') {
    const activeTeamIdx = turnIndex % teams.length;
    const activeTeam = teams[activeTeamIdx];
    const current = quizQuestions[turnIndex];
    const roundNumber = Math.floor(turnIndex / teams.length) + 1;

    const handleAnswer = (answerIdx: number) => {
      if (revealed) return;
      setSelectedAnswer(answerIdx);
      setRevealed(true);
      if (answerIdx === current.question.correct) {
        setTeams((prev) =>
          prev.map((t, i) => (i === activeTeamIdx ? {...t, score: t.score + 10} : t)),
        );
      }
    };

    const handleNextTurn = () => {
      if (turnIndex + 1 >= quizQuestions.length) {
        setStage('podium');
        return;
      }
      setTurnIndex((prev) => prev + 1);
      setSelectedAnswer(null);
      setRevealed(false);
    };

    return (
      <section className="space-y-4">
        {/* Live Scoreboard */}
        <div
          className={`grid gap-2.5 ${
            teams.length === 2
              ? 'grid-cols-2'
              : teams.length === 3
                ? 'grid-cols-1 min-[420px]:grid-cols-3'
                : 'grid-cols-2 sm:grid-cols-4'
          }`}
        >
          {teams.map((team, idx) => {
            const isTurn = idx === activeTeamIdx;
            return (
              <div
                key={team.name + idx}
                className={`rounded-2xl p-3.5 transition-all ${
                  isTurn
                    ? 'glass-panel ring-2 ring-accent/25 border-accent/40'
                    : 'glass-panel-subtle text-ink-muted opacity-85'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-semibold truncate text-ink">{team.name}</span>
                  {isTurn && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-accent">
                      Dran
                    </span>
                  )}
                </div>
                <strong className="font-display text-2xl font-extrabold text-ink tabular-nums">
                  {team.score} <span className="text-xs font-normal text-ink-subtle">Pkt</span>
                </strong>
              </div>
            );
          })}
        </div>

        {/* Classroom Question Stage */}
        <article className="atelier-card rounded-[22px] p-4 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border/70">
            <div className="flex items-center gap-2 text-xs">
              <span className={`px-2.5 py-1 rounded-lg border font-semibold ${activeTeam.colorClass}`}>
                {activeTeam.name}
              </span>
              <span className="text-ink-muted">
                Runde {roundNumber} von {roundsPerTeam}
              </span>
            </div>

            <span className="text-xs text-ink-subtle font-medium">
              {current.category} · {current.item}
            </span>
          </div>

          {current.question.visual && (
            <MathVisual spec={current.question.visual} large examMode autoActivate3D />
          )}

          <div>
            {current.question.story && (
              <p className="text-sm sm:text-base text-ink leading-relaxed mb-3 max-w-2xl">
                {current.question.story}
              </p>
            )}
            <span className="inline-block max-w-full break-words font-mono text-xl sm:text-3xl font-semibold text-indigo-math bg-indigo-soft rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 leading-snug mb-3">
              {current.question.expression}
            </span>
            <p className="text-sm sm:text-base text-ink-muted">{current.question.prompt}</p>
          </div>

          <div
            className={`grid grid-cols-1 gap-3 ${
              current.question.answers.length === 4 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
            }`}
          >
            {current.question.answers.map((answer, idx) => {
              const isSelected = selectedAnswer === idx;
              const isCorrect = revealed && idx === current.question.correct;
              const isWrong = revealed && isSelected && idx !== current.question.correct;

              let btnStyle =
                'border-border bg-canvas/60 text-ink hover:border-indigo-math/50 hover:bg-indigo-soft/40';
              if (isCorrect) {
                btnStyle = 'border-emerald-ok bg-emerald-soft text-emerald-ok font-bold';
              } else if (isWrong) {
                btnStyle = 'border-coral-err bg-coral-soft text-coral-err font-bold';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={revealed}
                  onClick={() => handleAnswer(idx)}
                  className={`min-h-[60px] rounded-xl border px-4 py-3 text-base font-medium transition-all flex items-center justify-center gap-2 ${btnStyle}`}
                >
                  {isCorrect && <CheckCircle2 className="w-5 h-5 shrink-0" />}
                  {isWrong && <XCircle className="w-5 h-5 shrink-0" />}
                  <span>{answer}</span>
                </button>
              );
            })}
          </div>

          {revealed && (
            <div className="pt-3 border-t border-border/70 flex flex-wrap items-center justify-between gap-4">
              <div className="text-sm text-ink-muted">
                <strong
                  className={
                    selectedAnswer === current.question.correct
                      ? 'text-emerald-ok'
                      : 'text-coral-err'
                  }
                >
                  {selectedAnswer === current.question.correct
                    ? `+10 Punkte für ${activeTeam.name}!`
                    : 'Keine Punkte in dieser Runde.'}
                </strong>{' '}
                <span>{current.question.explain}</span>
              </div>

              <button
                type="button"
                onClick={handleNextTurn}
                className="h-11 px-5 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold inline-flex items-center gap-2 ml-auto shrink-0"
              >
                <span>
                  {turnIndex + 1 >= quizQuestions.length
                    ? 'Endergebnis zeigen'
                    : 'Nächstes Team'}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </article>
      </section>
    );
  }

  // Podium
  const ranked = [...teams].sort((a, b) => b.score - a.score);
  const topScore = ranked[0]?.score ?? 0;
  const winners = ranked.filter((t) => t.score === topScore);

  return (
    <section className="atelier-card rounded-[22px] p-6 sm:p-8 text-center space-y-6">
      <span className="w-12 h-12 rounded-2xl bg-accent-soft text-accent grid place-items-center mx-auto">
        <Trophy className="w-6 h-6" aria-hidden="true" />
      </span>

      <div>
        <span className="text-[11px] font-semibold tracking-wider text-accent uppercase block mb-1">
          Endergebnis Teamquiz
        </span>
        <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-ink">
          {winners.length > 1
            ? `Unentschieden: ${winners.map((w) => w.name).join(' & ')}`
            : `${winners[0]?.name} gewinnt!`}
        </h2>
      </div>

      <div className="max-w-md mx-auto space-y-2.5 text-left">
        {ranked.map((team, idx) => (
          <div
            key={team.name + idx}
            className="bg-canvas border border-border rounded-xl px-4 py-3 flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <span className="font-mono tabular-nums text-sm font-bold text-ink-subtle">
                #{idx + 1}
              </span>
              <span className="font-display font-bold text-sm text-ink">{team.name}</span>
            </div>
            <strong className="font-mono tabular-nums text-base font-bold text-indigo-math">
              {team.score} Punkte
            </strong>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setStage('setup')}
        className="h-10 px-5 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold inline-flex items-center gap-2"
      >
        <RotateCcw className="w-4 h-4" aria-hidden="true" />
        <span>Neues Teamquiz</span>
      </button>
    </section>
  );
}
