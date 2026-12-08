import type {Classroom, GradeLevel, TaskDifficulty, TopicReference, UserRole} from '../types/math';

export const GRADE_LEVELS: readonly GradeLevel[] = [5, 6, 7, 8, 9, 10];

export type GradeFilterMode = 'upTo' | 'exact' | 'all';

export interface EffectiveGradeInfo {
  grade: GradeLevel | null;
  source: 'class' | 'profile' | 'none';
  sourceClassName?: string;
  sourceClassId?: string;
}

const UTILITY_CATEGORIES = new Set(['Formelsammlung', 'Rechner']);

/**
 * Entry grade (Klassenstufe 5–10, Sekundarstufe I / Bildungsplan BW) keyed by `${category}::${item}`
 * so duplicate topic titles like "Textaufgaben" in Bruch, Fläche und Prozent resolve uniquely.
 */
const TOPIC_GRADE_MAP: Record<string, GradeLevel> = {
  // Bruch
  'Bruch::Teilbarkeit': 5,
  'Bruch::Bruchteile': 5,
  'Bruch::Echter Bruch': 5,
  'Bruch::Zahlen runden': 5,
  'Bruch::Bruchregeln': 6,
  'Bruch::Erweitern, Kürzen & Gleichnamigmachen': 6,
  'Bruch::Gemischte Zahl': 6,
  'Bruch::Dezimalzahl': 6,
  'Bruch::Textaufgaben': 6,

  // Fläche
  'Fläche::Umfang und Inhalt': 5,
  'Fläche::Vierecksarten': 5,
  'Fläche::Rechteck': 5,
  'Fläche::Einfache Flächen': 5,
  'Fläche::Koordinatensystem': 5,
  'Fläche::Tangram': 5,
  'Fläche::Winkel': 6,
  'Fläche::Abbildung': 6,
  'Fläche::Zusammengesetzte Flächen': 6,
  'Fläche::Dreieck': 7,
  'Fläche::Konstruktion': 7,
  'Fläche::Viereck': 7,
  'Fläche::Parallelogramm': 7,
  'Fläche::Trapez': 7,
  'Fläche::Raute und Drachen': 7,
  'Fläche::Textaufgaben': 7,
  'Fläche::Formeln festigen': 7,
  'Fläche::Thales': 8,
  'Fläche::Kreis': 8,
  'Fläche::Teilkreis': 8,
  'Fläche::Pythagoras': 9,
  'Fläche::Katheten- und Höhensatz': 9,
  'Fläche::Strahlensätze': 9,
  'Fläche::Ähnliche Figuren': 9,
  'Fläche::Trigonometrie': 10,

  // Funktion
  'Funktion::Lineare Funktion': 8,
  'Funktion::Lineare Gleichungssysteme': 8,
  'Funktion::Quadratische Funktion': 9,

  // Gleichung
  'Gleichung::Terme aufstellen': 7,
  'Gleichung::Terme berechnen': 7,
  'Gleichung::Terme vereinfachen': 7,
  'Gleichung::Gleichung mit einer Unbekannten': 7,
  'Gleichung::Formeln umstellen': 8,
  'Gleichung::Binomische Formeln': 8,
  'Gleichung::Quadratische Gleichung': 9,

  // Größen
  'Größen::Größen umrechnen': 5,
  'Größen::Gemischte Größen addieren': 5,
  'Größen::Gemischte Größen subtrahieren': 5,

  // Körper
  'Körper::Bastelvorlage': 5,
  'Körper::Karel 3D': 5,
  'Körper::Körper erkennen': 5,
  'Körper::Oberflächeninhalt: Würfel & Quader': 6,
  'Körper::Quader': 6,
  'Körper::Prisma': 8,
  'Körper::Zylinder': 8,
  'Körper::Verschiedene Körper': 8,
  'Körper::Pyramide': 9,
  'Körper::Kegel': 9,
  'Körper::Kugel': 9,
  'Körper::Zusammengesetzte Körper': 9,
  'Körper::Pyramiden- und Kegelstumpf': 10,

  // Kopfrechnen
  'Kopfrechnen::2er- bis 20er-Reihe': 5,
  'Kopfrechnen::Addieren': 5,
  'Kopfrechnen::Subtrahieren': 5,
  'Kopfrechnen::Multiplizieren': 5,
  'Kopfrechnen::Dividieren': 5,
  'Kopfrechnen::Knobeleien': 5,

  // Potenz
  'Potenz::Potenzen': 8,
  'Potenz::10er-Potenz': 8,
  'Potenz::Wurzel': 8,
  'Potenz::Rechnen mit Potenzen': 9,
  'Potenz::Exponentielles Wachstum': 10,
  'Potenz::Logarithmus': 10,

  // Prozent
  'Prozent::Anschauung': 6,
  'Prozent::Bruch und Prozent': 6,
  'Prozent::Dreisatz-Formel': 7,
  'Prozent::Prozentwert': 7,
  'Prozent::Prozentsatz': 7,
  'Prozent::Grundwert (erhöht / vermindert)': 7,
  'Prozent::PW · PS · GW': 7,
  'Prozent::Textaufgaben': 7,

  // Rationale Zahlen
  'Rationale Zahlen::Rationale Zahlen': 7,

  // Schriftliches Rechnen
  'Schriftliches Rechnen::Schriftliches Rechnen': 5,

  // Wahrscheinlichkeit
  'Wahrscheinlichkeit::Kombinieren': 5,
  'Wahrscheinlichkeit::Relative Häufigkeit und Boxplot': 7,
  'Wahrscheinlichkeit::Einstufige Zufallsversuche': 7,
  'Wahrscheinlichkeit::Mehrstufige Zufallsversuche': 8,
  'Wahrscheinlichkeit::Erwartungswert': 9,

  // Zins
  'Zins::Jahreszins': 8,
  'Zins::Monats- und Tageszins': 8,
  'Zins::Zinseszins': 9,

  // Zuordnung
  'Zuordnung::Einführung': 7,
  'Zuordnung::Proportional': 7,
  'Zuordnung::Umgekehrt proportional': 7,
  'Zuordnung::Gemischt': 7,

  // Prüfungsgrundlagen
  'Prüfungsgrundlagen::Hauptschulabschluss (BW)': 9,
  'Prüfungsgrundlagen::Werkrealschulabschluss (BW)': 10,
  'Prüfungsgrundlagen::Teamquiz': 5,
};

const RECOMMENDED_BY_GRADE: Record<GradeLevel, TopicReference> = {
  5: {category: 'Bruch', item: 'Bruchteile'},
  6: {category: 'Körper', item: 'Oberflächeninhalt: Würfel & Quader'},
  7: {category: 'Prozent', item: 'Prozentwert'},
  8: {category: 'Funktion', item: 'Lineare Funktion'},
  9: {category: 'Fläche', item: 'Pythagoras'},
  10: {category: 'Fläche', item: 'Trigonometrie'},
};

export function normalizeGradeLevel(raw: unknown): GradeLevel | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw.trim()) : NaN;
  if (Number.isInteger(num) && num >= 5 && num <= 10) {
    return num as GradeLevel;
  }
  return null;
}

export function isUtilityCategory(category: string): boolean {
  return UTILITY_CATEGORIES.has(category);
}

export function getTopicGradeLevel(category: string, item: string): GradeLevel | null {
  if (isUtilityCategory(category)) return null;
  return TOPIC_GRADE_MAP[`${category}::${item}`] ?? 5;
}

export function isTopicInGradeScope(
  category: string,
  item: string,
  grade: GradeLevel | null,
  mode: GradeFilterMode,
): boolean {
  if (isUtilityCategory(category)) return true;
  if (!grade || mode === 'all') return true;
  if (category === 'Prüfungsgrundlagen' && item === 'Teamquiz') {
    return mode === 'upTo' ? true : false;
  }
  const topicGrade = getTopicGradeLevel(category, item);
  if (topicGrade === null) return true;
  if (mode === 'exact') return topicGrade === grade;
  return topicGrade <= grade;
}

export function getRecommendedTopicForGrade(grade: GradeLevel | null): TopicReference {
  if (!grade) return {category: 'Bruch', item: 'Teilbarkeit'};
  return RECOMMENDED_BY_GRADE[grade];
}

export function getDefaultDifficultyForGrade(
  category: string,
  item: string,
  grade: GradeLevel | null | undefined,
): TaskDifficulty {
  if (!grade) return 'mittel';
  const topicGrade = getTopicGradeLevel(category, item);
  if (topicGrade === null) return 'mittel';
  if (grade < topicGrade) return 'leicht';
  if (grade === topicGrade) return 'leicht';
  if (grade >= topicGrade + 2) return 'schwer';
  return 'mittel';
}

export function formatGradeLabel(grade: GradeLevel | null | undefined): string {
  if (!grade) return 'Alle Jahrgänge';
  return `Klasse ${grade}`;
}

export function formatGradeShort(grade: GradeLevel | null | undefined): string {
  if (!grade) return 'Alle';
  return `Kl. ${grade}`;
}

/**
 * Resolves which grade level applies to the current learner:
 * - For students (`role === 'schueler'`): an enrolled class with `gradeLevel` overrides the
 *   student's personal setting automatically so teacher updates take effect for everyone.
 *   If enrolled in multiple classes with grades, the most recently updated class wins.
 * - For teachers/admins or students without a class grade (and guests): personal grade applies.
 */
export function resolveEffectiveGrade(
  userRole: UserRole | null | undefined,
  personalGrade: GradeLevel | null | undefined,
  studentClasses: Classroom[],
): EffectiveGradeInfo {
  if (userRole === 'schueler' && studentClasses.length > 0) {
    const classesWithGrade = studentClasses
      .filter((c) => normalizeGradeLevel(c.gradeLevel) !== null)
      .sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));
    if (classesWithGrade.length > 0) {
      const winner = classesWithGrade[0];
      const grade = normalizeGradeLevel(winner.gradeLevel);
      if (grade !== null) {
        return {
          grade,
          source: 'class',
          sourceClassName: winner.name,
          sourceClassId: winner.id,
        };
      }
    }
  }

  const normalizedPersonal = normalizeGradeLevel(personalGrade);
  if (normalizedPersonal !== null) {
    return {
      grade: normalizedPersonal,
      source: 'profile',
    };
  }

  return {grade: null, source: 'none'};
}
