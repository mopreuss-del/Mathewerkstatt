import type {
  AnswerSpec,
  MathQuestion,
  MathVisualSpec,
  SolutionStep,
  TaskDifficulty,
  TaskInputMode,
  TaskTag,
} from '../types/math';

export interface SeededRng {
  next: () => number;
  int: (min: number, max: number) => number;
  pick: <T>(items: readonly T[]) => T;
  shuffle: <T>(items: readonly T[]) => T[];
  chance: (probability: number) => boolean;
}

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRandomSeed(exclude?: number): number {
  let candidate = 0;
  for (let attempt = 0; attempt < 8; attempt++) {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      candidate = (buf[0] & 0x7fffffff) || 1;
    } else {
      candidate = Math.floor(Math.random() * 0x7ffffffe) + 1;
    }
    if (candidate > 0 && candidate !== exclude) {
      return candidate;
    }
  }
  return ((exclude ?? 0) % 0x7ffffffd) + 2;
}

export function createRng(seedKey: string): SeededRng {
  let state = hashSeed(seedKey) || 0x9e3779b9;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => {
    const lo = Math.ceil(Math.min(min, max));
    const hi = Math.floor(Math.max(min, max));
    return lo + Math.floor(next() * (hi - lo + 1));
  };
  const pick = <T,>(items: readonly T[]): T => items[Math.floor(next() * items.length)];
  const shuffle = <T,>(items: readonly T[]): T[] => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const chance = (p: number) => next() < p;
  return {next, int, pick, shuffle, chance};
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    [x, y] = [y, x % y];
  }
  return x || 1;
}

export function lcm(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return Math.abs(Math.round(a * b)) / gcd(a, b);
}

export function simplifyFraction(num: number, den: number): [number, number] {
  if (den < 0) {
    num = -num;
    den = -den;
  }
  const g = gcd(num, den);
  return [num / g, den / g];
}

export function fmtDe(value: number, decimals = 2): string {
  const rounded = Number(value.toFixed(decimals));
  if (Math.abs(rounded) < 1e-9) return '0';
  return rounded.toString().replace('.', ',');
}

export function fmtUnit(value: number, unit = '', decimals = 2): string {
  const numStr = fmtDe(value, decimals);
  if (!unit) return numStr;
  if (unit === '°' || unit.startsWith('π')) return `${numStr}${unit}`;
  return `${numStr} ${unit.trim()}`;
}

export function makeUniqueDistractors(
  correct: string,
  candidates: readonly string[],
  fallbackFn: (attempt: number) => string,
  count = 3,
): string[] {
  const seen = new Set<string>([correct.trim()]);
  const result: string[] = [];

  for (const raw of candidates) {
    const cleaned = raw.trim();
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    result.push(cleaned);
    if (result.length >= count) return result;
  }

  let attempt = 1;
  while (result.length < count && attempt < 40) {
    const gen = fallbackFn(attempt++).trim();
    if (gen && !seen.has(gen)) {
      seen.add(gen);
      result.push(gen);
    }
  }
  return result;
}

export function numericDistractors(
  correctValue: number,
  wrongValues: readonly number[],
  unit = '',
  decimals = 2,
  allowNegative = false,
): string[] {
  const correctStr = fmtUnit(correctValue, unit, decimals);
  const cleanedCandidates = wrongValues
    .filter((v) => Number.isFinite(v) && (allowNegative || v > 0))
    .map((v) => fmtUnit(v, unit, decimals));

  const baseStep =
    Math.abs(correctValue) >= 100
      ? Math.max(4, Math.round(Math.abs(correctValue) * 0.12))
      : Math.abs(correctValue) >= 20
        ? Math.max(2, Math.round(Math.abs(correctValue) * 0.15))
        : Number.isInteger(correctValue)
          ? 2
          : 0.5;

  const offsets = [1, -1, 2, -2, 3, -3, 4, 5, 6, 8];
  return makeUniqueDistractors(correctStr, cleanedCandidates, (attempt) => {
    const off = offsets[(attempt - 1) % offsets.length] ?? attempt;
    let v = correctValue + off * baseStep;
    if (!allowNegative && v <= 0) {
      v = Math.abs(correctValue) + attempt * Math.max(1, baseStep);
    }
    return fmtUnit(v, unit, decimals);
  });
}

export interface RichQuestionParams {
  expression: string;
  prompt: string;
  story?: string;
  correctLabel: string;
  wrongLabels: readonly string[];
  hint: string;
  explain: string;
  steps?: SolutionStep[];
  visual?: MathVisualSpec;
  tag: TaskTag;
  archetype: string;
  difficulty: TaskDifficulty;
  rng: SeededRng;
  answerSpec?: AnswerSpec;
  forceChoice?: boolean;
  preferInput?: boolean;
}

export function shouldUseInputMode(
  difficulty: TaskDifficulty,
  rng: SeededRng,
  preferInput?: boolean,
): TaskInputMode {
  if (preferInput === true) return difficulty === 'leicht' ? (rng.chance(0.55) ? 'input' : 'choice') : 'input';
  if (difficulty === 'leicht') return rng.chance(0.35) ? 'input' : 'choice';
  if (difficulty === 'mittel') return rng.chance(0.55) ? 'input' : 'choice';
  return rng.chance(0.75) ? 'input' : 'choice';
}

export function buildRichQuestion(p: RichQuestionParams): MathQuestion {
  const uniqueWrong = makeUniqueDistractors(
    p.correctLabel,
    p.wrongLabels,
    (attempt) => `${p.correctLabel} (${attempt})`,
    3,
  );
  const allOptions = p.rng.shuffle([p.correctLabel, ...uniqueWrong]);
  const correctIdx = allOptions.indexOf(p.correctLabel);

  const inputMode: TaskInputMode =
    p.forceChoice || !p.answerSpec
      ? 'choice'
      : shouldUseInputMode(p.difficulty, p.rng, p.preferInput);

  return {
    expression: p.expression,
    prompt: p.prompt,
    story: p.story,
    answers: allOptions,
    correct: Math.max(0, correctIdx),
    hint: p.hint,
    explain: p.explain,
    steps: p.steps,
    visual: p.visual,
    tag: p.tag,
    archetype: p.archetype,
    difficulty: p.difficulty,
    inputMode,
    answerSpec: p.answerSpec,
  };
}

export interface ArchetypeFactory {
  archetype: string;
  build: (rng: SeededRng, difficulty: TaskDifficulty, slot: number) => MathQuestion;
}

/**
 * Assembles a round of `count` diverse tasks where every distinct archetype in
 * `factories` is covered before any repeats, and no two consecutive tasks share
 * the same archetype. Also balances `input` vs `choice` inside the round!
 */
export function assembleDiverseRound(
  factories: readonly ArchetypeFactory[],
  count: number,
  rng: SeededRng,
  difficulty: TaskDifficulty,
): MathQuestion[] {
  if (factories.length === 0) return [];
  const chosen: ArchetypeFactory[] = [];

  while (chosen.length < count) {
    const batch = rng.shuffle(factories);
    // Avoid consecutive duplicate across batch boundary
    if (
      chosen.length > 0 &&
      batch.length > 1 &&
      batch[0].archetype === chosen[chosen.length - 1].archetype
    ) {
      const swapIdx = batch.findIndex(
        (f) => f.archetype !== chosen[chosen.length - 1].archetype,
      );
      if (swapIdx > 0) {
        [batch[0], batch[swapIdx]] = [batch[swapIdx], batch[0]];
      }
    }
    for (const f of batch) {
      if (chosen.length >= count) break;
      chosen.push(f);
    }
  }

  const seenKeys = new Set<string>();
  const questions = chosen.map((factory, slot) => {
    let q = factory.build(rng, difficulty, slot);
    let key = `${q.expression}::${q.story ?? ''}::${q.prompt}`;
    for (let retry = 0; retry < 6 && seenKeys.has(key); retry++) {
      q = factory.build(rng, difficulty, slot + (retry + 1) * 13);
      key = `${q.expression}::${q.story ?? ''}::${q.prompt}`;
    }
    seenKeys.add(key);
    return q;
  });

  // Ensure a real balanced mix of input & choice when eligible questions exist
  const inputEligible = questions
    .map((q, idx) => ({q, idx}))
    .filter(({q}) => Boolean(q.answerSpec) && q.tag !== 'Fehlersuche' && q.tag !== 'Konzept');

  if (inputEligible.length >= 2) {
    const targetInputRatio =
      difficulty === 'leicht' ? 0.4 : difficulty === 'mittel' ? 0.55 : 0.72;
    const targetCount = Math.max(
      1,
      Math.min(inputEligible.length - (difficulty === 'schwer' ? 0 : 1), Math.round(inputEligible.length * targetInputRatio)),
    );
    const currentInputs = inputEligible.filter(({q}) => q.inputMode === 'input');
    if (currentInputs.length < targetCount) {
      const toFlip = rng.shuffle(inputEligible.filter(({q}) => q.inputMode === 'choice'));
      for (let i = 0; i < targetCount - currentInputs.length && i < toFlip.length; i++) {
        toFlip[i].q.inputMode = 'input';
      }
    } else if (currentInputs.length > targetCount && difficulty === 'leicht') {
      const toFlip = rng.shuffle(currentInputs);
      for (let i = 0; i < currentInputs.length - targetCount && i < toFlip.length; i++) {
        toFlip[i].q.inputMode = 'choice';
      }
    }
  }

  return questions;
}

// ---------------------------------------------------------------------------
// Tolerant German math answer checker
// ---------------------------------------------------------------------------

export interface AnswerCheckResult {
  valid: boolean;
  correct: boolean;
  softNote?: string;
  errorHint?: string;
}

function stripDecorations(raw: string): string {
  let s = raw
    .trim()
    .replace(/\u2212|\u2013|\u2014/g, '-') // unicode minus/en-dash
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ');
  // Allow optional variable assignment prefix like "x = 5", "h = 6"
  s = s.replace(/^[a-zA-ZäöüÄÖÜ][a-zA-Z0-9ₛ₁₂]*\s*=\s*/, '');
  // Strip common trailing German math units
  s = s.replace(
    /\s*(cm³|cm²|cm3|cm2|dm³|dm²|dm3|dm2|mm³|mm²|mm3|mm2|m³|m²|m3|m2|km²|km2|km|dm|cm|mm|m|liter|l|ml|kg|g|€|eur|euro|°|grad|würfeleinheiten|einheiten|ve|fe|e|stück|stücke|tage|min|h|%)$/i,
    '',
  );
  return s.trim();
}

function parseGermanNumber(raw: string): number | null {
  const s = raw.replace(/\s+/g, '').replace(',', '.');
  if (!/^[+-]?(\d+(\.\d+)?|\.\d+)$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function parseFractionOrMixed(raw: string): {num: number; den: number; isFraction: boolean} | null {
  const s = raw.trim().replace(':', '/');
  // Mixed number e.g. "1 3/4" or "-2 1/2"
  const mixed = s.match(/^([+-]?\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixed) {
    const whole = Number(mixed[1]);
    const n = Number(mixed[2]);
    const d = Number(mixed[3]);
    if (d === 0) return null;
    const sign = whole < 0 || mixed[1].startsWith('-') ? -1 : 1;
    return {num: sign * (Math.abs(whole) * d + n), den: d, isFraction: true};
  }
  // Simple fraction e.g. "-3/4"
  const simple = s.match(/^([+-]?\d+)\s*\/\s*([+-]?\d+)$/);
  if (simple) {
    const n = Number(simple[1]);
    const d = Number(simple[2]);
    if (d === 0) return null;
    return {num: n, den: d, isFraction: true};
  }
  return null;
}

export function checkTypedAnswer(rawInput: string, spec: AnswerSpec): AnswerCheckResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {valid: false, correct: false, errorHint: 'Gib zuerst eine Antwort ein.'};
  }

  if (spec.kind === 'number') {
    const cleaned = stripDecorations(trimmed);
    const tol = spec.tolerance ?? 0.02;

    const frac = parseFractionOrMixed(cleaned);
    if (frac) {
      const val = frac.num / frac.den;
      return {valid: true, correct: Math.abs(val - spec.value) <= tol};
    }

    const parsed = parseGermanNumber(cleaned);
    if (parsed === null) {
      return {
        valid: false,
        correct: false,
        errorHint: 'Bitte gib eine Zahl ein (z. B. 12 oder 3,5).',
      };
    }
    return {valid: true, correct: Math.abs(parsed - spec.value) <= tol};
  }

  if (spec.kind === 'fraction') {
    const cleaned = stripDecorations(trimmed);
    const [targetN, targetD] = simplifyFraction(spec.numerator, spec.denominator);
    const targetVal = targetN / targetD;

    const frac = parseFractionOrMixed(cleaned);
    if (frac) {
      const [sn, sd] = simplifyFraction(frac.num, frac.den);
      const isEqual = sn === targetN && sd === targetD;
      if (!isEqual) return {valid: true, correct: false};

      const isAlreadySimplified =
        Math.abs(frac.num) === Math.abs(targetN) && Math.abs(frac.den) === Math.abs(targetD);
      if (!isAlreadySimplified) {
        const simpleStr = targetD === 1 ? `${targetN}` : `${targetN}/${targetD}`;
        if (spec.requireSimplified) {
          return {
            valid: false,
            correct: false,
            errorHint: `Fast! Der Wert stimmt, aber kürze den Bruch noch vollständig (z. B. durch ${gcd(frac.num, frac.den)}).`,
          };
        }
        return {
          valid: true,
          correct: true,
          softNote: `Gekürzt lautet der Bruch ${simpleStr}.`,
        };
      }
      return {valid: true, correct: true};
    }

    const num = parseGermanNumber(cleaned);
    if (num !== null) {
      if (targetD === 1) {
        return {valid: true, correct: Math.abs(num - targetN) <= 0.01};
      }
      if (spec.allowDecimal !== false && Math.abs(num - targetVal) <= 0.01) {
        return {
          valid: true,
          correct: true,
          softNote: `Als Bruch geschrieben ist das ${targetN}/${targetD}.`,
        };
      }
      return {valid: true, correct: false};
    }

    return {
      valid: false,
      correct: false,
      errorHint: 'Gib einen Bruch wie 3/4 (oder eine gemischte Zahl wie 1 1/2) ein.',
    };
  }

  if (spec.kind === 'piMultiple') {
    const cleaned = stripDecorations(trimmed)
      .toLowerCase()
      .replace(/pi/g, 'π')
      .replace(/[·*]/g, '')
      .replace(/\s+/g, '');

    if (cleaned.includes('π')) {
      const coeffStr = cleaned.replace(/π/g, '');
      const coeff =
        coeffStr === '' || coeffStr === '+'
          ? 1
          : coeffStr === '-'
            ? -1
            : (() => {
                const f = parseFractionOrMixed(coeffStr);
                if (f) return f.num / f.den;
                return parseGermanNumber(coeffStr);
              })();
      if (coeff === null) {
        return {
          valid: false,
          correct: false,
          errorHint: 'Schreibe das Ergebnis z. B. als 12π oder 12pi.',
        };
      }
      return {valid: true, correct: Math.abs(coeff - spec.coefficient) <= 0.05};
    }

    // If student calculated numeric approximation using π ≈ 3.14
    const approx = parseGermanNumber(cleaned);
    if (approx === null) {
      return {
        valid: false,
        correct: false,
        errorHint: 'Schreibe das Ergebnis mit π (z. B. 12π) oder als Dezimalzahl.',
      };
    }
    const exactFloat = spec.coefficient * Math.PI;
    const tol = Math.max(0.25, Math.abs(exactFloat) * 0.012);
    if (Math.abs(approx - exactFloat) <= tol) {
      return {
        valid: true,
        correct: true,
        softNote: `Exakt mit π lautet die Lösung ${fmtDe(spec.coefficient)}π.`,
      };
    }
    return {valid: true, correct: false};
  }

  // Normalized algebraic/text comparison
  const normalizeText = (v: string) =>
    v
      .trim()
      .toLowerCase()
      .replace(/\u2212|\u2013/g, '-')
      .replace(/[·*]/g, '')
      .replace(/\^2/g, '²')
      .replace(/\^3/g, '³')
      .replace(/\s+/g, '');

  const normUser = normalizeText(trimmed);
  const ok = spec.accepted.some((acc) => normalizeText(acc) === normUser);
  return {valid: true, correct: ok};
}

// ---------------------------------------------------------------------------
// Spoiler-free topic concept summaries ("Kurz erklärt")
// ---------------------------------------------------------------------------

export interface TopicConcept {
  title: string;
  summary: string;
  formula?: string;
}

export function getTopicConcept(category: string, item: string): TopicConcept {
  const low = item.toLocaleLowerCase('de');

  if (category === 'Körper') {
    if (low.includes('bastelvorlage'))
      return {
        title: 'Körpernetze verstehen',
        summary: 'Ein Würfelnetz besteht aus genau sechs gleich großen Quadraten. Klappe das 3D-Netz auf und zu, um gegenüberliegende Flächen und die Oberfläche direkt zu erkennen.',
        formula: 'O = 6 · a²',
      };
    if (low.includes('karel'))
      return {
        title: 'Einheitswürfel & Raummaß',
        summary: 'Ein Würfel mit Kantenlänge a lässt sich in a Schichten aus jeweils a · a Einheitswürfeln zerlegen. Verdoppelt sich a, verachtfacht sich das Volumen!',
        formula: 'V = a · a · a = a³',
      };
    if (low.includes('erkennen'))
      return {
        title: 'Ecken, Kanten & Flächen',
        summary: 'Drehe den 3D-Körper und markiere jede Fläche per Klick, um keine doppelt zu zählen. Für alle ebenflächigen Körper gilt der Eulersche Polyedersatz.',
        formula: 'E − K + F = 2',
      };
    if (low.includes('oberflächeninhalt'))
      return {
        title: 'Oberflächeninhalt: Würfel & Quader',
        summary: 'Der Oberflächeninhalt O ist die Summe aller 6 Außenflächen (in cm², dm² oder m²). Beim Würfel sind alle 6 Quadrate gleich groß; beim Quader gibt es 3 Paare gegenüberliegender Rechtecke. Ist ein Körper oben offen (ohne Deckel), fallen Deckfläche bzw. eine Fläche weg!',
        formula: 'O_Würfel = 6 · a²   |   O_Quader = 2 · (a·b + a·h + b·h)',
      };
    if (low.includes('quader'))
      return {
        title: 'Quader: Volumen & Oberfläche',
        summary: 'Ein Quader hat drei Paare gegenüberliegender Rechtecke. Achte bei Textaufgaben auf Liter (1 dm³ = 1 Liter) und gleiche Einheiten vor dem Rechnen.',
        formula: 'V = a · b · h   |   O = 2 · (ab + ah + bh)',
      };
    if (low.includes('prisma'))
      return {
        title: 'Gerades Prisma',
        summary: 'Grund- und Deckfläche sind deckungsgleiche Vielecke. Der Mantel besteht aus Rechtecken der Höhe h und Breite gleich dem Grundumfang u.',
        formula: 'V = G · h   |   M = u · h   |   O = 2G + M',
      };
    if (low.includes('zylinder'))
      return {
        title: 'Zylinder: Kreisfläche mal Höhe',
        summary: 'Rollst du den Zylindermantel im 3D-Modell ab, entsteht ein Rechteck mit Breite 2πr und Höhe h. Verwechsle nie Radius r und Durchmesser d = 2r!',
        formula: 'V = π · r² · h   |   M = 2π · r · h   |   O = 2πr² + 2πrh',
      };
    if (low.includes('pyramide') && !low.includes('stumpf'))
      return {
        title: 'Pyramide: Ein Drittel des Prismas',
        summary: 'Eine Pyramide fasst genau ein Drittel eines Quaders mit derselben Grundfläche und Höhe. Im Röntgen-Modus siehst du das rechtwinklige Dreieck aus h, a/2 und hₛ.',
        formula: 'V = ⅓ · G · h   |   O = G + M',
      };
    if (low.includes('kegel') && !low.includes('stumpf'))
      return {
        title: 'Kegel & Mantellinie',
        summary: 'Drei Kegel füllen genau einen Zylinder gleicher Grundfläche und Höhe. Die schräge Mantellinie s berechnest du mit Pythagoras aus r und h.',
        formula: 'V = ⅓ · π · r² · h   |   s = √(r² + h²)   |   O = πr(r + s)',
      };
    if (low.includes('stumpf'))
      return {
        title: 'Pyramiden- und Kegelstumpf',
        summary: 'Schneidet man die Spitze parallel zur Grundfläche ab, entsteht ein Stumpf. In der Volumenformel stecken beide Flächen und ihr geometrisches Mittel.',
        formula: 'V = (h / 3) · π · (R² + R·r + r²)',
      };
    if (low.includes('kugel'))
      return {
        title: 'Kugel: Alles hängt am Radius',
        summary: 'Die Kugeloberfläche ist genau viermal so groß wie ihre Äquator-Kreisfläche. Verdoppelt sich der Radius, wächst die Oberfläche auf das 4-Fache und das Volumen auf das 8-Fache.',
        formula: 'V = ⁴⁄₃ · π · r³   |   O = 4 · π · r²',
      };
    if (low.includes('zusammengesetzt'))
      return {
        title: 'Zusammengesetzte Körper',
        summary: 'Für das Volumen addierst du einfach die Teilkörper. Bei der Oberfläche fallen alle inneren Klebe- bzw. Nahtflächen weg – du siehst sie im 3D-Modell orange markiert!',
        formula: 'V = V₁ + V₂   |   O = O₁ + O₂ − 2 · A_Naht',
      };
    return {
      title: 'Körper sicher unterscheiden',
      summary: 'Prüfe zuerst: Spitzkörper (÷ 3) oder gerader Körper (G · h)? Und kontrolliere am Ende die Einheit: cm² für Flächen, cm³ oder Liter für Volumen.',
      formula: '1 dm³ = 1000 cm³ = 1 Liter',
    };
  }

  if (category === 'Fläche') {
    if (low.includes('pythagoras'))
      return {
        title: 'Satz des Pythagoras',
        summary: 'Gilt nur im rechtwinkligen Dreieck! Die Hypotenuse c liegt immer dem rechten Winkel gegenüber. Suchst du eine Kathete, musst du subtrahieren.',
        formula: 'a² + b² = c²   |   a = √(c² − b²)',
      };
    if (low.includes('dreieck'))
      return {
        title: 'Dreiecksfläche & Umfang',
        summary: 'Jedes Dreieck ist genau die Hälfte eines Parallelogramms. Achte darauf, dass die Höhe h immer senkrecht (90°) auf der Grundseite g steht.',
        formula: 'A = (g · h) / 2   |   u = a + b + c',
      };
    if (low.includes('kreis') || low.includes('teilkreis'))
      return {
        title: 'Kreis & Teilkreis',
        summary: 'Halbiere zuerst den Durchmesser, falls d statt r gegeben ist. Für einen Halbkreis nimmst du die Hälfte – beim Umfang kommt aber der gerade Durchmesser dazu!',
        formula: 'A = π · r²   |   u = 2 · π · r = π · d',
      };
    if (low.includes('trapez'))
      return {
        title: 'Trapez berechnen',
        summary: 'Ein Trapez hat zwei parallele Seiten a und c. Du bildest den Durchschnitt dieser beiden Seiten und multiplizierst ihn mit dem senkrechten Abstand h.',
        formula: 'A = ((a + c) / 2) · h',
      };
    if (low.includes('winkel'))
      return {
        title: 'Winkelarten & Winkelgesetze',
        summary: 'Nebenwinkel an einer Geraden ergeben zusammen 180°, Scheitelwinkel sind gleich groß, und im Dreieck beträgt die Winkelsumme immer 180°.',
        formula: 'α + β = 180° (Nebenwinkel)   |   α + β + γ = 180° (Dreieck)',
      };
    if (low.includes('zusammengesetzt'))
      return {
        title: 'Zerlegen oder Ergänzen',
        summary: 'Teile eine L-Form in zwei Rechtecke (Zerlegen) oder ziehe das fehlende Eck-Rechteck vom großen Rechteck ab (Ergänzen) – beide Wege liefern dasselbe Ergebnis.',
        formula: 'A_gesamt = A_groß − A_Ausschnitt',
      };
    return {
      title: 'Flächeninhalt vs. Umfang',
      summary: 'Der Umfang u ist der Zaun rundherum (in cm oder m). Der Flächeninhalt A ist der Rasen innen (in cm² oder m²).',
      formula: 'A_Rechteck = a · b   |   u_Rechteck = 2 · (a + b)',
    };
  }

  if (category === 'Bruch') {
    if (low.includes('teilbarkeit'))
      return {
        title: 'Schnelle Teilbarkeitsregeln',
        summary: 'Durch 2: gerade Endziffer. Durch 5: endet auf 0 oder 5. Durch 3 oder 9: die Quersumme ist durch 3 bzw. 9 teilbar.',
      };
    if (low.includes('erweitern') || low.includes('kürzen'))
      return {
        title: 'Wert bleibt gleich!',
        summary: 'Beim Erweitern multiplizierst du Zähler UND Nenner mit derselben Zahl. Beim Kürzen teilst du beide durch denselben gemeinsamen Teiler.',
        formula: 'a/b = (a · k) / (b · k)',
      };
    if (low.includes('gemischt'))
      return {
        title: 'Gemischte Zahl ↔ Unechter Bruch',
        summary: 'Für einen unechten Bruch rechnest du: Ganze mal Nenner plus Zähler. Rückwärts teilst du den Zähler mit Rest durch den Nenner.',
      };
    if (low.includes('dezimal') || low.includes('runden'))
      return {
        title: 'Brüche als Dezimalzahl',
        summary: 'Erweitere auf den Nenner 10, 100 oder 1000 – oder teile Zähler durch Nenner. Beim Runden zählt nur die Ziffer direkt rechts neben der Rundungsstelle (ab 5 aufrunden).',
      };
    return {
      title: 'Grundregeln der Bruchrechnung',
      summary: 'Addieren & Subtrahieren: erst gleichnamig machen, dann nur Zähler rechnen! Multiplizieren: Zähler mal Zähler, Nenner mal Nenner. Dividieren: mit dem Kehrwert malnehmen.',
      formula: 'a/b · c/d = (a·c)/(b·d)   |   a/b ÷ c/d = a/b · d/c',
    };
  }

  if (category === 'Gleichung') {
    if (low.includes('binomisch'))
      return {
        title: 'Die drei binomischen Formeln',
        summary: 'Vergiss bei der 1. und 2. binomischen Formel nie das doppelte Mischglied ±2ab in der Mitte! Bei der 3. fällt es weg.',
        formula: '(a ± b)² = a² ± 2ab + b²   |   (a + b)(a − b) = a² − b²',
      };
    if (low.includes('quadratisch'))
      return {
        title: 'Quadratische Gleichungen',
        summary: 'Achte bei x² = c (mit c > 0) immer auf BEIDE Lösungen (+√c und −√c). Bei x² + px + q = 0 hilft die pq-Formel oder Ausklammern.',
        formula: 'x₁,₂ = −p/2 ± √((p/2)² − q)',
      };
    if (low.includes('formeln'))
      return {
        title: 'Formeln geschickt umstellen',
        summary: 'Mache jeden Rechenschritt rückgängig: Plus mit Minus, Mal mit Geteilt, Quadrat mit Wurzel – und immer auf beiden Seiten der Gleichung!',
      };
    if (low.includes('term'))
      return {
        title: 'Terme sicher vereinfachen',
        summary: 'Du darfst nur gleichartige Glieder zusammenfassen (x zu x, Zahlen zu Zahlen). Steht ein Minus vor der Klammer, drehen sich alle Vorzeichen darin um.',
      };
    return {
      title: 'Das Waagen-Prinzip',
      summary: 'Eine Gleichung bleibt im Gleichgewicht, wenn du auf beiden Seiten genau dasselbe tust. Bringe alle x-Glieder auf eine Seite und alle Zahlen auf die andere.',
    };
  }

  return {
    title: `Lernprinzip: ${item}`,
    summary: `Lies jede Aufgabe ruhig durch, notiere dir gegebene Werte auf dem Schmierzettel und prüfe am Ende, ob dein Ergebnis in der Größenordnung und Einheit sinnvoll ist.`,
  };
}
