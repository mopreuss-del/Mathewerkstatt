import {useEffect} from 'react';
import {
  Home,
  Box,
  ChevronRight,
  GraduationCap,
  Shield,
  UserCog,
  Users,
  X,
  Star,
} from 'lucide-react';
import {catalog, slug} from '../data/catalog';
import {
  formatGradeShort,
  getTopicGradeLevel,
  isTopicInGradeScope,
  type EffectiveGradeInfo,
  type GradeFilterMode,
} from '../data/gradeLevels';
import {useAuth} from '../context/AuthContext';

interface TopicSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  isDashboard: boolean;
  isExplorerView?: boolean;
  isClassesView?: boolean;
  isTeacherView?: boolean;
  isAdminView?: boolean;
  studentBadgeCount?: number;
  effectiveGradeInfo?: EffectiveGradeInfo;
  gradeFilterMode?: GradeFilterMode;
  onChangeGradeFilterMode?: (mode: GradeFilterMode) => void;
  activeCategory: string;
  activeItem: string;
  searchQuery: string;
  onGoHome: () => void;
  onOpenExplorer?: () => void;
  onOpenClasses?: () => void;
  onOpenTeacher?: () => void;
  onOpenAdmin?: () => void;
  onSelectTopic: (category: string, item: string) => void;
  onOpenAuth: () => void;
}

export function TopicSidebar({
  isOpen,
  onClose,
  isDashboard,
  isExplorerView = false,
  isClassesView = false,
  isTeacherView = false,
  isAdminView = false,
  studentBadgeCount = 0,
  effectiveGradeInfo,
  gradeFilterMode = 'upTo',
  onChangeGradeFilterMode,
  activeCategory,
  activeItem,
  searchQuery,
  onGoHome,
  onOpenExplorer,
  onOpenClasses,
  onOpenTeacher,
  onOpenAdmin,
  onSelectTopic,
  onOpenAuth,
}: TopicSidebarProps) {
  const {isAuthenticated, user, progress} = useAuth();
  const query = searchQuery.trim().toLocaleLowerCase('de');
  const isSpecialView =
    isDashboard || isExplorerView || isClassesView || isTeacherView || isAdminView;
  const activeGrade = effectiveGradeInfo?.grade ?? null;
  const isGradeFiltered = Boolean(activeGrade && gradeFilterMode !== 'all' && !query);

  const visibleCatalog = catalog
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

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          aria-hidden="true"
          className="fixed inset-0 glass-backdrop z-40 lg:hidden"
        />
      )}

      <aside
        aria-label="Mathematikthemen"
        className={`fixed lg:sticky top-0 lg:top-[92px] left-0 bottom-0 lg:bottom-auto z-50 lg:z-10 w-[280px] max-w-[85vw] lg:w-full lg:max-w-none glass-sidebar-surface max-lg:rounded-r-2xl lg:rounded-[22px] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:p-3.5 flex flex-col lg:max-h-[calc(100vh-114px)] transition-transform duration-200 ease-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex items-center justify-between mb-2.5 px-2.5">
          <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase">
            Dein Lernraum
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Themenmenü schließen"
            className="lg:hidden w-9 h-9 rounded-xl grid place-items-center text-ink-muted hover:bg-surface-muted cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onGoHome();
            onClose();
          }}
          className={`w-full rounded-xl px-3 py-2.5 lg:py-2 flex items-center gap-2.5 text-sm font-semibold transition-all duration-150 whitespace-nowrap cursor-pointer ${
            isDashboard
              ? 'glass-nav-accent text-accent'
              : 'text-ink-muted hover:bg-white/65 hover:text-ink'
          }`}
        >
          <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Übersicht</span>
        </button>

        {onOpenExplorer && (
          <button
            type="button"
            onClick={() => {
              onOpenExplorer();
              onClose();
            }}
            className={`mt-1 w-full rounded-xl px-3 py-2.5 lg:py-2 flex items-center gap-2.5 text-sm font-semibold transition-all duration-150 whitespace-nowrap cursor-pointer ${
              isExplorerView
                ? 'glass-nav-indigo text-indigo-math'
                : 'text-ink-muted hover:bg-white/65 hover:text-ink'
            }`}
          >
            <Box className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>3D-Entdecker</span>
          </button>
        )}

        {isAuthenticated && onOpenClasses && (
          <button
            type="button"
            onClick={() => {
              onOpenClasses();
              onClose();
            }}
            className={`mt-1 w-full rounded-xl px-3 py-2.5 lg:py-2 flex items-center justify-between gap-2 text-sm font-semibold transition-all duration-150 whitespace-nowrap cursor-pointer ${
              isClassesView
                ? 'glass-nav-accent text-accent'
                : 'text-ink-muted hover:bg-white/65 hover:text-ink'
            }`}
          >
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Meine Klassen</span>
            </span>
            {studentBadgeCount > 0 && (
              <span className="min-w-5 h-5 px-1.5 rounded-full bg-accent text-white font-mono text-[11px] font-bold tabular-nums grid place-items-center shrink-0">
                {studentBadgeCount}
              </span>
            )}
          </button>
        )}

        {isAuthenticated &&
          (user?.role === 'lehrer' || user?.role === 'admin') &&
          onOpenTeacher && (
            <button
              type="button"
              onClick={() => {
                onOpenTeacher();
                onClose();
              }}
              className={`mt-1 w-full rounded-xl px-3 py-2.5 lg:py-2 flex items-center gap-2.5 text-sm font-semibold transition-all duration-150 whitespace-nowrap cursor-pointer ${
                isTeacherView
                  ? 'glass-nav-indigo text-indigo-math'
                  : 'text-ink-muted hover:bg-white/65 hover:text-ink'
              }`}
            >
              <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Lehrer-Panel</span>
            </button>
          )}

        {isAuthenticated && user?.role === 'admin' && onOpenAdmin && (
          <button
            type="button"
            onClick={() => {
              onOpenAdmin();
              onClose();
            }}
            className={`mt-1 w-full rounded-xl px-3 py-2.5 lg:py-2 flex items-center gap-2.5 text-sm font-semibold transition-all duration-150 whitespace-nowrap cursor-pointer ${
              isAdminView
                ? 'glass-nav-accent text-accent'
                : 'text-ink-muted hover:bg-white/65 hover:text-ink'
            }`}
          >
            <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Admin-Panel</span>
          </button>
        )}

        <div className="mt-5 mb-2 px-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase">
              Themen
            </span>
            {activeGrade && !query && (
              <button
                type="button"
                onClick={() =>
                  onChangeGradeFilterMode?.(gradeFilterMode === 'all' ? 'upTo' : 'all')
                }
                title={
                  gradeFilterMode === 'all'
                    ? `Auf bis Klasse ${activeGrade} filtern`
                    : 'Alle Jahrgänge anzeigen'
                }
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  isGradeFiltered
                    ? 'bg-emerald-soft text-emerald-ok border border-emerald-200 hover:bg-emerald-soft/80'
                    : 'bg-surface-muted text-ink-muted border border-border hover:text-ink'
                }`}
              >
                {gradeFilterMode === 'all'
                  ? 'Alle'
                  : gradeFilterMode === 'exact'
                    ? formatGradeShort(activeGrade)
                    : `bis ${formatGradeShort(activeGrade)}`}
              </button>
            )}
          </div>
          <span className="text-[11px] font-mono tabular-nums text-ink-subtle shrink-0">
            {visibleCatalog.length}
          </span>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto editorial-scroll pr-1 space-y-0.5">
          {visibleCatalog.map((group) => {
            const shouldOpen =
              (group.name === activeCategory && !isSpecialView) || Boolean(query);

            return (
              <details
                key={group.name}
                open={shouldOpen}
                className="group rounded-lg"
              >
                <summary className="list-none cursor-pointer flex items-center justify-between px-3 py-2 lg:py-1.5 rounded-lg text-[13px] font-semibold text-ink/85 hover:bg-white/60 group-open:bg-white/55 transition-colors select-none">
                  <span className="truncate pr-2">{group.name}</span>
                  <span className="flex items-center gap-1 text-[11px] font-mono tabular-nums text-ink-subtle shrink-0">
                    {group.itemsToShow.length}
                    <ChevronRight className="w-3.5 h-3.5 transition-transform duration-150 group-open:rotate-90" />
                  </span>
                </summary>

                <div className="pl-2.5 pr-0.5 py-1 space-y-0.5">
                  {group.itemsToShow.map((item) => {
                    const isSelected =
                      !isSpecialView &&
                      group.name === activeCategory &&
                      item === activeItem;
                    const isBookmarked = progress.bookmarks.includes(slug(item));
                    const topicGrade = getTopicGradeLevel(group.name, item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => {
                          onSelectTopic(group.name, item);
                          onClose();
                        }}
                        className={`w-full text-left rounded-lg px-2.5 py-2 lg:py-1.5 text-xs leading-snug flex items-center justify-between gap-1.5 transition-all duration-150 cursor-pointer ${
                          isSelected
                            ? 'glass-nav-accent text-accent font-semibold'
                            : 'text-ink-muted hover:bg-white/75 hover:text-ink'
                        }`}
                      >
                        <span className="truncate">{item}</span>
                        <span className="flex items-center gap-1 shrink-0">
                          {topicGrade !== null && (query || activeGrade !== null) && (
                            <span
                              className={`text-[10px] font-mono tabular-nums ${
                                activeGrade && topicGrade > activeGrade
                                  ? 'text-ink-subtle/80'
                                  : 'text-ink-subtle'
                              }`}
                            >
                              {topicGrade}.
                            </span>
                          )}
                          {isBookmarked && (
                            <Star
                              className="w-3 h-3 shrink-0 fill-accent text-accent"
                              aria-label="Gemerkt"
                            />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </details>
            );
          })}
        </nav>

        <div className="mt-3 pt-3 border-t border-border/70">
          <button
            type="button"
            onClick={() => {
              onOpenAuth();
              onClose();
            }}
            className="w-full px-3 py-2.5 lg:py-2 rounded-xl text-xs font-medium text-ink-muted hover:text-ink hover:bg-white/65 transition-colors flex items-center justify-between gap-2 whitespace-nowrap cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <UserCog className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {isAuthenticated && user
                  ? `Profil · ${user.username}`
                  : 'Profil & Anmeldung'}
              </span>
            </span>
            {activeGrade && (
              <span className="text-[10px] font-semibold font-mono px-1.5 py-0.5 rounded-md bg-emerald-soft text-emerald-ok border border-emerald-200 shrink-0">
                {formatGradeShort(activeGrade)}
              </span>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
