import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Check,
  ClipboardCheck,
  Clock,
  Download,
  GraduationCap,
  Lock,
  LockOpen,
  LogOut,
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  Trophy,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import {catalog, getQuestions, questionCount, slug} from '../data/catalog';
import {
  GRADE_LEVELS,
  formatGradeLabel,
  formatGradeShort,
  getTopicGradeLevel,
  isTopicInGradeScope,
  normalizeGradeLevel,
} from '../data/gradeLevels';
import {useAuth} from '../context/AuthContext';
import {cloudListAllStudents, cloudTeacherCreateStudent} from '../utils/cloudAccounts';
import {
  GRADE_LABELS,
  cloudAddStudentsToClass,
  cloudCancelClassInvite,
  cloudCreateClassTest,
  cloudCreateClassroom,
  cloudDeleteClassTest,
  cloudDeleteClassroom,
  cloudDeleteTestSubmission,
  cloudInviteStudentByAccount,
  cloudInviteStudentToClass,
  cloudListClassInvitesForTeacher,
  cloudListClassTests,
  cloudListTeacherClasses,
  cloudListTestSubmissions,
  cloudLoadClassMembers,
  cloudRemoveStudentFromClass,
  cloudSetClassTestStatus,
  cloudUpdateClassTest,
  cloudUpdateClassroom,
} from '../utils/cloudClasses';
import {GlassSegmentedControl} from './GlassSegmentedControl';
import {
  ClassStudentInvitePanel,
  CreateClassWizard,
  CreatedCredentialsBanner,
  type CreatedStudentCredential,
  type PendingNewStudentDraft,
} from './TeacherStudentTools';
import type {
  AdminUserDetail,
  ClassInvite,
  ClassTest,
  ClassTestSubmission,
  Classroom,
  GradeLevel,
  TopicReference,
  UserRole,
} from '../types/math';

interface TeacherPanelViewProps {
  initialClassId?: string | null;
  onConsumeInitialClassId?: () => void;
  onBackHome: () => void;
  onOpenAdminPanel?: () => void;
  onSelectTopic: (category: string, item: string) => void;
  onDataChanged?: () => void;
  onNotify: (message: string) => void;
}

type TeacherTab = 'classes' | 'tests' | 'analytics' | 'catalog';
type AnalyticsScope = 'current' | 'all_classes' | 'all_users';

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  lehrer: 'Lehrer',
  schueler: 'Schüler',
};

const QUESTION_COUNT_OPTIONS = [5, 8, 10, 12, 15, 20, 25, 30];
const TIME_LIMIT_OPTIONS = [
  {value: 0, label: 'Kein Zeitlimit'},
  {value: 10, label: '10 Minuten'},
  {value: 15, label: '15 Minuten'},
  {value: 20, label: '20 Minuten'},
  {value: 30, label: '30 Minuten'},
  {value: 45, label: '45 Minuten'},
  {value: 60, label: '60 Minuten'},
];

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, header: string[], rows: (string | number)[][]) {
  const csv = [
    header.map(escapeCsvCell).join(';'),
    ...rows.map((r) => r.map(escapeCsvCell).join(';')),
  ].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function formatDateOnly(iso: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('de-DE', {dateStyle: 'medium'}).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatDateTime(iso: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('de-DE', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.trunc(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')} min`;
}

function gradeBadgeClass(grade: number): string {
  if (grade <= 2) return 'bg-emerald-soft text-emerald-ok border-emerald-200';
  if (grade <= 4) return 'bg-indigo-soft text-indigo-math border-indigo-200';
  return 'bg-coral-soft text-coral-err border-red-200';
}

export function TeacherPanelView({
  initialClassId,
  onConsumeInitialClassId,
  onBackHome,
  onOpenAdminPanel,
  onSelectTopic,
  onDataChanged,
  onNotify,
}: TeacherPanelViewProps) {
  const {user, adminListUsers} = useAuth();
  const isAdmin = user?.role === 'admin';
  const canAccess = user?.role === 'lehrer' || user?.role === 'admin';

  const [tab, setTab] = useState<TeacherTab>('classes');
  const [showAllClassesAsAdmin, setShowAllClassesAsAdmin] = useState(false);

  const [classes, setClasses] = useState<Classroom[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [invites, setInvites] = useState<ClassInvite[]>([]);
  const [memberMap, setMemberMap] = useState<Record<string, AdminUserDetail>>({});
  const [allPlatformUsers, setAllPlatformUsers] = useState<AdminUserDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [panelError, setPanelError] = useState<string | null>(null);

  // All registered students directory (visible to teachers & admins for inviting)
  const [allStudents, setAllStudents] = useState<AdminUserDetail[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentsError, setStudentsError] = useState<string | null>(null);
  const [createdCredentials, setCreatedCredentials] = useState<CreatedStudentCredential[]>([]);

  // Create class state
  const [createClassOpen, setCreateClassOpen] = useState(false);
  const [createClassBusy, setCreateClassBusy] = useState(false);

  // Edit class state
  const [editingClass, setEditingClass] = useState(false);
  const [editClassName, setEditClassName] = useState('');
  const [editClassDesc, setEditClassDesc] = useState('');
  const [editClassNotice, setEditClassNotice] = useState('');
  const [editClassGrade, setEditClassGrade] = useState<GradeLevel | null>(null);
  const [editClassBusy, setEditClassBusy] = useState(false);
  const [quickGradeBusy, setQuickGradeBusy] = useState(false);
  const [confirmDeleteClassId, setConfirmDeleteClassId] = useState<string | null>(null);

  // Invite student state
  const [busyStudentIds, setBusyStudentIds] = useState<Record<string, boolean>>({});
  const [confirmRemoveMemberUid, setConfirmRemoveMemberUid] = useState<string | null>(null);
  const [showDeclinedInvites, setShowDeclinedInvites] = useState(false);

  // Tests state
  const [testsByClass, setTestsByClass] = useState<Record<string, ClassTest[]>>({});
  const [loadingTests, setLoadingTests] = useState(false);
  const [createTestOpen, setCreateTestOpen] = useState(false);
  const [testTitle, setTestTitle] = useState('');
  const [testDesc, setTestDesc] = useState('');
  const [selectedTopics, setSelectedTopics] = useState<TopicReference[]>([]);
  const [topicPickerFilter, setTopicPickerFilter] = useState('');
  const [testPickerGradeOnly, setTestPickerGradeOnly] = useState(true);
  const [testQuestionCount, setTestQuestionCount] = useState(10);
  const [testTimeLimit, setTestTimeLimit] = useState(20);
  const [createTestBusy, setCreateTestBusy] = useState(false);
  const [confirmDeleteTestId, setConfirmDeleteTestId] = useState<string | null>(null);
  const [editingTestId, setEditingTestId] = useState<string | null>(null);
  const [editTestTitle, setEditTestTitle] = useState('');
  const [editTestDesc, setEditTestDesc] = useState('');
  const [editTestTimeLimit, setEditTestTimeLimit] = useState(20);
  const [editTestBusy, setEditTestBusy] = useState(false);

  // Test submissions inspector
  const [selectedTestId, setSelectedTestId] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<ClassTestSubmission[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [confirmRetakeUid, setConfirmRetakeUid] = useState<string | null>(null);

  // Analytics & catalog
  const [analyticsScope, setAnalyticsScope] = useState<AnalyticsScope>('current');
  const [catalogFilter, setCatalogFilter] = useState('');

  const loadClassesAndInvites = useCallback(async () => {
    if (!user || !canAccess) return;
    setLoading(true);
    setPanelError(null);
    const includeAll = isAdmin && showAllClassesAsAdmin;
    const clsRes = await cloudListTeacherClasses(user.id, includeAll);

    if (!clsRes.ok) {
      setLoading(false);
      setPanelError(clsRes.error);
      return;
    }

    const coTeacherClassIds = clsRes.classes
      .filter((c) => c.teacherUid !== user.id)
      .map((c) => c.id);
    const invRes = await cloudListClassInvitesForTeacher(user.id, includeAll, coTeacherClassIds);

    setClasses(clsRes.classes);
    if (invRes.ok) {
      setInvites(invRes.invites);
    }

    setSelectedClassId((prev) => {
      if (initialClassId && clsRes.classes.some((c) => c.id === initialClassId)) {
        return initialClassId;
      }
      if (prev && clsRes.classes.some((c) => c.id === prev)) return prev;
      return clsRes.classes[0]?.id ?? null;
    });

    // Load member profiles for all displayed classes
    const allMemberUids = Array.from(
      new Set(clsRes.classes.flatMap((c) => c.memberUids)),
    );
    if (allMemberUids.length > 0) {
      const memRes = await cloudLoadClassMembers(allMemberUids);
      if (memRes.ok) {
        const nextMap: Record<string, AdminUserDetail> = {};
        for (const m of memRes.members) {
          nextMap[m.id] = m;
        }
        setMemberMap(nextMap);
      }
    } else {
      setMemberMap({});
    }

    // Load test lists for summary KPIs
    if (clsRes.classes.length > 0) {
      const testResults = await Promise.all(
        clsRes.classes.map(async (c) => ({
          classId: c.id,
          res: await cloudListClassTests(c.id),
        })),
      );
      const nextTests: Record<string, ClassTest[]> = {};
      for (const entry of testResults) {
        if (entry.res.ok) {
          nextTests[entry.classId] = entry.res.tests;
        }
      }
      setTestsByClass(nextTests);
    } else {
      setTestsByClass({});
    }

    setLoading(false);
  }, [user, canAccess, isAdmin, showAllClassesAsAdmin, initialClassId]);

  const loadAllStudents = useCallback(async () => {
    if (!user || !canAccess) return;
    setLoadingStudents(true);
    setStudentsError(null);
    const res = await cloudListAllStudents();
    setLoadingStudents(false);
    if (!res.ok) {
      setStudentsError(res.error);
      return;
    }
    setAllStudents(res.students);
  }, [user, canAccess]);

  useEffect(() => {
    void loadClassesAndInvites();
  }, [loadClassesAndInvites]);

  useEffect(() => {
    void loadAllStudents();
  }, [loadAllStudents]);

  useEffect(() => {
    if (tab === 'analytics' && analyticsScope === 'all_users' && isAdmin && allPlatformUsers.length === 0) {
      void (async () => {
        const res = await adminListUsers();
        if (res.ok) setAllPlatformUsers(res.users);
      })();
    }
  }, [tab, analyticsScope, isAdmin, allPlatformUsers.length, adminListUsers]);

  const selectedClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) ?? null,
    [classes, selectedClassId],
  );

  useEffect(() => {
    if (!initialClassId || loading) return;
    if (classes.some((c) => c.id === initialClassId)) {
      setSelectedClassId(initialClassId);
      setTab('classes');
    }
    onConsumeInitialClassId?.();
  }, [initialClassId, loading, classes, onConsumeInitialClassId]);

  useEffect(() => {
    setEditingClass(false);
    setConfirmDeleteClassId(null);
    setConfirmRemoveMemberUid(null);
    setEditingTestId(null);
    setSelectedTestId(null);
    setSubmissions([]);
    if (selectedClass) {
      setEditClassName(selectedClass.name);
      setEditClassDesc(selectedClass.description);
      setEditClassNotice(selectedClass.notice);
      setEditClassGrade(normalizeGradeLevel(selectedClass.gradeLevel));
      setTestPickerGradeOnly(Boolean(selectedClass.gradeLevel));
    }
  }, [selectedClass]);

  const selectedClassMembers = useMemo(() => {
    if (!selectedClass) return [];
    return selectedClass.memberUids
      .map((uid) => memberMap[uid])
      .filter((m): m is AdminUserDetail => Boolean(m))
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'de'));
  }, [selectedClass, memberMap]);

  const selectedClassCoTeachers = useMemo(
    () => selectedClassMembers.filter((m) => m.role === 'lehrer' || m.role === 'admin'),
    [selectedClassMembers],
  );

  const selectedClassStudentCount = useMemo(
    () => selectedClassMembers.filter((m) => m.role === 'schueler').length,
    [selectedClassMembers],
  );

  const selectedClassPendingInvites = useMemo(
    () =>
      selectedClass
        ? invites.filter((i) => i.classId === selectedClass.id && i.status === 'pending')
        : [],
    [invites, selectedClass],
  );

  const selectedClassDeclinedInvites = useMemo(
    () =>
      selectedClass
        ? invites.filter((i) => i.classId === selectedClass.id && i.status === 'declined')
        : [],
    [invites, selectedClass],
  );

  const currentClassTests = useMemo(
    () => (selectedClass ? testsByClass[selectedClass.id] ?? [] : []),
    [selectedClass, testsByClass],
  );

  const selectedTest = useMemo(
    () => currentClassTests.find((t) => t.id === selectedTestId) ?? null,
    [currentClassTests, selectedTestId],
  );

  const loadTestsForSelectedClass = useCallback(async (classId: string) => {
    setLoadingTests(true);
    const res = await cloudListClassTests(classId);
    setLoadingTests(false);
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    setTestsByClass((prev) => ({...prev, [classId]: res.tests}));
  }, []);

  const loadSubmissionsForTest = useCallback(async (classId: string, testId: string) => {
    setLoadingSubmissions(true);
    setPanelError(null);
    const res = await cloudListTestSubmissions(classId, testId);
    setLoadingSubmissions(false);
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    setSubmissions(res.submissions);
  }, []);

  // KPIs
  const kpis = useMemo(() => {
    const uniqueStudents = new Set<string>();
    for (const c of classes) {
      for (const uid of c.memberUids) uniqueStudents.add(uid);
    }
    const pendingCount = invites.filter((i) => i.status === 'pending').length;
    const allTests = Object.values(testsByClass).flat();
    const openTests = allTests.filter((t) => t.status === 'open').length;
    return {
      classCount: classes.length,
      studentCount: uniqueStudents.size,
      pendingCount,
      openTests,
      totalTests: allTests.length,
    };
  }, [classes, invites, testsByClass]);

  // Analytics calculations
  const analyticsUsers = useMemo<AdminUserDetail[]>(() => {
    if (analyticsScope === 'all_users' && isAdmin) {
      return allPlatformUsers;
    }
    if (analyticsScope === 'all_classes') {
      return Object.values(memberMap);
    }
    return selectedClassMembers;
  }, [analyticsScope, isAdmin, allPlatformUsers, memberMap, selectedClassMembers]);

  const leaderboard = useMemo(
    () =>
      [...analyticsUsers].sort(
        (a, b) =>
          b.points - a.points ||
          b.solved - a.solved ||
          a.displayName.localeCompare(b.displayName, 'de'),
      ),
    [analyticsUsers],
  );

  const mistakeHotspots = useMemo(() => {
    const map = new Map<
      string,
      {category: string; item: string; questionIndex: number; count: number}
    >();
    for (const acc of analyticsUsers) {
      for (const m of acc.mistakeLog) {
        const key = `${m.category}::${m.item}::${m.questionIndex}`;
        const cur = map.get(key);
        if (cur) cur.count++;
        else map.set(key, {...m, count: 1});
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  }, [analyticsUsers]);

  const totalAnalyticsMistakes = useMemo(
    () => analyticsUsers.reduce((s, a) => s + a.mistakesCount, 0),
    [analyticsUsers],
  );

  const categoryAnalytics = useMemo(() => {
    return catalog.map((group) => {
      const totalQuestions = group.items.reduce((s, it) => s + questionCount(group.name, it), 0);
      let solvedAcross = 0;
      let mistakesAcross = 0;
      for (const acc of analyticsUsers) {
        for (const it of group.items) {
          solvedAcross += Math.min(
            questionCount(group.name, it),
            acc.topicProgress[slug(it)] || 0,
          );
        }
        for (const m of acc.mistakeLog) {
          if (m.category === group.name) mistakesAcross++;
        }
      }
      const maxPossible = Math.max(1, totalQuestions * Math.max(1, analyticsUsers.length));
      const pct =
        analyticsUsers.length === 0
          ? 0
          : Math.min(100, Math.round((solvedAcross / maxPossible) * 100));
      return {
        name: group.name,
        topicsCount: group.items.length,
        totalQuestions,
        solvedAcross,
        mistakesAcross,
        pct,
      };
    });
  }, [analyticsUsers]);

  const totalCatalogQuestions = useMemo(
    () =>
      catalog.reduce(
        (s, c) => s + c.items.reduce((qs, it) => qs + questionCount(c.name, it), 0),
        0,
      ),
    [],
  );

  const filteredCatalog = useMemo(() => {
    const q = catalogFilter.trim().toLocaleLowerCase('de');
    if (!q) return catalog;
    return catalog
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (it) =>
            g.name.toLocaleLowerCase('de').includes(q) ||
            it.toLocaleLowerCase('de').includes(q),
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [catalogFilter]);

  const filteredPickerCatalog = useMemo(() => {
    const q = topicPickerFilter.trim().toLocaleLowerCase('de');
    const classGrade = normalizeGradeLevel(selectedClass?.gradeLevel);
    const applyGradeFilter = Boolean(classGrade && testPickerGradeOnly && !q);
    return catalog
      .filter((g) => g.name !== 'Formelsammlung' && g.name !== 'Rechner')
      .map((g) => ({
        ...g,
        items: g.items.filter((it) => {
          if (q) {
            return (
              g.name.toLocaleLowerCase('de').includes(q) ||
              it.toLocaleLowerCase('de').includes(q)
            );
          }
          if (applyGradeFilter) {
            return isTopicInGradeScope(g.name, it, classGrade, 'upTo');
          }
          return true;
        }),
      }))
      .filter((g) => g.items.length > 0);
  }, [topicPickerFilter, selectedClass?.gradeLevel, testPickerGradeOnly]);

  const selectedTestStats = useMemo(() => {
    if (!selectedTest) return null;
    const count = submissions.length;
    const avgPct = count
      ? Math.round(submissions.reduce((s, x) => s + x.scorePercent, 0) / count)
      : 0;
    const avgGrade = count
      ? (submissions.reduce((s, x) => s + x.grade, 0) / count).toFixed(1).replace('.', ',')
      : '—';
    const passed = submissions.filter((x) => x.grade <= 4).length;
    const submittedUids = new Set(submissions.map((s) => s.studentUid));
    const missingMembers = selectedClassMembers.filter(
      (m) => m.role === 'schueler' && !submittedUids.has(m.id),
    );

    const questionBreakdown = selectedTest.questions.map((ref, idx) => {
      const qs = getQuestions(ref.category, ref.item);
      const q = qs[ref.questionIndex] ?? qs[0];
      let correct = 0;
      for (const sub of submissions) {
        if (q && sub.answers[idx] === q.correct) correct++;
      }
      const pct = count ? Math.round((correct / count) * 100) : 0;
      return {
        index: idx,
        category: ref.category,
        item: ref.item,
        label: q
          ? q.expression ||
            (q.story ? (q.story.length > 72 ? `${q.story.slice(0, 71)}…` : q.story) : q.prompt)
          : `Aufgabe ${idx + 1}`,
        correct,
        pct,
      };
    });

    return {count, avgPct, avgGrade, passed, missingMembers, questionBreakdown};
  }, [selectedTest, submissions, selectedClassMembers]);

  if (!user || !canAccess) {
    return (
      <section className="atelier-card rounded-[22px] p-8 text-center space-y-3">
        <GraduationCap className="w-7 h-7 text-indigo-math mx-auto" aria-hidden="true" />
        <h2 className="font-display font-bold text-lg text-ink">Lehrer-Zugriff erforderlich</h2>
        <p className="text-sm text-ink-muted">
          Dieser Bereich steht nur Lehrkräften und Admins zur Verfügung.
        </p>
        <button
          type="button"
          onClick={onBackHome}
          className="h-10 px-4 rounded-xl bg-ink text-white text-xs font-semibold"
        >
          Zurück zur Übersicht
        </button>
      </section>
    );
  }

  // === Handlers ===

  const handleCreateClass = async (payload: {
    name: string;
    description: string;
    gradeLevel: GradeLevel | null;
    inviteStudentIds: string[];
    newStudents: PendingNewStudentDraft[];
  }) => {
    setPanelError(null);
    setCreateClassBusy(true);
    const res = await cloudCreateClassroom({
      teacherUid: user.id,
      teacherName: user.displayName,
      name: payload.name,
      description: payload.description,
      gradeLevel: payload.gradeLevel,
    });
    if (!res.ok) {
      setCreateClassBusy(false);
      setPanelError(res.error);
      return;
    }

    let createdClass = res.classroom;
    const sentInvites: ClassInvite[] = [];
    const createdAccounts: AdminUserDetail[] = [];
    const newCreds: CreatedStudentCredential[] = [];
    const directEnrollUids: string[] = [];
    const partialErrors: string[] = [];

    // 1) Send invitations to selected existing students
    if (payload.inviteStudentIds.length > 0) {
      const studentLookup = new Map(allStudents.map((s) => [s.id, s]));
      for (const uid of payload.inviteStudentIds) {
        const student = studentLookup.get(uid);
        if (!student) continue;
        const invRes = await cloudInviteStudentByAccount(createdClass, student, user.displayName);
        if (invRes.ok) {
          sentInvites.push(invRes.invite);
        } else {
          partialErrors.push(`Einladung @${student.username}: ${invRes.error}`);
        }
      }
    }

    // 2) Create any queued brand-new student accounts
    for (const draft of payload.newStudents) {
      const accRes = await cloudTeacherCreateStudent(user.id, user.username, user.role, {
        username: draft.username,
        displayName: draft.displayName,
        password: draft.password,
        email: draft.email || undefined,
        gradeLevel: createdClass.gradeLevel ?? null,
      });
      if (!accRes.ok) {
        partialErrors.push(`Neues Konto @${draft.username}: ${accRes.error}`);
        continue;
      }
      createdAccounts.push(accRes.account);
      if (draft.enrollDirectly) {
        directEnrollUids.push(accRes.account.id);
        newCreds.push({
          className: createdClass.name,
          displayName: accRes.account.displayName,
          username: accRes.account.username,
          loginIdentifier: draft.email || accRes.account.username,
          password: draft.password,
          enrollmentMode: 'direct',
        });
      } else {
        const invRes = await cloudInviteStudentByAccount(
          createdClass,
          accRes.account,
          user.displayName,
        );
        if (invRes.ok) {
          sentInvites.push(invRes.invite);
        } else {
          partialErrors.push(`Einladung @${accRes.account.username}: ${invRes.error}`);
        }
        newCreds.push({
          className: createdClass.name,
          displayName: accRes.account.displayName,
          username: accRes.account.username,
          loginIdentifier: draft.email || accRes.account.username,
          password: draft.password,
          enrollmentMode: 'invited',
        });
      }
    }

    // 3) Directly enroll newly created student accounts where requested
    if (directEnrollUids.length > 0) {
      const enrollRes = await cloudAddStudentsToClass(createdClass, directEnrollUids);
      if (enrollRes.ok) {
        createdClass = enrollRes.classroom;
      } else {
        partialErrors.push(`Direktaufnahme: ${enrollRes.error}`);
      }
    }

    setCreateClassBusy(false);

    setClasses((prev) => [createdClass, ...prev]);
    setTestsByClass((prev) => ({...prev, [createdClass.id]: []}));
    if (sentInvites.length > 0) {
      const sentIds = new Set(sentInvites.map((i) => i.id));
      setInvites((prev) => [...sentInvites, ...prev.filter((i) => !sentIds.has(i.id))]);
    }
    if (createdAccounts.length > 0) {
      setAllStudents((prev) =>
        [...prev, ...createdAccounts].sort((a, b) => a.displayName.localeCompare(b.displayName, 'de')),
      );
      setMemberMap((prev) => {
        const next = {...prev};
        for (const acc of createdAccounts) {
          if (createdClass.memberUids.includes(acc.id)) {
            next[acc.id] = acc;
          }
        }
        return next;
      });
    }
    if (newCreds.length > 0) {
      setCreatedCredentials((prev) => [...newCreds, ...prev]);
    }
    setSelectedClassId(createdClass.id);
    setCreateClassOpen(false);

    if (partialErrors.length > 0) {
      setPanelError(
        `Klasse „${createdClass.name}“ wurde erstellt, aber es gab Hinweise: ${partialErrors.join(' · ')}`,
      );
    }

    const summaryParts: string[] = [];
    if (sentInvites.length > 0) {
      summaryParts.push(
        `${sentInvites.length} ${sentInvites.length === 1 ? 'Einladung' : 'Einladungen'}`,
      );
    }
    if (createdAccounts.length > 0) {
      summaryParts.push(
        `${createdAccounts.length} ${createdAccounts.length === 1 ? 'neues Konto' : 'neue Konten'}`,
      );
    }
    onNotify(
      summaryParts.length > 0
        ? `Klasse „${createdClass.name}“ erstellt (${summaryParts.join(', ')}).`
        : `Klasse „${createdClass.name}“ erstellt.`,
    );
  };

  const handleQuickClassGradeChange = async (nextGrade: GradeLevel | null) => {
    if (!selectedClass) return;
    setPanelError(null);
    setQuickGradeBusy(true);
    const res = await cloudUpdateClassroom(selectedClass.id, {gradeLevel: nextGrade});
    setQuickGradeBusy(false);
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    setClasses((prev) => prev.map((c) => (c.id === selectedClass.id ? res.classroom : c)));
    setEditClassGrade(normalizeGradeLevel(res.classroom.gradeLevel));
    onDataChanged?.();
    onNotify(
      res.classroom.gradeLevel
        ? `Jahrgang für „${res.classroom.name}“ auf ${formatGradeLabel(res.classroom.gradeLevel)} gesetzt – alle Lernenden erhalten passende Aufgaben.`
        : `Fester Jahrgang für „${res.classroom.name}“ aufgehoben.`,
    );
  };

  const handleSaveClassEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass) return;
    setPanelError(null);
    setEditClassBusy(true);
    const res = await cloudUpdateClassroom(selectedClass.id, {
      name: editClassName,
      description: editClassDesc,
      notice: editClassNotice,
      gradeLevel: editClassGrade,
    });
    setEditClassBusy(false);
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    setClasses((prev) => prev.map((c) => (c.id === selectedClass.id ? res.classroom : c)));
    setEditingClass(false);
    onDataChanged?.();
    onNotify(`Klasse „${res.classroom.name}“ gespeichert.`);
  };

  const handleDeleteClass = async (cls: Classroom) => {
    setPanelError(null);
    const res = await cloudDeleteClassroom(cls, user.id);
    setConfirmDeleteClassId(null);
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    setClasses((prev) => {
      const next = prev.filter((c) => c.id !== cls.id);
      setSelectedClassId(next[0]?.id ?? null);
      return next;
    });
    setInvites((prev) => prev.filter((i) => i.classId !== cls.id));
    setTestsByClass((prev) => {
      const copy = {...prev};
      delete copy[cls.id];
      return copy;
    });
    onDataChanged?.();
    onNotify(`Klasse „${cls.name}“ gelöscht.`);
  };

  const handleInviteStudentAccount = async (student: AdminUserDetail) => {
    if (!selectedClass) return;
    setPanelError(null);
    setBusyStudentIds((prev) => ({...prev, [student.id]: true}));
    const res = await cloudInviteStudentByAccount(selectedClass, student, user.displayName);
    setBusyStudentIds((prev) => ({...prev, [student.id]: false}));
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    setInvites((prev) => [res.invite, ...prev.filter((i) => i.id !== res.invite.id)]);
    onNotify(
      student.role === 'lehrer'
        ? `Einladung an ${res.invite.studentDisplayName} (@${res.invite.studentUsername}) als Co-Lehrkraft gesendet.`
        : `Einladung an ${res.invite.studentDisplayName} (@${res.invite.studentUsername}) gesendet.`,
    );
  };

  const handleDirectAddAccount = async (account: AdminUserDetail) => {
    if (!selectedClass) return;
    setPanelError(null);
    setBusyStudentIds((prev) => ({...prev, [account.id]: true}));
    const enrollRes = await cloudAddStudentsToClass(selectedClass, [account.id]);
    if (!enrollRes.ok) {
      setBusyStudentIds((prev) => ({...prev, [account.id]: false}));
      setPanelError(enrollRes.error);
      return;
    }
    const existingInvite = invites.find(
      (i) => i.classId === selectedClass.id && i.studentUid === account.id,
    );
    if (existingInvite) {
      await cloudCancelClassInvite(existingInvite.id).catch(() => null);
      setInvites((prev) => prev.filter((i) => i.id !== existingInvite.id));
    }
    setBusyStudentIds((prev) => ({...prev, [account.id]: false}));
    setClasses((prev) =>
      prev.map((c) => (c.id === selectedClass.id ? enrollRes.classroom : c)),
    );
    setMemberMap((prev) => ({...prev, [account.id]: account}));
    onDataChanged?.();
    onNotify(
      account.role === 'lehrer'
        ? `${account.displayName} direkt als Co-Lehrkraft in „${selectedClass.name}“ aufgenommen.`
        : `${account.displayName} direkt in „${selectedClass.name}“ aufgenommen.`,
    );
  };

  const handleInviteByExactName = async (rawName: string) => {
    if (!selectedClass) return;
    const raw = rawName.trim();
    if (!raw) {
      setPanelError('Bitte gib einen Benutzernamen oder Anzeigenamen ein.');
      return;
    }
    setPanelError(null);
    const res = await cloudInviteStudentToClass(selectedClass, raw, user.displayName);
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    setInvites((prev) => [res.invite, ...prev.filter((i) => i.id !== res.invite.id)]);
    onNotify(
      `Einladung an ${res.invite.studentDisplayName} (@${res.invite.studentUsername}) gesendet.`,
    );
  };

  const handleCreateInlineStudent = async (payload: {
    displayName: string;
    username: string;
    password: string;
    email: string;
    enrollDirectly: boolean;
  }): Promise<boolean> => {
    if (!selectedClass) return false;
    setPanelError(null);
    const accRes = await cloudTeacherCreateStudent(user.id, user.username, user.role, {
      username: payload.username,
      displayName: payload.displayName,
      password: payload.password,
      email: payload.email || undefined,
      gradeLevel: selectedClass.gradeLevel ?? null,
    });
    if (!accRes.ok) {
      setPanelError(accRes.error);
      return false;
    }

    const account = accRes.account;
    setAllStudents((prev) =>
      [...prev, account].sort((a, b) => a.displayName.localeCompare(b.displayName, 'de')),
    );

    let mode: 'direct' | 'invited' = payload.enrollDirectly ? 'direct' : 'invited';
    if (payload.enrollDirectly) {
      const enrollRes = await cloudAddStudentsToClass(selectedClass, [account.id]);
      if (enrollRes.ok) {
        setClasses((prev) =>
          prev.map((c) => (c.id === selectedClass.id ? enrollRes.classroom : c)),
        );
        setMemberMap((prev) => ({...prev, [account.id]: account}));
      } else {
        setPanelError(
          `Konto @${account.username} wurde erstellt, aber Direktaufnahme fehlgeschlagen: ${enrollRes.error}`,
        );
      }
    } else {
      const invRes = await cloudInviteStudentByAccount(selectedClass, account, user.displayName);
      if (invRes.ok) {
        setInvites((prev) => [invRes.invite, ...prev.filter((i) => i.id !== invRes.invite.id)]);
      } else {
        setPanelError(
          `Konto @${account.username} wurde erstellt, aber Einladung fehlgeschlagen: ${invRes.error}`,
        );
      }
      mode = 'invited';
    }

    setCreatedCredentials((prev) => [
      {
        className: selectedClass.name,
        displayName: account.displayName,
        username: account.username,
        loginIdentifier: payload.email || account.username,
        password: payload.password,
        enrollmentMode: mode,
      },
      ...prev,
    ]);
    onNotify(
      mode === 'direct'
        ? `Konto ${account.displayName} (@${account.username}) erstellt und direkt in „${selectedClass.name}“ aufgenommen.`
        : `Konto ${account.displayName} (@${account.username}) erstellt und eingeladen.`,
    );
    return true;
  };

  const handleCancelInvite = async (inv: ClassInvite) => {
    setPanelError(null);
    setBusyStudentIds((prev) => ({...prev, [inv.studentUid]: true}));
    const res = await cloudCancelClassInvite(inv.id);
    setBusyStudentIds((prev) => ({...prev, [inv.studentUid]: false}));
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    setInvites((prev) => prev.filter((i) => i.id !== inv.id));
    onNotify(`Einladung an @${inv.studentUsername} zurückgezogen.`);
  };

  const handleRemoveMember = async (member: AdminUserDetail) => {
    if (!selectedClass) return;
    setPanelError(null);
    const res = await cloudRemoveStudentFromClass(selectedClass, member.id);
    setConfirmRemoveMemberUid(null);
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    const isSelfLeave = member.id === user.id;
    const losesAccess =
      isSelfLeave &&
      selectedClass.teacherUid !== user.id &&
      !(isAdmin && showAllClassesAsAdmin);
    if (losesAccess) {
      setClasses((prev) => {
        const next = prev.filter((c) => c.id !== selectedClass.id);
        setSelectedClassId(next[0]?.id ?? null);
        return next;
      });
      setInvites((prev) => prev.filter((i) => i.classId !== selectedClass.id));
      setTestsByClass((prev) => {
        const copy = {...prev};
        delete copy[selectedClass.id];
        return copy;
      });
    } else {
      setClasses((prev) => prev.map((c) => (c.id === selectedClass.id ? res.classroom : c)));
    }
    if (isSelfLeave) {
      onDataChanged?.();
      onNotify(`Du hast „${selectedClass.name}“ verlassen.`);
    } else {
      onNotify(`${member.displayName} aus „${selectedClass.name}“ entfernt.`);
    }
  };

  const handleExportRosterCsv = () => {
    if (!selectedClass) return;
    downloadCsv(
      `klasse-${slug(selectedClass.name)}-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Anzeigename', 'Benutzername', 'Punkte', 'Geloest', 'Streak (Tage)', 'Offene Fehler'],
      selectedClassMembers.map((m) => [
        m.displayName,
        `@${m.username}`,
        m.points,
        m.solved,
        m.streakDays,
        m.mistakesCount,
      ]),
    );
    onNotify('Klassenliste als CSV exportiert.');
  };

  const toggleTopicSelection = (category: string, item: string) => {
    setSelectedTopics((prev) => {
      const exists = prev.some((t) => t.category === category && t.item === item);
      if (exists) return prev.filter((t) => !(t.category === category && t.item === item));
      if (prev.length >= 10) {
        setPanelError('Du kannst maximal 10 Themen pro Klassentest auswählen.');
        return prev;
      }
      return [...prev, {category, item}];
    });
  };

  const handleCreateTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass) return;
    setPanelError(null);
    setCreateTestBusy(true);
    const res = await cloudCreateClassTest({
      classroom: selectedClass,
      authorName: user.displayName,
      title: testTitle,
      description: testDesc,
      topics: selectedTopics,
      questionCount: testQuestionCount,
      timeLimitMinutes: testTimeLimit,
    });
    setCreateTestBusy(false);
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    setTestsByClass((prev) => ({
      ...prev,
      [selectedClass.id]: [res.test, ...(prev[selectedClass.id] ?? [])],
    }));
    setTestTitle('');
    setTestDesc('');
    setSelectedTopics([]);
    setCreateTestOpen(false);
    onDataChanged?.();
    onNotify(`Klassentest „${res.test.title}“ veröffentlicht.`);
  };

  const startEditTest = (test: ClassTest) => {
    if (editingTestId === test.id) {
      setEditingTestId(null);
      return;
    }
    setEditingTestId(test.id);
    setEditTestTitle(test.title);
    setEditTestDesc(test.description);
    setEditTestTimeLimit(test.timeLimitMinutes);
  };

  const handleSaveTestEdit = async (e: React.FormEvent, test: ClassTest) => {
    e.preventDefault();
    setPanelError(null);
    setEditTestBusy(true);
    const res = await cloudUpdateClassTest(test.classId, test.id, {
      title: editTestTitle,
      description: editTestDesc,
      timeLimitMinutes: editTestTimeLimit,
    });
    setEditTestBusy(false);
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    setTestsByClass((prev) => ({
      ...prev,
      [test.classId]: (prev[test.classId] ?? []).map((item) =>
        item.id === test.id
          ? {
              ...item,
              title: res.title,
              description: res.description,
              timeLimitMinutes: res.timeLimitMinutes,
            }
          : item,
      ),
    }));
    setEditingTestId(null);
    onNotify(`Klassentest „${res.title}“ aktualisiert.`);
  };

  const handleToggleTestStatus = async (test: ClassTest) => {
    setPanelError(null);
    const nextStatus = test.status === 'open' ? 'closed' : 'open';
    const res = await cloudSetClassTestStatus(test.classId, test.id, nextStatus);
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    setTestsByClass((prev) => ({
      ...prev,
      [test.classId]: (prev[test.classId] ?? []).map((t) =>
        t.id === test.id ? {...t, status: nextStatus} : t,
      ),
    }));
    onDataChanged?.();
    onNotify(
      nextStatus === 'open'
        ? `Test „${test.title}“ wieder geöffnet.`
        : `Test „${test.title}“ geschlossen.`,
    );
  };

  const handleDeleteTest = async (test: ClassTest) => {
    setPanelError(null);
    const res = await cloudDeleteClassTest(test.classId, test.id);
    setConfirmDeleteTestId(null);
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    setTestsByClass((prev) => ({
      ...prev,
      [test.classId]: (prev[test.classId] ?? []).filter((t) => t.id !== test.id),
    }));
    if (editingTestId === test.id) {
      setEditingTestId(null);
    }
    if (selectedTestId === test.id) {
      setSelectedTestId(null);
      setSubmissions([]);
    }
    onDataChanged?.();
    onNotify(`Klassentest „${test.title}“ gelöscht.`);
  };

  const handleAllowRetake = async (sub: ClassTestSubmission) => {
    if (!selectedTest) return;
    setPanelError(null);
    const res = await cloudDeleteTestSubmission(
      selectedTest.classId,
      selectedTest.id,
      sub.studentUid,
    );
    setConfirmRetakeUid(null);
    if (!res.ok) {
      setPanelError(res.error);
      return;
    }
    setSubmissions((prev) => prev.filter((s) => s.studentUid !== sub.studentUid));
    onNotify(`${sub.studentDisplayName} darf den Test erneut schreiben.`);
  };

  const handleExportTestCsv = () => {
    if (!selectedTest) return;
    downloadCsv(
      `klassentest-${slug(selectedTest.title)}-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Anzeigename', 'Benutzername', 'Richtig', 'Gesamt', 'Prozent', 'Note', 'Bewertung', 'Dauer (Sek)', 'Abgabe'],
      submissions.map((s) => [
        s.studentDisplayName,
        `@${s.studentUsername}`,
        s.correctCount,
        s.totalCount,
        `${s.scorePercent}%`,
        s.grade,
        GRADE_LABELS[s.grade] ?? '',
        s.durationSeconds,
        formatDateTime(s.submittedAt),
      ]),
    );
    onNotify('Testergebnisse als CSV exportiert.');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-ink-subtle mb-2">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1 hover:text-ink transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Übersicht</span>
            </button>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-ink-muted">Lehrer-Panel</span>
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-ink">
            Lehrer-Panel · Klassen & Tests
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Klassen anlegen, Lernende per Benutzer- oder Anzeigenamen einladen, Klassentests
            erstellen und Lernstände auswerten.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isAdmin && onOpenAdminPanel && (
            <button
              type="button"
              onClick={onOpenAdminPanel}
              className="h-10 px-3.5 rounded-xl border border-accent/30 bg-accent-soft hover:bg-accent-soft/80 text-xs font-semibold text-accent inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Admin-Panel ↗</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              void loadClassesAndInvites();
              void loadAllStudents();
              if (selectedTest) {
                void loadSubmissionsForTest(selectedTest.classId, selectedTest.id);
              }
              onNotify('Daten aktualisiert.');
            }}
            className="h-10 px-3.5 rounded-xl glass-control text-xs font-semibold text-ink inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Aktualisieren</span>
          </button>
        </div>
      </section>

      {/* 4 Overview KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <article className="atelier-card rounded-[20px] p-4">
          <span className="text-[11px] font-medium text-ink-subtle block mb-1">
            {isAdmin && showAllClassesAsAdmin ? 'Alle Klassen' : 'Meine Klassen'}
          </span>
          <strong className="block font-display text-2xl font-extrabold text-ink tabular-nums">
            {kpis.classCount}
          </strong>
          <span className="text-[11px] text-ink-muted mt-1 block">
            {selectedClass ? `Aktiv: ${selectedClass.name}` : 'Noch keine Klasse'}
          </span>
        </article>

        <article className="atelier-card rounded-[20px] p-4">
          <span className="text-[11px] font-medium text-ink-subtle block mb-1">
            Mitglieder in Klassen
          </span>
          <strong className="block font-display text-2xl font-extrabold text-ink tabular-nums">
            {kpis.studentCount}
          </strong>
          <span className="text-[11px] text-ink-muted mt-1 block tabular-nums">
            {selectedClass ? `${selectedClass.memberUids.length} in aktueller Klasse` : '—'}
          </span>
        </article>

        <article className="atelier-card rounded-[20px] p-4">
          <span className="text-[11px] font-medium text-ink-subtle block mb-1">
            Offene Einladungen
          </span>
          <strong className="block font-display text-2xl font-extrabold text-ink tabular-nums">
            {kpis.pendingCount}
          </strong>
          <span className="text-[11px] text-ink-muted mt-1 block">Warten auf Annahme</span>
        </article>

        <article className="atelier-card rounded-[20px] p-4">
          <span className="text-[11px] font-medium text-ink-subtle block mb-1">
            Aktive Klassentests
          </span>
          <strong className="block font-display text-2xl font-extrabold text-ink tabular-nums">
            {kpis.openTests}
          </strong>
          <span className="text-[11px] text-ink-muted mt-1 block tabular-nums">
            {kpis.totalTests} {kpis.totalTests === 1 ? 'Test' : 'Tests'} insgesamt
          </span>
        </article>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 min-w-0 max-w-full">
        <GlassSegmentedControl
          ariaLabel="Lehrerbereich-Ansicht"
          size="md"
          tone="light"
          value={tab}
          onChange={(next) => setTab(next)}
          options={[
            {
              value: 'classes',
              label: 'Klassen & Einladungen',
              icon: <Users className="w-3.5 h-3.5" aria-hidden="true" />,
            },
            {
              value: 'tests',
              label: 'Klassentests',
              icon: <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />,
            },
            {
              value: 'analytics',
              label: 'Klassen-Analyse',
              icon: <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />,
            },
            {
              value: 'catalog',
              label: 'Themenkatalog',
              icon: <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />,
            },
          ]}
        />

        {isAdmin && (tab === 'classes' || tab === 'tests') && (
          <label className="inline-flex items-center gap-2 text-xs text-ink-muted cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showAllClassesAsAdmin}
              onChange={(e) => setShowAllClassesAsAdmin(e.target.checked)}
              className="w-4 h-4 rounded border-border accent-accent"
            />
            <span>Klassen aller Lehrkräfte anzeigen</span>
          </label>
        )}
      </div>

      {panelError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-coral-soft px-4 py-3 text-xs text-coral-err flex items-start justify-between gap-3"
        >
          <span className="inline-flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{panelError}</span>
          </span>
          <button
            type="button"
            onClick={() => setPanelError(null)}
            aria-label="Fehlermeldung schließen"
            className="text-coral-err hover:opacity-75 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: CLASSES & INVITATIONS */}
      {tab === 'classes' && (
        <div className="space-y-5">
          {/* Class selector bar + Create button */}
          <section className="atelier-card rounded-[22px] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-base text-ink">Deine Klassen</h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Wähle eine Klasse aus oder lege eine neue Lerngruppe an.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateClassOpen((v) => !v)}
                className="h-10 px-3.5 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Neue Klasse</span>
              </button>
            </div>

            {createClassOpen && (
              <CreateClassWizard
                currentUserId={user.id}
                allStudents={allStudents}
                loadingStudents={loadingStudents}
                studentsError={studentsError}
                onReloadStudents={() => void loadAllStudents()}
                busy={createClassBusy}
                onCancel={() => setCreateClassOpen(false)}
                onSubmit={handleCreateClass}
              />
            )}

            {loading && classes.length === 0 ? (
              <p className="text-xs text-ink-subtle py-6 text-center">Klassen werden geladen …</p>
            ) : classes.length === 0 ? (
              <div className="bg-canvas border border-dashed border-border-strong rounded-xl p-8 text-center space-y-2">
                <GraduationCap className="w-6 h-6 text-indigo-math mx-auto" aria-hidden="true" />
                <p className="text-sm font-semibold text-ink">Noch keine Klasse vorhanden</p>
                <p className="text-xs text-ink-muted max-w-md mx-auto">
                  Erstelle deine erste Klasse, um Schülerinnen und Schüler per Benutzernamen oder
                  Anzeigenamen einzuladen und Klassentests zu schreiben.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {classes.map((cls) => {
                  const active = cls.id === selectedClassId;
                  const pend = invites.filter(
                    (i) => i.classId === cls.id && i.status === 'pending',
                  ).length;
                  const openT = (testsByClass[cls.id] ?? []).filter(
                    (t) => t.status === 'open',
                  ).length;
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => setSelectedClassId(cls.id)}
                      className={`text-left rounded-xl border p-3.5 transition-all ${
                        active
                          ? 'bg-accent-soft/60 border-accent text-ink'
                          : 'bg-canvas border-border hover:border-border-strong text-ink'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <strong className="font-display font-bold text-sm truncate">
                          {cls.name}
                        </strong>
                        <div className="flex items-center gap-1 shrink-0">
                          {cls.gradeLevel && (
                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-soft text-emerald-ok border border-emerald-200 text-[10px] font-semibold whitespace-nowrap">
                              {formatGradeShort(cls.gradeLevel)}
                            </span>
                          )}
                          {cls.teacherUid !== user.id &&
                            (cls.memberUids.includes(user.id) ? (
                              <span className="px-1.5 py-0.5 rounded-md bg-indigo-soft text-indigo-math border border-indigo-math/25 text-[10px] font-semibold whitespace-nowrap">
                                Co-Lehrkraft
                              </span>
                            ) : (
                              <span className="text-[10px] font-medium text-ink-subtle truncate max-w-[100px]">
                                {cls.teacherName}
                              </span>
                            ))}
                        </div>
                      </div>
                      {cls.teacherUid !== user.id && cls.memberUids.includes(user.id) && (
                        <p className="text-[10px] text-ink-subtle truncate mt-0.5">
                          Erstellt von {cls.teacherName}
                        </p>
                      )}
                      {cls.description && (
                        <p className="text-[11px] text-ink-muted truncate mt-0.5">
                          {cls.description}
                        </p>
                      )}
                      <div className="mt-2.5 flex items-center gap-3 text-[11px] font-mono tabular-nums text-ink-subtle">
                        <span>
                          {cls.memberUids.length}{' '}
                          {cls.memberUids.length === 1 ? 'Mitglied' : 'Mitglieder'}
                        </span>
                        {pend > 0 && <span className="text-accent">{pend} offen</span>}
                        {openT > 0 && <span className="text-indigo-math">{openT} Test(s)</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Newly created student account credentials banner */}
          <CreatedCredentialsBanner
            credentials={createdCredentials}
            onDismiss={() => setCreatedCredentials([])}
            onNotify={onNotify}
          />

          {/* Active class details, invitations & roster */}
          {selectedClass && (
            <div className="space-y-5">
              {/* Class header + edit notice */}
              <section className="atelier-card rounded-[22px] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase block mb-1">
                      Ausgewählte Klasse ·{' '}
                      {selectedClassCoTeachers.length > 0
                        ? `Lehrkräfte: ${[
                            selectedClass.teacherName,
                            ...selectedClassCoTeachers.map((t) => t.displayName),
                          ].join(', ')}`
                        : `Lehrkraft: ${selectedClass.teacherName}`}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display font-extrabold text-xl text-ink">
                        {selectedClass.name}
                      </h3>
                      {selectedClass.gradeLevel && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-soft text-emerald-ok border border-emerald-200 text-[11px] font-semibold whitespace-nowrap">
                          {formatGradeLabel(selectedClass.gradeLevel)}
                        </span>
                      )}
                      {selectedClass.teacherUid !== user.id &&
                        selectedClass.memberUids.includes(user.id) && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-indigo-soft text-indigo-math border border-indigo-math/25 text-[10px] font-semibold whitespace-nowrap">
                            Co-Lehrkraft · volle Rechte
                          </span>
                        )}
                    </div>
                    {selectedClass.description && (
                      <p className="text-xs text-ink-muted mt-1">{selectedClass.description}</p>
                    )}
                    <p className="text-[11px] text-ink-subtle mt-1">
                      {selectedClass.gradeLevel
                        ? `Alle Schüler in dieser Klasse erhalten automatisch Themen & Aufgaben bis ${formatGradeLabel(selectedClass.gradeLevel)}.`
                        : 'Kein Klassen-Jahrgang gesetzt — Lernende nutzen ihre eigene Einstellung.'}
                    </p>
                    {selectedClass.notice && !editingClass && (
                      <div className="mt-3 rounded-xl bg-indigo-soft border border-indigo-math/20 px-3.5 py-2.5 text-xs text-ink inline-flex items-start gap-2">
                        <Megaphone
                          className="w-3.5 h-3.5 text-indigo-math shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>
                          <strong className="font-semibold">Klassen-Hinweis:</strong>{' '}
                          {selectedClass.notice}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <label className="inline-flex items-center gap-1.5 h-9 rounded-xl border border-border bg-white px-2.5 text-xs text-ink-muted">
                      <GraduationCap className="w-3.5 h-3.5 text-emerald-ok shrink-0" aria-hidden="true" />
                      <span className="sr-only">Jahrgang der Klasse ändern</span>
                      <select
                        value={selectedClass.gradeLevel ?? ''}
                        disabled={quickGradeBusy}
                        onChange={(e) =>
                          void handleQuickClassGradeChange(normalizeGradeLevel(e.target.value))
                        }
                        className="bg-transparent text-xs font-semibold text-ink focus:outline-none cursor-pointer disabled:opacity-60"
                      >
                        <option value="">Jahrgang: Alle</option>
                        {GRADE_LEVELS.map((g) => (
                          <option key={g} value={g}>
                            Klasse {g}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={() => setEditingClass((v) => !v)}
                      className="h-9 px-3 rounded-xl border border-border bg-white hover:bg-surface-muted text-xs font-semibold text-ink inline-flex items-center gap-1.5"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{editingClass ? 'Schließen' : 'Bearbeiten & Hinweis'}</span>
                    </button>
                    {confirmDeleteClassId === selectedClass.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleDeleteClass(selectedClass)}
                          className="h-9 px-3 rounded-xl bg-coral-err text-white text-xs font-semibold"
                        >
                          Wirklich löschen?
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteClassId(null)}
                          className="h-9 px-2.5 rounded-xl border border-border text-xs text-ink-muted"
                        >
                          Abbrechen
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteClassId(selectedClass.id)}
                        className="h-9 px-3 rounded-xl border border-red-200 text-xs font-semibold text-coral-err hover:bg-coral-soft inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Löschen</span>
                      </button>
                    )}
                  </div>
                </div>

                {editingClass && (
                  <form
                    onSubmit={handleSaveClassEdit}
                    className="bg-canvas border border-border rounded-xl p-4 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label
                          htmlFor="editClassName"
                          className="block text-[11px] font-medium text-ink-muted mb-1"
                        >
                          Klassenname
                        </label>
                        <input
                          id="editClassName"
                          type="text"
                          maxLength={60}
                          value={editClassName}
                          onChange={(e) => setEditClassName(e.target.value)}
                          className="w-full h-10 rounded-xl border border-border bg-white px-3 text-xs text-ink focus:outline-none focus:border-accent"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="editClassGrade"
                          className="block text-[11px] font-medium text-ink-muted mb-1"
                        >
                          Jahrgang für alle Schüler
                        </label>
                        <select
                          id="editClassGrade"
                          value={editClassGrade ?? ''}
                          onChange={(e) => setEditClassGrade(normalizeGradeLevel(e.target.value))}
                          className="w-full h-10 rounded-xl border border-border bg-white px-3 text-xs font-medium text-ink focus:outline-none focus:border-accent"
                        >
                          <option value="">Kein fester Jahrgang</option>
                          {GRADE_LEVELS.map((g) => (
                            <option key={g} value={g}>
                              Klasse {g}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor="editClassDesc"
                          className="block text-[11px] font-medium text-ink-muted mb-1"
                        >
                          Beschreibung
                        </label>
                        <input
                          id="editClassDesc"
                          type="text"
                          maxLength={200}
                          value={editClassDesc}
                          onChange={(e) => setEditClassDesc(e.target.value)}
                          className="w-full h-10 rounded-xl border border-border bg-white px-3 text-xs text-ink focus:outline-none focus:border-accent"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="editClassNotice"
                        className="block text-[11px] font-medium text-ink-muted mb-1"
                      >
                        Klassen-Hinweis (für alle Mitglieder sichtbar, optional)
                      </label>
                      <textarea
                        id="editClassNotice"
                        rows={2}
                        maxLength={280}
                        value={editClassNotice}
                        onChange={(e) => setEditClassNotice(e.target.value)}
                        placeholder="z. B. Am Donnerstag schreiben wir den Bruchrechnung-Test!"
                        className="w-full rounded-xl border border-border bg-white p-3 text-xs text-ink focus:outline-none focus:border-accent resize-none"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingClass(false)}
                        className="h-9 px-3 rounded-xl border border-border text-xs text-ink-muted"
                      >
                        Abbrechen
                      </button>
                      <button
                        type="submit"
                        disabled={editClassBusy}
                        className="h-9 px-4 rounded-xl bg-ink text-white hover:bg-ink/90 disabled:opacity-60 text-xs font-semibold"
                      >
                        {editClassBusy ? 'Speichert …' : 'Speichern'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Full student directory invite + inline new student account creator */}
                <ClassStudentInvitePanel
                  currentUserId={user.id}
                  classroom={selectedClass}
                  classInvites={invites.filter((i) => i.classId === selectedClass.id)}
                  allStudents={allStudents}
                  loadingStudents={loadingStudents}
                  studentsError={studentsError}
                  onReloadStudents={() => void loadAllStudents()}
                  busyStudentIds={busyStudentIds}
                  onInviteAccount={handleInviteStudentAccount}
                  onDirectAddAccount={handleDirectAddAccount}
                  onInviteByExactName={handleInviteByExactName}
                  onCancelInvite={handleCancelInvite}
                  onCreateStudent={handleCreateInlineStudent}
                />

                {/* Pending invitations */}
                {selectedClassPendingInvites.length > 0 && (
                  <div className="pt-3 border-t border-border space-y-2">
                    <h4 className="text-xs font-semibold text-ink-muted">
                      Offene Einladungen ({selectedClassPendingInvites.length})
                    </h4>
                    <div className="divide-y divide-border/70 rounded-xl border border-border bg-canvas px-3.5">
                      {selectedClassPendingInvites.map((inv) => (
                        <div
                          key={inv.id}
                          className="py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <strong className="font-semibold text-ink">
                              {inv.studentDisplayName}
                            </strong>{' '}
                            <span className="font-mono text-[11px] text-ink-subtle">
                              @{inv.studentUsername}
                            </span>
                            <span className="text-[11px] text-ink-subtle ml-2">
                              · gesendet {formatDateOnly(inv.updatedAt)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleCancelInvite(inv)}
                            className="text-xs font-medium text-ink-muted hover:text-coral-err whitespace-nowrap shrink-0"
                          >
                            Zurückziehen
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Declined invitations */}
                {selectedClassDeclinedInvites.length > 0 && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowDeclinedInvites((v) => !v)}
                      className="text-[11px] font-medium text-ink-subtle hover:text-ink"
                    >
                      {showDeclinedInvites ? '▾' : '▸'} {selectedClassDeclinedInvites.length}{' '}
                      abgelehnte{' '}
                      {selectedClassDeclinedInvites.length === 1 ? 'Einladung' : 'Einladungen'}
                    </button>
                    {showDeclinedInvites && (
                      <div className="mt-2 divide-y divide-border/70 rounded-xl border border-border bg-canvas px-3.5">
                        {selectedClassDeclinedInvites.map((inv) => (
                          <div
                            key={inv.id}
                            className="py-2 flex items-center justify-between gap-3 text-xs"
                          >
                            <span className="text-ink-muted truncate">
                              {inv.studentDisplayName} (@{inv.studentUsername})
                            </span>
                            <div className="flex items-center gap-3 shrink-0">
                              <button
                                type="button"
                                onClick={() => void handleInviteByExactName(inv.studentUsername)}
                                className="text-[11px] font-semibold text-accent hover:text-accent-hover"
                              >
                                Erneut einladen
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleCancelInvite(inv)}
                                className="text-[11px] text-ink-subtle hover:text-coral-err"
                              >
                                Entfernen
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Roster table */}
              <section className="atelier-card rounded-[22px] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display font-bold text-base text-ink">
                      Klassenliste ({selectedClassMembers.length})
                    </h3>
                    <p className="text-xs text-ink-muted">
                      Alle Lernenden und Co-Lehrkräfte in dieser Klasse.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTab('tests');
                        setCreateTestOpen(true);
                      }}
                      className="h-9 px-3 rounded-xl border border-indigo-math/30 bg-indigo-soft text-indigo-math hover:bg-indigo-soft/80 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Klassentest erstellen</span>
                    </button>
                    {selectedClassMembers.length > 0 && (
                      <button
                        type="button"
                        onClick={handleExportRosterCsv}
                        className="h-9 px-3 rounded-xl border border-border bg-white hover:bg-surface-muted text-xs font-semibold text-ink inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>CSV</span>
                      </button>
                    )}
                  </div>
                </div>

                {selectedClassMembers.length === 0 ? (
                  <p className="text-xs text-ink-subtle py-6 text-center">
                    Noch keine Mitglieder in „{selectedClass.name}“. Lade oben Lernende per
                    Benutzer- oder Anzeigenamen ein.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-border text-[11px] font-semibold text-ink-subtle">
                          <th className="py-2 pr-4">Name</th>
                          <th className="py-2 px-3 text-right">Punkte</th>
                          <th className="py-2 px-3 text-right">Gelöst</th>
                          <th className="py-2 px-3 text-right">Streak</th>
                          <th className="py-2 px-3 text-right">Fehler</th>
                          <th className="py-2 pl-3 text-right">Aktion</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/70">
                        {selectedClassMembers.map((m) => {
                          const isSelf = m.id === user.id;
                          return (
                            <tr key={m.id} className="hover:bg-canvas">
                              <td className="py-2.5 pr-4">
                                <div className="flex flex-wrap items-center gap-1.5 font-semibold text-ink">
                                  <span>{m.displayName}</span>
                                  {isSelf && (
                                    <span className="text-[10px] font-medium text-ink-subtle">
                                      (Du)
                                    </span>
                                  )}
                                  {m.role === 'lehrer' && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-indigo-soft text-indigo-math border border-indigo-math/25 text-[10px] font-semibold">
                                      Lehrer
                                    </span>
                                  )}
                                  {m.role === 'admin' && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-accent-soft text-accent border border-accent/25 text-[10px] font-semibold">
                                      Admin
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] font-mono text-ink-subtle">
                                  @{m.username}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-ink">
                                {m.points}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-ink-muted">
                                {m.solved}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-ink-muted">
                                {m.streakDays}d
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-ink-muted">
                                {m.mistakesCount}
                              </td>
                              <td className="py-2.5 pl-3 text-right">
                                {confirmRemoveMemberUid === m.id ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => void handleRemoveMember(m)}
                                      className="h-7 px-2.5 rounded-lg bg-coral-err text-white text-[11px] font-semibold whitespace-nowrap"
                                    >
                                      {isSelf ? 'Verlassen?' : 'Entfernen?'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmRemoveMemberUid(null)}
                                      className="h-7 px-2 rounded-lg border border-border text-[11px] text-ink-muted"
                                    >
                                      Nein
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRemoveMemberUid(m.id)}
                                    className="h-8 px-2.5 rounded-lg border border-border text-ink-muted hover:text-coral-err hover:border-red-200 inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap"
                                  >
                                    {isSelf ? (
                                      <>
                                        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Verlassen</span>
                                      </>
                                    ) : (
                                      <>
                                        <UserMinus className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Entfernen</span>
                                      </>
                                    )}
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CLASS TESTS */}
      {tab === 'tests' && (
        <div className="space-y-5">
          {classes.length === 0 ? (
            <section className="atelier-card rounded-[22px] p-8 text-center space-y-3">
              <ClipboardCheck className="w-6 h-6 text-indigo-math mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-ink">Erstelle zuerst eine Klasse</p>
              <p className="text-xs text-ink-muted">
                Klassentests werden jeweils für eine Klasse veröffentlicht.
              </p>
              <button
                type="button"
                onClick={() => {
                  setTab('classes');
                  setCreateClassOpen(true);
                }}
                className="h-9 px-4 rounded-xl bg-ink text-white text-xs font-semibold"
              >
                Klasse anlegen
              </button>
            </section>
          ) : (
            <>
              <section className="atelier-card rounded-[22px] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label
                      htmlFor="testClassSelect"
                      className="text-xs font-semibold text-ink-muted"
                    >
                      Klasse:
                    </label>
                    <select
                      id="testClassSelect"
                      value={selectedClassId ?? ''}
                      onChange={(e) => {
                        const cid = e.target.value;
                        setSelectedClassId(cid);
                        if (cid) void loadTestsForSelectedClass(cid);
                      }}
                      className="h-10 rounded-xl border border-border bg-canvas px-3 text-xs font-semibold text-ink focus:outline-none focus:border-accent"
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.memberUids.length}{' '}
                          {c.memberUids.length === 1 ? 'Mitglied' : 'Mitglieder'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCreateTestOpen((v) => !v)}
                    className="h-10 px-3.5 rounded-xl bg-ink text-white hover:bg-ink/90 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Neuer Klassentest</span>
                  </button>
                </div>

                {/* Create test form */}
                {createTestOpen && selectedClass && (
                  <form
                    onSubmit={handleCreateTest}
                    className="bg-canvas border border-border rounded-xl p-4 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-display font-bold text-sm text-ink">
                        Klassentest für „{selectedClass.name}“ zusammenstellen
                      </h3>
                      <button
                        type="button"
                        onClick={() => setCreateTestOpen(false)}
                        className="text-xs text-ink-muted hover:text-ink"
                      >
                        Abbrechen
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="newTestTitle"
                          className="block text-[11px] font-medium text-ink-muted mb-1"
                        >
                          Titel des Tests *
                        </label>
                        <input
                          id="newTestTitle"
                          type="text"
                          maxLength={80}
                          value={testTitle}
                          onChange={(e) => setTestTitle(e.target.value)}
                          placeholder="z. B. Kurztest Bruchrechnung"
                          className="w-full h-10 rounded-xl border border-border bg-white px-3 text-xs text-ink focus:outline-none focus:border-accent"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="newTestCount"
                          className="block text-[11px] font-medium text-ink-muted mb-1"
                        >
                          Anzahl Aufgaben
                        </label>
                        <select
                          id="newTestCount"
                          value={testQuestionCount}
                          onChange={(e) => setTestQuestionCount(Number(e.target.value))}
                          className="w-full h-10 rounded-xl border border-border bg-white px-3 text-xs font-semibold text-ink focus:outline-none focus:border-accent"
                        >
                          {QUESTION_COUNT_OPTIONS.map((n) => (
                            <option key={n} value={n}>
                              {n} Aufgaben
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor="newTestTime"
                          className="block text-[11px] font-medium text-ink-muted mb-1"
                        >
                          Zeitlimit
                        </label>
                        <select
                          id="newTestTime"
                          value={testTimeLimit}
                          onChange={(e) => setTestTimeLimit(Number(e.target.value))}
                          className="w-full h-10 rounded-xl border border-border bg-white px-3 text-xs font-semibold text-ink focus:outline-none focus:border-accent"
                        >
                          {TIME_LIMIT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="newTestDesc"
                        className="block text-[11px] font-medium text-ink-muted mb-1"
                      >
                        Hinweise für die Klasse (optional)
                      </label>
                      <input
                        id="newTestDesc"
                        type="text"
                        maxLength={280}
                        value={testDesc}
                        onChange={(e) => setTestDesc(e.target.value)}
                        placeholder="z. B. Ohne Taschenrechner lösen, bitte sauber nachrechnen."
                        className="w-full h-10 rounded-xl border border-border bg-white px-3 text-xs text-ink focus:outline-none focus:border-accent"
                      />
                    </div>

                    {/* Multi-topic selector */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-ink">
                          Themen auswählen * ({selectedTopics.length}/10 gewählt)
                        </span>
                        {selectedTopics.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSelectedTopics([])}
                            className="text-[11px] text-ink-muted hover:text-coral-err"
                          >
                            Auswahl leeren
                          </button>
                        )}
                      </div>

                      {selectedTopics.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {selectedTopics.map((t) => (
                            <button
                              key={`${t.category}-${t.item}`}
                              type="button"
                              onClick={() => toggleTopicSelection(t.category, t.item)}
                              className="px-2.5 py-1 rounded-lg bg-indigo-soft text-indigo-math border border-indigo-math/25 text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <span>{t.item}</span>
                              <X className="w-3 h-3" aria-hidden="true" />
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="search"
                          value={topicPickerFilter}
                          onChange={(e) => setTopicPickerFilter(e.target.value)}
                          placeholder="Themen filtern (z. B. Bruch, Prozent, Gleichung) …"
                          className="flex-1 min-w-[180px] h-9 rounded-xl border border-border bg-white px-3 text-xs text-ink focus:outline-none focus:border-accent"
                        />
                        {selectedClass.gradeLevel && (
                          <button
                            type="button"
                            onClick={() => setTestPickerGradeOnly((v) => !v)}
                            className={`h-9 px-3 rounded-xl border text-xs font-semibold whitespace-nowrap transition-colors ${
                              testPickerGradeOnly
                                ? 'bg-emerald-soft text-emerald-ok border-emerald-200'
                                : 'bg-white text-ink-muted border-border hover:text-ink'
                            }`}
                          >
                            {testPickerGradeOnly
                              ? `Bis ${formatGradeLabel(selectedClass.gradeLevel)}`
                              : 'Alle Jahrgänge'}
                          </button>
                        )}
                      </div>

                      <div className="max-h-52 overflow-y-auto rounded-xl border border-border bg-white p-3 space-y-3">
                        {filteredPickerCatalog.map((group) => (
                          <div key={group.name}>
                            <div className="text-[11px] font-bold text-ink-subtle uppercase tracking-wider mb-1.5">
                              {group.name}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {group.items.map((item) => {
                                const active = selectedTopics.some(
                                  (t) => t.category === group.name && t.item === item,
                                );
                                const topicGrade = getTopicGradeLevel(group.name, item);
                                return (
                                  <button
                                    key={item}
                                    type="button"
                                    onClick={() => toggleTopicSelection(group.name, item)}
                                    className={`px-2.5 py-1 rounded-lg border text-xs inline-flex items-center gap-1.5 transition-colors ${
                                      active
                                        ? 'bg-ink text-white border-ink font-semibold'
                                        : 'bg-canvas border-border text-ink-muted hover:text-ink hover:border-border-strong'
                                    }`}
                                  >
                                    <span>{item}</span>
                                    {topicGrade !== null && (
                                      <span
                                        className={`text-[10px] font-mono tabular-nums ${
                                          active ? 'text-white/75' : 'text-ink-subtle'
                                        }`}
                                      >
                                        {topicGrade}.
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <span className="text-[11px] text-ink-subtle">
                        Alle Lernenden erhalten exakt dieselbe zufällig zusammengestellte
                        Aufgabenreihe. Benotung erfolgt automatisch (Note 1–6).
                      </span>
                      <button
                        type="submit"
                        disabled={createTestBusy}
                        className="h-9 px-4 rounded-xl bg-accent text-white hover:bg-accent-hover disabled:opacity-60 text-xs font-semibold whitespace-nowrap"
                      >
                        {createTestBusy ? 'Erstellt …' : 'Test veröffentlichen'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Existing tests list */}
                {loadingTests && currentClassTests.length === 0 ? (
                  <p className="text-xs text-ink-subtle py-6 text-center">
                    Klassentests werden geladen …
                  </p>
                ) : currentClassTests.length === 0 ? (
                  <p className="text-xs text-ink-subtle py-8 text-center">
                    Für „{selectedClass?.name}“ wurde noch kein Klassentest angelegt.
                  </p>
                ) : (
                  <div className="divide-y divide-border/70">
                    {currentClassTests.map((t) => {
                      const isSelected = t.id === selectedTestId;
                      const isEditingThis = editingTestId === t.id;
                      return (
                        <div
                          key={t.id}
                          className={`py-3.5 px-3 -mx-3 rounded-xl space-y-3 transition-colors ${
                            isSelected ? 'bg-indigo-soft/45' : 'hover:bg-canvas'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <strong className="font-display font-bold text-sm text-ink">
                                  {t.title}
                                </strong>
                                <span
                                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                                    t.status === 'open'
                                      ? 'bg-emerald-soft text-emerald-ok border-emerald-200'
                                      : 'bg-surface-muted text-ink-muted border-border'
                                  }`}
                                >
                                  {t.status === 'open' ? 'Offen' : 'Geschlossen'}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-ink-muted">
                                <span className="font-mono tabular-nums">
                                  {t.questions.length} Aufgaben
                                </span>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3" aria-hidden="true" />
                                  {t.timeLimitMinutes > 0
                                    ? `${t.timeLimitMinutes} Min.`
                                    : 'Ohne Limit'}
                                </span>
                                <span>·</span>
                                <span className="truncate max-w-xs">
                                  {t.topics.map((x) => x.item).join(', ')}
                                </span>
                                <span>·</span>
                                <span>{formatDateOnly(t.createdAt)}</span>
                                {t.teacherName &&
                                  selectedClass &&
                                  t.teacherName !== selectedClass.teacherName && (
                                    <>
                                      <span>·</span>
                                      <span>von {t.teacherName}</span>
                                    </>
                                  )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  if (isSelected) {
                                    setSelectedTestId(null);
                                    setSubmissions([]);
                                  } else {
                                    setSelectedTestId(t.id);
                                    void loadSubmissionsForTest(t.classId, t.id);
                                  }
                                }}
                                className={`h-8 px-3 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
                                  isSelected
                                    ? 'bg-ink text-white border-ink'
                                    : 'bg-white border-border text-ink hover:bg-surface-muted'
                                }`}
                              >
                                {isSelected ? 'Schließen' : 'Ergebnisse'}
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditTest(t)}
                                title="Test bearbeiten"
                                aria-label={`Test ${t.title} bearbeiten`}
                                className={`h-8 w-8 rounded-lg border grid place-items-center transition-colors ${
                                  isEditingThis
                                    ? 'bg-indigo-soft border-indigo-math/30 text-indigo-math'
                                    : 'bg-white border-border text-ink-muted hover:text-ink hover:bg-surface-muted'
                                }`}
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleToggleTestStatus(t)}
                                title={
                                  t.status === 'open' ? 'Test schließen' : 'Test wieder öffnen'
                                }
                                className="h-8 px-2.5 rounded-lg border border-border bg-white hover:bg-surface-muted text-xs font-medium text-ink-muted hover:text-ink inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                {t.status === 'open' ? (
                                  <>
                                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Schließen</span>
                                  </>
                                ) : (
                                  <>
                                    <LockOpen className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Öffnen</span>
                                  </>
                                )}
                              </button>
                              {confirmDeleteTestId === t.id ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteTest(t)}
                                    className="h-8 px-2.5 rounded-lg bg-coral-err text-white text-[11px] font-semibold"
                                  >
                                    Löschen?
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteTestId(null)}
                                    className="h-8 px-2 rounded-lg border border-border text-[11px] text-ink-muted"
                                  >
                                    Nein
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteTestId(t.id)}
                                  aria-label={`Test ${t.title} löschen`}
                                  className="h-8 w-8 rounded-lg border border-red-200 text-coral-err hover:bg-coral-soft grid place-items-center"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </div>

                          {isEditingThis && (
                            <form
                              onSubmit={(e) => void handleSaveTestEdit(e, t)}
                              className="bg-white border border-border rounded-xl p-3.5 space-y-3"
                            >
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <div className="sm:col-span-2">
                                  <label
                                    htmlFor={`editTestTitle-${t.id}`}
                                    className="block text-[11px] font-medium text-ink-muted mb-1"
                                  >
                                    Titel *
                                  </label>
                                  <input
                                    id={`editTestTitle-${t.id}`}
                                    type="text"
                                    maxLength={80}
                                    value={editTestTitle}
                                    onChange={(e) => setEditTestTitle(e.target.value)}
                                    className="w-full h-9 rounded-lg border border-border bg-canvas px-2.5 text-xs text-ink focus:outline-none focus:border-accent focus:bg-white"
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor={`editTestTime-${t.id}`}
                                    className="block text-[11px] font-medium text-ink-muted mb-1"
                                  >
                                    Zeitlimit
                                  </label>
                                  <select
                                    id={`editTestTime-${t.id}`}
                                    value={editTestTimeLimit}
                                    onChange={(e) => setEditTestTimeLimit(Number(e.target.value))}
                                    className="w-full h-9 rounded-lg border border-border bg-canvas px-2.5 text-xs font-semibold text-ink focus:outline-none focus:border-accent focus:bg-white"
                                  >
                                    {TIME_LIMIT_OPTIONS.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                              <div>
                                <label
                                  htmlFor={`editTestDesc-${t.id}`}
                                  className="block text-[11px] font-medium text-ink-muted mb-1"
                                >
                                  Hinweise für die Klasse (optional)
                                </label>
                                <input
                                  id={`editTestDesc-${t.id}`}
                                  type="text"
                                  maxLength={280}
                                  value={editTestDesc}
                                  onChange={(e) => setEditTestDesc(e.target.value)}
                                  placeholder="z. B. Ohne Taschenrechner lösen."
                                  className="w-full h-9 rounded-lg border border-border bg-canvas px-2.5 text-xs text-ink focus:outline-none focus:border-accent focus:bg-white"
                                />
                              </div>
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingTestId(null)}
                                  className="h-8 px-3 rounded-lg border border-border text-xs text-ink-muted hover:text-ink"
                                >
                                  Abbrechen
                                </button>
                                <button
                                  type="submit"
                                  disabled={editTestBusy}
                                  className="h-8 px-3.5 rounded-lg bg-ink text-white hover:bg-ink/90 disabled:opacity-60 text-xs font-semibold"
                                >
                                  {editTestBusy ? 'Speichert …' : 'Speichern'}
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Selected test results & per-question analysis */}
              {selectedTest && selectedTestStats && (
                <section className="atelier-card rounded-[22px] p-5 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                    <div>
                      <span className="text-[11px] font-semibold tracking-wider text-ink-subtle uppercase block mb-1">
                        Test-Auswertung
                      </span>
                      <h3 className="font-display font-extrabold text-lg text-ink">
                        {selectedTest.title}
                      </h3>
                      {selectedTest.description && (
                        <p className="text-xs text-ink-muted mt-0.5">{selectedTest.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {submissions.length > 0 && (
                        <button
                          type="button"
                          onClick={handleExportTestCsv}
                          className="h-9 px-3 rounded-xl border border-border bg-white hover:bg-surface-muted text-xs font-semibold text-ink inline-flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>CSV-Export</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          void loadSubmissionsForTest(selectedTest.classId, selectedTest.id)
                        }
                        className="h-9 px-3 rounded-xl border border-border bg-white hover:bg-surface-muted text-xs font-semibold text-ink inline-flex items-center gap-1.5"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${loadingSubmissions ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>Neu laden</span>
                      </button>
                    </div>
                  </div>

                  {/* Summary metrics */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl bg-canvas border border-border p-3">
                      <span className="text-[11px] text-ink-subtle block">Abgaben</span>
                      <strong className="font-display text-lg font-extrabold text-ink tabular-nums">
                        {selectedTestStats.count} /{' '}
                        {selectedClassStudentCount > 0
                          ? selectedClassStudentCount
                          : selectedClassMembers.length}
                      </strong>
                    </div>
                    <div className="rounded-xl bg-canvas border border-border p-3">
                      <span className="text-[11px] text-ink-subtle block">Ø Note</span>
                      <strong className="font-display text-lg font-extrabold text-ink tabular-nums">
                        {selectedTestStats.avgGrade}
                      </strong>
                    </div>
                    <div className="rounded-xl bg-canvas border border-border p-3">
                      <span className="text-[11px] text-ink-subtle block">Ø Ergebnis</span>
                      <strong className="font-display text-lg font-extrabold text-ink tabular-nums">
                        {selectedTestStats.count ? `${selectedTestStats.avgPct}%` : '—'}
                      </strong>
                    </div>
                    <div className="rounded-xl bg-canvas border border-border p-3">
                      <span className="text-[11px] text-ink-subtle block">Bestanden (1–4)</span>
                      <strong className="font-display text-lg font-extrabold text-ink tabular-nums">
                        {selectedTestStats.count
                          ? `${selectedTestStats.passed} / ${selectedTestStats.count}`
                          : '—'}
                      </strong>
                    </div>
                  </div>

                  {/* Submissions table */}
                  {loadingSubmissions && submissions.length === 0 ? (
                    <p className="text-xs text-ink-subtle py-4 text-center">
                      Abgaben werden geladen …
                    </p>
                  ) : submissions.length === 0 ? (
                    <p className="text-xs text-ink-subtle py-4 text-center">
                      Es liegen noch keine Abgaben für diesen Test vor.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-border text-[11px] font-semibold text-ink-subtle">
                            <th className="py-2 pr-4">Schüler/in</th>
                            <th className="py-2 px-3 text-right">Richtig</th>
                            <th className="py-2 px-3 text-right">Prozent</th>
                            <th className="py-2 px-3">Note</th>
                            <th className="py-2 px-3 text-right">Dauer</th>
                            <th className="py-2 px-3">Abgegeben</th>
                            <th className="py-2 pl-3 text-right">Aktion</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/70">
                          {submissions.map((s) => (
                            <tr key={s.studentUid} className="hover:bg-canvas">
                              <td className="py-2.5 pr-4">
                                <div className="font-semibold text-ink">
                                  {s.studentDisplayName}
                                </div>
                                <div className="text-[11px] font-mono text-ink-subtle">
                                  @{s.studentUsername}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-ink">
                                {s.correctCount}/{s.totalCount}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-ink">
                                {s.scorePercent}%
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold tabular-nums ${gradeBadgeClass(s.grade)}`}
                                >
                                  Note {s.grade} · {GRADE_LABELS[s.grade]}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono tabular-nums text-ink-muted">
                                {formatDuration(s.durationSeconds)}
                              </td>
                              <td className="py-2.5 px-3 text-[11px] text-ink-subtle whitespace-nowrap">
                                {formatDateTime(s.submittedAt)}
                              </td>
                              <td className="py-2.5 pl-3 text-right">
                                {confirmRetakeUid === s.studentUid ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => void handleAllowRetake(s)}
                                      className="h-7 px-2 rounded-lg bg-amber-hint text-white text-[11px] font-semibold"
                                    >
                                      Freigeben?
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmRetakeUid(null)}
                                      className="h-7 px-2 rounded-lg border border-border text-[11px] text-ink-muted"
                                    >
                                      Nein
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRetakeUid(s.studentUid)}
                                    className="text-[11px] font-medium text-ink-muted hover:text-ink whitespace-nowrap"
                                  >
                                    Wiederholung
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Missing students */}
                  {selectedTestStats.missingMembers.length > 0 && (
                    <div className="text-xs text-ink-muted bg-canvas border border-border rounded-xl px-3.5 py-2.5">
                      <strong className="font-semibold text-ink">
                        Noch nicht abgegeben ({selectedTestStats.missingMembers.length}):
                      </strong>{' '}
                      {selectedTestStats.missingMembers
                        .map((m) => `${m.displayName} (@${m.username})`)
                        .join(', ')}
                    </div>
                  )}

                  {/* Per-question accuracy breakdown */}
                  {submissions.length > 0 && (
                    <div className="pt-2 space-y-2.5">
                      <h4 className="font-display font-bold text-sm text-ink">
                        Trefferquote pro Aufgabe
                      </h4>
                      <div className="space-y-2">
                        {selectedTestStats.questionBreakdown.map((qb) => (
                          <div key={qb.index} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="truncate text-ink">
                                <span className="font-mono text-ink-subtle mr-2">
                                  #{qb.index + 1}
                                </span>
                                <span className="font-medium">{qb.item}:</span>{' '}
                                <span className="text-ink-muted">{qb.label}</span>
                              </span>
                              <span className="font-mono tabular-nums text-[11px] text-ink-muted shrink-0">
                                {qb.correct}/{submissions.length} ({qb.pct}%)
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  qb.pct >= 75
                                    ? 'bg-emerald-ok'
                                    : qb.pct >= 45
                                      ? 'bg-amber-hint'
                                      : 'bg-coral-err'
                                }`}
                                style={{width: `${qb.pct}%`}}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 3: CLASS ANALYTICS */}
      {tab === 'analytics' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 glass-panel rounded-2xl p-4">
            <label htmlFor="analyticsScope" className="text-xs font-semibold text-ink-muted">
              Auswertungsbereich:
            </label>
            <select
              id="analyticsScope"
              value={analyticsScope}
              onChange={(e) => setAnalyticsScope(e.target.value as AnalyticsScope)}
              className="h-9 rounded-xl border border-border bg-canvas px-3 text-xs font-semibold text-ink focus:outline-none focus:border-accent"
            >
              <option value="current">
                Aktuelle Klasse ({selectedClass ? selectedClass.name : 'keine'})
              </option>
              <option value="all_classes">Alle meine Klassen ({Object.keys(memberMap).length})</option>
              {isAdmin && <option value="all_users">Alle Konten (Admin)</option>}
            </select>

            {analyticsScope === 'current' && classes.length > 1 && (
              <select
                aria-label="Klasse wählen"
                value={selectedClassId ?? ''}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="h-9 rounded-xl border border-border bg-canvas px-3 text-xs font-medium text-ink focus:outline-none focus:border-accent"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Leaderboard */}
            <section className="atelier-card rounded-[22px] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-base text-ink inline-flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-accent" aria-hidden="true" />
                  <span>Bestenliste (Punkte & Fleiß)</span>
                </h2>
                <span className="text-xs text-ink-subtle tabular-nums">
                  {leaderboard.length} Konten
                </span>
              </div>

              {leaderboard.length === 0 ? (
                <p className="text-xs text-ink-subtle py-6 text-center">
                  Keine Lernenden in diesem Bereich vorhanden.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {leaderboard.map((acc, idx) => {
                    const maxPts = Math.max(1, leaderboard[0]?.points || 1);
                    const barPct = Math.round((acc.points / maxPts) * 100);
                    return (
                      <div key={acc.id} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate text-ink">
                            <span className="font-mono tabular-nums text-ink-subtle mr-2">
                              {idx + 1}.
                            </span>
                            <strong className="font-semibold">{acc.displayName}</strong>{' '}
                            <span className="text-ink-subtle">
                              · {ROLE_LABELS[acc.role]} · {acc.streakDays}d Streak
                            </span>
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-ink shrink-0">
                            {acc.points} Pkt ({acc.solved})
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
                          <div
                            className="h-full bg-accent rounded-full transition-all"
                            style={{width: `${Math.max(acc.points > 0 ? 4 : 0, barPct)}%`}}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Mistake hotspots */}
            <section className="atelier-card rounded-[22px] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-base text-ink inline-flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-indigo-math" aria-hidden="true" />
                  <span>Häufige Fehler</span>
                </h2>
                <span className="text-xs text-ink-subtle tabular-nums">
                  {totalAnalyticsMistakes} Einträge
                </span>
              </div>

              {mistakeHotspots.length === 0 ? (
                <div className="py-8 text-center space-y-1.5">
                  <Check className="w-5 h-5 text-emerald-ok mx-auto" aria-hidden="true" />
                  <p className="text-xs font-semibold text-ink">Keine offenen Fehlerhäufungen</p>
                  <p className="text-xs text-ink-muted">
                    Sobald Lernende Fehler machen, erscheinen die Schwerpunkte hier.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border/70">
                  {mistakeHotspots.map((m) => (
                    <div
                      key={`${m.category}-${m.item}-${m.questionIndex}`}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-ink truncate">
                          {m.category} · {m.item}
                        </div>
                        <div className="text-[11px] text-ink-muted font-mono tabular-nums">
                          Aufgabe Nr. {m.questionIndex + 1} · {m.count}× offen
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectTopic(m.category, m.item)}
                        className="h-8 px-3 rounded-lg border border-border hover:bg-surface-muted text-xs font-semibold text-ink inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <span>Öffnen</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Category coverage */}
            <section className="atelier-card rounded-[22px] p-5 space-y-4 lg:col-span-2">
              <h2 className="font-display font-bold text-base text-ink">Themen-Abdeckung</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border text-[11px] font-semibold text-ink-subtle">
                      <th className="py-2 pr-4">Kategorie</th>
                      <th className="py-2 px-3 text-right">Themen</th>
                      <th className="py-2 px-3 text-right">Aufgaben</th>
                      <th className="py-2 px-3 text-right">Gelöst</th>
                      <th className="py-2 px-3 text-right">Offene Fehler</th>
                      <th className="py-2 pl-3 w-40">Abdeckung</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {categoryAnalytics.map((cat) => (
                      <tr key={cat.name} className="hover:bg-canvas">
                        <td className="py-2.5 pr-4 font-semibold text-ink">{cat.name}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-ink-muted">
                          {cat.topicsCount}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-ink-muted">
                          {cat.totalQuestions}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-ink">
                          {cat.solvedAcross}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-ink-muted">
                          {cat.mistakesAcross}
                        </td>
                        <td className="py-2.5 pl-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 flex-1 rounded-full bg-surface-muted overflow-hidden">
                              <div
                                className="h-full bg-emerald-ok rounded-full"
                                style={{width: `${cat.pct}%`}}
                              />
                            </div>
                            <span className="font-mono tabular-nums text-[11px] text-ink-muted w-8 text-right">
                              {cat.pct}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 4: TOPIC CATALOG */}
      {tab === 'catalog' && (
        <section className="atelier-card rounded-[22px] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold text-base text-ink inline-flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-indigo-math" aria-hidden="true" />
              <span>Themenkatalog & Aufgabenzähler</span>
            </h2>
            <span className="text-xs text-ink-subtle tabular-nums">
              {catalog.length} Kategorien · {totalCatalogQuestions} Aufgaben
            </span>
          </div>

          <label className="relative block max-w-md">
            <Search
              className="w-3.5 h-3.5 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={catalogFilter}
              onChange={(e) => setCatalogFilter(e.target.value)}
              placeholder="Thema im Katalog filtern …"
              aria-label="Thema im Katalog filtern"
              className="w-full h-10 rounded-xl border border-border bg-canvas pl-8 pr-3 text-xs text-ink focus:outline-none focus:border-accent focus:bg-white"
            />
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredCatalog.map((group) => (
              <div
                key={group.name}
                className="rounded-xl border border-border bg-canvas/60 p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs font-bold text-ink pb-1 border-b border-border/70">
                  <span>{group.name}</span>
                  <span className="font-mono tabular-nums text-[11px] font-normal text-ink-subtle">
                    {group.items.length} Einheiten
                  </span>
                </div>
                {group.items.map((item) => (
                  <div
                    key={item}
                    className="flex items-center justify-between gap-2 text-xs py-1 px-1.5 rounded-lg hover:bg-white"
                  >
                    <span className="text-ink-muted truncate">{item}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums text-[11px] text-ink-subtle">
                        {questionCount(group.name, item)} Aufg.
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectTopic(group.name, item)}
                        className="text-[11px] font-semibold text-accent hover:text-accent-hover whitespace-nowrap"
                      >
                        Starten ↗
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
