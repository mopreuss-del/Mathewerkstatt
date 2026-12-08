import {useState} from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ClipboardCheck,
  Clock,
  GraduationCap,
  Mail,
  Megaphone,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import {catalog, questionCount, slug} from '../data/catalog';
import {
  GRADE_LEVELS,
  formatGradeLabel,
  formatGradeShort,
  getRecommendedTopicForGrade,
  isTopicInGradeScope,
  normalizeGradeLevel,
  type EffectiveGradeInfo,
  type GradeFilterMode,
} from '../data/gradeLevels';
import {useAuth} from '../context/AuthContext';
import {GlassSegmentedControl} from './GlassSegmentedControl';
import type {CategoryTint, ClassInvite, Classroom} from '../types/math';

interface DashboardViewProps {
  searchQuery: string;
  effectiveGradeInfo?: EffectiveGradeInfo;
  gradeFilterMode?: GradeFilterMode;
  onChangeGradeFilterMode?: (mode: GradeFilterMode) => void;
  onSelectTopic: (category: string, item: string) => void;
  onStartTeamQuiz: () => void;
  onStartMistakeReview: () => void;
  onFocusSearch: () => void;
  onOpenAuth: (mode: 'login' | 'register' | 'profile') => void;
  showGuestNotice: boolean;
  onDismissGuestNotice: () => void;
  pendingInvites?: ClassInvite[];
  studentClasses?: Classroom[];
  openTestsCount?: number;
  onAcceptInvite?: (invite: ClassInvite) => Promise<void>;
  onDeclineInvite?: (invite: ClassInvite) => Promise<void>;
  onOpenClasses?: () => void;
}

const TINT_STYLES: Record<CategoryTint, {badge: string; bar: string}> = {
  indigo: {badge: 'bg-indigo-soft text-indigo-math', bar: 'bg-indigo-math'},
  emerald: {badge: 'bg-emerald-soft text-emerald-ok', bar: 'bg-emerald-ok'},
  terracotta: {badge: 'bg-accent-soft text-accent', bar: 'bg-accent'},
  slate: {badge: 'bg-surface-muted text-ink', bar: 'bg-ink'},
};

type DashboardTab = 'all' | 'bookmarked' | 'mistakes';

export function DashboardView({
  searchQuery,
  effectiveGradeInfo,
  gradeFilterMode = 'upTo',
  onChangeGradeFilterMode,
  onSelectTopic,
  onStartTeamQuiz,
  onStartMistakeReview,
  onFocusSearch,
  onOpenAuth,
  showGuestNotice,
  onDismissGuestNotice,
  pendingInvites = [],
  studentClasses = [],
  openTestsCount = 0,
  onAcceptInvite,
  onDeclineInvite,
  onOpenClasses,
}: DashboardViewProps) {
  const {user, isAuthenticated, progress, setGuestGradeLevel, platformSettings} = useAuth();
  const [activeTab, setActiveTab] = useState<DashboardTab>('all');
  const [busyInviteId, setBusyInviteId] = useState<string | null>(null);
  const query = searchQuery.trim().toLocaleLowerCase('de');
  const classNotices = studentClasses.filter((c) => c.notice.trim().length > 0);
  const activeGrade = effectiveGradeInfo?.grade ?? null;

  const recommended = getRecommendedTopicForGrade(activeGrade);
  const lastTopicFitsGrade =
    progress.lastTopic &&
    (activeGrade === null ||
      gradeFilterMode === 'all' ||
      isTopicInGradeScope(progress.lastTopic.category, progress.lastTopic.item, activeGrade, 'upTo'));
  const usingLastTopic = Boolean(lastTopicFitsGrade && progress.lastTopic);
  const continueCategory = usingLastTopic
    ? progress.lastTopic!.category
    : recommended.category;
  const continueItem = usingLastTopic ? progress.lastTopic!.item : recommended.item;
  const continueTotal = questionCount(continueCategory, continueItem);
  const continueDone = Math.min(
    continueTotal,
    progress.topicProgress[slug(continueItem)] ?? 0,
  );
  const continuePct = Math.round((continueDone / Math.max(1, continueTotal)) * 100);

  const visibleGroups = catalog
    .map((group) => {
      if (query) {
        const matchingItems = group.items.filter((item) =>
          `${group.name} ${item}`.toLocaleLowerCase('de').includes(query),
        );
        const groupMatches = group.name.toLocaleLowerCase('de').includes(query);
        if (!matchingItems.length && !groupMatches) return null;
        return {
          ...group,
          itemsToShow: matchingItems.length ? matchingItems : group.items,
        };
      }
      const scopedItems = group.items.filter((item) =>
        isTopicInGradeScope(group.name, item, activeGrade, gradeFilterMode),
      );
      if (scopedItems.length === 0) return null;
      return {
        ...group,
        itemsToShow: scopedItems,
      };
    })
    .filter((entry): entry is (typeof catalog)[number] & {itemsToShow: string[]} => entry !== null);

  const bookmarkedTopics = catalog.flatMap((group) =>
    group.items
      .filter((item) => progress.bookmarks.includes(slug(item)))
      .map((item) => ({category: group.name, item, tint: group.tint})),
  );

  const estimatedMinutes = Math.max(0, Math.round(progress.solved * 1.3));

  return (
    <div className="space-y-7">
      {/* Editorial Welcome Header */}
      <section className="flex items-center justify-between gap-6 pt-1">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-ink-subtle mb-2">
            <span className="truncate">
              {isAuthenticated && user ? `Hallo, ${user.displayName}` : 'Dein Lernraum'}
            </span>
            <span aria-hidden="true">›</span>
            <span className="font-medium text-ink-muted shrink-0">Mathematik</span>
          </div>
          <h1 className="font-display font-extrabold text-[26px] sm:text-[34px] leading-[1.12] tracking-tight text-ink mb-2">
            Mathe, Schritt für Schritt.
          </h1>
          <p className="text-sm text-ink-muted max-w-lg leading-relaxed">
            Such dir ein Thema aus, starte ein Klassen-Teamquiz oder wiederhole gezielt schwierige Aufgaben.
          </p>
        </div>

        <div
          aria-hidden="true"
          className="hidden sm:flex items-center gap-2 select-none px-5 py-3.5 rounded-2xl glass-panel -rotate-2 shrink-0"
        >
          <span className="font-mono text-2xl font-semibold text-indigo-math">⅓</span>
          <span className="font-mono text-xl text-ink-subtle">+</span>
          <span className="font-mono text-2xl font-semibold text-accent">½</span>
        </div>
      </section>

      {/* Admin Platform Announcement Banner */}
      {platformSettings.announcement.enabled &&
        (platformSettings.announcement.title || platformSettings.announcement.message) && (
          <div
            className={`rounded-2xl border px-4 py-3.5 flex items-start gap-3 ${
              platformSettings.announcement.tone === 'important'
                ? 'bg-accent-soft border-accent/25 text-ink'
                : platformSettings.announcement.tone === 'hint'
                  ? 'bg-amber-soft border-amber-200 text-ink'
                  : 'bg-indigo-soft border-indigo-math/20 text-ink'
            }`}
          >
            <Megaphone
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                platformSettings.announcement.tone === 'important'
                  ? 'text-accent'
                  : platformSettings.announcement.tone === 'hint'
                    ? 'text-amber-hint'
                    : 'text-indigo-math'
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0 text-xs leading-relaxed">
              {platformSettings.announcement.title && (
                <strong className="block font-display font-bold text-ink mb-0.5">
                  {platformSettings.announcement.title}
                </strong>
              )}
              {platformSettings.announcement.message && (
                <p className="text-ink-muted">{platformSettings.announcement.message}</p>
              )}
            </div>
          </div>
        )}

      {/* Pending class invitations */}
      {isAuthenticated && pendingInvites.length > 0 && (
        <div className="rounded-2xl border border-accent/25 bg-accent-soft/70 px-4 py-3.5 space-y-2.5">
          {pendingInvites.map((inv) => {
            const busy = busyInviteId === inv.id;
            return (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <Mail className="w-4 h-4 text-accent shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="text-ink">
                    <strong className="font-semibold">Klasseneinladung:</strong> {inv.teacherName}{' '}
                    hat dich in <strong className="font-semibold">{inv.className}</strong>{' '}
                    eingeladen.
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {onAcceptInvite && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusyInviteId(inv.id);
                        await onAcceptInvite(inv);
                        setBusyInviteId(null);
                      }}
                      className="h-8 px-3 rounded-lg bg-ink text-white hover:bg-ink/90 disabled:opacity-60 font-semibold whitespace-nowrap"
                    >
                      {busy ? '…' : 'Annehmen'}
                    </button>
                  )}
                  {onDeclineInvite && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusyInviteId(inv.id);
                        await onDeclineInvite(inv);
                        setBusyInviteId(null);
                      }}
                      className="h-8 px-2.5 rounded-lg border border-border bg-white hover:bg-surface-muted disabled:opacity-60 font-medium text-ink-muted whitespace-nowrap"
                    >
                      Ablehnen
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Open class tests notice */}
      {isAuthenticated && openTestsCount > 0 && onOpenClasses && (
        <div className="rounded-2xl border border-indigo-math/25 bg-indigo-soft/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-ink min-w-0">
            <ClipboardCheck
              className="w-4 h-4 text-indigo-math shrink-0"
              aria-hidden="true"
            />
            <span>
              <strong className="font-semibold">
                {openTestsCount}{' '}
                {openTestsCount === 1
                  ? 'offener Klassentest wartet'
                  : 'offene Klassentests warten'}
              </strong>{' '}
              in deinen Klassen auf dich.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenClasses}
            className="text-xs font-semibold text-indigo-math hover:opacity-80 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>Zu meinen Tests</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Class notices from teachers */}
      {isAuthenticated && classNotices.length > 0 && (
        <div className="space-y-2">
          {classNotices.slice(0, 2).map((cls) => (
            <div
              key={cls.id}
              className="atelier-card rounded-2xl px-4 py-3 flex items-start gap-2.5 text-xs"
            >
              <Megaphone
                className="w-4 h-4 text-indigo-math shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <strong className="font-semibold text-ink">{cls.name}:</strong>{' '}
                <span className="text-ink-muted">{cls.notice}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Calm profile prompt for guest learners */}
      {!isAuthenticated && showGuestNotice && platformSettings.showGuestNotice && (
        <div className="glass-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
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

      {/* Primary Focal Anchor: Dynamic Continue Learning */}
      <article className="relative overflow-hidden rounded-[22px] sm:rounded-[24px] glass-hero p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 sm:pb-8">
          <div className="relative z-10 min-w-0 max-w-md">
            <span className="text-[11px] font-semibold tracking-wider text-indigo-math uppercase block mb-2">
              {usingLastTopic
                ? `Zuletzt geübt · ${continueCategory}`
                : activeGrade
                  ? `Empfohlen für ${formatGradeLabel(activeGrade)} · ${continueCategory}`
                  : `Empfohlen · ${continueCategory}`}
            </span>
            <h2 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight text-ink mb-1.5">
              {continueItem}
            </h2>
            <p className="text-sm text-ink-muted mb-5">
              {continueCategory} · {continueTotal} Aufgaben
            </p>
            <div className="flex flex-col min-[420px]:flex-row min-[420px]:flex-wrap items-stretch min-[420px]:items-center gap-2.5">
              <button
                type="button"
                onClick={() => onSelectTopic(continueCategory, continueItem)}
                className="inline-flex items-center justify-center gap-2.5 min-h-[42px] sm:min-h-0 bg-ink text-white hover:bg-ink/90 active:scale-[0.985] transition-all duration-150 hover:-translate-y-0.5 rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap shadow-sm cursor-pointer"
              >
                <span>{usingLastTopic ? 'Weiter üben' : 'Jetzt starten'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onStartTeamQuiz}
                className="inline-flex items-center justify-center gap-2 min-h-[42px] sm:min-h-0 glass-control text-ink rounded-xl px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <Trophy className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                <span>Teamquiz (Klasse)</span>
              </button>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="hidden sm:flex items-center gap-2.5 pr-2 rotate-3 select-none"
          >
            <div className="w-14 h-22 rounded-xl atelier-card flex flex-col items-center justify-center font-mono font-semibold text-xl text-ink -rotate-6">
              <span>3</span>
              <span className="w-6 h-0.5 bg-accent my-1 rounded-full" />
              <span>4</span>
            </div>
            <span className="font-mono text-lg text-ink-muted">+</span>
            <div className="w-12 h-18 rounded-xl atelier-card flex flex-col items-center justify-center font-mono font-semibold text-lg text-indigo-math rotate-6">
              <span>1</span>
              <span className="w-5 h-0.5 bg-indigo-math/50 my-1 rounded-full" />
              <span>8</span>
            </div>
            <div className="ml-1 rounded-xl glass-nav-accent px-3 py-1.5 font-mono font-bold text-base text-accent -rotate-6">
              = ⅞
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-ink-muted font-medium">Fortschritt im Thema</span>
            <strong className="font-mono tabular-nums text-ink font-semibold">
              {continueDone} von {continueTotal}
            </strong>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#D8E0EE] overflow-hidden">
            <div
              className="h-full bg-indigo-math rounded-full transition-all duration-300"
              style={{width: `${continuePct}%`}}
            />
          </div>
        </div>
      </article>

      {/* 3 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <article className="atelier-card rounded-2xl p-4 flex items-center gap-3.5">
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

        <article className="atelier-card rounded-2xl p-4 flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-emerald-soft text-emerald-ok grid place-items-center shrink-0">
            <Check className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <strong className="block font-display text-lg font-extrabold text-ink tabular-nums leading-tight">
              {progress.solved}
            </strong>
            <span className="block text-xs font-medium text-ink-muted">Aufgaben gelöst</span>
            <span className="block text-[11px] text-ink-subtle mt-0.5">
              {progress.solved === 0 ? 'Bereit zum Starten' : 'Weiter so!'}
            </span>
          </div>
        </article>

        <article className="atelier-card rounded-2xl p-4 flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-accent-soft text-accent grid place-items-center shrink-0">
            <Clock className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <strong className="block font-display text-lg font-extrabold text-ink tabular-nums leading-tight">
              {estimatedMinutes} min
            </strong>
            <span className="block text-xs font-medium text-ink-muted">Geschätzte Übungszeit</span>
            <span className="block text-[11px] text-ink-subtle mt-0.5">Aktiver Lernstand</span>
          </div>
        </article>
      </div>

      {/* Subject Grid with Interactive Filter Tabs */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
          <div>
            <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase block mb-1">
              Finde dein Thema
            </span>
            <h2 className="font-display font-bold text-xl tracking-tight text-ink">
              Was möchtest du üben?
            </h2>
          </div>

          <div className="w-full sm:w-auto min-w-0 flex flex-wrap items-center justify-between sm:justify-end gap-2">
            <GlassSegmentedControl<DashboardTab>
              ariaLabel="Themenfilter"
              value={activeTab}
              onChange={setActiveTab}
              options={[
                {value: 'all', label: 'Alle Themen'},
                {
                  value: 'bookmarked',
                  label: 'Gemerkt',
                  icon: <Star className="w-3.5 h-3.5 text-accent" aria-hidden="true" />,
                  badge: bookmarkedTopics.length,
                },
                {
                  value: 'mistakes',
                  label: 'Fehler',
                  icon: <RotateCcw className="w-3.5 h-3.5 text-indigo-math" aria-hidden="true" />,
                  badge: progress.mistakeLog.length,
                },
              ]}
            />

            <button
              type="button"
              onClick={onFocusSearch}
              className="text-xs font-semibold text-accent hover:text-accent-hover transition-colors inline-flex items-center gap-1 whitespace-nowrap px-2 py-1 shrink-0"
            >
              <span>Suche</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {activeTab === 'all' && !query && (
          <div className="mb-4 rounded-2xl border border-border bg-white/75 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <GraduationCap className="w-4 h-4 text-emerald-ok shrink-0" aria-hidden="true" />
              {activeGrade ? (
                <span className="text-ink">
                  <strong className="font-semibold">{formatGradeLabel(activeGrade)}</strong>
                  {effectiveGradeInfo?.source === 'class' && effectiveGradeInfo.sourceClassName ? (
                    <span className="text-ink-muted">
                      {' '}
                      · aus {effectiveGradeInfo.sourceClassName}
                    </span>
                  ) : (
                    <span className="text-ink-muted"> · eigene Einstellung</span>
                  )}
                </span>
              ) : (
                <span className="text-ink-muted">
                  Kein Jahrgang gewählt — alle Themen (Kl. 5–10) werden angezeigt.
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeGrade && onChangeGradeFilterMode && (
                <GlassSegmentedControl<GradeFilterMode>
                  ariaLabel="Jahrgangsfilter"
                  size="xs"
                  tone="light"
                  value={gradeFilterMode}
                  onChange={onChangeGradeFilterMode}
                  options={[
                    {value: 'upTo', label: `Bis ${formatGradeShort(activeGrade)}`},
                    {value: 'exact', label: `Nur ${formatGradeShort(activeGrade)}`},
                    {value: 'all', label: 'Alle'},
                  ]}
                />
              )}

              {isAuthenticated ? (
                effectiveGradeInfo?.source !== 'class' && (
                  <button
                    type="button"
                    onClick={() => onOpenAuth('profile')}
                    className="h-7 px-2.5 rounded-lg border border-border bg-canvas hover:bg-white text-[11px] font-semibold text-ink-muted hover:text-ink transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {activeGrade ? 'Ändern' : 'Klassenstufe wählen'}
                  </button>
                )
              ) : (
                <select
                  aria-label="Klassenstufe wählen"
                  value={activeGrade ?? ''}
                  onChange={(e) => setGuestGradeLevel(normalizeGradeLevel(e.target.value))}
                  className="h-7 rounded-lg border border-border bg-canvas hover:bg-white px-2 text-[11px] font-semibold text-ink focus:outline-none focus:border-accent transition-colors"
                >
                  <option value="">Klassenstufe …</option>
                  {GRADE_LEVELS.map((g) => (
                    <option key={g} value={g}>
                      Klasse {g}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        )}

        {activeTab === 'all' &&
          (visibleGroups.length > 0 ? (
            <div className="grid grid-cols-1 min-[480px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-2 gap-3">
              {visibleGroups.map((group) => {
                const style = TINT_STYLES[group.tint];
                const savedItemsProgress = group.itemsToShow.reduce(
                  (acc, item) => acc + (progress.topicProgress[slug(item)] || 0),
                  0,
                );
                const totalItemsQuestions = group.itemsToShow.reduce(
                  (acc, item) => acc + questionCount(group.name, item),
                  0,
                );
                const displayPct = Math.min(
                  100,
                  Math.round((savedItemsProgress / Math.max(1, totalItemsQuestions)) * 100),
                );
                const isPartial =
                  !query && activeGrade !== null && group.itemsToShow.length < group.items.length;

                return (
                  <button
                    key={group.name}
                    type="button"
                    onClick={() => onSelectTopic(group.name, group.itemsToShow[0])}
                    className="group atelier-card-interactive rounded-2xl p-4 text-left flex flex-col min-h-[120px] hover:-translate-y-0.5 cursor-pointer"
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
                      <span className="tabular-nums">
                        {group.itemsToShow.length}
                        {isPartial ? `/${group.items.length}` : ''}
                      </span>{' '}
                      {group.itemsToShow.length === 1 && !isPartial ? 'Thema' : 'Themen'} ·{' '}
                      {displayPct > 0 ? `${displayPct}% geübt` : 'entdecken'}
                    </p>

                    <div className="mt-auto h-1 w-full rounded-full bg-surface-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${style.bar}`}
                        style={{
                          width: `${Math.max(displayPct, 6)}%`,
                          opacity: displayPct > 0 ? 1 : 0.25,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : query ? (
            <div className="atelier-card rounded-2xl p-10 text-center">
              <p className="text-sm text-ink-muted mb-2">
                Kein Thema für „{searchQuery}“ gefunden.
              </p>
              <p className="text-xs text-ink-subtle">
                Versuch es mit einem anderen Suchbegriff wie „Bruch“, „Pythagoras“ oder „Prozent“.
              </p>
            </div>
          ) : (
            <div className="atelier-card rounded-2xl p-8 text-center space-y-3">
              <p className="text-sm text-ink-muted">
                Für diese Jahrgangs-Auswahl gibt es keine einzelnen neuen Themen.
              </p>
              {onChangeGradeFilterMode && activeGrade && (
                <button
                  type="button"
                  onClick={() => onChangeGradeFilterMode('upTo')}
                  className="h-9 px-3.5 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Alle Themen bis {formatGradeLabel(activeGrade)} anzeigen
                </button>
              )}
            </div>
          ))}

        {activeTab === 'bookmarked' &&
          (bookmarkedTopics.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-2 gap-3">
              {bookmarkedTopics.map((entry) => {
                const style = TINT_STYLES[entry.tint];
                return (
                  <button
                    key={`${entry.category}-${entry.item}`}
                    type="button"
                    onClick={() => onSelectTopic(entry.category, entry.item)}
                    className="group atelier-card-interactive rounded-2xl p-4 text-left flex items-center justify-between gap-3 hover:-translate-y-0.5 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase block mb-1">
                        {entry.category}
                      </span>
                      <strong className="block font-display font-bold text-sm text-ink truncate">
                        {entry.item}
                      </strong>
                    </div>
                    <span className={`w-9 h-9 rounded-xl grid place-items-center shrink-0 ${style.badge}`}>
                      <Star className="w-4 h-4 fill-current" aria-hidden="true" />
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="atelier-card rounded-2xl p-8 text-center space-y-2">
              <Star className="w-6 h-6 text-accent mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-ink">Noch keine Themen gemerkt</p>
              <p className="text-xs text-ink-muted">
                Tippe in einer Lerneinheit oben rechts auf den Stern, um wichtige Themen hier abzulegen.
              </p>
            </div>
          ))}

        {activeTab === 'mistakes' &&
          (progress.mistakeLog.length > 0 ? (
            <div className="atelier-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-display font-bold text-base text-ink">
                    {progress.mistakeLog.length}{' '}
                    {progress.mistakeLog.length === 1 ? 'Aufgabe wartet' : 'Aufgaben warten'} auf
                    dich
                  </h3>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Sobald du eine Aufgabe richtig löst, verschwindet sie automatisch aus dieser Liste.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onStartMistakeReview}
                  className="h-10 px-4 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <span>Fehlerrunde starten</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {progress.mistakeLog.slice(0, 6).map((m) => (
                  <div
                    key={`${m.category}-${m.item}-${m.questionIndex}`}
                    className="bg-canvas border border-border rounded-xl px-3.5 py-2.5 text-xs flex items-center justify-between gap-2"
                  >
                    <span className="truncate font-medium text-ink">
                      {m.category} · {m.item}
                    </span>
                    <span className="font-mono tabular-nums text-ink-subtle shrink-0">
                      Nr. {m.questionIndex + 1}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="atelier-card rounded-2xl p-8 text-center space-y-2">
              <Check className="w-6 h-6 text-emerald-ok mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-ink">Alles fehlerfrei!</p>
              <p className="text-xs text-ink-muted">
                Aktuell gibt es keine falsch gelösten Aufgaben zum Wiederholen.
              </p>
            </div>
          ))}
      </section>
    </div>
  );
}
