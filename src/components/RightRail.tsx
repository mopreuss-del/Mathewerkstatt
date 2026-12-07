import {useState} from 'react';
import {Box, Check, Calculator, Sigma, ArrowUpRight, Minus, Plus, Pause} from 'lucide-react';
import {useAuth} from '../context/AuthContext';

interface RightRailProps {
  onOpenExplorer: () => void;
  onOpenFormulas: () => void;
  onOpenCalculator: () => void;
  onGoalUpdated: (goal: number) => void;
}

export function RightRail({
  onOpenExplorer,
  onOpenFormulas,
  onOpenCalculator,
  onGoalUpdated,
}: RightRailProps) {
  const {progress, streakStatus, setWeeklyGoal} = useAuth();
  const [editingGoal, setEditingGoal] = useState(false);

  const completedUnits = Math.min(progress.weeklyGoal, Math.floor(progress.solved / 6));
  const ratio = Math.min(1, completedUnits / Math.max(1, progress.weeklyGoal));
  const circumference = 2 * Math.PI * 42;
  const dashOffset = circumference * (1 - ratio);
  const remaining = Math.max(0, progress.weeklyGoal - completedUnits);

  const handleAdjustGoal = async (delta: number) => {
    const nextGoal = Math.min(20, Math.max(1, progress.weeklyGoal + delta));
    await setWeeklyGoal(nextGoal);
    onGoalUpdated(nextGoal);
  };

  return (
    <aside aria-label="Lernstand und Werkzeuge" className="space-y-4">
      <div className="flex items-center justify-between px-1">
        <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase">
          Dein Überblick
        </span>
      </div>

      {/* Real current week activity card */}
      <article className="bg-white border border-border rounded-2xl p-4">
        <div className="flex items-center justify-between mb-4">
          <strong className="font-display text-sm font-bold text-ink">Diese Woche</strong>
          <span className="text-xs font-mono tabular-nums text-ink-subtle">
            KW {String(streakStatus.weekNumber).padStart(2, '0')}
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 mb-3.5">
          {streakStatus.weekDays.map((day) => {
            const title =
              day.status === 'done'
                ? `${day.dayName}: Aufgabe gelöst`
                : day.status === 'today'
                  ? `${day.dayName} (Heute): Noch offen`
                  : day.status === 'rest'
                    ? `${day.dayName}: Ruhetag geschützt`
                    : day.status === 'missed'
                      ? `${day.dayName}: Kein Training`
                      : `${day.dayName}`;

            return (
              <div key={day.dateKey} className="flex flex-col items-center gap-1.5" title={title}>
                <span
                  className={`text-[10px] ${
                    day.isToday ? 'font-bold text-accent' : 'font-medium text-ink-subtle'
                  }`}
                >
                  {day.shortLabel}
                </span>
                <span
                  className={`w-7 h-7 rounded-lg grid place-items-center text-xs font-semibold ${
                    day.status === 'done'
                      ? `bg-emerald-soft text-emerald-ok border ${
                          day.isToday ? 'border-emerald-ok ring-2 ring-emerald-ok/20' : 'border-emerald-200/70'
                        }`
                      : day.status === 'today'
                        ? 'bg-accent-soft text-accent border border-accent/40'
                        : day.status === 'rest'
                          ? 'bg-surface-muted text-ink-muted border border-border'
                          : 'bg-canvas border border-border text-ink-subtle'
                  }`}
                >
                  {day.status === 'done' ? (
                    <Check className="w-3.5 h-3.5" aria-label={title} />
                  ) : day.status === 'today' ? (
                    <span aria-label={title}>•</span>
                  ) : day.status === 'rest' ? (
                    <Pause className="w-3 h-3" aria-label={title} />
                  ) : (
                    ''
                  )}
                </span>
              </div>
            );
          })}
        </div>

        <p className="text-xs text-ink-muted leading-relaxed">
          {streakStatus.streakDays === 0 ? (
            'Löse heute 1 Aufgabe richtig, um deine Streak zu starten.'
          ) : (
            <>
              <strong className="font-semibold text-ink tabular-nums">
                {streakStatus.streakDays === 1 ? '1 Tag' : `${streakStatus.streakDays} Tage`}
              </strong>{' '}
              {streakStatus.solvedToday
                ? 'in Folge — heute schon erledigt!'
                : 'aktiv — löse heute noch 1 Aufgabe.'}
            </>
          )}
        </p>

        <p className="text-[11px] text-ink-subtle mt-1.5">
          {streakStatus.restDayUsedThisWeek
            ? 'Wochen-Ruhetag dieser Woche bereits genutzt.'
            : '1 Ruhetag pro Woche ohne Streak-Verlust frei.'}
        </p>
      </article>

      {/* Weekly goal meter */}
      <article className="bg-white border border-border rounded-2xl p-4">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase">
            Wochenziel
          </span>
          <span className="font-mono tabular-nums font-semibold text-accent">
            {completedUnits}/{progress.weeklyGoal}
          </span>
        </div>

        <div className="relative w-24 h-24 mx-auto my-2 grid place-items-center">
          <svg viewBox="0 0 100 100" className="w-24 h-24 -rotate-90" aria-hidden="true">
            <circle cx="50" cy="50" r="42" fill="none" stroke="#EFECE5" strokeWidth="7" />
            <circle
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke="#15803D"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-all duration-300"
            />
          </svg>
          <div className="absolute flex items-baseline gap-0.5 tabular-nums">
            <strong className="font-display text-2xl font-extrabold text-ink">
              {completedUnits}
            </strong>
            <span className="text-xs text-ink-subtle">/ {progress.weeklyGoal}</span>
          </div>
        </div>

        <p className="text-center text-xs text-ink-muted mb-3">
          {remaining > 0
            ? `Noch ${remaining} ${remaining === 1 ? 'Lerneinheit' : 'Lerneinheiten'} bis zum Ziel.`
            : 'Wochenziel erreicht — stark!'}
        </p>

        {!editingGoal ? (
          <button
            type="button"
            onClick={() => setEditingGoal(true)}
            className="mx-auto block text-xs font-semibold text-accent hover:text-accent-hover transition-colors whitespace-nowrap"
          >
            Ziel anpassen →
          </button>
        ) : (
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleAdjustGoal(-1)}
              aria-label="Wochenziel verringern"
              className="w-8 h-8 rounded-lg border border-border bg-canvas hover:bg-surface-muted grid place-items-center text-ink"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono tabular-nums font-semibold px-2 text-ink">
              {progress.weeklyGoal} / Woche
            </span>
            <button
              type="button"
              onClick={() => void handleAdjustGoal(1)}
              aria-label="Wochenziel erhöhen"
              className="w-8 h-8 rounded-lg border border-border bg-canvas hover:bg-surface-muted grid place-items-center text-ink"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setEditingGoal(false)}
              className="ml-1 text-xs font-semibold text-ink-muted hover:text-ink px-2 py-1"
            >
              Fertig
            </button>
          </div>
        )}
      </article>

      <div className="h-px bg-border my-2" />

      {/* Quick tools */}
      <div className="space-y-2.5">
        <div className="px-1">
          <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase">
            Schnelle Hilfen
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenExplorer}
          className="w-full bg-white border border-border hover:border-border-strong rounded-2xl p-3 flex items-center gap-3 text-left transition-all duration-150 hover:-translate-y-0.5"
        >
          <span className="w-9 h-9 rounded-xl bg-accent-soft text-accent grid place-items-center shrink-0">
            <Box className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <strong className="block text-xs font-display font-bold text-ink">
              3D-Entdecker
            </strong>
            <span className="block text-[11px] text-ink-muted truncate">
              Körper drehen, falten & messen
            </span>
          </span>
          <ArrowUpRight className="w-4 h-4 text-ink-subtle shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenFormulas}
          className="w-full bg-white border border-border hover:border-border-strong rounded-2xl p-3 flex items-center gap-3 text-left transition-all duration-150 hover:-translate-y-0.5"
        >
          <span className="w-9 h-9 rounded-xl bg-indigo-soft text-indigo-math grid place-items-center shrink-0">
            <Sigma className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <strong className="block text-xs font-display font-bold text-ink">
              Formelsammlung
            </strong>
            <span className="block text-[11px] text-ink-muted truncate">
              Wichtige Regeln auf einen Blick
            </span>
          </span>
          <ArrowUpRight className="w-4 h-4 text-ink-subtle shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenCalculator}
          className="w-full bg-white border border-border hover:border-border-strong rounded-2xl p-3 flex items-center gap-3 text-left transition-all duration-150 hover:-translate-y-0.5"
        >
          <span className="w-9 h-9 rounded-xl bg-emerald-soft text-emerald-ok grid place-items-center shrink-0">
            <Calculator className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <strong className="block text-xs font-display font-bold text-ink">
              Rechenzeile
            </strong>
            <span className="block text-[11px] text-ink-muted truncate">
              Rechne schnell etwas nach
            </span>
          </span>
          <ArrowUpRight className="w-4 h-4 text-ink-subtle shrink-0" aria-hidden="true" />
        </button>
      </div>

      {/* Editorial Quote */}
      <article className="bg-surface-muted/80 border border-border rounded-2xl p-4">
        <span className="font-serif text-2xl leading-none text-accent block mb-1" aria-hidden="true">
          “
        </span>
        <p className="font-display text-xs font-semibold leading-relaxed text-ink/85 mb-2">
          Jeder Rechenweg beginnt mit einem ersten Schritt.
        </p>
        <span className="text-[10px] font-semibold tracking-wider text-ink-subtle uppercase">
          Dein Mathe-Moment
        </span>
      </article>
    </aside>
  );
}
