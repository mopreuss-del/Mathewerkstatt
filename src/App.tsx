import {useCallback, useRef, useState} from 'react';
import {AuthProvider, useAuth} from './context/AuthContext';
import {TopBar, MobileSearchBar} from './components/TopBar';
import {TopicSidebar} from './components/TopicSidebar';
import {DashboardView} from './components/DashboardView';
import {LessonView} from './components/LessonView';
import {RightRail} from './components/RightRail';
import {ToolModals} from './components/ToolModals';
import {AuthModal} from './components/AuthModal';
import type {ActiveToolModal, AuthModalMode} from './types/math';

function MathewerkstattShell() {
  const {progress} = useAuth();
  const [view, setView] = useState<'dashboard' | 'lesson'>('dashboard');
  const [activeCategory, setActiveCategory] = useState<string>('Bruch');
  const [activeItem, setActiveItem] = useState<string>('Bruchregeln');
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
    }, 2400);
  }, []);

  const handleSelectTopic = useCallback((category: string, item: string) => {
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
    setView('lesson');
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, []);

  const handleGoHome = useCallback(() => {
    setView('dashboard');
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, []);

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <TopBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onGoHome={handleGoHome}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        onOpenAuth={() => setAuthModal('login')}
        onStreakClick={() =>
          notify(`Du hast ${progress.streakDays} Tage in Folge gelernt — super dranbleiben!`)
        }
        searchInputRef={searchInputRef}
      />

      <div className="w-full max-w-[1480px] mx-auto flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 grid grid-cols-1 lg:grid-cols-[248px_minmax(0,1fr)] xl:grid-cols-[248px_minmax(0,1fr)_272px] gap-6 lg:gap-8 items-start">
        <TopicSidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          isDashboard={view === 'dashboard'}
          activeCategory={activeCategory}
          activeItem={activeItem}
          searchQuery={searchQuery}
          onGoHome={handleGoHome}
          onSelectTopic={handleSelectTopic}
          onOpenFormulas={() => setToolModal('formulas')}
          onOpenAuth={() => setAuthModal('login')}
        />

        <main className="min-w-0">
          <MobileSearchBar searchQuery={searchQuery} onSearchChange={setSearchQuery} />

          {view === 'dashboard' ? (
            <DashboardView
              searchQuery={searchQuery}
              onSelectTopic={handleSelectTopic}
              onFocusSearch={() => searchInputRef.current?.focus()}
              onOpenAuth={(mode) => setAuthModal(mode)}
              showGuestNotice={showGuestNotice}
              onDismissGuestNotice={() => setShowGuestNotice(false)}
            />
          ) : (
            <LessonView
              category={activeCategory}
              item={activeItem}
              onBackHome={handleGoHome}
              onOpenFormulas={() => setToolModal('formulas')}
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
