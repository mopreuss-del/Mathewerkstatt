export interface WeekDayStatus {
  dateKey: string;
  shortLabel: string;
  dayName: string;
  isToday: boolean;
  isFuture: boolean;
  status: 'done' | 'today' | 'rest' | 'missed' | 'future';
}

export interface StreakComputation {
  streakDays: number;
  solvedToday: boolean;
  restDayUsedThisWeek: boolean;
  weekNumber: number;
  weekDays: WeekDayStatus[];
}

const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const SHORT_DAY_LABELS = ['M', 'D', 'M', 'D', 'F', 'S', 'S'] as const;
const FULL_DAY_NAMES = [
  'Montag',
  'Dienstag',
  'Mittwoch',
  'Donnerstag',
  'Freitag',
  'Samstag',
  'Sonntag',
] as const;

export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(key: string): Date | null {
  if (!DATE_KEY_REGEX.test(key)) return null;
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
  if (
    dt.getFullYear() !== y ||
    dt.getMonth() !== m - 1 ||
    dt.getDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function addDaysToKey(key: string, deltaDays: number): string {
  const dt = parseDateKey(key);
  if (!dt) return key;
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalDateKey(dt);
}

export function getIsoWeekData(date: Date): {weekYear: number; weekNumber: number; weekKey: string} {
  const temp = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0);
  const dayNum = temp.getDay() || 7; // Monday = 1 .. Sunday = 7
  temp.setDate(temp.getDate() + 4 - dayNum);
  const weekYear = temp.getFullYear();
  const yearStart = new Date(weekYear, 0, 1, 12, 0, 0, 0);
  const weekNumber = Math.ceil(((temp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return {
    weekYear,
    weekNumber,
    weekKey: `${weekYear}-W${String(weekNumber).padStart(2, '0')}`,
  };
}

export function sanitizeDateKeys(raw: unknown, referenceDate: Date = new Date()): string[] {
  if (!Array.isArray(raw)) return [];
  const maxKey = addDaysToKey(toLocalDateKey(referenceDate), 1);
  const valid = new Set<string>();
  for (const item of raw) {
    if (typeof item === 'string' && DATE_KEY_REGEX.test(item) && item <= maxKey) {
      if (parseDateKey(item)) {
        valid.add(item);
      }
    }
  }
  return Array.from(valid).sort().slice(-730);
}

export function computeStreakStatus(
  activeDatesInput: string[],
  referenceDate: Date = new Date(),
): StreakComputation {
  const todayKey = toLocalDateKey(referenceDate);
  const cleanDates = sanitizeDateKeys(activeDatesInput, referenceDate);
  const activeSet = new Set(cleanDates);
  const solvedToday = activeSet.has(todayKey);

  // Earliest possible active day bounds the backward walk cleanly
  const earliestKey = cleanDates.length > 0 ? cleanDates[0] : todayKey;

  let streakDays = 0;
  const restDayKeys = new Set<string>();
  const restCountByWeek = new Map<string, number>();

  if (cleanDates.length > 0) {
    // Walk backwards from today (if solved today) or yesterday (grace period for today)
    let cursor = solvedToday ? todayKey : addDaysToKey(todayKey, -1);

    // Track buffered rest days that are only valid if an active day exists earlier in the chain
    let pendingRestKeys: string[] = [];

    for (let guard = 0; guard < 800 && cursor >= earliestKey; guard += 1) {
      if (activeSet.has(cursor)) {
        for (const rk of pendingRestKeys) {
          restDayKeys.add(rk);
        }
        pendingRestKeys = [];
        streakDays += 1;
      } else {
        const dt = parseDateKey(cursor);
        if (!dt) break;
        const {weekKey} = getIsoWeekData(dt);
        const usedInWeek = restCountByWeek.get(weekKey) || 0;
        if (usedInWeek >= 1) {
          break;
        }
        restCountByWeek.set(weekKey, usedInWeek + 1);
        pendingRestKeys.push(cursor);
      }
      cursor = addDaysToKey(cursor, -1);
    }
  }

  // Build Monday..Sunday calendar for the current ISO week
  const currentNoon = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    12,
    0,
    0,
    0,
  );
  const {weekNumber} = getIsoWeekData(currentNoon);
  const currentIsoDay = currentNoon.getDay() || 7; // 1 = Mon .. 7 = Sun
  const mondayDate = new Date(currentNoon);
  mondayDate.setDate(currentNoon.getDate() - (currentIsoDay - 1));
  const mondayKey = toLocalDateKey(mondayDate);

  let restDayUsedThisWeek = false;
  const weekDays: WeekDayStatus[] = Array.from({length: 7}, (_, idx) => {
    const dateKey = addDaysToKey(mondayKey, idx);
    const isToday = dateKey === todayKey;
    const isFuture = dateKey > todayKey;
    const isDone = activeSet.has(dateKey);

    let status: WeekDayStatus['status'];
    if (isDone) {
      status = 'done';
    } else if (isToday) {
      status = 'today';
    } else if (isFuture) {
      status = 'future';
    } else if (restDayKeys.has(dateKey)) {
      status = 'rest';
      restDayUsedThisWeek = true;
    } else {
      status = 'missed';
    }

    return {
      dateKey,
      shortLabel: SHORT_DAY_LABELS[idx],
      dayName: FULL_DAY_NAMES[idx],
      isToday,
      isFuture,
      status,
    };
  });

  return {
    streakDays,
    solvedToday,
    restDayUsedThisWeek,
    weekNumber,
    weekDays,
  };
}
