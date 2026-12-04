import {useRef, useEffect} from 'react';
import {Menu, Search, Sparkles, User, LogIn} from 'lucide-react';
import {useAuth} from '../context/AuthContext';

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onGoHome: () => void;
  onToggleSidebar: () => void;
  onOpenAuth: () => void;
  onStreakClick: () => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
}

export function TopBar({
  searchQuery,
  onSearchChange,
  onGoHome,
  onToggleSidebar,
  onOpenAuth,
  onStreakClick,
  searchInputRef,
}: TopBarProps) {
  const {user, isAuthenticated, streakStatus} = useAuth();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [searchInputRef]);

  const initials = user
    ? user.displayName
        .split(/\s+/)
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'G';

  return (
    <header className="sticky top-0 z-30 h-16 md:h-[72px] bg-white/92 backdrop-blur-md border-b border-border px-4 md:px-8 flex items-center justify-between gap-4 md:gap-8">
      {/* Zone 1: Brand & mobile menu */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Themenmenü öffnen"
          className="lg:hidden w-10 h-10 rounded-xl grid place-items-center text-ink-muted hover:bg-surface-muted transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onGoHome}
          aria-label="Mathewerkstatt Startseite"
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 group"
        >
          <span
            aria-hidden="true"
            className="w-8 h-8 rounded-[10px] rounded-bl-[4px] bg-accent text-white font-display font-extrabold text-lg grid place-items-center -rotate-3 shadow-[inset_0_-2px_0_rgba(120,45,15,0.2)] transition-transform duration-150 group-hover:rotate-0"
          >
            m
          </span>
          <span className="font-display font-extrabold text-lg tracking-tight text-ink">
            mathe<span className="font-medium text-ink-subtle">werkstatt</span>
          </span>
        </button>
      </div>

      {/* Zone 2: Search */}
      <div ref={containerRef} className="flex-1 max-w-md hidden sm:flex items-center">
        <label className="w-full h-10 bg-canvas border border-border rounded-xl px-3 flex items-center gap-2.5 text-ink-subtle focus-within:border-accent/60 focus-within:bg-white transition-colors">
          <Search className="w-4 h-4 shrink-0 text-ink-subtle" aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Thema oder Aufgabe suchen …"
            aria-label="Thema oder Aufgabe suchen"
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
          />
          <kbd className="hidden md:inline-block shrink-0 border border-border bg-white rounded-md px-1.5 py-0.5 text-[11px] font-mono text-ink-subtle">
            ⌘ K
          </kbd>
        </label>
      </div>

      {/* Zone 3: Streak & User Profile */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onStreakClick}
          title="Dein Lernlauf (1 Ruhetag pro Woche erlaubt)"
          className="h-10 px-3 rounded-xl border border-border bg-white hover:bg-surface-muted/60 transition-colors flex items-center gap-1.5 text-xs font-medium text-ink whitespace-nowrap shrink-0"
        >
          <Sparkles
            className={`w-3.5 h-3.5 ${streakStatus.solvedToday ? 'text-emerald-ok' : 'text-accent'}`}
            aria-hidden="true"
          />
          <span className="tabular-nums font-semibold">
            {streakStatus.streakDays === 1 ? '1 Tag' : `${streakStatus.streakDays} Tage`}
          </span>
        </button>

        {isAuthenticated && user ? (
          <button
            type="button"
            onClick={onOpenAuth}
            aria-label={`Profil von ${user.displayName} öffnen (${
              user.role === 'admin' ? 'Admin' : user.role === 'lehrer' ? 'Lehrer' : 'Schüler'
            })`}
            className="h-10 pl-1.5 pr-3 rounded-xl border border-border bg-white hover:border-border-strong hover:bg-surface-muted/50 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <span className="w-7 h-7 rounded-full bg-indigo-soft text-indigo-math font-display font-bold text-xs grid place-items-center">
              {initials}
            </span>
            <span className="hidden sm:inline text-xs font-semibold text-ink max-w-[120px] truncate">
              {user.displayName}
            </span>
            <span
              className={`hidden md:inline-block rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                user.role === 'admin'
                  ? 'bg-accent-soft text-accent'
                  : user.role === 'lehrer'
                    ? 'bg-indigo-soft text-indigo-math'
                    : 'bg-surface-muted text-ink-muted'
              }`}
            >
              {user.role === 'admin' ? 'Admin' : user.role === 'lehrer' ? 'Lehrer' : 'Schüler'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="h-10 px-3.5 rounded-xl bg-ink text-white hover:bg-ink/90 transition-colors flex items-center gap-2 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Anmelden</span>
          </button>
        )}
      </div>
    </header>
  );
}

export function MobileSearchBar({
  searchQuery,
  onSearchChange,
}: {
  searchQuery: string;
  onSearchChange: (value: string) => void;
}) {
  return (
    <div className="sm:hidden mb-4">
      <label className="w-full h-11 bg-white border border-border rounded-xl px-3 flex items-center gap-2.5 text-ink-subtle focus-within:border-accent">
        <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Thema oder Aufgabe suchen …"
          aria-label="Thema oder Aufgabe suchen"
          className="w-full bg-transparent text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
        />
      </label>
    </div>
  );
}

export function ProfileIconSmall() {
  return <User className="w-4 h-4" />;
}
