export type CategoryTint = 'indigo' | 'emerald' | 'terracotta' | 'slate';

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
}

export interface QuestionAnswerState {
  chosen: number | null;
  checked: boolean;
  hint: boolean;
  correct: boolean;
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

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  createdAt: string;
  progress: LearningProgress;
}

export type ActiveToolModal = 'formulas' | 'calculator' | null;
export type AuthModalMode = 'login' | 'register' | 'profile' | null;
export type LessonMode = 'practice' | 'exam' | 'teamquiz';
