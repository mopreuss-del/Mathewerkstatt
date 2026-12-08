import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AuthProvider, useAuth} from './context/AuthContext';
import {SolidExplorerProvider} from './context/SolidExplorerContext';
import {TopBar, MobileSearchBar} from './components/TopBar';
import {TopicSidebar} from './components/TopicSidebar';
import {DashboardView} from './components/DashboardView';
import {LessonView} from './components/LessonView';
import {MistakeReviewView} from './components/MistakeReviewView';
import {SolidExplorerView} from './components/SolidExplorerView';
import {StudentClassesView} from './components/StudentClassesView';
import {TeacherPanelView} from './components/TeacherPanelView';
import {AdminPanelView} from './components/AdminPanelView';
import {RightRail} from './components/RightRail';
import {ToolModals} from './components/ToolModals';
import {AuthModal} from './components/AuthModal';
import {
  cloudAcceptClassInvite,
  cloudDeclineClassInvite,
  cloudGetOwnTestSubmission,
  cloudListClassTests,
  cloudListStudentClasses,
  cloudListStudentInvites,
} from './utils/cloudClasses';
import {resolveEffectiveGrade, type GradeFilterMode} from './data/gradeLevels';
import type {
  ActiveToolModal,
  AuthModalMode,
  ClassInvite,
  Classroom,
  LessonMode,
  Solid3DSpec,
} from './types/math';

type AppView =
  | 'dashboard'
  | 'lesson'
  | 'mistakes'
  | 'explorer'
  | 'classes'
  | 'teacher'
  | 'admin';

function MathewerkstattShell() {
  const {user, isAuthenticated, guestGradeLevel, streakStatus, setLastTopic} = useAuth();
  const [view, setView] = useState<AppView>('dashboard');
  const [activeCategory, setActiveCategory] = useState<string>('Bruch');
  const [activeItem, setActiveItem] = useState<string>('Bruchregeln');
  const [lessonInitialMode, setLessonInitialMode] = useState<LessonMode | undefined>(undefined);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [gradeFilterMode, setGradeFilterMode] = useState<GradeFilterMode>('upTo');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [toolModal, setToolModal] = useState<ActiveToolModal>(null);
  const [authModal, setAuthModal] = useState<AuthModalMode>(null);
  const [showGuestNotice, setShowGuestNotice] = useState<boolean>(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [explorerSpec, setExplorerSpec] = useState<Solid3DSpec | null>(null);
  const [explorerReturnView, setExplorerReturnView] = useState<AppView>('dashboard');
  const [teacherInitialClassId, setTeacherInitialClassId] = useState<string | null>(null);

  // Student classroom summary for sidebar badge & dashboard notices
  const [pendingInvites, setPendingInvites] = useState<ClassInvite[]>([]);
  const [studentClasses, setStudentClasses] = useState<Classroom[]>([]);
  const [openTestsCount, setOpenTestsCount] = useState<number>(0);

  const effectiveGradeInfo = useMemo(
    () =>
      resolveEffectiveGrade(
        user?.role,
        isAuthenticated ? user?.gradeLevel : guestGradeLevel,
        studentClasses,
      ),
    [user?.role, user?.gradeLevel, isAuthenticated, guestGradeLevel, studentClasses],
  );

  // Reset to grade-filtered scope automatically whenever the effective grade changes
  useEffect(() => {
    if (effectiveGradeInfo.grade !== null) {
      setGradeFilterMode('upTo');
    }
  }, [effectiveGradeInfo.grade, effectiveGradeInfo.sourceClassId]);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const focusVisibleSearch = useCallback(() => {
    const desktopEl = searchInputRef.current;
    if (desktopEl && desktopEl.offsetParent !== null) {
      desktopEl.focus();
      return;
    }
    mobileSearchInputRef.current?.focus();
    mobileSearchInputRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'});
  }, []);

  const notify = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  const refreshStudentData = useCallback(async () => {
    if (!user || !isAuthenticated) {
      setPendingInvites([]);
      setStudentClasses([]);
      setOpenTestsCount(0);
      return;
    }
    const [invRes, clsRes] = await Promise.all([
      cloudListStudentInvites(user.id),
      cloudListStudentClasses(user.id),
    ]);
    if (invRes.ok) {
      setPendingInvites(invRes.invites);
    }
    if (clsRes.ok) {
      setStudentClasses(clsRes.classes);
      if (clsRes.classes.length === 0) {
        setOpenTestsCount(0);
        return;
      }
      const testLists = await Promise.all(
        clsRes.classes.map((c) => cloudListClassTests(c.id)),
      );
      const openTests = testLists.flatMap((r) =>
        r.ok ? r.tests.filter((t) => t.status === 'open') : [],
      );
      if (openTests.length === 0) {
        setOpenTestsCount(0);
        return;
      }
      const subs = await Promise.all(
        openTests.map((t) => cloudGetOwnTestSubmission(t.classId, t.id, user.id)),
      );
      setOpenTestsCount(subs.filter((s) => s === null).length);
    }
  }, [user, isAuthenticated]);

  useEffect(() => {
    void refreshStudentData();
  }, [refreshStudentData]);

  const handleAcceptInvite = useCallback(
    async (invite: ClassInvite) => {
      if (!user) return;
      const res = await cloudAcceptClassInvite(invite, user.id);
      if (!res.ok) {
        notify(res.error);
        return;
      }
      if (user.role === 'lehrer' || user.role === 'admin') {
        notify(
          `Du bist jetzt als Lehrkraft in „${invite.className}“ und kannst sie im Lehrer-Panel verwalten.`,
        );
      } else {
        notify(`Du bist jetzt Mitglied in „${invite.className}“.`);
      }
      await refreshStudentData();
    },
    [user, notify, refreshStudentData],
  );

  const handleDeclineInvite = useCallback(
    async (invite: ClassInvite) => {
      const res = await cloudDeclineClassInvite(invite.id);
      if (!res.ok) {
        notify(res.error);
        return;
      }
      setPendingInvites((prev) => prev.filter((i) => i.id !== invite.id));
      notify(`Einladung für „${invite.className}“ abgelehnt.`);
    },
    [notify],
  );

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

  const openView = useCallback((next: AppView) => {
    setView(next);
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, []);

  const handleOpenExplorer = useCallback(
    (spec?: Solid3DSpec) => {
      if (view !== 'explorer') {
        setExplorerReturnView(view);
      }
      if (spec) {
        setExplorerSpec({...spec, dimensions: {...spec.dimensions}});
      }
      setView('explorer');
      window.scrollTo({top: 0, behavior: 'smooth'});
    },
    [view],
  );

  const explorerContextValue = useMemo(
    () => ({openInExplorer: (spec: Solid3DSpec) => handleOpenExplorer(spec)}),
    [handleOpenExplorer],
  );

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

  const canAccessTeacher = user?.role === 'lehrer' || user?.role === 'admin';
  const canAccessAdmin = user?.role === 'admin';
  const showDashboardFallback =
    view === 'dashboard' ||
    (view === 'teacher' && !canAccessTeacher) ||
    (view === 'admin' && !canAccessAdmin);

  const isWideView = view === 'explorer';
  const isFullDesktopMain = view === 'explorer' || view === 'teacher' || view === 'admin';
  const explorerBackLabel =
    explorerReturnView === 'lesson'
      ? `„${activeItem}“`
      : explorerReturnView === 'mistakes'
        ? 'Fehler-Wiederholung'
        : explorerReturnView === 'classes'
          ? 'Meine Klassen'
          : 'Übersicht';

  return (
    <SolidExplorerProvider value={explorerContextValue}>
      <div className="min-h-screen w-full overflow-x-clip text-ink flex flex-col">
        <TopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onGoHome={handleGoHome}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          onOpenAuth={() => setAuthModal('login')}
          onStreakClick={handleStreakClick}
          searchInputRef={searchInputRef}
          wideOnTablet={isWideView}
        />

        <div
          className={`w-full max-w-[1480px] mx-auto flex-1 px-4 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-7 block lg:grid lg:gap-7 items-start ${
            isWideView
              ? 'lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[264px_minmax(0,1fr)]'
              : 'lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[264px_minmax(0,1fr)_280px]'
          }`}
        >
          <TopicSidebar
            isOpen={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            isDashboard={showDashboardFallback}
            isExplorerView={view === 'explorer'}
            isClassesView={view === 'classes'}
            isTeacherView={view === 'teacher' && canAccessTeacher}
            isAdminView={view === 'admin' && canAccessAdmin}
            studentBadgeCount={pendingInvites.length + openTestsCount}
            effectiveGradeInfo={effectiveGradeInfo}
            gradeFilterMode={gradeFilterMode}
            onChangeGradeFilterMode={setGradeFilterMode}
            activeCategory={activeCategory}
            activeItem={activeItem}
            searchQuery={searchQuery}
            onGoHome={handleGoHome}
            onOpenExplorer={() => handleOpenExplorer()}
            onOpenClasses={() => openView('classes')}
            onOpenTeacher={() => openView('teacher')}
            onOpenAdmin={() => openView('admin')}
            onSelectTopic={(cat, itm) => handleSelectTopic(cat, itm)}
            onOpenAuth={() => setAuthModal(isAuthenticated ? 'profile' : 'login')}
          />

        <main
          className={`w-full min-w-0 mx-auto ${
            isWideView
              ? 'max-w-[960px] lg:max-w-none'
              : isFullDesktopMain
                ? 'max-w-[820px] lg:max-w-none'
                : 'max-w-[820px] xl:max-w-none'
          }`}
        >
          <MobileSearchBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            inputRef={mobileSearchInputRef}
          />

          {showDashboardFallback && (
            <DashboardView
              searchQuery={searchQuery}
              effectiveGradeInfo={effectiveGradeInfo}
              gradeFilterMode={gradeFilterMode}
              onChangeGradeFilterMode={setGradeFilterMode}
              onSelectTopic={(cat, itm) => handleSelectTopic(cat, itm)}
              onStartTeamQuiz={() =>
                handleSelectTopic('Prüfungsgrundlagen', 'Teamquiz', 'teamquiz')
              }
              onStartMistakeReview={() => openView('mistakes')}
              onFocusSearch={focusVisibleSearch}
              onOpenAuth={(mode) => setAuthModal(mode)}
              showGuestNotice={showGuestNotice}
              onDismissGuestNotice={() => setShowGuestNotice(false)}
              pendingInvites={pendingInvites}
              studentClasses={studentClasses}
              openTestsCount={openTestsCount}
              onAcceptInvite={handleAcceptInvite}
              onDeclineInvite={handleDeclineInvite}
              onOpenClasses={() => openView('classes')}
            />
          )}

          {view === 'lesson' && (
            <LessonView
              category={activeCategory}
              item={activeItem}
              initialMode={lessonInitialMode}
              effectiveGradeLevel={effectiveGradeInfo.grade}
              onBackHome={handleGoHome}
              onOpenFormulas={() => setToolModal('formulas')}
              onNotify={notify}
            />
          )}

          {view === 'mistakes' && (
            <MistakeReviewView onBackHome={handleGoHome} onNotify={notify} />
          )}

          {view === 'explorer' && (
            <SolidExplorerView
              initialSpec={explorerSpec}
              backLabel={explorerBackLabel}
              onBack={() => openView(explorerReturnView === 'explorer' ? 'dashboard' : explorerReturnView)}
              onPracticeTopic={(itm) => handleSelectTopic('Körper', itm)}
            />
          )}

          {view === 'classes' && (
            <StudentClassesView
              onBackHome={handleGoHome}
              onOpenAuth={() => setAuthModal('login')}
              onOpenTeacherClass={
                canAccessTeacher
                  ? (classId) => {
                      setTeacherInitialClassId(classId);
                      openView('teacher');
                    }
                  : undefined
              }
              onDataChanged={() => void refreshStudentData()}
              onNotify={notify}
            />
          )}

          {view === 'teacher' && canAccessTeacher && (
            <TeacherPanelView
              initialClassId={teacherInitialClassId}
              onConsumeInitialClassId={() => setTeacherInitialClassId(null)}
              onBackHome={handleGoHome}
              onOpenAdminPanel={canAccessAdmin ? () => openView('admin') : undefined}
              onSelectTopic={(cat, itm) => handleSelectTopic(cat, itm)}
              onDataChanged={() => void refreshStudentData()}
              onNotify={notify}
            />
          )}

          {view === 'admin' && canAccessAdmin && (
            <AdminPanelView
              onBackHome={handleGoHome}
              onOpenTeacherPanel={() => openView('teacher')}
              onNotify={notify}
            />
          )}

          <footer className="mt-10 pt-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] border-t border-border flex flex-col sm:flex-row items-center justify-between text-center sm:text-left gap-3 text-xs text-ink-subtle">
            <span>
              Mathewerkstatt <span className="text-accent px-1">•</span> Lernen darf leicht sein.
            </span>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
              <button
                type="button"
                onClick={() => notify('Barrierefreie Tastaturnavigation und Kontraste aktiv.')}
                className="hover:text-ink transition-colors py-1"
              >
                Barrierefreiheit
              </button>
              <button
                type="button"
                onClick={() => setToolModal('formulas')}
                className="hover:text-ink transition-colors py-1"
              >
                Formelsammlung
              </button>
              <button
                type="button"
                onClick={() => setToolModal('calculator')}
                className="hover:text-ink transition-colors py-1"
              >
                Rechenzeile
              </button>
            </div>
          </footer>
        </main>

        {!isWideView && (
          <div className="hidden xl:block sticky top-[92px]">
            <RightRail
              onOpenExplorer={() => handleOpenExplorer()}
              onOpenFormulas={() => setToolModal('formulas')}
              onOpenCalculator={() => setToolModal('calculator')}
              onGoalUpdated={(goal) => notify(`Wochenziel auf ${goal} Lerneinheiten gesetzt.`)}
            />
          </div>
        )}
      </div>

      <ToolModals activeModal={toolModal} onClose={() => setToolModal(null)} />

      <AuthModal
        mode={authModal}
        onChangeMode={setAuthModal}
        onClose={() => setAuthModal(null)}
        effectiveGradeInfo={effectiveGradeInfo}
        onOpenTeacherPanel={
          canAccessTeacher
            ? () => {
                setAuthModal(null);
                openView('teacher');
              }
            : undefined
        }
        onOpenAdminPanel={
          canAccessAdmin
            ? () => {
                setAuthModal(null);
                openView('admin');
              }
            : undefined
        }
        onNotify={notify}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-50 glass-toast text-white text-xs font-medium px-4 py-2.5 rounded-2xl whitespace-nowrap max-w-[calc(100vw-2rem)] truncate text-center"
        >
          {toastMessage}
        </div>
      )}
      </div>
    </SolidExplorerProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MathewerkstattShell />
    </AuthProvider>
  );
}
