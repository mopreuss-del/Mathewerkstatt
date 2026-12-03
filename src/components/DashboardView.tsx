import {ArrowRight, ArrowUpRight, Check, Clock, Sparkles, UserCheck, X} from 'lucide-react';
import {catalog, questionCount, slug} from '../data/catalog';
import {useAuth} from '../context/AuthContext';
import type {CategoryTint} from '../types/math';

interface DashboardViewProps {
  searchQuery: string;
  onSelectTopic: (category: string, item: string) => void;
  onFocusSearch: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  showGuestNotice: boolean;
  onDismissGuestNotice: () => void;
}

const TINT_STYLES: Record<CategoryTint, {badge: string; bar: string}> = {
  indigo: {badge: 'bg-indigo-soft text-indigo-math', bar: 'bg-indigo-math'},
  emerald: {badge: 'bg-emerald-soft text-emerald-ok', bar: 'bg-emerald-ok'},
  terracotta: {badge: 'bg-accent-soft text-accent', bar: 'bg-accent'},
  slate: {badge: 'bg-surface-muted text-ink', bar: 'bg-ink'},
};

export function DashboardView({
  searchQuery,
  onSelectTopic,
  onFocusSearch,
  onOpenAuth,
  showGuestNotice,
  onDismissGuestNotice,
}: DashboardViewProps) {
  const {user, isAuthenticated, progress} = useAuth();
  const query = searchQuery.trim().toLocaleLowerCase('de');

  const visibleGroups = catalog.filter(
    (group) =>
      !query ||
      `${group.name} ${group.items.join(' ')}`.toLocaleLowerCase('de').includes(query),
  );

  const bruchregelnTotal = questionCount('Bruch', 'Bruchregeln');
  const bruchregelnDone = Math.min(
    bruchregelnTotal,
    progress.topicProgress[slug('Bruchregeln')] ?? 2,
  );
  const bruchregelnPct = Math.round((bruchregelnDone / bruchregelnTotal) * 100);
  const estimatedMinutes = Math.max(8, Math.round(progress.solved * 1.3));

  return (
    <div className="space-y-7">
      {/* Editorial Welcome Header */}
      <section className="flex items-center justify-between gap-6 pt-1">
        <div>
          <div className="flex items-center gap-2 text-xs text-ink-subtle mb-2.5">
            <span>{isAuthenticated && user ? `Hallo, ${user.displayName}` : 'Dein Lernraum'}</span>
            <span aria-hidden="true">›</span>
            <span className="font-medium text-ink-muted">Mathematik</span>
          </div>
          <h1 className="font-display font-extrabold text-3xl sm:text-[34px] leading-[1.12] tracking-tight text-ink mb-2">
            Mathe, Schritt für Schritt.
          </h1>
          <p className="text-sm text-ink-muted max-w-lg leading-relaxed">
            Such dir ein Thema aus und finde deinen nächsten Aha-Moment.
          </p>
        </div>

        {/* Subtle geometric editorial motif */}
        <div
          aria-hidden="true"
          className="hidden sm:flex items-center gap-2 select-none px-5 py-4 rounded-2xl border border-dashed border-border-strong/80 bg-white/60 -rotate-3 shrink-0"
        >
          <span className="font-mono text-2xl font-semibold text-indigo-math">⅓</span>
          <span className="font-mono text-xl text-ink-subtle">+</span>
          <span className="font-mono text-2xl font-semibold text-accent">½</span>
        </div>
      </section>

      {/* Calm profile prompt for guest learners */}
      {!isAuthenticated && showGuestNotice && (
        <div className="bg-white border border-border rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-ink-muted min-w-0">
            <UserCheck className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
            <span>
              Du übst gerade im Gastmodus. Erstelle ein Profil, um deinen Lernstand sicher zu speichern.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="text-xs font-semibold text-accent hover:text-accent-hover transition-colors whitespace-nowrap px-2 py-1"
            >
              Profil erstellen →
            </button>
            <button
              type="button"
              onClick={onDismissGuestNotice}
              aria-label="Hinweis schließen"
              className="w-7 h-7 rounded-lg grid place-items-center text-ink-subtle hover:bg-surface-muted transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Primary Focal Anchor: Continue Learning */}
      <article className="relative overflow-hidden rounded-2xl bg-[#EFF3FA] border border-[#DCE3F0] p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-8">
          <div className="relative z-10 max-w-md">
            <span className="text-[11px] font-semibold tracking-wider text-indigo-math uppercase block mb-2.5">
              Weiterlernen · Bruch
            </span>
            <h2 className="font-display font-extrabold text-2xl tracking-tight text-ink mb-1.5">
              Brüche verstehen
            </h2>
            <p className="text-sm text-ink-muted mb-5">
              Bruchregeln · {bruchregelnTotal} kurze Aufgaben
            </p>
            <button
              type="button"
              onClick={() => onSelectTopic('Bruch', 'Bruchregeln')}
              className="inline-flex items-center gap-3 bg-ink text-white hover:bg-ink/90 transition-all duration-150 hover:-translate-y-0.5 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap"
            >
              <span>Weiter üben</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Editorial fraction cards visual */}
          <div
            aria-hidden="true"
            className="hidden sm:flex items-center gap-2.5 pr-2 rotate-3 select-none"
          >
            <div className="w-14 h-22 rounded-xl bg-white border border-border/80 shadow-sm flex flex-col items-center justify-center font-mono font-semibold text-xl text-ink -rotate-6">
              <span>3</span>
              <span className="w-6 h-0.5 bg-accent my-1 rounded-full" />
              <span>4</span>
            </div>
            <span className="font-mono text-lg text-ink-muted">+</span>
            <div className="w-12 h-18 rounded-xl bg-white border border-border/80 shadow-sm flex flex-col items-center justify-center font-mono font-semibold text-lg text-indigo-math rotate-6">
              <span>1</span>
              <span className="w-5 h-0.5 bg-indigo-math/50 my-1 rounded-full" />
              <span>8</span>
            </div>
            <div className="ml-1 rounded-xl bg-accent-soft border border-accent/20 px-3 py-1.5 font-mono font-bold text-base text-accent -rotate-6">
              = ⅞
            </div>
          </div>
        </div>

        {/* Bottom progress track */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-ink-muted font-medium">Dein Fortschritt</span>
            <strong className="font-mono tabular-nums text-ink font-semibold">
              {bruchregelnDone} von {bruchregelnTotal}
            </strong>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#D8E0EE] overflow-hidden">
            <div
              className="h-full bg-indigo-math rounded-full transition-all duration-300"
              style={{width: `${bruchregelnPct}%`}}
            />
          </div>
        </div>
      </article>

      {/* 3 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <article className="bg-white border border-border rounded-2xl p-4 flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-indigo-soft text-indigo-math grid place-items-center shrink-0">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <strong className="block font-display text-lg font-extrabold text-ink tabular-nums leading-tight">
              {progress.points}
            </strong>
            <span className="block text-xs font-medium text-ink-muted">Lernpunkte</span>
            <span className="block text-[11px] text-ink-subtle mt-0.5">
              +6 je richtiger Aufgabe
            </span>
          </div>
        </article>

        <article className="bg-white border border-border rounded-2xl p-4 flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-emerald-soft text-emerald-ok grid place-items-center shrink-0">
            <Check className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <strong className="block font-display text-lg font-extrabold text-ink tabular-nums leading-tight">
              {progress.solved}
            </strong>
            <span className="block text-xs font-medium text-ink-muted">Aufgaben gelöst</span>
            <span className="block text-[11px] text-ink-subtle mt-0.5">Du bist dran!</span>
          </div>
        </article>

        <article className="bg-white border border-border rounded-2xl p-4 flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-accent-soft text-accent grid place-items-center shrink-0">
            <Clock className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <strong className="block font-display text-lg font-extrabold text-ink tabular-nums leading-tight">
              {estimatedMinutes} min
            </strong>
            <span className="block text-xs font-medium text-ink-muted">
              Lernzeit diese Woche
            </span>
            <span className="block text-[11px] text-ink-subtle mt-0.5">
              Kontinuierlich dabei
            </span>
          </div>
        </article>
      </div>

      {/* Subject Grid */}
      <section>
        <div className="flex items-end justify-between gap-4 mb-4">
          <div>
            <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase block mb-1">
              Finde dein Thema
            </span>
            <h2 className="font-display font-bold text-xl tracking-tight text-ink">
              Was möchtest du üben?
            </h2>
          </div>
          <button
            type="button"
            onClick={onFocusSearch}
            className="text-xs font-semibold text-accent hover:text-accent-hover transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>Themen durchsuchen</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {visibleGroups.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {visibleGroups.map((group) => {
              const style = TINT_STYLES[group.tint];
              const savedItemsProgress = group.items.reduce(
                (acc, item) => acc + (progress.topicProgress[slug(item)] || 0),
                0,
              );
              const displayPct = Math.min(
                100,
                group.baseProgress + savedItemsProgress * 3,
              );

              return (
                <button
                  key={group.name}
                  type="button"
                  onClick={() => onSelectTopic(group.name, group.items[0])}
                  className="group bg-white border border-border hover:border-border-strong rounded-2xl p-4 text-left flex flex-col min-h-[120px] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(30,41,59,0.06)]"
                >
                  <div className="flex items-center justify-between w-full mb-3">
                    <span
                      className={`w-9 h-9 rounded-xl grid place-items-center font-mono font-bold text-sm ${style.badge}`}
                    >
                      {group.icon}
                    </span>
                    <ArrowUpRight
                      className="w-4 h-4 text-ink-subtle group-hover:text-ink transition-colors"
                      aria-hidden="true"
                    />
                  </div>

                  <h3 className="font-display font-bold text-sm text-ink mb-1">
                    {group.name}
                  </h3>
                  <p className="text-xs text-ink-muted mb-4">
                    <span className="tabular-nums">{group.items.length}</span>{' '}
                    {group.items.length === 1 ? 'Thema' : 'Themen'} ·{' '}
                    {displayPct > 0 ? 'weiterlernen' : 'entdecken'}
                  </p>

                  <div className="mt-auto h-1 w-full rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${style.bar}`}
                      style={{width: `${Math.max(displayPct, 6)}%`, opacity: displayPct > 0 ? 1 : 0.25}}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="bg-white border border-border rounded-2xl p-10 text-center">
            <p className="text-sm text-ink-muted mb-2">
              Kein Thema für „{searchQuery}“ gefunden.
            </p>
            <p className="text-xs text-ink-subtle">
              Versuch es mit einem anderen Suchbegriff wie „Bruch“, „Pythagoras“ oder „Prozent“.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
