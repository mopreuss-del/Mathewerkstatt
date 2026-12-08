import {useRef, useEffect} from 'react';
import {Menu, Search, Sparkles, User, LogIn} from 'lucide-react';
import {useAuth} from '../context/AuthContext';
import {BrandIcon} from './BrandIcon';

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onGoHome: () => void;
  onToggleSidebar: () => void;
  onOpenAuth: () => void;
  onStreakClick: () => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  wideOnTablet?: boolean;
}

export function TopBar({
  searchQuery,
  onSearchChange,
  onGoHome,
  onToggleSidebar,
  onOpenAuth,
  onStreakClick,
  searchInputRef,
  wideOnTablet = false,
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

  const roleLabel = user
    ? user.role === 'admin'
      ? 'Admin'
      : user.role === 'lehrer'
        ? 'Lehrer'
        : 'Schüler'
    : '';

  const streakText =
    streakStatus.streakDays === 1 ? '1 Tag' : `${streakStatus.streakDays} Tage`;

  return (
    <div className="sticky top-0 z-30 px-4 sm:px-6 lg:px-8 pt-2.5 sm:pt-3 pointer-events-none">
      <header
        className={`pointer-events-auto w-full mx-auto h-[52px] sm:h-[60px] glass-chrome rounded-2xl px-2 sm:px-4 md:px-5 flex items-center justify-between gap-2 sm:gap-3 md:gap-6 ${
          wideOnTablet
            ? 'max-w-[960px] lg:max-w-[1416px]'
            : 'max-w-[820px] lg:max-w-[1416px]'
        }`}
      >
        {/* Zone 1: Brand & mobile menu */}
        <div className="flex items-center gap-1 sm:gap-2.5 min-w-0 shrink">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Themenmenü öffnen"
            className="lg:hidden w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl grid place-items-center text-ink-muted hover:text-ink hover:bg-white/60 transition-colors cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onGoHome}
            aria-label="Mathewerkstatt Startseite"
            className="flex items-center gap-1.5 sm:gap-2.5 text-left whitespace-nowrap min-w-0 shrink group cursor-pointer"
          >
            <BrandIcon className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 transition-transform duration-200 group-hover:rotate-12" />
            <span className="font-display font-extrabold text-[15px] sm:text-lg tracking-tight text-ink truncate">
              mathe<span className="font-medium text-ink-subtle">werkstatt</span>
            </span>
          </button>
        </div>

        {/* Zone 2: Recessed glass search well (tablet landscape & desktop) */}
        <div ref={containerRef} className="flex-1 min-w-0 max-w-md hidden md:flex items-center">
          <label className="w-full h-10 glass-well rounded-xl px-3 flex items-center gap-2.5 text-ink-subtle cursor-text">
            <Search className="w-4 h-4 shrink-0 text-ink-subtle" aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Thema oder Aufgabe suchen …"
              aria-label="Thema oder Aufgabe suchen"
              className="w-full h-full py-0 leading-normal bg-transparent text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
            />
            <kbd className="hidden lg:inline-block shrink-0 border border-white/80 bg-white/75 rounded-md px-1.5 py-0.5 text-[10px] font-mono text-ink-subtle shadow-2xs">
              ⌘ K
            </kbd>
          </label>
        </div>

        {/* Zone 3: Streak & User Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onStreakClick}
            title="Dein Lernlauf (1 Ruhetag pro Woche erlaubt)"
            aria-label={`Lernlauf: ${streakText}`}
            className="h-9 px-2 sm:px-3 rounded-xl glass-control flex items-center justify-center gap-1 sm:gap-1.5 text-xs font-medium text-ink whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles
              className={`w-3.5 h-3.5 shrink-0 ${streakStatus.solvedToday ? 'text-emerald-ok' : 'text-accent'}`}
              aria-hidden="true"
            />
            <span className="tabular-nums font-semibold">
              {streakStatus.streakDays}
              <span className="hidden sm:inline">
                {streakStatus.streakDays === 1 ? ' Tag' : ' Tage'}
              </span>
            </span>
          </button>

          {isAuthenticated && user ? (
            <button
              type="button"
              onClick={onOpenAuth}
              aria-label={`Profil von ${user.displayName} öffnen (${roleLabel})`}
              className="w-9 h-9 p-0 justify-center sm:w-auto sm:pl-1 sm:pr-3 rounded-xl glass-control flex items-center sm:gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="w-7 h-7 rounded-full bg-indigo-soft text-indigo-math font-display font-bold text-xs grid place-items-center border border-white/80 shrink-0">
                {initials}
              </span>
              <span className="hidden sm:inline text-xs font-semibold text-ink max-w-[110px] truncate">
                {user.displayName}
              </span>
              <span className="hidden lg:inline text-[11px] text-ink-subtle" aria-hidden="true">
                ·
              </span>
              <span
                className={`hidden lg:inline text-[11px] font-medium ${
                  user.role === 'admin'
                    ? 'text-accent'
                    : user.role === 'lehrer'
                      ? 'text-indigo-math'
                      : 'text-ink-muted'
                }`}
              >
                {roleLabel}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="h-9 px-2.5 sm:px-3.5 rounded-xl bg-ink text-white hover:bg-ink/90 active:scale-[0.985] transition-all flex items-center justify-center gap-1.5 sm:gap-2 text-xs font-semibold whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
            >
              <LogIn className="hidden sm:block w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Anmelden</span>
            </button>
          )}
        </div>
      </header>
    </div>
  );
}

export function MobileSearchBar({
  searchQuery,
  onSearchChange,
  inputRef,
}: {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  return (
    <div className="md:hidden mb-4">
      <label className="w-full h-11 glass-panel rounded-xl px-3.5 flex items-center gap-2.5 text-ink-subtle focus-within:ring-2 focus-within:ring-accent/25">
        <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Thema oder Aufgabe suchen …"
          aria-label="Thema oder Aufgabe suchen"
          className="w-full h-full py-0 leading-normal bg-transparent text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
        />
      </label>
    </div>
  );
}

export function ProfileIconSmall() {
  return <User className="w-4 h-4" />;
}
