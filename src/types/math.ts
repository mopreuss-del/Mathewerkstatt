export type CategoryTint = 'indigo' | 'emerald' | 'terracotta' | 'slate';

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
}

export interface QuestionAnswerState {
  chosen: number | null;
  checked: boolean;
  hint: boolean;
  correct: boolean;
}

export interface LearningProgress {
  solved: number;
  points: number;
  weeklyGoal: number;
  streakDays: number;
  bookmarks: string[];
  topicProgress: Record<string, number>;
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
