export type CategoryTint = 'indigo' | 'emerald' | 'terracotta' | 'slate';

export type SolidKind =
  | 'cube'
  | 'cuboid'
  | 'triangularPrism'
  | 'pentagonalPrism'
  | 'hexagonalPrism'
  | 'tetrahedron'
  | 'squarePyramid'
  | 'cylinder'
  | 'cone'
  | 'coneFrustum'
  | 'pyramidFrustum'
  | 'sphere'
  | 'doubleCube'
  | 'lComposite';

export interface SolidDimensions {
  a?: number;
  b?: number;
  h?: number;
  r?: number;
  R?: number;
  unit?: string;
  baseAreaLabel?: string;
  unknownDimension?: 'a' | 'b' | 'h' | 'r' | 'R';
}

export interface Solid3DSpec {
  kind: 'solid3d';
  solid: SolidKind;
  dimensions: SolidDimensions;
  label?: string;
  initialUnfold?: number;
  initialXray?: boolean;
  showDimensions?: boolean;
  unitGrid?: number;
  hideFaceTotal?: boolean;
  allowExplorerLink?: boolean;
}

export type MathVisualSpec =
  | {
      kind: 'fraction';
      numerator: number;
      denominator: number;
      secondNumerator?: number;
      secondDenominator?: number;
      label?: string;
    }
  | {
      kind: 'fractionPie';
      numerator: number;
      denominator: number;
      label?: string;
      hideValueLabel?: boolean;
    }
  | {
      kind: 'fractionCompare';
      leftNum: number;
      leftDen: number;
      rightNum: number;
      rightDen: number;
      label?: string;
      hideRightLabel?: boolean;
    }
  | {
      kind: 'numberLine';
      min: number;
      max: number;
      step: number;
      marker: number;
      markerLabel?: string;
      secondMarker?: number;
      secondLabel?: string;
      caption?: string;
    }
  | {
      kind: 'balanceScale';
      leftX: number;
      leftConst: number;
      rightX: number;
      rightConst: number;
      caption?: string;
    }
  | {
      kind: 'angle';
      degrees: number;
      label: string;
      variant?: 'single' | 'supplementary' | 'vertical';
      secondLabel?: string;
    }
  | {
      kind: 'lShape';
      outerW: string;
      outerH: string;
      cutW: string;
      cutH: string;
      showSplit?: boolean;
    }
  | {
      kind: 'rectangle';
      widthLabel: string;
      heightLabel: string;
    }
  | {
      kind: 'triangle';
      baseLabel: string;
      heightLabel: string;
    }
  | {
      kind: 'rightTriangle';
      aLabel: string;
      bLabel: string;
      cLabel: string;
      highlight?: 'c' | 'h';
    }
  | {
      kind: 'parallelogram';
      baseLabel: string;
      heightLabel: string;
    }
  | {
      kind: 'trapezoid';
      aLabel: string;
      cLabel: string;
      heightLabel: string;
    }
  | {
      kind: 'rhombus';
      d1Label: string;
      d2Label: string;
    }
  | {
      kind: 'circle';
      radiusLabel: string;
      mode: 'full' | 'semi';
    }
  | {
      kind: 'coordinate';
      x: number;
      y: number;
      label: string;
    }
  | Solid3DSpec;

export type TaskDifficulty = 'leicht' | 'mittel' | 'schwer';

export type TaskTag =
  | 'Rechnen'
  | 'Alltag'
  | 'Umkehraufgabe'
  | 'Grafik'
  | 'Fehlersuche'
  | 'Vergleich'
  | 'Einheiten'
  | 'Konzept';

export type TaskInputMode = 'choice' | 'input';

export interface SolutionStep {
  label: string;
  math: string;
}

export type AnswerSpec =
  | {
      kind: 'number';
      value: number;
      tolerance?: number;
      unit?: string;
      prefix?: string;
      placeholder?: string;
      quickKeys?: string[];
    }
  | {
      kind: 'fraction';
      numerator: number;
      denominator: number;
      unit?: string;
      allowDecimal?: boolean;
      requireSimplified?: boolean;
      placeholder?: string;
      quickKeys?: string[];
    }
  | {
      kind: 'piMultiple';
      coefficient: number;
      unit?: string;
      placeholder?: string;
      quickKeys?: string[];
    }
  | {
      kind: 'text';
      accepted: string[];
      unit?: string;
      placeholder?: string;
      quickKeys?: string[];
    };

export interface TopicCategory {
  name: string;
  icon: string;
  tint: CategoryTint;
  baseProgress: number;
  items: string[];
}

export interface MathQuestion {
  expression: string;
  prompt: string;
  answers: string[];
  correct: number;
  hint: string;
  explain: string;
  visual?: MathVisualSpec;
  story?: string;
  inputMode?: TaskInputMode;
  answerSpec?: AnswerSpec;
  tag?: TaskTag;
  archetype?: string;
  steps?: SolutionStep[];
  difficulty?: TaskDifficulty;
}

export interface QuestionAnswerState {
  chosen: number | null;
  checked: boolean;
  hint: boolean;
  correct: boolean;
  typedInput?: string;
  revealedChoices?: boolean;
  softNote?: string;
  hasRecorded?: boolean;
}

export interface TopicReference {
  category: string;
  item: string;
}

export interface MistakeEntry {
  category: string;
  item: string;
  questionIndex: number;
}

export interface LearningProgress {
  solved: number;
  points: number;
  weeklyGoal: number;
  streakDays: number;
  activeDates: string[];
  bookmarks: string[];
  topicProgress: Record<string, number>;
  lastTopic?: TopicReference;
  mistakeLog: MistakeEntry[];
}

export type UserRole = 'admin' | 'lehrer' | 'schueler';
export type GradeLevel = 5 | 6 | 7 | 8 | 9 | 10;

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  gradeLevel?: GradeLevel | null;
  authProvider?: 'google' | 'password';
  email?: string | null;
  emailVerified?: boolean;
  createdAt: string;
  progress: LearningProgress;
}

export interface AccountSummary {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  gradeLevel?: GradeLevel | null;
  createdAt: string;
  solved: number;
  points: number;
}

export interface AdminUserDetail extends AccountSummary {
  weeklyGoal: number;
  streakDays: number;
  activeDatesCount: number;
  bookmarksCount: number;
  mistakesCount: number;
  lastTopic?: TopicReference;
  topicProgress: Record<string, number>;
  mistakeLog: MistakeEntry[];
}

export interface PlatformAnnouncement {
  enabled: boolean;
  tone: 'info' | 'hint' | 'important';
  title: string;
  message: string;
  updatedAt: string;
}

export interface PlatformSettings {
  allowRegistration: boolean;
  defaultWeeklyGoal: number;
  showGuestNotice: boolean;
  announcement: PlatformAnnouncement;
}

export interface AdminAuditEntry {
  id: string;
  timestamp: string;
  actorUsername: string;
  action: string;
  target?: string;
  details: string;
}

export type ActiveToolModal = 'formulas' | 'calculator' | null;
export type AuthModalMode = 'login' | 'register' | 'profile' | null;
export type LessonMode = 'practice' | 'exam' | 'teamquiz';

export interface Classroom {
  id: string;
  name: string;
  description: string;
  notice: string;
  gradeLevel?: GradeLevel | null;
  teacherUid: string;
  teacherName: string;
  memberUids: string[];
  createdAt: string;
  updatedAt: string;
}

export type ClassInviteStatus = 'pending' | 'accepted' | 'declined';

export interface ClassInvite {
  id: string;
  classId: string;
  className: string;
  teacherUid: string;
  teacherName: string;
  studentUid: string;
  studentUsername: string;
  studentDisplayName: string;
  status: ClassInviteStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ClassTestQuestionRef {
  category: string;
  item: string;
  questionIndex: number;
}

export interface ClassTest {
  id: string;
  classId: string;
  className: string;
  teacherUid: string;
  teacherName: string;
  title: string;
  description: string;
  topics: TopicReference[];
  questions: ClassTestQuestionRef[];
  timeLimitMinutes: number;
  status: 'open' | 'closed';
  createdAt: string;
  updatedAt: string;
}

export interface ClassTestSubmission {
  studentUid: string;
  studentUsername: string;
  studentDisplayName: string;
  answers: number[];
  correctCount: number;
  totalCount: number;
  scorePercent: number;
  grade: number;
  durationSeconds: number;
  submittedAt: string;
}

