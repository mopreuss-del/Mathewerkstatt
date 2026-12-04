import {useCallback, useRef, useState} from 'react';
import {AuthProvider, useAuth} from './context/AuthContext';
import {TopBar, MobileSearchBar} from './components/TopBar';
import {TopicSidebar} from './components/TopicSidebar';
import {DashboardView} from './components/DashboardView';
import {LessonView} from './components/LessonView';
import {MistakeReviewView} from './components/MistakeReviewView';
import {AdminPanelView} from './components/AdminPanelView';
import {RightRail} from './components/RightRail';
import {ToolModals} from './components/ToolModals';
import {AuthModal} from './components/AuthModal';
import type {ActiveToolModal, AuthModalMode, LessonMode} from './types/math';

function MathewerkstattShell() {
  const {user, streakStatus, setLastTopic} = useAuth();
  const [view, setView] = useState<'dashboard' | 'lesson' | 'mistakes' | 'admin'>('dashboard');
  const [activeCategory, setActiveCategory] = useState<string>('Bruch');
  const [activeItem, setActiveItem] = useState<string>('Bruchregeln');
  const [lessonInitialMode, setLessonInitialMode] = useState<LessonMode | undefined>(undefined);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [toolModal, setToolModal] = useState<ActiveToolModal>(null);
  const [authModal, setAuthModal] = useState<AuthModalMode>(null);
  const [showGuestNotice, setShowGuestNotice] = useState<boolean>(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  const handleSelectTopic = useCallback(
    (category: string, item: string, modeOverride?: LessonMode) => {
      if (category === 'Formelsammlung') {
        setToolModal('formulas');
        return;
      }
      if (category === 'Rechner') {
        setToolModal('calculator');
        return;
      }
      setActiveCategory(category);
      setActiveItem(item);
      setLessonInitialMode(modeOverride);
      setLastTopic(category, item);
      setView('lesson');
      window.scrollTo({top: 0, behavior: 'smooth'});
    },
    [setLastTopic],
  );

  const handleGoHome = useCallback(() => {
    setView('dashboard');
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, []);

  const handleStreakClick = () => {
    if (streakStatus.streakDays === 0) {
      notify('Löse heute 1 Aufgabe richtig, um deine Lernstreak zu starten!');
      return;
    }
    const dayLabel = streakStatus.streakDays === 1 ? '1 Tag' : `${streakStatus.streakDays} Tage`;
    const restHint = streakStatus.restDayUsedThisWeek
      ? 'Wochen-Ruhetag bereits genutzt.'
      : '1 Ruhetag diese Woche noch frei.';
    notify(`${dayLabel} aktiv · ${restHint}`);
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <TopBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onGoHome={handleGoHome}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        onOpenAuth={() => setAuthModal('login')}
        onStreakClick={handleStreakClick}
        searchInputRef={searchInputRef}
      />

      <div className="w-full max-w-[1480px] mx-auto flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 grid grid-cols-1 lg:grid-cols-[248px_minmax(0,1fr)] xl:grid-cols-[248px_minmax(0,1fr)_272px] gap-6 lg:gap-8 items-start">
        <TopicSidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          isDashboard={view === 'dashboard'}
          isAdminView={view === 'admin'}
          activeCategory={activeCategory}
          activeItem={activeItem}
          searchQuery={searchQuery}
          onGoHome={handleGoHome}
          onOpenAdmin={() => {
            setView('admin');
            window.scrollTo({top: 0, behavior: 'smooth'});
          }}
          onSelectTopic={(cat, itm) => handleSelectTopic(cat, itm)}
          onOpenFormulas={() => setToolModal('formulas')}
          onOpenAuth={() => setAuthModal('login')}
        />

        <main className="min-w-0">
          <MobileSearchBar searchQuery={searchQuery} onSearchChange={setSearchQuery} />

          {(view === 'dashboard' || (view === 'admin' && user?.role !== 'admin')) && (
            <DashboardView
              searchQuery={searchQuery}
              onSelectTopic={(cat, itm) => handleSelectTopic(cat, itm)}
              onStartTeamQuiz={() =>
                handleSelectTopic('Prüfungsgrundlagen', 'Teamquiz', 'teamquiz')
              }
              onStartMistakeReview={() => {
                setView('mistakes');
                window.scrollTo({top: 0, behavior: 'smooth'});
              }}
              onFocusSearch={() => searchInputRef.current?.focus()}
              onOpenAuth={(mode) => setAuthModal(mode)}
              showGuestNotice={showGuestNotice}
              onDismissGuestNotice={() => setShowGuestNotice(false)}
            />
          )}

          {view === 'lesson' && (
            <LessonView
              category={activeCategory}
              item={activeItem}
              initialMode={lessonInitialMode}
              onBackHome={handleGoHome}
              onOpenFormulas={() => setToolModal('formulas')}
              onNotify={notify}
            />
          )}

          {view === 'mistakes' && (
            <MistakeReviewView onBackHome={handleGoHome} onNotify={notify} />
          )}

          {view === 'admin' && user?.role === 'admin' && (
            <AdminPanelView
              onBackHome={handleGoHome}
              onSelectTopic={(cat, itm) => handleSelectTopic(cat, itm)}
              onNotify={notify}
            />
          )}

          <footer className="mt-10 pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs text-ink-subtle">
            <span>
              Mathewerkstatt <span className="text-accent px-1">•</span> Lernen darf leicht sein.
            </span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => notify('Barrierefreie Tastaturnavigation und Kontraste aktiv.')}
                className="hover:text-ink transition-colors"
              >
                Barrierefreiheit
              </button>
              <button
                type="button"
                onClick={() => setToolModal('formulas')}
                className="hover:text-ink transition-colors"
              >
                Formelsammlung
              </button>
              <button
                type="button"
                onClick={() => setToolModal('calculator')}
                className="hover:text-ink transition-colors"
              >
                Rechenzeile
              </button>
            </div>
          </footer>
        </main>

        <div className="hidden xl:block sticky top-[96px]">
          <RightRail
            onOpenFormulas={() => setToolModal('formulas')}
            onOpenCalculator={() => setToolModal('calculator')}
            onGoalUpdated={(goal) => notify(`Wochenziel auf ${goal} Lerneinheiten gesetzt.`)}
          />
        </div>
      </div>

      <ToolModals activeModal={toolModal} onClose={() => setToolModal(null)} />

      <AuthModal
        mode={authModal}
        onChangeMode={setAuthModal}
        onClose={() => setAuthModal(null)}
        onOpenAdminPanel={() => {
          setAuthModal(null);
          setView('admin');
          window.scrollTo({top: 0, behavior: 'smooth'});
        }}
        onNotify={notify}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-ink text-white text-xs font-medium px-4 py-2.5 rounded-xl shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MathewerkstattShell />
    </AuthProvider>
  );
}
