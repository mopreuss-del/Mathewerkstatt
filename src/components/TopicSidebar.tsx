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

        <div className="mt-5 mb-2 px-3 flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase">
            Themen
          </span>
          <span className="text-[11px] font-mono tabular-nums text-ink-subtle">17</span>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto editorial-scroll pr-1 space-y-0.5">
          {catalog.map((group) => {
            const matchingItems = group.items.filter(
              (item) =>
                !query ||
                `${group.name} ${item}`.toLocaleLowerCase('de').includes(query),
            );
            const groupMatches = group.name.toLocaleLowerCase('de').includes(query);
            if (!matchingItems.length && !groupMatches) {
              return null;
            }
            const itemsToShow = matchingItems.length ? matchingItems : group.items;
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
                    {group.items.length}
                    <ChevronRight className="w-3.5 h-3.5 transition-transform duration-150 group-open:rotate-90" />
                  </span>
                </summary>

                <div className="pl-2.5 pr-0.5 py-1 space-y-0.5">
                  {itemsToShow.map((item) => {
                    const isSelected =
                      !isSpecialView &&
                      group.name === activeCategory &&
                      item === activeItem;
                    const isBookmarked = progress.bookmarks.includes(slug(item));
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => {
                          onSelectTopic(group.name, item);
                          onClose();
                        }}
                        className={`w-full text-left rounded-lg px-2.5 py-2 lg:py-1.5 text-xs leading-snug flex items-center justify-between gap-2 transition-all duration-150 cursor-pointer ${
                          isSelected
                            ? 'glass-nav-accent text-accent font-semibold'
                            : 'text-ink-muted hover:bg-white/75 hover:text-ink'
                        }`}
                      >
                        <span className="truncate">{item}</span>
                        {isBookmarked && (
                          <Star
                            className="w-3 h-3 shrink-0 fill-accent text-accent"
                            aria-label="Gemerkt"
                          />
                        )}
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
            className="w-full px-3 py-2.5 lg:py-2 rounded-xl text-xs font-medium text-ink-muted hover:text-ink hover:bg-white/65 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <UserCog className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {isAuthenticated && user
                ? `Profil · ${user.username} (${
                    user.role === 'admin'
                      ? 'Admin'
                      : user.role === 'lehrer'
                        ? 'Lehrer'
                        : 'Schüler'
                  })`
                : 'Profil & Anmeldung'}
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
